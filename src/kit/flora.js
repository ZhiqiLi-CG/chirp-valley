// 啾啾谷 · scenery kit · flora  (game.kit.flora)
// Original painted look: every plant is built from shaded clumps, blades and petals lit from the
// top-left, with a darker same-hue outline. Each (kind, seed bucket) is painted once into offscreen
// sprites; sway, bob and rustle are cheap shear / rotate transforms at draw time (no per-frame allocation).

const TAU = Math.PI * 2;
const EMPTY = Object.freeze({});

function mkRng(seed) {
  let a = (seed | 0) ^ 0x2f6b3a1d;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function h01(n) {
  n = Math.imul((n | 0) ^ 0x5bd1e995, 0x27d4eb2d);
  n ^= n >>> 15; n = Math.imul(n, 0x165667b1); n ^= n >>> 13;
  return (n >>> 0) / 4294967296;
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
function hsl(h, s, l, a) {
  h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100); l = clamp(l, 0, 100);
  return a == null ? `hsl(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%)`
    : `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;
}
// five tones of one hue. Shadows drift toward blue for cool hues, toward red for warm ones.
function tones(h, s, l, warm) {
  const d = warm ? -1 : 1;
  return {
    o: hsl(h + 16 * d, s * 0.8, l * 0.42),
    d: hsl(h + 9 * d, s * 0.92, l * 0.72),
    m: hsl(h, s, l),
    l: hsl(h - 7 * d, s * 1.02, l + (100 - l) * 0.2),
    h: hsl(h - 13 * d, s * 0.95, l + (100 - l) * 0.44),
  };
}
const tonesA = (a, warm) => tones(a[0], a[1], a[2], warm);

// ---------------------------------------------------------------- shape helpers (bake time only)
function ell(c, x, y, rx, ry, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); }
function leafPath(c, x, y, len, wid, ang) {
  // pointed leaf centred on (x,y), long axis along ang
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const tx = x + ca * len, ty = y + sa * len, bx = x - ca * len, by = y - sa * len;
  const nx = -sa * wid * 1.25, ny = ca * wid * 1.25;
  c.beginPath(); c.moveTo(bx, by);
  c.quadraticCurveTo(x + nx, y + ny, tx, ty);
  c.quadraticCurveTo(x - nx, y - ny, bx, by);
  c.closePath();
}
function leafFrom(c, x, y, len, wid, ang) {
  // pointed leaf starting at (x,y)
  leafPath(c, x + Math.cos(ang) * len * 0.5, y + Math.sin(ang) * len * 0.5, len * 0.5, wid, ang);
}
function leafO(c, x, y, len, wid, ang, T, lit) {
  leafFrom(c, x, y, len, wid, ang);
  c.lineWidth = 0.9; c.strokeStyle = T.o; c.stroke();
  c.fillStyle = lit ? T.l : T.m; c.fill();
  // midrib + lit half
  const ca = Math.cos(ang), sa = Math.sin(ang);
  c.strokeStyle = lit ? T.h : T.d; c.lineWidth = 0.45; c.globalAlpha = 0.8;
  c.beginPath(); c.moveTo(x + ca * len * 0.15, y + sa * len * 0.15); c.lineTo(x + ca * len * 0.8, y + sa * len * 0.8); c.stroke();
  c.globalAlpha = 1;
}
function mkClump(rnd, x, y, rx, ry, tone, bumps) {
  const n = bumps || 6 + ((rnd() * 4) | 0);
  const rr = [];
  for (let i = 0; i < n; i++) rr.push(0.84 + rnd() * 0.14);
  return { x, y, rx, ry, n, rr, off: rnd() * TAU, tone };
}
function clumpPath(c, k, cx, cy, sc, grow, rot, cont) {
  const rx = k.rx * sc + grow, ry = k.ry * sc + grow, off = k.off + (rot || 0), n = k.n;
  if (!cont) c.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = off + (i / n) * TAU, r = k.rr[i % n];
    const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
    if (i === 0) c.moveTo(x, y);
    else {
      const am = off + ((i - 0.5) / n) * TAU;
      c.quadraticCurveTo(cx + Math.cos(am) * rx * 1.14, cy + Math.sin(am) * ry * 1.14, x, y);
    }
  }
  c.closePath();
}
function defaultDab(c, x, y, rnd) { leafPath(c, x, y, 1.4 + rnd() * 0.9, 0.8 + rnd() * 0.25, -0.75 + (rnd() - 0.5) * 1.3); c.fill(); }
// a canopy of clumps, drawn back to front: silhouette outline, crease, 3 tones, brush dabs
function paintClumps(c, ks, rnd, o) {
  const og = o.grow == null ? 1.3 : o.grow;
  c.fillStyle = o.outline;
  for (const k of ks) { clumpPath(c, k, k.x, k.y, 1, og, 0); c.fill(); }
  if (o.sprigs) {
    // single leaves poking out of the silhouette break the scalloped edge
    for (const k of ks) {
      for (let i = 0; i < o.sprigs; i++) {
        const a = -0.6 + rnd() * (Math.PI + 1.2);   // sides and underside only: no horns on top
        const ex = k.x + Math.cos(a) * k.rx * 1.08, ey = k.y + Math.sin(a) * k.ry * 1.08;
        let inside = false;
        for (const q of o.all || ks) {
          if (q === k) continue;
          const dx = (ex - q.x) / q.rx, dy = (ey - q.y) / q.ry;
          if (dx * dx + dy * dy < 1.05) { inside = true; break; }
        }
        if (inside) continue;
        const ang = Math.atan2(Math.sin(a) * k.ry, Math.cos(a) * k.rx) + (rnd() - 0.5) * 0.7;
        const sx = k.x + Math.cos(a) * k.rx * 0.8, sy = k.y + Math.sin(a) * k.ry * 0.8;
        const len = k.rx * 0.2 + 2.4 + rnd() * 1.2, lit = -(Math.cos(a) * 0.6 + Math.sin(a) * 0.8);
        for (const da of [-0.38, 0.38]) {
          leafFrom(c, sx, sy, len * (da < 0 ? 1 : 0.85), 1.6 + rnd() * 0.4, ang + da);
          c.lineWidth = 1.1; c.strokeStyle = o.outline; c.stroke();
          c.fillStyle = lit > 0.3 ? k.tone.l : lit > -0.3 ? k.tone.m : k.tone.d; c.fill();
        }
      }
    }
  }
  const dab = o.dab || defaultDab;
  const dens = o.dens == null ? 0.12 : o.dens;
  for (const k of ks) {
    const T = k.tone;
    c.globalAlpha = o.crease == null ? 0.55 : o.crease; c.fillStyle = T.o; clumpPath(c, k, k.x, k.y - 0.3, 1, 0.9, 0); c.fill(); c.globalAlpha = 1;
    c.fillStyle = T.d; clumpPath(c, k, k.x, k.y, 1, 0, 0); c.fill();
    c.save(); clumpPath(c, k, k.x, k.y, 1, 0, 0); c.clip();
    c.fillStyle = T.m; clumpPath(c, k, k.x - k.rx * 0.17, k.y - k.ry * 0.22, 0.88, 0, 0.45); c.fill();
    c.fillStyle = T.l; clumpPath(c, k, k.x - k.rx * 0.36, k.y - k.ry * 0.44, 0.46, 0, 1.1); c.fill();
    clumpPath(c, k, k.x - k.rx * (0.05 + rnd() * 0.15), k.y - k.ry * (0.55 + rnd() * 0.1), 0.3, 0, 2.3); c.fill();
    clumpPath(c, k, k.x - k.rx * (0.55 + rnd() * 0.1), k.y - k.ry * (0.05 + rnd() * 0.15), 0.28, 0, 3.1); c.fill();
    if (o.rim !== false) {
      // sunlit rim: the clump minus itself shifted toward the bottom-right
      c.globalAlpha = 0.6; c.fillStyle = T.h;
      clumpPath(c, k, k.x, k.y, 1, 0, 0); clumpPath(c, k, k.x + 1.3, k.y + 1.5, 1, 0, 0, true); c.fill('evenodd');
      c.globalAlpha = 1;
    }
    const nd = Math.round(k.rx * k.ry * dens);
    for (let i = 0; i < nd; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * 1.02;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
      const lit = -(dx * 0.6 + dy * 0.8);
      const x = k.x + dx * k.rx, y = k.y + dy * k.ry;
      if (lit > 0.4) { c.fillStyle = T.h; c.globalAlpha = 0.85; }
      else if (lit > -0.15) { c.fillStyle = rnd() < 0.55 ? T.l : T.d; c.globalAlpha = 0.7; }
      else { c.fillStyle = T.o; c.globalAlpha = 0.32; }
      dab(c, x, y, rnd, lit, T);
    }
    c.globalAlpha = 1;
    c.restore();
  }
}
// unify a painted layer: warm light from the top-left, cool occlusion bottom-right
function volume(c, x0, y0, x1, y1, top, bot) {
  c.save(); c.globalCompositeOperation = 'source-atop';
  const g = c.createLinearGradient(x0 + (x1 - x0) * 0.15, y0, x0 + (x1 - x0) * 0.8, y1);
  g.addColorStop(0, `rgba(255,244,196,${top})`); g.addColorStop(0.42, 'rgba(255,244,196,0)');
  g.addColorStop(0.6, 'rgba(22,30,66,0)'); g.addColorStop(1, `rgba(22,30,66,${bot})`);
  c.fillStyle = g; c.fillRect(x0, y0, x1 - x0, y1 - y0);
  c.restore();
}
function paintShadow(c, cx, cy, rx, ry, a) {
  c.save(); c.translate(cx, cy); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(34,44,62,${a})`); g.addColorStop(0.5, `rgba(34,44,62,${a * 0.82})`); g.addColorStop(1, 'rgba(34,44,62,0)');
  c.fillStyle = g; circ(c, 0, 0, rx); c.fill(); c.restore();
}
const TUFT = ['#4f8f3b', '#5f9f45', '#73b552', '#88c663', '#a2d67c'];
function tufts(c, rnd, x0, x1, y, n, hmin, hmax) {
  const list = [];
  for (let i = 0; i < n; i++) list.push({ x: x0 + rnd() * (x1 - x0), y: y + (rnd() - 0.5) * 1.6, h: hmin + rnd() * (hmax - hmin), l: (rnd() - 0.5) * 3.5, w: 0.8 + rnd() * 0.6, k: (rnd() * TUFT.length) | 0 });
  list.sort((a, b) => a.k - b.k);
  for (const b of list) {
    c.fillStyle = TUFT[b.k];
    c.beginPath(); c.moveTo(b.x - b.w, b.y);
    c.quadraticCurveTo(b.x - b.w * 0.3 + b.l * 0.3, b.y - b.h * 0.6, b.x + b.l, b.y - b.h);
    c.quadraticCurveTo(b.x + b.w * 0.4 + b.l * 0.3, b.y - b.h * 0.5, b.x + b.w, b.y);
    c.closePath(); c.fill();
  }
}
// shaded sphere in any css colour (fruit, berries): tint via translucent overlays
function ball(c, x, y, r, col, rim) {
  c.fillStyle = rim || 'rgba(64,22,26,0.72)'; circ(c, x, y, r + 0.75); c.fill();
  c.fillStyle = col; circ(c, x, y, r); c.fill();
  c.save(); circ(c, x, y, r); c.clip();
  c.fillStyle = 'rgba(70,10,40,0.30)'; circ(c, x + r * 0.5, y + r * 0.55, r * 0.95); c.fill();
  c.fillStyle = 'rgba(255,250,220,0.18)'; circ(c, x - r * 0.4, y - r * 0.45, r * 0.6); c.fill();
  c.restore();
  c.fillStyle = 'rgba(255,255,255,0.8)'; ell(c, x - r * 0.4, y - r * 0.42, r * 0.3, r * 0.2, -0.6); c.fill();
}
function bloomDab(c, x, y, r, petal, centre) {
  c.fillStyle = petal;
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU - 0.3; circ(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, r * 0.78); c.fill(); }
  c.fillStyle = centre; circ(c, x, y, r * 0.5); c.fill();
}
function bark(c, rnd, x0, x1, y0, y1, n, T) {
  for (let i = 0; i < n; i++) {
    const u = rnd(), x = lerp(x0, x1, u), ya = lerp(y0, y1, rnd()), len = 3 + rnd() * 7;
    c.strokeStyle = u < 0.32 ? T.h : T.o; c.globalAlpha = u < 0.32 ? 0.5 : 0.45;
    c.lineWidth = 0.6 + rnd() * 0.5;
    c.beginPath(); c.moveTo(x, ya); c.quadraticCurveTo(x + (rnd() - 0.5) * 2, ya - len * 0.5, x + (rnd() - 0.5) * 1.6, ya - len); c.stroke();
  }
  c.globalAlpha = 1;
}

// ================================================================== install
export default function install(game) {
  game.kit = game.kit || {};

  let RES = 0;
  function res() {
    if (!RES) { const z = (game.zoom || 1) * (game.dpr || 1); RES = Math.max(2, Math.min(3, Math.round(z))); }
    return RES;
  }
  function bake(x0, y0, w, h, fn) {
    const R = res();
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(w * R)); cv.height = Math.max(1, Math.ceil(h * R));
    const c = cv.getContext('2d');
    c.setTransform(R, 0, 0, R, -x0 * R, -y0 * R);
    c.lineJoin = 'round'; c.lineCap = 'round';
    try { fn(c); } catch (err) { console.warn('[flora] bake', err); }
    return { cv, x0, y0, w, h };
  }
  function put(ctx, sp, x, y, s) { ctx.drawImage(sp.cv, x + sp.x0 * s, y + sp.y0 * s, sp.w * s, sp.h * s); }
  function putShear(ctx, sp, x, y, s, py, k) {
    const Y = y + py * s;
    ctx.translate(x, Y); ctx.transform(1, 0, k, 1, 0, 0);
    ctx.drawImage(sp.cv, sp.x0 * s, (sp.y0 - py) * s, sp.w * s, sp.h * s);
    ctx.transform(1, 0, -k, 1, 0, 0); ctx.translate(-x, -Y);
  }
  function putRot(ctx, sp, x, y, s, px, py, a) {
    const X = x + px * s, Y = y + py * s;
    ctx.translate(X, Y); ctx.rotate(a);
    ctx.drawImage(sp.cv, (sp.x0 - px) * s, (sp.y0 - py) * s, sp.w * s, sp.h * s);
    ctx.rotate(-a); ctx.translate(-X, -Y);
  }
  const seedOf = (o) => (Number.isFinite(o.seed) ? Math.floor(o.seed) : 0);
  const modn = (s, n) => ((s % n) + n) % n;
  const tOf = (o) => (Number.isFinite(o.t) ? o.t : game.time || 0);
  const scOf = (o) => (o.scale > 0 ? o.scale : 1);
  function wind(t, ph) { return Math.sin(t * 1.1 + ph) * 0.6 + Math.sin(t * 2.6 + ph * 1.7) * 0.22 + Math.sin(t * 0.35 + ph * 0.3) * 0.4; }

  const store = {};
  // builders are passed with their arguments (no closure per call: nothing is allocated once cached)
  function cached(type, kind, idx, make, a1, a2, a3) {
    const T = store[type] || (store[type] = {});
    const A = T[kind] || (T[kind] = []);
    let v = A[idx];
    if (!v) v = A[idx] = make(a1, a2, a3);
    return v;
  }
  function cachedC(type, kind, idx, key, make, a1, a2, a3) {
    const T = store[type] || (store[type] = {});
    const A = T[kind] || (T[kind] = []);
    const m = A[idx] || (A[idx] = new Map());
    let v = m.get(key);
    if (!v) { v = make(a1, a2, a3); m.set(key, v); }
    return v;
  }
  function boundsOf(ks, pad) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const k of ks) {
      x0 = Math.min(x0, k.x - k.rx * 1.2); x1 = Math.max(x1, k.x + k.rx * 1.2);
      y0 = Math.min(y0, k.y - k.ry * 1.2); y1 = Math.max(y1, k.y + k.ry * 1.2);
    }
    return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad };
  }
  function bakeBox(b, fn) { return bake(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, fn); }

  // ================================================================ trees
  const TREE_VARIANTS = 6;
  const BROAD = {
    oak:     { th: 34, w0: 12, w1: 8, cy: -61, RX: 38, RY: 29, n: 9, r0: 12, r1: 16.5, leaf: [102, 47, 39], bark: [26, 30, 37], knot: true },
    fruit:   { th: 27, w0: 9.5, w1: 6.5, cy: -51, RX: 31, RY: 25, n: 8, r0: 10.5, r1: 14, leaf: [96, 50, 42], bark: [25, 34, 38] },
    blossom: { th: 30, w0: 10, w1: 6, cy: -57, RX: 34, RY: 26, n: 9, r0: 10.5, r1: 15, leaf: [343, 70, 80], bark: [8, 18, 30], warm: true },
    maple:   { th: 33, w0: 10, w1: 6.5, cy: -62, RX: 33, RY: 30, n: 9, r0: 11, r1: 15, leaf: [20, 80, 52], bark: [20, 14, 36], warm: true },
    birch:   { th: 46, w0: 7.5, w1: 4.5, cy: -75, RX: 26, RY: 30, n: 13, r0: 6.5, r1: 9.5, leaf: [90, 48, 50], bark: [40, 18, 90] },
  };
  function trunkPath(c, P) {
    const { h, w0, w1, bend, rl, rr } = P;
    const L0 = -w0 / 2, R0 = w0 / 2;
    c.beginPath();
    c.moveTo(L0 - rl, 1.6);
    c.quadraticCurveTo(L0 - 0.6, 0.4, L0 + 0.2, -3.5);
    c.bezierCurveTo(L0 + 0.8, -h * 0.4, -w1 / 2 + bend * 0.5, -h * 0.72, -w1 / 2 + bend, -h);
    c.lineTo(w1 / 2 + bend, -h);
    c.bezierCurveTo(w1 / 2 + bend * 0.5, -h * 0.72, R0 - 0.8, -h * 0.4, R0 - 0.2, -3.5);
    c.quadraticCurveTo(R0 + 0.6, 0.4, R0 + rr, 1.9);
    c.quadraticCurveTo(R0 * 0.55, 1.3, R0 * 0.2, 2.9);
    c.quadraticCurveTo(-w0 * 0.05, 1.5, L0 * 0.45, 2.3);
    c.quadraticCurveTo(L0 * 0.8, 1.3, L0 - rl, 1.6);
    c.closePath();
  }
  function paintTrunk(c, rnd, P, T) {
    trunkPath(c, P);
    const g = c.createLinearGradient(-P.w0 / 2 - P.rl, 0, P.w0 / 2 + P.rr, 0);
    g.addColorStop(0, T.l); g.addColorStop(0.3, T.m); g.addColorStop(0.7, T.d); g.addColorStop(1, T.d);
    c.fillStyle = g; c.fill();
    c.save(); trunkPath(c, P); c.clip();
    if (P.birch) {
      for (let i = 0; i < 16; i++) {
        const y = -rnd() * P.h, w = lerp(P.w0, P.w1, -y / P.h), x = (rnd() - 0.6) * w * 0.8 + P.bend * (-y / P.h);
        c.strokeStyle = rnd() < 0.7 ? '#3d3640' : '#6b6168'; c.lineWidth = 0.7 + rnd() * 0.8;
        c.beginPath(); c.moveTo(x - 1.5 - rnd() * 1.5, y); c.quadraticCurveTo(x, y + 0.6, x + 1.5 + rnd() * 1.5, y - 0.2); c.stroke();
      }
      c.fillStyle = 'rgba(60,52,60,0.55)'; ell(c, 0.5, -1, P.w0 * 0.6, 3.2); c.fill();
    } else {
      bark(c, rnd, -P.w0 * 0.45, P.w0 * 0.45, -1, -P.h, P.strokes || 10, T);
    }
    const sg = c.createLinearGradient(0, -P.h, 0, -P.h + P.shade);
    sg.addColorStop(0, 'rgba(26,20,42,0.6)'); sg.addColorStop(1, 'rgba(26,20,42,0)');
    c.fillStyle = sg; c.fillRect(-P.w0 - 8, -P.h - 2, P.w0 * 2 + 16, P.shade + 2);
    const rg = c.createLinearGradient(0, -5, 0, 3);
    rg.addColorStop(0, 'rgba(26,20,42,0)'); rg.addColorStop(1, 'rgba(26,20,42,0.28)');
    c.fillStyle = rg; c.fillRect(-P.w0 - 8, -5, P.w0 * 2 + 16, 9);
    if (P.knot) {
      const ky = -P.h * 0.42, kx = P.bend * 0.42 + 1;
      c.fillStyle = T.o; ell(c, kx, ky, 1.5, 2.1); c.fill();
      c.strokeStyle = T.l; c.lineWidth = 0.6; c.beginPath(); c.ellipse(kx, ky, 2.1, 2.7, 0, 1.9, 3.9); c.stroke();
    }
    c.restore();
    trunkPath(c, P); c.strokeStyle = T.o; c.lineWidth = 1.1; c.stroke();
  }
  function domeClumps(rnd, P, cy, RX, RY, toneFor, airy) {
    const ks = [];
    ks.push(mkClump(rnd, (rnd() - 0.5) * 4, cy, RX * (airy ? 0.45 : 0.6), RY * (airy ? 0.5 : 0.6), toneFor(0), 9));
    const n = P.n + ((rnd() * 3) | 0) - 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.45;
      const d = (airy ? 0.66 : 0.58) + rnd() * 0.16;
      const r = P.r0 + rnd() * (P.r1 - P.r0);
      ks.push(mkClump(rnd, Math.cos(a) * RX * d, cy + Math.sin(a) * RY * d, r, r * 0.9, toneFor(i + 1)));
    }
    for (let i = 0; i < 2; i++) {
      const r = P.r0 * 0.9 + rnd() * 3;
      ks.push(mkClump(rnd, (i - 0.5) * RX * 0.55 + (rnd() - 0.5) * 6, cy - RY * 0.52 + rnd() * 4, r, r * 0.88, toneFor(20 + i)));
    }
    for (let i = 0; i < 3; i++) {
      const r = P.r0 * 0.85 + rnd() * 3;
      ks.push(mkClump(rnd, (i - 1) * RX * 0.42 + (rnd() - 0.5) * 5, cy + RY * 0.5 + rnd() * 4, r, r * 0.86, toneFor(30 + i)));
    }
    ks.sort((a, b) => a.y - b.y);
    return ks;
  }
  function buildBroad(kind, b, fruitCol) {
    const P = BROAD[kind];
    const rnd = mkRng(1000 + b * 7919 + kind.charCodeAt(0) * 104729 + kind.length * 31);
    const RX = P.RX * (0.9 + rnd() * 0.2), RY = P.RY * (0.9 + rnd() * 0.2);
    const cy = P.cy * (0.95 + rnd() * 0.1);
    const hue = P.leaf[0] + (rnd() - 0.5) * 14, sat = P.leaf[1] + (rnd() - 0.5) * 8, lig = P.leaf[2] + (rnd() - 0.5) * 6;
    const warm = !!P.warm;
    const maple = [-14, -4, 0, 8, 20];
    const toneFor = (i) => {
      if (kind === 'maple') return tones(hue + maple[(rnd() * maple.length) | 0], sat + (rnd() - 0.5) * 10, lig + (rnd() - 0.5) * 8, true);
      if (kind === 'blossom') return rnd() < 0.22 ? tones(hue + 8, sat * 0.55, Math.min(92, lig + 8), true) : tones(hue + (rnd() - 0.5) * 8, sat, lig + (rnd() - 0.5) * 5, true);
      return tones(hue + (rnd() - 0.5) * 7, sat + (rnd() - 0.5) * 6, lig + (rnd() - 0.5) * 5, warm);
    };
    const base = tones(hue, sat, lig, warm);
    const ks = domeClumps(rnd, P, cy, RX, RY, toneFor, kind === 'birch');
    const split = cy + RY * 0.1;
    const backK = ks.filter((k) => k.y < split), frontK = ks.filter((k) => k.y >= split);
    const box = boundsOf(ks, 3);
    let dab = defaultDab, dens = 0.12;
    if (kind === 'blossom') { dab = (c, x, y, r2) => { circ(c, x, y, 0.8 + r2() * 0.7); c.fill(); }; dens = 0.16; }
    if (kind === 'birch') { dens = 0.3; dab = (c, x, y, r2) => { ell(c, x, y, 1.0 + r2() * 0.5, 0.75 + r2() * 0.3, r2() * 3); c.fill(); }; }
    if (kind === 'maple') dab = (c, x, y, r2) => { leafPath(c, x, y, 1.6 + r2() * 0.9, 1.0, r2() * TAU); c.fill(); };
    const accents = (c, list, nAcc) => {
      if (kind === 'fruit') {
        const col = fruitCol || '#e8473c';
        for (let i = 0; i < nAcc; i++) {
          const k = list[(rnd() * list.length) | 0];
          const a = rnd() * TAU, d = 0.25 + rnd() * 0.5;
          const x = k.x + Math.cos(a) * d * k.rx, y = k.y + Math.sin(a) * d * k.ry;
          c.fillStyle = base.d; leafPath(c, x + 1.6, y - 2.2, 1.6, 0.8, -0.5); c.fill();
          ball(c, x, y, 2.5 + rnd() * 0.6, col);
          c.strokeStyle = '#5a3a20'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y - 2.4); c.lineTo(x + 0.6, y - 3.6); c.stroke();
        }
      } else if (kind === 'blossom') {
        for (let i = 0; i < nAcc * 3; i++) {
          const k = list[(rnd() * list.length) | 0];
          const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.85;
          const dx = Math.cos(a) * d, dy = Math.sin(a) * d, lit = -(dx * 0.6 + dy * 0.8);
          bloomDab(c, k.x + dx * k.rx, k.y + dy * k.ry, 0.75 + rnd() * 0.35, lit > -0.1 ? '#fff6f8' : hsl(hue, sat * 0.7, lig - 6), lit > -0.1 ? '#f4b23e' : hsl(hue - 10, sat, lig - 22));
        }
      } else if (kind === 'birch') {
        c.globalAlpha = 0.9;
        for (let i = 0; i < nAcc; i++) {
          const k = list[(rnd() * list.length) | 0];
          c.fillStyle = 'rgba(255,255,220,0.5)'; leafPath(c, k.x - k.rx * 0.3 + (rnd() - 0.5) * 4, k.y - k.ry * 0.4 + (rnd() - 0.5) * 4, 1.4, 0.8, -0.6); c.fill();
        }
        c.globalAlpha = 1;
      }
    };
    const paintLayer = (list, nAcc) => bakeBox(list === backK && kind === 'birch' ? box : boundsOf(list, 5), (c) => {
      if (kind === 'birch' && list === backK) {
        c.strokeStyle = '#efe9dc'; c.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          const a = -Math.PI / 2 + (i - 1.5) * 0.45;
          c.beginPath(); c.moveTo(0, cy + RY * 0.6); c.quadraticCurveTo(Math.cos(a) * 6, cy + RY * 0.1, Math.cos(a) * RX * 0.75, cy + Math.sin(a) * RY * 0.7); c.stroke();
        }
      }
      paintClumps(c, list, rnd, { outline: base.o, dab, dens, sprigs: kind === 'blossom' ? 1 : kind === 'birch' ? 3 : 2, all: ks, crease: kind === 'birch' ? 0.35 : 0.55 });
      volume(c, box.x0, box.y0, box.x1, box.y1, 0.14, 0.3);
      accents(c, list, nAcc);
    });
    const back = paintLayer(backK, 4), front = paintLayer(frontK, 6);
    const th = P.th * (0.92 + rnd() * 0.16), bend = (rnd() - 0.5) * 5;
    const TP = { h: th + 4, w0: P.w0 * (0.9 + rnd() * 0.2), w1: P.w1, bend, rl: 2 + rnd() * 2.5, rr: 2 + rnd() * 2.5, shade: 14, knot: P.knot && b % 2 === 0, birch: kind === 'birch', strokes: 12 };
    const barkT = tones(P.bark[0], P.bark[1], P.bark[2], true);
    const trunk = bake(-P.w0 - 9, -th - 8, P.w0 * 2 + 18, th + 13, (c) => {
      if (kind === 'birch' && b % 2 === 1) {
        // a thinner second stem leaning out
        c.save(); c.translate(3, 0); c.rotate(0.16);
        paintTrunk(c, rnd, { h: th + 2, w0: 4.5, w1: 3, bend: -2, rl: 0.5, rr: 0.5, shade: 12, birch: true }, barkT);
        c.restore();
      }
      paintTrunk(c, rnd, TP, barkT);
      tufts(c, rnd, -TP.w0 / 2 - 6, TP.w0 / 2 + 6, 2, 11, 2.5, 6.5);
    });
    const SRX = RX * 0.95;
    const shadow = bake(-SRX, -SRX * 0.42, SRX * 2.35, SRX * 0.9, (c) => {
      paintShadow(c, RX * 0.2, 2, SRX, SRX * 0.36, 0.36);
      paintShadow(c, 1.5, 0.8, TP.w0 * 1.1, 3, 0.42);
      if (kind === 'blossom' || kind === 'maple') {
        for (let i = 0; i < 26; i++) {
          const a = rnd() * TAU, d = Math.sqrt(rnd());
          const x = RX * 0.15 + Math.cos(a) * d * SRX * 0.95, y = 2 + Math.sin(a) * d * SRX * 0.34;
          if (Math.abs(x) < TP.w0 && y < 2) continue;
          c.fillStyle = kind === 'blossom' ? (rnd() < 0.5 ? '#fbd3e0' : '#f6aac4') : hsl(hue + maple[(rnd() * 5) | 0], 80, 52);
          leafPath(c, x, y, 1.2 + rnd() * 0.5, 0.7, rnd() * TAU); c.fill();
        }
      } else if (kind === 'fruit' && b % 2 === 0) {
        const fx = RX * 0.5, fy = 3;
        paintShadow(c, fx + 1, fy + 1.4, 3.2, 1.3, 0.35);
        ball(c, fx, fy, 2.4, fruitCol || '#e8473c');
      }
    });
    return { shadow, trunk, back, front, py: -th, amp: 0.016 };
  }

  function buildPine(b) {
    const rnd = mkRng(77001 + b * 6173);
    const hue = 150 + (rnd() - 0.5) * 16, sat = 30 + rnd() * 10, lig = 32 + rnd() * 6;
    const T = tones(hue, sat, lig);
    const nT = 4 + (b % 2) + (rnd() < 0.3 ? 1 : 0);
    const topY = -(98 + rnd() * 10), hem0 = -12, W0 = 27 + rnd() * 6;
    const tiers = [];
    for (let i = 0; i < nT; i++) {
      const f = i / (nT - 1);
      const hy = lerp(hem0, topY + 24, f);
      const W = lerp(W0, 10, Math.pow(f, 0.9));
      const ay = i === nT - 1 ? topY : hy - lerp(30, 22, f);
      const ax = (rnd() - 0.5) * 2;
      const teeth = Math.max(4, Math.round(W / 3.8));
      const curve = (x) => (1 - Math.pow((x - ax) / W, 2)) * W * 0.16;
      const pts = [];
      for (let j = 0; j < teeth; j++) {
        const u0 = 1 - j / teeth, u1 = 1 - (j + 1) / teeth, um = (u0 + u1) / 2;
        const xm = ax + (um * 2 - 1) * W, xv = ax + (u1 * 2 - 1) * W;
        pts.push({ tx: xm, ty: hy + curve(xm) + 3 + rnd() * 2.4, vx: xv, vy: hy + curve(xv) - 0.4 + rnd() * 0.8 });
      }
      tiers.push({ ax, ay, hy, W, pts });
    }
    function tierPath(c, tr, g, sx) {
      const { ax, ay, hy } = tr; const W = tr.W * (sx || 1);
      c.beginPath();
      c.moveTo(ax, ay - g);
      c.bezierCurveTo(ax + W * 0.2 + g, ay + (hy - ay) * 0.3, ax + W * 0.78 + g, hy - (hy - ay) * 0.22, ax + W + g, hy + g * 0.5);
      for (const p of tr.pts) c.quadraticCurveTo(ax + (p.tx - ax) * (sx || 1), p.ty + g, ax + (p.vx - ax) * (sx || 1), p.vy + g * 0.5);
      c.bezierCurveTo(ax - W * 0.78 - g, hy - (hy - ay) * 0.22, ax - W * 0.2 - g, ay + (hy - ay) * 0.3, ax, ay - g);
      c.closePath();
    }
    function paintTier(c, tr, i) {
      if (i > 0) { c.save(); c.globalAlpha = 0.42; c.fillStyle = T.o; c.translate(0.8, 3.4); tierPath(c, tr, 0, 0.86); c.fill(); c.restore(); }
      c.fillStyle = T.o; tierPath(c, tr, 1.3); c.fill();
      const g = c.createLinearGradient(tr.ax - tr.W, tr.ay, tr.ax + tr.W * 0.7, tr.hy + 4);
      g.addColorStop(0, T.l); g.addColorStop(0.42, T.m); g.addColorStop(0.85, T.d);
      c.fillStyle = g; tierPath(c, tr, 0); c.fill();
      c.save(); tierPath(c, tr, 0); c.clip();
      const n = Math.round(tr.W * (tr.hy - tr.ay) * 0.22);
      for (let k = 0; k < n; k++) {
        const v = 0.15 + rnd() * 0.95, u = (rnd() * 2 - 1);
        const x = tr.ax + u * tr.W * v, y = lerp(tr.ay, tr.hy + 3, v);
        const dx = x - tr.ax, dy = y - tr.ay, dl = Math.hypot(dx, dy) || 1;
        const len = 2.2 + rnd() * 2.2;
        if (u < -0.15) { c.strokeStyle = T.h; c.globalAlpha = 0.7; }
        else if (u < 0.35) { c.strokeStyle = T.l; c.globalAlpha = 0.45; }
        else { c.strokeStyle = T.o; c.globalAlpha = 0.4; }
        c.lineWidth = 0.75;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + (dx / dl) * len, y + (dy / dl) * len); c.stroke();
      }
      c.globalAlpha = 1;
      // shade at the hem lip
      const hg = c.createLinearGradient(0, tr.hy - 2, 0, tr.hy + 6);
      hg.addColorStop(0, 'rgba(16,30,50,0)'); hg.addColorStop(1, 'rgba(16,30,50,0.3)');
      c.fillStyle = hg; c.fillRect(tr.ax - tr.W - 3, tr.hy - 2, tr.W * 2 + 6, 9);
      c.restore();
      // sunlit tips on the left half of the hem
      c.strokeStyle = T.h; c.lineWidth = 0.7;
      let prevx = tr.ax + tr.W, prevy = tr.hy;
      for (const p of tr.pts) {
        if (p.tx < tr.ax - tr.W * 0.1) { c.globalAlpha = 0.55; c.beginPath(); c.moveTo(prevx - 0.6, prevy - 1.2); c.quadraticCurveTo(p.tx - 0.4, p.ty - 2.2, p.vx, p.vy - 1.4); c.stroke(); }
        prevx = p.vx; prevy = p.vy;
      }
      c.globalAlpha = 1;
      if (i % 2 === 1 && rnd() < 0.8) {
        const p = tr.pts[1 + ((rnd() * (tr.pts.length - 2)) | 0)];
        c.fillStyle = '#4a2c18'; ell(c, p.tx, p.ty - 1, 1.6, 2.3); c.fill();
        c.fillStyle = '#8f5f36'; ell(c, p.tx - 0.2, p.ty - 1.2, 1.1, 1.8); c.fill();
        c.fillStyle = '#c08a55'; ell(c, p.tx - 0.5, p.ty - 1.8, 0.4, 0.7); c.fill();
      }
    }
    const box = { x0: -W0 - 6, y0: topY - 8, x1: W0 + 6, y1: hem0 + 12 };
    const half = Math.ceil(nT / 2);
    const back = bakeBox(box, (c) => { for (let i = 0; i < half; i++) paintTier(c, tiers[i], i); volume(c, box.x0, box.y0, box.x1, box.y1, 0.08, 0.2); });
    const front = bakeBox(box, (c) => {
      for (let i = half; i < nT; i++) paintTier(c, tiers[i], i);
      const tp = tiers[nT - 1];
      c.strokeStyle = T.o; c.lineWidth = 1.8; c.beginPath(); c.moveTo(tp.ax, tp.ay + 2); c.lineTo(tp.ax + 0.4, tp.ay - 4); c.stroke();
      c.strokeStyle = T.l; c.lineWidth = 0.8; c.beginPath(); c.moveTo(tp.ax, tp.ay + 1); c.lineTo(tp.ax + 0.4, tp.ay - 3.4); c.stroke();
      volume(c, box.x0, box.y0, box.x1, box.y1, 0.1, 0.18);
    });
    const barkT = tones(18, 30, 30, true);
    const trunk = bake(-14, -26, 28, 31, (c) => {
      paintTrunk(c, rnd, { h: 22, w0: 8, w1: 5.5, bend: 0, rl: 2, rr: 2.5, shade: 10, strokes: 7 }, barkT);
      tufts(c, rnd, -9, 9, 2, 9, 2, 5.5);
    });
    const shadow = bake(-W0, -12, W0 * 2.4, 26, (c) => {
      paintShadow(c, W0 * 0.25, 2, W0 * 1.05, 9, 0.36);
      paintShadow(c, 1.2, 0.8, 7, 2.6, 0.42);
      for (let i = 0; i < 8; i++) { c.strokeStyle = 'rgba(120,80,50,0.55)'; c.lineWidth = 0.5; const x = (rnd() - 0.3) * W0, y = (rnd() - 0.5) * 8 + 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + 0.6); c.stroke(); }
    });
    return { shadow, trunk, back, front, py: -14, amp: 0.012 };
  }

  function buildPalm(b) {
    const rnd = mkRng(55001 + b * 3571);
    const lean = (b % 2 ? 1 : -1) * (7 + rnd() * 9);
    const H = 70 + rnd() * 10;
    const cx = lean, cy = -H;
    const barkT = tones(33, 34, 52, true);
    const leafHue = 108 + (rnd() - 0.5) * 16;
    const TF = tones(leafHue - 10, 56, 44), TB = tones(leafHue - 2, 50, 34), TDRY = tones(36, 42, 50, true);
    const bez = (u) => ({ x: 2 * (1 - u) * u * lean * 0.05 + u * u * cx, y: 2 * (1 - u) * u * (-H * 0.55) + u * u * cy });
    const N = 22, L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, p = bez(u), q = bez(Math.min(1, u + 0.01)), p0 = bez(Math.max(0, u - 0.01));
      let tx = q.x - p0.x, ty = q.y - p0.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const w = lerp(9.5, 5.6, u) + (u < 0.1 ? (0.1 - u) * 40 : 0);
      L.push({ x: p.x + ty * w * 0.5, y: p.y - tx * w * 0.5 }); R.push({ x: p.x - ty * w * 0.5, y: p.y + tx * w * 0.5 });
    }
    const trunkPathP = (c) => { c.beginPath(); c.moveTo(L[0].x, L[0].y + 1); for (const p of L) c.lineTo(p.x, p.y); for (let i = R.length - 1; i >= 0; i--) c.lineTo(R[i].x, R[i].y); c.lineTo(R[0].x, R[0].y + 1); c.closePath(); };
    const trunk = bake(Math.min(0, cx) - 16, cy - 4, Math.abs(cx) + 32, H + 9, (c) => {
      trunkPathP(c);
      const g = c.createLinearGradient(-6, 0, 6, 0);
      g.addColorStop(0, barkT.l); g.addColorStop(0.35, barkT.m); g.addColorStop(0.8, barkT.d);
      c.save(); trunkPathP(c); c.clip();
      c.fillStyle = barkT.m; c.fillRect(-60, cy - 10, 140, H + 20);
      for (let i = 0; i < N; i++) {
        const a = L[i], bR = R[i], a2 = L[i + 1], b2 = R[i + 1];
        const gg = c.createLinearGradient(a.x, a.y, bR.x, bR.y);
        gg.addColorStop(0, barkT.l); gg.addColorStop(0.4, barkT.m); gg.addColorStop(1, barkT.d);
        c.fillStyle = gg; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a2.x, a2.y); c.lineTo(b2.x, b2.y); c.lineTo(bR.x, bR.y); c.closePath(); c.fill();
      }
      for (let i = 1; i < N; i += 1.6) {
        const k = Math.floor(i), a = L[k], bR = R[k];
        const mx = (a.x + bR.x) / 2, my = (a.y + bR.y) / 2 + 1.6;
        c.strokeStyle = barkT.o; c.globalAlpha = 0.6; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, bR.x, bR.y); c.stroke();
        c.strokeStyle = barkT.h; c.globalAlpha = 0.55; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(a.x + 0.8, a.y - 1); c.quadraticCurveTo(lerp(a.x, mx, 0.6), lerp(a.y, my, 0.6) - 1, mx - 0.5, my - 1.2); c.stroke();
      }
      c.globalAlpha = 1;
      const sg = c.createLinearGradient(0, cy, 0, cy + 14);
      sg.addColorStop(0, 'rgba(26,20,42,0.55)'); sg.addColorStop(1, 'rgba(26,20,42,0)');
      c.fillStyle = sg; c.fillRect(-60, cy - 2, 140, 16);
      c.restore();
      trunkPathP(c); c.strokeStyle = barkT.o; c.lineWidth = 1.1; c.stroke();
    });
    // fronds
    const nF = 9 + (b % 2);
    const fronds = [];
    for (let i = 0; i < nF; i++) {
      let a = (i / nF) * TAU + rnd() * 0.4 + 0.2;
      if (Math.abs(Math.cos(a)) < 0.35 && Math.sin(a) < 0) a += Math.cos(a) < 0 ? -0.5 : 0.5;
      const dx = Math.cos(a), dy = Math.sin(a) * 0.5;
      const Lf = (34 + rnd() * 8) * (dy < 0 ? 0.8 : 1);
      const droop = 9 + rnd() * 6 + Math.abs(dx) * 6;
      const E = { x: cx + dx * Lf, y: cy + dy * Lf + droop };
      const Q = { x: cx + dx * Lf * 0.55, y: cy + dy * Lf * 0.55 - 8 - rnd() * 4 };
      fronds.push({ a, dy, E, Q, back: dy < -0.05, w: 9 + rnd() * 2 });
    }
    // one or two old dried fronds hang under the crown
    for (let i = 0; i < 1 + (b % 2); i++) {
      const sd = i ? 1 : -1;
      fronds.push({ a: 0, dy: -1, E: { x: cx + sd * (10 + rnd() * 4), y: cy + 20 + rnd() * 4 }, Q: { x: cx + sd * 9, y: cy + 2 }, back: true, dry: true, w: 5 });
    }
    fronds.sort((p, q) => p.dy - q.dy);
    function paintFrond(c, f, T) {
      const C = { x: cx, y: cy };
      const pt = (u) => ({ x: (1 - u) * (1 - u) * C.x + 2 * (1 - u) * u * f.Q.x + u * u * f.E.x, y: (1 - u) * (1 - u) * C.y + 2 * (1 - u) * u * f.Q.y + u * u * f.E.y });
      const M = 16, sideA = [], sideB = [], mid = [];
      for (let j = 0; j <= M; j++) {
        const u = j / M, p = pt(u), q = pt(Math.min(1, u + 0.02)), p0 = pt(Math.max(0, u - 0.02));
        let tx = q.x - p0.x, ty = q.y - p0.y; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        const len = f.w * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.04)), 0.7) * (1 - u * 0.3);
        mid.push(p);
        // leaflets hang: normal + gravity + a little toward the tip
        sideA.push({ tx: p.x + nx * len * 0.62 + tx * len * 0.45, ty: p.y + ny * len * 0.62 + ty * len * 0.45 + len * 0.55, vx: p.x + nx * len * 0.16, vy: p.y + ny * len * 0.16 + 0.4 });
        sideB.push({ tx: p.x - nx * len * 0.62 + tx * len * 0.45, ty: p.y - ny * len * 0.62 + ty * len * 0.45 + len * 0.55, vx: p.x - nx * len * 0.16, vy: p.y - ny * len * 0.16 + 0.4 });
      }
      const half = (side) => {
        c.beginPath(); c.moveTo(C.x, C.y);
        for (let j = 1; j < M; j++) { c.lineTo(side[j].tx, side[j].ty); c.lineTo(side[j + 1].vx, side[j + 1].vy); }
        c.lineTo(mid[M].x, mid[M].y);
        for (let j = M; j >= 0; j--) c.lineTo(mid[j].x, mid[j].y);
        c.closePath();
      };
      const upA = (sideA[M >> 1].ty - mid[M >> 1].y) < 0;
      c.strokeStyle = T.o; c.lineWidth = 1.3;
      half(sideA); c.stroke(); half(sideB); c.stroke();
      c.fillStyle = upA ? T.l : T.m; half(sideA); c.fill();
      c.fillStyle = upA ? T.m : T.d; half(sideB); c.fill();
      c.strokeStyle = T.h; c.lineWidth = 0.8; c.beginPath(); c.moveTo(C.x, C.y);
      for (let j = 1; j <= M; j++) c.lineTo(mid[j].x, mid[j].y);
      c.stroke();
    }
    const box = { x0: cx - 52, y0: cy - 26, x1: cx + 52, y1: cy + 38 };
    const back = bakeBox(box, (c) => { for (const f of fronds) if (f.back && f.dry) paintFrond(c, f, TDRY); for (const f of fronds) if (f.back && !f.dry) paintFrond(c, f, TB); });
    const front = bakeBox(box, (c) => {
      for (let i = 0; i < 3; i++) ball(c, cx - 3.2 + i * 3.2 + (rnd() - 0.5), cy + 2.5 + (i === 1 ? 1.5 : 0), 2.9, '#7a5530', 'rgba(50,30,15,0.8)');
      for (const f of fronds) if (!f.back) paintFrond(c, f, TF);
      c.fillStyle = TF.o; circ(c, cx, cy, 2.2); c.fill(); c.fillStyle = TF.d; circ(c, cx - 0.3, cy - 0.3, 1.5); c.fill();
    });
    const shadow = bake(-30, -12, 80, 26, (c) => {
      paintShadow(c, cx * 0.6 + 12, 3, 30, 9, 0.32);
      paintShadow(c, 1.5, 0.8, 8, 2.8, 0.42);
    });
    return { shadow, trunk, back, front, rot: true, px: cx, py: cy, amp: 0.035 };
  }

  function buildWillow(b) {
    const rnd = mkRng(66001 + b * 4441);
    const hue = 78 + (rnd() - 0.5) * 14, sat = 44 + rnd() * 8, lig = 48 + rnd() * 5;
    const base = tones(hue, sat, lig);
    const cy = -66 - rnd() * 4, RX = 34 + rnd() * 5, RY = 20 + rnd() * 3;
    const P = { n: 9, r0: 10, r1: 13.5 };
    const ks = domeClumps(rnd, P, cy, RX, RY, () => tones(hue + (rnd() - 0.5) * 8, sat, lig + (rnd() - 0.5) * 5));
    const box = boundsOf(ks, 3);
    const crown = bakeBox(box, (c) => { paintClumps(c, ks, rnd, { outline: base.o, dens: 0.14 }); volume(c, box.x0, box.y0, box.x1, box.y1, 0.12, 0.25); });
    const strands = [];
    const nS = 34;
    for (let i = 0; i < nS; i++) {
      if (rnd() < 0.12) continue;
      const th = (i / nS) * TAU + rnd() * 0.25;
      const sx = Math.cos(th) * RX * 0.92, sy = cy + Math.sin(th) * RY * 0.5 + 4;
      const front = Math.sin(th) > -0.2;
      let ey = front ? -(2 + rnd() * rnd() * 26) : -(14 + rnd() * 18);
      if (front && Math.abs(sx) < 9) ey = -(24 + rnd() * 6);
      strands.push({ sx, sy: front ? sy - 2 : sy - 6, ex: sx * 1.04 + (rnd() - 0.5) * 3, ey, front, cx: sx * 1.22 + (rnd() - 0.5) * 3, tone: tones(hue + (rnd() - 0.5) * 12, sat, lig + (rnd() - 0.5) * 8) });
    }
    function paintStrands(c, list, T, dark) {
      const sp = (s, u) => ({ x: (1 - u) * (1 - u) * s.sx + 2 * (1 - u) * u * s.cx + u * u * s.ex, y: lerp(s.sy, s.ey, u) });
      const ribbon = (s, w0, w1, g) => {
        const n = 26; c.beginPath();
        // scalloped edges: overlapping little leaves along each side
        for (let j = 0; j <= n; j++) { const u = j / n, p = sp(s, u), w = lerp(w0, w1, u) * (0.75 + 0.5 * Math.abs(Math.sin(u * 22 + s.sx))) + g; if (j) c.lineTo(p.x - w, p.y); else c.moveTo(p.x - w, p.y); }
        for (let j = n; j >= 0; j--) { const u = j / n, p = sp(s, u), w = lerp(w0, w1, u) * (0.75 + 0.5 * Math.abs(Math.cos(u * 20 + s.sx))) + g; c.lineTo(p.x + w, p.y); }
        c.closePath();
      };
      for (const s of list) { c.fillStyle = T.o; ribbon(s, 1.5, 0.45, 0.8); c.fill(); }
      for (const s of list) {
        const tt = s.tone || T;
        c.fillStyle = dark ? tt.d : tt.m; ribbon(s, 1.5, 0.45, 0); c.fill();
        const n = Math.max(4, Math.round((s.ey - s.sy) / 2.4));
        for (let j = 1; j <= n; j++) {
          const u = j / n, p = sp(s, u), side = j % 2 ? 1 : -1;
          c.fillStyle = dark ? tt.m : side < 0 ? (j % 4 === 1 ? tt.h : tt.l) : tt.d;
          c.globalAlpha = dark ? 0.5 : 0.85;
          leafPath(c, p.x + side * 0.6, p.y, 1.4 - u * 0.4, 0.5, Math.PI / 2 + side * 0.3); c.fill();
        }
        c.globalAlpha = 1;
      }
    }
    const fs = strands.filter((s) => s.front), bs = strands.filter((s) => !s.front);
    const sbox = { x0: -RX * 1.3, y0: cy - RY * 0.6 - 9, x1: RX * 1.3, y1: 4 };
    const frontS = bake(sbox.x0, sbox.y0, sbox.x1 - sbox.x0, sbox.y1 - sbox.y0, (c) => { paintStrands(c, fs, base, false); volume(c, sbox.x0, sbox.y0, sbox.x1, sbox.y1, 0.05, 0.22); });
    const backS = bake(sbox.x0, sbox.y0, sbox.x1 - sbox.x0, sbox.y1 - sbox.y0, (c) => { paintStrands(c, bs, tones(hue + 8, sat * 0.9, lig * 0.78), true); });
    const barkT = tones(24, 24, 34, true);
    const th = 34;
    const trunk = bake(-18, -th - 8, 36, th + 13, (c) => {
      paintTrunk(c, rnd, { h: th + 4, w0: 11, w1: 7.5, bend: (rnd() - 0.5) * 4, rl: 3, rr: 3.5, shade: 18, strokes: 16, knot: b % 2 === 1 }, tones(26, 26, 38, true));
      tufts(c, rnd, -12, 12, 2, 12, 2.5, 6.5);
    });
    const shadow = bake(-RX, -14, RX * 2.4, 30, (c) => { paintShadow(c, RX * 0.2, 2, RX * 1.02, 11, 0.36); paintShadow(c, 1.5, 0.8, 11, 3.2, 0.42); });
    return { shadow, under: backS, upy: cy, uamp: 0.02, trunk, back: crown, front: null, strands: frontS, spy: cy, samp: 0.03, py: -th, amp: 0.012 };
  }

  const TREE_BUILD = {
    oak: (b) => buildBroad('oak', b), fruit: (b, f) => buildBroad('fruit', b, f), blossom: (b) => buildBroad('blossom', b),
    maple: (b) => buildBroad('maple', b), birch: (b) => buildBroad('birch', b), pine: buildPine, palm: buildPalm, willow: buildWillow,
  };
  const TREE_ALIAS = { round: 'oak', cherry: 'blossom', sakura: 'blossom', apple: 'fruit', orange: 'fruit', fir: 'pine', spruce: 'pine', autumn: 'maple', coconut: 'palm' };
  function getTree(kind, b, fruit) {
    if (kind === 'fruit') return cachedC('tree', kind, b, fruit || '', TREE_BUILD.fruit, b, fruit);
    return cached('tree', kind, b, TREE_BUILD[kind], b);
  }
  function tree(ctx, x, y, o) {
    o = o || EMPTY;
    let kind = o.kind;
    if (!TREE_BUILD[kind]) kind = TREE_ALIAS[kind] || 'oak';
    const seed = seedOf(o);
    const T = getTree(kind, modn(seed, TREE_VARIANTS), typeof o.fruit === 'string' ? o.fruit : null);
    const s = scOf(o) * (0.94 + 0.12 * h01(seed + 11));
    const t = tOf(o), part = o.part || 'all';
    const ph = h01(seed * 3 + 7) * TAU + x * 0.01;
    ctx.save();
    if (o.alpha != null && o.alpha < 1) ctx.globalAlpha *= Math.max(0, o.alpha);
    if (part === 'shadow') { put(ctx, T.shadow, x, y, s); ctx.restore(); return; }
    if (part !== 'top') {
      if (o.shadow !== false) put(ctx, T.shadow, x, y, s);
      if (T.under) put(ctx, T.under, x + wind(t - 0.6, ph) * T.uamp * 22 * s, y, s);
      put(ctx, T.trunk, x, y, s);
    }
    if (part !== 'trunk') {
      const w1 = wind(t, ph), w2 = wind(t - 0.3, ph + 0.4);
      if (T.rot) { putRot(ctx, T.back, x, y, s, T.px, T.py, w1 * T.amp * 0.7); putRot(ctx, T.front, x, y, s, T.px, T.py, w2 * T.amp); }
      else {
        // canopies sway by a sub-pixel slide (axis-aligned blits stay on the fast path); layers lag each other
        const H = (T.py - T.back.y0) * 0.55 * s;
        put(ctx, T.back, x - w1 * T.amp * 0.85 * H, y, s);
        if (T.front) put(ctx, T.front, x - w2 * T.amp * H, y, s);
      }
      if (T.strands) put(ctx, T.strands, x - wind(t - 0.7, ph) * T.samp * 30 * s, y, s);
    }
    ctx.restore();
  }

  // ================================================================ bushes
  const BUSH_VARIANTS = 5;
  const BERRY = ['#4561c9', '#d8344a', '#8a3fa0', '#f08a2a', '#2f3f8f'];
  const BLOOM = [['#f7a8c9', '#fff2a8'], ['#fffaf2', '#f4c430'], ['#f8d64e', '#e98b2a'], ['#c9a6f0', '#fff0b0'], ['#f47d62', '#ffe38a']];
  function buildBush(kind, b) {
    const rnd = mkRng(31000 + b * 977 + kind.charCodeAt(0) * 131);
    if (kind === 'hedge') return buildHedge(b, rnd);
    const bc = kind === 'berry' ? [130, 36, 33] : kind === 'flower' ? [112, 42, 40] : [102, 46, 42];
    const hue = bc[0] + (rnd() - 0.5) * 14, sat = bc[1] + (rnd() - 0.5) * 6, lig = bc[2] + (rnd() - 0.5) * 6;
    const base = tones(hue, sat, lig);
    const RX = 13 + rnd() * 4, RY = 9.5 + rnd() * 2.5, cy = -RY * 0.95;
    const ks = [mkClump(rnd, (rnd() - 0.5) * 2, cy, RX * 0.68, RY * 0.66, tones(hue, sat, lig), 8)];
    const n = 6 + ((rnd() * 2) | 0);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.5, r = 5.8 + rnd() * 2.8;
      ks.push(mkClump(rnd, Math.cos(a) * RX * 0.6, cy + Math.sin(a) * RY * 0.55, r, r * 0.88, tones(hue + (rnd() - 0.5) * 8, sat, lig + (rnd() - 0.5) * 5)));
    }
    for (let i = 0; i < 2; i++) { const r = 5.5 + rnd() * 2; ks.push(mkClump(rnd, (i - 0.5) * RX * 0.7, cy + RY * 0.55, r, r * 0.85, tones(hue, sat, lig + 2))); }
    ks.sort((p, q) => p.y - q.y);
    const box = boundsOf(ks, 3); box.y1 = Math.max(box.y1, 4); box.x0 = Math.min(box.x0, -RX - 4); box.x1 = Math.max(box.x1, RX + 4);
    const body = bakeBox(box, (c) => {
      paintClumps(c, ks, rnd, { outline: base.o, dens: 0.15 });
      volume(c, box.x0, box.y0, box.x1, box.y1, 0.12, 0.28);
      if (kind === 'berry') {
        const col = BERRY[b % BERRY.length];
        for (let i = 0; i < 8; i++) {
          const k = ks[(rnd() * ks.length) | 0], a = rnd() * TAU, d = rnd() * 0.6;
          const x = k.x + Math.cos(a) * d * k.rx, y = k.y + Math.sin(a) * d * k.ry;
          const m = 2 + ((rnd() * 2) | 0);
          for (let j = 0; j < m; j++) ball(c, x + (j - m / 2) * 2.1 + 1, y + (j % 2) * 1.4, 1.45, col, 'rgba(30,20,40,0.7)');
        }
      } else if (kind === 'flower') {
        const [pc, cc] = BLOOM[b % BLOOM.length];
        for (let i = 0; i < 16; i++) {
          const k = ks[(rnd() * ks.length) | 0], a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.75;
          const x = k.x + Math.cos(a) * d * k.rx, y = k.y + Math.sin(a) * d * k.ry;
          c.fillStyle = 'rgba(40,30,50,0.35)'; circ(c, x + 0.4, y + 0.6, 2.3); c.fill();
          bloomDab(c, x, y, 1.15 + rnd() * 0.3, pc, cc);
        }
      }
      tufts(c, rnd, -RX * 0.8, RX * 0.8, 2.2, 9, 2, 5);
    });
    const shadow = bake(-RX - 4, -8, RX * 2.6 + 8, 16, (c) => { paintShadow(c, RX * 0.18, 1.5, RX * 1.08, RX * 0.38, 0.34); paintShadow(c, 0.5, 0.5, RX * 0.7, 2.6, 0.25); });
    return { shadow, body, py: 0, amp: 0.02 };
  }
  function buildHedge(b, rnd) {
    // a trimmed hedge: a leafy front wall topped with two rows of rounded clumps
    const hue = 112 + (rnd() - 0.5) * 12, T = tones(hue, 40, 36), TT = tones(hue - 6, 44, 44);
    const W = 21 + rnd() * 3, lip = -13;
    const ks = [];
    for (const row of [0, 1]) {
      const y = row ? lip - 4.5 : lip - 10, r = row ? 6.4 : 5.8, n = Math.round((W * 2) / (r * 1.25));
      for (let i = 0; i <= n; i++) {
        const x = -W + r * 0.8 + (i / n) * (W * 2 - r * 1.6) + (rnd() - 0.5) * 1.5;
        ks.push(mkClump(rnd, x, y + (rnd() - 0.5) * 1.4, r * (0.92 + rnd() * 0.16), r * 0.78, row ? tones(hue - 4 + (rnd() - 0.5) * 6, 44, 43 + (rnd() - 0.5) * 4) : TT, 7));
      }
    }
    const wall = (c, g) => { c.beginPath(); c.moveTo(-W - g, lip - 2); c.lineTo(W + g, lip - 2); c.quadraticCurveTo(W + 1.2 + g, -6, W - 0.5 + g, 0.8 + g * 0.5); c.quadraticCurveTo(0, 2.4 + g, -W + 0.5 - g, 0.8 + g * 0.5); c.quadraticCurveTo(-W - 1.2 - g, -6, -W - g, lip - 2); c.closePath(); };
    const body = bake(-W - 6, lip - 21, W * 2 + 12, -lip + 26, (c) => {
      c.fillStyle = T.o; wall(c, 1.2); c.fill();
      const g = c.createLinearGradient(-W, 0, W, 0); g.addColorStop(0, T.m); g.addColorStop(0.5, T.d); g.addColorStop(1, T.d);
      c.fillStyle = g; wall(c, 0); c.fill();
      c.save(); wall(c, 0); c.clip();
      for (let i = 0; i < 120; i++) {
        const x = (rnd() * 2 - 1) * W, y = lerp(lip - 1, 1, rnd()), litv = -(x / W) * 0.6 - (y - lip) * 0.03;
        c.fillStyle = litv > 0.25 ? T.l : litv > -0.2 ? T.m : T.o; c.globalAlpha = litv > -0.2 ? 0.75 : 0.4;
        leafPath(c, x, y, 1.4 + rnd() * 0.6, 0.75, -0.8 + (rnd() - 0.5) * 1.3); c.fill();
      }
      c.globalAlpha = 1;
      const ag = c.createLinearGradient(0, -5, 0, 2); ag.addColorStop(0, 'rgba(16,30,40,0)'); ag.addColorStop(1, 'rgba(16,30,40,0.35)');
      c.fillStyle = ag; c.fillRect(-W - 3, -5, W * 2 + 6, 8);
      c.restore();
      paintClumps(c, ks, rnd, { outline: T.o, dens: 0.2, grow: 1.2, crease: 0.22 });
      if (b % 3 === 2) for (let i = 0; i < 11; i++) { const k = ks[(rnd() * ks.length) | 0]; bloomDab(c, k.x + (rnd() - 0.6) * k.rx, k.y + (rnd() - 0.7) * k.ry, 0.95, '#fffaf0', '#f4c430'); }
      volume(c, -W - 6, lip - 21, W + 6, 5, 0.1, 0.18);
      tufts(c, rnd, -W, W, 1.8, 12, 2, 4.5);
    });
    const shadow = bake(-W - 4, -8, W * 2 + 14, 16, (c) => paintShadow(c, 3, 1.8, W + 4, 5, 0.34));
    return { shadow, body, py: 0, amp: 0 };
  }
  const BUSH_ALIAS = { berries: 'berry', blossom: 'flower', flowering: 'flower', box: 'hedge', square: 'hedge' };
  function bush(ctx, x, y, o) {
    o = o || EMPTY;
    let kind = o.kind; if (kind !== 'round' && kind !== 'berry' && kind !== 'flower' && kind !== 'hedge') kind = BUSH_ALIAS[kind] || 'round';
    const seed = seedOf(o), B = cached('bush', kind, modn(seed, BUSH_VARIANTS), buildBush, kind, modn(seed, BUSH_VARIANTS));
    const s = scOf(o) * (0.93 + 0.14 * h01(seed + 5)), t = tOf(o);
    ctx.save();
    if (o.shadow !== false) put(ctx, B.shadow, x, y, s);
    if (B.amp) putShear(ctx, B.body, x, y, s, 0, wind(t, h01(seed) * TAU + x * 0.02) * B.amp); else put(ctx, B.body, x, y, s);
    ctx.restore();
  }

  // ================================================================ flowers
  function headDaisy(c, x, y, T) {
    const n = 9, r = 2.4;
    c.fillStyle = T.o;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2; ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72, 1.95, 1.05, a); c.fill(); }
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.2;
      c.fillStyle = Math.cos(a) * 0.6 + Math.sin(a) * 0.8 > 0.35 ? T.d : T.m;
      ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.72, 1.55, 0.66, a); c.fill();
    }
    c.fillStyle = '#b8741c'; circ(c, x, y, 1.45); c.fill();
    c.fillStyle = '#f2b928'; circ(c, x - 0.15, y - 0.15, 1.1); c.fill();
    c.fillStyle = '#fff0a0'; circ(c, x - 0.45, y - 0.45, 0.4); c.fill();
  }
  function headTulip(c, x, y, T) {
    const p = () => { c.beginPath(); c.moveTo(x - 2.5, y - 2.2); c.quadraticCurveTo(x - 3.1, y + 2.4, x, y + 2.7); c.quadraticCurveTo(x + 3.1, y + 2.4, x + 2.5, y - 2.2); c.lineTo(x + 1.2, y - 0.7); c.lineTo(x, y - 2.8); c.lineTo(x - 1.2, y - 0.7); c.closePath(); };
    p(); c.lineWidth = 1.1; c.strokeStyle = T.o; c.stroke(); c.fillStyle = T.m; c.fill();
    c.save(); p(); c.clip();
    c.fillStyle = T.d; ell(c, x + 2.2, y + 1.2, 1.8, 3); c.fill();
    c.fillStyle = T.l; ell(c, x - 1.3, y, 0.9, 2.1, 0.15); c.fill();
    c.strokeStyle = T.d; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x - 1.2, y - 0.7); c.quadraticCurveTo(x - 0.4, y + 1.5, x, y + 2.6); c.moveTo(x + 1.2, y - 0.7); c.quadraticCurveTo(x + 0.4, y + 1.5, x, y + 2.6); c.stroke();
    c.restore();
    c.fillStyle = T.h; ell(c, x - 1.5, y - 0.4, 0.4, 1, 0.2); c.fill();
  }
  function headPoppy(c, x, y, T) {
    const P = [[-1.4, 0.1], [1.4, 0.2], [0, -1.0], [0, 1.1]];
    c.fillStyle = T.o; for (const [dx, dy] of P) { circ(c, x + dx, y + dy * 0.8, 2.25); c.fill(); }
    for (const [dx, dy] of P) { c.fillStyle = dx * 0.6 + dy * 0.8 > 0.4 ? T.d : T.m; circ(c, x + dx, y + dy * 0.8, 1.8); c.fill(); }
    c.fillStyle = T.l; ell(c, x - 1.6, y - 0.6, 0.9, 0.6, -0.5); c.fill();
    c.fillStyle = '#2b1a2c'; circ(c, x + 0.1, y + 0.1, 1); c.fill();
    c.fillStyle = '#9db35a'; circ(c, x, y, 0.45); c.fill();
  }
  function headBell(c, x, y, T) {
    for (let i = 0; i < 3; i++) {
      const bx = x + 1.2 + i * 1.6, by = y + 1 + i * 2.2;
      const p = () => { c.beginPath(); c.moveTo(bx - 1.0, by - 1.2); c.quadraticCurveTo(bx - 1.3, by + 1.2, bx - 1.9, by + 2.2); c.quadraticCurveTo(bx, by + 2.9, bx + 1.9, by + 2.2); c.quadraticCurveTo(bx + 1.3, by + 1.2, bx + 1.0, by - 1.2); c.closePath(); };
      p(); c.lineWidth = 1; c.strokeStyle = T.o; c.stroke(); c.fillStyle = T.m; c.fill();
      c.fillStyle = T.l; ell(c, bx - 0.6, by + 0.3, 0.45, 1.1); c.fill();
      c.fillStyle = T.d; ell(c, bx + 0.2, by + 2.3, 1.4, 0.4); c.fill();
    }
  }
  function headSun(c, x, y, T) {
    const n = 14, r = 3.5;
    c.fillStyle = T.o; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 2.35, 1.15, a); c.fill(); }
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; c.fillStyle = Math.cos(a) * 0.6 + Math.sin(a) * 0.8 > 0.3 ? T.d : i % 2 ? T.m : T.l; ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 1.95, 0.8, a); c.fill(); }
    c.fillStyle = '#3b2212'; ell(c, x, y, 2.9, 2.5); c.fill();
    c.fillStyle = '#6a3f1e'; ell(c, x - 0.3, y - 0.3, 2.2, 1.9); c.fill();
    c.fillStyle = '#8f5a2c'; for (let i = 0; i < 7; i++) { const a = i * 2.4; circ(c, x - 0.4 + Math.cos(a) * 1.2, y - 0.4 + Math.sin(a) * 1, 0.35); c.fill(); }
  }
  function headLav(c, x, y, T) {
    for (let j = 0; j < 7; j++) {
      const yy = y + j * 1.3, sz = 0.65 + j * 0.07, xx = x + (j % 2 ? 0.45 : -0.45);
      c.fillStyle = T.o; ell(c, xx, yy, sz + 0.55, sz * 1.2 + 0.55); c.fill();
    }
    for (let j = 0; j < 7; j++) {
      const yy = y + j * 1.3, sz = 0.65 + j * 0.07, xx = x + (j % 2 ? 0.45 : -0.45);
      c.fillStyle = j % 2 ? T.m : T.l; ell(c, xx, yy, sz, sz * 1.2); c.fill();
    }
  }
  function headRose(c, x, y, T) {
    c.fillStyle = '#3e6b2c'; leafPath(c, x - 2.4, y + 1.6, 1.5, 0.7, 2.7); c.fill(); leafPath(c, x + 2.4, y + 1.6, 1.5, 0.7, 0.45); c.fill();
    c.fillStyle = T.o; circ(c, x, y, 3.1); c.fill();
    c.fillStyle = T.m; circ(c, x, y, 2.45); c.fill();
    c.save(); circ(c, x, y, 2.45); c.clip(); c.fillStyle = T.d; circ(c, x + 1.3, y + 1.4, 2.2); c.fill(); c.restore();
    c.strokeStyle = T.o; c.lineWidth = 0.55;
    c.beginPath(); c.arc(x + 0.2, y + 0.1, 1.55, 0.2, 4.0); c.stroke();
    c.beginPath(); c.arc(x - 0.1, y - 0.1, 0.8, 2.4, 6.2); c.stroke();
    c.strokeStyle = T.h; c.lineWidth = 0.6; c.beginPath(); c.arc(x, y, 2.05, 3.5, 4.6); c.stroke();
  }
  function headCosmos(c, x, y, T) {
    const n = 8, r = 2.3;
    c.fillStyle = T.o; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3; ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, 1.95, 1.35, a); c.fill(); }
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3; c.fillStyle = Math.cos(a) * 0.6 + Math.sin(a) * 0.8 > 0.3 ? T.d : T.m; ell(c, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, 1.5, 0.95, a); c.fill(); }
    c.fillStyle = T.h; ell(c, x - 1.8, y - 1.2, 0.7, 0.4, -0.6); c.fill();
    c.fillStyle = '#c98a1c'; circ(c, x, y, 1.0); c.fill(); c.fillStyle = '#f6cf3a'; circ(c, x - 0.2, y - 0.2, 0.6); c.fill();
  }
  function headForget(c, x, y, T) {
    const P = [[0, 0], [2.1, 0.8], [-2, 0.9], [0.9, -1.4], [-1, -1.3], [0.2, 1.8]];
    for (const [dx, dy] of P) {
      const fx = x + dx, fy = y + dy;
      c.fillStyle = T.o; circ(c, fx, fy, 1.45); c.fill();
      c.fillStyle = dx + dy > 1 ? T.m : T.l;
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; circ(c, fx + Math.cos(a) * 0.62, fy + Math.sin(a) * 0.55, 0.55); c.fill(); }
      c.fillStyle = '#ffe36a'; circ(c, fx, fy, 0.3); c.fill();
    }
  }
  const FLOWERS = {
    daisy: { h: [6, 10], cols: [[48, 30, 97], [52, 85, 86]], head: headDaisy },
    tulip: { h: [8, 12], cols: [[356, 78, 56], [46, 92, 60], [332, 72, 70], [276, 46, 56], [18, 92, 60]], head: headTulip, broad: true },
    poppy: { h: [8, 13], cols: [[4, 84, 52], [22, 94, 57]], head: headPoppy },
    bluebell: { h: [8, 11], cols: [[232, 62, 62], [262, 50, 66]], head: headBell, arch: true },
    sunflower: { h: [19, 26], cols: [[46, 94, 56]], head: headSun, big: true },
    lavender: { h: [10, 14], cols: [[266, 46, 62], [282, 40, 68]], head: headLav, thin: true },
    rose: { h: [7, 11], cols: [[350, 74, 50], [340, 70, 72], [42, 72, 84]], head: headRose },
    cosmos: { h: [10, 15], cols: [[330, 72, 74], [318, 64, 50], [40, 30, 96]], head: headCosmos },
    forgetmenot: { h: [4, 7], cols: [[205, 78, 66], [220, 70, 70]], head: headForget },
  };
  const MIX = ['daisy', 'tulip', 'poppy', 'cosmos', 'forgetmenot', 'rose'];
  const FLOWER_ALIAS = { forget: 'forgetmenot', bell: 'bluebell', sun: 'sunflower', random: 'mixed', wild: 'mixed' };
  const STEM = { o: '#2c5424', m: '#5a9a3e', l: '#7fbc55' };
  const LEAF_T = tones(108, 46, 40);
  function buildFlowers(kind, b, n) {
    const rnd = mkRng(41000 + b * 1301 + n * 17 + kind.charCodeAt(0) * 7 + kind.length);
    const rx = 4 + n * 1.7, ry = 2.2 + n * 0.55;
    const fl = [];
    let maxH = 0;
    for (let i = 0; i < n; i++) {
      const sp = kind === 'mixed' ? MIX[(rnd() * MIX.length) | 0] : kind;
      const F = FLOWERS[sp];
      const a = (i / n) * TAU + rnd() * 0.8, d = n === 1 ? 0 : 0.35 + rnd() * 0.65;
      const bx = Math.cos(a) * rx * d, by = Math.sin(a) * ry * d;
      const col = kind === 'mixed' ? F.cols[(rnd() * F.cols.length) | 0] : F.cols[(b + (rnd() < 0.2 ? 1 : 0)) % F.cols.length];
      const hgt = F.h[0] + rnd() * (F.h[1] - F.h[0]);
      maxH = Math.max(maxH, hgt - by);
      fl.push({ sp, F, bx, by, hx: bx + (bx / (rx || 1)) * 2.5 + (rnd() - 0.5) * 2, hy: by - hgt, T: tones(col[0], col[1], col[2], col[0] < 70 || col[0] > 290) });
    }
    fl.sort((p, q) => p.by - q.by);
    const box = { x0: -rx - 9, y0: -maxH - 9, x1: rx + 11, y1: ry + 5 };
    const base = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => {
      paintShadow(c, 2, ry * 0.4 + 1, rx + 4, ry + 1.5, 0.2);
      for (const f of fl) {
        const nl = f.F.big ? 2 : 2 + ((rnd() * 2) | 0);
        for (let j = 0; j < nl; j++) {
          const side = j % 2 ? 1 : -1;
          const ang = -Math.PI / 2 + side * (0.6 + rnd() * 0.6);
          if (f.F.thin) { c.strokeStyle = '#6f9a6a'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(f.bx, f.by); c.quadraticCurveTo(f.bx + side * 1.5, f.by - 3, f.bx + side * 3, f.by - 5); c.stroke(); continue; }
          leafO(c, f.bx, f.by + 0.5, (f.F.broad ? 6 : 4.5) + rnd() * 2, f.F.broad ? 1.6 : 1.1, ang, LEAF_T, side < 0);
        }
      }
      tufts(c, rnd, -rx - 2, rx + 2, ry * 0.6, 6 + n, 1.8, 4.2);
    });
    const layer = (which) => bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => {
      fl.forEach((f, i) => {
        if (i % 2 !== which) return;
        const stems = f.F.thin ? 3 : 1;
        for (let k = 0; k < stems; k++) {
          const ox = (k - (stems - 1) / 2) * 1.6, hx = f.hx + ox * 1.6, hy = f.hy + (k === 1 ? -1 : 0.5 * k);
          let qx = lerp(f.bx, hx, 0.3), qy = lerp(f.by, hy, 0.6);
          if (f.F.arch) { qx = f.bx - 1; qy = hy - 2; }
          c.strokeStyle = STEM.o; c.lineWidth = f.F.big ? 2.1 : 1.5; c.beginPath(); c.moveTo(f.bx + ox * 0.3, f.by); c.quadraticCurveTo(qx, qy, hx, hy); c.stroke();
          c.strokeStyle = STEM.m; c.lineWidth = f.F.big ? 1.2 : 0.75; c.beginPath(); c.moveTo(f.bx + ox * 0.3, f.by); c.quadraticCurveTo(qx, qy, hx, hy); c.stroke();
          if (f.F.big) {
            leafO(c, lerp(f.bx, hx, 0.45), lerp(f.by, hy, 0.45), 6, 2.4, -0.4, LEAF_T, false);
            leafO(c, lerp(f.bx, hx, 0.62), lerp(f.by, hy, 0.62), 5, 2, Math.PI + 0.5, LEAF_T, true);
          } else if (!f.F.thin && !f.F.arch && rnd() < 0.7) {
            const side = rnd() < 0.5 ? -1 : 1;
            leafO(c, lerp(f.bx, hx, 0.45), lerp(f.by, hy, 0.45), 3.2, 1, -Math.PI / 2 + side * 0.9, LEAF_T, side < 0);
          }
          c.save(); c.translate(hx, hy); c.scale(1.15, 1.15); f.F.head(c, 0, 0, f.T); c.restore();
        }
      });
    });
    return { base, A: layer(0), B: layer(1), amp: 0.05 };
  }
  function flowers(ctx, x, y, o) {
    o = o || EMPTY;
    let kind = o.kind; if (!FLOWERS[kind] && kind !== 'mixed') kind = FLOWER_ALIAS[kind] || 'mixed';
    const n = clamp(Math.round(o.n > 0 ? o.n : 5), 1, 12), seed = seedOf(o), b = modn(seed, 4);
    const P = cached('flowers', kind, b * 16 + n, buildFlowers, kind, b, n);
    const s = scOf(o), t = tOf(o), ph = h01(seed + 3) * TAU + x * 0.03;
    ctx.save();
    put(ctx, P.base, x, y, s);
    putShear(ctx, P.A, x, y, s, 0, wind(t * 1.3, ph) * P.amp);
    putShear(ctx, P.B, x, y, s, 0, wind(t * 1.3 - 0.4, ph + 1.3) * P.amp);
    ctx.restore();
  }

  // ================================================================ tall grass
  function buildGrass(b) {
    const rnd = mkRng(51000 + b * 911);
    const n = 10 + ((rnd() * 5) | 0), W = 8 + rnd() * 4;
    const hueShift = (rnd() - 0.5) * 10;
    const blades = [];
    for (let i = 0; i < n; i++) {
      const x = (rnd() * 2 - 1) * W, front = rnd() < 0.5;
      blades.push({ x, y: (rnd() - 0.5) * 2.2, h: 11 + rnd() * 11 - Math.abs(x) * 0.35, lean: x * 0.35 + (rnd() - 0.5) * 5, w: 1.7 + rnd() * 0.9, front, tone: rnd() });
    }
    blades.sort((p, q) => (p.front === q.front ? p.y - q.y : p.front ? 1 : -1));
    const box = { x0: -W - 8, y0: -29, x1: W + 9, y1: 4 };
    const seeds = b % 3 === 0;
    const paint = (c, list, front) => {
      for (const bl of list) {
        const x = bl.x, y = bl.y, h = bl.h, l = bl.lean, w = bl.w;
        const path = () => { c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x - w * 0.25 + l * 0.35, y - h * 0.55, x + l, y - h); c.quadraticCurveTo(x + w * 0.3 + l * 0.35, y - h * 0.5, x + w / 2, y); c.closePath(); };
        const T = front ? tones(96 + hueShift + bl.tone * 10, 52, 46 + bl.tone * 8) : tones(108 + hueShift + bl.tone * 8, 44, 34 + bl.tone * 6);
        path(); c.strokeStyle = front ? T.o : T.d; c.lineWidth = front ? 0.75 : 0.9; c.stroke();
        const g = c.createLinearGradient(0, y, 0, y - h);
        g.addColorStop(0, T.d); g.addColorStop(0.5, T.m); g.addColorStop(1, T.l);
        c.fillStyle = g; c.fill();
        if (front) { c.strokeStyle = T.h; c.lineWidth = 0.45; c.globalAlpha = 0.8; c.beginPath(); c.moveTo(x - w * 0.25, y - 1); c.quadraticCurveTo(x - w * 0.2 + l * 0.35, y - h * 0.55, x + l, y - h + 0.5); c.stroke(); c.globalAlpha = 1; }
      }
      if (seeds && front) {
        for (let i = 0; i < 3; i++) {
          const bx = (rnd() * 2 - 1) * W * 0.6, hh = 18 + rnd() * 6, lx = bx * 0.4 + (rnd() - 0.5) * 6;
          c.strokeStyle = '#8f8a4a'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(bx, 0); c.quadraticCurveTo(bx + lx * 0.3, -hh * 0.6, bx + lx, -hh); c.stroke();
          for (let j = 0; j < 5; j++) { c.fillStyle = j % 2 ? '#e8d89a' : '#cdb76a'; leafPath(c, bx + lx + (j % 2 ? 0.9 : -0.9), -hh + j * 1.4, 1.1, 0.55, j % 2 ? -1.2 : -1.9); c.fill(); }
        }
      }
    };
    const back = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => { paintShadow(c, 1.5, 1, W + 3, 3, 0.2); paint(c, blades.filter((q) => !q.front), false); });
    const front = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => paint(c, blades.filter((q) => q.front), true));
    return { back, front };
  }
  function tallGrass(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 6), G = cached('grass', 'g', b, buildGrass, b);
    const s = scOf(o), t = tOf(o), ph = h01(seed + 9) * TAU + x * 0.04 + y * 0.01;
    ctx.save();
    putShear(ctx, G.back, x, y, s, 0, wind(t * 1.4, ph) * 0.07);
    putShear(ctx, G.front, x, y, s, 0, wind(t * 1.4 - 0.35, ph) * 0.09);
    ctx.restore();
  }

  // ================================================================ mushrooms
  const MUSH = {
    red: { cap: [4, 76, 52], spots: true, stem: [42, 40, 90] },
    brown: { cap: [26, 46, 42], stem: [38, 34, 86] },
    tan: { cap: [36, 52, 66], stem: [40, 30, 90], cluster: true },
    violet: { cap: [276, 40, 56], spots: true, stem: [260, 16, 88] },
    gold: { cap: [44, 80, 58], stem: [42, 40, 88], cluster: true },
  };
  const MUSH_KINDS = ['red', 'brown', 'tan', 'red', 'violet', 'gold'];
  function paintMushroom(c, rnd, x, y, size, M) {
    const T = tonesA(M.cap, true), S = tonesA(M.stem, true);
    const sh = size * 1.05, sw = size * 0.55, lean = (rnd() - 0.5) * size * 0.4;
    const cy = y - sh, rx = size, ry = size * 0.72;
    const stem = () => { c.beginPath(); c.moveTo(x - sw / 2, y); c.quadraticCurveTo(x - sw * 0.6, y - sh * 0.5, x - sw * 0.38 + lean, cy); c.lineTo(x + sw * 0.38 + lean, cy); c.quadraticCurveTo(x + sw * 0.6, y - sh * 0.5, x + sw / 2, y); c.closePath(); };
    stem(); c.lineWidth = 1.1; c.strokeStyle = S.o; c.stroke();
    const g = c.createLinearGradient(x - sw / 2, 0, x + sw / 2, 0); g.addColorStop(0, S.h); g.addColorStop(0.45, S.m); g.addColorStop(1, S.d);
    c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(60,30,30,0.35)'; ell(c, x + lean, cy + 1, sw * 0.7, 1.3); c.fill();
    const capP = (gr) => { c.beginPath(); c.moveTo(x + lean - rx - gr, cy + 1); c.bezierCurveTo(x + lean - rx - gr, cy - ry * 1.35 - gr, x + lean + rx + gr, cy - ry * 1.35 - gr, x + lean + rx + gr, cy + 1); c.quadraticCurveTo(x + lean, cy + ry * 0.42 + gr, x + lean - rx - gr, cy + 1); c.closePath(); };
    c.fillStyle = T.o; capP(0.9); c.fill();
    c.fillStyle = T.d; capP(0); c.fill();
    c.save(); capP(0); c.clip();
    c.fillStyle = T.m; ell(c, x + lean - rx * 0.18, cy - ry * 0.25, rx * 0.95, ry * 0.85); c.fill();
    c.fillStyle = T.l; ell(c, x + lean - rx * 0.4, cy - ry * 0.5, rx * 0.45, ry * 0.32, -0.3); c.fill();
    if (M.spots) {
      c.fillStyle = '#fff8ec';
      for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.1 + rnd() * 0.8), d = 0.3 + rnd() * 0.6; ell(c, x + lean + Math.cos(a) * rx * d, cy + 0.2 + Math.sin(a) * ry * d * 0.95, size * 0.16 * (1.2 - d * 0.4), size * 0.11, 0); c.fill(); }
    }
    c.fillStyle = 'rgba(40,10,30,0.28)'; ell(c, x + lean + rx * 0.1, cy + 0.6, rx * 1.05, 1.4); c.fill();
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.65)'; ell(c, x + lean - rx * 0.45, cy - ry * 0.62, rx * 0.18, ry * 0.1, -0.5); c.fill();
  }
  function buildMushroom(kind, b) {
    const rnd = mkRng(61000 + b * 337 + kind.charCodeAt(0) * 3);
    const M = MUSH[kind];
    return {
      sp: bake(-18, -26, 36, 30, (c) => {
        paintShadow(c, 1.5, 0.8, 9, 2.8, 0.32);
        const n = M.cluster ? 3 : 1 + (b % 3 === 2 ? 1 : 0) + (b % 4 === 3 ? 1 : 0);
        const list = [];
        for (let i = 0; i < n; i++) list.push({ x: i === 0 ? 0 : (i % 2 ? 6.5 : -6.5) + (rnd() - 0.5) * 2, y: i === 0 ? 0 : 1 + rnd(), size: i === 0 ? 6.4 + rnd() * 1.4 : 3.6 + rnd() * 1.4 });
        list.sort((p, q) => p.y - q.y);
        tufts(c, rnd, -7, 7, 1, 5, 1.5, 3.5);
        for (const m of list) paintMushroom(c, rnd, m.x, m.y, m.size, M);
        tufts(c, rnd, -6, 6, 2, 4, 1.5, 3);
      }),
    };
  }
  function mushroom(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 6);
    const kind = MUSH[o.kind] ? o.kind : MUSH_KINDS[b];
    const m = cached('mush', kind, b, buildMushroom, kind, b);
    put(ctx, m.sp, x, y, scOf(o));
  }

  // ================================================================ reeds
  function buildReed(b) {
    const rnd = mkRng(71000 + b * 557);
    const LT = tones(96, 40, 40), DT = tones(108, 36, 30);
    const stalks = [], leaves = [];
    const ns = 3 + (b % 3);
    for (let i = 0; i < ns; i++) stalks.push({ x: (i - (ns - 1) / 2) * 3.2 + (rnd() - 0.5) * 2, h: 26 + rnd() * 14, l: (rnd() - 0.5) * 6, head: rnd() < 0.75 || i === 0 });
    for (let i = 0; i < 6; i++) leaves.push({ x: (rnd() - 0.5) * 10, h: 14 + rnd() * 14, l: (rnd() < 0.5 ? -1 : 1) * (5 + rnd() * 9), fold: rnd() < 0.4, front: i % 2 === 0 });
    const box = { x0: -26, y0: -46, x1: 26, y1: 4 };
    const blade = (c, lf, T) => {
      const tipx = lf.x + lf.l, tipy = lf.fold ? -lf.h * 0.7 : -lf.h;
      const p = () => { c.beginPath(); c.moveTo(lf.x - 1.1, 0); c.quadraticCurveTo(lf.x + lf.l * 0.15, -lf.h * 0.8, tipx, tipy); c.quadraticCurveTo(lf.x + lf.l * 0.15 + 1.2, -lf.h * 0.75, lf.x + 1.1, 0); c.closePath(); };
      p(); c.strokeStyle = T.o; c.lineWidth = 0.9; c.stroke(); c.fillStyle = T.m; c.fill();
      c.strokeStyle = T.l; c.lineWidth = 0.4; c.beginPath(); c.moveTo(lf.x - 0.5, -1); c.quadraticCurveTo(lf.x + lf.l * 0.15 - 0.2, -lf.h * 0.78, tipx, tipy); c.stroke();
    };
    const back = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => {
      paintShadow(c, 2, 1, 9, 2.6, 0.22);
      for (const lf of leaves) if (!lf.front) blade(c, lf, DT);
      for (const s of stalks) {
        c.strokeStyle = DT.o; c.lineWidth = 1.7; c.beginPath(); c.moveTo(s.x, 0); c.quadraticCurveTo(s.x + s.l * 0.3, -s.h * 0.5, s.x + s.l, -s.h); c.stroke();
        c.strokeStyle = '#7c9a4c'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(s.x, 0); c.quadraticCurveTo(s.x + s.l * 0.3, -s.h * 0.5, s.x + s.l, -s.h); c.stroke();
        if (s.head) {
          const hx = s.x + s.l * 0.92, hy = -s.h * 0.86;
          c.strokeStyle = '#6a5a30'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(hx, hy - 4); c.lineTo(s.x + s.l * 1.02, -s.h - 3); c.stroke();
          c.fillStyle = '#3c2414'; ell(c, hx, hy, 2.1, 5.2, s.l * 0.02); c.fill();
          c.fillStyle = '#7a4a2a'; ell(c, hx - 0.1, hy, 1.6, 4.7, s.l * 0.02); c.fill();
          c.fillStyle = '#a8703f'; ell(c, hx - 0.7, hy - 1, 0.5, 2.8, s.l * 0.02); c.fill();
        }
      }
    });
    const front = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => { for (const lf of leaves) if (lf.front) blade(c, lf, LT); tufts(c, rnd, -8, 8, 1.5, 7, 2, 5); });
    return { back, front };
  }
  function reed(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 6), R = cached('reed', 'r', b, buildReed, b);
    const s = scOf(o), t = tOf(o), ph = h01(seed + 21) * TAU + x * 0.03;
    ctx.save();
    putShear(ctx, R.back, x, y, s, 0, wind(t * 1.2, ph) * 0.05);
    putShear(ctx, R.front, x, y, s, 0, wind(t * 1.2 - 0.3, ph) * 0.07);
    ctx.restore();
  }

  // ================================================================ lily pads
  const LILY_COL = [[338, 70, 86], [48, 40, 96], [300, 46, 80], [20, 80, 82]];
  function buildLily(b, withFlower) {
    const rnd = mkRng(81000 + b * 433 + (withFlower ? 7 : 0));
    const r = 8 + rnd() * 3, ry = r * 0.62, a0 = rnd() * TAU;
    const T = tones(108 + (rnd() - 0.5) * 16, 46, 40);
    const pad = (c, g, dx, dy) => { c.beginPath(); c.moveTo(dx, dy); c.ellipse(dx, dy, r + g, ry + g, 0, a0 + 0.28, a0 - 0.28 + TAU); c.closePath(); };
    return {
      sp: bake(-r - 6, -ry - 16, r * 2 + 13, ry * 2 + 20, (c) => {
        c.fillStyle = 'rgba(16,56,86,0.28)'; pad(c, 1, 1.3, 1.6); c.fill();
        c.fillStyle = T.o; pad(c, 1.1, 0, 0); c.fill();
        c.fillStyle = T.d; pad(c, 0, 0, 0); c.fill();
        c.save(); pad(c, 0, 0, 0); c.clip();
        c.fillStyle = T.m; ell(c, -r * 0.15, -ry * 0.2, r * 0.9, ry * 0.85); c.fill();
        c.fillStyle = T.l; ell(c, -r * 0.35, -ry * 0.42, r * 0.5, ry * 0.42); c.fill();
        c.strokeStyle = T.d; c.globalAlpha = 0.55; c.lineWidth = 0.55;
        for (let i = 1; i < 9; i++) { const a = a0 + 0.3 + (i / 9) * (TAU - 0.6); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * ry * 0.92); c.stroke(); }
        c.globalAlpha = 1;
        c.restore();
        c.strokeStyle = T.h; c.lineWidth = 0.8; c.beginPath(); c.ellipse(0, 0, r - 0.8, ry - 0.8, 0, Math.PI * 1.05, Math.PI * 1.55); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.8)'; ell(c, r * 0.3, ry * 0.15, 0.9, 0.6); c.fill();
        if (withFlower) {
          const col = LILY_COL[b % LILY_COL.length], P = tones(col[0], col[1], col[2], true);
          const fx = -r * 0.12, fy = -ry * 0.35;
          paintShadow(c, fx + 1, fy + 2, 5, 2.2, 0.3);
          for (const ring of [0, 1]) {
            const n = ring ? 6 : 8, rr = ring ? 2.4 : 3.6, len = ring ? 2.4 : 3;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * TAU + ring * 0.4 - Math.PI / 2;
              const px = fx + Math.cos(a) * rr * 0.6, py = fy + Math.sin(a) * rr * 0.36 - (ring ? 1.4 : 0.4);
              const ang = Math.atan2(Math.sin(a) * 0.55 - 0.7, Math.cos(a));
              leafPath(c, px, py, len, 1.3, ang); c.lineWidth = 0.8; c.strokeStyle = P.o; c.stroke();
              c.fillStyle = ring ? P.l : Math.sin(a) > 0.2 ? P.d : P.m; c.fill();
            }
          }
          c.fillStyle = '#e0a020'; circ(c, fx, fy - 1.8, 1.2); c.fill(); c.fillStyle = '#ffe070'; circ(c, fx - 0.3, fy - 2.1, 0.6); c.fill();
        }
      }),
    };
  }
  function lilypad(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 8);
    const fl = o.flower != null ? !!o.flower : b % 3 === 0;
    const L = cached('lily', fl ? 'f' : 'p', b, buildLily, b, fl);
    const t = tOf(o), ph = h01(seed + 31) * TAU;
    ctx.save();
    putRot(ctx, L.sp, x, y + Math.sin(t * 1.3 + ph) * 0.5, scOf(o), 0, 0, Math.sin(t * 0.8 + ph) * 0.05);
    ctx.restore();
  }

  // ================================================================ stumps, logs
  const WOOD_T = tones(26, 34, 38, true), CUT = { face: '#e2c28c', ring: '#b88a55', core: '#c99d66' };
  const MOSS = tones(92, 46, 44);
  function mossOn(c, rnd, x, y, w, h, n) {
    for (let i = 0; i < n; i++) {
      const mx = x + (rnd() - 0.5) * w, my = y + (rnd() - 0.5) * h, r = 1.5 + rnd() * 2;
      c.fillStyle = MOSS.o; circ(c, mx, my, r + 0.6); c.fill();
    }
    for (let i = 0; i < n; i++) {
      const mx = x + (rnd() - 0.5) * w, my = y + (rnd() - 0.5) * h, r = 1.4 + rnd() * 1.8;
      c.fillStyle = MOSS.m; circ(c, mx, my, r); c.fill();
      c.fillStyle = MOSS.l; circ(c, mx - r * 0.3, my - r * 0.35, r * 0.5); c.fill();
    }
  }
  function buildStump(b) {
    const rnd = mkRng(91000 + b * 271);
    const R = 9 + rnd() * 3, top = -8 - rnd() * 3, ry = R * 0.45;
    const body = () => {
      c0.beginPath();
      c0.moveTo(-R, top);
      c0.quadraticCurveTo(-R - 0.6, top * 0.4, -R - 1.5, -1.5);
      c0.quadraticCurveTo(-R - 3.5, 0.5, -R - 5, 1.8);
      c0.quadraticCurveTo(-R * 0.5, 1.2, -R * 0.2, 2.6);
      c0.quadraticCurveTo(R * 0.2, 1.4, R * 0.55, 2.4);
      c0.quadraticCurveTo(R + 1, 1.2, R + 5, 1.6);
      c0.quadraticCurveTo(R + 2.5, 0, R + 1.4, -1.5);
      c0.quadraticCurveTo(R + 0.6, top * 0.4, R, top);
      c0.ellipse(0, top, R, ry, 0, 0, Math.PI);
      c0.closePath();
    };
    let c0 = null;
    return {
      sp: bake(-R - 9, top - ry - 6, R * 2 + 22, -top + ry + 12, (c) => {
        c0 = c;
        paintShadow(c, R * 0.3, 1.5, R * 1.35, 4.2, 0.3);
        body(); c.strokeStyle = WOOD_T.o; c.lineWidth = 1.2; c.stroke();
        const g = c.createLinearGradient(-R, 0, R, 0); g.addColorStop(0, WOOD_T.l); g.addColorStop(0.35, WOOD_T.m); g.addColorStop(0.8, WOOD_T.d);
        c.fillStyle = g; c.fill();
        c.save(); body(); c.clip(); bark(c, rnd, -R, R, 1, top + 2, 12, WOOD_T);
        const rg = c.createLinearGradient(0, -4, 0, 2); rg.addColorStop(0, 'rgba(26,20,42,0)'); rg.addColorStop(1, 'rgba(26,20,42,0.28)'); c.fillStyle = rg; c.fillRect(-R - 6, -4, R * 2 + 12, 8);
        c.restore();
        c.fillStyle = WOOD_T.o; ell(c, 0, top, R + 0.6, ry + 0.6); c.fill();
        c.fillStyle = WOOD_T.d; ell(c, 0, top, R, ry); c.fill();
        c.fillStyle = CUT.face; ell(c, 0, top + 0.2, R - 1.3, ry - 0.9); c.fill();
        c.save(); ell(c, 0, top + 0.2, R - 1.3, ry - 0.9); c.clip();
        c.fillStyle = 'rgba(255,250,225,0.35)'; ell(c, -R * 0.35, top - ry * 0.35, R * 0.6, ry * 0.5); c.fill();
        c.strokeStyle = CUT.ring; c.lineWidth = 0.55;
        for (let k = 0.82; k > 0.1; k -= 0.17 + rnd() * 0.04) { c.beginPath(); c.ellipse(0.4, top + 0.3, (R - 1.3) * k, (ry - 0.9) * k, 0, 0, TAU); c.stroke(); }
        c.strokeStyle = '#7a5434'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(0.5, top + 0.3); c.lineTo(R * 0.7, top + ry * 0.2); c.stroke();
        c.restore();
        c.fillStyle = CUT.core; circ(c, 0.4, top + 0.3, 0.7); c.fill();
        if (b % 2 === 0) mossOn(c, rnd, -R * 0.55, top + 4, R * 0.6, 4, 5);
        if (b % 3 === 1) paintMushroom(c, rnd, R + 2, 1.5, 2.6, MUSH.tan);
        tufts(c, rnd, -R - 4, R + 4, 2, 10, 2, 5);
      }),
    };
  }
  function buildLog(b) {
    const rnd = mkRng(92000 + b * 283);
    const L = 34 + rnd() * 10, R = 5.5 + rnd() * 1.8, x0 = -L / 2, x1 = L / 2;
    const bodyP = (c) => { c.beginPath(); c.moveTo(x0, -2 * R); c.lineTo(x1, -2 * R + 0.5); c.ellipse(x1, -R + 0.25, R * 0.42, R - 0.25, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(x0, 0); c.closePath(); };
    return {
      sp: bake(x0 - 8, -2 * R - 8, L + 18, 2 * R + 14, (c) => {
        paintShadow(c, 3, 1, L * 0.6, 3.6, 0.3);
        bodyP(c); c.strokeStyle = WOOD_T.o; c.lineWidth = 1.2; c.stroke();
        const g = c.createLinearGradient(0, -2 * R, 0, 0); g.addColorStop(0, WOOD_T.h); g.addColorStop(0.3, WOOD_T.m); g.addColorStop(0.75, WOOD_T.d); g.addColorStop(1, WOOD_T.o);
        c.fillStyle = g; c.fill();
        c.save(); bodyP(c); c.clip();
        for (let i = 0; i < 16; i++) {
          const y = -2 * R + rnd() * 2 * R, xs = lerp(x0, x1, rnd()), len = 4 + rnd() * 9, up = y < -1.3 * R;
          c.strokeStyle = up ? WOOD_T.h : WOOD_T.o; c.globalAlpha = up ? 0.55 : 0.45; c.lineWidth = 0.6 + rnd() * 0.4;
          c.beginPath(); c.moveTo(xs, y); c.quadraticCurveTo(xs + len / 2, y + (rnd() - 0.5) * 1.5, xs + len, y + (rnd() - 0.5)); c.stroke();
        }
        c.globalAlpha = 1; c.restore();
        // branch stub
        const bx = lerp(x0, x1, 0.62);
        c.fillStyle = WOOD_T.o; ell(c, bx, -2 * R - 0.5, 2.4, 1.6); c.fill(); c.fillStyle = CUT.ring; ell(c, bx - 0.2, -2 * R - 0.8, 1.6, 1); c.fill();
        // cut face
        c.fillStyle = WOOD_T.o; ell(c, x0, -R, R * 0.46 + 0.7, R + 0.7); c.fill();
        c.fillStyle = CUT.face; ell(c, x0, -R, R * 0.46, R); c.fill();
        c.strokeStyle = CUT.ring; c.lineWidth = 0.5;
        for (let k = 0.75; k > 0.15; k -= 0.2) { c.beginPath(); c.ellipse(x0 + 0.2, -R, R * 0.46 * k, R * k, 0, 0, TAU); c.stroke(); }
        c.fillStyle = 'rgba(255,250,225,0.35)'; ell(c, x0 - 0.6, -R * 1.35, R * 0.22, R * 0.4); c.fill();
        if (b % 2 === 0) mossOn(c, rnd, lerp(x0, x1, 0.35), -2 * R + 1, L * 0.35, 2.5, 6);
        if (b % 3 !== 1) { paintMushroom(c, rnd, lerp(x0, x1, 0.8), 1.2, 2.5, MUSH.tan); paintMushroom(c, rnd, lerp(x0, x1, 0.88), 2, 1.8, MUSH.tan); }
        tufts(c, rnd, x0, x1, 1.5, 12, 2, 4.5);
      }),
    };
  }
  function stump(ctx, x, y, o) { o = o || EMPTY; const b = modn(seedOf(o), 6); put(ctx, cached('stump', 's', b, buildStump, b).sp, x, y, scOf(o)); }
  function log(ctx, x, y, o) { o = o || EMPTY; const b = modn(seedOf(o), 6); put(ctx, cached('log', 'l', b, buildLog, b).sp, x, y, scOf(o)); }

  // ================================================================ rocks
  const ROCK_T = [[210, 12, 68], [30, 16, 64], [198, 16, 64], [32, 28, 68], [222, 10, 62]];
  function paintRock(c, rnd, cx, base, rx, ry, T, mossy) {
    const n = 8 + ((rnd() * 3) | 0), V = [];
    const cy = base - ry;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd() * 0.3;
      let x = cx + Math.cos(a) * rx * (0.88 + rnd() * 0.2), y = cy + Math.sin(a) * ry * (0.85 + rnd() * 0.25);
      if (y > base) y = base - rnd() * 0.6;
      V.push({ x, y });
    }
    const sil = (g) => {
      c.beginPath();
      for (let i = 0; i <= n; i++) {
        const p = V[i % n], q = V[(i + 1) % n];
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        const ex = (p.x - cx) * g / rx, ey = (p.y - cy) * g / ry;
        if (i === 0) c.moveTo(mx, my); else c.quadraticCurveTo(p.x + ex, p.y + ey, mx, my);
      }
      c.closePath();
    };
    c.fillStyle = T.o; sil(1.2); c.fill();
    c.fillStyle = T.m; sil(0); c.fill();
    c.save(); sil(0); c.clip();
    const P = { x: cx - rx * 0.18, y: cy - ry * 0.42 };
    for (let i = 0; i < n; i++) {
      const p = V[i], q = V[(i + 1) % n];
      const mx = (p.x + q.x) / 2 - P.x, my = (p.y + q.y) / 2 - P.y, ml = Math.hypot(mx, my) || 1;
      const lit = -(mx / ml) * 0.6 - (my / ml) * 0.8;
      c.fillStyle = lit > 0.45 ? T.h : lit > 0.0 ? T.l : lit > -0.5 ? T.m : T.d;
      c.beginPath(); c.moveTo(P.x, P.y); c.lineTo(p.x + (p.x - cx) * 0.3, p.y + (p.y - cy) * 0.3); c.lineTo(q.x + (q.x - cx) * 0.3, q.y + (q.y - cy) * 0.3); c.closePath(); c.fill();
    }
    c.fillStyle = T.h; c.globalAlpha = 0.85;
    c.beginPath(); c.moveTo(P.x, P.y);
    for (let i = 0; i < n; i++) { const p = V[i]; if (p.y < cy) c.lineTo(lerp(P.x, p.x, 0.55), lerp(P.y, p.y, 0.55)); }
    c.closePath(); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = T.h; c.lineWidth = 0.5; c.globalAlpha = 0.6;
    for (let i = 0; i < n; i++) { const p = V[i]; if (p.x < cx) { c.beginPath(); c.moveTo(P.x, P.y); c.lineTo(p.x, p.y); c.stroke(); } }
    c.globalAlpha = 1;
    const sg = c.createLinearGradient(0, base - ry * 0.5, 0, base); sg.addColorStop(0, 'rgba(20,24,50,0)'); sg.addColorStop(1, 'rgba(20,24,50,0.3)');
    c.fillStyle = sg; c.fillRect(cx - rx - 2, base - ry, rx * 2 + 4, ry + 2);
    c.strokeStyle = T.o; c.lineWidth = 0.6; c.globalAlpha = 0.7;
    c.beginPath(); const k0 = V[(n / 2) | 0]; c.moveTo(lerp(cx, k0.x, 0.1) + rx * 0.3, cy - ry * 0.1); c.lineTo(cx + rx * 0.45, cy + ry * 0.3); c.lineTo(cx + rx * 0.4, cy + ry * 0.6); c.stroke();
    c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { c.fillStyle = rnd() < 0.5 ? T.d : T.l; circ(c, cx + (rnd() - 0.5) * rx * 1.4, cy + (rnd() - 0.4) * ry, 0.35 + rnd() * 0.3); c.fill(); }
    if (mossy) {
      // moss drapes over the top: a soft cap of many small dabs
      const MT = tones(94, 46, 44), mx0 = P.x - rx * 0.1, my0 = cy - ry * 0.95;
      for (const pass of [0, 1, 2]) {
        for (let i = 0; i < 40; i++) {
          const a = rnd() * TAU, d = Math.sqrt(rnd());
          const x = mx0 + Math.cos(a) * d * rx * 0.75, y = my0 + Math.sin(a) * d * ry * 0.45 + (1 - Math.abs(Math.cos(a))) * 1.5;
          const lit = -(Math.cos(a) * 0.6 + Math.sin(a) * 0.8) * d;
          c.fillStyle = pass === 0 ? MT.d : pass === 1 ? (lit > 0.1 ? MT.l : MT.m) : MT.h;
          if (pass === 2 && lit < 0.25) continue;
          circ(c, x, y + (pass === 0 ? 0.6 : 0), pass === 0 ? 1.7 : pass === 1 ? 1.3 : 0.6); c.fill();
        }
      }
    }
    c.restore();
    c.strokeStyle = T.o; c.lineWidth = 0.9; sil(0.3); c.stroke();
  }
  function pebbles(c, rnd, x0, x1, y, n, T) {
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, rnd()), yy = y + (rnd() - 0.3) * 3, r = 0.9 + rnd() * 1.1;
      c.fillStyle = T.o; ell(c, x, yy, r + 0.5, r * 0.7 + 0.5); c.fill();
      c.fillStyle = T.m; ell(c, x, yy, r, r * 0.7); c.fill();
      c.fillStyle = T.h; ell(c, x - r * 0.3, yy - r * 0.3, r * 0.4, r * 0.25); c.fill();
    }
  }
  function buildRock(kind, b) {
    const rnd = mkRng(93000 + b * 619 + kind.charCodeAt(0) * 5);
    const col = ROCK_T[b % ROCK_T.length], T = tones(col[0], col[1], col[2], col[0] < 90);
    const mossy = b % 2 === 0;
    return {
      sp: bake(-30, -34, 62, 45, (c) => {
        if (kind === 'flat') {
          const rx = 16 + rnd() * 4, ry = 5.5 + rnd() * 1.5;
          paintShadow(c, 3, 1, rx + 3, 4, 0.3);
          paintRock(c, rnd, 0, 0.5, rx, ry, T, mossy);
          pebbles(c, rnd, -rx - 3, rx + 4, 1.5, 3, T);
        } else if (kind === 'pile') {
          paintShadow(c, 3, 1, 21, 6, 0.34);
          paintRock(c, rnd, -8, -1.5, 9, 7, T, false);
          paintRock(c, rnd, 7, 0.5, 10.5, 9, T, mossy);
          paintRock(c, rnd, -2, 2.5, 6.5, 4.5, T, false);
          pebbles(c, rnd, -18, 19, 3, 4, T);
        } else {
          const rx = 12 + rnd() * 4, ry = 9.5 + rnd() * 3.5;
          paintShadow(c, 3, 1, rx + 4, 5, 0.36);
          paintRock(c, rnd, 0, 1, rx, ry, T, mossy);
          pebbles(c, rnd, -rx - 4, rx + 4, 2, 3, T);
        }
        tufts(c, rnd, -12, 12, 2, 6, 1.6, 4);
      }),
    };
  }
  const ROCK_KINDS = ['boulder', 'flat', 'pile'];
  function rock(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 6);
    const kind = ROCK_KINDS.includes(o.kind) ? o.kind : (o.kind === 'stone' || o.kind === 'small' ? 'flat' : o.kind === 'cluster' ? 'pile' : 'boulder');
    put(ctx, cached('rock', kind, b, buildRock, kind, b).sp, x, y, scOf(o));
  }

  // ================================================================ ferns
  function buildFern(b) {
    const rnd = mkRng(94000 + b * 701);
    const TB = tones(118 + (rnd() - 0.5) * 10, 44, 36), TF = tones(104 + (rnd() - 0.5) * 10, 50, 46);
    const fronds = [];
    const nUp = 5 + (b % 3);
    for (let i = 0; i < nUp; i++) {
      const a = lerp(-2.8, -0.35, i / (nUp - 1)) + (rnd() - 0.5) * 0.2, L = 19 + rnd() * 7 - Math.abs(Math.sin(a)) * 3;
      fronds.push({ a, L, front: false });
    }
    fronds.push({ a: 2.6 + (rnd() - 0.5) * 0.2, L: 15 + rnd() * 3, front: true });
    fronds.push({ a: 0.55 + (rnd() - 0.5) * 0.2, L: 15 + rnd() * 3, front: true });
    if (b % 2) fronds.push({ a: Math.PI / 2 + 0.6 * (rnd() - 0.5), L: 10, front: true });
    function paintFrond(c, f, T, pass) {
      const ex = Math.cos(f.a) * f.L, ey = Math.sin(f.a) * f.L * 0.75 + Math.abs(Math.cos(f.a)) * 3.5;
      const qx = Math.cos(f.a) * f.L * 0.55, qy = Math.sin(f.a) * f.L * 0.55 * 0.75 - 4;
      const pt = (u) => ({ x: 2 * (1 - u) * u * qx + u * u * ex, y: -2 + 2 * (1 - u) * u * qy + u * u * ey });
      const M = 14;
      if (pass === 0) { c.strokeStyle = T.o; c.lineWidth = 1.5; } else { c.strokeStyle = T.d; c.lineWidth = 0.6; }
      c.beginPath(); c.moveTo(0, -2); for (let j = 1; j <= 12; j++) { const p = pt(j / 12); c.lineTo(p.x, p.y); } c.stroke();
      for (let j = 1; j <= M; j++) {
        const u = 0.08 + (j / M) * 0.9, p = pt(u), q = pt(Math.min(1, u + 0.03));
        const ta = Math.atan2(q.y - p.y, q.x - p.x), sz = 2.9 * Math.pow(1 - u, 0.5) * Math.min(1, u * 5) + 0.6;
        for (const side of [-1, 1]) {
          const ang = ta + side * 0.95;
          const px = p.x + Math.cos(ang) * sz * 0.9, py = p.y + Math.sin(ang) * sz * 0.9;
          leafPath(c, px, py, sz, sz * 0.36, ang);
          if (pass === 0) { c.lineWidth = 0.9; c.strokeStyle = T.o; c.stroke(); c.fillStyle = T.o; c.fill(); }
          else { const lit = Math.cos(ang) * -0.6 + Math.sin(ang) * -0.8; c.fillStyle = lit > 0.3 ? T.l : lit > -0.3 ? T.m : T.d; c.fill(); }
        }
      }
    }
    const box = { x0: -36, y0: -34, x1: 36, y1: 22 };
    const back = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => {
      paintShadow(c, 2, 1.5, 17, 5, 0.3);
      for (const pass of [0, 1]) for (const f of fronds) if (!f.front) paintFrond(c, f, TB, pass);
      if (b % 2 === 0) { c.strokeStyle = TF.o; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(1, -10, 2.5, -14); c.stroke(); c.beginPath(); c.arc(4, -14.5, 1.6, Math.PI, Math.PI * 2.6); c.stroke(); c.strokeStyle = TF.l; c.lineWidth = 0.8; c.beginPath(); c.moveTo(0, -2); c.quadraticCurveTo(1, -10, 2.5, -14); c.stroke(); c.beginPath(); c.arc(4, -14.5, 1.6, Math.PI, Math.PI * 2.6); c.stroke(); }
    });
    const front = bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => { for (const pass of [0, 1]) for (const f of fronds) if (f.front) paintFrond(c, f, TF, pass); });
    return { back, front };
  }
  function fern(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 6), F = cached('fern', 'f', b, buildFern, b);
    const s = scOf(o), t = tOf(o), ph = h01(seed + 41) * TAU + x * 0.03;
    ctx.save();
    putShear(ctx, F.back, x, y, s, 0, wind(t, ph) * 0.05);
    putShear(ctx, F.front, x, y, s, 0, wind(t - 0.3, ph) * 0.04);
    ctx.restore();
  }

  // ================================================================ vines
  const VINE_FLOWER = ['#f6a6c8', '#9fb4f6', '#ffffff', '#f7d24a'];
  function buildVine(b, up, len) {
    const rnd = mkRng(95000 + b * 307 + len * 3 + (up ? 1 : 0));
    const T = tones(116 + (rnd() - 0.5) * 12, 44, 38), TL = tones(102, 50, 46);
    const dir = up ? -1 : 1, ph = rnd() * TAU;
    const pts = [];
    for (let i = 0; i <= len; i += 1.5) pts.push({ x: Math.sin(i * 0.17 + ph) * 2.4 + Math.sin(i * 0.05) * 1.5, y: i * dir });
    const box = { x0: -16, y0: up ? -len - 8 : -6, x1: 16, y1: up ? 6 : len + 8 };
    return {
      sp: bake(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, (c) => {
        if (up) paintShadow(c, 2, 1, 6, 2, 0.22);
        const stem = () => { c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (const p of pts) c.lineTo(p.x, p.y); };
        stem(); c.strokeStyle = '#3a4a22'; c.lineWidth = 1.8; c.stroke();
        stem(); c.strokeStyle = '#6f7f3a'; c.lineWidth = 0.9; c.stroke();
        let side = 1;
        for (let i = 2; i < pts.length - 1; i += 3) {
          const p = pts[i]; side = -side;
          const u = i / pts.length, sz = 3.1 + rnd() * 1.4 - u * 0.6;
          const ang = (up ? -Math.PI / 2 : Math.PI / 2) + side * (0.9 + rnd() * 0.5);
          const lx = p.x + Math.cos(ang) * sz * 0.9, ly = p.y + Math.sin(ang) * sz * 0.9;
          // heart leaf: two lobes + tip
          const heart = (g) => {
            const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca, r = sz * 0.55 + g;
            c.beginPath();
            c.moveTo(p.x, p.y);
            c.bezierCurveTo(p.x + nx * r * 1.6, p.y + ny * r * 1.6, lx + ca * r + nx * r, ly + sa * r + ny * r, lx + ca * (r + sz * 0.5), ly + sa * (r + sz * 0.5));
            c.bezierCurveTo(lx + ca * r - nx * r, ly + sa * r - ny * r, p.x - nx * r * 1.6, p.y - ny * r * 1.6, p.x, p.y);
            c.closePath();
          };
          heart(0.4); c.strokeStyle = T.o; c.lineWidth = 1; c.stroke();
          const lit = Math.cos(ang) < 0;
          c.fillStyle = lit ? TL.l : (i % 2 ? T.m : TL.m); c.fill();
          c.strokeStyle = lit ? TL.h : T.d; c.lineWidth = 0.4; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(lx + Math.cos(ang) * sz * 0.4, ly + Math.sin(ang) * sz * 0.4); c.stroke();
          if (rnd() < 0.25) { c.strokeStyle = '#8fae4a'; c.lineWidth = 0.5; c.beginPath(); c.arc(p.x - side * 2.5, p.y + dir * 1.5, 1.2, 0, Math.PI * 1.6); c.stroke(); }
          if (b % 2 === 0 && rnd() < 0.28) { const fc = VINE_FLOWER[b % VINE_FLOWER.length]; c.fillStyle = 'rgba(60,40,60,0.5)'; circ(c, p.x - side * 1.6, p.y + 0.4, 1.9); c.fill(); bloomDab(c, p.x - side * 1.6, p.y, 0.95, fc, '#f6d04a'); }
        }
      }),
    };
  }
  function vine(ctx, x, y, o) {
    o = o || EMPTY;
    const seed = seedOf(o), b = modn(seed, 4), up = o.dir === 'up';
    const len = clamp(Math.round((o.len > 0 ? o.len : 40) / 8) * 8, 16, 160);
    const V = cached('vine', up ? 'u' : 'd', b * 32 + len / 8, buildVine, b, up, len);
    const t = tOf(o), ph = h01(seed + 51) * TAU + x * 0.02;
    ctx.save();
    putShear(ctx, V.sp, x, y, scOf(o), 0, wind(t, ph) * (up ? 0.015 : -0.03));
    ctx.restore();
  }

  // ================================================================ pumpkins, hay
  const PUMP = [[28, 86, 55], [20, 80, 48], [44, 46, 84], [96, 30, 44]];
  function buildPumpkin(b) {
    const rnd = mkRng(96000 + b * 389);
    const col = PUMP[b % PUMP.length], T = tones(col[0], col[1], col[2], col[0] < 60);
    const W = 9.5 + rnd() * 2.5, H = 6.6 + rnd() * 1.6, cy = -H;
    const LT = tones(104, 44, 40);
    return {
      sp: bake(-W - 12, cy - H - 10, W * 2 + 26, H * 2 + 16, (c) => {
        paintShadow(c, 2.5, 0.8, W * 1.15, 3.6, 0.32);
        // leaf behind
        const lk = mkClump(rnd, -W * 0.9, cy + H * 0.55, 6.5, 4, LT, 5);
        c.fillStyle = LT.o; clumpPath(c, lk, lk.x, lk.y, 1, 0.9, 0); c.fill(); c.fillStyle = LT.m; clumpPath(c, lk, lk.x, lk.y, 1, 0, 0); c.fill();
        c.fillStyle = LT.l; clumpPath(c, lk, lk.x - 1.2, lk.y - 0.8, 0.6, 0, 0.6); c.fill();
        c.strokeStyle = LT.d; c.lineWidth = 0.5; for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.9; c.beginPath(); c.moveTo(lk.x + 1, lk.y + 1); c.lineTo(lk.x + Math.cos(a) * 5, lk.y + Math.sin(a) * 3.2); c.stroke(); }
        const ribs = [[-0.6, 0.42, 0.86], [0.6, 0.42, 0.86], [-0.31, 0.5, 0.96], [0.31, 0.5, 0.96], [0, 0.5, 1]];
        c.fillStyle = T.o; for (const [ox, wf, hf] of ribs) { ell(c, ox * W, cy, wf * W + 1, hf * H + 1); c.fill(); }
        ribs.forEach(([ox, wf, hf], i) => {
          const rx = wf * W, ry = hf * H, x = ox * W;
          const g = c.createLinearGradient(x - rx, cy - ry, x + rx, cy + ry);
          g.addColorStop(0, i < 2 ? T.m : T.l); g.addColorStop(0.5, T.m); g.addColorStop(1, T.d);
          c.fillStyle = g; ell(c, x, cy, rx, ry); c.fill();
          c.strokeStyle = T.o; c.lineWidth = 0.6; c.globalAlpha = 0.5; ell(c, x, cy, rx, ry); c.stroke(); c.globalAlpha = 1;
          c.fillStyle = T.h; c.globalAlpha = 0.7; ell(c, x - rx * 0.45, cy - ry * 0.3, rx * 0.16, ry * 0.5, 0.1); c.fill(); c.globalAlpha = 1;
          if (col[0] > 80) { c.strokeStyle = 'rgba(240,250,220,0.6)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, cy - ry * 0.85); c.quadraticCurveTo(x - rx * 0.2, cy, x, cy + ry * 0.85); c.stroke(); }
        });
        c.fillStyle = 'rgba(30,10,40,0.18)'; ell(c, 0, cy + H * 0.6, W * 0.9, H * 0.35); c.fill();
        // stem
        c.strokeStyle = '#3c3018'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, cy - H * 0.78); c.quadraticCurveTo(0.5, cy - H - 2, 2.6, cy - H - 3.5); c.stroke();
        c.strokeStyle = '#7f6c34'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(0, cy - H * 0.78); c.quadraticCurveTo(0.5, cy - H - 2, 2.6, cy - H - 3.5); c.stroke();
        c.strokeStyle = '#b7a362'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-0.5, cy - H * 0.8); c.quadraticCurveTo(0, cy - H - 1.6, 2, cy - H - 3.3); c.stroke();
        c.strokeStyle = '#7ea545'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0.8, cy - H * 0.9); c.bezierCurveTo(4, cy - H - 1, 6, cy - H + 2, 4.5, cy - H + 2.5); c.arc(4, cy - H + 1.6, 1, 0.5, 4.5); c.stroke();
        tufts(c, rnd, -W, W, 1, 6, 1.5, 3.5);
      }),
    };
  }
  function pumpkin(ctx, x, y, o) { o = o || EMPTY; const b = modn(seedOf(o), 8); put(ctx, cached('pump', 'p', b, buildPumpkin, b).sp, x, y, scOf(o)); }
  const STRAW = tones(44, 64, 62, true);
  function straw(c, rnd, x0, y0, x1, y1, n, dirA) {
    for (let i = 0; i < n; i++) {
      const x = lerp(x0, x1, rnd()), y = lerp(y0, y1, rnd()), a = dirA + (rnd() - 0.5) * 0.9, l = 1.5 + rnd() * 2.5;
      const r = rnd(); c.strokeStyle = r < 0.35 ? STRAW.h : r < 0.7 ? STRAW.d : STRAW.l; c.globalAlpha = 0.75; c.lineWidth = 0.5;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
    }
    c.globalAlpha = 1;
  }
  function buildHay(b) {
    const rnd = mkRng(97000 + b * 211);
    return {
      sp: bake(-22, -26, 46, 32, (c) => {
        if (b % 2 === 0) {
          const R = 9, L = 20, x0 = -L / 2 + 2, x1 = L / 2 + 2;
          paintShadow(c, 4, 1, 17, 4, 0.32);
          const body = () => { c.beginPath(); c.moveTo(x0, -2 * R); c.lineTo(x1, -2 * R); c.ellipse(x1, -R, R * 0.45, R, 0, -Math.PI / 2, Math.PI / 2); c.lineTo(x0, 0); c.closePath(); };
          body(); c.strokeStyle = STRAW.o; c.lineWidth = 1.2; c.stroke();
          const g = c.createLinearGradient(0, -2 * R, 0, 0); g.addColorStop(0, STRAW.h); g.addColorStop(0.35, STRAW.m); g.addColorStop(1, STRAW.d);
          c.fillStyle = g; c.fill();
          c.save(); body(); c.clip(); straw(c, rnd, x0, -2 * R, x1 + 4, 0, 130, 0.1); c.restore();
          c.strokeStyle = '#a04a2a'; c.lineWidth = 0.9;
          for (const bx of [x0 + 7, x0 + 14]) { c.beginPath(); c.moveTo(bx, -2 * R); c.quadraticCurveTo(bx + 1.5, -R, bx, 0); c.stroke(); }
          c.fillStyle = STRAW.o; ell(c, x0, -R, R * 0.48 + 0.8, R + 0.8); c.fill();
          c.fillStyle = STRAW.l; ell(c, x0, -R, R * 0.48, R); c.fill();
          c.strokeStyle = STRAW.d; c.lineWidth = 0.55;
          c.beginPath(); for (let a = 0; a < TAU * 3.2; a += 0.2) { const rr = 0.3 + a * 0.45; const px = x0 + Math.cos(a) * rr * 0.48, py = -R + Math.sin(a) * rr; if (a === 0) c.moveTo(px, py); else c.lineTo(px, py); } c.stroke();
          c.save(); ell(c, x0, -R, R * 0.48, R); c.clip(); straw(c, rnd, x0 - 5, -2 * R, x0 + 5, 0, 30, 1.2); c.restore();
        } else {
          paintShadow(c, 4, 1, 17, 4.5, 0.32);
          const W = 13, F = 10, D = 7, sk = 3;
          const front = () => { c.beginPath(); c.rect(-W, -F, W * 2, F); };
          const top = () => { c.beginPath(); c.moveTo(-W, -F); c.lineTo(-W + sk, -F - D); c.lineTo(W + sk, -F - D); c.lineTo(W, -F); c.closePath(); };
          const side = () => { c.beginPath(); c.moveTo(W, -F); c.lineTo(W + sk, -F - D); c.lineTo(W + sk, -D * 0.4); c.lineTo(W, 0); c.closePath(); };
          c.strokeStyle = STRAW.o; c.lineWidth = 2.2; front(); c.stroke(); top(); c.stroke(); side(); c.stroke();
          c.fillStyle = STRAW.m; front(); c.fill(); c.fillStyle = STRAW.l; top(); c.fill(); c.fillStyle = STRAW.d; side(); c.fill();
          c.save(); front(); c.clip(); straw(c, rnd, -W, -F, W, 0, 90, 0); c.restore();
          c.save(); top(); c.clip(); straw(c, rnd, -W, -F - D, W + sk, -F, 60, -0.3); c.restore();
          c.save(); side(); c.clip(); straw(c, rnd, W, -F - D, W + sk, 0, 20, 1.3); c.restore();
          c.strokeStyle = '#a04a2a'; c.lineWidth = 0.9;
          for (const bx of [-5, 5]) { c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx, -F); c.lineTo(bx + sk, -F - D); c.stroke(); }
          c.strokeStyle = STRAW.o; c.lineWidth = 0.7; front(); c.stroke(); top(); c.stroke(); side(); c.stroke();
        }
        for (let i = 0; i < 10; i++) { const x = (rnd() - 0.5) * 34, y = 1 + rnd() * 2.5, a = (rnd() - 0.5) * 1.2; c.strokeStyle = rnd() < 0.5 ? STRAW.l : STRAW.d; c.lineWidth = 0.55; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 3, y + Math.sin(a) * 1.2); c.stroke(); }
      }),
    };
  }
  function hay(ctx, x, y, o) {
    o = o || EMPTY;
    let b = modn(seedOf(o), 4);
    if (o.kind === 'round') b = b & ~1; else if (o.kind === 'square' || o.kind === 'block') b = b | 1;
    put(ctx, cached('hay', 'h', b, buildHay, b).sp, x, y, scOf(o));
  }

  // ================================================================ crops
  const CROP_KIND = { leafy: 'leafy', root: 'root', vine: 'vine', stalk: 'stalk', grain: 'grain', bush: 'bush', flower: 'flower', gourd: 'gourd' };
  const CROP_ALIAS = {
    lettuce: ['leafy', '#a8dc6c'], cabbage: ['leafy', '#c4e49a'], spinach: ['leafy', '#5fae48'], bokchoy: ['leafy', '#8fd06a'], kale: ['leafy', '#4f8f58'], greens: ['leafy', '#9bd46a'],
    carrot: ['root', '#f08a2c'], radish: ['root', '#e8507a'], turnip: ['root', '#f1e6f4'], beet: ['root', '#9b2f5a'], potato: ['root', '#c9a06a'], onion: ['root', '#ead6a6'], garlic: ['root', '#f3efe2'],
    tomato: ['vine', '#e5483a'], bean: ['vine', '#76b84a'], pea: ['vine', '#8fd05a'], cucumber: ['vine', '#4f9a3c'], grape: ['vine', '#7a4bb0'],
    corn: ['stalk', '#f5cf3a'], sugarcane: ['stalk', '#c8d870'], wheat: ['grain', '#e8c260'], rice: ['grain', '#e9dca0'], oat: ['grain', '#dccf8a'],
    strawberry: ['bush', '#e23a4a'], blueberry: ['bush', '#4a63c8'], pepper: ['bush', '#e8432e'], chili: ['bush', '#d92f26'], eggplant: ['bush', '#6a3f8f'], tea: ['bush', '#7ab84e'],
    sunflower: ['flower', '#f6c624'], tulip: ['flower', '#ef5a6a'], rose: ['flower', '#e8405a'], lavender: ['flower', '#9b7ad6'], cotton: ['flower', '#fbf8f0'],
    pumpkin: ['gourd', '#f0902a'], melon: ['gourd', '#cfdc86'], watermelon: ['gourd', '#3f8f3a'], squash: ['gourd', '#f2c84a'],
  };
  const CROP_COLOR = { leafy: '#a6d86a', root: '#f08a2c', vine: '#e5483a', stalk: '#f5cf3a', grain: '#e8c260', bush: '#e23a52', flower: '#f39ac0', gourd: '#f0902a' };
  const CL = tones(104, 48, 40), CLL = tones(96, 52, 48), CLD = tones(116, 40, 31);
  function soilMound(c, w, crumbs, rnd) {
    c.fillStyle = 'rgba(40,22,12,0.35)'; ell(c, 0.8, 0.8, w + 1.5, w * 0.42 + 1); c.fill();
    c.fillStyle = '#6e4529'; ell(c, 0, 0, w, w * 0.42); c.fill();
    c.fillStyle = '#8d5c38'; ell(c, -0.5, -0.5, w * 0.75, w * 0.28); c.fill();
    if (crumbs) for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#a9764b' : '#5a3720'; circ(c, (rnd() - 0.5) * w * 1.4, (rnd() - 0.4) * w * 0.4, 0.45); c.fill(); }
  }
  function sprout(c, x, y, s, T) {
    c.strokeStyle = T.o; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 3 * s); c.stroke();
    c.strokeStyle = T.m; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 3 * s); c.stroke();
    leafO(c, x, y - 3 * s, 3.2 * s, 1.5 * s, -2.6, T, true);
    leafO(c, x, y - 3 * s, 3.2 * s, 1.5 * s, -0.5, T, false);
  }
  function stemLine(c, x0, y0, qx, qy, x1, y1, w, T) {
    c.strokeStyle = T.o; c.lineWidth = w + 0.9; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, x1, y1); c.stroke();
    c.strokeStyle = T.m; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(qx, qy, x1, y1); c.stroke();
  }
  function tintBlob(c, k, col, rnd) {
    // a clump in an arbitrary css colour, shaded with translucent overlays
    c.fillStyle = 'rgba(40,30,20,0.6)'; clumpPath(c, k, k.x, k.y, 1, 1, 0); c.fill();
    c.fillStyle = col; clumpPath(c, k, k.x, k.y, 1, 0, 0); c.fill();
    c.save(); clumpPath(c, k, k.x, k.y, 1, 0, 0); c.clip();
    c.fillStyle = 'rgba(30,40,40,0.25)'; circ(c, k.x + k.rx * 0.5, k.y + k.ry * 0.55, k.rx); c.fill();
    c.fillStyle = 'rgba(255,255,230,0.35)'; circ(c, k.x - k.rx * 0.35, k.y - k.ry * 0.4, k.rx * 0.5); c.fill();
    c.strokeStyle = 'rgba(40,60,30,0.3)'; c.lineWidth = 0.5;
    for (let i = 0; i < 5; i++) { const a = -2.4 + i * 0.5; c.beginPath(); c.moveTo(k.x + 1, k.y + k.ry * 0.6); c.quadraticCurveTo(k.x + Math.cos(a) * k.rx * 0.5, k.y + Math.sin(a) * k.ry * 0.5, k.x + Math.cos(a) * k.rx, k.y + Math.sin(a) * k.ry); c.stroke(); }
    c.restore();
  }
  function paintCrop(c, kind, st, col, rnd) {
    if (st === 0) {
      soilMound(c, 6, true, rnd);
      if (kind === 'stalk' || kind === 'grain') { stemLine(c, 0, -1, 0.3, -3, 0.6, -5, 0.8, CLL); }
      else sprout(c, 0, -1, 0.75, CLL);
      return;
    }
    c.fillStyle = 'rgba(40,22,12,0.32)'; ell(c, 1, 0.5, 6 + st * 2.5, 2 + st * 0.6); c.fill();
    if (kind === 'leafy') {
      const n = st === 1 ? 4 : st === 2 ? 7 : 8, R = st === 1 ? 2.6 : st === 2 ? 4.8 : 6.2, cy = -1.5 - st * 1.6;
      const ks = [];
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.3; const r = st === 1 ? 2.8 : st === 2 ? 4.4 : 5.2; ks.push(mkClump(rnd, Math.cos(a) * R, cy + Math.sin(a) * R * 0.5, r, r * 0.72, i % 2 ? CL : CLL, 7)); }
      ks.sort((p, q) => p.y - q.y);
      paintClumps(c, ks, rnd, { outline: CL.o, dens: 0.2, grow: 1 });
      if (st >= 2) {
        const head = mkClump(rnd, 0, cy - 0.5, st === 3 ? 5.6 : 3, st === 3 ? 4.6 : 2.4, CLL, 9);
        tintBlob(c, head, col, rnd);
      }
    } else if (kind === 'root') {
      const n = st === 1 ? 3 : st === 2 ? 6 : 8, H = st === 1 ? 7 : st === 2 ? 12 : 16;
      if (st === 3) {
        c.fillStyle = 'rgba(50,25,10,0.5)'; ell(c, 0, 0.2, 5, 1.8); c.fill();
        c.fillStyle = 'rgba(60,20,10,0.7)'; ell(c, 0, -1.5, 4.3, 3.2); c.fill();
        c.fillStyle = col; ell(c, 0, -1.6, 3.6, 2.7); c.fill();
        c.save(); ell(c, 0, -1.6, 3.6, 2.7); c.clip(); c.fillStyle = 'rgba(70,20,20,0.28)'; circ(c, 1.8, 0, 3.4); c.fill(); c.strokeStyle = 'rgba(80,30,10,0.35)'; c.lineWidth = 0.4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-3, -2.4 + i * 1.4); c.quadraticCurveTo(0, -1.8 + i * 1.4, 3, -2.4 + i * 1.4); c.stroke(); } c.restore();
        c.fillStyle = 'rgba(255,255,255,0.6)'; ell(c, -1.5, -2.6, 0.9, 0.5, -0.4); c.fill();
        c.fillStyle = '#6e4529'; c.beginPath(); c.ellipse(0, 0.4, 5.2, 1.6, 0, 0, Math.PI); c.fill();
      }
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - (n - 1) / 2) * (st === 1 ? 0.5 : 0.32) + (rnd() - 0.5) * 0.15;
        const h = H * (0.75 + rnd() * 0.3), ex = Math.cos(a) * h * 0.75, ey = -2.5 + Math.sin(a) * h;
        const T = i % 2 ? CL : CLL;
        stemLine(c, 0, -2.5, ex * 0.3, ey * 0.55, ex, ey, 0.55, T);
        for (let j = 1; j <= 4; j++) {
          const u = j / 5, px = lerp(0, ex, u) + (ex * 0.3 - ex) * (u * (1 - u)) * 0.8, py = lerp(-2.5, ey, u);
          for (const sd of [-1, 1]) { c.fillStyle = T.o; leafPath(c, px + sd * 1.2, py, 1.5, 0.75, a + sd * 0.9 + 0.2); c.fill(); c.fillStyle = sd < 0 ? T.l : T.m; leafPath(c, px + sd * 1.2, py, 1.15, 0.5, a + sd * 0.9 + 0.2); c.fill(); }
        }
      }
    } else if (kind === 'vine') {
      const H = st === 1 ? 10 : st === 2 ? 23 : 29;
      c.fillStyle = '#5a3a20'; c.fillRect(2.2, -H - 3, 2.4, H + 3.5);
      c.fillStyle = '#a77a4a'; c.fillRect(2.4, -H - 3, 1.2, H + 3.5);
      c.fillStyle = '#c9a06a'; c.fillRect(2.2, -H - 3.6, 2.4, 1);
      if (st >= 2) { c.strokeStyle = '#e8dcb0'; c.lineWidth = 0.5; for (const ty of [-H * 0.35, -H * 0.75]) { c.beginPath(); c.moveTo(1.5, ty); c.lineTo(5, ty + 1); c.stroke(); } }
      const pts = [];
      for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push({ x: 1.5 + Math.sin(u * 7 + 1) * 2.6 * u, y: -u * (H - 1) - 1 }); }
      c.strokeStyle = CL.o; c.lineWidth = 1.9; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
      c.strokeStyle = CL.m; c.lineWidth = 0.9; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.stroke();
      const nl = st === 1 ? 4 : st === 2 ? 9 : 12;
      for (let i = 0; i < nl; i++) {
        const p = pts[1 + Math.floor((i / nl) * 9)], sd = i % 2 ? 1 : -1;
        leafO(c, p.x, p.y, 4.4 + rnd() * 1.5, 2, -Math.PI / 2 + sd * (1.0 + rnd() * 0.5), sd < 0 ? CLL : CL, sd < 0);
      }
      if (st === 2) for (let i = 0; i < 3; i++) { const p = pts[3 + i * 2]; bloomDab(c, p.x + (i % 2 ? 3 : -3), p.y + 1, 0.9, '#f8d84a', '#e09a20'); }
      if (st === 3) {
        for (let i = 0; i < 6; i++) {
          const p = pts[3 + (i % 6)], sd = i % 2 ? 1 : -1, fx = p.x + sd * (3 + rnd()), fy = p.y + 2.5;
          c.strokeStyle = CL.d; c.lineWidth = 0.5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(fx, fy - 2); c.stroke();
          ball(c, fx, fy, 2.3, col);
          c.fillStyle = '#3f7a2c'; for (let k = 0; k < 4; k++) { leafPath(c, fx + Math.cos(k * 1.57) * 0.8, fy - 2.1 + Math.sin(k * 1.57) * 0.3, 0.8, 0.35, k * 1.57); c.fill(); }
        }
      }
    } else if (kind === 'stalk') {
      const H = st === 1 ? 9 : st === 2 ? 22 : 34, n = st === 1 ? 3 : 2;
      const T = st === 3 ? tones(78, 46, 46) : CL;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 4.5, h = H * (0.9 + rnd() * 0.15);
        if (st === 1) { stemLine(c, x, -0.5, x + 0.5, -h * 0.6, x + (i - 1) * 3, -h, 1.2, CLL); continue; }
        stemLine(c, x, -0.5, x + 0.4, -h * 0.5, x + 0.6, -h, 1.6, T);
        for (let j = 0; j < (st === 2 ? 3 : 4); j++) {
          const y = -h * (0.25 + j * 0.2), sd = (j + i) % 2 ? 1 : -1, L = 9 - j;
          c.strokeStyle = T.o; c.lineWidth = 2.3; c.beginPath(); c.moveTo(x + 0.5, y); c.quadraticCurveTo(x + sd * L * 0.6, y - 5, x + sd * L, y + 1.5); c.stroke();
          c.strokeStyle = sd < 0 ? T.l : T.m; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x + 0.5, y); c.quadraticCurveTo(x + sd * L * 0.6, y - 5, x + sd * L, y + 1.5); c.stroke();
        }
        if (st === 3) {
          c.strokeStyle = '#c7a860'; c.lineWidth = 0.6; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + 0.6, -h); c.quadraticCurveTo(x + k * 1.2, -h - 3, x + k * 2, -h - 1.5); c.stroke(); }
          const cx = x + (i ? 2.6 : -2.6), cy = -h * 0.55;
          c.fillStyle = 'rgba(40,40,10,0.7)'; ell(c, cx, cy, 2.4, 4.6, i ? 0.35 : -0.35); c.fill();
          c.fillStyle = col; ell(c, cx, cy, 1.8, 4, i ? 0.35 : -0.35); c.fill();
          c.fillStyle = 'rgba(120,80,10,0.35)'; for (let k = 0; k < 5; k++) { circ(c, cx + (k % 2 ? 0.5 : -0.5), cy - 2.5 + k * 1.2, 0.35); c.fill(); }
          c.fillStyle = '#7fae4a'; c.beginPath(); c.moveTo(cx - (i ? -0.5 : 0.5), cy + 4); c.quadraticCurveTo(cx - 3 * (i ? -1 : 1), cy, cx - 0.6 * (i ? -1 : 1), cy - 3.4); c.quadraticCurveTo(cx, cy + 1, cx + 2 * (i ? -1 : 1) * -1, cy + 4); c.fill();
          c.strokeStyle = '#8a5a2a'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(cx + (i ? 1 : -1) * 1.2, cy - 3.6); c.lineTo(cx + (i ? 1 : -1) * 2.4, cy - 5.4); c.stroke();
        }
      }
    } else if (kind === 'grain') {
      const n = st === 1 ? 4 : st === 2 ? 7 : 9, H = st === 1 ? 8 : st === 2 ? 17 : 23;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * 1.9 + (rnd() - 0.5), h = H * (0.85 + rnd() * 0.25), lean = (x * 0.35) + (rnd() - 0.5) * 2;
        const T = st === 3 ? tones(46, 60, 58, true) : i % 2 ? CL : CLL;
        stemLine(c, x, -0.5, x + lean * 0.3, -h * 0.5, x + lean, -h, 0.6, T);
        if (st === 1) continue;
        const ex = x + lean, ey = -h;
        if (st === 2) { c.fillStyle = CL.o; ell(c, ex, ey - 1.5, 1.4, 3.2, lean * 0.08); c.fill(); c.fillStyle = CLL.l; ell(c, ex - 0.2, ey - 1.6, 0.8, 2.6, lean * 0.08); c.fill(); continue; }
        for (let k = 0; k < 6; k++) {
          const ky = ey - 0.5 - k * 1.25, kx = ex + lean * 0.05 * k, sd = k % 2 ? 1 : -1;
          c.fillStyle = 'rgba(90,60,20,0.75)'; ell(c, kx + sd * 0.6, ky, 1.05, 1.45, sd * 0.5); c.fill();
          c.fillStyle = col; ell(c, kx + sd * 0.6, ky, 0.7, 1.05, sd * 0.5); c.fill();
          c.strokeStyle = 'rgba(200,170,100,0.8)'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(kx + sd * 0.6, ky - 1); c.lineTo(kx + sd * 2.6, ky - 3.4); c.stroke();
        }
      }
    } else if (kind === 'bush') {
      if (st === 1) {
        for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.9; stemLine(c, 0, -0.5, Math.cos(a) * 2, -3, Math.cos(a) * 4, -3 + Math.sin(a) * 3, 0.5, CL); for (let k = -1; k <= 1; k++) leafO(c, Math.cos(a) * 4, -3 + Math.sin(a) * 3, 2.8, 1.4, a + k * 0.7, k < 0 ? CLL : CL, k < 0); }
        return;
      }
      const RX = st === 2 ? 7 : 10, RY = st === 2 ? 5 : 7, cy = -RY * 0.9;
      const ks = [mkClump(rnd, 0, cy, RX * 0.7, RY * 0.7, CL, 8)];
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.2, r = st === 2 ? 3.6 : 4.8; ks.push(mkClump(rnd, Math.cos(a) * RX * 0.6, cy + Math.sin(a) * RY * 0.55, r, r * 0.85, i % 2 ? CL : CLL)); }
      ks.sort((p, q) => p.y - q.y);
      paintClumps(c, ks, rnd, { outline: CL.o, dens: 0.25, grow: 1 });
      volume(c, -RX - 4, cy - RY - 4, RX + 4, 3, 0.1, 0.25);
      if (st === 2) for (let i = 0; i < 4; i++) bloomDab(c, (rnd() - 0.5) * RX * 1.4, cy + (rnd() - 0.6) * RY, 0.95, '#fffaf2', '#f4c430');
      else for (let i = 0; i < 7; i++) { const x = (rnd() - 0.5) * RX * 1.5, y = cy + (rnd() - 0.4) * RY * 1.1; ball(c, x, y, 1.9, col); c.fillStyle = '#3f7a2c'; leafPath(c, x, y - 1.9, 1, 0.45, 0); c.fill(); }
    } else if (kind === 'flower') {
      const nl = st === 1 ? 4 : 6;
      for (let i = 0; i < nl; i++) { const a = -Math.PI / 2 + (i - (nl - 1) / 2) * 0.55; leafO(c, 0, -0.5, st === 1 ? 4 : 5.5, st === 1 ? 1.4 : 1.8, a, i < nl / 2 ? CLL : CL, i < nl / 2); }
      if (st === 1) return;
      const heads = [[-3.5, -13], [0.5, -17], [4, -12]];
      for (const [hx, hy] of heads) {
        const h = st === 2 ? hy * 0.8 : hy;
        stemLine(c, hx * 0.3, -1, hx * 0.6, h * 0.5, hx, h, 0.7, CL);
        if (st === 2) { c.fillStyle = CL.o; ell(c, hx, h - 0.5, 1.7, 2.3); c.fill(); c.fillStyle = CLL.m; ell(c, hx, h - 0.5, 1.2, 1.8); c.fill(); c.fillStyle = col; ell(c, hx, h - 1.8, 0.8, 0.9); c.fill(); }
        else {
          c.fillStyle = 'rgba(60,20,40,0.55)'; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; ell(c, hx + Math.cos(a) * 2.1, h + Math.sin(a) * 1.6, 1.9, 1.3, a); c.fill(); }
          c.fillStyle = col; for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; ell(c, hx + Math.cos(a) * 2.1, h + Math.sin(a) * 1.6, 1.45, 0.95, a); c.fill(); }
          c.fillStyle = 'rgba(60,10,40,0.22)'; for (let k = 0; k < 3; k++) { const a = (k / 6) * TAU + 0.2; ell(c, hx + Math.cos(a) * 2.1, h + Math.sin(a) * 1.6, 1.45, 0.95, a); c.fill(); }
          c.fillStyle = 'rgba(255,255,255,0.45)'; ell(c, hx - 2, h - 1.3, 0.7, 0.4, -0.5); c.fill();
          c.fillStyle = '#c07a18'; circ(c, hx, h, 1.1); c.fill(); c.fillStyle = '#f8d040'; circ(c, hx - 0.2, h - 0.2, 0.65); c.fill();
        }
      }
    } else if (kind === 'gourd') {
      if (st === 1) { sprout(c, 0, -0.5, 1, CLL); leafO(c, 0, -2, 4, 2.4, -1.3, CL, false); return; }
      const leaf = (x, y, r, T) => { const k = mkClump(rnd, x, y, r, r * 0.62, T, 5); c.fillStyle = T.o; clumpPath(c, k, x, y, 1, 0.9, 0); c.fill(); c.fillStyle = T.m; clumpPath(c, k, x, y, 1, 0, 0); c.fill(); c.fillStyle = T.l; clumpPath(c, k, x - r * 0.25, y - r * 0.2, 0.55, 0, 0.5); c.fill(); c.strokeStyle = T.d; c.lineWidth = 0.45; for (let i = 0; i < 5; i++) { const a = -2.8 + i * 0.7; c.beginPath(); c.moveTo(x, y + r * 0.3); c.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.55); c.stroke(); } };
      c.strokeStyle = CL.m; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-9, -1); c.quadraticCurveTo(0, -4, 10, -1); c.stroke();
      c.strokeStyle = '#8fae4a'; c.lineWidth = 0.5; c.beginPath(); c.arc(11, -2.5, 1.4, 0, 5); c.stroke();
      leaf(-6, -4, 5, CLD); leaf(6, -5, 5.5, CL);
      if (st === 2) { leaf(0, -2.5, 4.5, CLL); bloomDab(c, 2.5, -6, 1.3, '#f8d040', '#e08a10'); return; }
      leaf(-8, -1, 4, CLL);
      const W = 6.5, H = 4.8, cy = -H + 0.5;
      c.fillStyle = 'rgba(40,20,10,0.4)'; ell(c, 1.2, 0.6, W + 1, 2); c.fill();
      for (const [ox, wf] of [[-0.55, 0.5], [0.55, 0.5], [0, 0.55]]) { c.fillStyle = 'rgba(60,25,10,0.75)'; ell(c, ox * W, cy, wf * W + 0.8, H + 0.8); c.fill(); }
      for (const [ox, wf] of [[-0.55, 0.5], [0.55, 0.5], [0, 0.55]]) {
        c.fillStyle = col; ell(c, ox * W, cy, wf * W, H); c.fill();
        c.save(); ell(c, ox * W, cy, wf * W, H); c.clip(); c.fillStyle = 'rgba(70,20,20,0.25)'; circ(c, ox * W + W * 0.35, cy + H * 0.5, H); c.fill(); c.restore();
        c.fillStyle = 'rgba(255,255,230,0.45)'; ell(c, ox * W - wf * W * 0.4, cy - H * 0.3, 0.6, H * 0.45); c.fill();
      }
      c.strokeStyle = '#4a3a18'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, cy - H + 0.5); c.quadraticCurveTo(0.4, cy - H - 1.5, 1.8, cy - H - 2.2); c.stroke();
    }
  }
  function buildCrop(kind, st, col) {
    const rnd = mkRng(98000 + st * 101 + kind.charCodeAt(0) * 7 + kind.length);
    return bake(-18, -46, 36, 52, (c) => paintCrop(c, kind, st, col, rnd));
  }
  function crop(ctx, x, y, o) {
    o = o || EMPTY;
    let kind = o.kind, col = typeof o.color === 'string' ? o.color : null;
    if (!CROP_KIND[kind]) { const a = CROP_ALIAS[kind]; if (a) { kind = a[0]; if (!col) col = a[1]; } else kind = 'leafy'; }
    if (!col) col = CROP_COLOR[kind];
    const st = clamp(Math.floor(Number.isFinite(o.stage) ? o.stage : 3), 0, 3);
    const C = cachedC('crop', kind, st, col, buildCrop, kind, st, col);
    const t = tOf(o), ph = x * 0.071 + y * 0.053;
    ctx.save();
    if (st === 0) put(ctx, C, x, y, scOf(o));
    else putShear(ctx, C, x, y, scOf(o), 0, wind(t * 1.2, ph) * (kind === 'stalk' || kind === 'grain' ? 0.06 : 0.035));
    ctx.restore();
  }

  // footprint of a tree for scenes (fade the canopy when the player is behind it, collision of the trunk)
  const TB_OUT = { x0: 0, y0: 0, x1: 0, y1: 0, trunkW: 0, canopyBottom: 0 };
  function treeBounds(o) {
    o = o || EMPTY;
    let kind = o.kind; if (!TREE_BUILD[kind]) kind = TREE_ALIAS[kind] || 'oak';
    const seed = seedOf(o), T = getTree(kind, modn(seed, TREE_VARIANTS), typeof o.fruit === 'string' ? o.fruit : null);
    const s = scOf(o) * (0.94 + 0.12 * h01(seed + 11)), A = T.back;
    TB_OUT.x0 = A.x0 * s; TB_OUT.y0 = A.y0 * s; TB_OUT.x1 = (A.x0 + A.w) * s; TB_OUT.y1 = (A.y0 + A.h) * s;
    TB_OUT.trunkW = (kind === 'willow' ? 11 : kind === 'oak' ? 12 : 9) * s; TB_OUT.canopyBottom = T.py * s;
    return TB_OUT;
  }

  const flora = {
    _cache: store,   // baked sprites (debug / tests)
    tree, treeBounds, bush, flowers, tallGrass, mushroom, reed, lilypad, stump, log, rock, fern, vine, pumpkin, hay, crop,
    kinds: {
      tree: Object.keys(TREE_BUILD), bush: ['round', 'berry', 'flower', 'hedge'], flowers: Object.keys(FLOWERS).concat('mixed'),
      crop: Object.keys(CROP_KIND), cropAlias: Object.keys(CROP_ALIAS), mushroom: Object.keys(MUSH), rock: ROCK_KINDS.slice(),
    },
  };
  game.kit.flora = flora;

  if (typeof location !== 'undefined' && /demo/.test(location.search || '')) registerDemo(game, flora);
}

// ================================================================== demo scene (only with ?demo in the URL)
function registerDemo(game, F) {
  let pat = null;
  function groundPattern(ctx) {
    if (pat) return pat;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d'), rnd = mkRng(4242);
    c.fillStyle = '#8bcb67'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 30;
      c.fillStyle = rnd() < 0.5 ? 'rgba(111,180,87,0.18)' : 'rgba(170,220,130,0.16)';
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { ell(c, x + dx, y + dy, r, r * 0.6); c.fill(); }
    }
    for (let i = 0; i < 500; i++) { const x = rnd() * 256, y = rnd() * 256; c.strokeStyle = rnd() < 0.5 ? 'rgba(80,140,60,0.35)' : 'rgba(190,230,150,0.35)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 2, y - 2 - rnd() * 2); c.stroke(); }
    pat = ctx.createPattern(cv, 'repeat');
    return pat;
  }
  const label = (ctx, text, x, y) => {
    ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.strokeText(text, x, y); ctx.fillStyle = '#2d3a28'; ctx.fillText(text, x, y);
  };
  const TREES = ['oak', 'pine', 'birch', 'fruit', 'blossom', 'willow', 'palm', 'maple'];
  const FRUITS = [null, '#f4a23a', '#f2d04a', '#9a4ac8'];
  const grove = [];
  {
    const rnd = mkRng(777), ox = 640, oy = 760;
    const kinds = ['oak', 'oak', 'pine', 'birch', 'maple', 'pine', 'oak', 'birch', 'fruit', 'blossom'];
    const spots = [[90, 150], [210, 120], [330, 130], [470, 140], [580, 160], [120, 300], [520, 320], [600, 360], [260, 360], [400, 250]];
    spots.forEach(([x, y], i) => grove.push({ f: 'tree', x: ox + x, y: oy + y, o: { kind: kinds[i], seed: i + 3 } }));
    const add = (f, n, o) => { for (let i = 0; i < n; i++) grove.push({ f, x: ox + 30 + rnd() * 590, y: oy + 90 + rnd() * 280, o: Object.assign({ seed: i * 7 + 1 }, o) }); };
    add('bush', 7, { kind: 'round' }); add('bush', 3, { kind: 'berry' }); add('bush', 3, { kind: 'flower' });
    add('tallGrass', 18, {}); add('flowers', 9, { kind: 'mixed' }); add('flowers', 3, { kind: 'daisy', n: 6 });
    add('fern', 6, {}); add('rock', 4, {}); add('mushroom', 5, {}); add('stump', 1, {}); add('log', 1, {});
    grove.sort((a, b) => a.y - b.y);
  }
  function drawBoards(ctx, t) {
    // trees
    TREES.forEach((k, i) => {
      F.tree(ctx, 44 + i * 78, 170, { kind: k, seed: 0, t }); label(ctx, k, 44 + i * 78, 184);
      F.tree(ctx, 44 + i * 78, 345, { kind: k, seed: 1, t }); label(ctx, k + ' #1', 44 + i * 78, 359);
      F.tree(ctx, 684 + i * 78, 170, { kind: k, seed: 2, t, fruit: FRUITS[1] }); label(ctx, k + ' #2', 684 + i * 78, 184);
      F.tree(ctx, 684 + i * 78, 345, { kind: k, seed: 3, t, fruit: FRUITS[3] }); label(ctx, k + ' #3', 684 + i * 78, 359);
    });
    // bushes / flowers / grass / mushrooms
    const by = 380;
    ['round', 'round', 'berry', 'berry', 'flower', 'flower', 'flower', 'hedge', 'hedge'].forEach((k, i) => { F.bush(ctx, 40 + i * 66, by + 62, { kind: k, seed: i, t }); label(ctx, k, 40 + i * 66, by + 76); });
    F.kinds.flowers.forEach((k, i) => { F.flowers(ctx, 34 + i * 62, by + 150, { kind: k, seed: i, t, n: k === 'sunflower' ? 3 : 5 }); label(ctx, k, 34 + i * 62, by + 162); });
    for (let i = 0; i < 4; i++) { F.tallGrass(ctx, 34 + i * 50, by + 232, { seed: i, t }); label(ctx, 'grass', 34 + i * 50, by + 244); }
    for (let i = 0; i < 6; i++) { F.mushroom(ctx, 250 + i * 54, by + 232, { seed: i, t }); label(ctx, 'mushroom', 250 + i * 54, by + 244); }
    // pond with lilies and reeds
    ctx.fillStyle = '#e6d39a'; ell(ctx, 170, by + 318, 140, 44); ctx.fill();
    ctx.fillStyle = '#3f9fcf'; ell(ctx, 170, by + 318, 132, 38); ctx.fill();
    ctx.fillStyle = '#6cc4e0'; ell(ctx, 164, by + 314, 122, 30); ctx.fill();
    for (let i = 0; i < 5; i++) F.lilypad(ctx, 80 + i * 44, by + 318 + (i % 2) * 8, { seed: i, t });
    for (let i = 0; i < 3; i++) F.reed(ctx, 40 + i * 120 + (i === 2 ? 20 : 0), by + 340 + (i % 2) * 4, { seed: i, t });
    for (let i = 0; i < 3; i++) { F.fern(ctx, 380 + i * 80, by + 330, { seed: i, t }); label(ctx, 'fern', 380 + i * 80, by + 350); }
    // wood, rocks, pumpkins, hay, vines
    const bx = 640;
    for (let i = 0; i < 2; i++) { F.stump(ctx, bx + 40 + i * 60, by + 80, { seed: i, t }); label(ctx, 'stump', bx + 40 + i * 60, by + 94); }
    for (let i = 0; i < 2; i++) { F.log(ctx, bx + 180 + i * 70, by + 80, { seed: i, t }); label(ctx, 'log', bx + 180 + i * 70, by + 94); }
    ['boulder', 'boulder', 'flat', 'pile', 'boulder'].forEach((k, i) => { F.rock(ctx, bx + 340 + i * 60, by + 80, { kind: k, seed: i }); label(ctx, k, bx + 340 + i * 60, by + 94); });
    for (let i = 0; i < 4; i++) { F.pumpkin(ctx, bx + 40 + i * 44, by + 180, { seed: i }); label(ctx, 'pumpkin', bx + 40 + i * 44, by + 194); }
    for (let i = 0; i < 2; i++) { F.hay(ctx, bx + 250 + i * 60, by + 180, { seed: i }); label(ctx, 'hay', bx + 250 + i * 60, by + 194); }
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(bx + 400, by + 130, 220, 7); ctx.fillStyle = '#b9824f'; ctx.fillRect(bx + 400, by + 130, 220, 4);
    for (let i = 0; i < 5; i++) F.vine(ctx, bx + 415 + i * 45, by + 137, { seed: i, t, len: 36 + i * 10 });
    for (let i = 0; i < 3; i++) { F.vine(ctx, bx + 60 + i * 50, by + 340, { seed: i, t, dir: 'up', len: 50 + i * 12 }); label(ctx, 'vine up', bx + 60 + i * 50, by + 352); }
    // crops
    const cy0 = 760, kinds = F.kinds.crop;
    kinds.forEach((k, r) => {
      const gx = r < 4 ? 40 : 340, gy = cy0 + 70 + (r % 4) * 84;
      ctx.fillStyle = '#6b4329'; ctx.fillRect(gx - 18, gy - 12, 4 * 44 + 72, 22);
      ctx.fillStyle = '#7d5133'; ctx.fillRect(gx - 18, gy - 12, 4 * 44 + 72, 4);
      for (let st = 0; st < 4; st++) F.crop(ctx, gx + st * 44, gy, { kind: k, stage: st, t });
      F.crop(ctx, gx + 4 * 44 + 10, gy, { kind: Object.keys(CROP_DEMO)[r], stage: 3, t });
      label(ctx, k + ' 0-3 / ' + Object.keys(CROP_DEMO)[r], gx + 80, gy + 18);
    });
  }
  const CROP_DEMO = { cabbage: 1, radish: 1, grape: 1, sugarcane: 1, rice: 1, blueberry: 1, lavender: 1, watermelon: 1 };
  game.registerScene({
    id: 'demo_flora', name: '植物演示', w: 40, h: 36, music: 'forest',
    spawn: { x: 320, y: 208 }, arrivals: {}, portals: [],
    spots: { a: { x: 300, y: 250 }, b: { x: 900, y: 250 }, c: { x: 300, y: 620 }, d: { x: 900, y: 620 } },
    isSolid: () => false,
    drawGround(ctx, view) {
      ctx.fillStyle = groundPattern(ctx); ctx.fillRect(view.x, view.y, view.w, view.h);
      const t = game.time;
      drawBoards(ctx, t);
      for (const g of grove) {
        if (g.f === 'tree') F.tree(ctx, g.x, g.y, Object.assign(g.o, { t, part: 'trunk' }));
        else F[g.f](ctx, g.x, g.y, Object.assign(g.o, { t }));
      }
    },
    drawOver(ctx) {
      const t = game.time;
      for (const g of grove) if (g.f === 'tree') F.tree(ctx, g.x, g.y, Object.assign(g.o, { t, part: 'top' }));
    },
  });
}
