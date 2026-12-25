<h1 align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents">
    <img src="../docs/banner.webp" alt="Anime Agents" width="760">
  </a>
</h1>

<div align="center">

[![version](https://img.shields.io/badge/version-v1.0.0-6366f1?style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/releases)
[![Antigravity](https://img.shields.io/badge/Antigravity-原生%20MCP%20App-0ea5e9?style=flat)](#方式一antigravity-原生插件推荐)
[![npm](https://img.shields.io/npm/v/agy-anime-plugins?logo=npm&color=ec4899&style=flat)](https://www.npmjs.com/package/agy-anime-plugins)
[![stars](https://img.shields.io/github/stars/CloudOceanJohn/Anime-Agents?logo=github&color=0183ff&style=flat)](https://github.com/CloudOceanJohn/Anime-Agents/stargazers)
[![license](https://img.shields.io/github/license/CloudOceanJohn/Anime-Agents?color=0183ff&style=flat)](LICENSE)

</div>

<div align="center">
<a href="README.md">🌐 English</a> • <a href="https://www.npmjs.com/package/agy-anime-plugins">📦 npm</a> • <a href="https://www.npmjs.com/package/agy-anime-agents">⚡ v2 Agent 工作台版</a> • <a href="#快速开始">🚀 快速开始</a> • <a href="#核心特性">✨ 核心特性</a> • <a href="#支持的-ai-员工">🎭 四大部门</a>
</div>

<br/>

**Anime Agents（`AGY-Anime-Agents`）** 是一款原生支持 **Google Antigravity** 与独立浏览器的**二次元大厂多 AI 监工总部**。无需 VS Code、零运行时第三方依赖，一键将本机正在运行的 **Antigravity (Gemini)、OpenAI Codex、Claude Code、DeepSeek** 全部可视化为 32 工位二次元大厂员工：实时敲键盘、显示真实 `t/s` 输出速率与工具动作（`📖 读代码` / `⌨️ 改代码` / `🖥️ 跑终端` / `🙋 等同意`）、为近 12h 最活跃子代理召唤 **JOJO 替身（`ゴゴゴ`）**，并在任务卡住或定时闹钟逾期时第一时间高亮提醒。

![Anime Agents 18角色高密度晴空大厂全景（实时TPS、4只JOJO替身、圆桌协作与玻璃KPI看板）](../docs/hq-sunny.webp)

## 🎬 15 秒功能亮点速览

> 实时 `128 t/s` 测速 + Hooks+SSE 动作切换（`📖`/`⌨️`/`>_`/`🙋`） · 四大部门 JOJO 替身（`ゴゴゴ`） · **☀️ 晴空 → 🌇 日落阁楼 → 🌙 赛博夜班** 日夜交替 · 四大组长二游纪念大厅 · 48h 玻璃 KPI 拆解与详情抽屉

<p align="center">
  <img src="../docs/demo-zh.webp" alt="Anime Agents 15秒功能展示（中文版）" width="100%">
</p>

<p align="center">
  <a href="https://github.com/CloudOceanJohn/Anime-Agents/releases/download/v1.0.0/demo-15s-zh.mp4"><strong>▶ 观看 / 下载 15 秒高清 MP4 视频（1080p 全高清 · 30fps）</strong></a>
</p>

## 核心特性

- **4 部门 × 8 台真实电脑 = 32 工位二次元大厂**：Gemini、DeepSeek、Claude、Codex 四大独立分区 + 固定工位防抢座 + 逐排 2.5D 桌面遮挡（手落键盘、脚藏桌下、零重叠零穿墙）。
- **Hooks 优先 + SSE 毫秒级工具动作联动（`< 150ms`）**：监听生命周期钩子（`SessionStart` / `PreInvocation` / `PreToolUse` / `PostToolUse` / `PermissionRequest` / `Stop`）与本地会话轨迹，头顶气泡与全息浮标瞬间切换 `📖 读文件`、`⌨️ 改代码`、`🖥️ 跑终端`、`🌐 查资料 / ⚡ 唤替身`、`🙋 等你点同意！`。
- **全 4 平台真实实时 TPS（`t/s`）测速**：基于各平台真实轮次时间戳与 `output_tokens`（含推理 Token）精确计算输出速度，高速输出自动触发冒火狂敲动画。
- **近 12h 最活跃子代理 JOJO 替身特效（`ゴゴゴ`）**：自动识别每个部门近半天最活跃的子代理，在替身使者背后召唤唯一一位半透明发光替身灵体（按类型匹配光环色彩与漫画 `ゴゴゴ` 特效）。
- **门前手绘二次元玻璃 KPI 看板 & 48h 精确对账**：四大部门玻璃护栏直挂实时 KPI 看板，展示部门总 Token 与核心组员/子进程拆解，顶栏总额与 4 位组长之和误差恒为 `0.000000`。
- **4 位 Q 版巡视组长 + 抓摸鱼多角色联动小剧场**：完工组员自动离桌去街机休息室、中庭或咖啡吧歇息；4 位组长巡视工位、投喂咖啡/红茶、并触发「发现摸鱼 → 同伴装忙 → 面对面训话 → 抱头跑回工位」完整联动剧情。
- **随真实时间自动切换大厂天色**：`06–17 ☀️ 晴空大厂` → `17–20 🌇 日落阁楼` → `20–06 🌙 赛博夜班`，也可一键手动锁定场景。
- **内置完整原对话直读、角色口吻汇报 & 角色工坊（BYOC）**：点选任意组长或组员即可查看完整实时对话、置顶原会话/终端一键续接、自由改名与上传自定义二次元立绘（自带浏览器自动抠图）。
- **手机扫码远程监工**：一键开启带 Token 鉴权的手机远程入口（支持同 Wi-Fi 局域网、ZeroTier / Tailscale 与可选 Cloudflare 临时公网隧道）。

![Anime Agents 赛博夜班全景](../docs/hq-cyber.webp)

### 🎭 四大正统 AI 娘组长动态纪念大厅

点击顶部部门页签或大厂里巡视的 Q 版组长，即可进入对应部门的二游纪念大厅，一览 8 工位实时状态、48h 账单缓存率与角色专属口吻对话：

![Anime Agents 四大组长动态大厅](../docs/lead-lobbies.webp)

## 支持的 AI 员工

| 部门 | 正统二次元形象 | 自动探测来源 | 实时指标 |
| :--- | :--- | :--- | :--- |
| **Gemini 组** | 双子星异瞳猫娘（Gemini 娘） | Antigravity App & CLI + Hooks | 48h Token/花费、实时 TPS、定时倒计时、子代理替身、完整对话 |
| **Codex 组** | 银发白龙娘（GPT 娘） | Codex Desktop & CLI (`~/.codex/`) | 48h Token/花费、实时 TPS、工具动作、终端一键续接 |
| **Claude 组** | 焦糖橙发雏菊典籍少女（Claude 娘） | Claude Code (`~/.claude/`) | 48h Token/花费、实时 TPS、工具动作、终端一键续接 |
| **DeepSeek 组** | 深海靛蓝鲸鱼女仆（小肥鱼） | DeepSeek CLI / DSH / OpenCode | 48h Token/花费、实时 TPS、工具动作 |

## 快速开始

### 方式一：Antigravity 原生插件（推荐）

仓库内已包含预构建好的 `dist/app.html`，克隆进全局插件目录即可直接使用：

```bash
git clone https://github.com/CloudOceanJohn/Anime-Agents.git ~/.gemini/config/plugins/agy-anime-office
```

安装后在 Antigravity 左侧边栏或右侧边栏 `+` 菜单点击 **「AGY-Anime-Agents」**，或在对话中输入 `/anime-office` 即可打开。

### 方式二：独立网页 / `npx` 一键启动

需要 Node.js `>= 20`（零第三方运行时依赖）：

```bash
# 零安装一键从 npm 官方源启动插件 / 轻量监工版
npx agy-anime-plugins

# 如需 v2 全功能交互式多模型真终端工作台，请运行：
npx agy-anime-agents

# 或从本地克隆仓库直接启动
git clone https://github.com/CloudOceanJohn/Anime-Agents.git
cd Anime-Agents
node bin/agy-anime-agents.mjs
```

## 隐私与安全

- **100% 本地只读探测**：仅读取本地公开会话轨迹与进程信息，绝不读取任何 `auth.json`、OAuth Token、Cookie 或隐私凭证。
- **监控零额度消耗**：看板刷新、TPS 测速、KPI 统计与 JOJO 替身均不消耗任何 API 额度；仅在你主动点击角色对话或口头汇报时才触发请求。

## 开源协议

[MIT](LICENSE)
