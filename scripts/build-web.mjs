#!/usr/bin/env node
/**
 * Builds the AGY-Anime-Agents v2 standalone web workstation into `dist/web/`:
 *  - Bundles `web/src/main.js` + `@xterm/xterm` + `@xterm/addon-fit` + `@xterm/addon-web-links`
 *  - Concatenates xterm.css + anime HQ styles.css + workstation.css
 *  - Copies all WebP maps & 4 complete anime sprite kits into `dist/web/assets/`
 *  - Generates a lightweight URL-based `window.__AGY_ASSETS__` manifest for instant cached loads
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function copyFileEnsured(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

async function build() {
  const assetsDir = path.join(ROOT, 'assets');
  const spritesDir = path.join(assetsDir, 'sprites');
  const outDir = path.join(ROOT, 'dist', 'web');
  const outAssets = path.join(outDir, 'assets');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outAssets, { recursive: true });

  const bgFiles = {
    sunny: 'bg-sunny.webp',
    sunset: 'bg-sunset.webp',
    cyber: 'bg-cyber.webp',
    fgRow1Sunny: 'fg-row1-sunny.webp',
    fgRow2Sunny: 'fg-row2-sunny.webp',
    fgRow3Sunny: 'fg-row3-sunny.webp',
    fgRow1Sunset: 'fg-row1-sunset.webp',
    fgRow2Sunset: 'fg-row2-sunset.webp',
    fgRow3Sunset: 'fg-row3-sunset.webp',
    fgRow1Cyber: 'fg-row1-cyber.webp',
    fgRow2Cyber: 'fg-row2-cyber.webp',
    fgRow3Cyber: 'fg-row3-cyber.webp',
    kpiBoardFrame: 'kpi-board-frame.webp',
    brandLogo: 'logo-96.webp',
  };

  const manifest = { backgrounds: {}, sprites: {} };
  for (const [key, fname] of Object.entries(bgFiles)) {
    const src = path.join(assetsDir, fname);
    if (fs.existsSync(src)) {
      copyFileEnsured(src, path.join(outAssets, fname));
      manifest.backgrounds[key] = `/assets/${fname}`;
    }
  }

  const SKIP_FILES = new Set([
    'chibi-work2.webp',
    'portrait-think.webp',
    'portrait-stuck.webp',
    'chibi-work.webp',
    'chibi-turbo.webp',
    'chibi-slack.webp',
    'chibi-lore-timer.webp',
  ]);
  for (const persona of ['gemini', 'deepseek', 'claude', 'gpt']) {
    const pDir = path.join(spritesDir, persona);
    manifest.sprites[persona] = {};
    if (!fs.existsSync(pDir)) continue;
    for (const f of fs.readdirSync(pDir)) {
      if (!f.endsWith('.webp') || f.endsWith('-16f.webp') || SKIP_FILES.has(f)) continue;
      copyFileEnsured(path.join(pDir, f), path.join(outAssets, 'sprites', persona, f));
      const key = path.basename(f, '.webp');
      manifest.sprites[persona][key] = `/assets/sprites/${persona}/${f}`;
    }
  }

  await esbuild.build({
    entryPoints: [path.join(ROOT, 'web', 'src', 'main.js')],
    outfile: path.join(outDir, 'app.js'),
    bundle: true,
    format: 'iife',
    minify: true,
    sourcemap: false,
    target: ['es2022'],
  });

  const xtermCss = fs.readFileSync(path.join(ROOT, 'node_modules', '@xterm', 'xterm', 'css', 'xterm.css'), 'utf8');
  const baseCss = fs.readFileSync(path.join(ROOT, 'web', 'src', 'styles.css'), 'utf8');
  const wsCss = fs.readFileSync(path.join(ROOT, 'web', 'src', 'workstation.css'), 'utf8');
  fs.writeFileSync(path.join(outDir, 'styles.css'), `${xtermCss}\n\n${baseCss}\n\n${wsCss}`, 'utf8');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="theme-color" content="#0b1020" />
  <title>AGY-Anime-Agents · Antigravity 二次元 AI 指挥总部</title>
  <link rel="icon" type="image/webp" href="/assets/logo-96.webp" />
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  <div id="app"></div>
  <script>window.__AGY_ASSETS__ = ${JSON.stringify(manifest)};</script>
  <script src="/app.js"></script>
</body>
</html>`;

  fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
  const jsKb = (fs.statSync(path.join(outDir, 'app.js')).size / 1024).toFixed(1);
  const cssKb = (fs.statSync(path.join(outDir, 'styles.css')).size / 1024).toFixed(1);
  console.log(`Built AGY-Anime-Agents v2 web client → ${outDir} (app.js ${jsKb} KB, styles.css ${cssKb} KB)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
