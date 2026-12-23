// 啾啾谷 — forest module: 雾松林 (foraging, bug catching, mining, tree shaking)
export default function install(game) {
  const W = 44, H = 34, T = 32;
  const SID = 'forest';
  // tile kinds
  const GR = 0, TR = 1, WA = 2, BR = 3, PA = 4, RW = 5, FL = 6, CF = 7, MO = 8;

  // ---------- helpers ----------
  function hash(x, y, s = 0) {
    let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  }
  function lcg(seed) {
    let s = seed >>> 0;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const phase = () => {
    const c = game.clock?.phase?.();
    if (c) return c;
    const m = game.state?.time?.minutes ?? 480;
    return m < 330 || m >= 1230 ? 'night' : m < 600 ? 'morning' : m < 1050 ? 'day' : 'evening';
  };
  const weather = () => game.clock?.weather?.() || 'sunny';
  const nowT = () => (game.now ? game.now() : 0);
  const curScene = () => (typeof game.scene === 'string' ? game.scene : game.scene?.id) || game.state?.player?.scene;
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const sfx = (n) => game.audio?.sfx?.(n);
  const tAnim = () => game.time || 0;

  const fresh = () => ({ gotNet: false, tipPick: false, picks: {}, rocks: {}, shaken: {}, caught: {}, stats: { forage: 0, bugs: 0, ore: 0, shake: 0 } });
  let _m = null;
  const M = () => { if (!_m) _m = game.mod('forest', fresh()); return _m; };

  // ---------- items ----------
  const FORAGE = {
    berry_wild:      { name: '野莓', icon: '🫐', sell: 12, xp: 2, respawn: 480, desc: '酸酸甜甜的林间野莓。' },
    mushroom_brown:  { name: '褐帽菇', icon: '🍄', sell: 18, xp: 3, respawn: 600, desc: '蘑菇林里最常见的菇。' },
    herb_mint:       { name: '凉叶薄荷', icon: '🌿', sell: 15, xp: 2, respawn: 480, desc: '闻一下就清醒了。' },
    nut_chestnut:    { name: '山栗子', icon: '🥜', sell: 10, xp: 2, respawn: 420, desc: '落在地上的饱满栗子。' },
    flower_bluebell: { name: '蓝铃花', icon: '💠', sell: 22, xp: 3, respawn: 720, desc: '花瓣像小铃铛。' },
    fern_shoot:      { name: '蕨芽', icon: '🌱', sell: 14, xp: 2, respawn: 540, desc: '卷卷的嫩蕨芽。' },
    cress_stream:    { name: '溪边水芹', icon: '🍀', sell: 16, xp: 2, respawn: 540, desc: '长在小溪边的清脆水芹。' },
    mushroom_glow:   { name: '夜光菇', icon: '✨', sell: 60, xp: 8, respawn: 900, cond: 'night', desc: '只在夜里发出幽幽微光。' },
    flower_moon:     { name: '月见花', icon: '🌼', sell: 48, xp: 7, respawn: 900, cond: 'night', desc: '只在夜里盛开的小花。' },
    herb_rain:       { name: '雨露草', icon: '☘️', sell: 45, xp: 6, respawn: 800, cond: 'rain', desc: '雨天才冒出头的水灵灵的草。' },
    mushroom_rain:   { name: '雨伞菇', icon: '🍄', sell: 40, xp: 6, respawn: 800, cond: 'rain', desc: '雨后撑开小伞的白菇。' },
  };
  const SURPRISE = {
    forest_honey:   { name: '野蜂蜜', icon: '🍯', sell: 70, cat: 'forage', desc: '从树洞里掉出来的一罐蜜。' },
    forest_feather: { name: '彩羽', icon: '🪶', sell: 40, cat: 'forage', desc: '不知哪只啾啾落下的漂亮羽毛。' },
  };
  const BUGS = {
    bug_butterfly:  { name: '彩翼蝶', icon: '🦋', sell: 30, rar: 0, base: 5, ph: { morning: 1, day: 1 }, rain: 'no', fly: 1 },
    bug_ladybug:    { name: '点点甲', icon: '🐞', sell: 22, rar: 0, base: 6, ph: { morning: 1, day: 1, evening: .6 }, rain: 'no' },
    bug_ant:        { name: '搬运蚁', icon: '🐜', sell: 12, rar: 0, base: 6, ph: { morning: 1, day: 1, evening: 1 }, speed: 18 },
    bug_caterpillar:{ name: '青葱毛虫', icon: '🐛', sell: 15, rar: 0, base: 5, ph: { morning: 1.2, day: 1 }, speed: 14 },
    bug_bee:        { name: '绒腰蜂', icon: '🐝', sell: 38, rar: 1, base: 4, ph: { day: 1, morning: .5 }, rain: 'no', fly: 1, speed: 44 },
    bug_beetle:     { name: '铁甲虫', icon: '🪲', sell: 45, rar: 1, base: 4, ph: { day: 1, evening: 1, morning: .5 }, speed: 22 },
    bug_cricket:    { name: '夜歌蟋蟀', icon: '🦗', sell: 35, rar: 0, base: 5, ph: { evening: 1, night: 1.2 }, speed: 38 },
    bug_spider:     { name: '银丝蛛', icon: '🕷️', sell: 50, rar: 1, base: 3, ph: { evening: .8, night: 1 }, speed: 26 },
    bug_snail:      { name: '雨露蜗牛', icon: '🐌', sell: 28, rar: 1, base: 6, ph: { morning: 1, day: 1, evening: 1, night: 1 }, rain: 'only', speed: 8 },
    bug_glowfly:    { name: '荧尾蝇', icon: '🪰', sell: 90, rar: 2, base: 2, ph: { night: 1 }, fly: 1, glow: 1, speed: 36 },
    bug_moonmoth:   { name: '月光蛾', icon: '🦋', sell: 160, rar: 2, base: 2, ph: { night: 1 }, fly: 1, glow: 1, speed: 30 },
    bug_stag:       { name: '金冠锹甲', icon: '🪲', sell: 180, rar: 2, base: 2, ph: { morning: 1 }, rain: 'no', speed: 20, gold: 1 },
  };
  const ORES = {
    ore_stone:  { name: '石块', icon: '🪨', sell: 5, desc: '普通的山石。' },
    ore_coal:   { name: '煤块', icon: '⚫', sell: 10, desc: '黑黑的，能烧很久。' },
    ore_copper: { name: '铜矿', icon: '🟧', sell: 28, desc: '橙红色的铜矿石。' },
    ore_silver: { name: '银矿', icon: '⚪', sell: 65, desc: '闪着冷光的银矿石。' },
    gem_amber:  { name: '琥珀', icon: '🟠', sell: 120, desc: '包着一小片暖光的琥珀。' },
    gem_sky:    { name: '天青石', icon: '💎', sell: 220, desc: '像一小块晴空。' },
  };
  const RAR_NAME = ['常见', '少见', '稀有'];

  function defineItems() {
    const d = game.items?.define?.bind(game.items);
    if (!d) return;
    for (const [id, f] of Object.entries(FORAGE)) {
      d({ id, name: f.name, icon: f.icon, desc: f.desc + (f.cond === 'night' ? '（夜晚限定）' : f.cond === 'rain' ? '（雨天限定）' : ''), cat: 'forage', buy: null, sell: f.sell, shop: null });
    }
    for (const [id, f] of Object.entries(SURPRISE)) d({ id, name: f.name, icon: f.icon, desc: f.desc, cat: f.cat, buy: null, sell: f.sell, shop: null });
    for (const [id, b] of Object.entries(BUGS)) {
      d({ id, name: b.name, icon: b.icon, desc: `${RAR_NAME[b.rar]}的虫子。` + (b.rain === 'only' ? '只在雨天出没。' : '') + (b.ph.night && !b.ph.day ? '夜里才出来。' : ''), cat: 'bug', buy: null, sell: b.sell, shop: null });
    }
    for (const [id, o] of Object.entries(ORES)) d({ id, name: o.name, icon: o.icon, desc: o.desc, cat: 'ore', buy: null, sell: o.sell, shop: null });
    d({ id: 'tool_net', name: '捕虫网', icon: '🥅', desc: '靠近虫子按互动键，在圈圈对准时出手！', cat: 'tool', buy: 120, sell: 30, shop: 'general',
        use: () => { toast('走到虫子旁边按互动键就能捕虫啦', '🥅'); return false; } });
    d({ id: 'tool_pickaxe', name: '小镐子', icon: '⛏️', desc: '敲碎林中的岩石，挖出矿石。', cat: 'tool', buy: 220, sell: 50, shop: 'general',
        use: () => { toast('走到岩石旁按互动键敲一敲', '⛏️'); return false; } });
  }

  // ---------- map ----------
  const grid = new Uint8Array(W * H);
  const idx = (x, y) => y * W + x;
  const SPOTS_T = { npc1: [36, 12], npc2: [37, 22], npc3: [13, 19], npc4: [25, 8] };
  const streamX = (y) => 19 + Math.round(1.6 * Math.sin(y * 0.35));

  function buildGrid() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const h = hash(x, y, 7);
      let k = h < 0.07 ? FL : GR;
      if (x >= 3 && x <= 14 && y >= 3 && y <= 13 && hash(x, y, 3) < 0.35) k = MO;
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      let p = d < 2 ? 1 : d < 5 ? 0.62 : 0.17;
      if (x >= 3 && x <= 14 && y >= 3 && y <= 13) p = Math.max(p, 0.36);
      if (hash(x, y, 1) < p) k = TR;
      grid[idx(x, y)] = k;
    }
    // clearings
    for (const [cx, cy, r] of [[36, 9, 5], [37, 22, 5], [27, 22, 3.5], [13, 19, 3.5], [25, 8, 3.5], [30, 14, 2.5]]) {
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) grid[idx(x, y)] = hash(x, y, 5) < 0.12 ? FL : GR;
      }
    }
    const rect = (x0, y0, x1, y1, k) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) grid[idx(x, y)] = k;
    };
    // paths
    rect(5, 15, W - 1, 17, PA);
    rect(32, 5, 33, 28, PA);
    rect(10, 26, 33, 27, PA);
    rect(8, 6, 9, 15, PA);
    // stream + banks + bridge
    for (let y = 0; y < H; y++) {
      const sx = streamX(y);
      for (const bx of [sx - 1, sx + 2]) if (y > 1 && y < H - 2 && grid[idx(bx, y)] === TR) grid[idx(bx, y)] = GR;
      grid[idx(sx, y)] = WA; grid[idx(sx + 1, y)] = WA;
      if (y >= 15 && y <= 17) { grid[idx(sx, y)] = BR; grid[idx(sx + 1, y)] = BR; }
    }
    // cave
    rect(1, 22, 10, 31, RW);
    rect(4, 24, 9, 30, CF);
    rect(10, 26, 10, 28, CF);
    rect(11, 22, 12, 31, GR);
    rect(10, 26, 12, 27, PA);
    // entrance gap
    rect(W - 4, 14, W - 1, 18, GR);
    rect(W - 4, 15, W - 1, 17, PA);
  }
  buildGrid();

  const SOLID = (k) => k === TR || k === WA || k === RW;
  function isSolid(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return true;
    return SOLID(grid[idx(tx, ty)]);
  }

  // ---------- point placement (deterministic) ----------
  const used = new Set();
  const spotTiles = Object.values(SPOTS_T);
  function farFromSpots(x, y) { return spotTiles.every(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) > 2); }
  function place(rect, n, rnd, kinds = [GR, FL, MO], gap = 1) {
    const out = [];
    let tries = 0;
    while (out.length < n && tries++ < 400) {
      const x = rect[0] + Math.floor(rnd() * (rect[2] - rect[0] + 1));
      const y = rect[1] + Math.floor(rnd() * (rect[3] - rect[1] + 1));
      if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) continue;
      if (!kinds.includes(grid[idx(x, y)]) || !farFromSpots(x, y)) continue;
      let clash = false;
      for (let dy = -gap; dy <= gap && !clash; dy++) for (let dx = -gap; dx <= gap; dx++) if (used.has((x + dx) + ',' + (y + dy))) { clash = true; break; }
      if (clash) continue;
      used.add(x + ',' + y);
      out.push({ tx: x, ty: y, x: x * T + 10 + rnd() * 12, y: y * T + 14 + rnd() * 12 });
    }
    return out;
  }

  const forageSpawns = [];
  const rockSpawns = [];
  const treeSpawns = [];
  const bugHomes = [];
  {
    const r = lcg(20251);
    const add = (type, rect, n, kinds) => { for (const p of place(rect, n, r, kinds, 1)) forageSpawns.push({ type, ...p }); };
    const grove = [4, 4, 14, 13], east = [26, 4, 41, 29], bank = [14, 3, 26, 30], south = [12, 18, 31, 30];
    add('mushroom_brown', grove, 6); add('fern_shoot', grove, 4); add('mushroom_glow', grove, 4); add('mushroom_rain', grove, 3);
    add('flower_moon', east, 3); add('herb_rain', bank, 4);
    add('berry_wild', east, 6); add('herb_mint', east, 4); add('flower_bluebell', east, 5, [GR, FL]); add('nut_chestnut', east, 4);
    add('cress_stream', bank, 4, [GR, FL, MO]);
    add('berry_wild', south, 3); add('herb_mint', south, 2); add('nut_chestnut', south, 2); add('flower_bluebell', south, 2, [GR, FL]);
    // shakeable trees (solid, 2-tile gap)
    for (const p of place(east, 7, r, [GR, FL], 2)) treeSpawns.push(p);
    for (const p of place(south, 3, r, [GR, FL], 2)) treeSpawns.push(p);
    // rocks: field + cave
    for (const p of place([14, 3, 41, 30], 7, r, [GR, FL, MO], 2)) rockSpawns.push({ ...p, cave: false });
    for (const p of place([4, 24, 9, 30], 8, r, [CF], 1)) rockSpawns.push({ ...p, cave: true });
    // bug homes
    for (const p of place([4, 4, 41, 30], 14, r, [GR, FL, MO, PA], 0)) bugHomes.push(p);
  }

  // ---------- drawing fallbacks ----------
  const TILE_COL = { [GR]: '#7cc36b', [TR]: '#5aa05a', [WA]: '#5aa8d8', [BR]: '#b98a56', [PA]: '#d9c28f', [RW]: '#8a8794', [FL]: '#7cc36b', [CF]: '#6b6070', [MO]: '#5fa267' };
  const ART_KIND = { [GR]: 'grass', [TR]: 'grass2', [WA]: 'water', [BR]: 'wood', [PA]: 'path', [RW]: 'stone', [FL]: 'flowers', [CF]: 'dirt', [MO]: 'grass2' };
  function drawTileK(ctx, k, x, y, tx, ty) {
    let kind = ART_KIND[k];
    if (k === GR && hash(tx, ty, 9) < 0.4) kind = 'grass2';
    if (game.art?.drawTile) game.art.drawTile(ctx, kind, x, y);
    else { ctx.fillStyle = TILE_COL[k]; ctx.fillRect(x, y, T, T); }
    if (k === CF) { ctx.fillStyle = 'rgba(25,12,40,.4)'; ctx.fillRect(x, y, T, T); }
    else if (k === MO) { ctx.fillStyle = 'rgba(40,70,110,.12)'; ctx.fillRect(x, y, T, T); }
    else if (k === WA) {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      const o = (tAnim() * 14 + ty * 9) % T;
      ctx.fillRect(x + ((o + tx * 7) % 24), y + 8 + (ty % 3) * 6, 8, 2);
    } else if (k === BR) {
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, y + 10, T, 2); ctx.fillRect(x, y + 22, T, 2);
    } else if (k === RW) {
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(x, y + 26, T, 6);
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(x + 4, y + 4, 10, 4);
    }
  }
  function drawTreeAt(ctx, x, y, tx, ty, sway = 0) {
    const kind = hash(tx, ty, 11) < 0.4 ? 'pine' : 'round';
    if (game.art?.drawTree) {
      if (sway) { ctx.save(); ctx.translate(x, y); ctx.rotate(sway); game.art.drawTree(ctx, 0, 0, kind); ctx.restore(); }
      else game.art.drawTree(ctx, x, y, kind);
      return;
    }
    ctx.save(); ctx.translate(x, y); if (sway) ctx.rotate(sway);
    ctx.fillStyle = '#7a5230'; ctx.fillRect(-4, -18, 8, 18);
    ctx.fillStyle = kind === 'pine' ? '#2f7a4a' : '#3f9a52';
    ctx.beginPath(); ctx.arc(0, -34, 18, 0, 7); ctx.fill();
    ctx.restore();
  }
  function shadow(ctx, x, y, r) {
    if (game.art?.drawShadow) return game.art.drawShadow(ctx, x, y, r);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, 7); ctx.fill();
  }
  function emoji(ctx, ch, x, y, size) {
    ctx.font = `${size}px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, x, y);
  }

  let lastView = { x: 0, y: 0, w: 800, h: 600 };

  function treeRange(view) {
    return [Math.max(0, Math.floor(view.x / T)), Math.max(0, Math.floor(view.y / T)),
      Math.min(W - 1, Math.floor((view.x + view.w) / T)), Math.min(H - 1, Math.floor((view.y + view.h) / T) + 2)];
  }

  const scene = {
    id: SID, name: '雾松林', w: W, h: H,
    spawn: { x: 41 * T + 16, y: 16 * T + 16 },
    arrivals: { town: { x: 41 * T + 16, y: 16 * T + 16 } },
    spots: Object.fromEntries(Object.entries(SPOTS_T).map(([k, [x, y]]) => [k, { x: x * T + 16, y: y * T + 16 }])),
    music: 'forest',
    drawGround(ctx, view) {
      lastView = view;
      const [x0, y0, x1, y1] = [Math.max(0, Math.floor(view.x / T)), Math.max(0, Math.floor(view.y / T)),
        Math.min(W - 1, Math.floor((view.x + view.w) / T)), Math.min(H - 1, Math.floor((view.y + view.h) / T))];
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) drawTileK(ctx, grid[idx(tx, ty)], tx * T, ty * T, tx, ty);
      // cave mouth
      if (x1 >= 9 && x0 <= 11 && y1 >= 25 && y0 <= 29) {
        ctx.fillStyle = 'rgba(12,6,22,.7)';
        ctx.beginPath(); ctx.ellipse(10 * T + 16, 27.5 * T, 40, 58, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#9a96a6';
        ctx.beginPath(); ctx.arc(10 * T + 16, 25.4 * T, 34, Math.PI, 0); ctx.lineTo(10 * T + 50, 25.6 * T); ctx.lineTo(10 * T - 18, 25.6 * T); ctx.fill();
        emoji(ctx, '⛏️', 10 * T + 16, 25 * T + 6, 16);
      }
      // trees in front of the player's feet are drawn here, the rest in drawOver
      const py = game.player?.y ?? 0;
      const [a, b, c, d] = treeRange(view);
      for (let ty = b; ty <= d; ty++) for (let tx = a; tx <= c; tx++) {
        if (grid[idx(tx, ty)] !== TR) continue;
        const by = ty * T + T - 2;
        if (by <= py) drawTreeAt(ctx, tx * T + 16, by, tx, ty);
      }
    },
    drawOver(ctx, view) {
      const py = game.player?.y ?? 0;
      const [a, b, c, d] = treeRange(view);
      for (let ty = b; ty <= d; ty++) for (let tx = a; tx <= c; tx++) {
        if (grid[idx(tx, ty)] !== TR) continue;
        const by = ty * T + T - 2;
        if (by > py) drawTreeAt(ctx, tx * T + 16, by, tx, ty);
      }
    },
    isSolid,
    portals: [{ x: (W - 1) * T, y: 14 * T, w: T, h: 5 * T, to: 'town', label: '小镇' }],
    onEnter() {
      _m = null;
      const m = M();
      if (!m.gotNet) {
        m.gotNet = true;
        game.inv?.add?.('tool_net', 1);
        toast('获得一把基础捕虫网！靠近虫子按互动键试试', '🥅');
        game.save?.();
      } else if (!m.tipPick && !game.inv?.has?.('tool_pickaxe')) {
        m.tipPick = true;
        toast('杂货铺卖小镐子，可以去敲洞口的岩石', '⛏️');
      }
    },
    onLeave() { cancelCatch(); },
  };
  game.registerScene(scene);
  defineItems();

  // ---------- floaters (text / falling drops / chips) ----------
  const floaters = [];
  function floatText(x, y, text) { floaters.push({ k: 't', x, y, text, t: 0, life: 1.3 }); if (floaters.length > 60) floaters.shift(); }
  function drop(ch, x, y, groundY) { floaters.push({ k: 'd', x, y, gy: groundY, ch, vy: 0, t: 0, life: 2 }); if (floaters.length > 60) floaters.shift(); }
  function chips(x, y, col) {
    for (let i = 0; i < 6; i++) floaters.push({ k: 'c', x, y, vx: (Math.random() - .5) * 90, vy: -40 - Math.random() * 60, col, t: 0, life: 0.6 });
    if (floaters.length > 80) floaters.splice(0, 20);
  }

  // ---------- forage ----------
  function forageAvail(e) {
    if (nowT() < (M().picks[e.fk] || 0)) return false;
    const c = e.def.cond;
    if (!c) return true;
    if (c === 'night') return phase() === 'night';
    if (c === 'rain') return weather() === 'rain';
    return true;
  }
  function addForage(sp, i) {
    const def = FORAGE[sp.type];
    const e = {
      id: 'forest_f' + i, fk: 'f' + i, scene: SID, x: sp.x, y: sp.y, w: 10, h: 8, solid: false, radius: 0, prompt: '采集 ' + def.name, def, _a: false,
      interact() {
        if (!this._a) return;
        const m = M();
        m.picks[this.fk] = nowT() + def.respawn * (0.9 + Math.random() * 0.4);
        let n = 1;
        if (Math.random() < 0.15) n = 2;
        game.inv?.add?.(sp.type, n);
        m.stats.forage++;
        game.addXp?.(def.xp);
        game.emit?.('forage:pick', { id: sp.type });
        sfx('pop');
        floatText(this.x, this.y - 18, `${def.icon} +${n}`);
        this._a = false; this.radius = 0;
      },
      update() {
        if (curScene() !== SID) return;
        const a = forageAvail(this);
        this._a = a; this.radius = a ? 38 : 0;
      },
      draw(ctx, t) {
        if (!this._a) return;
        const bob = Math.sin(t * 2 + this.x) * 1.2;
        shadow(ctx, this.x, this.y + 2, 8);
        if (def.cond) {
          const col = def.cond === 'night' ? 'rgba(200,255,200,' : 'rgba(150,210,255,';
          ctx.fillStyle = col + (0.18 + 0.12 * Math.sin(t * 3 + this.y)) + ')';
          ctx.beginPath(); ctx.arc(this.x, this.y - 8, 15, 0, 7); ctx.fill();
        }
        emoji(ctx, def.icon, this.x, this.y - 8 + bob, 17);
      },
    };
    game.addEntity(e);
  }

  // ---------- bugs ----------
  let mg = null;
  let lastPress = 0;
  function sigNow() { return phase() + '|' + weather(); }
  function pickSpecies() {
    const ph = phase(), rain = weather() === 'rain';
    let tot = 0; const list = [];
    for (const [id, b] of Object.entries(BUGS)) {
      let w = b.base * (b.ph[ph] || 0);
      if (b.rain === 'only' && !rain) w = 0;
      if (b.rain === 'no' && rain) w = 0;
      if (b.rar === 2) w *= 0.6;
      if (w > 0) { tot += w; list.push([id, w]); }
    }
    if (!tot) return 'bug_ant';
    let r = Math.random() * tot;
    for (const [id, w] of list) { r -= w; if (r <= 0) return id; }
    return list[0][0];
  }
  function addBug(home, i) {
    const e = {
      id: 'forest_b' + i, scene: SID, x: home.x, y: home.y, w: 6, h: 6, solid: false, radius: 0, prompt: '捕虫',
      hx: home.x, hy: home.y, sp: null, sig: '', hide: 0, cool: 0, flee: 0, tx: home.x, ty: home.y, wait: Math.random() * 2, ph: Math.random() * 6, face: 1,
      interact() { if (mg) { press(); return; } startCatch(this); },
      update(dt) {
        if (curScene() !== SID) return;
        const now = nowT();
        if (this.hide > now) { this.radius = 0; this.hidden = true; return; }
        const sig = sigNow();
        if ((this.hidden || !this.sp || sig !== this.sig) && !(mg && mg.bug === this)) {
          this.hidden = false; this.sig = sig; this.sp = pickSpecies();
          this.x = this.hx + (Math.random() - .5) * 40; this.y = this.hy + (Math.random() - .5) * 40;
          if (isSolid(this.x, this.y)) { this.x = this.hx; this.y = this.hy; }
        }
        const b = BUGS[this.sp];
        if (this.cool > 0) this.cool -= dt;
        if (this.flee > 0) this.flee -= dt;
        this.radius = this.cool > 0 || !b ? 0 : 44;
        this.prompt = '捕捉 ' + (b ? b.name : '');
        if (mg && mg.bug === this) return;
        // wander
        if (this.wait > 0) { this.wait -= dt; return; }
        const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
        if (d < 3) {
          this.wait = (b.fly ? 0.2 : 1.2) + Math.random() * 1.6;
          const range = this.flee > 0 ? 110 : 60;
          for (let k = 0; k < 6; k++) {
            const nx = this.hx + (Math.random() - .5) * 2 * range, ny = this.hy + (Math.random() - .5) * 2 * range;
            if (!isSolid(nx, ny)) { this.tx = nx; this.ty = ny; break; }
          }
          return;
        }
        const sp = (b.speed || 28) * (this.flee > 0 ? 2.8 : 1) * dt;
        const nx = this.x + dx / d * sp, ny = this.y + dy / d * sp;
        if (isSolid(nx, ny)) { this.tx = this.x; this.ty = this.y; this.wait = 0.3; return; }
        this.x = nx; this.y = ny; this.face = dx >= 0 ? 1 : -1;
      },
      draw(ctx, t) {
        if (this.hide > nowT() || !this.sp || this.hidden) return;
        const b = BUGS[this.sp];
        const lift = b.fly ? 14 + Math.sin(t * 6 + this.ph) * 4 : 4;
        const jx = b.fly ? Math.sin(t * 3 + this.ph) * 3 : 0;
        shadow(ctx, this.x, this.y + 1, b.fly ? 5 : 6);
        if (b.glow || b.gold) {
          ctx.fillStyle = b.gold ? 'rgba(255,220,100,.28)' : 'rgba(190,255,200,.25)';
          ctx.beginPath(); ctx.arc(this.x + jx, this.y - lift, 12 + Math.sin(t * 4 + this.ph) * 2, 0, 7); ctx.fill();
        }
        ctx.save(); ctx.translate(this.x + jx, this.y - lift);
        if (this.face < 0 && !b.fly) ctx.scale(-1, 1);
        emoji(ctx, b.icon, 0, 0, b.rar === 2 ? 20 : 16);
        ctx.restore();
      },
    };
    game.addEntity(e);
  }

  function startCatch(bug) {
    if (mg || !bug.sp) return;
    if (!game.inv?.has?.('tool_net')) { toast('需要捕虫网（杂货铺有卖）', '🥅'); return; }
    const b = BUGS[bug.sp];
    mg = { bug, sp: bug.sp, t: 0, cycle: 0, dur: [1.7, 1.4, 1.1][b.rar], tol: [10, 8, 6][b.rar], target: 24, R0: 66, R1: 6, msg: '', msgT: 0 };
    game.player.frozen = true;
    sfx('click');
  }
  function mgR() { return mg.R0 + (mg.R1 - mg.R0) * Math.min(1, mg.t / mg.dur); }
  function cancelCatch() { if (mg) { game.player.frozen = false; mg = null; } }
  function endCatch(ok) {
    const bug = mg.bug, id = mg.sp, b = BUGS[id];
    game.player.frozen = false;
    mg = null;
    if (ok) {
      const m = M();
      game.inv?.add?.(id, 1);
      const first = !m.caught[id];
      m.caught[id] = (m.caught[id] || 0) + 1;
      m.stats.bugs++;
      bug.hide = nowT() + 90 + Math.random() * 90; bug.radius = 0; bug.hidden = true;
      game.addXp?.([4, 8, 16][b.rar]);
      game.emit?.('bug:catch', { id });
      sfx('success');
      floatText(bug.x, bug.y - 26, `${b.icon} 捕到了!`);
      toast(`捕到 ${b.name}（${RAR_NAME[b.rar]}）` + (first ? ' · 图鉴新增' : ''), b.icon);
    } else {
      bug.cool = 3; bug.flee = 3; bug.radius = 0; bug.wait = 0;
      sfx('fail');
      floatText(bug.x, bug.y - 26, '溜走了…');
    }
  }
  function press() {
    if (!mg) return;
    const now = performance.now();
    if (now - lastPress < 180) return;
    lastPress = now;
    const ok = Math.abs(mgR() - mg.target) <= mg.tol;
    endCatch(ok);
  }

  // ---------- rocks ----------
  const DROPS = {
    field: [['ore_stone', 55], ['ore_coal', 25], ['ore_copper', 20]],
    cave: [['ore_stone', 22], ['ore_coal', 18], ['ore_copper', 25], ['ore_silver', 20], ['gem_amber', 10], ['gem_sky', 5]],
  };
  function rollDrop(tbl) {
    const tot = tbl.reduce((s, x) => s + x[1], 0);
    let r = Math.random() * tot;
    for (const [id, w] of tbl) { r -= w; if (r <= 0) return id; }
    return tbl[0][0];
  }
  function addRock(sp, i) {
    const hp0 = () => (sp.cave ? 4 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 2));
    const e = {
      id: 'forest_r' + i, rk: 'r' + i, scene: SID, x: sp.tx * T + 16, y: sp.ty * T + 26, w: 26, h: 14, solid: true, radius: 0, prompt: '敲矿',
      hp: hp0(), shake: 0, cd: 0, _up: true,
      interact() {
        if (!this._up || this.cd > 0) return;
        if (!game.inv?.has?.('tool_pickaxe')) { toast('需要小镐子（杂货铺有卖）', '⛏️'); this.cd = 1; return; }
        this.cd = 0.4; this.shake = 0.25; this.hp--;
        sfx('click'); chips(this.x, this.y - 10, sp.cave ? '#b9b3c6' : '#a9a28f');
        if (this.hp <= 0) this.breakIt();
      },
      breakIt() {
        const m = M();
        const id = rollDrop(sp.cave ? DROPS.cave : DROPS.field);
        let n = id === 'ore_stone' ? 1 + Math.floor(Math.random() * 2) : 1;
        game.inv?.add?.(id, n);
        if (id !== 'ore_stone' && Math.random() < 0.3) game.inv?.add?.('ore_stone', 1);
        m.rocks[this.rk] = nowT() + (sp.cave ? 720 : 900);
        m.stats.ore++;
        const o = ORES[id];
        game.addXp?.(id === 'ore_stone' ? 3 : id === 'ore_coal' ? 5 : id === 'ore_copper' ? 8 : id === 'ore_silver' ? 14 : 24);
        game.emit?.('ore:mine', { id });
        sfx('harvest'); chips(this.x, this.y - 10, '#ffe08a');
        floatText(this.x, this.y - 28, `${o.icon} +${n}`);
        toast(`挖到 ${o.name} ×${n}`, o.icon);
        this._up = false; this.solid = false; this.radius = 0;
      },
      update(dt) {
        if (curScene() !== SID) return;
        if (this.cd > 0) this.cd -= dt;
        if (this.shake > 0) this.shake -= dt;
        const up = nowT() >= (M().rocks[this.rk] || 0);
        if (up && !this._up) this.hp = hp0();
        this._up = up; this.solid = up; this.radius = up ? 46 : 0;
      },
      draw(ctx, t) {
        if (!this._up) return;
        const sx = this.shake > 0 ? Math.sin(t * 60) * 2 : 0;
        shadow(ctx, this.x, this.y + 2, 15);
        if (game.art?.drawRock) game.art.drawRock(ctx, this.x + sx, this.y, sp.cave ? 1 : 0);
        else {
          ctx.fillStyle = sp.cave ? '#8f8aa0' : '#9a968a';
          ctx.beginPath(); ctx.ellipse(this.x + sx, this.y - 8, 15, 11, 0, 0, 7); ctx.fill();
        }
        if (sp.cave) { ctx.fillStyle = `rgba(255,240,170,${0.5 + 0.4 * Math.sin(t * 3 + this.x)})`; emoji(ctx, '✦', this.x + 6 + sx, this.y - 14, 9); }
        const full = sp.cave ? 5 : 3;
        if (this.hp < full) { ctx.strokeStyle = 'rgba(40,30,40,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(this.x - 4 + sx, this.y - 18); ctx.lineTo(this.x + sx, this.y - 11); ctx.lineTo(this.x + 5 + sx, this.y - 6); ctx.stroke(); }
      },
    };
    game.addEntity(e);
  }

  // ---------- shakeable trees ----------
  function addTree(sp, i) {
    const e = {
      id: 'forest_t' + i, tk: 't' + i, scene: SID, x: sp.tx * T + 16, y: sp.ty * T + 28, w: 16, h: 10, solid: true, radius: 48, prompt: '摇一摇树',
      shake: 0, kind: hash(sp.tx, sp.ty, 2) < 0.5 ? 'fruit' : 'round',
      interact() {
        if (this.shake > 0.2) return;
        const m = M();
        if (nowT() < (m.shaken[this.tk] || 0)) { toast('树上暂时没有东西掉下来了', '🌳'); this.shake = 0.3; return; }
        m.shaken[this.tk] = nowT() + 600 + Math.random() * 300;
        this.shake = 0.7; sfx('pop'); m.stats.shake++;
        const gy = this.y + 8;
        const got = [];
        const nuts = 1 + Math.floor(Math.random() * 3);
        game.inv?.add?.('nut_chestnut', nuts); got.push(`${FORAGE.nut_chestnut.icon}×${nuts}`);
        for (let k = 0; k < nuts; k++) drop('🥜', this.x + (Math.random() - .5) * 36, this.y - 60, gy + Math.random() * 6);
        const r = Math.random();
        if (r < 0.05) { game.inv?.add?.('gem_amber', 1); got.push('🟠 琥珀'); drop('🟠', this.x, this.y - 60, gy); }
        else if (r < 0.15) { const c = 20 + Math.floor(Math.random() * 40); game.coins?.add?.(c); got.push(`🌰 ${c}`); toast(`树洞里藏着 ${c} 松果！`, '🌰'); }
        else if (r < 0.30) { game.inv?.add?.('forest_honey', 1); got.push('🍯 野蜂蜜'); drop('🍯', this.x, this.y - 60, gy); }
        else if (r < 0.45) { game.inv?.add?.('forest_feather', 1); got.push('🪶 彩羽'); drop('🪶', this.x, this.y - 60, gy); }
        else if (r < 0.55) { game.inv?.add?.('bug_beetle', 1); got.push('🪲 铁甲虫'); drop('🪲', this.x, this.y - 60, gy); game.emit?.('bug:catch', { id: 'bug_beetle' }); }
        game.addXp?.(3);
        game.emit?.('forage:pick', { id: 'nut_chestnut' });
        floatText(this.x, this.y - 70, got.join(' '));
      },
      update(dt) { if (this.shake > 0) this.shake -= dt; },
      draw(ctx, t) {
        const ready = nowT() >= (M().shaken[this.tk] || 0);
        shadow(ctx, this.x, this.y + 1, 18);
        const sway = this.shake > 0 ? Math.sin(t * 38) * 0.05 * Math.min(1, this.shake * 2) : Math.sin(t * 0.9 + this.x) * 0.006;
        if (game.art?.drawTree) {
          ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(sway); game.art.drawTree(ctx, 0, 0, this.kind); ctx.restore();
        } else drawTreeAt(ctx, this.x, this.y, 1, 1, sway);
        if (ready) { ctx.fillStyle = `rgba(255,255,200,${0.4 + 0.4 * Math.sin(t * 3 + this.x)})`; emoji(ctx, '✦', this.x + 12, this.y - 52, 9); }
      },
    };
    game.addEntity(e);
  }

  // ---------- ambient ----------
  const FIRE = [];
  for (let i = 0; i < 44; i++) FIRE.push({ x: 40 + hash(i, 1, 4) * (W * T - 80), y: 40 + hash(i, 2, 4) * (H * T - 80), p: hash(i, 3, 4) * 6 });
  const LEAVES = [];
  for (let i = 0; i < 18; i++) LEAVES.push({ a: hash(i, 5, 6), b: hash(i, 6, 6), s: 14 + hash(i, 7, 6) * 16, f: 22 + hash(i, 8, 6) * 24, c: ['#c9a227', '#7fb24a', '#d9822b', '#9bc45a'][i % 4], r: hash(i, 9, 6) * 6 });

  function drawAmbient(ctx, t) {
    const v = lastView;
    // falling leaves (screen-wrapped around the visible rect)
    for (const l of LEAVES) {
      const x = v.x + ((l.a * v.w + t * l.s * 0.6 + Math.sin(t + l.r) * 14) % v.w + v.w) % v.w;
      const y = v.y + ((l.b * v.h + t * l.f) % v.h);
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5 + l.r);
      ctx.fillStyle = l.c; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, 7); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // fireflies
    const ph = phase();
    const k = ph === 'night' ? 1 : ph === 'evening' ? 0.5 : 0;
    if (k) {
      for (let i = 0; i < FIRE.length; i++) {
        const f = FIRE[i];
        const x = f.x + Math.sin(t * 0.5 + f.p) * 24, y = f.y + Math.cos(t * 0.4 + f.p * 1.3) * 16;
        if (x < v.x - 20 || x > v.x + v.w + 20 || y < v.y - 20 || y > v.y + v.h + 20) continue;
        const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + f.p * 3))) * k;
        ctx.fillStyle = `rgba(220,255,140,${a * 0.25})`; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
        ctx.fillStyle = `rgba(255,255,190,${a})`; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
      }
    }
  }

  function drawMg(ctx) {
    const b = mg.bug, cx = b.x, cy = b.y - 14, r = mgR();
    const ok = Math.abs(r - mg.target) <= mg.tol;
    ctx.save();
    ctx.fillStyle = ok ? 'rgba(255,214,90,.28)' : 'rgba(120,230,140,.2)';
    ctx.beginPath(); ctx.arc(cx, cy, mg.target + mg.tol, 0, 7); ctx.arc(cx, cy, Math.max(1, mg.target - mg.tol), 0, 7, true); ctx.fill('evenodd');
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,230,140,.95)';
    ctx.beginPath(); ctx.arc(cx, cy, mg.target, 0, 7); ctx.stroke();
    ctx.lineWidth = 3.5; ctx.strokeStyle = ok ? '#ffd54a' : '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.fillStyle = '#fff';
    const txt = ok ? '现在！' : '圈圈对准绿环时按 E / 点击';
    ctx.strokeText(txt, cx, cy - mg.R0 - 8); ctx.fillText(txt, cx, cy - mg.R0 - 8);
    ctx.restore();
  }

  game.registerSystem({
    id: 'forest',
    init() {
      let i = 0;
      forageSpawns.forEach((sp) => addForage(sp, i++));
      bugHomes.forEach((h, j) => addBug(h, j));
      rockSpawns.forEach((sp, j) => addRock(sp, j));
      treeSpawns.forEach((sp, j) => addTree(sp, j));
      window.addEventListener('keydown', (ev) => {
        if (!mg) return;
        if (ev.code === 'KeyE' || ev.code === 'Space' || ev.code === 'Enter') press();
      });
      window.addEventListener('pointerdown', () => { if (mg) press(); });
      game.on?.('scene:enter', () => { _m = null; if (curScene() !== SID) cancelCatch(); });
    },
    update(dt) {
      if (curScene() !== SID) return;
      if (mg) {
        mg.t += dt;
        if (mg.t >= mg.dur) {
          mg.cycle++; mg.t = 0;
          if (mg.cycle >= 2) endCatch(false);
        }
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.t += dt;
        if (f.k === 'd') { f.vy += 420 * dt; f.y += f.vy * dt; if (f.y >= f.gy) { f.y = f.gy; f.vy = 0; if (f.t > 1.2) f.life = 0; } }
        else if (f.k === 't') f.y -= 18 * dt;
        else { f.vy += 260 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
        if (f.t >= f.life) floaters.splice(i, 1);
      }
    },
    drawWorld(ctx) {
      if (curScene() !== SID) return;
      const t = tAnim();
      if (mg) drawMg(ctx);
      for (const f of floaters) {
        if (f.k === 't') {
          ctx.save(); ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
          ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.fillStyle = '#fff';
          ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y); ctx.restore();
        } else if (f.k === 'd') emoji(ctx, f.ch, f.x, f.y, 14);
        else { ctx.fillStyle = f.col; ctx.fillRect(f.x, f.y, 3, 3); }
      }
      drawAmbient(ctx, t);
    },
  });
}
