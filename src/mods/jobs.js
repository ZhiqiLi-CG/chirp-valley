// 啾啾谷 · jobs: 技能 / 职业 / 打工. Talks to other modules only through events + contract API.
export default function install(game) {
  const S = game.mod('jobs', {
    skills: {}, career: null, ranks: {}, exam: null, lastPaid: 0,
    shiftDay: 0, shiftN: 0, talkDay: 0, talkXp: 0, stats: { delivered: 0, sorted: 0, tidied: 0 },
  });
  const MAX_LV = 10, DAILY_SHIFTS = 4;
  const need = (lv) => 40 * lv + 15 * lv * lv; // xp from lv -> lv+1

  const SKILLS = {
    farm:   { name: '农艺', icon: '🌾', noun: '作物' },
    fish:   { name: '垂钓', icon: '🎣', noun: '鱼获' },
    gather: { name: '采集', icon: '🧺', noun: '采集品' },
    cook:   { name: '厨艺', icon: '🍲', noun: '料理' },
    home:   { name: '家居', icon: '🪑', noun: '家具' },
    social: { name: '社交', icon: '💬', noun: '缘分' },
  };
  const SK = Object.keys(SKILLS);
  const PERKS = [
    { lv: 2, kind: 'coin', p: 0.25, v: 2 }, { lv: 4, kind: 'item', p: 0.10 },
    { lv: 6, kind: 'coin', p: 0.35, v: 5 }, { lv: 8, kind: 'item', p: 0.20 },
    { lv: 10, kind: 'item', p: 0.30 },
  ];
  const perkText = (sk, p) => p.kind === 'coin'
    ? `${Math.round(p.p * 100)}% 概率额外获得 ${p.v}🌰`
    : sk === 'home' || sk === 'social' ? `${Math.round(p.p * 100)}% 概率额外获得 10🌰`
      : `${Math.round(p.p * 100)}% 概率额外获得 1 份${SKILLS[sk].noun}`;

  // event -> [skill, xp]
  const EVT = {
    'crop:plant': ['farm', 3], 'crop:water': ['farm', 1], 'crop:harvest': ['farm', 5],
    'fish:catch': ['fish', 9],
    'forage:pick': ['gather', 4], 'bug:catch': ['gather', 6], 'ore:mine': ['gather', 7],
    'cook:done': ['cook', 7], 'serve:done': ['cook', 5],
    'furniture:place': ['home', 4],
    'npc:talk': ['social', 2], 'npc:gift': ['social', 7], 'quest:complete': ['social', 18],
  };
  const ITEM_EVT = new Set(['crop:harvest', 'fish:catch', 'forage:pick', 'bug:catch', 'ore:mine', 'cook:done']);

  const ROMAN = ['见习', '熟手', '能手', '专家', '大师'];
  const RICON = ['🌱', '🌿', '🍀', '🏅', '👑'];
  const SALARY = [80, 150, 240, 350, 500];
  const CAREERS = {
    gardener: { name: '垄上师', icon: '🌾', skill: 'farm', color: '#7bc96f', desc: '与泥土打交道的行家。',
      exam: (r) => [{ event: 'crop:harvest', count: 6 * r, label: `收获 ${6 * r} 份作物` }, { event: 'crop:water', count: 8 * r, label: `浇水 ${8 * r} 次` }, { event: 'quest:complete', count: r, label: `完成 ${r} 个委托` }] },
    angler: { name: '听潮客', icon: '🎣', skill: 'fish', color: '#5ab0e8', desc: '守着潮声等一尾好鱼。',
      exam: (r) => [{ event: 'fish:catch', count: 4 * r, label: `钓到 ${4 * r} 条鱼` }, { event: 'shop:sell', count: 2 * r, label: `卖出 ${2 * r} 次货物` }, { event: 'npc:talk', count: 3 * r, label: `与居民交谈 ${3 * r} 次` }] },
    ranger: { name: '林间行者', icon: '🧺', skill: 'gather', color: '#c58a4a', desc: '林子里的野味与矿石都认得你。',
      exam: (r) => [{ event: 'forage:pick', count: 5 * r, label: `采摘 ${5 * r} 次` }, { event: 'bug:catch', count: 2 * r, label: `捕虫 ${2 * r} 只` }, { event: 'ore:mine', count: 2 * r, label: `挖矿 ${2 * r} 次` }] },
    cook: { name: '灶台匠', icon: '🍲', skill: 'cook', color: '#e8825a', desc: '一口锅，满谷香。',
      exam: (r) => [{ event: 'cook:done', count: 3 * r, label: `烹饪 ${3 * r} 道菜` }, { event: 'serve:done', count: 3 * r, label: `上菜 ${3 * r} 次` }, { event: 'shop:buy', count: 2 * r, label: `采购 ${2 * r} 次` }] },
    artisan: { name: '巧手匠', icon: '🪑', skill: 'home', color: '#b58be0', desc: '让每个小窝都有温度。',
      exam: (r) => [{ event: 'furniture:place', count: 2 * r + 1, label: `摆放 ${2 * r + 1} 件家具` }, { event: 'jobs:sorted', count: r, label: `完成 ${r} 次分拣工` }, { event: 'jobs:tidied', count: r, label: `完成 ${r} 次清扫工` }] },
  };
  const CIDS = Object.keys(CAREERS);

  // ---------- items / uniforms ----------
  for (const id of CIDS) {
    const c = CAREERS[id];
    game.items?.define?.({ id: 'jobs_uniform_' + id, name: c.name + '工帽', icon: c.icon, desc: `公会发放的${c.name}制服帽。`, cat: 'cloth', buy: null, sell: null, shop: null,
      use: (g) => { const l = g.state?.player?.look; if (l) { l.hat = 'jobs_uniform_' + id; g.emit('look:change', {}); g.ui?.toast?.('戴上了' + c.name + '工帽', { icon: c.icon }); } return false; } });
  }

  // ---------- skill core ----------
  const sk = (id) => (S.skills[id] ||= { lv: 1, xp: 0 });
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  let panelDirty = null;
  function addSkillXp(id, n) {
    if (!SKILLS[id] || n <= 0) return;
    const s = sk(id);
    if (s.lv >= MAX_LV) return;
    if (S.career && CAREERS[S.career]?.skill === id) n = Math.ceil(n * 1.1);
    s.xp += n;
    while (s.lv < MAX_LV && s.xp >= need(s.lv)) {
      s.xp -= need(s.lv); s.lv++;
      toast(`${SKILLS[id].name} 升到 ${s.lv} 级！`, SKILLS[id].icon);
      game.audio?.sfx?.('levelup');
      const pk = PERKS.find((p) => p.lv === s.lv);
      if (pk) toast('新特技：' + perkText(id, pk), '✨');
      game.emit('jobs:skill', { skill: id, level: s.lv });
    }
    if (s.lv >= MAX_LV) s.xp = 0;
    panelDirty?.();
  }
  function perkRoll(id, evt, d) {
    const lv = sk(id).lv;
    for (const p of PERKS) {
      if (lv < p.lv || p.kind !== 'coin') continue;
      if (Math.random() < p.p) { game.coins?.add?.(p.v); }
    }
    let ip = 0;
    for (const p of PERKS) if (p.kind === 'item' && lv >= p.lv) ip = p.p;
    if (ip && Math.random() < ip) {
      const itemId = ITEM_EVT.has(evt) ? d?.id : null;
      if (itemId && game.items?.get?.(itemId)) {
        game.inv?.add?.(itemId, 1);
        toast(`${SKILLS[id].name}特技：额外获得 ${game.items.get(itemId).name}`, '✨');
      } else if (!ITEM_EVT.has(evt) && (id === 'home' || id === 'social')) {
        game.coins?.add?.(10); toast(`${SKILLS[id].name}特技：额外 +10🌰`, '✨');
      }
    }
  }

  // ---------- exams ----------
  const curRank = (c) => S.ranks[c] || 0; // 0 = not yet 见习? join sets 1
  const reqLv = (r) => 2 * r - 1;
  function examTrack(evt, d) {
    const ex = S.exam; if (!ex) return;
    const goals = CAREERS[ex.career].exam(ex.rank);
    let n = 1;
    if (d && typeof d.n === 'number' && (evt === 'crop:harvest' || evt === 'shop:buy' || evt === 'shop:sell')) n = 1; // counts actions, not stacks
    let changed = false;
    goals.forEach((g, i) => { if (g.event === evt && ex.prog[i] < g.count) { ex.prog[i] = Math.min(g.count, ex.prog[i] + n); changed = true; } });
    if (!changed) return;
    if (goals.every((g, i) => ex.prog[i] >= g.count)) passExam();
    panelDirty?.();
  }
  function passExam() {
    const ex = S.exam; if (!ex) return;
    const c = CAREERS[ex.career];
    S.ranks[ex.career] = ex.rank; S.exam = null;
    const reward = 60 * ex.rank + (ex.rank === 5 ? 200 : 0);
    game.coins?.add?.(reward); game.addXp?.(20 * ex.rank);
    toast(`通过考核！${c.name}晋升为【${ROMAN[ex.rank - 1]}】${RICON[ex.rank - 1]}，奖励 ${reward}🌰`, '🎖️');
    game.audio?.sfx?.('success');
    game.emit('jobs:rank', { career: ex.career, rank: ex.rank });
  }

  // ---------- salary ----------
  function payroll(day) {
    if (!S.career) return;
    if (day - S.lastPaid < 7) return;
    S.lastPaid = day;
    const r = curRank(S.career), pay = SALARY[Math.max(0, r - 1)];
    game.coins?.add?.(pay);
    toast(`本周薪水到账：${pay}🌰（${CAREERS[S.career].name}·${ROMAN[r - 1]}）`, '💼');
  }

  // ---------- events ----------
  const watched = new Set(Object.keys(EVT));
  for (const c of CIDS) for (let r = 1; r <= 5; r++) CAREERS[c].exam(r).forEach((g) => watched.add(g.event));
  for (const evt of watched) {
    game.on(evt, (d) => {
      const m = EVT[evt];
      if (m) {
        let xp = m[1];
        if (evt === 'npc:talk') {
          if (S.talkDay !== game.state.time.day) { S.talkDay = game.state.time.day; S.talkXp = 0; }
          if (S.talkXp >= 8) xp = 0; else S.talkXp += xp;
        }
        if (evt === 'crop:harvest' && d?.n > 1) xp = Math.min(xp * d.n, 30);
        if (xp) addSkillXp(m[0], xp);
        perkRoll(m[0], evt, d);
      }
      examTrack(evt, d);
    });
  }
  game.on('day:new', (d) => { payroll(d?.day ?? game.state.time.day); panelDirty?.(); });

  // ---------- shifts ----------
  let shift = null; // {type, ...}
  const shiftsLeft = () => { const day = game.state.time.day; if (S.shiftDay !== day) { S.shiftDay = day; S.shiftN = 0; } return DAILY_SHIFTS - S.shiftN; };
  const bump = () => { shiftsLeft(); S.shiftN++; };
  function shiftPay(base, extraXp) {
    const r = S.career ? curRank(S.career) : 0;
    const pay = Math.round(base * (1 + 0.1 * r));
    game.coins?.add?.(pay);
    const sid = S.career ? CAREERS[S.career].skill : 'social';
    addSkillXp(sid, extraXp); addSkillXp('social', Math.ceil(extraXp / 2));
    game.addXp?.(Math.ceil(extraXp / 2));
    return pay;
  }
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const emojiAt = (ctx, e, x, y, s) => { if (game.art?.drawEmoji) game.art.drawEmoji(ctx, e, x, y, s); else { ctx.font = s + 'px serif'; ctx.textAlign = 'center'; ctx.fillText(e, x, y); } };

  function endShift(msg, icon) {
    if (!shift) return;
    for (const id of shift.ents || []) game.removeEntity?.(id);
    shift = null;
    if (msg) toast(msg, icon);
  }
  function placeAt(sceneId, off = 0) {
    const sc = game.scenes?.[sceneId]; if (!sc) return null;
    const keys = Object.keys(sc.spots || {});
    for (let i = 0; i < 12; i++) {
      const sp = keys.length ? sc.spots[rnd(keys)] : sc.spawn;
      const x = sp.x + off + (i ? (Math.random() - 0.5) * 80 : 0), y = sp.y + (i ? (Math.random() - 0.5) * 60 : 0);
      if (!sc.isSolid?.(x, y)) return { x, y };
    }
    return { x: sc.spawn.x, y: sc.spawn.y + 40 };
  }
  const SCN = { town: '小镇', farm: '农场', beach: '海滩', forest: '森林', shop: '杂货铺', restaurant: '餐厅', arcade: '游乐场', hall: '小镇礼堂' };

  function startDelivery() {
    const pool = ['town', 'farm', 'beach', 'forest', 'shop', 'restaurant', 'arcade'].filter((s) => game.scenes?.[s]);
    if (!pool.length) return toast('暂时没有可投递的地方');
    const stops = [];
    while (stops.length < 2) { const s = rnd(pool); if (stops.length && s === stops[stops.length - 1] && pool.length > 1) continue; stops.push(s); }
    shift = { type: 'delivery', stops, i: 0, left: 150, ents: [], total: 150 };
    bump(); spawnRecipient();
    toast('📦 接到包裹！先送去：' + SCN[stops[0]], '📮');
  }
  function spawnRecipient() {
    const sceneId = shift.stops[shift.i], pos = placeAt(sceneId, 36) || { x: 100, y: 100 };
    const id = 'jobs_recip_' + shift.i;
    const look = { body: rnd(['#f4a261', '#90be6d', '#a8dadc', '#e5989b']), belly: '#fff8e7', tuft: rnd(['#e63946', '#7b2cbf', '#2a9d8f']), cheek: '#ffafcc', hat: null, outfit: null, accessory: null };
    const ent = { id, scene: sceneId, x: pos.x, y: pos.y, w: 20, h: 12, solid: false, radius: 48, prompt: '签收包裹',
      draw(ctx, t) {
        game.art?.drawChirp?.(ctx, ent.x, ent.y, look, { dir: 'down', frame: Math.floor(t * 3) % 2, scale: 1 });
        emojiAt(ctx, '📦', ent.x, ent.y - 54 + Math.sin(t * 4) * 3, 18);
      },
      interact() {
        if (!shift || shift.type !== 'delivery') return;
        game.removeEntity?.(id); shift.ents = shift.ents.filter((e) => e !== id);
        game.audio?.sfx?.('pop');
        S.stats.delivered++; game.emit('jobs:delivered', {});
        shift.i++;
        if (shift.i >= shift.stops.length) {
          const pay = shiftPay(50 + Math.floor(shift.left / 5), 12);
          endShift(`送件完成！获得 ${pay}🌰`, '📮'); game.audio?.sfx?.('coin');
        } else { toast('签收！下一站：' + SCN[shift.stops[shift.i]], '📦'); spawnRecipient(); }
      } };
    game.addEntity?.(ent); shift.ents.push(id);
  }

  function startTidy() {
    const sid = game.scenes?.town ? 'town' : game.scene?.id; if (!sid) return;
    const icons = ['🥤', '🍂', '🍌', '📰', '🧃', '🥫'];
    shift = { type: 'tidy', left: 150, total: 150, ents: [], todo: 6, sid };
    for (let i = 0; i < 6; i++) {
      const pos = placeAt(sid, (i - 3) * 30), id = 'jobs_litter_' + i, ic = icons[i];
      const ent = { id, scene: sid, x: pos.x, y: pos.y, w: 12, h: 8, solid: false, radius: 36, prompt: '捡起',
        draw(ctx, t) { game.art?.drawShadow?.(ctx, ent.x, ent.y, 8); emojiAt(ctx, ic, ent.x, ent.y - 4, 20); },
        interact() {
          if (!shift || shift.type !== 'tidy') return;
          game.removeEntity?.(id); shift.ents = shift.ents.filter((e) => e !== id); shift.todo--;
          game.audio?.sfx?.('pop');
          if (shift.todo <= 0) {
            const pay = shiftPay(40 + Math.floor(shift.left / 6), 10); S.stats.tidied++; game.emit('jobs:tidied', {});
            endShift(`小镇焕然一新！获得 ${pay}🌰`, '🧹'); game.audio?.sfx?.('coin');
          }
        } };
      game.addEntity?.(ent); shift.ents.push(id);
    }
    bump();
    toast('🧹 小镇里有 6 处垃圾，限时清理！', '🧹'); if (game.player && game.scene?.id !== sid) game.gotoScene?.(sid);
  }

  function startSort() {
    bump();
    const BINS = [['🧺 果蔬', ['🍎', '🥕', '🌽', '🍄', '🍓', '🍐']], ['🐟 水产', ['🐟', '🦐', '🦀', '🐠', '🐡', '🦑']], ['🔧 杂货', ['🔧', '🪨', '🧱', '🪵', '🧵', '🔩']]];
    const items = Array.from({ length: 12 }, () => { const b = Math.floor(Math.random() * 3); return { b, e: rnd(BINS[b][1]) }; });
    let idx = 0, ok = 0, bad = 0, left = 40, timer = null, done = false;
    let el = {};
    const finish = () => {
      if (done) return; done = true; clearInterval(timer); window.removeEventListener('keydown', key, true);
      const pay = shiftPay(Math.max(0, ok * 6 - bad * 3) + (bad === 0 && ok === 12 ? 20 : 0), 4 + ok);
      if (ok >= 6) { S.stats.sorted++; game.emit('jobs:sorted', {}); }
      el.body && (el.body.innerHTML = `<div style="text-align:center;padding:20px"><div style="font-size:44px">📦</div><h3>分拣结束</h3><p>正确 ${ok} · 错误 ${bad}</p><p>报酬 <b>${pay}</b> 🌰</p><button class="cv-btn primary" data-x>好的</button></div>`);
      el.body?.querySelector('[data-x]')?.addEventListener('click', () => game.ui?.closePanel?.('jobs_sort'));
      game.audio?.sfx?.(ok >= 6 ? 'success' : 'fail');
    };
    const pick = (b) => {
      if (done || idx >= items.length) return;
      if (items[idx].b === b) { ok++; game.audio?.sfx?.('pop'); } else { bad++; game.audio?.sfx?.('fail'); }
      idx++; if (idx >= items.length) finish(); else draw();
    };
    const key = (e) => { if (['1', '2', '3'].includes(e.key)) { pick(+e.key - 1); e.stopPropagation(); } };
    const draw = () => {
      if (!el.cur) return;
      el.cur.textContent = items[idx].e; el.info.textContent = `⏱ ${left}s · 第 ${idx + 1}/12 件 · ✔ ${ok} ✖ ${bad}`;
    };
    game.ui?.openPanel?.({ id: 'jobs_sort', title: '📦 分拣工', width: 380,
      render(body) {
        el.body = body;
        body.innerHTML = `<div style="text-align:center"><p class="cv-muted">把物品放进正确的筐（也可按键盘 1 / 2 / 3）</p><div data-info class="cv-muted"></div><div data-cur style="font-size:72px;margin:10px"></div><div class="cv-row" style="justify-content:center;gap:8px">${BINS.map((b, i) => `<button class="cv-btn" data-b="${i}">${i + 1}. ${b[0]}</button>`).join('')}</div></div>`;
        el.cur = body.querySelector('[data-cur]'); el.info = body.querySelector('[data-info]');
        body.querySelectorAll('[data-b]').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.b)));
        window.addEventListener('keydown', key, true);
        timer = setInterval(() => { left--; if (left <= 0) finish(); else draw(); }, 1000);
        draw();
      },
      onClose() { if (!done) { done = true; clearInterval(timer); window.removeEventListener('keydown', key, true); toast('分拣工中途放弃了'); } } });
  }

  // ---------- clerk ----------
  async function clerkMenu() {
    const ui = game.ui; if (!ui?.dialog) return;
    const say = (text, choices) => ui.dialog({ speaker: '公会文书 栗栗', portrait: '🪶', text, choices });
    const c = S.career && CAREERS[S.career];
    const head = c ? `你好，${c.name}·${ROMAN[curRank(S.career) - 1]}！今天想做点什么？` : '欢迎来到啾啾谷职业公会！想找份正经营生，还是打点零工？';
    const v = await say(head, [
      { label: c ? '🔁 更换职业' : '📝 加入职业', value: 'join' },
      ...(c && curRank(S.career) < 5 ? [{ label: '🎓 晋级考核', value: 'exam' }] : []),
      { label: `🛠️ 打工（今日剩 ${Math.max(0, shiftsLeft())} 次）`, value: 'work' },
      { label: '🎖️ 技能与职业', value: 'panel' }, { label: '再见', value: 'bye' }]);
    if (v === 'join') {
      const id = await say('选择一个职业（已有的徽章会保留）：', [...CIDS.map((k) => ({ label: `${CAREERS[k].icon} ${CAREERS[k].name}${S.ranks[k] ? '·' + ROMAN[S.ranks[k] - 1] : ''}`, value: k })), { label: '算了', value: null }]);
      if (!id) return;
      if (id === S.career) return void say('你已经是' + CAREERS[id].name + '了。');
      S.career = id; if (!S.ranks[id]) S.ranks[id] = 1; S.lastPaid = game.state.time.day; S.exam = S.exam?.career === id ? S.exam : null;
      if (!game.inv?.has?.('jobs_uniform_' + id)) game.inv?.add?.('jobs_uniform_' + id, 1);
      toast(`成为${CAREERS[id].name}！工帽已放进背包，每 7 天发一次薪水。`, CAREERS[id].icon); game.audio?.sfx?.('success');
    } else if (v === 'exam') {
      const cur = S.career, r = curRank(cur) + 1, need_lv = reqLv(r), fee = 100 * r;
      if (S.exam?.career === cur) return void say(`考核进行中，去完成目标吧（打开 🎖️ 面板查看进度）。`);
      if (sk(CAREERS[cur].skill).lv < need_lv) return void say(`报考【${ROMAN[r - 1]}】需要${SKILLS[CAREERS[cur].skill].name} ${need_lv} 级，你现在是 ${sk(CAREERS[cur].skill).lv} 级。`);
      const goals = CAREERS[cur].exam(r);
      const yes = await say(`【${ROMAN[r - 1]}】考核：\n${goals.map((g) => '· ' + g.label).join('\n')}\n报名费 ${fee}🌰，报名吗？`, [{ label: '报名', value: 1 }, { label: '再想想', value: 0 }]);
      if (yes && game.coins?.spend?.(fee)) { S.exam = { career: cur, rank: r, prog: goals.map(() => 0) }; toast('已报名，目标见 🎖️ 面板', '🎓'); }
      else if (yes) say('松果不够啦。');
    } else if (v === 'work') {
      if (shift) return void say('你已经在工作中了！');
      if (shiftsLeft() <= 0) return void say('今天的工已经打满啦，明天再来吧。');
      const w = await say('要接哪一单？', [{ label: '📮 送包裹（限时 150 秒）', value: 'd' }, { label: '📦 分拣（40 秒小游戏）', value: 's' }, { label: '🧹 清扫小镇（限时 150 秒）', value: 't' }, { label: '不了', value: null }]);
      if (w === 'd') startDelivery(); else if (w === 's') startSort(); else if (w === 't') startTidy();
    } else if (v === 'panel') openPanel();
  }

  // ---------- panel ----------
  let panel = null, tab = 'skills';
  function build(body) {
    body.innerHTML = '';
    const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
    const tabs = el('div', 'cv-tabs');
    for (const [k, l] of [['skills', '📊 技能'], ['career', '💼 职业'], ['badges', '🏅 徽章']]) {
      const b = el('button', 'cv-tab' + (tab === k ? ' active' : ''), l); b.onclick = () => { tab = k; build(body); }; tabs.append(b);
    }
    body.append(tabs);
    const bar = (p, color) => `<div class="cv-bar jobs-bar"><i style="width:${Math.round(p * 100)}%;${color ? 'background:' + color : ''}"></i></div>`;
    if (tab === 'skills') {
      for (const id of SK) {
        const s = sk(id), card = el('div', 'cv-card');
        const pct = s.lv >= MAX_LV ? 1 : s.xp / need(s.lv);
        card.innerHTML = `<div class="cv-row" style="justify-content:space-between"><b>${SKILLS[id].icon} ${SKILLS[id].name}</b><span>Lv.${s.lv}${s.lv >= MAX_LV ? ' (满级)' : ` · ${s.xp}/${need(s.lv)}`}</span></div>${bar(pct)}`
          + PERKS.map((p) => `<div class="cv-muted" style="${s.lv >= p.lv ? '' : 'opacity:.45'}">${s.lv >= p.lv ? '✅' : '🔒'} Lv.${p.lv} ${perkText(id, p)}</div>`).join('');
        body.append(card);
      }
    } else if (tab === 'career') {
      const c = S.career && CAREERS[S.career];
      const top = el('div', 'cv-card', c ? `<b>${c.icon} ${c.name} · ${ROMAN[curRank(S.career) - 1]} ${RICON[curRank(S.career) - 1]}</b><div class="cv-muted">周薪 ${SALARY[curRank(S.career) - 1]}🌰 · 下次发薪：第 ${S.lastPaid + 7} 天</div>` : '<b>尚未就业</b><div class="cv-muted">到小镇礼堂的公会文书处加入职业。</div>');
      body.append(top);
      if (S.exam) {
        const ex = S.exam, goals = CAREERS[ex.career].exam(ex.rank), card = el('div', 'cv-card', `<b>🎓 晋级考核：${ROMAN[ex.rank - 1]}</b>`);
        goals.forEach((g, i) => card.append(el('div', '', `<div class="cv-row" style="justify-content:space-between"><span>${g.label}</span><span>${ex.prog[i]}/${g.count}</span></div>${bar(ex.prog[i] / g.count, CAREERS[ex.career].color)}`)));
        body.append(card);
      }
      body.append(el('div', 'cv-card', `<b>打工</b><div class="cv-muted">今日剩余 ${Math.max(0, shiftsLeft())}/${DAILY_SHIFTS} 次 · 累计送件 ${S.stats.delivered} · 分拣 ${S.stats.sorted} · 清扫 ${S.stats.tidied}</div>`));
    } else {
      for (const id of CIDS) {
        const c = CAREERS[id], r = S.ranks[id] || 0, card = el('div', 'cv-card');
        card.innerHTML = `<b>${c.icon} ${c.name}</b> <span class="cv-muted">${c.desc}</span><div class="cv-row" style="gap:8px;margin-top:6px">${ROMAN.map((n, i) => `<span style="text-align:center;opacity:${i < r ? 1 : .3};font-size:12px"><div style="font-size:24px">${RICON[i]}</div>${n}</span>`).join('')}</div>`;
        body.append(card);
      }
    }
  }
  function openPanel() {
    panel = game.ui?.openPanel?.({ id: 'jobs', title: '🎖️ 技能与职业', width: 460, render: (b) => { panel = { body: b }; build(b); }, onClose: () => { panel = null; } });
    if (panel && !panel.body) panel = null;
  }
  panelDirty = () => { if (panel?.body?.isConnected) build(panel.body); };

  // ---------- systems ----------
  let clerk = null;
  game.registerSystem({
    id: 'jobs',
    init() {
      game.ui?.addStyle?.('.jobs-bar{height:8px;margin:4px 0 6px}');
      game.ui?.addHudButton?.({ id: 'jobs', icon: '🎖️', label: '职业', onClick: openPanel });
      for (const id of CIDS) {
        const c = CAREERS[id];
        game.art?.registerWearable?.('jobs_uniform_' + id, (ctx, a) => {
          const r = a.headR, s = a.scale || 1;
          ctx.save(); ctx.translate(a.x, a.y + r * 0.55); ctx.scale(s, s);
          ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(0, 0, r * 0.95, Math.PI, 0); ctx.fill();
          ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-r * 1.05, -1, r * 2.1, 3);
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.22, 0, 7); ctx.fill();
          ctx.restore();
        });
      }
      const sceneId = game.scenes?.hall ? 'hall' : 'town', sc = game.scenes?.[sceneId];
      if (sc) {
        const keys = Object.keys(sc.spots || {}), sp = sc.spots?.clerk || sc.spots?.[keys[keys.length - 1]] || sc.spawn;
        const look = { body: '#b9d6f2', belly: '#fffdf5', tuft: '#d62839', cheek: '#ffafcc', hat: 'jobs_uniform_cook', outfit: null, accessory: null };
        clerk = { id: 'jobs_clerk', scene: sceneId, x: sp.x, y: sp.y, w: 20, h: 12, solid: true, radius: 56, prompt: '职业公会',
          draw(ctx, t) {
            game.art?.drawProp?.(ctx, 'counter', clerk.x, clerk.y + 22);
            game.art?.drawChirp?.(ctx, clerk.x, clerk.y, look, { dir: 'down', frame: Math.floor(t * 2) % 2, scale: 1 });
            emojiAt(ctx, '📋', clerk.x + 22, clerk.y - 8, 18);
            ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5a3b1f'; ctx.fillText('职业公会', clerk.x, clerk.y - 52);
          },
          interact() { clerkMenu(); } };
        game.addEntity?.(clerk);
      }
      payroll(game.state.time.day);
    },
    update(dt) {
      if (!shift || !shift.left) return;
      shift.left -= dt;
      if (shift.left <= 0) endShift(shift.type === 'delivery' ? '包裹超时了…' : '清扫超时了…', '⏰');
    },
    drawOverlay(ctx, w) {
      if (!shift) return;
      const txt = shift.type === 'delivery' ? `📦 送件 ${shift.i + 1}/${shift.stops.length} → ${SCN[shift.stops[shift.i]]}` : `🧹 清扫 剩 ${shift.todo} 处`;
      const line = `${txt}  ⏱ ${Math.max(0, Math.ceil(shift.left))}s`;
      ctx.save(); ctx.font = 'bold 15px sans-serif'; const tw = ctx.measureText(line).width + 28;
      ctx.fillStyle = 'rgba(40,30,20,.72)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(w / 2 - tw / 2, 62, tw, 30, 12) : ctx.rect(w / 2 - tw / 2, 62, tw, 30); ctx.fill();
      ctx.fillStyle = shift.left < 20 ? '#ff9a8a' : '#fff6d8'; ctx.textAlign = 'center'; ctx.fillText(line, w / 2, 82);
      ctx.fillStyle = '#ffd36b'; ctx.fillRect(w / 2 - tw / 2 + 8, 90, (tw - 16) * Math.max(0, shift.left / shift.total), 3);
      ctx.restore();
    },
  });
}
