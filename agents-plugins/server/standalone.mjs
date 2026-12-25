#!/usr/bin/env node
/**
 * Standalone local web server for AGY-Anime-Agents (with real-time Hooks/FS SSE push!)
 * Usage: npx agy-anime-agents [--port=18920] [--no-open]
 *    or: node server/standalone.mjs [--port=18920]
 */
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OfficeStore } from './store.mjs';
import { scanOfficeState } from './scanner.mjs';
import { generatePersonaReport, chatWithAgent } from './reporter.mjs';
import { startRemotePortal, stopRemotePortal, getRemoteStatus } from './remote-portal.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const appHtmlPath = path.join(PLUGIN_ROOT, 'dist', 'app.html');

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 2 * 1024 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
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

export function startStandaloneServer({ port = 18920, host = '127.0.0.1', dataDir = '' } = {}) {
  const store = new OfficeStore(dataDir);
  const sseClients = new Set();
  let broadcastTimer = null;

  function broadcastLiveState(reason = 'fs') {
    if (sseClients.size === 0) return;
    clearTimeout(broadcastTimer);
    broadcastTimer = setTimeout(() => {
      try {
        const payload = JSON.stringify({
          reason,
          snapshot: scanOfficeState(store),
          config: store.getPublicConfig(),
          customAvatars: store.getCustomAvatarsDataUrls(),
        });
        const frame = `event: state\ndata: ${payload}\n\n`;
        for (const client of sseClients) {
          try { client.write(frame); } catch { sseClients.delete(client); }
        }
      } catch {}
    }, 140);
  }

  // Hooks-first + local transcript FS watchers for <150ms live push!
  const watchTargets = [
    path.dirname(store.eventsPath),
    path.join(os.homedir(), '.gemini', 'antigravity', 'brain'),
    path.join(os.homedir(), '.codex', 'sessions'),
    path.join(os.homedir(), '.claude', 'projects'),
  ];
  const watchers = [];
  for (const dir of watchTargets) {
    try {
      if (!fs.existsSync(dir)) continue;
      const w = fs.watch(dir, { recursive: process.platform === 'darwin' || process.platform === 'win32' }, () => {
        broadcastLiveState('hook_or_fs');
      });
      w.on('error', () => {});
      watchers.push(w);
    } catch {}
  }

  const keepAlive = setInterval(() => {
    for (const client of sseClients) {
      try { client.write(': ping\n\n'); } catch { sseClients.delete(client); }
    }
  }, 15000);
  keepAlive.unref();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://${host}:${port}`);
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fs.readFileSync(appHtmlPath, 'utf8'));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });
        res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, mode: 'hooks_sse' })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/state') {
      sendJson(res, 200, {
        snapshot: scanOfficeState(store),
        config: store.getPublicConfig(),
        customAvatars: store.getCustomAvatarsDataUrls(),
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/report') {
      const body = await readBody(req);
      const report = await generatePersonaReport({
        store,
        snapshot: scanOfficeState(store),
        personaId: body.personaId,
        sessionId: body.sessionId || '',
        forceRefresh: Boolean(body.forceRefresh),
      });
      sendJson(res, 200, { report });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const body = await readBody(req);
      const chat = await chatWithAgent({
        store,
        snapshot: scanOfficeState(store),
        personaId: body.personaId,
        sessionId: body.sessionId || '',
        message: body.message || '',
        history: body.history || [],
      });
      sendJson(res, 200, { chat });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/unstick') {
      const body = await readBody(req);
      const snap = scanOfficeState(store);
      const s = snap.sessions.find((x) => x.id === body.sessionId);
      sendJson(res, 200, {
        unstick: { launched: false, method: 'clipboard', handoffPrompt: s?.handoffPrompt || '' },
      });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/config') {
      const config = store.saveConfig(await readBody(req));
      sendJson(res, 200, { config, snapshot: scanOfficeState(store) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/avatar') {
      const body = await readBody(req);
      const result = store.saveCustomAvatar(body.personaId, body.slot, body.dataUrl || '');
      sendJson(res, 200, { result, customAvatars: store.getCustomAvatarsDataUrls(), snapshot: scanOfficeState(store) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/ack') {
      const body = await readBody(req);
      if (body.sessionId) store.ackSession(body.sessionId);
      sendJson(res, 200, { snapshot: scanOfficeState(store) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/transcript') {
      const body = await readBody(req);
      const snap = scanOfficeState(store);
      const s = snap.sessions.find((x) => x.id === body.sessionId);
      const turns = [];
      if (s?.transcriptPath && fs.existsSync(s.transcriptPath)) {
        const allLines = fs.readFileSync(s.transcriptPath, 'utf8').split('\n').filter(Boolean);
        const slice = allLines.length > 2500 ? allLines.slice(-2500) : allLines;
        for (const ln of slice) {
          try {
            const o = JSON.parse(ln);
            let role = '', text = '';
            if (o.type === 'USER_INPUT') { role = 'user'; text = typeof o.content === 'string' ? o.content : ''; }
            else if (o.type === 'PLANNER_RESPONSE' && typeof o.content === 'string' && o.content.trim()) { role = 'agent'; text = o.content; }
            else if (o.type === 'response_item' && o.payload?.type === 'message') {
              if (o.payload.role !== 'user' && o.payload.role !== 'assistant') continue;
              role = o.payload.role === 'user' ? 'user' : 'agent';
              text = (o.payload.content || []).map((c) => c?.text || c?.input_text || c?.output_text || '').filter(Boolean).join('\n');
            } else if (o.type === 'event_msg' && (o.payload?.type === 'user_message' || o.payload?.type === 'agent_message')) {
              role = o.payload.type === 'user_message' ? 'user' : 'agent';
              text = String(o.payload.message || '');
            } else if (o.message && (o.message.role === 'user' || o.message.role === 'assistant') && !o.isMeta) {
              role = o.message.role === 'user' ? 'user' : 'agent';
              const c = o.message.content;
              text = typeof c === 'string' ? c : (Array.isArray(c) ? c.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '');
            }
            text = String(text || '')
              .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, '')
              .replace(/<ADDITIONAL_METADATA>[\s\S]*?(?:<\/ADDITIONAL_METADATA>|$)/g, '')
              .replace(/<environment_context>[\s\S]*?<\/environment_context>/g, '')
              .replace(/<app-context>[\s\S]*?<\/app-context>/g, '')
              .replace(/<permissions instructions>[\s\S]*?<\/permissions instructions>/g, '')
              .replace(/<INSTRUCTIONS>[\s\S]*?<\/INSTRUCTIONS>/g, '')
              .replace(/<\/?USER_REQUEST>/g, '')
              .trim();
            if (!role || text.length < 2 || text.startsWith('<CONTEXT_SUMMARY>') || /^#\s*AGENTS\.md instructions/i.test(text) || /^You are Codex,\s*an agent/i.test(text)) continue;
            const prev = turns[turns.length - 1];
            if (prev && prev.role === role && prev.text === text.slice(0, 700)) continue;
            turns.push({ role, text: text.slice(0, 700), ts: o.timestamp || o.created_at || '' });
          } catch {}
        }
      }
      sendJson(res, 200, { sessionId: body.sessionId, turns: turns.slice(-24) });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/jump') {
      const body = await readBody(req);
      const snap = scanOfficeState(store);
      const s = snap.sessions.find((x) => x.id === body.sessionId);
      if (!s) {
        sendJson(res, 404, { error: 'Session not found' });
        return;
      }
      const safeId = String(s.id || '')
        .replace(/^(?:agy|codex|claude|deepseek):/i, '')
        .replace(/[^a-zA-Z0-9._-]/g, '');
      const action = body.action || 'jump';
      if (action === 'folder') {
        const dir = (s.persona === 'gemini' && safeId)
          ? path.join(process.env.HOME || '', '.gemini', 'antigravity', 'brain', safeId)
          : (s.cwd || '');
        const target = (dir && fs.existsSync(dir)) ? dir : (s.cwd || path.dirname(s.transcriptPath || ''));
        const opened = await new Promise((r) => process.platform === 'darwin' && target ? execFile('open', [target], { timeout: 5000 }, (e) => r(!e)) : r(false));
        sendJson(res, 200, { jump: { ok: true, mode: 'folder', opened, target, message: opened ? `📂 已打开目录：${path.basename(target)}` : target } });
        return;
      }
      if (s.persona === 'gemini') {
        const title = s.title || s.project || safeId;
        let launched = false;
        if (action === 'continue') {
          const prompt = `请读取并继续对话「${title}」（ID: ${safeId}${s.cwd ? `，工作目录: ${s.cwd}` : ''}），先简述最新进展再等待我下一步指示。`;
          const deepUrl = `antigravity://open?prompt=${encodeURIComponent(prompt)}`;
          launched = await new Promise((r) => process.platform === 'darwin' ? execFile('open', [deepUrl], { timeout: 5000 }, (e) => r(!e)) : r(false));
        }
        sendJson(res, 200, {
          jump: {
            ok: true,
            mode: 'antigravity',
            action,
            launched,
            pinned: false,
            conversationUrl: `conversation://${safeId}`,
            transcriptPath: s.transcriptPath || '',
            title,
            cwd: s.cwd || '',
            message: action === 'continue' && launched
              ? `⚡ 已在 Antigravity 新开续聊窗口并预填「${title.slice(0, 16)}」上下文！`
              : `💬 已为你展开「${title.slice(0, 18)}」完整原对话（标题已复制，侧栏搜索即进）`,
          },
        });
        return;
      }
      if (s.persona === 'gpt' || s.persona === 'claude') {
        const shQ = (v) => `'${String(v || '').replace(/'/g, `'\\''`)}'`;
        const cli = s.persona === 'gpt' ? `codex resume ${shQ(safeId)}` : `claude --resume ${shQ(safeId)}`;
        const cmd = s.cwd ? `cd ${shQ(s.cwd)} && ${cli}` : cli;
        const escAS = cmd.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        const launched = await new Promise((resolve) => {
          if (process.platform !== 'darwin') return resolve(false);
          execFile('osascript', ['-e', `tell application "Terminal"\nactivate\ndo script "${escAS}"\nend tell`], { timeout: 6000 }, (err) => resolve(!err));
        });
        sendJson(res, 200, {
          jump: {
            ok: true,
            mode: 'terminal',
            launched,
            command: cmd,
            cwd: s.cwd || '',
            title: s.title || s.project || safeId,
            message: launched ? `已在终端直接续接 ${s.persona === 'gpt' ? 'Codex' : 'Claude Code'} 会话！` : `请复制命令续接：${cmd}`,
          },
        });
        return;
      }
      sendJson(res, 200, { jump: { ok: true, mode: 'workspace', cwd: s.cwd || '', title: s.title || '', message: '已定位工作目录' } });
      return;
    }
    if (req.method === 'POST' && url.pathname === '/api/remote') {
      const body = await readBody(req);
      const act = body.action || 'status';
      let remote;
      if (act === 'stop') remote = stopRemotePortal();
      else if (act === 'start') remote = await startRemotePortal({ store, appHtmlPath, enableTunnel: false });
      else if (act === 'tunnel') remote = await startRemotePortal({ store, appHtmlPath, enableTunnel: true });
      else remote = getRemoteStatus();
      sendJson(res, 200, { remote });
      return;
    }
    res.writeHead(404);
    res.end('Not Found');
  } catch (e) {
    sendJson(res, 500, { error: String(e?.message || e) });
  }
});

  server.on('close', () => {
    clearInterval(keepAlive);
    for (const w of watchers) { try { w.close(); } catch {} }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      resolve({ server, port, host, url: `http://${host}:${port}` });
    });
  });
}

// Run directly via `node server/standalone.mjs [--port=18920]`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const PORT = Number(process.argv.find((a) => a.startsWith('--port='))?.split('=')[1] || 18920);
  const HOST = process.argv.find((a) => a.startsWith('--host='))?.split('=')[1] || '127.0.0.1';
  startStandaloneServer({ port: PORT, host: HOST }).then(({ url }) => {
    console.log(`AGY-Anime-Agents standalone running at ${url} (Hooks+SSE live push active)`);
  }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
