#!/usr/bin/env node
/**
 * Builds the single self-contained MCP App HTML file (`dist/app.html`):
 *  - Bundles `ui/src/main.js` + `@modelcontextprotocol/ext-apps` via esbuild
 *  - Inlines `ui/src/styles.css`
 *  - Embeds all 30 compressed WebP assets (~1.27 MB binary -> ~1.7 MB base64, well under 10 MiB CSP limit)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function toDataUri(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).slice(1).toLowerCase();
  const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext}`;
  return `data:${mime};base64,${buf.toString('base64')}`;
}

async function build() {
  const assetsDir = path.join(ROOT, 'assets');
  const spritesDir = path.join(assetsDir, 'sprites');

  const embeddedAssets = {
    backgrounds: {
      sunny: toDataUri(path.join(assetsDir, 'bg-sunny.webp')),
      sunset: toDataUri(path.join(assetsDir, 'bg-sunset.webp')),
      cyber: toDataUri(path.join(assetsDir, 'bg-cyber.webp')),
      fgRow1Sunny: toDataUri(path.join(assetsDir, 'fg-row1-sunny.webp')),
      fgRow2Sunny: toDataUri(path.join(assetsDir, 'fg-row2-sunny.webp')),
      fgRow3Sunny: toDataUri(path.join(assetsDir, 'fg-row3-sunny.webp')),
      fgRow1Sunset: toDataUri(path.join(assetsDir, 'fg-row1-sunset.webp')),
      fgRow2Sunset: toDataUri(path.join(assetsDir, 'fg-row2-sunset.webp')),
      fgRow3Sunset: toDataUri(path.join(assetsDir, 'fg-row3-sunset.webp')),
      fgRow1Cyber: toDataUri(path.join(assetsDir, 'fg-row1-cyber.webp')),
      fgRow2Cyber: toDataUri(path.join(assetsDir, 'fg-row2-cyber.webp')),
      fgRow3Cyber: toDataUri(path.join(assetsDir, 'fg-row3-cyber.webp')),
      kpiBoardFrame: toDataUri(path.join(assetsDir, 'kpi-board-frame.webp')),
      brandLogo: toDataUri(path.join(assetsDir, 'logo-96.webp')),
    },
    sprites: {},
  };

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
    embeddedAssets.sprites[persona] = {};
    for (const f of fs.readdirSync(pDir)) {
      if (!f.endsWith('.webp') || f.endsWith('-16f.webp') || SKIP_FILES.has(f)) continue;
      const key = path.basename(f, '.webp');
      embeddedAssets.sprites[persona][key] = toDataUri(path.join(pDir, f));
    }
  }

  const jsResult = await esbuild.build({
    entryPoints: [path.join(ROOT, 'ui', 'src', 'main.js')],
    bundle: true,
    format: 'iife',
    minify: true,
    target: ['es2022'],
    write: false,
  });
  const jsCode = jsResult.outputFiles[0].text;
  const cssCode = fs.readFileSync(path.join(ROOT, 'ui', 'src', 'styles.css'), 'utf8');

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AGY-Anime-Agents</title>
  <link rel="icon" type="image/webp" href="${embeddedAssets.backgrounds.brandLogo}" />
  <style>${cssCode}</style>
</head>
<body>
  <div id="app"></div>
  <script>window.__AGY_ASSETS__ = ${JSON.stringify(embeddedAssets)};</script>
  <script>${jsCode}</script>
</body>
</html>`;

  const distDir = path.join(ROOT, 'dist');
  fs.mkdirSync(distDir, { recursive: true });
  const outPath = path.join(distDir, 'app.html');
  fs.writeFileSync(outPath, html, 'utf8');
  const mb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`Built ${outPath} (${mb} MiB self-contained MCP App HTML)`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
