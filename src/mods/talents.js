// 啾啾谷 · 天赋树 (talents): 每级一点天赋点，五条分支，便利型加成。只通过公开 API 与标准事件工作。
export default function install(game) {
  const S = game.mod('talents', { owned: {}, lastFree: -99, respecs: 0, giftDay: 0, travelDay: 0, sceneDay: {} });

  // ---------- 天赋数据 ----------
  // [id, icon, name, row, col, requires[], effect{}, desc]
  const BRANCHES = [
    { id: 'g', name: '耕种', icon: '🌱', color: '#6fbf5a', nodes: [
      ['g1', '🌱', '初耕', 0, 0, [], { farmXp: 1 }, '播种、收获时额外 +1 经验。'],
      ['g2', '💧', '巧浇灌', 1, -1, ['g1'], { seedRefund: 0.06 }, '播种时有 6% 概率退回这颗种子。'],
      ['g3', '🌾', '好收成', 1, 1, ['g1'], { harvestExtra: 0.06 }, '收获时有 6% 概率多得 1 份作物。'],
      ['g4', '🫘', '精打细种', 2, -1, ['g2'], { seedRefund: 0.06 }, '退种概率再 +6%。'],
      ['g5', '🧺', '满仓', 2, 1, ['g3'], { harvestExtra: 0.06 }, '多收 1 份的概率再 +6%。'],
      ['g6', '🌻', '丰年', 3, 0, ['g4', 'g5'], { harvestCoins: 3 }, '每次收获额外获得 3 🌰。'],
      ['g7', '📖', '农事笔记', 4, -1, ['g6'], { farmXp: 3 }, '播种、收获额外经验再 +3。'],
      ['g8', '🌰', '留种有道', 4, 1, ['g6'], { seedRefund: 0.08 }, '退种概率再 +8%。'],
      ['g9', '🌈', '谷仓之星', 5, 0, ['g7', 'g8'], { harvestExtra: 0.1, dailyGift: 'seed' }, '多收概率 +10%；每天醒来获赠 3 包随机种子。'],
    ] },
    { id: 'a', name: '采集', icon: '🧺', color: '#c58a4a', nodes: [
      ['a1', '🍃', '拾穗', 0, 0, [], { gatherXp: 1 }, '采摘、捕虫、挖矿、钓鱼额外 +1 经验。'],
      ['a2', '🌿', '眼尖', 1, -1, ['a1'], { gatherExtra: 0.06 }, '采摘/捕虫/挖矿时 6% 概率多得 1 份。'],
      ['a3', '🎣', '稳手', 1, 1, ['a1'], { fishExtra: 0.06 }, '钓到鱼时 6% 概率多得 1 条。'],
      ['a4', '🍄', '林中熟客', 2, -1, ['a2'], { gatherExtra: 0.06 }, '采集多得概率再 +6%。'],
      ['a5', '🐟', '潮汐感', 2, 1, ['a3'], { fishExtra: 0.06 }, '钓鱼多得概率再 +6%。'],
      ['a6', '⛏️', '巧匠之腕', 3, 0, ['a4', 'a5'], { gatherXp: 3 }, '采集类额外经验再 +3。'],
      ['a7', '🏷️', '识货', 4, -1, ['a6'], { sellBonus: 0.05 }, '卖给商店的收入 +5%。'],
      ['a8', '🍀', '好运气', 4, 1, ['a6'], { luckyFind: 0.05 }, '走路时偶尔捡到小惊喜（概率 +5%）。'],
      ['a9', '💎', '满载而归', 5, 0, ['a7', 'a8'], { gatherExtra: 0.08, fishExtra: 0.08, sellBonus: 0.05 }, '多得概率各 +8%，卖出收入再 +5%。'],
    ] },
    { id: 'c', name: '厨艺', icon: '🍲', color: '#e8825a', nodes: [
      ['c1', '🔥', '点火', 0, 0, [], { cookXp: 2 }, '烹饪完成额外 +2 经验。'],
      ['c2', '🧂', '多放盐', 1, -1, ['c1'], { cookExtra: 0.06 }, '烹饪完成时 6% 概率多出一份。'],
      ['c3', '🛎️', '笑脸服务', 1, 1, ['c1'], { tip: 2 }, '每次上菜额外获得 2 🌰 小费。'],
      ['c4', '🍳', '大火快炒', 2, -1, ['c2'], { cookExtra: 0.06 }, '多出一份的概率再 +6%。'],
      ['c5', '🥡', '小费罐', 2, 1, ['c3'], { tip: 3 }, '上菜小费再 +3 🌰。'],
      ['c6', '🍵', '回味悠长', 3, 0, ['c4', 'c5'], { buffLong: 0.25 }, '美食增益效果时间 +25%。'],
      ['c7', '🧾', '批发价', 4, -1, ['c6'], { buyBack: 0.05 }, '购物后返还 5% 花费。'],
      ['c8', '🍰', '灶台点心', 4, 1, ['c6'], { dailyGift: 'food' }, '每天醒来获赠 1 份料理。'],
      ['c9', '👨‍🍳', '主厨之魂', 5, 0, ['c7', 'c8'], { cookExtra: 0.1, buffLong: 0.25, buyBack: 0.05 }, '多出一份 +10%，增益时间再 +25%，返还再 +5%。'],
    ] },
    { id: 's', name: '人缘', icon: '💬', color: '#b58be0', nodes: [
      ['s1', '👋', '打招呼', 0, 0, [], { socialXp: 1 }, '与居民交谈额外 +1 经验。'],
      ['s2', '🎁', '礼轻情意重', 1, -1, ['s1'], { giftCoins: 5 }, '每次送礼后获得 5 🌰 回礼。'],
      ['s3', '📮', '热心肠', 1, 1, ['s1'], { questCoins: 10 }, '完成委托额外获得 10 🌰。'],
      ['s4', '🗣️', '话匣子', 2, -1, ['s2'], { socialXp: 2 }, '交谈额外经验再 +2。'],
      ['s5', '📜', '委托达人', 2, 1, ['s3'], { questXp: 15 }, '完成委托额外获得 15 经验。'],
      ['s6', '🤝', '好人缘', 3, 0, ['s4', 's5'], { buyBack: 0.04 }, '购物后返还 4% 花费。'],
      ['s7', '💌', '谷中来信', 4, -1, ['s6'], { dailyGift: 'coins' }, '每天醒来收到 20 🌰 的小红包。'],
      ['s8', '🏪', '好口碑', 4, 1, ['s6'], { sellBonus: 0.05 }, '卖给商店的收入 +5%。'],
      ['s9', '🌟', '谷中名人', 5, 0, ['s7', 's8'], { questCoins: 20, giftCoins: 10, socialXp: 3 }, '委托 +20🌰、回礼 +10🌰、交谈经验 +3。'],
    ] },
    { id: 'e', name: '远行', icon: '🧭', color: '#4fa8e0', nodes: [
      ['e1', '👟', '出发', 0, 0, [], { speed: 0.03 }, '移动速度 +3%。'],
      ['e2', '🦶', '轻快', 1, -1, ['e1'], { speed: 0.03 }, '移动速度再 +3%。'],
      ['e3', '🗺️', '好奇心', 1, 1, ['e1'], { sceneXp: 3 }, '每天首次到访每个地点 +3 经验。'],
      ['e4', '🌬️', '顺风', 2, -1, ['e2'], { speed: 0.04 }, '移动速度再 +4%。'],
      ['e5', '🔭', '远足', 2, 1, ['e3'], { luckyFind: 0.05 }, '走路捡到小惊喜的概率 +5%。'],
      ['e6', '🎒', '轻装上路', 3, 0, ['e4', 'e5'], { freeTravel: 1 }, '每天可免费传送一次（在天赋面板里使用）。'],
      ['e7', '🌼', '拾趣', 4, -1, ['e6'], { luckyFind: 0.06 }, '走路捡到小惊喜的概率再 +6%。'],
      ['e8', '⚡', '勇往直前', 4, 1, ['e6'], { xpBoost: 0.05 }, '获得经验 +5%。'],
      ['e9', '🌠', '山河行者', 5, 0, ['e7', 'e8'], { speed: 0.05, xpBoost: 0.05, luckyFind: 0.05 }, '速度 +5%、经验 +5%、小惊喜 +5%。'],
    ] },
  ];
  const COST = [1, 1, 1, 2, 2, 3];
  const NODES = {};
  for (const b of BRANCHES) for (const n of b.nodes) {
    NODES[n[0]] = { id: n[0], icon: n[1], name: n[2], row: n[3], col: n[4], req: n[5], eff: n[6], desc: n[7], cost: COST[n[3]], br: b };
  }
  const BR = Object.fromEntries(BRANCHES.map((b) => [b.id, b]));

  // ---------- 状态 / 查询 ----------
  const lvl = () => game.state?.level || 1;
  const day = () => game.state?.time?.day || 1;
  const has = (id) => !!S.owned[id];
  const spent = () => Object.keys(S.owned).reduce((s, id) => s + (NODES[id]?.cost || 0), 0);
  const points = () => Math.max(0, lvl() - spent());
  const bonus = (key) => { let v = 0; for (const id in S.owned) { const n = NODES[id]; if (n && n.eff[key]) v += n.eff[key]; } return v; };
  const unlocked = (id) => NODES[id].req.every(has);
  const canLearn = (id) => !has(id) && unlocked(id) && points() >= NODES[id].cost;
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const roll = (p) => p > 0 && Math.random() < p;
  const stoch = (x) => Math.floor(x) + (Math.random() < x - Math.floor(x) ? 1 : 0); // 随机取整
  const itemName = (id) => game.items?.get?.(id)?.name || id;
  const freeRespecIn = () => Math.max(0, S.lastFree + 7 - day());
  const respecCost = () => 20 + 10 * lvl();

  game.talents = { has, points, bonus };

  function learn(id) {
    if (!canLearn(id)) return false;
    S.owned[id] = 1;
    game.save?.();
    game.audio?.sfx?.('success');
    toast(`点亮天赋：${NODES[id].name}`, NODES[id].icon);
    afterChange();
    return true;
  }
  async function respec() {
    if (!Object.keys(S.owned).length) { toast('还没有点亮任何天赋'); return; }
    const free = freeRespecIn() === 0;
    const cost = free ? 0 : respecCost();
    const ok = await game.ui?.confirm?.(free ? '本周免费重置一次，要重置全部天赋吗？' : `重置全部天赋需要 ${cost} 🌰，确定吗？`);
    if (!ok) return;
    if (!free && !game.coins.spend(cost)) { toast('松果不够啦', '🌰'); return; }
    S.owned = {};
    if (free) S.lastFree = day();
    S.respecs++;
    speedApply();
    game.save?.();
    game.audio?.sfx?.('pop');
    toast('天赋已重置，点数全部返还', '🌟');
    afterChange();
  }

  // ---------- 角标 / HUD ----------
  let handle = null;
  const ui = () => game.ui;
  function badge() { ui()?.setBadge?.('talents', points()); }
  function afterChange() { badge(); speedApply(); if (handle?.isOpen?.()) handle.refresh(); }

  // ---------- 移动速度（与其它模块写 player.speed 共存）----------
  let baseSpeed = null, lastSet = null;
  function speedApply() {
    const p = game.player; if (!p) return;
    const m = 1 + bonus('speed');
    if (lastSet === null || p.speed !== lastSet) baseSpeed = p.speed; // 别人改过
    const want = baseSpeed * m;
    p.speed = want; lastSet = want;
  }

  // ---------- 事件效果 ----------
  const grant = (id, n = 1) => { if (id && game.items?.get?.(id)) game.inv.add(id, n); };
  const xp = (n) => { if (n > 0) { inXp = true; try { game.addXp(n); } finally { inXp = false; } } };
  let inXp = false;
  const on = (e, f) => game.on(e, (d) => { try { f(d || {}); } catch (err) { console.error('[talents]', e, err); } });

  on('crop:plant', (d) => {
    if (roll(bonus('seedRefund'))) {
      const sid = String(d.id || '').replace(/^crop_/, 'seed_');
      if (game.items?.get?.(sid)) { game.inv.add(sid, 1); toast('种子退回了一颗', '🌱'); }
    }
    xp(bonus('farmXp'));
  });
  on('crop:harvest', (d) => {
    if (roll(bonus('harvestExtra')) && d.id) { grant(d.id, 1); toast(`${itemName(d.id)} 多收了 1 份！`, '🌾'); }
    const c = bonus('harvestCoins'); if (c) game.coins.add(c);
    xp(bonus('farmXp'));
  });
  for (const e of ['forage:pick', 'bug:catch', 'ore:mine']) on(e, (d) => {
    if (roll(bonus('gatherExtra')) && d.id) { grant(d.id, 1); toast(`${itemName(d.id)} 多得 1 份！`, '🧺'); }
    xp(bonus('gatherXp'));
  });
  on('fish:catch', (d) => {
    if (roll(bonus('fishExtra')) && d.id) { grant(d.id, 1); toast(`${itemName(d.id)} 又上钩一条！`, '🎣'); }
    xp(bonus('gatherXp'));
  });
  on('cook:done', (d) => {
    if (roll(bonus('cookExtra')) && d.id) { grant(d.id, 1); toast(`${itemName(d.id)} 多做了一份！`, '🍲'); }
    xp(bonus('cookXp'));
  });
  on('serve:done', () => { const t = bonus('tip'); if (t) { game.coins.add(t); toast(`小费 +${t} 🌰`, '🛎️'); } });
  on('shop:sell', (d) => {
    const g = stoch((d.gain || 0) * bonus('sellBonus'));
    if (g > 0) { game.coins.add(g); toast(`好口碑加成 +${g} 🌰`, '🏷️'); }
  });
  on('shop:buy', (d) => {
    const g = stoch((d.cost || 0) * bonus('buyBack'));
    if (g > 0) { game.coins.add(g); toast(`折扣返还 +${g} 🌰`, '🧾'); }
  });
  on('npc:talk', () => xp(bonus('socialXp')));
  on('npc:gift', () => { const c = bonus('giftCoins'); if (c) { game.coins.add(c); toast(`收到回礼 +${c} 🌰`, '🎁'); } });
  on('quest:complete', () => {
    const c = bonus('questCoins'); if (c) { game.coins.add(c); toast(`热心奖励 +${c} 🌰`, '📮'); }
    xp(bonus('questXp'));
  });
  on('xp:gain', (d) => { if (inXp) return; const x = stoch((d.gained || 0) * bonus('xpBoost')); if (x > 0) xp(x); });
  on('scene:enter', (d) => {
    const x = bonus('sceneXp'); if (!x || !d.id) return;
    if (S.sceneDay[d.id] !== day()) { S.sceneDay[d.id] = day(); xp(x); }
    speedApply();
  });
  on('level:up', () => { badge(); if (handle?.isOpen?.()) handle.refresh(); toast('获得 1 点天赋点！点 🌟 去点亮', '🌟'); });

  function dailyGift() {
    const d = day();
    if (S.giftDay === d) return;
    const kinds = ['seed', 'food', 'coins'].filter((k) => Object.keys(S.owned).some((id) => NODES[id]?.eff.dailyGift === k));
    S.giftDay = d;
    for (const k of kinds) {
      if (k === 'coins') { game.coins.add(20); toast('谷中来信：小红包 +20 🌰', '💌'); }
      else {
        const pool = (game.items?.all?.() || []).filter((i) => i.cat === k && (k === 'food' || i.buy != null));
        const it = pool[Math.floor(Math.random() * pool.length)];
        if (it) { const n = k === 'seed' ? 3 : 1; game.inv.add(it.id, n); toast(`每日礼物：${it.name} ×${n}`, it.icon || '🎁'); }
      }
    }
  }
  on('day:new', dailyGift);

  // ---------- 走路捡惊喜 / buff 延长 ----------
  let dist = 0, lastX = null, lastY = null, cool = 0, buffT = 0;
  function luckyFind() {
    const r = Math.random();
    if (r < 0.55) { const c = 5 + Math.floor(Math.random() * 16); game.coins.add(c); toast(`路边捡到 ${c} 🌰`, '🍀'); return; }
    const pool = (game.items?.all?.() || []).filter((i) => i.cat === 'forage');
    const it = pool[Math.floor(Math.random() * pool.length)];
    if (it) { game.inv.add(it.id, 1); toast(`路边发现了 ${it.name}`, it.icon || '🍀'); }
    else { game.coins.add(10); toast('路边捡到 10 🌰', '🍀'); }
  }
  game.registerSystem({
    id: 'talents',
    init() {
      ui()?.addHudButton?.({ id: 'talents', icon: '🌟', label: '天赋', onClick: openTree });
      badge(); baseSpeed = game.player?.speed ?? 130; lastSet = null; speedApply(); dailyGift();
    },
    update(dt) {
      const p = game.player; if (!p) return;
      if (lastSet !== null && p.speed !== lastSet) speedApply(); // 别的模块改了速度
      cool -= dt;
      if (lastX !== null && p.moving) {
        const d = Math.hypot(p.x - lastX, p.y - lastY);
        if (d < 80) dist += d;
        const lf = bonus('luckyFind');
        if (lf > 0 && dist > 240) { dist = 0; if (cool <= 0 && roll(lf * 2)) { cool = 45; luckyFind(); } }
      }
      lastX = p.x; lastY = p.y;
      buffT -= dt;
      if (buffT <= 0) {
        buffT = 1;
        const bl = bonus('buffLong'), b = game.state?.mods?.restaurant?.buff;
        if (bl > 0 && b && !b._tx && b.until > game.now()) { b._tx = 1; b.until += Math.round((b.min || 30) * bl); toast('回味悠长：增益时间延长了', '🍵'); }
      }
    },
  });

  // ---------- 免费传送 ----------
  function travelMenu() {
    if (!bonus('freeTravel')) return;
    if (S.travelDay === day()) { toast('今天的免费传送已用过了', '🎒'); return; }
    const list = Object.values(game.scenes || {}).filter((s) => s.id !== game.scene?.id);
    handle?.close?.();
    ui()?.openPanel?.({
      id: 'talents_travel', title: '🎒 免费传送（每天一次）', width: 420,
      render(body) {
        body.innerHTML = '';
        const g = document.createElement('div'); g.className = 'cv-grid talents-trav'; body.appendChild(g);
        for (const s of list) {
          const b = document.createElement('button'); b.className = 'cv-btn'; b.textContent = s.name || s.id;
          b.onclick = () => { S.travelDay = day(); game.save?.(); ui()?.closePanel?.('talents_travel'); game.gotoScene(s.id); toast(`传送到 ${s.name || s.id}`, '🎒'); };
          g.appendChild(b);
        }
      },
    });
  }

  // ---------- 树面板 ----------
  const NS = 'http://www.w3.org/2000/svg';
  const COLW = 170, ROWH = 86, TOP = 78, W = COLW * BRANCHES.length, H = TOP + ROWH * 6 + 12;
  const pos = (n) => ({ x: COLW * BRANCHES.indexOf(n.br) + COLW / 2 + n.col * 52, y: TOP + n.row * ROWH + 30 });
  const el = (tag, attrs, parent, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };
  const hx = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  let sel = null, scroll = { l: 0, t: 0 };
  function openTree() {
    handle = ui()?.openPanel?.({ id: 'talents', title: '🌟 天赋树', width: 900, render, onClose() { handle = null; } });
  }
  function render(body) {
    const prevWrap = body.querySelector('.talents-wrap');
    if (prevWrap) scroll = { l: prevWrap.scrollLeft, t: prevWrap.scrollTop };
    body.innerHTML = '';
    const root = document.createElement('div'); root.className = 'talents-root'; body.appendChild(root);

    // 顶栏
    const top = document.createElement('div'); top.className = 'talents-top'; root.appendChild(top);
    const pts = points();
    top.innerHTML = `<div class="talents-pts"><b>${pts}</b><span>可用天赋点</span></div>
      <div class="cv-muted talents-hint">每升 1 级获得 1 点。点亮节点前需先点亮与它相连的上一层。</div>`;
    const acts = document.createElement('div'); acts.className = 'talents-acts'; top.appendChild(acts);
    if (bonus('freeTravel')) {
      const t = document.createElement('button'); t.className = 'cv-btn'; const used = S.travelDay === day();
      t.textContent = used ? '🎒 今日传送已用' : '🎒 免费传送'; t.disabled = used; t.onclick = travelMenu; acts.appendChild(t);
    }
    const rs = document.createElement('button'); rs.className = 'cv-btn';
    const fr = freeRespecIn();
    rs.textContent = fr === 0 ? '♻️ 重置（本周免费）' : `♻️ 重置（${respecCost()} 🌰，${fr} 天后免费）`;
    rs.onclick = respec; acts.appendChild(rs);

    // 画布
    const wrap = document.createElement('div'); wrap.className = 'talents-wrap'; root.appendChild(wrap);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'talents-svg' }, wrap);
    const defs = el('defs', {}, svg);
    for (const b of BRANCHES) {
      const g = el('radialGradient', { id: 'tg_' + b.id }, defs);
      el('stop', { offset: '0%', 'stop-color': '#fff' }, g);
      el('stop', { offset: '100%', 'stop-color': b.color }, g);
    }
    const gl = el('filter', { id: 'tglow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: 4 }, gl);

    BRANCHES.forEach((b, i) => {
      const x0 = i * COLW;
      el('rect', { x: x0 + 6, y: 6, width: COLW - 12, height: H - 12, rx: 22, fill: hx(b.color, 0.1), stroke: hx(b.color, 0.35), 'stroke-width': 2 }, svg);
      const nOwned = b.nodes.filter((n) => has(n[0])).length;
      el('text', { x: x0 + COLW / 2, y: 38, 'text-anchor': 'middle', 'font-size': 24 }, svg, b.icon);
      el('text', { x: x0 + COLW / 2, y: 58, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: b.color, style: 'filter:brightness(.75)' }, svg, `${b.name}  ${nOwned}/${b.nodes.length}`);
    });
    // 连线
    for (const id in NODES) {
      const n = NODES[id], p = pos(n);
      for (const r of n.req) {
        const q = pos(NODES[r]), own = has(id) || (has(r) && has(id)), act = has(r);
        const my = (p.y + q.y) / 2;
        el('path', { d: `M${q.x},${q.y} C${q.x},${my} ${p.x},${my} ${p.x},${p.y}`, fill: 'none',
          stroke: has(id) ? n.br.color : act ? hx(n.br.color, 0.75) : '#c9bfae', 'stroke-width': has(id) ? 5 : 3, 'stroke-linecap': 'round',
          'stroke-dasharray': act ? '' : '2 7', opacity: own || act ? 1 : 0.8 }, svg);
      }
    }
    // 节点
    for (const id in NODES) {
      const n = NODES[id], p = pos(n), c = n.br.color;
      const owned = has(id), avail = canLearn(id), reach = !owned && unlocked(id);
      const g = el('g', { class: 'talents-node' + (sel === id ? ' sel' : ''), transform: `translate(${p.x},${p.y})`, style: 'cursor:pointer' }, svg);
      if (owned) el('circle', { r: 30, fill: c, opacity: 0.45, filter: 'url(#tglow)' }, g);
      if (avail) el('circle', { r: 28, fill: 'none', stroke: c, 'stroke-width': 3, class: 'talents-pulse' }, g);
      if (sel === id) el('circle', { r: 31, fill: 'none', stroke: '#6b4a26', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
      el('circle', { r: 23, fill: owned ? `url(#tg_${n.br.id})` : reach ? '#fffaf0' : '#e9e2d4', stroke: owned ? '#fff' : reach ? c : '#bdb3a0', 'stroke-width': owned ? 4 : 3 }, g);
      if (owned) el('circle', { r: 23, fill: 'none', stroke: c, 'stroke-width': 2 }, g);
      el('text', { y: 8, 'text-anchor': 'middle', 'font-size': 22, opacity: owned || reach ? 1 : 0.4 }, g, n.icon);
      if (!owned) {
        el('circle', { cx: 18, cy: 18, r: 10, fill: avail ? c : reach ? '#a99b83' : '#c9bfae', stroke: '#fff', 'stroke-width': 2 }, g);
        el('text', { x: 18, y: 22.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#fff' }, g, n.cost);
      }
      el('text', { y: 44, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: owned ? '#4a3418' : reach ? '#6b5a42' : '#a99b83' }, g, n.name);
      if (!owned && !reach) el('text', { x: -18, y: -12, 'text-anchor': 'middle', 'font-size': 12 }, g, '🔒');
      g.addEventListener('mouseenter', () => showDetail(id, false));
      g.addEventListener('click', () => { sel = id; showDetail(id, true); body.querySelectorAll('.talents-node.sel').forEach((x) => x.classList.remove('sel')); g.classList.add('sel'); });
      g.addEventListener('dblclick', () => learn(id));
    }

    // 详情
    const card = document.createElement('div'); card.className = 'cv-card talents-detail'; root.appendChild(card);
    function showDetail(id, pinned) {
      if (!pinned && sel && sel !== id) id = sel;
      if (!id) { card.innerHTML = '<div class="cv-muted">悬停或点按一个节点查看详情；点亮后立即生效。</div>'; return; }
      const n = NODES[id], owned = has(id), avail = canLearn(id);
      const reqs = n.req.map((r) => `<span class="talents-req ${has(r) ? 'ok' : ''}">${NODES[r].icon}${NODES[r].name}</span>`).join('');
      card.innerHTML = `<div class="talents-dh"><span class="talents-di" style="background:${n.br.color}">${n.icon}</span>
        <div><b>${n.name}</b> <span class="cv-muted">· ${n.br.name} · 消耗 ${n.cost} 点</span><div>${n.desc}</div>
        ${reqs ? `<div class="talents-reqs cv-muted">前置：${reqs}</div>` : ''}</div></div>`;
      const b = document.createElement('button'); b.className = 'cv-btn primary talents-learn';
      b.textContent = owned ? '✔ 已点亮' : avail ? `点亮（${n.cost} 点）` : !unlocked(id) ? '需先点亮前置' : '天赋点不足';
      b.disabled = !avail; b.onclick = () => learn(id);
      card.querySelector('.talents-dh').appendChild(b);
    }
    showDetail(sel, !!sel);

    // 拖动平移
    let drag = null;
    wrap.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.target.closest('.talents-node')) { drag = { x: e.clientX, y: e.clientY, l: wrap.scrollLeft, t: wrap.scrollTop }; wrap.setPointerCapture(e.pointerId); wrap.classList.add('drag'); } });
    wrap.addEventListener('pointermove', (e) => { if (drag) { wrap.scrollLeft = drag.l - (e.clientX - drag.x); wrap.scrollTop = drag.t - (e.clientY - drag.y); } });
    const end = () => { drag = null; wrap.classList.remove('drag'); };
    wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
    wrap.scrollLeft = scroll.l; wrap.scrollTop = scroll.t;
  }

  ui()?.addStyle?.(`
    .talents-root{display:flex;flex-direction:column;gap:10px}
    .talents-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
    .talents-pts{display:flex;align-items:baseline;gap:6px;background:linear-gradient(135deg,#ffe9a8,#ffd070);border:2px solid #f0b94a;border-radius:16px;padding:4px 14px;color:#6b4a10}
    .talents-pts b{font-size:26px}.talents-pts span{font-size:12px}
    .talents-hint{flex:1;min-width:160px;font-size:12px}
    .talents-acts{display:flex;gap:8px;flex-wrap:wrap}
    .talents-wrap{overflow:auto;max-height:min(54vh,520px);border-radius:18px;background:linear-gradient(#fdf6e6,#f6ead0);border:2px solid #e8d4a8;cursor:grab;-webkit-overflow-scrolling:touch}
    .talents-wrap.drag{cursor:grabbing}
    .talents-svg{display:block;user-select:none;-webkit-user-select:none;font-family:inherit}
    .talents-node:hover circle:nth-last-of-type(n+2){filter:brightness(1.05)}
    .talents-pulse{animation:talentsPulse 1.6s ease-in-out infinite;transform-origin:center;transform-box:fill-box}
    @keyframes talentsPulse{0%,100%{opacity:.35;transform:scale(.96)}50%{opacity:1;transform:scale(1.08)}}
    .talents-detail{min-height:64px}
    .talents-dh{display:flex;align-items:center;gap:12px}
    .talents-dh>div{flex:1}
    .talents-di{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:24px;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.2);flex:none}
    .talents-req{display:inline-block;margin-right:8px;opacity:.65}.talents-req.ok{opacity:1;color:#3d8a35;font-weight:600}
    .talents-trav{grid-template-columns:repeat(auto-fill,minmax(110px,1fr))}
  `);
}
