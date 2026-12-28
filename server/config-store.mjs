/**
 * Persistent v2 Config, Directories, Roster, Layout, Token & MCP Policy Store.
 * Lives under ~/.anime-agents/ while staying backward-compatible with OfficeStore
 * (scanner.mjs & reporter.mjs) and reading any legacy custom avatars automatically.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DEFAULT_PERSONAS, OfficeStore } from './store.mjs';

export const ANIME_HOME = path.join(os.homedir(), '.anime-agents');

export const DECOR_CATALOG = [
  { id: 'pet_shiba', name: '柴犬实习生', category: 'pet', emoji: '🐕', interactive: true, sounds: ['汪！干劲 +10%', '🐕 摇尾巴求摸头～', '🦴 发现一只隐藏 Bug！'] },
  { id: 'pet_calico', name: '三花猫总监', category: 'pet', emoji: '🐈', interactive: true, sounds: ['喵呜～代码写得不错', '🐾 踩了一脚键盘', '💤 在主机箱上取暖中'] },
  { id: 'pet_whale', name: '迷你蓝鲸摆件', category: 'pet', emoji: '🐋', interactive: true, sounds: ['🐋 算力管够！', '💧 吐出一串泡泡'] },
  { id: 'prop_boba', name: '星空奶茶推车', category: 'furniture', emoji: '🧋', interactive: true, sounds: ['🧋 满杯星空珍珠奶茶！'] },
  { id: 'prop_sakura', name: '室内樱花盆景', category: 'plant', emoji: '🌸', interactive: false },
  { id: 'prop_monstera', name: '龟背竹绿植', category: 'plant', emoji: '🪴', interactive: false },
  { id: 'prop_arcade', name: '复古街机机台', category: 'furniture', emoji: '🕹️', interactive: true, sounds: ['🕹️ INSERT COIN!'] },
  { id: 'prop_coffee', name: '手冲咖啡吧', category: 'furniture', emoji: '☕', interactive: true, sounds: ['☕ 大吉岭红茶与手冲耶加雪菲就绪'] },
  { id: 'prop_server', name: 'GPU 算力机柜', category: 'tech', emoji: '🖥️', interactive: true, sounds: ['⚡ 8×H200 风扇呼呼作响！'] },
  { id: 'prop_figure', name: '手办展示玻璃柜', category: 'furniture', emoji: '🎀', interactive: false },
  { id: 'prop_whiteboard', name: '架构白板', category: 'furniture', emoji: '📋', interactive: false },
  { id: 'prop_cushion', name: '猫耳懒人沙发', category: 'furniture', emoji: '🛋️', interactive: false },
  { id: 'prop_lantern', name: '赛博霓虹灯牌', category: 'decor', emoji: '🏮', interactive: false },
  { id: 'prop_trophy', name: '零Bug金杯', category: 'decor', emoji: '🏆', interactive: true, sounds: ['🏆 连续 7 天 CI 全绿！'] },
];

export const DEFAULT_AREAS = {
  gemini:   { id: 'gemini',   name: '星光工位区 · Gemini',   personaId: 'gemini',   color: '#6C5CE7', directoryIds: [] },
  deepseek: { id: 'deepseek', name: '蓝鲸算力区 · DeepSeek', personaId: 'deepseek', color: '#2589F5', directoryIds: [] },
  claude:   { id: 'claude',   name: '红茶代码区 · Claude',   personaId: 'claude',   color: '#E17033', directoryIds: [] },
  gpt:      { id: 'gpt',      name: '银龙架构区 · Codex',    personaId: 'gpt',      color: '#7E6FF2', directoryIds: [] },
};

export const DEFAULT_ROSTER = [
  {
    id: 'char-gemini',
    name: 'Gemini 猫娘',
    basePersona: 'gemini',
    hueRotate: 0,
    saturate: 100,
    accessory: '✦',
    badgeColor: '#6C5CE7',
    roleTitle: 'Antigravity 星光主力',
    builtIn: true,
  },
  {
    id: 'char-claude',
    name: 'Claude 大小姐',
    basePersona: 'claude',
    hueRotate: 0,
    saturate: 100,
    accessory: '☕',
    badgeColor: '#E17033',
    roleTitle: '优雅代码洁癖架构师',
    builtIn: true,
  },
  {
    id: 'char-gpt',
    name: '白龙娘前辈',
    basePersona: 'gpt',
    hueRotate: 0,
    saturate: 100,
    accessory: '🐉',
    badgeColor: '#7E6FF2',
    roleTitle: '重度重构攻坚主将',
    builtIn: true,
  },
  {
    id: 'char-deepseek',
    name: '鲸鱼女仆',
    basePersona: 'deepseek',
    hueRotate: 0,
    saturate: 100,
    accessory: '🐋',
    badgeColor: '#2589F5',
    roleTitle: '高性价比极速执行官',
    builtIn: true,
  },
];

export const DEFAULT_V2_SETTINGS = {
  permissionMode: 'auto', // 'ask' | 'accept-edits' | 'auto' | 'plan' | 'skip'
  defaultModel: '',
  defaultEffort: 'medium', // 'low' | 'medium' | 'high' | 'xhigh'
  sandboxEnabled: false,
  showStartDirectory: true,
  watchAllSessions: true,
  floorScope: 'active', // 'active' (live & currently active only, like pixel-agents) | '48h' (all 48h history)
  soundEnabled: true,
  soundVolume: 0.6,
  desktopNotifications: true,
  radioEnabled: false,
  radioMood: 'auto', // 'auto' | 'sunny' | 'sunset' | 'cyber' | 'turbo'
  radioVolume: 0.28,
  radioSeed: 'ANIME-HQ-2026',
  introCompleted: false,
  hooksInstalled: false,
  mcpEnabled: true,
  mcpGroups: {
    agents: 'full',      // 'off' | 'read' | 'full'
    shells: 'full',
    directories: 'full',
    layout: 'full',
    characters: 'full',
    help: 'full',
  },
  mcpToolOverrides: {}, // { [toolName]: true | false }
  tutorial: {
    active: false,
    guideAgentId: '',
    quests: {
      addDirectory: false,
      launchAgent: false,
      interactOrShell: false,
      customizeOffice: false,
    },
  },
};

export const DEFAULT_LAYOUT = {
  version: 2,
  areas: structuredClone(DEFAULT_AREAS),
  decor: [],
  seatOverrides: {}, // { [`${personaId}:${seatIndex}`]: { label, pinnedDirectoryId } }
};

export class WorkstationStore extends OfficeStore {
  constructor({ homeDir = ANIME_HOME, legacyDataDir = '' } = {}) {
    super(legacyDataDir);
    this.homeDir = homeDir;
    this.serversDir = path.join(homeDir, 'servers');
    this.mcpAgentsDir = path.join(homeDir, 'mcp-agents');
    this.uploadsDir = path.join(homeDir, 'uploads');
    this.worktreesDir = path.join(homeDir, 'worktrees');
    for (const d of [this.homeDir, this.serversDir, this.mcpAgentsDir, this.uploadsDir, this.worktreesDir]) {
      fs.mkdirSync(d, { recursive: true });
    }

    this.tokenPath = path.join(homeDir, 'standalone-token');
    this.directoriesPath = path.join(homeDir, 'directories.json');
    this.rosterPath = path.join(homeDir, 'characters.json');
    this.layoutPath = path.join(homeDir, 'layout.json');
    this.v2SettingsPath = path.join(homeDir, 'settings.json');
    this.historyPath = path.join(homeDir, 'agent-history.json');

    this._lastAgentLayoutBackup = null;
    this._lastAgentCharacterBackup = null;
  }

  getOrCreateStandaloneToken({ rotate = false } = {}) {
    if (!rotate) {
      try {
        if (fs.existsSync(this.tokenPath)) {
          const t = fs.readFileSync(this.tokenPath, 'utf8').trim();
          if (t.length >= 24) return t;
        }
      } catch {}
    }
    const token = crypto.randomBytes(24).toString('hex');
    fs.writeFileSync(this.tokenPath, token + '\n', { encoding: 'utf8', mode: 0o600 });
    return token;
  }

  // ── V2 Settings ──────────────────────────────────────────────────────────
  getV2Settings() {
    const saved = this._readJson(this.v2SettingsPath, {});
    return {
      ...structuredClone(DEFAULT_V2_SETTINGS),
      ...saved,
      mcpGroups: { ...DEFAULT_V2_SETTINGS.mcpGroups, ...(saved.mcpGroups || {}) },
      mcpToolOverrides: { ...(saved.mcpToolOverrides || {}) },
      tutorial: {
        ...structuredClone(DEFAULT_V2_SETTINGS.tutorial),
        ...(saved.tutorial || {}),
        quests: {
          ...DEFAULT_V2_SETTINGS.tutorial.quests,
          ...(saved.tutorial?.quests || {}),
        },
      },
    };
  }

  saveV2Settings(patch = {}) {
    const cur = this.getV2Settings();
    const next = {
      ...cur,
      ...patch,
      mcpGroups: { ...cur.mcpGroups, ...(patch.mcpGroups || {}) },
      mcpToolOverrides: patch.mcpToolOverrides
        ? { ...cur.mcpToolOverrides, ...patch.mcpToolOverrides }
        : cur.mcpToolOverrides,
      tutorial: patch.tutorial
        ? {
            ...cur.tutorial,
            ...patch.tutorial,
            quests: { ...cur.tutorial.quests, ...(patch.tutorial.quests || {}) },
          }
        : cur.tutorial,
    };
    this._writeJson(this.v2SettingsPath, next, true);
    return next;
  }

  markTutorialQuest(questKey) {
    const s = this.getV2Settings();
    if (!(questKey in s.tutorial.quests)) return s.tutorial;
    if (s.tutorial.quests[questKey]) return s.tutorial;
    s.tutorial.quests[questKey] = true;
    this._writeJson(this.v2SettingsPath, s, true);
    return s.tutorial;
  }

  // ── Directories ──────────────────────────────────────────────────────────
  getDirectories() {
    const list = this._readJson(this.directoriesPath, []);
    return Array.isArray(list) ? list : [];
  }

  saveDirectories(list) {
    const clean = (Array.isArray(list) ? list : []).map((d) => ({
      id: String(d.id || `dir-${crypto.randomBytes(4).toString('hex')}`),
      name: String(d.name || path.basename(d.path || 'project')).slice(0, 60),
      path: path.resolve(String(d.path || '')),
      area: ['gemini', 'deepseek', 'claude', 'gpt'].includes(d.area) ? d.area : 'gemini',
      defaultCharacterId: String(d.defaultCharacterId || ''),
      defaultModel: String(d.defaultModel || ''),
      defaultEffort: String(d.defaultEffort || ''),
      defaultMode: String(d.defaultMode || ''),
      autoWorktree: Boolean(d.autoWorktree),
      addedAt: Number(d.addedAt || Date.now()),
    }));
    this._writeJson(this.directoriesPath, clean);
    return clean;
  }

  addDirectory(entry) {
    const resolved = path.resolve(String(entry.path || ''));
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      throw new Error(`Directory does not exist: ${resolved}`);
    }
    const list = this.getDirectories();
    const existing = list.find((d) => d.path === resolved);
    if (existing) {
      Object.assign(existing, {
        name: entry.name ? String(entry.name).slice(0, 60) : existing.name,
        area: ['gemini', 'deepseek', 'claude', 'gpt'].includes(entry.area) ? entry.area : existing.area,
        defaultCharacterId: entry.defaultCharacterId !== undefined ? String(entry.defaultCharacterId) : existing.defaultCharacterId,
        defaultModel: entry.defaultModel !== undefined ? String(entry.defaultModel) : existing.defaultModel,
        defaultEffort: entry.defaultEffort !== undefined ? String(entry.defaultEffort) : existing.defaultEffort,
        defaultMode: entry.defaultMode !== undefined ? String(entry.defaultMode) : existing.defaultMode,
        autoWorktree: entry.autoWorktree !== undefined ? Boolean(entry.autoWorktree) : existing.autoWorktree,
      });
      return { directory: existing, directories: this.saveDirectories(list) };
    }
    const dir = {
      id: `dir-${crypto.randomBytes(4).toString('hex')}`,
      name: String(entry.name || path.basename(resolved)).slice(0, 60),
      path: resolved,
      area: ['gemini', 'deepseek', 'claude', 'gpt'].includes(entry.area) ? entry.area : 'gemini',
      defaultCharacterId: String(entry.defaultCharacterId || ''),
      defaultModel: String(entry.defaultModel || ''),
      defaultEffort: String(entry.defaultEffort || ''),
      defaultMode: String(entry.defaultMode || ''),
      autoWorktree: Boolean(entry.autoWorktree),
      addedAt: Date.now(),
    };
    list.push(dir);
    this.markTutorialQuest('addDirectory');
    return { directory: dir, directories: this.saveDirectories(list) };
  }

  updateDirectory(id, patch) {
    const list = this.getDirectories();
    const item = list.find((d) => d.id === id);
    if (!item) throw new Error(`Directory not found: ${id}`);
    if (patch.path) {
      const resolved = path.resolve(String(patch.path));
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
        throw new Error(`Directory does not exist: ${resolved}`);
      }
      item.path = resolved;
    }
    if (patch.name !== undefined) item.name = String(patch.name).slice(0, 60);
    if (patch.area && ['gemini', 'deepseek', 'claude', 'gpt'].includes(patch.area)) item.area = patch.area;
    if (patch.defaultCharacterId !== undefined) item.defaultCharacterId = String(patch.defaultCharacterId);
    if (patch.defaultModel !== undefined) item.defaultModel = String(patch.defaultModel);
    if (patch.defaultEffort !== undefined) item.defaultEffort = String(patch.defaultEffort);
    if (patch.defaultMode !== undefined) item.defaultMode = String(patch.defaultMode);
    if (patch.autoWorktree !== undefined) item.autoWorktree = Boolean(patch.autoWorktree);
    return { directory: item, directories: this.saveDirectories(list) };
  }

  removeDirectory(id) {
    const list = this.getDirectories().filter((d) => d.id !== id);
    return this.saveDirectories(list);
  }

  // ── Character Roster ─────────────────────────────────────────────────────
  getRoster() {
    const saved = this._readJson(this.rosterPath, null);
    if (!Array.isArray(saved) || saved.length === 0) return structuredClone(DEFAULT_ROSTER);
    // Ensure built-in 4 iconic anime characters exist
    const byId = new Map(saved.map((c) => [c.id, c]));
    for (const def of DEFAULT_ROSTER) {
      if (!byId.has(def.id)) saved.unshift(structuredClone(def));
    }
    return saved;
  }

  saveRoster(list, { byAgent = '' } = {}) {
    if (byAgent) {
      this._lastAgentCharacterBackup = { agentName: byAgent, ts: Date.now(), roster: this.getRoster() };
    }
    const clean = (Array.isArray(list) ? list : []).map((c) => ({
      id: String(c.id || `char-${crypto.randomBytes(4).toString('hex')}`),
      name: String(c.name || '未命名员工').slice(0, 32),
      basePersona: ['gemini', 'deepseek', 'claude', 'gpt'].includes(c.basePersona) ? c.basePersona : 'gemini',
      hueRotate: Math.max(-180, Math.min(180, Number(c.hueRotate) || 0)),
      saturate: Math.max(40, Math.min(220, Number(c.saturate ?? 100))),
      accessory: String(c.accessory || '').slice(0, 8),
      badgeColor: String(c.badgeColor || DEFAULT_PERSONAS[c.basePersona || 'gemini']?.badgeColor || '#6C5CE7').slice(0, 24),
      roleTitle: String(c.roleTitle || 'Antigravity 员工').slice(0, 48),
      builtIn: Boolean(c.builtIn),
    }));
    this._writeJson(this.rosterPath, clean);
    return clean;
  }

  upsertCharacter(charInput, { byAgent = '' } = {}) {
    const list = this.getRoster();
    const idx = charInput.id ? list.findIndex((c) => c.id === charInput.id) : -1;
    let saved;
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...charInput, id: list[idx].id };
      saved = list[idx];
    } else {
      saved = {
        id: `char-${crypto.randomBytes(4).toString('hex')}`,
        name: String(charInput.name || '新二次元员工').slice(0, 32),
        basePersona: ['gemini', 'deepseek', 'claude', 'gpt'].includes(charInput.basePersona)
          ? charInput.basePersona
          : 'gemini',
        hueRotate: Number(charInput.hueRotate) || 0,
        saturate: Number(charInput.saturate ?? 100),
        accessory: String(charInput.accessory || '✦').slice(0, 8),
        badgeColor: String(charInput.badgeColor || '#6C5CE7'),
        roleTitle: String(charInput.roleTitle || 'Antigravity 特派员').slice(0, 48),
        builtIn: false,
      };
      list.push(saved);
    }
    this.markTutorialQuest('customizeOffice');
    return { character: saved, roster: this.saveRoster(list, { byAgent }) };
  }

  deleteCharacter(id, { byAgent = '' } = {}) {
    const list = this.getRoster();
    const target = list.find((c) => c.id === id);
    if (!target) throw new Error(`Character not found: ${id}`);
    if (target.builtIn) throw new Error('Built-in anime lead characters cannot be deleted (you can edit or duplicate them).');
    return this.saveRoster(list.filter((c) => c.id !== id), { byAgent });
  }

  undoAgentCharacterEdit() {
    if (!this._lastAgentCharacterBackup) return { ok: false, reason: 'No agent character edit to undo' };
    const snap = this._lastAgentCharacterBackup;
    this._lastAgentCharacterBackup = null;
    return { ok: true, agentName: snap.agentName, roster: this.saveRoster(snap.roster) };
  }

  // ── Layout & Decor ───────────────────────────────────────────────────────
  getLayout() {
    const saved = this._readJson(this.layoutPath, null);
    if (!saved || typeof saved !== 'object') return structuredClone(DEFAULT_LAYOUT);
    // Clean out legacy default emoji pets so the hand-drawn anime HQ stays pure
    const cleanDecor = (Array.isArray(saved.decor) ? saved.decor : []).filter(
      (d) => d && d.id !== 'dec-pet-1' && d.id !== 'dec-pet-2'
    );
    return {
      version: 2,
      areas: { ...structuredClone(DEFAULT_AREAS), ...(saved.areas || {}) },
      decor: cleanDecor,
      seatOverrides: saved.seatOverrides && typeof saved.seatOverrides === 'object' ? saved.seatOverrides : {},
    };
  }

  saveLayout(nextLayout, { byAgent = '' } = {}) {
    if (byAgent) {
      this._lastAgentLayoutBackup = { agentName: byAgent, ts: Date.now(), layout: this.getLayout() };
    } else {
      // User manual edit invalidates agent undo (user unsaved/saved work wins)
      this._lastAgentLayoutBackup = null;
    }
    const clean = {
      version: 2,
      areas: { ...structuredClone(DEFAULT_AREAS), ...(nextLayout.areas || {}) },
      decor: (Array.isArray(nextLayout.decor) ? nextLayout.decor : []).slice(0, 64).map((d) => ({
        id: String(d.id || `dec-${crypto.randomBytes(4).toString('hex')}`),
        catalogId: String(d.catalogId || 'prop_sakura'),
        x: Math.max(2, Math.min(98, Number(d.x) || 50)),
        y: Math.max(14, Math.min(96, Number(d.y) || 75)),
        scale: Math.max(0.6, Math.min(1.8, Number(d.scale) || 1)),
        flipX: Boolean(d.flipX),
        tint: Math.max(-180, Math.min(180, Number(d.tint) || 0)),
        label: String(d.label || '').slice(0, 32),
      })),
      seatOverrides: nextLayout.seatOverrides && typeof nextLayout.seatOverrides === 'object' ? nextLayout.seatOverrides : {},
    };
    this._writeJson(this.layoutPath, clean);
    this.markTutorialQuest('customizeOffice');
    return clean;
  }

  undoAgentLayoutEdit() {
    if (!this._lastAgentLayoutBackup) return { ok: false, reason: 'No agent layout edit to undo' };
    const snap = this._lastAgentLayoutBackup;
    this._lastAgentLayoutBackup = null;
    this._writeJson(this.layoutPath, snap.layout);
    return { ok: true, agentName: snap.agentName, layout: snap.layout };
  }

  getLastAgentUndoInfo() {
    return {
      layout: this._lastAgentLayoutBackup ? { agentName: this._lastAgentLayoutBackup.agentName, ts: this._lastAgentLayoutBackup.ts } : null,
      characters: this._lastAgentCharacterBackup ? { agentName: this._lastAgentCharacterBackup.agentName, ts: this._lastAgentCharacterBackup.ts } : null,
    };
  }

  // ── Session Character Memory (so resumed conversations keep their character!) ─
  getSessionCharacterMap() {
    return this._readJson(this.historyPath, {});
  }

  rememberSessionCharacter(conversationId, info) {
    if (!conversationId) return;
    const map = this.getSessionCharacterMap();
    map[conversationId] = { ...(map[conversationId] || {}), ...info, updatedAt: Date.now() };
    const keys = Object.keys(map);
    if (keys.length > 400) {
      keys.sort((a, b) => (map[a].updatedAt || 0) - (map[b].updatedAt || 0));
      for (const k of keys.slice(0, keys.length - 400)) delete map[k];
    }
    this._writeJson(this.historyPath, map);
  }

  // ── Server & MCP Agent Registries ────────────────────────────────────────
  registerServer({ port, host, url, bridgeSecret, sharedMcpToken = '' }) {
    const file = path.join(this.serversDir, `${process.pid}.json`);
    this._writeJson(file, { pid: process.pid, port, host, url, bridgeSecret, sharedMcpToken, startedAt: Date.now() }, true);
    return () => {
      try { fs.unlinkSync(file); } catch {}
    };
  }

  registerMcpAgentPid(pid, { agentId, token, serverUrl }) {
    if (!pid) return;
    const file = path.join(this.mcpAgentsDir, `${pid}.json`);
    this._writeJson(file, { pid, agentId, token, serverUrl, ts: Date.now() }, true);
  }

  unregisterMcpAgentPid(pid) {
    if (!pid) return;
    try { fs.unlinkSync(path.join(this.mcpAgentsDir, `${pid}.json`)); } catch {}
  }
}
