// 啾啾谷 · guide: the first hour. Learn-by-doing tutorial with the little guide 橡橡, guidance arrow
// (BFS over scene portals), curated "新开放" introductions for days 1–5, welcome-back card, end-of-day
// recap and one-time contextual tips. Talks to other modules only through events + optional chaining.

const TAU = Math.PI * 2;
const COACH = '橡橡';
const COACH_LOOK = { body: '#a8dcc8', belly: '#f6fff9', tuft: '#5f9e3c', cheek: '#ffb2a2', hat: 'guide_acorn_cap', outfit: null, accessory: 'guide_satchel' };
const AWAY_MS = 15 * 60 * 1000;          // welcome-back card after this much real time away
const IDLE_ARROW = 120;                  // 'light' mode: quest arrow after this many seconds without progress
const ANN_GAP = 28;                      // seconds between two "新开放" cards
// growth minutes of the farm's crops (fallback: parsed from the seed description)
const GROW = { carrot: 180, cabbage: 240, potato: 300, pea: 330, strawberry: 360, tomato: 420, eggplant: 480, chili: 540,
  corn: 600, sunflower: 720, blueberry: 780, pumpkin: 900, melon: 1100 };

// events gathered for the end-of-day recap: [event, icon, label, unit]
const LOG_EVENTS = [
  ['crop:plant', '🌱', '播种', '次'], ['crop:water', '💧', '浇水', '次'], ['crop:harvest', '🧺', '收获', '份'],
  ['animal:collect', '🥚', '收集产物', '次'], ['fish:catch', '🎣', '钓到鱼', '条'], ['forage:pick', '🍄', '采集', '次'],
  ['bug:catch', '🦋', '捉到虫子', '只'], ['ore:mine', '⛏️', '挖到矿石', '块'], ['cook:done', '🍳', '做菜', '道'],
  ['serve:done', '🍽️', '上菜', '次'], ['shop:buy', '🛍️', '购买', '件'], ['shop:sell', '📦', '出售', '件'],
  ['npc:gift', '🎁', '送礼', '次'], ['quest:complete', '📜', '完成任务', '个'], ['minigame:finish', '🕹️', '小游戏', '局'],
  ['furniture:place', '🛋️', '摆放家具', '件'], ['look:change', '🎀', '换造型', '次'], ['pet:feed', '🦴', '喂伙伴', '次'],
  ['pet:play', '🐾', '陪伙伴玩', '次'], ['task:complete', '✅', '每日委托', '件'], ['achievement:unlock', '🏆', '新成就', '个'],
];
const N_EVENTS = new Set(['crop:harvest', 'shop:buy', 'shop:sell']);   // these carry a count in data.n

// where a quest goal usually happens: scene + entity id pattern inside it
const GOAL_PLACES = {
  'fish:catch': { scene: 'beach', re: /^beach_spot_/, label: '钓点' },
  'forage:pick': { scene: 'forest', re: /^forest_f/, label: '采集点' },
  'bug:catch': { scene: 'forest', re: /^forest_b/, label: '小虫子' },
  'ore:mine': { scene: 'forest', re: /^forest_r/, label: '矿石' },
  'cook:done': { scene: 'restaurant', re: /^rest_stove/, label: '灶台' },
  'serve:done': { scene: 'restaurant', re: /^rest_bell/, label: '营业铃' },
  'minigame:finish': { scene: 'arcade', re: /^arcade_m_/, label: '游戏机' },
  'look:change': { scene: 'boutique', re: /^bq_mirror/, label: '换装镜' },
  'furniture:place': { scene: 'home', re: null, label: '我的小窝' },
  'animal:collect': { scene: 'farm', re: /^farm_pensign$/, label: '饲养棚' },
  'shop:buy': { scene: 'shop', re: /^shop_keeper_/, label: '杂货铺' },
  'shop:sell': { scene: 'shop', re: /^shop_sellbox$/, label: '收购箱' },
};

// "新开放" schedule for days 1–5. Introduced (never locked) once each.
// day/level: either unlocks it; after:'tutorial' waits for the tutorial; scene/entity/hud: where the pointer goes;
// seen: events that show the player already found it (marked silently).
const FEATS = [
  { id: 'quests', icon: '📜', title: '任务日志', day: 1, after: 'tutorial', delay: 12, hud: '任务', need: (g) => !!g.quests,
    how: '居民们托付的事都记在 📜 任务簿里。左上角的「任务指引」告诉你下一步，跟着金色箭头走就不会迷路。' },
  { id: 'daily', icon: '🎁', title: '每日手册', day: 1, after: 'tutorial', delay: 150, hud: '手册',
    how: '手册里每天都有几件小委托和签到礼物，连续签到 7 天还有大礼。' },
  { id: 'sleep', icon: '🛏️', title: '回小窝睡觉', day: 1, minute: 1020, scene: 'home',
    how: '天黑后回小窝，在床上睡一觉就到第二天早上了，作物也会在夜里悄悄长大。' },
  { id: 'beach', icon: '🎣', title: '浪花滩钓鱼', day: 2, level: 2, scene: 'beach', seen: ['fish:catch'],
    how: '带一根钓竿去小镇东边的浪花滩，在钓点抛竿，浮漂一沉就赶紧收线。' },
  { id: 'mail', icon: '✉️', title: '信箱', day: 2, hud: '信箱',
    how: '邻居们会给你写信，有的信里还夹着小礼物，有空就打开看看。' },
  { id: 'calendar', icon: '📅', title: '日历与节日', day: 2, hud: '日历',
    how: '日历上标着山谷的节日。节日那天大家都会准备小礼物。' },
  { id: 'forest', icon: '🌲', title: '絮语林', day: 3, level: 3, scene: 'forest', seen: ['forage:pick', 'bug:catch', 'ore:mine'],
    how: '小镇西边的森林里能采蘑菇野果、捉小虫、敲矿石。捕虫网和小镐子在杂货铺有卖。' },
  { id: 'restaurant', icon: '🍳', title: '鸟巢食堂', day: 3, level: 3, scene: 'restaurant', seen: ['cook:done', 'serve:done'],
    how: '用收成和鱼在灶台做菜，按响营业铃开张，把菜端给客人就能赚松果。' },
  { id: 'animals', icon: '🐤', title: '饲养棚', day: 3, scene: 'farm', entity: 'farm_pensign', seen: ['animal:collect'],
    how: '农场的饲养棚可以养咕噜鸡和云朵羊，喂过饲料，过一阵就能收鸡蛋和云朵毛。' },
  { id: 'boutique', icon: '👗', title: '羽衣坊', day: 4, level: 4, scene: 'boutique', seen: ['look:change'],
    how: '买新衣服、照镜子换装，还能在染色台给自己换一身羽毛颜色。' },
  { id: 'decor', icon: '🛋️', title: '布置小屋', day: 4, hud: '小屋', scene: 'home', seen: ['furniture:place'],
    how: '在杂货铺的家具柜台挑好家具，回到小窝点 🛋️ 小屋 就能摆放和挪动。' },
  { id: 'pet', icon: '🐾', title: '小伙伴', day: 4, hud: '伙伴', need: (g) => !!g.pet, seen: ['pet:feed', 'pet:play'],
    how: '在 🐾 伙伴 里照顾你的小伙伴：喂喂它、摸摸它、陪它玩，它会越来越黏你。' },
  { id: 'jobs', icon: '🎖️', title: '职业公会', day: 4, level: 4, hud: '职业',
    how: '去职业公会选一份职业或打点零工，种地、钓鱼、做菜都会让对应的技能越练越熟。' },
  { id: 'arcade', icon: '🕹️', title: '叽叽游乐城', day: 5, level: 5, scene: 'arcade', seen: ['minigame:finish'],
    how: '几台小游戏机随便玩，赢来的奖券可以去兑奖台换奖品。' },
  { id: 'board', icon: '📌', title: '委托告示板', day: 5, scene: 'hall', entity: 'hall_board',
    how: '议事厅的告示板上每天都有新委托，做完能拿到额外的奖励。' },
  { id: 'community', icon: '👥', title: '邻里与社区', day: 5, hud: '社区',
    how: '邻里巷住着许多邻居，可以串门聊天、帮忙浇花，慢慢交到好朋友。' },
  { id: 'photo', icon: '📷', title: '表情与拍照', day: 5, hud: '拍照',
    how: '用 😊 表情和邻居打招呼，用 📷 把山谷里喜欢的瞬间拍下来。' },
];

// first visit of a scene: a warm, brief hint
const SCENE_TIPS = {
  town: '这里是小镇广场！北边一排是商店和议事厅，南边路口去农场，西边是森林，东边是海滩。迷路了就看看右上角的地名。',
  farm: '这是你的农场！田地、饲养棚和小池塘都归你打理。左上角的小屋门口可以直接回家。',
  shop: '杂货铺有好几个柜台：杂货、种子、家具、宠物用品。角落的收购箱什么都收，今日特价每天都不一样哦。',
  hall: '议事厅是镇长办公的地方。告示板上的委托做完有奖励，书架上的书也可以随手翻翻。',
  forest: '絮语林里藏着蘑菇、野莓和小虫子。脚步放轻一点，带上捕虫网和小镐子收获会更多。',
  beach: '浪花滩到啦！岸边有钓点，沙滩上能挖到小东西，潮池里也藏着惊喜。',
  restaurant: '鸟巢食堂的灶台可以做菜，按响营业铃就开张了。客人点什么，就端什么上桌。',
  arcade: '叽叽游乐城有好几台游戏机，玩一局就能拿奖券，攒够了去兑奖台换奖品。',
  boutique: '羽衣坊里能挑新衣服、照镜子换装，染色台还能换一身羽毛颜色。',
  home: '欢迎回家！点右下角的 🛋️ 小屋 可以摆放家具，困了就到床上睡一觉。',
  lane: '邻里巷住着好多邻居，敲敲门聊聊天，顺手帮他们浇浇花吧。',
};
// first time a tool shows up in the backpack
const TOOL_TIPS = [
  [/^tool_can$/, '洒水壶到手！在农场打开背包点「使用」，一口气就能浇完整片田。'],
  [/^rod_/, '有了钓竿就能去浪花滩钓鱼啦。站到钓点抛竿，浮漂一沉马上收线！'],
  [/^bait_/, '鱼饵会在抛竿时自动用上，鱼儿咬钩会快很多。'],
  [/^tool_net$/, '捕虫网：靠近小虫子按互动键，圈圈对准的那一刻出手！'],
  [/^tool_pickaxe$/, '小镐子：去絮语林敲敲岩石，能挖出亮晶晶的矿石。'],
];

const CSS = `
.gd-coach{position:absolute;left:max(10px,env(safe-area-inset-left));bottom:max(10px,env(safe-area-inset-bottom));z-index:55;display:flex;
align-items:flex-end;max-width:min(400px,calc(100vw - 20px));pointer-events:none;transition:opacity .25s,transform .25s,visibility .25s;font-family:var(--cv-font,system-ui,sans-serif)}
.gd-coach.gd-off{opacity:0;transform:translateY(16px);visibility:hidden}
.gd-face{position:relative;z-index:2;flex:none;width:66px;height:66px;margin-right:-12px;border-radius:50%;pointer-events:auto;cursor:pointer;
background:radial-gradient(circle at 38% 32%,#fffef6,#eaf7de 62%,#cfe7bd);border:3px solid var(--cv-line2,#dcb676);
box-shadow:0 4px 0 rgba(170,130,70,.35),0 8px 16px rgba(90,60,30,.18)}
.gd-face canvas{width:60px;height:60px;display:block;border-radius:50%}
.gd-face.gd-bounce{animation:gd-bounce .5s cubic-bezier(.3,1.6,.5,1)}
.gd-bubble{position:relative;pointer-events:auto;min-width:230px;max-width:320px;padding:10px 13px 9px 20px;background:var(--cv-paper,#fffdf6);
border:3px solid var(--cv-line2,#dcb676);border-radius:20px 20px 20px 8px;color:var(--cv-ink,#5a4230);
box-shadow:0 10px 26px rgba(110,70,30,.22),0 3px 0 rgba(150,105,50,.18)}
.gd-bubble::before{content:"";position:absolute;inset:4px;border:2px dashed rgba(220,182,118,.45);border-radius:16px 16px 16px 5px;pointer-events:none}
.gd-bubble.gd-pop{animation:gd-pop .32s cubic-bezier(.3,1.5,.5,1)}
.gd-head{display:flex;align-items:center;gap:6px;margin-bottom:3px}
.gd-name{background:linear-gradient(#c3e8ad,#8cc96e);color:#fff;font-weight:800;font-size:12px;line-height:1.5;padding:0 9px;border-radius:99px;
border:2px solid #6fae55;text-shadow:0 1px 0 rgba(60,110,40,.45)}
.gd-step{font-size:11.5px;font-weight:700;color:var(--cv-ink2,#9b7f66)}
.gd-min{margin-left:auto;width:24px;height:24px;border-radius:50%;border:2px solid var(--cv-line,#f0dcb2);background:#fffaf0;color:var(--cv-ink2,#9b7f66);
font:800 13px/1 var(--cv-font,sans-serif);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}
.gd-title{font-weight:800;font-size:15.5px;line-height:1.35}
.gd-text{font-size:13.5px;line-height:1.6;margin-top:1px}
.gd-extra{margin-top:5px;font-size:12.5px;font-weight:700;color:#9a6a2a;background:#fff3d9;border-radius:10px;padding:3px 8px;display:none}
.gd-extra.on{display:block}
.gd-dots{display:flex;gap:4px;margin-top:8px}
.gd-dots i{flex:1;max-width:22px;height:5px;border-radius:3px;background:#efdfbf}
.gd-dots i.on{background:#8cc96e}.gd-dots i.cur{background:#f3a45a;animation:gd-blink 1.2s ease-in-out infinite}
.gd-foot{display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px;min-height:22px}
.gd-reward{color:#b0702a;font-weight:800}
.gd-link{margin-left:auto;border:none;background:none;color:var(--cv-ink2,#9b7f66);font:600 12px/1.2 var(--cv-font,sans-serif);text-decoration:underline;
cursor:pointer;padding:3px 2px}
.gd-ok{margin-left:auto}
.gd-coach.gd-mini .gd-bubble{display:none}
.gd-coach.gd-mini .gd-face{margin-right:0}
.gd-coach.gd-mini .gd-face::after{content:"!";position:absolute;right:-4px;top:-4px;width:20px;height:20px;border-radius:50%;background:var(--cv-red,#e8695a);
color:#fff;font:900 13px/20px var(--cv-font,sans-serif);text-align:center;border:2px solid #fff}
.gd-coach.gd-cheer .gd-title{color:#4f9a37}
.gd-ul{position:absolute;right:max(10px,env(safe-area-inset-right));top:calc(env(safe-area-inset-top,0px) + 104px);z-index:56;width:min(330px,calc(100vw - 20px));
pointer-events:auto;background:var(--cv-cream,#fff6e4);border:3px solid #e3a95a;border-radius:20px;padding:20px 14px 12px;color:var(--cv-ink,#5a4230);
box-shadow:0 12px 28px rgba(110,70,30,.25),0 3px 0 rgba(190,120,50,.25);animation:gd-slide .4s cubic-bezier(.3,1.3,.5,1);font-family:var(--cv-font,system-ui,sans-serif)}
.gd-ul.gd-out{animation:gd-slideout .3s ease-in forwards}
.gd-ul::before{content:"";position:absolute;inset:5px;border:2px dashed rgba(227,169,90,.45);border-radius:15px;pointer-events:none}
.gd-ul-rib{position:absolute;left:14px;top:-14px;background:linear-gradient(#ffcf7e,#f3a45a);color:#fff;font-weight:900;font-size:13px;letter-spacing:1px;
padding:2px 14px;border-radius:99px;border:2px solid #d9823a;text-shadow:0 1px 0 rgba(150,80,20,.45);box-shadow:0 3px 0 rgba(190,110,40,.3)}
.gd-ul-day{position:absolute;right:14px;top:-11px;background:#fffaf0;color:#9b7f66;font-size:11px;font-weight:800;padding:1px 9px;border-radius:99px;border:2px solid #f0dcb2}
.gd-ul-main{display:flex;gap:11px;align-items:flex-start}
.gd-ul-ic{flex:none;width:50px;height:50px;border-radius:15px;background:radial-gradient(circle at 35% 30%,#fff,#fde3b6);border:2px solid #f0dcb2;
display:flex;align-items:center;justify-content:center;font-size:28px;line-height:1}
.gd-ul-t{font-weight:900;font-size:16px;line-height:1.3}
.gd-ul-how{font-size:13.2px;line-height:1.55;margin-top:2px}
.gd-ul-btns{display:flex;gap:8px;justify-content:flex-end;margin-top:10px}
.gd-ring{position:absolute;z-index:860;pointer-events:none;border-radius:22px;box-shadow:0 0 0 3px #ffd25a,0 0 0 8px rgba(255,210,90,.38),0 0 18px 6px rgba(255,190,60,.45);
animation:gd-pulse 1.1s ease-in-out infinite}
.gd-ring-tip{position:absolute;z-index:861;pointer-events:none;transform:translate(-50%,-100%);background:#fffaf0;border:2px solid #e3a95a;border-radius:99px;
padding:2px 10px;font:800 12.5px/1.4 var(--cv-font,sans-serif);color:#8a5a2b;white-space:nowrap;box-shadow:0 3px 8px rgba(90,60,30,.2);animation:gd-tip 1s ease-in-out infinite}
.gd-sec{margin:2px 0 12px}
.gd-sec-t{font-weight:800;font-size:14px;margin:0 0 6px 2px}
.gd-hero{display:flex;gap:12px;align-items:center;margin-bottom:10px}
.gd-hero canvas{flex:none;width:72px;height:72px;border-radius:50%;background:radial-gradient(circle at 38% 32%,#fffef6,#eaf7de 62%,#cfe7bd);border:3px solid #dcb676}
.gd-hero-t{font-weight:900;font-size:17px}
.gd-lines{display:flex;flex-direction:column;gap:6px}
.gd-line{display:flex;gap:9px;align-items:center;background:#fffaf0;border:2px solid var(--cv-line,#f0dcb2);border-radius:14px;padding:7px 10px;font-size:13.5px;line-height:1.45}
.gd-line b.ic{flex:none;font-size:20px;width:26px;text-align:center;font-weight:400}
.gd-line .gd-go{margin-left:auto;flex:none}
.gd-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.gd-num{background:#fffaf0;border:2px solid var(--cv-line,#f0dcb2);border-radius:16px;padding:8px 6px;text-align:center}
.gd-num b{display:block;font-size:20px;font-weight:900;line-height:1.2;font-variant-numeric:tabular-nums}
.gd-num span{font-size:11.5px;color:var(--cv-ink2,#9b7f66);font-weight:700}
.gd-num.plus b{color:#4f9a37}.gd-num.minus b{color:#d2573f}
.gd-chips{display:flex;flex-wrap:wrap;gap:6px}
.gd-chip{display:inline-flex;align-items:center;gap:4px;background:#fff3dc;border:2px solid #f3ddb0;border-radius:99px;padding:2px 10px 2px 7px;font-size:12.5px;font-weight:700}
.gd-items{display:flex;flex-wrap:wrap;gap:6px}
.gd-it{position:relative;width:46px;height:46px;border-radius:13px;background:#fffaf0;border:2px solid var(--cv-line,#f0dcb2);display:flex;align-items:center;
justify-content:center;font-size:24px}
.gd-it i{position:absolute;right:2px;bottom:0;font-style:normal;font-size:10.5px;font-weight:900;color:#b0702a}
.gd-hint{background:linear-gradient(#fff7e2,#ffefcc);border:2px dashed #e3b46a;border-radius:14px;padding:8px 11px;font-size:13.5px;line-height:1.55}
.gd-hint p{margin:2px 0}
.gd-modes{display:flex;gap:6px;flex-wrap:wrap}
.gd-feat{display:flex;gap:10px;align-items:center;padding:7px 9px;border-radius:14px;background:#fffaf0;border:2px solid var(--cv-line,#f0dcb2);margin-bottom:6px}
.gd-feat .ic{flex:none;font-size:22px;width:30px;text-align:center}
.gd-feat .tx{flex:1;min-width:0;font-size:12.8px;line-height:1.45}
.gd-feat .tx b{font-size:14px}
.gd-feat.locked{opacity:.62;background:#f8f0e0;border-style:dashed}
.gd-feat.locked .tx span{filter:blur(2.5px);user-select:none}
.gd-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
@keyframes gd-pop{from{transform:scale(.92);opacity:.4}to{transform:none;opacity:1}}
@keyframes gd-bounce{0%{transform:scale(1)}35%{transform:scale(1.14) rotate(-4deg)}100%{transform:none}}
@keyframes gd-blink{0%,100%{opacity:1}50%{opacity:.45}}
@keyframes gd-slide{from{transform:translateX(30px);opacity:0}to{transform:none;opacity:1}}
@keyframes gd-slideout{to{transform:translateX(30px);opacity:0}}
@keyframes gd-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
@keyframes gd-tip{0%,100%{margin-top:0}50%{margin-top:-4px}}
@media (max-width:520px){.gd-bubble{min-width:0;max-width:calc(100vw - 86px)}.gd-text{font-size:13px}.gd-face{width:56px;height:56px}.gd-face canvas{width:50px;height:50px}}
@media (prefers-reduced-motion:reduce){.gd-coach *,.gd-ul,.gd-ring,.gd-ring-tip{animation:none!important}}
`;

export default function install(game) {
  let G = null;
  const D = () => G || (G = game.mod('guide', {
    v: 1, started: false, step: 0, done: false, skipped: false, rewarded: {}, tutEnd: 0,
    arrow: 'light', scenes: {}, tools: {}, feats: {}, lastAnn: -999, playSec: 0,
    firstSeen: 0, lastSeen: 0, log: null, mini: false,
  }));
  const st = () => game.state;
  const day = () => st()?.time?.day || 1;
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (_) { /* ignore */ } };
  const toast = (t, icon) => { try { game.ui?.toast?.(t, icon ? { icon } : undefined); } catch (_) { /* ignore */ } };
  const blocking = () => { try { return !!game.ui?.isBlocking?.(); } catch (_) { return false; } };
  const isTouch = () => { try { return !!window.matchMedia?.('(pointer:coarse)').matches; } catch (_) { return false; } };
  const itemDef = (id) => { try { return game.items?.get?.(id) || null; } catch (_) { return null; } };
  const sceneName = (id) => game.scenes?.[id]?.name || id;
  const fmtMin = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} 小时${r ? ' ' + r + ' 分钟' : ''}` : `${r} 分钟`; };
  const fmtSec = (s) => { s = Math.max(1, Math.round(s)); return s >= 60 ? `${Math.floor(s / 60)} 分 ${s % 60} 秒` : `${s} 秒`; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (label, cls, fn) => { const b = el('button', 'cv-btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
  const getEnt = (id) => (game.getEntity ? game.getEntity(id) : null) || null;
  const entsIn = (sid) => { try { return game.entitiesIn?.(sid) || []; } catch (_) { return []; } };

  let ready = false;
  let booting = true;                    // until our init ran
  const prevSeen = (() => { try { return D().lastSeen || 0; } catch (_) { return 0; } })();
  let bootRecap = null;                  // a day ended while we were away (offline catch-up)

  // ====================================================================== day log (end-of-day recap)
  function freshLog(d) { return { day: d, cin: 0, cout: 0, xp: 0, items: {}, ev: {}, npcs: {} }; }
  function log() {
    const g = D();
    if (!g.log || typeof g.log !== 'object' || !g.log.ev) g.log = freshLog(day());
    return g.log;
  }
  function logHasContent(L) {
    if (!L) return false;
    return L.cin > 0 || L.cout > 0 || L.xp > 0 || Object.keys(L.ev || {}).length > 0 || Object.keys(L.items || {}).length > 0;
  }
  game.on?.('coins:change', (d) => { const L = log(); const v = Number(d?.delta) || 0; if (v > 0) L.cin += v; else if (v < 0) L.cout -= v; });
  game.on?.('xp:gain', (d) => { const v = Number(d?.gained) || 0; if (v > 0) log().xp += v; });
  game.on?.('item:add', (d) => {
    if (!d?.id) return;
    const L = log(); L.items[d.id] = (L.items[d.id] || 0) + (Math.floor(d.n) || 1);
    toolTip(d.id);
  });
  for (const [evt] of LOG_EVENTS) {
    game.on?.(evt, (d) => {
      const L = log();
      const n = N_EVENTS.has(evt) && Number(d?.n) > 0 ? Math.floor(d.n) : 1;
      L.ev[evt] = (L.ev[evt] || 0) + n;
      markSeen(evt);
    });
  }
  game.on?.('npc:talk', (d) => { const L = log(); L.ev['npc:talk'] = (L.ev['npc:talk'] || 0) + 1; if (d?.npcId) L.npcs[d.npcId] = 1; });
  game.on?.('pet:adopt', () => markSeen('pet:feed'));
  game.on?.('day:new', (d) => {
    const L = log();
    const ended = L;
    D().log = freshLog(d?.day || day());
    if (!logHasContent(ended)) return;
    if (booting) { bootRecap = ended; return; }
    queueModal({ kind: 'recap', log: ended });
  });

  // ====================================================================== farm reading (defensive)
  function growOf(k) {
    if (GROW[k]) return GROW[k];
    const m = String(itemDef('seed_' + k)?.desc || '').match(/约\s*([\d.]+)\s*(小时|分钟)/);
    return m ? parseFloat(m[1]) * (m[2] === '小时' ? 60 : 1) : null;
  }
  function farmPlots() {
    const f = st()?.mods?.farm;
    if (!f || !Array.isArray(f.plots)) return null;
    const owned = Number.isFinite(f.owned) ? f.owned : 12;
    return f.plots.slice(0, owned).map((p, i) => ({ p: p || {}, i }));
  }
  function farmStatus() {
    const plots = farmPlots();
    if (!plots) return null;
    const r = { ripe: 0, thirsty: 0, wilted: 0, growing: 0, empty: 0, soonest: Infinity, soonestIdx: -1 };
    for (const { p, i } of plots) {
      if (!p.crop) { r.empty++; continue; }
      const g = growOf(p.crop);
      if (g == null) continue;
      if ((p.prog || 0) >= g - 0.01) { r.ripe++; continue; }
      if ((p.dry || 0) >= 4) { r.wilted++; continue; }
      r.growing++;
      if (!p.water) r.thirsty++;
      const left = (g - (p.prog || 0)) / ((p.water ? 1.5 : 0.6) * (p.fert ? 1.3 : 1));
      if (left < r.soonest) { r.soonest = left; r.soonestIdx = i; }
    }
    return r;
  }
  function plotWhere(test) {     // nearest owned plot satisfying test -> entity target
    const plots = farmPlots();
    if (!plots) return null;
    let best = null, bd = Infinity;
    const pl = game.player, here = game.scene?.id === 'farm';
    for (const { p, i } of plots) {
      if (!test(p)) continue;
      const e = getEnt('farm_plot_' + i);
      if (!e) continue;
      const dd = here ? (e.x - pl.x) ** 2 + (e.y - pl.y) ** 2 : i;
      if (dd < bd) { bd = dd; best = e; }
    }
    return best;
  }
  const ripeTest = (p) => p.crop && growOf(p.crop) != null && (p.prog || 0) >= growOf(p.crop) - 0.01;
  const thirstyTest = (p) => p.crop && !p.water && !ripeTest(p);
  const emptyTest = (p) => !p.crop;
  function hasSeeds() {
    const inv = st()?.inventory || {};
    for (const id in inv) if (inv[id] > 0 && (id.startsWith('seed_') || itemDef(id)?.cat === 'seed')) return true;
    return false;
  }

  // ====================================================================== entity helpers
  function nearestIn(sid, test) {       // nearest to the player when in that scene, else the first match
    const pl = game.player;
    const here = game.scene?.id === sid;
    let best = null, bd = Infinity;
    for (const e of entsIn(sid)) {
      if (e._removed || e.hidden || !test(e)) continue;
      if (!here) return e;
      const dd = (e.x - pl.x) ** 2 + (e.y - pl.y) ** 2;
      if (dd < bd) { bd = dd; best = e; }
    }
    return best;
  }
  const isResident = (e) => typeof e.interact === 'function' && /^npc_/.test(e.id);
  function residentTarget() {
    const cur = game.scene?.id;
    const e = (cur && nearestIn(cur, isResident)) || nearestIn('town', isResident);
    if (!e) return null;
    return { scene: e.scene, entityId: e.id, label: e.npc?.name || '居民' };
  }
  function npcTarget(npcId) {
    const e = getEnt('npc_' + npcId);
    return e ? { scene: e.scene, entityId: e.id, label: e.npc?.name || npcId } : null;
  }

  // ====================================================================== route finding (BFS over portals)
  function routeTo(target) {
    const from = game.scene?.id;
    if (!from || from === target || !game.scenes?.[target]) return null;
    const prev = { [from]: null };
    const q = [from];
    while (q.length) {
      const s = q.shift();
      const ps = game.scenes[s]?.portals || [];
      for (const p of ps) {
        if (!p || !p.to || !game.scenes[p.to] || p.to in prev) continue;
        prev[p.to] = { s, p };
        if (p.to === target) {
          let cur = p.to;
          while (prev[cur].s !== from) cur = prev[cur].s;
          return prev[cur].p;
        }
        q.push(p.to);
      }
    }
    return null;
  }

  // ====================================================================== tutorial
  const STEPS = [
    { id: 'move', title: '先走两步', reward: { coins: 10, xp: 5 },
      text: () => (isTouch() ? '点一下地面，小啾就会走过去。走到那个闪闪发光的圈圈里试试！'
        : '用 WASD 或方向键走一走，走到地上那个闪闪发光的圈圈里去吧！') },
    { id: 'talk', title: '和邻居打个招呼', reward: { coins: 15, xp: 5 }, events: ['npc:talk'],
      text: () => {
        const t = residentTarget();
        const who = t ? `离你最近的是${t.label}，` : '';
        return isTouch() ? `${who}走近居民，点一下他就能聊天。啾啾谷的大家都很热情！` : `${who}走到居民身边按 E 就能聊天。啾啾谷的大家都很热情！`;
      } },
    { id: 'farm', title: '去你的农场', reward: { coins: 10, xp: 5 },
      text: () => '你的农场就在小镇南边。跟着金色箭头走，踩进路口就到啦。' },
    { id: 'plant', title: '种下第一颗种子', reward: { coins: 15, xp: 5 }, events: ['crop:plant'],
      text: () => (hasSeeds()
        ? (isTouch() ? '农场送了你一包种子！点田里的空地翻土，再挑一种种子种下去。' : '农场送了你一包种子！站到田里的空地上按 E，翻好土后挑一种种子种下去。')
        : '背包里没有种子了，先去杂货铺的种子柜台买一包吧。') },
    { id: 'water', title: '浇浇水', reward: { coins: 10, xp: 5 }, events: ['crop:water'],
      text: () => '种子口渴啦！对着它再按一次互动就能浇水，湿润的土地会让它长得更快。' +
        (game.inv?.has?.('tool_can') ? '背包里的洒水壶还能一次浇完整片田。' : '') },
    { id: 'harvest', title: '收获，或者去逛逛', reward: { coins: 20, xp: 8 }, events: ['crop:harvest', 'shop:buy'],
      text: () => '浇过水的胡萝卜大约两分钟就能长好，闪闪发亮时就能收获。等不及的话，也可以去小镇北边的杂货铺买点东西。' },
    { id: 'bag', title: '打开背包', reward: { coins: 10, xp: 5 },
      text: () => (isTouch() ? '收成和买来的东西都在背包里。点右下角的 🎒 看看吧！' : '收成和买来的东西都在背包里。点右下角的 🎒 看看吧（也可以按 B）！') },
    { id: 'sell', title: '卖掉一点东西', reward: { coins: 30, xp: 10 }, events: ['shop:sell'],
      text: () => '杂货铺角落的收购箱什么都收。卖掉一样东西，换点松果 🌰 吧！' },
  ];
  const FINISH_REWARD = { coins: 50, xp: 20, items: { snack_cookie: 2 } };

  const tut = { calm: 0, entered: -1, moved: 0, lastX: 0, lastY: 0, spot: null, cheer: null, autoT: 0 };
  const tutLive = () => { const g = D(); return g.started && !g.done && !g.skipped; };
  const tutFinished = () => { const g = D(); return g.done || g.skipped; };
  const curStep = () => (tutLive() ? STEPS[D().step] || null : null);

  function giveReward(r) {
    if (!r) return '';
    const parts = [];
    if (r.coins) { game.coins?.add?.(r.coins); parts.push(`🌰${r.coins}`); }
    if (r.xp) { game.addXp?.(r.xp); parts.push(`⭐${r.xp}`); }
    for (const id in (r.items || {})) {
      const d = itemDef(id);
      if (!d) continue;
      game.inv?.add?.(id, r.items[id]);
      parts.push(`${d.icon || '🎁'}${d.name}×${r.items[id]}`);
    }
    return parts.join(' ');
  }

  function completeStep(id) {
    const g = D();
    const s = STEPS[g.step];
    if (!tutLive() || !s || s.id !== id) return;
    let got = '';
    if (!g.rewarded[id]) { g.rewarded[id] = 1; got = giveReward(s.reward); }
    g.step++;
    tut.entered = -1;
    sfx('success');
    lastProgress = g.playSec;
    const praise = ['做得好！', '真棒！', '太厉害啦！', '就是这样！', '好样的！'][g.step % 5];
    tut.cheer = { until: game.time + 1.9, title: `✓ ${praise}`, text: got ? `奖励 ${got}` : '这一步完成啦。' };
    if (g.step >= STEPS.length) finishTutorial();
    try { game.save?.(); } catch (_) { /* ignore */ }
  }

  function finishTutorial() {
    const g = D();
    g.done = true;
    g.tutEnd = g.playSec;
    let got = '';
    if (!g.rewarded.__finish) { g.rewarded.__finish = 1; got = giveReward(FINISH_REWARD); }
    const metMayor = game.quests?.isDone?.('hall_m01');
    const next = metMayor ? '接下来就跟着 📜 任务日志，去帮帮大家吧！' : '接下来去议事厅找蓬蓬镇长报到吧，他给你准备了一本「山谷护照」。';
    // the last step's cheer plays first, then this card
    showTip({ tag: '新手引导 · 毕业', title: '🎉 你已经是合格的新居民啦！', text: `所有基本功都学会了。${got ? '这是毕业礼物：' + got + '。' : ''}${next}`, ok: '出发！', ttl: 16, first: true });
    setTimeout(() => sfx('levelup'), 1900);
  }

  function skipTutorial() {
    const g = D();
    g.skipped = true;
    g.started = true;
    g.tutEnd = g.playSec;
    tut.cheer = null;
    renderCoach(true);
    toast('新手引导已跳过，随时可以在 🧭 指引 里重新开始', '🧭');
    try { game.save?.(); } catch (_) { /* ignore */ }
  }
  async function askSkip() {
    let ok = true;
    try { if (game.ui?.confirm) ok = await game.ui.confirm('要跳过新手引导吗？\n之后可以在 🧭 指引 里重新开始。', { icon: '🧭', yes: '跳过', no: '继续学' }); } catch (_) { ok = true; }
    if (ok) skipTutorial();
  }
  function restart() {
    const g = D();
    g.started = true; g.done = false; g.skipped = false; g.step = 0; g.mini = false;
    tut.entered = -1; tut.cheer = null; tut.spot = null;
    tipQ.length = 0; tipNow = null;
    renderCoach(true);
    toast('新手引导重新开始啦', '🐤');
    try { game.save?.(); } catch (_) { /* ignore */ }
  }

  function pickMoveSpot() {
    const sc = game.scene, pl = game.player;
    if (!sc) return null;
    const solid = (x, y) => {
      if (x < 24 || y < 24 || x > sc.w * 32 - 24 || y > sc.h * 32 - 24) return true;
      try { if (game.isBlockedAt ? game.isBlockedAt(x, y) : sc.isSolid?.(x, y)) return true; } catch (_) { return true; }
      for (const p of sc.portals || []) if (x > p.x - 30 && x < p.x + p.w + 30 && y > p.y - 30 && y < p.y + p.h + 30) return true;
      return false;
    };
    // keep the spot clear of the HUD and of the coach card (bottom-left; full width on phones)
    const W = game.screen?.w || window.innerWidth || 800, H = game.screen?.h || window.innerHeight || 600;
    const narrow = W < 700;
    const cardTop = H - (narrow ? 360 : 215), cardRight = Math.min(410, W - 10);
    const onScreenOk = (x, y) => {
      if (!game.worldToScreen) return true;
      const q = game.worldToScreen(x, y);
      if (q.x < 30 || q.x > W - 30 || q.y < 150 || q.y > H - 100) return false;
      return !(q.y > cardTop - 30 && q.x < cardRight + 20);
    };
    const dirs = [[1, 0.35], [-1, 0.35], [1, -0.5], [-1, -0.5], [0.6, 1], [-0.6, 1], [0, -1], [0, 1]];
    for (const strict of [true, false]) {
      for (const dist of [140, 110, 80]) {
        for (const [dx, dy] of dirs) {
          const l = Math.hypot(dx, dy);
          const tx = pl.x + dx / l * dist, ty = pl.y + dy / l * dist;
          if (strict && !onScreenOk(tx, ty)) continue;
          let ok = true;
          for (let k = 16; k <= dist; k += 14) if (solid(pl.x + dx / l * k, pl.y + dy / l * k)) { ok = false; break; }
          if (ok && !solid(tx, ty)) return { scene: sc.id, x: tx, y: ty };
        }
      }
    }
    return null;
  }

  function enterStep() {
    const s = curStep();
    if (!s) return;
    tut.entered = D().step;
    tut.moved = 0; tut.autoT = 0;
    tut.lastX = game.player.x; tut.lastY = game.player.y;
    if (s.id === 'move') tut.spot = pickMoveSpot();
    renderCoach(true);
  }

  function pollStep(dt) {
    const s = curStep();
    if (!s || tut.entered !== D().step) return;
    const pl = game.player, sid = game.scene?.id;
    if (s.id === 'move') {
      const d = Math.hypot(pl.x - tut.lastX, pl.y - tut.lastY);
      if (d < 40) tut.moved += d;
      tut.lastX = pl.x; tut.lastY = pl.y;
      const sp = tut.spot;
      const reached = sp && sp.scene === sid && Math.hypot(pl.x - sp.x, pl.y - sp.y) < 24;
      if (reached || tut.moved > (sp ? 420 : 200)) completeStep('move');
    } else if (s.id === 'farm') {
      if (sid === 'farm') completeStep('farm');
    } else if (s.id === 'plant') {
      tut.autoT += dt;
      if (tut.autoT > 1.5 && !plotWhere(emptyTest) && farmPlots()) { autoNote = '田地已经种满啦，这一步就算你过关！'; completeStep('plant'); }
    } else if (s.id === 'water') {
      tut.autoT += dt;
      const fs = farmStatus();
      if (tut.autoT > 1.2 && fs && fs.thirsty === 0) {
        const rain = game.clock?.weather?.() === 'rain';
        autoNote = rain ? '下雨天，雨水已经替你浇好啦！' : '作物都已经喝饱水啦！';
        completeStep('water');
      }
    }
  }
  function bagOpen() {
    try { if (game.ui?.isOpen?.('backpack') || game.ui?.panel?.('backpack')) return true; } catch (_) { /* ignore */ }
    const t = uiRoot()?.querySelector?.('.cv-layer .cv-panel-title');
    return !!(t && /背包/.test(t.textContent || ''));
  }
  let autoNote = '';

  function stepTarget(s) {
    if (!s) return null;
    switch (s.id) {
      case 'move': return tut.spot ? { scene: tut.spot.scene, pt: { x: tut.spot.x, y: tut.spot.y }, label: '到这里来', kind: 'spot' } : null;
      case 'talk': return residentTarget();
      case 'farm': return { scene: 'farm', label: '农场' };
      case 'plant': {
        if (!hasSeeds()) return shopTarget('shop_keeper_seed', '种子柜台');
        const e = plotWhere(emptyTest);
        return e ? { scene: 'farm', entityId: e.id, label: '空地' } : { scene: 'farm', label: '农场' };
      }
      case 'water': { const e = plotWhere(thirstyTest); return e ? { scene: 'farm', entityId: e.id, label: '浇水' } : null; }
      case 'harvest': {
        const ripe = plotWhere(ripeTest);
        if (ripe) return { scene: 'farm', entityId: ripe.id, label: '可以收获啦' };
        const fs = farmStatus();
        if (game.scene?.id === 'farm' && fs && fs.soonest < 150 && fs.soonestIdx >= 0) {
          const e = getEnt('farm_plot_' + fs.soonestIdx);
          if (e) return { scene: 'farm', entityId: e.id, label: '快熟了' };
        }
        return shopTarget('shop_keeper_general', '杂货铺');
      }
      case 'bag': return { hud: '背包', label: '点这里' };
      case 'sell': return shopTarget('shop_sellbox', '收购箱');
      default: return null;
    }
  }
  function shopTarget(entId, label) {
    if (!game.scenes?.shop) return null;
    return getEnt(entId) ? { scene: 'shop', entityId: entId, label } : { scene: 'shop', label: '杂货铺' };
  }

  // ====================================================================== quest target
  function goalTarget(g) {
    if (!g) return null;
    const ev = g.event;
    if (ev === 'npc:talk' && g.match?.npcId) return npcTarget(g.match.npcId);
    if (ev === 'npc:talk' || ev === 'npc:gift') return residentTarget();
    if (ev === 'crop:plant') { const e = plotWhere(emptyTest); return e ? { scene: 'farm', entityId: e.id, label: '空地' } : { scene: 'farm', label: '农场' }; }
    if (ev === 'crop:water') { const e = plotWhere(thirstyTest); return e ? { scene: 'farm', entityId: e.id, label: '浇水' } : { scene: 'farm', label: '农场' }; }
    if (ev === 'crop:harvest') {
      const e = plotWhere(ripeTest) || plotWhere((p) => !!p.crop) || plotWhere(emptyTest);
      return e ? { scene: 'farm', entityId: e.id, label: '收获' } : { scene: 'farm', label: '农场' };
    }
    const place = GOAL_PLACES[ev];
    if (!place || !game.scenes?.[place.scene]) return null;
    let e = null;
    if (place.re) e = nearestIn(place.scene, (x) => typeof x.interact === 'function' && place.re.test(x.id));
    return e ? { scene: place.scene, entityId: e.id, label: place.label } : { scene: place.scene, label: place.label || sceneName(place.scene) };
  }
  function questTarget() {
    let qs = [];
    try { qs = game.quests?.active?.() || []; } catch (_) { qs = []; }
    for (const q of qs) {
      if (q.ready) { const t = npcTarget(q.giver); if (t) return { ...t, label: `交任务 · ${t.label}` }; continue; }
      const prog = Array.isArray(q.progress) ? q.progress : [];
      const i = prog.findIndex((p) => p.have < p.count);
      const t = goalTarget(q.goals?.[i < 0 ? 0 : i]);
      if (t) return { ...t, sub: q.title };
    }
    return null;
  }
  let lastProgress = 0, progSig = '';
  function questSignature() {
    let qs = [];
    try { qs = game.quests?.active?.() || []; } catch (_) { qs = []; }
    return qs.map((q) => q.id + ':' + (q.progress || []).map((p) => p.have).join(',') + (q.ready ? 'r' : '')).join('|');
  }

  // ====================================================================== current guidance target
  let pointer = null;     // explicit "带我去" target {scene, entityId?, label, hud?, until?}
  let target = null;      // {source, ...}
  let resolved = null;    // in-scene drawable {kind:'entity'|'portal'|'spot', x, y, w, h, label, sub, ent}
  function arrowAllowed(src) {
    const mode = D().arrow;
    if (mode === 'off') return false;
    if (src === 'tutorial' || src === 'pointer') return true;
    return mode === 'full' || D().playSec - lastProgress >= IDLE_ARROW;
  }
  function pickTarget() {
    if (pointer) {
      if (pointer.hud) {
        if (game.time > pointer.until) pointer = null;
        else return { source: 'pointer', ...pointer };
      } else if (pointer.scene === game.scene?.id) {
        const e = pointer.entityId ? getEnt(pointer.entityId) : null;
        if (!e || Math.hypot(e.x - game.player.x, e.y - game.player.y) < 70) { pointer = null; toast('到啦！', '📍'); }
        else return { source: 'pointer', ...pointer };
      } else return { source: 'pointer', ...pointer };
    }
    const s = curStep();
    if (s && !tut.cheer) { const t = stepTarget(s); return t ? { source: 'tutorial', ...t } : null; }
    if (tutLive()) return null;
    const q = questTarget();
    return q ? { source: 'quest', ...q } : null;
  }
  function resolve() {
    target = pickTarget();
    resolved = null;
    if (!target || target.hud || !game.scene) return;
    if (target.scene === game.scene.id) {
      if (target.entityId) {
        const e = getEnt(target.entityId);
        if (e && !e._removed && e.scene === game.scene.id) resolved = { kind: 'entity', ent: e, x: e.x, y: e.y, label: target.label, sub: target.sub };
      } else if (target.pt) resolved = { kind: target.kind || 'spot', x: target.pt.x, y: target.pt.y, label: target.label, sub: target.sub };
      return;
    }
    const p = routeTo(target.scene);
    if (!p) return;
    const via = p.label || sceneName(p.to);
    resolved = { kind: 'portal', x: p.x + p.w / 2, y: p.y + p.h / 2, w: p.w, h: p.h, px: p.x, py: p.y,
      label: p.to === target.scene ? `去${via}` : `${via}方向`, sub: target.label && target.label !== via ? target.label : (target.sub || '') };
  }
  function point(t) {          // public: show the way to {scene, entityId?, label} or {hud:'label'}
    if (!t) { pointer = null; return; }
    pointer = { ...t, until: game.time + (t.hud ? 12 : 1e9) };
    resolve();
  }

  // ====================================================================== DOM: coach card, unlock card, HUD ring
  let rootEl = null, coachEl = null, faceCv = null, faceBox = null, bubble = null;
  let nameEl, stepEl, titleEl, textEl, extraEl, dotsEl, footEl;
  let coachKey = '';
  let ringEl = null, ringTip = null, ringBtn = null;
  let ulEl = null, ulTimer = 0;

  function uiRoot() {
    return game.ui?.root || document.getElementById('ui-root') || document.body;
  }
  function buildDom() {
    if (coachEl || typeof document === 'undefined') return;
    rootEl = uiRoot();
    coachEl = el('div', 'gd-coach gd-off');
    faceBox = el('div', 'gd-face');
    faceBox.title = `${COACH} · 引路啾`;
    faceCv = el('canvas');
    faceBox.appendChild(faceCv);
    faceBox.addEventListener('click', () => {
      const g = D();
      if (coachEl.classList.contains('gd-mini')) { g.mini = false; renderCoach(true); sfx('pop'); }
      else if (tipNow) { closeTip(); }
      else if (tutLive()) { g.mini = true; renderCoach(true); sfx('click'); }
    });
    bubble = el('div', 'gd-bubble');
    const head = el('div', 'gd-head');
    nameEl = el('span', 'gd-name', COACH);
    stepEl = el('span', 'gd-step', '');
    const minB = el('button', 'gd-min', '–');
    minB.type = 'button'; minB.title = '收起'; minB.setAttribute('aria-label', '收起');
    minB.addEventListener('click', () => { if (tipNow) closeTip(); else { D().mini = true; renderCoach(true); } sfx('click'); });
    head.append(nameEl, stepEl, minB);
    titleEl = el('div', 'gd-title', '');
    textEl = el('div', 'gd-text', '');
    extraEl = el('div', 'gd-extra', '');
    dotsEl = el('div', 'gd-dots');
    footEl = el('div', 'gd-foot');
    bubble.append(head, titleEl, textEl, extraEl, dotsEl, footEl);
    coachEl.append(faceBox, bubble);
    rootEl.appendChild(coachEl);
    sizeFace(faceCv, 60);
  }
  function sizeFace(cv, css) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(css * dpr); cv.height = Math.round(css * dpr);
    cv._dpr = dpr; cv._css = css;
  }

  function drawCoachFigure(c, x, y, scale, opts) {
    const art = game.art;
    if (art?.drawChirp) {
      try { art.drawChirp(c, x, y, COACH_LOOK, { dir: 'down', scale, shadow: false, ...(opts || {}) }); return; } catch (_) { /* fall back */ }
    }
    // fallback: own little round bird with an acorn cap
    const r = 13 * scale, cy = y - r - 2 * scale;
    c.fillStyle = COACH_LOOK.body; c.strokeStyle = '#5f8f7c'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x, cy, r, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = COACH_LOOK.belly; c.beginPath(); c.ellipse(x, cy + r * 0.4, r * 0.62, r * 0.48, 0, 0, TAU); c.fill();
    c.fillStyle = '#3a2a22'; c.beginPath(); c.arc(x - r * 0.35, cy - r * 0.15, 1.8 * scale, 0, TAU); c.arc(x + r * 0.35, cy - r * 0.15, 1.8 * scale, 0, TAU); c.fill();
    c.fillStyle = '#f2a23a'; c.beginPath(); c.moveTo(x - 2.5 * scale, cy + 1); c.lineTo(x + 2.5 * scale, cy + 1); c.lineTo(x, cy + 4.5 * scale); c.fill();
    acornCap(c, x, cy - r * 0.78, scale);
  }
  function acornCap(c, x, y, k) {
    c.save();
    c.translate(x, y); c.scale(k, k);
    c.fillStyle = '#9c6a3a'; c.strokeStyle = '#6e4422'; c.lineWidth = 1.1;
    c.beginPath(); c.ellipse(0, 2.2, 10.5, 4, 0, Math.PI, 0); c.bezierCurveTo(9.5, -4.5, -9.5, -4.5, -10.5, 2.2); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(80,45,20,.45)'; c.lineWidth = 0.7;
    for (let i = -8; i <= 8; i += 4) { c.beginPath(); c.moveTo(i - 2, 1.5); c.lineTo(i + 2, -3); c.stroke(); c.beginPath(); c.moveTo(i + 2, 1.5); c.lineTo(i - 2, -3); c.stroke(); }
    c.fillStyle = '#c8955a'; c.strokeStyle = '#6e4422'; c.lineWidth = 1;
    c.beginPath(); c.ellipse(0, 2.4, 10.8, 2.4, 0, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = '#6e4422'; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -3.4); c.quadraticCurveTo(1.2, -6.5, 3.2, -7.2); c.stroke();
    c.fillStyle = '#7cc46a'; c.strokeStyle = '#4f8f3e'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(2.4, -6.6); c.quadraticCurveTo(6.5, -9.5, 8.5, -6.4); c.quadraticCurveTo(5.5, -4.6, 2.4, -6.6); c.fill(); c.stroke();
    c.restore();
  }
  function registerWear() {
    const art = game.art;
    if (!art?.registerWearable) return;
    try {
      art.registerWearable('guide_acorn_cap', (c, a) => {
        const k = a.scale || 1;
        c.translate(a.x, a.y + 1.5 * k);
        if (a.dir === 'left') c.scale(-1, 1);
        acornCap(c, 0, 0, k);
      });
      art.registerWearable('guide_satchel', (c, a) => {
        if (a.dir === 'up') return;
        const k = a.scale || 1, s = a.dir === 'left' ? -1 : 1;
        const cx = (a.cx ?? a.x) + s * 7 * k, cy = (a.cy ?? (a.y + 16 * k)) + 5 * k;
        c.strokeStyle = '#8a5a34'; c.lineWidth = 1.3 * k;
        c.beginPath(); c.moveTo(cx - s * 12 * k, cy - 11 * k); c.quadraticCurveTo(cx - s * 2 * k, cy - 4 * k, cx, cy - 2 * k); c.stroke();
        c.fillStyle = '#e8b86a'; c.strokeStyle = '#9a6a34'; c.lineWidth = 1 * k;
        c.beginPath(); c.roundRect ? c.roundRect(cx - 4 * k, cy - 2.5 * k, 8 * k, 6.5 * k, 2 * k) : c.rect(cx - 4 * k, cy - 2.5 * k, 8 * k, 6.5 * k);
        c.fill(); c.stroke();
        c.fillStyle = '#f6d9a0'; c.fillRect(cx - 4 * k, cy - 2.5 * k, 8 * k, 2.2 * k);
        c.fillStyle = '#c2453a'; c.beginPath(); c.arc(cx, cy + 0.2 * k, 0.9 * k, 0, TAU); c.fill();
      });
    } catch (_) { /* ignore */ }
  }

  let faceAcc = 0;
  function drawFace(cv) {
    const c = cv.getContext('2d');
    if (!c) return;
    const k = cv._dpr || 1, css = cv._css || 60;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, css, css);
    const s = css / 60;
    const y = css * 0.93 + Math.sin(game.time * 2.2) * 1.2;
    drawCoachFigure(c, css / 2, y, 1.22 * s, { frame: Math.floor(game.time * 6) });
  }

  // coach content: tip (transient) > cheer > tutorial step
  const tipQ = [];
  let tipNow = null;
  function showTip(t) {
    if (!t || !t.text) return;
    if (t.first) tipQ.unshift(t);
    else { if (tipQ.length > 6) tipQ.shift(); tipQ.push(t); }
  }
  function closeTip() { tipNow = null; renderCoach(true); sfx('click'); }

  function coachMessage() {
    const g = D();
    if (tipNow) return { kind: 'tip', key: 'tip:' + tipNow.text, ...tipNow };
    if (tut.cheer && game.time < tut.cheer.until) return { kind: 'cheer', key: 'cheer:' + tut.cheer.title + tut.cheer.text, title: tut.cheer.title, text: tut.cheer.text };
    const s = curStep();
    if (!s) return null;
    return { kind: 'step', key: 'step:' + g.step, title: s.title, text: s.text(), step: g.step, reward: s.reward };
  }
  function renderCoach(force) {
    if (!coachEl) return;
    const g = D();
    const m = coachMessage();
    const show = !!m && ready && !booting;
    const hide = !show || blocking() || game.player?.frozen;
    coachEl.classList.toggle('gd-off', hide);
    if (!m) { coachKey = ''; return; }
    const mini = m.kind === 'step' && g.mini;
    coachEl.classList.toggle('gd-mini', mini);
    coachEl.classList.toggle('gd-cheer', m.kind === 'cheer');
    if (!force && m.key === coachKey) {
      if (m.kind === 'step' && textEl.textContent !== m.text) textEl.textContent = m.text;   // live wording, no pop
      return;
    }
    const fresh = m.key !== coachKey;
    coachKey = m.key;
    if (m.kind === 'step') {
      stepEl.textContent = `新手引导 ${m.step + 1}/${STEPS.length}`;
      titleEl.textContent = m.title;
      textEl.textContent = m.text;
      dotsEl.style.display = '';
      dotsEl.textContent = '';
      for (let i = 0; i < STEPS.length; i++) dotsEl.appendChild(el('i', i < m.step ? 'on' : i === m.step ? 'cur' : ''));
      footEl.textContent = '';
      const r = m.reward || {};
      if (!g.rewarded[STEPS[m.step].id]) footEl.appendChild(el('span', 'gd-reward', `完成奖励 ${r.coins ? '🌰' + r.coins : ''}${r.xp ? ' ⭐' + r.xp : ''}`));
      const sk = el('button', 'gd-link', '跳过引导');
      sk.type = 'button';
      sk.addEventListener('click', () => askSkip());
      footEl.appendChild(sk);
    } else if (m.kind === 'cheer') {
      stepEl.textContent = `新手引导 ${Math.min(g.step, STEPS.length)}/${STEPS.length}`;
      titleEl.textContent = m.title;
      textEl.textContent = (autoNote ? autoNote + ' ' : '') + m.text;
      autoNote = '';
      dotsEl.style.display = '';
      dotsEl.textContent = '';
      for (let i = 0; i < STEPS.length; i++) dotsEl.appendChild(el('i', i < g.step ? 'on' : ''));
      footEl.textContent = '';
    } else {
      stepEl.textContent = m.tag || '小贴士';
      titleEl.textContent = m.title || '';
      titleEl.style.display = m.title ? '' : 'none';
      textEl.textContent = m.text;
      dotsEl.style.display = 'none';
      footEl.textContent = '';
      const ok = btn(m.ok || '知道了', 'small primary gd-ok', () => closeTip());
      footEl.appendChild(ok);
    }
    if (m.kind !== 'tip') titleEl.style.display = '';
    extraEl.classList.remove('on');
    if (fresh) {
      bubble.classList.remove('gd-pop'); void bubble.offsetWidth; bubble.classList.add('gd-pop');
      faceBox.classList.remove('gd-bounce'); void faceBox.offsetWidth; faceBox.classList.add('gd-bounce');
      if (!hide && m.kind !== 'cheer') sfx('chirp');
    }
  }
  function updateExtra() {
    if (!extraEl || !tutLive() || tipNow || (tut.cheer && game.time < tut.cheer.until)) { extraEl?.classList.remove('on'); return; }
    const s = curStep();
    let t = '';
    if (s?.id === 'harvest') {
      const fs = farmStatus();
      if (fs?.ripe) t = `🧺 有 ${fs.ripe} 株已经熟了，快去收获吧！`;
      else if (fs && fs.soonest < Infinity) t = `⏳ 最快的一株还要约 ${fmtSec(fs.soonest)}`;
    } else if (s?.id === 'talk' || s?.id === 'farm' || s?.id === 'sell') {
      if (resolved && game.scene?.id !== target?.scene && target?.scene) t = `📍 目的地：${sceneName(target.scene)}`;
    }
    extraEl.textContent = t;
    extraEl.classList.toggle('on', !!t);
  }

  // place the coach card above the HUD button bar when they would overlap
  let layoutAcc = 1;
  let barRect = null, coachRect = null;
  function layout() {
    if (!coachEl) return;
    const bar = rootEl?.querySelector?.('.cv-hud-bar');
    barRect = bar ? bar.getBoundingClientRect() : null;
    const W = window.innerWidth || 800;
    const cardW = Math.min(400, W - 20);
    let bottom = 10;
    if (barRect && barRect.width > 0 && barRect.left < 10 + cardW + 8) bottom = Math.max(10, (window.innerHeight || 600) - barRect.top + 8);
    coachEl.style.bottom = `max(${bottom}px, env(safe-area-inset-bottom))`;
    coachRect = coachEl.classList.contains('gd-off') ? null : coachEl.getBoundingClientRect();
  }

  function findHud(label) {
    const r = uiRoot();
    if (!r?.querySelectorAll) return null;
    const list = r.querySelectorAll('button');
    let loose = null;
    for (const b of list) {
      if (b.closest?.('.gd-coach,.gd-ul,.cv-layer,.cv-dlg-layer')) continue;
      const t = b.getAttribute('aria-label') || b.title || '';
      if (t === label) return b;
      if (!loose && (t.includes(label) || (b.textContent || '').trim().endsWith(label))) loose = b;
    }
    return loose;
  }
  function menuIsOpen() { return !!uiRoot()?.querySelector?.('.cv-menu.on'); }
  const shown = (b) => !!b && b.offsetParent !== null && b.getBoundingClientRect().width > 0 && !(b.closest?.('.cv-menu') && !menuIsOpen());
  function modalUp() { return !!uiRoot()?.querySelector?.('.cv-layer:not(.closing),.cv-dlg-layer,.cv-confirm-layer,.cv-title'); }
  function updateHudRing() {
    let want = null, tip = target?.label || '点这里';
    if (target?.hud && !game.player?.frozen && (!blocking() || (menuIsOpen() && !modalUp()))) {
      const b = findHud(target.hud);
      if (shown(b)) want = b;
      else if (b && !menuIsOpen()) {       // tucked away in the menu drawer: point at the menu first
        const m = findHud('菜单');
        if (shown(m)) { want = m; tip = `菜单里的「${target.hud}」`; }
      }
    }
    if (!want) {
      if (ringEl) { ringEl.remove(); ringTip.remove(); ringEl = ringTip = null; ringBtn = null; }
      return;
    }
    if (!ringEl) {
      ringEl = el('div', 'gd-ring'); ringTip = el('div', 'gd-ring-tip', '');
      rootEl.append(ringEl, ringTip);
    }
    if (ringBtn !== want && findHud(target.hud) === want) want.addEventListener('click', () => { if (pointer?.hud) pointer = null; }, { once: true });
    ringBtn = want;
    ringTip.textContent = tip;
    placeRing();
  }
  function placeRing() {
    if (!ringEl || !ringBtn) return;
    const r = ringBtn.getBoundingClientRect();
    ringEl.style.left = (r.left - 4) + 'px'; ringEl.style.top = (r.top - 4) + 'px';
    ringEl.style.width = (r.width + 8) + 'px'; ringEl.style.height = (r.height + 8) + 'px';
    ringEl.style.borderRadius = getComputedStyle(ringBtn).borderRadius || '20px';
    const tw = ringTip.offsetWidth || 80, vw = window.innerWidth || 800;
    ringTip.style.left = Math.max(tw / 2 + 6, Math.min(vw - tw / 2 - 6, r.left + r.width / 2)) + 'px';
    ringTip.style.top = Math.max(30, r.top - 10) + 'px';
  }

  // "新开放" card
  function showUnlock(f) {
    if (!rootEl) return;
    closeUnlock(true);
    ulEl = el('div', 'gd-ul');
    ulEl.appendChild(el('div', 'gd-ul-rib', '✨ 新开放'));
    ulEl.appendChild(el('div', 'gd-ul-day', `第 ${day()} 天`));
    const main = el('div', 'gd-ul-main');
    main.appendChild(el('div', 'gd-ul-ic', f.icon));
    const tx = el('div');
    tx.appendChild(el('div', 'gd-ul-t', f.title));
    tx.appendChild(el('div', 'gd-ul-how', f.how));
    main.appendChild(tx);
    ulEl.appendChild(main);
    const row = el('div', 'gd-ul-btns');
    const where = featPlace(f);
    if (where) row.appendChild(btn('📍 带我去', 'small primary', () => { point(where); closeUnlock(); sfx('pop'); }));
    row.appendChild(btn('知道了', 'small', () => closeUnlock()));
    ulEl.appendChild(row);
    rootEl.appendChild(ulEl);
    ulTimer = 26;
    sfx('success');
  }
  function closeUnlock(instant) {
    if (!ulEl) return;
    const e = ulEl;
    ulEl = null;
    if (instant) { e.remove(); return; }
    e.classList.add('gd-out');
    setTimeout(() => e.remove(), 320);
  }
  function featPlace(f) {        // where "带我去" leads: a world entity, a scene, or a HUD button
    const ent = f.id === 'jobs' ? getEnt('jobs_clerk') : f.entity ? getEnt(f.entity) : null;
    if (ent) return { scene: ent.scene, entityId: ent.id, label: f.title };
    const sceneOk = f.scene && game.scenes?.[f.scene];
    // the 小屋 button only works at home: lead there first
    if (sceneOk && f.id === 'decor' && game.scene?.id !== f.scene) return { scene: f.scene, label: f.title };
    if (f.hud && findHud(f.hud)) return { hud: f.hud, label: `${f.icon} ${f.title}` };
    if (sceneOk && game.scene?.id !== f.scene) return { scene: f.scene, label: f.title };
    return null;
  }

  // ====================================================================== unlock schedule
  function featAvailable(f) {
    try { if (f.need && !f.need(game)) return false; } catch (_) { return false; }
    if (f.scene && !game.scenes?.[f.scene] && !(f.hud && findHud(f.hud))) return false;
    if (!f.scene && f.hud && !findHud(f.hud)) return false;
    return true;
  }
  function featDue(f) {
    const g = D();
    if (g.feats[f.id] || !featAvailable(f)) return false;
    if (f.after === 'tutorial') {
      if (!tutFinished()) return false;
      return g.playSec - (g.tutEnd || 0) >= (f.delay || 6);
    }
    const d = day(), lv = st()?.level || 1;
    if (f.level && lv >= f.level) return true;
    if (d > f.day) return true;
    if (d === f.day) return !f.minute || (st()?.time?.minutes || 0) >= f.minute;
    return false;
  }
  function markSeen(evt) {
    const g = D();
    for (const f of FEATS) if (!g.feats[f.id] && f.seen && f.seen.includes(evt)) g.feats[f.id] = { day: day(), silent: 1 };
  }
  function checkUnlocks() {
    const g = D();
    if (tutLive() || ulEl || blocking() || game.player?.frozen) return;
    if (g.playSec - g.lastAnn < ANN_GAP || g.playSec < 8) return;
    for (const f of FEATS) {
      if (!g.feats[f.id] && f.after === 'tutorial' && tutFinished() && featAvailable(f) && (f.delay || 6) <= 30 && !featDue(f)) return;
      if (!featDue(f)) continue;
      g.feats[f.id] = { day: day() };
      g.lastAnn = g.playSec;
      showUnlock(f);
      return;
    }
  }

  // ====================================================================== contextual tips
  function sceneTip(id) {
    const g = D();
    if (!id || g.scenes[id]) return;
    g.scenes[id] = day();
    for (const f of FEATS) if (f.scene === id && !f.entity && !f.hud && !g.feats[f.id]) g.feats[f.id] = { day: day(), silent: 1 };
    if (tutLive() && (id === 'town' || id === 'farm' || id === 'shop')) return;   // the tutorial explains these
    const sc = game.scenes?.[id];
    const text = SCENE_TIPS[id] || (sc ? `第一次来到「${sc.name}」！四处走走看，说不定有惊喜。` : '');
    if (text) showTip({ tag: '第一次来', title: `📍 ${sc?.name || id}`, text, scene: id, ttl: 11 });
  }
  function toolTip(id) {
    const d = itemDef(id);
    if (!d || d.cat !== 'tool') return;
    const g = D();
    if (g.tools[id]) return;
    g.tools[id] = day();
    if (booting) return;
    let text = '';
    for (const [re, t] of TOOL_TIPS) if (re.test(id)) { text = t; break; }
    if (!text) text = `得到了新工具「${d.name}」！${d.desc || ''}`;
    showTip({ tag: '新工具', title: `${d.icon || '🛠️'} ${d.name}`, text, ttl: 10, defer: true });
  }
  game.on?.('scene:enter', (d) => { if (ready) sceneTip(d?.id); });

  function pumpTips(dt) {
    if (tipNow) {
      if (!blocking()) tipNow.left -= dt;
      if (tipNow.left <= 0) { tipNow = null; renderCoach(true); }
      return;
    }
    if (!tipQ.length || blocking() || game.player?.frozen) return;
    if (tut.cheer && game.time < tut.cheer.until) return;
    // during the tutorial only scene tips interrupt (briefly); other tips wait until it is over
    let i = 0;
    if (tutLive()) { i = tipQ.findIndex((t) => !t.defer); if (i < 0) return; }
    const t = tipQ.splice(i, 1)[0];
    if (t.scene && t.scene !== game.scene?.id) return;   // stale
    tipNow = { ...t, left: tutLive() ? Math.min(8, t.ttl || 9) : (t.ttl || 9) };
    renderCoach(true);
  }

  // ====================================================================== modal cards: welcome back + recap
  const modalQ = [];
  let modalCalm = 0;
  function queueModal(m) { modalQ.push(m); }
  function pumpModals(dt) {
    if (!modalQ.length) return;
    if (blocking() || game.player?.frozen || !game.scene) { modalCalm = 0; return; }
    modalCalm += dt;
    if (modalCalm < (modalQ[0].kind === 'welcome' ? 2.6 : 0.7)) return;   // let the arrival scene card fade first
    modalCalm = 0;
    const m = modalQ.shift();
    try {
      if (m.kind === 'welcome') openWelcomeBack(m);
      else if (m.kind === 'recap') openRecap(m.log, false);
    } catch (err) { console.warn('[guide] card failed', err); }
  }

  function heroCanvas(body) {
    const cv = el('canvas');
    sizeFace(cv, 72);
    body.appendChild(cv);
    let raf = 0;
    const loop = () => { if (!cv.isConnected) return; drawFace(cv); raf = setTimeout(loop, 90); };
    setTimeout(loop, 0);
    return () => clearTimeout(raf);
  }
  function line(box, icon, html, go) {
    const r = el('div', 'gd-line');
    r.appendChild(el('b', 'ic', icon));
    const s = el('span', '', html);
    r.appendChild(s);
    if (go) { const b = btn(go.label, 'small ' + (go.cls || ''), go.fn); b.classList.add('gd-go'); r.appendChild(b); }
    box.appendChild(r);
  }
  function unreadMail() {
    const m = st()?.mods?.social?.mail;
    let n = Array.isArray(m) ? m.filter((x) => x && (!x.read || (x.gift && !x.claimed))).length : 0;
    const tw = st()?.mods?.town;
    if (tw && (!tw.letterRead || (tw.postDay || 0) < day())) n += 1;
    return n;
  }
  function openWelcomeBack(m) {
    const ui = game.ui;
    if (!ui?.openPanel) return;
    const name = st()?.player?.name || '小啾';
    const fs = farmStatus();
    let qs = [];
    try { qs = game.quests?.active?.() || []; } catch (_) { qs = []; }
    const readyQ = qs.filter((q) => q.ready);
    const fest = (() => { try { return game.clock?.festival?.() || null; } catch (_) { return null; } })();
    const mail = unreadMail();
    const tasks = st()?.mods?.tasks;
    const signAvail = tasks?.signin && tasks.signin.last !== day();
    ui.openPanel({
      id: 'guide_back', title: '🏡 欢迎回来', width: 440,
      render(body, panel) {
        const hero = el('div', 'gd-hero');
        heroCanvas(hero);
        const ht = el('div');
        ht.appendChild(el('div', 'gd-hero-t', `${name}，你回来啦！`));
        const away = m.away > 0 ? `你离开了 ${fmtMin(m.away / 60000)}，` : '';
        const clock = (() => { try { return game.clock?.text?.() || ''; } catch (_) { return ''; } })() || `第${day()}天`;
        ht.appendChild(el('div', 'cv-muted', `${away}现在是 ${clock}。`));
        hero.appendChild(ht);
        body.appendChild(hero);
        const box = el('div', 'gd-lines');
        if (fest) line(box, fest.icon || '🎉', `今天是「${fest.name}」！${fest.desc || ''}`);
        if (fs) {
          if (fs.ripe) line(box, '🧺', `农场里有 ${fs.ripe} 株作物熟了，等着你去收。`, game.scene?.id !== 'farm' ? { label: '📍 去农场', cls: 'primary', fn: () => { point({ scene: 'farm', label: '农场' }); panel.close(); } } : null);
          if (fs.thirsty) line(box, '💧', `${fs.thirsty} 株作物今天还没喝水。`);
          if (fs.wilted) line(box, '🥀', `${fs.wilted} 株作物蔫了，浇点水还能救回来。`);
          if (!fs.ripe && !fs.thirsty && fs.growing) line(box, '🌱', `${fs.growing} 株作物正在长大，${fs.soonest < Infinity ? '最快的一株约 ' + fmtMin(fs.soonest) + ' 后成熟。' : ''}`);
        }
        if (mail) line(box, '✉️', `有 ${mail} 封信还没看。`, game.social?.openMail ? { label: '看信', fn: () => { panel.close(); setTimeout(() => game.social.openMail(), 200); } } : null);
        if (readyQ.length) line(box, '📜', `${readyQ.length} 个任务已经完成，回去找${readyQ.map((q) => q.title).slice(0, 2).map((t) => '「' + t + '」').join('、')}的委托人领奖吧。`);
        else if (qs.length) line(box, '📜', `正在进行：「${qs[0].title}」${qs[0].progress?.length ? ' · ' + qs[0].progress.filter((p) => p.have < p.count).map((p) => `${p.label} ${p.have}/${p.count}`).slice(0, 1).join('') : ''}`);
        if (signAvail) line(box, '🎁', '今天的签到礼物还没领。');
        if (m.recap && logHasContent(m.recap)) {
          const L = m.recap;
          const parts = [];
          if (L.cin) parts.push(`赚了 🌰${L.cin}`);
          const top = LOG_EVENTS.filter(([e]) => L.ev[e]).slice(0, 3).map(([e, , label, unit]) => `${label} ${L.ev[e]} ${unit}`);
          parts.push(...top);
          line(box, '📖', `上次（第${L.day}天）你${parts.join('，') || '在山谷里四处走了走'}。`);
        }
        if (!box.childNodes.length) line(box, '🌤️', '山谷一切都好，大家都在等你。');
        body.appendChild(box);
        const row = el('div', 'gd-row');
        row.style.justifyContent = 'flex-end';
        row.style.marginTop = '12px';
        row.appendChild(btn('继续冒险', 'primary', () => panel.close()));
        body.appendChild(row);
      },
    });
    sfx('chirp');
  }

  function nextDayHints(endedDay) {
    const hints = [];
    const d = day();
    const fest = (() => { try { return game.clock?.festival?.() || null; } catch (_) { return null; } })();
    if (fest) hints.push(`${fest.icon || '🎉'} 今天是「${fest.name}」，出门转转会有好心情。`);
    const fs = farmStatus();
    if (fs?.ripe) hints.push(`🧺 农场有 ${fs.ripe} 株作物熟了，记得去收。`);
    else if (fs?.growing) hints.push('💧 新的一天，作物又口渴了，记得去浇水。');
    else if (fs && fs.empty >= 6 && endedDay <= 3) hints.push('🌱 田里还有不少空地，多种几样作物吧。');
    const g = D();
    const upcoming = FEATS.filter((f) => !g.feats[f.id] && f.day === d && featAvailable(f));
    if (upcoming.length) hints.push(`✨ 今天${upcoming.map((f) => '「' + f.title + '」').slice(0, 2).join('、')}要开放了，留意新开放的消息。`);
    const q = questTarget();
    if (q && q.sub) hints.push(`📜 别忘了「${q.sub}」：${q.label ? '去找' + q.label : ''}${q.scene && q.scene !== game.scene?.id ? '（' + sceneName(q.scene) + '）' : ''}。`);
    const tasks = st()?.mods?.tasks;
    if (tasks?.signin && tasks.signin.last !== d) hints.push('🎁 今天的签到礼物已经准备好了。');
    if (!hints.length) {
      const pool = ['🐦 和不同的居民多聊聊天，好感度高了会收到谢礼。', '🌰 杂货铺的今日特价每天都不一样，值得去看看。',
        '🎣 雨天的鱼特别容易上钩。', '🛏️ 晚上回小窝睡一觉，第二天一早精神满满。'];
      hints.push(pool[d % pool.length]);
    }
    return hints.slice(0, 3);
  }

  function openRecap(L, live) {
    const ui = game.ui;
    if (!ui?.openPanel || !L) return;
    const items = Object.entries(L.items || {}).filter(([id, n]) => n > 0 && itemDef(id)).sort((a, b) => b[1] - a[1]);
    const totalItems = items.reduce((s, [, n]) => s + n, 0);
    const npcs = Object.keys(L.npcs || {}).length;
    ui.openPanel({
      id: 'guide_recap', title: live ? `📖 第${L.day}天 · 今天到目前为止` : `🌙 第${L.day}天 · 小结`, width: 470,
      render(body, panel) {
        const nums = el('div', 'gd-nums');
        const num = (v, label, cls) => { const n = el('div', 'gd-num ' + (cls || '')); n.appendChild(el('b', '', v)); n.appendChild(el('span', '', label)); nums.appendChild(n); };
        const net = (L.cin || 0) - (L.cout || 0);
        num(`${net >= 0 ? '+' : '−'}${Math.abs(net)}`, `🌰 松果（赚 ${L.cin || 0} · 花 ${L.cout || 0}）`, net >= 0 ? 'plus' : 'minus');
        num(`+${L.xp || 0}`, '⭐ 经验');
        num(String(totalItems), '🎒 新得物品');
        body.appendChild(nums);
        const acts = LOG_EVENTS.filter(([e]) => L.ev?.[e]);
        if (acts.length || npcs) {
          const sec = el('div', 'gd-sec');
          sec.appendChild(el('div', 'gd-sec-t', '今天做了这些事'));
          const chips = el('div', 'gd-chips');
          if (npcs) chips.appendChild(el('span', 'gd-chip', `💬 和 ${npcs} 位居民聊天`));
          for (const [e, icon, label, unit] of acts) chips.appendChild(el('span', 'gd-chip', `${icon} ${label} ${L.ev[e]} ${unit}`));
          sec.appendChild(chips);
          body.appendChild(sec);
        }
        if (items.length) {
          const sec = el('div', 'gd-sec');
          sec.appendChild(el('div', 'gd-sec-t', '收获最多的'));
          const box = el('div', 'gd-items');
          for (const [id, n] of items.slice(0, 8)) {
            const d = itemDef(id);
            const it = el('div', 'gd-it', d.icon || '❔');
            it.title = `${d.name} ×${n}`;
            it.appendChild(el('i', '', '×' + n));
            box.appendChild(it);
          }
          sec.appendChild(box);
          body.appendChild(sec);
        }
        if (!live) {
          const sec = el('div', 'gd-sec');
          sec.appendChild(el('div', 'gd-sec-t', `${COACH}的明日小提示`));
          const h = el('div', 'gd-hint');
          for (const t of nextDayHints(L.day)) h.appendChild(el('p', '', t));
          sec.appendChild(h);
          body.appendChild(sec);
        }
        const row = el('div', 'gd-row');
        row.style.justifyContent = 'flex-end';
        row.appendChild(btn(live ? '好的' : `开始第${day()}天`, 'primary', () => panel.close()));
        body.appendChild(row);
      },
    });
    if (!live) sfx('success');
  }

  // ====================================================================== guide panel (🧭)
  function openGuidePanel() {
    const ui = game.ui;
    if (!ui?.openPanel) return;
    ui.openPanel({
      id: 'guide', title: '🧭 指引', width: 470,
      render(body, panel) {
        const g = D();
        const hero = el('div', 'gd-hero');
        heroCanvas(hero);
        const ht = el('div');
        ht.appendChild(el('div', 'gd-hero-t', `${COACH} · 引路啾`));
        ht.appendChild(el('div', 'cv-muted', '戴着橡果帽的小向导。不知道下一步做什么的时候，来问我就好。'));
        hero.appendChild(ht);
        body.appendChild(hero);

        // tutorial
        const s1 = el('div', 'gd-sec');
        s1.appendChild(el('div', 'gd-sec-t', '🐤 新手引导'));
        const r1 = el('div', 'gd-row');
        const status = g.done ? '已完成 ✓' : g.skipped ? '已跳过' : g.started ? `进行中 · 第 ${g.step + 1}/${STEPS.length} 步「${STEPS[g.step]?.title || ''}」` : '马上开始';
        r1.appendChild(el('span', 'cv-chip', status));
        if (tutLive()) {
          if (g.mini) r1.appendChild(btn('展开提示', 'small', () => { g.mini = false; renderCoach(true); panel.refresh(); }));
          r1.appendChild(btn('跳过', 'small', () => { panel.close(); askSkip(); }));
        }
        r1.appendChild(btn(g.done || g.skipped ? '🔁 重新开始' : '🔁 从头再来', 'small', () => { panel.close(); restart(); }));
        s1.appendChild(r1);
        body.appendChild(s1);

        // arrow mode
        const s2 = el('div', 'gd-sec');
        s2.appendChild(el('div', 'gd-sec-t', '🏹 指引箭头'));
        const modes = el('div', 'gd-modes');
        for (const [k, label] of [['off', '关闭'], ['light', '轻提示'], ['full', '一直显示']]) {
          const b = el('button', 'cv-tab' + (g.arrow === k ? ' active' : ''), label);
          b.type = 'button';
          b.addEventListener('click', () => { g.arrow = k; lastProgress = g.playSec; sfx('click'); panel.refresh(); });
          modes.appendChild(b);
        }
        s2.appendChild(modes);
        const desc = { off: '不显示箭头（新手引导和「带我去」的目标圈仍会标出）。', light: '新手引导时一直显示；做任务时，超过 2 分钟没有进展才出现。', full: '只要有当前任务，就一直指向下一个目的地。' };
        s2.appendChild(el('p', 'cv-muted', desc[g.arrow] || ''));
        const q = questTarget();
        if (q) {
          const r = el('div', 'gd-row');
          r.appendChild(el('span', 'cv-muted', `下一站：${q.sub ? '「' + q.sub + '」 · ' : ''}${q.label || ''}${q.scene ? '（' + sceneName(q.scene) + '）' : ''}`));
          r.appendChild(btn('📍 带我去', 'small primary', () => { point({ scene: q.scene, entityId: q.entityId, label: q.label }); panel.close(); }));
          s2.appendChild(r);
        }
        body.appendChild(s2);

        // feature handbook
        const s3 = el('div', 'gd-sec');
        s3.appendChild(el('div', 'gd-sec-t', '📘 玩法手册'));
        for (const f of FEATS) {
          if (!featAvailable(f) && !g.feats[f.id]) continue;
          const known = !!g.feats[f.id];
          const row = el('div', 'gd-feat' + (known ? '' : ' locked'));
          row.appendChild(el('span', 'ic', known ? f.icon : '🔒'));
          const tx = el('div', 'tx');
          const when = day() >= f.day ? '即将开放' : `第 ${f.day} 天${f.level ? '（或 Lv.' + f.level + '）' : ''}开放`;
          tx.appendChild(el('b', '', known ? f.title : when));
          tx.appendChild(document.createElement('br'));
          tx.appendChild(el('span', '', known ? f.how : '到时候我会第一时间告诉你～'));
          row.appendChild(tx);
          const where = known ? featPlace(f) : null;
          if (where) row.appendChild(btn('📍', 'small', () => { point(where); panel.close(); }));
          s3.appendChild(row);
        }
        body.appendChild(s3);

        const s4 = el('div', 'gd-row');
        s4.appendChild(btn('📖 看看今天的记录', 'small', () => { panel.close(); setTimeout(() => openRecap(log(), true), 180); }));
        body.appendChild(s4);
      },
    });
  }

  // ====================================================================== world + overlay drawing
  const GOLD = '#ffd25a', GOLD_D = '#b07a22';
  function drawChevron(c, x, y, t) {
    const b = Math.sin(t * 5) * 4;
    c.save();
    c.translate(x, y + b);
    c.fillStyle = 'rgba(60,40,20,.25)';
    c.beginPath(); c.moveTo(-8.5, -9 + 2); c.lineTo(9.5, -9 + 2); c.lineTo(1, 3 + 2); c.closePath(); c.fill();
    c.fillStyle = GOLD; c.strokeStyle = GOLD_D; c.lineWidth = 2; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(-9, -10); c.lineTo(9, -10); c.lineTo(0, 2); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.7)';
    c.beginPath(); c.moveTo(-5.5, -8); c.lineTo(-1, -8); c.lineTo(-2.6, -5.6); c.closePath(); c.fill();
    c.restore();
  }
  function drawRing(c, x, y, t, r0) {
    const p = (t * 1.4) % 1;
    c.save();
    c.fillStyle = 'rgba(255,214,90,.18)';
    c.beginPath(); c.ellipse(x, y, r0, r0 * 0.5, 0, 0, TAU); c.fill();
    c.lineWidth = 2.2; c.strokeStyle = GOLD;
    c.beginPath(); c.ellipse(x, y, r0, r0 * 0.5, 0, 0, TAU); c.stroke();
    c.globalAlpha = 1 - p; c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y, r0 + p * 14, (r0 + p * 14) * 0.5, 0, 0, TAU); c.stroke();
    c.restore();
  }
  function drawSparkles(c, x, y, t) {
    c.save();
    c.fillStyle = '#fff6c8';
    for (let i = 0; i < 4; i++) {
      const a = t * 1.6 + i * (TAU / 4), r = 13 + Math.sin(t * 3 + i) * 3;
      const sx = x + Math.cos(a) * r, sy = y - 10 + Math.sin(a) * r * 0.5 - (t * 14 + i * 7) % 18;
      const s = 1.6 + Math.sin(t * 6 + i) * 0.8;
      c.globalAlpha = 0.85;
      c.beginPath(); c.moveTo(sx, sy - s * 2); c.lineTo(sx + s * 0.6, sy - s * 0.6); c.lineTo(sx + s * 2, sy); c.lineTo(sx + s * 0.6, sy + s * 0.6);
      c.lineTo(sx, sy + s * 2); c.lineTo(sx - s * 0.6, sy + s * 0.6); c.lineTo(sx - s * 2, sy); c.lineTo(sx - s * 0.6, sy - s * 0.6); c.closePath(); c.fill();
    }
    c.restore();
  }
  function roundRect(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function markerVisible() {
    return !!resolved && !!target && (arrowAllowed(target.source) || target.source === 'tutorial' || target.source === 'pointer');
  }
  function drawWorld(c) {
    if (!ready || !game.scene || game.player?.frozen) return;   // cutscenes and sleep stay clean
    const t = game.time;
    if (resolved && markerVisible()) {
      const R = resolved;
      if (R.kind === 'portal') {
        c.save();
        c.setLineDash([7, 5]); c.lineDashOffset = -t * 18;
        c.lineWidth = 2.5; c.strokeStyle = GOLD;
        c.fillStyle = 'rgba(255,214,90,.16)';
        roundRect(c, R.px - 3, R.py - 3, R.w + 6, R.h + 6, 8); c.fill(); c.stroke();
        c.restore();
        drawChevron(c, R.x, R.py - 16, t);
      } else if (R.kind === 'entity') {
        const e = R.ent;
        drawRing(c, e.x, e.y + 1, t, Math.max(15, Math.min(28, (e.w || 20) * 0.7)));
        // once in reach the core's interact prompt takes over the spot above it
        if (game.interactTarget !== e) drawChevron(c, e.x, e.y - (/^npc_/.test(e.id) ? 84 : /^farm_plot_/.test(e.id) ? 40 : 66), t);
      } else {
        drawRing(c, R.x, R.y, t, 18);
        drawSparkles(c, R.x, R.y, t);
        drawChevron(c, R.x, R.y - 30, t);
      }
    }
    // the little guide flutters next to the player during the tutorial
    if (tutLive() && !game.player.hidden) {
      const pl = game.player;
      const side = resolved ? (resolved.x < pl.x ? -1 : 1) : -1;
      const fx = pl.x + side * 24 + Math.sin(t * 1.3) * 3, fy = pl.y - 26 + Math.sin(t * 2.6) * 3;
      c.save();
      c.fillStyle = 'rgba(40,30,60,.16)';
      c.beginPath(); c.ellipse(fx, pl.y + 3, 6, 2.4, 0, 0, TAU); c.fill();
      drawCoachFigure(c, fx, fy, 0.62, { dir: side < 0 ? 'left' : 'right', moving: true, frame: Math.floor(t * 12) });
      c.restore();
    }
  }

  function drawOverlay(c, W, H) {
    if (!ready || !game.scene || !resolved || !target || blocking() || game.player?.frozen) return;
    if (!arrowAllowed(target.source)) return;
    const R = resolved;
    const ty = R.kind === 'entity' ? R.y - 20 : R.y;
    const s = game.worldToScreen ? game.worldToScreen(R.x, ty) : { x: (R.x - game.camera.x) * (game.zoom || 1), y: (ty - game.camera.y) * (game.zoom || 1) };
    const top = 104, side = 18, bot = 18, rad = 19;
    const x0 = side + rad, x1 = W - side - rad, y0 = top + rad, y1 = H - bot - rad;
    if (s.x >= x0 - 10 && s.x <= x1 + 10 && s.y >= y0 - 30 && s.y <= y1 + 10) return;     // on screen: the world marker shows it
    const cx = W / 2, cy = H / 2;
    let dx = s.x - cx, dy = s.y - cy;
    if (!dx && !dy) dy = 1;
    let k = Infinity;
    if (dx > 0) k = Math.min(k, (x1 - cx) / dx); else if (dx < 0) k = Math.min(k, (x0 - cx) / dx);
    if (dy > 0) k = Math.min(k, (y1 - cy) / dy); else if (dy < 0) k = Math.min(k, (y0 - cy) / dy);
    let ax = cx + dx * k, ay = cy + dy * k;
    // keep clear of the HUD bar and the coach card
    for (const r of [barRect, coachRect]) {
      if (!r || !r.width) continue;
      if (ax > r.left - rad - 6 && ax < r.right + rad + 6 && ay > r.top - rad - 6 && ay < r.bottom + rad + 6) ay = Math.max(y0, r.top - rad - 10);
    }
    const ang = Math.atan2(s.y - ay, s.x - ax);
    const t = game.time;
    const pulse = 1 + 0.06 * Math.sin(t * 5);
    const nudge = 3.5 * Math.sin(t * 6);
    c.save();
    c.translate(ax + Math.cos(ang) * nudge, ay + Math.sin(ang) * nudge);
    c.fillStyle = 'rgba(70,45,20,.25)';
    c.beginPath(); c.arc(1.5, 3, rad * pulse, 0, TAU); c.fill();
    const grd = c.createRadialGradient(-5, -6, 2, 0, 0, rad);
    grd.addColorStop(0, '#fffef6'); grd.addColorStop(1, '#ffe7b0');
    c.fillStyle = grd; c.strokeStyle = '#c9892e'; c.lineWidth = 2.6;
    c.beginPath(); c.arc(0, 0, rad * pulse, 0, TAU); c.fill(); c.stroke();
    c.rotate(ang);
    c.fillStyle = '#f0962e'; c.strokeStyle = '#9a5518'; c.lineWidth = 1.6; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(11.5, 0); c.lineTo(-5.5, -9.5); c.lineTo(-1.5, 0); c.lineTo(-5.5, 9.5); c.closePath(); c.fill(); c.stroke();
    c.restore();
    // label pill on the inner side
    const label = R.label || '', sub = R.sub || '';
    if (!label) return;
    c.save();
    c.font = '700 12.5px system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const w1 = c.measureText(label).width;
    c.font = '600 11px system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const w2 = sub ? c.measureText(sub).width : 0;
    const pw = Math.max(w1, w2) + 18, ph = sub ? 36 : 22;
    let lx = ax - Math.cos(ang) * (rad + 10 + pw / 2), ly = ay - Math.sin(ang) * (rad + 8 + ph / 2);
    lx = Math.max(8 + pw / 2, Math.min(W - 8 - pw / 2, lx));
    ly = Math.max(8 + ph / 2, Math.min(H - 8 - ph / 2, ly));
    c.fillStyle = 'rgba(52,36,24,.84)';
    roundRect(c, lx - pw / 2, ly - ph / 2, pw, ph, 11); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fff3cf';
    c.font = '700 12.5px system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    c.fillText(label, lx, sub ? ly - 7 : ly + 0.5);
    if (sub) { c.fillStyle = 'rgba(255,240,215,.78)'; c.font = '600 11px system-ui,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'; c.fillText(sub, lx, ly + 8.5); }
    c.restore();
  }

  // ====================================================================== public API
  game.guide = {
    restart, skip: skipTutorial, open: openGuidePanel, point,
    setArrow(mode) { if (mode === 'off' || mode === 'light' || mode === 'full') D().arrow = mode; },
    arrow: () => D().arrow,
    step: () => { const s = curStep(); return s ? { index: D().step, id: s.id, title: s.title } : null; },
    target: () => (target ? { ...target } : null),
    recap: () => openRecap(log(), true),
    tip: (text, title) => showTip({ text, title, ttl: 9 }),
    features: () => FEATS.map((f) => ({ id: f.id, title: f.title, introduced: !!D().feats[f.id] })),
  };

  // ====================================================================== system
  let slowAcc = 0, secAcc = 0, seenAcc = 0, faceT = 0;
  game.registerSystem?.({
    id: 'guide',
    init() {
      const g = D();
      try { game.ui?.addStyle?.(CSS); } catch (_) { /* ignore */ }
      registerWear();
      buildDom();
      try { game.ui?.addHudButton?.({ id: 'guide', icon: '🧭', label: '指引', onClick: () => openGuidePanel(), order: -90 }); } catch (_) { /* ignore */ }
      const now = Date.now();
      const fresh = !g.firstSeen;
      if (fresh) g.firstSeen = now;
      // a save from before this guide existed: experienced players skip the basics
      const s = st();
      const veteran = fresh && !g.started && ((s?.level || 1) >= 3 || day() >= 3 || game.quests?.isDone?.('hall_m03'));
      if (veteran) {
        g.started = true; g.done = true; g.tutEnd = 0;
        for (const f of FEATS) if (f.day < day()) g.feats[f.id] = { day: day(), silent: 1 };
        for (const id in game.scenes || {}) g.scenes[id] = g.scenes[id] || day();
      }
      // initial log day
      if (!g.log || !g.log.ev) g.log = freshLog(day());
      else if (g.log.day !== day() && !bootRecap) {
        if (logHasContent(g.log)) bootRecap = g.log;
        g.log = freshLog(day());
      }
      const away = prevSeen ? now - prevSeen : 0;
      if (!fresh && prevSeen && away >= AWAY_MS && g.started) queueModal({ kind: 'welcome', away, recap: bootRecap });
      else if (bootRecap) queueModal({ kind: 'recap', log: bootRecap });
      bootRecap = null;
      g.lastSeen = now;
      lastProgress = g.playSec;
      progSig = questSignature();
      booting = false;
      ready = true;
      // the scene we start in counts as visited, but stays quiet on a fresh save (the tutorial covers it)
      const sid = game.scene?.id;
      if (sid && !g.scenes[sid]) { if (fresh) g.scenes[sid] = day(); else sceneTip(sid); }
      window.addEventListener?.('pagehide', () => { try { D().lastSeen = Date.now(); } catch (_) { /* ignore */ } });
      document.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') { try { D().lastSeen = Date.now(); game.save?.(); } catch (_) { /* ignore */ } } });
    },
    update(dt) {
      if (!ready) return;
      const g = D();
      const blk = blocking();
      g.playSec += dt;
      seenAcc += dt;
      if (seenAcc >= 5) { seenAcc = 0; g.lastSeen = Date.now(); }

      const frozen = !!game.player?.frozen;
      tut.calm = blk || frozen ? 0 : tut.calm + dt;
      // start the tutorial once the welcome talk and the story's opening scene are over
      if (!g.started) {
        const uiMod = st()?.mods?.ui;
        const story = st()?.mods?.story;
        const welcomed = !uiMod || uiMod.welcomed !== false || g.playSec > 120;
        const opening = !!(story && story.ch === 0 && !story.ended) && g.playSec < 150;
        if (welcomed && !opening && tut.calm > 1.0) { g.started = true; g.step = 0; tut.entered = -1; }
      }
      if (tutLive()) {
        if (tut.cheer && game.time >= tut.cheer.until) { tut.cheer = null; renderCoach(true); }
        if (!tut.cheer && tut.entered !== g.step && tut.calm > 0.3) enterStep();
        if (!blk && !frozen) pollStep(dt);
        if (curStep()?.id === 'bag' && bagOpen()) completeStep('bag');   // counts while the panel is open
      }
      pumpTips(dt);
      pumpModals(dt);

      if (ulEl) { if (!blk) ulTimer -= dt; if (ulTimer <= 0) closeUnlock(); }

      slowAcc += dt;
      if (slowAcc >= 0.25) {
        slowAcc = 0;
        resolve();
        updateHudRing();
        renderCoach(false);
        updateExtra();
      } else if (ringEl) placeRing();
      layoutAcc += dt;
      if (layoutAcc >= 0.5) { layoutAcc = 0; layout(); }
      secAcc += dt;
      if (secAcc >= 1) {
        secAcc = 0;
        const sig = questSignature();
        if (sig !== progSig) { progSig = sig; lastProgress = g.playSec; }
        checkUnlocks();
      }
      // portrait animation (~12 fps) only while the card is visible
      faceT += dt;
      if (faceT >= 0.08 && coachEl && !coachEl.classList.contains('gd-off')) { faceT = 0; drawFace(faceCv); }
    },
    drawWorld,
    drawOverlay,
  });
  game.on?.('quest:accept', () => { lastProgress = D().playSec; });
  game.on?.('quest:complete', () => { lastProgress = D().playSec; });
  // tutorial steps driven by real events
  for (const s of STEPS) for (const evt of s.events || []) game.on?.(evt, () => { if (ready) completeStep(s.id); });
}
