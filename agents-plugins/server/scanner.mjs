import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

let DatabaseSync = null;
try {
  const mod = await import('node:sqlite');
  DatabaseSync = mod.DatabaseSync;
} catch {
  // Node < 22.5 fallback
}

const HOME = os.homedir();
const USD_TO_CNY = 7.25;

// In-memory cache for full-file token accounting keyed by `${filePath}|${size}|${mtimeMs}`
const tokenScanCache = new Map();

// Reference API pricing (USD per 1M tokens) for transparent real-time spend estimation
function getModelPricing(modelName, personaId) {
  const m = String(modelName || '').toLowerCase();
  if (m.includes('deepseek')) return { input: 0.28, cache: 0.028, output: 0.42, label: 'DeepSeek' };
  if (m.includes('opus')) return { input: 15.0, cache: 1.5, output: 75.0, label: 'Claude Opus' };
  if (m.includes('sonnet')) return { input: 3.0, cache: 0.3, output: 15.0, label: 'Claude Sonnet' };
  if (m.includes('haiku')) return { input: 0.8, cache: 0.08, output: 4.0, label: 'Claude Haiku' };
  if (m.includes('hydrogen') || m.includes('flash')) return { input: 0.3, cache: 0.03, output: 2.5, label: 'Gemini Flash' };
  if (m.includes('carbon')) return { input: 1.5, cache: 0.15, output: 10.0, label: 'Gemini Carbon' };
  if (m.includes('neon') || m.includes('gemini-3') || m.includes('gemini-4') || m.includes('pro')) {
    return { input: 2.5, cache: 0.25, output: 15.0, label: 'Gemini Pro/Neon' };
  }
  if (m.includes('gpt-4o-mini') || m.includes('mini')) return { input: 0.15, cache: 0.075, output: 0.6, label: 'GPT Mini' };
  if (m.includes('gpt') || m.includes('astra') || m.includes('codex')) {
    return { input: 2.5, cache: 0.25, output: 15.0, label: 'GPT / Codex' };
  }
  if (personaId === 'deepseek') return { input: 0.28, cache: 0.028, output: 0.42, label: 'DeepSeek' };
  if (personaId === 'claude') return { input: 3.0, cache: 0.3, output: 15.0, label: 'Claude' };
  if (personaId === 'gpt') return { input: 2.5, cache: 0.25, output: 15.0, label: 'Codex' };
  return { input: 2.5, cache: 0.25, output: 15.0, label: 'Gemini' };
}

function makeUsageObject(inputTokens, cacheReadTokens, outputTokens, modelName, personaId) {
  const inp = Math.max(0, Number(inputTokens) || 0);
  const cache = Math.max(0, Number(cacheReadTokens) || 0);
  const out = Math.max(0, Number(outputTokens) || 0);
  const totalTokens = inp + cache + out;
  const totalIn = inp + cache;
  const cacheHitPct = totalIn > 0 ? Math.round((cache / totalIn) * 100) : 0;
  const rate = getModelPricing(modelName, personaId);
  const costUsd = (inp * rate.input + cache * rate.cache + out * rate.output) / 1_000_000;
  const costCny = costUsd * USD_TO_CNY;
  return {
    inputTokens: inp,
    cacheReadTokens: cache,
    outputTokens: out,
    totalTokens,
    cacheHitPct,
    costUsd: Number(costUsd.toFixed(4)),
    costCny: Number(costCny.toFixed(3)),
    rateLabel: rate.label,
  };
}

function sumUsage(list) {
  let inp = 0, cache = 0, out = 0, usd = 0;
  for (const u of list) {
    if (!u) continue;
    inp += u.inputTokens || 0;
    cache += u.cacheReadTokens || 0;
    out += u.outputTokens || 0;
    usd += u.costUsd || 0;
  }
  const totalIn = inp + cache;
  return {
    inputTokens: inp,
    cacheReadTokens: cache,
    outputTokens: out,
    totalTokens: inp + cache + out,
    cacheHitPct: totalIn > 0 ? Math.round((cache / totalIn) * 100) : 0,
    costUsd: Number(usd.toFixed(4)),
    costCny: Number((usd * USD_TO_CNY).toFixed(2)),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// File & String Utilities
// ─────────────────────────────────────────────────────────────────────────────

function safeStat(p) {
  try {
    return fs.statSync(p);
  } catch {
    return null;
  }
}

/** Unwrap protojson double-quoted string values cleanly (fixes `dda_dense.py"` bug!) */
function unquote(v) {
  if (v === null || v === undefined) return '';
  let s = String(v).trim();
  if (s.length >= 2 && s.startsWith('"') && s.endsWith('"')) {
    try {
      const parsed = JSON.parse(s);
      if (typeof parsed === 'string') return parsed;
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}

function readHeadTailLines(filePath, headBytes = 24 * 1024, tailBytes = 160 * 1024) {
  let fd;
  try {
    const st = fs.statSync(filePath);
    if (st.size === 0) return { head: [], tail: [], size: 0, mtimeMs: st.mtimeMs };
    fd = fs.openSync(filePath, 'r');

    if (st.size <= headBytes + tailBytes) {
      const buf = Buffer.allocUnsafe(st.size);
      fs.readSync(fd, buf, 0, st.size, 0);
      const lines = buf.toString('utf8').split('\n').filter(Boolean);
      return { head: lines.slice(0, 12), tail: lines.slice(-140), size: st.size, mtimeMs: st.mtimeMs };
    }

    const hBuf = Buffer.allocUnsafe(headBytes);
    fs.readSync(fd, hBuf, 0, headBytes, 0);
    const headLines = hBuf.toString('utf8').split('\n').slice(0, -1).filter(Boolean);

    const tStart = Math.max(0, st.size - tailBytes);
    const tBuf = Buffer.allocUnsafe(st.size - tStart);
    fs.readSync(fd, tBuf, 0, st.size - tStart, tStart);
    const tailLines = tBuf.toString('utf8').split('\n').slice(1).filter(Boolean);

    return { head: headLines.slice(0, 12), tail: tailLines.slice(-140), size: st.size, mtimeMs: st.mtimeMs };
  } catch {
    return { head: [], tail: [], size: 0, mtimeMs: 0 };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {}
    }
  }
}

/** Fast cached token scanner strictly filtered to the last N hours (`cutoffMs`)! */
function scanFullFileTokens(filePath, kind, size, mtimeMs, cutoffMs = 0) {
  const windowBucket = cutoffMs > 0 ? Math.floor(cutoffMs / (10 * 60 * 1000)) : 0;
  const key = `${filePath}|${size}|${mtimeMs}|${windowBucket}`;
  if (tokenScanCache.has(key)) return tokenScanCache.get(key);

  let inp = 0, cache = 0, out = 0, stepsInWindow = 0, lastModel = '';
  try {
    // Cap raw read at 16 MB so even week-long transcripts scan cleanly from tail
    const maxRead = 16 * 1024 * 1024;
    let text;
    if (size <= maxRead) {
      text = fs.readFileSync(filePath, 'utf8');
    } else {
      const fd = fs.openSync(filePath, 'r');
      const buf = Buffer.allocUnsafe(maxRead);
      fs.readSync(fd, buf, 0, maxRead, size - maxRead);
      fs.closeSync(fd);
      text = buf.toString('utf8');
    }

    if (kind === 'agy') {
      for (const line of text.split('\n')) {
        if (!line.includes('"input_tokens"') && !line.includes('"output_tokens"')) continue;
        try {
          const obj = JSON.parse(line);
          if (cutoffMs > 0) {
            const tsStr = obj.created_at || obj.completed_at || obj.timestamp || '';
            const ts = tsStr ? Date.parse(tsStr) : NaN;
            if (!Number.isNaN(ts) && ts < cutoffMs) continue;
          }
          if (obj.model) lastModel = obj.model;
          const i = Number(obj.input_tokens || 0);
          const c = Number(obj.cache_read_tokens || 0);
          const o = Number(obj.output_tokens || 0);
          if (i || c || o) {
            inp += i;
            cache += c;
            out += o;
            stepsInWindow++;
          }
        } catch {}
      }
    } else if (kind === 'codex') {
      for (const line of text.split('\n')) {
        if (!line.includes('token_usage_record')) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.type === 'token_usage_record' && obj.payload?.usage) {
            if (cutoffMs > 0 && obj.timestamp) {
              const ts = Date.parse(obj.timestamp);
              if (!Number.isNaN(ts) && ts < cutoffMs) continue;
            }
            const u = obj.payload.usage;
            if (obj.payload.model) lastModel = obj.payload.model;
            // OpenAI Codex API: input_tokens INCLUDES cached_input_tokens, output_tokens INCLUDES reasoning_output_tokens!
            const c = Number(u.cached_input_tokens || u.cache_read_input_tokens || 0);
            const rawIn = Number(u.input_tokens || 0);
            const o = Number(u.output_tokens || 0);
            cache += c;
            inp += Math.max(0, rawIn - c);
            out += o;
            stepsInWindow++;
          }
        } catch {}
      }
    } else if (kind === 'claude') {
      for (const line of text.split('\n')) {
        if (!line.includes('"usage"')) continue;
        try {
          const obj = JSON.parse(line);
          if (cutoffMs > 0 && obj.timestamp) {
            const ts = Date.parse(obj.timestamp);
            if (!Number.isNaN(ts) && ts < cutoffMs) continue;
          }
          const u = obj?.message?.usage;
          if (u) {
            if (obj.message?.model) lastModel = obj.message.model;
            inp += Number(u.input_tokens || 0) + Number(u.cache_creation_input_tokens || 0);
            cache += Number(u.cache_read_input_tokens || 0);
            out += Number(u.output_tokens || 0);
            stepsInWindow++;
          }
        } catch {}
      }
    }
  } catch {}

  const res = { inputTokens: inp, cacheReadTokens: cache, outputTokens: out, stepsInWindow, lastModel };
  if (tokenScanCache.size > 300) {
    const firstKey = tokenScanCache.keys().next().value;
    tokenScanCache.delete(firstKey);
  }
  tokenScanCache.set(key, res);
  return res;
}

function buildConciseSummary({ state, timerInfo, stallReason, currentFocus, missionSteps, lastActivity, lastAssistantSnippet, editedFiles }) {
  if (state === 'timer_stuck' || state === 'stalled' || state === 'error') {
    return stallReason || '任务停滞，待一键接力恢复';
  }
  if (state === 'waiting_timer' && timerInfo) {
    const target = String(timerInfo.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 38);
    return `定时挂机中（剩 ${formatDuration(timerInfo.remainingSec)}）${target ? ` · ${target}` : ''}`;
  }
  if (state === 'waiting_input') {
    return '等待老板确认/拍板后继续推进';
  }
  if (Array.isArray(missionSteps) && missionSteps.length > 0) {
    const doneCount = missionSteps.filter((x) => x.status === 'done').length;
    const active = missionSteps.find((x) => x.status === 'in_progress') || missionSteps[missionSteps.length - 1];
    if (active?.title) return `进度 ${doneCount}/${missionSteps.length} · ${String(active.title).slice(0, 40)}`;
  }
  if (currentFocus) return String(currentFocus).slice(0, 56);
  if (lastAssistantSnippet) {
    const clean = String(lastAssistantSnippet)
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*#`>_~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean) return clean.slice(0, 56) + (clean.length > 56 ? '…' : '');
  }
  if (editedFiles?.length > 0) {
    return `修改了 ${editedFiles.slice(-2).map((f) => basenameSafe(f)).join('、')}`;
  }
  return lastActivity ? String(lastActivity).slice(0, 52) : '近 48h 历史对话';
}

function parseJsonLines(lines) {
  const out = [];
  for (const l of lines) {
    try {
      out.push(JSON.parse(l));
    } catch {}
  }
  return out;
}

export function classifyPersona(modelName, fallbackPlatform) {
  const m = String(modelName || '').toLowerCase();
  if (m.includes('deepseek') || m.includes('dsh') || m.includes('r1')) return 'deepseek';
  if (m.includes('claude') || m.includes('sonnet') || m.includes('opus') || m.includes('haiku')) return 'claude';
  if (m.includes('gpt') || m.includes('codex') || m.includes('astra') || /\bo[134](-|$)/.test(m)) return 'gpt';
  if (m.includes('gemini') || m.includes('neon') || m.includes('carbon') || m.includes('hydrogen') || m.includes('argon')) {
    return 'gemini';
  }
  return fallbackPlatform || 'gemini';
}

function basenameSafe(p) {
  if (!p) return '';
  const clean = unquote(p).replace(/\/+$/, '');
  const parts = clean.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || clean;
}

function normalizeWorkspace(p) {
  if (!p) return '';
  return unquote(p).replace(/\/+$/, '').toLowerCase();
}

function parseToolArgs(rawArgs) {
  if (!rawArgs) return {};
  if (typeof rawArgs === 'object') {
    const cleaned = {};
    for (const [k, v] of Object.entries(rawArgs)) {
      cleaned[k] = typeof v === 'string' ? unquote(v) : v;
    }
    return cleaned;
  }
  if (typeof rawArgs === 'string') {
    try {
      const parsed = JSON.parse(rawArgs);
      if (typeof parsed === 'object' && parsed) return parseToolArgs(parsed);
    } catch {}
    return { raw: unquote(rawArgs) };
  }
  return {};
}

function extractFilePathsFromArgs(args) {
  const files = [];
  if (!args || typeof args !== 'object') return files;
  for (const key of ['Path', 'path', 'file_path', 'target_file', 'TargetFile', 'file']) {
    if (typeof args[key] === 'string' && args[key].length > 1) {
      files.push(unquote(args[key]));
    }
  }
  return files;
}

function computeRecentTps(turnSamples, anchorMs) {
  if (!Array.isArray(turnSamples) || turnSamples.length === 0) return { tps: 0, recentTurns: 0 };
  const recent = turnSamples.filter((x) => Number.isFinite(x.tsMs) && x.outTokens > 0 && anchorMs - x.tsMs <= 180 * 1000);
  if (recent.length === 0) return { tps: 0, recentTurns: 0 };
  const slice = recent.slice(-8);
  let totalOut = 0;
  let totalSec = 0;
  for (const s of slice) {
    totalOut += s.outTokens;
    const rawSec = Number.isFinite(s.startMs) && s.tsMs > s.startMs ? (s.tsMs - s.startMs) / 1000 : 10;
    totalSec += Math.max(2, Math.min(60, rawSec));
  }
  const tps = totalSec > 0 ? Math.round(totalOut / totalSec) : 0;
  return { tps: Math.min(999, Math.max(0, tps)), recentTurns: slice.length };
}

function humanizeToolAction(name, argsObj) {
  if (name === 'run_command') {
    if (argsObj.toolSummary) return argsObj.toolSummary;
    const cmd = String(argsObj.CommandLine || argsObj.command || argsObj.raw || '').replace(/\s+/g, ' ').trim();
    if (cmd.startsWith('ssh ')) return `远程服务器巡检 (${cmd.slice(0, 48)}…)`;
    return cmd.slice(0, 72) || '执行终端命令';
  }
  if (name === 'schedule') {
    const sec = Number(argsObj.DurationSeconds || 0);
    const dur = sec > 0 ? formatDuration(sec) : '定时';
    const prompt = String(argsObj.Prompt || '').replace(/\s+/g, ' ').trim().slice(0, 64);
    return `设定 ${dur} 闹钟：${prompt || '定时回查进度'}`;
  }
  if (name === 'edit_file' || name === 'write_file') {
    const f = extractFilePathsFromArgs(argsObj)[0];
    return f ? `${name === 'write_file' ? '编写' : '修改'} ${basenameSafe(f)}` : '编辑代码文件';
  }
  if (name === 'read_file') {
    const f = extractFilePathsFromArgs(argsObj)[0];
    return f ? `阅读 ${basenameSafe(f)}` : '读取文件';
  }
  if (name === 'search_web') {
    return `联网检索：${String(argsObj.query || '').slice(0, 56)}`;
  }
  if (name === 'invoke_subagent') {
    return `派发子代理：${String(argsObj.Role || argsObj.TypeName || '').slice(0, 48)}`;
  }
  if (name === 'update_focus') {
    return String(argsObj.focus || '切换阶段焦点').slice(0, 80);
  }
  const fallback = String(argsObj.Prompt || argsObj.Description || argsObj.raw || '').replace(/\s+/g, ' ').trim();
  return fallback ? fallback.slice(0, 72) : name;
}

// Fine-grained real-time tool action classification (Hooks-first + transcript fallback!)
function classifyToolAction(toolName, targetHint = '', state = 'working', hookEvent = '') {
  const n = String(toolName || '').toLowerCase();
  const shortTarget = targetHint ? basenameSafe(targetHint).slice(0, 14) : '';
  if (hookEvent === 'PermissionRequest' || state === 'waiting_input' || n === 'ask_question' || n === 'request_permission') {
    return { kind: 'permission', icon: '🙋', chip: '❗', shortLabel: '等你点同意', detail: shortTarget || '等待权限审批' };
  }
  if (/^(read_file|read|grep|glob|ls|list_dir|find_by_name|grep_search|view_file|list_resources|read_resource)$/.test(n)) {
    return { kind: 'reading', icon: '📖', chip: '📖', shortLabel: shortTarget ? `读 ${shortTarget}` : '读代码', detail: shortTarget || '阅读代码' };
  }
  if (/^(edit_file|write_file|edit|write|multiedit|notebookedit|apply_patch|replace_file_content|multi_replace_file_content|write_to_file)$/.test(n)) {
    return { kind: 'coding', icon: '⌨️', chip: '⌨️', shortLabel: shortTarget ? `改 ${shortTarget}` : '改代码', detail: shortTarget || '编辑代码' };
  }
  if (/^(run_command|bash|shell|exec_command|command_status|send_command_input|manage_task)$/.test(n) || n.includes('shell') || n.includes('exec')) {
    return { kind: 'terminal', icon: '🖥️', chip: '>_', shortLabel: '跑终端', detail: String(targetHint || '终端命令').slice(0, 32) };
  }
  if (/^(search_web|websearch|webfetch|read_url_content|browser|call_mcp_tool|search_marketplace)$/.test(n) || n.includes('search') || n.includes('browser')) {
    return { kind: 'searching', icon: '🌐', chip: '🌐', shortLabel: '查资料', detail: String(targetHint || '联网调研').slice(0, 32) };
  }
  if (/^(invoke_subagent|send_message|agent|task|run_workflow|swarm)$/.test(n) || n.includes('subagent')) {
    return { kind: 'searching', icon: '⚡', chip: '⚡', shortLabel: '唤替身中', detail: String(targetHint || '调度子代理').slice(0, 32) };
  }
  if (state === 'thinking' || hookEvent === 'PreInvocation' || hookEvent === 'PostToolUse') {
    return { kind: 'thinking', icon: '🧠', chip: '🧠', shortLabel: '思考', detail: '深度推理' };
  }
  return { kind: 'coding', icon: '⚡', chip: '⚡', shortLabel: '敲键盘', detail: n || '推进任务' };
}

function classifyStandArchetype(sub, ownerPersona = 'gemini') {
  const raw = `${sub?.role || ''} ${sub?.name || ''} ${sub?.model || ''}`.toLowerCase();
  if (raw.includes('browser')) return { archetype: 'browser', title: '浏览器替身', shortName: 'browser', icon: '🌐', theme: 'cyan', spritePersona: ownerPersona };
  if (raw.includes('image') || raw.includes('artist') || raw.includes('banana')) return { archetype: 'artist', title: '画师替身', shortName: '画师', icon: '🎨', theme: 'magenta', spritePersona: ownerPersona };
  if (raw.includes('research') || raw.includes('explore')) return { archetype: 'research', title: '调研替身', shortName: 'research', icon: '🔭', theme: 'emerald', spritePersona: ownerPersona };
  if (raw.includes('codex') || raw.includes('gpt')) return { archetype: 'dragon', title: '白龙替身', shortName: 'Codex', icon: '🐉', theme: 'silver', spritePersona: 'gpt' };
  if (raw.includes('claude') || raw.includes('sonnet') || raw.includes('opus')) return { archetype: 'tome', title: '典籍替身', shortName: 'Claude', icon: '📖', theme: 'amber', spritePersona: 'claude' };
  if (raw.includes('deepseek')) return { archetype: 'whale', title: '蓝鲸替身', shortName: 'DeepSeek', icon: '🐋', theme: 'ocean', spritePersona: 'deepseek' };
  const cleanName = String(sub?.role || sub?.name || 'subagent').replace(/^子进程-/, '').slice(0, 12);
  return { archetype: 'star', title: '星芒替身', shortName: cleanName || '替身', icon: '⚡', theme: 'violet', spritePersona: ownerPersona };
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  if (s < 60) return `${s}秒`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return remS > 0 ? `${m}分${remS}秒` : `${m}分钟`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return remM > 0 ? `${h}小时${remM}分` : `${h}小时`;
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. Live OS Process Radar
// ─────────────────────────────────────────────────────────────────────────────

function emptyLiveByPersona() {
  return { gemini: [], gpt: [], claude: [], deepseek: [] };
}

export function scanAiProcesses(platform = process.platform) {
  const procs = [];
  const byPid = new Map();
  try {
    // win32 has no `ps`; downstream scanners index liveByPersona by persona, so always keep all four keys.
    if (platform === 'win32') return { procs, liveByPersona: emptyLiveByPersona() };
    const out = execFileSync('ps', ['-axo', 'pid=,ppid=,etime=,comm=,args='], {
      encoding: 'utf8',
      timeout: 2500,
      maxBuffer: 4 * 1024 * 1024,
    });
    for (const line of out.split('\n')) {
      const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(\S+)\s+(.*)$/.exec(line);
      if (!m) continue;
      byPid.set(Number(m[1]), { pid: Number(m[1]), ppid: Number(m[2]), etime: m[3], comm: m[4], args: m[5] });
    }
  } catch {
    return { procs, liveByPersona: emptyLiveByPersona() };
  }

  const liveByPersona = emptyLiveByPersona();

  for (const p of byPid.values()) {
    const low = `${p.comm} ${p.args}`.toLowerCase();
    if (
      low.includes('crashpad') ||
      low.includes('agy-anime-office') ||
      low.includes('google chrome') ||
      low.includes('google drive') ||
      low.includes('wechat')
    ) {
      continue;
    }

    let kind = null, persona = null, label = '';

    if (
      (low.includes('codexcli.app/contents/macos/codex') ||
        low.includes('/bin/codex') ||
        /\bcodex\b.*(app-server|exec-server|exec|tui)/.test(low) ||
        low.includes('codex (aperitif)')) &&
      !low.includes('--type=gpu') &&
      !low.includes('--type=utility') &&
      !low.includes('--type=renderer')
    ) {
      kind = low.includes('app-server') || low.includes('exec-server') || low.includes('aperitif') ? 'Codex Desktop' : 'Codex CLI';
      persona = 'gpt';
      label = low.includes('exec-server') ? 'Codex Exec Server' : low.includes('app-server') ? 'Codex App Server' : 'Codex';
    } else if (
      low.includes('antigravity.app/contents/macos/antigravity') ||
      low.includes('language_server_macos') ||
      low.includes('/bin/agy') ||
      /\bagy\b\s/.test(low)
    ) {
      kind = low.includes('agy') && !low.includes('antigravity.app') ? 'Antigravity CLI' : 'Antigravity App';
      persona = 'gemini';
      label = low.includes('language_server') ? 'Antigravity Server' : kind;
    } else if (
      (low.includes('/bin/claude') || low.includes('@anthropic-ai/claude-code') || /(^|\/)claude(\s|$)/.test(p.comm.toLowerCase())) &&
      !low.includes('claude.app/contents/frameworks')
    ) {
      kind = 'Claude Code';
      persona = 'claude';
      label = 'Claude Code CLI';
    } else if (low.includes('/bin/dsh') || low.includes('deepseek-cli') || low.includes('opencode') || low.includes('reasonix')) {
      kind = low.includes('opencode') ? 'OpenCode' : 'DeepSeek CLI / DSH';
      persona = 'deepseek';
      label = kind;
    }

    if (persona) {
      const ancestors = [];
      let cur = p.ppid;
      for (let i = 0; i < 8 && cur > 1; i++) {
        const anc = byPid.get(cur);
        if (!anc) break;
        ancestors.push({ pid: anc.pid, args: anc.args.slice(0, 140) });
        cur = anc.ppid;
      }
      const entry = { pid: p.pid, ppid: p.ppid, etime: p.etime, kind, persona, label, ancestors };
      procs.push(entry);
      liveByPersona[persona].push(entry);
    }
  }

  return { procs, liveByPersona };
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. Hook Events Loader
// ─────────────────────────────────────────────────────────────────────────────

function loadHookEventsByConversation(eventsPath) {
  const map = new Map();
  const { tail } = readHeadTailLines(eventsPath, 0, 260 * 1024);
  for (const ev of parseJsonLines(tail)) {
    if (!ev.conversationId) continue;
    if (!map.has(ev.conversationId)) map.set(ev.conversationId, []);
    map.get(ev.conversationId).push(ev);
  }
  return map;
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. Antigravity Scanner (with Precision Timer Countdown, Stuck-Timer Detection & Real API Spend!)
// ─────────────────────────────────────────────────────────────────────────────

function loadAntigravityMetadata() {
  const byId = new Map();
  const parentMap = new Map();
  if (!DatabaseSync) return { byId, parentMap, hasDb: false };
  const dbPath = path.join(HOME, '.gemini', 'antigravity', 'conversation_summaries.db');
  if (!fs.existsSync(dbPath)) return { byId, parentMap, hasDb: false };
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db
      .prepare(
        `SELECT conversation_id, title, status, nesting_depth, parent_conversation_id, agent_name, not_fully_idle, killed, last_modified_time, workspace_uris, project_id
         FROM conversation_summaries
         ORDER BY last_modified_time DESC
         LIMIT 600`
      )
      .all();
    for (const r of rows) {
      const id = String(r.conversation_id || '');
      if (!id) continue;
      const modMs = r.last_modified_time ? Date.parse(String(r.last_modified_time)) : 0;
      byId.set(id, {
        id,
        title: String(r.title || ''),
        status: String(r.status || ''),
        nestingDepth: Number(r.nesting_depth || 0),
        parentId: String(r.parent_conversation_id || ''),
        agentName: String(r.agent_name || ''),
        notFullyIdle: Boolean(r.not_fully_idle),
        killed: Boolean(r.killed),
        lastModifiedMs: Number.isFinite(modMs) ? modMs : 0,
        workspaceUris: String(r.workspace_uris || ''),
        projectId: String(r.project_id || ''),
      });
      if (r.parent_conversation_id) parentMap.set(id, String(r.parent_conversation_id));
    }
    try {
      for (const p of db.prepare('SELECT conversation_id, parent_id FROM conversation_parents LIMIT 1000').all()) {
        if (p.conversation_id && p.parent_id) parentMap.set(String(p.conversation_id), String(p.parent_id));
      }
    } catch {}
  } catch {} finally {
    try {
      db?.close();
    } catch {}
  }
  return { byId, parentMap, hasDb: byId.size > 0 };
}

function resolveRootParent(id, parentMap) {
  let cur = id;
  for (let i = 0; i < 8; i++) {
    const p = parentMap.get(cur);
    if (!p || p === cur) break;
    cur = p;
  }
  return cur;
}

function scanAntigravitySessions(hookMap, cfg, now) {
  const sessions = [];
  const cutoffMs = now - cfg.recentHours * 3600 * 1000;
  const meta = loadAntigravityMetadata();

  const roots = [
    { dir: path.join(HOME, '.gemini', 'antigravity', 'brain'), platform: 'Antigravity App' },
    { dir: path.join(HOME, '.gemini', 'antigravity-cli', 'brain'), platform: 'Antigravity CLI' },
  ];

  const allCandidates = [];
  for (const r of roots) {
    if (!fs.existsSync(r.dir)) continue;
    let entries;
    try {
      entries = fs.readdirSync(r.dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const ent of entries) {
      if (!ent.isDirectory() || ent.name.startsWith('.')) continue;
      const tPath = path.join(r.dir, ent.name, '.system_generated', 'logs', 'transcript.jsonl');
      const st = safeStat(tPath);
      if (!st || st.mtimeMs < cutoffMs) continue;
      allCandidates.push({ id: ent.name, dir: path.join(r.dir, ent.name), tPath, mtimeMs: st.mtimeMs, size: st.size, platform: r.platform });
    }
  }

  // First pass: roll child subagent 48h tokens & per-subagent breakdown up into their root parent conversation!
  const subagentRollup = new Map(); // rootId -> { inputTokens, cacheReadTokens, outputTokens, count, runningRoles: [], items: [] }
  const rootCandidates = [];
  for (const cand of allCandidates) {
    const dbRow = meta.byId.get(cand.id);
    const rootId = resolveRootParent(cand.id, meta.parentMap);
    const isChild = rootId !== cand.id || (dbRow && dbRow.nestingDepth > 0);
    if (isChild) {
      const tok = scanFullFileTokens(cand.tPath, 'agy', cand.size, cand.mtimeMs, cutoffMs);
      const bucket = subagentRollup.get(rootId) || { inputTokens: 0, cacheReadTokens: 0, outputTokens: 0, count: 0, runningRoles: [], items: [] };
      bucket.inputTokens += tok.inputTokens;
      bucket.cacheReadTokens += tok.cacheReadTokens;
      bucket.outputTokens += tok.outputTokens;
      bucket.count += 1;
      const isRun = dbRow?.status === 'CASCADE_RUN_STATUS_RUNNING';
      if (isRun) {
        bucket.runningRoles.push(dbRow.agentName || 'subagent');
      }
      const subTot = tok.inputTokens + tok.cacheReadTokens + tok.outputTokens;
      const subModel = tok.lastModel || 'gemini-4';
      const subUsage = makeUsageObject(tok.inputTokens, tok.cacheReadTokens, tok.outputTokens, subModel, 'gemini');
      bucket.items.push({
        id: cand.id,
        name: (dbRow?.title || dbRow?.agentName || `子进程-${cand.id.slice(0, 6)}`).slice(0, 48),
        role: dbRow?.agentName || 'subagent',
        state: isRun ? 'running' : 'done',
        tokens: subTot,
        costUsd: subUsage.costUsd,
        costCny: subUsage.costCny,
        model: subModel,
        ageSec: Math.max(0, Math.floor((now - cand.mtimeMs) / 1000)),
      });
      subagentRollup.set(rootId, bucket);
      continue;
    }
    // If official DB is available, prefer named root conversations (skip anonymous 1-turn inline side quotes without DB rows unless brand new < 10 min)
    if (meta.hasDb && !dbRow && now - cand.mtimeMs > 10 * 60 * 1000) continue;
    rootCandidates.push(cand);
  }

  rootCandidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const topCandidates = rootCandidates.slice(0, 32);

  for (const cand of topCandidates) {
    const dbRow = meta.byId.get(cand.id) || null;
    const rollup = subagentRollup.get(cand.id) || null;
    const { head, tail, size, mtimeMs } = readHeadTailLines(cand.tPath);
    const headObjs = parseJsonLines(head);
    const tailObjs = parseJsonLines(tail);
    const hooks = hookMap.get(cand.id) || [];

    // Skip our own ephemeral Helium office-chat conversations so they NEVER flicker onto the office floor!
    if (dbRow?.title?.startsWith('[Office Chat]')) continue;

    // Extra safety filter ONLY when DB row is absent: true subagents start at step 0 with SYSTEM_MESSAGE (NOT step 5!)
    let isSubagent = false;
    let firstUserText = '';
    let cwd = '';
    if (!dbRow && headObjs[0]?.type === 'SYSTEM_MESSAGE' && String(headObjs[0]?.content || '').includes('sender=')) {
      isSubagent = true;
    }
    for (const o of headObjs) {
      if (!firstUserText && (o.type === 'USER_INPUT' || o.source === 'USER') && o.content) {
        firstUserText = String(o.content).replace(/<\/?USER_REQUEST>/g, '').replace(/\s+/g, ' ').trim().slice(0, 100);
      }
      if (!cwd && typeof o.cwd === 'string') cwd = o.cwd;
    }
    if (isSubagent || firstUserText.includes('[AGY_OFFICE_CHAT_EPHEMERAL]')) continue;

    let model = '';
    let lastUpdatedMs = mtimeMs;
    let lastToolName = '';
    let lastToolTarget = '';
    let lastHookEvent = '';
    let lastActivityDesc = '';
    let currentFocus = '';
    let missionSteps = [];
    let lastError = '';
    let lastAssistantSnippet = '';
    let lastCommandSnippet = '';
    let pendingNonTimerTool = false;
    let waitingForUser = false;
    let activeExternalTools = [];
    const recentSteps = [];
    const editedFiles = new Set();

    // Precision Timer Tracking + Real-Time TPS + Continuous Work-Streak Duration!
    let pendingSchedule = null; // { durationSec, startedAtMs, dueAtMs, prompt, taskId }
    const killedTaskIds = new Set();
    let timerRunningStepId = null;
    let recentBurstSteps = 0;
    const agyTurnSamples = [];
    let prevAgyStepMs = NaN;
    const stepTimestamps = [];

    for (const o of tailObjs) {
      if (o.model) model = o.model;
      const stepMs = o.created_at ? Date.parse(o.created_at) : mtimeMs;
      if (Number.isFinite(stepMs)) stepTimestamps.push(stepMs);
      if (Number.isFinite(stepMs) && o.output_tokens) {
        const compMs = o.completed_at ? Date.parse(o.completed_at) : stepMs;
        const startMs = o.completed_at ? stepMs : prevAgyStepMs;
        agyTurnSamples.push({ tsMs: Number.isFinite(compMs) ? compMs : stepMs, startMs, outTokens: Number(o.output_tokens) });
      }
      if (Number.isFinite(stepMs) && now - stepMs <= 120 * 1000) {
        if (o.type === 'PLANNER_RESPONSE' && Array.isArray(o.tool_calls)) {
          recentBurstSteps += o.tool_calls.length;
        }
      }
      if (Number.isFinite(stepMs)) prevAgyStepMs = stepMs;

      if (o.type === 'USER_INPUT' && o.content) {
        const clean = String(o.content).replace(/<\/?USER_REQUEST>/g, '').replace(/\s+/g, ' ').trim();
        if (!firstUserText) firstUserText = clean.slice(0, 100);
      }
      if (o.type === 'ERROR_MESSAGE' || o.error) {
        lastError = String(o.error || o.content || '').slice(0, 200);
      }

      if (o.type === 'SYSTEM_MESSAGE') {
        const c = String(o.content || '');
        // If a timer notification fired after pendingSchedule, clear the timer!
        if (pendingSchedule && stepMs > pendingSchedule.startedAtMs && (c.includes('timer') || c.includes('finished'))) {
          pendingSchedule = null;
          timerRunningStepId = null;
        }
      }

      if (o.type === 'PLANNER_RESPONSE') {
        if (o.content && typeof o.content === 'string') {
          lastAssistantSnippet = o.content.replace(/\s+/g, ' ').trim().slice(0, 220);
        }
        const tcs = Array.isArray(o.tool_calls) ? o.tool_calls : [];
        if (tcs.length > 0) {
          let sawNonTimer = false;
          for (const tc of tcs) {
            const name = tc.name || 'tool';
            const argsObj = parseToolArgs(tc.args);
            const human = humanizeToolAction(name, argsObj);
            lastToolName = name;
            lastToolTarget = extractFilePathsFromArgs(argsObj)[0] || argsObj.toolSummary || argsObj.Role || argsObj.query || argsObj.CommandLine || '';
            lastActivityDesc = human;

            if (name === 'update_focus' && argsObj.focus) {
              currentFocus = argsObj.focus;
            } else if (name === 'update_steps' && argsObj.steps) {
              try {
                const arr = typeof argsObj.steps === 'string' ? JSON.parse(argsObj.steps) : argsObj.steps;
                if (Array.isArray(arr)) missionSteps = arr;
              } catch {}
            } else if (name === 'schedule') {
              const dur = Number(argsObj.DurationSeconds || 0);
              if (dur > 0) {
                pendingSchedule = {
                  durationSec: dur,
                  startedAtMs: Number.isFinite(stepMs) ? stepMs : mtimeMs,
                  dueAtMs: (Number.isFinite(stepMs) ? stepMs : mtimeMs) + dur * 1000,
                  prompt: String(argsObj.Prompt || '').slice(0, 300),
                  taskId: null,
                };
              }
            } else if (name === 'manage_task' && argsObj.Action === 'kill' && argsObj.TaskId) {
              killedTaskIds.add(argsObj.TaskId);
              if (pendingSchedule && pendingSchedule.taskId === argsObj.TaskId) {
                pendingSchedule = null;
              }
            } else {
              sawNonTimer = true;
            }

            if (name === 'ask_question') waitingForUser = true;
            if (name === 'edit_file' || name === 'write_file') {
              for (const fp of extractFilePathsFromArgs(argsObj)) {
                editedFiles.add(fp);
                if (!cwd && fp.startsWith('/') && !fp.includes('/.gemini/antigravity/brain/')) {
                  const parts = fp.split('/');
                  if (parts.length > 4) cwd = parts.slice(0, 5).join('/');
                }
              }
            }
            if (name === 'run_command') {
              const cmd = String(argsObj.CommandLine || argsObj.raw || '');
              lastCommandSnippet = cmd.slice(0, 260);
              const low = cmd.toLowerCase();
              if (/(?:^|[;&|]\s*)(?:npx\s+)?codex\s+(?:exec|review|run|--)/i.test(low)) activeExternalTools.push('gpt');
              if (/(?:^|[;&|]\s*)(?:npx\s+)?claude\s+(?:-p|--print|code)/i.test(low)) activeExternalTools.push('claude');
              if (/(?:^|[;&|]\s*)(?:dsh|deepseek)\s+(?:run|exec|-p)/i.test(low)) activeExternalTools.push('deepseek');
            }
            if (/^(?:codex[-_]|.*codex[-_](?:plan|run|bridge|monitor))/i.test(name)) activeExternalTools.push('gpt');
            if (/^(?:cc[-_]socks|claude[-_]bridge)/i.test(name)) activeExternalTools.push('claude');
            if (/^(?:dsh[-_]|deepseek[-_]bridge)/i.test(name)) activeExternalTools.push('deepseek');

            const isNoisyBookkeeping =
              name === 'update_focus' ||
              name === 'update_steps' ||
              (name === 'manage_task' && argsObj.Action === 'list');

            recentSteps.push({
              ts: o.created_at || new Date(mtimeMs).toISOString(),
              kind: 'tool',
              name,
              summary: human,
              rawDetail: name === 'run_command' ? String(argsObj.CommandLine || '').slice(0, 260) : human,
              noisy: isNoisyBookkeeping,
              status: o.status === 'RUNNING' ? 'running' : 'done',
            });
          }
          pendingNonTimerTool = sawNonTimer;
        } else {
          pendingNonTimerTool = false;
          waitingForUser = false;
        }
      } else if (o.type === 'GENERIC' || o.type === 'TOOL_RESULT') {
        const c = String(o.content || '');
        const taskIdMatch = /task id:\s*([^\s"]+)/i.exec(c);
        if (o.status === 'RUNNING' && c.includes('Task Description: Timer:')) {
          timerRunningStepId = taskIdMatch ? taskIdMatch[1] : 'timer';
          if (pendingSchedule && taskIdMatch) pendingSchedule.taskId = taskIdMatch[1];
          // Timer running in background is NOT a stuck normal tool call!
          pendingNonTimerTool = false;
        } else {
          pendingNonTimerTool = false;
        }
        if (c.includes('cancelled') && taskIdMatch) {
          killedTaskIds.add(taskIdMatch[1]);
        }
        if (c.includes('Command exited with code') && !c.includes('code 0')) {
          lastError = c.slice(0, 180);
        }
      }
    }

    if (pendingSchedule?.taskId && killedTaskIds.has(pendingSchedule.taskId)) {
      pendingSchedule = null;
    }
    // If a new user turn happened AFTER schedule started and no new schedule replaced it, check timer taskId
    if (pendingSchedule && timerRunningStepId && killedTaskIds.has(timerRunningStepId)) {
      pendingSchedule = null;
    }

    // Overlay real-time Hook telemetry (Hooks-first millisecond state & tool action!)
    let hookState = null;
    if (hooks.length > 0) {
      const lastHook = hooks[hooks.length - 1];
      lastHookEvent = lastHook.event || '';
      if (lastHook.cwd) cwd = lastHook.cwd;
      if (lastHook.modelName && lastHook.modelName !== 'auto') model = lastHook.modelName;
      if (lastHook.ts > lastUpdatedMs) lastUpdatedMs = lastHook.ts;
      if (lastHook.error) lastError = lastHook.error;

      if (lastHook.event === 'PermissionRequest') {
        hookState = 'waiting_input';
        if (lastHook.toolName) lastToolName = lastHook.toolName;
        if (lastHook.toolArgs) lastToolTarget = lastHook.toolArgs;
      } else if (lastHook.event === 'PreToolUse') {
        hookState = lastHook.toolName === 'ask_question' ? 'waiting_input' : 'working';
        lastToolName = lastHook.toolName || lastToolName;
        if (lastHook.toolArgs) lastToolTarget = lastHook.toolArgs;
      } else if (lastHook.event === 'PreInvocation') {
        hookState = 'thinking';
      } else if (lastHook.event === 'PostToolUse') {
        hookState = lastHook.error ? 'error' : 'thinking';
      } else if (lastHook.event === 'Stop') {
        if (['ERROR', 'MAX_INVOCATIONS', 'MAX_TOKEN_BUDGET_EXCEEDED'].includes(lastHook.terminationReason)) {
          hookState = 'error';
          lastError = lastHook.error || `异常终止: ${lastHook.terminationReason}`;
        } else if (lastHook.fullyIdle === false) {
          // If an active schedule timer explains why fullyIdle=false, handle via timer state below!
          hookState = pendingSchedule ? 'timer_check' : 'working';
        } else {
          hookState = 'done';
        }
      }
    }

    // Compute exact Timer vs Active vs Stalled state!
    const ageSec = Math.max(0, Math.floor((now - lastUpdatedMs) / 1000));
    let state = 'slacking';
    let stallReason = '';
    let timerInfo = null;

    if (pendingSchedule && (hookState === 'timer_check' || hookState === 'done' || !hookState)) {
      const remainingSec = Math.floor((pendingSchedule.dueAtMs - now) / 1000);
      const elapsedSec = Math.max(0, Math.floor((now - pendingSchedule.startedAtMs) / 1000));
      const progressPct = Math.min(100, Math.max(0, Math.round((elapsedSec / Math.max(1, pendingSchedule.durationSec)) * 100)));
      timerInfo = {
        durationSec: pendingSchedule.durationSec,
        startedAtMs: pendingSchedule.startedAtMs,
        dueAtMs: pendingSchedule.dueAtMs,
        remainingSec: Math.max(0, remainingSec),
        overdueSec: remainingSec < 0 ? Math.abs(remainingSec) : 0,
        progressPct,
        prompt: pendingSchedule.prompt,
      };
      if (remainingSec > -90) {
        // Normal active timer waiting! NEVER alarm!
        state = 'waiting_timer';
        lastActivityDesc = `定时等待中 · 剩余 ${formatDuration(Math.max(0, remainingSec))}`;
      } else {
        // Timer passed 0s left > 90s ago and STILL hasn't woken up!
        state = 'timer_stuck';
        stallReason = `定时闹钟已逾期 ${formatDuration(Math.abs(remainingSec))} 未唤醒（疑似后台任务卡死，可一键新窗接力）`;
      }
    } else if (hookState === 'error') {
      state = 'error';
      stallReason = lastError || '执行报错中断';
    } else if (hookState === 'waiting_input' || (waitingForUser && ageSec < 1800)) {
      state = 'waiting_input';
      stallReason = '正在等待你回答或确认操作';
    } else if (hookState === 'working' || hookState === 'thinking' || (pendingNonTimerTool && ageSec < 1800)) {
      if (ageSec >= cfg.stallSeconds) {
        state = 'stalled';
        stallReason = `已静默 ${formatDuration(ageSec)}，停留在 ${lastToolName || '工具/模型响应'}`;
      } else {
        state = hookState === 'thinking' ? 'thinking' : 'working';
      }
    } else if (ageSec < 30) {
      state = 'working';
    } else if (ageSec < 900) {
      state = 'done';
    } else {
      state = 'slacking';
    }

    // Strict 48h token & API cost calculation (including child subagents rolled up transparently!)
    const tok = scanFullFileTokens(cand.tPath, 'agy', size, mtimeMs, cutoffMs);
    if (!model && tok.lastModel) model = tok.lastModel;
    const persona = classifyPersona(model, 'gemini');
    const totalIn48 = tok.inputTokens + (rollup?.inputTokens || 0);
    const totalCache48 = tok.cacheReadTokens + (rollup?.cacheReadTokens || 0);
    const totalOut48 = tok.outputTokens + (rollup?.outputTokens || 0);
    const usage = makeUsageObject(totalIn48, totalCache48, totalOut48, model, persona);
    const mainTokens = tok.inputTokens + tok.cacheReadTokens + tok.outputTokens;
    let subagents = [];
    if (rollup?.count > 0) {
      usage.subagentCount = rollup.count;
      usage.subagentTokens = rollup.inputTokens + rollup.cacheReadTokens + rollup.outputTokens;
      usage.mainTokens = mainTokens;
      subagents = (rollup.items || [])
        .sort((a, b) => (b.state === 'running' ? 1 : 0) - (a.state === 'running' ? 1 : 0) || b.tokens - a.tokens)
        .slice(0, 24);
    }

    // Cross-verify live status with official conversation_summaries.db!
    if (dbRow?.status === 'CASCADE_RUN_STATUS_RUNNING' && state === 'slacking') {
      state = 'working';
    } else if (rollup?.runningRoles?.length > 0 && (state === 'slacking' || state === 'done')) {
      state = 'working';
      lastActivityDesc = `子代理运行中 (${rollup.runningRoles.slice(0, 2).join(', ')})`;
    }

    const title = dbRow?.title || firstUserText || basenameSafe(cwd) || `Antigravity 对话 ${cand.id.slice(0, 6)}`;
    const rawCwdName = basenameSafe(cwd);
    const isGenericCwd = !rawCwdName || ['antigravity', '.gemini', 'scratch', basenameSafe(HOME)].includes(rawCwdName.toLowerCase());
    const project = !isGenericCwd ? rawCwdName : (title.length > 26 ? title.slice(0, 26) + '…' : title);

    const editedList = Array.from(editedFiles).slice(-12);
    const lastActivityFinal = currentFocus || lastActivityDesc || (state === 'done' ? '本轮对话已完成' : '近 48h 历史对话');
    const conciseSummary = buildConciseSummary({
      state,
      timerInfo,
      stallReason,
      currentFocus,
      missionSteps,
      lastActivity: lastActivityFinal,
      lastAssistantSnippet,
      editedFiles: editedList,
    });

    const handoffPrompt = buildHandoffPrompt({
      title,
      project,
      cwd,
      timerInfo,
      stallReason,
      currentFocus,
      lastCommandSnippet,
      lastAssistantSnippet,
    });

    // Real-time TPS velocity + Continuous Work Streak Duration (anchored to latest activity so mid-step stays live!)
    const agySpeed = computeRecentTps(agyTurnSamples, lastUpdatedMs);
    const tps = (state === 'working' || state === 'thinking') ? agySpeed.tps : 0;
    const lastTps = agySpeed.tps;
    const isTurbo = (state === 'working' || state === 'thinking') && (tps >= 45 || recentBurstSteps >= 4);

    // Compute exact continuous working streak start (walk backward while gaps <= 15m)
    let workStartedAt = lastUpdatedMs;
    if (state === 'waiting_timer' && pendingSchedule?.startedAtMs) {
      workStartedAt = pendingSchedule.startedAtMs;
    } else if (stepTimestamps.length > 0) {
      const sortedTs = stepTimestamps.filter((x) => Number.isFinite(x) && x <= now).sort((a, b) => a - b);
      let streakStart = sortedTs[sortedTs.length - 1] || lastUpdatedMs;
      for (let i = sortedTs.length - 2; i >= 0; i--) {
        if (sortedTs[i + 1] - sortedTs[i] <= 15 * 60 * 1000) streakStart = sortedTs[i];
        else break;
      }
      workStartedAt = streakStart;
    }
    const workDurationSec = Math.max(0, Math.floor(((state === 'working' || state === 'thinking' ? now : lastUpdatedMs) - workStartedAt) / 1000));

    sessions.push({
      id: `agy:${cand.id}`,
      rawId: cand.id,
      platform: cand.platform,
      persona,
      model: model || 'gemini-4',
      title: title.slice(0, 90),
      project,
      cwd,
      state,
      tps,
      lastTps,
      isTurbo,
      workStartedAt,
      workDurationSec,
      stallReason,
      timerInfo,
      currentFocus,
      conciseSummary,
      missionSteps,
      lastTool: lastToolName,
      toolAction: classifyToolAction(lastToolName, lastToolTarget, state, lastHookEvent),
      lastActivity: lastActivityFinal,
      lastError,
      lastAssistantSnippet,
      handoffPrompt,
      recentSteps: recentSteps.slice(-14).reverse(),
      editedFiles: editedList,
      updatedAt: lastUpdatedMs,
      ageSec,
      usage,
      mainTokens,
      subagents,
      externalInvokes: [...new Set(activeExternalTools)],
      transcriptPath: cand.tPath,
    });
  }

  return sessions;
}

function buildHandoffPrompt({ title, project, cwd, timerInfo, stallReason, currentFocus, lastCommandSnippet, lastAssistantSnippet }) {
  const lines = [
    `[AGY 二次元 Office 一键接力唤醒] 原对话「${title}」出现异常停滞（${stallReason || '需要继续'}），请立刻接力继续推进：`,
    cwd ? `- 工作目录: ${cwd}` : `- 项目: ${project}`,
    currentFocus ? `- 上次焦点: ${currentFocus}` : '',
    timerInfo?.prompt ? `- 到期未触发的定时核查任务: ${timerInfo.prompt}` : '',
    lastCommandSnippet ? `- 参考上次巡检命令: ${lastCommandSnippet}` : '',
    lastAssistantSnippet ? `- 上次进展摘要: ${lastAssistantSnippet}` : '',
    `请先核查当前最新运行状态与进度，然后继续执行后续计划。`,
  ];
  return lines.filter(Boolean).join('\n');
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. OpenAI Codex Desktop & CLI Scanner (48h Active Projects + Real Token/API Cost!)
// ─────────────────────────────────────────────────────────────────────────────

function loadCodexSessionIndex() {
  const names = new Map();
  const idxPath = path.join(HOME, '.codex', 'session_index.jsonl');
  const { tail } = readHeadTailLines(idxPath, 0, 200 * 1024);
  for (const o of parseJsonLines(tail)) {
    if (o.id && o.thread_name) names.set(String(o.id), String(o.thread_name));
  }
  return names;
}

function loadCodexSqliteThreads(limit = 20) {
  const rows = [];
  if (!DatabaseSync) return rows;
  const dbPath = path.join(HOME, '.codex', 'state_5.sqlite');
  if (!fs.existsSync(dbPath)) return rows;
  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    const stmt = db.prepare(`
      SELECT id, rollout_path, created_at, updated_at, cwd, name, title, model, tokens_used, git_branch, originator, archived
      FROM threads
      WHERE COALESCE(archived, 0) = 0
      ORDER BY updated_at DESC
      LIMIT ?
    `);
    for (const r of stmt.all(limit)) rows.push(r);
  } catch {} finally {
    try {
      db?.close();
    } catch {}
  }
  return rows;
}

function findRecentCodexRollouts(maxFiles = 20) {
  const base = path.join(HOME, '.codex', 'sessions');
  if (!fs.existsSync(base)) return [];
  const found = [];
  try {
    for (const y of fs.readdirSync(base).sort().reverse().slice(0, 2)) {
      const yp = path.join(base, y);
      if (!safeStat(yp)?.isDirectory()) continue;
      for (const m of fs.readdirSync(yp).sort().reverse().slice(0, 2)) {
        const mp = path.join(yp, m);
        if (!safeStat(mp)?.isDirectory()) continue;
        for (const d of fs.readdirSync(mp).sort().reverse().slice(0, 7)) {
          const dp = path.join(mp, d);
          if (!safeStat(dp)?.isDirectory()) continue;
          for (const f of fs.readdirSync(dp)) {
            if (!f.endsWith('.jsonl')) continue;
            const fp = path.join(dp, f);
            const st = safeStat(fp);
            if (st) found.push({ path: fp, mtimeMs: st.mtimeMs, size: st.size });
          }
        }
      }
    }
  } catch {}
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found.slice(0, maxFiles);
}

function cleanCodexTitle(raw) {
  if (!raw) return '';
  return String(raw).replace(/^#.*$/gm, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function scanCodexSessions(cfg, now, liveCodexProcs = []) {
  const sessions = [];
  const cutoffMs = now - cfg.recentHours * 3600 * 1000;
  const indexNames = loadCodexSessionIndex();
  const sqlThreads = loadCodexSqliteThreads(20);
  const sqlByPath = new Map();
  const sqlById = new Map();
  for (const t of sqlThreads) {
    if (t.id) sqlById.set(String(t.id), t);
    if (t.rollout_path) sqlByPath.set(String(t.rollout_path), t);
  }

  const rollouts = findRecentCodexRollouts(20);
  const seenPaths = new Set(rollouts.map((r) => r.path));
  for (const t of sqlThreads) {
    if (t.rollout_path && !seenPaths.has(t.rollout_path) && fs.existsSync(t.rollout_path)) {
      const st = safeStat(t.rollout_path);
      if (st) rollouts.push({ path: t.rollout_path, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  rollouts.sort((a, b) => b.mtimeMs - a.mtimeMs);

  const lockDir = path.join(HOME, '.codex', 'thread-writer-locks');
  const activeLockIds = new Set();
  if (fs.existsSync(lockDir)) {
    try {
      for (const f of fs.readdirSync(lockDir)) {
        const st = safeStat(path.join(lockDir, f));
        if (st && now - st.mtimeMs < 120 * 1000) activeLockIds.add(f.replace(/\.lock$/, ''));
      }
    } catch {}
  }

  for (const r of rollouts.slice(0, 20)) {
    // STRICTLY last 48h conversations only! Never sneak older conversations into 48h accounting!
    if (r.mtimeMs < cutoffMs) continue;

    const { head, tail, size, mtimeMs } = readHeadTailLines(r.path);
    const headObjs = parseJsonLines(head);
    const tailObjs = parseJsonLines(tail);

    let id = '', cwd = '', originator = 'Codex', model = '';
    for (const o of headObjs) {
      if (o.type === 'session_meta' && o.payload) {
        id = o.payload.id || o.payload.session_id || id;
        cwd = o.payload.cwd || cwd;
        originator = o.payload.originator || originator;
      }
    }

    const sqlRow = sqlById.get(id) || sqlByPath.get(r.path) || null;
    if (sqlRow) {
      id = id || String(sqlRow.id);
      cwd = cwd || String(sqlRow.cwd || '');
      model = String(sqlRow.model || model);
      originator = String(sqlRow.originator || originator);
    }

    let inTask = false, pendingTool = false, lastToolName = '', lastToolTarget = '', lastActivity = '', lastError = '', lastAssistantSnippet = '';
    const recentSteps = [];
    const editedFiles = new Set();
    const codexTimestamps = [];
    const codexTurnSamples = [];
    let prevCodexEventMs = NaN;
    let recentCodexTools = 0;

    for (const o of tailObjs) {
      const tsMs = o.timestamp ? Date.parse(o.timestamp) : NaN;
      if (Number.isFinite(tsMs)) codexTimestamps.push(tsMs);
      const p = o.payload || {};
      if (o.type === 'token_usage_record') {
        if (p.model) model = p.model;
        const outTok = Number(p.usage?.output_tokens || 0);
        if (Number.isFinite(tsMs) && outTok > 0) {
          codexTurnSamples.push({ tsMs, startMs: prevCodexEventMs, outTokens: outTok });
        }
        if (Number.isFinite(tsMs)) prevCodexEventMs = tsMs;
        continue;
      }
      if (o.type === 'event_msg') {
        if (p.type === 'token_count') continue; // Mirror of token_usage_record — never clobber prevCodexEventMs!
        if (p.type === 'task_started' || p.type === 'user_message') {
          if (p.type === 'task_started') {
            inTask = true;
            lastActivity = '正在执行 Codex 任务...';
          }
          if (Number.isFinite(tsMs)) prevCodexEventMs = tsMs;
        } else if (p.type === 'task_complete') {
          inTask = false;
          pendingTool = false;
          if (p.last_agent_message) lastAssistantSnippet = String(p.last_agent_message).replace(/\s+/g, ' ').trim().slice(0, 220);
          lastActivity = '本轮 Codex 任务已完成';
        } else if (p.type === 'turn_aborted' || p.type === 'error') {
          inTask = false;
          lastError = String(p.message || p.reason || 'Codex 任务中断').slice(0, 180);
        }
      } else if (o.type === 'response_item') {
        if (p.type === 'custom_tool_call' || p.type === 'function_call') {
          pendingTool = true;
          inTask = true;
          if (Number.isFinite(tsMs) && mtimeMs - tsMs <= 120 * 1000) recentCodexTools++;
          const name = p.name || 'codex_tool';
          const argsObj = parseToolArgs(p.input || p.arguments);
          const summary = humanizeToolAction(name, argsObj);
          lastToolName = name;
          lastToolTarget = extractFilePathsFromArgs(argsObj)[0] || argsObj.command || argsObj.CommandLine || '';
          lastActivity = summary;
          for (const fp of extractFilePathsFromArgs(argsObj)) editedFiles.add(fp);
          recentSteps.push({ ts: o.timestamp || '', kind: 'tool', name, summary, rawDetail: summary, noisy: false, status: 'done' });
        } else if (p.type === 'custom_tool_call_output' || p.type === 'function_call_output') {
          pendingTool = false;
          if (Number.isFinite(tsMs)) prevCodexEventMs = tsMs;
          const outText = String(p.output || '');
          if (outText.includes('Exit code:') && !outText.includes('Exit code: 0')) lastError = outText.slice(0, 160);
        } else if (p.type === 'reasoning') {
          inTask = true;
          lastActivity = '白龙娘深度推理中...';
        } else if (p.type === 'message' && p.role === 'assistant' && Array.isArray(p.content)) {
          const tp = p.content.find((c) => c.type === 'output_text' || c.type === 'text');
          if (tp?.text) lastAssistantSnippet = String(tp.text).replace(/\s+/g, ' ').trim().slice(0, 220);
        }
      }
    }

    const ageSec = Math.max(0, Math.floor((now - mtimeMs) / 1000));
    const hasRecentLock = activeLockIds.has(id);
    let state = 'slacking';
    let stallReason = '';

    if (lastError && ageSec < 1800 && !inTask) {
      state = 'error';
      stallReason = lastError;
    } else if (inTask || pendingTool || hasRecentLock) {
      if (ageSec >= cfg.stallSeconds) {
        state = 'stalled';
        stallReason = `Codex 已静默 ${formatDuration(ageSec)}，停在 ${lastToolName || '推理阶段'}`;
      } else {
        state = pendingTool ? 'working' : 'thinking';
      }
    } else if (ageSec < 30) {
      state = 'working';
    } else if (ageSec < 1800) {
      state = 'done';
    }

    const tok = scanFullFileTokens(r.path, 'codex', size, mtimeMs, cutoffMs);
    if (tok.lastModel && !model) model = tok.lastModel;
    // Only fallback to sqlite tokens_used if rollout had 0 parsed records AND thread was created within 48h
    const createdRaw = Number(sqlRow?.created_at || 0);
    const createdMs = createdRaw > 1e12 ? createdRaw : createdRaw * 1000;
    const hasParsed = tok.inputTokens + tok.cacheReadTokens + tok.outputTokens > 0;
    const inpTok = hasParsed ? tok.inputTokens : (createdMs >= cutoffMs ? Number(sqlRow?.tokens_used || 0) : 0);
    const persona = classifyPersona(model, 'gpt');
    const usage = makeUsageObject(inpTok, tok.cacheReadTokens, tok.outputTokens, model, persona);

    const friendlyTitle =
      indexNames.get(id) ||
      (sqlRow?.name && String(sqlRow.name).trim()) ||
      cleanCodexTitle(sqlRow?.title) ||
      basenameSafe(cwd) ||
      `Codex 对话 ${String(id).slice(0, 6)}`;
    const rawCwdName = basenameSafe(cwd);
    const isAutoSlug = !rawCwdName || rawCwdName === 'new-chat' || /^users-[a-z0-9-]+$/i.test(rawCwdName) || rawCwdName.length > 34;
    const project = !isAutoSlug ? rawCwdName : friendlyTitle.slice(0, 22);
    const editedList = Array.from(editedFiles).slice(-12);
    const lastActivityFinal = lastActivity || (liveCodexProcs.length > 0 ? 'Codex 后台服务在线待命' : '抱龙尾打盹中');
    const conciseSummary = buildConciseSummary({
      state,
      timerInfo: null,
      stallReason,
      currentFocus: '',
      missionSteps: [],
      lastActivity: lastActivityFinal,
      lastAssistantSnippet,
      editedFiles: editedList,
    });

    let workStartedAt = mtimeMs;
    if (codexTimestamps.length > 0) {
      codexTimestamps.sort((a, b) => a - b);
      let sStart = codexTimestamps[codexTimestamps.length - 1];
      for (let i = codexTimestamps.length - 2; i >= 0; i--) {
        if (codexTimestamps[i + 1] - codexTimestamps[i] <= 15 * 60 * 1000) sStart = codexTimestamps[i];
        else break;
      }
      workStartedAt = sStart;
    }
    const workDurationSec = Math.max(0, Math.floor(((state === 'working' || state === 'thinking' ? now : mtimeMs) - workStartedAt) / 1000));
    const codexSpeed = computeRecentTps(codexTurnSamples, mtimeMs);
    const tps = (state === 'working' || state === 'thinking') ? codexSpeed.tps : 0;
    const lastTps = codexSpeed.tps;
    const isTurbo = (state === 'working' || state === 'thinking') && (tps >= 45 || recentCodexTools >= 4);

    sessions.push({
      id: `codex:${id || path.basename(r.path)}`,
      rawId: id || path.basename(r.path),
      tps,
      lastTps,
      isTurbo,
      workStartedAt,
      workDurationSec,
      platform: originator.includes('Desktop') || liveCodexProcs.some((p) => p.kind === 'Codex Desktop') ? 'Codex Desktop' : 'Codex CLI',
      persona,
      model: model || 'gpt-codex',
      title: friendlyTitle.slice(0, 90),
      project,
      cwd,
      gitBranch: sqlRow?.git_branch || '',
      state,
      stallReason,
      timerInfo: null,
      currentFocus: '',
      conciseSummary,
      missionSteps: [],
      lastTool: lastToolName,
      toolAction: classifyToolAction(lastToolName, lastToolTarget, state, ''),
      lastActivity: lastActivityFinal,
      lastError,
      lastAssistantSnippet,
      handoffPrompt: '',
      recentSteps: recentSteps.slice(-10).reverse(),
      editedFiles: editedList,
      updatedAt: mtimeMs,
      ageSec,
      usage,
      processOnline: liveCodexProcs.length > 0,
      externalInvokes: [],
      transcriptPath: r.path,
    });
  }

  return sessions;
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. Claude Code & DeepSeek Scanners (48h Active Projects + Real Token/API Cost!)
// ─────────────────────────────────────────────────────────────────────────────

function scanClaudeSessions(cfg, now, liveClaudeProcs = []) {
  const sessions = [];
  const base = path.join(HOME, '.claude', 'projects');
  const cutoffMs = now - cfg.recentHours * 3600 * 1000;
  const files = [];

  if (fs.existsSync(base)) {
    try {
      for (const projDir of fs.readdirSync(base)) {
        const fullProj = path.join(base, projDir);
        if (!safeStat(fullProj)?.isDirectory()) continue;
        for (const f of fs.readdirSync(fullProj)) {
          if (!f.endsWith('.jsonl')) continue;
          const fp = path.join(fullProj, f);
          const st = safeStat(fp);
          if (st && st.mtimeMs >= cutoffMs) files.push({ path: fp, projDir, mtimeMs: st.mtimeMs, size: st.size });
        }
      }
    } catch {}
  }

  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const f of files.slice(0, 8)) {
    const { head, tail, size, mtimeMs } = readHeadTailLines(f.path);
    const objs = [...parseJsonLines(head), ...parseJsonLines(tail)];
    let cwd = '', model = '', firstPrompt = '', lastTool = '', lastToolTarget = '', lastActivity = '', lastAssistantSnippet = '', lastError = '';
    let pendingTool = false;
    const recentSteps = [];
    const editedFiles = new Set();
    const claudeTurnSamples = [];
    let prevClaudeMs = NaN;
    let recentClaudeTools = 0;

    for (const o of objs) {
      if (o.cwd) cwd = o.cwd;
      const msg = o.message || {};
      const tsMs = o.timestamp ? Date.parse(o.timestamp) : NaN;
      if (msg.model) model = msg.model;
      if (Number.isFinite(tsMs) && msg.usage?.output_tokens) {
        claudeTurnSamples.push({ tsMs, startMs: prevClaudeMs, outTokens: Number(msg.usage.output_tokens || 0) });
      }
      if (o.type === 'user' && !firstPrompt) {
        const c = typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.find((x) => x.type === 'text')?.text : '';
        if (c) firstPrompt = String(c).replace(/\s+/g, ' ').trim().slice(0, 80);
      }
      if (o.type === 'assistant' && Array.isArray(msg.content)) {
        let sawTool = false;
        for (const block of msg.content) {
          if (block.type === 'tool_use') {
            sawTool = true;
            pendingTool = true;
            if (Number.isFinite(tsMs) && mtimeMs - tsMs <= 120 * 1000) recentClaudeTools++;
            lastTool = block.name || 'tool';
            const parsedIn = parseToolArgs(block.input);
            const sum = humanizeToolAction(lastTool, parsedIn);
            lastToolTarget = extractFilePathsFromArgs(parsedIn)[0] || parsedIn.command || parsedIn.pattern || '';
            lastActivity = sum;
            for (const fp of extractFilePathsFromArgs(parsedIn)) editedFiles.add(fp);
            recentSteps.push({ ts: o.timestamp || '', kind: 'tool', name: lastTool, summary: sum, rawDetail: sum, noisy: false, status: 'done' });
          } else if (block.type === 'text' && block.text) {
            lastAssistantSnippet = String(block.text).replace(/\s+/g, ' ').trim().slice(0, 220);
          }
        }
        if (!sawTool) pendingTool = false;
      } else if (o.type === 'user' && Array.isArray(msg.content)) {
        for (const block of msg.content) {
          if (block.type === 'tool_result') {
            pendingTool = false;
            if (block.is_error) lastError = String(block.content || 'Tool error').slice(0, 160);
          }
        }
      }
      if (Number.isFinite(tsMs)) prevClaudeMs = tsMs;
    }

    const ageSec = Math.max(0, Math.floor((now - mtimeMs) / 1000));
    let state = 'slacking', stallReason = '';
    if (pendingTool && ageSec < 1800) {
      if (ageSec >= cfg.stallSeconds) {
        state = 'stalled';
        stallReason = `Claude Code 已静默 ${formatDuration(ageSec)}，等待 ${lastTool || '工具返回'}`;
      } else state = 'working';
    } else if (ageSec < 30) state = 'working';
    else if (ageSec < 900) state = 'done';

    const tok = scanFullFileTokens(f.path, 'claude', size, mtimeMs, cutoffMs);
    if (tok.lastModel && !model) model = tok.lastModel;
    const persona = classifyPersona(model, 'claude');
    const usage = makeUsageObject(tok.inputTokens, tok.cacheReadTokens, tok.outputTokens, model, persona);
    const project = basenameSafe(cwd) || f.projDir.replace(/^-/, '').split('-').slice(-1)[0] || 'Claude 对话';
    const editedList = Array.from(editedFiles).slice(-12);
    const lastActivityFinal = lastActivity || '优雅品茶待命中';
    const conciseSummary = buildConciseSummary({
      state,
      timerInfo: null,
      stallReason,
      currentFocus: '',
      missionSteps: [],
      lastActivity: lastActivityFinal,
      lastAssistantSnippet,
      editedFiles: editedList,
    });

    const claudeSpeed = computeRecentTps(claudeTurnSamples, mtimeMs);
    const tps = (state === 'working' || state === 'thinking') ? claudeSpeed.tps : 0;
    const lastTps = claudeSpeed.tps;
    const isTurbo = (state === 'working' || state === 'thinking') && (tps >= 45 || recentClaudeTools >= 4);

    sessions.push({
      id: `claude:${path.basename(f.path, '.jsonl')}`,
      rawId: path.basename(f.path, '.jsonl'),
      tps,
      lastTps,
      isTurbo,
      platform: 'Claude Code',
      persona,
      model: model || 'claude-sonnet',
      title: firstPrompt || project,
      project,
      cwd,
      state,
      stallReason,
      timerInfo: null,
      currentFocus: '',
      conciseSummary,
      missionSteps: [],
      lastTool,
      toolAction: classifyToolAction(lastTool, lastToolTarget, state, ''),
      lastActivity: lastActivityFinal,
      lastError,
      lastAssistantSnippet,
      handoffPrompt: '',
      recentSteps: recentSteps.slice(-10).reverse(),
      editedFiles: editedList,
      updatedAt: mtimeMs,
      ageSec,
      usage,
      processOnline: liveClaudeProcs.length > 0,
      externalInvokes: [],
      transcriptPath: f.path,
    });
  }

  return sessions;
}

function scanDeepSeekSessions(cfg, now, liveDsProcs = []) {
  const sessions = [];
  const cutoffMs = now - cfg.recentHours * 3600 * 1000;
  const searchDirs = [
    process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'sessions') : null,
    path.join(HOME, '.deepseek-cli', 'sessions'),
    path.join(HOME, '.local', 'share', 'deepseek-cli'),
    path.join(HOME, '.deepcode', 'sessions'),
    path.join(HOME, '.local', 'share', 'opencode', 'storage', 'session'),
  ].filter(Boolean);

  const files = [];
  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue;
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.jsonl') && !f.endsWith('.json')) continue;
        const fp = path.join(dir, f);
        const st = safeStat(fp);
        if (st?.isFile() && st.mtimeMs >= cutoffMs) files.push({ path: fp, mtimeMs: st.mtimeMs, size: st.size, dir });
      }
    } catch {}
  }

  files.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const f of files.slice(0, 8)) {
    const { head, tail, mtimeMs } = readHeadTailLines(f.path);
    const objs = [...parseJsonLines(head), ...parseJsonLines(tail)];
    let cwd = '', model = 'deepseek-v3', title = '', lastActivity = '', inTok = 0, outTok = 0;
    const dsTurnSamples = [];
    let prevDsMs = NaN;
    for (const o of objs) {
      const tsMs = o.timestamp ? Date.parse(o.timestamp) : NaN;
      if (o.cwd) cwd = o.cwd;
      if (o.model) model = o.model;
      if (o.title) title = o.title;
      if (o.tool || o.tool_name) lastActivity = String(o.tool || o.tool_name);
      if (o.usage) {
        inTok += Number(o.usage.prompt_tokens || o.usage.input_tokens || 0);
        const turnOut = Number(o.usage.completion_tokens || o.usage.output_tokens || 0);
        outTok += turnOut;
        if (Number.isFinite(tsMs) && turnOut > 0) dsTurnSamples.push({ tsMs, startMs: prevDsMs, outTokens: turnOut });
      }
      if (Number.isFinite(tsMs)) prevDsMs = tsMs;
    }
    const ageSec = Math.max(0, Math.floor((now - mtimeMs) / 1000));
    const state = ageSec < 35 ? 'working' : ageSec < 900 ? 'done' : 'slacking';
    const dsSpeed = computeRecentTps(dsTurnSamples, mtimeMs);
    const tps = state === 'working' ? dsSpeed.tps : 0;
    const lastTps = dsSpeed.tps;
    const isTurbo = state === 'working' && tps >= 45;
    const persona = classifyPersona(model, 'deepseek');
    sessions.push({
      id: `deepseek:${path.basename(f.path)}`,
      rawId: path.basename(f.path),
      tps,
      lastTps,
      isTurbo,
      platform: f.dir.includes('opencode') ? 'OpenCode' : 'DeepSeek CLI / DSH',
      persona,
      model,
      title: title || basenameSafe(cwd) || 'DeepSeek 会话',
      project: basenameSafe(cwd) || 'DeepSeek 项目',
      cwd,
      state,
      stallReason: '',
      timerInfo: null,
      currentFocus: '',
      missionSteps: [],
      lastTool: lastActivity,
      toolAction: classifyToolAction(lastActivity, '', state, ''),
      lastActivity: lastActivity || '准备随时干饭写代码',
      lastError: '',
      lastAssistantSnippet: '',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: [],
      updatedAt: mtimeMs,
      ageSec,
      usage: makeUsageObject(inTok, 0, outTok, model, persona),
      processOnline: liveDsProcs.length > 0,
      externalInvokes: [],
      transcriptPath: f.path,
    });
  }

  return sessions;
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Collaboration Detector
// ─────────────────────────────────────────────────────────────────────────────

function detectCollaborations(sessions, procs) {
  const collabs = [];
  const seenPairs = new Set();
  const addPair = (a, b, reason) => {
    if (!a || !b || a.persona === b.persona) return;
    const key = [a.persona, b.persona].sort().join('::');
    if (seenPairs.has(key)) return;
    seenPairs.add(key);
    collabs.push({
      id: key,
      fromPersona: a.persona,
      toPersona: b.persona,
      fromSessionId: a.id,
      toSessionId: b.id,
      project: a.project || b.project,
      reason,
    });
  };

  for (const s of sessions) {
    if (!['working', 'thinking', 'stalled'].includes(s.state) || s.ageSec > 180) continue;
    for (const targetPersona of s.externalInvokes || []) {
      const target =
        sessions.find((x) => x.persona === targetPersona && ['working', 'thinking', 'stalled'].includes(x.state) && x.ageSec < 300) ||
        sessions.find((x) => x.persona === targetPersona && (x.ageSec < 900 || x.processOnline));
      if (target) addPair(s, target, `${s.platform} 正在调用 ${target.platform} 联合执行`);
    }
  }

  for (const p of procs) {
    for (const anc of p.ancestors || []) {
      const low = anc.args.toLowerCase();
      if (p.persona !== 'gemini' && (low.includes('antigravity') || low.includes('/agy'))) {
        const sA = sessions.find((x) => x.persona === 'gemini' && ['working', 'thinking', 'stalled'].includes(x.state) && x.ageSec < 300);
        const sB =
          sessions.find((x) => x.persona === p.persona && ['working', 'thinking', 'stalled'].includes(x.state) && x.ageSec < 300) ||
          sessions.find((x) => x.persona === p.persona && x.ageSec < 600);
        if (sA && sB) addPair(sA, sB, `进程树检测到 Antigravity 派生了 ${p.label} 协同工作`);
      }
    }
  }

  const activeOrFresh = sessions.filter((s) => {
    if (!s.cwd || s.ageSec >= 180) return false;
    if (!['working', 'thinking'].includes(s.state)) return false;
    const base = basenameSafe(s.cwd).toLowerCase();
    return base && !['antigravity', '.gemini', 'scratch', basenameSafe(HOME).toLowerCase()].includes(base);
  });
  for (let i = 0; i < activeOrFresh.length; i++) {
    for (let j = i + 1; j < activeOrFresh.length; j++) {
      const a = activeOrFresh[i], b = activeOrFresh[j];
      if (a.persona !== b.persona && normalizeWorkspace(a.cwd) === normalizeWorkspace(b.cwd)) {
        addPair(a, b, `共同在项目「${a.project}」中并肩协作`);
      }
    }
  }

  return collabs;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Squad + 48h Q-Version Member Assembler
// ─────────────────────────────────────────────────────────────────────────────

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const STATE_PRIORITY = {
  timer_stuck: 7,
  stalled: 6,
  error: 6,
  waiting_input: 5,
  working: 4,
  thinking: 4,
  waiting_timer: 3,
  done: 2,
  slacking: 1,
};

function mapMemberVisuals(session, collab, personaId, seatIndex = 0) {
  const st = session ? session.state : 'slacking';
  if (collab && session && (collab.fromSessionId === session.id || collab.toSessionId === session.id)) {
    return { zone: 'meeting', spriteAction: 'chibi-discuss', portraitMood: 'portrait-happy' };
  }
  if (st === 'timer_stuck' || st === 'stalled' || st === 'error' || st === 'waiting_input') {
    return { zone: 'pod', spriteAction: 'chibi-stuck', portraitMood: 'portrait-stuck' };
  }
  if (st === 'working' || st === 'thinking') {
    // STRICT WORK-ONLY RULE: when working/thinking, ONLY seated chair keyboard-typing or blazing fire-typing (NEVER boba/slacking!)
    const act = session?.isTurbo ? 'anim-turbo-strip' : 'anim-work-strip';
    return { zone: 'pod', spriteAction: act, portraitMood: st === 'thinking' ? 'portrait-think' : 'portrait-happy' };
  }
  if (st === 'waiting_timer') {
    // Timer-waiting members sit properly in their SPUN swivel chair playing their 4-frame Bilibili lore animation!
    return { zone: 'pod', spriteAction: 'anim-lore-strip', portraitMood: 'portrait-think' };
  }
  // Seated idle/done members sit properly in their spun swivel chair (`anim-lore-strip`),
  // while standing/strolling in corridors uses their standing Bilibili lore sprites!
  if (st === 'done' || session) {
    return { zone: 'pod', spriteAction: 'anim-lore-strip', portraitMood: 'portrait-happy' };
  }
  return {
    zone: personaId === 'gemini' || personaId === 'deepseek' ? 'lounge' : 'cafe',
    spriteAction: 'chibi-slack',
    portraitMood: 'portrait-happy',
  };
}

// Sticky permanent seat assignment per squad: once a session claims seat 0..7, it NEVER plays musical chairs!
const stickySquadSeats = new Map(); // personaId -> Map<sessionId, seatIndex>

function assignStickySeats(personaId, cappedSessions) {
  if (!stickySquadSeats.has(personaId)) stickySquadSeats.set(personaId, new Map());
  const seatMap = stickySquadSeats.get(personaId);
  const activeIds = new Set(cappedSessions.map((s) => s.id));
  // Free seats belonging to sessions that aged out of the 48h top-8
  for (const [sid] of Array.from(seatMap.entries())) {
    if (!activeIds.has(sid)) seatMap.delete(sid);
  }
  const usedSeats = new Set(seatMap.values());
  for (const s of cappedSessions) {
    if (!seatMap.has(s.id)) {
      let chosen = 0;
      while (usedSeats.has(chosen) && chosen < 8) chosen++;
      seatMap.set(s.id, chosen);
      usedSeats.add(chosen);
    }
  }
  return seatMap;
}

function assembleSquadSnapshot({ sessions, collaborations, personas, liveByPersona, memberNames, demoMode, now }) {
  const collabBySession = new Map();
  const collabByPersona = new Map();
  for (const c of collaborations) {
    collabBySession.set(c.fromSessionId, c);
    collabBySession.set(c.toSessionId, c);
    collabByPersona.set(c.fromPersona, c);
    collabByPersona.set(c.toPersona, c);
  }

  const coreOrder = ['gemini', 'deepseek', 'claude', 'gpt'];
  const extraIds = Object.keys(personas).filter((id) => !coreOrder.includes(id));
  const allPersonaIds = [...coreOrder, ...extraIds];

  const squads = [];
  const allMembers = [];

  for (const pid of allPersonaIds) {
    const meta = personas[pid];
    const prefix = meta.codePrefix || meta.shortName.replace(/\s*组$/, '') || pid;
    const liveProcs = liveByPersona[pid] || [];
    const isProcessOnline = liveProcs.length > 0;

    // Sort squad's 48h sessions: active round-table collaborators FIRST so neither partner can be clipped by the 8-seat cap!
    const squadSessions = sessions
      .filter((s) => s.persona === pid)
      .sort((a, b) => {
        const dc = (collabBySession.has(b.id) ? 1 : 0) - (collabBySession.has(a.id) ? 1 : 0);
        if (dc !== 0) return dc;
        const dp = (STATE_PRIORITY[b.state] || 0) - (STATE_PRIORITY[a.state] || 0);
        if (dp !== 0) return dp;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

    // STRICT MAX-8 CAP PER SQUAD + STICKY SEAT INDEX (zero musical chairs / zero two-workers-on-one-chair overlap!)
    const cappedSessions = squadSessions.slice(0, 8);
    const seatMap = demoMode ? null : assignStickySeats(pid, cappedSessions);
    const squadAllMembers = cappedSessions.map((s, idx) => {
      const seatIdx = seatMap ? (seatMap.get(s.id) ?? idx) : idx;
      const col = collabBySession.get(s.id) || null;
      const vis = mapMemberVisuals(s, col, pid, seatIdx);
      const defaultCodeName = `${prefix}-${LETTERS[seatIdx] || seatIdx + 1}`;
      const customName = memberNames?.[s.id] || '';
      return {
        memberId: s.id,
        personaId: pid,
        seatIndex: seatIdx,
        deskFacing: seatIdx % 2 === 0 ? 1 : -1, // Left column faces RIGHT toward monitor; right column faces LEFT toward monitor!
        onFloor: true,
        defaultCodeName,
        customName,
        displayName: customName || defaultCodeName,
        state: s.state,
        isStandby: false,
        isProcessOnline: isProcessOnline || Boolean(s.processOnline),
        zone: vis.zone,
        spriteAction: vis.spriteAction,
        portraitMood: vis.portraitMood,
        session: s,
        collaboration: col,
      };
    }).sort((a, b) => a.seatIndex - b.seatIndex);

    // JoJo Stand (替身) Selector — strictly AT MOST ONE most-active subagent in the last 12 hours per squad!
    let bestStandCandidate = null;
    for (const m of squadAllMembers) {
      const subs = (m.session?.subagents || []).filter((sa) => (sa.ageSec ?? Infinity) <= 12 * 3600 && (sa.state === 'running' || (sa.tokens || 0) > 0));
      m.recentSubagents12h = subs.length;
      for (const sa of subs) {
        const isRun = sa.state === 'running';
        const isVeryRecent = (sa.ageSec ?? Infinity) <= 1800;
        const score = (isRun ? 1e14 : 0) + (isVeryRecent ? 1e12 : 0) + (sa.tokens || 0) - (sa.ageSec || 0) * 50;
        if (!bestStandCandidate || score > bestStandCandidate.score) {
          bestStandCandidate = { member: m, sub: sa, score, isRun };
        }
      }
    }
    if (bestStandCandidate) {
      const arch = classifyStandArchetype(bestStandCandidate.sub, bestStandCandidate.member.personaId);
      bestStandCandidate.member.jojoStand = {
        id: bestStandCandidate.sub.id,
        name: bestStandCandidate.sub.name,
        role: bestStandCandidate.sub.role,
        shortName: arch.shortName,
        title: arch.title,
        icon: arch.icon,
        theme: arch.theme,
        spritePersona: arch.spritePersona,
        isRunning: bestStandCandidate.isRun,
        tokens: bestStandCandidate.sub.tokens || 0,
        ageSec: bestStandCandidate.sub.ageSec || 0,
        model: bestStandCandidate.sub.model || '',
      };
    }

    const floorMembers = squadAllMembers;
    for (const m of squadAllMembers) allMembers.push(m);

    // EXACT MATHEMATICAL INVARIANT: Team Lead usage === EXACT SUM of ALL displayed (<=8) 48h conversations in her squad!
    const squadUsage = sumUsage(squadAllMembers.map((m) => m.session.usage));
    const subagentTotalCount = squadAllMembers.reduce((acc, m) => acc + (m.session?.usage?.subagentCount || 0), 0);
    const subagentTotalTokens = squadAllMembers.reduce((acc, m) => acc + (m.session?.usage?.subagentTokens || 0), 0);
    const subagentRunningCount = squadAllMembers.reduce((acc, m) => acc + (m.session?.subagents || []).filter((sa) => sa.state === 'running').length, 0);
    const liveProcesses = liveProcs.slice(0, 12).map((p) => (typeof p === 'object' ? { pid: p.pid, kind: p.kind, label: p.label, etime: p.etime } : { pid: p, kind: meta.name, label: meta.name, etime: 'live' }));
    const topState = cappedSessions[0]?.state || 'slacking';
    const leadMood =
      topState === 'timer_stuck' || topState === 'stalled' || topState === 'error'
        ? 'portrait-stuck'
        : topState === 'thinking' || topState === 'waiting_timer'
          ? 'portrait-think'
          : 'portrait-happy';

    squads.push({
      personaId: pid,
      meta,
      leadMood,
      topState,
      isProcessOnline,
      processCount: liveProcs.length,
      liveProcesses,
      subagentTotalCount,
      subagentRunningCount,
      subagentTotalTokens,
      sessionCount: squadAllMembers.length,
      floorCount: floorMembers.length,
      activeCount: cappedSessions.filter((s) => ['working', 'thinking', 'waiting_timer', 'waiting_input', 'stalled', 'timer_stuck', 'error'].includes(s.state)).length,
      alertCount: cappedSessions.filter((s) => ['stalled', 'timer_stuck', 'error', 'waiting_input'].includes(s.state)).length,
      usage: squadUsage,
      collaboration: collabByPersona.get(pid) || null,
      members: floorMembers,
      allMembers: squadAllMembers,
      allSessions: cappedSessions,
    });
  }

  // Guarantee EVERY collaboration has BOTH partners present on the floor (never a solo "圆桌讨论" orphan!)
  const floorIds = new Set(allMembers.map((m) => m.memberId));
  const validCollaborations = collaborations.filter((c) => floorIds.has(c.fromSessionId) && floorIds.has(c.toSessionId));
  const validSet = new Set(validCollaborations);
  for (const m of allMembers) {
    if (m.collaboration && !validSet.has(m.collaboration)) {
      m.collaboration = null;
      const vis = mapMemberVisuals(m.session, null, m.personaId, m.seatIndex);
      m.zone = vis.zone;
      m.spriteAction = vis.spriteAction;
      m.portraitMood = vis.portraitMood;
    }
  }
  const validByPersona = new Map();
  for (const c of validCollaborations) {
    validByPersona.set(c.fromPersona, c);
    validByPersona.set(c.toPersona, c);
  }
  for (const sq of squads) sq.collaboration = validByPersona.get(sq.personaId) || null;

  // EXACT MATHEMATICAL INVARIANT: HQ total === EXACT SUM of all 4 Team Leads (each capped <= 8)!
  const totalUsage = sumUsage(squads.map((sq) => sq.usage));
  const cappedAll = squads.flatMap((sq) => sq.allSessions);
  const stats = {
    working: cappedAll.filter((s) => s.state === 'working' || s.state === 'thinking').length,
    waitingTimer: cappedAll.filter((s) => s.state === 'waiting_timer').length,
    discussing: validCollaborations.length,
    attention: cappedAll.filter((s) => ['stalled', 'timer_stuck', 'error', 'waiting_input'].includes(s.state)).length,
    done: cappedAll.filter((s) => s.state === 'done').length,
    onlineProcesses: Object.values(liveByPersona).reduce((acc, arr) => acc + arr.length, 0),
    totalSessions: cappedAll.length,
  };

  // Keep backwards-compatible `agents` alias for reporter.mjs
  const agents = squads.map((sq) => ({
    personaId: sq.personaId,
    meta: sq.meta,
    state: sq.topState,
    isProcessOnline: sq.isProcessOnline,
    primarySession: sq.allSessions[0] || null,
    sessions: sq.allSessions,
    collaboration: sq.collaboration,
  }));

  return {
    timestamp: now,
    demoMode,
    squads,
    members: allMembers,
    agents,
    collaborations: validCollaborations,
    sessions: sessions.slice(0, 40),
    totalUsage,
    stats,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. Rich Demo Snapshot (Showcasing Squads, Multi-Q-Members, Timer vs Stuck, API Costs!)
// ─────────────────────────────────────────────────────────────────────────────

function buildDemoSnapshot(personas, memberNames, now) {
  const demoSessions = [
    // ── Gemini Wing (6 lively workers: Turbo + JoJo Stand, Reading, Timer, Overdue Alert, Round-Table Collab, Arcade Slacking!)
    {
      id: 'demo:gemini-1',
      rawId: 'demo-g1',
      platform: 'Antigravity App',
      persona: 'gemini',
      model: 'gemini-4-neon-xhigh',
      title: 'Anime Agents HQ Physics & Hooks-SSE Engine',
      project: 'anime-agents',
      cwd: '/workspace/anime-agents',
      state: 'working',
      tps: 128,
      lastTps: 128,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '实现 Hooks+SSE 毫秒级动作联动与 JOJO 替身可视化',
      missionSteps: [
        { title: '32 工位 2.5K 大厂地图与逐排 2.5D 遮挡', status: 'done' },
        { title: '门前手绘玻璃 KPI 看板与 48h 精确对账', status: 'done' },
        { title: '实时 TPS 测速与近 12h 子代理替身特效', status: 'in_progress' },
        { title: '打包零依赖 npx CLI 与开源发布', status: 'pending' },
      ],
      lastTool: 'edit_file',
      lastActivity: '修改 scanner.mjs',
      lastError: '',
      lastAssistantSnippet: '已完成 Hooks+SSE 实时推送与全 4 平台真实 TPS 测速，正在联调替身灵体特效。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 5000).toISOString(), kind: 'tool', name: 'edit_file', summary: '修改 scanner.mjs', rawDetail: 'server/scanner.mjs', noisy: false, status: 'done' },
        { ts: new Date(now - 25000).toISOString(), kind: 'tool', name: 'write_file', summary: '编写 main.js', rawDetail: 'ui/src/main.js', noisy: false, status: 'done' },
      ],
      editedFiles: ['server/scanner.mjs', 'ui/src/main.js', 'ui/src/styles.css'],
      updatedAt: now - 4000,
      ageSec: 4,
      usage: { ...makeUsageObject(1077689, 24499374, 184825, 'gemini-4-neon-xhigh', 'gemini'), subagentCount: 4, subagentTokens: 6820000, mainTokens: 18941888 },
      mainTokens: 18941888,
      subagents: [
        { id: 'demo-sa1', name: 'Browser Visual QA Subagent', role: 'browser', state: 'running', tokens: 3420000, costUsd: 0.94, costCny: 6.82, model: 'gemini-4-flash', ageSec: 12 },
        { id: 'demo-sa2', name: 'Anime Sprite Artist #1', role: 'image-generator', state: 'done', tokens: 1850000, costUsd: 0.51, costCny: 3.70, model: 'gemini-4-flash', ageSec: 180 },
        { id: 'demo-sa3', name: 'Codebase Architecture Researcher', role: 'research', state: 'done', tokens: 1550000, costUsd: 0.42, costCny: 3.05, model: 'gemini-4-flash', ageSec: 420 },
      ],
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gemini-2',
      rawId: 'demo-g2',
      platform: 'Antigravity App',
      persona: 'gemini',
      model: 'gemini-4-neon-xhigh',
      title: 'Zero-Overlap Nav-Mesh & Doorway Pathing Audit',
      project: 'nav-physics',
      cwd: '/workspace/nav-physics',
      state: 'working',
      tps: 42,
      lastTps: 42,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '阅读 physics.js 核验咖啡吧右侧双人避让通道',
      missionSteps: [],
      lastTool: 'read_file',
      lastActivity: '阅读 physics.js',
      lastError: '',
      lastAssistantSnippet: '静态导航图 0 条穿墙边，72 段往返物理仿真 100% 通过。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 9000).toISOString(), kind: 'tool', name: 'read_file', summary: '阅读 physics.js', rawDetail: 'src/physics.js', noisy: false, status: 'done' },
      ],
      editedFiles: ['physics.js'],
      updatedAt: now - 9000,
      ageSec: 9,
      usage: makeUsageObject(412000, 9600000, 68500, 'gemini-4-neon-xhigh', 'gemini'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gemini-3',
      rawId: 'demo-g3',
      platform: 'Antigravity App',
      persona: 'gemini',
      model: 'gemini-4-neon-xhigh',
      title: 'PyTorch Vision ResNet-50 Training Monitor',
      project: 'vision-trainer',
      cwd: '/workspace/vision-trainer',
      state: 'waiting_timer',
      tps: 0,
      lastTps: 56,
      isTurbo: false,
      stallReason: '',
      timerInfo: {
        durationSec: 5400,
        startedAtMs: now - 1100 * 1000,
        dueAtMs: now + 4300 * 1000,
        remainingSec: 4300,
        overdueSec: 0,
        progressPct: 20,
        prompt: 'Check ResNet-50 validation accuracy around Epoch 45/60 on GPU cluster',
      },
      currentFocus: '定时等待 GPU 训练至 Ep 45/60（Val Acc 已达 81.4%）',
      missionSteps: [
        { title: '启动训练流水线并开启 TensorBoard 追踪', status: 'done' },
        { title: '定时核查 Ep 25 → Ep 45 收敛曲线', status: 'in_progress' },
        { title: '自动导出最优 Checkpoint 并运行评估', status: 'pending' },
      ],
      lastTool: 'schedule',
      lastActivity: '定时等待中 · 剩余 1小时11分',
      lastError: '',
      lastAssistantSnippet: 'GPU 持续 95% 满载，已设 90 分钟定时闹钟到点巡检。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 1100000).toISOString(), kind: 'tool', name: 'schedule', summary: '设定 1小时30分 闹钟：核查 Ep 45 验证精度', rawDetail: 'DurationSeconds=5400', noisy: false, status: 'done' },
      ],
      editedFiles: ['train.py', 'eval_metrics.py'],
      updatedAt: now - 1100000,
      ageSec: 1100,
      usage: makeUsageObject(520400, 14800000, 92300, 'gemini-4-neon-xhigh', 'gemini'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gemini-4',
      rawId: 'demo-g4',
      platform: 'Antigravity App',
      persona: 'gemini',
      model: 'gemini-4-hydrogen-tiered-high',
      title: 'Nightly Benchmark Suite (Overdue Timer Alert)',
      project: 'benchmark-ci',
      cwd: '/workspace/benchmark-ci',
      state: 'timer_stuck',
      tps: 0,
      lastTps: 34,
      isTurbo: false,
      stallReason: '定时闹钟已逾期 14分20秒 未唤醒（疑似后台任务卡死，可一键新窗接力）',
      timerInfo: {
        durationSec: 5400,
        startedAtMs: now - 6260 * 1000,
        dueAtMs: now - 860 * 1000,
        remainingSec: 0,
        overdueSec: 860,
        progressPct: 100,
        prompt: 'Check nightly benchmark regression report after 1h 30m timer',
      },
      currentFocus: '等待 90 分钟闹钟唤醒核查回归指标',
      missionSteps: [],
      lastTool: 'schedule',
      lastActivity: '定时闹钟已逾期未唤醒',
      lastError: '',
      lastAssistantSnippet: '已设 90 分钟定时闹钟，到点后核查性能回归报告。',
      handoffPrompt: '请立刻接力核查夜间基准测试最新回归报告。',
      recentSteps: [
        { ts: new Date(now - 6260000).toISOString(), kind: 'tool', name: 'schedule', summary: '设定 1小时30分 闹钟：核查基准测试报告', rawDetail: 'DurationSeconds=5400', noisy: false, status: 'running' },
      ],
      editedFiles: ['run_benchmark.py'],
      updatedAt: now - 6260000,
      ageSec: 6260,
      usage: makeUsageObject(185000, 3200000, 41200, 'gemini-4-hydrogen-tiered-high', 'gemini'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gemini-5',
      rawId: 'demo-g5',
      platform: 'Antigravity App',
      persona: 'gemini',
      model: 'gemini-4-neon-xhigh',
      title: 'Cross-Agent MCP Protocol & SQLite Review',
      project: 'anime-agents',
      cwd: '/workspace/anime-agents',
      state: 'working',
      tps: 64,
      lastTps: 64,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '与 Codex 白龙娘在中庭圆桌联合评审多进程探测协议',
      missionSteps: [],
      lastTool: 'send_message',
      lastActivity: '圆桌联合架构评审中',
      lastError: '',
      lastAssistantSnippet: '已对齐 Antigravity 与 Codex 只读 SQLite 扫描接口。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['server/mcp-server.mjs'],
      updatedAt: now - 6000,
      ageSec: 6,
      usage: makeUsageObject(310000, 6400000, 52000, 'gemini-4-neon-xhigh', 'gemini'),
      processOnline: true,
      externalInvokes: ['gpt'],
    },
    {
      id: 'demo:gemini-6',
      rawId: 'demo-g6',
      platform: 'Antigravity CLI',
      persona: 'gemini',
      model: 'gemini-4-hydrogen-tiered-high',
      title: 'Documentation & Bilingual Release Notes',
      project: 'docs-site',
      cwd: '/workspace/docs-site',
      state: 'slacking',
      tps: 0,
      lastTps: 48,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '中英双语文档已就绪，街机厅摸鱼回血中',
      missionSteps: [],
      lastTool: 'write_file',
      lastActivity: '街机厅打通关中',
      lastError: '',
      lastAssistantSnippet: 'README.md 与 CHANGELOG.md 已全部校对完成。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['README.md'],
      updatedAt: now - 1600000,
      ageSec: 1600,
      usage: makeUsageObject(95000, 1450000, 18400, 'gemini-4-hydrogen-tiered-high', 'gemini'),
      processOnline: true,
      externalInvokes: [],
    },

    // ── DeepSeek Wing (4 lively workers: Turbo Terminal + Whale Stand, Coding, Rice Timer, Cafe Done!)
    {
      id: 'demo:ds-1',
      rawId: 'demo-ds1',
      platform: 'DeepSeek CLI / DSH',
      persona: 'deepseek',
      model: 'deepseek-r1',
      title: 'High-Throughput ETL & Vector Index Builder',
      project: 'vector-etl',
      cwd: '/workspace/vector-etl',
      state: 'working',
      tps: 96,
      lastTps: 96,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '并行压测百万级文档向量分片索引（¥1 超高性价比算力！）',
      missionSteps: [],
      lastTool: 'run_command',
      lastActivity: '执行索引构建压测',
      lastError: '',
      lastAssistantSnippet: '吞吐率已达 42K docs/s，内存占用降低 38%。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 6000).toISOString(), kind: 'tool', name: 'run_command', summary: 'pytest -q tests/test_etl.py', rawDetail: 'pytest -q tests/test_etl.py', noisy: false, status: 'done' },
      ],
      editedFiles: ['indexer.py'],
      updatedAt: now - 6000,
      ageSec: 6,
      usage: { ...makeUsageObject(640000, 8900000, 162000, 'deepseek-r1', 'deepseek'), subagentCount: 2, subagentTokens: 2150000, mainTokens: 7552000 },
      mainTokens: 7552000,
      subagents: [
        { id: 'demo-ds-sa1', name: 'DeepSeek R1 Worker', role: 'deepseek', state: 'running', tokens: 2150000, costUsd: 0.14, costCny: 1.02, model: 'deepseek-r1', ageSec: 8 },
      ],
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:ds-2',
      rawId: 'demo-ds2',
      platform: 'OpenCode',
      persona: 'deepseek',
      model: 'deepseek-v3',
      title: 'Batch Data Cleaner & Unit Test Optimizer',
      project: 'data-pipeline',
      cwd: '/workspace/data-pipeline',
      state: 'working',
      tps: 38,
      lastTps: 38,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '重构数据清洗并发队列与异常重试逻辑',
      missionSteps: [],
      lastTool: 'edit_file',
      lastActivity: '修改 cleaner.py',
      lastError: '',
      lastAssistantSnippet: '已将批处理吞吐提升 2.4 倍，正在补齐边界单测。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['cleaner.py'],
      updatedAt: now - 14000,
      ageSec: 14,
      usage: makeUsageObject(280000, 3600000, 54000, 'deepseek-v3', 'deepseek'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:ds-3',
      rawId: 'demo-ds3',
      platform: 'DeepSeek CLI / DSH',
      persona: 'deepseek',
      model: 'deepseek-v3',
      title: 'Distributed Cache Warmup Cron Monitor',
      project: 'cache-warmer',
      cwd: '/workspace/cache-warmer',
      state: 'waiting_timer',
      tps: 0,
      lastTps: 44,
      isTurbo: false,
      stallReason: '',
      timerInfo: {
        durationSec: 1800,
        startedAtMs: now - 480 * 1000,
        dueAtMs: now + 1320 * 1000,
        remainingSec: 1320,
        overdueSec: 0,
        progressPct: 27,
        prompt: 'Verify Redis cache hit rate > 96% after warmup',
      },
      currentFocus: '定时等预热完成核查缓存命中率',
      missionSteps: [],
      lastTool: 'schedule',
      lastActivity: '定时等待中 · 剩余 22分',
      lastError: '',
      lastAssistantSnippet: '预热任务运行平稳，干两口白米饭等闹钟！',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['warmer.py'],
      updatedAt: now - 480000,
      ageSec: 480,
      usage: makeUsageObject(140000, 1650000, 26000, 'deepseek-v3', 'deepseek'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:ds-4',
      rawId: 'demo-ds4',
      platform: 'DeepSeek CLI / DSH',
      persona: 'deepseek',
      model: 'deepseek-v3',
      title: 'SQL Query Plan Compression Audit',
      project: 'sql-tuning',
      cwd: '/workspace/sql-tuning',
      state: 'done',
      tps: 0,
      lastTps: 52,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '慢查询全部优化至 8ms 以内，去咖啡吧喝珍珠奶茶',
      missionSteps: [],
      lastTool: 'run_command',
      lastActivity: '本轮优化已完成',
      lastError: '',
      lastAssistantSnippet: '总计耗费约 ¥0.03，全部基准查询提速 6×。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['queries.sql'],
      updatedAt: now - 320000,
      ageSec: 320,
      usage: makeUsageObject(110000, 950000, 19000, 'deepseek-v3', 'deepseek'),
      processOnline: true,
      externalInvokes: [],
    },

    // ── Claude Wing (4 lively workers: Turbo Auth + Research Stand, Permission Approval Beacon, Reading SQL, Atrium Done!)
    {
      id: 'demo:claude-1',
      rawId: 'demo-cl1',
      platform: 'Claude Code',
      persona: 'claude',
      model: 'claude-sonnet-4',
      title: 'OAuth2 & JWT Refresh Token Rotation Refactor',
      project: 'web-backend',
      cwd: '/workspace/web-backend',
      state: 'working',
      tps: 74,
      lastTps: 74,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '重构 JWT Refresh Token 轮换与防重放审计逻辑',
      missionSteps: [],
      lastTool: 'edit_file',
      lastActivity: '修改 auth.ts',
      lastError: '',
      lastAssistantSnippet: '正在补全边界条件单测与严格类型校验。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 10000).toISOString(), kind: 'tool', name: 'edit_file', summary: '修改 auth.ts', rawDetail: 'src/auth/auth.ts', noisy: false, status: 'done' },
      ],
      editedFiles: ['src/auth/auth.ts'],
      updatedAt: now - 10000,
      ageSec: 10,
      usage: { ...makeUsageObject(342000, 5260000, 72800, 'claude-sonnet-4', 'claude'), subagentCount: 2, subagentTokens: 1880000, mainTokens: 3794800 },
      mainTokens: 3794800,
      subagents: [
        { id: 'demo-cl-sa1', name: 'Security Research Subagent', role: 'research', state: 'running', tokens: 1880000, costUsd: 0.62, costCny: 4.50, model: 'claude-sonnet-4', ageSec: 9 },
      ],
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:claude-2',
      rawId: 'demo-cl2',
      platform: 'Claude Code',
      persona: 'claude',
      model: 'claude-opus-4',
      title: 'Production Migration Dry-Run (Approval Needed)',
      project: 'db-migrations',
      cwd: '/workspace/db-migrations',
      state: 'waiting_input',
      tps: 0,
      lastTps: 26,
      isTurbo: false,
      stallReason: '等待你点击同意执行数据库迁移 Dry-Run 命令',
      timerInfo: null,
      currentFocus: '请求执行迁移脚本前的人工权限确认',
      missionSteps: [],
      lastTool: 'ask_question',
      lastActivity: '等你点同意！',
      lastError: '',
      lastAssistantSnippet: '已生成零停机表结构迁移方案，等待确认后执行 Dry-Run。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['0042_indexes.sql'],
      updatedAt: now - 38000,
      ageSec: 38,
      usage: makeUsageObject(195000, 2140000, 31200, 'claude-opus-4', 'claude'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:claude-3',
      rawId: 'demo-cl3',
      platform: 'Claude Code',
      persona: 'claude',
      model: 'claude-sonnet-4',
      title: 'GraphQL Schema Federation Review',
      project: 'api-gateway',
      cwd: '/workspace/api-gateway',
      state: 'working',
      tps: 29,
      lastTps: 29,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '阅读 schema.sql 检查外键约束与查询复杂度',
      missionSteps: [],
      lastTool: 'read_file',
      lastActivity: '阅读 schema.sql',
      lastError: '',
      lastAssistantSnippet: '正在逐行核对联合查询的 N+1 风险。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['schema.sql'],
      updatedAt: now - 16000,
      ageSec: 16,
      usage: makeUsageObject(128000, 1480000, 21500, 'claude-sonnet-4', 'claude'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:claude-4',
      rawId: 'demo-cl4',
      platform: 'Claude Code',
      persona: 'claude',
      model: 'claude-haiku-4',
      title: 'OpenAPI Spec & Changelog Audit',
      project: 'api-docs',
      cwd: '/workspace/api-docs',
      state: 'done',
      tps: 0,
      lastTps: 62,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '接口规范核对完毕，去白板前歇口气',
      missionSteps: [],
      lastTool: 'read_file',
      lastActivity: '核对完成待验收',
      lastError: '',
      lastAssistantSnippet: '所有 48 个 REST 端点均已通过 OpenAPI 3.1 校验。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['openapi.yaml'],
      updatedAt: now - 410000,
      ageSec: 410,
      usage: makeUsageObject(72000, 840000, 14100, 'claude-haiku-4', 'claude'),
      processOnline: true,
      externalInvokes: [],
    },

    // ── Codex / GPT Wing (4 lively workers: Round-Table Collab, Turbo Terminal + Dragon Stand, Thinking TPS, Cafe Done!)
    {
      id: 'demo:gpt-1',
      rawId: 'demo-c1',
      platform: 'Codex Desktop',
      persona: 'gpt',
      model: 'gpt-5-codex',
      title: 'Multi-Process Radar & Read-Only SQLite Audit',
      project: 'anime-agents',
      cwd: '/workspace/anime-agents',
      state: 'working',
      tps: 61,
      lastTps: 61,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '与反重力娘在圆桌核对 Codex state_5.sqlite 只读解析',
      missionSteps: [],
      lastTool: 'read_file',
      lastActivity: '正在与反重力娘核对并发架构',
      lastError: '',
      lastAssistantSnippet: '确认 node:sqlite readOnly 模式安全无锁冲突。',
      handoffPrompt: '',
      recentSteps: [
        { ts: new Date(now - 8000).toISOString(), kind: 'tool', name: 'read_file', summary: '阅读 scanner.mjs', rawDetail: 'server/scanner.mjs', noisy: false, status: 'done' },
      ],
      editedFiles: ['server/scanner.mjs'],
      updatedAt: now - 8000,
      ageSec: 8,
      usage: makeUsageObject(245000, 3890000, 48400, 'gpt-5-codex', 'gpt'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gpt-2',
      rawId: 'demo-c2',
      platform: 'Codex CLI',
      persona: 'gpt',
      model: 'gpt-5-codex',
      title: 'Rust WebAssembly Worker Parallel Build',
      project: 'wasm-engine',
      cwd: '/workspace/wasm-engine',
      state: 'working',
      tps: 68,
      lastTps: 68,
      isTurbo: true,
      stallReason: '',
      timerInfo: null,
      currentFocus: '编译 WASM 模块并运行并发基准回归',
      missionSteps: [],
      lastTool: 'run_command',
      lastActivity: 'cargo test --release',
      lastError: '',
      lastAssistantSnippet: 'SIMD 加速已生效，60fps 帧耗时降至 0.4ms。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['lib.rs'],
      updatedAt: now - 7000,
      ageSec: 7,
      usage: { ...makeUsageObject(318000, 4620000, 62100, 'gpt-5-codex', 'gpt'), subagentCount: 2, subagentTokens: 1640000, mainTokens: 3360100 },
      mainTokens: 3360100,
      subagents: [
        { id: 'demo-gpt-sa1', name: 'Codex Sub-Worker', role: 'codex', state: 'running', tokens: 1640000, costUsd: 0.48, costCny: 3.48, model: 'gpt-5-codex', ageSec: 11 },
      ],
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gpt-3',
      rawId: 'demo-c3',
      platform: 'Codex Desktop',
      persona: 'gpt',
      model: 'gpt-5-codex',
      title: 'Distributed Lock Deadlock Proof & Trace',
      project: 'lock-verifier',
      cwd: '/workspace/lock-verifier',
      state: 'thinking',
      tps: 34,
      lastTps: 34,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '白龙娘深度推理并发状态机不变量',
      missionSteps: [],
      lastTool: 'reasoning',
      lastActivity: '深度思考并发不变量',
      lastError: '',
      lastAssistantSnippet: '已完成 4 个边界死锁路径的模型检验。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: ['lock.ts'],
      updatedAt: now - 15000,
      ageSec: 15,
      usage: makeUsageObject(164000, 2150000, 31000, 'gpt-5-codex', 'gpt'),
      processOnline: true,
      externalInvokes: [],
    },
    {
      id: 'demo:gpt-4',
      rawId: 'demo-c4',
      platform: 'Codex Desktop',
      persona: 'gpt',
      model: 'gpt-5-codex',
      title: 'Batch Media Transcoding & Checksum Pipeline',
      project: 'media-pipeline',
      cwd: '/workspace/media-pipeline',
      state: 'done',
      tps: 0,
      lastTps: 59,
      isTurbo: false,
      stallReason: '',
      timerInfo: null,
      currentFocus: '全部媒体文件已无损转码并完成校验',
      missionSteps: [],
      lastTool: 'shell',
      lastActivity: '本轮 Codex 任务已完成',
      lastError: '',
      lastAssistantSnippet: '所有音视频素材已完成批量转码并通过 SHA-256 校验。',
      handoffPrompt: '',
      recentSteps: [],
      editedFiles: [],
      updatedAt: now - 240000,
      ageSec: 240,
      usage: makeUsageObject(96000, 620000, 14200, 'gpt-5-codex', 'gpt'),
      processOnline: true,
      externalInvokes: [],
    },
  ];

  for (const ds of demoSessions) {
    if (!ds.conciseSummary) ds.conciseSummary = buildConciseSummary(ds);
    if (!ds.toolAction) ds.toolAction = classifyToolAction(ds.lastTool, ds.editedFiles?.[0] || '', ds.state, '');
    if (!ds.workStartedAt) {
      const dur = ds.state === 'working' || ds.state === 'thinking' ? (ds.isTurbo ? 23 * 60 : 12 * 60) : 8 * 60;
      ds.workStartedAt = now - dur * 1000;
      ds.workDurationSec = dur;
    }
  }
  const collaborations = [
    {
      id: 'gemini::gpt',
      fromPersona: 'gemini',
      toPersona: 'gpt',
      fromSessionId: 'demo:gemini-5',
      toSessionId: 'demo:gpt-1',
      project: 'anime-agents',
      reason: 'Gemini 组与 Codex 组正在玻璃会议桌联合评审架构',
    },
  ];

  return assembleSquadSnapshot({
    sessions: demoSessions,
    collaborations,
    personas,
    liveByPersona: { gemini: [1, 2], gpt: [1, 2], claude: [1, 2], deepseek: [1, 2] },
    memberNames,
    demoMode: true,
    now,
  });
}

export function scanOfficeState(store) {
  const now = Date.now();
  const cfg = store.getConfig();
  const personas = store.getMergedPersonas();

  if (cfg.demoMode) {
    return buildDemoSnapshot(personas, cfg.memberNames || {}, now);
  }

  const acked = store.getAcked();
  const { procs, liveByPersona } = scanAiProcesses();
  const hookMap = loadHookEventsByConversation(store.eventsPath);

  const agySessions = scanAntigravitySessions(hookMap, cfg, now);
  const codexSessions = scanCodexSessions(cfg, now, liveByPersona.gpt);
  const claudeSessions = scanClaudeSessions(cfg, now, liveByPersona.claude);
  const dsSessions = scanDeepSeekSessions(cfg, now, liveByPersona.deepseek);

  const allSessions = [...agySessions, ...codexSessions, ...claudeSessions, ...dsSessions];

  for (const s of allSessions) {
    const ackTs = acked[s.id];
    if (ackTs && ackTs >= s.updatedAt && s.state === 'done') {
      s.state = 'slacking';
      s.acked = true;
    }
  }

  allSessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  const collaborations = detectCollaborations(allSessions, procs);

  return assembleSquadSnapshot({
    sessions: allSessions,
    collaborations,
    personas,
    liveByPersona,
    memberNames: cfg.memberNames || {},
    demoMode: false,
    now,
  });
}
