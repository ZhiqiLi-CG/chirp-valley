// 啾啾谷 — tasks module: sign-in, daily tasks, achievements, collection album, profile card.
// Driven only by standard events. Persisted in game.mod('tasks').

const CATS = [
  ['crop', '🌾', '作物'], ['fish', '🐟', '鱼类'], ['bug', '🦋', '昆虫'], ['forage', '🍄', '采集'],
  ['ore', '💎', '矿石'], ['food', '🍲', '料理'], ['furniture', '🪑', '家具'], ['cloth', '👒', '服饰'],
];
const CAT_MAP = Object.fromEntries(CATS.map(c => [c[0], c]));
const MILESTONES = [[25, 100], [50, 250], [75, 500], [100, 1200]];

const SIGNIN = [
  { c: 50, x: 10 }, { c: 80, x: 15 }, { c: 120, x: 20 }, { c: 160, x: 25 },
  { c: 220, x: 30 }, { c: 300, x: 40 }, { c: 600, x: 100 },
];

// daily task templates: id, icon, text, counter key, [min,max] need, per-unit reward weight
const TEMPLATES = [
  ['harvest', '🌾', '收获 {n} 份作物', 'harvest', 3, 8],
  ['plant', '🌱', '播种 {n} 次', 'plant', 3, 8],
  ['water', '💧', '给作物浇水 {n} 次', 'water', 4, 10],
  ['fish', '🎣', '钓起 {n} 条鱼', 'fish', 2, 5],
  ['cook', '🍳', '烹饪 {n} 道料理', 'cook', 2, 4],
  ['serve', '🍽️', '为客人上菜 {n} 次', 'serve', 2, 5],
  ['talk', '💬', '和 {n} 位居民聊天', 'talk', 3, 5],
  ['coins', '🌰', '赚取 {n} 松果', 'coinsEarned', 200, 500],
  ['forage', '🍄', '在森林采集 {n} 样东西', 'forage', 3, 6],
  ['bug', '🦋', '捕捉 {n} 只昆虫', 'bug', 2, 4],
  ['mini', '🎮', '玩 {n} 局小游戏', 'minigame', 1, 2],
  ['feed', '🍖', '喂宠物 {n} 次', 'petFeed', 1, 2],
  ['playpet', '🧶', '陪宠物玩 {n} 次', 'petPlay', 1, 2],
  ['furn', '🪑', '摆放 {n} 件家具', 'furniture', 1, 2],
  ['animal', '🥚', '收集 {n} 次牧场产物', 'animal', 2, 4],
  ['ore', '⛏️', '挖 {n} 块矿石', 'ore', 2, 4],
  ['sell', '🧺', '卖出 {n} 件物品', 'sell', 3, 6],
  ['buy', '🛍️', '购买 {n} 件物品', 'buy', 1, 3],
  ['gift', '🎁', '送出 {n} 份礼物', 'gift', 1, 2],
  ['look', '👗', '换一次新造型', 'look', 1, 1],
  ['visit', '🧭', '串门走访 {n} 个地点', 'visits', 4, 7],
  ['items', '🎒', '获得 {n} 件物品', 'items', 6, 14],
  ['quest', '📜', '完成 {n} 个委托', 'quest', 1, 1],
  ['spend', '💸', '花掉 {n} 松果', 'spent', 100, 300],
];

// achievements: id, icon, name, counter key, description ({n}), tiers
const ACH = [
  ['harvest', '🌾', '丰收之喜', 'harvest', '累计收获 {n} 份作物', [20, 150, 600]],
  ['plant', '🌱', '播种好手', 'plant', '累计播种 {n} 次', [20, 150, 600]],
  ['water', '💧', '细雨润田', 'water', '累计浇水 {n} 次', [30, 250, 1000]],
  ['animal', '🐔', '牧场小帮手', 'animal', '累计收集牧场产物 {n} 次', [10, 80, 300]],
  ['fish', '🎣', '垂钓爱好者', 'fish', '累计钓起 {n} 条鱼', [10, 60, 250]],
  ['bug', '🦋', '追光捕手', 'bug', '累计捕捉 {n} 只昆虫', [10, 60, 250]],
  ['forage', '🍄', '林间拾趣', 'forage', '累计采集 {n} 样东西', [15, 100, 400]],
  ['ore', '⛏️', '叮当矿工', 'ore', '累计挖掘 {n} 块矿石', [10, 60, 250]],
  ['cook', '🍳', '锅铲学徒', 'cook', '累计烹饪 {n} 道料理', [10, 60, 250]],
  ['serve', '🛎️', '热情招待', 'serve', '累计上菜 {n} 次', [10, 80, 300]],
  ['serveCoins', '🥘', '小店红火', 'serveCoins', '上菜累计收入 {n} 松果', [300, 3000, 15000]],
  ['talk', '💬', '谷中话匣子', 'talk', '累计与居民聊天 {n} 次', [10, 80, 300]],
  ['npcs', '🤝', '四海皆友', 'npcs', '结识 {n} 位不同的居民', [3, 6, 10]],
  ['gift', '🎀', '心意传递', 'gift', '累计送出 {n} 份礼物', [3, 20, 80]],
  ['quest', '📜', '委托达人', 'quest', '累计完成 {n} 个委托', [3, 15, 50]],
  ['coinsEarned', '🌰', '松果小富翁', 'coinsEarned', '累计赚取 {n} 松果', [1000, 10000, 80000]],
  ['spent', '💸', '大方买家', 'spent', '累计花费 {n} 松果', [500, 5000, 40000]],
  ['sell', '🧺', '买卖兴隆', 'sell', '累计卖出 {n} 件物品', [20, 150, 600]],
  ['buy', '🛍️', '逛街达人', 'buy', '累计购买 {n} 件物品', [10, 80, 300]],
  ['minigame', '🎮', '游乐场常客', 'minigame', '累计玩 {n} 局小游戏', [5, 30, 120]],
  ['furniture', '🏡', '温馨布置师', 'furniture', '累计摆放 {n} 件家具', [5, 30, 120]],
  ['look', '👗', '时尚弄潮儿', 'look', '累计更换造型 {n} 次', [3, 15, 50]],
  ['petFeed', '🍖', '贴心饲养员', 'petFeed', '累计喂宠物 {n} 次', [5, 40, 150]],
  ['petPlay', '🧶', '快乐玩伴', 'petPlay', '累计陪宠物玩 {n} 次', [5, 40, 150]],
  ['visits', '🧭', '山谷行者', 'visits', '累计走访 {n} 次不同场景', [20, 150, 600]],
  ['weather', '⛅', '观天识云', 'weather', '见证 {n} 次天气变化', [5, 40, 150]],
  ['days', '📅', '住进山谷', 'days', '在啾啾谷生活 {n} 天', [3, 14, 60]],
  ['level', '⭐', '步步高升', 'level', '达到 {n} 级', [5, 15, 30]],
  ['items', '🎒', '囤货小能手', 'items', '累计获得 {n} 件物品', [50, 400, 2000]],
  ['signins', '🎁', '每日打卡', 'signins', '累计签到 {n} 天', [3, 14, 50]],
  ['dailyDone', '📋', '日常达人', 'dailyDone', '累计领取 {n} 个每日任务奖励', [5, 40, 150]],
  ['bonus', '🧰', '满勤宝箱', 'bonus', '开启 {n} 次全勤宝箱', [2, 15, 50]],
  ['album', '📖', '图鉴收藏家', 'album', '图鉴收录 {n} 种物品', [10, 40, 100]],
  ['alb_crop', '🥕', '田园图鉴', 'alb_crop', '收录 {n} 种作物', [3, 8, 16]],
  ['alb_fish', '🐠', '水族图鉴', 'alb_fish', '收录 {n} 种鱼类', [3, 8, 16]],
  ['alb_bug', '🐞', '虫虫图鉴', 'alb_bug', '收录 {n} 种昆虫', [3, 8, 16]],
  ['alb_forage', '🌿', '林地图鉴', 'alb_forage', '收录 {n} 种采集品', [3, 8, 16]],
  ['alb_ore', '💎', '矿脉图鉴', 'alb_ore', '收录 {n} 种矿石', [2, 5, 10]],
  ['alb_food', '🍱', '美食图鉴', 'alb_food', '收录 {n} 种料理', [3, 8, 16]],
  ['alb_furniture', '🛋️', '家居图鉴', 'alb_furniture', '收录 {n} 件家具', [3, 10, 25]],
  ['alb_cloth', '🧢', '衣橱图鉴', 'alb_cloth', '收录 {n} 件服饰', [3, 10, 25]],
  ['ach', '🏆', '成就收割机', 'ach', '解锁 {n} 个成就等级', [10, 40, 90]],
];
const TIER_NAME = ['铜', '银', '金'];
const TIER_ICON = ['🥉', '🥈', '🥇'];
const TIER_COINS = [100, 300, 800];
const TIER_XP = [20, 60, 150];

const FAV = [
  ['harvest', '🌾 种田', '田园农夫'], ['fish', '🎣 钓鱼', '悠闲钓手'], ['bug', '🦋 捕虫', '捕虫小能手'],
  ['forage', '🍄 采集', '森林拾荒者'], ['cook', '🍳 烹饪', '大厨苗子'], ['serve', '🍽️ 招待客人', '热情店员'],
  ['talk', '💬 聊天', '社交明星'], ['minigame', '🎮 小游戏', '游乐场玩家'], ['furniture', '🏡 布置家园', '家居设计师'],
  ['petFeed', '🐾 照顾宠物', '宠物伙伴'], ['ore', '⛏️ 挖矿', '矿洞探险家'], ['quest', '📜 做委托', '热心居民'],
];

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => (n >= 10000 ? (n / 10000).toFixed(n % 10000 ? 1 : 0) + '万' : String(n));

export default function install(game) {
  let S = null;            // persisted state
  let rewarding = false;   // true while we pay out rewards (not counted as earned)
  let curBody = null, tab = 'sign', albCat = 'crop', lastBadge = -1;
  let autoDay = -1, autoWait = 2.5, chkT = 0;
  const catCount = {};

  const today = () => game.state?.time?.day ?? 1;
  const cnt = k => S.counters[k] || 0;
  const inc = (k, n = 1) => { S.counters[k] = (S.counters[k] || 0) + n; };

  function allItems() {
    const a = game.items?.all?.();
    if (!a) return [];
    if (Array.isArray(a)) return a;
    if (a instanceof Map) return [...a.values()];
    return Object.values(a);
  }

  function val(k) {
    if (k === 'level') return game.state?.level || 1;
    if (k === 'album') return Object.keys(S.album).length;
    if (k === 'npcs') return Object.keys(S.npcs).length;
    if (k === 'ach') return S.ach ? Object.values(S.ach).reduce((a, o) => a + (o.t || 0), 0) : 0;
    if (k.startsWith('alb_')) return catCount[k.slice(4)] || 0;
    return cnt(k);
  }

  function give(c, x) {
    rewarding = true;
    try { if (c) game.coins?.add?.(c); if (x) game.addXp?.(x); } finally { rewarding = false; }
  }
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const sfx = n => game.audio?.sfx?.(n);

  // ---------- daily tasks ----------
  function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

  function genDaily() {
    const day = today();
    const r = rng(day * 7 + 13 + (S.counters.days || 0));
    const pool = TEMPLATES.slice();
    const list = [];
    while (list.length < 5 && pool.length) {
      const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
      let need = t[4] + Math.floor(r() * (t[5] - t[4] + 1));
      if (need > 20) need = Math.round(need / 50) * 50 || t[4];
      const w = t[3] === 'coinsEarned' || t[3] === 'spent' ? need / 40 : need;
      list.push({
        tid: t[0], need, base: cnt(t[3]), done: false, claimed: false,
        c: Math.round(40 + Math.min(w, 10) * 12), x: Math.round(8 + Math.min(w, 10) * 3),
      });
    }
    S.daily = { day, list, bonusClaimed: false };
  }
  const tpl = tid => TEMPLATES.find(t => t[0] === tid);
  const prog = t => Math.max(0, Math.min(t.need, cnt(tpl(t.tid)[3]) - t.base));

  function checkDaily() {
    let changed = false;
    for (const t of S.daily.list) {
      if (!t.done && prog(t) >= t.need) {
        t.done = true; changed = true;
        const d = tpl(t.tid);
        toast('每日任务完成：' + d[2].replace('{n}', t.need), d[1]);
        sfx('success');
        game.emit('task:complete', { id: t.tid });
      }
    }
    return changed;
  }

  function claimTask(i) {
    const t = S.daily.list[i];
    if (!t || !t.done || t.claimed) return;
    t.claimed = true; inc('dailyDone');
    give(t.c, t.x); sfx('coin');
    toast(`获得 ${t.c} 🌰 +${t.x} 经验`, '📋');
    game.save?.();
  }
  function bonusReady() { return S.daily.list.every(t => t.claimed) && !S.daily.bonusClaimed; }
  function claimBonus() {
    if (!bonusReady()) return;
    S.daily.bonusClaimed = true; inc('bonus');
    give(400, 80); sfx('levelup');
    toast('全勤宝箱开启！获得 400 🌰 +80 经验', '🧰');
    game.save?.();
  }

  // ---------- sign-in ----------
  function signAvailable() { return S.signin.last !== today(); }
  function nextStreak() { return (S.signin.last === today() - 1 ? S.signin.streak : (S.signin.last === today() ? S.signin.streak : 0)) + (S.signin.last === today() ? 0 : 1); }
  function claimSign() {
    if (!signAvailable()) return;
    const st = nextStreak();
    const r = SIGNIN[(st - 1) % 7];
    S.signin.streak = st; S.signin.last = today(); inc('signins');
    give(r.c, r.x); sfx('coin');
    toast(`签到成功！第 ${st} 天，获得 ${r.c} 🌰 +${r.x} 经验`, '🎁');
    game.save?.();
  }

  // ---------- achievements ----------
  function checkAch() {
    for (const a of ACH) {
      const rec = S.ach[a[0]] || (S.ach[a[0]] = { t: 0, c: 0 });
      const v = val(a[3]);
      while (rec.t < 3 && v >= a[5][rec.t]) {
        rec.t++;
        toast(`成就解锁：${a[2]} ${TIER_NAME[rec.t - 1]}`, TIER_ICON[rec.t - 1]);
        sfx('success');
        game.emit('achievement:unlock', { id: a[0], tier: rec.t });
      }
    }
  }
  function claimAch(id) {
    const rec = S.ach[id]; if (!rec) return;
    let c = 0, x = 0;
    while (rec.c < rec.t) { c += TIER_COINS[rec.c]; x += TIER_XP[rec.c]; rec.c++; }
    if (c) { give(c, x); sfx('coin'); toast(`成就奖励 ${c} 🌰 +${x} 经验`, '🏆'); game.save?.(); }
  }
  const achClaimable = () => ACH.reduce((n, a) => { const r = S.ach[a[0]]; return n + (r && r.c < r.t ? 1 : 0); }, 0);

  // ---------- album ----------
  function recordItem(id, silent) {
    if (S.album[id]) return;
    const def = game.items?.get?.(id);
    if (!def || !CAT_MAP[def.cat]) return;
    S.album[id] = def.cat;
    catCount[def.cat] = (catCount[def.cat] || 0) + 1;
    if (!silent) toast(`图鉴新增：${def.name}`, def.icon || '📖');
  }
  function catStats(cat) {
    const list = allItems().filter(d => d.cat === cat);
    const got = list.filter(d => S.album[d.id]).length;
    const total = list.length;
    return { list, got, total, pct: total ? Math.floor(got * 100 / total) : 0 };
  }
  function albClaimable(cat) {
    const st = catStats(cat);
    const done = S.albumClaimed[cat] || 0;
    let n = 0;
    for (let i = done; i < MILESTONES.length; i++) if (st.total && st.pct >= MILESTONES[i][0]) n++; else break;
    return n;
  }
  function claimAlb(cat) {
    let c = 0, k = S.albumClaimed[cat] || 0;
    const st = catStats(cat);
    while (k < MILESTONES.length && st.total && st.pct >= MILESTONES[k][0]) { c += MILESTONES[k][1]; k++; }
    if (c) { S.albumClaimed[cat] = k; give(c, Math.round(c / 5)); sfx('coin'); toast(`图鉴里程碑奖励 ${c} 🌰`, '📖'); game.save?.(); }
  }

  // ---------- badges ----------
  function claimCount() {
    let n = signAvailable() ? 1 : 0;
    n += S.daily.list.filter(t => t.done && !t.claimed).length;
    if (bonusReady()) n++;
    n += achClaimable();
    for (const c of CATS) n += albClaimable(c[0]) ? 1 : 0;
    return n;
  }
  function tabDot(k) {
    if (k === 'sign') return signAvailable();
    if (k === 'daily') return S.daily.list.some(t => t.done && !t.claimed) || bonusReady();
    if (k === 'ach') return achClaimable() > 0;
    if (k === 'album') return CATS.some(c => albClaimable(c[0]) > 0);
    return false;
  }
  function refreshBadge() {
    const n = claimCount();
    if (n !== lastBadge) { lastBadge = n; game.ui?.setBadge?.('tasks', n); }
  }

  // ---------- panel ----------
  function open(t) {
    if (t) tab = t;
    game.ui?.openPanel?.({
      id: 'tasks', title: '🎁 啾啾手册', width: 560,
      render(body) { curBody = body; draw(); },
      onClose() { curBody = null; },
    });
  }

  function bar(p, max) { return `<div class="cv-bar"><i style="width:${Math.round(100 * Math.min(1, p / Math.max(1, max)))}%"></i></div>`; }

  function viewSign() {
    const avail = signAvailable();
    const st = nextStreak();
    const cur = avail ? st : S.signin.streak;
    const idx = ((cur - 1) % 7 + 7) % 7;
    let h = `<p class="cv-muted">连续签到能拿到更丰厚的奖励，第 7 天有大礼。中断一天将重新开始。当前连续 <b>${S.signin.streak}</b> 天。</p><div class="tk-track">`;
    SIGNIN.forEach((r, i) => {
      const got = avail ? i < idx : i <= idx && S.signin.streak > 0;
      const now = avail && i === idx;
      h += `<div class="tk-day${got ? ' got' : ''}${now ? ' now' : ''}${i === 6 ? ' big' : ''}"><small>第${i + 1}天</small><div class="tk-ic">${i === 6 ? '🧰' : '🌰'}</div><b>${r.c}</b><small>+${r.x} 经验</small>${got ? '<span class="tk-ck">✔</span>' : ''}</div>`;
    });
    h += `</div><div style="text-align:center;margin-top:12px"><button class="cv-btn primary" data-act="sign" ${avail ? '' : 'disabled'}>${avail ? '今日签到' : '今日已签到 ✔'}</button></div>`;
    return h;
  }

  function viewDaily() {
    let h = `<p class="cv-muted">每天清晨刷新 5 个任务，全部领取后可开启全勤宝箱。</p>`;
    S.daily.list.forEach((t, i) => {
      const d = tpl(t.tid), p = prog(t);
      h += `<div class="cv-card tk-row"><div class="tk-ic">${d[1]}</div><div class="tk-mid"><b>${esc(d[2].replace('{n}', t.need))}</b>${bar(p, t.need)}<small class="cv-muted">${p}/${t.need} · 奖励 ${t.c} 🌰 +${t.x} 经验</small></div>
        <button class="cv-btn ${t.done && !t.claimed ? 'primary' : ''}" data-act="task" data-i="${i}" ${t.done && !t.claimed ? '' : 'disabled'}>${t.claimed ? '已领取' : t.done ? '领取' : '进行中'}</button></div>`;
    });
    const done = S.daily.list.filter(t => t.claimed).length;
    h += `<div class="cv-card tk-row"><div class="tk-ic">🧰</div><div class="tk-mid"><b>全勤宝箱</b>${bar(done, 5)}<small class="cv-muted">${done}/5 · 奖励 400 🌰 +80 经验</small></div>
      <button class="cv-btn ${bonusReady() ? 'primary' : ''}" data-act="bonus" ${bonusReady() ? '' : 'disabled'}>${S.daily.bonusClaimed ? '已开启' : '开启'}</button></div>`;
    return h;
  }

  function viewAch() {
    const unlocked = val('ach');
    let h = `<p class="cv-muted">已解锁 <b>${unlocked}</b> / ${ACH.length * 3} 个成就等级。</p>`;
    for (const a of ACH) {
      const rec = S.ach[a[0]] || { t: 0, c: 0 };
      const v = val(a[3]);
      const tgt = a[5][Math.min(rec.t, 2)];
      const claim = rec.c < rec.t;
      h += `<div class="cv-card tk-row${rec.t ? '' : ' dim'}"><div class="tk-ic">${a[1]}</div><div class="tk-mid"><b>${esc(a[2])} <span class="tk-tier">${rec.t ? TIER_ICON[rec.t - 1] : '🔒'}</span></b>
        <small class="cv-muted">${esc(a[4].replace('{n}', fmt(tgt)))}</small>${bar(Math.min(v, tgt), tgt)}<small class="cv-muted">${fmt(Math.min(v, a[5][2]))}/${fmt(tgt)}${rec.t >= 3 ? ' · 已满级' : ''}</small></div>
        <button class="cv-btn ${claim ? 'primary' : ''}" data-act="ach" data-id="${a[0]}" ${claim ? '' : 'disabled'}>${claim ? '领取' : rec.t ? '已领取' : '未达成'}</button></div>`;
    }
    return h;
  }

  function viewAlbum() {
    const total = CATS.reduce((n, c) => n + catStats(c[0]).total, 0);
    const got = Object.keys(S.album).length;
    let h = `<p class="cv-muted">获得过的物品会自动记录在这里。总收录 <b>${got}</b>${total ? ' / ' + total : ''}。</p><div class="cv-tabs tk-cats">`;
    for (const c of CATS) {
      const s = catStats(c[0]);
      h += `<button class="cv-tab${c[0] === albCat ? ' active' : ''}" data-act="cat" data-id="${c[0]}">${c[1]} ${c[2]} ${s.pct}%${albClaimable(c[0]) ? ' 🔴' : ''}</button>`;
    }
    h += '</div>';
    const s = catStats(albCat);
    h += `<div class="tk-ms">${bar(s.got, s.total || 1)}<small class="cv-muted">${s.got}/${s.total} · 完成度 ${s.pct}%</small><div class="tk-mss">`;
    const done = S.albumClaimed[albCat] || 0;
    MILESTONES.forEach((m, i) => { h += `<span class="${i < done ? 'got' : s.pct >= m[0] ? 'rdy' : ''}">${m[0]}%→${m[1]}🌰</span>`; });
    h += `</div><button class="cv-btn ${albClaimable(albCat) ? 'primary' : ''}" data-act="alb" ${albClaimable(albCat) ? '' : 'disabled'}>领取里程碑奖励</button></div>`;
    h += '<div class="cv-grid tk-grid">';
    if (!s.list.length) h += '<p class="cv-muted">这个分类暂时还没有物品。</p>';
    for (const d of s.list) {
      const has = S.album[d.id];
      h += `<div class="cv-item tk-cell${has ? '' : ' sil'}" title="${has ? esc(d.name) : '未发现'}"><div class="tk-ic">${esc(d.icon || '❔')}</div><small>${has ? esc(d.name) : '???'}</small></div>`;
    }
    return h + '</div>';
  }

  function viewCard() {
    const s = game.state, p = s.player || {};
    let best = null, bv = 0;
    for (const f of FAV) { const v = cnt(f[0]); if (v > bv) { bv = v; best = f; } }
    const look = p.look || {};
    const rows = [
      ['🏠 居住天数', val('days')], ['⭐ 等级', s.level || 1], ['🌰 当前松果', fmt(s.coins || 0)],
      ['💰 累计赚取', fmt(cnt('coinsEarned'))], ['📜 完成委托', cnt('quest')], ['📖 图鉴收录', val('album')],
      ['🏆 成就等级', val('ach') + '/' + ACH.length * 3], ['🎁 连续签到', S.signin.streak + ' 天'],
    ];
    let h = `<div class="tk-card"><div class="tk-av" style="background:${esc(look.body || '#ffd36b')}"><span style="background:${esc(look.tuft || '#ff8a65')}"></span>🐤</div>
      <div><h3>${esc(p.name || '啾啾')}</h3><div class="cv-muted">${best ? esc(best[2]) : '初来乍到的新居民'}</div>
      <div>最爱活动：<b>${best ? best[1] : '还在探索中'}</b></div></div></div><div class="cv-grid tk-stats">`;
    for (const r of rows) h += `<div class="cv-card tk-stat"><small class="cv-muted">${r[0]}</small><b>${esc(r[1])}</b></div>`;
    h += '</div><p class="cv-muted" style="margin-top:8px">活动次数</p><div class="tk-tags">';
    for (const f of FAV) if (cnt(f[0])) h += `<span>${f[1]} ×${fmt(cnt(f[0]))}</span>`;
    return h + '</div>';
  }

  function draw() {
    if (!curBody) return;
    const T = [['sign', '🎁 签到'], ['daily', '📋 每日'], ['ach', '🏆 成就'], ['album', '📖 图鉴'], ['card', '🪪 名片']];
    let h = '<div class="cv-tabs">' + T.map(t => `<button class="cv-tab${t[0] === tab ? ' active' : ''}" data-act="tab" data-id="${t[0]}">${t[1]}${tabDot(t[0]) ? ' 🔴' : ''}</button>`).join('') + '</div>';
    h += '<div class="tk-body">' + ({ sign: viewSign, daily: viewDaily, ach: viewAch, album: viewAlbum, card: viewCard }[tab] || viewSign)() + '</div>';
    const scroll = curBody.querySelector?.('.tk-body')?.scrollTop || 0;
    curBody.innerHTML = h;
    const nb = curBody.querySelector('.tk-body'); if (nb) nb.scrollTop = scroll;
    curBody.onclick = e => {
      const el = e.target.closest?.('[data-act]');
      if (!el || el.disabled) return;
      const a = el.dataset.act, id = el.dataset.id;
      if (a === 'tab') { tab = id; sfx('click'); }
      else if (a === 'cat') { albCat = id; sfx('click'); }
      else if (a === 'sign') claimSign();
      else if (a === 'task') claimTask(+el.dataset.i);
      else if (a === 'bonus') claimBonus();
      else if (a === 'ach') claimAch(id);
      else if (a === 'alb') claimAlb(albCat);
      refreshBadge();
      draw();
    };
  }

  const CSS = `
.tk-body{max-height:62vh;overflow-y:auto;padding:4px 2px}
.tk-track{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
.tk-day{position:relative;text-align:center;border:2px solid rgba(0,0,0,.12);border-radius:10px;padding:6px 2px;background:rgba(255,255,255,.55);display:flex;flex-direction:column;gap:2px}
.tk-day.big{grid-column:span 1;background:rgba(255,220,120,.5)}
.tk-day.now{border-color:#ff9d3a;box-shadow:0 0 0 3px rgba(255,157,58,.35);animation:tkpulse 1.2s infinite}
.tk-day.got{opacity:.6}.tk-ck{position:absolute;top:2px;right:4px;color:#3a9a4a;font-weight:bold}
@keyframes tkpulse{50%{transform:scale(1.05)}}
.tk-ic{font-size:24px;line-height:1.1}
.tk-row{display:flex;align-items:center;gap:10px;margin:6px 0;padding:8px}
.tk-row.dim{opacity:.85}.tk-mid{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.tk-row .cv-btn{white-space:nowrap}
.tk-grid{grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:6px;margin-top:8px}
.tk-cell{text-align:center;padding:6px 2px}.tk-cell small{display:block;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tk-cell.sil .tk-ic{filter:brightness(0);opacity:.3}
.tk-cats{flex-wrap:wrap}
.tk-ms{display:flex;flex-direction:column;gap:4px;margin:6px 0}
.tk-mss{display:flex;gap:6px;flex-wrap:wrap}.tk-mss span{font-size:12px;padding:2px 6px;border-radius:8px;background:rgba(0,0,0,.07)}
.tk-mss .rdy{background:#ffe08a}.tk-mss .got{background:#b8e6b0;text-decoration:line-through}
.tk-card{display:flex;gap:14px;align-items:center;padding:10px;border-radius:12px;background:rgba(255,255,255,.55)}
.tk-card h3{margin:0 0 2px}
.tk-av{position:relative;width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:34px;flex:none}
.tk-av span{position:absolute;top:-6px;left:26px;width:12px;height:14px;border-radius:50% 50% 0 0}
.tk-stats{grid-template-columns:repeat(2,1fr);gap:6px;margin-top:10px}
.tk-stat{display:flex;flex-direction:column;padding:8px}.tk-stat b{font-size:18px}
.tk-tags{display:flex;flex-wrap:wrap;gap:6px}.tk-tags span{padding:3px 8px;border-radius:10px;background:rgba(0,0,0,.07);font-size:13px}
@media(max-width:480px){.tk-track{grid-template-columns:repeat(4,1fr)}.tk-stats{grid-template-columns:1fr 1fr}}
`;

  game.registerSystem({
    id: 'tasks',
    init() {
      S = game.mod('tasks', {
        counters: {}, ach: {}, album: {}, albumClaimed: {}, npcs: {},
        signin: { last: 0, streak: 0 }, daily: null, started: false,
      });
      if (!S.started) { S.started = true; S.counters.days = 1; }
      if (!S.daily || S.daily.day !== today() || !Array.isArray(S.daily.list)) genDaily();
      // rebuild album counts, scan current inventory silently
      for (const id of Object.keys(S.album)) catCount[S.album[id]] = (catCount[S.album[id]] || 0) + 1;
      for (const id of Object.keys(game.state?.inventory || {})) if (game.state.inventory[id] > 0) recordItem(id, true);

      game.ui?.addStyle?.(CSS);
      game.ui?.addHudButton?.({ id: 'tasks', icon: '🎁', label: '手册', onClick: () => open() });

      const on = (e, f) => game.on(e, f);
      on('day:new', () => {
        inc('days'); genDaily(); autoWait = 3;
        if (curBody) draw();
      });
      on('crop:plant', () => inc('plant'));
      on('crop:water', () => inc('water'));
      on('crop:harvest', d => inc('harvest', d?.n || 1));
      on('animal:collect', () => inc('animal'));
      on('fish:catch', () => inc('fish'));
      on('forage:pick', () => inc('forage'));
      on('bug:catch', () => inc('bug'));
      on('ore:mine', () => inc('ore'));
      on('cook:done', () => inc('cook'));
      on('serve:done', d => { inc('serve'); inc('serveCoins', d?.coins || 0); });
      on('shop:buy', d => inc('buy', d?.n || 1));
      on('shop:sell', d => inc('sell', d?.n || 1));
      on('npc:talk', d => { inc('talk'); if (d?.npcId) S.npcs[d.npcId] = 1; });
      on('npc:gift', d => { inc('gift'); if (d?.npcId) S.npcs[d.npcId] = 1; });
      on('quest:complete', () => inc('quest'));
      on('minigame:finish', () => inc('minigame'));
      on('furniture:place', () => inc('furniture'));
      on('look:change', () => inc('look'));
      on('pet:feed', () => inc('petFeed'));
      on('pet:play', () => inc('petPlay'));
      on('scene:enter', () => inc('visits'));
      on('weather:change', () => inc('weather'));
      on('coins:change', d => {
        if (rewarding || !d) return;
        if (d.delta > 0) inc('coinsEarned', d.delta); else if (d.delta < 0) inc('spent', -d.delta);
      });
      on('item:add', d => { if (!d) return; inc('items', d.n || 1); recordItem(d.id, false); });

      checkDaily(); checkAch(); refreshBadge();
    },
    update(dt) {
      if (!S) return;
      chkT += dt;
      if (chkT >= 0.7) {
        chkT = 0;
        const c1 = checkDaily();
        checkAch();
        refreshBadge();
        if (curBody && (c1 || tab === 'daily' || tab === 'ach')) { /* live progress */ if (c1 || tab === 'daily') draw(); }
      }
      // auto-open sign-in once per game day
      if (autoDay !== today() && signAvailable()) {
        autoWait -= dt;
        if (autoWait <= 0) {
          if (!game.ui?.isBlocking?.() && !game.player?.frozen) { autoDay = today(); open('sign'); }
          else autoWait = 2;
        }
      } else if (!signAvailable()) autoDay = today();
    },
  });
}
