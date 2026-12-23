// 啾啾谷 · 集市 (market): weekly produce market with price curves, travelling visitors, capsule machine.
export default function install(game) {
  const st = game.mod('market', {
    sold: {},            // {day: {itemId: n}} sold at the stall
    cellar: 0,           // storage-cellar level 0..3
    met: {},             // visitorId -> {n, first, last}
    bought: {},          // 'day:visitorId:key' -> n
    favour: {},          // 'day:visitorId' -> true
    pity: 0, pulls: 0, tokens: 0, prizes: {}, newsSeen: 0, earned: 0,
  });
  const T = 32;
  const hash = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967295; };
  const day = () => game.state?.time?.day || 1;
  const sfx = (n) => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, { icon });
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (txt, fn, cls = 'cv-btn') => { const b = el('button', cls, txt); b.onclick = (ev) => { ev.stopPropagation(); fn(b); }; return b; };
  const def = (d) => game.items?.define?.(d);

  // ------------------------------------------------------------------ items (keepsakes, trinkets, prizes)
  const KEEP = [
    // visitor trinkets / flavour items
    { id: 'mk_lantern', name: '萤火纸灯', icon: '🏮', sell: 90, desc: '旅人手折的纸灯，夜里会透出一圈暖光。纯装饰的纪念品。' },
    { id: 'mk_shellhorn', name: '回声号角螺', icon: '🐚', sell: 75, desc: '把耳朵贴上去，能听见远方的集市声。' },
    { id: 'mk_recipe_moss', name: '苔原炖菜笺', icon: '📜', sell: 40, desc: '一张手写食谱：苔藓、栗子与一点点蜂蜜。只是读着就很暖和。' },
    { id: 'mk_recipe_dew', name: '晨露糖浆笺', icon: '📜', sell: 40, desc: '在清晨收集花瓣上的露水，熬成糖浆——旅人是这么写的。' },
    { id: 'mk_compass', name: '指南小罗盘', icon: '🧭', sell: 120, desc: '指针永远指向“最近的点心摊”。' },
    { id: 'mk_windchime', name: '风铃羽串', icon: '🎐', sell: 100, desc: '羽毛与小铜片串成的风铃，一动就叮叮响。' },
    { id: 'mk_map', name: '褪色藏宝图', icon: '🗺️', sell: 60, desc: '图上画着一棵很像你家门口的那棵树。' },
    { id: 'mk_stamp', name: '旅行纪念章', icon: '🏅', sell: 50, desc: '盖满了各地集市的小章。' },
    { id: 'mk_musicbox', name: '松果八音盒', icon: '🎶', sell: 160, desc: '转动发条，会奏出一小段摇篮曲。' },
    { id: 'mk_kite', name: '燕尾风筝', icon: '🪁', sell: 80, desc: '折叠起来能塞进口袋的风筝。' },
    { id: 'mk_inkpot', name: '星夜墨水', icon: '🫙', sell: 70, desc: '写字时纸面会闪一下银光。' },
    { id: 'mk_tea', name: '雾山野茶', icon: '🍵', sell: 55, desc: '泡开后有淡淡的松针香。' },
  ];
  const PRIZE = [ // capsule prizes — cosmetic keepsakes, cat misc
    { id: 'cap_duck', name: '小黄鸭摆件', icon: '🦆', rar: 0, sell: 12, desc: '胖乎乎的小鸭，放在窗台刚刚好。' },
    { id: 'cap_cloud', name: '云朵挂饰', icon: '☁️', rar: 0, sell: 12, desc: '软软的云朵，会跟着风晃。' },
    { id: 'cap_star', name: '星屑瓶', icon: '✨', rar: 0, sell: 14, desc: '瓶里装着一小撮会发亮的星屑。' },
    { id: 'cap_acorn', name: '迷你金松果', icon: '🌰', rar: 1, sell: 30, desc: '镀了一层金的小松果，只能看不能吃。' },
    { id: 'cap_frog', name: '雨靴蛙', icon: '🐸', rar: 1, sell: 30, desc: '穿着小雨靴的青蛙玩偶。' },
    { id: 'cap_rainbow', name: '桌面小彩虹', icon: '🌈', rar: 1, sell: 34, desc: '阳光照到它，墙上就会有一道彩虹。' },
    { id: 'cap_crown', name: '蒲公英王冠', icon: '👑', rar: 2, sell: 80, desc: '用永不凋谢的蒲公英编成的小王冠。' },
    { id: 'cap_moon', name: '月牙夜灯', icon: '🌙', rar: 2, sell: 90, desc: '夜里自己会亮的月牙。' },
    { id: 'cap_dragon', name: '糖纸小龙', icon: '🐉', rar: 3, sell: 220, desc: '用彩色糖纸折出的小龙，全谷只有少数啾啾拥有。' },
  ];
  const RAR = ['普通', '稀有', '珍贵', '传说'];
  const RAR_COL = ['#8aa0a8', '#4a9de0', '#a560e0', '#f0a020'];
  const ODDS = [0.60, 0.28, 0.10, 0.02];
  const PITY_AT = 30; // guaranteed 珍贵+ within 30 pulls
  const CAP_COST = 40;
  const TOKEN_NEED = 1;
  for (const k of KEEP) def({ ...k, cat: 'misc', buy: null, shop: null });
  for (const p of PRIZE) def({ id: p.id, name: p.name, icon: p.icon, desc: `【${RAR[p.rar]}】${p.desc}`, cat: 'misc', buy: null, sell: p.sell, shop: null });
  def({ id: 'cap_token', name: '扭蛋兑换券', icon: '🎟️', desc: '重复的奖品会变成兑换券，可在扭蛋机换任意一件奖品。', cat: 'misc', buy: null, sell: null, shop: null });

  // ------------------------------------------------------------------ price curves
  const GOODS_CATS = ['crop', 'fish', 'forage', 'food', 'misc', 'ore', 'bug'];
  let goods = [];  // [{id, base, phase, amp, period}]
  function pickGoods() {
    const all = (game.items?.all?.() || []).filter((d) => d.sell && d.sell >= 6 && !/^(mk_|cap_)/.test(d.id) && GOODS_CATS.includes(d.cat) && !d.id.startsWith('seed_'));
    const want = { crop: 4, fish: 2, forage: 2, food: 1, ore: 1, bug: 1, misc: 1 };
    const out = [];
    for (const cat of Object.keys(want)) {
      const list = all.filter((d) => d.cat === cat).sort((a, b) => hash('g' + a.id) - hash('g' + b.id));
      out.push(...list.slice(0, want[cat]));
    }
    for (const d of all.sort((a, b) => hash('f' + a.id) - hash('f' + b.id))) { if (out.length >= 12) break; if (!out.includes(d)) out.push(d); }
    goods = out.slice(0, 12).map((d) => ({ id: d.id, base: d.sell, phase: hash('p' + d.id) * Math.PI * 2, amp: 0.14 + hash('a' + d.id) * 0.12, wave2: hash('w' + d.id) }));
  }
  const NEWS = [
    (n) => `${n}大丰收？不，是外地商队正在高价收购${n}！`,
    (n) => `集市广播：节庆厨房急需${n}，价格看涨。`,
    (n) => `听说远方的啾啾们都想尝尝${n}，今天行情很好。`,
  ];
  const NEWS_DOWN = [
    (n) => `${n}供货过剩，摊位前堆满了筐，价格走低。`,
    (n) => `商队临时转运，${n}今天不太好卖。`,
  ];
  // news for a given day: deterministic. returns {gi, dir, text} or null
  function newsOf(d) {
    if (!goods.length || hash('news' + d) > 0.55) return null;
    const gi = Math.floor(hash('ng' + d) * goods.length);
    const dir = hash('nd' + d) < 0.68 ? 1 : -1;
    const g = goods[gi]; const def0 = game.items?.get?.(g.id);
    const nm = (def0?.icon || '') + (def0?.name || g.id);
    const list = dir > 0 ? NEWS : NEWS_DOWN;
    return { gi, dir, text: list[Math.floor(hash('nt' + d) * list.length)](nm) };
  }
  function multAt(gi, d) {
    const g = goods[gi];
    const w = Math.sin((d / 7) * Math.PI * 2 + g.phase) * g.amp + Math.sin((d / 3.5) * Math.PI * 2 + g.phase * 2) * g.amp * 0.3 * g.wave2;
    let m = 1 + w;
    const nw = newsOf(d);
    if (nw && nw.gi === gi) m += 0.38 * nw.dir;
    else { const prev = newsOf(d - 1); if (prev && prev.gi === gi) m += 0.14 * prev.dir; }
    return Math.max(0.55, Math.min(1.7, m));
  }
  const priceAt = (gi, d) => Math.max(1, Math.round(goods[gi].base * multAt(gi, d) * 1.04));
  const cap = () => 8 + st.cellar * 5;
  const soldToday = (id) => (st.sold[day()] || {})[id] || 0;
  const CELLAR = [{ cost: 40, name: '木板储藏窖' }, { cost: 120, name: '石砌恒温窖' }, { cost: 300, name: '冰泉冷藏窖' }];

  function sellGood(gi, n) {
    const g = goods[gi]; const d = game.items.get(g.id); if (!d) return 0;
    const room = cap() - soldToday(g.id);
    n = Math.min(n, room, game.inv.count(g.id));
    if (n < 1) { if (room < 1) toast('今天这样货的收购名额满啦，明天再来', '📦'); return 0; }
    if (!game.inv.remove(g.id, n)) return 0;
    const gain = priceAt(gi, day()) * n;
    game.coins.add(gain);
    (st.sold[day()] ||= {})[g.id] = soldToday(g.id) + n;
    st.earned += gain;
    for (const k of Object.keys(st.sold)) if (Number(k) < day() - 2) delete st.sold[k];
    sfx('coin'); toast(`集市收购 ${d.name} ×${n}（+${gain}🌰）`, d.icon);
    game.emit('market:sell', { id: g.id, n, gain });
    return gain;
  }

  // ------------------------------------------------------------------ visitors
  const VISITORS = [
    { id: 'v_mallow', name: '棉絮', title: '云游织布匠', icon: '🧶', look: { body: '#f4e3c8', belly: '#fff6e6', tuft: '#e86a8a', cheek: '#ff9ab0', hat: null, outfit: null, accessory: null }, trait: '慢热、爱絮叨，总在给大家织围巾',
      lines: ['这条围巾织了三个集市了，还差最后一圈。', '你看这线，是雾山羊的绒，软得能睡着。', '我走路很慢，但每个地方都看得很仔细。', '啾～别急着买，先摸一摸。', '针脚不齐也没关系，暖和就好。', '路上遇到一只不肯让路的蜗牛，我陪它走了半天。', '你的羽毛颜色真好看，我想用它配一条线。', '集市的味道，是栗子、泥土和一点点风。', '下次来也许我会带来橘色的线。'],
      stock: [['mk_windchime', 140], ['mk_kite', 110], ['mk_stamp', 70]], favour: { want: ['crop', 3], text: '我的染锅还缺几样新鲜的作物当染料，能给我 3 个吗？', reward: ['mk_lantern', 1, 60] } },
    { id: 'v_pepper', name: '胡椒', title: '行脚厨师', icon: '🧂', look: { body: '#e9a35a', belly: '#ffe3b8', tuft: '#d33a2c', cheek: '#ff8a6a', hat: null, outfit: null, accessory: null }, trait: '嗓门大、爱吹牛，菜却是真的好吃',
      lines: ['闻到没？这是我祖传的辣酱味儿！', '我翻过七座山，就为了找一口最脆的葱。', '做菜这件事，火候占一半，心情占另一半。', '尝尝！不好吃不要钱——好吃也要钱，哈哈。', '我的锅比我的年纪还大。', '谷里的食材真新鲜，我都想留下来开个小摊。', '有人问我秘诀，我说：多放爱，少放盐。', '别看我嗓门大，我切菜的时候可安静了。', '下回再来，教你一道只要三种食材的汤。'],
      stock: [['mk_recipe_moss', 90], ['mk_tea', 80], ['mk_recipe_dew', 90]], favour: { want: ['food', 1], text: '我想尝尝本地的点心，给我一份吧，我拿稀罕货跟你换！', reward: ['mk_musicbox', 1, 80] } },
    { id: 'v_drizzle', name: '细雨', title: '潮汐观察员', icon: '🌊', look: { body: '#9ccbe6', belly: '#e8f6ff', tuft: '#2b6cb0', cheek: '#9fd6ff', hat: null, outfit: null, accessory: null }, trait: '安静、爱观察，总盯着水面发呆',
      lines: ['今天的潮水比昨天晚了十一分钟。', '……嘘，听，那是海在换气。', '我记录了四百三十七次日落，没有一次相同。', '鱼是不会骗人的，它们只是不爱说话。', '你有没有觉得，雨前的风是蓝色的？', '我这里有些小玩意，是潮水送来的。', '沙滩上的脚印，三小时就会被抹平。', '愿意陪我坐一会儿吗？不说话也行。', '再见，愿你的网总是沉甸甸的。'],
      stock: [['mk_shellhorn', 130], ['mk_map', 90], ['mk_compass', 170]], favour: { want: ['fish', 1], text: '我想对照一下谷里的鱼，能借我看一条吗？看完不还……对不起，是买下，我付钱。', reward: ['mk_shellhorn', 1, 100] } },
    { id: 'v_tinker', name: '螺丝', title: '修修补补老啾', icon: '🔧', look: { body: '#b8b8c4', belly: '#f0f0f6', tuft: '#555a70', cheek: '#e0b0b0', hat: null, outfit: null, accessory: null }, trait: '嘴硬心软，永远在捣鼓小机关',
      lines: ['别碰！……好吧，碰一下可以。', '这个发条我调了三天，一次就响了。', '东西坏了不是垃圾，是等着被修好的朋友。', '我的口袋里有 41 种螺丝，没有一种用得上。', '嗯？你说它丑？这叫“朴素的功能美”。', '以前我有个徒弟，现在他比我修得还好。', '拿着，这个送你——不对，是卖给你，半价。', '手艺这东西，越用越亮。', '下次带个坏掉的东西来，我免费帮你看。'],
      stock: [['mk_musicbox', 200], ['mk_compass', 150], ['mk_lantern', 120]], favour: { want: ['ore', 2], text: '我缺两块好矿石做零件，你要是有，我拿宝贝换。', reward: ['mk_compass', 1, 90] } },
    { id: 'v_bramble', name: '荆棘', title: '采蜜游医', icon: '🍯', look: { body: '#d9b64a', belly: '#fff0b0', tuft: '#6b3f1e', cheek: '#ffb070', hat: null, outfit: null, accessory: null }, trait: '温柔、啰嗦，见谁都劝多喝水',
      lines: ['脸色不太好哦，今天有喝够水吗？', '蜂蜜加温水，比什么药都管用。', '我的药箱里一半是糖，另一半是故事。', '睡眠、散步、好心情，三样齐了病就少了。', '别担心，大多数小毛病，睡一觉就好了。', '这味草药苦，但闻起来像下雨后的草地。', '我见过最固执的病人是一棵老树。', '哎呀，你的羽毛有点乱，来，我帮你捋捋。', '保重，下次来我带新熬的蜜。'],
      stock: [['mk_inkpot', 120], ['mk_tea', 70], ['mk_recipe_dew', 80]], favour: { want: ['forage', 2], text: '我配药还缺些野外的小东西，能帮我找 2 样吗？', reward: ['mk_inkpot', 1, 70] } },
    { id: 'v_fennel', name: '茴香', title: '星空画家', icon: '🎨', look: { body: '#6b5fb5', belly: '#d8d0ff', tuft: '#ffd54a', cheek: '#ff9ad0', hat: null, outfit: null, accessory: null }, trait: '梦幻、迷糊，常忘了自己刚说到哪',
      lines: ['我画的不是星星，是星星让我看到的东西。', '咦，我刚才要说什么来着？', '颜料用完了，就用夜空调一点。', '你看那朵云，像不像一只打哈欠的鲸？', '我在每个镇子都留一幅小画，藏在你想不到的地方。', '画不好的时候，我就去睡觉，梦里会补完。', '蓝色有一百种，我只认识九十七种。', '等一下，别动——你的侧脸很适合入画。', '再会，记得抬头看看。'],
      stock: [['mk_lantern', 130], ['mk_inkpot', 110], ['mk_map', 80]], favour: { want: ['crop', 2], text: '我想把作物的颜色画进画里，借我两个当模特吧。', reward: ['mk_windchime', 1, 70] } },
    { id: 'v_cobble', name: '圆石', title: '背着家走的龟啾', icon: '🐢', look: { body: '#7fb069', belly: '#e6f5d0', tuft: '#3d6b2f', cheek: '#d0e890', hat: null, outfit: null, accessory: null }, trait: '沉稳、爱讲古，说话慢半拍',
      lines: ['慢慢来，比较快。', '我的背包里装着三十年的路。', '年轻的时候我也想跑，后来发现看风景更值。', '这个小盒子，是在一座废弃的桥下捡到的。', '你知道吗，最甜的果子总是长在最高的枝上。', '嗯……让我想想……对，是第四个冬天。', '路过的地方，我都会种下一颗种子。', '集市真热闹，让我想起年轻时的自己。', '我先走啦，趁天还没黑。'],
      stock: [['mk_map', 100], ['mk_stamp', 60], ['mk_shellhorn', 140]], favour: { want: ['crop', 1], text: '走了一路有点饿，能给我一个新鲜的作物吗？', reward: ['mk_stamp', 2, 40] } },
  ];
  const VBY = Object.fromEntries(VISITORS.map((v) => [v.id, v]));
  const OUT_SCENES = ['town', 'farm', 'forest', 'beach'];

  // visitor schedule: one visit per 3-day block, on a hashed day of the block
  function visitOf(d) {
    if (d < 2) return null;
    const blk = Math.floor((d - 2) / 3), off = Math.floor(hash('vd' + blk) * 3);
    if ((d - 2) % 3 !== off) return null;
    const vi = Math.floor(hash('vv' + blk) * VISITORS.length);
    const v = VISITORS[vi];
    const scs = OUT_SCENES.filter((s) => game.scenes?.[s]?.spots && Object.keys(game.scenes[s].spots).length);
    if (!scs.length) return null;
    const sid = scs[Math.floor(hash('vs' + blk) * scs.length)];
    const keys = Object.keys(game.scenes[sid].spots);
    const key = keys[Math.floor(hash('vk' + blk) * keys.length)];
    const stockSel = shuffle(v.stock.slice(), 'st' + blk).slice(0, 2).map((s) => ({ id: s[0], price: s[1] }));
    // rare seed (only when crop really exists)
    const seeds = (game.items?.all?.() || []).filter((x) => x.cat === 'seed' && x.buy && game.items.get('crop_' + x.id.replace('seed_', ''))).sort((a, b) => b.buy - a.buy);
    if (seeds.length && hash('vr' + blk) < 0.6) { const sd = seeds[Math.min(seeds.length - 1, Math.floor(hash('vq' + blk) * 2))]; stockSel.push({ id: sd.id, price: Math.round(sd.buy * 1.6), n: 3, rare: true }); }
    return { day: d, vid: v.id, scene: sid, spot: key, stock: stockSel, favour: hash('vf' + blk) < 0.6 };
  }
  function shuffle(a, salt) { return a.map((x, i) => [hash(salt + i), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]); }

  let visitorEnt = null;
  function drawChirpFallback(ctx, x, y, look, bob) {
    ctx.fillStyle = look.body; ctx.beginPath(); ctx.ellipse(x, y - 14 + bob, 13, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look.belly; ctx.beginPath(); ctx.ellipse(x, y - 10 + bob, 8, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = look.tuft; ctx.beginPath(); ctx.ellipse(x, y - 30 + bob, 4, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(x - 6, y - 20 + bob, 3, 4); ctx.fillRect(x + 3, y - 20 + bob, 3, 4);
    ctx.fillStyle = look.cheek; ctx.beginPath(); ctx.arc(x - 9, y - 14 + bob, 3, 0, 7); ctx.arc(x + 9, y - 14 + bob, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#f0a020'; ctx.beginPath(); ctx.moveTo(x - 3, y - 17 + bob); ctx.lineTo(x + 3, y - 17 + bob); ctx.lineTo(x, y - 12 + bob); ctx.fill();
  }
  function spawnVisitor() {
    if (visitorEnt) { game.removeEntity(visitorEnt.id); visitorEnt = null; }
    const v = visitOf(day()); if (!v) return;
    const sc = game.scenes[v.scene]; const sp = sc?.spots?.[v.spot]; if (!sp) return;
    const V = VBY[v.vid];
    const ent = {
      id: 'market_visitor', scene: v.scene, x: sp.x + 28, y: sp.y + 6, w: 18, h: 10, solid: true, radius: 52, prompt: `和${V.name}聊聊`,
      interact: () => talkVisitor(v),
      draw(ctx, t) {
        const bob = Math.sin(t * 3 + 1) * 1.2;
        game.art?.drawShadow?.(ctx, ent.x, ent.y, 14);
        if (game.art?.drawChirp) game.art.drawChirp(ctx, ent.x, ent.y, V.look, { dir: 'down', frame: 0, scale: 1 });
        else drawChirpFallback(ctx, ent.x, ent.y, V.look, bob);
        // travelling pack
        ctx.fillStyle = '#a0643a'; ctx.fillRect(ent.x + 10, ent.y - 26 + bob, 11, 15); ctx.fillStyle = '#7a4524'; ctx.fillRect(ent.x + 10, ent.y - 26 + bob, 11, 3);
        ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(V.icon, ent.x, ent.y - 46 + bob);
        ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = 'bold 10px sans-serif'; const w = ctx.measureText(V.title).width + 8;
        ctx.fillRect(ent.x - w / 2, ent.y + 5, w, 13); ctx.fillStyle = '#6a4a2a'; ctx.fillText(V.title, ent.x, ent.y + 15);
      },
    };
    visitorEnt = ent; game.addEntity(ent);
    const sname = sc.name || v.scene;
    toast(`旅人「${V.name}」今天来到了${sname}，只停留一天！`, V.icon);
  }
  function met(V) {
    const m = (st.met[V.id] ||= { n: 0, first: day(), last: day() });
    if (m.last !== day() || m.n === 0) { m.n += 1; m.last = day(); }
    return m;
  }
  const have = (id) => game.inv.count(id);
  const favourCountItems = (cat) => (game.inv.list?.() || []).filter((e) => e.def?.cat === cat && e.count > 0);

  async function talkVisitor(v) {
    const V = VBY[v.vid]; met(V); game.emit('market:visitor', { id: V.id });
    sfx('chirp');
    const fresh = st.met[V.id].n === 1;
    const line = fresh ? `初次见面，我是${V.name}，${V.title}。` : V.lines[Math.floor(Math.random() * V.lines.length)];
    const choices = [{ label: '🛍️ 看看货', value: 'shop' }];
    const fav = v.favour && !st.favour[v.day + ':' + V.id] ? V.favour : null;
    if (fav) choices.push({ label: '🤝 帮个小忙', value: 'fav' });
    choices.push({ label: '💬 闲聊', value: 'chat' }, { label: '再见', value: 'bye' });
    const r = await game.ui?.dialog?.({ speaker: `${V.name}（${V.title}）`, portrait: V.icon, text: line, choices });
    if (r === 'shop') openVisitorShop(v);
    else if (r === 'chat') { await game.ui?.dialog?.({ speaker: V.name, portrait: V.icon, lines: shuffle(V.lines.slice(), 'chat' + Date.now()).slice(0, 3) }); }
    else if (r === 'fav') await doFavour(v, V);
  }
  async function doFavour(v, V) {
    const [cat, n] = V.favour.want; const f = V.favour;
    const names = { crop: '作物', food: '食物', fish: '鱼', ore: '矿石', forage: '野外采集物' };
    const ok = await game.ui?.confirm?.(`${V.name}：${f.text}\n（交出 ${n} 个${names[cat] || cat}，换 ${game.items.get(f.reward[0])?.name} ×${f.reward[1]} 和 ${f.reward[2]}🌰）`);
    if (!ok) return;
    // consume the cheapest items of that category
    const pool = favourCountItems(cat).sort((a, b) => (a.def.sell || 0) - (b.def.sell || 0));
    const total = pool.reduce((s, e) => s + e.count, 0);
    if (total < n) { toast(`你的背包里${names[cat] || cat}不够哦`, '🎒'); sfx('fail'); return; }
    let need = n;
    for (const e of pool) { const k = Math.min(need, e.count); game.inv.remove(e.id, k); need -= k; if (!need) break; }
    st.favour[v.day + ':' + V.id] = true;
    game.inv.add(f.reward[0], f.reward[1]); game.coins.add(f.reward[2]); game.addXp?.(15);
    sfx('success'); toast(`${V.name}送上 ${game.items.get(f.reward[0])?.name} 和 ${f.reward[2]}🌰`, '🤝');
    game.emit('market:favour', { id: V.id });
    await game.ui?.dialog?.({ speaker: V.name, portrait: V.icon, text: '太感谢啦！下次路过，我还会来找你的。' });
  }
  function openVisitorShop(v) {
    const V = VBY[v.vid];
    game.ui?.openPanel?.({ id: 'market_visitor', title: `${V.icon} ${V.name}的行囊`, width: 460, render: function render(body, panel) {
      body.innerHTML = '';
      body.append(el('div', 'cv-muted', `${V.title} · 今天只在这里。${V.trait}`));
      const list = el('div', 'mk-list');
      for (const s of v.stock) {
        const d = game.items.get(s.id); if (!d) continue;
        const key = v.day + ':' + V.id + ':' + s.id; const lim = s.n || 1; const done = st.bought[key] || 0;
        const row = el('div', 'mk-row');
        row.append(el('div', 'mk-ico', d.icon), (() => { const i = el('div', 'mk-info'); i.append(el('b', '', d.name + (s.rare ? ' · 稀有种子' : '') + (s.n ? ` ×${s.n}` : '')), el('div', 'cv-muted', d.desc || '')); return i; })());
        const left = lim - done;
        row.append(btn(left > 0 ? `${s.price}🌰` : '已售罄', () => {
          if (left <= 0) return;
          if (!game.coins.spend(s.price)) { toast('松果不够啦', '🌰'); sfx('fail'); return; }
          game.inv.add(s.id, s.n || 1); st.bought[key] = done + 1; sfx('coin'); toast(`买下 ${d.name}`, d.icon);
          game.emit('market:buy', { id: s.id, n: s.n || 1, cost: s.price }); panel.refresh?.() || (render(body, panel));
        }, 'cv-btn primary'));
        if (left <= 0) row.lastChild.disabled = true;
        list.append(row);
      }
      body.append(list);
    } });
  }
  function openVisitorLog() {
    game.ui?.openPanel?.({ id: 'market_log', title: '📖 旅人手记', width: 460, render(body) {
      body.innerHTML = '';
      const n = Object.keys(st.met).length;
      body.append(el('div', 'cv-muted', `已结识 ${n} / ${VISITORS.length} 位旅人`));
      const list = el('div', 'mk-list');
      for (const V of VISITORS) {
        const m = st.met[V.id]; const row = el('div', 'mk-row' + (m ? '' : ' dim'));
        row.append(el('div', 'mk-ico', m ? V.icon : '❔'));
        const i = el('div', 'mk-info');
        i.append(el('b', '', m ? `${V.name} · ${V.title}` : '？？？'), el('div', 'cv-muted', m ? `${V.trait}｜见过 ${m.n} 次，最近第 ${m.last} 天` : '还没遇见过的旅人'));
        row.append(i); list.append(row);
      }
      body.append(list);
      const nx = nextVisit(); if (nx) body.append(el('div', 'cv-muted', `下一位旅人预计第 ${nx} 天出现。`));
    } });
  }
  function nextVisit() { for (let d = day() + 1; d < day() + 8; d++) if (visitOf(d)) return d; return null; }

  // ------------------------------------------------------------------ market panel + chart
  function drawChart(cv, gi) {
    const c = cv.getContext('2d'); const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fff8e6'); bg.addColorStop(1, '#f6e6c4');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const g = goods[gi]; const d0 = day();
    const days = []; for (let i = 6; i >= 0; i--) days.push(d0 - i);
    const pr = days.map((d) => priceAt(gi, d));
    // also forecast ghost (tomorrow) not shown: deterministic but a hint is fair → show 1 day ahead dotted
    const lo = Math.min(...pr, g.base * 0.7), hi = Math.max(...pr, g.base * 1.35);
    const L = 40, R = W - 14, Tp = 24, B = H - 30;
    const X = (i) => L + (R - L) * (i / 6), Y = (p) => B - (B - Tp) * ((p - lo) / (hi - lo));
    c.font = '10px sans-serif'; c.textAlign = 'right'; c.strokeStyle = 'rgba(120,90,50,.18)'; c.fillStyle = '#8a6a40';
    for (let k = 0; k <= 4; k++) { const p = lo + (hi - lo) * (k / 4), y = Y(p); c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke(); c.fillText(Math.round(p), L - 5, y + 3); }
    // base line
    c.setLineDash([4, 4]); c.strokeStyle = '#4caf7a'; c.beginPath(); c.moveTo(L, Y(g.base)); c.lineTo(R, Y(g.base)); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#4caf7a'; c.textAlign = 'left'; c.fillText('收购站价', L + 3, Y(g.base) - 3);
    // area + line
    c.beginPath(); c.moveTo(X(0), B); pr.forEach((p, i) => c.lineTo(X(i), Y(p))); c.lineTo(X(6), B); c.closePath();
    const ar = c.createLinearGradient(0, Tp, 0, B); ar.addColorStop(0, 'rgba(240,138,48,.35)'); ar.addColorStop(1, 'rgba(240,138,48,.02)'); c.fillStyle = ar; c.fill();
    c.strokeStyle = '#e8782a'; c.lineWidth = 2.5; c.lineJoin = 'round'; c.beginPath(); pr.forEach((p, i) => (i ? c.lineTo(X(i), Y(p)) : c.moveTo(X(i), Y(p)))); c.stroke(); c.lineWidth = 1;
    c.textAlign = 'center';
    pr.forEach((p, i) => {
      const nw = newsOf(days[i]); const spike = nw && nw.gi === gi;
      c.fillStyle = spike ? (nw.dir > 0 ? '#e0402a' : '#3a7ad0') : '#fff'; c.strokeStyle = '#e8782a'; c.beginPath(); c.arc(X(i), Y(p), spike ? 5 : 3.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#7a5a30'; c.fillText(i === 6 ? '今天' : `${6 - i}天前`, X(i), H - 14);
      if (i === 6 || spike) { c.fillStyle = '#5a3a18'; c.font = 'bold 11px sans-serif'; c.fillText(p, X(i), Y(p) - 9); c.font = '10px sans-serif'; }
    });
    // today's arrow vs yesterday
    const up = pr[6] >= pr[5]; c.fillStyle = up ? '#e0402a' : '#2a9a5a'; c.font = 'bold 16px sans-serif'; c.textAlign = 'right'; c.fillText(up ? '▲' : '▼', W - 10, 18);
    c.fillStyle = '#7a5a30'; c.font = '11px sans-serif'; c.textAlign = 'left'; c.fillText(`${game.items.get(g.id)?.name || g.id} · 近 7 日价格`, L, 14);
    return { pr, lo, hi };
  }
  function tipFor(gi) {
    const d0 = day(); const pr = [0, 1, 2, 3, 4, 5, 6].map((i) => priceAt(gi, d0 - 6 + i));
    const cur = pr[6], avg = pr.reduce((a, b) => a + b, 0) / 7, mx = Math.max(...pr), mn = Math.min(...pr);
    if (cur >= mx) return '💡 今天是近一周的最高价，适合出手！';
    if (cur <= mn) return '💡 今天是近一周的最低价，不如囤着等涨。';
    if (cur > avg * 1.08) return '💡 价格高于一周均价，可以多卖一些。';
    if (cur < avg * 0.92) return '💡 价格低于一周均价，留着也许更划算。';
    return '💡 价格平稳，按需出售即可。';
  }

  let sel = 0;
  function openMarket() {
    if (!goods.length) pickGoods();
    if (!goods.length) { toast('集市今天没有货……', '🧺'); return; }
    game.ui?.openPanel?.({ id: 'market', title: '🧺 周市摊位', width: 640, render: function render(body, panel) {
      body.innerHTML = '';
      const nw = newsOf(day());
      const notice = el('div', 'mk-notice', nw ? `📢 今日公告：${nw.text}` : '📢 今日公告：行情平稳，没有特别的消息。'); body.append(notice);
      const top = el('div', 'mk-top');
      const left = el('div', 'mk-goods');
      const right = el('div', 'mk-right');
      const cv = el('canvas', 'mk-chart'); cv.width = 360; cv.height = 190;
      const info = el('div', 'mk-sel');
      right.append(cv, info);
      goods.forEach((g, i) => {
        const d = game.items.get(g.id); if (!d) return;
        const p = priceAt(i, day()), y = priceAt(i, day() - 1);
        const row = el('div', 'mk-g' + (i === sel ? ' on' : ''));
        const sp = newsOf(day()); const flag = sp && sp.gi === i ? (sp.dir > 0 ? ' 🔥' : ' 💤') : '';
        row.append(el('span', 'mk-gi', d.icon), el('span', 'mk-gn', d.name + flag), el('span', 'mk-gp', `${p}🌰 `), el('span', p >= y ? 'mk-up' : 'mk-dn', p >= y ? '▲' : '▼'), el('span', 'cv-muted', ` ×${game.inv.count(g.id)}`));
        row.onclick = () => { sel = i; render(body, panel); };
        left.append(row);
      });
      top.append(left, right); body.append(top);
      drawChart(cv, sel);
      const g = goods[sel], d = game.items.get(g.id);
      const room = Math.max(0, cap() - soldToday(g.id)), hv = game.inv.count(g.id), p = priceAt(sel, day());
      info.append(el('div', 'mk-tip', tipFor(sel)),
        el('div', 'cv-muted', `收购站价 ${g.base}🌰 · 今日收购名额 ${room}/${cap()} · 背包 ${hv}`));
      const acts = el('div', 'cv-row');
      for (const n of [1, 5, 'max']) {
        const k = n === 'max' ? Math.min(room, hv) : n;
        acts.append(btn(n === 'max' ? `全部卖出(${k})` : `卖 ${n}`, () => { if (sellGood(sel, k)) render(body, panel); }, 'cv-btn' + (n === 'max' ? ' primary' : '')));
      }
      info.append(acts);
      // cellar
      const cel = el('div', 'mk-cellar');
      const nxt = CELLAR[st.cellar];
      cel.append(el('span', '', `🏚️ 储藏窖 Lv.${st.cellar}（每种货每日可售 ${cap()} 件）`));
      if (nxt) cel.append(btn(`升级「${nxt.name}」${nxt.cost}🌰`, () => {
        if (!game.coins.spend(nxt.cost)) { toast('松果不够啦', '🌰'); sfx('fail'); return; }
        st.cellar++; sfx('success'); toast(`储藏窖升级为「${nxt.name}」，收购名额提升！`, '🏚️'); render(body, panel);
      }));
      else cel.append(el('span', 'cv-muted', ' 已满级'));
      body.append(cel);
      body.append(el('div', 'cv-muted', `今日 / 往日价格由商队行情决定，周期约一周；遇到公告里的好消息就是出手时机。每日收购有名额，卖完请明天再来。`));
    } });
  }

  // ------------------------------------------------------------------ capsule machine
  function rollPrize() {
    st.pity++; st.pulls++;
    let r = hash('cap' + st.pulls + ':' + day() + ':' + Math.random());
    let rar = 0; let acc = 0;
    for (let i = 0; i < 4; i++) { acc += ODDS[i]; if (r < acc) { rar = i; break; } rar = 3; }
    if (st.pity >= PITY_AT && rar < 2) rar = 2;
    if (rar >= 2) st.pity = 0;
    const pool = PRIZE.filter((p) => p.rar === rar);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function pullCapsule() {
    if (!game.coins.spend(CAP_COST)) { toast('松果不够啦', '🌰'); sfx('fail'); return null; }
    const p = rollPrize(); let dup = false;
    if (game.inv.count(p.id) > 0 || st.prizes[p.id]) { dup = true; game.inv.add('cap_token', 1); st.tokens++; }
    else game.inv.add(p.id, 1);
    st.prizes[p.id] = (st.prizes[p.id] || 0) + 1;
    sfx(p.rar >= 2 ? 'levelup' : 'success');
    game.emit('market:capsule', { id: p.id, rar: p.rar, dup });
    return { p, dup };
  }
  function openCapsule() {
    game.ui?.openPanel?.({ id: 'market_cap', title: '🎰 啾啾扭蛋机', width: 480, render: function render(body, panel) {
      body.innerHTML = '';
      const res = panel._res;
      const stage = el('div', 'mk-stage');
      if (res) { stage.append(el('div', 'mk-prize', res.p.icon), el('b', '', `${res.p.name}`), el('div', '', `【${RAR[res.p.rar]}】${res.dup ? ' · 重复！已转成 1 张兑换券 🎟️' : ' · 新收藏！'}`)); stage.style.borderColor = RAR_COL[res.p.rar]; }
      else stage.append(el('div', 'mk-prize', '🎰'), el('div', 'cv-muted', `每次 ${CAP_COST}🌰，奖品全部是装饰性纪念品。`));
      body.append(stage);
      const bar = el('div', 'cv-row');
      bar.append(btn(`转一次 ${CAP_COST}🌰`, () => { const r = pullCapsule(); if (r) { panel._res = r; render(body, panel); } }, 'cv-btn primary'));
      body.append(bar);
      body.append(el('div', 'cv-muted', `保底：连续 ${PITY_AT} 次没出「珍贵」以上，必出一件珍贵或更高。当前已 ${st.pity} 次（距保底 ${Math.max(0, PITY_AT - st.pity)} 次）。`));
      body.append(el('div', 'mk-odds', '公开概率：' + ODDS.map((o, i) => `${RAR[i]} ${Math.round(o * 100)}%`).join(' · ')));
      const tk = game.inv.count('cap_token');
      body.append(el('div', 'cv-muted', `🎟️ 兑换券 ×${tk}：可兑换任意一件奖品（每次 ${TOKEN_NEED} 张）。`));
      const grid = el('div', 'mk-prizes');
      for (const p of PRIZE) {
        const own = st.prizes[p.id] || 0; const c = el('div', 'mk-pc' + (own ? '' : ' dim')); c.style.borderColor = RAR_COL[p.rar];
        c.append(el('div', 'mk-pi', own ? p.icon : '❔'), el('div', 'mk-pn', own ? p.name : '未收集'), el('div', 'cv-muted', RAR[p.rar] + (own ? ` ×${own}` : '')));
        if (tk >= TOKEN_NEED && !game.inv.count(p.id)) {
          c.append(btn('🎟️兑换', () => { if (!game.inv.remove('cap_token', TOKEN_NEED)) return; game.inv.add(p.id, 1); st.prizes[p.id] = (st.prizes[p.id] || 0) + 1; sfx('success'); toast(`兑换了 ${p.name}`, p.icon); render(body, panel); }, 'cv-btn mk-small'));
        }
        grid.append(c);
      }
      body.append(grid);
    } });
  }

  // ------------------------------------------------------------------ entities
  function drawStall(ctx, e, t) {
    const x = e.x, y = e.y; game.art?.drawShadow?.(ctx, x, y + 2, 44);
    // counter
    ctx.fillStyle = '#9a6a3a'; ctx.fillRect(x - 40, y - 26, 80, 26); ctx.fillStyle = '#b8824a'; ctx.fillRect(x - 40, y - 26, 80, 7);
    ctx.fillStyle = '#7a4e28'; ctx.fillRect(x - 40, y - 4, 80, 4);
    // posts
    ctx.fillStyle = '#6a4220'; ctx.fillRect(x - 40, y - 62, 5, 40); ctx.fillRect(x + 35, y - 62, 5, 40);
    // awning stripes
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#fff4dc' : '#e8603c'; ctx.beginPath(); ctx.moveTo(x - 44 + i * 11, y - 70); ctx.lineTo(x - 33 + i * 11, y - 70); ctx.lineTo(x - 33 + i * 11, y - 54); ctx.arc(x - 38.5 + i * 11, y - 54, 5.5, 0, Math.PI); ctx.lineTo(x - 44 + i * 11, y - 54); ctx.fill(); }
    ctx.fillStyle = '#c4452a'; ctx.fillRect(x - 46, y - 74, 92, 5);
    // goods on the counter
    const em = ['🥕', '🍅', '🐟', '🍯', '🍉'];
    ctx.font = '15px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) ctx.fillText(em[i], x - 30 + i * 15, y - 27 + Math.sin(t * 2 + i) * 0.8);
    // sign
    ctx.fillStyle = '#fff8e0'; ctx.fillRect(x - 24, y - 52, 48, 14); ctx.strokeStyle = '#8a5a2a'; ctx.strokeRect(x - 24, y - 52, 48, 14);
    ctx.fillStyle = '#6a3a18'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('周市', x, y - 41);
    // today news pennant
    const nw = newsOf(day()); if (nw) { ctx.font = '13px sans-serif'; ctx.fillText(nw.dir > 0 ? '🔥' : '💤', x + 40, y - 78 + Math.sin(t * 3) * 2); }
  }
  function drawCapsule(ctx, e, t) {
    const x = e.x, y = e.y; game.art?.drawShadow?.(ctx, x, y + 2, 20);
    ctx.fillStyle = '#d8453a'; ctx.beginPath(); ctx.roundRect?.(x - 18, y - 30, 36, 32, 5); if (!ctx.roundRect) ctx.rect(x - 18, y - 30, 36, 32); ctx.fill();
    ctx.fillStyle = '#a82e28'; ctx.fillRect(x - 18, y - 6, 36, 8);
    // globe
    const gr = ctx.createRadialGradient(x - 6, y - 56, 2, x, y - 48, 22); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(200,230,255,.7)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y - 46, 20, 0, 7); ctx.fill(); ctx.strokeStyle = '#8fb0c8'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineWidth = 1;
    const cols = ['#ff6b6b', '#ffd23f', '#4a9de0', '#6bd06b', '#c47bf0'];
    for (let i = 0; i < 7; i++) { const a = i * 2.1 + Math.sin(t * 0.6 + i) * 0.3; ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 10, y - 42 + Math.sin(a * 1.3) * 8, 4.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x, y - 18, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#222'; ctx.fillRect(x - 6, y - 4, 12, 4);
    ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('扭蛋', x, y - 25 + 0);
  }
  function addEntities() {
    const tw = game.scenes?.town; if (!tw) return;
    const base = tw.spawn || { x: 28 * T, y: 24 * T };
    const free = (x, y) => game.findFreeSpot?.(x, y) || { x, y };
    // look for a clear plaza spot near the centre, stall + machine side by side
    let sx = base.x - 150, sy = base.y - 70;
    const tryS = [[-150, -70], [-120, -110], [150, -70], [-200, 0], [120, 60]];
    for (const [dx, dy] of tryS) {
      const a = { x: base.x + dx, y: base.y + dy }, b = { x: a.x + 84, y: a.y + 4 };
      const blocked = (p) => tw.isSolid?.(p.x, p.y) || tw.isSolid?.(p.x - 40, p.y) || tw.isSolid?.(p.x + 40, p.y) || game.isBlockedAt?.(p.x, p.y);
      if (!blocked(a) && !blocked(b)) { sx = a.x; sy = a.y; break; }
    }
    const s = free(sx, sy);
    game.addEntity({ id: 'market_stall', scene: 'town', x: s.x, y: s.y, w: 76, h: 12, solid: true, radius: 62, prompt: '逛周市', interact: openMarket, draw: (ctx, t) => drawStall(ctx, { x: s.x, y: s.y }, t) });
    const c = free(s.x + 82, s.y + 4);
    game.addEntity({ id: 'market_capsule', scene: 'town', x: c.x, y: c.y, w: 28, h: 10, solid: true, radius: 50, prompt: '玩扭蛋', interact: openCapsule, draw: (ctx, t) => drawCapsule(ctx, { x: c.x, y: c.y }, t) });
  }

  game.ui?.addStyle?.(`
.mk-top{display:flex;gap:10px;flex-wrap:wrap}.mk-goods{flex:1 1 200px;max-height:300px;overflow:auto;display:flex;flex-direction:column;gap:4px}
.mk-right{flex:1 1 360px}.mk-chart{width:100%;max-width:360px;border:2px solid #e0c890;border-radius:10px;display:block}
.mk-g{display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:8px;background:rgba(255,255,255,.55);border:2px solid transparent;cursor:pointer;font-size:13px}
.mk-g.on{border-color:#f0a020;background:#fff3c4}.mk-gn{flex:1}.mk-gi{font-size:18px}.mk-up{color:#e0402a}.mk-dn{color:#2a9a5a}
.mk-notice{background:#fff3c4;border:2px solid #f0c040;border-radius:10px;padding:6px 10px;margin-bottom:8px;font-size:13px}
.mk-tip{margin:6px 0;font-size:13px}.mk-cellar{display:flex;gap:8px;align-items:center;margin:8px 0;flex-wrap:wrap;font-size:13px}
.mk-list{display:flex;flex-direction:column;gap:6px;margin-top:8px;max-height:50vh;overflow:auto}
.mk-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:10px;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.08)}.mk-row.dim{opacity:.6}
.mk-ico{font-size:28px;width:36px;text-align:center}.mk-info{flex:1;min-width:0;font-size:13px}
.mk-stage{text-align:center;border:3px dashed #e0c890;border-radius:14px;padding:14px;margin-bottom:8px;background:rgba(255,255,255,.5)}.mk-prize{font-size:56px;line-height:1.1}
.mk-odds{font-size:12px;margin:4px 0;color:#7a5a30}.mk-prizes{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px}
.mk-pc{border:2px solid;border-radius:10px;padding:4px;text-align:center;background:rgba(255,255,255,.6);font-size:12px}.mk-pc.dim{opacity:.55}.mk-pi{font-size:26px}
.mk-small{font-size:11px;padding:1px 6px;margin-top:2px}
`);

  game.market = { open: openMarket, price: (id) => { const i = goods.findIndex((g) => g.id === id); return i < 0 ? null : priceAt(i, day()); }, openLog: openVisitorLog, openCapsule, visitors: VISITORS };

  game.registerSystem({
    id: 'market',
    init() {
      pickGoods(); addEntities();
      game.on('day:new', () => { if (!goods.length) pickGoods(); const nw = newsOf(day()); if (nw) { st.newsSeen = day(); toast(`集市公告：${nw.text}`, '📢'); } spawnVisitor(); });
      game.on('scene:enter', ({ id }) => { if (visitorEnt && id === visitorEnt.scene && st.lastHinted !== day() + id) { st.lastHinted = day() + id; } });
      spawnVisitor();
      game.ui?.addHudButton?.({ id: 'market_log', icon: '📖', label: '旅人', onClick: openVisitorLog });
    },
  });
}
