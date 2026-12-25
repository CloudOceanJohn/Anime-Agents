#!/usr/bin/env node
/**
 * AGY-Anime-Plugins — Zero-Dependency `npx agy-anime-plugins` CLI Launcher (v1.0.0 Plugin Edition)
 * Starts the local Hooks+SSE live-push office server and opens your default browser.
 */
import { execFile } from 'node:child_process';
import { startStandaloneServer } from '../server/standalone.mjs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(`
AGY-Anime-Plugins — Multi-AI Anime Big Tech HQ Plugin & Dashboard (Antigravity / Codex / Claude Code / DeepSeek)

Usage:
  npx agy-anime-plugins [options]

Options:
  --port=<num>   Port to listen on (default: 18920, auto-increments if busy)
  --host=<addr>  Host to bind (default: 127.0.0.1)
  --no-open      Do not auto-open the browser
  -v, --version  Show version
  -h, --help     Show help
`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  console.log('agy-anime-plugins v1.0.0');
  process.exit(0);
}

const basePort = Number(args.find((a) => a.startsWith('--port='))?.split('=')[1] || 18920);
const host = args.find((a) => a.startsWith('--host='))?.split('=')[1] || '127.0.0.1';
const shouldOpen = !args.includes('--no-open');

function openInBrowser(url) {
  if (process.platform === 'darwin') {
    execFile('open', [url], () => {});
  } else if (process.platform === 'win32') {
    execFile('cmd', ['/c', 'start', '', url], () => {});
  } else {
    execFile('xdg-open', [url], () => {});
  }
}

async function boot() {
  let started = null;
  for (let p = basePort; p < basePort + 16; p++) {
    try {
      started = await startStandaloneServer({ port: p, host });
      break;
    } catch (err) {
      if (err?.code === 'EADDRINUSE') continue;
      throw err;
    }
  }
  if (!started) {
    console.error(`Failed to bind any port in range ${basePort}..${basePort + 15}`);
    process.exit(1);
  }
  console.log(`\n✦ AGY-Anime-Plugins v1.0.0 is live!`);
  console.log(`  ➜ HQ Floor:  ${started.url}`);
  console.log(`  ➜ Live Push: Hooks + FS SSE (/api/events) active`);
  console.log(`  ➜ Press Ctrl+C to stop.\n`);
  if (shouldOpen) openInBrowser(started.url);
}

boot().catch((err) => {
  console.error(err);
  process.exit(1);
});
