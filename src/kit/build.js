// 啾啾谷 · kit/build — storybook architecture, interiors and props (Canvas 2D, procedural, no assets).
// game.kit.build = { house, room, prop, fence, styles, kinds }
//   house(ctx,x,y,w,h,{style,roof,wall,trim,door,sign,label,t,lit,seed,part}) -> {door:{x,y}, chimney:{x,y}, sign:{x,y}, wall:{x,y,w,h}}
//   room(ctx,{x,y,w,h,rows,wall,color,trim,windows,door,t,lit,phase,frame})            (w,h,rows in tiles)
//   prop(ctx,kind,x,y,{seed,t,lit,color,variant,scale,flip}) -> {w,h}                   (x,y = base centre)
//   fence(ctx,x1,y1,x2,y2,{kind,seed,color})
// Light from the top-left, soft blue-brown shadows to the bottom-right, same-hue darker outlines.
// Static pictures are baked once into offscreen canvases at device resolution (keyed by options);
// only the animated bits (water, screens, flames, bulbs, swinging signs, glows) are drawn per frame.

const TAU = Math.PI * 2;
const TILE = 32;
const LIGHT = '#fff7e4';
const DARK = '#33233c';
const SH_RGB = '46,32,62';

// ------------------------------------------------------------------ tiny pure helpers
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function mulberry(a) {
  a |= 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hstr(s) {
  s = String(s);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seedOf(v) { return Number.isFinite(+v) ? (+v | 0) : hstr(v == null ? 0 : v); }
function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }

// ------------------------------------------------------------------ colour
const RGB = new Map();
function rgbOf(c) {
  let v = RGB.get(c);
  if (v) return v;
  let r = 200, g = 180, b = 160;
  if (typeof c === 'string') {
    const s = c.trim();
    if (s[0] === '#') {
      if (s.length === 4 || s.length === 5) { r = parseInt(s[1] + s[1], 16); g = parseInt(s[2] + s[2], 16); b = parseInt(s[3] + s[3], 16); }
      else if (s.length >= 7) { r = parseInt(s.slice(1, 3), 16); g = parseInt(s.slice(3, 5), 16); b = parseInt(s.slice(5, 7), 16); }
    } else {
      const m = s.match(/rgba?\(([^)]+)\)/i);
      if (m) { const p = m[1].split(',').map(parseFloat); r = p[0]; g = p[1]; b = p[2]; }
    }
    if (!(r >= 0)) r = 200; if (!(g >= 0)) g = 180; if (!(b >= 0)) b = 160;
  }
  v = [r, g, b];
  if (RGB.size > 4000) RGB.clear();
  RGB.set(c, v);
  return v;
}
function hex(r, g, b) {
  const q = (v) => clamp(Math.round(v), 0, 255);
  return '#' + ((1 << 24) + (q(r) << 16) + (q(g) << 8) + q(b)).toString(16).slice(1);
}
function mix(a, b, t) { const A = rgbOf(a), B = rgbOf(b); return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
function sh(c, f) { return f >= 0 ? mix(c, LIGHT, f) : mix(c, DARK, -f); }
function rgba(c, a) { const A = rgbOf(c); return `rgba(${A[0] | 0},${A[1] | 0},${A[2] | 0},${a})`; }
function jit(c, r, amt) { return sh(c, (r() - 0.5) * 2 * (amt == null ? 0.06 : amt)); }
function col(v, d) { return typeof v === 'string' && (/^#[0-9a-f]{3,8}$/i.test(v.trim()) || /^rgba?\(/i.test(v.trim())) ? v.trim() : d; }
function sha(a) { return `rgba(${SH_RGB},${a})`; }

// ------------------------------------------------------------------ path + paint helpers
function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function P(g, pts) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
}
function ell(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); }
function fill(g, c) { g.fillStyle = c; g.fill(); }
function ink(g, c, lw) { g.strokeStyle = c; g.lineWidth = lw == null ? 1 : lw; g.stroke(); }
function fo(g, c, lw) { g.fillStyle = c; g.fill(); g.strokeStyle = sh(c, -0.42); g.lineWidth = lw == null ? 1 : lw; g.stroke(); }
function lin(g, x0, y0, x1, y1, ...st) { const gr = g.createLinearGradient(x0, y0, x1, y1); for (let i = 0; i < st.length; i += 2) gr.addColorStop(st[i], st[i + 1]); return gr; }
function rad(g, x, y, r0, r1, ...st) { const gr = g.createRadialGradient(x, y, r0, x, y, Math.max(r0 + 0.01, r1)); for (let i = 0; i < st.length; i += 2) gr.addColorStop(st[i], st[i + 1]); return gr; }
function side(g, x0, x1, c, k) { k = k == null ? 0.16 : k; return lin(g, x0, 0, x1, 0, 0, sh(c, k), 0.42, c, 1, sh(c, -k * 1.2)); }
function vside(g, y0, y1, c, k) { k = k == null ? 0.14 : k; return lin(g, 0, y0, 0, y1, 0, sh(c, k), 0.5, c, 1, sh(c, -k)); }
function line(g, x0, y0, x1, y1, c, lw) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); ink(g, c, lw); }

let RS = 2; // resolution of the bake in progress (device px per world px)
// soft blurred fill of a path, drawn via an off-canvas shadow so it works in every browser
function blur(g, path, color, b) {
  g.save();
  g.shadowColor = color;
  g.shadowBlur = b * RS;
  g.shadowOffsetX = 6000 * RS;
  g.translate(-6000, 0);
  path(g);
  g.fillStyle = '#000';
  g.fill();
  g.restore();
}
function gshadow(g, x, y, rx, ry, a) {
  a = a == null ? 0.26 : a;
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  g.fillStyle = rad(g, 0, 0, 0, rx, 0, sha(a), 0.55, sha(a * 0.8), 1, sha(0));
  g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
  g.restore();
}
const GLOWS = new Map();
function glowSprite(c) {
  let s = GLOWS.get(c);
  if (s === undefined) {
    s = mkCanvas(64, 64);
    if (s) {
      const g = s.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(0.3, rgba(c, 0.55)); gr.addColorStop(0.65, rgba(c, 0.16)); gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }
    if (GLOWS.size > 64) GLOWS.clear();
    GLOWS.set(c, s);
  }
  return s;
}
// additive soft light; ry (optional) squashes it into a ground pool
function glow(g, x, y, r, c, a, ry) {
  if (!(a > 0.003) || !(r > 0.5)) return;
  const s = glowSprite(c);
  const pa = g.globalAlpha, pc = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = pa * Math.min(1, a);
  if (s) g.drawImage(s, x - r, y - (ry || r), r * 2, (ry || r) * 2);
  else { g.fillStyle = rgba(c, 0.5); g.beginPath(); g.ellipse(x, y, r * 0.5, (ry || r) * 0.5, 0, 0, TAU); g.fill(); }
  g.globalAlpha = pa; g.globalCompositeOperation = pc;
}
function hi(g, x, y, w, h, a) { g.fillStyle = `rgba(255,252,240,${a == null ? 0.5 : a})`; g.fillRect(x, y, w, h); }

// ------------------------------------------------------------------ sprite cache
const CACHE = new Map();
function mkCanvas(w, h) {
  try {
    if (typeof document !== 'undefined' && document.createElement) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
    }
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  } catch (e) { /* no canvas */ }
  return null;
}
function resOf(ctx) {
  let s = 2;
  try { const m = ctx.getTransform && ctx.getTransform(); if (m) s = Math.hypot(m.a, m.b); } catch (e) { /* keep */ }
  return clamp(Math.round(s * 2) / 2, 1, 3);
}
// bake paint(g) (anchor-local coords, bbox bx,by,bw,bh relative to the anchor) and blit it at x,y
function baked(ctx, key, x, y, bx, by, bw, bh, paint) {
  const rs = resOf(ctx);
  const k = key + '@' + rs;
  let s = CACHE.get(k);
  if (s === undefined) {
    if (CACHE.size > 700) { let n = 0; for (const kk of CACHE.keys()) { CACHE.delete(kk); if (++n > 250) break; } }
    const cv = mkCanvas(Math.max(1, Math.ceil(bw * rs)), Math.max(1, Math.ceil(bh * rs)));
    if (cv) {
      const g = cv.getContext('2d');
      g.setTransform(rs, 0, 0, rs, -bx * rs, -by * rs);
      const prev = RS; RS = rs;
      try { paint(g); } finally { RS = prev; }
      s = cv;
    } else s = null;
    CACHE.set(k, s);
  }
  if (!s) { ctx.save(); ctx.translate(x, y); const prev = RS; RS = rs; try { paint(ctx); } finally { RS = prev; ctx.restore(); } return; }
  ctx.drawImage(s, Math.round((x + bx) * rs) / rs, Math.round((y + by) * rs) / rs, s.width / rs, s.height / rs);
}

// ------------------------------------------------------------------ wall textures (fill the rect x,y,w,h)
function texPlaster(g, x, y, w, h, c, r) {
  g.fillStyle = lin(g, 0, y, 0, y + h, 0, sh(c, 0.06), 1, sh(c, -0.05));
  g.fillRect(x, y, w, h);
  const n = Math.round((w * h) / 220);
  for (let i = 0; i < n; i++) {
    const rx = 3 + r() * 10;
    g.fillStyle = rgba(r() < 0.5 ? sh(c, 0.35) : sh(c, -0.3), 0.07);
    ell(g, x + r() * w, y + r() * h, rx, rx * (0.4 + r() * 0.4)); g.fill();
  }
  g.fillStyle = rgba(sh(c, -0.5), 0.14);
  for (let i = 0; i < (w * h) / 55; i++) g.fillRect(x + r() * w, y + r() * h, 0.7, 0.7);
  const patches = Math.round(w / 110 + r() * 1.2);
  for (let k = 0; k < patches; k++) {
    const px = x + 6 + r() * Math.max(1, w - 28), py = y + 8 + r() * Math.max(1, h - 22);
    g.fillStyle = rgba(sh(c, -0.25), 0.55);
    ell(g, px + 7, py + 4.5, 9, 5.5); g.fill();
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2 + (j === 0 ? 1 : 0); i++) {
      rr(g, px + i * 5.6 + (j % 2) * 2.8, py + j * 3.8, 5, 3.2, 0.8);
      fill(g, jit('#c9826a', r, 0.08));
      hi(g, px + i * 5.6 + (j % 2) * 2.8 + 0.6, py + j * 3.8 + 0.5, 3.6, 0.5, 0.35);
    }
  }
}
function texClap(g, x, y, w, h, c, r) {
  const bh = 6;
  for (let yy = y; yy < y + h; yy += bh) {
    const cc = sh(c, (r() - 0.5) * 0.08);
    g.fillStyle = lin(g, 0, yy, 0, yy + bh, 0, sh(cc, 0.1), 0.6, cc, 1, sh(cc, -0.12));
    g.fillRect(x, yy, w, bh);
    g.fillStyle = rgba(sh(c, -0.55), 0.4); g.fillRect(x, yy + bh - 0.9, w, 0.9);
    g.fillStyle = 'rgba(255,250,235,0.35)'; g.fillRect(x, yy, w, 0.6);
    let jx = x + 10 + r() * 40;
    while (jx < x + w) { g.fillStyle = rgba(sh(c, -0.5), 0.3); g.fillRect(jx, yy, 0.7, bh); jx += 34 + r() * 46; }
  }
  g.fillStyle = rgba(sh(c, -0.5), 0.3);
  for (let i = 0; i < (w * h) / 300; i++) g.fillRect(x + r() * w, y + r() * h, 0.8, 0.8);
}
function texBrick(g, x, y, w, h, c, r, bw, bh) {
  bw = bw || 9; bh = bh || 4.5;
  g.fillStyle = mix(c, '#efe2cf', 0.55); g.fillRect(x, y, w, h);
  let j = 0;
  for (let yy = y; yy < y + h; yy += bh, j++) {
    const off = (j % 2) * bw / 2;
    for (let xx = x - off; xx < x + w; xx += bw) {
      const v = r();
      const cc = v < 0.08 ? sh(c, -0.22) : v > 0.93 ? sh(c, 0.16) : sh(c, (r() - 0.5) * 0.16);
      rr(g, xx + 0.5, yy + 0.5, bw - 1, bh - 1, 0.9); fill(g, cc);
      g.fillStyle = 'rgba(255,248,230,0.28)'; g.fillRect(xx + 1, yy + 0.7, bw - 2.6, 0.6);
      g.fillStyle = rgba(sh(c, -0.5), 0.25); g.fillRect(xx + 1, yy + bh - 1.1, bw - 2, 0.5);
    }
  }
}
function texStone(g, x, y, w, h, c, r, rowH) {
  rowH = rowH || 8;
  g.fillStyle = sh(c, -0.22); g.fillRect(x, y, w, h);
  for (let yy = y; yy < y + h; yy += rowH) {
    let xx = x - r() * 8;
    while (xx < x + w) {
      const bw = 10 + r() * 9;
      const cc = sh(c, (r() - 0.5) * 0.14);
      rr(g, xx + 0.6, yy + 0.6, bw - 1.2, rowH - 1.2, 1.8);
      g.fillStyle = lin(g, 0, yy, 0, yy + rowH, 0, sh(cc, 0.12), 1, sh(cc, -0.08)); g.fill();
      g.fillStyle = 'rgba(255,250,240,0.4)'; g.fillRect(xx + 2, yy + 1.1, bw - 4.5, 0.6);
      if (r() < 0.12) line(g, xx + bw * 0.3, yy + 2, xx + bw * 0.45, yy + rowH - 2, rgba(sh(c, -0.5), 0.35), 0.5);
      xx += bw;
    }
  }
}
function texBoards(g, x, y, w, h, c, r, bw) {
  bw = bw || 7;
  for (let xx = x; xx < x + w; xx += bw) {
    const cc = sh(c, (r() - 0.5) * 0.12);
    g.fillStyle = lin(g, xx, 0, xx + bw, 0, 0, sh(cc, 0.08), 1, sh(cc, -0.1));
    g.fillRect(xx, y, bw, h);
    g.fillStyle = rgba(sh(c, -0.6), 0.55); g.fillRect(xx + bw - 0.9, y, 0.9, h);
    g.strokeStyle = rgba(sh(c, -0.4), 0.22); g.lineWidth = 0.5;
    for (let k = 0; k < 2; k++) {
      const gx = xx + 1.5 + r() * (bw - 3);
      g.beginPath(); g.moveTo(gx, y);
      for (let yy = y; yy <= y + h; yy += 6) g.lineTo(gx + Math.sin(yy * 0.2 + k * 3) * 0.6, yy);
      g.stroke();
    }
    if (r() < 0.35) { ell(g, xx + bw / 2, y + r() * h, 1.2, 1.8); fill(g, rgba(sh(c, -0.5), 0.45)); }
  }
}
function texLogs(g, x, y, w, h, c, r) {
  const lh = 8;
  for (let yy = y + h - lh; yy > y - lh; yy -= lh - 0.6) {
    const cc = sh(c, (r() - 0.5) * 0.1);
    rr(g, x - 2, yy, w + 4, lh, lh / 2);
    g.fillStyle = lin(g, 0, yy, 0, yy + lh, 0, sh(cc, 0.22), 0.35, cc, 1, sh(cc, -0.35)); g.fill();
    g.strokeStyle = rgba(sh(c, -0.55), 0.5); g.lineWidth = 0.6; g.stroke();
    g.strokeStyle = rgba(sh(c, -0.45), 0.35); g.lineWidth = 0.5;
    for (let k = 0; k < w / 9; k++) {
      const bx = x + r() * w, by = yy + 2 + r() * (lh - 4);
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 3 + r() * 5, by + (r() - 0.5)); g.stroke();
    }
  }
}
function texPanel(g, x, y, w, h, c, r, accent) {
  g.fillStyle = lin(g, 0, y, 0, y + h, 0, sh(c, 0.1), 1, sh(c, -0.08)); g.fillRect(x, y, w, h);
  const pw = 22;
  for (let xx = x + 3; xx < x + w - 6; xx += pw) {
    rr(g, xx, y + 4, pw - 5, h - 12, 3);
    g.strokeStyle = rgba(sh(c, -0.35), 0.5); g.lineWidth = 1; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 0.6;
    g.beginPath(); g.moveTo(xx + 1, y + h - 9); g.lineTo(xx + 1, y + 6); g.lineTo(xx + pw - 7, y + 6); g.stroke();
  }
  for (let i = 0; i < w / 26; i++) star(g, x + 6 + r() * (w - 12), y + 6 + r() * (h - 18), 1.6 + r() * 2, pick(r, accent || ['#ffd35c', '#ff8fb8', '#7fe0f0']));
}
function texStripe(g, x, y, w, h, c, r) {
  const sw = 8;
  for (let xx = x, i = 0; xx < x + w; xx += sw, i++) {
    g.fillStyle = i % 2 ? sh(c, 0.3) : c; g.fillRect(xx, y, sw, h);
    g.fillStyle = rgba(sh(c, -0.3), 0.3); g.fillRect(xx + (i % 2 ? sw - 0.6 : 0), y, 0.6, h);
  }
  g.fillStyle = lin(g, 0, y, 0, y + h, 0, 'rgba(255,255,255,0.06)', 1, rgba(DARK, 0.06)); g.fillRect(x, y, w, h);
}
function star(g, x, y, s, c) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? s * 0.45 : s;
    g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2);
  }
  g.closePath(); fill(g, c);
}

// ------------------------------------------------------------------ roof textures, canonical frame: rows run along x, ridge at y0, eave at y1
function roofRows(g, kind, x0, y0, x1, y1, c, r, o) {
  o = o || {};
  if (kind === 'pantile') return rowsPantile(g, x0, y0, x1, y1, c, r);
  if (kind === 'thatch') return rowsThatch(g, x0, y0, x1, y1, c, r);
  if (kind === 'seam') return rowsSeam(g, x0, y0, x1, y1, c, r);
  const rh = o.rowH || (kind === 'slate' ? 5.5 : kind === 'scale' ? 6.5 : kind === 'tile' ? 6 : 7);
  const sw = o.sw || (kind === 'slate' ? 8 : kind === 'scale' ? 9 : kind === 'tile' ? 8.5 : 10);
  g.fillStyle = sh(c, -0.4); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const rows = Math.ceil((y1 - y0) / rh) + 1;
  for (let j = rows; j >= -1; j--) {
    const yy = y0 + j * rh;
    const off = (j % 2) * sw / 2 + (kind === 'shingleFlat' ? r() * 3 : 0);
    const tone = 0.06 - (j / rows) * 0.1;
    for (let xx = x0 - sw + off; xx < x1 + sw; xx += sw) {
      const v = r();
      let cc = sh(c, tone + (v - 0.5) * 0.14);
      if (v < 0.04) cc = sh(c, 0.18);
      if (kind === 'slate' && v > 0.9) cc = mix(c, '#8f9aa8', 0.3);
      const bot = yy + rh + 1.6;
      g.beginPath();
      if (kind === 'shingle' || kind === 'scale') {
        const rad2 = sw / 2 - 0.35;
        g.moveTo(xx + 0.35, yy - 1);
        g.lineTo(xx + sw - 0.35, yy - 1);
        g.lineTo(xx + sw - 0.35, bot - rad2 * (kind === 'scale' ? 1 : 0.8));
        g.ellipse(xx + sw / 2, bot - rad2 * (kind === 'scale' ? 1 : 0.8), rad2, rad2 * (kind === 'scale' ? 1 : 0.8), 0, 0, Math.PI);
        g.closePath();
      } else {
        const w2 = kind === 'shingleFlat' ? sw * (0.7 + r() * 0.5) : sw;
        rr(g, xx + 0.35, yy - 1, w2 - 0.7, bot - yy + 1, kind === 'tile' ? 1.6 : 0.9);
      }
      g.save(); g.translate(0.4, 0.9); g.fillStyle = rgba(DARK, 0.28); g.fill(); g.restore();
      g.fillStyle = lin(g, 0, yy, 0, bot, 0, sh(cc, -0.05), 0.75, cc, 1, sh(cc, 0.12));
      g.fill();
      g.fillStyle = 'rgba(255,250,236,0.28)';
      g.fillRect(xx + 1, yy + 0.2, 0.7, rh * 0.8);
    }
  }
  // moss & weathering
  const moss = o.moss == null ? 0.5 : o.moss;
  const nm = Math.round(((x1 - x0) / 60) * moss * (1 + r()));
  for (let i = 0; i < nm; i++) {
    const mx = x0 + r() * (x1 - x0), my = y0 + (0.3 + r() * 0.7) * (y1 - y0);
    for (let k = 0; k < 6; k++) { circ(g, mx + (r() - 0.5) * 9, my + (r() - 0.5) * 4, 1 + r() * 1.6); fill(g, rgba(pick(r, ['#7fa85a', '#93b866', '#6d9450']), 0.55)); }
  }
}
function rowsPantile(g, x0, y0, x1, y1, c, r) {
  const cw = 9, rh = 8;
  g.fillStyle = sh(c, -0.45); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const rows = Math.ceil((y1 - y0) / rh) + 1;
  for (let j = rows; j >= -1; j--) {
    const yy = y0 + j * rh;
    for (let xx = x0 - cw; xx < x1 + cw; xx += cw) {
      const cc = sh(c, (r() - 0.5) * 0.14 + 0.04 - (j / rows) * 0.08);
      const bot = yy + rh + 2;
      g.beginPath();
      g.moveTo(xx, yy - 1); g.lineTo(xx + cw, yy - 1); g.lineTo(xx + cw, bot - 2);
      g.quadraticCurveTo(xx + cw / 2, bot + 1.6, xx, bot - 2); g.closePath();
      g.save(); g.translate(0.3, 1.2); g.fillStyle = rgba(DARK, 0.32); g.fill(); g.restore();
      g.fillStyle = lin(g, xx, 0, xx + cw, 0, 0, sh(cc, -0.28), 0.32, sh(cc, 0.22), 0.55, cc, 1, sh(cc, -0.3));
      g.fill();
    }
  }
}
function rowsThatch(g, x0, y0, x1, y1, c, r) {
  g.fillStyle = lin(g, 0, y0, 0, y1, 0, sh(c, 0.08), 1, sh(c, -0.18)); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const tones = [sh(c, 0.32), sh(c, 0.15), c, sh(c, -0.18), sh(c, -0.32)];
  const rh = 9;
  const rows = Math.ceil((y1 - y0) / rh) + 1;
  for (let j = rows; j >= -1; j--) {
    const yy = y0 + j * rh;
    const n = Math.round((x1 - x0) * 1.3);
    for (let i = 0; i < n; i++) {
      const sx = x0 - 4 + r() * (x1 - x0 + 8), sy = yy + r() * (rh - 2);
      const len = 5 + r() * 7;
      g.strokeStyle = tones[Math.floor(r() * tones.length)];
      g.lineWidth = 0.7 + r() * 0.5;
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * 2.4, sy + len); g.stroke();
    }
    g.strokeStyle = rgba(DARK, 0.22); g.lineWidth = 1.4;
    g.beginPath();
    for (let xx = x0 - 4; xx <= x1 + 4; xx += 4) g.lineTo(xx, yy + rh + 1 + Math.sin(xx * 0.5 + j) * 1.2 + r() * 0.8);
    g.stroke();
  }
}
function rowsSeam(g, x0, y0, x1, y1, c, r) {
  g.fillStyle = lin(g, 0, y0, 0, y1, 0, sh(c, 0.1), 1, sh(c, -0.12)); g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let xx = x0 + 3; xx < x1; xx += 7) {
    g.fillStyle = rgba(sh(c, -0.5), 0.45); g.fillRect(xx, y0, 0.8, y1 - y0);
    g.fillStyle = 'rgba(255,250,240,0.35)'; g.fillRect(xx + 0.8, y0, 0.6, y1 - y0);
  }
}
// texture a quad: canonical rows (x along course, y from ridge to eave) mapped by an affine matrix, clipped to pts
function texQuad(g, pts, m, kind, len, depth, c, r, o) {
  g.save();
  P(g, pts); g.clip();
  g.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
  roofRows(g, kind, -4, -4, depth + 4, len + 4, c, r, o);
  g.restore();
}
// one plane of a front-facing gable: A = upper front point, B = lower front point, swept back by D
function gablePlane(g, A, B, D, kind, c, r, shade, o) {
  const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1;
  const pts = [A[0], A[1], B[0], B[1], B[0], B[1] - D, A[0], A[1] - D];
  texQuad(g, pts, [0, 1, dx / len, dy / len, A[0], A[1] - D], kind, len, D, c, r, o);
  P(g, pts);
  fill(g, shade > 0 ? `rgba(255,248,230,${shade})` : rgba(DARK, -shade));
  return pts;
}

// ------------------------------------------------------------------ small architectural parts
const SHUTTERS = ['#6aa3b5', '#7fae6a', '#d58b5e', '#9183c4', '#c7666a', '#5f8f7a'];
const CURTAINS = ['#f4a9b8', '#f6d27a', '#a8cdea', '#f3eee4', '#c6b2e8', '#f0b48c'];
const FLOWERS = ['#ff8fae', '#ffd35c', '#ffffff', '#b98cf0', '#ff7f6a', '#8fcfff', '#ffb36b'];

function shapeOpening(g, x, y, w, h, arch, round) {
  if (round) { ell(g, x + w / 2, y + h / 2, w / 2, h / 2); return; }
  if (arch > 0) {
    g.beginPath();
    g.moveTo(x, y + h); g.lineTo(x, y + arch);
    g.ellipse(x + w / 2, y + arch, w / 2, arch, 0, Math.PI, 0);
    g.lineTo(x + w, y + h); g.closePath();
    return;
  }
  rr(g, x, y, w, h, 1);
}
function flowerCluster(g, x, y, w, r, cols, n) {
  n = n || Math.max(3, Math.round(w / 3));
  for (let i = 0; i < n; i++) { circ(g, x + r() * w, y + (r() - 0.6) * 3, 1.5 + r() * 1.1); fill(g, pick(r, ['#5f9e4a', '#73b155', '#4f8a40'])); }
  for (let i = 0; i < n * 0.8; i++) {
    const fx = x + 1 + r() * (w - 2), fy = y - 1.5 - r() * 2.5;
    const fc = pick(r, cols);
    circ(g, fx, fy, 1.25); fill(g, fc);
    circ(g, fx - 0.3, fy - 0.3, 0.5); fill(g, sh(fc, 0.5));
  }
}
// window: cx, top, w, h; o = {trim, lit, curtain, shutter, box, arch, round, mull, sill, interior, frame}
function paintWindow(g, cx, top, w, h, o, r) {
  const x = cx - w / 2;
  const trim = o.trim || '#f6efe2';
  const arch = o.arch ? w / 2 : 0;
  const ft = o.frame || 2.4;
  // shutters
  if (o.shutter && !o.round) {
    const sw = Math.max(5, w * 0.42), shc = o.shutter;
    for (const s of [-1, 1]) {
      const sx = s < 0 ? x - ft - sw - 0.8 : x + w + ft + 0.8;
      rr(g, sx, top - ft + (arch ? arch * 0.6 : 0), sw, h + ft * 2 - (arch ? arch * 0.6 : 0), 1);
      g.fillStyle = side(g, sx, sx + sw, shc, 0.12); g.fill(); ink(g, sh(shc, -0.45), 0.9);
      g.fillStyle = rgba(sh(shc, -0.4), 0.55);
      for (let yy = top + (arch ? arch * 0.6 : 0) + 1; yy < top + h + ft - 2; yy += 2.6) g.fillRect(sx + 1.2, yy, sw - 2.4, 0.8);
      g.fillStyle = 'rgba(255,250,235,0.35)'; g.fillRect(sx + 0.6, top - ft + 1 + (arch ? arch * 0.6 : 0), 0.7, h);
    }
  }
  // outer frame + reveal shadow
  shapeOpening(g, x - ft, top - ft, w + ft * 2, h + ft * 2, arch ? arch + ft : 0, o.round);
  g.fillStyle = side(g, x - ft, x + w + ft, trim, 0.1); g.fill(); ink(g, sh(trim, -0.5), 1);
  // glass
  g.save();
  shapeOpening(g, x, top, w, h, arch, o.round); g.clip();
  if (o.lit) {
    g.fillStyle = lin(g, 0, top, 0, top + h, 0, '#fff3c4', 0.55, '#ffd57e', 1, '#f3a85a'); g.fillRect(x, top, w, h);
    // room silhouettes inside
    g.fillStyle = 'rgba(190,110,60,0.35)';
    if (o.interior !== false) {
      const k = r();
      if (k < 0.4) { rr(g, x + w * 0.62, top + h * 0.52, w * 0.18, h * 0.5, 1); g.fill(); ell(g, x + w * 0.71, top + h * 0.5, w * 0.16, h * 0.1); g.fill(); }
      else if (k < 0.75) { rr(g, x + w * 0.2, top + h * 0.7, w * 0.24, h * 0.3, 1); g.fill(); circ(g, x + w * 0.32, top + h * 0.6, w * 0.13); g.fill(); }
      else { rr(g, x + w * 0.1, top + h * 0.78, w * 0.8, h * 0.08, 1); g.fill(); }
    }
    g.fillStyle = 'rgba(255,255,230,0.5)';
    ell(g, x + w * 0.5, top + h * 0.35, w * 0.4, h * 0.3); g.fill();
  } else {
    g.fillStyle = lin(g, 0, top, 0, top + h, 0, '#d9f0f7', 0.45, '#9fcde2', 1, '#6f9fbe'); g.fillRect(x, top, w, h);
    g.fillStyle = 'rgba(70,90,120,0.28)'; g.fillRect(x, top + h * 0.56, w, h * 0.44);
    if (o.interior !== false) {
      g.fillStyle = 'rgba(60,70,100,0.22)';
      const k = r();
      if (k < 0.5) { rr(g, x + w * 0.6, top + h * 0.6, w * 0.2, h * 0.4, 1); g.fill(); }
      else { circ(g, x + w * 0.3, top + h * 0.7, w * 0.12); g.fill(); }
    }
    g.fillStyle = 'rgba(255,255,255,0.55)';
    P(g, [x + w * 0.15, top + h, x + w * 0.42, top, x + w * 0.56, top, x + w * 0.29, top + h]); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.3)';
    P(g, [x + w * 0.62, top + h, x + w * 0.82, top, x + w * 0.88, top, x + w * 0.68, top + h]); g.fill();
  }
  // curtains
  if (o.curtain) {
    const cc = o.lit ? mix(o.curtain, '#ffd890', 0.35) : o.curtain;
    const cw = w * 0.3;
    for (const s of [-1, 1]) {
      const ex = s < 0 ? x : x + w, ix = ex - s * cw;
      g.beginPath();
      g.moveTo(ex, top - 1); g.lineTo(ix, top - 1);
      g.quadraticCurveTo(ex - s * cw * 0.35, top + h * 0.45, ex - s * cw * 0.25, top + h * 0.62);
      g.quadraticCurveTo(ex - s * cw * 0.6, top + h * 0.82, ex - s * cw * 0.5, top + h + 1);
      g.lineTo(ex, top + h + 1); g.closePath();
      g.fillStyle = lin(g, ex, 0, ix, 0, 0, sh(cc, -0.15), 1, sh(cc, 0.15)); g.fill();
      g.strokeStyle = rgba(sh(cc, -0.4), 0.6); g.lineWidth = 0.5;
      g.beginPath(); g.moveTo(ex - s * cw * 0.45, top); g.quadraticCurveTo(ex - s * cw * 0.25, top + h * 0.4, ex - s * cw * 0.2, top + h * 0.6); g.stroke();
      rr(g, ex - s * cw * 0.38 - 1.5, top + h * 0.6, 3, 1.6, 0.6); fill(g, sh(cc, -0.3));
    }
    // valance
    g.beginPath(); g.moveTo(x, top - 1);
    const n = Math.max(2, Math.round(w / 7));
    for (let i = 0; i <= n; i++) { const vx = x + (w * i) / n; g.lineTo(vx, top + h * 0.1); if (i < n) g.quadraticCurveTo(x + (w * (i + 0.5)) / n, top + h * 0.22, x + (w * (i + 1)) / n, top + h * 0.1); }
    g.lineTo(x + w, top - 1); g.closePath(); fill(g, sh(cc, -0.08));
  }
  // top reveal shadow
  g.fillStyle = 'rgba(40,30,60,0.28)'; g.fillRect(x, top, w, 1.6);
  g.restore();
  // mullions
  const mull = o.mull || 'cross';
  g.fillStyle = trim;
  if (o.round) {
    if (mull !== 'none') { g.fillRect(cx - 0.8, top, 1.6, h); g.fillRect(x, top + h / 2 - 0.8, w, 1.6); }
  } else {
    if (mull === 'cross' || mull === 'v' || mull === 'grid') g.fillRect(cx - 0.8, top + (arch ? 1 : 0), 1.6, h);
    if (mull === 'cross' || mull === 'grid') g.fillRect(x, top + (arch ? arch : h * 0.45) - 0.8, w, 1.6);
    if (mull === 'grid') { g.fillRect(x + w * 0.25 - 0.6, top + arch, 1.2, h - arch); g.fillRect(x + w * 0.75 - 0.6, top + arch, 1.2, h - arch); g.fillRect(x, top + h * 0.72, w, 1.2); }
  }
  // sill
  if (o.sill !== false && !o.round) {
    rr(g, x - ft - 2, top + h + ft - 0.5, w + ft * 2 + 4, 3, 1);
    g.fillStyle = lin(g, 0, top + h + ft - 0.5, 0, top + h + ft + 2.5, 0, sh(trim, 0.2), 1, sh(trim, -0.2)); g.fill(); ink(g, sh(trim, -0.5), 0.8);
    g.fillStyle = rgba(DARK, 0.18); g.fillRect(x - ft - 1, top + h + ft + 2.5, w + ft * 2 + 2, 1.6);
  }
  // flower box
  if (o.box) {
    const by = top + h + ft + 2.4, bx = x - ft - 0.5, bw = w + ft * 2 + 1;
    flowerCluster(g, bx + 0.5, by + 0.5, bw - 1, r, o.box, Math.round(bw / 2.4));
    rr(g, bx, by, bw, 5, 1);
    g.fillStyle = side(g, bx, bx + bw, o.boxColor || '#a8724a', 0.14); g.fill(); ink(g, sh(o.boxColor || '#a8724a', -0.45), 0.8);
    g.fillStyle = 'rgba(255,240,220,0.3)'; g.fillRect(bx + 1, by + 0.8, bw - 2, 0.6);
    for (let i = 0; i < 3; i++) { const lx = bx + 2 + r() * (bw - 4); g.strokeStyle = '#5f9e4a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(lx, by + 4); g.quadraticCurveTo(lx + 1, by + 7, lx - 0.5, by + 9 + r() * 3); g.stroke(); }
  }
}
// door: d {x,y,w,h}; o {col, trim, kind:'plank'|'panel'|'glass'|'double'|'barn'|'slide', arch, lit, step, mat}
function paintDoor(g, d, o, r) {
  const { x, y, w, h } = d;
  const dc = o.col || '#8a5a3b', trim = o.trim || '#f2e6d2';
  const arch = o.arch ? Math.min(w / 2, h * 0.42) : 0;
  // step
  if (o.step !== false) {
    const sx = x - 7, sw = w + 14;
    rr(g, sx + 2, y + h - 1, sw, 6, 2); fill(g, sha(0.25));
    rr(g, sx, y + h - 2, sw, 5.5, 2);
    g.fillStyle = lin(g, 0, y + h - 2, 0, y + h + 3.5, 0, '#e9e3d6', 0.4, '#d3cbbb', 1, '#a9a092'); g.fill(); ink(g, '#8c8274', 0.8);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(sx + 2, y + h - 1.4, sw - 4, 0.7);
  }
  // frame
  shapeOpening(g, x - 3, y - 3, w + 6, h + 2, arch ? arch + 3 : 0);
  g.fillStyle = side(g, x - 3, x + w + 3, trim, 0.1); g.fill(); ink(g, sh(trim, -0.5), 1);
  shapeOpening(g, x, y, w, h - 1, arch); fill(g, sh(dc, -0.6));
  // leaf
  g.save();
  shapeOpening(g, x + 0.8, y + 1, w - 1.6, h - 2, arch ? arch - 0.8 : 0); g.clip();
  g.fillStyle = side(g, x, x + w, dc, 0.14); g.fillRect(x, y, w, h);
  const kind = o.kind || 'plank';
  if (kind === 'plank' || kind === 'barn') {
    const n = Math.max(3, Math.round(w / 6));
    for (let i = 1; i < n; i++) { const px = x + (w * i) / n; g.fillStyle = rgba(sh(dc, -0.6), 0.6); g.fillRect(px - 0.5, y, 0.9, h); g.fillStyle = 'rgba(255,240,220,0.18)'; g.fillRect(px + 0.4, y, 0.6, h); }
    g.strokeStyle = rgba(sh(dc, -0.35), 0.25); g.lineWidth = 0.5;
    for (let i = 0; i < n * 2; i++) { const gx = x + r() * w; g.beginPath(); g.moveTo(gx, y + r() * h * 0.3); g.lineTo(gx + (r() - 0.5), y + h * (0.5 + r() * 0.5)); g.stroke(); }
  }
  if (kind === 'panel' || kind === 'double') {
    const cols = kind === 'double' ? 2 : 1;
    for (let c2 = 0; c2 < cols; c2++) {
      const lx = x + (w / cols) * c2, lw2 = w / cols;
      for (let j = 0; j < 2; j++) {
        const py = y + arch + 4 + j * ((h - arch - 8) / 2), ph = (h - arch - 8) / 2 - 3;
        rr(g, lx + 3, py, lw2 - 6, ph, 1.2); fill(g, sh(dc, -0.12));
        g.fillStyle = 'rgba(255,240,220,0.3)'; g.fillRect(lx + 3.5, py + ph - 0.8, lw2 - 7, 0.7); g.fillRect(lx + lw2 - 3.8, py + 0.5, 0.7, ph - 1);
        g.fillStyle = rgba(DARK, 0.3); g.fillRect(lx + 3.5, py + 0.3, lw2 - 7, 0.7);
      }
      if (cols === 2 && c2 === 0) { g.fillStyle = rgba(sh(dc, -0.6), 0.8); g.fillRect(x + w / 2 - 0.5, y, 1, h); }
    }
  }
  if (kind === 'glass' || kind === 'slide') {
    const gx = x + 3, gy = y + arch * 0.5 + 3, gw = w - 6, gh = h * 0.55;
    if (kind === 'slide') { g.fillStyle = rgba(sh(dc, -0.6), 0.8); g.fillRect(x + w / 2 - 0.6, y, 1.2, h); }
    for (const [ax, aw] of kind === 'slide' ? [[x + 2, w / 2 - 3.5], [x + w / 2 + 1.5, w / 2 - 3.5]] : [[gx, gw]]) {
      shapeOpening(g, ax, gy, aw, gh, kind === 'glass' && arch ? Math.min(aw / 2, arch * 0.6) : 0);
      g.fillStyle = o.lit ? lin(g, 0, gy, 0, gy + gh, 0, '#fff0bc', 1, '#f5ad5e') : lin(g, 0, gy, 0, gy + gh, 0, '#d6eef6', 1, '#7fa9c4'); g.fill();
      ink(g, sh(dc, -0.4), 0.8);
      g.fillStyle = 'rgba(255,255,255,0.45)'; P(g, [ax + aw * 0.15, gy + gh, ax + aw * 0.5, gy, ax + aw * 0.68, gy, ax + aw * 0.33, gy + gh]); g.fill();
    }
    rr(g, x + 3, y + h - 7, w - 6, 3, 0.8); fill(g, sh(dc, -0.2));
  }
  if (kind === 'barn') {
    // white X bracing on each leaf
    const cols = w > 40 ? 2 : 1;
    g.strokeStyle = trim; g.lineCap = 'round';
    for (let c2 = 0; c2 < cols; c2++) {
      const lx = x + (w / cols) * c2 + 2.5, lw2 = w / cols - 5, ty = y + arch + 3, by2 = y + h - 4;
      g.lineWidth = 3.2;
      g.strokeRect(lx, ty, lw2, by2 - ty);
      g.beginPath(); g.moveTo(lx, ty); g.lineTo(lx + lw2, by2); g.moveTo(lx + lw2, ty); g.lineTo(lx, by2); g.stroke();
      g.strokeStyle = rgba(sh(trim, -0.4), 0.6); g.lineWidth = 0.6;
      g.strokeRect(lx - 1.6, ty - 1.6, lw2 + 3.2, by2 - ty + 3.2);
      g.strokeStyle = trim;
    }
    if (cols === 2) { g.fillStyle = sh(dc, -0.6); g.fillRect(x + w / 2 - 0.7, y, 1.4, h); }
  }
  if (o.window && kind === 'plank') {
    const wy2 = y + arch * 0.5 + 5;
    circ(g, x + w / 2, wy2 + 3, Math.min(4, w * 0.16)); fill(g, sh(dc, -0.5));
    circ(g, x + w / 2, wy2 + 3, Math.min(3, w * 0.12)); fill(g, o.lit ? '#ffd57e' : '#a9d3e6');
  }
  g.fillStyle = rgba(DARK, 0.3); g.fillRect(x, y, w, 1.6);
  g.restore();
  // hinges
  if (kind === 'plank') {
    g.fillStyle = '#4a3a3e';
    for (const hy of [y + arch * 0.6 + 6, y + h - 9]) { rr(g, x + 0.5, hy, w * 0.45, 1.8, 0.8); g.fill(); circ(g, x + w * 0.45, hy + 0.9, 1.1); g.fill(); }
  }
  // knob
  const kx = o.kind === 'double' || o.kind === 'slide' || o.kind === 'barn' ? null : x + w - 4.5;
  if (kx != null) {
    circ(g, kx, y + h * 0.58, 1.7); fill(g, '#e2b44c'); ink(g, '#8a6420', 0.6);
    circ(g, kx - 0.5, y + h * 0.58 - 0.5, 0.6); fill(g, '#fff2c0');
  } else if (o.kind === 'double') {
    for (const s of [-1, 1]) { circ(g, x + w / 2 + s * 3, y + h * 0.58, 1.4); fill(g, '#e2b44c'); }
  }
  // mat
  if (o.mat) {
    rr(g, x + w * 0.15, y + h - 1.2, w * 0.7, 3.4, 1); fill(g, o.mat);
    g.fillStyle = rgba(sh(o.mat, -0.4), 0.6); for (let i = 1; i < 6; i++) g.fillRect(x + w * 0.15 + (w * 0.7 * i) / 6, y + h - 1, 0.6, 3);
  }
}
function paintLantern(g, x, y, lit) {
  g.strokeStyle = '#3e3238'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x - 5, y - 6); g.lineTo(x - 1, y - 6); g.lineTo(x, y - 3); g.stroke();
  P(g, [x - 3.2, y - 2.5, x + 3.2, y - 2.5, x + 2.4, y + 5, x - 2.4, y + 5]);
  fill(g, lit ? '#ffe39a' : '#cfe2e6'); ink(g, '#3e3238', 0.9);
  if (lit) { circ(g, x, y + 1.5, 1.6); fill(g, '#fff8d8'); }
  P(g, [x - 4, y - 2.5, x, y - 5.5, x + 4, y - 2.5]); fill(g, '#3e3238');
  rr(g, x - 3, y + 5, 6, 1.6, 0.6); fill(g, '#3e3238');
}
function paintBush(g, x, y, s, c, r, flowers) {
  gshadow(g, x + s * 0.3, y + 1, s * 1.3, s * 0.45, 0.28);
  const blobs = [];
  for (let i = 0; i < 6; i++) blobs.push([x + (r() - 0.5) * s * 1.4, y - s * 0.5 - r() * s * 0.6, s * (0.42 + r() * 0.3)]);
  blobs.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, br] of blobs) { circ(g, bx, by + 0.8, br + 0.6); fill(g, sh(c, -0.42)); }
  for (const [bx, by, br] of blobs) {
    circ(g, bx, by, br);
    g.fillStyle = rad(g, bx - br * 0.4, by - br * 0.5, 0, br * 1.4, 0, sh(c, 0.22), 0.6, c, 1, sh(c, -0.25)); g.fill();
  }
  for (let i = 0; i < s * 1.6; i++) { circ(g, x + (r() - 0.5) * s * 1.6, y - s * 0.3 - r() * s * 1.1, 0.7 + r() * 0.6); fill(g, rgba(r() < 0.5 ? sh(c, 0.4) : sh(c, -0.35), 0.6)); }
  if (flowers) for (let i = 0; i < s * 0.9; i++) { const fx = x + (r() - 0.5) * s * 1.5, fy = y - s * 0.4 - r() * s; const fc = pick(r, flowers); circ(g, fx, fy, 1.2); fill(g, fc); circ(g, fx, fy, 0.45); fill(g, '#fff6c8'); }
}
function paintIvy(g, x, y0, y1, r, s) {
  g.strokeStyle = '#5b7c3c'; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(x, y1);
  for (let y = y1; y > y0; y -= 4) g.lineTo(x + Math.sin(y * 0.35) * 2.2 * s, y);
  g.stroke();
  for (let y = y1; y > y0; y -= 2.4) {
    const lx = x + Math.sin(y * 0.35) * 2.2 * s + (r() - 0.5) * 7;
    const c = pick(r, ['#5e9a46', '#77b257', '#4c8238', '#89c064']);
    ell(g, lx, y, 1.9, 1.4); fill(g, c);
  }
}
function paintChimney(g, cx, top, base, w, c, r) {
  blur(g, (q) => P(q, [cx + w / 2, top + 6, cx + w / 2 + 8, top + 10, cx + w / 2 + 9, base + 3, cx + w / 2, base]), sha(0.45), 3);
  g.save();
  rr(g, cx - w / 2, top + 3, w, base - top - 3, 1); g.clip();
  texBrick(g, cx - w / 2 - 4, top, w + 8, base - top, c, r, 6, 3.4);
  g.fillStyle = lin(g, cx - w / 2, 0, cx + w / 2, 0, 0, 'rgba(255,245,230,0.25)', 0.5, 'rgba(0,0,0,0)', 0.62, rgba(DARK, 0.2), 1, rgba(DARK, 0.32));
  g.fillRect(cx - w / 2, top, w, base - top);
  g.fillStyle = lin(g, 0, top + 3, 0, top + 9, 0, 'rgba(40,30,40,0.35)', 1, 'rgba(40,30,40,0)'); g.fillRect(cx - w / 2, top + 3, w, 6);
  g.restore();
  rr(g, cx - w / 2, top + 3, w, base - top - 3, 1); ink(g, sh(c, -0.5), 0.9);
  rr(g, cx - w / 2 - 2, top, w + 4, 4.2, 1.2);
  g.fillStyle = lin(g, 0, top, 0, top + 4.2, 0, '#ece6dc', 1, '#b3aba0'); g.fill(); ink(g, '#7d7468', 0.8);
  rr(g, cx - w / 2 + 1.5, top - 0.6, w - 3, 2.2, 1); fill(g, '#3a2c33');
}
function paintAwning(g, x0, x1, y, dep, c1, c2, r, scal) {
  const w = x1 - x0;
  blur(g, (q) => rr(q, x0 + 2, y + dep - 1, w - 2, 7, 2), sha(0.4), 3);
  // canopy
  g.save();
  P(g, [x0 + 2, y, x1 - 2, y, x1 + 1, y + dep, x0 - 1, y + dep]); g.clip();
  const sw = 8;
  for (let xx = x0 - 2, i = 0; xx < x1 + 2; xx += sw, i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(xx, y, sw, dep); }
  g.fillStyle = lin(g, 0, y, 0, y + dep, 0, rgba(DARK, 0.35), 0.4, rgba(DARK, 0.05), 1, 'rgba(255,250,240,0.18)'); g.fillRect(x0 - 2, y, w + 4, dep);
  g.restore();
  P(g, [x0 + 2, y, x1 - 2, y, x1 + 1, y + dep, x0 - 1, y + dep]); ink(g, sh(c1, -0.45), 0.9);
  // scalloped valance
  const n = Math.max(3, Math.round((w + 2) / sw));
  const vw = (w + 2) / n;
  for (let i = 0; i < n; i++) {
    const vx = x0 - 1 + i * vw;
    g.beginPath(); g.moveTo(vx, y + dep - 0.5); g.lineTo(vx + vw, y + dep - 0.5);
    if (scal !== false) g.arc(vx + vw / 2, y + dep - 0.5, vw / 2, 0, Math.PI); else { g.lineTo(vx + vw, y + dep + 3); g.lineTo(vx, y + dep + 3); }
    g.closePath();
    const cc = i % 2 ? c2 : c1;
    g.fillStyle = lin(g, 0, y + dep, 0, y + dep + vw / 2, 0, cc, 1, sh(cc, -0.18)); g.fill(); ink(g, sh(c1, -0.45), 0.7);
  }
  // rod
  rr(g, x0, y - 1.5, w, 2.4, 1); fill(g, '#5a4a52');
}
function wrapText(s) { return [...String(s)]; }

// ------------------------------------------------------------------ house styles
const STYLES = {
  cottage: { wall: '#f6ead2', roof: '#d9644f', trim: '#7a4e34', door: '#8a5a3b', frac: 0.48, roofKind: 'side', tex: 'shingle', wallTex: 'timber' },
  shop: { wall: '#f3dfb8', roof: '#d9573f', trim: '#fbf4e6', door: '#5d8f7a', frac: 0.52, roofKind: 'hip', tex: 'tile', wallTex: 'clap' },
  hall: { wall: '#ece6da', roof: '#4f7fb8', trim: '#fbf7ee', door: '#6a4632', frac: 0.5, roofKind: 'hip', tex: 'slate', wallTex: 'stone' },
  cafe: { wall: '#fbe9c8', roof: '#d9843a', trim: '#6e4630', door: '#6e4630', frac: 0.47, roofKind: 'gable', tex: 'pantile', wallTex: 'cafe' },
  arcade: { wall: '#efe2fb', roof: '#9b62cf', trim: '#ffd35c', door: '#5b3f86', frac: 0.5, roofKind: 'vault', tex: 'stripe', wallTex: 'panel' },
  boutique: { wall: '#fde4ec', roof: '#d97aa0', trim: '#fffaf4', door: '#8a4a62', frac: 0.52, roofKind: 'mansard', tex: 'scale', wallTex: 'stripe' },
  barn: { wall: '#c4503f', roof: '#7a5b4f', trim: '#fbf3e6', door: '#b8483a', frac: 0.45, roofKind: 'gambrel', tex: 'shingleFlat', wallTex: 'boards' },
  hut: { wall: '#cfa979', roof: '#dcb866', trim: '#7d5532', door: '#8a5d38', frac: 0.44, roofKind: 'thatch', tex: 'thatch', wallTex: 'logs' },
};
const STYLE_ALIAS = { home: 'cottage', house: 'cottage', store: 'shop', general: 'shop', restaurant: 'cafe', diner: 'cafe', townhall: 'hall', town_hall: 'hall', clothes: 'boutique', tailor: 'boutique', game: 'arcade', farm: 'barn', farmhouse: 'cottage', beach: 'hut', cabin: 'hut', shack: 'hut' };

function houseLayout(st, W, H, seed) {
  const S = STYLES[st];
  const r = mulberry((seed * 2654435761) ^ hstr(st));
  const L = { st, S, W, H, seed };
  L.wx0 = Math.round(clamp(W * 0.07, 5, 20)); L.wx1 = W - L.wx0;
  L.wy0 = Math.round(H * (1 - S.frac)); L.wh = H - L.wy0;
  L.plinth = Math.round(clamp(L.wh * 0.09, 4, 9));
  let dw = clamp(W * 0.13, 20, 32), dh = clamp(L.wh * 0.6, 30, 54);
  if (st === 'hall') { dw = clamp(W * 0.17, 26, 44); dh = clamp(L.wh * 0.64, 34, 60); }
  if (st === 'barn') { dw = clamp(W * 0.3, 34, 80); dh = clamp(L.wh * 0.76, 34, 72); }
  if (st === 'shop' || st === 'arcade') dw = clamp(W * 0.15, 22, 38);
  if (st === 'hut') { dw = clamp(W * 0.15, 20, 28); dh = clamp(L.wh * 0.64, 28, 46); }
  dw = Math.round(dw); dh = Math.round(dh);
  L.door = { x: Math.round(W / 2 - dw / 2), y: H - 3 - dh, w: dw, h: dh };
  // variation
  L.v = {
    shutter: pick(r, SHUTTERS), curtain: pick(r, CURTAINS), flowers: [pick(r, FLOWERS), pick(r, FLOWERS), pick(r, FLOWERS)],
    ivy: r() < 0.55 ? (r() < 0.5 ? -1 : 1) : 0, chim: r() < 0.5 ? -1 : 1, dormer: r() < 0.8, sign: r() < 0.5 ? -1 : 1,
    mat: pick(r, ['#c7624e', '#5f8f7a', '#8f6fb0', '#d9a441']), deco: r(), deco2: r(), lantern: r() < 0.5 ? -1 : 1,
  };
  // windows
  let ww = Math.round(clamp(W * 0.115, 16, 28)), whh = Math.round(clamp(L.wh * 0.36, 16, 30));
  let wy = L.wy0 + Math.round(clamp(L.wh * 0.2, 11, 20));
  let maxN = 2, gap = 18, wo = { arch: false, round: false, mull: 'cross' };
  let inner = 7;
  if (st === 'shop' || st === 'boutique') { maxN = 1; whh = Math.round(clamp(L.wh * 0.44, 20, 40)); wy = L.wy0 + Math.round(clamp(L.wh * 0.26, 14, 26)); wo = { mull: 'grid', arch: st === 'boutique' }; }
  if (st === 'hall') { ww = Math.round(clamp(W * 0.075, 12, 20)); whh = Math.round(clamp(L.wh * 0.48, 22, 42)); inner = 22; gap = 14; wo = { arch: true, mull: 'grid' }; }
  if (st === 'arcade') { ww = whh = Math.round(clamp(W * 0.1, 14, 24)); wo = { round: true }; wy += 2; }
  if (st === 'cafe') { ww = Math.round(clamp(W * 0.13, 18, 32)); whh = Math.round(clamp(L.wh * 0.46, 20, 38)); wo = { arch: true, mull: 'v' }; }
  if (st === 'barn') { maxN = 1; ww = Math.round(clamp(W * 0.09, 14, 22)); whh = ww; wy = L.wy0 + 9; }
  if (st === 'hut') { maxN = 1; ww = Math.round(clamp(W * 0.12, 14, 20)); whh = Math.round(ww * 0.95); }
  L.wins = [];
  for (const s of [-1, 1]) {
    const rx0 = s < 0 ? L.wx0 + 7 : L.door.x + dw + inner, rx1 = s < 0 ? L.door.x - inner : L.wx1 - 7;
    const rw = rx1 - rx0;
    let w2 = ww;
    if (st === 'shop' || st === 'boutique') w2 = Math.round(clamp(rw - 10, 16, 64));
    let n = Math.min(maxN, Math.floor((rw + gap) / (w2 + gap)));
    if (n <= 0 && rw > w2 * 0.8) { n = 1; w2 = Math.min(w2, rw - 2); }
    for (let i = 0; i < n; i++) L.wins.push({ cx: Math.round(rx0 + (rw * (i + 0.5)) / n), y: wy, w: w2, h: whh, ...wo });
  }
  // roof geometry + chimney
  const k = S.roofKind;
  L.eY = L.wy0 + 5;
  const cw = Math.round(clamp(W * 0.065, 9, 15));
  if (k === 'side') {
    L.ridgeY = Math.round(clamp(H * 0.13, 8, 30)); L.backY = L.ridgeY - Math.round(clamp(H * 0.05, 4, 9));
    const cx = W / 2 + L.v.chim * W * 0.27;
    L.chim = { x: cx, top: L.ridgeY - 13, base: L.ridgeY + 16, w: cw };
    L.dormer = W >= 150 && L.v.dormer ? { cx: W / 2 - L.v.chim * W * 0.02, w: Math.round(clamp(W * 0.17, 24, 42)) } : null;
  } else if (k === 'hip') {
    L.ridgeY = Math.round(clamp(H * 0.13, 8, 30));
    const inset = st === 'hall' ? 0.24 : 0.27;
    L.rx0 = W * inset; L.rx1 = W * (1 - inset);
    L.hipBY = L.ridgeY + (L.eY - L.ridgeY) * 0.4;
    const cx = W / 2 + L.v.chim * W * (st === 'hall' ? 0.36 : 0.17);
    L.chim = { x: cx, top: L.ridgeY - 12, base: L.ridgeY + 14, w: cw };
    if (st === 'hall') {
      const pw = Math.round(clamp(L.door.w + 64, 60, W * 0.5));
      L.ped = { x0: W / 2 - pw / 2, x1: W / 2 + pw / 2, apex: L.eY - Math.round(pw * 0.27), D: 9 };
      L.cupola = { cx: W / 2, base: L.ridgeY + 6, w: Math.round(clamp(W * 0.1, 16, 26)) };
      L.flag = { x: W / 2, y: L.cupola.base - L.cupola.w * 0.95 - L.cupola.w * 0.85 - 15 };
      L.chim.top = L.hipBY - 8; L.chim.base = L.hipBY + 16;
      L.chim.x = W / 2 + L.v.chim * W * 0.33;
    }
  } else if (k === 'gable') {
    L.eY = L.wy0 + 4;
    const gH = clamp(W * 0.2, 16, 54);
    L.apexY = Math.round(L.eY - gH); L.D = Math.max(8, L.apexY - 4);
    L.prof = [[-4, L.eY], [W / 2, L.apexY], [W + 4, L.eY]];
    const cx = W / 2 + L.v.chim * W * 0.25;
    const yF = lerp(L.eY, L.apexY, 1 - Math.abs(cx - W / 2) / (W / 2 + 4));
    L.chim = { x: cx, top: yF - L.D * 0.45 - 20, base: yF - L.D * 0.45 + 6, w: cw };
  } else if (k === 'vault') {
    L.eY = L.wy0 + 4;
    L.ah = Math.round(clamp(W * 0.17, 16, 44)); L.D = Math.max(8, L.eY - L.ah - 4);
    const cx = W / 2 + L.v.chim * W * 0.3;
    const yF = archY(L, cx);
    L.chim = { x: cx, top: yF - L.D * 0.4 - 15, base: yF - L.D * 0.4 + 2, w: Math.round(cw * 0.7) };
    const mw = Math.round(clamp(W * 0.44, 50, 130)), mh = Math.round(clamp(L.ah * 0.8, 14, 30));
    L.marq = { x: W / 2 - mw / 2, y: L.wy0 + 4 - mh, w: mw, h: mh };
    L.bulbs = marqueeBulbs(L.marq);
  } else if (k === 'mansard') {
    L.topY = Math.round(clamp(H * 0.1, 6, 24)); L.curbY = Math.round(L.eY - (L.eY - L.topY) * 0.66);
    const n = W > 170 ? 2 : 1;
    L.dormers = [];
    for (let i = 0; i < n; i++) L.dormers.push({ cx: n === 1 ? W / 2 : W * (i ? 0.72 : 0.28), w: Math.round(clamp(W * 0.1, 15, 24)) });
    const cx = W / 2 + L.v.chim * W * 0.12;
    L.chim = { x: cx, top: L.topY - 12, base: L.topY + 8, w: cw };
  } else if (k === 'gambrel') {
    L.eY = L.wy0 + 4;
    const gH = clamp(W * 0.25, 22, 58);
    L.apexY = Math.round(L.eY - gH); L.D = Math.max(8, L.apexY - 4);
    L.kneeY = L.eY - gH * 0.6;
    L.prof = [[-4, L.eY], [W * 0.14, L.kneeY], [W / 2, L.apexY], [W * 0.86, L.kneeY], [W + 4, L.eY]];
    L.chim = { x: W / 2, top: L.apexY - L.D * 0.5 - 18, base: L.apexY - L.D * 0.5 + 2, w: Math.round(clamp(W * 0.08, 12, 20)) };
  } else {
    L.eY = L.wy0 + 7;
    L.topY = Math.round(clamp(H * 0.1, 6, 22));
    const cx = W / 2 + L.v.chim * W * 0.22;
    L.chim = { x: cx, top: L.topY + (L.eY - L.topY) * 0.25 - 16, base: L.topY + (L.eY - L.topY) * 0.25 + 4, w: 5 };
  }
  // hanging sign bracket at a wall corner
  const s = L.v.sign;
  L.signA = { x: s < 0 ? L.wx0 - 15 : L.wx1 + 15, y: L.wy0 + Math.round(clamp(L.wh * 0.16, 9, 16)), s, bx: s < 0 ? L.wx0 : L.wx1 };
  if (st === 'shop' || st === 'boutique') L.awning = { y: L.wy0 + Math.round(clamp(L.wh * 0.1, 7, 12)), dep: Math.round(clamp(L.wh * 0.15, 9, 15)) };
  return L;
}
function marqueeBulbs(m) {
  const out = [], per = 2 * (m.w + m.h), nb = Math.round(per / 7);
  for (let i = 0; i < nb; i++) {
    let d = (i / nb) * per, bx, by;
    if (d < m.w) { bx = m.x + d; by = m.y; } else if ((d -= m.w) < m.h) { bx = m.x + m.w; by = m.y + d; } else if ((d -= m.h) < m.w) { bx = m.x + m.w - d; by = m.y + m.h; } else { d -= m.w; bx = m.x; by = m.y + m.h - d; }
    out.push([bx, by]);
  }
  return out;
}
function archY(L, x) {
  const rx = L.W / 2 + 4, u = clamp((x - L.W / 2) / rx, -1, 1);
  return L.eY - L.ah * Math.sqrt(1 - u * u);
}

function paintHouseBase(g, L, C, lit) {
  const { W, H, wx0, wx1, wy0, st } = L;
  const r = mulberry(L.seed * 7 + 13);
  // ground shadow to the bottom-right + contact
  blur(g, (q) => P(q, [wx0 + 6, H - 4, wx1 - 2, H - 4, wx1 + 16, H + 5, wx1 + 14, H + 10, wx0 + 14, H + 9]), sha(0.42), 6);
  blur(g, (q) => P(q, [wx1 - 4, L.eY, wx1 + 14, L.eY + 12, wx1 + 16, H + 6, wx1 - 4, H]), sha(0.32), 7);
  // wall body
  g.save();
  rr(g, wx0, wy0, wx1 - wx0, H - wy0, 1.5); g.clip();
  const wallH = H - wy0;
  const wt = L.S.wallTex;
  if (wt === 'timber') texPlaster(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'clap') texClap(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'stone') texStone(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'boards') texBoards(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'logs') texLogs(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'panel') texPanel(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'stripe') texStripe(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  else if (wt === 'cafe') {
    texPlaster(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
    const by = L.wins.length ? L.wins[0].y + L.wins[0].h + 6 : H - wallH * 0.4;
    texBrick(g, wx0, by, wx1 - wx0, H - by, '#b9634a', r);
    g.fillStyle = lin(g, 0, by - 1, 0, by + 3, 0, sh(C.trim, 0.1), 1, sh(C.trim, -0.2)); g.fillRect(wx0, by - 1.5, wx1 - wx0, 3.5);
  } else texPlaster(g, wx0, wy0, wx1 - wx0, wallH, C.wall, r);
  // half-timber frame
  if (wt === 'timber') {
    const tc = C.trim;
    const beam = (x0, y0, x1, y1, w) => {
      g.save(); g.lineCap = 'butt';
      g.strokeStyle = sh(tc, -0.35); g.lineWidth = w + 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = tc; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = rgba(sh(tc, 0.35), 0.5); g.lineWidth = 0.6; g.beginPath(); g.moveTo(x0 - 0.8, y0 - 0.8); g.lineTo(x1 - 0.8, y1 - 0.8); g.stroke();
      g.restore();
    };
    const midY = L.wins.length ? L.wins[0].y + L.wins[0].h + 7 : wy0 + wallH * 0.62;
    beam(wx0, wy0 + 3, wx1, wy0 + 3, 3.6);
    beam(wx0, midY, L.door.x - 3, midY, 3);
    beam(L.door.x + L.door.w + 3, midY, wx1, midY, 3);
    for (const px of [wx0 + 2, wx1 - 2, L.door.x - 4, L.door.x + L.door.w + 4]) beam(px, wy0 + 3, px, H - L.plinth, 3.4);
    for (const w2 of L.wins) { beam(w2.cx - w2.w / 2 - 6, wy0 + 3, w2.cx - w2.w / 2 - 6, midY, 2.6); beam(w2.cx + w2.w / 2 + 6, wy0 + 3, w2.cx + w2.w / 2 + 6, midY, 2.6); }
    // braces below the rail
    beam(wx0 + 2, H - L.plinth - 1, Math.min(wx0 + 22, L.door.x - 6), midY, 2.6);
    beam(wx1 - 2, H - L.plinth - 1, Math.max(wx1 - 22, L.door.x + L.door.w + 6), midY, 2.6);
    g.fillStyle = sh(tc, 0.25);
    for (const px of [wx0 + 2, wx1 - 2]) { circ(g, px, midY, 0.7); g.fill(); }
  }
  if (wt === 'boards') {
    // white band + corner boards like a painted barn
    g.fillStyle = C.trim;
    g.fillRect(wx0, wy0 + 1, wx1 - wx0, 3);
    g.fillStyle = rgba(DARK, 0.2); g.fillRect(wx0, wy0 + 4, wx1 - wx0, 1);
  }
  // global light: lit from the left, darker to the right, ambient at the base
  g.fillStyle = lin(g, wx0, 0, wx1, 0, 0, 'rgba(255,250,236,0.16)', 0.35, 'rgba(255,250,236,0)', 0.7, rgba(DARK, 0.02), 1, rgba(DARK, 0.2));
  g.fillRect(wx0, wy0, wx1 - wx0, wallH);
  g.fillStyle = lin(g, 0, H - 16, 0, H, 0, rgba(DARK, 0), 1, rgba(DARK, 0.16)); g.fillRect(wx0, H - 16, wx1 - wx0, 16);
  // eaves shadow
  const es = L.S.roofKind === 'gable' || L.S.roofKind === 'gambrel' || L.S.roofKind === 'vault' ? 0 : L.eY - wy0;
  g.fillStyle = lin(g, 0, wy0 + es, 0, wy0 + es + 14, 0, rgba(DARK, 0.38), 1, rgba(DARK, 0)); g.fillRect(wx0, wy0, wx1 - wx0, es + 14);
  g.restore();
  // corner boards / quoins
  if (wt === 'clap' || wt === 'boards' || wt === 'stripe' || wt === 'panel') {
    for (const [px, k] of [[wx0, 0.15], [wx1 - 4, -0.2]]) { rr(g, px, wy0, 4, H - wy0, 0.8); fill(g, sh(C.trim, k)); ink(g, sh(C.trim, -0.45), 0.6); }
  }
  if (wt === 'stone' || wt === 'cafe') {
    for (let yy = wy0 + 2, i = 0; yy < H - L.plinth - 3; yy += 7, i++) {
      for (const [px, s] of [[wx0, 1], [wx1, -1]]) {
        const qw = i % 2 ? 7 : 10;
        rr(g, s > 0 ? px : px - qw, yy, qw, 6.2, 1); fill(g, sh(wt === 'stone' ? C.wall : '#e9dfcf', s > 0 ? 0.12 : -0.12)); ink(g, rgba(DARK, 0.25), 0.5);
      }
    }
  }
  if (wt === 'logs') {
    for (const px of [wx0, wx1]) for (let yy = H - 8; yy > wy0 - 4; yy -= 7.4) {
      circ(g, px, yy + 4, 4.2); g.fillStyle = rad(g, px - 1, yy + 3, 0, 4.4, 0, '#f0d6a8', 0.6, '#d6b07a', 1, '#9a7148'); g.fill(); ink(g, '#7a5532', 0.7);
      circ(g, px, yy + 4, 2.2); ink(g, rgba('#9a7148', 0.7), 0.5);
    }
  }
  rr(g, wx0, wy0, wx1 - wx0, H - wy0, 1.5); ink(g, sh(C.wall, -0.5), 1.2);
  // plinth
  g.save();
  rr(g, wx0 - 1.5, H - L.plinth, wx1 - wx0 + 3, L.plinth, 1.5); g.clip();
  texStone(g, wx0 - 2, H - L.plinth, wx1 - wx0 + 4, L.plinth, st === 'hall' ? '#d8d2c6' : '#b9b1a6', r, L.plinth / 1.6);
  g.fillStyle = lin(g, 0, H - L.plinth, 0, H, 0, 'rgba(255,255,255,0.1)', 1, rgba(DARK, 0.25)); g.fillRect(wx0 - 2, H - L.plinth, wx1 - wx0 + 4, L.plinth);
  g.restore();
  rr(g, wx0 - 1.5, H - L.plinth, wx1 - wx0 + 3, L.plinth, 1.5); ink(g, '#7c7368', 0.9);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(wx0, H - L.plinth + 0.5, wx1 - wx0, 0.7);

  // style features
  if (st === 'hall') paintHallFront(g, L, C, r, lit);
  if (st === 'arcade') {
    // neon trim lines
    for (const yy of [wy0 + 3, H - L.plinth - 3]) { rr(g, wx0 + 1, yy - 1, wx1 - wx0 - 2, 2.2, 1); fill(g, sh(C.trim, 0.1)); }
  }
  // windows
  for (const w2 of L.wins) {
    const o = {
      trim: st === 'cottage' || st === 'hut' ? sh(C.trim, 0.1) : st === 'cafe' ? sh(C.trim, 0.05) : C.trim,
      lit, curtain: st === 'barn' ? null : L.v.curtain, arch: w2.arch, round: w2.round, mull: w2.mull,
      shutter: st === 'cottage' ? L.v.shutter : null, box: st === 'cottage' || st === 'hut' || st === 'cafe' ? L.v.flowers : null,
      boxColor: st === 'cafe' ? '#6e4630' : st === 'hut' ? '#9a7148' : sh(L.v.shutter, -0.1),
    };
    if (st === 'arcade') { o.trim = '#7d58b8'; o.frame = 3; o.curtain = null; }
    if (st === 'barn') { o.trim = C.trim; o.mull = 'cross'; }
    if (st === 'hut') { o.trim = '#9a7148'; o.mull = 'cross'; }
    if (st === 'shop' || st === 'boutique') { o.curtain = st === 'boutique' ? L.v.curtain : null; o.interior = false; }
    paintWindow(g, w2.cx, w2.y, w2.w, w2.h, o, r);
    if (st === 'arcade') paintScreenGlass(g, w2, lit, r);
    if (st === 'shop') paintShopGoods(g, w2, lit, r);
    if (st === 'boutique') paintBoutiqueDisplay(g, w2, L, lit, r);
    if (st === 'cafe') paintCafeCurtain(g, w2, L, r);
  }
  // awning
  if (L.awning) paintAwning(g, wx0 + 3, wx1 - 3, L.awning.y, L.awning.dep, C.roof, st === 'boutique' ? '#fff8f2' : '#fbf3e4', r, true);
  if (st === 'cafe') for (const w2 of L.wins) paintAwning(g, w2.cx - w2.w / 2 - 5, w2.cx + w2.w / 2 + 5, w2.y - 8, 8, C.roof, '#fbf1de', r, true);
  // door
  const dk = { cottage: 'plank', shop: 'glass', hall: 'double', cafe: 'glass', arcade: 'slide', boutique: 'panel', barn: 'barn', hut: 'plank' }[st];
  paintDoor(g, L.door, { col: C.door, trim: st === 'arcade' ? '#ffd35c' : st === 'barn' ? C.trim : st === 'hut' ? '#9a7148' : st === 'cottage' ? sh(C.trim, 0.1) : C.trim, kind: dk, arch: st === 'cottage' || st === 'cafe' || st === 'hut' || st === 'boutique', lit, window: st === 'cottage', step: st !== 'hall' && st !== 'barn', mat: st === 'cottage' || st === 'boutique' || st === 'cafe' ? L.v.mat : null }, r);
  if (st === 'hall') paintHallSteps(g, L);
  // wall lantern beside the door (not on shop/boutique where the awning is)
  if (st === 'cottage' || st === 'hut' || st === 'cafe' || st === 'barn') {
    const lx = L.v.lantern < 0 ? L.door.x - 8 : L.door.x + L.door.w + 8;
    paintLantern(g, lx, L.door.y + 6, lit);
  }
  if (st === 'arcade') paintArcadeFront(g, L, C, r, lit);
  // decorations at the foot of the walls
  paintHouseDeco(g, L, C, r, lit);
  // sign bracket (only when a sign hangs from it)
  if (!L.hasSign) return;
  const A = L.signA;
  g.strokeStyle = '#3e3238'; g.lineWidth = 1.4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(A.bx, A.y); g.lineTo(A.x + A.s * 3, A.y); g.stroke();
  g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(A.bx, A.y + 6); g.quadraticCurveTo(A.bx + A.s * 6, A.y + 1, A.x - A.s * 3, A.y); g.stroke();
  circ(g, A.x + A.s * 3, A.y, 1.2); fill(g, '#3e3238');
  rr(g, A.bx - 1.5, A.y - 2, 3, 10, 1); fill(g, '#3e3238');
}
function paintScreenGlass(g, w2, lit, r) {
  const rr2 = w2.w / 2 - 1;
  g.save(); ell(g, w2.cx, w2.y + w2.h / 2, rr2, rr2); g.clip();
  const cols = ['#ff7fb0', '#ffd35c', '#7fe0f0', '#9dff8a'];
  g.fillStyle = lit ? '#3a2a6a' : '#4b3d7a'; g.fillRect(w2.cx - rr2, w2.y, rr2 * 2, w2.h);
  for (let i = 0; i < 7; i++) { g.fillStyle = rgba(pick(r, cols), lit ? 0.95 : 0.7); g.fillRect(w2.cx - rr2 + r() * rr2 * 1.6, w2.y + 2 + r() * (w2.h - 5), 2.2, 2.2); }
  g.fillStyle = 'rgba(255,255,255,0.35)'; ell(g, w2.cx - rr2 * 0.3, w2.y + w2.h * 0.3, rr2 * 0.5, rr2 * 0.25); g.fill();
  g.restore();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; circ(g, w2.cx + Math.cos(a) * (rr2 + 2.2), w2.y + w2.h / 2 + Math.sin(a) * (rr2 + 2.2), 0.7); fill(g, '#e9d8ff'); }
}
function paintShopGoods(g, w2, lit, r) {
  const x = w2.cx - w2.w / 2, y = w2.y, w = w2.w, h = w2.h;
  g.save(); rr(g, x, y, w, h, 1); g.clip();
  for (let s = 0; s < 2; s++) {
    const sy = y + h * (0.48 + s * 0.38);
    g.fillStyle = 'rgba(120,80,50,0.65)'; g.fillRect(x, sy, w, 1.6);
    let xx = x + 2;
    while (xx < x + w - 4) {
      const kind = r(), cw = 3 + r() * 3, chh = 4 + r() * 5;
      const c = pick(r, ['#e86a5a', '#f3c454', '#7fbf6a', '#f0a3c0', '#8ec5e8', '#e9e2d0', '#c98a4e']);
      if (kind < 0.4) { rr(g, xx, sy - chh, cw, chh, 1); fill(g, rgba(c, lit ? 0.75 : 0.85)); rr(g, xx + 0.5, sy - chh - 1.4, cw - 1, 1.6, 0.5); fill(g, 'rgba(240,230,210,0.8)'); }
      else if (kind < 0.7) { circ(g, xx + cw / 2, sy - cw / 2, cw / 2); fill(g, rgba(c, 0.85)); }
      else { rr(g, xx, sy - chh * 0.7, cw + 1, chh * 0.7, 0.6); fill(g, rgba(c, 0.8)); }
      xx += cw + 1.2;
    }
  }
  g.restore();
}
function paintBoutiqueDisplay(g, w2, L, lit, r) {
  const x = w2.cx - w2.w / 2, y = w2.y, w = w2.w, h = w2.h;
  g.save(); shapeOpening(g, x, y, w, h, w2.arch ? w / 2 : 0); g.clip();
  const n = w > 36 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const mx = x + (w * (i + 0.5)) / n, base = y + h - 2;
    const dc = pick(r, ['#ff8fb0', '#8fc7ff', '#ffd36b', '#b79cf0', '#f4f1ea']);
    g.fillStyle = 'rgba(80,60,80,0.4)'; g.fillRect(mx - 0.6, base - h * 0.35, 1.2, h * 0.35);
    P(g, [mx - 3, base - h * 0.62, mx + 3, base - h * 0.62, mx + 6.5, base - h * 0.2, mx - 6.5, base - h * 0.2]); fill(g, rgba(dc, 0.9));
    g.fillStyle = rgba(sh(dc, -0.3), 0.8); g.fillRect(mx - 3, base - h * 0.5, 6, 1);
    circ(g, mx, base - h * 0.7, 2.4); fill(g, 'rgba(240,230,220,0.9)');
  }
  g.restore();
}
function paintCafeCurtain(g, w2, L, r) {
  const x = w2.cx - w2.w / 2, w = w2.w, yy = w2.y + w2.h * 0.55;
  g.fillStyle = '#7a5a46'; g.fillRect(x - 1, yy - 0.8, w + 2, 1.2);
  g.save(); rr(g, x, yy, w, w2.h * 0.45, 0); g.clip();
  g.fillStyle = '#fbf6ee'; g.fillRect(x, yy, w, w2.h);
  g.fillStyle = 'rgba(214,90,80,0.45)';
  for (let i = 0; i < w; i += 3) g.fillRect(x + i, yy, 1.5, w2.h);
  for (let j = 0; j < w2.h; j += 3) g.fillRect(x, yy + j, w, 1.5);
  g.restore();
  g.beginPath(); g.moveTo(x, yy + w2.h * 0.45);
  for (let i = 0; i <= 6; i++) g.lineTo(x + (w * i) / 6, yy + w2.h * 0.45 + (i % 2 ? 1 : 0));
  ink(g, 'rgba(160,70,60,0.5)', 0.5);
}
function paintHallFront(g, L, C, r, lit) {
  const { H, wy0, door } = L;
  // columns flanking the door
  for (const cx of [door.x - 11, door.x + door.w + 11]) {
    const top = wy0 + 6, bot = H - L.plinth;
    rr(g, cx - 5, top, 10, bot - top, 1);
    g.fillStyle = lin(g, cx - 5, 0, cx + 5, 0, 0, '#ffffff', 0.35, '#f1ece2', 0.7, '#d9d2c4', 1, '#b9b1a2'); g.fill(); ink(g, '#9b9384', 0.8);
    g.fillStyle = 'rgba(150,140,125,0.35)'; for (let k = -3; k <= 3; k += 2) g.fillRect(cx + k, top + 3, 0.6, bot - top - 6);
    rr(g, cx - 7, top - 1, 14, 4, 1); fill(g, '#f7f3ea'); ink(g, '#9b9384', 0.7);
    rr(g, cx - 7, bot - 4, 14, 4, 1); fill(g, '#e6e0d3'); ink(g, '#9b9384', 0.7);
  }
  // banners between columns and windows
  for (const s of [-1, 1]) {
    const bx = s < 0 ? door.x - 24 : door.x + door.w + 24;
    if (bx < L.wx0 + 8 || bx > L.wx1 - 8) continue;
    const by = wy0 + 12, bh = L.wh * 0.42;
    g.fillStyle = '#6b5a4a'; g.fillRect(bx - 5, by - 1, 10, 1.4);
    P(g, [bx - 4, by, bx + 4, by, bx + 4, by + bh, bx, by + bh - 4, bx - 4, by + bh]);
    g.fillStyle = side(g, bx - 4, bx + 4, C.roof, 0.15); g.fill(); ink(g, sh(C.roof, -0.45), 0.7);
    g.fillStyle = '#f6d36b'; g.fillRect(bx - 4, by + 2, 8, 0.9); g.fillRect(bx - 4, by + bh - 7, 8, 0.9);
    star(g, bx, by + bh * 0.4, 2.2, '#f6d36b');
  }
}
function paintHallSteps(g, L) {
  const { door, H } = L;
  for (let i = 0; i < 3; i++) {
    const sw = door.w + 26 + i * 10, sx = door.x + door.w / 2 - sw / 2, sy = H - 6 + i * 3;
    rr(g, sx + 2, sy + 1.5, sw, 3.6, 1); fill(g, sha(0.2));
    rr(g, sx, sy, sw, 3.6, 1);
    g.fillStyle = lin(g, 0, sy, 0, sy + 3.6, 0, '#f3efe6', 1, '#c9c1b2'); g.fill(); ink(g, '#9b9384', 0.7);
  }
}
function paintArcadeFront(g, L, C, r, lit) {
  // capsule toy machine beside the door
  const x = L.v.lantern < 0 ? L.door.x - 14 : L.door.x + L.door.w + 14, y = L.H - 1;
  gshadow(g, x + 2, y, 8, 2.6, 0.3);
  rr(g, x - 5, y - 10, 10, 10, 1.5); g.fillStyle = side(g, x - 5, x + 5, '#e5484d'); g.fill(); ink(g, '#8a2a30', 0.8);
  circ(g, x, y - 15, 6); g.fillStyle = 'rgba(220,240,255,0.75)'; g.fill(); ink(g, '#8a7aa0', 0.8);
  for (let i = 0; i < 6; i++) { circ(g, x - 3 + r() * 6, y - 13 - r() * 5, 1.4); fill(g, pick(r, ['#ffd35c', '#7fe0f0', '#ff8fb8', '#9dff8a'])); }
  circ(g, x - 2, y - 18, 1.6); fill(g, 'rgba(255,255,255,0.7)');
  circ(g, x, y - 5, 1.6); fill(g, '#f6d36b');
}
function paintHouseDeco(g, L, C, r, lit) {
  const { st, wx0, wx1, H, door } = L;
  const base = H + 1;
  const green = st === 'hut' ? '#79a64e' : '#6faa4f';
  const fl = L.v.flowers;
  if (st === 'cottage' || st === 'boutique' || st === 'hall' || st === 'cafe') {
    paintBush(g, wx0 + 4, base, 7 + L.v.deco * 2, green, r, st === 'hall' ? null : fl);
    paintBush(g, wx1 - 4, base, 6.5 + L.v.deco2 * 2, sh(green, 0.05), r, st === 'hall' ? null : fl);
  }
  if (L.v.ivy && (st === 'cottage' || st === 'hut' || st === 'cafe')) paintIvy(g, L.v.ivy < 0 ? wx0 + 3 : wx1 - 3, L.eY + 2, H - 4, r, 1);
  if (st === 'cottage') {
    // potted plant on the step side
    const px = L.v.lantern < 0 ? door.x + door.w + 9 : door.x - 9;
    paintPot(g, px, H + 1, 4.2, '#c9774e', r, fl[0]);
  }
  if (st === 'shop') {
    // produce crates under the display windows
    for (const w2 of L.wins) {
      const cx = w2.cx, n = w2.w > 40 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const bx = cx + (n === 2 ? (i ? 9 : -9) : 0);
        paintCrateFront(g, bx, base, 15, 8, '#c79358', r, pick(r, ['#e5534b', '#f3b23c', '#7fbf4e', '#9b5fc0']));
      }
    }
    // broom leaning
    const bx = L.v.lantern < 0 ? door.x - 6 : door.x + door.w + 6;
    g.strokeStyle = '#a67848'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(bx, H - 3); g.lineTo(bx + L.v.lantern * 3, L.door.y + 6); g.stroke();
    P(g, [bx - 3, H, bx + 3, H, bx + 1.5, H - 7, bx - 1.5, H - 7]); fill(g, '#e2c070');
  }
  if (st === 'cafe') {
    // chalkboard easel
    const ex = L.v.lantern < 0 ? door.x + door.w + 14 : door.x - 14;
    gshadow(g, ex + 2, base + 1, 8, 2.5, 0.28);
    g.strokeStyle = '#7a5032'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(ex - 6, base); g.lineTo(ex - 3, base - 20); g.moveTo(ex + 6, base); g.lineTo(ex + 3, base - 20); g.stroke();
    rr(g, ex - 7, base - 20, 14, 14, 1.2); fill(g, '#8a5a3a');
    rr(g, ex - 5.8, base - 18.8, 11.6, 11.6, 0.8); fill(g, '#3d4a44');
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.6;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(ex - 4, base - 16 + i * 3.2); g.lineTo(ex + (1 + r() * 3), base - 16 + i * 3.2); g.stroke(); }
    circ(g, ex + 3, base - 9.5, 1); fill(g, '#ffb3c6');
    // herb pots
    paintPot(g, L.v.lantern < 0 ? door.x - 7 : door.x + door.w + 7, base, 3.6, '#c9774e', r, null);
  }
  if (st === 'boutique') {
    for (const s of [-1, 1]) {
      const px = s < 0 ? door.x - 8 : door.x + door.w + 8;
      gshadow(g, px + 2, base, 7, 2.4, 0.3);
      rr(g, px - 4.5, base - 8, 9, 8, 1.5); g.fillStyle = side(g, px - 4.5, px + 4.5, '#f4eee6'); g.fill(); ink(g, '#a99c90', 0.8);
      g.fillStyle = '#c9a24a'; g.fillRect(px - 4.5, base - 6.5, 9, 0.9);
      g.strokeStyle = '#7a5a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, base - 8); g.lineTo(px, base - 13); g.stroke();
      circ(g, px, base - 18, 6); g.fillStyle = rad(g, px - 2, base - 20, 0, 7, 0, '#9fd47a', 0.6, '#64a64a', 1, '#3f7a36'); g.fill();
      for (let i = 0; i < 8; i++) { circ(g, px + (r() - 0.5) * 9, base - 18 + (r() - 0.5) * 9, 0.7); fill(g, rgba('#d7f2b0', 0.6)); }
    }
  }
  if (st === 'barn') {
    // hay bales + milk can
    const s = L.v.lantern < 0 ? 1 : -1;
    const hx = s > 0 ? door.x + door.w + 16 : door.x - 16;
    paintHayBale(g, hx, base, 18, 11, r);
    paintHayBale(g, hx + s * 6, base - 9, 15, 9, r);
    const mx = s > 0 ? door.x - 10 : door.x + door.w + 10;
    gshadow(g, mx + 2, base, 5, 2, 0.3);
    rr(g, mx - 3.5, base - 11, 7, 11, 2); g.fillStyle = side(g, mx - 3.5, mx + 3.5, '#c9d2d6'); g.fill(); ink(g, '#7c868c', 0.8);
    rr(g, mx - 2.2, base - 14, 4.4, 3.4, 1); fill(g, '#b8c2c8'); ink(g, '#7c868c', 0.6);
    g.fillStyle = '#7c868c'; g.fillRect(mx - 3.5, base - 7, 7, 0.8);
  }
  if (st === 'hut') {
    // fishing net draped on the wall + paddle
    const s = L.v.lantern < 0 ? 1 : -1;
    const nx0 = s > 0 ? door.x + door.w + 6 : L.wx0 + 6, nx1 = s > 0 ? L.wx1 - 6 : door.x - 6;
    if (nx1 - nx0 > 14 && !L.wins.some((w2) => w2.cx > nx0 && w2.cx < nx1)) {
      const ny0 = L.eY + 6, ny1 = H - 8;
      g.strokeStyle = 'rgba(90,70,50,0.75)'; g.lineWidth = 0.6;
      for (let xx = nx0; xx <= nx1; xx += 4) { g.beginPath(); g.moveTo(xx, ny0); g.quadraticCurveTo(xx + 2, (ny0 + ny1) / 2, xx + 4 * Math.sign(s), ny1); g.stroke(); }
      for (let yy = ny0; yy <= ny1; yy += 4) { g.beginPath(); g.moveTo(nx0, yy); g.quadraticCurveTo((nx0 + nx1) / 2, yy + 3, nx1, yy); g.stroke(); }
      circ(g, (nx0 + nx1) / 2, ny0 + (ny1 - ny0) * 0.6, 2.4); fill(g, '#e8604c'); circ(g, (nx0 + nx1) / 2 - 0.7, ny0 + (ny1 - ny0) * 0.6 - 0.7, 0.8); fill(g, '#ffd0c4');
    }
    const px = s > 0 ? door.x - 7 : door.x + door.w + 7;
    g.save(); g.translate(px, H - 1); g.rotate(-s * 0.12);
    rr(g, -1, -34, 2, 26, 1); fill(g, '#a67848');
    ell(g, 0, -6, 3.6, 7); g.fillStyle = side(g, -3.6, 3.6, '#c99560'); g.fill(); ink(g, '#7a5532', 0.8);
    g.restore();
    // shell string
    const sx = L.signA.bx + (L.signA.s < 0 ? 8 : -8);
    for (let i = 0; i < 4; i++) { circ(g, sx, L.eY + 6 + i * 4, 1.3); fill(g, pick(r, ['#ffe0d0', '#fff4e4', '#ffc9b8'])); }
  }
}
function paintPot(g, x, y, s, c, r, flower) {
  gshadow(g, x + 1.5, y, s * 1.4, s * 0.5, 0.3);
  P(g, [x - s, y - s * 1.6, x + s, y - s * 1.6, x + s * 0.75, y, x - s * 0.75, y]);
  g.fillStyle = side(g, x - s, x + s, c, 0.16); g.fill(); ink(g, sh(c, -0.45), 0.8);
  rr(g, x - s - 0.8, y - s * 1.9, s * 2 + 1.6, s * 0.6, 0.8); fill(g, sh(c, 0.1)); ink(g, sh(c, -0.45), 0.6);
  for (let i = 0; i < 6; i++) { ell(g, x + (r() - 0.5) * s * 1.6, y - s * 2.3 - r() * s * 1.4, s * 0.45, s * 0.32); fill(g, pick(r, ['#5f9e4a', '#73b155', '#86c062'])); }
  if (flower) for (let i = 0; i < 3; i++) { circ(g, x + (r() - 0.5) * s * 1.4, y - s * 2.8 - r() * s, s * 0.32); fill(g, flower); }
}
function paintCrateFront(g, x, y, w, h, c, r, fruit) {
  gshadow(g, x + 2, y, w * 0.6, 2.5, 0.3);
  if (fruit) for (let i = 0; i < w / 3.2; i++) { circ(g, x - w / 2 + 2 + r() * (w - 4), y - h - 0.5 - r() * 1.5, 1.9); g.fillStyle = rad(g, 0, 0, 0, 1, 0, fruit, 1, fruit); fill(g, jit(fruit, r, 0.1)); }
  rr(g, x - w / 2, y - h, w, h, 1); g.fillStyle = side(g, x - w / 2, x + w / 2, c, 0.14); g.fill(); ink(g, sh(c, -0.45), 0.8);
  g.fillStyle = rgba(sh(c, -0.45), 0.6); g.fillRect(x - w / 2, y - h / 2 - 0.4, w, 0.8);
  g.fillStyle = 'rgba(255,240,220,0.35)'; g.fillRect(x - w / 2 + 1, y - h + 0.8, w - 2, 0.6);
}
function paintHayBale(g, x, y, w, h, r) {
  gshadow(g, x + 2, y, w * 0.6, 2.8, 0.3);
  rr(g, x - w / 2, y - h, w, h, 3);
  g.fillStyle = lin(g, 0, y - h, 0, y, 0, '#f3d98a', 0.5, '#e2bf62', 1, '#b8913e'); g.fill(); ink(g, '#94722e', 0.8);
  g.strokeStyle = 'rgba(150,110,40,0.5)'; g.lineWidth = 0.5;
  for (let i = 0; i < w; i += 1.6) { g.beginPath(); g.moveTo(x - w / 2 + i, y - h + 1 + r()); g.lineTo(x - w / 2 + i + (r() - 0.5) * 2, y - 1 - r()); g.stroke(); }
  g.fillStyle = '#a46a3a'; g.fillRect(x - w * 0.25, y - h, 1, h); g.fillRect(x + w * 0.2, y - h, 1, h);
}

function paintHouseRoof(g, L, C) {
  const { W, H, st } = L;
  const r = mulberry(L.seed * 11 + 5);
  const k = L.S.roofKind, tex = L.S.tex, rc = C.roof;
  if (k === 'side') {
    const x0 = -3, x1 = W + 3, eY = L.eY, rY = L.ridgeY, bY = L.backY, ins = 6;
    // back slope sliver
    P(g, [x0 + ins + 1, rY, x0 + ins + 5, bY, x1 - ins - 5, bY, x1 - ins - 1, rY]); g.fillStyle = lin(g, 0, bY, 0, rY, 0, sh(rc, -0.02), 1, sh(rc, -0.28)); g.fill(); ink(g, sh(rc, -0.5), 1);
    // soft shadow of the roof on the wall + fascia board under the eave
    blur(g, (q) => { q.beginPath(); q.moveTo(x0 + 4, eY - 2); q.lineTo(x1 + 2, eY - 2); q.lineTo(x1 + 4, eY + 8); q.quadraticCurveTo(W / 2, eY + 11, x0 + 6, eY + 8); q.closePath(); }, sha(0.5), 4);
    g.beginPath(); g.moveTo(x0 - 1, eY - 1); g.quadraticCurveTo(W / 2, eY + 1.5, x1 + 1, eY - 1); g.lineTo(x1 + 1, eY + 3.2); g.quadraticCurveTo(W / 2, eY + 5.7, x0 - 1, eY + 3.2); g.closePath();
    g.fillStyle = lin(g, 0, eY - 1, 0, eY + 4, 0, sh(C.trim, 0.1), 1, sh(C.trim, -0.35)); g.fill(); ink(g, sh(C.trim, -0.55), 0.8);
    // front plane, flaring out towards the eave (reads as a pitched roof, not a box)
    const front = (q) => { q.beginPath(); q.moveTo(x0 + ins, rY); q.lineTo(x1 - ins, rY); q.lineTo(x1 + 1, eY + 1); q.quadraticCurveTo(W / 2, eY + 3.5, x0 - 1, eY + 1); q.closePath(); };
    g.save(); front(g); g.clip(); roofRows(g, tex, x0 - 4, rY, x1 + 4, eY + 5, rc, r, { moss: 0.7 });
    roofLight(g, x0, rY, x1, eY + 4, rc, r);
    g.restore();
    front(g); ink(g, sh(rc, -0.5), 1.2);
    // verge boards at the gable ends
    for (const [a, b] of [[x0 + ins, x0 - 1], [x1 - ins, x1 + 1]]) { g.lineCap = 'round'; g.strokeStyle = sh(C.trim, -0.4); g.lineWidth = 3.4; g.beginPath(); g.moveTo(a, rY); g.lineTo(b, eY + 1); g.stroke(); g.strokeStyle = sh(C.trim, 0.08); g.lineWidth = 2; g.beginPath(); g.moveTo(a, rY); g.lineTo(b, eY + 1); g.stroke(); }
    // ridge cap
    ridgeCap(g, x0 + ins + 1, x1 - ins - 1, rY, rc);
    if (L.dormer) paintDormer(g, L, C, r);
  } else if (k === 'hip') {
    const x0 = -3, x1 = W + 3, eY = L.eY, rY = L.ridgeY;
    blur(g, (q) => P(q, [x0 + 4, eY - 2, x1 + 2, eY - 2, x1 + 4, eY + 8, x0 + 6, eY + 8]), sha(0.45), 4);
    const left = [L.rx0, rY, x0, eY, x0 + 1, L.hipBY], right = [L.rx1, rY, x1 - 1, L.hipBY, x1, eY];
    for (const [pts, sd] of [[left, 0.12], [right, -0.24]]) {
      g.save(); P(g, pts); g.clip(); roofRows(g, tex, x0 - 4, rY - 4, x1 + 4, eY + 4, rc, r, { moss: 0.3 }); g.restore();
      P(g, pts); fill(g, sd > 0 ? `rgba(255,248,230,${sd})` : rgba(DARK, -sd)); ink(g, sh(rc, -0.5), 1);
    }
    const front = [L.rx0, rY, L.rx1, rY, x1, eY, x0, eY];
    g.save(); P(g, front); g.clip(); roofRows(g, tex, x0 - 4, rY, x1 + 4, eY + 4, rc, r, { moss: 0.5 });
    roofLight(g, x0, rY, x1, eY + 3, rc, r);
    g.restore();
    P(g, front); ink(g, sh(rc, -0.5), 1.2);
    // hip caps
    for (const [ax, ay, bx2, by2] of [[L.rx0, rY, x0, eY], [L.rx1, rY, x1, eY]]) {
      g.lineCap = 'round'; g.strokeStyle = sh(rc, -0.4); g.lineWidth = 3.6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx2, by2); g.stroke();
      g.strokeStyle = sh(rc, 0.12); g.lineWidth = 2.2; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx2, by2); g.stroke();
    }
    ridgeCap(g, L.rx0, L.rx1, rY, rc);
    // fascia
    rr(g, x0, eY - 1, x1 - x0, 3, 1); fill(g, sh(C.trim, -0.05));
    if (st === 'hall') paintHallRoofParts(g, L, C, r);
  } else if (k === 'gable' || k === 'gambrel') {
    const pr = L.prof, D = L.D;
    // tympanum (front gable wall)
    const tym = [L.wx0, L.wy0 + 1];
    for (const p of pr) tym.push(clamp(p[0], L.wx0, L.wx1), p[1] + 3);
    tym.push(L.wx1, L.wy0 + 1);
    g.save(); P(g, tym); g.clip();
    if (st === 'barn') texBoards(g, L.wx0, L.apexY, L.wx1 - L.wx0, L.wy0 - L.apexY + 4, C.wall, r);
    else texPlaster(g, L.wx0, L.apexY, L.wx1 - L.wx0, L.wy0 - L.apexY + 4, C.wall, r);
    g.fillStyle = lin(g, L.wx0, 0, L.wx1, 0, 0, 'rgba(255,250,236,0.14)', 0.5, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.2)); g.fillRect(L.wx0, L.apexY, L.wx1 - L.wx0, L.wy0 - L.apexY + 4);
    // shadow under the barge boards
    g.lineJoin = 'round';
    g.strokeStyle = rgba(DARK, 0.3); g.lineWidth = 9; g.beginPath(); pr.forEach((p, i) => (i ? g.lineTo(p[0], p[1] + 5) : g.moveTo(p[0], p[1] + 5))); g.stroke();
    g.restore();
    P(g, tym); ink(g, sh(C.wall, -0.5), 1);
    // belt course between wall and gable
    rr(g, L.wx0 - 1, L.wy0 - 1, L.wx1 - L.wx0 + 2, 3.5, 1); fill(g, sh(C.trim, st === 'barn' ? 0 : 0.05)); ink(g, sh(C.trim, -0.45), 0.7);
    if (st === 'cafe') {
      const ox = W / 2, oy = (L.apexY + L.wy0) / 2 + 3, orr = Math.max(4, Math.min((L.wy0 - L.apexY) * 0.28, 12));
      paintWindow(g, ox, oy - orr, orr * 2, orr * 2, { round: true, trim: sh(C.trim, 0.05), lit: L._lit, mull: 'cross', interior: false }, r);
    }
    if (st === 'barn') {
      const hw = Math.round(clamp(W * 0.13, 14, 30)), hh = Math.round(hw * 1.05), hx = W / 2 - hw / 2, hy = L.wy0 - hh - 3;
      rr(g, hx - 2.5, hy - 2.5, hw + 5, hh + 5, 1); fill(g, C.trim); ink(g, sh(C.trim, -0.45), 0.8);
      rr(g, hx, hy, hw, hh, 0.5); fill(g, '#3a2a28');
      for (let i = 0; i < 14; i++) { g.strokeStyle = pick(r, ['#f3d98a', '#e2bf62', '#c9a04a']); g.lineWidth = 0.8; const sx = hx + 1 + r() * (hw - 2); g.beginPath(); g.moveTo(sx, hy + hh); g.lineTo(sx + (r() - 0.5) * 6, hy + hh * (0.35 + r() * 0.4)); g.stroke(); }
      g.strokeStyle = C.trim; g.lineWidth = 1.6; g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx + hw, hy + hh); g.moveTo(hx + hw, hy); g.lineTo(hx, hy + hh); g.globalAlpha = 0.0; g.stroke(); g.globalAlpha = 1;
      // hoist beam
      rr(g, W / 2 - 2, hy - 9, 4, 7, 1); fill(g, '#7a5532');
      g.strokeStyle = '#5a4030'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(W / 2, hy - 3); g.lineTo(W / 2, hy + 6); g.stroke();
    }
    // roof planes, left lit / right shaded
    const n = pr.length - 1, mid = n / 2;
    const shades = k === 'gable' ? [0.1, -0.22] : [0.02, 0.14, -0.14, -0.3];
    // wide soft shadow from the roof onto the ground on the right side
    for (let i = 0; i < n; i++) {
      const a = i < mid ? pr[i + 1] : pr[i], b = i < mid ? pr[i] : pr[i + 1];
      gablePlane(g, a, b, D, tex, rc, r, shades[i], { moss: 0.5 });
      const pts = [a[0], a[1], b[0], b[1], b[0], b[1] - D, a[0], a[1] - D];
      P(g, pts); ink(g, sh(rc, -0.5), 1);
    }
    // barge boards along the front edge
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = sh(C.trim, -0.45); g.lineWidth = 4.6; g.beginPath(); pr.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.strokeStyle = st === 'cafe' ? sh(C.trim, 0.08) : C.trim; g.lineWidth = 3.2; g.beginPath(); pr.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.strokeStyle = 'rgba(255,250,240,0.35)'; g.lineWidth = 0.7; g.beginPath(); pr.forEach((p, i) => (i ? g.lineTo(p[0], p[1] - 1) : g.moveTo(p[0], p[1] - 1))); g.stroke();
    // ridge cap along the depth
    const ap = pr[Math.floor(pr.length / 2)];
    g.strokeStyle = sh(rc, -0.45); g.lineWidth = 3.4; g.beginPath(); g.moveTo(ap[0], ap[1]); g.lineTo(ap[0], ap[1] - D); g.stroke();
    g.strokeStyle = sh(rc, 0.1); g.lineWidth = 2; g.beginPath(); g.moveTo(ap[0] - 0.4, ap[1]); g.lineTo(ap[0] - 0.4, ap[1] - D); g.stroke();
    if (k === 'gambrel') for (const i of [1, 3]) { const p = pr[i]; g.strokeStyle = sh(rc, -0.35); g.lineWidth = 1.6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] - D); g.stroke(); }
    if (st === 'cafe') paintStringLights(g, L, false);
  } else if (k === 'vault') {
    paintVault(g, L, C, r);
  } else if (k === 'mansard') {
    paintMansard(g, L, C, r);
  } else {
    paintThatch(g, L, C, r);
  }
  // chimney
  const c = L.chim;
  if (c) {
    if (st === 'arcade' || st === 'hut') paintPipe(g, c.x, c.top, c.base, c.w);
    else if (st === 'barn') paintVentCupola(g, c.x, c.top, c.base, c.w, C, r);
    else paintChimney(g, c.x, c.top, c.base, c.w, st === 'hall' ? '#c9c2b6' : '#b5624c', r);
  }
}
function roofLight(g, x0, y0, x1, y1, rc, r) {
  g.fillStyle = lin(g, 0, y0, 0, y1, 0, 'rgba(255,250,235,0.2)', 0.45, 'rgba(255,250,235,0)', 1, rgba(DARK, 0.16)); g.fillRect(x0 - 4, y0, x1 - x0 + 8, y1 - y0);
  g.fillStyle = lin(g, x0, 0, x1, 0, 0, 'rgba(255,250,235,0.12)', 0.55, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.18)); g.fillRect(x0 - 4, y0, x1 - x0 + 8, y1 - y0);
  for (let i = 0; i < Math.max(2, (x1 - x0) / 70); i++) {
    const cx = x0 + r() * (x1 - x0), cy = y0 + r() * (y1 - y0), rr2 = 14 + r() * 22;
    g.fillStyle = rad(g, cx, cy, 0, rr2, 0, r() < 0.6 ? 'rgba(255,248,225,0.10)' : rgba(DARK, 0.07), 1, 'rgba(0,0,0,0)');
    g.fillRect(cx - rr2, cy - rr2, rr2 * 2, rr2 * 2);
  }
}
function ridgeCap(g, x0, x1, y, rc) {
  rr(g, x0, y - 2.5, x1 - x0, 4.5, 2); fill(g, sh(rc, -0.3));
  for (let x = x0 + 2; x < x1 - 1; x += 5) { ell(g, x + 2, y - 0.8, 2.8, 2.2); g.fillStyle = lin(g, 0, y - 3, 0, y + 1.5, 0, sh(rc, 0.18), 1, sh(rc, -0.2)); g.fill(); }
  g.strokeStyle = sh(rc, -0.5); g.lineWidth = 0.8; rr(g, x0, y - 2.5, x1 - x0, 4.5, 2); g.stroke();
}
function paintDormer(g, L, C, r) {
  const d = L.dormer, rc = C.roof;
  const dy1 = L.eY - (L.eY - L.ridgeY) * 0.22, dh = (L.eY - L.ridgeY) * 0.36, dy0 = dy1 - dh;
  const x0 = d.cx - d.w / 2, x1 = d.cx + d.w / 2;
  blur(g, (q) => rr(q, x0 + 2, dy0, d.w + 6, dh + 4, 2), sha(0.4), 3);
  g.save(); rr(g, x0, dy0, d.w, dh, 1); g.clip(); texPlaster(g, x0, dy0, d.w, dh, C.wall, r);
  g.fillStyle = lin(g, 0, dy0, 0, dy0 + 6, 0, rgba(DARK, 0.3), 1, rgba(DARK, 0)); g.fillRect(x0, dy0, d.w, 6); g.restore();
  rr(g, x0, dy0, d.w, dh, 1); ink(g, sh(C.wall, -0.5), 1);
  paintWindow(g, d.cx, dy0 + dh * 0.28, d.w * 0.5, dh * 0.56, { trim: sh(C.trim, 0.1), lit: L._lit, curtain: L.v.curtain, mull: 'cross', sill: true }, r);
  // little gable roof
  const apex = dy0 - d.w * 0.32, D2 = Math.max(6, apex - L.ridgeY + 2);
  const A = [d.cx, apex], Lp = [x0 - 3, dy0 + 2], Rp = [x1 + 3, dy0 + 2];
  gablePlane(g, A, Lp, D2, L.S.tex, rc, r, 0.12, { moss: 0 });
  P(g, [A[0], A[1], Lp[0], Lp[1], Lp[0], Lp[1] - D2, A[0], A[1] - D2]); ink(g, sh(rc, -0.5), 0.9);
  gablePlane(g, A, Rp, D2, L.S.tex, rc, r, -0.2, { moss: 0 });
  P(g, [A[0], A[1], Rp[0], Rp[1], Rp[0], Rp[1] - D2, A[0], A[1] - D2]); ink(g, sh(rc, -0.5), 0.9);
  g.lineCap = 'round'; g.strokeStyle = sh(C.trim, 0.1); g.lineWidth = 2;
  g.beginPath(); g.moveTo(Lp[0], Lp[1]); g.lineTo(A[0], A[1]); g.lineTo(Rp[0], Rp[1]); g.stroke();
}
function paintHallRoofParts(g, L, C, r) {
  const p = L.ped, rc = C.roof, cx = L.W / 2;
  // pediment
  const A = [cx, p.apex], Lp = [p.x0 - 4, L.eY + 1], Rp = [p.x1 + 4, L.eY + 1];
  const tym = [p.x0, L.eY + 1, cx, p.apex + 4, p.x1, L.eY + 1];
  blur(g, (q) => P(q, [p.x0, L.eY, cx, p.apex, p.x1 + 6, L.eY + 6]), sha(0.35), 4);
  P(g, tym); g.fillStyle = lin(g, p.x0, 0, p.x1, 0, 0, '#fbf8f2', 1, '#d8d1c3'); g.fill(); ink(g, '#9b9384', 0.8);
  gablePlane(g, A, Lp, p.D, 'slate', rc, r, 0.12, { moss: 0 });
  gablePlane(g, A, Rp, p.D, 'slate', rc, r, -0.2, { moss: 0 });
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#a69e8f'; g.lineWidth = 4; g.beginPath(); g.moveTo(Lp[0], Lp[1]); g.lineTo(A[0], A[1]); g.lineTo(Rp[0], Rp[1]); g.stroke();
  g.strokeStyle = '#f7f3ea'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(Lp[0], Lp[1]); g.lineTo(A[0], A[1]); g.lineTo(Rp[0], Rp[1]); g.stroke();
  rr(g, p.x0 - 4, L.eY - 0.5, p.x1 - p.x0 + 8, 3.5, 1); fill(g, '#f1ece2'); ink(g, '#a69e8f', 0.7);
  // clock in the tympanum
  const cy = (p.apex + L.eY) / 2 + 3, cr = Math.max(4, (L.eY - p.apex) * 0.3);
  circ(g, cx, cy, cr + 1.6); fill(g, '#c9a24a'); circ(g, cx, cy, cr); fill(g, '#fffaf0'); ink(g, '#8a7040', 0.6);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.fillStyle = '#5a4a40'; g.fillRect(cx + Math.cos(a) * cr * 0.78 - 0.4, cy + Math.sin(a) * cr * 0.78 - 0.4, 0.8, 0.8); }
  line(g, cx, cy, cx, cy - cr * 0.65, '#3e3238', 0.9); line(g, cx, cy, cx + cr * 0.45, cy + cr * 0.1, '#3e3238', 0.9);
  // cupola with bell
  const c = L.cupola, w = c.w, base = c.base, bh = w * 0.95;
  blur(g, (q) => rr(q, cx - w / 2 + 3, base - bh, w + 6, bh + 3, 2), sha(0.4), 3);
  rr(g, cx - w / 2 - 2, base - 3, w + 4, 4, 1); fill(g, '#e6e0d3'); ink(g, '#9b9384', 0.7);
  rr(g, cx - w / 2, base - bh, w, bh - 2, 1); g.fillStyle = side(g, cx - w / 2, cx + w / 2, '#f4f0e8'); g.fill(); ink(g, '#9b9384', 0.8);
  shapeOpening(g, cx - w * 0.28, base - bh + 3, w * 0.56, bh - 7, w * 0.28); fill(g, '#463a4a');
  P(g, [cx - 3.2, base - 5, cx + 3.2, base - 5, cx + 2.2, base - bh * 0.62, cx - 2.2, base - bh * 0.62]); g.fillStyle = side(g, cx - 3, cx + 3, '#e2b44c'); g.fill(); ink(g, '#8a6420', 0.6);
  // dome
  g.beginPath(); g.moveTo(cx - w / 2 - 3, base - bh + 1); g.quadraticCurveTo(cx - w / 2, base - bh - w * 0.75, cx, base - bh - w * 0.85); g.quadraticCurveTo(cx + w / 2, base - bh - w * 0.75, cx + w / 2 + 3, base - bh + 1); g.closePath();
  g.fillStyle = lin(g, cx - w / 2, 0, cx + w / 2, 0, 0, sh(rc, 0.25), 0.45, rc, 1, sh(rc, -0.3)); g.fill(); ink(g, sh(rc, -0.5), 0.9);
  for (let i = 1; i < 4; i++) { g.strokeStyle = rgba(sh(rc, -0.4), 0.5); g.lineWidth = 0.6; g.beginPath(); g.moveTo(cx - w / 2 + (w * i) / 4 - 2, base - bh); g.quadraticCurveTo(cx + ((i - 2) * w) / 8, base - bh - w * 0.6, cx, base - bh - w * 0.84); g.stroke(); }
  const ft = base - bh - w * 0.85;
  line(g, cx, ft, cx, ft - 16, '#5a4a52', 1);
  circ(g, cx, ft - 16.5, 1.2); fill(g, '#e2b44c');
}
function paintVault(g, L, C, r) {
  const { W } = L, eY = L.eY, D = L.D, rc = C.roof;
  // lunette (facade under the arch)
  g.save();
  g.beginPath(); g.moveTo(L.wx0, L.wy0 + 1);
  for (let x = L.wx0; x <= L.wx1; x += 2) g.lineTo(x, archY(L, x) + 3);
  g.lineTo(L.wx1, L.wy0 + 1); g.closePath(); g.clip();
  texPanel(g, L.wx0, eY - L.ah, L.wx1 - L.wx0, L.ah + 4, C.wall, r);
  g.fillStyle = lin(g, L.wx0, 0, L.wx1, 0, 0, 'rgba(255,250,236,0.12)', 1, rgba(DARK, 0.2)); g.fillRect(L.wx0, eY - L.ah, L.wx1 - L.wx0, L.ah + 4);
  g.strokeStyle = rgba(DARK, 0.3); g.lineWidth = 8; g.beginPath(); for (let x = -4; x <= W + 4; x += 2) g.lineTo(x, archY(L, x) + 5); g.stroke();
  g.restore();
  // vault surface between the front and back arches, banded by angle
  const surf = (q) => { q.beginPath(); for (let x = -4; x <= W + 4; x += 2) q.lineTo(x, archY(L, x)); for (let x = W + 4; x >= -4; x -= 2) q.lineTo(x, archY(L, x) - D); q.closePath(); };
  g.save(); surf(g); g.clip();
  const n = 12, rx = W / 2 + 4;
  for (let i = 0; i < n; i++) {
    const xa = W / 2 - rx * Math.cos((i / n) * Math.PI), xb = W / 2 - rx * Math.cos(((i + 1) / n) * Math.PI);
    const c = i % 2 ? sh(rc, 0.55) : rc;
    const lightK = Math.cos(((i + 0.5) / n) * Math.PI - 0.6);
    g.fillStyle = sh(c, lightK * 0.18 - 0.06); g.fillRect(xa, 0, xb - xa + 0.4, eY + 4);
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(xa, 0, 0.6, eY + 4);
  }
  g.fillStyle = lin(g, 0, eY - L.ah - D, 0, eY, 0, 'rgba(255,255,255,0.12)', 1, rgba(DARK, 0.1)); g.fillRect(-4, 0, W + 8, eY + 4);
  // rivet seams across
  for (let s = 0.25; s < 1; s += 0.25) { g.strokeStyle = rgba(sh(rc, -0.5), 0.35); g.lineWidth = 0.6; g.beginPath(); for (let x = -4; x <= W + 4; x += 2) g.lineTo(x, archY(L, x) - D * s); g.stroke(); }
  g.restore();
  surf(g); ink(g, sh(rc, -0.5), 1.1);
  // front arch trim
  g.lineCap = 'round';
  g.strokeStyle = sh(C.trim, -0.4); g.lineWidth = 4.4; g.beginPath(); for (let x = -4; x <= W + 4; x += 2) g.lineTo(x, archY(L, x)); g.stroke();
  g.strokeStyle = C.trim; g.lineWidth = 3; g.beginPath(); for (let x = -4; x <= W + 4; x += 2) g.lineTo(x, archY(L, x)); g.stroke();
  // marquee board
  const m = L.marq;
  blur(g, (q) => rr(q, m.x + 3, m.y + 3, m.w, m.h, 4), sha(0.4), 3);
  rr(g, m.x, m.y, m.w, m.h, 4); g.fillStyle = lin(g, 0, m.y, 0, m.y + m.h, 0, '#5d3d8f', 1, '#3e2766'); g.fill(); ink(g, '#2b1b48', 1);
  rr(g, m.x + 2.5, m.y + 2.5, m.w - 5, m.h - 5, 3); ink(g, C.trim, 1.2);
  for (const [bx, by] of L.bulbs) { circ(g, bx, by, 1.5); fill(g, '#b89a50'); }
  if (L.label) {
    g.font = `700 ${Math.round(clamp(m.h * 0.5, 7, 13))}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#2b1b48'; g.fillText(L.label, W / 2 + 0.6, m.y + m.h / 2 + 1);
    g.fillStyle = '#ffe58a'; g.fillText(L.label, W / 2, m.y + m.h / 2 + 0.4);
  } else {
    for (let i = 0; i < 3; i++) star(g, W / 2 + (i - 1) * m.h * 0.9, m.y + m.h / 2, m.h * 0.24, ['#ff8fb8', '#ffe58a', '#7fe0f0'][i]);
  }
  star(g, W / 2, m.y - 5, 5, '#ffd35c');
  g.strokeStyle = '#c99a2a'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 2.25 : 5; g.lineTo(W / 2 + Math.cos(a) * q, m.y - 5 + Math.sin(a) * q); } g.closePath(); g.stroke();
}
function paintMansard(g, L, C, r) {
  const { W } = L, eY = L.eY, cY = L.curbY, tY = L.topY, rc = C.roof;
  blur(g, (q) => P(q, [0, eY - 2, W + 2, eY - 2, W + 6, eY + 8, 2, eY + 8]), sha(0.45), 4);
  const lower = (q) => { q.beginPath(); q.moveTo(-4, eY); q.quadraticCurveTo(4, eY - (eY - cY) * 0.35, 7, cY); q.lineTo(W - 7, cY); q.quadraticCurveTo(W - 4, eY - (eY - cY) * 0.35, W + 4, eY); q.closePath(); };
  // upper (shallow, seamed metal)
  const up = [7, cY, 22, tY, W - 22, tY, W - 7, cY];
  g.save(); P(g, up); g.clip(); rowsSeam(g, 0, tY, W, cY, sh(rc, -0.25), r); g.restore();
  P(g, up); ink(g, sh(rc, -0.55), 1);
  // cresting
  g.strokeStyle = '#4a3a44'; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(22, tY - 3); g.lineTo(W - 22, tY - 3); g.stroke();
  for (let x = 23; x < W - 22; x += 4) { g.beginPath(); g.moveTo(x, tY); g.lineTo(x, tY - 4); g.stroke(); circ(g, x, tY - 4.6, 0.7); fill(g, '#4a3a44'); }
  // lower steep slope, fish-scale
  g.save(); lower(g); g.clip(); roofRows(g, 'scale', -6, cY, W + 6, eY + 4, rc, r, { moss: 0.2 });
  g.fillStyle = lin(g, -4, 0, W + 4, 0, 0, 'rgba(255,250,236,0.14)', 0.5, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.18)); g.fillRect(-6, cY, W + 12, eY - cY + 4);
  g.fillStyle = lin(g, 0, cY, 0, cY + 6, 0, rgba(DARK, 0.25), 1, rgba(DARK, 0)); g.fillRect(-6, cY, W + 12, 6);
  g.restore();
  lower(g); ink(g, sh(rc, -0.5), 1.2);
  rr(g, 5, cY - 1.5, W - 10, 3, 1); fill(g, C.trim); ink(g, sh(C.trim, -0.4), 0.6);
  rr(g, -4, eY - 1, W + 8, 3, 1); fill(g, C.trim); ink(g, sh(C.trim, -0.4), 0.6);
  // dormers
  for (const d of L.dormers) {
    const dw = d.w, dh = (eY - cY) * 0.72, x0 = d.cx - dw / 2, y0 = eY - dh - 4;
    blur(g, (q) => rr(q, x0 + 2, y0 - 2, dw + 4, dh + 4, 3), sha(0.35), 3);
    shapeOpening(g, x0 - 2, y0 - 2, dw + 4, dh + 4, dw / 2 + 2); g.fillStyle = side(g, x0, x0 + dw, '#fbf6ee'); g.fill(); ink(g, '#a99c90', 0.8);
    paintWindow(g, d.cx, y0 + 2, dw - 6, dh - 4, { arch: true, trim: '#fffaf2', lit: L._lit, curtain: L.v.curtain, mull: 'v', sill: false }, r);
    // little hood
    g.beginPath(); g.moveTo(x0 - 3, y0 + dw / 2); g.ellipse(d.cx, y0 + dw / 2, dw / 2 + 3, dw / 2 + 3, 0, Math.PI, 0); g.lineTo(x0 + dw + 3, y0 + dw / 2 + 1.5); g.ellipse(d.cx, y0 + dw / 2 + 1.5, dw / 2 + 1.5, dw / 2 + 1.5, 0, 0, Math.PI, true); g.closePath();
    g.fillStyle = side(g, x0, x0 + dw, rc, 0.15); g.fill(); ink(g, sh(rc, -0.5), 0.8);
  }
}
function paintThatch(g, L, C, r) {
  const { W } = L, eY = L.eY, tY = L.topY, rc = C.roof;
  const shape = (q) => {
    q.beginPath();
    q.moveTo(-7, eY);
    q.bezierCurveTo(-6, eY - (eY - tY) * 0.5, W * 0.12, tY + 2, W * 0.32, tY);
    q.lineTo(W * 0.68, tY);
    q.bezierCurveTo(W * 0.88, tY + 2, W + 6, eY - (eY - tY) * 0.5, W + 7, eY);
    for (let x = W + 7; x >= -7; x -= 3) q.lineTo(x, eY + 1.5 + Math.sin(x * 0.9) * 1.6 + ((x * 7) % 3));
    q.closePath();
  };
  blur(g, (q) => P(q, [-2, eY - 4, W + 4, eY - 4, W + 9, eY + 9, 0, eY + 9]), sha(0.45), 4);
  g.save(); shape(g); g.clip();
  rowsThatch(g, -8, tY - 2, W + 8, eY + 6, rc, r);
  g.fillStyle = lin(g, -6, 0, W + 6, 0, 0, 'rgba(255,248,225,0.2)', 0.45, 'rgba(255,248,225,0)', 1, rgba(DARK, 0.28)); g.fillRect(-8, tY - 2, W + 16, eY - tY + 8);
  g.restore();
  shape(g); ink(g, sh(rc, -0.5), 1.1);
  // fringe strands at the eave
  for (let x = -6; x < W + 6; x += 1.4) {
    g.strokeStyle = pick(r, [sh(rc, 0.1), sh(rc, -0.15), sh(rc, -0.3)]); g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(x, eY - 2); g.lineTo(x + (r() - 0.5), eY + 2.5 + r() * 2.6); g.stroke();
  }
  // ridge bundle with rope ties
  rr(g, W * 0.3, tY - 3, W * 0.4, 6, 3); g.fillStyle = lin(g, 0, tY - 3, 0, tY + 3, 0, sh(rc, 0.2), 1, sh(rc, -0.3)); g.fill(); ink(g, sh(rc, -0.5), 0.8);
  for (let x = W * 0.33; x < W * 0.7; x += 7) { g.fillStyle = '#8a6038'; g.fillRect(x, tY - 3, 1.4, 6); }
}
function paintPipe(g, x, top, base, w) {
  blur(g, (q) => rr(q, x + 1, top + 3, w + 5, base - top, 1), sha(0.4), 2);
  rr(g, x - w / 2, top + 2, w, base - top - 2, 0.6); g.fillStyle = side(g, x - w / 2, x + w / 2, '#8d8794', 0.2); g.fill(); ink(g, '#4f4a56', 0.7);
  P(g, [x - w / 2 - 2.5, top + 2.5, x + w / 2 + 2.5, top + 2.5, x + w / 2, top - 1, x - w / 2, top - 1]); fill(g, '#6e6876'); ink(g, '#4f4a56', 0.7);
  g.fillStyle = '#5f5866'; g.fillRect(x - w / 2, top + (base - top) * 0.55, w, 1);
}
function paintVentCupola(g, x, top, base, w, C, r) {
  blur(g, (q) => P(q, [x + w / 2, top + 6, x + w / 2 + 9, top + 10, x + w / 2 + 10, base + 4, x + w / 2, base + 2]), sha(0.45), 3);
  // saddle straddling the ridge
  P(g, [x - w / 2 - 4, base + 3, x + w / 2 + 4, base + 3, x + w / 2, base - 3, x - w / 2, base - 3]);
  g.fillStyle = side(g, x - w / 2 - 4, x + w / 2 + 4, sh(C.wall, -0.1), 0.15); g.fill(); ink(g, sh(C.wall, -0.5), 0.8);
  const by = top + w * 0.45;
  rr(g, x - w / 2, by, w, base - by, 0.8); g.fillStyle = side(g, x - w / 2, x + w / 2, C.wall, 0.18); g.fill(); ink(g, sh(C.wall, -0.5), 0.8);
  rr(g, x - w / 2 + 2, by + 2, w - 4, base - by - 4, 0.6); fill(g, '#3a2a2a');
  g.fillStyle = C.trim; for (let yy = by + 3; yy < base - 2.5; yy += 2.4) g.fillRect(x - w / 2 + 2, yy, w - 4, 1.1);
  g.fillStyle = C.trim; g.fillRect(x - w / 2, by, 1.6, base - by); g.fillRect(x + w / 2 - 1.6, by, 1.6, base - by);
  P(g, [x - w / 2 - 3, by + 1, x, top - 2, x + w / 2 + 3, by + 1]); g.fillStyle = side(g, x - w / 2 - 3, x + w / 2 + 3, C.roof, 0.18); g.fill(); ink(g, sh(C.roof, -0.5), 0.8);
  line(g, x - w / 2 - 3, by + 1, x + w / 2 + 3, by + 1, C.trim, 1.2);
  paintVane(g, x, top - 2, r);
}
function paintVane(g, x, y, r) {
  line(g, x, y, x, y - 13, '#3e3238', 0.9);
  line(g, x - 4, y - 7, x + 4, y - 7, '#3e3238', 0.6);
  // a little 啾啾 bird silhouette as the vane
  ell(g, x + 0.5, y - 15, 4, 2.6); fill(g, '#3e3238');
  circ(g, x + 3.6, y - 16.4, 1.7); fill(g, '#3e3238');
  P(g, [x + 5, y - 16.6, x + 7, y - 16, x + 5, y - 15.6]); fill(g, '#3e3238');
  P(g, [x - 3, y - 15, x - 6.5, y - 17.5, x - 5.5, y - 13.8]); fill(g, '#3e3238');
  P(g, [x + 3, y - 18, x + 2.4, y - 20.2, x + 4.1, y - 18]); fill(g, '#3e3238');
}
function stringLightPts(L) {
  const pts = [], x0 = L.wx0 + 4, x1 = L.wx1 - 4, y = L.wy0 + 7, n = Math.max(4, Math.round((x1 - x0) / 11));
  const segs = 3;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = lerp(x0, x1, u), su = (u * segs) % 1;
    pts.push([x, y + Math.sin(su * Math.PI) * 5]);
  }
  return pts;
}
function paintStringLights(g, L) {
  const pts = stringLightPts(L);
  g.strokeStyle = '#3e3034'; g.lineWidth = 0.9;
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1] - 1.4) : g.moveTo(p[0], p[1] - 1.4))); g.stroke();
  for (const p of pts) { rr(g, p[0] - 0.9, p[1] - 1.6, 1.8, 1.6, 0.4); fill(g, '#3e3034'); }
}
function paintSignBoard(g, text, st, w, h) {
  const wood = st === 'arcade' ? '#5d3d8f' : st === 'boutique' ? '#fff6ee' : st === 'hall' ? '#2f5a8a' : st === 'hut' ? '#b48a5a' : '#c38a56';
  const edge = st === 'arcade' ? '#ffd35c' : st === 'boutique' ? '#d7a64a' : st === 'hall' ? '#e2c46a' : sh(wood, -0.45);
  const round = st === 'boutique';
  // chains
  g.strokeStyle = '#3e3238'; g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(-w * 0.3, 0); g.lineTo(-w * 0.3, 3.5); g.moveTo(w * 0.3, 0); g.lineTo(w * 0.3, 3.5); g.stroke();
  g.save(); g.translate(2, 2.5);
  if (round) ell(g, 0, 3 + h / 2, w / 2, h / 2); else rr(g, -w / 2, 3, w, h, 2.5);
  g.fillStyle = sha(0.3); g.fill(); g.restore();
  if (round) ell(g, 0, 3 + h / 2, w / 2, h / 2); else rr(g, -w / 2, 3, w, h, 2.5);
  g.fillStyle = lin(g, -w / 2, 0, w / 2, 0, 0, sh(wood, 0.16), 0.5, wood, 1, sh(wood, -0.2)); g.fill();
  g.strokeStyle = edge; g.lineWidth = 1.4; g.stroke();
  if (!round && st !== 'arcade' && st !== 'hall') { g.strokeStyle = rgba(sh(wood, -0.4), 0.35); g.lineWidth = 0.5; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(-w / 2 + 2, 3 + (h * i) / 3); g.lineTo(w / 2 - 2, 3 + (h * i) / 3); g.stroke(); } }
  const chars = wrapText(text);
  const emojiLike = chars.length <= 2;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = emojiLike ? `${Math.round(h * 0.68)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif` : `700 ${Math.round(h * 0.56)}px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif`;
  const ink2 = st === 'arcade' ? '#ffe58a' : st === 'hall' ? '#fff3cf' : st === 'boutique' ? '#8a4a62' : '#4a2f22';
  if (!emojiLike) { g.fillStyle = 'rgba(255,240,210,0.35)'; g.fillText(text, 0.4, 3 + h / 2 + 0.9); }
  g.fillStyle = ink2; g.fillText(text, 0, 3 + h / 2 + 0.4);
}
function signSize(text) {
  const n = wrapText(text).length;
  if (n <= 2) return [18, 15];
  return [Math.round(clamp(n * 8.5 + 9, 26, 90)), 14];
}

// ------------------------------------------------------------------ the installer
export default function install(game) {
  game.kit = game.kit || {};
  GAME = game;
  const warned = new Set();
  const guard = (name, fn, fb) => (...a) => {
    try { return fn(...a); } catch (e) {
      if (!warned.has(name)) { warned.add(name); console.warn('[啾啾谷] kit.build.' + name, e); }
      return typeof fb === 'function' ? fb(...a) : fb;
    }
  };
  const phase = () => { try { return game.clock?.phase?.() || 'day'; } catch (e) { return 'day'; } };
  const nightish = () => { const p = phase(); return p === 'night' || p === 'evening'; };
  const tNow = (t) => (Number.isFinite(t) ? t : game.time || 0);

  // ---------------------------------------------------------------- house
  function house(ctx, x, y, w, h, o) {
    o = o || {};
    w = +w > 40 ? Math.round(+w) : 224; h = +h > 48 ? Math.round(+h) : 160;
    let st = String(o.style || 'cottage');
    st = STYLES[st] ? st : STYLE_ALIAS[st] || 'cottage';
    const S = STYLES[st];
    const seed = seedOf(o.seed == null ? (x * 7 + y * 13) | 0 : o.seed);
    const lit = o.lit == null ? nightish() : !!o.lit;
    const t = tNow(o.t);
    const C = { wall: col(o.wall, S.wall), roof: col(o.roof, S.roof), trim: col(o.trim, S.trim), door: col(o.door, S.door) };
    if (st === 'barn' && !o.wall && o.roof) { C.wall = col(o.roof, S.wall); C.roof = S.roof; }
    const label = o.label ? String(o.label).slice(0, 8) : '';
    const L = houseLayout(st, w, h, seed);
    L._lit = lit; L.label = label;
    const hasSign = o.sign != null && o.sign !== '';
    L.hasSign = hasSign;
    const part = o.part === 'base' || o.part === 'roof' ? o.part : 'all';
    const key = `H|${st}|${w}|${h}|${seed}|${C.wall}|${C.roof}|${C.trim}|${C.door}|${lit ? 1 : 0}|${label}|${hasSign ? 1 : 0}`;
    if (part !== 'roof') {
      baked(ctx, key + '|b', x, y, -24, -24, w + 52, h + 40, (g) => paintHouseBase(g, L, C, lit));
      houseLive(ctx, L, C, x, y, t, lit, 'base', o.sign);
    }
    if (part !== 'base') {
      baked(ctx, key + '|r', x, y, -24, -44, w + 52, Math.min(h + 44, L.eY + 70), (g) => paintHouseRoof(g, L, C));
      houseLive(ctx, L, C, x, y, t, lit, 'roof', o.sign);
    }
    const c = L.chim;
    return {
      door: { x: x + w / 2, y: y + h },
      chimney: c ? { x: x + c.x, y: y + c.top } : null,
      sign: { x: x + L.signA.x, y: y + L.signA.y },
      wall: { x: x + L.wx0, y: y + L.wy0, w: L.wx1 - L.wx0, h: h - L.wy0 },
      roofTop: y + (L.ridgeY ?? L.topY ?? L.apexY ?? 0),
    };
  }
  function houseLive(ctx, L, C, x, y, t, lit, part, sign) {
    const st = L.st;
    if (part === 'base') {
      if (lit) {
        const fl = 0.92 + Math.sin(t * 2.3 + L.seed) * 0.04 + Math.sin(t * 7.1) * 0.02;
        for (const w2 of L.wins) {
          glow(ctx, x + w2.cx, y + w2.y + w2.h / 2, w2.w * 1.15, '#ffc56a', 0.28 * fl);
          glow(ctx, x + w2.cx, y + L.H + 4, w2.w * 0.95, '#ffb86a', 0.3 * fl, w2.w * 0.34);
        }
        if (st === 'cottage' || st === 'hut' || st === 'cafe' || st === 'barn') {
          const lx = x + (L.v.lantern < 0 ? L.door.x - 8 : L.door.x + L.door.w + 8), ly = y + L.door.y + 7;
          glow(ctx, lx, ly, 22, '#ffc56a', 0.5 * fl);
        }
        glow(ctx, x + L.W / 2, y + L.H + 2, L.door.w * 1.1, '#ffb860', 0.16 * fl);
        const fxl = GAME?.kit?.fx?.light;
        if (fxl) {
          for (const w2 of L.wins) fxl(x + w2.cx, y + w2.y + w2.h * 0.6, Math.max(46, w2.w * 2.3), '#ffc77d', 0.72);
          fxl(x + L.W / 2, y + L.H - 6, Math.max(54, L.door.w * 2), '#ffbf70', 0.55);
          if (st === 'cottage' || st === 'hut' || st === 'cafe' || st === 'barn') fxl(x + (L.v.lantern < 0 ? L.door.x - 8 : L.door.x + L.door.w + 8), y + L.door.y + 7, 64, '#ffc477', 0.8);
          if (st === 'arcade') fxl(x + L.W / 2, y + L.marq.y + L.marq.h / 2, L.marq.w * 1.1, '#e0a8ff', 0.75);
          if (st === 'cafe') fxl(x + L.W / 2, y + L.wy0 + 12, L.W * 0.55, '#ffd08a', 0.5);
          if (L.dormer) fxl(x + L.dormer.cx, y + L.eY - (L.eY - L.ridgeY) * 0.4, 40, '#ffc77d', 0.5);
          if (L.dormers) for (const d of L.dormers) fxl(x + d.cx, y + L.eY - (L.eY - L.curbY) * 0.4, 40, '#ffc77d', 0.5);
        }
      }
      if (sign != null && sign !== '') {
        const text = String(sign);
        const [sw, shh] = signSize(text);
        const A = L.signA;
        const ang = Math.sin(t * 1.4 + (L.seed % 7)) * 0.045 + Math.sin(t * 0.53) * 0.02;
        const skey = `S|${st}|${text}`;
        ctx.save();
        ctx.translate(x + A.x, y + A.y);
        ctx.rotate(ang);
        baked(ctx, skey, 0, 0, -sw / 2 - 3, -2, sw + 8, shh + 10, (g) => paintSignBoard(g, text, st, sw, shh));
        ctx.restore();
      }
    } else {
      if (st === 'arcade' && L.bulbs) {
        const k = Math.floor(t * 5);
        for (let i = 0; i < L.bulbs.length; i++) {
          const on = (i + k) % 3 !== 0;
          const [bx, by] = L.bulbs[i];
          ctx.beginPath(); ctx.arc(x + bx, y + by, 1.3, 0, TAU); ctx.fillStyle = on ? '#fff4b0' : '#c9a24a'; ctx.fill();
          if (on && lit && i % 4 === 0) glow(ctx, x + bx, y + by, 9, '#ffd56a', 0.4);
        }
        if (lit) glow(ctx, x + L.W / 2, y + L.marq.y + L.marq.h / 2, L.marq.w * 0.7, '#c58cff', 0.12);
      }
      if (st === 'cafe') {
        const pts = stringLightPts(L);
        const cols = ['#ffd36b', '#ff9f7a', '#fff1c0', '#9fe0ff'];
        for (let i = 0; i < pts.length; i++) {
          const tw = lit ? 0.7 + 0.3 * Math.sin(t * 3 + i * 1.7) : 0;
          ctx.beginPath(); ctx.ellipse(x + pts[i][0], y + pts[i][1] + 1, 1.5, 1.9, 0, 0, TAU); ctx.fillStyle = lit ? cols[i % 4] : sh(cols[i % 4], -0.25); ctx.fill();
          if (lit && i % 2 === 0) glow(ctx, x + pts[i][0], y + pts[i][1] + 1, 9, cols[i % 4], 0.4 * tw);
        }
      }
      if (st === 'hall' && L.flag) {
        const fx = x + L.flag.x, fy = y + L.flag.y;
        ctx.beginPath(); ctx.moveTo(fx, fy - 1);
        for (let i = 0; i <= 6; i++) { const u = i / 6; ctx.lineTo(fx + u * 12, fy - 1 + Math.sin(t * 5 - u * 4) * 1.4 * u + u * 1.5); }
        for (let i = 6; i >= 0; i--) { const u = i / 6; ctx.lineTo(fx + u * 12, fy + 5 - u * 1.5 + Math.sin(t * 5 - u * 4) * 1.4 * u); }
        ctx.closePath(); ctx.fillStyle = C.roof; ctx.fill(); ctx.strokeStyle = sh(C.roof, -0.45); ctx.lineWidth = 0.6; ctx.stroke();
        ctx.beginPath(); ctx.arc(fx + 5, fy + 2.2 + Math.sin(t * 5 - 1.6) * 0.6, 1.2, 0, TAU); ctx.fillStyle = '#ffe58a'; ctx.fill();
      }
      if (lit) {
        if (L.dormer) { const d = L.dormer; const dy1 = L.eY - (L.eY - L.ridgeY) * 0.22, dh = (L.eY - L.ridgeY) * 0.36; glow(ctx, x + d.cx, y + dy1 - dh * 0.5, d.w * 0.8, '#ffc56a', 0.22); }
        if (L.dormers) for (const d of L.dormers) glow(ctx, x + d.cx, y + L.eY - (L.eY - L.curbY) * 0.4, d.w, '#ffc56a', 0.22);
      }
    }
  }

  // ---------------------------------------------------------------- room (interior back wall)
  const WALLPAPER = { plaster: '#f1e4cc', wood: '#c48f5e', brick: '#c0705a', stripe: '#f3d9c9', floral: '#dfe9d3' };
  function room(ctx, o) {
    o = o || {};
    const wt = WALLPAPER[o.wall] ? o.wall : 'plaster';
    const wTiles = Math.max(2, Math.round(+o.w || 12)), hTiles = Math.max(2, Math.round(+o.h || 10));
    const rows = clamp(Math.round(+o.rows || 2), 1, 5);
    const ox = +o.x || 0, oy = +o.y || 0;
    const c = col(o.color, WALLPAPER[wt]), trim = col(o.trim, wt === 'wood' ? '#7a4e32' : '#a8754c');
    const ph = o.phase || phase();
    const night = ph === 'night';
    const lit = o.lit == null ? true : !!o.lit;
    const wins = Array.isArray(o.windows) ? o.windows.filter((v) => Number.isFinite(+v)).map((v) => +v) : [];
    const door = o.door && Number.isFinite(+o.door.tx) ? { tx: +o.door.tx, side: o.door.side === 'back' ? 'back' : 'bottom', w: clamp(+o.door.w || 2, 1, 4) } : null;
    const frame = o.frame !== false;
    const W = wTiles * TILE, WH = rows * TILE, H = hTiles * TILE;
    const seed = seedOf(o.seed == null ? hstr(wt + c) : o.seed);
    const key = `R|${wt}|${wTiles}|${hTiles}|${rows}|${c}|${trim}|${wins.join(',')}|${door ? door.tx + door.side + door.w : '-'}|${frame ? 1 : 0}|${ph}|${lit ? 1 : 0}|${seed}`;
    baked(ctx, key, ox, oy, -2, -2, W + 4, H + 4, (g) => paintRoom(g, { wt, W, WH, H, c, trim, wins, door, frame, ph, night, lit, seed }));
    // animated: dust motes in the light shafts, curtains breathing
    const t = tNow(o.t);
    if (!night && lit) {
      ctx.save();
      for (const tx of wins) {
        const cx = ox + tx * TILE + TILE / 2;
        for (let i = 0; i < 5; i++) {
          const u = ((t * 0.05 + i * 0.211 + tx * 0.13) % 1);
          const px = cx - 10 + ((i * 37) % 20) + u * 26, py = oy + WH + 6 + u * 40 + Math.sin(t + i) * 3;
          ctx.globalAlpha = 0.5 * Math.sin(u * Math.PI);
          ctx.fillStyle = '#fff6d8'; ctx.fillRect(px, py, 1, 1);
        }
      }
      ctx.restore();
    }
    if (night && lit) for (const tx of wins) glow(ctx, ox + tx * TILE + TILE / 2, oy + WH * 0.45, 26, '#ffcf8a', 0.08);
    return { wallH: WH, floorY: oy + WH };
  }
  function paintRoom(g, R) {
    const { wt, W, WH, H, c, trim, wins, door, frame, ph, night, lit } = R;
    const r = mulberry(R.seed);
    const capH = 6, corH = 5, skH = 7;
    // floor contact shadow (ambient occlusion where the wall meets the floor)
    g.fillStyle = lin(g, 0, WH, 0, WH + 16, 0, rgba(DARK, 0.3), 1, rgba(DARK, 0)); g.fillRect(0, WH, W, 16);
    // wall face
    const fy0 = capH, fy1 = WH - skH;
    g.save(); g.beginPath(); g.rect(0, fy0, W, fy1 - fy0); g.clip();
    if (wt === 'plaster') {
      texPlaster(g, 0, fy0, W, fy1 - fy0, c, r);
      // dado: wainscot panels in the lower third
      const dy = fy0 + (fy1 - fy0) * 0.58;
      g.fillStyle = side(g, 0, W, sh(trim, 0.25), 0.05); g.fillRect(0, dy, W, fy1 - dy);
      for (let x = 4; x < W - 10; x += 26) { rr(g, x, dy + 4, 22, fy1 - dy - 7, 1.5); ink(g, rgba(sh(trim, -0.3), 0.6), 0.8); g.fillStyle = 'rgba(255,250,240,0.25)'; g.fillRect(x + 1, dy + 4.5, 20, 0.6); }
      g.fillStyle = sh(trim, 0.05); g.fillRect(0, dy - 1.5, W, 3); g.fillStyle = 'rgba(255,250,240,0.45)'; g.fillRect(0, dy - 1.5, W, 0.7);
    } else if (wt === 'wood') {
      texBoards(g, 0, fy0, W, fy1 - fy0, c, r, 8);
    } else if (wt === 'brick') {
      texBrick(g, 0, fy0, W, fy1 - fy0, c, r, 11, 5.5);
      // a little patch of plaster left on the bricks
      for (let i = 0; i < W / 140; i++) { const px = r() * (W - 30), py = fy0 + 4 + r() * (fy1 - fy0 - 16); ell(g, px + 12, py + 6, 12, 6); fill(g, rgba('#efe2cf', 0.8)); }
    } else if (wt === 'stripe') {
      for (let x = 0, i = 0; x < W; x += 6, i++) { g.fillStyle = i % 3 === 0 ? sh(c, -0.12) : c; g.fillRect(x, fy0, 6, fy1 - fy0); }
      g.fillStyle = rgba(sh(c, -0.35), 0.4); for (let x = 0; x < W; x += 18) g.fillRect(x + 2.5, fy0, 0.6, fy1 - fy0);
      const dy = fy0 + (fy1 - fy0) * 0.62;
      g.fillStyle = sh(trim, 0.2); g.fillRect(0, dy, W, fy1 - dy);
      for (let x = 0; x < W; x += 5) { g.fillStyle = rgba(sh(trim, -0.3), 0.35); g.fillRect(x, dy, 0.6, fy1 - dy); }
      g.fillStyle = sh(trim, 0.0); g.fillRect(0, dy - 1.5, W, 3); g.fillStyle = 'rgba(255,250,240,0.45)'; g.fillRect(0, dy - 1.5, W, 0.7);
    } else {
      g.fillStyle = lin(g, 0, fy0, 0, fy1, 0, sh(c, 0.06), 1, sh(c, -0.06)); g.fillRect(0, fy0, W, fy1 - fy0);
      const fc = [sh(c, -0.3), '#f2a0b0', '#f6d27a', '#ffffff'];
      for (let yy = fy0 + 6, j = 0; yy < fy1; yy += 12, j++) for (let x = (j % 2) * 9 + 4; x < W; x += 18) {
        g.strokeStyle = rgba(sh(c, -0.35), 0.6); g.lineWidth = 0.6; g.beginPath(); g.moveTo(x - 4, yy + 3); g.quadraticCurveTo(x, yy + 1, x + 4, yy + 4); g.stroke();
        ell(g, x - 3.5, yy + 3.4, 1.6, 0.9); fill(g, rgba('#7fa86a', 0.8));
        const pc = fc[1 + ((j + Math.floor(x / 18)) % 3)];
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circ(g, x + Math.cos(a) * 1.6, yy + Math.sin(a) * 1.6, 1.15); fill(g, pc); }
        circ(g, x, yy, 0.8); fill(g, '#f6c65b');
      }
    }
    // ambient: top darker under the cornice, corners darker
    g.fillStyle = lin(g, 0, fy0, 0, fy0 + 14, 0, rgba(DARK, 0.22), 1, rgba(DARK, 0)); g.fillRect(0, fy0, W, 14);
    g.fillStyle = lin(g, 0, 0, 18, 0, 0, rgba(DARK, 0.22), 1, rgba(DARK, 0)); g.fillRect(0, fy0, 18, fy1 - fy0);
    g.fillStyle = lin(g, W - 18, 0, W, 0, 0, rgba(DARK, 0), 1, rgba(DARK, 0.26)); g.fillRect(W - 18, fy0, 18, fy1 - fy0);
    if (night) { g.fillStyle = lit ? 'rgba(255,190,120,0.06)' : 'rgba(30,30,80,0.18)'; g.fillRect(0, fy0, W, fy1 - fy0); }
    g.restore();
    // wall-top cap (thickness seen from above) + cornice
    g.fillStyle = lin(g, 0, 0, 0, capH, 0, sh(c, -0.62), 1, sh(c, -0.5)); g.fillRect(0, 0, W, capH);
    g.fillStyle = rgba(sh(c, 0.2), 0.35); g.fillRect(0, 0.5, W, 0.8);
    g.fillStyle = lin(g, 0, capH, 0, capH + corH, 0, sh(trim, 0.3), 0.5, sh(trim, 0.05), 1, sh(trim, -0.3)); g.fillRect(0, capH, W, corH);
    g.fillStyle = 'rgba(255,250,240,0.5)'; g.fillRect(0, capH + 0.6, W, 0.6);
    g.fillStyle = rgba(sh(trim, -0.5), 0.6); for (let x = 2; x < W; x += 6) g.fillRect(x, capH + corH - 2, 3, 1.4);
    g.fillStyle = rgba(DARK, 0.25); g.fillRect(0, capH + corH, W, 1.4);
    // skirting
    g.fillStyle = lin(g, 0, fy1, 0, WH, 0, sh(trim, 0.25), 0.25, trim, 1, sh(trim, -0.3)); g.fillRect(0, fy1, W, skH);
    g.fillStyle = 'rgba(255,250,240,0.5)'; g.fillRect(0, fy1 + 0.6, W, 0.6);
    g.fillStyle = rgba(sh(trim, -0.5), 0.5); g.fillRect(0, WH - 1, W, 1);
    // windows
    for (const tx of wins) paintRoomWindow(g, tx * TILE + TILE / 2, fy0 + 6, Math.min(42, TILE * 1.3), Math.max(18, fy1 - fy0 - 14), R, r);
    // back-wall door opening
    if (door && door.side === 'back') {
      const dw = door.w * TILE * 0.8, dx = door.tx * TILE + (door.w * TILE - dw) / 2, dh = Math.min(WH - capH - corH - 2, 54), dy = WH - dh;
      shapeOpening(g, dx - 3, dy - 3, dw + 6, dh + 3, dw / 2 + 3); g.fillStyle = side(g, dx, dx + dw, trim, 0.12); g.fill(); ink(g, sh(trim, -0.5), 1);
      shapeOpening(g, dx, dy, dw, dh, dw / 2); g.fillStyle = lin(g, 0, dy, 0, dy + dh, 0, '#3b2c3c', 1, '#6a5060'); g.fill();
      g.fillStyle = 'rgba(255,220,170,0.12)'; g.fillRect(dx + dw * 0.2, dy + dh * 0.5, dw * 0.6, dh * 0.5);
      rr(g, dx - 4, WH - 2, dw + 8, 4, 1); fill(g, sh(trim, -0.1));
    }
    // light shafts on the floor
    if (lit && !night) {
      const warm = ph === 'evening' ? '255,190,120' : ph === 'morning' ? '255,236,190' : '255,248,220';
      for (const tx of wins) {
        const cx = tx * TILE + TILE / 2, ww = Math.min(42, TILE * 1.3);
        const top = WH, len = Math.min(H - WH, 110), skew = ph === 'evening' ? 46 : ph === 'morning' ? -30 : 22;
        g.fillStyle = lin(g, 0, top, 0, top + len, 0, `rgba(${warm},0.28)`, 1, `rgba(${warm},0)`);
        P(g, [cx - ww / 2, top, cx + ww / 2, top, cx + ww / 2 + skew + 8, top + len, cx - ww / 2 + skew - 8, top + len]); g.fill();
        g.fillStyle = `rgba(${warm},0.14)`;
        const mid = cx + skew * 0.35;
        P(g, [mid - 1.5, top + 4, mid + 1.5, top + 4, mid + 1.5 + skew * 0.25, top + len * 0.5, mid - 1.5 + skew * 0.25, top + len * 0.5]); g.fill();
      }
    } else if (night) {
      for (const tx of wins) {
        const cx = tx * TILE + TILE / 2, ww = Math.min(42, TILE * 1.3);
        g.fillStyle = lin(g, 0, WH, 0, WH + 60, 0, 'rgba(150,170,255,0.12)', 1, 'rgba(150,170,255,0)');
        P(g, [cx - ww / 2, WH, cx + ww / 2, WH, cx + ww / 2 + 14, WH + 60, cx - ww / 2 + 6, WH + 60]); g.fill();
      }
    }
    // side and bottom wall caps (thickness seen from above)
    if (frame) {
      const capW = 6;
      for (const sx of [0, W - capW]) {
        g.fillStyle = lin(g, sx, 0, sx + capW, 0, 0, sh(c, -0.55), 1, sh(c, -0.65)); g.fillRect(sx, 0, capW, H);
        g.fillStyle = rgba(sh(c, 0.2), 0.3); g.fillRect(sx + (sx ? 0.5 : capW - 1.2), 0, 0.7, H);
      }
      g.fillStyle = lin(g, 0, WH, 6, WH, 0, rgba(DARK, 0.2), 1, rgba(DARK, 0)); g.fillRect(capW, WH, 10, H - WH);
      const by = H - capW;
      const gap = door && door.side === 'bottom' ? [door.tx * TILE, (door.tx + door.w) * TILE] : null;
      const seg = (a, b) => { if (b <= a) return; g.fillStyle = lin(g, 0, by, 0, H, 0, sh(c, -0.5), 1, sh(c, -0.66)); g.fillRect(a, by, b - a, capW); g.fillStyle = rgba(sh(c, 0.2), 0.35); g.fillRect(a, by + 0.4, b - a, 0.7); };
      if (gap) {
        seg(0, gap[0]); seg(gap[1], W);
        // threshold + doormat
        g.fillStyle = lin(g, 0, by, 0, H, 0, sh(trim, 0.15), 1, sh(trim, -0.25)); g.fillRect(gap[0], by + 1, gap[1] - gap[0], capW - 1);
        for (const px of [gap[0], gap[1] - 3]) { g.fillStyle = sh(trim, -0.2); g.fillRect(px, by - 6, 3, capW + 6); }
        const mw = (gap[1] - gap[0]) * 0.7, mx = (gap[0] + gap[1]) / 2 - mw / 2;
        rr(g, mx, by - 14, mw, 11, 2); fill(g, '#c8644f');
        rr(g, mx + 2, by - 12, mw - 4, 7, 1.5); ink(g, '#f3d6a8', 0.8);
        g.fillStyle = rgba('#7a3a30', 0.4); for (let x = mx + 3; x < mx + mw - 3; x += 2.5) g.fillRect(x, by - 13.5, 0.6, 10);
      } else seg(0, W);
    }
  }
  function paintRoomWindow(g, cx, top, w, h, R, r) {
    const x = cx - w / 2, trim = sh(R.trim, 0.2);
    const ph = R.ph;
    // curtain rod
    rr(g, x - 9, top - 4, w + 18, 2, 1); fill(g, '#6a4a3a'); circ(g, x - 9, top - 3, 1.6); fill(g, '#c9a24a'); circ(g, x + w + 9, top - 3, 1.6); fill(g, '#c9a24a');
    // frame
    rr(g, x - 3, top - 2, w + 6, h + 4, 1.5); g.fillStyle = side(g, x - 3, x + w + 3, trim, 0.1); g.fill(); ink(g, sh(trim, -0.5), 1);
    // sky + view
    g.save(); rr(g, x, top, w, h, 0.5); g.clip();
    const sky = ph === 'night' ? ['#1d2552', '#3a3f7a'] : ph === 'evening' ? ['#f7a86a', '#f6d2a0'] : ph === 'morning' ? ['#bfe3f5', '#ffe9c8'] : ['#8fd0f2', '#d8f1fb'];
    g.fillStyle = lin(g, 0, top, 0, top + h, 0, sky[0], 1, sky[1]); g.fillRect(x, top, w, h);
    if (ph === 'night') {
      for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(255,255,230,0.9)'; g.fillRect(x + r() * w, top + r() * h * 0.6, 0.8, 0.8); }
      circ(g, x + w * 0.72, top + h * 0.25, 3); fill(g, '#fff4c8'); circ(g, x + w * 0.72 + 1.3, top + h * 0.25 - 0.8, 2.6); fill(g, sky[0]);
    } else {
      ell(g, x + w * 0.3, top + h * 0.28, 6, 2.4); fill(g, 'rgba(255,255,255,0.85)'); ell(g, x + w * 0.38, top + h * 0.24, 4, 2.6); fill(g, 'rgba(255,255,255,0.85)');
    }
    // distant hills + a tree outside
    const hc = ph === 'night' ? '#2e3d5e' : ph === 'evening' ? '#b98a6a' : '#8cc77a';
    g.beginPath(); g.moveTo(x, top + h); g.lineTo(x, top + h * 0.7); g.quadraticCurveTo(x + w * 0.3, top + h * 0.5, x + w * 0.6, top + h * 0.68); g.quadraticCurveTo(x + w * 0.85, top + h * 0.58, x + w, top + h * 0.66); g.lineTo(x + w, top + h); g.closePath(); fill(g, hc);
    g.beginPath(); g.moveTo(x, top + h); g.lineTo(x, top + h * 0.84); g.quadraticCurveTo(x + w * 0.5, top + h * 0.74, x + w, top + h * 0.86); g.lineTo(x + w, top + h); g.closePath(); fill(g, sh(hc, -0.12));
    circ(g, x + w * 0.2, top + h * 0.66, 4); fill(g, sh(hc, -0.22));
    g.fillStyle = 'rgba(255,255,255,0.35)'; P(g, [x + w * 0.1, top + h, x + w * 0.38, top, x + w * 0.5, top, x + w * 0.22, top + h]); g.fill();
    g.restore();
    // mullions
    g.fillStyle = trim; g.fillRect(cx - 0.9, top, 1.8, h); g.fillRect(x, top + h * 0.48, w, 1.8);
    // sill
    rr(g, x - 5, top + h + 1, w + 10, 3.2, 1); g.fillStyle = lin(g, 0, top + h + 1, 0, top + h + 4.2, 0, sh(trim, 0.2), 1, sh(trim, -0.25)); g.fill(); ink(g, sh(trim, -0.5), 0.8);
    g.fillStyle = rgba(DARK, 0.18); g.fillRect(x - 4, top + h + 4.2, w + 8, 2);
    // a little plant on the sill
    paintPot(g, x + w - 6, top + h + 1, 2.6, '#d9825a', r, r() < 0.5 ? '#ff8fae' : null);
    // curtains hanging from the rod, tied back
    const cc = pick(r, CURTAINS);
    for (const s of [-1, 1]) {
      const ex = s < 0 ? x - 8 : x + w + 8;
      g.beginPath();
      g.moveTo(ex, top - 3); g.lineTo(ex - s * 11, top - 3);
      g.quadraticCurveTo(ex - s * 6, top + h * 0.45, ex - s * 4, top + h * 0.6);
      g.quadraticCurveTo(ex - s * 9, top + h * 0.85, ex - s * 8, top + h + 6);
      g.lineTo(ex + s * 1, top + h + 6); g.closePath();
      g.fillStyle = lin(g, ex, 0, ex - s * 11, 0, 0, sh(cc, -0.18), 0.6, cc, 1, sh(cc, 0.18)); g.fill(); ink(g, sh(cc, -0.4), 0.7);
      g.strokeStyle = rgba(sh(cc, -0.35), 0.6); g.lineWidth = 0.6;
      for (const k of [0.35, 0.7]) { g.beginPath(); g.moveTo(ex - s * 11 * k, top - 2); g.quadraticCurveTo(ex - s * 6 * k, top + h * 0.4, ex - s * 4 * k - s, top + h * 0.58); g.stroke(); }
      rr(g, ex - s * 4 - 2.5, top + h * 0.58, 5, 2, 0.8); fill(g, '#c9a24a');
    }
  }

  // ---------------------------------------------------------------- fence between two points
  function fence(ctx, x1, y1, x2, y2, o) {
    o = o || {};
    const kind = ['wood', 'picket', 'stone', 'hedge'].includes(o.kind) ? o.kind : 'wood';
    const seed = seedOf(o.seed == null ? Math.round(x1 * 3 + y1 * 7 + x2 * 11 + y2 * 13) : o.seed);
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 1) return;
    const c = col(o.color, kind === 'picket' ? '#f7f1e6' : kind === 'stone' ? '#c3bcb0' : kind === 'hedge' ? '#6aa84f' : '#b9824f');
    const horiz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);
    if (horiz) {
      const xa = Math.min(x1, x2), ya = x1 <= x2 ? y1 : y2, yb = x1 <= x2 ? y2 : y1;
      const L2 = Math.round(Math.abs(x2 - x1));
      const key = `F|${kind}|${L2}|${Math.round(yb - ya)}|${c}|${seed}`;
      baked(ctx, key, xa, ya, -8, -40 + Math.min(0, yb - ya), L2 + 18, 52 + Math.abs(yb - ya), (g) => paintFenceH(g, kind, L2, yb - ya, c, mulberry(seed)));
    } else {
      const ya = Math.min(y1, y2), xa = y1 <= y2 ? x1 : x2, xb = y1 <= y2 ? x2 : x1;
      const L2 = Math.round(Math.abs(y2 - y1));
      const key = `FV|${kind}|${L2}|${Math.round(xb - xa)}|${c}|${seed}`;
      baked(ctx, key, xa, ya, -14 + Math.min(0, xb - xa), -40, 30 + Math.abs(xb - xa), L2 + 48, (g) => paintFenceV(g, kind, L2, xb - xa, c, mulberry(seed)));
    }
  }
  // ---------------------------------------------------------------- props
  const PROPS = makeProps();
  function prop(ctx, kind, x, y, o) {
    o = o || {};
    const k = PROPS[kind] ? kind : PROP_ALIAS[kind] && PROPS[PROP_ALIAS[kind]] ? PROP_ALIAS[kind] : 'crate';
    const def = PROPS[k];
    const seed = seedOf(o.seed == null ? Math.round(x * 3 + y * 5) : o.seed);
    const lit = o.lit == null ? nightish() : !!o.lit;
    const t = tNow(o.t);
    const c = col(o.color, def.color || null);
    const variant = o.variant == null ? '' : String(o.variant);
    const sv = def.seeded ? ((seed >>> 0) % 6) : 0;
    const scale = Number.isFinite(+o.scale) && +o.scale > 0 ? +o.scale : 1;
    const flip = !!o.flip;
    const [bx, by, bw, bh] = typeof def.bb === 'function' ? def.bb(variant) : def.bb;
    const po = { c, variant, lit: def.litKey ? lit : false, seed: sv };
    const key = `P|${k}|${c}|${variant}|${po.lit ? 1 : 0}|${sv}`;
    const tr = scale !== 1 || flip;
    const X = x, Y = y, sx = flip ? -scale : scale;
    if (tr) { ctx.save(); ctx.translate(x, y); ctx.scale(sx, scale); x = 0; y = 0; }
    const bob = def.bob ? def.bob(t, seed % 7) : 0;
    baked(ctx, key, x, y + bob, bx, by, bw, bh, (g) => def.paint(g, po, mulberry(sv * 977 + hstr(k))));
    if (def.live) { try { def.live(ctx, x, y, t, { c: c || def.color, variant, lit, seed }); } catch (e) { /* keep drawing */ } }
    if (tr) ctx.restore();
    // night lights punched through the colour grade (game.kit.fx.light), only after dusk
    const ls = PROP_LIGHTS[k];
    if (ls && nightish()) {
      const fxl = game.kit?.fx?.light;
      if (fxl) {
        const arr = Array.isArray(ls) ? ls : ls[variant] || ls.default;
        for (let i = 0; i < arr.length; i++) { const l = arr[i]; if (lit || l[5]) fxl(X + l[0] * sx, Y + (l[1] + bob) * scale, l[2] * scale, l[3], l[4]); }
      }
    }
    return { w: bw * scale, h: -by * scale };
  }

  game.kit.build = {
    house: guard('house', house, () => ({ door: { x: 0, y: 0 }, chimney: null })),
    room: guard('room', room, null),
    prop: guard('prop', prop, null),
    fence: guard('fence', fence, null),
    styles: Object.keys(STYLES),
    kinds: Object.keys(PROPS),
    cacheSize: () => CACHE.size,
  };

  if (typeof location !== 'undefined' && /demo/.test(location.search || '')) registerDemo(game);
}

// ================================================================== fence painters
function paintFenceH(g, kind, L2, dy, c, r) {
  const yAt = (x) => (L2 ? (x / L2) * dy : 0);
  if (kind === 'hedge') {
    blur(g, (q) => { q.beginPath(); q.moveTo(0, yAt(0) - 4); q.lineTo(L2 + 4, yAt(L2) - 4); q.lineTo(L2 + 8, yAt(L2) + 5); q.lineTo(4, yAt(0) + 5); q.closePath(); }, sha(0.35), 4);
    g.beginPath(); g.moveTo(-4, yAt(0)); for (let x = -4; x <= L2 + 4; x += 4) g.lineTo(x, yAt(x) - 20 - Math.sin(x * 0.4) * 1.5 - (r() * 1.5)); g.lineTo(L2 + 4, yAt(L2)); g.closePath();
    g.fillStyle = lin(g, 0, -22, 0, 2, 0, sh(c, 0.18), 0.4, c, 1, sh(c, -0.35)); g.fill(); ink(g, sh(c, -0.45), 1);
    for (let i = 0; i < L2 * 0.7; i++) { const x = r() * L2, y = yAt(x) - 2 - r() * 17; ell(g, x, y, 2, 1.4); fill(g, rgba(r() < 0.55 ? sh(c, 0.3) : sh(c, -0.3), 0.7)); }
    g.fillStyle = 'rgba(255,255,240,0.2)'; for (let x = -2; x < L2; x += 6) { ell(g, x + 3, yAt(x) - 18, 3, 1.4); g.fill(); }
    return;
  }
  if (kind === 'stone') {
    blur(g, (q) => { q.beginPath(); q.moveTo(0, yAt(0) - 3); q.lineTo(L2 + 4, yAt(L2) - 3); q.lineTo(L2 + 8, yAt(L2) + 4); q.lineTo(4, yAt(0) + 4); q.closePath(); }, sha(0.35), 3);
    for (let row = 0; row < 3; row++) {
      let x = -2 + (row % 2) * 5;
      while (x < L2 + 2) {
        const sw = 8 + r() * 6, sh2 = 5.5;
        const y = yAt(x) - 4 - row * 5;
        const cc = jit(c, r, 0.1);
        rr(g, x, y - sh2 / 2, sw, sh2, 2.4); g.fillStyle = lin(g, 0, y - 3, 0, y + 3, 0, sh(cc, 0.2), 1, sh(cc, -0.2)); g.fill(); ink(g, sh(c, -0.45), 0.7);
        if (r() < 0.2) { ell(g, x + sw * 0.5, y - 1.5, 2, 1); fill(g, rgba('#7fa85a', 0.7)); }
        x += sw;
      }
    }
    for (let x = 0; x < L2; x += 3) { rr(g, x - 0.2, yAt(x) - 19, 3.6, 4, 1.4); fill(g, jit(sh(c, 0.12), r, 0.05)); }
    g.strokeStyle = sh(c, -0.45); g.lineWidth = 0.7; g.beginPath(); g.moveTo(0, yAt(0) - 19); g.lineTo(L2, yAt(L2) - 19); g.stroke();
    return;
  }
  // wooden / picket
  const step = kind === 'picket' ? 7 : 16;
  blur(g, (q) => { q.beginPath(); q.moveTo(2, yAt(0) - 1); q.lineTo(L2 + 4, yAt(L2) - 1); q.lineTo(L2 + 9, yAt(L2) + 4); q.lineTo(6, yAt(0) + 4); q.closePath(); }, sha(0.32), 2.5);
  const rail = (yo, th) => {
    g.beginPath(); g.moveTo(-1, yAt(0) - yo); g.lineTo(L2 + 1, yAt(L2) - yo); g.lineTo(L2 + 1, yAt(L2) - yo + th); g.lineTo(-1, yAt(0) - yo + th); g.closePath();
    g.fillStyle = lin(g, 0, -yo, 0, -yo + th, 0, sh(c, 0.18), 1, sh(c, -0.2)); g.fill(); ink(g, sh(c, -0.45), 0.7);
  };
  if (kind === 'wood') { rail(17, 3.4); rail(9, 3.4); }
  else rail(12, 2.6);
  for (let x = 0; x <= L2 + 0.1; x += step) {
    const y = yAt(x);
    if (kind === 'picket') {
      P(g, [x - 2.4, y, x - 2.4, y - 17, x, y - 20.5, x + 2.4, y - 17, x + 2.4, y]);
      g.fillStyle = side(g, x - 2.4, x + 2.4, c, 0.08); g.fill(); ink(g, sh(c, -0.4), 0.7);
      g.fillStyle = rgba(DARK, 0.12); g.fillRect(x - 2.4, y - 3, 4.8, 3);
    } else {
      const tilt = (r() - 0.5) * 0.8;
      P(g, [x - 2.6, y + 1, x - 2.6 + tilt, y - 21, x + tilt, y - 23, x + 2.6 + tilt, y - 21, x + 2.6, y + 1]);
      g.fillStyle = side(g, x - 2.6, x + 2.6, sh(c, -0.05), 0.14); g.fill(); ink(g, sh(c, -0.45), 0.8);
      g.strokeStyle = rgba(sh(c, -0.4), 0.4); g.lineWidth = 0.4; g.beginPath(); g.moveTo(x - 0.8, y - 19); g.lineTo(x - 0.6, y - 2); g.stroke();
      circ(g, x, y - 15.5, 0.6); fill(g, '#4a3a3e'); circ(g, x, y - 7.5, 0.6); fill(g, '#4a3a3e');
      if (r() < 0.25) { ell(g, x - 3, y - 0.5, 3, 1.5); fill(g, rgba('#6faa4f', 0.9)); }
    }
  }
}
function paintFenceV(g, kind, L2, dx, c, r) {
  const xAt = (y) => (L2 ? (y / L2) * dx : 0);
  if (kind === 'hedge') {
    blur(g, (q) => q.rect(4, 0, 12, L2 + 4), sha(0.3), 4);
    rr(g, xAt(0) - 7, -20, 14, L2 + 22, 6);
    g.fillStyle = lin(g, -7, 0, 7, 0, 0, sh(c, 0.18), 0.5, c, 1, sh(c, -0.3)); g.fill(); ink(g, sh(c, -0.45), 1);
    for (let i = 0; i < L2 * 0.6; i++) { const y = -18 + r() * (L2 + 18); ell(g, xAt(Math.max(0, y)) + (r() - 0.5) * 11, y, 2, 1.4); fill(g, rgba(r() < 0.55 ? sh(c, 0.3) : sh(c, -0.3), 0.7)); }
    return;
  }
  if (kind === 'stone') {
    blur(g, (q) => q.rect(4, -4, 10, L2 + 6), sha(0.3), 3);
    for (let y = -6; y < L2 + 2; y += 5.5) { const cc = jit(c, r, 0.1); rr(g, xAt(Math.max(0, y)) - 6, y - 12, 12, 6.5, 2.4); g.fillStyle = side(g, -6, 6, cc, 0.15); g.fill(); ink(g, sh(c, -0.45), 0.7); }
    return;
  }
  // posts going down with a side rail
  blur(g, (q) => q.rect(3, -2, 6, L2 + 4), sha(0.28), 2.5);
  g.beginPath(); g.moveTo(xAt(0) - 1.6, -14); g.lineTo(xAt(L2) - 1.6, L2 - 14); g.lineTo(xAt(L2) + 1.6, L2 - 14); g.lineTo(xAt(0) + 1.6, -14); g.closePath();
  g.fillStyle = side(g, -1.6, 1.6, c, 0.15); g.fill(); ink(g, sh(c, -0.45), 0.7);
  const step = kind === 'picket' ? 8 : 16;
  for (let y = 0; y <= L2 + 0.1; y += step) {
    const x = xAt(y);
    rr(g, x - 2.6, y - (kind === 'picket' ? 18 : 22), 5.2, kind === 'picket' ? 18 : 22, 1.5);
    g.fillStyle = side(g, x - 2.6, x + 2.6, c, 0.14); g.fill(); ink(g, sh(c, -0.45), 0.8);
    ell(g, x, y - (kind === 'picket' ? 18 : 22), 2.6, 1.3); fill(g, sh(c, 0.2));
  }
}


// ================================================================== props
const PROP_ALIAS = { sign: 'signpost', board: 'noticeboard', bookcase: 'bookshelf', pot: 'flowerpot', plant: 'flowerpot', box: 'crate', streetlamp: 'lamp', arcade: 'arcadeMachine', cabinetArcade: 'arcadeMachine', tank: 'aquarium', grandfatherClock: 'clock', wallClock: 'clock', flag: 'banner', hay: 'haystack', chicken: 'coop', pier: 'dock', parasol: 'umbrella', fire: 'campfire', desk: 'table', sofa: 'bench', lantern: 'lamp' };
function makeProps() {
  return PROP_DEFS;
}
const PROP_DEFS = {};
// [dx, dy, radius, colour, intensity, alwaysOnAtNight]
const PROP_LIGHTS = {
  lamp: { default: [[0, -70, 130, '#ffc477', 0.95]], floor: [[0, -48, 100, '#ffd08a', 0.85]], garden: [[0, -31, 70, '#ffc477', 0.8]] },
  stall: [[-26, -49, 60, '#ffbf6a', 0.6], [26, -49, 60, '#ffbf6a', 0.6]],
  arcadeMachine: [[0, -50, 70, '#8fd8ff', 0.6, 1]],
  jukebox: [[0, -40, 70, '#ff9fd0', 0.55, 1]],
  fireplace: [[0, -14, 130, '#ff9a4a', 0.95]],
  oven: [[-2, -24, 80, '#ff9a4a', 0.75, 1]],
  campfire: [[0, -8, 160, '#ff9a4a', 1, 1]],
  lighthouse: [[0, -151, 130, '#ffe08a', 1]],
  tent: [[0, -10, 70, '#ffbf6a', 0.7]],
  aquarium: [[0, -38, 60, '#8fd8ff', 0.45, 1]],
  prizeCase: [[0, -40, 50, '#ffe6a0', 0.35, 1]],
  stove: [[-9, -33, 36, '#8fb8ff', 0.3, 1]],
  buoy: [[0, -27, 40, '#ffd56a', 0.7]],
};
const WOOD = '#b9824f', IRON = '#4a4250', STONE = '#c9c2b6', BRASS = '#d9ac4c';
const POP = ['#e86a5a', '#f3c454', '#7fbf6a', '#f0a3c0', '#8ec5e8', '#b79cf0', '#f39a5a', '#5fa8a0'];
let GAME = null;

// 3/4 box: x = left, y = bottom; front face fh tall, top face td deep
function box3(g, x, y, w, fh, td, c, o) {
  o = o || {};
  const rad2 = o.r == null ? 1.5 : o.r;
  const top = y - fh - td;
  rr(g, x, top, w, td + 2, rad2);
  g.fillStyle = lin(g, 0, top, 0, top + td, 0, sh(o.top || c, 0.3), 1, sh(o.top || c, 0.14)); g.fill();
  rr(g, x, y - fh, w, fh, rad2);
  g.fillStyle = side(g, x, x + w, o.front || c, 0.13); g.fill();
  rr(g, x, top, w, fh + td, rad2); ink(g, sh(c, -0.48), o.lw || 1);
  g.fillStyle = 'rgba(255,250,240,0.5)'; g.fillRect(x + 1, y - fh - 0.5, w - 2, 0.8);
  g.fillStyle = rgba(DARK, 0.12); g.fillRect(x + 1, y - fh + 0.4, w - 2, 1.4);
}
// cylinder, bottom ellipse centred at (cx,y)
function cylPath(g, cx, y, rx, h, ry) {
  g.beginPath(); g.moveTo(cx - rx, y - h); g.lineTo(cx - rx, y); g.ellipse(cx, y, rx, ry, 0, Math.PI, 0, true); g.lineTo(cx + rx, y - h); g.ellipse(cx, y - h, rx, ry, 0, 0, Math.PI, true); g.closePath();
}
function cyl(g, cx, y, rx, h, c, ry, topC) {
  ry = ry == null ? rx * 0.38 : ry;
  cylPath(g, cx, y, rx, h, ry);
  g.fillStyle = side(g, cx - rx, cx + rx, c, 0.2); g.fill(); ink(g, sh(c, -0.45), 0.9);
  ell(g, cx, y - h, rx, ry); g.fillStyle = lin(g, 0, y - h - ry, 0, y - h + ry, 0, sh(topC || c, 0.3), 1, sh(topC || c, 0.08)); g.fill(); ink(g, sh(c, -0.45), 0.8);
}
function leg(g, x, y0, y1, w, c) { rr(g, x - w / 2, y0, w, y1 - y0, Math.min(1, w / 2)); g.fillStyle = side(g, x - w / 2, x + w / 2, c, 0.18); g.fill(); ink(g, sh(c, -0.5), 0.7); }
function grain(g, x, y, w, h, c, r, n) {
  g.strokeStyle = rgba(sh(c, -0.4), 0.28); g.lineWidth = 0.5;
  for (let i = 0; i < (n || 3); i++) { const yy = y + 1 + r() * (h - 2); g.beginPath(); g.moveTo(x + 1, yy); g.quadraticCurveTo(x + w / 2, yy + (r() - 0.5) * 2, x + w - 1, yy + (r() - 0.5)); g.stroke(); }
}
function fruitPile(g, cx, y, w, c, r, n) {
  for (let i = 0; i < n; i++) {
    const fx = cx - w / 2 + 2 + r() * (w - 4), fy = y - r() * 3 - (i > n * 0.6 ? 2 : 0), fr = 2 + r() * 0.6;
    circ(g, fx, fy, fr); g.fillStyle = rad(g, fx - fr * 0.4, fy - fr * 0.4, 0, fr * 1.3, 0, sh(c, 0.35), 0.6, c, 1, sh(c, -0.3)); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(fx - fr * 0.5, fy - fr * 0.55, 0.9, 0.9);
  }
}
function flame(ctx, x, y, s, t, seed) {
  const f1 = Math.sin(t * 11 + seed) * 0.12 + Math.sin(t * 7.3 + seed * 2) * 0.1;
  const layers = [['#ff7a3a', 1], ['#ffb347', 0.72], ['#fff1a8', 0.42]];
  for (const [c, k] of layers) {
    const h = s * k * (1.6 + f1), w = s * k * 0.62;
    const sway = Math.sin(t * 6 + seed + k * 3) * s * 0.12;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 1.1, y - h * 0.45, x + sway, y - h);
    ctx.quadraticCurveTo(x + w * 1.1, y - h * 0.45, x + w, y);
    ctx.quadraticCurveTo(x, y + w * 0.4, x - w, y);
    ctx.fillStyle = c; ctx.fill();
  }
}
function gameMinutes() { try { return GAME?.state?.time?.minutes ?? 600; } catch (e) { return 600; } }
function clockHands(ctx, cx, cy, rad3) {
  const m = gameMinutes();
  const ha = ((m / 60) % 12) / 12 * TAU - Math.PI / 2, ma = ((m % 60) / 60) * TAU - Math.PI / 2;
  ctx.strokeStyle = '#3e3238'; ctx.lineCap = 'round';
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * rad3 * 0.5, cy + Math.sin(ha) * rad3 * 0.5); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * rad3 * 0.78, cy + Math.sin(ma) * rad3 * 0.78); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 0.9, 0, TAU); ctx.fillStyle = '#c9a24a'; ctx.fill();
}
function dial(g, cx, cy, rad3, rim) {
  circ(g, cx, cy, rad3 + 1.8); g.fillStyle = side(g, cx - rad3, cx + rad3, rim || BRASS, 0.25); g.fill(); ink(g, sh(rim || BRASS, -0.45), 0.7);
  circ(g, cx, cy, rad3); g.fillStyle = rad(g, cx - rad3 * 0.3, cy - rad3 * 0.3, 0, rad3 * 1.2, 0, '#fffdf6', 1, '#efe4cc'); g.fill();
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.fillStyle = '#5a4a40'; const k = i % 3 === 0 ? 1.1 : 0.6; g.fillRect(cx + Math.cos(a) * rad3 * 0.8 - k / 2, cy + Math.sin(a) * rad3 * 0.8 - k / 2, k, k); }
}
function plush(g, x, y, s, c) {
  ell(g, x, y - s, s, s * 0.95); g.fillStyle = rad(g, x - s * 0.4, y - s * 1.4, 0, s * 1.6, 0, sh(c, 0.35), 0.7, c, 1, sh(c, -0.25)); g.fill(); ink(g, sh(c, -0.45), 0.6);
  ell(g, x, y - s * 0.7, s * 0.55, s * 0.45); fill(g, sh(c, 0.55));
  circ(g, x - s * 0.35, y - s * 1.15, s * 0.13); fill(g, '#2e2430'); circ(g, x + s * 0.35, y - s * 1.15, s * 0.13); fill(g, '#2e2430');
  P(g, [x - s * 0.15, y - s * 0.95, x + s * 0.15, y - s * 0.95, x, y - s * 0.78]); fill(g, '#f7a95c');
  P(g, [x - s * 0.1, y - s * 1.9, x + s * 0.2, y - s * 2.35, x + s * 0.25, y - s * 1.85]); fill(g, sh(c, -0.2));
}
function book(g, x, y, w, h, c, r, lean) {
  g.save(); g.translate(x, y); if (lean) g.rotate(lean);
  rr(g, 0, -h, w, h, 0.5); g.fillStyle = side(g, 0, w, c, 0.2); g.fill(); ink(g, sh(c, -0.5), 0.5);
  g.fillStyle = rgba('#f6d27a', 0.85); g.fillRect(0.4, -h + 1.5, w - 0.8, 0.6); g.fillRect(0.4, -2.2, w - 0.8, 0.6);
  if (r() < 0.4) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(w * 0.3, -h * 0.65, w * 0.4, h * 0.22); }
  g.restore();
}
function jar(g, x, y, w, h, c, r) {
  rr(g, x - w / 2, y - h, w, h, w * 0.3); g.fillStyle = rgba('#dff1f4', 0.75); g.fill(); ink(g, '#8aa4ad', 0.5);
  rr(g, x - w / 2 + 0.8, y - h * 0.7, w - 1.6, h * 0.66, w * 0.25); fill(g, c);
  rr(g, x - w / 2 - 0.4, y - h - 1.6, w + 0.8, 2, 0.6); fill(g, pick(r, ['#c9a24a', '#d06a5a', '#6a9fd0', '#f3efe6']));
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x - w / 2 + 0.9, y - h + 1, 0.7, h * 0.6);
  if (r() < 0.6) { rr(g, x - w * 0.32, y - h * 0.55, w * 0.64, h * 0.26, 0.4); fill(g, '#fbf4e2'); }
}
function bottle(g, x, y, w, h, c) {
  g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - h * 0.6); g.quadraticCurveTo(x - w / 2, y - h * 0.72, x - w * 0.2, y - h * 0.78); g.lineTo(x - w * 0.2, y - h); g.lineTo(x + w * 0.2, y - h); g.lineTo(x + w * 0.2, y - h * 0.78); g.quadraticCurveTo(x + w / 2, y - h * 0.72, x + w / 2, y - h * 0.6); g.lineTo(x + w / 2, y); g.closePath();
  g.fillStyle = side(g, x - w / 2, x + w / 2, c, 0.25); g.fill(); ink(g, sh(c, -0.5), 0.5);
  rr(g, x - w * 0.22, y - h - 1.4, w * 0.44, 1.6, 0.4); fill(g, '#b98a56');
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(x - w * 0.3, y - h * 0.6, 0.6, h * 0.5);
  rr(g, x - w / 2 + 0.3, y - h * 0.45, w - 0.6, h * 0.2, 0.3); fill(g, '#f6ecd6');
}
function cloth(g, x, y, w, h, c, r) { // hanging garment on a hanger
  g.strokeStyle = '#6a5a52'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(x, y - 2); g.quadraticCurveTo(x + 1.5, y - 3.5, x, y - 4.5); g.stroke();
  g.beginPath(); g.moveTo(x - w * 0.45, y + 1); g.lineTo(x, y - 1.5); g.lineTo(x + w * 0.45, y + 1); ink(g, '#8a6a52', 0.8);
  const dress = r() < 0.45;
  g.beginPath();
  if (dress) { g.moveTo(x - w * 0.3, y); g.lineTo(x + w * 0.3, y); g.lineTo(x + w * 0.22, y + h * 0.35); g.lineTo(x + w * 0.55, y + h); g.lineTo(x - w * 0.55, y + h); g.lineTo(x - w * 0.22, y + h * 0.35); }
  else { g.moveTo(x - w * 0.45, y + 0.5); g.lineTo(x + w * 0.45, y + 0.5); g.lineTo(x + w * 0.62, y + h * 0.38); g.lineTo(x + w * 0.42, y + h * 0.42); g.lineTo(x + w * 0.4, y + h * 0.9); g.lineTo(x - w * 0.4, y + h * 0.9); g.lineTo(x - w * 0.42, y + h * 0.42); g.lineTo(x - w * 0.62, y + h * 0.38); }
  g.closePath(); g.fillStyle = side(g, x - w / 2, x + w / 2, c, 0.18); g.fill(); ink(g, sh(c, -0.45), 0.6);
  if (!dress) { g.strokeStyle = rgba(sh(c, -0.4), 0.6); g.lineWidth = 0.5; g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x, y + h * 0.88); g.stroke(); for (let k = 0; k < 3; k++) { circ(g, x + 1, y + 3 + k * h * 0.22, 0.45); fill(g, '#fff6e0'); } }
  else { g.fillStyle = rgba(sh(c, 0.4), 0.7); g.fillRect(x - w * 0.24, y + h * 0.33, w * 0.48, 1); }
}
function foldStack(g, x, y, w, n, r) {
  for (let i = 0; i < n; i++) {
    const c = pick(r, POP), yy = y - i * 3.2;
    rr(g, x - w / 2 + (r() - 0.5), yy - 3.2, w, 3.2, 1.2); g.fillStyle = lin(g, 0, yy - 3.2, 0, yy, 0, sh(c, 0.2), 1, sh(c, -0.15)); g.fill(); ink(g, sh(c, -0.45), 0.5);
    g.fillStyle = rgba(sh(c, -0.35), 0.5); g.fillRect(x - w / 2 + 2, yy - 1.7, w - 4, 0.5);
  }
}
function tuft(g, x, y, r, c) {
  c = c || '#6faa4f';
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.35; g.strokeStyle = i % 2 ? sh(c, 0.15) : sh(c, -0.1); g.lineWidth = 1; g.beginPath(); g.moveTo(x + (i - 2) * 1.2, y); g.quadraticCurveTo(x + (i - 2) * 1.6, y - 3, x + (i - 2) * 1.2 + Math.cos(a) * 5, y + Math.sin(a) * 5 - 1 - r() * 2); g.stroke(); }
}
function bird(g, x, y, s, c) { // a tiny round 啾啾 bird sitting
  ell(g, x, y - s, s * 1.05, s); g.fillStyle = rad(g, x - s * 0.4, y - s * 1.4, 0, s * 1.6, 0, sh(c, 0.35), 1, sh(c, -0.2)); g.fill(); ink(g, sh(c, -0.5), 0.5);
  ell(g, x + s * 0.2, y - s * 0.6, s * 0.55, s * 0.4); fill(g, sh(c, 0.6));
  circ(g, x + s * 0.45, y - s * 1.25, s * 0.14); fill(g, '#2e2430');
  P(g, [x + s * 0.9, y - s * 1.1, x + s * 1.4, y - s * 0.95, x + s * 0.9, y - s * 0.8]); fill(g, '#f7a95c');
  P(g, [x - s * 0.1, y - s * 1.9, x + s * 0.3, y - s * 2.5, x + s * 0.35, y - s * 1.85]); fill(g, '#ff7f50');
}
function stoneRing(g, cx, y, rx, ry, n, c, r) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2, sx = cx + Math.cos(a) * rx, sy = y + Math.sin(a) * ry;
    const s = 3 + r() * 1.5;
    ell(g, sx, sy, s, s * 0.7); g.fillStyle = lin(g, 0, sy - s, 0, sy + s, 0, sh(c, 0.25), 1, sh(c, -0.25)); g.fill(); ink(g, sh(c, -0.45), 0.6);
  }
}

// ---------------------------------------------------------------- outdoor
PROP_DEFS.lamp = {
  litKey: true,
  bb: (v) => (v === 'floor' ? [-14, -62, 30, 66] : v === 'garden' ? [-11, -42, 24, 46] : [-17, -84, 36, 90]),
  paint(g, o) {
    const v = o.variant;
    if (v === 'floor') {
      const sc = o.c || '#f3d9a8';
      gshadow(g, 2, 0, 9, 3, 0.3);
      ell(g, 0, -1.5, 7, 2.6); g.fillStyle = side(g, -7, 7, '#8a6a52'); g.fill(); ink(g, '#5a4032', 0.7);
      rr(g, -1, -44, 2, 43, 1); g.fillStyle = side(g, -1, 1, BRASS, 0.3); g.fill();
      P(g, [-6, -58, 6, -58, 11, -42, -11, -42]); g.fillStyle = o.lit ? lin(g, 0, -58, 0, -42, 0, '#fff3c8', 1, '#ffc878') : side(g, -11, 11, sc, 0.15); g.fill(); ink(g, sh(sc, -0.45), 0.8);
      g.strokeStyle = rgba(sh(sc, -0.3), 0.5); g.lineWidth = 0.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 2.4, -58); g.lineTo(i * 4.4, -42); g.stroke(); }
      ell(g, 0, -42, 11, 1.6); fill(g, sh(sc, -0.15));
      return;
    }
    if (v === 'garden') {
      gshadow(g, 2, 0, 7, 2.6, 0.3);
      rr(g, -3, -6, 6, 6, 1); fill(g, '#9a958c');
      rr(g, -1.4, -26, 2.8, 21, 1); g.fillStyle = side(g, -1.4, 1.4, IRON, 0.3); g.fill();
      P(g, [-5, -27, 5, -27, 4, -35, -4, -35]); fill(g, o.lit ? '#ffe39a' : '#d4e6ea'); ink(g, IRON, 0.8);
      P(g, [-6, -35, 0, -40, 6, -35]); fill(g, IRON);
      return;
    }
    gshadow(g, 3, 0, 12, 3.8, 0.3);
    rr(g, -8.5, -3, 17, 4, 1.5); g.fillStyle = lin(g, 0, -3, 0, 1, 0, '#d8d1c4', 1, '#a39b8e'); g.fill(); ink(g, '#7a7266', 0.7);
    g.save(); g.translate(0, -2.5);
    P(g, [-6.5, 0, 6.5, 0, 4.5, -7, -4.5, -7]); g.fillStyle = side(g, -6.5, 6.5, IRON, 0.25); g.fill(); ink(g, sh(IRON, -0.4), 0.8);
    rr(g, -7.5, -2, 15, 2.6, 1); fill(g, sh(IRON, 0.05));
    g.restore();
    rr(g, -2, -62, 4, 54, 1.2); g.fillStyle = side(g, -2, 2, IRON, 0.35); g.fill(); ink(g, sh(IRON, -0.45), 0.7);
    for (const yy of [-22, -60]) { rr(g, -3.2, yy, 6.4, 2.4, 1); fill(g, sh(IRON, 0.15)); }
    // little bracket with a hanging flower basket
    g.strokeStyle = IRON; g.lineWidth = 1;
    g.beginPath(); g.moveTo(1.5, -44); g.lineTo(10.5, -44); g.moveTo(1.5, -40); g.quadraticCurveTo(7, -41, 9, -44); g.stroke();
    g.lineWidth = 0.5; g.beginPath(); g.moveTo(10, -44); g.lineTo(7.2, -36); g.moveTo(10, -44); g.lineTo(12.8, -36); g.stroke();
    P(g, [6.2, -36.5, 13.8, -36.5, 12.6, -32.2, 7.4, -32.2]); g.fillStyle = side(g, 6.2, 13.8, '#a5754a', 0.2); g.fill(); ink(g, '#6a4a30', 0.6);
    g.strokeStyle = rgba('#6a4a30', 0.5); g.lineWidth = 0.4; g.beginPath(); g.moveTo(6.8, -34.4); g.lineTo(13.2, -34.4); g.stroke();
    for (const [fx, fy, fc] of [[7.4, -37.6, '#7fae5a'], [12.6, -37.4, '#6f9f4f'], [10, -38.6, '#7fae5a']]) { circ(g, fx, fy, 1.9); fill(g, fc); }
    for (const [fx, fy, fc] of [[8, -38.6, '#f08aa8'], [11.2, -39.2, '#ffd56a'], [12.9, -37.6, '#f08aa8'], [9.4, -37.2, '#ffffff']]) { circ(g, fx, fy, 0.95); fill(g, fc); }
    g.strokeStyle = '#6f9f4f'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(7, -33.5); g.quadraticCurveTo(5.6, -31, 6.4, -28.6); g.moveTo(13, -33.5); g.quadraticCurveTo(14.6, -31.5, 13.8, -29.6); g.stroke();
    circ(g, 6.4, -28.6, 0.8); fill(g, '#f08aa8');
    // scroll arms
    g.strokeStyle = IRON; g.lineWidth = 1.1;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, -56); g.quadraticCurveTo(s * 7, -58, s * 7, -63); g.arc(s * 5.4, -63, 1.6, 0, Math.PI * (s > 0 ? -1 : 1), s > 0); g.stroke(); }
    // lantern
    P(g, [-6.5, -64, 6.5, -64, 5, -76, -5, -76]);
    g.fillStyle = o.lit ? lin(g, 0, -76, 0, -64, 0, '#fff6cc', 1, '#ffc96e') : lin(g, 0, -76, 0, -64, 0, '#e6f2f4', 1, '#b9d4dc'); g.fill(); ink(g, IRON, 1);
    g.fillStyle = IRON; g.fillRect(-0.5, -76, 1, 12);
    if (o.lit) { circ(g, 0, -69, 2.4); fill(g, '#fffbe6'); }
    else { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-4, -74, 1, 8); }
    rr(g, -7.5, -65, 15, 2, 0.8); fill(g, IRON);
    P(g, [-8, -76, 0, -82, 8, -76]); g.fillStyle = side(g, -8, 8, IRON, 0.3); g.fill(); ink(g, sh(IRON, -0.4), 0.7);
    circ(g, 0, -83, 1.4); fill(g, BRASS);
  },
  live(ctx, x, y, t, o) {
    if (!o.lit) return;
    const fl = 0.9 + Math.sin(t * 7.3 + o.seed) * 0.05 + Math.sin(t * 13.1) * 0.03;
    const v = o.variant, ly = v === 'floor' ? y - 48 : v === 'garden' ? y - 31 : y - 70;
    glow(ctx, x, ly, v === 'garden' ? 22 : 42, '#ffc56a', 0.5 * fl);
    glow(ctx, x, y, v === 'garden' ? 20 : 38, '#ffbe6e', 0.34 * fl, v === 'garden' ? 7 : 13);
  },
};
PROP_DEFS.bench = {
  bb: [-30, -34, 62, 40], color: '#b9824f',
  paint(g, o) {
    const c = o.c || WOOD;
    gshadow(g, 4, 0, 27, 5, 0.3);
    // iron frames
    for (const s of [-1, 1]) {
      g.strokeStyle = IRON; g.lineWidth = 2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(s * 20, 0); g.lineTo(s * 20, -12); g.lineTo(s * 21, -30); g.stroke();
      g.beginPath(); g.moveTo(s * 20, -14); g.quadraticCurveTo(s * 26, -15, s * 25, -21); g.stroke();
      g.lineWidth = 1.2; g.beginPath(); g.arc(s * 25, -21, 1.6, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(s * 18, 0); g.lineTo(s * 22, 0); g.stroke();
    }
    // backrest slats
    for (const yy of [-31, -25]) { rr(g, -25, yy, 50, 4.4, 1.6); g.fillStyle = lin(g, 0, yy, 0, yy + 4.4, 0, sh(c, 0.25), 1, sh(c, -0.12)); g.fill(); ink(g, sh(c, -0.5), 0.8); }
    // seat slats (seen from above)
    for (let i = 0; i < 3; i++) { const yy = -18 + i * 3.6; rr(g, -25, yy, 50, 3.4, 1.2); g.fillStyle = lin(g, 0, yy, 0, yy + 3.4, 0, sh(c, 0.3 - i * 0.05), 1, sh(c, 0.05 - i * 0.05)); g.fill(); ink(g, sh(c, -0.5), 0.7); }
    rr(g, -25, -7.4, 50, 3, 1); fill(g, sh(c, -0.2)); ink(g, sh(c, -0.5), 0.7);
    g.fillStyle = rgba(DARK, 0.25); g.fillRect(-24, -4.4, 48, 1.4);
    for (const s of [-1, 1]) { circ(g, s * 22, -16, 0.6); fill(g, '#3a3036'); circ(g, s * 22, -28.8, 0.6); fill(g, '#3a3036'); }
  },
};
PROP_DEFS.fountain = {
  bb: [-48, -78, 98, 88],
  paint(g, o, r) {
    const sc = o.c || STONE;
    gshadow(g, 5, -2, 48, 13, 0.32);
    // basin wall (front)
    const by = -12, rx = 42, ry = 15;
    g.save();
    g.beginPath(); g.moveTo(-rx, by); g.ellipse(0, by, rx, ry, 0, Math.PI, 0, true); g.lineTo(rx, by + 10); g.ellipse(0, by + 10, rx, ry, 0, 0, Math.PI); g.closePath(); g.clip();
    texStone(g, -rx, by - 2, rx * 2, 30, sc, r, 6);
    g.fillStyle = lin(g, -rx, 0, rx, 0, 0, 'rgba(255,250,236,0.2)', 0.5, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.28)); g.fillRect(-rx, by - 4, rx * 2, 34);
    g.restore();
    g.beginPath(); g.moveTo(-rx, by); g.lineTo(-rx, by + 10); g.ellipse(0, by + 10, rx, ry, 0, Math.PI, 0, true); g.lineTo(rx, by); ink(g, sh(sc, -0.5), 1);
    // rim ring
    ell(g, 0, by, rx, ry); g.fillStyle = lin(g, 0, by - ry, 0, by + ry, 0, sh(sc, 0.35), 1, sh(sc, 0.05)); g.fill(); ink(g, sh(sc, -0.5), 1);
    // water
    ell(g, 0, by + 0.5, rx - 5, ry - 4); g.fillStyle = lin(g, 0, by - ry, 0, by + ry, 0, '#4f9fc8', 0.5, '#6cc4e0', 1, '#8fd8ec'); g.fill(); ink(g, rgba('#2e6f96', 0.6), 0.8);
    g.fillStyle = 'rgba(30,70,110,0.25)'; ell(g, 0, by - 3, rx - 8, ry - 8); g.fill();
    for (let i = 0; i < 5; i++) { ell(g, -20 + r() * 40, by + 2 + r() * 6, 1.6, 1); fill(g, pick(r, ['#f0b04a', '#ff8f6a', '#fff2e0'])); }
    // pedestal column
    rr(g, -5, -46, 10, 36, 2); g.fillStyle = side(g, -5, 5, sc, 0.25); g.fill(); ink(g, sh(sc, -0.5), 0.8);
    ell(g, 0, -11, 8, 3); fill(g, rgba('#2e6f96', 0.4));
    // upper bowl
    g.beginPath(); g.moveTo(-17, -46); g.quadraticCurveTo(-14, -36, 0, -35); g.quadraticCurveTo(14, -36, 17, -46); g.closePath();
    g.fillStyle = side(g, -17, 17, sc, 0.22); g.fill(); ink(g, sh(sc, -0.5), 0.8);
    ell(g, 0, -46, 17, 5); g.fillStyle = sh(sc, 0.3); g.fill(); ink(g, sh(sc, -0.5), 0.8);
    ell(g, 0, -46, 13.5, 3.4); g.fillStyle = lin(g, 0, -49, 0, -43, 0, '#4f9fc8', 1, '#8fd8ec'); g.fill();
    // a little stone bird on top that spouts the water
    rr(g, -2.5, -54, 5, 8, 1.5); fill(g, sh(sc, 0.05)); ink(g, sh(sc, -0.5), 0.6);
    ell(g, 0, -58, 5, 4.2); g.fillStyle = side(g, -5, 5, sc, 0.25); g.fill(); ink(g, sh(sc, -0.5), 0.7);
    circ(g, 2.6, -60.5, 2.6); g.fillStyle = side(g, 0, 5, sc, 0.25); g.fill(); ink(g, sh(sc, -0.5), 0.6);
    P(g, [4.8, -60.6, 7.4, -60, 4.8, -59.2]); fill(g, sh(sc, -0.15));
    P(g, [1.6, -63, 1, -66, 3.4, -63]); fill(g, sh(sc, -0.1));
    circ(g, 3.2, -61.2, 0.5); fill(g, '#5a5060');
  },
  live(ctx, x, y, t) {
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    // spout arc from the stone bird's beak into the bowl
    ctx.strokeStyle = 'rgba(220,245,255,0.85)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(7.2, -60); ctx.quadraticCurveTo(12 + Math.sin(t * 5) * 0.4, -60, 11, -47); ctx.stroke();
    // curtain of water falling from the upper bowl rim
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.12 + (i / 8) * 0.76), px = Math.cos(a) * 16.5, py = -45 + Math.sin(a) * 4.6;
      const wob = Math.sin(t * 6 + i) * 0.5;
      ctx.strokeStyle = `rgba(220,245,255,${0.35 + 0.25 * Math.sin(t * 9 + i * 2)})`; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px * 1.25 + wob, py + 8, px * 1.32, -14 + Math.sin(a) * 6); ctx.stroke();
    }
    // ripples on the basin
    for (let k = 0; k < 3; k++) {
      const u = (t * 0.45 + k / 3) % 1, rx = 18 + u * 20;
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - u)})`; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.ellipse(0, -11.5, rx, rx * 0.3, 0, 0, TAU); ctx.stroke();
    }
    // sparkles
    for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i * 0.37) % 1; ctx.fillStyle = `rgba(255,255,255,${Math.sin(u * Math.PI)})`; ctx.fillRect(-26 + i * 15 + Math.sin(i * 7) * 4, -15 + (i % 2) * 6, 1.2, 1.2); }
    ctx.restore();
  },
};
PROP_DEFS.well = {
  bb: [-26, -70, 54, 76],
  paint(g, o, r) {
    gshadow(g, 4, 0, 22, 6, 0.32);
    // posts
    for (const s of [-1, 1]) leg(g, s * 15, -56, -12, 3.4, '#8a5a34');
    // crank axle
    rr(g, -17, -45, 34, 2.6, 1.2); fill(g, '#7a5032');
    g.strokeStyle = IRON; g.lineWidth = 1.2; g.beginPath(); g.moveTo(17, -44); g.lineTo(21, -44); g.lineTo(21, -39); g.stroke();
    // rope + bucket
    g.strokeStyle = '#c9a874'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0, -43); g.lineTo(0, -30); g.stroke();
    g.fillStyle = '#c9a874'; for (let i = -6; i < 6; i += 1.6) g.fillRect(i, -45, 1, 3.4);
    P(g, [-4, -30, 4, -30, 3, -23, -3, -23]); g.fillStyle = side(g, -4, 4, '#a8724a'); g.fill(); ink(g, '#6a4630', 0.7);
    g.fillStyle = IRON; g.fillRect(-4, -28.5, 8, 0.8);
    // stone drum
    const sc = o.c || '#bdb6aa';
    g.save(); cylPath(g, 0, -1, 17, 13, 6); g.clip();
    texStone(g, -18, -22, 36, 24, sc, r, 5.5);
    g.fillStyle = lin(g, -17, 0, 17, 0, 0, 'rgba(255,250,236,0.2)', 0.5, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.3)); g.fillRect(-18, -22, 36, 24);
    g.restore();
    cylPath(g, 0, -1, 17, 13, 6); ink(g, sh(sc, -0.5), 0.9);
    ell(g, 0, -14, 17, 6); g.fillStyle = sh(sc, 0.3); g.fill(); ink(g, sh(sc, -0.5), 0.9);
    ell(g, 0, -14, 13, 4.2); g.fillStyle = lin(g, 0, -18, 0, -10, 0, '#1f2a3a', 1, '#3f6f8f'); g.fill();
    g.fillStyle = 'rgba(160,220,255,0.5)'; ell(g, 3, -12.5, 4, 0.8); g.fill();
    // posts in front part of rim
    // little shingle roof
    const A = [0, -66], Lp = [-22, -52], Rp = [22, -52];
    gablePlane(g, A, Lp, 6, 'shingle', '#c0604a', r, 0.12, { moss: 0.4 });
    P(g, [A[0], A[1], Lp[0], Lp[1], Lp[0], Lp[1] - 6, A[0], A[1] - 6]); ink(g, '#6a3428', 0.8);
    gablePlane(g, A, Rp, 6, 'shingle', '#c0604a', r, -0.2, { moss: 0.4 });
    P(g, [A[0], A[1], Rp[0], Rp[1], Rp[0], Rp[1] - 6, A[0], A[1] - 6]); ink(g, '#6a3428', 0.8);
    g.lineCap = 'round'; g.strokeStyle = '#8a5a34'; g.lineWidth = 2; g.beginPath(); g.moveTo(Lp[0], Lp[1]); g.lineTo(A[0], A[1]); g.lineTo(Rp[0], Rp[1]); g.stroke();
    tuft(g, -18, 1, r); tuft(g, 15, 2, r);
  },
};
PROP_DEFS.stall = {
  bb: [-44, -78, 90, 84], color: '#e0735c', litKey: true, seeded: true,
  paint(g, o, r) {
    const cc = o.c || '#e0735c';
    gshadow(g, 5, 0, 40, 7, 0.3);
    for (const s of [-1, 1]) leg(g, s * 32, -62, 0, 3.4, '#8a5a34');
    box3(g, -36, 0, 72, 18, 12, WOOD, { top: '#d8ad78' });
    g.fillStyle = rgba(sh(WOOD, -0.5), 0.5); for (let i = -34; i < 36; i += 8) g.fillRect(i, -17.5, 0.7, 17);
    // produce crates on the counter
    const fr = [['#e5534b', '#f3b23c'], ['#7fbf4e', '#f08a3c'], ['#9b5fc0', '#f3e07a']][o.seed % 3];
    for (let i = 0; i < 4; i++) {
      const cx = -26 + i * 17.5;
      rr(g, cx - 7.5, -36, 15, 7, 1); g.fillStyle = side(g, cx - 7.5, cx + 7.5, '#c79358', 0.14); g.fill(); ink(g, '#7a5532', 0.6);
      fruitPile(g, cx, -36.5, 14, fr[i % 2], r, 7);
    }
    // little price slate
    rr(g, 18, -15, 12, 9, 1); fill(g, '#3d4a44'); ink(g, '#7a5532', 0.8);
    g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(20, -12); g.lineTo(27, -12); g.moveTo(20, -9); g.lineTo(25, -9); g.stroke();
    // canopy
    paintAwning(g, -40, 40, -70, 14, cc, '#fbf3e4', r, true);
    rr(g, -42, -73, 84, 4, 1.5); g.fillStyle = side(g, -42, 42, sh(cc, -0.1)); g.fill(); ink(g, sh(cc, -0.5), 0.8);
    // hanging lanterns
    for (const s of [-1, 1]) { g.strokeStyle = '#4a3a3e'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(s * 26, -56); g.lineTo(s * 26, -52); g.stroke(); ell(g, s * 26, -49, 3, 3.6); fill(g, o.lit ? '#ffd57e' : '#f08a6a'); ink(g, '#8a3a30', 0.6); g.fillStyle = '#4a3a3e'; g.fillRect(s * 26 - 1.5, -53, 3, 1); }
  },
  live(ctx, x, y, t, o) { if (!o.lit) return; for (const s of [-1, 1]) glow(ctx, x + s * 26, y - 49, 16, '#ffbf6a', 0.45 + Math.sin(t * 5 + s) * 0.05); },
};
PROP_DEFS.signpost = {
  bb: [-30, -62, 62, 66],
  paint(g, o, r) {
    gshadow(g, 3, 0, 10, 3, 0.3);
    leg(g, 0, -56, 0, 4.4, '#8a5a34');
    ell(g, 0, -56, 2.2, 1); fill(g, '#a8724a');
    const boards = [[-1, -50, '#d8a46a'], [1, -40, '#c99560'], [-1, -30, '#deb07a']];
    for (const [s, yy, c] of boards) {
      const w = 22 + r() * 4;
      const x0 = s < 0 ? -w + 2 : -2, x1 = s < 0 ? 2 : w - 2;
      const tip = s < 0 ? x0 - 5 : x1 + 5;
      g.save(); g.translate(0, yy); g.rotate((r() - 0.5) * 0.08);
      P(g, [x0, -4, x1, -4, ...(s > 0 ? [tip, 0] : []), x1, 4, x0, 4, ...(s < 0 ? [tip, 0] : [])]);
      g.save(); g.translate(1, 1.4); g.fillStyle = sha(0.3); g.fill(); g.restore();
      g.fillStyle = lin(g, 0, -4, 0, 4, 0, sh(c, 0.2), 1, sh(c, -0.15)); g.fill(); ink(g, sh(c, -0.5), 0.8);
      g.strokeStyle = rgba('#5a3a22', 0.7); g.lineWidth = 0.8;
      for (let i = 0; i < 3; i++) { const lx = (s < 0 ? x0 + 3 : x0 + 4) + i * 5.5; g.beginPath(); g.moveTo(lx, -0.8); g.lineTo(lx + 3.5, -0.8 + (r() - 0.5)); g.stroke(); }
      circ(g, 0, 0, 0.8); fill(g, '#4a3a3e');
      g.restore();
    }
    bird(g, 0, -56, 3.2, '#ffd36e');
    tuft(g, -4, 1, r); tuft(g, 5, 1.5, r);
  },
};
PROP_DEFS.noticeboard = {
  bb: [-32, -66, 66, 72], seeded: true,
  paint(g, o, r) {
    gshadow(g, 4, 0, 26, 5, 0.3);
    for (const s of [-1, 1]) leg(g, s * 22, -56, 0, 3.6, '#8a5a34');
    rr(g, -27, -54, 54, 34, 2); g.fillStyle = side(g, -27, 27, '#8a5a34', 0.15); g.fill(); ink(g, '#5a3a22', 1);
    rr(g, -24, -51, 48, 28, 1); fill(g, '#c9996a');
    g.fillStyle = 'rgba(120,80,50,0.35)'; for (let i = 0; i < 160; i++) g.fillRect(-24 + r() * 48, -51 + r() * 28, 0.7, 0.7);
    const papers = [['#fffaf0', -18, -47], ['#ffe9a8', -4, -48], ['#d8ecff', 10, -46], ['#ffd6de', -12, -35], ['#e4f5d4', 5, -36]];
    for (const [pc, px, py] of papers) {
      if (r() < 0.12) continue;
      g.save(); g.translate(px + 5, py + 6); g.rotate((r() - 0.5) * 0.25);
      rr(g, -6, -6, 12, 12, 0.5); g.save(); g.translate(0.8, 1); fill(g, sha(0.25)); g.restore(); fill(g, pc);
      g.fillStyle = 'rgba(90,70,70,0.55)'; for (let k = 0; k < 3; k++) g.fillRect(-4, -3 + k * 2.6, 6 + (r() - 0.5) * 3, 0.6);
      if (r() < 0.4) { circ(g, 2.5, 3, 1.6); fill(g, rgba(pick(r, POP), 0.8)); }
      circ(g, 0, -5, 1); fill(g, pick(r, ['#e5534b', '#3f7ac9', '#f3b23c']));
      g.restore();
    }
    // little roof cap
    rr(g, -31, -60, 62, 6, 2); g.fillStyle = lin(g, 0, -60, 0, -54, 0, '#d06a50', 1, '#9a4632'); g.fill(); ink(g, '#6a3428', 0.8);
    g.fillStyle = 'rgba(255,240,220,0.35)'; for (let i = -29; i < 29; i += 5) g.fillRect(i, -59.4, 3.4, 0.7);
    tuft(g, -22, 1, r); tuft(g, 23, 1, r);
  },
};
PROP_DEFS.mailbox = {
  bb: [-12, -40, 26, 44], color: '#e0684f',
  paint(g, o, r) {
    const c = o.c || '#e0684f';
    gshadow(g, 2, 0, 7, 2.4, 0.3);
    leg(g, 0, -20, 0, 3.4, '#8a5a34');
    // box: rounded loaf seen from the front-top
    g.beginPath(); g.moveTo(-8, -18); g.lineTo(-8, -28); g.arc(0, -28, 8, Math.PI, 0); g.lineTo(8, -18); g.closePath();
    g.fillStyle = side(g, -8, 8, c, 0.2); g.fill(); ink(g, sh(c, -0.5), 0.9);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-6.5, -30, 1, 10);
    rr(g, -5.5, -27, 11, 7, 1); ink(g, sh(c, -0.45), 0.6);
    rr(g, -2.5, -26, 5, 1.4, 0.6); fill(g, '#3a2c33');
    circ(g, 4, -22.5, 0.9); fill(g, BRASS);
    // flag
    rr(g, 8, -32, 1.4, 12, 0.6); fill(g, IRON);
    P(g, [9.4, -32, 15, -30.2, 9.4, -28.4]); fill(g, '#ffd35c'); ink(g, '#b8902a', 0.5);
    // a letter peeking
    P(g, [-3, -33, 3, -34.5, 3.6, -31.6, -2.6, -30.4]); fill(g, '#fffaf0'); ink(g, '#a99c90', 0.4);
    tuft(g, -3, 1, r);
  },
};
PROP_DEFS.crate = {
  bb: [-16, -32, 34, 36], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#c79358';
    gshadow(g, 3, 0, 15, 4, 0.3);
    box3(g, -12, 0, 24, 15, 8, c, { r: 1 });
    // planks + brace
    g.fillStyle = rgba(sh(c, -0.5), 0.6); g.fillRect(-12, -10, 24, 0.7); g.fillRect(-12, -5, 24, 0.7);
    g.strokeStyle = sh(c, -0.25); g.lineWidth = 2.2; g.beginPath(); g.moveTo(-10, -2); g.lineTo(10, -13); g.stroke();
    g.strokeStyle = rgba(sh(c, -0.55), 0.6); g.lineWidth = 0.5; g.beginPath(); g.moveTo(-10, -0.8); g.lineTo(10, -11.8); g.stroke();
    for (const [px, py] of [[-10.5, -13.5], [10.5, -13.5], [-10.5, -1.5], [10.5, -1.5]]) { circ(g, px, py, 0.6); fill(g, '#4a3a3e'); }
    grain(g, -12, -15, 24, 14, c, r, 3);
    // contents
    const k = o.seed % 4;
    if (k === 0) fruitPile(g, 0, -17, 20, '#e5534b', r, 12);
    else if (k === 1) fruitPile(g, 0, -17, 20, '#f39a3c', r, 12);
    else if (k === 2) { for (let i = 0; i < 6; i++) { const cx = -8 + i * 3.2; P(g, [cx - 1.4, -18, cx + 1.4, -18, cx + 0.3, -12, cx - 0.3, -12]); fill(g, '#f08a3c'); g.strokeStyle = '#5f9e4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, -18); g.lineTo(cx - 1.5, -23); g.moveTo(cx, -18); g.lineTo(cx + 1.5, -22); g.stroke(); } }
    else { for (let i = 0; i < 18; i++) { g.strokeStyle = pick(r, ['#f3d98a', '#e2bf62']); g.lineWidth = 0.7; const sx = -10 + r() * 20; g.beginPath(); g.moveTo(sx, -16); g.lineTo(sx + (r() - 0.5) * 5, -19 - r() * 3); g.stroke(); } }
  },
};
PROP_DEFS.barrel = {
  bb: [-14, -32, 30, 36], color: '#b9824f',
  paint(g, o, r) {
    const c = o.c || '#b07a48';
    gshadow(g, 3, 0, 13, 4, 0.3);
    const h = 24, rx = 10, ry = 3.8;
    const body = (q) => { q.beginPath(); q.moveTo(-rx + 1, -h); q.quadraticCurveTo(-rx - 2.6, -h / 2, -rx + 1, 0); q.ellipse(0, 0, rx - 1, ry, 0, Math.PI, 0, true); q.quadraticCurveTo(rx + 2.6, -h / 2, rx - 1, -h); q.closePath(); };
    body(g); g.fillStyle = side(g, -rx - 2, rx + 2, c, 0.22); g.fill();
    g.save(); body(g); g.clip();
    g.strokeStyle = rgba(sh(c, -0.5), 0.55); g.lineWidth = 0.6;
    for (let i = -3; i <= 3; i++) { const sx = i * 3.1; g.beginPath(); g.moveTo(sx * 0.9, -h); g.quadraticCurveTo(sx * 1.25, -h / 2, sx * 0.9, ry); g.stroke(); }
    for (const yy of [-h + 4, -5]) { g.fillStyle = lin(g, 0, yy, 0, yy + 2.4, 0, '#6a6470', 1, '#3e3844'); g.fillRect(-rx - 3, yy, rx * 2 + 6, 2.4); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-rx - 3, yy, rx * 2 + 6, 0.5); }
    g.restore();
    body(g); ink(g, sh(c, -0.5), 0.9);
    ell(g, 0, -h, rx - 1, ry); g.fillStyle = lin(g, 0, -h - ry, 0, -h + ry, 0, sh(c, 0.3), 1, sh(c, 0.05)); g.fill(); ink(g, sh(c, -0.5), 0.8);
    g.strokeStyle = rgba(sh(c, -0.45), 0.5); g.lineWidth = 0.5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 3, -h - ry * 0.9); g.lineTo(i * 3, -h + ry * 0.9); g.stroke(); }
    ell(g, -3, -h - 0.6, 3, 0.8); fill(g, 'rgba(255,255,255,0.3)');
  },
};
PROP_DEFS.cart = {
  bb: [-40, -44, 82, 50], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#b9824f';
    gshadow(g, 4, 0, 34, 5, 0.3);
    // handles
    g.lineCap = 'round'; g.strokeStyle = sh(c, -0.25); g.lineWidth = 2.4; g.beginPath(); g.moveTo(14, -16); g.lineTo(36, -20); g.stroke();
    g.strokeStyle = sh(c, 0.1); g.lineWidth = 1.2; g.beginPath(); g.moveTo(14, -16.5); g.lineTo(36, -20.5); g.stroke();
    // front leg
    leg(g, -24, -14, 0, 2.6, sh(c, -0.2));
    // load
    const k = o.seed % 3;
    if (k === 0) { for (let i = 0; i < 5; i++) { const px = -22 + i * 9 + r() * 2, py = -26 - (i % 2) * 3; ell(g, px, py, 5.4, 4.4); g.fillStyle = rad(g, px - 2, py - 2, 0, 6.5, 0, '#ffc06a', 0.6, '#f08a2c', 1, '#b85a1c'); g.fill(); ink(g, '#8a4012', 0.6); g.strokeStyle = '#5f7a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py - 4); g.lineTo(px + 1, py - 6.5); g.stroke(); } }
    else if (k === 1) { paintHayBale(g, -12, -20, 22, 10, r); paintHayBale(g, 6, -20, 14, 9, r); }
    else { for (let i = 0; i < 3; i++) { const px = -18 + i * 13; rr(g, px - 6, -32, 12, 13, 5); g.fillStyle = side(g, px - 6, px + 6, '#e9d8b4', 0.15); g.fill(); ink(g, '#a8906a', 0.7); g.fillStyle = '#a8906a'; g.fillRect(px - 4, -30, 8, 0.8); } }
    // bed
    box3(g, -30, -12, 46, 10, 7, c, { r: 1 });
    g.fillStyle = rgba(sh(c, -0.5), 0.6); g.fillRect(-30, -17, 46, 0.7);
    grain(g, -30, -22, 46, 10, c, r, 3);
    // wheel (side view)
    const wx = -4, wy = -10;
    circ(g, wx, wy, 10); ink(g, '#5a3a22', 3);
    circ(g, wx, wy, 10); ink(g, sh(c, -0.1), 1.6);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; line(g, wx, wy, wx + Math.cos(a) * 9, wy + Math.sin(a) * 9, sh(c, -0.25), 1.2); }
    circ(g, wx, wy, 2.2); fill(g, '#5a4a52'); circ(g, wx - 0.6, wy - 0.6, 0.7); fill(g, '#a49ab0');
  },
};
PROP_DEFS.fence = {
  bb: [-22, -30, 44, 34],
  paint(g, o, r) { g.save(); g.translate(-16, 0); paintFenceH(g, ['wood', 'picket', 'stone', 'hedge'].includes(o.variant) ? o.variant : 'wood', 32, 0, o.c || (o.variant === 'picket' ? '#f7f1e6' : o.variant === 'stone' ? '#c3bcb0' : o.variant === 'hedge' ? '#6aa84f' : '#b9824f'), r); g.restore(); },
};
PROP_DEFS.gate = {
  bb: [-34, -54, 70, 60],
  paint(g, o, r) {
    const c = o.c || '#c49260';
    gshadow(g, 4, 0, 30, 4, 0.3);
    for (const s of [-1, 1]) {
      rr(g, s * 27 - 3.5, -40, 7, 40, 1); g.fillStyle = side(g, s * 27 - 3.5, s * 27 + 3.5, '#8a5a34', 0.16); g.fill(); ink(g, '#5a3a22', 0.8);
      P(g, [s * 27 - 4.5, -40, s * 27, -45, s * 27 + 4.5, -40]); fill(g, '#7a4e2e'); ink(g, '#5a3a22', 0.6);
      circ(g, s * 27, -46, 1.6); fill(g, BRASS);
    }
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -23 : 0.6, w = 22.4;
      g.save(); g.translate(x0, 0);
      for (let i = 0; i < 5; i++) { const px = 1 + i * 4.3; const top = -28 - Math.sin(((i + (s < 0 ? 0 : 5)) / 10) * Math.PI) * 5; rr(g, px, top, 3.6, -top - 4, 1); g.fillStyle = side(g, px, px + 3.6, c, 0.12); g.fill(); ink(g, sh(c, -0.5), 0.6); }
      rr(g, 0, -24, w, 3, 1); fill(g, sh(c, -0.12)); ink(g, sh(c, -0.5), 0.6);
      rr(g, 0, -11, w, 3, 1); fill(g, sh(c, -0.12)); ink(g, sh(c, -0.5), 0.6);
      g.strokeStyle = sh(c, -0.15); g.lineWidth = 2.4; g.beginPath(); g.moveTo(s < 0 ? 1 : w - 1, -10); g.lineTo(s < 0 ? w - 1 : 1, -22); g.stroke();
      g.restore();
    }
    g.fillStyle = IRON; g.fillRect(-1.6, -19, 3.2, 2.4);
    tuft(g, -30, 1, r); tuft(g, 31, 1, r);
  },
};
PROP_DEFS.bridge = {
  bb: [-60, -56, 122, 70],
  paint(g, o, r) {
    const c = o.c || '#b9824f';
    const deck = (x) => -10 - 12 * Math.cos((x / 52) * (Math.PI / 2));
    blur(g, (q) => { q.beginPath(); for (let x = -50; x <= 52; x += 4) q.lineTo(x + 4, deck(x) + 18); for (let x = 52; x >= -50; x -= 4) q.lineTo(x + 6, 8); q.closePath(); }, sha(0.35), 5);
    // back railing
    const rail = (dy, k) => {
      for (let x = -48; x <= 48; x += 16) { rr(g, x - 1.6, deck(x) + dy - 12, 3.2, 12, 1); g.fillStyle = side(g, x - 1.6, x + 1.6, sh(c, k), 0.15); g.fill(); ink(g, sh(c, -0.5), 0.6); }
      g.lineCap = 'round'; g.strokeStyle = sh(c, -0.45); g.lineWidth = 3.4; g.beginPath(); for (let x = -50; x <= 50; x += 4) g.lineTo(x, deck(x) + dy - 11); g.stroke();
      g.strokeStyle = sh(c, k + 0.12); g.lineWidth = 2.2; g.beginPath(); for (let x = -50; x <= 50; x += 4) g.lineTo(x, deck(x) + dy - 11.4); g.stroke();
    };
    rail(-12, -0.15);
    // deck planks
    for (let x = -52; x < 52; x += 4.2) {
      const y0 = deck(x) - 12, y1 = deck(x);
      const cc = jit(sh(c, 0.18), r, 0.07);
      P(g, [x, y0, x + 4, deck(x + 4) - 12, x + 4, deck(x + 4), x, y1]); g.fillStyle = lin(g, 0, y0, 0, y1, 0, sh(cc, 0.12), 1, sh(cc, -0.08)); g.fill(); ink(g, rgba(sh(c, -0.5), 0.7), 0.5);
    }
    // side beam
    g.beginPath(); for (let x = -52; x <= 52; x += 4) g.lineTo(x, deck(x)); for (let x = 52; x >= -52; x -= 4) g.lineTo(x, deck(x) + 6); g.closePath();
    g.fillStyle = lin(g, 0, -22, 0, 0, 0, sh(c, -0.1), 1, sh(c, -0.3)); g.fill(); ink(g, sh(c, -0.5), 0.8);
    // arch underside
    g.strokeStyle = sh(c, -0.35); g.lineWidth = 2; g.beginPath(); for (let x = -40; x <= 40; x += 4) g.lineTo(x, deck(x) + 6 + 3 * Math.cos((x / 40) * (Math.PI / 2))); g.stroke();
    for (const x of [-52, 52]) { rr(g, x - 3, deck(x) - 3, 6, 9, 1); fill(g, '#9a958c'); ink(g, '#6a655c', 0.6); }
    rail(0, 0);
    for (const x of [-50, 50]) { rr(g, x - 2.6, deck(x) - 18, 5.2, 18, 1); g.fillStyle = side(g, x - 2.6, x + 2.6, c, 0.15); g.fill(); ink(g, sh(c, -0.5), 0.7); circ(g, x, deck(x) - 19, 2.2); fill(g, sh(c, 0.15)); ink(g, sh(c, -0.5), 0.6); }
  },
};
PROP_DEFS.dock = {
  bb: [-40, -48, 82, 62],
  paint(g, o, r) {
    const c = o.c || '#b48552';
    blur(g, (q) => q.rect(-30, -4, 66, 10), sha(0.35), 4);
    // piles into the water
    for (const x of [-28, -2, 26]) {
      rr(g, x - 3, -10, 6, 14, 2); g.fillStyle = side(g, x - 3, x + 3, '#7a5032', 0.15); g.fill(); ink(g, '#4a3020', 0.7);
      g.fillStyle = 'rgba(40,90,120,0.35)'; g.fillRect(x - 3, 0, 6, 4);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x - 2.4, -9, 0.8, 8);
      ell(g, x, 0, 5, 1.4); ink(g, 'rgba(255,255,255,0.45)', 0.6);
    }
    // deck
    for (let i = 0; i < 7; i++) {
      const yy = -40 + i * 4.4, cc = jit(sh(c, 0.12 - i * 0.02), r, 0.06);
      rr(g, -34, yy, 68, 4.2, 0.8); g.fillStyle = lin(g, 0, yy, 0, yy + 4.2, 0, sh(cc, 0.15), 1, sh(cc, -0.1)); g.fill(); ink(g, sh(c, -0.5), 0.5);
      for (const nx of [-31, 0, 31]) { circ(g, nx, yy + 2.1, 0.45); fill(g, '#4a3a3e'); }
      let jx = -34 + 10 + r() * 30; g.fillStyle = rgba(sh(c, -0.5), 0.7); g.fillRect(jx, yy, 0.6, 4.2);
    }
    rr(g, -35, -9.5, 70, 5, 1); g.fillStyle = lin(g, 0, -9.5, 0, -4.5, 0, sh(c, -0.15), 1, sh(c, -0.35)); g.fill(); ink(g, sh(c, -0.5), 0.7);
    // bollard + rope coil
    cyl(g, 24, -14, 3.4, 7, '#6a5a52', 1.4);
    for (let k = 0; k < 3; k++) { ell(g, -20, -18, 6 - k * 1.6, 2.4 - k * 0.6); ink(g, '#c9a874', 1.2); }
    ell(g, -20, -18, 6.6, 2.8); ink(g, '#8a6a42', 0.4);
  },
};
// ---------------------------------------------------------------- garden / small
PROP_DEFS.flowerpot = {
  bb: [-12, -32, 26, 36], seeded: true,
  paint(g, o, r) {
    const fc = o.c || pick(r, FLOWERS);
    gshadow(g, 2, 0, 9, 3, 0.3);
    const v = o.variant || ['flower', 'fern', 'cactus', 'flower', 'tulip', 'fern'][o.seed % 6];
    const potC = pick(r, ['#c9774e', '#d9825a', '#e8e1d4', '#7fb0c0']);
    if (v === 'fern') {
      for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.32; const len = 12 + r() * 6; g.strokeStyle = i % 2 ? '#5f9e4a' : '#73b155'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(Math.cos(a) * len * 0.5, -13 + Math.sin(a) * len * 0.7, Math.cos(a) * len, -13 + Math.sin(a) * len * 0.75 + 5); g.stroke(); for (let k = 0.3; k < 1; k += 0.2) { ell(g, Math.cos(a) * len * k, -13 + Math.sin(a) * len * 0.75 * k + 3 * k * k, 1.6, 0.9); fill(g, i % 2 ? '#6aa84f' : '#86c062'); } }
    } else if (v === 'cactus') {
      rr(g, -3.5, -27, 7, 16, 3.5); g.fillStyle = side(g, -3.5, 3.5, '#6fae5a', 0.2); g.fill(); ink(g, '#3f7a36', 0.7);
      rr(g, 3, -22, 4, 7, 2); g.fillStyle = side(g, 3, 7, '#6fae5a'); g.fill(); ink(g, '#3f7a36', 0.6);
      g.fillStyle = '#e8f2c8'; for (let i = 0; i < 8; i++) g.fillRect(-2.5 + r() * 5, -26 + r() * 13, 0.6, 0.6);
      circ(g, 0, -27.5, 1.6); fill(g, fc);
    } else if (v === 'tulip') {
      for (let i = 0; i < 3; i++) { const sx = (i - 1) * 3.4; g.strokeStyle = '#5f9e4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(sx * 0.4, -13); g.lineTo(sx, -24 - (i % 2) * 3); g.stroke(); const ty = -24 - (i % 2) * 3; P(g, [sx - 2.2, ty, sx - 2.4, ty - 4, sx - 1, ty - 2.6, sx, ty - 4.6, sx + 1, ty - 2.6, sx + 2.4, ty - 4, sx + 2.2, ty]); g.fillStyle = side(g, sx - 2.4, sx + 2.4, i === 1 ? sh(fc, 0.2) : fc, 0.2); g.fill(); ink(g, sh(fc, -0.4), 0.5); }
      ell(g, -3, -15, 3, 1.2); fill(g, '#73b155'); ell(g, 3, -16, 3, 1.2); fill(g, '#5f9e4a');
    } else {
      for (let i = 0; i < 10; i++) { ell(g, (r() - 0.5) * 12, -15 - r() * 7, 2.6, 1.8); fill(g, pick(r, ['#5f9e4a', '#73b155', '#86c062'])); }
      for (let i = 0; i < 5; i++) { const fx = (r() - 0.5) * 11, fy = -19 - r() * 7; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circ(g, fx + Math.cos(a) * 1.5, fy + Math.sin(a) * 1.5, 1.2); fill(g, fc); } circ(g, fx, fy, 0.9); fill(g, '#fff0a0'); }
    }
    P(g, [-7, -13, 7, -13, 5.2, 0, -5.2, 0]); g.fillStyle = side(g, -7, 7, potC, 0.2); g.fill(); ink(g, sh(potC, -0.45), 0.8);
    rr(g, -8, -15, 16, 3.4, 1); g.fillStyle = side(g, -8, 8, sh(potC, 0.1), 0.15); g.fill(); ink(g, sh(potC, -0.45), 0.7);
    ell(g, 0, -14.3, 6, 1); fill(g, '#5a3d2c');
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-5, -11, 0.8, 9);
  },
};
PROP_DEFS.planter = {
  bb: [-28, -30, 58, 34], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#a8724a';
    gshadow(g, 3, 0, 26, 4, 0.3);
    for (let i = 0; i < 16; i++) { ell(g, -20 + r() * 40, -14 - r() * 6, 2.8, 2); fill(g, pick(r, ['#5f9e4a', '#73b155', '#86c062', '#4f8a40'])); }
    const fc = [pick(r, FLOWERS), pick(r, FLOWERS)];
    for (let i = 0; i < 9; i++) { const fx = -20 + r() * 40, fy = -18 - r() * 6, cc = fc[i % 2]; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circ(g, fx + Math.cos(a) * 1.4, fy + Math.sin(a) * 1.4, 1.1); fill(g, cc); } circ(g, fx, fy, 0.8); fill(g, '#fff0a0'); }
    box3(g, -24, 0, 48, 11, 4, c, { r: 1 });
    g.fillStyle = rgba(sh(c, -0.5), 0.55); g.fillRect(-24, -5.5, 48, 0.6);
    for (const x of [-24, 20]) { rr(g, x, -12, 4, 12, 0.8); fill(g, sh(c, -0.12)); ink(g, sh(c, -0.5), 0.5); }
    for (let i = 0; i < 4; i++) { const lx = -18 + r() * 36; g.strokeStyle = '#5f9e4a'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(lx, -11); g.quadraticCurveTo(lx + 2, -7, lx, -3 - r() * 3); g.stroke(); ell(g, lx, -3 - r() * 2, 1.4, 1); fill(g, '#73b155'); }
  },
};
// ---------------------------------------------------------------- furniture
PROP_DEFS.table = {
  bb: (v) => (v === 'round' ? [-24, -38, 50, 42] : [-32, -40, 66, 44]), seeded: true,
  paint(g, o, r) {
    if (o.variant === 'round') {
      const cc = o.c || '#f4efe6';
      gshadow(g, 3, 0, 20, 5, 0.3);
      rr(g, -1.6, -18, 3.2, 17, 1); fill(g, '#5a4a52');
      ell(g, 0, -1, 8, 2.4); fill(g, '#5a4a52');
      // cloth
      g.beginPath(); g.moveTo(-20, -24);
      for (let i = 0; i <= 10; i++) { const x = -20 + i * 4; g.quadraticCurveTo(x - 2, -15, x, -17.5); }
      g.lineTo(20, -24); g.closePath(); g.fillStyle = side(g, -20, 20, cc, 0.18); g.fill(); ink(g, sh(cc, -0.4), 0.7);
      ell(g, 0, -25, 20, 7.5); g.fillStyle = lin(g, 0, -32, 0, -18, 0, sh(cc, 0.3), 1, sh(cc, 0.05)); g.fill(); ink(g, sh(cc, -0.4), 0.8);
      g.strokeStyle = rgba('#d0645a', 0.5); g.lineWidth = 0.6; ell(g, 0, -25, 16, 5.6); g.stroke();
      // tiny vase
      rr(g, -2, -33, 4, 6, 1.5); fill(g, '#8ec5e8'); ink(g, '#4a7a9a', 0.5);
      circ(g, -1, -35, 1.4); fill(g, '#ff8fae'); circ(g, 1.4, -35.6, 1.3); fill(g, '#ffd35c');
      return;
    }
    const c = o.c || '#b9824f';
    gshadow(g, 4, 0, 28, 5, 0.3);
    for (const x of [-22, 22]) leg(g, x, -20, -4, 3, sh(c, -0.3));
    for (const x of [-26, 26]) leg(g, x, -16, 0, 3.6, sh(c, -0.12));
    // top
    rr(g, -30, -36, 60, 18, 2); g.fillStyle = lin(g, 0, -36, 0, -18, 0, sh(c, 0.3), 1, sh(c, 0.1)); g.fill();
    g.strokeStyle = rgba(sh(c, -0.4), 0.45); g.lineWidth = 0.5; for (let yy = -32; yy < -19; yy += 4.4) { g.beginPath(); g.moveTo(-29, yy); g.lineTo(29, yy); g.stroke(); }
    rr(g, -30, -36, 60, 18, 2); ink(g, sh(c, -0.5), 0.9);
    rr(g, -30, -19, 60, 5, 1.2); g.fillStyle = side(g, -30, 30, sh(c, -0.05), 0.12); g.fill(); ink(g, sh(c, -0.5), 0.8);
    g.fillStyle = 'rgba(255,250,240,0.4)'; g.fillRect(-28, -18.8, 56, 0.6);
    // items
    const k = o.seed % 3;
    ell(g, -10, -27, 6, 2.4); fill(g, '#fbf7ef'); ink(g, '#c9bfae', 0.6);
    if (k !== 2) fruitPile(g, -10, -27.5, 8, '#e5534b', r, 3);
    rr(g, 8, -32, 5, 6, 1.4); fill(g, '#fbf7ef'); ink(g, '#c9bfae', 0.6);
    g.strokeStyle = '#c9bfae'; g.lineWidth = 0.8; g.beginPath(); g.arc(13.5, -29, 1.6, -Math.PI / 2, Math.PI / 2); g.stroke();
    ell(g, 10.5, -32, 2.5, 0.8); fill(g, '#8a5a3a');
    if (k === 1) { rr(g, 18, -30, 7, 5, 0.6); fill(g, '#5f8fc9'); ink(g, '#3a5a80', 0.5); }
  },
};
PROP_DEFS.chair = {
  bb: [-14, -38, 30, 42], color: '#e58fb0',
  paint(g, o) {
    const c = '#b07a48', cu = o.c || '#e58fb0';
    gshadow(g, 2, 0, 11, 3.2, 0.3);
    const v = o.variant;
    if (v === 'up') {
      leg(g, -8, -12, 0, 2.4, sh(c, -0.1)); leg(g, 8, -12, 0, 2.4, sh(c, -0.1));
      rr(g, -10, -15, 20, 6, 2); fill(g, cu); ink(g, sh(cu, -0.45), 0.7);
      for (const x of [-8, 8]) leg(g, x, -34, -8, 2.8, c);
      rr(g, -10, -35, 20, 5, 1.6); g.fillStyle = side(g, -10, 10, c); g.fill(); ink(g, sh(c, -0.5), 0.7);
      for (const x of [-4, 0, 4]) leg(g, x, -30, -12, 1.8, sh(c, 0.05));
      rr(g, -10, -14, 20, 3, 1); fill(g, sh(c, -0.1)); ink(g, sh(c, -0.5), 0.6);
      return;
    }
    // back (behind the seat)
    for (const x of [-8, 8]) leg(g, x, -36, -14, 2.6, sh(c, -0.05));
    rr(g, -10, -37, 20, 5, 1.6); g.fillStyle = lin(g, 0, -37, 0, -32, 0, sh(c, 0.25), 1, sh(c, -0.05)); g.fill(); ink(g, sh(c, -0.5), 0.7);
    for (const x of [-3.4, 3.4]) leg(g, x, -32, -16, 1.8, sh(c, 0.05));
    // seat + cushion
    rr(g, -10, -17, 20, 9, 2); g.fillStyle = lin(g, 0, -17, 0, -8, 0, sh(c, 0.3), 1, sh(c, 0.1)); g.fill(); ink(g, sh(c, -0.5), 0.7);
    rr(g, -8.5, -17.5, 17, 7, 3); g.fillStyle = lin(g, 0, -17.5, 0, -10.5, 0, sh(cu, 0.3), 1, sh(cu, -0.05)); g.fill(); ink(g, sh(cu, -0.45), 0.6);
    circ(g, 0, -14, 0.6); fill(g, sh(cu, -0.4));
    rr(g, -10, -8.5, 20, 2.6, 1); fill(g, sh(c, -0.15)); ink(g, sh(c, -0.5), 0.6);
    for (const x of [-8, 8]) leg(g, x, -6.5, 0, 2.4, sh(c, -0.1));
  },
};
PROP_DEFS.stool = {
  bb: [-12, -24, 26, 28], color: '#7fb0c0',
  paint(g, o) {
    const c = '#b07a48', cu = o.c || '#7fb0c0';
    gshadow(g, 2, 0, 10, 3, 0.3);
    for (const [x0, x1] of [[-5, -7.5], [5, 7.5], [0, 0]]) { g.strokeStyle = sh(c, x0 === 0 ? -0.3 : -0.1); g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, -12); g.lineTo(x1, x0 === 0 ? -3 : 0); g.stroke(); }
    ell(g, 0, -6, 6, 1.8); ink(g, sh(c, -0.2), 1);
    cyl(g, 0, -13, 8, 3, c, 3);
    ell(g, 0, -16.5, 7, 2.6); g.fillStyle = lin(g, 0, -19, 0, -14, 0, sh(cu, 0.3), 1, sh(cu, -0.05)); g.fill(); ink(g, sh(cu, -0.45), 0.6);
  },
};
PROP_DEFS.counter = {
  bb: [-38, -50, 78, 56], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#a8724a';
    gshadow(g, 4, 0, 36, 5, 0.3);
    box3(g, -34, 0, 68, 26, 13, c, { top: '#e2c49a' });
    for (let i = 0; i < 4; i++) { const px = -31 + i * 16.5; rr(g, px, -22, 13.5, 18, 1.2); ink(g, rgba(sh(c, -0.5), 0.6), 0.8); g.fillStyle = 'rgba(255,240,220,0.22)'; g.fillRect(px + 0.5, -21.5, 12.5, 0.6); }
    rr(g, -34, -3, 68, 3, 0.6); fill(g, sh(c, -0.3));
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-30, -37, 26, 1);
    // register
    const k = o.seed % 2;
    box3(g, 10, -28, 16, 6, 6, '#c9c2d6', { r: 1.5 });
    rr(g, 13, -45, 10, 6, 1); fill(g, '#3a3440'); g.fillStyle = '#9dff8a'; g.fillRect(14.5, -43.5, 6, 2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { rr(g, 12 + i * 4.4, -38 + j * 2.6, 3.4, 2, 0.5); fill(g, '#fbf7ef'); }
    // bell + candy jar
    ell(g, -12, -30, 4, 1.4); fill(g, '#8a7a5a');
    g.beginPath(); g.moveTo(-15, -30); g.quadraticCurveTo(-15, -35.5, -12, -35.5); g.quadraticCurveTo(-9, -35.5, -9, -30); g.closePath(); g.fillStyle = side(g, -15, -9, BRASS, 0.3); g.fill(); ink(g, '#8a6420', 0.5);
    circ(g, -12, -36.3, 0.8); fill(g, BRASS);
    if (k === 0) { rr(g, -27, -39, 9, 10, 3); g.fillStyle = 'rgba(220,240,250,0.7)'; g.fill(); ink(g, '#8aa4ad', 0.6); for (let i = 0; i < 8; i++) { circ(g, -25 + r() * 5, -33 + r() * 3.5, 1.1); fill(g, pick(r, POP)); } rr(g, -27.5, -40.5, 10, 2, 0.6); fill(g, '#e86a5a'); }
    else { for (let i = 0; i < 3; i++) book(g, -28 + i * 4, -29, 3.6, 7 - i, pick(r, POP), r, 0); }
  },
};
PROP_DEFS.shelf = {
  bb: [-28, -66, 58, 70], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#a8724a';
    gshadow(g, 4, 0, 26, 4, 0.3);
    rr(g, -25, -62, 50, 62, 1.5); fill(g, sh(c, -0.42)); ink(g, sh(c, -0.55), 1);
    g.fillStyle = lin(g, 0, -62, 0, 0, 0, rgba(DARK, 0.15), 1, 'rgba(0,0,0,0)'); g.fillRect(-23, -60, 46, 60);
    for (const x of [-25, 21]) { rr(g, x, -62, 4, 62, 1); g.fillStyle = side(g, x, x + 4, c, 0.15); g.fill(); ink(g, sh(c, -0.5), 0.6); }
    const shelves = [-44, -26, -8];
    for (const sy of [-62, ...shelves]) { rr(g, -25, sy, 50, 3.4, 0.8); g.fillStyle = lin(g, 0, sy, 0, sy + 3.4, 0, sh(c, 0.25), 1, sh(c, -0.1)); g.fill(); ink(g, sh(c, -0.5), 0.6); }
    rr(g, -25, -3, 50, 3, 0.6); fill(g, sh(c, -0.2));
    for (const sy of shelves) {
      let x = -20;
      while (x < 18) {
        const k = r(), cc = pick(r, POP);
        if (k < 0.35) { const w = 4 + r() * 2, h = 7 + r() * 5; jar(g, x + w / 2, sy, w, h, cc, r); x += w + 1.6; }
        else if (k < 0.6) { const w = 3 + r() * 1.4, h = 10 + r() * 4; bottle(g, x + w / 2, sy, w, h, pick(r, ['#7fbf9a', '#c9704a', '#6a9fd0', '#d9b24a', '#a86ab0'])); x += w + 1.4; }
        else if (k < 0.85) { const w = 6 + r() * 3, h = 5 + r() * 5; rr(g, x, sy - h, w, h, 0.6); g.fillStyle = side(g, x, x + w, cc, 0.15); g.fill(); ink(g, sh(cc, -0.45), 0.5); g.fillStyle = 'rgba(255,250,240,0.6)'; g.fillRect(x + 1, sy - h * 0.6, w - 2, h * 0.25); x += w + 1.2; }
        else { ell(g, x + 4, sy - 3.5, 4, 3.6); g.fillStyle = side(g, x, x + 8, '#d8c08a', 0.15); g.fill(); ink(g, '#9a8050', 0.5); g.fillStyle = '#9a8050'; g.fillRect(x + 2, sy - 6.5, 4, 0.7); x += 9; }
      }
    }
    // top: a plant and a lantern
    paintPot(g, -14, -62, 3.4, '#d9825a', r, null);
    rr(g, 10, -70, 6, 8, 1.5); fill(g, '#e8d8b4'); ink(g, '#9a8050', 0.6);
  },
};
PROP_DEFS.bookshelf = {
  bb: [-28, -74, 58, 78], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#8a5a3a';
    gshadow(g, 4, 0, 26, 4, 0.3);
    rr(g, -25, -66, 50, 66, 1.5); fill(g, sh(c, -0.45)); ink(g, sh(c, -0.6), 1);
    g.fillStyle = lin(g, 0, -66, 0, 0, 0, rgba(DARK, 0.22), 1, 'rgba(0,0,0,0)'); g.fillRect(-23, -64, 46, 64);
    for (const x of [-25, 21]) { rr(g, x, -66, 4, 66, 1); g.fillStyle = side(g, x, x + 4, c, 0.15); g.fill(); ink(g, sh(c, -0.55), 0.6); }
    // crown
    rr(g, -27, -70, 54, 5, 1.5); g.fillStyle = lin(g, 0, -70, 0, -65, 0, sh(c, 0.3), 1, sh(c, -0.05)); g.fill(); ink(g, sh(c, -0.55), 0.7);
    const rows = [-50, -34, -18, -3];
    for (const sy of rows) { rr(g, -23, sy, 46, 3, 0.6); g.fillStyle = lin(g, 0, sy, 0, sy + 3, 0, sh(c, 0.25), 1, sh(c, -0.1)); g.fill(); ink(g, sh(c, -0.55), 0.5); }
    const cols = ['#c9584e', '#3f7ac9', '#e2b44c', '#5f9e6a', '#8f6fb0', '#e8865a', '#f3efe6', '#4a7a7a', '#d97aa0'];
    for (let i = 0; i < 4; i++) {
      const sy = rows[i], top = i === 0 ? -64 : rows[i - 1] + 3, hh = sy - top;
      let x = -22;
      const gapAt = r() < 0.7 ? -10 + r() * 24 : 99;
      while (x < 20) {
        if (Math.abs(x - gapAt) < 3) {
          // decoration: a globe, a little plant or a lying stack
          const k = r();
          if (k < 0.33) { circ(g, x + 4, sy - 5, 4); g.fillStyle = rad(g, x + 3, sy - 6.5, 0, 5, 0, '#bfe6ff', 1, '#4f8fc0'); g.fill(); ink(g, '#2f5a80', 0.5); ell(g, x + 3, sy - 6, 1.8, 1.2); fill(g, '#7fbf6a'); g.fillStyle = BRASS; g.fillRect(x + 3.4, sy - 1.2, 1.2, 1.2); x += 9; }
          else if (k < 0.66) { paintPot(g, x + 4, sy, 2.8, '#d9825a', r, null); x += 9; }
          else { for (let j = 0; j < 3; j++) { rr(g, x, sy - 2.4 - j * 2.4, 9 - j, 2.4, 0.4); fill(g, pick(r, cols)); ink(g, rgba(DARK, 0.4), 0.4); } x += 10; }
          continue;
        }
        const w = 2.6 + r() * 1.8, h = hh * (0.62 + r() * 0.3);
        const lean = r() < 0.08 && x > -18 ? -0.25 : 0;
        book(g, x, sy, w, h, pick(r, cols), r, lean);
        x += w + (lean ? 2.2 : 0.3);
      }
    }
  },
};
PROP_DEFS.bed = {
  bb: [-28, -74, 58, 78], color: '#8ec5e8',
  paint(g, o, r) {
    const q = o.c || '#8ec5e8', w = '#b07a48';
    gshadow(g, 4, 0, 26, 5, 0.32);
    // headboard
    g.beginPath(); g.moveTo(-24, -52); g.lineTo(-24, -64); g.quadraticCurveTo(0, -76, 24, -64); g.lineTo(24, -52); g.closePath();
    g.fillStyle = side(g, -24, 24, w, 0.18); g.fill(); ink(g, sh(w, -0.5), 1);
    g.beginPath(); g.moveTo(-19, -55); g.lineTo(-19, -62); g.quadraticCurveTo(0, -71, 19, -62); g.lineTo(19, -55); g.closePath(); ink(g, rgba(sh(w, -0.45), 0.6), 0.8);
    for (const x of [-24, 24]) { circ(g, x, -66, 2.4); fill(g, sh(w, 0.15)); ink(g, sh(w, -0.5), 0.6); }
    // mattress + sheet
    rr(g, -22, -58, 44, 50, 4); fill(g, '#f8f4ec'); ink(g, '#c9bfae', 0.8);
    // pillow
    rr(g, -15, -56, 30, 11, 5); g.fillStyle = lin(g, 0, -56, 0, -45, 0, '#ffffff', 1, '#e6dfd2'); g.fill(); ink(g, '#c9bfae', 0.7);
    g.strokeStyle = 'rgba(180,170,160,0.6)'; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-8, -51); g.quadraticCurveTo(0, -48, 8, -51); g.stroke();
    // quilt
    rr(g, -23, -42, 46, 34, 3); g.fillStyle = lin(g, 0, -42, 0, -8, 0, sh(q, 0.2), 1, sh(q, -0.08)); g.fill();
    g.save(); rr(g, -23, -42, 46, 34, 3); g.clip();
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) if ((i + j) % 2) { g.fillStyle = rgba(sh(q, 0.45), 0.55); g.fillRect(-23 + i * 9.2, -36 + j * 7, 9.2, 7); }
    g.strokeStyle = rgba(sh(q, -0.35), 0.5); g.lineWidth = 0.5; g.setLineDash([1.4, 1.2]);
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(-23 + i * 9.2, -36); g.lineTo(-23 + i * 9.2, -8); g.stroke(); }
    for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(-23, -36 + j * 7); g.lineTo(23, -36 + j * 7); g.stroke(); }
    g.setLineDash([]);
    g.restore();
    rr(g, -23, -42, 46, 34, 3); ink(g, sh(q, -0.45), 0.9);
    // sheet fold-over
    rr(g, -23, -43, 46, 7, 2.5); g.fillStyle = lin(g, 0, -43, 0, -36, 0, '#ffffff', 1, '#e8e2d6'); g.fill(); ink(g, '#c9bfae', 0.6);
    // quilt drape (front face)
    rr(g, -24, -10, 48, 7, 2); g.fillStyle = side(g, -24, 24, sh(q, -0.12), 0.12); g.fill(); ink(g, sh(q, -0.5), 0.8);
    g.fillStyle = rgba(sh(q, 0.4), 0.6); for (let i = -20; i < 22; i += 6) { circ(g, i, -6.5, 0.8); g.fill(); }
    // footboard + legs
    for (const x of [-23, 23]) leg(g, x, -6, 0, 3, sh(w, -0.1));
  },
};
PROP_DEFS.rug = {
  bb: (v) => (v === 'round' ? [-30, -34, 62, 38] : [-40, -40, 82, 44]), color: '#d9786a',
  paint(g, o, r) {
    const c = o.c || '#d9786a';
    if (o.variant === 'round') {
      ell(g, 0, -16, 28, 15); fill(g, rgba(DARK, 0.12));
      for (let i = 0; i < 4; i++) { ell(g, 0, -17, 27 - i * 6, 14 - i * 3.2); fill(g, i % 2 ? sh(c, 0.35) : c); }
      ell(g, 0, -17, 27, 14); ink(g, sh(c, -0.4), 0.8);
      g.strokeStyle = rgba('#fff6e0', 0.6); g.lineWidth = 0.6; g.setLineDash([1.5, 1.5]); ell(g, 0, -17, 24, 12.4); g.stroke(); g.setLineDash([]);
      return;
    }
    rr(g, -35, -36, 72, 36, 3); fill(g, rgba(DARK, 0.12));
    rr(g, -36, -38, 72, 36, 3); fill(g, c); ink(g, sh(c, -0.4), 0.8);
    rr(g, -32, -35, 64, 30, 2); fill(g, sh(c, 0.35));
    rr(g, -29, -32.5, 58, 25, 2); fill(g, sh(c, -0.05));
    g.strokeStyle = rgba(sh(c, 0.5), 0.8); g.lineWidth = 0.8;
    for (let x = -28; x < 28; x += 6) { P(g, [x, -20, x + 3, -24, x + 6, -20, x + 3, -16]); g.stroke(); }
    P(g, [0, -30, 9, -20, 0, -10, -9, -20]); fill(g, sh(c, 0.45)); P(g, [0, -26, 5, -20, 0, -14, -5, -20]); fill(g, sh(c, -0.25));
    circ(g, 0, -20, 1.6); fill(g, '#f6d27a');
    g.strokeStyle = sh(c, 0.3); g.lineWidth = 0.7;
    for (let y = -36; y < -3; y += 2) { g.beginPath(); g.moveTo(-36, y); g.lineTo(-39, y + (r() - 0.5)); g.moveTo(36, y); g.lineTo(39, y + (r() - 0.5)); g.stroke(); }
  },
};
PROP_DEFS.stove = {
  bb: [-22, -58, 46, 62], color: '#efe6d6',
  paint(g, o) {
    const c = o.c || '#efe6d6';
    gshadow(g, 3, 0, 20, 4, 0.3);
    // backsplash with a little clock
    rr(g, -19, -50, 38, 12, 2); g.fillStyle = side(g, -19, 19, c, 0.12); g.fill(); ink(g, sh(c, -0.5), 0.8);
    circ(g, 0, -44, 3.4); fill(g, '#fffaf0'); ink(g, '#9a8a7a', 0.6);
    for (const x of [-12, -7, 7, 12]) { circ(g, x, -44, 1.6); fill(g, '#5a5060'); }
    box3(g, -19, -1, 38, 26, 12, c, { top: '#4a4250' });
    // burners
    for (const x of [-9, 9]) { ell(g, x, -32.5, 6, 2.6); fill(g, '#2e2832'); ell(g, x, -32.5, 4, 1.6); ink(g, '#6a6070', 0.6); }
    // oven door
    rr(g, -15, -22, 30, 17, 2); g.fillStyle = side(g, -15, 15, sh(c, 0.05), 0.12); g.fill(); ink(g, sh(c, -0.5), 0.8);
    rr(g, -10, -19, 20, 9, 1.5); fill(g, '#3a3036');
    g.fillStyle = 'rgba(255,170,90,0.35)'; g.fillRect(-9, -13, 18, 2.5);
    g.fillStyle = 'rgba(255,255,255,0.35)'; P(g, [-8, -10, -4, -19, -2, -19, -6, -10]); g.fill();
    rr(g, -11, -24, 22, 1.8, 0.9); fill(g, '#b9b2c0');
    rr(g, -19, -2, 38, 3, 0.6); fill(g, '#4a4250');
    for (const x of [-17, 17]) { rr(g, x - 1.5, -1, 3, 2, 0.5); fill(g, '#4a4250'); }
    // pot on the left burner, kettle on the right
    cylPath(g, -9, -33, 6, 7, 2.2); g.fillStyle = side(g, -15, -3, '#d9574b', 0.22); g.fill(); ink(g, '#8a2a2a', 0.7);
    ell(g, -9, -40, 6, 2.2); fill(g, '#e8706a'); ink(g, '#8a2a2a', 0.6);
    rr(g, -10.5, -42.5, 3, 1.6, 0.6); fill(g, '#5a5060');
    for (const s of [-1, 1]) { rr(g, -9 + s * 6.5 - 1, -38, 2, 1.4, 0.6); fill(g, '#5a5060'); }
    g.beginPath(); g.moveTo(4, -33); g.quadraticCurveTo(3, -41, 9, -41); g.quadraticCurveTo(15, -41, 14, -33); g.closePath(); g.fillStyle = side(g, 3, 15, '#8ec5c0', 0.25); g.fill(); ink(g, '#4a7a78', 0.6);
    g.strokeStyle = '#4a7a78'; g.lineWidth = 1; g.beginPath(); g.moveTo(14, -36); g.lineTo(17.5, -39); g.stroke();
    g.beginPath(); g.arc(9, -41, 3.4, Math.PI, 0); g.stroke();
  },
  live(ctx, x, y, t) {
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.5 + i / 3) % 1;
      ctx.globalAlpha = 0.5 * (1 - u) * Math.min(1, u * 5);
      ctx.beginPath(); ctx.arc(x - 9 + Math.sin(u * 6 + i * 2) * 2.4, y - 44 - u * 18, 2 + u * 3.6, 0, TAU); ctx.fillStyle = '#ffffff'; ctx.fill();
    }
    ctx.globalAlpha = 1;
    const f = 0.5 + Math.sin(t * 13) * 0.15;
    ctx.fillStyle = `rgba(110,170,255,${f})`; ctx.fillRect(x - 15, y - 33, 12, 1);
  },
};
PROP_DEFS.sink = {
  bb: [-22, -52, 46, 56], color: '#a8c8d8',
  paint(g, o, r) {
    const c = o.c || '#a8c8d8';
    gshadow(g, 3, 0, 20, 4, 0.3);
    box3(g, -19, -1, 38, 22, 13, c, { top: '#efe9de' });
    for (const s of [-1, 1]) { rr(g, s < 0 ? -17 : 1, -20, 16, 16, 1.2); ink(g, rgba(sh(c, -0.5), 0.6), 0.8); circ(g, s * 3, -12, 0.9); fill(g, BRASS); }
    rr(g, -19, -2, 38, 2.5, 0.5); fill(g, sh(c, -0.35));
    // basin
    rr(g, -13, -33, 18, 8, 3); fill(g, '#b9c6cc'); ink(g, '#7c8a90', 0.7);
    rr(g, -11.5, -32, 15, 6, 2.5); g.fillStyle = lin(g, 0, -32, 0, -26, 0, '#6f8a96', 1, '#c8dde4'); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-9, -30, 6, 0.8);
    // faucet
    g.strokeStyle = '#c9ced6'; g.lineWidth = 1.8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-4, -34); g.lineTo(-4, -40); g.quadraticCurveTo(-4, -42, -6.5, -42); g.lineTo(-7, -38.5); g.stroke();
    g.strokeStyle = '#8a929c'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-3.4, -34); g.lineTo(-3.4, -40); g.stroke();
    for (const x of [-1, -7]) { circ(g, x, -35, 1.2); fill(g, '#dfe4ea'); ink(g, '#8a929c', 0.4); }
    // dish rack
    for (let i = 0; i < 4; i++) { ell(g, 11 + i * 1.6, -32, 1.4, 4.6); g.fillStyle = side(g, 9, 13, '#fbf7ef'); g.fill(); ink(g, '#a8b0b8', 0.5); }
    rr(g, 8, -29, 10, 2, 0.6); ink(g, '#8a929c', 0.6);
    rr(g, -17, -36, 3, 6, 1); fill(g, '#9dd47a'); ink(g, '#5a8a4a', 0.5);
  },
  live(ctx, x, y, t) { const u = (t * 0.8) % 1; if (u < 0.6) { ctx.fillStyle = 'rgba(160,210,240,0.9)'; ctx.beginPath(); ctx.arc(x - 7, y - 38 + u * 12, 0.7, 0, TAU); ctx.fill(); } },
};
PROP_DEFS.fridge = {
  bb: [-18, -66, 38, 70], color: '#bfe3d2',
  paint(g, o, r) {
    const c = o.c || '#bfe3d2';
    gshadow(g, 3, 0, 16, 4, 0.3);
    rr(g, -14, -64, 28, 8, 6); g.fillStyle = lin(g, 0, -64, 0, -56, 0, sh(c, 0.35), 1, sh(c, 0.12)); g.fill();
    rr(g, -14, -60, 28, 58, 6); g.fillStyle = side(g, -14, 14, c, 0.16); g.fill();
    rr(g, -14, -64, 28, 62, 6); ink(g, sh(c, -0.5), 1);
    g.fillStyle = rgba(sh(c, -0.45), 0.7); g.fillRect(-13, -42, 26, 1);
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(-11, -58, 1.2, 50);
    for (const [y0, y1] of [[-55, -46], [-38, -24]]) { rr(g, 8.5, y0, 2.6, y1 - y0, 1.2); g.fillStyle = side(g, 8.5, 11, '#e6e9ee', 0.3); g.fill(); ink(g, '#8a929c', 0.5); }
    // magnets + notes
    const notes = [[-7, -36, '#fff6c0'], [-1, -31, '#ffd6de']];
    for (const [nx, ny, nc] of notes) { g.save(); g.translate(nx, ny); g.rotate((r() - 0.5) * 0.3); rr(g, -3, -3, 6, 6.5, 0.4); fill(g, nc); g.fillStyle = 'rgba(90,70,70,0.5)'; g.fillRect(-2, -1, 4, 0.5); g.fillRect(-2, 1, 3, 0.5); g.restore(); circ(g, nx, ny - 3.2, 1.2); fill(g, pick(r, POP)); }
    star(g, -6, -52, 2.2, '#ffd35c'); circ(g, 2, -50, 1.6); fill(g, '#ff8fb8');
    rr(g, -12, -3, 24, 2, 0.8); fill(g, sh(c, -0.4));
  },
};
PROP_DEFS.oven = {
  bb: [-32, -62, 66, 66], litKey: true,
  paint(g, o, r) {
    gshadow(g, 4, 0, 28, 5, 0.32);
    // firewood stack at the side
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j; i++) { const lx = 19 + i * 4.6 + j * 2.3, ly = -2.5 - j * 4.4; circ(g, lx, ly, 2.4); g.fillStyle = rad(g, lx - 0.6, ly - 0.6, 0, 2.6, 0, '#e8c48e', 0.6, '#c9945a', 1, '#8a5a34'); g.fill(); ink(g, '#6a4024', 0.5); }
    // stone base
    box3(g, -22, 0, 40, 12, 8, '#b9b1a6', { r: 1.5 });
    g.save(); rr(g, -22, -12, 40, 12, 1.5); g.clip(); texStone(g, -22, -12, 40, 12, '#b9b1a6', r, 6); g.restore();
    rr(g, -22, -12, 40, 12, 1.5); ink(g, '#6a6258', 0.8);
    // brick dome
    const dome = (q) => { q.beginPath(); q.moveTo(-19, -19); q.bezierCurveTo(-19, -52, 15, -52, 15, -19); q.closePath(); };
    g.save(); dome(g); g.clip(); texBrick(g, -20, -54, 36, 36, '#c4684e', r, 7, 4);
    g.fillStyle = lin(g, -19, 0, 15, 0, 0, 'rgba(255,240,220,0.2)', 0.5, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.3)); g.fillRect(-20, -54, 36, 36);
    g.restore(); dome(g); ink(g, '#7a3a2a', 1);
    // chimney
    rr(g, -4, -55, 7, 10, 1); g.fillStyle = side(g, -4, 3, '#b5624c'); g.fill(); ink(g, '#7a3a2a', 0.8);
    rr(g, -5.5, -57, 10, 3, 1); fill(g, '#8a7a6a');
    // mouth
    shapeOpening(g, -11, -33, 18, 14, 9); fill(g, '#efe2cf');
    shapeOpening(g, -9, -31, 14, 12, 7);
    g.fillStyle = o.lit ? lin(g, 0, -31, 0, -19, 0, '#5a2a1a', 1, '#ff9a3a') : lin(g, 0, -31, 0, -19, 0, '#2a1a1a', 1, '#c0502a'); g.fill();
    rr(g, -12, -20, 20, 2.6, 1); fill(g, '#d8cfc0'); ink(g, '#8a8070', 0.6);
  },
  live(ctx, x, y, t, o) {
    flame(ctx, x - 4, y - 21, 3.2, t, 1); flame(ctx, x + 1, y - 21, 2.6, t, 2.4);
    glow(ctx, x - 2, y - 24, 22, '#ff9a4a', 0.32 + Math.sin(t * 9) * 0.05);
  },
};
PROP_DEFS.cabinet = {
  bb: [-26, -48, 54, 52], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#b07a48';
    gshadow(g, 3, 0, 24, 4, 0.3);
    box3(g, -22, -1, 44, 26, 11, c);
    rr(g, -20, -25, 40, 6, 1); ink(g, rgba(sh(c, -0.5), 0.6), 0.7);
    for (const s of [-1, 1]) { rr(g, -10 + s * 4.6 - 2.4, -23, 4.8, 1.4, 0.6); fill(g, BRASS); }
    for (const s of [-1, 1]) { const dx = s < 0 ? -20 : 1; rr(g, dx, -17, 19, 14, 1); ink(g, rgba(sh(c, -0.5), 0.6), 0.7); rr(g, dx + 3, -14.5, 13, 9, 0.8); ink(g, rgba(sh(c, 0.3), 0.6), 0.5); circ(g, s < 0 ? -2.4 : 2.4, -10, 1); fill(g, BRASS); }
    for (const x of [-20, 20]) { rr(g, x - 1.5, -2, 3, 2.6, 0.6); fill(g, sh(c, -0.4)); }
    // items on top
    const k = o.seed % 3;
    if (k === 0) { rr(g, -14, -46, 7, 9, 3); g.fillStyle = side(g, -14, -7, '#8ec5e8', 0.25); g.fill(); ink(g, '#4a7a9a', 0.5); for (let i = 0; i < 3; i++) { circ(g, -11 + (i - 1) * 2.4, -48 - (i % 2) * 2, 1.6); fill(g, pick(r, FLOWERS)); } }
    else paintPot(g, -11, -37, 3.6, '#d9825a', r, k === 1 ? '#ff8fae' : null);
    for (let i = 0; i < 3; i++) book(g, 6 + i * 3.4, -37, 3, 8 - i * 1.2, pick(r, POP), r, 0);
    rr(g, 2, -39.6, 18, 2.4, 0.5); fill(g, rgba(DARK, 0.0));
  },
};
PROP_DEFS.barrelTable = {
  bb: [-20, -40, 42, 44],
  paint(g, o, r) {
    PROP_DEFS.barrel.paint(g, { c: '#a8703e' }, r);
    ell(g, 2, -25, 16, 5.6); fill(g, sha(0.3));
    cylPath(g, 0, -25, 16, 3, 5.6); g.fillStyle = side(g, -16, 16, '#8a5a34', 0.2); g.fill(); ink(g, '#5a3a22', 0.8);
    ell(g, 0, -28, 16, 5.6); g.fillStyle = lin(g, 0, -34, 0, -22, 0, '#e2bd8a', 1, '#c99560'); g.fill(); ink(g, '#5a3a22', 0.8);
    g.strokeStyle = rgba('#7a5032', 0.4); g.lineWidth = 0.5; for (let i = -12; i <= 12; i += 4) { g.beginPath(); g.moveTo(i, -33); g.lineTo(i, -23); g.stroke(); }
    // mugs + candle
    for (const mx of [-7, 5]) { rr(g, mx - 2.6, -34, 5.2, 6, 1); g.fillStyle = side(g, mx - 2.6, mx + 2.6, '#c9a26a', 0.25); g.fill(); ink(g, '#7a5a32', 0.5); ell(g, mx, -34, 2.6, 1); fill(g, '#fff8e6'); g.strokeStyle = '#7a5a32'; g.lineWidth = 0.8; g.beginPath(); g.arc(mx + 3, -31, 1.4, -Math.PI / 2, Math.PI / 2); g.stroke(); }
    rr(g, -1, -35.5, 2, 4.5, 0.6); fill(g, '#fff6e0'); ell(g, 0, -37, 0.9, 1.5); fill(g, '#ffb347');
  },
};
PROP_DEFS.wardrobe = {
  bb: [-27, -76, 56, 80], color: '#a8724a',
  paint(g, o, r) {
    const c = o.c || '#a8724a';
    gshadow(g, 4, 0, 24, 4.4, 0.32);
    box3(g, -22, -3, 44, 58, 9, c);
    // crown
    g.beginPath(); g.moveTo(-25, -68); g.lineTo(25, -68); g.lineTo(23, -72); g.quadraticCurveTo(0, -78, -23, -72); g.closePath(); g.fillStyle = side(g, -25, 25, sh(c, 0.12)); g.fill(); ink(g, sh(c, -0.5), 0.8);
    rr(g, -25, -69, 50, 3, 1); fill(g, sh(c, -0.1)); ink(g, sh(c, -0.5), 0.6);
    // doors
    for (const s of [-1, 1]) {
      const dx = s < 0 ? -20 : 0.8;
      rr(g, dx, -57, 19.2, 46, 1); ink(g, rgba(sh(c, -0.5), 0.7), 0.8);
      shapeOpening(g, dx + 3, -53, 13.2, 20, 6.6); ink(g, rgba(sh(c, -0.45), 0.6), 0.7); g.fillStyle = 'rgba(255,240,220,0.15)'; g.fill();
      rr(g, dx + 3, -29, 13.2, 14, 1); ink(g, rgba(sh(c, -0.45), 0.6), 0.7);
      circ(g, s < 0 ? -2.6 : 2.6, -34, 1.2); fill(g, BRASS); ink(g, '#8a6420', 0.4);
    }
    g.fillStyle = rgba(sh(c, -0.6), 0.8); g.fillRect(-0.6, -57, 1.2, 46);
    // drawer
    rr(g, -20, -10, 40, 6.4, 1); ink(g, rgba(sh(c, -0.5), 0.7), 0.7); rr(g, -3, -7.6, 6, 1.4, 0.6); fill(g, BRASS);
    for (const x of [-19, 19]) { rr(g, x - 2, -3, 4, 3, 0.8); fill(g, sh(c, -0.4)); }
    // a hat box on top
    cyl(g, 10, -70, 6, 5, '#f0a3c0', 2.2); g.fillStyle = '#fff6ee'; g.fillRect(4, -72.6, 12, 1);
  },
};
PROP_DEFS.mirror = {
  bb: [-16, -66, 34, 70],
  paint(g, o) {
    const c = o.c || '#d9ac4c';
    gshadow(g, 3, 0, 13, 3.4, 0.3);
    for (const s of [-1, 1]) { g.strokeStyle = sh(c, -0.2); g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 12, -36); g.lineTo(s * 12, -2); g.lineTo(s * 12 + s * 3, 0); g.moveTo(s * 12, -2); g.lineTo(s * 12 - s * 3, 0); g.stroke(); }
    ell(g, 0, -34, 11.5, 27); g.fillStyle = side(g, -11.5, 11.5, c, 0.3); g.fill(); ink(g, sh(c, -0.5), 0.9);
    ell(g, 0, -34, 9, 24.5); g.fillStyle = lin(g, -9, -58, 9, -10, 0, '#e9f6fa', 0.45, '#b6d6e2', 1, '#8fb6c8'); g.fill(); ink(g, sh(c, -0.4), 0.6);
    g.save(); ell(g, 0, -34, 9, 24.5); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.6)'; P(g, [-9, -40, -2, -60, 2, -60, -9, -30]); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; P(g, [-2, -16, 9, -38, 9, -32, 1, -12]); g.fill();
    g.fillStyle = 'rgba(120,150,170,0.25)'; ell(g, 2, -20, 5, 7); g.fill();
    g.restore();
    for (const s of [-1, 1]) { circ(g, s * 11.6, -34, 1.6); fill(g, sh(c, 0.2)); ink(g, sh(c, -0.5), 0.5); }
    circ(g, 0, -62, 2.2); fill(g, sh(c, 0.2)); ink(g, sh(c, -0.5), 0.5);
  },
};
PROP_DEFS.mannequin = {
  bb: [-14, -60, 30, 64], color: '#f0a3c0',
  paint(g, o) {
    const c = o.c || '#f0a3c0';
    gshadow(g, 2, 0, 11, 3, 0.3);
    g.strokeStyle = '#6a5a52'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -14); g.lineTo(0, -2); g.moveTo(0, -2); g.lineTo(-7, 0); g.moveTo(0, -2); g.lineTo(7, 0); g.moveTo(0, -2); g.lineTo(0, 1); g.stroke();
    // form
    g.beginPath(); g.moveTo(-8, -48); g.quadraticCurveTo(-10, -40, -6, -34); g.quadraticCurveTo(-8, -28, -6, -24); g.lineTo(6, -24); g.quadraticCurveTo(8, -28, 6, -34); g.quadraticCurveTo(10, -40, 8, -48); g.quadraticCurveTo(0, -51, -8, -48); g.closePath();
    g.fillStyle = side(g, -9, 9, '#efe2cf', 0.2); g.fill(); ink(g, '#a8988a', 0.7);
    rr(g, -2, -55, 4, 6, 1.5); fill(g, '#8a6a52'); circ(g, 0, -56, 2.2); fill(g, '#a87a5a'); ink(g, '#6a4a32', 0.5);
    // dress
    g.beginPath(); g.moveTo(-7, -45); g.quadraticCurveTo(0, -47, 7, -45); g.lineTo(6, -33); g.lineTo(13, -14); g.quadraticCurveTo(0, -10, -13, -14); g.lineTo(-6, -33); g.closePath();
    g.fillStyle = side(g, -13, 13, c, 0.2); g.fill(); ink(g, sh(c, -0.45), 0.8);
    g.strokeStyle = rgba(sh(c, -0.35), 0.6); g.lineWidth = 0.6; for (const k of [-6, -2, 3, 7]) { g.beginPath(); g.moveTo(k * 0.4, -32); g.quadraticCurveTo(k * 0.9, -22, k * 1.4, -12.5); g.stroke(); }
    rr(g, -6.5, -35, 13, 2.4, 1); fill(g, sh(c, 0.45));
    // tape + pins
    g.strokeStyle = '#ffd35c'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-8, -46); g.quadraticCurveTo(-11, -36, -9, -26); g.stroke();
    g.fillStyle = '#5a5060'; for (let i = 0; i < 4; i++) g.fillRect(-9.5 + i * 0.4, -44 + i * 4, 0.6, 0.6);
    for (const [px, py, pc] of [[4, -42, '#e5534b'], [5.5, -39, '#3f7ac9']]) { line(g, px, py, px + 2, py - 2, '#9a929c', 0.5); circ(g, px + 2, py - 2, 0.9); fill(g, pc); }
  },
};
PROP_DEFS.rack = {
  bb: [-30, -60, 62, 64], seeded: true,
  paint(g, o, r) {
    gshadow(g, 4, 0, 28, 4.4, 0.3);
    for (const s of [-1, 1]) { leg(g, s * 25, -52, -4, 2.2, '#8a8290'); g.strokeStyle = '#6a6270'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(s * 25 - 5, -2); g.lineTo(s * 25 + 5, -2); g.stroke(); circ(g, s * 25 - 4, 0, 1.4); fill(g, '#3e3844'); circ(g, s * 25 + 4, 0, 1.4); fill(g, '#3e3844'); }
    rr(g, -26, -54, 52, 2.4, 1.2); g.fillStyle = lin(g, 0, -54, 0, -51.6, 0, '#d8d2e0', 1, '#8a8290'); g.fill(); ink(g, '#5a5260', 0.5);
    for (const s of [-1, 1]) { circ(g, s * 25, -54, 1.8); fill(g, '#b9b2c0'); }
    for (let i = 0; i < 6; i++) cloth(g, -20 + i * 8, -50, 9, 22 + r() * 6, pick(r, POP), r);
    // bottom shelf with folded clothes
    rr(g, -24, -14, 48, 3, 1); fill(g, '#c9a26a'); ink(g, '#7a5a32', 0.6);
    foldStack(g, -14, -14, 12, 3, r); foldStack(g, 0, -14, 12, 2, r); foldStack(g, 14, -14, 12, 3, r);
    rr(g, -10, -9, 20, 6, 1); fill(g, '#f3efe6'); ink(g, '#a8988a', 0.6); g.fillStyle = '#e86a5a'; g.fillRect(-10, -7, 20, 1);
  },
};
// ---------------------------------------------------------------- entertainment
PROP_DEFS.arcadeMachine = {
  bb: [-20, -74, 42, 78], color: '#7b5bc7', litKey: true,
  paint(g, o) {
    const c = o.c || '#7b5bc7';
    gshadow(g, 3, 0, 18, 4, 0.32);
    // cabinet silhouette (side profile visible on the right)
    P(g, [-15, 0, 15, 0, 15, -34, 13, -38, 15, -60, 15, -70, -15, -70, -15, -60, -13, -38, -15, -34]);
    g.fillStyle = side(g, -15, 15, c, 0.2); g.fill(); ink(g, sh(c, -0.5), 1);
    // side art stripes
    g.fillStyle = rgba('#ffd35c', 0.9); g.fillRect(-15, -26, 30, 1.6); g.fillStyle = rgba('#ff8fb8', 0.9); g.fillRect(-15, -23, 30, 1.6);
    // marquee
    rr(g, -14, -70, 28, 9, 2); g.fillStyle = o.lit ? lin(g, 0, -70, 0, -61, 0, '#fff4b0', 1, '#ffb85c') : lin(g, 0, -70, 0, -61, 0, '#ffe58a', 1, '#f0a34a'); g.fill(); ink(g, sh(c, -0.5), 0.8);
    for (let i = 0; i < 3; i++) star(g, -7 + i * 7, -65.5, 2.4, ['#e5484d', '#7b5bc7', '#3fa8c9'][i]);
    // screen bezel
    rr(g, -12, -59, 24, 20, 2); fill(g, '#2a2236'); ink(g, '#1a1424', 0.8);
    rr(g, -10, -57, 20, 16, 1.5); fill(g, '#102030');
    // control desk
    P(g, [-15, -34, 15, -34, 13, -38, -13, -38]); g.fillStyle = lin(g, 0, -38, 0, -34, 0, sh(c, 0.3), 1, sh(c, 0.05)); g.fill(); ink(g, sh(c, -0.5), 0.7);
    rr(g, -9, -37.5, 2, 3, 0.6); fill(g, '#2a2236'); circ(g, -8, -38.5, 1.8); fill(g, '#e5484d'); circ(g, -8.5, -39, 0.6); fill(g, '#ffb0b0');
    for (const [bx, bc] of [[0, '#ffd35c'], [4, '#3fa8c9'], [8, '#9dff8a']]) { ell(g, bx, -36, 1.6, 0.9); fill(g, bc); ink(g, rgba(DARK, 0.5), 0.4); }
    // coin door
    rr(g, -5, -24, 10, 14, 1); fill(g, sh(c, -0.3)); ink(g, sh(c, -0.55), 0.6);
    for (const x of [-2.2, 2.2]) { rr(g, x - 1.2, -21, 2.4, 3.2, 0.5); fill(g, '#3a3040'); g.fillStyle = o.lit ? '#ffd35c' : '#c9a24a'; g.fillRect(x - 0.3, -20.5, 0.6, 2.2); }
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(-13.5, -58, 1, 22);
  },
  live(ctx, x, y, t, o) {
    // a tiny original game on the screen: a bird hopping over pipes, score dots blinking
    const sx = x - 10, sy = y - 57, w = 20, h = 16;
    ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, w, h); ctx.clip();
    ctx.fillStyle = '#1b3550'; ctx.fillRect(sx, sy, w, h);
    ctx.fillStyle = '#2b5a6a'; ctx.fillRect(sx, sy + h - 3, w, 3);
    const px = ((t * 9) % (w + 6)) - 3;
    ctx.fillStyle = '#7fe07a'; ctx.fillRect(sx + w - px - 2, sy + 9, 3, h - 12); ctx.fillRect(sx + w - px - 2, sy, 3, 4);
    const by = sy + 7 + Math.sin(t * 4) * 2.4;
    ctx.fillStyle = '#ffd36e'; ctx.fillRect(sx + 5, by, 3, 3); ctx.fillStyle = '#ff7f50'; ctx.fillRect(sx + 8, by + 1, 1, 1);
    for (let i = 0; i < 3; i++) { ctx.fillStyle = (Math.floor(t * 3) + i) % 3 ? '#ffffff' : '#ff8fb8'; ctx.fillRect(sx + 2 + i * 2, sy + 1, 1, 1); }
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; for (let yy = 0; yy < h; yy += 2) ctx.fillRect(sx, sy + yy, w, 1);
    ctx.restore();
    glow(ctx, x, y - 49, o.lit ? 30 : 18, '#7fd0ff', o.lit ? 0.3 : 0.12);
    if (o.lit) glow(ctx, x, y - 66, 20, '#ffd56a', 0.3);
  },
};
PROP_DEFS.prizeCase = {
  bb: [-30, -66, 62, 70], seeded: true,
  paint(g, o, r) {
    const c = o.c || '#c4497a';
    gshadow(g, 4, 0, 28, 4.4, 0.32);
    box3(g, -26, 0, 52, 16, 6, c);
    g.fillStyle = '#ffd35c'; g.fillRect(-26, -10, 52, 1.2);
    // glass cabinet
    rr(g, -25, -60, 50, 38, 2); g.fillStyle = 'rgba(210,235,250,0.55)'; g.fill(); ink(g, sh(c, -0.4), 1);
    g.fillStyle = rgba(DARK, 0.1); g.fillRect(-24, -59, 48, 36);
    rr(g, -24, -42, 48, 2, 0.6); fill(g, '#e9dfcf');
    const prizes = ['#ffd36e', '#8fd0ff', '#ff9fb8', '#b7a7ff', '#9fe09a'];
    for (let i = 0; i < 4; i++) plush(g, -17 + i * 11.4, -42, 3.6 + r() * 0.8, pick(r, prizes));
    for (let i = 0; i < 4; i++) {
      const px = -18 + i * 12;
      const k = r();
      if (k < 0.33) star(g, px, -27.5, 4, '#ffd35c');
      else if (k < 0.66) { rr(g, px - 4, -31, 8, 7, 1); fill(g, pick(r, POP)); g.fillStyle = '#fff6e0'; g.fillRect(px - 0.6, -31, 1.2, 7); g.fillRect(px - 4, -28, 8, 1.2); }
      else { g.beginPath(); g.moveTo(px, -24.5); g.bezierCurveTo(px - 6, -29, px - 3, -33, px, -30); g.bezierCurveTo(px + 3, -33, px + 6, -29, px, -24.5); fill(g, '#ff6f91'); }
      rr(g, px - 2.5, -23.5, 5, 2.4, 0.4); fill(g, '#fffaf0');
    }
    // frame + reflections
    rr(g, -25, -60, 50, 38, 2); ink(g, sh(c, -0.3), 2);
    g.fillStyle = 'rgba(255,255,255,0.45)'; P(g, [-22, -24, -12, -59, -7, -59, -17, -24]); g.fill();
    rr(g, -27, -64, 54, 5, 2); g.fillStyle = side(g, -27, 27, c, 0.2); g.fill(); ink(g, sh(c, -0.5), 0.8);
    for (let i = 0; i < 7; i++) { circ(g, -21 + i * 7, -61.5, 1); fill(g, '#fff4b0'); }
  },
  live(ctx, x, y, t) { for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i * 0.33) % 1; const a = Math.sin(u * Math.PI); ctx.fillStyle = `rgba(255,255,255,${a})`; const px = x - 18 + ((i * 17) % 36), py = y - 52 + ((i * 11) % 24); ctx.fillRect(px - 0.5, py - 2, 1, 4); ctx.fillRect(px - 2, py - 0.5, 4, 1); } },
};
PROP_DEFS.jukebox = {
  bb: [-20, -64, 42, 68], color: '#a86a3a', litKey: true,
  paint(g, o) {
    const c = o.c || '#a86a3a';
    gshadow(g, 3, 0, 18, 4, 0.32);
    const body = (q) => { q.beginPath(); q.moveTo(-16, 0); q.lineTo(-16, -44); q.arc(0, -44, 16, Math.PI, 0); q.lineTo(16, 0); q.closePath(); };
    body(g); g.fillStyle = side(g, -16, 16, c, 0.22); g.fill(); ink(g, sh(c, -0.5), 1);
    // arch light tube (base colour; live tints it)
    g.lineWidth = 3; g.strokeStyle = '#ffcf8a'; g.beginPath(); g.moveTo(-13, -14); g.lineTo(-13, -44); g.arc(0, -44, 13, Math.PI, 0); g.lineTo(13, -14); g.stroke();
    // record window
    shapeOpening(g, -9, -52, 18, 16, 9); fill(g, '#2a2030'); ink(g, '#c9a24a', 0.9);
    for (let i = 0; i < 4; i++) { ell(g, 0, -40 + i * 1.6, 7, 1.8); fill(g, i % 2 ? '#1a1418' : '#3a3036'); }
    circ(g, 0, -40, 1.4); fill(g, '#e5484d');
    g.fillStyle = 'rgba(255,255,255,0.3)'; P(g, [-7, -38, -3, -50, -1, -50, -5, -38]); g.fill();
    // song buttons
    rr(g, -10, -33, 20, 5, 1); fill(g, '#efe6d6'); ink(g, '#8a7a6a', 0.5);
    for (let i = 0; i < 6; i++) { g.fillStyle = POP[i]; g.fillRect(-8.5 + i * 3, -31.5, 2, 2); }
    // speaker grille
    rr(g, -10, -25, 20, 18, 2); fill(g, sh(c, -0.35)); ink(g, sh(c, -0.55), 0.6);
    g.fillStyle = 'rgba(255,220,170,0.4)'; for (let yy = -23; yy < -8; yy += 2.2) g.fillRect(-9, yy, 18, 0.9);
    rr(g, -17, -3, 34, 3, 1); fill(g, '#c9a24a');
  },
  live(ctx, x, y, t, o) {
    const hue = (t * 40) % 360;
    ctx.save(); ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `hsla(${(hue + i * 60) % 360},90%,70%,0.85)`;
      const a0 = Math.PI + (i / 4) * Math.PI, a1 = Math.PI + ((i + 1) / 4) * Math.PI;
      ctx.beginPath(); ctx.arc(x, y - 44, 13, a0, a1); ctx.stroke();
    }
    ctx.restore();
    if (o.lit) glow(ctx, x, y - 40, 28, '#ff9fd0', 0.22);
    // floating notes
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.35 + i * 0.5) % 1;
      const nx = x + 12 + u * 8 + Math.sin(u * 8 + i) * 2, ny = y - 56 - u * 16;
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
      ctx.fillStyle = i ? '#ff8fb8' : '#7fd0ff';
      ctx.beginPath(); ctx.ellipse(nx, ny, 1.8, 1.3, -0.4, 0, TAU); ctx.fill();
      ctx.fillRect(nx + 1.2, ny - 6, 0.8, 6);
      ctx.fillRect(nx + 1.2, ny - 6, 2.6, 1);
      ctx.globalAlpha = 1;
    }
  },
};
PROP_DEFS.aquarium = {
  bb: [-32, -56, 66, 60],
  paint(g, o, r) {
    const c = o.c || '#8a5a3a';
    gshadow(g, 4, 0, 30, 4.4, 0.32);
    box3(g, -28, 0, 56, 16, 6, c);
    for (const s of [-1, 1]) { rr(g, s < 0 ? -26 : 1, -14, 25, 12, 1); ink(g, rgba(sh(c, -0.5), 0.6), 0.6); }
    // tank
    rr(g, -27, -52, 54, 30, 1.5); g.fillStyle = lin(g, 0, -52, 0, -22, 0, '#a8e2f0', 1, '#3f9fcf'); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-27, -50, 54, 1.2);
    // sand + pebbles
    g.beginPath(); g.moveTo(-27, -22); g.lineTo(-27, -27); g.quadraticCurveTo(0, -31, 27, -26); g.lineTo(27, -22); g.closePath(); fill(g, '#f0dcae');
    for (let i = 0; i < 10; i++) { ell(g, -24 + r() * 48, -24 - r() * 2.5, 1.4, 0.9); fill(g, pick(r, ['#d9b48a', '#c9c2d6', '#ff9f80'])); }
    // plants
    for (const px of [-20, -15, 18, 22]) { g.strokeStyle = '#4f9a5a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, -25); g.quadraticCurveTo(px + 3, -34, px - 1, -44 + (px % 3)); g.stroke(); }
    // little castle ornament
    rr(g, 4, -33, 9, 8, 0.5); fill(g, '#c9c2d6'); ink(g, '#8a829a', 0.5);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#c9c2d6'; g.fillRect(4 + i * 3.4, -35, 2, 2); }
    shapeOpening(g, 7, -30, 3, 5, 1.5); fill(g, '#4a4060');
    rr(g, -27, -52, 54, 30, 1.5); ink(g, '#4a7a8a', 1.4);
    rr(g, -28, -54, 56, 3, 1); fill(g, '#5a5060');
  },
  live(ctx, x, y, t) {
    const fish = [['#ff8f4a', 0.6, -44, 1], ['#ffd35c', 0.9, -38, 2], ['#ff6f91', 0.45, -32, 3]];
    for (const [fc, sp, fy, k] of fish) {
      const u = (Math.sin(t * sp + k) + 1) / 2, dir = Math.cos(t * sp + k) > 0 ? 1 : -1;
      const fx = x - 20 + u * 40, yy = y + fy + Math.sin(t * 2 + k) * 1.5;
      ctx.beginPath(); ctx.ellipse(fx, yy, 3, 1.9, 0, 0, TAU); ctx.fillStyle = fc; ctx.fill();
      ctx.beginPath(); ctx.moveTo(fx - dir * 2.5, yy); ctx.lineTo(fx - dir * 5, yy - 2); ctx.lineTo(fx - dir * 5, yy + 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e2430'; ctx.fillRect(fx + dir * 1.4 - 0.4, yy - 0.8, 0.8, 0.8);
    }
    for (let i = 0; i < 4; i++) { const u = (t * 0.4 + i * 0.27) % 1; ctx.beginPath(); ctx.arc(x + 9 + Math.sin(u * 9 + i) * 1.5, y - 26 - u * 24, 0.8 + u * 0.6, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.5; ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.moveTo(x - 24, y - 22); ctx.lineTo(x - 14, y - 52); ctx.lineTo(x - 9, y - 52); ctx.lineTo(x - 19, y - 22); ctx.closePath(); ctx.fill();
  },
};
PROP_DEFS.fireplace = {
  bb: [-34, -68, 70, 72], litKey: true,
  paint(g, o, r) {
    const sc = o.c || '#c9bfb0';
    gshadow(g, 4, 0, 30, 4, 0.3);
    rr(g, -30, -3, 60, 5, 1.5); g.fillStyle = lin(g, 0, -3, 0, 2, 0, '#d8cfc0', 1, '#a89e90'); g.fill(); ink(g, '#7a7064', 0.7);
    g.save(); rr(g, -27, -52, 54, 50, 1.5); g.clip(); texStone(g, -28, -54, 56, 54, sc, r, 7);
    g.fillStyle = lin(g, -27, 0, 27, 0, 0, 'rgba(255,250,236,0.14)', 1, rgba(DARK, 0.22)); g.fillRect(-28, -54, 56, 54); g.restore();
    rr(g, -27, -52, 54, 50, 1.5); ink(g, sh(sc, -0.5), 0.9);
    // firebox
    shapeOpening(g, -16, -32, 32, 29, 12); fill(g, sh(sc, -0.25));
    shapeOpening(g, -13, -29, 26, 26, 10); g.fillStyle = lin(g, 0, -29, 0, -3, 0, '#1a1214', 1, o.lit ? '#5a2a1a' : '#2e2224'); g.fill();
    // logs + grate
    for (const [a, b] of [[-9, 4], [-4, 9]]) { g.strokeStyle = '#7a4e2e'; g.lineWidth = 3.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, -5); g.lineTo(b, -8); g.stroke(); }
    g.strokeStyle = '#3e3238'; g.lineWidth = 1; g.beginPath(); g.moveTo(-11, -3.5); g.lineTo(11, -3.5); g.stroke();
    // mantel
    rr(g, -33, -58, 66, 6, 1.5); g.fillStyle = lin(g, 0, -58, 0, -52, 0, '#c99560', 1, '#8a5a34'); g.fill(); ink(g, '#5a3a22', 0.8);
    g.fillStyle = 'rgba(255,240,220,0.4)'; g.fillRect(-31, -57.4, 62, 0.7);
    // candles, a little clock, a photo frame
    for (const cx of [-24, -19]) { rr(g, cx - 1.2, -64 + (cx === -19 ? 2 : 0), 2.4, 6 - (cx === -19 ? 2 : 0), 0.6); fill(g, '#fff6e0'); ell(g, cx, -65 + (cx === -19 ? 2 : 0), 0.9, 1.5); fill(g, '#ffb347'); }
    rr(g, -4, -66, 8, 8, 2); fill(g, '#8a5a34'); circ(g, 0, -62.5, 2.6); fill(g, '#fffaf0'); line(g, 0, -62.5, 0, -64.4, '#3e3238', 0.5); line(g, 0, -62.5, 1.4, -62.5, '#3e3238', 0.5);
    rr(g, 16, -66, 8, 8, 0.6); fill(g, BRASS); rr(g, 17.2, -64.8, 5.6, 5.6, 0.3); fill(g, '#bfe3f5'); circ(g, 20, -61.5, 1.6); fill(g, '#ffd36e');
  },
  live(ctx, x, y, t, o) {
    if (o.lit) {
      flame(ctx, x - 3, y - 7, 4.4, t, 1); flame(ctx, x + 4, y - 7, 3.6, t, 2.2); flame(ctx, x, y - 6, 5, t, 3.3);
      glow(ctx, x, y - 14, 46, '#ff9a4a', 0.35 + Math.sin(t * 8) * 0.04);
      for (let i = 0; i < 3; i++) { const u = (t * 0.8 + i / 3) % 1; ctx.fillStyle = `rgba(255,200,120,${1 - u})`; ctx.fillRect(x - 4 + i * 4 + Math.sin(u * 7 + i) * 2, y - 12 - u * 16, 1, 1); }
    } else {
      for (let i = 0; i < 5; i++) { ctx.fillStyle = `rgba(255,120,60,${0.4 + 0.3 * Math.sin(t * 2 + i)})`; ctx.fillRect(x - 6 + i * 3, y - 6, 1.4, 1); }
    }
  },
};
PROP_DEFS.clock = {
  bb: (v) => (v === 'wall' ? [-14, -30, 30, 32] : [-16, -78, 34, 82]), color: '#8a5a3a',
  paint(g, o) {
    const c = o.c || '#8a5a3a';
    if (o.variant === 'wall') {
      circ(g, 1.4, -12.6, 12); fill(g, sha(0.25));
      circ(g, 0, -14, 12); g.fillStyle = side(g, -12, 12, c, 0.25); g.fill(); ink(g, sh(c, -0.5), 0.9);
      dial(g, 0, -14, 9, '#e2b44c');
      return;
    }
    gshadow(g, 3, 0, 13, 3.4, 0.3);
    rr(g, -12, -12, 24, 12, 1.5); g.fillStyle = side(g, -12, 12, c, 0.18); g.fill(); ink(g, sh(c, -0.5), 0.8);
    rr(g, -10, -50, 20, 40, 1); g.fillStyle = side(g, -10, 10, c, 0.18); g.fill(); ink(g, sh(c, -0.5), 0.8);
    shapeOpening(g, -6, -46, 12, 32, 6); fill(g, '#3a2a28'); ink(g, '#c9a24a', 0.7);
    // hood
    rr(g, -13, -72, 26, 23, 2); g.fillStyle = side(g, -13, 13, c, 0.2); g.fill(); ink(g, sh(c, -0.5), 0.9);
    g.beginPath(); g.moveTo(-14, -72); g.quadraticCurveTo(0, -80, 14, -72); g.closePath(); fill(g, sh(c, 0.1)); ink(g, sh(c, -0.5), 0.7);
    dial(g, 0, -61, 8.5, '#e2b44c');
    for (const s of [-1, 1]) leg(g, s * 11.5, -70, -51, 2, sh(c, 0.15));
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-9, -48, 1, 34);
  },
  live(ctx, x, y, t, o) {
    if (o.variant === 'wall') { clockHands(ctx, x, y - 14, 9); return; }
    clockHands(ctx, x, y - 61, 8.5);
    const a = Math.sin(t * 3.2) * 0.32;
    ctx.save(); ctx.translate(x, y - 45); ctx.rotate(a);
    ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 23, 3, 0, TAU); ctx.fillStyle = '#e2b44c'; ctx.fill(); ctx.strokeStyle = '#8a6420'; ctx.lineWidth = 0.5; ctx.stroke();
    ctx.restore();
  },
};
PROP_DEFS.painting = {
  bb: [-22, -40, 46, 44], seeded: true,
  paint(g, o, r) {
    const fc = o.c || pick(r, ['#c9a24a', '#8a5a3a', '#f3efe6', '#5f8f7a']);
    const k = o.variant || ['hills', 'flowers', 'bird', 'sea'][o.seed % 4];
    line(g, -8, -34, 0, -40, '#6a5a52', 0.6); line(g, 8, -34, 0, -40, '#6a5a52', 0.6); circ(g, 0, -40, 1); fill(g, '#8a8290');
    rr(g, -17, -33, 36, 30, 1.5); fill(g, sha(0.22));
    rr(g, -18, -34, 36, 30, 1.5); g.fillStyle = side(g, -18, 18, fc, 0.25); g.fill(); ink(g, sh(fc, -0.5), 0.9);
    rr(g, -14.5, -30.5, 29, 23, 0.6); ink(g, rgba(sh(fc, 0.4), 0.7), 0.6);
    g.save(); rr(g, -14, -30, 28, 22, 0.5); g.clip();
    if (k === 'hills') {
      g.fillStyle = lin(g, 0, -30, 0, -8, 0, '#9fd8f2', 1, '#fff1d0'); g.fillRect(-14, -30, 28, 22);
      circ(g, 7, -24, 3.4); fill(g, '#ffd36b');
      g.beginPath(); g.moveTo(-14, -8); g.lineTo(-14, -16); g.quadraticCurveTo(-6, -22, 2, -15); g.quadraticCurveTo(8, -19, 14, -14); g.lineTo(14, -8); g.closePath(); fill(g, '#7fbf6a');
      g.beginPath(); g.moveTo(-14, -8); g.quadraticCurveTo(0, -14, 14, -9); g.lineTo(14, -8); g.closePath(); fill(g, '#5f9e4a');
      circ(g, -8, -15, 2.4); fill(g, '#4f8a40'); g.fillStyle = '#7a5032'; g.fillRect(-8.4, -13, 0.8, 3);
    } else if (k === 'flowers') {
      g.fillStyle = '#f3e6cf'; g.fillRect(-14, -30, 28, 22);
      rr(g, -4, -16, 8, 8, 2); fill(g, '#6a9fd0');
      for (let i = 0; i < 6; i++) { const fx = -6 + r() * 12, fy = -25 + r() * 8; g.strokeStyle = '#5f9e4a'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(0, -16); g.lineTo(fx, fy); g.stroke(); circ(g, fx, fy, 2); fill(g, pick(r, FLOWERS)); }
    } else if (k === 'bird') {
      g.fillStyle = '#c8dcc0'; g.fillRect(-14, -30, 28, 22);
      bird(g, 0, -10, 7, '#ffd36e');
    } else {
      g.fillStyle = lin(g, 0, -30, 0, -16, 0, '#ffc89a', 1, '#ffe6c8'); g.fillRect(-14, -30, 28, 14);
      circ(g, 0, -16, 4); fill(g, '#ff9a5a');
      g.fillStyle = lin(g, 0, -16, 0, -8, 0, '#4f9fcf', 1, '#2f6f9f'); g.fillRect(-14, -16, 28, 8);
      g.fillStyle = 'rgba(255,220,180,0.7)'; for (let i = 0; i < 4; i++) g.fillRect(-4 + i * 1.4, -15 + i * 1.6, 8 - i * 2.8, 0.7);
      P(g, [-8, -13, -2, -13, -3, -11, -7, -11]); fill(g, '#fff6e0'); line(g, -5, -13, -5, -19, '#5a4a40', 0.5); P(g, [-5, -19, -5, -14, -1.5, -14]); fill(g, '#ffffff');
    }
    g.restore();
  },
};
PROP_DEFS.window = {
  bb: [-26, -50, 52, 54], litKey: true,
  paint(g, o, r) {
    const trim = o.c || '#f6efe2';
    rr(g, -21, -46, 42, 3, 1.2); fill(g, '#6a4a3a');
    paintWindow(g, 0, -40, 30, 30, { trim, lit: o.lit, curtain: pick(r, CURTAINS), mull: 'cross', interior: false, frame: 2.6 }, r);
    g.save(); rr(g, -15, -40, 30, 30, 0.5); g.clip();
    if (o.lit) { g.fillStyle = lin(g, 0, -40, 0, -10, 0, '#1d2552', 1, '#3a3f7a'); g.fillRect(-15, -40, 30, 30); for (let i = 0; i < 6; i++) { g.fillStyle = '#fffbe0'; g.fillRect(-13 + r() * 26, -38 + r() * 16, 0.8, 0.8); } circ(g, 7, -32, 3); fill(g, '#fff4c8'); circ(g, 8.3, -32.8, 2.6); fill(g, '#1d2552'); }
    else { g.fillStyle = lin(g, 0, -40, 0, -10, 0, '#8fd0f2', 1, '#d8f1fb'); g.fillRect(-15, -40, 30, 30); ell(g, -5, -32, 6, 2.4); fill(g, 'rgba(255,255,255,0.9)'); g.beginPath(); g.moveTo(-15, -10); g.lineTo(-15, -17); g.quadraticCurveTo(-4, -24, 6, -17); g.quadraticCurveTo(11, -20, 15, -17); g.lineTo(15, -10); g.closePath(); fill(g, '#8cc77a'); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; P(g, [-12, -10, -4, -40, 0, -40, -8, -10]); g.fill();
    g.restore();
    g.fillStyle = trim; g.fillRect(-0.8, -40, 1.6, 30); g.fillRect(-15, -26, 30, 1.6);
    paintPot(g, 9, -7, 2.4, '#d9825a', r, '#ff8fae');
  },
};
PROP_DEFS.curtain = {
  bb: [-30, -62, 62, 66], color: '#f4a9b8',
  paint(g, o, r) {
    const c = o.c || '#f4a9b8';
    rr(g, -28, -58, 56, 2.4, 1.2); fill(g, '#6a4a3a'); circ(g, -28, -57, 2); fill(g, BRASS); circ(g, 28, -57, 2); fill(g, BRASS);
    for (const s of [-1, 1]) {
      const ex = s * 26;
      g.beginPath(); g.moveTo(ex, -57); g.lineTo(ex - s * 16, -57); g.quadraticCurveTo(ex - s * 9, -30, ex - s * 6, -26); g.quadraticCurveTo(ex - s * 12, -12, ex - s * 10, 0); g.lineTo(ex + s * 1, 0); g.closePath();
      g.fillStyle = lin(g, ex, 0, ex - s * 16, 0, 0, sh(c, -0.2), 0.6, c, 1, sh(c, 0.2)); g.fill(); ink(g, sh(c, -0.45), 0.8);
      g.strokeStyle = rgba(sh(c, -0.35), 0.6); g.lineWidth = 0.6;
      for (const k of [0.3, 0.6, 0.85]) { g.beginPath(); g.moveTo(ex - s * 16 * k, -56); g.quadraticCurveTo(ex - s * 9 * k, -32, ex - s * 6 * k, -27); g.quadraticCurveTo(ex - s * 11 * k, -12, ex - s * 9 * k, -1); g.stroke(); }
      rr(g, ex - s * 6 - 3, -27, 6, 2.4, 1); fill(g, '#e2b44c'); ink(g, '#8a6420', 0.4);
      g.fillStyle = rgba(sh(c, -0.3), 0.6); for (let x = 0; x < 10; x += 2.5) g.fillRect(ex - s * (x + 0.5), -1.4, 1, 1.4);
    }
    g.beginPath(); g.moveTo(-28, -57); for (let i = 0; i <= 7; i++) { const x = -28 + i * 8; g.lineTo(x, -51); if (i < 7) g.quadraticCurveTo(x + 4, -47, x + 8, -51); } g.lineTo(28, -57); g.closePath();
    g.fillStyle = sh(c, -0.08); g.fill(); ink(g, sh(c, -0.45), 0.7);
  },
};
PROP_DEFS.banner = {
  bb: [-16, -78, 34, 82], color: '#5f8fc9',
  paint(g, o) {
    gshadow(g, 3, 0, 8, 2.6, 0.3);
    rr(g, -3, -3, 6, 3, 1); fill(g, '#7a7064');
    leg(g, 0, -72, -1, 2.2, '#6a4a3a');
    rr(g, -12, -66, 24, 2, 1); fill(g, '#8a5a34');
    circ(g, 0, -73, 2); fill(g, BRASS);
    circ(g, -12, -65, 1.3); fill(g, BRASS); circ(g, 12, -65, 1.3); fill(g, BRASS);
  },
  live(ctx, x, y, t, o) {
    const c = o.c || '#5f8fc9';
    const sway = Math.sin(t * 1.6 + o.seed) * 1.6;
    ctx.save(); ctx.translate(x, y - 64);
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(10 + sway, 34); ctx.lineTo(0 + sway, 28); ctx.lineTo(-10 + sway, 34); ctx.closePath();
    const gr = ctx.createLinearGradient(-10, 0, 10, 0); gr.addColorStop(0, sh(c, 0.18)); gr.addColorStop(0.5, c); gr.addColorStop(1, sh(c, -0.22));
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = sh(c, -0.45); ctx.lineWidth = 0.8; ctx.stroke();
    ctx.fillStyle = '#ffe58a'; ctx.fillRect(-10, 3, 20, 1); ctx.fillRect(-10 + sway * 0.8, 25, 20, 1);
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 2.2 : 5; ctx.lineTo(sway * 0.4 + Math.cos(a) * q, 14 + Math.sin(a) * q); } ctx.closePath(); ctx.fill();
    ctx.restore();
  },
};
PROP_DEFS.bunting = {
  bb: [-54, -56, 110, 60],
  paint(g, o, r) {
    for (const s of [-1, 1]) { gshadow(g, s * 48 + 2, 0, 5, 2, 0.3); leg(g, s * 48, -50, 0, 2.6, '#8a5a34'); circ(g, s * 48, -51, 1.8); fill(g, BRASS); tuft(g, s * 48 - 3, 1, r); }
  },
  live(ctx, x, y, t) {
    const n = 11, cols = ['#e86a5a', '#f3c454', '#7fbf6a', '#8ec5e8', '#f0a3c0', '#b79cf0'];
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([x - 48 + u * 96, y - 48 + Math.sin(u * Math.PI) * 10 + Math.sin(t * 1.8 + u * 4) * 0.8]); }
    ctx.strokeStyle = '#6a5a52'; ctx.lineWidth = 0.7; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], mx = (a[0] + b[0]) / 2 + Math.sin(t * 3 + i) * 0.8, my = (a[1] + b[1]) / 2 + 7;
      ctx.beginPath(); ctx.moveTo(a[0] + 0.8, a[1]); ctx.lineTo(b[0] - 0.8, b[1]); ctx.lineTo(mx, my); ctx.closePath();
      ctx.fillStyle = cols[i % cols.length]; ctx.fill(); ctx.strokeStyle = sh(cols[i % cols.length], -0.4); ctx.lineWidth = 0.5; ctx.stroke();
    }
  },
};
PROP_DEFS.awning = {
  bb: [-38, -50, 78, 56], color: '#e0735c',
  paint(g, o, r) {
    const c = o.c || '#e0735c';
    gshadow(g, 4, 0, 34, 4, 0.25);
    for (const s of [-1, 1]) leg(g, s * 30, -34, 0, 2, '#6a6270');
    paintAwning(g, -34, 34, -46, 14, c, '#fbf3e4', r, true);
  },
};
// ---------------------------------------------------------------- farm
PROP_DEFS.haystack = {
  bb: [-34, -50, 70, 54],
  paint(g, o, r) {
    gshadow(g, 5, 0, 30, 6, 0.32);
    const shape = (q) => { q.beginPath(); q.moveTo(-28, 0); q.bezierCurveTo(-30, -26, -14, -42, 0, -42); q.bezierCurveTo(14, -42, 30, -26, 28, 0); q.closePath(); };
    shape(g); g.fillStyle = rad(g, -8, -30, 2, 40, 0, '#f6e09a', 0.5, '#e2bf62', 1, '#a8822e'); g.fill(); ink(g, '#8a6a24', 1);
    g.save(); shape(g); g.clip();
    for (let i = 0; i < 260; i++) { const sx = -28 + r() * 56, sy = -42 + r() * 42; g.strokeStyle = pick(r, ['#fbe9a8', '#e8c46a', '#c9a04a', '#b48a36']); g.lineWidth = 0.6; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * 3, sy + 3 + r() * 4); g.stroke(); }
    g.fillStyle = lin(g, 0, -10, 0, 0, 0, 'rgba(120,80,20,0)', 1, 'rgba(120,80,20,0.35)'); g.fillRect(-30, -10, 60, 10);
    g.restore();
    // pitchfork stuck in
    g.save(); g.translate(14, -26); g.rotate(0.35);
    rr(g, -0.9, -26, 1.8, 26, 0.8); fill(g, '#a67848');
    g.strokeStyle = '#6a6270'; g.lineWidth = 0.9; g.beginPath(); for (const k of [-2.5, 0, 2.5]) { g.moveTo(k, -26); g.lineTo(k, -32); } g.moveTo(-2.5, -26); g.lineTo(2.5, -26); g.stroke();
    g.restore();
    for (let i = 0; i < 12; i++) { const sx = -30 + r() * 64; g.strokeStyle = '#e2bf62'; g.lineWidth = 0.7; g.beginPath(); g.moveTo(sx, 1 + r() * 2); g.lineTo(sx + 3 + r() * 3, r() * 2); g.stroke(); }
  },
};
PROP_DEFS.trough = {
  bb: [-30, -26, 62, 30],
  paint(g, o, r) {
    const c = o.c || '#a8724a';
    gshadow(g, 4, 0, 27, 4, 0.3);
    for (const s of [-1, 1]) { g.strokeStyle = sh(c, -0.25); g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(s * 20 - 4, 0); g.lineTo(s * 20 + 4, -12); g.moveTo(s * 20 + 4, 0); g.lineTo(s * 20 - 4, -12); g.stroke(); }
    P(g, [-26, -20, 26, -20, 23, -7, -23, -7]); g.fillStyle = side(g, -26, 26, c, 0.14); g.fill(); ink(g, sh(c, -0.5), 0.8);
    g.fillStyle = rgba(sh(c, -0.5), 0.5); g.fillRect(-25, -14, 50, 0.6);
    ell(g, 0, -20, 26, 4.4); fill(g, sh(c, -0.1)); ink(g, sh(c, -0.5), 0.8);
    ell(g, 0, -20, 23, 3.2); g.fillStyle = lin(g, 0, -23, 0, -17, 0, '#4f9fc8', 1, '#8fd8ec'); g.fill();
    grain(g, -24, -19, 48, 12, c, r, 2);
  },
  live(ctx, x, y, t) { for (let i = 0; i < 3; i++) { const u = (t * 0.3 + i / 3) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.6 * Math.sin(u * Math.PI)})`; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - 16 + i * 12 + u * 4, y - 20); ctx.lineTo(x - 11 + i * 12 + u * 4, y - 20); ctx.stroke(); } },
};
PROP_DEFS.coop = {
  bb: [-34, -66, 70, 70], color: '#d9a46a',
  paint(g, o, r) {
    const c = o.c || '#d9a46a';
    gshadow(g, 5, 0, 30, 5, 0.32);
    for (const x of [-20, 18]) leg(g, x, -14, 0, 3, '#7a5032');
    // ramp
    P(g, [6, -12, 12, -12, 30, 0, 22, 0]); g.fillStyle = side(g, 6, 30, '#b9824f'); g.fill(); ink(g, '#6a4630', 0.7);
    for (let i = 1; i < 5; i++) { const u = i / 5; g.fillStyle = '#7a5032'; g.fillRect(lerp(9, 26, u) - 3, lerp(-12, 0, u) - 0.6, 6, 1.2); }
    // body
    box3(g, -24, -12, 46, 26, 6, c, { r: 1 });
    g.save(); rr(g, -24, -38, 46, 26, 1); g.clip(); texBoards(g, -24, -38, 46, 26, c, r, 6); g.restore();
    rr(g, -24, -38, 46, 26, 1); ink(g, sh(c, -0.5), 0.9);
    shapeOpening(g, 4, -31, 11, 17, 5.5); fill(g, '#3a2a28');
    for (let i = 0; i < 8; i++) { g.strokeStyle = '#e8c46a'; g.lineWidth = 0.6; const sx = 5 + r() * 9; g.beginPath(); g.moveTo(sx, -14); g.lineTo(sx + (r() - 0.5) * 3, -17 - r() * 2); g.stroke(); }
    rr(g, -18, -32, 12, 9, 1); fill(g, '#f6efe2'); rr(g, -16.5, -30.5, 9, 6, 0.5); fill(g, '#a9d3e6'); g.fillStyle = '#f6efe2'; g.fillRect(-12.6, -30.5, 0.8, 6);
    // roof
    const A = [-1, -54], Lp = [-29, -38], Rp = [27, -38];
    gablePlane(g, A, Lp, 6, 'shingle', '#c0604a', r, 0.12, { moss: 0.2 });
    P(g, [A[0], A[1], Lp[0], Lp[1], Lp[0], Lp[1] - 6, A[0], A[1] - 6]); ink(g, '#6a3428', 0.8);
    gablePlane(g, A, Rp, 6, 'shingle', '#c0604a', r, -0.2, { moss: 0.2 });
    P(g, [A[0], A[1], Rp[0], Rp[1], Rp[0], Rp[1] - 6, A[0], A[1] - 6]); ink(g, '#6a3428', 0.8);
    g.strokeStyle = '#f6efe2'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(Lp[0], Lp[1]); g.lineTo(A[0], A[1]); g.lineTo(Rp[0], Rp[1]); g.stroke();
    // a hen on the ramp
    bird(g, 20, -4, 4.4, '#fff6ea');
    P(g, [19.6, -12.4, 20.8, -14.8, 22, -12.4]); fill(g, '#e5484d');
  },
};
PROP_DEFS.scarecrow = {
  bb: [-28, -74, 58, 78], color: '#7fa8d8', seeded: true,
  paint(g, o, r) {
    const c = o.c || '#7fa8d8';
    gshadow(g, 3, 0, 12, 3.4, 0.3);
    for (let i = 0; i < 10; i++) { g.strokeStyle = pick(r, ['#e8c46a', '#c9a04a']); g.lineWidth = 0.8; const sx = -6 + r() * 12; g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx + (r() - 0.5) * 6, -3 - r() * 3); g.stroke(); }
    leg(g, 0, -50, 0, 3.2, '#8a5a34');
    rr(g, -24, -44, 48, 3, 1.2); fill(g, '#8a5a34'); ink(g, '#5a3a22', 0.6);
    // shirt with sleeves
    g.beginPath(); g.moveTo(-22, -46); g.lineTo(22, -46); g.lineTo(22, -38); g.lineTo(10, -38); g.lineTo(11, -18); g.lineTo(-11, -18); g.lineTo(-10, -38); g.lineTo(-22, -38); g.closePath();
    g.fillStyle = side(g, -22, 22, c, 0.18); g.fill(); ink(g, sh(c, -0.45), 0.8);
    rr(g, -7, -32, 6, 6, 0.5); fill(g, '#f3c454'); g.strokeStyle = '#8a6420'; g.lineWidth = 0.4; g.setLineDash([0.8, 0.8]); g.stroke(); g.setLineDash([]);
    rr(g, 3, -26, 5, 5, 0.5); fill(g, '#e86a5a');
    g.fillStyle = 'rgba(255,255,255,0.4)'; for (let k = 0; k < 3; k++) g.fillRect(-0.4, -42 + k * 7, 0.8, 0.8);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.strokeStyle = '#e8c46a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(s * 22, -42); g.lineTo(s * (25 + r() * 3), -44 + i * 2.4); g.stroke(); }
    for (let i = 0; i < 5; i++) { g.strokeStyle = '#e8c46a'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-8 + i * 4, -18); g.lineTo(-9 + i * 4.4, -14 - r() * 2); g.stroke(); }
    // head
    circ(g, 0, -53, 8); g.fillStyle = rad(g, -3, -56, 0, 10, 0, '#f0dcae', 1, '#c9a874'); g.fill(); ink(g, '#8a7040', 0.8);
    g.strokeStyle = '#5a4030'; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(-4, -50); g.quadraticCurveTo(0, -47, 4, -50); g.stroke();
    for (let i = -3; i <= 3; i += 2) { g.beginPath(); g.moveTo(i, -50.4); g.lineTo(i, -48.6); g.stroke(); }
    circ(g, -3, -54, 1.2); fill(g, '#3e3238'); circ(g, 3, -54, 1.2); fill(g, '#3e3238');
    // hat
    ell(g, 0, -59, 13, 3.6); g.fillStyle = side(g, -13, 13, '#e2bf62', 0.2); g.fill(); ink(g, '#8a6a24', 0.8);
    g.beginPath(); g.moveTo(-7, -59); g.quadraticCurveTo(-7, -69, 0, -69); g.quadraticCurveTo(7, -69, 7, -59); g.closePath(); g.fillStyle = side(g, -7, 7, '#e8c46a', 0.2); g.fill(); ink(g, '#8a6a24', 0.8);
    g.fillStyle = '#d9574b'; g.fillRect(-7, -62, 14, 2);
    if (o.seed % 2 === 0) bird(g, 18, -46, 3.2, '#8ec5e8');
  },
};
// ---------------------------------------------------------------- beach / water
PROP_DEFS.boat = {
  bb: [-44, -34, 90, 46], color: '#e9e2d4', bob: (t, s) => Math.sin(t * 1.6 + s) * 1.2,
  paint(g, o, r) {
    const c = o.c || '#e9e2d4', trim = '#4f7fb8';
    ell(g, 2, 2, 40, 8); fill(g, 'rgba(40,80,110,0.28)');
    const hull = (q) => { q.beginPath(); q.moveTo(-38, -14); q.quadraticCurveTo(-30, 2, 0, 3); q.quadraticCurveTo(30, 2, 38, -16); q.quadraticCurveTo(0, -10, -38, -14); q.closePath(); };
    hull(g); g.fillStyle = lin(g, 0, -14, 0, 3, 0, sh(c, 0.2), 0.5, c, 1, sh(c, -0.3)); g.fill(); ink(g, sh(c, -0.55), 1);
    g.save(); hull(g); g.clip();
    for (let i = 1; i < 4; i++) { g.strokeStyle = rgba(sh(c, -0.4), 0.5); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-38, -14 + i * 4); g.quadraticCurveTo(0, -7 + i * 3.4, 38, -16 + i * 4); g.stroke(); }
    g.fillStyle = trim; g.beginPath(); g.moveTo(-38, -14); g.quadraticCurveTo(0, -10, 38, -16); g.lineTo(38, -13); g.quadraticCurveTo(0, -7, -38, -11); g.closePath(); g.fill();
    g.restore();
    // inside
    g.beginPath(); g.moveTo(-36, -15); g.quadraticCurveTo(0, -30, 36, -17); g.quadraticCurveTo(0, -11, -36, -15); g.closePath();
    g.fillStyle = lin(g, 0, -26, 0, -12, 0, '#a8724a', 1, '#7a4e2e'); g.fill(); ink(g, sh(c, -0.55), 0.9);
    for (const sx of [-14, 10]) { P(g, [sx - 3, -23, sx + 3, -23, sx + 3.5, -13, sx - 3.5, -13]); g.fillStyle = side(g, sx - 3, sx + 3, '#c99560'); g.fill(); ink(g, '#6a4630', 0.5); }
    // oars
    g.save(); g.translate(0, -18); g.rotate(-0.1);
    rr(g, -30, -1, 52, 2, 1); fill(g, '#c99560'); ell(g, 25, 0, 7, 2.4); g.fillStyle = side(g, 18, 32, '#c99560'); g.fill(); ink(g, '#7a5032', 0.6);
    g.restore();
    rr(g, -37, -16.5, 74, 2.6, 1.2); ink(g, sh(c, -0.5), 0.5);
  },
  live(ctx, x, y, t) {
    for (let k = 0; k < 2; k++) { const u = (t * 0.4 + k * 0.5) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(x, y + 1, 38 + u * 10, 6 + u * 3, 0, 0.1, Math.PI - 0.1); ctx.stroke(); }
  },
};
PROP_DEFS.umbrella = {
  bb: [-40, -68, 82, 76], color: '#e86a5a',
  paint(g, o) {
    const c = o.c || '#e86a5a';
    ell(g, 10, 2, 32, 9); fill(g, sha(0.22));
    g.save(); g.translate(0, 0); g.rotate(0.06);
    rr(g, -1.2, -50, 2.4, 50, 1); g.fillStyle = side(g, -1.2, 1.2, '#f3efe6', 0.3); g.fill(); ink(g, '#9a9284', 0.5);
    g.restore();
    // canopy: low cone seen from above-front
    const cy = -50, rx = 34, ry = 11, apex = -62;
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI * 2, a1 = Math.PI + ((i + 1) / n) * Math.PI * 2;
      const x0 = Math.cos(a0) * rx, y0 = cy + Math.sin(a0) * ry, x1 = Math.cos(a1) * rx, y1 = cy + Math.sin(a1) * ry;
      P(g, [2, apex, x0, y0, x1, y1]);
      const lightK = Math.cos((a0 + a1) / 2 - Math.PI * 1.25) * 0.15;
      g.fillStyle = sh(i % 2 ? '#fbf6ee' : c, lightK); g.fill();
    }
    // scalloped rim (front half)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI, x = Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      circ(g, x, y, 3.2); fill(g, i % 2 ? '#fbf6ee' : sh(c, -0.1));
    }
    ell(g, 0, cy, rx, ry); ink(g, sh(c, -0.5), 0.8);
    circ(g, 2, apex - 1, 1.8); fill(g, '#f3efe6'); ink(g, '#9a9284', 0.5);
  },
};
PROP_DEFS.towel = {
  bb: [-28, -26, 58, 30], color: '#5fa8d8', seeded: true,
  paint(g, o, r) {
    const c = o.c || '#5fa8d8';
    g.save(); g.translate(0, -11); g.rotate(-0.08);
    rr(g, -21, -9, 44, 20, 1.5); fill(g, rgba(DARK, 0.15));
    rr(g, -22, -10, 44, 20, 1.5); g.fillStyle = '#fbf6ee'; g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#ffd35c' : c; g.fillRect(-22 + i * 9.6 + 2, -10, 4.6, 20); }
    rr(g, -22, -10, 44, 20, 1.5); ink(g, sh(c, -0.45), 0.7);
    g.strokeStyle = sh(c, -0.2); g.lineWidth = 0.6; for (let y = -9; y < 10; y += 1.6) { g.beginPath(); g.moveTo(-22, y); g.lineTo(-24.5, y); g.moveTo(22, y); g.lineTo(24.5, y); g.stroke(); }
    g.restore();
    // sunglasses + a seashell
    for (const s of [-1, 1]) { ell(g, 8 + s * 3, -15, 2.6, 2); fill(g, '#3e3238'); }
    line(g, 5.4, -15, 10.6, -15, '#3e3238', 0.6);
    g.beginPath(); g.moveTo(-14, -6); g.arc(-14, -8, 3, 0, Math.PI, true); g.closePath(); fill(g, '#ffd0c4'); ink(g, '#c98a7a', 0.5);
  },
};
PROP_DEFS.sandcastle = {
  bb: [-30, -46, 62, 50],
  paint(g, o, r) {
    const s = '#ecd5a0';
    ell(g, 0, -2, 28, 7); g.fillStyle = lin(g, 0, -9, 0, 5, 0, '#6cc4e0', 1, '#3f9fcf'); g.fill(); ink(g, rgba('#2e6f96', 0.5), 0.6);
    ell(g, 0, -4, 22, 5); fill(g, sh(s, -0.08));
    const tower = (x, w, h, y) => {
      rr(g, x - w / 2, y - h, w, h, 1); g.fillStyle = side(g, x - w / 2, x + w / 2, s, 0.18); g.fill(); ink(g, sh(s, -0.4), 0.7);
      for (let i = 0; i < 3; i++) { g.fillStyle = side(g, x - w / 2, x + w / 2, s, 0.18); g.fillRect(x - w / 2 + i * (w / 3) + 0.4, y - h - 3, w / 3 - 1.4, 3); }
      g.fillStyle = rgba(sh(s, -0.4), 0.5); for (let k = 0; k < 6; k++) g.fillRect(x - w / 2 + r() * w, y - h + r() * h, 0.8, 0.8);
    };
    tower(-13, 9, 18, -5); tower(13, 9, 18, -5);
    tower(0, 16, 26, -6);
    shapeOpening(g, -3, -15, 6, 9, 3); fill(g, '#8a6a42');
    rr(g, -2, -26, 4, 4, 1.5); fill(g, '#8a6a42');
    for (const [sx, sy] of [[-11, -14], [12, -12], [5, -22]]) { g.beginPath(); g.moveTo(sx - 1.6, sy); g.arc(sx, sy, 1.6, Math.PI, 0); g.closePath(); fill(g, '#ffd0c4'); }
    line(g, 0, -35, 0, -44, '#a67848', 0.8);
  },
  live(ctx, x, y, t) { const w = Math.sin(t * 6) * 1; ctx.beginPath(); ctx.moveTo(x, y - 44); ctx.lineTo(x + 7, y - 42.5 + w); ctx.lineTo(x, y - 40.5); ctx.closePath(); ctx.fillStyle = '#e86a5a'; ctx.fill(); },
};
PROP_DEFS.buoy = {
  bb: [-14, -40, 30, 48], bob: (t, s) => Math.sin(t * 2.2 + s) * 1.6, litKey: true,
  paint(g, o) {
    ell(g, 0, 1, 12, 3.4); fill(g, 'rgba(40,80,110,0.3)');
    g.beginPath(); g.moveTo(-10, -4); g.quadraticCurveTo(-10, 3, 0, 3); g.quadraticCurveTo(10, 3, 10, -4); g.closePath(); g.fillStyle = side(g, -10, 10, '#e5484d', 0.2); g.fill(); ink(g, '#8a2a30', 0.8);
    P(g, [-7, -4, 7, -4, 4, -24, -4, -24]); g.save(); g.clip();
    for (let i = 0; i < 4; i++) { g.fillStyle = side(g, -7, 7, i % 2 ? '#fbf6ee' : '#e5484d', 0.2); g.fillRect(-8, -24 + i * 5, 16, 5); }
    g.restore(); P(g, [-7, -4, 7, -4, 4, -24, -4, -24]); ink(g, '#8a2a30', 0.8);
    ell(g, 0, -4, 10, 2.6); fill(g, '#c9383e'); ink(g, '#8a2a30', 0.6);
    rr(g, -3, -30, 6, 6, 1); fill(g, o.lit ? '#ffe39a' : '#f3efe6'); ink(g, '#5a5060', 0.6);
    P(g, [-4, -30, 0, -34, 4, -30]); fill(g, '#5a5060');
  },
  live(ctx, x, y, t, o) {
    const b = Math.sin(t * 2.2 + o.seed) * 1.6;
    for (let k = 0; k < 2; k++) { const u = (t * 0.5 + k * 0.5) % 1; ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - u)})`; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.ellipse(x, y + 1 - b, 11 + u * 10, 3 + u * 2.4, 0, 0, TAU); ctx.stroke(); }
    if (Math.sin(t * 3 + o.seed) > 0.3) glow(ctx, x, y - 27, o.lit ? 18 : 8, '#ffd56a', o.lit ? 0.6 : 0.3);
  },
};
PROP_DEFS.lighthouse = {
  bb: [-36, -184, 74, 190], color: '#e5484d', litKey: true,
  paint(g, o, r) {
    const band = o.c || '#e5484d';
    gshadow(g, 10, -2, 40, 9, 0.3);
    // rocks
    for (let i = 0; i < 7; i++) { const rx = -28 + i * 9.5 + r() * 3, ry = -3 + (i % 2) * 2, s = 7 + r() * 4; ell(g, rx, ry, s, s * 0.6); g.fillStyle = lin(g, 0, ry - s, 0, ry + s, 0, '#c9c2d6', 1, '#7c7690'); g.fill(); ink(g, '#5a5470', 0.7); }
    // tower
    const tower = (q) => { q.beginPath(); q.moveTo(-17, -8); q.lineTo(-11, -138); q.lineTo(11, -138); q.lineTo(17, -8); q.closePath(); };
    g.save(); tower(g); g.clip();
    for (let i = 0; i < 6; i++) { const y0 = -8 - i * 21.7; g.fillStyle = i % 2 ? band : '#fbf6ee'; g.fillRect(-18, y0 - 21.7, 36, 21.8); }
    g.fillStyle = lin(g, -17, 0, 17, 0, 0, 'rgba(255,250,236,0.25)', 0.45, 'rgba(0,0,0,0)', 1, rgba(DARK, 0.35)); g.fillRect(-18, -140, 36, 134);
    g.restore(); tower(g); ink(g, sh(band, -0.5), 1);
    shapeOpening(g, -4, -22, 8, 14, 4); fill(g, '#5a3a2a'); ink(g, '#3a2420', 0.6);
    for (const wy of [-60, -98]) { shapeOpening(g, -2.5, wy, 5, 8, 2.5); fill(g, o.lit ? '#ffd57e' : '#3a4a6a'); ink(g, '#3a2420', 0.5); }
    // gallery
    ell(g, 0, -138, 17, 4.5); g.fillStyle = lin(g, 0, -142, 0, -134, 0, '#8a8294', 1, '#4a4454'); g.fill(); ink(g, '#2e2a36', 0.7);
    g.strokeStyle = '#3e3844'; g.lineWidth = 0.7; g.beginPath(); g.ellipse(0, -145, 16, 4, 0, 0, Math.PI); g.stroke();
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI, px = Math.cos(a) * 16, py = Math.sin(a) * 4; line(g, px, -138 + py, px, -145 + py, '#3e3844', 0.6); }
    // lantern room
    rr(g, -9, -160, 18, 18, 1); g.fillStyle = o.lit ? lin(g, 0, -160, 0, -142, 0, '#fff6cc', 1, '#ffc96e') : lin(g, 0, -160, 0, -142, 0, '#e6f2f4', 1, '#a9c8d4'); g.fill(); ink(g, '#2e2a36', 0.9);
    for (const x of [-3, 3]) { g.fillStyle = '#3e3844'; g.fillRect(x - 0.4, -160, 0.8, 18); }
    if (!o.lit) { g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(-7, -158, 1.4, 14); }
    // dome
    g.beginPath(); g.moveTo(-11, -160); g.quadraticCurveTo(-10, -172, 0, -173); g.quadraticCurveTo(10, -172, 11, -160); g.closePath(); g.fillStyle = side(g, -11, 11, band, 0.2); g.fill(); ink(g, sh(band, -0.5), 0.8);
    line(g, 0, -173, 0, -180, '#3e3844', 1); circ(g, 0, -181, 1.6); fill(g, BRASS);
  },
  live(ctx, x, y, t, o) {
    const ly = y - 151;
    if (o.lit) {
      const a = t * 0.9;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const off of [0, Math.PI]) {
        const dir = Math.cos(a + off), len = 140 * Math.abs(dir) + 30;
        const gr = ctx.createLinearGradient(x, ly, x + dir * len, ly);
        gr.addColorStop(0, 'rgba(255,236,170,0.4)'); gr.addColorStop(1, 'rgba(255,236,170,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, ly - 2); ctx.lineTo(x + dir * len, ly - 14); ctx.lineTo(x + dir * len, ly + 14); ctx.lineTo(x, ly + 2); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      glow(ctx, x, ly, 34, '#ffe08a', 0.55);
    } else {
      const k = (Math.sin(t * 0.9) + 1) / 2;
      ctx.fillStyle = `rgba(255,255,255,${0.6 * k})`; ctx.fillRect(x - 5 + k * 8, ly - 7, 1.2, 12);
    }
  },
};
PROP_DEFS.tent = {
  bb: [-40, -54, 82, 60], color: '#e8a24a', litKey: true,
  paint(g, o, r) {
    const c = o.c || '#e8a24a';
    gshadow(g, 6, -2, 36, 7, 0.3);
    // guy ropes + pegs
    g.strokeStyle = '#c9b48a'; g.lineWidth = 0.6;
    for (const [a, b, px, py] of [[-4, -40, -36, 0], [4, -40, 38, -2], [26, -46, 40, -18]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(px, py); g.stroke(); rr(g, px - 1, py - 2.5, 2, 3.5, 0.6); fill(g, '#7a5032'); }
    // side roof plane (going back to the right)
    P(g, [0, -44, 28, -50, 34, -4, 26, 0]); g.fillStyle = lin(g, 0, -50, 0, 0, 0, sh(c, -0.12), 1, sh(c, -0.3)); g.fill(); ink(g, sh(c, -0.5), 0.9);
    g.strokeStyle = rgba(sh(c, -0.45), 0.4); g.lineWidth = 0.5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * 7, -44 - i * 1.5); g.lineTo(26 + i * 2, -i); g.stroke(); }
    // front triangle
    P(g, [-26, 0, 0, -44, 26, 0]); g.fillStyle = side(g, -26, 26, c, 0.16); g.fill(); ink(g, sh(c, -0.5), 1);
    // open flap
    P(g, [-12, 0, 0, -36, 12, 0]); g.fillStyle = o.lit ? lin(g, 0, -36, 0, 0, 0, '#7a4a2a', 1, '#ffc46a') : lin(g, 0, -36, 0, 0, 0, '#3a2a28', 1, '#6a4a3a'); g.fill();
    P(g, [0, -36, 12, 0, 18, 0, 6, -30]); g.fillStyle = side(g, 0, 18, sh(c, 0.12), 0.1); g.fill(); ink(g, sh(c, -0.5), 0.7);
    rr(g, 0.5, -30, 6, 1.6, 0.6); fill(g, '#c9b48a');
    // sleeping bag peeking
    rr(g, -8, -6, 12, 6, 2.5); fill(g, o.lit ? '#9fd0ff' : '#5f8fc9');
    line(g, 0, -44, 0, -50, '#7a5032', 1.2); line(g, 28, -50, 28, -55, '#7a5032', 1);
    // seam
    g.strokeStyle = rgba(sh(c, 0.4), 0.7); g.lineWidth = 0.6; g.setLineDash([1.4, 1.2]); g.beginPath(); g.moveTo(-22, -3); g.lineTo(0, -40); g.lineTo(22, -3); g.stroke(); g.setLineDash([]);
  },
  live(ctx, x, y, t, o) { if (o.lit) glow(ctx, x, y - 10, 26, '#ffbf6a', 0.35 + Math.sin(t * 4) * 0.04); },
};
PROP_DEFS.campfire = {
  bb: [-20, -22, 42, 30],
  paint(g, o, r) {
    ell(g, 1, 0, 16, 5); fill(g, 'rgba(60,40,40,0.35)');
    ell(g, 0, -2, 11, 3.4); fill(g, '#5a4a48');
    for (const [a, b, c2, d] of [[-9, -1, 8, -6], [-8, -6, 9, -1], [-2, 1, 1, -8]]) { g.strokeStyle = '#7a4e2e'; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); g.strokeStyle = '#a67848'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(a, b - 0.8); g.lineTo(c2, d - 0.8); g.stroke(); }
    stoneRing(g, 0, -2, 14, 5, 10, '#a9a2b6', r);
  },
  live(ctx, x, y, t, o) {
    glow(ctx, x, y - 8, o.lit ? 48 : 26, '#ff9a4a', (o.lit ? 0.45 : 0.24) + Math.sin(t * 9) * 0.04);
    flame(ctx, x - 3, y - 4, 4, t, 1); flame(ctx, x + 3, y - 4, 3.4, t, 2.7); flame(ctx, x, y - 3, 5.4, t, 4.1);
    for (let i = 0; i < 4; i++) { const u = (t * 0.7 + i / 4) % 1; ctx.fillStyle = `rgba(255,${180 + i * 15},90,${1 - u})`; ctx.fillRect(x - 3 + Math.sin(u * 9 + i * 2) * 4, y - 12 - u * 22, 1.1, 1.1); }
  },
};


// ================================================================== demo scene (only with ?demo in the URL)
function registerDemo(game) {
  const T = TILE;
  const q = new URLSearchParams(location.search);
  const dz = clamp(parseFloat(q.get('dz')) || 1, 0.2, 2);
  const STY = ['cottage', 'shop', 'hall', 'cafe', 'arcade', 'boutique', 'barn', 'hut'];
  const SIGNS = ['啾啾小屋', '杂货铺', '议事厅', '🍲', '游乐城', '羽衣坊', '🌾', '🎣'];
  const COLORS = [
    { roof: '#d9644f', wall: '#f6ead2' }, { roof: '#e0735c', wall: '#f6e3c4' }, { roof: '#5f8fc9', wall: '#eee8dc' }, { roof: '#d9a441', wall: '#fbeccb' },
    { roof: '#a56bd0', wall: '#f3e6fa' }, { roof: '#e58fb0', wall: '#fdeaf1' }, { roof: '#7a5b4f', wall: '#c4503f' }, { roof: '#dcb866', wall: '#cfa979' },
  ];
  const houses = STY.map((s, i) => ({ s, x: (1 + (i % 4) * 9) * T, y: (2 + Math.floor(i / 4) * 7) * T, w: 7 * T, h: 5 * T, ...COLORS[i], sign: SIGNS[i], seed: 11 + i }));
  houses.push({ s: 'cottage', x: 37 * T, y: 2 * T, w: 8 * T, h: 6 * T, roof: '#7ab65a', wall: '#f8ecd2', sign: '🏠', seed: 3 });
  houses.push({ s: 'hut', x: 37 * T, y: 9 * T, w: 4 * T, h: 4 * T + 16, roof: '#d9b86a', wall: '#d8b48a', sign: '🎣', seed: 5 });
  houses.push({ s: 'cottage', x: 42 * T, y: 9 * T, w: 4 * T, h: 4 * T, roof: '#5f8fc9', wall: '#f3eee4', sign: '', seed: 8 });
  const ROOMS = ['plaster', 'wood', 'brick', 'stripe', 'floral'];
  const rooms = ROOMS.map((w, i) => ({ wall: w, x: (1 + i * 9) * T, y: 17 * T, w: 8, h: 5, windows: [1, 5], door: { tx: 3, side: i % 2 ? 'back' : 'bottom' } }));
  const KINDS = Object.keys(PROP_DEFS);
  const props = KINDS.map((k, i) => ({ k, x: (2 + (i % 11) * 4) * T, y: (27 + Math.floor(i / 11) * 6) * T + 96 }));
  const fenceY = (27 + Math.ceil(KINDS.length / 11) * 6) * T + 60;
  const W = 48, H = Math.ceil(fenceY / T) + 4;
  let bg = null;
  const ground = (ctx, view) => {
    if (!bg) {
      bg = mkCanvas(W * T, H * T);
      if (bg) {
        const g = bg.getContext('2d'); const r = mulberry(99);
        g.fillStyle = '#93cf6c'; g.fillRect(0, 0, W * T, H * T);
        for (let i = 0; i < 2600; i++) { g.fillStyle = rgba(r() < 0.5 ? '#a9dc82' : '#7fbf5c', 0.35); ell(g, r() * W * T, r() * H * T, 4 + r() * 12, 2 + r() * 5); g.fill(); }
        for (let i = 0; i < 4000; i++) { g.fillStyle = rgba(r() < 0.5 ? '#c5ea9f' : '#5f9e4a', 0.5); g.fillRect(r() * W * T, r() * H * T, 1, 2); }
        // street in front of the houses
        for (const yy of [7 * T + 4, 14 * T + 4]) { g.fillStyle = '#ecd9a8'; rr(g, 0, yy, W * T, 40, 12); g.fill(); g.fillStyle = 'rgba(200,170,120,0.3)'; for (let i = 0; i < 300; i++) g.fillRect(r() * W * T, yy + 4 + r() * 32, 2, 1); }
        // interior floor strip
        for (const rm of rooms) {
          g.fillStyle = '#d8b386'; g.fillRect(rm.x, rm.y, rm.w * T, rm.h * T);
          for (let yy = rm.y; yy < rm.y + rm.h * T; yy += 8) { g.fillStyle = rgba(r() < 0.5 ? '#e4c497' : '#c9a273', 0.8); g.fillRect(rm.x, yy, rm.w * T, 7.4); for (let xx = rm.x + r() * 30; xx < rm.x + rm.w * T; xx += 40 + r() * 30) { g.fillStyle = 'rgba(120,80,50,0.4)'; g.fillRect(xx, yy, 0.8, 7.4); } }
        }
        // prop plinths (soft paving under each prop so labels read)
        for (const p of props) { g.fillStyle = 'rgba(236,217,168,0.55)'; ell(g, p.x, p.y + 2, 56, 18); g.fill(); }
      }
    }
    const zoomed = dz !== 1;
    if (zoomed) { ctx.save(); ctx.translate(view.x, view.y); ctx.scale(dz, dz); ctx.translate(-view.x, -view.y); }
    if (bg) {
      const sx = clamp(Math.floor(view.x), 0, bg.width - 1), sy = clamp(Math.floor(view.y), 0, bg.height - 1);
      const sw = Math.min(bg.width - sx, Math.ceil(view.w / dz) + 2), shh = Math.min(bg.height - sy, Math.ceil(view.h / dz) + 2);
      if (sw > 0 && shh > 0) ctx.drawImage(bg, sx, sy, sw, shh, sx, sy, sw, shh);
    }
    const kit = game.kit.build;
    const p = game.clock?.phase?.() || 'day';
    const lit = p === 'night' || p === 'evening';
    const t = game.time;
    const vx0 = view.x - 200, vy0 = view.y - 220, vx1 = view.x + view.w / dz + 200, vy1 = view.y + view.h / dz + 200;
    const vis = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;
    ctx.font = '600 10px "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'; ctx.textAlign = 'center';
    for (const h of houses) {
      if (!vis(h.x + h.w / 2, h.y + h.h / 2)) continue;
      kit.house(ctx, h.x, h.y, h.w, h.h, { style: h.s, roof: h.roof, wall: h.wall, sign: h.sign, seed: h.seed, t, lit, label: h.s === 'arcade' ? '叽叽游乐城' : '' });
      ctx.fillStyle = 'rgba(40,30,50,0.7)'; ctx.fillText(h.s, h.x + h.w / 2, h.y + h.h + 30);
    }
    for (const rm of rooms) {
      if (!vis(rm.x + rm.w * T / 2, rm.y + rm.h * T / 2)) continue;
      kit.room(ctx, { x: rm.x, y: rm.y, w: rm.w, h: rm.h, wall: rm.wall, windows: rm.windows, door: rm.door, t, lit: true });
      ctx.fillStyle = 'rgba(40,30,50,0.7)'; ctx.fillText('room · ' + rm.wall, rm.x + rm.w * T / 2, rm.y + rm.h * T + 14);
    }
    for (const pr of props) {
      if (!vis(pr.x, pr.y)) continue;
      kit.prop(ctx, pr.k, pr.x, pr.y, { seed: pr.x + pr.y, t, lit });
      ctx.fillStyle = 'rgba(40,30,50,0.75)'; ctx.fillText(pr.k, pr.x, pr.y + 26);
    }
    ['wood', 'picket', 'stone', 'hedge'].forEach((k, i) => {
      const fx = (2 + i * 11) * T;
      kit.fence(ctx, fx, fenceY, fx + 7 * T, fenceY, { kind: k });
      kit.fence(ctx, fx + 8 * T, fenceY - 60, fx + 8 * T, fenceY + 20, { kind: k });
      ctx.fillStyle = 'rgba(40,30,50,0.75)'; ctx.fillText('fence · ' + k, fx + 3.5 * T, fenceY + 22);
    });
    if (zoomed) ctx.restore();
  };
  game.registerScene({
    id: 'demo_build', name: '建筑样张', w: W, h: H, spawn: { x: 4 * T, y: 8 * T }, arrivals: {}, music: 'town',
    spots: { a: { x: 64, y: 64 }, b: { x: 128, y: 64 }, c: { x: 192, y: 64 }, d: { x: 256, y: 64 } },
    drawGround: ground, isSolid: () => false, portals: [],
  });
}
