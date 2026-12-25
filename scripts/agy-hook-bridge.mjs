#!/usr/bin/env node
/**
 * Ultra-fast Antigravity CLI (`agy`) & App lifecycle hook bridge.
 * Reads hook protojson from stdin, writes to events.jsonl, and pushes immediately
 * to all live AGY-Anime-Agents servers listed in ~/.anime-agents/servers/*.json.
 * Always outputs `{}` and exits 0 (100% fail-open).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const SERVERS_DIR = path.join(os.homedir(), '.anime-agents', 'servers');
const LEGACY_DATA_DIR =
  process.env.PLUGIN_DATA ||
  path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-anime-office');

function isPidAlive(pid) {
  if (!pid || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function postJson(urlStr, secret, body) {
  return new Promise((resolve) => {
    try {
      const u = new URL('/api/internal/hook', urlStr);
      const req = http.request(
        {
          hostname: u.hostname,
          port: u.port,
          path: u.pathname,
          method: 'POST',
          timeout: 350,
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
            'X-Anime-Bridge-Secret': secret || '',
          },
        },
        (res) => {
          res.resume();
          res.on('end', resolve);
        }
      );
      req.on('error', resolve);
      req.on('timeout', () => {
        req.destroy();
        resolve();
      });
      req.write(body);
      req.end();
    } catch {
      resolve();
    }
  });
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => {
  raw += c;
});

process.stdin.on('end', async () => {
  try {
    if (raw.trim()) {
      const payload = JSON.parse(raw);
      const toolCall = payload.toolCall || null;
      let argSummary = '';
      if (toolCall && toolCall.args && typeof toolCall.args === 'object') {
        const a = toolCall.args;
        argSummary = String(
          a.CommandLine || a.Path || a.query || a.Prompt || a.Role || a.Description || a.Target || ''
        ).slice(0, 180);
      }

      const record = {
        ts: Date.now(),
        agentId: process.env.ANIME_AGENTS_AGENT_ID || '',
        event: payload.hookEventName || 'Unknown',
        conversationId: payload.conversationId || '',
        rootConversationId: payload.rootConversationId || '',
        cwd: payload.cwd || (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : '') || '',
        transcriptPath: payload.transcriptPath || '',
        modelName: payload.modelName || '',
        lastUserInput: String(payload.lastUserInput || '').slice(0, 160),
        stepIdx: typeof payload.stepIdx === 'number' ? payload.stepIdx : null,
        toolName: toolCall?.name || '',
        toolId: toolCall?.id || '',
        toolArgs: argSummary,
        error: String(payload.error || '').slice(0, 220),
        terminationReason: payload.terminationReason || '',
        fullyIdle: typeof payload.fullyIdle === 'boolean' ? payload.fullyIdle : null,
        invocationNum: typeof payload.invocationNum === 'number' ? payload.invocationNum : null,
      };

      // 1. Append to local JSONL log for scanner compatibility
      try {
        fs.mkdirSync(LEGACY_DATA_DIR, { recursive: true });
        const logFile = path.join(LEGACY_DATA_DIR, 'events.jsonl');
        try {
          const st = fs.statSync(logFile);
          if (st.size > 2 * 1024 * 1024) {
            const lines = fs.readFileSync(logFile, 'utf8').split('\n');
            fs.writeFileSync(logFile, lines.slice(-1500).join('\n') + '\n', 'utf8');
          }
        } catch {}
        fs.appendFileSync(logFile, JSON.stringify(record) + '\n', 'utf8');
      } catch {}

      // 2. Broadcast immediately to all live Anime Agents v2 servers
      const body = JSON.stringify(record);
      const pushes = [];
      if (process.env.ANIME_AGENTS_SERVER_URL) {
        pushes.push(postJson(process.env.ANIME_AGENTS_SERVER_URL, process.env.ANIME_AGENTS_BRIDGE_SECRET, body));
      } else if (fs.existsSync(SERVERS_DIR)) {
        for (const f of fs.readdirSync(SERVERS_DIR)) {
          if (!f.endsWith('.json')) continue;
          const fp = path.join(SERVERS_DIR, f);
          try {
            const info = JSON.parse(fs.readFileSync(fp, 'utf8'));
            if (!isPidAlive(info.pid)) {
              fs.unlinkSync(fp);
              continue;
            }
            if (info.url) pushes.push(postJson(info.url, info.bridgeSecret, body));
          } catch {}
        }
      }
      if (pushes.length > 0) await Promise.all(pushes);
    }
  } catch {}
  process.stdout.write('{}');
  process.exit(0);
});
