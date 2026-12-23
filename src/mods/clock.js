// 啾啾谷 clock module: time, day/night tint, weather, calendar & festivals.
export default function install(game) {
  const SEASONS = ['春', '夏', '秋', '冬'];
  const WEATHER_ICON = { sunny: '☀️', cloudy: '⛅', rain: '🌧️', snow: '❄️' };
  const WEATHER_NAME = { sunny: '晴天', cloudy: '多云', rain: '下雨', snow: '下雪' };
  const INDOOR = new Set(['home', 'shop', 'restaurant', 'arcade', 'boutique', 'hall']);
  const MAX_OFFLINE = 180; // game minutes

  // Original festivals, keyed by day of the 28-day year (1..28).
  const FESTIVALS = [
    { day: 4, id: 'bud_tea', icon: '🍵', name: '花苞茶会', desc: '春风吹开第一批花苞，大家端着茶杯在广场闲聊。', coins: 60, xp: 20 },
    { day: 7, id: 'kite_day', icon: '🪁', name: '风筝日', desc: '山谷的风最合适，天空飘满彩色风筝。', coins: 50, xp: 15 },
    { day: 12, id: 'firefly_night', icon: '✨', name: '萤火夜游', desc: '夏夜里萤火虫点亮小径，适合慢慢散步。', coins: 80, xp: 25 },
    { day: 19, id: 'barn_feast', icon: '🌾', name: '谷仓丰收宴', desc: '各家把最好的收成摆上长桌，一起分享。', coins: 100, xp: 30 },
    { day: 24, id: 'lantern_pine', icon: '🏮', name: '松灯节', desc: '冬夜挂起松果灯笼，为远行的啾啾指路。', coins: 90, xp: 30 },
    { day: 27, id: 'snow_chirp', icon: '⛄', name: '雪团啾啾节', desc: '堆雪团、滚雪球，把整个山谷变成白色游乐场。', coins: 120, xp: 40 },
  ];
  const festByDay = {};
  for (const f of FESTIVALS) festByDay[f.day] = f;

  const st = game.mod('clock', { weather: 'sunny', wday: 0, midRolled: 0, lastReal: Date.now(), lastFestDay: 0 });
  let acc = 0;           // fractional seconds accumulated
  let lastTickKey = -1;
  let saveTimer = 0;
  let sleeping = null;   // sleep state machine
  let sleepResolve = null;
  let fade = 0;          // 0..1 black fade
  let wasFrozen = false;

  // ---- helpers ----
  const T = () => game.state.time;
  const yearDay = (d = T().day) => ((d - 1) % 28) + 1;
  const seasonIdx = (d = T().day) => Math.floor((yearDay(d) - 1) / 7);
  const season = () => SEASONS[seasonIdx()];
  const phase = () => {
    const m = T().minutes;
    if (m >= 300 && m < 600) return 'morning';
    if (m >= 600 && m < 1020) return 'day';
    if (m >= 1020 && m < 1200) return 'evening';
    return 'night';
  };
  const pad = (n) => (n < 10 ? '0' : '') + n;
  const text = () => {
    const t = T();
    const m = Math.floor(t.minutes);
    const w = st.weather;
    const icon = phase() === 'night' && (w === 'sunny' || w === 'cloudy') ? '🌙' : WEATHER_ICON[w] || '☀️';
    return `第${t.day}天 ${season()} ${pad(Math.floor(m / 60))}:${pad(m % 60)} ${icon}`;
  };
  const isOutdoor = () => !INDOOR.has(game.state?.player?.scene);

  function pickWeather() {
    const s = seasonIdx();
    const r = Math.random();
    if (s === 3) return r < 0.35 ? 'snow' : r < 0.6 ? 'cloudy' : 'sunny';
    const rain = s === 0 ? 0.28 : s === 1 ? 0.2 : 0.25;
    return r < rain ? 'rain' : r < rain + 0.25 ? 'cloudy' : 'sunny';
  }
  function setWeather(w) {
    if (w === st.weather) return;
    st.weather = w;
    game.emit('weather:change', { weather: w });
    emitTick(true);
  }
  function rollDay() {
    st.wday = T().day;
    st.midRolled = 0;
    setWeather(pickWeather());
  }

  function emitTick(force) {
    const t = T();
    const key = t.day * 1440 + Math.floor(t.minutes);
    if (!force && key === lastTickKey) return;
    lastTickKey = key;
    game.emit('clock:tick', { day: t.day, minutes: Math.floor(t.minutes), text: text(), phase: phase() });
  }

  function newDay() {
    game.emit('day:new', { day: T().day });
  }
  function advance(n) {
    const t = T();
    t.minutes += n;
    while (t.minutes >= 1440) {
      t.minutes -= 1440;
      t.day += 1;
      newDay();
    }
  }

  function checkFestival(silent) {
    const f = festByDay[yearDay()];
    const day = T().day;
    game.ui?.setBadge?.('clock_cal', f ? 1 : 0);
    if (!f || st.lastFestDay === day) return;
    st.lastFestDay = day;
    game.emit('festival:start', { id: f.id });
    game.coins?.add?.(f.coins);
    game.addXp?.(f.xp);
    game.ui?.toast?.(`${f.name}开始啦！获得 ${f.coins} 松果的小礼物`, { icon: f.icon });
    game.audio?.sfx?.('success');
  }

  function festivalToday() {
    return festByDay[yearDay()] || null;
  }

  // ---- sleep ----
  function sleep() {
    if (sleeping) return Promise.resolve();
    return new Promise((res) => {
      sleepResolve = res;
      wasFrozen = !!game.player?.frozen;
      if (game.player) game.player.frozen = true;
      sleeping = { stage: 0, t: 0 };
      game.audio?.sfx?.('close');
    });
  }
  function updateSleep(dt) {
    const s = sleeping;
    s.t += dt;
    if (s.stage === 0) {
      fade = Math.min(1, s.t / 0.8);
      if (s.t >= 0.8) {
        const t = T();
        if (t.minutes >= 360) t.day += 1;
        t.minutes = 360;
        acc = 0;
        newDay();
        game.save?.();
        s.stage = 1; s.t = 0;
      }
    } else if (s.stage === 1) {
      if (s.t >= 0.4) { s.stage = 2; s.t = 0; game.ui?.toast?.('睡了个好觉，精神满满！', { icon: '😴' }); }
    } else {
      fade = Math.max(0, 1 - s.t / 0.8);
      if (s.t >= 0.8) {
        fade = 0;
        sleeping = null;
        if (game.player) game.player.frozen = wasFrozen;
        const r = sleepResolve; sleepResolve = null;
        r?.();
      }
    }
  }

  // ---- overlay ----
  // [minute, r, g, b, alpha]
  const KEYS = [
    [0, 18, 28, 80, 0.55], [300, 18, 28, 80, 0.5], [360, 255, 170, 110, 0.22], [450, 255, 215, 160, 0.09],
    [540, 255, 255, 255, 0], [1020, 255, 255, 255, 0], [1080, 255, 150, 70, 0.2], [1170, 90, 60, 120, 0.38],
    [1260, 18, 28, 80, 0.5], [1440, 18, 28, 80, 0.55],
  ];
  const tint = [0, 0, 0, 0];
  function computeTint(m) {
    let i = 1;
    while (i < KEYS.length - 1 && KEYS[i][0] < m) i++;
    const a = KEYS[i - 1], b = KEYS[i];
    const k = (m - a[0]) / (b[0] - a[0]);
    for (let j = 0; j < 4; j++) tint[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k;
  }

  let off = null, offCtx = null;
  // weather particles in normalized coords
  const N_RAIN = 110, N_SNOW = 70;
  const rain = [], snow = [];
  for (let i = 0; i < N_RAIN; i++) rain.push({ x: Math.random(), y: Math.random(), v: 0.9 + Math.random() * 0.6 });
  for (let i = 0; i < N_SNOW; i++) snow.push({ x: Math.random(), y: Math.random(), v: 0.08 + Math.random() * 0.1, p: Math.random() * 6.28, r: 1.2 + Math.random() * 2 });
  const clouds = [];
  for (let i = 0; i < 4; i++) clouds.push({ x: Math.random(), y: 0.15 + Math.random() * 0.7, s: 0.25 + Math.random() * 0.25, v: 0.006 + Math.random() * 0.008 });
  let wtime = 0;

  function updateParticles(dt) {
    wtime += dt;
    for (const c of clouds) { c.x += c.v * dt; if (c.x > 1.4) c.x = -0.4; }
    if (st.weather === 'rain') {
      for (const p of rain) { p.y += p.v * dt * 1.4; p.x -= dt * 0.12; if (p.y > 1) { p.y = -0.05; p.x = Math.random() * 1.1; } if (p.x < -0.05) p.x += 1.1; }
    } else if (st.weather === 'snow') {
      for (const p of snow) { p.y += p.v * dt; p.x += Math.sin(wtime + p.p) * dt * 0.03; if (p.y > 1) { p.y = -0.05; p.x = Math.random(); } }
    }
  }

  function drawOverlay(ctx, w, h) {
    const outdoor = isOutdoor();
    computeTint(T().minutes);
    let a = tint[3], r = tint[0], g = tint[1], b = tint[2];
    const wthr = st.weather;
    if (outdoor) {
      if (wthr === 'rain') { a = a + (1 - a) * 0.18; r *= 0.75; g *= 0.8; b = b * 0.85 + 20; }
      else if (wthr === 'cloudy') { a = a + (1 - a) * 0.07; }
      else if (wthr === 'snow') { a = a + (1 - a) * 0.08; b = Math.min(255, b + 15); }
    } else {
      a *= 0.28;
      if (a > 0.14) a = 0.14;
      r = r * 0.6 + 255 * 0.4 * (a > 0.02 ? 1 : 0); g = g * 0.7 + 200 * 0.3; b = b * 0.8 + 120 * 0.2;
    }

    if (a > 0.004) {
      const dark = outdoor && a > 0.25;
      const col = `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
      if (dark) {
        if (!off) { off = document.createElement('canvas'); offCtx = off.getContext('2d'); }
        if (off.width !== w || off.height !== h) { off.width = w; off.height = h; }
        offCtx.globalCompositeOperation = 'source-over';
        offCtx.clearRect(0, 0, w, h);
        offCtx.fillStyle = col;
        offCtx.fillRect(0, 0, w, h);
        // soft vignette
        const vg = offCtx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
        vg.addColorStop(0, 'rgba(5,8,30,0)');
        vg.addColorStop(1, 'rgba(5,8,30,0.35)');
        offCtx.fillStyle = vg;
        offCtx.fillRect(0, 0, w, h);
        // light circle around the player
        const p = game.player, cam = game.camera, view = game.view;
        if (p && cam && view && view.w) {
          const z = w / view.w;
          const px = (p.x - cam.x) * z, py = (p.y - 18 - cam.y) * z;
          const rad = 150 * z;
          const lg = offCtx.createRadialGradient(px, py, rad * 0.15, px, py, rad);
          const k = Math.min(1, (a - 0.25) / 0.2 + 0.4);
          lg.addColorStop(0, `rgba(0,0,0,${(0.85 * k).toFixed(2)})`);
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          offCtx.globalCompositeOperation = 'destination-out';
          offCtx.fillStyle = lg;
          offCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
        }
        ctx.drawImage(off, 0, 0);
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(0, 0, w, h);
      }
    }

    if (outdoor) drawWeather(ctx, w, h);

    if (fade > 0.001) {
      ctx.fillStyle = `rgba(6,8,20,${fade.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawWeather(ctx, w, h) {
    const wthr = st.weather;
    // cloud shadows
    const nC = wthr === 'sunny' ? 2 : 4;
    ctx.fillStyle = wthr === 'sunny' ? 'rgba(20,40,70,0.05)' : 'rgba(20,30,50,0.09)';
    for (let i = 0; i < nC; i++) {
      const c = clouds[i];
      ctx.beginPath();
      ctx.ellipse(c.x * w, c.y * h, c.s * w * 0.5, c.s * h * 0.28, 0, 0, 6.2832);
      ctx.fill();
    }
    if (wthr === 'rain') {
      ctx.strokeStyle = 'rgba(190,215,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const p of rain) {
        const x = p.x * w, y = p.y * h;
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + 11);
      }
      ctx.stroke();
    } else if (wthr === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const p of snow) {
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, p.r, 0, 6.2832);
        ctx.fill();
      }
    }
  }

  // ---- calendar ----
  function openCalendar() {
    const ui = game.ui;
    if (!ui?.openPanel) return;
    ui.openPanel({
      id: 'clock_cal', title: '📅 山谷日历', width: 460,
      render(body) {
        const t = T();
        const yd = yearDay();
        const f = festivalToday();
        body.innerHTML = '';
        const head = document.createElement('div');
        head.className = 'clk-head cv-card';
        head.innerHTML = `<b>第 ${t.day} 天 · ${season()}季第 ${((yd - 1) % 7) + 1} 天</b><span>${WEATHER_ICON[st.weather]} ${WEATHER_NAME[st.weather]}</span>` +
          (f ? `<div class="clk-today">${f.icon} 今天是「${f.name}」</div>` : '');
        body.appendChild(head);
        const grid = document.createElement('div');
        grid.className = 'clk-grid';
        for (let s = 0; s < 4; s++) {
          const lab = document.createElement('div');
          lab.className = 'clk-season s' + s;
          lab.textContent = `${SEASONS[s]}季`;
          grid.appendChild(lab);
          for (let d = 1; d <= 7; d++) {
            const n = s * 7 + d;
            const fe = festByDay[n];
            const c = document.createElement('div');
            c.className = 'clk-cell' + (n === yd ? ' now' : '') + (fe ? ' fest' : '');
            c.innerHTML = `<i>${d}</i><span>${fe ? fe.icon : ''}</span>`;
            if (fe) c.title = `${fe.name}：${fe.desc}`;
            grid.appendChild(c);
          }
        }
        body.appendChild(grid);
        const list = document.createElement('div');
        list.className = 'clk-list';
        for (const fe of FESTIVALS) {
          const row = document.createElement('div');
          row.className = 'cv-row clk-frow' + (fe.day === yd ? ' now' : '');
          const season_ = SEASONS[Math.floor((fe.day - 1) / 7)];
          row.innerHTML = `<span class="clk-fi">${fe.icon}</span><div><b>${fe.name}</b> <small class="cv-muted">${season_}季第${((fe.day - 1) % 7) + 1}天</small><div class="cv-muted">${fe.desc}</div></div>`;
          list.appendChild(row);
        }
        body.appendChild(list);
      },
    });
  }

  game.clock = {
    phase, season, text,
    weather: () => st.weather,
    festival: festivalToday,
    festivals: () => FESTIVALS.slice(),
    sleep,
    openCalendar,
  };

  game.registerSystem({
    id: 'clock',
    init() {
      game.ui?.addStyle?.(`
.clk-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;margin-bottom:8px}
.clk-today{width:100%;color:#c2410c;font-weight:bold}
.clk-grid{display:grid;grid-template-columns:42px repeat(7,1fr);gap:3px;align-items:stretch}
.clk-season{display:flex;align-items:center;justify-content:center;font-weight:bold;border-radius:6px;background:#e8e0c8;font-size:13px}
.clk-season.s0{background:#f9d5e0}.clk-season.s1{background:#cdeec2}.clk-season.s2{background:#f7d9a6}.clk-season.s3{background:#d4e6f7}
.clk-cell{position:relative;min-height:38px;border-radius:6px;background:rgba(255,255,255,.55);text-align:center;font-size:18px;line-height:34px}
.clk-cell i{position:absolute;left:4px;top:1px;font-size:10px;font-style:normal;opacity:.55;line-height:12px}
.clk-cell.fest{background:#fff3c4}.clk-cell.now{outline:2px solid #f97316;background:#ffe4b8}
.clk-list{margin-top:10px;display:flex;flex-direction:column;gap:4px}
.clk-frow{gap:8px;padding:4px 6px;border-radius:8px;align-items:center}.clk-frow.now{background:#ffe4b8}
.clk-fi{font-size:24px}
`);
      game.ui?.addHudButton?.({ id: 'clock_cal', icon: '📅', label: '日历', onClick: openCalendar });
      // offline catch-up
      const elapsed = Math.max(0, (Date.now() - (st.lastReal || Date.now())) / 1000);
      const n = Math.min(MAX_OFFLINE, Math.floor(elapsed));
      if (n > 0) advance(n);
      st.lastReal = Date.now();
      if (st.wday !== T().day) rollDay();
      checkFestival(true);
      emitTick(true);
    },
    update(dt) {
      if (dt > 1) dt = 1;
      if (sleeping) updateSleep(dt);
      else {
        acc += dt;
        if (acc >= 1) {
          const n = Math.floor(acc);
          acc -= n;
          advance(n);
        }
        const t = T();
        if (!st.midRolled && t.minutes >= 720 && t.minutes < 1000) {
          st.midRolled = 1;
          if (Math.random() < 0.3) setWeather(pickWeather());
        }
      }
      emitTick(false);
      if (isOutdoor() && (st.weather === 'rain' || st.weather === 'snow' || true)) updateParticles(dt);
      saveTimer += dt;
      if (saveTimer > 5) { saveTimer = 0; st.lastReal = Date.now(); }
    },
    drawOverlay,
  });

  game.on('day:new', () => {
    if (st.wday !== T().day) rollDay();
    checkFestival(false);
  });
  game.on('scene:enter', () => emitTick(true));
}
