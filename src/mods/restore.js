// 啾啾谷 · 拾光苑 (restore) — the valley's long-term community project.
// A ruined glass garden and star dome on 风铃坡 above the town, rebuilt wing by wing with everyone's help.
// Scene `restore` (30x22), entrance gate in `town`, project panel, six wings with real features:
// 晨露篮 (daily gift) · 风铃驿站 (fast travel) · 暖房苗床 (greenhouse plots) · 珍藏展柜 (museum) ·
// 稀有种子摊 (rare seeds) · 夜间观星 (constellation minigame). Emits restore:donate / restore:wing.
// All names, lore, text and art are original.
export default function install(game) {
  const SID = 'restore';
  const T = 32, W = 30, H = 22, WPX = W * T, HPX = H * T, TAU = Math.PI * 2;
  const DEMO = (() => { try { return typeof location !== 'undefined' && /demo/.test(location.search); } catch (_) { return false; } })();

  // ------------------------------------------------------------------ small helpers
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  function hash(a, b) {
    let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f);
    return (h ^ (h >>> 13)) >>> 0;
  }
  const h01 = (a, b) => hash(a, b) / 4294967296;
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const day = () => game.state?.time?.day ?? 1;
  const mins = () => game.state?.time?.minutes ?? 480;
  const now = () => (typeof game.now === 'function' ? game.now() : day() * 1440 + mins());
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (_) { /* ignore */ } };
  const toast = (t, icon) => { try { game.ui?.toast?.(t, icon ? { icon } : undefined); } catch (_) { /* ignore */ } };
  const say = (o) => { try { return Promise.resolve(game.ui?.dialog?.(o)); } catch (_) { return Promise.resolve(undefined); } };
  const save = () => { try { game.save?.(); } catch (_) { /* ignore */ } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const blocking = () => { try { return !!game.ui?.isBlocking?.(); } catch (_) { return false; } };
  function phase() {
    try { const p = game.clock?.phase?.(); if (p) return p; } catch (_) { /* ignore */ }
    const m = mins();
    return m >= 300 && m < 600 ? 'morning' : m >= 600 && m < 1020 ? 'day' : m >= 1020 && m < 1200 ? 'evening' : 'night';
  }
  // 0 = full day light, 1 = deep night (smooth around dusk and dawn)
  function darkness() {
    const m = mins();
    if (m >= 1260 || m < 270) return 1;
    if (m >= 1080) return (m - 1080) / 180;
    if (m < 390) return 1 - (m - 270) / 120;
    return 0;
  }
  const itemDef = (id) => game.items?.get?.(id) || null;
  const itemName = (id) => itemDef(id)?.name || id;
  const itemIcon = (id) => itemDef(id)?.icon || '❔';
  const sceneName = (id, fb) => game.scenes?.[id]?.name || fb || id;
  const fmtDur = (m) => {
    m = Math.max(0, Math.ceil(m));
    const d = Math.floor(m / 1440), hh = Math.floor((m % 1440) / 60), mm = m % 60;
    if (d) return `${d}天${hh ? hh + '小时' : ''}`;
    if (hh) return `${hh}小时${mm ? mm + '分' : ''}`;
    return `${mm}分钟`;
  };
  const fmtClock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }
  function btn(label, cls, onClick, disabled) {
    const b = el('button', 'cv-btn' + (cls ? ' ' + cls : ''), label);
    b.type = 'button';
    if (disabled) b.disabled = true;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (!b.disabled) onClick?.(); });
    return b;
  }

  // ------------------------------------------------------------------ residents (names come from the hall module when present)
  const NPCF = {
    pengpeng: ['蓬蓬', '🎩', { body: '#f2c14e', belly: '#fff3d6', tuft: '#e07a3f', cheek: '#ff9aa2' }],
    shuqian: ['书签', '📚', { body: '#7fa7d9', belly: '#e8f1fb', tuft: '#3d5a80', cheek: '#f7b2bd' }],
    paopao: ['跑跑', '✉️', { body: '#f4845f', belly: '#ffe8d6', tuft: '#c8553d', cheek: '#ffb4a2' }],
    rongrong: ['绒绒', '🧵', { body: '#f2a7c3', belly: '#fff0f6', tuft: '#c45ab3', cheek: '#ff8fab' }],
    mumu: ['木木', '🪚', { body: '#b08968', belly: '#ede0d4', tuft: '#7f5539', cheek: '#e6a57e' }],
    doudou: ['豆豆', '🎈', { body: '#9ad576', belly: '#f1fbe6', tuft: '#5aa83a', cheek: '#ffadad' }],
    maisui: ['麦穗婆婆', '🌾', { body: '#e9d8a6', belly: '#fffaf0', tuft: '#bc8a5f', cheek: '#f4a7a7' }],
    xiaochu: ['小锄', '🪴', { body: '#c6a15b', belly: '#fff5e1', tuft: '#6a994e', cheek: '#ffb3a7' }],
    qingtai: ['青苔', '🍃', { body: '#7fb685', belly: '#e9f5db', tuft: '#3a7d44', cheek: '#f6bdc0' }],
    dingdang: ['叮当', '⛏️', { body: '#8d99ae', belly: '#edf2f4', tuft: '#d90429', cheek: '#ffadad' }],
    langhua: ['浪花', '🎣', { body: '#5fa8d3', belly: '#e0f2fe', tuft: '#1b4965', cheek: '#ffc8dd' }],
    shasha: ['沙沙', '🎨', { body: '#cdb4db', belly: '#fff', tuft: '#9d4edd', cheek: '#ffafcc' }],
    shaoshao: ['勺勺', '🍳', { body: '#ffb703', belly: '#fff3c4', tuft: '#fb8500', cheek: '#ff9b85' }],
    zhima: ['芝麻', '🍮', { body: '#e9c46a', belly: '#fefae0', tuft: '#264653', cheek: '#f4a261' }],
    didi: ['嘀嘀', '🕹️', { body: '#90e0ef', belly: '#f0fbff', tuft: '#0077b6', cheek: '#ffb5c2' }],
  };
  const KEEPER = { id: 'keeper', name: '灯芯爷爷', portrait: '🕯️',
    look: { body: '#ddd5c8', belly: '#f8f3ea', tuft: '#a39789', cheek: '#f0b9a8', hat: null, outfit: null, accessory: null } };
  function npcInfo(id) {
    if (id === 'keeper') return KEEPER;
    let d = null;
    try { d = game.npcs?.get?.(id); } catch (_) { d = null; }
    const f = NPCF[id] || ['啾啾', '🐤', { body: '#ffd36e', belly: '#fff4d8', tuft: '#ff7f50', cheek: '#ffaaa5' }];
    return { id, name: d?.name || f[0], portrait: d?.portrait || f[1], look: { hat: null, outfit: null, accessory: null, ...(d?.look || f[2]) } };
  }
  const playerName = () => game.state?.player?.name || '小啾';

  // ------------------------------------------------------------------ the six wings
  // c: item categories of each contribution list (dish = a cooked dish); crew: residents at the celebration
  const WINGS = [
    {
      id: 'portico', name: '迎光门廊', icon: '🏮', coins: 240, days: 1, tint: '#f6c65b',
      desc: '石阶尽头的拱门和茶座。从前，上坡的旅人都在这里歇脚，喝一杯热茶再赶路。',
      lists: [['清走门前的乱石', ['ore', 'forage', 'crop']], ['扶正倒下的拱门', ['forage', 'ore', 'bug']], ['给歇脚的客人备茶点', ['dish', 'crop', 'fish']]],
      feat: 'gift', featName: '每日晨露篮', featDesc: '门廊茶座的竹篮每天清晨都会装满：松果、种子和一点小惊喜。',
      crew: ['pengpeng', 'paopao', 'doudou'],
      plaque: '山下来的每一位客人，都先在这里被阳光迎接。',
      cel: [['pengpeng', '咳咳！作为镇长，我宣布——迎光门廊，重新开门迎客啦！'],
        ['doudou', '拱门上的太阳花纹会发光耶！我以后每天都要从这里钻过去！'],
        ['paopao', '以后送信上坡，终于有地方歇脚了。这杯茶我先干为敬！'],
        ['keeper', '琉璃说过，门开了，客人就会来。……你看，真的来了。']],
    },
    {
      id: 'windbell', name: '风铃驿亭', icon: '🎐', coins: 420, days: 1, tint: '#7cc6c0',
      desc: '挂满风铃的六角亭。起雾的早晨，铃声顺着山坡滚下去，替迷路的鸟儿指路。',
      lists: [['重铸铃舌', ['ore', 'forage', 'bug']], ['架起亭子的木梁', ['forage', 'crop', 'ore']], ['送行的点心', ['dish', 'fish', 'crop']]],
      feat: 'travel', featName: '风铃驿站', featDesc: '摇响驿铃，就能乘着铃声去任何到过的地方。屏幕上会多一个 🎐 按钮，走到哪儿都能用。',
      crew: ['paopao', 'didi', 'langhua'],
      plaque: '起雾的日子，跟着铃声走，就能回家。',
      cel: [['paopao', '叮叮当当！这声音我在山脚下都听得见！以后送急件，就靠它了！'],
        ['didi', '我在铃舌里加了一片小小的共鸣片——别告诉灯芯爷爷，嘿嘿。'],
        ['langhua', '海上起雾的时候，要是能听见这铃声……就知道家在哪边了。'],
        ['keeper', '十二只风铃，一只都不少。琉璃要是听见，一定会笑。']],
    },
    {
      id: 'glasshouse', name: '四季暖房', icon: '🌿', coins: 650, days: 1.5, tint: '#8fd17a',
      desc: '一片一片吹出来的玻璃屋。外面下霜的时候，里面的番茄照样红。',
      lists: [['苗床的新土', ['crop', 'forage', 'bug']], ['补上碎掉的玻璃', ['ore', 'forage', 'fish']], ['第一批秧苗', ['crop', 'crop', 'forage']], ['请小虫来帮忙', ['bug', 'bug', 'dish']]],
      feat: 'greenhouse', featName: '暖房苗床', featDesc: '门前四格暖房苗床：不用浇水，比田里长得快，还能种出只在暖房里生长的稀有作物。',
      crew: ['maisui', 'xiaochu', 'qingtai'],
      plaque: '玻璃挡住了霜，挡不住阳光。',
      cel: [['maisui', '好哇，好哇。老婆子我种了一辈子地，头一回见玻璃底下冒出这么精神的芽。'],
        ['xiaochu', '这里冬天也能种东西？那我的巨型南瓜计划……有希望了！'],
        ['qingtai', '藤蔓们说，它们终于不用再替玻璃挡风了。现在它们只想开花。'],
        ['keeper', '暖房亮起来那年，我还是个拎水桶的学徒。今天，水桶又有用了。']],
    },
    {
      id: 'gallery', name: '珍藏回廊', icon: '🏺', coins: 900, days: 1.5, tint: '#f19a7e',
      desc: '石柱撑起的长廊。山谷里找到的奇妙东西，曾一件件陈列在这里，写着是谁、在哪天发现的。',
      lists: [['擦亮展柜的玻璃', ['ore', 'forage', 'fish']], ['第一批展品', ['fish', 'bug', 'ore']], ['回廊里的小灯', ['bug', 'forage', 'dish']]],
      feat: 'museum', featName: '珍藏展柜', featDesc: '回廊前的四座展柜（鱼类、昆虫、矿石、采集品）可以捐赠展品，展品越多，奖励越丰厚。',
      crew: ['shuqian', 'shasha', 'dingdang'],
      plaque: '你找到的每一件小东西，山谷都会记得。',
      cel: [['shuqian', '展签的格式我已经定好了：名称、发现者、日期。字要写得端端正正。'],
        ['shasha', '玻璃后面的颜色……比我调色盘上的任何一种都好看。我能在这儿写生吗？'],
        ['dingdang', '哈哈哈！我挖到的那些亮石头，总算有个体面的家了！'],
        ['keeper', '每件展品都有一个故事。现在，故事有地方住了。']],
    },
    {
      id: 'seedloft', name: '百籽阁', icon: '🌰', coins: 1200, days: 2, tint: '#e7b75a',
      desc: '木头搭的两层小阁楼。每只抽屉里都装着一个远方的名字，和一把等着发芽的种子。',
      lists: [['修好种子抽屉', ['crop', 'crop', 'forage']], ['阁楼的新梯子', ['ore', 'forage', 'bug']], ['晒种的竹匾', ['crop', 'fish', 'dish']], ['传家的老种子', ['crop', 'forage', 'ore']]],
      feat: 'stall', featName: '稀有种子摊', featDesc: '阁楼前的小摊每天换货：打折的好种子，还有只在暖房里生长的稀有种子。',
      crew: ['xiaochu', 'shaoshao', 'maisui'],
      plaque: '每一粒种子，都是一封寄给明年的信。',
      cel: [['xiaochu', '抽屉上写着「北岭雪梨」「南湾辣豆」……世界上居然有这么多种子！'],
        ['shaoshao', '新种子就是新味道！等它们长出来，我要做一整桌没人吃过的菜！'],
        ['maisui', '种子不着急，人也别着急。慢慢来，日子会自己长出来的。'],
        ['keeper', '琉璃走的时候，只带了一把种子。剩下的，她都留给了这座阁楼。']],
    },
    {
      id: 'dome', name: '望星穹顶', icon: '🔭', coins: 1600, days: 2, tint: '#b49cf0',
      desc: '坡顶的观星穹顶。每年秋天，候鸟跟着「迁徙星」回家，琉璃就在这里画下星图。',
      lists: [['磨亮穹顶的镜片', ['ore', 'forage', 'fish']], ['转轴与齿轮', ['ore', 'bug', 'forage']], ['守夜人的宵夜', ['dish', 'dish', 'crop']], ['星光的引子', ['bug', 'forage', 'fish']]],
      feat: 'stars', featName: '夜间观星', featDesc: '傍晚和夜里，透过穹顶的望远镜连出星座，收集星图册，还能捡到星屑。',
      crew: ['didi', 'shuqian', 'dingdang', 'pengpeng'],
      plaque: '抬头看，回家的路一直都在天上。',
      cel: [['didi', '齿轮转起来啦！穹顶的缝能对准任何一颗星——我调了三个通宵！'],
        ['shuqian', '琉璃的星图册，我把破页都补好了。剩下的空白，等你来填。'],
        ['dingdang', '镜片是用我挖的亮石磨的！哈哈，今晚的星星肯定特别亮！'],
        ['pengpeng', '我……我宣布……呜，不好意思，镇长有点想哭。拾光苑，全都亮起来了！'],
        ['keeper', '这么多年，我每天晚上点一盏灯。今晚，整座山坡都替我亮着。']],
    },
  ];
  const WING = Object.fromEntries(WINGS.map((w, i) => [w.id, Object.assign(w, { idx: i })]));
  const BUD = [70, 110, 170, 250, 340, 460];     // target value (sell price x count) of one slot, per wing
  const MAXP = [60, 100, 160, 240, 330, 420];    // most expensive item a wing may ask for

  const FINALE = [['keeper', '大家都来了啊……琉璃说的那一天，原来就是今天。'],
    ['pengpeng', '我提议：以后每年的今天，都叫「拾光日」！全谷放假，一起上坡喝茶！'],
    ['qingtai', '风铃坡的树都在沙沙地说话。它们说，好久没有这么热闹了。'],
    ['doudou', '我长大以后也要修一座这样的地方！……不过要先学会吃蔬菜。'],
    ['shasha', '我要把今天画下来，挂在回廊最显眼的地方。画名就叫——《大家》。'],
    ['keeper', '这顶花冠，是琉璃当年留下的。她说，要送给让这里重新亮起来的人。']];

  const KEEPER_LINES = [
    ['这里从前叫拾光苑。冰雹夜之后，玻璃碎了，人也散了。我就守着门口这盏灯。', '修好它？呵呵……一个人修不好的。可要是大家都搭把手，就不一样了。', '先从门廊开始吧。门开了，客人才会来。'],
    ['门廊亮了，山下的人路过都会抬头看一眼。好兆头。', '你听，风从亭子那边吹过来了——那些风铃还在等着呢。'],
    ['风铃一响，我这把老骨头都精神了。下一步，是暖房。', '暖房的玻璃是琉璃一片一片吹出来的。补的时候要小心。'],
    ['暖房里冒出新芽了。你闻，是泥土的味道。', '回廊里那些空展柜，看着怪冷清的。'],
    ['回廊又热闹起来了。书签那孩子天天来抄展签。', '阁楼上的种子抽屉，还锁着一百多个地方的名字。'],
    ['百籽阁开张了。真好，种子又有人惦记了。', '就剩坡顶的穹顶了。那是琉璃最喜欢的地方。'],
    ['整座拾光苑都亮了。我可以把这盏灯吹灭，好好睡一觉了……开玩笑的，我还要看星星呢。', '晚上记得去穹顶看看。星图册还没画完。'],
  ];
  const LORE = [
    ['序 · 一百多种种子', '我叫琉璃，是个吹玻璃的旅鸟。翻过七座山，口袋里攒了一百多种种子。啾啾谷的风很软，我想在这面坡上，给它们盖一座不分季节的家。我把它叫作「拾光苑」——把散落的光，一点一点捡回来。'],
    ['一 · 门廊的第一块石头', '门廊是最先盖好的。山下的邻居搬来第一块石头，说：「客人上坡累了，总得有个地方坐坐。」从那以后，每个走上石阶的人，都在这里喝过一杯茶。'],
    ['二 · 十二只风铃', '起雾的早晨，迷路的鸟儿常在山里打转。我们在亭子里挂了十二只风铃，风一吹，铃声顺着山坡滚下去，像有人在喊：「这边，这边。」'],
    ['三 · 吹玻璃的冬天', '暖房的玻璃是我一片一片吹出来的，吹坏的比吹好的多。冬天外面下霜，里面的番茄照样红。孩子们最喜欢把脸贴在玻璃上，看水汽画出小花。'],
    ['四 · 写着名字的展签', '大家常常带来奇怪的东西：会唱歌的贝壳、像星星的石头、翅膀上长着眼睛的蛾子。我给它们做了展柜，每一件都写上是谁、在哪天找到的。东西会旧，名字不会。'],
    ['五 · 不着急的种子', '阁楼上的每一只抽屉，都装着一个地方的名字。有的种子要等十年才发芽。我不着急，种子也不着急。'],
    ['六 · 留白的星图', '每年秋天，一群「迁徙星」从北边的山脊升起来，候鸟就跟着它们回家。总有一天，我也会跟着它们走。如果你修好了这座穹顶——星图左下角那片空白，是留给你的。'],
  ];
  // what residents say about the place when the player chats with them in the valley (per restored count)
  const RUMOR = [
    ['听说风铃坡上的旧苑门口，每天晚上都亮着一盏灯。', '小时候我们都说风铃坡上的破温室闹鬼，其实只是风吹过碎玻璃。'],
    ['风铃坡上的拱门亮灯了！是你修的吗？', '路过石阶的时候，闻到坡上飘下来一股茶香。'],
    ['今天早上起雾，我听见坡上的风铃在响。', '跑跑说他坐着铃声去了海边，真的假的？'],
    ['听说坡上的暖房里，冬天也能种出新鲜的菜？', '麦穗婆婆最近天天往坡上跑，说要去看她的「老朋友」。'],
    ['书签在回廊里写展签，写得可认真了。', '我也想捐一件展品……我的旧袜子算不算？'],
    ['百籽阁开张了！听说有只在暖房里长的种子。', '小锄说他要在百籽阁里留一只写着自己名字的抽屉。'],
    ['昨晚坡顶的穹顶亮得像一颗大星星。', '谢谢你，让风铃坡重新亮起来。'],
  ];
  // residents who come to visit as the place revives: anchor, from which wing on, and what they say
  const VISITORS = [
    { npc: 'doudou', x: 410, y: 486, from: null,
      early: ['这里好像鬼屋……不过我一点都不怕！（偷偷发抖）', '我在碎玻璃堆里捡到一颗绿色的玻璃珠，像糖果一样！', '灯芯爷爷说，坡上从前有一百多种种子。一百多种！'],
      late: ['现在这里一点都不像鬼屋了！我要带同学来参观！', '泉水里的光一瓣一瓣亮起来了，再亮几瓣就是一整朵花！', '我在茶座偷偷尝了一口茶，苦苦的……大人为什么喜欢苦的东西？'] },
    { npc: 'pengpeng', x: 330, y: 634, from: 'portico',
      lines: ['茶座的凳子坐着刚刚好，比议事厅的椅子还舒服——嘘，别告诉别人。', '我小时候跟着爷爷来过这里，那时候拱门上挂满了灯笼。', '镇长的工作之一，就是坐在这里，看大家一个个走上坡来。'] },
    { npc: 'paopao', x: 288, y: 520, from: 'windbell',
      lines: ['刚才我摇了一下驿铃，一眨眼就到海边了！比我跑得还快……我不服！', '风铃的声音能传到山脚，以后我听见铃声就知道有人上坡了。', '我数过了，从镇上到这里一共一百二十八级台阶。别问我为什么数。'] },
    { npc: 'maisui', x: 196, y: 318, from: 'glasshouse',
      lines: ['暖房里的土，比田里的还松软。种子在里头睡得香。', '年轻那会儿，我在这暖房里帮琉璃育过苗。她呀，手上总是沾着泥。', '玻璃底下种东西，不用看老天的脸色，可也别忘了常来看看它们。'] },
    { npc: 'shuqian', x: 770, y: 318, from: 'gallery',
      lines: ['展签上的字我写了三遍，终于满意了。', '每一件展品都该被好好记录。名称、发现者、日期，一样都不能少。', '你捐的那件展品，我在图鉴里翻了好久，才找到它的来历。'] },
    { npc: 'xiaochu', x: 716, y: 566, from: 'seedloft',
      lines: ['百籽阁的抽屉我都偷偷看过了！有一种叫「灯笼果」，听着就会发光！', '麦穗婆婆说，好种子要配好耐心。我……正在练习耐心。', '等我在暖房种出巨型南瓜，就把种子放进百籽阁，抽屉上写我的名字！'] },
    { npc: 'didi', x: 400, y: 252, from: 'dome',
      lines: ['穹顶的齿轮是我修的！每转一圈，咔哒一声，像在数星星。', '晚上来看星星吧！望远镜的焦距我调好了，保证清清楚楚。', '我在琉璃的旧图纸上看到一台「追星仪」……下次一定造出来。'] },
    { npc: 'qingtai', x: 596, y: 486, from: 'finale', lines: ['坡上的风比林子里的软一些。树也喜欢这里。', '你听，风铃和树叶在对歌。'] },
    { npc: 'shasha', x: 560, y: 300, from: 'finale', lines: ['我要把拾光苑画下来，挂在回廊里。', '黄昏的时候，暖房的玻璃会变成蜂蜜色。'] },
    { npc: 'langhua', x: 250, y: 600, from: 'finale', lines: ['从这里能望见远处的海。雾天的时候，铃声会替我看。'] },
    { npc: 'mumu', x: 650, y: 610, from: 'finale', lines: ['门廊的木梁是我刨的。……摸起来顺手吧？'] },
  ];
  const GIFT_NOTES = ['「早上的露水最甜，留给早起的你。」', '「今天风大，记得给田里的作物盖好被子。」', '「茶凉了我再热，客人来了就好。」',
    '「松果不多，心意不少。」', '「门廊的灯，我替你亮着。」', '「上坡慢慢走，石阶不会跑。」', '「露水是天空给山谷的零花钱。」'];

  // greenhouse-only crops (sold at the seed stall)
  const EXCL = [
    { k: 'lantern', name: '灯笼果', icon: '🏮', seedIcon: '🌱', grow: 540, buy: 60, sell: 130, leaf: '#4f9a5a', fruit: '#f28a3c', desc: '果皮薄得透光，夜里像一盏盏小灯笼。' },
    { k: 'frostberry', name: '霜糖莓', icon: '🫐', seedIcon: '🌱', grow: 420, buy: 45, sell: 95, leaf: '#5a9a8a', fruit: '#9fb8f0', desc: '表面结着一层糖霜似的白粉，咬一口凉丝丝的。' },
    { k: 'starmelon', name: '星斑瓜', icon: '🍈', seedIcon: '🌱', grow: 1080, buy: 110, sell: 280, leaf: '#3f8f52', fruit: '#e8d36a', desc: '瓜皮上长着一圈圈星星似的斑点，据说切开有流星的香味。' },
  ];
  const CROP_COL = {
    carrot: ['#4fae4a', '#f08a24'], cabbage: ['#58b85a', '#a6e07a'], potato: ['#3f9a4a', '#c9a46a'], pea: ['#4ab04f', '#7ad65e'],
    strawberry: ['#3fa04a', '#e8344f'], tomato: ['#3a9a46', '#e8452c'], eggplant: ['#4a9a50', '#7a3fa0'], chili: ['#3f9448', '#d82a1c'],
    corn: ['#4fae4a', '#f2d13a'], sunflower: ['#4aa648', '#f7c92b'], blueberry: ['#3d8f55', '#4b5fc7'], pumpkin: ['#4a9a3c', '#f08a1c'], melon: ['#3f8f45', '#3f9a4a'],
  };
  for (const e of EXCL) CROP_COL['r_' + e.k] = [e.leaf, e.fruit];

  // constellations for the star dome (normalised coordinates, edges)
  const CONS = [
    { id: 'pine', name: '松果座', legend: '秋天最先升起的星座。老人们说，看见它，就该去林子里捡松果了。',
      s: [[.5, .04], [.32, .26], [.68, .26], [.24, .52], [.76, .52], [.5, .4], [.34, .78], [.66, .78], [.5, .96]],
      e: [[0, 1], [0, 2], [1, 3], [2, 4], [1, 5], [2, 5], [3, 6], [4, 7], [6, 8], [7, 8]] },
    { id: 'chime', name: '风铃座', legend: '挂在北天的一串小铃。起雾的夜里，它闪得最勤。',
      s: [[.5, .02], [.5, .22], [.26, .44], [.74, .44], [.18, .76], [.82, .76], [.5, .76], [.5, .97]],
      e: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [6, 5], [6, 7]] },
    { id: 'chirp', name: '小啾座', legend: '一只圆滚滚的小鸟，头上的冠羽是一颗偏红的亮星。',
      s: [[.42, .02], [.5, .2], [.28, .3], [.22, .6], [.5, .84], [.76, .62], [.72, .3], [.96, .42], [.5, .99]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1], [6, 7], [4, 8]] },
    { id: 'teapot', name: '茶壶座', legend: '壶嘴朝东的星座。据说它倒出来的，是夜里的露水。',
      s: [[.46, .06], [.3, .3], [.62, .3], [.16, .6], [.3, .92], [.68, .92], [.82, .6], [.99, .36], [.02, .46]],
      e: [[0, 1], [0, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 2], [6, 7], [3, 8]] },
    { id: 'wheat', name: '麦穗座', legend: '弯弯的一串星，像风里低头的麦穗。丰收的季节它最亮。',
      s: [[.46, .99], [.5, .78], [.54, .58], [.6, .4], [.68, .22], [.8, .04], [.32, .66], [.38, .45], [.46, .26], [.76, .52], [.84, .32]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [3, 7], [4, 8], [2, 9], [3, 10]] },
    { id: 'kite', name: '纸鸢座', legend: '一只断了线还在飞的风筝。孩子们说，它在找放它的人。',
      s: [[.3, .02], [.06, .3], [.54, .3], [.3, .62], [.44, .74], [.62, .8], [.8, .95]],
      e: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 2], [3, 4], [4, 5], [5, 6]] },
    { id: 'whale', name: '鲸尾座', legend: '只露出尾巴的大鲸。浪花说，它的身子都藏在海平线下面。',
      s: [[.5, .98], [.5, .72], [.47, .46], [.3, .26], [.04, .14], [.64, .26], [.96, .1], [.2, .04]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5], [5, 6], [3, 7]] },
    { id: 'wick', name: '灯芯座', legend: '一支小小的蜡烛，火苗是一颗会眨眼的星。守夜人都认得它。',
      s: [[.5, .02], [.38, .18], [.62, .18], [.5, .32], [.3, .42], [.7, .42], [.3, .96], [.7, .96]],
      e: [[0, 1], [0, 2], [1, 3], [2, 3], [4, 5], [4, 6], [5, 7], [6, 7]] },
  ];
  const LAST_CONS = { id: 'you', name: '', legend: '琉璃留白的那一角，如今住着一颗新星。它的名字，是你。',
    s: [[.5, .02], [.62, .36], [.98, .38], [.7, .6], [.8, .97], [.5, .76], [.2, .97], [.3, .6], [.02, .38], [.38, .36]],
    e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 0]] };

  // ------------------------------------------------------------------ persisted state
  const DEF = {
    v: 1, intro: false, lists: null, wings: {}, hist: [], visited: {}, giftDay: 0, plots: [], museum: {}, musClaim: 0,
    stall: { day: 0, stock: [] }, stars: { night: -999, found: {}, plays: 0, best: 0 }, react: {}, finale: false, notes: 0, talks: 0,
  };
  let S = null;
  function st() {
    const cur = game.state?.mods?.[SID];
    if (S && cur === S) return S;
    S = game.mod(SID, DEF);
    if (!S.wings || typeof S.wings !== 'object') S.wings = {};
    for (const w of WINGS) {
      const r = S.wings[w.id] = S.wings[w.id] && typeof S.wings[w.id] === 'object' ? S.wings[w.id] : {};
      if (!Number.isFinite(r.coins)) r.coins = 0;
      if (!Number.isFinite(r.bs)) r.bs = 0;
      if (!Number.isFinite(r.be)) r.be = 0;
      r.done = !!r.done; r.cel = !!r.cel;
      if (!Number.isFinite(r.dd)) r.dd = 0;
    }
    if (!Array.isArray(S.hist)) S.hist = [];
    if (!Array.isArray(S.plots)) S.plots = [];
    while (S.plots.length < 4) S.plots.push({ seed: null, crop: null, at: 0, dur: 0 });
    for (const k of ['visited', 'museum', 'react']) if (!S[k] || typeof S[k] !== 'object') S[k] = {};
    if (!S.stall || typeof S.stall !== 'object') S.stall = { day: 0, stock: [] };
    if (!S.stars || typeof S.stars !== 'object') S.stars = { night: -999, found: {}, plays: 0, best: 0 };
    if (!S.stars.found || typeof S.stars.found !== 'object') S.stars.found = {};
    return S;
  }

  // ------------------------------------------------------------------ contribution lists (generated from the live item registry)
  function pools() {
    const all = game.items?.all?.() || [];
    const ok = (d) => d && d.id && !/^restore_/.test(d.id) && Number.isFinite(d.sell) && d.sell > 0;
    const P = { crop: [], fish: [], bug: [], ore: [], forage: [], dish: [] };
    for (const d of all) {
      if (!ok(d)) continue;
      if (d.cat === 'food') { if (d.buy == null && /^dish_/.test(d.id)) P.dish.push(d); continue; }
      if (P[d.cat] && d.cat !== 'dish') P[d.cat].push(d);
    }
    if (!P.dish.length) for (const d of all) if (ok(d) && d.cat === 'food' && d.buy == null && !/^(hall_|soc_)/.test(d.id)) P.dish.push(d);
    for (const k in P) P[k].sort((a, b) => a.sell - b.sell || (a.id < b.id ? -1 : 1));
    return P;
  }
  const FALLBACK_CATS = ['crop', 'forage', 'ore', 'fish', 'bug', 'dish'];
  function genLists(old) {
    const P = pools();
    const out = {};
    WINGS.forEach((w, k) => {
      const r = rng(hash(9173 + k * 131, 4421));
      const used = new Set();
      out[w.id] = w.lists.map(([, cats], li) => {
        const slots = [];
        for (const cat0 of cats) {
          let cat = cat0;
          if (!P[cat]?.length) cat = FALLBACK_CATS.find((c) => P[c]?.length);
          if (!cat) continue;
          let src = P[cat].filter((d) => d.sell <= MAXP[k] && !used.has(d.id));
          if (!src.length) src = P[cat].filter((d) => !used.has(d.id));
          if (!src.length) continue;
          const N = src.length;
          const lo = Math.min(N - 1, Math.floor((N * Math.max(0, k - 1)) / 6));
          const hi = Math.max(lo + 1, Math.min(N, Math.ceil((N * (k + 2)) / 7)));
          const band = src.slice(lo, hi);
          const d = band[Math.floor(r() * band.length)] || src[0];
          used.add(d.id);
          const n = clamp(Math.round(BUD[k] / d.sell), 1, cat === 'dish' ? 3 : 10);
          const prev = old?.[w.id]?.[li]?.[slots.length];
          slots.push({ id: d.id, n, got: prev && prev.id === d.id ? Math.min(n, prev.got | 0) : 0, cat });
        }
        return slots;
      });
    });
    return out;
  }
  function ensureLists() {
    const s = st();
    let ok = s.lists && typeof s.lists === 'object';
    if (ok) {
      for (const w of WINGS) {
        const L = s.lists[w.id];
        if (!Array.isArray(L) || L.length !== w.lists.length || L.some((x) => !Array.isArray(x) || !x.length || x.some((q) => !q || !itemDef(q.id)))) { ok = false; break; }
      }
    }
    if (!ok) s.lists = genLists(s.lists);
  }

  // ------------------------------------------------------------------ project logic
  const rec = (w) => st().wings[w.id];
  const listsOf = (w) => st().lists?.[w.id] || [];
  const listDone = (L) => L.every((q) => q.got >= q.n);
  const itemsDone = (w) => listsOf(w).every(listDone);
  function wingState(w) {
    const r = rec(w);
    if (r.done) return 'done';
    if (r.be > 0) return 'build';
    if (w.idx === 0) return 'open';
    const ps = wingState(WINGS[w.idx - 1]);
    return ps === 'build' || ps === 'done' ? 'open' : 'locked';
  }
  const vis = (w) => { const s = wingState(w); return s === 'done' ? 'done' : s === 'build' ? 'scaffold' : 'ruin'; };
  const isDone = (id) => !!st().wings[id]?.done;
  const doneCount = () => WINGS.reduce((n, w) => n + (rec(w).done ? 1 : 0), 0);
  function wingFrac(w) {
    let need = 0, got = 0;
    for (const L of listsOf(w)) for (const q of L) { need += q.n; got += Math.min(q.n, q.got); }
    const a = need ? got / need : 1, b = w.coins ? Math.min(1, rec(w).coins / w.coins) : 1;
    return a * 0.8 + b * 0.2;
  }
  function buildFrac(w) { const r = rec(w); return r.be > r.bs ? clamp((now() - r.bs) / (r.be - r.bs), 0, 1) : 0; }
  function overall() {
    let t = 0;
    for (const w of WINGS) {
      const s = wingState(w);
      t += s === 'done' ? 1 : s === 'build' ? 0.85 + 0.15 * buildFrac(w) : s === 'open' ? 0.85 * wingFrac(w) : 0;
    }
    return t / WINGS.length;
  }
  function log(w, id, n) {
    const s = st();
    s.hist.push({ d: day(), m: Math.floor(mins()), w: w ? w.id : '', id, n });
    if (s.hist.length > 150) s.hist.splice(0, s.hist.length - 150);
  }
  const SOURCE = { crop: () => `在${sceneName('farm', '农场')}种出来`, fish: () => `去${sceneName('beach', '海滩')}钓鱼`, bug: () => `去${sceneName('forest', '森林')}捉虫`,
    ore: () => `在${sceneName('forest', '森林')}敲矿石`, forage: () => '在森林或海边采集', dish: () => `在${sceneName('restaurant', '餐厅')}做菜` };
  const srcHint = (q) => (SOURCE[q.cat] || SOURCE.crop)();
  function needs() {
    const out = [];
    for (const w of WINGS) {
      if (wingState(w) !== 'open') continue;
      listsOf(w).forEach((L, li) => L.forEach((q, si) => {
        if (q.got < q.n) out.push({ w, li, si, q, need: q.n - q.got, have: game.inv?.count?.(q.id) || 0, price: itemDef(q.id)?.sell || 0 });
      }));
    }
    out.sort((a, b) => (b.have > 0) - (a.have > 0) || a.w.idx - b.w.idx || a.price - b.price);
    return out;
  }
  function deliver(w, li, si, quiet) {
    if (wingState(w) !== 'open') return 0;
    const L = listsOf(w)[li], q = L && L[si];
    if (!q) return 0;
    const k = Math.min(q.n - q.got, game.inv?.count?.(q.id) || 0);
    if (k <= 0 || !game.inv?.remove?.(q.id, k)) return 0;
    q.got += k;
    log(w, q.id, k);
    game.emit?.('restore:donate', { wing: w.id, id: q.id, n: k });
    game.addXp?.(Math.max(2, Math.round((k * (itemDef(q.id)?.sell || 10)) / 22)));
    if (!quiet) { sfx('pop'); toast(`交付 ${itemName(q.id)} ×${k}`, itemIcon(q.id)); }
    if (listDone(L)) {
      sfx('success');
      toast(`「${w.lists[li][0]}」备齐啦！`, '📦');
      game.addXp?.(20 + 12 * w.idx);
    }
    checkStart(w);
    dirtyVisual = true;
    save();
    return k;
  }
  function deliverAll(w) {
    let n = 0;
    listsOf(w).forEach((L, li) => L.forEach((q, si) => { n += deliver(w, li, si, true); }));
    if (n) { sfx('pop'); toast(`一口气交付了 ${n} 件物资`, '📦'); } else toast('背包里暂时没有这里需要的东西', '🎒');
    return n;
  }
  function donateCoins(w, amt) {
    if (wingState(w) !== 'open') return 0;
    const r = rec(w);
    amt = Math.min(amt, w.coins - r.coins, game.coins?.get?.() || 0);
    if (!(amt > 0)) { toast('松果不够啦', '🌰'); sfx('fail'); return 0; }
    if (!game.coins?.spend?.(amt)) { toast('松果不够啦', '🌰'); sfx('fail'); return 0; }
    r.coins += amt;
    log(w, 'coins', amt);
    game.emit?.('restore:donate', { wing: w.id, id: 'coins', n: amt });
    sfx('coin');
    checkStart(w);
    dirtyVisual = true;
    save();
    return amt;
  }
  function checkStart(w) {
    const r = rec(w);
    if (r.done || r.be || !itemsDone(w) || r.coins < w.coins) return;
    r.bs = now();
    r.be = r.bs + Math.round(w.days * 1440);
    log(w, 'start', 0);
    sfx('levelup');
    toast(`「${w.name}」开工啦！大约 ${fmtDur(r.be - r.bs)} 后落成`, '🔨');
    const next = WINGS[w.idx + 1];
    if (next) setTimeout(() => toast(`新的修复工程开放：「${next.name}」`, next.icon), 1600);
    dirtyVisual = true;
  }
  let dirtyVisual = true;
  const pendingCel = [];
  function finishWing(w) {
    const r = rec(w);
    if (r.done) return;
    r.done = true; r.dd = day(); r.cel = false;
    log(w, 'done', 0);
    game.addXp?.(80 + 40 * w.idx);
    game.emit?.('restore:wing', { id: w.id });
    onUnlock(w);
    dirtyVisual = true;
    save();
    if (game.scene?.id === SID) pendingCel.push(w);
    else toast(`拾光苑的「${w.name}」落成了！上风铃坡看看吧`, '🎉');
  }

  // ------------------------------------------------------------------ colour + drawing helpers (plum-ink storybook style)
  const _cc = new Map();
  function sh(hex, k) {
    const key = hex + '|' + k;
    let v = _cc.get(key);
    if (v) return v;
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (k >= 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
    v = `rgb(${r | 0},${g | 0},${b | 0})`;
    _cc.set(key, v);
    return v;
  }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function ell(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); }
  function poly(c, p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); }
  function shadow(c, x, y, rx, ry) {
    ry = ry ?? rx * 0.36;
    const fx = game.kit?.fx;
    if (fx?.shadow) { try { fx.shadow(c, x, y, rx, ry); return; } catch (_) { /* fall back */ } }
    c.fillStyle = 'rgba(70,50,85,0.2)'; ell(c, x + 3, y + 2, rx, ry); c.fill();
  }
  // shaded block: lit top-left edge, shaded bottom-right edge, darker same-hue outline
  function block(c, x, y, w, h, base, r = 3, outline = true) {
    rr(c, x, y, w, h, r); c.fillStyle = base; c.fill();
    c.save(); rr(c, x, y, w, h, r); c.clip();
    const e = Math.min(3, h * 0.25), f = Math.min(3, w * 0.25);
    c.fillStyle = sh(base, 0.28); c.fillRect(x, y, w, e); c.fillRect(x, y, f, h);
    c.fillStyle = sh(base, -0.14); c.fillRect(x, y + h - e - 1, w, e + 1); c.fillRect(x + w - f, y, f, h);
    c.restore();
    if (outline) { rr(c, x, y, w, h, r); c.strokeStyle = sh(base, -0.42); c.lineWidth = 1.2; c.stroke(); }
  }
  // foliage clump: overlapping circles, outline + shade offset to the bottom-right, highlight top-left
  function blob(c, x, y, r, base, seed) {
    const R = rng(seed);
    const n = 4 + Math.floor(R() * 3), pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.5, d = r * (0.35 + R() * 0.3);
      pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75, r * (0.5 + R() * 0.25)]);
    }
    pts.push([x, y - r * 0.1, r * 0.7]);
    c.fillStyle = sh(base, -0.38);
    for (const p of pts) { c.beginPath(); c.arc(p[0] + 1, p[1] + 1.4, p[2] + 1.3, 0, TAU); c.fill(); }
    c.fillStyle = base;
    for (const p of pts) { c.beginPath(); c.arc(p[0], p[1], p[2], 0, TAU); c.fill(); }
    c.fillStyle = sh(base, 0.24);
    for (const p of pts) { c.beginPath(); c.arc(p[0] - p[2] * 0.3, p[1] - p[2] * 0.35, p[2] * 0.42, 0, TAU); c.fill(); }
  }
  function leaf(c, x, y, a, s, col) {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.6, -s * 0.45, s, 0); c.quadraticCurveTo(s * 0.6, s * 0.45, 0, 0); c.fill();
    c.restore();
  }
  function vine(c, x0, y0, x1, y1, seed, col = '#5e9e55', bloom) {
    const R = rng(seed);
    const mx = (x0 + x1) / 2 + (R() - 0.5) * 28, my = (y0 + y1) / 2 + (R() - 0.5) * 18;
    c.strokeStyle = sh(col, -0.3); c.lineWidth = 1.4; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(mx, my, x1, y1); c.stroke();
    const n = 4 + Math.floor(Math.hypot(x1 - x0, y1 - y0) / 8);
    for (let i = 0; i <= n; i++) {
      const t = i / n, it = 1 - t;
      const px = it * it * x0 + 2 * it * t * mx + t * t * x1, py = it * it * y0 + 2 * it * t * my + t * t * y1;
      leaf(c, px, py, R() * TAU, 4 + R() * 3, R() < 0.5 ? col : sh(col, 0.22));
      if (bloom && R() < 0.3) { c.fillStyle = bloom; c.beginPath(); c.arc(px + 2, py - 1, 2.2, 0, TAU); c.fill(); c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(px + 2, py - 1, 0.8, 0, TAU); c.fill(); }
    }
  }
  function weeds(c, x, y, seed, n = 5, col = '#6aa84f') {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const bx = x + (R() - 0.5) * 18, hh = 5 + R() * 10, lean = (R() - 0.5) * 7;
      c.strokeStyle = i % 2 ? col : sh(col, -0.22); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(bx, y); c.quadraticCurveTo(bx + lean * 0.3, y - hh * 0.6, bx + lean, y - hh); c.stroke();
    }
  }
  function tuft(c, x, y, col, s = 1) {
    c.strokeStyle = col; c.lineWidth = 1.1; c.beginPath();
    c.moveTo(x - 2.5 * s, y); c.lineTo(x - 3.8 * s, y - 4 * s); c.moveTo(x, y); c.lineTo(x + 0.3 * s, y - 5.5 * s);
    c.moveTo(x + 2.5 * s, y); c.lineTo(x + 4.2 * s, y - 3.8 * s); c.stroke();
  }
  function rubble(c, x, y, seed, n = 5, col = '#d2c6b0', spread = 30) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const rx = x + (R() - 0.5) * spread, ry = y + (R() - 0.5) * spread * 0.32, s = 3 + R() * 6;
      ell(c, rx + 1.5, ry + 2, s, s * 0.5); c.fillStyle = 'rgba(70,50,85,0.18)'; c.fill();
      poly(c, [rx - s, ry, rx - s * 0.4, ry - s * 0.8, rx + s * 0.7, ry - s * 0.6, rx + s, ry + s * 0.2, rx + s * 0.2, ry + s * 0.5]);
      const cc = i % 3 ? col : sh(col, -0.12);
      c.fillStyle = cc; c.fill(); c.strokeStyle = sh(col, -0.42); c.lineWidth = 1; c.stroke();
      c.fillStyle = sh(col, 0.32); c.fillRect(rx - s * 0.5, ry - s * 0.55, s * 0.7, 1.3);
    }
  }
  const PETAL = ['#ff8fab', '#ffd166', '#ffffff', '#b8a1ff', '#ff9f68', '#8fd3ff'];
  function flowers(c, x, y, seed, n = 5, spread = 14) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const fx = x + (R() - 0.5) * spread * 2, fy = y + (R() - 0.5) * spread * 0.7;
      c.strokeStyle = '#5c9e58'; c.lineWidth = 1; c.beginPath(); c.moveTo(fx, fy + 5); c.lineTo(fx, fy); c.stroke();
      c.fillStyle = PETAL[Math.floor(R() * PETAL.length)];
      for (let k = 0; k < 5; k++) { const a = k * 1.2566 + R(); c.beginPath(); c.arc(fx + Math.cos(a) * 2, fy + Math.sin(a) * 2, 1.7, 0, TAU); c.fill(); }
      c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(fx, fy, 1.1, 0, TAU); c.fill();
    }
  }
  function pot(c, x, y, col, seed, kind = 0) {
    shadow(c, x, y, 9, 3.5);
    poly(c, [x - 8, y - 12, x + 8, y - 12, x + 6, y, x - 6, y]); c.fillStyle = col; c.fill(); c.strokeStyle = sh(col, -0.42); c.lineWidth = 1.2; c.stroke();
    c.fillStyle = sh(col, -0.15); c.fillRect(x + 2, y - 11, 4, 10);
    block(c, x - 9.5, y - 15, 19, 4, sh(col, 0.15), 1.5);
    if (kind === 1) { blob(c, x, y - 21, 8, '#7cc46a', seed); flowers(c, x, y - 24, seed + 1, 3, 6); }
    else if (kind === 2) { c.strokeStyle = '#4f8f4a'; c.lineWidth = 1.6; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x, y - 14); c.quadraticCurveTo(x + i * 4, y - 23, x + i * 7, y - 27 + Math.abs(i) * 3); c.stroke(); } }
    else if (kind === 3) { blob(c, x, y - 24, 11, '#5fae5c', seed); }
    else blob(c, x, y - 21, 9, '#6fbf63', seed);
  }
  function lantern(c, x, y, col = '#f28a5b') {
    c.strokeStyle = '#6b5577'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 5); c.stroke();
    ell(c, x, y + 11, 6, 7); c.fillStyle = col; c.fill(); c.strokeStyle = sh(col, -0.42); c.lineWidth = 1.1; c.stroke();
    c.fillStyle = sh(col, 0.35); ell(c, x - 2, y + 9, 2, 3); c.fill();
    c.fillStyle = sh(col, -0.38); c.fillRect(x - 3.5, y + 4, 7, 2); c.fillRect(x - 3.5, y + 17, 7, 2);
  }
  function plank(c, x, y, w, h, col = '#c99a62') {
    block(c, x, y, w, h, col, 1.5);
    c.strokeStyle = sh(col, -0.22); c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(x + 3, y + h * 0.5); c.lineTo(x + w * 0.45, y + h * 0.5); c.stroke();
  }
  function pole(c, x, y0, y1, col = '#b9824f') {
    c.fillStyle = col; c.fillRect(x - 2, y0, 4, y1 - y0);
    c.fillStyle = sh(col, 0.3); c.fillRect(x - 2, y0, 1.3, y1 - y0);
    c.strokeStyle = sh(col, -0.42); c.lineWidth = 0.9; c.strokeRect(x - 2, y0, 4, y1 - y0);
  }
  // wooden scaffolding with planks, braces, a ladder and a tarp; (x,y) top-left of the covered area
  function scaffold(c, x, y, w, h, seed, tarp = true) {
    const R = rng(seed);
    const n = Math.max(2, Math.round(w / 46));
    const xs = []; for (let i = 0; i <= n; i++) xs.push(x + 4 + (i * (w - 8)) / n);
    const levels = []; for (let ly = y + h - 4; ly > y + 18; ly -= 42) levels.push(ly);
    c.strokeStyle = '#a7774a'; c.lineWidth = 1.6;
    for (let i = 0; i < n; i++) for (let k = 1; k < levels.length; k++) {
      c.beginPath(); c.moveTo(xs[i], levels[k - 1] - 4); c.lineTo(xs[i + 1], levels[k] + 2); c.stroke();
    }
    if (tarp) {
      const tx = x + w * (0.42 + R() * 0.18), tw = w * 0.42;
      c.fillStyle = '#93b8cf'; c.beginPath(); c.moveTo(tx, y + 6);
      c.lineTo(tx + tw, y + 4); c.quadraticCurveTo(tx + tw + 4, y + h * 0.35, tx + tw - 6, y + h * 0.55);
      c.lineTo(tx + tw * 0.7, y + h * 0.47); c.lineTo(tx + tw * 0.45, y + h * 0.57); c.lineTo(tx + tw * 0.2, y + h * 0.46); c.lineTo(tx + 4, y + h * 0.52);
      c.quadraticCurveTo(tx - 6, y + h * 0.3, tx, y + 6); c.fill();
      c.strokeStyle = '#5f8299'; c.lineWidth = 1.2; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(tx + (tw * i) / 4, y + 8); c.lineTo(tx + (tw * i) / 4 - 3, y + h * 0.44); c.stroke(); }
    }
    for (const px of xs) pole(c, px, y + 4, y + h);
    for (let k = 1; k < levels.length; k++) plank(c, x - 4, levels[k] - 2, w + 8, 6, k % 2 ? '#d4a56c' : '#c99a62');
    const lx = xs[Math.floor(R() * n)] + 10;
    c.strokeStyle = '#8e5f3a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(lx, y + h); c.lineTo(lx + 4, y + 30); c.moveTo(lx + 12, y + h); c.lineTo(lx + 16, y + 30); c.stroke();
    c.lineWidth = 1.5;
    for (let ry = y + h - 8; ry > y + 34; ry -= 9) { const t = (y + h - ry) / (h - 30); c.beginPath(); c.moveTo(lx + t * 4, ry); c.lineTo(lx + 12 + t * 4, ry); c.stroke(); }
  }
  function materials(c, x, y, seed, kind = 0) {
    const R = rng(seed);
    if (kind === 0) {
      shadow(c, x, y, 26, 6);
      for (let i = 0; i < 4; i++) plank(c, x - 24 + R() * 4, y - 6 - i * 5, 48, 5, i % 2 ? '#d9ad74' : '#c99a62');
    } else if (kind === 1) {
      shadow(c, x, y, 18, 5);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 3 - r; i++) block(c, x - 15 + i * 10 + r * 5, y - 7 - r * 6, 10, 6, '#d98c6a', 1);
    } else if (kind === 2) {
      for (let i = 0; i < 2; i++) {
        const sx = x - 8 + i * 15; shadow(c, sx, y, 9, 3);
        ell(c, sx, y - 8, 8, 9); c.fillStyle = '#ead6ab'; c.fill(); c.strokeStyle = '#a88a5c'; c.lineWidth = 1.1; c.stroke();
        c.fillStyle = '#a88a5c'; c.fillRect(sx - 3, y - 18, 6, 3);
      }
    } else {
      shadow(c, x, y, 16, 5);
      for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(190,230,248,${0.8 - i * 0.1})`; c.fillRect(x - 11 + i * 5, y - 27 + i, 5, 14); c.strokeStyle = '#8fb6c8'; c.lineWidth = 0.8; c.strokeRect(x - 11 + i * 5, y - 27 + i, 5, 14); }
      block(c, x - 14, y - 16, 28, 16, '#c99a62', 2);
    }
  }
  function glass(c, x, y, w, h, alpha = 0.5) {
    c.fillStyle = `rgba(200,236,250,${alpha})`; c.fillRect(x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath(); c.moveTo(x + w * 0.1, y + h); c.lineTo(x + w * 0.38, y + h); c.lineTo(x + w * 0.95, y); c.lineTo(x + w * 0.67, y); c.closePath(); c.fill();
    c.restore();
  }
  function crack(c, x, y, s, seed) {
    const R = rng(seed);
    c.strokeStyle = 'rgba(80,70,90,0.55)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y);
    let px = x, py = y; for (let i = 0; i < 4; i++) { px += (R() - 0.3) * s; py += (R() - 0.5) * s * 0.8; c.lineTo(px, py); }
    c.stroke();
  }
  function shards(c, x, y, seed, n = 4) {
    const R = rng(seed);
    for (let i = 0; i < n; i++) {
      const sx = x + (R() - 0.5) * 34, sy = y + (R() - 0.5) * 10, s = 2 + R() * 4;
      poly(c, [sx, sy - s, sx + s * 0.8, sy + s * 0.4, sx - s * 0.6, sy + s * 0.3]);
      c.fillStyle = 'rgba(214,240,252,0.9)'; c.fill(); c.strokeStyle = '#8fb6c8'; c.lineWidth = 0.7; c.stroke();
    }
  }
  const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC",sans-serif';
  function textPlate(c, text, x, y, size, bg = '#9a6a43', fg = '#fff3d6') {
    c.font = `bold ${size}px ${FONT}`;
    const w = c.measureText(text).width + size * 1.2, h = size + 8;
    c.fillStyle = 'rgba(70,50,85,0.2)'; rr(c, x - w / 2 + 2, y - h / 2 + 2, w, h, 4); c.fill();
    block(c, x - w / 2, y - h / 2, w, h, bg, 4);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 0.5);
  }
  function emoji(c, e, x, y, size) {
    if (game.art?.drawEmoji) { try { game.art.drawEmoji(c, e, x, y, size); return; } catch (_) { /* fall through */ } }
    c.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y);
  }
  let glowCv = null;
  function glow(c, x, y, r, a) {
    if (a <= 0.01) return;
    if (!glowCv) {
      if (typeof document === 'undefined') return;
      glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 64;
      const g = glowCv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,232,160,1)'); gr.addColorStop(0.35, 'rgba(255,210,128,0.42)'); gr.addColorStop(1, 'rgba(255,196,110,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    const op = c.globalCompositeOperation;
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a);
    c.drawImage(glowCv, x - r, y - r, r * 2, r * 2);
    c.globalAlpha = 1; c.globalCompositeOperation = op;
  }
  // a little resident, via the art module (fallback: simple round bird)
  const CHIRP_OPT = { dir: 'down', frame: 0, scale: 1, moving: false };
  function chirp(c, x, y, look, dir = 'down', moving = false, scale = 1) {
    CHIRP_OPT.dir = dir; CHIRP_OPT.moving = moving; CHIRP_OPT.scale = scale; CHIRP_OPT.frame = Math.floor((game.time || 0) * 8);
    if (game.art?.drawChirp) { try { c.save(); game.art.drawChirp(c, x, y, look, CHIRP_OPT); c.restore(); return; } catch (_) { c.restore(); } }
    shadow(c, x, y, 11 * scale, 4 * scale);
    ell(c, x, y - 14 * scale, 13 * scale, 13 * scale); c.fillStyle = look.body || '#ffd36e'; c.fill(); c.strokeStyle = '#6b5577'; c.lineWidth = 1.3; c.stroke();
    ell(c, x, y - 9 * scale, 8 * scale, 6 * scale); c.fillStyle = look.belly || '#fff4d8'; c.fill();
    c.fillStyle = '#3a2a22'; c.beginPath(); c.arc(x - 4 * scale, y - 17 * scale, 1.6 * scale, 0, TAU); c.arc(x + 4 * scale, y - 17 * scale, 1.6 * scale, 0, TAU); c.fill();
    c.fillStyle = look.tuft || '#ff7f50'; c.beginPath(); c.moveTo(x - 3, y - 26 * scale); c.lineTo(x + 1, y - 34 * scale); c.lineTo(x + 4, y - 26 * scale); c.fill();
  }

  // ------------------------------------------------------------------ baked pictures (offscreen, at device scale)
  let SC = 2;
  const sprites = new Map();
  function sprite(key, x, y, w, h, paint) {
    let sp = sprites.get(key);
    if (sp && sp.S === SC) return sp;
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * SC)); cv.height = Math.max(1, Math.ceil(h * SC));
    const g = cv.getContext('2d');
    g.setTransform(SC, 0, 0, SC, -x * SC, -y * SC); g.lineJoin = 'round'; g.lineCap = 'round';
    try { paint(g); } catch (err) { console.warn('[restore] paint failed', key, err); }
    sp = { cv, x, y, w, h, S: SC };
    sprites.set(key, sp);
    return sp;
  }
  function blit(c, sp) { if (sp) c.drawImage(sp.cv, sp.x, sp.y, sp.w, sp.h); }
  function dropSprites(prefix) { for (const k of [...sprites.keys()]) if (k.startsWith(prefix)) sprites.delete(k); }

  // ------------------------------------------------------------------ wing geometry (world px)
  const SITES = {
    portico: { x: 380, y: 452, w: 200, h: 170, base: 612, scaf: [392, 470, 176, 140], mats: [[600, 636, 0]] },
    windbell: { x: 34, y: 296, w: 236, h: 224, base: 500, scaf: [62, 318, 180, 170], mats: [[250, 508, 2], [58, 516, 0]] },
    glasshouse: { x: 28, y: 6, w: 268, h: 246, base: 240, scaf: [140, 40, 150, 196], mats: [[300, 252, 3], [26, 250, 1]] },
    gallery: { x: 662, y: 22, w: 274, h: 232, base: 242, scaf: [672, 46, 150, 192], mats: [[656, 252, 1], [930, 252, 2]] },
    seedloft: { x: 678, y: 270, w: 246, h: 240, base: 500, scaf: [700, 290, 130, 206], mats: [[672, 508, 0], [924, 508, 2]] },
    dome: { x: 322, y: 0, w: 316, h: 228, base: 214, scaf: [366, 30, 228, 184], mats: [[340, 226, 3], [620, 226, 1]] },
  };
  const TEA = { x: 258, y: 492, w: 144, h: 122, base: 600 };

  // ---- 迎光门廊: arch at the top of the stairs
  function paintPortico(c, m) {
    const ruin = m === 'ruin';
    const stone = ruin ? '#d8ccb6' : '#f0e5cf';
    const pillar = (x, top, broken) => {
      shadow(c, x + 16, 612, 22, 6);
      block(c, x - 3, 598, 38, 14, sh(stone, -0.06), 3);
      if (broken) {
        poly(c, [x + 3, 598, x + 3, top + 6, x + 9, top, x + 15, top + 8, x + 22, top - 2, x + 29, top + 7, x + 29, 598]);
        c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.2; c.stroke();
        c.fillStyle = sh(stone, -0.14); c.fillRect(x + 24, top + 8, 5, 598 - top - 8);
      } else {
        block(c, x + 3, top + 12, 26, 598 - top - 12, stone, 2);
        block(c, x - 4, top, 40, 13, sh(stone, 0.08), 3);
        c.fillStyle = ruin ? '#a7c08a' : '#7cc6c0'; c.fillRect(x - 3, top + 9, 38, 3);
      }
      c.strokeStyle = sh(stone, -0.18); c.lineWidth = 1;
      for (let y = top + 26; y < 596; y += 16) { c.beginPath(); c.moveTo(x + 4, y); c.lineTo(x + 28, y); c.stroke(); }
    };
    if (ruin) {
      pillar(398, 504, false);
      pillar(530, 556, true);
      // stub of the arch on the left pillar
      c.save(); c.beginPath(); c.ellipse(480, 512, 86, 50, 0, Math.PI, Math.PI * 1.28); c.ellipse(480, 512, 56, 32, 0, Math.PI * 1.28, Math.PI, true); c.closePath();
      c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.2; c.stroke(); c.restore();
      crack(c, 412, 530, 10, 7); crack(c, 406, 570, 9, 8);
      vine(c, 400, 600, 414, 500, 31, '#5e9e55'); vine(c, 430, 598, 442, 470, 32, '#4f8a48');
      rubble(c, 548, 612, 33, 6, stone, 46); rubble(c, 452, 606, 34, 3, stone, 20);
      c.save(); c.translate(500, 604); c.rotate(0.18); block(c, -30, -7, 60, 13, '#a98a62', 2); c.fillStyle = 'rgba(255,243,214,0.55)'; c.font = `bold 8px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('拾 光 苑', 0, 0); c.restore();
      weeds(c, 404, 612, 35, 6); weeds(c, 560, 614, 36, 5); weeds(c, 470, 614, 37, 3);
      return;
    }
    pillar(398, 504, false); pillar(530, 504, false);
    // the arch band
    c.beginPath(); c.ellipse(480, 514, 86, 50, 0, Math.PI, TAU); c.ellipse(480, 514, 54, 30, 0, TAU, Math.PI, true); c.closePath();
    c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.3; c.stroke();
    c.strokeStyle = sh(stone, -0.2); c.lineWidth = 1;
    for (let i = 1; i < 9; i++) { const a = Math.PI + (i / 9) * Math.PI; c.beginPath(); c.moveTo(480 + Math.cos(a) * 55, 514 + Math.sin(a) * 31); c.lineTo(480 + Math.cos(a) * 85, 514 + Math.sin(a) * 49); c.stroke(); }
    c.save(); c.beginPath(); c.ellipse(480, 514, 86, 50, 0, Math.PI, TAU); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(394, 462, 70, 8); c.restore();
    // keystone with a sun
    block(c, 468, 458, 24, 26, '#f6c65b', 4);
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(480, 471, 5, 0, TAU); c.fill();
    c.strokeStyle = '#d99a2b'; c.lineWidth = 1.2; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.beginPath(); c.moveTo(480 + Math.cos(a) * 6.5, 471 + Math.sin(a) * 6.5); c.lineTo(480 + Math.cos(a) * 9.5, 471 + Math.sin(a) * 9.5); c.stroke(); }
    // hanging board
    c.strokeStyle = '#7a6a80'; c.lineWidth = 1; c.beginPath(); c.moveTo(456, 486); c.lineTo(458, 494); c.moveTo(504, 486); c.lineTo(502, 494); c.stroke();
    textPlate(c, '拾 光 苑', 480, 500, 10, '#8f5f3f', '#ffe9b0');
    vine(c, 402, 598, 410, 508, 41, '#5e9e55', '#ff8fab'); vine(c, 556, 598, 548, 508, 42, '#5e9e55', '#ff8fab');
    vine(c, 404, 506, 452, 466, 43, '#5e9e55', '#ffd166');
    pot(c, 388, 618, '#e08a6a', 44, 1); pot(c, 572, 618, '#e08a6a', 45, 1);
  }
  function paintTea(c, m) {
    const ruin = m === 'ruin';
    const wood = ruin ? '#a88d6e' : '#c9925a';
    shadow(c, 330, 596, 66, 12);
    // rug + table + stools
    if (!ruin) {
      ell(c, 330, 588, 52, 16); c.fillStyle = '#e9a98f'; c.fill(); ell(c, 330, 588, 42, 12); c.strokeStyle = '#fff1d6'; c.lineWidth = 2; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
      for (const sx of [292, 368]) { shadow(c, sx, 594, 10, 3); block(c, sx - 3, 580, 6, 13, '#9b6b45', 1); ell(c, sx, 579, 10, 5); c.fillStyle = '#f2c27a'; c.fill(); c.strokeStyle = '#a87842'; c.lineWidth = 1.1; c.stroke(); }
      block(c, 326, 568, 8, 22, '#9b6b45', 1);
      ell(c, 330, 566, 24, 9); c.fillStyle = '#d9a86c'; c.fill(); c.strokeStyle = '#8e5f3a'; c.lineWidth = 1.2; c.stroke();
      ell(c, 330, 565, 20, 7); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.stroke();
      // teapot + cups
      ell(c, 322, 560, 7, 6); c.fillStyle = '#f4f0e4'; c.fill(); c.strokeStyle = '#8f86a0'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#7cc6c0'; c.fillRect(317, 559, 10, 2); c.beginPath(); c.moveTo(328, 559); c.lineTo(333, 555); c.stroke();
      for (const cx of [338, 344]) { ell(c, cx, 563, 2.6, 2); c.fillStyle = '#f4f0e4'; c.fill(); c.stroke(); }
    } else {
      c.save(); c.translate(322, 580); c.rotate(1.25); ell(c, 0, 0, 22, 8); c.fillStyle = wood; c.fill(); c.strokeStyle = sh(wood, -0.4); c.lineWidth = 1.2; c.stroke(); c.restore();
      shards(c, 350, 592, 51, 4); rubble(c, 300, 594, 52, 3, '#cdbfa8', 20);
      ell(c, 370, 590, 9, 4.5); c.fillStyle = '#b7976a'; c.fill(); c.strokeStyle = '#7d6040'; c.stroke();
    }
    // pergola
    const post = (x, y0, y1) => { block(c, x - 3, y0, 6, y1 - y0, wood, 1.5); };
    if (!ruin) {
      post(274, 512, 598); post(386, 512, 598); post(282, 504, 556); post(378, 504, 556);
      plank(c, 266, 504, 128, 7, wood); plank(c, 272, 514, 116, 6, sh(wood, 0.08));
      for (let i = 0; i < 6; i++) block(c, 278 + i * 20, 500, 5, 22, sh(wood, -0.08), 1);
      vine(c, 270, 506, 330, 518, 61, '#5e9e55', '#ff8fab'); vine(c, 330, 512, 392, 504, 62, '#5e9e55', '#ffd166');
      vine(c, 274, 512, 270, 586, 63, '#5e9e55', '#ff8fab'); vine(c, 386, 512, 392, 590, 64, '#5e9e55', '#b8a1ff');
      for (const hx of [296, 330, 364]) { c.strokeStyle = '#6b5577'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(hx, 517); c.lineTo(hx, 524); c.stroke(); lantern(c, hx, 522, hx === 330 ? '#f6c65b' : '#f28a5b'); }
      pot(c, 262, 604, '#d98c6a', 65, 2); pot(c, 398, 606, '#e08a6a', 66, 1);
    } else {
      post(282, 504, 556); post(386, 540, 598);
      c.save(); c.translate(276, 598); c.rotate(-1.15); block(c, -3, -84, 6, 84, wood, 1.5); c.restore();
      c.save(); c.translate(330, 560); c.rotate(0.32); plank(c, -64, -4, 128, 7, wood); c.restore();
      vine(c, 282, 556, 300, 508, 67, '#4f8a48'); blob(c, 262, 590, 14, '#5c8a4e', 68); blob(c, 398, 590, 12, '#4f7f4a', 69);
      weeds(c, 300, 600, 70, 7); weeds(c, 360, 602, 71, 6);
    }
  }

  // ---- 风铃驿亭: hexagonal pavilion with chimes (chimes are drawn live)
  const PAV = { cx: 152, cy: 466, rx: 72, ry: 26, roofY: 392 };
  const pavPost = (k) => { const a = (k / 6) * TAU + Math.PI / 6; return [PAV.cx + Math.cos(a) * PAV.rx, PAV.cy + Math.sin(a) * PAV.ry, Math.sin(a)]; };
  const eave = (k, lift = 0) => { const a = (k / 6) * TAU + Math.PI / 6; return [PAV.cx + Math.cos(a) * 104, PAV.roofY + Math.sin(a) * 38 - lift]; };
  function paintWindbell(c, m) {
    const ruin = m === 'ruin';
    const stone = ruin ? '#d6cab4' : '#ebe0ca', lacq = ruin ? '#9a7462' : '#c8674f', roof = ruin ? '#8fa8a0' : '#6fb7b0';
    shadow(c, 156, 500, 104, 16);
    ell(c, PAV.cx, 478, 92, 34); c.fillStyle = sh(stone, -0.2); c.fill(); c.strokeStyle = sh(stone, -0.45); c.lineWidth = 1.3; c.stroke();
    ell(c, PAV.cx, 468, 92, 34); c.fillStyle = stone; c.fill(); c.stroke();
    c.strokeStyle = sh(stone, -0.16); c.lineWidth = 1;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; c.beginPath(); c.moveTo(PAV.cx + Math.cos(a) * 30, 468 + Math.sin(a) * 11); c.lineTo(PAV.cx + Math.cos(a) * 90, 468 + Math.sin(a) * 33); c.stroke(); }
    ell(c, PAV.cx, 468, 30, 11); c.stroke();
    block(c, PAV.cx - 22, 496, 44, 9, sh(stone, -0.05), 2);
    const drawPost = (k) => {
      const [x, y] = pavPost(k);
      if (ruin && k === 1) { block(c, x - 4, y - 30, 8, 30, lacq, 1.5); poly(c, [x - 4, y - 30, x - 1, y - 36, x + 2, y - 31, x + 4, y - 34, x + 4, y - 30]); c.fillStyle = lacq; c.fill(); return; }
      if (ruin && k === 2) { c.save(); c.translate(x, y); c.rotate(-0.28); block(c, -4, -70, 8, 70, lacq, 1.5); c.restore(); return; }
      block(c, x - 4, y - 76, 8, 76, lacq, 1.5);
      c.fillStyle = sh(lacq, 0.3); c.fillRect(x - 3, y - 76, 2, 76);
      block(c, x - 6, y - 4, 12, 6, sh(stone, -0.1), 1.5);
    };
    for (let k = 3; k <= 5; k++) drawPost(k); // back posts
    if (!ruin) { // round bench
      ell(c, PAV.cx, 462, 34, 13); c.fillStyle = '#c9925a'; c.fill(); c.strokeStyle = '#8e5f3a'; c.lineWidth = 1.2; c.stroke();
      ell(c, PAV.cx, 459, 34, 13); c.fillStyle = '#e0ad72'; c.fill(); c.stroke(); ell(c, PAV.cx, 459, 20, 7); c.fillStyle = '#c9925a'; c.fill(); c.stroke();
      pot(c, PAV.cx, 462, '#7cc6c0', 81, 1);
    } else {
      rubble(c, 140, 468, 82, 7, '#8fa8a0', 60); for (let i = 0; i < 5; i++) { const rx = 110 + i * 19, ry = 470 + (i % 2) * 9; c.save(); c.translate(rx, ry); c.rotate(i * 0.9); c.fillStyle = '#9c7a56'; c.fillRect(-2, -6, 4, 12); c.strokeStyle = '#6b5236'; c.lineWidth = 0.8; c.strokeRect(-2, -6, 4, 12); c.restore(); }
    }
    for (const k of [0, 1, 2]) drawPost(k); // front posts
    if (!ruin) { c.strokeStyle = '#8e5f3a'; c.lineWidth = 3; c.beginPath(); const p0 = pavPost(0), p1 = pavPost(1), p2 = pavPost(2); c.moveTo(p0[0], p0[1] - 22); c.lineTo(p1[0] - 22, p1[1] - 22); c.moveTo(p1[0] + 22, p1[1] - 22); c.lineTo(p2[0], p2[1] - 22); c.stroke(); }
    // roof
    const apex = ruin ? [176, 344] : [PAV.cx, 334];
    if (ruin) {
      // collapsed: only the back half remains, tipped and holed
      for (const k of [3, 4]) { const a = eave(k, 6), b = eave(k + 1, 6); poly(c, [apex[0], apex[1], a[0] + 8, a[1] + 14, b[0] + 8, b[1] + 14]); c.fillStyle = sh(roof, -0.08 * k); c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.3; c.stroke(); }
      c.strokeStyle = '#7d5a3e'; c.lineWidth = 2.2; for (const k of [0, 2, 5]) { const a = eave(k); c.beginPath(); c.moveTo(apex[0], apex[1]); c.lineTo(lerp(apex[0], a[0], 0.62), lerp(apex[1], a[1], 0.62) + 10); c.stroke(); }
      c.fillStyle = 'rgba(60,50,70,0.5)'; ell(c, 150, 372, 18, 7); c.fill();
      vine(c, 70, 470, 92, 400, 83, '#4f8a48'); weeds(c, 70, 500, 84, 7); weeds(c, 236, 498, 85, 6); weeds(c, 152, 506, 86, 4);
      return;
    }
    const order = [3, 4, 5, 2, 0, 1];
    for (const k of order) {
      const a = eave(k, k === 0 || k === 2 || k === 3 || k === 5 ? 6 : 0), b = eave((k + 1) % 6, (k + 1) % 6 === 0 || (k + 1) % 6 === 2 || (k + 1) % 6 === 3 || (k + 1) % 6 === 5 ? 6 : 0);
      const face = Math.sin(((k + 0.5) / 6) * TAU + Math.PI / 6);
      if (face < -0.2) continue;
      const lit = Math.cos(((k + 0.5) / 6) * TAU + Math.PI / 6);
      poly(c, [apex[0], apex[1], a[0], a[1], b[0], b[1]]);
      c.fillStyle = sh(roof, lit < 0 ? 0.12 : -0.08 * lit); c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.3; c.stroke();
      c.strokeStyle = sh(roof, -0.22); c.lineWidth = 0.9;
      for (let i = 1; i < 5; i++) { const t = i / 5; c.beginPath(); c.moveTo(lerp(apex[0], a[0], t), lerp(apex[1], a[1], t)); c.lineTo(lerp(apex[0], b[0], t), lerp(apex[1], b[1], t)); c.stroke(); }
      c.strokeStyle = sh(roof, 0.35); c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    }
    ell(c, PAV.cx, 340, 30, 11); c.fillStyle = sh(roof, -0.15); c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.2; c.stroke();
    poly(c, [PAV.cx - 30, 340, PAV.cx, 310, PAV.cx + 30, 340]); c.fillStyle = sh(roof, 0.06); c.fill(); c.stroke();
    c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(PAV.cx, 306, 4.5, 0, TAU); c.fill(); c.strokeStyle = '#b8862e'; c.lineWidth = 1.2; c.stroke();
    c.strokeStyle = '#b8862e'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(PAV.cx, 302); c.lineTo(PAV.cx, 294); c.stroke();
    blob(c, 54, 496, 13, '#6fbf63', 87); flowers(c, 54, 488, 88, 4, 10); blob(c, 250, 490, 12, '#76c167', 89); flowers(c, 250, 484, 90, 3, 8);
  }

  // ---- 四季暖房: glasshouse with a cupola
  function paintGlasshouse(c, m) {
    const R = rng(311), ruin = m === 'ruin';
    shadow(c, 164, 240, 134, 12);
    const frame = ruin ? '#8c8676' : '#f4f0e4', frameOl = ruin ? '#5f5a4e' : '#8f86a0';
    const bays = [50, 82, 114, 146, 178, 210, 242, 274];
    const top = 116, mid = 146, bot = 198, ridge = 60;
    const bx = (x) => 74 + ((x - 50) * 176) / 224;
    c.fillStyle = ruin ? '#56645a' : '#d3ebd2'; c.fillRect(50, top, 224, bot - top);
    poly(c, [50, top, 274, top, 250, ridge, 74, ridge]); c.fillStyle = ruin ? '#4b5a52' : '#c4e4e8'; c.fill();
    if (!ruin) {
      for (let i = 0; i < 5; i++) {
        const fx = 72 + i * 46 + R() * 8; c.strokeStyle = '#4f9a50'; c.lineWidth = 2;
        for (let k = -2; k <= 2; k++) { const ex = fx + k * 13, ey = 128 + Math.abs(k) * 9; c.beginPath(); c.moveTo(fx, 192); c.quadraticCurveTo(fx + k * 5, 152, ex, ey); c.stroke(); leaf(c, ex, ey, -Math.PI / 2 + k * 0.55, 11, k % 2 ? '#62b35d' : '#7cc46a'); }
      }
      for (let i = 0; i < 9; i++) blob(c, 62 + i * 26 + R() * 6, 188 - R() * 8, 12 + R() * 5, i % 3 ? '#76c167' : '#5eaa5e', 40 + i);
      flowers(c, 92, 180, 7, 6, 18); flowers(c, 206, 182, 8, 6, 18); flowers(c, 150, 174, 9, 4, 10);
      for (const hx of [98, 226]) {
        c.strokeStyle = '#6b5577'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(hx, mid); c.lineTo(hx, mid + 10); c.stroke();
        for (let k = 0; k < 3; k++) vine(c, hx - 4 + k * 4, mid + 15, hx - 7 + k * 7, mid + 30, hx + k, '#6fb563', '#ff8fab');
        ell(c, hx, mid + 14, 7, 4); c.fillStyle = '#d98c6a'; c.fill(); c.strokeStyle = '#9a5a40'; c.stroke(); blob(c, hx, mid + 10, 6, '#7cc46a', hx);
      }
    } else {
      for (let i = 0; i < 8; i++) blob(c, 60 + i * 30 + R() * 8, 184 - R() * 14, 15 + R() * 6, i % 2 ? '#4f7f4a' : '#5c8a4e', 80 + i);
      c.strokeStyle = '#8a6a4a'; c.lineWidth = 1.2;
      for (let i = 0; i < 10; i++) { const sx = 60 + R() * 210; c.beginPath(); c.moveTo(sx, 196); c.lineTo(sx + (R() - 0.5) * 10, 146 + R() * 30); c.stroke(); }
      blob(c, 120, 112, 18, '#5c8a4e', 91); blob(c, 220, 96, 15, '#4f7f4a', 92);
    }
    for (let i = 0; i < 7; i++) {
      if (i === 3) continue;
      const x0 = bays[i], x1 = bays[i + 1];
      for (const [y0, y1] of [[top, mid], [mid, bot]]) {
        if (ruin && R() > 0.3) { if (R() < 0.45) { poly(c, [x0 + 2, y0 + 2, x0 + 12 + R() * 12, y0 + 2, x0 + 2, y0 + 10 + R() * 14]); c.fillStyle = 'rgba(206,238,250,0.55)'; c.fill(); } continue; }
        glass(c, x0 + 1.5, y0 + 1.5, x1 - x0 - 3, y1 - y0 - 3, ruin ? 0.38 : 0.3);
        if (ruin) crack(c, x0 + 8, y0 + 8, 9, i * 7 + y0);
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = bays[i], b = bays[i + 1];
      if (ruin && R() > 0.28) continue;
      const q = [a, top, b, top, bx(b), ridge, bx(a), ridge];
      poly(c, q); c.fillStyle = ruin ? 'rgba(190,220,230,0.45)' : 'rgba(216,241,252,0.7)'; c.fill();
      c.save(); poly(c, q); c.clip(); c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath(); c.moveTo(a + 6, top); c.lineTo(a + 13, top); c.lineTo(bx(a) + 19, ridge); c.lineTo(bx(a) + 12, ridge); c.fill(); c.restore();
    }
    const bar = (x0, y0, x1, y1, w = 3) => { c.strokeStyle = frameOl; c.lineWidth = w + 1.6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.strokeStyle = frame; c.lineWidth = w; c.stroke(); };
    for (let i = 0; i < bays.length; i++) {
      const x = bays[i];
      if (ruin && (i === 2 || i === 5)) { bar(x, bot, x, mid + 10); bar(bx(x), ridge, bx(x) + 7, ridge + 24, 2.4); continue; }
      bar(x, bot, x, top); bar(x, top, bx(x), ridge, 2.6);
    }
    bar(50, top, 274, top, 3.4); bar(50, mid, 274, mid, 2.4);
    if (!ruin) { bar(74, ridge, 250, ridge, 3.4); bar(62, top - 19, 262, top - 19, 2); bar(68, top - 38, 256, top - 38, 2); }
    else { bar(74, ridge, 160, ridge, 3.4); bar(196, ridge + 6, 250, ridge, 3); bar(62, top - 19, 150, top - 19, 2); bar(196, top - 38, 256, top - 38, 2); bar(160, top - 30, 214, top - 4, 2.2); }
    if (!ruin) {
      for (let x = 80; x <= 244; x += 12) { c.fillStyle = '#5d8f7a'; c.beginPath(); c.moveTo(x, ridge); c.lineTo(x - 2.5, ridge - 5); c.lineTo(x, ridge - 9); c.lineTo(x + 2.5, ridge - 5); c.closePath(); c.fill(); }
      block(c, 142, 32, 40, 28, '#f4f0e4', 2); glass(c, 146, 36, 14, 20, 0.6); glass(c, 164, 36, 14, 20, 0.6);
      poly(c, [138, 33, 186, 33, 162, 14]); c.fillStyle = '#6fb7a4'; c.fill(); c.strokeStyle = '#3f7d6c'; c.lineWidth = 1.3; c.stroke();
      c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(162, 11, 3, 0, TAU); c.fill(); c.strokeStyle = '#b8862e'; c.stroke();
    } else {
      c.save(); c.translate(164, 52); c.rotate(-0.24);
      block(c, -20, -16, 40, 24, '#8c8676', 2); c.fillStyle = '#3f4a44'; c.fillRect(-16, -12, 14, 16);
      poly(c, [-24, -15, 10, -15, -6, -30]); c.fillStyle = '#7d8f86'; c.fill(); c.strokeStyle = '#4f5a54'; c.lineWidth = 1.2; c.stroke();
      c.restore();
    }
    const brick = ruin ? '#c4a892' : '#dc9b7c';
    block(c, 46, bot, 232, 40, brick, 2);
    c.strokeStyle = sh(brick, 0.25); c.lineWidth = 1;
    for (let r = 0; r < 4; r++) {
      const y = bot + 3 + r * 9; c.beginPath(); c.moveTo(48, y + 9); c.lineTo(276, y + 9); c.stroke();
      for (let x = 48 + (r % 2) * 9; x < 276; x += 18) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 9); c.stroke(); }
    }
    if (ruin) for (let i = 0; i < 6; i++) { const gx = 56 + R() * 200, gy = bot + 6 + R() * 24; c.fillStyle = '#7a6658'; c.fillRect(gx, gy, 9, 6); c.fillStyle = '#8fb06a'; ell(c, gx + R() * 8, gy + 8, 6, 3); c.fill(); }
    block(c, 42, bot - 6, 240, 9, ruin ? '#d8cdb8' : '#f1e6cf', 3);
    if (!ruin) {
      block(c, 148, 138, 28, 100, '#f4f0e4', 3); glass(c, 152, 142, 20, 42, 0.55); glass(c, 152, 188, 20, 46, 0.5);
      c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(170, 192, 1.8, 0, TAU); c.fill();
      textPlate(c, '四季暖房', 162, 126, 9, '#5d8f7a', '#fff8e4');
      block(c, 138, 236, 48, 6, '#e3d6bd', 2);
      vine(c, 48, 236, 54, 126, 610, '#5e9e55', '#ff8fab'); vine(c, 276, 236, 268, 122, 611, '#5e9e55', '#ffd166');
      pot(c, 128, 244, '#e08a6a', 501, 1); pot(c, 196, 244, '#d98c6a', 502, 2);
      c.save(); c.translate(214, 244); block(c, -8, -12, 14, 12, '#7cb7d9', 4); c.strokeStyle = '#4f86a8'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -9); c.lineTo(13, -15); c.stroke(); c.restore();
    } else {
      c.save(); c.translate(150, 238); c.rotate(-0.12); block(c, 0, -94, 26, 94, '#7d7a6a', 2); c.fillStyle = '#4a554d'; c.fillRect(4, -88, 18, 38); c.restore();
      plank(c, 138, 170, 52, 7, '#a98a62'); c.save(); c.translate(164, 200); c.rotate(0.5); plank(c, -26, -3, 52, 7, '#b0916a'); c.restore();
      vine(c, 50, 236, 110, 70, 620, '#4f8a48'); vine(c, 272, 236, 230, 64, 621, '#4f8a48'); vine(c, 200, 238, 186, 120, 622, '#558f4c');
      blob(c, 58, 214, 16, '#5c8a4e', 623); blob(c, 264, 220, 14, '#4f7f4a', 624);
      weeds(c, 100, 242, 625, 7); weeds(c, 230, 243, 626, 6);
      shards(c, 120, 248, 627, 5); shards(c, 214, 249, 628, 4);
    }
  }

  // ---- 珍藏回廊: colonnaded gallery
  const COLS = [700, 750, 800, 850, 900];
  function paintGallery(c, m) {
    const R = rng(733), ruin = m === 'ruin';
    const stone = ruin ? '#dcd2c2' : '#f2eadb', roof = ruin ? '#b48a76' : '#e0896a';
    shadow(c, 802, 242, 138, 12);
    block(c, 670, 232, 262, 12, sh(stone, -0.1), 3); block(c, 678, 222, 246, 12, sh(stone, -0.04), 3);
    // roof planes behind the pediment
    poly(c, [684, 106, 800, 50, 800, 30, 694, 80]); c.fillStyle = sh(roof, 0.08); c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.3; c.stroke();
    if (!ruin) { poly(c, [916, 106, 800, 50, 800, 30, 906, 80]); c.fillStyle = sh(roof, -0.1); c.fill(); c.stroke(); }
    else { c.strokeStyle = '#7d5a3e'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(806 + i * 20, 48 + i * 9); c.lineTo(812 + i * 18, 32 + i * 8); c.stroke(); } }
    c.strokeStyle = sh(roof, -0.25); c.lineWidth = 0.9;
    for (let i = 1; i < 5; i++) { const t = i / 5; c.beginPath(); c.moveTo(lerp(684, 800, t), lerp(106, 50, t)); c.lineTo(lerp(694, 800, t), lerp(80, 30, t)); c.stroke(); if (!ruin) { c.beginPath(); c.moveTo(lerp(916, 800, t), lerp(106, 50, t)); c.lineTo(lerp(906, 800, t), lerp(80, 30, t)); c.stroke(); } }
    // back wall + openings
    block(c, 690, 118, 220, 106, sh(stone, -0.04), 2, true);
    for (let i = 0; i < 4; i++) {
      const x0 = COLS[i] + 9, x1 = COLS[i + 1] - 9, cx = (x0 + x1) / 2, r = (x1 - x0) / 2;
      c.beginPath(); c.moveTo(x0, 222); c.lineTo(x0, 148); c.arc(cx, 148, r, Math.PI, TAU); c.lineTo(x1, 222); c.closePath();
      c.fillStyle = ruin ? '#7d6e68' : '#c99f7b'; c.fill(); c.strokeStyle = sh(stone, -0.4); c.lineWidth = 1.2; c.stroke();
      if (!ruin) {
        c.save(); c.clip(); c.fillStyle = 'rgba(255,224,170,0.45)'; c.fillRect(x0, 128, x1 - x0, 30); c.restore();
        block(c, cx - 9, 200, 18, 22, '#efe3cc', 1.5);
        const kind = i % 4;
        if (kind === 0) { ell(c, cx, 188, 7, 11); c.fillStyle = '#7cc6c0'; c.fill(); c.strokeStyle = '#3f7d78'; c.stroke(); c.fillStyle = '#f6c65b'; c.fillRect(cx - 7, 186, 14, 2); }
        else if (kind === 1) { block(c, cx - 11, 160, 22, 18, '#c8a060', 2); c.fillStyle = '#8fd0ff'; c.fillRect(cx - 8, 163, 16, 12); c.fillStyle = '#5fa85a'; c.beginPath(); c.moveTo(cx - 8, 175); c.lineTo(cx - 2, 168); c.lineTo(cx + 3, 172); c.lineTo(cx + 8, 166); c.lineTo(cx + 8, 175); c.fill(); }
        else if (kind === 2) { poly(c, [cx - 7, 199, cx, 180, cx + 7, 199]); c.fillStyle = '#b49cf0'; c.fill(); c.strokeStyle = '#6f5aa8'; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(cx - 2, 186, 2, 8); }
        else { ell(c, cx, 190, 10, 6); c.fillStyle = '#f19a7e'; c.fill(); c.strokeStyle = '#a85a48'; c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + 5, 189, 1.4, 0, TAU); c.fill(); poly(c, [cx - 10, 190, cx - 16, 185, cx - 16, 195]); c.fillStyle = '#f19a7e'; c.fill(); }
      } else {
        block(c, cx - 9, 204, 18, 18, '#cfc3ad', 1.5);
      }
    }
    // entablature
    block(c, 682, 104, 236, 18, stone, 2);
    c.fillStyle = sh(stone, -0.2); for (let x = 688; x < 914; x += 8) c.fillRect(x, 118, 4, 3);
    // pediment
    if (!ruin) { poly(c, [682, 106, 800, 48, 918, 106]); c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.3; c.stroke(); }
    else { poly(c, [682, 106, 800, 48, 836, 66, 828, 78, 846, 86, 840, 106]); c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.3; c.stroke(); }
    poly(c, [700, 100, 800, 58, 900, 100]); c.strokeStyle = sh(stone, -0.18); c.lineWidth = 1; c.stroke();
    if (!ruin) {
      c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(800, 84, 10, 0, TAU); c.fill(); c.strokeStyle = '#b8862e'; c.lineWidth = 1.3; c.stroke();
      c.fillStyle = '#fff3c4'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * TAU, rr2 = k % 2 ? 3 : 7; c.lineTo(800 + Math.cos(a) * rr2, 84 + Math.sin(a) * rr2); } c.closePath(); c.fill();
      textPlate(c, '珍藏回廊', 800, 113, 9, '#b8862e', '#fff8e4');
    } else { crack(c, 760, 80, 12, 9); crack(c, 700, 112, 10, 10); }
    // columns
    for (let i = 0; i < COLS.length; i++) {
      const x = COLS[i];
      block(c, x - 11, 214, 22, 9, sh(stone, -0.02), 2);
      if (ruin && i === 1) { poly(c, [x - 7, 214, x - 7, 168, x - 2, 162, x + 2, 170, x + 7, 164, x + 7, 214]); c.fillStyle = stone; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.2; c.stroke(); continue; }
      if (ruin && i === 3) continue;
      block(c, x - 7, 128, 14, 88, stone, 2);
      c.strokeStyle = sh(stone, -0.16); c.lineWidth = 1; for (const dx of [-3, 0, 3]) { c.beginPath(); c.moveTo(x + dx, 132); c.lineTo(x + dx, 212); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x - 6, 130, 2, 84);
      block(c, x - 11, 121, 22, 9, sh(stone, 0.06), 2);
    }
    if (ruin) {
      for (const [dx, dy, a] of [[738, 250, 0.2], [858, 248, -0.3], [880, 254, 0.1]]) { c.save(); c.translate(dx, dy); c.rotate(a); block(c, -14, -7, 28, 13, stone, 6); ell(c, 14, -0.5, 4, 6.5); c.fillStyle = sh(stone, -0.12); c.fill(); c.restore(); }
      for (const x of [700, 800, 900]) vine(c, x - 4, 216, x + 6, 132, x, '#4f8a48');
      rubble(c, 760, 236, 741, 6, stone, 50); weeds(c, 690, 244, 742, 6); weeds(c, 910, 244, 743, 6); weeds(c, 820, 242, 744, 4);
      c.save(); c.translate(906, 226); c.rotate(-0.5); block(c, -24, -6, 48, 12, '#a98a62', 2); c.restore();
    } else {
      // banners
      for (const [x, col] of [[725, '#7cc6c0'], [875, '#f19a7e']]) {
        poly(c, [x - 9, 122, x + 9, 122, x + 9, 168, x, 176, x - 9, 168]); c.fillStyle = col; c.fill(); c.strokeStyle = sh(col, -0.42); c.lineWidth = 1.2; c.stroke();
        c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(x, 140, 3.5, 0, TAU); c.fill();
      }
      pot(c, 676, 248, '#cfc3ad', 745, 3); pot(c, 926, 248, '#cfc3ad', 746, 3);
      vine(c, 692, 222, 694, 128, 747, '#5e9e55', '#ff8fab'); vine(c, 910, 222, 906, 130, 748, '#5e9e55', '#b8a1ff');
    }
  }

  // ---- 百籽阁: timber-framed seed loft
  function paintSeedloft(c, m) {
    const ruin = m === 'ruin';
    const plaster = ruin ? '#e2d6be' : '#f6ead3', timber = ruin ? '#7f6048' : '#9b6b45', roof = ruin ? '#c4a26a' : '#e7b75a', shut = ruin ? '#9aa39a' : '#7bb38a';
    shadow(c, 804, 500, 118, 11);
    // ground floor
    block(c, 708, 404, 184, 94, plaster, 2);
    c.fillStyle = timber;
    for (const x of [708, 754, 846, 886]) c.fillRect(x, 404, 6, 94);
    c.fillRect(708, 404, 184, 6); c.fillRect(708, 450, 184, 5); c.fillRect(708, 492, 184, 6);
    c.strokeStyle = timber; c.lineWidth = 4; c.beginPath(); c.moveTo(714, 452); c.lineTo(752, 410); c.moveTo(852, 410); c.lineTo(884, 452); c.stroke();
    // windows
    for (const wx of [722, 858]) {
      block(c, wx, 418, 26, 26, ruin ? '#5a4a40' : '#ffe9b0', 2);
      if (!ruin) { c.fillStyle = '#bfe6f5'; c.fillRect(wx + 3, 421, 20, 20); c.strokeStyle = '#9b6b45'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(wx + 13, 421); c.lineTo(wx + 13, 441); c.moveTo(wx + 3, 431); c.lineTo(wx + 23, 431); c.stroke();
        block(c, wx - 10, 416, 9, 30, shut, 1.5); block(c, wx + 27, 416, 9, 30, shut, 1.5);
        block(c, wx - 4, 444, 34, 7, '#b07a4f', 1.5); flowers(c, wx + 13, 442, wx, 4, 10);
        for (let k = 0; k < 3; k++) { const jc = ['#f28a5b', '#7cc6c0', '#b49cf0'][k]; block(c, wx + 4 + k * 7, 436 - (k % 2) * 2, 5, 7, jc, 1.5); }
      } else {
        plank(c, wx - 3, 424, 32, 5, '#a98a62'); plank(c, wx - 3, 434, 32, 5, '#b0916a');
        c.save(); c.translate(wx + 27, 416); c.rotate(0.35); block(c, 0, 0, 9, 30, shut, 1.5); c.restore();
      }
    }
    // door
    if (!ruin) {
      block(c, 776, 432, 48, 66, '#5b4636', 3);
      c.fillStyle = '#7b5d45'; for (let y = 440; y < 490; y += 12) c.fillRect(780, y, 40, 2);
      for (let k = 0; k < 5; k++) { const jc = PETAL[k % PETAL.length]; block(c, 783 + k * 8, 446, 6, 8, jc, 1.5); block(c, 783 + k * 8, 470, 6, 8, PETAL[(k + 2) % 6], 1.5); }
      poly(c, [770, 432, 776, 434, 776, 498, 770, 500]); c.fillStyle = '#b07a4f'; c.fill(); c.strokeStyle = '#6b4a2c'; c.lineWidth = 1.1; c.stroke();
      poly(c, [830, 432, 824, 434, 824, 498, 830, 500]); c.fill(); c.stroke();
      textPlate(c, '百籽阁', 800, 422, 9, '#7a4f2e', '#ffe9b0');
      materials(c, 760, 504, 81, 2); materials(c, 842, 504, 82, 2);
    } else {
      block(c, 778, 434, 44, 64, '#8a6a50', 3);
      c.save(); c.translate(800, 466); c.rotate(0.6); plank(c, -30, -3, 60, 7, '#a98a62'); c.rotate(-1.2); plank(c, -30, -3, 60, 7, '#b0916a'); c.restore();
    }
    // upper floor
    block(c, 700, 342, 200, 66, plaster, 2);
    c.fillStyle = timber; c.fillRect(700, 342, 200, 5); c.fillRect(700, 402, 200, 6);
    for (const x of [700, 740, 854, 894]) c.fillRect(x, 342, 6, 66);
    c.beginPath(); c.arc(800, 374, 15, 0, TAU); c.fillStyle = timber; c.fill();
    c.beginPath(); c.arc(800, 374, 11.5, 0, TAU); c.fillStyle = ruin ? '#4f4038' : '#ffe9b0'; c.fill();
    if (!ruin) { c.strokeStyle = timber; c.lineWidth = 2; c.beginPath(); c.moveTo(800, 363); c.lineTo(800, 385); c.moveTo(789, 374); c.lineTo(811, 374); c.stroke(); }
    else crack(c, 795, 368, 8, 11);
    for (const wx of [716, 866]) block(c, wx, 356, 18, 22, ruin ? '#4f4038' : '#bfe6f5', 2);
    if (!ruin) for (const [x, col] of [[714, '#f2d13a'], [724, '#f2d13a'], [734, '#e8b03b']]) { c.strokeStyle = '#6b8f3a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x, 408); c.lineTo(x, 412); c.stroke(); ell(c, x, 420, 3.5, 8); c.fillStyle = col; c.fill(); c.strokeStyle = sh(col, -0.42); c.stroke(); }
    if (!ruin) for (const x of [866, 876, 886]) { c.strokeStyle = '#6b5577'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, 408); c.lineTo(x, 414); c.stroke(); blob(c, x, 419, 4, '#7cb05a', x); }
    // roof
    poly(c, [690, 346, 800, 282, 910, 346]); c.fillStyle = roof; c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.4; c.stroke();
    c.save(); poly(c, [690, 346, 800, 282, 910, 346]); c.clip();
    for (let r = 0; r < 7; r++) {
      const y = 296 + r * 8;
      for (let x = 690 + (r % 2) * 6; x < 910; x += 12) { c.beginPath(); c.arc(x, y, 6, 0, Math.PI); c.strokeStyle = sh(roof, -0.25); c.lineWidth = 1; c.stroke(); }
    }
    c.fillStyle = 'rgba(255,255,255,0.18)'; poly(c, [690, 346, 800, 282, 760, 346]); c.fill();
    if (ruin) { c.fillStyle = '#4f4038'; ell(c, 846, 322, 16, 8); c.fill(); ell(c, 760, 334, 10, 5); c.fill(); c.strokeStyle = '#7d5a3e'; c.lineWidth = 2; c.beginPath(); c.moveTo(834, 318); c.lineTo(858, 326); c.moveTo(752, 333); c.lineTo(768, 335); c.stroke(); }
    c.restore();
    // cupola + hoist
    block(c, 788, 270, 24, 20, plaster, 2); c.fillStyle = '#4f4038'; c.fillRect(795, 276, 10, 10);
    poly(c, [784, 272, 800, 258, 816, 272]); c.fillStyle = sh(roof, -0.1); c.fill(); c.strokeStyle = sh(roof, -0.45); c.lineWidth = 1.2; c.stroke();
    if (!ruin) { c.fillStyle = '#c99a62'; ell(c, 800, 252, 3, 5); c.fill(); c.strokeStyle = '#8e5f3a'; c.stroke(); }
    if (!ruin) { block(c, 880, 336, 30, 6, timber, 1.5); c.strokeStyle = '#8e7a62'; c.lineWidth = 1; c.beginPath(); c.moveTo(906, 342); c.lineTo(906, 384); c.stroke(); ell(c, 906, 392, 7, 8); c.fillStyle = '#ead6ab'; c.fill(); c.strokeStyle = '#a88a5c'; c.stroke(); }
    else { c.save(); c.translate(882, 338); c.rotate(0.7); block(c, 0, -3, 20, 6, timber, 1.5); c.restore(); c.strokeStyle = '#8e7a62'; c.lineWidth = 1; c.beginPath(); c.moveTo(896, 350); c.quadraticCurveTo(900, 380, 894, 400); c.stroke(); }
    if (ruin) {
      for (let i = 0; i < 4; i++) { const mx = 716 + i * 46, my = 500 + (i % 2) * 6; c.fillStyle = '#efe3cc'; c.fillRect(mx - 1, my - 6, 2.4, 6); ell(c, mx, my - 7, 5, 3); c.fillStyle = '#e0553f'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(mx - 2, my - 8, 1, 0, TAU); c.fill(); }
      shards(c, 860, 508, 83, 4); weeds(c, 712, 504, 84, 7); weeds(c, 892, 504, 85, 6);
      vine(c, 708, 498, 720, 350, 86, '#4f8a48'); vine(c, 892, 498, 880, 360, 87, '#4f8a48');
    } else {
      pot(c, 700, 508, '#e08a6a', 88, 1); pot(c, 904, 508, '#d98c6a', 89, 0);
    }
  }

  // ---- 望星穹顶: observatory dome (the big telescope is drawn live)
  const DOME = { cx: 480, cy: 102, rx: 116, ry: 94 };
  function paintDome(c, m) {
    const R = rng(977), ruin = m === 'ruin';
    const stone = ruin ? '#dcd2c0' : '#efe6d4', cu = ruin ? '#8ea69c' : '#7cc2b4';
    shadow(c, 482, 214, 132, 12);
    // terrace + steps
    ell(c, 480, 216, 118, 14); c.fillStyle = sh(stone, -0.16); c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.2; c.stroke();
    ell(c, 480, 212, 118, 14); c.fillStyle = sh(stone, -0.04); c.fill(); c.stroke();
    // drum
    const gd = c.createLinearGradient(370, 0, 590, 0); gd.addColorStop(0, sh(stone, 0.12)); gd.addColorStop(0.55, stone); gd.addColorStop(1, sh(stone, -0.16));
    c.fillStyle = gd; c.beginPath(); c.moveTo(370, 104); c.lineTo(590, 104); c.lineTo(590, 202); c.ellipse(480, 202, 110, 10, 0, 0, Math.PI); c.closePath(); c.fill();
    c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.3; c.stroke();
    c.strokeStyle = sh(stone, -0.14); c.lineWidth = 1;
    for (let y = 124; y < 200; y += 16) { c.beginPath(); c.ellipse(480, y, 110, 6, 0, 0.15, Math.PI - 0.15); c.stroke(); }
    // windows
    for (const wx of [402, 558]) {
      c.beginPath(); c.moveTo(wx - 9, 168); c.lineTo(wx - 9, 140); c.arc(wx, 140, 9, Math.PI, TAU); c.lineTo(wx + 9, 168); c.closePath();
      c.fillStyle = ruin ? '#4f4560' : '#3d4a7a'; c.fill(); c.strokeStyle = sh(stone, -0.42); c.lineWidth = 1.2; c.stroke();
      if (!ruin) { c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(wx + 2, 144, 1.2, 0, TAU); c.arc(wx - 3, 152, 1, 0, TAU); c.fill(); }
    }
    // cornice
    block(c, 362, 96, 236, 12, sh(stone, 0.06), 3);
    // dome
    if (!ruin) {
      const g = c.createLinearGradient(380, 20, 580, 110); g.addColorStop(0, sh(cu, 0.35)); g.addColorStop(0.5, cu); g.addColorStop(1, sh(cu, -0.25));
      c.beginPath(); c.ellipse(DOME.cx, DOME.cy, DOME.rx, DOME.ry, 0, Math.PI, TAU); c.closePath(); c.fillStyle = g; c.fill();
      c.strokeStyle = sh(cu, -0.45); c.lineWidth = 1.5; c.stroke();
    } else {
      c.beginPath(); c.ellipse(DOME.cx, DOME.cy, DOME.rx, DOME.ry, 0, Math.PI, TAU); c.closePath(); c.fillStyle = 'rgba(56,48,74,0.42)'; c.fill();
      // a few surviving panels
      for (let i = -3; i < 3; i++) for (let j = 0; j < 3; j++) {
        if (R() > 0.38) continue;
        const a0 = (i / 4) * (Math.PI / 2), a1 = ((i + 1) / 4) * (Math.PI / 2), t0 = (j / 3) * (Math.PI / 2), t1 = ((j + 1) / 3) * (Math.PI / 2);
        const P = (a, t) => [DOME.cx + DOME.rx * Math.sin(a) * Math.cos(t), DOME.cy - DOME.ry * Math.sin(t) * 0.98 - 0];
        const p = [P(a0, t0), P(a1, t0), P(a1, t1), P(a0, t1)];
        poly(c, [p[0][0], p[0][1], p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]]);
        c.fillStyle = sh(cu, (R() - 0.5) * 0.2); c.fill(); c.strokeStyle = sh(cu, -0.45); c.lineWidth = 1; c.stroke();
      }
    }
    // ribs
    c.strokeStyle = ruin ? '#8a6f58' : sh(cu, -0.32); c.lineWidth = ruin ? 2.2 : 1.6;
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const rx = Math.abs(DOME.rx * Math.sin((k / 4) * (Math.PI / 2)));
      c.beginPath();
      if (ruin && (k === 2 || k === -1)) { if (k > 0) c.ellipse(DOME.cx, DOME.cy, rx, DOME.ry, 0, -0.7, 0); else c.ellipse(DOME.cx, DOME.cy, rx, DOME.ry, 0, Math.PI, Math.PI + 0.9); }
      else if (k > 0) c.ellipse(DOME.cx, DOME.cy, rx, DOME.ry, 0, -Math.PI / 2, 0); else c.ellipse(DOME.cx, DOME.cy, rx, DOME.ry, 0, Math.PI, Math.PI * 1.5);
      c.stroke();
    }
    for (const t of [0.35, 0.7]) { const y = DOME.cy - DOME.ry * Math.sin(t * (Math.PI / 2)), rx = DOME.rx * Math.cos(t * (Math.PI / 2)); c.beginPath(); c.ellipse(DOME.cx, y, rx, rx * 0.16, 0, ruin ? 0.4 : 0, ruin ? 2.1 : Math.PI); c.stroke(); }
    if (!ruin) {
      // slit + stars on the panels
      c.beginPath(); c.moveTo(DOME.cx - 9, DOME.cy - 1); c.lineTo(DOME.cx - 9, DOME.cy - DOME.ry + 6); c.quadraticCurveTo(DOME.cx, DOME.cy - DOME.ry - 2, DOME.cx + 9, DOME.cy - DOME.ry + 6); c.lineTo(DOME.cx + 9, DOME.cy - 1); c.closePath();
      c.fillStyle = '#2b2f63'; c.fill(); c.strokeStyle = sh(cu, -0.5); c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#fff3c4'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(DOME.cx - 4 + R() * 8, DOME.cy - 20 - R() * 60, 0.9, 0, TAU); c.fill(); }
      c.fillStyle = '#f6d77a'; for (let i = 0; i < 16; i++) { const a = (R() - 0.5) * 2.6, t = 0.15 + R() * 0.75; const x = DOME.cx + DOME.rx * Math.sin(a * 0.6) * Math.cos(t * 1.4), y = DOME.cy - DOME.ry * Math.sin(t * 1.4) * 0.95; if (Math.abs(x - DOME.cx) < 13) continue; c.beginPath(); c.arc(x, y, 1.3, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(DOME.cx - 52, DOME.cy - 52, 26, 12, -0.7, 0, TAU); c.fill();
      c.fillStyle = '#f6c65b'; c.beginPath(); c.arc(DOME.cx, 6, 4, 0, TAU); c.fill(); c.strokeStyle = '#b8862e'; c.lineWidth = 1.2; c.stroke();
    } else {
      c.save(); c.translate(452, 86); c.rotate(0.5); block(c, -30, -5, 60, 10, '#9a8466', 4); ell(c, 30, 0, 5, 7); c.fillStyle = '#6f5e48'; c.fill(); c.restore();
      vine(c, 374, 200, 392, 104, 991, '#4f8a48'); vine(c, 586, 200, 570, 110, 992, '#4f8a48'); vine(c, 520, 200, 540, 140, 993, '#558f4c');
      crack(c, 430, 130, 10, 994); crack(c, 540, 172, 12, 995);
    }
    // door
    c.beginPath(); c.moveTo(463, 204); c.lineTo(463, 166); c.arc(480, 166, 17, Math.PI, TAU); c.lineTo(497, 204); c.closePath();
    c.fillStyle = ruin ? '#7d6a58' : '#9b6b45'; c.fill(); c.strokeStyle = '#5b3e2a'; c.lineWidth = 1.4; c.stroke();
    if (!ruin) {
      c.strokeStyle = '#7b5236'; c.lineWidth = 1; c.beginPath(); c.moveTo(480, 152); c.lineTo(480, 204); c.stroke();
      c.fillStyle = '#ffe9b0'; c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * TAU, r2 = k % 2 ? 2.2 : 5; c.lineTo(480 + Math.cos(a) * r2, 168 + Math.sin(a) * r2); } c.closePath(); c.fill();
      textPlate(c, '望星穹顶', 480, 128, 9, '#4f6aa8', '#fff8e4');
      pot(c, 444, 214, '#b49cf0', 996, 1); pot(c, 516, 214, '#b49cf0', 997, 1);
    } else {
      plank(c, 456, 172, 48, 7, '#a98a62'); plank(c, 456, 188, 48, 7, '#b0916a');
      rubble(c, 410, 214, 998, 6, stone, 50); rubble(c, 560, 214, 999, 5, stone, 40); weeds(c, 382, 218, 1000, 6); weeds(c, 584, 218, 1001, 6);
    }
  }
  const PAINT = { portico: paintPortico, windbell: paintWindbell, glasshouse: paintGlasshouse, gallery: paintGallery, seedloft: paintSeedloft, dome: paintDome };
  function paintWing(c, id, m) {
    const site = SITES[id];
    if (m !== 'scaffold') { PAINT[id](c, m); return; }
    PAINT[id](c, 'done');
    c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(246,238,222,0.5)'; c.fillRect(site.x, site.y, site.w, (site.base - site.y) * 0.55); c.restore();
    const s = site.scaf;
    scaffold(c, s[0], s[1], s[2], s[3], hash(id.length * 17, 3));
    for (const [mx, my, k] of site.mats) materials(c, mx, my, mx * 7 + my, k);
  }

  // @@PART3@@
}
