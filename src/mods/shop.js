// 啾啾谷 · 杂货铺 (shop): scene `shop`, buy/sell UI for every counter, daily deal / wanted item.
export default function install(game) {
  const T = 32, W = 16, H = 12;
  const st = game.mod('shop', { day: 0, deal: null, wanted: null, spent: 0, earned: 0, bought: 0, sold: 0 });

  const CATS = { seed: '种子', crop: '作物', fish: '鱼', food: '食物', forage: '采集', bug: '昆虫', ore: '矿石',
    furniture: '家具', cloth: '衣物', tool: '工具', pet: '宠物', misc: '杂物' };
  const SHOPS = {
    general: { title: '杂货柜台', keeper: '嘟嘟', icon: '🧺' },
    seed: { title: '种子柜台', keeper: '芽芽', icon: '🌱' },
    furniture: { title: '家具柜台', keeper: '木木', icon: '🪑' },
    pet: { title: '宠物柜台', keeper: '毛球', icon: '🐾' },
  };

  // ---- own items (snacks / gift box) ----
  const def = (d) => game.items?.define?.(d);
  def({ id: 'snack_cookie', name: '松果饼干', icon: '🍪', desc: '香脆的小饼干，可以自己吃，也适合送人。', cat: 'food', buy: 15, sell: 6, shop: 'general',
    use: (g) => { g.ui?.toast?.('嘎嘣脆，真好吃！', { icon: '🍪' }); g.addXp?.(2); return true; } });
  def({ id: 'snack_juice', name: '浆果汁', icon: '🧃', desc: '酸酸甜甜的浆果汁。', cat: 'food', buy: 20, sell: 8, shop: 'general',
    use: (g) => { g.ui?.toast?.('咕嘟咕嘟，神清气爽！', { icon: '🧃' }); g.addXp?.(3); return true; } });
  def({ id: 'snack_candy', name: '云朵糖', icon: '🍬', desc: '入口即化的软糖，送礼的好选择。', cat: 'food', buy: 12, sell: 5, shop: 'general',
    use: (g) => { g.ui?.toast?.('甜到心里啦。', { icon: '🍬' }); g.addXp?.(1); return true; } });
  def({ id: 'gift_box', name: '礼物盒', icon: '🎁', desc: '包装精美的礼物盒，送给邻居会很开心。', cat: 'misc', buy: 60, sell: 25, shop: 'general' });
  def({ id: 'note_card', name: '小信笺', icon: '💌', desc: '写给朋友的小卡片。', cat: 'misc', buy: 10, sell: 3, shop: 'general' });

  // ---- helpers ----
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };
  const day = () => game.state?.time?.day || 1;
  const allItems = () => game.items?.all?.() || [];
  const getDef = (id) => game.items?.get?.(id);
  const coins = () => game.coins?.get?.() ?? game.state?.coins ?? 0;
  const sfx = (n) => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });

  function pickSeeded(list, salt) {
    if (!list.length) return null;
    const sorted = list.map(d => d.id).sort();
    return sorted[Math.floor(hash(day() + salt) * sorted.length) % sorted.length];
  }
  function ensureDay() {
    if (st.day === day() && st.deal && getDef(st.deal) && st.wanted && getDef(st.wanted)) return;
    if (st.day === day() && st.deal === null && st.wanted === null && !allItems().length) return;
    st.day = day();
    st.deal = pickSeeded(allItems().filter(d => d.buy && d.shop), 'deal');
    st.wanted = pickSeeded(allItems().filter(d => d.sell), 'want');
  }
  const buyPrice = (d) => {
    ensureDay();
    let p = d.buy * (0.92 + hash(day() + ':' + d.id) * 0.16);
    if (st.deal === d.id) p *= 0.7;
    return Math.max(1, Math.round(p));
  };
  const sellPrice = (d) => Math.max(1, Math.round(d.sell * (st.wanted === d.id ? 1.5 : 1)));
  const reqLevel = (d) => d.level || d.minLevel || 0;

  // ---- actions ----
  function buy(d, n) {
    if (n < 1) return false;
    const lv = reqLevel(d);
    if (lv && (game.state.level || 1) < lv) { toast(`需要 ${lv} 级才能购买`, '🔒'); sfx('fail'); return false; }
    const cost = buyPrice(d) * n;
    if (coins() < cost || !game.coins.spend(cost)) { toast('松果不够啦', '🌰'); sfx('fail'); return false; }
    game.inv.add(d.id, n);
    st.spent += cost; st.bought += n;
    sfx('coin'); toast(`买入 ${d.name} ×${n}（-${cost}🌰）`, d.icon);
    game.emit('shop:buy', { id: d.id, n, cost });
    return true;
  }
  function sell(d, n) {
    n = Math.min(n, game.inv.count(d.id));
    if (n < 1 || !game.inv.remove(d.id, n)) return 0;
    const gain = sellPrice(d) * n;
    game.coins.add(gain);
    st.earned += gain; st.sold += n;
    sfx('coin'); toast(`卖出 ${d.name} ×${n}（+${gain}🌰）`, d.icon);
    game.emit('shop:sell', { id: d.id, n, gain });
    return gain;
  }

  // ---- UI ----
  game.ui?.addStyle?.(`
.shop-head{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.shop-banner{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.shop-tag{background:#fff3c4;border:2px solid #f0c040;border-radius:10px;padding:3px 8px;font-size:12px}
.shop-list{display:flex;flex-direction:column;gap:6px;max-height:52vh;overflow:auto}
.shop-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.08)}
.shop-row.deal{border-color:#f08a30}.shop-row.want{border-color:#4caf7a}.shop-row.dim{opacity:.55}
.shop-ico{font-size:28px;width:36px;text-align:center}.shop-info{flex:1;min-width:0}
.shop-name{font-weight:bold}.shop-desc{font-size:12px;opacity:.75}
.shop-price{white-space:nowrap;text-align:right;font-size:13px}.shop-price s{opacity:.5;margin-right:4px}
.shop-qty{display:flex;gap:4px;align-items:center;margin:0 0 8px}
.shop-qty .cv-btn.sel{outline:3px solid #f0a020}
.shop-foot{margin-top:8px;font-size:12px;opacity:.8}
`);

  const prices = (d, mode) => {
    if (mode === 'buy') {
      const p = buyPrice(d);
      return d.buy !== p ? `<s>${d.buy}</s><b>${p}</b> 🌰` : `<b>${p}</b> 🌰`;
    }
    const p = sellPrice(d);
    return p !== d.sell ? `<s>${d.sell}</s><b>${p}</b> 🌰` : `<b>${p}</b> 🌰`;
  };
  const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const btn = (label, cls, fn, disabled) => {
    const b = mk('button', 'cv-btn ' + (cls || ''), label);
    if (disabled) b.disabled = true;
    b.onclick = (ev) => { ev.stopPropagation(); fn(); };
    return b;
  };

  function openBuy(tag = 'general', opts = {}) {
    if (!game.ui?.openPanel) return null;
    ensureDay();
    const info = SHOPS[tag] || { title: '柜台', keeper: '店员', icon: '🛍️' };
    const title = opts.title || info.title;
    let qty = 1; // number or 'max'
    const render = (body) => {
      ensureDay();
      body.innerHTML = '';
      const head = mk('div', 'shop-head');
      head.append(mk('div', '', `${info.icon} <b>${opts.keeper || info.keeper}</b>：欢迎光临！`), mk('div', 'cv-muted', `我的松果：🌰 ${coins()}`));
      body.append(head);
      const items = allItems().filter(d => d.shop === tag && d.buy != null).sort((a, b) => a.buy - b.buy);
      const dealItem = items.find(d => d.id === st.deal);
      if (dealItem) {
        const bn = mk('div', 'shop-banner');
        bn.append(mk('span', 'shop-tag', `🔥 今日特价：${dealItem.icon}${dealItem.name} 7 折`));
        body.append(bn);
      }
      const qrow = mk('div', 'shop-qty');
      qrow.append(mk('span', 'cv-muted', '数量：'));
      for (const q of [1, 5, 10, 'max']) qrow.append(btn(q === 'max' ? '最大' : '×' + q, qty === q ? 'sel' : '', () => { qty = q; render(body); }));
      body.append(qrow);
      const list = mk('div', 'shop-list');
      if (!items.length) list.append(mk('div', 'cv-muted', '这个柜台暂时没有商品。'));
      for (const d of items) {
        const price = buyPrice(d), lv = reqLevel(d), locked = lv && (game.state.level || 1) < lv;
        let n = qty === 'max' ? Math.max(1, Math.min(99, Math.floor(coins() / price))) : qty;
        const cant = locked || coins() < price * n;
        const row = mk('div', 'shop-row' + (st.deal === d.id ? ' deal' : '') + (locked ? ' dim' : ''));
        row.append(mk('div', 'shop-ico', d.icon || '❓'));
        row.append(mk('div', 'shop-info', `<div class="shop-name">${d.name}${locked ? ` 🔒Lv${lv}` : ''}</div><div class="shop-desc">${d.desc || ''}</div><div class="shop-desc">已拥有 ${game.inv.count(d.id)}</div>`));
        row.append(mk('div', 'shop-price', prices(d, 'buy')));
        row.append(btn(`买 ×${n}`, cant ? '' : 'primary', () => { if (buy(d, n)) render(body); }, false));
        list.append(row);
      }
      body.append(list);
      body.append(mk('div', 'shop-foot', `累计消费 ${st.spent} 🌰 · 购入 ${st.bought} 件`));
    };
    return game.ui.openPanel({ id: 'shop', title: `${info.icon} ${title}`, width: 520, render });
  }

  function openSell() {
    if (!game.ui?.openPanel) return null;
    ensureDay();
    let cat = 'all';
    const render = (body) => {
      ensureDay();
      body.innerHTML = '';
      const all = (game.inv.list?.() || []).filter(e => e.def && e.def.sell != null && e.count > 0);
      const head = mk('div', 'shop-head');
      head.append(mk('div', '', '📦 <b>收购柜台</b>：把东西放这里就能换松果。'), mk('div', 'cv-muted', `我的松果：🌰 ${coins()}`));
      body.append(head);
      const w = getDef(st.wanted);
      if (w) body.append(mk('div', 'shop-banner', `<span class="shop-tag">⭐ 今日急需：${w.icon}${w.name} 收购价 +50%</span>`));
      const cats = [...new Set(all.map(e => e.def.cat || 'misc'))];
      if (cat !== 'all' && !cats.includes(cat)) cat = 'all';
      const tabs = mk('div', 'cv-tabs');
      for (const c of ['all', ...cats]) {
        const t = mk('button', 'cv-tab' + (c === cat ? ' active' : ''), c === 'all' ? '全部' : (CATS[c] || c));
        t.onclick = () => { cat = c; render(body); };
        tabs.append(t);
      }
      body.append(tabs);
      const shown = all.filter(e => cat === 'all' || (e.def.cat || 'misc') === cat);
      const list = mk('div', 'shop-list');
      if (!shown.length) list.append(mk('div', 'cv-muted', '背包里没有可出售的东西。'));
      let total = 0;
      for (const e of shown) {
        const d = e.def, p = sellPrice(d); total += p * e.count;
        const row = mk('div', 'shop-row' + (st.wanted === d.id ? ' want' : ''));
        row.append(mk('div', 'shop-ico', d.icon || '❓'));
        row.append(mk('div', 'shop-info', `<div class="shop-name">${d.name} ×${e.count}</div><div class="shop-desc">${CATS[d.cat] || ''}${st.wanted === d.id ? ' · 急需！' : ''}</div>`));
        row.append(mk('div', 'shop-price', prices(d, 'sell')));
        row.append(btn('卖 1', '', () => { sell(d, 1); render(body); }));
        row.append(btn(`全卖`, 'primary', () => { sell(d, e.count); render(body); }));
        list.append(row);
      }
      body.append(list);
      const foot = mk('div', 'shop-row');
      foot.append(mk('div', 'shop-info', `${cat === 'all' ? '全部' : CATS[cat] || cat}合计可得 <b>${total}</b> 🌰`));
      foot.append(btn(cat === 'all' ? '卖出全部' : `卖出本类全部`, shown.length ? 'primary' : '', async () => {
        if (!shown.length) return;
        const ok = game.ui?.confirm ? await game.ui.confirm(`确定卖出${cat === 'all' ? '背包里所有可卖物品' : '这一类的全部物品'}，共 ${total} 🌰 吗？`) : true;
        if (!ok) return;
        let sum = 0;
        for (const e of shown) sum += sell(e.def, e.count);
        if (sum) toast(`一共收入 ${sum} 🌰`, '💰');
        render(body);
      }));
      body.append(foot);
      body.append(mk('div', 'shop-foot', `累计收入 ${st.earned} 🌰 · 卖出 ${st.sold} 件`));
    };
    return game.ui.openPanel({ id: 'shop', title: '📦 收购柜台', width: 540, render });
  }

  game.shop = { open: openBuy, openSell, buyPrice, sellPrice };

  // ---- scene ----
  const COUNTERS = [
    { tag: 'general', x: 112, name: '杂货', look: { body: '#f4c542', belly: '#fff3c4', tuft: '#e8743b', cheek: '#ff9a8a' } },
    { tag: 'seed', x: 208, name: '种子', look: { body: '#8fd18a', belly: '#f1ffe4', tuft: '#3e9b4f', cheek: '#ffb0a0' } },
    { tag: 'furniture', x: 304, name: '家具', look: { body: '#c9976a', belly: '#f6e3cc', tuft: '#7a4e2d', cheek: '#ff9a8a' } },
    { tag: 'pet', x: 400, name: '宠物', look: { body: '#a9c8f5', belly: '#ffffff', tuft: '#d86aa8', cheek: '#ff9a8a' } },
  ];
  const rect = (ctx, c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };

  game.registerScene({
    id: 'shop', name: '啾啾杂货铺', w: W, h: H,
    spawn: { x: 256, y: 320 }, arrivals: { town: { x: 256, y: 322 } },
    spots: { npc1: { x: 64, y: 260 }, npc2: { x: 160, y: 250 }, npc3: { x: 352, y: 250 }, npc4: { x: 448, y: 260 } },
    music: 'shop',
    drawGround(ctx, view) {
      const x0 = Math.max(0, Math.floor(view.x / T)), x1 = Math.min(W - 1, Math.floor((view.x + view.w) / T));
      const y0 = Math.max(0, Math.floor(view.y / T)), y1 = Math.min(H - 1, Math.floor((view.y + view.h) / T));
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (ty < 2) { rect(ctx, '#f0dcb4', tx * T, ty * T, T, T); rect(ctx, '#e2c894', tx * T, ty * T + T - 3, T, 3); }
        else if (game.art?.drawTile) game.art.drawTile(ctx, 'floor', tx * T, ty * T);
        else rect(ctx, (tx + ty) % 2 ? '#e9cf9f' : '#e2c48e', tx * T, ty * T, T, T);
      }
      // rug in the middle
      rect(ctx, '#c9544f', 160, 232, 192, 72); rect(ctx, '#e8756a', 168, 240, 176, 56);
      // shelves along the back wall, with stock
      const stock = ['🍪', '🧃', '🌱', '🎁', '🪴', '🧺', '🍬', '📦'];
      for (let i = 0; i < 8; i++) {
        const sx = 32 + i * 64;
        if (game.art?.drawProp) game.art.drawProp(ctx, 'shelf', sx, 62);
        else { rect(ctx, '#a8774a', sx - 24, 20, 48, 42); rect(ctx, '#c8955c', sx - 22, 24, 44, 8); }
        game.art?.drawEmoji?.(ctx, stock[i], sx, 44, 18);
      }
      // signs above counters
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (const c of COUNTERS) {
        rect(ctx, '#7a4e2d', c.x - 30, 70, 60, 16); rect(ctx, '#f6e3cc', c.x - 28, 72, 56, 12);
        ctx.fillStyle = '#4a2f1a'; ctx.font = 'bold 11px sans-serif'; ctx.fillText(`${SHOPS[c.tag].icon}${c.name}`, c.x, 78);
      }
      // door mat
      rect(ctx, '#8a6a4a', 224, 348, 64, 16);
      // walls
      rect(ctx, '#7a4e2d', 0, 0, W * T, 4); rect(ctx, '#7a4e2d', 0, 0, 6, H * T); rect(ctx, '#7a4e2d', W * T - 6, 0, 6, H * T);
      rect(ctx, '#7a4e2d', 0, H * T - 6, 224, 6); rect(ctx, '#7a4e2d', 288, H * T - 6, W * T - 288, 6);
    },
    isSolid(px, py) {
      if (px < 14 || px > W * T - 14 || py < 40) return true;
      if (py < 150) return true;                       // shelves + keeper zone
      if (py > 372) return true;
      if (py > 352 && (px < 224 || px > 288)) return true;
      return false;
    },
    portals: [{ x: 224, y: 360, w: 64, h: 24, to: 'town', label: '小镇' }],
    onEnter() { ensureDay(); },
  });

  // ---- keepers & sell crate ----
  const chats = {
    general: ['今天的饼干刚出炉！', '看看今日特价吧，过了零点就没啦。', '多余的东西可以卖给我。'],
    seed: ['播种要趁早，收成才会好。', '浇水别忘了哦。', '新种子到货了！'],
    furniture: ['把家布置得暖暖的吧。', '好木头，做好家具。', '这张桌子是我最得意的作品。'],
    pet: ['小家伙们都很乖。', '养宠物要有耐心。', '摸摸它，它会很开心。'],
  };
  async function talk(c) {
    const info = SHOPS[c.tag];
    const choices = [{ label: '🛍️ 买东西', value: 'buy' }];
    if (c.tag === 'general') choices.push({ label: '📦 卖东西', value: 'sell' });
    choices.push({ label: '💬 聊聊', value: 'chat' }, { label: '再见', value: 'bye' });
    const r = game.ui?.dialog ? await game.ui.dialog({ speaker: info.keeper, portrait: info.icon, text: '欢迎光临啾啾杂货铺，需要点什么？', choices }) : 'buy';
    if (r === 'buy') openBuy(c.tag, { keeper: info.keeper });
    else if (r === 'sell') openSell();
    else if (r === 'chat') {
      const l = chats[c.tag];
      await game.ui?.dialog?.({ speaker: info.keeper, portrait: info.icon, text: l[Math.floor(Math.random() * l.length)] });
    }
  }
  for (const c of COUNTERS) {
    const info = SHOPS[c.tag];
    game.addEntity({
      id: 'shop_keeper_' + c.tag, scene: 'shop', x: c.x, y: 128, w: 24, h: 12, solid: true, radius: 64, prompt: `${info.keeper} · ${c.name}柜台`,
      interact: () => talk(c),
      draw(ctx, t) {
        const frame = Math.floor(t * 2) % 2;
        game.art?.drawShadow?.(ctx, c.x, 128, 12);
        if (game.art?.drawChirp) game.art.drawChirp(ctx, c.x, 128, c.look, { dir: 'down', frame, scale: 1 });
        else {
          ctx.fillStyle = c.look.body; ctx.beginPath(); ctx.arc(c.x, 112, 14, 0, 7); ctx.fill();
          ctx.fillStyle = c.look.tuft; ctx.fillRect(c.x - 3, 94, 6, 8);
          ctx.fillStyle = '#222'; ctx.fillRect(c.x - 6, 108, 3, 3); ctx.fillRect(c.x + 3, 108, 3, 3);
        }
      },
    });
    game.addEntity({
      id: 'shop_counter_' + c.tag, scene: 'shop', x: c.x, y: 150, w: 0, h: 0, solid: false,
      draw(ctx) {
        if (game.art?.drawProp) game.art.drawProp(ctx, 'counter', c.x, 150);
        else { rect(ctx, '#a8774a', c.x - 36, 130, 72, 22); rect(ctx, '#c8955c', c.x - 36, 130, 72, 6); }
        game.art?.drawEmoji?.(ctx, info.icon, c.x, 134, 14);
      },
    });
  }
  game.addEntity({
    id: 'shop_sellbox', scene: 'shop', x: 448, y: 320, w: 24, h: 14, solid: true, radius: 48, prompt: '出售物品',
    interact: () => openSell(),
    draw(ctx) {
      game.art?.drawShadow?.(ctx, 448, 320, 18);
      if (game.art?.drawProp) game.art.drawProp(ctx, 'crate', 448, 320);
      else { rect(ctx, '#a8774a', 432, 296, 32, 24); rect(ctx, '#7a4e2d', 432, 296, 32, 5); }
      game.art?.drawEmoji?.(ctx, '💰', 448, 292, 16);
    },
  });

  game.registerSystem({
    id: 'shop',
    init() {
      ensureDay();
      game.on('day:new', () => { st.day = 0; ensureDay(); if (game.scene?.id === 'shop') toast('今日特价已更新', '🔥'); });
    },
  });
}
