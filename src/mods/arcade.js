// 啾啾谷 — arcade: scene `arcade`, 4 minigames, prize counter. Original theme & art.
export default function install(game) {
  const W = 480, H = 360;
  const TW = 16, TH = 12, T = 32;
  const TICKET = 'arcade_ticket';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const st = () => game.mod('arcade', { best: {}, daily: {}, played: 0, tickets: 0 });

  // ---------- helpers ----------
  function em(ctx, e, x, y, s) {
    ctx.font = `${s}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e, x, y);
  }
  function rr(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function txt(ctx, s, x, y, size, color, align = 'center', bold = true) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px sans-serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(s, x, y);
  }
  function addStyle(css) {
    if (game.ui?.addStyle) { game.ui.addStyle(css); return; }
    if (typeof document !== 'undefined') {
      const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s);
    }
  }

  // ---------- items ----------
  const PRIZES = [
    { id: 'arc_confetti', name: '彩纸礼花', icon: '🎉', cat: 'misc', cost: 8, desc: '用掉获得 40 松果。', use(g) { g.coins?.add?.(40); g.ui?.toast?.('礼花炸开了，捡到 40 松果！', { icon: '🎉' }); return true; } },
    { id: 'arc_ribbon', name: '彩带领结', icon: '🎀', cat: 'cloth', slot: 'accessory', cost: 25, desc: '街机厅限定的蝴蝶结。' },
    { id: 'arc_star_hat', name: '星星发饰', icon: '⭐', cat: 'cloth', slot: 'hat', cost: 30, desc: '头顶一颗闪亮小星星。' },
    { id: 'arc_plush', name: '啾啾大玩偶', icon: '🧸', cat: 'furniture', cost: 20, desc: '软软的大玩偶，摆在家里很可爱。' },
    { id: 'arc_discoball', name: '迷幻球灯', icon: '🪩', cat: 'furniture', cost: 35, desc: '会闪的球灯，派对必备。' },
    { id: 'arc_trophy', name: '街机冠军杯', icon: '🏆', cat: 'furniture', cost: 50, desc: '街机厅冠军的象征。' },
    { id: 'arc_cabinet', name: '迷你街机柜', icon: '🕹️', cat: 'furniture', cost: 80, desc: '把街机搬回家。' },
  ];
  game.items.define({ id: TICKET, name: '兑奖券', icon: '🎟️', cat: 'misc', desc: '街机厅的兑奖券，可在兑奖台换礼物。', buy: null, sell: null, shop: null });
  for (const p of PRIZES) {
    game.items.define({ id: p.id, name: p.name, icon: p.icon, cat: p.cat, slot: p.slot, desc: p.desc, buy: null, sell: Math.round(p.cost * 3), shop: null, use: p.use });
  }

  // ---------- minigames ----------
  const LV = ['轻松', '普通', '挑战'];

  // 1. catch fruit
  function mkCatch(lv) {
    const c = [{ gap: 0.85, spd: 130, bad: 0.2 }, { gap: 0.65, spd: 165, bad: 0.28 }, { gap: 0.5, spd: 200, bad: 0.35 }][lv];
    const g = { t: 60, score: 0, lives: 3, bx: W / 2, tx: W / 2, items: [], cd: 0.5, el: 0, k: {}, combo: 0, fx: [], done: false };
    const fruits = ['🍎', '🍐', '🍊', '🍇', '🍓', '🍑'], bads = ['💣', '🪨', '🕷️'];
    g.key = (code, down) => {
      if (code === 'ArrowLeft' || code === 'KeyA') g.k.l = down;
      if (code === 'ArrowRight' || code === 'KeyD') g.k.r = down;
    };
    g.ptr = (x, y, type) => { if (type !== 'up') g.tx = clamp(x, 30, W - 30); };
    g.update = (dt) => {
      g.el += dt; g.t -= dt;
      if (g.t <= 0) { g.t = 0; g.done = true; return; }
      const dir = (g.k.r ? 1 : 0) - (g.k.l ? 1 : 0);
      if (dir) { g.bx = clamp(g.bx + dir * 360 * dt, 30, W - 30); g.tx = g.bx; }
      else g.bx += (g.tx - g.bx) * Math.min(1, 14 * dt);
      g.cd -= dt;
      if (g.cd <= 0) {
        g.cd = c.gap / (1 + g.el / 80);
        const r = Math.random();
        const it = { x: rnd(24, W - 24), y: -20, vy: c.spd * (1 + g.el / 70) * rnd(0.9, 1.2), rot: rnd(-1, 1) };
        if (r < c.bad) { it.kind = 'bad'; it.e = pick(bads); }
        else if (r < c.bad + 0.06) { it.kind = 'gold'; it.e = '🌟'; }
        else { it.kind = 'fruit'; it.e = pick(fruits); }
        g.items.push(it);
      }
      for (let i = g.items.length - 1; i >= 0; i--) {
        const it = g.items[i]; it.y += it.vy * dt;
        if (it.y > H - 72 && it.y < H - 34 && Math.abs(it.x - g.bx) < 46) {
          g.items.splice(i, 1);
          if (it.kind === 'bad') {
            g.lives--; g.combo = 0; g.score = Math.max(0, g.score - 10);
            g.fx.push({ x: it.x, y: it.y, s: '-1❤', c: '#ff5a5a', l: 1 }); g.sfx?.('fail');
            if (g.lives <= 0) g.done = true;
          } else {
            g.combo++;
            const p = (it.kind === 'gold' ? 30 : 10) + Math.floor(g.combo / 5) * 2;
            g.score += p; g.fx.push({ x: it.x, y: it.y, s: '+' + p, c: '#fff36b', l: 1 }); g.sfx?.('pop');
          }
        } else if (it.y > H + 20) { if (it.kind !== 'bad') g.combo = 0; g.items.splice(i, 1); }
      }
      for (let i = g.fx.length - 1; i >= 0; i--) { g.fx[i].l -= dt * 1.4; g.fx[i].y -= 30 * dt; if (g.fx[i].l <= 0) g.fx.splice(i, 1); }
    };
    g.draw = (ctx) => {
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9fdcff'); gr.addColorStop(1, '#e8f8c8');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#7ccf6a'; ctx.fillRect(0, H - 22, W, 22);
      for (const it of g.items) { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(Math.sin(g.el * 3 + it.rot * 5) * 0.3); em(ctx, it.e, 0, 0, it.kind === 'gold' ? 34 : 30); ctx.restore(); }
      em(ctx, '🧺', g.bx, H - 46, 60);
      for (const f of g.fx) { ctx.globalAlpha = clamp(f.l, 0, 1); txt(ctx, f.s, f.x, f.y, 18, f.c); ctx.globalAlpha = 1; }
      hud(ctx, g, '❤'.repeat(g.lives), g.combo > 1 ? g.combo + ' 连' : '');
    };
    return g;
  }

  // 2. memory cards
  function mkMemory(lv) {
    const [cols, rows] = [[4, 3], [4, 4], [6, 4]][lv];
    const icons = ['🌻', '🍄', '🐞', '🍯', '🪁', '🔔', '🎈', '🧁', '🐚', '🍀', '🪶', '🥨'];
    const n = cols * rows / 2;
    const deck = []; for (let i = 0; i < n; i++) deck.push(icons[i], icons[i]);
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const g = { t: [60, 75, 90][lv], score: 0, el: 0, cards: deck.map((e) => ({ e, up: 0, m: false })), sel: [], lock: 0, miss: 0, pairs: 0, cur: 0, done: false };
    const cw = (W - 24) / cols, ch = (H - 64) / rows;
    const rect = (i) => ({ x: 12 + (i % cols) * cw + 4, y: 50 + Math.floor(i / cols) * ch + 4, w: cw - 8, h: ch - 8 });
    const flip = (i) => {
      const c = g.cards[i]; if (g.lock > 0 || c.m || g.sel.includes(i)) return;
      g.sel.push(i); g.sfx?.('click');
      if (g.sel.length === 2) {
        const [a, b] = g.sel;
        if (g.cards[a].e === g.cards[b].e) { g.lock = 0.4; g.res = 'ok'; } else { g.lock = 0.8; g.res = 'no'; g.miss++; }
      }
    };
    g.key = (code, down) => {
      if (!down) return;
      if (code === 'ArrowLeft') g.cur = (g.cur + g.cards.length - 1) % g.cards.length;
      if (code === 'ArrowRight') g.cur = (g.cur + 1) % g.cards.length;
      if (code === 'ArrowUp') g.cur = (g.cur - cols + g.cards.length) % g.cards.length;
      if (code === 'ArrowDown') g.cur = (g.cur + cols) % g.cards.length;
      if (code === 'Space' || code === 'Enter') flip(g.cur);
    };
    g.ptr = (x, y, type) => {
      if (type !== 'down') return;
      for (let i = 0; i < g.cards.length; i++) {
        const r = rect(i);
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) { g.cur = i; flip(i); return; }
      }
    };
    const finish = () => { g.score = Math.max(0, g.pairs * 100 + (g.pairs === n ? Math.floor(g.t) * 5 : 0) - g.miss * 5); g.done = true; };
    g.update = (dt) => {
      g.el += dt; g.t -= dt;
      if (g.t <= 0) { g.t = 0; finish(); return; }
      if (g.lock > 0) {
        g.lock -= dt;
        if (g.lock <= 0) {
          if (g.res === 'ok') { g.sel.forEach((i) => { g.cards[i].m = true; }); g.pairs++; g.sfx?.('success'); } else g.sfx?.('fail');
          g.sel = []; if (g.pairs === n) finish();
        }
      }
      g.score = g.pairs * 100;
    };
    g.draw = (ctx) => {
      ctx.fillStyle = '#ffe9c9'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff6e6'; for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) if ((i + j) % 2) ctx.fillRect(i * 36, j * 36, 36, 36);
      for (let i = 0; i < g.cards.length; i++) {
        const c = g.cards[i], r = rect(i), up = c.m || g.sel.includes(i);
        rr(ctx, r.x, r.y, r.w, r.h, 10, up ? (c.m ? '#d8f5c0' : '#ffffff') : '#ff9a76', '#b45a3c');
        if (up) em(ctx, c.e, r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.62);
        else { ctx.fillStyle = '#ffd1b8'; em(ctx, '✦', r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.4); }
        if (i === g.cur) rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 12, null, '#3b82f6');
      }
      hud(ctx, g, '失误 ' + g.miss, g.pairs + '/' + n + ' 对');
    };
    return g;
  }

  // 3. rhythm: 啾啾 sings on the beat
  function mkRhythm(lv) {
    const bpm = [84, 104, 124][lv], spb = 60 / bpm, fall = 1.6, hitY = H - 62, p = [0.55, 0.7, 0.85][lv];
    const g = { t: 0, score: 0, combo: 0, best: 0, notes: [], k: {}, fx: [], flash: [0, 0, 0], hits: 0, total: 0, beat: -1, done: false, mouth: 0 };
    let last = -1;
    for (let b = 0; b < 40; b++) {
      if (Math.random() < p) { let l; do { l = Math.floor(Math.random() * 3); } while (l === last && Math.random() < 0.6); last = l; g.notes.push({ time: 2 + b * spb, lane: l, hit: false, miss: false }); }
      if (lv > 0 && Math.random() < 0.2 * lv) g.notes.push({ time: 2 + (b + 0.5) * spb, lane: Math.floor(Math.random() * 3), hit: false, miss: false });
    }
    g.notes.sort((a, b) => a.time - b.time); g.total = g.notes.length;
    const endT = g.notes[g.notes.length - 1].time + 1;
    let ac = null;
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ac = new AC(); } catch (e) { ac = null; }
    const vol = () => (game.audio?.getVolume?.()?.sfx ?? 0.6) * 0.22;
    const tone = (f, d, type, v) => {
      if (!ac) return;
      try {
        const o = ac.createOscillator(), gn = ac.createGain(), t0 = ac.currentTime;
        o.type = type; o.frequency.value = f; gn.gain.setValueAtTime(v * vol(), t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        o.connect(gn); gn.connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.02);
      } catch (e) { /* ignore */ }
    };
    const scale = [523, 587, 659, 784, 880];
    g.dispose = () => { try { ac?.close?.(); } catch (e) { /* */ } ac = null; };
    const laneX = (l) => W / 2 + (l - 1) * 110;
    const press = (l) => {
      g.flash[l] = 1; let best = null;
      for (const n of g.notes) if (n.lane === l && !n.hit && !n.miss && Math.abs(n.time - g.t) <= 0.18) { if (!best || Math.abs(n.time - g.t) < Math.abs(best.time - g.t)) best = n; }
      if (!best) { tone(180, 0.08, 'square', 0.4); return; }
      const d = Math.abs(best.time - g.t); best.hit = true; g.hits++; g.combo++; g.best = Math.max(g.best, g.combo);
      const pts = (d <= 0.07 ? 100 : 50) + Math.min(g.combo, 20) * 2; g.score += pts;
      g.fx.push({ x: laneX(l), y: hitY - 20, s: d <= 0.07 ? '完美' : '不错', c: d <= 0.07 ? '#ffe45e' : '#9be3ff', l: 1 });
      g.mouth = 0.25; tone(scale[(l * 2 + g.combo) % 5] * (d <= 0.07 ? 1 : 1), 0.28, 'triangle', 1.2);
    };
    const KM = { KeyA: 0, KeyS: 1, KeyD: 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2, Digit1: 0, Digit2: 1, Digit3: 2, KeyJ: 0, KeyK: 1, KeyL: 2 };
    g.key = (code, down) => { if (down && code in KM) press(KM[code]); };
    g.ptr = (x, y, type) => { if (type === 'down' && y > 90) press(clamp(Math.floor((x - (W / 2 - 165)) / 110), 0, 2)); };
    g.update = (dt) => {
      g.t += dt; g.mouth = Math.max(0, g.mouth - dt);
      const b = Math.floor(g.t / spb);
      if (g.t > 0 && b !== g.beat) { g.beat = b; tone(b % 2 ? 90 : 120, 0.12, 'sine', 1.4); tone(3000, 0.03, 'square', 0.25); }
      for (const n of g.notes) if (!n.hit && !n.miss && g.t - n.time > 0.18) { n.miss = true; g.combo = 0; g.fx.push({ x: laneX(n.lane), y: hitY - 20, s: '错过', c: '#ff8080', l: 1 }); }
      for (let l = 0; l < 3; l++) g.flash[l] = Math.max(0, g.flash[l] - dt * 4);
      for (let i = g.fx.length - 1; i >= 0; i--) { g.fx[i].l -= dt * 1.5; g.fx[i].y -= 28 * dt; if (g.fx[i].l <= 0) g.fx.splice(i, 1); }
      if (g.t > endT) g.done = true;
    };
    g.draw = (ctx) => {
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b1d5e'); gr.addColorStop(1, '#6a3d9a');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      const pulse = 1 - ((g.t / spb) % 1);
      for (let l = 0; l < 3; l++) {
        const x = laneX(l);
        ctx.fillStyle = `rgba(255,255,255,${0.07 + g.flash[l] * 0.25})`; ctx.fillRect(x - 50, 90, 100, H - 90);
        rr(ctx, x - 40, hitY - 12, 80, 24, 12, null, ['#ff7a9c', '#ffd95e', '#6fe3b4'][l]);
      }
      const sp = (hitY - 30) / fall;
      for (const n of g.notes) {
        if (n.hit || n.miss) continue;
        const y = hitY - (n.time - g.t) * sp; if (y < 70 || y > H + 20) continue;
        ctx.beginPath(); ctx.arc(laneX(n.lane), y, 15, 0, 6.3); ctx.fillStyle = ['#ff7a9c', '#ffd95e', '#6fe3b4'][n.lane]; ctx.fill();
        txt(ctx, '♪', laneX(n.lane), y, 18, '#3b2a6b');
      }
      // singer
      const by = 62 - pulse * 4;
      if (game.art?.drawChirp) game.art.drawChirp(ctx, W / 2, by, game.state?.player?.look || {}, { dir: 'down', frame: Math.floor(g.t * 4), scale: 1.2 });
      else { ctx.beginPath(); ctx.arc(W / 2, by - 18, 20, 0, 6.3); ctx.fillStyle = '#ffd36b'; ctx.fill(); }
      if (g.mouth > 0) { em(ctx, '♪', W / 2 + 34, by - 36, 22); em(ctx, '♫', W / 2 - 34, by - 28, 18); }
      for (const f of g.fx) { ctx.globalAlpha = clamp(f.l, 0, 1); txt(ctx, f.s, f.x, f.y, 16, f.c); ctx.globalAlpha = 1; }
      txt(ctx, 'A S D / ← ↓ → / 点击轨道', W / 2, H - 10, 11, 'rgba(255,255,255,.6)', 'center', false);
      hud(ctx, g, g.combo > 1 ? g.combo + ' 连击' : '', g.hits + '/' + g.total, true);
    };
    return g;
  }

  // 4. whack garden pests
  function mkWhack(lv) {
    const base = [1.15, 0.85, 0.65][lv], maxUp = [2, 3, 4][lv];
    const g = { t: 30, score: 0, el: 0, cd: 0.5, combo: 0, fx: [], slots: [], done: false, hammer: null };
    const pos = (i) => ({ x: W / 2 + ((i % 3) - 1) * 135, y: 135 + Math.floor(i / 3) * 85 });
    for (let i = 0; i < 9; i++) g.slots.push({ kind: null, age: 0, dur: 0, hit: 0 });
    const pests = ['🐛', '🦗', '🐀', '🐌'];
    const whack = (i) => {
      const s = g.slots[i]; g.hammer = { i, l: 0.2 };
      if (!s.kind || s.hit) return;
      s.hit = 0.3; const p = pos(i);
      if (s.kind === 'friend') { g.score = Math.max(0, g.score - 15); g.combo = 0; g.fx.push({ x: p.x, y: p.y - 40, s: '-15', c: '#ff6b6b', l: 1 }); g.sfx?.('fail'); }
      else { g.combo++; const v = (s.kind === 'gold' ? 30 : 10) + Math.min(g.combo, 10); g.score += v; g.fx.push({ x: p.x, y: p.y - 40, s: '+' + v, c: '#fff36b', l: 1 }); g.sfx?.('pop'); }
    };
    const KM = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad7: 6, Numpad8: 7, Numpad9: 8 };
    g.key = (code, down) => { if (down && code in KM) whack(KM[code]); };
    g.ptr = (x, y, type) => {
      if (type !== 'down') return;
      let bi = -1, bd = 1e9;
      for (let i = 0; i < 9; i++) { const p = pos(i), d = Math.hypot(x - p.x, (y - p.y + 20) * 1.3); if (d < bd) { bd = d; bi = i; } }
      if (bd < 60) whack(bi);
    };
    g.update = (dt) => {
      g.el += dt; g.t -= dt; if (g.t <= 0) { g.t = 0; g.done = true; return; }
      g.cd -= dt;
      const up = g.slots.filter((s) => s.kind).length;
      if (g.cd <= 0 && up < maxUp) {
        const free = g.slots.map((s, i) => (s.kind ? -1 : i)).filter((i) => i >= 0);
        const s = g.slots[pick(free)]; const r = Math.random();
        s.kind = r < 0.18 ? 'friend' : r < 0.26 ? 'gold' : 'pest';
        s.e = s.kind === 'friend' ? '🐥' : s.kind === 'gold' ? '🪲' : pick(pests);
        s.age = 0; s.hit = 0; s.dur = Math.max(0.4, base - g.el * 0.006);
        g.cd = Math.max(0.25, (base * 0.55) - g.el * 0.004);
      }
      for (const s of g.slots) {
        if (!s.kind) continue;
        s.age += dt;
        if (s.hit > 0) { s.hit -= dt; if (s.hit <= 0) s.kind = null; }
        else if (s.age > s.dur + 0.3) { if (s.kind !== 'friend') g.combo = 0; s.kind = null; }
      }
      if (g.hammer) { g.hammer.l -= dt; if (g.hammer.l <= 0) g.hammer = null; }
      for (let i = g.fx.length - 1; i >= 0; i--) { g.fx[i].l -= dt * 1.5; g.fx[i].y -= 30 * dt; if (g.fx[i].l <= 0) g.fx.splice(i, 1); }
    };
    g.draw = (ctx) => {
      const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#bfe9ff'); gr.addColorStop(0.3, '#cdf0a8'); gr.addColorStop(1, '#8fcf6a');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) {
        const p = pos(i), s = g.slots[i];
        ctx.fillStyle = '#5b3b22'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 46, 15, 0, 0, 6.3); ctx.fill();
        if (s.kind) {
          let h = 1;
          if (s.hit > 0) h = s.hit / 0.3 * 0.6; else { h = Math.min(1, s.age / 0.15); if (s.age > s.dur) h = Math.max(0, 1 - (s.age - s.dur) / 0.3); }
          ctx.save(); ctx.beginPath(); ctx.rect(p.x - 60, p.y - 80, 120, 80); ctx.clip();
          em(ctx, s.hit > 0 ? '💫' : s.e, p.x, p.y + 22 - h * 52, 44); ctx.restore();
        }
        ctx.fillStyle = '#7a5230'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, 48, 11, 0, 0, Math.PI); ctx.fill();
        txt(ctx, String(i + 1), p.x, p.y + 26, 11, 'rgba(0,0,0,.35)', 'center', false);
      }
      if (g.hammer) { const p = pos(g.hammer.i); em(ctx, '🔨', p.x + 22, p.y - 50, 40); }
      for (const f of g.fx) { ctx.globalAlpha = clamp(f.l, 0, 1); txt(ctx, f.s, f.x, f.y, 18, f.c); ctx.globalAlpha = 1; }
      hud(ctx, g, '别打小鸟🐥', g.combo > 1 ? g.combo + ' 连' : '');
    };
    return g;
  }

  function hud(ctx, g, left, right, dark) {
    ctx.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.7)'; ctx.fillRect(0, 0, W, 34);
    const c = dark ? '#fff' : '#3b2a1a';
    txt(ctx, '分数 ' + Math.floor(g.score), 10, 17, 16, c, 'left');
    if (g.t !== undefined && !dark) txt(ctx, '⏱ ' + Math.ceil(g.t), W / 2, 17, 16, c);
    if (left) txt(ctx, left, W / 2 + (dark ? 0 : 90), 17, 14, c);
    if (right) txt(ctx, right, W - 10, 17, 14, c, 'right');
  }

  const GAMES = {
    catch: { id: 'arcade_catch', name: '接果大作战', icon: '🧺', color: '#ffb36b', div: 25, make: mkCatch, help: ['← → / A D 或拖动篮子接水果', '💣🪨🕷️ 会扣一颗心', '🌟 加 30 分，速度越来越快'] },
    memory: { id: 'arcade_memory', name: '翻翻卡牌', icon: '🃏', color: '#ff9a76', div: 60, make: mkMemory, help: ['点击或 方向键+空格 翻牌', '找出相同图案的一对', '越快完成，加分越多'] },
    rhythm: { id: 'arcade_rhythm', name: '啾啾合唱团', icon: '🎵', color: '#9d6bff', div: 400, make: mkRhythm, help: ['音符落到圆环时按键', 'A S D / ← ↓ → / 点击轨道', '连击越高，分数越多'] },
    whack: { id: 'arcade_whack', name: '打地虫', icon: '🔨', color: '#7ccf6a', div: 20, make: mkWhack, help: ['点击钻出来的害虫，或按数字 1-9', '🪲 金甲虫 30 分', '不要打到小鸟 🐥'] },
  };

  // ---------- session / panel ----------
  let cur = null;
  const restoreMusic = () => game.audio?.playMusic?.(game.scene?.music || 'town');

  function openGame(key) {
    const def = GAMES[key];
    if (!game.ui?.openPanel) { game.ui?.toast?.('界面未就绪'); return; }
    cur?.close();
    const s = { key, def, level: 0, phase: 'menu', g: null, raf: 0, last: 0, res: null, closed: false, t: 0 };
    cur = s;
    s.cleanup = () => {
      if (s.closed) return; s.closed = true;
      cancelAnimationFrame(s.raf);
      window.removeEventListener('keydown', s.kd); window.removeEventListener('keyup', s.ku);
      s.g?.dispose?.();
      if (s.phase === 'play') restoreMusic();
      if (cur === s) cur = null;
    };
    const panel = game.ui.openPanel({
      id: 'arcade_game', title: def.icon + ' ' + def.name, width: 520,
      render(body) {
        body.innerHTML = '';
        const wrap = document.createElement('div'); wrap.className = 'arc-wrap';
        const tabs = document.createElement('div'); tabs.className = 'cv-tabs';
        const tabEls = LV.map((n, i) => { const b = document.createElement('button'); b.className = 'cv-tab' + (i === 0 ? ' active' : ''); b.textContent = n; b.onclick = () => { if (s.phase === 'play') return; s.level = i; tabEls.forEach((t, j) => t.classList.toggle('active', j === i)); b.blur(); }; tabs.appendChild(b); return b; });
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.className = 'arc-cv';
        const btn = document.createElement('button'); btn.className = 'cv-btn primary arc-start'; btn.textContent = '开始游戏';
        const info = document.createElement('div'); info.className = 'cv-muted arc-info';
        wrap.append(tabs, cv, btn, info); body.appendChild(wrap);
        const ctx = cv.getContext('2d');
        const api = { sfx: (n) => game.audio?.sfx?.(n) };
        const updInfo = () => { const m = st(); info.textContent = `🎟️ ${game.inv.count(TICKET)}　最佳(${LV[s.level]})：${m.best[def.id + '_' + s.level] || 0}`; };
        updInfo();
        const start = () => {
          s.g = def.make(s.level); s.g.sfx = api.sfx; s.phase = 'play'; s.res = null;
          btn.textContent = '游戏中…'; btn.disabled = true; btn.blur();
          game.audio?.playMusic?.('minigame');
        };
        btn.onclick = start;
        const end = () => {
          const g = s.g, m = st(), score = Math.floor(g.score), bk = def.id + '_' + s.level;
          const isBest = score > (m.best[bk] || 0); if (isBest) m.best[bk] = score;
          let tk = score > 0 ? Math.max(1, Math.round(Math.floor(score / def.div) * [1, 1.5, 2][s.level])) : 0;
          const day = game.state?.time?.day ?? 0; let bonus = 0;
          if (m.daily[def.id] !== day) { m.daily[def.id] = day; bonus = 5; }
          tk += bonus; m.played++; m.tickets += tk;
          if (tk > 0) game.inv.add(TICKET, tk);
          game.addXp?.(3 + s.level * 2);
          g.dispose?.(); g.dispose = null;
          s.res = { score, tk, bonus, isBest };
          s.phase = 'over'; restoreMusic(); game.audio?.sfx?.(score > 0 ? 'success' : 'fail');
          btn.textContent = '再来一局'; btn.disabled = false; updInfo();
          game.emit('minigame:finish', { id: def.id, score });
          game.save?.();
        };
        const pt = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
        const ptr = (type) => (e) => { if (s.phase !== 'play') return; const [x, y] = pt(e); s.g.ptr?.(x, y, type); if (type !== 'move') e.preventDefault(); };
        cv.addEventListener('pointerdown', ptr('down')); cv.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'mouse') ptr('move')(e); });
        cv.addEventListener('pointerup', ptr('up'));
        const GK = /^(Arrow|Space|Key[ASDJKL]|Digit|Numpad|Enter)/;
        s.kd = (e) => { if (s.phase !== 'play' || e.repeat && !/^Arrow/.test(e.code) || !GK.test(e.code)) { if (s.phase === 'play' && GK.test(e.code)) e.preventDefault(); return; } e.preventDefault(); s.g.key?.(e.code, true); };
        s.ku = (e) => { if (s.phase === 'play') s.g.key?.(e.code, false); };
        window.addEventListener('keydown', s.kd); window.addEventListener('keyup', s.ku);
        const menu = () => {
          const gr = ctx.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, def.color); gr.addColorStop(1, '#fff6e0');
          ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
          em(ctx, def.icon, W / 2, 80 + Math.sin(s.t * 3) * 6, 70);
          txt(ctx, def.name, W / 2, 140, 28, '#3b2a1a');
          def.help.forEach((l, i) => txt(ctx, l, W / 2, 185 + i * 26, 15, '#4a3a2a', 'center', false));
          txt(ctx, `难度：${LV[s.level]}　　每天首局 +5🎟️`, W / 2, 300, 14, '#6a4a2a');
          if (s.phase === 'over' && s.res) {
            ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(40, 60, W - 80, 240);
            txt(ctx, '游戏结束', W / 2, 95, 26, '#fff');
            txt(ctx, '得分 ' + s.res.score + (s.res.isBest ? '  🎉新纪录' : ''), W / 2, 145, 22, '#ffe45e');
            txt(ctx, `获得 🎟️ ×${s.res.tk}` + (s.res.bonus ? `（含每日奖励 ${s.res.bonus}）` : ''), W / 2, 190, 17, '#fff');
            txt(ctx, '到兑奖台换礼物吧', W / 2, 230, 14, '#ddd', 'center', false);
          }
        };
        const loop = (ts) => {
          if (s.closed) return;
          if (!body.isConnected) { s.cleanup(); return; }
          s.raf = requestAnimationFrame(loop);
          const dt = Math.min(0.05, (ts - (s.last || ts)) / 1000); s.last = ts; s.t += dt;
          if (s.phase === 'play') {
            s.g.update(dt); s.g.draw(ctx);
            if (s.g.done) end();
          } else menu();
        };
        s.raf = requestAnimationFrame(loop);
      },
      onClose() { s.cleanup(); },
    });
    s.close = () => { s.cleanup(); try { panel?.close?.(); } catch (e) { /* */ } };
  }

  function openPrizes() {
    if (!game.ui?.openPanel) return;
    game.ui.openPanel({
      id: 'arcade_prizes', title: '🎁 兑奖台', width: 480,
      render(body) {
        const draw = () => {
          body.innerHTML = '';
          const top = document.createElement('div'); top.className = 'cv-row arc-top';
          top.innerHTML = `<b>我的兑奖券：🎟️ ${game.inv.count(TICKET)}</b>`; body.appendChild(top);
          const grid = document.createElement('div'); grid.className = 'cv-grid'; body.appendChild(grid);
          for (const p of PRIZES) {
            const card = document.createElement('div'); card.className = 'cv-card arc-prize';
            card.innerHTML = `<div style="font-size:32px">${p.icon}</div><b>${p.name}</b><div class="cv-muted">${p.desc}</div><div>拥有 ${game.inv.count(p.id)}</div>`;
            const b = document.createElement('button'); b.className = 'cv-btn primary'; b.textContent = `兑换 🎟️${p.cost}`;
            b.onclick = () => {
              if (!game.inv.remove(TICKET, p.cost)) { game.ui.toast('兑奖券不够哦', { icon: '🎟️' }); game.audio?.sfx?.('fail'); return; }
              game.inv.add(p.id, 1); game.audio?.sfx?.('coin'); game.ui.toast(`兑换了 ${p.name}`, { icon: p.icon }); game.save?.(); draw();
            };
            card.appendChild(b); grid.appendChild(card);
          }
        };
        draw();
      },
    });
  }

  // ---------- scene ----------
  const MACH = [
    { key: 'catch', x: 96, color: '#ff8a4c' }, { key: 'memory', x: 192, color: '#ec5f8e' },
    { key: 'rhythm', x: 288, color: '#7e63e0' }, { key: 'whack', x: 384, color: '#43b36b' },
  ];
  const solidRect = (px, py) => px < 12 || px > TW * T - 12 || py < 100 || py > TH * T - 6;

  game.registerScene({
    id: 'arcade', name: '街机厅', w: TW, h: TH,
    spawn: { x: 256, y: 318 }, arrivals: { town: { x: 256, y: 318 } },
    spots: { npc1: { x: 150, y: 240 }, npc2: { x: 370, y: 232 }, npc3: { x: 90, y: 310 }, npc4: { x: 250, y: 215 } },
    music: 'shop',
    portals: [{ x: 224, y: 352, w: 64, h: 32, to: 'town', label: '小镇' }],
    drawGround(ctx) {
      const t = game.time || 0;
      for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
        ctx.fillStyle = (x + y) % 2 ? '#4a3a7a' : '#3c2f68'; ctx.fillRect(x * T, y * T, T, T);
      }
      // carpet strip
      ctx.fillStyle = '#7a3b8f'; ctx.fillRect(7 * T, 5 * T, 2 * T, 7 * T);
      ctx.fillStyle = '#a45bb8'; ctx.fillRect(7 * T + 4, 5 * T, 2, 7 * T); ctx.fillRect(9 * T - 6, 5 * T, 2, 7 * T);
      // wall
      const wg = ctx.createLinearGradient(0, 0, 0, 100); wg.addColorStop(0, '#2a1f55'); wg.addColorStop(1, '#4b3a8c');
      ctx.fillStyle = wg; ctx.fillRect(0, 0, TW * T, 100);
      const cols = ['#ff6b9d', '#ffd95e', '#6fe3b4', '#6fb7ff'];
      for (let i = 0; i < 32; i++) { ctx.fillStyle = cols[(i + Math.floor(t * 2)) % 4]; ctx.beginPath(); ctx.arc(8 + i * 16, 8, 3, 0, 6.3); ctx.fill(); }
      txt(ctx, '✦ 啾啾街机厅 ✦', 256, 28, 20, `hsl(${(t * 60) % 360},90%,70%)`);
      ctx.fillStyle = '#ffd95e'; ctx.fillRect(0, 96, TW * T, 4);
      for (let i = 0; i < 4; i++) { em(ctx, ['⭐', '🎈', '🎵', '🌟'][i], 30 + i * 150, 62, 18); }
      // door mat
      ctx.fillStyle = '#d9a441'; rr(ctx, 224, 346, 64, 18, 4, '#d9a441'); txt(ctx, '出口', 256, 355, 11, '#5b3a10');
    },
    isSolid: solidRect,
    onEnter() { restoreMusic(); },
    onLeave() { cur?.close(); },
  });

  game.registerSystem({
    id: 'arcade',
    init() {
      for (const m of MACH) {
        const def = GAMES[m.key];
        game.addEntity({
          id: 'arcade_m_' + m.key, scene: 'arcade', x: m.x, y: 152, w: 56, h: 14, solid: true, radius: 52, prompt: '玩 ' + def.name,
          interact() { openGame(m.key); },
          draw(ctx, t) {
            const x = this.x, y = this.y, f = Math.floor((t || 0) * 3);
            game.art?.drawShadow?.(ctx, x, y, 34);
            rr(ctx, x - 30, y - 90, 60, 90, 8, m.color, '#2a1f40');
            rr(ctx, x - 24, y - 84, 48, 14, 5, '#fff7d6'); txt(ctx, def.name.slice(0, 4), x, y - 77, 10, '#3b2a1a');
            rr(ctx, x - 22, y - 66, 44, 34, 5, '#14102a', '#e8e0ff'); em(ctx, def.icon, x, y - 49, 22);
            rr(ctx, x - 26, y - 28, 52, 20, 5, '#2a1f40');
            ctx.fillStyle = '#ddd'; ctx.fillRect(x - 15, y - 24, 3, 8); ctx.beginPath(); ctx.arc(x - 13, y - 25, 4, 0, 6.3); ctx.fillStyle = '#ff4a4a'; ctx.fill();
            for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 2 + i * 9, y - 18, 3.2, 0, 6.3); ctx.fillStyle = ['#ffd95e', '#6fe3b4', '#6fb7ff'][(i + f) % 3]; ctx.fill(); }
          },
        });
      }
      game.addEntity({
        id: 'arcade_counter', scene: 'arcade', x: 432, y: 318, w: 80, h: 14, solid: true, radius: 60, prompt: '兑奖台',
        interact() { openPrizes(); },
        draw(ctx, t) {
          const x = this.x, y = this.y;
          game.art?.drawShadow?.(ctx, x, y, 44);
          rr(ctx, x - 40, y - 74, 80, 30, 4, '#5a3a22');
          ['🧸', '🏆', '🪩', '🕹️'].forEach((e, i) => em(ctx, e, x - 30 + i * 20, y - 60, 16));
          rr(ctx, x - 42, y - 44, 84, 44, 6, '#e8a54b', '#7a4a1a');
          rr(ctx, x - 42, y - 48, 84, 8, 4, '#f6c36a');
          txt(ctx, '兑奖台', x, y - 20, 14, '#5b3a10'); em(ctx, '🎟️', x + 28, y - 52, 16);
          const bob = Math.sin((t || 0) * 3) * 2; em(ctx, '🎁', x - 28, y - 56 + bob, 12);
        },
      });
      game.art?.registerWearable?.('arc_star_hat', (ctx, a) => { em(ctx, '⭐', a.x, a.y - 2 * (a.scale || 1), a.headR * 1.3); });
      game.art?.registerWearable?.('arc_ribbon', (ctx, a) => { em(ctx, '🎀', a.x, a.y + a.headR * 2.1, a.headR * 1.1); });
      addStyle(`.arc-wrap{display:flex;flex-direction:column;gap:8px;align-items:center}
.arc-cv{width:100%;max-width:480px;border-radius:10px;touch-action:none;background:#222;image-rendering:auto}
.arc-start{min-width:140px}.arc-info{font-size:13px}.arc-prize{text-align:center;display:flex;flex-direction:column;gap:4px;align-items:center}
.arc-top{margin-bottom:8px}`);
    },
  });
}
