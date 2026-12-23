// 啾啾谷 — workshop: 8 processing stations on the farm (crafting chains) + the delivery order board in town.
// Original content. State lives in game.mod('workshop').
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const fmtMin = m => m >= 60 ? (Math.round(m / 6) / 10) + ' 小时' : Math.round(m) + ' 分钟';
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];

// ---------------- stations ----------------
const STATIONS = [
  { id: 'mill', name: '风车磨坊', icon: '🌬️', desc: '把谷物、豆类和坚果磨成细粉。', up: [300, 800, 2000] },
  { id: 'press', name: '榨汁榨油机', icon: '🫒', desc: '压出香喷喷的油、汁和酱。', up: [300, 800, 2000] },
  { id: 'jam', name: '铜皮果酱锅', icon: '🍯', desc: '咕嘟咕嘟熬出甜甜的酱。', up: [300, 800, 2000] },
  { id: 'rack', name: '晾晒架', icon: '🧺', desc: '让阳光和风替你把食材做成干货。', up: [250, 700, 1800] },
  { id: 'smoker', name: '烟熏小屋', icon: '💨', desc: '用煤块慢慢熏出一股烟火气。', up: [350, 900, 2200] },
  { id: 'loom', name: '木纺织机', icon: '🧵', desc: '羊毛纺成线，线织成布，布缝成好物。', up: [400, 1000, 2400] },
  { id: 'kiln', name: '砖砌窑炉', icon: '🏺', desc: '烧陶、炼锭、吹玻璃，样样都行。', up: [450, 1100, 2600] },
  { id: 'oven', name: '石拱烤炉', icon: '🥖', desc: '把粉和酱烤成热腾腾的点心。', up: [350, 900, 2200] },
];
const ST = Object.fromEntries(STATIONS.map(s => [s.id, s]));
const MAXLV = 4;
const speedOf = lv => 1 - 0.15 * (lv - 1);     // time factor
const slotsOf = lv => 1 + lv;                   // queue length

// ---------------- own items: [id, name, icon, cat, desc] (sell computed at init from inputs) ----------------
const ITEMS = [
  ['wk_cornmeal', '玉米粉', '🌽', 'food', '磨得金黄细腻的玉米粉。'],
  ['wk_starch', '土豆淀粉', '🥔', 'food', '雪白的淀粉，勾芡很好用。'],
  ['wk_chestnut_flour', '栗子粉', '🌰', 'food', '带着坚果香气的栗子粉。'],
  ['wk_bean_paste', '豌豆泥', '🫛', 'food', '绵密的豌豆泥。'],
  ['wk_sun_oil', '葵花籽油', '🫒', 'food', '澄黄清亮的压榨油。'],
  ['wk_berry_juice', '莓果汁', '🧃', 'food', '酸甜的鲜榨莓果汁。'],
  ['wk_tomato_sauce', '番茄酱', '🥫', 'food', '浓郁的红色酱汁。'],
  ['wk_chili_oil', '红亮辣油', '🌶️', 'food', '香辣红亮，拌什么都好吃。'],
  ['wk_melon_juice', '清凉瓜汁', '🍹', 'food', '夏天的味道。'],
  ['wk_jam_straw', '草莓酱', '🍓', 'food', '一罐甜甜的草莓酱。'],
  ['wk_jam_blue', '蓝莓酱', '🫐', 'food', '紫莹莹的蓝莓酱。'],
  ['wk_pumpkin_butter', '南瓜酱', '🎃', 'food', '暖黄色、涂面包超配。'],
  ['wk_wild_jam', '野莓酱', '🍇', 'food', '森林里的酸甜小罐头。'],
  ['wk_honey_tea', '薄荷蜜茶', '🍵', 'food', '清凉微甜，喝完神清气爽。'],
  ['wk_dried_mushroom', '干蘑菇', '🍄', 'food', '风干后香味更浓。'],
  ['wk_herb_bundle', '香草束', '🌿', 'food', '倒挂晾干的香草束。'],
  ['wk_dried_fish', '小鱼干', '🐟', 'food', '耐放又鲜香。'],
  ['wk_dried_berry', '浆果干', '🍒', 'food', '嚼劲十足的果干。'],
  ['wk_potpourri', '花草香包', '💐', 'misc', '挂在小窝里，香香的。适合送礼。'],
  ['wk_smoked_fish', '烟熏鱼', '🍢', 'food', '木炭熏出的深色鱼肉。'],
  ['wk_smoked_egg', '茶香熏蛋', '🥚', 'food', '蛋白紧实，蛋黄流心。'],
  ['wk_spicy_jerky', '香辣鱼脯', '🔥', 'food', '又香又辣，停不下来。'],
  ['wk_wool_yarn', '云朵毛线', '🧶', 'misc', '软软蓬蓬的毛线球。'],
  ['wk_cloth', '亚麻软布', '🧻', 'misc', '织得平整的布料。'],
  ['wk_scarf', '暖暖围巾', '🧣', 'cloth', '针脚细密的手织围巾。适合送礼。'],
  ['wk_cushion', '云朵抱枕', '🛋️', 'furniture', '软得想一头扎进去。'],
  ['wk_rug', '手织圆地毯', '🟤', 'furniture', '铺在小窝里很温暖。'],
  ['wk_clay_tile', '陶砖', '🧱', 'misc', '窑里烧出来的陶砖。'],
  ['wk_copper_ingot', '铜锭', '🟧', 'ore', '澄亮的铜锭。'],
  ['wk_silver_ingot', '银锭', '⚪', 'ore', '沉甸甸的银锭。'],
  ['wk_glass', '吹制玻璃瓶', '🍾', 'misc', '透亮的小玻璃瓶。'],
  ['wk_vase', '彩釉花瓶', '🏺', 'furniture', '插上蓝铃花刚刚好。'],
  ['wk_lamp', '铜框玻璃灯', '🏮', 'furniture', '暖光摇曳的小灯。'],
  ['wk_amber_charm', '琥珀挂坠', '📿', 'misc', '一枚会发光的挂坠。适合送礼。'],
  ['wk_cornbread', '玉米面包', '🍞', 'food', '金黄松软。'],
  ['wk_fruit_pie', '果酱派', '🥧', 'food', '酥皮里满是果酱。'],
  ['wk_honey_cookie', '蜜糖饼干', '🍪', 'food', '酥酥脆脆，满满蜂蜜香。'],
  ['wk_pumpkin_cake', '南瓜蛋糕', '🍰', 'food', '松软香甜的节日点心。'],
  ['wk_golden_loaf', '金穗大面包', '🥖', 'food', '整个村子都能闻到的香味。'],
];

// recipe: [station, outId, outN, [[spec, n]...], minutes, xp]   spec = item id or 'cat:crop'
const RECIPES_RAW = [
  ['mill', 'wk_cornmeal', 2, [['crop_corn', 2]], 30, 6],
  ['mill', 'wk_starch', 2, [['crop_potato', 3]], 30, 5],
  ['mill', 'wk_chestnut_flour', 1, [['nut_chestnut', 3]], 25, 4],
  ['mill', 'wk_bean_paste', 1, [['crop_pea', 3]], 35, 5],
  ['press', 'wk_sun_oil', 1, [['crop_sunflower', 1]], 45, 8],
  ['press', 'wk_berry_juice', 1, [['crop_blueberry', 2]], 30, 6],
  ['press', 'wk_tomato_sauce', 1, [['crop_tomato', 3]], 40, 6],
  ['press', 'wk_melon_juice', 2, [['crop_melon', 1]], 40, 8],
  ['press', 'wk_chili_oil', 1, [['crop_chili', 2], ['wk_sun_oil', 1]], 50, 10],
  ['jam', 'wk_jam_straw', 1, [['crop_strawberry', 3], ['rest_sugar', 1]], 45, 7],
  ['jam', 'wk_jam_blue', 1, [['crop_blueberry', 3], ['rest_sugar', 1]], 50, 8],
  ['jam', 'wk_pumpkin_butter', 1, [['crop_pumpkin', 1], ['rest_sugar', 1]], 60, 10],
  ['jam', 'wk_wild_jam', 1, [['berry_wild', 4], ['rest_sugar', 1]], 40, 6],
  ['jam', 'wk_honey_tea', 1, [['forest_honey', 1], ['herb_mint', 2]], 35, 8],
  ['rack', 'wk_dried_mushroom', 2, [['mushroom_brown', 3]], 60, 5],
  ['rack', 'wk_herb_bundle', 1, [['herb_mint', 3]], 45, 4],
  ['rack', 'wk_dried_fish', 2, [['cat:fish', 2]], 90, 7],
  ['rack', 'wk_dried_berry', 2, [['crop_strawberry', 3]], 70, 6],
  ['rack', 'wk_potpourri', 1, [['flower_bluebell', 2], ['wk_herb_bundle', 1]], 50, 9],
  ['smoker', 'wk_smoked_fish', 1, [['cat:fish', 2], ['ore_coal', 1]], 80, 9],
  ['smoker', 'wk_smoked_egg', 3, [['prod_egg', 3], ['ore_coal', 1]], 60, 8],
  ['smoker', 'wk_spicy_jerky', 1, [['wk_dried_fish', 2], ['wk_chili_oil', 1]], 70, 14],
  ['loom', 'wk_wool_yarn', 2, [['prod_wool', 1]], 40, 6],
  ['loom', 'wk_cloth', 1, [['wk_wool_yarn', 2], ['herb_mint', 1]], 60, 9],
  ['loom', 'wk_scarf', 1, [['wk_wool_yarn', 3]], 90, 12],
  ['loom', 'wk_cushion', 1, [['wk_cloth', 2], ['prod_wool', 1]], 120, 16],
  ['loom', 'wk_rug', 1, [['wk_cloth', 3], ['wk_wool_yarn', 2]], 180, 22],
  ['kiln', 'wk_clay_tile', 2, [['ore_stone', 3], ['ore_coal', 1]], 50, 6],
  ['kiln', 'wk_copper_ingot', 1, [['ore_copper', 2], ['ore_coal', 1]], 70, 9],
  ['kiln', 'wk_silver_ingot', 1, [['ore_silver', 2], ['ore_coal', 1]], 100, 14],
  ['kiln', 'wk_glass', 1, [['shell_spiral', 3], ['ore_coal', 1]], 60, 9],
  ['kiln', 'wk_vase', 1, [['wk_clay_tile', 2], ['flower_bluebell', 1]], 90, 14],
  ['kiln', 'wk_lamp', 1, [['wk_copper_ingot', 2], ['wk_glass', 1]], 140, 20],
  ['kiln', 'wk_amber_charm', 1, [['gem_amber', 1], ['wk_silver_ingot', 1]], 160, 24],
  ['oven', 'wk_cornbread', 2, [['wk_cornmeal', 2], ['prod_egg', 1]], 45, 8],
  ['oven', 'wk_fruit_pie', 1, [['rest_flour', 2], ['wk_jam_straw', 1]], 70, 12],
  ['oven', 'wk_honey_cookie', 3, [['rest_flour', 1], ['forest_honey', 1], ['rest_milk', 1]], 50, 10],
  ['oven', 'wk_pumpkin_cake', 1, [['rest_flour', 2], ['wk_pumpkin_butter', 1], ['prod_egg', 1]], 90, 16],
  ['oven', 'wk_golden_loaf', 1, [['wk_cornbread', 2], ['wk_honey_tea', 1]], 120, 20],
];

const RARE_MATS = ['pearl', 'coral_piece', 'gem_amber', 'gem_sky', 'ore_silver', 'forest_honey', 'forest_feather', 'mushroom_glow', 'flower_moon', 'wk_silver_ingot'];
const TIERS = [
  { name: '普通', color: '#8fb36a', mult: 1.0, days: [2, 4] },
  { name: '精致', color: '#4c9bd6', mult: 1.35, days: [2, 4] },
  { name: '珍品', color: '#a86bd6', mult: 1.8, days: [3, 5] },
  { name: '传说', color: '#e8a22b', mult: 2.5, days: [4, 6] },
];

export default function install(game) {
  const M = () => game.mod('workshop', { st: {}, orders: [], orderDay: 0, streak: 0, best: 0, done: 0, oid: 1, placed: null, seen: 0 });
  const sfx = n => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const def = id => game.items.get(id);
  const nameOf = id => { const d = def(id); return d ? `${d.icon || ''}${d.name}` : id; };
  let RECIPES = [];                         // validated recipes
  const RBY = {};
  let rareOk = [];

  for (const [id, name, icon, cat, desc] of ITEMS) game.items.define({ id, name, icon, cat, buy: null, sell: 10, shop: null, desc });

  // ---------- recipe validation & pricing ----------
  const catItems = c => game.items.all().filter(d => d.cat === c && d.sell);
  function specValue(spec) {
    if (spec.startsWith('cat:')) { const a = catItems(spec.slice(4)).map(d => d.sell).sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) * 0.25)] : 0; }
    return def(spec)?.sell || 0;
  }
  const specOk = spec => spec.startsWith('cat:') ? catItems(spec.slice(4)).length > 0 : !!def(spec);
  function buildRecipes() {
    RECIPES = [];
    for (const [st, out, n, ins, min, xp] of RECIPES_RAW) {
      if (!ins.every(([s]) => specOk(s) && (!s.startsWith('wk_') || RBY[s] || true))) continue;
      const r = { id: 'r_' + out, st, out, n, ins, min, xp };
      // price: output worth clearly more than the inputs
      const value = ins.reduce((a, [s, k]) => a + specValue(s) * k, 0);
      const d = def(out);
      if (d) d.sell = Math.max(5, Math.ceil(value * 1.45 / n / 5) * 5);
      RBY[r.id] = r; RECIPES.push(r);
    }
  }
  // chains need specs from earlier recipes: validate in order, wk_ inputs are valid only if their recipe survived
  function validate() {
    const have = new Set(); const okR = [];
    for (const row of RECIPES_RAW) {
      const [, out, , ins] = row;
      if (ins.every(([s]) => s.startsWith('wk_') ? have.has(s) : specOk(s))) { okR.push(row); have.add(out); }
    }
    RECIPES_RAW.length = 0; RECIPES_RAW.push(...okR);
  }

  // ---------- station state ----------
  const S = id => { const m = M(); return m.st[id] || (m.st[id] = { lv: 1, q: [], t0: 0, out: {} }); };
  function settle(sid) {            // finish whatever completed (also while away)
    const s = S(sid), now = game.now(); let got = 0;
    while (s.q.length) {
      const j = s.q[0], r = RBY[j.r];
      if (!r) { s.q.shift(); continue; }
      const dur = r.min * speedOf(s.lv);
      if (!s.t0) s.t0 = now;
      if (s.t0 + dur > now) break;
      s.t0 = s.t0 + dur; s.q.shift();
      s.out[r.out] = (s.out[r.out] || 0) + r.n; got++;
      game.addXp?.(r.xp);
      game.emit('craft:done', { id: r.id, n: r.n });
      if (!s.q.length) s.t0 = 0;
      notifyDone(sid, r);
    }
    return got;
  }
  function notifyDone(sid, r) { if (panelOpen()) return; toast(`${ST[sid].name}：${nameOf(r.out)} ×${r.n} 做好了`, ST[sid].icon); sfx('pop'); }
  const readyCount = () => STATIONS.reduce((a, s) => a + Object.values(S(s.id).out).reduce((x, y) => x + y, 0), 0);
  function collect(sid) {
    const s = S(sid); let n = 0;
    for (const [id, k] of Object.entries(s.out)) { game.inv.add(id, k); n += k; }
    s.out = {}; if (n) { sfx('coin'); game.save?.(); }
    return n;
  }
  function have(spec, k) {
    if (spec.startsWith('cat:')) { const c = spec.slice(4); return game.inv.list().filter(e => e.def?.cat === c).reduce((a, e) => a + e.count, 0) >= k; }
    return game.inv.has(spec, k);
  }
  function take(spec, k) {
    if (!spec.startsWith('cat:')) return game.inv.remove(spec, k);
    const c = spec.slice(4);
    const list = game.inv.list().filter(e => e.def?.cat === c).sort((a, b) => (a.def.sell || 0) - (b.def.sell || 0));
    for (const e of list) { if (k <= 0) break; const t = Math.min(k, e.count); game.inv.remove(e.id, t); k -= t; }
    return k <= 0;
  }
  function enqueue(sid, rid) {
    const s = S(sid), r = RBY[rid]; settle(sid);
    if (s.q.length >= slotsOf(s.lv)) { toast('队列满了，先等一等或升级工位'); sfx('fail'); return false; }
    if (!r.ins.every(([sp, k]) => have(sp, k))) { toast('材料不够'); sfx('fail'); return false; }
    for (const [sp, k] of r.ins) take(sp, k);
    if (!s.q.length) s.t0 = game.now();
    s.q.push({ r: rid });
    game.emit('craft:start', { id: rid });
    sfx('plant'); game.save?.(); return true;
  }
  function upgrade(sid) {
    const s = S(sid); settle(sid);
    if (s.lv >= MAXLV) return;
    const cost = ST[sid].up[s.lv - 1];
    if (!game.coins.spend(cost)) { toast('松果不够'); sfx('fail'); return; }
    // keep the progress of the current job proportionally when speed changes
    if (s.q.length) { const r = RBY[s.q[0].r]; const frac = Math.min(1, (game.now() - s.t0) / (r.min * speedOf(s.lv))); s.lv++; s.t0 = game.now() - frac * r.min * speedOf(s.lv); } else s.lv++;
    sfx('levelup'); toast(`${ST[sid].name} 升到 ${s.lv} 级：更快、队列 ${slotsOf(s.lv)} 格`, '⬆️'); game.save?.();
  }
  const progress = sid => {
    const s = S(sid); if (!s.q.length) return 0; const r = RBY[s.q[0].r]; if (!r) return 0;
    return Math.max(0, Math.min(1, (game.now() - s.t0) / (r.min * speedOf(s.lv))));
  };

  // ---------- panel ----------
  let panel = null, sel = 'mill', tickTimer = null, ordersTab = false;
  const panelOpen = () => !!panel && !!document.querySelector('.wk-root');
  function openWorkshop(sid) {
    if (sid) sel = sid;
    if (!game.ui?.openPanel) return;
    panel = game.ui.openPanel({
      id: 'workshop', title: '🛠️ 啾啾工坊', width: 720,
      render(body) { body.innerHTML = ''; drawPanel(body); },
      onClose() { clearInterval(tickTimer); tickTimer = null; panel = null; },
    });
    clearInterval(tickTimer);
    tickTimer = setInterval(() => { if (!panel) return; STATIONS.forEach(s => settle(s.id)); tickBars(); }, 700);
  }
  const rerender = () => panel?.refresh?.();
  function tickBars() {
    const root = document.querySelector('.wk-root'); if (!root) return;
    for (const s of STATIONS) {
      const p = progress(s.id), q = S(s.id);
      const b = root.querySelector(`[data-bar="${s.id}"]`); if (b) b.style.width = Math.round(p * 100) + '%';
      const b2 = root.querySelector(`[data-big="${s.id}"]`); if (b2) b2.style.width = Math.round(p * 100) + '%';
      const t = root.querySelector(`[data-left="${s.id}"]`);
      if (t && q.q.length) { const r = RBY[q.q[0].r]; const left = Math.max(0, r.min * speedOf(q.lv) - (game.now() - q.t0)); t.textContent = `${nameOf(r.out)} 还需 ${fmtMin(left)}`; }
      const done = Object.values(q.out).reduce((a, b) => a + b, 0), pill = root.querySelector(`[data-ready="${s.id}"]`);
      if (pill && Number(pill.dataset.n || 0) !== done + q.q.length * 1000) rerender();
    }
  }
  function drawPanel(body) {
    const root = el('div', 'wk-root'); body.appendChild(root);
    STATIONS.forEach(s => settle(s.id));
    const tabs = el('div', 'cv-tabs');
    const t1 = el('button', 'cv-tab' + (!ordersTab ? ' active' : ''), '🛠️ 工位'), t2 = el('button', 'cv-tab' + (ordersTab ? ' active' : ''), '📮 订单板');
    t1.onclick = () => { ordersTab = false; rerender(); }; t2.onclick = () => { ordersTab = true; rerender(); };
    tabs.append(t1, t2); root.appendChild(tabs);
    if (ordersTab) { drawOrders(root); return; }
    const top = el('div', 'wk-top');
    const all = el('button', 'cv-btn primary', `📦 全部收取（${readyCount()}）`);
    all.onclick = () => { let n = 0; STATIONS.forEach(s => { n += collect(s.id); }); if (n) toast(`收取了 ${n} 件成品`, '📦'); else toast('暂时没有可收的成品'); rerender(); };
    top.append(el('span', 'cv-muted', '工位在你离开时也会继续运转。'), all); root.appendChild(top);
    const grid = el('div', 'wk-grid');
    for (const s of STATIONS) {
      const q = S(s.id), done = Object.values(q.out).reduce((a, b) => a + b, 0);
      const card = el('div', 'wk-st' + (sel === s.id ? ' sel' : '')); card.onclick = () => { sel = s.id; rerender(); };
      const h = el('div', 'wk-sth'); h.append(el('span', 'wk-ico', s.icon), el('b', '', s.name), el('span', 'wk-lv', 'Lv' + q.lv));
      const bar = el('div', 'cv-bar'); const i = el('i'); i.dataset.bar = s.id; i.style.width = Math.round(progress(s.id) * 100) + '%'; bar.appendChild(i);
      const info = el('div', 'wk-info cv-muted', q.q.length ? '' : '空闲'); info.dataset.left = s.id;
      const pill = el('div', 'wk-pill', done ? `✅ 可收 ${done}` : `队列 ${q.q.length}/${slotsOf(q.lv)}`); pill.dataset.ready = s.id; pill.dataset.n = String(done + q.q.length * 1000);
      card.append(h, bar, info, pill); grid.appendChild(card);
    }
    root.appendChild(grid);
    drawStation(root, sel);
    tickBars();
  }
  function drawStation(root, sid) {
    const s = ST[sid], q = S(sid), box = el('div', 'cv-card wk-detail');
    const hd = el('div', 'wk-dh'); hd.append(el('b', '', `${s.icon} ${s.name}`), el('span', 'cv-muted', ` ${s.desc} 速度 ×${(1 / speedOf(q.lv)).toFixed(2)}，队列 ${slotsOf(q.lv)} 格`));
    const btns = el('div', 'wk-btns');
    const col = el('button', 'cv-btn', '收取'); col.onclick = () => { const n = collect(sid); if (n) toast(`收取了 ${n} 件成品`, s.icon); rerender(); };
    btns.appendChild(col);
    if (q.lv < MAXLV) { const u = el('button', 'cv-btn', `升级 ${s.up[q.lv - 1]}🌰`); u.onclick = () => { upgrade(sid); rerender(); }; btns.appendChild(u); } else btns.appendChild(el('span', 'cv-muted', '已满级'));
    hd.appendChild(btns); box.appendChild(hd);
    if (q.q.length) {
      const qs = el('div', 'wk-queue');
      q.q.forEach((j, k) => { const r = RBY[j.r]; const c = el('span', 'wk-qi' + (k === 0 ? ' now' : ''), `${def(r.out)?.icon || '?'}×${r.n}`); c.title = def(r.out)?.name || ''; qs.appendChild(c); });
      const big = el('div', 'cv-bar'); const bi = el('i'); bi.dataset.big = sid; bi.style.width = Math.round(progress(sid) * 100) + '%'; big.appendChild(bi);
      box.append(qs, big);
    }
    const dn = Object.entries(q.out); if (dn.length) box.appendChild(el('div', 'wk-done', '✅ 成品：' + dn.map(([id, k]) => `${nameOf(id)}×${k}`).join('　')));
    const list = el('div', 'wk-recipes');
    for (const r of RECIPES.filter(x => x.st === sid)) {
      const d = def(r.out), ok = r.ins.every(([sp, k]) => have(sp, k));
      const row = el('div', 'wk-r' + (ok ? '' : ' no'));
      const ing = r.ins.map(([sp, k]) => { const nm = sp.startsWith('cat:') ? ({ fish: '🐟任意鱼', crop: '🥕任意作物', forage: '🍄任意野味' }[sp.slice(4)] || sp) : nameOf(sp); return `${nm}×${k}`; }).join(' + ');
      const info = el('div', 'wk-rinfo'); info.append(el('b', '', `${d?.icon || ''} ${d?.name || r.out} ×${r.n}`), el('div', 'cv-muted', `${ing}　⏱${fmtMin(r.min * speedOf(q.lv))}　💰${d?.sell || 0}/个`));
      const b = el('button', 'cv-btn' + (ok ? ' primary' : ''), '制作'); b.onclick = e => { e.stopPropagation(); if (enqueue(sid, r.id)) rerender(); };
      row.append(info, b); list.appendChild(row);
    }
    box.appendChild(list); root.appendChild(box);
  }

  // ---------- orders ----------
  const lvl = () => game.state.level || 1;
  function orderPool(maxVal) {
    const out = [];
    for (const d of game.items.all()) {
      if (!d.sell || d.sell > maxVal || d.sell < 8) continue;
      if (!(['crop', 'fish', 'forage', 'food', 'ore', 'bug'].includes(d.cat) || d.id.startsWith('wk_') || d.id.startsWith('dish_') || d.id.startsWith('prod_'))) continue;
      if (d.id.startsWith('wk_') && lvl() < 3) continue;
      out.push(d);
    }
    return out;
  }
  function makeOrder() {
    const L = lvl();
    const roll = Math.random();
    const tier = roll < 0.05 + Math.min(0.1, L * 0.006) ? 3 : roll < 0.22 + Math.min(0.2, L * 0.01) ? 2 : roll < 0.55 ? 1 : 0;
    const T = TIERS[tier];
    const budget = (80 + L * 38) * T.mult * (0.8 + Math.random() * 0.5);
    const pool = orderPool(Math.max(60, budget * 0.9));
    if (!pool.length) return null;
    const want = tier >= 2 ? 3 : 1 + rnd(3), need = [], used = new Set(); let val = 0;
    for (let k = 0; k < want && val < budget * 0.9; k++) {
      const c = pick(pool); if (used.has(c.id)) continue;
      const room = Math.max(1, Math.floor((budget - val) / c.sell));
      const n = Math.max(1, Math.min(room, c.sell < 40 ? 1 + rnd(4) : 1 + rnd(2)));
      used.add(c.id); need.push([c.id, n]); val += c.sell * n;
    }
    if (!need.length) return null;
    const coins = Math.round(val * (1.25 + tier * 0.12) / 5) * 5, xp = Math.max(4, Math.round(val / 9));
    const items = {};
    if (tier >= 2 && rareOk.length && Math.random() < 0.55) items[pick(rareOk)] = 1;
    if (tier === 3 && rareOk.length) items[pick(rareOk)] = (items[pick(rareOk)] || 0) + 1;
    const m = M(), day = game.state.time.day, span = T.days;
    return { id: m.oid++, tier, need, coins, xp, items, dl: day + span[0] + rnd(span[1] - span[0] + 1), from: pick(['小麦穗', '圆圆', '阿栗', '柚子', '雾灰', '桃桃', '栗仔', '豆包']) };
  }
  function refreshOrders(force) {
    const m = M(), day = game.state.time.day;
    if (m.orderDay === day && !force) return;
    const exp = m.orders.filter(o => o.dl < day);
    if (exp.length) { m.streak = 0; toast(`有 ${exp.length} 张订单过期了，连续完成清零`, '⌛'); }
    m.orders = m.orders.filter(o => o.dl >= day);
    const target = 4 + (lvl() >= 6 ? 1 : 0) + (lvl() >= 14 ? 1 : 0);
    let guard = 0;
    while (m.orders.length < target && guard++ < 30) { const o = makeOrder(); if (o) m.orders.push(o); }
    m.orderDay = day; refreshBadge(); game.save?.();
  }
  const streakBonus = s => Math.min(0.5, s * 0.05);
  const canDo = o => o.need.every(([id, n]) => game.inv.has(id, n));
  function deliver(o) {
    const m = M(); if (!canDo(o)) { toast('材料还不够'); sfx('fail'); return false; }
    for (const [id, n] of o.need) game.inv.remove(id, n);
    const bonus = streakBonus(m.streak), coins = Math.round(o.coins * (1 + bonus)), xp = Math.round(o.xp * (1 + bonus));
    game.coins.add(coins); game.addXp?.(xp);
    for (const [id, n] of Object.entries(o.items)) game.inv.add(id, n);
    m.streak++; m.best = Math.max(m.best, m.streak); m.done++;
    m.orders = m.orders.filter(x => x.id !== o.id);
    game.emit('order:complete', { id: 'order_' + o.id });
    sfx('success');
    toast(`订单完成！+${coins}🌰 +${xp}xp${bonus ? `（连续 ${m.streak} 单，加成 ${Math.round(bonus * 100)}%）` : ''}`, '📮');
    if (m.orders.length < 3) { const n = makeOrder(); if (n) m.orders.push(n); }
    refreshBadge(); game.save?.(); return true;
  }
  function drawOrders(root) {
    const m = M(); refreshOrders();
    const hd = el('div', 'wk-top');
    hd.append(el('span', '', `🔥 连续完成 ${m.streak} 单（加成 +${Math.round(streakBonus(m.streak) * 100)}%）　累计 ${m.done}　最高连击 ${m.best}`));
    root.appendChild(hd);
    const day = game.state.time.day;
    const list = el('div', 'wk-orders');
    for (const o of m.orders) {
      const T = TIERS[o.tier], ok = canDo(o), c = el('div', 'wk-o');
      c.style.borderColor = T.color;
      const top = el('div', 'wk-oh'); const tag = el('span', 'wk-tag', T.name); tag.style.background = T.color;
      const left = o.dl - day;
      top.append(tag, el('b', '', `${o.from} 的委托`), el('span', 'cv-muted', left <= 0 ? '今天截止！' : `剩 ${left} 天`));
      c.appendChild(top);
      const need = el('div', 'wk-need');
      for (const [id, n] of o.need) { const h = game.inv.count(id), s = el('span', 'wk-ni' + (h >= n ? ' ok' : ''), `${nameOf(id)} ${Math.min(h, n)}/${n}`); need.appendChild(s); }
      const rw = el('div', 'cv-muted', `奖励：${o.coins}🌰 · ${o.xp}xp` + Object.entries(o.items).map(([id, n]) => ` · ${nameOf(id)}×${n}`).join(''));
      const b = el('button', 'cv-btn' + (ok ? ' primary' : ''), ok ? '交付' : '材料不足'); b.disabled = !ok; b.onclick = () => { if (deliver(o)) rerender(); };
      c.append(need, rw, b); list.appendChild(c);
    }
    if (!m.orders.length) list.appendChild(el('div', 'cv-muted', '今天没有订单，明天再来看看。'));
    root.appendChild(list);
  }
  function openBoard() { ordersTab = true; refreshOrders(); openWorkshop(); }
  function refreshBadge() { const m = M(); game.ui?.setBadge?.('workshop', readyCount() + m.orders.filter(canDo).length); }

  // ---------- drawing ----------
  const shade = (c, k) => { const n = parseInt(c.slice(1), 16); const f = v => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
  function box3(c, x, y, w, h, col) {   // front-facing shaded box, base centre (x,y)
    c.fillStyle = col; c.fillRect(x - w / 2, y - h, w, h);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x - w / 2, y - h, w, 3);
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(x - w / 2, y - 4, w, 4); c.fillRect(x + w / 2 - 4, y - h, 4, h);
  }
  function roof(c, x, y, w, h, col) {
    c.fillStyle = col; c.beginPath(); c.moveTo(x - w / 2 - 4, y); c.lineTo(x, y - h); c.lineTo(x + w / 2 + 4, y); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + w / 2 + 4, y); c.lineTo(x, y); c.closePath(); c.fill();
  }
  function smoke(c, x, y, t, n = 3) {
    for (let i = 0; i < n; i++) { const ph = (t * 0.5 + i / n) % 1; c.globalAlpha = (1 - ph) * 0.45; c.fillStyle = '#e9e9ee'; c.beginPath(); c.arc(x + Math.sin(ph * 6 + i) * 4, y - ph * 26, 3 + ph * 5, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }
  const DRAW = {
    mill(c, x, y, t, w) {
      box3(c, x, y, 34, 26, '#c9b79a'); c.fillStyle = '#8a7a64'; for (let i = 0; i < 3; i++) c.fillRect(x - 15 + i * 11, y - 20 + (i % 2) * 8, 8, 4);
      box3(c, x, y - 26, 28, 18, '#d8c6a4'); roof(c, x, y - 44, 30, 16, '#b4473b');
      c.fillStyle = '#6a4a2a'; c.fillRect(x - 5, y - 14, 10, 14);
      const cx = x, cy = y - 36, a = t * (w ? 2.2 : 0.5);
      c.save(); c.translate(cx, cy + 4); c.rotate(a);
      for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.fillStyle = '#8a5e36'; c.fillRect(-1.5, 0, 3, 24); c.fillStyle = '#f4ead6'; c.fillRect(2, 4, 9, 18); c.strokeStyle = '#a58a60'; c.lineWidth = 1; c.strokeRect(2, 4, 9, 18); }
      c.restore(); c.fillStyle = '#5a3d22'; c.beginPath(); c.arc(cx, cy + 4, 3, 0, 7); c.fill();
    },
    press(c, x, y, t, w) {
      c.fillStyle = '#7a5230'; c.fillRect(x - 20, y - 8, 40, 8); c.fillStyle = '#a8794a'; c.fillRect(x - 20, y - 8, 40, 3);
      c.fillStyle = '#8a5e36'; c.fillRect(x - 18, y - 44, 6, 38); c.fillRect(x + 12, y - 44, 6, 38); c.fillRect(x - 20, y - 48, 40, 7);
      const dy = w ? Math.sin(t * 3) * 3 + 4 : 0;
      c.fillStyle = '#5d6169'; c.fillRect(x - 2.5, y - 56, 5, 24 + dy); c.fillStyle = '#888e98'; c.fillRect(x - 10, y - 34 + dy, 20, 5);
      c.fillStyle = '#6b4a2a'; c.fillRect(x - 14, y - 60, 28, 5);
      c.fillStyle = '#b97a3a'; c.beginPath(); c.ellipse(x, y - 16, 10, 8, 0, 0, 7); c.fill(); c.fillStyle = '#e3b04a'; c.fillRect(x - 6, y - 14, 12, 2);
      c.fillStyle = '#d6a232'; c.beginPath(); c.arc(x + 20, y - 4, 5, 0, 7); c.fill();
    },
    jam(c, x, y, t, w) {
      c.fillStyle = '#8f8a82'; for (let i = 0; i < 5; i++) c.fillRect(x - 17 + i * 7, y - 12 + (i % 2) * 2, 6, 12);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x - 17, y - 3, 35, 3);
      c.fillStyle = '#2a1a10'; c.fillRect(x - 9, y - 8, 18, 8);
      if (w) { for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#ffcf4a' : '#ff8a2a'; const fl = 4 + Math.sin(t * 9 + i * 2) * 2; c.beginPath(); c.ellipse(x - 5 + i * 5, y - 4, 2.5, fl, 0, 0, 7); c.fill(); } }
      const g = c.createLinearGradient(x - 18, 0, x + 18, 0); g.addColorStop(0, '#e5a35a'); g.addColorStop(.5, '#f6c68a'); g.addColorStop(1, '#b97a3a');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y - 24, 20, 14, 0, 0, 7); c.fill();
      c.fillStyle = w ? '#c8284a' : '#8a6a4a'; c.beginPath(); c.ellipse(x, y - 33, 17, 6, 0, 0, 7); c.fill();
      c.strokeStyle = '#8a5a2a'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - 33, 17, 6, 0, 0, 7); c.stroke();
      c.fillStyle = '#6a4a2a'; c.fillRect(x + 8, y - 48, 3, 20); c.beginPath(); c.arc(x + 9.5, y - 48, 4, 0, 7); c.fill();
      if (w) smoke(c, x, y - 36, t, 3);
    },
    rack(c, x, y, t, w) {
      c.strokeStyle = '#8a5e36'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 26, y); c.lineTo(x - 16, y - 46); c.moveTo(x + 26, y); c.lineTo(x + 16, y - 46); c.moveTo(x - 20, y - 40); c.lineTo(x + 20, y - 40); c.moveTo(x - 23, y - 22); c.lineTo(x + 23, y - 22); c.stroke();
      const sw = Math.sin(t * 1.6) * 1.5;
      const hang = (px, py, kind) => {
        c.strokeStyle = '#6a4a2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + sw * .4, py + 6); c.stroke();
        if (kind === 0) { c.fillStyle = '#6aa04a'; c.beginPath(); c.ellipse(px + sw * .5, py + 12, 3, 8, 0, 0, 7); c.fill(); }
        else if (kind === 1) { c.fillStyle = '#9fb6c9'; c.beginPath(); c.ellipse(px + sw * .5, py + 11, 3.5, 9, 0, 0, 7); c.fill(); c.fillStyle = '#e8eef5'; c.fillRect(px - 1 + sw * .5, py + 4, 2, 2); }
        else { c.fillStyle = '#a0522d'; c.beginPath(); c.arc(px + sw * .5, py + 9, 4.5, 0, 7); c.fill(); }
      };
      [-14, -4, 6, 14].forEach((dx, i) => hang(x + dx, y - 40, i % 3));
      [-16, -6, 5, 15].forEach((dx, i) => hang(x + dx, y - 22, (i + 1) % 3));
    },
    smoker(c, x, y, t, w) {
      box3(c, x, y, 38, 34, '#6e5a48'); c.fillStyle = 'rgba(0,0,0,.2)'; for (let i = 0; i < 5; i++) c.fillRect(x - 19, y - 30 + i * 7, 38, 1.5);
      roof(c, x, y - 34, 40, 18, '#4a3a30');
      c.fillStyle = '#2a1a10'; c.fillRect(x - 6, y - 18, 12, 18); c.fillStyle = w ? '#ff8a2a' : '#3a2a20'; c.fillRect(x - 4, y - 6, 8, 5);
      c.fillStyle = '#55504a'; c.fillRect(x + 8, y - 58, 8, 26); c.fillStyle = '#6a655e'; c.fillRect(x + 6, y - 60, 12, 4);
      if (w) smoke(c, x + 12, y - 60, t, 4);
    },
    loom(c, x, y, t, w) {
      c.fillStyle = '#8a5e36'; c.fillRect(x - 26, y - 6, 8, 6); c.fillRect(x + 18, y - 6, 8, 6);
      c.fillStyle = '#a8794a'; c.fillRect(x - 24, y - 52, 6, 48); c.fillRect(x + 18, y - 52, 6, 48); c.fillRect(x - 24, y - 54, 48, 6); c.fillRect(x - 24, y - 20, 48, 5);
      const cols = ['#e8b0c0', '#f2e2a0', '#a8d0e8', '#c8e0a8'];
      for (let i = 0; i < 9; i++) { c.strokeStyle = cols[i % 4]; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 18 + i * 4.5, y - 48); c.lineTo(x - 18 + i * 4.5, y - 20); c.stroke(); }
      const wy = y - 44 + (w ? (Math.sin(t * 2) * .5 + .5) * 18 : 12);
      for (let i = 0; i < 9; i++) { c.fillStyle = cols[(i + 1) % 4]; c.fillRect(x - 20, y - 20 + i * 0 - (i < 3 ? i : 0) * 0, 0, 0); }
      c.fillStyle = '#f4d8e0'; c.fillRect(x - 19, wy, 38, 3);
      c.fillStyle = '#e8c070'; c.fillRect(x - 19, y - 18, 38, 12); c.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < 6; i++) c.fillRect(x - 19, y - 17 + i * 2, 38, 1);
      c.fillStyle = '#d96a7a'; c.beginPath(); c.arc(x + 28, y - 6, 5, 0, 7); c.fill(); c.strokeStyle = '#a84a58'; c.stroke();
    },
    kiln(c, x, y, t, w) {
      c.fillStyle = '#9a5a3c'; c.beginPath(); c.moveTo(x - 24, y); c.lineTo(x - 24, y - 20); c.quadraticCurveTo(x, y - 62, x + 24, y - 20); c.lineTo(x + 24, y); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.moveTo(x + 6, y - 40); c.quadraticCurveTo(x + 18, y - 34, x + 24, y - 20); c.lineTo(x + 24, y); c.lineTo(x + 6, y); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(60,20,10,.35)'; c.lineWidth = 1;
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { c.strokeRect(x - 22 + i * 11 + (r % 2) * 5, y - 8 - r * 8, 11, 8); }
      c.fillStyle = '#1f120c'; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x - 9, y - 12); c.quadraticCurveTo(x, y - 22, x + 9, y - 12); c.lineTo(x + 9, y); c.fill();
      if (w) { const g = c.createRadialGradient(x, y - 6, 1, x, y - 6, 12); g.addColorStop(0, 'rgba(255,220,100,.95)'); g.addColorStop(1, 'rgba(255,100,20,0)'); c.fillStyle = g; c.fillRect(x - 12, y - 20, 24, 20); }
      c.fillStyle = '#6a4a3a'; c.fillRect(x - 3, y - 70, 7, 16);
      if (w) smoke(c, x, y - 70, t, 4);
      c.fillStyle = '#c8704a'; c.fillRect(x + 26, y - 10, 8, 10); c.fillStyle = '#d98a5a'; c.fillRect(x + 26, y - 10, 8, 3);
    },
    oven(c, x, y, t, w) {
      box3(c, x, y, 44, 26, '#b9825a'); c.strokeStyle = 'rgba(70,30,10,.3)'; c.lineWidth = 1; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) c.strokeRect(x - 22 + i * 9 + (r % 2) * 4, y - 24 + r * 8, 9, 8);
      c.fillStyle = '#c9946a'; c.beginPath(); c.moveTo(x - 22, y - 26); c.quadraticCurveTo(x, y - 62, x + 22, y - 26); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.moveTo(x + 4, y - 44); c.quadraticCurveTo(x + 16, y - 40, x + 22, y - 26); c.lineTo(x + 4, y - 26); c.fill();
      c.fillStyle = '#25140c'; c.beginPath(); c.moveTo(x - 12, y - 2); c.lineTo(x - 12, y - 14); c.quadraticCurveTo(x, y - 24, x + 12, y - 14); c.lineTo(x + 12, y - 2); c.fill();
      if (w) { c.fillStyle = `rgba(255,${150 + Math.sin(t * 8) * 40},40,.9)`; c.beginPath(); c.ellipse(x, y - 5, 8, 4 + Math.sin(t * 8), 0, 0, 7); c.fill(); }
      c.fillStyle = '#5a4034'; c.fillRect(x - 3, y - 70, 7, 12);
      if (w) smoke(c, x, y - 70, t, 3);
      c.fillStyle = '#e8b86a'; c.beginPath(); c.ellipse(x + 30, y - 6, 6, 3.5, 0, 0, 7); c.fill();
    },
  };
  function paintStation(c, sid, x, y, t) {
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + 1, 32, 8, 0, 0, 7); c.fill();
    const s = S(sid), working = s.q.length > 0;
    DRAW[sid](c, x, y, t, working);
    // name tag + state
    const done = Object.values(s.out).reduce((a, b) => a + b, 0);
    if (working) {
      const p = progress(sid); c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x - 18, y + 7, 36, 5); c.fillStyle = '#7fd36a'; c.fillRect(x - 18, y + 7, 36 * p, 5);
    }
    if (done) {
      const bob = Math.sin(t * 3) * 2; const r = RBY['r_' + Object.keys(s.out)[0]];
      c.fillStyle = '#fff'; c.strokeStyle = '#d9a03a'; c.lineWidth = 2; c.beginPath(); c.arc(x, y - 82 + bob, 12, 0, 7); c.fill(); c.stroke();
      c.font = '14px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(def(Object.keys(s.out)[0])?.icon || '✅', x, y - 82 + bob);
    }
  }
  function drawBoard(c, x, y, t) {
    c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, y + 1, 30, 7, 0, 0, 7); c.fill();
    c.fillStyle = '#6a4a2a'; c.fillRect(x - 22, y - 30, 5, 30); c.fillRect(x + 17, y - 30, 5, 30);
    c.fillStyle = '#8a5e36'; c.fillRect(x - 30, y - 62, 60, 40); c.fillStyle = '#a8794a'; c.fillRect(x - 28, y - 60, 56, 36);
    c.fillStyle = '#c0925a'; c.fillRect(x - 28, y - 60, 56, 3);
    c.fillStyle = '#5a3d22'; c.fillRect(x - 33, y - 66, 66, 6);
    const m = M(), n = Math.min(5, m.orders.length), cols = ['#fff6d8', '#e8f2ff', '#ffe4ec', '#e8ffe0', '#f6ecff'];
    for (let i = 0; i < n; i++) {
      const px = x - 22 + (i % 3) * 16, py = y - 56 + Math.floor(i / 3) * 17, T = TIERS[m.orders[i].tier];
      c.save(); c.translate(px + 6, py + 7); c.rotate((i % 2 ? 1 : -1) * 0.06 + Math.sin(t + i) * 0.01); c.fillStyle = cols[i]; c.fillRect(-6, -7, 12, 14);
      c.fillStyle = T.color; c.fillRect(-6, -7, 12, 3); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(-4, -1, 8, 1); c.fillRect(-4, 2, 6, 1);
      c.fillStyle = '#d33'; c.beginPath(); c.arc(0, -7, 1.5, 0, 7); c.fill(); c.restore();
    }
    const ready = m.orders.filter(canDo).length;
    c.font = '13px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText('📮', x, y - 78 + Math.sin(t * 2) * 1.5);
    if (ready) { c.fillStyle = '#e8453c'; c.beginPath(); c.arc(x + 22, y - 74, 8, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 11px sans-serif'; c.fillText(String(ready), x + 22, y - 74); }
  }

  // ---------- placement ----------
  function scan(scene, cands, taken, minD) {
    for (const [x, y] of cands) {
      const pts = [[0, 0], [-26, 0], [26, 0], [-26, -22], [26, -22], [0, 10]];
      if (pts.some(([dx, dy]) => scene.isSolid(x + dx, y + dy))) continue;
      if (scene.portals?.some(p => x > p.x - 50 && x < p.x + p.w + 50 && y > p.y - 40 && y < p.y + p.h + 60)) continue;
      if (taken.some(([tx, ty]) => Math.hypot(tx - x, ty - y) < minD)) continue;
      return [x, y];
    }
    return null;
  }
  function placeAll() {
    const m = M(); const fs = game.scenes.farm; if (!fs) return;
    const avoid = [[430, 290], [420, 300], [450, 480], [60, 330], [36, 560], [672, 540], [fs.spawn?.x ?? 0, fs.spawn?.y ?? 0], ...Object.values(fs.arrivals || {}).map(a => [a.x, a.y]), ...Object.values(fs.spots || {}).map(a => [a.x, a.y])];
    const taken = [...avoid.map(a => [a[0], a[1]])];
    const cands = [];
    for (let y = 280; y <= 560; y += 40) for (let x = 70; x <= 440; x += 40) cands.push([x, y]);
    // prefer a tidy 2-row layout: sort by y band then x
    cands.sort((a, b) => (Math.floor(a[1] / 80) - Math.floor(b[1] / 80)) || (a[0] - b[0]));
    m.placed = m.placed || {};
    for (const s of STATIONS) {
      let p = m.placed[s.id];
      const ok = p && !fs.isSolid(p[0], p[1]);
      if (!ok) { p = scan(fs, cands, taken, 78); if (!p) { const f = game.findFreeSpot?.(300 + STATIONS.indexOf(s) * 40, 380); p = f ? [f.x, f.y] : [200 + STATIONS.indexOf(s) * 48, 400]; } m.placed[s.id] = p; }
      taken.push(p);
      game.addEntity({
        id: 'workshop_' + s.id, scene: 'farm', x: p[0], y: p[1], w: 40, h: 12, solid: true, radius: 58, prompt: `${s.icon} ${s.name}`,
        interact: () => { ordersTab = false; settle(s.id); const n = collect(s.id); if (n) toast(`收取了 ${n} 件成品`, s.icon); openWorkshop(s.id); },
        draw: (c, t) => paintStation(c, s.id, p[0], p[1], game.time || t || 0),
      });
    }
  }
  function placeBoard() {
    const ts = game.scenes.town; if (!ts) return;
    const base = [740, 610]; const cands = [];
    for (let r = 70; r <= 260; r += 24) for (let a = 0; a < 16; a++) { const g = a / 16 * Math.PI * 2; cands.push([base[0] + Math.cos(g) * r, base[1] + Math.sin(g) * r * 0.7]); }
    const avoid = [base, ...Object.values(ts.arrivals || {}).map(a => [a.x, a.y]), ...Object.values(ts.spots || {}).map(a => [a.x, a.y]), [ts.spawn?.x ?? 0, ts.spawn?.y ?? 0]];
    const p = scan(ts, cands, avoid, 80) || [base[0] + 90, base[1] + 40];
    game.addEntity({
      id: 'workshop_orderboard', scene: 'town', x: p[0], y: p[1], w: 44, h: 12, solid: true, radius: 62, prompt: '📮 订单板',
      interact: () => openBoard(), draw: (c, t) => drawBoard(c, p[0], p[1], game.time || t || 0),
    });
  }

  // ---------- system ----------
  game.ui?.addStyle?.(`
.wk-root{display:flex;flex-direction:column;gap:10px;max-height:70vh;overflow:auto}
.wk-top{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
.wk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.wk-st{background:#fff8e8;border:2px solid #e3cfa4;border-radius:10px;padding:7px;cursor:pointer;display:flex;flex-direction:column;gap:4px}
.wk-st.sel{border-color:#e08a2e;background:#fff0cf}
.wk-sth{display:flex;align-items:center;gap:5px;font-size:13px}.wk-ico{font-size:18px}.wk-lv{margin-left:auto;font-size:11px;color:#a8742a}
.wk-info{font-size:11px;min-height:14px}.wk-pill{font-size:11px;color:#6a5a3a}
.wk-detail{display:flex;flex-direction:column;gap:8px}.wk-dh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.wk-btns{margin-left:auto;display:flex;gap:6px;align-items:center}
.wk-queue{display:flex;gap:6px}.wk-qi{background:#f0e4c4;border-radius:8px;padding:2px 7px;font-size:13px}.wk-qi.now{background:#ffd98a}
.wk-done{font-size:13px;color:#2f7a2f}
.wk-recipes{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.wk-r{display:flex;align-items:center;gap:6px;background:#fffdf5;border:1px solid #ecdcb4;border-radius:8px;padding:5px 7px}.wk-r.no{opacity:.62}
.wk-rinfo{flex:1;font-size:12px}.wk-rinfo b{font-size:13px}
.wk-orders{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.wk-o{background:#fffdf5;border:2px solid #ccc;border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:5px}
.wk-oh{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.wk-tag{color:#fff;font-size:11px;padding:1px 7px;border-radius:9px}
.wk-need{display:flex;flex-wrap:wrap;gap:4px}.wk-ni{background:#f6e4e4;border-radius:7px;padding:1px 6px;font-size:12px}.wk-ni.ok{background:#e0f2d6}
@media(max-width:700px){.wk-grid{grid-template-columns:repeat(2,1fr)}.wk-recipes,.wk-orders{grid-template-columns:1fr}}
`);

  let acc = 0;
  game.registerSystem({
    id: 'workshop',
    init() {
      validate(); buildRecipes();
      rareOk = RARE_MATS.filter(id => def(id));
      placeAll(); placeBoard();
      STATIONS.forEach(s => S(s.id));
      refreshOrders();
      game.ui?.addHudButton?.({ id: 'workshop', icon: '🛠️', label: '工坊', onClick: () => { ordersTab = false; openWorkshop(); } });
      game.on('day:new', () => { refreshOrders(); });
      game.on('level:up', () => { const m = M(), t = 4 + (lvl() >= 6 ? 1 : 0) + (lvl() >= 14 ? 1 : 0); while (m.orders.length < t) { const o = makeOrder(); if (!o) break; m.orders.push(o); } });
      game.on('scene:enter', () => { if (game.scene?.id === 'farm') STATIONS.forEach(s => settle(s.id)); refreshBadge(); });
      refreshBadge();
    },
    update(dt) {
      acc += dt; if (acc < 0.5) return; acc = 0;
      STATIONS.forEach(s => settle(s.id));
      refreshBadge();
    },
  });
  game.workshop = { open: openWorkshop, openBoard, recipes: () => RECIPES };
}
