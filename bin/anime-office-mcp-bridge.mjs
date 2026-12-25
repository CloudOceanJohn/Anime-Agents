#!/usr/bin/env node
/**
 * Per-Agent Stdio-to-HTTP MCP Bridge for Antigravity CLI (`agy`), Claude Code, and Codex.
 *
 * Auth resolution priority:
 *  1. Direct per-agent env vars (`ANIME_AGENTS_MCP_TOKEN` + `ANIME_AGENTS_SERVER_URL`),
 *     inherited natively by `agy --no-server`, `claude --mcp-config`, and `codex`.
 *  2. Ancestor PID walk against `~/.anime-agents/mcp-agents/<pid>.json`.
 *  3. Active server registry fallback (`~/.anime-agents/servers/*.json`): if an `agy` shared
 *     daemon spawned this bridge outside the PTY while an Anime Agents server is live, connect
 *     to the live local server using its ephemeral `sharedMcpToken` so `launch_agent` /
 *     `send_message` / `list_agents` ALWAYS work reliably!
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';

const ANIME_HOME = process.env.ANIME_AGENTS_HOME || path.join(os.homedir(), '.anime-agents');
const MCP_AGENTS_DIR = path.join(ANIME_HOME, 'mcp-agents');
const SERVERS_DIR = path.join(ANIME_HOME, 'servers');

function isPidAlive(pid) {
  if (!pid || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function resolveAgentAuth() {
  if (process.env.ANIME_AGENTS_MCP_TOKEN && process.env.ANIME_AGENTS_SERVER_URL) {
    return {
      token: process.env.ANIME_AGENTS_MCP_TOKEN,
      serverUrl: process.env.ANIME_AGENTS_SERVER_URL,
      agentId: process.env.ANIME_AGENTS_AGENT_ID || '',
    };
  }

  // Ancestor PID walk (handles CLIs that sanitize child env vars)
  let pid = process.ppid;
  for (let depth = 0; depth < 8 && pid && pid > 1; depth++) {
    const file = path.join(MCP_AGENTS_DIR, `${pid}.json`);
    if (fs.existsSync(file)) {
      try {
        const info = JSON.parse(fs.readFileSync(file, 'utf8'));
        if (info?.token && info?.serverUrl) return info;
      } catch {}
    }
    try {
      if (process.platform === 'win32') break;
      const out = execFileSync('ps', ['-o', 'ppid=', '-p', String(pid)], { encoding: 'utf8', timeout: 800 }).trim();
      const next = Number(out);
      if (!next || next === pid) break;
      pid = next;
    } catch {
      break;
    }
  }

  // Shared daemon fallback: discover newest running local Anime Agents server
  try {
    if (fs.existsSync(SERVERS_DIR)) {
      const candidates = [];
      for (const f of fs.readdirSync(SERVERS_DIR)) {
        if (!f.endsWith('.json')) continue;
        try {
          const info = JSON.parse(fs.readFileSync(path.join(SERVERS_DIR, f), 'utf8'));
          if (info?.url && info?.sharedMcpToken && isPidAlive(info.pid)) {
            candidates.push(info);
          }
        } catch {}
      }
      candidates.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
      if (candidates[0]) {
        return {
          token: candidates[0].sharedMcpToken,
          serverUrl: candidates[0].url,
          agentId: 'shared-daemon',
        };
      }
    }
  } catch {}

  return null;
}

function forwardRpc(auth, msg) {
  return new Promise((resolve) => {
    const body = JSON.stringify(msg);
    const u = new URL('/mcp', auth.serverUrl);
    const req = http.request(
      {
        hostname: u.hostname,
        port: u.port,
        path: u.pathname,
        method: 'POST',
        timeout: 30000,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          Authorization: `Bearer ${auth.token}`,
        },
      },
      (res) => {
        let chunks = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { chunks += c; });
        res.on('end', () => {
          try {
            resolve(chunks ? JSON.parse(chunks) : null);
          } catch {
            resolve({
              jsonrpc: '2.0',
              id: msg.id ?? null,
              error: { code: -32000, message: `Invalid response from Anime Office server (${res.statusCode})` },
            });
          }
        });
      }
    );
    req.on('error', (err) => {
      resolve({
        jsonrpc: '2.0',
        id: msg.id ?? null,
        error: { code: -32000, message: `Anime Office server unreachable: ${err.message}` },
      });
    });
    req.write(body);
    req.end();
  });
}

function writeOut(obj) {
  if (!obj) return;
  process.stdout.write(JSON.stringify(obj) + '\n');
}

let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk;
  const lines = buf.split('\n');
  buf = lines.pop() || '';
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      continue;
    }
    handleMessage(msg);
  }
});

async function handleMessage(msg) {
  const id = msg?.id ?? null;
  // Resolve dynamically on each call so bridge automatically connects even if Anime Agents server restarts!
  const auth = resolveAgentAuth();
  if (!auth) {
    if (msg.method === 'initialize') {
      writeOut({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'anime-office-mcp', version: '2.0.0' },
        },
      });
      return;
    }
    if (msg.method === 'tools/list') {
      writeOut({ jsonrpc: '2.0', id, result: { tools: [] } });
      return;
    }
    if (id !== null) {
      writeOut({
        jsonrpc: '2.0',
        id,
        error: { code: -32001, message: 'No active AGY-Anime-Agents workstation server is running.' },
      });
    }
    return;
  }

  const resp = await forwardRpc(auth, msg);
  if (resp && id !== null) writeOut(resp);
}
