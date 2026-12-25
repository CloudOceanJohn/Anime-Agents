#!/usr/bin/env node
/**
 * AGY 二次元 Office v2 — Native Antigravity MCP App Server
 * Supports:
 *   - Squad Lead + 48h Q-Version Project Workers + Custom Member Names
 *   - Real-Time Token & API Cost Accounting
 *   - Accurate Timer Countdown vs Overdue Stuck-Timer Detection + One-Click Handoff Recovery
 *   - On-demand AI Persona Oral Progress Reporting + Custom Character Studio (BYOC)
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { OfficeStore } from './store.mjs';
import { scanOfficeState } from './scanner.mjs';
import { generatePersonaReport, chatWithAgent } from './reporter.mjs';
import { startRemotePortal, stopRemotePortal, getRemoteStatus } from './remote-portal.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');

function parseArg(prefix) {
  for (const a of process.argv.slice(2)) {
    if (a.startsWith(prefix)) return a.slice(prefix.length);
  }
  return '';
}

const dataDir = parseArg('--data-dir=') || process.env.PLUGIN_DATA || '';
const appHtmlPath = process.env.AGY_ANIME_OFFICE_HTML || path.join(PLUGIN_ROOT, 'dist', 'app.html');
const store = new OfficeStore(dataDir);

const APP_URI = 'ui://agy-anime-office/app.html';
const APP_ONLY = { ui: { visibility: ['app'] } };

const TOOLS = [
  {
    name: 'open_anime_office',
    title: 'AGY-Anime-Agents',
    description:
      'Open the AGY-Anime-Agents interactive Big Tech Squad HQ dashboard (4 AI department leads + 48h active Q-version project workers, real-time API cost bar, timer countdown & stuck-task recovery, and persona oral reporting).',
    inputSchema: {
      type: 'object',
      properties: {
        demoMode: { type: 'boolean', description: 'Optional: toggle demo mode.' },
      },
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'global', title: 'AGY-Anime-Agents' },
          { type: 'aux_pane', title: 'AGY-Anime-Agents', hideFloatingComposer: true },
        ],
      },
    },
  },
  {
    name: 'office_get_state',
    title: 'Get Live Office State',
    description: 'App-only: poll live squad, Q-worker, timer, API cost, and collaboration snapshot.',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY,
  },
  {
    name: 'office_request_report',
    title: 'Request AI Oral Report',
    description: 'App-only: ask the selected AI lead or project worker to summarize progress using small quota.',
    inputSchema: {
      type: 'object',
      properties: {
        personaId: { type: 'string' },
        sessionId: { type: 'string' },
        forceRefresh: { type: 'boolean' },
      },
      required: ['personaId'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_chat',
    title: 'Chat With Squad Lead or Q-Member',
    description: 'App-only: directly talk to a Department Lead (knowing all her 48h Q-members) or a specific Q-member about her conversation.',
    inputSchema: {
      type: 'object',
      properties: {
        personaId: { type: 'string' },
        sessionId: { type: 'string' },
        message: { type: 'string' },
        history: { type: 'array' },
      },
      required: ['personaId', 'message'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_unstick_session',
    title: 'Unstick / Handoff Stuck Session',
    description:
      'App-only: create a fresh unblocked Antigravity handoff conversation via ConversationService for a timer-stuck or stalled session, or return a ready-to-launch handoff prompt.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
      },
      required: ['sessionId'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_save_config',
    title: 'Save Office Config',
    description: 'App-only: persist theme, currency, memberName, stallSeconds, API settings, or custom characters.',
    inputSchema: {
      type: 'object',
      properties: {
        theme: { type: 'string' },
        currency: { type: 'string' },
        stallSeconds: { type: 'number' },
        recentHours: { type: 'number' },
        autoReportOnClick: { type: 'boolean' },
        demoMode: { type: 'boolean' },
        reporterMode: { type: 'string' },
        unifiedApi: { type: 'object' },
        providerApis: { type: 'object' },
        customCharacter: { type: 'object' },
        memberName: { type: 'object' },
      },
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_upload_avatar',
    title: 'Upload Custom Avatar',
    description: 'App-only: save or clear a custom Q-version or portrait image.',
    inputSchema: {
      type: 'object',
      properties: {
        personaId: { type: 'string' },
        slot: { type: 'string' },
        dataUrl: { type: 'string' },
      },
      required: ['personaId', 'slot'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_remote_portal',
    title: 'Manage Mobile Remote Access Portal & QR Code',
    description: 'App-only: start/stop LAN + ZeroTier + optional Cloudflare Quick Tunnel mobile portal and return inline SVG QR code.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'start', 'tunnel', 'stop'] },
      },
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_ack_session',
    title: 'Acknowledge Completed Session',
    description: 'App-only: mark a finished session as reviewed.',
    inputSchema: {
      type: 'object',
      properties: { sessionId: { type: 'string' } },
      required: ['sessionId'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_jump_session',
    title: 'Jump Directly to Live AI Conversation',
    description: 'App-only: jump straight into a worker conversation (Antigravity open?prompt resume / brain folder, or macOS Terminal codex resume / claude --resume).',
    inputSchema: {
      type: 'object',
      properties: {
        sessionId: { type: 'string' },
        action: { type: 'string', enum: ['jump', 'continue', 'folder'] },
      },
      required: ['sessionId'],
    },
    _meta: APP_ONLY,
  },
  {
    name: 'office_get_transcript',
    title: 'Read Live Session Transcript Turns',
    description: 'App-only: read the latest real conversation messages from the worker transcript JSONL.',
    inputSchema: {
      type: 'object',
      properties: { sessionId: { type: 'string' } },
      required: ['sessionId'],
    },
    _meta: APP_ONLY,
  },
];

function cleanTranscriptText(raw) {
  let text = String(raw || '');
  text = text
    .replace(/<SYSTEM_MESSAGE>[\s\S]*?<\/SYSTEM_MESSAGE>/g, '')
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?(?:<\/ADDITIONAL_METADATA>|$)/g, '')
    .replace(/<environment_context>[\s\S]*?<\/environment_context>/g, '')
    .replace(/<app-context>[\s\S]*?<\/app-context>/g, '')
    .replace(/<permissions instructions>[\s\S]*?<\/permissions instructions>/g, '')
    .replace(/<INSTRUCTIONS>[\s\S]*?<\/INSTRUCTIONS>/g, '')
    .replace(/<\/?USER_REQUEST>/g, '')
    .trim();
  if (!text) return '';
  if (text.startsWith('<CONTEXT_SUMMARY>')) return '';
  if (/^#\s*AGENTS\.md instructions/i.test(text)) return '';
  if (/^You are Codex,\s*an agent/i.test(text)) return '';
  return text;
}

function readSessionTranscript(session, maxTurns = 24) {
  const tp = session?.transcriptPath || '';
  if (!tp || !fs.existsSync(tp)) return [];
  try {
    const raw = fs.readFileSync(tp, 'utf8');
    const lines = raw.split('\n').filter(Boolean);
    const slice = lines.length > 2500 ? lines.slice(-2500) : lines;
    const turns = [];
    for (const ln of slice) {
      let o;
      try { o = JSON.parse(ln); } catch { continue; }
      let role = '';
      let text = '';
      let ts = o.timestamp || o.created_at || o.time || '';

      // 1. Antigravity transcript.jsonl format (`USER_INPUT` + `PLANNER_RESPONSE` with visible `content`)
      if (o.type === 'USER_INPUT') {
        role = 'user';
        text = typeof o.content === 'string' ? o.content : '';
      } else if (o.type === 'PLANNER_RESPONSE' && typeof o.content === 'string' && o.content.trim()) {
        role = 'agent';
        text = o.content;
      } else if (o.type === 'response_item' && o.payload?.type === 'message') {
        // 2. Codex rollout-*.jsonl format — STRICTLY user/assistant only (skip developer/system prompts!)
        if (o.payload.role !== 'user' && o.payload.role !== 'assistant') continue;
        role = o.payload.role === 'user' ? 'user' : 'agent';
        const parts = Array.isArray(o.payload.content) ? o.payload.content : [];
        text = parts.map((c) => c?.text || c?.input_text || c?.output_text || '').filter(Boolean).join('\n');
      } else if (o.type === 'event_msg' && (o.payload?.type === 'user_message' || o.payload?.type === 'agent_message')) {
        role = o.payload.type === 'user_message' ? 'user' : 'agent';
        text = String(o.payload.message || '');
      } else if (o.message && (o.message.role === 'user' || o.message.role === 'assistant') && !o.isMeta) {
        // 3. Claude Code JSONL format
        role = o.message.role === 'user' ? 'user' : 'agent';
        const c = o.message.content;
        text = typeof c === 'string' ? c : (Array.isArray(c) ? c.filter((x) => x?.type === 'text').map((x) => x.text).join('\n') : '');
      } else if (o.type === 'user' || o.role === 'user') {
        role = 'user';
        text = typeof o.text === 'string' ? o.text : (typeof o.content === 'string' ? o.content : '');
      } else if (o.type === 'assistant' || o.type === 'model' || o.role === 'assistant' || o.role === 'model') {
        role = 'agent';
        text = typeof o.text === 'string' ? o.text : (typeof o.content === 'string' ? o.content : '');
      }

      text = cleanTranscriptText(text);
      if (!role || !text || text.length < 2) continue;
      // Avoid duplicate adjacent entries when Codex logs both event_msg and response_item
      const prev = turns[turns.length - 1];
      if (prev && prev.role === role && prev.text === text.slice(0, 700)) continue;
      turns.push({ role, text: text.slice(0, 700), ts });
    }
    return turns.slice(-maxTurns);
  } catch {
    return [];
  }
}

function shQuote(str) {
  return `'${String(str || '').replace(/'/g, `'\\''`)}'`;
}

function runMacOpen(target) {
  return new Promise((resolve) => {
    if (process.platform !== 'darwin' || !target) return resolve(false);
    execFile('open', [target], { timeout: 5000 }, (err) => resolve(!err));
  });
}

function runAppleScript(script) {
  return new Promise((resolve) => {
    if (process.platform !== 'darwin') return resolve(false);
    execFile('osascript', ['-e', script], { timeout: 6000 }, (err) => resolve(!err));
  });
}

async function jumpToSession(session, action = 'jump') {
  const cwd = session.cwd || '';
  const safeId = String(session.id || '')
    .replace(/^(?:agy|codex|claude|deepseek):/i, '')
    .replace(/[^a-zA-Z0-9._-]/g, '');

  if (action === 'folder') {
    const dir = (session.persona === 'gemini' && safeId)
      ? path.join(process.env.HOME || '', '.gemini', 'antigravity', 'brain', safeId)
      : cwd;
    const target = (dir && fs.existsSync(dir)) ? dir : (cwd || path.dirname(session.transcriptPath || ''));
    const opened = await runMacOpen(target);
    return {
      ok: true,
      mode: 'folder',
      opened,
      target,
      message: opened ? `📂 已打开目录：${path.basename(target)}` : `目录路径：${target}`,
    };
  }

  // 1. Codex CLI / Claude Code: REAL direct jump into live CLI conversation via macOS Terminal!
  if (session.persona === 'gpt' || session.persona === 'claude') {
    const cliCmd = session.persona === 'gpt'
      ? `codex resume ${shQuote(safeId)}`
      : `claude --resume ${shQuote(safeId)}`;
    const fullCmd = cwd ? `cd ${shQuote(cwd)} && ${cliCmd}` : cliCmd;
    const escapedForAS = fullCmd.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const launched = await runAppleScript(
      `tell application "Terminal"\nactivate\ndo script "${escapedForAS}"\nend tell`
    );
    return {
      ok: true,
      mode: 'terminal',
      launched,
      command: fullCmd,
      cwd,
      title: session.title || session.project || safeId,
      message: launched
        ? `🚀 已直接打开终端续接 ${session.persona === 'gpt' ? 'Codex' : 'Claude Code'} 原会话！`
        : `请复制终端命令续接：${fullCmd}`,
    };
  }

  // 2. Antigravity (Gemini):
  //    - Antigravity Desktop has NO public URL scheme to switch to an existing conversation ID (`antigravity://open?prompt=` only creates a NEW blank prompt!).
  //    - Therefore default `jump` pins the exact conversation to slot #1 at the top of Antigravity's left sidebar via official `ConversationService/UpdateConversation` (without hijacking user to a blank new chat!) and returns title + live transcript!
  //    - Only explicit `action === 'continue'` opens `antigravity://open?prompt=...` for new-window continuation.
  if (session.persona === 'gemini') {
    const conversationUrl = `conversation://${safeId}`;
    const title = session.title || session.project || safeId;
    let pinned = false;
    const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
    const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
    if (lsAddr && csrf && safeId) {
      try {
        const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/UpdateConversation`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Connect-Protocol-Version': '1',
            'x-antigravity-csrf-token': csrf,
          },
          body: JSON.stringify({ conversationId: safeId, annotations: { pinned: true } }),
          signal: AbortSignal.timeout(4000),
        });
        pinned = resp.ok;
      } catch {}
    }

    let launched = false;
    if (action === 'continue') {
      const prompt = `请读取并继续对话「${title}」（ID: ${safeId}${cwd ? `，工作目录: ${cwd}` : ''}），先简述最新进展再等待我下一步指示。`;
      const deepUrl = `antigravity://open?prompt=${encodeURIComponent(prompt)}`;
      launched = await runMacOpen(deepUrl);
    }

    return {
      ok: true,
      mode: 'antigravity',
      action,
      launched,
      pinned,
      conversationUrl,
      transcriptPath: session.transcriptPath || '',
      title,
      cwd,
      message: action === 'continue' && launched
        ? `⚡ 已在 Antigravity 新开续聊窗口并预填「${title.slice(0, 16)}」上下文！`
        : pinned
          ? `📌 已将「${title.slice(0, 18)}」置顶到 Antigravity 左侧栏最顶部，点击侧栏第 1 条即可直进！`
          : `💬 已为你展开「${title.slice(0, 18)}」完整原对话（标题已复制，侧栏搜索一键直达）`,
    };
  }

  // 3. DeepSeek / workspace fallback
  const openedDir = await runMacOpen(cwd);
  return {
    ok: true,
    mode: 'workspace',
    openedDir,
    cwd,
    transcriptPath: session.transcriptPath || '',
    title: session.title || session.project || safeId,
    message: openedDir ? `📂 已打开项目目录：${cwd}` : '已查看会话记录。',
  };
}

async function tryLaunchHandoffConversation(session) {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  const promptText =
    session.handoffPrompt ||
    `[AGY 二次元 Office 接力唤醒] 请接力继续项目「${session.project}」（${session.title}），先检查最新运行状态再推进下一步。`;

  if (lsAddr && csrf) {
    try {
      const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/CreateConversation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrf,
        },
        body: JSON.stringify({
          title: `⚡接力 · ${session.project}`.slice(0, 48),
          model: 'pro',
          tags: ['agy-anime-office-handoff'],
          prompt: [{ text: promptText }],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const data = await resp.json();
        return {
          launched: true,
          method: 'ConversationService',
          newConversationId: data?.conversation?.id || '',
          handoffPrompt: promptText,
        };
      }
    } catch {}
  }

  return {
    launched: false,
    method: 'client-fallback',
    handoffPrompt: promptText,
  };
}

function buildTextSummary(snapshot) {
  const tu = snapshot.totalUsage || {};
  const lines = [
    `AGY 二次元 Office v2 总部快照${snapshot.demoMode ? ' [演示模式]' : ''}:`,
    `- 进行中: ${snapshot.stats.working} | 定时挂机: ${snapshot.stats.waitingTimer} | 圆桌讨论: ${snapshot.stats.discussing} | 卡死告警: ${snapshot.stats.attention} | 近48h估算API: ¥${(tu.costCny || 0).toFixed(2)} (${((tu.totalTokens || 0) / 1e6).toFixed(2)}M tok)`,
  ];
  for (const sq of snapshot.squads) {
    lines.push(
      `- ${sq.meta.name}: ${sq.sessionCount}个活跃项目 · 估算 ¥${(sq.usage.costCny || 0).toFixed(2)}${sq.isProcessOnline ? ' · 进程在线' : ''}`
    );
  }
  return lines.join('\n');
}

async function handleToolCall(name, args = {}) {
  if (name === 'open_anime_office') {
    if (typeof args.demoMode === 'boolean') store.saveConfig({ demoMode: args.demoMode });
    const snapshot = scanOfficeState(store);
    const config = {
      ...store.getPublicConfig(),
      heliumReady: Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN),
    };
    const customAvatars = store.getCustomAvatarsDataUrls();
    return {
      content: [{ type: 'text', text: buildTextSummary(snapshot) }],
      structuredContent: { snapshot, config, customAvatars },
    };
  }

  if (name === 'office_get_state') {
    const snapshot = scanOfficeState(store);
    const config = {
      ...store.getPublicConfig(),
      heliumReady: Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN),
    };
    return {
      content: [{ type: 'text', text: 'OK' }],
      structuredContent: { snapshot, config },
    };
  }

  if (name === 'office_request_report') {
    const snapshot = scanOfficeState(store);
    const report = await generatePersonaReport({
      store,
      snapshot,
      personaId: args.personaId,
      sessionId: args.sessionId || '',
      forceRefresh: Boolean(args.forceRefresh),
    });
    return {
      content: [{ type: 'text', text: report.personaLine }],
      structuredContent: { report },
    };
  }

  if (name === 'office_chat') {
    const snapshot = scanOfficeState(store);
    const chat = await chatWithAgent({
      store,
      snapshot,
      personaId: args.personaId,
      sessionId: args.sessionId || '',
      message: args.message || '',
      history: args.history || [],
    });
    return {
      content: [{ type: 'text', text: chat.reply }],
      structuredContent: { chat },
    };
  }

  if (name === 'office_unstick_session') {
    const snapshot = scanOfficeState(store);
    const session = snapshot.sessions.find((s) => s.id === args.sessionId);
    if (!session) throw new Error(`Session not found: ${args.sessionId}`);
    const result = await tryLaunchHandoffConversation(session);
    return {
      content: [{ type: 'text', text: result.launched ? 'Launched fresh handoff conversation' : 'Prepared handoff prompt' }],
      structuredContent: { unstick: result },
    };
  }

  if (name === 'office_save_config') {
    const config = store.saveConfig(args || {});
    const snapshot = scanOfficeState(store);
    return {
      content: [{ type: 'text', text: 'Config saved' }],
      structuredContent: { config, snapshot },
    };
  }

  if (name === 'office_upload_avatar') {
    const result = store.saveCustomAvatar(args.personaId, args.slot, args.dataUrl || '');
    const customAvatars = store.getCustomAvatarsDataUrls();
    const snapshot = scanOfficeState(store);
    return {
      content: [{ type: 'text', text: 'Avatar updated' }],
      structuredContent: { result, customAvatars, snapshot },
    };
  }

  if (name === 'office_remote_portal') {
    const act = args.action || 'status';
    let remote;
    if (act === 'stop') remote = stopRemotePortal();
    else if (act === 'start') remote = await startRemotePortal({ store, appHtmlPath, enableTunnel: false });
    else if (act === 'tunnel') remote = await startRemotePortal({ store, appHtmlPath, enableTunnel: true });
    else remote = getRemoteStatus();
    return {
      content: [{ type: 'text', text: remote.running ? `Remote portal active: ${remote.primaryUrl}` : 'Remote portal stopped' }],
      structuredContent: { remote },
    };
  }

  if (name === 'office_ack_session') {
    if (args.sessionId) store.ackSession(args.sessionId);
    const snapshot = scanOfficeState(store);
    return {
      content: [{ type: 'text', text: 'Session acknowledged' }],
      structuredContent: { snapshot },
    };
  }

  if (name === 'office_jump_session') {
    const snapshot = scanOfficeState(store);
    const session = snapshot.sessions.find((s) => s.id === args.sessionId);
    if (!session) throw new Error(`Session not found: ${args.sessionId}`);
    const jump = await jumpToSession(session, args.action || 'jump');
    return {
      content: [{ type: 'text', text: jump.message }],
      structuredContent: { jump },
    };
  }

  if (name === 'office_get_transcript') {
    const snapshot = scanOfficeState(store);
    const session = snapshot.sessions.find((s) => s.id === args.sessionId);
    if (!session) throw new Error(`Session not found: ${args.sessionId}`);
    const turns = readSessionTranscript(session, 24);
    return {
      content: [{ type: 'text', text: `Loaded ${turns.length} turns` }],
      structuredContent: { sessionId: session.id, turns },
    };
  }

  throw { code: -32601, message: `Unknown tool: ${name}` };
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handleRequest(req) {
  const { id, method, params } = req;
  if (id === undefined || id === null) return;
  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-06-18',
          capabilities: { tools: { listChanged: false }, resources: { subscribe: false, listChanged: false } },
          serverInfo: { name: 'agy-anime-office', version: '1.0.0' },
        },
      });
      return;
    }
    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }
    if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }
    if (method === 'tools/call') {
      const result = await handleToolCall(params?.name, params?.arguments || {});
      send({ jsonrpc: '2.0', id, result });
      return;
    }
    if (method === 'resources/list') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'AGY-Anime-Agents UI',
              description: 'Interactive Big Tech Anime Squad HQ dashboard',
              mimeType: 'text/html;profile=mcp-app',
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
      return;
    }
    if (method === 'resources/read') {
      if (params?.uri !== APP_URI) {
        send({ jsonrpc: '2.0', id, error: { code: -32002, message: `Resource not found: ${params?.uri}` } });
        return;
      }
      const html = fs.readFileSync(appHtmlPath, 'utf8');
      send({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [{ uri: APP_URI, mimeType: 'text/html;profile=mcp-app', text: html, _meta: { ui: { prefersBorder: false } } }],
        },
      });
      return;
    }
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  } catch (err) {
    send({ jsonrpc: '2.0', id, error: { code: typeof err?.code === 'number' ? err.code : -32603, message: err?.message || String(err) } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed)).catch((e) => process.stderr.write(`[agy-anime-office] ${e?.stack || e}\n`));
  } catch (e) {
    process.stderr.write(`[agy-anime-office] parse error: ${e?.message || e}\n`);
  }
});
