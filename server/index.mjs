#!/usr/bin/env node
/**
 * AGY-Anime-Agents v2 — Unified HTTP + WebSocket + PTY + Anime Office MCP Server.
 *
 * Security model (aligned with pixel-agents):
 *  - Persistent browser control token stored in `~/.anime-agents/standalone-token` (0600).
 *  - Visiting `/` WITHOUT `?token=` enters read-only spectate mode: you can watch the animated
 *    Anime HQ, but cannot launch/close agents, connect to terminals, upload files, or edit layout/settings.
 *  - `/mcp` uses strictly per-agent ephemeral Bearer tokens (never the browser token), immediately
 *    revoked when an agent exits or Office MCP is toggled off.
 *  - `/api/internal/*` bridges require the server's ephemeral `X-Anime-Bridge-Secret`.
 */
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

import { WorkstationStore } from './config-store.mjs';
import { PtyManager } from './pty-manager.mjs';
import { WorktreeManager } from './worktree-manager.mjs';
import { PcShellManager } from './pc-shell-manager.mjs';
import { AgyRuntime } from './agy-runtime.mjs';
import { OfficeMcpHandler } from './office-mcp.mjs';
import { generatePersonaReport, chatWithAgent } from './reporter.mjs';
import { startRemotePortal, stopRemotePortal, getRemoteStatus } from './remote-portal.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');
const DIST_WEB_DIR = path.join(PKG_ROOT, 'dist', 'web');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function readBody(req, maxBytes = 32 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

export async function startWorkstationServer({
  port = 18920,
  host = '127.0.0.1',
  allowedHosts = [],
  startDir = process.cwd(),
  noTerminal = false,
  rotateToken = false,
  homeDir = '',
} = {}) {
  const store = new WorkstationStore(homeDir ? { homeDir } : {});
  const standaloneToken = store.getOrCreateStandaloneToken({ rotate: Boolean(rotateToken) });

  const ptyManager = new PtyManager({ uploadsDir: store.uploadsDir });
  const worktreeManager = new WorktreeManager({ worktreesDir: store.worktreesDir });
  const pcShellManager = new PcShellManager({ ptyManager, store });
  const runtime = new AgyRuntime({ store, ptyManager, worktreeManager, pcShellManager, startDir });
  const mcpHandler = new OfficeMcpHandler({ store, runtime, ptyManager, pcShellManager });

  const allowedHostSet = new Set(
    ['localhost', '127.0.0.1', '[::1]', host, ...allowedHosts]
      .filter(Boolean)
      .map((h) => String(h).toLowerCase().replace(/:\d+$/, ''))
  );

  function isHostAllowed(req) {
    const rawHost = String(req.headers.host || '').toLowerCase();
    const hostname = rawHost.replace(/:\d+$/, '');
    if (!hostname) return true;
    if (allowedHostSet.has(hostname)) return true;
    if (allowedHostSet.has('0.0.0.0') || allowedHostSet.has('*')) return true;
    // Allow local private LAN / Tailscale / ZeroTier ranges when bound on 0.0.0.0 or remote portal active
    if (host === '0.0.0.0') return true;
    const rem = getRemoteStatus();
    if (rem.running) {
      if (hostname.endsWith('.trycloudflare.com') && rem.tunnelRunning) return true;
      if (/^(10\.|192\.168\.|100\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname)) return true;
    }
    return false;
  }

  function extractToken(req, urlObj) {
    const q = urlObj.searchParams.get('token');
    if (q) return q;
    const h = req.headers['x-anime-token'] || req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (h) return String(h);
    const cookie = String(req.headers.cookie || '');
    const m = cookie.match(/(?:^|;\s*)anime_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function isAuthed(req, urlObj) {
    return extractToken(req, urlObj) === standaloneToken;
  }

  const officeClients = new Set();
  const sseClients = new Set();
  let broadcastTimer = null;

  function broadcastState(reason = 'update') {
    clearTimeout(broadcastTimer);
    broadcastTimer = setTimeout(() => {
      try {
        const full = runtime.buildFullPayload();
        const wsMsg = JSON.stringify({ type: 'state', reason, data: full });
        for (const ws of officeClients) {
          if (ws.readyState === 1) ws.send(wsMsg);
        }
        if (sseClients.size > 0) {
          const frame = `event: state\ndata: ${JSON.stringify({ reason, ...full })}\n\n`;
          for (const res of sseClients) {
            try { res.write(frame); } catch { sseClients.delete(res); }
          }
        }
      } catch {}
    }, 90);
  }

  function broadcastTheater(event) {
    const wsMsg = JSON.stringify({ type: 'theater', event });
    for (const ws of officeClients) {
      if (ws.readyState === 1) ws.send(wsMsg);
    }
  }

  runtime.on('changed', ({ reason }) => broadcastState(reason));
  runtime.on('theater', (ev) => broadcastTheater(ev));
  pcShellManager.on('changed', ({ reason }) => broadcastState(reason));

  // FS watchers for Antigravity App, Antigravity CLI, Codex, Claude Code & hook log
  const watchers = [];
  for (const dir of [
    path.dirname(store.eventsPath),
    path.join(os.homedir(), '.gemini', 'antigravity', 'brain'),
    path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain'),
    path.join(os.homedir(), '.codex', 'sessions'),
    path.join(os.homedir(), '.claude', 'projects'),
  ]) {
    try {
      if (!fs.existsSync(dir)) continue;
      const w = fs.watch(dir, { recursive: process.platform === 'darwin' || process.platform === 'win32' }, () => {
        broadcastState('fs');
      });
      w.on('error', () => {});
      watchers.push(w);
    } catch {}
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (!isHostAllowed(req)) {
        sendJson(res, 403, { error: 'Host not allowed. Pass --allowed-host <hostname> to allow Tailscale/remote access.' });
        return;
      }

      const urlObj = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
      const pathname = urlObj.pathname;

      // ── 1. Internal Bridge Endpoints (StatusLine & Hooks) ────────────────
      if (req.method === 'POST' && pathname === '/api/internal/statusline') {
        if (req.headers['x-anime-bridge-secret'] !== runtime.bridgeSecret) {
          sendJson(res, 403, { error: 'Forbidden' });
          return;
        }
        const body = await readBody(req, 1024 * 1024);
        runtime.ingestStatusline(body);
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/internal/hook') {
        if (req.headers['x-anime-bridge-secret'] !== runtime.bridgeSecret) {
          sendJson(res, 403, { error: 'Forbidden' });
          return;
        }
        const body = await readBody(req, 1024 * 1024);
        runtime.ingestHook(body);
        sendJson(res, 200, { ok: true });
        return;
      }

      // ── 2. Per-Agent Anime Office MCP Endpoint (`/mcp`) ──────────────────
      if (req.method === 'POST' && pathname === '/mcp') {
        const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
        const callerAgent = runtime.authenticateMcpToken(bearer);
        if (!callerAgent) {
          sendJson(res, 401, {
            jsonrpc: '2.0',
            id: null,
            error: { code: -32001, message: 'Invalid or revoked per-agent MCP token.' },
          });
          return;
        }
        const body = await readBody(req, 4 * 1024 * 1024);
        const rpcResp = await mcpHandler.handleJsonRpc(body, callerAgent);
        if (!rpcResp) {
          res.writeHead(204);
          res.end();
        } else {
          sendJson(res, 200, rpcResp);
        }
        return;
      }

      // ── 3. Static Web App Serving ────────────────────────────────────────
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const tokenFromQuery = urlObj.searchParams.get('token');
        const headers = { 'Content-Type': 'text/html; charset=utf-8' };
        if (tokenFromQuery === standaloneToken) {
          headers['Set-Cookie'] = `anime_token=${encodeURIComponent(standaloneToken)}; Path=/; SameSite=Lax`;
        }
        const indexPath = path.join(DIST_WEB_DIR, 'index.html');
        if (!fs.existsSync(indexPath)) {
          sendJson(res, 503, { error: 'Web UI not built yet. Run `npm run build` first.' });
          return;
        }
        res.writeHead(200, headers);
        res.end(fs.readFileSync(indexPath, 'utf8'));
        return;
      }

      if (req.method === 'GET' && !pathname.startsWith('/api/') && !pathname.startsWith('/ws/')) {
        const rel = pathname.replace(/^\/+/, '');
        const target = path.resolve(DIST_WEB_DIR, rel);
        if (target.startsWith(DIST_WEB_DIR) && fs.existsSync(target) && fs.statSync(target).isFile()) {
          const ext = path.extname(target).toLowerCase();
          res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Cache-Control': ext === '.webp' || ext === '.png' ? 'public, max-age=86400' : 'no-cache',
          });
          fs.createReadStream(target).pipe(res);
          return;
        }
      }

      // ── 4. Read-Only Public State & SSE ──────────────────────────────────
      const authed = isAuthed(req, urlObj);

      if (req.method === 'GET' && pathname === '/api/state') {
        const full = runtime.buildFullPayload();
        sendJson(res, 200, {
          ...full,
          auth: { readOnly: !authed, noTerminal: Boolean(noTerminal) },
          mcpTools: mcpHandler.getToolCatalog(),
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, readOnly: !authed })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (req.method === 'GET' && pathname === '/api/agy/refresh') {
        await runtime.refreshAgyMeta({ force: true });
        sendJson(res, 200, { agyInfo: runtime.agyInfo, models: runtime.models, usage: runtime.usage });
        return;
      }

      // ── 5. Token-Protected Workstation Mutation Endpoints ────────────────
      if (!authed) {
        sendJson(res, 401, {
          error: 'Read-only mode: open the tokenized URL printed by the CLI (?token=...) to control agents, terminals, and layout.',
        });
        return;
      }

      // Launch / Resume / Close / Send to `agy` Agent
      if (req.method === 'POST' && pathname === '/api/agents/launch') {
        if (noTerminal) {
          sendJson(res, 400, { error: 'Server started with --no-terminal.' });
          return;
        }
        const body = await readBody(req);
        const agent = runtime.launchAgent(body);
        sendJson(res, 200, { ok: true, agent });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/agents/close') {
        const body = await readBody(req);
        const result = runtime.closeAgent(body.agentId, { worktreeAction: body.worktreeAction || 'auto' });
        sendJson(res, 200, result);
        return;
      }

      if (req.method === 'POST' && pathname === '/api/agents/send') {
        const body = await readBody(req);
        const ok = body.keys?.length
          ? ptyManager.sendKeys(body.agentId, body.keys)
          : ptyManager.sendText(body.agentId, body.text || '', {
              bracketedPaste: body.bracketedPaste !== false,
              pressEnter: body.pressEnter !== false,
            });
        if (ok) {
          store.markTutorialQuest('interactOrShell');
          if (body.text) runtime.recordUserInput(body.agentId, body.text, { fromSendApi: true });
        }
        sendJson(res, 200, { ok });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/agents/upload-file') {
        const body = await readBody(req, 35 * 1024 * 1024);
        const saved = ptyManager.saveUploadedFileAndType(body.ptyId, {
          filename: body.filename,
          base64Data: body.base64Data,
          typeIntoTerminal: body.typeIntoTerminal !== false,
        });
        sendJson(res, 200, { ok: true, file: saved });
        return;
      }

      // PC Shells
      if (req.method === 'POST' && pathname === '/api/pc-shells/open') {
        if (noTerminal) {
          sendJson(res, 400, { error: 'Server started with --no-terminal.' });
          return;
        }
        const body = await readBody(req);
        const shell = pcShellManager.open({ ...body, fallbackCwd: runtime.startDir });
        sendJson(res, 200, { ok: true, shell });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/pc-shells/close') {
        const body = await readBody(req);
        sendJson(res, 200, { ok: pcShellManager.close(body.shellId) });
        return;
      }

      // Directories & Git Worktrees
      if (req.method === 'POST' && pathname === '/api/directories') {
        const body = await readBody(req);
        let result;
        if (body.action === 'remove') {
          result = { directories: store.removeDirectory(body.id) };
        } else if (body.action === 'update') {
          result = store.updateDirectory(body.id, body);
        } else {
          result = store.addDirectory(body);
        }
        broadcastState('directories');
        sendJson(res, 200, { ok: true, ...result });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/worktrees/list') {
        const body = await readBody(req);
        const repoInfo = worktreeManager.getRepoInfo(body.path || runtime.startDir);
        const worktrees = repoInfo.isGitRepo ? worktreeManager.listWorktrees(body.path || runtime.startDir) : [];
        sendJson(res, 200, { repoInfo, worktrees });
        return;
      }

      // Layout & Decor Editor
      if (req.method === 'POST' && pathname === '/api/layout') {
        const body = await readBody(req);
        if (body.action === 'undo_agent') {
          const r = store.undoAgentLayoutEdit();
          broadcastState('layout_undo');
          sendJson(res, 200, r);
          return;
        }
        const layout = store.saveLayout(body.layout || body);
        broadcastState('layout');
        sendJson(res, 200, { ok: true, layout });
        return;
      }

      // Character Roster & Wardrobe
      if (req.method === 'POST' && pathname === '/api/characters') {
        const body = await readBody(req);
        if (body.action === 'undo_agent') {
          const r = store.undoAgentCharacterEdit();
          broadcastState('characters_undo');
          sendJson(res, 200, r);
          return;
        }
        if (body.action === 'delete') {
          const roster = store.deleteCharacter(body.id);
          broadcastState('characters');
          sendJson(res, 200, { ok: true, roster });
          return;
        }
        if (body.action === 'import' && Array.isArray(body.roster)) {
          const roster = store.saveRoster(body.roster);
          broadcastState('characters');
          sendJson(res, 200, { ok: true, roster });
          return;
        }
        const resObj = store.upsertCharacter(body.character || body);
        broadcastState('characters');
        sendJson(res, 200, { ok: true, ...resObj });
        return;
      }

      // V2 Settings, Hooks, MCP Registration & Tutorial
      if (req.method === 'POST' && pathname === '/api/v2/settings') {
        const body = await readBody(req);
        const prev = store.getV2Settings();
        const saved = store.saveV2Settings(body);
        if (typeof body.hooksInstalled === 'boolean' && body.hooksInstalled !== prev.hooksInstalled) {
          runtime.setHooksInstalled(body.hooksInstalled);
        }
        if (typeof body.mcpEnabled === 'boolean') {
          runtime.syncOfficeMcpRegistration(body.mcpEnabled);
        }
        broadcastState('v2_settings');
        sendJson(res, 200, { ok: true, v2Settings: saved, integration: runtime.getIntegrationStatus() });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tutorial/start') {
        const guidePrompt = [
          '你是 AGY-Anime-Agents 的二次元新手向导「Gemini 猫娘向导」！',
          '请你用活泼可爱带一点“喵～”的简洁中文向老板打招呼，告诉老板：',
          '1) 你可以直接在这个嵌入式终端里和每个工位上的二次元 AI 员工对话干活；',
          '2) 左下角「+ 启动」可以添加项目目录、开启 Git Worktree 隔离或一键续接历史会话；',
          '3) 点击任意空工位电脑能直接打开宿主机 PC Shell；',
          '4) 如果开启了 Anime Office MCP，你还可以让我直接帮你派发帮手、给其他员工传话、或者给办公室摆上柴犬/三花猫！',
          '先用 4 句话简短打招呼，问老板想先体验哪一项，或者要不要我用 `tutorial` / `list_agents` 工具展示一下。',
        ].join('\n');
        const guide = runtime.launchAgent({
          cwd: runtime.startDir,
          characterId: 'char-gemini',
          personaId: 'gemini',
          nickname: '✦ 向导·Gemini猫娘',
          permissionMode: 'auto',
          initialPrompt: guidePrompt,
          isTutorialGuide: true,
        });
        store.saveV2Settings({
          introCompleted: true,
          tutorial: { active: true, guideAgentId: guide.id },
        });
        broadcastState('tutorial_start');
        sendJson(res, 200, { ok: true, agent: guide });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/tutorial/action') {
        const body = await readBody(req);
        if (body.action === 'skip' && body.quest) {
          const tut = store.markTutorialQuest(body.quest);
          broadcastState('tutorial_quest');
          sendJson(res, 200, { ok: true, tutorial: tut });
          return;
        }
        if (body.action === 'quit') {
          const cur = store.getV2Settings();
          if (cur.tutorial.guideAgentId && runtime.agents.has(cur.tutorial.guideAgentId)) {
            runtime.closeAgent(cur.tutorial.guideAgentId, { worktreeAction: 'remove' });
          }
          store.saveV2Settings({ tutorial: { active: false, guideAgentId: '' } });
          broadcastState('tutorial_quit');
          sendJson(res, 200, { ok: true });
          return;
        }
        if (body.action === 'complete_intro') {
          store.saveV2Settings({ introCompleted: true });
          broadcastState('intro_done');
          sendJson(res, 200, { ok: true });
          return;
        }
        sendJson(res, 400, { error: 'Unknown tutorial action' });
        return;
      }

      // ── 6. Preserved v1 Endpoints (Config, Avatar, Report, Chat, Transcript, Remote) ─
      if (req.method === 'POST' && pathname === '/api/config') {
        const body = await readBody(req);
        const config = store.saveConfig(body);
        broadcastState('config');
        sendJson(res, 200, { config });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/avatar') {
        const body = await readBody(req, 8 * 1024 * 1024);
        const customAvatars = store.saveCustomAvatar(body.personaId, body.slot, body.dataUrl);
        broadcastState('avatar');
        sendJson(res, 200, { customAvatars });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/ack') {
        const body = await readBody(req);
        store.ackSession(body.sessionId);
        broadcastState('ack');
        sendJson(res, 200, { ok: true });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/report') {
        const body = await readBody(req);
        const full = runtime.buildFullPayload();
        const report = await generatePersonaReport({
          store,
          snapshot: full.snapshot,
          personaId: body.personaId,
          sessionId: body.sessionId || '',
          forceRefresh: Boolean(body.forceRefresh),
        });
        sendJson(res, 200, { report });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/chat') {
        const body = await readBody(req);
        const full = runtime.buildFullPayload();
        const chat = await chatWithAgent({
          store,
          snapshot: full.snapshot,
          personaId: body.personaId,
          sessionId: body.sessionId || '',
          message: body.message || '',
          history: body.history || [],
        });
        sendJson(res, 200, { chat });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/transcript') {
        const body = await readBody(req);
        const full = runtime.buildFullPayload();
        const m = full.snapshot.members?.find(
          (x) => x.session?.id === body.sessionId || x.memberId === body.sessionId
        );
        const rawId = m?.session?.rawId || body.sessionId || '';
        const candidates = [
          m?.session?.transcriptPath,
          rawId ? path.join(os.homedir(), '.gemini', 'antigravity-cli', 'brain', rawId, '.system_generated', 'logs', 'transcript.jsonl') : '',
          rawId ? path.join(os.homedir(), '.gemini', 'antigravity', 'brain', rawId, '.system_generated', 'logs', 'transcript.jsonl') : '',
        ].filter(Boolean);
        const tPath = candidates.find((p) => fs.existsSync(p)) || '';
        const turns = [];
        const events = [];
        if (tPath) {
          const lines = fs.readFileSync(tPath, 'utf8').split('\n').filter(Boolean).slice(-2000);
          for (const ln of lines) {
            try {
              const o = JSON.parse(ln);
              let role = '', text = '';
              if (o.type === 'USER_INPUT') {
                role = 'user';
                text = typeof o.content === 'string' ? o.content : '';
              } else if (o.type === 'PLANNER_RESPONSE' && typeof o.content === 'string' && o.content.trim()) {
                role = 'agent';
                text = o.content;
              } else if (o.type === 'TOOL_CALL' || o.toolCall || o.type === 'RUN_COMMAND' || o.type === 'VIEW_FILE' || o.type === 'EDIT_FILE') {
                const tc = o.toolCall || o;
                const tName = tc.name || o.toolName || o.type || 'Tool';
                const argsObj = tc.args || o.args || {};
                const target = argsObj.Path || argsObj.CommandLine || argsObj.query || argsObj.Target || argsObj.Description || o.summary || '';
                const resultStr = String(o.output || o.result || tc.result || '').slice(0, 180);
                events.push({
                  kind: 'tool',
                  name: String(tName),
                  arg: String(target).slice(0, 140),
                  result: resultStr,
                  status: o.error ? 'error' : 'ok',
                  ts: o.timestamp || '',
                });
                continue;
              }
              text = String(text || '')
                .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, '')
                .replace(/<ADDITIONAL_METADATA>[\s\S]*?(?:<\/ADDITIONAL_METADATA>|$)/g, '')
                .replace(/<\/?USER_REQUEST>/g, '')
                .trim();
              if (!role || text.length < 2) continue;
              const prev = turns[turns.length - 1];
              if (prev && prev.role === role && prev.text === text.slice(0, 700)) continue;
              turns.push({ role, text: text.slice(0, 700), ts: o.timestamp || '' });
              events.push({ kind: role, text: text.slice(0, 900), ts: o.timestamp || '' });
            } catch {}
          }
        }
        sendJson(res, 200, { ok: true, sessionId: rawId, turns: turns.slice(-24), events: events.slice(-45) });
        return;
      }

      if (req.method === 'POST' && pathname === '/api/open-folder') {
        const body = await readBody(req);
        const target = String(body.path || '');
        if (target && fs.existsSync(target)) {
          if (process.platform === 'darwin') execFile('open', [target], () => {});
          else if (process.platform === 'win32') execFile('explorer', [target], () => {});
          else execFile('xdg-open', [target], () => {});
          sendJson(res, 200, { ok: true });
        } else {
          sendJson(res, 404, { ok: false, error: 'Folder not found' });
        }
        return;
      }

      if (req.method === 'POST' && pathname === '/api/remote') {
        const body = await readBody(req);
        let remote;
        if (body.action === 'stop') remote = stopRemotePortal();
        else if (body.action === 'status') remote = getRemoteStatus();
        else {
          remote = await startRemotePortal({
            store,
            enableTunnel: body.action === 'tunnel',
            proxyPort: port,
            token: standaloneToken,
          });
        }
        sendJson(res, 200, { remote });
        return;
      }

      sendJson(res, 404, { error: `Not found: ${pathname}` });
    } catch (err) {
      sendJson(res, 500, { error: err?.message || String(err) });
    }
  });

  // ── WebSocket Upgrade Router (`/ws/office` & `/ws/terminal/:id`) ─────────
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    if (!isHostAllowed(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);
    const pathname = urlObj.pathname;
    const authed = isAuthed(req, urlObj);

    if (pathname === '/ws/office') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        officeClients.add(ws);
        try {
          ws.send(JSON.stringify({
            type: 'init',
            auth: { readOnly: !authed, noTerminal: Boolean(noTerminal) },
            mcpTools: mcpHandler.getToolCatalog(),
            data: runtime.buildFullPayload(),
          }));
        } catch {}
        ws.on('close', () => officeClients.delete(ws));
      });
      return;
    }

    const termMatch = pathname.match(/^\/ws\/terminal\/([a-zA-Z0-9_-]+)$/);
    if (termMatch) {
      if (!authed || noTerminal) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }
      const ptyId = termMatch[1];
      if (!ptyManager.has(ptyId)) {
        socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        const unsub = ptyManager.subscribe(ptyId, (msg) => {
          if (ws.readyState === 1) ws.send(JSON.stringify(msg));
        });
        ws.on('message', (raw) => {
          try {
            const msg = JSON.parse(String(raw));
            if (msg.type === 'input' && typeof msg.data === 'string') {
              ptyManager.write(ptyId, msg.data);
              runtime.recordUserInput(ptyId, msg.data);
            } else if (msg.type === 'resize') {
              ptyManager.resize(ptyId, msg.cols, msg.rows);
            } else if (msg.type === 'keys' && Array.isArray(msg.keys)) {
              ptyManager.sendKeys(ptyId, msg.keys);
            }
          } catch {}
        });
        ws.on('close', () => {
          if (unsub) unsub();
        });
      });
      return;
    }

    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
  });

  // Start listening
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const displayHost = host === '0.0.0.0' ? '127.0.0.1' : host;
  const baseUrl = `http://${displayHost}:${actualPort}`;
  const tokenizedUrl = `${baseUrl}/?token=${standaloneToken}`;

  runtime.setServerUrl(baseUrl);
  const unregisterServer = store.registerServer({
    port: actualPort,
    host: displayHost,
    url: baseUrl,
    bridgeSecret: runtime.bridgeSecret,
    sharedMcpToken: runtime.sharedMcpToken,
  });

  // Sync opt-in MCP bridge if enabled in settings
  const v2Init = store.getV2Settings();
  if (v2Init.mcpEnabled) {
    try { runtime.syncOfficeMcpRegistration(true); } catch {}
  }

  // Kick off async agy metadata fetch (version, auth, models, quota)
  runtime.refreshAgyMeta({ force: true }).then(() => broadcastState('agy_meta')).catch(() => {});
  const usageInterval = setInterval(() => {
    runtime.refreshAgyMeta().then(() => broadcastState('agy_usage')).catch(() => {});
  }, 60_000);
  usageInterval.unref();

  const cleanup = () => {
    clearInterval(usageInterval);
    clearTimeout(broadcastTimer);
    unregisterServer();
    for (const w of watchers) {
      try { w.close(); } catch {}
    }
    for (const ws of officeClients) {
      try { ws.terminate(); } catch {}
    }
    for (const res of sseClients) {
      try { res.end(); } catch {}
    }
    ptyManager.killAll();
    try { stopRemotePortal(); } catch {}
    try { wss.close(); } catch {}
    try { server.closeAllConnections?.(); } catch {}
    try { server.close(); } catch {}
  };

  return {
    server,
    port: actualPort,
    host: displayHost,
    url: baseUrl,
    tokenizedUrl,
    token: standaloneToken,
    store,
    runtime,
    ptyManager,
    pcShellManager,
    worktreeManager,
    mcpHandler,
    close: cleanup,
  };
}
