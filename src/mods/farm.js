// 啾啾谷 — farm module: scene `farm`, crops, plots, animals. Original content.
const T = 32;
const SW = 36, SH = 28;
const COLS = 6, ROWS = 4, MAXP = COLS * ROWS, CELL = 44, OX = 472, OY = 112;
const PEN = { x0: 724, x1: 1034, y0: 512, y1: 750 };

const CROPS = [
  { k: 'carrot', name: '胡萝卜', icon: '🥕', shape: 'root', grow: 180, buy: 10, sell: 20, xp: 3, leaf: '#4fae4a', fruit: '#f08a24' },
  { k: 'cabbage', name: '卷心菜', icon: '🥬', shape: 'leafy', grow: 240, buy: 14, sell: 30, xp: 4, leaf: '#58b85a', fruit: '#a6e07a' },
  { k: 'potato', name: '土豆', icon: '🥔', shape: 'root', grow: 300, buy: 18, sell: 36, xp: 5, leaf: '#3f9a4a', fruit: '#c9a46a' },
  { k: 'pea', name: '豌豆', icon: '🫛', shape: 'bush', grow: 330, buy: 20, sell: 18, xp: 4, leaf: '#4ab04f', fruit: '#7ad65e', regrow: true },
  { k: 'strawberry', name: '草莓', icon: '🍓', shape: 'bush', grow: 360, buy: 26, sell: 24, xp: 5, leaf: '#3fa04a', fruit: '#e8344f', regrow: true },
  { k: 'tomato', name: '番茄', icon: '🍅', shape: 'bush', grow: 420, buy: 28, sell: 34, xp: 6, leaf: '#3a9a46', fruit: '#e8452c', regrow: true },
  { k: 'eggplant', name: '茄子', icon: '🍆', shape: 'bush', grow: 480, buy: 32, sell: 64, xp: 7, leaf: '#4a9a50', fruit: '#7a3fa0' },
  { k: 'chili', name: '小辣椒', icon: '🌶️', shape: 'bush', grow: 540, buy: 34, sell: 40, xp: 7, leaf: '#3f9448', fruit: '#d82a1c', regrow: true },
  { k: 'corn', name: '玉米', icon: '🌽', shape: 'stalk', top: 'cob', grow: 600, buy: 40, sell: 84, xp: 9, leaf: '#4fae4a', fruit: '#f2d13a' },
  { k: 'sunflower', name: '向日葵', icon: '🌻', shape: 'stalk', top: 'flower', grow: 720, buy: 46, sell: 100, xp: 10, leaf: '#4aa648', fruit: '#f7c92b' },
  { k: 'blueberry', name: '蓝莓', icon: '🫐', shape: 'bush', grow: 780, buy: 50, sell: 60, xp: 9, leaf: '#3d8f55', fruit: '#4b5fc7', regrow: true },
  { k: 'pumpkin', name: '南瓜', icon: '🎃', shape: 'vine', grow: 900, buy: 60, sell: 140, xp: 12, leaf: '#4a9a3c', fruit: '#f08a1c' },
  { k: 'melon', name: '西瓜', icon: '🍉', shape: 'vine', grow: 1100, buy: 72, sell: 170, xp: 14, leaf: '#3f8f45', fruit: '#3f9a4a' },
];
const CROP = Object.fromEntries(CROPS.map(c => [c.k, c]));

const ANIMALS = {
  chick: { name: '咕噜鸡', icon: '🐤', price: 150, period: 180, prod: 'prod_egg', pname: '鸡蛋', picon: '🥚', cap: 6 },
  sheep: { name: '云朵羊', icon: '🐑', price: 480, period: 420, prod: 'prod_wool', pname: '云朵毛', picon: '🧶', cap: 4 },
};

// fences / solid rects (px)
const FENCES = [
  [456, 92, 296, 8], [452, 92, 8, 216], [748, 92, 8, 216], [456, 300, 124, 8], [628, 300, 124, 8],
  [704, 476, 352, 8], [1052, 476, 8, 296], [704, 764, 352, 8], [700, 476, 8, 100], [700, 640, 8, 132],
];
const TREES = [[48, 120], [60, 330], [36, 560], [420, 300], [450, 480], [40, 800], [330, 840], [1100, 120], [1110, 360], [1110, 820], [660, 330], [800, 120]];
const POND = { x: 256, y: 608, rx: 135, ry: 92 };
const HOUSE = { x: 96, y: 32, w: 256, h: 192 };

const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const fmt = min => min >= 60 ? (Math.round(min / 6) / 10) + ' 小时' : Math.round(min) + ' 分钟';
const plotXY = i => ({ x: OX + (i % COLS) * CELL + CELL / 2, y: OY + Math.floor(i / COLS) * CELL + CELL / 2 });
const inRect = (px, py, r) => px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3];

export default function install(game) {
  const M = () => game.mod('farm', { owned: 12, plots: [], animals: [], nextId: 1, lastT: 0, seed: null, starter: false });
  const sfx = n => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const raining = () => game.clock?.weather?.() === 'rain';
  const blank = () => ({ till: false, crop: null, prog: 0, water: false, fert: false, dry: 0 });
  const fxs = [];
  const fx = (text, x, y) => fxs.push({ text, x, y, t: 0 });
  const ents = new Map();       // animal entities
  const plotEnts = [];

  // ---------- items ----------
  for (const c of CROPS) {
    game.items.define({ id: 'seed_' + c.k, name: c.name + '种子', icon: '🌱', cat: 'seed', buy: c.buy, sell: Math.floor(c.buy / 2), shop: 'seed',
      desc: `种下后约 ${fmt(c.grow)} 成熟${c.regrow ? '，可反复结果' : ''}。` });
    game.items.define({ id: 'crop_' + c.k, name: c.name, icon: c.icon, cat: 'crop', buy: null, sell: c.sell, shop: null, desc: '新鲜采收的作物。' });
  }
  game.items.define({ id: 'fertilizer', name: '肥料', icon: '💩', cat: 'misc', buy: 25, sell: 8, shop: 'seed', desc: '施在生长中的作物上：生长更快，双倍收获概率提高。' });
  game.items.define({ id: 'feed', name: '饲料', icon: '🌾', cat: 'misc', buy: 6, sell: 2, shop: 'seed', desc: '喂给农场里的动物。' });
  game.items.define({ id: 'tool_can', name: '洒水壶', icon: '🚿', cat: 'tool', buy: null, sell: null, shop: null,
    desc: '在农场里使用：一键给所有作物浇水。',
    use() { if (game.scene?.id !== 'farm') { toast('要在农场里才能用哦', '🚿'); return false; } waterAll(); return false; } });
  for (const a of Object.values(ANIMALS))
    game.items.define({ id: a.prod, name: a.pname, icon: a.picon, cat: 'misc', buy: null, sell: a.prod === 'prod_egg' ? 18 : 48, shop: null, desc: a.name + '的产出。' });

  // ---------- growth ----------
  const stageOf = (p) => { const d = CROP[p.crop]; const f = p.prog / d.grow; return f >= 1 ? 3 : f >= 0.5 ? 2 : f >= 0.2 ? 1 : 0; };
  const isRipe = p => p.crop && p.prog >= CROP[p.crop].grow;
  const isWilted = p => p.crop && p.dry >= 4 && !isRipe(p);

  function advance(m, now) {
    if (m.lastT <= 0) m.lastT = now;
    if (now - m.lastT > 1440 * 40) m.lastT = now - 1440 * 40;
    while (m.lastT < now) {
      const dayEnd = (Math.floor(m.lastT / 1440) + 1) * 1440;
      const t = Math.min(now, dayEnd), dt = t - m.lastT;
      for (const p of m.plots) {
        if (!p.crop || p.prog >= CROP[p.crop].grow || p.dry >= 4) continue;
        p.prog = Math.min(CROP[p.crop].grow, p.prog + dt * (p.water ? 1.5 : 0.6) * (p.fert ? 1.3 : 1));
      }
      m.lastT = t;
      if (t === dayEnd) {
        for (const p of m.plots) {
          if (!p.crop) { p.water = false; continue; }
          if (!p.water && !isRipe(p)) p.dry++; else if (p.water) p.dry = 0;
          p.water = false;
        }
      }
    }
    if (raining()) for (const p of m.plots) if (p.crop && !p.water) { p.water = true; p.dry = 0; }
  }

  // ---------- plot actions ----------
  function ensurePlots(m) { while (m.plots.length < MAXP) m.plots.push(blank()); }

  function plant(i, k) {
    const m = M(), p = m.plots[i];
    if (!game.inv.remove('seed_' + k)) return;
    Object.assign(p, { till: true, crop: k, prog: 0, water: raining(), fert: false, dry: 0 });
    m.seed = k; sfx('plant'); game.addXp(1);
    const q = plotXY(i); fx('🌱', q.x, q.y - 10);
    game.emit('crop:plant', { id: 'crop_' + k });
  }
  function water(i, silent) {
    const p = M().plots[i];
    if (!p.crop || p.water || isRipe(p)) return false;
    const was = isWilted(p);
    p.water = true; p.dry = 0; sfx('water'); game.addXp(1);
    const q = plotXY(i); fx(was ? '精神了!' : '💧', q.x, q.y - 14);
    game.emit('crop:water', {});
    return true;
  }
  function waterAll() {
    const m = M(); let n = 0;
    m.plots.forEach((p, i) => { if (i < m.owned && water(i)) n++; });
    toast(n ? `给 ${n} 块地浇了水` : '没有需要浇水的作物', '💧');
  }
  function harvest(i) {
    const m = M(), p = m.plots[i], d = CROP[p.crop];
    const dbl = Math.random() < 0.1 + (p.fert ? 0.15 : 0);
    const n = dbl ? 2 : 1;
    game.inv.add('crop_' + d.k, n); game.addXp(d.xp); sfx('harvest');
    const q = plotXY(i); fx(`+${n} ${d.icon}${dbl ? ' 双倍!' : ''}`, q.x, q.y - 18);
    game.emit('crop:harvest', { id: 'crop_' + d.k, n });
    p.fert = false;
    if (d.regrow) { p.prog = d.grow * 0.55; p.water = raining(); } else { p.crop = null; p.prog = 0; p.water = false; p.dry = 0; }
  }
  function harvestAll() {
    const m = M(); let n = 0;
    m.plots.forEach((p, i) => { if (i < m.owned && isRipe(p)) { harvest(i); n++; } });
    if (!n) toast('还没有成熟的作物', '🧺');
  }
  function fertilize(i) {
    const p = M().plots[i];
    if (!p.crop || p.fert || isRipe(p)) return;
    if (!game.inv.remove('fertilizer')) { toast('没有肥料了，去种子柜台买', '💩'); return; }
    p.fert = true; sfx('pop'); const q = plotXY(i); fx('✨肥力!', q.x, q.y - 14);
  }

  function pickSeed(onPick) {
    const have = CROPS.filter(c => game.inv.count('seed_' + c.k) > 0);
    if (!have.length) { toast('背包里没有种子，去商店的种子柜台买吧', '🌱'); return; }
    if (!game.ui?.openPanel) { onPick(have[0].k); return; }
    game.ui.openPanel({ id: 'farm_seed', title: '🌱 选择种子', width: 380, render(body, panel) {
      const g = el('div', 'cv-grid');
      for (const c of have) {
        const b = el('button', 'cv-item');
        b.innerHTML = `<div style="font-size:26px">${c.icon}</div><div>${c.name} ×${game.inv.count('seed_' + c.k)}</div><div class="cv-muted">${fmt(c.grow)}</div>`;
        b.onclick = () => { panel.close(); onPick(c.k); };
        g.appendChild(b);
      }
      body.appendChild(g);
    } });
  }

  function plantFlow(i) {
    const m = M();
    if (m.seed && game.inv.count('seed_' + m.seed) > 0) { plant(i, m.seed); return; }
    pickSeed(k => plant(i, k));
  }

  function plotMenu(i) {
    const p = M().plots[i], d = CROP[p.crop];
    if (!game.ui?.openPanel) { fertilize(i); return; }
    game.ui.openPanel({ id: 'farm_plot', title: `${d.icon} ${d.name}`, width: 320, render(body, panel) {
      const build = () => {
        body.textContent = '';
        const f = Math.min(1, p.prog / d.grow);
        const bar = el('div', 'cv-bar'); const bi = el('i'); bi.style.width = Math.round(f * 100) + '%'; bar.appendChild(bi);
        body.appendChild(bar);
        body.appendChild(el('p', 'cv-muted', isRipe(p) ? '成熟了！' : `生长 ${Math.round(f * 100)}%　${p.water ? '💧今天已浇水' : '今天还没浇水'}${p.fert ? '　✨已施肥' : ''}`));
        const row = el('div', 'cv-row');
        const bw = el('button', 'cv-btn', '💧 浇水'); bw.onclick = () => { water(i); build(); };
        const bf = el('button', 'cv-btn primary', `💩 施肥 (${game.inv.count('fertilizer')})`); bf.onclick = () => { fertilize(i); build(); };
        const bx = el('button', 'cv-btn', '🪓 铲除');
        bx.onclick = async () => { const ok = game.ui.confirm ? await game.ui.confirm('铲除这株作物？种子不会返还。') : true; if (ok) { Object.assign(p, { crop: null, prog: 0, water: false, fert: false, dry: 0 }); panel.close(); } };
        if (!p.water && !isRipe(p)) row.appendChild(bw);
        if (!p.fert && !isRipe(p)) row.appendChild(bf);
        row.appendChild(bx);
        body.appendChild(row);
      };
      build();
    } });
  }

  async function buyLand() {
    const m = M();
    if (m.owned >= MAXP) { toast('农场土地已经全部开垦', '🌾'); return; }
    const cost = 120 + 60 * (m.owned - 12);
    const ok = game.ui?.confirm ? await game.ui.confirm(`花 ${cost} 🌰 开垦一块新土地？`) : true;
    if (!ok) return;
    if (!game.coins.spend(cost)) { toast('松果不够', '🌰'); sfx('fail'); return; }
    m.owned++; sfx('success'); const q = plotXY(m.owned - 1); fx('新土地!', q.x, q.y - 10);
  }

  function plotAct(i) {
    const m = M(); ensurePlots(m);
    if (i >= m.owned) { buyLand(); return; }
    const p = m.plots[i];
    if (!p.crop) {
      if (!p.till) { p.till = true; sfx('pop'); const q = plotXY(i); fx('翻土', q.x, q.y - 8); }
      plantFlow(i); return;
    }
    if (isRipe(p)) { harvest(i); return; }
    if (!p.water) { water(i); return; }
    plotMenu(i);
  }
  function plotPrompt(i) {
    const m = M(), p = m.plots[i];
    if (i >= m.owned) return i === m.owned ? `🌰 开垦土地 ${120 + 60 * (m.owned - 12)}` : '';
    if (!p) return '';
    if (!p.crop) return p.till ? '🌱 播种' : '🔨 翻土';
    if (isRipe(p)) return '🧺 收获';
    if (!p.water) return isWilted(p) ? '💧 救活' : '💧 浇水';
    return '📋 查看';
  }

  // ---------- field sign (tools) ----------
  function fieldSign() {
    if (!game.ui?.openPanel) { waterAll(); return; }
    game.ui.openPanel({ id: 'farm_sign', title: '🪧 农田工具牌', width: 340, render(body, panel) {
      const mk = (label, fn, cls) => { const b = el('button', 'cv-btn ' + (cls || ''), label); b.style.margin = '4px'; b.onclick = fn; body.appendChild(b); };
      const m = M();
      body.appendChild(el('p', 'cv-muted', `土地 ${m.owned}/${MAXP}　当前种子：${m.seed ? CROP[m.seed].icon + CROP[m.seed].name : '未选'}`));
      mk('💧 一键浇水', () => { waterAll(); });
      mk('🧺 一键收获', () => { harvestAll(); });
      mk('🌱 换种子', () => { panel.close(); pickSeed(k => { M().seed = k; toast(`之后默认种 ${CROP[k].name}`, CROP[k].icon); }); }, 'primary');
      mk('🌰 开垦土地', () => { panel.close(); buyLand(); });
    } });
  }

  // ---------- animals ----------
  function animalAct(id) {
    const m = M(), a = m.animals.find(x => x.id === id); if (!a) return;
    const d = ANIMALS[a.kind], now = game.now();
    if (a.ready >= 0 && now >= a.ready) {
      game.inv.add(d.prod, 1); game.addXp(3); sfx('pop'); a.ready = -1;
      const e = ents.get(id); if (e) fx('+1 ' + d.picon, e.x, e.y - 30);
      game.emit('animal:collect', { id: d.prod });
    } else if (a.ready < 0) {
      if (!game.inv.remove('feed')) { toast('没有饲料了，去种子柜台买', '🌾'); return; }
      a.ready = now + d.period; sfx('pop'); const e = ents.get(id); if (e) fx('😋', e.x, e.y - 30);
    } else toast(`${d.name}还要约 ${fmt(a.ready - now)} 产出${d.pname}`, d.icon);
  }
  function penPanel() {
    if (!game.ui?.openPanel) return;
    game.ui.openPanel({ id: 'farm_pen', title: '🐾 饲养棚', width: 380, render(body) {
      const build = () => {
        body.textContent = ''; const m = M(), now = game.now();
        body.appendChild(el('p', 'cv-muted', `饲料 ${game.inv.count('feed')}　点击动物也可以喂食 / 收集`));
        for (const a of m.animals) {
          const d = ANIMALS[a.kind], row = el('div', 'cv-row');
          const st = a.ready < 0 ? '饿了' : now >= a.ready ? '可收集' : '约 ' + fmt(a.ready - now);
          row.appendChild(el('span', '', `${d.icon} ${a.name}　${st}`));
          body.appendChild(row);
        }
        const row = el('div', 'cv-row');
        const bf = el('button', 'cv-btn', '🌾 全部喂食'); bf.onclick = () => { for (const a of M().animals) if (a.ready < 0) animalAct(a.id); build(); };
        const bc = el('button', 'cv-btn', '🧺 全部收集'); bc.onclick = () => { for (const a of M().animals) if (a.ready >= 0 && game.now() >= a.ready) animalAct(a.id); build(); };
        row.append(bf, bc); body.appendChild(row);
        for (const [k, d] of Object.entries(ANIMALS)) {
          const have = m.animals.filter(a => a.kind === k).length;
          const b = el('button', 'cv-btn primary', `买${d.icon}${d.name}　${d.price} 🌰　(${have}/${d.cap})`); b.style.margin = '4px';
          b.onclick = () => {
            const mm = M(); if (mm.animals.filter(a => a.kind === k).length >= d.cap) { toast('棚子住满了', d.icon); return; }
            if (!game.coins.spend(d.price)) { toast('松果不够', '🌰'); sfx('fail'); return; }
            mm.animals.push({ id: mm.nextId++, kind: k, name: d.name + (mm.nextId - 1), ready: -1 }); sfx('chirp'); toast(`新伙伴：${d.name}`, d.icon); build();
          };
          body.appendChild(b);
        }
      };
      build();
    } });
  }

  function makeAnimal(a) {
    const d = ANIMALS[a.kind];
    const e = {
      id: 'farm_animal_' + a.id, scene: 'farm', x: PEN.x0 + Math.random() * (PEN.x1 - PEN.x0), y: PEN.y0 + Math.random() * (PEN.y1 - PEN.y0),
      w: 14, h: 8, solid: false, radius: 36, prompt: '', tx: 0, ty: 0, wait: Math.random() * 2, dir: 1, hop: 0, aid: a.id,
      update(dt) {
        const aa = M().animals.find(x => x.id === a.id); if (!aa) return;
        const now = game.now();
        e.prompt = aa.ready < 0 ? '🌾 喂食' + d.name : now >= aa.ready ? '🧺 收集' + d.pname : d.icon + ' ' + d.name;
        e.state = aa.ready < 0 ? 0 : now >= aa.ready ? 2 : 1;
        e.wait -= dt;
        if (e.wait <= 0 && !e.walk) { e.tx = PEN.x0 + Math.random() * (PEN.x1 - PEN.x0); e.ty = PEN.y0 + Math.random() * (PEN.y1 - PEN.y0); e.walk = true; }
        if (e.walk) {
          const dx = e.tx - e.x, dy = e.ty - e.y, L = Math.hypot(dx, dy), sp = (a.kind === 'chick' ? 30 : 20) * dt;
          if (L < sp) { e.walk = false; e.wait = 1 + Math.random() * 3; e.hop = 0; }
          else { e.x += dx / L * sp; e.y += dy / L * sp; e.dir = dx >= 0 ? 1 : -1; e.hop += dt * 10; }
        }
      },
      interact() { animalAct(a.id); },
      draw(ctx, t) { drawAnimal(ctx, e, a.kind, t); },
    };
    return e;
  }

  function drawAnimal(ctx, e, kind, t) {
    const x = e.x, y = e.y, dir = e.dir, hop = e.walk ? Math.abs(Math.sin(e.hop)) * 3 : 0;
    game.art?.drawShadow ? game.art.drawShadow(ctx, x, y, kind === 'sheep' ? 11 : 8) : (ctx.fillStyle = 'rgba(0,0,0,.2)', ctx.beginPath(), ctx.ellipse(x, y, 9, 4, 0, 0, 7), ctx.fill());
    const by = y - hop;
    if (kind === 'chick') {
      ctx.fillStyle = '#e9a23a'; ctx.fillRect(x - 3, by - 4, 1.6, 4); ctx.fillRect(x + 2, by - 4, 1.6, 4);
      ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.ellipse(x, by - 10, 9, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2d98c'; ctx.beginPath(); ctx.ellipse(x - dir * 3, by - 9, 5, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff2c8'; ctx.beginPath(); ctx.arc(x + dir * 7, by - 17, 5, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8403a'; ctx.beginPath(); ctx.arc(x + dir * 7, by - 22, 2.2, 0, 7); ctx.arc(x + dir * 9, by - 22, 1.8, 0, 7); ctx.fill();
      ctx.fillStyle = '#f09a2a'; ctx.beginPath(); ctx.moveTo(x + dir * 11, by - 17); ctx.lineTo(x + dir * 15, by - 16); ctx.lineTo(x + dir * 11, by - 14.5); ctx.fill();
      ctx.fillStyle = '#222'; ctx.fillRect(x + dir * 8.5 - 1, by - 18.5, 2, 2);
    } else {
      const full = e.state === 2;
      ctx.fillStyle = '#5a4a44'; ctx.fillRect(x - 7, by - 5, 2.5, 5); ctx.fillRect(x + 4, by - 5, 2.5, 5);
      ctx.fillStyle = full ? '#fffdf6' : '#efe3cf';
      const r = full ? 8 : 6;
      for (const [ox, oy] of [[-8, -12], [0, -15], [8, -12], [-4, -9], [5, -9], [0, -11]]) { ctx.beginPath(); ctx.arc(x + ox * (full ? 1 : .8), by + oy, r, 0, 7); ctx.fill(); }
      ctx.fillStyle = '#4a3b3f'; ctx.beginPath(); ctx.ellipse(x + dir * 11, by - 11, 5, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(x + dir * 12 - 1, by - 13, 2, 2);
    }
    if (e.state !== 1) { // bubble: hungry or ready
      const b = Math.sin(t * 4 + x) * 2;
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.arc(x, by - 36 + b, 10, 0, 7); ctx.fill();
      ctx.font = '13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
      ctx.fillText(e.state === 2 ? ANIMALS[kind].picon : '🌾', x, by - 36 + b);
    }
  }

  // ---------- crop drawing ----------
  function leaf(ctx, x, y, len, ang, col) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + Math.cos(ang) * len * .5, y + Math.sin(ang) * len * .5, len * .5, len * .22, ang, 0, 7); ctx.fill();
  }
  function drawCrop(ctx, d, stage, x, y, t, wilt, ripe) {
    const sw = wilt ? 0 : Math.sin(t * 2 + x * .1) * 1.2;
    const lc = wilt ? '#a39a6a' : d.leaf, dark = wilt ? '#8a8258' : '#2f7a3a';
    ctx.save(); ctx.translate(x, y + 6);
    if (wilt) ctx.rotate(.15);
    if (stage === 0) {
      ctx.strokeStyle = dark; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * .3, -5); ctx.stroke();
      leaf(ctx, sw * .3, -5, 6, -2.5, lc); leaf(ctx, sw * .3, -5, 6, -0.6, lc);
    } else if (stage === 1) {
      for (const a of [-2.6, -1.9, -1.2, -0.5]) leaf(ctx, 0, 0, 10, a + sw * .02, lc);
    } else {
      const big = stage === 3;
      switch (d.shape) {
        case 'root':
          for (const a of [-2.8, -2.3, -1.8, -1.35, -0.85, -0.35]) leaf(ctx, 0, 0, big ? 17 : 14, a + sw * .02, lc);
          if (big) { ctx.fillStyle = d.fruit; ctx.beginPath(); ctx.ellipse(0, 1, 7, 4.5, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-3, -1, 3, 1.5); }
          break;
        case 'leafy':
          ctx.fillStyle = lc; ctx.beginPath(); ctx.arc(0, -5, big ? 12 : 9, 0, 7); ctx.fill();
          ctx.fillStyle = big ? d.fruit : '#7ccf6a'; ctx.beginPath(); ctx.arc(0, -6, big ? 8.5 : 5, 0, 7); ctx.fill();
          ctx.strokeStyle = dark; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -6, big ? 8 : 4.5, 3.6, 5.6); ctx.stroke();
          break;
        case 'bush':
          ctx.strokeStyle = dark; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw * .4, -10); ctx.stroke();
          ctx.fillStyle = lc;
          for (const [ox, oy, r] of [[-8, -8, 7], [8, -8, 7], [0, -15, 8], [-4, -4, 6], [5, -4, 6]]) { ctx.beginPath(); ctx.arc(ox + sw * .3, oy, r, 0, 7); ctx.fill(); }
          if (big) { ctx.fillStyle = d.fruit; for (const [ox, oy] of [[-9, -6], [7, -9], [-2, -13], [3, -3], [-5, -2]]) { ctx.beginPath(); ctx.arc(ox, oy, 3.2, 0, 7); ctx.fill(); } }
          else { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-1, -12, 2, 2); }
          break;
        case 'stalk': {
          const h = big ? 34 : 24;
          ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sw, -h); ctx.stroke();
          for (const [k, s] of [[.35, -1], [.55, 1], [.75, -1]]) leaf(ctx, sw * k, -h * k, 13, s < 0 ? -2.5 + sw * .03 : -0.6, lc);
          if (big && d.top === 'cob') { ctx.fillStyle = '#7fc66a'; ctx.beginPath(); ctx.ellipse(sw + 4, -h * .6, 4, 8, .3, 0, 7); ctx.fill(); ctx.fillStyle = d.fruit; ctx.beginPath(); ctx.ellipse(sw + 4.5, -h * .62, 2.6, 6, .3, 0, 7); ctx.fill(); }
          else if (big) { ctx.fillStyle = d.fruit; for (let k = 0; k < 10; k++) { const a = k * .628; ctx.beginPath(); ctx.ellipse(sw + Math.cos(a) * 8, -h + Math.sin(a) * 8, 4, 2.4, a, 0, 7); ctx.fill(); } ctx.fillStyle = '#6a4224'; ctx.beginPath(); ctx.arc(sw, -h, 5.5, 0, 7); ctx.fill(); }
          else { ctx.fillStyle = '#9ad66a'; ctx.beginPath(); ctx.arc(sw, -h, 3.5, 0, 7); ctx.fill(); }
          break; }
        case 'vine':
          for (const a of [-2.9, -2.2, -0.9, -0.2]) leaf(ctx, 0, 0, big ? 18 : 14, a, lc);
          ctx.fillStyle = big ? d.fruit : '#7fbf5a'; ctx.beginPath(); ctx.ellipse(0, -3, big ? 11 : 6, big ? 8.5 : 5, 0, 0, 7); ctx.fill();
          if (big) { ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1.2; for (const o of [-5, 0, 5]) { ctx.beginPath(); ctx.ellipse(o * .6, -3, Math.abs(o) < 1 ? 1 : 6 - Math.abs(o) * .4, 8, 0, 0, 7); ctx.stroke(); } ctx.fillStyle = '#4a7a2a'; ctx.fillRect(-1, -12, 2, 3); }
          break;
      }
    }
    ctx.restore();
    if (ripe) { const g = .5 + .5 * Math.sin(t * 5 + x); ctx.fillStyle = `rgba(255,255,255,${.35 + g * .5})`; const sx = x + 12, sy = y - 24 - g * 2; ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.lineTo(sx + 1.2, sy - 1.2); ctx.lineTo(sx + 4, sy); ctx.lineTo(sx + 1.2, sy + 1.2); ctx.lineTo(sx, sy + 4); ctx.lineTo(sx - 1.2, sy + 1.2); ctx.lineTo(sx - 4, sy); ctx.lineTo(sx - 1.2, sy - 1.2); ctx.fill(); }
  }

  function makePlotEntity(i) {
    const q = plotXY(i);
    const e = { id: 'farm_plot_' + i, scene: 'farm', x: q.x, y: q.y - 2, w: 4, h: 4, solid: false, radius: 30, prompt: '',
      interact() { plotAct(i); },
      update() { e.prompt = plotPrompt(i); e.radius = e.prompt ? 30 : 0; },
      draw(ctx, t) {
        const m = M(), p = m.plots[i]; if (!p || !p.crop || i >= m.owned) return;
        drawCrop(ctx, CROP[p.crop], stageOf(p), q.x, q.y, t, isWilted(p), isRipe(p));
      } };
    return e;
  }

  // ---------- world ----------
  const TILEC = { grass: '#7cc46a', grass2: '#72ba62', flowers: '#7cc46a', path: '#d9c08a', sand: '#ecd9a0', water: '#4f9fd8', dirt: '#b58a5a' };
  function tile(ctx, kind, x, y) {
    if (game.art?.drawTile) { game.art.drawTile(ctx, kind, x, y); return; }
    ctx.fillStyle = TILEC[kind] || '#7cc46a'; ctx.fillRect(x, y, T, T);
  }
  const pathTile = (tx, ty) => (tx >= 6 && tx <= 7 && ty >= 7 && ty <= 12) || (ty >= 11 && ty <= 12 && tx >= 6 && tx <= 18) || (tx >= 17 && tx <= 18 && ty >= 11 && ty <= 27);
  function kindAt(tx, ty) {
    const cx = tx * T + 16, cy = ty * T + 16;
    const pd = ((cx - POND.x) / (POND.rx + 22)) ** 2 + ((cy - POND.y) / (POND.ry + 18)) ** 2;
    if (pd <= 1) return 'water';
    if (pd <= 1.35) return 'sand';
    if (pathTile(tx, ty)) return 'path';
    if (cx > 456 && cx < 752 && cy > 96 && cy < 304) return 'dirt';
    if (cx > 704 && cx < 1056 && cy > 476 && cy < 768) return 'dirt';
    const h = hash(tx, ty);
    return h < 0.05 ? 'flowers' : h < 0.5 ? 'grass2' : 'grass';
  }
  function drawFences(ctx) {
    for (const [x, y, w, h] of FENCES) {
      ctx.fillStyle = '#a8794a'; ctx.fillRect(x, y + (w > h ? 2 : 0), w, h > w ? h : 6);
      ctx.fillStyle = '#8a5e36';
      const long = Math.max(w, h);
      for (let k = 0; k <= long; k += 24) { if (w > h) ctx.fillRect(x + k, y - 4, 5, 14); else ctx.fillRect(x - 1, y + k, 10, 5); }
    }
  }
  function drawSoil(ctx, m) {
    for (let i = 0; i < MAXP; i++) {
      const q = plotXY(i), p = m.plots[i], x = q.x - 19, y = q.y - 17;
      if (i >= m.owned) {
        ctx.fillStyle = 'rgba(0,0,0,.07)'; ctx.fillRect(x, y, 38, 34);
        if (i === m.owned) { ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('🔒', q.x, q.y); }
        continue;
      }
      const tilled = p && p.till, wet = p && p.water && p.crop;
      ctx.fillStyle = !tilled ? '#a87c4f' : wet ? '#553520' : '#7a5230'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, 38, 34, 5) : ctx.rect(x, y, 38, 34); ctx.fill();
      if (tilled) { ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let r = 0; r < 3; r++) ctx.fillRect(x + 4, y + 7 + r * 10, 30, 2.5); }
    }
  }
  function drawHouseFn(ctx) {
    if (game.art?.drawHouse) { game.art.drawHouse(ctx, HOUSE.x, HOUSE.y, HOUSE.w, HOUSE.h, { roof: '#c8553d', wall: '#f3e3c2', door: '#8a5a34', sign: '🏡' }); return; }
    ctx.fillStyle = '#f3e3c2'; ctx.fillRect(HOUSE.x + 12, HOUSE.y + 70, HOUSE.w - 24, HOUSE.h - 70);
    ctx.fillStyle = '#c8553d'; ctx.beginPath(); ctx.moveTo(HOUSE.x, HOUSE.y + 78); ctx.lineTo(HOUSE.x + HOUSE.w / 2, HOUSE.y); ctx.lineTo(HOUSE.x + HOUSE.w, HOUSE.y + 78); ctx.fill();
    ctx.fillStyle = '#8a5a34'; ctx.fillRect(HOUSE.x + HOUSE.w / 2 - 14, HOUSE.y + HOUSE.h - 44, 28, 44);
  }

  const scene = {
    id: 'farm', name: '啾啾农场', w: SW, h: SH, music: 'farm',
    spawn: { x: 576, y: 820 },
    arrivals: { town: { x: 576, y: 820 }, home: { x: 224, y: 272 } },
    spots: { npc1: { x: 300, y: 300 }, npc2: { x: 660, y: 400 }, npc3: { x: 480, y: 560 }, npc4: { x: 900, y: 410 } },
    portals: [
      { x: 206, y: 222, w: 36, h: 26, to: 'home', label: '回家' },
      { x: 544, y: 868, w: 64, h: 28, to: 'town', label: '小镇' },
    ],
    drawGround(ctx, v) {
      const x0 = Math.max(0, Math.floor(v.x / T)), y0 = Math.max(0, Math.floor(v.y / T));
      const x1 = Math.min(SW - 1, Math.floor((v.x + v.w) / T)), y1 = Math.min(SH - 1, Math.floor((v.y + v.h) / T));
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) tile(ctx, kindAt(tx, ty), tx * T, ty * T);
      const t = game.time || 0;
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let k = 0; k < 6; k++) { const a = t * .5 + k * 1.7; ctx.beginPath(); ctx.ellipse(POND.x + Math.cos(a) * 80, POND.y + Math.sin(a * 1.3) * 50, 14, 2.5, 0, 0, 7); ctx.fill(); }
      const m = M(); ensurePlots(m);
      drawSoil(ctx, m); drawFences(ctx); drawHouseFn(ctx);
      // pen straw + pond lily
      ctx.fillStyle = '#e8cf7a'; for (let k = 0; k < 14; k++) { ctx.fillRect(730 + hash(k, 3) * 300, 520 + hash(k, 9) * 230, 8, 2); }
      ctx.fillStyle = '#4fae5a'; ctx.beginPath(); ctx.ellipse(300, 640, 9, 5, 0, 0, 7); ctx.ellipse(215, 575, 8, 4.5, 0, 0, 7); ctx.fill();
    },
    isSolid(px, py) {
      if (px < 14 || px > SW * T - 14 || py < 14 || py > SH * T - 1) return true;
      if (px > HOUSE.x + 8 && px < HOUSE.x + HOUSE.w - 8 && py > HOUSE.y + 60 && py < HOUSE.y + HOUSE.h - 4) return true;
      if (((px - POND.x) / POND.rx) ** 2 + ((py - POND.y) / POND.ry) ** 2 < 1) return true;
      for (const [tx, ty] of TREES) if ((px - tx) ** 2 + (py - ty) ** 2 < 110) return true;
      for (const f of FENCES) if (inRect(px, py, f)) return true;
      return false;
    },
    onEnter() {
      const m = M(); ensurePlots(m);
      if (!m.starter) {
        m.starter = true;
        game.inv.add('seed_carrot', 5); game.inv.add('seed_cabbage', 4); game.inv.add('seed_tomato', 3);
        game.inv.add('fertilizer', 2); game.inv.add('feed', 4);
        toast('收到农场新手礼包：种子、肥料和饲料！', '🎁');
      }
      if (!game.inv.has('tool_can')) game.inv.add('tool_can', 1);
    },
  };
  game.registerScene(scene);

  game.registerSystem({
    id: 'farm',
    init() {
      const m = M(); ensurePlots(m);
      if (!m.lastT) m.lastT = game.now();
      for (let i = 0; i < MAXP; i++) { const e = makePlotEntity(i); plotEnts.push(e); game.addEntity(e); }
      for (const [tx, ty] of TREES) game.addEntity({ id: `farm_tree_${tx}_${ty}`, scene: 'farm', x: tx, y: ty, w: 4, h: 4, solid: false,
        draw(ctx) { game.art?.drawTree ? game.art.drawTree(ctx, tx, ty, (tx + ty) % 3 === 0 ? 'fruit' : 'round') : (ctx.fillStyle = '#6a4a2a', ctx.fillRect(tx - 4, ty - 22, 8, 22), ctx.fillStyle = '#3f9a4a', ctx.beginPath(), ctx.arc(tx, ty - 34, 22, 0, 7), ctx.fill()); } });
      game.addEntity({ id: 'farm_fieldsign', scene: 'farm', x: 430, y: 290, w: 12, h: 8, solid: false, radius: 50, prompt: '🪧 农田工具牌',
        interact: fieldSign, draw(ctx) { game.art?.drawProp ? game.art.drawProp(ctx, 'sign', 430, 290) : (ctx.fillStyle = '#8a5e36', ctx.fillRect(426, 262, 8, 28), ctx.fillStyle = '#d9b27a', ctx.fillRect(412, 258, 36, 16)); } });
      game.addEntity({ id: 'farm_pensign', scene: 'farm', x: 672, y: 540, w: 12, h: 8, solid: false, radius: 52, prompt: '🐾 饲养棚',
        interact: penPanel, draw(ctx) { game.art?.drawProp ? game.art.drawProp(ctx, 'sign', 672, 540) : (ctx.fillStyle = '#8a5e36', ctx.fillRect(668, 512, 8, 28), ctx.fillStyle = '#d9b27a', ctx.fillRect(654, 508, 36, 16)); } });
    },
    update(dt) {
      const m = M(), now = game.now();
      if (now - m.lastT >= 0.4 || (raining() && !m.lastRain)) { ensurePlots(m); advance(m, now); }
      m.lastRain = raining();
      for (const a of m.animals) if (!ents.has(a.id)) { const e = makeAnimal(a); ents.set(a.id, e); game.addEntity(e); }
      if (ents.size > m.animals.length) for (const [id, e] of ents) if (!m.animals.some(a => a.id === id)) { game.removeEntity(e.id); ents.delete(id); }
      for (let k = fxs.length - 1; k >= 0; k--) { fxs[k].t += dt; if (fxs[k].t > 1.3) fxs.splice(k, 1); }
    },
    drawWorld(ctx) {
      if (game.scene?.id !== 'farm' || !fxs.length) return;
      ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const f of fxs) {
        const a = Math.max(0, 1 - f.t / 1.3), yy = f.y - f.t * 22;
        ctx.globalAlpha = a; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(f.text, f.x, yy);
        ctx.fillStyle = '#fff'; ctx.fillText(f.text, f.x, yy);
      }
      ctx.globalAlpha = 1;
    },
  });
}
