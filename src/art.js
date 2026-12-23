// 啾啾谷 · art — every picture in the world is drawn here with Canvas 2D (no images, no assets).
// game.art: drawChirp drawPet drawTile drawTree drawBush drawRock drawFlower drawHouse drawProp
//           drawShadow drawEmoji registerWearable palette
// Static pictures are rendered once into offscreen canvases at the current device scale and blitted.

const TAU = Math.PI * 2;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';

// ------------------------------------------------------------------ palette (soft pastel, plum ink)
const P = {
  grass: '#a9db8c', grassDark: '#86c272', grassLight: '#c8ebab',
  grass2: '#95ce88', grass2Dark: '#76b46d', grass2Light: '#b6e2a2',
  path: '#efdcb4', pathDark: '#d6bb8a', pathLight: '#f9eed4',
  sand: '#f7e8c1', sandDark: '#e3cc98', sandLight: '#fff8e4',
  water: '#8ed4ec', waterDeep: '#6cbde0', waterLight: '#e4f8fd',
  stone: '#d3cfe2', stoneDark: '#aaa4c2', stoneLight: '#ebe9f3',
  wood: '#ddb07a', woodDark: '#a97b4d', woodLight: '#efcb98',
  floor: '#f5e8cf', floorDark: '#e6d2ad', floorLight: '#fff8ea',
  carpet: '#f1b9bd', carpetDark: '#dc969e', carpetLight: '#fbd9d6',
  soil: '#bd8f66', soilDark: '#996f4c', soilLight: '#d2a87f',
  soilWet: '#8c654a', soilWetDark: '#6b4b36', soilWetLight: '#a57d60',
  dirt: '#d8b78f', dirtDark: '#bd9a73', dirtLight: '#e8cfac',
  leaf: '#8ccf7e', leafDark: '#64ad6c', leafLight: '#b5e39b',
  trunk: '#b08463', trunkDark: '#86603f',
  rock: '#c8c3d8', rockDark: '#9a93b3', rockLight: '#e4e1ee',
  roof: '#ec9a92', wall: '#fcf2df', door: '#bd8760',
  metal: '#7f7296', metalDark: '#554a6c', metalLight: '#a497ba',
  ink: '#4b3a55', cream: '#fff8ec', pink: '#ffb6c6', peach: '#ffc9a8', mint: '#bfe8d2',
  lilac: '#d7c8f2', sky: '#c4e8ff', gold: '#f6c65b', beak: '#f7a95c', foot: '#f2a25c',
  shadow: 'rgba(70,50,85,0.22)', outline: '#6b5577',
};
const INK = P.ink;
const DEF_LOOK = { body: '#ffd36e', belly: '#fff4d8', tuft: '#ff7f50', cheek: '#ffaaa5' };
const FLOWER_PAL = ['#ff9fb8', '#ffd166', '#c7a7ff', '#ffffff', '#ff9f80', '#8fd0ff'];
const FLOWER_NAMES = { pink: 0, red: 4, yellow: 1, gold: 1, purple: 2, violet: 2, white: 3, orange: 4, blue: 5 };

// ------------------------------------------------------------------ small pure helpers
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function mulberry32(a) {
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul((y | 0) + 0x9e37, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
function hashStr(s) {
  s = String(s);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function makeCanvas(w, h) {
  try {
    if (typeof document !== 'undefined' && document.createElement) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
      return c;
    }
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h)));
  } catch (e) { /* no canvas: callers draw directly */ }
  return null;
}

// ------------------------------------------------------------------ colours (any CSS colour accepted)
let colorCtx = null;
const rgbMemo = new Map();
const strMemo = new Map();
function parseColor(s) {
  s = s.trim().toLowerCase();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((ch) => ch + ch).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = parseInt(h.slice(0, 6), 16);
    if (!isFinite(n)) return null;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
  }
  const m = s.match(/^rgba?\(([^)]*)\)$/);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (p.length >= 3 && isFinite(p[0]) && isFinite(p[1]) && isFinite(p[2])) return [p[0], p[1], p[2], p.length > 3 && isFinite(p[3]) ? p[3] : 1];
  }
  return null;
}
function rgbOf(c) {
  if (typeof c !== 'string' || !c) return null;
  let v = rgbMemo.get(c);
  if (v !== undefined) return v;
  v = parseColor(c);
  if (!v) {
    if (colorCtx === null) { const cv = makeCanvas(1, 1); colorCtx = (cv && cv.getContext('2d')) || false; }
    if (colorCtx) {
      colorCtx.fillStyle = '#000000'; colorCtx.fillStyle = c; const a = colorCtx.fillStyle;
      colorCtx.fillStyle = '#ffffff'; colorCtx.fillStyle = c; const b = colorCtx.fillStyle;
      if (a === b && typeof a === 'string') v = parseColor(a);
    }
  }
  if (rgbMemo.size > 600) rgbMemo.clear();
  rgbMemo.set(c, v || null);
  return v || null;
}
function color(c, fallback) { return rgbOf(c) ? c : fallback; }
function memo(key, fn) {
  let v = strMemo.get(key);
  if (v === undefined) { if (strMemo.size > 1500) strMemo.clear(); v = fn(); strMemo.set(key, v); }
  return v;
}
function rgbStr(r, g, b, a) {
  return a == null || a >= 1 ? `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})` : `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${+a.toFixed(3)})`;
}
// amt < 0: darken toward plum ink; amt > 0: lighten toward white
function shade(c, amt) {
  return memo('s' + c + '|' + amt, () => {
    const v = rgbOf(c);
    if (!v) return c;
    const t = Math.abs(amt), to = amt < 0 ? [58, 40, 70] : [255, 255, 255];
    return rgbStr(v[0] + (to[0] - v[0]) * t, v[1] + (to[1] - v[1]) * t, v[2] + (to[2] - v[2]) * t, v[3]);
  });
}
function mix(c1, c2, t) {
  return memo('m' + c1 + '|' + c2 + '|' + t, () => {
    const a = rgbOf(c1), b = rgbOf(c2);
    if (!a || !b) return c1;
    return rgbStr(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t);
  });
}
function rgba(c, al) {
  return memo('a' + c + '|' + al, () => { const v = rgbOf(c); return v ? rgbStr(v[0], v[1], v[2], al) : c; });
}

// ------------------------------------------------------------------ path helpers
function dot(g, x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(0.01, r), 0, TAU); g.fill(); }
function ell(g, x, y, rx, ry, col, rot) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); g.fill(); }
function rr(g, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function fillStroke(g, fill, stroke, lw) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1.2; g.stroke(); }
}
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function sparkle(g, x, y, r, col) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
}
// union of circles with an opaque outline ring
function cluster(g, C, fill, ol, olw) {
  g.fillStyle = ol;
  for (let i = 0; i < C.length; i++) { const c = C[i]; g.beginPath(); g.arc(c[0], c[1], c[2] + olw, 0, TAU); g.fill(); }
  g.fillStyle = fill;
  for (let i = 0; i < C.length; i++) { const c = C[i]; g.beginPath(); g.arc(c[0], c[1], c[2], 0, TAU); g.fill(); }
}
// soft gradient shadow, used while building cached sprites
function shadowBlob(g, x, y, rx, ry) {
  if (!(rx > 0) || !(ry > 0)) return;
  g.save();
  g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, 'rgba(70,50,85,0.30)');
  gr.addColorStop(0.55, 'rgba(70,50,85,0.17)');
  gr.addColorStop(1, 'rgba(70,50,85,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill();
  g.restore();
}
function blobPath(g, cx, cy, rx, ry, rnd, n, flatY) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3, k = 0.86 + rnd() * 0.22;
    let px = cx + Math.cos(a) * rx * k, py = cy + Math.sin(a) * ry * k;
    if (flatY != null && py > flatY) py = flatY;
    pts.push([px, py]);
  }
  g.beginPath();
  g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  g.closePath();
}
function leafShape(g, len, wid) {
  g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(wid, -len * 0.5, 0, -len);
  g.quadraticCurveTo(-wid, -len * 0.5, 0, 0);
  g.closePath();
}
function blossom(g, x, y, r, col) {
  g.fillStyle = shade(col, -0.32);
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.95, 0, TAU); g.fill(); }
  g.fillStyle = col;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.72, 0, TAU); g.fill(); }
  dot(g, x, y, r * 0.6, '#ffd36b');
}

// ------------------------------------------------------------------ tiles (32x32 local units)
function grassBase(g, r, base, dark, light, nBlades) {
  g.fillStyle = base; g.fillRect(0, 0, 32, 32);
  g.globalAlpha = 0.22; ell(g, 10 + r() * 12, 10 + r() * 12, 4 + r() * 4, 2.5 + r() * 2.5, light); g.globalAlpha = 1;
  g.strokeStyle = dark; g.lineWidth = 1; g.lineCap = 'round';
  const n = nBlades || 6 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const x = 3 + r() * 26, y = 5 + r() * 24;
    g.beginPath(); g.moveTo(x - 1.5, y - 2.3); g.lineTo(x, y); g.lineTo(x + 1.3, y - 2.7); g.stroke();
  }
  for (let i = 0; i < 5; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.7, light);
}
const TILES = {
  grass(g, r, v) {
    grassBase(g, r, P.grass, P.grassDark, P.grassLight);
    if (v === 6) { const x = 8 + r() * 16, y = 8 + r() * 16; dot(g, x - 1.4, y, 1.5, '#78b967'); dot(g, x + 1.4, y, 1.5, '#78b967'); dot(g, x, y - 1.6, 1.5, '#7fc06d'); }
    if (v === 7) blossom(g, 8 + r() * 16, 8 + r() * 16, 1.1, '#ffffff');
  },
  grass2(g, r, v) {
    grassBase(g, r, P.grass2, P.grass2Dark, P.grass2Light, 8);
    g.strokeStyle = P.grass2Dark; g.lineWidth = 1.1;
    for (let i = 0; i < 2 + (v % 2); i++) {
      const x = 6 + r() * 20, y = 10 + r() * 16;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 1, y - 3, x - 2.6, y - 5);
      g.moveTo(x, y); g.lineTo(x + 0.3, y - 6);
      g.moveTo(x, y); g.quadraticCurveTo(x + 1, y - 3, x + 2.8, y - 4.6); g.stroke();
    }
    if (v >= 6) { const x = 8 + r() * 16, y = 8 + r() * 16; ell(g, x, y, 2.2, 1.4, '#e9dfc9'); ell(g, x, y - 1.6, 3, 2, v === 6 ? '#f39a8f' : '#f6d79a'); dot(g, x - 1, y - 2, 0.6, '#fff8ec'); }
  },
  flowers(g, r, v) {
    grassBase(g, r, P.grass, P.grassDark, P.grassLight, 5);
    const n = 3 + (v % 3);
    for (let i = 0; i < n; i++) blossom(g, 5 + r() * 22, 5 + r() * 22, 1.15 + r() * 0.35, FLOWER_PAL[Math.floor(r() * FLOWER_PAL.length)]);
  },
  path(g, r, v) {
    g.fillStyle = P.path; g.fillRect(0, 0, 32, 32);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 9; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.45 + r() * 0.4, P.pathDark);
    g.globalAlpha = 1;
    const n = 3 + (v % 3);
    for (let i = 0; i < n; i++) {
      const px = 4 + r() * 24, py = 4 + r() * 24, rx = 1.1 + r() * 1.3;
      ell(g, px, py + 0.5, rx, rx * 0.7, P.pathDark); ell(g, px - 0.3, py, rx * 0.85, rx * 0.58, P.pathLight);
    }
  },
  sand(g, r, v) {
    g.fillStyle = P.sand; g.fillRect(0, 0, 32, 32);
    g.globalAlpha = 0.6;
    for (let i = 0; i < 14; i++) dot(g, 1.5 + r() * 29, 1.5 + r() * 29, 0.5, P.sandDark);
    g.globalAlpha = 0.8;
    for (let i = 0; i < 5; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.6, P.sandLight);
    g.globalAlpha = 1;
    if (v === 6) { // little shell
      const x = 8 + r() * 16, y = 8 + r() * 16;
      g.beginPath(); g.moveTo(x, y + 2); g.arc(x, y + 2, 3.2, Math.PI * 1.1, Math.PI * 1.9); g.closePath();
      fillStroke(g, '#ffd3d6', '#d99aa3', 0.8);
      g.strokeStyle = '#e8a9b0'; g.lineWidth = 0.6; line(g, x, y + 2, x - 1.5, y - 0.6); line(g, x, y + 2, x + 1.5, y - 0.6);
    } else if (v === 7) { // tiny star shape
      const x = 8 + r() * 16, y = 8 + r() * 16;
      g.fillStyle = '#ffb98a'; g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rad = k % 2 ? 1.1 : 2.8; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
      g.closePath(); g.fill();
    }
  },
  stone(g, r, v) {
    const mortar = shade(P.stone, -0.14);
    g.fillStyle = mortar; g.fillRect(0, 0, 32, 32);
    const L = v % 3 === 0 ? [[1, 1, 14, 14], [17, 1, 14, 14], [1, 17, 14, 14], [17, 17, 14, 14]]
      : v % 3 === 1 ? [[1, 1, 19, 14], [22, 1, 9, 14], [1, 17, 9, 14], [12, 17, 19, 14]]
      : [[1, 1, 30, 14], [1, 17, 14, 14], [17, 17, 14, 14]];
    for (const s of L) {
      rr(g, s[0], s[1], s[2], s[3], 3);
      g.fillStyle = mix(P.stone, P.stoneLight, r() * 0.6); g.fill();
      g.save(); g.clip();
      g.globalAlpha = 0.5; g.fillStyle = P.stoneDark; g.fillRect(s[0], s[1] + s[3] - 1.6, s[2], 2);
      g.globalAlpha = 0.7; g.fillStyle = '#ffffff'; g.fillRect(s[0] + 2, s[1] + 0.6, s[2] - 4, 0.9);
      g.restore();
    }
    if (v >= 6) { g.strokeStyle = P.stoneDark; g.lineWidth = 0.7; const x = 5 + r() * 20, y = 4 + r() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 3); g.lineTo(x + 1, y + 6); g.stroke(); }
  },
  wood(g, r) {
    for (let i = 0; i < 4; i++) {
      const y = i * 8;
      g.fillStyle = mix(P.wood, i % 2 ? P.woodLight : shade(P.wood, -0.06), r() * 0.45); g.fillRect(0, y, 32, 8);
      g.globalAlpha = 0.3; g.strokeStyle = P.woodDark; g.lineWidth = 0.7;
      g.beginPath(); const gy = y + 2.5 + r() * 3; g.moveTo(2, gy); g.quadraticCurveTo(16, gy + (r() - 0.5) * 2.5, 30, gy); g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = shade(P.wood, -0.32); g.fillRect(0, y, 32, 0.9);
      const jx = 5 + r() * 22;
      g.fillRect(jx, y, 0.9, 8);
      dot(g, jx - 1.8, y + 4, 0.55, P.woodDark); dot(g, jx + 2.7, y + 4, 0.55, P.woodDark);
    }
  },
  floor(g, r) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = (i + j) % 2 ? mix(P.floor, P.floorDark, 0.5) : P.floor;
      g.fillRect(i * 16, j * 16, 16, 16);
      g.globalAlpha = 0.45; g.fillStyle = P.floorLight;
      g.beginPath(); g.moveTo(i * 16 + 2, j * 16 + 2); g.lineTo(i * 16 + 8, j * 16 + 2); g.lineTo(i * 16 + 2, j * 16 + 8); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(0, 0, 32, 0.8); g.fillRect(0, 16, 32, 0.8); g.fillRect(0, 0, 0.8, 32); g.fillRect(16, 0, 0.8, 32);
    g.globalAlpha = 0.25;
    for (let i = 0; i < 4; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.5, P.floorDark);
    g.globalAlpha = 1;
  },
  carpet(g, r) {
    g.fillStyle = P.carpet; g.fillRect(0, 0, 32, 32);
    g.strokeStyle = P.carpetLight; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(0, 16); g.lineTo(16, 0); g.lineTo(32, 16); g.lineTo(16, 32); g.closePath(); g.stroke();
    dot(g, 16, 16, 1.8, P.carpetDark);
    for (const c of [[0, 0], [32, 0], [0, 32], [32, 32]]) dot(g, c[0], c[1], 1.8, P.carpetDark);
    dot(g, 16, 16, 0.7, P.carpetLight);
    g.globalAlpha = 0.3;
    for (let i = 0; i < 10; i++) dot(g, r() * 32, r() * 32, 0.4, P.carpetDark);
    g.globalAlpha = 1;
  },
  soil(g, r) { soilBase(g, r, P.soil, P.soilDark, P.soilLight, false); },
  soilWet(g, r) { soilBase(g, r, P.soilWet, P.soilWetDark, P.soilWetLight, true); },
  dirt(g, r, v) {
    g.fillStyle = P.dirt; g.fillRect(0, 0, 32, 32);
    g.globalAlpha = 0.55;
    for (let i = 0; i < 10; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.5 + r() * 0.4, P.dirtDark);
    g.globalAlpha = 1;
    for (let i = 0; i < 2 + (v % 2); i++) { const px = 4 + r() * 24, py = 4 + r() * 24; ell(g, px, py + 0.5, 1.7, 1.1, P.dirtDark); ell(g, px - 0.3, py, 1.4, 0.9, P.dirtLight); }
    if (v >= 6) { g.strokeStyle = P.dirtDark; g.lineWidth = 0.7; const x = 6 + r() * 18, y = 6 + r() * 18; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 1.5); g.lineTo(x + 5, y + 0.5); g.moveTo(x + 3, y + 1.5); g.lineTo(x + 3.5, y + 4); g.stroke(); }
  },
  __unknown(g) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#ddd4ea' : '#ece6f4'; g.fillRect(i * 8, j * 8, 8, 8); }
  },
};
function soilBase(g, r, base, dark, light, wet) {
  g.fillStyle = base; g.fillRect(0, 0, 32, 32);
  for (const y0 of [5, 15.5, 26]) {
    g.globalAlpha = 0.55; g.fillStyle = light; g.fillRect(1, y0 - 2.2, 30, 1.6);
    g.globalAlpha = 0.8; g.fillStyle = dark; g.fillRect(1, y0 + 2, 30, 1.8);
    g.globalAlpha = 1;
  }
  for (let i = 0; i < 6; i++) dot(g, 2 + r() * 28, 2 + r() * 28, 0.6 + r() * 0.5, i % 2 ? dark : light);
  if (wet) {
    g.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) ell(g, 4 + r() * 24, 4 + r() * 24, 1.6, 0.6, '#e8f4ff');
    g.globalAlpha = 1;
  }
}

// water: per-variant ripple marks, animated over WN pre-rendered frames
const WN = 24, WV = 4;
function waterMarks(v) {
  const r = mulberry32(9001 + v * 131);
  const marks = [];
  for (let i = 0; i < 3; i++) marks.push({ x: 7 + r() * 18, y: 5 + r() * 22, w: 2.4 + r() * 2.4, p: r() });
  return { marks, sx: 6 + r() * 20, sy: 6 + r() * 20, sp: r(), dx: 10 + r() * 12, dy: 10 + r() * 12, drx: 3 + r() * 3, dry: 2 + r() * 2 };
}
function waterPaint(g, M, f) {
  g.fillStyle = P.water; g.fillRect(0, 0, 32, 32);
  g.globalAlpha = 0.35; ell(g, M.dx, M.dy, M.drx, M.dry, P.waterDeep); g.globalAlpha = 1;
  const ph = f / WN;
  g.strokeStyle = P.waterLight; g.lineWidth = 1.2; g.lineCap = 'round';
  for (const m of M.marks) {
    const a = Math.sin(TAU * (ph + m.p));
    if (a <= 0.05) continue;
    const ox = Math.sin(TAU * (ph * 2 + m.p)) * 1.2;
    g.globalAlpha = Math.min(1, a * 1.15) * 0.9;
    g.beginPath(); g.moveTo(m.x - m.w + ox, m.y); g.quadraticCurveTo(m.x + ox, m.y - 1.8, m.x + m.w + ox, m.y); g.stroke();
  }
  const sa = Math.pow(Math.max(0, Math.sin(TAU * (ph + M.sp))), 8);
  if (sa > 0.05) { g.globalAlpha = sa; sparkle(g, M.sx, M.sy, 2.2, '#ffffff'); }
  g.globalAlpha = 1;
}

// ------------------------------------------------------------------ trees, bushes, rocks, flowers
const LEAF = {
  round: ['#8ccf7e', '#7fc78c', '#9ad37a'],
  fruit: ['#8fd07c', '#84c98a', '#98d27a'],
  pine: ['#72c29f', '#7cc6a2', '#66b896'],
  palm: ['#82d08a', '#8cd27f', '#77c88e'],
};
const FRUIT = ['#f6837a', '#ffab6e', '#f4c95d'];
const TREE_BOX = { round: [-32, -76, 64, 86], fruit: [-32, -76, 64, 86], pine: [-28, -78, 56, 88], palm: [-40, -92, 84, 102] };
const ROUND_C = [[0, -44, 20], [-15, -36, 13], [15, -36, 13], [-9, -56, 12], [9, -56, 12], [0, -31, 13]];
const FRUIT_POS = [[-12, -38], [8, -33], [13, -46], [-4, -52], [-15, -48], [3, -42], [10, -58]];
const PINE_TIERS = [[-12, 23, 28], [-28, 18, 26], [-44, 13, 24]];
const PALM_ANGLES = [-3.0, -2.45, -1.9, -1.25, -0.7, -0.15];

function trunkPath(g) {
  g.beginPath(); g.moveTo(-4.5, -32); g.lineTo(4.5, -32); g.lineTo(5, -6);
  g.quadraticCurveTo(5.5, -1, 9, 0); g.lineTo(-9, 0); g.quadraticCurveTo(-5.5, -1, -5, -6); g.closePath();
}
function trunkPaint(g, tk) {
  trunkPath(g); g.fillStyle = tk; g.fill();
  g.save(); g.clip();
  g.globalAlpha = 0.45; g.fillStyle = shade(tk, -0.3); g.fillRect(1.6, -33, 9, 34);
  g.globalAlpha = 0.5; g.strokeStyle = shade(tk, -0.3); g.lineWidth = 0.8;
  line(g, -2, -24, -1.5, -18); line(g, 2, -14, 2.5, -8);
  g.restore();
  trunkPath(g); g.strokeStyle = shade(tk, -0.45); g.lineWidth = 1.4; g.stroke();
}
function roundTreePaint(g, leaf, fruit) {
  shadowBlob(g, 0, -1, 24, 7.5);
  trunkPaint(g, P.trunk);
  const dark = shade(leaf, -0.2), ol = shade(leaf, -0.5), light = shade(leaf, 0.3);
  cluster(g, ROUND_C, dark, ol, 1.6);
  g.fillStyle = leaf;
  for (const c of ROUND_C) { g.beginPath(); g.arc(c[0], c[1] - 2, c[2] - 2.6, 0, TAU); g.fill(); }
  g.fillStyle = light; g.globalAlpha = 0.65;
  for (const c of ROUND_C) { g.beginPath(); g.arc(c[0] - c[2] * 0.3, c[1] - c[2] * 0.4, c[2] * 0.34, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  const r = mulberry32(77);
  g.strokeStyle = dark; g.lineWidth = 1;
  for (let i = 0; i < 9; i++) { const px = -15 + r() * 30, py = -60 + r() * 30; g.beginPath(); g.moveTo(px - 1.6, py - 1); g.quadraticCurveTo(px, py + 1, px + 1.6, py - 1); g.stroke(); }
  if (fruit) {
    for (const f of FRUIT_POS) {
      g.beginPath(); g.arc(f[0], f[1], 2.8, 0, TAU); fillStroke(g, fruit, shade(fruit, -0.42), 1);
      g.globalAlpha = 0.8; dot(g, f[0] - 0.9, f[1] - 0.9, 0.9, '#ffffff'); g.globalAlpha = 1;
      g.strokeStyle = '#6a9a55'; g.lineWidth = 0.9; line(g, f[0], f[1] - 2.6, f[0] + 0.8, f[1] - 4);
    }
  }
}
function tierPath(g, y, w, h) {
  g.beginPath(); g.moveTo(-w, y - 1);
  g.quadraticCurveTo(-w * 0.5, y + 4, 0, y + 2); g.quadraticCurveTo(w * 0.5, y + 4, w, y - 1);
  g.quadraticCurveTo(w * 0.35, y - h * 0.45, 2, y - h + 1); g.quadraticCurveTo(0, y - h - 1.5, -2, y - h + 1);
  g.quadraticCurveTo(-w * 0.35, y - h * 0.45, -w, y - 1); g.closePath();
}
function pinePaint(g, leaf) {
  shadowBlob(g, 0, -1, 19, 6);
  rr(g, -3.5, -16, 7, 16, 1.5); fillStroke(g, P.trunk, shade(P.trunk, -0.45), 1.3);
  const dark = shade(leaf, -0.22), ol = shade(leaf, -0.5), light = shade(leaf, 0.3);
  for (const t of PINE_TIERS) {
    const y = t[0], w = t[1], h = t[2];
    tierPath(g, y, w, h); g.fillStyle = leaf; g.fill();
    g.save(); g.clip();
    g.globalAlpha = 0.45; g.fillStyle = dark; g.fillRect(0, y - h - 2, w + 2, h + 8);
    g.globalAlpha = 0.4; g.fillRect(-w - 2, y - 3, 2 * w + 4, 8);
    g.globalAlpha = 0.55; g.fillStyle = light;
    g.beginPath(); g.moveTo(-1, y - h + 5); g.lineTo(-w * 0.55, y - 3); g.lineTo(-w * 0.25, y - 2); g.closePath(); g.fill();
    g.restore();
    tierPath(g, y, w, h); g.strokeStyle = ol; g.lineWidth = 1.5; g.stroke();
  }
}
function frond(g, bx, by, a, L, leaf, dark, ol) {
  const tx = bx + Math.cos(a) * L, ty = by + Math.sin(a) * L + 7 * Math.abs(Math.cos(a));
  const mx = (bx + tx) / 2, my = (by + ty) / 2 - 6;
  const nx = -(ty - by), ny = tx - bx, k = 4.2 / (Math.hypot(nx, ny) || 1);
  g.beginPath(); g.moveTo(bx, by);
  g.quadraticCurveTo(mx + nx * k, my + ny * k, tx, ty);
  g.quadraticCurveTo(mx - nx * k, my - ny * k, bx, by);
  g.closePath(); fillStroke(g, leaf, ol, 1.3);
  g.strokeStyle = dark; g.lineWidth = 1;
  g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, tx, ty); g.stroke();
}
function palmPaint(g, leaf) {
  shadowBlob(g, 4, -1, 20, 6);
  const tk = '#d9b48a', tol = shade(tk, -0.45);
  const trunk = () => { g.beginPath(); g.moveTo(0, -1); g.quadraticCurveTo(-2, -32, 10, -58); };
  g.lineCap = 'round';
  g.strokeStyle = tol; g.lineWidth = 9; trunk(); g.stroke();
  g.strokeStyle = tk; g.lineWidth = 6.4; trunk(); g.stroke();
  g.strokeStyle = shade(tk, -0.25); g.lineWidth = 1.1;
  for (let i = 1; i < 8; i++) {
    const u = i / 8, x = 2 * u * (1 - u) * -2 + u * u * 10, y = (1 - u) * (1 - u) * -1 + 2 * u * (1 - u) * -32 + u * u * -58;
    g.beginPath(); g.moveTo(x - 3, y + 0.5); g.quadraticCurveTo(x, y + 2, x + 3, y + 0.5); g.stroke();
  }
  const dark = shade(leaf, -0.22), ol = shade(leaf, -0.5);
  for (const a of PALM_ANGLES) frond(g, 10, -60, a, 25, leaf, dark, ol);
  for (const c of [[7.5, -57, 3.2], [12.5, -56.5, 3.2], [10, -53.5, 3]]) { g.beginPath(); g.arc(c[0], c[1], c[2], 0, TAU); fillStroke(g, '#a8784f', '#6e4b31', 1); }
}

const BUSH_LEAF = ['#86cb7a', '#7cc386', '#93cf74', '#8ccf90'];
const BUSH_C = [[-8, -8, 7.5], [8, -8, 7.5], [0, -13, 9.5], [0, -6, 9]];
function bushPaint(g, v) {
  shadowBlob(g, 0, -1, 17, 5);
  const leaf = BUSH_LEAF[v % 4], dark = shade(leaf, -0.2);
  cluster(g, BUSH_C, dark, shade(leaf, -0.5), 1.5);
  g.fillStyle = leaf;
  for (const c of BUSH_C) { g.beginPath(); g.arc(c[0], c[1] - 1.6, c[2] - 2.2, 0, TAU); g.fill(); }
  g.fillStyle = shade(leaf, 0.3); g.globalAlpha = 0.65;
  for (const c of BUSH_C) { g.beginPath(); g.arc(c[0] - c[2] * 0.3, c[1] - c[2] * 0.42, c[2] * 0.32, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  if (v % 4 === 1) {
    for (const b of [[-7, -10], [4, -15], [9, -7], [-2, -6], [1, -19], [-10, -5]]) {
      g.beginPath(); g.arc(b[0], b[1], 1.7, 0, TAU); fillStroke(g, '#f2667a', '#a8404f', 0.8);
      dot(g, b[0] - 0.5, b[1] - 0.6, 0.5, '#ffffff');
    }
  } else if (v % 4 === 2) {
    const cols = ['#ffffff', '#ffd1dc', '#ffffff', '#ffe9a0', '#ffffff'];
    [[-8, -11], [3, -17], [9, -9], [-1, -8], [-5, -18]].forEach((b, i) => blossom(g, b[0], b[1], 1.2, cols[i]));
  } else {
    g.strokeStyle = dark; g.lineWidth = 0.9;
    for (const b of [[-6, -9], [5, -13], [2, -5]]) { g.beginPath(); g.moveTo(b[0] - 1.4, b[1] - 0.8); g.quadraticCurveTo(b[0], b[1] + 0.8, b[0] + 1.4, b[1] - 0.8); g.stroke(); }
  }
}
function rockOne(g, cx, cy, rx, ry, seed, moss) {
  const r = mulberry32(seed);
  const body = mix(P.rock, P.rockLight, r() * 0.3), ol = shade(P.rock, -0.48);
  blobPath(g, cx, cy, rx, ry, r, 7, cy + ry * 0.75);
  g.fillStyle = body; g.fill();
  g.save(); g.clip();
  g.globalAlpha = 0.45; ell(g, cx + rx * 0.45, cy + ry * 0.55, rx * 0.95, ry * 0.75, P.rockDark);
  g.globalAlpha = 0.7; ell(g, cx - rx * 0.3, cy - ry * 0.45, rx * 0.42, ry * 0.25, P.rockLight, -0.3);
  if (moss) { g.globalAlpha = 1; ell(g, cx - rx * 0.1, cy - ry * 0.85, rx * 0.6, ry * 0.35, '#9fd08a'); dot(g, cx - rx * 0.45, cy - ry * 0.55, 1, '#9fd08a'); dot(g, cx + rx * 0.3, cy - ry * 0.6, 0.8, '#8cc47a'); }
  g.restore();
  blobPath(g, cx, cy, rx, ry, mulberry32(seed), 7, cy + ry * 0.75);
  g.strokeStyle = ol; g.lineWidth = 1.4; g.stroke();
  g.strokeStyle = rgba(ol, 0.5); g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(cx + rx * 0.1, cy - ry * 0.2); g.lineTo(cx + rx * 0.3, cy + ry * 0.15); g.lineTo(cx + rx * 0.22, cy + ry * 0.4); g.stroke();
}
function rockPaint(g, v) {
  shadowBlob(g, 0, -1, 15, 4.5);
  if (v % 3 === 0) rockOne(g, 0, -7, 12, 8.5, 41, false);
  else if (v % 3 === 1) rockOne(g, 0, -8, 13, 9.5, 57, true);
  else { rockOne(g, -4, -8, 10.5, 8, 63, false); rockOne(g, 8.5, -4, 6, 4.2, 71, false); }
}
function flowerPaint(g, ci) {
  const col = FLOWER_PAL[ci % FLOWER_PAL.length];
  ell(g, -3.6, -2.4, 3.4, 1.6, '#7cc47a', -0.5); ell(g, 3.6, -2.4, 3.4, 1.6, '#7cc47a', 0.5);
  g.strokeStyle = '#4f9157'; g.lineWidth = 0.8;
  g.beginPath(); g.ellipse(-3.6, -2.4, 3.4, 1.6, -0.5, 0, TAU); g.stroke();
  g.beginPath(); g.ellipse(3.6, -2.4, 3.4, 1.6, 0.5, 0, TAU); g.stroke();
  const heads = [[-4.5, -11], [3.5, -14.5], [0.5, -8]];
  g.strokeStyle = '#5ea862'; g.lineWidth = 1.2;
  for (const h of heads) { g.beginPath(); g.moveTo(0, -1); g.quadraticCurveTo(h[0] * 0.3, h[1] * 0.5, h[0], h[1]); g.stroke(); }
  heads.forEach((h, i) => blossom(g, h[0], h[1], i === 2 ? 1.6 : 2, col));
}

// ------------------------------------------------------------------ houses
function roofPath(g, w, roofH) {
  const eL = -4, eR = w + 4, rT = 1, rTl = w * 0.2, rTr = w * 0.8;
  g.beginPath();
  g.moveTo(rTl + 3, rT); g.lineTo(rTr - 3, rT); g.quadraticCurveTo(rTr, rT, rTr + 1.5, rT + 2.5);
  g.lineTo(eR, roofH - 4); g.quadraticCurveTo(eR + 1.5, roofH, eR - 2.5, roofH);
  g.lineTo(eL + 2.5, roofH); g.quadraticCurveTo(eL - 1.5, roofH, eL, roofH - 4);
  g.lineTo(rTl - 1.5, rT + 2.5); g.quadraticCurveTo(rTl, rT, rTl + 3, rT); g.closePath();
}
function windowPaint(g, cx, wy, ww, wh, frameOL) {
  const x0 = cx - ww / 2;
  rr(g, x0 - 2, wy - 2, ww + 4, wh + 4, 3); fillStroke(g, '#fff9ef', frameOL, 1.2);
  rr(g, x0, wy, ww, wh, 2); g.fillStyle = '#bfe4f3'; g.fill();
  g.save(); g.clip();
  g.globalAlpha = 0.6; g.fillStyle = '#ffffff';
  g.beginPath(); g.moveTo(x0 + ww * 0.1, wy + wh); g.lineTo(x0 + ww * 0.5, wy); g.lineTo(x0 + ww * 0.75, wy); g.lineTo(x0 + ww * 0.35, wy + wh); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = '#fff9ef'; g.lineWidth = 1.6;
  line(g, cx, wy, cx, wy + wh); line(g, x0, wy + wh / 2, x0 + ww, wy + wh / 2);
  rr(g, x0 - 3, wy + wh + 1.5, ww + 6, 4, 1.5); fillStroke(g, '#c9915f', '#8a6040', 1);
  for (let i = 0; i < 4; i++) dot(g, x0 + ww * (0.08 + i * 0.28), wy + wh + 0.9, 1.9, '#7cc47a');
  for (let i = 0; i < 3; i++) dot(g, x0 + ww * (0.22 + i * 0.28), wy + wh - 0.1, 1.5, i % 2 ? '#ffd166' : '#ff9fb8');
}
function housePaint(g, w, h, roofC, wallC, doorC, sign) {
  const roofOL = shade(roofC, -0.45), wallOL = shade(wallC, -0.42), doorOL = shade(doorC, -0.45);
  const roofH = Math.max(18, Math.min(h * 0.5, h - 26));
  const wx0 = Math.round(w * 0.07), wx1 = w - wx0, wallTop = roofH * 0.78;
  shadowBlob(g, w / 2, h - 1, w * 0.56, 8);
  // chimney (behind the roof)
  const chw = Math.max(8, Math.round(w * 0.075)), chx = Math.round(w * 0.68), chC = '#dca796';
  rr(g, chx, -5, chw, roofH * 0.42 + 5, 1); fillStroke(g, chC, shade(chC, -0.45), 1.3);
  rr(g, chx - 1.5, -8, chw + 3, 4, 1.5); fillStroke(g, shade(chC, -0.1), shade(chC, -0.45), 1.3);
  // wall
  g.beginPath(); g.rect(wx0, wallTop, wx1 - wx0, h - wallTop); g.fillStyle = wallC; g.fill();
  g.save(); g.clip();
  g.strokeStyle = wallOL; g.globalAlpha = 0.12; g.lineWidth = 1;
  for (let yy = wallTop + 9; yy < h - 6; yy += 7) line(g, wx0, yy, wx1, yy);
  g.fillStyle = wallOL; g.globalAlpha = 0.16; g.fillRect(wx0, wallTop, wx1 - wx0, 6);
  g.globalAlpha = 0.08; g.fillRect(wx1 - (wx1 - wx0) * 0.14, wallTop, w, h);
  g.restore();
  g.fillStyle = shade(wallC, -0.1);
  g.fillRect(wx0, wallTop, 3, h - wallTop); g.fillRect(wx1 - 3, wallTop, 3, h - wallTop);
  g.strokeStyle = wallOL; g.lineWidth = 1.4; g.strokeRect(wx0, wallTop, wx1 - wx0, h - wallTop);
  // foundation
  const fnd = '#cdc7da';
  rr(g, wx0 - 2, h - 6, wx1 - wx0 + 4, 6, 1.5); fillStroke(g, fnd, shade(fnd, -0.42), 1.2);
  g.strokeStyle = rgba(shade(fnd, -0.42), 0.5); g.lineWidth = 0.8;
  for (let xx = wx0 + 8; xx < wx1 - 4; xx += 11) line(g, xx, h - 5, xx, h - 1);
  // door metrics
  const dw = clamp(w * 0.2, 16, 30), dh = clamp((h - wallTop) * 0.66, 20, 44);
  const dcx = w / 2, dx = dcx - dw / 2, dy = h - dh;
  // windows
  const ww = clamp(w * 0.13, 12, 22), wh = ww * 0.92, gap = dx - wx0;
  if (gap >= ww + 12) {
    const wy = wallTop + Math.max(6, (h - wallTop - wh) * 0.3);
    if (wy + wh + 6 < h - 6) { windowPaint(g, wx0 + gap / 2, wy, ww, wh, wallOL); windowPaint(g, w - (wx0 + gap / 2), wy, ww, wh, wallOL); }
  }
  // door
  g.beginPath(); g.moveTo(dx - 2.5, h); g.lineTo(dx - 2.5, dy + dw / 2); g.arc(dcx, dy + dw / 2, dw / 2 + 2.5, Math.PI, 0); g.lineTo(dx + dw + 2.5, h); g.closePath();
  fillStroke(g, shade(wallC, -0.16), wallOL, 1.2);
  const doorPath = () => { g.beginPath(); g.moveTo(dx, h); g.lineTo(dx, dy + dw / 2); g.arc(dcx, dy + dw / 2, dw / 2, Math.PI, 0); g.lineTo(dx + dw, h); g.closePath(); };
  doorPath(); g.fillStyle = doorC; g.fill();
  g.save(); g.clip();
  g.strokeStyle = doorOL; g.globalAlpha = 0.35; g.lineWidth = 1;
  line(g, dx + dw / 3, dy, dx + dw / 3, h); line(g, dx + (2 * dw) / 3, dy, dx + (2 * dw) / 3, h);
  g.globalAlpha = 0.15; g.fillStyle = doorOL; g.fillRect(dx + dw * 0.72, dy, dw, dh);
  g.restore();
  doorPath(); g.strokeStyle = doorOL; g.lineWidth = 1.3; g.stroke();
  if (dh > 26) { g.beginPath(); g.arc(dcx, dy + dw * 0.5, dw * 0.17, 0, TAU); fillStroke(g, '#d9f1fa', doorOL, 1); }
  g.beginPath(); g.arc(dx + dw * 0.78, dy + dh * 0.6, 1.6, 0, TAU); fillStroke(g, P.gold, shade(P.gold, -0.45), 0.8);
  rr(g, dx - 5, h - 2, dw + 10, 4.5, 2); fillStroke(g, '#ebe6f2', '#a9a3bf', 1.1);
  // roof
  roofPath(g, w, roofH); g.fillStyle = roofC; g.fill();
  g.save(); g.clip();
  g.strokeStyle = shade(roofC, -0.2); g.lineWidth = 1.1;
  let row = 0;
  for (let yy = 8; yy < roofH - 3; yy += 6.5, row++) {
    const off = (row % 2) * 4;
    g.beginPath();
    for (let xx = -8 + off; xx < w + 12; xx += 8) { g.moveTo(xx + 4, yy); g.arc(xx, yy, 4, 0, Math.PI); }
    g.stroke();
  }
  g.globalAlpha = 0.4; g.fillStyle = shade(roofC, 0.35); g.fillRect(-6, 0, w + 12, 4.5);
  g.globalAlpha = 0.5; g.fillStyle = shade(roofC, -0.22); g.fillRect(-8, roofH - 4.5, w + 16, 5);
  g.globalAlpha = 0.12; g.fillStyle = roofOL;
  g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w + 10, 0); g.lineTo(w + 10, roofH); g.lineTo(w * 0.72, roofH); g.closePath(); g.fill();
  g.restore();
  roofPath(g, w, roofH); g.strokeStyle = roofOL; g.lineWidth = 1.6; g.stroke();
  if (roofH > 42 && w > 88) {
    const ar = Math.min(7, roofH * 0.13), ay = roofH * 0.52;
    g.beginPath(); g.arc(w / 2, ay, ar + 2, 0, TAU); fillStroke(g, '#fff9ef', roofOL, 1.2);
    dot(g, w / 2, ay, ar, '#bfe4f3');
    g.strokeStyle = '#fff9ef'; g.lineWidth = 1.4; line(g, w / 2 - ar, ay, w / 2 + ar, ay); line(g, w / 2, ay - ar, w / 2, ay + ar);
  }
  // sign plaque above the door
  if (sign) {
    const txt = String(sign);
    g.font = `12px ${EMOJI_FONT}`;
    const tw = Math.max(22, (g.measureText ? g.measureText(txt).width : 12) + 9);
    const py = Math.max(wallTop - 4, dy - 21);
    g.strokeStyle = '#8a6040'; g.lineWidth = 0.9; line(g, dcx - tw / 2 + 4, py, dcx - tw / 2 + 4, py - 3); line(g, dcx + tw / 2 - 4, py, dcx + tw / 2 - 4, py - 3);
    rr(g, dcx - tw / 2, py, tw, 17, 4); fillStroke(g, '#fff4d8', '#a97b4d', 1.4);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
    g.fillText(txt, dcx, py + 9);
  }
}

// ------------------------------------------------------------------ props (base centre at 0,0)
function woodCols(c) { const w = c || P.wood; return [w, shade(w, -0.45), shade(w, 0.2)]; }
const PROPS = {
  lamp: { box: [-14, -62, 28, 68], paint(g) {
    shadowBlob(g, 0, 0, 9, 3.5);
    const m = P.metal, md = P.metalDark;
    rr(g, -6, -6, 12, 6, 2); fillStroke(g, m, md, 1.2);
    rr(g, -2, -44, 4, 39, 1.5); fillStroke(g, m, md, 1.2);
    g.fillStyle = P.metalLight; g.fillRect(-1.2, -42, 0.9, 35);
    rr(g, -4.5, -39, 9, 2.6, 1); fillStroke(g, m, md, 1);
    rr(g, -6, -50, 12, 11, 2); fillStroke(g, '#fff3c4', md, 1.2);
    g.strokeStyle = md; g.lineWidth = 1; line(g, 0, -50, 0, -39);
    g.beginPath(); g.moveTo(-8.5, -50); g.lineTo(8.5, -50); g.lineTo(3, -55.5); g.lineTo(-3, -55.5); g.closePath(); fillStroke(g, m, md, 1.2);
    g.beginPath(); g.arc(0, -57, 1.8, 0, TAU); fillStroke(g, m, md, 1);
  } },
  bench: { box: [-25, -28, 50, 32], paint(g) {
    shadowBlob(g, 0, -1, 23, 5);
    const [w, wd, wl] = woodCols();
    rr(g, -19, -25, 3.5, 22, 1); fillStroke(g, w, wd, 1.1); rr(g, 15.5, -25, 3.5, 22, 1); fillStroke(g, w, wd, 1.1);
    rr(g, -21, -24, 42, 5, 2); fillStroke(g, wl, wd, 1.2); rr(g, -21, -17.5, 42, 5, 2); fillStroke(g, wl, wd, 1.2);
    rr(g, -22, -11, 44, 6, 2); fillStroke(g, wl, wd, 1.2);
    rr(g, -22, -6, 44, 3, 1.2); fillStroke(g, w, wd, 1.1);
    rr(g, -19, -3.5, 3.5, 4, 1); fillStroke(g, shade(w, -0.15), wd, 1); rr(g, 15.5, -3.5, 3.5, 4, 1); fillStroke(g, shade(w, -0.15), wd, 1);
  } },
  sign: { box: [-17, -36, 34, 40], paint(g) {
    shadowBlob(g, 0, 0, 8, 3);
    const [w, wd, wl] = woodCols();
    rr(g, -2, -22, 4, 22, 1.2); fillStroke(g, w, wd, 1.2);
    rr(g, -15, -34, 30, 16, 3); fillStroke(g, wl, wd, 1.4);
    g.strokeStyle = rgba(wd, 0.5); g.lineWidth = 1.2; line(g, -9, -28.5, 9, -28.5); line(g, -7, -23.5, 6, -23.5);
    dot(g, -12, -31, 0.8, wd); dot(g, 12, -31, 0.8, wd);
  } },
  fountain: { box: [-37, -50, 74, 58], paint(g) {
    shadowBlob(g, 0, -1, 35, 8);
    const st = '#d8d4e6', stD = '#9d97b6', stL = '#eeedf5';
    g.beginPath(); g.moveTo(-32, -12); g.lineTo(-32, -3); g.ellipse(0, -3, 32, 10, 0, Math.PI, 0, true); g.lineTo(32, -12); g.closePath();
    fillStroke(g, st, stD, 1.4);
    g.strokeStyle = rgba(stD, 0.55); g.lineWidth = 0.9;
    for (let i = -3; i <= 3; i++) { const x = i * 9, k = Math.sqrt(Math.max(0, 1 - (x / 32) * (x / 32))); line(g, x, -12 + 11 * k, x, -3 + 10 * k); }
    g.beginPath(); g.ellipse(0, -12, 32, 11, 0, 0, TAU); fillStroke(g, stL, stD, 1.4);
    g.beginPath(); g.ellipse(0, -12.5, 27, 8.5, 0, 0, TAU); g.fillStyle = P.water; g.fill();
    g.save(); g.clip(); g.globalAlpha = 0.6; ell(g, 0, -19, 30, 8, P.waterDeep); g.restore();
    g.strokeStyle = stD; g.lineWidth = 1; g.beginPath(); g.ellipse(0, -12.5, 27, 8.5, 0, 0, TAU); g.stroke();
    rr(g, -4, -34, 8, 22, 2); fillStroke(g, st, stD, 1.2);
    g.fillStyle = stL; g.fillRect(-2.5, -32, 1.2, 18);
    g.beginPath(); g.ellipse(0, -34, 11, 4, 0, 0, TAU); fillStroke(g, stL, stD, 1.2);
    ell(g, 0, -34.5, 8.5, 2.6, P.water);
  } },
  crate: { box: [-15, -28, 30, 32], paint(g) {
    shadowBlob(g, 0, -1, 15, 4);
    const [w, wd, wl] = woodCols('#dcae76');
    g.beginPath(); g.moveTo(-12, -20); g.lineTo(12, -20); g.lineTo(10, -24.5); g.lineTo(-10, -24.5); g.closePath(); fillStroke(g, wl, wd, 1.2);
    rr(g, -12, -20, 24, 20, 1.5); fillStroke(g, w, wd, 1.3);
    g.strokeStyle = rgba(wd, 0.5); g.lineWidth = 0.9; line(g, -11, -13.3, 11, -13.3); line(g, -11, -6.6, 11, -6.6);
    g.strokeStyle = shade(w, -0.12); g.lineWidth = 3.2; line(g, -9, -3, 9, -17);
    g.strokeStyle = rgba(wd, 0.6); g.lineWidth = 0.8; line(g, -10, -4.2, 8, -18.2); line(g, -8, -1.8, 10, -15.8);
    for (const p of [[-10, -18], [10, -18], [-10, -2], [10, -2]]) dot(g, p[0], p[1], 0.8, wd);
  } },
  barrel: { box: [-14, -32, 28, 36], paint(g) {
    shadowBlob(g, 0, -1, 12, 4);
    const w = '#c99363', wd = shade(w, -0.45), hoop = '#8f8aa3';
    g.beginPath(); g.moveTo(-9, -26); g.quadraticCurveTo(-12.5, -13.5, -9, -1); g.lineTo(9, -1); g.quadraticCurveTo(12.5, -13.5, 9, -26); g.closePath();
    fillStroke(g, w, wd, 1.3);
    g.strokeStyle = rgba(wd, 0.45); g.lineWidth = 0.9;
    for (const x of [-4.5, 0, 4.5]) { g.beginPath(); g.moveTo(x, -25); g.quadraticCurveTo(x * 1.3, -13.5, x, -2); g.stroke(); }
    g.globalAlpha = 0.25; g.fillStyle = '#ffffff'; g.fillRect(-6.5, -24, 2, 21); g.globalAlpha = 1;
    for (const y of [-21, -6]) { rr(g, -10.4, y - 1.6, 20.8, 3.2, 1.6); fillStroke(g, hoop, shade(hoop, -0.4), 0.9); }
    g.beginPath(); g.ellipse(0, -26, 9, 3, 0, 0, TAU); fillStroke(g, shade(w, 0.15), wd, 1.2);
    g.strokeStyle = rgba(wd, 0.5); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -26, 6.2, 1.9, 0, 0, TAU); g.stroke();
  } },
  mailbox: { box: [-12, -42, 30, 46], paint(g) {
    shadowBlob(g, 0, 0, 8, 3);
    const [w, wd] = woodCols(), b = '#f19c9c', bd = shade(b, -0.45);
    rr(g, -1.8, -24, 3.6, 24, 1); fillStroke(g, w, wd, 1.1);
    g.strokeStyle = P.metal; g.lineWidth = 1.2; line(g, 9.5, -24, 9.5, -38);
    g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(9.5, -38); g.lineTo(15.5, -36.2); g.lineTo(9.5, -34); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-9, -22); g.lineTo(-9, -31); g.arc(0, -31, 9, Math.PI, 0); g.lineTo(9, -22); g.closePath(); fillStroke(g, b, bd, 1.3);
    g.globalAlpha = 0.35; ell(g, -4.5, -34, 2.5, 1.5, '#ffffff', -0.4); g.globalAlpha = 1;
    g.strokeStyle = bd; g.lineWidth = 1.6; line(g, -4, -30, 4, -30);
    rr(g, -4.5, -27.5, 9, 4, 1); fillStroke(g, '#fff4e8', null);
    rr(g, -10, -23, 20, 2.6, 1); fillStroke(g, shade(b, -0.15), bd, 1);
  } },
  table: { box: [-22, -32, 44, 36], paint(g) {
    shadowBlob(g, 0, -1, 17, 4.5);
    const [w, wd, wl] = woodCols();
    rr(g, -2.5, -16, 5, 14, 1.5); fillStroke(g, w, wd, 1.1);
    g.beginPath(); g.ellipse(0, -1.5, 8, 2.5, 0, 0, TAU); fillStroke(g, w, wd, 1.1);
    g.beginPath(); g.ellipse(0, -18, 18, 7.5, 0, 0, TAU); fillStroke(g, shade(w, -0.12), wd, 1.2);
    g.beginPath(); g.ellipse(0, -20.5, 18, 7.5, 0, 0, TAU); fillStroke(g, wl, wd, 1.2);
    g.strokeStyle = rgba(wd, 0.3); g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, -20.5, 12, 4.6, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
    g.globalAlpha = 0.5; ell(g, -6, -23, 4, 1.3, '#ffffff', -0.15); g.globalAlpha = 1;
  } },
  chair: { box: [-12, -34, 24, 38], paint(g) {
    shadowBlob(g, 0, -1, 10, 3.5);
    const [w, wd, wl] = woodCols();
    rr(g, -8, -30, 3, 22, 1); fillStroke(g, w, wd, 1); rr(g, 5, -30, 3, 22, 1); fillStroke(g, w, wd, 1);
    rr(g, -8.5, -31.5, 17, 4.5, 1.8); fillStroke(g, wl, wd, 1.1); rr(g, -8.5, -24.5, 17, 3, 1.2); fillStroke(g, wl, wd, 1);
    g.beginPath(); g.moveTo(-9, -10); g.lineTo(9, -10); g.lineTo(8, -14.5); g.lineTo(-8, -14.5); g.closePath(); fillStroke(g, wl, wd, 1.1);
    g.globalAlpha = 0.85; ell(g, 0, -12.3, 6, 1.6, '#f4a7b9'); g.globalAlpha = 1;
    rr(g, -9, -10, 18, 3, 1); fillStroke(g, w, wd, 1);
    rr(g, -8.5, -7, 3, 7, 1); fillStroke(g, shade(w, -0.1), wd, 1); rr(g, 5.5, -7, 3, 7, 1); fillStroke(g, shade(w, -0.1), wd, 1);
  } },
  stall: { box: [-38, -72, 76, 78], paint(g) {
    shadowBlob(g, 0, -1, 35, 7);
    const [w, wd, wl] = woodCols(), aw = '#f7a8b8', awD = shade(aw, -0.42);
    rr(g, -30, -60, 4, 58, 1.5); fillStroke(g, w, wd, 1.1); rr(g, 26, -60, 4, 58, 1.5); fillStroke(g, w, wd, 1.1);
    rr(g, -31, -22, 62, 22, 2); fillStroke(g, w, wd, 1.3);
    g.strokeStyle = rgba(wd, 0.45); g.lineWidth = 1;
    for (const x of [-27, -8, 11]) { rr(g, x, -18, 16, 14, 2); g.stroke(); }
    rr(g, -33, -26, 66, 5, 2); fillStroke(g, wl, wd, 1.2);
    const fruits = ['#f6837a', '#ffd166', '#9ed57f'];
    [-18, 0, 18].forEach((x, i) => {
      for (const f of [[-3.5, -31], [0, -32.5], [3.5, -31], [-1.6, -34.5], [1.8, -34.6]]) { g.beginPath(); g.arc(x + f[0], f[1], 2.5, 0, TAU); fillStroke(g, fruits[i], shade(fruits[i], -0.42), 0.8); }
      rr(g, x - 7, -31, 14, 6, 2); fillStroke(g, '#d9a066', shade('#d9a066', -0.45), 1);
      g.strokeStyle = rgba(shade('#d9a066', -0.45), 0.5); g.lineWidth = 0.7; line(g, x - 6, -28, x + 6, -28);
    });
    const awPath = () => {
      g.beginPath(); g.moveTo(-36, -52); g.lineTo(-32, -66); g.lineTo(32, -66); g.lineTo(36, -52);
      for (let k = 0; k < 8; k++) g.arc(36 - 4.5 - 9 * k, -52, 4.5, 0, Math.PI, false);
      g.closePath();
    };
    awPath(); g.fillStyle = '#fff6e6'; g.fill();
    g.save(); g.clip(); g.fillStyle = aw;
    for (let k = 0; k < 8; k += 2) { g.beginPath(); g.moveTo(-36 + 9 * k, -47); g.lineTo(-33.5 + 8 * k, -66); g.lineTo(-25.5 + 8 * k, -66); g.lineTo(-27 + 9 * k, -47); g.closePath(); g.fill(); }
    g.globalAlpha = 0.15; g.fillStyle = awD; g.fillRect(-40, -56, 80, 10);
    g.restore();
    awPath(); g.strokeStyle = awD; g.lineWidth = 1.3; g.stroke();
    rr(g, -34, -69, 68, 4.5, 2); fillStroke(g, aw, awD, 1.2);
  } },
  well: { box: [-28, -70, 56, 76], paint(g) {
    shadowBlob(g, 0, -1, 25, 6);
    const [w, wd] = woodCols(), st = '#d3cfe2', stD = '#9a93b3', stL = '#ebe9f3';
    rr(g, -19, -54, 3.5, 40, 1); fillStroke(g, w, wd, 1.1); rr(g, 15.5, -54, 3.5, 40, 1); fillStroke(g, w, wd, 1.1);
    g.strokeStyle = wd; g.lineWidth = 2.6; line(g, -16, -45, 16, -45);
    g.strokeStyle = '#c8b28a'; g.lineWidth = 1; line(g, 0, -45, 0, -34);
    g.beginPath(); g.moveTo(-4, -34); g.lineTo(4, -34); g.lineTo(3, -27); g.lineTo(-3, -27); g.closePath(); fillStroke(g, '#9fb6d6', shade('#9fb6d6', -0.45), 1);
    g.beginPath(); g.moveTo(-20, -18); g.lineTo(-20, -4); g.ellipse(0, -4, 20, 6.5, 0, Math.PI, 0, true); g.lineTo(20, -18); g.closePath(); fillStroke(g, st, stD, 1.3);
    g.strokeStyle = rgba(stD, 0.6); g.lineWidth = 0.8;
    for (const yy of [-13, -8]) { g.beginPath(); g.ellipse(0, yy, 20, 6.5, 0, 0.15, Math.PI - 0.15); g.stroke(); }
    for (const x of [-12, -2, 9]) { const k = Math.sqrt(1 - (x / 20) * (x / 20)); line(g, x, -13 + 6.5 * k, x, -8 + 6.5 * k); }
    for (const x of [-7, 4, 14]) { const k = Math.sqrt(1 - (x / 20) * (x / 20)); line(g, x, -18 + 7 * k, x, -13 + 6.5 * k); line(g, x, -8 + 6.5 * k, x, -4 + 6.5 * k); }
    g.beginPath(); g.ellipse(0, -18, 20, 7, 0, 0, TAU); fillStroke(g, stL, stD, 1.3);
    ell(g, 0, -18, 15.5, 4.6, '#5d6a8a'); g.globalAlpha = 0.6; ell(g, -4, -19, 3, 0.8, '#bfe4f3'); g.globalAlpha = 1;
    const rc = P.roof, rcD = shade(rc, -0.45);
    g.beginPath(); g.moveTo(-25, -47); g.lineTo(-8, -64); g.quadraticCurveTo(0, -67, 8, -64); g.lineTo(25, -47); g.quadraticCurveTo(0, -44, -25, -47); g.closePath();
    fillStroke(g, rc, rcD, 1.3);
    g.strokeStyle = rgba(rcD, 0.45); g.lineWidth = 0.9; line(g, -16, -52.5, 16, -52.5); line(g, -9, -59, 9, -59);
  } },
  fence: { box: [-20, -27, 40, 31], paint(g) {
    const fc = '#fbf4e6', fd = '#a99bb4';
    g.fillStyle = 'rgba(70,50,85,0.14)'; g.beginPath(); g.ellipse(0, 0, 17, 2.2, 0, 0, TAU); g.fill();
    rr(g, -17, -19, 34, 3.2, 1.2); fillStroke(g, fc, fd, 1); rr(g, -17, -11, 34, 3.2, 1.2); fillStroke(g, fc, fd, 1);
    for (const px of [-16, 0, 16]) {
      const top = px === 0 ? -22.5 : -24.5;
      g.beginPath(); g.moveTo(px - 2.6, 0); g.lineTo(px - 2.6, top + 3.5); g.lineTo(px, top); g.lineTo(px + 2.6, top + 3.5); g.lineTo(px + 2.6, 0); g.closePath();
      fillStroke(g, fc, fd, 1.1);
    }
  } },
  counter: { box: [-35, -40, 70, 44], paint(g) {
    shadowBlob(g, 0, -1, 33, 6);
    const [w, wd] = woodCols(), top = '#f0e2c8', topD = '#b49a76';
    rr(g, -32, -24, 64, 24, 2); fillStroke(g, w, wd, 1.3);
    g.strokeStyle = rgba(wd, 0.45); g.lineWidth = 1;
    for (const x of [-28, -9, 10]) { rr(g, x, -20, 18, 16, 2); g.stroke(); }
    rr(g, -34, -30, 68, 7, 2.5); fillStroke(g, top, topD, 1.3);
    g.globalAlpha = 0.6; g.fillStyle = '#ffffff'; g.fillRect(-30, -28.8, 60, 1); g.globalAlpha = 1;
    g.beginPath(); g.arc(21, -30, 3.2, Math.PI, 0); g.closePath(); fillStroke(g, P.gold, shade(P.gold, -0.45), 1);
    dot(g, 21, -33.8, 0.9, shade(P.gold, -0.2));
    rr(g, -24, -38, 8, 8.5, 2.5); fillStroke(g, 'rgba(220,240,250,0.9)', '#8fb0c0', 1);
    for (const c of [['#ff9fb8', -21.5, -32.5], ['#ffd166', -18.5, -33], ['#9ed57f', -20, -35]]) dot(g, c[1], c[2], 1.2, c[0]);
  } },
  shelf: { box: [-23, -61, 46, 65], paint(g) {
    shadowBlob(g, 0, -1, 21, 5);
    const [w, wd, wl] = woodCols();
    rr(g, -20, -56, 40, 56, 2); fillStroke(g, w, wd, 1.3);
    rr(g, -17, -53, 34, 50, 1); g.fillStyle = shade(w, -0.2); g.fill();
    for (const y of [-38, -21, -4]) { rr(g, -18, y, 36, 3, 1); fillStroke(g, wl, wd, 1); }
    const jars = ['#ffd1dc', '#d4f1c5', '#ffe7a3'];
    jars.forEach((c, i) => { const x = -14 + i * 10; rr(g, x, -48, 7, 10, 2.2); fillStroke(g, c, shade(c, -0.45), 1); rr(g, x - 0.5, -50, 8, 2.5, 1); fillStroke(g, '#c9915f', '#8a6040', 0.8); });
    const books = ['#8fb8e8', '#f39a9a', '#9ed57f', '#c7a7ff', '#ffd166', '#f6b38a'];
    let bx = -16;
    books.forEach((c, i) => { const bh = 11 + ((i * 7) % 4), bw = 4 + (i % 2); rr(g, bx, -21 - bh, bw, bh, 0.8); fillStroke(g, c, shade(c, -0.45), 0.8); bx += bw + 0.8; });
    rr(g, -15, -15, 12, 11, 2); fillStroke(g, '#d9a066', shade('#d9a066', -0.45), 1);
    g.strokeStyle = rgba(shade('#d9a066', -0.45), 0.5); g.lineWidth = 0.7; line(g, -14, -11, -4, -11);
    g.beginPath(); g.arc(8, -9, 5, 0, TAU); fillStroke(g, '#bfe8d2', shade('#bfe8d2', -0.45), 1);
    rr(g, -22, -59, 44, 4, 1.5); fillStroke(g, wl, wd, 1.2);
  } },
  bed: { box: [-23, -65, 46, 70], paint(g) {
    shadowBlob(g, 0, -1, 23, 5);
    const [w, wd] = woodCols(), bl = '#a9cdf2', blD = '#6f93bf';
    rr(g, -20, -62, 40, 14, 4); fillStroke(g, w, wd, 1.3);
    rr(g, -19, -52, 38, 50, 3); fillStroke(g, shade(w, -0.1), wd, 1.2);
    rr(g, -17, -52, 34, 44, 3); fillStroke(g, '#fffaf2', '#cbbfae', 1);
    rr(g, -11, -50, 22, 9, 4); fillStroke(g, '#ffffff', '#cbbfae', 1);
    rr(g, -18, -38, 36, 32, 3); fillStroke(g, bl, blD, 1.2);
    g.globalAlpha = 0.6;
    for (const p of [[-10, -28], [0, -24], [10, -29], [-6, -15], [6, -13]]) sparkle(g, p[0], p[1], 2, '#ffffff');
    g.globalAlpha = 1;
    rr(g, -18, -38, 36, 5, 2); fillStroke(g, '#d3e6fa', blD, 1.1);
    rr(g, -20, -8, 40, 8, 2.5); fillStroke(g, w, wd, 1.3);
  } },
  stove: { box: [-18, -52, 36, 56], paint(g) {
    shadowBlob(g, 0, -1, 16, 4);
    const en = '#bfe3d0', enD = '#6f9e88';
    rr(g, -15, -32, 30, 32, 3); fillStroke(g, en, enD, 1.3);
    rr(g, -11, -22, 22, 15, 2); fillStroke(g, '#a5d3be', enD, 1.1);
    rr(g, -7.5, -19, 15, 7, 1.5); g.fillStyle = '#5b5468'; g.fill();
    rr(g, -7, -25, 14, 1.8, 0.9); g.fillStyle = '#efe9df'; g.fill();
    rr(g, -16, -35, 32, 4, 1.5); fillStroke(g, '#7d7690', '#54496a', 1.1);
    for (const x of [-9, -3, 3, 9]) { g.beginPath(); g.arc(x, -28.5, 1.3, 0, TAU); fillStroke(g, '#ffffff', enD, 0.8); }
    rr(g, -12, -41, 3, 2, 0.8); fillStroke(g, '#8e98b0', '#5e667e', 0.7); rr(g, 9, -41, 3, 2, 0.8); fillStroke(g, '#8e98b0', '#5e667e', 0.7);
    rr(g, -9, -44, 18, 9, 3); fillStroke(g, '#a9b3c9', '#6e7690', 1.1);
    g.beginPath(); g.ellipse(0, -44, 9, 2.2, 0, 0, TAU); fillStroke(g, '#c3cbdc', '#6e7690', 1);
    g.beginPath(); g.arc(0, -46.3, 1.3, 0, TAU); fillStroke(g, '#c3cbdc', '#6e7690', 0.8);
  } },
  // extras (not in the contract list, harmless to have)
  plant: { box: [-15, -40, 30, 44], paint(g) {
    shadowBlob(g, 0, -1, 9, 3);
    const lf = '#7fc98a', lfD = shade(lf, -0.45);
    for (const a of [-1.1, -0.55, 0, 0.55, 1.1, -0.25, 0.3]) { g.save(); g.translate(0, -12); g.rotate(a); leafShape(g, 18 - Math.abs(a) * 4, 5); fillStroke(g, a === 0 ? shade(lf, 0.12) : lf, lfD, 1.1); g.restore(); }
    const pot = '#e49a76', potD = shade(pot, -0.45);
    g.beginPath(); g.moveTo(-8, -13); g.lineTo(8, -13); g.lineTo(6, 0); g.lineTo(-6, 0); g.closePath(); fillStroke(g, pot, potD, 1.2);
    rr(g, -9, -15, 18, 4, 1.5); fillStroke(g, shade(pot, 0.1), potD, 1.1);
  } },
  sofa: { box: [-32, -36, 64, 40], paint(g) {
    shadowBlob(g, 0, -1, 30, 5);
    const c = '#f2b5a8', cd = shade(c, -0.45), cl = shade(c, 0.2);
    rr(g, -28, -32, 56, 17, 6); fillStroke(g, c, cd, 1.3);
    rr(g, -21, -18, 20.5, 10, 3); fillStroke(g, cl, cd, 1.1); rr(g, 0.5, -18, 20.5, 10, 3); fillStroke(g, cl, cd, 1.1);
    rr(g, -27, -9, 54, 7, 3); fillStroke(g, shade(c, -0.08), cd, 1.2);
    rr(g, -30, -23, 9, 21, 4); fillStroke(g, c, cd, 1.2); rr(g, 21, -23, 9, 21, 4); fillStroke(g, c, cd, 1.2);
    rr(g, -26, -2.5, 3, 3, 1); fillStroke(g, P.woodDark, null); rr(g, 23, -2.5, 3, 3, 1); fillStroke(g, P.woodDark, null);
  } },
  rug: { box: [-33, -18, 66, 36], paint(g) {
    g.beginPath(); g.ellipse(0, 0, 30, 15, 0, 0, TAU); fillStroke(g, P.carpet, P.carpetDark, 1.3);
    g.strokeStyle = P.carpetLight; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, 24, 11, 0, 0, TAU); g.stroke();
    g.strokeStyle = P.carpetDark; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, 15, 6.5, 0, 0, TAU); g.stroke();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; dot(g, Math.cos(a) * 19.5, Math.sin(a) * 8.8, 1.2, P.carpetDark); }
  } },
  wardrobe: { box: [-21, -69, 42, 73], paint(g) {
    shadowBlob(g, 0, -1, 20, 4.5);
    const [w, wd, wl] = woodCols('#d9a877');
    rr(g, -18, -62, 36, 60, 3); fillStroke(g, w, wd, 1.3);
    rr(g, -15.5, -58, 15, 50, 2); fillStroke(g, wl, wd, 1); rr(g, 0.5, -58, 15, 50, 2); fillStroke(g, wl, wd, 1);
    dot(g, -2.5, -34, 1.2, P.gold); dot(g, 2.5, -34, 1.2, P.gold);
    rr(g, -20, -66, 40, 5, 2); fillStroke(g, w, wd, 1.2);
    rr(g, -16, -3, 4, 3, 1); fillStroke(g, wd, null); rr(g, 12, -3, 4, 3, 1); fillStroke(g, wd, null);
  } },
  umbrella: { box: [-31, -70, 62, 74], paint(g) {
    shadowBlob(g, 0, -1, 26, 6);
    g.strokeStyle = '#a99bb4'; g.lineWidth = 2.4; line(g, 0, 0, 0, -50);
    g.strokeStyle = '#efe9f4'; g.lineWidth = 1.2; line(g, -0.3, -2, -0.3, -48);
    const a = '#ffd166', b = '#fff6e6', ad = shade(a, -0.45);
    const can = () => { g.beginPath(); g.moveTo(-28, -48); g.quadraticCurveTo(0, -78, 28, -48); for (let k = 0; k < 4; k++) g.quadraticCurveTo(21 - 14 * k, -43, 14 - 14 * k, -48); g.closePath(); };
    can(); g.fillStyle = b; g.fill();
    g.save(); g.clip(); g.fillStyle = a;
    for (let k = 0; k < 4; k += 2) { g.beginPath(); g.moveTo(0, -64); g.lineTo(-28 + 14 * k, -44); g.lineTo(-14 + 14 * k, -44); g.closePath(); g.fill(); }
    g.restore();
    can(); g.strokeStyle = ad; g.lineWidth = 1.3; g.stroke();
    g.beginPath(); g.arc(0, -64, 1.8, 0, TAU); fillStroke(g, a, ad, 1);
  } },
  arcade: { box: [-19, -64, 38, 68], paint(g) {
    shadowBlob(g, 0, -1, 17, 4);
    const c = '#a796dc', cd = shade(c, -0.45);
    rr(g, -15, -56, 30, 56, 3); fillStroke(g, c, cd, 1.3);
    rr(g, -11, -50, 22, 16, 2); fillStroke(g, '#2f2a44', cd, 1.1);
    g.beginPath(); g.moveTo(-15, -32); g.lineTo(15, -32); g.lineTo(17, -25); g.lineTo(-17, -25); g.closePath(); fillStroke(g, shade(c, 0.2), cd, 1.1);
    dot(g, 4, -28.5, 1.6, '#f6837a'); dot(g, 9, -28.5, 1.6, '#ffd166');
    g.strokeStyle = '#4b3a55'; g.lineWidth = 1.2; line(g, -7, -28.5, -7, -32); dot(g, -7, -32.5, 1.6, '#f6837a');
    rr(g, -15, -61, 30, 6, 2); fillStroke(g, '#ffd166', shade('#ffd166', -0.45), 1.1);
    rr(g, -6, -17, 12, 6, 1.5); fillStroke(g, cd, null);
  } },
  __unknown: { box: [-12, -21, 24, 25], paint(g) {
    shadowBlob(g, 0, -1, 10, 3);
    rr(g, -10, -18, 20, 18, 4); fillStroke(g, '#efe6f6', '#a99bb4', 1.2);
    g.fillStyle = '#a99bb4'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, -8.5);
  } },
};

// ------------------------------------------------------------------ chirp geometry (feet at 0,0; y up is negative)
// Builds: T head top, B body bottom, R half width at the widest line M, bw half width of the soft base,
// k whole-figure scale (small = a youngster), eye size factor, headR anchor for wearables.
const BUILDS = {
  round: { id: 'round', T: -34, B: -2.6, R: 14, M: -13, bw: 9, k: 1, eye: 1, sp: 1, headR: 11 },
  slim: { id: 'slim', T: -36.5, B: -2.6, R: 12, M: -12.5, bw: 7.2, k: 1, eye: 0.96, sp: 0.92, headR: 10.5 },
  chubby: { id: 'chubby', T: -32, B: -2.6, R: 16.5, M: -12, bw: 11.5, k: 1, eye: 1, sp: 1.08, headR: 11.5 },
  small: { id: 'small', T: -32.5, B: -2.6, R: 14.5, M: -12.6, bw: 9.4, k: 0.78, eye: 1.2, sp: 1.02, headR: 11 },
};
for (const k in BUILDS) { const G = BUILDS[k]; G.HY = G.T + (G.B - G.T) * 0.4; }
const HALF = Math.PI / 2;
const TUFT_KEYS = ['sprig', 'curl', 'spiky', 'plume', 'fan', 'twin', 'puff'];
const TAIL_KEYS = ['fan', 'long', 'short', 'fork', 'curl'];
const PATTERN_KEYS = ['none', 'spots', 'stripes', 'mask', 'cap', 'bib'];
const EYE_KEYS = ['round', 'bead', 'sparkle', 'sleepy', 'lash', 'wide'];
const EMOTION_KEYS = ['neutral', 'happy', 'surprised', 'sleepy', 'sad', 'angry', 'shy', 'love'];
const AUTO_BUILD = ['round', 'slim', 'chubby', 'round', 'slim', 'chubby', 'round'];
const AUTO_PAT = ['none', 'spots', 'stripes', 'mask', 'cap', 'bib', 'none', 'cap'];
const AUTO_EYE = ['round', 'bead', 'sparkle', 'lash', 'wide', 'sleepy', 'round', 'sparkle'];
const GLANCE = [[0, 0], [0.8, 0.1], [0, 0], [-0.7, 0.2], [0.3, -0.4], [-0.2, 0.5]];
const EYE_INK = '#33213b';
// body outline, shared by every view: wr/wl stretch the right/left halves, dx leans the head toward the face
function chirpBodyPath(g, G, wr, wl, dx) {
  const T = G.T, B = G.B, M = G.M, rR = G.R * wr, rL = G.R * wl, bR = G.bw * wr, bL = G.bw * wl;
  g.beginPath();
  g.moveTo(dx, T);
  g.bezierCurveTo(dx + rR * 0.64, T, rR * 0.99, T + (M - T) * 0.4, rR, M);
  g.bezierCurveTo(rR * 1.005, M + (B - M) * 0.58, bR + 2.2, B, 0, B);
  g.bezierCurveTo(-bL - 2.2, B, -rL * 1.005, M + (B - M) * 0.58, -rL, M);
  g.bezierCurveTo(-rL * 0.99, T + (M - T) * 0.4, dx - rL * 0.64, T, dx, T);
  g.closePath();
}
// feather: base centred at 0,0, tip at (curl, -len)
function featherPath(g, len, w, curl) {
  g.beginPath();
  g.moveTo(-w * 0.5, 0);
  g.bezierCurveTo(-w * 0.85, -len * 0.42, -w * 0.3 + curl * 0.4, -len * 0.92, curl, -len);
  g.bezierCurveTo(w * 0.42 + curl * 0.5, -len * 0.86, w * 0.88, -len * 0.4, w * 0.5, 0);
  g.closePath();
}
// wing hanging from the shoulder at 0,0, feather tips at y = len
function wingPath(g, len, wid) {
  g.beginPath();
  g.moveTo(-wid * 0.5, 0.4);
  g.bezierCurveTo(-wid * 0.86, len * 0.32, -wid * 0.74, len * 0.72, -wid * 0.44, len * 0.9);
  g.quadraticCurveTo(-wid * 0.34, len * 1.04, -wid * 0.14, len * 0.86);
  g.quadraticCurveTo(0.02 * wid, len * 1.1, wid * 0.18, len * 0.86);
  g.quadraticCurveTo(wid * 0.38, len * 1.0, wid * 0.47, len * 0.78);
  g.bezierCurveTo(wid * 0.7, len * 0.56, wid * 0.72, len * 0.22, wid * 0.5, 0.4);
  g.quadraticCurveTo(0, -wid * 0.42, -wid * 0.5, 0.4);
  g.closePath();
}
function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.95);
  g.bezierCurveTo(x - s * 1.25, y + s * 0.1, x - s * 1.05, y - s * 1.05, x, y - s * 0.38);
  g.bezierCurveTo(x + s * 1.05, y - s * 1.05, x + s * 1.25, y + s * 0.1, x, y + s * 0.95);
  g.closePath();
}
function star4(g, x, y, r, col) { sparkle(g, x, y, r, col); }
function easeOutBack(u) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); }
function lum(c) { const v = rgbOf(c); return v ? (0.299 * v[0] + 0.587 * v[1] + 0.114 * v[2]) / 255 : 1; }

// ==================================================================== install
export default function install(game) {
  const now = () => (typeof game.time === 'number' && isFinite(game.time) ? game.time : (typeof performance !== 'undefined' ? performance.now() / 1000 : 0));
  const warned = new Set();
  const warn = (what, e) => { if (warned.has(what)) return; warned.add(what); try { console.warn('[art] ' + what, e); } catch (_) { /* ignore */ } };

  // ---------------------------------------------------------------- cache scale + sprite caches
  let SC = 0;                                // cache px per world px (matches the core's device scale)
  let lastScaleCheck = -1;
  const sprites = new Map();                 // bounded keys (kinds x variants)
  const houses = new Map();                  // capped
  const emojis = new Map();                  // capped
  const tileCache = Object.create(null);
  let waterCache = null;
  function wantScale(ctx) {
    let s = 0;
    if (game.zoom > 0 && game.dpr > 0) s = game.zoom * game.dpr;
    else {
      try { const m = ctx && ctx.getTransform && ctx.getTransform(); if (m) s = Math.hypot(m.a, m.b); } catch (e) { /* ignore */ }
      const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
      s = Math.max(s, dpr * 2);
    }
    return clamp(Math.round((s || 2) * 2) / 2, 2, 4.5);
  }
  function checkScale(ctx) {
    const t = now();
    if (SC && t === lastScaleCheck) return;
    lastScaleCheck = t;
    const s = wantScale(ctx);
    if (s !== SC) {
      SC = s;
      sprites.clear(); houses.clear(); emojis.clear(); waterCache = null;
      for (const k in tileCache) delete tileCache[k];
    }
  }
  function sprite(ctx, map, key, box, fn) {
    let s = map.get(key);
    if (s !== undefined) return s;
    if (!SC) checkScale(ctx);
    let k = SC;
    const area = box[2] * box[3];
    if (area * k * k > 2.4e6) k = Math.max(1, Math.sqrt(2.4e6 / area));
    const c = makeCanvas(box[2] * k, box[3] * k);
    const g = c && c.getContext('2d');
    if (!g) { map.set(key, null); return null; }
    g.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k);
    g.lineJoin = 'round'; g.lineCap = 'round';
    try { fn(g); } catch (e) { warn('sprite ' + key, e); }
    s = { c, x0: box[0], y0: box[1], w: c.width / k, h: c.height / k };
    map.set(key, s);
    return s;
  }
  function paint(ctx, map, key, box, fn, x, y) {
    checkScale(ctx);
    const s = sprite(ctx, map, key, box, fn);
    if (s) { ctx.drawImage(s.c, x + s.x0, y + s.y0, s.w, s.h); return; }
    ctx.save();
    try { ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; fn(ctx); } finally { ctx.restore(); }
  }

  // ---------------------------------------------------------------- shadows, glow, emoji
  const SHADOW_BOX = [-32, -32, 64, 64];
  const shadowFn = (g) => shadowBlob(g, 0, 0, 32, 32);
  let lastShadow = { x: NaN, y: NaN, t: -1 };
  function drawShadow(ctx, x, y, r) {
    r = +r || 10;
    if (!(r > 0)) return;
    lastShadow.x = x; lastShadow.y = y; lastShadow.t = now();
    const s = sprite(ctx, sprites, '__shadow', SHADOW_BOX, shadowFn);
    if (s) ctx.drawImage(s.c, x - r, y - r * 0.42, r * 2, r * 0.84);
    else { ctx.save(); ctx.fillStyle = P.shadow; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  }
  const glowFn = (g) => {
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 32);
    gr.addColorStop(0, 'rgba(255,226,150,0.75)'); gr.addColorStop(0.4, 'rgba(255,210,130,0.32)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 32, 0, TAU); g.fill();
  };
  function drawGlow(ctx, x, y, r, alpha) {
    const s = sprite(ctx, sprites, '__glow', SHADOW_BOX, glowFn);
    if (!s || !(r > 0)) return;
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * clamp(alpha == null ? 1 : alpha, 0, 1);
    ctx.drawImage(s.c, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a;
  }
  function drawEmoji(ctx, emoji, x, y, size) {
    if (emoji == null || emoji === '') return;
    const e = String(emoji);
    size = +size > 0 ? +size : 16;
    const sz = Math.round(size * 2) / 2;
    const key = e + '|' + sz;
    if (emojis.size > 300) emojis.clear();
    const b = Math.ceil(sz * 1.5), bw = Math.ceil(Math.max(sz * 1.5, Array.from(e).length * sz * 1.1 + sz * 0.4));
    const box = [-bw / 2, -b / 2, bw, b];
    paint(ctx, emojis, key, box, (g) => {
      g.font = `${sz}px ${EMOJI_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = INK;
      g.fillText(e, 0, sz * 0.06);
    }, x, y);
  }

  // ---------------------------------------------------------------- tiles
  function tileVariant(h) { const r = h % 16; return r < 12 ? r % 6 : 6 + ((h >>> 5) & 1); }
  function getTileVariants(ctx, kind) {
    let vs = tileCache[kind];
    if (vs !== undefined) return vs;
    if (!SC) checkScale(ctx);
    const fn = TILES[kind];
    vs = [];
    for (let v = 0; v < 8; v++) {
      const c = makeCanvas(32 * SC, 32 * SC), g = c && c.getContext('2d');
      if (!g) { vs = null; break; }
      g.setTransform(SC, 0, 0, SC, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
      try { fn(g, mulberry32(hashStr(kind) + v * 7919), v); } catch (e) { warn('tile ' + kind, e); }
      vs.push(c);
    }
    tileCache[kind] = vs;
    return vs;
  }
  function getWater(ctx) {
    if (waterCache !== null) return waterCache;
    if (!SC) checkScale(ctx);
    const out = [];
    for (let v = 0; v < WV; v++) {
      const M = waterMarks(v), frames = [];
      for (let f = 0; f < WN; f++) {
        const c = makeCanvas(32 * SC, 32 * SC), g = c && c.getContext('2d');
        if (!g) { waterCache = false; return false; }
        g.setTransform(SC, 0, 0, SC, 0, 0);
        waterPaint(g, M, f);
        frames.push(c);
      }
      out.push(frames);
    }
    waterCache = out;
    return out;
  }
  function drawTile(ctx, kind, x, y) {
    checkScale(ctx);
    const k = (kind === 'water' || TILES[kind]) ? kind : '__unknown';
    const h = hash2(Math.floor(x / 32), Math.floor(y / 32));
    if (k === 'water') {
      const v = h % WV, f = (Math.floor(now() * 7) + (h >>> 7)) % WN;
      const W = getWater(ctx);
      if (W) { ctx.drawImage(W[v][f], x, y, 32, 32); return; }
      ctx.save(); try { ctx.translate(x, y); waterPaint(ctx, waterMarks(v), f); } finally { ctx.restore(); }
      return;
    }
    const v = tileVariant(h);
    const vs = getTileVariants(ctx, k);
    if (vs) { ctx.drawImage(vs[v], x, y, 32, 32); return; }
    ctx.save(); try { ctx.translate(x, y); TILES[k](ctx, mulberry32(hashStr(k) + v * 7919), v); } finally { ctx.restore(); }
  }

  // ---------------------------------------------------------------- nature
  function swayDraw(ctx, s, x, y, sway, sc) {
    ctx.save();
    try {
      ctx.translate(x, y);
      if (sway) ctx.transform(1, 0, sway, 1, 0, 0);
      if (sc !== 1) ctx.scale(sc, sc);
      ctx.drawImage(s.c, s.x0, s.y0, s.w, s.h);
    } finally { ctx.restore(); }
  }
  function variantOf(variant, x, y, n) {
    if (typeof variant === 'number' && isFinite(variant)) return ((Math.floor(variant) % n) + n) % n;
    if (typeof variant === 'string' && variant) return hashStr(variant) % n;
    return hash2(Math.floor(x), Math.floor(y) * 3 + 11) % n;
  }
  function drawTree(ctx, x, y, kind) {
    checkScale(ctx);
    const k = TREE_BOX[kind] ? kind : 'round';
    const h = hash2(Math.floor(x) + 17, Math.floor(y) * 5 + 3);
    const v = h % 3;
    const fn = k === 'pine' ? (g) => pinePaint(g, LEAF.pine[v]) : k === 'palm' ? (g) => palmPaint(g, LEAF.palm[v])
      : k === 'fruit' ? (g) => roundTreePaint(g, LEAF.fruit[v], FRUIT[v]) : (g) => roundTreePaint(g, LEAF.round[v], null);
    const s = sprite(ctx, sprites, 'tree|' + k + '|' + v, TREE_BOX[k], fn);
    const sc = 0.94 + ((h >>> 4) % 13) / 100;
    const sway = Math.sin(now() * 1.1 + (h % 628) / 100) * (k === 'palm' ? 0.02 : 0.012);
    if (s) swayDraw(ctx, s, x, y, sway, sc);
    else { ctx.save(); try { ctx.translate(x, y); fn(ctx); } finally { ctx.restore(); } }
  }
  function drawBush(ctx, x, y, variant) {
    const v = variantOf(variant, x, y, 4);
    paint(ctx, sprites, 'bush|' + v, [-20, -30, 40, 36], (g) => bushPaint(g, v), x, y);
  }
  function drawRock(ctx, x, y, variant) {
    const v = variantOf(variant, x, y, 3);
    paint(ctx, sprites, 'rock|' + v, [-18, -22, 36, 27], (g) => rockPaint(g, v), x, y);
  }
  function drawFlower(ctx, x, y, variant) {
    let v;
    if (typeof variant === 'string' && FLOWER_NAMES[variant] != null) v = FLOWER_NAMES[variant];
    else v = variantOf(variant, x, y, FLOWER_PAL.length);
    checkScale(ctx);
    const s = sprite(ctx, sprites, 'flower|' + v, [-11, -21, 22, 25], (g) => flowerPaint(g, v));
    const sway = Math.sin(now() * 2 + ((x * 0.37 + y * 0.11) % 6.28)) * 0.06;
    if (s) swayDraw(ctx, s, x, y, sway, 1);
    else { ctx.save(); try { ctx.translate(x, y); flowerPaint(ctx, v); } finally { ctx.restore(); } }
  }

  // ---------------------------------------------------------------- houses
  function drawHouse(ctx, x, y, w, h, o) {
    o = o || {};
    w = +w > 24 ? +w : 128; h = +h > 32 ? +h : 112;
    const roofC = color(o.roof, P.roof), wallC = color(o.wall, P.wall), doorC = color(o.door, P.door);
    const sign = o.sign == null || o.sign === '' ? '' : String(o.sign);
    const key = [w, h, roofC, wallC, doorC, sign].join('|');
    if (!houses.has(key) && houses.size > 40) houses.clear();
    paint(ctx, houses, key, [-12, -12, w + 24, h + 22], (g) => housePaint(g, w, h, roofC, wallC, doorC, sign), x, y);
  }

  // ---------------------------------------------------------------- props
  function isNight() {
    try { const p = game.clock?.phase?.(); return p === 'night' || p === 'evening'; } catch (e) { return false; }
  }
  const LIVE = {
    lamp(ctx, x, y, t) {
      if (!isNight()) return;
      const fl = 0.85 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 13.1) * 0.03;
      drawGlow(ctx, x, y - 45, 34, 0.75 * fl);
      ctx.save(); ctx.globalAlpha = 0.9; rr(ctx, x - 5, y - 49, 10, 9, 1.5); ctx.fillStyle = '#ffd36b'; ctx.fill(); ctx.restore();
    },
    fountain(ctx, x, y, t) {
      ctx.save();
      try {
        ctx.translate(x, y); ctx.lineCap = 'round';
        ctx.strokeStyle = P.waterLight; ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -35); ctx.quadraticCurveTo(Math.sin(t * 6) * 0.8, -41, 0, -44); ctx.stroke();
        ctx.fillStyle = P.waterLight;
        for (let i = 0; i < 8; i++) {
          const u = (t * 0.8 + i / 8) % 1, side = (i % 2 ? 1 : -1) * (5 + (i % 4) * 3.2);
          const px = side * u * 1.5, py = -44 - 14 * u + 46 * u * u;
          ctx.globalAlpha = 0.9 * (u < 0.88 ? 1 : (1 - u) / 0.12);
          ctx.beginPath(); ctx.arc(px, py, 1.3 * (1 - u * 0.3), 0, TAU); ctx.fill();
        }
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
        for (let k = 0; k < 2; k++) {
          const u = (t * 0.5 + k * 0.5) % 1, rx = 6 + u * 18;
          ctx.globalAlpha = 0.55 * (1 - u);
          ctx.beginPath(); ctx.ellipse(0, -12.5, rx, rx * 0.32, 0, 0, TAU); ctx.stroke();
        }
      } finally { ctx.restore(); }
    },
    stove(ctx, x, y, t) {
      ctx.save();
      try {
        ctx.translate(x, y);
        ctx.globalAlpha = 0.3 + Math.sin(t * 9) * 0.12 + Math.sin(t * 15.7) * 0.06;
        rr(ctx, -7.5, -19, 15, 7, 1.5); ctx.fillStyle = '#ffb35c'; ctx.fill();
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 3; i++) {
          const u = (t * 0.55 + i / 3) % 1;
          ctx.globalAlpha = 0.55 * (1 - u) * Math.min(1, u * 6);
          ctx.beginPath(); ctx.arc(Math.sin(u * 6 + i * 2) * 3, -48 - u * 16, 2 + u * 3, 0, TAU); ctx.fill();
        }
      } finally { ctx.restore(); }
    },
    arcade(ctx, x, y, t) {
      ctx.save();
      try {
        ctx.translate(x, y);
        const cols = ['#ffd166', '#8fd0ff', '#ff9fb8'];
        for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(-9 + ((t * 9 + i * 6) % 16), -46 + i * 4.5, 2.4, 2.4); }
        if (Math.sin(t * 4) > 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1.5, -38.5, 3, 1.2); }
      } finally { ctx.restore(); }
    },
  };
  function drawProp(ctx, kind, x, y) {
    const k = PROPS[kind] ? kind : '__unknown';
    const def = PROPS[k];
    paint(ctx, sprites, 'prop|' + k, def.box, def.paint, x, y);
    const live = LIVE[k];
    if (live) live(ctx, x, y, now());
  }

  // ---------------------------------------------------------------- chirps (residents)
  // One pseudo-3D model drawn from any yaw: 0 = facing the camera, PI/2 = facing right, PI = back.
  // Features sit on the body at an angle phi and are placed at x = r*sin(yaw+phi), seen when cos(yaw+phi) > 0,
  // so turning between directions sweeps through real 3/4 views.
  const gradCache = new WeakMap();
  function grad(ctx, key, make) {
    let m = gradCache.get(ctx);
    if (!m) { m = new Map(); gradCache.set(ctx, m); }
    let gr = m.get(key);
    if (gr === undefined) { if (m.size > 400) m.clear(); gr = make(ctx); m.set(key, gr); }
    return gr;
  }
  // soft-edged ellipse (cached unit radial gradient per colour)
  function softDot(ctx, x, y, rx, ry, col, alpha) {
    if (!(rx > 0) || !(ry > 0) || !(alpha > 0)) return;
    const gr = grad(ctx, 'sd|' + col, (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, rgba(col, 1)); g.addColorStop(0.5, rgba(col, 0.72)); g.addColorStop(1, rgba(col, 0));
      return g;
    });
    const a0 = ctx.globalAlpha;
    ctx.save();
    ctx.translate(x, y); ctx.scale(rx, ry);
    ctx.globalAlpha = a0 * alpha; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function bodyShade(ctx, G, LX) {
    return grad(ctx, 'bs|' + G.id + '|' + LX, (c) => {
      const H = G.B - G.T;
      const gr = c.createRadialGradient(LX * G.R * 0.4, G.T + H * 0.24, 0.5, LX * G.R * 0.12, G.T + H * 0.42, G.R * 1.62);
      gr.addColorStop(0, 'rgba(255,252,240,0.5)');
      gr.addColorStop(0.26, 'rgba(255,252,240,0.1)');
      gr.addColorStop(0.46, 'rgba(255,252,240,0)');
      gr.addColorStop(0.58, 'rgba(72,40,98,0)');
      gr.addColorStop(0.84, 'rgba(72,40,98,0.17)');
      gr.addColorStop(1, 'rgba(72,40,98,0.36)');
      return gr;
    });
  }
  function bodyAO(ctx, G) {
    return grad(ctx, 'ao|' + G.id, (c) => {
      const gr = c.createLinearGradient(0, G.B - 8, 0, G.B);
      gr.addColorStop(0, 'rgba(72,40,98,0)'); gr.addColorStop(1, 'rgba(72,40,98,0.2)');
      return gr;
    });
  }

  const lookMemo = new Map();
  function lookColors(look) {
    const b = look.body || DEF_LOOK.body, be = look.belly || DEF_LOOK.belly, tu = look.tuft || DEF_LOOK.tuft, ch = look.cheek || DEF_LOOK.cheek;
    const bk = look.beak || '', pc = look.patternColor || '', wc = look.wing || '';
    const key = b + '|' + be + '|' + tu + '|' + ch + '|' + bk + '|' + pc + '|' + wc;
    let L = lookMemo.get(key);
    if (L) return L;
    const body = color(b, DEF_LOOK.body), belly = color(be, DEF_LOOK.belly), tuft = color(tu, DEF_LOOK.tuft), cheek = color(ch, DEF_LOOK.cheek);
    const beak = color(bk, '#f6a24e');
    const wingBase = color(wc, mix(body, tuft, 0.12));
    const tail = mix(body, tuft, 0.5);
    const dark = lum(body) < 0.36;
    L = {
      key, body, belly, tuft, cheek, beak, tail, dark,
      bodyOL: shade(body, dark ? -0.35 : -0.52), bodyD: shade(body, -0.24), bodyL: shade(body, 0.4),
      bellyD: shade(belly, -0.16),
      wing: shade(wingBase, -0.08), wingOL: shade(wingBase, dark ? -0.35 : -0.5), wingTip: mix(shade(wingBase, -0.12), tuft, 0.55), wingL: shade(wingBase, 0.3),
      tuftOL: shade(tuft, -0.46), tuftL: shade(tuft, 0.34), tuftD: shade(tuft, -0.2),
      tailOL: shade(tail, -0.48), tailTip: shade(tuft, -0.08),
      beakOL: shade(beak, -0.44), beakL: shade(beak, 0.42), beakD: shade(beak, -0.16),
      eye: EYE_INK, eyeGlow: mix(EYE_INK, mix(tuft, '#8fb8ff', 0.25), 0.5),
      brow: dark ? shade(body, 0.55) : mix(EYE_INK, shade(body, -0.5), 0.35),
      mantle: mix(shade(wingBase, -0.1), tuft, 0.08), mantleD: shade(mix(wingBase, tuft, 0.12), -0.3),
      foot: '#f3a75f', footOL: shade('#f3a75f', -0.46),
      pcol: color(pc, null),
      seed: hashStr(key),
    };
    if (lookMemo.size > 240) lookMemo.clear();
    lookMemo.set(key, L);
    return L;
  }
  function patternColor(L, p) {
    if (L.pcol) return L.pcol;
    if (p === 'cap') return mix(L.tuft, L.body, 0.2);
    if (p === 'mask') return L.dark ? shade(L.body, 0.5) : shade(mix(L.body, L.tuft, 0.35), -0.5);
    if (p === 'stripes') return mix(shade(L.body, -0.3), L.tuft, 0.35);
    if (p === 'spots') return mix(shade(L.body, -0.15), L.tuft, 0.4);
    if (p === 'bib') return shade(L.tuft, 0.1);
    return L.bodyD;
  }
  function isPlayerLook(look) {
    const pl = game.state?.player?.look;
    if (!pl || typeof pl !== 'object') return false;
    if (pl === look) return true;
    return (pl.body || '') === (look.body || '') && (pl.belly || '') === (look.belly || '') && (pl.tuft || '') === (look.tuft || '') && (pl.cheek || '') === (look.cheek || '');
  }
  // look.build / tuftStyle / tail / pattern / eye: explicit values win; residents without them get a stable
  // variety from their colours (the player keeps the defaults unless they choose); look.auto=false turns that off.
  const traitMemo = new Map();
  function chirpTraits(look, L) {
    const auto = look.auto !== false && !isPlayerLook(look);
    const key = L.key + '|' + look.build + '|' + look.tuftStyle + '|' + look.tail + '|' + look.pattern + '|' + look.eye + '|' + auto;
    let T = traitMemo.get(key);
    if (T) return T;
    const h = L.seed;
    T = {
      build: BUILDS[look.build] ? look.build : auto ? AUTO_BUILD[h % AUTO_BUILD.length] : 'round',
      tuft: TUFT_KEYS.includes(look.tuftStyle) ? look.tuftStyle : auto ? TUFT_KEYS[(h >>> 5) % TUFT_KEYS.length] : 'sprig',
      tail: TAIL_KEYS.includes(look.tail) ? look.tail : auto ? TAIL_KEYS[(h >>> 9) % TAIL_KEYS.length] : 'fan',
      pattern: PATTERN_KEYS.includes(look.pattern) ? look.pattern : auto ? AUTO_PAT[(h >>> 13) % AUTO_PAT.length] : 'none',
      eye: EYE_KEYS.includes(look.eye) ? look.eye : auto ? AUTO_EYE[(h >>> 17) % AUTO_EYE.length] : 'round',
    };
    if (traitMemo.size > 400) traitMemo.clear();
    traitMemo.set(key, T);
    return T;
  }

  // ---- turning: per-figure yaw eased toward the requested direction
  const turnState = new WeakMap();
  function dirYaw(dir) { return dir === 'right' ? HALF : dir === 'left' ? -HALF : dir === 'up' ? Math.PI : 0; }
  function viewYaw(key, dir, t) {
    const target = dirYaw(dir);
    if (!key || typeof key !== 'object') return target;
    let st = turnState.get(key);
    if (!st) { turnState.set(key, { yaw: target, target, t }); return target; }
    if (st.t === t) return st.target === target ? st.yaw : target; // same look drawn twice this frame
    const dt = t - st.t;
    st.t = t; st.target = target;
    if (!(dt > 0) || dt > 0.4) { st.yaw = target; return target; }
    let d = target - st.yaw;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    const step = 12 * dt;
    st.yaw += Math.abs(d) <= step ? d : Math.sign(d) * step;
    if (st.yaw > Math.PI) st.yaw -= TAU;
    if (st.yaw <= -Math.PI - 1e-6) st.yaw += TAU;
    return st.yaw;
  }

  // ---- shared per-draw view (no per-frame allocation)
  const V = {
    G: null, L: null, TR: null, a: 0, sA: 0, cA: 1, LX: -1, t: 0, sd: 0,
    flap: 0, tuftRot: 0, tuftK: 1, tailWag: 0, lift0: 0, lift1: 0, swing0: 0, swing1: 0,
    eyeMode: 'normal', open: 1, gx: 0, gy: 0, mouth: 0, emo: 'neutral', eyeScale: 1, tear: false, blushK: 1,
    res: 0, wLen: 10, wWid: 5,
  };

  // ---- resting views (exact front/side/back) rasterise their static layers once per look, build and view;
  // turning, preening and close-ups above ~2.5x draw live vectors
  const chirpSprites = new Map();
  let chirpPx = 0;                                  // pixel budget of the cache (~64 MB)
  function chirpCacheRes(ctx, K) {
    if (!SC) checkScale(ctx);
    const d = SC * K;                               // supersampled so downscaled blits stay as crisp as live vectors
    const r = Math.ceil(d * (d < 3 ? 2 : 1.5) * 2) / 2;
    return r <= 10 ? r : 0;
  }
  function chirpBlit(ctx, key, bx, by, bw, bh, fn) {
    let s = chirpSprites.get(key);
    if (s === undefined) {
      if (chirpSprites.size > 800 || chirpPx > 16e6) { chirpSprites.clear(); chirpPx = 0; }
      const r = V.res;
      const c = makeCanvas(Math.ceil(bw * r), Math.ceil(bh * r));
      chirpPx += Math.ceil(bw * r) * Math.ceil(bh * r);
      const g = c && c.getContext('2d');
      s = null;
      if (g) {
        g.setTransform(r, 0, 0, r, -bx * r, -by * r);
        g.lineJoin = 'round'; g.lineCap = 'round';
        try { fn(g); s = { c, x: bx, y: by, w: c.width / r, h: c.height / r }; } catch (e) { warn('chirp sprite', e); }
      }
      chirpSprites.set(key, s);
    }
    if (s) ctx.drawImage(s.c, s.x, s.y, s.w, s.h);
    else fn(ctx);
  }

  function chirpFeet(ctx) {
    const G = V.G, k = G.R / 14;
    const d0 = Math.cos(V.a - HALF), d1 = Math.cos(V.a + HALF);
    // farther foot first
    if (d0 <= d1) { footOne2(ctx, 0); footOne2(ctx, 1); } else { footOne2(ctx, 1); footOne2(ctx, 0); }
    function footOne2(c, i) {
      const ang = V.a + (i === 0 ? -HALF : HALF);
      const fx = 4.7 * k * Math.sin(ang) + (i === 0 ? V.swing0 : V.swing1) * V.sA;
      const lift = i === 0 ? V.lift0 : V.lift1;
      const ay = -1.5 - lift;
      const L = V.L;
      // toes point along the facing direction, foreshortened toward the camera
      let ux = V.sA, uy = Math.max(0.14, V.cA * 0.6);
      const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
      const len = 2.3 + V.sA * 1.1, spread = 0.66 - V.sA * 0.36;
      for (let pass = 0; pass < 2; pass++) {
        c.strokeStyle = pass ? L.foot : L.footOL;
        c.lineWidth = pass ? 1.25 : 2.45;
        c.beginPath();
        c.moveTo(fx, -5.2); c.lineTo(fx, ay);
        for (let kk = -1; kk <= 1; kk++) {
          const cs = Math.cos(kk * spread), sn = Math.sin(kk * spread);
          const tx = ux * cs - uy * sn, ty = ux * sn + uy * cs;
          const ln = kk === 0 ? len : len * 0.8;
          c.moveTo(fx, ay); c.lineTo(fx + tx * ln, ay + ty * ln * 0.75);
        }
        c.stroke();
      }
    }
  }

  function chirpTail(ctx, front) {
    const G = V.G, L = V.L, d = -V.cA;
    if (front !== (d >= 0.25)) return;
    const back = clamp(-V.cA, 0, 1);
    const bx = -(G.R - 3.2) * V.sA, by = G.M + 2.2 + (G.B - 4.6 - G.M - 2.2) * back;
    const ang = (V.a <= HALF ? -V.a * (1.15 / HALF) : -1.15 - (V.a - HALF) / HALF * (Math.PI - 1.15)) + V.tailWag;
    ctx.save();
    ctx.translate(bx, by); ctx.rotate(ang);
    const k = (G.R / 14) * (1 - back * 0.14);
    ctx.scale(k, k);
    const style = V.TR.tail;
    const feather = (rot, len, w, curl) => {
      ctx.save(); ctx.rotate(rot);
      featherPath(ctx, len, w, curl);
      ctx.fillStyle = L.tail; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = L.tailTip; ctx.beginPath(); ctx.ellipse(curl, -len, w * 1.2, len * 0.34, 0, 0, TAU); ctx.fill();
      ctx.restore();
      featherPath(ctx, len, w, curl);
      ctx.strokeStyle = L.tailOL; ctx.lineWidth = 1.05; ctx.stroke();
      ctx.strokeStyle = rgba(L.tailOL, 0.45); ctx.lineWidth = 0.6; line(ctx, 0, -0.5, curl * 0.7, -len * 0.72);
      ctx.restore();
    };
    if (style === 'long') { feather(-0.16, 12.5, 2.7, -1.2); feather(0.1, 13.5, 2.7, 1.4); }
    else if (style === 'short') { feather(-0.55, 4.6, 3, -0.4); feather(0.55, 4.6, 3, 0.4); feather(0, 5.6, 3.2, 0); }
    else if (style === 'fork') { feather(-0.4, 10.5, 2.4, -1.6); feather(0.4, 10.5, 2.4, 1.6); }
    else if (style === 'curl') {
      const pth = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(0.5, -5, -1, -10, 2.6, -11.2); ctx.bezierCurveTo(5.6, -12, 6.4, -7.8, 3.8, -7.2); ctx.bezierCurveTo(2.4, -6.9, 2, -8.8, 3.2, -9.2); };
      feather(-0.5, 5.5, 2.8, -0.6);
      pth(); ctx.strokeStyle = L.tailOL; ctx.lineWidth = 4.2; ctx.stroke();
      pth(); ctx.strokeStyle = L.tail; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = L.tailTip; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(4.4, -11.4); ctx.bezierCurveTo(6.2, -10.6, 6, -7.8, 3.8, -7.2); ctx.stroke();
    } else { feather(-0.46, 7.4, 3.3, -0.8); feather(0.46, 7.4, 3.3, 0.8); feather(0, 9, 3.5, 0); }
    ctx.restore();
  }

  function chirpWing(ctx, i, front) {
    const G = V.G, L = V.L;
    const ang = V.a + (i === 0 ? -1 : 1) * (HALF + 0.15);
    const e = Math.sin(ang), d = Math.cos(ang);
    if (front !== (d >= -0.45)) return;
    const k = G.R / 14;
    const flat = Math.max(0, d) * (1 - Math.abs(e));
    const px = (G.R - 1.6) * e + flat * 0.6, py = G.M - 6.4 + flat * 1.6;
    let rot = -0.3 * e + 1.05 * flat;
    rot += -e * V.flap + 0.7 * V.flap * flat;
    const len = (10 + 0.6 * flat) * Math.min(1.12, 0.7 + 0.3 * k), wid = (4.9 + 1.5 * flat) * k;
    ctx.save();
    ctx.translate(px, py); ctx.rotate(rot);
    V.wLen = len; V.wWid = wid;
    if (V.res) chirpBlit(ctx, 'w|' + L.key + '|' + len.toFixed(2) + '|' + wid.toFixed(2) + '|' + V.LX + '|' + V.res, -wid - 1.2, -wid * 0.3 - 1.2, wid * 2 + 2.4, len * 1.12 + wid * 0.3 + 2.4, wingShape);
    else wingShape(ctx);
    ctx.restore();
  }
  function wingShape(ctx) {
    const L = V.L, len = V.wLen, wid = V.wWid;
    wingPath(ctx, len, wid);
    ctx.fillStyle = L.wing; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = L.wingTip; ctx.fillRect(-wid, len * 0.66, wid * 2, len);
    ctx.globalAlpha = 0.55; ell(ctx, V.LX * wid * 0.22, len * 0.25, wid * 0.28, len * 0.28, L.wingL);
    ctx.globalAlpha = 0.25; ell(ctx, -V.LX * wid * 0.5, len * 0.5, wid * 0.35, len * 0.6, '#3b2350');
    ctx.restore();
    wingPath(ctx, len, wid);
    ctx.strokeStyle = L.wingOL; ctx.lineWidth = 1.15; ctx.stroke();
    ctx.strokeStyle = rgba(L.wingOL, 0.55); ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-wid * 0.14, len * 0.86); ctx.quadraticCurveTo(-wid * 0.18, len * 0.66, -wid * 0.1, len * 0.52);
    ctx.moveTo(wid * 0.18, len * 0.86); ctx.quadraticCurveTo(wid * 0.16, len * 0.66, wid * 0.1, len * 0.5);
    ctx.stroke();
  }

  function chirpFluff(ctx) {
    const G = V.G, L = V.L;
    for (let i = 0; i < 3; i++) {
      const phi = i === 0 ? -1.38 : i === 1 ? 1.38 : Math.PI;
      const ang = V.a + phi, e = Math.sin(ang);
      if (Math.abs(e) < 0.62) continue;
      const px = G.R * 0.94 * e, py = i === 2 ? G.HY - 2.6 : G.HY + 2.8;
      ctx.save();
      ctx.translate(px, py); ctx.scale(e < 0 ? -1 : 1, 1);
      if (i === 2) ctx.scale(0.62, 0.62);
      ctx.beginPath();
      ctx.moveTo(-2.2, -3.4);
      ctx.quadraticCurveTo(1.6, -3, 3.5, -0.9);
      ctx.quadraticCurveTo(1.5, -0.5, 2.6, 1.5);
      ctx.quadraticCurveTo(0.6, 1.5, -1.8, 2.8);
      ctx.closePath();
      ctx.fillStyle = L.body; ctx.fill();
      ctx.strokeStyle = L.bodyOL; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
    }
  }

  // ---- plumage marks and patterns (inside the body clip)
  const MARKS = [[-0.5, 6.2, 1], [0.42, 5.6, 1], [-1.15, 21, 1.1], [1.2, 22, 1.1], [Math.PI - 0.55, 13, 1.2], [Math.PI + 0.5, 12.5, 1.2],
    [Math.PI, 17.5, 1.25], [Math.PI - 0.95, 22, 1.1], [Math.PI + 0.95, 22.5, 1.1], [Math.PI, 9.5, 1]];
  function featherMarks(ctx) {
    const G = V.G, L = V.L;
    ctx.strokeStyle = L.bodyD; ctx.lineWidth = 0.75;
    for (let i = 0; i < MARKS.length; i++) {
      const m = MARKS[i], ang = V.a + m[0], dd = Math.cos(ang);
      if (dd < 0.2) continue;
      const x = G.R * 0.8 * Math.sin(ang), y = G.T + m[1] * (G.B - G.T) / 31.4, w = 1.3 * m[2];
      ctx.globalAlpha = 0.42 * Math.min(1, (dd - 0.2) * 2.5);
      ctx.beginPath(); ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + w * 1.1, x + w, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function bellyInfo() {
    const G = V.G, k = G.R / 14;
    const top = G.HY + 5.4, bot = G.B + 2.4;
    return { al: clamp((V.cA + 0.42) / 0.5, 0, 1), x: 6.6 * k * V.sA, y: (top + bot) / 2, rx: (9.6 - 2.8 * V.sA) * k, ry: (bot - top) / 2 };
  }
  function chirpPlumage(ctx) {
    const G = V.G, L = V.L, p = V.TR.pattern, k = G.R / 14;
    const pc = p === 'none' ? null : patternColor(L, p);
    const fA = clamp(V.cA * 1.6 + 0.65, 0, 1), bA = clamp(-V.cA * 1.6 + 0.65, 0, 1);
    const faceX = G.R * 0.93 * Math.sin(V.a);
    if (p === 'cap') {
      ell(ctx, -1.4 * V.sA, G.T - 1.2, G.R * 1.18, (G.HY - 4.3) - (G.T - 1.2), pc);
    } else if (p === 'mask' && fA > 0) {
      ctx.globalAlpha = fA;
      ell(ctx, faceX * 0.52, G.HY + 0.4, (G.R * 1.04 - G.R * 0.34 * V.sA), 4.5 * G.eye, pc);
      ctx.globalAlpha = 1;
    } else if (p === 'stripes') {
      ctx.strokeStyle = pc; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      if (fA > 0) {
        ctx.globalAlpha = fA;
        const fx = faceX * 0.78;
        ctx.beginPath();
        ctx.moveTo(fx - 3.2, G.T + 2.4); ctx.quadraticCurveTo(fx - 2.4, G.T + 5.4, fx - 1.2, G.T + 7);
        ctx.moveTo(fx + 3.2, G.T + 2.4); ctx.quadraticCurveTo(fx + 2.4, G.T + 5.4, fx + 1.2, G.T + 7);
        for (const ph of [-1.28, 1.28]) {
          const ang = V.a + ph, dd = Math.cos(ang);
          if (dd < 0.15) continue;
          const x = G.R * 0.84 * Math.sin(ang), sg = Math.sin(ang) < 0 ? -1 : 1;
          ctx.moveTo(x - sg * 1.2, G.M - 4.5); ctx.lineTo(x + sg * 1.4, G.M - 2.6);
          ctx.moveTo(x - sg * 1.2, G.M - 0.6); ctx.lineTo(x + sg * 1.4, G.M + 1.3);
        }
        ctx.stroke();
      }
      if (bA > 0) {
        ctx.globalAlpha = bA; ctx.lineWidth = 2.2;
        const x = -G.R * 0.55 * V.sA;
        ctx.beginPath();
        for (let r = 0; r < 3; r++) { const y = G.T + 6 + r * 6.5 * k; ctx.moveTo(x - 4.5 * k, y); ctx.quadraticCurveTo(x, y + 3.4, x + 4.5 * k, y); }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // back mantle: folded wing coverts with scalloped feather rows, seen as the bird turns away
    const mA = clamp(-V.cA * 1.7 + 0.15, 0, 1);
    if (mA > 0.02) {
      const mx = -G.R * 0.55 * V.sA, mw = G.R * (0.5 + 0.38 * Math.abs(V.cA)), top = G.HY - 1.5, bot = G.M + 7.5;
      ctx.globalAlpha = mA;
      ctx.fillStyle = L.mantle;
      ctx.beginPath();
      ctx.moveTo(mx - mw, top + 2);
      ctx.quadraticCurveTo(mx, top - 3, mx + mw, top + 2);
      ctx.lineTo(mx + mw * 0.92, bot - 3);
      for (let i = 0; i < 4; i++) { const x1 = mx + mw * 0.92 - (i + 1) * (mw * 1.84 / 4), xm = (x1 + mx + mw * 0.92 - i * (mw * 1.84 / 4)) / 2; ctx.quadraticCurveTo(xm, bot + 2.2 - Math.abs(i - 1.5) * 1.2, x1, bot - 3 + (i === 3 ? 0 : 0.4)); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = L.mantleD; ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let r = 0; r < 2; r++) {
        const y = top + 5 + r * 5.5 * k, n = 3 + r;
        for (let i = 0; i < n; i++) { const x0 = mx - mw * 0.8 + (i + 0.5) * (mw * 1.6 / n), w2 = mw * 0.8 / n; ctx.moveTo(x0 - w2, y); ctx.quadraticCurveTo(x0, y + w2 * 1.2, x0 + w2, y); }
      }
      ctx.stroke();
      ctx.globalAlpha = mA * 0.5; ell(ctx, mx + V.LX * mw * 0.35, top + 3, mw * 0.4, 2.2, L.bodyL);
      ctx.globalAlpha = 1;
    }
    const B = bellyInfo();
    if (B.al > 0) {
      ctx.globalAlpha = B.al;
      ell(ctx, B.x, B.y, B.rx, B.ry, L.belly);
      for (let i = 0; i < 6; i++) {
        const an = Math.PI + 0.42 + i * (Math.PI - 0.84) / 5;
        dot(ctx, B.x + Math.cos(an) * B.rx * 0.95, B.y + Math.sin(an) * B.ry * 0.95, 1.75 * k, L.belly);
      }
      // little belly feathers
      ctx.strokeStyle = L.bellyD; ctx.lineWidth = 0.7;
      ctx.globalAlpha = B.al * 0.55;
      ctx.beginPath();
      for (const q of [[-0.34, 0.12], [0.32, 0.02], [-0.02, 0.48]]) {
        const x = B.x + q[0] * B.rx, y = B.y + q[1] * B.ry, w = 1.2;
        ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x, y + 1.3, x + w, y);
      }
      ctx.stroke();
      ctx.globalAlpha = B.al;
      if (p === 'spots') {
        for (const q of [[-0.42, -0.2, 1.25], [0.3, -0.38, 1.05], [0.02, 0.18, 1.3], [0.5, 0.22, 0.95], [-0.3, 0.55, 0.9]]) dot(ctx, B.x + q[0] * B.rx, B.y + q[1] * B.ry, q[2] * k, pc);
      } else if (p === 'bib') {
        const bx = G.R * 0.62 * Math.sin(V.a), by = G.HY + 8.6, rx = (6.6 - 1.8 * V.sA) * k;
        ell(ctx, bx, by, rx, 4.2, pc);
        for (let i = 0; i < 4; i++) { const an = 0.4 + i * (Math.PI - 0.8) / 3; dot(ctx, bx + Math.cos(an) * rx * 0.86, by + Math.sin(an) * 3.9, 1.35, pc); }
      }
      ctx.globalAlpha = 1;
    }
    if (p === 'spots' && bA > 0) {
      ctx.globalAlpha = bA;
      const x = -G.R * 0.5 * V.sA;
      for (const q of [[-4, 11, 1.2], [3.5, 13, 1.1], [-1, 18, 1.3], [4.5, 20, 0.9]]) dot(ctx, x + q[0] * k, G.T + q[1], q[2], pc);
      ctx.globalAlpha = 1;
    }
  }
  function chirpBody(ctx) {
    if (!V.res) { chirpBodyLive(ctx); return; }
    const G = V.G, L = V.L;
    chirpBlit(ctx, 'b|' + L.key + '|' + V.TR.build + '|' + V.TR.pattern + '|' + V.a.toFixed(3) + '|' + V.LX + '|' + V.res,
      -G.R - 5, G.T - 4, G.R * 2 + 10, G.B - G.T + 7, chirpBodyFluff);
  }
  function chirpBodyFluff(ctx) { chirpFluff(ctx); chirpBodyLive(ctx); }
  function chirpBodyLive(ctx) {
    const G = V.G, L = V.L, sA = V.sA;
    const wr = 1 + 0.05 * sA, wl = 1 - 0.07 * sA, dx = 1.3 * sA;
    chirpBodyPath(ctx, G, wr, wl, dx);
    ctx.fillStyle = L.body; ctx.fill();
    ctx.save(); ctx.clip();
    chirpPlumage(ctx);
    featherMarks(ctx);
    ctx.fillStyle = bodyShade(ctx, G, V.LX); ctx.fillRect(-G.R - 5, G.T - 5, G.R * 2 + 10, G.B - G.T + 10);
    ctx.fillStyle = bodyAO(ctx, G); ctx.fillRect(-G.R - 5, G.B - 8, G.R * 2 + 10, 9);
    softDot(ctx, V.LX * G.R * 0.42, G.T + 6.2, 4.2, 2.6, '#ffffff', 0.5);
    // bounce light on the shaded lower edge, rim light along the lit top edge
    ctx.strokeStyle = 'rgba(255,246,226,0.22)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, G.M + 1, G.R * 0.92, (G.B - G.M) * 0.92, 0, 0.35 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (V.LX < 0) ctx.ellipse(dx * 0.5, G.M + 0.5, G.R * 0.9, (G.M - G.T) * 0.92, 0, Math.PI * 1.08, Math.PI * 1.42);
    else ctx.ellipse(dx * 0.5, G.M + 0.5, G.R * 0.9, (G.M - G.T) * 0.92, 0, Math.PI * 1.58, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
    chirpBodyPath(ctx, G, wr, wl, dx);
    ctx.strokeStyle = L.bodyOL; ctx.lineWidth = 1.35; ctx.stroke();
  }

  // ---- face
  function chirpEye(ctx, ex, ey, fx, inner, first) {
    const L = V.L, LX = V.LX, es = V.G.eye * V.eyeScale;
    let mode = V.eyeMode;
    const style = V.TR.eye;
    ctx.lineCap = 'round';
    if (mode === 'happy') {
      const w = 2.7 * es * fx, h = 2.7 * es;
      ctx.strokeStyle = L.eye; ctx.lineWidth = 1.45;
      ctx.beginPath(); ctx.moveTo(ex - w, ey + 1.1); ctx.quadraticCurveTo(ex, ey - h * 1.1, ex + w, ey + 1.1); ctx.stroke();
      return;
    }
    if (mode === 'heart') {
      const s = 2.8 * es;
      heartPath(ctx, ex, ey, s);
      ctx.fillStyle = '#ff5f8a'; ctx.fill(); ctx.strokeStyle = '#a8264f'; ctx.lineWidth = 0.9; ctx.stroke();
      dot(ctx, ex + LX * s * 0.45, ey - s * 0.25, s * 0.26, '#ffffff');
      return;
    }
    let open = V.open;
    if (mode === 'closed' || open < 0.2) {
      const w = 2.5 * es * fx;
      ctx.strokeStyle = L.eye; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(ex - w, ey + 0.2); ctx.quadraticCurveTo(ex, ey + 2.2, ex + w, ey + 0.2); ctx.stroke();
      if (style === 'lash') { ctx.lineWidth = 0.9; line(ctx, ex - inner * w, ey + 0.2, ex - inner * (w + 1.3), ey - 0.6); }
      return;
    }
    const gx = V.gx, gy = V.gy;
    let w, h;
    if (mode === 'wide' || style === 'wide') {
      const big = mode === 'wide' ? 1.14 : 1;
      w = 2.85 * es * fx * big; h = 3.3 * es * big;
      const hh = h * open, cy = ey + (h - hh) * 0.5;
      ell(ctx, ex, cy, w + 0.7, hh + 0.7, L.eye);
      ell(ctx, ex, cy, w, hh, '#fffdf7');
      const pr = (mode === 'wide' ? 1.25 : 1.6) * es;
      const px = ex + gx * (w - pr) * 0.7, py = cy + gy * (hh - pr) * 0.6;
      ell(ctx, px, py, pr * fx, Math.min(pr * 1.15, hh), L.eye);
      dot(ctx, px + LX * pr * 0.4, py - pr * 0.45, pr * 0.42, '#ffffff');
    } else if (style === 'bead') {
      w = 1.85 * es * fx; h = 1.95 * es;
      const hh = h * open, px = ex + gx * 0.5, py = ey + (h - hh) * 0.5 + gy * 0.4;
      ell(ctx, px, py, w, hh, L.eye);
      dot(ctx, px + LX * w * 0.38, py - hh * 0.4, 0.62 * es, '#ffffff');
    } else {
      const sp = style === 'sparkle';
      w = (sp ? 2.85 : 2.55) * es * fx; h = (sp ? 3.5 : 3.25) * es;
      const hh = h * open, px = ex + gx * 0.55 * fx, py = ey + (h - hh) * 0.55 + gy * 0.4;
      ell(ctx, px, py, w, hh, L.eye);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(px, py, w, Math.max(0.01, hh), 0, 0, TAU); ctx.clip();
      ell(ctx, px + gx * 0.4, py + hh * (sp ? 0.5 : 0.62), w * 0.96, hh * (sp ? 0.7 : 0.58), L.eyeGlow);
      if (sp) { ctx.globalAlpha = 0.5; ell(ctx, px + gx * 0.4, py + hh * 0.75, w * 0.6, hh * 0.32, shade(L.eyeGlow, 0.4)); ctx.globalAlpha = 1; }
      ctx.restore();
      const hr = (sp ? 1.2 : 1.08) * es * Math.min(1, open * 1.5);
      ell(ctx, px + LX * w * 0.34 + gx * 0.3, py - hh * 0.36, hr * 1.05, hr, '#ffffff');
      if (sp) star4(ctx, px - LX * w * 0.36, py + hh * 0.36, 1.05 * es, '#ffffff');
      else dot(ctx, px - LX * w * 0.38, py + hh * 0.42, 0.5 * es, 'rgba(255,255,255,0.85)');
      if (style === 'lash') {
        ctx.strokeStyle = L.eye; ctx.lineWidth = 0.95;
        const ox = px - inner * w * 0.72, oy = py - hh * 0.62;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox - inner * 1.5, oy - 1.1); ctx.moveTo(ox - inner * 0.3 * w, oy + hh * 0.45); ctx.lineTo(ox - inner * 1.9 - inner * 0.3 * w, oy + hh * 0.3); ctx.stroke();
      }
    }
    // eyelids for moods (and the drowsy eye style)
    let lidIn = null, lidOut = null;
    if (mode === 'half') { lidIn = -0.05; lidOut = 0.12; }
    else if (mode === 'normal' && style === 'sleepy') { lidIn = -0.42; lidOut = -0.3; }
    else if (mode === 'sad') { lidIn = -0.95; lidOut = -0.25; }
    else if (mode === 'angry') { lidIn = -0.1; lidOut = -0.92; }
    if (lidIn != null) {
      const hh = h * open, cy = ey + (h - hh) * 0.5;
      const yIn = cy + hh * lidIn, yOut = cy + hh * lidOut;
      const xi = ex + inner * (w + 1), xo = ex - inner * (w + 1);
      ctx.save();
      ctx.beginPath(); ctx.ellipse(ex, cy, w + 0.9, Math.max(0.01, hh + 0.9), 0, 0, TAU); ctx.clip();
      ctx.fillStyle = V.TR.pattern === 'mask' ? patternColor(L, 'mask') : L.body;
      ctx.beginPath(); ctx.moveTo(xi, yIn); ctx.lineTo(xo, yOut); ctx.lineTo(xo, cy - hh - 3); ctx.lineTo(xi, cy - hh - 3); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = L.eye; ctx.lineWidth = 1.05;
      line(ctx, ex + inner * w * 0.95, yIn + (yOut - yIn) * 0.03, ex - inner * w * 0.95, yOut - (yOut - yIn) * 0.03);
    }
    if (V.tear && first) {
      const u = (V.t * 0.7) % 1;
      const tx = ex - inner * w * 0.3, ty = ey + h + 0.8 + u * 3.2;
      ctx.globalAlpha = u < 0.75 ? 1 : (1 - u) / 0.25;
      ctx.beginPath(); ctx.moveTo(tx, ty - 1.8); ctx.quadraticCurveTo(tx + 1.3, ty, tx, ty + 0.9); ctx.quadraticCurveTo(tx - 1.3, ty, tx, ty - 1.8); ctx.closePath();
      fillStroke(ctx, '#9fdcff', '#4f9ccc', 0.6);
      ctx.globalAlpha = 1;
    }
  }
  function chirpBrows(ctx, ex, ey, fx, inner) {
    const emo = V.emo, es = V.G.eye * V.eyeScale;
    if (emo !== 'sad' && emo !== 'angry' && emo !== 'surprised' && emo !== 'shy') return;
    const base = ey - 3.25 * es - (emo === 'surprised' ? 2.9 : 1.9);
    const xi = ex + inner * 1.7 * fx, xo = ex - inner * 2.3 * fx;
    let yi = base, yo = base;
    if (emo === 'angry') { yi += 1.3; yo -= 0.5; }
    else if (emo === 'sad' || emo === 'shy') { yi -= 1; yo += 0.6; }
    ctx.strokeStyle = V.L.brow; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(xi, yi);
    if (emo === 'surprised') ctx.quadraticCurveTo((xi + xo) / 2, base - 1.1, xo, yo + 0.4);
    else ctx.lineTo(xo, yo);
    ctx.stroke();
  }
  function chirpBeak(ctx, bx, by) {
    const L = V.L, op = V.mouth, LX = V.LX;
    const k = V.G.R / 14 > 1.05 ? 1.05 : 1;
    if (V.sA < 0.56) {
      const w = 2.95 * k * (1 - V.sA * 0.35), h = 3.25 * k;
      const lo = op * 3;
      if (op > 0.04) {
        // open mouth: dark crescent between the lifted upper beak and the dropped lower jaw
        ctx.beginPath();
        ctx.moveTo(bx - w * 0.8, by + 0.2);
        ctx.quadraticCurveTo(bx, by + 0.6 + lo * 1.25, bx + w * 0.8, by + 0.2);
        ctx.quadraticCurveTo(bx, by + 0.9, bx - w * 0.8, by + 0.2);
        ctx.closePath(); ctx.fillStyle = '#6e2c3c'; ctx.fill();
        ell(ctx, bx, by + 0.8 + lo * 0.72, w * 0.4, 0.3 + lo * 0.2, '#ff8f9c');
        ctx.beginPath();
        ctx.moveTo(bx - w * 0.7, by + 0.6 + lo * 0.62);
        ctx.quadraticCurveTo(bx, by + 2.6 + lo * 1.02, bx + w * 0.7, by + 0.6 + lo * 0.62);
        ctx.quadraticCurveTo(bx, by + 1.5 + lo * 0.9, bx - w * 0.7, by + 0.6 + lo * 0.62);
        ctx.closePath(); fillStroke(ctx, shade(L.beak, -0.06), L.beakOL, 0.8);
      }
      const tipY = by + h * (1 - 0.42 * op);
      ctx.beginPath();
      ctx.moveTo(bx - w, by - 0.5);
      ctx.quadraticCurveTo(bx, by - 1.9, bx + w, by - 0.5);
      ctx.quadraticCurveTo(bx + w * 0.62, by + h * 0.5 * (1 - 0.3 * op), bx, tipY);
      ctx.quadraticCurveTo(bx - w * 0.62, by + h * 0.5 * (1 - 0.3 * op), bx - w, by - 0.5);
      ctx.closePath(); fillStroke(ctx, L.beak, L.beakOL, 0.85);
      ell(ctx, bx + LX * w * 0.36, by + 0.15, w * 0.3, 0.62, L.beakL);
    } else {
      const x0 = bx - 2.6, len = 5 * k, hb = 2.2 * k;
      if (op > 0.04) {
        const ang = op * 0.55;
        ctx.save(); ctx.translate(x0, by + 0.6); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(0, -0.6); ctx.lineTo(len * 0.62, 0.2); ctx.lineTo(0, 1.6); ctx.closePath(); ctx.fillStyle = '#7a3443'; ctx.fill();
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, 0.4, len * 0.74, 0.5); ctx.quadraticCurveTo(len * 0.4, 1.9, 0, 1.9); ctx.closePath();
        fillStroke(ctx, L.beakD, L.beakOL, 0.8);
        ctx.restore();
      }
      const lift = op * 0.9;
      ctx.beginPath();
      ctx.moveTo(x0, by - hb);
      ctx.quadraticCurveTo(x0 + len * 0.62, by - hb * 0.95 - lift * 0.3, x0 + len, by + 0.35 - lift);
      ctx.quadraticCurveTo(x0 + len * 0.5, by + 0.75 - lift * 0.5, x0, by + 0.9);
      ctx.closePath(); fillStroke(ctx, L.beak, L.beakOL, 0.85);
      ell(ctx, x0 + len * 0.36, by - hb * 0.42, len * 0.22, 0.5, L.beakL);
    }
  }
  function chirpFace(ctx) {
    const G = V.G, L = V.L, a = V.a;
    if (V.cA < -0.6) return;
    const Rh = G.R * 0.93;
    const b0 = Math.asin(clamp(5.15 * G.sp / Rh, 0, 0.95)), b1 = 1.02;
    const beta = b0 + (b1 - b0) * V.sA;
    const beakX = Rh * Math.sin(a);
    // blush
    for (let i = 0; i < 2; i++) {
      const ang = a + (i ? 1 : -1) * (beta + 0.5), dd = Math.cos(ang);
      if (dd < 0.05) continue;
      const bx = Rh * 0.97 * Math.sin(ang), by = G.HY + 4.7;
      const f = 0.5 + 0.5 * dd;
      softDot(ctx, bx, by, 3.4 * f * V.blushK, 2.2 * V.blushK, L.cheek, 0.9 * Math.min(1, dd * 3));
      if (V.emo === 'shy' || V.emo === 'love' || V.emo === 'angry') {
        ctx.strokeStyle = V.emo === 'angry' ? 'rgba(200,40,60,0.55)' : 'rgba(255,255,255,0.8)'; ctx.lineWidth = 0.6;
        ctx.beginPath();
        for (let q = -1; q <= 1; q++) { ctx.moveTo(bx + q * 1.3 * f - 0.5, by + 0.9); ctx.lineTo(bx + q * 1.3 * f + 0.5, by - 0.9); }
        ctx.stroke();
      }
    }
    let first = true;
    for (let i = 0; i < 2; i++) {
      const ang = a + (i ? 1 : -1) * beta, dd = Math.cos(ang);
      if (dd < 0.1) continue;
      const ex = Rh * Math.sin(ang), fx = 0.45 + 0.55 * dd;
      const inner = beakX >= ex ? 1 : -1;
      if (V.TR.pattern === 'mask' && V.eyeMode !== 'happy') ell(ctx, ex, G.HY + 0.2, (3.3 * fx + 0.6) * G.eye, 3.9 * G.eye, mix(L.belly, '#ffffff', 0.3));
      chirpEye(ctx, ex, G.HY, fx, inner, first);
      chirpBrows(ctx, ex, G.HY, fx, inner);
      first = false;
    }
    if (a < HALF + 0.42) chirpBeak(ctx, beakX, G.HY + 3.8);
  }

  // ---- head crests
  function tuftFeather(ctx, rot, len, w, curl) {
    const L = V.L;
    ctx.save(); ctx.rotate(rot);
    featherPath(ctx, len, w, curl);
    ctx.fillStyle = L.tuft; ctx.fill();
    ctx.strokeStyle = L.tuftOL; ctx.lineWidth = 1.05; ctx.stroke();
    ctx.strokeStyle = L.tuftL; ctx.lineWidth = 0.75; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(V.LX * w * 0.12, -1.2); ctx.quadraticCurveTo(V.LX * w * 0.2 + curl * 0.3, -len * 0.5, curl * 0.6 + V.LX * 0.3, -len * 0.78); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  function strokeTwice(ctx, path, w, col, ol) {
    path(); ctx.strokeStyle = ol; ctx.lineWidth = w + 1.8; ctx.stroke();
    path(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  function chirpTuft(ctx, front) {
    const G = V.G, L = V.L, st = V.TR.tuft;
    if ((st === 'puff') !== front) return;
    ctx.save();
    const lean = -0.34 * V.sA * (st === 'fan' ? 1.5 : 1) + V.tuftRot;
    ctx.translate(1.3 * V.sA, G.T + (st === 'puff' ? 1.2 : 2.6));
    ctx.rotate(lean);
    const kk = V.tuftK * (G.k < 1 ? 1.08 : 1);
    ctx.scale(kk, kk);
    if (V.res && st !== 'plume') chirpBlit(ctx, 'u|' + L.key + '|' + st + '|' + V.LX + '|' + V.res, -12, -15, 24, 18, tuftShape);
    else tuftShape(ctx);
    ctx.restore();
  }
  function tuftShape(ctx) {
    const L = V.L, st = V.TR.tuft;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const sA = V.sA;
    if (st === 'curl') {
      tuftFeather(ctx, -0.62, 5.5, 2.4, -0.6);
      const pth = () => { ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.bezierCurveTo(-0.6, -5, 1.4, -10.6, 4.6, -10.4); ctx.bezierCurveTo(7.7, -10.1, 7.6, -5.8, 5.1, -5.5); ctx.bezierCurveTo(3.5, -5.3, 3.2, -7.3, 4.4, -7.7); };
      strokeTwice(ctx, pth, 2.8, L.tuft, L.tuftOL);
      ctx.strokeStyle = L.tuftL; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-0.2, -1.5); ctx.bezierCurveTo(-0.4, -5, 1.2, -9.2, 3.6, -9.6); ctx.stroke();
    } else if (st === 'spiky') {
      const S = [[-1.0, 5.4], [1.0, 5.4], [-0.5, 7.6], [0.5, 7.6], [0, 9.4]];
      for (const q of S) {
        ctx.save(); ctx.rotate(q[0]);
        ctx.beginPath(); ctx.moveTo(-1.5, 0.4); ctx.quadraticCurveTo(-0.5, -q[1] * 0.5, 0, -q[1]); ctx.quadraticCurveTo(0.5, -q[1] * 0.5, 1.5, 0.4); ctx.closePath();
        fillStroke(ctx, L.tuft, L.tuftOL, 1.05);
        ctx.strokeStyle = L.tuftL; ctx.lineWidth = 0.6; line(ctx, V.LX * 0.3, -0.8, 0, -q[1] * 0.7);
        ctx.restore();
      }
    } else if (st === 'plume') {
      tuftFeather(ctx, -0.5, 4.4, 2.2, -0.4); tuftFeather(ctx, 0.45, 4, 2.1, 0.4);
      const tx = 3.6 + 2.4 * sA, ty = -11.6;
      const pth = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-1.4, -6, -0.6, -11.6, tx - 1.4, ty + 0.4); };
      strokeTwice(ctx, pth, 1.35, L.tuft, L.tuftOL);
      ctx.save(); ctx.translate(tx, ty + 2.2); ctx.rotate(-0.55 + V.tuftRot * 1.5);
      ctx.beginPath(); ctx.moveTo(0, -3.4); ctx.bezierCurveTo(2.8, -2.6, 2.6, 2.4, 0, 3.2); ctx.bezierCurveTo(-2.6, 2.4, -2.8, -2.6, 0, -3.4); ctx.closePath();
      fillStroke(ctx, L.tuft, L.tuftOL, 1.05);
      ell(ctx, V.LX * 0.8, -1, 0.8, 1.4, L.tuftL);
      ctx.restore();
    } else if (st === 'fan') {
      const F = [[-0.66, 8.6], [0.66, 8.6], [-0.33, 10.8], [0.33, 10.8], [0, 12.2]];
      for (const q of F) {
        ctx.save(); ctx.rotate(q[0]);
        featherPath(ctx, q[1], 3.1, 0);
        ctx.fillStyle = L.tuft; ctx.fill();
        ctx.save(); ctx.clip(); ctx.fillStyle = L.tuftD; ctx.fillRect(-3, -q[1] - 1, 6, q[1] * 0.3); ctx.restore();
        featherPath(ctx, q[1], 3.1, 0);
        ctx.strokeStyle = L.tuftOL; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = rgba(L.tuftOL, 0.5); ctx.lineWidth = 0.55; line(ctx, 0, -0.8, 0, -q[1] * 0.75);
        ctx.restore();
      }
    } else if (st === 'twin') {
      for (const s of [-1, 1]) {
        const pth = () => { ctx.beginPath(); ctx.moveTo(s * 0.8, 0); ctx.quadraticCurveTo(s * 1.4, -5.5, s * 4.2, -8.8); };
        strokeTwice(ctx, pth, 1.4, L.tuft, L.tuftOL);
        ctx.beginPath(); ctx.arc(s * 4.4, -9.4, 2.2, 0, TAU); fillStroke(ctx, L.tuft, L.tuftOL, 1.05);
        dot(ctx, s * 4.4 + V.LX * 0.75, -10.1, 0.75, L.tuftL);
      }
    } else if (st === 'puff') {
      const C = [[0, -3.4, 3.5], [-3.1, -1.6, 2.6], [3.1, -1.6, 2.6], [-1.7, -5.6, 2.4], [1.9, -5.8, 2.3]];
      cluster(ctx, C, L.tuft, L.tuftOL, 1.05);
      ctx.globalAlpha = 0.9; dot(ctx, V.LX * 1.6, -5.8, 1.1, L.tuftL); dot(ctx, V.LX * 3.4, -2.6, 0.7, L.tuftL); ctx.globalAlpha = 1;
      ctx.globalAlpha = 0.35; ell(ctx, -V.LX * 1.5, -1, 3, 1.4, L.tuftD); ctx.globalAlpha = 1;
    } else {
      tuftFeather(ctx, -0.64, 7.2, 2.6, -1);
      tuftFeather(ctx, 0.6, 6.8, 2.5, 1);
      tuftFeather(ctx, 0.04, 10.6, 3.1, 1.6);
    }
  }

  function drawChirp(ctx, x, y, look, o) {
    look = look && typeof look === 'object' ? look : {};
    o = o || {};
    const L = lookColors(look), TR = chirpTraits(look, L), G = BUILDS[TR.build];
    const s = +o.scale > 0 ? +o.scale : 1, K = s * G.k;
    const real = now();
    const fixedT = typeof o.t === 'number' && isFinite(o.t);
    const t = fixedT ? o.t : real;
    const dir = o.dir === 'up' || o.dir === 'left' || o.dir === 'right' ? o.dir : 'down';
    const moving = !!o.moving, talking = !!o.talking;
    const emo = EMOTION_KEYS.includes(o.emotion) ? o.emotion : 'neutral';
    const sd = ((L.seed + (+o.seed | 0) * 7919) % 997) / 997;
    let yaw = typeof o.yaw === 'number' && isFinite(o.yaw) ? Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw))
      : fixedT || o.portrait ? dirYaw(dir) : viewYaw(o.key && typeof o.key === 'object' ? o.key : look, dir, real);

    // ---- idle life: head tilt, glances, an occasional preen
    let tilt = 0, preen = 0, gx = 0, gy = 0;
    const idle = !moving && !talking;
    if (idle) {
      const P1 = 6.2 + sd * 3, q1 = t + sd * 17, l1 = q1 % P1;
      if (l1 < 1.8) tilt = Math.pow(Math.sin(Math.PI * l1 / 1.8), 2) * 0.16 * ((Math.floor(q1 / P1) & 1) ? 1 : -1);
      if (emo === 'neutral') {
        const P2 = 13 + sd * 7, l2 = (t + sd * 41) % P2;
        if (l2 < 1.6) preen = Math.sin(Math.PI * l2 / 1.6);
      }
      const gi = Math.floor((t + sd * 5) / (2.1 + sd)) % GLANCE.length;
      gx = GLANCE[gi][0]; gy = GLANCE[gi][1];
    } else if (moving) { gx = 0.15; gy = 0.15; }
    if (preen > 0) { yaw += (yaw >= 0 ? 1 : -1) * preen * 0.62; tilt += preen * 0.14; }
    if (yaw > Math.PI) yaw -= TAU;
    if (yaw < -Math.PI) yaw += TAU;
    if (emo === 'shy') { gx = 0.7; gy = 0.85; }
    else if (emo === 'sad') { gy = 0.6; gx *= 0.3; }
    else if (emo === 'sleepy') { gy = 0.4; gx = 0; }
    if (o.gaze && typeof o.gaze === 'object') { gx = clamp(+o.gaze.x || 0, -1, 1); gy = clamp(+o.gaze.y || 0, -1, 1); }
    // ---- blinking
    let open = 1;
    {
      const Pb = 2.9 + sd * 1.9, qb = t + sd * 9, lb = qb % Pb;
      if (lb < 0.17) open = Math.abs(lb - 0.085) / 0.085;
      else if (Math.floor(qb / Pb) % 3 === 1 && lb > 0.28 && lb < 0.45) open = Math.abs(lb - 0.365) / 0.085;
      if (emo === 'sleepy') { const ls = (t + sd * 3) % 4.2; open = ls < 1.1 ? Math.max(0, Math.abs(ls - 0.55) / 0.55) : 1; }
      open = clamp(open, 0, 1);
    }

    // ---- body animation: walk hop with squash & stretch, idle breathing, emotion body language
    let bob = 0, sx = 1, sy = 1, rot = 0, flap = 0, tuftRot = 0, tuftK = 1, tailWag = 0, shake = 0;
    let lift0 = 0, lift1 = 0, swing0 = 0, swing1 = 0;
    const sideness = Math.abs(Math.sin(yaw));
    if (moving) {
      const ph = typeof o.phase === 'number' && isFinite(o.phase) ? o.phase : t * 2.5 + sd;
      const u = ph * TAU, su = Math.sin(u), au = Math.abs(su);
      bob = -au * 2.7;
      sy = 0.93 + au * 0.12; sx = 1 + (1 - sy) * 0.75;
      rot = su * 0.075 * (1 - sideness) + 0.06 * sideness;
      flap = 0.1 + au * 0.36;
      tuftRot = -Math.cos(u * 2) * 0.09;
      tailWag = su * 0.2;
      lift0 = Math.max(0, su) * 2.8; lift1 = Math.max(0, -su) * 2.8;
      swing0 = Math.cos(u) * 3; swing1 = -swing0;
    } else {
      const br = Math.sin(t * 2.3 + sd * 6.28);
      sy = 1 + br * 0.017; sx = 1 - br * 0.012;
      flap = Math.sin(t * 1.4 + sd * 4) * 0.03 + preen * 0.6;
      tuftRot = Math.sin(t * 1.7 + sd * 3) * 0.05;
      tailWag = Math.sin(t * 1.9 + sd * 2) * 0.07 + (preen > 0 ? Math.sin(t * 18) * 0.15 * preen : 0);
    }
    let mouth = 0, eyeMode = 'normal', eyeScale = 1, blushK = 1, tear = false;
    switch (emo) {
      case 'happy': {
        eyeMode = 'happy'; mouth = 0.5; blushK = 1.15;
        if (!moving) { const hb = Math.max(0, Math.sin(t * 6.2)); bob -= hb * hb * 2.4; sy *= 1 + hb * 0.035; flap += 0.15 + hb * 0.4; tuftRot += Math.sin(t * 6.2) * 0.09; }
        break;
      }
      case 'surprised': eyeMode = 'wide'; mouth = 0.8; sy *= 1.06; sx *= 0.97; flap += 0.6 + Math.sin(t * 30) * 0.04; tuftK = 1.2; bob -= 1; break;
      case 'sleepy': eyeMode = 'half'; rot += Math.sin(t * 1.1) * 0.05; sy *= 0.97; sx *= 1.02; tuftRot += 0.18 + Math.sin(t * 1.1) * 0.06; tuftK = 0.92; flap -= 0.1; break;
      case 'sad': eyeMode = 'sad'; mouth = 0.12; sy *= 0.95; sx *= 1.03; tuftK = 0.82; tuftRot += 0.32; flap -= 0.2; tear = true; break;
      case 'angry': eyeMode = 'angry'; mouth = 0.18; sx *= 1.05; sy *= 0.985; shake = Math.sin(t * 38) * 0.45; tuftK = 1.12; flap += 0.28 + Math.abs(Math.sin(t * 9)) * 0.2; blushK = 1.2; break;
      case 'shy': eyeMode = 'normal'; open = Math.min(open, 0.72); rot += Math.sin(t * 1.6) * 0.04; flap -= 0.32; tilt += 0.12; blushK = 1.45; break;
      case 'love': { eyeMode = 'heart'; mouth = 0.3; blushK = 1.3; const hb = Math.max(0, Math.sin(t * 4)); bob -= hb * 1.6; rot += Math.sin(t * 2) * 0.045; flap += 0.2 * hb; break; }
      default: break;
    }
    if (preen > 0.3) { eyeMode = 'closed'; mouth = 0; }
    if (talking) {
      mouth = 0.18 + 0.82 * Math.pow(Math.max(0, Math.sin(t * 12.5 + Math.sin(t * 3.1) * 1.4)), 0.7);
      bob -= Math.abs(Math.sin(t * 6.25)) * 0.6; tuftRot += Math.sin(t * 6.25) * 0.05;
    }

    // ---- own soft shadow, unless the caller just drew one at the same spot
    if (o.shadow !== false && !(lastShadow.t === real && Math.abs(lastShadow.x - x) < 2 && Math.abs(lastShadow.y - y) < 4)) {
      drawShadow(ctx, x, y, G.R * 0.9 * K * (1 + bob * 0.025));
    }
    const mirrored = yaw < 0;
    let a = Math.abs(yaw), card = false;
    if (a < 1e-3) { a = 0; card = true; } else if (Math.abs(a - HALF) < 1e-3) { a = HALF; card = true; } else if (a > Math.PI - 1e-3) { a = Math.PI; card = true; }
    V.res = card && !o.portrait && !o.live ? chirpCacheRes(ctx, K) : 0;
    V.G = G; V.L = L; V.TR = TR; V.a = a; V.sA = Math.sin(a); V.cA = Math.cos(a); V.LX = mirrored ? 1 : -1; V.t = t; V.sd = sd;
    V.flap = flap; V.tuftRot = tuftRot; V.tuftK = tuftK; V.tailWag = tailWag;
    V.lift0 = lift0; V.lift1 = lift1; V.swing0 = swing0; V.swing1 = swing1;
    V.eyeMode = eyeMode; V.open = open; V.gx = gx; V.gy = gy; V.mouth = mouth; V.emo = emo; V.eyeScale = eyeScale; V.tear = tear; V.blushK = blushK;
    ctx.save();
    try {
      ctx.translate(x + shake * K, y);
      ctx.scale(mirrored ? -K : K, K);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      chirpFeet(ctx);
      ctx.translate(0, bob);
      if (rot) { ctx.translate(0, G.B); ctx.rotate(rot); ctx.translate(0, -G.B); }
      ctx.scale(sx, sy);
      chirpTail(ctx, false);
      chirpWing(ctx, 0, false); chirpWing(ctx, 1, false);
      if (!V.res) chirpFluff(ctx);
      const hx = 0, hy = G.HY;
      ctx.save();
      if (tilt) { ctx.translate(hx, hy); ctx.rotate(tilt * 0.35); ctx.translate(-hx, -hy); }
      chirpTuft(ctx, false);
      ctx.restore();
      chirpBody(ctx);
      chirpTail(ctx, true);
      ctx.save();
      if (tilt) { ctx.translate(hx, hy); ctx.rotate(tilt); ctx.translate(-hx, -hy); }
      chirpFace(ctx);
      ctx.restore();
      chirpWing(ctx, 0, true); chirpWing(ctx, 1, true);
      ctx.save();
      if (tilt) { ctx.translate(hx, hy); ctx.rotate(tilt * 0.35); ctx.translate(-hx, -hy); }
      chirpTuft(ctx, true);
      ctx.restore();
    } finally { ctx.restore(); }
    if (look.outfit || look.accessory || look.hat) {
      // wearables are drawn at unit scale inside the figure's transform, so every wearable convention
      // (constants * a.scale, headR-relative, headR/14) fits at any scale and build
      const vdir = a < Math.PI / 4 ? 'down' : a > Math.PI * 0.75 ? 'up' : mirrored ? 'left' : 'right';
      const Y = (ly) => bob + ly * sy;
      const wa = {
        x: 0, y: Y(G.T), headR: G.headR, dir: vdir, scale: 1, frame: typeof o.frame === 'number' ? o.frame : t * 8, moving, t,
        cx: 0, cy: Y(G.M - 3), bodyR: G.R, eyeY: Y(G.HY), neckY: Y(G.HY + 8), bottom: Y(G.B), feetY: 0,
        build: TR.build, emotion: emo, yaw, worldX: x, worldY: y, worldScale: K,
      };
      ctx.save();
      try {
        ctx.translate(x + shake * K, y);
        if (K !== 1) ctx.scale(K, K);
        wear(ctx, look.outfit, 'outfit', wa);
        wear(ctx, look.accessory, 'accessory', wa);
        wear(ctx, look.hat, 'hat', wa);
      } finally { ctx.restore(); }
    }
  }

  // bust for dialog boxes: (x,y) top-left of a size x size square
  function drawPortrait(ctx, x, y, size, look, o) {
    look = look && typeof look === 'object' ? look : {};
    o = o || {};
    size = +size > 0 ? +size : 64;
    const L = lookColors(look), TR = chirpTraits(look, L), G = BUILDS[TR.build];
    ctx.save();
    try {
      const r = size * 0.22;
      rr(ctx, x, y, size, size, r); ctx.clip();
      if (o.bg !== false) {
        const bg = grad(ctx, 'pbg|' + L.body + '|' + size, (c) => {
          const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
          g.addColorStop(0, mix(L.belly, '#ffffff', 0.5)); g.addColorStop(0.7, mix(L.body, '#fff8ec', 0.72)); g.addColorStop(1, mix(L.body, '#f3e3c8', 0.55));
          return g;
        });
        ctx.save(); ctx.translate(x + size * 0.45, y + size * 0.4); ctx.scale(size * 0.75, size * 0.75); ctx.fillStyle = bg; ctx.fillRect(-2, -2, 4, 4); ctx.restore();
      }
      if (o.bg !== false) {
        ctx.globalAlpha = 0.35;
        for (let i = 0; i < 5; i++) { const px = x + size * (0.12 + ((i * 37) % 80) / 100), py = y + size * (0.12 + ((i * 53) % 70) / 100); sparkle(ctx, px, py, size * 0.03, '#ffffff'); }
        ctx.globalAlpha = 1;
      }
      const top = (G.T - (look.hat ? 13 : 11.5)) * G.k, bot = (G.M + 3) * G.k;
      const k = (size * 1.0) / (bot - top);
      const feetY = y + size * 1.04 - bot * k;
      ctx.translate(x + size / 2, feetY);
      ctx.scale(k, k);
      drawChirp(ctx, 0, 0, look, { dir: 'down', emotion: o.emotion, talking: o.talking, shadow: false, portrait: true, t: o.t, scale: 1 });
    } finally { ctx.restore(); }
    if (o.bg !== false) {
      ctx.save();
      rr(ctx, x + 0.5, y + 0.5, size - 1, size - 1, size * 0.22);
      ctx.strokeStyle = shade(mix(L.body, '#c9a77a', 0.5), -0.25); ctx.lineWidth = Math.max(1, size * 0.03); ctx.stroke();
      ctx.restore();
    }
  }

  // floating mood symbols (vector stickers). kind: heart note sweat zzz exclaim question sparkle anger sun (+ dots gloom idea)
  const EMOTE_ALIAS = { '❤️': 'heart', '❤': 'heart', '💕': 'heart', love: 'heart', '🎵': 'note', '🎶': 'note', music: 'note', '💦': 'sweat', '💧': 'sweat', '💤': 'zzz', sleep: 'zzz',
    '❗': 'exclaim', '!': 'exclaim', '❓': 'question', '?': 'question', '✨': 'sparkle', '⭐': 'sparkle', '💢': 'anger', 'anger-puff': 'anger', angry: 'anger', '☀️': 'sun', sunny: 'sun',
    '…': 'dots', '...': 'dots', '💬': 'dots', '🌧️': 'gloom', sad: 'gloom', '💡': 'idea' };
  function stick(ctx, fill, ol, w) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (w || 1) + 2.6; ctx.stroke();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = ol; ctx.lineWidth = w || 1; ctx.stroke();
  }
  const EMOTES = {
    heart(g, t) {
      const b = 1 + Math.max(0, Math.sin(t * 7)) * 0.12;
      g.scale(b, b);
      heartPath(g, 0, 0.4, 5.4); stick(g, '#ff6b8e', '#b8335a', 1.1);
      ell(g, -2.3, -1.6, 1.4, 1, 'rgba(255,255,255,0.85)', -0.6);
    },
    note(g, t) {
      g.rotate(Math.sin(t * 3) * 0.15);
      const p = () => {
        g.beginPath();
        g.ellipse(-3.2, 4, 2.4, 1.8, -0.4, 0, TAU); g.moveTo(5.4, 2.6); g.ellipse(3.4, 2.6, 2.4, 1.8, -0.4, 0, TAU);
        g.moveTo(-1.1, 3.6); g.lineTo(-1.1, -5.2); g.lineTo(5.4, -6.8); g.lineTo(5.4, 2.2); g.lineTo(4.3, 2.2); g.lineTo(4.3, -3.6); g.lineTo(-0.1, -2.6); g.lineTo(-0.1, 3.6); g.closePath();
      };
      p(); stick(g, '#8b72ee', '#4f3aa8', 1);
    },
    sweat(g, t) {
      const u = (t * 0.8) % 1;
      g.translate(0, u * 2); g.globalAlpha *= u < 0.75 ? 1 : 0.4 + 0.6 * (1 - u) / 0.25;
      g.beginPath(); g.moveTo(0, -6); g.bezierCurveTo(1.5, -3, 4.2, -0.6, 4.2, 2); g.bezierCurveTo(4.2, 4.8, 2.2, 6.2, 0, 6.2); g.bezierCurveTo(-2.2, 6.2, -4.2, 4.8, -4.2, 2); g.bezierCurveTo(-4.2, -0.6, -1.5, -3, 0, -6); g.closePath();
      stick(g, '#8fd6ff', '#3d8fc6', 1);
      ell(g, -1.6, 2, 0.9, 1.7, 'rgba(255,255,255,0.9)', 0.3);
    },
    zzz(g, t) {
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.45 + i / 3) % 1, s = 1.6 + u * 2.4;
        const x = -3 + u * 7, y = 4 - u * 11;
        g.globalAlpha = Math.min(1, u * 4) * (u > 0.8 ? (1 - u) / 0.2 : 1);
        g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y - s); g.lineTo(x - s, y + s); g.lineTo(x + s, y + s);
        g.strokeStyle = '#ffffff'; g.lineWidth = 3.4; g.stroke();
        g.strokeStyle = '#6e78d6'; g.lineWidth = 1.5; g.stroke();
      }
    },
    exclaim(g, t) {
      const b = 1 + Math.max(0, Math.sin(t * 10)) * 0.1;
      g.scale(b, b);
      g.strokeStyle = '#ffd24d'; g.lineWidth = 1.2;
      for (const an of [-2.4, -0.75, -1.57]) { const c = Math.cos(an), s2 = Math.sin(an); line(g, c * 6.5, s2 * 6.5 - 1, c * 8.6, s2 * 8.6 - 1); }
      g.beginPath(); g.moveTo(-2.2, -6.5); g.lineTo(2.2, -6.5); g.lineTo(1.2, 2); g.lineTo(-1.2, 2); g.closePath();
      stick(g, '#ffcf3d', '#b07a12', 1);
      g.beginPath(); g.arc(0, 5, 1.9, 0, TAU); stick(g, '#ffcf3d', '#b07a12', 1);
    },
    question(g, t) {
      g.rotate(Math.sin(t * 2.5) * 0.12);
      const p = () => { g.beginPath(); g.moveTo(-3.4, -2.6); g.bezierCurveTo(-3.4, -7.4, 4.2, -7.4, 3.8, -3); g.bezierCurveTo(3.6, -0.6, 0.2, -0.2, 0.2, 2.2); };
      p(); g.strokeStyle = '#ffffff'; g.lineWidth = 5.6; g.stroke();
      p(); g.strokeStyle = '#2f73b8'; g.lineWidth = 3.6; g.stroke();
      p(); g.strokeStyle = '#7cc1ff'; g.lineWidth = 2; g.stroke();
      g.beginPath(); g.arc(0.2, 5.4, 1.7, 0, TAU); stick(g, '#7cc1ff', '#2f73b8', 1);
    },
    sparkle(g, t) {
      const S = [[0, -1, 5, 0], [-5.5, 3.5, 2.6, 1.7], [5, 4, 2.2, 3.1]];
      for (const q of S) {
        const tw = 0.6 + 0.4 * Math.sin(t * 6 + q[3]);
        sparkle(g, q[0], q[1], q[2] * tw + 1.9, '#ffffff');
        sparkle(g, q[0], q[1], q[2] * tw + 0.8, '#d39a1e');
        sparkle(g, q[0], q[1], q[2] * tw, q[3] ? '#fff2a0' : '#ffd84d');
      }
    },
    anger(g, t) {
      const b = 1 + Math.max(0, Math.sin(t * 9)) * 0.14;
      g.scale(b, b);
      for (let i = 0; i < 4; i++) {
        g.save(); g.rotate(i * HALF);
        g.beginPath(); g.moveTo(1.4, -5.6); g.quadraticCurveTo(1.6, -1.6, 5.6, -1.4);
        g.strokeStyle = '#ffffff'; g.lineWidth = 4.4; g.stroke();
        g.strokeStyle = '#e8394d'; g.lineWidth = 2.2; g.stroke();
        g.restore();
      }
    },
    sun(g, t) {
      g.save(); g.rotate(t * 0.6);
      for (let i = 0; i < 8; i++) {
        g.save(); g.rotate(i * Math.PI / 4);
        g.beginPath(); g.moveTo(-1.3, -5.6); g.lineTo(0, -8.4); g.lineTo(1.3, -5.6); g.closePath();
        stick(g, '#ffb84d', '#c97a1c', 0.8);
        g.restore();
      }
      g.restore();
      g.beginPath(); g.arc(0, 0, 4.8, 0, TAU); stick(g, '#ffd84d', '#c98a1c', 1);
      g.strokeStyle = '#8a5216'; g.lineWidth = 0.8;
      g.beginPath(); g.arc(-1.7, -0.6, 0.7, Math.PI, 0); g.moveTo(2.4, -0.6); g.arc(1.7, -0.6, 0.7, Math.PI, 0); g.moveTo(-1.4, 1.2); g.quadraticCurveTo(0, 2.6, 1.4, 1.2); g.stroke();
      ell(g, -3, 1.3, 1, 0.6, 'rgba(255,140,120,0.6)'); ell(g, 3, 1.3, 1, 0.6, 'rgba(255,140,120,0.6)');
    },
    dots(g, t) {
      rr(g, -8, -5, 16, 10, 5); stick(g, '#ffffff', '#a99bb4', 1);
      g.beginPath(); g.moveTo(-3, 4.6); g.lineTo(-4.6, 7.4); g.lineTo(-0.6, 4.8); g.fillStyle = '#ffffff'; g.fill();
      for (let i = 0; i < 3; i++) dot(g, -4 + i * 4, 0, 1.2 + 0.4 * Math.max(0, Math.sin(t * 6 - i * 0.9)), '#7d6a8c');
    },
    gloom(g, t) {
      g.save(); g.strokeStyle = '#6fb6e8'; g.lineWidth = 1.1;
      for (let i = 0; i < 3; i++) { const u = (t * 1.6 + i / 3) % 1; g.globalAlpha = 1 - u; line(g, -3.5 + i * 3.5, 3 + u * 5, -4.3 + i * 3.5, 4.6 + u * 5); }
      g.restore();
      const C = [[-3.6, -0.6, 3.2], [0.6, -2.6, 4], [4.2, -0.2, 2.8], [0, 0.6, 3.4]];
      g.beginPath(); for (const c of C) { g.moveTo(c[0] + c[2], c[1]); g.arc(c[0], c[1], c[2], 0, TAU); }
      g.strokeStyle = '#ffffff'; g.lineWidth = 3.4; g.stroke();
      g.strokeStyle = '#7f86a6'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#b9bfd8'; g.fill();
    },
    idea(g, t) {
      const gl = 0.5 + 0.5 * Math.sin(t * 5);
      g.globalAlpha *= 0.4 + gl * 0.4; dot(g, 0, -2, 8, 'rgba(255,230,120,0.55)'); g.globalAlpha = 1;
      g.beginPath(); g.arc(0, -2.4, 4.6, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(1.8, 3); g.lineTo(-1.8, 3); g.closePath();
      stick(g, '#fff0a0', '#c9961c', 1);
      rr(g, -2, 3, 4, 3, 1); stick(g, '#b9b2c8', '#6e6787', 0.8);
      ell(g, -1.6, -4, 1, 1.6, 'rgba(255,255,255,0.9)', 0.4);
    },
  };
  function drawEmote(ctx, x, y, kind, t) {
    const k = EMOTES[kind] ? kind : EMOTE_ALIAS[kind];
    const age = typeof t === 'number' && isFinite(t) ? t : 99;
    const pop = age < 0.35 ? Math.max(0.01, easeOutBack(clamp(age / 0.35, 0, 1))) : 1;
    if (!k) { drawEmoji(ctx, kind, x, y, 14 * pop); return; }
    const tt = now();
    ctx.save();
    try {
      ctx.translate(x, y + Math.sin(tt * 3 + x * 0.1) * 0.8);
      ctx.scale(pop, pop);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      EMOTES[k](ctx, tt);
    } finally { ctx.restore(); }
  }

  // rounded name label centred on (x,y)
  const UI_FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
  const tagWidths = new Map();
  function drawNameTag(ctx, x, y, text, o) {
    if (text == null || text === '') return;
    text = String(text);
    o = o || {};
    const fs = +o.size > 0 ? +o.size : 8;
    const font = `bold ${fs}px ${UI_FONT}`;
    ctx.save();
    try {
      ctx.font = font;
      const wk = fs + '|' + text;
      let tw = tagWidths.get(wk);
      if (tw == null) { tw = ctx.measureText(text).width; if (tagWidths.size > 400) tagWidths.clear(); tagWidths.set(wk, tw); }
      const col = color(o.color, '#fff8ec');
      const dark = lum(col) < 0.55;
      const h = fs * 1.75, padX = fs * 0.8, dotW = o.dot === false ? 0 : fs * 0.75;
      const W = tw + padX * 2 + dotW, x0 = x - W / 2, y0 = y - h / 2;
      rr(ctx, x0 + 0.6, y0 + 1.1, W, h, h / 2); ctx.fillStyle = 'rgba(70,45,85,0.22)'; ctx.fill();
      rr(ctx, x0, y0, W, h, h / 2); ctx.fillStyle = col; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x0, y0, W, h * 0.45); ctx.restore();
      rr(ctx, x0, y0, W, h, h / 2); ctx.strokeStyle = shade(col, -0.42); ctx.lineWidth = 0.9; ctx.stroke();
      if (dotW) {
        const ac = color(o.accent, dark ? '#ffffff' : shade(col, -0.25));
        dot(ctx, x0 + padX * 0.75 + dotW * 0.3, y, fs * 0.22, ac);
      }
      ctx.fillStyle = color(o.textColor, dark ? '#ffffff' : INK);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, x + dotW / 2, y + fs * 0.06);
    } finally { ctx.restore(); }
  }

  const wearables = new Map();
  function registerWearable(itemId, draw) {
    if (itemId == null || typeof draw !== 'function') return false;
    wearables.set(String(itemId), draw);
    return true;
  }
  function fallbackWear(ctx, id, slot, a) {
    let icon = null;
    try { icon = game.items?.get?.(id)?.icon; } catch (e) { icon = null; }
    if (!icon) return;
    const r = a.headR, sideK = a.dir === 'left' ? -1 : 1;
    if (slot === 'hat') drawEmoji(ctx, icon, a.x, a.y - r * 0.1, r * 1.3);
    else if (a.dir === 'up') return;
    else if (slot === 'accessory') drawEmoji(ctx, icon, a.x + sideK * r * 0.75, a.y + r * 0.5, r * 0.8);
    else drawEmoji(ctx, icon, a.x, a.cy + a.bodyR * 0.45, r * 0.85);
  }
  function wear(ctx, id, slot, a) {
    if (id == null || id === '') return;
    const fn = wearables.get(String(id));
    ctx.save();
    try { if (fn) fn(ctx, a); else fallbackWear(ctx, id, slot, a); } catch (e) { warn('wearable ' + id, e); } finally { ctx.restore(); }
  }


  // ---------------------------------------------------------------- built-in wearables (local units: head top = 0,0; eyes at y 11.5; neck ~20)
  function wl(ctx, a) {
    const k = a.scale || 1;
    ctx.translate(a.x, a.y);
    ctx.scale(a.dir === 'left' ? -k : k, k);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    return a.dir;
  }
  registerWearable('hat_straw', (ctx, a) => {
    const d = wl(ctx, a);
    const straw = '#f3d68c', dark = '#c99f50', band = '#f28c9b';
    ctx.beginPath(); ctx.ellipse(0, 3, 17, 5.2, 0, 0, TAU); fillStroke(ctx, straw, dark, 1.1);
    ctx.strokeStyle = rgba(dark, 0.45); ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.ellipse(0, 3, 13, 3.6, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8.5, 3); ctx.bezierCurveTo(-9, -7.5, 9, -7.5, 8.5, 3); ctx.closePath(); fillStroke(ctx, straw, dark, 1.1);
    ctx.strokeStyle = rgba(dark, 0.4); ctx.lineWidth = 0.7;
    for (const yy of [-2.5, 0]) { ctx.beginPath(); ctx.moveTo(-7.6, yy + 0.5); ctx.quadraticCurveTo(0, yy - 1.5, 7.6, yy + 0.5); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-8.6, 1.2); ctx.quadraticCurveTo(0, 3.8, 8.6, 1.2); ctx.lineTo(8.4, -1.4); ctx.quadraticCurveTo(0, 1, -8.4, -1.4); ctx.closePath();
    ctx.fillStyle = band; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 3, 17, 5.2, 0, 0.12, Math.PI - 0.12); ctx.lineTo(-8.3, 3.6); ctx.quadraticCurveTo(0, 5.6, 8.3, 3.6); ctx.closePath();
    fillStroke(ctx, straw, null);
    ctx.beginPath(); ctx.ellipse(0, 3, 17, 5.2, 0, 0.05, Math.PI - 0.05); ctx.strokeStyle = dark; ctx.lineWidth = 1.1; ctx.stroke();
    if (d !== 'up') blossom(ctx, d === 'down' ? 5.5 : 6.5, 0, 1.1, '#ffffff');
  });
  registerWearable('acc_bow', (ctx, a) => {
    const d = wl(ctx, a);
    const c = '#ff8fb1', cd = shade(c, -0.42);
    const bx = d === 'down' ? 7.2 : d === 'up' ? -7.2 : -4.5, by = d === 'down' || d === 'up' ? 3.2 : 1.6;
    ctx.translate(bx, by); ctx.rotate(d === 'down' ? 0.35 : d === 'up' ? -0.35 : -0.2);
    ctx.fillStyle = c; ctx.strokeStyle = cd; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-1.5, 4.2); ctx.lineTo(-0.2, 3.6); ctx.moveTo(0, 0); ctx.lineTo(1.6, 4.4); ctx.lineTo(0.4, 3.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4.5, -4.2, -5.2, -0.4); ctx.quadraticCurveTo(-4.4, 2.6, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4.5, -4.2, 5.2, -0.4); ctx.quadraticCurveTo(4.4, 2.6, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, TAU); fillStroke(ctx, shade(c, -0.12), cd, 0.9);
    ctx.globalAlpha = 0.6; dot(ctx, -3.2, -1.2, 0.8, '#ffffff'); dot(ctx, 3, -1.4, 0.8, '#ffffff');
  });
  registerWearable('outfit_scarf', (ctx, a) => {
    const d = wl(ctx, a);
    const c = '#ef7f86', cd = shade(c, -0.45), stripe = '#fff1e6';
    const wave = a.moving ? Math.sin((a.frame || 0) * Math.PI / 2) * 0.25 : Math.sin((a.t || 0) * 1.8) * 0.06;
    const tail = (tx, ty, rot) => {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(rot);
      rr(ctx, -2.3, 0, 4.6, 8, 1.6); fillStroke(ctx, c, cd, 1);
      ctx.fillStyle = stripe; ctx.fillRect(-2.2, 3, 4.4, 1.2);
      ctx.strokeStyle = cd; ctx.lineWidth = 0.8;
      for (const fx of [-1.4, 0, 1.4]) line(ctx, fx, 8, fx, 9.6);
      ctx.restore();
    };
    if (d === 'up') tail(0, 22, wave);
    else if (d !== 'down') tail(-9.5, 21.5, 0.6 + wave);
    ctx.beginPath(); ctx.moveTo(-13.7, 18.6); ctx.quadraticCurveTo(0, 23, 13.7, 18.6); ctx.lineTo(13, 23.8); ctx.quadraticCurveTo(0, 28.2, -13, 23.8); ctx.closePath();
    fillStroke(ctx, c, cd, 1.1);
    ctx.save(); ctx.clip(); ctx.fillStyle = stripe;
    for (const sx of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(sx - 1.2, 17); ctx.lineTo(sx + 0.4, 17); ctx.lineTo(sx + 1.2, 30); ctx.lineTo(sx - 0.4, 30); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (d === 'down') tail(6.5, 23.5, -0.15 + wave);
  });
  registerWearable('hat_beanie', (ctx, a) => {
    wl(ctx, a);
    const c = '#8ec5f0', cd = shade(c, -0.45);
    ctx.beginPath(); ctx.moveTo(-11, 6); ctx.bezierCurveTo(-11.5, -7, 11.5, -7, 11, 6); ctx.closePath(); fillStroke(ctx, c, cd, 1.1);
    ctx.strokeStyle = rgba(cd, 0.35); ctx.lineWidth = 0.8;
    for (const x of [-6, -2, 2, 6]) { ctx.beginPath(); ctx.moveTo(x, 4); ctx.quadraticCurveTo(x * 0.8, -1, x * 0.5, -3.5); ctx.stroke(); }
    rr(ctx, -11.8, 3, 23.6, 4.6, 2); fillStroke(ctx, shade(c, 0.35), cd, 1);
    ctx.beginPath(); ctx.arc(0, -5.2, 3.2, 0, TAU); fillStroke(ctx, '#ffffff', '#b9b2c8', 1);
  });
  registerWearable('hat_flower', (ctx, a) => {
    const d = wl(ctx, a);
    const cols = ['#ff9fb8', '#ffd166', '#ffffff', '#c7a7ff', '#ff9f80'];
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), x = -9.5 + u * 19, yy = 3.5 + Math.sin(u * Math.PI) * -1.6;
      if (i < n - 1) { ctx.save(); ctx.translate(x + 2.4, yy + 0.4); ctx.rotate(1.4); leafShape(ctx, 4, 1.6); fillStroke(ctx, '#7cc47a', '#4f9157', 0.7); ctx.restore(); }
      blossom(ctx, x, yy, 1.5, cols[i % cols.length]);
    }
  });
  registerWearable('acc_glasses', (ctx, a) => {
    const d = wl(ctx, a);
    if (d === 'up') return;
    ctx.strokeStyle = '#5b4a6b'; ctx.lineWidth = 1;
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    if (d === 'down') {
      for (const x of [-4.8, 4.8]) { ctx.beginPath(); ctx.arc(x, 11.5, 3.2, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-1.6, 11); ctx.quadraticCurveTo(0, 10, 1.6, 11); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(6.6, 11.5, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
      line(ctx, 3.4, 11, -3, 10.2);
    }
  });
  registerWearable('outfit_cape', (ctx, a) => {
    const d = wl(ctx, a);
    const c = '#9b8ad6', cd = shade(c, -0.45), lining = '#f6c65b';
    const wave = a.moving ? Math.sin((a.frame || 0) * Math.PI / 2) * 1.2 : 0;
    if (d === 'up') {
      ctx.beginPath(); ctx.moveTo(-11, 19); ctx.quadraticCurveTo(0, 22, 11, 19); ctx.lineTo(14 + wave, 31); ctx.quadraticCurveTo(0, 34, -14 - wave, 31); ctx.closePath();
      fillStroke(ctx, c, cd, 1.1);
    } else if (d === 'down') {
      ctx.beginPath(); ctx.moveTo(-13.5, 19); ctx.lineTo(-15.5 - wave, 30); ctx.lineTo(-12.5, 29); ctx.closePath(); fillStroke(ctx, c, cd, 1);
      ctx.beginPath(); ctx.moveTo(13.5, 19); ctx.lineTo(15.5 + wave, 30); ctx.lineTo(12.5, 29); ctx.closePath(); fillStroke(ctx, c, cd, 1);
    } else {
      ctx.beginPath(); ctx.moveTo(-6, 18.5); ctx.quadraticCurveTo(-14, 22, -17 - wave, 31); ctx.lineTo(-8, 29); ctx.closePath(); fillStroke(ctx, c, cd, 1.1);
    }
    ctx.beginPath(); ctx.moveTo(-12.5, 18.4); ctx.quadraticCurveTo(0, 23, 12.5, 18.4); ctx.lineTo(12, 20.6); ctx.quadraticCurveTo(0, 25, -12, 20.6); ctx.closePath();
    fillStroke(ctx, c, cd, 1);
    if (d !== 'up') { ctx.beginPath(); ctx.arc(d === 'down' ? 0 : 6, 21.8, 1.7, 0, TAU); fillStroke(ctx, lining, shade(lining, -0.45), 0.8); }
  });

  // ---------------------------------------------------------------- pets (feet at 0,0, ~20 px tall; face toward +x, callers mirror)
  // o.stage 1..3 (baby / growing / grown) changes the creature, not just its size; o.happy (or emotion 'happy')
  // shows the joyful pose, and every pet has a short joyful moment on its own every few seconds.
  const PS = { t: 0, st: 2, col: '#ffffff', ol: '#000', lt: '#fff', dk: '#000', happy: false, open: 1, gx: 0, moving: false, ph: 0, LX: -1 };
  function petEyes(ctx, x1, x2, y, w, h) {
    const happy = PS.happy, open = PS.open;
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const ex = i ? x2 : x1, fw = i ? w : w * 0.86;
      if (happy) {
        ctx.strokeStyle = EYE_INK; ctx.lineWidth = 1.25;
        ctx.beginPath(); ctx.moveTo(ex - fw, y + 0.9); ctx.quadraticCurveTo(ex, y - h * 1.05, ex + fw, y + 0.9); ctx.stroke();
        continue;
      }
      if (open < 0.2) {
        ctx.strokeStyle = EYE_INK; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(ex - fw, y); ctx.quadraticCurveTo(ex, y + 1.8, ex + fw, y); ctx.stroke();
        continue;
      }
      const hh = h * open, cy = y + (h - hh) * 0.5, px = ex + PS.gx * 0.45;
      ell(ctx, px, cy, fw, hh, EYE_INK);
      ctx.save(); ctx.beginPath(); ctx.ellipse(px, cy, fw, Math.max(0.01, hh), 0, 0, TAU); ctx.clip();
      ell(ctx, px, cy + hh * 0.6, fw, hh * 0.55, '#6a4a7a');
      ctx.restore();
      ell(ctx, px - fw * 0.3 + PS.gx * 0.2, cy - hh * 0.36, fw * 0.46, fw * 0.42, '#ffffff');
      dot(ctx, px + fw * 0.36, cy + hh * 0.4, fw * 0.2, 'rgba(255,255,255,0.85)');
    }
  }
  function petMouth(ctx, x, y, s) {
    ctx.strokeStyle = EYE_INK; ctx.lineWidth = 0.8; ctx.lineCap = 'round';
    if (PS.happy) {
      ctx.beginPath(); ctx.moveTo(x - 1.6 * s, y - 0.3); ctx.quadraticCurveTo(x, y + 2.4 * s, x + 1.6 * s, y - 0.3); ctx.closePath();
      ctx.fillStyle = '#c4505e'; ctx.fill(); ctx.stroke();
      ell(ctx, x, y + 0.9 * s, 0.8 * s, 0.45 * s, '#ff9aa0');
    } else {
      ctx.beginPath(); ctx.moveTo(x - 1.5 * s, y - 0.2); ctx.quadraticCurveTo(x - 0.75 * s, y + 0.9 * s, x, y); ctx.quadraticCurveTo(x + 0.75 * s, y + 0.9 * s, x + 1.5 * s, y - 0.2); ctx.stroke();
    }
  }
  function fluffPath(g, cx, cy, r, ky, n, amp, phase) {
    g.beginPath();
    g.moveTo(cx + Math.cos(phase) * r, cy + Math.sin(phase) * r * ky);
    for (let i = 0; i < n; i++) {
      const a1 = phase + ((i + 0.5) / n) * TAU, a2 = phase + ((i + 1) / n) * TAU;
      g.quadraticCurveTo(cx + Math.cos(a1) * (r + amp), cy + Math.sin(a1) * (r + amp) * ky, cx + Math.cos(a2) * r, cy + Math.sin(a2) * r * ky);
    }
    g.closePath();
  }
  function petShadeOver(ctx, cx, cy, r) {
    const gr = grad(ctx, 'pshade', (c) => {
      const g = c.createRadialGradient(-0.42, -0.5, 0.05, -0.1, -0.1, 1.25);
      g.addColorStop(0, 'rgba(255,253,245,0.6)'); g.addColorStop(0.3, 'rgba(255,253,245,0.08)'); g.addColorStop(0.55, 'rgba(72,40,98,0)');
      g.addColorStop(0.85, 'rgba(72,40,98,0.16)'); g.addColorStop(1, 'rgba(72,40,98,0.34)');
      return g;
    });
    ctx.save(); ctx.translate(cx, cy); ctx.scale(r, r); ctx.fillStyle = gr; ctx.fillRect(-1.6, -1.6, 3.2, 3.2); ctx.restore();
  }
  function petLeaf(ctx, x, y, rot, len, wid, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.bezierCurveTo(-wid, -len * 0.25, -wid * 0.7, -len * 0.8, 0, -len); ctx.bezierCurveTo(wid * 0.7, -len * 0.8, wid, -len * 0.25, 0, 0.6); ctx.closePath();
    fillStroke(ctx, col, shade(col, -0.45), 1);
    ctx.strokeStyle = shade(col, 0.3); ctx.lineWidth = 0.7; line(ctx, 0, -0.5, 0, -len * 0.75);
    ctx.globalAlpha = 0.5; ell(ctx, -wid * 0.35, -len * 0.55, wid * 0.22, len * 0.2, '#ffffff'); ctx.globalAlpha = 1;
    ctx.restore();
  }
  function tinyBlossom(ctx, x, y, r, col, core) {
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - HALF; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.82, 0, TAU); fillStroke(ctx, col, shade(col, -0.35), 0.7); }
    dot(ctx, x, y, r * 0.62, core || '#ffd36b');
    dot(ctx, x - r * 0.2, y - r * 0.2, r * 0.22, '#fff8d0');
  }

  function petPuff(ctx) {
    const st = PS.st, t = PS.t, c = PS.col, ol = shade(mix(c, '#a58bd0', 0.35), -0.42);
    const bounce = PS.happy ? Math.abs(Math.sin(t * 7)) * 2.6 : 0;
    const hover = (st === 1 ? 2.6 : 3.4) + Math.sin(t * 2.6) * 1.1 + bounce + (PS.moving ? Math.abs(Math.sin(PS.ph * Math.PI)) * 1.6 : 0);
    ctx.translate(0, -hover);
    const R = st === 1 ? 6.8 : st === 2 ? 8 : 8.6, cy = -R - 1.2;
    const sq = Math.sin(t * 2.6 + 1.2) * 0.035;
    ctx.translate(0, cy); ctx.scale(1 + sq, 1 - sq); ctx.translate(0, -cy);
    const wig = Math.sin(t * 3.1) * 0.12 + (PS.happy ? Math.sin(t * 14) * 0.2 : 0);
    if (st === 3) {
      const mane = mix(c, '#ffd6ec', 0.45);
      fluffPath(ctx, 0, cy + 0.6, R + 2.6, 0.94, 12, 1.7, t * 0.15);
      fillStroke(ctx, mane, shade(mane, -0.36), 1.1);
      // wing tufts
      for (const s of [-1, 1]) {
        ctx.save(); ctx.translate(s * (R + 2.2), cy + 1); ctx.rotate(s * (0.5 + Math.sin(t * 5) * 0.18));
        fluffPath(ctx, 0, 0, 2.4, 1.3, 5, 0.9, 0.3); fillStroke(ctx, mix(c, '#ffffff', 0.4), ol, 0.9);
        ctx.restore();
      }
    }
    if (st >= 2) { // tail puff
      fluffPath(ctx, -R * 0.95, cy + R * 0.45, 2.8, 1, 6, 0.9, t * 0.5);
      fillStroke(ctx, shade(c, -0.04), ol, 1);
      petLeaf(ctx, -3.6, cy - R * 0.72, -0.62 + wig, st === 3 ? 8.5 : 7.5, 3.2, '#8fd28a');
      petLeaf(ctx, 4.6, cy - R * 0.72, 0.58 - wig, st === 3 ? 8.5 : 7.5, 3.2, '#8fd28a');
    } else {
      ctx.save(); ctx.translate(0.6, cy - R + 0.6); ctx.rotate(wig * 0.6);
      ctx.strokeStyle = '#4f9a5a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.quadraticCurveTo(0.4, -2.4, 2, -3.6); ctx.stroke();
      ctx.strokeStyle = '#8fd28a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0.6); ctx.quadraticCurveTo(0.4, -2.4, 2, -3.6); ctx.stroke();
      petLeaf(ctx, 2, -3.4, 1.1, 4.2, 2.2, '#8fd28a');
      ctx.restore();
    }
    if (st >= 2) { // stub feet, tucked under the fluff
      for (const sg of [-1, 1]) {
        const lift = PS.moving ? Math.max(0, sg * Math.sin(PS.ph * Math.PI * 2)) * 1.2 : 0;
        ctx.beginPath(); ctx.ellipse(sg * 3.3 + 1, cy + R * 0.92 - lift, 2.1, 1.5, 0, 0, TAU); fillStroke(ctx, shade(c, -0.14), ol, 1);
      }
    }
    // body
    fluffPath(ctx, 0, cy, R, 0.96, st === 1 ? 9 : 11, st === 1 ? 0.9 : 1.15, 0.2);
    ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip();
    petShadeOver(ctx, 0, cy, R * 1.05);
    ctx.globalAlpha = 0.6; ctx.strokeStyle = shade(c, -0.12); ctx.lineWidth = 0.7;
    for (const q of [[-4.5, -2.5], [-1, 3.6], [4.2, 2.4], [-5.2, 2.2]]) { const x = q[0] * R / 8, y = cy + q[1] * R / 8; ctx.beginPath(); ctx.moveTo(x - 1.2, y); ctx.quadraticCurveTo(x, y + 1.1, x + 1.2, y); ctx.stroke(); }
    ctx.globalAlpha = 1;
    ctx.restore();
    fluffPath(ctx, 0, cy, R, 0.96, st === 1 ? 9 : 11, st === 1 ? 0.9 : 1.15, 0.2);
    ctx.strokeStyle = ol; ctx.lineWidth = 1.2; ctx.stroke();
    softDot(ctx, -R * 0.42, cy - R * 0.5, R * 0.38, R * 0.24, '#ffffff', 0.7);
    // face (turned a little toward +x)
    const es = st === 1 ? 1.12 : 1;
    const fy = cy + (st === 1 ? 0.6 : 0.2);
    softDot(ctx, -3.6, fy + 3, 2.1, 1.3, '#ffa3bd', 0.8); softDot(ctx, 6.4, fy + 3, 1.9, 1.3, '#ffa3bd', 0.8);
    petEyes(ctx, -1.6, 4.4, fy, 1.6 * es, 2.1 * es);
    petMouth(ctx, 1.5, fy + 3.2, 0.9);
    if (st === 3) {
      tinyBlossom(ctx, 0.6, cy - R - 0.8, 1.9, '#ffb3cf', '#ffd36b');
      for (let i = 0; i < 3; i++) {
        const an = t * 1.4 + i * TAU / 3, sx = Math.cos(an) * (R + 6), sy = cy + Math.sin(an) * 3.2 - 2;
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 5 + i * 2); sparkle(ctx, sx, sy, 1.6, i === 1 ? '#fff4b0' : '#ffffff'); ctx.globalAlpha = 1;
      }
    }
  }

  function petSprout(ctx) {
    const st = PS.st, t = PS.t, c = PS.col, ol = shade(c, -0.45);
    const sp = Math.sin(PS.ph * Math.PI * 2);
    const hop = PS.moving ? Math.abs(sp) * 2.2 : PS.happy ? Math.abs(Math.sin(t * 7.5)) * 2.6 : 0;
    const w = st === 1 ? 6.2 : st === 2 ? 7.6 : 8.4, top = st === 1 ? -12.5 : st === 2 ? -15 : -16, bot = -1.8;
    // root feet
    ctx.strokeStyle = '#8a6243'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const lift = PS.moving ? Math.max(0, s * sp) * 1.8 : 0;
      ctx.strokeStyle = '#7a5538'; ctx.lineWidth = 2.6; line(ctx, s * 2.6 + 0.6, -3, s * 3.2 + 1.3, -1 - lift);
      ctx.strokeStyle = '#c99a6e'; ctx.lineWidth = 1.4; line(ctx, s * 2.6 + 0.6, -3, s * 3.2 + 1.3, -1 - lift);
    }
    ctx.translate(0, -hop);
    const sq = PS.moving ? (Math.abs(sp) - 0.5) * 0.06 : Math.sin(t * 3) * 0.03;
    ctx.translate(0, bot); ctx.scale(1 - sq, 1 + sq); ctx.translate(0, -bot);
    if (st === 3) { // leaf skirt behind
      for (let i = 0; i < 5; i++) petLeaf(ctx, -5 + i * 2.6, bot - 2.4, -1.3 + i * 0.65, 6, 2.6, i % 2 ? '#7cc46a' : '#8fd27a');
    }
    // arms
    if (st >= 2) {
      const wave = Math.sin(t * (PS.happy ? 12 : 2.6)) * (PS.happy ? 0.5 : 0.15);
      petLeaf(ctx, -w + 1, -6.5, -1.9 - wave, 4.6, 2.2, '#86cd74');
      petLeaf(ctx, w - 0.5, -6.5, 1.9 + wave, 4.6, 2.2, '#86cd74');
    }
    const body = () => {
      ctx.beginPath(); ctx.moveTo(0.6, top);
      ctx.bezierCurveTo(w * 0.55, top + 1.5, w, top + (bot - top) * 0.45, w, top + (bot - top) * 0.66);
      ctx.bezierCurveTo(w, bot + 0.2, w * 0.5, bot, 0, bot);
      ctx.bezierCurveTo(-w * 0.5, bot, -w, bot + 0.2, -w, top + (bot - top) * 0.66);
      ctx.bezierCurveTo(-w, top + (bot - top) * 0.45, -w * 0.45, top + 1.5, 0.6, top);
      ctx.closePath();
    };
    body(); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip();
    ell(ctx, 0.6, bot - 2.6, w * 0.62, 2.8, shade(c, 0.35));
    if (st === 1) { ctx.strokeStyle = rgba(ol, 0.35); ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-w * 0.75, top + 6); ctx.quadraticCurveTo(-w * 0.2, top + 3, 0.6, top + 0.6); ctx.stroke(); }
    ctx.strokeStyle = rgba(shade(c, -0.2), 0.6); ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(-w * 0.6, top + 7); ctx.quadraticCurveTo(-w * 0.75, top + 10, -w * 0.5, top + 12.5); ctx.moveTo(w * 0.55, top + 8); ctx.quadraticCurveTo(w * 0.7, top + 11, w * 0.45, top + 13); ctx.stroke();
    petShadeOver(ctx, 0, (top + bot) / 2, w * 1.25);
    ctx.restore();
    body(); ctx.strokeStyle = ol; ctx.lineWidth = 1.25; ctx.stroke();
    softDot(ctx, -w * 0.42, top + 4.5, 1.8, 1.2, '#ffffff', 0.7);
    // sprout on top
    ctx.save(); ctx.translate(0.6, top + 0.6);
    ctx.rotate(Math.sin(t * 2.2) * 0.16 + (PS.happy ? Math.sin(t * 15) * 0.15 : 0));
    const stem = st === 1 ? 2.5 : st === 2 ? 4.6 : 6.4;
    ctx.strokeStyle = '#4f8f4e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.quadraticCurveTo(0.9, -stem * 0.5, 0, -stem); ctx.stroke();
    ctx.strokeStyle = '#7cc46a'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, 0.5); ctx.quadraticCurveTo(0.9, -stem * 0.5, 0, -stem); ctx.stroke();
    if (st === 1) petLeaf(ctx, 0, -stem + 0.4, 0.95, 5, 2.6, '#8fd27a');
    else {
      petLeaf(ctx, 0, -stem + 0.6, -1.05, st === 3 ? 7 : 6.5, 3, '#8fd27a');
      petLeaf(ctx, 0, -stem + 0.6, 1.05, st === 3 ? 7 : 6.5, 3, '#7cc46a');
      if (st === 3) {
        const bl = PS.happy ? 1.15 : 1 + Math.sin(t * 2) * 0.04;
        ctx.save(); ctx.translate(0, -stem - 1.6); ctx.scale(bl, bl);
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + t * 0.2; ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -2.6, 1.7, 2.6, 0, 0, TAU); fillStroke(ctx, k % 2 ? '#ffb7cf' : '#ff9fc0', '#c8577f', 0.75); ctx.restore(); }
        dot(ctx, 0, 0, 1.7, '#ffd36b'); dot(ctx, -0.5, -0.5, 0.6, '#fff4c8');
        ctx.restore();
      }
    }
    ctx.restore();
    // face
    const es = st === 1 ? 1.12 : 1, fy = top + (bot - top) * 0.52;
    softDot(ctx, -w * 0.56, fy + 2.6, 1.8, 1.1, '#ffa3bd', 0.85); softDot(ctx, w * 0.7, fy + 2.6, 1.7, 1.1, '#ffa3bd', 0.85);
    petEyes(ctx, -1.7, 3.6, fy, 1.45 * es, 1.95 * es);
    petMouth(ctx, 1, fy + 2.9, 0.8);
  }

  function petPebble(ctx) {
    const st = PS.st, t = PS.t, c = PS.col, ol = shade(c, -0.5), dk = shade(c, -0.2), lt = shade(c, 0.35);
    const skin = '#bfdd9f', skinOL = '#5f8450';
    const sp = Math.sin(PS.ph * Math.PI * 2);
    const w = st === 1 ? 7.8 : st === 2 ? 9.6 : 10.2, h = st === 1 ? 10 : st === 2 ? 11.4 : 12;
    const base = -3.4, sx0 = -1.6;
    // back feet + tail (behind the shell)
    ctx.fillStyle = shade(skin, -0.14); ctx.strokeStyle = skinOL; ctx.lineWidth = 0.9;
    for (const q of [[-0.72, -1], [0.42, 1]]) {
      const lift = PS.moving ? Math.max(0, -q[1] * sp) * 1.3 : 0;
      ctx.beginPath(); ctx.ellipse(sx0 + q[0] * w, -2.4 - lift, 2.2, 1.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    if (st >= 2) {
      const tw = Math.sin(t * 3) * 0.6;
      ctx.beginPath(); ctx.moveTo(sx0 - w + 1, base - 1.8); ctx.quadraticCurveTo(sx0 - w - 2.8, base - 1 + tw, sx0 - w - 3.6, base + 0.4 + tw); ctx.quadraticCurveTo(sx0 - w - 0.8, base + 1, sx0 - w + 1, base + 0.2); ctx.closePath();
      fillStroke(ctx, skin, skinOL, 0.9);
    }
    const wob = PS.happy ? Math.sin(t * 16) * 0.05 : PS.moving ? sp * 0.035 : 0;
    ctx.translate(0, PS.moving ? -Math.abs(sp) * 0.9 : 0);
    ctx.save(); ctx.translate(sx0, base); ctx.rotate(wob); ctx.translate(-sx0, -base);
    const shell = () => {
      ctx.beginPath(); ctx.moveTo(sx0 - w, base);
      ctx.bezierCurveTo(sx0 - w * 1.04, base - h * 1.3, sx0 + w * 1.04, base - h * 1.3, sx0 + w, base);
      ctx.quadraticCurveTo(sx0, base + 2.4, sx0 - w, base);
      ctx.closePath();
    };
    shell(); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip();
    const ty = base - h * 0.55;
    if (st >= 2) {
      ctx.fillStyle = mix(c, '#ffffff', 0.16);
      ctx.beginPath();
      ctx.moveTo(sx0 - w * 0.3, ty - h * 0.2); ctx.lineTo(sx0 + w * 0.3, ty - h * 0.22); ctx.lineTo(sx0 + w * 0.5, ty + h * 0.12); ctx.lineTo(sx0 + w * 0.2, ty + h * 0.44); ctx.lineTo(sx0 - w * 0.26, ty + h * 0.44); ctx.lineTo(sx0 - w * 0.52, ty + h * 0.1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(ol, 0.55); ctx.lineWidth = 0.85; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(sx0 - w * 0.3, ty - h * 0.2); ctx.lineTo(sx0 - w * 0.5, ty - h * 0.6); ctx.moveTo(sx0 + w * 0.3, ty - h * 0.22); ctx.lineTo(sx0 + w * 0.48, ty - h * 0.6);
      ctx.moveTo(sx0 - w * 0.52, ty + h * 0.1); ctx.lineTo(sx0 - w, ty + h * 0.16); ctx.moveTo(sx0 + w * 0.5, ty + h * 0.12); ctx.lineTo(sx0 + w, ty + h * 0.18);
      ctx.moveTo(sx0 - w * 0.26, ty + h * 0.44); ctx.lineTo(sx0 - w * 0.34, base + 1); ctx.moveTo(sx0 + w * 0.2, ty + h * 0.44); ctx.lineTo(sx0 + w * 0.26, base + 1);
      ctx.stroke();
    } else {
      ctx.globalAlpha = 0.55; ctx.strokeStyle = dk; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(sx0 - w * 0.55, base - h * 0.3); ctx.quadraticCurveTo(sx0 - w * 0.1, base - h * 0.55, sx0 + w * 0.35, base - h * 0.38);
      ctx.moveTo(sx0 - w * 0.2, base - h * 0.72); ctx.quadraticCurveTo(sx0 + w * 0.1, base - h * 0.8, sx0 + w * 0.3, base - h * 0.7); ctx.stroke(); ctx.globalAlpha = 1;
      for (const q of [[-0.4, 0.5], [0.15, 0.3], [0.45, 0.62]]) dot(ctx, sx0 + q[0] * w, base - h * q[1], 0.6, dk);
    }
    petShadeOver(ctx, sx0, base - h * 0.55, w * 1.15);
    if (st >= 2) {
      ctx.fillStyle = '#8fc977';
      fluffPath(ctx, sx0 - w * 0.1, base - h * 0.98, w * 0.52, 0.42, 7, 0.9, 0.4); ctx.fill();
      ctx.globalAlpha = 0.75; dot(ctx, sx0 - w * 0.3, base - h * 1.02, 1, '#b5e39b'); dot(ctx, sx0 + w * 0.12, base - h * 1.08, 0.8, '#b5e39b'); ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(80,130,70,0.35)'; ell(ctx, sx0 - w * 0.1, base - h * 0.86, w * 0.48, 1.2, 'rgba(80,130,70,0.3)');
    }
    ctx.restore();
    shell(); ctx.strokeStyle = ol; ctx.lineWidth = 1.35; ctx.stroke();
    rr(ctx, sx0 - w - 0.7, base - 1.3, w * 2 + 1.4, 2.8, 1.4); fillStroke(ctx, shade(c, -0.12), ol, 1);
    softDot(ctx, sx0 - w * 0.45, base - h * 0.76, w * 0.24, h * 0.13, '#ffffff', 0.7);
    if (st === 3) {
      const gy = base - h * 0.98;
      ctx.save(); ctx.translate(sx0 - w * 0.34, gy + 0.4); ctx.rotate(Math.sin(t * 1.8) * 0.05);
      rr(ctx, -0.9, -3.4, 1.8, 3.6, 0.8); fillStroke(ctx, '#fff4e4', '#b39a86', 0.7);
      ctx.beginPath(); ctx.moveTo(-3.4, -3); ctx.quadraticCurveTo(0, -7.6, 3.4, -3); ctx.closePath(); fillStroke(ctx, '#f0645c', '#9c3a35', 0.9);
      dot(ctx, -1.4, -4.4, 0.65, '#ffffff'); dot(ctx, 1, -5.2, 0.55, '#ffffff'); dot(ctx, 1.8, -3.8, 0.45, '#ffffff');
      ctx.restore();
      ctx.save(); ctx.translate(sx0 + w * 0.16, gy - 0.6); ctx.rotate(Math.sin(t * 2.3 + 1) * 0.12);
      ctx.strokeStyle = '#5ea862'; ctx.lineWidth = 0.9; line(ctx, 0, 1, 0, -3.6);
      tinyBlossom(ctx, 0, -4.4, 1.25, '#ffe27a', '#ff9f80');
      ctx.restore();
      const cx = sx0 + w * 0.5;
      ctx.beginPath(); ctx.moveTo(cx - 1, gy + 2); ctx.lineTo(cx - 0.2, gy - 2.6); ctx.lineTo(cx + 1.6, gy - 0.4); ctx.lineTo(cx + 0.9, gy + 2.3); ctx.closePath(); fillStroke(ctx, '#c9b6ff', '#7a62c4', 0.8);
      dot(ctx, cx - 0.1, gy - 0.9, 0.5, '#ffffff');
    }
    ctx.restore();
    // head in front of the shell
    const hb = PS.happy ? -1.4 - Math.abs(Math.sin(t * 7)) * 0.9 : PS.moving ? Math.sin(PS.ph * Math.PI * 4) * 0.5 : Math.sin(t * 1.6) * 0.5;
    const hr = st === 1 ? 5.3 : 5, hx = sx0 + w * 0.86, hy = base - 2.6 + hb;
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.fillStyle = skin; ctx.fill();
    ctx.save(); ctx.clip(); petShadeOver(ctx, hx, hy, hr * 1.1); ctx.restore();
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.strokeStyle = skinOL; ctx.lineWidth = 1.2; ctx.stroke();
    softDot(ctx, hx - hr * 0.42, hy - hr * 0.5, hr * 0.32, hr * 0.22, '#ffffff', 0.7);
    // front feet
    ctx.fillStyle = skin; ctx.strokeStyle = skinOL; ctx.lineWidth = 0.95;
    for (const q of [[-0.5, 1], [0.38, -1]]) {
      const lift = PS.moving ? Math.max(0, q[1] * sp) * 1.6 : 0;
      ctx.beginPath(); ctx.ellipse(sx0 + q[0] * w, -1.5 - lift, 2.6, 1.8, 0.2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = rgba(skinOL, 0.6); ctx.lineWidth = 0.6; line(ctx, sx0 + q[0] * w + 0.6, -1.1 - lift, sx0 + q[0] * w + 1.5, -0.6 - lift);
      ctx.strokeStyle = skinOL; ctx.lineWidth = 0.95;
    }
    const fy = hy - 0.5, es = st === 1 ? 1.12 : 1;
    softDot(ctx, hx - 3, fy + 2.6, 1.4, 0.85, '#ffa3bd', 0.9); softDot(ctx, hx + 3.6, fy + 2.4, 1.3, 0.85, '#ffa3bd', 0.9);
    petEyes(ctx, hx - 1.2, hx + 2.3, fy, 1.25 * es, 1.7 * es);
    petMouth(ctx, hx + 0.6, fy + 2.6, 0.72);
  }

  function petGeneric(ctx) {
    const t = PS.t, c = PS.col;
    const hop = PS.moving ? Math.abs(Math.sin(PS.ph * Math.PI * 2)) * 2 : PS.happy ? Math.abs(Math.sin(t * 7)) * 2 : 0;
    ctx.translate(0, -hop);
    ctx.beginPath(); ctx.ellipse(0, -8, 8, 7.5, 0, 0, TAU); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip(); petShadeOver(ctx, 0, -8, 8.5); ctx.restore();
    ctx.beginPath(); ctx.ellipse(0, -8, 8, 7.5, 0, 0, TAU); ctx.strokeStyle = shade(c, -0.42); ctx.lineWidth = 1.2; ctx.stroke();
    petEyes(ctx, -2, 3.4, -8.5, 1.4, 1.9);
    petMouth(ctx, 0.8, -5.6, 0.8);
  }
  const PETS = {
    puff: [petPuff, '#f8f2ff', 9],
    sprout: [petSprout, '#eef3c6', 9],
    pebble: [petPebble, '#bfb9cf', 11.5],
  };
  function drawPet(ctx, x, y, kind, o) {
    o = o || {};
    const def = PETS[kind] || [petGeneric, '#e8d8f0', 8];
    const s = +o.scale > 0 ? +o.scale : 1;
    const real = now();
    const t = typeof o.t === 'number' && isFinite(o.t) ? o.t : real;
    const seed = (hashStr(kind) % 100) * 0.031;
    let st = Math.round(+o.stage);
    st = st >= 1 && st <= 3 ? st : 2;
    const moving = !!o.moving;
    const happy = !!o.happy || o.emotion === 'happy' || (!moving && (t + seed * 7) % 9.5 < 1.3);
    const Pb = 3.3, lb = (t + seed) % Pb;
    PS.t = t; PS.st = st; PS.col = color(o.color, def[1]); PS.happy = happy; PS.moving = moving;
    PS.open = lb < 0.15 ? Math.abs(lb - 0.075) / 0.075 : 1;
    PS.ph = typeof o.phase === 'number' && isFinite(o.phase) ? o.phase : moving ? t * 3 : 0;
    const gi = Math.floor((t + seed * 3) / 2.4) % 4;
    PS.gx = gi === 1 ? 0.8 : gi === 3 ? -0.6 : 0;
    // own shadow on the ground unless the caller just drew one under this spot (callers lift the pet when it hops)
    if (o.shadow !== false && !(lastShadow.t === real && Math.abs(lastShadow.x - x) < 3 && lastShadow.y - y >= -2 && lastShadow.y - y < 24)) {
      drawShadow(ctx, x, y, def[2] * s * (0.8 + st * 0.1));
    }
    ctx.save();
    try {
      ctx.translate(x, y);
      ctx.scale(o.mirror ? -s : s, s);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      def[0](ctx);
    } finally { ctx.restore(); }
  }

  // ---------------------------------------------------------------- public API (every entry point is guarded: never throws)
  function guard(name, fn) {
    return function (a, b, c, d, e, f, g) {
      try { return fn(a, b, c, d, e, f, g); } catch (err) { warn(name, err); return undefined; }
    };
  }
  const art = {
    palette: P,
    drawChirp: guard('drawChirp', drawChirp),
    drawPet: guard('drawPet', drawPet),
    drawTile: guard('drawTile', drawTile),
    drawTree: guard('drawTree', drawTree),
    drawBush: guard('drawBush', drawBush),
    drawRock: guard('drawRock', drawRock),
    drawFlower: guard('drawFlower', drawFlower),
    drawHouse: guard('drawHouse', drawHouse),
    drawProp: guard('drawProp', drawProp),
    drawShadow: guard('drawShadow', drawShadow),
    drawEmoji: guard('drawEmoji', drawEmoji),
    registerWearable: guard('registerWearable', registerWearable),
    // extras (optional helpers, not required by the contract)
    drawEmote: guard('drawEmote', drawEmote),
    drawNameTag: guard('drawNameTag', drawNameTag),
    drawPortrait: guard('drawPortrait', drawPortrait),
    drawGlow: guard('drawGlow', drawGlow),
    hasWearable: (id) => wearables.has(String(id)),
    tileKinds: Object.keys(TILES).filter((k) => k !== '__unknown').concat('water'),
    propKinds: Object.keys(PROPS).filter((k) => k !== '__unknown'),
    chirpOptions: { build: Object.keys(BUILDS), tuftStyle: TUFT_KEYS.slice(), tail: TAIL_KEYS.slice(), pattern: PATTERN_KEYS.slice(), eye: EYE_KEYS.slice(), emotion: EMOTION_KEYS.slice(), emote: Object.keys(EMOTES) },
    petStages: 3,
    shade, mix, hash: hash2,
  };
  game.art = art;
  if (typeof location !== 'undefined' && /demo/.test(location.search || '')) {
    try { registerDemo(); } catch (e) { warn('demo', e); }
  }
  return art;

  // ---------------------------------------------------------------- demo scene (only with ?demo in the URL)
  function registerDemo() {
    const LOOKS = [
      { body: '#ffd36e', belly: '#fff4d8', tuft: '#ff7f50', cheek: '#ffaaa5' },
      { body: '#7fa7d9', belly: '#e8f1fb', tuft: '#3d5a80', cheek: '#f7b2bd', build: 'slim', tuftStyle: 'plume', tail: 'long', eye: 'lash', pattern: 'cap' },
      { body: '#f4a6c6', belly: '#fff0f6', tuft: '#b5179e', cheek: '#ff7aa2', build: 'chubby', tuftStyle: 'puff', tail: 'short', eye: 'sparkle', pattern: 'spots' },
      { body: '#5fb77c', belly: '#eaf7ee', tuft: '#2e7d4f', cheek: '#ffb38a', build: 'round', tuftStyle: 'spiky', tail: 'fork', eye: 'bead', pattern: 'stripes' },
      { body: '#a47148', belly: '#f0dcc3', tuft: '#6b4226', cheek: '#e8a87c', build: 'chubby', tuftStyle: 'curl', tail: 'fan', eye: 'sleepy', pattern: 'mask' },
      { body: '#48cae4', belly: '#e0fbfc', tuft: '#0077b6', cheek: '#ffafcc', build: 'small', tuftStyle: 'twin', tail: 'curl', eye: 'wide', pattern: 'bib', patternColor: '#ff8c69' },
      { body: '#f8f9fa', belly: '#ffe5d9', tuft: '#d62828', cheek: '#ff8fa3', build: 'slim', tuftStyle: 'fan', tail: 'fan', eye: 'round', pattern: 'none' },
      { body: '#4a4a4a', belly: '#d9d9d9', tuft: '#ffd166', cheek: '#f28482', hat: 'hat_straw' },
    ];
    const lbl = (c, s, x, y) => { c.font = `bold 7px ${UI_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(75,58,85,0.75)'; c.fillText(s, x, y); };
    const title = (c, s, x, y) => { c.font = `bold 9px ${UI_FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText(s, x, y); };
    const DIRS = ['down', 'right', 'up', 'left'];
    const base = LOOKS[0];
    game.registerScene?.({
      id: 'demo_chars', name: '角色样张', w: 60, h: 48, spawn: { x: 320, y: 208 }, music: 'town',
      spots: { a: { x: 100, y: 100 }, b: { x: 200, y: 100 }, c: { x: 300, y: 100 }, d: { x: 400, y: 100 } },
      onEnter() { if (game.player) game.player.hidden = true; },
      onLeave() { if (game.player) game.player.hidden = false; },
      isSolid() { return false; },
      drawGround(c, view) {
        c.fillStyle = '#cfe3b4'; c.fillRect(view.x - 2, view.y - 2, view.w + 4, view.h + 4);
        c.strokeStyle = 'rgba(120,150,100,0.18)'; c.lineWidth = 1;
        for (let x = 640; x < 1920; x += 640) line(c, x, 0, x, 1152);
        for (let y = 380; y < 1536; y += 380) line(c, 0, y, 1920, y);
        const T0 = now();
        // A (0,0): 8 looks x (4 idle dirs + 4 walking dirs)
        title(c, 'A · 四个方向（静止 / 行走）', 12, 12);
        for (let i = 0; i < 8; i++) {
          const row = i >> 1, col = i & 1;
          const ox = 22 + col * 312, oy = 78 + row * 86;
          for (let d = 0; d < 4; d++) {
            drawChirp(c, ox + d * 36, oy, LOOKS[i], { dir: DIRS[d], key: LOOKS[i] === base ? null : undefined });
            drawChirp(c, ox + 156 + d * 36, oy, LOOKS[i], { dir: DIRS[d], moving: true, t: T0 + d * 0.13, key: {} });
          }
        }
        // B (640,0): builds, eyes, tufts, tails, patterns
        title(c, 'B · 体型 / 眼睛 / 冠羽 / 尾巴 / 花纹', 652, 12);
        const keys = Object.keys(BUILDS);
        keys.forEach((b, i) => { drawChirp(c, 680 + i * 44, 76, Object.assign({}, base, { build: b, auto: false }), { dir: 'down' }); lbl(c, b, 680 + i * 44, 86); });
        EYE_KEYS.forEach((e, i) => { drawChirp(c, 880 + i * 44, 76, Object.assign({}, LOOKS[3], { eye: e, pattern: 'none' }), { dir: 'down' }); lbl(c, e, 880 + i * 44, 86); });
        TUFT_KEYS.forEach((tk, i) => {
          drawChirp(c, 676 + i * 42, 160, Object.assign({}, LOOKS[6], { tuftStyle: tk, build: 'round' }), { dir: 'down' });
          drawChirp(c, 980 + i * 38, 160, Object.assign({}, LOOKS[1], { tuftStyle: tk, build: 'round', pattern: 'none' }), { dir: 'right' });
          lbl(c, tk, 676 + i * 42, 170);
        });
        TAIL_KEYS.forEach((tl, i) => {
          drawChirp(c, 676 + i * 42, 246, Object.assign({}, LOOKS[2], { tail: tl, build: 'round', pattern: 'none' }), { dir: 'right' });
          drawChirp(c, 900 + i * 42, 246, Object.assign({}, LOOKS[2], { tail: tl, build: 'round', pattern: 'none' }), { dir: 'up' });
          lbl(c, tl, 676 + i * 42, 256);
        });
        PATTERN_KEYS.forEach((p, i) => {
          const lk = Object.assign({}, LOOKS[4], { pattern: p, build: 'round', eye: 'round' });
          drawChirp(c, 676 + i * 70, 336, lk, { dir: 'down' });
          drawChirp(c, 700 + i * 70, 336, lk, { dir: 'up' });
          lbl(c, p, 688 + i * 70, 346);
        });
        // C (1280,0): emotions, talking, emotes, name tags, walk film strip
        title(c, 'C · 表情 / 说话 / 气泡 / 名牌 / 走路分解', 1292, 12);
        EMOTION_KEYS.forEach((em, i) => {
          drawChirp(c, 1306 + i * 40, 74, base, { dir: 'down', emotion: em, t: T0 + i });
          drawChirp(c, 1306 + i * 40, 128, LOOKS[5], { dir: 'right', emotion: em, t: T0 + i * 0.7 });
          lbl(c, em, 1306 + i * 40, 84);
        });
        drawChirp(c, 1640, 74, base, { dir: 'down', talking: true });
        drawChirp(c, 1640, 128, LOOKS[2], { dir: 'right', talking: true });
        lbl(c, 'talking', 1640, 84);
        const ek = Object.keys(EMOTES);
        ek.forEach((k, i) => { drawEmote(c, 1300 + i * 27, 172, k, 9); lbl(c, k, 1300 + i * 27, 188); });
        ['小啾', '蓬蓬镇长', '邮差阿绿', '花店·桃桃'].forEach((n, i) => drawNameTag(c, 1330 + i * 70, 212, n, { color: ['#fff8ec', '#5f8fc9', '#5fb77c', '#f4a6c6'][i] }));
        for (let f = 0; f < 8; f++) {
          drawChirp(c, 1300 + f * 38, 280, base, { dir: 'right', moving: true, phase: f / 8, t: T0 });
          drawChirp(c, 1300 + f * 38, 350, LOOKS[1], { dir: 'down', moving: true, phase: f / 8, t: T0 });
        }
        // D (0,380): pets x stages
        title(c, 'D · 宠物 × 三阶段（静止 / 开心 / 走动）', 12, 392);
        ['puff', 'sprout', 'pebble'].forEach((k, r) => {
          for (let stg = 1; stg <= 3; stg++) {
            const bx = 40 + (stg - 1) * 200, by = 460 + r * 100;
            const sc = [0.8, 1, 1.2][stg - 1];
            drawPet(c, bx, by, k, { stage: stg, scale: sc, happy: false, t: T0 + 3 });
            drawPet(c, bx + 50, by, k, { stage: stg, scale: sc, happy: true });
            drawPet(c, bx + 100, by, k, { stage: stg, scale: sc, moving: true });
            lbl(c, k + ' ' + stg, bx + 50, by + 12);
          }
        });
        // E (640,380): 3x four directions + walking
        title(c, 'E · 3× 四方向', 652, 392);
        DIRS.forEach((d, i) => drawChirp(c, 720 + i * 150, 560, base, { dir: d, scale: 3, key: {} }));
        for (let i = 0; i <= 8; i++) { const yw = (i / 8) * Math.PI; drawChirp(c, 690 + i * 66, 730, LOOKS[i % 2 ? 3 : 0], { yaw: yw, scale: 1.5 }); }
        lbl(c, '转身 0 → π', 960, 745);
        // F (1280,380): portraits + emotions at 3x
        title(c, 'F · 头像 / 3× 表情', 1292, 392);
        EMOTION_KEYS.forEach((em, i) => drawPortrait(c, 1296 + i * 76, 404, 68, i % 2 ? LOOKS[i] : base, { emotion: em }));
        ['happy', 'surprised', 'sad', 'angry'].forEach((em, i) => drawChirp(c, 1360 + i * 150, 640, LOOKS[i === 0 ? 0 : i + 2], { dir: i === 3 ? 'right' : 'down', emotion: em, scale: 2.2 }));
        drawPortrait(c, 1300, 670, 80, base, { talking: true }); drawPortrait(c, 1390, 670, 80, LOOKS[1], { talking: true });
        drawChirp(c, 1560, 748, base, { dir: 'down', talking: true, scale: 2, t: 0.12 }); drawChirp(c, 1700, 748, LOOKS[2], { dir: 'right', talking: true, scale: 2, t: 0.12 });
        // G (0,760): 3x builds + side/back variety
        title(c, 'G · 3× 体型 / 侧面 / 背面', 12, 772);
        ['round', 'slim', 'chubby', 'small'].forEach((b, i) => drawChirp(c, 80 + i * 150, 960, LOOKS[[0, 1, 2, 5][i]], { dir: ['down', 'right', 'down', 'left'][i], scale: 3 }));
        drawChirp(c, 160, 1120, LOOKS[3], { dir: 'up', scale: 2.4 }); drawChirp(c, 320, 1120, LOOKS[4], { dir: 'right', scale: 2.4 }); drawChirp(c, 480, 1120, LOOKS[6], { dir: 'up', scale: 2.4 });
        // H (640,760): pets at 3x
        title(c, 'H · 3× 宠物', 652, 772);
        ['puff', 'sprout', 'pebble'].forEach((k, r) => { for (let stg = 1; stg <= 3; stg++) drawPet(c, 720 + (stg - 1) * 190, 850 + r * 110, k, { stage: stg, scale: 2.4 + stg * 0.4 }); });
        // J (0,1140) / K (640,1140): wearables on every build, front / side / back
        title(c, 'J · 服饰适配（体型 × 方向）', 12, 1152);
        const SETS = [['hat_straw', 'outfit_scarf', null], ['cloth_hat_wizard', 'cloth_out_overall', 'cloth_acc_glasses'], ['hall_tophat', 'hall_scarf', 'hall_glasses'], ['cloth_hat_crown', 'cloth_out_sweater', 'acc_bow']];
        ['round', 'slim', 'chubby', 'small'].forEach((b, r) => {
          SETS.forEach((st, j) => {
            const lk = Object.assign({}, LOOKS[[0, 1, 2, 5][r]], { build: b, hat: st[0], outfit: st[1], accessory: st[2] });
            for (let d = 0; d < 3; d++) drawChirp(c, 40 + j * 150 + d * 42 + (j > 1 ? 640 - 300 : 0) * 0, 1220 + r * 82, lk, { dir: DIRS[d] });
          });
        });
        title(c, 'K · 3× 服饰', 652, 1152);
        [['round', 0], ['slim', 1], ['chubby', 2], ['small', 3]].forEach((q, i) => {
          const st = SETS[q[1]];
          drawChirp(c, 720 + i * 150, 1400, Object.assign({}, LOOKS[[0, 1, 2, 5][i]], { build: q[0], hat: st[0], outfit: st[1], accessory: st[2] }), { dir: i === 1 ? 'right' : 'down', scale: 2.6 });
        });
        // L (1280,1140): close-ups
        title(c, 'L · 特写（说话 / 宠物 4×）', 1292, 1152);
        drawPortrait(c, 1290, 1170, 150, base, { talking: true, t: 0.12 });
        drawChirp(c, 1560, 1470, LOOKS[2], { dir: 'right', talking: true, scale: 4, t: 0.12 });
        drawPet(c, 1740, 1330, 'puff', { stage: 2, scale: 4, t: 1 });
        drawPet(c, 1740, 1480, 'pebble', { stage: 1, scale: 4, t: 1 });
        drawPet(c, 1380, 1500, 'sprout', { stage: 2, scale: 4, t: 1, happy: true });
        // I (1280,760): crowd at game scale
        title(c, 'I · 人群', 1292, 772);
        for (let i = 0; i < 24; i++) {
          const lk = { body: ['#ffd36e', '#7fa7d9', '#f4a6c6', '#5fb77c', '#a47148', '#48cae4', '#f8f9fa', '#9b5de5', '#ffb4a2', '#90be6d', '#8d99ae', '#ffe08a'][i % 12], belly: '#fff6e8', tuft: ['#ff7f50', '#3d5a80', '#b5179e', '#2e7d4f', '#6b4226', '#0077b6', '#d62828', '#00bbf9', '#e76f51', '#577590', '#ef233c', '#ff8c42'][(i * 5) % 12], cheek: '#ffaaa5' };
          drawChirp(c, 1310 + (i % 8) * 74 + ((i >> 3) & 1) * 30, 840 + (i >> 3) * 100, lk, { dir: DIRS[(i * 3) % 4], moving: i % 3 === 0, key: {} });
        }
      },
    });
  }
}
