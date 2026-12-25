import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

function findBinary(name) {
  const candidates = [
    path.join(os.homedir(), '.npm-global', 'bin', name),
    path.join('/opt/homebrew/bin', name),
    path.join('/usr/local/bin', name),
    path.join(os.homedir(), '.local', 'bin', name),
    name,
  ];
  for (const c of candidates) {
    if (c === name) return name;
    try {
      fs.accessSync(c, fs.constants.X_OK);
      return c;
    } catch {}
  }
  return null;
}

function buildCompactDigest(session, agent) {
  if (!session) {
    return {
      fingerprint: `idle:${agent.personaId}:${agent.isProcessOnline}`,
      text: `当前没有活跃任务。本机进程在线状态：${agent.isProcessOnline ? '进程在线待命' : '暂未运行'}。`,
    };
  }
  const stepsText = (session.recentSteps || [])
    .filter((s) => !s.noisy)
    .slice(0, 8)
    .map((s, i) => `${i + 1}. [${s.status}] ${s.name}: ${s.summary || s.detail || ''}`)
    .join('\n');

  const filesText = (session.editedFiles || []).slice(0, 8).join(', ') || '暂无';
  const u = session.usage || {};
  const text = [
    `平台: ${session.platform} | 模型: ${session.model}`,
    `项目: ${session.project}${session.cwd ? ` (${session.cwd})` : ''}`,
    `任务标题: ${session.title}`,
    `当前状态: ${session.state}${session.stallReason ? ` (${session.stallReason})` : ''}`,
    session.timerInfo ? `定时闹钟: 总时长 ${Math.round(session.timerInfo.durationSec / 60)}分钟，剩余 ${Math.round(session.timerInfo.remainingSec / 60)}分钟，逾期 ${Math.round(session.timerInfo.overdueSec / 60)}分钟，目标: ${session.timerInfo.prompt}` : '',
    u.totalTokens ? `API 消耗: ${(u.totalTokens / 1e6).toFixed(2)}M tokens (缓存命中 ${u.cacheHitPct}%), 估算 ¥${u.costCny}` : '',
    `最后更新时间距今: ${session.ageSec} 秒`,
    `最近动作: ${session.lastActivity || '无'}`,
    session.lastError ? `最近报错: ${session.lastError}` : '',
    agent.collaboration ? `协作状态: ${agent.collaboration.reason}` : '',
    `近期修改文件: ${filesText}`,
    stepsText ? `最近步骤:\n${stepsText}` : '',
    session.lastAssistantSnippet ? `最近回复摘要: ${session.lastAssistantSnippet}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const fp = crypto
    .createHash('sha256')
    .update(`${session.id}|${session.updatedAt}|${session.state}|${session.lastActivity}|${session.lastError}`)
    .digest('hex')
    .slice(0, 16);

  return { fingerprint: fp, text };
}

function buildPrompts(persona, digestText) {
  const system = [
    persona.personaPrompt,
    '你正在“AGY 二次元 Office”插件中向老板口头汇报自己当前负责的项目进度。',
    '请严格基于下面提供的真实日志摘要回答，绝不编造不存在的文件或结果。',
    '必须只输出一个合法 JSON 对象（不要 markdown 代码块，不要多余解释），格式如下：',
    '{"personaLine":"2~3句贴合人设的生动第一人称口头汇报","done":"已完成内容（一句话）","current":"当前正在做的步骤或卡点原因（一句话）","next":"下一步建议或是否需要老板介入（一句话）","mood":"happy 或 think 或 stuck"}',
  ].join('\n');

  const user = `请根据以下实时运行摘要，向老板汇报：\n\n${digestText}`;
  return { system, user };
}

function extractJsonObject(raw) {
  const s = String(raw || '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(s);
  const body = fenced ? fenced[1].trim() : s;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(body.slice(start, end + 1));
    if (obj && typeof obj.personaLine === 'string') return obj;
  } catch {}
  return null;
}

async function callOpenAiCompatApi({ baseUrl, apiKey, model, system, user }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      max_tokens: 420,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(22000),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 140)}`);
  }
  const data = await resp.json();
  const content = data?.choices?.[0]?.message?.content || '';
  return { content, modelUsed: data?.model || model, providerUsed: `API (${model})` };
}

async function callAnthropicApi({ baseUrl, apiKey, model, system, user }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/messages`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: 420,
      system,
      messages: [{ role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(22000),
  });
  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 140)}`);
  }
  const data = await resp.json();
  const content = data?.content?.[0]?.text || '';
  return { content, modelUsed: data?.model || model, providerUsed: `Anthropic API (${model})` };
}

async function tryLocalCli(personaId, system, user) {
  const combinedPrompt = `${system}\n\n${user}`;
  const env = { ...process.env, PATH: `${path.join(os.homedir(), '.npm-global', 'bin')}:/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}` };
  const tmpCwd = os.tmpdir();

  if (personaId === 'claude') {
    const bin = findBinary('claude');
    if (bin) {
      const { stdout } = await execFileAsync(bin, ['-p', combinedPrompt, '--model', 'haiku'], {
        cwd: tmpCwd,
        env,
        timeout: 26000,
        maxBuffer: 1024 * 1024,
      });
      return { content: stdout, modelUsed: 'claude-haiku (local CLI)', providerUsed: 'Claude Code CLI' };
    }
  }

  if (personaId === 'gpt') {
    const bin = findBinary('codex');
    if (bin) {
      const outFile = path.join(tmpCwd, `agy-office-codex-report-${Date.now()}.txt`);
      try {
        const { stdout } = await execFileAsync(
          bin,
          ['exec', '--skip-git-repo-check', '-o', outFile, combinedPrompt],
          {
            cwd: tmpCwd,
            env,
            timeout: 30000,
            maxBuffer: 1024 * 1024,
          }
        );
        const text = fs.existsSync(outFile) ? fs.readFileSync(outFile, 'utf8') : stdout;
        return { content: text, modelUsed: 'codex (local CLI)', providerUsed: 'Codex CLI' };
      } finally {
        try {
          fs.unlinkSync(outFile);
        } catch {}
      }
    }
  }

  if (personaId === 'gemini') {
    const agyBin = findBinary('agy');
    if (agyBin) {
      const { stdout } = await execFileAsync(agyBin, ['-p', combinedPrompt, '--model', 'gemini-helium-low'], {
        cwd: tmpCwd,
        env,
        timeout: 26000,
        maxBuffer: 1024 * 1024,
      });
      return { content: stdout, modelUsed: 'gemini-helium-low (agy CLI)', providerUsed: 'Antigravity CLI (He)' };
    }
    const gemBin = findBinary('gemini');
    if (gemBin) {
      const { stdout } = await execFileAsync(gemBin, ['-p', combinedPrompt], {
        cwd: tmpCwd,
        env,
        timeout: 26000,
        maxBuffer: 1024 * 1024,
      });
      return { content: stdout, modelUsed: 'gemini (local CLI)', providerUsed: 'Gemini CLI' };
    }
  }

  return null;
}

function buildLocalFallbackReport(persona, session, agent, errorNote = '') {
  if (!session) {
    return {
      personaLine: persona.idleQuote || '目前暂无活跃任务，随时待命～',
      done: '当前无正在进行的项目会话',
      current: agent.isProcessOnline ? '进程在线待命中' : '离线休息中',
      next: '派发新任务后我就会自动上工位啦！',
      mood: 'happy',
      providerUsed: '本地零额度引擎',
      modelUsed: 'rule-digest',
      note: errorNote,
    };
  }

  const stateLines = {
    waiting_timer: {
      gemini: `老板放心～「${session.project}」正在安静等待定时闹钟倒计时呢（${session.lastActivity}），后台训练稳稳的，绝不是卡死哦！`,
      deepseek: `报告老板！「${session.project}」已经设好定时闹钟挂机等结果啦（${session.lastActivity}），到点我立刻巡检～`,
      claude: `「${session.project}」正处于正常的定时等待期（${session.lastActivity}），一切井然有序，无需忧虑。`,
      gpt: `「${session.project}」当前处于定时巡检等待中（${session.lastActivity}），到时会自动唤醒复核。`,
    },
    stalled: {
      gemini: `呜哇老板快来救场！我在「${session.project}」卡住了，${session.stallReason || '好久没动静啦'}！点下面的「一键新窗无损接力」我马上换个干净通道接着跑！`,
      deepseek: `老板不好啦！我在「${session.project}」这里卡住了（${session.stallReason || '超时静默'}），真不是我偷懒去干饭呀！`,
      claude: `失礼了，在「${session.project}」的推进遇到了阻塞：${session.stallReason || '长时间无响应'}。建议使用下方一键接力功能恢复。`,
      gpt: `抱歉让你久等了，「${session.project}」这边出现了停滞（${session.stallReason || '长时间未推进'}），建议检查当前步骤或一键接力续跑。`,
    },
    working: {
      gemini: `老板放心～我正在「${session.project}」全速推进中！刚刚在执行 ${session.lastTool || '任务步骤'}，一切顺畅！`,
      deepseek: `报告老板！正在「${session.project}」疯狂敲代码中，性价比拉满！当前动作：${session.lastActivity}～`,
      claude: `正在严谨处理「${session.project}」，当前步骤为 ${session.lastActivity}，请稍候片刻。`,
      gpt: `「${session.project}」正在有序推进中。当前正在处理 ${session.lastActivity}，进度正常。`,
    },
    done: {
      gemini: `耶～「${session.project}」这一轮已经顺利完工啦！快验收一下，没事我就去玩会儿掌机喝奶茶咯～`,
      deepseek: `老板验收啦！「${session.project}」这波已经做完啦，省了不少额度呢，我可以去干碗白米饭了吗？`,
      claude: `「${session.project}」本阶段修改与核验已完成，请您过目。若无异议，我便先去用下午茶了。`,
      gpt: `「${session.project}」的当前任务已全部完成，详情可在右侧时间线查看。随时准备下一项协作。`,
    },
  };

  const bucket =
    session.state === 'timer_stuck' || session.state === 'stalled' || session.state === 'error' || session.state === 'waiting_input'
      ? 'stalled'
      : session.state === 'waiting_timer'
        ? 'waiting_timer'
        : session.state === 'working' || session.state === 'thinking'
          ? 'working'
          : 'done';

  const mood = bucket === 'stalled' ? 'stuck' : session.state === 'thinking' || bucket === 'waiting_timer' ? 'think' : 'happy';
  const personaLine =
    stateLines[bucket][persona.id] ||
    `正在汇报「${session.project}」：当前状态 ${session.state}，最近动作 ${session.lastActivity}。`;

  return {
    personaLine,
    done:
      session.editedFiles?.length > 0
        ? `已涉及 ${session.editedFiles.length} 个文件（如 ${session.editedFiles.slice(-2).map((f) => path.basename(f)).join('、')}）`
        : session.lastAssistantSnippet?.slice(0, 60) || `已完成 ${session.recentSteps?.length || 0} 个近期步骤`,
    current: session.stallReason || session.lastActivity || '当前处于空闲/待命状态',
    next:
      bucket === 'stalled'
        ? '建议立即切回对应窗口检查报错、网络代理或审批弹窗'
        : bucket === 'working'
          ? '继续等待当前工具/推理完成，无需打断'
          : '点击「已验收」让角色休息，或继续下发新任务',
    mood,
    providerUsed: '本地零额度摘要（未调用外部额度）',
    modelUsed: 'local-digest',
    note: errorNote,
  };
}

export async function generatePersonaReport({ store, snapshot, personaId, sessionId, forceRefresh = false }) {
  const cfg = store.getConfig();
  const personas = store.getMergedPersonas();
  const agent = snapshot.agents.find((a) => a.personaId === personaId);
  if (!agent) throw new Error(`Unknown persona: ${personaId}`);

  const persona = personas[personaId] || agent.meta;
  const session =
    (sessionId && snapshot.sessions.find((s) => s.id === sessionId)) || agent.primarySession || null;

  const { fingerprint, text: digestText } = buildCompactDigest(session, agent);
  const cacheKey = session ? session.id : `idle:${personaId}`;

  if (!forceRefresh) {
    const cached = store.getCachedReport(cacheKey, fingerprint);
    if (cached) {
      return { ...cached, cached: true };
    }
  }

  const { system, user } = buildPrompts(persona, digestText);
  let llmRes = null;
  let lastErr = '';

  const providerKeyMap = { gemini: 'gemini', deepseek: 'deepseek', claude: 'anthropic', gpt: 'openai' };
  const provKey = providerKeyMap[personaId] || 'openai';
  const envKeyMap = {
    deepseek: process.env.DEEPSEEK_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    gemini: process.env.GEMINI_API_KEY,
  };

  try {
    // 1. Unified API override (if user explicitly enabled a cheap unified reporter like DeepSeek API)
    if (cfg.unifiedApi?.enabled && cfg.unifiedApi?.apiKey) {
      llmRes = await callOpenAiCompatApi({
        baseUrl: cfg.unifiedApi.baseUrl,
        apiKey: cfg.unifiedApi.apiKey,
        model: cfg.unifiedApi.model,
        system,
        user,
      });
    }

    // 1.5. Official Antigravity Gemini Helium (`gemini-helium-low`, fast low-quota He!)
    if (!llmRes && cfg.reporterMode !== 'api') {
      llmRes = await tryAntigravityHelium(system, user, 'gemini-helium-low');
    }

    // 2. Matching provider API key (from plugin settings or environment)
    if (!llmRes && cfg.reporterMode !== 'cli') {
      const provCfg = cfg.providerApis?.[provKey];
      const apiKey = provCfg?.apiKey || envKeyMap[provKey] || '';
      if (apiKey) {
        if (provKey === 'anthropic') {
          llmRes = await callAnthropicApi({
            baseUrl: provCfg?.baseUrl || 'https://api.anthropic.com/v1',
            apiKey,
            model: provCfg?.model || 'claude-3-5-haiku-latest',
            system,
            user,
          });
        } else {
          llmRes = await callOpenAiCompatApi({
            baseUrl: provCfg?.baseUrl || 'https://api.deepseek.com/v1',
            apiKey,
            model: provCfg?.model || 'deepseek-chat',
            system,
            user,
          });
        }
      }
    }

    // 3. Matching local installed CLI (uses user's existing local CLI login!)
    if (!llmRes && cfg.reporterMode !== 'api') {
      llmRes = await tryLocalCli(personaId, system, user);
    }
  } catch (err) {
    lastErr = String(err?.message || err).slice(0, 140);
  }

  let report;
  if (llmRes?.content) {
    const parsed = extractJsonObject(llmRes.content);
    if (parsed) {
      report = {
        personaLine: parsed.personaLine,
        done: parsed.done || '已汇总近期进度',
        current: parsed.current || session?.lastActivity || '推进中',
        next: parsed.next || '按计划继续执行',
        mood: ['happy', 'think', 'stuck'].includes(parsed.mood) ? parsed.mood : 'happy',
        providerUsed: llmRes.providerUsed,
        modelUsed: llmRes.modelUsed,
        usedQuota: true,
      };
    } else {
      report = {
        personaLine: llmRes.content.replace(/\s+/g, ' ').trim().slice(0, 260),
        done: '见上方口头汇报',
        current: session?.stallReason || session?.lastActivity || '进行中',
        next: '可继续追问或切换对应窗口查看',
        mood: session?.state === 'stalled' ? 'stuck' : 'happy',
        providerUsed: llmRes.providerUsed,
        modelUsed: llmRes.modelUsed,
        usedQuota: true,
      };
    }
  } else {
    const fallback = buildLocalFallbackReport(
      persona,
      session,
      agent,
      lastErr || '可在右上角「⚙️ 设置」中填写 API Key（或安装对应本地 CLI）以启用真人 AI 额度语音感汇报'
    );
    report = { ...fallback, usedQuota: false };
  }

  const finalRecord = {
    ...report,
    fingerprint,
    sessionId: cacheKey,
    personaId,
    generatedAt: Date.now(),
    cached: false,
  };

  // Cache LLM reports (so repeated clicks don't burn quota!)
  if (finalRecord.usedQuota) {
    store.saveCachedReport(cacheKey, finalRecord);
  }
  return finalRecord;
}

// ─────────────────────────────────────────────────────────────────────────────
// Official Antigravity Gemini Helium ("He" = `gemini-helium-low`) Ephemeral Chat Bridge
// Uses documented `product.v1.ConversationService` (Create -> Poll -> Read -> Delete)
// ─────────────────────────────────────────────────────────────────────────────

async function tryAntigravityHelium(system, user, modelId = 'gemini-helium-low') {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!addr || !csrf) return null;

  const headers = {
    'Content-Type': 'application/json',
    'Connect-Protocol-Version': '1',
    'x-antigravity-csrf-token': csrf,
  };

  const fullPrompt = `[AGY_OFFICE_CHAT_EPHEMERAL]\n${system}\n\n${user}\n\n（重要：绝对不要调用任何工具、不要读写文件、不要联网，请直接用简短生动的中文自然语言作答！）`;
  let cid = '';
  try {
    const createResp = await fetch(`http://${addr}/product.v1.ConversationService/CreateConversation`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: '[Office Chat] He',
        model: modelId,
        tags: ['agy-anime-office-chat'],
        prompt: [{ text: fullPrompt }],
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!createResp.ok) return null;
    const created = await createResp.json();
    cid = created?.conversation?.id || '';
    if (!cid) return null;

    // Poll GetConversation cleanly up to 20s until RUN_STATE_IDLE
    for (let i = 0; i < 45; i++) {
      await new Promise((r) => setTimeout(r, 450));
      const gResp = await fetch(`http://${addr}/product.v1.ConversationService/GetConversation`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ conversationId: cid }),
        signal: AbortSignal.timeout(6000),
      });
      if (!gResp.ok) break;
      const g = await gResp.json();
      const rs = g?.conversation?.state?.runState || '';
      if (rs === 'RUN_STATE_IDLE' && i >= 1) break;
    }

    const tp = path.join(os.homedir(), '.gemini', 'antigravity', 'brain', cid, '.system_generated', 'logs', 'transcript.jsonl');
    if (fs.existsSync(tp)) {
      const lines = fs.readFileSync(tp, 'utf8').split('\n').filter(Boolean);
      for (const l of lines.reverse()) {
        try {
          const o = JSON.parse(l);
          if (o.type === 'PLANNER_RESPONSE' && o.content && typeof o.content === 'string') {
            return {
              content: o.content.trim(),
              modelUsed: o.model || modelId,
              providerUsed: 'Antigravity Gemini Helium (He)',
            };
          }
        } catch {}
      }
    }
    return null;
  } finally {
    if (cid) {
      fetch(`http://${addr}/product.v1.ConversationService/DeleteConversation`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ conversationId: cid }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Direct Interactive Chat with a Department Lead OR a Specific Q-Version Member!
// Supports `@Gemini-B` / `@炼丹主厨-Gemini` smart mention routing!
// ─────────────────────────────────────────────────────────────────────────────

function resolveMentionTarget(snapshot, fallbackPersonaId, fallbackSessionId, rawMessage) {
  const msg = String(rawMessage || '').trim();
  const mentionMatch = /^@([^\s,，:：]+)\s*(.*)$/s.exec(msg);
  if (!mentionMatch) {
    return { personaId: fallbackPersonaId, sessionId: fallbackSessionId, cleanMessage: msg, mentionedName: '' };
  }
  const token = mentionMatch[1].toLowerCase().replace(/[-_\s]/g, '');
  const rest = mentionMatch[2].trim() || '汇报一下你现在干到哪步了、花了多少、有没有卡住？';

  // Match against any Q-member's displayName OR defaultCodeName (e.g. @GeminiB -> Gemini-B, @炼丹主厨 -> 炼丹主厨-Gemini!)
  for (const m of snapshot.members || []) {
    const dNorm = String(m.displayName || '').toLowerCase().replace(/[-_\s]/g, '');
    const cNorm = String(m.defaultCodeName || '').toLowerCase().replace(/[-_\s]/g, '');
    if (dNorm === token || cNorm === token || dNorm.includes(token) || (token.length >= 4 && cNorm.includes(token))) {
      return { personaId: m.personaId, sessionId: m.memberId, cleanMessage: rest, mentionedName: m.displayName };
    }
  }
  // Match against a Team Lead (e.g. @Gemini, @Codex, @DeepSeek, @Claude)
  for (const sq of snapshot.squads || []) {
    const nNorm = String(sq.meta?.name || '').toLowerCase().replace(/[-_\s]/g, '');
    if (nNorm === token || sq.personaId === token) {
      return { personaId: sq.personaId, sessionId: '', cleanMessage: rest, mentionedName: sq.meta.name };
    }
  }
  return { personaId: fallbackPersonaId, sessionId: fallbackSessionId, cleanMessage: msg, mentionedName: '' };
}

function buildChatContext({ snapshot, personaId, sessionId }) {
  const squad = snapshot.squads?.find((s) => s.personaId === personaId);
  if (!squad) return { mode: 'lead', squad: null, member: null, contextText: '暂无本组上下文。' };

  if (sessionId) {
    const member = squad.allMembers?.find((m) => m.memberId === sessionId || m.session?.id === sessionId);
    const s = member?.session;
    if (member && s) {
      const stepsText = (s.missionSteps || []).map((st) => `[${st.status}] ${st.title}`).join('\n');
      const recentText = (s.recentSteps || []).filter((x) => !x.noisy).slice(0, 8).map((x) => `- ${x.name}: ${x.summary}`).join('\n');
      const u = s.usage || {};
      const contextText = [
        `你现在是「${member.displayName}」（所属组长：${squad.meta.name}），正在向老板汇报并回答关于「${s.title}」这条对话的问题。`,
        `平台: ${s.platform} | 模型: ${s.model} | 当前状态: ${s.state}${s.stallReason ? ` (${s.stallReason})` : ''}`,
        s.timerInfo ? `定时任务: 总 ${Math.round(s.timerInfo.durationSec / 60)} 分钟，剩余 ${Math.round(s.timerInfo.remainingSec / 60)} 分钟，目标：${s.timerInfo.prompt}` : '',
        `近 48h 消耗: ${(u.totalTokens / 1e6).toFixed(2)}M tokens (输入 ${(u.inputTokens / 1e6).toFixed(2)}M / 缓存 ${(u.cacheReadTokens / 1e6).toFixed(2)}M [${u.cacheHitPct}%] / 输出 ${(u.outputTokens / 1e6).toFixed(2)}M)，预估 $${u.costUsd?.toFixed(2) || '0.00'} (¥${u.costCny?.toFixed(2) || '0.00'})`,
        `摘要: ${s.conciseSummary || s.lastActivity}`,
        stepsText ? `任务清单:\n${stepsText}` : '',
        s.editedFiles?.length ? `涉及文件: ${s.editedFiles.map((f) => path.basename(f)).join(', ')}` : '',
        recentText ? `近期动作:\n${recentText}` : '',
        s.lastAssistantSnippet ? `最近回复摘录: ${s.lastAssistantSnippet}` : '',
      ].filter(Boolean).join('\n');
      return { mode: 'member', squad, member, contextText };
    }
  }

  // Team Lead Mode: knows EVERY 48h conversation in her squad and exact summed totals!
  const u = squad.usage || {};
  const membersText = (squad.allMembers || []).length > 0
    ? squad.allMembers.map((m) => {
        const s = m.session;
        return `- ${m.displayName}（${s.title}）| 状态: ${m.state} | 近48h: ${(s.usage.totalTokens / 1e6).toFixed(2)}M tok / $${s.usage.costUsd.toFixed(2)} (¥${s.usage.costCny.toFixed(2)}) | 进展: ${s.conciseSummary || s.lastActivity}`;
      }).join('\n')
    : '近 48 小时本组暂无活跃对话（$0.00）。';

  const contextText = [
    `你现在是「${squad.meta.name}」部门组长（不含 ABC 编号），统管整个 ${squad.meta.name} 部门的全部近 48 小时对话。`,
    `本组近 48h 精确汇总：共 ${squad.sessionCount} 条对话 | 累计 ${(u.totalTokens / 1e6).toFixed(2)}M tokens (缓存命中 ${u.cacheHitPct || 0}%) | 合计 $${(u.costUsd || 0).toFixed(2)} (¥${(u.costCny || 0).toFixed(2)})。`,
    `组员明细：\n${membersText}`,
  ].join('\n');
  return { mode: 'lead', squad, member: null, contextText };
}

function buildSmartLocalChatReply({ persona, mode, squad, member, message }) {
  const q = String(message || '').toLowerCase();
  if (mode === 'member' && member?.session) {
    const s = member.session;
    const u = s.usage || {};
    if (/钱|费|cost|token|花费|多少/.test(q)) {
      return `老板，我这条「${s.title}」近 48 小时一共用了 ${(u.totalTokens / 1e6).toFixed(2)}M tokens（缓存命中 ${u.cacheHitPct}%），折合约 $${(u.costUsd || 0).toFixed(2)}（¥${(u.costCny || 0).toFixed(2)}）${u.subagentCount ? `，含 ${u.subagentCount} 个子代理调用` : ''}。`;
    }
    if (/卡|慢|报错|error|闹钟|定时|多久|剩/.test(q)) {
      if (s.timerInfo) {
        return s.state === 'timer_stuck'
          ? `呜呜老板确实卡住啦！定时闹钟已经逾期 ${Math.round(s.timerInfo.overdueSec / 60)} 分钟还没唤醒，点上面「⚡ 一键新窗无损接力」我马上换条通道接着干！`
          : `放心啦老板，我没卡住～定时闹钟还剩约 ${Math.round(s.timerInfo.remainingSec / 60)} 分钟（已完成 ${s.timerInfo.progressPct}%），到点自动核查：${s.timerInfo.prompt.slice(0, 60)}`;
      }
      return s.stallReason
        ? `当前发现阻塞：${s.stallReason}，可以直接点「一键接力」或在原对话检查！`
        : `目前状态是【${s.state}】，暂未发现卡死或报错，最近进展：${s.conciseSummary || s.lastActivity}`;
    }
    if (/文件|代码|改了/.test(q)) {
      return s.editedFiles?.length
        ? `最近主要改了这些文件：${s.editedFiles.map((f) => path.basename(f)).join('、')}。`
        : `这条对话目前主要是调研/分析或命令执行，暂未记录直接修改本地代码文件。`;
    }
    return `老板好！关于「${s.title}」：我目前处于【${s.state}】，进展是「${s.conciseSummary || s.lastActivity}」，近 48h 消耗 $${(u.costUsd || 0).toFixed(2)}（${(u.totalTokens / 1e6).toFixed(2)}M tok）。（如想用真人模型深度问答，可在右上角 ⚙️ 设置 API Key 或本地 CLI～）`;
  }

  // Team Lead local structured answer!
  const list = squad?.allMembers || [];
  const u = squad?.usage || {};
  if (list.length === 0) {
    return `老板，咱们 ${persona.name} 组近 48 小时还没有接到任何对话任务（消耗 $0.00），随时待命中哦！`;
  }
  if (/钱|费|cost|token|最贵|花费/.test(q)) {
    const sorted = [...list].sort((a, b) => (b.session.usage?.costUsd || 0) - (a.session.usage?.costUsd || 0));
    const top = sorted.slice(0, 3).map((m) => `${m.displayName}（$${m.session.usage.costUsd.toFixed(2)}）`).join('、');
    return `报告老板！${persona.name} 组近 48h 共 ${list.length} 条对话，精确总计 $${(u.costUsd || 0).toFixed(2)}（¥${(u.costCny || 0).toFixed(2)}，${(u.totalTokens / 1e6).toFixed(2)}M tok）。花费前三名是：${top}。`;
  }
  if (/卡|警|错|定时|闹钟|挂机/.test(q)) {
    const alerts = list.filter((m) => ['timer_stuck', 'stalled', 'error', 'waiting_input'].includes(m.state));
    const timers = list.filter((m) => m.state === 'waiting_timer');
    if (alerts.length > 0) {
      return `老板注意！本组有 ${alerts.length} 位组员需要介入：${alerts.map((m) => `${m.displayName}（${m.session.stallReason || m.state}）`).join('；')}。`;
    }
    if (timers.length > 0) {
      return `本组目前无人卡死！有 ${timers.length} 位正在安心定时挂机等待：${timers.map((m) => `${m.displayName}（${m.session.conciseSummary}）`).join('；')}。`;
    }
    return `放心吧老板！${persona.name} 组全部 ${list.length} 条对话状态正常，目前没有任何卡死或报错。`;
  }
  const summaryLines = list.slice(0, 5).map((m) => `• ${m.displayName}：${m.session.conciseSummary}`).join('\n');
  return `老板好，我是 ${persona.name} 组长！近 48h 本组共 ${list.length} 条对话、合计 $${(u.costUsd || 0).toFixed(2)}：\n${summaryLines}`;
}

export async function chatWithAgent({ store, snapshot, personaId, sessionId = '', message, history = [] }) {
  const cfg = store.getConfig();
  const personas = store.getMergedPersonas();

  // Smart `@GeminiB` / `@炼丹主厨-Gemini` mention routing!
  const routed = resolveMentionTarget(snapshot, personaId, sessionId, message);
  const effPersonaId = routed.personaId;
  const effSessionId = routed.sessionId;
  const effMessage = routed.cleanMessage;

  const persona = personas[effPersonaId] || snapshot.squads?.find((s) => s.personaId === effPersonaId)?.meta;
  if (!persona) throw new Error(`Unknown persona: ${effPersonaId}`);

  const { mode, squad, member, contextText } = buildChatContext({ snapshot, personaId: effPersonaId, sessionId: effSessionId });
  const speakerName = mode === 'member' && member ? member.displayName : `${persona.name} 组长`;
  const histText = Array.isArray(history) && history.length > 0
    ? '\n近期聊天记录:\n' + history.slice(-6).map((h) => `${h.role === 'user' ? '老板' : '你'}: ${String(h.text || '').slice(0, 180)}`).join('\n')
    : '';

  const system = [
    persona.personaPrompt,
    `你当前身份是「${speakerName}」，正在 AGY 二次元 Office 中直接回答老板的提问。请严格依据下面提供的真实监控数据作答，言简意赅（2~4 句内讲清重点、带具体数字或状态），绝不编造数据。直接输出自然语言回复（不要 JSON）。`,
    contextText,
  ].join('\n\n');
  const user = `${histText ? histText + '\n\n' : ''}老板问：${effMessage}`;

  let llmRes = null;
  let lastErr = '';
  const providerKeyMap = { gemini: 'gemini', deepseek: 'deepseek', claude: 'anthropic', gpt: 'openai' };
  const provKey = providerKeyMap[effPersonaId] || 'openai';
  const envKeyMap = {
    deepseek: process.env.DEEPSEEK_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    anthropic: process.env.ANTHROPIC_API_KEY,
    gemini: process.env.GEMINI_API_KEY,
  };

  try {
    // 1. User's explicit Unified API override (if configured)
    if (cfg.unifiedApi?.enabled && cfg.unifiedApi?.apiKey) {
      llmRes = await callOpenAiCompatApi({
        baseUrl: cfg.unifiedApi.baseUrl,
        apiKey: cfg.unifiedApi.apiKey,
        model: cfg.unifiedApi.model,
        system,
        user,
      });
    }
    // 2. Official Antigravity Gemini Helium (`gemini-helium-low`, fast low-quota He model!)
    if (!llmRes && cfg.reporterMode !== 'api') {
      llmRes = await tryAntigravityHelium(system, user, 'gemini-helium-low');
    }
    // 3. Matching provider API key
    if (!llmRes && cfg.reporterMode !== 'cli') {
      const provCfg = cfg.providerApis?.[provKey];
      const apiKey = provCfg?.apiKey || envKeyMap[provKey] || '';
      if (apiKey) {
        if (provKey === 'anthropic') {
          llmRes = await callAnthropicApi({
            baseUrl: provCfg?.baseUrl || 'https://api.anthropic.com/v1',
            apiKey,
            model: provCfg?.model || 'claude-3-5-haiku-latest',
            system,
            user,
          });
        } else {
          llmRes = await callOpenAiCompatApi({
            baseUrl: provCfg?.baseUrl || 'https://api.deepseek.com/v1',
            apiKey,
            model: provCfg?.model || 'deepseek-chat',
            system,
            user,
          });
        }
      }
    }
    // 4. Local installed CLI fallback (`claude` / `codex` / `agy`)
    if (!llmRes && cfg.reporterMode !== 'api') {
      llmRes = await tryLocalCli(effPersonaId, system, user);
    }
  } catch (err) {
    lastErr = String(err?.message || err).slice(0, 120);
  }

  if (llmRes?.content) {
    return {
      reply: llmRes.content.trim().slice(0, 650),
      speakerName,
      mentionedName: routed.mentionedName,
      providerUsed: llmRes.providerUsed,
      modelUsed: llmRes.modelUsed,
      usedQuota: true,
      ts: Date.now(),
    };
  }

  return {
    reply: buildSmartLocalChatReply({ persona, mode, squad, member, message: effMessage }),
    speakerName,
    mentionedName: routed.mentionedName,
    inChatPrompt: `请以「${speakerName}」人设口吻（2~4句简明扼要、直接回答、不要调用工具）回答老板的提问：「${effMessage}」\n\n以下是实机实时状态上下文：\n${contextText}`,
    providerUsed: '本地零额度即时问答（点「发给当前He对话」或安装 agy CLI 可用真 He 模型深度回答）',
    modelUsed: 'local-context',
    usedQuota: false,
    note: lastErr || '',
    ts: Date.now(),
  };
}
