// 啾啾谷 · 小镇 (town hub). Original layout and text.
export default function install(game) {
  const TS = 32, W = 56, H = 40;
  const WPX = W * TS, HPX = H * TS;
  const GR = 0, GR2 = 1, PATH = 2, WATER = 3, STONE = 4, WOOD = 5, FLOW = 6;
  const KIND = ['grass', 'grass2', 'path', 'water', 'stone', 'wood', 'flowers'];
  const FALL = ['#8fd16a', '#86c862', '#e6d3a0', '#6cb7e0', '#cfcbc0', '#b98a56', '#8fd16a'];
  const type = new Uint8Array(W * H);
  const solid = new Uint8Array(W * H);
  const I = (x, y) => y * W + x;
  const hash = (x, y) => (((x * 73856093) ^ (y * 19349663)) >>> 0);
  const rect = (t, x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) type[I(x, y)] = t; };
  const block = (x0, y0, x1, y1, v = 1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < W && y < H) solid[I(x, y)] = v; };

  // ---------- layout ----------
  const BUILDINGS = [
    { id: 'shop', bx: 3, by: 2, bw: 7, bh: 5, name: '松果杂货铺', label: '杂货铺', roof: '#e0735c', wall: '#f6e3c4', door: '#8a5a3b', sign: '🛒' },
    { id: 'restaurant', bx: 13, by: 2, bw: 7, bh: 5, name: '鸟巢食堂', label: '餐厅', roof: '#d9a441', wall: '#fbeccb', door: '#7a4b2a', sign: '🍲' },
    { id: 'hall', bx: 24, by: 2, bw: 8, bh: 5, name: '谷中议事厅', label: '议事厅', roof: '#5f8fc9', wall: '#eef0f4', door: '#5a4030', sign: '🔔' },
    { id: 'arcade', bx: 36, by: 2, bw: 7, bh: 5, name: '叽叽游乐城', label: '游乐场', roof: '#a56bd0', wall: '#f3e6fa', door: '#6b3f8c', sign: '🎮' },
    { id: 'boutique', bx: 46, by: 2, bw: 7, bh: 5, name: '羽衣坊', label: '服装店', roof: '#e58fb0', wall: '#fdeaf1', door: '#8a4a62', sign: '👗' },
    { id: 'home', bx: 6, by: 26, bw: 6, bh: 5, name: '我的小窝', label: '我的家', roof: '#7ab65a', wall: '#f8ecd2', door: '#8a5a3b', sign: '🏠' },
  ];
  const GATES = [
    { id: 'farm', name: '南 · 麦穗田径', label: '农场', portal: { x: 26 * TS, y: 38 * TS, w: 4 * TS, h: 2 * TS }, arrive: { x: 28 * TS, y: 35 * TS + 16 },
      posts: [[25, 37], [30, 37]], board: { x: 28 * TS, y: 37 * TS - 36 } },
    { id: 'forest', name: '西 · 絮语林', label: '森林', portal: { x: 0, y: 20 * TS, w: TS, h: 2 * TS }, arrive: { x: 3 * TS + 16, y: 21 * TS },
      posts: [[1, 19], [1, 22]], board: { x: 2 * TS + 16, y: 19 * TS - 34 } },
    { id: 'beach', name: '东 · 浪花滩', label: '海滩', portal: { x: 55 * TS, y: 20 * TS, w: TS, h: 2 * TS }, arrive: { x: 52 * TS + 16, y: 21 * TS },
      posts: [[54, 19], [54, 22]], board: { x: 53 * TS - 4, y: 19 * TS - 34 } },
  ];
  const doorCx = b => (b.bx + b.bw / 2) * TS;
  const doorRow = b => b.by + b.bh;
  const LAMPS = [[5, 9], [16, 9], [22, 9], [34, 9], [40, 9], [50, 9], [22, 16], [33, 16], [22, 26], [33, 26],
    [14, 19], [18, 19], [38, 19], [42, 19], [14, 31], [20, 31], [25, 30], [30, 30], [8, 13], [47, 13]];
  const BENCHES = [[24, 17], [32, 17], [24, 25], [32, 25], [18, 13], [36, 13]];
  const BEDS = [[17, 14, 4, 2], [35, 14, 4, 2], [17, 27, 4, 2], [35, 27, 4, 2]];
  const BUSHES = [[10, 6], [12, 6], [20, 6], [23, 6], [32, 6], [35, 6], [43, 6], [45, 6], [53, 6], [3, 13], [52, 14], [3, 33], [14, 34], [46, 30]];
  const GAP_TREES = [[11, 4, 'round'], [21, 3, 'pine'], [22, 5, 'fruit'], [33, 4, 'round'], [34, 6, 'pine'], [44, 3, 'fruit'], [54, 4, 'pine'], [11, 2, 'pine']];
  const BOARD_T = [23, 19], MAIL_T = [12, 31];
  const FOUNTAIN = { cx: 28 * TS, cy: 20 * TS, ft: [27, 19, 28, 20] };
  const SPOT_T = { npc1: [25, 23], npc2: [31, 23], npc3: [30, 17], npc4: [28, 14], npc5: [16, 8], npc6: [40, 8], npc7: [14, 23], npc8: [42, 24] };
  const spotPx = t => ({ x: t[0] * TS + 16, y: t[1] * TS + 28 });

  function buildMap() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const h = hash(x, y) % 100;
      type[I(x, y)] = h < 14 ? GR2 : GR;
    }
    rect(WATER, 0, 10, W - 1, 12); block(0, 10, W - 1, 12);
    for (const [a, b] of [[26, 29], [9, 11], [44, 46]]) { rect(WOOD, a, 10, b, 12); block(a, 10, b, 12, 0); }
    rect(PATH, 1, 7, 54, 8);                       // promenade
    for (const [a, b] of [[26, 29], [9, 11], [44, 46]]) rect(PATH, a, 9, b, 9);
    rect(PATH, 26, 13, 29, 15);                    // bridge -> plaza
    rect(PATH, 9, 13, 11, 19); rect(PATH, 44, 13, 46, 19);
    rect(STONE, 22, 16, 33, 26);                   // plaza
    rect(PATH, 0, 20, 21, 21); rect(PATH, 34, 20, 55, 21);
    rect(PATH, 26, 27, 29, 39);                    // farm road
    rect(PATH, 7, 32, 25, 33); rect(PATH, 8, 31, 9, 31); // home road
    for (const [x, y, w, h] of BEDS) rect(FLOW, x, y, x + w - 1, y + h - 1);
    // borders
    block(0, 0, W - 1, 1);
    block(0, 2, 0, H - 1); block(W - 1, 2, W - 1, H - 1);
    block(0, 20, 0, 21, 0); block(W - 1, 20, W - 1, 21, 0);
    block(0, H - 2, W - 1, H - 1); block(26, H - 2, 29, H - 1, 0);
    for (const b of BUILDINGS) block(b.bx, b.by, b.bx + b.bw - 1, b.by + b.bh - 1);
    for (const [x, y, w, h] of BEDS) block(x, y, x + w - 1, y + h - 1);
    block(...FOUNTAIN.ft);
    for (const [x, y] of LAMPS.concat(BENCHES, [BOARD_T, MAIL_T])) block(x, y, x, y);
    for (const g of GATES) for (const [x, y] of g.posts) block(x, y, x, y);
  }
  buildMap();

  // ---------- trees (deterministic) ----------
  const trees = [];
  function buildTrees() {
    const kinds = ['round', 'pine', 'fruit'];
    const nearPath = (x, y) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const t = type[I(nx, ny)];
        if (t === PATH || t === STONE || t === WOOD || t === WATER) return true;
      }
      return false;
    };
    const near = (x, y, list, d) => list.some(p => Math.abs(p[0] - x) <= d && Math.abs(p[1] - y) <= d);
    const keep = Object.values(SPOT_T).concat(BUILDINGS.map(b => [Math.floor(doorCx(b) / TS), doorRow(b) + 1]));
    const add = (x, y, k) => { trees.push({ x: x * TS + 16, y: y * TS + 30, k }); block(x, y, x, y); };
    for (let x = 1; x < W - 1; x += 2) add(x, 1, kinds[(x >> 1) % 3]);                     // north line
    for (let x = 1; x < W - 1; x += 2) if (x < 25 || x > 30) add(x, H - 2, kinds[(x >> 1) % 3]); // south line
    for (let y = 3; y < H - 2; y += 2) {                                                  // side lines
      if (y >= 18 && y <= 23) continue;
      add(0, y, kinds[(y >> 1) % 3]); add(W - 1, y, kinds[(y >> 1) % 3]);
    }
    for (const [x, y, k] of GAP_TREES) add(x, y, k);
    let n = 0;
    for (let y = 14; y < H - 3; y++) for (let x = 2; x < W - 2; x++) {
      if (solid[I(x, y)] || type[I(x, y)] > GR2 || nearPath(x, y)) continue;
      if (near(x, y, keep, 2)) continue;
      if (x >= 26 && x <= 29) continue;
      if (hash(x + 7, y + 3) % 100 < 9 && n < 70) { add(x, y, kinds[hash(x, y) % 3]); n++; }
    }
    trees.sort((a, b) => a.y - b.y);
  }
  buildTrees();

  // ---------- scene ----------
  const arrivals = {};
  const portals = [];
  for (const b of BUILDINGS) {
    const cx = doorCx(b), r = doorRow(b);
    portals.push({ x: cx - 32, y: r * TS, w: 64, h: 28, to: b.id, label: b.label });
    arrivals[b.id] = { x: cx, y: (r + 1) * TS + 16 };
  }
  for (const g of GATES) { portals.push({ ...g.portal, to: g.id, label: g.label }); arrivals[g.id] = g.arrive; }
  const spots = {};
  for (const k in SPOT_T) spots[k] = spotPx(SPOT_T[k]);
  const spawn = { x: 28 * TS, y: 24 * TS + 16 };

  // ---------- drawing helpers ----------
  const A = () => game.art;
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function plaque(c, text, cx, cy, size = 14) {
    c.save(); c.font = `bold ${size}px "PingFang SC","Microsoft YaHei",sans-serif`;
    const w = c.measureText(text).width + 18, h = size + 10;
    c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, cx - w / 2 + 2, cy - h / 2 + 3, w, h, 6); c.fill();
    c.fillStyle = '#9a6a43'; rr(c, cx - w / 2, cy - h / 2, w, h, 6); c.fill();
    c.strokeStyle = '#5b3a22'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff3d6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, cx, cy + 1);
    c.restore();
  }
  function emoji(c, e, x, y, s) {
    if (A()?.drawEmoji) { A().drawEmoji(c, e, x, y, s); return; }
    c.save(); c.font = `${s}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, x, y); c.restore();
  }
  function tileAt(c, t, x, y) {
    try { if (A()?.drawTile) { A().drawTile(c, KIND[t], x, y); return; } } catch (e) { /* fallback */ }
    c.fillStyle = FALL[t]; c.fillRect(x, y, TS, TS);
    if (t === GR2) { c.fillStyle = 'rgba(0,0,0,.05)'; c.fillRect(x + 8, y + 10, 3, 3); }
    if (t === STONE) { c.strokeStyle = 'rgba(0,0,0,.12)'; c.strokeRect(x + .5, y + .5, TS - 1, TS - 1); }
    if (t === WOOD) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x, y + 16); c.lineTo(x + TS, y + 16); c.stroke(); }
  }
  function houseFallback(c, x, y, w, h, o) {
    const rh = h * 0.42;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 4, y + h - 4, w, 8);
    c.fillStyle = o.wall; c.fillRect(x + 8, y + rh, w - 16, h - rh);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.strokeRect(x + 8, y + rh, w - 16, h - rh);
    c.fillStyle = o.roof; c.beginPath(); c.moveTo(x - 4, y + rh + 4); c.lineTo(x + w / 2, y); c.lineTo(x + w + 4, y + rh + 4); c.closePath(); c.fill();
    c.stroke();
    c.fillStyle = o.door; rr(c, x + w / 2 - 14, y + h - 42, 28, 42, 6); c.fill();
    c.fillStyle = '#bfe6f5';
    for (const wx of [x + 22, x + w - 50]) { c.fillRect(wx, y + rh + 18, 28, 26); c.strokeRect(wx, y + rh + 18, 28, 26); }
    if (o.sign) emoji(c, o.sign, x + w / 2, y + rh * 0.62, 24);
  }
  function house(c, b) {
    const x = b.bx * TS, y = b.by * TS, w = b.bw * TS, h = b.bh * TS;
    const o = { roof: b.roof, wall: b.wall, door: b.door, sign: b.sign };
    try { if (A()?.drawHouse) { A().drawHouse(c, x, y, w, h, o); return; } } catch (e) { /* fallback */ }
    houseFallback(c, x, y, w, h, o);
  }
  function prop(c, kind, x, y, fb) {
    try { if (A()?.drawProp) { A().drawProp(c, kind, x, y); return; } } catch (e) { /* fallback */ }
    fb(c, x, y);
  }
  const fbLamp = (c, x, y) => {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 9, 4, 0, 0, 7); c.fill();
    c.fillStyle = '#4b4a55'; c.fillRect(x - 2, y - 56, 4, 56);
    c.fillStyle = '#fff1a8'; c.beginPath(); c.arc(x, y - 60, 7, 0, 7); c.fill(); c.strokeStyle = '#4b4a55'; c.lineWidth = 2; c.stroke();
  };
  const fbBench = (c, x, y) => {
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 20, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#a77a4c'; c.fillRect(x - 20, y - 18, 40, 7); c.fillRect(x - 20, y - 10, 40, 6);
    c.fillStyle = '#6b4a2c'; c.fillRect(x - 18, y - 4, 4, 6); c.fillRect(x + 14, y - 4, 4, 6);
  };
  function bush(c, x, y) {
    try { if (A()?.drawBush) { A().drawBush(c, x, y); return; } } catch (e) { /* fallback */ }
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(x, y, 14, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#4fae52'; c.beginPath(); c.arc(x - 6, y - 8, 9, 0, 7); c.arc(x + 6, y - 8, 9, 0, 7); c.arc(x, y - 14, 9, 0, 7); c.fill();
  }
  function flower(c, x, y, v) {
    try { if (A()?.drawFlower) { A().drawFlower(c, x, y, v); return; } } catch (e) { /* fallback */ }
    const cols = ['#ff7aa8', '#ffd45e', '#ffffff', '#b58cff'];
    c.fillStyle = '#4fae52'; c.fillRect(x - 1, y - 6, 2, 6);
    c.fillStyle = cols[(v || 0) % 4]; c.beginPath(); c.arc(x, y - 8, 4, 0, 7); c.fill();
  }
  function treeAt(c, t) {
    try { if (A()?.drawTree) { A().drawTree(c, t.x, t.y, t.k); return; } } catch (e) { /* fallback */ }
    c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(t.x, t.y, 16, 6, 0, 0, 7); c.fill();
    c.fillStyle = '#7a5434'; c.fillRect(t.x - 4, t.y - 24, 8, 24);
    c.fillStyle = t.k === 'pine' ? '#2f8f56' : '#46b04e';
    c.beginPath(); c.arc(t.x, t.y - 42, 22, 0, 7); c.fill();
    if (t.k === 'fruit') { c.fillStyle = '#f0554a'; for (const [dx, dy] of [[-9, -44], [8, -38], [0, -52]]) { c.beginPath(); c.arc(t.x + dx, t.y + dy, 3, 0, 7); c.fill(); } }
  }

  // baked static layer
  let cache = null, cacheTried = false;
  function drawTilesRange(c, x0, y0, x1, y1) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tileAt(c, type[I(x, y)], x * TS, y * TS);
  }
  function bakeStatics(c) {
    drawTilesRange(c, 0, 0, W - 1, H - 1);
    // bed edging + flowers
    for (const [x, y, w, h] of BEDS) {
      c.strokeStyle = '#8a8579'; c.lineWidth = 4; c.strokeRect(x * TS + 2, y * TS + 2, w * TS - 4, h * TS - 4);
      for (let i = 0; i < w * h * 3; i++) {
        const hh = hash(x * 31 + i, y * 17 + i * 3);
        flower(c, x * TS + 8 + (hh % (w * TS - 16)), y * TS + 14 + ((hh >> 8) % (h * TS - 14)), hh % 4);
      }
    }
    // river banks
    c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(0, 10 * TS, WPX, 3); c.fillRect(0, 13 * TS - 3, WPX, 3);
    // bridge rails
    for (const [a, b] of [[26, 29], [9, 11], [44, 46]]) {
      c.fillStyle = '#7a5434'; c.fillRect(a * TS, 10 * TS, 4, 3 * TS); c.fillRect((b + 1) * TS - 4, 10 * TS, 4, 3 * TS);
    }
    // plaza compass inlay
    c.fillStyle = 'rgba(160,140,100,.25)'; c.beginPath(); c.arc(FOUNTAIN.cx, FOUNTAIN.cy + 32, 110, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 3; c.stroke();
    // sorted props
    const list = [];
    for (const b of BUILDINGS) list.push({ y: (b.by + b.bh) * TS, f: () => {
      house(c, b);
      plaque(c, b.name, doorCx(b), (b.by + b.bh) * TS - 62);
    } });
    for (const [x, y] of LAMPS) list.push({ y: y * TS + 30, f: () => prop(c, 'lamp', x * TS + 16, y * TS + 30, fbLamp) });
    for (const [x, y] of BENCHES) list.push({ y: y * TS + 28, f: () => prop(c, 'bench', x * TS + 16, y * TS + 28, fbBench) });
    for (const [x, y] of BUSHES) list.push({ y: y * TS + 30, f: () => bush(c, x * TS + 16, y * TS + 30) });
    for (let i = 0; i < 60; i++) {
      const x = 2 + (hash(i, 5) % 52), y = 14 + (hash(i, 9) % 22), k = I(x, y);
      if (type[k] <= GR2 && !solid[k]) list.push({ y: y * TS + 20, f: () => flower(c, x * TS + 8 + (hash(i, 1) % 16), y * TS + 22, i) });
    }
    list.sort((a, b) => a.y - b.y);
    for (const p of list) p.f();
    // wooden gate posts
    for (const g of GATES) for (const [x, y] of g.posts) {
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x * TS + 16, y * TS + 30, 12, 4, 0, 0, 7); c.fill();
      c.fillStyle = '#8a5a3b'; c.fillRect(x * TS + 11, y * TS - 22, 10, 52);
      c.fillStyle = '#b07a4f'; c.fillRect(x * TS + 11, y * TS - 22, 4, 52);
    }
    // mailbox post is an entity; home garden flowers
    for (let i = 0; i < 10; i++) flower(c, 6 * TS + 10 + i * 19, 31 * TS + 10 + (i % 2) * 6, i);
  }
  function ensureCache() {
    if (cache || cacheTried) return;
    cacheTried = true;
    try {
      if (typeof document === 'undefined') return;
      const cv = document.createElement('canvas'); cv.width = WPX; cv.height = HPX;
      const c = cv.getContext('2d'); bakeStatics(c); cache = cv;
    } catch (e) { console.warn('[town] bake failed', e); cache = null; }
  }
  function drawGround(ctx, view) {
    ensureCache();
    const x0 = Math.max(0, Math.floor(view.x)), y0 = Math.max(0, Math.floor(view.y));
    const x1 = Math.min(WPX, Math.ceil(view.x + view.w)), y1 = Math.min(HPX, Math.ceil(view.y + view.h));
    if (x1 <= x0 || y1 <= y0) return;
    if (cache) ctx.drawImage(cache, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    else {
      drawTilesRange(ctx, Math.floor(x0 / TS), Math.floor(y0 / TS), Math.min(W - 1, Math.floor(x1 / TS)), Math.min(H - 1, Math.floor(y1 / TS)));
    }
    // river shimmer
    const t = game.time || 0;
    const tx0 = Math.max(0, Math.floor(x0 / TS)), tx1 = Math.min(W - 1, Math.floor(x1 / TS));
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let ty = 10; ty <= 12; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (type[I(tx, ty)] !== WATER) continue;
      const h = hash(tx, ty);
      const ox = (Math.sin(t * 1.3 + (h % 7)) * 6) | 0;
      const px = tx * TS + 6 + (h % 10) + ox, py = ty * TS + 8 + ((h >> 4) % 16);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 9, py); ctx.stroke();
    }
    ctx.restore();
  }
  function inView(view, x, y, m) { return x > view.x - m && x < view.x + view.w + m && y > view.y - m && y < view.y + view.h + m; }
  function drawOver(ctx, view) {
    for (const t of trees) if (inView(view, t.x, t.y - 20, 70)) treeAt(ctx, t);
    for (const g of GATES) if (inView(view, g.board.x, g.board.y, 120)) plaque(ctx, g.name, g.board.x, g.board.y, 15);
  }
  function isSolid(px, py) {
    const x = Math.floor(px / TS), y = Math.floor(py / TS);
    if (x < 0 || y < 0 || x >= W || y >= H) return true;
    return solid[I(x, y)] === 1;
  }

  game.registerScene({
    id: 'town', name: '啾啾谷小镇', w: W, h: H, spawn, arrivals, spots, music: 'town',
    drawGround, drawOver, isSolid, portals,
    onEnter() { game.emit?.('town:enter', {}); },
  });

  // ---------- ambient life ----------
  const st = () => game.mod('town', { wishDay: 0, wishCount: 0, letterRead: false, postDay: 0, newsIdx: 0 });
  const today = () => game.state?.time?.day || 1;
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const say = o => (game.ui?.dialog ? game.ui.dialog(o) : Promise.resolve());
  const sfx = n => game.audio?.sfx?.(n);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const NEWS = [
    '【公告】河上的三座小桥刚刚上过一层亮漆，过桥时请不要在栏杆上练平衡。',
    '【寻物】有位居民在浪花滩弄丢了一枚贝壳发夹，捡到的啾啾请送到议事厅。',
    '【市集】杂货铺本周进了一批新种子，据说连最挑剔的胡萝卜都愿意在这里安家。',
    '【食堂】鸟巢食堂的后厨招帮手，会颠勺的啾啾优先；会偷吃的啾啾请先练习忍耐。',
    '【天气】云朵们开了个会，决定偶尔下场小雨。记得给田里的作物留点喝水的空位。',
    '【游乐】游乐城的新机关已调试完毕，高分榜第一名的位置正虚位以待。',
    '【通知】许愿喷泉每天只接受一枚松果，贪心的愿望会被水花溅一脸。',
    '【羽衣坊】新一季的帽子到货，圆顶、尖顶、带小铃铛的都有，试戴不收费。',
    '【森林】絮语林深处传来奇怪的沙沙声，据说只是蘑菇们在传悄悄话。',
    '【邻里】请勿在长椅上午睡超过三小时——除非你的呼噜声足够动听。',
    '【养护】花圃里的小花刚刚开放，蝴蝶们已经排好队了，请勿插队参观。',
    '【议事厅】谷长呼吁大家多和邻居打招呼，一句“早安啾”能让整条街都亮起来。',
    '【垂钓】海边的鱼群最近特别活跃，听说傍晚咬钩最爽快。',
    '【小提示】邮箱每天都会送来一张明信片，别忘了去看看。',
  ];
  const WISH_LINES = ['泉水咕嘟咕嘟，吐出一圈亮晶晶的涟漪。', '水花在阳光下闪了闪，似乎听见了你的小心愿。', '喷泉打了个小嗝，一缕清凉的水雾落在你的羽毛上。'];
  const POSTCARDS = ['来自远方的明信片：愿你今天的每一步都踩在阳光里。', '明信片上画着一只打瞌睡的云：愿你睡个好觉。', '明信片背面写着：松果要慢慢攒，快乐可以立刻拥有。', '一张手绘的小地图，角落写着：宝藏就是和你一起散步。'];

  async function readBoard() {
    const s = st(), n = NEWS.length;
    const i = (today() * 2 + s.newsIdx) % n;
    s.newsIdx = (s.newsIdx + 1) % 997;
    sfx('click');
    await say({ speaker: '告示板', portrait: '📌', lines: [NEWS[i], NEWS[(i + 1) % n]] });
    game.emit?.('town:news', {});
  }
  async function wish() {
    const s = st(), d = today();
    if (s.wishDay === d) {
      await say({ speaker: '许愿喷泉', portrait: '⛲', text: '泉水安静地流着。今天的愿望已经许过啦，明天再来吧。' });
      return;
    }
    const v = await say({ speaker: '许愿喷泉', portrait: '⛲', text: '清澈的泉水里沉着几枚闪光的松果。要投入 1 🌰 许个愿吗？每天只能许一次。',
      choices: [{ label: '投入 1 🌰', value: 'toss' }, { label: '下次吧', value: 'no' }] });
    if (v !== 'toss') return;
    if (!game.coins?.spend?.(1)) { toast('松果不够啦', '🌰'); sfx('fail'); return; }
    s.wishDay = d; s.wishCount = (s.wishCount || 0) + 1;
    sfx('splash');
    const r = Math.random();
    let msg;
    if (r < 0.5) { const n = 2 + Math.floor(Math.random() * 3); game.coins.add(n); msg = `泉水回赠了 ${n} 🌰`; }
    else if (r < 0.8) { const n = 5 + Math.floor(Math.random() * 6); game.coins.add(n); msg = `泉水哗地涌出 ${n} 🌰`; }
    else if (r < 0.92) { game.addXp?.(10); msg = '一股暖流涌过全身，获得 10 经验'; }
    else if (r < 0.98) { const n = 15 + Math.floor(Math.random() * 11); game.coins.add(n); msg = `好运降临！泉水吐出 ${n} 🌰`; }
    else { game.coins.add(50); msg = '大吉！喷泉闪出一道小彩虹，奖励 50 🌰'; }
    sfx('coin');
    game.save?.();
    await say({ speaker: '许愿喷泉', portrait: '⛲', lines: [pick(WISH_LINES), msg] });
  }
  async function openMail() {
    const s = st(), d = today();
    sfx('click');
    if (!s.letterRead) {
      s.letterRead = true; s.postDay = d;
      await say({ speaker: '邮箱', portrait: '✉️', lines: [
        '邮箱里躺着一封折得整整齐齐的信：',
        '“亲爱的新邻居：欢迎来到啾啾谷！山谷虽小，却装得下一整年的好天气。”',
        '“镇上的店铺、田野、森林和海滩都在等你。随信附上一点见面礼，请收下。”',
        '—— 啾啾谷全体居民' ] });
      game.coins?.add?.(120); game.addXp?.(15);
      let extra = '';
      if (game.items?.get?.('seed_carrot') && game.inv?.add) { game.inv.add('seed_carrot', 5); extra = '，胡萝卜种子 ×5'; }
      toast(`收到见面礼：120 🌰${extra}`, '🎁'); sfx('success'); game.save?.();
      return;
    }
    if (s.postDay < d) {
      s.postDay = d;
      const n = 5 + Math.floor(Math.random() * 8);
      await say({ speaker: '邮箱', portrait: '✉️', lines: [pick(POSTCARDS), `明信片里夹着 ${n} 🌰。`] });
      game.coins?.add?.(n); sfx('coin'); game.save?.();
    } else await say({ speaker: '邮箱', portrait: '✉️', text: '今天的信已经取完了，明天再来看看吧。' });
  }

  function fountainDraw(c, t) {
    const x = FOUNTAIN.cx, y = FOUNTAIN.cy + 4;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x + 3, y + 30, 68, 24, 0, 0, 7); c.fill();
    c.fillStyle = '#c9c4b6'; c.beginPath(); c.ellipse(x, y + 18, 66, 28, 0, 0, 7); c.fill();
    c.fillStyle = '#a9a396'; c.beginPath(); c.ellipse(x, y + 28, 66, 22, 0, 0, Math.PI); c.fill();
    c.fillStyle = '#6cc4ea'; c.beginPath(); c.ellipse(x, y + 16, 54, 21, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { const r = ((t * 0.6 + i / 3) % 1); c.globalAlpha = 1 - r; c.beginPath(); c.ellipse(x, y + 16, 8 + r * 44, 3 + r * 17, 0, 0, 7); c.stroke(); }
    c.globalAlpha = 1;
    c.fillStyle = '#d8d3c6'; c.fillRect(x - 7, y - 20, 14, 36);
    c.fillStyle = '#c9c4b6'; c.beginPath(); c.ellipse(x, y - 20, 22, 8, 0, 0, 7); c.fill();
    c.fillStyle = '#6cc4ea'; c.beginPath(); c.ellipse(x, y - 21, 17, 5.5, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(190,235,255,.85)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + t * 0.4, ph = (t * 1.4 + i * 0.37) % 1;
      const dx = Math.cos(a) * 34 * ph, yy = -26 - Math.sin(ph * Math.PI) * 26 + ph * ph * 42;
      c.globalAlpha = 0.9 - ph * 0.5; c.beginPath(); c.moveTo(x + dx * 0.9, yy + y + 2); c.lineTo(x + dx, yy + y + 5); c.stroke();
    }
    c.globalAlpha = 1;
  }
  function boardDraw(c, t) {
    const x = BOARD_T[0] * TS + 16, y = BOARD_T[1] * TS + 30;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 20, 6, 0, 0, 7); c.fill();
    c.fillStyle = '#7a5434'; c.fillRect(x - 15, y - 26, 5, 26); c.fillRect(x + 10, y - 26, 5, 26);
    c.fillStyle = '#b98a56'; rr(c, x - 22, y - 62, 44, 38, 5); c.fill(); c.strokeStyle = '#5b3a22'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#fff8e4'; c.fillRect(x - 17, y - 57, 14, 13); c.fillRect(x + 1, y - 57, 15, 10); c.fillRect(x - 12, y - 41, 20, 12);
    c.fillStyle = '#e0553f'; c.beginPath(); c.arc(x - 10, y - 55, 2, 0, 7); c.fill(); c.beginPath(); c.arc(x + 8, y - 55, 2, 0, 7); c.fill();
    c.fillStyle = '#9b8e7a'; for (const dy of [-52, -48, -36]) c.fillRect(x - 12, y + dy, 8, 1.5);
  }
  function mailDraw(c, t) {
    const x = MAIL_T[0] * TS + 16, y = MAIL_T[1] * TS + 30, s = st(), unread = !s.letterRead || s.postDay < today();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 14, 5, 0, 0, 7); c.fill();
    c.fillStyle = '#7a5434'; c.fillRect(x - 3, y - 24, 6, 24);
    c.fillStyle = '#4f86d6'; rr(c, x - 15, y - 44, 30, 22, 9); c.fill(); c.strokeStyle = '#2d5aa0'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#1f3f78'; c.fillRect(x - 8, y - 33, 14, 3);
    c.fillStyle = '#e0553f'; c.fillRect(x + 13, y - 52 + (unread ? 0 : 10), 3, 20); c.fillRect(x + 13, y - 52 + (unread ? 0 : 10), 10, 7);
    if (unread) { const b = Math.sin(t * 4) * 2; emoji(c, '✉️', x, y - 56 + b, 14); }
  }
  const mkEntity = (id, tx, ty, prompt, interact, draw, radius) => ({
    id, scene: 'town', x: tx * TS + 16, y: ty * TS + 30, w: 28, h: 12, solid: false, radius, prompt, interact, draw,
  });

  // butterflies
  const flies = [];
  function initFlies() {
    const homes = [];
    for (const [x, y, w, h] of BEDS) homes.push([(x + w / 2) * TS, (y + h / 2) * TS]);
    homes.push([20 * TS, 22 * TS], [40 * TS, 23 * TS], [10 * TS, 30 * TS], [48 * TS, 28 * TS], [14 * TS, 16 * TS], [44 * TS, 17 * TS]);
    const cols = ['#ff8fb8', '#ffd45e', '#8fd0ff', '#c9a0ff', '#ffffff'];
    for (let i = 0; i < 16; i++) {
      const h = homes[i % homes.length];
      flies.push({ hx: h[0], hy: h[1], ph: i * 1.7, sp: 0.35 + (i % 5) * 0.08, rx: 50 + (i % 4) * 22, ry: 30 + (i % 3) * 14, col: cols[i % cols.length] });
    }
  }
  function drawFlies(ctx) {
    const t = game.time || 0, cam = game.camera, v = game.view;
    if (!cam || !v) return;
    for (const f of flies) {
      const a = t * f.sp + f.ph;
      const x = f.hx + Math.sin(a) * f.rx + Math.sin(a * 2.3) * 12;
      const y = f.hy + Math.cos(a * 0.8) * f.ry + Math.sin(a * 3.1) * 8 - Math.abs(Math.sin(t * 2 + f.ph)) * 6;
      if (x < cam.x - 20 || x > cam.x + v.w + 20 || y < cam.y - 20 || y > cam.y + v.h + 20) continue;
      const flap = Math.abs(Math.sin(t * 13 + f.ph)) * 5 + 1.5;
      ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.beginPath(); ctx.ellipse(x, y + 16, 4, 1.8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = f.col; ctx.strokeStyle = 'rgba(60,40,60,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(x - flap * 0.7, y - 1, flap, 4.5, -0.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + flap * 0.7, y - 1, flap, 4.5, 0.4, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4a3a4a'; ctx.fillRect(x - 0.8, y - 4, 1.6, 8);
    }
  }
  function drawLampGlow(ctx) {
    const ph = game.clock?.phase?.();
    if (ph !== 'evening' && ph !== 'night') return;
    const cam = game.camera, v = game.view; if (!cam || !v) return;
    const k = ph === 'night' ? 0.5 : 0.28;
    for (const [lx, ly] of LAMPS) {
      const x = lx * TS + 16, y = ly * TS - 30;
      if (x < cam.x - 90 || x > cam.x + v.w + 90 || y < cam.y - 90 || y > cam.y + v.h + 90) continue;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 80);
      g.addColorStop(0, `rgba(255,226,140,${k})`); g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 80, y - 80, 160, 160);
    }
  }

  // reachability / sanity self-check
  function selfCheck() {
    const seen = new Uint8Array(W * H);
    const sx = Math.floor(spawn.x / TS), sy = Math.floor(spawn.y / TS);
    if (isSolid(spawn.x, spawn.y)) console.warn('[town] spawn is solid');
    const q = [[sx, sy]]; seen[I(sx, sy)] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[I(nx, ny)] || solid[I(nx, ny)]) continue;
        seen[I(nx, ny)] = 1; q.push([nx, ny]);
      }
    }
    const reach = (x, y) => seen[I(Math.floor(x / TS), Math.floor(y / TS))] === 1;
    let ok = true;
    for (const k in arrivals) {
      const a = arrivals[k];
      if (isSolid(a.x, a.y)) { console.warn('[town] arrival solid:', k); ok = false; }
      else if (!reach(a.x, a.y)) { console.warn('[town] arrival unreachable:', k); ok = false; }
      for (const p of portals) if (a.x >= p.x && a.x < p.x + p.w && a.y >= p.y && a.y < p.y + p.h) { console.warn('[town] arrival on portal:', k, '->', p.to); ok = false; }
    }
    for (const k in spots) {
      const s = spots[k];
      if (isSolid(s.x, s.y)) { console.warn('[town] spot solid:', k); ok = false; }
      else if (!reach(s.x, s.y)) { console.warn('[town] spot unreachable:', k); ok = false; }
    }
    for (const p of portals) {
      let hit = false;
      for (let y = Math.floor(p.y / TS); y <= Math.floor((p.y + p.h - 1) / TS) && !hit; y++)
        for (let x = Math.floor(p.x / TS); x <= Math.floor((p.x + p.w - 1) / TS); x++) if (seen[I(x, y)]) { hit = true; break; }
      if (!hit) { console.warn('[town] portal unreachable:', p.to); ok = false; }
    }
    return ok;
  }

  game.registerSystem({
    id: 'town_ambient',
    init() {
      try { selfCheck(); } catch (e) { console.warn('[town] selfCheck error', e); }
      initFlies();
      game.addEntity?.(mkEntity('town_board', BOARD_T[0], BOARD_T[1], '看告示', () => readBoard(), boardDraw, 56));
      game.addEntity?.({ ...mkEntity('town_fountain', 28, 21, '许愿', () => wish(), (c, t) => fountainDraw(c, t), 84), x: FOUNTAIN.cx, y: 21 * TS });
      game.addEntity?.(mkEntity('town_mailbox', MAIL_T[0], MAIL_T[1], '看邮箱', () => openMail(), mailDraw, 56));
    },
    drawWorld(ctx) {
      if (game.scene?.id !== 'town') return;
      drawFlies(ctx);
      drawLampGlow(ctx);
    },
  });
}
