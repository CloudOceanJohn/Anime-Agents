# Changelog

All notable changes to **Anime Agents** (`AGY-Anime-Agents`) are documented here.

## [2.0.1] - 2026-12-30

### Fixed
- **Windows 11 CLI shim detection & scanner safety (#1)** — `resolveBinaryPath()` now resolves `.exe` → `.cmd` → `.bat` shims across `PATH` and `%APPDATA%\npm` (with `shell: true` for `.cmd`/`.bat` probes), and `scanAiProcesses()` safely returns all four persona arrays on `win32` in both `agy-anime-agents@2.0.1` and `agy-anime-plugins@1.0.1`.
- **npm repository & homepage links** — Updated published npm metadata for both `agy-anime-agents` and `agy-anime-plugins` to point to `https://github.com/CloudOceanJohn/Anime-Agents`.
- **Docs & badges** — Escaped parentheses in the Multi-CLI shields.io badge URL and added Mainland China `npmmirror` registry guidance.

### Improved
- **Office Radio v2 BGM Overhaul (#2)** — Rebuilt `web/src/audio-engine.js` around an `AudioContext.currentTime` 160ms look-ahead scheduler with 5-voice synthesis (warm pad, bass, drum kit, arpeggio, seeded lead), 8-bar A/B sections with turnaround fills, scene-aware `Auto` mood switching, chime ducking, persistent auto-resume, and a frosted-glass Now Playing mini radio widget.

## [2.0.0] - 2026-12-22

- Launched **Agent Workstation Mode (`npx agy-anime-agents`)**: interactive 2.5D multi-AI cockpit with embedded `@lydell/node-pty` + `xterm.js` terminals, doorway walk-in animation, character roster picker & Wardrobe Studio (BYOC), 1-click native conversation resume (`agy` / `codex` / `claude`), isolated Git worktrees, clickable host PC shells, and 21-tool Anime Office MCP.
- Published standalone v1 plugin edition as `agy-anime-plugins` (`agents-plugins/`).

## [1.0.0] - 2026-12-21

Initial public open-source release of **Anime Agents** (`AGY-Anime-Agents`).

### Highlights
- **Multi-AI Anime Big Tech HQ (4 Departments × 8 Workstations = 32 Desks)** — dedicated wings for **Google Antigravity (Gemini)**, **OpenAI Codex**, **Claude Code**, and **DeepSeek**, with sticky permanent seats and 2.5D per-row desk occlusion.
- **Hooks-First + SSE Live Activity (`< 150ms`)** — listens to Antigravity lifecycle hooks (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PermissionRequest`, `Stop`) and local transcripts to switch real-time tool badges (`📖 Read`, `⌨️ Edit`, `🖥️ Terminal`, `🌐 Search / Stand`, `🙋 Waiting Approval`, `🧠 Thinking`).
- **Real Live TPS (`t/s`) Across All 4 Platforms** — accurate per-turn generation speed (`output_tokens` + `reasoning_output_tokens`) with blazing fire-aura turbo typing on high-speed bursts.
- **JoJo Stand (`替身`) Visualization (`ゴゴゴ`)** — manifests a single translucent hovering Stand spirit with archetype-themed aura behind each squad's #1 most active subagent in the last 12 hours.
- **Front-Glass Anime KPI Boards & 48h Exact Accounting** — real-time 48h Token & API spend boards with member/subagent breakdowns (`0.000000` reconciliation diff).
- **4 Patrolling Q-Team Leads & Living Office Ecology** — doorway-aware zero-wall-crossing nav-mesh, zero-overlap 2D collision physics, linked Catch-Slacker comedy skits, and automatic wall-clock Day / Sunset / Cyber-Night maps.
- **Dual Zero-Dependency Distribution** — Native Google Antigravity MCP App plugin + `npx agy-anime-agents` standalone CLI + Mobile QR Remote Portal + Custom Character Studio (BYOC).
