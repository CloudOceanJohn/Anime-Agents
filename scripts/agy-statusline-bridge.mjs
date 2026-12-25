#!/usr/bin/env node
/**
 * Session-scoped Antigravity CLI (`agy`) statusLine bridge for AGY-Anime-Agents v2.
 * Injected per-session via `--settings` (never mutates ~/.gemini/antigravity-cli/settings.json).
 * Reads `agy` statusLine JSON from stdin, forwards telemetry to the local Anime Agents server,
 * and prints a compact 1-line anime status badge to stdout.
 */
import http from 'node:http';

const serverUrl = process.env.ANIME_AGENTS_SERVER_URL || '';
const agentId = process.env.ANIME_AGENTS_AGENT_ID || '';
const agentLabel = process.env.ANIME_AGENTS_AGENT_LABEL || 'Anime Agent';
const secret = process.env.ANIME_AGENTS_BRIDGE_SECRET || '';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});

process.stdin.on('end', () => {
  let payload = null;
  try {
    if (raw.trim()) payload = JSON.parse(raw);
  } catch {}

  const ctxPct = typeof payload?.context_window?.used_percentage === 'number'
    ? Math.round(payload.context_window.used_percentage)
    : null;
  const st = payload?.agent_state || 'idle';
  const badge = `\x1b[38;5;141m✦ Anime Office\x1b[0m · \x1b[1m${agentLabel}\x1b[0m${ctxPct !== null ? ` · ctx ${ctxPct}%` : ''} · ${st}\n`;
  process.stdout.write(badge);

  if (!serverUrl || !agentId || !payload) {
    process.exit(0);
  }

  try {
    const u = new URL('/api/internal/statusline', serverUrl);
    const body = JSON.stringify({ agentId, payload, ts: Date.now() });
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        timeout: 450,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          'X-Anime-Bridge-Secret': secret,
        },
      },
      (res) => {
        res.resume();
        res.on('end', () => process.exit(0));
      }
    );
    req.on('error', () => process.exit(0));
    req.on('timeout', () => {
      req.destroy();
      process.exit(0);
    });
    req.write(body);
    req.end();
  } catch {
    process.exit(0);
  }
});
