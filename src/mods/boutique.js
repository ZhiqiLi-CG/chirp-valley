// 啾啾谷 · 衣帽间 boutique: scene + wearables + look editor
export default function install(game) {
  const T = 32, W = 14, H = 11;
  const st = game.mod('boutique', { gift: false, slots: [null, null, null], title: '' });
  if (!Array.isArray(st.slots)) st.slots = [null, null, null];

  // ---------- wearables ----------
  const ell = (c, x, y, rx, ry, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const rect = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const star = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, an = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr); } c.closePath(); c.fill(); };
  // helper: wrap a draw so it gets unit r and scaled context
  const W_ = (fn) => (c, a) => { const r = a.headR || 12, s = a.scale || 1; c.save(); c.translate(a.x, a.y); c.scale(s, s); fn(c, r, a.dir || 'down'); c.restore(); };
  const side = (d) => d === 'left' ? -1 : d === 'right' ? 1 : 0;
  const hatY = 3; // hats sit slightly into head
  const ITEMS = [
    // ---- hats ----
    ['hat_straw', '草编遮阳帽', '👒', 'hat', 60, W_((c, r) => { ell(c, 0, hatY + 1, r * 1.35, r * .3, '#e8c36a'); ell(c, 0, hatY - r * .25, r * .85, r * .6, '#f1d58a'); rect(c, -r * .85, hatY - r * .1, r * 1.7, r * .2, '#d9553f'); })],
    ['hat_beanie', '暖暖毛线帽', '🧶', 'hat', 70, W_((c, r) => { ell(c, 0, hatY, r * .95, r * .75, '#e0584e'); rect(c, -r * .95, hatY, r * 1.9, r * .28, '#f6e3c8'); ell(c, 0, hatY - r * .78, r * .24, r * .24, '#fff'); })],
    ['hat_flower', '小花环', '🌼', 'hat', 80, W_((c, r) => { for (let i = -3; i <= 3; i++) { const x = i * r * .3, y = hatY + 1 + Math.abs(i) * r * .07; ell(c, x, y, r * .15, r * .15, i % 2 ? '#ff9ecb' : '#ffe27a'); ell(c, x, y, r * .06, r * .06, '#fff7d0'); } ell(c, 0, hatY + 3, r * .9, r * .09, '#6bbf5a'); })],
    ['hat_bucket', '渔夫小帽', '🎣', 'hat', 90, W_((c, r) => { ell(c, 0, hatY + 1, r * 1.15, r * .25, '#4f8fb8'); ell(c, 0, hatY - r * .15, r * .8, r * .5, '#6aa9d1'); rect(c, -r * .8, hatY - r * .05, r * 1.6, r * .14, '#2f5f82'); })],
    ['hat_chef', '主厨高帽', '🍳', 'hat', 110, W_((c, r) => { ell(c, -r * .4, hatY - r * .7, r * .38, r * .38, '#fff'); ell(c, r * .4, hatY - r * .7, r * .38, r * .38, '#fff'); ell(c, 0, hatY - r * .9, r * .45, r * .45, '#fff'); rect(c, -r * .7, hatY - r * .6, r * 1.4, r * .65, '#fff'); rect(c, -r * .7, hatY - r * .05, r * 1.4, r * .12, '#d9d9e6'); })],
    ['hat_wizard', '星夜尖帽', '🧙', 'hat', 150, W_((c, r) => { ell(c, 0, hatY + 1, r * 1.2, r * .26, '#4a3f8f'); c.fillStyle = '#5a4fb0'; c.beginPath(); c.moveTo(-r * .8, hatY); c.lineTo(r * .1, hatY - r * 1.9); c.lineTo(r * .8, hatY); c.fill(); star(c, 0, hatY - r * .6, r * .22, '#ffe27a'); })],
    ['hat_leaf', '大叶遮雨帽', '🍃', 'hat', 75, W_((c, r) => { c.fillStyle = '#5fb858'; c.beginPath(); c.ellipse(0, hatY - r * .15, r * 1.1, r * .55, 0, Math.PI, 0); c.fill(); c.strokeStyle = '#3f8f3f'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, hatY - r * .7); c.lineTo(0, hatY); c.stroke(); ell(c, 0, hatY, r * 1.1, r * .12, '#4aa24a'); })],
    ['hat_crown', '小小金冠', '👑', 'hat', 300, W_((c, r) => { c.fillStyle = '#f2c230'; c.beginPath(); c.moveTo(-r * .7, hatY + 1); c.lineTo(-r * .75, hatY - r * .7); c.lineTo(-r * .38, hatY - r * .3); c.lineTo(0, hatY - r * .85); c.lineTo(r * .38, hatY - r * .3); c.lineTo(r * .75, hatY - r * .7); c.lineTo(r * .7, hatY + 1); c.fill(); ell(c, 0, hatY - r * .25, r * .1, r * .1, '#e0405a'); })],
    ['hat_cat', '喵喵耳朵', '🐱', 'hat', 85, W_((c, r) => { for (const sx of [-1, 1]) { c.fillStyle = '#6b5a52'; c.beginPath(); c.moveTo(sx * r * .25, hatY + 2); c.lineTo(sx * r * .85, hatY - r * .75); c.lineTo(sx * r * .85, hatY + 4); c.fill(); c.fillStyle = '#f2a6b8'; c.beginPath(); c.moveTo(sx * r * .45, hatY + 1); c.lineTo(sx * r * .75, hatY - r * .45); c.lineTo(sx * r * .75, hatY + 2); c.fill(); } })],
    // ---- outfits ----
    ['out_overall', '蓝蓝背带裤', '👖', 'outfit', 120, W_((c, r) => { const y = r * 1.95; ell(c, 0, y + r * .15, r * .78, r * .7, '#4d78c2'); rect(c, -r * .5, y - r * .6, r * .16, r * .55, '#4d78c2'); rect(c, r * .34, y - r * .6, r * .16, r * .55, '#4d78c2'); ell(c, -r * .42, y - r * .02, r * .09, r * .09, '#f2c230'); ell(c, r * .42, y - r * .02, r * .09, r * .09, '#f2c230'); rect(c, -r * .25, y + r * .1, r * .5, r * .3, '#3b5fa3'); })],
    ['out_sweater', '奶油毛衣', '🧥', 'outfit', 140, W_((c, r) => { const y = r * 1.95; ell(c, 0, y + r * .1, r * .85, r * .72, '#f4e3c3'); for (let i = -2; i <= 2; i++) rect(c, i * r * .3 - 1, y - r * .45, 2, r * 1.1, '#e3cfa6'); rect(c, -r * .85, y + r * .5, r * 1.7, r * .12, '#e0584e'); })],
    ['out_raincoat', '亮黄小雨衣', '☔', 'outfit', 130, W_((c, r) => { const y = r * 1.95; ell(c, 0, y + r * .15, r * .9, r * .75, '#ffd23f'); rect(c, -1, y - r * .5, 2, r * 1.2, '#d9a81c'); for (let i = -1; i <= 1; i += 2) ell(c, i * r * .3, y + r * .1, r * .08, r * .08, '#d9a81c'); })],
    ['out_dress', '蓬蓬小裙', '👗', 'outfit', 160, W_((c, r) => { const y = r * 1.95; c.fillStyle = '#f08fb8'; c.beginPath(); c.moveTo(-r * .45, y - r * .4); c.lineTo(r * .45, y - r * .4); c.lineTo(r * .95, y + r * .7); c.lineTo(-r * .95, y + r * .7); c.fill(); rect(c, -r * .45, y - r * .4, r * .9, r * .16, '#d9689a'); ell(c, 0, y - r * .32, r * .13, r * .1, '#fff'); })],
    ['out_cape', '星河披风', '🦸', 'outfit', 190, W_((c, r, d) => { const y = r * 1.95; c.fillStyle = '#3a3a8c'; c.beginPath(); c.moveTo(-r * .8, y - r * .5); c.lineTo(r * .8, y - r * .5); c.lineTo(r * 1.0, y + r * .85); c.lineTo(-r * 1.0, y + r * .85); c.fill(); star(c, -r * .3, y + r * .3, r * .15, '#ffe27a'); star(c, r * .35, y + r * .05, r * .11, '#fff'); ell(c, 0, y - r * .5, r * .24, r * .12, '#ffd23f'); })],
    ['out_apron', '烘焙小围裙', '🥣', 'outfit', 95, W_((c, r) => { const y = r * 1.95; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-r * .4, y - r * .45); c.lineTo(r * .4, y - r * .45); c.lineTo(r * .65, y + r * .7); c.lineTo(-r * .65, y + r * .7); c.fill(); rect(c, -r * .4, y - r * .45, r * .8, r * .1, '#e8a0a8'); ell(c, 0, y + r * .2, r * .22, r * .18, '#f4d6dc'); })],
    ['out_stripe', '海风条纹衫', '⚓', 'outfit', 100, W_((c, r) => { const y = r * 1.95; c.save(); c.beginPath(); c.ellipse(0, y + r * .15, r * .85, r * .72, 0, 0, 7); c.clip(); rect(c, -r, y - r, r * 2, r * 2, '#fff'); for (let i = -4; i < 4; i++) rect(c, -r, y + i * r * .3, r * 2, r * .15, '#3c6fb4'); c.restore(); })],
    ['out_leafcloak', '落叶小披肩', '🍂', 'outfit', 110, W_((c, r) => { const y = r * 1.95; const cols = ['#e58a3b', '#c9622f', '#e8b03b', '#9aa83a']; for (let i = 0; i < 7; i++) { const a = -2.6 + i * .72, x = Math.cos(a + Math.PI) * r * .6, yy = y - r * .35 + Math.abs(i - 3) * -r * .02 + (i % 2) * r * .12; ell(c, (i - 3) * r * .26, yy + Math.abs(i - 3) * r * .08, r * .22, r * .3, cols[i % 4]); } })],
    ['out_pajama', '月亮睡衣', '🌙', 'outfit', 105, W_((c, r) => { const y = r * 1.95; ell(c, 0, y + r * .15, r * .85, r * .72, '#b9b6ef'); ell(c, -r * .25, y, r * .18, r * .18, '#ffe27a'); ell(c, -r * .15, y - r * .04, r * .15, r * .15, '#b9b6ef'); star(c, r * .35, y + r * .35, r * .1, '#fff'); star(c, r * .1, y + r * .5, r * .07, '#fff'); })],
    // ---- accessories ----
    ['acc_scarf', '红围巾', '🧣', 'accessory', 55, W_((c, r, d) => { const y = r * 1.6; ell(c, 0, y, r * .85, r * .22, '#d9473f'); if (d !== 'up') { rect(c, r * .2, y, r * .22, r * .8, '#d9473f'); rect(c, r * .2, y + r * .55, r * .22, r * .1, '#f6e3c8'); } })],
    ['acc_bowtie', '圆点领结', '🎀', 'accessory', 45, W_((c, r, d) => { if (d === 'up') return; const y = r * 1.62; c.fillStyle = '#e0405a'; c.beginPath(); c.moveTo(0, y); c.lineTo(-r * .4, y - r * .2); c.lineTo(-r * .4, y + r * .2); c.moveTo(0, y); c.lineTo(r * .4, y - r * .2); c.lineTo(r * .4, y + r * .2); c.fill(); ell(c, 0, y, r * .1, r * .1, '#a82a40'); })],
    ['acc_glasses', '圆圆眼镜', '👓', 'accessory', 65, W_((c, r, d) => { if (d === 'up') return; const k = side(d) * r * .12; c.strokeStyle = '#5a4030'; c.lineWidth = 1.4; for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * r * .38 + k, r * .95, r * .26, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(-r * .12 + k, r * .95); c.lineTo(r * .12 + k, r * .95); c.stroke(); })],
    ['acc_shades', '墨镜', '🕶️', 'accessory', 85, W_((c, r, d) => { if (d === 'up') return; const k = side(d) * r * .12; for (const sx of [-1, 1]) ell(c, sx * r * .38 + k, r * .95, r * .28, r * .2, '#26262e'); rect(c, -r * .15 + k, r * .9, r * .3, 2, '#26262e'); })],
    ['acc_headphones', '大耳机', '🎧', 'accessory', 150, W_((c, r) => { c.strokeStyle = '#44444f'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, r * 1.0, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); for (const sx of [-1, 1]) { ell(c, sx * r * 1.0, r * 1.05, r * .24, r * .32, '#e0584e'); } })],
    ['acc_flowerpin', '雏菊发夹', '🌸', 'accessory', 50, W_((c, r) => { const x = r * .6, y = r * .25; for (let i = 0; i < 5; i++) { const a = i * 1.2566; ell(c, x + Math.cos(a) * r * .17, y + Math.sin(a) * r * .17, r * .12, r * .12, '#fff'); } ell(c, x, y, r * .1, r * .1, '#ffcf3f'); })],
    ['acc_necklace', '星星项链', '⭐', 'accessory', 120, W_((c, r, d) => { c.strokeStyle = '#d9b44a'; c.lineWidth = 1.2; c.beginPath(); c.arc(0, r * 1.45, r * .55, .15, Math.PI - .15); c.stroke(); if (d !== 'up') star(c, 0, r * 2.05, r * .22, '#ffd23f'); })],
    ['acc_bell', '铃铛项圈', '🔔', 'accessory', 70, W_((c, r, d) => { rect(c, -r * .6, r * 1.55, r * 1.2, r * .12, '#5a8fd0'); if (d !== 'up') { ell(c, 0, r * 1.8, r * .18, r * .18, '#f2c230'); rect(c, -1, r * 1.8, 2, r * .1, '#a07a10'); } })],
  ];
  const SETS = [
    { key: 'meadow', title: '草地小精灵', items: ['hat_leaf', 'out_leafcloak', 'acc_flowerpin'] },
    { key: 'night', title: '星夜旅人', items: ['hat_wizard', 'out_cape', 'acc_necklace'] },
    { key: 'sunny', title: '晴天度假鸟', items: ['hat_straw', 'out_overall', 'acc_shades'] },
    { key: 'cozy', title: '暖冬团子', items: ['hat_beanie', 'out_sweater', 'acc_scarf'] },
    { key: 'chef', title: '金牌小主厨', items: ['hat_chef', 'out_apron', 'acc_bowtie'] },
    { key: 'sea', title: '海风钓手', items: ['hat_bucket', 'out_stripe', 'acc_bell'] },
    { key: 'dream', title: '梦乡守护者', items: ['hat_cat', 'out_pajama', 'acc_headphones'] },
    { key: 'royal', title: '山谷小殿下', items: ['hat_crown', 'out_dress', 'acc_necklace'] },
  ];
  const id = (k) => 'cloth_' + k;
  const SLOTS = [['hat', '帽子'], ['outfit', '衣服'], ['accessory', '配饰']];
  for (const [k, name, icon, slot, price, draw] of ITEMS) {
    game.items.define({ id: id(k), name, icon, cat: 'cloth', slot, desc: `${SLOTS.find(s => s[0] === slot)[1]} · 在衣帽间的镜子前换上`, buy: price, sell: Math.floor(price / 3), shop: 'boutique' });
    game.art?.registerWearable?.(id(k), draw);
  }
  const itemSlot = (iid) => ITEMS.find(i => id(i[0]) === iid)?.[3];

  // ---------- look helpers ----------
  const DEF = { body: '#f2b64a', belly: '#fff1cf', tuft: '#e8643c', cheek: '#ff9aa8', hat: null, outfit: null, accessory: null };
  const SW = {
    body: ['#f2b64a', '#f6d86a', '#e8643c', '#e98aa5', '#9ed36a', '#6fc3d8', '#7a9be0', '#b79be0', '#c9a27a', '#8a6a52', '#e9e4dc', '#4a4a58'],
    belly: ['#fff1cf', '#ffffff', '#ffe3e8', '#e1f5e0', '#dff1fb', '#f5e9ff', '#f3dcc0', '#f9f2a8'],
    tuft: ['#e8643c', '#d9473f', '#f2b64a', '#6bbf5a', '#3f9fd0', '#7a5fd0', '#e86aa8', '#4a4a58', '#ffffff', '#8a5a3a', '#3fbfa8', '#ff8a3c'],
    cheek: ['#ff9aa8', '#ff6f8a', '#ffb98a', '#ffd3e0', '#c9a7ff', '#9fe0c8', '#ffe27a', '#e86a5a'],
  };
  const getLook = () => { const p = game.state.player; p.look = Object.assign({}, DEF, p.look || {}); return p.look; };
  const changed = () => { game.save?.(); game.emit('look:change', {}); updateTitle(); };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function setInfo(look) {
    const worn = SLOTS.map(([s]) => (look[s] || '').replace(/^cloth_/, ''));
    let best = null;
    for (const s of SETS) { const n = s.items.filter(i => worn.includes(i)).length; if (!best || n > best.n) best = { s, n }; }
    if (best && best.n === 3) return { full: true, title: '【' + best.s.title + '】', set: best.s, n: 3 };
    if (best && best.n === 2) return { full: false, title: best.s.title + '学徒', set: best.s, n: 2 };
    return { full: false, title: '', set: null, n: 0 };
  }
  function updateTitle() { const i = setInfo(getLook()); st.title = i.full ? i.title : ''; }

  // ---------- preview ----------
  function drawFallback(c, x, y, look, dir, sc) {
    c.save(); c.translate(x, y); c.scale(sc, sc);
    ell(c, 0, -2, 12, 4, 'rgba(0,0,0,.15)'); ell(c, 0, -16, 15, 16, look.body); ell(c, 0, -11, 9, 10, look.belly);
    ell(c, -8, -14, 3, 2, look.cheek); ell(c, 8, -14, 3, 2, look.cheek); ell(c, -5, -20, 2, 2.4, '#333'); ell(c, 5, -20, 2, 2.4, '#333');
    c.fillStyle = '#f08a3a'; c.beginPath(); c.moveTo(-2, -16); c.lineTo(2, -16); c.lineTo(0, -13); c.fill();
    ell(c, 0, -33, 3, 5, look.tuft); c.restore();
  }
  function drawPreview(cv, look, dir) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#fbf3df'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#e9d9b6'; c.fillRect(0, cv.height - 26, cv.width, 26);
    c.imageSmoothingEnabled = false;
    if (game.art?.drawChirp) { try { game.art.drawChirp(c, cv.width / 2, cv.height - 22, look, { dir, frame: 0, scale: 3.2 }); return; } catch (e) {} }
    drawFallback(c, cv.width / 2, cv.height - 22, look, dir, 3);
  }

  // ---------- look editor panel ----------
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let panelOpen = false, tab = 'color', pdir = 'down';
  function openLook(initTab) {
    if (initTab) tab = initTab;
    if (!game.ui?.openPanel) { game.ui?.toast?.('衣帽间界面还没准备好'); return; }
    panelOpen = true;
    game.ui.openPanel({ id: 'boutique_look', title: '👕 换装镜', width: 560, render(body) { build(body); }, onClose() { panelOpen = false; } });
  }
  function build(body) {
    body.innerHTML = '';
    const look = getLook();
    const wrap = h('div', 'bq-wrap'); body.appendChild(wrap);
    const left = h('div', 'bq-left'), right = h('div', 'bq-right'); wrap.append(left, right);
    const cv = h('canvas', 'bq-prev'); cv.width = 180; cv.height = 190; left.appendChild(cv);
    cv.title = '点击转身'; cv.onclick = () => { pdir = { down: 'right', right: 'up', up: 'left', left: 'down' }[pdir]; drawPreview(cv, look, pdir); game.audio?.sfx?.('click'); };
    drawPreview(cv, look, pdir);
    const info = setInfo(look);
    const ttl = h('div', 'bq-title', info.full ? '🏅 ' + info.title : info.n === 2 ? '✨ ' + info.title + '（再差一件成套）' : '穿成一套有惊喜称号'); left.appendChild(ttl);
    const nm = h('div', 'cv-muted', game.state.player.name || '啾啾'); left.appendChild(nm);
    const rb = h('button', 'cv-btn', '🎲 随机'); rb.onclick = () => { randomize(); build(body); }; left.appendChild(rb);
    const tabs = h('div', 'cv-tabs'); right.appendChild(tabs);
    for (const [k, n] of [['color', '🎨 染色'], ['hat', '🎩 帽子'], ['outfit', '👕 衣服'], ['accessory', '🕶️ 配饰'], ['saves', '💾 搭配'], ['sets', '🏅 套装']]) {
      const b = h('button', 'cv-tab' + (tab === k ? ' active' : ''), n); b.onclick = () => { tab = k; build(body); }; tabs.appendChild(b);
    }
    const pane = h('div', 'bq-pane'); right.appendChild(pane);
    if (tab === 'color') {
      for (const [k, n] of [['body', '身体'], ['belly', '肚皮'], ['tuft', '头顶翘毛'], ['cheek', '脸蛋']]) {
        const row = h('div', 'bq-row'); row.appendChild(h('span', 'bq-lab', n));
        for (const col of SW[k]) { const s = h('button', 'bq-sw' + (look[k] === col ? ' on' : '')); s.style.background = col; s.onclick = () => { look[k] = col; changed(); build(body); }; row.appendChild(s); }
        const inp = h('input'); inp.type = 'color'; inp.className = 'bq-pick'; try { inp.value = look[k]; } catch (e) {} inp.onchange = () => { look[k] = inp.value; changed(); build(body); }; row.appendChild(inp);
        pane.appendChild(row);
      }
      pane.appendChild(h('div', 'cv-muted', '染色台和镜子都能改色，免费哦～'));
    } else if (SLOTS.some(s => s[0] === tab)) {
      const owned = ITEMS.filter(i => i[3] === tab && game.inv?.has?.(id(i[0])));
      const none = h('button', 'cv-item bq-it' + (!look[tab] ? ' on' : '')); none.textContent = '🚫 不穿'; none.onclick = () => { look[tab] = null; changed(); build(body); }; 
      const grid = h('div', 'cv-grid bq-grid'); grid.appendChild(none);
      for (const it of owned) {
        const b = h('button', 'cv-item bq-it' + (look[tab] === id(it[0]) ? ' on' : '')); b.textContent = it[2] + ' ' + it[1];
        b.onclick = () => { look[tab] = look[tab] === id(it[0]) ? null : id(it[0]); game.audio?.sfx?.('pop'); changed(); build(body); };
        grid.appendChild(b);
      }
      pane.appendChild(grid);
      if (!owned.length) pane.appendChild(h('div', 'cv-muted', '这类衣物你还没有，去柜台逛逛吧'));
      const buy = h('button', 'cv-btn primary', '🛍️ 去柜台选购'); buy.onclick = () => openBuy(); pane.appendChild(buy);
    } else if (tab === 'saves') {
      st.slots.forEach((sv, i) => {
        const row = h('div', 'bq-row'); row.appendChild(h('span', 'bq-lab', '搭配 ' + (i + 1)));
        const pv = h('canvas', 'bq-mini'); pv.width = 56; pv.height = 64; row.appendChild(pv);
        if (sv) { const c = pv.getContext('2d'); c.fillStyle = '#fbf3df'; c.fillRect(0, 0, 56, 64); try { if (game.art?.drawChirp) game.art.drawChirp(c, 28, 58, sv, { dir: 'down', frame: 0, scale: 1.2 }); else drawFallback(c, 28, 58, sv, 'down', 1.2); } catch (e) {} }
        const sb = h('button', 'cv-btn', '保存当前'); sb.onclick = () => { st.slots[i] = Object.assign({}, look); game.save?.(); game.ui?.toast?.('已保存搭配 ' + (i + 1), { icon: '💾' }); build(body); };
        row.appendChild(sb);
        if (sv) { const lb = h('button', 'cv-btn primary', '穿上'); lb.onclick = () => { const l = getLook(); for (const s of SLOTS) if (sv[s[0]] && !game.inv?.has?.(sv[s[0]])) sv[s[0]] = null; Object.assign(l, sv); changed(); build(body); }; row.appendChild(lb); }
        pane.appendChild(row);
      });
    } else {
      for (const s of SETS) {
        const worn = ITEMS.filter(i => s.items.includes(i[0]));
        const row = h('div', 'cv-card bq-set');
        const have = worn.filter(i => game.inv?.has?.(id(i[0]))).length;
        row.appendChild(h('b', null, '🏅 ' + s.title + '  ' + have + '/3'));
        row.appendChild(h('div', 'cv-muted', worn.map(i => i[2] + i[1]).join(' + ')));
        pane.appendChild(row);
      }
    }
  }
  function randomize() {
    const l = getLook();
    l.body = pick(SW.body); l.belly = pick(SW.belly); l.tuft = pick(SW.tuft); l.cheek = pick(SW.cheek);
    for (const [s] of SLOTS) { const o = ITEMS.filter(i => i[3] === s && game.inv?.has?.(id(i[0]))); l[s] = o.length && Math.random() < .7 ? id(pick(o)[0]) : null; }
    game.audio?.sfx?.('pop'); changed();
  }

  // ---------- buying ----------
  function openBuy() {
    if (game.shop?.open) { game.shop.open('boutique'); return; }
    game.ui?.openPanel?.({ id: 'boutique_buy', title: '🛍️ 啾啾衣帽间', width: 480, render(body) {
      body.innerHTML = '';
      body.appendChild(h('div', 'cv-muted', '🌰 ' + game.coins.get()));
      const g = h('div', 'bq-list'); body.appendChild(g);
      for (const it of ITEMS) {
        const iid = id(it[0]); const row = h('div', 'bq-row');
        row.appendChild(h('span', 'bq-lab2', it[2] + ' ' + it[1]));
        const own = game.inv.has(iid);
        const b = h('button', 'cv-btn' + (own ? '' : ' primary'), own ? '已拥有' : '🌰 ' + it[4]); b.disabled = own;
        b.onclick = () => { if (game.coins.spend(it[4])) { game.inv.add(iid, 1); game.audio?.sfx?.('coin'); game.emit('shop:buy', { id: iid, n: 1, cost: it[4] }); game.ui?.toast?.('买下了 ' + it[1], { icon: it[2] }); game.ui.closePanel('boutique_buy'); openBuy(); } else { game.audio?.sfx?.('fail'); game.ui?.toast?.('松果不够哦', { icon: '🌰' }); } };
        row.appendChild(b); g.appendChild(row);
      }
    } });
  }

  // ---------- scene ----------
  const WALLH = 2 * T;
  const wallCol = '#f3d9c4', floorA = '#d9b38a', floorB = '#cfa77c';
  function drawRack(c, x, y, cols, t) {
    rect(c, x - 26, y - 4, 52, 4, '#7a5a3a'); rect(c, x - 24, y - 44, 3, 44, '#7a5a3a'); rect(c, x + 21, y - 44, 3, 44, '#7a5a3a'); rect(c, x - 26, y - 44, 52, 4, '#8f6c46');
    for (let i = 0; i < 5; i++) { const px = x - 18 + i * 9; rect(c, px, y - 40, 7, 3, '#bbb'); rect(c, px, y - 37, 7, 22 + (i % 2) * 4, cols[i % cols.length]); rect(c, px, y - 37, 7, 3, 'rgba(255,255,255,.3)'); }
  }
  function drawMirror(c, x, y, t) {
    rect(c, x - 20, y - 64, 40, 64, '#8f6c46'); rect(c, x - 16, y - 60, 32, 56, '#cfeaf5'); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(x - 12, y - 56); c.lineTo(x - 2, y - 56); c.lineTo(x - 14, y - 34); c.fill();
    const s = (Math.sin(t * 2) + 1) / 2; star(c, x + 8, y - 48, 3 + s * 2, 'rgba(255,255,255,.9)'); rect(c, x - 14, y, 28, 4, '#6e5236');
  }
  function drawDye(c, x, y, t) {
    rect(c, x - 22, y - 22, 44, 22, '#8f6c46'); rect(c, x - 22, y - 24, 44, 5, '#a98258');
    const cols = ['#e8643c', '#6fc3d8', '#9ed36a']; cols.forEach((col, i) => { const px = x - 15 + i * 15; rect(c, px - 5, y - 40, 10, 16, 'rgba(255,255,255,.7)'); rect(c, px - 4, y - 34 + (i % 2) * 2, 8, 10 - (i % 2) * 2, col); rect(c, px - 3, y - 42, 6, 3, '#6e5236'); });
  }
  function drawCounter(c, x, y) {
    rect(c, x - 56, y - 28, 112, 28, '#a67c52'); rect(c, x - 58, y - 32, 116, 7, '#c79a68'); rect(c, x - 56, y - 20, 112, 3, 'rgba(0,0,0,.12)');
    ell(c, x - 36, y - 38, 6, 5, '#ffcf3f'); ell(c, x + 30, y - 38, 7, 6, '#fff'); rect(c, x + 24, y - 38, 12, 4, '#e8a0a8'); // coin dish & cake
  }
  const bgLook = { body: '#f6d86a', belly: '#fffbe0', tuft: '#4aa0d8', cheek: '#ff9aa8', hat: id('hat_bucket'), outfit: id('out_apron'), accessory: id('acc_bowtie') };
  const solidR = [];
  const scene = {
    id: 'boutique', name: '啾啾衣帽间', w: W, h: H,
    spawn: { x: 7 * T, y: 9 * T }, arrivals: { town: { x: 7 * T, y: 9 * T } },
    spots: { npc1: { x: 3 * T, y: 8 * T }, npc2: { x: 11 * T, y: 8 * T }, npc3: { x: 5 * T + 16, y: 5 * T + 16 }, npc4: { x: 10 * T, y: 6 * T + 8 } },
    music: 'shop',
    drawGround(c, v) {
      const pw = W * T;
      for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
        const px = tx * T, py = ty * T; if (px + T < v.x || px > v.x + v.w || py + T < v.y || py > v.y + v.h) continue;
        if (ty < 2) { rect(c, px, py, T, T, wallCol); if (ty === 1) rect(c, px, py + T - 6, T, 6, '#e0b99f'); rect(c, px + 14, py, 4, T - 6 * (ty === 1), 'rgba(255,255,255,.25)'); }
        else if (game.art?.drawTile) { game.art.drawTile(c, 'floor', px, py); rect(c, px, py, T, T, (tx + ty) % 2 ? 'rgba(180,120,70,.16)' : 'rgba(255,230,190,.12)'); }
        else rect(c, px, py, T, T, (tx + ty) % 2 ? floorA : floorB);
      }
      // door mat + rug
      rect(c, 6 * T, 10 * T - 6, 2 * T, 6, '#b8584a');
      ell(c, 7 * T, 6 * T + 8, 3 * T, 1.3 * T, 'rgba(200,110,150,.35)'); ell(c, 7 * T, 6 * T + 8, 2.5 * T, 1.0 * T, 'rgba(255,230,240,.35)');
      // banner
      rect(c, 5 * T, 8, 4 * T, 26, '#c2566f'); rect(c, 5 * T, 8, 4 * T, 4, '#e07a92');
      c.fillStyle = '#fff'; c.font = 'bold 16px sans-serif'; c.textAlign = 'center'; c.fillText('啾啾衣帽间', 7 * T, 29); c.textAlign = 'start';
    },
    drawOver(c, v) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, 0, W * T, 3); },
    isSolid(px, py) { return px < 20 || px > W * T - 20 || py < 2 * T + 10 || py > H * T - 2; },
    portals: [{ x: 6 * T, y: 10 * T + 4, w: 2 * T, h: T, to: 'town', label: '小镇' }],
    onEnter() {
      if (!st.gift) { st.gift = true; game.inv.add(id('hat_straw'), 1); game.ui?.toast?.('啾啾送了你一顶草编遮阳帽！', { icon: '🎁' }); game.save?.(); setTimeout(() => game.ui?.dialog?.({ speaker: '啾啾', portrait: '🐤', text: '欢迎光临！这顶帽子送你～对着镜子就能换装啦。' }), 400); }
    },
  };
  game.registerScene(scene);

  function ent(o) { return Object.assign({ scene: 'boutique', w: 24, h: 12, solid: true, radius: 44 }, o); }
  game.registerSystem({
    id: 'boutique',
    init() {
      const A = (e) => game.addEntity(ent(e));
      A({ id: 'bq_keeper', x: 10 * T + 16, y: 3 * T + 12, w: 22, h: 10, radius: 56, prompt: '逛逛 / 买衣服',
        interact() { game.audio?.sfx?.('chirp'); game.ui?.dialog?.({ speaker: '啾啾', portrait: '🐤', text: '今天想换什么样子呢？', choices: [{ label: '🛍️ 买衣服', value: 'buy' }, { label: '🪞 去换装', value: 'look' }, { label: '再看看', value: 'no' }] })?.then(v => { if (v === 'buy') openBuy(); else if (v === 'look') openLook(); }); },
        draw(c, t) { game.art?.drawShadow?.(c, 10 * T + 16, 3 * T + 12, 12); if (game.art?.drawChirp) game.art.drawChirp(c, 10 * T + 16, 3 * T + 12, bgLook, { dir: 'down', frame: Math.floor(t * 2) % 2, scale: 1 }); else drawFallback(c, 10 * T + 16, 3 * T + 12, bgLook, 'down', 1); } });
      A({ id: 'bq_counter', x: 10 * T + 16, y: 4 * T + 18, w: 112, h: 14, radius: 0, solid: true, draw(c) { drawCounter(c, 10 * T + 16, 4 * T + 18); } });
      A({ id: 'bq_counter_hit', x: 10 * T + 16, y: 5 * T + 6, w: 8, h: 4, solid: false, radius: 56, prompt: '柜台选购', interact() { openBuy(); }, draw() {} });
      A({ id: 'bq_mirror', x: 3 * T, y: 3 * T + 20, radius: 52, prompt: '照镜子换装', interact() { game.audio?.sfx?.('open'); openLook('hat'); }, draw(c, t) { drawMirror(c, 3 * T, 3 * T + 20, t); } });
      A({ id: 'bq_dye', x: 5 * T + 4, y: 3 * T + 22, w: 44, radius: 52, prompt: '染色台', interact() { game.audio?.sfx?.('pop'); openLook('color'); }, draw(c, t) { drawDye(c, 5 * T + 4, 3 * T + 22, t); } });
      [[1.7, 6.2, ['#e0584e', '#f4e3c3', '#4d78c2']], [1.7, 8.4, ['#ffd23f', '#f08fb8', '#5fb858']], [12.3, 7, ['#3a3a8c', '#b9b6ef', '#e58a3b']], [12.3, 9.2, ['#fff', '#3c6fb4', '#e8a0a8']]].forEach(([tx, ty, cols], i) => {
        const x = tx * T, y = ty * T; A({ id: 'bq_rack' + i, x, y, w: 50, h: 10, radius: 48, prompt: '看看衣服', interact() { openBuy(); }, draw(c, t) { drawRack(c, x, y, cols, t); } });
      });
      game.ui?.addStyle?.(`
.bq-wrap{display:flex;gap:12px;flex-wrap:wrap}.bq-left{display:flex;flex-direction:column;align-items:center;gap:6px;width:190px}
.bq-right{flex:1;min-width:250px}.bq-prev{border-radius:12px;border:2px solid #e0c9a0;cursor:pointer;max-width:100%}
.bq-title{font-weight:bold;color:#c2566f;text-align:center}.bq-pane{margin-top:8px;display:flex;flex-direction:column;gap:8px;max-height:300px;overflow:auto}
.bq-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.bq-lab{width:64px;font-size:13px}.bq-lab2{flex:1;font-size:14px}
.bq-sw{width:24px;height:24px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px #b9a37c;cursor:pointer;padding:0}
.bq-sw.on{box-shadow:0 0 0 3px #c2566f}.bq-pick{width:30px;height:26px;padding:0;border:none;background:none}
.bq-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px}.bq-it.on{outline:3px solid #c2566f}
.bq-mini{border-radius:8px;border:1px solid #e0c9a0}.bq-list{display:flex;flex-direction:column;gap:6px;max-height:380px;overflow:auto}`);
      game.on?.('look:open', () => openLook());
      game.ui?.addHudButton?.({ id: 'boutique_look', icon: '👕', label: '换装', onClick: () => openLook() });
      updateTitle();
    },
  });

  game.boutique = { open: openLook, buy: openBuy, title: () => st.title || '' };
}
