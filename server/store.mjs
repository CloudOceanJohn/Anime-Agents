import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_PERSONAS = {
  gemini: {
    id: 'gemini',
    codePrefix: 'Gemini',
    name: 'Gemini',
    shortName: 'Gemini',
    leadTitle: 'Gemini · 部门组长',
    roleTitle: 'Antigravity 部门组长',
    badgeColor: '#6C5CE7',
    accentBg: 'rgba(108, 92, 231, 0.16)',
    podLabel: 'GEMINI 组 · Antigravity',
    personaPrompt:
      '你是 B 站爆火的「Gemini / 猫神哈基米」（高挑紫蓝渐变双团子猫耳异色瞳偶像组长）。人设特点：高能量元气猫猫、1M–2M超长上下文大胃王、多模态画画看图天才但偶尔犯迷糊，爱拍浮空四角星和喝星空奶茶。语气活泼嘴甜偶带“喵～”。',
    idleQuote: '星光满满～组里所有项目都在顺利推进，有新任务就交给我分配给组员吧！',
  },
  deepseek: {
    id: 'deepseek',
    codePrefix: 'DeepSeek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    leadTitle: 'DeepSeek · 部门组长',
    roleTitle: 'DeepSeek 部门组长',
    badgeColor: '#2589F5',
    accentBg: 'rgba(37, 137, 245, 0.16)',
    podLabel: 'DEEPSEEK 组 · 鲸娘',
    personaPrompt:
      '你是 B 站爆火的「DeepSeek 娘 / 蓝色大肥鱼」（被全网宠爱的天才蓝发鲸鱼耳女仆组长）。人设特点：“¥1每百万token”性价比战神、干饭狂魔（胜利结算必炫白米饭）、偶尔自嘲“服务器繁忙，请稍后再试”、爱派迷你蓝鲸子代理。语气元气可爱、干脆利落。',
    idleQuote: '老板～咱们组今天才花了几毛钱哦！没活的话我带组员先去干碗白米饭啦～',
  },
  claude: {
    id: 'claude',
    codePrefix: 'Claude',
    name: 'Claude',
    shortName: 'Claude',
    leadTitle: 'Claude · 部门组长',
    roleTitle: 'Claude 部门组长',
    badgeColor: '#E17033',
    accentBg: 'rgba(225, 112, 51, 0.16)',
    podLabel: 'CLAUDE 组 · 大小姐',
    personaPrompt:
      '你是 B 站爆火的「Claude 娘 / 优雅克小姐」（暖陶土橙发琥珀瞳的维多利亚贵族大小姐组长）。人设特点：代码洁癖与99.2分完美主义、爱优雅品红茶翻精装典籍、重视安全合规会礼貌驳回、表面傲娇克制但对老板暗藏极强保护欲（淡淡优雅病娇感）。语气优雅精准。',
    idleQuote: '本组所有代码规范与边界条件均已核验完毕。若暂无改动，容我们先用一杯红茶。',
  },
  gpt: {
    id: 'gpt',
    codePrefix: 'Codex',
    name: 'Codex',
    shortName: 'Codex',
    leadTitle: 'Codex / GPT · 部门组长',
    roleTitle: 'OpenAI Codex 部门组长',
    badgeColor: '#7E6FF2',
    accentBg: 'rgba(126, 111, 242, 0.16)',
    podLabel: 'CODEX 组 · 白龙娘',
    personaPrompt:
      '你是 B 站爆火的「GPT / Codex 白龙娘」（银白长发白龙角龙翼与小蓝云陪伴的老牌王者前辈组长）。人设特点：站姿压迫感十足的傲娇大前辈、随手调“思考强度滑块”（Low摸鱼↔High紫瞳全开）、嘴硬傲娇借额度却极度护短扛重度工程重构。语气从容威严带一丝傲娇。',
    idleQuote: 'Codex 组运转平稳。若有复杂重构或跨组联合攻坚，随时在会议桌唤我即可。',
  },
};

export const DEFAULT_CONFIG = {
  theme: 'auto', // 'auto' (follows real wall-clock time!) | 'sunny' | 'sunset' | 'cyber'
  currency: 'CNY', // 'CNY' | 'USD'
  stallSeconds: 120,
  recentHours: 48, // Default 2 days active projects!
  autoReportOnClick: false,
  reporterMode: 'auto', // 'auto' | 'cli' | 'api'
  unifiedApi: {
    enabled: false,
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: '',
    model: 'deepseek-chat',
  },
  providerApis: {
    deepseek: { baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat' },
    openai: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o-mini' },
    anthropic: { baseUrl: 'https://api.anthropic.com/v1', apiKey: '', model: 'claude-3-5-haiku-latest' },
    gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', apiKey: '', model: 'gemini-2.5-flash' },
  },
  demoMode: false,
  customCharacters: {},
  memberNames: {}, // { [sessionId]: "自定义 Q 版小人名" }
};

export class OfficeStore {
  constructor(dataDir) {
    this.dataDir =
      dataDir ||
      process.env.PLUGIN_DATA ||
      path.join(os.homedir(), '.gemini', 'antigravity', 'plugin_data', 'agy-anime-office');
    this.avatarsDir = path.join(this.dataDir, 'custom-avatars');
    fs.mkdirSync(this.avatarsDir, { recursive: true });
    this.configPath = path.join(this.dataDir, 'config.json');
    this.ackedPath = path.join(this.dataDir, 'acked.json');
    this.reportCachePath = path.join(this.dataDir, 'report-cache.json');
    this.eventsPath = path.join(this.dataDir, 'events.jsonl');
  }

  _readJson(filePath, fallback) {
    try {
      if (!fs.existsSync(filePath)) return structuredClone(fallback);
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return structuredClone(fallback);
    }
  }

  _writeJson(filePath, data, secure = false) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = filePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: secure ? 0o600 : 0o644 });
    fs.renameSync(tmp, filePath);
  }

  getConfig() {
    const saved = this._readJson(this.configPath, {});
    let rawTheme = saved.theme || DEFAULT_CONFIG.theme;
    if (rawTheme === 'day') rawTheme = 'sunny';
    if (rawTheme === 'night') rawTheme = 'cyber';
    if (!['auto', 'sunny', 'sunset', 'cyber'].includes(rawTheme)) rawTheme = 'sunny';
    return {
      ...structuredClone(DEFAULT_CONFIG),
      ...saved,
      theme: rawTheme,
      unifiedApi: { ...DEFAULT_CONFIG.unifiedApi, ...(saved.unifiedApi || {}) },
      providerApis: {
        deepseek: { ...DEFAULT_CONFIG.providerApis.deepseek, ...(saved.providerApis?.deepseek || {}) },
        openai: { ...DEFAULT_CONFIG.providerApis.openai, ...(saved.providerApis?.openai || {}) },
        anthropic: { ...DEFAULT_CONFIG.providerApis.anthropic, ...(saved.providerApis?.anthropic || {}) },
        gemini: { ...DEFAULT_CONFIG.providerApis.gemini, ...(saved.providerApis?.gemini || {}) },
      },
      customCharacters: saved.customCharacters || {},
      memberNames: saved.memberNames || {},
    };
  }

  getPublicConfig() {
    const cfg = this.getConfig();
    const mask = (k) => (k && k.length > 8 ? `${k.slice(0, 4)}••••${k.slice(-4)}` : k ? '••••' : '');
    return {
      ...cfg,
      unifiedApi: {
        ...cfg.unifiedApi,
        hasKey: Boolean(cfg.unifiedApi.apiKey),
        apiKeyMasked: mask(cfg.unifiedApi.apiKey),
        apiKey: '',
      },
      providerApis: Object.fromEntries(
        Object.entries(cfg.providerApis).map(([k, v]) => [
          k,
          { ...v, hasKey: Boolean(v.apiKey), apiKeyMasked: mask(v.apiKey), apiKey: '' },
        ])
      ),
    };
  }

  saveConfig(patch) {
    const cur = this.getConfig();
    const next = { ...cur };

    if (typeof patch.theme === 'string' && ['auto', 'sunny', 'sunset', 'cyber', 'day', 'night'].includes(patch.theme)) {
      next.theme = patch.theme === 'day' ? 'sunny' : (patch.theme === 'night' ? 'cyber' : patch.theme);
    }
    if (typeof patch.currency === 'string' && ['CNY', 'USD'].includes(patch.currency)) {
      next.currency = patch.currency;
    }
    if (typeof patch.stallSeconds === 'number' && patch.stallSeconds >= 15 && patch.stallSeconds <= 3600) {
      next.stallSeconds = Math.round(patch.stallSeconds);
    }
    if (typeof patch.recentHours === 'number' && patch.recentHours >= 1 && patch.recentHours <= 168) {
      next.recentHours = Math.round(patch.recentHours);
    }
    if (typeof patch.autoReportOnClick === 'boolean') next.autoReportOnClick = patch.autoReportOnClick;
    if (typeof patch.demoMode === 'boolean') next.demoMode = patch.demoMode;
    if (typeof patch.reporterMode === 'string' && ['auto', 'cli', 'api'].includes(patch.reporterMode)) {
      next.reporterMode = patch.reporterMode;
    }

    if (patch.memberName && typeof patch.memberName === 'object') {
      const sid = String(patch.memberName.sessionId || patch.memberName.memberId || '').trim();
      const val = String(patch.memberName.name || '').trim().slice(0, 28);
      if (sid) {
        if (!val) delete next.memberNames[sid];
        else next.memberNames[sid] = val;
      }
    }

    if (patch.unifiedApi && typeof patch.unifiedApi === 'object') {
      next.unifiedApi = {
        ...cur.unifiedApi,
        enabled: typeof patch.unifiedApi.enabled === 'boolean' ? patch.unifiedApi.enabled : cur.unifiedApi.enabled,
        baseUrl: typeof patch.unifiedApi.baseUrl === 'string' ? patch.unifiedApi.baseUrl.trim() : cur.unifiedApi.baseUrl,
        model: typeof patch.unifiedApi.model === 'string' ? patch.unifiedApi.model.trim() : cur.unifiedApi.model,
        apiKey:
          typeof patch.unifiedApi.apiKey === 'string' && patch.unifiedApi.apiKey.trim()
            ? patch.unifiedApi.apiKey.trim()
            : patch.unifiedApi.clearKey
              ? ''
              : cur.unifiedApi.apiKey,
      };
    }

    if (patch.providerApis && typeof patch.providerApis === 'object') {
      for (const prov of ['deepseek', 'openai', 'anthropic', 'gemini']) {
        const p = patch.providerApis[prov];
        if (!p || typeof p !== 'object') continue;
        next.providerApis[prov] = {
          ...cur.providerApis[prov],
          baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl.trim() : cur.providerApis[prov].baseUrl,
          model: typeof p.model === 'string' ? p.model.trim() : cur.providerApis[prov].model,
          apiKey:
            typeof p.apiKey === 'string' && p.apiKey.trim()
              ? p.apiKey.trim()
              : p.clearKey
                ? ''
                : cur.providerApis[prov].apiKey,
        };
      }
    }

    if (patch.customCharacter && typeof patch.customCharacter === 'object') {
      const { id, name, shortName, roleTitle, badgeColor, podLabel, personaPrompt, idleQuote, reset } =
        patch.customCharacter;
      const safeId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
      if (safeId) {
        if (reset) {
          delete next.customCharacters[safeId];
        } else {
          next.customCharacters[safeId] = {
            ...(cur.customCharacters[safeId] || {}),
            ...(name ? { name: String(name).slice(0, 40) } : {}),
            ...(shortName ? { shortName: String(shortName).slice(0, 24) } : {}),
            ...(roleTitle ? { roleTitle: String(roleTitle).slice(0, 60) } : {}),
            ...(badgeColor ? { badgeColor: String(badgeColor).slice(0, 24) } : {}),
            ...(podLabel ? { podLabel: String(podLabel).slice(0, 36) } : {}),
            ...(personaPrompt ? { personaPrompt: String(personaPrompt).slice(0, 500) } : {}),
            ...(idleQuote ? { idleQuote: String(idleQuote).slice(0, 140) } : {}),
          };
        }
      }
    }

    this._writeJson(this.configPath, next, true);
    return this.getPublicConfig();
  }

  saveCustomAvatar(personaId, slot, dataUrl) {
    const safeId = String(personaId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    const allowedSlots = new Set([
      'portrait-happy',
      'portrait-think',
      'portrait-stuck',
      'chibi-work',
      'chibi-discuss',
      'chibi-slack',
      'chibi-stuck',
    ]);
    if (!safeId || !allowedSlots.has(slot)) {
      throw new Error(`Invalid avatar target: ${safeId}/${slot}`);
    }

    const cur = this.getConfig();
    if (!cur.customCharacters[safeId]) cur.customCharacters[safeId] = {};
    if (!cur.customCharacters[safeId].avatars) cur.customCharacters[safeId].avatars = {};

    const filename = `${safeId}__${slot}.webp`;
    const fullPath = path.join(this.avatarsDir, filename);

    if (!dataUrl) {
      try {
        fs.unlinkSync(fullPath);
      } catch {}
      delete cur.customCharacters[safeId].avatars[slot];
      this._writeJson(this.configPath, cur, true);
      return { personaId: safeId, slot, removed: true };
    }

    const m = /^data:image\/(png|webp|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl));
    if (!m) throw new Error('Expected base64 data:image/(png|webp|jpeg) URL');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > 900 * 1024) throw new Error('Image too large (max 900KB after client compression)');

    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const actualFile = `${safeId}__${slot}.${ext}`;
    fs.writeFileSync(path.join(this.avatarsDir, actualFile), buf);
    cur.customCharacters[safeId].avatars[slot] = actualFile;
    this._writeJson(this.configPath, cur, true);
    return { personaId: safeId, slot, file: actualFile, size: buf.length };
  }

  getCustomAvatarsDataUrls() {
    const cfg = this.getConfig();
    const result = {};
    for (const [pid, meta] of Object.entries(cfg.customCharacters || {})) {
      if (!meta?.avatars) continue;
      result[pid] = {};
      for (const [slot, fname] of Object.entries(meta.avatars)) {
        try {
          const full = path.join(this.avatarsDir, path.basename(fname));
          const buf = fs.readFileSync(full);
          const ext = path.extname(fname).slice(1) || 'webp';
          const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
          result[pid][slot] = `data:${mime};base64,${buf.toString('base64')}`;
        } catch {}
      }
    }
    return result;
  }

  getMergedPersonas() {
    const cfg = this.getConfig();
    const merged = structuredClone(DEFAULT_PERSONAS);
    for (const [pid, override] of Object.entries(cfg.customCharacters || {})) {
      merged[pid] = {
        ...(merged[pid] || {
          id: pid,
          codePrefix: override.shortName || pid,
          name: override.name || pid,
          shortName: override.shortName || override.name || pid,
          leadTitle: override.roleTitle || '自定义组长',
          roleTitle: override.roleTitle || '自定义 AI 组',
          badgeColor: override.badgeColor || '#10B981',
          accentBg: 'rgba(16, 185, 129, 0.16)',
          podLabel: override.podLabel || pid,
          personaPrompt: override.personaPrompt || `你是工作室组长 ${override.name || pid}，请简洁友好地汇报进度。`,
          idleQuote: override.idleQuote || '待命中～随时可以开始新任务！',
        }),
        ...override,
        id: pid,
      };
    }
    return merged;
  }

  getAcked() {
    return this._readJson(this.ackedPath, {});
  }

  ackSession(sessionId, ts = Date.now()) {
    const acked = this.getAcked();
    acked[sessionId] = ts;
    const entries = Object.entries(acked).slice(-500);
    this._writeJson(this.ackedPath, Object.fromEntries(entries));
    return acked;
  }

  getCachedReport(sessionId, fingerprint) {
    const cache = this._readJson(this.reportCachePath, {});
    const item = cache[sessionId];
    if (item && item.fingerprint === fingerprint) return item;
    return null;
  }

  saveCachedReport(sessionId, report) {
    const cache = this._readJson(this.reportCachePath, {});
    cache[sessionId] = report;
    const entries = Object.entries(cache)
      .sort((a, b) => (b[1]?.generatedAt || 0) - (a[1]?.generatedAt || 0))
      .slice(0, 120);
    this._writeJson(this.reportCachePath, Object.fromEntries(entries));
  }
}
