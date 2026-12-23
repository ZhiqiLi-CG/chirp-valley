// 啾啾谷 · 议事厅 (hall): scene `hall`, residents (NPCs) across the valley, friendship & gifts,
// quest system `game.quests`, quest log 📜, daily request board, library corner. All content original.
export default function install(game) {
  const T = 32, PW = 18 * T, PH = 12 * T;

  // ------------------------------------------------------------------ small helpers
  const toast = (t, icon) => { try { game.ui?.toast?.(t, icon ? { icon } : undefined); } catch (_) { /* ignore */ } };
  const sfx = (n) => { try { game.audio?.sfx?.(n); } catch (_) { /* ignore */ } };
  const say = (o) => {
    try { return Promise.resolve(game.ui?.dialog?.(o)); } catch (_) { return Promise.resolve(undefined); }
  };
  const save = () => { try { game.save?.(); } catch (_) { /* ignore */ } };
  const day = () => game.state?.time?.day ?? 1;
  const level = () => game.state?.level ?? 1;
  function phase() {
    const p = game.clock?.phase?.();
    if (p) return p;
    const m = game.state?.time?.minutes ?? 480;
    return m < 300 ? 'night' : m < 660 ? 'morning' : m < 1020 ? 'day' : m < 1200 ? 'evening' : 'night';
  }
  const weather = () => game.clock?.weather?.() || 'sunny';
  function hashN(a, b) {
    let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f);
    return (h ^ (h >>> 13)) >>> 0;
  }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = String(text);
    return e;
  }
  function emoji(c, e, x, y, size) {
    if (game.art?.drawEmoji) { try { game.art.drawEmoji(c, e, x, y, size); return; } catch (_) { /* fall through */ } }
    c.font = size + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y);
  }

  // ------------------------------------------------------------------ persisted state
  const mkDefaults = () => ({
    friend: {}, talkDay: {}, giftDay: {}, rewarded: {}, met: {}, known: {},
    quests: {}, seen: {}, ann: {}, books: {}, board: { day: 0, reqs: [] }, started: false, visited: false,
  });
  const OBJ_KEYS = ['friend', 'talkDay', 'giftDay', 'rewarded', 'met', 'known', 'quests', 'seen', 'ann', 'books'];
  let stRef = null;
  function S() {
    const cur = game.state?.mods?.hall;
    if (cur && cur === stRef) return stRef;
    stRef = game.mod?.('hall', mkDefaults()) || stRef || mkDefaults();
    for (const k of OBJ_KEYS) if (!stRef[k] || typeof stRef[k] !== 'object') stRef[k] = {};
    if (!stRef.board || typeof stRef.board !== 'object') stRef.board = { day: 0, reqs: [] };
    return stRef;
  }

  // ------------------------------------------------------------------ wearables for residents
  const WEAR = {
    hall_tophat(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 2 * s;
      c.fillStyle = '#2b2d42'; c.beginPath(); c.ellipse(x, y, 12 * s, 3 * s, 0, 0, 7); c.fill();
      c.fillRect(x - 7 * s, y - 15 * s, 14 * s, 15 * s);
      c.fillStyle = '#c1121f'; c.fillRect(x - 7 * s, y - 5 * s, 14 * s, 3 * s);
    },
    hall_strawhat(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 3 * s;
      c.fillStyle = '#e9c46a'; c.beginPath(); c.ellipse(x, y, 16 * s, 4 * s, 0, 0, 7); c.fill();
      c.beginPath(); c.ellipse(x, y - 1 * s, 8 * s, 7 * s, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#e76f51'; c.fillRect(x - 8 * s, y - 4 * s, 16 * s, 2.5 * s);
    },
    hall_mailcap(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 3 * s;
      const vx = a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : 0;
      c.fillStyle = '#2a9d8f'; c.beginPath(); c.ellipse(x, y, 10 * s, 8 * s, 0, Math.PI, 0); c.fill();
      if (a.dir !== 'up') { c.fillStyle = '#1f7a6f'; c.beginPath(); c.ellipse(x + vx * 7 * s, y, 9 * s, 2.5 * s, 0, 0, 7); c.fill(); }
      c.fillStyle = '#ffd166'; c.fillRect(x - 3 * s, y - 6.5 * s, 6 * s, 4 * s);
    },
    hall_cap(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 3 * s;
      const vx = a.dir === 'left' ? -1 : a.dir === 'right' ? 1 : 0;
      c.fillStyle = '#457b9d'; c.beginPath(); c.ellipse(x, y, 10 * s, 8 * s, 0, Math.PI, 0); c.fill();
      if (a.dir !== 'up') { c.fillStyle = '#35607a'; c.beginPath(); c.ellipse(x + vx * 8 * s, y, 8 * s, 2.5 * s, 0, 0, 7); c.fill(); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x, y - 8 * s, 1.6 * s, 0, 7); c.fill();
    },
    hall_bandana(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 5 * s;
      c.fillStyle = '#e63946'; c.beginPath(); c.ellipse(x, y, 11 * s, 6 * s, 0, Math.PI, 0); c.fill();
      c.beginPath(); c.moveTo(x + 9 * s, y - 2 * s); c.lineTo(x + 15 * s, y - 5 * s); c.lineTo(x + 14 * s, y + 2 * s); c.closePath(); c.fill();
      c.fillStyle = '#fff'; for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(x + i * 5 * s, y - 3 * s, 1 * s, 0, 7); c.fill(); }
    },
    hall_helmet(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 4 * s;
      c.fillStyle = '#ffb703'; c.beginPath(); c.ellipse(x, y, 11 * s, 9 * s, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#e09a00'; c.fillRect(x - 12 * s, y - 1 * s, 24 * s, 2.5 * s);
      if (a.dir !== 'up') {
        c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(x, y - 5 * s, 2.6 * s, 0, 7); c.fill();
        c.strokeStyle = 'rgba(255,240,150,.6)'; c.lineWidth = 1.5 * s; c.beginPath(); c.arc(x, y - 5 * s, 4.2 * s, 0, 7); c.stroke();
      }
    },
    hall_bucket(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 3 * s;
      c.fillStyle = '#8ecae6'; c.beginPath();
      c.moveTo(x - 7 * s, y - 9 * s); c.lineTo(x + 7 * s, y - 9 * s); c.lineTo(x + 13 * s, y + 1 * s); c.lineTo(x - 13 * s, y + 1 * s);
      c.closePath(); c.fill();
      c.fillStyle = '#219ebc'; c.fillRect(x - 9 * s, y - 4 * s, 18 * s, 2 * s);
    },
    hall_beret(c, a) {
      const s = a.headR / 14, x = a.x + 2 * s, y = a.y + 1 * s;
      c.fillStyle = '#9d0208'; c.beginPath(); c.ellipse(x, y, 11 * s, 5 * s, -0.2, 0, 7); c.fill();
      c.beginPath(); c.arc(x + 1 * s, y - 5 * s, 1.6 * s, 0, 7); c.fill();
    },
    hall_chefhat(c, a) {
      const s = a.headR / 14, x = a.x, y = a.y + 2 * s;
      c.fillStyle = '#ffffff'; c.strokeStyle = '#d9d9d9'; c.lineWidth = 1;
      c.fillRect(x - 7 * s, y - 6 * s, 14 * s, 7 * s);
      c.beginPath(); c.arc(x - 5 * s, y - 9 * s, 5 * s, 0, 7); c.arc(x + 5 * s, y - 9 * s, 5 * s, 0, 7); c.fill();
      c.beginPath(); c.arc(x, y - 12 * s, 6 * s, 0, 7); c.fill(); c.stroke();
    },
    hall_glasses(c, a) {
      if (a.dir === 'up') return;
      const s = a.headR / 14, off = a.dir === 'left' ? -3 * s : a.dir === 'right' ? 3 * s : 0, ey = a.y + a.headR * 0.85;
      c.strokeStyle = '#3d2c1e'; c.lineWidth = 1.3 * s;
      c.beginPath(); c.arc(a.x + off - 5 * s, ey, 3.6 * s, 0, 7); c.stroke();
      c.beginPath(); c.arc(a.x + off + 5 * s, ey, 3.6 * s, 0, 7); c.stroke();
      c.beginPath(); c.moveTo(a.x + off - 1.4 * s, ey); c.lineTo(a.x + off + 1.4 * s, ey); c.stroke();
    },
    hall_goggles(c, a) {
      const s = a.headR / 14, gy = a.y + a.headR * 0.4;
      c.strokeStyle = '#5c4d7d'; c.lineWidth = 2.5 * s;
      c.beginPath(); c.arc(a.x, a.y + a.headR, a.headR * 0.98, -2.5, -0.64); c.stroke();
      if (a.dir === 'up') return;
      for (const k of [-1, 1]) {
        c.fillStyle = '#00bbf9'; c.strokeStyle = '#f1faee'; c.lineWidth = 1.2 * s;
        c.beginPath(); c.arc(a.x + k * 4.5 * s, gy, 3.4 * s, 0, 7); c.fill(); c.stroke();
      }
    },
    hall_bow(c, a) {
      const s = a.headR / 14, x = a.x + 7 * s, y = a.y + 2 * s;
      c.fillStyle = '#ff70a6';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6 * s, y - 4 * s); c.lineTo(x - 6 * s, y + 4 * s); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6 * s, y - 4 * s); c.lineTo(x + 6 * s, y + 4 * s); c.closePath(); c.fill();
      c.fillStyle = '#d6336c'; c.beginPath(); c.arc(x, y, 1.8 * s, 0, 7); c.fill();
    },
    hall_flower(c, a) {
      const s = a.headR / 14, x = a.x + 6 * s, y = a.y + 2 * s;
      c.fillStyle = '#52b788'; c.beginPath(); c.ellipse(x + 3 * s, y - 2 * s, 5 * s, 2.2 * s, -0.6, 0, 7); c.fill();
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) { const an = i * 1.2566; c.beginPath(); c.arc(x + Math.cos(an) * 2.4 * s, y + Math.sin(an) * 2.4 * s, 1.7 * s, 0, 7); c.fill(); }
      c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x, y, 1.4 * s, 0, 7); c.fill();
    },
    hall_scarf(c, a) {
      const s = a.headR / 14, x = a.x, ny = a.y + a.headR * 1.45;
      c.fillStyle = '#d62828'; c.beginPath(); c.ellipse(x, ny, a.headR * 0.78, 3 * s, 0, 0, 7); c.fill();
      if (a.dir !== 'up') { c.fillRect(x + 3 * s, ny, 4 * s, 8 * s); c.fillStyle = '#f77f00'; c.fillRect(x + 3 * s, ny + 6 * s, 4 * s, 2 * s); }
    },
    hall_apron(c, a) {
      if (a.dir === 'up') return;
      const s = a.headR / 14, x = a.x, y = a.y + a.headR * 1.25;
      c.fillStyle = 'rgba(255,255,255,0.93)'; c.fillRect(x - 6.5 * s, y, 13 * s, 10 * s);
      c.strokeStyle = 'rgba(255,255,255,0.93)'; c.lineWidth = 1.2 * s;
      c.beginPath(); c.moveTo(x - 6 * s, y); c.lineTo(x - 3 * s, y - 5 * s); c.moveTo(x + 6 * s, y); c.lineTo(x + 3 * s, y - 5 * s); c.stroke();
      c.fillStyle = '#f4a261'; c.fillRect(x - 2 * s, y + 4 * s, 4 * s, 3 * s);
    },
  };
  for (const id in WEAR) { try { game.art?.registerWearable?.(id, WEAR[id]); } catch (_) { /* ignore */ } }

  // ------------------------------------------------------------------ residents
  // love/like/hate: item ids or item categories.
  const NPCS = [
    {
      id: 'pengpeng', name: '蓬蓬', job: '镇长', portrait: '🎩', trait: '热情好客，有点健忘，离不开花草茶',
      scene: 'hall', spot: 'npc1', wander: 26, radius: 62,
      look: { body: '#f2c14e', belly: '#fff3d6', tuft: '#e07a3f', cheek: '#ff9aa2', hat: 'hall_tophat', outfit: null, accessory: null },
      love: ['hall_tea', 'food'], like: ['crop', 'forage'], hate: ['bug', 'ore'],
      keep: ['🔔', '镇长的小铜铃', '蓬蓬办公桌上的铜铃，摇一摇，好运就来了。'],
      intro: '哎呀呀，新面孔！我是啾啾谷的镇长蓬蓬。欢迎欢迎——我们这儿最不缺的就是阳光、松果和热心肠！',
      L: ['议事厅的大门永远敞开。有烦恼就来找我，没烦恼也欢迎来喝杯茶。',
        '我刚才想说什么来着……啊对，告示板上有新的委托，记得看看！',
        '当镇长的秘诀？记住每个居民的名字。嗯……你叫什么来着？开玩笑的啦！',
        '听说书签又把图书角整理了一遍，现在连我的茶杯都按颜色排好了。',
        '啾啾谷不大，但每一片叶子都有它的故事。'],
      P: { morning: ['早上好！新的一天，新的松果！', '清晨的风最适合写演讲稿……虽然我从来没念完过。'],
        day: ['中午的阳光把议事厅照得暖洋洋的，我差点在桌子后面睡着。'],
        evening: ['傍晚了，今天辛苦啦。回家路上看看晚霞吧。'],
        night: ['这么晚还在外面？夜里的啾啾谷很安静，小心别踩到睡着的蜗牛。'] },
      W: { rain: ['下雨天就该泡一壶热茶，听雨点敲窗户。'], sunny: ['好天气！这种日子最适合在广场上晒羽毛。'], cloudy: ['云朵把太阳藏起来了，不过别担心，它总会回来。'] },
      C: ['说真的，有你在，啾啾谷热闹多了。', '我小时候也是从别的山谷搬来的，所以特别懂新来的感觉。'],
      R: ['这、这是……我最喜欢的！你怎么知道的？太感动了！', '谢谢你，我会好好珍惜的。', '呃……心意我收下了，不过这个嘛……还是别放在镇长桌上了吧。'],
    },
    {
      id: 'shuqian', name: '书签', job: '图书管理员', portrait: '📚', trait: '安静细致，喜欢雨天和虫子图鉴',
      scene: 'hall', spot: 'npc2', wander: 34,
      look: { body: '#7fa7d9', belly: '#e8f1fb', tuft: '#3d5a80', cheek: '#f7b2bd', hat: null, outfit: null, accessory: 'hall_glasses' },
      love: ['bug'], like: ['forage', 'misc'], hate: ['fish'],
      keep: ['🔖', '压花书签', '书签亲手做的压花书签，夹着一片四叶草。'],
      intro: '……你好。我是书签，管理议事厅的图书角。请小声一点，书在睡觉。',
      L: ['书架第三层的书按作者羽毛的颜色排序。……这是我的小秘密。',
        '你知道吗？啾啾谷有四十七种会唱歌的虫子。我记录了三十一种。',
        '借书不用登记，还书的时候夹一片叶子就好。',
        '安静不是没有声音，是能听见细小的声音。',
        '我在写一本关于云的书，可是云总是变来变去。'],
      P: { morning: ['早晨的光线最适合读小字。'], day: ['中午的图书角最安静，大家都去吃饭了。'],
        evening: ['傍晚的书页会变成橘色，很好看。'], night: ['夜里读书要开灯。……我说的是你，不是我。'] },
      W: { rain: ['下雨了。……这是一年里最好的读书天气。', '雨声像翻书的声音。'], sunny: ['晴天大家都在外面，我可以独占整个书架。'], cloudy: ['阴天的光很柔和，不刺眼睛。'] },
      C: ['……你是少数会把书放回原位的啾啾。谢谢。', '想读点什么的话，我可以推荐。我推荐的书，从来没让人失望过。'],
      R: ['这……可以做成标本，也可以写进图鉴。你真懂我。', '谢谢，我会把它写进今天的日记里。', '……味道有点重。书会不高兴的。'],
    },
    {
      id: 'paopao', name: '跑跑', job: '邮差', portrait: '✉️', trait: '精力充沛，说话像连珠炮，全谷跑得最快',
      scene: 'town', spot: 'npc1', wander: 44,
      look: { body: '#5fb77c', belly: '#eaf7ee', tuft: '#2e7d4f', cheek: '#ffb38a', hat: 'hall_mailcap', outfit: null, accessory: null },
      love: ['food'], like: ['crop', 'fish'], hate: ['ore'],
      keep: ['📮', '迷你邮筒', '跑跑送的迷你邮筒，投进去的心愿据说会被送到。'],
      intro: '嗨嗨嗨！新来的？我是跑跑，啾啾谷唯一的邮差，也是最快的！有信我一定第一个送到！',
      L: ['今天送了二十三封信，还有一封是写给月亮的，我还在想怎么送。',
        '跑步的诀窍是：不要停！……呼，呼，好吧，偶尔停一下。',
        '镇上每家的门牌我都背得出来，闭着眼睛都能送到！',
        '有人往邮筒里塞了一颗松果，没写地址。是给谁的呢？',
        '我的帽子能装下三十封信，还有一块小饼干。'],
      P: { morning: ['早起的邮差有信送！'], day: ['中午的信最多，大家吃饱了就想写信。'],
        evening: ['最后一轮派送！送完我就去海边吹风。'], night: ['嘘……晚上我在练习慢慢走路。好难啊。'] },
      W: { rain: ['下雨天我把信藏在翅膀底下，一封都不会湿！'], sunny: ['大晴天，跑起来风都是甜的！'], cloudy: ['阴天不热，最适合送远路的信。'] },
      C: ['你知道吗，我最喜欢送的是回信。说明有人在等。', '以后有你的信，我一定跑两倍快！'],
      R: ['哇！给我的？我现在就吃——不，我要留到送完最后一封信！', '谢啦！正好路上补充体力！', '这个好重……我的邮包要撑破啦。'],
    },
    {
      id: 'rongrong', name: '绒绒', job: '裁缝', portrait: '🧵', trait: '时髦又夸张，满脑子都是配色灵感',
      scene: 'town', spot: 'npc6', wander: 36,
      look: { body: '#f4a6c6', belly: '#fff0f6', tuft: '#b5179e', cheek: '#ff7aa2', hat: null, outfit: null, accessory: 'hall_bow' },
      love: ['cloth'], like: ['forage', 'bug'], hate: ['ore', 'fish'],
      keep: ['💐', '缎带花束', '绒绒用边角布料扎的花束，永远不会凋谢。'],
      intro: '哦——！让我看看你！羽毛不错，就是还差一点点……灵感！我是绒绒，啾啾谷的裁缝。',
      L: ['时尚就是：今天的你比昨天的你多一点点自信。', '我最近迷上了云朵色，你觉得会流行吗？',
        '一根羽毛放对了位置，就是一件艺术品。', '我的针线盒里有一百零八种颜色的线，每种都有名字。',
        '跑跑总是穿同一件衣服，我已经放弃了。'],
      P: { morning: ['早上起来第一件事：照镜子，对自己眨眨眼！'], day: ['阳光最好的时候最能看清布料的颜色。'],
        evening: ['傍晚的光是天然的滤镜，快去拍照！'], night: ['深夜是灵感最多的时候……也是最困的时候。'] },
      W: { rain: ['下雨天就要穿亮色！灰蒙蒙的天需要你来点亮！'], sunny: ['晴天当然要配一顶好看的帽子。'], cloudy: ['阴天适合温柔的配色。'] },
      C: ['我偷偷给你留了一块最好的布料，等我想好做什么。', '你的品味越来越好了，是跟我学的吧？'],
      R: ['天呐！这正是我想要的！你是我的灵感缪斯！', '嗯～不错的心意，我很喜欢。', '亲爱的……这个和我的风格完全不搭嘛。'],
    },
    {
      id: 'mumu', name: '木木', job: '木匠', portrait: '🪚', trait: '话少可靠，手艺扎实，喜欢木头的香味',
      scene: 'town', spot: 'npc5', wander: 24,
      look: { body: '#a47148', belly: '#f0dcc3', tuft: '#6b4226', cheek: '#e8a87c', hat: 'hall_cap', outfit: null, accessory: null },
      love: ['ore', 'furniture'], like: ['food', 'crop'], hate: ['bug'],
      keep: ['🪵', '木雕小啾啾', '木木雕的小啾啾，圆滚滚的，摸起来很光滑。'],
      intro: '嗯。木木，做木工的。房子要修、家具要做，找我。',
      L: ['好木头会说话。……你听不见？多听听。', '做一把椅子要三天。做一把好椅子要三年。', '嗯。',
        '锯子要磨，脾气也要磨。', '广场的长椅是我做的。坐过吗？结实吧。'],
      P: { morning: ['早。木头早上最香。'], day: ['中午不干活。会出错。'], evening: ['收工了。今天做了个抽屉。'],
        night: ['夜里刨木头会吵到邻居。所以我在想图纸。'] },
      W: { rain: ['下雨，木头会胀。今天只打磨。'], sunny: ['晴天晒木板。'], cloudy: ['阴天……适合上漆。'] },
      C: ['你那间屋子，有空我去帮你看看横梁。', '……你是个好邻居。'],
      R: ['……好东西。谢了。真心的。', '嗯。谢谢。', '……这个，拿回去吧。'],
    },
    {
      id: 'doudou', name: '豆豆', job: '小学生', portrait: '🎈', trait: '好奇心爆棚，立志当动物医生，最怕吃蔬菜',
      scene: 'town', spot: 'npc7', wander: 48,
      look: { body: '#ffe08a', belly: '#fffaf0', tuft: '#ff8c42', cheek: '#ff9aa2', hat: null, outfit: 'hall_scarf', accessory: null },
      love: ['bug', 'pet'], like: ['food', 'fish'], hate: ['crop', 'ore'],
      keep: ['🖍️', '豆豆的蜡笔画', '豆豆画的你和你的宠物，线条歪歪扭扭，但很用心。'],
      intro: '你好你好！你是新来的吗？你喜欢小动物吗？我叫豆豆，长大要当动物医生！',
      L: ['我今天看到一只蜗牛，它走得比我写作业还慢！', '妈妈说吃胡萝卜眼睛会变亮，可是我觉得我眼睛已经够亮了。',
        '你知道吗？有些鱼睡觉的时候会吐泡泡！', '我在收集羽毛，已经有十二根了！',
        '嘀嘀说游戏厅来了一台新机器，我们一起去玩吧！'],
      P: { morning: ['我要去上学啦……其实我想去看小猫。'], day: ['放学啦放学啦！'],
        evening: ['妈妈说天黑之前要回家，我还能再玩一会儿！'], night: ['嘘——我偷偷溜出来看萤火虫的，别告诉别人！'] },
      W: { rain: ['下雨啦！我可以踩水坑了！'], sunny: ['太阳好大，小动物们都出来晒太阳了！'], cloudy: ['那朵云像一只大绵羊！'] },
      C: ['你是我最好的大朋友！', '等我当了动物医生，你的宠物我免费看！'],
      R: ['哇啊啊！太棒了！你最好了！', '谢谢！我会好好收着的！', '呜……这个我不喜欢……'],
    },
    {
      id: 'maisui', name: '麦穗婆婆', job: '老农夫', portrait: '🌾', trait: '慈祥耐心，满肚子种田的老话',
      scene: 'farm', spot: 'npc1', wander: 30,
      look: { body: '#d8cfc0', belly: '#f7f3ec', tuft: '#f4a261', cheek: '#e5989b', hat: 'hall_strawhat', outfit: null, accessory: null },
      love: ['crop'], like: ['food', 'forage'], hate: ['bug'],
      keep: ['🧺', '麦秆编织篮', '麦穗婆婆编的小篮子，装满了阳光的味道。'],
      intro: '哎哟，是新来的孩子呀。我是麦穗，在这片地里种了一辈子庄稼。大家都叫我麦穗婆婆。',
      L: ['种子不着急，人也别着急。', '土地是最老实的，你对它好，它就对你好。',
        '我年轻的时候，一天能种三亩地。现在嘛，一天能喝三壶茶。', '小锄那孩子有力气，就是太毛躁。',
        '看天吃饭，看地干活，看心情唱歌。'],
      P: { morning: ['早上露水重，正好给菜地喝个饱。'], day: ['日头高了，歇歇脚，喝口水。'],
        evening: ['太阳下山啦，地里的虫子开始唱歌了。'], night: ['老婆子我要睡啦，你也早点歇着。'] },
      W: { rain: ['好雨知时节呀，今天的菜地有老天爷照顾。'], sunny: ['晒晒太阳，庄稼长得快。'], cloudy: ['阴天闷，怕是要下雨咯。'] },
      C: ['你呀，越来越像个庄稼人了。', '我给你留了一包老种子，是我奶奶传下来的……等你再熟练些就给你。'],
      R: ['哎呀，长得真好！这是用心种出来的。', '好孩子，谢谢你惦记着婆婆。', '哎哟，快拿开，这小东西最爱啃我的菜叶子。'],
    },
    {
      id: 'xiaochu', name: '小锄', job: '农场学徒', portrait: '🪴', trait: '冒冒失失又不服输，梦想种出巨型南瓜',
      scene: 'farm', spot: 'npc2', wander: 40,
      look: { body: '#90be6d', belly: '#f1f8e9', tuft: '#577590', cheek: '#f9844a', hat: 'hall_bandana', outfit: null, accessory: null },
      love: ['food'], like: ['crop', 'ore'], hate: ['cloth'],
      keep: ['🏆', '南瓜奖杯', '小锄自制的「最佳种田搭档」奖杯，用南瓜壳做的。'],
      intro: '哟！你也是来种地的？我是小锄，麦穗婆婆的徒弟！我们比比谁种的萝卜大！',
      L: ['我今天又把水桶踢翻了……别告诉婆婆。', '我的目标是种出比我还大的南瓜！',
        '锄地要用腰发力！……哎哟，我的腰。', '婆婆说我太急，可是庄稼长得太慢了嘛！',
        '对着作物唱歌，它们会长得更快。……大概吧。'],
      P: { morning: ['早上好！我已经干完两个小时的活了！……好吧，一个小时。'], day: ['饿了饿了，午饭吃什么好呢？'],
        evening: ['今天也是努力的一天！'], night: ['我在数星星……数到第三颗就睡着了。'] },
      W: { rain: ['下雨天地好滑……我已经摔了两跤了。'], sunny: ['太阳这么好，作物一定在偷偷长高！'], cloudy: ['阴天干活不累！冲啊！'] },
      C: ['我承认，你种地的本事比我强那么一点点。', '以后我们一起把农场变成全谷最棒的！'],
      R: ['哇！好吃的！你是我的救星！', '嘿嘿，谢啦！', '这个……穿去地里会弄脏的啦。'],
    },
    {
      id: 'qingtai', name: '青苔', job: '森林守护者', portrait: '🍃', trait: '沉静温柔，能听懂树和风说话',
      scene: 'forest', spot: 'npc1', wander: 36,
      look: { body: '#6a994e', belly: '#dde5b6', tuft: '#386641', cheek: '#f2cc8f', hat: null, outfit: null, accessory: 'hall_flower' },
      love: ['forage'], like: ['bug', 'crop'], hate: ['ore'],
      keep: ['🪴', '苔藓小盆景', '青苔亲手养的苔藓盆景，放在屋里会有森林的味道。'],
      intro: '风告诉我有客人来了。我是青苔，住在森林里，照看这里的一草一木。',
      L: ['每一棵树都有自己的心跳，很慢，很慢。', '蘑菇喜欢阴凉，也喜欢被温柔地采摘。',
        '别害怕森林的声音，那是它在打招呼。', '叮当又在敲石头了……石头也会疼的吧。',
        '落叶不是结束，是下一个春天的被子。'],
      P: { morning: ['清晨的森林有雾，像一封还没拆开的信。'], day: ['阳光从树叶缝里漏下来，像撒了一地的松果。'],
        evening: ['黄昏时萤火虫醒来，森林开始点灯。'], night: ['夜晚的森林属于猫头鹰和梦。'] },
      W: { rain: ['雨后会长出很多蘑菇，记得来看看。'], sunny: ['晴天的森林很热闹，虫子们都在开会。'], cloudy: ['阴天，苔藓最舒服了。……我也是。'] },
      C: ['森林开始认识你了，它说你的脚步很轻。', '如果你迷路了，就跟着最老的那棵树的影子走。'],
      R: ['这是森林的馈赠……谢谢你愿意分享给我。', '谢谢，它的气味让我很安心。', '这块石头离开了它的山……我有点难过。'],
    },
    {
      id: 'dingdang', name: '叮当', job: '矿工', portrait: '⛏️', trait: '嗓门大、力气大、笑声更大',
      scene: 'forest', spot: 'npc2', wander: 30,
      look: { body: '#8d99ae', belly: '#edf2f4', tuft: '#ef233c', cheek: '#ffb4a2', hat: 'hall_helmet', outfit: null, accessory: null },
      love: ['ore'], like: ['food'], hate: ['forage'],
      keep: ['💎', '星光晶簇', '叮当珍藏的晶簇，夜里会微微发光。'],
      intro: '哈哈哈！好啊好啊！新面孔！我是叮当！叮叮当当的叮当！森林后面的石头都归我敲！',
      L: ['石头里藏着星星！不信你敲开一块看看！', '我的镐子叫「小闪电」，跟了我十年啦！',
        '青苔说石头会疼，我每次敲之前都跟它们说对不起！', '力气是越用越大的！哈哈！',
        '今天挖到一块像蓬蓬镇长的石头，我要送给他！'],
      P: { morning: ['早上好！！今天也要叮叮当当！'], day: ['中午吃饭要吃三碗！'],
        evening: ['收工！今天的石头特别听话！'], night: ['晚上我在擦我的矿石，亮晶晶的就像星星！'] },
      W: { rain: ['下雨天山洞里最舒服，咚咚咚的回声！'], sunny: ['大太阳！流汗是快乐的味道！'], cloudy: ['阴天不晒，可以多挖一会儿！'] },
      C: ['你是我见过最有劲的啾啾！除了我！哈哈！', '等我挖到最亮的那块宝石，第一个给你看！'],
      R: ['哇哦！！闪闪发光！你真懂行！', '好东西！谢啦伙计！', '这个软趴趴的，我不太会用啊！'],
    },
    {
      id: 'langhua', name: '浪花', job: '渔夫', portrait: '🎣', trait: '慢悠悠的海边哲学家，耐心无人能及',
      scene: 'beach', spot: 'npc1', wander: 28,
      look: { body: '#48cae4', belly: '#e0fbfc', tuft: '#0077b6', cheek: '#ffafcc', hat: 'hall_bucket', outfit: null, accessory: null },
      love: ['fish'], like: ['food', 'forage'], hate: ['cloth'],
      keep: ['🎐', '老浮漂', '浪花用了很多年的红白浮漂，据说很招鱼。'],
      intro: '嗯……潮水把你带来了啊。我是浪花，每天就在这儿钓钓鱼、发发呆。',
      L: ['钓鱼不是等鱼，是等自己安静下来。', '浮漂动了别急，再等一下……对，就是这一下。',
        '海很大，但它每天都会回来看看沙滩。', '我钓到过一只靴子，后来发现是我自己的。', '鱼会听脚步声，走路轻一点。'],
      P: { morning: ['早上的海是蓝灰色的，鱼也还没睡醒。'], day: ['中午太晒了，鱼都躲到深水去了。'],
        evening: ['黄昏是鱼最饿的时候，也是我最饿的时候。'], night: ['夜里能看到海里的星星……其实是会发光的小虫。'] },
      W: { rain: ['下雨天鱼特别活跃，它们以为雨点是吃的。'], sunny: ['晴天的海太亮了，戴好帽子。'], cloudy: ['阴天，好钓鱼的天。'] },
      C: ['你的耐心快赶上我了。', '下次我带你去礁石后面，那里有我的秘密钓点。'],
      R: ['好鱼……你钓的？手艺不错嘛。', '谢了，晚饭就靠它了。', '这玩意儿……下海会沉底的。'],
    },
    {
      id: 'shasha', name: '沙沙', job: '画家', portrait: '🎨', trait: '爱做梦的画家，总在找新的颜色',
      scene: 'beach', spot: 'npc2', wander: 32,
      look: { body: '#ffb4a2', belly: '#fff1e6', tuft: '#e76f51', cheek: '#ff8fab', hat: 'hall_beret', outfit: null, accessory: null },
      love: ['forage'], like: ['fish', 'cloth'], hate: ['ore'],
      keep: ['🖼️', '海边风景画', '沙沙画的黄昏海景，画里的浪好像还在动。'],
      intro: '啊，别动！你站的地方刚好挡住了夕阳……开玩笑的。我是沙沙，画画的。',
      L: ['海有一千种蓝，我才调出了一百种。', '我在画一幅永远画不完的画，因为浪每秒都在变。',
        '贝壳是海写给沙滩的信。', '你的羽冠颜色很好看，能借我画一下吗？', '颜料用完了，我就用沙子画。'],
      P: { morning: ['清晨的光是淡金色的，要赶紧画下来。'], day: ['中午的影子太短了，不好看。'],
        evening: ['傍晚！我一天就等这一刻！'], night: ['晚上画不了画……但可以想画。'] },
      W: { rain: ['雨天的海像打翻的墨水，我很喜欢。'], sunny: ['阳光太好，颜色都在跳舞。'], cloudy: ['灰色也是一种很丰富的颜色。'] },
      C: ['我在画一幅你的画像，等完成了送给你。', '和你聊天的时候，我总能想到新的颜色。'],
      R: ['这个颜色……！我要把它画下来！', '谢谢，给了我一点灵感。', '嗯……它的颜色不太和谐呢。'],
    },
    {
      id: 'shaoshao', name: '勺勺', job: '主厨', portrait: '🍳', trait: '对美食无比热情，嗓门和汤锅一样大',
      scene: 'restaurant', spot: 'npc1', wander: 30,
      look: { body: '#f8f9fa', belly: '#ffe5d9', tuft: '#d62828', cheek: '#ff8fa3', hat: 'hall_chefhat', outfit: null, accessory: null },
      love: ['crop', 'fish'], like: ['forage', 'food'], hate: ['bug'],
      keep: ['🥄', '勺勺的银汤勺', '勺勺用了很多年的汤勺，熬过一千锅汤。'],
      intro: '欢迎光临！我是勺勺，这家餐厅的主厨！你饿不饿？不饿也要尝尝我的汤！',
      L: ['做菜最重要的调料是什么？是心情！还有盐。', '今天的汤里放了七种蘑菇，你猜得出来吗？',
        '芝麻端盘子越来越稳了，上周只打碎了一个。', '新鲜的食材自己会说话：「快把我做成好吃的！」',
        '我的梦想是让每个啾啾都吃得圆滚滚的！'],
      P: { morning: ['早上要熬汤底，香味会飘到广场去。'], day: ['午饭高峰！让开让开，热汤来了！'],
        evening: ['晚餐时间到！今天的特色菜是……秘密！'], night: ['打烊了……我在研究明天的新菜谱。'] },
      W: { rain: ['下雨天最适合喝热汤了！'], sunny: ['晴天来点清爽的凉菜吧！'], cloudy: ['阴天的时候，炖菜最香。'] },
      C: ['你是我最喜欢的客人！别告诉其他客人。', '等我研究出新菜，第一口给你尝。'],
      R: ['多么新鲜的食材！我已经想好怎么做了！', '好东西，可以入菜！', '啊！不要把这个带进厨房！'],
    },
    {
      id: 'zhima', name: '芝麻', job: '服务员', portrait: '🍮', trait: '害羞善良，偷偷记住每位客人的口味',
      scene: 'restaurant', spot: 'npc2', wander: 26,
      look: { body: '#4a4a4a', belly: '#d9d9d9', tuft: '#ffd166', cheek: '#f28482', hat: null, outfit: 'hall_apron', accessory: null },
      love: ['food'], like: ['forage', 'bug'], hate: ['fish'],
      keep: ['🍮', '芝麻的布丁杯', '芝麻送的小瓷杯，杯底画着一只害羞的啾啾。'],
      intro: '啊……你、你好。我是芝麻，在餐厅帮忙端盘子……请、请慢用。',
      L: ['我……我今天一个盘子都没打碎。', '勺勺师傅做菜的时候会唱歌，很好听，但他不知道自己跑调了。',
        '每位客人喜欢的口味，我都偷偷记在小本子上。', '我想有一天……做出自己的甜点。', '你、你要不要喝杯水？'],
      P: { morning: ['早上要把桌子擦三遍……'], day: ['中午好忙，我的翅膀都快转不过来了。'],
        evening: ['晚上的灯亮起来，餐厅很温暖。'], night: ['收拾完桌子，我会偷偷练习做布丁。'] },
      W: { rain: ['下雨天客人少……可以多和你说几句话。'], sunny: ['晴天大家都想坐窗边的位子。'], cloudy: ['阴天……适合吃点甜的。'] },
      C: ['和你说话，我好像没那么紧张了。', '我在练习做布丁……第一份，给、给你尝尝。'],
      R: ['给我的？……谢、谢谢你！我好开心！', '谢谢……我会好好珍惜。', '啊……对、对不起，我有点怕这个……'],
    },
    {
      id: 'didi', name: '嘀嘀', job: '小发明家', portrait: '🕹️', trait: '话痨发明家，游戏高手，零件收集狂',
      scene: 'arcade', spot: 'npc1', alt: ['town', 'hall'], wander: 34,
      look: { body: '#9b5de5', belly: '#f1e4ff', tuft: '#00bbf9', cheek: '#fee440', hat: null, outfit: null, accessory: 'hall_goggles' },
      love: ['ore'], like: ['bug', 'food'], hate: ['crop'],
      keep: ['🤖', '发条机器人', '嘀嘀做的小机器人，上满发条会走三步然后鞠躬。'],
      intro: '嘀——检测到新玩家！你好，我是嘀嘀，发明家兼游戏高手！要来一局吗？',
      L: ['我正在发明一台自动剥松果机，目前已经剥坏了十七颗。', '最高分是我的！……暂时的。',
        '游戏的秘诀是：失败九十九次，第一百次就成功了！', '我给护目镜装了一个小灯泡，晚上也能看清楚！',
        '豆豆说要当动物医生，我说我给她造一台听诊器！'],
      P: { morning: ['早上脑子最清楚，适合画图纸！'], day: ['午休时间！来游戏厅凉快凉快！'],
        evening: ['晚上是打破纪录的最佳时间！'], night: ['嘀……电量不足……我要去充电了……zzz'] },
      W: { rain: ['下雨天就是游戏天！'], sunny: ['晴天我在测试太阳能松果车！'], cloudy: ['阴天……太阳能车跑不动了。'] },
      C: ['你是我的二号玩家！不，一号也可以让给你！', '我在发明一个以你命名的游戏，名字……还没想好。'],
      R: ['哇！完美的零件！我的发明有救了！', '谢谢！可以加进我的收藏！', '嘀嘀——错误！这个不能吃也不能用！'],
    },
  ];
  const NPC_BY_ID = {};
  NPCS.forEach((n, i) => { n.idx = i; NPC_BY_ID[n.id] = n; });
  const npcEnt = {};   // npcId -> entity (only placed residents)

  // ------------------------------------------------------------------ items (own ids only)
  const ITEMS = [
    { id: 'hall_tea', name: '花草茶', icon: '🍵', cat: 'food', buy: null, sell: 15, shop: null,
      desc: '蓬蓬镇长私藏的花草茶，喝一口暖洋洋。使用：经验 +15。',
      use(g) { g.addXp?.(15); toast('喝下花草茶，精神百倍！⭐+15', '🍵'); return true; } },
    { id: 'hall_cookie', name: '松果曲奇', icon: '🍪', cat: 'food', buy: null, sell: 12, shop: null,
      desc: '香脆的松果曲奇，邻居们最爱的小点心。使用：经验 +8。',
      use(g) { g.addXp?.(8); toast('咔嚓咔嚓，好香！⭐+8', '🍪'); return true; } },
    { id: 'hall_badge_farm', name: '耕作徽章', icon: '🌾', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你学会了播种与收获。' },
    { id: 'hall_badge_fish', name: '垂钓徽章', icon: '🎣', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你钓到了第一条鱼。' },
    { id: 'hall_badge_forest', name: '林间徽章', icon: '🍃', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：森林认识了你的脚步。' },
    { id: 'hall_badge_chef', name: '厨艺徽章', icon: '🍳', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你做出了第一道菜。' },
    { id: 'hall_badge_home', name: '布置徽章', icon: '🛋️', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你的小屋有了家的样子。' },
    { id: 'hall_badge_style', name: '时尚徽章', icon: '🎀', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你换上了自己的新造型。' },
    { id: 'hall_badge_pet', name: '伙伴徽章', icon: '🐾', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你有了毛茸茸的伙伴。' },
    { id: 'hall_badge_play', name: '游戏徽章', icon: '🕹️', cat: 'misc', buy: null, sell: null, shop: null, desc: '山谷护照上的一枚章：你在游戏厅留下了分数。' },
    { id: 'hall_badge_resident', name: '啾啾谷居民证', icon: '🪪', cat: 'misc', buy: null, sell: null, shop: null, desc: '盖满印章的山谷护照换来的居民证。欢迎回家！' },
    { id: 'hall_friend_pin', name: '挚友徽章', icon: '💞', cat: 'misc', buy: null, sell: null, shop: null, desc: '只有成为某位居民最好的朋友才能得到的徽章。' },
  ];
  for (const n of NPCS) {
    ITEMS.push({ id: 'hall_keep_' + n.id, name: n.keep[1], icon: n.keep[0], cat: 'misc', buy: null, sell: 60, shop: null,
      desc: n.keep[2] + '（' + n.name + '的珍藏）' });
  }
  for (const it of ITEMS) { try { game.items?.define?.(it); } catch (_) { /* ignore */ } }

  // ------------------------------------------------------------------ quest engine
  const EVT_LABEL = {
    'crop:plant': '播种', 'crop:water': '浇水', 'crop:harvest': '收获作物', 'animal:collect': '收集动物产物',
    'fish:catch': '钓鱼', 'forage:pick': '采集', 'bug:catch': '捉虫', 'ore:mine': '挖矿', 'cook:done': '烹饪',
    'serve:done': '上菜', 'shop:buy': '购物', 'shop:sell': '出售', 'npc:talk': '和居民聊天', 'npc:gift': '送礼',
    'minigame:finish': '玩小游戏', 'furniture:place': '摆放家具', 'look:change': '更换造型', 'pet:feed': '喂宠物',
    'pet:play': '和宠物玩', 'quest:complete': '完成任务', 'level:up': '升级',
  };
  const defs = new Map();
  const order = [];
  const subs = new Set();
  let dirty = true;
  let talkingNow = null;
  const markDirty = () => { dirty = true; };

  function define(def) {
    if (!def || def.id == null) return null;
    const goals = (Array.isArray(def.goals) ? def.goals : []).filter(Boolean).map((g) => {
      const count = Math.max(1, (g.count | 0) || 1);
      return { ...g, count, label: g.label || `${EVT_LABEL[g.event] || g.event} ×${count}` };
    });
    const d = { ...def, goals, reward: def.reward || {} };
    if (!defs.has(def.id)) order.push(def.id);
    defs.set(def.id, d);
    for (const g of goals) subscribe(g.event);
    dirty = true;
    return d;
  }
  function subscribe(evt) {
    if (!evt || subs.has(evt)) return;
    subs.add(evt);
    game.on?.(evt, (data) => { try { onEvt(evt, data); } catch (err) { console.warn('[hall] quest event', evt, err); } });
  }
  function matches(m, data) {
    if (!m) return true;
    for (const k in m) {
      const want = m[k];
      let got = data ? data[k] : undefined;
      if (k === 'cat' && got === undefined) got = game.items?.get?.(data?.id ?? data?.itemId)?.cat;
      if (Array.isArray(want)) { if (!want.includes(got)) return false; }
      else if (want && typeof want === 'object') {
        if (typeof got !== 'number') return false;
        if (want.min != null && got < want.min) return false;
        if (want.max != null && got > want.max) return false;
      } else if (got !== want) return false;
    }
    return true;
  }
  function goalsMet(def, q) { return def.goals.every((g, i) => ((q?.p?.[i]) || 0) >= g.count); }
  function needsOk(def) {
    if (typeof def.needs !== 'function') return true;
    try { return !!def.needs(); } catch (_) { return true; }
  }
  function status(id) {
    const def = defs.get(id);
    if (!def) return null;
    const q = S().quests[id];
    if (q?.s === 'done') return 'done';
    if (!needsOk(def)) return 'skipped';
    if (q?.s === 'active') return goalsMet(def, q) ? 'ready' : 'active';
    if (Array.isArray(def.requires) && def.requires.some((r) => defs.has(r) && !doneish(r))) return 'locked';
    if (def.minLevel && level() < def.minLevel) return 'locked';
    return 'available';
  }
  function doneish(id) { const s = status(id); return s === 'done' || s === 'skipped'; }
  function giverName(def) {
    const n = NPC_BY_ID[def.giver];
    return n ? n.name : (def.giverName || '告示板');
  }
  function giverWhere(def) {
    const e = npcEnt[def.giver];
    if (!e) return '';
    return game.scenes?.[e.scene]?.name || e.scene;
  }
  function onEvt(evt, data) {
    const s = S();
    let changed = false;
    for (const id in s.quests) {
      const q = s.quests[id];
      if (!q || q.s !== 'active') continue;
      const def = defs.get(id);
      if (!def) continue;
      if (!Array.isArray(q.p)) q.p = [];
      const wasReady = goalsMet(def, q);
      let touched = false;
      for (let i = 0; i < def.goals.length; i++) {
        const g = def.goals[i];
        if (g.event !== evt) continue;
        const have = q.p[i] || 0;
        if (have >= g.count) continue;
        if (g.match && !matches(g.match, data)) continue;
        if (g.unique) {
          const v = data ? data[g.unique] : undefined;
          if (v == null) continue;
          if (!q.u || typeof q.u !== 'object') q.u = {};
          const arr = Array.isArray(q.u[i]) ? q.u[i] : (q.u[i] = []);
          if (arr.includes(v)) continue;
          arr.push(v);
        }
        const amt = (!g.unique && typeof data?.n === 'number' && data.n > 0) ? Math.floor(data.n) || 1 : 1;
        q.p[i] = Math.min(g.count, have + amt);
        touched = true;
        if (q.p[i] >= g.count && def.goals.length > 1) toast(`「${def.title}」：${g.label} ✓`, '📜');
      }
      if (!touched) continue;
      changed = true;
      if (!wasReady && goalsMet(def, q) && def.giver !== talkingNow) {
        if (npcEnt[def.giver]) toast(`「${def.title}」目标达成！去找${giverName(def)}交任务吧`, '📜');
        sfx('success');
      }
    }
    if (changed) dirty = true;
  }
  function accept(id, silent) {
    if (status(id) !== 'available') return false;
    const def = defs.get(id);
    const s = S();
    s.quests[id] = { s: 'active', p: def.goals.map(() => 0), at: day() };
    s.seen[id] = 1;
    if (!silent) { toast(`接受任务「${def.title}」`, '📜'); sfx('pop'); }
    dirty = true;
    try { game.emit?.('quest:accept', { id }); } catch (err) { console.warn('[hall]', err); }
    save();
    return true;
  }
  function grant(r) {
    if (!r) return;
    if (r.coins) game.coins?.add?.(r.coins);
    if (r.xp) game.addXp?.(r.xp);
    for (const iid in (r.items || {})) {
      const n = r.items[iid] | 0;
      if (n > 0 && game.items?.get?.(iid)) game.inv?.add?.(iid, n);
    }
  }
  function rewardText(r) {
    const parts = [];
    if (r?.coins) parts.push(`🌰${r.coins}`);
    if (r?.xp) parts.push(`⭐${r.xp}经验`);
    for (const iid in (r?.items || {})) {
      const d = game.items?.get?.(iid);
      parts.push(`${d?.icon || '🎁'}${d?.name || iid}×${r.items[iid]}`);
    }
    return parts.join(' ') || '无';
  }
  function complete(id) {
    if (status(id) !== 'ready') return false;
    const def = defs.get(id);
    const s = S();
    s.quests[id].s = 'done';
    s.quests[id].done = day();
    grant(def.reward);
    sfx('success');
    toast(`完成「${def.title}」 ${rewardText(def.reward)}`, '✅');
    dirty = true;
    try { game.emit?.('quest:complete', { id }); } catch (err) { console.warn('[hall]', err); }
    announceMain();
    save();
    return true;
  }
  function announceMain() {
    const s = S();
    for (const id of order) {
      const def = defs.get(id);
      if (def.chain !== 'main' || s.ann[id] || status(id) !== 'available') continue;
      s.ann[id] = 1;
      if (def.giver === talkingNow) continue;   // offered right away in the conversation
      const where = giverWhere(def);
      toast(`新的主线任务「${def.title}」：去${where ? where + '找' : '找'}${giverName(def)}`, '📜');
    }
  }
  function progressOf(id) {
    const def = defs.get(id);
    if (!def) return [];
    const q = S().quests[id];
    return def.goals.map((g, i) => ({ label: g.label, have: Math.min(g.count, q?.p?.[i] || 0), count: g.count }));
  }
  const questIdsOf = (npcId, st) => order.filter((id) => defs.get(id).giver === npcId && status(id) === st);

  game.quests = {
    define,
    get: (id) => defs.get(id) || null,
    all: () => order.map((id) => defs.get(id)),
    status,
    accept: (id) => accept(id, false),
    complete,
    turnIn: complete,
    isDone: (id) => S().quests[id]?.s === 'done',
    active: () => order.filter((id) => { const st = status(id); return st === 'active' || st === 'ready'; })
      .map((id) => ({ ...defs.get(id), progress: progressOf(id), ready: status(id) === 'ready' })),
    available: () => order.filter((id) => status(id) === 'available').map((id) => defs.get(id)),
    progress: progressOf,
    openLog: (tab) => openLog(tab),
    openBoard: () => openBoard(),
  };

  // ------------------------------------------------------------------ story content
  const has = (sid) => () => !!game.scenes?.[sid];
  const MAIN = [
    { id: 'hall_m01', giver: 'pengpeng', title: '初来乍到',
      desc: '你收到一封来自议事厅的欢迎信。去议事厅找蓬蓬镇长报到吧！',
      goals: [{ event: 'npc:talk', count: 1, match: { npcId: 'pengpeng' }, label: '和蓬蓬镇长打个招呼' }],
      done: '欢迎你，新邻居！在啾啾谷，每位新居民都会拿到一本「山谷护照」。每帮邻居一个忙，就能盖一枚徽章。集齐了，你就是真正的啾啾谷居民啦！',
      reward: { coins: 50, xp: 20, items: { hall_tea: 1 } } },
    { id: 'hall_m02', giver: 'pengpeng', title: '第一次采购', requires: ['hall_m01'], needs: has('shop'),
      desc: '镇长建议你先去商店置办些东西，种子就很合适。',
      offer: '第一件事——去商店置办点东西吧！种子、工具，什么都好。商店就在广场边上，老板很和气。',
      goals: [{ event: 'shop:buy', count: 1, label: '在商店买任意一件东西' }],
      done: '买好啦？很好很好！下一站去农场，麦穗婆婆会教你种地。她可是全谷种地最厉害的啾啾！',
      reward: { coins: 60, xp: 20 } },
    { id: 'hall_m03', giver: 'maisui', title: '泥土的约定', requires: ['hall_m02'], needs: has('farm'),
      desc: '麦穗婆婆要教你种地的第一课：播种与浇水。',
      offer: '孩子，种地要先学会等待。来，把种子种下去，再浇一浇水。土地会记住你的。',
      goals: [{ event: 'crop:plant', count: 3, label: '种下 3 颗种子' }, { event: 'crop:water', count: 1, label: '给作物浇一次水' }],
      done: '手法不错嘛！种子已经在土里做梦了。等它们长大，再来找婆婆。',
      reward: { coins: 80, xp: 30 } },
    { id: 'hall_m04', giver: 'maisui', title: '第一份收成', requires: ['hall_m03'], needs: has('farm'),
      desc: '作物成熟了就要及时收获，拿给麦穗婆婆瞧瞧。',
      offer: '作物熟了就要及时收，晚了可就不新鲜咯。收三份给婆婆瞧瞧？',
      goals: [{ event: 'crop:harvest', count: 3, label: '收获 3 份作物' }],
      done: '瞧瞧这收成！护照上该盖第一枚章了——耕作徽章，拿好。去海边找浪花吧，他会教你钓鱼。',
      reward: { coins: 100, xp: 40, items: { hall_badge_farm: 1 } } },
    { id: 'hall_m05', giver: 'langhua', title: '海风与浮漂', requires: ['hall_m04'], needs: has('beach'),
      desc: '海边的浪花愿意教你钓鱼。耐心一点。',
      offer: '……婆婆让你来的？好。钓鱼很简单：等。浮漂沉下去的时候，别犹豫。去钓一条吧。',
      goals: [{ event: 'fish:catch', count: 1, label: '钓到 1 条鱼' }],
      done: '第一条鱼总是最难忘的。垂钓徽章，你的了。森林里的青苔托我带话，她想见见你。',
      reward: { coins: 100, xp: 40, items: { hall_badge_fish: 1 } } },
    { id: 'hall_m06', giver: 'qingtai', title: '森林的低语', requires: ['hall_m05'], needs: has('forest'),
      desc: '青苔邀请你认识森林：采集野物，再轻轻捉一只小虫。',
      offer: '森林里有很多小礼物：蘑菇、野莓、会发光的虫子。去采三样，再捉一只小虫……记得轻轻地。',
      goals: [{ event: 'forage:pick', count: 3, label: '在野外采集 3 次' }, { event: 'bug:catch', count: 1, label: '捉到 1 只虫子' }],
      done: '你走路很轻，森林喜欢你。这是林间徽章。勺勺主厨说他缺个帮手，去餐厅看看吧。',
      reward: { coins: 100, xp: 40, items: { hall_badge_forest: 1 } } },
    { id: 'hall_m07', giver: 'shaoshao', title: '勺勺的厨房', requires: ['hall_m06'], needs: has('restaurant'),
      desc: '餐厅今天忙翻了，勺勺主厨需要你帮忙下厨和上菜。',
      offer: '你就是那个新来的？太好了！今天客人多得要命！帮我做一道菜，再端给一位客人！',
      goals: [{ event: 'cook:done', count: 1, label: '做出 1 道菜' }, { event: 'serve:done', count: 1, label: '为客人上 1 次菜' }],
      done: '客人吃得眉开眼笑！厨艺徽章送你！对了，你家里是不是还空荡荡的？去广场找木匠木木聊聊吧。',
      reward: { coins: 120, xp: 50, items: { hall_badge_chef: 1 } } },
    { id: 'hall_m08', giver: 'mumu', title: '我的小窝', requires: ['hall_m07'], needs: has('home'),
      desc: '木木说，空屋子不像家。去小屋里摆上家具吧。',
      offer: '嗯。空屋子不像家。摆两件家具进去，坐着舒服，看着顺眼。',
      goals: [{ event: 'furniture:place', count: 2, label: '在小屋摆放 2 件家具' }],
      done: '……像个家了。布置徽章，拿着。绒绒在嚷嚷要给你换造型，去吧。',
      reward: { coins: 120, xp: 50, items: { hall_badge_home: 1 } } },
    { id: 'hall_m09', giver: 'rongrong', title: '焕然一新', requires: ['hall_m08'], needs: has('boutique'),
      desc: '绒绒坚持要你换个新造型——帽子、颜色，什么都行。',
      offer: '亲爱的，新家有了，新造型呢？去衣帽间换一身行头——换个帽子、换个颜色，什么都行！',
      goals: [{ event: 'look:change', count: 1, label: '更换一次造型' }],
      done: '完美！简直闪闪发光！时尚徽章是你的了。豆豆一直念叨着小动物，去陪她说说话吧。',
      reward: { coins: 100, xp: 50, items: { hall_badge_style: 1 } } },
    { id: 'hall_m10', giver: 'doudou', title: '毛茸茸的伙伴', requires: ['hall_m09'], needs: () => !!game.pet,
      desc: '豆豆想看你和小伙伴相处。还没有伙伴的话，先去领养一只吧。',
      offer: '你有小伙伴吗？没有的话快去领养一只！小动物需要有人喂它、陪它玩——你喂它一次、陪它玩一次，好不好？',
      goals: [{ event: 'pet:feed', count: 1, label: '喂一次宠物' }, { event: 'pet:play', count: 1, label: '陪宠物玩一次' }],
      done: '它好喜欢你！伙伴徽章给你！嘀嘀说游戏厅等你挑战，你去吧，替我打败他！',
      reward: { coins: 120, xp: 50, items: { hall_badge_pet: 1 } } },
    { id: 'hall_m11', giver: 'didi', title: '游戏厅挑战', requires: ['hall_m10'], needs: has('arcade'),
      desc: '嘀嘀向你发起挑战：在游戏厅玩一局小游戏。',
      offer: '嘀——挑战者出现！随便选一台机器玩一局吧，分数多少不重要，重要的是好玩！',
      goals: [{ event: 'minigame:finish', count: 1, label: '玩完 1 局小游戏' }],
      done: '不错不错，有潜力！游戏徽章，收好！你的护照快集满啦，快回议事厅找蓬蓬镇长！',
      reward: { coins: 120, xp: 50, items: { hall_badge_play: 1 } } },
    { id: 'hall_m12', giver: 'pengpeng', title: '啾啾谷的一员', requires: ['hall_m11'],
      desc: '护照只差最后一页：做个好邻居。',
      offer: '护照快满了！最后一件事：和五位不同的居民聊聊天，再给一位邻居送份礼物。这才是啾啾谷最重要的事——做个好邻居。',
      goals: [{ event: 'npc:talk', count: 5, unique: 'npcId', label: '和 5 位不同的居民聊天' }, { event: 'npc:gift', count: 1, label: '给居民送一份礼物' }],
      done: '我宣布——你正式成为啾啾谷的居民啦！这是你的居民证。今晚的晚霞，是为你点亮的！',
      reward: { coins: 300, xp: 100, items: { hall_badge_resident: 1 } } },
  ];
  const SIDE = [
    { id: 'hall_s01', giver: 'shuqian', title: '森林图鉴计划', requires: ['hall_m06'], needs: has('forest'),
      desc: '书签在编一本森林图鉴，还缺几种标本的记录。',
      offer: '我在编一本《啾啾谷森林图鉴》，还缺几种记录……你能帮我捉三只虫子、采三样野物吗？看清楚它们的样子就好。',
      goals: [{ event: 'bug:catch', count: 3, label: '捉到 3 只虫子' }, { event: 'forage:pick', count: 3, label: '采集 3 次' }],
      done: '……第三十二种，记下了。谢谢你，图鉴的致谢页会写上你的名字。', reward: { coins: 150, xp: 60 } },
    { id: 'hall_s02', giver: 'dingdang', title: '叮叮当当', requires: ['hall_m06'], needs: has('forest'),
      desc: '叮当的矿石墙还差一点就摆满了。',
      offer: '我的矿石收藏还差一点就能摆满一整面墙啦！帮我挖五块矿石怎么样！',
      goals: [{ event: 'ore:mine', count: 5, label: '挖到 5 块矿石' }],
      done: '哈哈哈！墙满啦！你可是我的挖矿好搭档！', reward: { coins: 150, xp: 60 } },
    { id: 'hall_s03', giver: 'langhua', title: '大鱼的传说', requires: ['hall_m05'], needs: has('beach'),
      desc: '浪花说礁石后面住着一条大鱼。先练练手吧。',
      offer: '传说礁石后面住着一条比我还大的鱼。在那之前……先钓五条练练手吧。',
      goals: [{ event: 'fish:catch', count: 5, label: '钓到 5 条鱼' }],
      done: '五条了。手感出来了吧？大鱼……下次再说。', reward: { coins: 160, xp: 60 } },
    { id: 'hall_s04', giver: 'shasha', title: '海边的颜色', requires: ['hall_m05'], needs: has('beach'),
      desc: '沙沙想调出「海的颜色」，需要一点灵感。',
      offer: '我想调出「海的颜色」……能帮我钓两条鱼、捡两样东西吗？告诉我它们是什么颜色就好。',
      goals: [{ event: 'fish:catch', count: 2, label: '钓到 2 条鱼' }, { event: 'forage:pick', count: 2, label: '采集 2 次' }],
      done: '银蓝、珊瑚橘……就是这个！谢谢你，我的画终于完整了一点点。', reward: { coins: 130, xp: 50 } },
    { id: 'hall_s05', giver: 'shaoshao', title: '新菜试吃会', requires: ['hall_m07'], needs: has('restaurant'),
      desc: '勺勺研究了几道新菜，一个人忙不过来。',
      offer: '我研究了三道新菜，但一个人做不过来！帮我做三道菜吧，什么菜都行！',
      goals: [{ event: 'cook:done', count: 3, label: '做出 3 道菜' }],
      done: '香！太香了！试吃会大成功！这几块曲奇拿去，刚出炉的！', reward: { coins: 160, xp: 70, items: { hall_cookie: 3 } } },
    { id: 'hall_s06', giver: 'zhima', title: '忙碌的午餐', requires: ['hall_m07'], needs: has('restaurant'),
      desc: '今天客人特别多，芝麻端不过来了。',
      offer: '那、那个……今天客人特别多，我一个人端不过来……能帮我上三份菜吗？',
      goals: [{ event: 'serve:done', count: 3, label: '为客人上 3 次菜' }],
      done: '谢、谢谢你！今天一个盘子都没打碎！……都是你的功劳。', reward: { coins: 140, xp: 60 } },
    { id: 'hall_s07', giver: 'xiaochu', title: '早起的鸟儿', requires: ['hall_m04'], needs: has('farm'),
      desc: '小锄想证明自己也能早起干活。',
      offer: '婆婆说早起的鸟儿有蛋捡！帮我从动物那儿收三次东西，我要证明我也能早起！',
      goals: [{ event: 'animal:collect', count: 3, label: '收集 3 次动物产物' }],
      done: '哇，这么多！……等等，是你早起，不是我。算了，谢啦！', reward: { coins: 130, xp: 50 } },
    { id: 'hall_s08', giver: 'paopao', title: '加急口信', requires: ['hall_m02'],
      needs: () => !!(npcEnt.langhua && npcEnt.qingtai && npcEnt.shaoshao),
      desc: '跑跑今天太忙了，请你帮忙给三位居民捎个口信。',
      offer: '糟糕糟糕！今天的信太多了！你能帮我跟浪花、青苔和勺勺打个招呼吗？就说「跑跑的信马上到」！',
      goals: [{ event: 'npc:talk', count: 1, match: { npcId: 'langhua' }, label: '给海滩的浪花捎口信' },
        { event: 'npc:talk', count: 1, match: { npcId: 'qingtai' }, label: '给森林的青苔捎口信' },
        { event: 'npc:talk', count: 1, match: { npcId: 'shaoshao' }, label: '给餐厅的勺勺捎口信' }],
      done: '太感谢啦！你跑得快赶上我了！……只是快赶上哦！', reward: { coins: 120, xp: 50 } },
    { id: 'hall_s09', giver: 'rongrong', title: '时装周', requires: ['hall_m09'], needs: has('boutique'),
      desc: '啾啾谷时装周要开始了，绒绒需要一位模特。',
      offer: '啾啾谷时装周要开始啦！我需要模特试穿——换三次造型给我看看！',
      goals: [{ event: 'look:change', count: 3, label: '更换 3 次造型' }],
      done: '每一套都美极了！你就是时装周的明星！', reward: { coins: 150, xp: 60 } },
    { id: 'hall_s10', giver: 'mumu', title: '温馨小屋', requires: ['hall_m08'], needs: has('home'),
      desc: '木木觉得你的小屋还可以更舒服。',
      offer: '嗯。两件家具不够。再摆五件。屋子要住得舒服。',
      goals: [{ event: 'furniture:place', count: 5, label: '摆放 5 件家具' }],
      done: '……好看。比我家还好看。', reward: { coins: 180, xp: 70 } },
    { id: 'hall_s11', giver: 'doudou', title: '观察日记', requires: ['hall_m10'], needs: () => !!game.pet,
      desc: '豆豆要给你的小伙伴写观察日记。',
      offer: '我想看你的小伙伴玩耍！陪它玩三次好不好？我在旁边写观察日记！',
      goals: [{ event: 'pet:play', count: 3, label: '陪宠物玩 3 次' }],
      done: '观察日记写满一页啦！它玩的时候尾巴会摇哦，你注意到了吗？', reward: { coins: 130, xp: 50 } },
    { id: 'hall_s12', giver: 'didi', title: '数据收集', requires: ['hall_m11'], needs: has('arcade'),
      desc: '嘀嘀的新发明需要大量游戏数据。',
      offer: '我的发明需要好多游戏数据！再玩三局小游戏吧，什么都行！',
      goals: [{ event: 'minigame:finish', count: 3, label: '玩完 3 局小游戏' }],
      done: '数据收集完毕！结论：你很会玩！', reward: { coins: 160, xp: 60 } },
    { id: 'hall_s13', giver: 'pengpeng', title: '镇长的茶会', requires: ['hall_m12'],
      desc: '蓬蓬想办一场茶会，请你先替他向邻居们问好。',
      offer: '下周的茶会，我想请大家都来。你能先帮我给三位邻居送份礼物，替我问声好吗？',
      goals: [{ event: 'npc:gift', count: 3, label: '给居民送 3 份礼物' }],
      done: '大家都很开心！茶会一定会很热闹。这几包花草茶给你，是我的私藏哦。', reward: { coins: 200, xp: 80, items: { hall_tea: 3 } } },
    { id: 'hall_s14', giver: 'maisui', title: '丰收节准备', requires: ['hall_m04'], minLevel: 3, needs: has('farm'),
      desc: '丰收节快到了，婆婆想摆满一桌子果蔬。',
      offer: '丰收节快到了，婆婆想摆满一桌子的果蔬。帮我收获十份作物吧。',
      goals: [{ event: 'crop:harvest', count: 10, label: '收获 10 份作物' }],
      done: '满满一桌子！好孩子，你是婆婆的骄傲。', reward: { coins: 250, xp: 90 } },
    { id: 'hall_s15', giver: 'qingtai', title: '雨后的蘑菇', requires: ['hall_m06'], minLevel: 2, needs: has('forest'),
      desc: '森林里长出了新东西，青苔请你去看看。',
      offer: '森林在长新的东西。去采六样吧，每采一样，都跟它说声谢谢。',
      goals: [{ event: 'forage:pick', count: 6, label: '采集 6 次' }],
      done: '你说谢谢的时候，森林听见了。', reward: { coins: 160, xp: 60 } },
    { id: 'hall_s16', giver: 'zhima', title: '甜点梦想', requires: ['hall_s06'], needs: has('restaurant'),
      desc: '芝麻想做出自己的第一道甜点，需要你帮忙找灵感。',
      offer: '我想做甜点……你能帮我买两样材料，再做两道菜给我参考吗？',
      goals: [{ event: 'shop:buy', count: 2, label: '在商店买 2 件东西' }, { event: 'cook:done', count: 2, label: '做出 2 道菜' }],
      done: '我、我好像知道该怎么做了！等我做好了，第一份给你！', reward: { coins: 150, xp: 60 } },
  ];
  for (const q of MAIN) define({ ...q, chain: 'main' });
  for (const q of SIDE) define({ ...q, chain: 'side' });

  // ------------------------------------------------------------------ friendship
  const GIFT_PTS = { love: 80, like: 45, neutral: 20, hate: -25 };
  const RX_ICON = { love: '💖', like: '😊', neutral: '🙂', hate: '😣' };
  const NEUTRAL = ['谢谢你的礼物！我会好好收着的。', '哦？给我的吗？谢谢你～', '嗯，是份心意呢，谢谢！'];
  const TALK_PTS = 25;
  const HEART_REWARDS = [
    { h: 2, coins: 80, items: { hall_cookie: 2 }, line: '我们越来越熟了呢！这个送你，别客气。' },
    { h: 4, coins: 150, items: { hall_tea: 2 }, line: '有你这样的邻居真好。一点心意，收下吧！' },
    { h: 6, coins: 250, items: {}, line: '你是我很重要的朋友。这些松果你拿去用吧。' },
    { h: 8, coins: 200, keep: true, line: '这个……是我很珍惜的东西。我想把它送给你。' },
    { h: 10, coins: 500, items: { hall_friend_pin: 1 }, line: '你是我最好的朋友！这枚挚友徽章，只送给最重要的人。' },
  ];
  const hearts = (id) => Math.floor((S().friend[id] || 0) / 100);
  const speakerOf = (npc) => `${npc.name} · ${npc.job}  ♥${hearts(npc.id)}`;
  const floats = [];
  function float(e, text, col) {
    if (!e) return;
    floats.push({ scene: e.scene, x: e.x, y: e.y - 52, text, col, t: 0, life: 1.4 });
    if (floats.length > 20) floats.shift();
  }
  function addFriend(npc, pts) {
    if (!npc || !pts) return 0;
    const s = S();
    const b = s.friend[npc.id] || 0;
    const a = Math.max(0, Math.min(1000, b + pts));
    s.friend[npc.id] = a;
    const hb = Math.floor(b / 100), ha = Math.floor(a / 100);
    if (ha > hb) { toast(`和${npc.name}的好感升到 ${ha} 颗心！`, '💗'); sfx('success'); }
    float(npcEnt[npc.id], pts > 0 ? `♥+${pts}` : `💔${pts}`, pts > 0 ? '#e5486b' : '#6c757d');
    return a - b;
  }
  async function heartRewards(npc) {
    const s = S();
    const h = hearts(npc.id);
    for (const r of HEART_REWARDS) {
      if (r.h <= (s.rewarded[npc.id] || 0) || r.h > h) continue;
      s.rewarded[npc.id] = r.h;
      const items = { ...(r.items || {}) };
      if (r.keep) items['hall_keep_' + npc.id] = 1;
      await say({ speaker: speakerOf(npc), portrait: npc.portrait, text: r.line });
      grant({ coins: r.coins, items });
      toast(`${npc.name}的谢礼：${rewardText({ coins: r.coins, items })}`, '💗');
    }
  }
  function reaction(npc, id, cat) {
    if (npc.love.includes(id)) return 'love';
    if (npc.hate.includes(id)) return 'hate';
    if (npc.like.includes(id)) return 'like';
    if (cat) {
      if (npc.love.includes(cat)) return 'love';
      if (npc.hate.includes(cat)) return 'hate';
      if (npc.like.includes(cat)) return 'like';
    }
    return 'neutral';
  }
  const talkN = {};
  function pickLine(npc) {
    const d = day(), ph = phase(), w = weather();
    const pool = npc.L.slice();
    const pl = npc.P?.[ph] || [], wl = npc.W?.[w] || [];
    pool.push(...pl, ...pl, ...wl, ...wl);
    if (hearts(npc.id) >= 4) pool.push(...(npc.C || []));
    let t = talkN[npc.id];
    if (!t || t.d !== d) t = talkN[npc.id] = { d, n: 0 };
    const line = pool[(hashN(d, npc.idx) + t.n) % pool.length];
    t.n++;
    return line;
  }
  function facePlayer(e) {
    const p = game.player;
    if (!p || !e) return;
    const dx = p.x - e.x, dy = p.y - e.y;
    e.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }

  // ------------------------------------------------------------------ conversations
  let busy = false;
  function goalsText(def) { return def.goals.map((g) => g.label).join('；'); }
  async function talkTo(npc) {
    if (busy || game.ui?.isBlocking?.()) return;
    busy = true; talkingNow = npc.id;
    const e = npcEnt[npc.id];
    if (e) { e.talking = true; e.tx = null; facePlayer(e); }
    let giftAfter = false;
    try {
      sfx('chirp');
      const s = S(), d = day(), pt = npc.portrait;
      game.emit?.('npc:talk', { npcId: npc.id });
      if (s.talkDay[npc.id] !== d) { s.talkDay[npc.id] = d; addFriend(npc, TALK_PTS); }
      if (!s.met[npc.id]) { s.met[npc.id] = 1; await say({ speaker: speakerOf(npc), portrait: pt, text: npc.intro }); }
      for (const id of questIdsOf(npc.id, 'ready')) {
        const def = defs.get(id);
        await say({ speaker: speakerOf(npc), portrait: pt, text: def.done || `谢谢你帮我完成了「${def.title}」！这是谢礼。` });
        complete(id);
      }
      await heartRewards(npc);
      const offer = questIdsOf(npc.id, 'available')[0];
      const act = questIdsOf(npc.id, 'active')[0];
      const gifted = s.giftDay[npc.id] === d;
      const choices = [];
      if (offer) choices.push({ label: `❗ 任务：${defs.get(offer).title}`, value: 'quest' });
      else if (act) choices.push({ label: `📜 「${defs.get(act).title}」进展`, value: 'remind' });
      choices.push({ label: gifted ? '🎁 今天已经送过礼物' : '🎁 送礼物', value: 'gift' });
      choices.push({ label: '👋 再见', value: 'bye' });
      const v = await say({ speaker: speakerOf(npc), portrait: pt, text: pickLine(npc), choices });
      if (v === 'quest' && offer) {
        const def = defs.get(offer);
        s.seen[offer] = 1;
        const r = await say({ speaker: speakerOf(npc), portrait: pt,
          lines: [def.offer || def.desc || def.title, `任务目标：${goalsText(def)}。奖励：${rewardText(def.reward)}`],
          choices: [{ label: '✅ 交给我吧！', value: 'yes' }, { label: '🤔 下次再说', value: 'no' }] });
        if (r === 'yes') accept(offer, false);
        else dirty = true;
      } else if (v === 'remind' && act) {
        const def = defs.get(act);
        const prog = progressOf(act).map((g) => `${g.label}（${g.have}/${g.count}）`).join('；');
        await say({ speaker: speakerOf(npc), portrait: pt, lines: [`「${def.title}」进行得怎么样啦？`, prog] });
      } else if (v === 'gift') {
        if (gifted) await say({ speaker: speakerOf(npc), portrait: pt, text: '今天已经收到你的礼物啦，明天再来吧！' });
        else giftAfter = true;
      }
    } catch (err) {
      console.warn('[hall] talk', err);
    } finally {
      busy = false; talkingNow = null;
      if (e) e.talking = false;
      dirty = true;
    }
    if (giftAfter) openGift(npc);
  }
  const NOGIFT = /^hall_(badge_|friend_pin)/;
  function giftable() {
    return (game.inv?.list?.() || []).filter((x) => x && x.count > 0 && !NOGIFT.test(String(x.id)) &&
      (x.def?.cat ?? game.items?.get?.(x.id)?.cat) !== 'tool');
  }
  function openGift(npc) {
    const ui = game.ui;
    if (!ui?.openPanel) return;
    ui.openPanel({
      id: 'hall_gift', title: `🎁 送礼物给${npc.name}`, width: 420,
      render(body) {
        body.textContent = '';
        const known = S().known[npc.id] || {};
        body.append(el('div', 'cv-muted hall-note', `每位居民每天收一份礼物，${npc.name}的喜好要靠你慢慢发现。💖最爱 😊喜欢 😣不喜欢`));
        const list = giftable();
        if (!list.length) { body.append(el('div', 'cv-muted hall-empty', '背包里还没有能送的东西。去种地、钓鱼或采集吧！')); return; }
        const grid = el('div', 'hall-gift-grid');
        for (const it of list) {
          const b = el('button', 'cv-btn hall-gift');
          b.type = 'button';
          b.append(el('span', 'ic', it.def?.icon || '📦'), el('span', 'nm', it.def?.name || it.id), el('span', 'ct cv-muted', `×${it.count}`));
          if (known[it.id]) b.append(el('span', 'rx', RX_ICON[known[it.id]]));
          b.addEventListener('click', () => {
            try { ui.closePanel?.('hall_gift'); } catch (_) { /* ignore */ }
            giveGift(npc, it.id);
          });
          grid.append(b);
        }
        body.append(grid);
      },
    });
  }
  async function giveGift(npc, itemId) {
    if (busy) return;
    const s = S(), d = day();
    if (s.giftDay[npc.id] === d) { toast('今天已经送过啦，明天再来吧', '🎁'); return; }
    if (!game.inv?.remove?.(itemId, 1)) return;
    busy = true; talkingNow = npc.id;
    const e = npcEnt[npc.id];
    if (e) { e.talking = true; facePlayer(e); }
    try {
      s.giftDay[npc.id] = d;
      const def = game.items?.get?.(itemId);
      const r = reaction(npc, itemId, def?.cat);
      if (!s.known[npc.id] || typeof s.known[npc.id] !== 'object') s.known[npc.id] = {};
      s.known[npc.id][itemId] = r;
      addFriend(npc, GIFT_PTS[r]);
      sfx(r === 'hate' ? 'fail' : 'pop');
      game.emit?.('npc:gift', { npcId: npc.id, itemId });
      const text = r === 'love' ? npc.R[0] : r === 'like' ? npc.R[1] : r === 'hate' ? npc.R[2] : NEUTRAL[(npc.idx + d) % NEUTRAL.length];
      await say({ speaker: speakerOf(npc), portrait: npc.portrait, text });
      await heartRewards(npc);
      save();
    } catch (err) {
      console.warn('[hall] gift', err);
    } finally {
      busy = false; talkingNow = null;
      if (e) e.talking = false;
      dirty = true;
    }
  }

  // ------------------------------------------------------------------ library corner
  const BOOK_TXT = [
    { title: '《啾啾谷简史》', lines: ['很久很久以前，一阵暖洋洋的南风把第一群啾啾吹进了这座山谷。',
      '他们在松树下安了家，约定：谁帮了邻居的忙，就送他一颗松果。',
      '后来松果越攒越多，就成了大家用的钱。直到今天，谷里的老啾啾还说——松果是谢意做的。'] },
    { title: '《新居民手册》', lines: ['第一条：每天和邻居打个招呼，好感会慢慢增加。',
      '第二条：送礼要送到心坎上。每位居民都有最爱和最怕的东西，多试试就知道了。',
      '第三条：好感达到 2、4、6、8、10 颗心时，邻居会回赠礼物。',
      '第四条：头顶有「!」的居民有事相托，有「?」的居民在等你交任务。告示板的委托每天清晨更新。'] },
    { title: '《羽冠的颜色》', lines: ['啾啾头顶那撮羽冠，颜色是从小就定下的吗？',
      '老一辈说，羽冠会跟着心情慢慢变：开心时亮一些，想家时淡一些。',
      '所以，如果你在衣帽间换了羽冠的颜色，也许只是心情变了而已。'] },
    { title: '《松果与星星》', lines: ['有一只小啾啾想摘一颗星星。它爬上最高的松树，伸长了翅膀，还是够不着。',
      '于是它摘下一颗松果，放在窗台上。晚上，松果的影子落在地板上，像一颗小小的星星。',
      '「原来星星也可以自己做。」小啾啾说。'] },
    { title: '《四季农事歌》', lines: ['春种一颗籽，夏浇一桶水，', '秋收一筐果，冬煮一锅汤。', '种地不难，难的是每天都去看看它。'] },
    { title: '《潮汐笔记》（浪花 著）', lines: ['第一天：没钓到鱼。海很好看。', '第二天：没钓到鱼。云很好看。', '第三天：钓到一条。原来它前两天也在看我。'] },
    { title: '《森林礼仪》', lines: ['进森林前，先跟最近的那棵树点点头。', '采蘑菇只采一半，另一半留给松鼠和明年。',
      '捉到小虫看一看，再决定要不要带回家——书签很乐意帮你把它写进图鉴。'] },
    { title: '《啾啾谷美食地图》', lines: ['勺勺的餐厅：热汤配面包，全谷第一。', '麦穗婆婆家：秋天去讨一个烤红薯，她从不拒绝。',
      '海边：浪花烤的鱼……要等很久，但值得。'] },
  ];
  async function readBooks() {
    if (busy || game.ui?.isBlocking?.()) return;
    busy = true;
    try {
      const s = S();
      let more = true;
      while (more) {
        const unread = [];
        for (let i = 0; i < BOOK_TXT.length; i++) if (!s.books[i]) unread.push(i);
        const i = unread.length ? unread[0] : Math.floor(Math.random() * BOOK_TXT.length);
        const b = BOOK_TXT[i], first = !s.books[i];
        s.books[i] = 1;
        sfx('open');
        const v = await say({ speaker: b.title, portrait: '📖', lines: b.lines,
          choices: [{ label: '📖 再读一本', value: 'more' }, { label: '📕 合上书', value: 'close' }] });
        if (first) { game.addXp?.(5); toast(`读完了${b.title} ⭐+5`, '📖'); }
        more = v === 'more';
      }
    } catch (err) {
      console.warn('[hall] books', err);
    } finally { busy = false; }
  }

  // ------------------------------------------------------------------ daily request board
  const BOARD_CATS = [
    { cat: 'crop', name: '农作物', icon: '🥕', min: 3, max: 6 },
    { cat: 'fish', name: '鱼', icon: '🐟', min: 1, max: 3 },
    { cat: 'forage', name: '采集物', icon: '🍄', min: 2, max: 5 },
    { cat: 'bug', name: '昆虫', icon: '🐞', min: 1, max: 3 },
    { cat: 'ore', name: '矿石', icon: '🪨', min: 2, max: 4 },
    { cat: 'food', name: '料理', icon: '🍲', min: 1, max: 2 },
  ];
  const POST_LINES = ['最近手头有点紧，想要{n}个{c}，拜托啦！', '能帮我凑{n}个{c}吗？谢谢谢谢！', '急需{n}个{c}，有人能帮忙吗？', '想收{n}个{c}，松果好商量～'];
  const ownItem = (id) => String(id).startsWith('hall_');
  function ensureBoard() {
    const s = S(), d = day();
    if (s.board && s.board.day === d && Array.isArray(s.board.reqs) && s.board.reqs.length) return s.board;
    const all = game.items?.all?.() || [];
    const real = (c) => all.filter((it) => it && it.cat === c && !ownItem(it.id));
    let pool = BOARD_CATS.filter((b) => real(b.cat).length);
    if (!pool.length) pool = BOARD_CATS.slice(0, 3);
    const r = rng(d * 7919 + 13);
    const left = pool.slice();
    const posters = NPCS.filter((n) => npcEnt[n.id]);
    const reqs = [];
    for (let i = 0; i < 3; i++) {
      if (!left.length) left.push(...pool);
      const b = left.splice(Math.floor(r() * left.length), 1)[0];
      const n = b.min + Math.floor(r() * (b.max - b.min + 1));
      const sells = real(b.cat).map((it) => it.sell || 0).filter((v) => v > 0);
      const avg = sells.length ? sells.reduce((a, v) => a + v, 0) / sells.length : 10;
      reqs.push({
        cat: b.cat, n, coins: Math.round(n * avg * 1.5 + 20), xp: 8 + 6 * n,
        poster: posters.length ? posters[Math.floor(r() * posters.length)].id : null,
        line: Math.floor(r() * POST_LINES.length), done: false,
      });
    }
    s.board = { day: d, reqs };
    return s.board;
  }
  function invOfCat(cat) {
    return (game.inv?.list?.() || [])
      .filter((x) => x && x.count > 0 && !ownItem(x.id) && (x.def?.cat ?? game.items?.get?.(x.id)?.cat) === cat)
      .sort((a, b) => (a.def?.sell || 0) - (b.def?.sell || 0));
  }
  function deliver(i) {
    const q = ensureBoard().reqs[i];
    if (!q || q.done) return false;
    const have = invOfCat(q.cat);
    if (have.reduce((a, x) => a + x.count, 0) < q.n) { toast('数量还不够哦', '📌'); return false; }
    let need = q.n;
    for (const x of have) {
      const k = Math.min(need, x.count);
      if (k > 0 && game.inv?.remove?.(x.id, k)) need -= k;
      if (need <= 0) break;
    }
    if (need > 0) { toast('交付失败，请再试一次', '📌'); return false; }
    q.done = true;
    game.coins?.add?.(q.coins);
    game.addXp?.(q.xp);
    if (q.poster) addFriend(NPC_BY_ID[q.poster], 15);
    sfx('coin');
    const bc = BOARD_CATS.find((b) => b.cat === q.cat);
    toast(`委托完成：${bc?.name || q.cat}×${q.n}  🌰${q.coins} ⭐${q.xp}`, '📌');
    try { game.emit?.('quest:complete', { id: 'hall_board_' + q.cat, board: true }); } catch (err) { console.warn('[hall]', err); }
    dirty = true;
    save();
    return true;
  }
  function openBoard() {
    const ui = game.ui;
    if (!ui?.openPanel) return;
    ui.openPanel({ id: 'hall_board', title: '📌 委托告示板', width: 440, render: (body) => renderBoard(body) });
  }
  function renderBoard(body) {
    body.textContent = '';
    const b = ensureBoard();
    body.append(el('div', 'cv-muted hall-note', '居民们的小请求，每天清晨更新。交付对应的物品，就能得到松果、经验和委托人的好感。'));
    const list = el('div', 'hall-list');
    b.reqs.forEach((q, i) => {
      const bc = BOARD_CATS.find((x) => x.cat === q.cat) || { name: q.cat, icon: '📦' };
      const have = invOfCat(q.cat).reduce((a, x) => a + x.count, 0);
      const poster = NPC_BY_ID[q.poster];
      const c = el('div', 'cv-card hall-card');
      c.append(el('div', 'hall-qhead', `${bc.icon} 收集 ${q.n} 个${bc.name}`));
      const tpl = POST_LINES[q.line % POST_LINES.length] || POST_LINES[0];
      c.append(el('div', 'hall-desc', `${poster ? poster.portrait + ' ' + poster.name : '📝 匿名'}：「${tpl.replace('{n}', q.n).replace('{c}', bc.name)}」`));
      const g = el('div', 'hall-goal' + (have >= q.n ? ' ok' : ''));
      g.append(el('span', null, '背包里持有'), el('span', null, `${Math.min(have, q.n)}/${q.n}`));
      c.append(g, bar(Math.min(have, q.n) / q.n));
      c.append(el('div', 'hall-reward', `奖励：🌰${q.coins}  ⭐${q.xp}经验${poster ? '  ♥' + poster.name + '+15' : ''}`));
      const act = el('div', 'hall-actions');
      if (q.done) act.append(el('span', 'cv-muted', '✅ 已完成'));
      else {
        const btn = el('button', 'cv-btn primary', '交付');
        btn.type = 'button';
        btn.disabled = have < q.n;
        btn.addEventListener('click', () => { if (deliver(i)) renderBoard(body); });
        act.append(btn);
      }
      c.append(act);
      list.append(c);
    });
    body.append(list);
    const done = b.reqs.filter((q) => q.done).length;
    body.append(el('div', 'cv-muted hall-note', `今日已完成 ${done}/${b.reqs.length}`));
  }
  function bar(f) {
    const w = el('div', 'hall-bar');
    const i = el('i');
    i.style.width = Math.round(Math.max(0, Math.min(1, f)) * 100) + '%';
    w.append(i);
    return w;
  }

  // ------------------------------------------------------------------ quest log panel
  let logTab = 'active';
  let logPanel = null;
  function markSeen() {
    const s = S();
    for (const id of order) if (status(id) === 'available') s.seen[id] = 1;
    dirty = true;
  }
  function openLog(tab) {
    if (tab) logTab = tab;
    const ui = game.ui;
    if (!ui?.openPanel) return;
    markSeen();
    logPanel = ui.openPanel({
      id: 'hall_quests', title: '📜 任务日志', width: 480,
      render: (body) => renderLog(body),
      onClose: () => { logPanel = null; },
    });
  }
  function renderLog(body) {
    body.textContent = '';
    const groups = { active: [], avail: [], done: [] };
    for (const id of order) {
      const st = status(id);
      if (st === 'active' || st === 'ready') groups.active.push([id, st]);
      else if (st === 'available') groups.avail.push([id, st]);
      else if (st === 'done') groups.done.push([id, st]);
    }
    groups.active.sort((a, b) => (a[1] === 'ready' ? 0 : 1) - (b[1] === 'ready' ? 0 : 1) ||
      (defs.get(a[0]).chain === 'main' ? 0 : 1) - (defs.get(b[0]).chain === 'main' ? 0 : 1));
    groups.avail.sort((a, b) => (defs.get(a[0]).chain === 'main' ? 0 : 1) - (defs.get(b[0]).chain === 'main' ? 0 : 1));
    groups.done.reverse();
    const tabs = el('div', 'cv-tabs');
    const TABS = [['active', `进行中 ${groups.active.length}`], ['avail', `可接取 ${groups.avail.length}`], ['done', `已完成 ${groups.done.length}`], ['npcs', '居民']];
    for (const [k, label] of TABS) {
      const t = el('button', 'cv-tab' + (logTab === k ? ' active' : ''), label);
      t.type = 'button';
      t.addEventListener('click', () => { if (logTab !== k) { logTab = k; sfx('click'); renderLog(body); } });
      tabs.append(t);
    }
    body.append(tabs);
    const list = el('div', 'hall-list');
    body.append(list);
    if (logTab === 'npcs') { renderResidents(list); return; }
    if (logTab === 'active') {
      const b = ensureBoard();
      list.append(el('div', 'cv-muted hall-note', `📌 今日委托 ${b.reqs.filter((q) => q.done).length}/${b.reqs.length}（议事厅告示板）`));
    }
    const items = groups[logTab] || [];
    if (!items.length) {
      const msg = logTab === 'active' ? '暂时没有进行中的任务。找头顶有「!」的居民聊聊吧！'
        : logTab === 'avail' ? '暂时没有可接取的任务。完成主线、提升等级会解锁更多。' : '还没有完成的任务。';
      list.append(el('div', 'cv-muted hall-empty', msg));
      return;
    }
    for (const [id, st] of items) list.append(questCard(id, st, body));
  }
  function questCard(id, st, body) {
    const def = defs.get(id);
    const c = el('div', 'cv-card hall-card');
    const h = el('div', 'hall-qhead');
    h.append(el('span', 'hall-tag' + (def.chain === 'main' ? '' : ' side'), def.chain === 'main' ? '主线' : (def.chain === 'side' ? '支线' : '任务')));
    h.append(el('span', null, def.title));
    if (st === 'ready') h.append(el('span', 'hall-tag ready', '可交付'));
    c.append(h);
    const where = giverWhere(def);
    c.append(el('div', 'cv-muted hall-giver', `👤 ${giverName(def)}${NPC_BY_ID[def.giver] ? '（' + NPC_BY_ID[def.giver].job + '）' : ''}${where ? ' · 📍' + where : ''}`));
    if (def.desc) c.append(el('div', 'hall-desc', def.desc));
    const prog = progressOf(id);
    for (const g of prog) {
      const row = el('div', 'hall-goal' + (g.have >= g.count ? ' ok' : ''));
      row.append(el('span', null, (g.have >= g.count ? '✓ ' : '• ') + g.label));
      if (st !== 'available') row.append(el('span', null, `${g.have}/${g.count}`));
      c.append(row);
      if (st === 'active' || st === 'ready') c.append(bar(g.have / g.count));
    }
    c.append(el('div', 'hall-reward', `奖励：${rewardText(def.reward)}`));
    const act = el('div', 'hall-actions');
    const placed = !!npcEnt[def.giver];
    if (st === 'available') {
      if (placed) act.append(el('span', 'cv-muted', `去${where}找${giverName(def)}接取（头顶有「!」）`));
      else {
        const b = el('button', 'cv-btn primary', '接受任务');
        b.type = 'button';
        b.addEventListener('click', () => { accept(id, false); renderLog(body); });
        act.append(b);
      }
    } else if (st === 'ready') {
      if (placed) act.append(el('span', 'cv-muted', `回去找${giverName(def)}领取奖励（头顶有「?」）`));
      else {
        const b = el('button', 'cv-btn primary', '领取奖励');
        b.type = 'button';
        b.addEventListener('click', () => { complete(id); renderLog(body); });
        act.append(b);
      }
    }
    if (act.childNodes.length) c.append(act);
    return c;
  }
  function renderResidents(list) {
    const s = S(), d = day();
    list.append(el('div', 'cv-muted hall-note', '每天聊天 ♥+25；送礼按喜好加减好感。2/4/6/8/10 颗心时居民会回礼。'));
    for (const npc of NPCS) {
      const e = npcEnt[npc.id];
      const c = el('div', 'cv-card hall-card hall-res');
      c.append(el('div', 'hall-pt', npc.portrait));
      const info = el('div');
      info.append(el('div', 'hall-qhead', `${npc.name} · ${npc.job}`));
      info.append(el('div', 'cv-muted hall-giver', `${npc.trait}　📍${e ? (game.scenes?.[e.scene]?.name || e.scene) : '外出中'}`));
      const h = hearts(npc.id);
      const hs = el('div', 'hall-hearts', '♥'.repeat(h));
      hs.append(el('i', null, '♡'.repeat(10 - h)));
      info.append(hs);
      const known = s.known[npc.id] || {};
      const loves = [], hates = [], likes = [];
      for (const iid in known) {
        const ic = game.items?.get?.(iid)?.icon || '❔';
        if (known[iid] === 'love') loves.push(ic); else if (known[iid] === 'hate') hates.push(ic); else if (known[iid] === 'like') likes.push(ic);
      }
      const today = `今天：${s.talkDay[npc.id] === d ? '💬已聊天' : '💬未聊天'} ${s.giftDay[npc.id] === d ? '🎁已送礼' : '🎁未送礼'}`;
      const prefs = (loves.length ? `  💖${loves.join('')}` : '') + (likes.length ? `  😊${likes.join('')}` : '') + (hates.length ? `  😣${hates.join('')}` : '');
      info.append(el('div', 'hall-giver', today + prefs));
      c.append(info);
      list.append(c);
    }
  }

  // ------------------------------------------------------------------ markers / badge refresh
  let markers = {}, targets = {}, boardPending = false;
  function refresh() {
    dirty = false;
    const s = S();
    const m = {}, tg = {};
    let badge = 0;
    const auto = [];
    for (const id of order) {
      const def = defs.get(id);
      const st = status(id);
      if (st === 'available' || st === 'ready') {
        if (!npcEnt[def.giver]) { auto.push([st, id]); continue; }
        if (st === 'ready') { m[def.giver] = '?'; badge++; }
        else { if (m[def.giver] !== '?') m[def.giver] = '!'; if (!s.seen[id]) badge++; }
      } else if (st === 'active') {
        const q = s.quests[id];
        def.goals.forEach((g, i) => {
          if (g.event === 'npc:talk' && g.match && typeof g.match.npcId === 'string' && ((q?.p?.[i]) || 0) < g.count) tg[g.match.npcId] = 1;
        });
      }
    }
    markers = m; targets = tg;
    try { boardPending = ensureBoard().reqs.some((q) => !q.done); } catch (_) { boardPending = false; }
    try { game.ui?.setBadge?.('hall_quests', badge); } catch (_) { /* ignore */ }
    // quests whose giver is not a placed resident are handled automatically
    for (const [st, id] of auto) { if (st === 'available') accept(id, false); else complete(id); }
    if (logPanel) { try { logPanel.refresh?.(); } catch (_) { /* ignore */ } }
  }

  // ------------------------------------------------------------------ chirp fallback drawing
  const WA = { x: 0, y: 0, headR: 15, dir: 'down', scale: 1 };
  const SLOTS = ['outfit', 'accessory', 'hat'];
  function chirpFallback(c, x, y, look, dir, moving) {
    const bob = moving ? (Math.floor((game.time || 0) * 8) % 2 ? -1.5 : 0) : Math.sin((game.time || 0) * 2) * 0.6;
    const r = 15, cy = y - 16 + bob;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 11, 4, 0, 0, 7); c.fill();
    c.strokeStyle = '#e09f3e'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - 5, y - 4); c.lineTo(x - 5, y); c.moveTo(x + 5, y - 4); c.lineTo(x + 5, y); c.stroke();
    c.fillStyle = look.tuft || '#e07a3f';
    c.beginPath(); c.ellipse(x - 3, cy - r - 2, 2.5, 5, -0.5, 0, 7); c.ellipse(x + 1, cy - r - 4, 2.5, 6, 0, 0, 7); c.ellipse(x + 5, cy - r - 2, 2.5, 5, 0.5, 0, 7); c.fill();
    c.fillStyle = look.body || '#f2c14e'; c.beginPath(); c.arc(x, cy, r, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1; c.stroke();
    const off = dir === 'left' ? -4 : dir === 'right' ? 4 : 0;
    c.fillStyle = 'rgba(0,0,0,.10)';
    if (dir !== 'right') { c.beginPath(); c.ellipse(x - r + 2, cy + 3, 4, 7, 0.3, 0, 7); c.fill(); }
    if (dir !== 'left') { c.beginPath(); c.ellipse(x + r - 2, cy + 3, 4, 7, -0.3, 0, 7); c.fill(); }
    if (dir !== 'up') {
      c.fillStyle = look.belly || '#fff3d6'; c.beginPath(); c.ellipse(x + off * 0.6, cy + 5, 9, 8, 0, 0, 7); c.fill();
      c.fillStyle = '#2b2118';
      c.beginPath(); c.arc(x + off - 5, cy - 3, 2, 0, 7); c.arc(x + off + 5, cy - 3, 2, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x + off - 4.4, cy - 3.7, 0.7, 0, 7); c.arc(x + off + 5.6, cy - 3.7, 0.7, 0, 7); c.fill();
      c.globalAlpha = 0.7; c.fillStyle = look.cheek || '#ff9aa2';
      c.beginPath(); c.arc(x + off - 9, cy + 2, 2.6, 0, 7); c.arc(x + off + 9, cy + 2, 2.6, 0, 7); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#f4a261'; c.beginPath();
      c.moveTo(x + off - 2.5, cy); c.lineTo(x + off + 2.5, cy); c.lineTo(x + off + off * 0.5, cy + 3.5); c.closePath(); c.fill();
    }
    WA.x = x; WA.y = cy - r; WA.headR = r; WA.dir = dir;
    for (let k = 0; k < SLOTS.length; k++) {
      const fn = WEAR[look[SLOTS[k]]];
      if (fn) { try { fn(c, WA); } catch (_) { /* ignore */ } }
    }
  }
  function drawMarker(c, x, y, m) {
    c.fillStyle = m === '?' ? '#7bd389' : m === '!' ? '#ffd23f' : '#ffffff';
    c.strokeStyle = 'rgba(60,40,10,.8)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 3, y + 7); c.lineTo(x, y + 12); c.lineTo(x + 3, y + 7); c.closePath(); c.fill();
    c.fillStyle = '#4a3000'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = m === '…' ? 'bold 10px sans-serif' : 'bold 12px sans-serif';
    c.fillText(m, x, y + 1);
  }
  const OPT = { dir: 'down', frame: 0, scale: 1, moving: false };
  function drawNpc(e, c) {
    const npc = e.npc;
    c.save();
    let drawn = false;
    if (game.art?.drawChirp) {
      OPT.dir = e.dir; OPT.frame = e.frame; OPT.moving = e.moving;
      try { game.art.drawChirp(c, e.x, e.y, npc.look, OPT); drawn = true; } catch (_) { drawn = false; }
    }
    if (!drawn) chirpFallback(c, e.x, e.y, npc.look, e.dir, e.moving);
    const m = markers[npc.id] || (targets[npc.id] ? '…' : null);
    if (m) drawMarker(c, e.x, e.y - 62 + Math.sin((game.time || 0) * 4 + npc.idx) * 2, m);
    const p = game.player;
    if (p && Math.abs(p.x - e.x) < 80 && Math.abs(p.y - e.y) < 80) {
      c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.9)'; c.strokeText(npc.name, e.x, e.y - 47);
      c.fillStyle = '#4a3426'; c.fillText(npc.name, e.x, e.y - 47);
    }
    c.restore();
  }

  // ------------------------------------------------------------------ NPC wandering
  function okPos(sid, x, y) {
    const sc = game.scenes?.[sid];
    if (!sc) return false;
    if (x < 16 || y < 16 || x > sc.w * T - 16 || y > sc.h * T - 8) return false;
    try { if (sc.isSolid?.(x, y)) return false; } catch (_) { return false; }
    const ps = sc.portals || [];
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (x > p.x - 18 && x < p.x + p.w + 18 && y > p.y - 18 && y < p.y + p.h + 18) return false;
    }
    return true;
  }
  function wander(e, dt) {
    if (game.scene?.id !== e.scene) return;
    e.frame = Math.floor((game.time || 0) * 6) % 4;
    if (e.talking) { e.moving = false; return; }
    const p = game.player;
    if (e.tx == null) {
      e.moving = false;
      e.wait -= dt;
      if (e.wait <= 0) {
        const R = e.npc.wander ?? 32;
        const a = Math.random() * Math.PI * 2, rr = R * (0.3 + 0.7 * Math.random());
        const tx = e.hx + Math.cos(a) * rr, ty = e.hy + Math.sin(a) * rr * 0.6;
        if (R > 0 && okPos(e.scene, tx, ty)) { e.tx = tx; e.ty = ty; } else e.wait = 0.8 + Math.random();
      }
      return;
    }
    if (p && Math.abs(p.x - e.x) < 28 && Math.abs(p.y - e.y) < 22) { e.moving = false; return; }
    const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy);
    if (d < 1.5) { e.tx = null; e.wait = 2 + Math.random() * 4; e.moving = false; return; }
    const step = Math.min(d, 24 * dt);
    const nx = e.x + dx / d * step, ny = e.y + dy / d * step;
    if (!okPos(e.scene, nx, ny)) { e.tx = null; e.wait = 1; e.moving = false; return; }
    e.x = nx; e.y = ny; e.moving = true;
    e.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
  }
  function makeNpcEntity(npc, sid, sp) {
    const e = {
      id: 'npc_' + npc.id, scene: sid, x: sp.x, y: sp.y, hx: sp.x, hy: sp.y,
      w: 18, h: 10, solid: true, radius: npc.radius || 52, promptY: 74,
      dir: 'down', frame: 0, moving: false, talking: false, tx: null, ty: null, wait: 1 + Math.random() * 3, npc,
      get prompt() { const m = markers[npc.id]; return m === '?' ? `交任务 · ${npc.name}` : m === '!' ? `有事相托 · ${npc.name}` : `和${npc.name}聊天`; },
      interact() { talkTo(npc); },
      update(dt) { wander(e, dt); },
      draw(ctx) { drawNpc(e, ctx); },
    };
    game.addEntity?.(e);
    npcEnt[npc.id] = e;
  }
  function placeNpcs() {
    const used = {};
    const take = (sid, key) => { (used[sid] = used[sid] || new Set()).add(key); };
    const free = (sid, key) => !(used[sid] && used[sid].has(key));
    const pending = [];
    for (const npc of NPCS) {   // pass 1: exact home spot
      const sc = game.scenes?.[npc.scene];
      const sp = sc?.spots?.[npc.spot];
      if (sc && sp && free(npc.scene, npc.spot) && Number.isFinite(sp.x) && Number.isFinite(sp.y)) {
        take(npc.scene, npc.spot); makeNpcEntity(npc, npc.scene, sp);
      } else pending.push(npc);
    }
    for (const npc of pending) {  // pass 2: any free npc spot in home scene, then alternates
      for (const sid of [npc.scene, ...(npc.alt || [])]) {
        const sc = game.scenes?.[sid];
        if (!sc || !sc.spots) continue;
        const key = Object.keys(sc.spots).find((k) => /^npc/.test(k) && free(sid, k) && Number.isFinite(sc.spots[k]?.x));
        if (!key) continue;
        take(sid, key); makeNpcEntity(npc, sid, sc.spots[key]);
        break;
      }
    }
  }

  // ------------------------------------------------------------------ hall scene
  const SOLIDS = [
    [28, 0, 172, 116],    // bookshelves (x0, y0, x1, y1)
    [204, 92, 372, 130],  // reception desk
    [80, 198, 140, 228],  // reading table
    [96, 304, 164, 326],  // bench
    [34, 322, 56, 342],   // plant (left)
    [530, 92, 552, 110],  // plant (right)
  ];
  function isSolid(px, py) {
    if (px < 24 || px > PW - 24) return true;
    if (py < 74) return true;
    if (py > 350 && (px < 258 || px > 318 || py > 382)) return true;
    for (let i = 0; i < SOLIDS.length; i++) {
      const r = SOLIDS[i];
      if (px > r[0] && px < r[2] && py > r[1] && py < r[3]) return true;
    }
    return false;
  }
  const BOOK_COLS = ['#c1121f', '#2a9d8f', '#e9c46a', '#457b9d', '#8d6cab', '#f4a261', '#6a994e', '#d62f6b', '#3d5a80'];
  const BOOKS = [];
  {
    const r = rng(4242);
    for (const bottom of [40, 66, 92]) {
      let x = 39;
      while (x < 158) {
        const w = 5 + Math.floor(r() * 5), h = 13 + Math.floor(r() * 8);
        if (x + w > 161) break;
        BOOKS.push({ x, y: bottom - h, w, h, c: BOOK_COLS[Math.floor(r() * BOOK_COLS.length)] });
        x += w + (r() < 0.15 ? 4 : 1);
      }
    }
  }
  const NOTES = [[440, 15, '#fffdf0'], [466, 19, '#ffe8a3'], [496, 14, '#ffd6e0'], [446, 34, '#d8f3dc'], [474, 37, '#fffdf0'], [502, 33, '#cde7ff']];
  const SKY = { morning: '#bfe3ff', day: '#9fd3ff', evening: '#ffb27a', night: '#26305a' };
  function drawFloor(c, v) {
    const art = game.art;
    const x0 = Math.max(0, Math.floor(v.x / T)), x1 = Math.min(17, Math.floor((v.x + v.w) / T));
    const y0 = Math.max(2, Math.floor(v.y / T)), y1 = Math.min(11, Math.floor((v.y + v.h) / T));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const px = tx * T, py = ty * T;
        if (art?.drawTile) { try { art.drawTile(c, 'floor', px, py); continue; } catch (_) { /* fall back */ } }
        c.fillStyle = ((tx + ty) & 1) ? '#d6a46a' : '#cf9b5f'; c.fillRect(px, py, T, T);
        c.fillStyle = 'rgba(90,55,25,.15)'; c.fillRect(px, py + T - 2, T, 2); c.fillRect(px + ((ty & 1) ? 10 : 22), py, 1, T);
      }
    }
  }
  function drawRug(c) {
    c.fillStyle = '#9e3d2c'; c.fillRect(196, 158, 184, 160);
    c.strokeStyle = '#e9c46a'; c.lineWidth = 3; c.strokeRect(204, 166, 168, 144);
    c.strokeStyle = 'rgba(233,196,106,.5)'; c.lineWidth = 1; c.strokeRect(212, 174, 152, 128);
    c.fillStyle = 'rgba(233,196,106,.3)'; c.beginPath(); c.ellipse(288, 238, 34, 24, 0, 0, 7); c.fill();
    emoji(c, '🌰', 288, 238, 22);
  }
  function drawBackWall(c) {
    c.fillStyle = '#f5e6c8'; c.fillRect(0, 0, PW, 74);
    c.fillStyle = 'rgba(205,165,110,.22)'; for (let x = 6; x < PW; x += 24) c.fillRect(x, 6, 8, 46);
    c.fillStyle = '#9c6a44'; c.fillRect(0, 52, PW, 22);
    c.fillStyle = '#7d5232'; c.fillRect(0, 52, PW, 3); c.fillRect(0, 71, PW, 3); c.fillRect(0, 0, PW, 6);
    const ph = phase(), w = weather();
    let sky = SKY[ph] || SKY.day;
    if (ph !== 'night' && w === 'rain') sky = '#8d9db0'; else if (ph !== 'night' && w === 'cloudy') sky = '#b8c7d6';
    for (const wx of [180, 352]) {
      c.fillStyle = '#7d5232'; c.fillRect(wx - 3, 9, 50, 38);
      c.fillStyle = sky; c.fillRect(wx, 12, 44, 32);
      if (ph === 'night') { c.fillStyle = '#fff6c2'; c.fillRect(wx + 30, 17, 3, 3); c.fillRect(wx + 10, 25, 2, 2); c.fillRect(wx + 36, 34, 2, 2); }
      else if (w === 'rain') {
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1; c.beginPath();
        const o = ((game.time || 0) * 30) % 8;
        for (let k = 0; k < 6; k++) { const rx = wx + 4 + k * 7, ry = 14 + ((k * 5 + o) % 26); c.moveTo(rx, ry); c.lineTo(rx - 1, ry + 4); }
        c.stroke();
      } else { c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(wx + 14, 24, 8, 3, 0, 0, 7); c.ellipse(wx + 30, 34, 6, 2, 0, 0, 7); c.fill(); }
      c.fillStyle = '#7d5232'; c.fillRect(wx + 21, 12, 2, 32); c.fillRect(wx, 27, 44, 2);
      c.fillStyle = '#e9d5b0'; c.fillRect(wx - 5, 45, 54, 4);
    }
    c.fillStyle = '#7d5232'; c.fillRect(234, 8, 108, 3);
    c.fillStyle = '#c8553d'; c.beginPath();
    c.moveTo(238, 10); c.lineTo(338, 10); c.lineTo(338, 34); c.lineTo(288, 41); c.lineTo(238, 34); c.closePath(); c.fill();
    c.fillStyle = '#ffe8a3'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('啾啾谷议事厅', 288, 22);
  }
  function drawShelves(c) {
    c.fillStyle = '#6f4426'; c.fillRect(32, 12, 136, 104);
    c.fillStyle = '#4e2f19'; c.fillRect(37, 16, 126, 78);
    for (let i = 0; i < BOOKS.length; i++) { const b = BOOKS[i]; c.fillStyle = b.c; c.fillRect(b.x, b.y, b.w, b.h); }
    c.fillStyle = '#8a5a35'; c.fillRect(34, 40, 132, 4); c.fillRect(34, 66, 132, 4); c.fillRect(34, 92, 132, 4);
    c.fillStyle = '#7d5232'; c.fillRect(36, 96, 128, 18);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.strokeRect(36.5, 96.5, 63, 17); c.strokeRect(100.5, 96.5, 63, 17);
    c.fillStyle = '#e9c46a'; c.fillRect(65, 104, 6, 2); c.fillRect(129, 104, 6, 2);
    c.fillStyle = '#fffdf0'; c.fillRect(44, 4, 112, 9);
    c.fillStyle = '#6f4426'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('图书角 · 请保持安静', 100, 8.5);
  }
  function drawBoardArt(c) {
    c.fillStyle = '#6f4426'; c.fillRect(430, 8, 100, 50);
    c.fillStyle = '#c9965a'; c.fillRect(434, 12, 92, 42);
    for (const [x, y, col] of NOTES) {
      c.fillStyle = col; c.fillRect(x, y, 20, 15);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 3, y + 6, 14, 1); c.fillRect(x + 3, y + 9, 10, 1);
      c.fillStyle = '#e63946'; c.beginPath(); c.arc(x + 10, y + 2, 1.8, 0, 7); c.fill();
    }
    c.fillStyle = '#7d5232'; c.fillRect(458, 56, 44, 11);
    c.fillStyle = '#ffe8a3'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('委托告示板', 480, 61.5);
  }
  function drawTable(c) {
    for (const cx of [66, 154]) {
      c.fillStyle = '#8a5a35'; c.fillRect(cx - 9, 204, 18, 16);
      c.fillStyle = '#b5835a'; c.fillRect(cx - 9, 200, 18, 6);
    }
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(110, 228, 30, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#6f4426'; c.fillRect(106, 212, 8, 16);
    c.fillStyle = '#b07d4f'; c.beginPath(); c.ellipse(110, 210, 30, 12, 0, 0, 7); c.fill();
    c.fillStyle = '#c99a66'; c.beginPath(); c.ellipse(110, 208, 26, 9, 0, 0, 7); c.fill();
    c.fillStyle = '#fffaf0'; c.fillRect(96, 203, 12, 8); c.fillRect(109, 203, 12, 8);
    c.fillStyle = '#d4c4a8'; c.fillRect(108, 203, 1, 8);
    c.fillStyle = '#6b4f3a'; c.fillRect(129, 196, 2, 10);
    c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(123, 198); c.lineTo(137, 198); c.lineTo(133, 190); c.lineTo(127, 190); c.closePath(); c.fill();
  }
  function drawBench(c) {
    c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(98, 322, 64, 4);
    c.fillStyle = '#8a5a35'; c.fillRect(100, 298, 60, 6);
    c.fillStyle = '#6f4426'; c.fillRect(104, 304, 4, 10); c.fillRect(152, 304, 4, 10);
    c.fillStyle = '#b5835a'; c.fillRect(96, 310, 68, 8);
    c.fillStyle = '#6f4426'; c.fillRect(100, 318, 4, 6); c.fillRect(156, 318, 4, 6);
  }
  function drawPlant(c, x, y) {
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(x, y, 11, 4, 0, 0, 7); c.fill();
    c.fillStyle = '#4f9d4a';
    c.beginPath(); c.arc(x - 6, y - 20, 7, 0, 7); c.arc(x + 6, y - 21, 7, 0, 7); c.arc(x, y - 28, 8, 0, 7); c.fill();
    c.fillStyle = '#6fbf5f'; c.beginPath(); c.arc(x - 2, y - 25, 4, 0, 7); c.arc(x + 4, y - 18, 3, 0, 7); c.fill();
    c.fillStyle = '#c0603a'; c.beginPath(); c.moveTo(x - 9, y - 13); c.lineTo(x + 9, y - 13); c.lineTo(x + 7, y); c.lineTo(x - 7, y); c.closePath(); c.fill();
    c.fillStyle = '#a14f2e'; c.fillRect(x - 10, y - 15, 20, 3);
  }
  function drawWallsAndDoor(c) {
    c.fillStyle = '#8a5a35'; c.fillRect(0, 0, 24, PH); c.fillRect(PW - 24, 0, 24, PH);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(20, 0, 4, PH); c.fillRect(PW - 24, 0, 4, PH);
    c.fillStyle = '#8a5a35'; c.fillRect(0, 352, 256, 32); c.fillRect(320, 352, PW - 320, 32);
    c.fillStyle = '#6f4426'; c.fillRect(0, 352, 256, 4); c.fillRect(320, 352, PW - 320, 4);
    c.fillStyle = '#3d2817'; c.fillRect(256, 356, 64, 28);
    c.fillStyle = '#5c3b23'; c.fillRect(252, 348, 5, 36); c.fillRect(319, 348, 5, 36);
    c.fillStyle = '#e9c46a'; c.fillRect(262, 338, 52, 13);
    c.fillStyle = '#c8553d'; c.fillRect(266, 341, 44, 7);
    c.fillStyle = '#ffe8a3'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('⬇ 小镇', 288, 371);
  }
  function drawGround(c, view) {
    const v = view || { x: 0, y: 0, w: PW, h: PH };
    c.save();
    drawFloor(c, v);
    drawRug(c);
    drawBackWall(c);
    drawShelves(c);
    drawBoardArt(c);
    drawTable(c);
    drawBench(c);
    drawPlant(c, 45, 340);
    drawPlant(c, 541, 108);
    drawWallsAndDoor(c);
    c.restore();
  }
  function drawDesk(c) {
    c.save();
    c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(206, 128, 166, 5);
    c.fillStyle = '#7a4a2a'; c.fillRect(206, 88, 164, 42);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1;
    for (let i = 0; i < 4; i++) c.strokeRect(214.5 + i * 40, 96.5, 32, 26);
    c.fillStyle = '#c98f5d'; c.fillRect(202, 76, 172, 13);
    c.fillStyle = '#dba574'; c.fillRect(202, 76, 172, 3);
    c.fillStyle = '#e9c46a'; c.fillRect(266, 104, 44, 13);
    c.fillStyle = '#5a3b1f'; c.font = 'bold 8px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('接待处', 288, 110.5);
    c.fillStyle = '#fffdf0'; c.fillRect(214, 70, 18, 8); c.fillRect(216, 67, 16, 4);
    c.fillStyle = '#2b2d42'; c.fillRect(346, 70, 8, 8);
    emoji(c, '🛎️', 246, 72, 11);
    emoji(c, '🌼', 362, 70, 12);
    c.restore();
  }
  function drawBoardEnt(c) {
    if (!boardPending) return;
    c.save();
    drawMarker(c, 524, 12 + Math.sin((game.time || 0) * 4) * 1.5, '!');
    c.restore();
  }

  game.registerScene?.({
    id: 'hall', name: '议事厅', w: 18, h: 12,
    spawn: { x: 288, y: 322 },
    arrivals: { town: { x: 288, y: 322 } },
    spots: { npc1: { x: 288, y: 86 }, npc2: { x: 176, y: 262 }, npc3: { x: 470, y: 196 }, npc4: { x: 392, y: 262 }, clerk: { x: 470, y: 282 } },
    music: 'town',
    drawGround,
    isSolid,
    portals: [{ x: 258, y: 358, w: 60, h: 26, to: 'town', label: '小镇' }],
    onEnter() {
      const s = S();
      if (!s.visited) { s.visited = true; toast('议事厅：右边的告示板每天有新委托，左边的书架可以看书。', '🏛️'); }
    },
  });

  // ------------------------------------------------------------------ public NPC API (extra)
  game.npcs = {
    list: () => NPCS.map((n) => ({ id: n.id, name: n.name, job: n.job, scene: npcEnt[n.id]?.scene || null, hearts: hearts(n.id) })),
    get: (id) => NPC_BY_ID[id] || null,
    hearts,
    addFriendship: (id, pts) => addFriend(NPC_BY_ID[id], pts),
    talk: (id) => { if (NPC_BY_ID[id]) talkTo(NPC_BY_ID[id]); },
  };

  const CSS = `
.hall-list{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.hall-card{padding:10px}
.hall-qhead{display:flex;align-items:center;gap:6px;font-weight:bold;flex-wrap:wrap}
.hall-tag{font-size:11px;padding:1px 7px;border-radius:9px;background:#ffd166;color:#5a3d00;font-weight:normal}
.hall-tag.side{background:#cde7ff;color:#1d3557}
.hall-tag.ready{background:#7bd389;color:#0b3d1a}
.hall-giver{font-size:12px;margin-top:3px}
.hall-desc{font-size:13px;margin:5px 0;line-height:1.5}
.hall-goal{font-size:12px;margin-top:4px;display:flex;justify-content:space-between;gap:8px}
.hall-goal.ok{color:#2d8a4e}
.hall-bar{height:6px;border-radius:3px;background:rgba(0,0,0,.12);overflow:hidden;margin-top:3px}
.hall-bar>i{display:block;height:100%;background:#6ab04c;border-radius:3px}
.hall-reward{font-size:12px;margin-top:6px}
.hall-actions{margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px}
.hall-note{font-size:12px;margin:2px 0 4px}
.hall-empty{padding:18px 8px;text-align:center}
.hall-res{display:flex;gap:10px;align-items:flex-start}
.hall-pt{font-size:28px;line-height:1;width:36px;text-align:center;flex:none}
.hall-hearts{color:#e5486b;letter-spacing:1px;font-size:13px;margin-top:2px}
.hall-hearts i{color:#c9c9c9;font-style:normal}
.hall-gift-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:6px}
.hall-gift{display:flex;flex-direction:column;align-items:center;gap:2px;padding:8px 4px;position:relative;cursor:pointer}
.hall-gift .ic{font-size:24px}
.hall-gift .nm{font-size:12px}
.hall-gift .ct{font-size:11px}
.hall-gift .rx{position:absolute;top:2px;right:4px;font-size:13px}
`;

  // ------------------------------------------------------------------ system
  let welcomeT = -1;
  game.registerSystem?.({
    id: 'hall',
    init() {
      const s = S();
      placeNpcs();
      game.addEntity?.({ id: 'hall_desk', scene: 'hall', x: 288, y: 130, w: 1, h: 1, solid: false, draw: (ctx) => drawDesk(ctx) });
      game.addEntity?.({ id: 'hall_board', scene: 'hall', x: 480, y: 84, w: 1, h: 1, solid: false, radius: 50, prompt: '查看委托告示板',
        interact: () => { if (!busy) openBoard(); }, draw: (ctx) => drawBoardEnt(ctx) });
      game.addEntity?.({ id: 'hall_books', scene: 'hall', x: 100, y: 124, w: 1, h: 1, solid: false, radius: 46, prompt: '从书架上取一本书',
        interact: () => { readBooks(); }, draw() {} });
      try { game.ui?.addStyle?.(CSS); } catch (_) { /* ignore */ }
      try { game.ui?.addHudButton?.({ id: 'hall_quests', icon: '📜', label: '任务', onClick: () => openLog() }); } catch (_) { /* ignore */ }
      game.on?.('level:up', markDirty);
      game.on?.('day:new', markDirty);
      if (status('hall_m01') === 'available') accept('hall_m01', true);
      if (!s.started) welcomeT = 3;
      dirty = true;
    },
    update(dt) {
      for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t >= floats[i].life) floats.splice(i, 1); }
      if (welcomeT > 0) {
        welcomeT -= dt;
        if (welcomeT <= 0) {
          S().started = true;
          toast('你收到一封欢迎信：去小镇的议事厅找蓬蓬镇长报到吧！点 📜 查看任务。', '✉️');
        }
      }
      if (dirty) refresh();
    },
    drawWorld(c) {
      if (!floats.length) return;
      const sid = game.scene?.id;
      c.save();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 12px sans-serif';
      for (let i = 0; i < floats.length; i++) {
        const f = floats[i];
        if (f.scene !== sid) continue;
        const k = f.t / f.life;
        c.globalAlpha = Math.max(0, 1 - k);
        c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.strokeText(f.text, f.x, f.y - k * 24);
        c.fillStyle = f.col; c.fillText(f.text, f.x, f.y - k * 24);
      }
      c.restore();
    },
  });
}
