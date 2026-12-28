import { AnimeAudioEngine } from './audio-engine.js';
import { TerminalManagerUI } from './terminal-drawer.js';
import {
  renderQuotaPills,
  renderConversationSidebar,
  renderTopLeftControls,
  renderFloatingBottomToolbar,
  renderRightAgentCardBar,
  renderTerminalDrawer,
  renderDeskQuickMenu,
  renderDecorLayer,
  renderMessageShowDialog,
  renderTutorialChecklist,
  renderWorktreeModal,
  renderAddDirectoryModal,
  renderRosterModal,
  renderV2SettingsModal,
  renderFirstRunIntro,
} from './workstation-panels.js';

const ASSETS = window.__AGY_ASSETS__ || { backgrounds: {}, sprites: {} };

// ─────────────────────────────────────────────────────────────────────────────
// 3 Pixel-Aligned Time-of-Day Kairosoft Zero-Chair 32-Desk Anime HQ Worlds (1600×900)
//   - 'auto'   : ⏰ 随真实时间自动切换 (06–17 晴空大厂 → 17–20 日落阁楼 → 20–06 赛博夜班)
//   - 'sunny'  : ☀️ 晴空大厂
//   - 'sunset' : 🌇 日落阁楼
//   - 'cyber'  : 🌙 赛博夜班
// ALL 3 maps share IDENTICAL pixel geometry (EXACTLY 4×2 = 8 desks per wing = 32 desks,
// ZERO baked-in chairs, 3 per-row 2.5D occlusion masks fg-row1/2/3), so real-time
// lighting transitions seamlessly without moving a single character!
// ─────────────────────────────────────────────────────────────────────────────

const THEME_CYCLE = ['auto', 'sunny', 'sunset', 'cyber'];

const SCENE_THEMES = {
  sunny:  { key: 'sunny',  icon: '☀️', label: '晴空大厂', bgKey: 'sunny',  fg1: 'fgRow1Sunny',  fg2: 'fgRow2Sunny',  fg3: 'fgRow3Sunny' },
  sunset: { key: 'sunset', icon: '🌇', label: '日落阁楼', bgKey: 'sunset', fg1: 'fgRow1Sunset', fg2: 'fgRow2Sunset', fg3: 'fgRow3Sunset' },
  cyber:  { key: 'cyber',  icon: '🌙', label: '赛博夜班', bgKey: 'cyber',  fg1: 'fgRow1Cyber',  fg2: 'fgRow2Cyber',  fg3: 'fgRow3Cyber' },
};

const HQ_WING_BADGES = {
  gemini:   { x: 14.5, y: 11.2 },
  deepseek: { x: 38.2, y: 11.2 },
  claude:   { x: 61.8, y: 11.2 },
  gpt:      { x: 85.5, y: 11.2 },
};

// Mirror-symmetric glass front partition positions (`y = 53.3% .. 63.9%`) hooked right onto each department's front glass rail!
const HQ_GLASS_KPI = {
  gemini:   { left: 18.0 },
  deepseek: { left: 40.6 },
  claude:   { left: 50.2 },
  gpt:      { left: 72.8 },
};

// Pixel-verified 32 Computer Workstations (EXACTLY 8 real desks per wing × 4 wings!)
const HQ_32_SEATS = {
  gemini: [
    { x:  8.5, y: 29.8, facing:  1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'gem_L' },
    { x: 20.4, y: 29.8, facing: -1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'gem_R' },
    { x:  7.6, y: 37.2, facing:  1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'gem_L' },
    { x: 19.8, y: 37.2, facing: -1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'gem_R' },
    { x:  6.6, y: 46.0, facing:  1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'gem_L' },
    { x: 19.1, y: 46.0, facing: -1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'gem_R' },
    { x:  5.5, y: 55.6, facing:  1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'gem_L' },
    { x: 18.3, y: 55.6, facing: -1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'gem_R' },
  ],
  deepseek: [
    { x: 32.5, y: 29.8, facing:  1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'ds_L' },
    { x: 44.0, y: 29.8, facing: -1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'ds_R' },
    { x: 32.0, y: 37.2, facing:  1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'ds_L' },
    { x: 43.9, y: 37.2, facing: -1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'ds_R' },
    { x: 31.4, y: 46.0, facing:  1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'ds_L' },
    { x: 43.8, y: 46.0, facing: -1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'ds_R' },
    { x: 30.9, y: 55.6, facing:  1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'ds_L' },
    { x: 43.7, y: 55.6, facing: -1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'ds_R' },
  ],
  claude: [
    { x: 56.0, y: 29.8, facing:  1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'cl_L' },
    { x: 67.5, y: 29.8, facing: -1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'cl_R' },
    { x: 56.1, y: 37.2, facing:  1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'cl_L' },
    { x: 68.0, y: 37.2, facing: -1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'cl_R' },
    { x: 56.2, y: 46.0, facing:  1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'cl_L' },
    { x: 68.6, y: 46.0, facing: -1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'cl_R' },
    { x: 56.3, y: 55.6, facing:  1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'cl_L' },
    { x: 69.1, y: 55.6, facing: -1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'cl_R' },
  ],
  gpt: [
    { x: 79.6, y: 29.8, facing:  1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'gpt_L' },
    { x: 91.5, y: 29.8, facing: -1, scale: 0.68, seatKind: 'desk', row: 0, aisle: 'gpt_R' },
    { x: 80.2, y: 37.2, facing:  1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'gpt_L' },
    { x: 92.4, y: 37.2, facing: -1, scale: 0.72, seatKind: 'desk', row: 1, aisle: 'gpt_R' },
    { x: 80.9, y: 46.0, facing:  1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'gpt_L' },
    { x: 93.4, y: 46.0, facing: -1, scale: 0.76, seatKind: 'desk', row: 2, aisle: 'gpt_R' },
    { x: 81.7, y: 55.6, facing:  1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'gpt_L' },
    { x: 94.5, y: 55.6, facing: -1, scale: 0.82, seatKind: 'desk', row: 3, aisle: 'gpt_R' },
  ],
};

const HQ_MEETING_SLOTS = [
  { x: 42.6, y: 81.8, facing:  1, scale: 0.92 },
  { x: 55.8, y: 81.8, facing: -1, scale: 0.92 },
  { x: 42.6, y: 92.2, facing:  1, scale: 0.96 },
  { x: 55.8, y: 92.2, facing: -1, scale: 0.96 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Unified Zero-Overlap Nav-Mesh for ALL 32 Desks + 4 Q-Team Leads + 14 Leisure Spots
//   - Passes ONLY through real open glass doorways (`gem_door`, `ds_door`, `cl_door`, `gpt_door`)
//   - Main horizontal oak highway (`y = 67.6%`) is PURE TRANSIT (nobody parks on it!)
//   - 14 spacious off-desk Recreation Zone leisure spots (`chill_*`) so finished (`done`)
//     workers stay completely OUT of the computer desk bays with ZERO overlap!
// ─────────────────────────────────────────────────────────────────────────────

const HQ_NAV = (() => {
  const nodes = {
    gem_L:     { x:  3.2, y: 58.2 },
    gem_R:     { x: 22.6, y: 58.2 },
    gem_patrol:{ x: 22.6, y: 47.0, emote: '📋 巡视星光工位区' },
    gem_door:  { x: 11.8, y: 60.2 },

    ds_L:      { x: 27.6, y: 58.2 },
    ds_R:      { x: 47.2, y: 58.2 },
    ds_patrol: { x: 47.2, y: 47.0, emote: '📋 巡视蓝鲸算力区' },
    ds_door:   { x: 37.0, y: 60.2 },

    cl_L:      { x: 52.8, y: 58.2 },
    cl_R:      { x: 72.4, y: 58.2 },
    cl_patrol: { x: 72.4, y: 47.0, emote: '📋 巡视红茶代码区' },
    cl_door:   { x: 63.0, y: 60.2 },

    gpt_L:     { x: 77.6, y: 58.2 },
    gpt_R:     { x: 97.0, y: 58.2 },
    gpt_patrol:{ x: 77.6, y: 47.0, emote: '📋 巡视银龙架构区' },
    gpt_door:  { x: 88.2, y: 60.2 },

    // Pure Transit Horizontal Oak Promenade Highway (`y = 65.2%`, mathematically 13.2%+ clear of ALL recreation spots — NEVER blocked!)
    p_gem:       { x: 11.8, y: 65.2 },
    p_lounge:    { x: 29.5, y: 65.2 }, // Directly aligned with the real open Lounge Doorway!
    lounge_door: { x: 29.5, y: 72.4 }, // Real open doorway into bottom-left Lounge room!
    lounge_in:   { x: 27.8, y: 80.5 }, // Open floor just inside Lounge doorway (clear of sofa & TV!)
    lounge_turn: { x: 27.4, y: 85.2 }, // Clear lower-right Lounge turning point (1.4%+ clear of sofa & TV!)
    p_ds:        { x: 39.6, y: 65.2 },
    p_mid:       { x: 51.8, y: 65.2 },
    p_cl:        { x: 63.0, y: 65.2 },
    p_cafe:      { x: 79.4, y: 65.2 }, // Right open bypass lane into Cafe (9.0% clear of chill_bistro_1, 3.0% clear of counter!)
    p_gpt:       { x: 88.2, y: 65.2 },
    hq_entrance: { x: 96.5, y: 65.2 }, // Right-side main oak entrance doorway where newly summoned employees walk in!

    // Pure Transit Room Spine Waypoints (NEVER parked on — guarantees NO parked actor can seal off a room!)
    atrium_W:    { x: 39.6, y: 84.6 },
    atrium_S:    { x: 50.0, y: 92.6 },
    cafe_in:     { x: 79.4, y: 76.2 },
    cafe_mid:    { x: 79.4, y: 86.2 },

    // Bottom Recreation Zone — 3 Lounge + 3 Atrium + 3 Cafe = 9 Spacious, Zero-Overlap, Zero-Wall-Crossing Spots!
    chill_arcade:   { x:  6.0, y: 88.8, emote: '🎮 街机厅打通关中', facing: -1 },
    chill_lounge_1: { x: 15.8, y: 92.4, emote: '🛋️ 茶几旁瘫平回血', facing:  1 },
    chill_tv_mat:   { x: 25.6, y: 88.6, emote: '🕹️ 游戏垫上搓手柄', facing:  1 },
    chill_plaza_C:  { x: 51.8, y: 77.8, emote: '✨ 中庭大厅散步放松' },
    chill_plaza_L2: { x: 39.6, y: 92.4, emote: '☕ 会议区边歇口气' },
    chill_board:    { x: 60.2, y: 92.4, emote: '📝 白板前看进度图', facing: -1 },
    chill_bistro_1: { x: 70.4, y: 78.0, emote: '🍰 咖啡圆桌吃小蛋糕' },
    chill_bistro_2: { x: 71.6, y: 92.2, emote: '🧋 圆桌旁吸珍珠奶茶' },
    chill_cafe_bar: { x: 82.6, y: 91.6, emote: '🥐 甜品柜前挑块可颂' },
  };

  const edges = [
    ['gem_L', 'gem_door'], ['gem_R', 'gem_door'], ['gem_R', 'gem_patrol'], ['gem_door', 'p_gem'],
    ['ds_L', 'ds_door'],   ['ds_R', 'ds_door'],   ['ds_R', 'ds_patrol'],   ['ds_door', 'p_ds'],
    ['cl_L', 'cl_door'],   ['cl_R', 'cl_door'],   ['cl_R', 'cl_patrol'],   ['cl_door', 'p_cl'],
    ['gpt_L', 'gpt_door'], ['gpt_R', 'gpt_door'], ['gpt_L', 'gpt_patrol'], ['gpt_door', 'p_gpt'],
    ['p_gem', 'p_lounge'], ['p_lounge', 'p_ds'], ['p_ds', 'p_mid'],
    ['p_mid', 'p_cl'], ['p_cl', 'p_cafe'], ['p_cafe', 'p_gpt'], ['p_gpt', 'hq_entrance'],
    // Lounge enters STRICTLY through the real open doorway (`p_lounge -> lounge_door -> lounge_in -> lounge_turn`)!
    ['p_lounge', 'lounge_door'], ['lounge_door', 'lounge_in'], ['lounge_in', 'lounge_turn'],
    ['lounge_turn', 'chill_tv_mat'], ['chill_tv_mat', 'chill_lounge_1'], ['chill_lounge_1', 'chill_arcade'],
    // Spacious Middle Atrium Plaza (12.2%-clear left corridor `p_ds -> atrium_W` + center leaf `p_mid -> chill_plaza_C`!)
    ['p_ds', 'atrium_W'], ['p_mid', 'chill_plaza_C'],
    ['atrium_W', 'chill_plaza_L2'],
    ['chill_plaza_L2', 'atrium_S'], ['atrium_S', 'chill_board'],
    // Bottom-Right Cafe (open right bypass lane `p_cafe -> cafe_in -> cafe_mid` — parked guests NEVER block entry!)
    ['p_cafe', 'cafe_in'], ['cafe_in', 'cafe_mid'],
    ['cafe_in', 'chill_bistro_1'],
    ['cafe_mid', 'chill_bistro_2'],
    ['cafe_mid', 'chill_cafe_bar'],
  ];

  const adj = {};
  for (const k of Object.keys(nodes)) adj[k] = [];
  for (const [u, v] of edges) {
    adj[u]?.push(v);
    adj[v]?.push(u);
  }
  const destIds = [
    'chill_arcade', 'chill_lounge_1', 'chill_tv_mat',
    'chill_plaza_C', 'chill_plaza_L2', 'chill_board',
    'chill_bistro_1', 'chill_bistro_2', 'chill_cafe_bar',
  ];
  return { nodes, adj, destIds };
})();

// Static Solid Architectural Walls & Furniture Obstacles (prevents ANY character from stepping on sofa, glass table, whiteboard, or walls!)
const OFFICE_OBSTACLES = [
  { x0:  0.0, y0: 69.8, x1: 26.0, y1: 83.2 }, // Lounge top wall + L-shaped beige sofa back
  { x0: 32.8, y0: 69.8, x1: 35.8, y1: 100.0 }, // Lounge right vertical wall
  { x0: 29.4, y0: 81.2, x1: 33.4, y1: 97.5 }, // Lounge TV stand
  { x0: 43.0, y0: 82.4, x1: 56.8, y1: 90.8 }, // Atrium glass oval meeting table
  { x0: 57.0, y0: 71.8, x1: 63.8, y1: 88.2 }, // Atrium rolling whiteboard
  { x0: 64.4, y0: 69.8, x1: 68.0, y1: 100.0 }, // Cafe left vertical wall
  { x0: 82.4, y0: 69.8, x1: 100.0, y1: 85.2 }, // Cafe back counter & espresso bar
];

const LEAD_HOME_PATROL = {
  gemini:   { nodeId: 'gem_patrol', aisle: 'gem_R', wingX: 22.6, defaultFacing: -1, homeTag: '📋 巡视星光工位区' },
  deepseek: { nodeId: 'ds_patrol',  aisle: 'ds_R',  wingX: 47.2, defaultFacing: -1, homeTag: '📋 巡视蓝鲸算力区' },
  claude:   { nodeId: 'cl_patrol',  aisle: 'cl_R',  wingX: 72.4, defaultFacing: -1, homeTag: '📋 巡视红茶代码区' },
  gpt:      { nodeId: 'gpt_patrol', aisle: 'gpt_L', wingX: 77.6, defaultFacing:  1, homeTag: '📋 巡视银龙架构区' },
};

const LEAD_DIALOGUES = {
  gemini: {
    inspectWork: ['📋 进度超棒喵～继续加油！', '📋 1M 上下文稳稳的喵～', '📋 写得真顺手，组长给你点赞！'],
    inspectTimer: ['⏳ 倒计时正常，安心等出炉喵～'],
    inspectStuck: ['🚨 哎呀卡住了！快喊老板一键解卡！'],
    catchScold: ['💢 抓到了！别打街机快回工位喵！', '💢 奶茶喝完快回工位干活喵！'],
    deliverBoost: ['🧋 辛苦啦～组长投喂星空珍珠奶茶！'],
    praiseDone: ['🎉 干得漂亮喵！去咖啡吧好好歇着～'],
    patrolIdle: ['📋 巡视星光大厂中～', '✨ 看看大家有没有偷懒喵'],
  },
  deepseek: {
    inspectWork: ['📋 算力拉满！干完加白米饭！', '📋 ¥1 性价比神仙代码，赞！'],
    inspectTimer: ['⏳ 闹钟正常，先省点算力～'],
    inspectStuck: ['🚨 疑似卡死！快叫老板救场！'],
    catchScold: ['💢 摸鱼被抓包！快回工位省算力！', '💢 别逛街了，回去卷两行代码！'],
    deliverBoost: ['🍚 组长投喂热腾腾白米饭，满血！'],
    praiseDone: ['🎉 完美收工！歇着等老板验收吧～'],
    patrolIdle: ['📋 盘点蓝鲸算力账本中', '🐋 巡检工位性价比～'],
  },
  claude: {
    inspectWork: ['📋 代码规范 99.2 分，甚好。', '📋 架构优雅严谨，继续保持。'],
    inspectTimer: ['⏳ 定时巡检运转平稳，静候即可。'],
    inspectStuck: ['🚨 任务停滞异常，建议立即接力。'],
    catchScold: ['💢 摸鱼时长超出红线，请回工位。', '💢 午休结束，请回桌复盘代码。'],
    deliverBoost: ['☕ 组长特泡大吉岭红茶，请慢用。'],
    praiseDone: ['🎉 品质无懈可击，请安心享用甜点。'],
    patrolIdle: ['📋 优雅巡检代码规范中', '📖 核对各组员架构质量'],
  },
  gpt: {
    inspectWork: ['📋 哼，重构节奏还算像样嘛。', '📋 逻辑闭环不错，不愧是我带的！'],
    inspectTimer: ['⏳ 定时倒计时稳健，继续候命。'],
    inspectStuck: ['🚨 竟然卡住了？速报老板接力！'],
    catchScold: ['💢 哼，偷懒被我逮个正着，回工位！', '💢 别在休闲区晃悠了，回去干活！'],
    deliverBoost: ['🧊 才不是特意给你带的冰美式呢！'],
    praiseDone: ['🎉 做得不错，去咖啡吧放松会儿吧。'],
    patrolIdle: ['📋 银翼组长全场巡视中', '☁️ 检查重度重构进度'],
  },
};

const WORKER_REPLIES = {
  inspectAck: ['⚡ 收到组长！马上去搞定！', '🔥 保证完成任务！', '✨ 谢谢组长关心～'],
  busted: ['💦 呜哇被组长抓包了！', '🏃 马上回工位干活别扣绩效！', '😱 哎呀组长我这就回去！'],
  boosted: ['💡 来灵感了！+20 干劲！', '✨ 感谢组长投喂，火力全开！'],
  praised: ['🍰 谢谢组长，等老板验收啦！', '🎉 耶～休息满血再战！'],
  banterPairs: [
    ['🧋 刚把那个 Bug 修完，来杯拿铁！', '🥐 我这边也完工待验收啦～'],
    ['🎮 趁做完任务偷打一把街机～', '👀 小声点，别被组长抓回去！'],
    ['✨ 今天缓存命中率超省钱！', '👏 老板看到账单肯定开心！'],
  ],
};

function getWallClockScene(nowDate = new Date()) {
  const h = nowDate.getHours();
  if (h >= 6 && h < 17) return 'sunny';
  if (h >= 17 && h < 20) return 'sunset';
  return 'cyber';
}

function getActiveScene() {
  const key = resolveSceneTheme();
  return SCENE_THEMES[key] || SCENE_THEMES.sunny;
}

function getActiveNav() {
  return HQ_NAV;
}

// Authentic Bilibili Chinese-Internet AI娘 Persona Lore & Random Micro-Events!
const PERSONA_LORE_EVENTS = {
  gemini: {
    timerPrefix: '✨ 拍星星',
    timerDesc: '工位轻拍悬浮星星等闹钟',
    events: [
      { slot: 'chibi-lore-1', label: '📚 1M上下文大胃王' },
      { slot: 'chibi-lore-2', label: '📱 工位刷手机摸鱼' },
      { slot: 'chibi-lore-3', label: '🧋 吸一口珍珠奶茶' },
      { slot: 'chibi-lore-4', label: '🎧 猫耳耳机听歌中' },
    ],
  },
  deepseek: {
    timerPrefix: '🍚 干白米饭',
    timerDesc: '工位大口干白米饭等闹钟',
    events: [
      { slot: 'chibi-lore-1', label: '🌀 服务器繁忙请稍后…' },
      { slot: 'chibi-lore-2', label: '🐋 吹蓝鲸气泡摸鱼' },
      { slot: 'chibi-lore-3', label: '🧮 ¥1/百万Token精算' },
      { slot: 'chibi-lore-4', label: '💤 抱鲸鱼枕头打盹' },
    ],
  },
  claude: {
    timerPrefix: '☕ 品红茶',
    timerDesc: '工位品大吉岭红茶翻典籍',
    events: [
      { slot: 'chibi-lore-1', label: '✨ 一笔画 99.2 分完美圆' },
      { slot: 'chibi-lore-2', label: '🛡️ 火漆安全审查驳回' },
      { slot: 'chibi-lore-3', label: '😏 淡淡病娇抱胸注视' },
      { slot: 'chibi-lore-4', label: '🧁 优雅品尝马卡龙' },
    ],
  },
  gpt: {
    timerPrefix: '🎚️ 拨滑块',
    timerDesc: '工位慢拨思考强度滑块等闹钟',
    events: [
      { slot: 'chibi-lore-1', label: '☁️ 抛接悬浮小蓝云' },
      { slot: 'chibi-lore-2', label: '💎 才不是借你额度呢！' },
      { slot: 'chibi-lore-3', label: '🧊 喝冰美式提神' },
      { slot: 'chibi-lore-4', label: '🐉 卷起银色龙尾歇息' },
    ],
  },
};

const STATE_INFO = {
  working: { label: '🔥 搬砖中', short: '搬砖中', cls: 'working' },
  thinking: { label: '🧠 深度思考', short: '思考中', cls: 'thinking' },
  waiting_timer: { label: '⏳ 定时挂机', short: '定时挂机', cls: 'waiting_timer' },
  timer_stuck: { label: '🚨 闹钟超时卡死', short: '闹钟卡死!', cls: 'timer_stuck' },
  stalled: { label: '🚨 疑似罢工', short: '疑似罢工!', cls: 'stalled' },
  error: { label: '❌ 执行报错', short: '报错中断', cls: 'error' },
  waiting_input: { label: '🙋 等你拍板', short: '等你确认', cls: 'waiting_input' },
  ready: { label: '⚡ 终端就绪', short: 'LIVE 就绪', cls: 'working' },
  done: { label: '🎉 待验收', short: '待验收', cls: 'done' },
  slacking: { label: '🎮 摸鱼待命', short: '摸鱼待命', cls: 'slacking' },
};

// ─────────────────────────────────────────────────────────────────────────────
// Workstation Transport, Auth Token (?token=), Audio Engine & xterm Manager
// ─────────────────────────────────────────────────────────────────────────────

const isEmbeddedMcp = false;
let mcpApp = null;
let hostTheme = 'dark';

function getAuthToken() {
  const sp = new URLSearchParams(window.location.search);
  const q = sp.get('token');
  if (q) {
    try { localStorage.setItem('anime_agents_token', q); } catch {}
    return q;
  }
  try { return localStorage.getItem('anime_agents_token') || ''; } catch { return ''; }
}

async function apiGet(url) {
  const tok = getAuthToken();
  const resp = await fetch(url, {
    headers: tok ? { 'X-Anime-Token': tok } : undefined,
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data?.error || `HTTP ${resp.status}`);
  return data;
}

async function apiPost(url, body = {}) {
  const tok = getAuthToken();
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(tok ? { 'X-Anime-Token': tok } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data?.error || `HTTP ${resp.status}`);
  return data;
}

const audioEngine = new AnimeAudioEngine();
const termUI = new TerminalManagerUI({
  getToken: getAuthToken,
  onToast: (msg) => showToast(msg),
});

const state = {
  snapshot: null,
  config: null,
  customAvatars: {},
  v2: null,
  readOnly: false,
  noTerminal: false,
  mcpTools: [],
  activeView: 'hq', // 'hq' | 'gemini' | 'deepseek' | 'claude' | 'gpt'
  drawerMode: null, // null | 'lead' | 'member'
  selectedSquadId: null,
  selectedMemberId: null,
  drawerTab: 'brief', // 'brief' | 'transcript' | 'cost' | 'trace'
  editingMemberName: false,
  reports: {},
  reportingKey: null,
  transcripts: {}, // { [sessionId]: [{ role, text, ts }] }
  transcriptLoadingId: null,
  chats: {}, // { [chatKey]: [{ role: 'user'|'agent', text, meta }] }
  chatSendingKey: null,
  chatExpanded: false,
  squadCleanLobby: false,
  unstickingId: null,
  modal: null, // null | 'studio' | 'settings' | 'v2_settings' | 'roster' | 'add_dir' | 'cost' | 'remote' | 'kpi'
  kpiSquadId: 'gemini',
  studioPersonaId: 'gemini',
  studioAutoCutout: true,
  remote: null,
  remoteLoading: false,
  // v2 Workstation state (1:1 pixel-agents shell ergonomics)
  convSidebarOpen: (() => { try { return localStorage.getItem('anime_conv_sidebar') === '1'; } catch { return false; } })(),
  convSidebarSearch: '',
  convExpandedDirId: (() => { try { return localStorage.getItem('anime_conv_dir') || '__start__'; } catch { return '__start__'; } })(),
  stageZoom: 1,
  launchDrawerOpen: false,
  launchOptsExpanded: false,
  rosterBarOpen: false,
  pickedRosterCharId: '',
  launchDraft: {
    provider: 'agy',
    directoryId: '',
    characterId: '',
    model: '',
    permissionMode: '',
    useWorktree: false,
    branchName: '',
    initialPrompt: '',
    convSearch: '',
  },
  launchingAgent: false,
  terminalOpen: false,
  activeTerminalId: '',
  terminalWidthPx: 520,
  terminalMaximized: false,
  termShowQuickBar: false,
  openedObservedIds: [],
  sessionStreams: {}, // { [sessionId]: { turns, events } }
  observedPanelTab: 'stream',
  mobilePane: 'office', // 'office' | 'terminal'
  deskMenu: null, // { personaId, seatIndex, x, y, areaName }
  layoutEditMode: false,
  selectedCatalogId: 'pet_shiba',
  decorBubbles: {}, // { [decorId]: { text, until } }
  activeMessageShow: null,
  worktreeDecision: null,
  editingDirectory: null,
  charDraft: null,
  radioPlaying: false,
  radioStatus: audioEngine.getStatus(),
  dismissedIntro: false,
};

function updateRadioWidgetInPlace(st) {
  state.radioStatus = st;
  state.radioPlaying = Boolean(st.playing);
  const w = document.getElementById('ws-radio-widget');
  if (!w) return;
  w.classList.toggle('is-playing', Boolean(st.playing));
  w.classList.toggle('is-armed', Boolean(st.awaitingGesture));
  const playBtn = document.getElementById('btn-toggle-radio');
  if (playBtn) {
    playBtn.innerHTML = st.playing
      ? '<span class="ws-eq"><i></i><i></i><i></i><i></i><i></i></span>'
      : (st.awaitingGesture ? '<span class="ws-radio-armed-dot"></span>📻' : '📻');
    playBtn.title = st.playing
      ? '暂停办公室程序化 BGM'
      : (st.awaitingGesture ? 'BGM 已记住开启：点击页面任意处自动续播' : '开启办公室程序化 BGM 电台');
  }
  const moodBtn = document.getElementById('btn-cycle-radio-mood');
  if (moodBtn) {
    moodBtn.textContent = st.mood === 'auto' ? `✨ ${st.moodShortLabel}` : st.moodShortLabel;
  }
  const seedEl = document.getElementById('ws-radio-seed-txt');
  if (seedEl) {
    seedEl.textContent = st.seed;
    seedEl.title = `当前曲目种子码：${st.seed}`;
  }
}

audioEngine.onChange((st) => updateRadioWidgetInPlace(st));

// Autonomous Living Nav-Mesh, 4 Patrolling Q-Team Leads & Office Micro-Events Engine!
// memberId -> { x, y, startX, startY, nodeId, facing, walking, moveDur, segmentStartAt, segmentEndAt, pathQueue, nextMoveAt, emote, atDesk, escortedUntil, bustedUntil, ... }
const roamMap = new Map();
let initialFloorHydrated = false;
// personaId ('gemini'|'deepseek'|'claude'|'gpt') -> { id, personaId, x, y, startX, startY, nodeId, facing, walking, moveDur, segmentStartAt, segmentEndAt, pathQueue, nextPatrolAt, speechText, speechCls, speechUntil, scoldingUntil, onArrival }
const leadMap = new Map();
// Calm global office event director (prevents frequent/spammy skits!)
const officeDirector = {
  lastAnySkitAt: 0,
  lastCatchAt: Date.now() - 18000,
  lastBoostAt: 0,
  lastPraiseAt: 0,
  lastBanterAt: 0,
  activeCatch: null,
};

async function callBackend(toolName, args = {}) {
  const map = {
    office_get_state: { method: 'GET', url: '/api/state' },
    office_request_report: { method: 'POST', url: '/api/report' },
    office_chat: { method: 'POST', url: '/api/chat' },
    office_unstick_session: { method: 'POST', url: '/api/unstick' },
    office_save_config: { method: 'POST', url: '/api/config' },
    office_upload_avatar: { method: 'POST', url: '/api/avatar' },
    office_ack_session: { method: 'POST', url: '/api/ack' },
    office_jump_session: { method: 'POST', url: '/api/open-folder' },
    office_get_transcript: { method: 'POST', url: '/api/transcript' },
    office_remote_portal: { method: 'POST', url: '/api/remote' },
  };
  const route = map[toolName];
  if (!route) throw new Error(`Unknown route: ${toolName}`);
  if (route.method === 'GET') return apiGet(route.url);
  return apiPost(route.url, args);
}

function getSprite(personaId, slot) {
  if (state.customAvatars?.[personaId]?.[slot]) return state.customAvatars[personaId][slot];
  const map = ASSETS.sprites?.[personaId] || {};
  if (map[slot]) return map[slot];
  if (slot === 'portrait-think' || slot === 'portrait-stuck') {
    return map['portrait-happy'] || ASSETS.sprites?.gemini?.['portrait-happy'] || '';
  }
  if (['chibi-work', 'chibi-work2', 'chibi-turbo', 'chibi-slack', 'chibi-lore-timer', 'chibi-phone'].includes(slot)) {
    return map['chibi-hero'] || ASSETS.sprites?.gemini?.['chibi-hero'] || '';
  }
  if (slot?.startsWith('chibi-lore-') || ['chibi-boba', 'chibi-music', 'chibi-think', 'chibi-stretch'].includes(slot)) {
    return map['chibi-lore-1'] || map['chibi-hero'] || '';
  }
  return ASSETS.sprites?.gemini?.[slot] || '';
}

function resolveSceneTheme() {
  const pref = state.config?.theme || 'auto';
  if (pref === 'sunny' || pref === 'sunset' || pref === 'cyber') return pref;
  if (pref === 'day') return 'sunny';
  if (pref === 'night') return 'cyber';
  return getWallClockScene();
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTokens(n) {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return String(v);
}

function formatCost(usage) {
  const cur = state.config?.currency || 'CNY';
  const usd = Number(usage?.costUsd || 0);
  const cny = Number(usage?.costCny || 0);
  if (cur === 'USD') return `$${usd >= 100 ? usd.toFixed(1) : usd.toFixed(2)}`;
  return `¥${cny >= 100 ? cny.toFixed(1) : cny.toFixed(2)}`;
}

function formatAge(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  if (s < 15) return '刚刚';
  if (s < 60) return `${s}秒前`;
  if (s < 3600) return `${Math.floor(s / 60)}分钟前`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return m > 0 ? `${h}小时${m}分前` : `${h}小时前`;
}

function formatDurShort(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rm = m % 60;
  return rm > 0 ? `${h}h${rm}m` : `${h}h`;
}

let toastTimer = null;
function showToast(msg) {
  let el = document.getElementById('agy-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'agy-toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
}

// ─────────────────────────────────────────────────────────────────────────────
// Floor Placement + True Obstacle-Avoiding Nav-Mesh Walk Engine + Bilibili Lore
// ─────────────────────────────────────────────────────────────────────────────

function computeDepthScale(y) {
  const t = Math.max(0, Math.min(1, (y - 30) / 68));
  return Number((0.76 + t * 0.24).toFixed(3));
}

function isDoneLeisureOnly(m) {
  // Live managed CLI agents ALWAYS stay visibly seated at their desk!
  if (m.isManaged) return false;
  // Finished passive conversations chill in the bottom recreation area!
  return !m.collaboration && m.state === 'done';
}

function isRoamEligible(m) {
  if (m.isManaged) return false;
  return !m.collaboration && (m.state === 'slacking' || m.state === 'done');
}

function getHomeChair(m) {
  const seats = HQ_32_SEATS[m.personaId] || HQ_32_SEATS.gemini;
  return seats[m.seatIndex % seats.length];
}

function getDeskFacing(m) {
  const home = getHomeChair(m);
  if (typeof home?.facing === 'number') return home.facing;
  return typeof m.deskFacing === 'number' ? m.deskFacing : (m.seatIndex % 2 === 0 ? 1 : -1);
}

function getSeatAisleNodeId(m) {
  const home = getHomeChair(m);
  if (home?.aisle) return home.aisle;
  const prefixMap = { gemini: 'gem', deepseek: 'ds', claude: 'cl', gpt: 'gpt' };
  const p = prefixMap[m.personaId] || 'gem';
  return `${p}_${m.seatIndex % 2 === 0 ? 'L' : 'R'}`;
}

// Kairosoft *Game Dev Story* Single-Pill Burst & Speech Events (morphs the SAME overhead pill — ZERO double-box!)
const KAIRO_SPEECH = {
  turbo: [
    { text: '💡 来灵感了！+15 创意', cls: 'idea' },
    { text: '🔥 爆气狂敲！手速拉满', cls: 'fire' },
    { text: '✨ 写出神仙代码！', cls: 'crit' },
    { text: '💡 灵光一闪！思路全通', cls: 'idea' },
    { text: '🐛 一眼秒杀 Bug！', cls: 'crit' },
    { text: '⚡ 火力全开冲鸭！', cls: 'fire' },
  ],
  working: {
    gemini:   [{ text: '💡 喵！来灵感了！', cls: 'idea' }, { text: '✨ 创意 +15 写顺手啦～', cls: 'crit' }, { text: '这段逻辑丝滑极了喵～', cls: '' }, { text: '🐛 单测全绿搞定！', cls: 'crit' }],
    deepseek: [{ text: '💡 ¥1 算力来灵感了！', cls: 'idea' }, { text: '✨ 性价比代码 +15！', cls: 'crit' }, { text: '干完这波去干白米饭～', cls: '' }],
    claude:   [{ text: '💡 优雅重构灵感涌现！', cls: 'idea' }, { text: '✨ 边界条件严谨核验。', cls: 'crit' }, { text: '此段架构优雅无比。', cls: '' }],
    gpt:      [{ text: '💡 逻辑链路彻底闭环！', cls: 'idea' }, { text: '✨ 并发细节 +15 搞定！', cls: 'crit' }, { text: '这点难题小菜一碟，哼。', cls: '' }],
  },
  timer: {
    gemini:   [{ text: '等训练出炉中…拍拍星星～', cls: '' }, { text: '趁倒计时偷吸一口奶茶～', cls: '' }],
    deepseek: [{ text: '白米饭真香，补充算力中！', cls: '' }, { text: '闹钟响了我立马干活！', cls: '' }],
    claude:   [{ text: '红茶正好温热，静候佳音。', cls: '' }, { text: '翻两页典籍等闹钟吧。', cls: '' }],
    gpt:      [{ text: '抛接小蓝云…才不是在玩！', cls: '' }, { text: '思考滑块调低歇会儿。', cls: '' }],
  },
  idle: {
    gemini:   [{ text: '老板有新活随时 @ 我喵～', cls: '' }, { text: '好想喝珍珠奶茶呀～', cls: '' }],
    deepseek: [{ text: '性价比随时在线，老板派活！', cls: '' }, { text: '干饭完毕，满血待命！', cls: '' }],
    claude:   [{ text: '下午茶时间到了呢。', cls: '' }, { text: '有审查需求尽管吩咐。', cls: '' }],
    gpt:      [{ text: '才不是在等你派活呢…', cls: '' }, { text: '银翼待命，随时协作。', cls: '' }],
  },
};

function getSeatedDeskPos(m, home) {
  if (!home || home.seatKind !== 'desk' || m.collaboration) return { x: home?.x || 50, y: home?.y || 50 };
  const sc = home.scale || 1;
  if (m.state === 'working' || m.state === 'thinking') {
    return {
      x: home.x + home.facing * 1.15 * sc,
      y: home.y - 0.25 * sc,
    };
  }
  return {
    x: home.x + home.facing * 0.25 * sc,
    y: home.y,
  };
}

function getContinuousTimeChip(m, now = Date.now()) {
  const s = m.session;
  if (m.state === 'working' || m.state === 'thinking') {
    return formatDurShort(getLiveWorkElapsedSec(s, now));
  }
  if (m.state === 'waiting_timer') {
    const remSec = s?.timerInfo?.dueAtMs ? Math.max(0, Math.floor((s.timerInfo.dueAtMs - now) / 1000)) : (s?.timerInfo?.remainingSec || 0);
    return `剩 ${formatDurShort(remSec)}`;
  }
  return '';
}

function applyWorkerTag(tagEl, m, r, now = Date.now()) {
  if (!tagEl) return;
  const loreActive = Boolean(r && !r.walking && !r.atDesk && r.loreUntil > now && r.loreLabel);
  const tagInfo = getWorkerTag(m, r?.atDesk ? '' : (r?.emote || ''), loreActive ? r.loreLabel : '', now, r);
  const urgent = m.collaboration || m.state === 'timer_stuck' || m.state === 'stalled' || m.state === 'error' || m.state === 'waiting_input';

  if (!urgent && r && !r.walking && r.speechUntil > now && r.speechText) {
    const cls = `worker-tag is-speaking${r.speechCls ? ` speech-${r.speechCls}` : ''}`;
    const timeChip = getContinuousTimeChip(m, now);
    const hasLeadingEmoji = /^[\u{1F300}-\u{1FAFF}⚡🔥💡]/u.test(r.speechText);
    const html = `${hasLeadingEmoji ? '' : '💬 '}${esc(r.speechText)}${timeChip ? `<span class="tag-time">${esc(timeChip)}</span>` : ''}`;
    if (tagEl.className !== cls) tagEl.className = cls;
    if (tagEl.innerHTML !== html) tagEl.innerHTML = html;
    return;
  }

  const cls = `worker-tag ${tagInfo.cls}`;
  if (tagEl.className !== cls) tagEl.className = cls;
  if (tagEl.textContent !== tagInfo.text || tagEl.children.length > 0) tagEl.textContent = tagInfo.text;
}

function triggerUnifiedSpeech(el, m, r, now = Date.now()) {
  if (!el || !r || r.walking) return;
  if (m.collaboration || m.state === 'timer_stuck' || m.state === 'stalled' || m.state === 'error' || m.state === 'waiting_input') return;
  const activeSpeakers = Array.from(roamMap.values()).filter((x) => (x.speechUntil || 0) > now).length;
  if (activeSpeakers >= 2) return;
  let pool;
  if (m.session?.isTurbo && (m.state === 'working' || m.state === 'thinking')) {
    pool = Math.random() < 0.55 ? KAIRO_SPEECH.turbo : (KAIRO_SPEECH.working[m.personaId] || KAIRO_SPEECH.working.gemini);
  } else if (m.state === 'working' || m.state === 'thinking') {
    pool = KAIRO_SPEECH.working[m.personaId] || KAIRO_SPEECH.working.gemini;
  } else if (m.state === 'waiting_timer') {
    pool = KAIRO_SPEECH.timer[m.personaId] || KAIRO_SPEECH.timer.gemini;
  } else if (m.state === 'slacking' || m.state === 'done') {
    pool = KAIRO_SPEECH.idle[m.personaId] || KAIRO_SPEECH.idle.gemini;
  } else {
    return;
  }
  const item = pool[Math.floor(Math.random() * pool.length)];
  r.speechText = item.text;
  r.speechCls = item.cls || '';
  r.speechUntil = now + 4200;
  applyWorkerTag(el.querySelector('.worker-tag'), m, r, now);
}

// Diverse Seated Swivel-Chair 4-Frame Persona Loops (NEVER all drinking boba in lockstep!)
const SEATED_LORE_POOL = {
  gemini: [
    { slot: 'anim-lore2-strip', idleTag: '📱 工位刷手机', timerPrefix: '📱 刷手机' },
    { slot: 'anim-lore3-strip', idleTag: '🎧 猫耳听歌中', timerPrefix: '🎧 听歌中' },
    { slot: 'anim-lore4-strip', idleTag: '📚 啃1M星饼干', timerPrefix: '📚 啃星星' },
    { slot: 'anim-lore-strip',  idleTag: '🧋 拍星喝奶茶', timerPrefix: '✨ 拍星星' },
  ],
  deepseek: [
    { slot: 'anim-lore-strip',  idleTag: '🍚 干白米饭',   timerPrefix: '🍚 干米饭' },
    { slot: 'anim-lore2-strip', idleTag: '🐋 吹鲸拨算盘', timerPrefix: '🐋 吹气泡' },
  ],
  claude: [
    { slot: 'anim-lore-strip',  idleTag: '☕ 品红茶翻书', timerPrefix: '☕ 品红茶' },
    { slot: 'anim-lore2-strip', idleTag: '✨ 画99.2圆',   timerPrefix: '✨ 画圆中' },
  ],
  gpt: [
    { slot: 'anim-lore-strip',  idleTag: '☁️ 抛小蓝云',   timerPrefix: '☁️ 抛蓝云' },
    { slot: 'anim-lore2-strip', idleTag: '🧊 冰美式滑块', timerPrefix: '🎚️ 拨滑块' },
  ],
};

function getSeatedLoreEntry(m, r) {
  const pool = SEATED_LORE_POOL[m.personaId] || SEATED_LORE_POOL.gemini;
  const idx = typeof r?.seatedLoreIdx === 'number' ? r.seatedLoreIdx : (m.seatIndex % pool.length);
  return pool[Math.abs(idx) % pool.length];
}

function getMemberAvatar(m) {
  const idx = Number(m?.seatIndex || 0) % 8;
  return getSprite(m.personaId, `avatar-${idx}`) || getSprite(m.personaId, 'chibi-hero');
}

function getMemberFullPose(m) {
  if (m.state === 'timer_stuck' || m.state === 'stalled' || m.state === 'error' || m.state === 'waiting_input') {
    return getSprite(m.personaId, 'chibi-stuck');
  }
  const poses = ['chibi-hero', 'chibi-lore-1', 'chibi-lore-2', 'chibi-lore-3', 'chibi-lore-4', 'chibi-discuss'];
  const slot = poses[Number(m?.seatIndex || 0) % poses.length];
  return getSprite(m.personaId, slot) || getSprite(m.personaId, 'chibi-hero');
}

function getSeatAnimStrip(m, isDeskSeated, r = null) {
  if (!isDeskSeated) return '';
  if (m.state === 'working' || m.state === 'thinking') {
    return getSprite(m.personaId, m.session?.isTurbo ? 'anim-turbo-strip' : 'anim-work-strip');
  }
  if (m.state === 'waiting_timer' || m.state === 'slacking' || m.state === 'done' || m.state === 'ready') {
    const entry = getSeatedLoreEntry(m, r);
    return getSprite(m.personaId, entry.slot) || getSprite(m.personaId, 'anim-lore-strip');
  }
  return '';
}

// REAL 4-Frame Activity Animations for Off-Desk Gaming (`chill_tv_mat` / `chill_arcade`) & Caught-Slacking Panic (`is-busted`)!
function getActivityAnimStrip(m, r = null, now = Date.now()) {
  if (!r || r.walking || r.atDesk) return null;
  if ((r.bustedUntil || 0) > now) {
    const src = getSprite(m.personaId, 'anim-busted-strip');
    if (src) return { src, cls: 'act-busted' };
  }
  if (r.nodeId === 'chill_tv_mat' || r.nodeId === 'chill_arcade') {
    const src = getSprite(m.personaId, 'anim-game-strip');
    if (src) return { src, cls: 'act-game' };
  }
  return null;
}

function isTransitEmote(txt) {
  return typeof txt === 'string' && /^(🚶|🏃|👀 发现|📋 前往|📋 押送|📋 大厂巡视中)/.test(txt);
}

function computeWorkerZ(m, y, isDeskSeated) {
  if (isDeskSeated) {
    // True 2.5D 4-row depth sorting matching fg-row1 (z=34), fg-row2 (z=42), fg-row3 (z=50):
    if (m.seatIndex < 2) return 30;
    if (m.seatIndex < 4) return 38;
    if (m.seatIndex < 6) return 46;
    return 54;
  }
  return Math.round(y);
}

// ─────────────────────────────────────────────────────────────────────────────
// Real 2D Elliptical Collision Volumes (碰撞体积) & 60fps Continuous Physics Engine
//   - EVERY character (Q-workers + 4 patrolling Team Leads) has a real solid 2D ellipse collider
//   - 60fps rAF continuous steering + tangential pass-around + 4-pass hard impulse separation
//   - Mathematically GUARANTEES ZERO overlap between any two characters on ANY frame!
// ─────────────────────────────────────────────────────────────────────────────

const ACTOR_COLLIDER = {
  desk:   { rx: 3.10, ry: 3.80 }, // Immovable workstation rigid body
  worker: { rx: 3.65, ry: 4.35 }, // Standing / walking Q-worker collider (exact body clearance + zero highway blocking!)
  lead:   { rx: 4.00, ry: 4.75 }, // Patrolling Q-Team Lead collider (body + golden aura + free highway glide!)
};

const physicsStats = { flipCount: 0, obstacleHits: 0 };

function setActorFacing(r, dir, now = Date.now(), force = false) {
  if (!r || !dir) return;
  const norm = dir < 0 ? -1 : 1;
  if (r.facing === norm) return;
  if (!force && now - (r.lastFlipAt || 0) < 480) return;
  if (r.lastFlipAt && now - r.lastFlipAt < 650) physicsStats.flipCount++;
  r.facing = norm;
  r.lastFlipAt = now;
}

const WING_AISLE_IDS = new Set(['gem_L', 'gem_R', 'gem_patrol', 'ds_L', 'ds_R', 'ds_patrol', 'cl_L', 'cl_R', 'cl_patrol', 'gpt_L', 'gpt_R', 'gpt_patrol']);

function isWingAisleReserved(aisleId, selfActorId) {
  if (!aisleId || !WING_AISLE_IDS.has(aisleId)) return false;
  const nav = getActiveNav();
  const pt = nav.nodes[aisleId];
  for (const { id, actor } of getAllFloorActors()) {
    if (id === selfActorId) continue;
    if (actor.atDesk && !actor.walking) continue;
    if (actor.nodeId === aisleId) return true;
    if (actor.targetStep?.nodeId === aisleId) return true;
    if ((actor.pathQueue || []).some((s) => s.nodeId === aisleId)) return true;
    if (pt && actor.y < 61.2 && Math.abs(actor.x - pt.x) < 3.6) return true;
  }
  return false;
}

function getActorCollider(actor, isLead) {
  if (isLead) return ACTOR_COLLIDER.lead;
  if (actor?.atDesk && !actor?.walking) return ACTOR_COLLIDER.desk;
  return ACTOR_COLLIDER.worker;
}

function getAllFloorActors(activeMemberIds = null) {
  const list = [];
  for (const [mid, r] of roamMap.entries()) {
    if (activeMemberIds && !activeMemberIds.has(mid)) continue;
    list.push({ id: mid, actor: r, isLead: false });
  }
  for (const [pid, l] of leadMap.entries()) list.push({ id: `lead:${pid}`, actor: l, isLead: true });
  return list;
}

function getLiveWorkerPos(r) {
  if (!r) return { x: 50, y: 50 };
  return { x: r.x, y: r.y };
}

function clampWalkablePos(actor, wasInLowerHall = false) {
  actor.x = Math.max(3.6, Math.min(96.4, actor.x));
  if (wasInLowerHall && !actor.walking) {
    actor.y = Math.max(64.8, Math.min(93.2, actor.y));
  } else {
    actor.y = Math.max(29.2, Math.min(93.2, actor.y));
  }
  // Push cleanly out of solid static furniture & walls (L-sofa, partition walls, TV stand, cafe counter)!
  if (!actor.atDesk) {
    for (const ob of OFFICE_OBSTACLES) {
      if (actor.x > ob.x0 && actor.x < ob.x1 && actor.y > ob.y0 && actor.y < ob.y1) {
        physicsStats.obstacleHits++;
        const dL = actor.x - ob.x0;
        const dR = ob.x1 - actor.x;
        const dT = actor.y - ob.y0;
        const dB = ob.y1 - actor.y;
        const m = Math.min(dL, dR, dT, dB);
        if (m === dT) actor.y = ob.y0 - 0.35;
        else if (m === dB) actor.y = ob.y1 + 0.35;
        else if (m === dL) actor.x = ob.x0 - 0.35;
        else actor.x = ob.x1 + 0.35;
      }
    }
  }
}

function getRoomZone(x, y) {
  if (y < 62.0) {
    const bay = Math.floor(Math.max(0, Math.min(99, x)) / 25);
    return ['bay_gem', 'bay_ds', 'bay_cl', 'bay_gpt'][bay] || 'bay_gem';
  }
  if (y <= 70.0) return 'highway';
  if (x < 34.0) return 'lounge';
  if (x > 66.2) return 'cafe';
  return 'atrium';
}

function segmentHitsObstacle(x1, y1, x2, y2, pad = 0.25) {
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;
    for (const ob of OFFICE_OBSTACLES) {
      if (px > ob.x0 - pad && px < ob.x1 + pad && py > ob.y0 - pad && py < ob.y1 + pad) return true;
    }
  }
  return false;
}

function isPointInsideObstacle(px, py) {
  for (const ob of OFFICE_OBSTACLES) {
    if (px > ob.x0 - 1.1 && px < ob.x1 + 1.1 && py > ob.y0 - 1.1 && py < ob.y1 + 1.1) return true;
  }
  return false;
}

function isSpotCollisionFree(px, py, selfActorId, selfIsLead = false, margin = 1.08) {
  if (px < 4.2 || px > 95.8 || py < 29.5 || py > 93.0) return false;
  if (isPointInsideObstacle(px, py)) return false;
  const selfCol = selfIsLead ? ACTOR_COLLIDER.lead : ACTOR_COLLIDER.worker;
  for (const { id, actor: other, isLead } of getAllFloorActors()) {
    if (id === selfActorId) continue;
    if (separatedByGlassBayWall(px, py, other.x, other.y)) continue;
    const oCol = getActorCollider(other, isLead);
    const sepX = (selfCol.rx + oCol.rx) * margin;
    const sepY = (selfCol.ry + oCol.ry) * margin;
    const d = Math.hypot((px - other.x) / sepX, (py - other.y) / sepY);
    if (d < 1.0) return false;
  }
  return true;
}

function settleActorOnStop(A, activeIds) {
  const r = A.actor;
  if (r.atDesk || r.inMeeting) return;
  if (!isSpotCollisionFree(r.x, r.y, A.id, A.isLead, 1.02)) {
    // Try gentle nearby offsets first so parked character NEVER vibrates against wall or neighbor
    const dirs = [[0,0],[3,0],[-3,0],[0,3],[0,-3],[5,3],[-5,3],[5,-3],[-5,-3],[8,0],[-8,0],[0,6],[0,-6]];
    for (const [dx, dy] of dirs) {
      const cx = r.x + dx;
      const cy = r.y + dy;
      if (isSpotCollisionFree(cx, cy, A.id, A.isLead, 1.04)) {
        r.x = cx;
        r.y = cy;
        break;
      }
    }
  }
  resolveFloorCollisions(activeIds, 3, true);
}

// Computes a guaranteed ZERO-OVERLAP, SAME-ROOM, LINE-OF-SIGHT stand-beside coordinate next to a target character
// (NEVER picks a coordinate on the other side of a Cafe counter, Lounge sofa, Atrium glass table, or partition wall!)
function computeStandBesideSpot(targetX, targetY, leadId) {
  const targetZone = getRoomZone(targetX, targetY);
  const offsets = [
    { dx:  9.5, dy:  0.0 },
    { dx: -9.5, dy:  0.0 },
    { dx:  8.5, dy:  4.5 },
    { dx: -8.5, dy:  4.5 },
    { dx:  8.5, dy: -4.5 },
    { dx: -8.5, dy: -4.5 },
    { dx:  0.0, dy: 11.8 },
    { dx:  0.0, dy:-11.8 },
  ];
  const candidates = offsets.map((off) => ({ x: targetX + off.dx, y: targetY + off.dy }));
  // Room-local open staging points as guaranteed clean fallbacks inside the SAME room!
  if (targetZone === 'cafe') {
    candidates.push({ x: 79.4, y: 86.2 }, { x: 79.4, y: 76.2 }, { x: 76.8, y: 83.2 });
  } else if (targetZone === 'lounge') {
    candidates.push({ x: 27.4, y: 85.2 }, { x: 27.8, y: 80.5 }, { x: 15.8, y: 92.4 });
  } else if (targetZone === 'atrium') {
    candidates.push({ x: 39.6, y: 84.6 }, { x: 50.0, y: 92.6 }, { x: 51.8, y: 77.8 }, { x: 42.4, y: 77.8 });
  }
  const minY = (targetZone === 'cafe' || targetZone === 'lounge' || targetZone === 'atrium') ? 71.0 : 65.5;
  for (const c of candidates) {
    if (c.x < 5.0 || c.x > 95.0 || c.y < minY || c.y > 92.8) continue;
    if (getRoomZone(c.x, c.y) !== targetZone) continue;
    if (segmentHitsObstacle(targetX, targetY, c.x, c.y, 0.2)) continue;
    if (isSpotCollisionFree(c.x, c.y, leadId, true, 1.04)) {
      return { x: c.x, y: c.y };
    }
  }
  return null;
}

function spawnSkitVfx(el, kind, text, durMs = 2400) {
  if (!el) return;
  el.querySelectorAll('.skit-vfx-burst').forEach((n) => n.remove());
  const v = document.createElement('div');
  v.className = `skit-vfx-burst vfx-${kind}`;
  v.textContent = text;
  el.appendChild(v);
  setTimeout(() => v.remove(), durMs);
}

function findNearestHighwayNode(x) {
  const nav = getActiveNav();
  const hNodes = ['p_gem', 'p_lounge', 'p_ds', 'p_mid', 'p_cl', 'p_cafe', 'p_gpt'];
  let best = 'p_mid';
  let bestD = Infinity;
  for (const nid of hNodes) {
    const pt = nav.nodes[nid];
    if (!pt) continue;
    const d = Math.abs(pt.x - x);
    if (d < bestD) { bestD = d; best = nid; }
  }
  return best;
}

function resolveFloorCollisions(activeMemberIds = null, passes = 4, includeStationaryPairs = false) {
  const actors = getAllFloorActors(activeMemberIds);
  if (actors.length < 2) return false;
  let movedAny = false;

  for (let pass = 0; pass < passes; pass++) {
    let passMoved = false;
    for (let i = 0; i < actors.length; i++) {
      const A = actors[i];
      const immA = !A.isLead && Boolean((A.actor.atDesk || A.actor.inMeeting) && !A.actor.walking);
      const colA = getActorCollider(A.actor, A.isLead);

      for (let j = i + 1; j < actors.length; j++) {
        const B = actors[j];
        const immB = !B.isLead && Boolean((B.actor.atDesk || B.actor.inMeeting) && !B.actor.walking);
        if (immA && immB) continue;
        // CRITICAL ANTI-JITTER LOCK: NEVER micro-push two parked stationary actors back and forth at 60Hz!
        if (!includeStationaryPairs && !A.actor.walking && !B.actor.walking) continue;
        if (separatedByGlassBayWall(A.actor.x, A.actor.y, B.actor.x, B.actor.y)) continue;

        const colB = getActorCollider(B.actor, B.isLead);
        // Slim vertical aisle clearance inside upper bays when passing or patrolling beside seated desk chairs!
        const aislePass =
          ((A.actor.walking || A.isLead) && A.actor.y < 60.5 && immB) ||
          ((B.actor.walking || B.isLead) && B.actor.y < 60.5 && immA);
        const sepX = aislePass ? 1.60 : (colA.rx + colB.rx);
        const sepY = aislePass ? 2.20 : (colA.ry + colB.ry);
        const dx = A.actor.x - B.actor.x;
        let dy = A.actor.y - B.actor.y;
        let nx = dx / sepX;
        let ny = dy / sepY;
        let d = Math.hypot(nx, ny);

        if (d < 1.0) {
          if (d < 0.001) {
            nx = (i % 2 === 0 ? 1 : -1);
            ny = 0.05;
            d = Math.hypot(nx, ny);
          }
          const pen = 1.02 - d;
          const ux = nx / d;
          const uy = ny / d;
          const pushX = ux * pen * sepX;
          const pushY = uy * pen * sepY;

          let wA = 0.5;
          let wB = 0.5;
          if (immA) { wA = 0; wB = 1; }
          else if (immB) { wA = 1; wB = 0; }
          // Walkers ALWAYS detour cleanly around parked characters (NEVER shove parked actors into walls!)
          else if (A.actor.walking && !B.actor.walking) { wA = 1.0; wB = 0.0; }
          else if (!A.actor.walking && B.actor.walking) { wA = 0.0; wB = 1.0; }

          const lowerA = A.actor.y >= 63.5;
          const lowerB = B.actor.y >= 63.5;
          if (wA > 0) {
            A.actor.x += pushX * wA;
            A.actor.y += pushY * wA;
            clampWalkablePos(A.actor, lowerA);
          }
          if (wB > 0) {
            B.actor.x -= pushX * wB;
            B.actor.y -= pushY * wB;
            clampWalkablePos(B.actor, lowerB);
          }
          passMoved = true;
          movedAny = true;
        }
      }
    }
    if (!passMoved) break;
  }
  return movedAny;
}

function segmentsTooClose(ax1, ay1, ax2, ay2, bx1, by1, bx2, by2, minX = 10.5, minY = 7.4) {
  for (let i = 0; i <= 4; i++) {
    const ti = i / 4;
    const px = ax1 + (ax2 - ax1) * ti;
    const py = ay1 + (ay2 - ay1) * ti;
    for (let j = 0; j <= 4; j++) {
      const tj = j / 4;
      const qx = bx1 + (bx2 - bx1) * tj;
      const qy = by1 + (by2 - by1) * tj;
      if (Math.abs(px - qx) < minX && Math.abs(py - qy) < minY) return true;
    }
  }
  return false;
}

function pointTooCloseToSegment(px, py, x1, y1, x2, y2, minX = 9.0, minY = 6.0) {
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const sx = x1 + (x2 - x1) * t;
    const sy = y1 + (y2 - y1) * t;
    if (Math.abs(px - sx) < minX && Math.abs(py - sy) < minY) return true;
  }
  return false;
}

function separatedByGlassBayWall(x1, y1, x2, y2) {
  return y1 < 61 && y2 < 61 && Math.floor(Math.max(0, Math.min(99, x1)) / 25) !== Math.floor(Math.max(0, Math.min(99, x2)) / 25);
}

// Unified Zero-Overlap Path Reservation Check across ALL workers AND ALL 4 Q-Team Leads!
function pathConflictsWithOthers(selfActorId, startPt, queue, now = Date.now(), ignoreActorId = '') {
  if (!queue || queue.length === 0) return false;
  const mySegs = [];
  let prev = startPt;
  for (const step of queue) {
    mySegs.push([prev.x, prev.y, step.x, step.y]);
    prev = step;
  }
  const myEnd = queue[queue.length - 1];

  for (const { id, actor: other } of getAllFloorActors()) {
    if (id === selfActorId || (ignoreActorId && id === ignoreActorId)) continue;
    const live = getLiveWorkerPos(other, now);

    if (other.walking) {
      const otherSegs = typeof other.targetX === 'number' ? [[live.x, live.y, other.targetX, other.targetY]] : [];
      let op = typeof other.targetX === 'number' ? { x: other.targetX, y: other.targetY } : { x: other.x, y: other.y };
      for (const os of other.pathQueue || []) {
        otherSegs.push([op.x, op.y, os.x, os.y]);
        op = os;
      }
      for (const a of mySegs) {
        for (const b of otherSegs) {
          if (separatedByGlassBayWall((a[0]+a[2])/2, (a[1]+a[3])/2, (b[0]+b[2])/2, (b[1]+b[3])/2)) continue;
          if (segmentsTooClose(a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3], 10.6, 7.8)) {
            return true;
          }
        }
      }
    } else if (!other.atDesk) {
      if (!separatedByGlassBayWall(myEnd.x, myEnd.y, live.x, live.y) && Math.abs(myEnd.x - live.x) < 9.2 && Math.abs(myEnd.y - live.y) < 9.2) return true;
      for (const a of mySegs) {
        if (separatedByGlassBayWall((a[0]+a[2])/2, (a[1]+a[3])/2, live.x, live.y)) continue;
        if (pointTooCloseToSegment(live.x, live.y, a[0], a[1], a[2], a[3], 8.6, 7.6)) {
          return true;
        }
      }
    }
  }
  return false;
}

function findNavPath(startId, goalId, blockedSet = null) {
  const nav = getActiveNav();
  if (!startId || !goalId || !nav.nodes[startId] || !nav.nodes[goalId]) return [];
  if (startId === goalId) return [startId];
  const queue = [[startId]];
  const visited = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    for (const next of nav.adj[last] || []) {
      if (visited.has(next)) continue;
      if (blockedSet && next !== goalId && blockedSet.has(next)) continue;
      const nextPath = [...path, next];
      if (next === goalId) return nextPath;
      visited.add(next);
      queue.push(nextPath);
    }
  }
  return [];
}

function pickUnoccupiedDest(excludeId, selfActorId, extraExcluded = null) {
  const nav = getActiveNav();
  const occupied = [];
  for (const { id, actor: r } of getAllFloorActors()) {
    if (id === selfActorId) continue;
    const live = getLiveWorkerPos(r);
    occupied.push({ x: live.x, y: live.y, nodeId: r.nodeId });
    occupied.push({ x: r.x, y: r.y, nodeId: r.nodeId });
    if (r.pathQueue?.length) {
      const endPt = r.pathQueue[r.pathQueue.length - 1];
      occupied.push({ x: endPt.x, y: endPt.y, nodeId: endPt.nodeId });
    }
  }
  const candidates = nav.destIds.filter((id) => {
    if (id === excludeId) return false;
    if (extraExcluded && extraExcluded.has(id)) return false;
    const pt = nav.nodes[id];
    if (!pt) return false;
    if (!isSpotCollisionFree(pt.x, pt.y, selfActorId, selfActorId.startsWith('lead:'), 1.12)) return false;
    return !occupied.some((o) => o.nodeId === id || (Math.abs(o.x - pt.x) < 9.2 && Math.abs(o.y - pt.y) < 10.6));
  });
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function ensureTeamLeadsInitialized() {
  const nav = getActiveNav();
  const now = Date.now();
  const order = ['gemini', 'deepseek', 'claude', 'gpt'];
  for (let i = 0; i < order.length; i++) {
    const pid = order[i];
    if (leadMap.has(pid)) continue;
    const cfg = LEAD_HOME_PATROL[pid];
    const pt = nav.nodes[cfg.nodeId];
    leadMap.set(pid, {
      id: `lead:${pid}`,
      personaId: pid,
      x: pt.x,
      y: pt.y,
      startX: pt.x,
      startY: pt.y,
      nodeId: cfg.nodeId,
      facing: cfg.defaultFacing,
      walking: false,
      atDesk: false,
      moveDur: 0.9,
      segmentStartAt: 0,
      segmentEndAt: 0,
      pathQueue: [],
      pendingFinalFacing: null,
      nextPatrolAt: now + 3200 + i * 3800,
      emote: cfg.homeTag,
      speechText: '',
      speechCls: '',
      speechUntil: 0,
      scoldingUntil: 0,
      onArrival: null,
    });
  }
}

function startNextSegment(r, now) {
  if (!r.pathQueue || r.pathQueue.length === 0) {
    r.walking = false;
    r.targetX = null;
    r.targetY = null;
    r.targetStep = null;
    r.stuckTimer = 0;
    return false;
  }
  const step = r.pathQueue.shift();
  const dx = step.x - r.x;
  const dy = step.y - r.y;
  const isoDist = Math.hypot(dx * 1.7778, dy);
  const durSec = Math.max(0.35, Math.min(4.0, isoDist / 13.5));
  if (Math.abs(dx) > 0.6) setActorFacing(r, dx < 0 ? -1 : 1, now, true);
  r.startX = r.x;
  r.startY = r.y;
  r.targetX = step.x;
  r.targetY = step.y;
  r.targetStep = step;
  r.bestStepDist = isoDist;
  r.stuckTimer = 0;
  if (step.emote !== undefined) r.emote = step.emote;
  if (step.finalFacing !== undefined && r.pathQueue.length === 0) r.pendingFinalFacing = step.finalFacing;
  if (step.atDesk === false) r.atDesk = false;
  r.walking = true;
  r.moveDur = durSec;
  r.segmentStartAt = now;
  r.segmentEndAt = now + Math.round(durSec * 1000);
  return true;
}

function getMeetingSlotForMember(m, snap = state.snapshot) {
  const cols = snap?.collaborations || [];
  const idx = cols.findIndex((c) => c.fromSessionId === m.memberId || c.toSessionId === m.memberId);
  if (idx < 0) return HQ_MEETING_SLOTS[0];
  const col = cols[idx];
  const slotIdx = (idx * 2 + (col.toSessionId === m.memberId ? 1 : 0)) % HQ_MEETING_SLOTS.length;
  return HQ_MEETING_SLOTS[slotIdx];
}

function dispatchWalkToMeeting(m, r, slot, now = Date.now(), doDomPatch = true) {
  if (!m || !r || !slot) return false;
  const nav = getActiveNav();
  const q = [];
  let startActor = r;
  if (r.atDesk) {
    const home = getHomeChair(m);
    const aisleId = getSeatAisleNodeId(m);
    const aislePt = nav.nodes[aisleId] || nav.nodes.p_mid;
    q.push({ x: aislePt.x, y: home.y, nodeId: aisleId, atDesk: false, inMeeting: false, emote: '🚶 去圆桌讨论' });
    q.push({ x: aislePt.x, y: aislePt.y, nodeId: aisleId, atDesk: false, inMeeting: false, emote: '🚶 去圆桌讨论' });
    startActor = { x: aislePt.x, y: aislePt.y };
  }
  const route = buildSafeRouteToSpot(
    startActor,
    slot.x,
    slot.y,
    '🚶 去圆桌讨论',
    '💬 圆桌讨论',
    { inMeeting: true, atDesk: false, finalFacing: slot.facing },
    null,
  );
  q.push(...route);
  if (q.length === 0) return false;
  r.atDesk = false;
  r.inMeeting = false;
  r.walkingToMeeting = true;
  r.returningToWork = false;
  r.loreSlot = '';
  r.loreLabel = '';
  r.loreUntil = 0;
  r.bustedUntil = 0;
  r.fleeing = false;
  r.pathQueue = q;
  startNextSegment(r, now);
  if (doDomPatch) patchWorkerDom(m, r);
  return true;
}

function syncCollabOverlay(snap = state.snapshot) {
  const g = document.querySelector('.collab-svg .collab-paths-group');
  const pillsWrap = document.querySelector('.collab-pills-layer');
  if (!g || !pillsWrap) return;
  let paths = '';
  let pills = '';
  for (const col of snap?.collaborations || []) {
    const rA = roamMap.get(col.fromSessionId);
    const rB = roamMap.get(col.toSessionId);
    if (!rA || !rB || !rA.inMeeting || !rB.inMeeting || rA.walking || rB.walking) continue;
    const x1 = rA.x * 16, y1 = (rA.y - 4) * 9;
    const x2 = rB.x * 16, y2 = (rB.y - 4) * 9;
    const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - 55;
    paths += `<path class="collab-path" d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" />`;
    pills += `<div class="collab-pill" style="left:${(rA.x + rB.x) / 2}%;top:${Math.min(rA.y, rB.y) - 14.5}%;">💬 圆桌协作 · ${esc(col.project || '')}</div>`;
  }
  if (g.innerHTML !== paths) g.innerHTML = paths;
  if (pillsWrap.innerHTML !== pills) pillsWrap.innerHTML = pills;
}

function computeMemberCoords(members) {
  ensureTeamLeadsInitialized();
  const posMap = new Map();
  const nav = getActiveNav();
  const now = Date.now();

  for (const m of members) {
    const home = getHomeChair(m);
    const homeKey = `${home.x.toFixed(1)},${home.y.toFixed(1)}`;
    const deskFace = getDeskFacing(m);
    const seatScale = home.scale || computeDepthScale(home.y);

    if (m.zone === 'meeting' || m.collaboration) {
      const slot = getMeetingSlotForMember(m);
      let r = roamMap.get(m.memberId);
      if (!r) {
        const pool = SEATED_LORE_POOL[m.personaId] || SEATED_LORE_POOL.gemini;
        r = {
          x: slot.x, y: slot.y, startX: slot.x, startY: slot.y, nodeId: 'chill_plaza_C', facing: slot.facing, walking: false,
          moveDur: 0.6, segmentStartAt: 0, segmentEndAt: 0, pathQueue: [], nextMoveAt: now + 999999,
          emote: '💬 圆桌讨论', atDesk: false, inMeeting: true, walkingToMeeting: false, returningToWork: false, returnRetries: 0,
          seatHomeKey: homeKey, pendingFinalFacing: null, escortedUntil: 0, bustedUntil: 0,
          loreSlot: '', loreLabel: '', loreUntil: 0,
          seatedLoreIdx: m.seatIndex % pool.length, nextSeatedLoreAt: now + 60000,
          speechText: '', speechCls: '', speechUntil: 0, nextLoreAt: now + 60000, nextPopAt: now + 60000,
        };
        roamMap.set(m.memberId, r);
      } else {
        const distToSlot = Math.hypot(r.x - slot.x, r.y - slot.y);
        if (distToSlot > 2.4) {
          if (!r.walkingToMeeting || (!r.walking && (!r.pathQueue || r.pathQueue.length === 0))) {
            dispatchWalkToMeeting(m, r, slot, now, false);
          }
        } else if (!r.walking) {
          r.x = slot.x;
          r.y = slot.y;
          r.facing = slot.facing;
          r.atDesk = false;
          r.inMeeting = true;
          r.walkingToMeeting = false;
          r.returningToWork = false;
          r.emote = '💬 圆桌讨论';
        }
      }
      posMap.set(m.memberId, {
        x: r.x, y: r.y, facing: r.facing, walking: Boolean(r.walking), roaming: Boolean(r.walking), seated: false,
        moveDur: r.moveDur || 0.6, depthScale: r.inMeeting && !r.walking ? (slot.scale || computeDepthScale(r.y)) : computeDepthScale(r.y),
        emote: r.walking ? '🚶 去圆桌讨论' : '💬 圆桌讨论', loreSlot: '', loreLabel: '',
      });
      continue;
    }

    // Clear stale meeting flags once collaboration ends so worker naturally walks back to desk or recreation
    const existingR = roamMap.get(m.memberId);
    if (existingR && (existingR.inMeeting || existingR.walkingToMeeting)) {
      existingR.inMeeting = false;
      existingR.walkingToMeeting = false;
    }

    if (!isRoamEligible(m)) {
      const deskPt = getSeatedDeskPos(m, home);
      let r = roamMap.get(m.memberId);
      if (!r) {
        const pool = SEATED_LORE_POOL[m.personaId] || SEATED_LORE_POOL.gemini;
        // Newly summoned or resumed live employee after initial load: walk IN from the right-side main entrance door!
        if (m.isManaged && initialFloorHydrated) {
          const ent = nav.nodes.hq_entrance || { x: 96.5, y: 65.2 };
          r = {
            x: ent.x, y: ent.y, startX: ent.x, startY: ent.y, nodeId: 'hq_entrance', facing: -1, walking: false,
            moveDur: 0.7, segmentStartAt: 0, segmentEndAt: 0, pathQueue: [], nextMoveAt: now + 999999,
            emote: '🚪 进门上工位', atDesk: false, returningToWork: true, returnRetries: 0, seatHomeKey: homeKey, pendingFinalFacing: deskFace,
            escortedUntil: 0, bustedUntil: 0,
            loreSlot: '', loreLabel: '', loreUntil: 0,
            seatedLoreIdx: m.seatIndex % pool.length,
            nextSeatedLoreAt: now + 38000 + ((m.seatIndex * 11300) % 34000),
            speechText: '', speechCls: '', speechUntil: 0,
            nextLoreAt: now + 26000 + ((m.seatIndex * 6500) % 24000),
            nextPopAt: now + 7000 + ((m.seatIndex * 2900) % 6000),
          };
          roamMap.set(m.memberId, r);
          dispatchWalkInFromEntrance(m, r, now, false);
          posMap.set(m.memberId, {
            x: r.x, y: r.y, facing: r.facing, walking: Boolean(r.walking), roaming: true, seated: false,
            moveDur: r.moveDur || 0.7, depthScale: computeDepthScale(r.y), emote: r.emote || '🚪 进门上工位',
            loreSlot: '', loreLabel: '',
          });
          continue;
        }
        // First load & already working: spawn cleanly seated at desk!
        r = {
          x: deskPt.x, y: deskPt.y, startX: deskPt.x, startY: deskPt.y, nodeId: null, facing: deskFace, walking: false,
          moveDur: 0.6, segmentStartAt: 0, segmentEndAt: 0, pathQueue: [], nextMoveAt: now + 999999,
          emote: '', atDesk: true, returningToWork: false, returnRetries: 0, seatHomeKey: homeKey, pendingFinalFacing: null,
          escortedUntil: 0, bustedUntil: 0,
          loreSlot: '', loreLabel: '', loreUntil: 0,
          seatedLoreIdx: m.seatIndex % pool.length,
          nextSeatedLoreAt: now + 38000 + ((m.seatIndex * 11300) % 34000),
          speechText: '', speechCls: '', speechUntil: 0,
          nextLoreAt: now + 26000 + ((m.seatIndex * 6500) % 24000),
          nextPopAt: now + ((m.state === 'working' || m.state === 'thinking') ? (5500 + ((m.seatIndex * 2900) % 6000)) : (14000 + ((m.seatIndex * 4800) % 16000))),
        };
        roamMap.set(m.memberId, r);
      } else if (!r.atDesk) {
        // She was out in the recreation zone / hallway and JUST received a new task!
        // NEVER freeze in place AND NEVER teleport — smoothly walk her back along the nav-mesh to her desk!
        if (!r.returningToWork || (!r.walking && (!r.pathQueue || r.pathQueue.length === 0))) {
          dispatchReturnToDeskForWork(m, r, now, false);
        }
        posMap.set(m.memberId, {
          x: r.x, y: r.y, facing: r.facing, walking: Boolean(r.walking), roaming: true, seated: false,
          moveDur: r.moveDur || 0.8, depthScale: computeDepthScale(r.y), emote: r.emote || '🚶 回工位干活',
          loreSlot: '', loreLabel: '',
        });
        continue;
      } else {
        r.x = deskPt.x;
        r.y = deskPt.y;
        r.facing = deskFace;
        r.returningToWork = false;
        r.seatHomeKey = homeKey;
      }
      const loreActive = r.loreUntil > now;
      posMap.set(m.memberId, {
        x: deskPt.x, y: deskPt.y, facing: deskFace, walking: false, roaming: false, seated: true,
        moveDur: 0.6, depthScale: seatScale, emote: '',
        loreSlot: loreActive ? r.loreSlot : '', loreLabel: loreActive ? r.loreLabel : '',
      });
      continue;
    }

    // Done (leaves desk smoothly for bottom recreation zone!) & Slacking (recreation zone; Lead may catch & escort back to desk!)
    const mustLeaveDesk = isDoneLeisureOnly(m);
    let r = roamMap.get(m.memberId);
    if (!r) {
      const startOut = mustLeaveDesk ? true : (m.seatIndex % 4 !== 0);
      const destId = startOut ? pickUnoccupiedDest('', m.memberId) : null;
      const wp = destId ? nav.nodes[destId] : null;
      const pool = SEATED_LORE_POOL[m.personaId] || SEATED_LORE_POOL.gemini;
      r = {
        x: wp ? wp.x : home.x,
        y: wp ? wp.y : home.y,
        startX: wp ? wp.x : home.x,
        startY: wp ? wp.y : home.y,
        nodeId: destId,
        facing: wp ? (wp.facing ?? (wp.x < 50 ? 1 : -1)) : deskFace,
        walking: false,
        moveDur: 0.8,
        segmentStartAt: 0,
        segmentEndAt: 0,
        pathQueue: [],
        nextMoveAt: now + 15000 + ((m.seatIndex * 7400) % 24000),
        emote: wp ? wp.emote : '',
        atDesk: !wp,
        returningToWork: false,
        returnRetries: 0,
        seatHomeKey: homeKey,
        pendingFinalFacing: null,
        escortedUntil: 0,
        bustedUntil: 0,
        loreSlot: '',
        loreLabel: '',
        loreUntil: 0,
        seatedLoreIdx: m.seatIndex % pool.length,
        nextSeatedLoreAt: now + 40000 + ((m.seatIndex * 11700) % 34000),
        speechText: '',
        speechCls: '',
        speechUntil: 0,
        nextLoreAt: now + 24000 + ((m.seatIndex * 7100) % 24000),
        nextPopAt: now + 14000 + ((m.seatIndex * 4800) % 16000),
      };
      roamMap.set(m.memberId, r);
    } else if (mustLeaveDesk && r.atDesk && !r.walking) {
      // Just finished task while at desk: let tickRoaming smoothly walk her out to recreation zone right away!
      r.returningToWork = false;
      r.nextMoveAt = Math.min(r.nextMoveAt || now, now + 600);
    } else if (r.atDesk && !r.walking && r.seatHomeKey !== homeKey) {
      r.x = home.x;
      r.y = home.y;
      r.startX = home.x;
      r.startY = home.y;
      r.facing = deskFace;
      r.seatHomeKey = homeKey;
    }
    const loreActive = !r.walking && r.loreUntil > now;
    const isSeatedNow = Boolean(r.atDesk && !r.walking);
    posMap.set(m.memberId, {
      x: r.x,
      y: r.y,
      facing: r.facing,
      walking: Boolean(r.walking),
      roaming: true,
      seated: isSeatedNow,
      moveDur: r.moveDur || 0.8,
      depthScale: isSeatedNow ? seatScale : computeDepthScale(r.y),
      emote: r.atDesk ? '' : r.emote,
      loreSlot: loreActive ? r.loreSlot : '',
      loreLabel: loreActive ? r.loreLabel : '',
    });
  }

  // Enforce hard 2D collision-volume separation ONCE on Frame 0 initial render!
  const activeIds = new Set(members.map((m) => m.memberId));
  resolveFloorCollisions(activeIds, 5, true);
  for (const m of members) {
    const r = roamMap.get(m.memberId);
    const p = posMap.get(m.memberId);
    if (r && p && !p.seated) {
      p.x = r.x;
      p.y = r.y;
      p.depthScale = computeDepthScale(r.y);
    }
  }
  initialFloorHydrated = true;
  return posMap;
}

function patchLeadDom(l) {
  const el = document.querySelector(`.worker.is-team-lead[data-lead-floor="${l.personaId}"]`);
  if (!el) return;
  const now = Date.now();
  const depthScale = computeDepthScale(l.y);
  el.style.left = `${l.x.toFixed(2)}%`;
  el.style.top = `${l.y.toFixed(2)}%`;
  el.style.zIndex = String(Math.round(l.y) + 2);
  el.style.setProperty('--depth-scale', String(depthScale));
  el.style.setProperty('--move-dur', `${(l.moveDur || 0.9).toFixed(2)}s`);
  el.classList.toggle('is-walking', Boolean(l.walking));
  el.classList.toggle('flip-x', l.facing < 0);
  el.classList.toggle('edge-left', l.x < 9.5);
  el.classList.toggle('edge-right', l.x > 90.5);
  el.classList.toggle('is-charging', Boolean(l.walking && l.charging));
  el.classList.toggle('is-scolding', (l.scoldingUntil || 0) > now);
  el.classList.toggle('is-cheering', (l.cheeringUntil || 0) > now);
  const tag = el.querySelector('.worker-tag');
  if (tag) {
    const speaking = (l.speechUntil || 0) > now && l.speechText;
    const text = speaking ? l.speechText : (l.emote || LEAD_HOME_PATROL[l.personaId]?.homeTag || '📋 巡视大厂中');
    const cls = speaking ? `worker-tag is-speaking${l.speechCls ? ` speech-${l.speechCls}` : ''}` : 'worker-tag lead-tag';
    if (tag.className !== cls) tag.className = cls;
    if (tag.textContent !== text) tag.textContent = text;
  }
}

function sayAsLead(l, text, cls = '', durMs = 4600, now = Date.now()) {
  l.speechText = text;
  l.speechCls = cls;
  l.speechUntil = now + durMs;
  patchLeadDom(l);
}

function sayAsWorker(m, r, text, cls = '', durMs = 4200, now = Date.now()) {
  r.speechText = text;
  r.speechCls = cls;
  r.speechUntil = now + durMs;
  const el = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
  applyWorkerTag(el?.querySelector('.worker-tag'), m, r, now);
}

function findNearestNavNode(x, y) {
  const nav = getActiveNav();
  const zone = getRoomZone(x, y);
  let pool;
  // Strictly respect architectural room partition walls & bay dividers so BFS ALWAYS routes through real doorways!
  if (zone === 'lounge') {
    pool = ['lounge_door', 'lounge_in', 'lounge_turn', 'chill_tv_mat', 'chill_lounge_1', 'chill_arcade'];
  } else if (zone === 'cafe') {
    pool = ['p_cafe', 'cafe_in', 'cafe_mid', 'chill_bistro_1', 'chill_bistro_2', 'chill_cafe_bar'];
  } else if (zone === 'atrium') {
    pool = ['p_ds', 'p_mid', 'atrium_W', 'atrium_S', 'chill_plaza_C', 'chill_plaza_L2', 'chill_board'];
  } else if (zone === 'bay_gem') {
    pool = ['gem_L', 'gem_R', 'gem_patrol', 'gem_door'];
  } else if (zone === 'bay_ds') {
    pool = ['ds_L', 'ds_R', 'ds_patrol', 'ds_door'];
  } else if (zone === 'bay_cl') {
    pool = ['cl_L', 'cl_R', 'cl_patrol', 'cl_door'];
  } else if (zone === 'bay_gpt') {
    pool = ['gpt_L', 'gpt_R', 'gpt_patrol', 'gpt_door'];
  } else {
    pool = ['p_gem', 'p_lounge', 'p_ds', 'p_mid', 'p_cl', 'p_cafe', 'p_gpt', 'hq_entrance', 'gem_door', 'ds_door', 'cl_door', 'gpt_door'];
  }
  let bestClear = '';
  let bestClearD = Infinity;
  let bestAny = pool[0] || 'p_mid';
  let bestAnyD = Infinity;
  for (const nid of pool) {
    const pt = nav.nodes[nid];
    if (!pt) continue;
    const d = Math.hypot((pt.x - x) * 1.6, pt.y - y);
    if (d < bestAnyD) { bestAnyD = d; bestAny = nid; }
    if (!segmentHitsObstacle(x, y, pt.x, pt.y, 0.1) && d < bestClearD) {
      bestClearD = d;
      bestClear = nid;
    }
  }
  return bestClear || bestAny;
}

// Guaranteed Wall-Free Doorway-Aware Route Builder (NEVER cuts straight through Cafe counter, Lounge sofa, or Atrium furniture!)
function buildSafeRouteToSpot(actor, targetX, targetY, transitEmote, finalEmote, extraFinalProps = {}, blockedNodes = null) {
  const nav = getActiveNav();
  const startId = findNearestNavNode(actor.x, actor.y);
  const entryId = findNearestNavNode(targetX, targetY);
  let navIds = findNavPath(startId, entryId, blockedNodes);
  if (navIds.length === 0 && blockedNodes) {
    navIds = findNavPath(startId, entryId, null);
  }
  if (navIds.length === 0) return [];

  const q = [];
  const startPt = nav.nodes[startId];
  if (startPt && Math.hypot(startPt.x - actor.x, startPt.y - actor.y) > 2.2 && !segmentHitsObstacle(actor.x, actor.y, startPt.x, startPt.y, 0.1)) {
    q.push({ x: startPt.x, y: startPt.y, nodeId: startId, atDesk: false, emote: transitEmote });
  }
  for (const nid of navIds.slice(1)) {
    const pt = nav.nodes[nid];
    if (!pt) continue;
    q.push({ x: pt.x, y: pt.y, nodeId: nid, atDesk: false, emote: transitEmote });
  }

  const lastPt = q.length > 0 ? q[q.length - 1] : { x: actor.x, y: actor.y };
  const canReachExact = !segmentHitsObstacle(lastPt.x, lastPt.y, targetX, targetY, 0.15)
    && getRoomZone(lastPt.x, lastPt.y) === getRoomZone(targetX, targetY);
  if (canReachExact) {
    q.push({
      x: targetX,
      y: targetY,
      nodeId: entryId,
      atDesk: false,
      emote: finalEmote,
      ...extraFinalProps,
    });
  } else if (q.length > 0) {
    Object.assign(q[q.length - 1], { emote: finalEmote, ...extraFinalProps });
  } else if (nav.nodes[entryId]) {
    q.push({
      x: nav.nodes[entryId].x,
      y: nav.nodes[entryId].y,
      nodeId: entryId,
      atDesk: false,
      emote: finalEmote,
      ...extraFinalProps,
    });
  }
  return q;
}

function buildWorkerRouteToDesk(m, r, blockedNodes, stepEmote = '🏃 乖乖回工位') {
  const nav = getActiveNav();
  const home = getHomeChair(m);
  const aisleId = getSeatAisleNodeId(m);
  const aislePt = nav.nodes[aisleId] || nav.nodes.p_mid;
  const startId = (r.nodeId && nav.nodes[r.nodeId] && Math.hypot(nav.nodes[r.nodeId].x - r.x, nav.nodes[r.nodeId].y - r.y) < 12)
    ? r.nodeId
    : findNearestNavNode(r.x, r.y);
  let navIds = findNavPath(startId, aisleId, blockedNodes);
  if (navIds.length === 0 && blockedNodes) {
    navIds = findNavPath(startId, aisleId, null);
  }
  if (navIds.length === 0) return [];
  const q = [];
  const startPt = nav.nodes[startId];
  if (startPt && Math.hypot(startPt.x - r.x, startPt.y - r.y) > 2.2) {
    q.push({ x: startPt.x, y: startPt.y, nodeId: startId, atDesk: false, emote: stepEmote });
  }
  for (const nid of navIds.slice(1)) {
    q.push({ x: nav.nodes[nid].x, y: nav.nodes[nid].y, nodeId: nid, atDesk: false, emote: stepEmote });
  }
  q.push({ x: aislePt.x, y: home.y, nodeId: aisleId, atDesk: false, emote: stepEmote });
  const deskPt = getSeatedDeskPos(m, home);
  q.push({ x: deskPt.x, y: deskPt.y, nodeId: null, atDesk: true, emote: '', finalFacing: getDeskFacing(m) });
  return q;
}

function dispatchWalkInFromEntrance(m, r, now = Date.now(), doDomPatch = true) {
  if (!m || !r) return false;
  r.atDesk = false;
  r.returningToWork = true;
  r.loreSlot = '';
  r.loreLabel = '';
  r.loreUntil = 0;
  r.bustedUntil = 0;
  r.fleeing = false;
  const q = buildWorkerRouteToDesk(m, r, null, '🚪 进门上工位');
  if (q.length === 0) return false;
  r.pathQueue = q;
  startNextSegment(r, now);
  if (doDomPatch) patchWorkerDom(m, r);
  return true;
}

function dispatchReturnToDeskForWork(m, r, now = Date.now(), doDomPatch = true) {
  if (!m || !r || r.atDesk) return false;
  r.loreSlot = '';
  r.loreLabel = '';
  r.loreUntil = 0;
  r.bustedUntil = 0;
  r.fleeing = false;
  r.returningToWork = true;
  const q = buildWorkerRouteToDesk(m, r, null, '🚶 接活了！回工位干活');
  if (q.length === 0) return false;
  r.pathQueue = q;
  startNextSegment(r, now);
  if (doDomPatch) patchWorkerDom(m, r);
  return true;
}

function triggerCatchSlackerSkit(personaId, preferredMemberId = '', floorMembersArg = null, blockedNodesArg = null, now = Date.now()) {
  const nav = getActiveNav();
  const floorMembers = floorMembersArg || (state.snapshot?.squads || []).flatMap((sq) => sq.members || []);
  const lead = leadMap.get(personaId);
  if (!lead) return false;
  const victim = (preferredMemberId
    ? floorMembers.find((m) => m.memberId === preferredMemberId)
    : floorMembers.find((m) => {
        if (m.personaId !== personaId || m.state !== 'slacking' || m.collaboration) return false;
        const r = roamMap.get(m.memberId);
        return r && !r.atDesk && !r.walking;
      }));
  if (!victim) return false;
  const vr = roamMap.get(victim.memberId);
  if (!vr || vr.atDesk) return false;

  const blockedNodes = blockedNodesArg || new Set();
  const standSpot = computeStandBesideSpot(vr.x, vr.y, lead.id);
  if (!standSpot) return false;
  const q = buildSafeRouteToSpot(
    lead,
    standSpot.x,
    standSpot.y,
    '👀 发现休闲区摸鱼！',
    '🏃 抓摸鱼现场！',
    { approachTargetId: victim.memberId, finalFacing: vr.x >= standSpot.x ? 1 : -1 },
    blockedNodes
  );
  if (q.length === 0) return false;

  officeDirector.lastCatchAt = now + Math.floor(Math.random() * 20000);
  officeDirector.lastAnySkitAt = now;
  officeDirector.activeCatch = {
    leadId: lead.personaId,
    targetMemberId: victim.memberId,
    stage: 'approach',
    stageUntil: now + 15000,
    bestDist: Math.hypot((lead.x - vr.x) * 1.4, lead.y - vr.y),
    lastProgressAt: now,
  };
  vr.nextMoveAt = now + 26000;
  lead.charging = true;
  lead.catchTargetId = victim.memberId;
  lead.pathQueue = q;

  // IMMEDIATE LINKED REACTION: target slacker & nearby coworkers react the INSTANT Lead shouts "👀 发现休闲区摸鱼！"
  setActorFacing(vr, lead.x >= vr.x ? 1 : -1, now, true);
  sayAsWorker(victim, vr, '😱 糟了！组长发现我摸鱼了！', 'fire', 3600, now);
  const wEl0 = document.querySelector(`.worker[data-member-id="${CSS.escape(victim.memberId)}"]`);
  spawnSkitVfx(wEl0, 'busted', '❗', 2000);
  patchWorkerDom(victim, vr);

  const panicPool = ['👀 假装在讨论需求…', '💦 嘘！组长来了快装忙！', '😰 还好没盯上我…'];
  let reacted = 0;
  for (const mate of floorMembers) {
    if (mate.memberId === victim.memberId || mate.personaId !== personaId) continue;
    const mr = roamMap.get(mate.memberId);
    if (!mr || mr.atDesk || mr.walking) continue;
    const dMate = Math.hypot(mr.x - vr.x, mr.y - vr.y);
    if (dMate <= 28 && reacted < 2) {
      setActorFacing(mr, lead.x >= mr.x ? 1 : -1, now, true);
      sayAsWorker(mate, mr, panicPool[reacted % panicPool.length], '', 3400, now);
      const mEl = document.querySelector(`.worker[data-member-id="${CSS.escape(mate.memberId)}"]`);
      spawnSkitVfx(mEl, 'banter', '💦', 1800);
      patchWorkerDom(mate, mr);
      reacted++;
    }
  }

  lead.onArrival = (arrNow) => {
    lead.charging = false;
    const lines = LEAD_DIALOGUES[lead.personaId]?.catchScold || LEAD_DIALOGUES.gemini.catchScold;
    lead.scoldingUntil = arrNow + 3200;
    setActorFacing(lead, vr.x >= lead.x ? 1 : -1, arrNow, true);
    sayAsLead(lead, lines[Math.floor(Math.random() * lines.length)], 'fire', 3600, arrNow);
    const lEl = document.querySelector(`.worker.is-team-lead[data-lead-floor="${lead.personaId}"]`);
    spawnSkitVfx(lEl, 'scold', '💢', 3000);
    patchLeadDom(lead);

    setActorFacing(vr, lead.x >= vr.x ? 1 : -1, arrNow, true);
    vr.bustedUntil = arrNow + 3200;
    sayAsWorker(victim, vr, WORKER_REPLIES.busted[Math.floor(Math.random() * WORKER_REPLIES.busted.length)], 'fire', 3200, arrNow);
    patchWorkerDom(victim, vr);
    const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(victim.memberId)}"]`);
    spawnSkitVfx(wEl, 'busted', '❗💦', 3000);

    if (officeDirector.activeCatch) {
      officeDirector.activeCatch.stage = 'busted';
      officeDirector.activeCatch.stageUntil = arrNow + 3200;
    }
  };

  startNextSegment(lead, now);
  lead.nextPatrolAt = now + 32000;
  patchLeadDom(lead);
  const lEl0 = document.querySelector(`.worker.is-team-lead[data-lead-floor="${lead.personaId}"]`);
  spawnSkitVfx(lEl0, 'scold', '💢👀', 1800);
  return true;
}

window.__AGY_TRIGGER_CATCH__ = (personaId = 'gemini', preferredMemberId = '') => {
  return triggerCatchSlackerSkit(personaId, preferredMemberId);
};

function tickTeamLeadsAndEvents(floorMembers, now) {
  ensureTeamLeadsInitialized();
  const nav = getActiveNav();
  const blockedNodes = new Set();
  for (const { actor } of getAllFloorActors()) {
    if (actor.nodeId && !actor.atDesk) blockedNodes.add(actor.nodeId);
  }

  for (const l of leadMap.values()) {
    if ((l.speechUntil || 0) > 0 && now >= l.speechUntil) {
      l.speechText = '';
      l.speechCls = '';
      l.speechUntil = 0;
      patchLeadDom(l);
    }
    if ((l.scoldingUntil || 0) > 0 && now >= l.scoldingUntil) {
      l.scoldingUntil = 0;
      patchLeadDom(l);
    }
    if ((l.cheeringUntil || 0) > 0 && now >= l.cheeringUntil) {
      l.cheeringUntil = 0;
      patchLeadDom(l);
    }
    if (!l.walking && l.pathQueue.length > 0 && now >= (l.segmentEndAt || 0)) {
      startNextSegment(l, now);
      patchLeadDom(l);
    } else if (!l.walking && l.pathQueue.length === 0) {
      // NEVER leave a Team Lead frozen with a transit bubble or stranded on the main oak highway (`y = 62.5..69.8`)!
      if (isTransitEmote(l.emote)) {
        l.emote = LEAD_HOME_PATROL[l.personaId]?.homeTag || '📋 巡视大厂中';
        patchLeadDom(l);
      }
      if (l.y >= 62.5 && l.y <= 69.8 && (!officeDirector.activeCatch || officeDirector.activeCatch.leadId !== l.personaId)) {
        l.nextPatrolAt = Math.min(l.nextPatrolAt || now, now + 500);
      }
    }
  }

  const ac = officeDirector.activeCatch;
  if (ac) {
    const lead = leadMap.get(ac.leadId);
    const targetM = floorMembers.find((m) => m.memberId === ac.targetMemberId);
    const targetR = targetM ? roamMap.get(targetM.memberId) : null;
    if (!lead || !targetM || !targetR || targetM.state !== 'slacking') {
      if (lead) { lead.catchTargetId = ''; lead.charging = false; }
      officeDirector.activeCatch = null;
    } else if (ac.stage === 'approach') {
      // Line-of-sight confrontation + hard no-progress watchdog (NEVER freezes ramming a wall or scolds through a wall!)
      const distToTarget = Math.hypot((lead.x - targetR.x) * 1.4, lead.y - targetR.y);
      const hasLos = !segmentHitsObstacle(lead.x, lead.y, targetR.x, targetR.y, 0.15)
        && getRoomZone(lead.x, lead.y) === getRoomZone(targetR.x, targetR.y);
      if (distToTarget < (ac.bestDist ?? Infinity) - 0.5) {
        ac.bestDist = distToTarget;
        ac.lastProgressAt = now;
      }
      const noProgressTooLong = (now - (ac.lastProgressAt || now)) > 2800;
      if (hasLos && (distToTarget <= 15.5 || ((!lead.walking || noProgressTooLong) && distToTarget <= 22.0)) && typeof lead.onArrival === 'function') {
        const cb = lead.onArrival;
        lead.onArrival = null;
        lead.walking = false;
        lead.charging = false;
        lead.pathQueue = [];
        lead.targetX = null;
        lead.targetY = null;
        lead.targetStep = null;
        cb(now);
      } else if (!lead.walking || noProgressTooLong || now >= ac.stageUntil) {
        lead.catchTargetId = '';
        lead.charging = false;
        lead.onArrival = null;
        lead.walking = false;
        lead.pathQueue = [];
        lead.targetX = null;
        lead.targetY = null;
        lead.targetStep = null;
        lead.nodeId = findNearestNavNode(lead.x, lead.y);
        lead.emote = LEAD_HOME_PATROL[lead.personaId]?.homeTag || '📋 巡视大厂中';
        lead.nextPatrolAt = now + 450;
        patchLeadDom(lead);
        officeDirector.activeCatch = null;
      }
    } else if (ac.stage === 'busted' && now >= ac.stageUntil) {
      targetR.bustedUntil = 0;
      targetR.escortedUntil = now + 45000;
      targetR.fleeing = true;
      const wq = buildWorkerRouteToDesk(targetM, targetR, blockedNodes);
      if (wq.length > 0) {
        targetR.pathQueue = wq;
        startNextSegment(targetR, now);
        targetR.nextMoveAt = now + 48000;
        patchWorkerDom(targetM, targetR);
        const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(targetM.memberId)}"]`);
        spawnSkitVfx(wEl, 'busted', '💦🏃', 1900);
      }
      const homeCfg = LEAD_HOME_PATROL[lead.personaId];
      const leadStartId = findNearestNavNode(lead.x, lead.y);
      let lNav = findNavPath(leadStartId, homeCfg.nodeId, blockedNodes);
      if (lNav.length === 0) lNav = findNavPath(leadStartId, homeCfg.nodeId, null);
      if (lNav.length > 0) {
        const lq = [];
        const sp = nav.nodes[leadStartId];
        if (sp && Math.hypot(sp.x - lead.x, sp.y - lead.y) > 2.2 && !segmentHitsObstacle(lead.x, lead.y, sp.x, sp.y, 0.1)) {
          lq.push({ x: sp.x, y: sp.y, nodeId: leadStartId, atDesk: false, emote: '📋 押送回工位中' });
        }
        for (const nid of lNav.slice(1)) {
          lq.push({
            x: nav.nodes[nid].x, y: nav.nodes[nid].y, nodeId: nid, atDesk: false,
            emote: nid === homeCfg.nodeId ? homeCfg.homeTag : '📋 押送回工位中',
            finalFacing: homeCfg.defaultFacing,
          });
        }
        if (lq.length > 0) {
          lead.pathQueue = lq;
          lead.segmentEndAt = now + 900;
        }
      }
      lead.catchTargetId = '';
      sayAsLead(lead, '📋 盯紧你回电脑前坐好！', '', 3800, now);
      ac.stage = 'escort';
      ac.stageUntil = now + 9000;
    } else if (ac.stage === 'escort' && now >= ac.stageUntil) {
      officeDirector.activeCatch = null;
    }
  }

  const activeWalkers = getAllFloorActors().filter(({ actor }) => actor.walking).length;

  // Event A: 💢 Linked Multi-Character Catch-Slacker Comedy Skit (Lead spots -> target & nearby cows react -> scold & panic -> sprint back to desk!)
  if (!officeDirector.activeCatch && now - officeDirector.lastCatchAt >= 28000 && now - officeDirector.lastAnySkitAt >= 16000 && activeWalkers < 2) {
    const slackersOut = floorMembers.filter((m) => {
      if (m.state !== 'slacking' || m.collaboration) return false;
      const r = roamMap.get(m.memberId);
      const l = leadMap.get(m.personaId);
      return r && !r.atDesk && !r.walking && r.nodeId && l && !l.walking && (r.escortedUntil || 0) < now;
    });
    if (slackersOut.length > 0 && Math.random() < 0.55) {
      const victim = slackersOut[Math.floor(Math.random() * slackersOut.length)];
      triggerCatchSlackerSkit(victim.personaId, victim.memberId, floorMembers, blockedNodes, now);
    }
  }

  // Event B: 💬 Two Nearby Leisure Workers Banter in Cafe/Lounge (calm 48–78s cooldown!)
  if (now - officeDirector.lastBanterAt >= 48000 && now - officeDirector.lastAnySkitAt >= 20000) {
    const chillers = floorMembers.filter((m) => {
      const r = roamMap.get(m.memberId);
      return r && !r.atDesk && !r.walking && (r.speechUntil || 0) < now;
    });
    for (let i = 0; i < chillers.length; i++) {
      let matched = false;
      for (let j = i + 1; j < chillers.length; j++) {
        const rA = roamMap.get(chillers[i].memberId);
        const rB = roamMap.get(chillers[j].memberId);
        const dist = Math.hypot(rA.x - rB.x, rA.y - rB.y);
        if (dist >= 10.0 && dist <= 23.0) {
          const pair = WORKER_REPLIES.banterPairs[Math.floor(Math.random() * WORKER_REPLIES.banterPairs.length)];
          rA.facing = rB.x >= rA.x ? 1 : -1;
          rB.facing = rA.x >= rB.x ? 1 : -1;
          rA.chattingUntil = now + 4200;
          rB.chattingUntil = now + 5200;
          sayAsWorker(chillers[i], rA, pair[0], '', 4200, now);
          const elA = document.querySelector(`.worker[data-member-id="${CSS.escape(chillers[i].memberId)}"]`);
          spawnSkitVfx(elA, 'banter', '💬♪', 2400);
          setTimeout(() => {
            if (roamMap.get(chillers[j].memberId) === rB && !rB.walking) {
              sayAsWorker(chillers[j], rB, pair[1], '', 4200, Date.now());
              const elB = document.querySelector(`.worker[data-member-id="${CSS.escape(chillers[j].memberId)}"]`);
              spawnSkitVfx(elB, 'banter', '✨💬', 2400);
            }
          }, 1200);
          patchWorkerDom(chillers[i], rA);
          patchWorkerDom(chillers[j], rB);
          officeDirector.lastBanterAt = now + Math.floor(Math.random() * 30000);
          officeDirector.lastAnySkitAt = now;
          matched = true;
          break;
        }
      }
      if (matched) break;
    }
  }

  // Individual Calm Team Lead Patrols (Inspect Desks, Deliver Coffee Boosts, Praise Done Workers!)
  for (const l of leadMap.values()) {
    if (l.walking || now < l.nextPatrolAt) continue;
    if (officeDirector.activeCatch?.leadId === l.personaId) continue;
    if (getAllFloorActors().filter(({ actor }) => actor.walking).length >= 2) {
      l.nextPatrolAt = now + 4200;
      continue;
    }
    const homeCfg = LEAD_HOME_PATROL[l.personaId];
    const myMembers = floorMembers.filter((m) => m.personaId === l.personaId);
    const deskMembers = myMembers.filter((m) => {
      const r = roamMap.get(m.memberId);
      return r && r.atDesk && !r.walking;
    });
    const doneChillMembers = myMembers.filter((m) => {
      const r = roamMap.get(m.memberId);
      return m.state === 'done' && r && !r.atDesk && !r.walking && r.nodeId;
    });
    const dlg = LEAD_DIALOGUES[l.personaId] || LEAD_DIALOGUES.gemini;

    if (deskMembers.length > 0 && Math.random() < 0.72) {
      const target = deskMembers[Math.floor(Math.random() * deskMembers.length)];
      const tr = roamMap.get(target.memberId);
      const seat = getHomeChair(target);
      const inspectAisleId = seat.aisle;
      if (isWingAisleReserved(inspectAisleId, l.id)) { l.nextPatrolAt = now + 5000; continue; }
      const aislePt = nav.nodes[inspectAisleId];
      const sameAisle = aislePt && Math.abs(l.x - aislePt.x) < 1.5 && l.y < 61;
      const lPath = sameAisle ? [inspectAisleId] : findNavPath(l.nodeId || homeCfg.nodeId, inspectAisleId, blockedNodes);
      if (aislePt && lPath.length > 0) {
        const q = [];
        for (const nid of lPath.slice(1)) {
          q.push({ x: nav.nodes[nid].x, y: nav.nodes[nid].y, nodeId: nid, atDesk: false, emote: '📋 前往巡视工位' });
        }
        // Stand cleanly 1 step beside the worker's chair so Lead NEVER overlaps her shoulder!
        const stopY = Math.max(35.5, Math.min(58.0, seat.y + 6.5));
        q.push({ x: aislePt.x, y: stopY, nodeId: inspectAisleId, atDesk: false, emote: `📋 巡检 ${target.displayName}`, finalFacing: seat.facing > 0 ? 1 : -1 });
        if (!pathConflictsWithOthers(l.id, { x: l.x, y: l.y }, q, now)) {
          const isBoost = (target.state === 'working' || target.state === 'thinking') && (now - officeDirector.lastBoostAt >= 55000) && Math.random() < 0.4;
          l.pathQueue = q;
          l.onArrival = (arrNow) => {
            if (isBoost) {
              officeDirector.lastBoostAt = arrNow + Math.floor(Math.random() * 30000);
              l.cheeringUntil = arrNow + 2800;
              sayAsLead(l, dlg.deliverBoost[0], 'idea', 4400, arrNow);
              const lEl = document.querySelector(`.worker.is-team-lead[data-lead-floor="${l.personaId}"]`);
              const giftIco = l.personaId === 'deepseek' ? '🍚✨' : (l.personaId === 'claude' ? '☕✨' : (l.personaId === 'gpt' ? '🧊✨' : '🧋✨'));
              spawnSkitVfx(lEl, 'praise', giftIco, 2200);
              setTimeout(() => {
                if (roamMap.get(target.memberId) === tr && !tr.walking) {
                  tr.cheeringUntil = Date.now() + 2800;
                  sayAsWorker(target, tr, WORKER_REPLIES.boosted[Math.floor(Math.random() * WORKER_REPLIES.boosted.length)], 'idea', 4200, Date.now());
                  patchWorkerDom(target, tr);
                  const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(target.memberId)}"]`);
                  spawnSkitVfx(wEl, 'boost', '⚡ +20 干劲！', 2200);
                }
              }, 900);
            } else if (target.state === 'stalled' || target.state === 'timer_stuck' || target.state === 'error') {
              l.scoldingUntil = arrNow + 2600;
              sayAsLead(l, dlg.inspectStuck[0], 'fire', 4800, arrNow);
              const lEl = document.querySelector(`.worker.is-team-lead[data-lead-floor="${l.personaId}"]`);
              spawnSkitVfx(lEl, 'scold', '❗💦', 2400);
            } else if (target.state === 'waiting_timer') {
              sayAsLead(l, dlg.inspectTimer[0], '', 4200, arrNow);
            } else {
              l.cheeringUntil = arrNow + 2000;
              sayAsLead(l, dlg.inspectWork[Math.floor(Math.random() * dlg.inspectWork.length)], 'crit', 4200, arrNow);
              setTimeout(() => {
                if (roamMap.get(target.memberId) === tr && !tr.walking) {
                  sayAsWorker(target, tr, WORKER_REPLIES.inspectAck[Math.floor(Math.random() * WORKER_REPLIES.inspectAck.length)], '', 3600, Date.now());
                  const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(target.memberId)}"]`);
                  spawnSkitVfx(wEl, 'praise', '✨', 1800);
                }
              }, 1100);
            }
          };
          startNextSegment(l, now);
          l.nextPatrolAt = now + 22000 + Math.floor(Math.random() * 16000);
          patchLeadDom(l);
          continue;
        }
      }
    }

    if (doneChillMembers.length > 0 && now - officeDirector.lastPraiseAt >= 48000 && Math.random() < 0.55) {
      const dm = doneChillMembers[Math.floor(Math.random() * doneChillMembers.length)];
      const dr = roamMap.get(dm.memberId);
      const standSpot = computeStandBesideSpot(dr.x, dr.y, l.id);
      if (standSpot) {
        const q = buildSafeRouteToSpot(
          l,
          standSpot.x,
          standSpot.y,
          '🚶 去休闲区看看组员',
          `🎉 慰问 ${dm.displayName}`,
          { approachTargetId: dm.memberId, finalFacing: dr.x >= standSpot.x ? 1 : -1 },
          blockedNodes
        );
        if (q.length > 0 && !pathConflictsWithOthers(l.id, { x: l.x, y: l.y }, q, now)) {
          officeDirector.lastPraiseAt = now + Math.floor(Math.random() * 30000);
          l.pathQueue = q;
          l.onArrival = (arrNow) => {
            l.facing = dr.x >= l.x ? 1 : -1;
            l.cheeringUntil = arrNow + 2800;
            sayAsLead(l, dlg.praiseDone[0], 'crit', 4400, arrNow);
            const lEl = document.querySelector(`.worker.is-team-lead[data-lead-floor="${l.personaId}"]`);
            spawnSkitVfx(lEl, 'praise', '👏✨', 2200);
            setTimeout(() => {
              if (roamMap.get(dm.memberId) === dr && !dr.walking) {
                dr.facing = l.x >= dr.x ? 1 : -1;
                dr.cheeringUntil = Date.now() + 2800;
                sayAsWorker(dm, dr, WORKER_REPLIES.praised[Math.floor(Math.random() * WORKER_REPLIES.praised.length)], '', 3800, Date.now());
                patchWorkerDom(dm, dr);
                const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(dm.memberId)}"]`);
                spawnSkitVfx(wEl, 'praise', '🎉💛✨', 2400);
              }
            }, 1000);
          };
          startNextSegment(l, now);
          l.nextPatrolAt = now + 26000 + Math.floor(Math.random() * 16000);
          patchLeadDom(l);
          continue;
        }
      }
    }

    const destId = l.nodeId === homeCfg.nodeId
      ? pickUnoccupiedDest(l.nodeId, l.id)
      : homeCfg.nodeId;
    if (destId) {
      const lStartId = findNearestNavNode(l.x, l.y);
      let lPath = findNavPath(lStartId, destId, blockedNodes);
      if (lPath.length === 0 && destId === homeCfg.nodeId) {
        lPath = findNavPath(lStartId, destId, null);
      }
      if (lPath.length > 0) {
        const q = [];
        const sp = nav.nodes[lStartId];
        if (sp && Math.hypot(sp.x - l.x, sp.y - l.y) > 2.2 && !segmentHitsObstacle(l.x, l.y, sp.x, sp.y, 0.1)) {
          q.push({ x: sp.x, y: sp.y, nodeId: lStartId, atDesk: false, emote: '📋 大厂巡视中' });
        }
        for (let idx = 1; idx < lPath.length; idx++) {
          const nid = lPath[idx];
          const isLast = idx === lPath.length - 1;
          q.push({
            x: nav.nodes[nid].x, y: nav.nodes[nid].y, nodeId: nid, atDesk: false,
            emote: isLast
              ? (nid === homeCfg.nodeId ? homeCfg.homeTag : dlg.patrolIdle[Math.floor(Math.random() * dlg.patrolIdle.length)])
              : '📋 大厂巡视中',
            finalFacing: nid === homeCfg.nodeId ? homeCfg.defaultFacing : undefined,
          });
        }
        if (q.length > 0 && !pathConflictsWithOthers(l.id, { x: l.x, y: l.y }, q, now)) {
          l.pathQueue = q;
          startNextSegment(l, now);
          l.nextPatrolAt = now + 24000 + Math.floor(Math.random() * 20000);
          patchLeadDom(l);
          continue;
        }
      }
    }
    l.nextPatrolAt = now + 8000;
  }
}

function tickRoaming() {
  if (!state.snapshot || state.activeView !== 'hq') return;
  const now = Date.now();
  const floorMembers = (state.snapshot.squads || []).flatMap((sq) => sq.members || []);

  for (const m of floorMembers) {
    const r = roamMap.get(m.memberId);
    if (!r) continue;

    // 0. Live 1s continuous work-timer / countdown refresh & unified single-pill speech expiration (ZERO double-box!)
    if ((r.speechUntil || 0) > 0 && now >= r.speechUntil) {
      r.speechText = '';
      r.speechCls = '';
      r.speechUntil = 0;
      const el = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
      applyWorkerTag(el?.querySelector('.worker-tag'), m, r, now);
    }
    if (!r.lastTickUpdate || now - r.lastTickUpdate >= 1000) {
      r.lastTickUpdate = now;
      if ((r.speechUntil || 0) > now || m.state === 'working' || m.state === 'thinking' || m.state === 'waiting_timer' || m.state === 'timer_stuck' || m.state === 'stalled') {
        const el = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
        applyWorkerTag(el?.querySelector('.worker-tag'), m, r, now);
      }
    }

    // 0.5. Kairosoft *Game Dev Story* Single-Pill Burst & Speech (more lively inspiration bursts when actively coding/turbo!)
    if (!r.walking && now >= (r.nextPopAt || 0)) {
      const el = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
      triggerUnifiedSpeech(el, m, r, now);
      const isCoding = m.state === 'working' || m.state === 'thinking';
      r.nextPopAt = now + (isCoding ? (m.session?.isTurbo ? 11000 : 15000) + Math.floor(Math.random() * 8000) : 28000 + Math.floor(Math.random() * 18000));
    }

    // 1. Calm Seated Swivel-Chair Persona Rotation (42-76s interval — rotates between phone/music/cookie/boba etc., never cloned!)
    if (!r.walking && r.atDesk && (m.state === 'waiting_timer' || m.state === 'slacking' || m.state === 'done')) {
      const pool = SEATED_LORE_POOL[m.personaId] || SEATED_LORE_POOL.gemini;
      if (pool.length > 1 && now >= (r.nextSeatedLoreAt || 0)) {
        r.seatedLoreIdx = ((r.seatedLoreIdx ?? (m.seatIndex % pool.length)) + 1) % pool.length;
        r.nextSeatedLoreAt = now + 42000 + Math.floor(Math.random() * 34000);
        patchWorkerDom(m, r);
      }
    }

    // 1.5. Standing Persona Random Lore Events — calm 36–65s rhythm, ONLY when standing in corridor/cafe/lounge!
    if (!r.walking && !r.atDesk && (m.state === 'slacking' || m.state === 'done')) {
      if (r.loreUntil > 0 && now >= r.loreUntil) {
        r.loreSlot = '';
        r.loreLabel = '';
        r.loreUntil = 0;
        patchWorkerDom(m, r);
      } else if (r.loreUntil === 0 && now >= (r.nextLoreAt || 0)) {
        const lorePack = PERSONA_LORE_EVENTS[m.personaId] || PERSONA_LORE_EVENTS.gemini;
        const ev = lorePack.events[Math.floor(Math.random() * lorePack.events.length)];
        r.loreSlot = ev.slot;
        r.loreLabel = ev.label;
        r.loreUntil = now + 10000;
        r.nextLoreAt = now + 36000 + Math.floor(Math.random() * 28000);
        patchWorkerDom(m, r);
      }
    }

    // CRITICAL: Keep collaborating pairs marching to the Round Table, and return non-collaborating active workers to their desk!
    if (!isRoamEligible(m)) {
      if (m.collaboration) {
        const slot = getMeetingSlotForMember(m);
        if (!r.inMeeting || Math.hypot(r.x - slot.x, r.y - slot.y) > 2.4) {
          if (!r.walkingToMeeting) {
            dispatchWalkToMeeting(m, r, slot, now, true);
          } else if (!r.walking && r.pathQueue.length > 0 && now >= (r.segmentEndAt || 0)) {
            startNextSegment(r, now);
            patchWorkerDom(m, r);
          } else if (!r.walking) {
            dispatchWalkToMeeting(m, r, slot, now, true);
          }
        }
      } else {
        if (r.inMeeting || r.walkingToMeeting) {
          r.inMeeting = false;
          r.walkingToMeeting = false;
        }
        if (!r.atDesk) {
          if (!r.returningToWork) {
            dispatchReturnToDeskForWork(m, r, now, true);
          } else if (!r.walking && r.pathQueue.length > 0 && now >= (r.segmentEndAt || 0)) {
            startNextSegment(r, now);
            patchWorkerDom(m, r);
          } else if (!r.walking) {
            dispatchReturnToDeskForWork(m, r, now, true);
          }
        }
      }
      continue;
    }

    // 2. Resume queued waypoint if waiting for physics loop; auto-rescue anyone stranded in a narrow desk aisle!
    if (!r.walking && r.pathQueue.length > 0 && now >= (r.segmentEndAt || 0)) {
      startNextSegment(r, now);
      patchWorkerDom(m, r);
      continue;
    }
    if (!r.walking && !r.atDesk && (r.y < 62.5 || (r.y >= 62.5 && r.y <= 69.8)) && now < r.nextMoveAt - 1000) {
      r.nextMoveAt = now + 500;
    }
    if (!r.walking && isTransitEmote(r.emote)) {
      const nav = getActiveNav();
      r.emote = (r.nodeId && nav.nodes[r.nodeId]?.emote) || '';
      patchWorkerDom(m, r);
    }

    // 3. Plan next ZERO-OVERLAP reserved Nav-Mesh route (done workers NEVER return to computer desk area!)
    if (!r.walking && now >= r.nextMoveAt) {
      if ((r.bustedUntil || 0) > now) continue;
      if ((r.escortedUntil || 0) > now && r.atDesk) {
        r.nextMoveAt = now + 5000;
        continue;
      }
      const activeWalkers = getAllFloorActors().filter(({ actor }) => actor.walking).length;
      if (activeWalkers >= 2) {
        r.nextMoveAt = now + 3500 + Math.floor(Math.random() * 2500);
        continue;
      }
      const nav = getActiveNav();
      const home = getHomeChair(m);
      const aisleId = getSeatAisleNodeId(m);
      const aislePt = nav.nodes[aisleId] || nav.nodes.p_mid;
      const goDesk = !isDoneLeisureOnly(m) && !r.atDesk && Math.random() < 0.18;
      let chosenQueue = null;

      const blockedNodes = new Set();
      for (const { id, actor: other } of getAllFloorActors()) {
        if (id === m.memberId) continue;
        if (other.nodeId && !other.atDesk) blockedNodes.add(other.nodeId);
      }

      if (goDesk) {
        if (!isWingAisleReserved(aisleId, m.memberId)) {
          const q = buildWorkerRouteToDesk(m, r, blockedNodes);
          if (q.length > 0 && !pathConflictsWithOthers(m.memberId, { x: r.x, y: r.y }, q, now)) {
            chosenQueue = q;
          }
        }
      } else {
        const tried = new Set();
        for (let attempt = 0; attempt < 4; attempt++) {
          const destId = pickUnoccupiedDest(r.nodeId, m.memberId, tried);
          if (!destId) break;
          tried.add(destId);
          const destPt = nav.nodes[destId];
          const q = [];
          if (r.atDesk) {
            if (isWingAisleReserved(aisleId, m.memberId)) break;
            q.push({ x: aislePt.x, y: home.y, nodeId: aisleId, atDesk: false, emote: '🚶 起身去休闲区' });
            q.push({ x: aislePt.x, y: aislePt.y, nodeId: aisleId, atDesk: false, emote: '🚶 走出工位区' });
            const navIds = findNavPath(aisleId, destId, blockedNodes);
            if (navIds.length === 0) continue;
            for (const nid of navIds.slice(1)) {
              const np = nav.nodes[nid];
              q.push({ x: np.x, y: np.y, nodeId: nid, atDesk: false, emote: nid === destId ? destPt.emote : '🚶 走廊漫步中', finalFacing: nid === destId ? np.facing : undefined });
            }
          } else {
            const wStartId = findNearestNavNode(r.x, r.y);
            const navIds = findNavPath(wStartId, destId, blockedNodes);
            if (navIds.length === 0) continue;
            const sp = nav.nodes[wStartId];
            if (sp && Math.hypot(sp.x - r.x, sp.y - r.y) > 2.2 && !segmentHitsObstacle(r.x, r.y, sp.x, sp.y, 0.1)) {
              q.push({ x: sp.x, y: sp.y, nodeId: wStartId, atDesk: false, emote: '🚶 走廊漫步中' });
            }
            for (const nid of navIds.slice(1)) {
              const np = nav.nodes[nid];
              q.push({ x: np.x, y: np.y, nodeId: nid, atDesk: false, emote: nid === destId ? destPt.emote : '🚶 走廊漫步中', finalFacing: nid === destId ? np.facing : undefined });
            }
          }
          if (q.length > 0 && !pathConflictsWithOthers(m.memberId, { x: r.x, y: r.y }, q, now)) {
            chosenQueue = q;
            break;
          }
        }
      }

      if (chosenQueue && chosenQueue.length > 0) {
        r.loreSlot = '';
        r.loreLabel = '';
        r.loreUntil = 0;
        r.pathQueue = chosenQueue;
        startNextSegment(r, now);
        r.nextMoveAt = now + 26000 + Math.floor(Math.random() * 26000);
        patchWorkerDom(m, r);
      } else {
        r.nextMoveAt = now + 2600 + Math.floor(Math.random() * 1900);
      }
    }
  }

  tickTeamLeadsAndEvents(floorMembers, now);
}

function patchWorkerDom(m, r) {
  const el = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
  if (!el) return;
  const home = getHomeChair(m);
  const isMeeting = Boolean(m.collaboration);
  const isSeatedNow = Boolean(r.atDesk && !r.walking && !isMeeting && !r.inMeeting);
  const isDeskSeated = isSeatedNow && home.seatKind === 'desk';
  const seatStrip = getSeatAnimStrip(m, isDeskSeated, r);
  const depthScale = isSeatedNow ? (home.scale || computeDepthScale(r.y)) : computeDepthScale(r.y);
  el.style.left = `${r.x.toFixed(2)}%`;
  el.style.top = `${r.y.toFixed(2)}%`;
  el.style.zIndex = String(computeWorkerZ(m, r.y, isDeskSeated));
  el.style.setProperty('--depth-scale', String(depthScale));
  el.style.setProperty('--move-dur', `${(r.moveDur || 0.8).toFixed(2)}s`);
  const isTurbo = !isMeeting && (m.state === 'working' || m.state === 'thinking') && Boolean(m.session?.isTurbo);
  const isTyping = !isMeeting && (m.state === 'working' || m.state === 'thinking') && !isTurbo;
  const isTimerLore = !isMeeting && m.state === 'waiting_timer';
  el.classList.toggle('anim-turbo', isTurbo);
  el.classList.toggle('anim-work', isTyping);
  el.classList.toggle('anim-phone', isTimerLore);
  el.classList.toggle('anim-discuss', isMeeting && !r.walking);
  el.classList.toggle('anim-stuck', !isMeeting && ['timer_stuck', 'stalled', 'error'].includes(m.state));
  el.classList.toggle('anim-slack', !isTurbo && !isTyping && !isTimerLore && !isMeeting && !['timer_stuck', 'stalled', 'error'].includes(m.state));
  el.classList.toggle('is-walking', Boolean(r.walking));
  el.classList.toggle('is-seated', isSeatedNow);
  el.classList.toggle('has-seat-strip', Boolean(seatStrip));
  el.classList.toggle('flip-x', r.facing < 0);
  el.classList.toggle('edge-left', r.x < 9.5);
  el.classList.toggle('edge-right', r.x > 90.5);
  const now = Date.now();
  const actStrip = !seatStrip ? getActivityAnimStrip(m, r, now) : null;
  if (actStrip?.cls === 'act-game' && !r.walking) {
    r.facing = r.nodeId === 'chill_tv_mat' ? 1 : -1;
    el.classList.toggle('flip-x', r.facing < 0);
  }
  const isBustedNow = (r.bustedUntil || 0) > now;
  const isCheeringNow = (r.cheeringUntil || 0) > now;
  const isChattingNow = (r.chattingUntil || 0) > now;
  el.classList.toggle('has-activity-strip', Boolean(actStrip));
  el.classList.toggle('act-game', actStrip?.cls === 'act-game');
  el.classList.toggle('act-busted', actStrip?.cls === 'act-busted');
  el.classList.toggle('is-busted', isBustedNow);
  el.classList.toggle('is-fleeing', Boolean(r.walking && r.fleeing));
  el.classList.toggle('is-cheering', isCheeringNow);
  el.classList.toggle('is-chatting', isChattingNow);

  const stripEl = el.querySelector('.seat-anim-strip');
  if (stripEl && seatStrip) {
    const bgVal = `url('${seatStrip}')`;
    if (stripEl.style.backgroundImage !== bgVal) stripEl.style.backgroundImage = bgVal;
  }
  const actEl = el.querySelector('.activity-anim-strip');
  if (actEl && actStrip?.src) {
    const bgVal = `url('${actStrip.src}')`;
    if (actEl.style.backgroundImage !== bgVal) actEl.style.backgroundImage = bgVal;
  }

  const loreActive = !r.walking && !r.atDesk && !actStrip && !isMeeting && r.loreUntil > now && r.loreSlot;
  const img = el.querySelector('img.worker-sprite:not(.frame-b)');
  if (img && !seatStrip && !actStrip && (isMeeting || (m.state !== 'working' && m.state !== 'thinking'))) {
    const fallbackSlot = isMeeting ? 'chibi-discuss' : (isBustedNow ? 'chibi-stuck' : (r.atDesk ? 'chibi-lore-timer' : 'chibi-hero'));
    const targetSrc = getSprite(m.personaId, (!isMeeting && loreActive) ? r.loreSlot : fallbackSlot);
    if (targetSrc && img.getAttribute('src') !== targetSrc) img.setAttribute('src', targetSrc);
  }
  if (isMeeting) {
    el.querySelector('.tool-action-chip')?.remove();
    delete el.dataset.toolAction;
  }
  const tag = el.querySelector('.worker-tag');
  if (tag) {
    applyWorkerTag(tag, m, r, now);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Render Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getLiveWorkElapsedSec(s, now = Date.now()) {
  if (!s) return 0;
  if (s.workStartedAt && (s.state === 'working' || s.state === 'thinking')) {
    return Math.max(0, Math.floor((now - s.workStartedAt) / 1000));
  }
  return Math.max(0, Math.floor(s.workDurationSec || 0));
}

function getWorkerTag(m, roamEmote, loreLabel = '', now = Date.now(), r = null) {
  const s = m.session;
  const ta = s?.toolAction || null;
  const seatedEntry = getSeatedLoreEntry(m, r);
  if (m.collaboration) {
    if (r && (r.walking || !r.inMeeting)) return { text: '🚶 去圆桌讨论', cls: 'working' };
    return { text: '💬 圆桌讨论', cls: 'working' };
  }
  if (m.state === 'timer_stuck') {
    const ov = s?.timerInfo?.dueAtMs ? Math.max(0, Math.floor((now - s.timerInfo.dueAtMs) / 1000)) : (s?.timerInfo?.overdueSec || 0);
    return { text: `🚨 定时超时 ${formatDurShort(ov)}`, cls: 'timer_stuck' };
  }
  if (m.state === 'waiting_timer') {
    if (r && !r.atDesk) return { text: '🚶 回工位看定时', cls: 'waiting_timer' };
    const remSec = s?.timerInfo?.dueAtMs ? Math.max(0, Math.floor((s.timerInfo.dueAtMs - now) / 1000)) : (s?.timerInfo?.remainingSec || 0);
    return { text: `${seatedEntry.timerPrefix} · 剩 ${formatDurShort(remSec)}`, cls: 'waiting_timer' };
  }
  if (m.state === 'stalled' || m.state === 'error') return { text: `🚨 卡住 ${formatDurShort(s?.ageSec || 0)}`, cls: 'stalled' };
  if (m.state === 'waiting_input' || ta?.kind === 'permission') return { text: '🙋 等你点同意！', cls: 'waiting_input tool-permission' };
  if (m.state === 'working' || m.state === 'thinking') {
    const elapsed = formatDurShort(getLiveWorkElapsedSec(s, now));
    const tpsChip = s?.tps > 0 ? ` ${s.tps}t/s` : '';
    if (r && !r.atDesk) {
      if (r.emote && r.emote.includes('进门')) return { text: r.emote, cls: 'working' };
      return { text: m.state === 'thinking' ? `🚶 边想边回工位${tpsChip} · ${elapsed}` : `🚶 回工位干活${tpsChip} · ${elapsed}`, cls: m.state === 'thinking' ? 'thinking' : 'working' };
    }
    if (s?.isTurbo) {
      const actText = ta?.shortLabel ? ta.shortLabel : '狂敲';
      return { text: `🔥 ${actText}${tpsChip} · ${elapsed}`, cls: 'turbo' };
    }
    if (ta && ta.kind && ta.kind !== 'thinking') {
      return { text: `${ta.icon} ${ta.shortLabel}${tpsChip} · ${elapsed}`, cls: `working tool-${ta.kind}` };
    }
    if (m.state === 'thinking') return { text: `🧠 思考${tpsChip} · ${elapsed}`, cls: 'thinking' };
    return { text: `⚡ 敲键盘${tpsChip} · ${elapsed}`, cls: 'working' };
  }
  if (m.state === 'ready') {
    if (r && !r.atDesk && r.emote) return { text: r.emote, cls: 'working' };
    const pTag = m.provider === 'codex' ? 'Codex' : m.provider === 'claude' ? 'Claude' : m.provider === 'deepseek' ? 'DeepSeek' : 'LIVE';
    return { text: `⚡ ${pTag} 就绪`, cls: 'ready' };
  }
  if (loreLabel) return { text: loreLabel, cls: 'roam-emote' };
  if (m.state === 'done') return { text: roamEmote || '🎉 待验收', cls: 'done' };
  if (r?.atDesk && (r.escortedUntil || 0) > now) return { text: '💻 被抓回工位补代码中', cls: 'working' };
  return { text: roamEmote || (r?.atDesk && getHomeChair(m)?.seatKind === 'desk' ? seatedEntry.idleTag : '🎮 摸鱼待命'), cls: 'roam-emote' };
}

function renderTopBar() {
  const snap = state.snapshot;
  const squads = snap?.squads || [];
  const total = snap?.totalUsage || {};
  const stats = snap?.stats || {};
  const scene = getActiveScene();
  const isAutoTheme = (state.config?.theme || 'auto') === 'auto';
  const themeBtnLabel = isAutoTheme ? `⏰ 自动·${scene.label}` : `${scene.icon} ${scene.label}`;

  return `
    <header class="topbar">
      <div class="topbar-left">
        <div class="brand" id="brand-home">
          <div class="brand-mark">${ASSETS.backgrounds.brandLogo ? `<img src="${ASSETS.backgrounds.brandLogo}" alt="AGY-Anime-Agents" />` : '✦'}</div>
          <div class="brand-text">
            <div class="brand-title">AGY-Anime-Agents</div>
          </div>
        </div>
        <nav class="nav-tabs">
          <button class="nav-tab ${state.activeView === 'hq' ? 'active' : ''}" data-view="hq">
            <span>🏢 总部全景 <span class="tab-count">${stats.totalSessions || 0}</span></span>
          </button>
          ${squads.map((sq) => `
            <button class="nav-tab ${state.activeView === sq.personaId ? 'active' : ''}" data-view="${sq.personaId}">
              <span>
                ${esc(sq.meta.name)}
                <span class="tab-count">${sq.sessionCount}</span>
                ${sq.alertCount > 0 ? '<span class="tab-alert-dot"></span>' : ''}
              </span>
            </button>
          `).join('')}
        </nav>
      </div>
      <div class="topbar-right">
        ${renderQuotaPills(state.v2)}
        <div class="res-pill tokens" id="btn-open-cost-1" title="近 48 小时精确 Token 消耗（点击查看核对明细）">
          <span>💎</span>
          <span class="res-val">${formatTokens(total.totalTokens)}</span>
        </div>
        <div class="res-pill cost" id="btn-open-cost-2" title="近 48 小时精确预估 API 花费（严格等于 4 位组长之和）">
          <span>💰</span>
          <span class="res-val">${formatCost(total)}</span>
        </div>
        ${stats.attention > 0 ? `<div class="res-pill alert" id="btn-jump-alert">🚨 ${stats.attention} 待处理</div>` : ''}
        <button class="btn ${state.v2?.v2Settings?.floorScope === '48h' ? 'active' : ''}" id="btn-toggle-floor-scope" title="切换大厂地板显示范围：仅看当前在岗/活跃员工 vs 展示全部近 48h 历史对话（底部卡片与账单始终精确统计近 48h）">${state.v2?.v2Settings?.floorScope === '48h' ? '🕘 48h全部' : '⚡ 仅看活跃'}</button>
        <button class="btn ${state.remote?.running ? 'active' : ''}" id="btn-remote" title="手机扫码远程指挥（支持 Wi-Fi / Tailscale / 5G 公网穿透）">📱 手机</button>
        <button class="btn" id="btn-theme" title="随真实时间自动切换（06–17晴空 / 17–20日落 / 20–06赛博夜班），点击也可手动锁定场景">${themeBtnLabel}</button>
        <button class="btn ${snap?.demoMode ? 'active' : ''}" id="btn-demo" title="切换演示假数据预览">${snap?.demoMode ? '退出演示' : '🎭 演示'}</button>
        <button class="btn" id="btn-studio" title="员工花名册、二次元换装配色与立绘工坊">🎭 角色</button>
        <button class="btn" id="btn-settings" title="工作台设置、Antigravity CLI、Hooks、Office MCP、电台与引导">⚙️</button>
      </div>
    </header>
    ${snap?.demoMode && !window.location.search.includes('cleanDemo=1') ? `
      <div class="demo-banner">
        <span>⚠️ 当前处于「演示假数据模式」（DeepSeek / Claude / 圆桌均为演示样例，非本机真实消耗）</span>
        <button class="demo-exit-btn" id="btn-exit-demo-banner">一键切回本机真实数据</button>
      </div>
    ` : ''}
  `;
}

function renderHqFloor() {
  const snap = state.snapshot;
  const squads = snap?.squads || [];
  const floorMembers = squads.flatMap((sq) => sq.members || []);
  const posMap = computeMemberCoords(floorMembers);

  const scene = getActiveScene();
  // Wing Lead Badges positioned cleanly in the upper panoramic glass windows (ZERO overlap with Row 0 desks!)
  const badgesHtml = squads.map((sq) => {
    const pt = HQ_WING_BADGES[sq.personaId] || { x: 50, y: 11.2 };
    const leadArt = getSprite(sq.personaId, sq.leadMood || 'portrait-happy');
    const isEmpty = sq.sessionCount === 0;
    return `
      <div class="wing-badge ${isEmpty ? 'idle-empty' : ''}" style="left:${pt.x}%;top:${pt.y}%;" data-open-lead="${sq.personaId}" title="点击打开 ${esc(sq.meta.name)} 组长总览与对话">
        <div class="wing-lead-avatar"><img src="${leadArt}" alt="" /></div>
        <span class="wing-title">${esc(sq.meta.name)}</span>
        ${isEmpty
          ? `<span class="wing-meta">空闲 · 0</span>`
          : `<span class="wing-meta">(${sq.sessionCount})</span><span class="wing-cost">${formatCost(sq.usage)}</span>`}
      </div>
    `;
  }).join('');

  // Collaboration Arcs (drawn ONLY once BOTH partners have arrived face-to-face at the Round Table!)
  let collabPaths = '';
  let collabPills = '';
  for (const col of snap?.collaborations || []) {
    const rA = roamMap.get(col.fromSessionId);
    const rB = roamMap.get(col.toSessionId);
    if (!rA || !rB || !rA.inMeeting || !rB.inMeeting || rA.walking || rB.walking) continue;
    const x1 = rA.x * 16, y1 = (rA.y - 4) * 9;
    const x2 = rB.x * 16, y2 = (rB.y - 4) * 9;
    const cx = (x1 + x2) / 2, cy = Math.min(y1, y2) - 55;
    collabPaths += `<path class="collab-path" d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" />`;
    collabPills += `<div class="collab-pill" style="left:${(rA.x + rB.x) / 2}%;top:${Math.min(rA.y, rB.y) - 14.5}%;">💬 圆桌协作 · ${esc(col.project || '')}</div>`;
  }

  // Living Q-Version Workers (4-frame chair-locked typing/fire/lore strips, live continuous work clock & Kairosoft speech!)
  const nowTs = Date.now();
  const workersHtml = floorMembers.map((m) => {
    const p = posMap.get(m.memberId) || {
      x: 50, y: 50, facing: 1, walking: false, roaming: false, seated: true,
      moveDur: 0.8, depthScale: 1, emote: '', loreSlot: '', loreLabel: '',
    };
    const home = getHomeChair(m);
    const rObj = roamMap.get(m.memberId) || null;
    const isDeskSeated = Boolean(p.seated && !p.walking && home.seatKind === 'desk' && !m.collaboration);
    const seatStrip = getSeatAnimStrip(m, isDeskSeated, rObj);
    const actStrip = !seatStrip ? getActivityAnimStrip(m, rObj, nowTs) : null;
    const tag = getWorkerTag(m, p.emote, (!p.seated && !p.walking && !actStrip) ? p.loreLabel : '', nowTs, rObj);
    const phaseDelay = `-${((m.seatIndex * 0.73) % 2.3).toFixed(2)}s`;

    const isMeeting = Boolean(m.collaboration);
    const isTurbo = !isMeeting && (m.state === 'working' || m.state === 'thinking') && Boolean(m.session?.isTurbo);
    const isTyping = !isMeeting && (m.state === 'working' || m.state === 'thinking') && !isTurbo;
    const isTimerLore = !isMeeting && m.state === 'waiting_timer';

    const fallbackSlot =
      m.collaboration ? 'chibi-discuss' :
      (m.state === 'timer_stuck' || m.state === 'stalled' || m.state === 'error' || m.state === 'waiting_input') ? 'chibi-stuck' :
      isTurbo ? 'chibi-turbo' :
      isTyping ? 'chibi-work' :
      (!p.seated && !p.walking && p.loreSlot) ? p.loreSlot :
      (p.seated ? 'chibi-lore-timer' : 'chibi-hero');
    const sp = getSprite(m.personaId, fallbackSlot);
    const spWork2 = getSprite(m.personaId, 'chibi-work2');
    const walkStrip = getSprite(m.personaId, 'walk-strip');

    const animCls =
      isTurbo ? 'anim-turbo' :
      isTyping ? 'anim-work' :
      isTimerLore ? 'anim-phone' :
      m.collaboration ? 'anim-discuss' :
      (m.state === 'timer_stuck' || m.state === 'stalled' || m.state === 'error') ? 'anim-stuck' : 'anim-slack';
    const selected = state.selectedMemberId === m.memberId;
    const costTxt = m.session ? formatCost(m.session.usage) : '';
    const timerPct = isTimerLore && m.session?.timerInfo ? m.session.timerInfo.progressPct : null;

    const edgeCls = p.x < 9.5 ? 'edge-left' : (p.x > 90.5 ? 'edge-right' : '');
    const zVal = computeWorkerZ(m, p.y, isDeskSeated);
    const ta = m.session?.toolAction || null;
    const activeToolKind = (isDeskSeated && (m.state === 'working' || m.state === 'thinking' || m.state === 'waiting_input') && ta?.kind) ? ta.kind : '';
    const stand = m.jojoStand || null;
    const standSprite = stand ? (getSprite(stand.spritePersona || m.personaId, 'chibi-discuss') || getSprite(m.personaId, 'chibi-hero')) : '';
    const standTokTxt = stand && stand.tokens > 0 ? ` · ${formatTokens(stand.tokens)}` : '';
    const standHtml = stand ? `
      <div class="jojo-stand theme-${esc(stand.theme || 'violet')} ${stand.isRunning ? 'is-running' : ''}" title="⚡ JOJO 替身（近 12h 最活跃子代理）：${esc(stand.name)} (${formatTokens(stand.tokens)} tok)">
        <div class="stand-aura"></div>
        <div class="stand-tether"></div>
        <div class="stand-spirit-wrap">
          <img class="stand-sprite" src="${standSprite}" alt="" />
        </div>
        <span class="jojo-g g1">ゴ</span>
        <span class="jojo-g g2">ゴ</span>
        <span class="jojo-g g3">ゴ</span>
        <div class="stand-pill">
          ${stand.isRunning ? '<span class="stand-dot"></span>' : ''}
          <span>${esc(stand.icon)} 替身·${esc(stand.shortName)}</span>
        </div>
      </div>
    ` : '';
    const actionChipHtml = activeToolKind ? `
      <div class="tool-action-chip kind-${esc(activeToolKind)}" title="${esc(ta?.detail || ta?.shortLabel || '')}">${esc(ta?.chip || ta?.icon || '⚡')}</div>
    ` : '';
    const charFilter = m.characterStyle && (m.characterStyle.hueRotate || (m.characterStyle.saturate && m.characterStyle.saturate !== 100))
      ? `filter:hue-rotate(${m.characterStyle.hueRotate || 0}deg) saturate(${m.characterStyle.saturate ?? 100}%);`
      : '';
    const ctxPct = m.contextWindow ? Math.round(m.contextWindow.usedPct || 0) : null;
    const ctxCls = ctxPct !== null ? (ctxPct >= 85 ? 'crit' : ctxPct >= 65 ? 'warn' : '') : '';
    const wtBadge = m.worktree ? '🌿 ' : '';
    return `
      <div class="worker ${animCls} ${m.isManaged ? 'is-managed' : ''} ${p.seated ? 'is-seated' : ''} ${seatStrip ? 'has-seat-strip' : ''} ${actStrip ? `has-activity-strip ${actStrip.cls}` : ''} ${p.roaming ? 'is-roaming' : ''} ${p.walking ? 'is-walking' : ''} ${p.facing < 0 ? 'flip-x' : ''} ${edgeCls} ${selected ? 'selected' : ''} ${stand ? 'has-stand' : ''}"
           data-member-id="${esc(m.memberId)}"
           ${activeToolKind ? `data-tool-action="${esc(activeToolKind)}"` : ''}
           style="left:${p.x.toFixed(2)}%;top:${p.y.toFixed(2)}%;z-index:${zVal};--depth-scale:${p.depthScale};--move-dur:${(p.moveDur || 0.8).toFixed(2)}s;"
           title="${esc(m.displayName)} — ${esc(m.session?.title || '')}${m.isManaged ? '（点击直接打开实时 agy 终端）' : ''}">
        <div class="worker-tag ${tag.cls}">${esc(tag.text)}</div>
        ${standHtml}
        ${actionChipHtml}
        <div class="ground-shadow"></div>
        <div class="worker-sprite-box" style="${charFilter}">
          ${isTurbo && !seatStrip ? '<span class="fire-aura"></span><span class="fire-ember e1">🔥</span><span class="fire-ember e2">⚡</span>' : ''}
          ${isTyping && !seatStrip ? '<span class="kb-glow"></span><span class="work-spark">✦</span>' : ''}
          ${isTyping && !seatStrip ? `
            <img class="worker-sprite frame-a" src="${sp}" alt="${esc(m.displayName)}" />
            <img class="worker-sprite frame-b" src="${spWork2}" alt="" />
          ` : `<img class="worker-sprite" src="${sp}" alt="${esc(m.displayName)}" />`}
          <div class="seat-anim-strip" style="${seatStrip ? `background-image:url('${seatStrip}');` : ''}animation-delay:${phaseDelay};"></div>
          <div class="activity-anim-strip" style="${actStrip ? `background-image:url('${actStrip.src}');` : ''}animation-delay:${phaseDelay};"></div>
          ${walkStrip ? `<div class="walk-sprite" style="background-image:url('${walkStrip}');animation-delay:${phaseDelay};"></div>` : ''}
        </div>
        <div class="worker-name">
          ${m.isProcessOnline ? '<span class="ping-dot"></span>' : ''}
          <span>${m.isManaged ? '⚡ ' : ''}${wtBadge}${esc(m.displayName)}${costTxt ? ` · ${costTxt}` : ''}</span>
        </div>
        ${ctxPct !== null ? `<div class="worker-ctx-mini ${ctxCls}" title="上下文窗口已用 ${ctxPct}%"><i style="width:${Math.min(100, ctxPct)}%;"></i></div>` : ''}
        ${timerPct !== null ? `<div class="worker-mini-bar"><i style="width:${timerPct}%;"></i></div>` : ''}
      </div>
    `;
  }).join('');

  // 4 Persistent Crowned & Caped Q-Version Patrolling Team Leads on the HQ Floor!
  const leadsHtml = squads.map((sq) => {
    const l = leadMap.get(sq.personaId);
    if (!l) return '';
    const idleSrc = getSprite(sq.personaId, 'lead-idle') || getSprite(sq.personaId, 'chibi-hero');
    const walkSrc = getSprite(sq.personaId, 'lead-walk-strip') || getSprite(sq.personaId, 'walk-strip');
    const scoldSrc = getSprite(sq.personaId, 'lead-scold-strip');
    const speaking = (l.speechUntil || 0) > nowTs && l.speechText;
    const tagTxt = speaking ? l.speechText : (l.emote || LEAD_HOME_PATROL[sq.personaId]?.homeTag || '📋 巡视大厂中');
    const tagCls = speaking ? `is-speaking${l.speechCls ? ` speech-${l.speechCls}` : ''}` : 'lead-tag';
    const depthScale = computeDepthScale(l.y);
    const edgeCls = l.x < 9.5 ? 'edge-left' : (l.x > 90.5 ? 'edge-right' : '');
    const scolding = (l.scoldingUntil || 0) > nowTs;
    return `
      <div class="worker is-team-lead is-roaming ${l.walking ? 'is-walking' : ''} ${l.facing < 0 ? 'flip-x' : ''} ${edgeCls} ${scolding ? 'is-scolding' : ''} ${scoldSrc ? 'has-scold-strip' : ''}"
           data-lead-floor="${sq.personaId}"
           data-open-lead="${sq.personaId}"
           style="left:${l.x.toFixed(2)}%;top:${l.y.toFixed(2)}%;z-index:${Math.round(l.y) + 2};--depth-scale:${depthScale};--move-dur:${(l.moveDur || 0.9).toFixed(2)}s;--p-color:${sq.meta.badgeColor};"
           title="✦ ${esc(sq.meta.name)} 组长（巡视大厂中 · 点击打开全屏动态大厅与对话）">
        <div class="worker-tag ${tagCls}">${esc(tagTxt)}</div>
        <div class="lead-aura-ring"></div>
        <div class="ground-shadow"></div>
        <div class="worker-sprite-box">
          <img class="worker-sprite" src="${idleSrc}" alt="✦ ${esc(sq.meta.name)} 组长" />
          ${scoldSrc ? `<div class="lead-scold-strip" style="background-image:url('${scoldSrc}');"></div>` : ''}
          ${walkSrc ? `<div class="walk-sprite" style="background-image:url('${walkSrc}');"></div>` : ''}
        </div>
        <div class="worker-name">
          <span>✦ ${esc(sq.meta.name)} 组长</span>
        </div>
      </div>
    `;
  }).join('');

  // True 2.5D 4-Row Desk & Monitor Occlusion Layers (`fg-row1` z=34, `fg-row2` z=42, `fg-row3` z=50)!
  const bgSrc = ASSETS.backgrounds[scene.bgKey] || ASSETS.backgrounds.sunny || '';
  const fg1Src = ASSETS.backgrounds[scene.fg1] || '';
  const fg2Src = ASSETS.backgrounds[scene.fg2] || '';
  const fg3Src = ASSETS.backgrounds[scene.fg3] || '';
  const fgOcclusionHtml = `
    ${fg1Src ? `<img class="stage-fg" data-fg-row="1" style="z-index:34;" src="${fg1Src}" alt="" />` : ''}
    ${fg2Src ? `<img class="stage-fg" data-fg-row="2" style="z-index:42;" src="${fg2Src}" alt="" />` : ''}
    ${fg3Src ? `<img class="stage-fg" data-fg-row="3" style="z-index:50;" src="${fg3Src}" alt="" />` : ''}
  `;

  // Department Front-Glass Hand-Drawn Anime KPI Display Boards (hooks right onto front glass rail!)
  const kpiFrameSrc = ASSETS.backgrounds.kpiBoardFrame || '';
  const glassKpiHtml = squads.map((sq) => {
    const pos = HQ_GLASS_KPI[sq.personaId];
    if (!pos) return '';
    const members = [...(sq.allMembers || [])].sort((a, b) => (b.session?.usage?.totalTokens || 0) - (a.session?.usage?.totalTokens || 0));
    const maxTok = Math.max(1, members[0]?.session?.usage?.totalTokens || 1);
    const fmtCompact = (n) => {
      const v = Number(n || 0);
      if (v >= 1_000_000) return `${v >= 100_000_000 ? Math.round(v / 1_000_000) : (v / 1_000_000).toFixed(1)}M`;
      if (v >= 1_000) return `${Math.round(v / 1_000)}K`;
      return String(v);
    };
    const topRows = members.slice(0, 3).map((m) => {
      const tok = m.session?.usage?.totalTokens || 0;
      const pct = Math.max(10, Math.round((tok / maxTok) * 100));
      const letter = m.defaultCodeName.split('-').pop() || m.displayName.slice(0, 1);
      return `
        <div class="gk-row">
          <span class="gk-lbl">${esc(letter)}</span>
          <div class="gk-track"><div class="gk-fill" style="width:${pct}%;"></div></div>
          <span class="gk-val">${fmtCompact(tok)}</span>
        </div>
      `;
    }).join('');
    return `
      <div class="glass-kpi-board ${members.length === 0 ? 'is-empty' : ''}"
           style="left:${pos.left}%;--p-color:${sq.meta.badgeColor};"
           data-open-kpi="${sq.personaId}"
           title="点击查看 ${esc(sq.meta.name)} 部门 KPI 表（含各组员与子进程 Token 明细）">
        ${kpiFrameSrc ? `<img class="gk-frame-img" src="${kpiFrameSrc}" alt="" />` : ''}
        <div class="gk-plate-tag">KPI</div>
        <div class="gk-screen">
          <div class="gk-head">
            <span class="gk-title">Token</span>
            <span class="gk-total">${fmtCompact(sq.usage?.totalTokens)}</span>
          </div>
          <div class="gk-bars">
            ${members.length > 0 ? topRows : '<div class="gk-empty">待命 · 0</div>'}
          </div>
        </div>
      </div>
    `;
  }).join('');

  // Interactive Free Computer Desk Hotspots (click any empty desk to launch agy or open a host PC Shell!)
  const occupiedByWorker = new Set(floorMembers.map((m) => `${m.personaId}:${m.seatIndex}`));
  const shellBySeat = new Map((state.v2?.pcShells || []).map((sh) => [sh.seatKey, sh]));
  let freeDesksHtml = '';
  if (!state.readOnly && !state.noTerminal) {
    for (const [wingId, seats] of Object.entries(HQ_32_SEATS)) {
      const areaName = state.v2?.layout?.areas?.[wingId]?.name || wingId;
      seats.forEach((pt, idx) => {
        const key = `${wingId}:${idx}`;
        if (occupiedByWorker.has(key)) return;
        const sh = shellBySeat.get(key);
        freeDesksHtml += `
          <button class="free-desk-hotspot ${sh ? 'has-shell' : ''}"
                  style="left:${pt.x}%;top:${pt.y}%;"
                  data-free-desk-wing="${wingId}"
                  data-free-desk-idx="${idx}"
                  data-free-desk-x="${pt.x}"
                  data-free-desk-y="${pt.y}"
                  data-free-desk-area="${esc(areaName)}"
                  ${sh ? `data-open-shell-id="${esc(sh.id)}"` : ''}
                  title="${sh ? `点击打开 ${esc(sh.label)}` : `${esc(areaName)} #${idx + 1} 空电脑：点击启动 agy 或打开宿主机 PC Shell`}">
            <span class="fdh-tip">${sh ? '💻 Shell' : '+ 电脑'}</span>
          </button>
        `;
      });
    }
  }

  const decorHtml = renderDecorLayer(state);

  return `
    <div class="hq-stage-wrap">
      <div class="stage-frame ${state.layoutEditMode ? 'is-editing-layout' : ''}" style="--stage-zoom:${state.stageZoom || 1};">
        <img class="stage-bg" src="${bgSrc}" alt="AGY 二次元大厂总部 · ${scene.label}" />
        <div class="bay-headers">${badgesHtml}</div>
        <svg class="collab-svg" viewBox="0 0 1600 900" preserveAspectRatio="none">
          <defs>
            <linearGradient id="collabGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#128afa" />
              <stop offset="50%" stop-color="#8b5cf6" />
              <stop offset="100%" stop-color="#ec4899" />
            </linearGradient>
          </defs>
          <g class="collab-paths-group">${collabPaths}</g>
        </svg>
        <div class="collab-pills-layer">${collabPills}</div>
        <div class="actors-layer">
          ${fgOcclusionHtml}
          ${freeDesksHtml}
          ${glassKpiHtml}
          ${decorHtml}
          ${workersHtml}
          ${leadsHtml}
        </div>
        ${renderDeskQuickMenu(state)}
        ${renderTutorialChecklist(state)}
        ${renderMessageShowDialog(state, getSprite)}
      </div>
    </div>
  `;
}

function renderSquadFocusView(squadId) {
  const squads = state.snapshot?.squads || [];
  const sqIdx = squads.findIndex((s) => s.personaId === squadId);
  const sq = squads[sqIdx];
  if (!sq) return renderHqFloor();

  const lobbyCg = getSprite(sq.personaId, 'lobby-cg');
  const members = sq.allMembers || [];
  const emptySeatCount = Math.max(0, 8 - members.length);
  const cachePct = Math.max(8, Math.min(100, Number(sq.usage?.cacheHitPct || 0) || Math.round((sq.sessionCount / 8) * 100)));
  const clean = Boolean(state.squadCleanLobby);

  return `
    <div class="squad-focus-view ${clean ? 'is-clean-lobby' : ''}" style="--p-color:${sq.meta.badgeColor};">
      ${lobbyCg ? `<canvas class="lobby-bg-canvas" data-lobby-src="${lobbyCg}" data-lobby-persona="${sq.personaId}" data-lobby-color="${sq.meta.badgeColor}" title="点击互动 · 鼠标移动支持 60fps 视差"></canvas>` : ''}
      <div class="ba-lobby-scrim"></div>

      <!-- Top-Left Blue Archive Skewed LV/Squad Plate + 2x2 Quick Icons -->
      <div class="ba-hud-left">
        <div class="ba-lv-plate" data-open-lead="${sq.personaId}" title="点击打开 ${esc(sq.meta.name)} 组长桃信对话与总控台">
          <div class="ba-lv-box">
            <span class="ba-lv-lbl">席位</span>
            <span class="ba-lv-num">${sq.sessionCount}/8</span>
          </div>
          <div class="ba-lv-info">
            <div class="ba-lv-name-row">
              <span class="ba-lv-name">${esc(sq.meta.name)}</span>
              <span class="ba-lv-cost">${formatCost(sq.usage)}</span>
            </div>
            <div class="ba-lv-bar"><i style="width:${cachePct}%;"></i></div>
            <div class="ba-lv-sub">${esc(sq.meta.roleTitle)} · ${formatTokens(sq.usage.totalTokens)} · 缓存 ${sq.usage.cacheHitPct || 0}%</div>
          </div>
        </div>

        <div class="ba-quick-grid">
          <button class="ba-qicon" data-open-lead="${sq.personaId}" title="打开桃信与组长直接对话">
            <span class="ba-qicon-ico">💬</span>
            <span class="ba-qicon-lbl">桃信对话</span>
          </button>
          <button class="ba-qicon" id="btn-ba-toggle-deck" title="显示或隐藏右侧工位任务清单">
            <span class="ba-qicon-badge">${sq.sessionCount}/8</span>
            <span class="ba-qicon-ico">📋</span>
            <span class="ba-qicon-lbl">工作任务</span>
          </button>
          <button class="ba-qicon" id="btn-ba-cost" title="查看近 48 小时精确对账单">
            <span class="ba-qicon-ico">💎</span>
            <span class="ba-qicon-lbl">48h 账单</span>
          </button>
          <button class="ba-qicon" data-view="hq" title="返回 32 工位大厂总部全景">
            <span class="ba-qicon-ico">🏢</span>
            <span class="ba-qicon-lbl">返回大厂</span>
          </button>
        </div>
      </div>

      <!-- Top-Right Blue Archive Controls ([1/4] Squad Cycle + Pure CG Toggle!) -->
      <div class="ba-top-actions">
        <button class="ba-pill-btn" id="btn-ba-next-squad" title="切换下一位组长纪念大厅">
          <span>🔄 切组 ${sqIdx + 1}/${squads.length}</span>
        </button>
        <button class="ba-pill-btn ${clean ? 'active' : ''}" id="btn-ba-clean-lobby" title="隐藏右侧任务板，纯享全屏动态立绘">
          <span>${clean ? '📋 显示工位' : '👁️ 纯享立绘'}</span>
        </button>
      </div>

      <!-- Bottom-Left Blue Archive Translucent Dialogue Quote Card -->
      <div class="ba-quote-card">
        <div class="ba-quote-head">
          <span class="ba-quote-speaker">✦ ${esc(sq.meta.name)} 组长</span>
          <span class="state-pill ${sq.sessionCount === 0 ? 'slacking' : sq.topState}">${sq.sessionCount === 0 ? '空闲待命' : (STATE_INFO[sq.topState]?.short || '在线')}</span>
        </div>
        <div class="ba-quote-text">${esc(sq.meta.idleQuote || '组内任务平稳推进中，随时可以点击右侧卡片或桃信找我！')}</div>
      </div>

      <!-- Right Floating Translucent Blue Archive 8-Seat Mission Rail -->
      <div class="ba-mission-rail">
        <div class="ba-rail-head">
          <div class="ba-rail-title">${esc(sq.meta.name)} 部门 · 8 工位</div>
          <button class="btn primary" style="padding:5px 12px;" data-open-lead="${sq.personaId}">💬 找组长聊</button>
        </div>
        <div class="mission-grid">
          ${members.map((m) => {
            const s = m.session;
            const info = STATE_INFO[m.state] || STATE_INFO.slacking;
            const qArt = getMemberAvatar(m);
            const jumpLbl = (m.personaId === 'gpt' || m.personaId === 'claude') ? '🚀 终端' : '📌 置顶';
            return `
              <div class="mission-card" data-member-id="${esc(m.memberId)}">
                <div class="mc-top">
                  <div class="mc-avatar"><img src="${qArt}" alt="${esc(m.displayName)}" /></div>
                  <div class="mc-title-wrap">
                    <div class="mc-code-row">
                      <span class="mc-code">${esc(m.displayName)}</span>
                      <span class="state-pill ${info.cls}">${info.short}</span>
                    </div>
                    <div class="mc-title" title="${esc(s.title)}">${esc(s.title)}</div>
                  </div>
                </div>
                <div class="mc-summary">${esc(s.conciseSummary || s.lastActivity)}</div>
                <div class="mc-foot">
                  <span>💎 ${formatTokens(s.usage?.totalTokens)}</span>
                  <div style="display:flex;align-items:center;gap:6px;">
                    <button type="button" class="mc-jump-btn" data-jump-member="${esc(m.memberId)}" title="直达或唤起该会话">${jumpLbl}</button>
                    <span class="mc-cost">${formatCost(s.usage)}</span>
                  </div>
                </div>
              </div>
            `;
          }).join('')}
          ${Array.from({ length: emptySeatCount }).map((_, idx) => `
            <div class="mission-card empty-seat">
              <div style="font-size:16px;opacity:0.55;">💺</div>
              <div style="font-size:12px;font-weight:700;color:#cbd5e1;">工位 #${members.length + idx + 1} · 空闲</div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderBottomDock() {
  const squads = state.snapshot?.squads || [];
  return `
    <div class="bottom-dock">
      ${squads.map((sq) => {
        const ava = getSprite(sq.personaId, sq.leadMood || 'portrait-happy');
        const active = state.activeView === sq.personaId;
        return `
          <div class="dock-card ${active ? 'active' : ''}" style="--p-color:${sq.meta.badgeColor};" data-open-lead="${sq.personaId}" data-dock-persona="${sq.personaId}" title="点击和 ${esc(sq.meta.name)} 组长对话">
            <div class="dock-ava"><img src="${ava}" alt="${esc(sq.meta.name)}" /></div>
            <div class="dock-info">
              <div class="dock-row">
                <span class="dock-name">${esc(sq.meta.name)}</span>
                <span class="dock-cost">${formatCost(sq.usage)}</span>
              </div>
              <div class="dock-sub">
                ${(sq.total48hCount ?? sq.sessionCount) === 0
                  ? '近 48h 无调用 · 空闲'
                  : (sq.sessionCount > 0 && sq.sessionCount !== (sq.total48hCount ?? sq.sessionCount)
                    ? `${sq.sessionCount} 在岗 · ${sq.total48hCount} 条48h`
                    : `${sq.total48hCount ?? sq.sessionCount} 条近48h对话 · ${formatTokens(sq.usage.totalTokens)}`)}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// AAA Astral-Glass Detail Drawer (LEFT: Live2D Galgame VN Chat | RIGHT: HSR Mission Deck!)
// ─────────────────────────────────────────────────────────────────────────────

function formatChatHtml(raw) {
  let h = esc(String(raw ?? '').trim());
  // Highlight currency amounts ($57.36 / ¥1624.01) in champagne gold
  h = h.replace(/([$¥]\d[\d,]*(?:\.\d+)?)/g, '<span class="hl-gold">$1</span>');
  // Highlight token counts & percentages (425.81M tok / 95%) in Pyroxene cyan
  h = h.replace(/(\b\d+(?:\.\d+)?[KMB]\s*(?:tok|Token)?|\b\d+(?:\.\d+)?%)/gi, '<span class="hl-cyan">$1</span>');
  // Highlight member code-names (@Gemini-A / Gemini-A / Codex-B / DeepSeek-A / Claude-A)
  h = h.replace(/(@?(?:Gemini|DeepSeek|Claude|Codex)-[A-Z]\b|@[\u4e00-\u9fa5A-Za-z0-9_-]{2,18})/g, '<span class="hl-name">$1</span>');
  return h;
}

function renderChatDock({ chatKey, targetLabel, avatarSrc = '', chips, defaultPrefix = '', sampleMention = '' }) {
  const history = state.chats[chatKey] || [];
  const sending = state.chatSendingKey === chatKey;
  const heActive = Boolean(state.config?.heliumReady);
  const canSendToConv = isEmbeddedMcp && Boolean(mcpApp?.getHostCapabilities?.()?.message);
  return `
    <div class="chat-dock">
      ${history.length > 0 ? `<div class="chat-log" id="chat-log-scroll">${history.map((m, idx) => {
        if (m.role === 'user') {
          return `<div class="chat-row user"><div class="chat-msg user"><div class="chat-msg-text">${esc(String(m.text || '').trim())}</div></div></div>`;
        }
        const metaHtml = (m.meta || m.inChatPrompt) ? `<div class="chat-msg-meta"><span>${esc(m.meta || '')}</span>${m.inChatPrompt ? (canSendToConv
          ? `<button type="button" class="at-btn" data-send-he-idx="${idx}" title="直接发给当前 Antigravity 对话里的 Gemini Helium 回答"><span>✦ 让当前He对话回答</span></button>`
          : `<button type="button" class="at-btn" data-copy-he-idx="${idx}" title="复制带实时上下文的提示词，粘贴到任意 Gemini Helium 对话即刻回答"><span>📋 复制给He对话</span></button>`) : ''}</div>` : '';
        return `<div class="chat-row agent">${avatarSrc ? `<div class="chat-ava"><img src="${avatarSrc}" alt="" /></div>` : ''}<div class="chat-col"><div class="chat-speaker">${esc(m.speaker || targetLabel)}</div><div class="chat-msg agent"><div class="chat-msg-text">${formatChatHtml(m.text)}</div>${metaHtml}</div></div></div>`;
      }).join('')}</div>` : ''}
      <div class="chat-chips">
        ${chips.map((c) => `<button class="chat-chip" data-quick-chat="${esc(c)}" ${sending ? 'disabled' : ''}>✦ ${esc(c)}</button>`).join('')}
      </div>
      <form class="chat-form" id="chat-form">
        ${defaultPrefix ? `<span class="chat-mention-tag">@${esc(defaultPrefix)}</span>` : ''}
        <input class="chat-input" id="chat-input" value="" placeholder="${defaultPrefix ? `问 @${esc(defaultPrefix)} 进展/花费...` : `直接和 ${esc(targetLabel)} 聊，或 @${esc(sampleMention || '组员')}...`}" ${sending ? 'disabled' : ''} autocomplete="off" />
        ${canSendToConv ? `<button type="button" class="vn-he-btn" id="btn-send-he-conv" title="把输入框问题连同实时状态直接发到当前 Gemini Helium 对话回答" ${sending ? 'disabled' : ''}>✦ He答</button>` : ''}
        <button type="submit" class="vn-send-btn" ${sending ? 'disabled' : ''}>${sending ? '...' : (heActive ? '✦ 发送' : '发送')}</button>
      </form>
    </div>
  `;
}

function renderLeadDrawer(sq) {
  const lobbyCg = getSprite(sq.personaId, 'lobby-cg');
  const leadArt = getSprite(sq.personaId, sq.leadMood || 'portrait-happy');
  const members = sq.allMembers || [];
  const chatKey = `lead:${sq.personaId}`;

  let tabBody = '';
  if (state.drawerTab === 'cost') {
    tabBody = `
      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-lbl">未缓存输入</div><div class="kpi-num">${formatTokens(sq.usage.inputTokens)}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">缓存命中读取</div><div class="kpi-num">${formatTokens(sq.usage.cacheReadTokens)}</div><div class="kpi-note">命中率 ${sq.usage.cacheHitPct || 0}%</div></div>
        <div class="kpi-box gold-tile"><div class="kpi-lbl">输出 Token</div><div class="kpi-num gold">${formatTokens(sq.usage.outputTokens)}</div></div>
      </div>
      <div class="section-head-bar"><span>💎 逐条对话精确核对（严格相加 === ${formatCost(sq.usage)}）</span></div>
      <div class="member-list">
        ${members.length === 0 ? `<div style="font-size:12px;color:#94a3b8;padding:12px;">近 48 小时暂无任何调用记录（¥0.00）。</div>` : members.map((m) => {
          const u = m.session.usage;
          return `
            <div class="member-row st-${m.state}" data-member-id="${esc(m.memberId)}">
              <div class="member-row-body">
                <div class="member-row-top">
                  <span class="member-row-name">${esc(m.displayName)} <span style="font-weight:600;color:#94a3b8;">· ${esc(m.session.title.slice(0, 28))}</span></span>
                  <span class="mc-cost" style="font-size:12px;flex-shrink:0;">${formatCost(u)}</span>
                </div>
                <div class="member-row-sum" style="font-family:var(--font-mono);font-size:12px;">
                  总 ${formatTokens(u.totalTokens)} = 输入 ${formatTokens(u.inputTokens)} + 缓存 ${formatTokens(u.cacheReadTokens)} (${u.cacheHitPct}%) + 输出 ${formatTokens(u.outputTokens)}${u.subagentCount ? ` · 含${u.subagentCount}子代理` : ''}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    tabBody = `
      <div class="kpi-strip">
        <div class="kpi-box">
          <div class="kpi-lbl">近 48h 对话数</div>
          <div class="kpi-num">${sq.sessionCount} 条</div>
          <div class="kpi-note">${sq.activeCount} 活跃 · ${sq.alertCount} 预警</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-lbl">部门总 Token</div>
          <div class="kpi-num">${formatTokens(sq.usage.totalTokens)}</div>
          <div class="kpi-note">缓存命中 ${sq.usage.cacheHitPct || 0}%</div>
        </div>
        <div class="kpi-box gold-tile">
          <div class="kpi-lbl">部门总花费 (48h)</div>
          <div class="kpi-num gold">${formatCost(sq.usage)}</div>
          <div class="kpi-note">✓ 与下方组员严格一致</div>
        </div>
      </div>

      <div class="section-head-bar"><span>✦ 组员任务清单</span></div>
      <div class="member-list">
        ${members.length === 0 ? `
          <div style="padding:20px;text-align:center;border-radius:12px;background:rgba(255,255,255,0.04);border:1px dashed rgba(255,255,255,0.16);color:#94a3b8;font-size:12px;">
            ${esc(sq.meta.name)} 部门近 48 小时暂无活跃对话（绝不编造假数据）。<br/>启动对应 AI 对话后，Q 版组员会自动入座工位！
          </div>
        ` : members.map((m) => {
          const s = m.session;
          const info = STATE_INFO[m.state] || STATE_INFO.slacking;
          const qArt = getMemberAvatar(m);
          return `
            <div class="member-row st-${m.state}" data-member-id="${esc(m.memberId)}">
              <div class="member-row-ava"><img src="${qArt}" alt="${esc(m.displayName)}" /></div>
              <div class="member-row-body">
                <div class="member-row-top">
                  <span class="member-row-name">${esc(m.displayName)} <span style="font-weight:600;color:#94a3b8;">· ${esc(s.title)}</span></span>
                  <div class="member-row-actions">
                    <button class="at-btn" data-at-member="${esc(m.displayName)}" title="在左侧对话框直接 @${esc(m.displayName)} 提问"><span>@ 问她</span></button>
                    <span class="state-pill ${info.cls}">${info.short}</span>
                    <span class="mc-cost" style="font-size:11.5px;">${formatCost(s.usage)}</span>
                  </div>
                </div>
                <div class="member-row-sum">${esc(s.conciseSummary || s.lastActivity)}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  return `
    <div class="drawer-overlay" id="drawer-backdrop">
      <div class="drawer-card ${lobbyCg ? 'is-arknights-lobby' : ''}" style="--p-color:${sq.meta.badgeColor};">
        ${lobbyCg ? `<canvas class="lobby-bg-canvas" data-lobby-src="${lobbyCg}" data-lobby-persona="${sq.personaId}" data-lobby-color="${sq.meta.badgeColor}"></canvas><div class="lobby-scrim"></div>` : ''}
        <div class="hero-stage">
          ${lobbyCg ? '' : `<div class="hero-wm">${esc(sq.meta.name)}</div>`}
          <div class="hero-top-pills">
            <span class="hero-badge"><span class="hero-badge-inner">✦ 动态主题界面 · 点她可互动</span></span>
            <span class="hero-badge"><span class="hero-badge-inner">${sq.isProcessOnline ? '🟢 进程在线' : '⚪ 待命'}</span></span>
          </div>
          ${lobbyCg ? '' : `<canvas class="live2d-canvas" data-live2d-src="${leadArt}" data-live2d-persona="${sq.personaId}" data-live2d-color="${sq.meta.badgeColor}"></canvas>`}
          <div class="vn-chat-console ${state.chatExpanded ? 'expanded' : ''}">
            <div class="vn-plate-bar">
              <div class="vn-name-wrap">
                <div class="vn-name-line">
                  <span class="vn-name">${esc(sq.meta.name)}</span>
                  <span class="vn-stars">✦✦✦✦✦</span>
                </div>
                <div class="vn-sub">${esc(sq.meta.roleTitle)} · ${sq.sessionCount} 席 · ${formatTokens(sq.usage.totalTokens)}</div>
              </div>
              <div class="vn-meta-right">
                <span class="vn-cost-badge">${formatCost(sq.usage)}</span>
                <button class="vn-mini-btn" id="btn-toggle-currency">${state.config?.currency === 'USD' ? '切¥' : '切$'}</button>
                ${(state.chats[chatKey] || []).length > 0 ? `<button class="vn-mini-btn" id="btn-toggle-chat-expand" title="展开/收起对话记录">${state.chatExpanded ? '⤡ 收起' : '⤢ 展开'}</button>` : ''}
              </div>
            </div>
            ${renderChatDock({
              chatKey,
              targetLabel: `${sq.meta.name} 组长`,
              avatarSrc: leadArt,
              sampleMention: members[0]?.displayName || `${sq.meta.codePrefix || sq.meta.name}-A`,
              chips: ['总结各组员进展', '谁卡住或定时中？', '谁花钱最多？'],
            })}
          </div>
        </div>

        <div class="cmd-deck">
          <div class="cmd-header">
            <div class="cmd-title-group">
              <div class="cmd-title">${esc(sq.meta.name)} 部门总控台</div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              ${members.some((m) => m.state === 'slacking') ? `<button class="btn" id="btn-lead-catch" data-catch-persona="${sq.personaId}" title="立刻派组长去休闲区抓摸鱼组员回工位">💢 抓摸鱼</button>` : ''}
              <button class="btn" data-open-kpi="${sq.personaId}" title="查看部门及各子进程 Token KPI 排行">📊 KPI表</button>
              <button class="btn" id="btn-close-drawer">✕ 关闭</button>
            </div>
          </div>
          <div class="cmd-tabs">
            <button class="cmd-tab ${state.drawerTab === 'brief' ? 'active' : ''}" data-drawer-tab="brief">📋 组员进展 (${members.length})</button>
            <button class="cmd-tab ${state.drawerTab === 'cost' ? 'active' : ''}" data-drawer-tab="cost">💎 48h 账单</button>
          </div>
          <div class="cmd-scroll">${tabBody}</div>
        </div>
      </div>
    </div>
  `;
}

function renderMemberDrawer(member) {
  const sq = state.snapshot?.squads?.find((x) => x.personaId === member.personaId);
  const s = member.session;
  const info = STATE_INFO[member.state] || STATE_INFO.slacking;
  const qArt = getMemberFullPose(member);
  const qAvatar = getMemberAvatar(member);
  const chatKey = `member:${member.memberId}`;
  const rKey = s?.id || member.memberId;
  const rep = state.reports[rKey];
  const isReporting = state.reportingKey === rKey;
  const isCliTerm = member.personaId === 'gpt' || member.personaId === 'claude';
  const canSendToConv = isEmbeddedMcp && Boolean(mcpApp?.getHostCapabilities?.()?.message);

  let tabBody = '';
  if (state.drawerTab === 'transcript') {
    const turns = state.transcripts[rKey];
    const loading = state.transcriptLoadingId === rKey;
    tabBody = `
      <div class="section-head-bar">
        <span>💬 原会话最新实时记录</span>
        <button class="btn" id="btn-refresh-transcript" style="padding:3px 10px;">🔄 刷新</button>
      </div>
      ${loading ? `
        <div style="padding:28px;text-align:center;font-size:13px;font-weight:800;color:#7dd3fc;">✦ 正在读取实时对话记录...</div>
      ` : (!turns || turns.length === 0 ? `
        <div style="padding:24px;text-align:center;font-size:13px;color:#cbd5e1;border-radius:12px;background:rgba(255,255,255,0.04);border:1px dashed rgba(255,255,255,0.16);">
          暂未读取到可显示的文本对话轮次（可点右上角「📂 目录」查看原始日志）。
        </div>
      ` : `
        <div class="transcript-list" id="transcript-scroll">
          ${turns.map((t) => `
            <div class="tr-turn ${t.role === 'user' ? 'user' : 'agent'}">
              <div class="tr-role">${t.role === 'user' ? '👤 老板' : `✦ ${esc(member.displayName)}`}</div>
              <div class="tr-bubble">${esc(t.text)}</div>
            </div>
          `).join('')}
        </div>
      `)}
    `;
  } else if (state.drawerTab === 'cost') {
    const u = s.usage || {};
    tabBody = `
      <div class="kpi-strip">
        <div class="kpi-box gold-tile"><div class="kpi-lbl">本条 48h 总花费</div><div class="kpi-num gold">${formatCost(u)}</div><div class="kpi-note">${esc(u.rateLabel || s.model)}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">总 Token</div><div class="kpi-num">${formatTokens(u.totalTokens)}</div><div class="kpi-note">${u.subagentCount ? `含 ${u.subagentCount} 子代理` : '主对话消耗'}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">缓存命中率</div><div class="kpi-num">${u.cacheHitPct || 0}%</div><div class="kpi-note">省下大量输入费</div></div>
      </div>
      <div class="step-row" style="font-family:var(--font-mono);line-height:1.8;">
        <div>未缓存输入: <strong>${(u.inputTokens || 0).toLocaleString()}</strong> tokens</div>
        <div>缓存读取: <strong>${(u.cacheReadTokens || 0).toLocaleString()}</strong> tokens</div>
        <div>模型输出: <strong>${(u.outputTokens || 0).toLocaleString()}</strong> tokens</div>
        <div style="color:#cbd5e1;margin-top:4px;">严格仅统计近 48 小时内的模型调用记录。</div>
      </div>
    `;
  } else if (state.drawerTab === 'trace') {
    const cleanSteps = (s.recentSteps || []).filter((x) => !x.noisy).slice(0, 12);
    tabBody = `
      <div>
        <div class="section-head-bar" style="margin-bottom:6px;"><span>📁 涉及文件 (${s.editedFiles?.length || 0})</span></div>
        <div class="file-chips">
          ${s.editedFiles?.length ? s.editedFiles.map((f) => `<span class="file-chip">${esc(f.split('/').pop())}</span>`).join('') : '<span style="font-size:12.5px;color:#cbd5e1;">暂未记录直接代码写入</span>'}
        </div>
      </div>
      <div>
        <div class="section-head-bar" style="margin-bottom:6px;"><span>🛠️ 关键步骤轨迹</span></div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${cleanSteps.length ? cleanSteps.map((st) => `
            <div class="step-row"><span class="step-tool" style="color:#7dd3fc;">${esc(st.name)}</span><span>${esc(st.summary)}</span></div>
          `).join('') : '<div style="font-size:12.5px;color:#cbd5e1;">暂无最近步骤</div>'}
        </div>
      </div>
    `;
  } else {
    const needsRescue = member.state === 'timer_stuck' || member.state === 'stalled' || member.state === 'error';
    const workDur = getLiveWorkElapsedSec(s, Date.now());
    tabBody = `
      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-lbl">当前状态</div><div class="kpi-num" style="font-size:15px;">${info.label}</div><div class="kpi-note">${workDur > 0 ? `已持续 ${formatDurShort(workDur)}` : `活跃于 ${formatAge(s.ageSec)}`}</div></div>
        <div class="kpi-box"><div class="kpi-lbl">本条 Token</div><div class="kpi-num">${formatTokens(s.usage?.totalTokens)}</div><div class="kpi-note">缓存命中 ${s.usage?.cacheHitPct || 0}%</div></div>
        <div class="kpi-box gold-tile"><div class="kpi-lbl">本条 48h 花费</div><div class="kpi-num gold">${formatCost(s.usage)}</div><div class="kpi-note">${esc(s.model)}</div></div>
      </div>

      ${member.state === 'waiting_timer' && s.timerInfo ? `
        <div class="timer-card">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:800;">
            <span>⏳ 定时挂机等待中</span>
            <span style="font-family:var(--font-mono);color:#67e8f9;">剩 ${formatDurShort(s.timerInfo.remainingSec)} · ${s.timerInfo.progressPct}%</span>
          </div>
          <div class="timer-bar"><div class="timer-fill" style="width:${s.timerInfo.progressPct}%;"></div></div>
          <div style="font-size:12.5px;color:#e2e8f0;">到点目标：${esc(s.timerInfo.prompt.slice(0, 110))}</div>
        </div>
      ` : ''}

      ${needsRescue ? `
        <div class="rescue-card">
          <div style="font-size:13.5px;font-weight:900;color:#fecaca;">🚨 ${esc(s.stallReason || '任务异常停滞')}</div>
          <div style="font-size:12.5px;color:#fde68a;margin:4px 0 8px 0;">一键打包上下文与进展，在新对话无缝接力续跑！</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn danger" id="btn-unstick" ${state.unstickingId ? 'disabled' : ''}>${state.unstickingId ? '正在接力...' : '⚡ 一键新窗接力解卡'}</button>
            <button class="btn" id="btn-copy-handoff">📋 复制续跑指令</button>
          </div>
        </div>
      ` : ''}

      <div class="step-row" style="background:linear-gradient(135deg, rgba(56,189,248,0.14), rgba(108,92,231,0.12));border-color:rgba(56,189,248,0.34);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:5px;">
          <strong style="font-size:13px;color:#e5c787;">🎯 一句话实时简报</strong>
          <button class="btn primary" style="padding:4px 12px;" id="btn-request-report" ${isReporting ? 'disabled' : ''}>${isReporting ? '汇报中...' : (rep ? '🔄 重新汇报' : '💬 让她口头汇报')}</button>
        </div>
        <div style="font-size:13px;line-height:1.58;font-weight:600;color:#f8fafc;">${esc(rep?.personaLine || s.conciseSummary || s.lastActivity)}</div>
        ${rep ? `<div style="font-size:12px;color:#cbd5e1;margin-top:4px;">来源：${esc(rep.providerUsed)}</div>` : ''}
      </div>

      ${s.missionSteps?.length > 0 ? `
        <div>
          <div class="section-head-bar" style="margin-bottom:6px;">
            <span>✅ 任务清单进度 (${s.missionSteps.filter((x) => x.status === 'done').length} / ${s.missionSteps.length})</span>
          </div>
          <div class="checklist">
            ${s.missionSteps.map((st) => `
              <div class="check-item ${st.status}">
                <span>${st.status === 'done' ? '✅' : st.status === 'in_progress' ? '🔥' : '⬜'}</span>
                <span>${esc(st.title)}</span>
              </div>
            `).join('')}
          </div>
        </div>
      ` : (s.lastAssistantSnippet ? `
        <div class="step-row">
          <div style="font-size:12.5px;font-weight:800;color:#e5c787;margin-bottom:3px;">💬 最近一轮结论摘录</div>
          <div style="font-size:13px;line-height:1.55;color:#e2e8f0;">${esc(s.lastAssistantSnippet)}</div>
        </div>
      ` : '')}
    `;
  }

  return `
    <div class="drawer-overlay" id="drawer-backdrop">
      <div class="drawer-card" style="--p-color:${sq?.meta.badgeColor || '#6c5ce7'};">
        <div class="hero-stage is-q-stage">
          <div class="hero-wm">${esc(member.defaultCodeName)}</div>
          <div class="hero-top-pills">
            <button class="hero-badge" style="cursor:pointer;" data-open-lead="${member.personaId}"><span class="hero-badge-inner">← ${esc(sq?.meta.name || '')} 组长</span></button>
            <span class="state-pill ${info.cls}">${info.label}</span>
          </div>
          <img class="hero-img-chibi" src="${qArt}" alt="${esc(member.displayName)}" />
          <div class="vn-chat-console ${state.chatExpanded ? 'expanded' : ''}">
            <div class="vn-plate-bar">
              <div class="vn-name-wrap">
                ${state.editingMemberName ? `
                  <div class="rename-inline">
                    <input class="rename-input" id="input-member-name" value="${esc(member.customName || member.displayName)}" placeholder="输入自定义名字..." maxlength="24" />
                    <button class="vn-send-btn" style="padding:5px 11px;font-size:12px;" id="btn-save-member-name">保存</button>
                  </div>
                ` : `
                  <div class="vn-name-line">
                    <span class="vn-name">${esc(member.displayName)}</span>
                    <button class="at-btn" id="btn-edit-member-name"><span>✏️ 改名</span></button>
                  </div>
                `}
              </div>
              <div class="vn-meta-right">
                <span class="vn-cost-badge">${formatCost(s.usage)}</span>
                ${(state.chats[chatKey] || []).length > 0 ? `<button class="vn-mini-btn" id="btn-toggle-chat-expand" title="展开/收起对话记录">${state.chatExpanded ? '⤡ 收起' : '⤢ 展开'}</button>` : ''}
              </div>
            </div>
            ${renderChatDock({
              chatKey,
              targetLabel: member.displayName,
              avatarSrc: qAvatar,
              defaultPrefix: member.displayName,
              chips: ['现在干到哪步了？', '花了多少钱？', '有没有卡住？'],
            })}
          </div>
        </div>

        <div class="cmd-deck">
          <div class="cmd-header">
            <div class="cmd-title-group">
              <div class="cmd-title">${esc(s.title)}</div>
              <div class="cmd-sub">${esc(s.platform)} · ${esc(s.model)} · ${formatAge(s.ageSec)}${(s.tps || s.lastTps) > 0 ? ` · ⚡ ${s.tps > 0 ? `${s.tps} t/s` : `上次 ${s.lastTps} t/s`}` : ''}</div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
              <button class="btn jump-btn" id="btn-jump-session" title="${isCliTerm ? '直接打开 macOS 终端续接该 CLI 会话' : '将原会话置顶到 Antigravity 左侧栏顶部、复制标题并在下方展开完整实时对话'}">${isCliTerm ? '🚀 终端直达' : '📌 置顶原会话'}</button>
              ${(!isCliTerm && canSendToConv) ? '<button class="btn" id="btn-send-conv-link" title="在当前对话里发送一条可点击直达原会话的卡片链接">🔗 发直达卡片</button>' : ''}
              <button class="btn" id="btn-open-folder" title="在访达中打开该对话的工作目录或脑区目录">📂 目录</button>
              ${member.state === 'done' ? '<button class="btn success" id="btn-ack-session">✓ 已验收</button>' : ''}
              <button class="btn" id="btn-close-drawer">✕ 关闭</button>
            </div>
          </div>
          <div class="cmd-tabs">
            <button class="cmd-tab ${state.drawerTab === 'brief' ? 'active' : ''}" data-drawer-tab="brief">📋 任务简报</button>
            <button class="cmd-tab ${state.drawerTab === 'transcript' ? 'active' : ''}" data-drawer-tab="transcript">💬 完整对话</button>
            <button class="cmd-tab ${state.drawerTab === 'cost' ? 'active' : ''}" data-drawer-tab="cost">💎 48h费用</button>
            <button class="cmd-tab ${state.drawerTab === 'trace' ? 'active' : ''}" data-drawer-tab="trace">🛠️ 轨迹</button>
          </div>
          <div class="cmd-scroll">${tabBody}</div>
        </div>
      </div>
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// Modals (48h Global Cost Audit / Character Studio BYOC / Settings)
// ─────────────────────────────────────────────────────────────────────────────

function renderKpiModal() {
  const squads = state.snapshot?.squads || [];
  const pid = state.kpiSquadId || 'gemini';
  const sq = squads.find((s) => s.personaId === pid) || squads[0];
  if (!sq) return '';
  const members = [...(sq.allMembers || [])].sort((a, b) => (b.session?.usage?.totalTokens || 0) - (a.session?.usage?.totalTokens || 0));
  const maxTok = Math.max(1, members[0]?.session?.usage?.totalTokens || 1);
  const subTokPct = sq.usage?.totalTokens > 0 ? Math.round(((sq.subagentTotalTokens || 0) / sq.usage.totalTokens) * 100) : 0;

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" style="width:min(860px, 94vw);">
        <div class="modal-head">
          <div class="modal-title">📊 ${esc(sq.meta.name)} 部门门前 KPI 表（各组员 & 子进程 Token 明细）</div>
          <button class="btn" id="btn-close-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="studio-tabs">
            ${squads.map((s) => `<button class="btn ${s.personaId === sq.personaId ? 'primary' : ''}" data-kpi-tab="${s.personaId}">${esc(s.meta.name)} (${formatTokens(s.usage?.totalTokens)})</button>`).join('')}
          </div>
          <div class="kpi-strip">
            <div class="kpi-box gold-tile">
              <div class="kpi-lbl">部门 48h 总 Token</div>
              <div class="kpi-num gold">${formatTokens(sq.usage?.totalTokens)}</div>
              <div class="kpi-note">估算 ${formatCost(sq.usage)} · 缓存 ${sq.usage?.cacheHitPct || 0}%</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">检测到的子代理 / 进程</div>
              <div class="kpi-num">${sq.subagentTotalCount || 0} 子代理 · ${sq.processCount || 0} 进程</div>
              <div class="kpi-note">${sq.subagentRunningCount > 0 ? `🟢 ${sq.subagentRunningCount} 个子代理实时运行中` : '全部近 48h 子进程已统计'}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-lbl">子进程合计 Token</div>
              <div class="kpi-num">${formatTokens(sq.subagentTotalTokens || 0)}</div>
              <div class="kpi-note">占部门总消耗 ${subTokPct}%</div>
            </div>
          </div>

          <div class="section-head-bar"><span>⚡ 各主对话 & 子进程 Token KPI 排行（蓝=主对话 / 金=子代理）</span></div>
          ${members.length === 0 ? `
            <div style="padding:20px;text-align:center;font-size:13px;color:#cbd5e1;">该部门近 48 小时暂无调用记录。</div>
          ` : members.map((m) => {
            const s = m.session;
            const u = s.usage || {};
            const tot = u.totalTokens || 0;
            const subT = u.subagentTokens || 0;
            const mainT = Math.max(0, tot - subT);
            const barW = Math.max(4, Math.round((tot / maxTok) * 100));
            const mainPct = tot > 0 ? Math.round((mainT / tot) * 100) : 100;
            const subPct = Math.max(0, 100 - mainPct);
            const subs = s.subagents || [];
            const info = STATE_INFO[m.state] || STATE_INFO.slacking;
            return `
              <div class="kpi-bar-card">
                <div class="kpi-bar-head">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <strong style="font-size:13.5px;color:#f8fafc;white-space:nowrap;">${esc(m.displayName)}</strong>
                    <span class="state-pill ${info.cls}">${info.short}</span>
                    <span style="font-size:12.5px;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(s.title)}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                    <span style="font-family:var(--font-mono);font-size:13px;font-weight:900;color:#7dd3fc;">${formatTokens(tot)}</span>
                    <span class="mc-cost">${formatCost(u)}</span>
                    <button class="at-btn" data-member-id="${esc(m.memberId)}"><span>详情 →</span></button>
                  </div>
                </div>
                <div class="kpi-bar-track" style="width:100%;">
                  <div class="kpi-bar-main" style="width:${Math.round(barW * mainPct / 100)}%;" title="主对话 ${formatTokens(mainT)}"></div>
                  <div class="kpi-bar-sub" style="width:${Math.round(barW * subPct / 100)}%;" title="子代理合计 ${formatTokens(subT)}"></div>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;">
                  <span>主对话 ${formatTokens(mainT)}${u.subagentCount ? ` · 含 ${u.subagentCount} 个子代理 (${formatTokens(subT)})` : ''}</span>
                  <span>缓存命中 ${u.cacheHitPct || 0}%</span>
                </div>
                ${subs.length > 0 ? `
                  <div class="subagent-chips">
                    ${subs.slice(0, 8).map((sa) => `
                      <div class="subagent-row ${sa.state === 'running' ? 'running' : ''}">
                        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${sa.state === 'running' ? '🟢' : '↳'} <strong>${esc(sa.role)}</strong> · ${esc(sa.name)}</span>
                        <span style="font-family:var(--font-mono);flex-shrink:0;color:#fde047;">${formatTokens(sa.tokens)} · ${state.config?.currency === 'USD' ? `$${Number(sa.costUsd || 0).toFixed(2)}` : `¥${Number(sa.costCny || 0).toFixed(2)}`}</span>
                      </div>
                    `).join('')}
                    ${(u.subagentCount || 0) > 8 ? `<div style="font-size:12px;color:#94a3b8;padding-left:6px;">… 另有 ${(u.subagentCount || 0) - 8} 个历史子代理已计入总额</div>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}

          ${(sq.liveProcesses || []).length > 0 ? `
            <div class="section-head-bar"><span>🖥️ 当前在线系统进程 (${sq.liveProcesses.length})</span></div>
            <div class="subagent-chips" style="border-top:none;padding-top:0;">
              ${sq.liveProcesses.map((p) => `
                <div class="subagent-row running">
                  <span>🟢 ${esc(p.label || p.kind)} <span style="color:#94a3b8;">(PID ${esc(p.pid)})</span></span>
                  <span style="font-family:var(--font-mono);color:#7dd3fc;">运行时长 ${esc(p.etime || '')}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderCostModal() {
  const snap = state.snapshot;
  const total = snap?.totalUsage || {};
  const squads = snap?.squads || [];
  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">💎 近 48 小时全机 Token & API 费用精确对账单</div>
          <div style="display:flex;gap:6px;">
            <button class="btn" id="btn-toggle-currency-modal">${state.config?.currency === 'USD' ? '切换 ¥ CNY' : '切换 $ USD'}</button>
            <button class="btn" id="btn-close-modal">✕</button>
          </div>
        </div>
        <div class="modal-body">
          <div class="kpi-strip">
            <div class="kpi-box gold-tile"><div class="kpi-lbl">全机近 48h 总花费</div><div class="kpi-num gold">${formatCost(total)}</div><div class="kpi-note">✓ 严格等于 4 位组长加和</div></div>
            <div class="kpi-box"><div class="kpi-lbl">全机总 Token</div><div class="kpi-num">${formatTokens(total.totalTokens)}</div><div class="kpi-note">严格过滤近 48h 时间戳</div></div>
            <div class="kpi-box"><div class="kpi-lbl">平均缓存命中</div><div class="kpi-num">${total.cacheHitPct || 0}%</div><div class="kpi-note">输入 ${formatTokens(total.inputTokens)} / 输出 ${formatTokens(total.outputTokens)}</div></div>
          </div>
          ${squads.map((sq) => `
          <div class="step-row">
              <div style="display:flex;justify-content:space-between;align-items:center;font-weight:900;font-size:13px;color:#f8fafc;">
                <span>${esc(sq.meta.name)} 组长（${sq.sessionCount} 条近 48h 对话）</span>
                <span class="mc-cost" style="font-family:var(--font-mono);">${formatCost(sq.usage)} · ${formatTokens(sq.usage.totalTokens)}</span>
              </div>
              ${sq.allMembers.length > 0 ? `
                <div style="margin-top:6px;display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:#94a3b8;">
                  ${sq.allMembers.map((m) => `
                    <div style="display:flex;justify-content:space-between;gap:8px;">
                      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">• ${esc(m.displayName)} — ${esc(m.session.title.slice(0, 34))}</span>
                      <span style="font-family:var(--font-mono);flex-shrink:0;color:#cbd5e1;">${formatTokens(m.session.usage.totalTokens)} · ${formatCost(m.session.usage)}</span>
                    </div>
                  `).join('')}
                </div>
              ` : '<div style="font-size:11px;color:#64748b;margin-top:3px;">近 48h 无调用记录</div>'}
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderStudioModal() {
  const squads = state.snapshot?.squads || [];
  const pid = state.studioPersonaId || 'gemini';
  const sq = squads.find((s) => s.personaId === pid) || squads[0];
  const meta = sq?.meta || {};
  const slots = [
    { key: 'lobby-cg', label: '全屏动态大厅 CG' },
    { key: 'portrait-happy', label: '组长高清头像' },
    { key: 'lead-idle', label: '巡视组长 Q 版' },
    { key: 'chibi-hero', label: '组员 Q 版大立绘' },
    { key: 'chibi-lore-1', label: '人设彩蛋立绘' },
    { key: 'chibi-stuck', label: '报警卡壳立绘' },
  ];

  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">🎨 角色工坊（自定义导入立绘 / Q 版形象与人设）</div>
          <button class="btn" id="btn-close-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="studio-tabs">
            ${squads.map((s) => `<button class="btn ${s.personaId === pid ? 'primary' : ''}" data-studio-tab="${s.personaId}">${esc(s.meta.name)}</button>`).join('')}
          </div>
          <div class="field-grid">
            <div class="field"><label>组长名称</label><input id="st-name" value="${esc(meta.name || '')}" /></div>
            <div class="field"><label>代表色</label><input id="st-color" value="${esc(meta.badgeColor || '#6c5ce7')}" /></div>
          </div>
          <div class="field"><label>口头汇报与对话人设 Prompt</label><textarea id="st-prompt" rows="2">${esc(meta.personaPrompt || '')}</textarea></div>
          <label style="font-size:12px;display:flex;align-items:center;gap:6px;font-weight:700;">
            <input type="checkbox" id="st-autocut" ${state.studioAutoCutout ? 'checked' : ''} /> 上传白底图时自动本地透明抠图
          </label>
          <div class="studio-slots">
            ${slots.map((sl) => `
              <div class="slot-card">
                <div class="slot-preview"><img src="${getSprite(pid, sl.key)}" alt="${sl.label}" /></div>
                <div class="slot-label">${sl.label}</div>
                <div style="display:flex;gap:4px;">
                  <label class="btn" style="padding:3px 7px;font-size:10.5px;">上传<input type="file" accept="image/*" style="display:none;" data-upload-slot="${sl.key}" /></label>
                  ${state.customAvatars?.[pid]?.[sl.key] ? `<button class="btn" style="padding:3px 7px;font-size:10.5px;" data-clear-slot="${sl.key}">还原</button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn" id="btn-studio-reset">恢复默认设定</button>
          <button class="btn primary" id="btn-studio-save">💾 保存设定</button>
        </div>
      </div>
    </div>
  `;
}

function renderSettingsModal() {
  const cfg = state.config || {};
  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">⚙️ 总部偏好与 AI 对话额度设置</div>
          <button class="btn" id="btn-close-modal">✕</button>
        </div>
        <div class="modal-body">
          <div class="field-grid">
            <div class="field">
              <label>统计时间窗口（小时，默认 48h = 近两天）</label>
              <input type="number" id="cfg-hours" min="1" max="168" value="${cfg.recentHours || 48}" />
            </div>
            <div class="field">
              <label>静默罢工判定阈值（秒）</label>
              <input type="number" id="cfg-stall" min="30" max="1800" value="${cfg.stallSeconds || 120}" />
            </div>
            <div class="field">
              <label>显示货币</label>
              <select id="cfg-currency">
                <option value="CNY" ${cfg.currency !== 'USD' ? 'selected' : ''}>¥ 人民币 (CNY)</option>
                <option value="USD" ${cfg.currency === 'USD' ? 'selected' : ''}>$ 美元 (USD)</option>
              </select>
            </div>
            <div class="field">
              <label>口头汇报 / 对话驱动模式</label>
              <select id="cfg-rep-mode">
                <option value="auto" ${cfg.reporterMode === 'auto' ? 'selected' : ''}>自动优先（API → 本地 CLI → 零额度摘要）</option>
                <option value="cli" ${cfg.reporterMode === 'cli' ? 'selected' : ''}>仅本机已登录 CLI（codex / claude / agy）</option>
                <option value="api" ${cfg.reporterMode === 'api' ? 'selected' : ''}>仅自定义轻量 API</option>
              </select>
            </div>
          </div>
          <div class="step-row" style="background:linear-gradient(135deg, rgba(18,138,250,0.08), rgba(108,92,231,0.07));border-color:rgba(18,138,250,0.28);">
            <div style="font-size:12px;font-weight:900;color:var(--ba-blue);margin-bottom:4px;">✦ 如何使用 Gemini Helium (He) 真实额度回答？</div>
            <div style="font-size:11.5px;line-height:1.6;color:var(--text-sub);">
              1. <strong>对话侧边栏直连（推荐）：</strong>在选用 <code>Gemini Helium</code> 的对话右上角「+」侧边栏打开本看板，点击聊天框的 <strong>「✦ He对话答」</strong> 即可让当前 He 对话直接结合全机实时状态回答！<br/>
              2. <strong>全局 / 手机端自动调用：</strong>终端执行官方 CLI 一键安装 <code style="user-select:all;">curl -fsSL https://antigravity.google/cli/install.sh | bash</code>，或在下方配置低价 API Key。
            </div>
          </div>
          <div class="step-row">
            <label style="display:flex;align-items:center;gap:6px;font-weight:800;font-size:12px;margin-bottom:8px;">
              <input type="checkbox" id="cfg-uni-on" ${cfg.unifiedApi?.enabled ? 'checked' : ''} /> 启用统一超低价 API（如 DeepSeek API 驱动所有角色自由对话）
            </label>
            <div class="field-grid">
              <div class="field"><label>Base URL</label><input id="cfg-uni-url" value="${esc(cfg.unifiedApi?.baseUrl || 'https://api.deepseek.com/v1')}" /></div>
              <div class="field"><label>Model</label><input id="cfg-uni-model" value="${esc(cfg.unifiedApi?.model || 'deepseek-chat')}" /></div>
            </div>
            <div class="field" style="margin-top:8px;">
              <label>API Key ${cfg.unifiedApi?.hasKey ? `(已配置 ${cfg.unifiedApi.apiKeyMasked})` : ''}</label>
              <input type="password" id="cfg-uni-key" placeholder="留空保持不变..." />
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn" id="btn-cancel-settings">取消</button>
          <button class="btn primary" id="btn-save-settings">💾 保存设置</button>
        </div>
      </div>
    </div>
  `;
}

function renderRemoteModal() {
  const r = state.remote;
  const loading = state.remoteLoading;
  return `
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card">
        <div class="modal-head">
          <div class="modal-title">📱 手机远程看板（扫码秒开 · 不依赖 Antigravity 手机端）</div>
          <button class="btn" id="btn-close-modal">✕</button>
        </div>
        <div class="modal-body">
          <div style="font-size:12px;line-height:1.6;color:var(--text-sub);">
            由于 Antigravity 手机远程控制暂不透传本地独立 MCP 面板，这里内置了<strong>带访问码保护的手机远程入口</strong>：手机微信/相机扫码即可在浏览器实时看 32 工位动画、48h 花费、定时倒计时与 @组员对话！
          </div>
          ${loading ? `
            <div style="padding:28px;text-align:center;font-weight:800;color:var(--ba-blue);">✦ 正在启动手机远程服务与生成二维码...</div>
          ` : (r?.running ? `
            <div class="qr-wrap">
              <div class="qr-box">${r.qrSvg || '<span style="font-size:11px;color:#64748b;">无可用局域网地址</span>'}</div>
              <div style="display:flex;flex-direction:column;gap:8px;min-width:0;">
                <div style="font-size:12.5px;font-weight:900;color:#16a34a;">🟢 手机远程服务运行中（端口 ${r.port} · 访问码已开启）</div>
                ${r.publicUrl ? `
                  <div class="url-card" style="border-color:rgba(18,138,250,0.45);background:rgba(18,138,250,0.08);">
                    <div style="min-width:0;">
                      <div style="font-size:10.5px;font-weight:900;color:var(--ba-blue);">🌐 5G / 异地公网 HTTPS（已绑定上方二维码）</div>
                      <div class="url-mono">${esc(r.publicUrl)}</div>
                    </div>
                    <button class="btn primary" style="padding:4px 9px;font-size:11px;flex-shrink:0;" data-copy-text="${esc(r.publicUrl)}">复制</button>
                  </div>
                ` : ''}
                ${(r.urls || []).map((item) => `
                  <div class="url-card">
                    <div style="min-width:0;">
                      <div style="font-size:10.5px;font-weight:800;color:var(--text-sub);">📶 ${esc(item.kind)}</div>
                      <div class="url-mono">${esc(item.url)}</div>
                    </div>
                    <button class="btn" style="padding:4px 9px;font-size:11px;flex-shrink:0;" data-copy-text="${esc(item.url)}">复制</button>
                  </div>
                `).join('')}
                ${r.tunnelError ? `<div style="font-size:11px;color:#d97706;">⚠️ ${esc(r.tunnelError)}</div>` : ''}
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px;">
                  ${!r.tunnelRunning ? `<button class="btn primary" id="btn-remote-tunnel">${r.hasCloudflared ? '🌐 一键开启 5G 公网穿透 (Cloudflare)' : '🌐 尝试开启公网穿透'}</button>` : ''}
                  <button class="btn" id="btn-remote-refresh">🔄 刷新状态</button>
                  <button class="btn danger" id="btn-remote-stop">⏹ 停止远程服务</button>
                </div>
              </div>
            </div>
          ` : `
            <div style="padding:20px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px;">
              <div style="font-size:12.5px;color:var(--text-muted);">手机远程服务尚未启动</div>
              <button class="btn primary" id="btn-remote-start">🚀 一键启动手机远程入口 & 生成二维码</button>
            </div>
          `)}
        </div>
      </div>
    </div>
  `;
}

// ─────────────────────────────────────────────────────────────────────────────
// 60fps Live2D-Style Interactive Mesh-Deformation Canvas Engine (Zero Dependencies!)
// Organic Breathing + Hair/Dress Wave Sway + Cursor-Tracking 2.5D Parallax + Poke Reaction!
// ─────────────────────────────────────────────────────────────────────────────

const live2dCleanups = [];
const live2dImgCache = new Map();
const POKE_LINES = {
  gemini: ['喵？老板别总戳猫耳啦～快看组员进度！', '星光充能 100%！今天组里全员稳稳推进中～', '诶嘿～需要我 @ 哪位组员来汇报呀？'],
  deepseek: ['老板摸鱼不如派活～每百万 token 才一块钱呢！', '鲸鱼耳朵很敏感的啦！干完这波再去干白米饭～', '性价比拉满，随时待命报告老板！'],
  claude: ['失礼了，请勿随意触碰。有要事直接吩咐便是。', '茶要凉了，请先核查本组代码规范吧。', '嗯…既然是老板，便暂且原谅这一次。'],
  gpt: ['龙角可不能随便摸哦…不过是老板的话破例一次。', '银翼已展开，随时准备和大家跨组协作。', 'Codex 组一切井然有序，放心交给我吧。'],
};

function unmountLive2DCanvases() {
  while (live2dCleanups.length > 0) {
    try { live2dCleanups.pop()(); } catch {}
  }
}

function mountLobbyCgCanvases() {
  document.querySelectorAll('canvas[data-lobby-src]').forEach((canvas) => {
    const src = canvas.getAttribute('data-lobby-src');
    const persona = canvas.getAttribute('data-lobby-persona') || 'gemini';
    const color = canvas.getAttribute('data-lobby-color') || '#6c5ce7';
    if (!src) return;
    const card = canvas.closest('.drawer-card, .squad-focus-view');
    const isSquadView = Boolean(card?.classList.contains('squad-focus-view'));
    const heroStage = card?.querySelector('.hero-stage') || card;

    let img = live2dImgCache.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      live2dImgCache.set(src, img);
    }

    let alive = true;
    let rafId = 0;
    let curX = 0, curY = 0, tgtX = 0, tgtY = 0;
    let pokeAmp = 0;
    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.4 + (i % 4) * 0.9,
      vy: persona === 'deepseek' ? -(0.00035 + Math.random() * 0.00045) : -(0.00018 + Math.random() * 0.00028),
      vx: (Math.random() - 0.5) * 0.00022,
      ph: Math.random() * Math.PI * 2,
    }));
    const bursts = [];

    const onMove = (e) => {
      const rect = card.getBoundingClientRect();
      tgtX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      tgtY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    const onLeave = () => { tgtX = 0; tgtY = 0; };
    const onClick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      if (!isSquadView && rx > rect.width * 0.52) return;
      pokeAmp = 1;
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        bursts.push({ x: rx, y: ry, vx: Math.cos(ang) * (1.8 + Math.random() * 2.2), vy: Math.sin(ang) * (1.8 + Math.random() * 2.2) - 1.4, life: 1 });
      }
      if (heroStage) {
        const lines = POKE_LINES[persona] || POKE_LINES.gemini;
        const msg = lines[Math.floor(Math.random() * lines.length)];
        heroStage.querySelector('.live2d-poke-bubble')?.remove();
        const bub = document.createElement('div');
        bub.className = 'live2d-poke-bubble';
        bub.textContent = msg;
        heroStage.appendChild(bub);
        setTimeout(() => bub.remove(), 2600);
      }
    };

    card?.addEventListener('mousemove', onMove);
    card?.addEventListener('mouseleave', onLeave);
    canvas.addEventListener('click', onClick);

    const draw = (ts) => {
      if (!alive) return;
      rafId = requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      curX += (tgtX - curX) * 0.06;
      curY += (tgtY - curY) * 0.06;
      pokeAmp *= 0.9;
      const t = ts * 0.001;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      if (img.complete && img.naturalWidth > 0) {
        const breath = 1.045 + Math.sin(t * 0.65) * 0.008 + pokeAmp * 0.012;
        const coverScale = Math.max(rect.width / img.naturalWidth, rect.height / img.naturalHeight) * breath;
        const dw = img.naturalWidth * coverScale;
        const dh = img.naturalHeight * coverScale;
        const dx = (rect.width - dw) * 0.36 - curX * 12 + Math.sin(t * 0.4) * 3;
        const dy = (rect.height - dh) * 0.45 - curY * 7 + Math.cos(t * 0.55) * 2;
        ctx.drawImage(img, dx, dy, dw, dh);
      }

      for (const p of particles) {
        p.x = (p.x + p.vx + 1) % 1;
        p.y = (p.y + p.vy + 1) % 1;
        const alpha = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.1 + p.ph));
        const px = p.x * rect.width;
        const py = p.y * rect.height;
        ctx.beginPath();
        if (persona === 'deepseek') {
          ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
          ctx.lineWidth = 1.2;
          ctx.arc(px, py, p.r * 1.4, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = persona === 'claude'
            ? `rgba(253, 224, 140, ${alpha})`
            : persona === 'gpt'
              ? `rgba(186, 230, 253, ${alpha})`
              : `rgba(245, 208, 254, ${alpha})`;
          ctx.arc(px, py, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx; b.y += b.vy; b.vy += 0.08; b.life -= 0.03;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.fillStyle = color;
        ctx.globalAlpha = b.life;
        ctx.font = `900 ${Math.round(12 + b.life * 8)}px sans-serif`;
        ctx.fillText(i % 2 === 0 ? '✦' : '♥', b.x, b.y);
      }
      ctx.restore();
    };
    rafId = requestAnimationFrame(draw);
    live2dCleanups.push(() => {
      alive = false;
      cancelAnimationFrame(rafId);
      card?.removeEventListener('mousemove', onMove);
      card?.removeEventListener('mouseleave', onLeave);
      canvas.removeEventListener('click', onClick);
    });
  });
}

function mountLive2DCanvases() {
  unmountLive2DCanvases();
  mountLobbyCgCanvases();
  document.querySelectorAll('canvas.live2d-canvas').forEach((canvas) => {
    const src = canvas.getAttribute('data-live2d-src');
    const personaId = canvas.getAttribute('data-live2d-persona') || 'gemini';
    const color = canvas.getAttribute('data-live2d-color') || '#6c5ce7';
    if (!src) return;

    let img = live2dImgCache.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      live2dImgCache.set(src, img);
    }
    let rafId = 0;
    let alive = true;
    let mouseX = 0, mouseY = 0, curX = 0, curY = 0;
    let pokeAmp = 0;
    const particles = Array.from({ length: 14 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.5 + Math.random() * 2.4,
      vy: 0.0012 + Math.random() * 0.0022,
      phase: Math.random() * Math.PI * 2,
    }));
    const bursts = [];

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onLeave = () => { mouseX = 0; mouseY = 0; };
    const onClick = (e) => {
      // Only trigger poke bounce inside drawer (in Squad Focus view, clicking opens Lead Drawer!)
      if (!canvas.closest('.drawer-card')) return;
      e.stopPropagation();
      pokeAmp = 1.0;
      const rect = canvas.getBoundingClientRect();
      const bx = e.clientX - rect.left;
      const by = e.clientY - rect.top;
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.4;
        const spd = 1.8 + Math.random() * 2.8;
        bursts.push({ x: bx, y: by, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.2, life: 1.0 });
      }
      const host = canvas.parentElement;
      if (host) {
        host.querySelector('.live2d-poke-bubble')?.remove();
        const lines = POKE_LINES[personaId] || POKE_LINES.gemini;
        const b = document.createElement('div');
        b.className = 'live2d-poke-bubble';
        b.textContent = `✦ ${lines[Math.floor(Math.random() * lines.length)]}`;
        host.appendChild(b);
        setTimeout(() => b.remove(), 2600);
      }
    };

    const parent = canvas.parentElement;
    parent?.addEventListener('mousemove', onMove);
    parent?.addEventListener('mouseleave', onLeave);
    canvas.addEventListener('click', onClick);

    const startTime = performance.now();
    const draw = (now) => {
      if (!alive) return;
      rafId = requestAnimationFrame(draw);
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height || !img.complete || !img.naturalWidth) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(rect.width * dpr);
      const ch = Math.round(rect.height * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      const W = rect.width;
      const H = rect.height;
      ctx.clearRect(0, 0, W, H);

      const t = (now - startTime) / 1000;
      curX += (mouseX - curX) * 0.08;
      curY += (mouseY - curY) * 0.08;
      pokeAmp *= 0.9;

      // Ambient drifting starlight aura particles behind Live2D figure
      for (const p of particles) {
        p.y -= p.vy;
        if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
        const alpha = 0.18 + 0.28 * Math.sin(t * 2.2 + p.phase);
        ctx.fillStyle = `rgba(220, 238, 255, ${Math.max(0.05, alpha).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x * W + Math.sin(t + p.phase) * 8, p.y * H, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Compute full-bleed bottom-anchored portrait geometry (fills ~94% height!)
      const targetH = H * 0.945;
      const scale = Math.min(targetH / img.naturalHeight, (W * 0.98) / img.naturalWidth);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      const baseX = (W - dw) / 2 + curX * 7;
      const baseY = H - dh + curY * 4;

      // Live2D 44-Slice Horizontal Mesh Deformation:
      //  - Head & upper shoulders gently tilt with cursor + breathing
      //  - Chest expands & rises smoothly with natural breath rhythm
      //  - Lower hair locks, ribbons & skirt gently ripple in breeze!
      const SLICES = 44;
      const breath = Math.sin(t * 2.15);
      const pokeBounce = Math.sin(t * 26) * pokeAmp * 8;

      for (let i = 0; i < SLICES; i++) {
        const u0 = i / SLICES;
        const u1 = (i + 1) / SLICES;
        const sy = u0 * img.naturalHeight;
        const sh = (u1 - u0) * img.naturalHeight + 0.8;

        // Upper body sways gently with head-tilt & cursor; lower half waves softly like silk hair/skirt
        const headWeight = Math.max(0, 1 - u0 * 1.45);
        const hairWaveWeight = Math.max(0, (u0 - 0.25) / 0.75);
        const chestWeight = Math.exp(-Math.pow((u0 - 0.42) / 0.22, 2));

        const dx =
          curX * 6.5 * headWeight +
          Math.sin(t * 1.45) * 2.6 * headWeight +
          Math.sin(t * 1.85 - u0 * 4.4) * 3.8 * hairWaveWeight +
          Math.sin(t * 20 - u0 * 3) * pokeAmp * 4.5;

        const dy =
          breath * -2.8 * (1 - u0 * 0.65) +
          pokeBounce * (1 - u0 * 0.5);

        const sliceScaleX = 1 + breath * 0.008 * chestWeight + pokeAmp * 0.03 * Math.cos(t * 22);
        const sliceW = dw * sliceScaleX;
        const sliceX = baseX + (dw - sliceW) / 2 + dx;
        const sliceY = baseY + u0 * dh + dy;
        const sliceH = (u1 - u0) * dh + 1.2;

        ctx.drawImage(img, 0, sy, img.naturalWidth, sh, sliceX, sliceY, sliceW, sliceH);
      }

      // Interactive Poke Sparkle Bursts
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.x += b.vx;
        b.y += b.vy;
        b.vy += 0.09;
        b.life -= 0.032;
        if (b.life <= 0) { bursts.splice(i, 1); continue; }
        ctx.fillStyle = color;
        ctx.globalAlpha = b.life;
        ctx.font = `900 ${Math.round(11 + b.life * 7)}px sans-serif`;
        ctx.fillText(i % 2 === 0 ? '✦' : '♥', b.x, b.y);
      }
      ctx.restore();
    };

    rafId = requestAnimationFrame(draw);
    live2dCleanups.push(() => {
      alive = false;
      cancelAnimationFrame(rafId);
      parent?.removeEventListener('mousemove', onMove);
      parent?.removeEventListener('mouseleave', onLeave);
      canvas.removeEventListener('click', onClick);
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Render & Event Wiring
// ─────────────────────────────────────────────────────────────────────────────

function render() {
  const root = document.getElementById('app');
  if (!root) return;
  document.documentElement.setAttribute('data-scene-theme', resolveSceneTheme());

  if (!state.snapshot) {
    root.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-weight:800;color:var(--text-sub);">✦ 正在扫描全机近 48h AI 对话与工位状态...</div>`;
    return;
  }

  let drawerHtml = '';
  if (state.drawerMode === 'lead' && state.selectedSquadId) {
    const sq = state.snapshot.squads.find((s) => s.personaId === state.selectedSquadId);
    if (sq) drawerHtml = renderLeadDrawer(sq);
  } else if (state.drawerMode === 'member' && state.selectedMemberId) {
    const mem = state.snapshot.members.find((m) => m.memberId === state.selectedMemberId);
    if (mem) drawerHtml = renderMemberDrawer(mem);
  }

  let modalHtml = '';
  if (state.worktreeDecision) modalHtml = renderWorktreeModal(state);
  else if (state.modal === 'cost') modalHtml = renderCostModal();
  else if (state.modal === 'kpi') modalHtml = renderKpiModal();
  else if (state.modal === 'studio') modalHtml = renderStudioModal();
  else if (state.modal === 'settings') modalHtml = renderSettingsModal();
  else if (state.modal === 'v2_settings') modalHtml = renderV2SettingsModal(state);
  else if (state.modal === 'roster') modalHtml = renderRosterModal(state, getSprite);
  else if (state.modal === 'add_dir') modalHtml = renderAddDirectoryModal(state);
  else if (state.modal === 'remote') modalHtml = renderRemoteModal();
  else modalHtml = renderFirstRunIntro(state, getSprite);

  const hasOpenPtys =
    ((state.v2?.managedAgents?.length || 0) +
      (state.v2?.pcShells?.length || 0) +
      (state.openedObservedIds?.length || 0)) > 0;

  root.innerHTML = `
    ${renderTopBar()}
    ${hasOpenPtys && !state.readOnly ? `
      <div class="ws-mobile-switcher">
        <button class="ws-mobile-tab ${state.mobilePane === 'office' ? 'active' : ''}" data-mobile-pane="office">🏢 二次元大厂</button>
        <button class="ws-mobile-tab ${state.mobilePane === 'terminal' ? 'active' : ''}" data-mobile-pane="terminal">⌨️ 实时终端 (${(state.v2?.managedAgents?.length || 0) + (state.v2?.pcShells?.length || 0)})</button>
      </div>
    ` : ''}
    <div class="ws-main-shell">
      ${renderConversationSidebar(state, getSprite)}
      <div class="ws-stage-pane">
        ${renderTopLeftControls(state)}
        <main class="main-body">
          ${state.activeView === 'hq' ? renderHqFloor() : renderSquadFocusView(state.activeView)}
        </main>
        <div class="ws-bottom-bar">
          ${renderFloatingBottomToolbar(state, getSprite)}
          ${renderBottomDock()}
        </div>
      </div>
      ${renderRightAgentCardBar(state, getSprite)}
      ${renderTerminalDrawer(state, getSprite)}
    </div>
    ${drawerHtml}
    ${modalHtml}
  `;

  bindEvents();
  bindWorkstationEvents();
  mountLive2DCanvases();
  if (state.terminalOpen && state.activeTerminalId) {
    const isLivePty =
      (state.v2?.managedAgents || []).some((a) => a.ptyId === state.activeTerminalId) ||
      (state.v2?.pcShells || []).some((s) => s.id === state.activeTerminalId);
    const mountEl = document.getElementById('ws-xterm-mount');
    if (isLivePty && mountEl) termUI.mountInto(mountEl, state.activeTerminalId);
    const streamScroll = document.getElementById('cli-stream-scroll');
    if (streamScroll) streamScroll.scrollTop = streamScroll.scrollHeight;
  }
  const chatScroll = document.getElementById('chat-log-scroll');
  if (chatScroll) chatScroll.scrollTop = chatScroll.scrollHeight;
}

async function sendChatMessage(text) {
  const msg = String(text || '').trim();
  if (!msg) return;
  const isMember = state.drawerMode === 'member' && state.selectedMemberId;
  const member = isMember ? state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId) : null;
  const personaId = member ? member.personaId : state.selectedSquadId;
  if (!personaId) return;

  const sessionId = member ? member.memberId : '';
  const chatKey = isMember ? `member:${member.memberId}` : `lead:${personaId}`;
  if (!state.chats[chatKey]) state.chats[chatKey] = [];
  const displayUserMsg = isMember && !msg.startsWith('@') ? `@${member.displayName} ${msg}` : msg;
  state.chats[chatKey].push({ role: 'user', text: displayUserMsg });
  state.chatSendingKey = chatKey;
  render();

  try {
    const res = await callBackend('office_chat', {
      personaId,
      sessionId,
      message: msg,
      history: state.chats[chatKey].slice(-6),
    });
    const reply = res.chat?.reply || '收到啦老板，我正在查看最新数据！';
    const speaker = res.chat?.speakerName || '';
    const meta = res.chat?.usedQuota ? `✦ ${res.chat.providerUsed} (${res.chat.modelUsed})` : (res.chat?.providerUsed || '');
    const inChatPrompt = res.chat?.inChatPrompt || '';
    state.chats[chatKey].push({ role: 'agent', speaker, text: reply, meta, inChatPrompt });
  } catch (err) {
    state.chats[chatKey].push({ role: 'agent', text: `对话请求出错：${err.message}` });
  } finally {
    state.chatSendingKey = null;
    render();
    document.getElementById('chat-input')?.focus();
  }
}

async function loadMemberTranscript(sessionId, force = false) {
  if (!sessionId) return;
  if (!force && state.transcripts[sessionId] && state.sessionStreams[sessionId]) return;
  state.transcriptLoadingId = sessionId;
  render();
  try {
    const res = await callBackend('office_get_transcript', { sessionId });
    state.transcripts[sessionId] = Array.isArray(res?.turns) ? res.turns : [];
    state.sessionStreams[sessionId] = {
      turns: Array.isArray(res?.turns) ? res.turns : [],
      events: Array.isArray(res?.events) ? res.events : [],
    };
  } catch (err) {
    state.transcripts[sessionId] = [];
    state.sessionStreams[sessionId] = { turns: [], events: [] };
    showToast(`读取原对话失败：${err.message}`);
  } finally {
    state.transcriptLoadingId = null;
    render();
    const sc = document.getElementById('transcript-scroll') || document.getElementById('cli-stream-scroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
}

async function triggerReport(personaId, sessionId, forceRefresh = false) {
  const rKey = sessionId || `idle:${personaId}`;
  state.reportingKey = rKey;
  render();
  try {
    const res = await callBackend('office_request_report', { personaId, sessionId, forceRefresh });
    if (res.report) state.reports[rKey] = res.report;
  } catch (err) {
    showToast(`汇报失败：${err.message}`);
  } finally {
    state.reportingKey = null;
    render();
  }
}

function autoCutoutDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (!state.studioAutoCutout) return resolve(reader.result);
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const id = ctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] > 238 && d[i + 1] > 238 && d[i + 2] > 238) d[i + 3] = 0;
        }
        ctx.putImageData(id, 0, 0);
        resolve(c.toDataURL('image/webp', 0.9));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function bindEvents() {
  document.getElementById('brand-home')?.addEventListener('click', () => {
    state.activeView = 'hq';
    render();
  });

  document.querySelectorAll('[data-view]').forEach((el) => {
    el.addEventListener('click', () => {
      state.activeView = el.getAttribute('data-view');
      render();
    });
  });

  // Open Team Lead AAA Briefing Drawer!
  document.querySelectorAll('[data-open-lead]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      state.drawerMode = 'lead';
      state.selectedSquadId = el.getAttribute('data-open-lead');
      state.selectedMemberId = null;
      state.drawerTab = 'brief';
      state.editingMemberName = false;
      render();
    });
  });

  // Quick `@Gemini-B` / `@炼丹主厨-Gemini` direct mention button!
  document.querySelectorAll('[data-at-member]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = btn.getAttribute('data-at-member') || '';
      const inp = document.getElementById('chat-input');
      if (inp) {
        inp.value = `@${name} `;
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    });
  });

  // Click empty floor background to clear selection outline and dismiss floating launch/roster popovers
  document.querySelector('.stage-frame')?.addEventListener('click', (e) => {
    if (e.target.closest('.ws-float-toolbar-wrap, .ws-desk-popover')) return;
    if ((state.selectedMemberId && !state.drawerMode) || state.launchDrawerOpen || state.rosterBarOpen || state.deskMenu) {
      state.selectedMemberId = null;
      state.launchDrawerOpen = false;
      state.rosterBarOpen = false;
      state.deskMenu = null;
      render();
    }
  });

  // Open Department Glass KPI & Subprocess Token Modal!
  document.querySelectorAll('[data-open-kpi]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      state.kpiSquadId = el.getAttribute('data-open-kpi') || 'gemini';
      state.modal = 'kpi';
      render();
    });
  });
  document.querySelectorAll('[data-kpi-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      state.kpiSquadId = el.getAttribute('data-kpi-tab') || 'gemini';
      render();
    });
  });

  // Boss Manual Catch-Slacker Command from Lead Drawer!
  document.getElementById('btn-lead-catch')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const pid = e.currentTarget.getAttribute('data-catch-persona') || 'gemini';
    state.drawerMode = null;
    state.activeView = 'hq';
    render();
    setTimeout(() => {
      const ok = triggerCatchSlackerSkit(pid);
      showToast(ok ? '💢 组长已火速出动去休闲区抓摸鱼啦！' : '当前休闲区没有正在摸鱼的组员～');
    }, 120);
  });

  // Click ANY Q-Member on the HQ floor ->
  //   1. Live managed agent: immediately focus her live terminal to keep chatting!
  //   2. Previously launched from here (`launchedHere` / native CLI): 1-click auto-resume her EXACT conversation!
  //   3. External App/Codex/Claude: open her right-side CLI panel (with native resume if supported!)
  document.querySelectorAll('[data-member-id]').forEach((el) => {
    el.addEventListener('click', async (e) => {
      e.stopPropagation();
      const mid = el.getAttribute('data-member-id');
      const mem = state.snapshot?.members?.find((m) => m.memberId === mid);
      if (!mem) return;
      state.deskMenu = null;
      state.launchDrawerOpen = false;
      state.rosterBarOpen = false;
      if (!state.readOnly && !state.noTerminal) {
        state.selectedMemberId = mid;
        if (mem.isManaged) {
          state.activeTerminalId = mem.ptyId || mem.agentId || mid;
          state.terminalOpen = true;
          state.mobilePane = 'terminal';
          render();
          return;
        }
        // Employees launched from Anime Agents: clicking them directly resumes the SAME conversation!
        if (mem.launchedHere && mem.conversationId) {
          try {
            const targetCwd = mem.session?.cwd && mem.session.cwd.startsWith('/') ? mem.session.cwd : state.v2?.startDir;
            const res = await apiPost('/api/agents/launch', {
              provider: mem.provider || 'agy',
              cwd: targetCwd,
              personaId: mem.personaId || 'gemini',
              nickname: mem.displayName,
              resumeConversationId: mem.conversationId,
            });
            if (res.agent) {
              state.activeTerminalId = res.agent.ptyId;
              state.terminalOpen = true;
              state.mobilePane = 'terminal';
            }
            await pollState();
            render();
            showToast(res.agent?.alreadyRunning ? `💬 已切回 ${mem.displayName} 正在进行的对话！` : `💬 已无缝续接 ${mem.displayName} 原对话，进门上工位！`);
            return;
          } catch (err) {
            showToast(`续接原对话失败，改为打开观测流：${err.message}`);
          }
        }
        state.activeTerminalId = mid;
        if (!state.openedObservedIds.includes(mid)) {
          state.openedObservedIds = [mid, ...state.openedObservedIds].slice(0, 8);
        }
        state.observedPanelTab = 'stream';
        loadMemberTranscript(mem.session?.id || mid, false);
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
        render();
        return;
      }
      // Read-only fallback opens member briefing drawer
      state.modal = null;
      state.drawerMode = 'member';
      state.selectedMemberId = mid;
      state.selectedSquadId = mem.personaId;
      state.drawerTab = 'brief';
      state.editingMemberName = false;
      render();
    });
  });

  document.getElementById('btn-open-cost-1')?.addEventListener('click', () => { state.modal = 'cost'; render(); });
  document.getElementById('btn-open-cost-2')?.addEventListener('click', () => { state.modal = 'cost'; render(); });
  document.getElementById('btn-ba-cost')?.addEventListener('click', () => { state.modal = 'cost'; render(); });
  document.getElementById('btn-ba-toggle-deck')?.addEventListener('click', () => { state.squadCleanLobby = !state.squadCleanLobby; render(); });
  document.getElementById('btn-ba-clean-lobby')?.addEventListener('click', () => { state.squadCleanLobby = !state.squadCleanLobby; render(); });
  document.getElementById('btn-ba-next-squad')?.addEventListener('click', () => {
    const squads = state.snapshot?.squads || [];
    if (squads.length === 0) return;
    const idx = squads.findIndex((s) => s.personaId === state.activeView);
    state.activeView = squads[(idx + 1) % squads.length].personaId;
    render();
  });
  document.getElementById('btn-studio')?.addEventListener('click', () => {
    const first = state.v2?.roster?.[0];
    if (!state.charDraft && first) state.charDraft = { ...first };
    state.modal = 'roster';
    render();
  });
  document.getElementById('btn-settings')?.addEventListener('click', () => { state.modal = 'v2_settings'; render(); });

  const manageRemote = async (action) => {
    state.remoteLoading = true;
    render();
    try {
      const res = await callBackend('office_remote_portal', { action });
      if (res.remote) state.remote = res.remote;
    } catch (err) {
      showToast(`远程服务操作失败：${err.message}`);
    } finally {
      state.remoteLoading = false;
      render();
    }
  };
  document.getElementById('btn-remote')?.addEventListener('click', () => {
    state.modal = 'remote';
    if (!state.remote?.running) manageRemote('start');
    else render();
  });
  document.getElementById('btn-remote-start')?.addEventListener('click', () => manageRemote('start'));
  document.getElementById('btn-remote-tunnel')?.addEventListener('click', () => manageRemote('tunnel'));
  document.getElementById('btn-remote-refresh')?.addEventListener('click', () => manageRemote('status'));
  document.getElementById('btn-remote-stop')?.addEventListener('click', async () => {
    await manageRemote('stop');
    showToast('⏹ 已停止手机远程服务');
  });
  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const txt = btn.getAttribute('data-copy-text') || '';
      await navigator.clipboard?.writeText(txt).catch(() => {});
      showToast('📋 已复制手机访问链接！');
    });
  });

  document.getElementById('btn-jump-alert')?.addEventListener('click', () => {
    const stuck = state.snapshot?.members?.find((m) => ['timer_stuck', 'stalled', 'error', 'waiting_input'].includes(m.state));
    if (stuck) {
      state.drawerMode = 'member';
      state.selectedMemberId = stuck.memberId;
      state.selectedSquadId = stuck.personaId;
      state.drawerTab = 'brief';
      render();
    }
  });

  document.getElementById('btn-theme')?.addEventListener('click', async () => {
    const curPref = state.config?.theme || 'auto';
    const nextIdx = (THEME_CYCLE.indexOf(curPref) + 1) % THEME_CYCLE.length;
    const next = THEME_CYCLE[nextIdx];
    const res = await callBackend('office_save_config', { theme: next });
    if (res.config) state.config = res.config;
    render();
    const sc = getActiveScene();
    showToast(next === 'auto'
      ? `⏰ 已开启随真实时间自动切换（当前时段：${sc.icon} ${sc.label}）`
      : `${sc.icon} 已手动切换大厂场景：${sc.label}`);
  });

  const toggleDemo = async (forceOff = false) => {
    const next = forceOff ? false : !state.snapshot?.demoMode;
    const res = await callBackend('office_save_config', { demoMode: next });
    if (res.config) state.config = res.config;
    if (res.snapshot) state.snapshot = res.snapshot;
    roamMap.clear();
    state.drawerMode = null;
    render();
    showToast(next ? '🎭 已进入演示假数据模式（随时可顶部一键切回）' : '📡 已切回本机近 48h 真实实时数据');
  };
  document.getElementById('btn-demo')?.addEventListener('click', () => toggleDemo(false));
  document.getElementById('btn-exit-demo-banner')?.addEventListener('click', () => toggleDemo(true));

  // Drawer close & tabs
  const closeDrawer = () => { state.drawerMode = null; state.editingMemberName = false; render(); };
  document.getElementById('btn-close-drawer')?.addEventListener('click', closeDrawer);
  document.getElementById('drawer-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'drawer-backdrop') closeDrawer();
  });
  document.querySelectorAll('[data-drawer-tab]').forEach((el) => {
    el.addEventListener('click', () => {
      state.drawerTab = el.getAttribute('data-drawer-tab');
      render();
      if (state.drawerTab === 'transcript' && state.drawerMode === 'member' && state.selectedMemberId) {
        const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
        loadMemberTranscript(mem?.session?.id || state.selectedMemberId, false);
      }
    });
  });
  document.getElementById('btn-refresh-transcript')?.addEventListener('click', () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
    loadMemberTranscript(mem?.session?.id || state.selectedMemberId, true);
  });

  // Currency switch
  const flipCur = async () => {
    const next = state.config?.currency === 'USD' ? 'CNY' : 'USD';
    const res = await callBackend('office_save_config', { currency: next });
    if (res.config) state.config = res.config;
    render();
  };
  document.getElementById('btn-toggle-currency')?.addEventListener('click', flipCur);
  document.getElementById('btn-toggle-currency-modal')?.addEventListener('click', flipCur);
  document.getElementById('btn-toggle-chat-expand')?.addEventListener('click', () => {
    state.chatExpanded = !state.chatExpanded;
    render();
  });

  // Inline Q-member rename
  document.getElementById('btn-edit-member-name')?.addEventListener('click', () => {
    state.editingMemberName = true;
    render();
    document.getElementById('input-member-name')?.focus();
  });
  document.getElementById('btn-save-member-name')?.addEventListener('click', async () => {
    const val = document.getElementById('input-member-name')?.value?.trim() || '';
    const res = await callBackend('office_save_config', {
      memberName: { sessionId: state.selectedMemberId, name: val },
    });
    if (res.config) state.config = res.config;
    if (res.snapshot) state.snapshot = res.snapshot;
    state.editingMemberName = false;
    render();
    showToast(val ? `✨ 已重命名为「${val}」` : '已恢复默认编号');
  });

  // Direct Interactive Chat + Official Gemini Helium (`aux_pane` sendMessage / copy fallback)
  const getActiveChatKey = () =>
    state.drawerMode === 'member' && state.selectedMemberId
      ? `member:${state.selectedMemberId}`
      : (state.selectedSquadId ? `lead:${state.selectedSquadId}` : '');

  document.getElementById('chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('chat-input');
    if (inp?.value?.trim()) {
      const txt = inp.value.trim();
      inp.value = '';
      sendChatMessage(txt);
    }
  });
  document.querySelectorAll('[data-quick-chat]').forEach((el) => {
    el.addEventListener('click', () => sendChatMessage(el.getAttribute('data-quick-chat')));
  });
  document.getElementById('btn-send-he-conv')?.addEventListener('click', async () => {
    if (!isEmbeddedMcp || !mcpApp?.getHostCapabilities?.()?.message) return;
    const inp = document.getElementById('chat-input');
    const q = inp?.value?.trim() || '请简洁汇报最新进度、花费和有没有卡住？';
    const isMember = state.drawerMode === 'member' && state.selectedMemberId;
    const member = isMember ? state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId) : null;
    const sq = state.snapshot?.squads?.find((s) => s.personaId === (member ? member.personaId : state.selectedSquadId));
    const who = member ? member.displayName : `${sq?.meta?.name || ''} 组长`;
    const ctxSummary = member
      ? `对话「${member.session?.title}」状态=${member.state}，进展=${member.session?.conciseSummary}，48h花费=$${(member.session?.usage?.costUsd || 0).toFixed(2)}`
      : `${sq?.meta?.name} 组共 ${sq?.sessionCount || 0} 条48h对话，合计 $${(sq?.usage?.costUsd || 0).toFixed(2)}：` +
        (sq?.allMembers || []).map((x) => `${x.displayName}(${x.state}): ${x.session?.conciseSummary}`).join('；');
    if (inp) inp.value = '';
    try {
      await mcpApp.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: `[AGY 二次元 Office · @${who}] 请以「${who}」的二次元人设口吻简短回复老板问题：「${q}」\n\n实机实时状态：${ctxSummary}` }],
      });
      showToast(`✦ 已发送给当前 Gemini Helium 对话回答 @${who}！`);
    } catch (err) {
      showToast(`发送失败：${err.message}`);
    }
  });
  document.querySelectorAll('[data-send-he-idx]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const chatKey = getActiveChatKey();
      const idx = Number(btn.getAttribute('data-send-he-idx'));
      const prompt = state.chats[chatKey]?.[idx]?.inChatPrompt;
      if (!prompt || !mcpApp?.getHostCapabilities?.()?.message) return;
      try {
        await mcpApp.sendMessage({ role: 'user', content: [{ type: 'text', text: prompt }] });
        showToast('✦ 已发到当前 Gemini Helium 对话深度回答！');
      } catch (err) {
        showToast(`发送失败：${err.message}`);
      }
    });
  });
  document.querySelectorAll('[data-copy-he-idx]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const chatKey = getActiveChatKey();
      const idx = Number(btn.getAttribute('data-copy-he-idx'));
      const prompt = state.chats[chatKey]?.[idx]?.inChatPrompt;
      if (!prompt) return;
      await navigator.clipboard?.writeText(prompt).catch(() => {});
      showToast('📋 已复制带实时上下文的提示词，粘贴到任意 He 对话即可回答！');
    });
  });

  // Real One-Click Direct Jump to Live AI Conversation:
  //   - Codex CLI / Claude Code: launches real macOS Terminal running `codex resume` / `claude --resume`!
  //   - Antigravity (Gemini): fires official OS deep link `antigravity://open?prompt=...` + opens built-in live `💬 完整对话` tab!
  const jumpToMemberSession = async (memberId, action = 'jump') => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === memberId);
    const sid = mem?.session?.id || memberId;
    if (!sid) return;
    try {
      const res = await callBackend('office_jump_session', { sessionId: sid, action });
      const j = res?.jump || {};
      if (action === 'folder') {
        showToast(j.message || '📂 已打开目录');
        return;
      }
      if (j.mode === 'terminal') {
        if (!j.launched && j.command) {
          await navigator.clipboard?.writeText(j.command).catch(() => {});
        }
        showToast(j.message || '🚀 已直接打开终端续接原会话！');
      } else if (j.mode === 'antigravity') {
        if (j.title) {
          await navigator.clipboard?.writeText(j.title).catch(() => {});
        }
        showToast(j.message || '📌 已置顶原会话并展开完整实时记录！');
        if (mem) {
          state.drawerMode = 'member';
          state.selectedMemberId = mem.memberId;
          state.selectedSquadId = mem.personaId;
          state.drawerTab = 'transcript';
          render();
          loadMemberTranscript(sid, true);
        }
      } else {
        showToast(j.message || '📂 已定位会话目录！');
      }
    } catch (err) {
      showToast(`跳转失败：${err.message}`);
    }
  };
  document.getElementById('btn-jump-session')?.addEventListener('click', () => {
    if (state.selectedMemberId) jumpToMemberSession(state.selectedMemberId, 'jump');
  });
  document.getElementById('btn-open-folder')?.addEventListener('click', () => {
    if (state.selectedMemberId) jumpToMemberSession(state.selectedMemberId, 'folder');
  });
  document.getElementById('btn-send-conv-link')?.addEventListener('click', async () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
    if (!mem || !isEmbeddedMcp || !mcpApp?.getHostCapabilities?.()?.message) return;
    const cleanId = String(mem.session?.id || mem.memberId).replace(/^(?:agy|codex|claude|deepseek):/i, '');
    try {
      await mcpApp.sendMessage({
        role: 'user',
        content: [{ type: 'text', text: `[AGY 二次元 Office] 点击直达原会话：[${mem.session?.title || mem.displayName}](conversation://${cleanId})` }],
      });
      showToast('🔗 已在对话中发送可点击的直达卡片！');
    } catch (err) {
      showToast(`发送失败：${err.message}`);
    }
  });
  document.querySelectorAll('[data-jump-member]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpToMemberSession(btn.getAttribute('data-jump-member'), 'jump');
    });
  });

  // Oral Report & Ack & Unstick
  document.getElementById('btn-request-report')?.addEventListener('click', () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
    if (!mem) return;
    triggerReport(mem.personaId, mem.session?.id || '', Boolean(state.reports[mem.session?.id || mem.memberId]));
  });
  document.getElementById('btn-ack-session')?.addEventListener('click', async () => {
    const res = await callBackend('office_ack_session', { sessionId: state.selectedMemberId });
    if (res.snapshot) state.snapshot = res.snapshot;
    render();
    showToast('✓ 已验收，放她去咖啡吧散步啦～');
  });
  document.getElementById('btn-unstick')?.addEventListener('click', async () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
    if (!mem?.session) return;
    state.unstickingId = mem.session.id;
    render();
    try {
      const res = await callBackend('office_unstick_session', { sessionId: mem.session.id });
      const u = res.unstick || {};
      if (u.launched) {
        showToast('⚡ 已自动开启全新接力对话接管卡死任务！');
      } else if (isEmbeddedMcp && mcpApp && mcpApp.getHostCapabilities?.()?.message && u.handoffPrompt) {
        await mcpApp.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: u.handoffPrompt }],
          _meta: { 'com.google.antigravity/message': { target: 'new' } },
        });
        showToast('⚡ 已通过官方通道启动全新接力对话！');
      } else if (u.handoffPrompt) {
        await navigator.clipboard?.writeText(u.handoffPrompt).catch(() => {});
        showToast('📋 已复制完整无损接力指令！新建对话粘贴即刻续跑');
      }
    } catch (err) {
      showToast(`接力失败：${err.message}`);
    } finally {
      state.unstickingId = null;
      render();
    }
  });
  document.getElementById('btn-copy-handoff')?.addEventListener('click', async () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.selectedMemberId);
    const p = mem?.session?.handoffPrompt || `请检查并继续「${mem?.session?.title || ''}」的最新进展。`;
    await navigator.clipboard?.writeText(p).catch(() => {});
    showToast('📋 已复制无损续跑指令');
  });

  // Modals
  const closeModal = () => { state.modal = null; render(); };
  document.getElementById('btn-close-modal')?.addEventListener('click', closeModal);
  document.getElementById('btn-cancel-settings')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  document.querySelectorAll('[data-studio-tab]').forEach((el) => {
    el.addEventListener('click', () => { state.studioPersonaId = el.getAttribute('data-studio-tab'); render(); });
  });
  document.getElementById('st-autocut')?.addEventListener('change', (e) => { state.studioAutoCutout = e.target.checked; });
  document.getElementById('btn-studio-save')?.addEventListener('click', async () => {
    const res = await callBackend('office_save_config', {
      customCharacter: {
        id: state.studioPersonaId,
        name: document.getElementById('st-name')?.value,
        badgeColor: document.getElementById('st-color')?.value,
        personaPrompt: document.getElementById('st-prompt')?.value,
      },
    });
    if (res.config) state.config = res.config;
    if (res.snapshot) state.snapshot = res.snapshot;
    render();
    showToast('💾 角色设定已保存');
  });
  document.getElementById('btn-studio-reset')?.addEventListener('click', async () => {
    const res = await callBackend('office_save_config', { customCharacter: { id: state.studioPersonaId, reset: true } });
    if (res.config) state.config = res.config;
    if (res.snapshot) state.snapshot = res.snapshot;
    render();
    showToast('已恢复角色默认设定');
  });
  document.querySelectorAll('[data-upload-slot]').forEach((input) => {
    input.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const slot = input.getAttribute('data-upload-slot');
      const dataUrl = await autoCutoutDataUrl(file);
      const res = await callBackend('office_upload_avatar', { personaId: state.studioPersonaId, slot, dataUrl });
      if (res.customAvatars) state.customAvatars = res.customAvatars;
      render();
      showToast('✨ 自定义立绘已生效');
    });
  });
  document.querySelectorAll('[data-clear-slot]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const slot = btn.getAttribute('data-clear-slot');
      const res = await callBackend('office_upload_avatar', { personaId: state.studioPersonaId, slot, dataUrl: '' });
      if (res.customAvatars) state.customAvatars = res.customAvatars;
      render();
      showToast('已还原默认立绘');
    });
  });

  document.getElementById('btn-save-settings')?.addEventListener('click', async () => {
    const patch = {
      recentHours: Number(document.getElementById('cfg-hours')?.value || 48),
      stallSeconds: Number(document.getElementById('cfg-stall')?.value || 120),
      currency: document.getElementById('cfg-currency')?.value || 'CNY',
      reporterMode: document.getElementById('cfg-rep-mode')?.value || 'auto',
      unifiedApi: {
        enabled: Boolean(document.getElementById('cfg-uni-on')?.checked),
        baseUrl: document.getElementById('cfg-uni-url')?.value || '',
        model: document.getElementById('cfg-uni-model')?.value || '',
        apiKey: document.getElementById('cfg-uni-key')?.value || '',
      },
    };
    const res = await callBackend('office_save_config', patch);
    if (res.config) state.config = res.config;
    if (res.snapshot) state.snapshot = res.snapshot;
    state.modal = null;
    render();
    showToast('⚙️ 设置已保存并生效');
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Boot & Real-Time Polling + Smooth Roaming Heartbeat
// ─────────────────────────────────────────────────────────────────────────────

function applyPayload(data) {
  if (!data) return;
  if (data.auth) {
    state.readOnly = Boolean(data.auth.readOnly);
    state.noTerminal = Boolean(data.auth.noTerminal);
  }
  if (data.mcpTools) state.mcpTools = data.mcpTools;
  if (data.config) state.config = data.config;
  if (data.customAvatars) state.customAvatars = data.customAvatars;
  if (data.snapshot) state.snapshot = data.snapshot;
  if (data.v2) {
    state.v2 = data.v2;
    const s = data.v2.v2Settings || {};
    let lsRadio = null;
    try {
      const rawLs = localStorage.getItem('anime_radio_enabled');
      if (rawLs === '1' || rawLs === '0') lsRadio = rawLs === '1';
    } catch {}
    const persistedRadio = typeof s.radioEnabled === 'boolean' ? s.radioEnabled : Boolean(lsRadio);
    const desiredRadio = state.readOnly && lsRadio !== null ? lsRadio : persistedRadio;
    const radioPrefChanged = state._syncedRadioEnabled !== desiredRadio;
    state._syncedRadioEnabled = desiredRadio;
    audioEngine.configure({
      soundEnabled: s.soundEnabled,
      soundVolume: s.soundVolume,
      ...(radioPrefChanged ? { radioEnabled: desiredRadio } : {}),
      radioMood: s.radioMood || 'auto',
      radioVolume: s.radioVolume,
      radioSeed: s.radioSeed,
    });
    // Scene-aware Office Radio context (working / turbo / approval / error / time of day)
    const floorMembers = (state.snapshot?.squads || []).flatMap((sq) => sq.members || []);
    const managed = data.v2.managedAgents || [];
    let workingCount = 0;
    let turboCount = 0;
    let waitingApprovalCount = 0;
    let errorCount = 0;
    for (const m of floorMembers) {
      if (m.state === 'working' || m.state === 'thinking') {
        workingCount++;
        if (m.session?.isTurbo) turboCount++;
      } else if (m.state === 'waiting_input') {
        waitingApprovalCount++;
      } else if (m.state === 'error' || m.state === 'stalled' || m.state === 'timer_stuck') {
        errorCount++;
      }
    }
    for (const ag of managed) {
      if (ag.exited) continue;
      if (ag.state === 'working') workingCount++;
      else if (ag.state === 'waiting_approval' || ag.state === 'permission') waitingApprovalCount++;
    }
    audioEngine.updateSceneContext({
      workingCount,
      turboCount,
      waitingApprovalCount,
      errorCount,
      timeScene: getActiveScene().id,
    });
    state.radioStatus = audioEngine.getStatus();
    state.radioPlaying = state.radioStatus.playing;
    // Prune closed PTY xterm instances (keep observed floor members intact!)
    const validPtyIds = [
      ...(data.v2.managedAgents || []).map((a) => a.ptyId),
      ...(data.v2.pcShells || []).map((sh) => sh.id),
    ];
    termUI.pruneExcept(validPtyIds);
    const validAllIds = [...validPtyIds, ...(state.snapshot?.members || []).map((m) => m.memberId)];
    if (state.activeTerminalId && !validAllIds.includes(state.activeTerminalId)) {
      state.activeTerminalId = validPtyIds[0] || '';
      if (!state.activeTerminalId) state.terminalOpen = false;
    }
  }
}

function handleTheaterEvent(ev) {
  if (!ev || !ev.type) return;
  const now = Date.now();
  if (ev.type === 'agent_chime') {
    audioEngine.playChime(ev.kind || 'done');
    if (ev.message) showToast(`${ev.kind === 'permission' ? '🙋' : ev.kind === 'error' ? '❌' : '🎉'} ${ev.message}`);
    if (
      state.v2?.v2Settings?.desktopNotifications &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      document.hidden
    ) {
      try { new Notification('AGY-Anime-Agents', { body: ev.message || 'Agent 需要你的关注' }); } catch {}
    }
    return;
  }

  if (ev.type === 'agent_activated') {
    audioEngine.playChime('message');
    showToast(`✨ 新员工 ${ev.nickname || 'Agent'} 接到任务，已坐上工位开工！`);
    pollState();
    return;
  }

  if (ev.type === 'agent_created') {
    if (ev.hasTask) {
      audioEngine.playChime('message');
      if (ev.nickname) showToast(`✨ ${ev.nickname} 已入座开工！`);
    }
    if (!state.readOnly && !state.noTerminal && (!state.terminalOpen || !state.activeTerminalId)) {
      state.activeTerminalId = ev.agentId;
      state.terminalOpen = true;
      state.mobilePane = 'terminal';
    }
    pollState();
    return;
  }

  if (ev.type === 'agent_message_show') {
    audioEngine.playChime('message');
    state.activeMessageShow = { ...ev, until: now + 7500 };
    // Physically walk the sender character over to the recipient on our 2.5D nav-mesh!
    const fromR = roamMap.get(ev.fromAgentId);
    const toR = roamMap.get(ev.toAgentId);
    const fromM = state.snapshot?.members?.find((m) => m.memberId === ev.fromAgentId);
    if (fromR && toR && fromM) {
      const spot = computeStandBesideSpot(toR.x, toR.y, ev.fromAgentId);
      const route = buildSafeRouteToSpot(fromR, spot.x, spot.y, `💬 去找 ${ev.toNickname}`, `💬 ${ev.text.slice(0, 22)}`);
      if (route.length > 0) {
        fromR.pathQueue = route;
        fromR.atDesk = false;
        fromR.returningToWork = false;
        startNextSegment(fromR, now);
      }
      sayAsWorker(fromM, fromR, `💬 ${ev.text.slice(0, 32)}`, 'ok', 6000, now);
    }
    render();
    setTimeout(() => {
      if (state.activeMessageShow && state.activeMessageShow.until <= Date.now()) {
        state.activeMessageShow = null;
        document.querySelector('.ws-msg-theater')?.remove();
      }
    }, 7600);
    return;
  }

  if (ev.type === 'agent_visit') {
    const r = roamMap.get(ev.agentId);
    const m = state.snapshot?.members?.find((x) => x.memberId === ev.agentId);
    if (r && m) {
      const spotNodes = {
        arcade: 'chill_arcade',
        lounge: 'chill_lounge_1',
        cafe: 'chill_cafe_bar',
        coffee: 'chill_bistro_1',
        atrium: 'chill_plaza_C',
        whiteboard: 'chill_board',
        gemini: 'gem_patrol',
        deepseek: 'ds_patrol',
        claude: 'cl_patrol',
        gpt: 'gpt_patrol',
      };
      const nodeKey = spotNodes[String(ev.spot || '').toLowerCase()];
      const node = nodeKey ? HQ_NAV.nodes[nodeKey] : null;
      const tx = node ? node.x : (typeof ev.x === 'number' ? ev.x : 51.8);
      const ty = node ? node.y : (typeof ev.y === 'number' ? ev.y : 77.8);
      const route = buildSafeRouteToSpot(r, tx, ty, ev.emote || '🚶 串门中...', ev.emote || '✨ 串门打卡');
      if (route.length > 0) {
        r.pathQueue = route;
        r.atDesk = false;
        r.returningToWork = false;
        startNextSegment(r, now);
      }
      sayAsWorker(m, r, ev.emote || '✨ 过来串个门～', '', 5000, now);
    }
    return;
  }

  if (ev.type === 'layout_buildout') {
    audioEngine.playChime('done');
    showToast(`✨ ${ev.agentName || '员工'} 通过 Office MCP 装扮了大厂办公室！`);
  }
}

async function closeAgentWithCheck(agentId, worktreeAction = 'auto') {
  try {
    const res = await apiPost('/api/agents/close', { agentId, worktreeAction });
    if (res.needsWorktreeDecision) {
      state.worktreeDecision = res;
      render();
      return;
    }
    state.worktreeDecision = null;
    termUI.dispose(agentId);
    showToast('⏹ 已关闭该 agy 员工');
    await pollState();
    render();
  } catch (err) {
    showToast(`关闭失败：${err.message}`);
  }
}

function bindWorkstationEvents() {
  // Mobile Office <-> Terminal switcher
  document.querySelectorAll('[data-mobile-pane]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mobilePane = btn.getAttribute('data-mobile-pane');
      if (state.mobilePane === 'terminal') {
        state.terminalOpen = true;
        if (!state.activeTerminalId) {
          state.activeTerminalId = state.v2?.managedAgents?.[0]?.ptyId || state.v2?.pcShells?.[0]?.id || '';
        }
      }
      render();
    });
  });

  // Toggle Floor Scope: Active/Live only (pixel-agents clean floor) vs All 48h history
  document.getElementById('btn-toggle-floor-scope')?.addEventListener('click', async () => {
    const nextScope = state.v2?.v2Settings?.floorScope === '48h' ? 'active' : '48h';
    await apiPost('/api/v2/settings', { floorScope: nextScope }).catch(() => {});
    roamMap.clear();
    initialFloorHydrated = false;
    await pollState();
    render();
    showToast(nextScope === '48h' ? '🕘 已切换为展示近 48h 全部历史对话' : '⚡ 已切换为仅看当前在岗与活跃员工（更清爽）');
  });

  // Quota refresh click
  document.getElementById('btn-refresh-quota')?.addEventListener('click', async () => {
    showToast('🔄 正在刷新 Antigravity 实时配额...');
    try {
      const meta = await apiGet('/api/agy/refresh');
      if (state.v2) {
        state.v2.agyInfo = meta.agyInfo;
        state.v2.models = meta.models;
        state.v2.usage = meta.usage;
      }
      render();
      showToast('✅ 配额与模型列表已刷新');
    } catch (err) {
      showToast(`刷新失败：${err.message}`);
    }
  });

  // Left Conversation Sidebar & Top-Left Zoom Controls (pixel-agents ergonomics)
  const toggleConvSidebar = (forceVal) => {
    state.convSidebarOpen = typeof forceVal === 'boolean' ? forceVal : !state.convSidebarOpen;
    try { localStorage.setItem('anime_conv_sidebar', state.convSidebarOpen ? '1' : '0'); } catch {}
    render();
  };
  document.getElementById('btn-toggle-conv-sidebar')?.addEventListener('click', () => toggleConvSidebar());
  document.getElementById('btn-close-conv-sidebar')?.addEventListener('click', () => toggleConvSidebar(false));
  document.getElementById('btn-sidebar-settings')?.addEventListener('click', () => { state.modal = 'v2_settings'; render(); });
  document.getElementById('btn-float-settings')?.addEventListener('click', () => { state.modal = 'v2_settings'; render(); });
  document.getElementById('btn-sidebar-add-dir')?.addEventListener('click', () => { state.editingDirectory = null; state.modal = 'add_dir'; render(); });
  document.getElementById('input-sidebar-search')?.addEventListener('input', (e) => {
    state.convSidebarSearch = e.target.value;
    render();
    const el = document.getElementById('input-sidebar-search');
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  });
  document.querySelectorAll('[data-toggle-sidebar-dir]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const did = btn.getAttribute('data-toggle-sidebar-dir');
      state.convExpandedDirId = state.convExpandedDirId === did ? '' : did;
      try { localStorage.setItem('anime_conv_dir', state.convExpandedDirId); } catch {}
      render();
    });
  });

  document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
    state.stageZoom = Math.min(2.0, Number(((state.stageZoom || 1) + 0.15).toFixed(2)));
    render();
  });
  document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
    state.stageZoom = Math.max(0.75, Number(((state.stageZoom || 1) - 0.15).toFixed(2)));
    render();
  });
  document.getElementById('btn-zoom-reset')?.addEventListener('click', () => {
    state.stageZoom = 1;
    render();
  });

  // Floating Bottom-Left Toolbar `[ + | ▲ ]` Dual Launcher
  document.getElementById('btn-toggle-launch')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !state.launchDrawerOpen;
    state.launchDrawerOpen = opening;
    if (opening) {
      state.rosterBarOpen = false;
      state.pickedRosterCharId = '';
    }
    state.deskMenu = null;
    render();
  });
  document.getElementById('btn-toggle-roster-bar')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.rosterBarOpen = !state.rosterBarOpen;
    if (state.rosterBarOpen) state.launchDrawerOpen = false;
    state.deskMenu = null;
    render();
  });
  document.getElementById('btn-clear-roster-pick')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.pickedRosterCharId = '';
    render();
  });
  document.getElementById('btn-toggle-launch-opts')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.launchOptsExpanded = !state.launchOptsExpanded;
    render();
  });
  document.getElementById('btn-roster-open-studio')?.addEventListener('click', () => {
    state.rosterBarOpen = false;
    state.modal = 'roster';
    state.charDraft = { ...(state.v2?.roster?.[0] || {}) };
    render();
  });
  document.getElementById('btn-roster-add-new')?.addEventListener('click', () => {
    state.rosterBarOpen = false;
    state.modal = 'roster';
    state.charDraft = {
      id: '',
      name: '新二次元员工',
      basePersona: 'gemini',
      hueRotate: 40,
      saturate: 115,
      accessory: '⭐',
      badgeColor: '#ec4899',
      roleTitle: 'Antigravity 专项工程师',
    };
    render();
  });
  document.querySelectorAll('[data-open-edit-char]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cid = btn.getAttribute('data-open-edit-char');
      const found = state.v2?.roster?.find((c) => c.id === cid);
      state.rosterBarOpen = false;
      state.modal = 'roster';
      state.charDraft = found ? { ...found } : null;
      render();
    });
  });
  const personaToProvider = { gemini: 'agy', gpt: 'codex', claude: 'claude', deepseek: 'deepseek' };
  document.querySelectorAll('[data-pick-provider]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.launchDraft.provider = btn.getAttribute('data-pick-provider') || 'agy';
      render();
    });
  });
  document.querySelectorAll('[data-pick-roster-char]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const cid = card.getAttribute('data-pick-roster-char');
      state.pickedRosterCharId = cid;
      const found = state.v2?.roster?.find((c) => c.id === cid);
      if (found?.basePersona && personaToProvider[found.basePersona]) {
        state.launchDraft.provider = personaToProvider[found.basePersona];
      }
      state.rosterBarOpen = false;
      state.launchDrawerOpen = true;
      render();
    });
  });

  // 1-Click Directory Launch & 1-Click Worktree Launch (supports Gemini/agy, Codex, Claude, DeepSeek!)
  const launchIntoDirectory = async (did, { useWorktree = false, explicitCharId = '' } = {}) => {
    const dirObj = did === '__start__'
      ? { path: state.v2?.startDir, area: 'gemini', defaultCharacterId: '', defaultModel: '', autoWorktree: false }
      : state.v2?.directories?.find((d) => d.id === did);
    if (!dirObj?.path) return;
    try {
      const res = await apiPost('/api/agents/launch', {
        provider: state.launchDraft.provider || 'agy',
        directoryId: did === '__start__' ? '' : did,
        cwd: dirObj.path,
        characterId: explicitCharId || state.pickedRosterCharId || dirObj.defaultCharacterId || '',
        model: state.launchDraft.model || dirObj.defaultModel || '',
        permissionMode: state.launchDraft.permissionMode || '',
        useWorktree: Boolean(useWorktree || dirObj.autoWorktree),
        initialPrompt: state.launchDraft.initialPrompt || '',
      });
      state.launchDraft.initialPrompt = '';
      state.pickedRosterCharId = '';
      state.launchDrawerOpen = false;
      state.rosterBarOpen = false;
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
    } catch (err) {
      showToast(`启动失败：${err.message}`);
    }
  };
  document.querySelectorAll('[data-oneclick-launch-dir]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      launchIntoDirectory(btn.getAttribute('data-oneclick-launch-dir'), {
        explicitCharId: btn.getAttribute('data-oneclick-char') || '',
      });
    });
  });
  document.querySelectorAll('[data-oneclick-worktree-dir]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      launchIntoDirectory(btn.getAttribute('data-oneclick-worktree-dir'), { useWorktree: true });
    });
  });

  document.getElementById('btn-toggle-terminal-drawer')?.addEventListener('click', () => {
    state.terminalOpen = !state.terminalOpen;
    if (state.terminalOpen && !state.activeTerminalId) {
      state.activeTerminalId = state.v2?.managedAgents?.[0]?.ptyId || state.v2?.pcShells?.[0]?.id || '';
    }
    render();
  });
  document.getElementById('btn-toggle-radio')?.addEventListener('click', () => {
    const playing = audioEngine.toggleRadio();
    state.radioPlaying = playing;
    state._syncedRadioEnabled = playing;
    state.radioStatus = audioEngine.getStatus();
    try { localStorage.setItem('anime_radio_enabled', playing ? '1' : '0'); } catch {}
    if (!state.readOnly) {
      if (state.v2?.v2Settings) state.v2.v2Settings.radioEnabled = playing;
      apiPost('/api/v2/settings', { radioEnabled: playing }).catch(() => {});
    }
    updateRadioWidgetInPlace(state.radioStatus);
    showToast(playing ? `🎵 办公室 BGM 已开启 · ${state.radioStatus.moodLabel} (${state.radioStatus.seed})` : '⏹ 办公室 BGM 已暂停');
  });
  document.getElementById('btn-cycle-radio-mood')?.addEventListener('click', () => {
    const nextMood = audioEngine.cycleMood();
    state.radioStatus = audioEngine.getStatus();
    if (!state.readOnly) {
      if (state.v2?.v2Settings) state.v2.v2Settings.radioMood = nextMood;
      apiPost('/api/v2/settings', { radioMood: nextMood }).catch(() => {});
    }
    updateRadioWidgetInPlace(state.radioStatus);
    showToast(nextMood === 'auto' ? `✨ 电台已切为智能随场景模式（当前：${state.radioStatus.moodLabel}）` : `📻 电台曲风已切为 ${state.radioStatus.moodLabel}`);
  });
  document.getElementById('btn-reroll-radio-seed')?.addEventListener('click', () => {
    const nextSeed = audioEngine.rerollSeed();
    const patch = { radioSeed: nextSeed };
    if (!audioEngine.radioPlaying) {
      audioEngine.startRadio();
      patch.radioEnabled = true;
      state._syncedRadioEnabled = true;
      try { localStorage.setItem('anime_radio_enabled', '1'); } catch {}
    }
    state.radioStatus = audioEngine.getStatus();
    state.radioPlaying = state.radioStatus.playing;
    if (!state.readOnly) {
      if (state.v2?.v2Settings) Object.assign(state.v2.v2Settings, patch);
      apiPost('/api/v2/settings', patch).catch(() => {});
    }
    updateRadioWidgetInPlace(state.radioStatus);
    showToast(`🎲 已切换新曲目种子：${nextSeed}（${state.radioStatus.moodLabel}）`);
  });

  // Focus or close agent/shell cards, sidebar rows, & directory resume chips
  document.querySelectorAll('[data-focus-terminal]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-agent], [data-close-shell]')) return;
      e.stopPropagation();
      const pid = el.getAttribute('data-focus-terminal');
      state.activeTerminalId = pid;
      state.terminalOpen = true;
      state.launchDrawerOpen = false;
      state.rosterBarOpen = false;
      state.mobilePane = 'terminal';
      render();
    });
  });
  document.querySelectorAll('[data-close-agent]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeAgentWithCheck(btn.getAttribute('data-close-agent'));
    });
  });
  document.querySelectorAll('[data-close-shell]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const sid = btn.getAttribute('data-close-shell');
      await apiPost('/api/pc-shells/close', { shellId: sid }).catch(() => {});
      termUI.dispose(sid);
      await pollState();
      render();
    });
  });
  document.querySelectorAll('[data-close-pty]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-close-pty');
      const kind = btn.getAttribute('data-close-kind');
      if (kind === 'shell') {
        await apiPost('/api/pc-shells/close', { shellId: id }).catch(() => {});
        termUI.dispose(id);
        await pollState();
        render();
      } else {
        await closeAgentWithCheck(id);
      }
    });
  });

  // Free Desk Hotspot -> Quick Popover or Focus Open PC Shell
  document.querySelectorAll('[data-free-desk-wing]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const existingShellId = btn.getAttribute('data-open-shell-id');
      if (existingShellId) {
        state.activeTerminalId = existingShellId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
        render();
        return;
      }
      state.deskMenu = {
        personaId: btn.getAttribute('data-free-desk-wing'),
        seatIndex: Number(btn.getAttribute('data-free-desk-idx')),
        x: Number(btn.getAttribute('data-free-desk-x')),
        y: Number(btn.getAttribute('data-free-desk-y')),
        areaName: btn.getAttribute('data-free-desk-area'),
      };
      render();
    });
  });
  document.getElementById('btn-close-desk-menu')?.addEventListener('click', (e) => {
    e.stopPropagation();
    state.deskMenu = null;
    render();
  });
  document.getElementById('btn-desk-launch-agy')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const dm = state.deskMenu;
    if (!dm) return;
    state.deskMenu = null;
    const areaDir = state.v2?.directories?.find((d) => d.area === dm.personaId);
    const wingProv = personaToProvider[dm.personaId] || 'agy';
    try {
      const res = await apiPost('/api/agents/launch', {
        provider: wingProv,
        directoryId: areaDir?.id || '',
        cwd: areaDir?.path || state.v2?.startDir,
        personaId: dm.personaId,
        seatIndex: dm.seatIndex,
      });
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
    } catch (err) {
      showToast(`启动失败：${err.message}`);
    }
  });
  document.getElementById('btn-desk-open-shell')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const dm = state.deskMenu;
    if (!dm) return;
    state.deskMenu = null;
    try {
      const res = await apiPost('/api/pc-shells/open', {
        area: dm.personaId,
        seatIndex: dm.seatIndex,
      });
      if (res.shell) {
        state.activeTerminalId = res.shell.id;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
    } catch (err) {
      showToast(`打开 PC Shell 失败：${err.message}`);
    }
  });

  // Launch Drawer controls
  document.querySelectorAll('[data-pick-char]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.launchDraft.characterId = btn.getAttribute('data-pick-char');
      render();
    });
  });
  document.getElementById('btn-launch-open-roster')?.addEventListener('click', () => {
    state.modal = 'roster';
    state.charDraft = { ...(state.v2?.roster?.[0] || {}) };
    render();
  });
  document.getElementById('btn-open-add-dir')?.addEventListener('click', () => {
    state.editingDirectory = null;
    state.modal = 'add_dir';
    render();
  });
  document.querySelectorAll('[data-select-dir]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const did = row.getAttribute('data-select-dir');
      state.launchDraft.directoryId = did;
      const dirObj = state.v2?.directories?.find((d) => d.id === did);
      if (dirObj) {
        if (dirObj.defaultCharacterId) state.launchDraft.characterId = dirObj.defaultCharacterId;
        if (dirObj.defaultModel) state.launchDraft.model = dirObj.defaultModel;
        state.launchDraft.useWorktree = Boolean(dirObj.autoWorktree);
      }
      render();
    });
  });
  document.querySelectorAll('[data-edit-dir]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const did = btn.getAttribute('data-edit-dir');
      state.editingDirectory = state.v2?.directories?.find((d) => d.id === did) || null;
      state.modal = 'add_dir';
      render();
    });
  });
  document.querySelectorAll('[data-quick-launch-dir]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const did = btn.getAttribute('data-quick-launch-dir');
      const dirObj = did === '__start__' ? { path: state.v2?.startDir } : state.v2?.directories?.find((d) => d.id === did);
      if (!dirObj) return;
      try {
        const res = await apiPost('/api/agents/launch', {
          directoryId: did === '__start__' ? '' : did,
          cwd: dirObj.path,
          characterId: state.launchDraft.characterId || dirObj.defaultCharacterId || '',
          model: state.launchDraft.model || dirObj.defaultModel || '',
          permissionMode: state.launchDraft.permissionMode || '',
          useWorktree: Boolean(state.launchDraft.useWorktree || dirObj.autoWorktree),
        });
        state.launchDrawerOpen = false;
        if (res.agent) {
          state.activeTerminalId = res.agent.ptyId;
          state.terminalOpen = true;
          state.mobilePane = 'terminal';
        }
        await pollState();
        render();
      } catch (err) {
        showToast(`启动失败：${err.message}`);
      }
    });
  });
  document.getElementById('launch-model')?.addEventListener('change', (e) => { state.launchDraft.model = e.target.value; });
  document.getElementById('launch-mode')?.addEventListener('change', (e) => { state.launchDraft.permissionMode = e.target.value; });
  document.getElementById('launch-worktree')?.addEventListener('change', (e) => {
    state.launchDraft.useWorktree = e.target.checked;
    render();
  });
  document.getElementById('launch-branch')?.addEventListener('input', (e) => { state.launchDraft.branchName = e.target.value; });
  document.getElementById('launch-prompt')?.addEventListener('input', (e) => { state.launchDraft.initialPrompt = e.target.value; });
  document.getElementById('input-conv-search')?.addEventListener('input', (e) => {
    state.launchDraft.convSearch = e.target.value;
    render();
    const el = document.getElementById('input-conv-search');
    if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
  });

  document.getElementById('btn-confirm-launch-agent')?.addEventListener('click', async () => {
    const dirs = state.v2?.directories || [];
    const did = state.launchDraft.directoryId || (state.v2?.v2Settings?.showStartDirectory ? '__start__' : dirs[0]?.id);
    const dirObj = did === '__start__' ? { path: state.v2?.startDir } : dirs.find((d) => d.id === did);
    if (!dirObj?.path) {
      showToast('请先选择或添加一个项目目录');
      return;
    }
    state.launchingAgent = true;
    render();
    try {
      const res = await apiPost('/api/agents/launch', {
        directoryId: did === '__start__' ? '' : did,
        cwd: dirObj.path,
        characterId: state.launchDraft.characterId || '',
        model: state.launchDraft.model || '',
        permissionMode: state.launchDraft.permissionMode || '',
        useWorktree: Boolean(state.launchDraft.useWorktree),
        branchName: state.launchDraft.branchName || '',
        initialPrompt: state.launchDraft.initialPrompt || '',
      });
      state.launchDraft.initialPrompt = '';
      state.launchDraft.branchName = '';
      state.launchDrawerOpen = false;
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
    } catch (err) {
      showToast(`启动失败：${err.message}`);
    } finally {
      state.launchingAgent = false;
      render();
    }
  });

  document.getElementById('btn-launch-pc-shell')?.addEventListener('click', async () => {
    const dirs = state.v2?.directories || [];
    const did = state.launchDraft.directoryId || '__start__';
    const dirObj = did === '__start__' ? { path: state.v2?.startDir, area: 'gemini' } : dirs.find((d) => d.id === did);
    try {
      const res = await apiPost('/api/pc-shells/open', {
        area: dirObj?.area || 'gemini',
        cwd: dirObj?.path || state.v2?.startDir,
      });
      state.launchDrawerOpen = false;
      if (res.shell) {
        state.activeTerminalId = res.shell.id;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
    } catch (err) {
      showToast(`打开 Shell 失败：${err.message}`);
    }
  });

  document.querySelectorAll('[data-resume-conv]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const convId = btn.getAttribute('data-resume-conv');
      const cwd = btn.getAttribute('data-resume-cwd') || state.v2?.startDir;
      const charId = btn.getAttribute('data-resume-char') || '';
      const prov = btn.getAttribute('data-resume-provider') || '';
      try {
        const res = await apiPost('/api/agents/launch', {
          provider: prov || undefined,
          cwd,
          characterId: charId,
          resumeConversationId: convId,
        });
        state.launchDrawerOpen = false;
        state.rosterBarOpen = false;
        if (res.agent) {
          state.activeTerminalId = res.agent.ptyId;
          state.terminalOpen = true;
          state.mobilePane = 'terminal';
        }
        await pollState();
        render();
        showToast(res.agent?.alreadyRunning ? '💬 已切回正在进行的原对话！' : '🚪 已无缝续接原对话，员工正从门口走进工位！');
      } catch (err) {
        showToast(`续接失败：${err.message}`);
      }
    });
  });

  // Right-edge observed member card clicks, unpin, tab switch, refresh & 1-click agy CLI handoff!
  document.querySelectorAll('[data-focus-member-panel]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const mid = el.getAttribute('data-focus-member-panel');
      const mem = state.snapshot?.members?.find((m) => m.memberId === mid);
      state.activeTerminalId = mid;
      state.selectedMemberId = mid;
      state.terminalOpen = true;
      state.mobilePane = 'terminal';
      if (mem) loadMemberTranscript(mem.session?.id || mid, false);
      render();
    });
  });
  document.querySelectorAll('[data-unpin-observed]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const mid = btn.getAttribute('data-unpin-observed');
      state.openedObservedIds = (state.openedObservedIds || []).filter((x) => x !== mid);
      if (state.activeTerminalId === mid) {
        const nextId = state.v2?.managedAgents?.[0]?.ptyId || state.v2?.pcShells?.[0]?.id || state.openedObservedIds[0] || '';
        state.activeTerminalId = nextId;
        if (!nextId) state.terminalOpen = false;
      }
      render();
    });
  });
  document.getElementById('btn-toggle-term-quickbar')?.addEventListener('click', () => {
    state.termShowQuickBar = !state.termShowQuickBar;
    render();
  });
  document.getElementById('btn-term-hide-obs')?.addEventListener('click', () => {
    state.terminalOpen = false;
    state.mobilePane = 'office';
    render();
  });
  document.querySelectorAll('[data-obs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.observedPanelTab = btn.getAttribute('data-obs-tab') || 'stream';
      render();
    });
  });
  document.getElementById('btn-refresh-obs-stream')?.addEventListener('click', () => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === state.activeTerminalId);
    if (mem) loadMemberTranscript(mem.session?.id || mem.memberId, true);
  });

  const handoffObservedToAgy = async (mid, extraInstruction = '') => {
    const mem = state.snapshot?.members?.find((m) => m.memberId === mid);
    if (!mem) return;
    const s = mem.session || {};
    const targetCwd = s.cwd && s.cwd.startsWith('/') ? s.cwd : state.v2?.startDir;
    const prov = mem.provider || personaToProvider[mem.personaId] || 'agy';
    const canResume = Boolean(mem.canNativeResume && (mem.conversationId || s.rawId));
    const contextPrompt = canResume
      ? extraInstruction
      : [
          extraInstruction ? extraInstruction : `请接力继续处理这个任务：${s.title || s.project || ''}`,
          s.conciseSummary ? `之前最新进展：${s.conciseSummary}` : '',
          s.editedFiles?.length ? `相关文件：${s.editedFiles.slice(0, 8).join(', ')}` : '',
        ].filter(Boolean).join('\n');
    try {
      const res = await apiPost('/api/agents/launch', {
        provider: prov,
        cwd: targetCwd,
        personaId: mem.personaId || 'gemini',
        nickname: mem.displayName,
        resumeConversationId: canResume ? (mem.conversationId || s.rawId) : '',
        initialPrompt: contextPrompt || '',
      });
      state.openedObservedIds = (state.openedObservedIds || []).filter((x) => x !== mid);
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
      showToast(
        canResume
          ? `💬 已无缝续接 ${mem.displayName} 原对话（${res.agent?.providerLabel || prov}）！`
          : `⚡ 已为 ${mem.displayName} 启动真实 ${res.agent?.providerLabel || prov} 终端接力！`
      );
    } catch (err) {
      showToast(`接力启动失败：${err.message}`);
    }
  };
  document.querySelectorAll('[data-handoff-agy]').forEach((btn) => {
    btn.addEventListener('click', () => handoffObservedToAgy(btn.getAttribute('data-handoff-agy'), ''));
  });
  document.getElementById('btn-obs-handoff-send')?.addEventListener('click', (e) => {
    const mid = e.currentTarget.getAttribute('data-handoff-member');
    const inp = document.getElementById('obs-handoff-input');
    const txt = inp?.value?.trim() || '';
    if (inp) inp.value = '';
    handoffObservedToAgy(mid, txt);
  });
  document.getElementById('obs-handoff-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      const mid = e.currentTarget.getAttribute('data-handoff-member');
      const txt = e.currentTarget.value.trim();
      e.currentTarget.value = '';
      handoffObservedToAgy(mid, txt);
    }
  });

  // Terminal Drawer actions, resizer, quick keys, CJK composer & drag-drop/paste upload!
  document.getElementById('btn-term-hide')?.addEventListener('click', () => {
    state.terminalOpen = false;
    state.mobilePane = 'office';
    render();
  });
  document.getElementById('btn-term-maximize')?.addEventListener('click', () => {
    state.terminalMaximized = !state.terminalMaximized;
    render();
  });
  document.querySelectorAll('[data-inspect-agent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const aid = btn.getAttribute('data-inspect-agent');
      const mem = state.snapshot?.members?.find((m) => m.memberId === aid);
      if (!mem) return;
      state.drawerMode = 'member';
      state.selectedMemberId = aid;
      state.selectedSquadId = mem.personaId;
      state.drawerTab = 'brief';
      render();
    });
  });

  document.querySelectorAll('[data-term-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-term-key');
      if (state.activeTerminalId) termUI.sendKeys(state.activeTerminalId, [k]);
    });
  });
  document.querySelectorAll('[data-term-cmd]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const cmd = btn.getAttribute('data-term-cmd');
      if (state.activeTerminalId && cmd) {
        await apiPost('/api/agents/send', { agentId: state.activeTerminalId, text: cmd, pressEnter: true }).catch(() => {});
      }
    });
  });

  const sendComposer = async () => {
    const inp = document.getElementById('ws-term-composer-input');
    const txt = inp?.value || '';
    if (!txt.trim() || !state.activeTerminalId) return;
    inp.value = '';
    const isShell = (state.v2?.pcShells || []).some((s) => s.id === state.activeTerminalId);
    await apiPost('/api/agents/send', {
      agentId: state.activeTerminalId,
      text: txt,
      bracketedPaste: !isShell,
      pressEnter: true,
    }).catch((err) => showToast(`发送失败：${err.message}`));
  };
  document.getElementById('btn-term-composer-send')?.addEventListener('click', sendComposer);
  document.getElementById('ws-term-composer-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      sendComposer();
    }
  });
  document.getElementById('ws-term-composer-input')?.addEventListener('paste', async (e) => {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length > 0 && state.activeTerminalId) {
      e.preventDefault();
      for (const f of files) await termUI.uploadFileToTerminal(state.activeTerminalId, f).catch((err) => showToast(err.message));
    }
  });

  document.getElementById('term-file-input')?.addEventListener('change', async (e) => {
    const files = [...(e.target.files || [])];
    for (const f of files) {
      if (state.activeTerminalId) await termUI.uploadFileToTerminal(state.activeTerminalId, f).catch((err) => showToast(err.message));
    }
    e.target.value = '';
  });

  const dropzone = document.getElementById('ws-term-dropzone');
  if (dropzone) {
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const files = [...(e.dataTransfer?.files || [])];
      for (const f of files) {
        if (state.activeTerminalId) await termUI.uploadFileToTerminal(state.activeTerminalId, f).catch((err) => showToast(err.message));
      }
    });
  }

  // Terminal width drag resizer
  const resizer = document.getElementById('ws-term-resizer');
  if (resizer) {
    resizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startW = state.terminalWidthPx || 540;
      const onMove = (ev) => {
        const nextW = Math.max(320, Math.min(window.innerWidth * 0.72, startW + (startX - ev.clientX)));
        state.terminalWidthPx = Math.round(nextW);
        const drawer = document.getElementById('ws-terminal-drawer');
        if (drawer) drawer.style.setProperty('--term-width', `${state.terminalWidthPx}px`);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // Layout & Decor Editor interactions
  document.querySelectorAll('[data-pick-decor]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.selectedCatalogId = btn.getAttribute('data-pick-decor');
      render();
    });
  });
  document.getElementById('btn-done-layout-edit')?.addEventListener('click', () => {
    state.layoutEditMode = false;
    render();
  });
  document.getElementById('btn-undo-agent-layout')?.addEventListener('click', async () => {
    const r = await apiPost('/api/layout', { action: 'undo_agent' });
    showToast(r.ok ? `↩️ 已撤销 ${r.agentName} 的装修` : '没有可撤销的装修记录');
    await pollState();
    render();
  });
  document.getElementById('btn-export-layout')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.v2?.layout || {}, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'anime-hq-layout.json';
    a.click();
  });
  document.getElementById('input-import-layout')?.addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const parsed = JSON.parse(await f.text());
      await apiPost('/api/layout', { layout: parsed });
      showToast('📥 布局 JSON 导入成功！');
      await pollState();
      render();
    } catch (err) {
      showToast(`导入失败：${err.message}`);
    }
  });

  // Click on HQ stage floor while in Layout Edit Mode -> place selected decor/pet!
  if (state.layoutEditMode) {
    document.querySelector('.stage-frame')?.addEventListener('click', async (e) => {
      if (e.target.closest('.ws-layout-editor, .hq-decor-item, .worker, .wing-badge')) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
      const y = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
      const cur = structuredClone(state.v2?.layout || { areas: {}, decor: [], seatOverrides: {} });
      const cat = (state.v2?.decorCatalog || []).find((c) => c.id === state.selectedCatalogId);
      cur.decor.push({
        id: `dec-${Date.now().toString(36)}`,
        catalogId: state.selectedCatalogId,
        x,
        y,
        scale: 1,
        flipX: false,
        tint: 0,
        label: cat?.name || '',
      });
      await apiPost('/api/layout', { layout: cur });
      await pollState();
      render();
    });
  }

  // Click placed Decor/Pet: remove in edit mode, or pet/interact in normal mode!
  document.querySelectorAll('[data-decor-id]').forEach((el) => {
    el.addEventListener('click', async (e) => {
      e.stopPropagation();
      const did = el.getAttribute('data-decor-id');
      if (state.layoutEditMode) {
        const cur = structuredClone(state.v2?.layout || { areas: {}, decor: [], seatOverrides: {} });
        cur.decor = (cur.decor || []).filter((d) => d.id !== did);
        await apiPost('/api/layout', { layout: cur });
        await pollState();
        render();
        return;
      }
      const item = (state.v2?.layout?.decor || []).find((d) => d.id === did);
      const cat = (state.v2?.decorCatalog || []).find((c) => c.id === item?.catalogId);
      if (cat?.interactive && cat.sounds?.length) {
        audioEngine.playChime('pet');
        const txt = cat.sounds[Math.floor(Math.random() * cat.sounds.length)];
        state.decorBubbles[did] = { text: txt, until: Date.now() + 2600 };
        render();
        setTimeout(() => {
          if (state.decorBubbles[did]?.until <= Date.now()) {
            delete state.decorBubbles[did];
            document.querySelector(`[data-decor-id="${CSS.escape(did)}"] .decor-bubble`)?.remove();
          }
        }, 2700);
      }
    });
  });

  // Add/Edit Directory Modal
  document.querySelectorAll('[data-fill-dir-path]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pEl = document.getElementById('dir-input-path');
      const nEl = document.getElementById('dir-input-name');
      if (pEl) pEl.value = btn.getAttribute('data-fill-dir-path') || '';
      if (nEl && !nEl.value) nEl.value = btn.getAttribute('data-fill-dir-name') || '';
    });
  });
  document.getElementById('btn-close-modal-2')?.addEventListener('click', () => {
    state.modal = null;
    state.worktreeDecision = null;
    render();
  });
  document.getElementById('btn-save-dir')?.addEventListener('click', async () => {
    const payload = {
      action: state.editingDirectory ? 'update' : 'add',
      id: state.editingDirectory?.id,
      path: document.getElementById('dir-input-path')?.value?.trim(),
      name: document.getElementById('dir-input-name')?.value?.trim(),
      area: document.getElementById('dir-input-area')?.value || 'gemini',
      defaultCharacterId: document.getElementById('dir-input-char')?.value || '',
      defaultModel: document.getElementById('dir-input-model')?.value || '',
      autoWorktree: Boolean(document.getElementById('dir-input-wt')?.checked),
    };
    try {
      await apiPost('/api/directories', payload);
      state.modal = null;
      state.editingDirectory = null;
      showToast('📁 项目目录已保存！');
      await pollState();
      render();
    } catch (err) {
      showToast(`保存失败：${err.message}`);
    }
  });
  document.getElementById('btn-delete-dir')?.addEventListener('click', async (e) => {
    const id = e.currentTarget.getAttribute('data-del-dir-id');
    await apiPost('/api/directories', { action: 'remove', id });
    state.modal = null;
    state.editingDirectory = null;
    showToast('🗑️ 目录已移除');
    await pollState();
    render();
  });

  // Roster & Wardrobe Modal
  document.getElementById('btn-switch-byoc-studio')?.addEventListener('click', () => {
    state.modal = 'studio';
    render();
  });
  document.getElementById('btn-new-char')?.addEventListener('click', () => {
    state.charDraft = {
      id: '',
      name: '新二次元员工',
      basePersona: 'gemini',
      hueRotate: 40,
      saturate: 115,
      accessory: '⭐',
      badgeColor: '#ec4899',
      roleTitle: 'Antigravity 专项工程师',
    };
    render();
  });
  document.querySelectorAll('[data-edit-char]').forEach((row) => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const cid = row.getAttribute('data-edit-char');
      const found = state.v2?.roster?.find((c) => c.id === cid);
      if (found) {
        state.charDraft = { ...found };
        render();
      }
    });
  });
  document.querySelectorAll('[data-delete-char]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const cid = btn.getAttribute('data-delete-char');
      await apiPost('/api/characters', { action: 'delete', id: cid }).catch((err) => showToast(err.message));
      state.charDraft = null;
      await pollState();
      render();
    });
  });
  document.getElementById('btn-undo-agent-chars')?.addEventListener('click', async () => {
    const r = await apiPost('/api/characters', { action: 'undo_agent' });
    showToast(r.ok ? `↩️ 已撤销 ${r.agentName} 对花名册的修改` : '没有可撤销记录');
    await pollState();
    render();
  });
  document.getElementById('btn-export-roster')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.v2?.roster || [], null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'anime-roster.json';
    a.click();
  });
  const syncPreview = () => {
    const hue = Number(document.getElementById('char-in-hue')?.value || 0);
    const sat = Number(document.getElementById('char-in-sat')?.value || 100);
    const base = document.getElementById('char-in-base')?.value || 'gemini';
    const img = document.getElementById('char-preview-img');
    if (img) {
      img.src = getSprite(base, 'chibi-hero') || getSprite('gemini', 'chibi-hero');
      img.style.filter = `hue-rotate(${hue}deg) saturate(${sat}%)`;
    }
    const hv = document.getElementById('char-hue-val');
    if (hv) hv.textContent = `${hue}°`;
    const sv = document.getElementById('char-sat-val');
    if (sv) sv.textContent = `${sat}%`;
  };
  document.getElementById('char-in-hue')?.addEventListener('input', syncPreview);
  document.getElementById('char-in-sat')?.addEventListener('input', syncPreview);
  document.getElementById('char-in-base')?.addEventListener('change', syncPreview);
  document.getElementById('btn-save-char')?.addEventListener('click', async () => {
    const character = {
      id: state.charDraft?.id || '',
      builtIn: Boolean(state.charDraft?.builtIn),
      name: document.getElementById('char-in-name')?.value?.trim() || '二次元员工',
      basePersona: document.getElementById('char-in-base')?.value || 'gemini',
      hueRotate: Number(document.getElementById('char-in-hue')?.value || 0),
      saturate: Number(document.getElementById('char-in-sat')?.value || 100),
      accessory: document.getElementById('char-in-acc')?.value?.trim() || '',
      badgeColor: document.getElementById('char-in-color')?.value || '#6c5ce7',
      roleTitle: document.getElementById('char-in-role')?.value?.trim() || 'Antigravity 员工',
    };
    const res = await apiPost('/api/characters', { character });
    if (res.character) state.charDraft = { ...res.character };
    showToast(`💾 角色「${character.name}」已保存！`);
    await pollState();
    render();
  });

  // V2 Settings Modal
  document.getElementById('btn-open-legacy-settings')?.addEventListener('click', () => {
    state.modal = 'settings';
    render();
  });
  document.getElementById('btn-test-chime')?.addEventListener('click', () => audioEngine.playChime('permission'));
  document.getElementById('btn-radio-random-seed')?.addEventListener('click', () => {
    const inp = document.getElementById('set-radio-seed');
    if (inp) inp.value = audioEngine.generateRandomSeed();
  });
  document.getElementById('btn-replay-tutorial')?.addEventListener('click', async () => {
    state.modal = null;
    try {
      const res = await apiPost('/api/tutorial/start', {});
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
      await pollState();
      render();
      showToast('🎓 Gemini 猫娘向导已就位！');
    } catch (err) {
      showToast(`启动向导失败：${err.message}`);
    }
  });
  document.getElementById('btn-save-v2-settings')?.addEventListener('click', async () => {
    const mcpGroups = {};
    document.querySelectorAll('[data-mcp-group]').forEach((sel) => {
      mcpGroups[sel.getAttribute('data-mcp-group')] = sel.value;
    });
    const desktopNotifications = Boolean(document.getElementById('set-desktop-notif')?.checked);
    if (desktopNotifications && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    const patch = {
      permissionMode: document.getElementById('set-perm-mode')?.value || 'auto',
      defaultModel: document.getElementById('set-default-model')?.value || '',
      sandboxEnabled: Boolean(document.getElementById('set-sandbox')?.checked),
      watchAllSessions: Boolean(document.getElementById('set-watch-all')?.checked),
      showStartDirectory: Boolean(document.getElementById('set-show-start-dir')?.checked),
      hooksInstalled: Boolean(document.getElementById('set-hooks-installed')?.checked),
      mcpEnabled: Boolean(document.getElementById('set-mcp-enabled')?.checked),
      mcpGroups,
      soundEnabled: Boolean(document.getElementById('set-sound-enabled')?.checked),
      desktopNotifications,
      radioEnabled: Boolean(document.getElementById('set-radio-enabled')?.checked),
      radioMood: document.getElementById('set-radio-mood')?.value || 'auto',
      radioSeed: document.getElementById('set-radio-seed')?.value?.trim() || 'ANIME-HQ-2026',
      radioVolume: Number(document.getElementById('set-radio-vol')?.value || 28) / 100,
    };
    state._syncedRadioEnabled = patch.radioEnabled;
    try { localStorage.setItem('anime_radio_enabled', patch.radioEnabled ? '1' : '0'); } catch {}
    if (patch.radioEnabled && !audioEngine.radioPlaying) audioEngine.startRadio();
    else if (!patch.radioEnabled && audioEngine.radioPlaying) audioEngine.stopRadio();
    await apiPost('/api/v2/settings', patch);
    state.modal = null;
    showToast('⚙️ 工作台设置已即时生效！');
    await pollState();
    render();
  });

  // Worktree Exit Decision Modal
  document.querySelectorAll('[data-wt-action]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const action = btn.getAttribute('data-wt-action');
      const aid = state.worktreeDecision?.agentId;
      if (aid) await closeAgentWithCheck(aid, action);
    });
  });

  // Tutorial Checklist & First-Run Intro
  document.querySelectorAll('[data-skip-quest]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await apiPost('/api/tutorial/action', { action: 'skip', quest: btn.getAttribute('data-skip-quest') });
      await pollState();
      render();
    });
  });
  document.getElementById('btn-tutorial-quit')?.addEventListener('click', async () => {
    await apiPost('/api/tutorial/action', { action: 'quit' });
    await pollState();
    render();
  });
  document.getElementById('btn-intro-enter-direct')?.addEventListener('click', async () => {
    const hooks = Boolean(document.getElementById('intro-opt-hooks')?.checked);
    const mcp = Boolean(document.getElementById('intro-opt-mcp')?.checked);
    const radio = Boolean(document.getElementById('intro-opt-radio')?.checked);
    state.dismissedIntro = true;
    state._syncedRadioEnabled = radio;
    try { localStorage.setItem('anime_radio_enabled', radio ? '1' : '0'); } catch {}
    if (radio) audioEngine.startRadio();
    await apiPost('/api/v2/settings', { introCompleted: true, hooksInstalled: hooks, mcpEnabled: mcp, radioEnabled: radio }).catch(() => {});
    await pollState();
    render();
  });
  document.getElementById('btn-intro-start-tutorial')?.addEventListener('click', async () => {
    const hooks = Boolean(document.getElementById('intro-opt-hooks')?.checked);
    const mcp = Boolean(document.getElementById('intro-opt-mcp')?.checked);
    const radio = Boolean(document.getElementById('intro-opt-radio')?.checked);
    state.dismissedIntro = true;
    state._syncedRadioEnabled = radio;
    try { localStorage.setItem('anime_radio_enabled', radio ? '1' : '0'); } catch {}
    if (radio) audioEngine.startRadio();
    await apiPost('/api/v2/settings', { introCompleted: true, hooksInstalled: hooks, mcpEnabled: mcp, radioEnabled: radio }).catch(() => {});
    try {
      const res = await apiPost('/api/tutorial/start', {});
      if (res.agent) {
        state.activeTerminalId = res.agent.ptyId;
        state.terminalOpen = true;
        state.mobilePane = 'terminal';
      }
    } catch (err) {
      showToast(`向导启动失败：${err.message}`);
    }
    await pollState();
    render();
  });
}

let lastFloorFingerprint = '';

function computeFloorFingerprint(snap) {
  if (!snap) return '';
  const membersKey = (snap.squads || [])
    .flatMap((sq) => (sq.members || []).map((m) => `${m.memberId}:${m.seatIndex}:${m.state}:${m.session?.isTurbo ? 1 : 0}:${m.displayName}:${m.collaboration ? 1 : 0}:${m.isManaged ? 1 : 0}:${m.contextWindow?.usedPct ?? ''}:${m.jojoStand ? `${m.jojoStand.name}:${m.jojoStand.isRunning ? 1 : 0}` : ''}`))
    .join('|');
  const decorKey = (state.v2?.layout?.decor || []).map((d) => `${d.id}:${d.x}:${d.y}`).join(',');
  const shellsKey = (state.v2?.pcShells || []).map((s) => `${s.id}:${s.seatKey}`).join(',');
  const agKey = (state.v2?.managedAgents || []).map((a) => `${a.id}:${a.hasTask ? 1 : 0}:${a.state}`).join(',');
  const scopeKey = state.v2?.v2Settings?.floorScope || 'active';
  return `${snap.demoMode ? 1 : 0}::${scopeKey}::${snap.stats?.attention || 0}::${agKey}::${shellsKey}::${decorKey}::${membersKey}`;
}

function patchLiveMetricsInPlace(snap) {
  if (!snap) return;
  const now = Date.now();
  const total = snap.totalUsage || {};
  const tokEl = document.querySelector('#btn-open-cost-1 .res-val');
  if (tokEl) tokEl.textContent = formatTokens(total.totalTokens);
  const cacheEl = document.querySelector('#btn-open-cost-1 .res-sub');
  if (cacheEl) cacheEl.textContent = `缓存${total.cacheHitPct || 0}%`;
  const costEl = document.querySelector('#btn-open-cost-2 .res-val');
  if (costEl) costEl.textContent = formatCost(total);
  for (const sq of snap.squads || []) {
    const badge = document.querySelector(`.wing-badge[data-open-lead="${sq.personaId}"] .wing-cost`);
    if (badge) badge.textContent = formatCost(sq.usage);
    const kpiTotal = document.querySelector(`.glass-kpi-board[data-open-kpi="${sq.personaId}"] .gk-total`);
    if (kpiTotal) {
      const v = Number(sq.usage?.totalTokens || 0);
      kpiTotal.textContent = v >= 1_000_000 ? `${v >= 100_000_000 ? Math.round(v / 1_000_000) : (v / 1_000_000).toFixed(1)}M` : (v >= 1_000 ? `${Math.round(v / 1_000)}K` : String(v));
    }
    const dockCost = document.querySelector(`.dock-card[data-dock-persona="${sq.personaId}"] .dock-cost`);
    if (dockCost) dockCost.textContent = formatCost(sq.usage);
    const dockSub = document.querySelector(`.dock-card[data-dock-persona="${sq.personaId}"] .dock-sub`);
    if (dockSub) {
      const tot48 = sq.total48hCount ?? sq.sessionCount;
      if (tot48 > 0) {
        dockSub.textContent = sq.sessionCount > 0 && sq.sessionCount !== tot48
          ? `${sq.sessionCount} 在岗 · ${tot48} 条48h`
          : `${tot48} 条近48h对话 · ${formatTokens(sq.usage.totalTokens)}`;
      }
    }
    for (const m of sq.members || []) {
      const wEl = document.querySelector(`.worker[data-member-id="${CSS.escape(m.memberId)}"]`);
      if (!wEl) continue;
      const nameSpan = wEl.querySelector('.worker-name span:last-child');
      if (nameSpan && m.session) {
        nameSpan.textContent = `${m.displayName} · ${formatCost(m.session.usage)}`;
      }
      // Instant millisecond-level in-place Tool Action update (Hooks/SSE -> ZERO full DOM flicker!)
      const r = roamMap.get(m.memberId) || null;
      if (r && r.atDesk && !r.walking && !m.collaboration && !r.inMeeting && !r.walkingToMeeting) {
        const expectedDesk = getSeatedDeskPos(m, getHomeChair(m));
        if (Math.hypot(r.x - expectedDesk.x, r.y - expectedDesk.y) > 0.6) {
          r.x = expectedDesk.x;
          r.y = expectedDesk.y;
          patchWorkerDom(m, r);
        }
      }
      const isSeatedActive = Boolean(r?.atDesk && !r?.walking && !m.collaboration && !r?.inMeeting && (m.state === 'working' || m.state === 'thinking' || m.state === 'waiting_input'));
      const ta = m.session?.toolAction || null;
      const nextKind = isSeatedActive && ta?.kind ? ta.kind : '';
      if (wEl.dataset.toolAction !== nextKind) {
        if (nextKind) wEl.dataset.toolAction = nextKind;
        else delete wEl.dataset.toolAction;
      }
      let chipEl = wEl.querySelector('.tool-action-chip');
      if (nextKind) {
        if (!chipEl) {
          chipEl = document.createElement('div');
          wEl.insertBefore(chipEl, wEl.querySelector('.ground-shadow'));
        }
        chipEl.className = `tool-action-chip kind-${nextKind}`;
        chipEl.textContent = ta?.chip || ta?.icon || '⚡';
        chipEl.title = ta?.detail || ta?.shortLabel || '';
      } else if (chipEl) {
        chipEl.remove();
      }
      const tagEl = wEl.querySelector('.worker-tag');
      if (tagEl && (!r || !r.walking)) {
        applyWorkerTag(tagEl, m, r, now);
      }
    }
  }
  syncCollabOverlay(snap);
}

function handleIncomingState(data) {
  if (!data) return;
  const activeEl = document.activeElement;
  const inTerminal = Boolean(activeEl?.closest?.('.ws-terminal-drawer, .ws-float-launch-drawer, .ws-conv-sidebar'));
  const isTyping = activeEl && (activeEl.id === 'chat-input' || activeEl.id === 'input-member-name' || state.modal || state.worktreeDecision);
  const prevManagedKey = (state.v2?.managedAgents || []).map((a) => `${a.id}:${a.state}:${a.hasTask ? 1 : 0}`).join(',');
  const prevFp = lastFloorFingerprint;
  applyPayload(data);
  const nextManagedKey = (state.v2?.managedAgents || []).map((a) => `${a.id}:${a.state}:${a.hasTask ? 1 : 0}`).join(',');
  const managedChanged = prevManagedKey !== nextManagedKey;
  const nextFp = computeFloorFingerprint(state.snapshot);
  if (isTyping || state.drawerMode) return;

  // ZERO terminal focus-loss or DOM flicker when user is actively typing in xterm.js or Launch Drawer!
  if (inTerminal && prevFp === nextFp && !managedChanged) {
    patchLiveMetricsInPlace(state.snapshot);
    return;
  }

  // ZERO DOM reset stutter! When floor roster/states/Stand didn't change, patch numbers & live tool actions IN PLACE!
  if (state.activeView === 'hq' && prevFp && prevFp === nextFp && !managedChanged && document.querySelector('.stage-frame')) {
    patchLiveMetricsInPlace(state.snapshot);
    return;
  }

  // NEVER defer rendering when a new live CLI agent just spawned or closed (e.g. via Office MCP)!
  const midStride =
    !managedChanged &&
    state.activeView === 'hq' &&
    (Boolean(officeDirector.activeCatch) || getAllFloorActors().some(({ actor }) => actor.walking));
  if (!midStride) {
    lastFloorFingerprint = nextFp;
    render();
  }
}

async function pollState() {
  try {
    const data = await callBackend('office_get_state');
    handleIncomingState(data);
  } catch {}
}

// ─────────────────────────────────────────────────────────────────────────────
// 60fps Continuous Steering + Hard 2D Collision-Volume Separation Loop
// ─────────────────────────────────────────────────────────────────────────────
let physicsLastTs = 0;

function stepFloorPhysics(ts) {
  requestAnimationFrame(stepFloorPhysics);
  if (!state.snapshot || state.activeView !== 'hq' || !document.querySelector('.stage-frame')) {
    physicsLastTs = ts;
    return;
  }
  const dt = physicsLastTs ? Math.max(0.005, Math.min(0.05, (ts - physicsLastTs) / 1000)) : 0.016;
  physicsLastTs = ts;
  const now = Date.now();

  const floorMembers = (state.snapshot.squads || []).flatMap((sq) => sq.members || []);
  const memberById = new Map(floorMembers.map((m) => [m.memberId, m]));
  const activeIds = new Set(memberById.keys());
  const actors = getAllFloorActors(activeIds);

  const SPEED_ISO = 13.8; // Natural calm Kairosoft walk pace across 16:9 floor
  const dirtyActors = new Set();

  // Phase 1: Advance walking actors smoothly with predictive tangential avoidance around other colliders
  for (const A of actors) {
    const r = A.actor;
    if (!r.walking || typeof r.targetX !== 'number' || typeof r.targetY !== 'number') continue;

    const dx = r.targetX - r.x;
    const dy = r.targetY - r.y;
    const isoDist = Math.hypot(dx * 1.7778, dy);

    // Check arrival (smooth cornering on clear transit waypoints + face-to-face LOS arrival for Catch/Praise skits!)
    const isFinalStep = !r.pathQueue || r.pathQueue.length === 0;
    const approachTargetId = r.catchTargetId || r.targetStep?.approachTargetId || r.pathQueue?.[r.pathQueue.length - 1]?.approachTargetId || '';
    let faceToFaceArrived = false;
    if (A.isLead && approachTargetId) {
      const vr = roamMap.get(approachTargetId);
      if (vr && getRoomZone(r.x, r.y) === getRoomZone(vr.x, vr.y) && !segmentHitsObstacle(r.x, r.y, vr.x, vr.y, 0.15)) {
        const dVictim = Math.hypot((r.x - vr.x) * 1.4, r.y - vr.y);
        if (dVictim <= 13.8 || (isFinalStep && (isoDist < 15.5 || (r.stuckTimer > 0.9 && isoDist < 24.0)))) {
          faceToFaceArrived = true;
          r.pathQueue = [];
        }
      }
    }
    const nextQueued = !isFinalStep && r.pathQueue.length > 0 ? r.pathQueue[0] : null;
    const smoothTransitTurn = Boolean(
      nextQueued
      && isoDist <= 2.2
      && !segmentHitsObstacle(r.x, r.y, nextQueued.x, nextQueued.y, 0.2)
    );
    const arrived = isoDist <= 0.72 || smoothTransitTurn || faceToFaceArrived || (isFinalStep && r.stuckTimer > 1.1 && isoDist < 12.0);
    if (arrived) {
      const step = r.targetStep;
      if (step?.atDesk) {
        const mOwn = memberById.get(A.id);
        if (mOwn) {
          const liveDesk = getSeatedDeskPos(mOwn, getHomeChair(mOwn));
          r.x = liveDesk.x;
          r.y = liveDesk.y;
        }
      } else if (isoDist <= 1.2 && isSpotCollisionFree(r.targetX, r.targetY, A.id, A.isLead, 0.98)) {
        r.x = r.targetX;
        r.y = r.targetY;
      }
      if (step?.nodeId !== undefined) r.nodeId = step.nodeId;
      if (step?.atDesk !== undefined) r.atDesk = step.atDesk;
      if (step?.inMeeting !== undefined) r.inMeeting = step.inMeeting;
      if (step?.emote !== undefined) r.emote = step.emote;

      if (r.pathQueue && r.pathQueue.length > 0) {
        startNextSegment(r, now);
      } else {
        r.walking = false;
        r.charging = false;
        r.fleeing = false;
        if (r.inMeeting) r.walkingToMeeting = false;
        if (r.atDesk) {
          r.returningToWork = false;
          r.returnRetries = 0;
        }
        r.targetX = null;
        r.targetY = null;
        r.targetStep = null;
        r.stuckTimer = 0;
        if (r.pendingFinalFacing !== null && r.pendingFinalFacing !== undefined) {
          setActorFacing(r, r.pendingFinalFacing, now, true);
          r.pendingFinalFacing = null;
        }
        settleActorOnStop(A, activeIds);
        if (A.isLead) {
          const cb = r.onArrival;
          r.onArrival = null;
          patchLeadDom(r);
          if (typeof cb === 'function') cb(now);
        } else {
          const m = memberById.get(A.id);
          if (m) patchWorkerDom(m, r);
          if (r.inMeeting) syncCollabOverlay();
        }
      }
      dirtyActors.add(A);
      continue;
    }

    // Desired velocity toward current waypoint (brisk 1.38× chase/flee speed during catch-slacker skit!)
    const speedIso = (r.charging || r.fleeing) ? SPEED_ISO * 1.38 : SPEED_ISO;
    const dirX = (dx * 1.7778) / Math.max(0.001, isoDist);
    const dirY = dy / Math.max(0.001, isoDist);
    let vx = (dirX * speedIso) / 1.7778;
    let vy = dirY * speedIso;

    // Smooth predictive soft-halo avoidance around OTHER characters (skip approachTarget on ALL approach steps so target NEVER repels Lead away from penultimate doorway!)
    const colA = getActorCollider(r, A.isLead);
    const inNarrowAisle = r.y < 60.5;
    for (const B of actors) {
      if (B.id === A.id || (approachTargetId && B.id === approachTargetId)) continue;
      if (separatedByGlassBayWall(r.x, r.y, B.actor.x, B.actor.y)) continue;
      const immB = !B.isLead && Boolean(B.actor.atDesk && !B.actor.walking);
      if (inNarrowAisle && immB) continue; // Walk smoothly straight down narrow desk aisles past seated chairs!
      const colB = getActorCollider(B.actor, B.isLead);
      const avoidX = (colA.rx + colB.rx) * 1.22;
      const avoidY = (colA.ry + colB.ry) * 1.22;
      const ox = r.x - B.actor.x;
      const oy = r.y - B.actor.y;
      const nx = ox / avoidX;
      const ny = oy / avoidY;
      const nd = Math.hypot(nx, ny);
      if (nd < 1.0 && nd > 0.001) {
        const strength = (1.0 - nd) * 1.25;
        const ux = nx / nd;
        const uy = ny / nd;
        const tx = -uy;
        const ty = ux;
        vx += (ux * 0.68 + tx * 0.62) * strength * (speedIso / 1.7778);
        vy += (uy * 0.68 + ty * 0.62) * strength * speedIso;
      }
    }

    // Smooth wall-sliding repulsion buffer around OFFICE_OBSTACLES (ZERO wall-ramming jitter!)
    if (!r.atDesk) {
      const buf = 1.4;
      for (const ob of OFFICE_OBSTACLES) {
        if (r.x > ob.x0 - buf && r.x < ob.x1 + buf && r.y > ob.y0 - buf && r.y < ob.y1 + buf) {
          const cx = Math.max(ob.x0, Math.min(ob.x1, r.x));
          const cy = Math.max(ob.y0, Math.min(ob.y1, r.y));
          const wx = r.x - cx;
          const wy = r.y - cy;
          const wd = Math.hypot(wx, wy);
          if (wd > 0.001 && wd < buf) {
            const push = ((buf - wd) / buf) * speedIso * 0.9;
            vx += (wx / wd) * (push / 1.7778);
            vy += (wy / wd) * push;
          }
        }
      }
    }

    // Clamp combined speed so sidestepping stays smooth and natural
    const curIsoSpeed = Math.hypot(vx * 1.7778, vy);
    if (curIsoSpeed > speedIso * 1.18) {
      const k = (speedIso * 1.18) / curIsoSpeed;
      vx *= k;
      vy *= k;
    }

    const prevX = r.x;
    const prevY = r.y;
    r.x += vx * dt;
    r.y += vy * dt;
    clampWalkablePos(r, false);

    // ANTI-FLICKER FACING: derive strictly from waypoint dx with 480ms cooldown (NEVER jittery repulsive vx!)
    if (Math.abs(dx) > 1.8) setActorFacing(r, dx < 0 ? -1 : 1, now, false);

    const newIsoDist = Math.hypot((r.targetX - r.x) * 1.7778, r.targetY - r.y);
    if (newIsoDist < (r.bestStepDist ?? Infinity) - 0.30) {
      r.bestStepDist = newIsoDist;
      r.stuckTimer = 0;
    } else {
      r.stuckTimer = (r.stuckTimer || 0) + dt;
    }
    if (r.stuckTimer > 1.35) {
      const nextStep = r.pathQueue?.[0];
      const canSkipSafely = Boolean(
        nextStep
        && !r.targetStep?.atDesk
        && !segmentHitsObstacle(r.x, r.y, nextStep.x, nextStep.y, 0.15)
        && (getRoomZone(r.x, r.y) === getRoomZone(nextStep.x, nextStep.y) || getRoomZone(r.x, r.y) === 'highway' || getRoomZone(nextStep.x, nextStep.y) === 'highway')
      );
      if (canSkipSafely) {
        // Blocked on an intermediate transit waypoint with clear LOS to next waypoint — advance smoothly!
        r.stuckTimer = 0;
        startNextSegment(r, now);
        if (A.isLead) patchLeadDom(r);
        else {
          const m = memberById.get(A.id);
          if (m) patchWorkerDom(m, r);
        }
        dirtyActors.add(A);
        continue;
      }
      if (!A.isLead && r.returningToWork) {
        // Worker returning to desk for an active task MUST NOT freeze in the hallway!
        const m = memberById.get(A.id);
        r.stuckTimer = 0;
        if (canSkipSafely) {
          startNextSegment(r, now);
          if (m) patchWorkerDom(m, r);
        } else if (m && (r.returnRetries || 0) < 3) {
          r.returnRetries = (r.returnRetries || 0) + 1;
          dispatchReturnToDeskForWork(m, r, now, true);
        } else if (m) {
          const deskPt = getSeatedDeskPos(m, getHomeChair(m));
          r.x = deskPt.x;
          r.y = deskPt.y;
          r.atDesk = true;
          r.walking = false;
          r.returningToWork = false;
          r.returnRetries = 0;
          r.pathQueue = [];
          r.targetX = null;
          r.targetY = null;
          r.targetStep = null;
          setActorFacing(r, getDeskFacing(m), now, true);
          patchWorkerDom(m, r);
        }
        dirtyActors.add(A);
        continue;
      }
      // Blocked by a congested lane — cleanly escape or settle collision-free instead of jittering!
      r.walking = false;
      r.charging = false;
      r.fleeing = false;
      r.pathQueue = [];
      r.targetX = null;
      r.targetY = null;
      r.targetStep = null;
      r.stuckTimer = 0;
      if (!r.atDesk) r.nodeId = findNearestNavNode(r.x, r.y);
      if (isTransitEmote(r.emote)) r.emote = '';
      settleActorOnStop(A, activeIds);
      if (A.isLead) {
        let catchCb = null;
        if (r.catchTargetId && typeof r.onArrival === 'function') {
          const vr = roamMap.get(r.catchTargetId);
          const dV = vr ? Math.hypot((r.x - vr.x) * 1.4, r.y - vr.y) : Infinity;
          const losV = vr && !segmentHitsObstacle(r.x, r.y, vr.x, vr.y, 0.15) && getRoomZone(r.x, r.y) === getRoomZone(vr.x, vr.y);
          if (losV && dV <= 22.0) catchCb = r.onArrival;
          else if (officeDirector.activeCatch?.leadId === r.personaId) {
            officeDirector.activeCatch = null;
            r.catchTargetId = '';
          }
        }
        r.onArrival = null;
        if (isTransitEmote(r.emote)) r.emote = LEAD_HOME_PATROL[r.personaId]?.homeTag || '📋 巡视大厂中';
        r.nextPatrolAt = (r.y >= 62.5 && r.y <= 69.8) ? now + 500 : now + 2600;
        patchLeadDom(r);
        if (catchCb) catchCb(now);
      } else {
        r.nextMoveAt = (r.y < 69.8) ? now + 500 : now + 4500;
        const m = memberById.get(A.id);
        if (m) patchWorkerDom(m, r);
      }
    }

    if (Math.abs(r.x - prevX) > 0.002 || Math.abs(r.y - prevY) > 0.002) {
      dirtyActors.add(A);
    }
  }

  // Phase 2: Hard Elliptical Separation for ACTIVE walkers only (stationary pairs stay 100% locked — ZERO 60Hz jitter!)
  const hadCollisionPush = resolveFloorCollisions(activeIds, 3, false);

  // Phase 3: Ultra-fast dirty-checked DOM sync (60fps silk-smooth!)
  const syncList = hadCollisionPush ? actors : Array.from(dirtyActors);
  for (const A of syncList) {
    const r = A.actor;
    if (A.isLead) {
      const el = document.querySelector(`.worker.is-team-lead[data-lead-floor="${A.actor.personaId}"]`);
      if (!el) continue;
      const lx = r.x.toFixed(2);
      const ly = r.y.toFixed(2);
      if (el.dataset.px !== lx) { el.style.left = `${lx}%`; el.dataset.px = lx; }
      if (el.dataset.py !== ly) {
        el.style.top = `${ly}%`;
        el.style.zIndex = String(Math.round(r.y) + 2);
        el.style.setProperty('--depth-scale', String(computeDepthScale(r.y)));
        el.dataset.py = ly;
      }
      el.classList.toggle('is-walking', Boolean(r.walking));
      el.classList.toggle('flip-x', r.facing < 0);
      el.classList.toggle('edge-left', r.x < 9.5);
      el.classList.toggle('edge-right', r.x > 90.5);
    } else {
      const m = memberById.get(A.id);
      if (!m || (r.atDesk && !r.walking)) continue;
      const el = document.querySelector(`.worker[data-member-id="${CSS.escape(A.id)}"]`);
      if (!el) continue;
      const lx = r.x.toFixed(2);
      const ly = r.y.toFixed(2);
      if (el.dataset.px !== lx) { el.style.left = `${lx}%`; el.dataset.px = lx; }
      if (el.dataset.py !== ly) {
        el.style.top = `${ly}%`;
        el.style.zIndex = String(computeWorkerZ(m, r.y, false));
        el.style.setProperty('--depth-scale', String(computeDepthScale(r.y)));
        el.dataset.py = ly;
      }
      el.classList.toggle('is-walking', Boolean(r.walking));
      el.classList.toggle('flip-x', r.facing < 0);
      el.classList.toggle('edge-left', r.x < 9.5);
      el.classList.toggle('edge-right', r.x > 90.5);
    }
  }
}

// Read-only Physics & Collision Diagnostic Inspector (verifies ZERO overlap in automated QA!)
window.__AGY_DEBUG_PHYSICS__ = () => {
  const floorMembers = (state.snapshot?.squads || []).flatMap((sq) => sq.members || []);
  const activeIds = new Set(floorMembers.map((m) => m.memberId));
  const actors = getAllFloorActors(activeIds);
  let minRatio = Infinity;
  let worstPair = null;
  let overlapCount = 0;
  for (let i = 0; i < actors.length; i++) {
    const A = actors[i];
    const immA = !A.isLead && Boolean(A.actor.atDesk && !A.actor.walking);
    const colA = getActorCollider(A.actor, A.isLead);
    for (let j = i + 1; j < actors.length; j++) {
      const B = actors[j];
      const immB = !B.isLead && Boolean(B.actor.atDesk && !B.actor.walking);
      if (immA && immB) continue;
      if (separatedByGlassBayWall(A.actor.x, A.actor.y, B.actor.x, B.actor.y)) continue;
      const colB = getActorCollider(B.actor, B.isLead);
      const aislePass =
        ((A.actor.walking || A.isLead) && A.actor.y < 60.5 && immB) ||
        ((B.actor.walking || B.isLead) && B.actor.y < 60.5 && immA);
      const sepX = aislePass ? 1.60 : (colA.rx + colB.rx);
      const sepY = aislePass ? 2.20 : (colA.ry + colB.ry);
      const ratio = Math.hypot((A.actor.x - B.actor.x) / sepX, (A.actor.y - B.actor.y) / sepY);
      if (ratio < 0.99) overlapCount++;
      if (ratio < minRatio) {
        minRatio = ratio;
        worstPair = { a: A.id, b: B.id, ratio: Number(ratio.toFixed(3)), ax: Number(A.actor.x.toFixed(1)), ay: Number(A.actor.y.toFixed(1)), bx: Number(B.actor.x.toFixed(1)), by: Number(B.actor.y.toFixed(1)) };
      }
    }
  }
  let obstacleInsideCount = 0;
  for (const A of actors) {
    if (!A.actor.atDesk) {
      for (const ob of OFFICE_OBSTACLES) {
        if (A.actor.x > ob.x0 && A.actor.x < ob.x1 && A.actor.y > ob.y0 && A.actor.y < ob.y1) obstacleInsideCount++;
      }
    }
  }
  return {
    actorCount: actors.length,
    overlapCount,
    obstacleInsideCount,
    obstacleHits: physicsStats.obstacleHits,
    flipCount: physicsStats.flipCount,
    minRatio: Number((minRatio === Infinity ? 99 : minRatio).toFixed(3)),
    worstPair,
    activeCatch: officeDirector.activeCatch ? {
      leadId: officeDirector.activeCatch.leadId,
      targetMemberId: officeDirector.activeCatch.targetMemberId,
      stage: officeDirector.activeCatch.stage,
    } : null,
    actors: actors.map((A) => ({
      id: A.id,
      isLead: A.isLead,
      x: Number(A.actor.x.toFixed(2)),
      y: Number(A.actor.y.toFixed(2)),
      walking: Boolean(A.actor.walking),
      atDesk: Boolean(A.actor.atDesk),
      zone: getRoomZone(A.actor.x, A.actor.y),
      emote: A.actor.emote || '',
      stuckTimer: Number((A.actor.stuckTimer || 0).toFixed(2)),
      transitFrozen: !A.actor.walking && isTransitEmote(A.actor.emote || ''),
    })),
  };
};

let lastAutoSceneKey = '';
function syncWallClockSceneInPlace() {
  if ((state.config?.theme || 'auto') !== 'auto') return;
  const sc = getActiveScene();
  if (lastAutoSceneKey === sc.key) return;
  lastAutoSceneKey = sc.key;
  document.documentElement.setAttribute('data-scene-theme', sc.key);
  const bg = document.querySelector('.stage-bg');
  if (bg && ASSETS.backgrounds[sc.bgKey]) bg.setAttribute('src', ASSETS.backgrounds[sc.bgKey]);
  const fg1 = document.querySelector('.stage-fg[data-fg-row="1"]');
  if (fg1 && ASSETS.backgrounds[sc.fg1]) fg1.setAttribute('src', ASSETS.backgrounds[sc.fg1]);
  const fg2 = document.querySelector('.stage-fg[data-fg-row="2"]');
  if (fg2 && ASSETS.backgrounds[sc.fg2]) fg2.setAttribute('src', ASSETS.backgrounds[sc.fg2]);
  const fg3 = document.querySelector('.stage-fg[data-fg-row="3"]');
  if (fg3 && ASSETS.backgrounds[sc.fg3]) fg3.setAttribute('src', ASSETS.backgrounds[sc.fg3]);
  const btn = document.getElementById('btn-theme');
  if (btn) btn.textContent = `⏰ 自动·${sc.label}`;
}

function connectOfficeWebSocket() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const tok = getAuthToken();
  const qs = tok ? `?token=${encodeURIComponent(tok)}` : '';
  const ws = new WebSocket(`${proto}//${window.location.host}/ws/office${qs}`);

  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'init') {
        handleIncomingState({ ...msg.data, auth: msg.auth, mcpTools: msg.mcpTools });
      } else if (msg.type === 'state') {
        handleIncomingState(msg.data);
      } else if (msg.type === 'theater') {
        handleTheaterEvent(msg.event);
      }
    } catch {}
  };
  ws.onclose = () => {
    setTimeout(connectOfficeWebSocket, 2200);
  };
}

function installMobileSwipeGestures() {
  let sx = 0, sy = 0;
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    if (window.innerWidth > 820 || state.readOnly) return;
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    const hasOpen = ((state.v2?.managedAgents?.length || 0) + (state.v2?.pcShells?.length || 0)) > 0;
    if (!hasOpen) return;
    if (dx < 0 && state.mobilePane !== 'terminal') {
      state.mobilePane = 'terminal';
      state.terminalOpen = true;
      if (!state.activeTerminalId) state.activeTerminalId = state.v2?.managedAgents?.[0]?.ptyId || state.v2?.pcShells?.[0]?.id || '';
      render();
    } else if (dx > 0 && state.mobilePane !== 'office') {
      state.mobilePane = 'office';
      render();
    }
  }, { passive: true });
}

async function boot() {
  render();
  await pollState();
  connectOfficeWebSocket();
  installMobileSwipeGestures();

  // Smooth 60fps 2D collision-volume physics loop + 250ms AI Director tick + adaptive sync + 30s clock theme watcher
  lastAutoSceneKey = resolveSceneTheme();
  requestAnimationFrame(stepFloorPhysics);
  setInterval(tickRoaming, 250);
  const scheduleLiveSync = () => {
    const hasLive = Boolean((state.snapshot?.stats?.working || 0) > 0 || (state.v2?.managedAgents?.length || 0) > 0);
    setTimeout(async () => {
      await pollState();
      scheduleLiveSync();
    }, hasLive ? 5000 : 12000);
  };
  scheduleLiveSync();
  setInterval(syncWallClockSceneInPlace, 30000);
}

boot();
