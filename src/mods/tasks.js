// 啾啾谷 — tasks module: sign-in, daily tasks, achievements, collection album, profile card.
// Driven only by standard events. Persisted in game.mod('tasks').

const CATS = [
  ['crop', '🌾', '作物'], ['fish', '🐟', '鱼类'], ['bug', '🦋', '昆虫'], ['forage', '🍄', '采集'],
  ['ore', '💎', '矿石'], ['food', '🍲', '料理'], ['furniture', '🪑', '家具'], ['cloth', '👒', '服饰'],
];
const CAT_MAP = Object.fromEntries(CATS.map(c => [c[0], c]));
const MILESTONES = [[25, 100], [50, 250], [75, 500], [100, 1200]];

const SIGNIN = [
  { c: 50, x: 10 }, { c: 80, x: 15 }, { c: 120, x: 20 }, { c: 160, x: 25 },
  { c: 220, x: 30 }, { c: 300, x: 40 }, { c: 600, x: 100 },
];

// daily task templates: id, icon, text, counter key, [min,max] need, per-unit reward weight
const TEMPLATES = [
  ['harvest', '🌾', '收获 {n} 份作物', 'harvest', 3, 8],
  ['plant', '🌱', '播种 {n} 次', 'plant', 3, 8],
  ['water', '💧', '给作物浇水 {n} 次', 'water', 4, 10],
  ['fish', '🎣', '钓起 {n} 条鱼', 'fish', 2, 5],
  ['cook', '🍳', '烹饪 {n} 道料理', 'cook', 2, 4],
  ['serve', '🍽️', '为客人上菜 {n} 次', 'serve', 2, 5],
  ['talk', '💬', '和 {n} 位居民聊天', 'talk', 3, 5],
  ['coins', '🌰', '赚取 {n} 松果', 'coinsEarned', 200, 500],
  ['forage', '🍄', '在森林采集 {n} 样东西', 'forage', 3, 6],
  ['bug', '🦋', '捕捉 {n} 只昆虫', 'bug', 2, 4],
  ['mini', '🎮', '玩 {n} 局小游戏', 'minigame', 1, 2],
  ['feed', '🍖', '喂宠物 {n} 次', 'petFeed', 1, 2],
  ['playpet', '🧶', '陪宠物玩 {n} 次', 'petPlay', 1, 2],
  ['furn', '🪑', '摆放 {n} 件家具', 'furniture', 1, 2],
  ['animal', '🥚', '收集 {n} 次牧场产物', 'animal', 2, 4],
  ['ore', '⛏️', '挖 {n} 块矿石', 'ore', 2, 4],
  ['sell', '🧺', '卖出 {n} 件物品', 'sell', 3, 6],
  ['buy', '🛍️', '购买 {n} 件物品', 'buy', 1, 3],
  ['gift', '🎁', '送出 {n} 份礼物', 'gift', 1, 2],
  ['look', '👗', '换一次新造型', 'look', 1, 1],
  ['visit', '🧭', '串门走访 {n} 个地点', 'visits', 4, 7],
  ['items', '🎒', '获得 {n} 件物品', 'items', 6, 14],
  ['quest', '📜', '完成 {n} 个委托', 'quest', 1, 1],
  ['spend', '💸', '花掉 {n} 松果', 'spent', 100, 300],
];

// achievements: id, icon, name, counter key, description ({n}), tiers
const ACH = [
  ['harvest', '🌾', '丰收之喜', 'harvest', '累计收获 {n} 份作物', [20, 150, 600]],
  ['plant', '🌱', '播种好手', 'plant', '累计播种 {n} 次', [20, 150, 600]],
  ['water', '💧', '细雨润田', 'water', '累计浇水 {n} 次', [30, 250, 1000]],
  ['animal', '🐔', '牧场小帮手', 'animal', '累计收集牧场产物 {n} 次', [10, 80, 300]],
  ['fish', '🎣', '垂钓爱好者', 'fish', '累计钓起 {n} 条鱼', [10, 60, 250]],
  ['bug', '🦋', '追光捕手', 'bug', '累计捕捉 {n} 只昆虫', [10, 60, 250]],
  ['forage', '🍄', '林间拾趣', 'forage', '累计采集 {n} 样东西', [15, 100, 400]],
  ['ore', '⛏️', '叮当矿工', 'ore', '累计挖掘 {n} 块矿石', [10, 60, 250]],
  ['cook', '🍳', '锅铲学徒', 'cook', '累计烹饪 {n} 道料理', [10, 60, 250]],
  ['serve', '🛎️', '热情招待', 'serve', '累计上菜 {n} 次', [10, 80, 300]],
  ['serveCoins', '🥘', '小店红火', 'serveCoins', '上菜累计收入 {n} 松果', [300, 3000, 15000]],
  ['talk', '💬', '谷中话匣子', 'talk', '累计与居民聊天 {n} 次', [10, 80, 300]],
  ['npcs', '🤝', '四海皆友', 'npcs', '结识 {n} 位不同的居民', [3, 6, 10]],
  ['gift', '🎀', '心意传递', 'gift', '累计送出 {n} 份礼物', [3, 20, 80]],
  ['quest', '📜', '委托达人', 'quest', '累计完成 {n} 个委托', [3, 15, 50]],
  ['coinsEarned', '🌰', '松果小富翁', 'coinsEarned', '累计赚取 {n} 松果', [1000, 10000, 80000]],
  ['spent', '💸', '大方买家', 'spent', '累计花费 {n} 松果', [500, 5000, 40000]],
  ['sell', '🧺', '买卖兴隆', 'sell', '累计卖出 {n} 件物品', [20, 150, 600]],
  ['buy', '🛍️', '逛街达人', 'buy', '累计购买 {n} 件物品', [10, 80, 300]],
  ['minigame', '🎮', '游乐场常客', 'minigame', '累计玩 {n} 局小游戏', [5, 30, 120]],
  ['furniture', '🏡', '温馨布置师', 'furniture', '累计摆放 {n} 件家具', [5, 30, 120]],
  ['look', '👗', '时尚弄潮儿', 'look', '累计更换造型 {n} 次', [3, 15, 50]],
  ['petFeed', '🍖', '贴心饲养员', 'petFeed', '累计喂宠物 {n} 次', [5, 40, 150]],
  ['petPlay', '🧶', '快乐玩伴', 'petPlay', '累计陪宠物玩 {n} 次', [5, 40, 150]],
  ['visits', '🧭', '山谷行者', 'visits', '累计走访 {n} 次不同场景', [20, 150, 600]],
  ['weather', '⛅', '观天识云', 'weather', '见证 {n} 次天气变化', [5, 40, 150]],
  ['days', '📅', '住进山谷', 'days', '在啾啾谷生活 {n} 天', [3, 14, 60]],
  ['level', '⭐', '步步高升', 'level', '达到 {n} 级', [5, 15, 30]],
  ['items', '🎒', '囤货小能手', 'items', '累计获得 {n} 件物品', [50, 400, 2000]],
  ['signins', '🎁', '每日打卡', 'signins', '累计签到 {n} 天', [3, 14, 50]],
  ['dailyDone', '📋', '日常达人', 'dailyDone', '累计领取 {n} 个每日任务奖励', [5, 40, 150]],
  ['bonus', '🧰', '满勤宝箱', 'bonus', '开启 {n} 次全勤宝箱', [2, 15, 50]],
  ['album', '📖', '图鉴收藏家', 'album', '图鉴收录 {n} 种物品', [10, 40, 100]],
  ['alb_crop', '🥕', '田园图鉴', 'alb_crop', '收录 {n} 种作物', [3, 8, 16]],
  ['alb_fish', '🐠', '水族图鉴', 'alb_fish', '收录 {n} 种鱼类', [3, 8, 16]],
  ['alb_bug', '🐞', '虫虫图鉴', 'alb_bug', '收录 {n} 种昆虫', [3, 8, 16]],
  ['alb_forage', '🌿', '林地图鉴', 'alb_forage', '收录 {n} 种采集品', [3, 8, 16]],
  ['alb_ore', '💎', '矿脉图鉴', 'alb_ore', '收录 {n} 种矿石', [2, 5, 10]],
  ['alb_food', '🍱', '美食图鉴', 'alb_food', '收录 {n} 种料理', [3, 8, 16]],
  ['alb_furniture', '🛋️', '家居图鉴', 'alb_furniture', '收录 {n} 件家具', [3, 10, 25]],
  ['alb_cloth', '🧢', '衣橱图鉴', 'alb_cloth', '收录 {n} 件服饰', [3, 10, 25]],
  ['ach', '🏆', '成就收割机', 'ach', '解锁 {n} 个成就等级', [10, 40, 90]],
];
const TIER_NAME = ['铜', '银', '金'];
const TIER_ICON = ['🥉', '🥈', '🥇'];
const TIER_COINS = [100, 300, 800];
const TIER_XP = [20, 60, 150];

const FAV = [
  ['harvest', '🌾 种田', '田园农夫'], ['fish', '🎣 钓鱼', '悠闲钓手'], ['bug', '🦋 捕虫', '捕虫小能手'],
  ['forage', '🍄 采集', '森林拾荒者'], ['cook', '🍳 烹饪', '大厨苗子'], ['serve', '🍽️ 招待客人', '热情店员'],
  ['talk', '💬 聊天', '社交明星'], ['minigame', '🎮 小游戏', '游乐场玩家'], ['furniture', '🏡 布置家园', '家居设计师'],
  ['petFeed', '🐾 照顾宠物', '宠物伙伴'], ['ore', '⛏️ 挖矿', '矿洞探险家'], ['quest', '📜 做委托', '热心居民'],
];

// ---- weekly layer ----
const WEEK_LEN = 7;
const WEEK_TIERS = [[60, 300, 40, ''], [140, 600, 80, ''], [240, 1000, 130, ''], [360, 1800, 220, 'keep_week_star']];
const WEEK_THEMES = [
  { id: 'fish', icon: '🎣', name: '潮声垂钓周', keys: ['fish', 'serve'], tip: '钓鱼、上菜积分翻倍' },
  { id: 'harvest', icon: '🌾', name: '金穗丰收周', keys: ['harvest', 'animal', 'plant'], tip: '播种、收获、牧场积分翻倍' },
  { id: 'wood', icon: '🍄', name: '林间寻宝周', keys: ['forage', 'bug', 'ore'], tip: '采集、捕虫、挖矿积分翻倍' },
  { id: 'cook', icon: '🍳', name: '灶台飘香周', keys: ['cook', 'serve'], tip: '烹饪、上菜积分翻倍' },
  { id: 'friend', icon: '🎈', name: '邻里欢聚周', keys: ['talk', 'gift', 'minigame'], tip: '聊天、送礼、小游戏积分翻倍' },
  { id: 'home', icon: '🏡', name: '巧手家园周', keys: ['furniture', 'look', 'petFeed', 'petPlay'], tip: '布置、造型、陪宠物积分翻倍' },
];
// counter key -> weekly points per unit (standard events feed these through inc)
const WEEK_PTS = {
  plant: 1, harvest: 1, animal: 2, fish: 2, forage: 1, bug: 2, ore: 2, cook: 2, serve: 2, talk: 1, gift: 3,
  minigame: 3, quest: 10, furniture: 2, look: 3, petFeed: 1, petPlay: 1,
};

// ---- 谷民手册: 30 long-term milestones, 6 chapters x 5 ----
const HB_CHAPTERS = ['新居民篇', '田园山林篇', '山谷生活篇', '匠心篇', '名望篇', '传奇篇'];
// id, icon, name, counter key, target, coins, xp, keepsake
const HB = [
  ['visit', '🧭', '初来乍到', 'visits', 3, 60, 10],
  ['seed', '🌱', '第一把种子', 'plant', 3, 60, 10],
  ['reap', '🌾', '第一份收成', 'harvest', 5, 80, 12],
  ['neigh', '👋', '认识邻居', 'npcs', 3, 80, 12],
  ['rod', '🎣', '垂钓初体验', 'fish', 3, 100, 15],
  ['wood', '🍄', '林间小径', 'forage', 8, 120, 18],
  ['moth', '🦋', '追逐蝴蝶', 'bug', 5, 120, 18],
  ['spoon', '🍳', '第一道料理', 'cook', 5, 140, 20],
  ['play', '🎮', '游乐场开张', 'minigame', 4, 140, 20],
  ['nest', '🪑', '布置小窝', 'furniture', 4, 160, 24],
  ['pet', '🐾', '毛茸茸的朋友', 'petFeed', 6, 160, 24],
  ['mine', '⛏️', '叮当声声', 'ore', 8, 180, 28],
  ['sign3', '🎁', '三日之约', 'signins', 3, 200, 30],
  ['lv5', '⭐', '小有名气', 'level', 5, 200, 30],
  ['help', '📜', '乐于助人', 'quest', 4, 240, 36, 'keep_hb_feather'],
  ['alb10', '📖', '图鉴起步', 'album', 10, 260, 40],
  ['host', '🛎️', '小店迎客', 'serve', 15, 280, 42],
  ['ranch', '🐔', '牧场晨光', 'animal', 15, 300, 45],
  ['habit', '📋', '日常习惯', 'dailyDone', 15, 320, 48],
  ['style', '👗', '爱美之心', 'look', 4, 320, 48],
  ['friends', '🤝', '山谷好友', 'npcs', 8, 400, 60],
  ['rich', '🌰', '松果满仓', 'coinsEarned', 5000, 450, 70],
  ['full', '🧰', '满勤常客', 'bonus', 6, 480, 72],
  ['lv12', '🌟', '声名远播', 'level', 12, 520, 80],
  ['weeks', '🗓️', '周周有获', 'weekTiers', 8, 560, 85],
  ['alb40', '📚', '博物之心', 'album', 40, 700, 100],
  ['ach20', '🏆', '荣誉渐满', 'ach', 20, 800, 110],
  ['days30', '📅', '山谷老住户', 'days', 30, 900, 120],
  ['rich2', '💰', '松果大亨', 'coinsEarned', 40000, 1200, 150],
  ['heart', '💖', '谷民之心', '@hb', 29, 2000, 300, 'keep_hb_crest'],
];
const HB_DESC = { weekTiers: '累计领取 {n} 档每周奖励', '@hb': '完成手册里其余 {n} 项目标' };

// ---- titles: id, name, achievement id, tier (or handbook count) ----
const TITLES = [
  ['t_farm1', '田园新手', 'harvest', 1], ['t_farm3', '金穗农夫', 'harvest', 3], ['t_fish2', '潮声钓客', 'fish', 2],
  ['t_fish3', '万鱼之友', 'fish', 3], ['t_bug2', '追光者', 'bug', 2], ['t_forage2', '林间拾遗者', 'forage', 2],
  ['t_ore2', '山腹探宝人', 'ore', 2], ['t_cook2', '灶台能手', 'cook', 2], ['t_serve3', '笑脸店员', 'serve', 3],
  ['t_friend', '邻里挚友', 'npcs', 3], ['t_quest2', '可靠的帮手', 'quest', 2], ['t_album3', '山谷博物家', 'album', 3],
  ['t_rich3', '松果大户', 'coinsEarned', 3], ['t_days3', '老住户', 'days', 3], ['t_ach3', '荣誉满身', 'ach', 3],
  ['t_sign3', '风雨无阻', 'signins', 3], ['t_hb', '谷民楷模', '@hb', 30],
];

// ---- exclusive keepsakes (cat misc) ----
const KEEP = [
  ['keep_wind_ear', '🌾', '麦穗风铃', '用金色麦穗串成的小风铃，微风一吹就叮铃作响。', '风铃轻轻响了一声，像是田野在对你说“收成真好”。'],
  ['keep_tide_whistle', '🐚', '潮声贝哨', '一只会唱歌的小贝壳，里面藏着湖面的回声。', '你对着贝哨吹了口气，耳边响起了远处湖水拍岸的声音。'],
  ['keep_amber_moth', '🦋', '琥珀蝶标本', '封存在琥珀里的小蝴蝶，翅膀上还闪着微光。', '你把琥珀举向阳光，蝴蝶的翅膀像是又扇动了一下。'],
  ['keep_copper_ladle', '🥄', '老铜汤勺', '用得发亮的小铜勺，据说能让汤多一分香。', '你拿起铜勺比划了两下，肚子“咕噜”叫了起来。'],
  ['keep_bookmark', '🔖', '羽毛书签', '图鉴专用的羽毛书签，夹在哪一页都好看。', '你把书签夹进图鉴，翻到的下一页，似乎又有新发现。'],
  ['keep_valley_badge', '🏅', '山谷纪念章', '送给老住户的纪念章，背面刻着一朵小花。', '你把纪念章别在胸前，路过的邻居都向你点头微笑。'],
  ['keep_helper_pin', '📌', '热心别针', '“有事尽管找我”的小别针，邻居们都认得它。', '你别上别针，立刻觉得自己像个靠谱的大啾啾了。'],
  ['keep_host_bell', '🔔', '迎客小铃', '小店门口那种清脆的小铃铛。', '叮铃——仿佛有客人推门而入：“老板，来份招牌！”'],
  ['keep_week_star', '🌟', '周冠星徽', '把一周目标全部收下的人，才会得到的星形徽章。', '星徽在手心里暖暖的，好像在说：这一周，你做得很棒。'],
  ['keep_hb_feather', '🪶', '手册羽笔', '谷民手册的专用羽笔，写下的每一笔都会发光。', '你用羽笔在空中写了个“啾”，字迹闪了一下才消失。'],
  ['keep_hb_crest', '🛡️', '谷民之心纹章', '完成整本谷民手册的人才能拥有的纹章。', '纹章亮起柔和的光，整座山谷仿佛都在轻声为你鼓掌。'],
];
const ACH_KEEP = {
  harvest: 'keep_wind_ear', fish: 'keep_tide_whistle', bug: 'keep_amber_moth', cook: 'keep_copper_ladle',
  album: 'keep_bookmark', days: 'keep_valley_badge', quest: 'keep_helper_pin', serve: 'keep_host_bell',
};

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => (n >= 10000 ? (n / 10000).toFixed(n % 10000 ? 1 : 0) + '万' : String(n));

export default function install(game) {
  let S = null;            // persisted state
  let rewarding = false;   // true while we pay out rewards (not counted as earned)
  let curBody = null, tab = 'sign', albCat = 'crop', lastBadge = -1;
  let autoDay = -1, autoWait = 2.5, chkT = 0;
  const catCount = {};
  for (const k of KEEP) {
    game.items?.define?.({
      id: k[0], name: k[2], icon: k[1], desc: k[3], cat: 'misc', buy: null, sell: null, shop: null,
      use(g) { (g || game).ui?.dialog?.({ speaker: k[2], portrait: k[1], text: k[4] }); return false; },
    });
  }
  game.tasks = {
    title: () => S?.title || '',
    stats: () => S ? {
      title: S.title || '', days: val('days'), level: game.state?.level || 1, streak: S.signin.streak,
      rest: S.signin.rest, weekPoints: S.week.pts, weekTheme: theme().name, handbook: Object.keys(S.hb.claimed).length,
      achievements: val('ach'), album: val('album'),
    } : {},
  };

  const today = () => game.state?.time?.day ?? 1;
  const cnt = k => S.counters[k] || 0;
  const inc = (k, n = 1) => {
    S.counters[k] = (S.counters[k] || 0) + n;
    if (WEEK_PTS[k] && S.week) addPts(WEEK_PTS[k] * n, k);
  };
  const weekIdx = () => Math.floor((today() - 1) / WEEK_LEN);
  const theme = () => WEEK_THEMES[(S.week?.theme ?? 0) % WEEK_THEMES.length];
  function addPts(p, key) {
    if (!S.week || !p) return;
    S.week.pts += theme().keys.includes(key) ? p * 2 : p;
  }
  const keepDef = id => KEEP.find(k => k[0] === id);
  function giveKeep(id) {
    if (!id || S.keeps[id]) return false;
    S.keeps[id] = 1;
    game.inv?.add?.(id, 1);
    const d = keepDef(id);
    toast(`获得专属纪念品：${d ? d[2] : id}`, d ? d[1] : '🎁');
    return true;
  }

  function allItems() {
    const a = game.items?.all?.();
    if (!a) return [];
    if (Array.isArray(a)) return a;
    if (a instanceof Map) return [...a.values()];
    return Object.values(a);
  }

  function val(k) {
    if (k === 'level') return game.state?.level || 1;
    if (k === 'album') return Object.keys(S.album).length;
    if (k === 'npcs') return Object.keys(S.npcs).length;
    if (k === '@hb') return Object.keys(S.hb.claimed).filter(i => i !== 'heart').length;
    if (k === 'ach') return S.ach ? Object.values(S.ach).reduce((a, o) => a + (o.t || 0), 0) : 0;
    if (k.startsWith('alb_')) return catCount[k.slice(4)] || 0;
    return cnt(k);
  }

  function give(c, x) {
    rewarding = true;
    try { if (c) game.coins?.add?.(c); if (x) game.addXp?.(x); } finally { rewarding = false; }
  }
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const sfx = n => game.audio?.sfx?.(n);

  // ---------- daily tasks ----------
  function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  function genDaily() {
    const day = today();
    const r = rng(day * 7 + 13 + (S.counters.days || 0));
    const pool = TEMPLATES.slice();
    const list = [];
    while (list.length < 5 && pool.length) {
      const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
      let need = t[4] + Math.floor(r() * (t[5] - t[4] + 1));
      if (need > 20) need = Math.round(need / 50) * 50 || t[4];
      const w = t[3] === 'coinsEarned' || t[3] === 'spent' ? need / 40 : need;
      list.push({
        tid: t[0], need, base: cnt(t[3]), done: false, claimed: false,
        c: Math.round(40 + Math.min(w, 10) * 12), x: Math.round(8 + Math.min(w, 10) * 3),
      });
    }
    S.daily = { day, list, bonusClaimed: false };
  }
  const tpl = tid => TEMPLATES.find(t => t[0] === tid);
  const prog = t => Math.max(0, Math.min(t.need, cnt(tpl(t.tid)[3]) - t.base));

  function checkDaily() {
    let changed = false;
    for (const t of S.daily.list) {
      if (!t.done && prog(t) >= t.need) {
        t.done = true; changed = true;
        const d = tpl(t.tid);
        toast('每日任务完成：' + d[2].replace('{n}', t.need), d[1]);
        sfx('success');
        game.emit('task:complete', { id: t.tid });
      }
    }
    return changed;
  }

  function claimTask(i) {
    const t = S.daily.list[i];
    if (!t || !t.done || t.claimed) return;
    t.claimed = true; inc('dailyDone');
    give(t.c, t.x); sfx('coin'); addPts(10, tpl(t.tid)[3]);
    toast(`获得 ${t.c} 🌰 +${t.x} 经验`, '📋');
    game.save?.();
  }
  function bonusReady() { return S.daily.list.every(t => t.claimed) && !S.daily.bonusClaimed; }
  function claimBonus() {
    if (!bonusReady()) return;
    S.daily.bonusClaimed = true; inc('bonus');
    give(400, 80); sfx('levelup'); addPts(20, '');
    toast('全勤宝箱开启！获得 400 🌰 +80 经验', '🧰');
    game.save?.();
  }

  // ---------- sign-in ----------
  function signAvailable() { return S.signin.last !== today(); }
  // what happens if the player signs in now
  function signPlan() {
    const g = S.signin, t = today();
    if (g.last === t) return { st: g.streak, mode: 'done', gap: 0 };
    if (!g.last || !g.streak) return { st: 1, mode: 'new', gap: 0 };
    const gap = t - g.last - 1;
    if (gap <= 0) return { st: g.streak + 1, mode: 'cont', gap };
    if (gap === 1 && g.rest > 0) return { st: g.streak + 1, mode: 'rest', gap };
    if (g.streak % 7 === 6 && gap <= 2) return { st: g.streak + 1, mode: 'late', gap };   // late claim of day 7
    return { st: 1, mode: 'reset', gap };
  }
  const nextStreak = () => signPlan().st;
  function claimSign() {
    if (!signAvailable()) return;
    const pl = signPlan(), st = pl.st;
    const r = SIGNIN[(st - 1) % 7];
    if (pl.mode === 'rest') { S.signin.rest--; toast('休息券帮你抵掉了一天，连签继续！', '🛌'); }
    S.signin.streak = st; S.signin.last = today(); inc('signins');
    S.signin.best = Math.max(S.signin.best || 0, st);
    give(r.c, r.x); sfx('coin');
    toast(pl.mode === 'late' ? `补领成功！第 ${st} 天大礼，获得 ${r.c} 🌰 +${r.x} 经验`
      : pl.mode === 'reset' ? `欢迎回来！新的一轮开始啦，获得 ${r.c} 🌰 +${r.x} 经验`
      : `签到成功！第 ${st} 天，获得 ${r.c} 🌰 +${r.x} 经验`, '🎁');
    if (cnt('signins') % 7 === 0 && S.signin.rest < 2) { S.signin.rest++; toast('累计签到满 7 天，获得 1 张休息券', '🛌'); }
    game.save?.();
  }

  // ---------- achievements ----------
  function checkAch() {
    for (const a of ACH) {
      const rec = S.ach[a[0]] || (S.ach[a[0]] = { t: 0, c: 0 });
      const v = val(a[3]);
      while (rec.t < 3 && v >= a[5][rec.t]) {
        rec.t++;
        toast(`成就解锁：${a[2]} ${TIER_NAME[rec.t - 1]}`, TIER_ICON[rec.t - 1]);
        sfx('success');
        game.emit('achievement:unlock', { id: a[0], tier: rec.t });
      }
    }
  }
  function claimAch(id) {
    const rec = S.ach[id]; if (!rec) return;
    let c = 0, x = 0;
    while (rec.c < rec.t) { c += TIER_COINS[rec.c]; x += TIER_XP[rec.c]; rec.c++; }
    if (c) { give(c, x); sfx('coin'); toast(`成就奖励 ${c} 🌰 +${x} 经验`, '🏆'); if (rec.c >= 3) giveKeep(ACH_KEEP[id]); game.save?.(); }
  }
  const achClaimable = () => ACH.reduce((n, a) => { const r = S.ach[a[0]]; return n + (r && r.c < r.t ? 1 : 0); }, 0);

  // ---------- album ----------
  function recordItem(id, silent) {
    if (S.album[id]) return;
    const def = game.items?.get?.(id);
    if (!def || !CAT_MAP[def.cat]) return;
    S.album[id] = def.cat;
    catCount[def.cat] = (catCount[def.cat] || 0) + 1;
    if (!silent) toast(`图鉴新增：${def.name}`, def.icon || '📖');
  }
  function catStats(cat) {
    const list = allItems().filter(d => d.cat === cat);
    const got = list.filter(d => S.album[d.id]).length;
    const total = list.length;
    return { list, got, total, pct: total ? Math.floor(got * 100 / total) : 0 };
  }
  function albClaimable(cat) {
    const st = catStats(cat);
    const done = S.albumClaimed[cat] || 0;
    let n = 0;
    for (let i = done; i < MILESTONES.length; i++) if (st.total && st.pct >= MILESTONES[i][0]) n++; else break;
    return n;
  }
  function claimAlb(cat) {
    let c = 0, k = S.albumClaimed[cat] || 0;
    const st = catStats(cat);
    while (k < MILESTONES.length && st.total && st.pct >= MILESTONES[k][0]) { c += MILESTONES[k][1]; k++; }
    if (c) { S.albumClaimed[cat] = k; give(c, Math.round(c / 5)); sfx('coin'); toast(`图鉴里程碑奖励 ${c} 🌰`, '📖'); game.save?.(); }
  }

  // ---------- weekly track ----------
  function newWeek() {
    const idx = weekIdx();
    S.week = { idx, theme: idx % WEEK_THEMES.length, pts: 0, claimed: [false, false, false, false], seen: 0 };
  }
  function claimWeekTier(i, auto) {
    const w = S.week, t = WEEK_TIERS[i];
    if (!t || w.claimed[i] || w.pts < t[0]) return 0;
    w.claimed[i] = true; inc('weekTiers');
    give(t[1], t[2]);
    if (t[3]) giveKeep(t[3]);
    if (!auto) { sfx('coin'); toast(`每周奖励 ${t[1]} 🌰 +${t[2]} 经验`, '🗓️'); game.save?.(); }
    return t[1];
  }
  function rollWeek() {
    if (S.week && S.week.idx === weekIdx()) return;
    if (S.week) {   // pay out whatever was reached but not claimed, then show a summary card
      let auto = 0;
      WEEK_TIERS.forEach((t, i) => { auto += claimWeekTier(i, true); });
      const th = WEEK_THEMES[S.week.theme % WEEK_THEMES.length];
      S.weekSummary = { idx: S.week.idx, theme: th.name, icon: th.icon, pts: S.week.pts,
        tiers: S.week.claimed.filter(Boolean).length, auto };
      toast(`上周总结：${S.week.pts} 积分，达成 ${S.weekSummary.tiers}/4 档${auto ? '，未领奖励已自动发放' : ''}`, '🗓️');
    }
    newWeek();
  }
  function weekClaimable() { return WEEK_TIERS.reduce((n, t, i) => n + (!S.week.claimed[i] && S.week.pts >= t[0] ? 1 : 0), 0); }
  function checkWeek() {
    WEEK_TIERS.forEach((t, i) => {
      if (S.week.seen <= i && S.week.pts >= t[0]) { S.week.seen = i + 1; toast(`每周目标第 ${i + 1} 档达成！`, '🗓️'); sfx('success'); }
    });
  }

  // ---------- 谷民手册 ----------
  const hbDone = m => val(m[3]) >= m[4];
  function hbDesc(m) {
    const a = ACH.find(x => x[3] === m[3]);
    return (HB_DESC[m[3]] || (a ? a[4] : '达成目标 {n}')).replace('{n}', fmt(m[4]));
  }
  function checkHb() {
    for (const m of HB) if (!S.hb.seen[m[0]] && hbDone(m)) {
      S.hb.seen[m[0]] = 1; toast(`谷民手册：「${m[2]}」达成，快去领取奖励`, m[1]); sfx('success');
    }
  }
  function claimHb(id) {
    const m = HB.find(x => x[0] === id);
    if (!m || S.hb.claimed[id] || !hbDone(m)) return;
    S.hb.claimed[id] = 1; S.hb.seen[id] = 1;
    give(m[5], m[6]); sfx('coin');
    toast(`手册奖励 ${m[5]} 🌰 +${m[6]} 经验`, m[1]);
    if (m[7]) giveKeep(m[7]);
    game.save?.();
  }
  const hbClaimable = () => HB.reduce((n, m) => n + (!S.hb.claimed[m[0]] && hbDone(m) ? 1 : 0), 0);

  // ---------- titles ----------
  function titleUnlocked(t) {
    if (t[2] === '@hb') return Object.keys(S.hb.claimed).length >= t[3];
    return (S.ach[t[2]]?.t || 0) >= t[3];
  }
  function equipTitle(id) {
    const t = TITLES.find(x => x[0] === id);
    if (!t || !titleUnlocked(t) || S.titleId === id) { S.titleId = ''; S.title = ''; }
    else { S.titleId = id; S.title = t[1]; }
    game.emit?.('title:change', { title: S.title });
    game.save?.();
  }

  // ---------- badges ----------
  function claimCount() {
    let n = signAvailable() ? 1 : 0;
    n += S.daily.list.filter(t => t.done && !t.claimed).length;
    if (bonusReady()) n++;
    n += achClaimable() + weekClaimable() + hbClaimable();
    for (const c of CATS) n += albClaimable(c[0]) ? 1 : 0;
    return n;
  }
  function tabDot(k) {
    if (k === 'sign') return signAvailable();
    if (k === 'daily') return S.daily.list.some(t => t.done && !t.claimed) || bonusReady();
    if (k === 'week') return weekClaimable() > 0 || (S.weekSummary && !S.weekSummary.seen);
    if (k === 'hb') return hbClaimable() > 0;
    if (k === 'ach') return achClaimable() > 0;
    if (k === 'album') return CATS.some(c => albClaimable(c[0]) > 0);
    return false;
  }
  function refreshBadge() {
    const n = claimCount();
    if (n !== lastBadge) { lastBadge = n; game.ui?.setBadge?.('tasks', n); }
  }

  // ---------- panel ----------
  function open(t) {
    if (t) tab = t;
    game.ui?.openPanel?.({
      id: 'tasks', title: '🎁 啾啾手册', width: 560,
      render(body) { curBody = body; draw(); },
      onClose() { curBody = null; },
    });
  }

  function bar(p, max) { return `<div class="cv-bar"><i style="width:${Math.round(100 * Math.min(1, p / Math.max(1, max)))}%"></i></div>`; }

  function viewSign() {
    const pl = signPlan(), avail = signAvailable();
    const cur = avail ? pl.st : S.signin.streak;
    const idx = ((cur - 1) % 7 + 7) % 7;
    const note = { rest: '你错过了一天，休息券会自动帮你抵掉，连签不会断。',
      late: '第 7 天的大礼还在等你，现在补领也来得及。',
      reset: `已经 ${pl.gap} 天没见啦，欢迎回来！今天从第 1 天重新攒起，慢慢来就好。`,
      new: '每天来领一份小礼物吧。', cont: '今天的礼物已经备好。', done: '今天的份已经收下，明天见。' }[pl.mode];
    let h = `<p class="cv-muted">${note} 当前连续 <b>${S.signin.streak}</b> 天（最长 ${S.signin.best || S.signin.streak} 天）。</p>
      <div class="tk-rest">🛌 休息券 ${'🎫'.repeat(S.signin.rest)}${'▫️'.repeat(2 - S.signin.rest)} <small class="cv-muted">累计签到每满 7 天获得 1 张，最多存 2 张，漏签一天时自动使用</small></div><div class="tk-track">`;
    SIGNIN.forEach((r, i) => {
      const got = avail ? i < idx : i <= idx && S.signin.streak > 0;
      const now = avail && i === idx;
      h += `<div class="tk-day${got ? ' got' : ''}${now ? ' now' : ''}${i === 6 ? ' big' : ''}"><small>第${i + 1}天</small><div class="tk-ic">${i === 6 ? '🧰' : '🌰'}</div><b>${r.c}</b><small>+${r.x} 经验</small>${got ? '<span class="tk-ck">✔</span>' : ''}</div>`;
    });
    const label = avail ? (pl.mode === 'late' ? '补领第 7 天大礼' : '今日签到') : '今日已签到 ✔';
    h += `</div><div style="text-align:center;margin-top:12px"><button class="cv-btn primary" data-act="sign" ${avail ? '' : 'disabled'}>${label}</button></div>`;
    return h;
  }

  function viewWeek() {
    const w = S.week, th = theme();
    const left = WEEK_LEN - ((today() - 1) % WEEK_LEN);
    const max = WEEK_TIERS[3][0];
    let h = '';
    const sm = S.weekSummary;
    if (sm && !sm.seen) {
      h += `<div class="cv-card tk-sum"><b>🗓️ 上周总结 · ${sm.icon} ${esc(sm.theme)}</b><div>共获得 <b>${sm.pts}</b> 积分，达成 <b>${sm.tiers}/4</b> 档奖励${sm.auto ? `（未领取的奖励已自动发放 ${sm.auto} 🌰）` : ''}。</div>
        <button class="cv-btn" data-act="sum">收下 · 新的一周开始啦</button></div>`;
    }
    h += `<div class="cv-card tk-theme"><div class="tk-ic">${th.icon}</div><div><b>本周主题：${esc(th.name)}</b><br><small class="cv-muted">${esc(th.tip)} · 本周还剩 ${left} 天</small></div></div>`;
    h += `<p class="cv-muted">本周积分 <b>${w.pts}</b> / ${max}。每日任务 +10，全勤宝箱 +20，委托 +10，日常活动也会累积积分，下周一到自动重置。</p><div class="tk-wk">`;
    WEEK_TIERS.forEach((t, i) => {
      const ok = w.pts >= t[0], got = w.claimed[i];
      h += `<div class="cv-card tk-tier${got ? ' got' : ok ? ' rdy' : ''}"><small>第 ${i + 1} 档 · ${t[0]} 分</small><div class="tk-ic">${got ? '✅' : i === 3 ? '🌟' : '🎁'}</div><b>${t[1]} 🌰</b><small>+${t[2]} 经验${t[3] ? ' + 纪念品' : ''}</small>
        <button class="cv-btn ${ok && !got ? 'primary' : ''}" data-act="wk" data-i="${i}" ${ok && !got ? '' : 'disabled'}>${got ? '已领取' : ok ? '领取' : '未达成'}</button></div>`;
    });
    h += `</div>${bar(w.pts, max)}`;
    return h;
  }

  function viewHb() {
    const done = HB.filter(m => S.hb.claimed[m[0]]).length;
    const next = HB.find(m => !S.hb.claimed[m[0]]);
    let h = `<p class="cv-muted">谷民手册记录着你在山谷里的成长，共 30 项目标。已完成 <b>${done}</b> / 30。</p>${bar(done, 30)}`;
    if (next) {
      const v = Math.min(val(next[3]), next[4]);
      h += `<div class="cv-card tk-next"><div class="tk-ic">${next[1]}</div><div class="tk-mid"><small class="cv-muted">下一个目标</small><b>${esc(next[2])}</b><small>${esc(hbDesc(next))}</small>${bar(v, next[4])}<small class="cv-muted">${fmt(v)}/${fmt(next[4])} · 奖励 ${next[5]} 🌰${next[7] ? ' + 纪念品' : ''}</small></div></div>`;
    }
    HB_CHAPTERS.forEach((ch, c) => {
      h += `<div class="tk-ch">${ch} <small class="cv-muted">${HB.slice(c * 5, c * 5 + 5).filter(m => S.hb.claimed[m[0]]).length}/5</small></div>`;
      HB.slice(c * 5, c * 5 + 5).forEach(m => {
        const cl = S.hb.claimed[m[0]], ok = hbDone(m), v = Math.min(val(m[3]), m[4]);
        h += `<div class="tk-node${cl ? ' got' : ok ? ' rdy' : m === next ? ' cur' : ''}"><span class="tk-dot">${cl ? '✔' : ok ? '!' : '○'}</span><div class="tk-ic">${m[1]}</div>
          <div class="tk-mid"><b>${esc(m[2])}</b><small class="cv-muted">${esc(hbDesc(m))}${cl ? '' : ` · ${fmt(v)}/${fmt(m[4])}`}</small></div>
          <button class="cv-btn ${ok && !cl ? 'primary' : ''}" data-act="hb" data-id="${m[0]}" ${ok && !cl ? '' : 'disabled'}>${cl ? '已领取' : ok ? '领取' : m[5] + '🌰'}</button></div>`;
      });
    });
    return h;
  }

  function viewDaily() {
    let h = `<p class="cv-muted">每天清晨刷新 5 个任务，全部领取后可开启全勤宝箱。</p>`;
    S.daily.list.forEach((t, i) => {
      const d = tpl(t.tid), p = prog(t);
      h += `<div class="cv-card tk-row"><div class="tk-ic">${d[1]}</div><div class="tk-mid"><b>${esc(d[2].replace('{n}', t.need))}</b>${bar(p, t.need)}<small class="cv-muted">${p}/${t.need} · 奖励 ${t.c} 🌰 +${t.x} 经验</small></div>
        <button class="cv-btn ${t.done && !t.claimed ? 'primary' : ''}" data-act="task" data-i="${i}" ${t.done && !t.claimed ? '' : 'disabled'}>${t.claimed ? '已领取' : t.done ? '领取' : '进行中'}</button></div>`;
    });
    const done = S.daily.list.filter(t => t.claimed).length;
    h += `<div class="cv-card tk-row"><div class="tk-ic">🧰</div><div class="tk-mid"><b>全勤宝箱</b>${bar(done, 5)}<small class="cv-muted">${done}/5 · 奖励 400 🌰 +80 经验</small></div>
      <button class="cv-btn ${bonusReady() ? 'primary' : ''}" data-act="bonus" ${bonusReady() ? '' : 'disabled'}>${S.daily.bonusClaimed ? '已开启' : '开启'}</button></div>`;
    return h;
  }

  function viewAch() {
    const unlocked = val('ach');
    let h = `<p class="cv-muted">已解锁 <b>${unlocked}</b> / ${ACH.length * 3} 个成就等级。</p>`;
    for (const a of ACH) {
      const rec = S.ach[a[0]] || { t: 0, c: 0 };
      const v = val(a[3]);
      const tgt = a[5][Math.min(rec.t, 2)];
      const claim = rec.c < rec.t;
      h += `<div class="cv-card tk-row${rec.t ? '' : ' dim'}"><div class="tk-ic">${a[1]}</div><div class="tk-mid"><b>${esc(a[2])} <span class="tk-tier">${rec.t ? TIER_ICON[rec.t - 1] : '🔒'}</span></b>
        <small class="cv-muted">${esc(a[4].replace('{n}', fmt(tgt)))}${ACH_KEEP[a[0]] ? ' · 满级赠送纪念品 ' + keepDef(ACH_KEEP[a[0]])[1] : ''}</small>${bar(Math.min(v, tgt), tgt)}<small class="cv-muted">${fmt(Math.min(v, a[5][2]))}/${fmt(tgt)}${rec.t >= 3 ? ' · 已满级' : ''}</small></div>
        <button class="cv-btn ${claim ? 'primary' : ''}" data-act="ach" data-id="${a[0]}" ${claim ? '' : 'disabled'}>${claim ? '领取' : rec.t ? '已领取' : '未达成'}</button></div>`;
    }
    return h;
  }

  function viewAlbum() {
    const total = CATS.reduce((n, c) => n + catStats(c[0]).total, 0);
    const got = Object.keys(S.album).length;
    let h = `<p class="cv-muted">获得过的物品会自动记录在这里。总收录 <b>${got}</b>${total ? ' / ' + total : ''}。</p><div class="cv-tabs tk-cats">`;
    for (const c of CATS) {
      const s = catStats(c[0]);
      h += `<button class="cv-tab${c[0] === albCat ? ' active' : ''}" data-act="cat" data-id="${c[0]}">${c[1]} ${c[2]} ${s.pct}%${albClaimable(c[0]) ? ' 🔴' : ''}</button>`;
    }
    h += '</div>';
    const s = catStats(albCat);
    h += `<div class="tk-ms">${bar(s.got, s.total || 1)}<small class="cv-muted">${s.got}/${s.total} · 完成度 ${s.pct}%</small><div class="tk-mss">`;
    const done = S.albumClaimed[albCat] || 0;
    MILESTONES.forEach((m, i) => { h += `<span class="${i < done ? 'got' : s.pct >= m[0] ? 'rdy' : ''}">${m[0]}%→${m[1]}🌰</span>`; });
    h += `</div><button class="cv-btn ${albClaimable(albCat) ? 'primary' : ''}" data-act="alb" ${albClaimable(albCat) ? '' : 'disabled'}>领取里程碑奖励</button></div>`;
    h += '<div class="cv-grid tk-grid">';
    if (!s.list.length) h += '<p class="cv-muted">这个分类暂时还没有物品。</p>';
    for (const d of s.list) {
      const has = S.album[d.id];
      h += `<div class="cv-item tk-cell${has ? '' : ' sil'}" title="${has ? esc(d.name) : '未发现'}"><div class="tk-ic">${esc(d.icon || '❔')}</div><small>${has ? esc(d.name) : '???'}</small></div>`;
    }
    return h + '</div>';
  }

  function viewCard() {
    const s = game.state, p = s.player || {};
    let best = null, bv = 0;
    for (const f of FAV) { const v = cnt(f[0]); if (v > bv) { bv = v; best = f; } }
    const look = p.look || {};
    const rows = [
      ['🏠 居住天数', val('days')], ['⭐ 等级', s.level || 1], ['🌰 当前松果', fmt(s.coins || 0)],
      ['💰 累计赚取', fmt(cnt('coinsEarned'))], ['📜 完成委托', cnt('quest')], ['📖 图鉴收录', val('album')],
      ['🏆 成就等级', val('ach') + '/' + ACH.length * 3], ['🎁 连续签到', S.signin.streak + ' 天'], ['📘 谷民手册', Object.keys(S.hb.claimed).length + '/30'], ['🗓️ 本周积分', S.week.pts],
    ];
    let h = `<div class="tk-card"><div class="tk-av" style="background:${esc(look.body || '#ffd36b')}"><span style="background:${esc(look.tuft || '#ff8a65')}"></span>🐤</div>
      <div><h3>${esc(p.name || '啾啾')}${S.title ? ` <small class="tk-badge">${esc(S.title)}</small>` : ''}</h3><div class="cv-muted">${best ? esc(best[2]) : '初来乍到的新居民'}</div>
      <div>最爱活动：<b>${best ? best[1] : '还在探索中'}</b></div></div></div><div class="cv-grid tk-stats">`;
    for (const r of rows) h += `<div class="cv-card tk-stat"><small class="cv-muted">${r[0]}</small><b>${esc(r[1])}</b></div>`;
    h += '</div><p class="cv-muted" style="margin-top:8px">称号（点击佩戴 / 卸下）</p><div class="tk-tags">';
    for (const t of TITLES) {
      const ok = titleUnlocked(t);
      h += `<button class="tk-title${ok ? '' : ' lock'}${S.titleId === t[0] ? ' on' : ''}" data-act="title" data-id="${t[0]}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒 '}${esc(ok ? t[1] : '???')}</button>`;
    }
    h += '</div><p class="cv-muted" style="margin-top:8px">活动次数</p><div class="tk-tags">';
    for (const f of FAV) if (cnt(f[0])) h += `<span>${f[1]} ×${fmt(cnt(f[0]))}</span>`;
    return h + '</div>';
  }

  function draw() {
    if (!curBody) return;
    const T = [['sign', '🎁 签到'], ['daily', '📋 每日'], ['week', '🗓️ 每周'], ['hb', '📘 手册'], ['ach', '🏆 成就'], ['album', '📖 图鉴'], ['card', '🪪 名片']];
    let h = '<div class="cv-tabs">' + T.map(t => `<button class="cv-tab${t[0] === tab ? ' active' : ''}" data-act="tab" data-id="${t[0]}">${t[1]}${tabDot(t[0]) ? ' 🔴' : ''}</button>`).join('') + '</div>';
    h += '<div class="tk-body">' + ({ sign: viewSign, daily: viewDaily, week: viewWeek, hb: viewHb, ach: viewAch, album: viewAlbum, card: viewCard }[tab] || viewSign)() + '</div>';
    const scroll = curBody.querySelector?.('.tk-body')?.scrollTop || 0;
    curBody.innerHTML = h;
    const nb = curBody.querySelector('.tk-body'); if (nb) nb.scrollTop = scroll;
    curBody.onclick = e => {
      const el = e.target.closest?.('[data-act]');
      if (!el || el.disabled) return;
      const a = el.dataset.act, id = el.dataset.id;
      if (a === 'tab') { tab = id; sfx('click'); }
      else if (a === 'cat') { albCat = id; sfx('click'); }
      else if (a === 'sign') claimSign();
      else if (a === 'task') claimTask(+el.dataset.i);
      else if (a === 'bonus') claimBonus();
      else if (a === 'ach') claimAch(id);
      else if (a === 'alb') claimAlb(albCat);
      else if (a === 'wk') claimWeekTier(+el.dataset.i);
      else if (a === 'hb') claimHb(id);
      else if (a === 'sum') S.weekSummary.seen = true;
      else if (a === 'title') equipTitle(id);
      refreshBadge();
      draw();
    };
  }

  const CSS = `
.tk-body{max-height:62vh;overflow-y:auto;padding:4px 2px}
.tk-track{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.tk-day{position:relative;text-align:center;border:2px solid rgba(0,0,0,.12);border-radius:10px;padding:6px 2px;background:rgba(255,255,255,.55);display:flex;flex-direction:column;gap:2px}
.tk-day.big{grid-column:span 1;background:rgba(255,220,120,.5)}
.tk-day.now{border-color:#ff9d3a;box-shadow:0 0 0 3px rgba(255,157,58,.35);animation:tkpulse 1.2s infinite}
.tk-day.got{opacity:.6}.tk-ck{position:absolute;top:2px;right:4px;color:#3a9a4a;font-weight:bold}
@keyframes tkpulse{50%{transform:scale(1.05)}}
.tk-ic{font-size:24px;line-height:1.1}
.tk-row{display:flex;align-items:center;gap:10px;margin:6px 0;padding:8px}
.tk-row.dim{opacity:.85}.tk-mid{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.tk-row .cv-btn{white-space:nowrap}
.tk-grid{grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:6px;margin-top:8px}
.tk-cell{text-align:center;padding:6px 2px}.tk-cell small{display:block;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tk-cell.sil .tk-ic{filter:brightness(0);opacity:.3}
.tk-cats{flex-wrap:wrap}
.tk-ms{display:flex;flex-direction:column;gap:4px;margin:6px 0}
.tk-mss{display:flex;gap:6px;flex-wrap:wrap}.tk-mss span{font-size:12px;padding:2px 6px;border-radius:8px;background:rgba(0,0,0,.07)}
.tk-mss .rdy{background:#ffe08a}.tk-mss .got{background:#b8e6b0;text-decoration:line-through}
.tk-card{display:flex;gap:14px;align-items:center;padding:10px;border-radius:12px;background:rgba(255,255,255,.55)}
.tk-card h3{margin:0 0 2px}
.tk-av{position:relative;width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:34px;flex:none}
.tk-av span{position:absolute;top:-6px;left:26px;width:12px;height:14px;border-radius:50% 50% 0 0}
.tk-stats{grid-template-columns:repeat(2,1fr);gap:6px;margin-top:10px}
.tk-stat{display:flex;flex-direction:column;padding:8px}.tk-stat b{font-size:18px}
.tk-tags{display:flex;flex-wrap:wrap;gap:6px}.tk-tags span{padding:3px 8px;border-radius:10px;background:rgba(0,0,0,.07);font-size:13px}
.tk-rest{margin:6px 0 10px;font-size:14px}
.tk-sum{background:#fff3c8;display:flex;flex-direction:column;gap:6px;padding:10px;margin-bottom:8px}
.tk-theme{display:flex;align-items:center;gap:10px;padding:8px;background:rgba(190,230,255,.55)}
.tk-wk{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}
.tk-tier{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 2px;text-align:center}
.tk-tier.rdy{border:2px solid #ff9d3a;background:#fff0c4}.tk-tier.got{opacity:.65}
.tk-ch{margin:12px 0 4px;font-weight:bold;border-left:4px solid #ff9d3a;padding-left:8px}
.tk-node{position:relative;display:flex;align-items:center;gap:8px;margin:3px 0 3px 8px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.5);border-left:3px dashed rgba(0,0,0,.18)}
.tk-node.got{opacity:.6}.tk-node.rdy{background:#ffe9a8}.tk-node.cur{background:#dff3ff;border-left-color:#3a8ad0}
.tk-dot{width:20px;text-align:center;font-weight:bold;color:#3a9a4a}.tk-node .cv-btn{white-space:nowrap}
.tk-node .tk-ic{font-size:20px}
.tk-next{display:flex;gap:10px;align-items:center;padding:8px;margin:8px 0;background:#e6f6ff;border:2px solid #3a8ad0}
.tk-title{border:0;cursor:pointer;padding:3px 10px;border-radius:10px;background:#fff3c8;font-size:13px}
.tk-title.on{background:#ffb347;font-weight:bold}.tk-title.lock{background:rgba(0,0,0,.07);cursor:default}
.tk-badge{font-size:12px;padding:1px 8px;border-radius:9px;background:#ffb347;vertical-align:middle}
.cv-tabs{flex-wrap:wrap}
@media(max-width:480px){.tk-wk{grid-template-columns:repeat(2,1fr)}.tk-track{grid-template-columns:repeat(4,1fr)}.tk-stats{grid-template-columns:1fr 1fr}}
`;

  game.registerSystem({
    id: 'tasks',
    init() {
      S = game.mod('tasks', {
        counters: {}, ach: {}, album: {}, albumClaimed: {}, npcs: {},
        signin: { last: 0, streak: 0 }, daily: null, started: false,
      });
      if (!S.started) { S.started = true; S.counters.days = 1; }
      S.signin.rest ??= 0; S.signin.best ??= S.signin.streak || 0;
      S.hb ??= { claimed: {}, seen: {} }; S.hb.claimed ??= {}; S.hb.seen ??= {};
      S.keeps ??= {}; S.title ??= ''; S.titleId ??= ''; S.weekSummary ??= null;
      if (S.title && !TITLES.some(t => t[0] === S.titleId)) { S.title = ''; S.titleId = ''; }
      if (S.week) S.week.claimed ??= [false, false, false, false];
      rollWeek();
      if (!S.daily || S.daily.day !== today() || !Array.isArray(S.daily.list)) genDaily();
      // rebuild album counts, scan current inventory silently
      for (const id of Object.keys(S.album)) catCount[S.album[id]] = (catCount[S.album[id]] || 0) + 1;
      for (const id of Object.keys(game.state?.inventory || {})) if (game.state.inventory[id] > 0) recordItem(id, true);

      game.ui?.addStyle?.(CSS);
      game.ui?.addHudButton?.({ id: 'tasks', icon: '🎁', label: '手册', onClick: () => open() });

      const on = (e, f) => game.on(e, f);
      on('day:new', () => {
        inc('days'); genDaily(); rollWeek(); autoWait = 3;
        if (curBody) draw();
      });
      on('crop:plant', () => inc('plant'));
      on('crop:water', () => inc('water'));
      on('crop:harvest', d => inc('harvest', d?.n || 1));
      on('animal:collect', () => inc('animal'));
      on('fish:catch', () => inc('fish'));
      on('forage:pick', () => inc('forage'));
      on('bug:catch', () => inc('bug'));
      on('ore:mine', () => inc('ore'));
      on('cook:done', () => inc('cook'));
      on('serve:done', d => { inc('serve'); inc('serveCoins', d?.coins || 0); });
      on('shop:buy', d => inc('buy', d?.n || 1));
      on('shop:sell', d => inc('sell', d?.n || 1));
      on('npc:talk', d => { inc('talk'); if (d?.npcId) S.npcs[d.npcId] = 1; });
      on('npc:gift', d => { inc('gift'); if (d?.npcId) S.npcs[d.npcId] = 1; });
      on('quest:complete', () => inc('quest'));
      on('minigame:finish', () => inc('minigame'));
      on('furniture:place', () => inc('furniture'));
      on('look:change', () => inc('look'));
      on('pet:feed', () => inc('petFeed'));
      on('pet:play', () => inc('petPlay'));
      on('scene:enter', () => inc('visits'));
      on('weather:change', () => inc('weather'));
      on('coins:change', d => {
        if (rewarding || !d) return;
        if (d.delta > 0) inc('coinsEarned', d.delta); else if (d.delta < 0) inc('spent', -d.delta);
      });
      on('item:add', d => { if (!d) return; inc('items', d.n || 1); recordItem(d.id, false); });

      for (const m of HB) if (hbDone(m)) S.hb.seen[m[0]] = 1;
      checkDaily(); checkAch(); checkWeek(); refreshBadge();
    },
    update(dt) {
      if (!S) return;
      chkT += dt;
      if (chkT >= 0.7) {
        chkT = 0;
        const c1 = checkDaily();
        checkAch(); checkHb(); checkWeek();
        refreshBadge();
        if (curBody && (c1 || ['daily', 'week', 'hb'].includes(tab))) draw();
      }
      // auto-open sign-in once per game day
      if (autoDay !== today() && signAvailable()) {
        autoWait -= dt;
        if (autoWait <= 0) {
          if (!game.ui?.isBlocking?.() && !game.player?.frozen) { autoDay = today(); open('sign'); }
          else autoWait = 2;
        }
      } else if (!signAvailable()) autoDay = today();
    },
  });
}
