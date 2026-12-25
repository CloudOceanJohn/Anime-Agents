# Contributing to Anime Agents

Thank you for your interest in contributing to **Anime Agents** (`AGY-Anime-Agents`)!

## Local Development

Requirements: **Node.js >= 20.0.0** (uses built-in `node:sqlite` for read-only local session metadata).

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git
cd Anime-Agents
npm install
npm run build        # Bundles ui/src/* + assets into self-contained dist/app.html
npm run start        # Launches local Hooks+SSE HQ server at http://127.0.0.1:18920
```

## Project Structure

```text
├── bin/agy-anime-agents.mjs  # Zero-dependency npx CLI launcher
├── server/
│   ├── mcp-server.mjs        # Native Google Antigravity MCP App server
│   ├── standalone.mjs        # Local HTTP + SSE (/api/events) server
│   ├── scanner.mjs           # Multi-AI read-only session, token, TPS & Stand scanner
│   ├── reporter.mjs          # Optional on-demand persona oral report & chat
│   ├── remote-portal.mjs     # Mobile QR remote portal (LAN / Tailscale / Quick Tunnel)
│   └── store.mjs             # Local config & custom character studio storage
├── ui/src/
│   ├── main.js               # 60fps nav-mesh collision physics, skits, JoJo Stands & UI
│   └── styles.css            # Full-bleed 16:9 anime HQ & Blue Archive-inspired HUD
├── scripts/
│   ├── build-ui.mjs          # Single-file MCP App HTML builder (dist/app.html)
│   └── hook-recorder.mjs     # <15ms fail-open Antigravity lifecycle hook recorder
├── assets/                   # Retina WebP maps, occlusion layers, sprites & app icon
├── plugin.json               # Antigravity plugin manifest
├── hooks.json                # Antigravity lifecycle hooks manifest
└── mcp_config.json           # MCP server declaration
```

## Pull Request Guidelines

1. **Zero Runtime Dependencies** — keep `server/` and `bin/` dependency-free (Node standard library only).
2. **Privacy First** — scanners must remain strictly read-only and must never read credentials, OAuth tokens, cookies, or `config.json`.
3. **Verify Before Submitting**:
   ```bash
   node --check bin/agy-anime-agents.mjs && node --check server/*.mjs && node --check ui/src/main.js
   npm run build
   npm run test:scan
   ```
4. **Stay Under MCP Bundle Budget** — keep `dist/app.html` cleanly under `10 MiB`.

## Custom Character Packs (BYOC)

You can customize any character's sprites, full-body lobby art, display name, and speech persona directly inside **🎨 Character Studio** without modifying source code. Community artist PRs adding new open-licensed character packs or office maps are warmly welcome!
