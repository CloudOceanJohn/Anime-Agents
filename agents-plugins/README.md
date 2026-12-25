<h1 align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents">
    <img src="../docs/banner.webp" alt="Anime Agents" width="760">
  </a>
</h1>

<div align="center">

[![version](https://img.shields.io/badge/version-v1.0.0-6366f1?style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/releases)
[![Antigravity](https://img.shields.io/badge/Antigravity-Native%20MCP%20App-0ea5e9?style=flat)](#antigravity-native-plugin)
[![npm](https://img.shields.io/npm/v/agy-anime-plugins?logo=npm&color=ec4899&style=flat)](https://www.npmjs.com/package/agy-anime-plugins)
[![stars](https://img.shields.io/github/stars/CloudOceanJohn/Anime-Agents?logo=github&color=0183ff&style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/stargazers)
[![license](https://img.shields.io/github/license/CloudOceanJohn/Anime-Agents?color=0183ff&style=flat)](LICENSE)
[![Multi-AI](https://img.shields.io/badge/Multi--AI-Gemini%20%C2%B7%20Codex%20%C2%B7%20Claude%20%C2%B7%20DeepSeek-8b5cf6?style=flat)](#supported-ai-agents)

</div>

<div align="center">
<a href="README.zh-CN.md">🌏 简体中文</a> • <a href="https://www.npmjs.com/package/agy-anime-plugins">📦 npm</a> • <a href="https://www.npmjs.com/package/agy-anime-agents">⚡ v2 Agent Workstation</a> • <a href="#quick-start">🚀 Quick Start</a> • <a href="#features">✨ Features</a> • <a href="#supported-ai-agents">🎭 Characters</a> • <a href="#mobile-remote-portal">📱 Mobile Remote</a>
</div>

<br/>

**Anime Agents** (`AGY-Anime-Agents`) turns every AI coding agent running on your machine into animated anime characters working inside a living 32-desk Big Tech HQ. They walk to their desks along real doorway nav-meshes, type furiously (with fire-aura turbo mode!) when writing code, display real-time `t/s` speed and tool actions (`📖 Read`, `⌨️ Edit`, `🖥️ Terminal`, `🙋 Permission`), summon **JoJo Stands (`ゴゴゴ`)** for their most active subagents, and flag you visually when a task or timer gets stuck.

It ships in two zero-dependency forms from the same codebase:

- **Native Google Antigravity Plugin (MCP App)** — opens right inside Antigravity's sidebar or auxiliary pane with zero VS Code dependency and zero polling token spend.
- **Standalone CLI (`npx agy-anime-plugins`)** — starts a local Hooks + SSE server (`< 150ms` live push) with **zero runtime dependencies** and serves the exact same HQ in any browser, ideal for side monitors, `tmux`, and mobile viewing. *(Looking for interactive embedded terminals, character picking & multi-CLI launching? Try v2: `npx agy-anime-agents`!)*

**Google Antigravity (Gemini)**, **OpenAI Codex (Desktop & CLI)**, **Claude Code**, and **DeepSeek CLI / OpenCode** are all detected out of the box — running side-by-side in four dedicated departments.

![Anime Agents — 18-Agent Multi-AI Big Tech HQ (Live TPS, JoJo Stands, Round-Table Collab & Glass KPI Boards)](../docs/hq-sunny.webp)

## 🎬 15-Second Feature Tour

> Live `128 t/s` TPS & Hooks+SSE tool actions (`📖`/`⌨️`/`>_`/`🙋`) · 4 JoJo Stands (`ゴゴゴ`) · **☀️ Sunny → 🌇 Sunset → 🌙 Cyber Night** auto cycle · All 4 Squad Lead Memorial Lobbies · 48h Glass KPI & Member Drawer

<p align="center">
  <img src="../docs/demo-en.webp" alt="Anime Agents 15-Second Feature Showcase (English)" width="100%">
</p>

<p align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents/releases/download/v1.0.0/demo-15s-en.mp4"><strong>▶ Watch / Download HD 15s MP4 Video (1080p Full HD · 30fps)</strong></a>
</p>

## Features

- **Multi-AI Big Tech HQ (4 Departments × 8 Workstations = 32 Desks)** — dedicated wings for **Gemini**, **DeepSeek**, **Claude**, and **Codex**, with sticky permanent seats and 2.5D per-row desk occlusion so hands land on keyboards and chairs never collide
- **Hooks-First + SSE Live Activity (`< 150ms`)** — listens to Antigravity lifecycle hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`) and local transcripts to switch real-time tool badges (`📖 Read`, `⌨️ Edit`, `🖥️ Terminal`, `🌐 Search / Stand`, `🙋 Waiting Approval`, `🧠 Thinking`) in place with zero DOM flicker
- **Real Live TPS (`t/s`) Across All 4 Platforms** — calculates true per-turn output + reasoning token speed for Antigravity, Codex, Claude Code, and DeepSeek, triggering blazing fire-aura turbo typing on high-speed bursts
- **JoJo Stand Visualization for Active Subagents** — detects child subagents active within the last 12 hours and manifests a single glowing hovering Stand spirit (`ゴゴゴ` + archetype-themed aura) behind each squad's #1 most active Stand User
- **48h Accurate Token & API Cost Accounting + Front-Glass KPI Boards** — hand-drawn anime glass KPI boards mounted on each department's front glass rail display live 48h department totals and top member/subagent token splits (with `0.000000` reconciliation diff between HQ total and squad sums)
- **Living Office Ecology & 4 Patrolling Team Leads** — finished (`done`) workers stroll out to the Arcade Lounge, Atrium, or Café; 4 Q-Team Leads patrol aisles, praise completed work, deliver coffee/tea boosts, and run linked **Catch-Slacker comedy skits** (`scold` + `busted` 4-frame animations → sprint back to desk)
- **Wall-Clock Time-of-Day Maps** — automatically transitions between **☀️ Sunny HQ** (`06–17`), **🌇 Sunset Loft** (`17–20`), and **🌙 Cyber Night Shift** (`20–06`) on pixel-aligned 2.5K maps, or lock your favorite theme with one click
- **Smart Timer vs. Overdue Stuck Detection** — distinguishes healthy background timers (`⏳ Countdown`) from genuinely stalled or overdue tasks (`🚨 Overdue`), offering one-click handoff recovery and built-in full transcript inspection
- **On-Demand Persona Chat & Oral Progress Reports** — click any Squad Lead or Q-Member to read her full conversation transcript, pin/resume the session, or ask her in character what she's working on
- **Custom Character Studio (BYOC)** — upload your own anime sprites or lobby art with built-in browser auto-cutout, rename any worker, and customize persona prompts
- **Mobile Remote Portal** — generate a QR code to monitor your AI workforce from your phone over LAN Wi-Fi, ZeroTier/Tailscale, or optional 1-click Cloudflare Quick Tunnel

![Anime Agents — Cyber Night Shift HQ](../docs/hq-cyber.webp)

### 🎭 4 Canonical Anime Squad Lead Lobbies

Click any department tab or patrolling Squad Lead to enter her full-screen memorial lobby with live 8-seat workforce status, 48h spend & cache metrics, and on-demand persona chat:

![Anime Agents — 4 Squad Lead Memorial Lobbies](../docs/lead-lobbies.webp)

## Supported AI Agents

| Department | Cast | Detected Sources | Live Metrics |
| :--- | :--- | :--- | :--- |
| **Gemini** | Gemini-chan (Starlight Heterochromia Catgirl) | Antigravity App & CLI (`~/.gemini/antigravity/`) + Lifecycle Hooks | 48h Tokens & Cost, Live TPS, Timers, Subagent Stands, Transcripts |
| **Codex** | White Dragon-chan (Silver Dragon Girl) | Codex Desktop & CLI (`~/.codex/sessions/`, `state_5.sqlite`) | 48h Tokens & Cost, Live TPS, Tool Actions, Terminal Resume |
| **Claude** | Claude-chan (Caramel-Orange Tome Maiden) | Claude Code (`~/.claude/projects/`) | 48h Tokens & Cost, Live TPS, Tool Actions, Terminal Resume |
| **DeepSeek** | DeepSeek-chan (Indigo Whale Maid) | DeepSeek CLI / DSH / OpenCode | 48h Tokens & Cost, Live TPS, Tool Actions |

## Quick Start

### Antigravity Native Plugin

Copy or clone this repository directly into Antigravity's global plugins folder (pre-built `dist/app.html` is included — no build step required):

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git ~/.gemini/config/plugins/agy-anime-office
```

Then click **AGY-Anime-Agents** in Antigravity's left sidebar (full-page view) or right auxiliary pane `+` menu, or type `/anime-office` in chat.

### Standalone CLI

Run directly with Node.js `>= 20` (zero runtime dependencies):

```bash
# One-command zero-install launch from npm (Plugin / Lightweight HQ Edition)
npx agy-anime-plugins

# Looking for the v2 Interactive Multi-CLI Workstation?
npx agy-anime-agents

# Or run from a local clone
git clone https://github.com/CloudOceanJohn/Anime-Agents.git
cd Anime-Agents
node bin/agy-anime-agents.mjs
```

Options:
- `--port=18920` — bind a specific port (auto-increments if busy)
- `--host=127.0.0.1` — bind address
- `--no-open` — start the server without auto-opening a browser tab

## Mobile Remote Portal

Click **📱 Mobile Remote** in the top bar to spin up a token-protected mobile portal with a scannable QR code:

- **Same Wi-Fi LAN** — instant zero-config QR scan on the same network
- **Tailscale / ZeroTier** — automatic interface detection for secure private mesh access
- **1-Click Public Tunnel** — optional `cloudflared` quick tunnel for 4G/5G remote monitoring

## Building from Source

```bash
npm install
npm run build      # Bundles ui/src/* + WebP assets into self-contained dist/app.html
npm run test:scan  # Prints live detected squad statistics from your machine
```

## Privacy & Security

- **100% Local & Read-Only Detection** — reads only local session transcripts, read-only SQLite metadata, and public process listings. It **never** reads `auth.json`, OAuth tokens, browser cookies, or private credentials.
- **Zero Background Token Spend** — floor monitoring, TPS tracking, KPI boards, and JoJo Stand detection cost **0 API tokens**. API/CLI quota is used only when you explicitly send a chat message or click oral report inside a character's drawer.
- **Fail-Open Hooks** — `scripts/hook-recorder.mjs` executes in `< 15ms` and always fails open so hooks never block or slow down your agent loop.

## License

[MIT](LICENSE)
