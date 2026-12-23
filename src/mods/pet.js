// 啾啾谷 — pet module: companion creatures (original species) exposed as game.pet
export default function install(game) {
  const KINDS = {
    puff:   { name: '绒绒', icon: '☁️', desc: '蓬松的云团小家伙，耳朵是两片小叶子。', colors: ['#fff4e6', '#e9f3ff', '#ffe9f1'], find: 'pet_find_feather', price: 180 },
    sprout: { name: '芽芽', icon: '🌱', desc: '头顶长着嫩芽的幼苗小兽，喜欢晒太阳。', colors: ['#a6dd72', '#8fd6a0', '#d4e98a'], find: 'pet_find_clover', price: 220 },
    pebble: { name: '石石', icon: '🪨', desc: '背着小石壳的迷你乌龟，慢吞吞但很可靠。', colors: ['#97a3ae', '#b3a58f', '#8fa7a0'], find: 'pet_find_gem', price: 260 },
  };
  const NAMES = ['团团', '糯米', '豆豆', '小满', '栗子', '米粒', '朵朵', '麦穗', '汤圆', '布丁', '芝麻', '年糕'];
  const PERSONALITIES = {
    lively: { label: '活泼', pat: ['嘿嘿，再摸摸！', '蹦蹦跳跳，好开心！', '我们去跑一圈吧！'], hungry: ['肚子咕咕叫，快投喂我！'], dirty: ['我想洗澡，水花四溅那种！'], happy: ['今天也要冲呀！'] },
    lazy:   { label: '慵懒', pat: ['呼噜……再摸一会儿。', '嗯……舒服……', '别停，继续。'], hungry: ['饿了……但是懒得动。'], dirty: ['该洗了……可是好困。'], happy: ['晒太阳最幸福了。'] },
    gentle: { label: '温柔', pat: ['谢谢你，一直陪着我。', '和你在一起很安心。', '轻轻的，好舒服。'], hungry: ['有点饿了，不着急的。'], dirty: ['身上有点脏啦。'], happy: ['今天的风很温柔呢。'] },
    curious:{ label: '好奇', pat: ['咦，你的口袋里有什么？', '那边好像有好东西！', '我们去探险吧！'], hungry: ['有什么好吃的吗？'], dirty: ['刚才钻了个小洞……'], happy: ['这个世界真有趣！'] },
  };
  const SKILLS = [
    { lv: 2, text: '寻宝：陪你走路时偶尔会捡到小物件' },
    { lv: 4, text: '丰收好运：收获与钓鱼时有机会带来额外🌰' },
    { lv: 6, text: '寻宝进阶：能找到稀有的星屑' },
    { lv: 8, text: '幸运星：额外🌰更丰厚' },
  ];
  const MAX_LV = 9, MAX_PETS = 6;
  const FOOD_IDS = { pet_biscuit: [35, 6], pet_fishsnack: [60, 14], pet_honeybun: [45, 22] };
  const EMOTES_OK = ['💕', '🎵', '✨', '😊'];

  const st = game.mod('pet', { pets: [], active: null, offered: false, lastTick: 0, lastFind: -9999, seq: 1 });
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const sfx = (n) => game.audio?.sfx?.(n);
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);

  // ---------- items ----------
  const def = (d) => { try { game.items.define(d); } catch (e) { /* ignore */ } };
  for (const [k, K] of Object.entries(KINDS)) {
    def({ id: 'pet_egg_' + k, name: K.name + '蛋', icon: '🥚', desc: K.desc + '使用后孵化出一只新伙伴。', cat: 'pet', buy: K.price, sell: null, shop: 'pet',
      use: () => { adoptFlow(k, 'pet_egg_' + k); return false; } });
  }
  def({ id: 'pet_biscuit', name: '伙伴饼干', icon: '🍪', desc: '伙伴最爱的脆饼干。饱腹 +35', cat: 'pet', buy: 12, sell: 4, shop: 'pet' });
  def({ id: 'pet_fishsnack', name: '小鱼干', icon: '🐟', desc: '香喷喷的零食。饱腹 +60，心情 +14', cat: 'pet', buy: 25, sell: 8, shop: 'pet' });
  def({ id: 'pet_honeybun', name: '蜜糖小包', icon: '🍯', desc: '甜甜的点心。饱腹 +45，心情 +22', cat: 'pet', buy: 30, sell: 10, shop: 'pet' });
  def({ id: 'pet_find_feather', name: '软绒羽毛', icon: '🪶', desc: '伙伴捡来的羽毛，摸起来很软。', cat: 'misc', buy: null, sell: 9, shop: null });
  def({ id: 'pet_find_clover', name: '四叶草', icon: '🍀', desc: '伙伴在草丛里找到的幸运草。', cat: 'misc', buy: null, sell: 11, shop: null });
  def({ id: 'pet_find_gem', name: '亮晶晶的小石', icon: '💎', desc: '伙伴从土里刨出来的闪亮小石。', cat: 'misc', buy: null, sell: 14, shop: null });
  def({ id: 'pet_find_star', name: '星屑', icon: '⭐', desc: '稀有的星屑，只有熟练的伙伴才找得到。', cat: 'misc', buy: null, sell: 45, shop: null });

  // ---------- helpers ----------
  const getPet = (id) => st.pets.find((p) => p.id === id);
  const active = () => getPet(st.active) || null;
  const stageOf = (p) => (p.level >= 6 ? 3 : p.level >= 3 ? 2 : 1);
  const xpNeed = (p) => 20 + p.level * 15;
  const stageName = (p) => ['幼年', '成长期', '成年'][stageOf(p) - 1];
  const scaleOf = (p) => [0.8, 1.0, 1.2][stageOf(p) - 1];
  const moodOf = (p) => (p.hunger + p.mood + p.clean) / 3;
  const canHelp = (p) => p && p.hunger > 15 && p.mood > 20;

  function line(p, type) {
    const P = PERSONALITIES[p.pers] || PERSONALITIES.gentle;
    return rnd(P[type] || P.pat);
  }
  function emote(e, ch, dur = 2.2) { e.emote = ch; e.emoteT = dur; }

  function addXp(p, n) {
    if (p.level >= MAX_LV) return;
    p.xp += n;
    while (p.level < MAX_LV && p.xp >= xpNeed(p)) {
      p.xp -= xpNeed(p); p.level++;
      sfx('levelup');
      toast(`${p.name} 升到了 Lv.${p.level}！`, '🎉');
      const sk = SKILLS.find((s) => s.lv === p.level);
      if (sk) toast(`新技能 · ${sk.text}`, '🐾');
      if (p.level === 3 || p.level === 6) toast(`${p.name} 长大了，变成${stageName(p)}！`, '🌟');
      if (ent && p.id === st.active) emote(ent, '🎉', 3);
    }
    if (p.level >= MAX_LV) p.xp = 0;
  }

  function adopt(kind, name, opts = {}) {
    if (!KINDS[kind]) return null;
    if (st.pets.length >= MAX_PETS) { toast('伙伴太多啦，最多养 ' + MAX_PETS + ' 只', '🐾'); return null; }
    const p = { id: 'p' + (st.seq++) + '_' + Math.floor(Math.random() * 1e4), kind, name: (name || '').trim().slice(0, 8) || rnd(NAMES),
      color: rnd(KINDS[kind].colors), pers: rnd(Object.keys(PERSONALITIES)), hunger: 80, mood: 90, clean: 90, xp: 0, level: 1, born: game.now(), cdPat: 0, cdWash: 0, cdPlay: 0 };
    st.pets.push(p);
    if (!st.active || opts.activate) setActive(p.id, true);
    game.save?.();
    sfx('success');
    toast(`${p.name} 加入了你的家！`, '🥚');
    game.emit('pet:adopt', { id: p.id, kind });
    refreshPanel();
    return p;
  }

  function setActive(id, quiet) {
    const p = getPet(id); if (!p) return;
    st.active = id;
    rehome();
    if (!quiet) { toast(`${p.name} 现在跟着你`, '🐾'); sfx('pop'); }
    game.save?.();
    refreshPanel();
  }

  // ---------- drawing ----------
  function ell(ctx, x, y, rx, ry, fill, rot = 0) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill(); }
  function fallbackPet(ctx, kind, color, frame, left) {
    const b = Math.sin(frame * 0.9) * 0.8;
    ctx.save();
    if (left) ctx.scale(-1, 1);
    if (kind === 'puff') {
      ell(ctx, -9, -24 + b, 4, 8, '#7ccf7a', -0.5); ell(ctx, 9, -24 + b, 4, 8, '#7ccf7a', 0.5);
      for (const [dx, dy, r] of [[-9, -12, 8], [9, -12, 8], [0, -17, 10], [-4, -7, 8], [5, -7, 8]]) ell(ctx, dx, dy + b, r, r, color);
      ell(ctx, 0, -12 + b, 12, 10, color);
      ell(ctx, -4.5, -13 + b, 1.8, 2.4, '#3a2f3a'); ell(ctx, 4.5, -13 + b, 1.8, 2.4, '#3a2f3a');
      ell(ctx, -8, -9 + b, 2.4, 1.6, 'rgba(255,140,150,.6)'); ell(ctx, 8, -9 + b, 2.4, 1.6, 'rgba(255,140,150,.6)');
    } else if (kind === 'sprout') {
      ctx.strokeStyle = '#4f9a3c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -20 + b); ctx.quadraticCurveTo(1, -26, 0, -29 + b); ctx.stroke();
      ell(ctx, -5, -29 + b, 5, 2.8, '#6fc653', -0.4); ell(ctx, 5, -29 + b, 5, 2.8, '#6fc653', 0.4);
      ell(ctx, -6, 0, 3.5, 2.2, '#7bb85c'); ell(ctx, 6, 0, 3.5, 2.2, '#7bb85c');
      ell(ctx, 0, -10 + b, 11, 10.5, color);
      ell(ctx, -4, -11 + b, 1.8, 2.4, '#2f3b2a'); ell(ctx, 4, -11 + b, 1.8, 2.4, '#2f3b2a');
      ell(ctx, 0, -7 + b, 1.6, 1, '#3f6a30');
    } else {
      ell(ctx, -8, -1, 3, 2, '#8a7a66'); ell(ctx, 8, -1, 3, 2, '#8a7a66');
      ell(ctx, 11, -9 + b, 5, 4.5, '#c9b99a'); ell(ctx, 13, -10 + b, 1.2, 1.5, '#2d2a2a');
      ell(ctx, -1, -10, 12, 9.5, color);
      ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(6, -10); ctx.moveTo(-1, -19); ctx.lineTo(-1, -2); ctx.stroke();
      ell(ctx, -4, -14, 3, 1.6, 'rgba(255,255,255,.35)');
    }
    ctx.restore();
  }
  function drawPetAt(ctx, x, y, p, o = {}) {
    const stage = stageOf(p), sc = (o.scale || 1) * scaleOf(p);
    const frame = o.frame || 0, left = o.dir === 'left';
    let done = false;
    if (game.art?.drawPet) {
      try {
        ctx.save();
        if (left) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
        game.art.drawPet(ctx, x, y, p.kind, { frame, scale: sc, color: p.color, dir: o.dir, stage });
        ctx.restore(); done = true;
      } catch (e) { try { ctx.restore(); } catch (e2) { /* ignore */ } }
    }
    if (!done) { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); fallbackPet(ctx, p.kind, p.color, frame, left); ctx.restore(); }
    // growth accents
    const top = y - 30 * sc;
    if (stage >= 2) { ctx.font = Math.round(9 * sc + 3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🎀', x + (left ? 7 : -7) * sc, y - 10 * sc); }
    if (stage >= 3) {
      const tw = Math.sin(frame * 0.7) * 0.5 + 0.5;
      ctx.globalAlpha = 0.6 + 0.4 * tw; ctx.font = Math.round(9 * sc + 3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✨', x + 11 * sc, top + 6 * sc); ctx.globalAlpha = 1;
    }
  }
  function shadow(ctx, x, y, r) {
    if (game.art?.drawShadow) { game.art.drawShadow(ctx, x, y, r); return; }
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }

  // ---------- follower entity ----------
  let ent = null;
  function makeEntity() {
    ent = {
      id: 'pet_follower', scene: game.state?.player?.scene || 'town', x: 0, y: 0, w: 14, h: 8, solid: false, radius: 0, prompt: '摸摸',
      dir: 'right', moving: false, bob: 0, emote: null, emoteT: 0, idleT: 0, nextEmote: 6, hop: 0,
      interact() { const p = active(); if (p) pat(p); },
      update(dt) { followStep(dt); },
      draw(ctx, t) {
        const p = active(); if (!p) return;
        const sc = scaleOf(p);
        const hopY = this.hop > 0 ? Math.sin((1 - this.hop) * Math.PI) * 9 : 0;
        const bobY = this.moving ? Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2.2) * 0.8;
        shadow(ctx, this.x, this.y, 9 * sc * (1 - hopY * 0.02));
        drawPetAt(ctx, this.x, this.y - bobY - hopY, p, { frame: Math.floor(t * 7), dir: this.dir === 'left' ? 'left' : 'right' });
        if (this.emote && this.emoteT > 0) {
          const a = Math.min(1, this.emoteT * 2);
          ctx.globalAlpha = a; ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(this.emote, this.x + 4, this.y - 36 * sc - bobY - (2.2 - Math.min(2.2, this.emoteT)) * 2);
          ctx.globalAlpha = 1;
        }
      },
    };
    game.addEntity(ent);
  }
  function rehome() {
    if (!ent) return;
    ent.scene = game.state?.player?.scene || game.scene?.id || ent.scene;
    const pl = game.player;
    if (pl) { ent.x = pl.x - 20; ent.y = pl.y + 4; }
  }
  function followStep(dt) {
    const p = active(), pl = game.player;
    if (!p || !pl) { ent.radius = 0; return; }
    ent.radius = 36;
    if (ent.scene !== (game.scene?.id || ent.scene)) rehome();
    const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[pl.dir] || [0, 1];
    const tx = pl.x - D[0] * 26 + (D[1] ? 14 : 0), ty = pl.y - D[1] * 20 + 4;
    let dx = tx - ent.x, dy = ty - ent.y; const dist = Math.hypot(dx, dy);
    if (dist > 280) { ent.x = tx; ent.y = ty; return; }
    ent.moving = false;
    if (dist > 10) {
      const sp = Math.min((pl.speed || 110) * 1.2, dist * 4 + 24) * (p.hunger < 15 ? 0.7 : 1);
      const mx = (dx / dist) * sp * dt, my = (dy / dist) * sp * dt;
      const sc = game.scene;
      const blocked = (x, y) => sc?.isSolid?.(x, y);
      if (!blocked(ent.x + mx, ent.y + my)) { ent.x += mx; ent.y += my; ent.moving = true; }
      else if (!blocked(ent.x + mx, ent.y)) { ent.x += mx; ent.moving = true; }
      else if (!blocked(ent.x, ent.y + my)) { ent.y += my; ent.moving = true; }
      else if (dist > 90) { ent.x = tx; ent.y = ty; }
      if (Math.abs(dx) > 2) ent.dir = dx < 0 ? 'left' : 'right';
    }
    if (ent.hop > 0) ent.hop = Math.max(0, ent.hop - dt * 2.2);
    if (ent.emoteT > 0) ent.emoteT -= dt;
    // idle behaviour
    if (!ent.moving) {
      ent.idleT += dt;
      if (ent.idleT > 3.5 + (p.pers === 'lazy' ? 4 : 0) && ent.hop <= 0 && p.pers !== 'lazy') { ent.hop = 1; ent.idleT = 0; }
      if (ent.idleT > 7 && p.pers === 'lazy' && ent.emoteT <= 0) { emote(ent, '💤', 3); ent.idleT = 0; }
    } else ent.idleT = 0;
    ent.nextEmote -= dt;
    if (ent.nextEmote <= 0) {
      ent.nextEmote = 9 + Math.random() * 10;
      if (ent.emoteT <= 0) emote(ent, p.hunger < 25 ? '🍖' : p.clean < 25 ? '🫧' : p.mood < 30 ? '😢' : rnd(EMOTES_OK));
    }
  }

  // ---------- needs ----------
  const RATE = { hunger: 0.025, mood: 0.016, clean: 0.015 };
  function decay(dm, away) {
    const floor = away ? 15 : 0;
    for (const p of st.pets) {
      p.hunger = Math.max(Math.min(p.hunger, floor), p.hunger - RATE.hunger * dm);
      p.clean = Math.max(Math.min(p.clean, floor), p.clean - RATE.clean * dm);
      const extra = (p.hunger < 20 ? 0.01 : 0) + (p.clean < 20 ? 0.008 : 0);
      p.mood = Math.max(Math.min(p.mood, floor), p.mood - (RATE.mood + extra) * dm);
    }
  }
  let tickAcc = 0;
  function tick() {
    const now = game.now();
    if (!st.lastTick) st.lastTick = now;
    const dm = now - st.lastTick;
    if (dm > 0) {
      decay(Math.min(dm, 2880), dm > 20);
      st.lastTick = now;
    } else if (dm < 0) st.lastTick = now;
  }

  // ---------- care actions ----------
  function pat(p) {
    p = p || active(); if (!p) return;
    const now = game.now();
    sfx('chirp');
    if (ent && p.id === st.active) { emote(ent, '💕'); ent.hop = 1; }
    const msg = p.hunger < 25 ? line(p, 'hungry') : p.clean < 25 ? line(p, 'dirty') : (p.mood > 70 && Math.random() < 0.4 ? line(p, 'happy') : line(p, 'pat'));
    toast(`${p.name}：${msg}`, KINDS[p.kind].icon);
    if (now >= (p.cdPat || 0)) { p.mood = clamp(p.mood + 6, 0, 100); addXp(p, 2); p.cdPat = now + 10; }
    refreshPanel();
  }
  function foodValue(id) {
    if (FOOD_IDS[id]) return { hunger: FOOD_IDS[id][0], mood: FOOD_IDS[id][1] };
    const d = game.items.get(id); if (!d) return null;
    if (id.startsWith('pet_egg_') || d.cat === 'pet' && !FOOD_IDS[id]) return null;
    if (d.cat === 'food') return { hunger: clamp(18 + (d.sell || 10) * 0.4, 18, 50), mood: 8 };
    if (d.cat === 'crop') return { hunger: clamp(12 + (d.sell || 10) * 0.3, 12, 30), mood: 4 };
    return null;
  }
  function feed(itemId, p) {
    p = p || active(); if (!p) return false;
    const v = foodValue(itemId); if (!v) return false;
    if (p.hunger > 95) { toast(`${p.name} 吃得饱饱的啦`, '🍽️'); return false; }
    if (!game.inv.remove(itemId, 1)) { toast('背包里没有这个了', '🎒'); return false; }
    p.hunger = clamp(p.hunger + v.hunger, 0, 100); p.mood = clamp(p.mood + v.mood, 0, 100);
    addXp(p, 6); sfx('pop');
    if (ent && p.id === st.active) { emote(ent, '😋'); ent.hop = 1; }
    toast(`${p.name} 吃得津津有味`, game.items.get(itemId)?.icon || '🍽️');
    game.emit('pet:feed', { id: p.id, item: itemId });
    return true;
  }
  function wash(p) {
    p = p || active(); if (!p) return;
    if (p.clean > 85) { toast(`${p.name} 已经很干净啦`, '🫧'); return; }
    p.clean = 100; p.mood = clamp(p.mood + 8, 0, 100); addXp(p, 4); sfx('splash');
    if (ent && p.id === st.active) emote(ent, '🫧', 3);
    toast(`${p.name} 洗得香喷喷`, '🛁');
    refreshPanel();
  }
  function finishPlay(p, score) {
    const gain = clamp(10 + score * 4, 10, 45);
    p.mood = clamp(p.mood + gain, 0, 100); p.hunger = clamp(p.hunger - 4, 0, 100);
    addXp(p, 5 + Math.min(score, 8)); sfx('success');
    if (ent && p.id === st.active) { emote(ent, '🎉', 3); ent.hop = 1; }
    toast(`和 ${p.name} 玩得很开心！心情 +${gain}`, '🎾');
    game.emit('pet:play', { id: p.id, score });
  }

  // ---------- helper skills ----------
  let lastX = null, lastY = null, walked = 0;
  function walkSkill() {
    const p = active(), pl = game.player;
    if (!p || !pl) return;
    if (lastX == null) { lastX = pl.x; lastY = pl.y; return; }
    const d = Math.hypot(pl.x - lastX, pl.y - lastY);
    lastX = pl.x; lastY = pl.y;
    if (d > 60) return; // teleport / scene change
    walked += d;
    if (walked < 500) return;
    walked = 0;
    if (p.level < 2 || !canHelp(p) || game.now() - st.lastFind < 25) return;
    if (Math.random() > 0.45 + p.level * 0.03) return;
    st.lastFind = game.now();
    let id = KINDS[p.kind].find;
    if (p.level >= 6 && Math.random() < 0.12) id = 'pet_find_star';
    if (Math.random() < 0.3) { const n = 1 + Math.floor(p.level / 3); game.coins?.add?.(n); toast(`${p.name} 叼来了 ${n} 个🌰`, '🐾'); }
    else { game.inv.add(id, 1); toast(`${p.name} 找到了 ${game.items.get(id)?.name || '小东西'}！`, game.items.get(id)?.icon || '🎁'); }
    if (ent) { emote(ent, '🎁', 3); ent.hop = 1; }
    sfx('pop'); p.mood = clamp(p.mood - 1, 0, 100); addXp(p, 1);
  }
  function luckBonus(label) {
    const p = active();
    if (!p || p.level < 4 || !canHelp(p)) return;
    if (Math.random() > 0.3 + (p.level >= 8 ? 0.15 : 0)) return;
    const n = 1 + Math.floor(p.level / 3) + (p.level >= 8 ? 2 : 0);
    game.coins?.add?.(n);
    toast(`${p.name} 的好运带来 ${n} 个🌰（${label}）`, '🍀');
    if (ent) emote(ent, '🍀', 2.5);
  }

  // ---------- adoption flow ----------
  let busy = false;
  function askName(kind) {
    return new Promise((resolve) => {
      if (!game.ui?.openPanel) { resolve(rnd(NAMES)); return; }
      let done = false;
      const fin = (v) => { if (done) return; done = true; resolve(v); };
      const K = KINDS[kind];
      game.ui.openPanel({
        id: 'pet_name', title: '给新伙伴起名字', width: 320,
        render(body, panel) {
          body.innerHTML = '';
          body.appendChild($('div', 'cv-card', `<div style="font-size:42px;text-align:center">🥚</div><p style="text-align:center">蛋壳裂开了……是一只<b>${K.name}</b>！<br><span class="cv-muted">${K.desc}</span></p>`));
          const inp = $('input'); inp.maxLength = 8; inp.placeholder = '输入名字（最多 8 字）'; inp.value = rnd(NAMES);
          inp.style.cssText = 'width:100%;box-sizing:border-box;padding:8px;margin:8px 0;border-radius:8px;border:2px solid #d9c8a8;font-size:16px;text-align:center';
          const row = $('div', 'cv-row');
          const dice = $('button', 'cv-btn', '🎲 随机'); dice.onclick = () => { inp.value = rnd(NAMES); };
          const ok = $('button', 'cv-btn primary', '就叫这个！'); ok.onclick = () => { fin(inp.value.trim() || rnd(NAMES)); panel.close(); };
          row.append(dice, ok); body.append(inp, row);
        },
        onClose() { fin(null); },
      });
    });
  }
  async function adoptFlow(kind, eggId) {
    if (busy) return;
    busy = true;
    try {
      if (st.pets.length >= MAX_PETS) { toast('伙伴太多啦，最多养 ' + MAX_PETS + ' 只', '🐾'); return; }
      const name = await askName(kind);
      if (name == null) return;
      if (eggId && !game.inv.remove(eggId, 1)) return;
      adopt(kind, name, { activate: true });
    } finally { busy = false; }
  }
  async function offerFree() {
    if (busy || st.pets.length) return null;
    busy = true;
    try {
      const v = game.ui?.dialog ? await game.ui.dialog({
        speaker: '蛋蛋铺老板', portrait: '🥚',
        text: '欢迎来到啾啾谷！送你一枚伙伴蛋，选一个你喜欢的吧。',
        choices: Object.entries(KINDS).map(([k, K]) => ({ label: `${K.icon} ${K.name}`, value: k })),
      }) : 'puff';
      const kind = KINDS[v] ? v : 'puff';
      st.offered = true;
      busy = false;
      const name = await askName(kind);
      busy = true;
      return adopt(kind, name == null ? rnd(NAMES) : name, { activate: true });
    } finally { busy = false; }
  }

  // ---------- care panel ----------
  let panelH = null, view = 'main', animTimer = null, playStop = null;
  function refreshPanel() { if (panelH && view === 'main' && panelH.body?.isConnected) renderMain(panelH.body); }
  function bar(label, v, color) {
    const r = $('div', 'cv-row'); r.style.cssText = 'align-items:center;gap:6px;margin:3px 0';
    r.innerHTML = `<span style="width:3.2em">${label}</span><div class="cv-bar" style="flex:1"><i style="width:${Math.round(v)}%;${color ? 'background:' + color : ''}"></i></div><span class="cv-muted" style="width:2.4em;text-align:right">${Math.round(v)}</span>`;
    return r;
  }
  function renderMain(body) {
    view = 'main'; clearTimers(); body.innerHTML = '';
    const p = active();
    if (!p) {
      body.appendChild($('div', 'cv-card', '<p>你还没有伙伴。</p>'));
      const b = $('button', 'cv-btn primary', '🥚 领取一枚伙伴蛋'); b.onclick = () => { offerFree(); }; body.appendChild(b);
      body.appendChild($('p', 'cv-muted', '也可以去商店的「伙伴」柜台购买伙伴蛋。'));
      return;
    }
    const top = $('div', 'cv-card'); top.style.cssText = 'display:flex;gap:12px;align-items:center';
    const cv = $('canvas'); cv.width = 96; cv.height = 90; cv.style.cssText = 'width:96px;height:90px;border-radius:10px;background:#eaf5dc;flex:none';
    const info = $('div'); info.style.flex = '1';
    info.innerHTML = `<div style="font-size:18px"><b>${p.name}</b> ${KINDS[p.kind].icon} <span class="cv-muted">Lv.${p.level} · ${stageName(p)} · ${(PERSONALITIES[p.pers] || {}).label}</span></div>`;
    const xr = $('div', 'cv-bar'); xr.innerHTML = `<i style="width:${p.level >= MAX_LV ? 100 : Math.round(p.xp / xpNeed(p) * 100)}%"></i>`; xr.style.margin = '4px 0';
    info.append(xr, $('div', 'cv-muted', p.level >= MAX_LV ? '已达到最高等级' : `经验 ${p.xp}/${xpNeed(p)}`));
    top.append(cv, info); body.appendChild(top);
    const cx = cv.getContext('2d'); let fr = 0;
    animTimer = setInterval(() => {
      if (!cv.isConnected) { clearTimeout(animTimer); return; }
      fr++; cx.clearRect(0, 0, 96, 90); cx.fillStyle = 'rgba(0,0,0,.15)'; cx.beginPath(); cx.ellipse(48, 76, 22, 7, 0, 0, 7); cx.fill();
      drawPetAt(cx, 48, 76 - Math.abs(Math.sin(fr * 0.35)) * 3, p, { frame: fr, scale: 1.7 });
    }, 110);
    const needs = $('div', 'cv-card');
    needs.append(bar('🍖饱腹', p.hunger, '#f0a04b'), bar('😊心情', p.mood, '#f27aa5'), bar('🫧清洁', p.clean, '#5bb8e8'));
    const st1 = p.hunger < 25 ? line(p, 'hungry') : p.clean < 25 ? line(p, 'dirty') : p.mood > 70 ? line(p, 'happy') : line(p, 'pat');
    needs.appendChild($('div', 'cv-muted', `“${st1}”`));
    body.appendChild(needs);
    const acts = $('div', 'cv-row'); acts.style.cssText = 'gap:6px;flex-wrap:wrap;margin:6px 0';
    const mk = (t, fn) => { const b = $('button', 'cv-btn', t); b.onclick = fn; acts.appendChild(b); };
    mk('🍪 喂食', () => renderFeed(body)); mk('🎾 玩耍', () => renderPlay(body)); mk('🛁 洗澡', () => { wash(p); renderMain(body); }); mk('🤚 摸摸', () => { pat(p); renderMain(body); });
    body.appendChild(acts);
    const sk = $('div', 'cv-card'); sk.innerHTML = '<b>伙伴技能</b>' + SKILLS.map((s) => `<div class="${p.level >= s.lv ? '' : 'cv-muted'}">${p.level >= s.lv ? '✅' : '🔒'} Lv.${s.lv} ${s.text}</div>`).join('');
    body.appendChild(sk);
    if (st.pets.length > 1) {
      const sw = $('div', 'cv-card'); sw.innerHTML = '<b>我的伙伴（点击切换）</b>';
      const g = $('div', 'cv-row'); g.style.cssText = 'gap:6px;flex-wrap:wrap;margin-top:6px';
      for (const q of st.pets) {
        const b = $('button', 'cv-btn' + (q.id === st.active ? ' primary' : ''), `${KINDS[q.kind].icon} ${q.name} Lv.${q.level}`);
        b.onclick = () => { setActive(q.id); renderMain(body); }; g.appendChild(b);
      }
      sw.appendChild(g); body.appendChild(sw);
    }
    const eggs = Object.keys(KINDS).filter((k) => game.inv.count('pet_egg_' + k) > 0);
    if (eggs.length) {
      const e = $('div', 'cv-row'); e.style.cssText = 'gap:6px;flex-wrap:wrap';
      for (const k of eggs) { const b = $('button', 'cv-btn', `🥚 孵化${KINDS[k].name}蛋 ×${game.inv.count('pet_egg_' + k)}`); b.onclick = () => { adoptFlow(k, 'pet_egg_' + k); }; e.appendChild(b); }
      body.appendChild(e);
    }
  }
  function backBtn(body) { const b = $('button', 'cv-btn', '← 返回'); b.onclick = () => renderMain(body); return b; }
  function renderFeed(body) {
    view = 'feed'; clearTimers(); body.innerHTML = '';
    const p = active(); if (!p) return renderMain(body);
    body.appendChild($('div', 'cv-card', `给 ${p.name} 吃点什么？当前饱腹 ${Math.round(p.hunger)}`));
    const list = game.inv.list().filter((r) => foodValue(r.id));
    const g = $('div', 'cv-grid');
    if (!list.length) body.appendChild($('p', 'cv-muted', '背包里没有可以喂的东西。去商店的「伙伴」柜台买点饼干，或用食物/作物来喂。'));
    for (const r of list) {
      const v = foodValue(r.id), d = r.def || game.items.get(r.id) || {};
      const c = $('div', 'cv-item', `<div style="font-size:26px">${d.icon || '🍽️'}</div><div>${d.name || r.id}</div><div class="cv-muted">×${r.count} · 饱腹+${Math.round(v.hunger)}</div>`);
      c.style.cursor = 'pointer'; c.onclick = () => { feed(r.id, p); renderFeed(body); };
      g.appendChild(c);
    }
    body.append(g, backBtn(body));
  }
  function renderPlay(body) {
    view = 'play'; clearTimers(); body.innerHTML = '';
    const p = active(); if (!p) return renderMain(body);
    if (game.now() < (p.cdPlay || 0)) { body.appendChild($('p', 'cv-muted', `${p.name} 有点累了，等一会儿再玩吧。`)); body.appendChild(backBtn(body)); return; }
    body.appendChild($('div', 'cv-card', `🎾 点击滚动的球，陪 ${p.name} 玩 10 秒！`));
    const W = 300, H = 190, cv = $('canvas'); cv.width = W; cv.height = H;
    cv.style.cssText = 'width:100%;max-width:300px;border-radius:10px;background:#dff0c8;touch-action:none;display:block;margin:6px auto';
    const info = $('div', 'cv-muted', ''); info.style.textAlign = 'center';
    body.append(cv, info);
    const cx = cv.getContext('2d');
    const ball = { x: 60, y: 60, vx: 90, vy: 60, r: 15 };
    let score = 0, t = 0, last = performance.now(), over = false, raf = 0, pxp = W / 2, fr = 0;
    const hit = (ev) => {
      if (over) return; const rc = cv.getBoundingClientRect();
      const mx = (ev.clientX - rc.left) * W / rc.width, my = (ev.clientY - rc.top) * H / rc.height;
      if (Math.hypot(mx - ball.x, my - ball.y) < ball.r + 10) {
        score++; sfx('pop'); const a = Math.random() * 6.28, s = 100 + Math.min(score, 10) * 14;
        ball.vx = Math.cos(a) * s; ball.vy = Math.sin(a) * s; if (ent) emote(ent, '🎾', 1);
      }
    };
    cv.addEventListener('pointerdown', hit);
    const loop = (now) => {
      if (!cv.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; fr++;
      if (!over) {
        t += dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x < ball.r || ball.x > W - ball.r) { ball.vx *= -1; ball.x = clamp(ball.x, ball.r, W - ball.r); }
        if (ball.y < ball.r || ball.y > H - 30) { ball.vy *= -1; ball.y = clamp(ball.y, ball.r, H - 30); }
        pxp += (ball.x - pxp) * Math.min(1, dt * 3);
        if (t >= 10) { over = true; p.cdPlay = game.now() + 5; finishPlay(p, score); }
      }
      cx.clearRect(0, 0, W, H); cx.fillStyle = '#cfe8b4'; cx.fillRect(0, H - 34, W, 34);
      cx.font = '28px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('🎾', ball.x, ball.y);
      drawPetAt(cx, clamp(pxp, 30, W - 30), H - 12, p, { frame: fr >> 2, scale: 1.4, dir: ball.x < pxp ? 'left' : 'right' });
      info.textContent = over ? `时间到！接住了 ${score} 次` : `剩余 ${Math.ceil(10 - t)} 秒 · 得分 ${score}`;
      if (over) { if (!body.querySelector('.pet-back')) { const b = backBtn(body); b.classList.add('pet-back'); body.appendChild(b); } return; }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    playStop = () => cancelAnimationFrame(raf);
  }
  function clearTimers() { if (animTimer) { clearInterval(animTimer); animTimer = null; } if (playStop) { playStop(); playStop = null; } }
  function openPanel() {
    if (!game.ui?.openPanel) return;
    panelH = game.ui.openPanel({ id: 'pet', title: '🐾 伙伴', width: 380, render(body) { renderMain(body); }, onClose() { clearTimers(); panelH = null; } });
  }

  // ---------- public API ----------
  game.pet = {
    adopt, offerFree, openPanel, pat: () => pat(), feed: (id) => feed(id), wash: () => wash(), setActive,
    active, list: () => st.pets.slice(), has: () => st.pets.length > 0, kinds: () => Object.keys(KINDS),
    level: () => (active() ? active().level : 0), emote: (e) => ent && emote(ent, e || '💕'),
  };

  // ---------- system ----------
  game.registerSystem({
    id: 'pet',
    init() {
      makeEntity(); rehome();
      st.lastTick = st.lastTick || game.now();
      tick(); // apply away time
      game.ui?.addHudButton?.({ id: 'pet', icon: '🐾', label: '伙伴', onClick: openPanel });
      game.on('scene:enter', (d) => { rehome(); if (ent && d?.id) ent.scene = d.id; lastX = null; walked = 0; scheduleOffer(d?.id); });
      game.on('crop:harvest', () => luckBonus('收获'));
      game.on('fish:catch', () => luckBonus('钓鱼'));
      game.on('day:new', () => { const p = active(); if (p && p.mood > 60 && p.hunger > 40) addXp(p, 2); });
      scheduleOffer(game.state?.player?.scene);
    },
    update(dt) {
      tickAcc += dt;
      if (tickAcc >= 1) { tickAcc = 0; tick(); if (panelH && view === 'main') { /* bars are cheap to leave stale; refresh slowly */ } }
      walkSkill();
      if (offerT > 0) { offerT -= dt; if (offerT <= 0 && !st.pets.length && !st.offered && !game.ui?.isBlocking?.()) offerFree(); else if (offerT <= 0 && game.ui?.isBlocking?.() && !st.offered) offerT = 8; }
    },
  });
  let offerT = 0;
  function scheduleOffer(sceneId) {
    if (!st.offered && !st.pets.length && sceneId === 'town' && offerT <= 0) offerT = 12;
  }
}
