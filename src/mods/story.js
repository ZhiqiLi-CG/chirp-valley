// 啾啾谷 · story：原创主线「千羽铃」。过场引擎（对白 / 走位 / 镜头 / 黑边 / 淡入淡出 / 表情 / 标题卡 / 片尾）、
// 📖 故事面板、章节进度与奖励、秘境「回音洞」与石阵解谜、尾声。所有剧情、角色、地名与歌词均为本作原创。

const DEF = {
  ch: 0, phase: 'intro', prog: {}, seen: {}, feathers: 0, stolen: false,
  grottoOpen: false, puzzle: false, ended: false, done: {}, clues: {}, invited: {},
  notes: [], epi: {}, fails: 0, rings: 0,
};

// ------------------------------------------------------------------ cast（全部原创）
const CAST = {
  juanjuan: { name: '卷卷', portrait: '🎈', role: '葫芦气球驾驶员', look: { body: '#f6c453', belly: '#fff3cf', tuft: '#e8743b', cheek: '#ff9e8a', hat: 'story_pilot' } },
  douya: { name: '豆芽', portrait: '🐣', role: '自封的小侦探', scale: 0.82, look: { body: '#b9e57a', belly: '#f4ffd9', tuft: '#5fae3c', cheek: '#ffb3a7', hat: 'story_sprout' } },
  modian: { name: '墨点', portrait: '🎼', role: '音乐老师', look: { body: '#7484b0', belly: '#e3e8f6', tuft: '#2f3550', cheek: '#f2a7b8', accessory: 'story_specs' } },
  banban: { name: '扳扳', portrait: '🔧', role: '风车修理匠', look: { body: '#e98b52', belly: '#ffe2c8', tuft: '#7a4a2a', cheek: '#ff8f7a', hat: 'story_goggles' } },
  tangshuang: { name: '糖霜奶奶', portrait: '🧁', role: '面包房老奶奶', look: { body: '#f3d9e6', belly: '#fffafc', tuft: '#d9a1bf', cheek: '#ff9fb6', hat: 'story_bonnet' } },
  wuwu: { name: '雾雾', portrait: '🌫️', role: '从前的守铃人', look: { body: '#b4b9c4', belly: '#eef0f4', tuft: '#7c8494', cheek: '#d9b8c4', outfit: 'story_cloak' } },
  cloak: { name: '灰斗篷', portrait: '❔', role: '神秘的影子', look: { body: '#b4b9c4', belly: '#eef0f4', tuft: '#7c8494', cheek: '#d9b8c4', outfit: 'story_cloak', hat: 'story_hoodup' } },
  ali: { name: '阿栗', portrait: '🪵', role: '森林边的木匠', look: { body: '#9a6b45', belly: '#e9d3b8', tuft: '#5a3a22', cheek: '#e59a84', hat: 'story_hood' } },
  nanfeng: { name: '南风爷爷', portrait: '🧣', role: '南飞的候鸟', look: { body: '#7fc6c9', belly: '#effafa', tuft: '#3d8a90', cheek: '#f4a7a0', outfit: 'story_scarf' } },
  kin1: { name: '南风家的小孙子', portrait: '🐥', scale: 0.72, look: { body: '#a6e0e2', belly: '#ffffff', tuft: '#5fb0b5', cheek: '#ffb0a8', outfit: 'story_scarf' } },
  kin2: { name: '南风家的小孙女', portrait: '🐥', scale: 0.72, look: { body: '#f7c6a5', belly: '#fff6ee', tuft: '#e0895c', cheek: '#ff9f9f', outfit: 'story_scarf' } },
  kin3: { name: '南风奶奶', portrait: '🧶', look: { body: '#c9b6e4', belly: '#f7f2ff', tuft: '#8a70b8', cheek: '#f3a8c0', outfit: 'story_scarf' } },
  echo: { name: '回声', portrait: '🔮', look: { body: '#9fd8ff', belly: '#e9f7ff', tuft: '#5aa8e0', cheek: '#c6e6ff' } },
  kidali: { name: '小时候的阿栗', portrait: '🪵', scale: 0.7, look: { body: '#b08058', belly: '#f2dfc6', tuft: '#6b452a', cheek: '#f0a08a' } },
  younwu: { name: '年轻的雾雾', portrait: '🌫️', look: { body: '#c9cdd6', belly: '#f6f7fa', tuft: '#8f97a6', cheek: '#e6c3cf', hat: 'story_keeper' } },
};

const KEEPSAKES = [
  { id: 'story_kp_badge', name: '新居民徽章', icon: '🎖️', desc: '落地那天糖霜奶奶别在你胸前的徽章。背面刻着一行小字：「欢迎回家」。', memory: '徽章在阳光下闪了一下。你想起落地时，豆芽一头撞进你怀里的样子。' },
  { id: 'story_kp_feather', name: '会唱歌的蓝羽', icon: '🪶', desc: '豆芽捡到的第一根羽毛。凑近耳朵，能听见很轻很轻的「哆——」。', memory: '你把蓝羽贴在耳边：「哆——」它好像在念你的名字。' },
  { id: 'story_kp_score', name: '墨点的手抄谱', icon: '🎼', desc: '墨点老师连夜抄下的音阶，第七个音的位置空着，旁边画了个问号。', memory: '谱纸边上写着：「休止符也是音乐的一部分。——墨点」' },
  { id: 'story_kp_goggles', name: '扳扳的备用护目镜', icon: '🥽', desc: '镜片上有一道被大风扇刮出来的划痕。扳扳说这叫「荣誉勋章」。', memory: '戴上护目镜，世界变成淡淡的黄色。远处好像传来一声：「包在我身上……大概！」' },
  { id: 'story_kp_lantern', name: '雾雾的萤火灯', icon: '🏮', desc: '一盏用旧铃铛碎片改成的小灯，里面住着三只不怕生的萤火虫。', memory: '萤火灯轻轻亮起来，像有谁在黑暗里小声说：「别怕，我在。」' },
  { id: 'story_kp_whistle', name: '阿栗的木哨', icon: '🪵', desc: '阿栗小时候削的木哨，吹起来是「啾——」的一声。三十年来他一次也没吹过。', memory: '你吹响木哨：「啾——」森林深处，有只鸟回了你一声。' },
  { id: 'story_kp_echo', name: '回声之羽', icon: '✨', desc: '在回音洞里睡了三十年的光。它记得千羽铃最后一次唱歌的声音。', memory: '回声之羽里传出一串很旧很旧的笑声——那是小时候的阿栗。' },
  { id: 'story_kp_bell', name: '千羽铃挂件', icon: '🔔', desc: '扳扳用修铃剩下的边角料做的小挂件。摇一摇，叮铃铃，远方的朋友都会想起回家的路。', memory: '叮铃——叮铃——远处好像有翅膀拍打的声音，正朝山谷飞来。' },
];

const NOTES = {
  legend: { title: '千羽铃的传说', text: '啾啾谷最早的七户人家，各自拔下一根最亮的羽毛，编成了一只会唱歌的铃，挂在小镇广场的钟架上。\n每年第一场雪落下的夜里，铃声会翻过雾山，告诉南飞过冬的亲戚们：家在这里。\n后来，山谷里每来一户新人家，都要往铃里添一根羽毛——所以它叫「千羽铃」。' },
  letter: { title: '南风爷爷的来信', text: '亲爱的姐姐：\n今年我们又在雾山里迷了路，绕了三天三夜，才找到一个山洞躲雪。孩子们问我，外婆住的山谷到底在哪儿呀？我说：等你们听见铃声就知道了。\n可是，已经三十年没有铃声了。\n替我摸摸面包房门口那棵老榛树。\n——你的弟弟 南风' },
  lullaby: { title: '雾雾的摇篮曲', text: '小种子，醒一醒，\n先去晒晒暖太阳；\n风儿翻过高高山，\n雨点落进小溪旁；\n月亮提灯照着路，\n啾啾啾——回到软软的窝。\n\n（雾雾说：千羽铃唱的，就是这首歌。）' },
  storm: { title: '三十年前的风暴夜', text: '三十年前的初雪夜，起了一场好大的风暴。\n一只叫阿栗的小雏鸟偷偷爬上钟架，想做第一个敲响千羽铃的孩子。风太大了，他拽着铃绳拼命摇——铃散了，羽毛被风卷走，第七根落进了森林深处的回音洞。\n第二天，守铃人雾雾对所有人说：「是我没看好铃。」\n然后，她一个人离开了山谷。' },
  echo: { title: '第七个音', text: '回音洞会记住它听过的每一个声音。\n千羽铃的第七个音，从来不是一根旧羽毛。它一直在等一个铃从没听过的声音——一个新来的邻居。\n也就是你。' },
};

// 章节：gate = 开启条件；intro/outro = 过场 id；at = 触发地点（场景 + 角色）；goals 用标准事件计数
const CHAPTERS = [
  { id: 'prologue', num: '序章', title: '乘风而来', sub: '一只葫芦气球，载着你飞过了雾山。', intro: 'prologue', goals: [],
    reward: { coins: 100, xp: 20, items: { story_kp_badge: 1 } } },
  { id: 'ch1', num: '第一章', title: '新邻居', sub: '新家、新邻居、新的一天——还有一根会哼歌的羽毛。', gate: { level: 1 },
    hint: '在啾啾谷安顿下来：认识邻居，种下第一颗种子。',
    goals: [
      { event: 'npc:talk', count: 2, label: '和镇上的居民聊聊天', needs: 'hall' },
      { event: 'crop:plant', count: 1, label: '在农场种下第一颗种子', needs: 'farm' },
      { event: 'crop:harvest', count: 1, label: '收获第一份作物', needs: 'farm' },
    ],
    outro: 'ch1_outro', outroAt: { scene: 'town', host: 'tangshuang', slot: 0 },
    reward: { coins: 150, xp: 40, items: { story_kp_feather: 1 } }, onDone: { feathers: 1, note: 'letter' } },
  { id: 'ch2', num: '第二章', title: '七个音', sub: '羽毛不是普通的羽毛。墨点老师说，它们在找彼此。', gate: { level: 3 },
    hint: '会唱歌的羽毛藏在山谷的各个角落。去森林、海边和草丛里找找看。',
    intro: 'ch2_intro', introAt: { scene: 'town', host: 'modian', slot: 1 },
    goals: [
      { event: 'forage:pick', count: 4, label: '在森林里采集 4 次（留意发光的东西）', needs: 'forest', feather: '灌木丛里，一根羽毛在轻轻哼「来——」' },
      { event: 'fish:catch', count: 1, label: '在海边钓上 1 条鱼', needs: 'beach', feather: '鱼嘴里叼着一根湿漉漉的羽毛，哼着「咪——」' },
      { event: 'bug:catch', count: 1, label: '捉到 1 只虫子', needs: 'forest', feather: '网兜里除了虫子，还有一根唱「发——」的羽毛' },
    ],
    outro: 'ch2_outro', outroAt: { scene: 'town', host: 'modian', slot: 1 },
    reward: { coins: 220, xp: 70, items: { story_kp_score: 1 } }, onIntro: { note: 'legend' }, onDone: { feathers: 4 } },
  { id: 'ch3', num: '第三章', title: '风停了', sub: '风信鸟卡住了，风车不转了，连风筝都趴在地上叹气。', gate: { level: 4 },
    hint: '帮扳扳修好「找风机」：他需要矿石、零件，还有——一顿饭。',
    intro: 'ch3_intro', introAt: { scene: 'town', host: 'banban', slot: 2 },
    goals: [
      { event: 'ore:mine', count: 2, label: '在森林里挖 2 块矿石给扳扳', needs: 'forest', feather: '矿石裂开，里面夹着一根哼「嗦——」的羽毛' },
      { event: 'shop:buy', count: 1, label: '在商店买 1 样东西（扳扳说什么零件都行）', needs: 'shop' },
      { event: 'cook:done', count: 1, label: '做 1 道菜给饿坏了的扳扳', needs: 'restaurant', feather: '面粉袋底下，一根羽毛哼着「啦——」' },
    ],
    outro: 'ch3_outro', outroAt: { scene: 'town', host: 'banban', slot: 2 },
    reward: { coins: 260, xp: 90, items: { story_kp_goggles: 1 } }, onDone: { feathers: 6, stolen: true } },
  { id: 'ch4', num: '第四章', title: '灰斗篷', sub: '羽毛不见了。侦探豆芽，正式开工。', gate: { level: 5 },
    hint: '跟着豆芽调查灰斗篷留下的线索，再捉些萤火虫照亮夜里的林子。',
    intro: 'ch4_intro', introAt: { scene: 'town', host: 'douya', slot: 3 },
    goals: [
      { event: 'story:clue', count: 3, label: '调查 3 处线索（小镇 · 海边 · 森林）', unique: 'id' },
      { event: 'bug:catch', count: 2, label: '捉 2 只虫子，借它们的光', needs: 'forest' },
    ],
    outro: 'ch4_outro', outroAt: { scene: 'forest', host: 'cloak', near: 'hollow' },
    reward: { coins: 300, xp: 110, items: { story_kp_lantern: 1 } }, onDone: { feathers: 6, stolen: false, note: 'lullaby' } },
  { id: 'ch5', num: '第五章', title: '裂缝里的歌', sub: '第七根羽毛还在等。有人藏了一个三十年的秘密。', gate: { level: 6 },
    hint: '帮糖霜奶奶准备初雪夜的点心，陪豆芽放松一下——做好的点心，记得给森林边的阿栗送一份。',
    intro: 'ch5_intro', introAt: { scene: 'town', host: 'wuwu', near: 'bell' },
    goals: [
      { event: 'crop:harvest', count: 4, label: '收获 4 份作物做初雪糕', needs: 'farm' },
      { event: 'cook:done', count: 2, label: '在餐厅做 2 道菜', needs: 'restaurant' },
      { event: 'minigame:finish', count: 1, label: '陪豆芽去游戏厅玩一局', needs: 'arcade' },
    ],
    outro: 'ch5_outro', outroAt: { scene: 'forest', host: 'ali', slot: 1 },
    reward: { coins: 350, xp: 130, items: { story_kp_whistle: 1 } }, onDone: { grottoOpen: true, note: 'storm' } },
  { id: 'ch6', num: '第六章', title: '回音洞', sub: '老树洞里有风声。风声里，有一首没唱完的歌。',
    hint: '进入回音洞，按摇篮曲的顺序敲响石头。（忘了歌词？在本面板的「笔记」里）',
    intro: 'ch6_intro', introAt: { scene: 'forest', host: 'wuwu', near: 'hollow' },
    goals: [{ event: 'story:puzzle', count: 1, label: '解开回音洞的石阵', needs: 'forest' }],
    outro: 'ch6_outro', outroAt: { scene: 'grotto', auto: true },
    reward: { coins: 400, xp: 160, items: { story_kp_echo: 1 } }, onDone: { feathers: 7, note: 'echo' } },
  { id: 'ch7', num: '终章', title: '初雪夜', sub: '今晚，千羽铃要再唱一次。',
    hint: '邀请朋友们今晚来广场：豆芽、墨点、扳扳、阿栗和卷卷。',
    intro: 'ch7_intro', introAt: { scene: 'town', host: 'tangshuang', slot: 0 },
    goals: [{ event: 'story:invite', count: 5, label: '邀请 5 位朋友来广场', unique: 'who' }],
    outro: 'finale', outroAt: { scene: 'town', host: 'wuwu', near: 'bell' },
    reward: { coins: 1000, xp: 300, items: { story_kp_bell: 1 } }, onDone: { ended: true } },
];

const CUT_NAMES = {
  prologue: '乘风而来', ch1_outro: '面包房的乔迁宴', ch2_intro: '羽毛的来历', ch2_outro: '六个音，一个空位',
  ch3_intro: '扳扳的大风扇', ch3_outro: '空抽屉', ch4_intro: '侦探豆芽', ch4_outro: '斗篷下面', ch5_intro: '第七根羽毛',
  ch5_outro: '木匠的秘密', ch6_intro: '树洞开了', grotto_enter: '回音洞', ch6_outro: '三十年前的笑声',
  ch7_intro: '初雪夜的请柬', finale: '千羽铃', credits: '片尾',
};
const CUTS_OF = {
  prologue: ['prologue'], ch1: ['ch1_outro'], ch2: ['ch2_intro', 'ch2_outro'], ch3: ['ch3_intro', 'ch3_outro'],
  ch4: ['ch4_intro', 'ch4_outro'], ch5: ['ch5_intro', 'ch5_outro'], ch6: ['ch6_intro', 'grotto_enter', 'ch6_outro'],
  ch7: ['ch7_intro', 'finale', 'credits'],
};

// 回音洞石阵：摇篮曲顺序
const STONES = [
  { sym: '🍃', note: '咪', color: '#8fe3a0' }, { sym: '❄️', note: null, color: '#cfe9ff' }, { sym: '🌱', note: '哆', color: '#b6f07a' },
  { sym: '🌙', note: '嗦', color: '#ffe89a' }, { sym: '⭐', note: null, color: '#fff1a8' }, { sym: '☀️', note: '来', color: '#ffc26b' },
  { sym: '🪺', note: '啦', color: '#f2b98c' }, { sym: '💧', note: '发', color: '#8fd0ff' },
];
const SOLUTION = ['🌱', '☀️', '🍃', '💧', '🌙', '🪺'];

const CREDITS = [
  '#啾啾谷', '— 千羽铃 —', '', '', '*啾啾谷 制作组', '', '故事 · 过场', '啾啾谷 制作组 故事组', '', '程序 · 美术 · 音乐', '啾啾谷 制作组', '', '',
  '*出演', '卷卷 —— 葫芦气球驾驶员', '豆芽 —— 自封的小侦探', '墨点 —— 音乐老师', '扳扳 —— 风车修理匠', '糖霜奶奶 —— 面包房老奶奶',
  '阿栗 —— 森林边的木匠', '雾雾 —— 从前的守铃人', '南风爷爷一家 —— 回家的候鸟', '', '以及 —— {P}，啾啾谷最新的邻居', '', '',
  '*特别感谢', '每一根羽毛', '每一阵把风筝吹起来的风', '每一个愿意说「是我」的朋友', '', '',
  '千羽铃会在每一个初雪夜唱歌。', '家，就在这里。', '', '', '#谢谢游玩',
];

const SCRIPTS = {};

export default function install(game) {
  const TAU = Math.PI * 2;
  const T = game.TILE || 32;
  let S = null;
  function st() {
    const m = game.state?.mods?.story;
    if (!S || !m || m !== S) {
      try { S = game.mod('story', JSON.parse(JSON.stringify(DEF))); } catch (e) { S = S || JSON.parse(JSON.stringify(DEF)); }
      for (const k of ['prog', 'seen', 'done', 'clues', 'invited', 'epi']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
      if (!Array.isArray(S.notes)) S.notes = [];
    }
    return S;
  }
  const pname = () => (game.state?.player?.name || '你');
  const fmt = (s) => String(s ?? '').replace(/\{P\}/g, pname());
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (e) { /* ignore */ } };
  const toast = (t, icon) => { try { game.ui?.toast?.(fmt(t), { icon }); } catch (e) { /* ignore */ } };
  const save = () => { try { game.save?.(); } catch (e) { /* ignore */ } };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const approach = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
  const ease = (k) => k * k * (3 - 2 * k);
  const sceneName = (id) => game.scenes?.[id]?.name || ({ town: '小镇', forest: '森林', farm: '农场', beach: '海边', grotto: '回音洞' }[id] || id);

  // ---------------------------------------------------------------- keepsake items
  for (const k of KEEPSAKES) {
    try {
      game.items?.define?.({ id: k.id, name: k.name, icon: k.icon, desc: k.desc + '（剧情纪念品）', cat: 'misc', buy: null, sell: null, shop: null,
        use() { toast(k.memory, k.icon); sfx('chirp'); return false; } });
    } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- clock / waiters / fx
  let clk = 0;
  const waiters = [];
  const waitUntil = (pred) => new Promise((r) => { waiters.push({ pred, r }); });
  const wait = (s) => { const end = clk + s; return waitUntil(() => clk >= end || !!cs?.skip); };
  const fx = { bars: 0, barsT: 0, fade: 0, fadeT: 0, fadeRate: 2, tint: 0, tintT: 0, tintColor: '#20264f', snow: 0, snowT: 0,
    flash: 0, flashColor: '#fff', title: null, narr: null, credits: null };
  const flakes = [];
  for (let i = 0; i < 110; i++) flakes.push({ x: Math.random(), y: Math.random(), v: 0.04 + Math.random() * 0.07, r: 1 + Math.random() * 2.4, w: Math.random() * TAU });
  const floats = [];
  function addFloat(x, y, text, color) {
    floats.push({ scene: game.scene?.id, x, y, text: fmt(text), color: color || '#fff', t: 0 });
    if (floats.length > 24) floats.shift();
  }

  // ---------------------------------------------------------------- actors
  let uid = 0;
  const actors = new Map();
  function lookOf(key) { return key === '__me' ? (game.state?.player?.look || {}) : (CAST[key]?.look || {}); }
  function spawn(key, x, y, o = {}) {
    despawn(key);
    const a = {
      id: 'story_a_' + key + '_' + (++uid), key, scene: o.scene || game.scene?.id, x, y, w: 0, h: 0, solid: false,
      dir: o.dir || 'down', moving: false, tx: null, ty: null, speed: 70, emote: null, emoteT: 0,
      alpha: o.alpha ?? 1, alphaT: o.alpha ?? 1, scale: o.scale || 1, hopT: 0, bubble: null, bubbleT: 0, talk: false,
      draw(ctx, t) { drawActor(ctx, a, t); },
    };
    actors.set(key, a);
    try { game.addEntity?.(a); } catch (e) { /* ignore */ }
    return a;
  }
  function despawn(key) {
    const a = actors.get(key);
    if (!a) return;
    try { game.removeEntity?.(a.id); } catch (e) { /* ignore */ }
    actors.delete(key);
  }
  function emoji(ctx, e, x, y, size) {
    if (game.art?.drawEmoji) { game.art.drawEmoji(ctx, e, x, y, size); return; }
    ctx.font = `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y);
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function fallbackChirp(ctx, x, y, look, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(0, 0, 12, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = look.tuft || '#e8743b'; ctx.beginPath(); ctx.ellipse(0, -36, 4, 7, 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = look.body || '#f6c453'; ctx.beginPath(); ctx.arc(0, -18, 16, 0, TAU); ctx.fill();
    ctx.fillStyle = look.belly || '#fff'; ctx.beginPath(); ctx.ellipse(0, -12, 10, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b2233'; ctx.beginPath(); ctx.arc(-5, -22, 2, 0, TAU); ctx.arc(5, -22, 2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f5a623'; ctx.beginPath(); ctx.moveTo(-3, -18); ctx.lineTo(3, -18); ctx.lineTo(0, -14); ctx.fill();
    ctx.restore();
  }
  function bubbleEmoji(ctx, x, y, e, tLeft) {
    const k = Math.min(1, (1.6 - Math.min(1.6, tLeft)) * 6 + 0.2);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = 'rgba(70,50,40,.35)'; ctx.lineWidth = 1;
    rrect(ctx, -13, -24, 26, 22, 9); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(0, 3); ctx.lineTo(4, -3); ctx.fill();
    emoji(ctx, e, 0, -13, 15);
    ctx.restore();
  }
  function speech(ctx, x, y, text) {
    const max = 13, rows = [];
    for (let i = 0; i < text.length && rows.length < 4; i += max) rows.push(text.slice(i, i + max));
    ctx.save(); ctx.font = '11px system-ui, sans-serif';
    const w = Math.max(...rows.map((r) => ctx.measureText(r).width)) + 14, h = rows.length * 14 + 8;
    ctx.fillStyle = 'rgba(255,255,255,.96)'; rrect(ctx, x - w / 2, y - h - 6, w, h, 7); ctx.fill();
    ctx.fillStyle = '#4a3a30'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    rows.forEach((r, i) => ctx.fillText(r, x, y - h - 2 + i * 14));
    ctx.restore();
  }
  function drawActor(ctx, a, t) {
    if (a.alpha <= 0.01) return;
    const C = CAST[a.key] || {};
    const sc = (C.scale || 1) * a.scale;
    const hop = a.hopT > 0 ? Math.sin((1 - a.hopT / 0.45) * Math.PI) * 10 : 0;
    ctx.save();
    if (a.alpha < 1) ctx.globalAlpha *= a.alpha;
    if (a.key === 'echo' || a.key === 'kidali' || a.key === 'younwu') { ctx.globalAlpha *= 0.62 + 0.12 * Math.sin(t * 3); }
    try {
      if (game.art?.drawChirp) {
        game.art.drawShadow?.(ctx, a.x, a.y, 10 * sc);
        game.art.drawChirp(ctx, a.x, a.y - hop, lookOf(a.key), { dir: a.dir, frame: a.moving ? Math.floor(t * 8) % 4 : 0, scale: sc, moving: a.moving });
      } else fallbackChirp(ctx, a.x, a.y - hop, lookOf(a.key), sc);
    } catch (e) { fallbackChirp(ctx, a.x, a.y - hop, lookOf(a.key), sc); }
    ctx.restore();
    const top = a.y - hop - 46 * sc;
    if (a.emote && a.emoteT > 0) bubbleEmoji(ctx, a.x, top, a.emote, a.emoteT);
    else if (a.talk) {
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(a.x - 6 + i * 6, top - 6 + Math.sin(t * 8 + i) * 1.5, 2, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (a.bubble && a.bubbleT > 0) speech(ctx, a.x, top, a.bubble);
  }

  // ---------------------------------------------------------------- wearables for the cast（本模块原创的小配饰）
  function wl(ctx, a) {
    const k = a.scale || 1;
    ctx.translate(a.x, a.y); ctx.scale(a.dir === 'left' ? -k : k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return a.dir;
  }
  function registerWear() {
    const R = game.art?.registerWearable;
    if (typeof R !== 'function') return;
    R('story_pilot', (ctx, a) => {
      const d = wl(ctx, a);
      ctx.fillStyle = '#8a5a35'; ctx.strokeStyle = '#5b3a20'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 6, 10.5, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-11.5, 4.5, 3.2, 8); ctx.fillRect(8.3, 4.5, 3.2, 8);
      if (d !== 'up') {
        ctx.fillStyle = '#5b3a20'; ctx.fillRect(-10, 1.5, 20, 2.4);
        for (const gx of d === 'down' ? [-4.6, 4.6] : [4.5]) {
          ctx.beginPath(); ctx.arc(gx, 2.7, 3.4, 0, TAU); ctx.fillStyle = '#a9e4f5'; ctx.fill(); ctx.strokeStyle = '#3b2614'; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(gx - 1, 1.6, 1, 0, TAU); ctx.fill();
        }
      }
    });
    R('story_sprout', (ctx, a) => {
      wl(ctx, a);
      const sw = Math.sin((a.t || 0) * 2.2) * 0.18;
      ctx.rotate(sw); ctx.strokeStyle = '#4c9a2f'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(1.5, -4, 0, -9); ctx.stroke();
      ctx.fillStyle = '#7fd04b';
      ctx.beginPath(); ctx.ellipse(-4.2, -9.5, 4.4, 2.3, -0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(4.2, -10.5, 4.4, 2.3, 0.5, 0, TAU); ctx.fill();
    });
    R('story_specs', (ctx, a) => {
      const d = wl(ctx, a);
      if (d === 'up') return;
      ctx.strokeStyle = '#2b2b38'; ctx.lineWidth = 1.2; ctx.fillStyle = 'rgba(220,235,255,.35)';
      const lens = d === 'down' ? [-4.4, 4.4] : [5];
      for (const gx of lens) { ctx.beginPath(); ctx.arc(gx, 11.5, 3.3, 0, TAU); ctx.fill(); ctx.stroke(); }
      if (d === 'down') { ctx.beginPath(); ctx.moveTo(-1.1, 11.2); ctx.quadraticCurveTo(0, 10.2, 1.1, 11.2); ctx.stroke(); }
    });
    R('story_goggles', (ctx, a) => {
      const d = wl(ctx, a);
      ctx.fillStyle = '#4a3326'; ctx.beginPath(); ctx.ellipse(0, 5.2, 11, 2.2, 0, 0, TAU); ctx.fill();
      if (d === 'up') return;
      for (const gx of d === 'down' ? [-4.3, 4.3] : [4.6]) {
        ctx.beginPath(); ctx.arc(gx, 3.8, 3.8, 0, TAU); ctx.fillStyle = '#ffd66b'; ctx.fill();
        ctx.lineWidth = 1.4; ctx.strokeStyle = '#6b4a2a'; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.arc(gx - 1.2, 2.6, 1.1, 0, TAU); ctx.fill();
      }
    });
    R('story_bonnet', (ctx, a) => {
      wl(ctx, a);
      ctx.fillStyle = '#fffaf2'; ctx.strokeStyle = '#e2b9c8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 4, 10.5, 5.5, 0, Math.PI, 0); ctx.lineTo(10.5, 6); ctx.quadraticCurveTo(0, 8, -10.5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f59ab5';
      for (const [px, py] of [[-5, 2], [0, 0.5], [5, 2], [-2.5, 4.5], [2.5, 4.5]]) { ctx.beginPath(); ctx.arc(px, py, 0.9, 0, TAU); ctx.fill(); }
    });
    R('story_cloak', (ctx, a) => {
      const x = a.x, top = a.neckY ?? a.y + 20 * (a.scale || 1), bot = (a.bottom ?? a.y + 40) - 1, r = (a.bodyR ?? 15) * 1.12;
      ctx.fillStyle = 'rgba(92,98,114,.95)'; ctx.strokeStyle = '#41464f'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - r * 0.55, top); ctx.quadraticCurveTo(x - r * 1.15, bot - 4, x - r * 0.95, bot);
      ctx.lineTo(x + r * 0.95, bot); ctx.quadraticCurveTo(x + r * 1.15, bot - 4, x + r * 0.55, top); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (a.dir === 'down') { ctx.fillStyle = '#e8c76a'; ctx.beginPath(); ctx.arc(x, top + 1.5, 1.8, 0, TAU); ctx.fill(); }
    });
    R('story_hoodup', (ctx, a) => {
      wl(ctx, a);
      ctx.fillStyle = '#5c6272'; ctx.strokeStyle = '#3c414c'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-12.5, 17); ctx.quadraticCurveTo(-14, -1, 0, -2.5); ctx.quadraticCurveTo(14, -1, 12.5, 17);
      ctx.quadraticCurveTo(9, 9, 0, 7.5); ctx.quadraticCurveTo(-9, 9, -12.5, 17); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    R('story_hood', (ctx, a) => {
      wl(ctx, a);
      ctx.fillStyle = '#5c8a3e'; ctx.strokeStyle = '#3c5d28'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 6, 10.8, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#466d2f'; rrect(ctx, -11.5, 4, 23, 3.4, 1.5); ctx.fill();
      ctx.fillStyle = '#d9a441'; ctx.beginPath(); ctx.ellipse(5, -3, 3.6, 1.8, -0.7, 0, TAU); ctx.fill();
    });
    R('story_keeper', (ctx, a) => {
      wl(ctx, a);
      ctx.fillStyle = '#9fb7e8'; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(0, -6); ctx.lineTo(6, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(0, -6, 1.8, 0, TAU); ctx.fill();
    });
    R('story_scarf', (ctx, a) => {
      if (a.neckY == null) return;
      const r = (a.bodyR ?? 15) * 0.85;
      ctx.fillStyle = '#e2574c'; ctx.strokeStyle = '#a63b32'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(a.x, a.neckY + 1, r, 3.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (a.dir !== 'up') {
        const s = a.dir === 'left' ? 1 : -1;
        ctx.beginPath(); ctx.moveTo(a.x + s * r * 0.45, a.neckY + 2); ctx.lineTo(a.x + s * r * 0.75, a.neckY + 11 + Math.sin((a.t || 0) * 3) * 1.2);
        ctx.lineTo(a.x + s * r * 0.25, a.neckY + 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff3e8'; ctx.fillRect(a.x - r * 0.6, a.neckY, r * 1.2, 0.9);
      }
    });
  }

  // ---------------------------------------------------------------- player stand-in & camera pan
  let pan = null, ptw = null;
  function tweenPlayer(x, y, d) {
    const p = game.player;
    if (!p) return Promise.resolve();
    if (cs?.skip || d <= 0) { p.x = x; p.y = y; return Promise.resolve(); }
    ptw = { fx: p.x, fy: p.y, tx: x, ty: y, t: 0, d };
    return waitUntil(() => !ptw);
  }
  function panTo(x, y, d) {
    const p = game.player;
    if (!p) return Promise.resolve();
    if (!pan) { pan = { rx: p.x, ry: p.y }; spawn('__me', p.x, p.y, { dir: p.dir }); p.hidden = true; }
    return tweenPlayer(x, y, d);
  }
  async function panBack(d) {
    if (!pan) return;
    await tweenPlayer(pan.rx, pan.ry, d);
    endPan();
  }
  function endPan() {
    ptw = null;
    if (!pan) return;
    const p = game.player;
    if (p) { p.x = pan.rx; p.y = pan.ry; p.hidden = false; }
    despawn('__me');
    pan = null;
  }

  // ---------------------------------------------------------------- dialog
  async function say(who, text, choices) {
    const lines = (Array.isArray(text) ? text : [text]).map(fmt);
    if (!cs || cs.skip) return choices ? choices[0]?.value : undefined;
    const me = who === 'me';
    const C = me ? { name: pname(), portrait: '🐤' } : (CAST[who] || { name: who, portrait: '💬' });
    const a = actors.get(me && pan ? '__me' : who);
    if (a) a.talk = true;
    let v;
    const ui = game.ui;
    try {
      if (typeof ui?.dialog === 'function') {
        v = await ui.dialog({ speaker: C.name, portrait: C.portrait, lines,
          choices: choices ? choices.map((c) => ({ label: fmt(c.label), value: c.value })) : undefined });
      } else {
        for (const l of lines) {
          if (cs?.skip) break;
          if (a) { a.bubble = l.slice(0, 52); a.bubbleT = 1.4 + l.length * 0.07; } else addFloat(game.player?.x || 0, (game.player?.y || 0) - 60, l.slice(0, 26));
          await wait(1.4 + l.length * 0.07);
        }
        v = choices?.[0]?.value;
      }
    } catch (e) { v = undefined; }
    if (a) a.talk = false;
    if (choices && v === undefined) v = choices[0]?.value;
    return v;
  }

  function narrate(lines) {
    return (async () => {
      for (const l of lines) {
        if (!cs || cs.skip) break;
        const text = fmt(l);
        fx.narr = { text, t0: clk, adv: false };
        await waitUntil(() => !fx.narr || fx.narr.adv || !!cs?.skip || clk - fx.narr.t0 > 2.4 + text.length * 0.11);
      }
      fx.narr = null;
    })();
  }
  function showTitle(k, t, s) {
    fx.title = { k: fmt(k), t: fmt(t), s: fmt(s || ''), t0: clk, d: 3.8 };
    sfx('success');
    return waitUntil(() => !!cs?.skip || !fx.title || clk - fx.title.t0 >= fx.title.d).then(() => { fx.title = null; });
  }
  function rollCredits() {
    fx.credits = { t0: clk };
    const dur = CREDITS.length * 0.9 + 7;
    return waitUntil(() => !!cs?.skip || !fx.credits || clk - fx.credits.t0 >= dur).then(() => { fx.credits = null; });
  }
  function onAdvance(e) {
    if (e && e.type === 'keydown' && e.key === 'Escape' && cs) { skip(); return; }
    const n = fx.narr;
    if (!n) return;
    if (e && e.type === 'keydown' && !['Enter', ' ', 'e', 'E', 'Spacebar'].includes(e.key)) return;
    const shown = (clk - n.t0) * 24;
    if (shown < n.text.length) n.t0 = clk - n.text.length / 24 - 0.01;
    else if (clk - n.t0 > 0.3) n.adv = true;
  }

  // ---------------------------------------------------------------- skip button
  let skipEl = null;
  function skipBtn(show) {
    if (typeof document === 'undefined' || !document.body) return;
    if (!skipEl) {
      skipEl = document.createElement('button');
      skipEl.type = 'button'; skipEl.className = 'story-skip'; skipEl.textContent = '跳过剧情 ⏭';
      skipEl.style.cssText = 'position:fixed;top:calc(10px + env(safe-area-inset-top,0px));right:12px;z-index:2147483000;padding:7px 14px;border-radius:16px;border:1px solid rgba(255,255,255,.55);background:rgba(25,20,35,.6);color:#fff;font:600 13px/1.2 system-ui,sans-serif;cursor:pointer;display:none;touch-action:manipulation;backdrop-filter:blur(4px)';
      skipEl.addEventListener('pointerdown', (e) => e.stopPropagation());
      skipEl.addEventListener('click', (e) => { e.stopPropagation(); skip(); });
      document.body.appendChild(skipEl);
    }
    skipEl.style.display = show ? 'block' : 'none';
  }
  function skip() {
    if (!cs) return;
    cs.skip = true;
    fx.narr = null; fx.title = null; fx.credits = null;
  }

  // ---------------------------------------------------------------- cutscene runner
  let cs = null, musicChanged = false, bellStage = null;
  async function play(id, o = {}) {
    const fn = SCRIPTS[id];
    if (typeof fn !== 'function' || cs) return false;
    const p = game.player || {};
    cs = { id, skip: false, replay: !!o.replay };
    musicChanged = false;
    p.frozen = true; p.moving = false;
    skipBtn(true);
    fx.barsT = 1;
    // anchor = where the host stands; the player is framed ~50 px in front of it
    const ax = o.x ?? (p.x ?? 0), ay = o.y ?? ((p.y ?? 0) - 50);
    const c = makeCtx(ax, ay);
    try {
      if (o.x != null && !o.stay && game.scene && game.player) {
        const sc = game.scene;
        for (const [dx, dy, dir] of [[0, 50, 'up'], [50, 10, 'left'], [-50, 10, 'right'], [0, -46, 'down']]) {
          const tx = ax + dx, ty = ay + dy;
          let ok = true;
          try { ok = !sc.isSolid?.(tx, ty); } catch (e) { ok = true; }
          if (!ok) continue;
          const d = Math.hypot(p.x - tx, p.y - ty);
          if (d > 2) await tweenPlayer(tx, ty, Math.min(0.6, d / 160));
          p.dir = dir;
          break;
        }
      }
      await wait(0.4); await fn(c);
    } catch (e) { console.warn('[story] 过场出错', id, e); }
    fx.narr = null; fx.title = null; fx.credits = null; fx.fadeRate = 1.6; fx.fadeT = 0; fx.barsT = 0; fx.tintT = 0; fx.snowT = 0;
    for (const k of [...actors.keys()]) despawn(k);
    endPan();
    bellStage = null;
    st().seen[id] = true;
    cs = null;
    p.frozen = false;
    skipBtn(false);
    if (musicChanged) { try { game.audio?.playMusic?.(game.scene?.music); } catch (e) { /* ignore */ } }
    save(); refreshPanel();
    return true;
  }
  function makeCtx(ax, ay) {
    const meXY = () => (pan ? actors.get('__me') : game.player) || { x: ax, y: ay };
    const faceTo = (from, to) => {
      if (!from || !to) return;
      const dx = to.x - from.x, dy = to.y - from.y;
      from.dir = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
    };
    const c = {
      ax, ay,
      get P() { return pname(); },
      get skipped() { return !!cs?.skip; },
      get replay() { return !!cs?.replay; },
      actor: (key, dx = 0, dy = 0, o) => spawn(key, ax + dx, ay + dy, o),
      remove: (key) => despawn(key),
      walk: (key, dx, dy, speed = 70) => {
        const a = actors.get(key);
        if (!a) return Promise.resolve();
        a.tx = ax + dx; a.ty = ay + dy; a.speed = speed;
        if (cs?.skip) { a.x = a.tx; a.y = a.ty; a.tx = a.ty = null; return Promise.resolve(); }
        return waitUntil(() => a.tx == null || !actors.has(key));
      },
      walkOff: (key, dx, dy, speed) => c.walk(key, dx, dy, speed).then(() => despawn(key)),
      face: (key, dir) => { const a = actors.get(key); if (a) a.dir = dir; },
      look: (key, other) => faceTo(actors.get(key), other === 'me' ? meXY() : actors.get(other)),
      meLook: (key) => { const a = actors.get(key), m = meXY(); if (a && m) faceTo(m, a); },
      lookAll: (keys) => { const m = meXY(); for (const k of keys) faceTo(actors.get(k), m); },
      emote: (key, e, d = 1.6) => {
        const a = key === 'me' ? (pan ? actors.get('__me') : null) : actors.get(key);
        if (a) { a.emote = e; a.emoteT = d; } else if (key === 'me' && game.player) addFloat(game.player.x, game.player.y - 50, e);
      },
      hop: (key) => { const a = actors.get(key); if (a) a.hopT = 0.45; },
      fadeActor: (key, v) => { const a = actors.get(key); if (a) a.alphaT = v; },
      say: (key, text, choices) => say(key, text, choices),
      me: (text, choices) => say('me', text, choices),
      wait: (s) => wait(s),
      bars: (on) => { fx.barsT = on ? 1 : 0; },
      fadeOut: (d = 0.7) => { fx.fadeRate = 1 / Math.max(0.05, d); fx.fadeT = 1; return waitUntil(() => fx.fade >= 0.999 || !!cs?.skip); },
      fadeIn: (d = 0.7) => { fx.fadeRate = 1 / Math.max(0.05, d); fx.fadeT = 0; return waitUntil(() => fx.fade <= 0.001 || !!cs?.skip); },
      black: () => { fx.fade = 1; fx.fadeT = 1; },
      title: (k, t, s) => showTitle(k, t, s),
      narr: (lines) => narrate(lines),
      sfx: (n) => sfx(n),
      music: (tr) => { musicChanged = true; try { game.audio?.playMusic?.(tr); } catch (e) { /* ignore */ } },
      pan: (dx, dy, d = 1.2) => panTo(ax + dx, ay + dy, d),
      panBack: (d = 1) => panBack(d),
      tint: (v, color) => { fx.tintT = v; if (color) fx.tintColor = color; },
      snow: (on) => { fx.snowT = on ? 1 : 0; },
      flash: (color = '#fff') => { fx.flash = 1; fx.flashColor = color; },
      float: (dx, dy, text, color) => addFloat(ax + dx, ay + dy, text, color),
      credits: () => rollCredits(),
      bell: (stage) => { bellStage = stage; },
      // offset of a story landmark from the anchor (null if not in this scene)
      where: (name) => {
        const sid = game.scene?.id;
        const p = name === 'bell' && sid === 'town' ? bellPos() : name === 'hollow' && sid === 'forest' ? hollowPos() : null;
        return p ? { dx: p.x - ax, dy: p.y - ay } : null;
      },
    };
    return c;
  }

  // ---------------------------------------------------------------- placement helpers
  const posCache = {};
  function freeAt(sc, x, y, r = 14) {
    if (!sc) return false;
    const W = (sc.w || 0) * T, H = (sc.h || 0) * T;
    if (x < 24 || y < 24 || (W && x > W - 24) || (H && y > H - 16)) return false;
    try {
      if (typeof sc.isSolid !== 'function') return true;
      return !sc.isSolid(x, y) && !sc.isSolid(x - r, y) && !sc.isSolid(x + r, y) && !sc.isSolid(x, y - r * 0.6) && !sc.isSolid(x, y + r * 0.5);
    } catch (e) { return true; }
  }
  function findFree(sc, x, y, r) {
    for (let ring = 0; ring <= 6; ring++) {
      const d = ring * 22, n = ring === 0 ? 1 : 8 * ring;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU, px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d);
        if (freeAt(sc, px, py, r)) return { x: px, y: py };
      }
    }
    return { x, y };
  }
  function spotList(sc) {
    const sp = sc?.spots || {};
    return Object.keys(sp).sort().map((k) => sp[k]).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
  }
  // a stable free place in a scene: slot = which spot to stand beside
  function placeIn(sceneId, slot, tag) {
    const key = sceneId + ':' + tag;
    if (posCache[key]) return posCache[key];
    const sc = game.scenes?.[sceneId];
    if (!sc) return null;
    const list = spotList(sc);
    let base;
    if (list.length) { const p = list[((slot | 0) % list.length + list.length) % list.length]; base = { x: p.x + 38, y: p.y + 6 }; }
    else base = { x: (sc.spawn?.x ?? sc.w * T / 2) + 40, y: (sc.spawn?.y ?? sc.h * T / 2) - 30 };
    return (posCache[key] = findFree(sc, base.x, base.y, 12));
  }
  function bellPos() {
    if (posCache.bell) return posCache.bell;
    const sc = game.scenes?.town;
    if (!sc) return null;
    const tries = [{ x: 23 * T + 20, y: 17 * T + 30 }, { x: 33 * T + 12, y: 17 * T + 30 }, { x: (sc.spawn?.x ?? 900) - 140, y: (sc.spawn?.y ?? 780) - 120 }];
    for (const t of tries) { const p = findFree(sc, t.x, t.y, 26); if (freeAt(sc, p.x, p.y, 26)) return (posCache.bell = p); }
    return (posCache.bell = findFree(sc, tries[0].x, tries[0].y, 14));
  }
  function hollowPos() {
    if (posCache.hollow) return posCache.hollow;
    const sc = game.scenes?.forest;
    if (!sc) return null;
    const list = spotList(sc);
    const p = list[2] || list[0] || sc.spawn || { x: sc.w * T / 2, y: sc.h * T / 2 };
    const h = findFree(sc, p.x + 70, p.y - 50, 24);
    posCache.hollow = h;
    try { if (sc.arrivals && !sc.arrivals.grotto) sc.arrivals.grotto = findFree(sc, h.x, h.y + 46, 12); } catch (e) { /* ignore */ }
    return h;
  }
  function nearPos(sceneId, near, tag) {
    const key = sceneId + ':near:' + near + ':' + tag;
    if (posCache[key]) return posCache[key];
    const base = near === 'bell' ? bellPos() : near === 'hollow' ? hollowPos() : null;
    const sc = game.scenes?.[sceneId];
    if (!base || !sc) return null;
    return (posCache[key] = findFree(sc, base.x + 58, base.y + 14, 12));
  }

  // ---------------------------------------------------------------- chapter progress
  const goalSkipped = (g) => !!(g.needs && !game.scenes?.[g.needs]);
  const gateOk = (ch) => !!ch && (game.state?.level || 1) >= (ch.gate?.level || 0);
  function goalsDone(ch) { const s = st(); return (ch.goals || []).every((g, i) => goalSkipped(g) || (s.prog[i] || 0) >= g.count); }
  function beaconSpec() {
    const s = st(), ch = CHAPTERS[s.ch];
    if (!ch || s.ended) return null;
    let at = null, cut = null;
    if (s.phase === 'intro' && ch.intro && ch.introAt) { at = ch.introAt; cut = ch.intro; }
    else if (s.phase === 'outro' && ch.outro && ch.outroAt) { at = ch.outroAt; cut = ch.outro; }
    if (!at) return null;
    if (at.auto) return { scene: at.scene === 'grotto' && !game.scenes?.forest ? null : at.scene, auto: true, cut, kind: s.phase };
    let scene = game.scenes?.[at.scene] ? at.scene : (game.scenes?.town ? 'town' : null);
    if (!scene) return { scene: null, auto: true, cut, host: at.host, kind: s.phase };
    const pos = (at.near && scene === at.scene && nearPos(scene, at.near, 'beacon')) || placeIn(scene, at.slot ?? 0, 'beacon' + (at.slot ?? 0));
    return { scene, host: at.host, x: pos?.x, y: pos?.y, cut, kind: s.phase };
  }
  function applyFx(o) {
    if (!o) return;
    const s = st();
    if (o.feathers != null) s.feathers = Math.max(s.feathers || 0, o.feathers);
    if (o.stolen != null) s.stolen = !!o.stolen;
    if (o.grottoOpen) s.grottoOpen = true;
    if (o.note && !s.notes.includes(o.note)) { s.notes.push(o.note); toast(`📖 笔记新增：「${NOTES[o.note]?.title}」`, '📝'); }
    if (o.ended) s.ended = true;
  }
  function setPhase(p) { st().phase = p; sync(); badge(); refreshPanel(); save(); }
  function activate(ch) {
    const s = st();
    s.prog = {};
    setPhase('active');
    try { const qid = 'story_' + ch.id; if (ch.goals.length && game.quests?.status?.(qid) === 'available') game.quests.accept?.(qid); } catch (e) { /* ignore */ }
    if (ch.hint) toast(`${ch.num}「${ch.title}」：${ch.hint}`, '📖');
  }
  function rewardText(r) {
    const parts = [];
    if (r?.coins) parts.push(`🌰 ${r.coins}`);
    if (r?.xp) parts.push(`⭐ ${r.xp} 经验`);
    for (const id in (r?.items || {})) { const d = game.items?.get?.(id); parts.push(`${d?.icon || '🎁'} ${d?.name || id}`); }
    return parts.join('　');
  }
  function finishChapter() {
    const s = st(), idx = s.ch, ch = CHAPTERS[idx];
    if (!ch) return;
    const first = !s.done[ch.id];
    s.done[ch.id] = true;
    applyFx(ch.onDone);
    const r = ch.reward || {};
    if (first) {
      let viaQuest = false;
      try { const qid = 'story_' + ch.id; if (game.quests?.status?.(qid) === 'ready') viaQuest = !!game.quests.complete?.(qid); } catch (e) { viaQuest = false; }
      if (!viaQuest) { if (r.coins) game.coins?.add?.(r.coins); if (r.xp) game.addXp?.(r.xp); }
      for (const id in (r.items || {})) { if (game.items?.get?.(id)) game.inv?.add?.(id, r.items[id]); }
    }
    s.ch = idx + 1;
    if (s.ch >= CHAPTERS.length) { s.ended = true; s.phase = 'done'; } else s.phase = 'gate';
    sync(); badge(); refreshPanel(); save();
    try { game.emit?.('story:chapter', { id: ch.id, index: idx }); } catch (e) { /* ignore */ }
    if (first) {
      sfx('levelup');
      const lines = [`${ch.num}「${ch.title}」完成！`, `获得：${rewardText(r)}`];
      const nx = CHAPTERS[s.ch];
      if (nx) lines.push(nx.gate?.level && (game.state?.level || 1) < nx.gate.level
        ? `下一章「${nx.title}」将在 Lv.${nx.gate.level} 开启。先在山谷里过过日子吧～`
        : `下一章「${nx.title}」即将开始……`);
      else lines.push('故事完结了，但山谷里的日子还长着呢。去和大家聊聊天吧！');
      try { game.ui?.dialog?.({ speaker: '📖 章节完成', portrait: '🏅', lines }); } catch (e) { toast(lines.join(' '), '🏅'); }
    }
  }
  let busy = false;
  async function runCut(kind) {
    if (cs || busy) return;
    busy = true;
    try {
      const s = st(), idx = s.ch, ch = CHAPTERS[idx];
      if (!ch) return;
      const id = kind === 'intro' ? ch.intro : ch.outro;
      let pos = {};
      const b = ents.get('story_beacon');
      if (b && b.scene === game.scene?.id) pos = { x: b.x, y: b.y };
      if (kind === 'outro' && ch.outroAt?.auto && game.scene?.id === 'grotto') pos = { x: 320, y: 250 };
      drop('story_beacon');
      if (kind === 'intro' && ch.onIntro) applyFx(ch.onIntro);
      if (id) await play(id, pos);
      if (st().ch !== idx) return;
      if (kind === 'intro' && idx > 0) activate(ch); else finishChapter();
    } finally { busy = false; }
  }
  function idleOk() {
    if (!game.scene || cs || busy) return false;
    try { if (game.ui?.isBlocking?.()) return false; } catch (e) { /* ignore */ }
    const u = game.state?.mods?.ui;
    if (game.ui && u && u.welcomed === false) return false;
    return clk > 2.5;
  }
  function tick() {
    if (cs || busy) return;
    const s = st();
    if (s.ended) return;
    const ch = CHAPTERS[s.ch];
    if (!ch) return;
    if (s.phase === 'gate' && gateOk(ch)) {
      if (ch.intro) {
        setPhase('intro');
        const b = beaconSpec();
        toast(`新章节「${ch.num} · ${ch.title}」开启！${b?.host ? `去【${sceneName(b.scene)}】找${CAST[b.host]?.name}` : ''}`, '📖');
        sfx('levelup');
      } else activate(ch);
      return;
    }
    if (s.phase === 'active' && goalsDone(ch)) {
      if (ch.outro) {
        setPhase('outro');
        const b = beaconSpec();
        if (b && !b.auto) toast(`「${ch.title}」的目标都完成了！去【${sceneName(b.scene)}】找${CAST[b.host]?.name}`, '📖');
      } else finishChapter();
      return;
    }
    if (!idleOk()) return;
    if (s.ch === 0 && s.phase === 'intro') { runCut('intro'); return; }
    const b = beaconSpec();
    if (b?.auto && (s.phase === 'intro' || s.phase === 'outro')) {
      if (!b.scene || (b.scene === game.scene?.id) || !game.scenes?.[b.scene]) runCut(s.phase);
    }
  }
  function onGoalEvent(evt, d) {
    const s = st();
    if (s.phase !== 'active' || s.ended) return;
    const ch = CHAPTERS[s.ch];
    if (!ch) return;
    let touched = false;
    ch.goals.forEach((g, i) => {
      if (g.event !== evt) return;
      if (g.match) for (const k in g.match) if (!d || d[k] !== g.match[k]) return;
      const have = s.prog[i] || 0;
      if (have >= g.count) return;
      const amt = (!g.unique && typeof d?.n === 'number' && d.n > 0) ? Math.floor(d.n) || 1 : 1;
      s.prog[i] = Math.min(g.count, have + amt);
      touched = true;
      if (s.prog[i] >= g.count) {
        toast(`📖 ${g.label} ✓`, '✅');
        if (g.feather) { s.feathers = Math.min(7, (s.feathers || 0) + 1); setTimeout(() => { toast(g.feather, '🪶'); sfx('chirp'); }, 900); }
      }
    });
    if (touched) { refreshPanel(); badge(); }
  }

  // ---------------------------------------------------------------- story entities in the world
  const ents = new Map();
  function put(e) {
    if (!e || !game.scenes?.[e.scene] || !Number.isFinite(e.x)) return;
    drop(e.id);
    try { game.addEntity?.(e); ents.set(e.id, e); } catch (err) { /* ignore */ }
  }
  function drop(id) {
    if (!ents.has(id)) return;
    try { game.removeEntity?.(id); } catch (e) { /* ignore */ }
    ents.delete(id);
  }
  function talkLines(key, lines) {
    const C = CAST[key] || { name: key, portrait: '💬' };
    try { return game.ui?.dialog?.({ speaker: C.name, portrait: C.portrait, lines: lines.map(fmt) }) || Promise.resolve(); } catch (e) { return Promise.resolve(); }
  }
  function npcEntity(id, key, scene, pos, o = {}) {
    const a = { key, x: pos.x, y: pos.y, dir: 'down', moving: false, alpha: 1, scale: 1, emote: null, emoteT: 0, hopT: 0, talk: false, bubble: null, bubbleT: 0 };
    return {
      id, scene, x: pos.x, y: pos.y, w: 18, h: 10, solid: false, radius: o.radius || 52, prompt: o.prompt || '对话',
      interact: o.interact,
      draw(ctx, t) {
        const p = game.player;
        if (p && Math.hypot(p.x - this.x, p.y - this.y) < 90) a.dir = Math.abs(p.x - this.x) > Math.abs(p.y - this.y) ? (p.x < this.x ? 'left' : 'right') : (p.y < this.y ? 'up' : 'down');
        a.x = this.x; a.y = this.y;
        drawActor(ctx, a, t);
        if (o.mark) {
          const yy = this.y - 62 * (CAST[key]?.scale || 1) + Math.sin(t * 4) * 3;
          ctx.save(); ctx.fillStyle = 'rgba(255,214,92,.35)'; ctx.beginPath(); ctx.arc(this.x, yy, 11 + Math.sin(t * 4) * 1.5, 0, TAU); ctx.fill(); ctx.restore();
          emoji(ctx, o.mark, this.x, yy, 16);
        }
        if (o.label) {
          ctx.save(); ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
          const w = ctx.measureText(o.label).width + 10;
          ctx.fillStyle = 'rgba(40,30,30,.55)'; rrect(ctx, this.x - w / 2, this.y + 5, w, 14, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.fillText(o.label, this.x, this.y + 7); ctx.restore();
        }
      },
    };
  }

  // the old bell frame on the town square — empty until the finale
  function drawBell(ctx, x, y, t, stage) {
    const full = stage === 'full' || stage === 'ring';
    ctx.save();
    game.art?.drawShadow?.(ctx, x, y, 34);
    const wood = '#9b6a3f', dark = '#6b4526';
    ctx.fillStyle = wood; ctx.strokeStyle = dark; ctx.lineWidth = 1.5;
    for (const sx of [-30, 26]) { rrect(ctx, x + sx, y - 78, 5, 78, 2); ctx.fill(); ctx.stroke(); }
    rrect(ctx, x - 38, y - 84, 76, 7, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c0504a'; ctx.beginPath(); ctx.moveTo(x - 44, y - 84); ctx.lineTo(x, y - 102); ctx.lineTo(x + 44, y - 84); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8e3631'; ctx.stroke();
    ctx.fillStyle = '#e9d9b5'; ctx.beginPath(); ctx.arc(x, y - 90, 3.2, 0, TAU); ctx.fill();
    if (!full) {
      ctx.strokeStyle = '#b99a6a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y - 77); ctx.quadraticCurveTo(x + 2 + Math.sin(t) * 2, y - 58, x, y - 44); ctx.stroke();
      ctx.fillStyle = '#b99a6a'; ctx.beginPath(); ctx.arc(x, y - 43, 2.4, 0, TAU); ctx.fill();
      const s = st();
      const n = stage === 'build' ? 7 : (s.stolen ? 0 : Math.min(6, s.feathers || 0));
      for (let i = 0; i < n; i++) {
        const fx2 = x - 18 + i * 6, fy = y - 70 + Math.sin(t * 2 + i) * 1.2;
        ctx.fillStyle = ['#7ec8ff', '#9be27a', '#ffd36b', '#ff9fb3', '#c3a6ff', '#ffb36b', '#ffffff'][i];
        ctx.beginPath(); ctx.ellipse(fx2, fy, 1.8, 5, 0.3, 0, TAU); ctx.fill();
      }
    } else {
      const sw = Math.sin(t * (stage === 'ring' ? 5 : 1.4)) * (stage === 'ring' ? 0.22 : 0.05);
      ctx.translate(x, y - 77); ctx.rotate(sw);
      ctx.strokeStyle = '#b99a6a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 6); ctx.stroke();
      const cols = ['#7ec8ff', '#9be27a', '#ffd36b', '#ff9fb3', '#c3a6ff', '#ffb36b', '#ffffff'];
      for (let i = 0; i < 14; i++) {
        const ang = -1.15 + (i / 13) * 2.3;
        ctx.save(); ctx.translate(0, 8); ctx.rotate(ang * 0.55);
        ctx.fillStyle = cols[i % 7]; ctx.strokeStyle = 'rgba(60,50,80,.35)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(0, 14, 5, 15, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 27); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#ffe9a6'; ctx.beginPath(); ctx.arc(0, 33, 3.4, 0, TAU); ctx.fill();
      const g = 0.25 + 0.15 * Math.sin(t * 3);
      ctx.fillStyle = `rgba(255,240,180,${g})`; ctx.beginPath(); ctx.arc(0, 20, 26, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function bellEntity() {
    const p = bellPos();
    if (!p) return null;
    return {
      id: 'story_bell', scene: 'town', x: p.x, y: p.y, w: 60, h: 12, solid: true, radius: 62, prompt: '钟架',
      interact: () => bellTalk(),
      draw(ctx, t) { drawBell(ctx, this.x, this.y, t, bellStage || (st().ended ? 'full' : 'empty')); },
    };
  }
  function bellTalk() {
    const s = st();
    if (s.ended) {
      s.rings = (s.rings || 0) + 1; save();
      sfx('chirp'); setTimeout(() => sfx('success'), 180);
      const p = bellPos();
      if (p) for (let i = 0; i < 4; i++) setTimeout(() => addFloat(p.x - 20 + i * 13, p.y - 96, ['♪', '♫', '♪', '♬'][i], ['#7ec8ff', '#ffd36b', '#ff9fb3', '#9be27a'][i]), i * 140);
      const L = ['叮铃——千羽铃唱起来，风从山谷吹过，像一次轻轻的拥抱。', '叮铃铃——广场上的啾啾们都抬起头笑了。', '铃声翻过雾山。远方，也许正有谁循着它回家。', '你摇了摇铃绳。最里面那根羽毛，唱的是你的声音。'];
      toast(L[s.rings % L.length], '🔔');
      return;
    }
    const lines = s.ch <= 1 ? ['一座空荡荡的钟架。木头被晒得发白，铃绳上打着一个旧旧的结。', '小牌子上写着：「千羽铃——请等它回家。」']
      : s.ch <= 3 ? ['空钟架。你凑近的时候，口袋里的羽毛轻轻哼了一声，好像认得这里。']
        : s.ch <= 5 ? ['钟架下面多了一束新鲜的野花。是谁放的呢？']
          : ['扳扳给钟架上了新漆，铃绳也换成了新的。它好像在等今晚。'];
    try { game.ui?.dialog?.({ speaker: '旧钟架', portrait: '🔔', lines }); } catch (e) { toast(lines[0], '🔔'); }
  }

  // the old hollow tree in the forest — door to the grotto
  function drawHollow(ctx, x, y, t) {
    const open = st().grottoOpen;
    ctx.save();
    game.art?.drawShadow?.(ctx, x, y, 30);
    ctx.fillStyle = '#7a5434'; ctx.strokeStyle = '#4e3420'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 30, y); ctx.quadraticCurveTo(x - 20, y - 6, x - 18, y - 30); ctx.lineTo(x - 16, y - 78);
    ctx.lineTo(x + 16, y - 78); ctx.lineTo(x + 18, y - 30); ctx.quadraticCurveTo(x + 20, y - 6, x + 30, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(60,38,20,.5)'; ctx.lineWidth = 1;
    for (const k of [-9, 0, 9]) { ctx.beginPath(); ctx.moveTo(x + k, y - 74); ctx.quadraticCurveTo(x + k + 3, y - 50, x + k - 1, y - 40); ctx.stroke(); }
    const glow = open ? 0.55 + 0.25 * Math.sin(t * 2.2) : 0;
    ctx.fillStyle = '#21160f'; ctx.beginPath(); ctx.ellipse(x, y - 24, 10, 15, 0, 0, TAU); ctx.fill();
    if (open) {
      const g = ctx.createRadialGradient(x, y - 24, 1, x, y - 24, 18);
      g.addColorStop(0, `rgba(160,220,255,${glow})`); g.addColorStop(1, 'rgba(160,220,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 24, 18, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#5f9a45'; ctx.beginPath(); ctx.ellipse(x - 12, y - 6, 9, 4, 0, 0, TAU); ctx.ellipse(x + 15, y - 40, 5, 3, 0.4, 0, TAU); ctx.fill();
    const cols = ['#4f8f3a', '#5fa548', '#6dba52'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.arc(x - 26 + i * 4, y - 92 - i * 6, 22 - i * 3, 0, TAU); ctx.arc(x + 22 - i * 4, y - 96 - i * 5, 22 - i * 3, 0, TAU);
      ctx.arc(x, y - 112 - i * 6, 24 - i * 3, 0, TAU); ctx.fill();
    }
    if (open || (st().ch >= 3 && st().ch <= 4)) {
      const k = (t * 0.7) % 1;
      ctx.fillStyle = `rgba(190,230,255,${1 - k})`; ctx.beginPath(); ctx.arc(x + 8 - k * 6, y - 40 - k * 30, 2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function hollowEntity() {
    const p = hollowPos();
    if (!p) return null;
    return {
      id: 'story_hollow', scene: 'forest', x: p.x, y: p.y, w: 44, h: 14, solid: true, radius: 60, prompt: '老树洞',
      interact: () => {
        const s = st();
        if (s.grottoOpen && game.scenes?.grotto) {
          if (s.ch === 6 && s.phase === 'intro') { runCut('intro'); return; }
          sfx('open'); game.gotoScene?.('grotto'); return;
        }
        const lines = s.ch <= 2 ? ['一棵很老很老的树，树干上有个黑漆漆的洞。', '把耳朵贴上去……好像有风在里面打转。']
          : s.ch <= 4 ? ['树洞里传来窸窸窣窣的声音，还有一点点蓝光。', '洞口的苔藓上，有一小撮灰色的绒毛。']
            : ['树洞深处有风声，风声里好像有人在哼一首很旧的歌。', '洞口被藤蔓缠得紧紧的，现在还进不去。'];
        try { game.ui?.dialog?.({ speaker: '老树洞', portrait: '🌳', lines }); } catch (e) { toast(lines[0], '🌳'); }
      },
      draw(ctx, t) { drawHollow(ctx, this.x, this.y, t); },
    };
  }

  const CLUES = [
    { id: 1, scene: 'town', slot: 5, icon: '🪶', title: '灰色的绒羽', lines: ['镇公所的窗台下，有一小撮灰色的绒羽。', '摸起来湿湿的，带着一股森林里雨后泥土的味道。', '豆芽的侦探笔记（字歪歪扭扭）：「线索一：嫌疑人是灰色的。很灰。非常灰。」'] },
    { id: 2, scene: 'beach', slot: 2, icon: '👣', title: '绕圈的脚印', lines: ['沙滩上有一串小小的脚印，一直走到礁石边，又折了回来。', '折回来的脚印旁边，有一个用树枝画的小铃铛。', '豆芽的侦探笔记：「线索二：嫌疑人在海边犹豫了很久。犯人都会犹豫吗？」'] },
    { id: 3, scene: 'forest', slot: 0, icon: '🧵', title: '斗篷的布条', lines: ['灌木丛上挂着一条灰色的布条，针脚很细，是手缝的。', '布条上绣着一个小小的符号：一只铃铛，下面有七道短线。', '豆芽的侦探笔记：「线索三：嫌疑人会绣花！！（划掉）嫌疑人往老树洞的方向去了。」'] },
  ];
  function clueEntity(c) {
    const sceneId = game.scenes?.[c.scene] ? c.scene : (game.scenes?.town ? 'town' : null);
    if (!sceneId) return null;
    const p = placeIn(sceneId, c.slot + c.id, 'clue' + c.id);
    if (!p) return null;
    return {
      id: 'story_clue_' + c.id, scene: sceneId, x: p.x, y: p.y, w: 10, h: 8, solid: false, radius: 46, prompt: '调查',
      interact: async () => {
        const s = st();
        if (s.clues[c.id]) return;
        s.clues[c.id] = true;
        drop('story_clue_' + c.id);
        sfx('pop');
        try { await game.ui?.dialog?.({ speaker: `🔍 ${c.title}`, portrait: c.icon, lines: c.lines.map(fmt) }); } catch (e) { /* ignore */ }
        try { game.emit?.('story:clue', { id: c.id }); } catch (e) { /* ignore */ }
        save();
      },
      draw(ctx, t) {
        const b = Math.sin(t * 3 + c.id) * 3;
        ctx.save(); ctx.fillStyle = 'rgba(255,240,170,.35)'; ctx.beginPath(); ctx.ellipse(this.x, this.y, 12, 5, 0, 0, TAU); ctx.fill(); ctx.restore();
        emoji(ctx, c.icon, this.x, this.y - 10 + b, 15);
        const k = (t * 1.3 + c.id * 0.3) % 1;
        ctx.save(); ctx.fillStyle = `rgba(255,255,255,${1 - k})`;
        ctx.beginPath(); ctx.arc(this.x + 9, this.y - 20 - k * 10, 1.6, 0, TAU); ctx.fill(); ctx.restore();
      },
    };
  }

  const INVITES = [
    { key: 'douya', scenes: ['arcade', 'town'], slot: 3, lines: ['（豆芽正对着游戏机的屏幕念念有词）', '今晚？广场？千羽铃？！', '我、我要站第一排！不，我要站在铃铛正下面！侦探要第一时间掌握现场！', '……{P}，我可以带上我的放大镜吗？它也想听。'] },
    { key: 'modian', scenes: ['beach', 'town'], slot: 1, lines: ['（墨点老师对着大海练发声：「啊——啊——啊——」）', '啊，{P}！你听，今天的浪是四四拍的。', '今晚的演出？当然当然！我已经把七个音排练了一百遍——好吧，九十八遍，中间睡着了两次。', '对了，第七个音的位置我一直空着。我有预感，它今晚会自己来。'] },
    { key: 'banban', scenes: ['farm', 'town'], slot: 2, lines: ['（扳扳趴在一架小风车下面，只露出两只脚）', '谁？哦！{P}！帮我递一下那个……不对，那个……算了我自己来。', '钟架的新挂钩我已经装好了，用的是双层加固——这次就算刮十级大风也不会散！', '包在我身上……这次不说「大概」了。'] },
    { key: 'ali', scenes: ['forest', 'town'], slot: 3, lines: ['（阿栗在劈柴，看见你，停下了斧头）', '……今晚？', '哼。我去干什么。我又不会唱歌。', '……', '……我会去的。我给大家搬几条长凳。坐着听，暖和。'] },
    { key: 'juanjuan', scenes: ['town'], slot: 6, lines: ['（卷卷正给葫芦气球打气，气球已经胖得像一颗南瓜）', '{P}！来得正好，帮我按住这个——噗！', '今晚的事我早听说啦，全谷的风都在传！', '我打算飞到雾山顶上去等着。铃一响，我就点起信号灯，给迷路的候鸟们领路！', '机长卷卷，今晚值夜班，坐稳啦！'] },
  ];
  function inviteEntity(v, i) {
    const sceneId = v.scenes.find((sid) => game.scenes?.[sid]);
    if (!sceneId) return null;
    const p = placeIn(sceneId, v.slot + i, 'inv_' + v.key);
    if (!p) return null;
    return npcEntity('story_inv_' + v.key, v.key, sceneId, p, {
      prompt: '邀请', mark: '💌', label: CAST[v.key].name,
      interact: async () => {
        const s = st();
        if (s.invited[v.key]) return;
        await talkLines(v.key, v.lines);
        s.invited[v.key] = true;
        drop('story_inv_' + v.key);
        sfx('success');
        try { game.emit?.('story:invite', { who: v.key }); } catch (e) { /* ignore */ }
        save();
      },
    });
  }

  const EPILOGUE = {
    douya: { scene: 'town', slot: 3, lines: [['侦探豆芽的下一个案子：「谁把糖霜奶奶的饼干吃掉了？」', '……嫌疑人是我自己。案子结了。'], ['{P}，我长大了也要当守铃人！', '雾雾奶奶说，守铃人最重要的本事不是敲铃，是「等」。……等是什么本事啊？'], ['我把放大镜送给南风家的小孙子了。', '他说要在南边也开一家侦探社。我们是分社！']] },
    modian: { scene: 'beach', slot: 1, lines: [['我把第七个音写进谱子里了。', '它没有名字，我就在那个位置画了一只小鸟——就是你。'], ['你知道吗，千羽铃的第七个音，比其他六个都低一点点。', '像一个新来的邻居，说话还有点害羞。'], ['音乐课新开了合唱班，豆芽每次都抢着唱最高音。', '……然后破音。很好听的破音。']] },
    banban: { scene: 'farm', slot: 2, lines: [['找风机？我把它改成了吹泡泡机！', '风车转起来的时候，整个农场都是泡泡。'], ['钟架我每周检查一次。螺丝、挂钩、铃绳……', '还有——给它说一声「辛苦啦」。机器也要听好话的。'], ['我在研究一个能把铃声送得更远的喇叭。', '包在我身上……好吧，大概。']] },
    tangshuang: { scene: 'town', slot: 0, lines: [['南风那个臭小子，一回来就把我的榛子饼吃了一半。', '……我特意多烤了一倍，就是给他留的。'], ['来，孩子，尝一块初雪糕。', '里面放了你种的作物。所以呀，这是全山谷最好吃的初雪糕。'], ['三十年了，我每年都多摆一副碗筷。', '今年，终于坐满了。']] },
    ali: { scene: 'forest', slot: 3, lines: [['……我在给钟架做一个新的小屋顶。', '雨淋不到，雪压不着。……哼，别看我，看木头。'], ['木哨？你留着吧。', '我现在每天傍晚都去广场。用不着哨子，我自己会喊了。'], ['那天晚上，雾雾说「我一直都知道」。', '……三十年。她就这么一直等着我自己说出来。']] },
    wuwu: { scene: 'town', near: 'bell', lines: [['我又是守铃人了。', '不过这一次，我收了一个徒弟——一个叫豆芽的、问题特别多的徒弟。'], ['我回来那天，最怕的是被认出来。', '后来才知道，大家一直在等我被认出来。'], ['{P}，谢谢你来到这里。', '铃声找了三十年的那个音，原来一直在路上。']] },
    juanjuan: { scene: 'town', slot: 6, lines: [['葫芦气球新开了一条航线：雾山顶 ⇄ 啾啾谷！', '每年初雪夜免费接送回家的候鸟，机长我亲自开！'], ['那晚我在山顶点灯，看见一整串翅膀穿过雾飞过来……', '比我见过的任何晚霞都好看。'], ['你还记得刚来的时候，在气球上吐了吗？', '……没有？那就当我没说！']] },
    nanfeng: { scene: 'beach', slot: 3, lines: [['哈哈哈！三十年没回来，海边的沙子还是这么烫脚！', '今年我们不走了，陪姐姐过一整个冬天！'], ['孩子们第一次看见雪落在自己老家。', '他们说，雪在这里是甜的。我说，那是你外婆的面包香。'], ['那天晚上在雾山里，我听见铃声了。', '我这把老骨头，哭得像个刚出壳的雏鸟。']] },
  };
  function epilogueEntity(key) {
    const E = EPILOGUE[key];
    const sceneId = game.scenes?.[E.scene] ? E.scene : (game.scenes?.town ? 'town' : null);
    if (!sceneId) return null;
    const p = (E.near && sceneId === 'town' && nearPos('town', E.near, 'epi_' + key)) || placeIn(sceneId, (E.slot || 0) + 1, 'epi_' + key);
    if (!p) return null;
    return npcEntity('story_epi_' + key, key, sceneId, p, {
      prompt: '聊天', label: CAST[key].name,
      interact: () => {
        const s = st();
        const n = s.epi[key] || 0;
        s.epi[key] = n + 1;
        save();
        talkLines(key, E.lines[n % E.lines.length]);
        sfx('chirp');
      },
    });
  }

  function sync() {
    const s = st();
    const want = new Map();
    const add = (e) => { if (e) want.set(e.id, e); };
    add(bellEntity());
    add(hollowEntity());
    const b = beaconSpec();
    if (b && !b.auto && b.scene && Number.isFinite(b.x) && CAST[b.host]) {
      add(npcEntity('story_beacon', b.host, b.scene, { x: b.x, y: b.y }, {
        prompt: '❗ 剧情', mark: b.kind === 'intro' ? '❗' : '💬', label: CAST[b.host].name, radius: 58,
        interact: () => runCut(st().phase),
      }));
    }
    if (s.ch === 4 && s.phase === 'active') for (const c of CLUES) if (!s.clues[c.id]) add(clueEntity(c));
    if (s.ch === 7 && s.phase === 'active') INVITES.forEach((v, i) => { if (!s.invited[v.key]) add(inviteEntity(v, i)); });
    if (s.ended) for (const k in EPILOGUE) add(epilogueEntity(k));
    for (const st2 of stoneEnts) add(st2);
    if (muralEnt) add(muralEnt);
    for (const id of [...ents.keys()]) if (!want.has(id) || ents.get(id) !== want.get(id)) drop(id);
    for (const [id, e] of want) if (!ents.has(id)) put(e);
  }

  // ---------------------------------------------------------------- secret scene: 回音洞
  const GW = 20, GH = 14, GCX = 320, GCY = 228, GRX = 296, GRY = 190;
  const inCave = (x, y) => ((x - GCX) / GRX) ** 2 + ((y - GCY) / GRY) ** 2 < 1;
  const inCorr = (x, y) => x > 292 && x < 348 && y > 330 && y < GH * T - 2;
  const gSolid = (x, y) => y < 102 || !(inCave(x, y) || inCorr(x, y));
  const stonePos = STONES.map((_, i) => { const a = Math.PI + (i + 0.5) * Math.PI / 8; return { x: Math.round(GCX + Math.cos(a) * 205), y: Math.round(250 + Math.sin(a) * 105) }; });
  const glowT = STONES.map(() => 0);
  const lit = new Set();
  let seq = 0, pendingEnter = false, gCanvas = null, gBuilt = false;
  const crystals = [], drips = [];
  function buildGrotto() {
    gBuilt = true;
    if (typeof document === 'undefined') return;
    const cv = document.createElement('canvas');
    cv.width = GW * T; cv.height = GH * T;
    const g = cv.getContext('2d');
    if (!g) return;
    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#0e0b19'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#2a2440'; g.fillRect(290, 320, 60, 140);
    g.fillStyle = '#3a3256'; g.fillRect(292, 320, 4, 140); g.fillRect(344, 320, 4, 140);
    const fl = g.createRadialGradient(GCX, GCY + 40, 20, GCX, GCY, GRX);
    fl.addColorStop(0, '#4a4170'); fl.addColorStop(0.65, '#2f294b'); fl.addColorStop(1, '#1b162c');
    g.fillStyle = fl; g.beginPath(); g.ellipse(GCX, GCY, GRX, GRY, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(14,10,28,.4)'; g.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const x = rnd() * 640, y = 110 + rnd() * 320;
      if (!inCave(x, y) && !inCorr(x, y)) continue;
      g.beginPath(); g.moveTo(x, y);
      let px = x, py = y;
      for (let k = 0; k < 3; k++) { px += (rnd() - 0.5) * 30; py += (rnd() - 0.3) * 14; g.lineTo(px, py); }
      g.stroke();
    }
    for (let i = 0; i < 220; i++) {
      const x = rnd() * 640, y = rnd() * 448;
      if (!inCave(x, y) || y < 104) continue;
      g.fillStyle = rnd() < 0.5 ? 'rgba(130,115,185,.35)' : 'rgba(18,12,36,.4)';
      g.beginPath(); g.ellipse(x, y, 1 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, TAU); g.fill();
    }
    // back wall (north)
    g.save(); g.beginPath(); g.ellipse(GCX, GCY, GRX, GRY, 0, 0, TAU); g.clip();
    const wall = g.createLinearGradient(0, 30, 0, 104);
    wall.addColorStop(0, '#1e1932'); wall.addColorStop(1, '#3b3359');
    g.fillStyle = wall; g.fillRect(0, 0, 640, 104);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${20 + rnd() * 30},${16 + rnd() * 20},${40 + rnd() * 30},.5)`; g.beginPath(); g.ellipse(rnd() * 640, 40 + rnd() * 60, 10 + rnd() * 26, 6 + rnd() * 12, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#51477a'; g.fillRect(0, 100, 640, 4);
    g.restore();
    // mural slab
    g.fillStyle = '#4b4270'; rrect(g, 214, 44, 212, 52, 8); g.fill();
    g.strokeStyle = '#2a2342'; g.lineWidth = 2; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.06)'; rrect(g, 218, 48, 204, 10, 5); g.fill();
    const mural = ['🌱', null, '🍃', null, '🌙', '🪺'];
    mural.forEach((m, k) => {
      const cx = 238 + k * 33, cy = 72;
      g.strokeStyle = 'rgba(200,190,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, 13, 0, TAU); g.stroke();
      if (m) { g.globalAlpha = 0.72; g.font = '16px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m, cx, cy + 1); g.globalAlpha = 1; }
      else {
        g.strokeStyle = '#1c1630'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 9, cy - 12); g.lineTo(cx - 2, cy - 2); g.lineTo(cx - 6, cy + 4); g.lineTo(cx + 4, cy + 13); g.stroke();
        g.fillStyle = '#2a2342'; for (let r = 0; r < 4; r++) { g.beginPath(); g.arc(cx - 6 + rnd() * 12, cy + 16 + rnd() * 4, 1.5, 0, TAU); g.fill(); }
      }
      if (k < 5) { g.fillStyle = 'rgba(200,190,255,.3)'; g.beginPath(); g.moveTo(cx + 15, cy - 3); g.lineTo(cx + 19, cy); g.lineTo(cx + 15, cy + 3); g.fill(); }
    });
    // rim rocks
    for (let i = 0; i < 150; i++) {
      const a = rnd() * TAU, r = 0.97 + rnd() * 0.14;
      const x = GCX + Math.cos(a) * GRX * r, y = GCY + Math.sin(a) * GRY * r;
      if (y > 300 && x > 270 && x < 370) continue;
      g.fillStyle = ['#2b2540', '#362f52', '#221c35', '#3d3560'][i % 4];
      g.beginPath(); g.ellipse(x, y, 12 + rnd() * 16, 9 + rnd() * 12, rnd() * 3, 0, TAU); g.fill();
    }
    // crystal clusters
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * 0.08 + (i / 10) * Math.PI * 0.84 + Math.PI;
      const flip = i % 2 ? 1 : -1;
      const x = GCX + Math.cos(a) * GRX * 0.93, y = GCY + Math.sin(a) * GRY * 0.93 + 4;
      const bot = i > 5 && i < 9 ? { x: GCX + Math.cos(-a) * GRX * 0.9, y: GCY + Math.sin(-a) * GRY * 0.9 } : null;
      for (const P of bot ? [{ x, y }, bot] : [{ x, y }]) {
        if (P.y > 300 && P.x > 270 && P.x < 370) continue;
        if (P.y < 104 && Math.abs(P.x - 320) < 120) continue;
        const col = i % 3 === 0 ? ['#7fe0e8', '#c8fbff'] : i % 3 === 1 ? ['#b38cf0', '#e7d7ff'] : ['#7fb8f0', '#d7ecff'];
        crystals.push({ x: P.x, y: P.y - 10, c: col[1] });
        for (let k = 0; k < 4; k++) {
          const h = 10 + rnd() * 16, w = 3 + rnd() * 3, ox = (k - 1.5) * 5 * flip, tilt = (k - 1.5) * 0.25;
          g.save(); g.translate(P.x + ox, P.y); g.rotate(tilt);
          g.fillStyle = col[0]; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h * 0.75); g.lineTo(0, -h); g.lineTo(w, -h * 0.75); g.lineTo(w, 0); g.closePath(); g.fill();
          g.fillStyle = col[1]; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(-w * 0.2, 0); g.lineTo(-w * 0.2, -h * 0.75); g.lineTo(0, -h); g.lineTo(w * 0.5, -h * 0.75); g.lineTo(w * 0.5, 0); g.fill();
          g.restore();
        }
      }
    }
    // pool
    const pool = g.createRadialGradient(GCX, 292, 4, GCX, 292, 50);
    pool.addColorStop(0, '#5fb6d9'); pool.addColorStop(1, '#22476a');
    g.fillStyle = '#1a1630'; g.beginPath(); g.ellipse(GCX, 294, 52, 20, 0, 0, TAU); g.fill();
    g.fillStyle = pool; g.beginPath(); g.ellipse(GCX, 292, 48, 17, 0, 0, TAU); g.fill();
    // glowing mushrooms
    for (let i = 0; i < 14; i++) {
      const a = rnd() * TAU, x = GCX + Math.cos(a) * GRX * (0.7 + rnd() * 0.2), y = GCY + Math.sin(a) * GRY * (0.7 + rnd() * 0.2);
      if (y < 108 || (y > 300 && x > 270 && x < 370)) continue;
      g.fillStyle = '#d9d2f0'; g.fillRect(x - 0.8, y - 5, 1.6, 5);
      g.fillStyle = rnd() < 0.5 ? '#9ff0d0' : '#ffb6e6'; g.beginPath(); g.ellipse(x, y - 5, 4, 2.4, 0, Math.PI, 0); g.fill();
    }
    for (let i = 0; i < 26; i++) drips.push({ x: 40 + rnd() * 560, len: 8 + rnd() * 22, w: 4 + rnd() * 6 });
    gCanvas = cv;
  }
  function drawGrotto(ctx, view) {
    if (!gBuilt) buildGrotto();
    const W = GW * T, H = GH * T, t = game.time || clk;
    const x0 = Math.max(0, Math.floor(view.x)), y0 = Math.max(0, Math.floor(view.y));
    const x1 = Math.min(W, Math.ceil(view.x + view.w)), y1 = Math.min(H, Math.ceil(view.y + view.h));
    ctx.fillStyle = '#0e0b19'; ctx.fillRect(view.x, view.y, view.w, view.h);
    if (gCanvas && x1 > x0 && y1 > y0) ctx.drawImage(gCanvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    const solved = st().puzzle;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 1.7);
    ctx.fillStyle = '#bff0ff'; ctx.beginPath(); ctx.ellipse(GCX + Math.sin(t) * 6, 290, 22, 5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    for (let i = 0; i < crystals.length; i++) {
      const c = crystals[i], k = 0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7);
      ctx.fillStyle = c.c; ctx.globalAlpha = (solved ? 0.35 : 0.18) * k;
      ctx.beginPath(); ctx.arc(c.x, c.y, 10 + k * 5, 0, TAU); ctx.fill();
    }
    if (solved) {
      ctx.globalAlpha = 0.16 + 0.05 * Math.sin(t * 2);
      const rg = ctx.createLinearGradient(0, 40, 0, 360);
      rg.addColorStop(0, '#fff3c4'); rg.addColorStop(1, 'rgba(255,243,196,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(280, 40); ctx.lineTo(360, 40); ctx.lineTo(420, 360); ctx.lineTo(220, 360); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawGrottoOver(ctx) {
    if (!gBuilt) return;
    const t = game.time || clk;
    ctx.save();
    for (const d of drips) {
      const top = GCY - GRY * Math.sqrt(Math.max(0, 1 - ((d.x - GCX) / GRX) ** 2)) - 2;
      if (top > 120) continue;
      ctx.fillStyle = '#2c2546'; ctx.beginPath(); ctx.moveTo(d.x - d.w / 2, top); ctx.lineTo(d.x + d.w / 2, top); ctx.lineTo(d.x, top + d.len); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 18; i++) {
      const x = GCX + Math.sin(t * 0.3 + i * 2.1) * 230, y = 200 + Math.cos(t * 0.4 + i * 1.3) * 110;
      ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 2 + i);
      ctx.fillStyle = i % 2 ? '#b8f7ff' : '#fff2b0';
      ctx.beginPath(); ctx.arc(x, y, 1.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function drawStone(ctx, i, x, y, t) {
    const s = STONES[i], on = lit.has(i) || st().puzzle, g = glowT[i];
    ctx.save();
    game.art?.drawShadow?.(ctx, x, y, 14);
    if (on || g > 0) {
      ctx.globalAlpha = Math.min(1, (on ? 0.45 : 0) + g * 0.6);
      ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(x, y - 14, 22 + g * 6, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = on ? '#6b5fa0' : '#4a4268'; ctx.strokeStyle = '#231d38'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x - 13, y); ctx.quadraticCurveTo(x - 16, y - 20, x - 6, y - 28); ctx.quadraticCurveTo(x + 2, y - 33, x + 9, y - 26);
    ctx.quadraticCurveTo(x + 17, y - 16, x + 13, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.ellipse(x - 4, y - 22, 5, 3, -0.5, 0, TAU); ctx.fill();
    ctx.globalAlpha = on ? 1 : 0.8;
    emoji(ctx, s.sym, x, y - 14 + (on ? Math.sin(t * 3 + i) * 1.2 : 0), 14);
    ctx.restore();
  }
  const stoneEnts = STONES.map((s, i) => ({
    id: 'story_stone_' + i, scene: 'grotto', x: stonePos[i].x, y: stonePos[i].y, w: 24, h: 10, solid: true, radius: 40, prompt: '敲一敲',
    interact: () => pressStone(i),
    draw(ctx, t) { drawStone(ctx, i, this.x, this.y, t); },
  }));
  const muralEnt = {
    id: 'story_mural', scene: 'grotto', x: 320, y: 112, w: 0, h: 0, solid: false, radius: 58, prompt: '看壁画',
    interact: () => {
      const s = st();
      const lines = ['石壁上刻着六幅小画，排成一行，中间用小箭头连着：', '🌱 → ？ → 🍃 → ？ → 🌙 → 🪺', '第二幅和第四幅被一道裂缝吃掉了，只剩下几粒碎石。', '壁画下面有一行很淡的字：「把那首歌，按顺序唱给我听。」'];
      if (s.notes.includes('lullaby')) lines.push('（雾雾的摇篮曲……你把歌词记在 📖 故事 →「笔记」里了。）');
      try { game.ui?.dialog?.({ speaker: '古老的壁画', portrait: '🗿', lines }); } catch (e) { toast(lines[1], '🗿'); }
    },
    draw(ctx, t) {
      ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 2); ctx.fillStyle = '#d7cfff';
      ctx.beginPath(); ctx.ellipse(320, 70, 112, 32, 0, 0, TAU); ctx.fill(); ctx.restore();
    },
  };
  const HINTS = ['回声轻轻地说：「……不是这一句哦。从种子醒来的地方，重新唱一遍吧。」',
    '回声：「歌词还记得吗？雾雾的摇篮曲，在 📖 故事 →「笔记」里。」',
    '回声：「小种子醒了以后，要先去晒什么呢？」', '回声：「风翻过高高的山以后，会落下什么呢？」', '回声：「雪花和星星都很好看，可是歌里没有它们哦。」'];
  function pressStone(i) {
    const s = st(), stn = STONES[i], p = stonePos[i];
    glowT[i] = 1;
    const active = s.ch === 6 && s.phase === 'active' && !s.puzzle;
    if (!active) {
      sfx(stn.note ? 'chirp' : 'pop');
      addFloat(p.x, p.y - 44, stn.note ? '♪ ' + stn.note : '咚', stn.color);
      return;
    }
    if (stn.sym === SOLUTION[seq]) {
      seq++; lit.add(i); sfx('chirp');
      addFloat(p.x, p.y - 44, '♪ ' + stn.note, stn.color);
      if (seq >= SOLUTION.length) solvePuzzle();
      else if (seq === 3) toast('石阵亮了一半，洞里的风声变得温柔起来……', '🔮');
    } else {
      sfx('fail');
      addFloat(p.x, p.y - 44, stn.note ? '♪ ' + stn.note + '？' : '咚……', '#a9a3c4');
      seq = 0; lit.clear();
      s.fails = (s.fails || 0) + 1; save();
      const n = s.fails;
      const h = n <= 2 ? HINTS[n - 1] : HINTS[2 + ((n - 3) % 3)];
      setTimeout(() => toast(h, '🔮'), 450);
    }
  }
  function solvePuzzle() {
    const s = st();
    s.puzzle = true; save();
    fx.flash = 1; fx.flashColor = '#d8f0ff';
    sfx('success'); setTimeout(() => sfx('levelup'), 500);
    for (let k = 0; k < 7; k++) setTimeout(() => addFloat(GCX - 60 + k * 20, 200, ['♪', '♫', '♬'][k % 3], STONES[k % STONES.length].color), k * 120);
    try { game.emit?.('story:puzzle', { id: 'grotto' }); } catch (e) { /* ignore */ }
  }
  try {
    game.registerScene?.({
      id: 'grotto', name: '回音洞', w: GW, h: GH,
      spawn: { x: 320, y: 392 }, arrivals: { forest: { x: 320, y: 392 }, town: { x: 320, y: 392 } },
      spots: { npc1: { x: 205, y: 330 }, npc2: { x: 435, y: 330 }, npc3: { x: 250, y: 372 }, npc4: { x: 390, y: 372 } },
      music: 'night',
      portals: [{ x: 292, y: GH * T - 20, w: 56, h: 20, to: 'forest', label: '森林' }],
      drawGround: drawGrotto, drawOver: drawGrottoOver, isSolid: gSolid,
    });
  } catch (e) { /* ignore */ }

  // ---------------------------------------------------------------- 📖 panel
  let panelRef = null;
  function badge() {
    const s = st();
    try { game.ui?.setBadge?.('story', !s.ended && (s.phase === 'intro' || s.phase === 'outro') && s.ch > 0 ? 1 : 0); } catch (e) { /* ignore */ }
  }
  function refreshPanel() { try { panelRef?.refresh?.(); } catch (e) { panelRef = null; } }
  function openStory() {
    if (typeof game.ui?.openPanel !== 'function') return;
    sfx('open');
    panelRef = game.ui.openPanel({ id: 'story', title: '📖 故事 · 千羽铃', width: 580, render: renderPanel, onClose: () => { panelRef = null; } });
  }
  function objective() {
    const s = st(), ch = CHAPTERS[s.ch];
    if (s.ended || !ch) return { text: '故事完结啦。千羽铃会在每个初雪夜为远方的朋友唱歌。去和大家聊聊天，看看他们现在过得怎么样吧！', goals: [] };
    const goals = (ch.goals || []).map((g, i) => ({ label: g.label, count: g.count, have: Math.min(g.count, s.prog[i] || 0), skipped: goalSkipped(g) }));
    if (s.ch === 0) return { text: '序章即将开始……', goals: [] };
    if (s.phase === 'gate') {
      const lv = game.state?.level || 1;
      return { text: `「${ch.title}」将在 Lv.${ch.gate?.level || 1} 开启（当前 Lv.${lv}）。先去种种田、钓钓鱼、帮帮邻居，攒点经验吧！`, goals: [] };
    }
    if (s.phase === 'intro' || s.phase === 'outro') {
      const b = beaconSpec();
      const where = b?.auto ? (b.scene === 'grotto' ? '回音洞里，好像有什么在发光……' : '剧情马上开始……') : `去【${sceneName(b?.scene)}】找 ${CAST[b?.host]?.name || ''}（头上有 ${s.phase === 'intro' ? '❗' : '💬'}）`;
      return { text: where, goals: s.phase === 'outro' ? goals : [] };
    }
    return { text: ch.hint || '', goals };
  }
  const BIOS = {
    juanjuan: ['prologue', '开葫芦气球的驾驶员，嘴比翅膀还快。口头禅：「坐稳啦！」'],
    tangshuang: ['prologue', '面包房的老奶奶，谁饿了她都知道。每年都多摆一副碗筷。'],
    douya: ['prologue', '刚换完绒毛的小雏鸟，自封「啾啾谷第一侦探」，问题多到数不清。'],
    modian: ['ch2_intro', '音乐老师，说话像打拍子，眼镜永远推在头顶上找不到。'],
    banban: ['ch3_intro', '风车修理匠，发明一百样，成功三样半。「包在我身上……大概。」'],
    ali: ['ch3_outro', '住在森林边的木匠，话少，脾气硬，总在夜里给别人家门口堆好柴火。'],
    wuwu: ['ch4_outro', '三十年前的守铃人。穿着灰斗篷回到了山谷，说话轻得像雾。'],
    nanfeng: ['finale', '糖霜奶奶的弟弟，带着一家人南飞过冬的候鸟。笑声能把雪震下来。'],
  };
  function renderPanel(body) {
    if (!body) return;
    const s = st();
    const cur = CHAPTERS[Math.min(s.ch, CHAPTERS.length - 1)];
    const head = s.ended ? { num: '尾声', title: '家，就在这里', sub: '千羽铃会在每一个初雪夜唱歌。' } : cur;
    let h = `<div class="story-head"><div class="story-kicker">${esc(head.num)}</div><div class="story-title">${esc(head.title)}</div><div class="story-sub">${esc(fmt(head.sub))}</div>`;
    h += `<div class="story-dots">${CHAPTERS.map((c, i) => `<i class="story-dot ${s.done[c.id] ? 'done' : (i === s.ch && !s.ended ? 'cur' : '')}" title="${esc(c.num)}"></i>`).join('')}</div></div>`;
    const ob = objective();
    h += `<div class="cv-card story-card"><div class="story-h">🎯 当前目标</div><div class="story-obj">${esc(ob.text)}</div>`;
    for (const g of ob.goals) {
      const ok = g.skipped || g.have >= g.count;
      h += `<div class="story-goal"><div class="story-grow"><span>${ok ? '✅' : '⬜'} ${esc(g.label)}</span><span class="cv-muted">${g.skipped ? '未开放 · 已跳过' : `${g.have}/${g.count}`}</span></div><div class="cv-bar"><i style="width:${ok ? 100 : Math.round((g.have / g.count) * 100)}%"></i></div></div>`;
    }
    h += '</div>';
    if (s.ch >= 1 || s.ended) {
      const n = s.stolen ? 0 : Math.min(7, s.feathers || 0);
      const names = ['哆', '来', '咪', '发', '嗦', '啦', '？'];
      h += `<div class="cv-card story-card"><div class="story-h">🪶 千羽铃的羽音　${n}/7</div><div class="story-feathers">${names.map((nm, i) => `<span class="${i < n ? '' : 'off'}" title="${nm}"><b>${i === 6 ? '✨' : '🪶'}</b><small>${i < n ? nm : '·'}</small></span>`).join('')}</div>`;
      h += `<div class="cv-muted">${s.stolen ? '羽毛被灰斗篷拿走了……侦探豆芽说，一定要找回来。' : n >= 7 ? '七个音都齐了。千羽铃，又能唱歌了。' : n >= 6 ? '还差最后一个音。墨点老师说，它不在任何一根旧羽毛里。' : '据说千羽铃一共有七个音。'}</div></div>`;
    }
    h += '<div class="cv-card story-card"><div class="story-h">📜 章节</div>';
    CHAPTERS.forEach((c, i) => {
      const done = !!s.done[c.id], current = i === s.ch && !s.ended, locked = !done && !current;
      const seen = (CUTS_OF[c.id] || []).filter((id) => s.seen[id] || (id === 'credits' && s.ended));
      h += `<div class="story-ch ${locked ? 'locked' : ''}"><div class="story-chi">${done ? '✅' : current ? '▶️' : '🔒'}</div><div class="story-chb"><b>${esc(c.num)} · ${locked ? '？？？' : esc(c.title)}</b>`;
      h += `<div class="cv-muted">${locked ? (c.gate?.level ? `完成上一章，并达到 Lv.${c.gate.level} 后开启` : '完成上一章后开启') : esc(fmt(c.sub))}</div>`;
      if (seen.length) h += `<div>${seen.map((id) => `<button class="cv-btn story-replay" data-replay="${id}">🎬 ${esc(CUT_NAMES[id] || id)}</button>`).join('')}</div>`;
      h += '</div></div>';
    });
    h += '</div>';
    const met = Object.keys(BIOS).filter((k) => s.seen[BIOS[k][0]]);
    if (met.length) {
      h += `<div class="cv-card story-card"><div class="story-h">🐤 登场人物 ${met.length}/${Object.keys(BIOS).length}</div><div class="story-cast">`;
      h += met.map((k) => `<div class="story-who"><span class="story-pt">${CAST[k].portrait}</span><div><b>${esc(CAST[k].name)}</b> <small class="cv-muted">${esc(CAST[k].role || '')}</small><div class="story-bio">${esc(BIOS[k][1])}</div></div></div>`).join('');
      h += '</div></div>';
    }
    if (s.notes.length) {
      h += '<div class="cv-card story-card"><div class="story-h">📝 笔记</div>';
      h += s.notes.map((k) => NOTES[k] ? `<details class="story-det"${k === 'lullaby' && s.ch === 6 ? ' open' : ''}><summary>${esc(NOTES[k].title)}</summary><div class="story-note">${esc(fmt(NOTES[k].text))}</div></details>` : '').join('');
      h += '</div>';
    }
    const owned = (id) => CHAPTERS.some((c) => s.done[c.id] && c.reward?.items?.[id]) || (game.inv?.count?.(id) || 0) > 0;
    const nOwned = KEEPSAKES.filter((k) => owned(k.id)).length;
    h += `<div class="cv-card story-card"><div class="story-h">🎁 纪念品 ${nOwned}/${KEEPSAKES.length}</div><div class="story-keeps">`;
    h += KEEPSAKES.map((k) => { const o = owned(k.id); return `<div class="story-keep ${o ? '' : 'off'}" title="${esc(o ? k.desc : '随剧情获得')}"><span>${o ? k.icon : '❔'}</span><small>${esc(o ? k.name : '？？？')}</small></div>`; }).join('');
    h += '</div></div>';
    body.innerHTML = h;
    body.querySelectorAll('[data-replay]').forEach((btn) => btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-replay');
      try { game.ui?.closePanel?.('story'); } catch (e) { /* ignore */ }
      panelRef = null;
      setTimeout(() => { if (!cs) play(id, { replay: true }); }, 260);
    }));
  }
  const CSS = `
.story-head{padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,#fff4dc,#fde1ec 60%,#e6ecff);margin-bottom:10px;box-shadow:inset 0 0 0 1px rgba(160,110,80,.12)}
.story-kicker{font-size:12px;color:#b07a3a;letter-spacing:3px;font-weight:700}
.story-title{font-size:22px;font-weight:800;color:#5a3a2a;margin:2px 0}
.story-sub{font-size:13px;color:#7a6658}
.story-dots{margin-top:9px;display:flex;gap:7px}
.story-dot{width:11px;height:11px;border-radius:50%;background:#e8dccd;display:inline-block}
.story-dot.done{background:#f0a94b}.story-dot.cur{background:#ff7aa2;box-shadow:0 0 0 3px rgba(255,122,162,.25)}
.story-card{margin-bottom:10px}
.story-h{font-weight:800;margin-bottom:6px;color:#5a3a2a}
.story-obj{font-size:13px;line-height:1.6;margin-bottom:4px}
.story-goal{margin:7px 0 2px}
.story-grow{display:flex;justify-content:space-between;gap:8px;font-size:13px;margin-bottom:3px}
.story-feathers{display:flex;gap:8px;font-size:22px;margin:4px 0 6px}
.story-feathers span{display:flex;flex-direction:column;align-items:center;line-height:1.1}
.story-feathers small{font-size:11px;color:#8a7466}
.story-feathers .off b{opacity:.2;filter:grayscale(1)}
.story-ch{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px dashed rgba(0,0,0,.08)}
.story-ch:last-child{border-bottom:0}
.story-ch.locked{opacity:.55}
.story-chi{font-size:16px;line-height:1.4}
.story-chb{flex:1;font-size:13px}
.story-replay{font-size:12px;padding:2px 9px;margin:5px 5px 0 0}
.story-cast{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.story-who{display:flex;gap:8px;align-items:flex-start;font-size:13px}
.story-pt{font-size:24px;line-height:1}
.story-bio{font-size:12px;color:#7a6658;line-height:1.5}
.story-det{margin:4px 0;font-size:13px}
.story-det summary{cursor:pointer;font-weight:700;color:#6a4a36}
.story-note{white-space:pre-line;line-height:1.75;color:#5b4a40;padding:6px 4px 2px 14px}
.story-keeps{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.story-keep{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 2px;border-radius:10px;background:rgba(255,240,220,.6);text-align:center}
.story-keep span{font-size:24px}.story-keep small{font-size:11px;color:#6b5546}
.story-keep.off{opacity:.45}
@media (max-width:520px){.story-cast{grid-template-columns:1fr}.story-keeps{grid-template-columns:repeat(2,1fr)}}`;

  // ---------------------------------------------------------------- screen overlay
  function wrap(ctx, text, maxW) {
    const rows = [];
    for (const para of String(text).split('\n')) {
      let row = '';
      for (const ch of para) { if (ctx.measureText(row + ch).width > maxW && row) { rows.push(row); row = ch; } else row += ch; }
      rows.push(row);
    }
    return rows;
  }
  function drawNarr(ctx, w, h) {
    const n = fx.narr, fs = Math.max(15, Math.round(Math.min(w, h) * 0.038));
    const vis = n.text.slice(0, Math.floor((clk - n.t0) * 24));
    ctx.save();
    ctx.font = `${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const rows = wrap(ctx, n.text, w * 0.78), vrows = wrap(ctx, vis, w * 0.78);
    const lh = fs * 1.7, y0 = h / 2 - ((rows.length - 1) * lh) / 2;
    ctx.fillStyle = '#f5ecda'; ctx.shadowColor = 'rgba(255,220,160,.35)'; ctx.shadowBlur = 10;
    vrows.forEach((r, i) => ctx.fillText(r, w / 2, y0 + i * lh));
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.45 + 0.25 * Math.sin(clk * 3);
    ctx.font = `${Math.round(fs * 0.62)}px system-ui,sans-serif`; ctx.textAlign = 'right';
    ctx.fillText('点击继续 ▸', w - fs, h - fs * 1.6);
    ctx.restore();
  }
  function drawTitle(ctx, w, h) {
    const T0 = fx.title, t = clk - T0.t0, d = T0.d;
    const a = t < 0.7 ? t / 0.7 : t > d - 0.9 ? Math.max(0, (d - t) / 0.9) : 1;
    const fs = Math.max(24, Math.round(Math.min(w, h) * 0.075));
    ctx.save(); ctx.globalAlpha = a;
    const bandH = fs * 3.6, cy = h * 0.42;
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(25,18,40,0)'); g.addColorStop(0.25, 'rgba(25,18,40,.72)'); g.addColorStop(0.75, 'rgba(25,18,40,.72)'); g.addColorStop(1, 'rgba(25,18,40,0)');
    ctx.fillStyle = g; ctx.fillRect(0, cy - bandH / 2, w, bandH);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f3c674'; ctx.font = `700 ${Math.round(fs * 0.36)}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;
    ctx.fillText(T0.k.split('').join(' '), w / 2, cy - fs * 0.95);
    ctx.fillStyle = '#fffaf0'; ctx.shadowColor = 'rgba(255,200,120,.6)'; ctx.shadowBlur = 16;
    ctx.font = `800 ${fs}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;
    const slide = (1 - Math.min(1, t / 0.9)) * 20;
    ctx.fillText(T0.t, w / 2 + slide, cy + fs * 0.05);
    ctx.shadowBlur = 0;
    const tw = ctx.measureText(T0.t).width;
    ctx.strokeStyle = 'rgba(243,198,116,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w / 2 - tw / 2 - fs * 2.2, cy); ctx.lineTo(w / 2 - tw / 2 - fs * 0.5, cy); ctx.moveTo(w / 2 + tw / 2 + fs * 0.5, cy); ctx.lineTo(w / 2 + tw / 2 + fs * 2.2, cy); ctx.stroke();
    if (T0.s) { ctx.fillStyle = '#e6dcf0'; ctx.font = `${Math.round(fs * 0.34)}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`; ctx.fillText(T0.s, w / 2, cy + fs * 1.05); }
    ctx.restore();
  }
  function drawCredits(ctx, w, h) {
    const fs = Math.max(15, Math.round(Math.min(w, h) * 0.034)), lh = fs * 1.9, speed = lh / 0.9;
    const off = (clk - fx.credits.t0) * speed;
    ctx.save();
    ctx.fillStyle = '#07060c'; ctx.globalAlpha = 0.92; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i < CREDITS.length; i++) {
      const y = h + 30 + i * lh - off;
      if (y < -lh || y > h + lh) continue;
      let line = fmt(CREDITS[i]), size = fs, col = '#efe6d6', wt = 400;
      if (line[0] === '#') { line = line.slice(1); size = fs * 1.9; col = '#fff3d6'; wt = 800; }
      else if (line[0] === '*') { line = line.slice(1); size = fs * 1.05; col = '#f3c674'; wt = 700; }
      ctx.font = `${wt} ${Math.round(size)}px "PingFang SC","Microsoft YaHei",system-ui,sans-serif`;
      ctx.fillStyle = col;
      ctx.globalAlpha = Math.max(0, Math.min(1, Math.min(y / (h * 0.15), (h - y) / (h * 0.15))));
      ctx.fillText(line, w / 2, y);
    }
    ctx.restore();
  }
  function drawOverlay(ctx, w, h) {
    if (fx.tint > 0.002) { ctx.save(); ctx.globalAlpha = Math.min(1, fx.tint); ctx.fillStyle = fx.tintColor; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    if (fx.snow > 0.002) {
      const u = Math.max(1, Math.min(w, h) / 520);
      ctx.save(); ctx.globalAlpha = Math.min(1, fx.snow) * 0.9; ctx.fillStyle = '#ffffff';
      for (const f of flakes) {
        const y = ((f.y + clk * f.v) % 1) * (h + 20) - 10, x = ((f.x + Math.sin(clk * 0.7 + f.w) * 0.02) % 1) * w;
        ctx.beginPath(); ctx.arc(x, y, f.r * u, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }
    if (fx.bars > 0.002) { const bh = Math.round(h * 0.1 * ease(Math.min(1, fx.bars))); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bh); ctx.fillRect(0, h - bh, w, bh); }
    if (fx.fade > 0.002) { ctx.save(); ctx.globalAlpha = Math.min(1, fx.fade); ctx.fillStyle = '#07060c'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
    if (fx.narr) drawNarr(ctx, w, h);
    if (fx.title) drawTitle(ctx, w, h);
    if (fx.credits) drawCredits(ctx, w, h);
    if (fx.flash > 0.002) { ctx.save(); ctx.globalAlpha = fx.flash * 0.75; ctx.fillStyle = fx.flashColor; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  }

  // ---------------------------------------------------------------- system
  let tickAcc = 0;
  game.registerSystem?.({
    id: 'story',
    init() {
      st();
      registerWear();
      try { game.ui?.addStyle?.(CSS); } catch (e) { /* ignore */ }
      try { game.ui?.addHudButton?.({ id: 'story', icon: '📖', label: '故事', onClick: openStory }); } catch (e) { /* ignore */ }
      if (typeof game.quests?.define === 'function') {
        CHAPTERS.forEach((ch, idx) => {
          if (!ch.goals.length) return;
          try {
            game.quests.define({
              id: 'story_' + ch.id, title: `${ch.num} · ${ch.title}`, desc: `${ch.sub} ${ch.hint || ''}`, giver: 'story_book', giverName: '📖 故事', chain: 'story',
              goals: ch.goals.filter((g) => !goalSkipped(g)).map((g) => ({ event: g.event, count: g.count, match: g.match, unique: g.unique, label: g.label })),
              reward: { coins: ch.reward?.coins || 0, xp: ch.reward?.xp || 0 },
              needs: () => { const s = st(); return s.ch >= idx; },
            });
          } catch (e) { /* ignore */ }
        });
      }
      const evts = new Set();
      for (const ch of CHAPTERS) for (const g of ch.goals) evts.add(g.event);
      for (const e of evts) game.on?.(e, (d) => onGoalEvent(e, d));
      game.on?.('level:up', () => { tickAcc = 1; });
      game.on?.('scene:enter', (d) => {
        if (d?.id === 'grotto') {
          seq = 0; lit.clear();
          const s = st();
          if (s.ch === 6 && s.phase === 'active' && !s.seen.grotto_enter) pendingEnter = true;
        }
      });
      if (typeof window !== 'undefined') {
        window.addEventListener('pointerdown', onAdvance, true);
        window.addEventListener('keydown', onAdvance, true);
      }
      sync(); badge();
    },
    update(dt) {
      dt = Math.min(0.1, Math.max(0, dt || 0));
      clk += dt;
      for (const a of actors.values()) {
        if (a.tx != null) {
          const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), step = a.speed * dt;
          if (d <= step || cs?.skip) { a.x = a.tx; a.y = a.ty; a.tx = a.ty = null; a.moving = false; }
          else {
            a.x += (dx / d) * step; a.y += (dy / d) * step; a.moving = true;
            a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
          }
        }
        if (a.emoteT > 0) a.emoteT -= dt;
        if (a.hopT > 0) a.hopT -= dt;
        if (a.bubbleT > 0) a.bubbleT -= dt;
        if (a.alpha !== a.alphaT) a.alpha = approach(a.alpha, a.alphaT, dt * 1.6);
      }
      if (ptw) {
        ptw.t += dt;
        const k = cs?.skip ? 1 : Math.min(1, ptw.t / ptw.d), e = ease(k), p = game.player;
        if (p) { p.x = ptw.fx + (ptw.tx - ptw.fx) * e; p.y = ptw.fy + (ptw.ty - ptw.fy) * e; }
        if (k >= 1) ptw = null;
      }
      fx.bars = approach(fx.bars, fx.barsT, dt * 2.5);
      fx.fade = approach(fx.fade, fx.fadeT, dt * fx.fadeRate);
      fx.tint = approach(fx.tint, fx.tintT, dt * 0.5);
      fx.snow = approach(fx.snow, fx.snowT, dt * 0.4);
      if (fx.flash > 0) fx.flash = Math.max(0, fx.flash - dt * 1.4);
      for (let i = 0; i < glowT.length; i++) if (glowT[i] > 0) glowT[i] = Math.max(0, glowT[i] - dt * 1.5);
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t > 1.8) floats.splice(i, 1); }
      for (let i = waiters.length - 1; i >= 0; i--) {
        let ok = false;
        try { ok = waiters[i].pred(); } catch (e) { ok = true; }
        if (ok) { const w = waiters.splice(i, 1)[0]; w.r(); }
      }
      if (pendingEnter && game.scene?.id === 'grotto' && idleOk()) {
        pendingEnter = false;
        play('grotto_enter', { x: 320, y: 300, stay: true });
      }
      tickAcc += dt;
      if (tickAcc > 0.5) { tickAcc = 0; try { tick(); } catch (e) { console.warn('[story] tick', e); } }
    },
    drawWorld(ctx) {
      if (!floats.length) return;
      const sid = game.scene?.id;
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of floats) {
        if (f.scene !== sid) continue;
        const k = f.t / 1.8;
        ctx.globalAlpha = Math.max(0, 1 - k * k);
        ctx.font = 'bold 14px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,20,40,.55)'; ctx.strokeText(f.text, f.x, f.y - k * 28);
        ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y - k * 28);
      }
      ctx.restore();
    },
    drawOverlay(ctx, w, h) { drawOverlay(ctx, w, h); },
  });
}

// ====================================================================== 过场剧本（原创）
// c.actor(角色, dx, dy) 以锚点为原点放置角色；锚点 = 触发剧情的角色所站的位置。

SCRIPTS.prologue = async (c) => {
  c.black();
  await c.narr([
    '在很远很远的地方，有一座终年起雾的大山。',
    '翻过雾山，是一个圆滚滚的山谷。山谷里住着一群圆滚滚的小鸟——',
    '他们管自己叫「啾啾」。',
    '这一天，一只葫芦气球晃晃悠悠地穿过了雾，载着一位新邻居……',
  ]);
  c.actor('juanjuan', 0, 0, { dir: 'left' });
  c.sfx('pop');
  await c.fadeIn(1.2);
  c.meLook('juanjuan');
  await c.say('juanjuan', ['……三、二、一——着陆！', '咳咳。各位乘客，本次葫芦气球航班已安全抵达啾啾谷。地面温度刚刚好，风力很温柔，晕机袋请自行带走。']);
  const v = await c.me('（腿还有点软……）', [{ label: '谢谢机长！这一路好刺激！', value: 'thanks' }, { label: '我……我想先躺一会儿。', value: 'dizzy' }]);
  if (v === 'dizzy') await c.say('juanjuan', ['哈哈哈，第一次坐的都这样！上回我载了一只小鸭子，他落地以后对着草地亲了三口。', '你比他强多啦，你只是脸绿了一点点。']);
  else await c.say('juanjuan', ['刺激吧？穿雾那一段可是本机长的独门绝技——闭着眼睛都能飞！', '……开玩笑的，我睁着眼。睁着一只。']);
  c.actor('tangshuang', -180, 40, { dir: 'right' });
  await c.walk('tangshuang', -66, 26, 60);
  c.emote('tangshuang', '😊');
  await c.say('tangshuang', ['哎呀，可算到了！我在面包房门口张望了一上午，炉子里的榛子卷都快烤成炭啦。', '你就是{P}吧？欢迎，欢迎来到啾啾谷。我是糖霜奶奶，开面包房的。']);
  c.look('juanjuan', 'tangshuang');
  await c.say('juanjuan', '奶奶！新邻居的行李我放在农场小屋门口啦。顺便问一句……榛子卷还有吗？烤成炭的也行！');
  await c.say('tangshuang', '有有有，就知道你嘴馋。');
  c.actor('douya', 200, 10, { dir: 'left' });
  await c.say('douya', '让——一——让——！侦探办案，闲杂鸟等请回避——');
  await c.walk('douya', 42, 36, 190);
  c.sfx('pop'); c.emote('douya', '💫'); c.emote('me', '❗');
  await c.wait(0.5);
  c.look('douya', 'me');
  await c.say('douya', ['哎哟……', '……你是谁？我怎么没见过你？你的羽毛为什么是这个颜色？你喜欢吃什么？你为什么坐葫芦来？葫芦里面能住吗？']);
  await c.say('tangshuang', '豆芽，一口气只能问一个问题，你忘啦？');
  await c.say('douya', ['哦。那……你是谁？', '（压低声音）其他问题我先记在本子上。']);
  await c.me('我是{P}，今天刚搬来。');
  c.hop('douya');
  await c.say('douya', ['新邻居！！我是豆芽，啾啾谷第一侦探！', '目前破获案件：零件。……零个。但那是因为啾啾谷太太平了，不是我的问题！']);
  await c.say('tangshuang', ['好啦，先带你认认路。那边是农场，你的小屋就在农场里头；往北是森林，往南是海边。', '还有广场中间那个空架子……']);
  const b = c.where('bell');
  if (b) { await c.pan(b.dx, b.dy - 10, 1.4); await c.wait(0.5); }
  await c.say('tangshuang', ['那是千羽铃的钟架。从前，上面挂着全谷最好听的一只铃。', '……已经空了三十年喽。']);
  if (b) await c.panBack(1.1);
  await c.say('douya', '奶奶，铃铛去哪儿了？你每次都说「以后再讲」，「以后」到底是什么时候？');
  await c.say('tangshuang', '「以后」就是……等你不再偷吃面包房饼干的时候。');
  await c.say('douya', '那不就是永远都不讲了嘛！');
  c.emote('juanjuan', '🎈');
  await c.say('juanjuan', ['好啦，我得飞了，雾山那头还有一袋信等着送。', '{P}，以后想坐气球就喊我！落地包稳，晕机不包。坐稳啦——！']);
  c.walkOff('juanjuan', 260, -90, 120);
  await c.wait(1);
  c.tint(0.22, '#1b2a55');
  c.sfx('chirp');
  c.float(-120, -40, '♪ 哆——', '#7ec8ff');
  c.emote('douya', '❓'); c.emote('tangshuang', '❓');
  await c.say('douya', '……你们听见了吗？好像有谁在哼歌。很小声，「哆——」的一声。');
  await c.say('tangshuang', ['是风吧。', '……山谷里，好久没起这么软的风了。']);
  c.tint(0);
  await c.say('tangshuang', ['来，这枚徽章给你。从今天起，你就是啾啾谷的居民啦。', '去农场看看你的新家吧。种点什么，跟邻居们打打招呼——日子嘛，就是这么一天天过起来的。']);
  await c.say('douya', '我会盯着你的！……我是说，我会照顾你的！侦探都是这么说话的！');
  await c.fadeOut(0.9);
  await c.title('第一章', '新邻居', '新家、新邻居、新的一天。');
};

SCRIPTS.ch1_outro = async (c) => {
  c.actor('tangshuang', 0, 0);
  c.meLook('tangshuang');
  await c.say('tangshuang', ['{P}！听说你收了第一茬庄稼？好孩子，好孩子。', '在啾啾谷，第一茬收成是要庆祝的——这是老规矩。来，我烤了「乔迁卷」，咬一口，就算在这儿扎下根啦。']);
  c.emote('me', '😋');
  await c.me(['（软软的、暖暖的，还有一点点榛子香。）', '好好吃！']);
  c.actor('juanjuan', 170, -30, { dir: 'left' });
  await c.walk('juanjuan', 54, -8, 130);
  await c.say('juanjuan', ['奶奶！雾山那边来信啦，加急！收件人：糖霜奶奶。寄件人……南风。', '信封湿透了，我一路揣在怀里捂着的。']);
  c.emote('tangshuang', '❗');
  await c.say('tangshuang', '南风？是我那个弟弟……');
  await c.wait(0.6);
  await c.say('tangshuang', ['（她把信读了很久。读完，又从头读了一遍。）', '……他们今年又在雾山里迷路了，绕了三天三夜。', '三十年前，他每年初雪都回来。后来铃不响了，雾又大，候鸟们就再也找不到山谷的入口了。']);
  await c.me('（你轻轻拍了拍奶奶的翅膀。）');
  await c.say('tangshuang', '没事，没事。奶奶老了，眼睛容易进沙子。……来，再吃一块。');
  c.actor('douya', -190, 34, { dir: 'right' });
  await c.say('douya', '{P}！{P}！！大事件！！！');
  await c.walk('douya', -50, 12, 180);
  c.hop('douya'); c.sfx('chirp');
  await c.say('douya', ['你看！我在农场边上捡的！它、它、它会唱歌！', '你凑近听——']);
  c.flash('#cfe8ff'); c.sfx('chirp');
  c.float(-50, -52, '♪ 哆——', '#7ec8ff');
  await c.wait(0.9);
  await c.me('真的在唱……一根蓝色的羽毛？');
  c.emote('tangshuang', '😮');
  await c.say('tangshuang', ['这羽毛……我好像在哪儿见过。', '…………不会的，怎么会呢。都三十年了。']);
  await c.say('douya', '奶奶你又来了！「不会的」是什么？「三十年」又是什么？你今天必须讲清楚！');
  await c.say('tangshuang', ['不是奶奶不讲，是奶奶记不全了。', '这样吧——去找墨点老师。全谷只有她认得那些老曲子。', '等{P}在山谷里再住熟一点，奶奶陪你们一起去。']);
  await c.say('douya', ['那我先把它交给{P}保管！侦探的证物，要交给最信任的助手。', '（小声）因为我口袋破了个洞。']);
};

SCRIPTS.ch2_intro = async (c) => {
  c.actor('modian', 0, 0);
  c.actor('douya', -58, 20, { dir: 'right' });
  c.meLook('modian');
  await c.say('modian', ['嗯——嗯嗯——嗯——（她闭着眼睛，用翅膀在空中打着拍子）', '……啊！抱歉抱歉，刚才那一小节太好听了，舍不得停。你就是新来的{P}？我是墨点，教音乐的。']);
  await c.say('douya', '墨点老师，你的眼镜在头顶上。');
  await c.say('modian', ['哦！我说今天怎么全世界都是糊的。', '（她把眼镜拉下来，凑近那根蓝羽毛。）']);
  c.sfx('chirp'); c.float(0, -52, '♪ 哆——', '#7ec8ff');
  c.emote('modian', '❗', 2);
  await c.say('modian', ['这个音高……是「哆」，而且是很古老的那种「哆」。', '我小时候在一本旧谱子上见过这种羽毛的画。你们知道「千羽铃」吗？']);
  c.tint(0.45, '#2a2148');
  await c.say('modian', ['山谷最早的七户人家，各拔下一根最亮的羽毛，编成了一只会唱歌的铃，挂在广场的钟架上。',
    '每年第一场雪落下的晚上，铃声会翻过雾山，告诉南飞过冬的亲戚们：家在这里。',
    '后来，每来一户新人家，就往铃里添一根羽毛——所以它叫「千羽铃」。']);
  c.tint(0);
  await c.say('douya', '那铃铛呢？铃铛去哪儿了？');
  await c.say('modian', ['谱子上只写了一句：「风暴夜，铃散。」后面几页……被谁撕掉了。', '可是，散掉的羽毛为什么偏偏现在开始唱歌？……']);
  c.emote('modian', '💡');
  await c.say('modian', ['啊——我明白了！这根羽毛，是{P}搬来以后才醒的。',
    '千羽铃每添一户新人家，就会「点一次名」。山谷里多了一个新的声音，那些散落的旧羽毛，就醒过来找彼此了！']);
  const v = await c.me('……是因为我？', [{ label: '那我们把它们都找回来吧！', value: 'go' }, { label: '羽毛也会……想家吗？', value: 'home' }]);
  if (v === 'home') await c.say('modian', ['会的。一个音离开了曲子，就会一直哼着同一个调，等别的音来接它。', '我们管这个叫「悬着的音」。听起来，是不是有点像想家？']);
  await c.say('modian', ['一只铃有七个音：哆、来、咪、发、嗦、啦，还有一个。',
    '剩下的羽毛可能被风吹到了任何地方——森林的灌木里，海里，草丛里。留意那些会发光、会哼歌的东西。']);
  await c.say('douya', ['侦探豆芽，接受委托！', '……{P}，你负责找，我负责在旁边喊「啊！在那里！」。分工明确！']);
};

SCRIPTS.ch2_outro = async (c) => {
  c.actor('modian', 0, 0);
  c.actor('douya', -58, 20, { dir: 'right' });
  c.meLook('modian');
  await c.say('modian', '找到了？四根？快，快放在一起——');
  const notes = [['哆', '#7ec8ff'], ['来', '#9be27a'], ['咪', '#ffd36b'], ['发', '#ff9fb3']];
  for (let i = 0; i < notes.length; i++) { c.sfx('chirp'); c.float(-30 + i * 20, -52 - (i % 2) * 6, '♪ ' + notes[i][0], notes[i][1]); await c.wait(0.35); }
  await c.wait(0.4);
  c.emote('douya', '✨');
  await c.say('douya', '它们……在一起唱！！');
  await c.say('modian', ['哆、来、咪、发……这是一首曲子的开头。我好像听过——在很小很小的时候，在谁的怀里。', '（她把四个音哼了一遍，又停住了。）', '后面接不上了。少了几个音，就像一句话说到一半。']);
  c.actor('ali', 200, 20, { dir: 'left' });
  await c.walk('ali', 96, 16, 50);
  c.emote('ali', '💢');
  await c.say('ali', ['……在广场上吵吵嚷嚷的。', '那些旧羽毛，别再折腾了。铃散了，就是散了。']);
  c.look('douya', 'ali');
  await c.say('douya', '阿栗叔叔！你知道千羽铃的事？');
  await c.say('ali', '哼。全谷谁不知道。');
  c.face('ali', 'up');
  await c.wait(0.8);
  await c.say('ali', '……有些东西碎了，粘回去也是有裂缝的。');
  c.walkOff('ali', 240, -30, 55);
  await c.wait(0.6);
  await c.say('douya', ['他今天怎么了？平常他只说「哼」，今天说了整整三句话！', '这很可疑。我记下来了：「阿栗叔叔，三句话。」']);
  await c.say('modian', ['阿栗他……小时候可是全谷最爱唱歌的孩子。后来不知怎么，就再也不唱了。',
    '好啦，今天的发现已经很了不起了。这份谱子送给你，我把听到的四个音都抄下来了。', '剩下的音，我们慢慢找。音乐嘛，最不怕的就是慢板。']);
};

SCRIPTS.ch3_intro = async (c) => {
  c.actor('banban', 0, 0);
  c.meLook('banban');
  c.sfx('fail'); c.emote('banban', '💨');
  await c.say('banban', ['咳咳咳——！没事！没事！只是一点点烟！冒烟说明机器在思考！', '哦，是你！{P}！你来得正好，你感觉到了吗——风，停了！']);
  await c.me('风……停了？');
  await c.say('banban', ['今天一大早，镇公所屋顶上的风信鸟就卡住了，嘴巴死死指着森林，怎么扳都扳不动。',
    '然后风车不转了，晾的衣服不飘了，连豆芽的风筝都趴在地上叹气。', '我是扳扳，修风车的。山谷里的风归我管——至少我是这么跟大家说的。']);
  c.actor('douya', -170, 24, { dir: 'right' });
  await c.walk('douya', -62, 18, 140);
  await c.say('douya', '扳扳叔叔！我的风筝！它不飞了！它是不是生病了？');
  await c.say('banban', '别急！我发明了一台「超级大风扇」，专治没风！看好了——');
  c.emote('banban', '😤');
  await c.wait(0.6);
  c.sfx('splash'); c.flash('#ffffff'); c.hop('douya'); c.hop('banban'); c.emote('douya', '🌀');
  await c.wait(0.7);
  await c.say('banban', ['……', '风是有了。我的护目镜也被吹飞了。还有我的帽子。还有我的午饭。']);
  await c.say('douya', '扳扳叔叔，你的午饭飞到屋顶上去了。');
  await c.say('banban', ['好吧，大风扇失败。不过！失败是成功的妈妈的妈妈——我还有B计划：「找风机」！',
    '它能顺着风信鸟指的方向，找出风为什么不肯来。只是还缺点东西：两块矿石做指针，一个零件……随便什么零件都行。',
    '还有……（肚子咕噜噜）……我从早上忙到现在，什么都没吃。']);
  await c.say('douya', '你的午饭在屋顶上。');
  await c.say('banban', ['我知道！！谢谢！！', '……{P}，拜托啦！包在我身上……大概。']);
};

SCRIPTS.ch3_outro = async (c) => {
  c.actor('banban', 0, 0);
  c.actor('douya', -58, 22, { dir: 'right' });
  c.meLook('banban');
  await c.say('banban', ['矿石、零件，还有——（吧唧吧唧）——这道菜！太好吃了，我的脑子重新开机了！', '组装完毕！「找风机」，启动！']);
  c.sfx('click'); await c.wait(0.5); c.sfx('chirp');
  c.emote('banban', '❗');
  await c.say('banban', ['指针在转……停了！指着——森林！更准确地说，森林深处那棵老树。', '奇怪，山谷的风全往那个树洞里钻，像是有什么东西在里面……吸气。']);
  await c.say('douya', '还有还有，找风机里卡着一根羽毛！加上面粉袋里那根，现在一共……六根！');
  await c.say('banban', '六根！只差一根就满七个音了！这样，先把羽毛锁进镇公所的玻璃柜，明天一早，我们一起去看那个树洞。');
  await c.fadeOut(1);
  c.remove('banban'); c.remove('douya');
  c.tint(0.55, '#141a3a');
  c.music('night');
  await c.narr(['那天夜里，山谷安静得出奇。', '没有风。连蛐蛐都不叫。']);
  c.actor('cloak', 150, -40, { dir: 'left' });
  await c.fadeIn(1);
  await c.walk('cloak', 50, -30, 40);
  c.emote('cloak', '…', 1.8);
  await c.wait(1);
  c.sfx('open');
  await c.walk('cloak', -190, -70, 95);
  c.remove('cloak');
  await c.fadeOut(0.9);
  c.tint(0);
  await c.narr(['第二天早上。']);
  c.music('town');
  c.actor('banban', 0, 0);
  c.actor('douya', -58, 22, { dir: 'right' });
  c.actor('ali', 74, 28, { dir: 'left' });
  await c.fadeIn(0.8);
  c.emote('banban', '😱', 2);
  await c.say('banban', ['不、不见了……玻璃柜是空的！六根羽毛，一根都没剩！', '锁是好的，窗户是开的。窗台上……有一小撮灰毛。']);
  c.emote('ali', '💢');
  c.look('ali', 'me');
  await c.say('ali', ['哼。三十年都好好的，偏偏新来的一到，就又是羽毛又是丢东西。', '……这种事，我见过一次。不想再见第二次。']);
  c.emote('me', '💧');
  await c.me('……', [{ label: '我没有拿！', value: 'deny' }, { label: '（我也很难过。羽毛是大家的。）', value: 'sad' }]);
  c.emote('douya', '💢');
  c.look('douya', 'ali');
  await c.say('douya', ['阿栗叔叔，你不讲理！', '{P}昨天晚上一直在农场。我、我……我从窗户偷看了，{P}睡觉还打呼！', '而且我昨晚也看见了！一个穿灰斗篷的影子，往森林那边走了！']);
  await c.say('ali', ['……灰斗篷？', '（他的嘴动了动，最后什么也没说。）']);
  c.walkOff('ali', 230, 40, 75);
  await c.wait(0.7);
  await c.say('banban', ['阿栗走得好急……', '{P}，别往心里去。他那张嘴，比他劈的柴还硬。可那些柴火，他每年冬天都悄悄堆到每家门口。', '这副备用护目镜给你。找风机的事，你帮了大忙——这次不说「大概」。']);
  await c.say('douya', ['{P}，别难过。', '这是我的第一个真正的案子。我发誓，一定把羽毛找回来！']);
};

SCRIPTS.ch4_intro = async (c) => {
  c.actor('douya', 0, 0);
  c.meLook('douya');
  await c.say('douya', ['（豆芽戴着一顶比他脑袋大两圈的帽子，举着一个放大镜。）', '咳咳。{P}助手，你来了。请叫我——豆芽探长。']);
  const v = await c.me('……', [{ label: '是，探长！', value: 'yes' }, { label: '这顶帽子是哪儿来的？', value: 'hat' }]);
  if (v === 'hat') await c.say('douya', '扳扳叔叔用一口旧锅改的。不许笑！这是侦探的尊严！');
  else await c.say('douya', '很好！你很有前途！以后可以升副探长！');
  await c.say('douya', ['我整理了一整晚的线索。（翻开一个画满圈圈的本子）',
    '第一，灰斗篷进过镇公所，窗台上有毛。第二，有人看见一个灰影在海边转悠。第三，它往森林去了。', '我们要去这三个地方，仔仔细细地调查！']);
  await c.say('douya', ['还有，森林晚上很黑。糖霜奶奶说，萤火虫肯借光给有礼貌的孩子。', '你帮我捉两只吧。我……我不是怕黑哦，是侦探要看清证据。']);
  c.actor('tangshuang', -130, 34, { dir: 'right' });
  await c.walk('tangshuang', -56, 24, 55);
  await c.say('tangshuang', ['你们两个，带上点心再去。', '……灰斗篷啊。孩子们，要是真找到了那位，先别急着生气。', '有时候，拿走东西的，不一定是想要它的。']);
  await c.say('douya', '奶奶你又说谜语了！我记下来了：「奶奶，又一个谜语。」');
};

SCRIPTS.ch4_outro = async (c) => {
  c.tint(0.35, '#16203f');
  c.music('night');
  c.actor('cloak', 0, 0, { dir: 'up' });
  c.actor('douya', -74, 42, { dir: 'right' });
  c.meLook('cloak');
  await c.say('douya', '（小声）在那里！树洞前面！灰斗篷！');
  c.emote('cloak', '❗');
  c.face('cloak', 'down');
  await c.say('douya', ['站住！我是豆芽探长！你、你已经被包围了！', '……被我们两个包围了。']);
  c.emote('cloak', '…', 2);
  await c.wait(0.8);
  await c.say('cloak', ['你们捉了萤火虫来。', '它们的祖祖祖奶奶，也在我手心里睡过觉。']);
  const v = await c.me('你是谁？为什么要拿走羽毛？', [{ label: '羽毛是大家的，请还回来。', value: 'ask' }, { label: '……你看起来好冷。要不要先吃块点心？', value: 'cake' }]);
  if (v === 'cake') { c.emote('cloak', '😳'); await c.say('cloak', ['……', '糖霜烤的榛子卷。三十年了，味道一点没变。']); }
  c.sfx('open');
  await c.wait(0.4);
  c.remove('cloak');
  c.actor('wuwu', 0, 0, { dir: 'down' });
  c.flash('#e8eeff');
  await c.say('wuwu', ['我叫雾雾。', '很久以前，我是千羽铃的守铃人。']);
  c.emote('douya', '😲', 2);
  await c.say('douya', '守、守铃人？！糖霜奶奶说的「那位」……就是你？');
  await c.say('wuwu', ['羽毛在这里，一根都没少。（她从斗篷里捧出六根羽毛，轻轻地，像捧着六只雏鸟。）',
    '我不是要偷。那天夜里，山那边的云压下来了，第二天要下大雨。', '千羽铃的羽毛不能淋雨——淋湿了，就会忘记自己的音。而玻璃柜旁边的那扇窗，漏雨。']);
  await c.say('douya', ['……所以你是来保护它们的？', '那你为什么不直接说？为什么要偷偷摸摸的？']);
  await c.wait(0.6);
  await c.say('wuwu', ['因为我不敢见大家。', '三十年前，铃就是在我手里散的。我是守铃人，却没守住它。第二天，我就走了。',
    '前些日子，我在很远很远的地方，听见羽毛在唱……我想，至少这一次，我得把它们守好。']);
  c.tint(0.2);
  await c.me('（你在雾雾身边坐了下来。萤火虫一闪一闪的，照着她的灰斗篷。）');
  await c.say('wuwu', ['……你就是那个新来的声音吧。', '羽毛们一直在找你。', '我教你们一首歌，好不好？千羽铃唱的，就是这首。']);
  await c.say('wuwu', ['小种子，醒一醒，', '先去晒晒暖太阳；', '风儿翻过高高山，', '雨点落进小溪旁；', '月亮提灯照着路，', '啾啾啾——回到软软的窝。']);
  await c.say('douya', ['（豆芽靠在你身上，已经快睡着了。）', '……好好听。雾雾奶奶，你明天能跟我们回镇上吗？']);
  await c.wait(0.5);
  await c.say('wuwu', ['……', '嗯。我该回去了。羽毛也该回家了。',
    '这盏灯给你。它是用铃铛的碎片做的，里面的萤火虫……就当是谢谢你们，替我照亮了回去的路。']);
};

SCRIPTS.ch5_intro = async (c) => {
  c.actor('wuwu', 0, 0);
  c.actor('tangshuang', -62, 22, { dir: 'right' });
  c.actor('modian', 62, 24, { dir: 'left' });
  c.meLook('wuwu');
  await c.say('tangshuang', ['雾雾，你这个死心眼的丫头……三十年，一封信都不写！', '（糖霜奶奶抱住了雾雾，抱了很久很久。）']);
  await c.say('wuwu', '……对不起。我以为，大家都在怪我。');
  await c.say('tangshuang', '傻孩子。我们每年都在钟架下面放一束花，你以为是给谁放的？');
  c.emote('wuwu', '💧');
  await c.wait(0.6);
  await c.say('modian', ['咳……打扰一下这么感人的时刻。', '雾雾前辈，六根羽毛我都调过音了。可第七个音，我翻遍了所有的谱子，都找不到。']);
  await c.say('wuwu', ['第七根羽毛，三十年前那晚，被风卷进了森林。',
    '它落进了老树底下的「回音洞」。那个洞会把听过的声音都存起来，然后把洞口封上，谁都进不去。',
    '老守铃人告诉过我：回音洞，只为「铃从没听过的声音」开门。']);
  await c.say('modian', ['铃从没听过的声音……', '（她慢慢转过头，看向你。）']);
  c.lookAll(['wuwu', 'tangshuang', 'modian']);
  await c.wait(0.7);
  const v = await c.me('……我吗？', [{ label: '我愿意试试！', value: 'yes' }, { label: '可是我唱歌跑调……', value: 'off' }]);
  if (v === 'off') await c.say('modian', ['跑调？跑调好啊！跑调说明你的声音独一无二。', '我教了三十年音乐，最怕的从来不是跑调，是不敢开口。']);
  await c.say('wuwu', ['不急。洞口的藤蔓还紧紧缠着。', '老守铃人说过，藤蔓是心结变的。谁心里的结解开了，它才会松。']);
  await c.say('tangshuang', ['那在藤蔓松开之前，咱们先准备初雪夜！', '要是千羽铃真能再响，那晚得有初雪糕、热汤、烤榛子——三十年的份，一次补齐！', '{P}，帮奶奶收点作物来，再去餐厅搭把手。']);
  c.actor('douya', -170, 42, { dir: 'right' });
  await c.walk('douya', -104, 38, 150);
  await c.say('douya', ['还有我还有我！探长的大脑需要放松！', '{P}，陪我去游戏厅玩一局，就一局！……或者三局。']);
};

SCRIPTS.ch5_outro = async (c) => {
  c.actor('ali', 0, 0, { dir: 'left' });
  c.meLook('ali');
  c.sfx('step');
  await c.say('ali', ['（阿栗在劈柴。斧头起，斧头落。见你来了，也没停。）', '……点心送到了？哼。放那儿吧。']);
  await c.me('阿栗叔叔，初雪夜你会来吗？雾雾奶奶说……');
  c.emote('ali', '💥'); c.sfx('fail');
  await c.say('ali', '（斧头砍偏了，木柴骨碌碌滚到你脚边。）');
  await c.wait(0.9);
  await c.say('ali', ['……她回来了。我知道。我在林子里看见她了。', '我没脸见她。']);
  await c.wait(0.5);
  await c.say('ali', ['三十年前那个晚上，我八岁。',
    '我想做第一个敲响千羽铃的孩子。半夜偷偷爬上钟架，风好大好大，我抓着铃绳，拼命地摇——', '然后，铃就散了。羽毛在风里飞，我一根都抓不住。']);
  await c.say('ali', ['第二天，雾雾对所有人说：「是我没看好铃。」', '她替我扛下了。然后她走了。我站在人群里，一个字都没敢说。', '从那以后，我就再也没唱过歌。']);
  c.actor('wuwu', -170, 32, { dir: 'right' });
  await c.walk('wuwu', -64, 18, 45);
  await c.say('wuwu', '阿栗。');
  c.face('ali', 'left'); c.emote('ali', '❗');
  await c.say('ali', ['……雾、雾雾。', '对不起。是我。一直都是我。我该在三十年前就说出来的。']);
  await c.wait(0.9);
  await c.say('wuwu', ['我知道。', '我一直都知道。那天晚上，我看见你从钟架上爬下来，脸上全是泪。']);
  await c.say('ali', '那你为什么——');
  await c.say('wuwu', ['因为你那时候才八岁。', '铃散了，可以再编。可要是一个孩子从此觉得自己是个坏孩子……那才是真的碎了。',
    '我走，不是因为生你的气。是我自己也想不明白：一个守铃人，守不住铃，还算什么呢。']);
  c.emote('ali', '💧', 2.4);
  await c.say('ali', '…………');
  await c.say('wuwu', '你长大了。柴劈得真好。');
  await c.walk('wuwu', -28, 8, 30);
  await c.wait(0.6);
  c.emote('wuwu', '💗'); c.emote('ali', '💗');
  await c.wait(1.1);
  c.sfx('success');
  c.flash('#d5ecff');
  await c.say('ali', ['……听。森林里有声音。', '是老树洞那边。藤蔓……在松开。']);
  await c.say('wuwu', ['三十年的结，今天解开了。回音洞，也愿意开门了。', '{P}，我们陪你去。']);
  await c.say('ali', ['……这个，给你。我八岁那年削的木哨。三十年，一次都没吹过。', '洞里要是害怕……就吹它。我们听得见。']);
};

SCRIPTS.ch6_intro = async (c) => {
  c.actor('wuwu', 0, 0, { dir: 'left' });
  c.actor('ali', 52, 26, { dir: 'left' });
  c.actor('douya', -44, 46, { dir: 'up' });
  c.meLook('wuwu');
  const h = c.where('hollow');
  await c.say('douya', ['我是来做见证的！探长必须在场！', '……而且雾雾奶奶说，今天可以不写作业。']);
  await c.say('wuwu', ['藤蔓已经松了，可洞口还闭着。', '{P}，对着树洞，用你自己的声音，啾一声吧。']);
  const v = await c.me('（深吸一口气……）', [{ label: '啾！', value: 1 }, { label: '啾啾啾！', value: 2 }, { label: '（清清嗓子）啾————', value: 3 }]);
  if (v === 3) await c.say('douya', '……{P}，你刚才那一声，好像墨点老师早上开嗓。');
  c.sfx('chirp');
  if (h) await c.pan(h.dx, h.dy - 10, 1);
  c.flash('#bfe6ff'); c.sfx('open');
  await c.wait(1);
  if (h) await c.panBack(0.8);
  c.emote('douya', '😲', 2); c.emote('ali', '❗');
  await c.say('ali', '……开了。');
  await c.say('wuwu', ['回音洞认得你了。', '里面有一面壁画，和一圈会唱歌的石头。按那首摇篮曲的顺序唱给它听，第七根羽毛就会醒来。', '歌词，你还记得吗？']);
  await c.say('douya', ['我记在本子上了！……啊，本子上全是圈圈。', '{P}，你也记在 📖 笔记里了吧？']);
  await c.say('ali', ['我们在外面等你。', '……要是里面黑，就吹哨子。']);
};

SCRIPTS.grotto_enter = async (c) => {
  c.tint(0.18, '#0e1430');
  c.actor('echo', 0, -150, { alpha: 0 });
  c.fadeActor('echo', 0.85);
  c.sfx('chirp');
  await c.wait(1);
  await c.say('echo', ['……谁……谁……谁……', '……好久……好久……没有人来了……来了……']);
  await c.me('你好？我是{P}。我来找第七根羽毛。');
  await c.say('echo', ['……{P}……{P}……', '没听过的声音……新的声音……', '唱给我听……按那首歌……按那首歌……']);
  c.fadeActor('echo', 0);
  await c.wait(0.8);
  await c.me('（石壁上有一面壁画，前面是一圈刻着图案的石头。先去看看壁画吧。）');
};

SCRIPTS.ch6_outro = async (c) => {
  c.actor('echo', 0, -110, { alpha: 0 });
  c.fadeActor('echo', 0.85);
  c.sfx('success');
  await c.wait(0.8);
  await c.say('echo', ['……哆、来、咪、发、嗦、啦……', '……就是这首歌……就是这首歌……']);
  c.tint(0.35, '#1a1640');
  await c.say('echo', '……我替你们收着一样东西……收了三十年……');
  c.actor('younwu', -44, 10, { alpha: 0, dir: 'right' });
  c.actor('kidali', 30, 18, { alpha: 0, dir: 'left' });
  c.fadeActor('younwu', 0.8); c.fadeActor('kidali', 0.8);
  await c.wait(1.1);
  await c.say('kidali', ['雾雾姐姐！雾雾姐姐！等我长大了，我也要当守铃人！', '我要敲得比谁都响！响到南边的候鸟一下子就飞回来！']);
  await c.say('younwu', ['好呀。不过守铃人最重要的本事，不是敲得响。', '是等。等风停，等雪落，等远方的谁循着铃声回家。']);
  await c.say('kidali', '等？等是什么本事啊？我最不会等了！');
  await c.say('younwu', ['哈哈……那你先学唱歌吧。来，跟我唱——', '小种子，醒一醒……']);
  c.hop('kidali');
  await c.say('kidali', '小种子，醒一醒～！（调子一路跑到了山那边）');
  c.fadeActor('younwu', 0); c.fadeActor('kidali', 0);
  await c.wait(1.2);
  c.remove('younwu'); c.remove('kidali');
  c.tint(0.1);
  await c.say('echo', ['……这是千羽铃散掉之前，唱过的最开心的一首歌……', '……我把它，和第七个音，一起还给你……']);
  c.flash('#fff6d0'); c.sfx('levelup');
  c.float(0, -60, '✨ 回声之羽', '#fff2b0');
  await c.wait(0.9);
  await c.me('（一道很轻的光落进你的翅膀里。暖暖的，像刚出炉的面包。）');
  await c.say('echo', ['……原来……第七个音……从来不在旧羽毛里……', '……它一直在等……一个新来的声音……', '……谢谢你来……谢谢你来……']);
  c.fadeActor('echo', 0);
  await c.wait(0.9);
  await c.me('（该回去了。大家还在外面等着。）');
};

SCRIPTS.ch7_intro = async (c) => {
  c.actor('tangshuang', 0, 0);
  c.actor('wuwu', 58, 22, { dir: 'left' });
  c.actor('banban', -58, 24, { dir: 'right' });
  c.meLook('tangshuang');
  await c.say('tangshuang', ['回来啦！快让奶奶看看——哎呀，这光……这就是第七根羽毛？', '雾雾说，你从洞里出来的时候，全身都在发光，像一块刚出炉的面包。']);
  await c.say('banban', ['钟架我已经修好了！新挂钩、新铃绳、双层加固！', '七根羽毛一编上，千羽铃就——', '（抬头看天）……咦？']);
  c.snow(true);
  await c.wait(1.4);
  c.emote('tangshuang', '❄️'); c.emote('wuwu', '❄️'); c.emote('banban', '❄️');
  await c.say('wuwu', ['下雪了。', '今年的初雪，来得正好。']);
  await c.say('tangshuang', ['就是今晚！孩子，替奶奶跑一趟，把大家都请到广场来。',
    '豆芽、墨点、扳扳……阿栗那个倔脾气，你得亲自去请。还有卷卷，那孩子准在哪儿给气球打气呢。']);
  await c.say('banban', '我先去给钟架做最后一次检查！包在我身上……这次真的包在我身上！');
  c.walkOff('banban', -230, 30, 95);
  await c.say('wuwu', ['我在钟架下面等你们。', '……三十年了。这一次，我会好好守着它。']);
};

SCRIPTS.finale = async (c) => {
  const b = c.where('bell') || { dx: -58, dy: -14 };
  const bx = b.dx, by = b.dy;
  c.music('night');
  c.tint(0.5, '#1c2350');
  c.snow(true);
  c.actor('wuwu', 0, 0, { dir: 'left' });
  c.actor('tangshuang', bx - 74, by + 52, { dir: 'up' });
  c.actor('douya', bx - 22, by + 70, { dir: 'up' });
  c.actor('modian', bx - 8, by + 108, { dir: 'up' });
  c.actor('banban', bx - 52, by + 16, { dir: 'right' });
  c.actor('ali', bx - 118, by + 86, { dir: 'right' });
  c.meLook('wuwu');
  await c.wait(0.6);
  await c.say('douya', ['来了来了！{P}来了！', '我占好位置了，就在铃铛正下面！……扳扳叔叔说我只能站第二排。']);
  await c.say('modian', '各位，请注意——今晚的曲目只有一首。但它，我们等了三十年。');
  await c.say('banban', '钟架检查完毕，挂钩检查完毕，铃绳检查完毕。我的心跳……检查不完毕。');
  await c.say('ali', '……（他在每一条长凳上都铺好了毯子。）坐吧。坐着听，暖和。');
  await c.say('wuwu', ['{P}，把羽毛给我吧。', '（雾雾把羽毛一根一根编进铃里。她的翅膀有点抖，但一根都没有编错。）']);
  await c.pan(bx, by - 30, 1.2);
  c.bell('build');
  const cols = ['#7ec8ff', '#9be27a', '#ffd36b', '#ff9fb3', '#c3a6ff', '#ffb36b', '#ffffff'];
  const nn = ['哆', '来', '咪', '发', '嗦', '啦', '♪'];
  for (let i = 0; i < 7; i++) { c.sfx('chirp'); c.float(bx - 30 + i * 10, by - 96 - (i % 2) * 8, nn[i], cols[i]); await c.wait(0.3); }
  await c.say('wuwu', ['哆，是最早来的那户人家。来，是面包房。咪，是住在海边的。发，是种花的。嗦，是修风车的。啦，是教音乐的。', '最后这一根……是你。']);
  c.bell('full'); c.flash('#fff3cf'); c.sfx('success');
  await c.wait(0.9);
  await c.panBack(1);
  await c.say('wuwu', ['阿栗。', '守铃人收徒弟，要先教他敲第一下。你……还想敲吗？']);
  c.emote('ali', '❗');
  await c.say('ali', ['……我？', '……', '……嗯。']);
  await c.walk('ali', bx + 28, by + 20, 40);
  c.face('ali', 'up');
  await c.say('wuwu', '轻轻地。像叫醒一个睡着的孩子那样。');
  c.bell('ring'); c.flash('#ffffff');
  for (let i = 0; i < 10; i++) { c.sfx(i % 3 ? 'chirp' : 'success'); c.float(bx - 40 + (i * 37) % 90, by - 100 - (i % 3) * 10, ['♪', '♫', '♬'][i % 3], cols[i % 7]); await c.wait(0.22); }
  await c.wait(0.8);
  c.tint(0.3, '#1c2350');
  await c.say('modian', ['……哆、来、咪、发、嗦、啦——', '还有那个音。它比别的低一点点，像一个新来的邻居，说话还有点害羞。', '（墨点老师摘下眼镜，偷偷擦了擦。）']);
  c.hop('douya');
  await c.say('douya', '听！风回来了！风信鸟在转！它在转！！');
  await c.say('banban', '我的风车也在转！全谷的风车都在转！哈哈哈——这回是包在铃身上啦！');
  c.actor('juanjuan', bx + 300, by - 120, { dir: 'left' });
  await c.walk('juanjuan', bx + 150, by - 10, 150);
  await c.say('juanjuan', ['让一让，让一让——葫芦气球特别航班，到站啦！', '我在雾山顶上点了一晚上的信号灯。铃一响，雾就像被谁掀开了一样——你们看，谁回来了！']);
  c.actor('nanfeng', bx + 300, by + 30, { dir: 'left' });
  c.actor('kin3', bx + 330, by + 60, { dir: 'left' });
  c.actor('kin1', bx + 340, by + 10, { dir: 'left' });
  c.actor('kin2', bx + 360, by + 40, { dir: 'left' });
  c.walk('kin3', bx + 200, by + 64, 70);
  c.walk('kin1', bx + 214, by + 20, 80);
  c.walk('kin2', bx + 236, by + 46, 80);
  await c.walk('nanfeng', bx + 176, by + 36, 70);
  await c.say('nanfeng', ['哈哈哈哈！是这里！就是这个声音！', '姐姐——！我回来啦——！']);
  c.emote('tangshuang', '💧', 2.6);
  await c.say('tangshuang', ['……你这个臭小子。', '三十年。三十年了。我每年都多摆一副碗筷……', '（糖霜奶奶跑了起来。她已经很多年没有跑过了。）']);
  await c.walk('tangshuang', bx + 140, by + 42, 95);
  c.emote('nanfeng', '💗'); c.emote('tangshuang', '💗');
  await c.wait(0.8);
  await c.say('nanfeng', ['孩子们，快，叫外婆！', '还有——这位就是信里说的新邻居吧？谢谢你，孩子。在雾山里听见铃声的时候，我这把老骨头，哭得像个刚出壳的雏鸟。']);
  await c.say('kin1', '外婆家的雪是甜的吗？');
  await c.say('kin2', '外婆家有饼干吗？');
  await c.say('tangshuang', '有！全都有！饼干、初雪糕、热汤——三十年的份，管够！');
  c.look('douya', 'me');
  await c.say('douya', ['（豆芽悄悄拉了拉你的翅膀。）', '{P}……我破案了。', '千羽铃没有被偷，也没有坏掉。它只是在等。等一个说「是我」的人，等一个肯回来的人，还有——等你。']);
  c.look('wuwu', 'me');
  await c.say('wuwu', ['{P}。', '欢迎回家。']);
  await c.me('（铃声一圈一圈地荡开，翻过雾山，落进每一个还在路上的梦里。）');
  await c.fadeOut(1.6);
  c.bars(false);
  await c.credits();
  c.black();
  await c.narr(['后来，每一年的初雪夜，千羽铃都会唱歌。', '再后来，山谷里又搬来了新的邻居。', '他们往铃里，添了新的羽毛。', '—— 完 ——']);
};

SCRIPTS.credits = async (c) => {
  c.black();
  c.bars(false);
  await c.credits();
};
