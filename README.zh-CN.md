<h1 align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents">
    <img src="docs/banner.webp" alt="AGY-Anime-Agents — 二次元多 AI 交互式工作台与 Antigravity 原生插件" width="760">
  </a>
</h1>

<div align="center">

[![npm agy-anime-agents](https://img.shields.io/npm/v/agy-anime-agents?label=npx%20agy-anime-agents&logo=npm&color=ec4899&style=flat)](https://www.npmjs.com/package/agy-anime-agents)
[![npm agy-anime-plugins](https://img.shields.io/npm/v/agy-anime-plugins?label=npx%20agy-anime-plugins&logo=npm&color=8b5cf6&style=flat)](https://www.npmjs.com/package/agy-anime-plugins)
[![Multi-CLI](https://img.shields.io/badge/Multi--AI-Gemini%20%28agy%29%20%C2%B7%20Codex%20%C2%B7%20Claude%20%C2%B7%20DeepSeek-0ea5e9?style=flat)](#支持的四大-ai-员工)
[![stars](https://img.shields.io/github/stars/CloudOceanJohn/Anime-Agents?logo=github&color=0183ff&style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/stargazers)
[![license](https://img.shields.io/github/license/CloudOceanJohn/Anime-Agents?color=10b981&style=flat)](LICENSE)

<br/>

**[English](README.md)** · **[简体中文](README.zh-CN.md)** · **[⚡ Agent 工作台模式 (`v2.0`)](#模式一agent-交互工作台模式npx-agy-anime-agents)** · **[🌅 日夜三时段更替](#实时日夜三时段场景更替)** · **[🧩 Antigravity 插件模式 (`v1.0`)](#模式二antigravity-原生插件与监工模式npx-agy-anime-plugins)** · **[🚀 快速开始](#快速开始)**

</div>

<br/>

> **把本机运行的每一个 AI 编程助手，都变成一座鲜活的 32 工位 2.5D 二次元大厂总部！实时围观 `Gemini (agy)`、`Codex`、`Claude`、`DeepSeek` 飙码测速与 JOJO 替身，更可直接进入全功能 Agent 工作台模式：自由「选人换装」、一键召唤四大模型真终端、亲眼看着新员工从大门口走上工位、点人或点目录零重复续聊原对话。**

## 🎬 15 秒总览亮点速览

> 实时 `128 t/s` 飙码测速 + Hooks & SSE 毫秒级工具动作（`📖 读代码` / `⌨️ 改代码` / `>_ 跑终端` / `🙋 等同意`） · 四大部门 JOJO 替身（`ゴゴゴ`） · **☀️ 晴空 → 🌇 日落阁楼 → 🌙 赛博夜班** 自动交替 · 四大组长二游纪念大厅 · 48h 玻璃 KPI 与完整对话直读

<p align="center">
  <img src="docs/demo-zh.webp" alt="AGY-Anime-Agents 15秒总览功能展示（中文版）" width="100%">
</p>

<p align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents/releases/download/v1.0.0/demo-15s-zh.mp4"><strong>▶ 观看 / 下载 15 秒高清 MP4 视频（1080p 全高清 · 30fps）</strong></a>
</p>

---

## ✨ 双版本均已上架 npm — 一键 `npx` 按需畅玩

两个版本共享原创 **32 工位 2.5D 二次元大厂地图（晴空 / 日落 / 赛博夜班）**、**四大看板娘全套动作立绘**、**60fps 零重叠寻路物理引擎**、**组长巡视与抓摸鱼剧场**、**JOJO 子代理替身（`ゴゴゴ`）** 与 **门前玻璃 KPI 看板**：

| 版本形态 | 一键 `npx` 启动命令 | 适用场景 | 核心亮点 |
| :--- | :--- | :--- | :--- |
| **⚡ Agent 交互工作台模式**<br/>[`agy-anime-agents`](https://www.npmjs.com/package/agy-anime-agents) `v2.0.0` | `npx agy-anime-agents` | **全功能多 AI 生产力驾驶舱**（日常一站式指挥 `agy` / `codex` / `claude` / `deepseek`） | **`▴` 点选角色出战** + **`🎭` 角色换装与抠图工坊** · 四大模型内嵌 `xterm.js` 真终端 · 派活后员工从**大门口走进工位**（`🚪 进门上工位`） · 点人/点目录原生续聊（`agy --conversation` / `codex resume` / `claude --resume`） · Git Worktree 隔离 · 空电脑直开 PC Shell · 21 工具 Anime Office MCP |
| **🧩 Antigravity 插件模式**<br/>[`agy-anime-plugins`](https://www.npmjs.com/package/agy-anime-plugins) `v1.0.0` | `npx agy-anime-plugins`<br/>*（或直接安装 [`agents-plugins/`](agents-plugins/) 为原生侧边栏插件）* | **零依赖 Antigravity 原生侧边栏 & 副屏/手机实时监工大屏** | 原生嵌入 Google Antigravity 侧边栏 / 辅助窗格（MCP App） · 零第三方运行时依赖 · Hooks + SSE `< 150ms` 毫秒级实时测速与工具动作 · 四大组长二游纪念大厅 · 48h `0.000000` 零误差玻璃 KPI · 手机扫码远程监工 |

```bash
# ⚡ 一键启动 v2 全功能交互式多模型 Agent 工作台（强烈推荐！）
npx agy-anime-agents

# 🧩 或一键启动 v1 零依赖 Antigravity 插件 / 轻量监工大屏版
npx agy-anime-plugins
```

---

## ⚡ 模式一：Agent 交互工作台模式（`npx agy-anime-agents`）

**披着 2.5D 二次元大厂外衣的真·多 AI 编程工作台。** 32 台电脑每个空工位都是实时启动台，地板上的每一位二次元员工都直连真实的 PTY 终端与原生会话 ID，让你像大厂架构总监一样同时调度四大模型并行开发。

![AGY-Anime-Agents v2 — 交互式多 AI Agent 工作台全景（大门口进门上工位、Gemini agy 与 Codex 双真终端、右侧方形头像切换栏、顶栏配额条与底部 4 张部门大卡片）](docs/v2-agent-workstation.webp)

### 🎬 Agent 模式实机功能巡礼

> **`▴` 选人花名册（自由挑角色出战）** → **`🎭` 角色换装工坊（色相换装 / 自定义抠图）** → **`+` 四大模型启动器（Gemini / Codex / Claude / DeepSeek + `续聊` 标签）** → **员工从右侧大门口走进工位（`🚪 进门上工位`）** → **Antigravity CLI 与 OpenAI Codex 双真终端实时切换** → **左侧 `🕘` 多模型历史对话侧边栏** → **☀️ 晴空 → 🌇 日落 → 🌙 赛博夜班一键切换**！

<p align="center">
  <img src="docs/v2-agent-demo.webp" alt="AGY-Anime-Agents v2 Agent 模式全功能实录动图" width="100%">
</p>

### 🧭 界面核心模块拆解（四宫格特写）

![AGY-Anime-Agents v2 — 四大核心交互面板特写：选人花名册、四模型启动与目录续聊、角色换装工坊、左侧多模型历史侧边栏与 Codex 真终端](docs/v2-agent-features.webp)

- **🎭 自由选人出战（`▴` 花名册）+ 二次元换装工坊（`🎭`）** *（上图左上 & 左下）*
  - 点击左下角 `+` 旁的 **`▴`**，直接在工位花名册中点选下一位上阵的二次元角色（**Gemini 异瞳猫娘**、**Claude 焦糖典籍少女**、**白龙娘前辈**、**深海鲸鱼女仆**，或你自己创建的专属角色）！
  - 点开 **`🎭 角色换装工坊`**，即可自由调整色相派生不同发色/配色分身、编辑人设口癖，或上传自己的二次元立绘（**BYOC**，自带浏览器端自动抠图）。
- **🚀 四大模型真终端一键启动 + 大门口走入工位动画** *（上图右上）*
  - 点击左下角 **`+`**，在 **Gemini (`agy`) / Codex / Claude / DeepSeek** 之间秒切，任选本地项目目录即可在右侧瞬间展开内置 **`@lydell/node-pty` + `xterm.js`** 真终端。
  - 当你敲下任务回车那一刻，一位全新二次元员工会头顶 **`🚪 进门上工位`**，从**右侧大门口平滑步入走廊、穿过部门玻璃门坐上空工位**开始敲键盘！
- **🔁 点人 / 点目录原对话无缝续聊（绝不重复开新会话）** *（上图右上 & 右下）*
  - 自动关联 `agy`（`conversation_summaries.db`）、Codex（`state_5.sqlite`）与 Claude Code（`~/.claude/projects/`）真实会话 ID。
  - 无论**直接点击地板上的人物**、点击 `+` 目录下方的 **`🟢 继续聊 / 续聊`** 标签，还是点开左上角 **`🕘` 多模型历史对话侧边栏**，都会原生续接原会话（`agy --conversation` / `codex resume` / `claude --resume`）；已在运行中的终端直接切回聚焦，彻底杜绝重复目录。
- **⚡ 清爽在岗地板（`⚡ 仅看活跃` ↔ `🕘 48h全部`）+ 底部 4 张部门大卡片**
  - 默认只在地板展示活跃/在岗员工，32 工位一眼清爽（顶部一键可切回近 48h 全员视图）；顶栏实时配额条（`Gemini 98% / 3P 43%`）、门前玻璃 KPI 看板与**底部 4 张部门大卡片**始终精确汇总近 48h Token 与花费。
- **🌿 独立 Git Worktree 并行隔离 & 点击空电脑直开 PC Shell**
  - 启动时一键勾选 `🌿`，自动在隔离的 `anime/*` Git Worktree 中并行开发；关闭时自动检测未提交改动，贴心提供 **暂存分支（Park WIP）/ 保留目录（Keep）/ 清理（Remove）** 三选一确认。
  - 点击 32 工位中任意一台空闲电脑，即可在该工位直接拉起对应分区模型 CLI，或一键打开宿主机终端（`$SHELL`）。
- **🤝 Anime Office MCP（21 个多 Agent 双向协同工具）+ 原生 `agy` 上下文血条**
  - 同时向 `agy` / `claude` / `codex` 注入独立可吊销 Token 的 MCP 工具（组级权限可设 `关闭` / `只读` / `完全控制`），支持 `list_agents`、`launch_agent`（跨四大引擎互相拉起帮手）、`read_agent_terminal`、`send_message`（小人亲自走过去交接并弹出 Galgame 对话框！）与 PC Shell 操控。
  - 通过会话级 `--settings` 临时注入 `statusLine` 桥接（**绝不污染你的 `~/.gemini/antigravity-cli/settings.json`**），实时呈现每个工位的 Context 血条、账号配额条、待审批闪烁提醒与子代理 JOJO 替身。
- **🎧 WebAudio 提示音、程序化办公室电台 & Token 鉴权手机远程操控**
  - 内置完工/审批清脆提示音、Lo-Fi / 8-bit 程序化办公室电台、持久化 `~/.anime-agents/standalone-token` 鉴权（无 `?token=` 自动降级只读观战）、Tailscale `--allowed-host` 与手机端左右滑动切换大厂 / 终端。

---

## 🌅 实时日夜三时段场景更替

像素级对齐的 **三时段大厂地图** 会随你的真实系统时钟自然流转，也可以在顶栏一键锁定心仪氛围：**☀️ 晴空大厂（`06:00–17:00`）** → **🌇 日落阁楼（`17:00–20:00`，暖金斜阳 + 氛围彩灯）** → **🌙 赛博夜班（`20:00–06:00`，星空天际线 + 霓虹屏幕光效）**：

![AGY-Anime-Agents — 实时日夜三时段更替全景（晴空大厂 06:00-17:00 / 日落阁楼 17:00-20:00 / 赛博夜班 20:00-06:00）](docs/v2-day-night.webp)

---

## 🧩 模式二：Antigravity 原生插件与监工模式（`npx agy-anime-plugins`）

如果你更喜欢**零依赖、极致轻量的 Google Antigravity 原生侧边栏插件**，或想在副屏/手机上 24 小时无感监工，**`agy-anime-plugins`（`v1.0.0`）** 完整归档于 [`agents-plugins/`](agents-plugins/) 目录，内置预构建的单文件 MCP App（`dist/app.html`），零第三方运行时依赖、监控零 Token 消耗。

![Anime Agents 插件版 — 18角色高密度晴空大厂全景（实时TPS、4只JOJO替身、圆桌协作与门前玻璃KPI看板）](docs/hq-sunny.webp)

### ✨ 插件版核心特性

- **Google Antigravity 原生 MCP App**：无需 VS Code，直接嵌入 Antigravity 左侧边栏（全屏视图）或右侧辅助窗格 `+` 菜单，对话中输入 `/anime-office` 即可秒开。
- **Hooks 优先 + SSE 毫秒级动作联动（`< 150ms`）**：实时监听 `SessionStart` / `PreInvocation` / `PreToolUse` / `PostToolUse` / `PermissionRequest` / `Stop` 钩子与本地会话轨迹，头顶气泡与状态徽章瞬间切换零闪烁。
- **全 4 平台真实实时 TPS（`t/s`）与冒火狂敲**：基于各平台真实轮次耗时与输出/推理 Token 计算真实语速，高速爆发自动点燃火焰光环狂敲键盘。
- **近 12h 最活跃子代理 JOJO 替身（`ゴゴゴ`）**：自动识别每个部门最活跃的子代理，在替身使者背后召唤专属配色发光替身灵体。
- **4 位 Q 版巡视组长 + 抓摸鱼多角色联动剧场**：完工员工自动离桌前往街机休息室、中庭或咖啡吧歇息；4 位组长巡视投喂咖啡/红茶，并上演「发现摸鱼 → 同伴装忙 → 面对面训话 → 抱头冲回工位」完整剧场！
- **48h 精确对账（误差 `0.000000`）+ 智能闹钟/卡死区分**：门前玻璃 KPI 看板与顶栏总额严格一致，精准区分健康倒计时（`⏳`）与真正超时卡死任务（`🚨 逾期`）。

![Anime Agents 插件版 — 赛博夜班全景](docs/hq-cyber.webp)

### 🎭 四大正统 AI 娘组长动态纪念大厅

点击顶部部门页签或大厂里巡视的 Q 版组长，即可进入专属二游纪念大厅，一览本部门 8 工位实时状态、48h 账单与缓存命中率，还能查看完整对话或让她用角色口吻实时口头汇报：

![Anime Agents — 四大正统 AI 娘组长动态纪念大厅（Gemini、DeepSeek、Claude、Codex）](docs/lead-lobbies.webp)

---

## 🤖 支持的四大 AI 员工

| 部门 | 正统二次元形象 | 自动探测与支持启动的引擎 | 实时能力与指标 |
| :--- | :--- | :--- | :--- |
| **Gemini 组** | **Gemini 娘** *（双子星异瞳猫娘）* | Antigravity App & CLI（`agy`，`~/.gemini/antigravity/`）+ Hooks | 真终端启动 & `agy --conversation` 续聊、上下文/配额血条、48h Token/花费、实时 TPS、定时倒计时、JOJO 替身 |
| **Codex 组** | **白龙娘前辈** *（银发白龙娘）* | OpenAI Codex Desktop & CLI（`codex`，`~/.codex/sessions/`、`state_5.sqlite`） | 真终端启动 & `codex resume` 续聊、48h Token/花费、实时 TPS、工具动作、进门上工位 |
| **Claude 组** | **Claude 娘** *（焦糖橙发雏菊典籍少女）* | Claude Code（`claude`，`~/.claude/projects/`） | 真终端启动 & `claude --resume` 续聊、48h Token/花费、实时 TPS、工具动作、进门上工位 |
| **DeepSeek 组** | **小肥鱼** *（深海靛蓝鲸鱼女仆）* | DeepSeek CLI / DSH / OpenCode | 真终端启动、48h Token/花费、实时 TPS、工具动作 |

> **Windows 说明**：Windows 11 下已原生支持自动识别 npm 全局安装的 `.cmd` / `.bat` shim 及 `.exe` 可执行文件，工作台内通过 PTY 启动的员工与 macOS / Linux 完全一致；由于 Windows 没有 `ps` 命令，外部进程雷达仅支持 macOS / Linux（外部启动的会话依然会通过本地轨迹文件正常扫描显示）。

---

## 🚀 快速开始

需要 **Node.js `>= 20`**，并安装任意一个支持的本地 AI CLI（[Antigravity CLI `agy`](https://antigravity.google/docs/getting-started)、`codex`、`claude` 或 `deepseek`）。

### 方式一：一键启动 v2 Agent 交互工作台（推荐）

```bash
# 零安装直接从 npm 官方源运行
npx agy-anime-agents

# 国内网络较慢时，可使用淘宝 npmmirror 镜像加速
npx --registry=https://registry.npmmirror.com agy-anime-agents

# 抢先体验 main 最新版（已含 Windows 11 .cmd/.bat 修复与新版办公室电台 BGM）
npx github:CloudOceanJohn/Anime-Agents

# 指定端口或搭配 Tailscale / 局域网远程访问
npx agy-anime-agents --port 18920 --allowed-host my-mac.my-tailnet.ts.net
```

### 方式二：一键启动 v1 Antigravity 插件 / 轻量监工版

```bash
# 零运行时依赖，一键启动独立浏览器监工大屏
npx agy-anime-plugins
```

如需将其安装为 **Google Antigravity 原生侧边栏插件**（[`agents-plugins/`](agents-plugins/) 已内含预构建的 `dist/app.html`，免编译开箱即用）：

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git /tmp/Anime-Agents
cp -R /tmp/Anime-Agents/agents-plugins ~/.gemini/config/plugins/agy-anime-office
```

安装后在 Antigravity 左侧边栏或右侧辅助窗格 `+` 菜单点击 **「AGY-Anime-Agents」**，或在对话中输入 `/anime-office` 即可打开。

### 方式三：本地源码开发与测试

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git
cd Anime-Agents
npm install
npm run build
npm test
npm start
```

---

## 📱 手机扫码远程操控与监工

点击顶栏 **📱 手机** 即可生成带 Token 鉴权的专属二维码，躺在沙发上也能实时看工位、审权限、切终端：

- **同 Wi-Fi 局域网**：扫码秒连、零配置
- **Tailscale / ZeroTier**：私网直连安全操控（支持 `--allowed-host`）
- **一键 Cloudflare 临时公网隧道**：出门在外 4G/5G 也能实时查看大厂状态
- **手机端丝滑分屏**：左右滑动即可在 2.5D 二次元大厂与实时终端间自由切换

---

## 🔒 隐私与安全承诺

- **100% 本地运行**：仅读取本地公开会话轨迹、只读 SQLite 元数据与本地进程信息，**绝不读取**任何 `auth.json`、OAuth Token、Cookie 或隐私凭证。
- **监控零额度消耗**：大厂巡视、TPS 测速、玻璃 KPI 看板与 JOJO 替身均**消耗 0 API Token**；仅在你主动操作终端或请求角色口头汇报时才触发模型调用。
- **Token 分级鉴权**：持久化 `~/.anime-agents/standalone-token` 严格区分带 `?token=` 的完全控制权限与无 Token 的只读观战模式；每个 Agent 的 MCP Token 独立隔离且可随时吊销。
- **零侵入 `agy` 集成**：通过会话级 `--settings` 临时桥接 `statusLine`，绝不修改你的 `~/.gemini/antigravity-cli/settings.json`。

---

## 📁 仓库目录结构

```text
├── bin/               # CLI 入口 (agy-anime-agents.mjs) 与每 Agent 独立 stdio MCP 桥接
├── server/            # HTTP + WS 服务器、PTY 引擎、多模型运行时、Worktree、PC Shell、Office MCP
├── scripts/           # Web 构建脚本、agy 会话级 statusLine 桥接与 Hooks 桥接
├── web/               # 2.5D 二次元大厂引擎 + xterm.js 终端抽屉 + 花名册/换装/电台/移动端 UI
├── assets/            # 3时段大厂总部地图、逐排遮挡层与 4 大看板娘完整动作套组
├── docs/              # 极速加载高清 WebP 图集与中英文动态演示
├── tests/             # 端到端自动化测试套件（鉴权、PTY、Worktree、多模型、续聊去重、Office MCP）
└── agents-plugins/    # 独立发布的 v1.0.0 Antigravity MCP App 插件包 (npm: agy-anime-plugins)
```

---

## 📄 开源协议

[MIT](LICENSE)
