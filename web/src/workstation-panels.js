/**
 * AGY-Anime-Agents v2 Workstation UI Panels — 1:1 Pixel-Agents Interaction Model
 * paired with our full 2.5D Anime HQ art, characters, and random animations:
 *
 *  - Left-docked collapsible ConversationSidebar (Recent across all + per-Directory + Settings foot)
 *  - Top-left floating Sidebar Toggle + Zoom Controls (- / 100% / +)
 *  - Bottom-left floating BottomToolbar:
 *      [ + | ▲ ] dual launcher (click `+` -> Directory LaunchDrawer; click directory row -> 1-click launch!;
 *      hover row -> 🌿 Worktree launch & ✏️ edit; click `▲` -> horizontal Character Roster picker)
 *      + 🏠 装修 + 📻 电台 + ⚙️ 设置
 *  - Right-edge vertical AgentCardBar (doubles as TerminalDrawer tabs!) + TerminalHideRibbon (▶/◀)
 *  - Right-docked pure xterm.js TerminalDrawer (resizer, drag/drop files, quick keys, CJK composer)
 *  - Free Desk Quick Popover (Launch `agy` / Open PC Shell), Decor Editor, Roster Studio, V2 Settings,
 *    Worktree Decision Modal, First-Run Intro, Tutorial Checklist, and Office MCP VN Message Theater
 */
import { RADIO_MOODS } from './audio-engine.js';

const PROVIDER_LIST = [
  { id: 'agy', label: 'Gemini', cli: 'agy', icon: '✦', persona: 'gemini' },
  { id: 'codex', label: 'Codex', cli: 'codex', icon: '🐉', persona: 'gpt' },
  { id: 'claude', label: 'Claude', cli: 'claude', icon: '☕', persona: 'claude' },
  { id: 'deepseek', label: 'DeepSeek', cli: 'deepseek', icon: '🐋', persona: 'deepseek' },
];

const PERSONA_TO_CLI_NAME = {
  gemini: 'Gemini (agy)',
  gpt: 'Codex CLI',
  claude: 'Claude Code',
  deepseek: 'DeepSeek',
};

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgoShort(ts) {
  if (!ts) return '';
  const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (sec < 60) return '刚刚';
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

function buildDirectoryRows(v2) {
  const settings = v2?.v2Settings || {};
  const dirs = v2?.directories || [];
  const rows = [];
  const norm = (p) => String(p || '').replace(/\/+$/, '');
  const startNorm = norm(v2?.startDir);
  const savedMatchingStart = startNorm ? dirs.find((d) => norm(d.path) === startNorm) : null;

  if (settings.showStartDirectory && v2?.startDir) {
    if (savedMatchingStart) {
      rows.push({
        ...savedMatchingStart,
        isStart: true,
        isGitRepo: Boolean(savedMatchingStart.isGitRepo ?? v2.startDirIsGit),
        currentBranch: savedMatchingStart.currentBranch || v2.startDirBranch || '',
      });
    } else {
      rows.push({
        id: '__start__',
        name: v2.startDirName || '当前目录',
        path: v2.startDir,
        area: 'gemini',
        isStart: true,
        isGitRepo: Boolean(v2.startDirIsGit),
        currentBranch: v2.startDirBranch || '',
        defaultCharacterId: '',
        defaultModel: '',
        autoWorktree: false,
      });
    }
  }
  for (const d of dirs) {
    if (savedMatchingStart && d.id === savedMatchingStart.id) continue;
    rows.push(d);
  }
  return rows;
}

export function renderQuotaPills(v2) {
  const groups = v2?.usage?.groups || [];
  if (groups.length === 0) return '';
  const pills = [];
  for (const g of groups.slice(0, 2)) {
    const weekly = g.buckets?.find((b) => b.window === 'weekly') || g.buckets?.[0];
    const h5 = g.buckets?.find((b) => b.window === '5h');
    const shortName = g.name.toLowerCase().includes('gemini') ? 'Gemini' : '3P';
    const pct5h = h5 ? Math.round((h5.remaining_fraction ?? 1) * 100) : null;
    const pctWk = weekly ? Math.round((weekly.remaining_fraction ?? 1) * 100) : null;
    const pct = pct5h ?? pctWk ?? 100;
    const cls = pct <= 15 ? 'crit' : pct <= 40 ? 'warn' : 'ok';
    pills.push(`
      <div class="quota-pill ${cls}" title="${esc(g.name)} — 5h: ${pct5h ?? '--'}% · 周额度: ${pctWk ?? '--'}%${weekly?.description ? `\n${weekly.description}` : ''}">
        <span class="qp-lbl">${shortName}</span>
        <div class="qp-bar"><i style="width:${pct}%;"></i></div>
        <span class="qp-val">${pct}%</span>
      </div>
    `);
  }
  return `<div class="quota-strip" id="btn-refresh-quota" title="点击刷新 Antigravity 配额">${pills.join('')}</div>`;
}

/** Left-docked collapsible Conversation Sidebar (mirrors pixel-agents ConversationSidebar.tsx) */
export function renderConversationSidebar(state, getSprite) {
  if (!state.convSidebarOpen || state.readOnly || state.noTerminal) return '';
  const v2 = state.v2 || {};
  const dirRows = buildDirectoryRows(v2);
  const agents = v2.managedAgents || [];
  const recentsByDir = v2.recentConversationsByDir || {};
  const roster = v2.roster || [];
  const charById = new Map(roster.map((c) => [c.id, c]));
  const query = (state.convSidebarSearch || '').trim().toLowerCase();

  const runningByConvId = new Map(agents.filter((a) => a.conversationId).map((a) => [a.conversationId, a]));

  // Top "Recent" across every directory (running agents + newest 5 transcripts)
  const recentCombined = [];
  for (const ag of agents) {
    recentCombined.push({
      runningAgent: ag,
      conversationId: ag.conversationId || ag.id,
      title: ag.title || 'New conversation',
      dirName: ag.directoryName,
      cwd: ag.baseCwd || ag.cwd,
      personaId: ag.personaId,
      characterId: ag.characterId,
      updatedAt: ag.lastActivityAt || ag.createdAt,
    });
  }
  for (const c of v2.recentConversationsAll || []) {
    if (runningByConvId.has(c.conversationId)) continue;
    const matchDir = dirRows.find((d) => c.cwd && (c.cwd === d.path || c.cwd.startsWith(d.path + '/')));
    recentCombined.push({
      runningAgent: null,
      conversationId: c.conversationId,
      provider: c.provider || 'agy',
      title: c.title,
      dirName: matchDir?.name || (c.cwd ? c.cwd.split('/').pop() : 'Antigravity'),
      cwd: c.cwd || v2.startDir,
      personaId: c.personaId || 'gemini',
      characterId: c.characterId || '',
      updatedAt: c.updatedAt,
    });
  }

  const filterItem = (it) =>
    !query ||
    String(it.title || '').toLowerCase().includes(query) ||
    String(it.dirName || '').toLowerCase().includes(query) ||
    String(it.conversationId || '').toLowerCase().includes(query);

  const topRecent = recentCombined.filter(filterItem).slice(0, 5);

  const renderConvRow = (item, showDirSub = false) => {
    const ch = charById.get(item.characterId);
    const persona = ch?.basePersona || item.personaId || 'gemini';
    const ava = getSprite(persona, 'avatar-0') || getSprite(persona, 'chibi-hero');
    const filterStyle = ch ? `filter:hue-rotate(${ch.hueRotate || 0}deg) saturate(${ch.saturate ?? 100}%);` : '';
    const ag = item.runningAgent;
    const prov = ag?.provider || item.provider || (persona === 'gpt' ? 'codex' : persona === 'claude' ? 'claude' : persona === 'deepseek' ? 'deepseek' : 'agy');
    const provIcon = prov === 'codex' ? '🐉' : prov === 'claude' ? '☕' : prov === 'deepseek' ? '🐋' : '✦';
    const dotCls = ag ? (ag.toolConfirmationPending ? 'perm' : ag.state === 'working' ? 'work' : ag.state === 'ready' ? 'ready' : ag.state === 'error' ? 'err' : 'idle') : '';
    return `
      <button class="cs-row ${ag ? 'is-running' : ''}"
              ${ag ? `data-focus-terminal="${esc(ag.ptyId)}"` : `data-resume-conv="${esc(item.conversationId)}" data-resume-provider="${esc(prov)}" data-resume-cwd="${esc(item.cwd)}" data-resume-char="${esc(item.characterId || '')}"`}
              title="${ag ? `点击切换到 ${esc(ag.nickname)} 正在进行的终端继续聊` : `点击原会话直接续聊 (${prov})：${esc(item.title)}`}">
        <img class="cs-ava" src="${ava}" alt="" style="${filterStyle}" />
        <div class="cs-row-main">
          <div class="cs-row-title">${provIcon} ${esc(item.title)}</div>
          ${showDirSub ? `<div class="cs-row-sub">${esc(item.dirName)}</div>` : ''}
        </div>
        ${ag
          ? `<span class="ws-dot ${dotCls}" style="position:static;flex-shrink:0;"></span>`
          : `<span class="cs-row-time">${timeAgoShort(item.updatedAt)}</span>`}
      </button>
    `;
  };

  return `
    <aside class="ws-conv-sidebar" data-testid="conversation-sidebar">
      <div class="cs-head">
        <span>🕘 对话历史</span>
        <button class="ws-icon-btn" id="btn-close-conv-sidebar" title="收起侧边栏">✕</button>
      </div>
      <div class="cs-search-wrap">
        <input class="ws-inp cs-search-inp" id="input-sidebar-search" placeholder="搜索对话或目录..." value="${esc(state.convSidebarSearch || '')}" />
      </div>

      <div class="cs-scroll">
        ${dirRows.length === 0 ? `
          <div class="cs-empty-box">
            <div style="font-size:24px;margin-bottom:6px;">🕘</div>
            <div style="font-weight:800;color:#e2e8f0;margin-bottom:4px;">暂无目录记录</div>
            <div style="font-size:11.5px;color:#94a3b8;margin-bottom:10px;">添加项目目录后，对应历史对话会自动出现在这里，点击即可原角色续接。</div>
            <button class="btn primary" id="btn-sidebar-add-dir">+ 添加目录</button>
          </div>
        ` : `
          <div class="cs-group">
            <div class="cs-group-title">✨ 最近活跃 (Recent)</div>
            <div class="cs-group-list">
              ${topRecent.length > 0 ? topRecent.map((it) => renderConvRow(it, true)).join('') : '<div class="cs-muted">暂无最近对话</div>'}
            </div>
          </div>

          ${dirRows.map((d) => {
            const expanded = state.convExpandedDirId === d.id;
            const liveInDir = agents.filter((a) => a.directoryId === d.id || a.baseCwd === d.path);
            const pastInDir = (recentsByDir[d.id] || []).filter((c) => !runningByConvId.has(c.conversationId));
            const allInDir = [
              ...liveInDir.map((ag) => ({
                runningAgent: ag,
                conversationId: ag.conversationId || ag.id,
                title: ag.title || 'New conversation',
                dirName: d.name,
                cwd: d.path,
                personaId: ag.personaId,
                characterId: ag.characterId,
                updatedAt: ag.lastActivityAt,
              })),
              ...pastInDir.map((c) => ({
                runningAgent: null,
                conversationId: c.conversationId,
                provider: c.provider || 'agy',
                title: c.title,
                dirName: d.name,
                cwd: c.cwd || d.path,
                personaId: c.personaId,
                characterId: c.characterId,
                updatedAt: c.updatedAt,
              })),
            ].filter(filterItem);

            return `
              <div class="cs-dir-acc ${expanded ? 'open' : ''}">
                <button class="cs-dir-toggle" data-toggle-sidebar-dir="${esc(d.id)}">
                  <span class="cs-arrow">${expanded ? '▾' : '▸'}</span>
                  <span class="cs-dir-lbl">${esc(d.name)}</span>
                  ${d.isStart ? '<span class="ws-tag-host">host</span>' : ''}
                  <span class="cs-dir-cnt">${allInDir.length}</span>
                </button>
                ${expanded ? `
                  <div class="cs-group-list">
                    ${allInDir.length > 0
                      ? allInDir.slice(0, 8).map((it) => renderConvRow(it, false)).join('')
                      : '<div class="cs-muted">该目录暂无历史对话</div>'}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        `}
      </div>

      <div class="cs-foot">
        <button class="cs-foot-btn" id="btn-sidebar-settings">⚙️ 工作台设置</button>
      </div>
    </aside>
  `;
}

/** Top-left floating Sidebar toggle + Zoom Controls (mirrors pixel-agents ZoomControls + sidebar button) */
export function renderTopLeftControls(state) {
  const pct = Math.round((state.stageZoom || 1) * 100);
  return `
    <div class="ws-topleft-controls">
      ${!state.readOnly && !state.noTerminal ? `
        <button class="ws-ctrl-sq ${state.convSidebarOpen ? 'active' : ''}" id="btn-toggle-conv-sidebar" title="展开/收起历史对话侧边栏">🕘</button>
      ` : ''}
      <div class="ws-zoom-stack">
        <button class="ws-ctrl-sq" id="btn-zoom-in" title="放大二次元大厂">+</button>
        <button class="ws-ctrl-sq ws-zoom-pct" id="btn-zoom-reset" title="重置缩放到 100%">${pct}%</button>
        <button class="ws-ctrl-sq" id="btn-zoom-out" title="缩小二次元大厂">−</button>
      </div>
    </div>
  `;
}

/** Bottom-left floating Pixel-Agents-style Toolbar + Upward Roster Picker + Upward 1-Click Directory Drawer */
export function renderFloatingBottomToolbar(state, getSprite) {
  const v2 = state.v2 || {};
  const roster = v2.roster || [];
  const models = v2.models || [];
  const settings = v2.v2Settings || {};
  const dirRows = buildDirectoryRows(v2);
  const readOnly = Boolean(state.readOnly);
  const noTerm = Boolean(state.noTerminal);
  const pickedChar = state.pickedRosterCharId ? roster.find((c) => c.id === state.pickedRosterCharId) : null;
  const providers = v2.providers || {};
  const activeProv = state.launchDraft?.provider || 'agy';
  const activeProvMeta = PROVIDER_LIST.find((p) => p.id === activeProv) || PROVIDER_LIST[0];
  const activeProvInfo = providers[activeProv] || (activeProv === 'agy' ? v2.agyInfo : null) || {};
  const provBadgeTxt = activeProvInfo.installed
    ? `${activeProvMeta.cli}${activeProvInfo.version ? ` ${activeProvInfo.version}` : ''}`
    : (activeProv === 'deepseek' && providers.agy?.installed ? 'via agy' : `未安装 ${activeProvMeta.cli}`);

  const rosterBarHtml = state.rosterBarOpen && !readOnly && !noTerm ? `
    <div class="ws-float-roster" data-testid="character-picker">
      <div class="wfr-head">
        <span>🎭 点选角色后再选目录即可派她出战</span>
        <button class="ws-link-btn" id="btn-roster-open-studio">编辑花名册 ›</button>
      </div>
      <div class="wfr-cards">
        ${roster.map((c) => {
          const ava = getSprite(c.basePersona, 'avatar-0') || getSprite(c.basePersona, 'chibi-hero');
          const active = state.pickedRosterCharId === c.id;
          return `
            <div class="wfr-card ${active ? 'active' : ''}" data-pick-roster-char="${esc(c.id)}" title="点击选定 ${esc(c.name)} 并选择开工目录">
              <button class="wfr-edit" data-open-edit-char="${esc(c.id)}" title="编辑此角色">✏️</button>
              <img src="${ava}" alt="" style="filter:hue-rotate(${c.hueRotate || 0}deg) saturate(${c.saturate ?? 100}%);" />
              <div class="wfr-name">${esc(c.accessory || '')} ${esc(c.name)}</div>
            </div>
          `;
        }).join('')}
        <button class="wfr-card wfr-new" id="btn-roster-add-new" title="创建新的二次元角色">
          <div class="wfr-new-plus">+</div>
          <div class="wfr-name">新建角色</div>
        </button>
      </div>
    </div>
  ` : '';

  const launchDrawerHtml = state.launchDrawerOpen && !readOnly && !noTerm ? `
    <div class="ws-float-launch-drawer">
      ${pickedChar ? `
        <div class="wfl-pick-banner">
          <img src="${getSprite(pickedChar.basePersona, 'avatar-0') || ''}" alt=""
               style="filter:hue-rotate(${pickedChar.hueRotate || 0}deg) saturate(${pickedChar.saturate ?? 100}%);" />
          <span>为 <b>${esc(pickedChar.name)}</b> 选择开工目录</span>
          <button class="ws-icon-btn" id="btn-clear-roster-pick" title="取消角色锁定">✕</button>
        </div>
      ` : ''}

      <div class="wfl-provider-bar" title="选择要召唤的真实 AI CLI 引擎">
        ${PROVIDER_LIST.map((p) => {
          const pInfo = providers[p.id] || {};
          const inst = Boolean(pInfo.installed || (p.id === 'deepseek' && providers.agy?.installed));
          return `
            <button class="wfl-prov-btn ${activeProv === p.id ? 'active' : ''}" data-pick-provider="${p.id}"
                    title="${esc(p.label)} (${pInfo.installed ? `已安装 ${p.cli} ${pInfo.version || ''}` : (p.id === 'deepseek' ? '通过 agy 驱动 DeepSeek 角色' : `未检测到 ${p.cli}`)})">
              <span class="wfl-prov-dot ${inst ? 'ok' : 'off'}"></span>
              <span>${p.icon} ${p.label}</span>
            </button>
          `;
        }).join('')}
      </div>

      <button class="wfl-add-dir-row" id="btn-open-add-dir">
        <span>+ 添加项目目录 (+ Directory)</span>
        <span class="wfl-agy-badge">${esc(provBadgeTxt)}</span>
      </button>

      <div class="wfl-dir-rows">
        ${dirRows.length > 0 ? dirRows.map((d) => {
          const defChar = d.defaultCharacterId ? roster.find((c) => c.id === d.defaultCharacterId) : null;
          const liveAgents = v2.managedAgents || [];
          const normPath = (p) => String(p || '').replace(/\/+$/, '');
          const dNorm = normPath(d.path);
          const runningInDir = liveAgents.filter((a) => a.directoryId === d.id || normPath(a.baseCwd || a.cwd) === dNorm);
          const runningConvIds = new Set(runningInDir.map((a) => a.conversationId).filter(Boolean));
          const dirRecents = (v2.recentConversationsByDir?.[d.id] || v2.recentConversationsByDir?.__start__ || [])
            .filter((c) => c.canNativeResume && !runningConvIds.has(c.conversationId) && normPath(c.cwd) === dNorm)
            .slice(0, 3);
          return `
            <div class="wfl-dir-group">
              <div class="wfl-dir-item">
                <button class="wfl-dir-main" data-oneclick-launch-dir="${esc(d.id)}" title="点击在右侧打开全新 ${esc(activeProvMeta.label)} (${esc(activeProvMeta.cli)}) 终端">
                  <div class="wfl-dir-title">
                    ${d.isStart ? '<span class="ws-tag-host">host</span>' : `<span class="ws-tag-area">${esc(d.area)}</span>`}
                    <span class="wfl-dir-name">${esc(d.name)}</span>
                    <span class="wfl-new-hint">+ 新会话</span>
                  </div>
                  <div class="wfl-dir-path">${esc(d.path)}</div>
                </button>
                <div class="wfl-row-tools">
                  ${defChar && !pickedChar ? `
                    <button class="wfl-mini-ava" data-oneclick-launch-dir="${esc(d.id)}" data-oneclick-char="${esc(defChar.id)}" title="以默认角色 ${esc(defChar.name)} 启动">
                      <img src="${getSprite(defChar.basePersona, 'avatar-0') || ''}" alt="" style="filter:hue-rotate(${defChar.hueRotate || 0}deg) saturate(${defChar.saturate ?? 100}%);" />
                    </button>
                  ` : ''}
                  ${d.isGitRepo ? `
                    <button class="wfl-row-btn wt" data-oneclick-worktree-dir="${esc(d.id)}" title="在独立 Git Worktree 分支中启动 ${esc(activeProvMeta.label)}">🌿</button>
                  ` : ''}
                  ${d.id !== '__start__' ? `
                    <button class="wfl-row-btn" data-edit-dir="${esc(d.id)}" title="编辑目录设置">✏️</button>
                  ` : ''}
                </div>
              </div>
              ${(runningInDir.length > 0 || dirRecents.length > 0) ? `
                <div class="wfl-dir-sessions">
                  ${runningInDir.map((ag) => {
                    const pIco = ag.provider === 'codex' ? '🐉' : ag.provider === 'claude' ? '☕' : ag.provider === 'deepseek' ? '🐋' : '✦';
                    return `
                      <button class="wfl-sess-chip is-live" data-focus-terminal="${esc(ag.ptyId)}" title="点击直接切回该员工的实时终端继续聊">
                        <span class="wfl-sess-dot live"></span>
                        <span class="wfl-sess-lbl">${pIco} ${esc(ag.nickname)} · ${esc((ag.title || '进行中').slice(0, 18))}</span>
                        <span class="wfl-sess-tag">继续聊</span>
                      </button>
                    `;
                  }).join('')}
                  ${dirRecents.map((c) => {
                    const pIco = c.provider === 'codex' ? '🐉' : c.provider === 'claude' ? '☕' : c.provider === 'deepseek' ? '🐋' : '✦';
                    return `
                      <button class="wfl-sess-chip" data-resume-conv="${esc(c.conversationId)}" data-resume-provider="${esc(c.provider || 'agy')}" data-resume-cwd="${esc(c.cwd || d.path)}" data-resume-char="${esc(c.characterId || '')}" title="点击无缝续聊此原对话（不会新建空白目录）">
                        <span class="wfl-sess-dot past"></span>
                        <span class="wfl-sess-lbl">${pIco} ${esc((c.title || '历史对话').slice(0, 22))}</span>
                        <span class="wfl-sess-tag">续聊</span>
                      </button>
                    `;
                  }).join('')}
                </div>
              ` : ''}
            </div>
          `;
        }).join('') : `
          <div class="cs-muted" style="padding:12px;">暂无目录，点击上方「+ 添加项目目录」开始</div>
        `}
      </div>

      <!-- Optional Quick Options Strip (Model / Mode) -->
      <div class="wfl-opts-footer">
        <button class="wfl-opts-toggle" id="btn-toggle-launch-opts">
          <span>${state.launchOptsExpanded ? '▾ 收起高级参数' : '▸ 可选：指定子模型 / 权限模式'}</span>
        </button>
        ${state.launchOptsExpanded ? `
          <div class="wfl-opts-body">
            <div class="ws-form-grid">
              <select class="ws-inp-sm" id="launch-model">
                <option value="">默认模型 (Auto)</option>
                ${models.map((m) => `<option value="${esc(m.id)}" ${state.launchDraft.model === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
              </select>
              <select class="ws-inp-sm" id="launch-mode">
                <option value="auto" ${(state.launchDraft.permissionMode || settings.permissionMode) === 'auto' ? 'selected' : ''}>Mode: Auto</option>
                <option value="accept-edits" ${(state.launchDraft.permissionMode || settings.permissionMode) === 'accept-edits' ? 'selected' : ''}>Accept Edits</option>
                <option value="plan" ${(state.launchDraft.permissionMode || settings.permissionMode) === 'plan' ? 'selected' : ''}>Plan</option>
                <option value="ask" ${(state.launchDraft.permissionMode || settings.permissionMode) === 'ask' ? 'selected' : ''}>Ask</option>
                <option value="skip" ${(state.launchDraft.permissionMode || settings.permissionMode) === 'skip' ? 'selected' : ''}>Skip ⚠️</option>
              </select>
            </div>
          </div>
        ` : ''}
      </div>
    </div>
  ` : '';

  return `
    <div class="ws-float-toolbar-wrap">
      ${rosterBarHtml}
      ${launchDrawerHtml}
      <div class="ws-float-toolbar">
        ${!readOnly && !noTerm ? `
          <div class="ws-dual-launch">
            <button class="ws-plus-btn ${state.launchDrawerOpen ? 'active' : ''}" id="btn-toggle-launch" title="点击选择模型与目录一键召唤 Gemini / Codex / Claude / DeepSeek 员工">
              <span>+</span>
            </button>
            <button class="ws-arrow-btn ${state.rosterBarOpen ? 'active' : ''}" id="btn-toggle-roster-bar" title="展开/收起角色花名册选择出战员工">
              <span>${state.rosterBarOpen ? '▾' : '▴'}</span>
            </button>
          </div>
        ` : `
          <span class="ws-readonly-pill" title="使用 CLI 打印的 ?token= 链接打开即可解锁启动员工与真终端功能">👀 只读</span>
        `}
        ${(() => {
          const rs = state.radioStatus || {
            playing: Boolean(state.radioPlaying),
            awaitingGesture: false,
            mood: state.v2?.v2Settings?.radioMood || 'auto',
            moodShortLabel: '☀️ Lo-Fi',
            seed: state.v2?.v2Settings?.radioSeed || 'ANIME-HQ-2026',
          };
          const moodChip = rs.mood === 'auto' ? `✨ ${rs.moodShortLabel}` : rs.moodShortLabel;
          const playTitle = rs.playing
            ? '暂停办公室程序化 BGM'
            : (rs.awaitingGesture ? 'BGM 已记住开启：点击页面任意处自动续播' : '开启办公室程序化 BGM 电台');
          return `
            <div class="ws-radio-widget ${rs.playing ? 'is-playing' : ''} ${rs.awaitingGesture ? 'is-armed' : ''}" id="ws-radio-widget">
              <button class="ws-radio-play" id="btn-toggle-radio" title="${playTitle}">
                ${rs.playing
                  ? '<span class="ws-eq"><i></i><i></i><i></i><i></i><i></i></span>'
                  : (rs.awaitingGesture ? '<span class="ws-radio-armed-dot"></span>📻' : '📻')}
              </button>
              <button class="ws-radio-mood" id="btn-cycle-radio-mood" title="点击切换电台氛围（Auto 模式自动感知大厂忙碌/审批/夜班）">${esc(moodChip)}</button>
              <span class="ws-radio-seed" id="ws-radio-seed-txt" title="当前曲目种子码：${esc(rs.seed)}">${esc(rs.seed)}</span>
              <button class="ws-radio-dice" id="btn-reroll-radio-seed" title="随机换一首新 BGM">🎲</button>
            </div>
          `;
        })()}
        ${!readOnly ? `<button class="ws-ft-btn" id="btn-float-settings" title="打开工作台设置">⚙️</button>` : ''}
      </div>
    </div>
  `;
}

/** Right-edge vertical square AgentCardBar + `>` Hide Button (1:1 pixel-agents Image 2 aesthetic!) */
export function renderRightAgentCardBar(state, getSprite) {
  if (state.readOnly || state.noTerminal) return '';
  const v2 = state.v2 || {};
  const agents = v2.managedAgents || [];
  const shells = v2.pcShells || [];
  const floorMembers = state.snapshot?.members || [];

  // Build unified card list: live `agy` PTYs + PC Shells + any opened/observed floor workers
  const cards = [];
  const seenIds = new Set();

  for (const ag of agents) {
    seenIds.add(ag.ptyId);
    const active = state.activeTerminalId === ag.ptyId && state.terminalOpen;
    const isDraft = !ag.hasTask;
    const ctxPct = ag.contextWindow ? Math.round(ag.contextWindow.usedPct || 0) : (isDraft ? 0 : 12);
    const ctxCls = ctxPct >= 85 ? 'crit' : ctxPct >= 65 ? 'warn' : 'ok';
    const avatar = getSprite(ag.personaId || 'gemini', `avatar-${(ag.seatIndex || 0) % 8}`) || getSprite(ag.personaId || 'gemini', 'avatar-0') || getSprite(ag.personaId || 'gemini', 'chibi-hero');
    const dotCls = isDraft ? 'draft' : ag.toolConfirmationPending ? 'perm' : ag.state === 'working' ? 'work' : ag.state === 'ready' ? 'ready' : ag.state === 'error' ? 'err' : 'idle';
    cards.push(`
      <div class="ws-sqcard ${active ? 'active' : ''} ${isDraft ? 'is-draft' : ''} ${ag.toolConfirmationPending ? 'needs-perm' : ''}"
           data-focus-terminal="${esc(ag.ptyId)}"
           title="${esc(ag.nickname)} · ${esc(ag.directoryName)} (${esc(ag.providerLabel || ag.model)})${isDraft ? ' · 待派活（输入任务回车后入座）' : ''}">
        <button class="ws-vcard-x" data-close-agent="${esc(ag.id)}" title="关闭此员工">✕</button>
        <img class="ws-sq-img" src="${avatar}" alt="${esc(ag.nickname)}"
             style="filter:hue-rotate(${ag.characterProfile?.hueRotate || 0}deg) saturate(${ag.characterProfile?.saturate ?? 100}%);" />
        ${isDraft ? '<span class="ws-sq-draft-badge" title="全新待派活：输入任务回车后立刻坐上工位">✨</span>' : (ag.worktree ? '<span class="ws-sq-wt">🌿</span>' : '')}
        <span class="ws-sq-dot ${dotCls}"></span>
        <div class="ws-sq-bar ${ctxCls}"><i style="width:${Math.min(100, Math.max(isDraft ? 4 : 8, ctxPct))}%;"></i></div>
      </div>
    `);
  }

  for (const sh of shells) {
    seenIds.add(sh.id);
    const active = state.activeTerminalId === sh.id && state.terminalOpen;
    cards.push(`
      <div class="ws-sqcard is-shell ${active ? 'active' : ''}"
           data-focus-terminal="${esc(sh.id)}"
           title="${esc(sh.label)} (${esc(sh.cwd)})">
        <button class="ws-vcard-x" data-close-shell="${esc(sh.id)}" title="关闭 PC Shell">✕</button>
        <div class="ws-sq-shell">💻</div>
        <span class="ws-sq-dot shell"></span>
        <div class="ws-sq-bar ok"><i style="width:100%;"></i></div>
      </div>
    `);
  }

  // Also include observed Antigravity App floor workers that the user has opened (or up to top 4 active ones when panel is open)
  const pinnedObserved = (state.openedObservedIds || []).filter((id) => !seenIds.has(id));
  const extraObserved = state.terminalOpen
    ? floorMembers.filter((m) => !m.isManaged && !seenIds.has(m.memberId) && !pinnedObserved.includes(m.memberId)).slice(0, Math.max(0, 4 - cards.length - pinnedObserved.length)).map((m) => m.memberId)
    : [];

  for (const mid of [...pinnedObserved, ...extraObserved]) {
    const m = floorMembers.find((x) => x.memberId === mid);
    if (!m) continue;
    seenIds.add(m.memberId);
    const active = state.activeTerminalId === m.memberId && state.terminalOpen;
    const avatar = getSprite(m.personaId || 'gemini', `avatar-${(m.seatIndex || 0) % 8}`) || getSprite(m.personaId || 'gemini', 'avatar-0');
    const dotCls = ['waiting_input', 'stalled', 'timer_stuck'].includes(m.state)
      ? 'perm'
      : (m.state === 'working' || m.state === 'thinking') ? 'work' : m.state === 'error' ? 'err' : 'app';
    const tokBar = Math.min(100, Math.max(14, Math.round(((m.session?.usage?.totalTokens || 0) / 30_000_000) * 100)));
    cards.push(`
      <div class="ws-sqcard is-observed ${active ? 'active' : ''}"
           data-focus-member-panel="${esc(m.memberId)}"
           title="${esc(m.displayName)} · ${esc(m.session?.title || '')} (Antigravity App)">
        <button class="ws-vcard-x" data-unpin-observed="${esc(m.memberId)}" title="从右侧栏移除">✕</button>
        <img class="ws-sq-img" src="${avatar}" alt="${esc(m.displayName)}" />
        <span class="ws-sq-dot ${dotCls}"></span>
        <div class="ws-sq-bar ${dotCls === 'perm' ? 'warn' : 'ok'}"><i style="width:${tokBar}%;"></i></div>
      </div>
    `);
  }

  if (cards.length === 0) return '';

  return `
    <div class="ws-right-card-bar">
      ${cards.join('')}
      <button class="ws-hide-ribbon" id="btn-toggle-terminal-drawer" title="${state.terminalOpen ? '隐藏右侧终端面板' : '展开右侧终端面板'}">
        <span>${state.terminalOpen ? '›' : '‹'}</span>
      </button>
    </div>
  `;
}

export function renderTerminalDrawer(state, getSprite) {
  if (!state.terminalOpen || state.readOnly || state.noTerminal) return '';
  const v2 = state.v2 || {};
  const agents = v2.managedAgents || [];
  const shells = v2.pcShells || [];
  const floorMembers = state.snapshot?.members || [];

  const activeAgent = agents.find((a) => a.ptyId === state.activeTerminalId);
  const activeShell = shells.find((s) => s.id === state.activeTerminalId);
  const activeObserved = !activeAgent && !activeShell
    ? floorMembers.find((m) => m.memberId === state.activeTerminalId)
    : null;

  // ── Mode A: Live Managed `agy` PTY or Host PC Shell (Pure pixel-agents xterm.js view!) ─
  if (activeAgent || activeShell) {
    const isAgent = Boolean(activeAgent);
    const activeTab = isAgent
      ? {
          id: activeAgent.ptyId,
          kind: 'agent',
          title: activeAgent.nickname,
          avatar: getSprite(activeAgent.personaId || 'gemini', `avatar-${(activeAgent.seatIndex || 0) % 8}`) || getSprite(activeAgent.personaId || 'gemini', 'avatar-0') || '',
          hue: activeAgent.characterProfile?.hueRotate || 0,
          sat: activeAgent.characterProfile?.saturate ?? 100,
          hasTask: Boolean(activeAgent.hasTask),
          worktree: activeAgent.worktree,
          contextWindow: activeAgent.contextWindow,
          cwd: activeAgent.cwd,
        }
      : {
          id: activeShell.id,
          kind: 'shell',
          title: activeShell.label,
          avatar: '',
          hue: 0,
          sat: 100,
          worktree: null,
          contextWindow: null,
          cwd: activeShell.cwd,
        };
    const ctxPct = activeTab.contextWindow ? Math.round(activeTab.contextWindow.usedPct || 0) : null;
    const showExtras = Boolean(state.termShowQuickBar) || window.innerWidth <= 820;

    return `
      <section class="ws-terminal-drawer ${state.terminalMaximized ? 'maximized' : ''} ${state.mobilePane === 'terminal' ? 'mobile-active' : ''}"
               id="ws-terminal-drawer"
               style="--term-width:${state.terminalWidthPx || 520}px;">
        <div class="ws-term-resizer" id="ws-term-resizer" title="拖拽调整终端宽度"></div>

        <div class="ws-term-toolbar">
          <div class="ws-term-meta">
            ${activeTab.avatar
              ? `<img class="tt-ava" src="${activeTab.avatar}" alt="" style="filter:hue-rotate(${activeTab.hue}deg) saturate(${activeTab.sat}%);" />`
              : '<span>💻</span>'}
            <strong>${esc(activeTab.title)}</strong>
            <span class="ws-term-cwd" title="${esc(activeTab.cwd)}">${esc(activeTab.cwd.split('/').slice(-2).join('/'))}</span>
            ${activeTab.worktree ? `<span class="ws-term-wt">🌿 ${esc(activeTab.worktree.branch)}</span>` : ''}
            ${ctxPct !== null ? `<span class="ws-term-ctx ${ctxPct >= 80 ? 'warn' : ''}">${ctxPct}%</span>` : ''}
          </div>
          <div class="ws-term-actions">
            ${isAgent ? `<button class="ws-tbtn" data-inspect-agent="${esc(activeTab.id)}" title="展开大屏二次元档案抽屉">🎭</button>` : ''}
            <button class="ws-tbtn ${showExtras ? 'active' : ''}" id="btn-toggle-term-quickbar" title="展开/收起快捷审批键与中文输入框">⌨️</button>
            <label class="ws-tbtn" title="上传/拖拽文件并写入路径">
              📎
              <input type="file" id="term-file-input" style="display:none;" multiple />
            </label>
            <button class="ws-tbtn" id="btn-term-maximize" title="最大化/还原">${state.terminalMaximized ? '⤡' : '⤢'}</button>
            <button class="ws-tbtn tt-close" data-close-pty="${esc(activeTab.id)}" data-close-kind="${activeTab.kind}" title="关闭此会话">✕</button>
          </div>
        </div>

        ${isAgent && !activeTab.hasTask ? `
          <div class="ws-draft-banner">
            <span>✨ 全新待派活终端 · 在下方输入任务并回车，这位新员工就会立刻坐上大厂工位开工！</span>
          </div>
        ` : ''}

        <div class="ws-term-viewport" id="ws-term-dropzone">
          <div class="ws-xterm-mount" id="ws-xterm-mount"></div>
          <div class="ws-drop-overlay" id="ws-drop-overlay">📎 松手上传文件并将路径写入终端</div>
        </div>

        ${showExtras ? `
          <div class="ws-quick-keys">
            ${isAgent ? `
              <button class="qk-btn qk-yes" data-term-key="y">✓ y</button>
              <button class="qk-btn qk-no" data-term-key="n">✕ n</button>
              <button class="qk-btn" data-term-key="Shift+Tab">⇧Tab</button>
              <button class="qk-btn" data-term-key="Alt+J">Alt+J</button>
              <button class="qk-btn" data-term-key="Ctrl+K">^K</button>
              <button class="qk-btn" data-term-cmd="/compact">/compact</button>
              <button class="qk-btn" data-term-cmd="/diff">/diff</button>
            ` : ''}
            <button class="qk-btn" data-term-key="Escape">Esc</button>
            <button class="qk-btn" data-term-key="Tab">Tab</button>
            <button class="qk-btn" data-term-key="Ctrl+C">^C</button>
            <button class="qk-btn" data-term-key="Up">↑</button>
            <button class="qk-btn" data-term-key="Down">↓</button>
            <button class="qk-btn" data-term-key="Enter">↵</button>
          </div>
          <div class="ws-term-composer">
            <input class="ws-term-input" id="ws-term-composer-input" placeholder="${isAgent ? `直接输入指令发给该 ${esc(activeAgent.providerLabel || 'AI')} 员工（回车发送）...` : '输入 Shell 命令，回车执行...'}" />
            <button class="btn primary ws-term-send" id="btn-term-composer-send">发送</button>
          </div>
        ` : ''}
      </section>
    `;
  }

  // ── Mode B: Observed Antigravity App Floor Member (Pixel-Agents CLI Stream Right Panel!) ─
  if (!activeObserved) return '';
  const m = activeObserved;
  const s = m.session || {};
  const rKey = s.id || m.memberId;
  const ava = getSprite(m.personaId || 'gemini', `avatar-${(m.seatIndex || 0) % 8}`) || getSprite(m.personaId || 'gemini', 'avatar-0');
  const stream = state.sessionStreams?.[rKey] || null;
  const loading = state.transcriptLoadingId === rKey;
  const subTab = state.observedPanelTab || 'stream'; // 'stream' | 'brief'
  const recentSteps = (s.recentSteps || []).filter((x) => !x.noisy).slice(-14);
  const cliName = PERSONA_TO_CLI_NAME[m.personaId] || 'agy CLI';

  const renderCliLog = () => {
    const evs = stream?.events || [];
    if (loading && evs.length === 0 && recentSteps.length === 0) {
      return '<div class="cli-muted">⠋ 正在读取实时对话与工具执行流...</div>';
    }
    const blocks = [];
    if (evs.length > 0) {
      for (const ev of evs.slice(-30)) {
        if (ev.kind === 'tool') {
          blocks.push(`
            <div class="cli-entry cli-tool">
              <div class="cli-line"><span class="cli-dot ${ev.status === 'error' ? 'err' : 'ok'}">●</span> <span class="cli-fn">${esc(ev.name)}</span><span class="cli-arg">(${esc(ev.arg)})</span></div>
              ${ev.result ? `<div class="cli-sub">└ ${esc(ev.result)}</div>` : ''}
            </div>
          `);
        } else if (ev.kind === 'user') {
          blocks.push(`<div class="cli-entry cli-user"><span class="cli-prompt-gt">&gt;</span> <span>${esc(ev.text)}</span></div>`);
        } else {
          blocks.push(`<div class="cli-entry cli-agent"><span class="cli-dot info">●</span> <div class="cli-text">${esc(ev.text)}</div></div>`);
        }
      }
    } else if (recentSteps.length > 0) {
      for (const st of recentSteps) {
        blocks.push(`
          <div class="cli-entry cli-tool">
            <div class="cli-line"><span class="cli-dot ok">●</span> <span class="cli-fn">${esc(st.name)}</span><span class="cli-arg">(${esc(st.summary)})</span></div>
          </div>
        `);
      }
      if (s.lastAssistantSnippet) {
        blocks.push(`<div class="cli-entry cli-agent"><span class="cli-dot info">●</span> <div class="cli-text">${esc(s.lastAssistantSnippet)}</div></div>`);
      }
    } else {
      blocks.push(`<div class="cli-entry cli-agent"><span class="cli-dot info">●</span> <div class="cli-text">${esc(s.conciseSummary || s.lastActivity || '会话待命中，输入指令可立即在右侧拉起真实 agy CLI 终端接力干活！')}</div></div>`);
    }
    return blocks.join('');
  };

  return `
    <section class="ws-terminal-drawer is-observed-panel ${state.terminalMaximized ? 'maximized' : ''} ${state.mobilePane === 'terminal' ? 'mobile-active' : ''}"
             id="ws-terminal-drawer"
             style="--term-width:${state.terminalWidthPx || 520}px;">
      <div class="ws-term-resizer" id="ws-term-resizer" title="拖拽调整宽度"></div>

      <div class="ws-term-toolbar">
        <div class="ws-term-meta">
          <img class="tt-ava" src="${ava}" alt="" />
          <strong>${esc(m.displayName)}</strong>
          <span class="ws-term-cwd" title="${esc(s.title || '')}">${esc(s.title || s.project || 'Antigravity App')}</span>
        </div>
        <div class="ws-term-actions">
          <button class="ws-tbtn ${subTab === 'stream' ? 'active' : ''}" data-obs-tab="stream" title="实时终端执行流">&gt;_</button>
          <button class="ws-tbtn ${subTab === 'brief' ? 'active' : ''}" data-obs-tab="brief" title="任务进度与费用">📋</button>
          <button class="ws-tbtn" data-inspect-agent="${esc(m.memberId)}" title="打开完整二次元立绘档案">🎭</button>
          <button class="ws-tbtn ws-tbtn-handoff" data-handoff-agy="${esc(m.memberId)}" title="${m.canNativeResume ? `直接无缝续接原 ${esc(cliName)} 对话（保留完整上下文）` : `在该项目目录拉起真实 ${esc(cliName)} 终端接力`}">${m.canNativeResume ? '💬 续聊' : '⚡ 接力'}</button>
          <button class="ws-tbtn" id="btn-term-hide-obs" title="收起面板">✕</button>
        </div>
      </div>

      ${subTab === 'brief' ? `
        <div class="cli-brief-scroll">
          <div class="cli-meta-grid">
            <div class="cli-stat"><span>模型</span><b>${esc(s.model || 'Antigravity')}</b></div>
            <div class="cli-stat"><span>48h Token</span><b>${((s.usage?.totalTokens || 0) / 1_000_000).toFixed(2)}M</b></div>
            <div class="cli-stat"><span>缓存命中</span><b>${s.usage?.cacheHitPct || 0}%</b></div>
            <div class="cli-stat"><span>48h 费用</span><b>$${Number(s.usage?.costUsd || 0).toFixed(2)}</b></div>
          </div>
          <div class="cli-brief-card">
            <div class="cli-brief-lbl">🎯 当前进展</div>
            <div>${esc(s.conciseSummary || s.lastActivity || '')}</div>
          </div>
          ${s.missionSteps?.length ? `
            <div class="cli-brief-card">
              <div class="cli-brief-lbl">✅ 任务清单 (${s.missionSteps.filter((x) => x.status === 'done').length}/${s.missionSteps.length})</div>
              ${s.missionSteps.map((st) => `<div class="cli-step ${st.status}">${st.status === 'done' ? '✓' : st.status === 'in_progress' ? '▶' : '○'} ${esc(st.title)}</div>`).join('')}
            </div>
          ` : ''}
          ${s.editedFiles?.length ? `
            <div class="cli-brief-card">
              <div class="cli-brief-lbl">📁 涉及文件</div>
              <div class="cli-files">${s.editedFiles.map((f) => `<code>${esc(f.split('/').pop())}</code>`).join(' ')}</div>
            </div>
          ` : ''}
        </div>
      ` : `
        <div class="cli-stream-viewport" id="cli-stream-scroll">
          <div class="cli-session-banner">
            <span>● ${esc(s.platform || 'Session')} · ${esc(s.model || '')}</span>
            <button class="ws-link-btn" id="btn-refresh-obs-stream">🔄 刷新</button>
          </div>
          ${renderCliLog()}
        </div>
      `}

      <!-- Pixel-Agents style bottom prompt bar: typing here immediately launches a live CLI PTY in this session directory -->
      <div class="cli-bottom-prompt">
        <span class="cli-prompt-gt">&gt;</span>
        <input class="cli-prompt-input" id="obs-handoff-input" data-handoff-member="${esc(m.memberId)}"
               placeholder="${m.canNativeResume ? `输入消息回车，直接接着原 ${esc(cliName)} 对话继续聊...` : `输入指令回车，直接用 ${esc(cliName)} 在右侧接力干活...`}" />
        <button class="ws-tbtn ws-tbtn-handoff" id="btn-obs-handoff-send" data-handoff-member="${esc(m.memberId)}">↵</button>
      </div>
      <div class="cli-shortcut-hint">
        <span>${esc(s.platform || '观测流')} · ${m.canNativeResume ? `输入消息或点「💬 续聊」直接继续原 ${esc(cliName)} 对话` : `输入指令或点「⚡ 接力」立即拉起真实 ${esc(cliName)} 终端`}</span>
      </div>
    </section>
  `;
}

export function renderDeskQuickMenu(state) {
  const menu = state.deskMenu;
  if (!menu || state.readOnly) return '';
  const cliLabel = PERSONA_TO_CLI_NAME[menu.personaId] || 'Gemini (agy)';
  return `
    <div class="ws-desk-popover" style="left:${Math.min(82, Math.max(12, menu.x))}%;top:${Math.min(78, Math.max(18, menu.y))}%;">
      <div class="ws-dp-head">
        <span>🖥️ ${esc(menu.areaName)} · #${menu.seatIndex + 1} 号空工位</span>
        <button class="ws-dp-close" id="btn-close-desk-menu">✕</button>
      </div>
      <button class="ws-dp-item primary" id="btn-desk-launch-agy">🚀 在此工位启动 ${esc(cliLabel)}</button>
      <button class="ws-dp-item" id="btn-desk-open-shell">💻 打开宿主机 PC Shell</button>
    </div>
  `;
}

export function renderLayoutEditorBar(state) {
  if (!state.layoutEditMode || state.readOnly) return '';
  const catalog = state.v2?.decorCatalog || [];
  const undoInfo = state.v2?.lastAgentUndo?.layout;
  return `
    <div class="ws-layout-editor">
      <div class="ws-le-head">
        <div class="ws-le-title">🏠 二次元大厂装修模式 · 选下方道具/宠物后点击大厂地板放置（点击已摆道具移除）</div>
        <div class="ws-le-actions">
          ${undoInfo ? `<button class="btn" id="btn-undo-agent-layout">↩️ 撤销 ${esc(undoInfo.agentName)} 的装修</button>` : ''}
          <button class="btn" id="btn-export-layout">📤 导出 JSON</button>
          <label class="btn" style="cursor:pointer;">📥 导入 JSON<input type="file" id="input-import-layout" accept=".json" style="display:none;" /></label>
          <button class="btn primary" id="btn-done-layout-edit">✓ 完成装修</button>
        </div>
      </div>
      <div class="ws-le-catalog">
        ${catalog.map((item) => `
          <button class="ws-cat-chip ${state.selectedCatalogId === item.id ? 'active' : ''}" data-pick-decor="${esc(item.id)}">
            <span class="cat-emo">${item.emoji}</span>
            <span>${esc(item.name)}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderDecorLayer(state) {
  const decor = state.v2?.layout?.decor || [];
  const catalog = state.v2?.decorCatalog || [];
  const byId = new Map(catalog.map((c) => [c.id, c]));
  return decor.map((d) => {
    const cat = byId.get(d.catalogId) || { emoji: '✨', name: d.label || '道具', interactive: false };
    const bubble = state.decorBubbles?.[d.id];
    const showBubble = bubble && bubble.until > Date.now();
    return `
      <div class="hq-decor-item ${state.layoutEditMode ? 'editable' : ''} ${cat.interactive ? 'interactive' : ''}"
           data-decor-id="${esc(d.id)}"
           style="left:${d.x}%;top:${d.y}%;z-index:${Math.round(d.y) + 1};transform:translate(-50%,-85%) scale(${d.scale || 1}) ${d.flipX ? 'scaleX(-1)' : ''};filter:hue-rotate(${d.tint || 0}deg);"
           title="${esc(d.label || cat.name)}${state.layoutEditMode ? '（点击移除）' : (cat.interactive ? '（点击互动）' : '')}">
        ${showBubble ? `<div class="decor-bubble">${esc(bubble.text)}</div>` : ''}
        <div class="decor-emoji">${cat.emoji}</div>
        ${state.layoutEditMode ? '<span class="decor-del-x">✕</span>' : ''}
      </div>
    `;
  }).join('');
}

export function renderMessageShowDialog(state, getSprite) {
  const show = state.activeMessageShow;
  if (!show || show.until < Date.now()) return '';
  const fromAva = getSprite(show.fromPersona || 'gemini', 'avatar-0') || '';
  const toAva = getSprite(show.toPersona || 'claude', 'avatar-0') || '';
  return `
    <div class="ws-msg-theater" data-testid="message-dialog">
      <div class="wmt-ava"><img src="${fromAva}" alt="" /></div>
      <div class="wmt-body">
        <div class="wmt-head">
          <span class="wmt-from">${esc(show.fromNickname)}</span>
          <span class="wmt-arrow">⟶ 传话给</span>
          <span class="wmt-to">${esc(show.toNickname)}</span>
          <span class="wmt-badge">Office MCP</span>
        </div>
        <div class="wmt-text">${esc(show.text)}</div>
      </div>
      <div class="wmt-ava"><img src="${toAva}" alt="" /></div>
    </div>
  `;
}

export function renderTutorialChecklist(state) {
  const tut = state.v2?.v2Settings?.tutorial;
  if (!tut?.active) return '';
  const q = tut.quests || {};
  const items = [
    { key: 'addDirectory', label: '1. 添加你的第一个项目目录' },
    { key: 'launchAgent', label: '2. 召唤一位 agy 二次元员工' },
    { key: 'interactOrShell', label: '3. 在终端发指令或开一台 PC Shell' },
    { key: 'customizeOffice', label: '4. 在角色工坊定制你的专属二次元角色' },
  ];
  const doneCount = items.filter((i) => q[i.key]).length;
  return `
    <div class="ws-tutorial-card">
      <div class="wtc-head">
        <span>🎓 新手引导 (${doneCount}/${items.length})</span>
        <button class="ws-link-btn" id="btn-tutorial-quit">退出引导</button>
      </div>
      <div class="wtc-list">
        ${items.map((it) => `
          <div class="wtc-row ${q[it.key] ? 'done' : ''}">
            <span>${q[it.key] ? '✅' : '⬜'} ${esc(it.label)}</span>
            ${!q[it.key] ? `<button class="wtc-skip" data-skip-quest="${it.key}">跳过</button>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderWorktreeModal(state) {
  const wt = state.worktreeDecision;
  if (!wt) return '';
  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" style="width:min(540px,94vw);">
        <div class="modal-head">
          <strong>🌿 Git Worktree 有未提交改动</strong>
          <button class="btn" id="btn-close-modal">取消</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
          <div style="font-size:13.5px;color:#fde68a;font-weight:700;">
            分支 <code>${esc(wt.worktree?.branch || '')}</code> 有 ${wt.worktreeStatus?.dirtyCount || 0} 个未提交文件改动：
          </div>
          <pre class="ws-wt-files">${esc((wt.worktreeStatus?.files || []).join('\n') || '(dirty working tree)')}</pre>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
            <button class="btn primary" data-wt-action="park">📦 自动提交 WIP 并暂存分支 (Park)</button>
            <button class="btn" data-wt-action="keep">📁 保留 Worktree 目录</button>
            <button class="btn danger" data-wt-action="remove">🗑️ 丢弃改动并删除</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAddDirectoryModal(state) {
  if (state.modal !== 'add_dir') return '';
  const v2 = state.v2 || {};
  const editing = state.editingDirectory || null;
  const roster = v2.roster || [];
  const models = v2.models || [];
  const suggestions = v2.directorySuggestions || [];

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" style="width:min(580px,94vw);">
        <div class="modal-head">
          <strong>${editing ? '✏️ 编辑项目目录' : '📁 添加项目目录 (+ Directory)'}</strong>
          <button class="btn" id="btn-close-modal">✕</button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
          ${!editing && suggestions.length > 0 ? `
            <div>
              <div class="ws-lbl-sm">✨ 从最近 Antigravity 工作区快速填入：</div>
              <div class="ws-suggest-chips">
                ${suggestions.slice(0, 8).map((s) => `
                  <button class="ws-sugg-chip" data-fill-dir-path="${esc(s.path)}" data-fill-dir-name="${esc(s.name)}" title="${esc(s.path)}">
                    📂 ${esc(s.name)}
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
          <label class="ws-field">
            <span>目录绝对路径</span>
            <input class="ws-inp" id="dir-input-path" value="${esc(editing?.path || '')}" placeholder="/Users/.../my-project" />
          </label>
          <div class="ws-form-grid">
            <label class="ws-field">
              <span>显示名称</span>
              <input class="ws-inp" id="dir-input-name" value="${esc(editing?.name || '')}" placeholder="自动取文件夹名" />
            </label>
            <label class="ws-field">
              <span>绑定大厂分区 (Area)</span>
              <select class="ws-inp" id="dir-input-area">
                <option value="gemini" ${(editing?.area || 'gemini') === 'gemini' ? 'selected' : ''}>星光工位区 (Gemini)</option>
                <option value="claude" ${editing?.area === 'claude' ? 'selected' : ''}>红茶代码区 (Claude)</option>
                <option value="gpt" ${editing?.area === 'gpt' ? 'selected' : ''}>银龙架构区 (Codex)</option>
                <option value="deepseek" ${editing?.area === 'deepseek' ? 'selected' : ''}>蓝鲸算力区 (DeepSeek)</option>
              </select>
            </label>
          </div>
          <div class="ws-form-grid">
            <label class="ws-field">
              <span>默认角色</span>
              <select class="ws-inp" id="dir-input-char">
                <option value="">自动匹配</option>
                ${roster.map((c) => `<option value="${esc(c.id)}" ${editing?.defaultCharacterId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
              </select>
            </label>
            <label class="ws-field">
              <span>默认 agy 模型</span>
              <select class="ws-inp" id="dir-input-model">
                <option value="">继承全局默认</option>
                ${models.map((m) => `<option value="${esc(m.id)}" ${editing?.defaultModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
              </select>
            </label>
          </div>
          <label class="ws-check-lbl">
            <input type="checkbox" id="dir-input-wt" ${editing?.autoWorktree ? 'checked' : ''} />
            <span>默认开启独立 Git Worktree 隔离</span>
          </label>
          <div style="display:flex;justify-content:space-between;gap:8px;margin-top:6px;">
            ${editing ? `<button class="btn danger" id="btn-delete-dir" data-del-dir-id="${esc(editing.id)}">🗑️ 删除此目录</button>` : '<span></span>'}
            <div style="display:flex;gap:8px;">
              <button class="btn" id="btn-close-modal-2">取消</button>
              <button class="btn primary" id="btn-save-dir">💾 保存目录</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderRosterModal(state, getSprite) {
  if (state.modal !== 'roster') return '';
  const roster = state.v2?.roster || [];
  const undoInfo = state.v2?.lastAgentUndo?.characters;
  const draft = state.charDraft || {
    id: '',
    name: '星光特派员',
    basePersona: 'gemini',
    hueRotate: 45,
    saturate: 115,
    accessory: '⭐',
    badgeColor: '#ec4899',
    roleTitle: 'Antigravity 专项工程师',
  };
  const previewSrc = getSprite(draft.basePersona || 'gemini', 'chibi-hero') || getSprite('gemini', 'chibi-hero');

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" style="width:min(820px,95vw);">
        <div class="modal-head">
          <strong>🎭 员工花名册 & 二次元换装配色工坊</strong>
          <div style="display:flex;gap:8px;">
            ${undoInfo ? `<button class="btn" id="btn-undo-agent-chars">↩️ 撤销 ${esc(undoInfo.agentName)} 的修改</button>` : ''}
            <button class="btn" id="btn-switch-byoc-studio">🖼️ 高清立绘抠图上传 (BYOC)</button>
            <button class="btn" id="btn-export-roster">📤 导出花名册</button>
            <button class="btn" id="btn-close-modal">✕</button>
          </div>
        </div>
        <div class="modal-body ws-roster-grid">
          <div class="ws-roster-list">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong style="font-size:13px;">现有角色 (${roster.length})</strong>
              <button class="btn primary" style="padding:3px 10px;font-size:12px;" id="btn-new-char">+ 新建角色</button>
            </div>
            ${roster.map((c) => {
              const ava = getSprite(c.basePersona, 'avatar-0') || getSprite(c.basePersona, 'chibi-hero');
              return `
                <div class="ws-roster-row ${draft.id === c.id ? 'active' : ''}" data-edit-char="${esc(c.id)}">
                  <img src="${ava}" alt="" style="filter:hue-rotate(${c.hueRotate || 0}deg) saturate(${c.saturate ?? 100}%);" />
                  <div class="wrr-info">
                    <div class="wrr-name">${esc(c.accessory || '')} ${esc(c.name)} ${c.builtIn ? '<span class="ws-tag-host">正统</span>' : ''}</div>
                    <div class="wrr-sub">${esc(c.roleTitle)} · ${esc(c.basePersona)}</div>
                  </div>
                  ${!c.builtIn ? `<button class="ws-icon-btn" data-delete-char="${esc(c.id)}" title="删除">🗑️</button>` : ''}
                </div>
              `;
            }).join('')}
          </div>

          <div class="ws-roster-editor">
            <div class="wre-preview-box">
              <img class="wre-sprite" id="char-preview-img" src="${previewSrc}" alt=""
                   style="filter:hue-rotate(${draft.hueRotate || 0}deg) saturate(${draft.saturate ?? 100}%);" />
              <div class="wre-badge" style="background:${esc(draft.badgeColor || '#6c5ce7')};">${esc(draft.accessory || '✦')} ${esc(draft.name)}</div>
            </div>
            <div class="ws-form-grid">
              <label class="ws-field">
                <span>角色名称</span>
                <input class="ws-inp" id="char-in-name" value="${esc(draft.name)}" maxlength="28" />
              </label>
              <label class="ws-field">
                <span>基础二次元动作套件</span>
                <select class="ws-inp" id="char-in-base">
                  <option value="gemini" ${draft.basePersona === 'gemini' ? 'selected' : ''}>Gemini 猫娘套件</option>
                  <option value="claude" ${draft.basePersona === 'claude' ? 'selected' : ''}>Claude 大小姐套件</option>
                  <option value="gpt" ${draft.basePersona === 'gpt' ? 'selected' : ''}>Codex 白龙娘套件</option>
                  <option value="deepseek" ${draft.basePersona === 'deepseek' ? 'selected' : ''}>DeepSeek 鲸娘套件</option>
                </select>
              </label>
            </div>
            <div class="ws-form-grid">
              <label class="ws-field">
                <span>色相换装 (Hue: <b id="char-hue-val">${draft.hueRotate || 0}°</b>)</span>
                <input type="range" id="char-in-hue" min="-180" max="180" value="${draft.hueRotate || 0}" />
              </label>
              <label class="ws-field">
                <span>鲜艳度 (Sat: <b id="char-sat-val">${draft.saturate ?? 100}%</b>)</span>
                <input type="range" id="char-in-sat" min="50" max="180" value="${draft.saturate ?? 100}" />
              </label>
            </div>
            <div class="ws-form-grid">
              <label class="ws-field">
                <span>头饰/徽章 Emoji</span>
                <input class="ws-inp" id="char-in-acc" value="${esc(draft.accessory || '')}" maxlength="6" placeholder="✦ / ⭐ / 🎀 / 🎧" />
              </label>
              <label class="ws-field">
                <span>铭牌主题色</span>
                <input class="ws-inp" type="color" id="char-in-color" value="${esc(draft.badgeColor || '#6c5ce7')}" style="height:36px;padding:2px;" />
              </label>
            </div>
            <label class="ws-field">
              <span>角色定位</span>
              <input class="ws-inp" id="char-in-role" value="${esc(draft.roleTitle || '')}" maxlength="40" />
            </label>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
              <button class="btn primary" id="btn-save-char">💾 保存到花名册</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderV2SettingsModal(state) {
  if (state.modal !== 'v2_settings') return '';
  const v2 = state.v2 || {};
  const s = v2.v2Settings || {};
  const integration = v2.integration || {};
  const models = v2.models || [];
  const groups = [
    { key: 'agents', label: '🤖 Agent 编排（list / launch / close / read_terminal / send_message / visit）' },
    { key: 'shells', label: '💻 宿主机 PC Shell（list / open / read / type / close）' },
    { key: 'directories', label: '📁 项目目录管理（list / edit）' },
    { key: 'layout', label: '🏠 大厂装修布局（get / catalog / edit / undo）' },
    { key: 'characters', label: '🎭 员工花名册定制（list / edit / undo）' },
    { key: 'help', label: '🎓 功能指南与新手引导（get_feature_guide / tutorial）' },
  ];

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" style="width:min(760px,95vw);max-height:90vh;overflow-y:auto;">
        <div class="modal-head">
          <strong>⚙️ AGY-Anime-Agents v2 工作台设置</strong>
          <div style="display:flex;gap:8px;">
            <button class="btn" id="btn-open-legacy-settings">🔑 汇报 API / 高级设置</button>
            <button class="btn" id="btn-close-modal">✕</button>
          </div>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">

          <div class="ws-set-card">
            <div class="ws-set-title">⚡ 多模型 CLI 原生集成 (Gemini <code>agy</code> / Codex / Claude / DeepSeek)</div>
            <div class="ws-set-info">
              ${PROVIDER_LIST.map((p) => {
                const info = v2.providers?.[p.id] || (p.id === 'agy' ? v2.agyInfo : {}) || {};
                const ok = Boolean(info.installed);
                return `<span style="margin-right:10px;white-space:nowrap;">${ok ? '✅' : '⚪'} <b>${p.label}</b> (${ok ? esc(info.version || p.cli) : (p.id === 'deepseek' ? 'via agy' : '未安装')})</span>`;
              }).join('')}
            </div>
            <div class="ws-form-grid" style="margin-top:8px;">
              <label class="ws-field">
                <span>全局默认权限模式</span>
                <select class="ws-inp" id="set-perm-mode">
                  <option value="auto" ${s.permissionMode === 'auto' ? 'selected' : ''}>Auto（安全操作自动放行，风险操作询问 · 推荐）</option>
                  <option value="accept-edits" ${s.permissionMode === 'accept-edits' ? 'selected' : ''}>Accept Edits（自动同意工作区代码修改）</option>
                  <option value="plan" ${s.permissionMode === 'plan' ? 'selected' : ''}>Plan（只规划不直接改动）</option>
                  <option value="ask" ${s.permissionMode === 'ask' ? 'selected' : ''}>Ask（每步工具均询问）</option>
                  <option value="skip" ${s.permissionMode === 'skip' ? 'selected' : ''}>Skip（--dangerously-skip-permissions ⚠️）</option>
                </select>
              </label>
              <label class="ws-field">
                <span>全局默认模型</span>
                <select class="ws-inp" id="set-default-model">
                  <option value="">跟随 agy 默认设置</option>
                  ${models.map((m) => `<option value="${esc(m.id)}" ${s.defaultModel === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
                </select>
              </label>
            </div>
            <div class="ws-check-grid">
              <label class="ws-check-lbl"><input type="checkbox" id="set-sandbox" ${s.sandboxEnabled ? 'checked' : ''} /> 默认开启 OS 终端沙盒 (--sandbox)</label>
              <label class="ws-check-lbl"><input type="checkbox" id="set-watch-all" ${s.watchAllSessions ? 'checked' : ''} /> 监听外部启动的 Antigravity 会话</label>
              <label class="ws-check-lbl"><input type="checkbox" id="set-show-start-dir" ${s.showStartDirectory ? 'checked' : ''} /> 在启动抽屉中显示当前启动目录</label>
              <label class="ws-check-lbl"><input type="checkbox" id="set-hooks-installed" ${integration.hooksEnabled ? 'checked' : ''} /> 启用毫秒级 Hooks 实时动作追踪 (~/.gemini/config/hooks.json)</label>
            </div>
          </div>

          <div class="ws-set-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div class="ws-set-title">🔌 Anime Office MCP（让 agy 员工互相派活、读终端、传话与装修）</div>
              <label class="ws-check-lbl" style="font-weight:800;color:#c4b5fd;">
                <input type="checkbox" id="set-mcp-enabled" ${s.mcpEnabled ? 'checked' : ''} /> 开启 Office MCP
              </label>
            </div>
            <div class="ws-set-info">
              每个由本工作台启动的 <code>agy</code> 都会分配独立临时 Token，退出即销毁；在外部终端直接运行的 <code>agy</code> 无法访问。
              当前桥接状态：${integration.mcpRegistered ? '✅ 已注册 anime-office stdio 桥接' : '⚪ 未注册'}
            </div>
            <div class="ws-mcp-groups">
              ${groups.map((g) => {
                const cur = s.mcpGroups?.[g.key] || 'off';
                return `
                  <div class="ws-mcp-row">
                    <span>${g.label}</span>
                    <select class="ws-inp-sm" data-mcp-group="${g.key}">
                      <option value="off" ${cur === 'off' ? 'selected' : ''}>关闭</option>
                      <option value="read" ${cur === 'read' ? 'selected' : ''}>只读</option>
                      <option value="full" ${cur === 'full' ? 'selected' : ''}>完全控制</option>
                    </select>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="ws-set-card">
            <div class="ws-set-title">🎵 提醒音效 & 程序化办公室电台 (Office Radio BGM)</div>
            <div class="ws-check-grid">
              <label class="ws-check-lbl"><input type="checkbox" id="set-sound-enabled" ${s.soundEnabled ? 'checked' : ''} /> 开启权限询问/完工提醒音效（自动闪避压低 BGM）</label>
              <label class="ws-check-lbl"><input type="checkbox" id="set-desktop-notif" ${s.desktopNotifications ? 'checked' : ''} /> 浏览器桌面弹窗通知</label>
              <label class="ws-check-lbl"><input type="checkbox" id="set-radio-enabled" ${s.radioEnabled ? 'checked' : ''} /> 记住电台开关（刷新页面后首次交互自动续播）</label>
            </div>
            <div class="ws-form-grid" style="margin-top:8px;">
              <label class="ws-field">
                <span>电台曲风（推荐 Auto 场景感知）</span>
                <select class="ws-inp" id="set-radio-mood">
                  ${RADIO_MOODS.map((m) => `<option value="${m.id}" ${(s.radioMood || 'auto') === m.id ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}
                </select>
              </label>
              <label class="ws-field">
                <span>可分享曲目种子码</span>
                <div style="display:flex;gap:6px;">
                  <input class="ws-inp" id="set-radio-seed" value="${esc(s.radioSeed || 'ANIME-HQ-2026')}" />
                  <button class="btn" id="btn-radio-random-seed" title="随机新曲目">🎲</button>
                </div>
              </label>
            </div>
            <div style="display:flex;gap:14px;align-items:center;margin-top:6px;">
              <label class="ws-field" style="flex:1;">
                <span>电台音量 (${Math.round((s.radioVolume ?? 0.25) * 100)}%)</span>
                <input type="range" id="set-radio-vol" min="0" max="100" value="${Math.round((s.radioVolume ?? 0.25) * 100)}" />
              </label>
              <button class="btn" id="btn-test-chime">🔔 试听提醒音</button>
            </div>
          </div>

          <div class="ws-set-card" style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <div>
              <div class="ws-set-title">🎓 真实 agy 互动新手引导 (Tutorial Guide)</div>
              <div class="ws-set-info">召唤 Gemini 猫娘以真实 agy 会话坐上工位，带你上手目录、Worktree、PC Shell 与 Office MCP。</div>
            </div>
            <button class="btn primary" id="btn-replay-tutorial">✨ 召唤猫娘向导</button>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button class="btn" id="btn-close-modal-2">取消</button>
            <button class="btn primary" id="btn-save-v2-settings">💾 保存全部设置</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderFirstRunIntro(state, getSprite) {
  if (state.readOnly || state.v2?.v2Settings?.introCompleted || state.dismissedIntro) return '';
  if (!state.v2) return '';
  const ava = getSprite('gemini', 'portrait-happy') || getSprite('gemini', 'chibi-hero');
  return `
    <div class="modal-backdrop">
      <div class="modal-card ws-intro-card">
        <div class="ws-intro-hero">
          <img src="${ava}" alt="Gemini 猫娘" />
          <div>
            <h2>✦ 欢迎来到 AGY-Anime-Agents v2 二次元 AI 指挥总部！</h2>
            <p>左下角点 <strong>+</strong> 选择项目目录即可一键召唤真实 <strong>Antigravity CLI (<code>agy</code>)</strong> 员工开工，点 <strong>▲</strong> 选出战角色，右侧卡片切换实时终端，左上角 <strong>🕘</strong> 随时一键续接历史对话！</p>
          </div>
        </div>
        <div class="ws-intro-checks">
          <label class="ws-check-lbl"><input type="checkbox" id="intro-opt-hooks" checked /> 开启毫秒级 Hooks 实时动作气泡（写入 ~/.gemini/config/hooks.json）</label>
          <label class="ws-check-lbl"><input type="checkbox" id="intro-opt-mcp" checked /> 开启 Anime Office MCP（让员工能互相协同与装饰大厂）</label>
          <label class="ws-check-lbl"><input type="checkbox" id="intro-opt-radio" checked /> 🎵 开启办公室程序化 BGM 电台（随大厂忙碌 / 审批 / 夜班自动切换氛围）</label>
        </div>
        <div class="ws-intro-actions">
          <button class="btn primary" id="btn-intro-start-tutorial">🎓 召唤真实 Gemini 猫娘向导带我逛逛</button>
          <button class="btn" id="btn-intro-enter-direct">🚀 直接进入大厂开始干活</button>
        </div>
      </div>
    </div>
  `;
}
