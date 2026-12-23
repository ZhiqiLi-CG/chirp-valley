// 啾啾谷 — home: the player's house interior + furniture decoration (original art & design)
// Room: back wall (wallpaper, cornice, wainscot, skirting), painted floors, a sunroom with a garden door
// (unlocked by the first expansion), windows that show the valley by the hour with light shafts and dust
// motes, night lighting from lamps / fireplace (own darkness pass + game.kit.fx lights and bloom).
// Furniture: 80+ pieces built from shaded 3/4 boxes, cylinders and free-form parts with real 4-way
// rotations, baked once per (piece, rotation, state, scale) into sprites; animated bits drawn live.
export default function install(game) {
  const T = 32, WR = 3, WALL_H = WR * T, TAU = Math.PI * 2;
  const SIZES = [[12, 11], [14, 13], [16, 15]];
  const EXPAND_COST = [800, 2000];
  const SUN_W = 6;
  const DEF = { given: false, size: 0, wall: 'cream', floor: 'wood', floor2: 'terra', curtain: 'lace', ownW: ['cream'], ownF: ['wood'], ownC: ['lace'], placed: [], chest: {}, uid: 1, daily: {}, garden: false };
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const sfx = (n) => game.audio?.sfx?.(n);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const minutes = () => { const m = game.state?.time?.minutes; return Number.isFinite(m) ? m : 600; };
  const today = () => game.state?.time?.day ?? 1;
  const weather = () => game.clock?.weather?.() || 'sunny';
  const nightK = (m = minutes()) => {
    try { if (game.kit?.fx?.night) return game.kit.fx.night(m); } catch (e) { /* fall through */ }
    return m >= 420 && m <= 1060 ? 0 : m < 300 || m > 1230 ? 1 : m < 420 ? 1 - smooth((m - 300) / 120) : smooth((m - 1060) / 170);
  };
  function hash(a, b = 0) { let n = Math.imul((a | 0) ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul((b | 0) + 7919, 19349663); n ^= n >>> 15; n = Math.imul(n, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  function rng(seed) { let a = (seed | 0) ^ 0x9e3779b9; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
  const devK = () => { const k = (game.zoom || 1) * (game.dpr || 1); return clamp(Math.round(k * 2) / 2 || 1, 1, 3); };

  // ---------- colour ----------
  const RGBC = new Map();
  function rgb(h) {
    if (Array.isArray(h)) return h;
    let v = RGBC.get(h); if (v) return v;
    let s = String(h || '#888').trim();
    if (s[0] === '#') { s = s.slice(1); if (s.length === 3) s = s.replace(/./g, (m) => m + m); const n = parseInt(s.slice(0, 6), 16) || 0; v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    else { const m = s.match(/[\d.]+/g) || [128, 128, 128]; v = [+m[0], +m[1], +m[2]]; }
    RGBC.set(h, v); return v;
  }
  const LITE = [255, 249, 236], INK = [58, 36, 66];
  const TN = new Map();
  function tn(h, k) { // k > 0: toward warm cream, k < 0: toward plum ink (shadows never pure black)
    const key = h + '|' + k; let v = TN.get(key); if (v) return v;
    const c = rgb(h), t = k > 0 ? LITE : INK, a = Math.min(1, Math.abs(k));
    v = `rgb(${Math.round(c[0] + (t[0] - c[0]) * a)},${Math.round(c[1] + (t[1] - c[1]) * a)},${Math.round(c[2] + (t[2] - c[2]) * a)})`;
    TN.set(key, v); return v;
  }
  const rgba = (h, a) => { const c = rgb(h); return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`; };
  const mixc = (a, b, k) => { const x = rgb(a), y = rgb(b); return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]; };
  const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

  // ---------- path + shape helpers ----------
  function rrp(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r || 0, w / 2, h / 2)); c.beginPath();
    if (r < 0.3) { c.rect(x, y, w, h); return; }
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const fRR = (c, col, x, y, w, h, r) => { rrp(c, x, y, w, h, r); c.fillStyle = col; c.fill(); };
  const ellp = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry ?? rx), 0, 0, TAU); };
  const fE = (c, col, x, y, rx, ry) => { ellp(c, x, y, rx, ry ?? rx); c.fillStyle = col; c.fill(); };
  const fR = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const stk = (c, col, lw = 1) => { c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };
  function poly(c, p) { c.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) c.lineTo(p[i], p[i + 1]); else c.moveTo(p[i], p[i + 1]); } c.closePath(); }
  const fP = (c, col, p) => { poly(c, p); c.fillStyle = col; c.fill(); };
  function ln(c, col, lw, ...p) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.stroke(); }
  function ball(c, x, y, rx, ry, col, ol = 1) {
    ry = ry ?? rx; const R = Math.max(rx, ry);
    const g = c.createRadialGradient(x - rx * 0.38, y - ry * 0.42, R * 0.08, x, y, R * 1.08);
    g.addColorStop(0, tn(col, 0.4)); g.addColorStop(0.5, col); g.addColorStop(1, tn(col, -0.3));
    ellp(c, x, y, rx, ry); c.fillStyle = g; c.fill(); if (ol) stk(c, tn(col, -0.5), ol);
  }
  const hl = (c, x, y, rx, ry, a = 0.6) => fE(c, `rgba(255,255,250,${a})`, x, y, rx, ry ?? rx);
  function star5(c, x, y, R, r, rot = -Math.PI / 2) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r : R; const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); }
  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.4); c.bezierCurveTo(x - s * 1.1, y - s * 0.3, x - s * 0.5, y - s * 1.05, x, y - s * 0.42); c.bezierCurveTo(x + s * 0.5, y - s * 1.05, x + s * 1.1, y - s * 0.3, x, y + s * 0.4); c.closePath(); }
  function leaf(c, x, y, len, wd, ang, col) {
    c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(len * 0.5, -wd, len, 0); c.quadraticCurveTo(len * 0.5, wd, 0, 0);
    const g = c.createLinearGradient(0, -wd, 0, wd); g.addColorStop(0, tn(col, 0.28)); g.addColorStop(1, tn(col, -0.22)); c.fillStyle = g; c.fill();
    c.strokeStyle = tn(col, -0.45); c.lineWidth = 0.6; c.stroke(); ln(c, rgba(tn(col, -0.35), 0.8), 0.5, 1.2, 0, len * 0.82, 0); c.restore();
  }
  function flower(c, x, y, r, col, core = '#ffd34e', n = 5) {
    for (let k = 0; k < n; k++) { const a = k * TAU / n; fE(c, col, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.5, r * 0.5); }
    ellp(c, x, y, r * 0.95, r * 0.95); c.strokeStyle = rgba(tn(col, -0.45), 0.25); c.lineWidth = 0.5; c.stroke(); fE(c, core, x, y, r * 0.32, r * 0.32);
  }
  function lgrad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < stops.length; i += 2) g.addColorStop(stops[i], stops[i + 1]); return g; }

  // ---------- surface textures ----------
  function texture(c, kind, x, y, w, h, base, seed, vert) {
    if (!kind || w <= 0.5 || h <= 0.5) return;
    const R = rng((seed | 0) * 31 + (x * 7 | 0) + (y * 13 | 0));
    c.save();
    if (kind === 'wood') {
      c.strokeStyle = rgba(tn(base, -0.5), 0.26); c.lineWidth = 0.55;
      const n = Math.max(2, ((vert ? w : h) / 3.2) | 0);
      for (let i = 0; i < n; i++) {
        c.beginPath();
        if (!vert) { const gy = y + (i + 0.25 + R() * 0.5) * (h / n); c.moveTo(x, gy); for (let gx = x; gx <= x + w + 4; gx += 4) c.lineTo(gx, gy + Math.sin(gx * 0.23 + i * 1.7 + seed) * 0.45); }
        else { const gx = x + (i + 0.25 + R() * 0.5) * (w / n); c.moveTo(gx, y); for (let gy = y; gy <= y + h + 4; gy += 4) c.lineTo(gx + Math.sin(gy * 0.23 + i * 1.7 + seed) * 0.45, gy); }
        c.stroke();
      }
      if (w * h > 420 && R() < 0.6) { const kx = x + w * (0.2 + R() * 0.6), ky = y + h * (0.25 + R() * 0.5); ellp(c, kx, ky, 1.5, 0.9); stk(c, rgba(tn(base, -0.55), 0.32), 0.6); }
    } else if (kind === 'fab') {
      c.fillStyle = 'rgba(255,255,255,0.07)';
      for (let yy = y + 1; yy < y + h; yy += 2) for (let xx = x + (((yy - y) | 0) % 4 ? 0.5 : 1.5); xx < x + w; xx += 2.2) c.fillRect(xx, yy, 0.7, 0.7);
      c.fillStyle = 'rgba(60,30,70,0.05)';
      for (let yy = y + 2; yy < y + h; yy += 2) for (let xx = x + 1 + (((yy - y) | 0) % 4 ? 1 : 0); xx < x + w; xx += 2.2) c.fillRect(xx, yy, 0.7, 0.7);
    } else if (kind === 'stone') {
      c.strokeStyle = rgba(tn(base, -0.45), 0.5); c.lineWidth = 0.7; const bh = 7;
      for (let yy = y + bh, j = 0; yy < y + h; yy += bh, j++) { c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke(); }
      for (let yy = y, j = 0; yy < y + h; yy += bh, j++) for (let xx = x + (j % 2) * 5 + R() * 3; xx < x + w; xx += 9 + R() * 5) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, Math.min(y + h, yy + bh)); c.stroke(); }
      for (let i = 0; i < w * h / 30; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.18)' : rgba(tn(base, -0.4), 0.25); c.fillRect(x + R() * w, y + R() * h, 0.8, 0.8); }
    } else if (kind === 'wicker') {
      c.strokeStyle = rgba(tn(base, -0.45), 0.35); c.lineWidth = 0.6;
      for (let i = -h; i < w; i += 3) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i + h, y + h); c.stroke(); }
      c.strokeStyle = 'rgba(255,250,235,0.2)';
      for (let i = 0; i < w + h; i += 3) { c.beginPath(); c.moveTo(x + i, y); c.lineTo(x + i - h, y + h); c.stroke(); }
    } else if (kind === 'bark') {
      c.strokeStyle = rgba(tn(base, -0.5), 0.45); c.lineWidth = 0.8;
      for (let i = 0; i < w / 3; i++) { const bx = x + R() * w; c.beginPath(); c.moveTo(bx, y + R() * 2); c.bezierCurveTo(bx + 1.5, y + h * 0.3, bx - 1.5, y + h * 0.6, bx + 0.5, y + h); c.stroke(); }
      c.fillStyle = 'rgba(255,245,225,0.12)'; for (let i = 0; i < w / 4; i++) c.fillRect(x + R() * w, y + R() * h, 1.4, 0.6);
    } else if (kind === 'birch') {
      for (let i = 0; i < w * h / 60; i++) { c.fillStyle = rgba('#4a3b40', 0.55); c.fillRect(x + R() * w, y + R() * h, 2 + R() * 3, 0.8); }
    } else if (kind === 'metal') {
      c.fillStyle = lgrad(c, x, y, x + w, y, [0, 'rgba(255,255,255,0)', 0.3, 'rgba(255,255,255,0.28)', 0.42, 'rgba(255,255,255,0)', 1, 'rgba(40,20,60,0.12)']); c.fillRect(x, y, w, h);
    } else if (kind === 'glass') {
      c.fillStyle = 'rgba(255,255,255,0.22)'; poly(c, [x + w * 0.15, y, x + w * 0.35, y, x + w * 0.1, y + h, x - w * 0.1, y + h]); c.fill();
    } else if (kind === 'knit') {
      c.strokeStyle = rgba(tn(base, -0.35), 0.3); c.lineWidth = 0.6;
      for (let yy = y + 2; yy < y + h; yy += 3) { c.beginPath(); for (let xx = x; xx <= x + w; xx += 3) c.lineTo(xx, yy + ((xx - x) / 3 % 2 ? 1 : 0)); c.stroke(); }
    }
    c.restore();
  }

  // ---------- 3/4 builder: boxes, cylinders and free-form parts in a local frame (facing down = r0) ----------
  // local u -> right, v -> front, z -> up. r: 0 faces down(south), 1 left(west), 2 up(north), 3 right(east)
  function Bld(W, D, r) { this.W = W; this.D = D; this.r = r & 3; this.L = []; }
  Bld.prototype.map = function (u, v) { const { W, D, r } = this; return r === 0 ? [u, v] : r === 2 ? [W - u, D - v] : r === 1 ? [D - v, u] : [v, W - u]; };
  Bld.prototype.vis = function () { return 'frbl'[this.r]; };
  Bld.prototype.box = function (u0, v0, u1, v1, z0, z1, s, o) {
    const a = this.map(u0, v0), b = this.map(u1, v1);
    this.L.push({ k: 0, X0: Math.min(a[0], b[0]), Y0: Math.min(a[1], b[1]), X1: Math.max(a[0], b[0]), Y1: Math.max(a[1], b[1]), z0, z1, s, o: o || {}, lr: [u0, v0, u1, v1] });
    return this;
  };
  Bld.prototype.cyl = function (cu, cv, rx, ry, z0, z1, s, o) {
    const [X, Y] = this.map(cu, cv); if (this.r & 1) { const q = rx; rx = ry; ry = q; }
    this.L.push({ k: 1, X0: X - rx, Y0: Y - ry, X1: X + rx, Y1: Y + ry, cx: X, cy: Y, rx, ry, z0, z1, s, o: o || {} });
    return this;
  };
  Bld.prototype.spr = function (u, v, z, fn, sw = 5, sd = 3, zt) {
    const [X, Y] = this.map(u, v);
    this.L.push({ k: 2, X0: X - sw, Y0: Y - sd, X1: X + sw, Y1: Y + sd, cx: X, cy: Y, z0: z, z1: zt ?? z + 10, fn });
    return this;
  };
  Bld.prototype.legs = function (u0, v0, u1, v1, h, s, wd = 3, front) {
    const B = [[u0, v0], [u1 - wd, v0], [u0, v1 - wd], [u1 - wd, v1 - wd]];
    for (const [u, v] of (front ? B.slice(2) : B)) this.box(u, v, u + wd, v + wd, 0, h, s);
    return this;
  };
  Bld.prototype.render = function (c) {
    const L = this.L, n = L.length;
    const before = (a, b) => {
      if (!(a.X0 < b.X1 - 0.01 && b.X0 < a.X1 - 0.01)) return false;
      if (a.Y0 < b.Y1 - 0.01 && b.Y0 < a.Y1 - 0.01) return a.z0 < b.z0 - 0.01 || (Math.abs(a.z0 - b.z0) < 0.01 && a.z1 < b.z1 - 0.01);
      return a.Y1 <= b.Y0 + 0.01;
    };
    const done = new Uint8Array(n);
    for (let it = 0; it < n; it++) {
      let pick = -1;
      for (let i = 0; i < n && pick < 0; i++) {
        if (done[i]) continue; let ok = true;
        for (let j = 0; j < n; j++) if (j !== i && !done[j] && before(L[j], L[i])) { ok = false; break; }
        if (ok) pick = i;
      }
      if (pick < 0) for (let i = 0; i < n; i++) if (!done[i]) { pick = i; break; }
      done[pick] = 1; const e = L[pick];
      c.save();
      try { if (e.k === 0) drawBox(c, this, e); else if (e.k === 1) drawCyl(c, this, e); else e.fn(c, e.cx, e.cy - e.z0, this); } catch (err) { /* keep going */ }
      c.restore();
    }
  };
  function topXf(c, g, z) {
    const { W, D, r } = g;
    if (r === 0) c.transform(1, 0, 0, 1, 0, -z); else if (r === 2) c.transform(-1, 0, 0, -1, W, D - z);
    else if (r === 1) c.transform(0, 1, -1, 0, D, -z); else c.transform(0, -1, 1, 0, 0, W - z);
  }
  function drawBox(c, g, e) {
    const { X0, Y0, X1, Y1, z0, z1, s, o } = e; const w = X1 - X0, dp = Y1 - Y0, hg = z1 - z0;
    const base = s.c, top = s.top || tn(base, 0.16), ol = s.ol || tn(base, -0.52);
    const r = s.rad || 0, ty = Y0 - z1, fy = Y1 - z1, by = Y1 - z0;
    rrp(c, X0, ty, w, by - ty, r); c.fillStyle = s.side || base; c.fill();
    if (hg > 0.4) {
      c.save(); rrp(c, X0, ty, w, by - ty, r); c.clip();
      c.fillStyle = lgrad(c, 0, fy, 0, by, [0, 'rgba(255,250,240,0.10)', 1, 'rgba(50,25,60,0.24)']); c.fillRect(X0, fy, w, by - fy);
      c.fillStyle = lgrad(c, X0, 0, X1, 0, [0, 'rgba(255,255,255,0.07)', 0.62, 'rgba(0,0,0,0)', 1, 'rgba(50,25,60,0.17)']); c.fillRect(X0, fy, w, by - fy);
      if (s.tex) texture(c, s.tex, X0, fy, w, by - fy, base, s.seed || 1, s.vert);
      const fd = o[g.vis()] || o.face; if (fd) { c.save(); fd(c, X0, fy, w, by - fy, g, e); c.restore(); }
      c.restore();
    }
    if (dp > 0.4) {
      const tr = Math.min(r, dp / 2);
      c.save(); rrp(c, X0, ty, w, dp, tr); c.clip();
      c.fillStyle = top; c.fillRect(X0, ty, w, dp);
      c.save(); topXf(c, g, z1);
      const [u0, v0, u1, v1] = e.lr;
      if (s.tex) texture(c, s.tex, u0, v0, u1 - u0, v1 - v0, s.top || base, (s.seed || 1) + 5, s.vert);
      if (o.top) o.top(c, u0, v0, u1, v1, g, e);
      c.restore();
      c.fillStyle = lgrad(c, X0, ty, X1, fy, [0, 'rgba(255,255,245,0.20)', 0.55, 'rgba(255,255,245,0)', 1, 'rgba(60,30,70,0.08)']); c.fillRect(X0, ty, w, dp);
      c.restore();
      if (hg > 0.4) { const q = Math.min(r, 3); c.fillStyle = 'rgba(255,252,240,0.5)'; c.fillRect(X0 + q, fy - 0.6, w - 2 * q, 0.9); }
    }
    rrp(c, X0, ty, w, by - ty, r); c.strokeStyle = ol; c.lineWidth = s.lw || 1; c.stroke();
  }
  function drawCyl(c, g, e) {
    const { cx, cy, rx, ry, z0, z1, s, o } = e;
    const base = s.c, top = s.top || tn(base, 0.16), ol = s.ol || tn(base, -0.52);
    const ty = cy - z1, by = cy - z0;
    if (z1 - z0 > 0.4) {
      c.beginPath(); c.moveTo(cx + rx, ty); c.lineTo(cx + rx, by); c.ellipse(cx, by, rx, ry, 0, 0, Math.PI); c.lineTo(cx - rx, ty); c.closePath();
      c.fillStyle = lgrad(c, cx - rx, 0, cx + rx, 0, [0, tn(base, 0.12), 0.35, base, 1, tn(base, -0.3)]); c.fill();
      if (s.tex || o.side) { c.save(); c.clip(); if (s.tex) texture(c, s.tex, cx - rx, ty, rx * 2, by - ty + ry, base, s.seed || 2, true); if (o.side) o.side(c, cx, ty, rx, ry, by, g); c.restore(); }
    }
    ellp(c, cx, ty, rx, ry); c.fillStyle = s.dome ? (() => { const gg = c.createRadialGradient(cx - rx * 0.35, ty - ry * 0.4, 1, cx, ty, rx * 1.1); gg.addColorStop(0, tn(base, 0.42)); gg.addColorStop(0.6, top); gg.addColorStop(1, tn(base, -0.15)); return gg; })() : top; c.fill();
    if (s.tex && !s.notop) { c.save(); ellp(c, cx, ty, rx, ry); c.clip(); texture(c, s.tex, cx - rx, ty - ry, rx * 2, ry * 2, top, (s.seed || 2) + 3); c.restore(); }
    if (o.top) { c.save(); o.top(c, cx, ty, rx, ry, g); c.restore(); }
    c.fillStyle = 'rgba(255,255,248,0.22)'; ellp(c, cx - rx * 0.25, ty - ry * 0.2, rx * 0.5, ry * 0.4); c.fill();
    c.beginPath(); c.ellipse(cx, ty, rx, ry, 0, Math.PI, TAU); if (z1 - z0 > 0.4) { c.lineTo(cx + rx, by); c.ellipse(cx, by, rx, ry, 0, 0, Math.PI); c.closePath(); } else c.ellipse(cx, ty, rx, ry, 0, 0, Math.PI);
    c.strokeStyle = ol; c.lineWidth = s.lw || 1; c.stroke();
    if (z1 - z0 > 0.4) { c.beginPath(); c.ellipse(cx, ty, rx, ry, 0, 0.15, Math.PI - 0.15); c.strokeStyle = 'rgba(255,252,240,0.45)'; c.lineWidth = 0.8; c.stroke(); }
  }
  const WD_ = (c, o) => ({ c, tex: 'wood', ...o });
  const FB_ = (c, o) => ({ c, tex: 'fab', rad: 3, ...o });
  const PL_ = (c, o) => ({ c, ...o });

  // ---------- floors ----------
  const FLOORS = [
    { id: 'wood', name: '原木地板', buy: 0, a: '#d9a566', b: '#9e6a3e', pat: 'planks', cosy: 1 },
    { id: 'light', name: '浅橡木', buy: 100, a: '#ead0a0', b: '#b9935e', pat: 'planks', cosy: 2 },
    { id: 'check', name: '奶茶格子', buy: 140, a: '#f3e6c8', b: '#caa77a', pat: 'check', cosy: 2 },
    { id: 'pink', name: '粉粉格子', buy: 160, a: '#fde2e8', b: '#f3b3c3', pat: 'check', cosy: 3 },
    { id: 'tile', name: '海蓝瓷砖', buy: 180, a: '#c7deec', b: '#8fb5cd', pat: 'tile', cosy: 3 },
    { id: 'grass', name: '草坪地毯', buy: 200, a: '#a6d085', b: '#7fb466', pat: 'carpet', cosy: 4 },
    { id: 'dark', name: '深胡桃木', buy: 240, a: '#8d5c3e', b: '#5a3624', pat: 'wide', cosy: 3 },
    { id: 'terra', name: '赤陶砖', buy: 0, a: '#dc9a72', b: '#f2dcc2', pat: 'terra', cosy: 2 },
    { id: 'parquet', name: '编篮拼花地板', buy: 260, a: '#d6a56c', b: '#9a693f', pat: 'parquet', cosy: 4 },
    { id: 'tatami', name: '草编软席', buy: 280, a: '#d9cf8f', b: '#5d7a4a', pat: 'tatami', cosy: 4 },
    { id: 'marble', name: '云纹石材', buy: 320, a: '#efebe6', b: '#c9c1c8', pat: 'marble', cosy: 3 },
    { id: 'moss', name: '苔藓软毯', buy: 260, a: '#93b86e', b: '#6f9852', pat: 'moss', cosy: 4 },
    { id: 'sea', name: '浮木白地板', buy: 240, a: '#ece4d6', b: '#b8ab98', pat: 'planks', cosy: 3 },
    { id: 'star', name: '星空地毯', buy: 300, a: '#3b3f7e', b: '#2a2d62', pat: 'stars', cosy: 4 },
    { id: 'candy', name: '糖霜软地垫', buy: 280, a: '#fbe3ea', b: '#cdebdc', pat: 'candy', cosy: 4 },
  ];
  function paintFloor(c, X, Y, Wd, Ht, f, seed) {
    const R = rng(seed);
    c.save(); c.beginPath(); c.rect(X, Y, Wd, Ht); c.clip();
    c.fillStyle = f.a; c.fillRect(X, Y, Wd, Ht);
    const P = f.pat;
    if (P === 'planks' || P === 'wide') {
      const bw = P === 'wide' ? 16 : 32 / 3;
      for (let j = 0; Y + j * bw < Y + Ht; j++) {
        const y = Y + j * bw; let x = X - R() * 70;
        while (x < X + Wd) {
          const L = (P === 'wide' ? 70 : 46) + R() * 60, tone = (R() - 0.5) * 0.2;
          c.fillStyle = tone > 0 ? tn(f.a, tone) : tn(f.a, tone * 0.8); c.fillRect(x, y, L, bw);
          c.strokeStyle = rgba(f.b, 0.32); c.lineWidth = 0.55;
          const ng = P === 'wide' ? 4 : 2;
          for (let k = 0; k < ng; k++) { c.beginPath(); const gy = y + 1.5 + R() * (bw - 3), ph = R() * 6; c.moveTo(x + 2, gy); for (let gx = x + 2; gx < x + L - 2; gx += 5) c.lineTo(gx, gy + Math.sin(gx * 0.12 + ph) * 0.7); c.stroke(); }
          if (R() < 0.13) { const kx = x + 8 + R() * (L - 16), ky = y + bw / 2; ellp(c, kx, ky, 2.2, 1.2); stk(c, rgba(f.b, 0.5), 0.7); ellp(c, kx, ky, 0.9, 0.5); c.fillStyle = rgba(f.b, 0.5); c.fill(); }
          c.fillStyle = 'rgba(255,250,235,0.2)'; c.fillRect(x, y, L, 0.8);
          c.fillStyle = rgba(f.b, 0.85); c.fillRect(x + L - 0.8, y, 0.8, bw);
          if (R() < 0.5) { c.fillStyle = rgba(f.b, 0.6); c.fillRect(x + 2.5, y + bw / 2 - 0.5, 1, 1); c.fillRect(x + L - 3.5, y + bw / 2 - 0.5, 1, 1); }
          x += L;
        }
        c.fillStyle = rgba(f.b, 0.8); c.fillRect(X, y + bw - 0.8, Wd, 0.8);
      }
    } else if (P === 'check' || P === 'candy') {
      const s = 16;
      for (let j = 0; j * s < Ht; j++) for (let i = 0; i * s < Wd; i++) {
        const x = X + i * s, y = Y + j * s, odd = (i + j) % 2;
        let col = odd ? f.b : f.a; if (P === 'candy') col = ['#fbe3ea', '#cdebdc', '#fff3d6', '#e3dcf6'][(i * 3 + j * 2 + (j % 2)) % 4];
        const v = (R() - 0.5) * 0.07; c.fillStyle = v > 0 ? tn(col, v) : tn(col, v); rrp(c, x + 0.6, y + 0.6, s - 1.2, s - 1.2, P === 'candy' ? 4 : 1.2); c.fill();
        c.fillStyle = 'rgba(255,255,250,0.32)'; c.fillRect(x + 2, y + 1.4, s - 5, 0.9);
        c.fillStyle = 'rgba(60,30,60,0.08)'; c.fillRect(x + 2, y + s - 2, s - 4, 0.9);
        if (P === 'candy' && R() < 0.45) for (let k = 0; k < 3; k++) { c.fillStyle = ['#f27c9a', '#ffd34e', '#7ec8e0', '#9ad08a'][(R() * 4) | 0]; c.save(); c.translate(x + 3 + R() * 10, y + 3 + R() * 10); c.rotate(R() * 3); c.fillRect(-1.5, -0.5, 3, 1.1); c.restore(); }
      }
      c.fillStyle = rgba(tn(f.b, -0.3), 0.25); for (let x = X; x < X + Wd; x += s) c.fillRect(x - 0.3, Y, 0.6, Ht); for (let y = Y; y < Y + Ht; y += s) c.fillRect(X, y - 0.3, Wd, 0.6);
    } else if (P === 'tile' || P === 'terra' || P === 'marble') {
      const s = P === 'marble' ? 32 : 16;
      c.fillStyle = P === 'terra' ? '#efe0cb' : P === 'marble' ? '#d8d2d8' : '#e8f2f8'; c.fillRect(X, Y, Wd, Ht);
      for (let j = 0; j * s < Ht; j++) for (let i = 0; i * s < Wd; i++) {
        const x = X + i * s, y = Y + j * s, v = (R() - 0.5) * (P === 'terra' ? 0.22 : 0.1);
        const col = P === 'terra' ? (v > 0 ? tn(f.a, v) : tn(f.a, v)) : (v > 0 ? tn(f.a, v) : tn(f.a, v * 0.6));
        rrp(c, x + 0.9, y + 0.9, s - 1.8, s - 1.8, P === 'terra' ? 2.2 : 1); c.fillStyle = col; c.fill();
        if (P === 'tile') { c.fillStyle = 'rgba(255,255,255,0.35)'; poly(c, [x + 3, y + 2, x + 8, y + 2, x + 3, y + 7]); c.fill(); if (R() < 0.2) { fE(c, rgba(f.b, 0.5), x + s / 2, y + s / 2, 2.4, 2.4); } }
        if (P === 'terra') { for (let k = 0; k < 4; k++) { c.fillStyle = rgba(tn(f.a, -0.3), 0.25); c.fillRect(x + 2 + R() * 11, y + 2 + R() * 11, 1, 1); } c.fillStyle = 'rgba(255,240,220,0.22)'; c.fillRect(x + 2, y + 1.6, s - 5, 0.8); c.fillStyle = 'rgba(90,40,30,0.14)'; c.fillRect(x + 2, y + s - 2.2, s - 4, 1); }
        if (P === 'marble') {
          c.strokeStyle = rgba(f.b, 0.55); c.lineWidth = 0.6; c.beginPath(); let mx = x + R() * s, my = y; c.moveTo(mx, my);
          for (let k = 0; k < 5; k++) { mx += (R() - 0.5) * 12; my += s / 5; c.lineTo(clamp(mx, x + 1, x + s - 1), my); } c.stroke();
          c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x + 3, y + 2.5, s - 8, 1);
        }
      }
    } else if (P === 'parquet') {
      const s = 16;
      for (let j = 0; j * s < Ht; j++) for (let i = 0; i * s < Wd; i++) {
        const x = X + i * s, y = Y + j * s, hor = (i + j) % 2 === 0;
        for (let k = 0; k < 3; k++) {
          const v = (R() - 0.5) * 0.18, col = v > 0 ? tn(f.a, v) : tn(f.a, v);
          if (hor) { fR(c, col, x, y + k * s / 3, s, s / 3); fR(c, rgba(f.b, 0.6), x, y + (k + 1) * s / 3 - 0.6, s, 0.6); ln(c, rgba(f.b, 0.25), 0.5, x + 1, y + k * s / 3 + 2.6, x + s - 1, y + k * s / 3 + 2.9); }
          else { fR(c, col, x + k * s / 3, y, s / 3, s); fR(c, rgba(f.b, 0.6), x + (k + 1) * s / 3 - 0.6, y, 0.6, s); ln(c, rgba(f.b, 0.25), 0.5, x + k * s / 3 + 2.6, y + 1, x + k * s / 3 + 2.9, y + s - 1); }
        }
        c.strokeStyle = rgba(f.b, 0.9); c.lineWidth = 0.8; c.strokeRect(x + 0.4, y + 0.4, s - 0.8, s - 0.8);
      }
    } else if (P === 'tatami') {
      for (let bj = 0; bj * 64 < Ht; bj++) for (let bi = 0; bi * 64 < Wd; bi++) {
        const bx = X + bi * 64, by = Y + bj * 64, rot = (bi + bj) % 2;
        for (let k = 0; k < 2; k++) {
          const mx = rot ? bx : bx + k * 32, my = rot ? by + k * 32 : by, mw = rot ? 64 : 32, mh = rot ? 32 : 64;
          const v = (R() - 0.5) * 0.08; fR(c, v > 0 ? tn(f.a, v) : tn(f.a, v), mx, my, mw, mh);
          c.strokeStyle = rgba(tn(f.a, -0.3), 0.3); c.lineWidth = 0.5;
          if (rot) for (let yy = my + 1.5; yy < my + mh; yy += 1.6) { c.beginPath(); c.moveTo(mx + 3, yy); c.lineTo(mx + mw - 3, yy); c.stroke(); }
          else for (let xx = mx + 1.5; xx < mx + mw; xx += 1.6) { c.beginPath(); c.moveTo(xx, my + 3); c.lineTo(xx, my + mh - 3); c.stroke(); }
          c.fillStyle = f.b; if (rot) { c.fillRect(mx, my, mw, 2.6); c.fillRect(mx, my + mh - 2.6, mw, 2.6); } else { c.fillRect(mx, my, 2.6, mh); c.fillRect(mx + mw - 2.6, my, 2.6, mh); }
          c.fillStyle = 'rgba(255,250,225,0.25)'; if (rot) c.fillRect(mx, my + 2.6, mw, 0.7); else c.fillRect(mx + 2.6, my, 0.7, mh);
          c.strokeStyle = rgba(tn(f.a, -0.45), 0.55); c.lineWidth = 0.7; c.strokeRect(mx + 0.35, my + 0.35, mw - 0.7, mh - 0.7);
        }
      }
    } else { // carpet, moss, stars
      for (let i = 0; i < Wd * Ht / 9; i++) { const k = R(); c.fillStyle = k < 0.45 ? rgba(f.b, 0.35) : k < 0.8 ? 'rgba(255,255,245,0.09)' : rgba(tn(f.a, 0.2), 0.4); c.fillRect(X + R() * Wd, Y + R() * Ht, 1.1, 1.1); }
      for (let i = 0; i < Wd * Ht / 1400; i++) { const gx = X + R() * Wd, gy = Y + R() * Ht, rr = 10 + R() * 22; const g = c.createRadialGradient(gx, gy, 1, gx, gy, rr); g.addColorStop(0, R() < 0.5 ? rgba(f.b, 0.22) : 'rgba(255,255,240,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); }
      if (P === 'moss') for (let i = 0; i < Wd * Ht / 500; i++) { const gx = X + R() * Wd, gy = Y + R() * Ht; fE(c, rgba('#5f8a45', 0.35), gx, gy, 3 + R() * 4, 2 + R() * 3); if (R() < 0.15) flower(c, gx + 3, gy - 1, 1.6, R() < 0.5 ? '#fff6e8' : '#f6d27a', '#f6a85a'); }
      if (P === 'stars') for (let i = 0; i < Wd * Ht / 260; i++) { const gx = X + R() * Wd, gy = Y + R() * Ht, s2 = 0.8 + R() * 1.6; c.fillStyle = R() < 0.3 ? '#ffe9a0' : 'rgba(230,230,255,0.75)'; if (s2 > 1.8) { star5(c, gx, gy, s2 + 0.6, s2 * 0.45); c.fill(); } else c.fillRect(gx, gy, s2 * 0.7, s2 * 0.7); }
      c.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = Y; y < Y + Ht; y += 4) c.fillRect(X, y, Wd, 1);
    }
    c.restore();
  }

  // ---------- wallpapers ----------
  const WALLS = [
    { id: 'cream', name: '奶油白', buy: 0, base: '#f4e8d0', acc: '#e8d6b4', pat: 'plain', trim: '#b98a5e', wains: 1, cosy: 1 },
    { id: 'sky', name: '天空蓝条纹', buy: 120, base: '#d3e8f5', acc: '#aed1ea', pat: 'stripe', trim: '#f6efe2', wains: 1, cosy: 2 },
    { id: 'mint', name: '薄荷圆点', buy: 150, base: '#d7f0de', acc: '#aedcba', pat: 'dots', trim: '#f4efe0', wains: 1, cosy: 2 },
    { id: 'rose', name: '玫瑰小花', buy: 180, base: '#f8dce1', acc: '#ee9fb0', pat: 'flower', trim: '#c98a6a', wains: 1, cosy: 3 },
    { id: 'brick', name: '暖砖墙', buy: 200, base: '#c97b5c', acc: '#a65f45', pat: 'brick', trim: '#7d5238', wains: 0, cosy: 3 },
    { id: 'wave', name: '海浪纹', buy: 220, base: '#c4e5ea', acc: '#7fc0cc', pat: 'wave', trim: '#f2ede2', wains: 1, cosy: 3 },
    { id: 'night', name: '星夜深蓝', buy: 260, base: '#2f3a68', acc: '#ffe28a', pat: 'stars', trim: '#c9a85a', wains: 1, cosy: 4 },
    { id: 'leafy', name: '林间叶影', buy: 240, base: '#dfe8cf', acc: '#8fb276', pat: 'leaves', trim: '#8a6a48', wains: 1, cosy: 3 },
    { id: 'shiplap', name: '白漆木板墙', buy: 220, base: '#eef0ec', acc: '#c9d0cf', pat: 'shiplap', trim: '#5a7fa8', wains: 0, cosy: 3 },
    { id: 'candy', name: '糖果条纹', buy: 240, base: '#fff1f3', acc: '#f8bccb', pat: 'candy', trim: '#9fd8c4', wains: 1, cosy: 3 },
    { id: 'damask', name: '复古雕花', buy: 300, base: '#e7d7c0', acc: '#cdb594', pat: 'damask', trim: '#8a5a3c', wains: 1, cosy: 4 },
    { id: 'gingham', name: '野餐格纹', buy: 200, base: '#fdf6ea', acc: '#f2b6a6', pat: 'gingham', trim: '#c97e62', wains: 1, cosy: 3 },
    { id: 'logs', name: '原木墙板', buy: 260, base: '#c99566', acc: '#9a673f', pat: 'logs', trim: '#6b4630', wains: 0, cosy: 4 },
  ];
  function paintWallpaper(c, X, Y, Wd, Ht, wl, seed) {
    const R = rng(seed), b = wl.base, a = wl.acc;
    c.save(); c.beginPath(); c.rect(X, Y, Wd, Ht); c.clip();
    c.fillStyle = lgrad(c, 0, Y, 0, Y + Ht, [0, tn(b, 0.05), 1, tn(b, -0.04)]); c.fillRect(X, Y, Wd, Ht);
    const P = wl.pat;
    if (P === 'plain') {
      for (let i = 0; i < Wd / 3; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.06)' : rgba(a, 0.12); c.fillRect(X + R() * Wd, Y, 1 + R() * 3, Ht); }
      for (let i = 0; i < Wd * Ht / 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.12)' : rgba(a, 0.25); c.fillRect(X + R() * Wd, Y + R() * Ht, 0.8, 0.8); }
    } else if (P === 'stripe') {
      for (let x = X; x < X + Wd; x += 16) { fR(c, rgba(a, 0.85), x, Y, 7, Ht); fR(c, 'rgba(255,255,255,0.5)', x + 10.5, Y, 1, Ht); fR(c, rgba(tn(a, -0.2), 0.4), x + 7, Y, 0.6, Ht); }
    } else if (P === 'dots') {
      for (let y = Y + 7, j = 0; y < Y + Ht; y += 12, j++) for (let x = X + (j % 2) * 8 + 4; x < X + Wd; x += 16) { fE(c, a, x, y, 2.6, 2.6); fE(c, 'rgba(255,255,255,0.45)', x - 0.8, y - 0.9, 0.9, 0.9); }
    } else if (P === 'flower') {
      for (let y = Y + 9, j = 0; y < Y + Ht; y += 17, j++) for (let x = X + (j % 2) * 12 + 6; x < X + Wd; x += 24) {
        leaf(c, x - 1, y + 2, 5, 1.6, 2.4, '#8fbf7a'); leaf(c, x + 1, y + 2, 5, 1.6, 0.6, '#8fbf7a'); flower(c, x, y, 2.6, j % 3 === 1 ? '#f6c3a0' : a, '#ffe28a');
      }
    } else if (P === 'brick') {
      fR(c, tn(b, 0.25), X, Y, Wd, Ht);
      for (let y = Y, j = 0; y < Y + Ht; y += 8, j++) for (let x = X - (j % 2) * 8; x < X + Wd; x += 16) {
        const v = (R() - 0.5) * 0.18; rrp(c, x + 0.7, y + 0.7, 14.6, 6.6, 1.2); c.fillStyle = v > 0 ? tn(b, v) : tn(b, v); c.fill();
        fR(c, 'rgba(255,230,210,0.22)', x + 1.5, y + 1, 12.5, 0.8); fR(c, rgba(a, 0.45), x + 1.5, y + 6.2, 13, 0.8);
        if (R() < 0.25) fE(c, rgba(a, 0.35), x + 4 + R() * 8, y + 3.5, 1.2, 0.8);
      }
    } else if (P === 'wave') {
      c.lineWidth = 1.6; c.lineCap = 'round';
      for (let y = Y + 6, j = 0; y < Y + Ht; y += 10, j++) { c.strokeStyle = j % 2 ? rgba(a, 0.9) : 'rgba(255,255,255,0.6)'; c.beginPath(); for (let x = X; x <= X + Wd; x += 3) c.lineTo(x, y + Math.sin(x / 5 + j * 1.3) * 2); c.stroke(); }
    } else if (P === 'stars') {
      for (let i = 0; i < Wd * Ht / 70; i++) { const x = X + R() * Wd, y = Y + R() * Ht, s = R(); if (s > 0.86) { c.fillStyle = a; star5(c, x, y, 3, 1.3); c.fill(); } else { c.fillStyle = s > 0.5 ? rgba(a, 0.8) : 'rgba(220,225,255,0.6)'; c.fillRect(x, y, 1, 1); } }
      for (let x = X + 30; x < X + Wd; x += 96) { const y = Y + 14 + R() * (Ht - 30); fE(c, '#ffe9a8', x, y, 4, 4); fE(c, b, x + 1.8, y - 1.2, 3.4, 3.4); }
    } else if (P === 'leaves') {
      for (let y = Y + 8, j = 0; y < Y + Ht; y += 16, j++) for (let x = X + (j % 2) * 10 + 5; x < X + Wd; x += 20) {
        ln(c, rgba(tn(a, -0.2), 0.6), 0.6, x - 4, y + 4, x + 4, y - 4);
        for (let k = 0; k < 3; k++) { leaf(c, x - 3 + k * 3, y + 3 - k * 3, 4.4, 1.7, -0.6 - 1.4, k === 1 ? tn(a, 0.15) : a); leaf(c, x - 3 + k * 3, y + 3 - k * 3, 4.4, 1.7, -0.6 + 0.3, a); }
        if ((j + x) % 3 < 1) fE(c, '#e8a3a0', x + 6, y + 5, 1.2, 1.2);
      }
    } else if (P === 'shiplap') {
      for (let y = Y, j = 0; y < Y + Ht; y += 11, j++) { const v = (R() - 0.5) * 0.06; fR(c, v > 0 ? tn(b, v) : tn(b, v), X, y, Wd, 11); fR(c, rgba(a, 0.9), X, y + 10, Wd, 1); fR(c, 'rgba(255,255,255,0.6)', X, y + 0.2, Wd, 0.8); texture(c, 'wood', X, y + 1, Wd, 9, b, j + 3); }
    } else if (P === 'candy') {
      for (let x = X, i = 0; x < X + Wd; x += 12, i++) { fR(c, i % 2 ? rgba(a, 0.75) : rgba('#cfeee2', 0.7), x, Y, 6, Ht); }
      for (let i = 0; i < Wd * Ht / 120; i++) { c.fillStyle = ['#f27c9a', '#ffd34e', '#7ec8e0', '#9ad08a', '#ffffff'][(R() * 5) | 0]; c.save(); c.translate(X + R() * Wd, Y + R() * Ht); c.rotate(R() * 3); c.fillRect(-1.6, -0.55, 3.2, 1.1); c.restore(); }
    } else if (P === 'damask') {
      for (let y = Y + 10, j = 0; y < Y + Ht + 10; y += 22, j++) for (let x = X + (j % 2) * 12; x < X + Wd + 12; x += 24) {
        c.strokeStyle = rgba(a, 0.95); c.lineWidth = 0.9; c.fillStyle = rgba(a, 0.55);
        poly(c, [x, y - 7, x + 4, y, x, y + 7, x - 4, y]); c.fill(); c.stroke();
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y - 7); c.bezierCurveTo(x + s * 8, y - 9, x + s * 9, y - 2, x + s * 5, y - 1); c.stroke(); c.beginPath(); c.moveTo(x, y + 7); c.bezierCurveTo(x + s * 8, y + 9, x + s * 9, y + 2, x + s * 5, y + 1); c.stroke(); }
        fE(c, rgba(tn(a, 0.3), 0.9), x, y, 1.2, 1.2);
      }
    } else if (P === 'gingham') {
      for (let x = X; x < X + Wd; x += 10) fR(c, rgba(a, 0.38), x, Y, 5, Ht);
      for (let y = Y; y < Y + Ht; y += 10) fR(c, rgba(a, 0.38), X, y, Wd, 5);
    } else if (P === 'logs') {
      for (let y = Y, j = 0; y < Y + Ht; y += 12, j++) {
        const v = (R() - 0.5) * 0.14; c.fillStyle = lgrad(c, 0, y, 0, y + 12, [0, tn(b, 0.12 + v), 0.5, v > 0 ? tn(b, v) : tn(b, v), 1, tn(b, -0.25)]); rrp(c, X - 4, y + 0.3, Wd + 8, 11.4, 5); c.fill();
        texture(c, 'wood', X, y + 1.5, Wd, 9, b, j + 9); fR(c, rgba(a, 0.9), X, y + 11.4, Wd, 0.8);
        for (let x = X + 20 + R() * 40; x < X + Wd; x += 70 + R() * 60) { ellp(c, x, y + 6, 2.2, 1.4); stk(c, rgba(a, 0.6), 0.6); }
      }
    }
    c.restore();
  }

  // ---------- curtains ----------
  const CURTAINS = [
    { id: 'lace', name: '蕾丝白纱', buy: 0, c: '#fbf6ee', c2: '#efe4d2', pat: 'lace', cosy: 1 },
    { id: 'gingham', name: '红格子布帘', buy: 120, c: '#f4c4b6', c2: '#e0806e', pat: 'gingham', cosy: 2 },
    { id: 'velvet', name: '酒红丝绒', buy: 220, c: '#b8475a', c2: '#e6b85c', pat: 'velvet', cosy: 3 },
    { id: 'sail', name: '帆布条纹', buy: 160, c: '#f2f0ea', c2: '#4f78a8', pat: 'stripe', cosy: 2 },
    { id: 'moss', name: '苔绿亚麻', buy: 160, c: '#a9c48c', c2: '#6f9258', pat: 'linen', cosy: 2 },
    { id: 'star', name: '星星纱帘', buy: 240, c: '#4b4d92', c2: '#ffe28a', pat: 'stars', cosy: 3 },
    { id: 'berry', name: '草莓波点', buy: 200, c: '#f7b9c8', c2: '#ffffff', pat: 'dots', cosy: 3 },
  ];
  // one gathered curtain panel hanging from (x,y) w wide, h tall; tied back toward `side` (-1 left edge, 1 right edge)
  function curtainPanel(c, x, y, w, h, cu, side, tie = 0.62) {
    const col = cu.c, ty = y + h * tie;
    const outer = side < 0 ? x : x + w, inner = side < 0 ? x + w : x;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y);
    c.quadraticCurveTo(inner - side * w * 0.05, ty - h * 0.2, outer + side * -w * 0.42, ty);
    c.quadraticCurveTo(inner + side * -w * 0.05, ty + h * 0.15, inner - side * w * 0.12, y + h);
    c.lineTo(outer, y + h); c.closePath();
    const g = c.createLinearGradient(x, 0, x + w, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, i % 2 ? tn(col, -0.12) : tn(col, 0.12));
    c.fillStyle = g; c.fill();
    c.save(); c.clip();
    if (cu.pat === 'gingham') { for (let k = x; k < x + w; k += 4) fR(c, rgba(cu.c2, 0.35), k, y, 2, h); for (let k = y; k < y + h; k += 4) fR(c, rgba(cu.c2, 0.35), x, k, w, 2); }
    else if (cu.pat === 'stripe') { for (let k = x + 1; k < x + w; k += 5) fR(c, rgba(cu.c2, 0.8), k, y, 2, h); }
    else if (cu.pat === 'stars') { const R = rng(x * 3 + y); for (let i = 0; i < w * h / 26; i++) { c.fillStyle = rgba(cu.c2, 0.9); star5(c, x + R() * w, y + R() * h, 1.6, 0.7); c.fill(); } }
    else if (cu.pat === 'dots') { for (let k = y + 3, j = 0; k < y + h; k += 5, j++) for (let q = x + 2 + (j % 2) * 2.5; q < x + w; q += 5) fE(c, rgba(cu.c2, 0.85), q, k, 0.9, 0.9); }
    else if (cu.pat === 'lace') { c.globalAlpha = 0.9; for (let k = y + 4, j = 0; k < y + h; k += 6, j++) for (let q = x + 2 + (j % 2) * 3; q < x + w; q += 6) { ellp(c, q, k, 1.4, 1.4); stk(c, rgba(cu.c2, 1), 0.6); } c.globalAlpha = 1; }
    else if (cu.pat === 'velvet') { fR(c, 'rgba(255,255,255,0.12)', x + w * 0.3, y, w * 0.12, h); }
    else if (cu.pat === 'linen') { for (let k = y; k < y + h; k += 1.6) fR(c, 'rgba(255,255,240,0.08)', x, k, w, 0.5); }
    c.fillStyle = lgrad(c, 0, y, 0, y + h, [0, 'rgba(50,25,60,0.12)', 0.25, 'rgba(0,0,0,0)', 1, 'rgba(50,25,60,0.15)']); c.fillRect(x - 4, y, w + 8, h);
    c.restore();
    c.strokeStyle = tn(col, -0.42); c.lineWidth = 0.8; c.stroke();
    // tie-back band
    const bx = outer + side * -w * 0.42;
    fRR(c, cu.pat === 'velvet' ? cu.c2 : tn(col, -0.25), Math.min(bx, outer) - 0.5, ty - 1.5, Math.abs(bx - outer) + 1, 3, 1.4);
    if (cu.pat === 'velvet') { fE(c, cu.c2, bx, ty + 3, 1.3, 3); }
  }
  function curtainRod(c, x0, x1, y, col = '#8b6a4a') {
    ln(c, tn(col, -0.25), 2.2, x0, y + 0.5, x1, y + 0.5); ln(c, tn(col, 0.3), 0.8, x0, y - 0.2, x1, y - 0.2);
    ball(c, x0, y, 2.2, 2.2, col, 0.6); ball(c, x1, y, 2.2, 2.2, col, 0.6);
  }
  function valance(c, x, y, w, cu) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); const n = Math.max(2, Math.round(w / 12));
    for (let i = n; i > 0; i--) { const x1 = x + (i - 1) * w / n; c.quadraticCurveTo(x + (i - 0.5) * w / n, y + 8, x1, y + 3); }
    c.closePath(); c.fillStyle = cu.pat === 'velvet' ? cu.c : tn(cu.c, 0.05); c.fill(); stk(c, tn(cu.c, -0.4), 0.7);
    if (cu.pat === 'velvet') { for (let i = 0; i < n; i++) fE(c, cu.c2, x + (i + 0.5) * w / n, y + 7, 1.1, 1.1); }
  }
// @@CONTINUE_A@@
}
