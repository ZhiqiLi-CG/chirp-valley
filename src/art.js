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
const TOP = -33, BOT = -3, BR = 13.5;
const TUFT = [[-0.55, 6.5, 2.2], [0, 9, 2.6], [0.5, 6.5, 2.2]];
const PUFF_C = [[0, -10, 8.5], [-6.5, -9, 5.5], [6.5, -9, 5.5], [-3.5, -15, 5.5], [3.5, -15.5, 5.5], [0, -5, 6.5], [-5, -4.5, 4.5], [5, -4.5, 4.5]];
function bodyPath(g) {
  g.beginPath();
  g.moveTo(0, TOP);
  g.bezierCurveTo(9, TOP, BR, -26, BR, -15);
  g.bezierCurveTo(BR, -6.5, 8, BOT, 0, BOT);
  g.bezierCurveTo(-8, BOT, -BR, -6.5, -BR, -15);
  g.bezierCurveTo(-BR, -26, -9, TOP, 0, TOP);
  g.closePath();
}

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
    const k = TILES[kind] ? kind : '__unknown';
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

  // ---------------------------------------------------------------- chirps
  const lookMemo = new Map();
  function lookColors(look) {
    const b = look.body || DEF_LOOK.body, be = look.belly || DEF_LOOK.belly, tu = look.tuft || DEF_LOOK.tuft, ch = look.cheek || DEF_LOOK.cheek;
    const key = b + '|' + be + '|' + tu + '|' + ch;
    let L = lookMemo.get(key);
    if (L) return L;
    const body = color(b, DEF_LOOK.body), belly = color(be, DEF_LOOK.belly), tuft = color(tu, DEF_LOOK.tuft), cheek = color(ch, DEF_LOOK.cheek);
    const tail = mix(body, tuft, 0.55);
    L = {
      body, belly, tuft, cheek, tail,
      bodyD: shade(body, -0.3), bodyOL: shade(body, -0.5), wing: shade(body, -0.1), wingOL: shade(body, -0.48),
      tuftOL: shade(tuft, -0.42), tailOL: shade(tail, -0.45), seed: hashStr(key),
    };
    if (lookMemo.size > 200) lookMemo.clear();
    lookMemo.set(key, L);
    return L;
  }
  function chirpFeet(ctx, side, moving, sp) {
    const l1 = moving ? Math.max(0, sp) * 2.2 : 0, l2 = moving ? Math.max(0, -sp) * 2.2 : 0;
    const sx = side && moving ? sp * 1.6 : 0;
    ctx.fillStyle = P.foot; ctx.strokeStyle = shade(P.foot, -0.45); ctx.lineWidth = 1;
    footOne(ctx, (side ? -3.5 : -5) + sx, l1, side);
    footOne(ctx, (side ? 3 : 5) - sx, l2, side);
  }
  function footOne(ctx, fx, lift, side) {
    ctx.fillRect(fx - 0.9, -6 - lift, 1.8, 4.5);
    ctx.beginPath(); ctx.ellipse(fx + (side ? 1.3 : 0), -1.3 - lift, side ? 3.2 : 2.8, 1.5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  function chirpTuft(ctx, L, side, wob) {
    ctx.save();
    ctx.translate(side ? -2 : 0, TOP + 2.5);
    ctx.rotate((side ? -0.35 : 0) + wob);
    ctx.fillStyle = L.tuft; ctx.strokeStyle = L.tuftOL; ctx.lineWidth = 1.1;
    for (let i = 0; i < TUFT.length; i++) {
      const a = TUFT[i][0], len = TUFT[i][1], wd = TUFT[i][2];
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(-wd, 0);
      ctx.quadraticCurveTo(-wd * 1.1, -len * 0.7, 0.6, -len);
      ctx.quadraticCurveTo(wd * 1.2, -len * 0.55, wd, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function chirpBody(ctx, L, dir, side) {
    bodyPath(ctx); ctx.fillStyle = L.body; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.globalAlpha = 0.35; ell(ctx, 6, -4, 15, 10, L.bodyD);
    if (dir === 'up') { ctx.globalAlpha = 0.18; ell(ctx, 0, -21, 9, 10, L.bodyD); }
    ctx.globalAlpha = 0.55; ell(ctx, -4.5, -27.5, 5, 3, '#ffffff', -0.5);
    ctx.globalAlpha = 1;
    if (dir === 'down') ell(ctx, 0, -10, 8.8, 7.4, L.belly);
    else if (side) ell(ctx, 5.8, -10, 7, 7.4, L.belly);
    ctx.restore();
    bodyPath(ctx); ctx.strokeStyle = L.bodyOL; ctx.lineWidth = 1.4; ctx.stroke();
  }
  function chirpWings(ctx, L, side, flap) {
    ctx.fillStyle = L.wing; ctx.strokeStyle = L.wingOL; ctx.lineWidth = 1.2;
    if (side) {
      ctx.beginPath(); ctx.ellipse(-2.5, -14, 6.5, 4.3, -0.3 + flap, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = rgba(L.wingOL, 0.5); ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(-6.5, -13); ctx.lineTo(-3, -12.6); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.ellipse(-12.4, -13.5, 3.4, 6, 0.32 + flap, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(12.4, -13.5, 3.4, 6, -0.32 - flap, 0, TAU); ctx.fill(); ctx.stroke();
    }
  }
  function chirpEye(ctx, ex, ey, blink) {
    if (blink) {
      ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(ex - 1.9, ey + 0.2); ctx.quadraticCurveTo(ex, ey + 1.6, ex + 1.9, ey + 0.2); ctx.stroke();
    } else {
      ell(ctx, ex, ey, 1.9, 2.4, INK);
      dot(ctx, ex + 0.65, ey - 0.95, 0.8, '#ffffff');
    }
  }
  function chirpFace(ctx, L, side, blink) {
    const beakOL = shade(P.beak, -0.4);
    if (side) {
      chirpEye(ctx, 6.4, -21.5, blink);
      ctx.globalAlpha = 0.75; ell(ctx, 8.4, -16.4, 2.4, 1.6, L.cheek); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(11.4, -20.3); ctx.quadraticCurveTo(15.2, -19.6, 16.8, -17.8); ctx.quadraticCurveTo(14.6, -16.3, 11.6, -16.3); ctx.closePath();
    } else {
      chirpEye(ctx, -4.8, -21.5, blink); chirpEye(ctx, 4.8, -21.5, blink);
      ctx.globalAlpha = 0.75; ell(ctx, -8.2, -16.8, 2.7, 1.7, L.cheek); ell(ctx, 8.2, -16.8, 2.7, 1.7, L.cheek); ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(-2.7, -18.8); ctx.quadraticCurveTo(0, -19.9, 2.7, -18.8);
      ctx.quadraticCurveTo(1.2, -16.4, 0, -15.4); ctx.quadraticCurveTo(-1.2, -16.4, -2.7, -18.8); ctx.closePath();
    }
    ctx.fillStyle = P.beak; ctx.fill(); ctx.strokeStyle = beakOL; ctx.lineWidth = 0.9; ctx.stroke();
  }
  function chirpTailSide(ctx, L, wag) {
    ctx.save(); ctx.translate(-11, -11); ctx.rotate(0.5 + wag);
    ctx.beginPath(); ctx.moveTo(1, -2.5); ctx.quadraticCurveTo(-5, -4.2, -8, -2.6); ctx.quadraticCurveTo(-6.3, 0, -8, 2.2); ctx.quadraticCurveTo(-4, 2.6, 1, 2.5); ctx.closePath();
    fillStroke(ctx, L.tail, L.tailOL, 1.1);
    ctx.restore();
  }
  function chirpTailUp(ctx, L, wag) {
    ctx.fillStyle = L.tail; ctx.strokeStyle = L.tailOL; ctx.lineWidth = 1;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 2.2, -3.2, 2.2, 3.6, s * (0.35 + wag), 0, TAU); ctx.fill(); ctx.stroke(); }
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

  function drawChirp(ctx, x, y, look, o) {
    look = look && typeof look === 'object' ? look : {};
    o = o || {};
    const L = lookColors(look);
    const dir = o.dir === 'up' || o.dir === 'left' || o.dir === 'right' ? o.dir : 'down';
    const side = dir === 'left' || dir === 'right';
    const s = +o.scale > 0 ? +o.scale : 1;
    const t = now();
    const moving = !!o.moving;
    const fr = typeof o.frame === 'number' && isFinite(o.frame) ? o.frame : t * 8;
    const sp = Math.sin((fr * Math.PI) / 2);
    const bob = moving ? -Math.abs(sp) * 1.8 : 0;
    const br = moving ? 0 : Math.sin(t * 2.4 + (L.seed % 97)) * 0.018;
    const blink = (t + (L.seed % 1000) * 0.0137 + (+o.seed || 0)) % 4.1 < 0.14;
    // own soft shadow, unless the caller just drew one at the same spot
    if (o.shadow !== false && !(lastShadow.t === t && Math.abs(lastShadow.x - x) < 2 && Math.abs(lastShadow.y - y) < 4)) {
      drawShadow(ctx, x, y, 12 * s);
    }
    ctx.save();
    try {
      ctx.translate(x, y);
      ctx.scale(dir === 'left' ? -s : s, s);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      chirpFeet(ctx, side, moving, sp);
      ctx.translate(0, bob);
      ctx.scale(1 + br, 1 - br);
      if (side) chirpTailSide(ctx, L, moving ? sp * 0.15 : Math.sin(t * 2 + L.seed) * 0.05);
      chirpTuft(ctx, L, side, moving ? sp * 0.08 : Math.sin(t * 1.7 + L.seed) * 0.04);
      chirpBody(ctx, L, dir, side);
      chirpWings(ctx, L, side, moving ? Math.abs(sp) * 0.35 : Math.sin(t * 1.5 + L.seed) * 0.04);
      if (dir === 'up') chirpTailUp(ctx, L, moving ? sp * 0.12 : 0);
      else chirpFace(ctx, L, side, blink);
    } finally { ctx.restore(); }
    if (look.outfit || look.accessory || look.hat) {
      const a = {
        x, y: y + (bob + TOP) * s, headR: 11 * s, dir, scale: s, frame: fr, moving, t,
        cx: x, cy: y + (bob - 16) * s, bodyR: BR * s, eyeY: y + (bob - 21.5) * s, neckY: y + (bob - 13) * s, bottom: y + (bob + BOT) * s, feetY: y,
      };
      wear(ctx, look.outfit, 'outfit', a);
      wear(ctx, look.accessory, 'accessory', a);
      wear(ctx, look.hat, 'hat', a);
    }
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

  // ---------------------------------------------------------------- pets (feet at 0,0, ~20 px tall)
  function petEye(ctx, x, y, blink, s) {
    if (blink) { ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 1.4 * s, y); ctx.quadraticCurveTo(x, y + 1.2 * s, x + 1.4 * s, y); ctx.stroke(); }
    else { ell(ctx, x, y, 1.4 * s, 1.8 * s, INK); dot(ctx, x + 0.5 * s, y - 0.7 * s, 0.55 * s, '#ffffff'); }
  }
  function leafEar(ctx, x, y, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(-3.4, -3, 0, -8.5); ctx.quadraticCurveTo(3.4, -3, 0, 2); ctx.closePath();
    fillStroke(ctx, '#93d48c', '#5c9c62', 1.1);
    ctx.strokeStyle = '#6fb36d'; ctx.lineWidth = 0.8; line(ctx, 0, 1, 0, -6.5);
    ctx.restore();
  }
  function petPuff(ctx, t, fr, moving, colr, blink) {
    const c = colr, ol = shade(c, -0.38), dk = shade(c, -0.14);
    const hop = moving ? Math.abs(Math.sin((fr * Math.PI) / 2)) * 2.5 : 0;
    const hover = 3.5 + Math.sin(t * 2.6) * 1.2 + hop;
    drawShadow(ctx, 0, 0, Math.max(4, 9.5 - hover * 0.35));
    ctx.translate(0, -hover);
    const wig = Math.sin(t * 3.1) * 0.1;
    leafEar(ctx, -4.2, -17.5, -0.55 + wig); leafEar(ctx, 4.2, -17.5, 0.55 - wig);
    cluster(ctx, PUFF_C, c, ol, 1.2);
    ctx.globalAlpha = 0.45; ell(ctx, 1, -3.2, 7, 2.4, dk);
    ctx.globalAlpha = 0.85; dot(ctx, -3.5, -15.5, 2.1, '#ffffff'); dot(ctx, -7, -10.5, 1.3, '#ffffff');
    ctx.globalAlpha = 1;
    petEye(ctx, -3.2, -10.5, blink, 1); petEye(ctx, 3.2, -10.5, blink, 1);
    ctx.globalAlpha = 0.8; ell(ctx, -5.8, -7.6, 2, 1.2, '#ffb3c6'); ell(ctx, 5.8, -7.6, 2, 1.2, '#ffb3c6'); ctx.globalAlpha = 1;
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-1.6, -7.6); ctx.quadraticCurveTo(-0.8, -6.5, 0, -7.4); ctx.quadraticCurveTo(0.8, -6.5, 1.6, -7.6); ctx.stroke();
  }
  function petSprout(ctx, t, fr, moving, colr, blink) {
    const c = colr, ol = shade(c, -0.42);
    const sp = Math.sin((fr * Math.PI) / 2);
    const hop = moving ? Math.abs(sp) * 2.2 : 0, sq = moving ? 0 : Math.sin(t * 3) * 0.03;
    drawShadow(ctx, 0, 0, 9);
    ctx.fillStyle = '#c4946a'; ctx.strokeStyle = '#8a6243'; ctx.lineWidth = 0.9;
    for (const s of [-1, 1]) {
      const lift = moving ? Math.max(0, s * sp) * 1.6 : 0;
      ctx.beginPath(); ctx.ellipse(s * 3.6, -1.2 - lift, 2.4, 1.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.translate(0, -hop); ctx.scale(1 + sq, 1 - sq);
    const body = () => {
      ctx.beginPath(); ctx.moveTo(0, -16);
      ctx.bezierCurveTo(6.5, -16, 9.5, -9, 9.5, -6); ctx.bezierCurveTo(9.5, -2, 5, -2, 0, -2);
      ctx.bezierCurveTo(-5, -2, -9.5, -2, -9.5, -6); ctx.bezierCurveTo(-9.5, -9, -6.5, -16, 0, -16); ctx.closePath();
    };
    body(); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.globalAlpha = 0.3; ell(ctx, 4, -3, 9, 5, shade(c, -0.3));
    ctx.globalAlpha = 0.8; ell(ctx, 0, -5, 5.5, 3, shade(c, 0.4));
    ctx.globalAlpha = 0.5; ell(ctx, -3.5, -12.5, 2.6, 1.6, '#ffffff', -0.5);
    ctx.restore();
    body(); ctx.strokeStyle = ol; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.save(); ctx.translate(0, -15.5); ctx.rotate(Math.sin(t * 2.2) * 0.18);
    ctx.strokeStyle = '#6db56a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(1, -3, 0, -6); ctx.stroke();
    for (const s of [-1, 1]) { ctx.save(); ctx.translate(0, -5.6); ctx.rotate(s * 1.05); leafShape(ctx, 6.5, 3); fillStroke(ctx, '#8fd18a', '#559a5c', 1); ctx.restore(); }
    ctx.restore();
    petEye(ctx, -3, -9, blink, 1); petEye(ctx, 3, -9, blink, 1);
    ctx.globalAlpha = 0.8; ell(ctx, -5.6, -6.5, 1.8, 1.1, '#ffb3c6'); ell(ctx, 5.6, -6.5, 1.8, 1.1, '#ffb3c6'); ctx.globalAlpha = 1;
    ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(0, -7.4, 1.2, 0.3, Math.PI - 0.3); ctx.stroke();
  }
  function petPebble(ctx, t, fr, moving, colr, blink) {
    const c = colr, ol = shade(c, -0.45), dk = shade(c, -0.2), lt = shade(c, 0.32);
    const skin = '#bcd99e', skinOL = '#6f8f5a';
    const sp = Math.sin((fr * Math.PI) / 2);
    drawShadow(ctx, 0, 0, 11.5);
    ctx.fillStyle = skin; ctx.strokeStyle = skinOL; ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      const lift = moving ? Math.max(0, s * sp) * 1.5 : 0;
      ctx.beginPath(); ctx.ellipse(s * 8, -1.8 - lift, 3, 2, s * 0.3, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.translate(0, moving ? -Math.abs(sp) * 0.8 : 0);
    const shell = () => { ctx.beginPath(); ctx.moveTo(-11, -5); ctx.bezierCurveTo(-11.5, -19, 11.5, -19, 11, -5); ctx.quadraticCurveTo(0, -2, -11, -5); ctx.closePath(); };
    shell(); ctx.fillStyle = c; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.globalAlpha = 0.45; ell(ctx, 5, -5, 9, 5, dk);
    ctx.globalAlpha = 0.5; ctx.strokeStyle = ol; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-3, -10); ctx.lineTo(3, -10.5); ctx.lineTo(6, -6); ctx.moveTo(-3, -10); ctx.lineTo(-1.5, -15); ctx.moveTo(3, -10.5); ctx.lineTo(4.5, -14.5); ctx.stroke();
    ctx.globalAlpha = 1; ell(ctx, -3.5, -14.6, 4.6, 2, '#9fd08a'); dot(ctx, -6.5, -12.8, 1, '#9fd08a'); dot(ctx, 0.8, -15.6, 0.9, '#8cc47a');
    ctx.globalAlpha = 0.7; ell(ctx, -5, -11.5, 2.6, 1.3, lt, -0.4);
    ctx.restore();
    shell(); ctx.strokeStyle = ol; ctx.lineWidth = 1.4; ctx.stroke();
    const hb = moving ? Math.sin(fr * Math.PI) * 0.5 : Math.sin(t * 1.6) * 0.4;
    ctx.beginPath(); ctx.arc(0, -5 + hb, 4.6, 0, TAU); fillStroke(ctx, skin, skinOL, 1.2);
    ctx.globalAlpha = 0.5; dot(ctx, -1.6, -7.4 + hb, 1.2, '#ffffff'); ctx.globalAlpha = 1;
    petEye(ctx, -1.8, -5.8 + hb, blink, 0.75); petEye(ctx, 1.8, -5.8 + hb, blink, 0.75);
    ctx.globalAlpha = 0.75; ell(ctx, -3.2, -3.8 + hb, 1.2, 0.7, '#ffb3c6'); ell(ctx, 3.2, -3.8 + hb, 1.2, 0.7, '#ffb3c6'); ctx.globalAlpha = 1;
    ctx.strokeStyle = INK; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.arc(0, -3.9 + hb, 0.9, 0.3, Math.PI - 0.3); ctx.stroke();
  }
  function petGeneric(ctx, t, fr, moving, colr, blink) {
    const hop = moving ? Math.abs(Math.sin((fr * Math.PI) / 2)) * 2 : 0;
    drawShadow(ctx, 0, 0, 8);
    ctx.translate(0, -hop);
    ctx.beginPath(); ctx.ellipse(0, -8, 8, 7.5, 0, 0, TAU); fillStroke(ctx, colr, shade(colr, -0.42), 1.2);
    ctx.globalAlpha = 0.5; ell(ctx, -3, -11.5, 2.2, 1.3, '#ffffff', -0.5); ctx.globalAlpha = 1;
    petEye(ctx, -2.8, -8.5, blink, 1); petEye(ctx, 2.8, -8.5, blink, 1);
  }
  const PETS = {
    puff: [petPuff, '#fbf7ff'],
    sprout: [petSprout, '#d4eeaa'],
    pebble: [petPebble, '#bfb9cf'],
  };
  function drawPet(ctx, x, y, kind, o) {
    o = o || {};
    const def = PETS[kind] || [petGeneric, '#e8d8f0'];
    const s = +o.scale > 0 ? +o.scale : 1;
    const t = now();
    const moving = !!o.moving;
    const fr = typeof o.frame === 'number' && isFinite(o.frame) ? o.frame : moving ? t * 8 : 0;
    const colr = color(o.color, def[1]);
    const blink = (t + (hashStr(kind) % 100) * 0.031) % 3.3 < 0.13;
    ctx.save();
    try {
      ctx.translate(x, y);
      ctx.scale(o.dir === 'left' ? -s : s, s);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      def[0](ctx, t, fr, moving, colr, blink);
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
    drawGlow: guard('drawGlow', drawGlow),
    hasWearable: (id) => wearables.has(String(id)),
    tileKinds: Object.keys(TILES).filter((k) => k !== '__unknown'),
    propKinds: Object.keys(PROPS).filter((k) => k !== '__unknown'),
    shade, mix, hash: hash2,
  };
  game.art = art;
  return art;
}
