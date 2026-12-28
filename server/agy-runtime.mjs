/**
 * Deep Native Google Antigravity CLI (`agy`) Runtime Controller.
 * Orchestrates live PTY-backed `agy` sessions, session-scoped `--settings` statusLine telemetry,
 * hooks ingestion, live models & quota bars (`agy usage --json`), per-directory recent
 * conversations & 1-click resume, Git worktrees, and unified HQ snapshot fusion.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { scanOfficeState } from './scanner.mjs';
import { DECOR_CATALOG } from './config-store.mjs';
import { stripAnsi } from './pty-manager.mjs';

let DatabaseSync = null;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, '..');

const HOME = os.homedir();
const BRAIN_DIR = path.join(HOME, '.gemini', 'antigravity', 'brain');
const CLI_BRAIN_DIR = path.join(HOME, '.gemini', 'antigravity-cli', 'brain');
const APP_DB_PATH = path.join(HOME, '.gemini', 'antigravity', 'conversation_summaries.db');
const CLI_DB_PATH = path.join(HOME, '.gemini', 'antigravity-cli', 'conversation_summaries.db');
const CODEX_DB_PATH = path.join(HOME, '.codex', 'state_5.sqlite');
const CLAUDE_PROJECTS_DIR = path.join(HOME, '.claude', 'projects');
const GLOBAL_HOOKS_PATH = path.join(HOME, '.gemini', 'config', 'hooks.json');
const GLOBAL_MCP_PATH = path.join(HOME, '.gemini', 'config', 'mcp_config.json');

export function resolveBinaryPath(name, extraCandidates = [], {
  platform = process.platform,
  pathEnv = process.env.PATH || '',
  homeDir = HOME,
  appData = process.env.APPDATA || '',
  delimiter = platform === 'win32' ? ';' : ':',
} = {}) {
  // win32: npm-style global installs expose CLIs as .cmd/.bat shims (no .exe on PATH).
  // Try .exe first so real native binaries always take precedence over shims.
  const exts = platform === 'win32' ? ['.exe', '.cmd', '.bat'] : [''];
  const expandCandidate = (raw) => {
    if (!raw) return [];
    const lower = raw.toLowerCase();
    if (platform === 'win32' && !exts.some((e) => lower.endsWith(e))) {
      return exts.map((e) => `${raw}${e}`);
    }
    return [raw];
  };

  const baseDirs = platform === 'win32'
    ? [
        appData ? path.join(appData, 'npm') : '',
        path.join(homeDir, '.local', 'bin'),
        path.join(homeDir, '.npm-global', 'bin'),
      ].filter(Boolean)
    : [
        path.join(homeDir, '.local', 'bin'),
        path.join(homeDir, '.npm-global', 'bin'),
        '/opt/homebrew/bin',
        '/usr/local/bin',
      ];

  const candidates = [
    ...extraCandidates.flatMap(expandCandidate),
    ...baseDirs.flatMap((d) => exts.map((e) => path.join(d, `${name}${e}`))),
  ].filter(Boolean);

  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {}
  }
  const pathDirs = String(pathEnv || '').split(delimiter).filter(Boolean);
  for (const d of pathDirs) {
    for (const e of exts) {
      const full = path.join(d, `${name}${e}`);
      try {
        if (fs.existsSync(full)) return full;
      } catch {}
    }
  }
  return '';
}

function parseWorkspaceUriToPath(raw) {
  if (!raw) return '';
  const str = String(raw);
  const m = str.match(/file:\/\/(\/[^"',\s\]]+)/);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  }
  if (str.startsWith('/')) return str.trim();
  return '';
}

function readAgySummariesDb(dbPath) {
  const map = new Map();
  if (!DatabaseSync || !fs.existsSync(dbPath)) return map;
  let db = null;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db.prepare(
      'SELECT conversation_id, title, preview, workspace_uris, last_modified_time, parent_conversation_id FROM conversation_summaries ORDER BY last_modified_time DESC LIMIT 120'
    ).all();
    for (const r of rows) {
      if (!r.conversation_id) continue;
      map.set(String(r.conversation_id), {
        title: String(r.title || '').trim(),
        preview: String(r.preview || '').trim(),
        cwd: parseWorkspaceUriToPath(r.workspace_uris),
        updatedAt: r.last_modified_time ? Date.parse(String(r.last_modified_time)) || 0 : 0,
        parentId: String(r.parent_conversation_id || '').trim(),
      });
    }
  } catch {}
  try { db?.close(); } catch {}
  return map;
}

function readCodexThreadsDb() {
  const rowsOut = [];
  if (!DatabaseSync || !fs.existsSync(CODEX_DB_PATH)) return rowsOut;
  let db = null;
  try {
    db = new DatabaseSync(CODEX_DB_PATH, { readOnly: true });
    const cols = db.prepare('PRAGMA table_info(threads)').all().map((c) => c.name);
    if (!cols.includes('id')) return rowsOut;
    const sel = ['id', 'title', 'cwd', 'updated_at', 'created_at', 'model'].filter((c) => cols.includes(c));
    const rows = db.prepare(`SELECT ${sel.join(', ')} FROM threads ORDER BY updated_at DESC LIMIT 60`).all();
    for (const r of rows) {
      const updRaw = Number(r.updated_at || r.created_at || 0);
      const updatedAt = updRaw > 1e12 ? updRaw : updRaw * 1000;
      rowsOut.push({
        id: String(r.id),
        title: String(r.title || '').replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 90),
        cwd: String(r.cwd || '').trim(),
        model: String(r.model || 'Codex').trim(),
        updatedAt,
      });
    }
  } catch {}
  try { db?.close(); } catch {}
  return rowsOut;
}

const WING_ORDER = ['gemini', 'claude', 'gpt', 'deepseek'];

function execFileAsync(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const winCmdShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(String(cmd || ''));
    execFile(cmd, args, { encoding: 'utf8', timeout: 15000, ...(winCmdShell ? { shell: true } : {}), ...opts }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        reject(err);
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

function classifyAgyToolAction(toolName, toolArgs = '', event = '') {
  const n = String(toolName || '').toLowerCase();
  if (event === 'PermissionRequest') {
    return { kind: 'permission', icon: '🙋', chip: '🙋 等同意', shortLabel: '等待终端授权确认', detail: toolArgs || toolName };
  }
  if (!n) return null;
  if (n.includes('read') || n.includes('view') || n.includes('find') || n.includes('grep') || n.includes('list') || n.includes('search_files')) {
    return { kind: 'read', icon: '📖', chip: '📖 读代码', shortLabel: `读取 ${toolArgs.split('/').pop() || '文件'}`, detail: toolArgs };
  }
  if (n.includes('edit') || n.includes('write') || n.includes('replace') || n.includes('patch') || n.includes('notebook')) {
    return { kind: 'write', icon: '⌨️', chip: '⌨️ 改代码', shortLabel: `修改 ${toolArgs.split('/').pop() || '代码'}`, detail: toolArgs };
  }
  if (n.includes('command') || n.includes('shell') || n.includes('bash') || n.includes('exec') || n.includes('terminal')) {
    return { kind: 'terminal', icon: '🖥️', chip: '>_ 跑终端', shortLabel: `执行 ${toolArgs.slice(0, 26) || '命令'}`, detail: toolArgs };
  }
  if (n.includes('subagent') || n.includes('swarm') || n.includes('workflow')) {
    return { kind: 'subagent', icon: '⚡', chip: '⚡ 唤替身', shortLabel: `派发子代理 ${toolArgs.slice(0, 20)}`, detail: toolArgs };
  }
  if (n.includes('web') || n.includes('browser') || n.includes('fetch') || n.includes('mcp')) {
    return { kind: 'web', icon: '🌐', chip: '🌐 联工具', shortLabel: `${toolName} ${toolArgs.slice(0, 20)}`, detail: toolArgs };
  }
  return { kind: 'tool', icon: '🛠️', chip: `🛠️ ${toolName.slice(0, 10)}`, shortLabel: toolName, detail: toolArgs };
}

function inferPersonaFromModel(modelId = '') {
  const m = String(modelId || '').toLowerCase();
  if (m.includes('claude')) return 'claude';
  if (m.includes('gpt') || m.includes('codex') || m.includes('orchestrator')) return 'gpt';
  if (m.includes('deepseek')) return 'deepseek';
  return 'gemini';
}

export class AgyRuntime extends EventEmitter {
  constructor({ store, ptyManager, worktreeManager, pcShellManager, startDir = process.cwd() }) {
    super();
    this.store = store;
    this.ptyManager = ptyManager;
    this.worktreeManager = worktreeManager;
    this.pcShellManager = pcShellManager;
    this.startDir = path.resolve(startDir || process.cwd());

    this.serverUrl = '';
    this.bridgeSecret = crypto.randomBytes(20).toString('hex');
    this.sharedMcpToken = crypto.randomBytes(24).toString('hex');

    this.agyBin = this._resolveBinary('agy', [path.join(HOME, '.local', 'bin', 'agy'), process.env.AGY_BIN]);
    this.claudeBin = this._resolveBinary('claude', [path.join(HOME, '.npm-global', 'bin', 'claude')]);
    this.codexBin = this._resolveBinary('codex', [path.join(HOME, '.npm-global', 'bin', 'codex')]);
    this.deepseekBin =
      this._resolveBinary('deepseek') ||
      this._resolveBinary('dsh') ||
      this._resolveBinary('opencode');

    this.agyInfo = {
      installed: Boolean(this.agyBin),
      path: this.agyBin || '',
      version: '',
      signedIn: false,
      authSummary: '',
    };
    this.models = [];
    this.usage = null;
    this.lastUsageFetch = 0;

    /** @type {Map<string, any>} */
    this.agents = new Map();
    /** @type {Map<string, string>} token -> agentId */
    this.mcpTokens = new Map();

    // Recent conversations cache
    this._convCache = { ts: 0, items: [] };

    this.ptyManager.on('exit', ({ id, kind, pid, exitCode, signal }) => {
      if (kind !== 'agent') return;
      const ag = this.agents.get(id);
      if (!ag) return;
      ag.exited = true;
      ag.exitCode = exitCode;
      ag.signal = signal;
      ag.state = 'done';
      ag.endedAt = Date.now();
      this.store.unregisterMcpAgentPid(pid);
      if (ag.mcpToken) this.mcpTokens.delete(ag.mcpToken);
      if (ag.tempMcpConfigPath) {
        try { fs.unlinkSync(ag.tempMcpConfigPath); } catch {}
      }
      this.emit('theater', { type: 'agent_exited', agentId: id, exitCode });
      this.emit('changed', { reason: 'agent_exit', agentId: id });
    });

    this.ptyManager.on('data', ({ id, kind, data }) => {
      if (kind !== 'agent') return;
      const ag = this.agents.get(id);
      if (!ag || ag.exited) return;
      const now = Date.now();
      ag.lastOutputAt = now;
      ag.outputBytes = (ag.outputBytes || 0) + Buffer.byteLength(data, 'utf8');
      // For CLIs without statusLine (claude / codex / deepseek), infer live working bursts ONLY after user gave a task!
      if (ag.provider !== 'agy' && ag.hasTask && now - ag.createdAt > 1800) {
        const plain = stripAnsi(data).trim();
        if (plain.length >= 24) {
          const prev = ag.state;
          ag.state = 'working';
          if (!ag.workStartedAt) ag.workStartedAt = now;
          ag.lastActivityAt = now;
          ag.toolAction = ag.toolAction || { kind: 'write', icon: '⌨️', chip: '⌨️ 执行中', shortLabel: `${ag.provider} 实时处理中...`, detail: '' };
          if (prev !== 'working') this.emit('changed', { reason: 'pty_active', agentId: id });
          clearTimeout(ag._idleTimer);
          ag._idleTimer = setTimeout(() => {
            if (!ag.exited && ag.state === 'working' && Date.now() - ag.lastOutputAt >= 4200) {
              ag.state = 'ready';
              ag.toolAction = null;
              this.emit('changed', { reason: 'pty_idle', agentId: id });
            }
          }, 4500);
          ag._idleTimer.unref?.();
        }
      }
    });
  }

  setServerUrl(url) {
    this.serverUrl = url;
  }

  _resolveBinary(name, extraCandidates = []) {
    return resolveBinaryPath(name, extraCandidates);
  }

  _resolveAgyBinary() {
    return this._resolveBinary('agy', [path.join(HOME, '.local', 'bin', 'agy'), process.env.AGY_BIN]);
  }

  getProvidersInfo() {
    this.agyBin = this._resolveAgyBinary();
    this.claudeBin = this._resolveBinary('claude', [path.join(HOME, '.npm-global', 'bin', 'claude')]);
    this.codexBin = this._resolveBinary('codex', [path.join(HOME, '.npm-global', 'bin', 'codex')]);
    this.deepseekBin =
      this._resolveBinary('deepseek') ||
      this._resolveBinary('dsh') ||
      this._resolveBinary('opencode');
    return {
      agy:      { id: 'agy',      label: 'Antigravity (agy)', personaId: 'gemini',   installed: Boolean(this.agyBin),      path: this.agyBin || '' },
      claude:   { id: 'claude',   label: 'Claude Code',       personaId: 'claude',   installed: Boolean(this.claudeBin),   path: this.claudeBin || '' },
      codex:    { id: 'codex',    label: 'OpenAI Codex',      personaId: 'gpt',      installed: Boolean(this.codexBin),    path: this.codexBin || '' },
      deepseek: { id: 'deepseek', label: 'DeepSeek CLI',      personaId: 'deepseek', installed: Boolean(this.deepseekBin || this.agyBin), path: this.deepseekBin || this.agyBin || '', fallbackAgy: !this.deepseekBin && Boolean(this.agyBin) },
    };
  }

  _buildAgyEnv(extra = {}) {
    const extraBins = [
      path.join(HOME, '.local', 'bin'),
      path.join(HOME, '.npm-global', 'bin'),
      '/opt/homebrew/bin',
    ];
    let mergedPath = process.env.PATH || '';
    for (const b of extraBins) {
      if (!mergedPath.includes(b)) mergedPath = `${b}${path.delimiter}${mergedPath}`;
    }
    return {
      ...process.env,
      PATH: mergedPath,
      ...extra,
    };
  }

  async refreshAgyMeta({ force = false } = {}) {
    this.agyBin = this._resolveAgyBinary();
    this.agyInfo.installed = Boolean(this.agyBin);
    this.agyInfo.path = this.agyBin || '';
    if (!this.agyBin) return this.agyInfo;

    const env = this._buildAgyEnv();
    const tasks = [];

    if (!this.agyInfo.version || force) {
      tasks.push(
        execFileAsync(this.agyBin, ['--version'], { env, timeout: 5000 })
          .then(({ stdout }) => { this.agyInfo.version = stripAnsi(stdout).trim(); })
          .catch(() => {})
      );
      tasks.push(
        execFileAsync(this.agyBin, ['login', '--status'], { env, timeout: 6000 })
          .then(({ stdout }) => {
            const s = stripAnsi(stdout).trim();
            this.agyInfo.signedIn = true;
            this.agyInfo.authSummary = s;
          })
          .catch((e) => {
            this.agyInfo.signedIn = false;
            this.agyInfo.authSummary = stripAnsi(e?.stdout || e?.stderr || 'Not signed in').trim();
          })
      );
    }

    if (this.models.length === 0 || force) {
      tasks.push(
        execFileAsync(this.agyBin, ['models'], { env, timeout: 12000 })
          .then(({ stdout }) => {
            const clean = stripAnsi(stdout);
            const parsed = [];
            for (const line of clean.split('\n')) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith('Fetching') || trimmed.startsWith('⠋') || trimmed.startsWith('✓')) continue;
              const m = trimmed.match(/^([a-z0-9._-]+)\s{2,}(.+)$/) || trimmed.match(/^([a-z0-9._-]+)\t+(.+)$/);
              if (m) {
                parsed.push({ id: m[1].trim(), label: m[2].trim(), persona: inferPersonaFromModel(m[1]) });
              }
            }
            if (parsed.length > 0) this.models = parsed;
          })
          .catch(() => {})
      );
    }

    if (force || Date.now() - this.lastUsageFetch > 55_000) {
      this.lastUsageFetch = Date.now();
      tasks.push(
        execFileAsync(this.agyBin, ['usage', '--json'], { env, timeout: 12000 })
          .then(({ stdout }) => {
            const clean = stripAnsi(stdout).trim();
            const jsonStart = clean.indexOf('{');
            if (jsonStart >= 0) {
              const parsed = JSON.parse(clean.slice(jsonStart));
              if (parsed?.command?.data?.groups) {
                this.usage = {
                  updatedAt: Date.now(),
                  groups: parsed.command.data.groups,
                  description: parsed.command.data.description || '',
                };
              }
            }
          })
          .catch(() => {})
      );
    }

    await Promise.all(tasks);
    return this.agyInfo;
  }

  // ── Opt-in Native Hooks & Office MCP Registration ────────────────────────
  getIntegrationStatus() {
    let hooksEnabled = false;
    let mcpRegistered = false;
    try {
      if (fs.existsSync(GLOBAL_HOOKS_PATH)) {
        const h = JSON.parse(fs.readFileSync(GLOBAL_HOOKS_PATH, 'utf8'));
        hooksEnabled = Boolean(h['agy-anime-agents-v2']);
      }
    } catch {}
    try {
      if (fs.existsSync(GLOBAL_MCP_PATH)) {
        const m = JSON.parse(fs.readFileSync(GLOBAL_MCP_PATH, 'utf8'));
        mcpRegistered = Boolean(m?.mcpServers?.['anime-office']);
      }
    } catch {}
    return { hooksEnabled, mcpRegistered };
  }

  setHooksInstalled(enabled) {
    const hookScript = path.join(PKG_ROOT, 'scripts', 'agy-hook-bridge.mjs');
    let obj = {};
    try {
      if (fs.existsSync(GLOBAL_HOOKS_PATH)) obj = JSON.parse(fs.readFileSync(GLOBAL_HOOKS_PATH, 'utf8'));
    } catch {}
    if (enabled) {
      const cmd = `node ${JSON.stringify(hookScript)}`;
      obj['agy-anime-agents-v2'] = {
        SessionStart: [{ type: 'command', command: cmd, timeout: 5 }],
        PreInvocation: [{ type: 'command', command: cmd, timeout: 5 }],
        PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: cmd, timeout: 5 }] }],
        PostToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: cmd, timeout: 5 }] }],
        PermissionRequest: [{ matcher: '*', hooks: [{ type: 'command', command: cmd, timeout: 5 }] }],
        Stop: [{ type: 'command', command: cmd, timeout: 5 }],
      };
    } else {
      delete obj['agy-anime-agents-v2'];
    }
    fs.mkdirSync(path.dirname(GLOBAL_HOOKS_PATH), { recursive: true });
    fs.writeFileSync(GLOBAL_HOOKS_PATH, JSON.stringify(obj, null, 2) + '\n', 'utf8');
    this.store.saveV2Settings({ hooksInstalled: Boolean(enabled) });
    return this.getIntegrationStatus();
  }

  syncOfficeMcpRegistration(enabled) {
    const bridgeScript = path.join(PKG_ROOT, 'bin', 'anime-office-mcp-bridge.mjs');
    let obj = { mcpServers: {} };
    try {
      if (fs.existsSync(GLOBAL_MCP_PATH)) obj = JSON.parse(fs.readFileSync(GLOBAL_MCP_PATH, 'utf8'));
    } catch {}
    if (!obj.mcpServers || typeof obj.mcpServers !== 'object') obj.mcpServers = {};

    if (enabled) {
      obj.mcpServers['anime-office'] = {
        command: process.execPath,
        args: [bridgeScript],
      };
    } else {
      delete obj.mcpServers['anime-office'];
    }
    fs.mkdirSync(path.dirname(GLOBAL_MCP_PATH), { recursive: true });
    fs.writeFileSync(GLOBAL_MCP_PATH, JSON.stringify(obj, null, 2) + '\n', 'utf8');
    return this.getIntegrationStatus();
  }

  // ── Recent Conversations & Directory Suggestions (agy CLI + App + Codex + Claude!) ──
  scanRecentConversations({ force = false } = {}) {
    if (!force && Date.now() - this._convCache.ts < 5000 && this._convCache.items.length > 0) {
      return this._convCache.items;
    }
    const items = [];
    const seenIds = new Set();
    const charMem = this.store.getSessionCharacterMap();
    const cliDbMap = readAgySummariesDb(CLI_DB_PATH);
    const appDbMap = readAgySummariesDb(APP_DB_PATH);

    const scanAgyRoot = (rootDir, sourceKind, dbMap) => {
      try {
        if (!fs.existsSync(rootDir)) return;
        const dirs = fs.readdirSync(rootDir, { withFileTypes: true });
        for (const d of dirs) {
          if (!d.isDirectory() || d.name.startsWith('.') || seenIds.has(d.name)) continue;
          const convId = d.name;
          const dbRow = dbMap.get(convId) || null;
          if (dbRow?.parentId) continue;

          const logPath = path.join(rootDir, convId, '.system_generated', 'logs', 'transcript.jsonl');
          let st = null;
          try { st = fs.statSync(logPath); } catch {}
          if ((!st || st.size === 0) && !dbRow) continue;

          let cwd = dbRow?.cwd || '';
          let title = dbRow?.title || '';
          let model = '';
          let isChild = false;
          if (st && st.size > 0 && (!cwd || !title || !model)) {
            try {
              const fd = fs.openSync(logPath, 'r');
              const headBuf = Buffer.allocUnsafe(Math.min(st.size, 18 * 1024));
              fs.readSync(fd, headBuf, 0, headBuf.length, 0);
              fs.closeSync(fd);
              const lines = headBuf.toString('utf8').split('\n').filter(Boolean);
              for (const line of lines.slice(0, 14)) {
                try {
                  const j = JSON.parse(line);
                  if (j.parentConversationId || j.type === 'subagent_start') isChild = true;
                  if (!cwd) {
                    const wp = j.workspacePaths?.[0] || j.cwd || j.userInput?.activeDocumentUri || '';
                    if (wp && wp.startsWith('/')) cwd = wp;
                    const txt = JSON.stringify(j);
                    const mCwd = txt.match(/Command Working Directory:\s*(\/[^\n"\\]+)/) || txt.match(/Active workspace:\s*(\/[^\n"\\]+)/);
                    if (mCwd) cwd = mCwd[1].trim();
                  }
                  if (!title) {
                    const reqText = j.content || j.userInput?.items?.[0]?.text || j.text || j.prompt || '';
                    if (typeof reqText === 'string' && reqText.trim().length >= 1) {
                      const mUser = reqText.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/);
                      const cleaned = (mUser ? mUser[1] : reqText).replace(/\s+/g, ' ').trim();
                      if (cleaned && !cleaned.startsWith('You are ')) title = cleaned.slice(0, 90);
                    }
                  }
                  if (!model && (j.model || j.modelName)) model = j.model || j.modelName;
                } catch {}
              }
            } catch {}
          }
          if (isChild) continue;
          seenIds.add(convId);
          const mem = charMem[convId] || null;
          items.push({
            conversationId: convId,
            provider: mem?.provider || 'agy',
            source: sourceKind, // 'cli' (native agy --conversation resume) | 'app'
            canNativeResume: sourceKind === 'cli' || Boolean(mem?.launchedHere),
            launchedHere: sourceKind === 'cli' || Boolean(mem?.launchedHere),
            title: mem?.title || title || `Session ${convId.slice(0, 8)}`,
            cwd: mem?.cwd || cwd || '',
            model: mem?.model || model || 'Antigravity',
            updatedAt: Math.max(st?.mtimeMs || 0, dbRow?.updatedAt || 0),
            sizeBytes: st?.size || 0,
            characterId: mem?.characterId || '',
            personaId: mem?.personaId || inferPersonaFromModel(model),
            nickname: mem?.nickname || '',
          });
        }
      } catch {}
    };
    scanAgyRoot(CLI_BRAIN_DIR, 'cli', cliDbMap);
    scanAgyRoot(BRAIN_DIR, 'app', appDbMap);

    // Also include recent Codex CLI threads (`codex resume <id>`)
    for (const ct of readCodexThreadsDb()) {
      if (!ct.id || seenIds.has(ct.id)) continue;
      seenIds.add(ct.id);
      const mem = charMem[ct.id] || null;
      items.push({
        conversationId: ct.id,
        provider: 'codex',
        source: 'codex',
        canNativeResume: true,
        launchedHere: Boolean(mem?.launchedHere),
        title: mem?.title || ct.title || `Codex ${ct.id.slice(0, 8)}`,
        cwd: mem?.cwd || ct.cwd || '',
        model: mem?.model || ct.model || 'Codex',
        updatedAt: ct.updatedAt || 0,
        sizeBytes: 0,
        characterId: mem?.characterId || '',
        personaId: mem?.personaId || 'gpt',
        nickname: mem?.nickname || '',
      });
    }

    // Also include recent Claude Code projects (`claude --resume <id>`)
    try {
      if (fs.existsSync(CLAUDE_PROJECTS_DIR)) {
        const projDirs = fs.readdirSync(CLAUDE_PROJECTS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
        for (const pd of projDirs.slice(0, 24)) {
          const fullDir = path.join(CLAUDE_PROJECTS_DIR, pd.name);
          const files = fs.readdirSync(fullDir).filter((f) => f.endsWith('.jsonl'));
          for (const f of files.slice(0, 8)) {
            const convId = f.replace(/\.jsonl$/, '');
            if (seenIds.has(convId)) continue;
            const fp = path.join(fullDir, f);
            let st;
            try { st = fs.statSync(fp); } catch { continue; }
            if (st.size === 0 || Date.now() - st.mtimeMs > 7 * 86400 * 1000) continue;
            let cwd = '';
            let title = '';
            try {
              const fd = fs.openSync(fp, 'r');
              const buf = Buffer.allocUnsafe(Math.min(st.size, 8192));
              fs.readSync(fd, buf, 0, buf.length, 0);
              fs.closeSync(fd);
              for (const ln of buf.toString('utf8').split('\n').filter(Boolean).slice(0, 10)) {
                try {
                  const j = JSON.parse(ln);
                  if (!cwd && j.cwd) cwd = String(j.cwd);
                  if (!title && j.type === 'user' && j.message?.content) {
                    const txt = typeof j.message.content === 'string'
                      ? j.message.content
                      : (Array.isArray(j.message.content) ? j.message.content.map((c) => c.text || '').join(' ') : '');
                    if (txt.trim()) title = txt.replace(/\s+/g, ' ').trim().slice(0, 90);
                  }
                } catch {}
              }
            } catch {}
            seenIds.add(convId);
            const mem = charMem[convId] || null;
            items.push({
              conversationId: convId,
              provider: 'claude',
              source: 'claude',
              canNativeResume: true,
              launchedHere: Boolean(mem?.launchedHere),
              title: mem?.title || title || `Claude ${convId.slice(0, 8)}`,
              cwd: mem?.cwd || cwd || '',
              model: mem?.model || 'Claude Code',
              updatedAt: st.mtimeMs,
              sizeBytes: st.size,
              characterId: mem?.characterId || '',
              personaId: mem?.personaId || 'claude',
              nickname: mem?.nickname || '',
            });
          }
        }
      }
    } catch {}

    items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    this._convCache = { ts: Date.now(), items: items.slice(0, 160) };
    return this._convCache.items;
  }

  // Bind freshly created CLI session UUIDs back to live managed agents so closing & clicking later ALWAYS resumes!
  _syncActiveConversationIds(allConvs) {
    const claimed = new Set();
    for (const ag of this.agents.values()) {
      if (ag.conversationId) claimed.add(ag.conversationId);
    }
    const norm = (p) => (p ? path.resolve(p) : '');
    for (const ag of this.agents.values()) {
      if (ag.exited || ag.conversationId || !ag.hasTask) continue;
      const agCwd = norm(ag.cwd || ag.baseCwd);
      const agProv = ag.provider || 'agy';
      const match = allConvs.find((c) => {
        if (!c.conversationId || claimed.has(c.conversationId)) return false;
        if (agProv === 'agy' && c.source !== 'cli') return false;
        if (agProv === 'codex' && c.provider !== 'codex') return false;
        if (agProv === 'claude' && c.provider !== 'claude') return false;
        if (c.updatedAt < ag.createdAt - 4000) return false;
        if (c.cwd && agCwd && norm(c.cwd) !== agCwd) return false;
        return true;
      });
      if (match) {
        ag.conversationId = match.conversationId;
        claimed.add(match.conversationId);
        if (match.title && (!ag.title || ag.title.includes('待派活'))) ag.title = match.title;
        this.store.rememberSessionCharacter(match.conversationId, {
          characterId: ag.characterId,
          personaId: ag.personaId,
          provider: ag.provider,
          nickname: ag.nickname,
          cwd: ag.baseCwd,
          model: ag.model,
          title: ag.title,
          launchedHere: true,
        });
      }
    }
  }

  getDirectorySuggestions() {
    const existing = new Set(this.store.getDirectories().map((d) => path.resolve(d.path)));
    const seen = new Map();
    const addCandidate = (p, source) => {
      if (!p) return;
      const resolved = path.resolve(p);
      if (existing.has(resolved) || seen.has(resolved)) return;
      try {
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) return;
        // Skip internal brain scratch folders
        if (resolved.includes('/.gemini/antigravity/brain/')) return;
        seen.set(resolved, { path: resolved, name: path.basename(resolved), source });
      } catch {}
    };
    addCandidate(this.startDir, 'start');
    for (const c of this.scanRecentConversations()) {
      if (c.cwd) addCandidate(c.cwd, 'recent');
    }
    const scratchDir = path.join(HOME, '.gemini', 'antigravity', 'scratch');
    try {
      if (fs.existsSync(scratchDir)) {
        for (const d of fs.readdirSync(scratchDir, { withFileTypes: true })) {
          if (d.isDirectory() && !d.name.startsWith('.')) {
            addCandidate(path.join(scratchDir, d.name), 'workspace');
          }
        }
      }
    } catch {}
    return [...seen.values()].slice(0, 16);
  }

  // ── Seat Allocation ──────────────────────────────────────────────────────
  _allocateSeat(preferredPersona = 'gemini', preferredSeatIndex = null) {
    const used = new Set();
    for (const ag of this.agents.values()) {
      if (!ag.exited) used.add(`${ag.personaId}:${ag.seatIndex}`);
    }
    for (const sh of this.pcShellManager.list()) {
      if (!sh.exited) used.add(`${sh.area}:${sh.seatIndex}`);
    }
    if (
      preferredSeatIndex !== null &&
      preferredSeatIndex !== undefined &&
      Number.isInteger(Number(preferredSeatIndex)) &&
      Number(preferredSeatIndex) >= 0 &&
      Number(preferredSeatIndex) < 8 &&
      !used.has(`${preferredPersona}:${preferredSeatIndex}`)
    ) {
      return { personaId: preferredPersona, seatIndex: Number(preferredSeatIndex) };
    }
    const order = [preferredPersona, ...WING_ORDER.filter((w) => w !== preferredPersona)];
    for (const w of order) {
      for (let i = 0; i < 8; i++) {
        if (!used.has(`${w}:${i}`)) return { personaId: w, seatIndex: i };
      }
    }
    return { personaId: preferredPersona, seatIndex: 0 };
  }

  // ── Launch & Resume Live Agent in Real PTY (agy / claude / codex / deepseek) ─
  launchAgent(opts = {}) {
    const providers = this.getProvidersInfo();
    const v2 = this.store.getV2Settings();
    const dirs = this.store.getDirectories();
    const dirObj = opts.directoryId
      ? dirs.find((d) => d.id === opts.directoryId)
      : (opts.cwd ? dirs.find((d) => path.resolve(d.path) === path.resolve(opts.cwd)) : null);

    const baseCwd = path.resolve(opts.cwd || dirObj?.path || this.startDir);
    if (!fs.existsSync(baseCwd) || !fs.statSync(baseCwd).isDirectory()) {
      throw new Error(`Target directory does not exist: ${baseCwd}`);
    }

    // If resuming a conversation that is ALREADY running live, return it directly instead of opening a duplicate!
    if (opts.resumeConversationId) {
      const targetConv = String(opts.resumeConversationId).trim();
      for (const existing of this.agents.values()) {
        if (!existing.exited && existing.conversationId === targetConv) {
          if (opts.initialPrompt && String(opts.initialPrompt).trim()) {
            this.ptyManager.sendText(existing.ptyId, String(opts.initialPrompt).trim(), { bracketedPaste: true, pressEnter: true });
            this._activateAgentWithTask(existing, String(opts.initialPrompt).trim());
          }
          return { ...this.serializeAgent(existing), alreadyRunning: true };
        }
      }
    }

    // Resolve character, persona & CLI provider!
    const roster = this.store.getRoster();
    const charMem = opts.resumeConversationId ? this.store.getSessionCharacterMap()[opts.resumeConversationId] : null;
    const chosenModel = opts.model || dirObj?.defaultModel || v2.defaultModel || '';
    const chosenEffort = opts.effort || dirObj?.defaultEffort || v2.defaultEffort || '';
    const chosenMode = opts.permissionMode || dirObj?.defaultMode || v2.permissionMode || 'auto';

    const requestedCharId = opts.characterId || charMem?.characterId || dirObj?.defaultCharacterId || '';
    let charProfile = roster.find((c) => c.id === requestedCharId);

    const providerToPersona = { agy: 'gemini', claude: 'claude', codex: 'gpt', deepseek: 'deepseek' };
    const personaToProvider = { gemini: 'agy', claude: 'claude', gpt: 'codex', deepseek: 'deepseek' };

    const inferredProv = opts.provider || charMem?.provider || '';
    if (!charProfile) {
      const inferred = opts.personaId || (inferredProv ? providerToPersona[inferredProv] : '') || charMem?.personaId || dirObj?.area || inferPersonaFromModel(chosenModel);
      charProfile = roster.find((c) => c.basePersona === inferred) || roster[0];
    }
    const personaId = opts.personaId || (inferredProv ? providerToPersona[inferredProv] : '') || charProfile.basePersona || dirObj?.area || 'gemini';

    // Determine provider: explicit > remembered > persona default > fallback to agy if target CLI isn't installed
    let provider = inferredProv || personaToProvider[personaId] || 'agy';
    if (!['agy', 'claude', 'codex', 'deepseek'].includes(provider)) provider = 'agy';
    if (provider === 'claude' && !providers.claude.installed && providers.agy.installed) provider = 'agy';
    if (provider === 'codex' && !providers.codex.installed && providers.agy.installed) provider = 'agy';
    if (provider === 'deepseek' && !this.deepseekBin && providers.agy.installed) provider = 'agy';

    const binMap = { agy: this.agyBin, claude: this.claudeBin, codex: this.codexBin, deepseek: this.deepseekBin || this.agyBin };
    const commandBin = binMap[provider];
    if (!commandBin) {
      throw new Error(`CLI binary for "${provider}" is not installed on this machine.`);
    }

    // Allocate seat
    const seat = this._allocateSeat(personaId, opts.seatIndex);
    const agentId = `${provider}-${crypto.randomBytes(4).toString('hex')}`;
    const letter = String.fromCharCode(65 + seat.seatIndex);
    const defaultTag = provider === 'codex' ? 'Codex' : provider === 'claude' ? 'Claude' : provider === 'deepseek' ? 'DeepSeek' : 'Gemini';
    const nickname = String(opts.nickname || charMem?.nickname || `${defaultTag}-Live-${letter}`).slice(0, 28);

    // Optional Git Worktree
    let worktree = null;
    let effectiveCwd = baseCwd;
    if (opts.useWorktree && !opts.resumeConversationId) {
      worktree = this.worktreeManager.createWorktree(baseCwd, {
        branchName: opts.branchName || '',
        baseRef: opts.baseRef || '',
      });
      effectiveCwd = worktree.worktreePath;
    }

    // Per-agent revocable MCP auth token
    const mcpToken = crypto.randomBytes(24).toString('hex');
    const bridgeScript = path.join(PKG_ROOT, 'bin', 'anime-office-mcp-bridge.mjs');
    let tempMcpConfigPath = '';

    // Build native CLI args per provider!
    const args = [];
    if (provider === 'agy') {
      // `--no-server` guarantees this agy process spawns anime-office MCP inside THIS PTY with per-agent env vars!
      const statuslineScript = path.join(PKG_ROOT, 'scripts', 'agy-statusline-bridge.mjs');
      const sessionSettings = {
        statusLine: {
          type: 'command',
          command: `${JSON.stringify(process.execPath)} ${JSON.stringify(statuslineScript)}`,
          stack_with_default: true,
        },
        notifications: true,
      };
      args.push('--no-server', '--settings', JSON.stringify(sessionSettings));
      if (chosenModel) args.push('--model', chosenModel);
      if (chosenEffort && ['none', 'low', 'medium', 'high', 'xhigh', 'max'].includes(chosenEffort)) {
        args.push('--effort', chosenEffort);
      }
      if (chosenMode === 'skip') {
        args.push('--dangerously-skip-permissions');
      } else if (['accept-edits', 'auto', 'plan'].includes(chosenMode)) {
        args.push('--mode', chosenMode);
      }
      if (opts.sandbox ?? v2.sandboxEnabled) args.push('--sandbox');
      if (opts.resumeConversationId) args.push('--conversation', String(opts.resumeConversationId));
      if (opts.initialPrompt && String(opts.initialPrompt).trim()) args.push('-i', String(opts.initialPrompt).trim());
    } else if (provider === 'claude') {
      // Per-agent `--mcp-config` file for Claude Code (zero mutation of ~/.claude!)
      if (v2.mcpEnabled) {
        tempMcpConfigPath = path.join(this.store.mcpAgentsDir, `claude-mcp-${agentId}.json`);
        fs.writeFileSync(
          tempMcpConfigPath,
          JSON.stringify({
            mcpServers: {
              'anime-office': {
                command: process.execPath,
                args: [bridgeScript],
                env: {
                  ANIME_AGENTS_AGENT_ID: agentId,
                  ANIME_AGENTS_SERVER_URL: this.serverUrl,
                  ANIME_AGENTS_MCP_TOKEN: mcpToken,
                },
              },
            },
          }),
          { encoding: 'utf8', mode: 0o600 }
        );
        args.push('--mcp-config', tempMcpConfigPath);
      }
      if (chosenMode === 'skip') args.push('--dangerously-skip-permissions');
      else if (chosenMode === 'plan') args.push('--permission-mode', 'plan');
      else if (chosenMode === 'accept-edits') args.push('--permission-mode', 'acceptEdits');
      if (opts.model && opts.model.toLowerCase().includes('claude')) args.push('--model', opts.model);
      if (opts.resumeConversationId) args.push('--resume', String(opts.resumeConversationId));
      if (opts.initialPrompt && String(opts.initialPrompt).trim()) args.push(String(opts.initialPrompt).trim());
    } else if (provider === 'codex') {
      if (opts.resumeConversationId) {
        args.push('resume', '--no-daemon', '-c', 'check_for_update_on_startup=false');
        if (chosenMode === 'skip') args.push('--dangerously-bypass-approvals-and-sandbox');
        else if (chosenMode === 'auto' || chosenMode === 'accept-edits') args.push('-s', 'workspace-write');
        else if (chosenMode === 'plan') args.push('-s', 'read-only');
        if (v2.mcpEnabled) {
          args.push(
            '-c', `mcp_servers.anime_office.command=${JSON.stringify(process.execPath)}`,
            '-c', `mcp_servers.anime_office.args=[${JSON.stringify(bridgeScript)}]`
          );
        }
        args.push(String(opts.resumeConversationId));
      } else {
        args.push('--no-daemon', '-c', 'check_for_update_on_startup=false');
        if (chosenMode === 'skip') args.push('--dangerously-bypass-approvals-and-sandbox');
        else if (chosenMode === 'auto' || chosenMode === 'accept-edits') args.push('-s', 'workspace-write');
        else if (chosenMode === 'plan') args.push('-s', 'read-only');
        if (v2.mcpEnabled) {
          args.push(
            '-c', `mcp_servers.anime_office.command=${JSON.stringify(process.execPath)}`,
            '-c', `mcp_servers.anime_office.args=[${JSON.stringify(bridgeScript)}]`
          );
        }
      }
      if (opts.initialPrompt && String(opts.initialPrompt).trim()) args.push(String(opts.initialPrompt).trim());
    } else {
      // DeepSeek / generic CLI
      if (opts.initialPrompt && String(opts.initialPrompt).trim()) args.push(String(opts.initialPrompt).trim());
    }

    const env = this._buildAgyEnv({
      ANIME_AGENTS_AGENT_ID: agentId,
      ANIME_AGENTS_AGENT_LABEL: nickname,
      ANIME_AGENTS_SERVER_URL: this.serverUrl,
      ANIME_AGENTS_BRIDGE_SECRET: this.bridgeSecret,
      ANIME_AGENTS_MCP_TOKEN: mcpToken,
      AGY_CLI_OSC94: 'on',
    });

    const pty = this.ptyManager.create({
      id: agentId,
      kind: 'agent',
      command: commandBin,
      args,
      cwd: effectiveCwd,
      env,
      cols: Number(opts.cols) || 110,
      rows: Number(opts.rows) || 32,
    });

    this.mcpTokens.set(mcpToken, agentId);
    this.store.registerMcpAgentPid(pty.pid, {
      agentId,
      token: mcpToken,
      serverUrl: this.serverUrl,
    });

    const providerLabelMap = { agy: 'Antigravity CLI', claude: 'Claude Code CLI', codex: 'Codex CLI', deepseek: 'DeepSeek CLI' };
    const initialPromptClean = opts.initialPrompt ? String(opts.initialPrompt).trim() : '';
    const startsWithTask = Boolean(initialPromptClean || opts.resumeConversationId || opts.isTutorialGuide || opts.spawnImmediately);
    const agent = {
      id: agentId,
      ptyId: agentId,
      pid: pty.pid,
      provider,
      providerLabel: providerLabelMap[provider] || 'Live CLI',
      mcpToken,
      tempMcpConfigPath,
      directoryId: dirObj?.id || '',
      directoryName: dirObj?.name || path.basename(baseCwd),
      baseCwd,
      cwd: effectiveCwd,
      worktree,
      personaId: seat.personaId,
      seatIndex: seat.seatIndex,
      characterId: charProfile.id,
      characterProfile: { ...charProfile },
      nickname,
      model: chosenModel || providerLabelMap[provider] || 'Auto',
      effort: chosenEffort,
      permissionMode: chosenMode,
      conversationId: opts.resumeConversationId || '',
      hasTask: startsWithTask,
      _inputLineBuf: '',
      title: initialPromptClean
        ? initialPromptClean.slice(0, 72)
        : (opts.isTutorialGuide ? '✦ 新手向导 · Anime Office 互动导览' : `${dirObj?.name || path.basename(baseCwd)} · 待派活`),
      state: initialPromptClean ? 'working' : 'ready',
      agentStateRaw: initialPromptClean ? 'working' : 'idle',
      toolConfirmationPending: false,
      toolAction: null,
      contextWindow: null,
      cost: null,
      subagents: [],
      artifactCount: 0,
      taskCount: 0,
      cycleMode: chosenMode,
      sandboxEnabled: Boolean(opts.sandbox ?? v2.sandboxEnabled),
      isTutorialGuide: Boolean(opts.isTutorialGuide),
      createdAt: Date.now(),
      workStartedAt: initialPromptClean ? Date.now() : 0,
      lastActivityAt: Date.now(),
      lastOutputAt: Date.now(),
      outputBytes: 0,
      tps: 0,
      lastTps: 0,
      _prevOutTokens: 0,
      _prevOutTs: 0,
      exited: false,
      exitCode: null,
      recentTools: [],
    };

    this.agents.set(agentId, agent);
    if (agent.conversationId) {
      this.store.rememberSessionCharacter(agent.conversationId, {
        characterId: agent.characterId,
        personaId: agent.personaId,
        provider: agent.provider,
        nickname: agent.nickname,
        cwd: agent.baseCwd,
        model: agent.model,
        title: agent.title,
        launchedHere: true,
      });
    }
    this.store.markTutorialQuest('launchAgent');
    this.emit('theater', {
      type: startsWithTask ? 'agent_activated' : 'agent_created',
      agentId,
      personaId: agent.personaId,
      seatIndex: agent.seatIndex,
      nickname: agent.nickname,
      title: agent.title,
      hasTask: startsWithTask,
    });
    this.emit('changed', { reason: 'agent_launched', agentId });
    return this.serializeAgent(agent);
  }

  // Track user prompt submission in a fresh blank terminal so the moment a task is given,
  // the brand-new anime employee visibly spawns onto her desk on the HQ floor!
  recordUserInput(ptyId, rawInput, { fromSendApi = false } = {}) {
    const ag = this.agents.get(ptyId);
    if (!ag || ag.exited) return false;
    const text = String(rawInput || '');
    if (!text) return false;

    if (fromSendApi) {
      const clean = text.replace(/\s+/g, ' ').trim();
      if (clean.length >= 1 && !clean.startsWith('/')) {
        return this._activateAgentWithTask(ag, clean);
      }
      return false;
    }

    // Normalize Kitty CSI-u Enter (\x1b[13...u) & SS3 Enter (\x1bOM) BEFORE stripping ANSI & OSC escapes!
    const normalized = text
      .replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '')
      .replace(/\x1b\[13(?:;[0-9:]*)?u/g, '\r')
      .replace(/\x1bOM/g, '\r');
    const stripped = normalized
      .replace(/\x1b\[[0-9;?:]*[ -/]*[@-~]/g, '')
      .replace(/\x1bO[A-Za-z]/g, '');
    let submitted = '';
    for (const ch of stripped) {
      if (ch === '\r' || ch === '\n') {
        const line = (ag._inputLineBuf || '').trim();
        ag._inputLineBuf = '';
        if (line.length >= 1 && !/^[yn]$/i.test(line)) {
          submitted = line;
        }
      } else if (ch === '\x7f' || ch === '\b') {
        ag._inputLineBuf = (ag._inputLineBuf || '').slice(0, -1);
      } else if (ch === '\x03' || ch === '\x15') {
        ag._inputLineBuf = '';
      } else if (ch >= ' ' || ch.codePointAt(0) > 127) {
        ag._inputLineBuf = ((ag._inputLineBuf || '') + ch).slice(-240);
      }
    }

    if (submitted) {
      return this._activateAgentWithTask(ag, submitted);
    }
    return false;
  }

  _activateAgentWithTask(ag, taskText = '') {
    const now = Date.now();
    const wasDraft = !ag.hasTask;
    ag.hasTask = true;
    ag.lastActivityAt = now;
    if (taskText && (wasDraft || !ag.title || ag.title.includes('待派活'))) {
      ag.title = String(taskText).slice(0, 72);
    }
    if (ag.state !== 'working') {
      ag.state = 'working';
      ag.workStartedAt = now;
    }
    if (wasDraft) {
      this.emit('theater', {
        type: 'agent_activated',
        agentId: ag.id,
        personaId: ag.personaId,
        seatIndex: ag.seatIndex,
        nickname: ag.nickname,
        title: ag.title,
        hasTask: true,
      });
    }
    this.emit('changed', { reason: wasDraft ? 'agent_activated' : 'agent_task_sent', agentId: ag.id });
    return true;
  }

  closeAgent(agentId, { worktreeAction = 'auto' } = {}) {
    const ag = this.agents.get(agentId);
    if (!ag) throw new Error(`Agent not found: ${agentId}`);

    if (ag.worktree && worktreeAction !== 'skip_check') {
      const wtResult = this.worktreeManager.resolveWorktree(ag.worktree, worktreeAction);
      if (!wtResult.resolved && wtResult.needsDecision) {
        return {
          ok: false,
          needsWorktreeDecision: true,
          agentId,
          worktree: ag.worktree,
          worktreeStatus: wtResult.status,
          message: wtResult.message,
        };
      }
      ag.worktreeResolved = wtResult;
    }

    this.ptyManager.kill(agentId);
    this.store.unregisterMcpAgentPid(ag.pid);
    if (ag.tempMcpConfigPath) {
      try { fs.unlinkSync(ag.tempMcpConfigPath); } catch {}
    }
    if (ag.mcpToken) this.mcpTokens.delete(ag.mcpToken);
    this.agents.delete(agentId);
    if (ag.isTutorialGuide) {
      this.store.saveV2Settings({ tutorial: { active: false, guideAgentId: '' } });
    }
    this.emit('theater', { type: 'agent_closed', agentId });
    this.emit('changed', { reason: 'agent_closed', agentId });
    return { ok: true, agentId, worktreeResult: ag.worktreeResolved || null };
  }

  authenticateMcpToken(token) {
    if (!token) return null;
    const agentId = this.mcpTokens.get(token);
    if (agentId) {
      const ag = this.agents.get(agentId);
      if (!ag || ag.exited) return null;
      return ag;
    }
    // Shared-daemon fallback token (only works when MCP is enabled in Settings!)
    if (token === this.sharedMcpToken) {
      const v2 = this.store.getV2Settings();
      if (!v2.mcpEnabled) return null;
      const liveList = [...this.agents.values()].filter((a) => !a.exited);
      if (liveList.length > 0) {
        liveList.sort((a, b) => (b.lastActivityAt || 0) - (a.lastActivityAt || 0));
        return liveList[0];
      }
      return { id: 'office-cli-caller', nickname: 'Gemini-CLI', personaId: 'gemini', exited: false };
    }
    return null;
  }

  // ── StatusLine & Hook Telemetry Ingestion ────────────────────────────────
  ingestStatusline({ agentId, payload, ts = Date.now() }) {
    const ag = this.agents.get(agentId);
    if (!ag || !payload) return false;

    const prevState = ag.state;
    const prevConfirm = ag.toolConfirmationPending;

    if (payload.conversation_id) {
      ag.conversationId = payload.conversation_id;
      this.store.rememberSessionCharacter(ag.conversationId, {
        characterId: ag.characterId,
        personaId: ag.personaId,
        provider: ag.provider,
        nickname: ag.nickname,
        cwd: ag.baseCwd,
        model: payload.model?.display_name || payload.model?.id || ag.model,
        title: payload.conversation_title || ag.title,
        launchedHere: true,
      });
    }
    if (payload.conversation_title) ag.title = payload.conversation_title;
    if (payload.model?.display_name || payload.model?.id) {
      ag.model = payload.model.display_name || payload.model.id;
    }
    if (payload.model?.effort) ag.effort = payload.model.effort;
    if (payload.cycle_mode) ag.cycleMode = payload.cycle_mode;
    if (typeof payload.sandbox?.enabled === 'boolean') ag.sandboxEnabled = payload.sandbox.enabled;
    if (typeof payload.artifact_count === 'number') ag.artifactCount = payload.artifact_count;
    if (typeof payload.task_count === 'number') ag.taskCount = payload.task_count;
    if (payload.cost) ag.cost = payload.cost;
    if (Array.isArray(payload.subagents)) ag.subagents = payload.subagents;

    if (payload.context_window) {
      const cw = payload.context_window;
      const outTok = Number(cw.total_output_tokens || 0);
      if (ag._prevOutTs > 0 && outTok > ag._prevOutTokens) {
        const dtSec = Math.max(0.4, (ts - ag._prevOutTs) / 1000);
        const speed = Math.round((outTok - ag._prevOutTokens) / dtSec);
        if (speed > 0 && speed < 600) {
          ag.tps = speed;
          ag.lastTps = speed;
        }
      }
      if (outTok !== ag._prevOutTokens || !ag._prevOutTs) {
        ag._prevOutTokens = outTok;
        ag._prevOutTs = ts;
      }
      ag.contextWindow = {
        totalInput: Number(cw.total_input_tokens || 0),
        totalOutput: outTok,
        size: Number(cw.context_window_size || 0),
        usedPct: typeof cw.used_percentage === 'number' ? Number(cw.used_percentage.toFixed(1)) : 0,
        remainingPct: typeof cw.remaining_percentage === 'number' ? Number(cw.remaining_percentage.toFixed(1)) : 100,
        cacheRead: Number(cw.current_usage?.cache_read_input_tokens || 0),
      };
    }

    // Merge live quota into global usage if present
    if (payload.quota && typeof payload.quota === 'object') {
      this._mergeLiveQuota(payload.quota);
    }

    const rawState = String(payload.agent_state || 'idle').toLowerCase();
    ag.agentStateRaw = rawState;
    ag.toolConfirmationPending = Boolean(payload.tool_confirmation_pending);

    if (ag.toolConfirmationPending || rawState === 'reviewing') {
      ag.state = 'waiting_input';
      ag.toolAction = classifyAgyToolAction('permission', '等待确认', 'PermissionRequest');
    } else if (rawState === 'error') {
      ag.state = 'error';
    } else if (rawState === 'working' || rawState === 'tool_use' || rawState === 'initializing') {
      const wasDraft = !ag.hasTask;
      ag.hasTask = true;
      if (prevState !== 'working' && prevState !== 'thinking') {
        ag.workStartedAt = ts;
      }
      ag.state = 'working';
      ag.lastActivityAt = ts;
      if (wasDraft) {
        this.emit('theater', {
          type: 'agent_activated',
          agentId,
          personaId: ag.personaId,
          seatIndex: ag.seatIndex,
          nickname: ag.nickname,
          title: ag.title,
          hasTask: true,
        });
      }
    } else {
      ag.state = 'ready';
      ag.tps = 0;
    }

    // Fire notification chimes on key transitions
    if (ag.toolConfirmationPending && !prevConfirm) {
      this.emit('theater', { type: 'agent_chime', kind: 'permission', agentId, nickname: ag.nickname, message: `${ag.nickname} 正在等待你确认终端授权！` });
    } else if ((prevState === 'working' || prevState === 'thinking') && ag.state === 'ready') {
      this.emit('theater', { type: 'agent_chime', kind: 'done', agentId, nickname: ag.nickname, message: `${ag.nickname} 完成了本轮任务！` });
    } else if (ag.state === 'error' && prevState !== 'error') {
      this.emit('theater', { type: 'agent_chime', kind: 'error', agentId, nickname: ag.nickname, message: `${ag.nickname} 遇到执行错误` });
    }

    this.emit('changed', { reason: 'statusline', agentId });
    return true;
  }

  ingestHook(record) {
    if (!record) return false;
    let ag = record.agentId ? this.agents.get(record.agentId) : null;
    if (!ag && record.conversationId) {
      for (const candidate of this.agents.values()) {
        if (candidate.conversationId === record.conversationId) {
          ag = candidate;
          break;
        }
      }
    }
    if (ag) {
      if (record.conversationId && !ag.conversationId) ag.conversationId = record.conversationId;
      if (record.modelName) ag.model = record.modelName;
      ag.lastActivityAt = record.ts || Date.now();
      const ev = record.event || '';
      if (ev === 'PermissionRequest') {
        ag.state = 'waiting_input';
        ag.toolConfirmationPending = true;
        ag.toolAction = classifyAgyToolAction(record.toolName, record.toolArgs, ev);
        this.emit('theater', { type: 'agent_chime', kind: 'permission', agentId: ag.id, nickname: ag.nickname, message: `${ag.nickname} 请求执行 ${record.toolName || '工具'}` });
      } else if (ev === 'PreToolUse' || ev === 'PreInvocation') {
        const wasDraft = !ag.hasTask;
        ag.hasTask = true;
        if (ag.state !== 'working') ag.workStartedAt = ag.lastActivityAt;
        ag.state = 'working';
        ag.toolConfirmationPending = false;
        ag.toolAction = classifyAgyToolAction(record.toolName, record.toolArgs, ev);
        if (wasDraft) {
          this.emit('theater', {
            type: 'agent_activated',
            agentId: ag.id,
            personaId: ag.personaId,
            seatIndex: ag.seatIndex,
            nickname: ag.nickname,
            title: ag.title,
            hasTask: true,
          });
        }
        if (record.toolName) {
          ag.recentTools.unshift({ ts: ag.lastActivityAt, name: record.toolName, summary: record.toolArgs || '' });
          ag.recentTools = ag.recentTools.slice(0, 15);
        }
      } else if (ev === 'PostToolUse') {
        ag.toolConfirmationPending = false;
      } else if (ev === 'Stop') {
        ag.toolConfirmationPending = false;
        ag.tps = 0;
        ag.state = record.error ? 'error' : 'ready';
        this.emit('theater', {
          type: 'agent_chime',
          kind: record.error ? 'error' : 'done',
          agentId: ag.id,
          nickname: ag.nickname,
          message: record.error ? `${ag.nickname} 执行报错` : `${ag.nickname} 已完成本轮工作！`,
        });
      }
    }
    this.emit('changed', { reason: 'hook', event: record.event || '' });
    return true;
  }

  _mergeLiveQuota(quotaObj) {
    if (!this.usage) {
      this.usage = { updatedAt: Date.now(), groups: [], description: '' };
    }
    this.usage.liveBuckets = { ...(this.usage.liveBuckets || {}), ...quotaObj };
    this.usage.updatedAt = Date.now();
  }

  serializeAgent(ag) {
    return {
      id: ag.id,
      ptyId: ag.ptyId,
      pid: ag.pid,
      provider: ag.provider || 'agy',
      providerLabel: ag.providerLabel || 'Antigravity CLI',
      directoryId: ag.directoryId,
      directoryName: ag.directoryName,
      baseCwd: ag.baseCwd,
      cwd: ag.cwd,
      worktree: ag.worktree,
      personaId: ag.personaId,
      seatIndex: ag.seatIndex,
      characterId: ag.characterId,
      characterProfile: ag.characterProfile,
      nickname: ag.nickname,
      model: ag.model,
      effort: ag.effort,
      permissionMode: ag.permissionMode,
      conversationId: ag.conversationId,
      hasTask: Boolean(ag.hasTask),
      title: ag.title,
      state: ag.state,
      toolConfirmationPending: ag.toolConfirmationPending,
      toolAction: ag.toolAction,
      contextWindow: ag.contextWindow,
      cost: ag.cost,
      subagents: ag.subagents,
      artifactCount: ag.artifactCount,
      taskCount: ag.taskCount,
      cycleMode: ag.cycleMode,
      sandboxEnabled: ag.sandboxEnabled,
      isTutorialGuide: ag.isTutorialGuide,
      createdAt: ag.createdAt,
      workStartedAt: ag.workStartedAt,
      lastActivityAt: ag.lastActivityAt,
      tps: ag.tps,
      lastTps: ag.lastTps,
      exited: ag.exited,
      exitCode: ag.exitCode,
    };
  }

  // ── Unified Anime HQ Snapshot (Fuses Managed `agy` PTYs + Passive Scanner) ─
  buildFullPayload() {
    const v2Settings = this.store.getV2Settings();
    const allConvs = this.scanRecentConversations();
    this._syncActiveConversationIds(allConvs);
    const charMemMap = this.store.getSessionCharacterMap();
    const rawSnap = scanOfficeState(this.store);
    const managedList = [...this.agents.values()].filter((a) => !a.exited);

    // Build managed members (ONLY activated agents that received a task spawn onto HQ desks!)
    // & deduplicate passive sessions sharing conversationId
    const floorManagedList = managedList.filter((a) => a.hasTask);
    const managedConvIds = new Set(managedList.map((a) => a.conversationId).filter(Boolean));
    const occupiedSeats = new Set(floorManagedList.map((a) => `${a.personaId}:${a.seatIndex}`));
    const floorScope = v2Settings.floorScope === '48h' ? '48h' : 'active';

    // Show ALL 4 platforms (Gemini/Antigravity, Codex/GPT, Claude Code, DeepSeek)!
    // Default floorScope='active' keeps the HQ clean & uncluttered (live agents + currently active sessions only),
    // while preserving exact 48h counts/tokens/costs on the bottom department cards & KPI boards!
    const now = Date.now();
    for (const sq of rawSnap.squads || []) {
      const allPassive48h = (sq.members || []).filter((m) => {
        const cid = m.session?.rawId || '';
        if (cid && managedConvIds.has(cid)) return false;
        return true;
      });
      sq.total48hCount = allPassive48h.length + floorManagedList.filter((ag) => ag.personaId === sq.personaId).length;

      const filteredPassive = allPassive48h.filter((m) => {
        if (!v2Settings.watchAllSessions) return false;
        if (floorScope === '48h') return true;
        if (m.collaboration) return true;
        if (['working', 'thinking', 'waiting_input', 'waiting_timer', 'timer_stuck', 'stalled', 'error'].includes(m.state)) {
          return true;
        }
        if (m.state === 'done' && (m.session?.ageSec ?? 9999) < 300) return true;
        return false;
      });

      // Re-index passive members around seats already claimed by live managed CLI agents
      const usedInWing = new Set();
      for (const ag of floorManagedList) {
        if (ag.personaId === sq.personaId) usedInWing.add(ag.seatIndex);
      }

      const managedMembers = floorManagedList
        .filter((ag) => ag.personaId === sq.personaId)
        .map((ag) => {
          const letter = String.fromCharCode(65 + ag.seatIndex);
          const totalIn = ag.contextWindow?.totalInput || 0;
          const totalOut = ag.contextWindow?.totalOutput || 0;
          const cacheRead = ag.contextWindow?.cacheRead || 0;
          const totalTok = totalIn + totalOut;
          const usd = Number(ag.cost?.total_usd || 0);
          const activeSub = (ag.subagents || []).find((s) => s.status === 'running') || (ag.subagents || [])[0] || null;
          // Keep freshly launched live CLI agents SEATED at their desk ('ready') instead of wandering off to lounge!
          const liveState = (ag.state === 'idle' || ag.state === 'done') ? 'ready' : ag.state;

          return {
            memberId: ag.id,
            isManaged: true,
            agentId: ag.id,
            ptyId: ag.ptyId,
            provider: ag.provider || 'agy',
            personaId: ag.personaId,
            characterId: ag.characterId,
            characterStyle: {
              hueRotate: ag.characterProfile?.hueRotate || 0,
              saturate: ag.characterProfile?.saturate ?? 100,
              accessory: ag.characterProfile?.accessory || '',
            },
            seatIndex: ag.seatIndex,
            defaultCodeName: `${sq.meta.codePrefix}-${letter}`,
            customName: ag.nickname,
            displayName: ag.nickname,
            state: liveState,
            isProcessOnline: true,
            collaboration: null,
            worktree: ag.worktree,
            contextWindow: ag.contextWindow,
            isTutorialGuide: ag.isTutorialGuide,
            jojoStand: activeSub
              ? {
                  name: activeSub.name || activeSub.role || 'Subagent',
                  shortName: String(activeSub.role || activeSub.name || '替身').slice(0, 12),
                  icon: '⚡',
                  theme: ag.personaId === 'claude' ? 'amber' : ag.personaId === 'deepseek' ? 'cyan' : 'violet',
                  spritePersona: ag.personaId,
                  isRunning: activeSub.status === 'running',
                  tokens: 0,
                }
              : null,
            session: {
              id: ag.id,
              rawId: ag.conversationId || ag.id,
              platform: `${ag.providerLabel || 'Antigravity CLI'} · ${ag.cycleMode || 'auto'}`,
              persona: ag.personaId,
              model: ag.model,
              title: ag.title,
              project: ag.directoryName,
              cwd: ag.cwd,
              baseCwd: ag.baseCwd,
              state: liveState,
              tps: ag.tps,
              lastTps: ag.lastTps,
              isTurbo: ag.tps >= 45,
              stallReason: ag.toolConfirmationPending ? '等待你在终端内确认授权（按 y/n）' : '',
              timerInfo: null,
              currentFocus: ag.toolAction?.shortLabel || (liveState === 'working' ? '正在执行任务中...' : '实时终端就绪，点我直接对话！'),
              conciseSummary: ag.toolAction?.shortLabel || `实时 ${ag.provider || 'agy'} 终端运行于 ${ag.directoryName}`,
              toolAction: ag.toolAction,
              missionSteps: [],
              lastTool: ag.recentTools[0]?.name || '',
              lastActivity: ag.toolAction?.shortLabel || `Live ${ag.provider || 'agy'}`,
              lastError: '',
              lastAssistantSnippet: '',
              recentSteps: ag.recentTools.map((t) => ({
                ts: new Date(t.ts).toISOString(),
                kind: 'tool',
                name: t.name,
                summary: t.summary,
                noisy: false,
                status: 'done',
              })),
              editedFiles: [],
              updatedAt: ag.lastActivityAt,
              ageSec: Math.max(0, Math.round((now - ag.lastActivityAt) / 1000)),
              workStartedAt: ag.workStartedAt || ag.createdAt,
              usage: {
                inputTokens: totalIn,
                cacheReadTokens: cacheRead,
                outputTokens: totalOut,
                totalTokens: totalTok,
                cacheHitPct: totalIn > 0 ? Math.round((cacheRead / totalIn) * 100) : 0,
                costUsd: usd,
                costCny: Number((usd * 7.25).toFixed(2)),
                rateLabel: ag.model,
              },
              processOnline: true,
              contextWindow: ag.contextWindow,
              subagents: ag.subagents || [],
            },
          };
        });

      const placedPassive = [];
      let nextFree = 0;
      for (const pm of filteredPassive) {
        while (usedInWing.has(nextFree) && nextFree < 8) nextFree++;
        if (nextFree >= 8) break;
        usedInWing.add(nextFree);
        const rawId = pm.session?.rawId || '';
        const memInfo = rawId ? charMemMap[rawId] : null;
        const platLow = String(pm.session?.platform || '').toLowerCase();
        const inferredProv =
          memInfo?.provider ||
          (platLow.includes('codex') ? 'codex' : platLow.includes('claude') ? 'claude' : platLow.includes('deepseek') ? 'deepseek' : 'agy');
        const isCliAgy = platLow.includes('antigravity cli');
        const canNativeResume = Boolean(isCliAgy || inferredProv === 'codex' || inferredProv === 'claude' || memInfo?.launchedHere);
        const launchedHere = Boolean(isCliAgy || memInfo?.launchedHere);
        placedPassive.push({
          ...pm,
          seatIndex: nextFree,
          provider: inferredProv,
          conversationId: rawId,
          canNativeResume,
          launchedHere,
          displayName: memInfo?.nickname || pm.displayName,
        });
      }

      sq.members = [...managedMembers, ...placedPassive];
      sq.allMembers = sq.members;
      sq.sessionCount = sq.members.length;
      sq.workingCount = sq.members.filter((m) => m.state === 'working' || m.state === 'thinking').length;
      sq.alertCount = sq.members.filter((m) => ['waiting_input', 'stalled', 'timer_stuck', 'error'].includes(m.state)).length;
    }

    rawSnap.members = (rawSnap.squads || []).flatMap((sq) => sq.members || []);

    // Verify every Round-Table collaboration has BOTH partners present on the floor (never let one person sit alone!)
    const presentIds = new Set(rawSnap.members.map((m) => m.memberId));
    const validCollabs = (rawSnap.collaborations || []).filter(
      (c) => presentIds.has(c.fromSessionId) && presentIds.has(c.toSessionId)
    );
    const validCollabMemberIds = new Set(validCollabs.flatMap((c) => [c.fromSessionId, c.toSessionId]));
    rawSnap.collaborations = validCollabs;
    for (const m of rawSnap.members) {
      if (m.collaboration && !validCollabMemberIds.has(m.memberId)) {
        m.collaboration = null;
      }
    }

    rawSnap.stats = {
      ...(rawSnap.stats || {}),
      totalSessions: rawSnap.members.length,
      managedLive: managedList.length,
      working: rawSnap.members.filter((m) => m.state === 'working' || m.state === 'thinking').length,
      attention: rawSnap.members.filter((m) => ['waiting_input', 'stalled', 'timer_stuck', 'error'].includes(m.state)).length,
    };

    // Group recent conversations & git repo status by registered Directory
    const directories = this.store.getDirectories().map((d) => {
      const repo = this.worktreeManager.getRepoInfo(d.path);
      return { ...d, isGitRepo: repo.isGitRepo, currentBranch: repo.currentBranch };
    });
    const startRepo = this.worktreeManager.getRepoInfo(this.startDir);
    const recentByDir = {};
    for (const d of directories) {
      const norm = path.resolve(d.path);
      recentByDir[d.id] = allConvs.filter((c) => c.cwd && (path.resolve(c.cwd) === norm || path.resolve(c.cwd).startsWith(norm + path.sep))).slice(0, 15);
    }
    recentByDir.__start__ = allConvs.filter((c) => c.cwd && (path.resolve(c.cwd) === this.startDir || path.resolve(c.cwd).startsWith(this.startDir + path.sep))).slice(0, 15);

    return {
      snapshot: rawSnap,
      config: this.store.getPublicConfig(),
      customAvatars: this.store.getCustomAvatarsDataUrls(),
      v2: {
        startDir: this.startDir,
        startDirName: path.basename(this.startDir),
        startDirIsGit: startRepo.isGitRepo,
        startDirBranch: startRepo.currentBranch,
        ptyAvailable: this.ptyManager.isAvailable(),
        agyInfo: this.agyInfo,
        providers: this.getProvidersInfo(),
        integration: this.getIntegrationStatus(),
        models: this.models,
        usage: this.usage,
        directories,
        directorySuggestions: this.getDirectorySuggestions(),
        recentConversationsByDir: recentByDir,
        recentConversationsAll: allConvs.slice(0, 20),
        roster: this.store.getRoster(),
        layout: this.store.getLayout(),
        decorCatalog: DECOR_CATALOG,
        pcShells: this.pcShellManager.list(),
        managedAgents: managedList.map((a) => this.serializeAgent(a)),
        v2Settings,
        lastAgentUndo: this.store.getLastAgentUndoInfo(),
        occupiedSeats: [...occupiedSeats],
      },
    };
  }
}
