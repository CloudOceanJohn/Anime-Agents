#!/usr/bin/env node
/**
 * AGY-Anime-Agents v2 — Interactive Anime AI Workstation CLI (`npx agy-anime-agents`)
 * Natively built for Google Antigravity CLI (`agy`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startWorkstationServer } from '../server/index.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_VERSION = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version || '2.0.0'; }
  catch { return '2.0.0'; }
})();

const args = process.argv.slice(2);

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
✦ AGY-Anime-Agents v2 — Interactive Anime AI Workstation for Antigravity CLI (agy)

Usage:
  npx agy-anime-agents [options]

Options:
  --port <num>            Port to listen on (default: 18920, auto-increments if busy)
  --host <addr>           Host to bind (default: 127.0.0.1; use 0.0.0.0 for LAN)
  --allowed-host <name>   Allow an additional Host header (e.g. Tailscale *.ts.net; repeatable)
  --cwd <dir>             Start directory shown in the Launch Drawer (default: current directory)
  --rotate-token          Replace the persisted ~/.anime-agents/standalone-token before starting
  --no-open               Do not auto-open the browser
  --no-terminal           Run in observer mode without spawning local PTY terminals
  -v, --version           Show version
  -h, --help              Show help

Phone / Tailscale Remote Example:
  npx agy-anime-agents --port 18920 --allowed-host my-mac.my-tailnet.ts.net
  tailscale serve --bg 18920
`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  console.log(`agy-anime-agents v${PKG_VERSION}`);
  process.exit(0);
}

function getFlagValue(name, fallback = '') {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name && args[i + 1]) return args[i + 1];
    if (args[i].startsWith(`${name}=`)) return args[i].slice(name.length + 1);
  }
  return fallback;
}

function getRepeatableFlag(name) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === name && args[i + 1]) out.push(args[i + 1]);
    else if (args[i].startsWith(`${name}=`)) out.push(args[i].slice(name.length + 1));
  }
  return out;
}

const explicitPort = getFlagValue('--port', '');
const basePort = Number(explicitPort || 18920);
const host = getFlagValue('--host', '127.0.0.1');
const startDir = getFlagValue('--cwd', process.cwd());
const allowedHosts = getRepeatableFlag('--allowed-host');
const shouldOpen = !args.includes('--no-open');
const noTerminal = args.includes('--no-terminal');
const rotateToken = args.includes('--rotate-token');

function openInBrowser(url) {
  if (process.platform === 'darwin') execFile('open', [url], () => {});
  else if (process.platform === 'win32') execFile('cmd', ['/c', 'start', '', url], () => {});
  else execFile('xdg-open', [url], () => {});
}

async function boot() {
  let started = null;
  const maxTries = explicitPort ? 1 : 20;
  for (let p = basePort; p < basePort + maxTries; p++) {
    try {
      started = await startWorkstationServer({
        port: p,
        host,
        allowedHosts,
        startDir,
        noTerminal,
        rotateToken,
      });
      break;
    } catch (err) {
      if (err?.code === 'EADDRINUSE' && !explicitPort) continue;
      throw err;
    }
  }
  if (!started) {
    console.error(`Failed to bind any port starting at ${basePort}`);
    process.exit(1);
  }

  const shutdown = () => {
    started.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  if (rotateToken) {
    console.log('\n[AGY-Anime-Agents] Server token rotated: URLs carrying the old token no longer grant access.');
  }
  const provs = started.runtime.getProvidersInfo();
  const detectedClis = [
    provs.agy?.installed ? `agy (${provs.agy.path})` : null,
    provs.codex?.installed ? `codex (${provs.codex.path})` : null,
    provs.claude?.installed ? `claude (${provs.claude.path})` : null,
  ].filter(Boolean);

  console.log(`\n✦ AGY-Anime-Agents v${PKG_VERSION} Workstation is live!`);
  console.log(`  ➜ Full Control URL : ${started.tokenizedUrl}`);
  console.log(`  ➜ Read-Only View   : ${started.url}`);
  console.log(`  ➜ Start Directory  : ${startDir}`);
  console.log(`  ➜ Detected CLIs    : ${detectedClis.length > 0 ? detectedClis.join(' · ') : 'None found (install agy / codex / claude)'}`);
  console.log(`  ➜ Security Note    : Keep the ?token= URL private (stored in ~/.anime-agents/standalone-token).`);
  console.log(`  ➜ Press Ctrl+C to stop.\n`);

  if (shouldOpen) openInBrowser(started.tokenizedUrl);
}

boot().catch((err) => {
  console.error(err);
  process.exit(1);
});
