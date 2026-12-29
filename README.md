<h1 align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents">
    <img src="docs/banner.webp" alt="AGY-Anime-Agents — Multi-AI 2.5D Anime Workstation & Antigravity Plugin" width="760">
  </a>
</h1>

<div align="center">

[![npm agy-anime-agents](https://img.shields.io/npm/v/agy-anime-agents?label=npx%20agy-anime-agents&logo=npm&color=ec4899&style=flat)](https://www.npmjs.com/package/agy-anime-agents)
[![npm agy-anime-plugins](https://img.shields.io/npm/v/agy-anime-plugins?label=npx%20agy-anime-plugins&logo=npm&color=8b5cf6&style=flat)](https://www.npmjs.com/package/agy-anime-plugins)
[![Multi-CLI](https://img.shields.io/badge/Multi--AI-Gemini%20%28agy%29%20%C2%B7%20Codex%20%C2%B7%20Claude%20%C2%B7%20DeepSeek-0ea5e9?style=flat)](#supported-ai-agents)
[![stars](https://img.shields.io/github/stars/CloudOceanJohn/Anime-Agents?logo=github&color=0183ff&style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/stargazers)
[![license](https://img.shields.io/github/license/CloudOceanJohn/Anime-Agents?color=10b981&style=flat)](LICENSE)

<br/>

**[English](README.md)** · **[简体中文](README.zh-CN.md)** · **[⚡ Agent Mode (`v2.0`)](#mode-1-agent-workstation-mode-npx-agy-anime-agents)** · **[🌅 Day–Night Cycle](#real-time-day-to-night-lighting-cycle)** · **[🧩 Plugin Mode (`v1.0`)](#mode-2-antigravity-plugin-mode-npx-agy-anime-plugins)** · **[🚀 Quick Start](#quick-start)**

</div>

<br/>

> **Turn every AI coding agent on your machine into a living 32-desk 2.5D anime Big Tech HQ — watch `Gemini (agy)`, `Codex`, `Claude`, and `DeepSeek` code side by side with live `t/s` speed & JOJO Stands, OR switch into full interactive Agent Workstation Mode to pick characters, dispatch real CLI terminals, watch new recruits walk in through the entrance door, and resume any thread with a single click.**

## 🎬 15-Second Overview Showcase

> Live `128 t/s` TPS & Hooks + SSE tool actions (`📖 Read` / `⌨️ Edit` / `>_ Terminal` / `🙋 Approval`) · 4 JOJO Subagent Stands (`ゴゴゴ`) · **☀️ Sunny → 🌇 Sunset → 🌙 Cyber Night** lighting cycle · All 4 Squad Lead Memorial Lobbies · 48h Glass KPI Boards & Full Transcript Drawer

<p align="center">
  <img src="docs/demo-en.webp" alt="AGY-Anime-Agents 15-Second Overall Feature Showcase (English)" width="100%">
</p>

<p align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents/releases/download/v1.0.0/demo-15s-en.mp4"><strong>▶ Watch / Download HD 15s MP4 Video (1080p Full HD · 30fps)</strong></a>
</p>

---

## ✨ Two Official Editions on npm — Pick Your Workflow

Both editions share our hand-crafted **32-desk 2.5D anime HQ maps (Sunny / Sunset / Cyber)**, **4 canonical anime persona sprite kits**, **60fps obstacle-avoiding nav-mesh physics**, **patrolling team leads**, **catch-slacker comedy skits**, **JOJO subagent stands (`ゴゴゴ`)**, and **front-glass KPI boards**:

| Edition | One-Command `npx` Launch | Best For | Key Capabilities |
| :--- | :--- | :--- | :--- |
| **⚡ Agent Workstation Mode**<br/>[`agy-anime-agents`](https://www.npmjs.com/package/agy-anime-agents) `v2.0.0` | `npx agy-anime-agents` | **Interactive Multi-AI Command Center** (daily driving `agy`, `codex`, `claude`, `deepseek` in one cockpit) | Pick anime characters (`▴`) & customize outfits (`🎭`) · Spawn live embedded `xterm.js` PTY terminals for all 4 CLIs · Watch new agents **walk in through the entrance door** (`🚪 进门上工位`) · 1-click native conversation resume (`agy --conversation` / `codex resume` / `claude --resume`) · Git Worktrees · Clickable PC Shells · 21-tool Anime Office MCP |
| **🧩 Antigravity Plugin Mode**<br/>[`agy-anime-plugins`](https://www.npmjs.com/package/agy-anime-plugins) `v1.0.0` | `npx agy-anime-plugins`<br/>*(or Antigravity Sidebar Plugin in [`agents-plugins/`](agents-plugins/))* | **Zero-Dependency Antigravity Native Sidebar & Live Monitoring Wall** | Opens natively inside Google Antigravity's sidebar or auxiliary pane as an MCP App · Zero runtime npm dependencies · Hooks-first + SSE `< 150ms` live `t/s` speed & tool actions · 4 Squad Lead Memorial Lobbies · 48h `0.000000`-diff Glass KPI boards · QR Mobile Remote Monitor |

```bash
# ⚡ Launch the v2 Interactive Multi-AI Agent Workstation (recommended!)
npx agy-anime-agents

# 🧩 Or launch the v1 Zero-Dependency Plugin / Monitoring HQ Edition
npx agy-anime-plugins
```

---

## ⚡ Mode 1: Agent Workstation Mode (`npx agy-anime-agents`)

**A true multi-AI desktop workstation disguised as a cozy 2.5D anime studio.** Every empty desk is a live launchpad, every character on the floor is bound to a real PTY terminal and native conversation ID, and your entire multi-model squad collaborates side by side.

![AGY-Anime-Agents v2 — Interactive Multi-AI Agent Workstation (Doorway Walk-In, Live Gemini agy & Codex Terminals, Avatar Bar, Quota Bars & 4 Department Cards)](docs/v2-agent-workstation.webp)

### 🎬 Live Agent Workstation Tour

> **`▴` Character Roster Picker (Pick Who Enters the Floor)** → **`🎭` Character Wardrobe Studio** → **`+` 4-Model Launcher (`Gemini` / `Codex` / `Claude` / `DeepSeek` + `续聊` Chips)** → **Real Doorway Walk-In (`🚪 进门上工位`)** → **Live Dual Terminals (`Antigravity CLI` + `OpenAI Codex`)** → **`🕘` Multi-Model Conversation Sidebar** → **☀️ Sunny → 🌇 Sunset → 🌙 Cyber Night**!

<p align="center">
  <img src="docs/v2-agent-demo.webp" alt="AGY-Anime-Agents v2 Agent Mode Live Feature Tour" width="100%">
</p>

### 🧭 Workstation Interface Anatomy & Core Features

![AGY-Anime-Agents v2 — 4-Panel Feature Deep Dive: Character Picker, 4-Model Launcher & Resume, Wardrobe Studio, and Multi-CLI Conversation Sidebar](docs/v2-agent-features.webp)

- **🎭 Pick Your Character (`▴` Roster Bar) & Wardrobe Studio (`🎭`)** *(Top-Left & Bottom-Left above)*
  - Click the **`▴`** arrow beside `+` to choose exactly which anime character enters the office next (**Gemini Catgirl**, **Claude Tome Maiden**, **White Dragon-chan**, **DeepSeek Whale Maid**, or your own custom characters!).
  - Open the **Character Wardrobe Studio** to create hue-shifted variants, edit persona traits & dialogue styles, or upload **BYOC (Bring Your Own Character)** artwork with automatic in-browser background cutout.
- **🚀 4-Model Launcher (`+`) + Doorway Walk-In Animation** *(Top-Right above)*
  - Switch between **Gemini (`agy`)**, **Codex**, **Claude**, and **DeepSeek** in one popover, add any local project directory, and open a live embedded **`@lydell/node-pty` + `xterm.js`** terminal on the right.
  - The instant you send your first task, your newly hired anime employee physically **walks in through the right-side entrance door** (`🚪 进门上工位`), crosses the glass partition, and sits down at an open workstation!
- **🔁 Seamless Native Conversation Resume — Zero Duplicates** *(Top-Right & Bottom-Right above)*
  - Automatically reads real session registries from `agy` (`conversation_summaries.db`), Codex (`state_5.sqlite`), and Claude Code (`~/.claude/projects/`).
  - Click any employee on the floor, tap a **`继续聊 / 续聊`** chip right under a directory in `+`, or pick any thread in the left **`🕘` Conversation Sidebar** to natively resume that exact session (`agy --conversation`, `codex resume`, `claude --resume`). Already-running terminals focus cleanly instead of spawning duplicates.
- **⚡ Clean Active Floor (`⚡ 仅看活跃` ↔ `🕘 48h全部`) + 4 Iconic Department Cards**
  - Shows active/live workers by default so the 32-desk HQ stays crisp and readable (toggle to full 48h history in 1 click), while topbar quota gauges (`Gemini 98% / 3P 43%`), front-glass KPI boards, and the **4 bottom department cards** track exact 48h token & spend totals.
- **🌿 Isolated Git Worktrees & Clickable Free Desks → Host PC Shells**
  - Toggle `🌿` to spin up an agent inside an isolated `anime/*` Git worktree (closing checks uncommitted changes and lets you **Park WIP / Keep / Remove**).
  - Click any vacant desk monitor on the floor to launch that department's CLI directly into that seat or open a live host shell (`$SHELL`).
- **🤝 Anime Office MCP (21 Bidirectional Tools) & Native `agy` Context/Quota Bars**
  - Injects per-agent revocable MCP tokens (`off` / `read` / `full`) into `agy`, `claude`, and `codex` so agents can `list_agents`, `launch_agent` across any of the 4 providers, `read_agent_terminal`, `send_message` (walking over to hand off with a visual-novel dialogue box!), and operate PC shells.
  - Uses a session-scoped `--settings` `statusLine` bridge (never mutating your `~/.gemini/antigravity-cli/settings.json`) for live per-agent Context Window bars, `agy usage --json` plan quota bars, permission flash alerts, and JOJO subagent stands.
- **🎧 WebAudio Chimes, Procedural Office Radio & Token-Protected Mobile Control**
  - Built-in WebAudio completion/permission chimes, seeded procedural Lo-Fi / 8-bit Office Radio, persistent `~/.anime-agents/standalone-token` auth (`?token=` full control vs read-only spectate), Tailscale `--allowed-host`, and swipeable mobile Office ↔ Terminal layout.

---

## 🌅 Real-Time Day-to-Night Lighting Cycle

Watch your AI studio breathe across the day on pixel-aligned **HD maps** — automatically synced to wall-clock time (**☀️ Sunny HQ `06:00–17:00`** → **🌇 Sunset Loft `17:00–20:00`** with warm fairy lights & golden sunbeams → **🌙 Cyber Night Shift `20:00–06:00`** with starry skyline & neon monitors), or lock your favorite vibe with one click in the top bar:

![AGY-Anime-Agents — Real-Time Day-to-Night Cycle (Sunny HQ 06:00-17:00 / Sunset Loft 17:00-20:00 / Cyber Night 20:00-06:00)](docs/v2-day-night.webp)

---

## 🧩 Mode 2: Antigravity Plugin Mode (`npx agy-anime-plugins`)

Want a **zero-dependency, ultra-lightweight native Google Antigravity sidebar plugin** (or a pure 24/7 monitoring wall for side monitors & mobile)? **`agy-anime-plugins` (`v1.0.0`)** lives in [`agents-plugins/`](agents-plugins/) and ships with a pre-built self-contained MCP App bundle (`dist/app.html`) — zero external runtime packages, zero background token spend.

![Anime Agents Plugin — 18-Agent Sunny HQ (Live TPS, 4 JOJO Stands, Round-Table Collab & Front-Glass KPI Boards)](docs/hq-sunny.webp)

### ✨ Plugin Mode Highlights

- **Native Google Antigravity MCP App** — opens directly inside Antigravity's left sidebar (full-page view) or right auxiliary pane `+` menu, or via `/anime-office`, with zero VS Code dependency.
- **Hooks-First + SSE Live Push (`< 150ms`)** — listens to Antigravity lifecycle hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`) and local transcripts to switch real-time action badges with zero flicker.
- **True Live TPS (`t/s`) & Fire-Aura Turbo Mode** — computes real per-turn output + reasoning token speed across Antigravity, Codex, Claude Code, and DeepSeek, triggering blazing turbo typing on high-speed bursts.
- **JOJO Subagent Stands (`ゴゴゴ`)** — manifests a glowing hovering Stand spirit behind each squad's #1 most active subagent user from the last 12 hours.
- **Living Office Ecology & Catch-Slacker Theater Skits** — finished workers stroll to the Arcade Lounge, Atrium, or Café; 4 patrolling Q-Team Leads deliver coffee boosts and run linked **Catch-Slacker comedy skits** (`scold` + `busted` 4-frame animations → sprint back to desk!).
- **48h Exact Accounting (`0.000000` Diff) & Smart Timer vs. Overdue Detection** — front-glass KPI boards reconcile HQ totals to squad sums to 6 decimal places, cleanly separating healthy background timers (`⏳`) from truly stalled tasks (`🚨 Overdue`).

![Anime Agents Plugin — Cyber Night Shift HQ](docs/hq-cyber.webp)

### 🎭 All 4 Canonical Anime Squad Lead Memorial Lobbies

Click any department tab or patrolling Squad Lead to enter her full-screen visual-novel lobby with live 8-seat workforce status, 48h spend & cache metrics, full transcript viewer, and on-demand in-character oral reports:

![Anime Agents — 4 Canonical Squad Lead Memorial Lobbies (Gemini, DeepSeek, Claude, Codex)](docs/lead-lobbies.webp)

---

## 🤖 Supported AI Agents

| Department | Canonical Cast | Auto-Detected & Launchable Engines | Live Telemetry & Controls |
| :--- | :--- | :--- | :--- |
| **Gemini** | **Gemini-chan** *(Starlight Heterochromia Catgirl)* | Antigravity App & CLI (`agy`, `~/.gemini/antigravity/`) + Hooks | Live PTY Launch & `agy --conversation` Resume, Context & Plan Quota Bars, 48h Spend, Live TPS, Timers, JOJO Stands |
| **Codex** | **White Dragon-chan** *(Silver Dragon Girl)* | OpenAI Codex Desktop & CLI (`codex`, `~/.codex/sessions/`, `state_5.sqlite`) | Live PTY Launch & `codex resume`, 48h Tokens & Cost, Live TPS, Tool Actions, Doorway Walk-In |
| **Claude** | **Claude-chan** *(Caramel-Orange Tome Maiden)* | Claude Code (`claude`, `~/.claude/projects/`) | Live PTY Launch & `claude --resume`, 48h Tokens & Cost, Live TPS, Tool Actions, Doorway Walk-In |
| **DeepSeek** | **DeepSeek-chan** *(Indigo Whale Maid)* | DeepSeek CLI / DSH / OpenCode | Live PTY Launch, 48h Tokens & Cost, Live TPS, Tool Actions |

> **Windows Note:** Global npm CLI shims (`.cmd` / `.bat`) are resolved automatically alongside `.exe` binaries on Windows 11, and agents launched inside the workstation PTY runtime are tracked identically to macOS/Linux. External OS process radar (`ps`) is Unix-only, so CLI processes started outside the workstation won't show the external "process online" badge on Windows (their local session transcripts still sync normally).

---

## 🚀 Quick Start

Requires **Node.js `>= 20`** and at least one supported local AI CLI ([Antigravity CLI `agy`](https://antigravity.google/docs/getting-started), `codex`, `claude`, or `deepseek`).

### 1. Run Agent Workstation Mode (`v2.0.0`, Recommended)

```bash
# Instant zero-install launch from npm
npx agy-anime-agents

# Or run the latest main branch directly (includes Windows 11 .cmd/.bat CLI fix & Office Radio v2 BGM)
npx github:CloudOceanJohn/Anime-Agents

# Custom port or Tailscale / LAN remote access
npx agy-anime-agents --port 18920 --allowed-host my-mac.my-tailnet.ts.net
```

### 2. Run Antigravity Plugin / Lightweight Monitoring Mode (`v1.0.0`)

```bash
# Instant standalone browser HQ from npm (zero runtime dependencies)
npx agy-anime-plugins
```

Or install the **Native Google Antigravity Sidebar Plugin** directly from [`agents-plugins/`](agents-plugins/) (pre-built `dist/app.html` included — no build step required):

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git /tmp/Anime-Agents
cp -R /tmp/Anime-Agents/agents-plugins ~/.gemini/config/plugins/agy-anime-office
```

Then click **AGY-Anime-Agents** in Antigravity's left sidebar (full-page view) or right auxiliary pane `+` menu, or type `/anime-office` in chat.

### 3. Build & Develop from Source

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git
cd Anime-Agents
npm install
npm run build
npm test
npm start
```

---

## 📱 Mobile Remote Portal

Click **📱 Mobile** in the top bar to generate a token-protected QR code and monitor or control your AI studio right from your phone:

- **Same Wi-Fi LAN** — instant zero-config QR scan
- **Tailscale / ZeroTier** — private mesh access (`--allowed-host`)
- **1-Click Cloudflare Quick Tunnel** — optional 4G/5G remote access
- **Swipeable Mobile Layout** — swipe cleanly between the 2.5D Office floor and live Agent Terminals

---

## 🔒 Privacy & Security

- **100% Local Execution** — reads only local session transcripts, read-only SQLite metadata, and local process info; **never** reads `auth.json`, OAuth tokens, browser cookies, or private credentials.
- **Zero Background Token Spend** — monitoring, TPS calculation, KPI boards, and JOJO Stands consume **0 API tokens**; tokens are only used when you interact with a terminal or explicitly request an oral report.
- **Token-Protected Control Plane** — persistent `~/.anime-agents/standalone-token` enforces full interactive control only with `?token=` (unauthenticated links fall back to read-only spectate), and every agent gets its own revocable MCP token.
- **Non-Invasive `agy` Integration** — session-scoped `--settings` statusLine hooks never modify your `~/.gemini/antigravity-cli/settings.json`.

---

## 📁 Repository Structure

```text
├── bin/               # CLI entry (agy-anime-agents.mjs) & per-agent stdio MCP bridge
├── server/            # HTTP + WS server, PTY engine, multi-CLI runtime, Worktrees, PC Shells, Office MCP
├── scripts/           # Web build pipeline, session-scoped agy statusLine & hook bridges
├── web/               # 2.5D anime HQ engine + xterm.js terminal drawer + Roster/Radio/Mobile UI
├── assets/            # 3-time-of-day HQ maps, per-row desk occlusion & 4 full chibi sprite kits
├── docs/              # Fast-loading HD WebP showcase gallery & animated demos
├── tests/             # End-to-end automated test suite (auth, PTY, Worktrees, multi-CLI, resume, MCP)
└── agents-plugins/    # Standalone v1.0.0 Antigravity MCP App plugin package (npm: agy-anime-plugins)
```

---

## 📄 License

[MIT](LICENSE)
