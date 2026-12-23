// 啾啾谷 · events: 四季连续活动 + 居民生日 + 每周友谊赛
export default function install(game) {
  const TS = 32;
  const SEASONS = ['春', '夏', '秋', '冬'];
  const CATS = [['harvest', '🥕 丰收榜', '收获作物'], ['fishing', '🎣 垂钓榜', '钓到鱼'], ['cooking', '🍳 厨艺榜', '做出料理'], ['collecting', '🧺 采集榜', '采集/捕虫/挖矿']];
  const DEMO = (() => { try { return /[?&]demo\b/.test(location.search); } catch (_) { return false; } })();

  // ------------------------------------------------------------------ helpers
  const hash = (...a) => { let h = 2166136261; for (const v of a) { const s = String(v); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 124; h = Math.imul(h, 16777619); } return (h >>> 0); };
  const rnd01 = (...a) => (hash(...a) % 10000) / 10000;
  const today = () => game.state.time.day;
  const ydayOf = (d) => ((d - 1) % 28) + 1;
  const seasonOf = (d) => Math.floor((ydayOf(d) - 1) / 7);
  const sdayOf = (d) => ((d - 1) % 7) + 1;
  const yearOf = (d) => Math.floor((d - 1) / 28);
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const sfx = (n) => game.audio?.sfx?.(n);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ event definitions
  const EVENTS = [
    {
      id: 'bloom', season: 0, icon: '🌸', name: '花信集市', token: 'ev_tok_bloom', tokName: '花信券', tokIcon: '🎟️',
      pal: ['#ff9ab8', '#ffd166', '#fff3f6', '#8fd694'], mg: '蝴蝶篮', mgDesc: '左右移动花篮接住花瓣，别碰到石子！（←→/AD 或拖动）',
      desc: '三天里山谷口摆满花摊，大家互送花信，据说最香的花会替人传话。',
      finale: ['花信广场摆上了长长的花桌，大家把这几天攒下的花瓣撒向天空。', '蓬蓬：今年的花信比往年都香！谢谢每一位帮忙的邻居。'],
      lines: ['这几天闻着花香，连做梦都是粉色的。', '我把花信寄给了远方的朋友，希望它们慢点谢。', '集市的花篮是{p}送的吗？太好看了，我也想要一个。', '春天真好，大家的笑声也像花苞一样一朵一朵开了。'],
      keep: [['hat', '🌷', '花信小帽', 8], ['accessory', '🦋', '蝶影发夹', 10], ['accessory', '🎀', '粉瓣领结', 12], ['outfit', '🌸', '落英外披', 20], ['hat', '🌼', '雏菊花环', 14], ['accessory', '💐', '花信捧花', 16], ['hat', '🍃', '新芽头饰', 9], ['outfit', '🌺', '繁花长裙', 30]],
    },
    {
      id: 'firefly', season: 1, icon: '🏮', name: '萤灯夜航', token: 'ev_tok_firefly', tokName: '萤光贝', tokIcon: '🐚',
      pal: ['#ffd166', '#6fc3d8', '#ff8a5c', '#fff3c4'], mg: '萤灯船歌', mgDesc: '四条水道，音符落到光圈时按 D F J K（或 1-4、点击水道）',
      desc: '夏夜里小河上漂满纸灯船，三晚连着夜航，终夜点亮整条河。',
      finale: ['河面亮起一千盏纸灯，灯船缓缓汇成一条金色的路。', '蓬蓬：夜航到此圆满！灯会替我们记住这个夏天。'],
      lines: ['我的灯船漂得最远，它大概想去看海。', '夜风里的鼓点好听，脚都不听使唤了。', '{p}，你的歌声让萤火虫都停下来听了。', '今晚不想睡觉，想一直看河上的光。'],
      keep: [['hat', '🏮', '纸灯小帽', 8], ['accessory', '🐚', '萤贝挂饰', 10], ['accessory', '✨', '星屑披肩', 14], ['outfit', '🌊', '夜航水袖', 20], ['hat', '🪷', '莲灯头冠', 15], ['accessory', '🎐', '风铃坠子', 12], ['hat', '🌙', '弯月发饰', 11], ['outfit', '🎆', '烟火罩衫', 30]],
    },
    {
      id: 'harvest', season: 2, icon: '🎃', name: '丰收叠叠会', token: 'ev_tok_harvest', tokName: '谷穗章', tokIcon: '🌾',
      pal: ['#e8803a', '#f2c14e', '#8a5a2a', '#c14a3a'], mg: '南瓜叠叠高', mgDesc: '摆动的南瓜落下时点击/空格，尽量对齐，越叠越高！',
      desc: '秋收的三天，谷仓前比赛谁能把南瓜叠得最高，赢的人请全场喝热汤。',
      finale: ['谷仓前的南瓜塔亮起了暖黄的灯，长桌上摆满热汤和烤栗子。', '蓬蓬：丰收是大家的功劳，来，每人一碗！'],
      lines: ['我的南瓜塔倒了三回，第四回终于站稳了！', '热汤配烤栗子，秋天的味道就是这个。', '{p}叠得真稳，是不是偷偷练过？', '丰收会结束后，谷仓会安静好几天呢。'],
      keep: [['hat', '🎃', '南瓜小帽', 8], ['accessory', '🌾', '谷穗胸针', 10], ['accessory', '🍂', '落叶围巾', 12], ['outfit', '🧥', '丰收粗布衣', 20], ['hat', '🍄', '蘑菇斗笠', 14], ['accessory', '🌰', '栗子项链', 16], ['hat', '🌻', '向日葵草帽', 11], ['outfit', '🍁', '枫叶斗篷', 30]],
    },
    {
      id: 'snowlamp', season: 3, icon: '⛄', name: '雪屋灯夜', token: 'ev_tok_snow', tokName: '雪晶片', tokIcon: '❄️',
      pal: ['#9fd0ff', '#fff3c4', '#e86a5a', '#ffffff'], mg: '雪灯回响', mgDesc: '记住雪灯亮起的顺序再点出来（点击或 1-4 / A S D F）',
      desc: '冬天最冷的三个夜晚，大家堆起小雪屋，点上会唱歌的雪灯。',
      finale: ['雪屋里的灯一盏接一盏亮起，轻轻奏出一首只属于山谷的曲子。', '蓬蓬：外面再冷，这里也是暖的。谢谢你们。'],
      lines: ['雪屋里有炉子，我打算在里头赖到天亮。', '雪灯的曲子我记住了，哼给你听……嗯，忘了。', '{p}堆的雪团真圆，是用尺子量过吧？', '冬天一点也不冷清，因为有大家。'],
      keep: [['hat', '⛄', '雪团小帽', 8], ['accessory', '❄️', '雪晶胸花', 10], ['accessory', '🧣', '暖光围巾', 12], ['outfit', '🧤', '雪屋棉袄', 22], ['hat', '🎄', '松针冠', 14], ['accessory', '🔔', '雪灯铃铛', 15], ['hat', '🧊', '冰棱发饰', 11], ['outfit', '🕯️', '烛光披风', 32]],
    },
  ];
  const TASKS = [
    [[['play', 1, '玩 1 次「蝴蝶篮」'], ['npc:talk', 3, '和 3 位居民聊天'], ['crop:harvest', 3, '收获 3 个作物']],
     [['play', 2, '玩 2 次「蝴蝶篮」'], ['forage:pick', 4, '采集 4 份野味'], ['npc:gift', 1, '送居民 1 份礼物']],
     [['play', 2, '玩 2 次「蝴蝶篮」'], ['cook:done', 2, '做出 2 道料理'], ['crop:harvest', 5, '收获 5 个作物']]],
    [[['play', 1, '玩 1 次「萤灯船歌」'], ['fish:catch', 2, '钓 2 条鱼'], ['npc:talk', 3, '和 3 位居民聊天']],
     [['play', 2, '玩 2 次「萤灯船歌」'], ['bug:catch', 3, '捉 3 只虫子'], ['cook:done', 1, '做出 1 道料理']],
     [['play', 2, '玩 2 次「萤灯船歌」'], ['fish:catch', 4, '钓 4 条鱼'], ['npc:gift', 1, '送居民 1 份礼物']]],
    [[['play', 1, '玩 1 次「南瓜叠叠高」'], ['crop:harvest', 4, '收获 4 个作物'], ['shop:sell', 3, '出售 3 件物品']],
     [['play', 2, '玩 2 次「南瓜叠叠高」'], ['animal:collect', 3, '收集 3 次动物产出'], ['cook:done', 2, '做出 2 道料理']],
     [['play', 2, '玩 2 次「南瓜叠叠高」'], ['crop:harvest', 6, '收获 6 个作物'], ['npc:talk', 3, '和 3 位居民聊天']]],
    [[['play', 1, '玩 1 次「雪灯回响」'], ['ore:mine', 3, '挖 3 次矿'], ['cook:done', 1, '做出 1 道料理']],
     [['play', 2, '玩 2 次「雪灯回响」'], ['forage:pick', 3, '采集 3 份野味'], ['npc:talk', 2, '和 2 位居民聊天']],
     [['play', 2, '玩 2 次「雪灯回响」'], ['fish:catch', 2, '钓 2 条鱼'], ['npc:gift', 2, '送居民 2 份礼物']]],
  ];
  const TRACKED = [...new Set(TASKS.flat(2).map((t) => t[0]).filter((e) => e !== 'play'))];

  // items: tokens + keepsakes
  const keepId = (ei, k) => `evk_${EVENTS[ei].id}_${k}`;
  EVENTS.forEach((ev, ei) => {
    game.items?.define?.({ id: ev.token, name: ev.tokName, icon: ev.tokIcon, cat: 'misc', desc: `「${ev.name}」的活动代币，在活动摊位兑换纪念品。`, buy: null, sell: 1, shop: null });
    ev.keep.forEach(([slot, icon, name, cost], k) => {
      game.items?.define?.({ id: keepId(ei, k), name, icon, cat: 'cloth', slot, desc: `「${ev.name}」纪念品 · 永久保留。在活动面板的「纪念品」里穿戴。`, buy: null, sell: null, shop: null });
    });
  });

  // ------------------------------------------------------------------ state
  const st = game.mod('events', {
    demo: null,            // {ei, start}
    prog: {},              // key -> {dayIdx: [n,n,n]}
    done: {},              // key -> {dayIdx: bool(all three)}
    earned: {},            // key -> tokens earned
    plays: {},             // key -> {dayIdx: n}
    best: {},              // eventId -> best score
    finale: {},            // key -> true
    redeemed: {},          // keepId -> true
    bd: { year: {}, thanks: [], letters: [], seenToday: 0 },
    lb: { week: -1, joined: 0, score: 0, cat: 0, rewarded: -1, last: null },
  });
  if (!st.bd) st.bd = { year: {}, thanks: [], letters: [], seenToday: 0 };
  if (!st.lb) st.lb = { week: -1, joined: 0, score: 0, cat: 0, rewarded: -1, last: null };

  // ------------------------------------------------------------------ calendar
  function startDayOf(ei, nth = 0) { // absolute start day of event ei, nth occurrence from now
    const d = today();
    let y = yearOf(d);
    let s = y * 28 + EVENTS[ei].season * 7 + 3;
    while (s + 2 < d) s += 28;
    return s + nth * 28;
  }
  function current() {
    const d = today();
    if (st.demo && d >= st.demo.start && d <= st.demo.start + 2) return { ei: st.demo.ei, di: d - st.demo.start, key: `demo${st.demo.start}_${st.demo.ei}`, demo: true };
    if (st.demo && d > st.demo.start + 2) { st.demo = null; }
    const s = seasonOf(d), sd = sdayOf(d);
    if (sd >= 3 && sd <= 5) return { ei: s, di: sd - 3, key: `y${yearOf(d)}s${s}`, demo: false };
    return null;
  }
  function upcoming() {
    const d = today(), cur = current();
    const out = EVENTS.map((ev, ei) => ({ ei, start: startDayOf(ei) }));
    out.sort((a, b) => a.start - b.start);
    return out.map((o) => ({ ...o, active: !!cur && cur.ei === o.ei && !cur.demo, in: o.start - d }));
  }

  // ------------------------------------------------------------------ town decorations
  let decoKey = null;
  const decoIds = [];
  function nearEntity(x, y, r) { for (const e of game.entitiesIn?.('town') || []) { if (String(e.id).startsWith('ev_')) continue; if (Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) return true; } return false; }
  function freeSpot(x, y, hw = 14) {
    const sc = game.scenes?.town; if (!sc) return false;
    for (const [dx, dy] of [[0, 0], [hw, 0], [-hw, 0], [0, 10], [0, -10], [hw, 8], [-hw, 8]]) if (sc.isSolid(x + dx, y + dy)) return false;
    for (const p of sc.portals || []) if (x > p.x - 44 && x < p.x + p.w + 44 && y > p.y - 40 && y < p.y + p.h + 50) return false;
    for (const o of [...Object.values(sc.arrivals || {}), ...Object.values(sc.spots || {}), sc.spawn]) if (o && Math.abs(o.x - x) < 52 && Math.abs(o.y - y) < 44) return false;
    return !nearEntity(x, y, 44);
  }
  function removeDecor() { for (const id of decoIds) game.removeEntity?.(id); decoIds.length = 0; decoKey = null; }
  function placeDecor() {
    const cur = current();
    const want = cur ? cur.key : null;
    if (want === decoKey) return;
    removeDecor();
    if (!cur) return;
    const sc = game.scenes?.town; if (!sc) return;
    decoKey = want;
    const ei = cur.ei, W = sc.w * TS, H = sc.h * TS;
    const cx = 28 * TS, cy = 22 * TS;
    const cand = [];
    for (let ty = 8; ty < sc.h - 6; ty++) for (let tx = 6; tx < sc.w - 6; tx++) {
      const x = tx * TS + 16, y = ty * TS + 26;
      if (x > W || y > H) continue;
      const d = Math.hypot(x - cx, (y - cy) * 1.2);
      if (d > 640) continue;
      cand.push({ x, y, k: d + rnd01(ei, tx, ty) * 120 });
    }
    cand.sort((a, b) => a.k - b.k);
    const plan = [['stall', 3, 120], ['bunting', 5, 110], ['lantern', 8, 74], ['prop', 7, 64]];
    const chosen = [];
    const farFrom = (x, y, r) => chosen.every((c) => Math.hypot(c.x - x, c.y - y) > r);
    let stage = null;
    // stall + stage first (redemption stall = first stall)
    for (const [kind, n, gap] of plan) {
      let cnt = 0;
      for (const c of cand) {
        if (cnt >= n) break;
        const hw = kind === 'bunting' ? 40 : kind === 'stall' ? 30 : 14;
        if (!freeSpot(c.x, c.y, hw) || !farFrom(c.x, c.y, gap)) continue;
        chosen.push({ kind, x: c.x, y: c.y }); cnt++;
      }
    }
    chosen.forEach((c, i) => {
      const id = `ev_deco_${i}`;
      const seed = hash(ei, i);
      const isMain = c.kind === 'stall' && !chosen.slice(0, i).some((q) => q.kind === 'stall');
      const isStage = c.kind === 'stall' && !isMain && !stage && (stage = true);
      const e = { id, scene: 'town', x: c.x, y: c.y, w: 1, h: 1, solid: false, radius: isMain || isStage ? 60 : 0, deco: true,
        draw: (ctx, t) => drawDeco(ctx, c.kind, c.x, c.y, t || game.time || 0, ei, seed, isMain ? 'shop' : isStage ? 'stage' : null) };
      if (isMain) { e.prompt = `${EVENTS[ei].name} · 兑换摊位`; e.interact = () => openStall(); }
      else if (isStage) { e.prompt = '活动终幕舞台'; e.interact = () => playFinale(); }
      else { delete e.radius; }
      game.addEntity?.(e); decoIds.push(id);
    });
  }

  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16); const f = (v) => clamp(Math.round(v * k), 0, 255);
    return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
  }
  function drawDeco(c, kind, x, y, t, ei, seed, role) {
    const P = EVENTS[ei].pal;
    c.save();
    if (kind === 'bunting') {
      for (const sx of [-40, 40]) { c.fillStyle = '#7a5a3a'; c.fillRect(x + sx - 2, y - 56, 4, 58); c.fillStyle = shade('#7a5a3a', 1.2); c.fillRect(x + sx - 2, y - 56, 1.5, 58); c.fillStyle = P[1]; c.beginPath(); c.arc(x + sx, y - 57, 4, 0, 7); c.fill(); }
      const sway = Math.sin(t * 1.6 + seed) * 1.5;
      const pt = (u) => [x - 40 + 80 * u, y - 54 + Math.sin(u * Math.PI) * 14 + sway * Math.sin(u * Math.PI)];
      c.strokeStyle = '#5a4030'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 16; i++) { const [px, py] = pt(i / 16); i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
      for (let i = 1; i < 10; i++) { const [px, py] = pt(i / 10); c.fillStyle = P[i % P.length]; c.beginPath(); c.moveTo(px - 5, py); c.lineTo(px + 5, py); c.lineTo(px, py + 12 + Math.sin(t * 3 + i) * 1.2); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1; c.stroke(); }
      ei === 3 && sparkle(c, x, y - 40, t, seed);
    } else if (kind === 'stall') {
      c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(x, y + 2, 34, 8, 0, 0, 7); c.fill();
      c.fillStyle = '#8a6240'; c.fillRect(x - 28, y - 30, 56, 30); c.fillStyle = '#a77a50'; c.fillRect(x - 28, y - 30, 56, 6);
      c.fillStyle = '#6d4c30'; c.fillRect(x - 30, y - 62, 4, 62); c.fillRect(x + 26, y - 62, 4, 62);
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : P[0]; c.beginPath(); c.moveTo(x - 34 + i * 8.5, y - 62); c.lineTo(x - 34 + (i + 1) * 8.5, y - 62); c.lineTo(x - 34 + (i + 1) * 8.5, y - 48 + (i % 2) * 2); c.quadraticCurveTo(x - 34 + (i + .5) * 8.5, y - 41, x - 34 + i * 8.5, y - 48 + (i % 2) * 2); c.fill(); }
      c.fillStyle = P[1]; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x - 18 + i * 12, y - 34, 4.5, 0, 7); c.fill(); }
      c.font = '15px sans-serif'; c.textAlign = 'center'; c.fillText(role === 'stage' ? '🎤' : role === 'shop' ? EVENTS[ei].tokIcon : EVENTS[ei].icon, x, y - 70 + Math.sin(t * 2) * 1.5);
      if (role) { c.fillStyle = 'rgba(40,30,20,.78)'; const label = role === 'shop' ? '兑换' : '终幕'; c.fillRect(x - 17, y - 17, 34, 12); c.fillStyle = '#fff6d8'; c.font = 'bold 10px sans-serif'; c.fillText(label, x, y - 8); }
      if (role === 'shop' || role === 'stage') { const bob = Math.sin(t * 3) * 2; c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(x - 6, y - 86 + bob); c.lineTo(x + 6, y - 86 + bob); c.lineTo(x, y - 78 + bob); c.fill(); }
    } else if (kind === 'lantern') {
      c.fillStyle = '#5a4030'; c.fillRect(x - 1.5, y - 52, 3, 54);
      c.fillRect(x - 1.5, y - 52, 14, 3);
      const sw = Math.sin(t * 1.8 + seed) * 2.2;
      const lx = x + 12 + sw, ly = y - 44;
      c.strokeStyle = '#5a4030'; c.lineWidth = 1; c.beginPath(); c.moveTo(x + 12, y - 50); c.lineTo(lx, ly - 4); c.stroke();
      const col = P[(seed % 3)];
      const night = ['evening', 'night'].includes(game.clock?.phase?.());
      if (night) { const g = c.createRadialGradient(lx, ly + 6, 2, lx, ly + 6, 46); g.addColorStop(0, 'rgba(255,220,130,.55)'); g.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = g; c.fillRect(lx - 48, ly - 42, 96, 96); }
      c.fillStyle = col; c.beginPath(); c.ellipse(lx, ly + 6, 8, 10, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.stroke();
      c.fillStyle = night ? '#fff6c0' : 'rgba(255,255,255,.45)'; c.beginPath(); c.ellipse(lx, ly + 6, 4, 6, 0, 0, 7); c.fill();
      c.fillStyle = '#5a4030'; c.fillRect(lx - 4, ly - 4, 8, 3); c.fillRect(lx - 4, ly + 15, 8, 2);
    } else { // prop (theme specific)
      c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath(); c.ellipse(x, y + 1, 15, 5, 0, 0, 7); c.fill();
      if (ei === 0) { // flower tub
        c.fillStyle = '#b07a4a'; c.fillRect(x - 13, y - 14, 26, 14); c.fillStyle = '#8a5a30'; c.fillRect(x - 13, y - 14, 26, 3);
        for (let i = 0; i < 5; i++) { const fx = x - 10 + i * 5, fy = y - 22 - ((seed >> i) & 3) * 3 + Math.sin(t * 2 + i) * 0.8; c.strokeStyle = '#4f8a3a'; c.beginPath(); c.moveTo(fx, y - 13); c.lineTo(fx, fy); c.stroke(); c.fillStyle = P[(i + seed) % 3]; c.beginPath(); c.arc(fx, fy, 4, 0, 7); c.fill(); c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(fx, fy, 1.5, 0, 7); c.fill(); }
      } else if (ei === 1) { // paper boat lamp stack
        c.fillStyle = P[1]; c.beginPath(); c.moveTo(x - 15, y - 10); c.lineTo(x + 15, y - 10); c.lineTo(x + 9, y); c.lineTo(x - 9, y); c.closePath(); c.fill();
        c.fillStyle = '#fff3c4'; c.beginPath(); c.moveTo(x, y - 30); c.lineTo(x + 9, y - 10); c.lineTo(x - 9, y - 10); c.fill();
        const f = 0.6 + Math.sin(t * 5 + seed) * 0.15; c.fillStyle = `rgba(255,200,90,${f})`; c.beginPath(); c.ellipse(x, y - 17, 3, 5, 0, 0, 7); c.fill();
      } else if (ei === 2) { // pumpkin pile / hay
        for (const [dx, dy, r] of [[-9, -6, 9], [9, -5, 8], [0, -17, 8]]) { c.fillStyle = P[(dx + 20) % 2 ? 0 : 3]; c.beginPath(); c.ellipse(x + dx, y + dy, r + 2, r, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.moveTo(x + dx, y + dy - r); c.quadraticCurveTo(x + dx - 3, y + dy, x + dx, y + dy + r); c.stroke(); c.fillStyle = '#5a7a30'; c.fillRect(x + dx - 1, y + dy - r - 3, 3, 4); }
      } else { // snowman
        c.fillStyle = '#fff'; c.strokeStyle = 'rgba(80,110,150,.35)'; for (const [dy, r] of [[-8, 10], [-22, 7.5]]) { c.beginPath(); c.arc(x, y + dy, r, 0, 7); c.fill(); c.stroke(); }
        c.fillStyle = '#2a2a3a'; c.fillRect(x - 3, y - 25, 1.8, 1.8); c.fillRect(x + 2, y - 25, 1.8, 1.8); c.fillStyle = '#ff8a3c'; c.beginPath(); c.moveTo(x, y - 22); c.lineTo(x + 6, y - 21); c.lineTo(x, y - 20); c.fill();
        c.fillStyle = P[2]; c.fillRect(x - 7, y - 16, 14, 3); c.fillStyle = '#3a3a4a'; c.fillRect(x - 6, y - 33, 12, 5); c.fillRect(x - 4, y - 38, 8, 6);
      }
    }
    c.restore();
  }
  function sparkle(c, x, y, t, seed) { for (let i = 0; i < 4; i++) { const a = (t * 0.6 + i * 1.7 + seed) % 6.28, r = 22 + (i * 7) % 15; c.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * Math.sin(t * 3 + i)})`; c.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, 2, 2); } }

  // fireworks after finale
  const fx = { t: 0, parts: [] };
  function burst(ei) {
    const P = EVENTS[ei].pal, v = game.view, cam = game.camera; if (!v || !cam) return;
    const bx = cam.x + v.w * (0.2 + Math.random() * 0.6), by = cam.y + v.h * (0.1 + Math.random() * 0.3);
    const col = P[Math.floor(Math.random() * P.length)];
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, s = 50 + Math.random() * 60; fx.parts.push({ x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.3 + Math.random() * 0.6, t: 0, col }); }
  }

  // ------------------------------------------------------------------ tasks
  function ensureProg(key) { return (st.prog[key] = st.prog[key] || {}); }
  function bump(evt, n = 1) {
    const cur = current(); if (!cur) return;
    const list = TASKS[cur.ei][cur.di];
    const pr = ensureProg(cur.key); const arr = (pr[cur.di] = pr[cur.di] || [0, 0, 0]);
    let changed = false;
    list.forEach((tk, i) => {
      if (tk[0] !== evt || arr[i] >= tk[1]) return;
      arr[i] = Math.min(tk[1], arr[i] + n); changed = true;
      if (arr[i] >= tk[1]) {
        grantTokens(cur, 4, `任务完成：${tk[2]}`);
        game.coins?.add?.(30);
        toast(`活动任务完成：${tk[2]}（+4 ${EVENTS[cur.ei].tokName}、🌰30）`, EVENTS[cur.ei].icon); sfx('success');
        if (arr.every((v, j) => v >= list[j][1]) && !(st.done[cur.key] = st.done[cur.key] || {})[cur.di]) {
          st.done[cur.key][cur.di] = true; grantTokens(cur, 5, '今日全勤');
          toast(`今日活动任务全部完成，额外获得 5 ${EVENTS[cur.ei].tokName}！`, '🎉');
        }
      }
    });
    if (changed) { refreshUI(); badge(); }
  }
  function grantTokens(cur, n) {
    const ev = EVENTS[cur.ei];
    game.inv?.add?.(ev.token, n);
    st.earned[cur.key] = (st.earned[cur.key] || 0) + n;
  }
  for (const e of TRACKED) game.on?.(e, (d) => bump(e, (e === 'crop:harvest' || e === 'shop:sell') ? Math.max(1, d?.n || 1) : 1));

  // ------------------------------------------------------------------ minigames
  const CW = 480, CH = 320;
  const MG = [
    // 0 花信: 蝴蝶篮接花瓣
    () => {
      const g = { name: 'bloom', score: 0, time: 40, lives: 3, bx: CW / 2, tx: CW / 2, items: [], spawn: 0, keys: {}, combo: 0, fl: [], over: false };
      g.update = (dt) => {
        g.time -= dt; if (g.time <= 0 || g.lives <= 0) { g.over = true; return; }
        const dir = (g.keys.ArrowRight || g.keys.d ? 1 : 0) - (g.keys.ArrowLeft || g.keys.a ? 1 : 0);
        if (dir) g.tx = clamp(g.bx + dir * 60, 40, CW - 40);
        const dx = g.tx - g.bx; g.bx += clamp(dx, -360 * dt, 360 * dt);
        g.spawn -= dt;
        if (g.spawn <= 0) { g.spawn = Math.max(0.28, 0.62 - (40 - g.time) * 0.008); const r = Math.random(); g.items.push({ x: 24 + Math.random() * (CW - 48), y: -12, v: 110 + Math.random() * 70 + (40 - g.time) * 2, k: r < 0.12 ? 'gold' : r < 0.74 ? 'petal' : 'stone', rot: Math.random() * 6 }); }
        for (const it of g.items) { it.y += it.v * dt; it.rot += dt * 2; }
        g.items = g.items.filter((it) => {
          if (it.y > CH - 62 && it.y < CH - 30 && Math.abs(it.x - g.bx) < 40) {
            if (it.k === 'stone') { g.lives--; g.combo = 0; g.fl.push({ x: it.x, y: it.y, t: 0, s: '💥' }); sfx('fail'); }
            else { g.combo++; const p = it.k === 'gold' ? 3 : 1; g.score += p; g.fl.push({ x: it.x, y: it.y, t: 0, s: '+' + p }); sfx('pop'); }
            return false;
          }
          if (it.y > CH + 10) { if (it.k !== 'stone') g.combo = 0; return false; }
          return true;
        });
        for (const f of g.fl) f.t += dt; g.fl = g.fl.filter((f) => f.t < 0.7);
      };
      g.draw = (c, t) => {
        const sky = c.createLinearGradient(0, 0, 0, CH); sky.addColorStop(0, '#cfeefc'); sky.addColorStop(1, '#fdeef3'); c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
        c.fillStyle = '#a8dc9a'; c.beginPath(); c.moveTo(0, CH); c.lineTo(0, CH - 30); for (let x = 0; x <= CW; x += 40) c.lineTo(x, CH - 34 + Math.sin(x * 0.05) * 8); c.lineTo(CW, CH); c.fill();
        for (const it of g.items) {
          c.save(); c.translate(it.x, it.y); c.rotate(it.rot);
          if (it.k === 'stone') { c.fillStyle = '#8c8c98'; c.beginPath(); c.ellipse(0, 0, 10, 8, 0, 0, 7); c.fill(); c.fillStyle = '#b8b8c4'; c.fillRect(-4, -4, 5, 3); }
          else { c.fillStyle = it.k === 'gold' ? '#ffd166' : '#ff9ab8'; for (let i = 0; i < 5; i++) { c.rotate(1.2566); c.beginPath(); c.ellipse(0, -6, 4.5, 7, 0, 0, 7); c.fill(); } c.fillStyle = it.k === 'gold' ? '#fff3c4' : '#fff'; c.beginPath(); c.arc(0, 0, 3, 0, 7); c.fill(); }
          c.restore();
        }
        const bx = g.bx, by = CH - 46;
        c.fillStyle = '#c28a52'; c.beginPath(); c.moveTo(bx - 36, by - 6); c.lineTo(bx + 36, by - 6); c.lineTo(bx + 28, by + 22); c.lineTo(bx - 28, by + 22); c.closePath(); c.fill();
        c.strokeStyle = '#8a5a30'; c.lineWidth = 2; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(bx + i * 12, by - 4); c.lineTo(bx + i * 9, by + 21); c.stroke(); }
        c.beginPath(); c.arc(bx, by - 6, 30, Math.PI, 0); c.stroke();
        c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.textAlign = 'center';
        for (const f of g.fl) { c.globalAlpha = 1 - f.t / 0.7; c.fillStyle = '#fff'; c.strokeStyle = '#d85a82'; c.lineWidth = 3; c.strokeText(f.s, f.x, f.y - f.t * 30); c.fillText(f.s, f.x, f.y - f.t * 30); c.globalAlpha = 1; }
      };
      g.hud = () => `🌸 ${g.score}　⏱ ${Math.ceil(Math.max(0, g.time))}s　${'❤'.repeat(Math.max(0, g.lives))}`;
      g.key = (k, down) => { g.keys[k.toLowerCase().length === 1 ? k.toLowerCase() : k] = down; };
      g.pointer = (x) => { g.tx = clamp(x, 40, CW - 40); };
      g.move = g.pointer;
      return g;
    },
    // 1 萤灯: 节奏
    () => {
      const LX = [90, 190, 290, 390], HIT = 262, SPD = 190, TOTAL = 44;
      const g = { name: 'firefly', score: 0, time: 0, notes: [], idx: 0, combo: 0, maxCombo: 0, flash: [0, 0, 0, 0], fl: [], over: false, hits: 0 };
      let tt = 0.6; const sched = []; let last = -1;
      for (let i = 0; i < TOTAL; i++) { let l = Math.floor(Math.random() * 4); if (l === last && Math.random() < 0.6) l = (l + 1 + Math.floor(Math.random() * 3)) % 4; last = l; sched.push({ t: tt, lane: l, y: 0, hit: false, miss: false }); tt += 0.42 + Math.random() * 0.22; }
      g.notes = sched; g.end = tt + 2.4;
      const yOf = (n) => HIT - (n.t - g.time) * SPD;
      g.update = (dt) => {
        g.time += dt;
        for (const n of g.notes) { n.y = yOf(n); if (!n.hit && !n.miss && n.y > HIT + 34) { n.miss = true; g.combo = 0; } }
        for (let i = 0; i < 4; i++) g.flash[i] = Math.max(0, g.flash[i] - dt * 4);
        for (const f of g.fl) f.t += dt; g.fl = g.fl.filter((f) => f.t < 0.6);
        if (g.time > g.end) g.over = true;
      };
      const press = (lane) => {
        g.flash[lane] = 1;
        let best = null;
        for (const n of g.notes) if (!n.hit && !n.miss && n.lane === lane && Math.abs(n.y - HIT) < 34 && (!best || Math.abs(n.y - HIT) < Math.abs(best.y - HIT))) best = n;
        if (!best) return;
        best.hit = true; const d = Math.abs(best.y - HIT); const perfect = d < 12;
        g.combo++; g.maxCombo = Math.max(g.maxCombo, g.combo); g.hits++; g.score += (perfect ? 3 : 2) + (g.combo >= 10 ? 1 : 0);
        g.fl.push({ x: LX[lane], y: HIT - 20, t: 0, s: perfect ? '完美' : '不错', c: perfect ? '#ffd166' : '#9fe0ff' }); sfx('pop');
      };
      g.draw = (c, t) => {
        const sky = c.createLinearGradient(0, 0, 0, CH); sky.addColorStop(0, '#0f1b3a'); sky.addColorStop(1, '#24456c'); c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
        for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(255,240,180,${0.3 + 0.5 * Math.abs(Math.sin(t * 1.2 + i))})`; c.fillRect((i * 97) % CW, (i * 53) % 150, 2, 2); }
        for (let i = 0; i < 4; i++) {
          c.fillStyle = `rgba(80,160,200,${0.18 + g.flash[i] * 0.35})`; c.fillRect(LX[i] - 36, 0, 72, CH);
          c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(LX[i] - 36, 0, 1, CH);
        }
        c.fillStyle = 'rgba(255,230,160,.9)'; c.fillRect(40, HIT - 1.5, CW - 80, 3);
        for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(255,214,102,${0.35 + g.flash[i] * 0.6})`; c.beginPath(); c.arc(LX[i], HIT, 22, 0, 7); c.fill(); c.fillStyle = '#12304f'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('DFJK'[i], LX[i], HIT + 5); }
        for (const n of g.notes) {
          if (n.hit || n.miss || n.y < -20 || n.y > CH + 20) continue;
          const x = LX[n.lane]; const g2 = c.createRadialGradient(x, n.y, 2, x, n.y, 22); g2.addColorStop(0, 'rgba(255,240,150,.9)'); g2.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = g2; c.fillRect(x - 24, n.y - 24, 48, 48);
          c.fillStyle = '#ffe88a'; c.beginPath(); c.arc(x, n.y, 9, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 2, n.y - 2, 3, 0, 7); c.fill();
        }
        for (const f of g.fl) { c.globalAlpha = 1 - f.t / 0.6; c.fillStyle = f.c; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText(f.s, f.x, f.y - f.t * 30); c.globalAlpha = 1; }
      };
      g.hud = () => `🏮 ${g.score}　连击 ${g.combo}　${Math.min(g.hits + g.notes.filter((n) => n.miss).length, TOTAL)}/${TOTAL}`;
      const KM = { d: 0, f: 1, j: 2, k: 3, '1': 0, '2': 1, '3': 2, '4': 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3 };
      g.key = (k, down) => { if (!down) return; const kk = k.length === 1 ? k.toLowerCase() : k; if (kk in KM) press(KM[kk]); };
      g.pointer = (x) => { let b = 0, bd = 1e9; LX.forEach((l, i) => { const d = Math.abs(l - x); if (d < bd) { bd = d; b = i; } }); press(b); };
      return g;
    },
    // 2 丰收: 南瓜叠叠高
    () => {
      const LH = 24;
      const g = { name: 'harvest', score: 0, layers: [{ x: 160, w: 160 }], cur: { x: 0, w: 120, dir: 1 }, debris: [], over: false, fl: [], combo: 0, cam: 0, t: 0 };
      g.update = (dt) => {
        g.t += dt;
        const c = g.cur; const sp = 170 + g.layers.length * 9; c.x += c.dir * sp * dt;
        if (c.x < 0) { c.x = 0; c.dir = 1; } if (c.x + c.w > CW) { c.x = CW - c.w; c.dir = -1; }
        const target = Math.max(0, (g.layers.length - 7) * LH); g.cam += (target - g.cam) * Math.min(1, dt * 4);
        for (const d of g.debris) { d.vy += 600 * dt; d.y += d.vy * dt; d.x += d.vx * dt; } g.debris = g.debris.filter((d) => d.y < 900 + g.cam);
        for (const f of g.fl) f.t += dt; g.fl = g.fl.filter((f) => f.t < 0.8);
      };
      const drop = () => {
        const top = g.layers[g.layers.length - 1], c = g.cur;
        const l = Math.max(top.x, c.x), r = Math.min(top.x + top.w, c.x + c.w), ov = r - l;
        if (ov <= 3) { g.debris.push({ x: c.x, w: c.w, y: (g.layers.length) * LH, vy: 0, vx: 0 }); g.over = true; sfx('fail'); return; }
        let nx = l, nw = ov, label = '+1';
        if (Math.abs(c.x - top.x) < 5) { nx = top.x; nw = Math.min(top.w, c.w + (g.combo >= 2 ? 8 : 0)); if (nx + nw > CW) nw = CW - nx; g.combo++; g.score += 3; label = '完美 +3'; sfx('success'); }
        else { g.combo = 0; g.score += 1; sfx('pop'); if (c.x < top.x) g.debris.push({ x: c.x, w: top.x - c.x, y: g.layers.length * LH, vy: 0, vx: -30 }); else if (c.x + c.w > top.x + top.w) g.debris.push({ x: top.x + top.w, w: c.x + c.w - top.x - top.w, y: g.layers.length * LH, vy: 0, vx: 30 }); }
        g.layers.push({ x: nx, w: nw }); g.fl.push({ x: nx + nw / 2, y: g.layers.length * LH, t: 0, s: label });
        g.cur = { x: c.dir > 0 ? 0 : CW - nw, w: nw, dir: c.dir > 0 ? 1 : -1 };
        if (g.layers.length > 60) g.over = true;
      };
      const pumpkin = (c, x, y, w, k) => { c.fillStyle = k % 2 ? '#e8803a' : '#d9702a'; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, LH - 2, 10) : c.rect(x, y, w, LH - 2); c.fill(); c.strokeStyle = 'rgba(100,40,0,.25)'; c.lineWidth = 1; for (let i = 1; i < w / 24; i++) { c.beginPath(); c.moveTo(x + i * 24, y + 3); c.lineTo(x + i * 24, y + LH - 5); c.stroke(); } c.fillStyle = '#6a8a30'; c.fillRect(x + w / 2 - 2, y - 3, 4, 4); };
      g.draw = (c, t) => {
        const sky = c.createLinearGradient(0, 0, 0, CH); sky.addColorStop(0, '#fbe3b0'); sky.addColorStop(1, '#f6a96a'); c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
        c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 4; i++) c.fillRect((i * 160 + t * 8) % (CW + 80) - 60, 40 + i * 30, 70, 10);
        c.save(); c.translate(0, g.cam);
        const base = CH - 20;
        c.fillStyle = '#7a5a2a'; c.fillRect(0, base, CW, 400);
        g.layers.forEach((L, i) => pumpkin(c, L.x, base - (i + 1) * LH, L.w, i));
        if (!g.over) pumpkin(c, g.cur.x, base - (g.layers.length + 3) * LH - 10, g.cur.w, g.layers.length);
        for (const d of g.debris) pumpkin(c, d.x, base - d.y + (d.vy ? d.vy * 0 : 0) + (d.y - (g.layers.length) * LH) * 0 - LH + (d.dy || 0), d.w, 1);
        c.textAlign = 'center'; c.font = 'bold 13px sans-serif';
        for (const f of g.fl) { c.globalAlpha = 1 - f.t / 0.8; c.fillStyle = '#fff'; c.strokeStyle = '#b8501a'; c.lineWidth = 3; c.strokeText(f.s, f.x, base - f.y - 14 - f.t * 28); c.fillText(f.s, f.x, base - f.y - 14 - f.t * 28); c.globalAlpha = 1; }
        c.restore();
      };
      g.hud = () => `🎃 层数 ${g.layers.length - 1}　得分 ${g.score}`;
      g.key = (k, down) => { if (down && (k === ' ' || k === 'Enter' || k === 'ArrowDown')) drop(); };
      g.pointer = () => drop();
      return g;
    },
    // 3 雪灯: 记忆
    () => {
      const COL = ['#ff7a6a', '#ffd166', '#7ad6a0', '#7ab8ff'], LX = [90, 190, 290, 390];
      const g = { name: 'snow', score: 0, seq: [], phase: 'show', pi: 0, showT: 0, lit: -1, litT: 0, inp: 0, lives: 3, round: 0, over: false, msg: '', fl: [] };
      const nextRound = () => { g.round++; g.seq.push(Math.floor(Math.random() * 4)); g.pi = 0; g.showT = -0.7; g.phase = 'show'; g.inp = 0; if (g.round > 9) g.over = true; };
      nextRound();
      g.update = (dt) => {
        if (g.litT > 0) { g.litT -= dt; if (g.litT <= 0) g.lit = -1; }
        if (g.phase === 'show') {
          g.showT += dt;
          if (g.showT >= 0.7) { g.showT = 0; if (g.pi < g.seq.length) { g.lit = g.seq[g.pi]; g.litT = 0.42; g.pi++; sfx('pop'); } else { g.phase = 'input'; g.msg = '轮到你了！'; } }
        }
        for (const f of g.fl) f.t += dt; g.fl = g.fl.filter((f) => f.t < 0.7);
      };
      const press = (i) => {
        if (g.phase !== 'input') return;
        g.lit = i; g.litT = 0.25; sfx('pop');
        if (g.seq[g.inp] === i) {
          g.inp++;
          if (g.inp >= g.seq.length) { g.score += 2 + (g.lives === 3 ? 1 : 0); g.fl.push({ x: LX[i], y: 150, t: 0, s: '+' + (2 + (g.lives === 3 ? 1 : 0)) }); g.phase = 'wait'; g.msg = '记对了！'; setTimeout(() => { if (!g.over) nextRound(); }, 700); }
        } else {
          g.lives--; sfx('fail'); g.msg = '弄错了，再看一遍';
          if (g.lives <= 0) { g.over = true; return; }
          g.phase = 'wait'; setTimeout(() => { if (!g.over) { g.pi = 0; g.showT = -0.7; g.phase = 'show'; g.inp = 0; } }, 700);
        }
      };
      g.draw = (c, t) => {
        const sky = c.createLinearGradient(0, 0, 0, CH); sky.addColorStop(0, '#1b2750'); sky.addColorStop(1, '#4a6f9a'); c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
        for (let i = 0; i < 40; i++) { const y = ((t * 18 + i * 37) % CH), x = (i * 61 + Math.sin(t + i) * 12) % CW; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(x, y, 2, 2); }
        c.fillStyle = '#e8f1fa'; c.beginPath(); c.moveTo(0, CH); c.lineTo(0, CH - 70); c.quadraticCurveTo(CW / 2, CH - 110, CW, CH - 70); c.lineTo(CW, CH); c.fill();
        for (let i = 0; i < 4; i++) {
          const on = g.lit === i; const x = LX[i], y = 150;
          if (on) { const rg = c.createRadialGradient(x, y, 4, x, y, 80); rg.addColorStop(0, COL[i] + 'cc'); rg.addColorStop(1, COL[i] + '00'); c.fillStyle = rg; c.fillRect(x - 80, y - 80, 160, 160); }
          c.fillStyle = '#d8e6f2'; c.beginPath(); c.arc(x, y + 40, 40, Math.PI, 0); c.fill(); c.fillRect(x - 40, y + 40, 80, 24);
          c.fillStyle = on ? COL[i] : shade(COL[i], 0.55); c.beginPath(); c.ellipse(x, y, 26, 32, 0, 0, 7); c.fill(); c.strokeStyle = '#3a4a6a'; c.lineWidth = 3; c.stroke();
          c.fillStyle = on ? '#fff' : 'rgba(255,255,255,.25)'; c.beginPath(); c.ellipse(x - 8, y - 10, 5, 8, 0.3, 0, 7); c.fill();
          c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText(String(i + 1), x, y + 90);
        }
        c.fillStyle = '#fff'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.fillText(g.phase === 'show' ? '看好灯的顺序…' : g.msg, CW / 2, 40);
        for (const f of g.fl) { c.globalAlpha = 1 - f.t / 0.7; c.fillStyle = '#ffd166'; c.font = 'bold 16px sans-serif'; c.fillText(f.s, f.x, f.y - f.t * 40); c.globalAlpha = 1; }
      };
      g.hud = () => `❄️ 第 ${g.round} 轮　得分 ${g.score}　${'❤'.repeat(Math.max(0, g.lives))}`;
      const KM = { '1': 0, '2': 1, '3': 2, '4': 3, a: 0, s: 1, d: 2, f: 3 };
      g.key = (k, down) => { if (!down) return; const kk = k.length === 1 ? k.toLowerCase() : k; if (kk in KM) press(KM[kk]); };
      g.pointer = (x) => { let b = 0, bd = 1e9; LX.forEach((l, i) => { const d = Math.abs(l - x); if (d < bd) { bd = d; b = i; } }); press(b); };
      return g;
    },
  ];
  const TOKEN_DIV = [3.5, 14, 4, 2.2];
  function tokensFor(ei, score, playIdx) {
    const full = clamp(Math.round(score / TOKEN_DIV[ei]), score > 0 ? 1 : 0, 10);
    return playIdx < 3 ? full : Math.min(2, full);
  }

  let mgCleanup = null;
  function openMinigame(onBack) {
    const cur = current(); if (!cur) { toast('现在没有进行中的活动', '🎪'); return; }
    const ev = EVENTS[cur.ei];
    game.player && (game.player.frozen = false);
    game.ui?.openPanel?.({
      id: 'events_mg', title: `${ev.icon} ${ev.mg}`, width: 520,
      render(body) {
        body.textContent = '';
        const wrap = el('div', 'evt-mg');
        const hud = el('div', 'evt-mg-hud', ev.mgDesc);
        const cv = el('canvas'); cv.width = CW; cv.height = CH; cv.className = 'evt-cv';
        const foot = el('div', 'cv-muted evt-mg-foot');
        wrap.append(hud, cv, foot); body.appendChild(wrap);
        const c = cv.getContext('2d');
        let g = null, mode = 'ready', raf = 0, last = performance.now(), t = 0, result = null, dead = false;
        const q = () => { const p = ((st.plays[cur.key] = st.plays[cur.key] || {})); return p[cur.di] || 0; };
        const updFoot = () => { const n = q(); foot.textContent = `今日已玩 ${n} 次 · 前 3 次满额奖励${ev.tokName}，之后每次最多 2 个　　已有 ${game.inv?.count?.(ev.token) || 0} ${ev.tokIcon}`; };
        updFoot();
        const start = () => { g = MG[cur.ei](); mode = 'play'; result = null; };
        const finish = () => {
          mode = 'over';
          const pl = q(); const p = (st.plays[cur.key] = st.plays[cur.key] || {}); p[cur.di] = pl + 1;
          const n = tokensFor(cur.ei, g.score, pl);
          if (n > 0) grantTokens(cur, n);
          const newBest = g.score > (st.best[ev.id] || 0); if (newBest) st.best[ev.id] = g.score;
          result = { n, score: g.score, newBest };
          game.emit?.('minigame:finish', { id: `ev_${ev.id}`, score: g.score });
          bump('play'); sfx(n > 0 ? 'success' : 'fail'); game.save?.(); updFoot(); refreshUI();
        };
        const frame = (now) => {
          if (dead) return; raf = requestAnimationFrame(frame);
          const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
          if (mode === 'play') { g.update(dt); if (g.over) finish(); }
          c.clearRect(0, 0, CW, CH);
          if (g) g.draw(c, t); else { const gg = MG[cur.ei]().draw; try { gg(c, t); } catch (_) { /* preview */ } }
          if (mode === 'play') { hud.textContent = g.hud(); }
          if (mode !== 'play') {
            c.fillStyle = 'rgba(20,20,40,.55)'; c.fillRect(0, 0, CW, CH);
            c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 26px sans-serif';
            if (mode === 'ready') { c.fillText(ev.mg, CW / 2, 120); c.font = '14px sans-serif'; c.fillText(ev.mgDesc, CW / 2, 160); c.font = 'bold 18px sans-serif'; c.fillStyle = '#ffd166'; c.fillText('点击画面 / 按空格 开始', CW / 2, 220); }
            else { c.fillText(`得分 ${result.score}${result.newBest ? '　🏅新纪录' : ''}`, CW / 2, 120); c.font = '16px sans-serif'; c.fillText(result.n ? `获得 ${result.n} 个 ${ev.tokName} ${ev.tokIcon}` : '这次没有拿到代币，再试试吧', CW / 2, 160); c.font = 'bold 18px sans-serif'; c.fillStyle = '#ffd166'; c.fillText('点击画面 / 按空格 再来一局', CW / 2, 220); }
          }
        };
        const kd = (e) => {
          if (e.key === 'Escape') return;
          const k = e.key;
          if (mode !== 'play') { if (k === ' ' || k === 'Enter') { e.preventDefault(); e.stopPropagation(); start(); } return; }
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter'].includes(k) || /^[a-zA-Z1-4]$/.test(k)) { e.preventDefault(); e.stopPropagation(); }
          if (!e.repeat) g.key(k, true);
          else if (cur.ei === 0) g.key(k, true);
        };
        const ku = (e) => { if (mode === 'play') g.key(e.key, false); };
        const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * CW / r.width, (e.clientY - r.top) * CH / r.height]; };
        const pd = (e) => { e.preventDefault(); if (mode !== 'play') { start(); return; } const [x, y] = pos(e); g.pointer(x, y); };
        const pm = (e) => { if (mode === 'play' && cur.ei === 0) g.move(pos(e)[0]); };
        window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
        cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm);
        raf = requestAnimationFrame(frame);
        mgCleanup = () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); cv.removeEventListener('pointerdown', pd); cv.removeEventListener('pointermove', pm); mgCleanup = null; };
      },
      onClose() { mgCleanup?.(); refreshUI(); },
    });
  }

  // ------------------------------------------------------------------ stall (redemption)
  function wearKeep(id) {
    const def = game.items?.get?.(id); const look = game.state.player.look = game.state.player.look || {};
    if (!def?.slot) return;
    look[def.slot] = look[def.slot] === id ? null : id;
    game.emit?.('look:change', {}); sfx('pop'); game.save?.();
  }
  let stallH = null;
  function openStall(evIdx) {
    const cur = current();
    const ei = evIdx != null ? evIdx : cur ? cur.ei : null;
    if (ei == null) { toast('活动摊位只在活动期间营业', '🎪'); return; }
    const ev = EVENTS[ei];
    const canBuy = cur && cur.ei === ei;
    stallH = game.ui?.openPanel?.({
      id: 'events_stall', title: `${ev.tokIcon} ${ev.name} · 兑换摊位`, width: 560,
      render(body) {
        body.textContent = '';
        const head = el('div', 'cv-row evt-head');
        head.append(el('span', 'evt-big', ev.icon), el('div', null, `持有 ${ev.tokName}：${game.inv?.count?.(ev.token) || 0} ${ev.tokIcon}`));
        body.appendChild(head);
        body.appendChild(el('div', 'cv-muted', canBuy ? '纪念品一经兑换永久保留，可随时穿戴。' : '活动已结束，只能查看已拥有的纪念品。'));
        const grid = el('div', 'evt-grid');
        ev.keep.forEach(([slot, icon, name, cost], k) => {
          const id = keepId(ei, k), own = !!st.redeemed[id] || game.inv?.has?.(id);
          const card = el('div', 'cv-card evt-keep' + (own ? ' own' : ''));
          card.append(el('div', 'evt-kic', icon), el('b', null, name), el('div', 'cv-muted', { hat: '帽子', outfit: '衣服', accessory: '配饰' }[slot]));
          const b = el('button', 'cv-btn' + (own ? '' : ' primary'));
          if (own) { const worn = game.state.player.look?.[slot] === id; b.textContent = worn ? '脱下' : '穿上'; b.onclick = () => { wearKeep(id); stallH?.refresh?.(); }; }
          else { b.textContent = `${cost} ${ev.tokIcon}`; b.disabled = !canBuy; b.onclick = () => { if (!game.inv?.remove?.(ev.token, cost)) { toast(`${ev.tokName}不够哦`, ev.tokIcon); sfx('fail'); return; } game.inv?.add?.(id, 1); st.redeemed[id] = true; toast(`兑换了「${name}」`, icon); sfx('success'); game.save?.(); refreshUI(); stallH?.refresh?.(); }; }
          card.appendChild(b); grid.appendChild(card);
        });
        body.appendChild(grid);
      },
    });
  }

  // ------------------------------------------------------------------ finale
  async function playFinale() {
    const cur = current();
    if (!cur) { toast('终幕只在活动最后一天登场', '🎤'); return; }
    if (cur.di < 2) { toast(`终幕在活动第 3 天举行，还要等 ${2 - cur.di} 天`, '🎤'); return; }
    const ev = EVENTS[cur.ei];
    if (st.finale[cur.key]) { await game.ui?.dialog?.({ speaker: '蓬蓬', portrait: '🎩', text: `${ev.name}的终幕你已经看过啦，纪念品记得穿上，明年再聚！` }); return; }
    game.player && (game.player.frozen = true);
    try {
      const res = (game.npcs?.list?.() || []).slice().sort((a, b) => b.hearts - a.hearts || (a.id < b.id ? -1 : 1));
      const pn = game.state.player.name || '啾啾';
      await game.ui?.dialog?.({ speaker: '旁白', portrait: ev.icon, lines: ev.finale.slice(0, 1) });
      const pick = res.filter((r) => r.id !== 'pengpeng').slice(0, 4);
      for (let i = 0; i < pick.length; i++) {
        const r = pick[i]; const line = ev.lines[(hash(r.id, ev.id) + i) % ev.lines.length].replace('{p}', pn);
        await game.ui?.dialog?.({ speaker: r.name, portrait: game.npcs?.get?.(r.id)?.portrait || '🐤', text: line });
      }
      await game.ui?.dialog?.({ speaker: '蓬蓬', portrait: '🎩', text: ev.finale[1].replace(/^蓬蓬：/, '') });
      st.finale[cur.key] = true;
      const tk = 10 + Math.min(10, Math.floor((st.earned[cur.key] || 0) / 15));
      grantTokens(cur, tk); game.coins?.add?.(150); game.addXp?.(40);
      fx.t = 14; sfx('levelup');
      for (const r of pick) game.npcs?.addFriendship?.(r.id, 15);
      toast(`终幕圆满！获得 ${tk} ${ev.tokName}、🌰150，在场居民好感 +15`, '🎉');
      game.emit?.('events:finale', { id: ev.id });
      game.save?.(); refreshUI(); badge();
    } finally { game.player && (game.player.frozen = false); }
  }

  // ------------------------------------------------------------------ birthdays
  let bdList = null, bdListN = -1;
  function birthdays() {
    const list = (game.npcs?.list?.() || []).slice().sort((a, b) => (a.id < b.id ? -1 : 1));
    if (bdList && bdListN === list.length) return bdList;
    bdListN = list.length;
    const n = Math.max(1, list.length);
    bdList = list.map((r, i) => {
      const yd = ((Math.floor(i * 28 / n) + (hash(r.id) % Math.max(1, Math.floor(28 / n)))) % 28) + 1;
      return { id: r.id, name: r.name, job: r.job, yd };
    });
    return bdList;
  }
  const bdToday = () => birthdays().filter((b) => b.yd === ydayOf(today()));
  const daysUntil = (yd) => { const t = ydayOf(today()); return (yd - t + 28) % 28; };
  const bdText = (b) => `${SEASONS[Math.floor((b.yd - 1) / 7)]}季第 ${((b.yd - 1) % 7) + 1} 天`;
  function drawCake(c, x, y, t) {
    const bob = Math.sin(t * 3) * 2;
    c.save(); c.translate(x, y + bob);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(0, -2, 17, 0, 7); c.fill();
    c.fillStyle = '#f7d9a8'; c.fillRect(-9, -6, 18, 10); c.fillStyle = '#ff9ab8'; c.fillRect(-9, -9, 18, 5);
    c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(-7 + i * 5, -4, 2, 0, 7); c.fill(); }
    c.fillStyle = '#7ac0ff'; c.fillRect(-1, -16, 2, 7);
    c.fillStyle = `rgba(255,${180 + Math.sin(t * 9) * 40 | 0},60,1)`; c.beginPath(); c.ellipse(0, -19, 2.4, 3.6 + Math.sin(t * 9) * 0.6, 0, 0, 7); c.fill();
    c.restore();
  }
  game.on?.('npc:gift', (d) => {
    if (!d) return;
    const b = bdToday().find((x) => x.id === d.npcId); if (!b) return;
    const yk = yearOf(today());
    if (st.bd.year[b.id] === yk) return;
    st.bd.year[b.id] = yk;
    game.npcs?.addFriendship?.(b.id, 60);
    game.addXp?.(15);
    st.bd.thanks.push({ id: b.id, name: b.name, due: today() + 1, item: game.items?.get?.(d.itemId)?.name || '礼物' });
    toast(`${b.name}的生日礼物收下啦！好感额外 +60，明天也许会有回信`, '🎂'); sfx('success'); game.save?.(); refreshUI();
  });
  function dayRollBirthday() {
    const d = today();
    for (const t of st.bd.thanks.slice()) {
      if (t.due <= d) {
        st.bd.thanks.splice(st.bd.thanks.indexOf(t), 1);
        const coins = 40; game.coins?.add?.(coins);
        st.bd.letters.unshift({ day: d, from: t.name, text: `${game.state.player.name || '啾啾'}：昨天收到你送的「${t.item}」，我把它摆在了最显眼的位置。这是我一整年里最开心的一天，谢谢你记得我的生日。随信附上一点小心意。——${t.name}`, read: false, coins });
        st.bd.letters = st.bd.letters.slice(0, 20);
        toast(`${t.name}寄来了一封感谢信（+🌰${coins}）`, '💌');
      }
    }
    const bs = bdToday();
    if (bs.length) toast(`今天是${bs.map((b) => b.name).join('、')}的生日，别忘了送份礼物！`, '🎂');
  }

  // ------------------------------------------------------------------ weekly leaderboard
  const weekOf = (d) => Math.floor((d - 1) / 7);
  const wCat = (w) => w % 4;
  const FRIENDS = () => {
    const nbs = (typeof game.social?.neighbours === 'function' ? game.social.neighbours() : game.social?.neighbours) || [];
    const base = Array.isArray(nbs) && nbs.length ? nbs.map((n) => ({ id: n.id, name: n.name, icon: n.emoji || '🐦' })) : [['a', '糯米', '🍡'], ['b', '阿栗', '🌰'], ['c', '小满', '☁️'], ['d', '青禾', '🏃'], ['e', '墨墨', '📚']].map(([id, name, icon]) => ({ id, name, icon }));
    return base.slice(0, 7);
  };
  function weekFrac() { const sd = sdayOf(today()) - 1; return clamp((sd + game.state.time.minutes / 1440) / 7, 0, 1); }
  function simScore(nb, w, frac) {
    const skill = 0.55 + rnd01(nb.id, w, 's') * 0.9; // 0.55..1.45
    const target = [46, 14, 20, 52][wCat(w)] * skill;
    const curve = Math.pow(frac, 0.85 + rnd01(nb.id, w, 'c') * 0.4);
    return Math.floor(target * curve);
  }
  function ranking(w = weekOf(today()), frac = weekFrac(), myScore = st.lb.score) {
    const rows = FRIENDS().map((n) => ({ ...n, score: simScore(n, w, frac), me: false }));
    rows.push({ id: 'me', name: game.state.player.name || '我', icon: '🐤', score: myScore, me: true });
    rows.sort((a, b) => b.score - a.score || (a.me ? -1 : 1));
    return rows;
  }
  const LB_REWARD = [{ c: 150, t: 3 }, { c: 110, t: 2 }, { c: 90, t: 2 }];
  function rolloverWeek() {
    const w = weekOf(today());
    if (st.lb.week === w) return;
    if (st.lb.week >= 0 && st.lb.rewarded !== st.lb.week) {
      const rows = ranking(st.lb.week, 1, st.lb.score); const place = rows.findIndex((r) => r.me) + 1;
      const r = LB_REWARD[place - 1] || { c: 70, t: 1 };
      const part = 40;
      game.coins?.add?.(r.c + part); game.inv?.add?.('ev_ribbon', r.t);
      st.lb.last = { week: st.lb.week, cat: st.lb.cat, place, score: st.lb.score, coins: r.c + part, ribbons: r.t };
      st.lb.rewarded = st.lb.week;
      toast(`上周「${CATS[st.lb.cat][1]}」你获得第 ${place} 名！奖励 🌰${r.c + part} + 参与彩带 ${r.t}`, '🏆');
    }
    st.lb.week = w; st.lb.cat = wCat(w); st.lb.score = 0; st.lb.joined = 1;
  }
  game.items?.define?.({ id: 'ev_ribbon', name: '友谊彩带', icon: '🎗️', cat: 'misc', desc: '周赛参与奖，人人有份。', buy: null, sell: 8, shop: null });
  const LBEV = { 0: ['crop:harvest'], 1: ['fish:catch'], 2: ['cook:done'], 3: ['forage:pick', 'bug:catch', 'ore:mine'] };
  for (const evn of new Set(Object.values(LBEV).flat())) {
    game.on?.(evn, (d) => {
      if (!LBEV[st.lb.cat]?.includes(evn)) return; rolloverWeek();
      st.lb.score += (evn === 'crop:harvest') ? Math.max(1, d?.n || 1) : 1; refreshUI();
    });
  }

  // ------------------------------------------------------------------ UI
  let tab = 'event';
  let panelHandle = null;
  function refreshUI() { try { panelHandle?.refresh?.(); } catch (_) { /* ignore */ } }
  function badge() {
    const cur = current(); let n = 0;
    if (cur) { const arr = (st.prog[cur.key] || {})[cur.di] || [0, 0, 0]; n = TASKS[cur.ei][cur.di].filter((t, i) => arr[i] < t[1]).length; }
    n += bdToday().length + st.bd.letters.filter((l) => !l.read).length;
    game.ui?.setBadge?.('events', n);
  }
  function openEvents() {
    panelHandle = game.ui?.openPanel?.({ id: 'events', title: '🎪 活动 · 生日 · 周赛', width: 600, render: renderPanel, onClose() { panelHandle = null; } });
  }
  function renderPanel(body) {
    body.textContent = '';
    const tabs = el('div', 'cv-tabs');
    for (const [k, n] of [['event', '🎪 活动'], ['keep', '🎁 纪念品'], ['bday', '🎂 生日'], ['week', '🏆 周赛']]) {
      const b = el('div', 'cv-tab' + (tab === k ? ' active' : ''), n); b.onclick = () => { tab = k; renderPanel(body); }; tabs.appendChild(b);
    }
    body.appendChild(tabs);
    const box = el('div', 'evt-box'); body.appendChild(box);
    ({ event: tabEvent, keep: tabKeep, bday: tabBday, week: tabWeek })[tab](box, body);
  }
  function tabEvent(box) {
    const cur = current();
    if (cur) {
      const ev = EVENTS[cur.ei], tasks = TASKS[cur.ei][cur.di];
      const card = el('div', 'cv-card evt-cur'); card.style.borderLeft = `6px solid ${ev.pal[0]}`;
      const h = el('div', 'cv-row evt-head'); h.append(el('span', 'evt-big', ev.icon), (() => { const d = el('div'); d.append(el('b', null, `${ev.name}　第 ${cur.di + 1} / 3 天`), el('div', 'cv-muted', ev.desc)); return d; })()); card.appendChild(h);
      const dots = el('div', 'evt-days'); for (let i = 0; i < 3; i++) dots.appendChild(el('span', 'evt-day' + (i < cur.di ? ' past' : i === cur.di ? ' now' : ''), i === 2 ? '终幕' : `第${i + 1}天`)); card.appendChild(dots);
      const earned = st.earned[cur.key] || 0; const bar = el('div', 'cv-bar'); const bi = el('i'); bi.style.width = clamp(earned / 80 * 100, 2, 100) + '%'; bar.appendChild(bi);
      card.append(el('div', 'cv-muted', `本次活动累计 ${earned} ${ev.tokIcon}　持有 ${game.inv?.count?.(ev.token) || 0}　最高分 ${st.best[ev.id] || 0}`), bar);
      box.appendChild(card);
      const tc = el('div', 'cv-card'); tc.appendChild(el('b', null, '📋 今日活动任务'));
      const arr = ((st.prog[cur.key] || {})[cur.di]) || [0, 0, 0];
      tasks.forEach((t, i) => { const r = el('div', 'evt-task' + (arr[i] >= t[1] ? ' ok' : '')); r.append(el('span', null, (arr[i] >= t[1] ? '✅ ' : '⬜ ') + t[2]), el('span', 'cv-muted', `${Math.min(arr[i], t[1])}/${t[1]}`)); tc.appendChild(r); });
      tc.appendChild(el('div', 'cv-muted', '每项完成 +4 代币 +🌰30；三项全成额外 +5 代币。'));
      box.appendChild(tc);
      const act = el('div', 'cv-row evt-act');
      const b1 = el('button', 'cv-btn primary', `🎮 玩「${ev.mg}」`); b1.onclick = () => openMinigame();
      const b2 = el('button', 'cv-btn', `${ev.tokIcon} 兑换摊位`); b2.onclick = () => openStall();
      const b3 = el('button', 'cv-btn', st.finale[cur.key] ? '🎤 终幕（已观看）' : cur.di === 2 ? '🎤 参加终幕' : '🎤 终幕（第 3 天）'); b3.disabled = cur.di < 2; b3.onclick = () => { game.ui?.closePanel?.('events'); playFinale(); };
      act.append(b1, b2, b3); box.appendChild(act);
      box.appendChild(el('div', 'cv-muted', `小镇上也有「兑换」摊位和终幕舞台，装饰物会在活动结束后撤下。`));
    } else {
      const nx = upcoming()[0];
      const c = el('div', 'cv-card'); c.append(el('b', null, '现在没有进行中的活动'), el('div', 'cv-muted', `下一场：${EVENTS[nx.ei].icon} ${EVENTS[nx.ei].name}，还有 ${nx.in} 天（第 ${nx.start} 天开始）`)); box.appendChild(c);
    }
    const cal = el('div', 'cv-card'); cal.appendChild(el('b', null, '🗓️ 活动日历'));
    for (const u of upcoming()) {
      const ev = EVENTS[u.ei]; const r = el('div', 'evt-cal' + (u.active ? ' now' : ''));
      r.append(el('span', null, `${ev.icon} ${ev.name}`), el('span', 'cv-muted', `${SEASONS[ev.season]}季第 3-5 天 · ${u.active ? '进行中' : u.in <= 0 ? '今日' : `${u.in} 天后`}`));
      cal.appendChild(r);
    }
    box.appendChild(cal);
    if (DEMO) {
      const dm = el('div', 'cv-card'); dm.appendChild(el('b', null, '🧪 演示'));
      const row = el('div', 'cv-row evt-act');
      EVENTS.forEach((ev, i) => { const b = el('button', 'cv-btn', `${ev.icon} 立即开始`); b.onclick = () => { demoStart(i); }; row.appendChild(b); });
      dm.appendChild(row); box.appendChild(dm);
    }
  }
  function tabKeep(box) {
    box.appendChild(el('div', 'cv-muted', '各场活动的纪念品，兑换后永久保留。点击「穿上」直接装扮。'));
    EVENTS.forEach((ev, ei) => {
      const owned = ev.keep.filter((_, k) => game.inv?.has?.(keepId(ei, k)) || st.redeemed[keepId(ei, k)]).length;
      const c = el('div', 'cv-card'); c.appendChild(el('b', null, `${ev.icon} ${ev.name}　${owned}/${ev.keep.length}`));
      const row = el('div', 'evt-mini');
      ev.keep.forEach(([slot, icon, name], k) => {
        const id = keepId(ei, k), own = game.inv?.has?.(id);
        const b = el('button', 'cv-item evt-mi' + (own ? '' : ' lock'), own ? icon : '❔'); b.title = own ? `${name}（点击穿/脱）` : `${name} · 未获得`;
        if (own) { if (game.state.player.look?.[slot] === id) b.classList.add('on'); b.onclick = () => { wearKeep(id); refreshUI(); }; }
        row.appendChild(b);
      });
      c.appendChild(row); box.appendChild(c);
    });
  }
  function tabBday(box) {
    const bs = birthdays();
    const td = bdToday();
    if (td.length) { const c = el('div', 'cv-card evt-bd-today'); c.textContent = `🎂 今天是 ${td.map((b) => b.name).join('、')} 的生日！把礼物送给 TA 可获得额外 +60 好感。`; box.appendChild(c); }
    const letters = st.bd.letters;
    if (letters.length) {
      const lc = el('div', 'cv-card'); lc.appendChild(el('b', null, '💌 感谢信'));
      letters.slice(0, 4).forEach((l) => { l.read = true; const r = el('div', 'evt-letter'); r.append(el('div', 'cv-muted', `第 ${l.day} 天 · ${l.from}`), el('div', null, l.text)); lc.appendChild(r); });
      box.appendChild(lc); badge();
    }
    const list = bs.slice().sort((a, b) => daysUntil(a.yd) - daysUntil(b.yd));
    const c = el('div', 'cv-card'); c.appendChild(el('b', null, `🎈 居民生日（${bs.length} 位）`));
    for (const b of list) {
      const dd = daysUntil(b.yd); const r = el('div', 'evt-cal' + (dd === 0 ? ' now' : ''));
      const given = st.bd.year[b.id] === yearOf(today());
      r.append(el('span', null, `${dd === 0 ? '🎂' : '🎈'} ${b.name}${b.job ? '（' + b.job + '）' : ''}`), el('span', 'cv-muted', `${bdText(b)} · ${dd === 0 ? '就是今天' : dd + ' 天后'}${given ? ' · 今年已送' : ''} · ${'♥'.repeat(game.npcs?.hearts?.(b.id) || 0) || '—'}`));
      c.appendChild(r);
    }
    if (!bs.length) c.appendChild(el('div', 'cv-muted', '居民还没有出现。'));
    box.appendChild(c);
  }
  function tabWeek(box) {
    rolloverWeek();
    const w = weekOf(today()), cat = CATS[st.lb.cat];
    const rows = ranking();
    const head = el('div', 'cv-card'); head.append(el('b', null, `本周友谊赛：${cat[1]}`), el('div', 'cv-muted', `比拼「${cat[2]}」的数量。第 ${sdayOf(today())}/7 天，周末结算；不分输赢，人人有参与奖（🌰40 + 友谊彩带），名次越高奖励越丰厚。`));
    box.appendChild(head);
    const pod = el('div', 'evt-podium');
    [1, 0, 2].forEach((i) => { const r = rows[i]; if (!r) return; const col = el('div', 'evt-pcol' + (r.me ? ' me' : '')); col.append(el('div', 'evt-pico', r.icon), el('div', 'evt-pname', r.name), el('div', 'evt-pscore', String(r.score))); const blk = el('div', 'evt-pblk', ['🥇', '🥈', '🥉'][i]); blk.style.height = [78, 108, 60][[1, 0, 2].indexOf(i)] + 'px'; col.appendChild(blk); pod.appendChild(col); });
    box.appendChild(pod);
    const tb = el('div', 'cv-card');
    rows.forEach((r, i) => { const row = el('div', 'evt-cal' + (r.me ? ' now' : '')); row.append(el('span', null, `${i + 1}. ${r.icon} ${r.name}${r.me ? '（我）' : ''}`), el('span', null, `${r.score}`)); tb.appendChild(row); });
    box.appendChild(tb);
    const last = st.lb.last;
    if (last) { const lc = el('div', 'cv-card'); lc.append(el('b', null, '📜 上周结果'), el('div', 'cv-muted', `${CATS[last.cat][1]}：第 ${last.place} 名（${last.score}）· 奖励 🌰${last.coins} + 彩带 ${last.ribbons}`)); box.appendChild(lc); }
  }

  const CSS = `
.evt-box{display:flex;flex-direction:column;gap:8px;margin-top:8px}
.evt-head{align-items:center;gap:10px}.evt-big{font-size:34px}
.evt-days{display:flex;gap:6px;margin:6px 0}
.evt-day{padding:2px 9px;border-radius:10px;background:rgba(0,0,0,.08);font-size:12px}
.evt-day.past{background:#b9e3b0}.evt-day.now{background:#ffd166;font-weight:bold}
.evt-task{display:flex;justify-content:space-between;padding:4px 0;font-size:13px;border-bottom:1px dashed rgba(0,0,0,.1)}.evt-task.ok{color:#2d8a4e}
.evt-act{gap:6px;flex-wrap:wrap}
.evt-cal{display:flex;justify-content:space-between;gap:8px;padding:4px 6px;font-size:13px;border-radius:6px}.evt-cal.now{background:rgba(255,209,102,.4);font-weight:bold}
.evt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;margin-top:8px}
.evt-keep{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;text-align:center}.evt-keep.own{background:rgba(190,235,180,.45)}
.evt-kic{font-size:32px}
.evt-mini{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.evt-mi{font-size:22px;padding:4px 8px}.evt-mi.lock{opacity:.4}.evt-mi.on{outline:2px solid #ffd166}
.evt-bd-today{background:#fff0c9;font-weight:bold}
.evt-letter{padding:6px 0;font-size:13px;line-height:1.5;border-bottom:1px dashed rgba(0,0,0,.1)}
.evt-podium{display:flex;justify-content:center;align-items:flex-end;gap:10px;margin:6px 0}
.evt-pcol{display:flex;flex-direction:column;align-items:center;width:96px}.evt-pcol.me .evt-pname{color:#d85a2a;font-weight:bold}
.evt-pico{font-size:28px}.evt-pname{font-size:13px}.evt-pscore{font-size:12px;opacity:.7}
.evt-pblk{width:100%;border-radius:8px 8px 0 0;background:linear-gradient(#ffe39a,#f0b84a);display:flex;align-items:center;justify-content:center;font-size:24px}
.evt-mg{display:flex;flex-direction:column;gap:6px;align-items:center}.evt-mg-hud{font-weight:bold;font-size:14px;text-align:center;min-height:20px}
.evt-cv{width:100%;max-width:480px;border-radius:10px;touch-action:none;background:#222;cursor:pointer}
`;

  // ------------------------------------------------------------------ demo / API
  function demoStart(ei) {
    if (!DEMO) return false;
    st.demo = { ei, start: today() };
    decoKey = null; placeDecor(); badge(); refreshUI();
    toast(`演示：${EVENTS[ei].name}开始！`, EVENTS[ei].icon); return true;
  }
  game.events = {
    current: () => { const c = current(); return c && { ...c, event: EVENTS[c.ei] }; },
    upcoming, birthdays, openPanel: openEvents,
    ...(DEMO ? { demoStart, openMinigame, openStall, finale: playFinale, demoNext: () => { if (st.demo) st.demo.start--; decoKey = null; placeDecor(); } } : {}),
  };

  // ------------------------------------------------------------------ system
  let lastDay = -1;
  function onDay() {
    const d = today(); if (d === lastDay) return; lastDay = d;
    rolloverWeek(); placeDecor(); dayRollBirthday(); badge();
    const cur = current();
    if (cur && cur.di === 0) toast(`「${EVENTS[cur.ei].name}」开始啦！小镇广场有兑换摊位，打开 🎪 查看任务。`, EVENTS[cur.ei].icon);
    else if (cur && cur.di === 2) toast(`${EVENTS[cur.ei].name}最后一天：别忘了去小镇的终幕舞台！`, '🎤');
  }
  game.registerSystem?.({
    id: 'events',
    init() {
      game.ui?.addStyle?.(CSS);
      game.ui?.addHudButton?.({ id: 'events', icon: '🎪', label: '活动', onClick: openEvents });
      game.on?.('day:new', onDay);
      game.on?.('scene:enter', () => { placeDecor(); });
      st.lb.joined = 1; rolloverWeek();
      onDay(); placeDecor();
    },
    update(dt) {
      if (fx.t > 0) { fx.t -= dt; if (Math.random() < dt * 2.2) burst(current()?.ei ?? 0); }
      if (fx.parts.length) { for (const p of fx.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; } fx.parts = fx.parts.filter((p) => p.t < p.life); }
    },
    drawWorld(c) {
      const sid = game.scene?.id, t = game.time || 0;
      for (const b of bdToday()) {
        const e = game.getEntity?.('npc_' + b.id);
        if (e && e.scene === sid) drawCake(c, e.x, e.y - 86, t);
      }
      if (fx.parts.length) { for (const p of fx.parts) { c.globalAlpha = Math.max(0, 1 - p.t / p.life); c.fillStyle = p.col; c.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); } c.globalAlpha = 1; }
    },
  });
}
