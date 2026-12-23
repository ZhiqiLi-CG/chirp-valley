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
    if (T().day <= 2) return 'sunny';   // the first two days are always fine weather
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

  // ---- atmosphere ----
  // The look (colour grade, night light pools, glows) lives in game.kit.fx.grade; this module adds the
  // weather layer: soft drifting cloud shadows, slanted rain with ground splashes, drifting snow.
  // Everything is world-anchored (stays put when the camera moves) and pooled (no per-frame allocation).
  const TAU = 6.283185307;
  const rnd = Math.random;
  let wtime = 0, cloudDrift = 0, rainK = 0, snowK = 0;
  const RMAX = 260, SPMAX = 80, SMAX = 200;
  const rX = new Float32Array(RMAX), rY = new Float32Array(RMAX), rH = new Float32Array(RMAX), rV = new Float32Array(RMAX), rL = new Uint8Array(RMAX);
  const spX = new Float32Array(SPMAX), spY = new Float32Array(SPMAX), spA = new Float32Array(SPMAX), spS = new Float32Array(SPMAX);
  let spHead = 0, rainInit = false, snowInit = false;
  const sX = new Float32Array(SMAX), sY = new Float32Array(SMAX), sV = new Float32Array(SMAX), sP = new Float32Array(SMAX), sR = new Float32Array(SMAX);
  for (let i = 0; i < SPMAX; i++) spA[i] = 1;
  // cloud field: a few large shadows tiled over a 2600 x 1800 world-px torus
  const CPX = 2600, CPY = 1800;
  const CLOUDS = [
    [180, 260, 760, 0], [1500, 1150, 640, 1], [2150, 420, 880, 2],
    [900, 700, 700, 1], [380, 1450, 820, 2], [1900, 1600, 600, 0], [1250, 120, 720, 2],
  ];
  let cloudSpr = null;
  function bakeClouds() {
    cloudSpr = [];
    for (let v = 0; v < 3; v++) {
      const W = 256, H = 160;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      let seed = 17 + v * 31;
      const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const n = 7 + v * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.6;
        const x = W / 2 + Math.cos(a) * W * (0.12 + r() * 0.16), y = H / 2 + Math.sin(a) * H * (0.1 + r() * 0.14);
        const rad = H * (0.26 + r() * 0.16);
        const gr = g.createRadialGradient(x, y, 0, x, y, rad);
        gr.addColorStop(0, 'rgba(30,38,72,0.55)'); gr.addColorStop(0.55, 'rgba(30,38,72,0.32)'); gr.addColorStop(1, 'rgba(30,38,72,0)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
      const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, H * 0.42);
      gr.addColorStop(0, 'rgba(30,38,72,0.45)'); gr.addColorStop(1, 'rgba(30,38,72,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
      cloudSpr.push(c);
    }
  }
  const nightNow = () => {
    const f = game.kit?.fx?.night;
    if (f) return f();
    const m = T().minutes;
    return m >= 420 && m <= 1060 ? 0 : m < 300 || m > 1230 ? 1 : m < 420 ? 1 - (m - 300) / 120 : (m - 1060) / 170;
  };
  function camView() {
    const cam = game.camera || { x: 0, y: 0 }, v = game.view || {};
    CV.x = cam.x; CV.y = cam.y; CV.w = v.w || 640; CV.h = v.h || 384; CV.z = game.zoom || 1;
    return CV;
  }
  const CV = { x: 0, y: 0, w: 640, h: 384, z: 1 };
  const rainCount = () => Math.min(RMAX, Math.max(80, Math.round((CV.w * CV.h) / 1150)));
  const snowCount = () => Math.min(SMAX, Math.max(60, Math.round((CV.w * CV.h) / 1500)));
  function spawnDrop(i, anyHeight) {
    rX[i] = CV.x - 40 + rnd() * (CV.w + 80);
    rY[i] = CV.y + rnd() * (CV.h + 40);
    const H0 = 70 + rnd() * 110;
    rH[i] = anyHeight ? rnd() * H0 : H0;
    rL[i] = rnd() < 0.42 ? 1 : 0;
    rV[i] = rL[i] ? 400 + rnd() * 90 : 300 + rnd() * 70;
  }
  function spawnFlake(i, anywhere) {
    sX[i] = CV.x - 30 + rnd() * (CV.w + 60);
    sY[i] = anywhere ? CV.y - 20 + rnd() * (CV.h + 40) : CV.y - 10 - rnd() * 30;
    sR[i] = rnd();                       // 0 far/small .. 1 near/big
    sV[i] = 16 + sR[i] * 26 + rnd() * 6;
    sP[i] = rnd() * TAU;
  }
  const RAIN_SLANT = 0.2;

  function updateParticles(dt) {
    wtime += dt;
    const w = st.weather;
    cloudDrift += dt * (w === 'sunny' ? 6 : w === 'cloudy' ? 9 : 12);
    rainK += ((w === 'rain' ? 1 : 0) - rainK) * Math.min(1, dt * 0.8);
    snowK += ((w === 'snow' ? 1 : 0) - snowK) * Math.min(1, dt * 0.8);
    camView();
    if (rainK > 0.01) {
      const n = rainCount();
      if (!rainInit) { for (let i = 0; i < RMAX; i++) spawnDrop(i, true); rainInit = true; }
      for (let i = 0; i < n; i++) {
        rH[i] -= rV[i] * dt;
        if (rH[i] <= 0) {
          if ((rL[i] || rnd() < 0.5) && rnd() < rainK) {
            const k = spHead; spHead = (spHead + 1) % SPMAX;
            spX[k] = rX[i]; spY[k] = rY[i]; spA[k] = 0; spS[k] = 0.7 + rnd() * 0.6;
          }
          spawnDrop(i, false);
        } else if (rX[i] < CV.x - 60 || rX[i] > CV.x + CV.w + 60 || rY[i] < CV.y - 20 || rY[i] > CV.y + CV.h + 60) spawnDrop(i, true);
      }
    } else rainInit = false;
    for (let i = 0; i < SPMAX; i++) if (spA[i] < 1) spA[i] += dt / 0.38;
    if (snowK > 0.01) {
      const n = snowCount();
      if (!snowInit) { for (let i = 0; i < SMAX; i++) spawnFlake(i, true); snowInit = true; }
      for (let i = 0; i < n; i++) {
        sY[i] += sV[i] * dt;
        sX[i] += (6 + Math.sin(wtime * (0.6 + sR[i] * 0.5) + sP[i]) * (8 + sR[i] * 10)) * dt;
        if (sY[i] > CV.y + CV.h + 12) spawnFlake(i, false);
        else if (sX[i] > CV.x + CV.w + 34) sX[i] -= CV.w + 64;
        else if (sX[i] < CV.x - 34) sX[i] += CV.w + 64;
        else if (sY[i] < CV.y - 60) spawnFlake(i, true);
      }
    } else snowInit = false;
  }

  function drawClouds(ctx) {
    const w = st.weather;
    const nC = w === 'sunny' ? 3 : w === 'cloudy' ? 7 : w === 'rain' ? 6 : 5;
    const base = w === 'sunny' ? 0.05 : w === 'cloudy' ? 0.075 : w === 'rain' ? 0.06 : 0.05;
    const alpha = base * (1 - nightNow() * 0.85);
    if (alpha < 0.004) return;
    if (!cloudSpr) bakeClouds();
    const z = CV.z;
    const a0 = ctx.globalAlpha;
    for (let i = 0; i < nC; i++) {
      const c = CLOUDS[i];
      const cw = c[2], ch = cw * 0.62;
      let wx = c[0] + cloudDrift + Math.sin(wtime * 0.02 + i) * 30, wy = c[1] + cloudDrift * 0.35;
      // place the copy of this cloud that is nearest to the view (torus)
      wx = CV.x - cw + ((((wx - (CV.x - cw)) % CPX) + CPX) % CPX);
      wy = CV.y - ch + ((((wy - (CV.y - ch)) % CPY) + CPY) % CPY);
      if (wx > CV.x + CV.w || wy > CV.y + CV.h) continue;
      ctx.globalAlpha = a0 * Math.min(1, alpha / 0.55);
      ctx.drawImage(cloudSpr[c[3]], (wx - CV.x) * z, (wy - CV.y) * z, cw * z, ch * z);
    }
    ctx.globalAlpha = a0;
  }

  function drawRain(ctx) {
    const z = CV.z, n = rainCount(), k = rainK;
    ctx.lineCap = 'round';
    for (let layer = 0; layer < 2; layer++) {
      const len = layer ? 17 : 10;
      ctx.strokeStyle = layer ? 'rgba(232,242,255,0.62)' : 'rgba(210,226,248,0.4)';
      ctx.lineWidth = layer ? 1.3 : 1;
      ctx.globalAlpha = k;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        if (rL[i] !== layer) continue;
        const H = rH[i];
        const x = (rX[i] - H * RAIN_SLANT - CV.x) * z, y = (rY[i] - H - CV.y) * z;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * RAIN_SLANT * z, y - len * z);
      }
      ctx.stroke();
    }
    // splashes: a flat ring and two droplets
    ctx.strokeStyle = 'rgb(230,240,255)'; ctx.fillStyle = 'rgb(230,240,255)'; ctx.lineWidth = 1;
    for (let i = 0; i < SPMAX; i++) {
      const a = spA[i];
      if (a >= 1) continue;
      const x = (spX[i] - CV.x) * z, y = (spY[i] - CV.y) * z, s = spS[i] * z;
      const rr = (1.2 + a * 4.5) * s;
      ctx.globalAlpha = (1 - a) * 0.55 * k;
      ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.4, 0, 0, TAU); ctx.stroke();
      if (a < 0.55) {
        const q = a / 0.55, hgt = Math.sin(q * Math.PI) * 3.2 * s, sp = q * 4 * s;
        ctx.globalAlpha = (1 - q) * 0.7 * k;
        ctx.fillRect(x - sp - 0.6, y - hgt - 0.6, 1.3, 1.3);
        ctx.fillRect(x + sp * 0.9 - 0.6, y - hgt * 1.25 - 0.6, 1.3, 1.3);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawSnow(ctx) {
    const z = CV.z, n = snowCount(), k = snowK;
    for (let pass = 0; pass < 2; pass++) {
      ctx.fillStyle = pass ? 'rgba(255,255,255,0.92)' : 'rgba(240,246,255,0.2)';
      ctx.globalAlpha = k;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (sX[i] - CV.x) * z, y = (sY[i] - CV.y) * z;
        const r = (0.9 + sR[i] * 1.9) * (pass ? 1 : 2.3);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // fallback only when the fx kit is missing: a gentle tint
  const KEYS = [
    [0, 30, 40, 110, 0.42], [300, 30, 40, 110, 0.38], [360, 255, 180, 130, 0.14], [450, 255, 220, 170, 0.06],
    [540, 255, 255, 255, 0], [1020, 255, 255, 255, 0], [1080, 255, 160, 90, 0.12], [1170, 110, 80, 150, 0.26],
    [1260, 30, 40, 110, 0.38], [1440, 30, 40, 110, 0.42],
  ];
  function fallbackTint(ctx, w, h, outdoor) {
    const m = T().minutes;
    let i = 1;
    while (i < KEYS.length - 1 && KEYS[i][0] < m) i++;
    const a = KEYS[i - 1], b = KEYS[i], k = (m - a[0]) / (b[0] - a[0]);
    const r = a[1] + (b[1] - a[1]) * k, g = a[2] + (b[2] - a[2]) * k, bl = a[3] + (b[3] - a[3]) * k;
    let al = a[4] + (b[4] - a[4]) * k;
    if (!outdoor) al = Math.min(0.12, al * 0.3);
    if (al < 0.004) return;
    ctx.fillStyle = `rgba(${r | 0},${g | 0},${bl | 0},${al.toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }

  function drawOverlay(ctx, w, h) {
    const outdoor = isOutdoor();
    camView();
    if (outdoor) {
      drawClouds(ctx);
      if (rainK > 0.01) drawRain(ctx);
      if (snowK > 0.01) drawSnow(ctx);
    }
    const fx = game.kit?.fx;
    if (fx?.grade) fx.grade(ctx, w, h, { phase: phase(), weather: st.weather, indoor: !outdoor, minutes: T().minutes });
    else fallbackTint(ctx, w, h, outdoor);
    if (fade > 0.001) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(6,8,20,${fade.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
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
      if (T().day <= 2 && st.weather !== 'sunny') setWeather('sunny');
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
