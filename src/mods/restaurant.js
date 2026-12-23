// 啾啾谷 — restaurant module: scene `restaurant`, cooking minigame, recipe book, service shifts.
export default function install(game) {
  const TILE = 32, W = 18, H = 13, PW = W * TILE, PH = H * TILE;
  const SCENE = 'restaurant';
  const DOOR = { x: 288, y: 392 };

  // ---------- ingredient kinds ----------
  const BASIC = { flour: 'rest_flour', milk: 'rest_milk', sugar: 'rest_sugar', oil: 'rest_oil' };
  const KIND = {
    flour: ['面粉', '🌾'], milk: ['牛奶', '🥛'], sugar: ['砂糖', '🧂'], oil: ['食用油', '🫒'],
    crop: ['任意作物', '🥕'], fish: ['任意鱼', '🐟'], forage: ['任意野味', '🍄'],
  };
  const KINDS = Object.keys(KIND);

  // ---------- recipes (original) ----------
  // ing: [kind, n]; star: restaurant star needed; eff: 'xp:n' | 'spd:minutes' | 'tip:minutes'
  const R = (key, name, icon, ing, star, sell, eff, steps, o = {}) => ({ key, id: 'dish_' + key, name, icon, ing, star, sell, eff, steps, ...o });
  const RECIPES = [
    R('bread', '松软面包', '🍞', [['flour', 2]], 1, 30, 'xp:12', 'hsh', { known: true }),
    R('pancake', '蜜糖煎饼', '🥞', [['flour', 1], ['milk', 1], ['sugar', 1]], 1, 48, 'spd:60', 'hsf', { known: true }),
    R('soup', '奶香时蔬汤', '🥣', [['milk', 1], ['crop', 1]], 1, 55, 'xp:15', 'shs', { known: true }),
    R('stirfry', '清炒时蔬', '🥗', [['oil', 1], ['crop', 2]], 1, 62, 'spd:90', 'hff', { known: true }),
    R('grill', '香煎鱼排', '🍣', [['oil', 1], ['fish', 1]], 1, 78, 'tip:60', 'hsf', { lv: 3 }),
    R('salad', '森林沙拉', '🥬', [['forage', 2], ['crop', 1]], 1, 66, 'xp:18', 'sss'),
    R('mushpot', '野菇奶锅', '🍲', [['forage', 2], ['oil', 1], ['milk', 1]], 1, 84, 'spd:90', 'shs'),
    R('fishstick', '酥脆鱼条', '🍤', [['fish', 1], ['flour', 1], ['oil', 1]], 2, 92, 'spd:120', 'hfh'),
    R('tart', '果园挞', '🥧', [['flour', 1], ['sugar', 1], ['crop', 2]], 2, 98, 'xp:25', 'shf'),
    R('fishsoup', '鲜鱼浓汤', '🍜', [['fish', 1], ['milk', 1], ['crop', 1]], 2, 104, 'tip:90', 'sfs'),
    R('pizza', '田园披饼', '🍕', [['flour', 2], ['crop', 2], ['oil', 1]], 2, 112, 'xp:28', 'hsf'),
    R('cocoa', '暖暖奶茶', '🍵', [['milk', 1], ['sugar', 1], ['forage', 1]], 2, 72, 'tip:60', 'sss'),
    R('pudding', '甜奶布丁', '🍮', [['milk', 2], ['sugar', 2]], 2, 88, 'tip:60', 'shs', { lv: 6 }),
    R('stew', '田园大杂烩', '🍛', [['crop', 3], ['forage', 1], ['fish', 1], ['oil', 1]], 3, 150, 'xp:40', 'sfh'),
    R('rice', '海味炖饭', '🍚', [['fish', 2], ['crop', 1], ['oil', 1]], 3, 142, 'spd:150', 'hsf'),
    R('cake', '蜂蜜蛋糕', '🍰', [['flour', 2], ['sugar', 2], ['milk', 1]], 3, 165, 'tip:120', 'shf'),
    R('feast', '啾啾大餐', '🎂', [['fish', 1], ['crop', 2], ['forage', 1], ['flour', 1], ['milk', 1]], 4, 270, 'xp:80', 'hsfs'),
  ];
  const BYKEY = {}; RECIPES.forEach(r => { BYKEY[r.key] = r; BYKEY[r.id] = r; });

  const STAR_REP = [0, 20, 50, 100, 170];       // rep needed for star 1..5
  const TABLES_BY_STAR = [2, 3, 4, 5, 6];
  const TABLE_POS = [[130, 250], [300, 250], [470, 250], [130, 340], [300, 340], [470, 340]];
  const SHIFT_TIME = 150;
  const QUALITY = ['普通', '美味', '完美'];

  const S = game.mod('restaurant', {
    known: RECIPES.filter(r => r.known).map(r => r.key), rep: 0, served: 0, missed: 0, cooked: 0,
    shifts: 0, fine: {}, buff: null, earned: 0,
  });

  // ---------- helpers ----------
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const sfx = n => game.audio?.sfx?.(n);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const starOf = () => { let s = 1; for (let i = 1; i < 5; i++) if (S.rep >= STAR_REP[i]) s = i + 1; return s; };
  const tablesN = () => TABLES_BY_STAR[starOf() - 1];
  const isKnown = r => S.known.includes(r.key);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const invList = () => game.inv.list().map(i => ({ ...i, def: i.def || game.items.get(i.id) }));
  const haveKind = k => BASIC[k] ? game.inv.count(BASIC[k]) : invList().filter(i => i.def && i.def.cat === k).reduce((a, i) => a + i.count, 0);
  const effText = e => { const [t, v] = e.split(':'); return t === 'xp' ? `经验 +${v}` : t === 'spd' ? `移速 +30%（${v} 分钟）` : `营业小费 +50%（${v} 分钟）`; };

  function plan(rec) {
    const out = [];
    for (const [k, n] of rec.ing) {
      if (BASIC[k]) { if (game.inv.count(BASIC[k]) < n) return null; out.push([BASIC[k], n]); continue; }
      let need = n;
      const items = invList().filter(i => i.def && i.def.cat === k).sort((a, b) => (a.def.sell || 0) - (b.def.sell || 0));
      for (const it of items) { const t = Math.min(need, it.count); out.push([it.id, t]); need -= t; if (!need) break; }
      if (need) return null;
    }
    return out;
  }

  function checkLearn() {
    for (const r of RECIPES) {
      if (r.lv && !isKnown(r) && (game.state.level || 1) >= r.lv && starOf() >= r.star) {
        S.known.push(r.key); toast(`学会了新食谱：${r.name}`, r.icon);
      }
    }
  }

  // ---------- items ----------
  function defineItems() {
    const basics = [
      ['rest_flour', '面粉', '🌾', 12, 5, '磨得细细的小麦粉。'], ['rest_milk', '牛奶', '🥛', 15, 6, '新鲜香浓。'],
      ['rest_sugar', '砂糖', '🧂', 10, 4, '甜甜的结晶。'], ['rest_oil', '食用油', '🫒', 14, 6, '榨得金黄清亮。'],
    ];
    for (const [id, name, icon, buy, sell, desc] of basics) game.items.define({ id, name, icon, desc, cat: 'misc', buy, sell, shop: 'general' });
    for (const r of RECIPES) {
      game.items.define({
        id: r.id, name: r.name, icon: r.icon, cat: 'food', buy: null, sell: r.sell, shop: null,
        desc: `${r.name}。食用：${effText(r.eff)}。`,
        use: g => eat(r),
      });
    }
  }
  function eat(r) {
    const [t, v] = r.eff.split(':'); const n = +v;
    if (t === 'xp') { game.addXp(n); toast(`好吃！经验 +${n}`, r.icon); }
    else {
      stopSpeed();
      S.buff = { t, until: game.now() + n, min: n };
      toast(t === 'spd' ? `脚步轻快了 ${n} 分钟` : `营业小费增加 ${n} 分钟`, r.icon);
    }
    sfx('success'); return true;
  }
  let speedBase = null;
  function stopSpeed() { if (speedBase != null) { game.player.speed = speedBase; speedBase = null; } }

  // ---------- drawing fallbacks ----------
  function tile(ctx, kind, x, y, col) {
    if (game.art?.drawTile) game.art.drawTile(ctx, kind, x, y);
    else { ctx.fillStyle = col; ctx.fillRect(x, y, TILE, TILE); }
  }
  function prop(ctx, kind, x, y, col, w = 30, h = 22) {
    if (game.art?.drawProp) game.art.drawProp(ctx, kind, x, y);
    else { ctx.fillStyle = col; ctx.fillRect(x - w / 2, y - h, w, h); }
  }
  function chirp(ctx, x, y, look, o) {
    if (game.art?.drawChirp) { game.art.drawChirp(ctx, x, y, look, o); return; }
    const b = (o.scale || 1);
    ctx.fillStyle = look.body || '#f4c542'; ctx.beginPath(); ctx.arc(x, y - 14 * b, 13 * b, 0, 7); ctx.fill();
    ctx.fillStyle = look.belly || '#fff3d0'; ctx.beginPath(); ctx.arc(x, y - 10 * b, 8 * b, 0, 7); ctx.fill();
    ctx.fillStyle = look.tuft || '#e0553b'; ctx.fillRect(x - 2 * b, y - 32 * b, 4 * b, 7 * b);
    ctx.fillStyle = '#222'; ctx.fillRect(x - 5 * b, y - 18 * b, 2.5 * b, 3 * b); ctx.fillRect(x + 3 * b, y - 18 * b, 2.5 * b, 3 * b);
  }
  function emoji(ctx, e, x, y, size) {
    if (game.art?.drawEmoji) game.art.drawEmoji(ctx, e, x, y, size);
    else { ctx.font = size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, x, y); }
  }
  function bubble(ctx, x, y, w, h) {
    ctx.fillStyle = '#fffdf5'; ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - w / 2 + 6, y - h); ctx.lineTo(x + w / 2 - 6, y - h);
    ctx.quadraticCurveTo(x + w / 2, y - h, x + w / 2, y - h + 6); ctx.lineTo(x + w / 2, y - 6);
    ctx.quadraticCurveTo(x + w / 2, y, x + w / 2 - 6, y); ctx.lineTo(x + 5, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 5, y);
    ctx.lineTo(x - w / 2 + 6, y); ctx.quadraticCurveTo(x - w / 2, y, x - w / 2, y - 6); ctx.lineTo(x - w / 2, y - h + 6);
    ctx.quadraticCurveTo(x - w / 2, y - h, x - w / 2 + 6, y - h); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // ---------- scene ----------
  const scene = {
    id: SCENE, name: '啾啾小馆', w: W, h: H,
    spawn: { x: 288, y: 366 }, arrivals: { town: { x: 288, y: 366 } },
    spots: { npc1: { x: 60, y: 200 }, npc2: { x: 520, y: 200 }, npc3: { x: 60, y: 330 }, npc4: { x: 520, y: 330 } },
    music: 'shop',
    drawGround(ctx, v) {
      const x0 = Math.max(0, Math.floor(v.x / TILE)), x1 = Math.min(W - 1, Math.floor((v.x + v.w) / TILE));
      const y0 = Math.max(0, Math.floor(v.y / TILE)), y1 = Math.min(H - 1, Math.floor((v.y + v.h) / TILE));
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (ty < 4) tile(ctx, 'stone', tx * TILE, ty * TILE, '#b9b3a6');
        else tile(ctx, (tx + ty) % 2 ? 'floor' : 'wood', tx * TILE, ty * TILE, (tx + ty) % 2 ? '#e6c590' : '#d9b27a');
      }
      // back wall
      ctx.fillStyle = '#f0d7ae'; ctx.fillRect(0, 0, PW, 56);
      ctx.fillStyle = '#c98f5a'; ctx.fillRect(0, 52, PW, 5);
      for (let i = 0; i < 4; i++) { const wx = 36 + i * 140; ctx.fillStyle = '#8fd0ee'; ctx.fillRect(wx, 12, 36, 28); ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 3; ctx.strokeRect(wx, 12, 36, 28); }
      prop(ctx, 'shelf', 60, 92, '#a56f3f', 40, 30); prop(ctx, 'barrel', 508, 96, '#8b5a2b', 24, 26); prop(ctx, 'crate', 540, 96, '#b98b4e', 26, 22);
      for (let i = 0; i < 17; i++) prop(ctx, 'counter', 16 + i * 32, 136, '#9c6b3f', 32, 20);
      // entrance rug
      ctx.fillStyle = '#c0504d'; ctx.fillRect(256, 376, 64, 40); ctx.fillStyle = '#e8b0a0'; ctx.fillRect(262, 382, 52, 4);
      emoji(ctx, '🚪', 288, 404, 20);
    },
    drawOver(ctx) {
      ctx.fillStyle = 'rgba(80,50,20,0.9)'; ctx.fillRect(0, 0, PW, 4);
    },
    isSolid(px, py) {
      if (px < 18 || px > PW - 18 || py < 4.3 * TILE || py > PH + 2) return true;
      const n = tablesN();
      for (let i = 0; i < n; i++) { const [tx, ty] = TABLE_POS[i]; if (Math.abs(px - tx) < 26 && py > ty - 14 && py < ty + 6) return true; }
      return false;
    },
    portals: [{ x: 256, y: 400, w: 64, h: 16, to: 'town', label: '小镇' }],
    onLeave() { if (shift.active) endShift(true); },
  };
  game.registerScene(scene);

  // ---------- static entities ----------
  const station = (id, x, label, drawFn, fn) => game.addEntity({
    id, scene: SCENE, x, y: 132, w: 30, h: 10, solid: false, radius: 44, prompt: label,
    interact: fn, draw(ctx, t) { drawFn(ctx, t, this); },
  });
  station('rest_stove', 112, '烹饪', (ctx, t, e) => {
    prop(ctx, 'stove', e.x, e.y, '#555', 34, 26);
    if (cooking || shift.active) { ctx.globalAlpha = 0.5; emoji(ctx, '♨️', e.x + Math.sin(t * 3) * 3, e.y - 34 - (t * 12 % 10), 14); ctx.globalAlpha = 1; }
  }, () => openCook());
  station('rest_prep', 232, '食谱 / 试做', (ctx, t, e) => { prop(ctx, 'counter', e.x, e.y, '#9c6b3f', 34, 22); emoji(ctx, '📖', e.x, e.y - 26, 22); }, () => openBook());
  station('rest_bell', 460, '营业', (ctx, t, e) => {
    prop(ctx, 'counter', e.x, e.y, '#9c6b3f', 34, 22);
    emoji(ctx, shift.active ? '🔔' : '🛎️', e.x, e.y - 26 + (shift.active ? Math.sin(t * 8) * 2 : 0), 22);
  }, () => bellMenu());
  TABLE_POS.forEach(([tx, ty], i) => game.addEntity({
    id: 'rest_table' + i, scene: SCENE, x: tx, y: ty, w: 40, h: 12, solid: false, radius: 0,
    draw(ctx) {
      if (i >= tablesN()) return;
      prop(ctx, 'table', tx, ty + 10, '#b07a45', 46, 24);
      const c = customers.find(c => c.table === i);
      if (c && c.state === 'eat') emoji(ctx, BYKEY[c.dish].icon, tx, ty - 6, 16);
      else if (!c) emoji(ctx, '🍽️', tx, ty - 6, 13);
    },
  }));

  // ---------- cooking ----------
  let cooking = false, abortGame = null;
  function openCook() {
    if (!game.ui?.openPanel) return toast('厨房还没准备好');
    const render = (body, panel) => {
      body.innerHTML = '';
      body.appendChild(el('div', 'cv-muted', '选择食谱开始烹饪。完美可得 2 份！'));
      const list = el('div', 'cv-grid'); body.appendChild(list);
      const known = RECIPES.filter(isKnown);
      for (const r of known) {
        const ok = !!plan(r);
        const card = el('div', 'cv-card rest-card');
        card.innerHTML = `<div class="rest-t">${r.icon} <b>${r.name}</b> <span class="cv-muted">×${game.inv.count(r.id)}</span></div>`;
        const ing = el('div', 'rest-ing');
        ing.innerHTML = r.ing.map(([k, n]) => { const h = haveKind(k); return `<span class="${h >= n ? 'rest-ok' : 'rest-no'}">${KIND[k][1]}${KIND[k][0]} ${Math.min(h, 99)}/${n}</span>`; }).join(' ');
        card.appendChild(ing);
        const b = el('button', 'cv-btn' + (ok ? ' primary' : ''), ok ? '开始烹饪' : '材料不足'); b.disabled = !ok;
        b.onclick = () => { sfx('click'); startCook(body, panel, r, render); };
        card.appendChild(b); list.appendChild(card);
      }
    };
    game.ui.openPanel({ id: 'rest_cook', title: '🍳 灶台', width: 520, render, onClose() { abortGame?.(); } });
  }

  function startCook(body, panel, r, back) {
    const picks = plan(r);
    if (!picks) return back(body, panel);
    body.innerHTML = '';
    cooking = true;
    body.appendChild(el('div', 'rest-t', `${r.icon} 正在制作 <b>${r.name}</b>`));
    runMinigame(body, r, score => {
      cooking = false; abortGame = null;
      // consume at the end (aborting costs nothing)
      const final = plan(r);
      if (!final) { toast('材料不够了', '❌'); return back(body, panel); }
      for (const [id, n] of final) game.inv.remove(id, n);
      const q = score >= 0.8 ? 2 : score >= 0.5 ? 1 : 0;
      const n = q === 2 ? 2 : 1;
      game.inv.add(r.id, n);
      if (q) S.fine[r.id] = (S.fine[r.id] || 0) + (q === 2 ? 2 : 1);
      S.cooked++;
      game.addXp(6 + r.star * 2 + q * 5);
      sfx(q === 2 ? 'success' : 'cook');
      game.emit('cook:done', { id: r.id, quality: q });
      body.innerHTML = '';
      const res = el('div', 'rest-res', `<div style="font-size:54px">${r.icon}</div><h3>${QUALITY[q]}！</h3><div>获得 ${r.name} ×${n}</div><div class="cv-muted">+${6 + r.star * 2 + q * 5} 经验</div>`);
      body.appendChild(res);
      const again = el('button', 'cv-btn primary', '再做一道'); again.onclick = () => back(body, panel);
      const close = el('button', 'cv-btn', '收工'); close.onclick = () => panel.close?.() || game.ui.closePanel('rest_cook');
      const row = el('div', 'cv-row'); row.append(again, close); body.appendChild(row);
    });
  }

  function runMinigame(body, r, done) {
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 220;
    cv.style.cssText = 'width:100%;max-width:360px;display:block;margin:8px auto;border-radius:12px;background:#fff6e0;touch-action:none;cursor:pointer';
    body.appendChild(cv);
    const c = cv.getContext('2d');
    const steps = r.steps.split('');
    const diff = 1 + r.star * 0.12;
    let si = 0, phase = 'ready', t = 0, scores = [], z = 0.5, zw = 0.2, sp = 1.6, meter = 0.2, lastScore = 0, alive = true, last = performance.now(), mx = 0, fx = 0;
    const NAMES = { h: '掌握火候 🔥', s: '搅拌 🥄', f: '翻面 🍳' };
    function begin() {
      const k = steps[si]; phase = 'play'; t = 0;
      if (k === 'h') { zw = 0.2 / diff + 0.04; sp = 1.5 * diff; z = rnd(0.25, 0.75); }
      else if (k === 'f') { zw = 0.12 / diff + 0.03; sp = 2.3 * diff; z = rnd(0.25, 0.75); }
      else { meter = 0.15; }
    }
    function finishStep(s) { scores.push(s); lastScore = s; phase = 'result'; t = 0; sfx(s > 0.6 ? 'pop' : 'fail'); }
    function act() {
      if (!alive) return;
      if (phase === 'ready') return begin();
      if (phase !== 'play') return;
      const k = steps[si];
      if (k === 's') { meter = Math.min(1, meter + 0.09); sfx('click'); return; }
      const d = Math.abs(mx - z);
      finishStep(Math.max(0, 1 - Math.max(0, d - zw / 2) / 0.25));
    }
    const key = e => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); act(); } };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); act(); });
    document.addEventListener('keydown', key, true);
    function stop() { alive = false; cooking = false; document.removeEventListener('keydown', key, true); }
    abortGame = stop;
    function frame(now) {
      if (!alive) return;
      if (!cv.isConnected && now - last > 100 && t > 0.2) { stop(); return; }
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const k = steps[si];
      if (phase === 'play') {
        if (k === 's') {
          meter = Math.max(0, meter - 0.22 * dt);
          if (t > 3.4) { const d = meter < 0.55 ? 0.55 - meter : meter > 0.8 ? meter - 0.8 : 0; finishStep(Math.max(0, 1 - d / 0.4)); }
        } else { mx = 0.5 + 0.5 * Math.sin(t * sp * 2 - Math.PI / 2 * 0); fx = mx; }
      } else if (phase === 'result' && t > 0.8) {
        si++;
        if (si >= steps.length) { stop(); done(scores.reduce((a, b) => a + b, 0) / scores.length); return; }
        phase = 'ready'; begin();
      }
      draw(k);
      requestAnimationFrame(frame);
    }
    function draw(k) {
      c.clearRect(0, 0, 360, 220);
      c.fillStyle = '#fff6e0'; c.fillRect(0, 0, 360, 220);
      c.fillStyle = '#6b4a2b'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`第 ${Math.min(si + 1, steps.length)}/${steps.length} 步：${NAMES[k]}`, 180, 22);
      c.font = '38px sans-serif'; c.fillText(r.icon, 180, 70);
      if (phase === 'ready') { c.font = '15px sans-serif'; c.fillStyle = '#8a6a4a'; c.fillText('点击 / 空格 开始', 180, 170); return; }
      if (k === 's') {
        c.font = '14px sans-serif'; c.fillStyle = '#8a6a4a'; c.fillText('快速点击搅拌，让火力停在绿区！', 180, 110);
        c.fillStyle = '#e8d5b0'; c.fillRect(30, 135, 300, 26);
        c.fillStyle = '#7fcf7a'; c.fillRect(30 + 300 * 0.55, 135, 300 * 0.25, 26);
        c.fillStyle = '#f08a3c'; c.fillRect(30, 135, 300 * meter, 26);
        c.strokeStyle = '#6b4a2b'; c.lineWidth = 2; c.strokeRect(30, 135, 300, 26);
        const rem = Math.max(0, 3.4 - t); c.fillStyle = '#6b4a2b'; c.fillText(rem.toFixed(1) + ' s', 180, 185);
        c.font = '22px sans-serif'; c.fillText('🥄', 180 + Math.sin(t * 14) * 30, 112 - 4);
      } else {
        c.font = '14px sans-serif'; c.fillStyle = '#8a6a4a'; c.fillText(k === 'h' ? '在绿区时点击！' : '翻面要快、准！', 180, 110);
        c.fillStyle = '#e8d5b0'; c.fillRect(30, 135, 300, 26);
        c.fillStyle = '#7fcf7a'; c.fillRect(30 + 300 * (z - zw / 2), 135, 300 * zw, 26);
        const x = 30 + 300 * (phase === 'play' ? fx : mx); c.fillStyle = '#d6452f'; c.fillRect(x - 3, 128, 6, 40);
        c.strokeStyle = '#6b4a2b'; c.lineWidth = 2; c.strokeRect(30, 135, 300, 26);
      }
      if (phase === 'result') {
        c.font = 'bold 22px sans-serif'; c.fillStyle = lastScore > 0.8 ? '#3aa63a' : lastScore > 0.5 ? '#d89a1f' : '#c0504d';
        c.fillText(lastScore > 0.8 ? '漂亮！' : lastScore > 0.5 ? '不错' : '差一点', 180, 196);
      }
    }
    requestAnimationFrame(frame);
  }

  // ---------- recipe book + experiments ----------
  function openBook() {
    if (!game.ui?.openPanel) return;
    const sel = new Set();
    const render = (body) => {
      body.innerHTML = '';
      const st = starOf(), nxt = STAR_REP[st] ;
      body.appendChild(el('div', 'rest-t', `⭐ 餐厅 ${st} 星　口碑 ${S.rep}${st < 5 ? ' / ' + nxt : '（满星）'}　桌位 ${tablesN()}`));
      const bar = el('div', 'cv-bar'); bar.innerHTML = `<i style="width:${st < 5 ? Math.min(100, (S.rep - STAR_REP[st - 1]) / (nxt - STAR_REP[st - 1]) * 100) : 100}%"></i>`; body.appendChild(bar);
      const list = el('div', 'cv-grid'); body.appendChild(list);
      for (const r of RECIPES) {
        const card = el('div', 'cv-card rest-card');
        if (isKnown(r)) {
          card.innerHTML = `<div class="rest-t">${r.icon} <b>${r.name}</b></div><div class="rest-ing">${r.ing.map(([k, n]) => `${KIND[k][1]}${KIND[k][0]}×${n}`).join('　')}</div><div class="cv-muted">卖价 🌰${r.sell} · ${effText(r.eff)}</div>`;
        } else {
          card.innerHTML = `<div class="rest-t">❓ <b>？？？</b></div><div class="cv-muted">需要餐厅 ${r.star} 星${r.lv ? '，或等级达到 ' + r.lv : ''}<br>试试组合材料来发现它</div>`;
        }
        list.appendChild(card);
      }
      body.appendChild(el('h4', '', '🧪 试做新菜'));
      body.appendChild(el('div', 'cv-muted', '选 1～4 种材料类型，需要背包里有相应材料（试做不消耗材料）。'));
      const chips = el('div', 'cv-row rest-chips'); body.appendChild(chips);
      for (const k of KINDS) {
        const b = el('button', 'cv-tab' + (sel.has(k) ? ' active' : ''), `${KIND[k][1]} ${KIND[k][0]}`);
        b.onclick = () => { sel.has(k) ? sel.delete(k) : sel.add(k); render(body); };
        chips.appendChild(b);
      }
      const go = el('button', 'cv-btn primary', '试做'); go.disabled = !sel.size;
      go.onclick = () => { experiment([...sel]); sel.clear(); render(body); };
      body.appendChild(go);
    };
    game.ui.openPanel({ id: 'rest_book', title: '📖 食谱', width: 560, render });
  }
  function experiment(kinds) {
    const key = kinds.slice().sort().join();
    const hit = RECIPES.find(r => r.ing.map(i => i[0]).sort().join() === key);
    if (!hit) { toast('做出了一团奇怪的东西……', '🫠'); sfx('fail'); return; }
    if (isKnown(hit)) { toast(`这是你已经会的「${hit.name}」`, hit.icon); return; }
    if (starOf() < hit.star) { toast(`似乎有门道，但餐厅星级还不够（需 ${hit.star} 星）`, '⭐'); return; }
    if (!plan(hit)) { toast('配方似乎对了，但材料数量不够', '🎒'); return; }
    S.known.push(hit.key); game.addXp(20); sfx('levelup');
    toast(`发现新食谱：${hit.name}！`, hit.icon);
  }

  // ---------- service shift ----------
  const customers = [];
  const shift = { active: false, left: 0, spawnT: 0, served: 0, missed: 0, coins: 0, tips: 0, rep: 0, cid: 0 };

  function bellMenu() {
    if (shift.active) {
      game.ui?.dialog?.({ speaker: '营业铃', portrait: '🔔', text: '营业中。要提前打烊吗？', choices: [{ label: '继续营业', value: 0 }, { label: '提前打烊', value: 1 }] })
        ?.then(v => { if (v === 1) { shift.left = 0; toast('不再接待新客人'); } });
      return;
    }
    game.ui?.dialog?.({
      speaker: '小馆', portrait: '🛎️',
      text: `${starOf()} 星餐厅 · 口碑 ${S.rep} · 累计上菜 ${S.served} 份。要开始一轮营业吗？（约 ${SHIFT_TIME} 秒，先在灶台备好菜！）`,
      choices: [{ label: '开始营业', value: 1 }, { label: '再准备一下', value: 0 }],
    })?.then(v => { if (v === 1) startShift(); });
  }
  function startShift() {
    if (shift.active) return;
    Object.assign(shift, { active: true, left: SHIFT_TIME, spawnT: 2, served: 0, missed: 0, coins: 0, tips: 0, rep: 0 });
    S.shifts++; sfx('chirp'); toast('开始营业！客人会陆续光临', '🛎️');
  }
  function pickOrder() {
    const known = RECIPES.filter(isKnown);
    const stocked = known.filter(r => game.inv.count(r.id) > 0);
    const pool = stocked.length && Math.random() < 0.65 ? stocked : known;
    return pool[Math.floor(Math.random() * pool.length)].key;
  }
  const FUR = ['#f4c542', '#9ad0f5', '#f2a0b8', '#b9e08a', '#f0a05a', '#cbb2f0'];
  const TUFT = ['#e0553b', '#3b82c4', '#7a4fb0', '#2f9e6a', '#d9358c'];
  function spawnCustomer() {
    const n = tablesN(); const free = [];
    for (let i = 0; i < n; i++) if (!customers.some(c => c.table === i)) free.push(i);
    if (!free.length) return;
    const ti = free[Math.floor(Math.random() * free.length)];
    const [tx, ty] = TABLE_POS[ti]; const seat = { x: tx - 36, y: ty + 6 };
    const patience = rnd(48, 62);
    const c = {
      id: 'rest_cust' + (++shift.cid), scene: SCENE, x: DOOR.x, y: DOOR.y - 6, w: 16, h: 10, solid: false, radius: 52, prompt: '上菜',
      table: ti, state: 'enter', path: [{ x: DOOR.x, y: 296 }, { x: seat.x, y: 296 }, seat], dish: pickOrder(), patience, max: patience,
      dir: 'up', t: 0, eatT: 0, happy: true,
      look: { body: FUR[Math.floor(Math.random() * FUR.length)], belly: '#fff3d0', tuft: TUFT[Math.floor(Math.random() * TUFT.length)], cheek: '#f7a5a5', hat: null, outfit: null, accessory: null },
      interact() { serve(c); },
      update(dt) {
        c.t += dt;
        if (c.state === 'enter' || c.state === 'leave') {
          const p = c.path[0];
          if (!p) {
            if (c.state === 'enter') { c.state = 'wait'; c.dir = 'right'; sfx('chirp'); }
            else removeCustomer(c);
            return;
          }
          const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy), s = 80 * dt;
          if (d <= s) { c.x = p.x; c.y = p.y; c.path.shift(); }
          else { c.x += dx / d * s; c.y += dy / d * s; c.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
        } else if (c.state === 'wait') {
          c.patience -= dt;
          if (c.patience <= 0) {
            c.state = 'leave'; c.happy = false; c.path = [{ x: c.x, y: 296 }, { x: DOOR.x, y: 296 }, { x: DOOR.x, y: DOOR.y }];
            shift.missed++; S.missed++; if (S.rep > 0) { S.rep--; shift.rep--; }
            toast('有客人等太久，生气地走了', '😤'); sfx('fail');
          }
        } else if (c.state === 'eat') {
          c.eatT -= dt;
          if (c.eatT <= 0) { c.state = 'leave'; c.path = [{ x: c.x, y: 296 }, { x: DOOR.x, y: 296 }, { x: DOOR.x, y: DOOR.y }]; }
        }
      },
      draw(ctx) {
        game.art?.drawShadow?.(ctx, c.x, c.y, 11);
        const moving = c.state === 'enter' || c.state === 'leave';
        chirp(ctx, c.x, c.y, c.look, { dir: c.dir, frame: Math.floor(c.t * 6) % 4, moving, scale: 1 });
        if (c.state === 'wait') {
          const r = BYKEY[c.dish], f = Math.max(0, c.patience / c.max), have = game.inv.count(r.id) > 0;
          bubble(ctx, c.x, c.y - 44, 44, 34);
          emoji(ctx, r.icon, c.x, c.y - 62, 20);
          ctx.fillStyle = '#ddd'; ctx.fillRect(c.x - 16, c.y - 52, 32, 4);
          ctx.fillStyle = f > 0.5 ? '#5cc15c' : f > 0.25 ? '#e8b030' : '#d6452f'; ctx.fillRect(c.x - 16, c.y - 52, 32 * f, 4);
          if (have) emoji(ctx, '✅', c.x + 20, c.y - 74, 12);
        } else if (c.state === 'eat') emoji(ctx, '😋', c.x, c.y - 52, 18);
        else if (c.state === 'leave' && !c.happy) emoji(ctx, '💢', c.x, c.y - 52, 18);
      },
    };
    customers.push(c); game.addEntity(c);
  }
  function removeCustomer(c) {
    game.removeEntity(c.id);
    const i = customers.indexOf(c); if (i >= 0) customers.splice(i, 1);
  }
  function serve(c) {
    if (c.state !== 'wait') return;
    const r = BYKEY[c.dish];
    if (!game.inv.has(r.id)) { toast(`没有「${r.name}」了，去灶台做吧`, r.icon); return; }
    game.inv.remove(r.id, 1);
    const frac = Math.max(0, c.patience / c.max);
    let price = Math.round(r.sell * 1.25);
    if ((S.fine[r.id] || 0) > 0) { S.fine[r.id]--; price = Math.round(price * 1.3); }
    let tip = Math.round(r.sell * 0.4 * frac);
    if (S.buff?.t === 'tip' && S.buff.until > game.now()) tip = Math.round(tip * 1.5);
    const total = price + tip;
    game.coins.add(total);
    shift.served++; shift.coins += total; shift.tips += tip; S.served++; S.earned += total;
    const g = frac > 0.5 ? 2 : 1; S.rep += g; shift.rep += g;
    game.addXp(3 + r.star);
    c.state = 'eat'; c.eatT = 4;
    sfx('coin'); toast(`+${total} 🌰（小费 ${tip}）`, r.icon);
    game.emit('serve:done', { id: r.id, coins: total });
    afterRep();
  }
  let lastStar = starOf();
  function afterRep() {
    const s = starOf();
    if (s > lastStar) { toast(`餐厅升到 ${s} 星！解锁更多食谱与桌位`, '⭐'); sfx('levelup'); }
    lastStar = s; checkLearn();
  }
  function endShift(silent) {
    if (!shift.active) return;
    shift.active = false;
    for (const c of customers.slice()) removeCustomer(c);
    game.save?.();
    if (silent) { toast(`营业结束：上菜 ${shift.served} 份，收入 ${shift.coins} 🌰`, '🧾'); return; }
    sfx('success');
    game.ui?.openPanel?.({
      id: 'rest_sum', title: '🧾 营业总结', width: 380,
      render(body) {
        body.innerHTML = `<div style="text-align:center"><div style="font-size:48px">${shift.served >= shift.missed ? '🎉' : '😅'}</div>
          <h3>今日营业结束</h3>
          <p>上菜 <b>${shift.served}</b> 份　流失 <b>${shift.missed}</b> 位</p>
          <p>收入 <b>${shift.coins}</b> 🌰（含小费 ${shift.tips}）</p>
          <p>口碑 ${shift.rep >= 0 ? '+' : ''}${shift.rep}　⭐ ${starOf()} 星（${S.rep}${starOf() < 5 ? ' / ' + STAR_REP[starOf()] : ''}）</p></div>`;
      },
    });
  }

  // ---------- system ----------
  game.registerSystem({
    id: 'restaurant',
    init() {
      checkLearn(); lastStar = starOf();
      game.ui?.addHudButton?.({ id: 'rest_book_btn', icon: '📖', label: '食谱', onClick: () => openBook() });
      game.on('level:up', checkLearn);
    },
    update(dt) {
      // buffs
      const b = S.buff;
      if (b) {
        if (game.now() >= b.until) { if (b.t === 'spd') stopSpeed(); S.buff = null; toast('美食的效果消失了', '🍽️'); }
        else if (b.t === 'spd' && speedBase == null && game.player) { speedBase = game.player.speed; game.player.speed = speedBase * 1.3; }
      } else if (speedBase != null) stopSpeed();
      if (!shift.active || game.scene?.id !== SCENE) return;
      if (shift.left > 0) {
        shift.left -= dt; shift.spawnT -= dt;
        if (shift.spawnT <= 0) { spawnCustomer(); shift.spawnT = rnd(6, 11); }
      } else if (!customers.length) endShift(false);
    },
    drawOverlay(ctx, w) {
      if (!shift.active || game.scene?.id !== SCENE) return;
      const m = Math.max(0, Math.ceil(shift.left)), txt = shift.left > 0 ? `营业中 ${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : '即将打烊';
      const line = `${txt}　上菜 ${shift.served}　收入 ${shift.coins}🌰`;
      ctx.save(); ctx.font = 'bold 14px sans-serif'; const tw = ctx.measureText(line).width + 24;
      ctx.fillStyle = 'rgba(70,45,20,0.78)'; ctx.fillRect(w / 2 - tw / 2, 44, tw, 26);
      ctx.fillStyle = '#fff3d0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(line, w / 2, 57);
      ctx.restore();
    },
  });

  // ---------- init ----------
  defineItems();
  game.ui?.addStyle?.(`
    .rest-card{display:flex;flex-direction:column;gap:6px;padding:8px}
    .rest-t{font-size:15px}.rest-ing{font-size:13px;display:flex;flex-wrap:wrap;gap:6px}
    .rest-ok{color:#2f8a3a}.rest-no{color:#c0504d}.rest-chips{flex-wrap:wrap;margin:6px 0}
    .rest-res{text-align:center;padding:12px}`);
}
