// 啾啾谷 — beach module: scene `beach`, fishing minigame, beachcombing, fish record panel.
export default function install(game) {
  const T = 32, W = 40, H = 26;
  const PH_NAME = { morning: '清晨', day: '白天', evening: '傍晚', night: '夜晚' };
  const WX_NAME = { sunny: '晴', rain: '雨', cloudy: '阴' };
  const RAR_NAME = ['常见', '少见', '稀有', '传说'];

  // ---------- items ----------
  const FISH = [
    { id: 'minnow', name: '小银鱼', icon: '🐟', rar: 0, min: 5, max: 12, price: 18, zone: 0 },
    { id: 'sardine', name: '沙丁群鱼', icon: '🐟', rar: 0, min: 8, max: 18, price: 22, zone: 0, ph: ['evening', 'night'] },
    { id: 'sandcrab', name: '沙滩蟹', icon: '🦀', rar: 0, min: 6, max: 14, price: 25, zone: 0 },
    { id: 'ribbonbream', name: '彩带鲷', icon: '🐠', rar: 0, min: 12, max: 28, price: 35, zone: 0, ph: ['morning', 'day'] },
    { id: 'whiteshrimp', name: '白贝虾', icon: '🦐', rar: 0, min: 6, max: 12, price: 30, zone: 0, ph: ['evening', 'night', 'morning'] },
    { id: 'seabass', name: '海鲈', icon: '🐟', rar: 1, min: 30, max: 70, price: 80, zone: 1 },
    { id: 'puffball', name: '河豚球', icon: '🐡', rar: 1, min: 15, max: 35, price: 110, zone: 1, wx: ['sunny'] },
    { id: 'inksquid', name: '墨汁鱿', icon: '🦑', rar: 1, min: 20, max: 50, price: 120, zone: 1, ph: ['evening', 'night'] },
    { id: 'greenpomfret', name: '青鳞鲳', icon: '🐟', rar: 1, min: 25, max: 45, price: 95, zone: 1, ph: ['morning', 'day'] },
    { id: 'crystaljelly', name: '水晶水母', icon: '🪼', rar: 2, min: 10, max: 30, price: 160, zone: 1, wx: ['rain', 'cloudy'] },
    { id: 'redlobster', name: '红壳龙虾', icon: '🦞', rar: 2, min: 25, max: 50, price: 220, zone: 2 },
    { id: 'octopus', name: '八腕章鱼', icon: '🐙', rar: 2, min: 40, max: 110, price: 260, zone: 2, ph: ['evening', 'night'] },
    { id: 'stripeshark', name: '斑纹小鲨', icon: '🦈', rar: 2, min: 60, max: 140, price: 320, zone: 2 },
    { id: 'raincurtainray', name: '雨纱鳐', icon: '🐠', rar: 2, min: 40, max: 90, price: 300, zone: 2, wx: ['rain'] },
    { id: 'bluefintuna', name: '蓝鳍巨鲔', icon: '🐟', rar: 3, min: 120, max: 260, price: 600, zone: 2, ph: ['morning', 'day'], wx: ['sunny'] },
    { id: 'moonscale', name: '月鳞鱼', icon: '🐟', rar: 3, min: 30, max: 60, price: 800, zone: 2, ph: ['night'] },
    { id: 'sandturtle', name: '金沙海龟', icon: '🐢', rar: 3, min: 50, max: 90, price: 700, zone: 2, ph: ['day'], wx: ['sunny'] },
  ];
  const FISH_BY = {};
  FISH.forEach(f => { f.item = 'fish_' + f.id; FISH_BY[f.id] = f; });

  const RODS = { rod_plank: 1, rod_bamboo: 2, rod_star: 3 };
  const BAITS = { bait_worm: 1, bait_shrimp: 2, bait_glow: 3 };
  const ROD_BAR = [0, 0.26, 0.33, 0.41];
  const BAIT_WAIT = [1, 0.75, 0.55, 0.4];

  const FORAGE = [
    { id: 'shell_spiral', name: '螺旋贝', icon: '🐚', sell: 12, w: 30 },
    { id: 'shell_fan', name: '扇形贝', icon: '🐚', sell: 15, w: 25 },
    { id: 'starfish', name: '海星', icon: '⭐', sell: 20, w: 18 },
    { id: 'driftwood', name: '漂流木', icon: '🪵', sell: 10, w: 17 },
    { id: 'sea_glass', name: '海玻璃', icon: '🔹', sell: 25, w: 10 },
  ];
  const FORAGE_BY = {}; FORAGE.forEach(f => FORAGE_BY[f.id] = f);

  const items = [
    ...FISH.map(f => ({ id: f.item, name: f.name, icon: f.icon, cat: 'fish', desc: `${RAR_NAME[f.rar]}的海味，体长 ${f.min}~${f.max} 厘米。`, buy: null, sell: f.price, shop: null })),
    ...FORAGE.map(f => ({ id: f.id, name: f.name, icon: f.icon, cat: 'forage', desc: '沙滩上捡到的小东西。', buy: null, sell: f.sell, shop: null })),
    { id: 'pearl', name: '珍珠', icon: '🦪', cat: 'forage', desc: '圆润发亮，沙里淘来的宝贝。', buy: null, sell: 180, shop: null },
    { id: 'coral_piece', name: '珊瑚片', icon: '🪸', cat: 'forage', desc: '粉粉的珊瑚碎片。', buy: null, sell: 70, shop: null },
    { id: 'old_coin', name: '古旧铜币', icon: '🪙', cat: 'forage', desc: '不知哪年沉在沙里的铜币。', buy: null, sell: 55, shop: null },
    { id: 'bottle_msg', name: '漂流瓶', icon: '🍾', cat: 'forage', desc: '里面好像有张纸条。', buy: null, sell: 20, shop: null,
      use(g) { const c = 50 + Math.floor(Math.random() * 100); g.coins?.add?.(c); g.ui?.toast?.(`瓶里夹着 ${c} 松果的心意！`, { icon: '🍾' }); g.audio?.sfx?.('coin'); return true; } },
    { id: 'rod_plank', name: '木板钓竿', icon: '🎣', cat: 'tool', desc: '入门钓竿，适合近岸。', buy: 40, sell: 15, shop: 'general', use(g) { g.ui?.toast?.('去沙滩的钓点按 E 抛竿吧', { icon: '🎣' }); return false; } },
    { id: 'rod_bamboo', name: '青竹钓竿', icon: '🎣', cat: 'tool', desc: '韧性好，收线时判定条更长。', buy: 280, sell: 110, shop: 'general', use(g) { g.ui?.toast?.('在沙滩钓点使用', { icon: '🎣' }); return false; } },
    { id: 'rod_star', name: '星砂钓竿', icon: '🎣', cat: 'tool', desc: '最顺手的钓竿，更容易遇到稀有鱼。', buy: 1200, sell: 500, shop: 'general', use(g) { g.ui?.toast?.('在沙滩钓点使用', { icon: '🎣' }); return false; } },
    { id: 'bait_worm', name: '蚯蚓饵', icon: '🪱', cat: 'tool', desc: '上钩更快。抛竿时自动使用。', buy: 6, sell: 2, shop: 'general' },
    { id: 'bait_shrimp', name: '虾肉饵', icon: '🍤', cat: 'tool', desc: '上钩更快，稀有鱼更爱吃。', buy: 18, sell: 5, shop: 'general' },
    { id: 'bait_glow', name: '夜光饵', icon: '✨', cat: 'tool', desc: '上钩很快，大大提高稀有鱼几率。', buy: 40, sell: 12, shop: 'general' },
  ];
  items.forEach(d => game.items?.define?.(d));

  // ---------- persisted state ----------
  const DEF = { gotRod: false, fish: {}, total: 0, pickups: [], digs: [], spawnDay: 0, uid: 1, pools: {}, dug: 0 };
  const S = () => game.mod('beach', DEF);

  // ---------- helpers ----------
  const sfx = n => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const phase = () => {
    const p = game.clock?.phase?.(); if (p) return p;
    const m = game.state?.time?.minutes ?? 600;
    return m < 360 ? 'night' : m < 660 ? 'morning' : m < 1020 ? 'day' : m < 1260 ? 'evening' : 'night';
  };
  const weather = () => game.clock?.weather?.() || 'sunny';
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function emoji(ctx, ic, x, y, size) {
    if (game.art?.drawEmoji) return game.art.drawEmoji(ctx, ic, x, y, size);
    ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ic, x, y);
  }
  function shadow(ctx, x, y, r) {
    if (game.art?.drawShadow) return game.art.drawShadow(ctx, x, y, r);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, 7); ctx.fill();
  }
  const hash = (a, b) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

  // ---------- map geometry ----------
  const sy = tx => 19 + Math.round(1.5 * Math.sin(tx * 0.5));   // first sea row for column
  const ex = ty => 35 + Math.round(Math.sin(ty * 0.6));          // first sea column for row
  const depth = new Int8Array(W * H);
  const wet = new Uint8Array(W * H);
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const d = Math.max(ty - sy(tx) + 1, tx - ex(ty) + 1);
    depth[ty * W + tx] = d < 1 ? 0 : Math.min(d, 9);
  }
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    if (depth[ty * W + tx]) continue;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = tx + a, y = ty + b;
      if (x >= 0 && y >= 0 && x < W && y < H && depth[y * W + x]) wet[ty * W + tx] = 1;
    }
  }
  const PIER = [{ x0: 17, x1: 18, y0: 17, y1: 22 }, { x0: 15, x1: 20, y0: 23, y1: 24 }];
  const isPier = (tx, ty) => PIER.some(r => tx >= r.x0 && tx <= r.x1 && ty >= r.y0 && ty <= r.y1);
  const PALMS = [[4, 3], [8, 2], [12, 4], [22, 3], [27, 2], [31, 5], [33, 12], [5, 16], [13, 15], [25, 16], [30, 17], [3, 8], [20, 12], [34, 7]];
  const HUT = { x: 704, y: 224, w: 128, h: 112 };
  const POOLS = [{ x: 27 * T + 16, y: 13 * T + 16 }, { x: 11 * T + 16, y: 7 * T + 16 }, { x: 31 * T + 16, y: 9 * T + 16 }];
  const ROCKS = [[7, 11], [15, 9], [24, 10], [29, 15], [9, 14], [19, 6]];

  function isSolid(px, py) {
    if (px < 8 || py < T + 8 || px >= W * T - 8 || py >= H * T - 4) return true;
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (isPier(tx, ty)) return false;
    if (depth[ty * W + tx]) return true;
    if (px > HUT.x && px < HUT.x + HUT.w && py > HUT.y + 30 && py < HUT.y + HUT.h - 2) return true;
    for (const [a, b] of PALMS) { const dx = px - (a * T + 16), dy = py - (b * T + 28); if (Math.abs(dx) < 9 && dy > -8 && dy < 6) return true; }
    return false;
  }

  // fishing spots
  const shoreSpot = (id, tx, label) => ({ id, label, x: tx * T + 16, y: (sy(tx) - 1) * T + 22, dir: 'down', cast: { x: tx * T + 16, y: (sy(tx) + 1) * T + 10 }, zone: 0 });
  const eastSpot = (id, ty, label) => ({ id, label, x: (ex(ty) - 1) * T + 10, y: ty * T + 20, dir: 'right', cast: { x: (ex(ty) + 1) * T + 16, y: ty * T + 20 }, zone: 0 });
  const SPOTS = [
    shoreSpot('shoreW', 8, '西岸浅滩'), shoreSpot('shoreM', 26, '中段浅滩'), eastSpot('shoreE', 10, '东岸浅滩'),
    { id: 'pierW', label: '栈桥西侧', x: 17 * T + 12, y: 21 * T + 16, dir: 'left', cast: { x: 13.5 * T, y: 21 * T + 16 }, zone: 1 },
    { id: 'pierE', label: '栈桥东侧', x: 18 * T + 20, y: 21 * T + 16, dir: 'right', cast: { x: 22.5 * T, y: 21 * T + 16 }, zone: 1 },
    { id: 'pierEnd', label: '栈桥尽头', x: 576, y: 24 * T + 8, dir: 'down', cast: { x: 576, y: 25 * T + 22 }, zone: 2 },
  ];

  // ---------- scene drawing ----------
  const WC = []; for (let d = 0; d < 10; d++) WC.push(`hsl(${198 + d},72%,${Math.max(30, 68 - d * 4.5)}%)`);

  function drawGround(ctx, v) {
    const t = game.time || 0;
    const x0 = Math.max(0, Math.floor(v.x / T)), y0 = Math.max(0, Math.floor(v.y / T));
    const x1 = Math.min(W - 1, Math.floor((v.x + v.w) / T)), y1 = Math.min(H - 1, Math.floor((v.y + v.h) / T));
    const foamA = 0.5 + 0.2 * Math.sin(t * 1.6);
    ctx.lineWidth = 2;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const i = ty * W + tx, d = depth[i], px = tx * T, py = ty * T, h = hash(tx, ty);
      if (d) {
        ctx.fillStyle = WC[d]; ctx.fillRect(px, py, T, T);
      } else {
        ctx.fillStyle = wet[i] ? '#d9c08a' : (h & 3) === 0 ? '#efd89f' : '#f4e1b0';
        ctx.fillRect(px, py, T, T);
        if (!wet[i]) {
          ctx.fillStyle = 'rgba(190,160,100,.35)';
          ctx.fillRect(px + (h % 28), py + ((h >> 5) % 28), 2, 2);
          ctx.fillRect(px + ((h >> 9) % 28), py + ((h >> 13) % 28), 2, 2);
        }
      }
    }
    // waves + foam
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.beginPath();
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!depth[ty * W + tx]) continue;
      const px = tx * T, py = ty * T, ph = t * 1.2 + tx * 0.9 + ty * 1.3;
      const ox = Math.sin(ph) * 5;
      ctx.moveTo(px + 6 + ox, py + 10); ctx.quadraticCurveTo(px + 12 + ox, py + 6, px + 20 + ox, py + 10);
      if ((hash(tx, ty) & 1) === 0) { ctx.moveTo(px + 4 - ox, py + 24); ctx.quadraticCurveTo(px + 10 - ox, py + 20, px + 17 - ox, py + 24); }
    }
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${foamA})`; ctx.beginPath();
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (depth[ty * W + tx] !== 1) continue;
      const px = tx * T, py = ty * T, th = 4 + 3 * Math.sin(t * 1.5 + tx + ty);
      if (ty > 0 && !depth[(ty - 1) * W + tx]) ctx.rect(px, py, T, th);
      if (tx > 0 && !depth[ty * W + tx - 1]) ctx.rect(px, py, th, T);
    }
    ctx.fill();
    // pier
    for (const r of PIER) {
      const rx = r.x0 * T, ry = r.y0 * T, rw = (r.x1 - r.x0 + 1) * T, rh = (r.y1 - r.y0 + 1) * T;
      if (rx > v.x + v.w || rx + rw < v.x || ry > v.y + v.h || ry + rh < v.y) continue;
      ctx.fillStyle = 'rgba(0,40,80,.28)'; ctx.fillRect(rx + 6, ry + 9, rw, rh);
      ctx.fillStyle = '#b98a55'; ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 1; ctx.beginPath();
      for (let yy = ry; yy < ry + rh; yy += 10) { ctx.moveTo(rx, yy + 0.5); ctx.lineTo(rx + rw, yy + 0.5); }
      ctx.stroke();
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(rx - 2, ry, 5, rh); ctx.fillRect(rx + rw - 3, ry, 5, rh);
      for (let yy = ry + 4; yy < ry + rh; yy += 64) { ctx.fillRect(rx - 4, yy, 8, 8); ctx.fillRect(rx + rw - 4, yy, 8, 8); }
    }
    // tide pools
    for (const p of POOLS) {
      if (p.x < v.x - 40 || p.x > v.x + v.w + 40 || p.y < v.y - 40 || p.y > v.y + v.h + 40) continue;
      ctx.fillStyle = '#a09483'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 34, 22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#7fd3e6'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 28, 17, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(p.x - 8 + Math.sin(t) * 3, p.y - 4, 8, 3, 0, 0, 7); ctx.fill();
    }
    // rocks
    for (const [a, b] of ROCKS) {
      const x = a * T + 16, y = b * T + 20; if (x < v.x - 30 || x > v.x + v.w + 30 || y < v.y - 30 || y > v.y + v.h + 30) continue;
      shadow(ctx, x, y + 4, 14);
      ctx.fillStyle = '#8f8a85'; ctx.beginPath(); ctx.ellipse(x, y - 2, 13, 9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#b0aaa3'; ctx.beginPath(); ctx.ellipse(x - 3, y - 5, 6, 4, 0, 0, 7); ctx.fill();
    }
  }

  function drawOver(ctx, v) {
    // sunlight glints over the sea
    const t = game.time || 0; ctx.fillStyle = 'rgba(255,255,255,.35)';
    const x0 = Math.max(0, Math.floor(v.x / T)), x1 = Math.min(W - 1, Math.floor((v.x + v.w) / T));
    const y0 = Math.max(0, Math.floor(v.y / T)), y1 = Math.min(H - 1, Math.floor((v.y + v.h) / T));
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (depth[ty * W + tx] < 2 || (hash(tx, ty) % 5) !== 0) continue;
      const a = 0.5 + 0.5 * Math.sin(t * 2 + tx * 3 + ty); if (a < 0.6) continue;
      ctx.fillRect(tx * T + 8 + a * 6, ty * T + 14, 3, 3);
    }
  }

  game.registerScene({
    id: 'beach', name: '月牙海滩', w: W, h: H,
    spawn: { x: 110, y: 416 }, arrivals: { town: { x: 110, y: 416 } },
    spots: { npc1: { x: 200, y: 300 }, npc2: { x: 330, y: 500 }, npc3: { x: 800, y: 420 }, npc4: { x: 1000, y: 250 } },
    music: 'beach',
    drawGround, drawOver, isSolid,
    portals: [{ x: 0, y: 352, w: 40, h: 128, to: 'town', label: '小镇' }],
    onEnter() {
      ensureDay(); syncDyn();
      const s = S();
      if (!s.gotRod) {
        s.gotRod = true;
        game.inv.add('rod_plank', 1); game.inv.add('bait_worm', 5);
        toast('获得了「木板钓竿」和 5 个蚯蚓饵！在钓点按 E 抛竿', '🎣');
        sfx('success');
      }
    },
    onLeave() { endFish(); },
  });

  // ---------- fishing ----------
  const F = { phase: 'idle', t: 0, spot: null, fish: null, rodT: 1, baitT: 0, wait: 5, win: 1.3, bob: { x: 0, y: 0 }, from: { x: 0, y: 0 }, nib: 0 };
  let btnBox = null;

  const bestRod = () => { let b = 0; for (const id in RODS) if (game.inv.has(id)) b = Math.max(b, RODS[id]); return b; };
  function takeBait() {
    for (const id of ['bait_glow', 'bait_shrimp', 'bait_worm']) if (game.inv.has(id)) { game.inv.remove(id, 1); return BAITS[id]; }
    return 0;
  }
  const baitName = t => ['无饵', '蚯蚓饵', '虾肉饵', '夜光饵'][t];

  function pickFish(zone, rodT, baitT) {
    const ph = phase(), wx = weather();
    let tot = 0; const w = [];
    for (const f of FISH) {
      let x = 0;
      if (f.zone <= zone && (!f.ph || f.ph.includes(ph)) && (!f.wx || f.wx.includes(wx))) {
        x = [100, 40, 14, 3][f.rar];
        if (f.rar >= 1) x *= 1 + 0.5 * baitT;
        if (f.rar >= 2) x *= 1 + 0.4 * (rodT - 1) + (baitT === 3 ? 0.8 : 0);
        if (f.zone === zone) x *= 1.5;
        if (f.zone === 2 && zone === 2) x *= 1.2;
      }
      w.push(x); tot += x;
    }
    let r = Math.random() * tot;
    for (let i = 0; i < FISH.length; i++) { r -= w[i]; if (r <= 0 && w[i] > 0) return FISH[i]; }
    return FISH[0];
  }

  function showBtns() {
    if (btnBox || typeof document === 'undefined') return;
    btnBox = document.createElement('div');
    btnBox.style.cssText = 'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:60;display:flex;gap:10px;touch-action:none';
    btnBox.innerHTML = '<button class="cv-btn primary" data-a="hit" style="font-size:20px;padding:12px 24px">🎣 提竿</button><button class="cv-btn" data-a="cancel" style="padding:12px 16px">收竿</button>';
    btnBox.addEventListener('pointerdown', e => {
      const a = e.target.closest?.('button')?.dataset?.a; if (!a) return;
      e.preventDefault(); e.stopPropagation();
      if (a === 'hit') hit(); else cancelFish();
    });
    document.body.appendChild(btnBox);
  }
  function hideBtns() { if (btnBox) { btnBox.remove(); btnBox = null; } }

  function endFish() {
    if (F.phase !== 'idle') game.player.frozen = false;
    F.phase = 'idle'; hideBtns();
  }
  function cancelFish() { if (F.phase === 'cast' || F.phase === 'wait' || F.phase === 'bite') { endFish(); sfx('click'); } }

  function startFish(spot) {
    if (F.phase !== 'idle' || game.ui?.isBlocking?.()) return;
    const rodT = bestRod();
    if (!rodT) { toast('你还没有钓竿，去杂货铺买一根吧', '🎣'); return; }
    F.rodT = rodT; F.baitT = takeBait(); F.spot = spot;
    if (F.baitT) toast(`使用了${baitName(F.baitT)}`, '🪱');
    game.player.x = spot.x; game.player.y = spot.y; game.player.dir = spot.dir; game.player.frozen = true; game.player.moving = false;
    F.from = { x: spot.x + (spot.dir === 'right' ? 12 : spot.dir === 'left' ? -12 : 0), y: spot.y - 30 };
    F.bob = { x: spot.cast.x, y: spot.cast.y };
    F.phase = 'cast'; F.t = 0; F.nib = 0;
    F.wait = (3 + Math.random() * 6) * BAIT_WAIT[F.baitT] * (weather() === 'rain' ? 0.85 : 1);
    F.win = 1.1 + 0.2 * rodT;
    sfx('water'); showBtns();
  }

  function hit() {
    if (F.phase === 'bite') { F.phase = 'reel'; hideBtns(); sfx('pop'); startReel(); }
    else if (F.phase === 'wait' || F.phase === 'cast') { toast('提早了，鱼被吓跑了', '💦'); sfx('fail'); endFish(); }
  }

  function bobberDraw(ctx) {
    const t = game.time || 0, b = F.bob;
    let dx = 0, dy = Math.sin(t * 3) * 1.5, ex2 = 0;
    let x = b.x, y = b.y;
    if (F.phase === 'cast') {
      const k = Math.min(1, F.t / 0.6);
      x = F.from.x + (b.x - F.from.x) * k; y = F.from.y + (b.y - F.from.y) * k - Math.sin(k * Math.PI) * 50;
    } else if (F.phase === 'wait' && F.nib > 0) dy += Math.sin(t * 40) * 2;
    else if (F.phase === 'bite') dy += 5 + Math.sin(t * 30) * 2;
    x += dx;
    // rod + line
    const px = game.player.x, py = game.player.y, sx = F.spot?.dir === 'left' ? -1 : 1;
    const tipx = F.from.x + sx * 8, tipy = F.from.y - 14;
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + sx * 4, py - 20); ctx.lineTo(tipx, tipy); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(tipx, tipy);
    ctx.quadraticCurveTo((tipx + x) / 2, Math.max(tipy, y) + 14, x, y + dy); ctx.stroke();
    // ripples + bobber
    if (F.phase !== 'cast') {
      const r = (t * 14) % 16;
      ctx.strokeStyle = `rgba(255,255,255,${0.6 - r / 28})`; ctx.beginPath(); ctx.ellipse(x, y + 4, 6 + r, 3 + r * 0.4, 0, 0, 7); ctx.stroke();
      if (F.phase === 'bite') { const r2 = (t * 26) % 22; ctx.beginPath(); ctx.ellipse(x, y + 4, 8 + r2, 4 + r2 * 0.4, 0, 0, 7); ctx.stroke(); }
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y + dy, 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8483c'; ctx.beginPath(); ctx.arc(x, y + dy - 1, 4, Math.PI, 0); ctx.fill();
    if (F.phase === 'bite') {
      ctx.fillStyle = '#ffdd33'; ctx.strokeStyle = '#a33'; ctx.lineWidth = 3; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const hy = py - 56 - Math.abs(Math.sin(t * 12)) * 6; ctx.strokeText('!', px, hy); ctx.fillText('!', px, hy);
    }
  }

  function updateFish(dt) {
    if (F.phase === 'idle' || F.phase === 'reel') return;
    F.t += dt;
    if (F.phase === 'cast') { if (F.t > 0.6) { F.phase = 'wait'; F.t = 0; sfx('splash'); } }
    else if (F.phase === 'wait') {
      if (F.nib > 0) F.nib -= dt;
      else if (Math.random() < dt * 0.35) { F.nib = 0.5; sfx('pop'); }
      if (F.t >= F.wait) {
        F.fish = pickFish(F.spot.zone, F.rodT, F.baitT);
        F.phase = 'bite'; F.t = 0; sfx('bite'); game.audio?.sfx?.('splash');
      }
    } else if (F.phase === 'bite') {
      if (F.t > F.win) { toast('鱼跑掉了…', '💨'); sfx('fail'); endFish(); }
    }
  }

  // ----- reel minigame -----
  function startReel() {
    const fish = F.fish, rodT = F.rodT;
    const ui = game.ui;
    if (!ui?.openPanel) { finishReel(Math.random() < 0.6, null); return; }
    const cw = 300, ch = 340, bh = ROD_BAR[rodT];
    const diff = [0.75, 1.0, 1.3, 1.7][fish.rar];
    const s = { fp: 0.5, ft: 0.5, tc: 0, bp: 0.2, bv: 0, prog: 0.35, time: 0 };
    let hold = false, done = false, raf = 0, last = 0, bodyEl = null, canvas = null;
    const KEYS = [' ', 'ArrowUp', 'w', 'W', 'e', 'E', 'Enter'];
    const kd = e => { if (KEYS.includes(e.key)) { hold = true; e.preventDefault(); } };
    const ku = e => { if (KEYS.includes(e.key)) { hold = false; e.preventDefault(); } };
    const cleanup = () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
    const finish = win => { if (done) return; done = true; cleanup(); finishReel(win, bodyEl); };

    ui.openPanel({
      id: 'beach_reel', title: `收线！${fish.rar >= 2 ? ' 好大的家伙…' : ''}`, width: 340,
      render(body) {
        bodyEl = body;
        body.innerHTML = '';
        const hint = document.createElement('div'); hint.className = 'cv-muted'; hint.style.cssText = 'text-align:center;margin-bottom:6px';
        hint.textContent = '按住 空格/↑/鼠标/触屏 让绿条罩住鱼，装满右侧进度！';
        canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
        canvas.style.cssText = 'display:block;margin:0 auto;border-radius:10px;touch-action:none;max-width:100%';
        const btn = document.createElement('button'); btn.className = 'cv-btn primary'; btn.textContent = '👆 按住上浮';
        btn.style.cssText = 'display:block;width:100%;margin-top:8px;padding:14px;font-size:18px;touch-action:none;user-select:none';
        body.append(hint, canvas, btn);
        const dn = e => { hold = true; e.preventDefault(); }, up = e => { hold = false; e.preventDefault(); };
        for (const el of [canvas, btn]) { el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointerleave', up); el.addEventListener('pointercancel', up); }
        window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
        const ctx = canvas.getContext('2d');
        const tx = 110, tw = 60, ty = 20, th = 300;
        const frame = ts => {
          if (done) return;
          if (!canvas.isConnected) { finish(false); return; }
          const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts; s.time += dt;
          // fish
          s.tc -= dt;
          if (s.tc <= 0) {
            s.ft = 0.05 + Math.random() * 0.9; s.tc = (0.5 + Math.random() * 0.9) / diff;
            if (fish.rar >= 2 && Math.random() < 0.3) s.fp += (Math.random() - 0.5) * 0.3;
          }
          s.fp += (s.ft - s.fp) * Math.min(1, dt * 2.2 * diff); s.fp = Math.max(0.03, Math.min(0.97, s.fp));
          // bar
          s.bv += (hold ? 2.6 : -2.1) * dt; s.bv = Math.max(-1.1, Math.min(1.1, s.bv));
          s.bp += s.bv * dt;
          if (s.bp < 0) { s.bp = 0; s.bv = Math.max(0, -s.bv * 0.25); }
          if (s.bp > 1 - bh) { s.bp = 1 - bh; s.bv = Math.min(0, -s.bv * 0.25); }
          const over = s.fp >= s.bp - 0.015 && s.fp <= s.bp + bh + 0.015;
          s.prog += (over ? 0.21 : -0.12 * Math.sqrt(diff)) * dt;
          // draw
          const g = ctx.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#6ec6e8'); g.addColorStop(1, '#1d5f8f');
          ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
          ctx.fillStyle = 'rgba(255,255,255,.15)';
          for (let i = 0; i < 6; i++) ctx.fillRect(12 + i * 46, 30 + ((s.time * 20 + i * 57) % 280), 3, 14);
          ctx.fillStyle = 'rgba(0,30,60,.45)'; ctx.fillRect(tx, ty, tw, th);
          const by = ty + th - (s.bp + bh) * th;
          ctx.fillStyle = over ? 'rgba(120,255,140,.8)' : 'rgba(120,220,140,.55)'; ctx.fillRect(tx + 3, by, tw - 6, bh * th);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(tx + 3, by, tw - 6, bh * th);
          const fy = ty + th - s.fp * th;
          ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = '#fff'; emoji(ctx, fish.icon, tx + tw / 2 + Math.sin(s.time * 9) * 3, fy, 30);
          ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(220, ty, 22, th);
          const p = Math.max(0, Math.min(1, s.prog));
          ctx.fillStyle = p > 0.66 ? '#8be86b' : p > 0.33 ? '#ffd24a' : '#ff6a5a'; ctx.fillRect(220, ty + th * (1 - p), 22, th * p);
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(220, ty, 22, th);
          ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.fillText('进度', 231, ty + th + 12);
          if (s.prog >= 1) { finish(true); return; }
          if (s.prog <= 0 || s.time > 40) { finish(false); return; }
          raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      },
      onClose() { if (!done) { done = true; cleanup(); finishReel(false, null); } },
    });
  }

  function finishReel(win, bodyEl) {
    const fish = F.fish;
    endFish();
    if (!win || !fish) {
      sfx('fail'); toast('鱼挣脱了钩…', '💨'); game.ui?.closePanel?.('beach_reel'); return;
    }
    const u = Math.pow(Math.random(), 1.5), u2 = Math.pow(Math.random(), 1.5);
    const size = Math.round((fish.min + (fish.max - fish.min) * Math.max(u, u2 * (0.7 + 0.1 * F.rodT))) * 10) / 10;
    const s = S(); const rec = s.fish[fish.id] || (s.fish[fish.id] = { n: 0, best: 0 });
    const newRec = size > rec.best; rec.n++; if (newRec) rec.best = size; s.total++;
    game.inv.add(fish.item, 1);
    game.emit('fish:catch', { id: fish.item, size });
    game.addXp?.([4, 9, 18, 40][fish.rar] + Math.floor(size / 20));
    sfx('success'); game.save?.();
    if (bodyEl) {
      bodyEl.innerHTML = `<div style="text-align:center;padding:12px"><div style="font-size:64px">${fish.icon}</div>
        <h3 style="margin:6px 0">${fish.name}</h3><div class="cv-muted">${RAR_NAME[fish.rar]} · ${'★'.repeat(fish.rar + 1)}</div>
        <div style="font-size:20px;margin:8px 0">体长 <b>${size}</b> 厘米 ${newRec ? '<span style="color:#e8483c">🎉新纪录！</span>' : ''}</div>
        <div class="cv-muted">最佳 ${rec.best} 厘米 · 已钓 ${rec.n} 条 · 可卖 ${fish.price}🌰</div>
        <button class="cv-btn primary" style="margin-top:12px;padding:10px 28px">收下</button></div>`;
      bodyEl.querySelector('button').onclick = () => game.ui?.closePanel?.('beach_reel');
    } else toast(`钓到了 ${fish.name}（${size}cm）`, fish.icon);
  }

  // ---------- beachcombing ----------
  function weighted(list) { let t = 0; list.forEach(x => t += x.w); let r = Math.random() * t; for (const x of list) { r -= x.w; if (r <= 0) return x; } return list[0]; }
  function randSand() {
    for (let i = 0; i < 60; i++) {
      const tx = 2 + Math.floor(Math.random() * 32), ty = 2 + Math.floor(Math.random() * 16);
      const px = tx * T + 8 + Math.random() * 16, py = ty * T + 8 + Math.random() * 16;
      if (depth[ty * W + tx] || wet[ty * W + tx] || isSolid(px, py) || isPier(tx, ty)) continue;
      if (px < 90) continue;
      return { x: px, y: py };
    }
    return { x: 300, y: 300 };
  }
  function ensureDay() {
    const s = S(), day = game.state?.time?.day ?? 1;
    if (s.spawnDay === day) return;
    s.spawnDay = day; s.pickups = []; s.digs = [];
    for (let i = 0; i < 12; i++) { const p = randSand(); s.pickups.push({ uid: s.uid++, k: weighted(FORAGE).id, x: p.x, y: p.y }); }
    for (let i = 0; i < 4; i++) { const p = randSand(); s.digs.push({ uid: s.uid++, x: p.x, y: p.y }); }
  }
  const dynIds = [];
  function syncDyn() {
    for (const id of dynIds) game.removeEntity?.(id);
    dynIds.length = 0;
    const s = S();
    for (const p of s.pickups) {
      const def = FORAGE_BY[p.k]; const id = 'beach_p' + p.uid;
      game.addEntity({ id, scene: 'beach', x: p.x, y: p.y, w: 6, h: 6, solid: false, radius: 34, prompt: '拾取' + def.name,
        interact() { takePickup(p); },
        draw(ctx, t) { shadow(ctx, p.x, p.y + 2, 7); emoji(ctx, def.icon, p.x, p.y - 6 + Math.sin(t * 2 + p.uid) * 1, 18); } });
      dynIds.push(id);
    }
    for (const d of s.digs) {
      const id = 'beach_d' + d.uid;
      game.addEntity({ id, scene: 'beach', x: d.x, y: d.y, w: 6, h: 6, solid: false, radius: 34, prompt: '挖一挖',
        interact() { dig(d); },
        draw(ctx, t) {
          ctx.strokeStyle = '#a67c3d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x - 6, d.y - 6); ctx.lineTo(d.x + 6, d.y + 4); ctx.moveTo(d.x + 6, d.y - 6); ctx.lineTo(d.x - 6, d.y + 4); ctx.stroke();
          if (Math.sin(t * 4 + d.uid) > 0.6) { ctx.fillStyle = '#fff6b0'; ctx.fillRect(d.x + 8, d.y - 12, 3, 3); }
        } });
      dynIds.push(id);
    }
  }
  function takePickup(p) {
    const s = S(), i = s.pickups.findIndex(q => q.uid === p.uid); if (i < 0) return;
    s.pickups.splice(i, 1); game.removeEntity?.('beach_p' + p.uid);
    game.inv.add(p.k, 1); game.emit('forage:pick', { id: p.k }); game.addXp?.(2);
    sfx('pop'); toast(`捡到了${FORAGE_BY[p.k].name}`, FORAGE_BY[p.k].icon);
  }
  const DIG = [
    { w: 34, coins: [12, 40] }, { w: 20, item: 'bait_worm', n: 3 }, { w: 15, item: 'coral_piece' }, { w: 12, item: 'old_coin' },
    { w: 8, item: 'sea_glass' }, { w: 6, item: 'pearl' }, { w: 5, item: 'bottle_msg' },
  ];
  let digging = false;
  function dig(d) {
    if (digging || F.phase !== 'idle') return; digging = true; game.player.frozen = true;
    let n = 0; const iv = setInterval(() => { sfx('step'); if (++n >= 3) { clearInterval(iv); finish(); } }, 260);
    function finish() {
      digging = false; game.player.frozen = false;
      const s = S(), i = s.digs.findIndex(q => q.uid === d.uid); if (i < 0) return;
      s.digs.splice(i, 1); game.removeEntity?.('beach_d' + d.uid);
      const r = weighted(DIG); s.dug++;
      if (r.coins) { const c = r.coins[0] + Math.floor(Math.random() * (r.coins[1] - r.coins[0])); game.coins.add(c); toast(`挖到了 ${c} 松果`, '🌰'); sfx('coin'); }
      else { const nn = r.n || 1; game.inv.add(r.item, nn); const df = game.items.get(r.item); toast(`挖到了${df?.name || r.item}${nn > 1 ? ' ×' + nn : ''}`, df?.icon); sfx('success'); game.emit('forage:pick', { id: r.item }); }
      game.addXp?.(3);
    }
  }
  function searchPool(i) {
    const s = S(), day = game.state.time.day;
    if (s.pools[i] === day) { toast('这个潮池今天已经翻过了', '🌊'); return; }
    s.pools[i] = day;
    let id;
    if (Math.random() < 0.3) { id = 'fish_sandcrab'; }
    else id = weighted(FORAGE.slice(0, 3)).id;
    game.inv.add(id, 1); const df = game.items.get(id);
    game.emit('forage:pick', { id }); game.addXp?.(3); sfx('splash');
    toast(`潮池里藏着${df?.name || id}！`, df?.icon);
  }

  // ---------- record panel ----------
  function openRecords() {
    game.ui?.openPanel?.({
      id: 'beach_dex', title: '🐟 鱼缸图鉴', width: 560,
      render(body) {
        const s = S(); const caught = FISH.filter(f => s.fish[f.id]).length;
        const rod = bestRod(), baits = ['bait_worm', 'bait_shrimp', 'bait_glow'].map(id => `${game.items.get(id)?.icon || ''}${game.inv.count(id)}`).join('  ');
        let h = `<div class="cv-row" style="justify-content:space-between;margin-bottom:8px"><span>已收集 <b>${caught}/${FISH.length}</b> 种 · 共钓 ${s.total} 条</span><span class="cv-muted">钓竿 T${rod || '-'} · 鱼饵 ${baits}</span></div><div class="cv-grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">`;
        for (const f of FISH) {
          const r = s.fish[f.id];
          const cond = [f.ph ? f.ph.map(x => PH_NAME[x]).join('/') : '', f.wx ? f.wx.map(x => WX_NAME[x]).join('/') : ''].filter(Boolean).join(' · ') || '全天候';
          h += r ? `<div class="cv-card" style="text-align:center"><div style="font-size:34px">${f.icon}</div><b>${f.name}</b><div class="cv-muted">${'★'.repeat(f.rar + 1)} ${RAR_NAME[f.rar]}</div><div>最大 ${r.best} cm</div><div class="cv-muted">钓到 ${r.n} 条 · ${f.price}🌰</div><div class="cv-muted" style="font-size:11px">${cond}</div></div>`
            : `<div class="cv-card" style="text-align:center;opacity:.6"><div style="font-size:34px;filter:brightness(0)">${f.icon}</div><b>???</b><div class="cv-muted">${'★'.repeat(f.rar + 1)}</div><div class="cv-muted" style="font-size:11px">${['浅滩', '栈桥', '栈桥尽头'][f.zone]}附近</div></div>`;
        }
        body.innerHTML = h + '</div>';
      },
    });
  }

  // ---------- init ----------
  game.registerSystem({
    id: 'beach',
    init() {
      for (const sp of SPOTS) {
        game.addEntity({ id: 'beach_spot_' + sp.id, scene: 'beach', x: sp.x, y: sp.y, w: 4, h: 4, solid: false, radius: 30, prompt: `钓鱼 · ${sp.label}`,
          interact() { startFish(sp); },
          draw(ctx, t) {
            const dx = sp.dir === 'left' ? -14 : sp.dir === 'right' ? 14 : 0, dy = sp.dir === 'down' ? 12 : 0;
            ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sp.x + dx, sp.y + dy + 2); ctx.lineTo(sp.x + dx, sp.y + dy - 18); ctx.stroke();
            ctx.fillStyle = ['#ffd24a', '#ff9a5a', '#e8483c'][sp.zone]; ctx.beginPath(); ctx.moveTo(sp.x + dx, sp.y + dy - 18); ctx.lineTo(sp.x + dx + 10 + Math.sin(t * 3) * 2, sp.y + dy - 14); ctx.lineTo(sp.x + dx, sp.y + dy - 10); ctx.fill();
          } });
      }
      for (const [a, b] of PALMS) {
        const x = a * T + 16, y = b * T + 28;
        game.addEntity({ id: `beach_palm_${a}_${b}`, scene: 'beach', x, y, w: 0, h: 0, solid: false,
          draw(ctx, t) {
            if (game.art?.drawTree) { game.art.drawTree(ctx, x, y, 'palm'); return; }
            shadow(ctx, x, y, 14);
            ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 8, y - 40, x + 3, y - 74); ctx.stroke();
            ctx.fillStyle = '#3f9d4a';
            for (let k = 0; k < 6; k++) { const an = k * 1.05 + Math.sin(t + a) * 0.05; ctx.beginPath(); ctx.ellipse(x + 3 + Math.cos(an) * 18, y - 74 + Math.sin(an) * 9, 20, 6, an, 0, 7); ctx.fill(); }
          } });
      }
      game.addEntity({ id: 'beach_hut', scene: 'beach', x: HUT.x + HUT.w / 2, y: HUT.y + HUT.h + 6, w: 0, h: 0, solid: false, radius: 52, prompt: '钓具小屋',
        async interact() {
          const v = await game.ui?.dialog?.({ speaker: '钓具小屋', portrait: '🛖', text: '小屋里挂满了渔网和风铃。清晨与傍晚咬钩的鱼更多，下雨天会有稀奇的家伙；站得越靠栈桥尽头，鱼越大。', choices: [{ label: '看看鱼缸图鉴', value: 'dex' }, { label: '知道啦', value: 'ok' }] });
          if (v === 'dex') openRecords();
        },
        draw(ctx) {
          if (game.art?.drawHouse) { game.art.drawHouse(ctx, HUT.x, HUT.y, HUT.w, HUT.h, { roof: '#e2735a', wall: '#f3e3c0', door: '#8a5a3a', sign: '🎣' }); return; }
          ctx.fillStyle = '#f3e3c0'; ctx.fillRect(HUT.x + 8, HUT.y + 40, HUT.w - 16, HUT.h - 40);
          ctx.fillStyle = '#e2735a'; ctx.beginPath(); ctx.moveTo(HUT.x, HUT.y + 44); ctx.lineTo(HUT.x + HUT.w / 2, HUT.y); ctx.lineTo(HUT.x + HUT.w, HUT.y + 44); ctx.fill();
          ctx.fillStyle = '#8a5a3a'; ctx.fillRect(HUT.x + HUT.w / 2 - 12, HUT.y + HUT.h - 40, 24, 40);
        } });
      POOLS.forEach((p, i) => game.addEntity({ id: 'beach_pool' + i, scene: 'beach', x: p.x, y: p.y + 20, w: 0, h: 0, solid: false, radius: 48, prompt: '翻翻潮池',
        interact() { searchPool(i); },
        draw(ctx, t) { if (S().pools[i] !== game.state.time.day) { ctx.fillStyle = 'rgba(255,255,255,.8)'; const a = Math.sin(t * 3 + i); ctx.fillRect(p.x + 10 * a, p.y - 4, 3, 3); } } }));
      game.on?.('day:new', () => { if (game.scene?.id === 'beach') { ensureDay(); syncDyn(); } });
      game.ui?.addHudButton?.({ id: 'beach_dex', icon: '🐟', label: '图鉴', onClick: openRecords });
      if (typeof window !== 'undefined') window.addEventListener('keydown', e => {
        if (F.phase === 'idle' || F.phase === 'reel' || game.ui?.isBlocking?.()) return;
        if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') { e.preventDefault(); hit(); }
        else if (e.key === 'Escape') cancelFish();
      });
    },
    update(dt) { updateFish(dt); },
    drawWorld(ctx) { if (game.scene?.id === 'beach' && (F.phase === 'cast' || F.phase === 'wait' || F.phase === 'bite')) bobberDraw(ctx); },
    drawOverlay(ctx, w) {
      if (game.scene?.id !== 'beach' || (F.phase !== 'wait' && F.phase !== 'bite' && F.phase !== 'cast')) return;
      const bite = F.phase === 'bite', t = game.time || 0;
      ctx.save(); ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const msg = bite ? '鱼上钩了！快提竿！(空格 / E / 点击按钮)' : '等待鱼儿上钩…（Esc 收竿）';
      const bw = 360, y = 90;
      ctx.fillStyle = bite ? `rgba(220,60,50,${0.75 + 0.2 * Math.sin(t * 20)})` : 'rgba(20,50,80,.6)';
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(w / 2 - bw / 2, y - 18, bw, 36, 12) : ctx.rect(w / 2 - bw / 2, y - 18, bw, 36); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(msg, w / 2, y); ctx.restore();
    },
  });
}
