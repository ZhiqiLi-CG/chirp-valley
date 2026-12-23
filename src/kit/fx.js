// 啾啾谷 · kit/fx — light, atmosphere and life: soft shadows, additive glows, light shafts, sparkles,
// pooled particle emitters, water extras, the screen-space colour grade and night lighting.
// game.kit.fx (see STYLE.md). Extra API: addLight/removeLight/clearLights/light, night(), em.burst/setArea.
export default function install(game) {
  game.kit = game.kit || {};
  const TAU = Math.PI * 2;
  let frame = 0;

  // ------------------------------------------------------------------ helpers
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fract = (v) => v - Math.floor(v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  function hash1(n) {
    n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d);
    n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  const hash2 = (a, b) => hash1(Math.imul(a | 0, 73856093) ^ Math.imul((b | 0) + 7919, 19349663));
  function rng(seed) {
    let a = (seed | 0) ^ 0x9e3779b9;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mkCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
    return c;
  }
  function viewRect() {
    const c = game.camera || { x: 0, y: 0 }, v = game.view || { w: 640, h: 384 };
    VR.x = c.x; VR.y = c.y; VR.w = v.w || 640; VR.h = v.h || 384;
    return VR;
  }
  const VR = { x: 0, y: 0, w: 0, h: 0 };
  const minutesNow = () => { const m = game.state?.time?.minutes; return Number.isFinite(m) ? m : 600; };
  // 0 by day .. 1 at night, smooth through dawn and dusk
  function nightK(m) {
    if (m == null) m = minutesNow();
    if (m >= 420 && m <= 1060) return 0;
    if (m < 300 || m > 1230) return 1;
    if (m < 420) return 1 - smooth((m - 300) / 120);
    return smooth((m - 1060) / 170);
  }
  const weatherNow = () => game.clock?.weather?.() || 'sunny';

  // colour strings -> [r,g,b] (cached; any css colour works)
  const colCache = new Map();
  let probe = null;
  function rgbOf(c) {
    if (Array.isArray(c)) return c;
    const key = typeof c === 'string' && c ? c : '#ffcf8a';
    let v = colCache.get(key);
    if (v) return v;
    if (!probe) probe = mkCanvas(1, 1).getContext('2d');
    probe.fillStyle = '#ffcf8a';
    probe.fillStyle = key;
    const s = String(probe.fillStyle);
    if (s[0] === '#') v = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    else { const m = s.match(/[\d.]+/g); v = m ? [+m[0], +m[1], +m[2]] : [255, 207, 138]; }
    if (colCache.size > 256) colCache.clear();
    colCache.set(key, v);
    return v;
  }
  const rgba = (c, a) => { const v = rgbOf(c); return `rgba(${v[0] | 0},${v[1] | 0},${v[2] | 0},${a})`; };
  const shade = (c, k) => { const v = rgbOf(c); return `rgb(${clamp(v[0] * k, 0, 255) | 0},${clamp(v[1] * k, 0, 255) | 0},${clamp(v[2] * k, 0, 255) | 0})`; };

  // ------------------------------------------------------------------ sprites (baked once)
  const masks = {};
  // white alpha masks; profiles: glow (bright core, long tail), light (light-map pool), puff (smoke), soft, shaft
  const PROFILES = {
    glow: [[0, 1], [0.08, 0.85], [0.22, 0.45], [0.45, 0.17], [0.7, 0.05], [1, 0]],
    light: [[0, 1], [0.25, 0.78], [0.55, 0.36], [0.8, 0.1], [1, 0]],
    puff: [[0, 0.92], [0.35, 0.7], [0.7, 0.24], [1, 0]],
    soft: [[0, 1], [0.4, 0.7], [0.75, 0.2], [1, 0]],
  };
  const PROF_ID = { glow: 1, light: 2, puff: 3, soft: 4, shaft: 5 };
  function mask(prof) {
    if (masks[prof]) return masks[prof];
    let c;
    if (prof === 'shaft') {
      c = mkCanvas(64, 128);
      const g = c.getContext('2d');
      const v = g.createLinearGradient(0, 0, 0, 128);
      v.addColorStop(0, 'rgba(255,255,255,0.95)'); v.addColorStop(0.35, 'rgba(255,255,255,0.55)');
      v.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = v; g.fillRect(0, 0, 64, 128);
      g.globalCompositeOperation = 'destination-in';
      const hz = g.createLinearGradient(0, 0, 64, 0);
      hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(0.3, 'rgba(255,255,255,1)');
      hz.addColorStop(0.7, 'rgba(255,255,255,1)'); hz.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = hz; g.fillRect(0, 0, 64, 128);
    } else {
      const S = prof === 'light' || prof === 'glow' ? 128 : 64, R = S / 2;
      c = mkCanvas(S, S);
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(R, R, 0, R, R, R);
      for (const [o, a] of PROFILES[prof] || PROFILES.soft) gr.addColorStop(o, `rgba(255,255,255,${a})`);
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
    }
    masks[prof] = c;
    return c;
  }
  const tintCache = new Map();
  function tinted(color, prof) {
    const v = rgbOf(color);
    const key = (PROF_ID[prof] << 24) | ((v[0] >> 3) << 16) | ((v[1] >> 3) << 8) | (v[2] >> 3);
    let c = tintCache.get(key);
    if (c) return c;
    const m = mask(prof);
    c = mkCanvas(m.width, m.height);
    const g = c.getContext('2d');
    g.drawImage(m, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = `rgb(${(v[0] >> 3) << 3 | 4},${(v[1] >> 3) << 3 | 4},${(v[2] >> 3) << 3 | 4})`;
    g.fillRect(0, 0, c.width, c.height);
    if (tintCache.size > 96) tintCache.clear();
    tintCache.set(key, c);
    return c;
  }
  let shadowSpr = null;
  function shadowSprite() {
    if (shadowSpr) return shadowSpr;
    const c = mkCanvas(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(42,32,58,0.95)'); gr.addColorStop(0.45, 'rgba(42,32,58,0.78)');
    gr.addColorStop(0.75, 'rgba(42,32,58,0.34)'); gr.addColorStop(1, 'rgba(42,32,58,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (shadowSpr = c);
  }
  let vignetteSpr = null;
  function vignetteSprite() {
    if (vignetteSpr) return vignetteSpr;
    const c = mkCanvas(128, 128), g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 90);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.42, 'rgba(0,0,0,0)');
    gr.addColorStop(0.68, 'rgba(0,0,0,0.32)'); gr.addColorStop(0.88, 'rgba(0,0,0,0.72)'); gr.addColorStop(1, 'rgba(0,0,0,0.9)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (vignetteSpr = c);
  }
  // tileable caustic network (Voronoi cell borders), baked once
  let causticSpr = null;
  function causticTex() {
    if (causticSpr) return causticSpr;
    const N = 128, c = mkCanvas(N, N), g = c.getContext('2d');
    const img = g.createImageData(N, N), d = img.data;
    const r = rng(4242), P = 9, px = new Float32Array(P), py = new Float32Array(P);
    for (let i = 0; i < P; i++) { px[i] = r() * N; py[i] = r() * N; }
    const w2 = TAU / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      // tileable domain warp so cell borders wobble like real light nets
      const qx = x + 6 * Math.sin(w2 * 2 * y + 1.3) + 3 * Math.sin(w2 * 3 * (x + y));
      const qy = y + 6 * Math.sin(w2 * 2 * x + 0.4) + 3 * Math.cos(w2 * 3 * (x - y));
      let f1 = 1e9, f2 = 1e9;
      for (let i = 0; i < P; i++) for (let oy = -N; oy <= N; oy += N) for (let ox = -N; ox <= N; ox += N) {
        const dx = px[i] + ox - qx, dy = py[i] + oy - qy, dd = dx * dx + dy * dy;
        if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
      }
      const e = Math.sqrt(f2) - Math.sqrt(f1);
      let a = clamp(1 - e / 5, 0, 1); a = a * a * (3 - 2 * a);
      const halo = clamp(1 - e / 15, 0, 1);
      const v = Math.min(1, a * 0.85 + halo * halo * 0.22);
      const k = (y * N + x) * 4;
      d[k] = 255; d[k + 1] = 255; d[k + 2] = 236; d[k + 3] = v * 255;
    }
    g.putImageData(img, 0, 0);
    return (causticSpr = c);
  }

  // ------------------------------------------------------------------ primitives
  function shadow(ctx, x, y, rx, ry, alpha) {
    if (!(rx > 0)) return;
    if (!(ry > 0)) ry = rx * 0.42;
    const a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * (alpha ?? 0.27);
    ctx.drawImage(shadowSprite(), x - rx + rx * 0.1, y - ry + ry * 0.16, rx * 2, ry * 2);
    ctx.globalAlpha = a0;
  }
  function glow(ctx, x, y, r, color, alpha, opt) {
    if (!(r > 0)) return;
    const a = alpha ?? 0.5;
    if (a <= 0.003) return;
    if (opt?.light !== false) light(x, y, r * 1.5, color || '#ffd48a', Math.min(1, a * 1.2));
    const op = ctx.globalCompositeOperation, a0 = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a0 * Math.min(1, a);
    ctx.drawImage(tinted(color || '#ffd48a', 'glow'), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a0; ctx.globalCompositeOperation = op;
  }
  // a slanted beam of light from a window: (x,y) top centre, w top width, h length; falls to the bottom-right
  function lightShaft(ctx, x, y, w, h, alpha, opt) {
    const a = alpha ?? 0.35;
    if (a <= 0.003 || !(w > 0) || !(h > 0)) return;
    const skew = opt?.skew ?? 0.42, col = opt?.color || '#fff1cc', t = game.time || 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.transform(1, 0, skew, 1, 0, 0);
    const spr = tinted(col, 'shaft');
    ctx.globalAlpha = a * 0.55;
    ctx.drawImage(spr, -w * 0.65, 0, w * 1.3, h);
    ctx.globalAlpha = a * 0.7;
    ctx.drawImage(spr, -w * 0.4, 0, w * 0.8, h * 0.8);
    // dust drifting inside the beam
    if (opt?.motes !== false) {
      const n = Math.min(10, 3 + ((w * h) / 1800) | 0), seed = (opt?.seed ?? (x * 7 + y * 13)) | 0;
      ctx.fillStyle = '#fff6dc';
      for (let i = 0; i < n; i++) {
        const h1 = hash2(seed, i), h2 = hash2(seed + 17, i);
        const v = fract(h1 + t * (0.012 + h2 * 0.02));
        const u = clamp(0.5 + (h2 - 0.5) * 0.8 + Math.sin(t * 0.5 + i * 2.1) * 0.08, 0.1, 0.9);
        const tw = 0.5 + 0.5 * Math.sin(t * (1.3 + h1) + i);
        ctx.globalAlpha = a * (0.5 + 0.5 * tw) * Math.sin(v * Math.PI);
        const s = 0.8 + h1 * 0.9;
        ctx.fillRect((u - 0.5) * w - s / 2, v * h * 0.85 - s / 2, s, s);
      }
    }
    ctx.restore();
  }
  // 4-point twinkle; mostly dark, briefly bright
  function sparkle(ctx, x, y, t, seed, opt) {
    const sd = seed | 0, ph = hash1(sd * 7 + 3) * TAU, sp = 1.4 + hash1(sd * 13 + 1) * 1.6;
    let k = Math.sin((t || 0) * sp + ph);
    if (k <= 0.15) return;
    k = (k - 0.15) / 0.85; k *= k;
    const s = (2 + 3.2 * k) * (opt?.size ?? 1), col = opt?.color || '#fffbe6';
    const a0 = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a0 * 0.4 * k;
    ctx.drawImage(tinted(col, 'glow'), x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
    ctx.globalCompositeOperation = op;
    ctx.globalAlpha = a0 * Math.min(1, 0.35 + k);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.12, x + s, y);
    ctx.quadraticCurveTo(x + s * 0.12, y + s * 0.12, x, y + s);
    ctx.quadraticCurveTo(x - s * 0.12, y + s * 0.12, x - s, y);
    ctx.quadraticCurveTo(x - s * 0.12, y - s * 0.12, x, y - s);
    const d = s * 0.42;
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d * 0.15, y - d * 0.15); ctx.lineTo(x + d, y + d); ctx.lineTo(x - d * 0.15, y + d * 0.15);
    ctx.fill();
    ctx.globalAlpha = a0;
  }
  function ripple(ctx, x, y, t, opt) {
    const P = opt?.period ?? 1.9, sc = opt?.scale ?? 1, n = opt?.rings ?? 3;
    ctx.save();
    ctx.strokeStyle = opt?.color || '#ffffff';
    ctx.lineWidth = 1;
    const a0 = opt?.alpha ?? 0.7;
    for (let i = 0; i < n; i++) {
      const a = fract((t || 0) / P + i / n), r = (2 + a * 14) * sc;
      ctx.globalAlpha = a0 * (1 - a) * (1 - a) * Math.min(1, a * 6);
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
  function footDust(ctx, x, y, t, opt) {
    const a0 = ctx.globalAlpha;
    const col = opt?.color || 'rgb(226,208,172)';
    ctx.fillStyle = col;
    for (let i = 0; i < 3; i++) {
      const a = fract((t || 0) * 2.4 + i / 3);
      const side = i === 1 ? 1 : -1;
      ctx.globalAlpha = a0 * (1 - a) * 0.42 * (opt?.alpha ?? 1);
      ctx.beginPath();
      ctx.arc(x + side * (3 + a * 6), y - 1 - a * 5, 1.4 + a * 3.4, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = a0;
  }

  // ------------------------------------------------------------------ emitters
  const KIND = {
    petals: { per: 1.0, max: 90, min: 5 },
    leaves: { per: 0.55, max: 60, min: 4 },
    fireflies: { per: 1.1, max: 48, min: 4 },
    dust: { per: 1.7, max: 80, min: 6 },
    motes: { per: 0.55, max: 50, min: 4 },
    smoke: { fixed: 13 },
    steam: { fixed: 11 },
    bubbles: { per: 4, max: 30, min: 4 },
    snow: { per: 1.3, max: 150, min: 10 },
    rainSplash: { per: 2.6, max: 90, min: 6 },
    butterflies: { per: 0.3, max: 14, min: 2 },
    birds: { fixed: 5 },
    seagulls: { fixed: 3 },
    confetti: { per: 1.5, max: 150, min: 10 },
  };
  const PAL = {
    petals: ['#ffd3de', '#ffc1d2', '#fff3f5', '#f8a9c2', '#ffe3cc'],
    leaves: ['#a6cf62', '#c8d962', '#eec354', '#e9963f', '#d9743b', '#8fbf55'],
    confetti: ['#ff7a8a', '#ffc94d', '#74cdf7', '#93df84', '#c49bff', '#ff9f5a', '#fff09a'],
    butterflies: [['#ffe17a', '#c18f25'], ['#fffaf0', '#a99a88'], ['#94ccff', '#3f73b6'], ['#ffae5e', '#a95a26'], ['#ffb8da', '#b45e8d']],
  };
  const wind = (t) => 9 + Math.sin(t * 0.13) * 5 + Math.sin(t * 0.41) * 2;

  function gateFor(kind) {
    const w = weatherNow(), nk = nightK();
    const wet = w === 'rain' || w === 'snow';
    switch (kind) {
      case 'fireflies': return smooth((nk - 0.15) / 0.6);
      case 'butterflies': return (1 - nk) * (wet ? 0 : 1);
      case 'rainSplash': return w === 'rain' ? 1 : 0;
      case 'snow': return w === 'snow' ? 1 : 0;
      case 'birds': return (1 - nk) * (w === 'rain' ? 0.25 : 1);
      case 'seagulls': return (1 - nk * 0.85) * (w === 'rain' ? 0.5 : 1);
      case 'petals': case 'leaves': return w === 'rain' ? 0.35 : 1;
      case 'motes': return (1 - nk * 0.6) * (wet ? 0.25 : 1);
      default: return 1;
    }
  }

  function emitter(o) {
    o = o || {};
    const kind = KIND[o.kind] ? o.kind : 'motes';
    const K = KIND[kind];
    const A = { x: 0, y: 0, w: 64, h: 64 };
    const setArea = (a) => {
      if (!a) return;
      A.x = +a.x || 0; A.y = +a.y || 0; A.w = Math.max(8, +a.w || 64); A.h = Math.max(8, +a.h || 64);
    };
    setArea(o.area);
    const density = o.density ?? 1;
    const always = !!o.always;
    const R = rng(((o.seed ?? 1) | 0) * 9973 + kind.length * 131 + 7);
    const n = K.fixed ? Math.max(1, Math.round(K.fixed * clamp(density, 0.3, 3)))
      : clamp(Math.round(K.per * density * (A.w * A.h) / 10000), K.min, K.max);
    const X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
    const VX = new Float32Array(n), VY = new Float32Array(n), VZ = new Float32Array(n);
    const L = new Float32Array(n), PH = new Float32Array(n), SZ = new Float32Array(n), RO = new Float32Array(n);
    const E1 = new Float32Array(n), E2 = new Float32Array(n);
    const C = new Uint8Array(n), ST = new Int8Array(n);
    const pal = Array.isArray(o.colors) && o.colors.length ? o.colors
      : PAL[kind] || (kind === 'fireflies' ? ['#e8ff86'] : kind === 'motes' ? ['#fff0a8'] : ['#ffffff']);
    const palUnder = kind === 'petals' || kind === 'leaves' ? pal.map((c) => shade(c, 0.84)) : null;
    const palRib = kind === 'leaves' ? pal.map((c) => shade(c, 0.7)) : null;
    const flock = { x: 0, y: 0, vx: 0, vy: 0, wait: 0, m: 0, on: false, hd: 0 };
    let vis = always ? 1 : gateFor(kind);
    let lastT = -1, lastFrame = -1;
    // burst pool (allocated on first burst)
    let B = null;

    function spawn(i, initial) {
      const r = R;
      PH[i] = r() * TAU; C[i] = (r() * pal.length) | 0; ST[i] = 0;
      switch (kind) {
        case 'petals': case 'leaves': {
          const lv = kind === 'leaves';
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h;
          Z[i] = initial ? 8 + r() * 90 : 70 + r() * 60;
          VZ[i] = lv ? 13 + r() * 10 : 8 + r() * 6;
          VX[i] = (lv ? 3 : 2) + r() * 2.5;                 // spin rate
          VY[i] = (lv ? 1.3 : 1.1) + r() * 0.9;             // sway frequency
          SZ[i] = lv ? 1 + r() * 0.5 : 0.9 + r() * 0.5;
          RO[i] = r() * TAU; L[i] = initial ? 1 : 0;
          break;
        }
        case 'fireflies':
          E1[i] = A.x + r() * A.w; E2[i] = A.y + r() * A.h;
          Z[i] = 8 + r() * 18; SZ[i] = 0.7 + r() * 0.6; RO[i] = 1.1 + r() * 1.6; L[i] = r() * 10;
          X[i] = E1[i]; Y[i] = E2[i];
          break;
        case 'dust':
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h; SZ[i] = 0.8 + r() * 1.0; RO[i] = 0.4 + r() * 1.2;
          break;
        case 'motes':
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h; SZ[i] = 0.7 + r() * 0.9; RO[i] = 1 + r() * 2;
          VY[i] = 3 + r() * 6; L[i] = initial ? r() : 0; VZ[i] = 1 / (4 + r() * 5);
          break;
        case 'smoke': case 'steam': {
          L[i] = initial ? i / n : 0;
          E1[i] = kind === 'steam' && A.w > 40 ? A.x + r() * A.w : A.x + A.w / 2 + (r() - 0.5) * Math.min(6, A.w * 0.3);
          SZ[i] = 0.8 + r() * 0.45;
          break;
        }
        case 'bubbles':
          E1[i] = A.x + r() * A.w; Y[i] = initial ? A.y + r() * A.h : A.y + A.h;
          VY[i] = 12 + r() * 20; SZ[i] = 0.9 + r() * 1.7; X[i] = E1[i]; L[i] = 0;
          if (!initial) { ST[i] = 2; L[i] = r() * 1.5; }
          break;
        case 'snow':
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h;
          Z[i] = initial ? r() * 160 : 120 + r() * 60;
          VZ[i] = 18 + r() * 16; SZ[i] = 0.8 + r() * 1.2; VY[i] = 0.6 + r() * 0.8; L[i] = initial ? 1 : 0;
          break;
        case 'rainSplash':
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h; ST[i] = 0; L[i] = r() * (initial ? 0.8 : 0.5);
          SZ[i] = 0.7 + r() * 0.6;
          break;
        case 'butterflies':
          X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h; Z[i] = 14 + r() * 16;
          E1[i] = A.x + r() * A.w; E2[i] = A.y + r() * A.h; RO[i] = r() * TAU;
          SZ[i] = 1.2 + r() * 0.35; C[i] = (r() * (Array.isArray(pal[0]) ? pal.length : PAL.butterflies.length)) | 0;
          if (initial && r() < 0.3) { ST[i] = 2; Z[i] = 3; L[i] = 1 + r() * 3; }
          break;
        case 'birds': case 'seagulls': {
          // formation offsets (behind the leader, loose V)
          const k = i === 0 ? 0 : i;
          E1[i] = -k * (kind === 'birds' ? 13 : 30) - r() * 6;
          E2[i] = (i % 2 ? 1 : -1) * Math.ceil(k / 2) * (kind === 'birds' ? 10 : 22) + (r() - 0.5) * 6;
          SZ[i] = kind === 'birds' ? 1.05 + r() * 0.25 : 1.55 + r() * 0.3;
          VX[i] = 15 + r() * 6;   // flap speed
          break;
        }
        case 'confetti':
          X[i] = A.x + r() * A.w; Y[i] = initial ? A.y + r() * A.h : A.y - r() * 20;
          VY[i] = 22 + r() * 22; VX[i] = 3 + r() * 5; RO[i] = r() * TAU; SZ[i] = 0.8 + r() * 0.6;
          break;
      }
    }
    for (let i = 0; i < n; i++) spawn(i, true);
    if (kind === 'birds' || kind === 'seagulls') { flock.wait = R() * (kind === 'birds' ? 3 : 2); }

    function launchFlock() {
      const r = R, birds = kind === 'birds';
      const dir = r() < 0.5 ? 1 : -1;
      const sp = birds ? 95 + r() * 40 : 42 + r() * 18;
      const ang = (r() - 0.5) * 0.5;
      flock.vx = Math.cos(ang) * sp * dir; flock.vy = Math.sin(ang) * sp;
      flock.x = dir > 0 ? A.x - 60 : A.x + A.w + 60;
      flock.y = A.y + A.h * (0.15 + r() * 0.7);
      flock.m = birds ? 1 + ((r() * Math.min(n, 5)) | 0) : 1 + ((r() * Math.min(n, 3)) | 0);
      flock.on = true; flock.hd = Math.atan2(flock.vy, flock.vx);
    }

    function step(dt, t) {
      const r = R;
      const wnd = wind(t);
      switch (kind) {
        case 'petals': case 'leaves': {
          const lv = kind === 'leaves', amp = lv ? 26 : 15;
          for (let i = 0; i < n; i++) {
            if (ST[i] === 0) {
              L[i] += dt;
              const s = Math.sin(t * VY[i] + PH[i]);
              Z[i] -= VZ[i] * dt * (0.75 + 0.25 * Math.abs(s));
              X[i] += (wnd + s * amp) * dt;
              Y[i] += (2.5 + Math.cos(t * VY[i] * 0.5 + PH[i]) * 4) * dt;
              RO[i] += VX[i] * dt;
              if (Z[i] <= 0) { Z[i] = 0; ST[i] = 1; L[i] = 2.5 + r() * 3.5; }
            } else {
              L[i] -= dt;
              if (L[i] <= 0) spawn(i, false);
            }
            if (X[i] > A.x + A.w + 24) X[i] -= A.w + 40;
            if (Y[i] > A.y + A.h + 24) Y[i] -= A.h + 30;
          }
          break;
        }
        case 'fireflies':
          for (let i = 0; i < n; i++) {
            const sp = SZ[i];
            E1[i] += Math.sin(t * 0.07 + PH[i]) * dt * 4;
            E2[i] += Math.cos(t * 0.06 + PH[i] * 1.7) * dt * 3;
            if (E1[i] < A.x) E1[i] += A.w; else if (E1[i] > A.x + A.w) E1[i] -= A.w;
            if (E2[i] < A.y) E2[i] += A.h; else if (E2[i] > A.y + A.h) E2[i] -= A.h;
            X[i] = E1[i] + Math.sin(t * 0.55 * sp + PH[i]) * 18 + Math.sin(t * 1.7 * sp + PH[i] * 2) * 5;
            Y[i] = E2[i] + Math.cos(t * 0.48 * sp + PH[i] * 1.3) * 13 + Math.sin(t * 1.3 * sp + PH[i]) * 4;
          }
          break;
        case 'dust':
          for (let i = 0; i < n; i++) {
            X[i] += (Math.sin(t * 0.31 + PH[i]) * 3.2 + 0.8) * dt;
            Y[i] += (Math.cos(t * 0.27 + PH[i] * 1.7) * 2.6 - 0.5) * dt;
            if (X[i] > A.x + A.w) X[i] -= A.w; else if (X[i] < A.x) X[i] += A.w;
            if (Y[i] > A.y + A.h) Y[i] -= A.h; else if (Y[i] < A.y) Y[i] += A.h;
          }
          break;
        case 'motes':
          for (let i = 0; i < n; i++) {
            L[i] += dt * VZ[i];
            Y[i] -= VY[i] * dt;
            X[i] += (Math.sin(t * 0.8 + PH[i]) * 6 + wnd * 0.3) * dt;
            if (L[i] >= 1) spawn(i, false);
          }
          break;
        case 'smoke': case 'steam': {
          const D = kind === 'smoke' ? 5.2 : 2.3;
          for (let i = 0; i < n; i++) {
            L[i] += dt / D;
            if (L[i] >= 1) { spawn(i, false); }
          }
          break;
        }
        case 'bubbles':
          for (let i = 0; i < n; i++) {
            if (ST[i] === 0) {
              Y[i] -= VY[i] * dt * (1 + (1 - (Y[i] - A.y) / A.h) * 0.4);
              X[i] = E1[i] + Math.sin(t * 3.1 + PH[i]) * 1.6;
              if (Y[i] <= A.y + 2) { ST[i] = 1; L[i] = 0; }
            } else if (ST[i] === 1) {
              L[i] += dt / 0.22;
              if (L[i] >= 1) spawn(i, false);
            } else {
              L[i] -= dt;
              if (L[i] <= 0) { ST[i] = 0; Y[i] = A.y + A.h; }
            }
          }
          break;
        case 'snow':
          for (let i = 0; i < n; i++) {
            if (ST[i] === 0) {
              L[i] += dt;
              Z[i] -= VZ[i] * dt;
              X[i] += (wnd * 0.6 + Math.sin(t * VY[i] + PH[i]) * 9) * dt;
              if (Z[i] <= 0) { Z[i] = 0; ST[i] = 1; L[i] = 1 + r() * 1.5; }
            } else { L[i] -= dt; if (L[i] <= 0) spawn(i, false); }
            if (X[i] > A.x + A.w + 10) X[i] -= A.w + 20;
          }
          break;
        case 'rainSplash':
          for (let i = 0; i < n; i++) {
            if (ST[i] === 0) { L[i] -= dt; if (L[i] <= 0) { ST[i] = 1; L[i] = 0; X[i] = A.x + r() * A.w; Y[i] = A.y + r() * A.h; } }
            else { L[i] += dt / 0.42; if (L[i] >= 1) { ST[i] = 0; L[i] = r() * 0.5; } }
          }
          break;
        case 'butterflies':
          for (let i = 0; i < n; i++) {
            const s = SZ[i];
            if (ST[i] === 0) {
              const dx = E1[i] - X[i], dy = E2[i] - Y[i], d = Math.hypot(dx, dy);
              const want = Math.atan2(dy, dx) + Math.sin(t * 2.3 + PH[i]) * 0.9;
              let da = want - RO[i];
              da -= Math.round(da / TAU) * TAU;
              RO[i] += clamp(da, -3.2 * dt, 3.2 * dt);
              const sp = 24 * s;
              X[i] += Math.cos(RO[i]) * sp * dt; Y[i] += Math.sin(RO[i]) * sp * dt * 0.85;
              Z[i] += ((18 + Math.sin(t * 1.7 + PH[i]) * 7) - Z[i]) * Math.min(1, dt * 2);
              PH[i] += dt * 21;
              if (d < 10) {
                if (r() < 0.4) { ST[i] = 1; }
                E1[i] = A.x + r() * A.w; E2[i] = A.y + r() * A.h;
              }
            } else if (ST[i] === 1) {
              Z[i] -= 12 * dt; PH[i] += dt * 14;
              if (Z[i] <= 3) { Z[i] = 3; ST[i] = 2; L[i] = 2 + r() * 4; }
            } else {
              PH[i] += dt * (2 + Math.sin(t + i) * 1.2);
              L[i] -= dt;
              if (L[i] <= 0) ST[i] = 0;
            }
          }
          break;
        case 'birds': case 'seagulls': {
          if (!flock.on) {
            flock.wait -= dt;
            if (flock.wait <= 0 && (always || gateFor(kind) > 0.2)) launchFlock();
          } else {
            const gull = kind === 'seagulls';
            if (gull) {
              const base = Math.atan2(flock.vy, flock.vx);
              flock.hd = base + Math.sin(t * 0.45 + flock.wait) * 0.28;
            } else flock.hd = Math.atan2(flock.vy, flock.vx) + Math.sin(t * 1.1) * 0.06;
            const sp = Math.hypot(flock.vx, flock.vy);
            flock.x += Math.cos(flock.hd) * sp * dt; flock.y += Math.sin(flock.hd) * sp * dt;
            if (flock.x < A.x - 160 || flock.x > A.x + A.w + 160) {
              flock.on = false; flock.wait = gull ? 3 + r() * 6 : 5 + r() * 9;
            }
          }
          for (let i = 0; i < n; i++) PH[i] += dt * VX[i];
          break;
        }
        case 'confetti':
          for (let i = 0; i < n; i++) {
            Y[i] += VY[i] * dt;
            X[i] += (Math.sin(t * 1.6 + PH[i]) * 14 + wnd * 0.4) * dt;
            RO[i] += VX[i] * dt * 0.6;
            if (Y[i] > A.y + A.h) spawn(i, false);
            if (X[i] > A.x + A.w + 10) X[i] -= A.w + 20;
          }
          break;
      }
      if (B) stepBurst(dt);
    }

    function update(dt) {
      if (!(dt > 0)) return;
      if (dt > 0.1) dt = 0.1;
      lastFrame = frame;
      const t = game.time || 0;
      lastT = t;
      const target = always ? 1 : gateFor(kind);
      vis += (target - vis) * Math.min(1, dt * 1.2);
      if (vis < 0.003 && target < 0.003 && !B) { vis = 0; return; }
      step(dt, t);
    }

    // ---- draw helpers per kind
    function drawPetal(ctx, i, t, a) {
      const x = X[i], y = Y[i], z = Z[i], s = SZ[i];
      const sw = Math.sin(t * VY[i] + PH[i]);
      if (z > 0.5) {
        ctx.globalAlpha = a * 0.13 * (1 - Math.min(1, z / 140));
        ctx.fillStyle = '#2c2238';
        ctx.beginPath(); ctx.ellipse(x + z * 0.32, y + 1, 2.2 * s, 1 * s, 0, 0, TAU); ctx.fill();
      }
      const f = Math.cos(RO[i]);
      ctx.globalAlpha = a;
      ctx.fillStyle = f >= 0 ? pal[C[i]] : palUnder[C[i]];
      const rx = (0.8 + 3.2 * Math.abs(f)) * s, ry = 2.4 * s, an = RO[i] * 0.25 + sw * 0.7;
      ctx.beginPath();
      ctx.ellipse(x, y - z, rx, ry, an, 0, TAU);
      ctx.fill();
      if (f >= 0) {
        ctx.globalAlpha = a * 0.45; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.ellipse(x - Math.cos(an) * rx * 0.25, y - z - Math.sin(an) * rx * 0.25 - ry * 0.25, rx * 0.45, ry * 0.35, an, 0, TAU); ctx.fill();
      }
    }
    function drawLeaf(ctx, i, t, a) {
      const x = X[i], y = Y[i], z = Z[i], s = SZ[i];
      const sw = Math.sin(t * VY[i] + PH[i]);
      if (z > 0.5) {
        ctx.globalAlpha = a * 0.13 * (1 - Math.min(1, z / 160));
        ctx.fillStyle = '#2c2238';
        ctx.beginPath(); ctx.ellipse(x + z * 0.32, y + 1, 3 * s, 1.3 * s, 0, 0, TAU); ctx.fill();
      }
      const flip = Math.cos(RO[i]), fl = 0.4 + 0.6 * Math.abs(flip);
      const ang = sw * 0.9 + RO[i] * 0.15, ca = Math.cos(ang), sa = Math.sin(ang);
      const L_ = 5.2 * s, W_ = 3.3 * s * fl;
      const cx = x, cy = y - z;
      // leaf outline as two quadratic arcs, rotated manually (no save/restore)
      const tx = ca * L_, ty = sa * L_, nx = -sa * W_, ny = ca * W_;
      ctx.globalAlpha = a;
      ctx.fillStyle = flip >= 0 ? pal[C[i]] : palUnder[C[i]];
      ctx.beginPath();
      ctx.moveTo(cx - tx, cy - ty);
      ctx.quadraticCurveTo(cx + nx * 2, cy + ny * 2, cx + tx, cy + ty);
      ctx.quadraticCurveTo(cx - nx * 2, cy - ny * 2, cx - tx, cy - ty);
      ctx.fill();
      ctx.strokeStyle = palRib[C[i]]; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(cx - tx * 1.25, cy - ty * 1.25); ctx.lineTo(cx + tx * 0.8, cy + ty * 0.8); ctx.stroke();
    }
    function drawButterfly(ctx, i, t, a) {
      const s = SZ[i], z = Z[i], x = X[i], y = Y[i];
      const pr = Array.isArray(pal[0]) ? pal[C[i] % pal.length] : PAL.butterflies[C[i] % PAL.butterflies.length];
      const flapping = ST[i] !== 2;
      const o = flapping ? 0.14 + 0.86 * Math.abs(Math.cos(PH[i])) : 0.55 + 0.45 * Math.abs(Math.cos(PH[i]));
      const bob = flapping ? Math.sin(PH[i] * 2) * 0.9 : 0;
      ctx.globalAlpha = a * 0.14;
      ctx.fillStyle = '#2c2238';
      ctx.beginPath(); ctx.ellipse(x + z * 0.3, y + 1, (1.4 + 3 * o) * s, 1.2 * s, 0, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(x, y - z - bob);
      ctx.rotate(RO[i] + Math.PI / 2);
      ctx.scale(s, s);
      ctx.globalAlpha = a;
      for (let side = -1; side <= 1; side += 2) {
        ctx.fillStyle = pr[0];
        ctx.strokeStyle = pr[1]; ctx.lineWidth = 0.55;
        ctx.beginPath(); ctx.ellipse(side * (0.6 + o * 2.6), -1.2, 0.3 + 3.1 * o, 2.5, side * -0.55, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(side * (0.5 + o * 1.9), 1.9, 0.3 + 2.2 * o, 1.8, side * 0.5, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pr[1];
        ctx.beginPath(); ctx.ellipse(side * (0.6 + o * 4.0), -2.2, 0.15 + 0.75 * o, 0.7, 0, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#4b3a33';
      ctx.beginPath(); ctx.ellipse(0, 0.3, 0.75, 3, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4b3a33'; ctx.lineWidth = 0.4;
      ctx.beginPath(); ctx.moveTo(-0.3, -2.6); ctx.lineTo(-1.3, -4.6); ctx.moveTo(0.3, -2.6); ctx.lineTo(1.3, -4.6); ctx.stroke();
      ctx.restore();
    }
    function drawBird(ctx, gx, gy, hd, s, ph, glide, gull, a, H) {
      const o = glide ? 1 : 0.3 + 0.7 * Math.abs(Math.cos(ph));
      const sp = (gull ? 8.5 : 7) * o;
      const ca = Math.cos(hd), sa = Math.sin(hd);
      // ground shadow, offset like everything else (light from top-left)
      ctx.globalAlpha = a * (gull ? 0.1 : 0.12);
      ctx.fillStyle = '#2c2238';
      const sx = gx + H * 0.3, sy = gy;
      ctx.beginPath(); ctx.ellipse(sx, sy, (2 + sp * 0.75) * s, 1.5 * s, hd + Math.PI / 2, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(gx, gy - H);
      ctx.transform(ca * s, sa * s, -sa * s, ca * s, 0, 0);
      ctx.globalAlpha = a;
      const body = gull ? '#fbfaf5' : '#7a6150', wing = gull ? '#d8dde3' : '#94775f', head = gull ? '#f4f3ee' : '#5d483b';
      // wings
      ctx.fillStyle = wing;
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        ctx.moveTo(1.6, 0);
        ctx.quadraticCurveTo(0.8, side * sp * 0.95, -1.8, side * sp);
        ctx.quadraticCurveTo(-1.2, side * sp * 0.45, -2.4, 0);
      }
      ctx.fill();
      if (gull) {
        ctx.fillStyle = '#4f5560';
        for (let side = -1; side <= 1; side += 2) { ctx.beginPath(); ctx.ellipse(-1.6, side * sp * 0.93, 1, 0.9 * o + 0.2, 0, 0, TAU); ctx.fill(); }
      }
      // tail
      ctx.fillStyle = gull ? '#e9ebee' : '#6a5345';
      ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-6, 1.7); ctx.lineTo(-5.4, 0); ctx.lineTo(-6, -1.7); ctx.closePath(); ctx.fill();
      // body + head + beak
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(-0.4, 0, 4, 1.7, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = head;
      ctx.beginPath(); ctx.arc(3.4, 0, 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = gull ? '#f2b03a' : '#e8b54a';
      ctx.beginPath(); ctx.moveTo(4.7, -0.5); ctx.lineTo(6.1, 0); ctx.lineTo(4.7, 0.5); ctx.fill();
      ctx.restore();
    }

    function draw(ctx, view, t) {
      if (t == null) t = game.time || 0;
      if (lastFrame !== frame) {          // the caller did not update this frame: do it here
        const dt = lastT < 0 ? 0.016 : t - lastT;
        update(dt > 0 ? dt : 0.016);
      }
      if (vis < 0.01 && !B) return;
      const v = view && view.w ? view : viewRect();
      const vx0 = v.x - 40, vx1 = v.x + v.w + 40, vy0 = v.y - 60, vy1 = v.y + v.h + 160;
      if (kind !== 'birds' && kind !== 'seagulls' && (A.x > vx1 + 80 || A.x + A.w < vx0 - 80 || A.y > vy1 || A.y + A.h < vy0 - 80)) { if (B) drawBurst(ctx, v); return; }
      ctx.save();
      const a = vis;
      switch (kind) {
        case 'petals': case 'leaves':
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const life = ST[i] === 0 ? Math.min(1, L[i] / 0.8) : Math.min(1, L[i] / 1.2);
            if (life <= 0.01) continue;
            if (kind === 'petals') drawPetal(ctx, i, t, a * life); else drawLeaf(ctx, i, t, a * life);
          }
          break;
        case 'fireflies': {
          ctx.globalCompositeOperation = 'lighter';
          const g = tinted(pal[0] === '#e8ff86' ? '#c8ff5a' : pal[0], 'glow');
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i] - Z[i] - Math.sin(t * 0.9 + PH[i]) * 5;
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const p = Math.sin(t * RO[i] + PH[i] * 3 + L[i]);
            const b = p > 0 ? p * p : 0;
            const k = a * (0.22 + 0.78 * b);
            const r = 8 + 9 * b;
            ctx.globalAlpha = k * 0.75;
            ctx.drawImage(g, x - r, y - r, r * 2, r * 2);
            if (b > 0.2) light(x, y + Z[i] * 0.5, 30, '#d6ff7a', b * 0.45 * a);
            ctx.globalAlpha = Math.min(1, k * 1.2);
            ctx.fillStyle = '#f7ffd0';
            ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
          }
          break;
        }
        case 'dust': {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = pal[0] === '#ffffff' ? '#fff3d6' : pal[0];
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const tw = 0.5 + 0.5 * Math.sin(t * RO[i] + PH[i]);
            ctx.globalAlpha = a * (0.12 + 0.45 * tw * tw);
            const s = SZ[i];
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          }
          break;
        }
        case 'motes': {
          const g = tinted(pal[0], 'glow');
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const env = Math.sin(L[i] * Math.PI);
            const tw = 0.5 + 0.5 * Math.sin(t * RO[i] * 2 + PH[i]);
            const k = a * env * (0.35 + 0.65 * tw);
            if (k < 0.02) continue;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = k * 0.45;
            const r = 3 + 2.5 * SZ[i];
            ctx.drawImage(g, x - r, y - r, r * 2, r * 2);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = k;
            ctx.fillStyle = '#fffbe8';
            ctx.fillRect(x - 0.7, y - 0.7, 1.4 * SZ[i], 1.4 * SZ[i]);
          }
          break;
        }
        case 'smoke': case 'steam': {
          const smoke = kind === 'smoke';
          const spr = tinted(pal[0] !== '#ffffff' ? pal[0] : smoke ? '#ece8f0' : '#ffffff', 'puff');
          const sprDark = smoke ? tinted('#c9c3d2', 'puff') : null;
          const wn = wind(t) / 10;
          for (let i = 0; i < n; i++) {
            const age = L[i];
            if (age <= 0) continue;
            const s = SZ[i];
            const rise = smoke ? age : Math.pow(age, 0.8);
            const px = E1[i] + wn * Math.pow(age, 1.5) * A.h * (smoke ? 0.55 : 0.25) + Math.sin(age * (smoke ? 6 : 7) + PH[i]) * (smoke ? 3 : 4) * (0.3 + age);
            const py = A.y + A.h - rise * A.h;
            const r = (smoke ? 3 + age * 13 : 3.2 + age * 11) * s;
            const al = smooth(age / 0.12) * Math.pow(1 - age, smoke ? 1.4 : 1.2) * (smoke ? 0.62 : 0.8) * a;
            if (al < 0.01) continue;
            if (sprDark) { ctx.globalAlpha = al * 0.55; ctx.drawImage(sprDark, px - r + r * 0.18, py - r + r * 0.22, r * 2, r * 2); }
            ctx.globalAlpha = al;
            ctx.drawImage(spr, px - r, py - r, r * 2, r * 2);
          }
          break;
        }
        case 'bubbles':
          ctx.lineWidth = 0.8;
          for (let i = 0; i < n; i++) {
            if (ST[i] === 2) continue;
            const x = X[i], y = Y[i], s = SZ[i] * (1 + (1 - (y - A.y) / A.h) * 0.35);
            if (ST[i] === 1) {
              const k = L[i];
              ctx.globalAlpha = a * (1 - k) * 0.8;
              ctx.strokeStyle = '#ffffff';
              ctx.beginPath(); ctx.arc(x, y, s * (1 + k * 1.6), 0, TAU); ctx.stroke();
              continue;
            }
            ctx.globalAlpha = a * 0.18; ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
            ctx.globalAlpha = a * 0.75; ctx.strokeStyle = '#f4fdff';
            ctx.stroke();
            ctx.globalAlpha = a * 0.95;
            ctx.fillRect(x - s * 0.5, y - s * 0.55, Math.max(0.8, s * 0.45), Math.max(0.8, s * 0.45));
          }
          break;
        case 'snow': {
          const spr = mask('soft');
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i] - Z[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const life = ST[i] === 0 ? Math.min(1, L[i] / 0.6) : Math.min(1, L[i] / 0.8);
            const r = 1.3 + SZ[i] * 1.3;
            ctx.globalAlpha = a * life * 0.95;
            ctx.drawImage(spr, x - r, y - r, r * 2, r * 2);
          }
          break;
        }
        case 'rainSplash':
          ctx.strokeStyle = '#e8f3ff'; ctx.fillStyle = '#e8f3ff'; ctx.lineWidth = 0.8;
          for (let i = 0; i < n; i++) {
            if (ST[i] !== 1) continue;
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const k = L[i], s = SZ[i], rr = (1 + k * 5.5) * s;
            ctx.globalAlpha = a * (1 - k) * 0.7;
            ctx.beginPath(); ctx.ellipse(x, y, rr, rr * 0.42, 0, 0, TAU); ctx.stroke();
            if (k < 0.6) {
              const hk = Math.sin((k / 0.6) * Math.PI) * 4.5 * s, sp = k * 7 * s;
              ctx.globalAlpha = a * (1 - k / 0.6) * 0.85;
              ctx.fillRect(x - sp - 0.5, y - hk - 0.5, 1.1, 1.1);
              ctx.fillRect(x + sp * 0.8 - 0.5, y - hk * 1.2 - 0.5, 1.1, 1.1);
              ctx.fillRect(x + sp * 0.2 - 0.4, y - hk * 1.5 - 0.4, 0.9, 0.9);
            }
          }
          break;
        case 'butterflies':
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            drawButterfly(ctx, i, t, a);
          }
          break;
        case 'birds': case 'seagulls': {
          if (!flock.on) break;
          const gull = kind === 'seagulls', H = gull ? 95 : 75;
          const ca = Math.cos(flock.hd), sa = Math.sin(flock.hd);
          for (let i = 0; i < Math.min(flock.m, n); i++) {
            const ox = E1[i], oy = E2[i];
            const gx = flock.x + ox * ca - oy * sa + Math.sin(t * 1.3 + i) * 2;
            const gy = flock.y + ox * sa + oy * ca + Math.cos(t * 1.1 + i * 2) * 2;
            if (gx < vx0 - 60 || gx > vx1 + 60 || gy < vy0 || gy > vy1 + H) continue;
            const glide = gull ? Math.sin(t * 0.55 + i * 1.7) > -0.35 : Math.sin(t * 0.9 + i * 1.3) > 0.55;
            drawBird(ctx, gx, gy, flock.hd + (gull ? Math.sin(t * 0.8 + i) * 0.08 : 0), SZ[i], PH[i], glide, gull, a, H);
          }
          break;
        }
        case 'confetti':
          for (let i = 0; i < n; i++) {
            const x = X[i], y = Y[i];
            if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
            const s = SZ[i], ro = RO[i] + Math.sin(t * 2 + PH[i]) * 0.5;
            const fl = Math.cos(t * VX[i] + PH[i]);
            const hw = 3.2 * s, hh = 1.7 * s * fl;
            const c = Math.cos(ro), sn = Math.sin(ro);
            ctx.globalAlpha = a;
            ctx.fillStyle = Math.abs(fl) < 0.3 ? shadeConf[C[i] % shadeConf.length] : pal[C[i] % pal.length];
            ctx.beginPath();
            ctx.moveTo(x + c * hw - sn * hh, y + sn * hw + c * hh);
            ctx.lineTo(x - c * hw - sn * hh, y - sn * hw + c * hh);
            ctx.lineTo(x - c * hw + sn * hh, y - sn * hw - c * hh);
            ctx.lineTo(x + c * hw + sn * hh, y + sn * hw - c * hh);
            ctx.fill();
          }
          break;
      }
      ctx.restore();
      if (B) drawBurst(ctx, v);
    }
    const shadeConf = kind === 'confetti' ? pal.map((c) => shade(c, 0.72)) : null;

    // ---- one-shot bursts (petal/confetti/leaf showers at a point): em.burst(x, y, n)
    function burst(x, y, cnt) {
      if (!B) {
        const M = 64;
        B = { M, x: new Float32Array(M), y: new Float32Array(M), z: new Float32Array(M), vx: new Float32Array(M), vy: new Float32Array(M), vz: new Float32Array(M),
          l: new Float32Array(M), c: new Uint8Array(M), ro: new Float32Array(M), head: 0, live: 0 };
      }
      const r = R, k = cnt ?? 16;
      for (let j = 0; j < k; j++) {
        const i = B.head; B.head = (B.head + 1) % B.M;
        const ang = r() * TAU, sp = 25 + r() * 70;
        B.x[i] = x; B.y[i] = y; B.z[i] = 6 + r() * 6;
        B.vx[i] = Math.cos(ang) * sp; B.vy[i] = Math.sin(ang) * sp * 0.5;
        B.vz[i] = 70 + r() * 90; B.l[i] = 1; B.c[i] = (r() * pal.length) | 0; B.ro[i] = r() * TAU;
      }
      B.live = 2.6;
    }
    function stepBurst(dt) {
      if (B.live <= 0) return;
      B.live -= dt;
      const g = kind === 'confetti' ? 150 : kind === 'bubbles' ? -30 : 110;
      for (let i = 0; i < B.M; i++) {
        if (B.l[i] <= 0) continue;
        B.x[i] += B.vx[i] * dt; B.y[i] += B.vy[i] * dt;
        B.z[i] += B.vz[i] * dt; B.vz[i] -= g * dt;
        const drag = Math.pow(0.25, dt);
        B.vx[i] *= drag; B.vy[i] *= drag; if (B.vz[i] < -40) B.vz[i] = -40 + (B.vz[i] + 40) * drag;
        if (B.z[i] < 0) { B.z[i] = 0; B.vz[i] = 0; B.vx[i] *= 0.5; B.vy[i] *= 0.5; }
        B.ro[i] += dt * 6;
        B.l[i] -= dt / 2.4;
      }
    }
    function drawBurst(ctx, v) {
      if (B.live <= 0) return;
      ctx.save();
      for (let i = 0; i < B.M; i++) {
        const l = B.l[i];
        if (l <= 0) continue;
        const x = B.x[i], y = B.y[i] - B.z[i];
        ctx.globalAlpha = Math.min(1, l * 2.5);
        const col = pal[B.c[i] % pal.length];
        ctx.fillStyle = Array.isArray(col) ? col[0] : col;
        const f = Math.cos(B.ro[i]);
        ctx.beginPath();
        ctx.ellipse(x, y, 0.6 + 2.2 * Math.abs(f), 1.4, B.ro[i] * 0.3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    return {
      kind, area: A, get count() { return n; }, get visible() { return vis; },
      update, draw, burst, setArea,
    };
  }

  // ------------------------------------------------------------------ water extras
  let causticPat = null, cbuf = null, cbc = null;
  // soft water mask (1/8 res, blurred, eroded) so caustics fade out before the shore; cached per rect/key
  const MASK_S = 8, maskCache = new Map();
  function waterMask(rect, isW, key) {
    const k = (key != null ? key + '|' : '') + rect.x + ',' + rect.y + ',' + rect.w + ',' + rect.h;
    let m = maskCache.get(k);
    if (m !== undefined) return m;
    const W = Math.ceil(rect.w / MASK_S), H = Math.ceil(rect.h / MASK_S);
    if (W * H > 300000 || W < 1 || H < 1) { maskCache.set(k, null); return null; }
    let a = new Float32Array(W * H), b = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) a[j * W + i] = isW(rect.x + i * MASK_S + 4, rect.y + j * MASK_S + 4) ? 1 : 0;
    for (let pass = 0; pass < 3; pass++) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let sum = 0, cnt = 0;
        for (let dj = -1; dj <= 1; dj++) { const jj = j + dj; if (jj < 0 || jj >= H) continue; for (let di = -1; di <= 1; di++) { const ii = i + di; if (ii < 0 || ii >= W) continue; sum += a[jj * W + ii]; cnt++; } }
        b[j * W + i] = sum / cnt;
      }
      const t = a; a = b; b = t;
    }
    m = mkCanvas(W, H);
    const g = m.getContext('2d'), img = g.createImageData(W, H), d = img.data;
    for (let q = 0; q < W * H; q++) {
      let v = clamp((a[q] - 0.55) / 0.42, 0, 1); v = v * v * (3 - 2 * v);
      d[q * 4] = 255; d[q * 4 + 1] = 255; d[q * 4 + 2] = 255; d[q * 4 + 3] = v * 255;
    }
    g.putImageData(img, 0, 0);
    if (maskCache.size > 24) maskCache.clear();
    maskCache.set(k, m);
    return m;
  }
  function tileLayer(ctx, tex, x0, y0, x1, y1, ox, oy, s, alpha) {
    if (!causticPat) causticPat = ctx.createPattern(tex, 'repeat');
    if (!causticPat) return;
    const S = tex.width * s;
    ox = ((ox % S) + S) % S; oy = ((oy % S) + S) % S;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = causticPat;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    ctx.fillRect((x0 - ox) / s, (y0 - oy) / s, (x1 - x0) / s, (y1 - y0) / s);
    ctx.restore();
  }
  function water(ctx, rect, t, o) {
    if (!rect) return;
    o = o || {};
    const kind = o.kind || 'pond';
    const v = viewRect();
    const x0 = Math.max(rect.x, v.x - 8), y0 = Math.max(rect.y, v.y - 8);
    const x1 = Math.min(rect.x + rect.w, v.x + v.w + 8), y1 = Math.min(rect.y + rect.h, v.y + v.h + 8);
    if (x1 <= x0 || y1 <= y0) return;
    t = t ?? game.time ?? 0;
    const isW = typeof o.isWater === 'function' ? o.isWater : null;
    const nk = nightK(), rain = weatherNow() === 'rain';
    let fx_ = kind === 'river' ? 28 : kind === 'sea' ? 5 : 3, fy_ = kind === 'sea' ? 3 : 1.5;
    if (typeof o.flow === 'number') fx_ = o.flow; else if (o.flow && typeof o.flow === 'object') { fx_ = +o.flow.x || 0; fy_ = +o.flow.y || 0; }
    const seed = (o.seed ?? 0) | 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();
    // caustics: two drifting layers of a bright cell network, fading out toward the shore
    const ca = (kind === 'sea' ? 0.05 : kind === 'river' ? 0.055 : 0.08) * (1 - nk * 0.7) * (rain ? 0.5 : 1) * (o.caustics ?? 1);
    if (ca > 0.004) {
      const tex = causticTex();
      const o1x = fx_ * t * 0.5 + Math.sin(t * 0.3) * 6, o1y = fy_ * t * 0.5 + t * 2;
      const o2x = fx_ * t * 0.8 - t * 4, o2y = -t * 3 + Math.cos(t * 0.23) * 8;
      // caustics are composed in a world-res buffer, masked by a soft (blurred) water mask, then added
      const bw = Math.ceil(x1 - x0), bh = Math.ceil(y1 - y0);
      if (!cbuf) { cbuf = mkCanvas(bw, bh); cbc = cbuf.getContext('2d'); }
      if (cbuf.width < bw || cbuf.height < bh) { cbuf.width = Math.max(cbuf.width, bw); cbuf.height = Math.max(cbuf.height, bh); }
      cbc.setTransform(1, 0, 0, 1, 0, 0);
      cbc.globalCompositeOperation = 'source-over'; cbc.globalAlpha = 1;
      cbc.clearRect(0, 0, bw, bh);
      cbc.translate(-x0, -y0);
      tileLayer(cbc, tex, x0, y0, x1, y1, o1x, o1y, 1, 1);
      tileLayer(cbc, tex, x0, y0, x1, y1, o2x, o2y, 1.45, 0.75);
      cbc.setTransform(1, 0, 0, 1, 0, 0);
      const mk = isW ? waterMask(rect, isW, o.key) : null;
      if (mk) {
        cbc.globalCompositeOperation = 'destination-in'; cbc.globalAlpha = 1;
        cbc.drawImage(mk, rect.x - x0, rect.y - y0, mk.width * MASK_S, mk.height * MASK_S);
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = ca;
      ctx.drawImage(cbuf, 0, 0, bw, bh, x0, y0, bw, bh);
      ctx.globalCompositeOperation = 'source-over';
    }
    // river flow streaks
    if (kind === 'river') {
      const CS = 44, dirx = fx_ >= 0 ? 1 : -1, spd = Math.abs(fx_) || 20;
      ctx.fillStyle = '#ffffff';
      for (let gy = Math.floor(y0 / CS); gy * CS < y1; gy++) for (let gx = Math.floor(x0 / CS) - 1; gx * CS < x1; gx++) {
        const h = hash2(gx + seed, gy);
        if (h < 0.35) continue;
        const u = fract(t * spd / 110 + h * 7);
        const px = gx * CS + dirx * u * 70, py = gy * CS + hash2(gx, gy + 3) * CS;
        if (isW && !isW(px, py)) continue;
        const len = 8 + h * 12;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.32 * (1 - nk * 0.5);
        ctx.fillRect(px - len / 2, py, len, 1);
      }
    }
    // sea crests: little curls that swell and fade
    if (kind === 'sea') {
      const CS = 58;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      for (let gy = Math.floor(y0 / CS); gy * CS < y1; gy++) for (let gx = Math.floor(x0 / CS); gx * CS < x1; gx++) {
        const h = hash2(gx + seed * 3, gy + 11);
        if (h < 0.45) continue;
        const k = Math.sin(t * (0.6 + h * 0.5) + h * 40);
        if (k < 0) continue;
        const px = gx * CS + hash2(gx, gy) * CS + Math.sin(t * 0.3 + h * 9) * 4, py = gy * CS + hash2(gy, gx) * CS + k * 2;
        if (isW && !isW(px, py)) continue;
        const w = 6 + h * 8;
        ctx.globalAlpha = k * 0.4 * (1 - nk * 0.5);
        ctx.beginPath(); ctx.moveTo(px - w, py); ctx.quadraticCurveTo(px, py - 3 - k * 1.5, px + w, py); ctx.stroke();
      }
    }
    // ripples
    {
      const CS = kind === 'sea' ? 120 : 86;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9;
      for (let gy = Math.floor(y0 / CS); gy * CS < y1; gy++) for (let gx = Math.floor(x0 / CS); gx * CS < x1; gx++) {
        const h = hash2(gx * 3 + seed, gy * 5 + 1);
        if (h < (rain ? 0.1 : 0.5)) continue;
        const P = 3 + h * 3.5, a = fract(t / P + h * 13);
        let px = gx * CS + hash2(gx + 5, gy) * CS, py = gy * CS + hash2(gx, gy + 9) * CS;
        if (kind === 'river') px += fx_ * a * P * 0.6;
        if (isW && !isW(px, py)) continue;
        const r = 2 + a * 13;
        ctx.globalAlpha = (1 - a) * (1 - a) * 0.4 * Math.min(1, a * 8);
        ctx.beginPath(); ctx.ellipse(px, py, r, r * 0.42, 0, 0, TAU); ctx.stroke();
        if (a > 0.15) { const r2 = r * 0.55; ctx.globalAlpha *= 0.6; ctx.beginPath(); ctx.ellipse(px, py, r2, r2 * 0.42, 0, 0, TAU); ctx.stroke(); }
      }
    }
    // glints: sun (or moon) glitter
    {
      const CS = kind === 'sea' ? 26 : 34;
      const thr = kind === 'sea' ? 0.72 : 0.8;
      const col = nk > 0.6 ? '#dfe6ff' : '#fffdf0';
      const gs = tinted(col, 'glow');
      ctx.globalCompositeOperation = 'lighter';
      const gA = (rain ? 0.35 : 1) * (1 - nk * 0.55) * (o.glints ?? 1);
      for (let gy = Math.floor(y0 / CS); gy * CS < y1; gy++) for (let gx = Math.floor(x0 / CS); gx * CS < x1; gx++) {
        const h = hash2(gx + 101 + seed, gy - 33);
        if (h < 0.3) continue;
        const k = Math.sin(t * (1.1 + h * 1.9) + h * 60);
        if (k < thr) continue;
        const e = (k - thr) / (1 - thr);
        const px = gx * CS + hash2(gx, gy + 1) * CS, py = gy * CS + hash2(gx + 2, gy) * CS;
        if (isW && !isW(px, py)) continue;
        const w = 3 + h * 5 + e * 3;
        ctx.globalAlpha = Math.min(1, e * 1.1 * gA);
        ctx.drawImage(gs, px - w, py - 1.6, w * 2, 3.2);
        if (e > 0.6 && h > 0.7) { ctx.globalAlpha = e * 0.6 * gA; ctx.drawImage(gs, px - 2.2, py - 2.2, 4.4, 4.4); }
      }
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ lights
  const lights = Object.create(null);   // sceneId -> [light]
  let lightSeq = 1;
  function addLight(o) {
    o = o || {};
    const sc = o.scene || game.scene?.id || '_';
    const Lt = {
      scene: sc, x: +o.x || 0, y: +o.y || 0, r: +o.r || 90, color: o.color || '#ffc77d',
      intensity: o.intensity ?? 1, flicker: o.flicker ?? 0, hy: +o.hy || 0, bloom: o.bloom ?? 1,
      always: !!o.always, on: o.on ?? true, seed: lightSeq++,
    };
    (lights[sc] || (lights[sc] = [])).push(Lt);
    return Lt;
  }
  function removeLight(Lt) {
    if (!Lt) return;
    const arr = lights[Lt.scene];
    if (!arr) return;
    const i = arr.indexOf(Lt);
    if (i >= 0) arr.splice(i, 1);
  }
  function clearLights(scene) {
    if (scene == null) { for (const k in lights) delete lights[k]; return; }
    delete lights[scene];
  }
  // transient lights for this frame only (moving lanterns, campfires drawn by entities)
  const TMAX = 96, tmp = [];
  for (let i = 0; i < TMAX; i++) tmp.push({ x: 0, y: 0, r: 0, color: '#fff', intensity: 1, flicker: 0, hy: 0, bloom: 1, on: true, always: false, seed: i * 7 + 3 });
  let tmpN = 0;
  function light(x, y, r, color, intensity) {
    if (tmpN >= TMAX) return;
    const Lt = tmp[tmpN++];
    Lt.x = x; Lt.y = y; Lt.r = r || 80; Lt.color = color || '#ffc77d'; Lt.intensity = intensity ?? 1;
  }

  // ------------------------------------------------------------------ colour grade + night lighting
  // minute, ambient multiply rgb, vignette, sun glow a, sun rgb, light darkness, rays
  const GK = [
    [0, 130, 137, 200, 0.34, 0.0, 170, 150, 255, 1.0, 0],
    [285, 130, 137, 200, 0.34, 0.0, 170, 150, 255, 1.0, 0],
    [325, 172, 158, 206, 0.28, 0.05, 255, 168, 160, 0.8, 0],
    [372, 250, 214, 188, 0.17, 0.17, 255, 186, 122, 0.3, 0.7],
    [450, 255, 236, 207, 0.12, 0.15, 255, 212, 150, 0.06, 1],
    [570, 255, 249, 238, 0.09, 0.08, 255, 236, 200, 0.0, 0.35],
    [660, 255, 255, 255, 0.075, 0.05, 255, 246, 226, 0.0, 0],
    [960, 255, 255, 255, 0.075, 0.05, 255, 246, 226, 0.0, 0],
    [1045, 255, 238, 214, 0.11, 0.12, 255, 198, 140, 0.05, 0.35],
    [1105, 252, 205, 180, 0.17, 0.18, 255, 150, 112, 0.3, 0.55],
    [1155, 214, 170, 198, 0.23, 0.1, 255, 128, 150, 0.64, 0],
    [1215, 152, 148, 210, 0.3, 0.03, 190, 130, 220, 0.9, 0],
    [1275, 130, 137, 200, 0.34, 0.0, 170, 150, 255, 1.0, 0],
    [1440, 130, 137, 200, 0.34, 0.0, 170, 150, 255, 1.0, 0],
  ];
  const G = new Float32Array(11);
  function sampleGrade(m) {
    m = ((m % 1440) + 1440) % 1440;
    let i = 1;
    while (i < GK.length - 1 && GK[i][0] < m) i++;
    const a = GK[i - 1], b = GK[i];
    const k = b[0] > a[0] ? smooth((m - a[0]) / (b[0] - a[0])) : 0;
    for (let j = 1; j < 11; j++) G[j] = a[j] + (b[j] - a[j]) * k;
  }
  const PHASE_MIN = { morning: 450, day: 720, evening: 1110, night: 1350 };
  let lm = null, lmc = null, gradeFrame = -1, gradeTime = -1;
  const LM = 0.5;

  function drawLightInto(c, Lt, cam, z, k, t, scale) {
    if (!Lt.on || !(Lt.r > 0)) return;
    const fl = Lt.flicker ? 1 + Lt.flicker * (Math.sin(t * 11 + Lt.seed) * 0.07 + Math.sin(t * 6.3 + Lt.seed * 2.1) * 0.06) : 1;
    const r = Lt.r * z * scale * fl;
    const sx = (Lt.x - cam.x) * z * scale, sy = (Lt.y - cam.y) * z * scale;
    if (sx + r < 0 || sy + r < 0 || sx - r > c.canvas.width || sy - r > c.canvas.height) return;
    const spr = tinted(Lt.color, 'light'), I = k * (Lt.intensity ?? 1) * fl;
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = Math.min(1, I * 0.88);
    c.drawImage(spr, sx - r, sy - r, r * 2, r * 2);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = Math.min(1, I * 0.22);
    c.drawImage(spr, sx - r * 0.4, sy - r * 0.4, r * 0.8, r * 0.8);
  }

  function grade(ctx, w, h, o) {
    if (!(w > 0 && h > 0)) return;
    const now = game.time || 0;
    if (gradeFrame === frame && gradeTime === now) { tmpN = 0; return; }   // once per frame
    gradeFrame = frame; gradeTime = now;
    o = o || {};
    const t = game.time || 0;
    const m = Number.isFinite(o.minutes) ? o.minutes : (o.phase && PHASE_MIN[o.phase]) || minutesNow();
    sampleGrade(m);
    let ar = G[1], ag = G[2], ab = G[3], vig = G[4], sunA = G[5], dark = G[9], rays = G[10];
    const sr = G[6], sg = G[7], sb = G[8];
    const weather = o.weather || weatherNow(), indoor = !!o.indoor;
    let desat = 0, haze = 0;
    if (indoor) {
      const k = dark;
      ar = lerp(255, 226, k); ag = lerp(251, 200, k); ab = lerp(244, 190, k);
      if (m >= 330 && m < 600) { ag -= 5 * (1 - k); ab -= 14 * (1 - k); }
      vig = 0.13 + 0.12 * k; sunA *= 0.3; rays = 0; dark = 0.3 + 0.7 * k;
    } else if (weather === 'rain') {
      ar *= 0.86; ag *= 0.895; ab *= 0.975; vig += 0.06; sunA *= 0.12; rays = 0; dark = Math.max(dark, 0.16); desat = 0.24;
    } else if (weather === 'cloudy') {
      ar *= 0.955; ag *= 0.96; ab *= 0.985; sunA *= 0.4; rays *= 0.15; vig += 0.02; desat = 0.1;
    } else if (weather === 'snow') {
      ar *= 0.975; ag *= 0.99; sunA *= 0.45; rays = 0; haze = 0.07; desat = 0.12;
    }
    const nk = indoor ? 0 : nightK(m);
    desat = Math.min(0.4, desat + nk * 0.2);   // moonlight is a little less saturated (never periwinkle)
    // 1) light map: ambient colour, darker corners, light pools
    const W = Math.ceil(w * LM), H = Math.ceil(h * LM);
    if (!lm) { lm = mkCanvas(W, H); lmc = lm.getContext('2d'); }
    if (lm.width !== W || lm.height !== H) { lm.width = W; lm.height = H; }
    const c = lmc;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    c.fillStyle = `rgb(${ar | 0},${ag | 0},${ab | 0})`;
    c.fillRect(0, 0, W, H);
    if (vig > 0.005) { c.globalAlpha = Math.min(1, vig); c.drawImage(vignetteSprite(), -W * 0.04, -H * 0.04, W * 1.08, H * 1.08); }
    const cam = game.camera || { x: 0, y: 0 }, z = game.zoom || 1;
    if (dark > 0.02) {
      c.globalCompositeOperation = 'lighter';
      const arr = lights[game.scene?.id];
      if (arr) for (let i = 0; i < arr.length; i++) drawLightInto(c, arr[i], cam, z, arr[i].always ? 1 : dark, t, LM);
      for (let i = 0; i < tmpN; i++) drawLightInto(c, tmp[i], cam, z, dark, t, LM);
      const p = game.player;
      if (p && o.playerLight !== false) {
        PL.x = p.x; PL.y = p.y - 14; PL.r = indoor ? 90 : 140; PL.intensity = indoor ? 0.3 : 0.55;
        drawLightInto(c, PL, cam, z, dark, t, LM);
      }
    }
    // 2) composite onto the frame
    ctx.save();
    if (desat > 0) { ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = desat; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1;
    ctx.drawImage(lm, 0, 0, W, H, 0, 0, w, h);
    // moonlight lift: keeps night blue-violet and readable instead of muddy
    if (nk > 0.01) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = nk * nk * 0.5; ctx.fillStyle = '#1c2348'; ctx.fillRect(0, 0, w, h); }
    // warm sun glow from the top-left
    if (sunA > 0.005) {
      ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = Math.min(1, sunA * 0.75);
      ctx.drawImage(tinted([sr, sg, sb], 'glow'), -w * 0.55, -h * 0.85, w * 1.5, h * 1.7);
    }
    // sun rays at golden hours
    if (rays > 0.01 && weather === 'sunny' && !indoor) {
      ctx.globalCompositeOperation = 'lighter';
      const spr = tinted([sr, Math.min(255, sg + 20), Math.min(255, sb + 40)], 'shaft');
      const camx = cam.x * z;
      for (let i = 0; i < 4; i++) {
        const bw = w * (0.07 + 0.05 * hash1(i + 3)), len = h * 1.5;
        const bx = fract(i * 0.29 + 0.07 - camx * 0.00012) * w * 1.25 - w * 0.2;
        const k = rays * (0.055 + 0.025 * Math.sin(t * 0.21 + i * 1.9));
        ctx.globalAlpha = Math.max(0, k);
        ctx.setTransform(game.dpr || 1, 0, 0, game.dpr || 1, 0, 0);
        ctx.translate(bx, -h * 0.12);
        ctx.transform(1, 0, 0.62, 1, 0, 0);
        ctx.drawImage(spr, -bw / 2, 0, bw, len);
      }
      ctx.setTransform(game.dpr || 1, 0, 0, game.dpr || 1, 0, 0);
    }
    // bloom halos around light sources at dusk/night
    if (dark > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      const arr = lights[game.scene?.id];
      const drawBloom = (Lt, k) => {
        if (!Lt.on || !(Lt.bloom > 0)) return;
        const fl = Lt.flicker ? 1 + Lt.flicker * Math.sin(t * 9 + Lt.seed) * 0.08 : 1;
        const r = Lt.r * z * 0.42 * fl * Lt.bloom;
        const sx = (Lt.x - cam.x) * z, sy = (Lt.y - Lt.hy - cam.y) * z;
        if (sx + r < 0 || sy + r < 0 || sx - r > w || sy - r > h) return;
        ctx.globalAlpha = Math.min(1, k * 0.3 * (Lt.intensity ?? 1));
        ctx.drawImage(tinted(Lt.color, 'glow'), sx - r, sy - r, r * 2, r * 2);
      };
      if (arr) for (let i = 0; i < arr.length; i++) drawBloom(arr[i], arr[i].always ? 1 : dark);
      for (let i = 0; i < tmpN; i++) drawBloom(tmp[i], dark);
    }
    if (haze > 0) { ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = haze; ctx.fillStyle = '#dfe8f5'; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
    tmpN = 0;
  }
  const PL = { x: 0, y: 0, r: 130, color: '#ffe6c4', intensity: 0.6, flicker: 0, hy: 0, bloom: 0, on: true, always: false, seed: 1 };

  // ------------------------------------------------------------------ public API
  const fx = {
    shadow, glow, lightShaft, sparkle, emitter, water, grade, ripple, footDust,
    addLight, removeLight, clearLights, light,
    lights: (scene) => lights[scene ?? game.scene?.id] || [],
    night: (m) => nightK(m),
  };
  game.kit.fx = fx;

  game.registerSystem?.({ id: 'fx', update() { frame++; } });

  // ------------------------------------------------------------------ demo scene (only with ?demo)
  if (typeof location !== 'undefined' && /demo/.test(location.search || '')) installDemo();

  function installDemo() {
    const TILE = game.TILE || 32, SW = 40, SH = 24;
    let bg = null;
    const ems = [];
    const zones = [];
    const E = (kind, x, y, w, h, extra) => { const e = emitter(Object.assign({ kind, area: { x, y, w, h }, density: 1, seed: ems.length + 3, always: true }, extra)); ems.push(e); return e; };
    function bake() {
      bg = mkCanvas(SW * TILE, SH * TILE);
      const g = bg.getContext('2d');
      g.fillStyle = '#8fcf6a'; g.fillRect(0, 0, bg.width, bg.height);
      const r = rng(77);
      for (let i = 0; i < 260; i++) {
        const x = r() * bg.width, y = r() * bg.height, s = 20 + r() * 60;
        g.fillStyle = r() < 0.5 ? 'rgba(111,180,87,0.35)' : 'rgba(170,220,120,0.3)';
        g.beginPath(); g.ellipse(x, y, s, s * 0.6, r() * 3, 0, TAU); g.fill();
      }
      for (let i = 0; i < 900; i++) {
        const x = r() * bg.width, y = r() * bg.height;
        g.strokeStyle = r() < 0.5 ? 'rgba(80,150,70,0.5)' : 'rgba(190,235,140,0.5)';
        g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 3); g.stroke();
      }
      // pond (q2), sea strip, path, wooden floor (q4)
      g.fillStyle = '#ecd9a8'; g.beginPath(); g.roundRect?.(0, 372, bg.width, 24, 12); g.fill();
      g.fillStyle = '#4fb0d6'; g.beginPath(); g.ellipse(840, 200, 150, 95, 0, 0, TAU); g.fill();
      g.fillStyle = '#6cc4e0'; g.beginPath(); g.ellipse(835, 192, 138, 84, 0, 0, TAU); g.fill();
      g.fillStyle = '#e9d7a3'; g.fillRect(1000, 0, 280, 372);
      g.fillStyle = '#5bb8dc'; g.fillRect(1014, 0, 84, 372);
      g.fillStyle = '#3f9fcf'; g.fillRect(1110, 0, 170, 372);
      g.fillStyle = '#56b2d8'; g.fillRect(1100, 0, 22, 372);
      g.fillStyle = '#c9965f'; g.fillRect(660, 420, 600, 330);
      for (let y = 420; y < 750; y += 22) { g.fillStyle = 'rgba(120,80,40,0.25)'; g.fillRect(660, y, 600, 1.5); }
      g.fillStyle = '#e6d3b0'; g.fillRect(660, 400, 600, 22);
      g.fillStyle = '#b5c9e0'; g.fillRect(250, 430, 330, 200);       // tile plaza for night
      for (let x = 250; x < 580; x += 30) { g.fillStyle = 'rgba(80,100,130,0.2)'; g.fillRect(x, 430, 1, 200); }
    }
    function label(ctx, text, x, y) {
      ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(40,30,30,0.55)'; ctx.fillText(text, x + 0.8, y + 0.8);
      ctx.fillStyle = '#fffaf0'; ctx.fillText(text, x, y);
    }
    const lamps = [[300, 520], [420, 560], [540, 500], [120, 600]];
    const shadowsAt = [[70, 330, 14], [110, 330, 9], [140, 330, 5]];
    game.registerScene({
      id: 'demo_fx', name: '特效样板', w: SW, h: SH, spawn: { x: 320, y: 220 }, arrivals: {},
      spots: { a: { x: 100, y: 100 }, b: { x: 200, y: 100 }, c: { x: 300, y: 100 }, d: { x: 400, y: 100 } },
      music: 'town', portals: [],
      isSolid: () => false,
      onEnter() {
        if (ems.length) return;
        E('petals', 20, 30, 200, 160, { density: 1.6 });
        E('leaves', 230, 30, 180, 160, { density: 1.6 });
        E('butterflies', 420, 40, 200, 150, { density: 2.5 });
        E('birds', 0, 120, 640, 120);
        E('rainSplash', 900, 280, 100, 80, { density: 1.4 });
        E('bubbles', 700, 170, 60, 50, { density: 1.5 });
        E('seagulls', 1000, 40, 300, 200);
        E('fireflies', 20, 400, 220, 220, { density: 2 });
        E('smoke', 140, 600, 30, 120);
        E('motes', 250, 640, 330, 110, { density: 1.6 });
        E('dust', 680, 430, 270, 300, { density: 1.2 });
        E('steam', 1010, 470, 24, 70);
        E('confetti', 1080, 430, 180, 160, { density: 3 });
        E('snow', 1060, 600, 200, 150, { density: 1.5 });
        clearLights('demo_fx');
        for (const [x, y] of lamps) addLight({ scene: 'demo_fx', x, y: y - 6, r: 120, hy: 34, color: '#ffc477', flicker: 0.4 });
        addLight({ scene: 'demo_fx', x: 156, y: 690, r: 150, hy: 8, color: '#ff9c4a', flicker: 1 });       // campfire
        addLight({ scene: 'demo_fx', x: 470, y: 438, r: 70, hy: 22, color: '#ffe0a0' });                   // window
        addLight({ scene: 'demo_fx', x: 900, y: 600, r: 160, color: '#ffd9a0', intensity: 0.8 });          // room lamp
      },
      drawGround(ctx, view) {
        if (!bg) bake();
        ctx.drawImage(bg, 0, 0);
        const t = game.time || 0;
        water(ctx, { x: 690, y: 100, w: 300, h: 190 }, t, { kind: 'pond', isWater: (x, y) => ((x - 835) / 138) ** 2 + ((y - 192) / 84) ** 2 < 0.92 });
        water(ctx, { x: 1110, y: 0, w: 170, h: 372 }, t, { kind: 'sea' });
        water(ctx, { x: 1012, y: 0, w: 88, h: 372 }, t, { kind: 'river', flow: { x: 0, y: 26 }, caustics: 0 });
        ripple(ctx, 780, 230, t);
        for (const [x, y, r] of shadowsAt) shadow(ctx, x, y, r);
        // lamp posts (simple)
        for (const [x, y] of lamps) {
          shadow(ctx, x, y, 8);
          ctx.fillStyle = '#4b4a58'; ctx.fillRect(x - 1.5, y - 40, 3, 40);
          ctx.fillStyle = '#ffe9b0'; ctx.fillRect(x - 4, y - 46, 8, 8);
          ctx.strokeStyle = '#4b4a58'; ctx.lineWidth = 1.2; ctx.strokeRect(x - 4, y - 46, 8, 8);
        }
        // campfire
        ctx.fillStyle = '#6b4a35'; ctx.fillRect(146, 690, 20, 4);
        ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(150, 691); ctx.quadraticCurveTo(156, 676 + Math.sin(t * 9) * 2, 162, 691); ctx.fill();
        // window on a wall stub + room shaft
        ctx.fillStyle = '#c98f5a'; ctx.fillRect(430, 400, 80, 30);
        ctx.fillStyle = '#ffe9a8'; ctx.fillRect(460, 408, 20, 14);
        ctx.fillStyle = '#b07040'; ctx.fillRect(660, 400, 600, 6);
        ctx.fillStyle = '#bfe4f5'; ctx.fillRect(760, 404, 34, 16); ctx.fillRect(860, 404, 34, 16);
        // stove + pot
        ctx.fillStyle = '#5a5560'; ctx.fillRect(1004, 540, 36, 18);
        ctx.fillStyle = '#9aa2ad'; ctx.beginPath(); ctx.ellipse(1022, 540, 12, 5, 0, 0, TAU); ctx.fill();
        // basin for bubbles
        ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(700, 170, 60, 50);
        for (const e of ems) if (e.kind === 'rainSplash' || e.kind === 'dust') e.draw(ctx, view, t);
        for (let i = 0; i < 6; i++) sparkle(ctx, 40 + i * 28, 360, t, i);
        footDust(ctx, 200, 340, t);
        label(ctx, '花瓣 petals', 120, 26); label(ctx, '落叶 leaves', 320, 26); label(ctx, '蝴蝶 butterflies', 520, 26);
        label(ctx, '阴影 shadow / 闪光 sparkle / 尘 footDust', 150, 312);
        label(ctx, '池塘 pond: caustics ripples glints', 840, 90); label(ctx, '雨溅 rainSplash', 950, 276); label(ctx, '泡泡', 730, 165);
        label(ctx, '河 river', 1056, 14); label(ctx, '海 sea + 海鸥', 1195, 14);
        label(ctx, '萤火虫 fireflies', 130, 412); label(ctx, '灯光 lights', 420, 446); label(ctx, '炊烟 smoke + 篝火', 160, 730); label(ctx, '浮光 motes', 420, 748);
        label(ctx, '室内尘埃 dust + 光柱 lightShaft', 830, 440); label(ctx, '蒸汽 steam', 1022, 470); label(ctx, '彩纸 confetti', 1170, 436); label(ctx, '雪 snow', 1160, 600);
      },
      drawOver(ctx, view) {
        const t = game.time || 0;
        for (const e of ems) if (e.kind !== 'rainSplash' && e.kind !== 'dust') e.draw(ctx, view, t);
        lightShaft(ctx, 777, 420, 30, 150, 0.5);
        lightShaft(ctx, 877, 420, 30, 150, 0.5);
        glow(ctx, 470, 415, 26, '#ffd27a', 0.5);
        for (const [x, y] of lamps) glow(ctx, x, y - 42, 14, '#ffd27a', 0.6);
        glow(ctx, 156, 684, 22, '#ff9c4a', 0.6 + Math.sin(t * 13) * 0.1);
      },
    });
  }
}
