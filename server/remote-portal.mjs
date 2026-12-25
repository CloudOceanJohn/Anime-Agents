/**
 * Zero-dependency Mobile Remote Portal for AGY 二次元 Office v5.0:
 * - Starts a lightweight HTTP server on 0.0.0.0:18920 (LAN Wi-Fi + ZeroTier ready!)
 * - Optional 1-click Cloudflare Quick Tunnel (`cloudflared tunnel --url ...`) for 4G/5G public HTTPS!
 * - Generates an offline, CSP-safe pure-JS inline SVG QR code (no external CDN!)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { scanOfficeState } from './scanner.mjs';
import { generatePersonaReport, chatWithAgent } from './reporter.mjs';

let httpServer = null;
let boundPort = 0;
let accessToken = crypto.randomBytes(5).toString('hex');
let v2DirectMode = false;
let tunnelProc = null;
let tunnelUrl = '';
let tunnelError = '';
let lastStore = null;
let lastHtmlPath = '';

function findCloudflared() {
  const candidates = [
    path.join(os.homedir(), '.local', 'bin', 'cloudflared'),
    '/opt/homebrew/bin/cloudflared',
    '/usr/local/bin/cloudflared',
    'cloudflared',
  ];
  for (const c of candidates) {
    if (c === 'cloudflared') return c;
    try {
      fs.accessSync(c, fs.constants.X_OK);
      return c;
    } catch {}
  }
  return null;
}

function listLocalIps() {
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const [name, list] of Object.entries(ifaces)) {
    for (const info of list || []) {
      if (info.family !== 'IPv4' || info.internal) continue;
      const addr = info.address;
      if (addr.startsWith('169.254.')) continue;
      let kind = '局域网';
      if (name.startsWith('zt')) kind = 'ZeroTier 异地内网';
      else if (addr.startsWith('100.')) kind = 'Tailscale 内网';
      else if (name === 'en0' || name === 'en1') kind = '同 Wi-Fi 局域网';
      ips.push({ iface: name, ip: addr, kind });
    }
  }
  return ips;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 2 * 1024 * 1024) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function isAuthorized(req, url) {
  const qk = url.searchParams.get('k');
  if (qk === accessToken) return true;
  const ck = String(req.headers.cookie || '');
  if (ck.includes(`agy_office_k=${accessToken}`)) return true;
  const host = String(req.headers.host || '');
  if (host.startsWith('127.0.0.1') || host.startsWith('localhost')) return true;
  return false;
}

async function listenOnAvailablePort(server, startPort = 18920) {
  for (let p = startPort; p < startPort + 15; p++) {
    try {
      await new Promise((resolve, reject) => {
        const onErr = (e) => { server.off('listening', onOk); reject(e); };
        const onOk = () => { server.off('error', onErr); resolve(); };
        server.once('error', onErr);
        server.once('listening', onOk);
        server.listen(p, '0.0.0.0');
      });
      return p;
    } catch {}
  }
  throw new Error('无法找到可用端口 (18920-18934)');
}

export async function startRemotePortal({ store, appHtmlPath, enableTunnel = false, proxyPort = 0, token = '' }) {
  lastStore = store;
  lastHtmlPath = appHtmlPath;

  if (proxyPort && token) {
    v2DirectMode = true;
    boundPort = proxyPort;
    accessToken = token;
    if (enableTunnel && !tunnelProc) {
      tunnelError = '';
      const bin = findCloudflared();
      if (!bin) {
        tunnelError = '本机未检测到 cloudflared（可直接使用下方 Wi-Fi / Tailscale 地址）';
      } else {
        await startCloudflaredTunnel(bin, boundPort);
      }
    }
    return getRemoteStatus();
  }

  if (!httpServer) {
    const server = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url || '/', `http://127.0.0.1:${boundPort || 18920}`);
        if (!isAuthorized(req, url)) {
          res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h3 style="font-family:sans-serif;padding:24px;">🔒 请通过 AGY 二次元 Office 生成的带访问码二维码链接打开</h3>');
          return;
        }
        if (req.method === 'GET' && url.pathname === '/') {
          res.writeHead(200, {
            'Content-Type': 'text/html; charset=utf-8',
            'Set-Cookie': `agy_office_k=${accessToken}; Path=/; HttpOnly; SameSite=Lax`,
          });
          res.end(fs.readFileSync(lastHtmlPath, 'utf8'));
          return;
        }
        if (req.method === 'GET' && url.pathname === '/api/state') {
          sendJson(res, 200, {
            snapshot: scanOfficeState(lastStore),
            config: lastStore.getPublicConfig(),
            customAvatars: lastStore.getCustomAvatarsDataUrls(),
          });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/chat') {
          const body = await readBody(req);
          const chat = await chatWithAgent({
            store: lastStore,
            snapshot: scanOfficeState(lastStore),
            personaId: body.personaId,
            sessionId: body.sessionId || '',
            message: body.message || '',
            history: body.history || [],
          });
          sendJson(res, 200, { chat });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/report') {
          const body = await readBody(req);
          const report = await generatePersonaReport({
            store: lastStore,
            snapshot: scanOfficeState(lastStore),
            personaId: body.personaId,
            sessionId: body.sessionId || '',
            forceRefresh: Boolean(body.forceRefresh),
          });
          sendJson(res, 200, { report });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/config') {
          const config = lastStore.saveConfig(await readBody(req));
          sendJson(res, 200, { config, snapshot: scanOfficeState(lastStore) });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/ack') {
          const body = await readBody(req);
          if (body.sessionId) lastStore.ackSession(body.sessionId);
          sendJson(res, 200, { snapshot: scanOfficeState(lastStore) });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/transcript') {
          const body = await readBody(req);
          const snap = scanOfficeState(lastStore);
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
        if (req.method === 'POST' && url.pathname === '/api/unstick') {
          const body = await readBody(req);
          const snap = scanOfficeState(lastStore);
          const s = snap.sessions.find((x) => x.id === body.sessionId);
          sendJson(res, 200, { unstick: { launched: false, method: 'clipboard', handoffPrompt: s?.handoffPrompt || '' } });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/api/remote') {
          const body = await readBody(req);
          const act = body.action || 'status';
          const remote = act === 'tunnel'
            ? await startRemotePortal({ store: lastStore, appHtmlPath: lastHtmlPath, enableTunnel: true })
            : getRemoteStatus();
          sendJson(res, 200, { remote });
          return;
        }
        res.writeHead(404);
        res.end('Not Found');
      } catch (err) {
        sendJson(res, 500, { error: String(err?.message || err) });
      }
    });
    boundPort = await listenOnAvailablePort(server, 18920);
    httpServer = server;
  }

  if (enableTunnel && !tunnelProc) {
    tunnelError = '';
    const bin = findCloudflared();
    if (!bin) {
      tunnelError = '本机未检测到 cloudflared（可直接使用下方 Wi-Fi 或 ZeroTier 地址）';
    } else {
      await startCloudflaredTunnel(bin, boundPort);
    }
  }

  return getRemoteStatus();
}

function startCloudflaredTunnel(bin, port) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => { if (!settled) { settled = true; resolve(); } };
    const proc = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    tunnelProc = proc;
    const onText = (chunk) => {
      const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i.exec(chunk.toString('utf8'));
      if (m) {
        tunnelUrl = m[0];
        finish();
      }
    };
    proc.stdout.on('data', onText);
    proc.stderr.on('data', onText);
    proc.on('exit', () => {
      if (tunnelProc === proc) {
        tunnelProc = null;
        tunnelUrl = '';
      }
      finish();
    });
    setTimeout(() => {
      if (!tunnelUrl) tunnelError = 'Cloudflare 隧道连接较慢，请稍后再点一次刷新或使用 ZeroTier/Wi-Fi 地址';
      finish();
    }, 9000);
  });
}

export function stopRemotePortal() {
  if (tunnelProc) {
    try { tunnelProc.kill(); } catch {}
    tunnelProc = null;
  }
  tunnelUrl = '';
  tunnelError = '';
  if (httpServer) {
    try { httpServer.close(); } catch {}
    httpServer = null;
  }
  v2DirectMode = false;
  boundPort = 0;
  return getRemoteStatus();
}

process.on('exit', () => {
  if (tunnelProc) { try { tunnelProc.kill(); } catch {} }
});

export function getRemoteStatus() {
  const running = Boolean((httpServer || v2DirectMode) && boundPort);
  const ips = listLocalIps();
  const param = v2DirectMode ? `token=${accessToken}` : `k=${accessToken}`;
  const urls = running
    ? ips.map((x) => ({
        kind: x.kind,
        url: `http://${x.ip}:${boundPort}/?${param}`,
      }))
    : [];
  const publicUrl = running && tunnelUrl ? `${tunnelUrl}/?${param}` : '';
  const primaryUrl = publicUrl || urls[0]?.url || '';
  return {
    running,
    port: boundPort,
    hasCloudflared: Boolean(findCloudflared()),
    tunnelRunning: Boolean(tunnelProc && tunnelUrl),
    publicUrl,
    tunnelError,
    urls,
    primaryUrl,
    qrSvg: primaryUrl ? generateQrSvg(primaryUrl) : '',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Compact Pure-JS QR Code Generator (Byte Mode, ECC Level L, Versions 1..8)
// 100% Offline, Zero Dependencies, CSP-Safe Inline SVG!
// ─────────────────────────────────────────────────────────────────────────────

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) { return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]; }

function rsGenPoly(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, ecLen) {
  const gen = rsGenPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (const b of data) {
    const factor = b ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return Array.from(rem);
}

// Version specs (ECC Level L): [version, size, totalDataBytes, ecBytesPerBlock, numBlocks, alignPositions]
const QR_VERSIONS = [
  [1, 21, 19, 7, 1, []],
  [2, 25, 34, 10, 1, [6, 18]],
  [3, 29, 55, 15, 1, [6, 22]],
  [4, 33, 80, 20, 1, [6, 26]],
  [5, 37, 108, 26, 1, [6, 30]],
  [6, 41, 136, 18, 2, [6, 34]],
  [7, 45, 156, 20, 2, [6, 22, 38]],
  [8, 49, 194, 24, 2, [6, 24, 42]],
];

function generateQrSvg(text) {
  const bytes = Array.from(Buffer.from(String(text), 'utf8'));
  const spec = QR_VERSIONS.find((v) => v[2] >= bytes.length + 3);
  if (!spec) return '';
  const [ver, size, dataCap, ecPerBlk, numBlocks, aligns] = spec;

  // Encode byte mode stream
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, dataCap * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords.push(b);
  }
  let padIdx = 0;
  while (codewords.length < dataCap) codewords.push(padIdx++ % 2 === 0 ? 0xec : 0x11);

  // Split blocks & compute RS ECC
  const blkLen = Math.floor(dataCap / numBlocks);
  const dataBlocks = [], ecBlocks = [];
  for (let b = 0; b < numBlocks; b++) {
    const slice = codewords.slice(b * blkLen, (b + 1) * blkLen);
    dataBlocks.push(slice);
    ecBlocks.push(rsRemainder(slice, ecPerBlk));
  }
  const finalBytes = [];
  for (let i = 0; i < blkLen; i++) for (let b = 0; b < numBlocks; b++) finalBytes.push(dataBlocks[b][i]);
  for (let i = 0; i < ecPerBlk; i++) for (let b = 0; b < numBlocks; b++) finalBytes.push(ecBlocks[b][i]);

  const grid = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
  const setMod = (r, c, v, fn = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = v ? 1 : 0;
    if (fn) isFunc[r][c] = 1;
  };

  // Finder patterns + separators
  for (const [fr, fc] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = fr + dr, c = fc + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const on =
          (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
          (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
        setMod(r, c, on, true);
      }
    }
  }
  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setMod(6, i, i % 2 === 0, true);
    setMod(i, 6, i % 2 === 0, true);
  }
  // Alignment patterns
  for (const ar of aligns) {
    for (const ac of aligns) {
      if ((ar < 9 && ac < 9) || (ar < 9 && ac > size - 9) || (ar > size - 9 && ac < 9)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setMod(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
        }
      }
    }
  }
  // Reserve format info + dark module
  for (let i = 0; i < 9; i++) {
    if (i !== 6) { setMod(8, i, 0, true); setMod(i, 8, 0, true); }
  }
  for (let i = 0; i < 8; i++) {
    setMod(8, size - 1 - i, 0, true);
    setMod(size - 1 - i, 8, 0, true);
  }
  setMod(size - 8, 8, 1, true);
  if (ver >= 7) {
    // Version info bits for v7 (0x07C94) / v8 (0x085BC)
    const vBits = ver === 7 ? 0x07c94 : 0x085bc;
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const a = Math.floor(i / 3), b = size - 11 + (i % 3);
      setMod(a, b, bit, true);
      setMod(b, a, bit, true);
    }
  }

  // Place data bits in zig-zag with Mask 0 ((r + c) % 2 === 0)
  const stream = [];
  for (const b of finalBytes) for (let i = 7; i >= 0; i--) stream.push((b >> i) & 1);
  let sIdx = 0;
  let up = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = up ? size - 1 - step : step;
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        if (isFunc[r][c]) continue;
        const bit = sIdx < stream.length ? stream[sIdx++] : 0;
        grid[r][c] = bit ^ ((r + c) % 2 === 0 ? 1 : 0);
      }
    }
    up = !up;
  }

  // Format bits for ECC L (01) + Mask 0 (000) -> 0b111011111000100 (0x77C4)
  const fmt = 0x77c4;
  for (let i = 0; i < 6; i++) setMod(8, i, (fmt >> (14 - i)) & 1, true);
  setMod(8, 7, (fmt >> 8) & 1, true);
  setMod(8, 8, (fmt >> 7) & 1, true);
  setMod(7, 8, (fmt >> 6) & 1, true);
  for (let i = 0; i < 6; i++) setMod(5 - i, 8, (fmt >> (5 - i)) & 1, true);
  for (let i = 0; i < 8; i++) setMod(size - 1 - i, 8, (fmt >> (14 - i)) & 1, true);
  for (let i = 0; i < 7; i++) setMod(8, size - 7 + i, (fmt >> (6 - i)) & 1, true);

  const q = 3;
  const dim = size + q * 2;
  let paths = '';
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === 1) paths += `M${c + q},${r + q}h1v1h-1z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" shape-rendering="crispEdges"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${paths}" fill="#0f172a"/></svg>`;
}
