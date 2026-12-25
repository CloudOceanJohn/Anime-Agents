#!/usr/bin/env node
/**
 * Ultra-fast zero-dependency Antigravity Lifecycle Hook recorder for AGY Anime Office.
 * Reads protojson payload from stdin, appends a compact telemetry record to
 * $PLUGIN_DATA/events.jsonl, and immediately outputs `{}` (fail-open, <15ms).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

function getDataDir() {
  if (process.env.PLUGIN_DATA) return process.env.PLUGIN_DATA;
  return path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-anime-office');
}

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  raw += chunk;
});
process.stdin.on('end', () => {
  try {
    if (raw.trim()) {
      const payload = JSON.parse(raw);
      const dataDir = getDataDir();
      fs.mkdirSync(dataDir, { recursive: true });
      const logFile = path.join(dataDir, 'events.jsonl');

      // Auto-rotate if log exceeds 2 MB
      try {
        const st = fs.statSync(logFile);
        if (st.size > 2 * 1024 * 1024) {
          const lines = fs.readFileSync(logFile, 'utf8').split('\n');
          fs.writeFileSync(logFile, lines.slice(-1500).join('\n') + '\n', 'utf8');
        }
      } catch {}

      const toolCall = payload.toolCall || null;
      let argSummary = '';
      if (toolCall && toolCall.args && typeof toolCall.args === 'object') {
        const a = toolCall.args;
        argSummary = String(
          a.CommandLine || a.Path || a.query || a.Prompt || a.Role || a.Description || ''
        ).slice(0, 180);
      }

      const record = {
        ts: Date.now(),
        event: payload.hookEventName || 'Unknown',
        conversationId: payload.conversationId || '',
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

      fs.appendFileSync(logFile, JSON.stringify(record) + '\n', 'utf8');
    }
  } catch {
    // Always fail open so hooks never disrupt the agent loop
  }
  process.stdout.write('{}');
});
