// 啾啾谷 · scenery kit · painted terrain (game.kit.terrain)
// Ground without a tile grid: every pixel picks its kind from a signed-distance field of the tile map
// displaced by noise (organic, wobbly, blended borders), gets painterly low-contrast colour, then
// brush strokes, structured surfaces (cobbles, furrows, planks, tiles, carpet) and decals are added.
// Static content is baked lazily into <=512 px chunk canvases; animated water (foam, glints, ripples)
// is a cheap overlay per frame.
//
//   const ground = game.kit.terrain.bake({ w, h, kindAt(tx, ty), seed, decals: true });
//   ground.draw(ctx, view)       // view = {x,y,w,h} world rect
//   ground.invalidate(tx, ty)    // tile changed: re-reads kindAt and re-paints around it
//   ground.kindAt(px, py)        // the kind actually painted at a world point (borders wobble)
//   ground.prebake(n?)           // bake up to n chunks now (all if omitted)
//   ground.dispose()             // free the chunk canvases

// natural groups (blend organically)
const GREEN = 1, LIQUID = 2, PATH = 3, SAND = 4, PLAZA = 5, SOIL = 6, DIRT = 7, STONE = 8, NG = 9;
// crisp man-made floors (straight edges, drawn on top)
const DECK = 1, PLANK = 2, TILEF = 3, CHECKER = 4, CARPET = 5, VOID = 9;

const KIND = {
  grass: [GREEN, 0, 0], meadow: [GREEN, 1, 0], water: [LIQUID, 0, 0], deep: [LIQUID, 1, 0],
  path: [PATH, 0, 0], sand: [SAND, 0, 0], plaza: [PLAZA, 0, 0], soil: [SOIL, 0, 0], soilWet: [SOIL, 1, 0],
  dirt: [DIRT, 0, 0], stone: [STONE, 0, 0],
  deck: [0, 0, DECK], plank: [0, 0, PLANK], tile: [0, 0, TILEF], checker: [0, 0, CHECKER], carpet: [0, 0, CARPET],
  void: [0, 0, VOID],
};
const ALIAS = {
  grass2: 'grass', lawn: 'grass', flowers: 'meadow', field: 'meadow', road: 'path', trail: 'path',
  cobble: 'plaza', cobblestone: 'plaza', square: 'plaza', pavement: 'plaza', beach: 'sand',
  sea: 'deep', ocean: 'deep', lake: 'water', pond: 'water', river: 'water', shallow: 'water',
  wetSoil: 'soilWet', soil_wet: 'soilWet', soilwet: 'soilWet', tilled: 'soil', farmland: 'soil',
  mud: 'dirt', earth: 'dirt', gravel: 'stone', rock: 'stone', cave: 'stone',
  wood: 'plank', floor: 'plank', parquet: 'plank', bridge: 'deck', dock: 'deck', pier: 'deck',
  tiles: 'tile', kitchen: 'tile', rug: 'carpet', mat: 'carpet', none: 'void', empty: 'void', wall: 'void',
};
const GROUP_NAME = ['void', 'grass', 'water', 'path', 'sand', 'plaza', 'soil', 'dirt', 'stone'];
const CRISP_NAME = ['', 'deck', 'plank', 'tile', 'checker', 'carpet', '', '', '', 'void'];

// border behaviour per group: bias (who creeps over whom) and wobble amplitude, in tiles
const BIAS = [0, 0.07, -0.02, 0, 0, 0.02, -0.03, 0, 0.03];
const AMP = [0, 0.16, 0.12, 0.09, 0.15, 0.06, 0.05, 0.13, 0.15];
// extra broad meander, relative to AMP (natural shores meander, man-made plaza/soil edges stay calm)
const AMPL = [0, 1.1, 1.8, 0.6, 1.4, 0.2, 0, 1, 1.3];

const CW = 256;            // chunk size, world px (canvas = CW * res <= 512)
const MAX_CHUNKS = 56;     // global LRU cap
const allChunks = [];
let frameNo = 0;

// ---------------------------------------------------------------- small helpers
const sm = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
function hashI(a, b, c) {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
let rs = 1;
function seedRng(a, b, c) { rs = (Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(c | 0, 83492791)) | 0; rnd(); }
function rnd() {
  rs = (rs + 0x6D2B79F5) | 0;
  let t = Math.imul(rs ^ (rs >>> 15), 1 | rs);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function makeTable(seed) {
  const tab = new Float32Array(65536);
  let s = (Math.imul(seed | 0, 2654435761) ^ 0x9e3779b9) >>> 0 || 1;
  for (let i = 0; i < 65536; i++) {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    tab[i] = s / 4294967296;
  }
  return tab;
}

// shared scratch for the per-pixel base layer
let tmpCanvas = null, tmpCtx = null, tmpImg = null;
function scratch(w, h) {
  if (!tmpCanvas) { tmpCanvas = document.createElement('canvas'); tmpCtx = tmpCanvas.getContext('2d'); }
  if (tmpCanvas.width < w || tmpCanvas.height < h) { tmpCanvas.width = Math.max(w, tmpCanvas.width); tmpCanvas.height = Math.max(h, tmpCanvas.height); }
  if (!tmpImg || tmpImg.width !== w || tmpImg.height !== h) tmpImg = tmpCtx.createImageData(w, h);
  return tmpImg;
}

// palettes (r,g,b)
const G_M = [134, 198, 96], G_L = [156, 214, 112], G_D = [110, 176, 82];
const M_M = [114, 182, 76], M_L = [138, 200, 90], M_D = [86, 152, 62];
const P_M = [236, 217, 168], P_L = [245, 231, 190], P_D = [222, 199, 148];
const D_M = [201, 162, 116], D_L = [214, 180, 134], D_D = [182, 142, 98];
const S_M = [243, 225, 174], S_L = [250, 239, 203], S_D = [232, 209, 154];
const PZ_M = [188, 174, 150], PZ_L = [198, 186, 162], PZ_D = [172, 158, 134];
const SO_M = [140, 94, 62], SO_L = [154, 108, 72], SO_D = [122, 80, 52];
const ST_M = [176, 174, 167], ST_L = [193, 191, 182], ST_D = [156, 155, 151];
const WSTOP = [-0.3, 170, 231, 226, 0.45, 122, 209, 227, 1.3, 96, 186, 223, 2.6, 72, 158, 208, 4.2, 54, 128, 187, 6.2, 42, 104, 166];

let CR = 0, CG = 0, CB = 0;
let LAT = null;   // shared lattice scratch
function pal(A, B, C, t1, t2) {
  const r = A[0] + (B[0] - A[0]) * t1, g = A[1] + (B[1] - A[1]) * t1, b = A[2] + (B[2] - A[2]) * t1;
  CR = r + (C[0] - r) * t2; CG = g + (C[1] - g) * t2; CB = b + (C[2] - b) * t2;
}
function mixTo(r, g, b, t) { CR += (r - CR) * t; CG += (g - CG) * t; CB += (b - CB) * t; }
function darken(f, blue) { CR *= 1 - f; CG *= 1 - f * 0.92; CB *= 1 - f * (blue || 0.7); }

// ---------------------------------------------------------------- bake
function bake(game, opts) {
  const T = game.TILE || 32, INV = 1 / T;
  const W = Math.max(1, opts.w | 0), H = Math.max(1, opts.h | 0), N = W * H;
  const seed = (opts.seed | 0) || 1;
  const decalsOn = opts.decals !== false;
  const kindAtFn = typeof opts.kindAt === 'function' ? opts.kindAt : () => 'grass';
  const tab = makeTable(seed);
  const PW = W * T, PH = H * T;

  function vn(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
    const a = tab[x0 + y0], b = tab[x1 + y0], c = tab[x0 + y1], d = tab[x1 + y1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  // jittered Voronoi: VE = distance to the nearest plate edge (px), VID = plate hash, VX/VY = offset from its centre
  let VE = 0, VID = 0, VX = 0, VY = 0, VD = 0;
  function voro(x, y, cell) {
    const fx = x / cell, fy = y / cell, ix = Math.floor(fx), iy = Math.floor(fy);
    let d1 = 99, d2 = 99, id = 0, bx = 0, by = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const cx = ix + i, cy = iy + j;
      const h1 = tab[(cx & 255) + ((cy & 255) << 8)], h2 = tab[((cx + 97) & 255) + (((cy + 31) & 255) << 8)];
      const dx = fx - (cx + 0.12 + h1 * 0.76), dy = fy - (cy + 0.12 + h2 * 0.76), d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = h1 * 0.6 + h2 * 0.4; bx = dx; by = dy; } else if (d < d2) d2 = d;
    }
    const r1 = Math.sqrt(d1);
    VE = (Math.sqrt(d2) - r1) * cell * 0.5; VID = id; VX = bx; VY = by; VD = r1;
  }
  const OX = [], OY = [];
  for (let g = 0; g < NG; g++) { OX.push(13.7 * g + 3.1); OY.push(29.3 * g + 7.9); }
  // border displacement: a broad meander (breaks up straight tile runs) + wobble + fine scallops
  function wob(g, x, y) {
    return (vn(x * 0.047 + OX[g], y * 0.047 + OY[g]) - 0.5) * 0.68 + (vn(x * 0.16 + OY[g], y * 0.16 + OX[g]) - 0.5) * 0.32
      + (vn(x * 0.015 + OY[g] * 2, y * 0.015 + OX[g] * 2) - 0.5) * AMPL[g];
  }

  // ---- tile data
  const grp = new Uint8Array(N), sub = new Uint8Array(N), crisp = new Uint8Array(N);
  const names = new Array(N);
  function readTile(i, tx, ty) {
    let k;
    try { k = kindAtFn(tx, ty); } catch (e) { k = 'grass'; }
    if (k == null || k === '') k = 'void';
    let d = KIND[k];
    if (!d && ALIAS[k]) d = KIND[ALIAS[k]];
    if (!d) d = KIND.grass;
    grp[i] = d[0]; sub[i] = d[1]; crisp[i] = d[2]; names[i] = k;
  }
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) readTile(ty * W + tx, tx, ty);

  const SDF = new Array(NG).fill(null), SUBSDF = new Array(NG).fill(null);
  let DEPTH = null;
  const cand = new Uint8Array(N * 6), candN = new Uint8Array(N);
  const dA = new Float32Array(N), dB = new Float32Array(N), mask = new Uint8Array(N);

  function chamfer(out) {
    const D2 = 1.41421356;
    for (let i = 0; i < N; i++) out[i] = mask[i] ? 0 : 99;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; let v = out[i]; if (v === 0) continue;
      if (x > 0 && out[i - 1] + 1 < v) v = out[i - 1] + 1;
      if (y > 0) {
        if (out[i - W] + 1 < v) v = out[i - W] + 1;
        if (x > 0 && out[i - W - 1] + D2 < v) v = out[i - W - 1] + D2;
        if (x < W - 1 && out[i - W + 1] + D2 < v) v = out[i - W + 1] + D2;
      }
      out[i] = v;
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x; let v = out[i]; if (v === 0) continue;
      if (x < W - 1 && out[i + 1] + 1 < v) v = out[i + 1] + 1;
      if (y < H - 1) {
        if (out[i + W] + 1 < v) v = out[i + W] + 1;
        if (x < W - 1 && out[i + W + 1] + D2 < v) v = out[i + W + 1] + D2;
        if (x > 0 && out[i + W - 1] + D2 < v) v = out[i + W - 1] + D2;
      }
      out[i] = v;
    }
  }
  // signed distance in tiles, + inside; "neutral" cells (crisp/void or other groups for sub-kinds) are transparent
  function sdfFor(isIn, isOut, arr) {
    for (let i = 0; i < N; i++) mask[i] = isIn(i) ? 1 : 0;
    chamfer(dA);
    for (let i = 0; i < N; i++) mask[i] = isOut(i) ? 1 : 0;
    chamfer(dB);
    for (let i = 0; i < N; i++) {
      let s;
      if (isIn(i)) s = dB[i] - 0.5;
      else if (isOut(i)) s = 0.5 - dA[i];
      else s = (dB[i] - dA[i]) * 0.5;
      arr[i] = s > 6 ? 6 : s < -6 ? -6 : s;
    }
    return arr;
  }
  function rebuildFields() {
    const present = new Uint8Array(NG), subPresent = new Uint8Array(NG);
    for (let i = 0; i < N; i++) { present[grp[i]] = 1; if (sub[i]) subPresent[grp[i]] = 1; }
    for (let g = 1; g < NG; g++) {
      if (!present[g]) { SDF[g] = null; SUBSDF[g] = null; continue; }
      SDF[g] = sdfFor((i) => grp[i] === g, (i) => grp[i] !== 0 && grp[i] !== g, SDF[g] || new Float32Array(N));
      SUBSDF[g] = subPresent[g] ? sdfFor((i) => grp[i] === g && sub[i] === 1, (i) => grp[i] === g && sub[i] === 0, SUBSDF[g] || new Float32Array(N)) : null;
    }
    // depth: liquid sdf, softened (box blur twice) so the colour gradient has no octagonal creases
    if (SDF[LIQUID]) {
      DEPTH = DEPTH || new Float32Array(N);
      const src = SDF[LIQUID];
      for (let pass = 0; pass < 2; pass++) {
        const from = pass === 0 ? src : DEPTH, to = pass === 0 ? dA : DEPTH;
        const tmp = pass === 0 ? dA : dB;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          let s = 0, c = 0;
          for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; s += from[yy * W + xx]; c++; } }
          tmp[y * W + x] = s / c;
        }
        if (pass === 0) for (let i = 0; i < N; i++) dB[i] = dA[i];
        else for (let i = 0; i < N; i++) DEPTH[i] = dB[i];
        void to;
      }
      // keep the shore exactly where the sharp field puts it
      for (let i = 0; i < N; i++) DEPTH[i] = Math.max(DEPTH[i], src[i] * 0.6);
    } else DEPTH = null;
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) buildCand(tx, ty);
    findRosettes();
  }
  // a big enough plaza gets a ring rosette around its innermost point
  const ROS = [];
  function findRosettes() {
    ROS.length = 0;
    const P = SDF[PLAZA]; if (!P) return;
    const seen = new Uint8Array(N), stack = [];
    for (let i0 = 0; i0 < N; i0++) {
      if (seen[i0] || grp[i0] !== PLAZA) continue;
      let best = -1, sx = 0, sy = 0, sn = 0, count = 0;
      stack.length = 0; stack.push(i0); seen[i0] = 1;
      const cells = [];
      while (stack.length) {
        const i = stack.pop(); cells.push(i); count++;
        const x = i % W, y = (i / W) | 0;
        if (P[i] > best + 1e-4) best = P[i];
        if (x > 0 && !seen[i - 1] && grp[i - 1] === PLAZA) { seen[i - 1] = 1; stack.push(i - 1); }
        if (x < W - 1 && !seen[i + 1] && grp[i + 1] === PLAZA) { seen[i + 1] = 1; stack.push(i + 1); }
        if (y > 0 && !seen[i - W] && grp[i - W] === PLAZA) { seen[i - W] = 1; stack.push(i - W); }
        if (y < H - 1 && !seen[i + W] && grp[i + W] === PLAZA) { seen[i + W] = 1; stack.push(i + W); }
      }
      if (count < 16 || best < 1.9) continue;
      for (const i of cells) if (P[i] >= best - 1e-4) { sx += (i % W) + 0.5; sy += ((i / W) | 0) + 0.5; sn++; }
      const R = Math.min(best - 0.45, 3.3) * T;
      ROS.push(sx / sn * T, sy / sn * T, R);
    }
  }
  function buildCand(tx, ty) {
    const i = ty * W + tx; let n = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = ty + dy < 0 ? 0 : ty + dy >= H ? H - 1 : ty + dy;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = tx + dx < 0 ? 0 : tx + dx >= W ? W - 1 : tx + dx;
        const g = grp[yy * W + xx]; if (!g) continue;
        let dup = false; for (let k = 0; k < n; k++) if (cand[i * 6 + k] === g) { dup = true; break; }
        if (!dup && n < 6) cand[i * 6 + n++] = g;
      }
    }
    candN[i] = n;
  }
  rebuildFields();

  // ---- field sampling
  const S = { g: 0, g2: 0, m: 9, lw: -9, best: 0 };
  let BA = 0, BB = 0, BC = 0, BD = 0, BU = 0, BV = 0;
  function bil(arr) { const a = arr[BA], b = arr[BB], c = arr[BC], d = arr[BD]; return a + (b - a) * BU + (c - a) * BV + (a - b - c + d) * BU * BV; }
  function sample(x, y) {
    let tx = Math.floor(x * INV), ty = Math.floor(y * INV);
    if (tx < 0) tx = 0; else if (tx >= W) tx = W - 1;
    if (ty < 0) ty = 0; else if (ty >= H) ty = H - 1;
    const ci = ty * W + tx, n = candN[ci];
    S.g2 = 0; S.m = 9; S.lw = -9;
    if (n === 0 || crisp[ci] === VOID) { S.g = 0; return S; }
    const fx = x * INV - 0.5, fy = y * INV - 0.5;
    const ix = Math.floor(fx), iy = Math.floor(fy);
    BU = fx - ix; BV = fy - iy;
    const ax = ix < 0 ? 0 : ix >= W ? W - 1 : ix, bx = ix + 1 < 0 ? 0 : ix + 1 >= W ? W - 1 : ix + 1;
    const ay = (iy < 0 ? 0 : iy >= H ? H - 1 : iy) * W, by = (iy + 1 < 0 ? 0 : iy + 1 >= H ? H - 1 : iy + 1) * W;
    BA = ay + ax; BB = ay + bx; BC = by + ax; BD = by + bx;
    if (n === 1) { const g = cand[ci * 6]; S.g = g; if (g === LIQUID) S.lw = 9; return S; }
    let best = -1e9, sec = -1e9, bg = 0, sg = 0, lq = -1e9;
    for (let k = 0; k < n; k++) {
      const g = cand[ci * 6 + k];
      const v = bil(SDF[g]) + BIAS[g] + AMP[g] * 2 * wob(g, x, y);
      if (g === LIQUID) lq = v;
      if (v > best) { sec = best; sg = bg; best = v; bg = g; } else if (v > sec) { sec = v; sg = g; }
    }
    S.g = bg; S.g2 = sg; S.m = best - sec;
    if (lq > -1e8) S.lw = bg === LIQUID ? best - sec : lq - best;
    return S;
  }
  const lushAt = (x, y) => SUBSDF[GREEN] ? sm(-0.45, 0.45, bil(SUBSDF[GREEN]) + (vn(x * 0.05 + 40, y * 0.05 + 40) - 0.5) * 0.7) : 0;
  // watered plots: soft rounded squares, one per watered tile (gameplay is per tile)
  function wetAt(x, y) {
    if (!SUBSDF[SOIL]) return 0;
    const tx = Math.floor(x * INV), ty = Math.floor(y * INV);
    let best = 0;
    const jit = (vn(x * 0.21 + 60, y * 0.21) - 0.5) * 2.4;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = tx + dx, yy = ty + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const i = yy * W + xx;
      if (grp[i] !== SOIL || sub[i] !== 1) continue;
      const qx = Math.abs(x - (xx * T + T / 2)) - (T / 2 - 5), qy = Math.abs(y - (yy * T + T / 2)) - (T / 2 - 5);
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 5 + jit;
      const v = 1 - sm(-2.5, 2.5, d);
      if (v > best) best = v;
    }
    return best;
  }
  function depthAt(x, y) {
    let d = DEPTH ? bil(DEPTH) : 1;
    if (d > 3.2) d = 3.2 + (d - 3.2) * 0.25;
    if (SUBSDF[LIQUID]) d += 2.4 * sm(-0.7, 1.1, bil(SUBSDF[LIQUID]));
    return d;
  }

  // ---- colour of a natural group at a point (writes CR,CG,CB). Must be called right after sample().
  // smooth fields for the current pixel, interpolated from a 4 px lattice by paintRect
  let F1 = 0.5, F2 = 0.5, FL = 0.5, GK = 4;
  // groups whose colour is smooth enough to be shared by a 2x2 block inside a single-kind area
  const REUSE = [0, 1, 1, 1, 1, 1, 1, 1, 0];
  let RB0 = null, RB1 = null;
  function shade(g, g2, m, x, y) {
    const n1 = F1, n2 = F2;
    const wx = x + (n1 - 0.5) * 30, wy = y + (n1 - 0.5) * 22;
    let t1, t2, k = 4;
    switch (g) {
      case GREEN: {
        t1 = sm(0.22, 0.78, n1); t2 = sm(0.42, 0.95, n2) * 0.55;
        pal(G_M, G_L, G_D, t1, t2);
        const lush = SUBSDF[GREEN] ? sm(-0.45, 0.45, bil(SUBSDF[GREEN]) + (FL - 0.5) * 0.7) : 0;
        if (lush > 0) {
          const r = CR, gg = CG, b = CB;
          pal(M_M, M_L, M_D, t1, sm(0.4, 0.92, n2) * 0.72);
          CR = r + (CR - r) * lush; CG = gg + (CG - gg) * lush; CB = b + (CB - b) * lush;
        }
        k = 5;
        if (g2 && m < 0.14) {
          const f = 1 - m / 0.14;
          if (g2 === LIQUID) { mixTo(96, 128, 70, f * 0.55); }
          else darken(f * f * 0.17, 0.5);
        }
        break;
      }
      case LIQUID: {
        let d = depthAt(x, y) + (n2 - 0.5) * 0.36;
        let i = 0;
        while (i < WSTOP.length - 8 && d > WSTOP[i + 4]) i += 4;
        const t = sm(WSTOP[i], WSTOP[i + 4], d) * 0.85 + Math.max(0, Math.min(1, (d - WSTOP[i]) / (WSTOP[i + 4] - WSTOP[i]))) * 0.15;
        CR = WSTOP[i + 1] + (WSTOP[i + 5] - WSTOP[i + 1]) * t;
        CG = WSTOP[i + 2] + (WSTOP[i + 6] - WSTOP[i + 2]) * t;
        CB = WSTOP[i + 3] + (WSTOP[i + 7] - WSTOP[i + 3]) * t;
        const p = (n1 - 0.5) * 0.07; CR *= 1 + p; CG *= 1 + p; CB *= 1 + p * 0.6;
        // static caustic mottling in the shallows
        const sh = 1 - sm(0.1, 1.6, d);
        if (sh > 0) { const c = sm(0.62, 0.9, vn(wx * 0.11 + 5, wy * 0.11 + 9)); mixTo(214, 246, 240, sh * c * 0.22); }
        if (g2 === GREEN && m < 0.7) mixTo(88, 150, 120, (1 - m / 0.7) * 0.42);
        else if (g2 && g2 !== LIQUID && m < 0.18) mixTo(200, 236, 222, (1 - m / 0.18) * 0.4);
        k = 2;
        break;
      }
      case PATH:
        t1 = sm(0.25, 0.75, n1); t2 = sm(0.48, 0.85, n2) * 0.85;
        pal(P_M, P_L, P_D, t1, t2); k = 5;
        break;
      case DIRT:
        t1 = sm(0.25, 0.75, n1); t2 = sm(0.45, 0.85, n2) * 0.9;
        pal(D_M, D_L, D_D, t1, t2); k = 6;
        break;
      case SAND: {
        t1 = sm(0.2, 0.8, n1); t2 = sm(0.5, 0.88, n2) * 0.75;
        pal(S_M, S_L, S_D, t1, t2); k = 4;
        if (g2 === LIQUID && m < 0.9) {
          const w = 1 - sm(0, 0.9, m);
          mixTo(214, 187, 132, w * 0.85);
          if (m < 0.07) mixTo(196, 166, 114, (1 - m / 0.07) * 0.6);
        }
        break;
      }
      case PLAZA:
        t1 = sm(0.25, 0.75, n1); t2 = sm(0.45, 0.85, n2);
        pal(PZ_M, PZ_L, PZ_D, t1, t2); k = 5;
        break;
      case SOIL: {
        t1 = sm(0.25, 0.75, n1); t2 = sm(0.45, 0.85, n2) * 0.8;
        pal(SO_M, SO_L, SO_D, t1, t2); k = 5;
        const w = wetAt(x, y);
        if (w > 0) { mixTo(96, 62, 46, w * 0.82); CB += w * 4; }
        if (g2 && g2 !== SOIL && m < 0.2) darken((1 - m / 0.2) * 0.22, 0.8);
        break;
      }
      case STONE: {
        // rock plates: isolines of a noise field are the cracks, plates alternate tone, lit lip below a crack
        t1 = sm(0.25, 0.75, n1); t2 = sm(0.45, 0.85, n2) * 0.8;
        pal(ST_M, ST_L, ST_D, t1, t2); k = 5;
        // angular rock plates (jittered Voronoi), each with its own tone, a dark crack and a bevel:
        // edges facing the top-left light are lit, the others shaded
        voro(x + (n1 - 0.5) * 10, y + (n2 - 0.5) * 8, 17);
        const pf = (VID - 0.5) * 0.11; CR *= 1 + pf; CG *= 1 + pf; CB *= 1 + pf * 0.85;
        if (VE < 0.85) darken(0.34 * (1 - VE / 0.85 * 0.5), 0.6);
        else if (VE < 3) { const f = 1 - (VE - 0.85) / 2.15; if (VX + VY < 0) mixTo(246, 244, 236, f * 0.2); else darken(f * 0.13, 0.6); }
        darken(VD * 0.05, 0.6);
        const n4 = vn(x * 0.14 + 9.1, y * 0.14 + 2.7), a4 = n4 > 0.5 ? n4 - 0.5 : 0.5 - n4;
        if (a4 < 0.01 && VE > 3) darken((1 - a4 / 0.01) * 0.1, 0.6);
        if (g2 && m < 0.12) darken((1 - m / 0.12) * 0.16, 0.6);
        break;
      }
      default:
        CR = 140; CG = 196; CB = 100;
    }
    // soft shadow where a raised grass edge overhangs a flat surface
    if (g !== GREEN && g !== LIQUID && g2 === GREEN && m < 0.42) { const f = 1 - m / 0.42; darken(f * f * 0.16, 0.55); }
    GK = k;   // grain strength; the pixel loop adds per-pixel grain
  }

  // ---------------------------------------------------------------- chunks
  const NCX = Math.ceil(PW / CW), NCY = Math.ceil(PH / CW);
  const chunks = new Array(NCX * NCY).fill(null);
  let res = 2;
  const stats = { bakes: 0, bakeMs: 0, lastBakeMs: 0, drawMs: 0, pixMs: 0, putMs: 0, natMs: 0, crispMs: 0, ovMs: 0 };

  function getChunk(cx, cy) {
    let c = chunks[cy * NCX + cx];
    if (!c) {
      c = { cx, cy, x0: cx * CW, y0: cy * CW, w: Math.min(CW, PW - cx * CW), h: Math.min(CW, PH - cy * CW), canvas: null, ctx: null, res: 0, baked: false, prog: -1, used: 0, foam: [], glint: [], ring: [], dirty: null, owner: api };
      chunks[cy * NCX + cx] = c;
    }
    return c;
  }
  function evict() {
    if (allChunks.length <= MAX_CHUNKS) return;
    allChunks.sort((a, b) => a.used - b.used);
    while (allChunks.length > MAX_CHUNKS && allChunks[0].used < frameNo) {
      const c = allChunks.shift();
      if (c.canvas) { c.canvas.width = 0; c.canvas.height = 0; }
      c.canvas = null; c.ctx = null; c.baked = false; c.prog = -1; c.foam = []; c.glint = []; c.ring = []; c.dirty = null;
    }
  }
  // a chunk is painted in horizontal strips: all at once when it is on screen, one strip per idle frame
  // when it is only near the view (so walking never stalls on a whole chunk)
  const STRIP = 64;
  function startChunk(c) {
    if (!c.canvas) { c.canvas = document.createElement('canvas'); allChunks.push(c); }
    c.res = res;
    c.canvas.width = Math.max(1, Math.ceil(c.w * res)); c.canvas.height = Math.max(1, Math.ceil(c.h * res));
    c.ctx = c.canvas.getContext('2d');
    c.prog = 0; c.baked = false; c.dirty = null; c.t = 0;
  }
  function stepChunk(c) {
    const t0 = performance.now();
    if (c.prog < 0 || c.res !== res || !c.canvas) startChunk(c);
    const y = c.y0 + c.prog * STRIP, h = Math.min(STRIP, c.y0 + c.h - y);
    paintRect(c, c.x0, y, c.w, h, false);
    c.prog++;
    if (c.prog * STRIP >= c.h) { buildOverlay(c); c.baked = true; c.dirty = null; stats.bakes++; }
    c.t += performance.now() - t0;
    if (c.baked) { stats.bakeMs += c.t; stats.lastBakeMs = c.t; }
  }
  function bakeChunk(c) { if (c.res !== res) c.prog = -1; do stepChunk(c); while (!c.baked); }

  // paint the world rect (x0,y0,w,h) of chunk c
  function paintRect(c, x0, y0, w, h, clip) {
    const cx = c.ctx;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.imageSmoothingEnabled = true;
    const r = c.res;
    if (clip) cx.clearRect((x0 - c.x0) * r, (y0 - c.y0) * r, w * r, h * r);
    // 1) per-pixel base at 1 world px, upscaled smoothly
    const tA = performance.now();
    const bw = w + 2, bh = h + 2;
    const img = scratch(bw, bh), d = img.data;
    // lattice of the low-frequency fields (patches, warped patches, lushness noise, light)
    const GS = 4, gw = Math.ceil(bw / GS) + 2, gh = Math.ceil(bh / GS) + 2;
    if (!LAT || LAT.length < gw * gh * 4) LAT = new Float32Array(gw * gh * 4);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const x = x0 - 1 + gx * GS, y = y0 - 1 + gy * GS, q = (gy * gw + gx) * 4;
      const n1 = vn(x * 0.0105 + 11.3, y * 0.0105 + 7.7);
      LAT[q] = n1;
      LAT[q + 1] = vn((x + (n1 - 0.5) * 30) * 0.036 + 51.1, (y + (n1 - 0.5) * 22) * 0.036 + 23.9);
      LAT[q + 2] = vn(x * 0.05 + 40, y * 0.05 + 40);
      LAT[q + 3] = 0.955 + 0.09 * vn(x * 0.0042 + 3.1, y * 0.0042 + 9.4);
    }
    // per-row buffers of the pre-grain colour: r,g,b,grain,light + the interior group (0 = not shareable)
    if (!RB0 || RB0.length < bw * 6) { RB0 = new Float32Array(bw * 6); RB1 = new Float32Array(bw * 6); }
    let above = RB0, cur = RB1;
    let p = 0;
    for (let j = 0; j < bh; j++) {
      const py = y0 - 1 + j + 0.5;
      const fy = (j + 0.5) / GS, gy = fy | 0, v = fy - gy, row0 = gy * gw, row1 = row0 + gw;
      let tyI = Math.floor(py * INV); if (tyI < 0) tyI = 0; else if (tyI >= H) tyI = H - 1;
      const rowT = tyI * W, oddRow = j & 1;
      { const t = above; above = cur; cur = t; }
      for (let i = 0; i < bw; i++, p += 4) {
        const px = x0 - 1 + i + 0.5;
        let txI = Math.floor(px * INV); if (txI < 0) txI = 0; else if (txI >= W) txI = W - 1;
        const ciT = rowT + txI, o6 = i * 6;
        // inside a single-kind area: share the colour of the block's first pixel, keep per-pixel grain
        if (candN[ciT] === 1 && crisp[ciT] !== VOID) {
          const gI = cand[ciT * 6];
          let src = null, so = 0;
          if (REUSE[gI]) {
            if (oddRow && above[o6 + 5] === gI) { src = above; so = o6; }
            else if ((i & 1) && i > 0 && cur[o6 - 1] === gI) { src = cur; so = o6 - 6; }
          }
          if (src) {
            const gr = (tab[(((px | 0) * 3 + 17) & 255) + ((((py | 0) * 5 + 29) & 255) << 8)] - 0.5) * src[so + 3], lf = src[so + 4];
            d[p] = (src[so] + gr) * lf; d[p + 1] = (src[so + 1] + gr) * lf; d[p + 2] = (src[so + 2] + gr * 0.8) * lf; d[p + 3] = 255;
            cur[o6] = src[so]; cur[o6 + 1] = src[so + 1]; cur[o6 + 2] = src[so + 2]; cur[o6 + 3] = src[so + 3]; cur[o6 + 4] = lf; cur[o6 + 5] = 0;
            continue;
          }
        }
        const fx = (i + 0.5) / GS, gx = fx | 0, u = fx - gx;
        const qa = (row0 + gx) * 4, qb = qa + 4, qc = (row1 + gx) * 4, qd = qc + 4;
        const w00 = (1 - u) * (1 - v), w10 = u * (1 - v), w01 = (1 - u) * v, w11 = u * v;
        F1 = LAT[qa] * w00 + LAT[qb] * w10 + LAT[qc] * w01 + LAT[qd] * w11;
        F2 = LAT[qa + 1] * w00 + LAT[qb + 1] * w10 + LAT[qc + 1] * w01 + LAT[qd + 1] * w11;
        FL = LAT[qa + 2] * w00 + LAT[qb + 2] * w10 + LAT[qc + 2] * w01 + LAT[qd + 2] * w11;
        const lf = LAT[qa + 3] * w00 + LAT[qb + 3] * w10 + LAT[qc + 3] * w01 + LAT[qd + 3] * w11;
        const s = sample(px, py);
        const g = s.g;
        if (!g) { d[p] = 0; d[p + 1] = 0; d[p + 2] = 0; d[p + 3] = 0; cur[o6 + 5] = 0; continue; }
        const g2 = s.g2, m = s.m;
        shade(g, g2, m, px, py);
        const k = GK;
        if (g2 && m < 0.07) {
          const r1 = CR, g1 = CG, b1 = CB, f = 0.5 - 0.5 * m / 0.07;
          shade(g2, g, 0, px, py);
          CR = r1 + (CR - r1) * f; CG = g1 + (CG - g1) * f; CB = b1 + (CB - b1) * f;
        }
        cur[o6] = CR; cur[o6 + 1] = CG; cur[o6 + 2] = CB; cur[o6 + 3] = k; cur[o6 + 4] = lf;
        cur[o6 + 5] = candN[ciT] === 1 && !g2 && REUSE[g] ? g : 0;
        const gr = (tab[(((px | 0) * 3 + 17) & 255) + ((((py | 0) * 5 + 29) & 255) << 8)] - 0.5) * k;
        d[p] = (CR + gr) * lf; d[p + 1] = (CG + gr) * lf; d[p + 2] = (CB + gr * 0.8) * lf; d[p + 3] = 255;
      }
    }
    const tB = performance.now();
    tmpCtx.putImageData(img, 0, 0);
    cx.save();
    cx.beginPath(); cx.rect((x0 - c.x0) * r, (y0 - c.y0) * r, w * r, h * r); cx.clip();
    cx.drawImage(tmpCanvas, 1, 1, w, h, (x0 - c.x0) * r, (y0 - c.y0) * r, w * r, h * r);
    // 2) vector layers in world coordinates
    cx.setTransform(r, 0, 0, r, -c.x0 * r, -c.y0 * r);
    const tx0 = Math.max(0, Math.floor(x0 * INV) - 1), ty0 = Math.max(0, Math.floor(y0 * INV) - 1);
    const tx1 = Math.min(W - 1, Math.floor((x0 + w - 1) * INV) + 1), ty1 = Math.min(H - 1, Math.floor((y0 + h - 1) * INV) + 1);
    const tC = performance.now();
    paintNatural(cx, tx0, ty0, tx1, ty1);
    const tD = performance.now();
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) if (crisp[ty * W + tx] === VOID) cx.clearRect(tx * T, ty * T, T, T);
    paintCrisp(cx, tx0, ty0, tx1, ty1);
    cx.restore();
    const tE = performance.now();
    stats.pixMs += tB - tA; stats.putMs += tC - tB; stats.natMs += tD - tC; stats.crispMs += tE - tD;
  }

  // ---------------------------------------------------------------- batched strokes
  const BK = [], BKmap = new Map();
  function bk(ord, type, style, lw) {
    const key = ord * 1000 + (lw || 1) * 10 + type + style;
    let b = BKmap.get(key);
    if (!b) { b = { ord, type, style, lw: lw || 1, data: [] }; BKmap.set(key, b); BK.push(b); }
    return b.data;
  }
  const TAU = Math.PI * 2;
  function flush(c) {
    BK.sort((a, b) => a.ord - b.ord);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const b of BK) {
      const a = b.data; if (!a.length) continue;
      c.beginPath();
      switch (b.type) {
        case 'E': for (let i = 0; i < a.length; i += 5) { const x = a[i], y = a[i + 1], rx = a[i + 2], ry = a[i + 3], ro = a[i + 4]; c.moveTo(x + rx * Math.cos(ro), y + rx * Math.sin(ro)); c.ellipse(x, y, rx, ry, ro, 0, TAU); } c.fillStyle = b.style; c.fill(); break;
        case 'C': for (let i = 0; i < a.length; i += 3) { c.moveTo(a[i] + a[i + 2], a[i + 1]); c.arc(a[i], a[i + 1], a[i + 2], 0, TAU); } c.fillStyle = b.style; c.fill(); break;
        case 'Q': for (let i = 0; i < a.length; i += 6) { c.moveTo(a[i], a[i + 1]); c.quadraticCurveTo(a[i + 2], a[i + 3], a[i + 4], a[i + 5]); } c.strokeStyle = b.style; c.lineWidth = b.lw; c.stroke(); break;
        case 'L': for (let i = 0; i < a.length; i += 4) { c.moveTo(a[i], a[i + 1]); c.lineTo(a[i + 2], a[i + 3]); } c.strokeStyle = b.style; c.lineWidth = b.lw; c.stroke(); break;
        case 'R': for (let i = 0; i < a.length; i += 5) { if (c.roundRect) c.roundRect(a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4]); else c.rect(a[i], a[i + 1], a[i + 2], a[i + 3]); } c.fillStyle = b.style; c.fill(); break;
        case 'A': // annular sector: cx,cy,r0,r1,a0,a1
          for (let i = 0; i < a.length; i += 6) {
            const x = a[i], y = a[i + 1], r0 = a[i + 2], r1 = a[i + 3], a0 = a[i + 4], a1 = a[i + 5];
            c.moveTo(x + Math.cos(a0) * r1, y + Math.sin(a0) * r1); c.arc(x, y, r1, a0, a1); c.arc(x, y, r0, a1, a0, true); c.closePath();
          }
          c.fillStyle = b.style; c.fill(); break;
        case 'S': // soft irregular stone: x,y,w,h + four corner radii
          for (let i = 0; i < a.length; i += 8) {
            const x = a[i], y = a[i + 1], w = a[i + 2], h = a[i + 3];
            const r1 = Math.min(a[i + 4], w / 2, h / 2), r2 = Math.min(a[i + 5], w / 2, h / 2), r3 = Math.min(a[i + 6], w / 2, h / 2), r4 = Math.min(a[i + 7], w / 2, h / 2);
            c.moveTo(x + r1, y); c.lineTo(x + w - r2, y); c.quadraticCurveTo(x + w, y, x + w, y + r2);
            c.lineTo(x + w, y + h - r3); c.quadraticCurveTo(x + w, y + h, x + w - r3, y + h);
            c.lineTo(x + r4, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r4);
            c.lineTo(x, y + r1); c.quadraticCurveTo(x, y, x + r1, y); c.closePath();
          }
          c.fillStyle = b.style; c.fill(); break;
      }
    }
    BK.length = 0; BKmap.clear();
  }

  // ---------------------------------------------------------------- natural surfaces
  const decalList = [];
  function blades(ord, style, lw, x, y, n, h0, hv, spread, lean) {
    const a = bk(ord, 'Q', style, lw);
    for (let q = 0; q < n; q++) {
      const ox = (rnd() - 0.5) * spread, l = (rnd() - 0.5) * lean + ox * 0.35, h = h0 + rnd() * hv;
      a.push(x + ox, y, x + ox + l * 0.15, y - h * 0.6, x + ox + l, y - h);
    }
  }
  function paintNatural(c, tx0, ty0, tx1, ty1) {
    decalList.length = 0;
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const ci = ty * W + tx;
      if (!candN[ci]) continue;
      const X = tx * T, Y = ty * T;
      // -- texture strokes
      seedRng(tx, ty, seed ^ 0x51);
      for (let k = 0; k < 22; k++) {
        const x = X + rnd() * T, y = Y + rnd() * T, a = rnd(), b = rnd(), cc = rnd(), dd = rnd();
        const s = sample(x, y);
        switch (s.g) {
          case GREEN: {
            const lush = lushAt(x, y);
            // clumpy density: dense tussocks next to calm open lawn
            const cl = vn(x * 0.035 + 7.7, y * 0.035 + 3.3);
            if (a > 0.36 + lush * 0.45 + (cl - 0.5) * 0.9) break;
            if (b < 0.74) {
              const n = 2 + (cc * 2.4 | 0);
              blades(11, 'rgba(50,112,42,0.36)', 0.85, x, y, n, 2.4 + lush * 2.6, 2.4, 4, 3);
              if (dd < 0.45) blades(12, 'rgba(226,250,176,0.5)', 0.8, x + 1, y - 0.5, 1 + (dd * 3 | 0), 2 + lush * 2, 2, 3, 2.6);
            } else if (b < 0.92) {
              bk(5, 'E', cc < 0.5 ? 'rgba(214,244,150,0.13)' : 'rgba(52,116,46,0.09)').push(x, y, 3 + dd * 6, 1.8 + dd * 2.6, (cc - 0.5) * 0.7);
            } else bk(13, 'C', 'rgba(244,255,206,0.55)').push(x, y, 0.55);
            break;
          }
          case LIQUID: {
            if (a > 0.2) break;
            const dep = depthAt(x, y);
            if (dep < 0.35) break;
            if (b < 0.7) bk(6, 'E', 'rgba(255,255,255,0.12)').push(x, y, 4 + cc * 8, 0.7 + dd * 0.6, 0);
            else bk(6, 'Q', 'rgba(26,84,140,0.11)', 0.8).push(x - 4, y, x, y - 1.6, x + 4, y);
            break;
          }
          case PATH: case DIRT: {
            const pathy = s.g === PATH;
            if (a > 0.62) break;
            if (b < 0.45) bk(5, 'E', pathy ? 'rgba(176,138,82,0.13)' : 'rgba(120,82,46,0.14)').push(x, y, 1.6 + cc * 3.4, 1 + dd * 1.8, (cc - 0.5) * 1.2);
            else if (b < 0.7) bk(5, 'E', pathy ? 'rgba(255,250,226,0.22)' : 'rgba(236,206,160,0.2)').push(x, y, 1.4 + cc * 3, 0.9 + dd * 1.4, (dd - 0.5) * 1.2);
            else bk(13, 'C', pathy ? 'rgba(150,118,76,0.4)' : 'rgba(110,76,44,0.42)').push(x, y, 0.45 + cc * 0.45);
            break;
          }
          case SAND: {
            if (a > 0.7) break;
            if (b < 0.82) {
              const st = cc < 0.5 ? 'rgba(186,148,96,0.36)' : cc < 0.82 ? 'rgba(255,253,240,0.7)' : 'rgba(214,132,118,0.3)';
              bk(13, 'C', st).push(x, y, 0.42 + dd * 0.4);
            } else if (s.g2 !== LIQUID || s.m > 0.9) {
              const L = 5 + cc * 6, bend = 1.2 + dd;
              bk(8, 'Q', 'rgba(255,250,228,0.55)', 0.9).push(x - L, y, x, y - bend, x + L, y);
              bk(7, 'Q', 'rgba(200,168,110,0.32)', 0.9).push(x - L, y + 1.1, x, y + 1.1 - bend, x + L, y + 1.1);
            }
            break;
          }
          case SOIL: {
            if (a > 0.6) break;
            if (b < 0.6) bk(14, 'E', 'rgba(74,44,26,0.34)').push(x, y, 0.8 + cc * 1.1, 0.6 + dd * 0.7, cc);
            else bk(14, 'E', 'rgba(196,146,104,0.32)').push(x, y, 0.6 + cc * 0.9, 0.5 + dd * 0.5, dd);
            break;
          }
          case STONE: {
            if (a > 0.5) break;
            if (b < 0.5) bk(5, 'E', cc < 0.5 ? 'rgba(255,255,250,0.14)' : 'rgba(70,74,80,0.1)').push(x, y, 2 + dd * 5, 1.4 + cc * 2.5, (cc - 0.5));
            else bk(13, 'C', 'rgba(90,92,96,0.35)').push(x, y, 0.45 + cc * 0.4);
            break;
          }
        }
      }
      // -- structured: soil furrows, plaza cobbles
      const g0 = grp[ci];
      if (cand[ci * 6] === SOIL || g0 === SOIL || candN[ci] > 1) furrows(tx, ty);
      if (g0 === PLAZA || (candN[ci] > 1 && hasCand(ci, PLAZA))) cobbles(tx, ty);
      // -- edge fringe
      if (candN[ci] > 1) {
        seedRng(tx, ty, seed ^ 0x77);
        for (let k = 0; k < 34; k++) {
          const x = X + rnd() * T, y = Y + rnd() * T, a = rnd();
          const s = sample(x, y);
          if (s.g === GREEN && s.g2 && s.g2 !== LIQUID ? s.m < 0.2 : (s.g2 === GREEN && s.g !== LIQUID && s.m < 0.07)) {
            blades(40, 'rgba(98,166,72,0.95)', 1.05, x, y + 1, 2 + (a * 2.5 | 0), 3.2, 3.4, 4, 3.4);
            blades(41, 'rgba(160,214,110,0.95)', 0.85, x + 0.6, y, 1 + (a * 2 | 0), 2.4, 2.4, 3, 2.6);
          } else if (s.g === GREEN && s.g2 === LIQUID && s.m < 0.22 && a < 0.6) {
            blades(40, 'rgba(66,124,58,0.9)', 1, x, y + 1, 2, 3, 3, 3, 3);
          }
        }
      }
      // -- decals (drawn after the batched layers)
      if (decalsOn) {
        seedRng(tx, ty, seed ^ 0x3d);
        for (let k = 0; k < 4; k++) {
          const x = X + 3 + rnd() * (T - 6), y = Y + 3 + rnd() * (T - 6), a = rnd(), b = rnd(), cc = rnd(), dd = rnd();
          const s = sample(x, y);
          const g = s.g, m = s.m, g2 = s.g2;
          if (!g || crisp[ci]) continue;
          let type = 0;
          if (g === GREEN) {
            const lush = lushAt(x, y);
            if (a < 0.2 + lush * 0.12) type = 1;              // tuft
            else if (a < 0.27 + lush * 0.3) type = 2;         // flowers
            else if (a < 0.33 + lush * 0.33) type = 3;        // clover
            else if (a < 0.345 + lush * 0.33) type = 4;       // pebble
            else if (a < 0.352 + lush * 0.336) type = 12;     // mushroom
          } else if (g === PATH || g === DIRT) {
            if (a < 0.045 && m > 0.5) type = 15;               // flat stone set in the path
            else if (a < 0.26) type = 4;
            else if (a < 0.36 && g2 === GREEN) type = 5;      // fallen petals near grass
            else if (a < 0.4) type = 6;                        // leaf
            else if (g === DIRT && a < 0.48) type = 10;        // crack
          } else if (g === PLAZA) {
            if (a < 0.08) type = 5; else if (a < 0.12) type = 6;
          } else if (g === SAND) {
            if (g2 === LIQUID && m < 1.2 && a < 0.2) type = 9;  // seaweed at the waterline
            else if (a < 0.07) type = 7;                       // shell
            else if (a < 0.095) type = 8;                      // starfish
            else if (a < 0.16) type = 4;
            else if (a < 0.19 && (g2 !== LIQUID || m > 1)) type = 16;  // crab hole
          } else if (g === LIQUID) {
            if (g2 === GREEN && m > 0.12 && m < 1.0 && a < 0.55) type = 11;  // lily pads at banks
          } else if (g === STONE) {
            if (a < 0.32) type = 10; else if (a < 0.45) type = 13; else if (a < 0.6) type = 4;
          } else if (g === SOIL) {
            if (a < 0.1) type = 4; else if (a < 0.14) type = 14;
          }
          if (type) decalList.push(type, x, y, b, cc, dd);
        }
      }
    }
    flush(c);
    drawStars(c);
    for (let i = 0; i < decalList.length; i += 6) decal(c, decalList[i], decalList[i + 1], decalList[i + 2], decalList[i + 3], decalList[i + 4], decalList[i + 5]);
  }
  function hasCand(ci, g) { for (let k = 0; k < candN[ci]; k++) if (cand[ci * 6 + k] === g) return true; return false; }

  function furrows(tx, ty) {
    const ci = ty * W + tx;
    if (!hasCand(ci, SOIL)) return;
    const X = tx * T, Y = ty * T;
    seedRng(tx, ty, seed ^ 0x2f);
    for (let r = 0; r < 3; r++) {
      const yy = Y + 6 + r * 10.5;
      for (let sx = 0; sx < T; sx += 4) {
        const x = X + sx + 2, j = (rnd() - 0.5) * 0.7;
        const s = sample(x, yy);
        if (s.g !== SOIL || s.m < 0.22) continue;
        const wet = wetAt(x, yy);
        bk(18, 'L', wet > 0.5 ? 'rgba(54,32,20,0.5)' : 'rgba(84,50,30,0.48)', 1.6).push(x - 2.3, yy + 2.2 + j, x + 2.3, yy + 2.2 - j);
        bk(19, 'L', wet > 0.5 ? 'rgba(150,104,76,0.45)' : 'rgba(186,134,92,0.55)', 1.5).push(x - 2.3, yy + j * 0.5, x + 2.3, yy - j * 0.5);
        if (wet > 0.5 && rnd() < 0.25) bk(20, 'C', 'rgba(255,255,255,0.28)').push(x, yy + 0.6, 0.45);
      }
    }
  }
  // warm stone tones ordered dark → light (a broad noise picks the band, so wear forms soft patches),
  // plus a rare sandy and a rare cool stone for life
  const COB = ['rgb(200,189,170)', 'rgb(207,196,177)', 'rgb(213,203,185)', 'rgb(219,209,191)', 'rgb(224,215,198)', 'rgb(229,221,205)'];
  const COB_SANDY = 'rgb(226,206,176)', COB_COOL = 'rgb(206,204,196)';
  const RH = 32 / 3;
  function inRosette(x, y, pad) {
    for (let i = 0; i < ROS.length; i += 3) { const dx = x - ROS[i], dy = y - ROS[i + 1], r = ROS[i + 2] + pad; if (dx * dx + dy * dy < r * r) return true; }
    return false;
  }
  const ROSE_TONE = ['rgb(222,210,190)', 'rgb(210,192,166)', 'rgb(226,216,198)', 'rgb(204,184,158)'];
  function rosette(tx, ty) {
    const X = tx * T, Y = ty * T;
    for (let q = 0; q < ROS.length; q += 3) {
      const cx = ROS[q], cy = ROS[q + 1], R = ROS[q + 2];
      if (cx + R < X || cx - R > X + T || cy + R < Y || cy - R > Y + T) continue;
      const RING = 9.5, K = Math.floor((R - 8) / RING);
      for (let k = 0; k <= K; k++) {
        const r0 = 8 + k * RING, r1 = k === K ? R : r0 + RING;
        const n = Math.max(6, Math.round(TAU * (r0 + r1) * 0.5 / (k === K ? 9 : 13)));
        const a0 = (k & 1) ? Math.PI / n : 0;
        const tone = k === K ? 'rgb(196,180,156)' : ROSE_TONE[k % ROSE_TONE.length];
        for (let i = 0; i < n; i++) {
          const aa = a0 + i / n * TAU, ab = aa + TAU / n, am = (aa + ab) / 2, rm = (r0 + r1) / 2;
          const mx = cx + Math.cos(am) * rm, my = cy + Math.sin(am) * rm;
          if (mx < X || mx >= X + T || my < Y || my >= Y + T) continue;   // each stone belongs to one tile
          const h = hashI(k * 131 + i, q, seed);
          const ga = 0.75 / rm, rr0 = r0 + 0.7, rr1 = r1 - 0.7;
          bk(22, 'A', 'rgba(108,94,74,0.5)').push(cx + 0.8, cy + 0.9, rr0, rr1, aa + ga, ab - ga);
          bk(23, 'A', h > 0.9 ? COB_SANDY : tone).push(cx, cy, rr0, rr1, aa + ga, ab - ga);
          bk(24, 'A', 'rgba(255,252,242,0.26)').push(cx - 0.4, cy - 0.5, rr0 + (rr1 - rr0) * 0.55, rr1 - 0.4, aa + ga * 1.6, ab - ga * 1.6);
        }
      }
      // centre medallion: a disc with an eight-point compass star
      if (cx >= X && cx < X + T && cy >= Y && cy < Y + T) centreStar.push(cx, cy);
    }
  }
  const centreStar = [];
  function drawStars(c) {
    for (let i = 0; i < centreStar.length; i += 2) {
      const x = centreStar[i], y = centreStar[i + 1];
      shadowE(c, x + 0.8, y + 1, 7.4, 7.4, 0.3);
      c.fillStyle = 'rgb(214,198,172)'; c.beginPath(); c.arc(x, y, 7.2, 0, TAU); c.fill();
      c.fillStyle = 'rgb(186,150,104)'; c.beginPath();
      for (let k = 0; k < 16; k++) { const a = k / 16 * TAU - Math.PI / 2, r = k & 1 ? 2.4 : (k & 2 ? 4.6 : 6.6); const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) c.lineTo(px, py); else c.moveTo(px, py); }
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,244,220,0.55)'; c.beginPath(); c.moveTo(x, y - 6.6); c.lineTo(x + 1.2, y - 1.2); c.lineTo(x - 1.2, y - 1.2); c.closePath(); c.fill();
      c.fillStyle = 'rgb(230,214,180)'; c.beginPath(); c.arc(x, y, 1.4, 0, TAU); c.fill();
    }
    centreStar.length = 0;
  }
  function cobbles(tx, ty) {
    const X = tx * T, Y = ty * T;
    if (ROS.length) rosette(tx, ty);
    for (let r = 0; r < 3; r++) {
      const row = ty * 3 + r, yy = Y + r * RH;
      const off = (row & 1) ? 16 : 0;           // running bond
      const cell0 = Math.floor((X - off) / 32);
      for (let cell = cell0; cell <= cell0 + 1; cell++) {
        const cx0 = off + cell * 32;
        seedRng(cell, row, seed ^ 0x6b);
        const split = 0.32 + rnd() * 0.36, three = rnd() < 0.28;
        const cuts = three ? [0, split * 0.6, split * 0.6 + (1 - split * 0.6) * (0.4 + rnd() * 0.2), 1] : [0, split, 1];
        for (let k = 0; k < cuts.length - 1; k++) {
          const x0 = cx0 + cuts[k] * 32, x1 = cx0 + cuts[k + 1] * 32, mid = (x0 + x1) / 2;
          if (mid < X || mid >= X + 32) continue;  // each stone belongs to one tile
          if (inRosette(mid, yy + RH / 2, 4)) continue;
          const s = sample(mid, yy + RH / 2);
          if (s.g !== PLAZA || s.m < 0.2) continue;
          const h = hashI(cell * 7 + k, row, seed), h2 = hashI(row, cell * 5 + k, seed ^ 3);
          const jy = (h - 0.5) * 1.1, hh = RH - 2 + h2 * 0.8, w = x1 - x0 - 1.4 - h2 * 0.8;
          const sx = x0 + 0.7 + h2 * 0.5, sy = yy + 0.6 + jy;
          const r1 = 2.2 + h * 2.6, r2 = 2 + h2 * 3, r3 = 2.4 + (1 - h) * 2.4, r4 = 2 + (1 - h2) * 2.8;
          const band = vn(mid * 0.018 + 5.5, yy * 0.018 + 1.5) * 1.5 - 0.25 + (h - 0.5) * 0.55;
          const tone = h > 0.95 ? COB_SANDY : h2 > 0.96 ? COB_COOL : COB[Math.max(0, Math.min(COB.length - 1, (band * COB.length) | 0))];
          bk(22, 'S', 'rgba(108,94,74,0.5)').push(sx + 0.8, sy + 0.9, w, hh, r1, r2, r3, r4);
          bk(23, 'S', tone).push(sx, sy, w, hh, r1, r2, r3, r4);
          bk(24, 'S', 'rgba(255,252,242,0.28)').push(sx + 0.9, sy + 0.6, w - 2.4, hh * 0.4, r1 * 0.8, r2 * 0.8, 1, 1);
          bk(24, 'S', 'rgba(120,104,84,0.12)').push(sx + 1, sy + hh * 0.62, w - 1, hh * 0.38, 1, 1, r3 * 0.8, r4 * 0.8);
          if (h > 0.88) bk(25, 'Q', 'rgba(104,92,78,0.45)', 0.7).push(x0 + w * 0.3, yy + 2.2 + jy, x0 + w * 0.48, yy + 5, x0 + w * 0.6, yy + hh - 0.5 + jy);
          else if (h < 0.14) { bk(25, 'C', 'rgba(150,138,118,0.4)').push(x0 + w * (0.3 + h * 2), yy + 4 + jy, 0.55); bk(25, 'C', 'rgba(150,138,118,0.4)').push(x0 + w * (0.62 - h), yy + 6.4 + jy, 0.45); }
          if (s.g2 === GREEN && s.m < 1.0 && h < 0.45) bk(26, 'C', 'rgba(116,168,76,0.75)').push(x1 - 0.1, yy + RH - 1 + jy, 0.8 + h * 1.2);
        }
      }
    }
  }

  // ---------------------------------------------------------------- decals
  const FLOWER = ['#fffaf0', '#ffd95a', '#ff9fbf', '#c9a8f2', '#9cc9ff', '#ff8f7d', '#fff3a8'];
  const PEB = ['#cfc5b3', '#bdb4a5', '#ddd2bd', '#aea79c', '#c9b9a0'];
  function shadowE(c, x, y, rx, ry, a) { c.fillStyle = `rgba(52,48,70,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }
  function decal(c, type, x, y, b, cc, dd) {
    switch (type) {
      case 1: { // grass tuft
        shadowE(c, x + 1, y + 0.6, 4.2, 1.5, 0.16);
        seedRng(x * 7 | 0, y * 7 | 0, 5);
        c.lineCap = 'round';
        c.strokeStyle = '#5d9f47'; c.lineWidth = 1.15; c.beginPath();
        const n = 5 + (b * 3 | 0);
        for (let i = 0; i < n; i++) { const a = (i / (n - 1) - 0.5) * 2.2, h = 4.5 + rnd() * 3.5 - Math.abs(a) * 1.4; c.moveTo(x + a * 1.3, y); c.quadraticCurveTo(x + a * 2, y - h * 0.6, x + a * 3.4, y - h); }
        c.stroke();
        c.strokeStyle = '#a3d978'; c.lineWidth = 0.9; c.beginPath();
        for (let i = 0; i < 3; i++) { const a = (rnd() - 0.6) * 2, h = 3 + rnd() * 3; c.moveTo(x + a, y - 0.5); c.quadraticCurveTo(x + a * 1.6, y - h * 0.6, x + a * 2.6 - 0.4, y - h); }
        c.stroke();
        break;
      }
      case 2: { // little flower cluster
        const col = FLOWER[(b * FLOWER.length) | 0];
        const n = 1 + (cc * 4 | 0);
        for (let i = 0; i < n; i++) {
          const fx = x + (i ? (hashI(i, x | 0, 3) - 0.5) * 9 : 0), fy = y + (i ? (hashI(i, y | 0, 4) - 0.5) * 6 : 0);
          c.strokeStyle = '#5c9a45'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(fx, fy + 0.8); c.lineTo(fx + 0.3, fy + 3); c.stroke();
          c.fillStyle = 'rgba(60,90,50,0.22)'; c.beginPath(); c.arc(fx + 0.7, fy + 1.1, 2.2, 0, TAU); c.fill();
          c.fillStyle = col; c.beginPath();
          for (let p = 0; p < 5; p++) { const an = p / 5 * TAU + dd; const px = fx + Math.cos(an) * 1.35, py = fy + Math.sin(an) * 1.2; c.moveTo(px + 1.05, py); c.arc(px, py, 1.05, 0, TAU); }
          c.fill();
          c.fillStyle = col === '#ffd95a' || col === '#fff3a8' ? '#e88b3a' : '#ffcf4a'; c.beginPath(); c.arc(fx, fy, 0.75, 0, TAU); c.fill();
        }
        break;
      }
      case 3: { // clover
        c.fillStyle = '#5ea653';
        c.beginPath();
        for (let p = 0; p < 3; p++) { const an = p / 3 * TAU - 1.57 + b; const px = x + Math.cos(an) * 1.6, py = y + Math.sin(an) * 1.4; c.moveTo(px + 1.6, py); c.arc(px, py, 1.6, 0, TAU); }
        c.fill();
        c.fillStyle = 'rgba(200,240,170,0.55)';
        c.beginPath();
        for (let p = 0; p < 3; p++) { const an = p / 3 * TAU - 1.57 + b; const px = x + Math.cos(an) * 1.6 - 0.4, py = y + Math.sin(an) * 1.4 - 0.4; c.moveTo(px + 0.7, py); c.arc(px, py, 0.7, 0, TAU); }
        c.fill();
        if (cc < 0.3) { c.fillStyle = '#fff8ee'; c.beginPath(); c.arc(x + 3.2, y - 2.6, 1.3, 0, TAU); c.fill(); c.fillStyle = '#f4c6d8'; c.beginPath(); c.arc(x + 3.2, y - 2.6, 0.55, 0, TAU); c.fill(); }
        break;
      }
      case 4: { // pebble(s)
        const n = 1 + (cc * 2.2 | 0);
        for (let i = 0; i < n; i++) {
          const px = x + (i ? (dd - 0.5) * 8 + i * 2 : 0), py = y + (i ? (b - 0.5) * 5 : 0);
          const rx = 1.4 + ((b + i * 0.37) % 1) * 1.8, ry = rx * (0.62 + cc * 0.2);
          shadowE(c, px + 0.8, py + 0.9, rx + 0.3, ry + 0.2, 0.22);
          c.fillStyle = PEB[((cc * 5 | 0) + i) % PEB.length]; c.beginPath(); c.ellipse(px, py, rx, ry, (dd - 0.5) * 0.8, 0, TAU); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(px - rx * 0.32, py - ry * 0.35, rx * 0.42, ry * 0.32, 0, 0, TAU); c.fill();
        }
        break;
      }
      case 5: { // fallen petals
        const n = 2 + (cc * 3 | 0);
        for (let i = 0; i < n; i++) {
          const px = x + (hashI(i, x | 0, 9) - 0.5) * 10, py = y + (hashI(i, y | 0, 8) - 0.5) * 7;
          c.fillStyle = (b + i * 0.3) % 1 < 0.6 ? '#ffc6d6' : '#fff0f4';
          c.beginPath(); c.ellipse(px, py, 1.6, 0.95, (dd + i) * 1.7, 0, TAU); c.fill();
        }
        break;
      }
      case 6: { // fallen leaf
        const ro = b * TAU, col = cc < 0.5 ? '#dca64c' : cc < 0.8 ? '#e0884a' : '#9fcf6c';
        shadowE(c, x + 0.8, y + 0.8, 2.6, 1.3, 0.16);
        c.fillStyle = col; c.beginPath(); c.ellipse(x, y, 2.8, 1.35, ro, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(120,70,30,0.45)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(x - Math.cos(ro) * 2.6, y - Math.sin(ro) * 2.6); c.lineTo(x + Math.cos(ro) * 2.6, y + Math.sin(ro) * 2.6); c.stroke();
        break;
      }
      case 7: { // shell
        const ro = (b - 0.5) * 1.2, col = cc < 0.4 ? '#fbe6d6' : cc < 0.75 ? '#f6c3bb' : '#f4dca6';
        c.save(); c.translate(x, y); c.rotate(ro);
        shadowE(c, 0.7, 0.8, 3.1, 1.7, 0.2);
        c.fillStyle = col; c.beginPath(); c.moveTo(-3, 0.6); c.quadraticCurveTo(-3.1, -3.2, 0, -3.4); c.quadraticCurveTo(3.1, -3.2, 3, 0.6); c.quadraticCurveTo(0, 1.6, -3, 0.6); c.fill();
        c.strokeStyle = 'rgba(170,110,90,0.55)'; c.lineWidth = 0.55; c.beginPath();
        for (let i = -2; i <= 2; i++) { c.moveTo(0, 1.1); c.lineTo(i * 1.25, -2.9 + Math.abs(i) * 0.5); }
        c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.ellipse(-1, -2.2, 1, 0.6, -0.4, 0, TAU); c.fill();
        c.restore();
        break;
      }
      case 8: { // starfish
        const ro = b * TAU, col = cc < 0.5 ? '#f08a5d' : '#f2a25a';
        shadowE(c, x + 0.9, y + 1, 3.6, 2.2, 0.2);
        c.fillStyle = col; c.strokeStyle = 'rgba(160,70,40,0.6)'; c.lineWidth = 0.6;
        c.beginPath();
        for (let i = 0; i < 10; i++) { const an = ro + i / 10 * TAU, r = i & 1 ? 1.5 : 4; const px = x + Math.cos(an) * r, py = y + Math.sin(an) * r * 0.85; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,236,200,0.8)';
        for (let i = 0; i < 5; i++) { const an = ro + i / 5 * TAU; c.beginPath(); c.arc(x + Math.cos(an) * 1.9, y + Math.sin(an) * 1.6, 0.35, 0, TAU); c.fill(); }
        break;
      }
      case 9: { // washed-up seaweed: a few flat ribbons fanning from a knot, with little floats
        const base = b * TAU, n = 3 + (cc * 2 | 0);
        const dark = cc < 0.5 ? '#5f7f45' : '#7a7440', light = cc < 0.5 ? 'rgba(170,200,120,0.7)' : 'rgba(200,190,120,0.7)';
        shadowE(c, x + 0.8, y + 0.8, 4.5, 2, 0.12);
        c.lineCap = 'round';
        for (let pass = 0; pass < 2; pass++) {
          c.strokeStyle = pass ? light : dark; c.lineWidth = pass ? 0.5 : 1.5;
          c.beginPath();
          for (let i = 0; i < n; i++) {
            const an = base + (i - (n - 1) / 2) * 0.75, L = 4 + ((dd + i * 0.37) % 1) * 3;
            const ex = x + Math.cos(an) * L, ey = y + Math.sin(an) * L * 0.7;
            const px = -Math.sin(an) * 1.6, py = Math.cos(an) * 1.6;
            c.moveTo(x, y); c.bezierCurveTo(x + (ex - x) * 0.33 + px, y + (ey - y) * 0.33 + py, x + (ex - x) * 0.66 - px, y + (ey - y) * 0.66 - py, ex, ey);
          }
          c.stroke();
        }
        c.fillStyle = '#8a8a48';
        c.beginPath(); c.arc(x + Math.cos(base) * 3, y + Math.sin(base) * 2, 0.7, 0, TAU); c.arc(x - Math.cos(base) * 2, y + 1, 0.6, 0, TAU); c.fill();
        break;
      }
      case 10: { // crack
        seedRng(x * 3 | 0, y * 3 | 0, 11);
        const pts = []; let px = x - 4, py = y - 1;
        for (let i = 0; i < 5; i++) { pts.push(px, py); px += 1.6 + rnd() * 1.6; py += (rnd() - 0.5) * 3; }
        c.lineWidth = 0.8; c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(255,255,250,0.4)'; c.beginPath();
        for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(pts[i] + 0.6, pts[i + 1] + 0.6); else c.moveTo(pts[i] + 0.6, pts[i + 1] + 0.6); }
        c.stroke();
        c.strokeStyle = 'rgba(78,72,66,0.55)'; c.beginPath();
        for (let i = 0; i < pts.length; i += 2) { if (i) c.lineTo(pts[i], pts[i + 1]); else c.moveTo(pts[i], pts[i + 1]); }
        if (b < 0.5) { c.moveTo(pts[4], pts[5]); c.lineTo(pts[4] + 1.5, pts[5] + 2.6); }
        c.stroke();
        break;
      }
      case 11: { // lily pads
        const n = 1 + (cc * 2.5 | 0);
        for (let i = 0; i < n; i++) {
          const px = x + (i ? (hashI(i, x | 0, 2) - 0.5) * 11 : 0), py = y + (i ? (hashI(i, y | 0, 6) - 0.5) * 6 : 0);
          const r = i ? 1.8 + dd * 1.2 : 3 + dd * 1.6, an = (b + i * 0.31) * TAU;
          c.fillStyle = 'rgba(30,80,90,0.18)'; c.beginPath(); c.ellipse(px + 0.8, py + 0.9, r, r * 0.72, 0, 0, TAU); c.fill();
          c.fillStyle = '#6aae58'; c.beginPath(); c.moveTo(px, py); c.ellipse(px, py, r, r * 0.72, 0, an + 0.35, an + TAU - 0.35); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(44,104,52,0.65)'; c.lineWidth = 0.6; c.stroke();
          c.fillStyle = 'rgba(200,240,170,0.45)'; c.beginPath(); c.ellipse(px - r * 0.3, py - r * 0.28, r * 0.35, r * 0.22, 0, 0, TAU); c.fill();
          if (!i && b < 0.35) { c.fillStyle = '#ffb3cc'; c.beginPath(); for (let p = 0; p < 5; p++) { const a2 = p / 5 * TAU; c.moveTo(px + Math.cos(a2) * 1.2 + 0.9, py - 0.6 + Math.sin(a2)); c.arc(px + Math.cos(a2) * 1.2, py - 0.6 + Math.sin(a2), 0.9, 0, TAU); } c.fill(); c.fillStyle = '#ffe07a'; c.beginPath(); c.arc(px, py - 0.6, 0.6, 0, TAU); c.fill(); }
        }
        break;
      }
      case 12: { // tiny mushroom
        shadowE(c, x + 1, y + 0.6, 2.8, 1.1, 0.2);
        c.fillStyle = '#f6ecd8'; c.fillRect(x - 0.7, y - 2.2, 1.4, 2.4);
        c.fillStyle = cc < 0.6 ? '#e0574a' : '#d9a24e'; c.beginPath(); c.ellipse(x, y - 2.4, 2.6, 1.7, 0, Math.PI, TAU); c.fill();
        c.fillStyle = '#fff5e6'; c.beginPath(); c.arc(x - 1, y - 3, 0.45, 0, TAU); c.arc(x + 0.9, y - 3.2, 0.4, 0, TAU); c.fill();
        break;
      }
      case 13: { // moss
        c.fillStyle = 'rgba(128,170,84,0.75)'; c.beginPath();
        for (let i = 0; i < 7; i++) { const px = x + (hashI(i, x | 0, 13) - 0.5) * 7, py = y + (hashI(i, y | 0, 14) - 0.5) * 4; c.moveTo(px + 1.1, py); c.arc(px, py, 0.7 + hashI(i, 3, x | 0) * 0.8, 0, TAU); }
        c.fill();
        break;
      }
      case 15: { // flat stone set into the path, half sunk
        const rx = 4.2 + cc * 2.6, ry = rx * (0.58 + dd * 0.15), ro = (b - 0.5) * 0.8;
        c.fillStyle = 'rgba(120,96,64,0.28)'; c.beginPath(); c.ellipse(x + 0.6, y + 0.8, rx + 1, ry + 0.9, ro, 0, TAU); c.fill();
        c.fillStyle = b < 0.5 ? '#d8cfbf' : '#cfc6b4'; c.beginPath(); c.ellipse(x, y, rx, ry, ro, 0, TAU); c.fill();
        c.fillStyle = 'rgba(255,253,245,0.45)'; c.beginPath(); c.ellipse(x - rx * 0.22, y - ry * 0.3, rx * 0.6, ry * 0.42, ro, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(110,98,82,0.35)'; c.lineWidth = 0.6; c.beginPath(); c.ellipse(x, y, rx, ry, ro, 0.2, Math.PI - 0.2); c.stroke();
        break;
      }
      case 16: { // crab hole: a dark pinhole with a ring of kicked-up sand
        c.fillStyle = 'rgba(255,250,232,0.6)'; c.beginPath(); c.ellipse(x - 0.4, y - 0.4, 2.2, 1.6, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(150,118,76,0.55)'; c.beginPath(); c.ellipse(x, y, 1.1, 0.8, 0, 0, TAU); c.fill();
        c.fillStyle = 'rgba(200,170,120,0.5)';
        for (let i = 0; i < 4; i++) { const an = b * TAU + i * 1.7; c.beginPath(); c.arc(x + Math.cos(an) * 3.2, y + Math.sin(an) * 2.2, 0.45, 0, TAU); c.fill(); }
        break;
      }
      case 14: { // weed sprout on soil
        c.strokeStyle = '#6bb04f'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 2); c.stroke();
        c.fillStyle = '#82c45d'; c.beginPath(); c.ellipse(x - 1.3, y - 2.3, 1.4, 0.7, 0.4, 0, TAU); c.ellipse(x + 1.3, y - 2.5, 1.4, 0.7, -0.4, 0, TAU); c.fill();
        break;
      }
    }
  }

  // ---------------------------------------------------------------- crisp floors
  function ck(tx, ty) { if (tx < 0) tx = 0; else if (tx >= W) tx = W - 1; if (ty < 0) ty = 0; else if (ty >= H) ty = H - 1; return crisp[ty * W + tx]; }
  const DECKC = ['#c08b57', '#b9824f', '#b07a48', '#c6935e', '#b5844f'];
  const PLANKC = ['#d6a26b', '#cf9a63', '#dbab76', '#c9935d', '#d3a06c'];
  function paintCrisp(c, tx0, ty0, tx1, ty1) {
    let any = false;
    for (let ty = ty0; ty <= ty1 && !any; ty++) for (let tx = tx0; tx <= tx1; tx++) { const k = crisp[ty * W + tx]; if (k && k !== VOID) { any = true; break; } }
    if (!any) return;
    // pass A: cast shadows of raised decks
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (crisp[ty * W + tx] !== DECK) continue;
      const x = tx * T, y = ty * T;
      c.fillStyle = 'rgba(20,48,72,0.26)';
      if (ty + 1 < H && ck(tx, ty + 1) !== DECK) { c.fillRect(x + 1, y + T, T, 4); c.fillStyle = 'rgba(20,48,72,0.13)'; c.fillRect(x + 2, y + T + 4, T, 3); }
      c.fillStyle = 'rgba(20,48,72,0.2)';
      if (tx + 1 < W && ck(tx + 1, ty) !== DECK) c.fillRect(x + T, y + 3, 4, T);
    }
    // pass B: floor bodies
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const k = crisp[ty * W + tx]; if (!k || k === VOID) continue;
      const x = tx * T, y = ty * T;
      if (k === DECK) deckTile(c, tx, ty, x, y);
      else if (k === PLANK) plankTile(c, tx, ty, x, y);
      else if (k === TILEF) tileTile(c, tx, ty, x, y, false);
      else if (k === CHECKER) tileTile(c, tx, ty, x, y, true);
      else if (k === CARPET) carpetTile(c, tx, ty, x, y);
    }
    // pass C: edges, ambient occlusion, cross-kind shadows
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const k = crisp[ty * W + tx]; if (!k || k === VOID) continue;
      edges(c, k, tx, ty, tx * T, ty * T);
    }
  }
  function boards(c, tx, ty, x, y, period, cols, gap, deck) {
    for (let r = 0; r < 4; r++) {
      const by = y + r * 8, row = ty * 4 + r;
      const off = (hashI(row, 17, seed) * (period / 16) | 0) * 16;
      let a = x;
      while (a < x + T) {
        const idx = Math.floor((a - off) / period);
        const seamEnd = off + (idx + 1) * period;
        const b = Math.min(x + T, seamEnd);
        const h = hashI(row, idx, seed ^ 99);
        c.fillStyle = cols[(h * cols.length) | 0];
        c.fillRect(a, by + gap * 0.5, b - a, 8 - gap);
        // grain
        c.strokeStyle = deck ? 'rgba(112,68,36,0.26)' : 'rgba(150,96,52,0.2)'; c.lineWidth = 0.55;
        c.beginPath();
        const gy = by + 2.6 + h * 2.6;
        c.moveTo(a, gy); c.quadraticCurveTo((a + b) / 2, gy + (h - 0.5) * 2, b, gy + 0.4);
        if (h > 0.5) { const gy2 = by + 5.2 + h; c.moveTo(a, gy2); c.quadraticCurveTo((a + b) / 2, gy2 - 0.8, b, gy2 - 0.2); }
        c.stroke();
        c.fillStyle = deck ? 'rgba(255,232,190,0.3)' : 'rgba(255,240,210,0.34)'; c.fillRect(a, by + gap * 0.5, b - a, 0.9);
        c.fillStyle = deck ? 'rgba(84,48,24,0.3)' : 'rgba(120,74,40,0.22)'; c.fillRect(a, by + 8 - gap * 0.5 - 1, b - a, 1);
        if (h > 0.93) { c.strokeStyle = 'rgba(110,64,32,0.5)'; c.lineWidth = 0.6; c.beginPath(); c.ellipse((a + b) / 2 + (h - 0.95) * 200, by + 4, 1.6, 0.9, 0, 0, TAU); c.stroke(); }
        if (b === seamEnd && b < x + T + 0.01) {
          c.fillStyle = deck ? '#6b4529' : 'rgba(128,80,44,0.7)'; c.fillRect(b - 0.5, by + gap * 0.5, deck ? 1 : 0.7, 8 - gap);
          if (deck) { nail(c, b - 2.3, by + 4); nail(c, b + 2.3, by + 4); }
        }
        if (deck) { const mid = off + idx * period + period / 2; if (mid >= a && mid < b) { nail(c, mid, by + 2.4); nail(c, mid, by + 5.4); } }
        a = b;
      }
    }
  }
  function nail(c, x, y) { c.fillStyle = '#5a3c26'; c.beginPath(); c.arc(x, y, 0.62, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,236,200,0.55)'; c.fillRect(x - 0.45, y - 0.5, 0.4, 0.4); }
  // boards run across the direction of travel: a long east-west deck (a bridge) gets north-south boards
  function runLen(tx, ty, dx, dy) { let n = 0; for (let i = 1; i < 12; i++) { if (ck(tx + dx * i, ty + dy * i) !== DECK || tx + dx * i < 0 || ty + dy * i < 0 || tx + dx * i >= W || ty + dy * i >= H) break; n++; } return n; }
  function deckTile(c, tx, ty, x, y) {
    c.fillStyle = '#6b4529'; c.fillRect(x, y, T, T);
    const hRun = 1 + runLen(tx, ty, -1, 0) + runLen(tx, ty, 1, 0), vRun = 1 + runLen(tx, ty, 0, -1) + runLen(tx, ty, 0, 1);
    if (hRun > vRun) {
      c.save(); c.transform(0, 1, 1, 0, 0, 0);       // swap axes: draw the same boards turned 90°
      boards(c, ty, tx, y, x, 64, DECKC, 1.3, true);
      c.restore();
    } else boards(c, tx, ty, x, y, 64, DECKC, 1.3, true);
  }
  function plankTile(c, tx, ty, x, y) {
    c.fillStyle = '#a8703f'; c.fillRect(x, y, T, T);
    boards(c, tx, ty, x, y, 96, PLANKC, 0.6, false);
    // gentle polish sheen
    const h = hashI(tx, ty, seed ^ 7);
    if (h < 0.25) { c.fillStyle = 'rgba(255,246,226,0.08)'; c.fillRect(x, y + 8 * ((h * 16) | 0) % 32, T, 8); }
  }
  function tileTile(c, tx, ty, x, y, checker) {
    c.fillStyle = checker ? '#c9c0ae' : '#d2c6b0'; c.fillRect(x, y, T, T);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const gx = tx * 2 + i, gy = ty * 2 + j, h = hashI(gx, gy, seed ^ 31);
      const px = x + i * 16, py = y + j * 16;
      let col;
      if (checker && ((gx + gy) & 1)) { const v = (h - 0.5) * 8; col = `rgb(${122 + v | 0},${176 + v | 0},${170 + v | 0})`; }
      else { const v = (h - 0.5) * 9; col = `rgb(${242 + v | 0},${234 + v | 0},${218 + v | 0})`; }
      c.fillStyle = col;
      if (c.roundRect) { c.beginPath(); c.roundRect(px + 0.6, py + 0.6, 14.8, 14.8, 1.6); c.fill(); } else c.fillRect(px + 0.6, py + 0.6, 14.8, 14.8);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(px + 1.4, py + 1.1, 12.6, 0.9); c.fillRect(px + 1.1, py + 1.4, 0.9, 12.4);
      c.fillStyle = 'rgba(110,90,60,0.16)'; c.fillRect(px + 1.6, py + 14.2, 13, 0.9); c.fillRect(px + 14.2, py + 1.6, 0.9, 13);
      if (h > 0.8) { c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px + 4, py + 11); c.lineTo(px + 10, py + 5); c.stroke(); }
    }
  }
  function carpetTile(c, tx, ty, x, y) {
    c.fillStyle = '#c4707a'; c.fillRect(x, y, T, T);
    // woven texture
    c.fillStyle = 'rgba(255,220,210,0.1)';
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if ((i + j) & 1) c.fillRect(x + i * 4 + 1, y + j * 4 + 1, 1.4, 1.4);
    c.fillStyle = 'rgba(120,40,60,0.08)';
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (!((i + j) & 1)) c.fillRect(x + i * 4 + 2, y + j * 4 + 2, 1.2, 1.2);
    // motif
    const inner = ck(tx - 1, ty) === CARPET && ck(tx + 1, ty) === CARPET && ck(tx, ty - 1) === CARPET && ck(tx, ty + 1) === CARPET;
    if (inner || ((tx + ty) & 1) === 0) {
      c.strokeStyle = 'rgba(255,214,150,0.55)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x + 16, y + 9); c.lineTo(x + 23, y + 16); c.lineTo(x + 16, y + 23); c.lineTo(x + 9, y + 16); c.closePath(); c.stroke();
      c.fillStyle = 'rgba(255,224,170,0.6)'; c.beginPath(); c.arc(x + 16, y + 16, 1.6, 0, TAU); c.fill();
    }
  }
  function edges(c, k, tx, ty, x, y) {
    const n = ck(tx, ty - 1) !== k, s = ck(tx, ty + 1) !== k, w = ck(tx - 1, ty) !== k, e = ck(tx + 1, ty) !== k;
    if (k === DECK) {
      // side stringers framing the boards
      if (w) { c.fillStyle = '#8a5a34'; c.fillRect(x, y, 2.6, T); c.fillStyle = 'rgba(255,226,180,0.35)'; c.fillRect(x + 0.6, y, 0.8, T); }
      if (e) { c.fillStyle = '#7a4c2b'; c.fillRect(x + T - 2.6, y, 2.6, T); c.fillStyle = 'rgba(60,34,18,0.35)'; c.fillRect(x + T - 0.9, y, 0.9, T); }
      if (n) { c.fillStyle = '#8f5e37'; c.fillRect(x, y, T, 2.2); c.fillStyle = 'rgba(255,226,180,0.4)'; c.fillRect(x, y + 0.4, T, 0.7); }
      if (s) {
        // front fascia (the deck's thickness) and round pilings at the corners standing in the water
        c.fillStyle = '#87562f'; c.fillRect(x, y + T - 4.5, T, 4.5);
        c.fillStyle = 'rgba(255,222,170,0.32)'; c.fillRect(x, y + T - 4.5, T, 0.9);
        c.fillStyle = 'rgba(70,40,20,0.5)'; for (let i = 6; i < T; i += 11) c.fillRect(x + i + hashI(tx, i, 5) * 3, y + T - 3.2, 0.6, 2.6);
        c.fillStyle = '#5c3920'; c.fillRect(x, y + T - 0.9, T, 0.9);
        const pw = ck(tx - 1, ty) !== DECK, pe = ck(tx + 1, ty) !== DECK;
        const posts = [];
        if (pw) posts.push(x + 3.5); if (pe) posts.push(x + T - 3.5);
        if (!pw && !pe && (tx & 1) === 0) posts.push(x + 0.5);
        for (const px of posts) {
          c.fillStyle = 'rgba(20,48,72,0.28)'; c.beginPath(); c.ellipse(px + 1, y + T + 4.6, 4.2, 1.8, 0, 0, TAU); c.fill();
          c.fillStyle = '#6e4428'; c.fillRect(px - 2.6, y + T - 2, 5.2, 6.2);
          c.fillStyle = 'rgba(255,220,170,0.3)'; c.fillRect(px - 2.6, y + T - 2, 1.3, 6.2);
          c.fillStyle = '#4e2f19'; c.fillRect(px + 1.6, y + T - 2, 1, 6.2);
          c.strokeStyle = 'rgba(240,252,255,0.55)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(px, y + T + 4.2, 3.8, 1.3, 0, 0.15, Math.PI - 0.15); c.stroke();
        }
      }
      return;
    }
    if (k === CARPET) {
      const band = '#9c4c5e', gold = 'rgba(240,198,112,0.95)';
      c.fillStyle = band;
      if (n) c.fillRect(x, y, T, 5); if (s) c.fillRect(x, y + T - 5, T, 5);
      if (w) c.fillRect(x, y, 5, T); if (e) c.fillRect(x + T - 5, y, 5, T);
      c.fillStyle = gold;
      if (n) c.fillRect(x + (w ? 5.5 : 0), y + 5.5, T - (w ? 5.5 : 0) - (e ? 5.5 : 0), 1);
      if (s) c.fillRect(x + (w ? 5.5 : 0), y + T - 6.5, T - (w ? 5.5 : 0) - (e ? 5.5 : 0), 1);
      if (w) c.fillRect(x + 5.5, y + (n ? 5.5 : 0), 1, T - (n ? 5.5 : 0) - (s ? 5.5 : 0));
      if (e) c.fillRect(x + T - 6.5, y + (n ? 5.5 : 0), 1, T - (n ? 5.5 : 0) - (s ? 5.5 : 0));
      // tassels on the short ends
      if (s) { c.fillStyle = 'rgba(250,236,214,0.9)'; for (let i = 2; i < T; i += 3) c.fillRect(x + i, y + T, 1, 2.2); }
      if (n) { c.fillStyle = 'rgba(250,236,214,0.9)'; for (let i = 2; i < T; i += 3) c.fillRect(x + i, y - 2.2, 1, 2.2); }
      c.fillStyle = 'rgba(60,28,30,0.25)';
      if (s) c.fillRect(x + 1, y + T + (n || s ? 2.2 : 0), T, 1.2);
      if (e) c.fillRect(x + T, y + 1, 1.2, T);
      return;
    }
    // indoor floors: ambient occlusion where they meet walls / void, thin threshold elsewhere
    const vn_ = ck(tx, ty - 1) === VOID, vs = ck(tx, ty + 1) === VOID, vw = ck(tx - 1, ty) === VOID, ve = ck(tx + 1, ty) === VOID;
    if (vn_) { const gr = c.createLinearGradient(0, y, 0, y + 14); gr.addColorStop(0, 'rgba(58,34,24,0.38)'); gr.addColorStop(1, 'rgba(58,34,24,0)'); c.fillStyle = gr; c.fillRect(x, y, T, 14); }
    if (vw) { const gr = c.createLinearGradient(x, 0, x + 7, 0); gr.addColorStop(0, 'rgba(58,34,24,0.24)'); gr.addColorStop(1, 'rgba(58,34,24,0)'); c.fillStyle = gr; c.fillRect(x, y, 7, T); }
    if (ve) { const gr = c.createLinearGradient(x + T, 0, x + T - 7, 0); gr.addColorStop(0, 'rgba(58,34,24,0.24)'); gr.addColorStop(1, 'rgba(58,34,24,0)'); c.fillStyle = gr; c.fillRect(x + T - 7, y, 7, T); }
    if (vs) { const gr = c.createLinearGradient(0, y + T, 0, y + T - 4); gr.addColorStop(0, 'rgba(58,34,24,0.2)'); gr.addColorStop(1, 'rgba(58,34,24,0)'); c.fillStyle = gr; c.fillRect(x, y + T - 4, T, 4); }
    c.fillStyle = 'rgba(96,66,44,0.4)';
    if (n && !vn_) c.fillRect(x, y, T, 0.8);
    if (w && !vw) c.fillRect(x, y, 0.8, T);
  }

  // ---------------------------------------------------------------- animated water overlay data
  function buildOverlay(c) {
    c.foam = []; c.glint = []; c.ring = [];
    if (!SDF[LIQUID]) return;
    const tx0 = Math.floor(c.x0 * INV), ty0 = Math.floor(c.y0 * INV);
    const tx1 = Math.min(W - 1, Math.floor((c.x0 + c.w - 1) * INV)), ty1 = Math.min(H - 1, Math.floor((c.y0 + c.h - 1) * INV));
    const G = 9, STEP = T / (G - 1);
    const vals = new Float32Array(G * G), kinds = new Uint8Array(G * G);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      const ci = ty * W + tx;
      if (!hasCand(ci, LIQUID) || crisp[ci]) continue;
      const X = tx * T, Y = ty * T;
      if (candN[ci] > 1) {
        // marching edges on a 4 px grid: each sign change of (liquid score - best other) is a shore point;
        // edges i<G-1 / j<G-1 only, so tiles never emit the same point twice
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
          const s = sample(X + i * STEP, Y + j * STEP);
          vals[j * G + i] = s.lw; kinds[j * G + i] = !s.g ? 255 : s.g === LIQUID ? s.g2 : s.g;
        }
        for (let j = 0; j < G - 1; j++) for (let i = 0; i < G - 1; i++) {
          const q = j * G + i, v = vals[q];
          if (kinds[q] === 255) continue;
          const qa = q + 1, qb = q + G;
          if (kinds[qa] !== 255 && (v > 0) !== (vals[qa] > 0)) addFoam(c, X + (i + v / (v - vals[qa])) * STEP, Y + j * STEP, kinds[q] || kinds[qa]);
          if (kinds[qb] !== 255 && (v > 0) !== (vals[qb] > 0)) addFoam(c, X + i * STEP, Y + (j + v / (v - vals[qb])) * STEP, kinds[q] || kinds[qb]);
        }
      }
      seedRng(tx, ty, seed ^ 0x91);
      const mg = ck(tx - 1, ty) || ck(tx + 1, ty) || ck(tx, ty - 1) || ck(tx, ty + 1) ? 10 : 3;
      for (let k = 0; k < 2; k++) {
        const x = X + mg + rnd() * (T - 2 * mg), y = Y + mg + rnd() * (T - 2 * mg), a = rnd(), b = rnd();
        const s = sample(x, y);
        if (s.g !== LIQUID || s.lw < 0.5) continue;
        const d = depthAt(x, y);
        if (k === 0 && d > 0.6) c.glint.push(x, y, 2 + a * 3.5, b * TAU);
        else if (k === 1 && d > 0.4 && d < 2.6 && a < 0.55) c.ring.push(x, y, 2.5 + b * 3, a * TAU * 3);
      }
    }
  }
  function addFoam(c, x, y, other) {
    if (!other || other === LIQUID) other = SAND;
    // normal pointing into the water: gradient of the liquid score
    const e = 1.5;
    const vx = sample(x + e, y).lw - sample(x - e, y).lw, vy = sample(x, y + e).lw - sample(x, y - e).lw;
    const l = Math.hypot(vx, vy) || 1;
    c.foam.push(x, y, vx / l, vy / l, other === SAND ? 1 : other === GREEN ? 2 : 3);
  }

  function drawOverlay(ctx, cx0, cy0, cx1, cy1, t) {
    // shore foam as short strokes along the shore tangent, so neighbours fuse into one living line:
    // pass 0 = the lapping line on sand that swells and recedes, pass 1 = a broken outer wave,
    // pass 2 = a thin glassy edge along grassy banks
    ctx.lineCap = 'round';
    for (let pass = -1; pass < 3; pass++) {
      ctx.beginPath();
      let n = 0;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const c = chunks[cy * NCX + cx]; if (!c || !c.foam.length) continue;
        const f = c.foam;
        for (let i = 0; i < f.length; i += 5) {
          const k = f[i + 4];
          if (pass === 2 ? k === 1 : k !== 1) continue;
          if (pass === 1 && (i & 3) === 0) {   // a few loose bubbles riding behind the crest
            const ph = f[i] * 0.07 + f[i + 1] * 0.05, w = 0.5 + 0.5 * Math.sin(t * 0.9 - ph);
            const bx = f[i] + f[i + 2] * (4 + 4 * w) + Math.sin(ph * 7) * 2, by = f[i + 1] + f[i + 3] * (4 + 4 * w);
            ctx.moveTo(bx + 0.7, by); ctx.arc(bx, by, 0.7, 0, TAU);
          }
          const x = f[i], y = f[i + 1], nx = f[i + 2], ny = f[i + 3];
          let o, L;
          if (pass <= 0) {
            const w = 0.5 + 0.5 * Math.sin(t * 1.2 - (x * 0.045 + y * 0.03));
            o = pass ? 0.2 + 2.2 * w : 0.8 + 2.8 * w; L = 2.7;
          } else if (pass === 1) {
            const ph = x * 0.031 - y * 0.02, w = 0.5 + 0.5 * Math.sin(t * 0.8 - ph + 1.9);
            if (Math.sin(x * 0.09 + y * 0.07 + t * 0.35) < -0.1) continue;   // broken crest
            o = 6.5 + 6 * w; L = 2.4;
          } else {
            const w = 0.5 + 0.5 * Math.sin(t * 1.0 - (x * 0.05 + y * 0.04));
            o = 1.4 + 1.6 * w; L = 2.4;
          }
          const px = x + nx * o, py = y + ny * o;
          ctx.moveTo(px + ny * L, py - nx * L); ctx.lineTo(px - ny * L, py + nx * L); n++;
        }
      }
      if (!n) continue;
      if (pass === -1) { ctx.strokeStyle = 'rgba(236,252,250,0.3)'; ctx.lineWidth = 5.5; }
      else if (pass === 0) { ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; }
      else if (pass === 1) { ctx.strokeStyle = 'rgba(244,253,255,0.42)'; ctx.lineWidth = 1.2; }
      else { ctx.strokeStyle = 'rgba(232,250,240,0.32)'; ctx.lineWidth = 1; }
      ctx.stroke();
    }
    // twinkling glints
    ctx.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      let n = 0;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const c = chunks[cy * NCX + cx]; if (!c || !c.glint.length) continue;
        const g = c.glint;
        for (let i = 0; i < g.length; i += 4) {
          const a = Math.sin(t * 1.7 + g[i + 3] * 3);
          if (pass === 0 ? (a < 0.35 || a > 0.8) : a <= 0.8) continue;
          const dx = Math.sin(t * 0.5 + g[i + 3]) * 1.8, L = g[i + 2] * (pass ? 0.8 : 0.7);
          ctx.moveTo(g[i] + dx - L, g[i + 1]); ctx.lineTo(g[i] + dx + L, g[i + 1]); n++;
          if (pass) { const V = L * 0.55 * (a - 0.8) * 5; ctx.moveTo(g[i] + dx, g[i + 1] - V); ctx.lineTo(g[i] + dx, g[i + 1] + V); }
        }
      }
      if (n) { ctx.strokeStyle = pass ? 'rgba(255,255,255,0.75)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.1; ctx.stroke(); }
    }
    // slow ripple arcs
    ctx.beginPath();
    let nr = 0;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const c = chunks[cy * NCX + cx]; if (!c || !c.ring.length) continue;
      const g = c.ring;
      for (let i = 0; i < g.length; i += 4) {
        const r = g[i + 2] * (0.75 + 0.25 * Math.sin(t * 0.9 + g[i + 3])), a0 = g[i + 3] + t * 0.25;
        const x = g[i] + Math.cos(a0) * r, y = g[i + 1] + Math.sin(a0) * r * 0.6;
        ctx.moveTo(x, y); ctx.ellipse(g[i], g[i + 1], r, r * 0.6, 0, a0, a0 + 1.9); nr++;
      }
    }
    if (nr) { ctx.strokeStyle = 'rgba(235,252,255,0.22)'; ctx.lineWidth = 0.8; ctx.stroke(); }
  }

  // ---------------------------------------------------------------- public object
  let pendingFields = false;
  const pending = [];
  const api = {
    w: W, h: H, seed, stats,
    draw(ctx, view) {
      const t0 = performance.now();
      frameNo++;
      if (pendingFields) { rebuildFields(); pendingFields = false; }
      let s = 2;
      try { const m = ctx.getTransform(); s = Math.hypot(m.a, m.b); } catch (e) { /* old browsers */ }
      const want = s >= 1.5 ? 2 : 1;
      if (want !== res) { res = want; for (const c of chunks) if (c) { c.baked = false; c.prog = -1; } }
      const v = view || { x: 0, y: 0, w: PW, h: PH };
      const cx0 = Math.max(0, Math.floor(v.x / CW)), cy0 = Math.max(0, Math.floor(v.y / CW));
      const cx1 = Math.min(NCX - 1, Math.floor((v.x + v.w - 0.01) / CW)), cy1 = Math.min(NCY - 1, Math.floor((v.y + v.h - 0.01) / CW));
      if (pending.length) applyPending();
      let baked = 0;
      for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
        const c = getChunk(cx, cy);
        if (!c.baked) { bakeChunk(c); baked++; }
        else if (c.dirty) repaintDirty(c);
        c.used = frameNo;
        ctx.drawImage(c.canvas, c.x0, c.y0, c.w, c.h);
      }
      const tO = performance.now();
      drawOverlay(ctx, cx0, cy0, cx1, cy1, game.time || 0);
      stats.ovMs += performance.now() - tO;
      // idle pre-bake of the ring around the view, one strip per frame
      if (!baked && performance.now() - t0 < 4) {
        outer: for (let cy = Math.max(0, cy0 - 1); cy <= Math.min(NCY - 1, cy1 + 1); cy++) for (let cx = Math.max(0, cx0 - 1); cx <= Math.min(NCX - 1, cx1 + 1); cx++) {
          const c = getChunk(cx, cy);
          if (!c.baked) { stepChunk(c); c.used = frameNo; break outer; }
        }
      }
      evict();
      stats.drawMs = performance.now() - t0;
    },
    invalidate(tx, ty) {
      tx |= 0; ty |= 0;
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return;
      readTile(ty * W + tx, tx, ty);
      pendingFields = true;
      pending.push(tx, ty);
    },
    kindAt(px, py) {
      const tx = Math.floor(px * INV), ty = Math.floor(py * INV);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 'void';
      const k = crisp[ty * W + tx];
      if (k) return CRISP_NAME[k];
      const s = sample(px, py);
      if (s.g === GREEN) return lushAt(px, py) > 0.5 ? 'meadow' : 'grass';
      if (s.g === LIQUID) return SUBSDF[LIQUID] && bil(SUBSDF[LIQUID]) > 0 ? 'deep' : 'water';
      if (s.g === SOIL) return wetAt(px, py) > 0.5 ? 'soilWet' : 'soil';
      return GROUP_NAME[s.g] || 'void';
    },
    prebake(n) {
      let k = n == null ? 1e9 : n;
      for (let cy = 0; cy < NCY && k > 0; cy++) for (let cx = 0; cx < NCX && k > 0; cx++) { const c = getChunk(cx, cy); if (!c.baked) { bakeChunk(c); c.used = frameNo; k--; } }
    },
    dispose() {
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i]; if (!c) continue;
        if (c.canvas) { c.canvas.width = 0; c.canvas.height = 0; }
        const j = allChunks.indexOf(c); if (j >= 0) allChunks.splice(j, 1);
        chunks[i] = null;
      }
    },
  };
  function applyPending() {
    for (let i = 0; i < pending.length; i += 2) {
      const tx = pending[i], ty = pending[i + 1];
      const x0 = Math.max(0, (tx - 2) * T), y0 = Math.max(0, (ty - 2) * T);
      const x1 = Math.min(PW, (tx + 3) * T), y1 = Math.min(PH, (ty + 3) * T);
      for (let cy = Math.floor(y0 / CW); cy <= Math.floor((y1 - 1) / CW); cy++) for (let cx = Math.floor(x0 / CW); cx <= Math.floor((x1 - 1) / CW); cx++) {
        const c = chunks[cy * NCX + cx];
        if (c && !c.baked && c.prog > 0) { c.prog = -1; continue; }
        if (!c || !c.baked) continue;
        const rx0 = Math.max(x0, c.x0), ry0 = Math.max(y0, c.y0), rx1 = Math.min(x1, c.x0 + c.w), ry1 = Math.min(y1, c.y0 + c.h);
        if (!c.dirty) c.dirty = [rx0, ry0, rx1, ry1];
        else { c.dirty[0] = Math.min(c.dirty[0], rx0); c.dirty[1] = Math.min(c.dirty[1], ry0); c.dirty[2] = Math.max(c.dirty[2], rx1); c.dirty[3] = Math.max(c.dirty[3], ry1); }
      }
    }
    pending.length = 0;
  }
  function repaintDirty(c) {
    const d = c.dirty; c.dirty = null;
    paintRect(c, d[0], d[1], d[2] - d[0], d[3] - d[1], true);
    buildOverlay(c);
  }
  return api;
}

// ---------------------------------------------------------------- demo scene (only with ?demo)
function demoKindAt(tx, ty) {
  // interior strip, top right
  if (tx >= 30 && ty <= 8) {
    if (tx === 30 || tx === 39 || ty === 0 || ty === 8) return 'void';
    if (ty <= 1) return 'void';
    if (tx >= 32 && tx <= 33 && ty >= 4 && ty <= 6) return 'carpet';
    if (tx <= 33) return 'plank';
    if (tx <= 35) return 'tile';
    return 'checker';
  }
  // sea + beach (bottom right)
  const shore = 20.6 + 1.1 * Math.sin(tx * 0.42) + 0.5 * Math.sin(tx * 1.3);
  if (tx >= 21) {
    if (tx >= 33 && tx <= 34 && ty >= 19 && ty <= 24) return 'deck';
    if (ty >= shore + 2.2) return 'deep';
    if (ty >= shore) return 'water';
    if (ty >= shore - 3.2 + 0.8 * Math.sin(tx * 0.7)) return 'sand';
  }
  // river
  const rc = 27 + 2.2 * Math.sin(ty * 0.33);
  if (ty <= 19) {
    if (ty >= 13 && ty <= 14 && Math.abs(tx - rc) <= 2.6) return 'deck';
    const d = Math.abs(tx - rc);
    if (d <= 0.7) return 'deep';
    if (d <= 1.6) return 'water';
  }
  // pond
  const px = (tx - 8) / 4.6, py = (ty - 20) / 3.1, pd = px * px + py * py;
  if (pd <= 0.3) return 'deep';
  if (pd <= 1) return 'water';
  if (pd <= 1.55 && ty >= 21) return 'sand';
  // plaza
  if (tx >= 16 && tx <= 23 && ty >= 9 && ty <= 16) {
    const cut = (tx === 16 || tx === 23) && (ty === 9 || ty === 16);
    if (!cut) return 'plaza';
  }
  // winding path from the west edge to the plaza, and on across the bridge to the house
  const pc = 12.5 + 2.4 * Math.sin(tx * 0.3);
  if (tx <= 16 && Math.abs(ty - pc) <= 1.05) return 'path';
  if (tx >= 23 && tx <= 34 && ty >= 13 && ty <= 14) return 'path';
  if (tx >= 33 && tx <= 34 && ty >= 9 && ty <= 14) return 'path';
  // field
  if (tx >= 11 && tx <= 15 && ty >= 2 && ty <= 6) {
    if ((tx === 12 && ty <= 4) || (tx === 13 && ty === 3) || (tx === 14 && ty >= 5)) return 'soilWet';
    return 'soil';
  }
  if (tx >= 10 && tx <= 16 && ty >= 1 && ty <= 7) return 'dirt';
  if (tx === 13 && ty >= 8 && ty <= 11) return 'dirt';
  // rocks
  if (tx + ty * 1.3 <= 4.5) return 'stone';
  if ((tx - 21) * (tx - 21) / 7 + (ty - 4) * (ty - 4) / 3.2 + 0.25 * Math.sin(tx * 1.7 + ty) <= 1) return 'stone';
  // meadows
  if ((tx - 4.5) * (tx - 4.5) / 16 + (ty - 6.5) * (ty - 6.5) / 9 <= 1) return 'meadow';
  if ((tx - 36) * (tx - 36) + (ty - 15) * (ty - 15) <= 10) return 'meadow';
  if ((tx - 18) * (tx - 18) + (ty - 21) * (ty - 21) <= 6) return 'meadow';
  return 'grass';
}

export default function install(game) {
  game.kit = game.kit || {};
  game.kit.terrain = {
    bake: (opts) => bake(game, opts || {}),
    kinds: ['grass', 'meadow', 'path', 'plaza', 'sand', 'water', 'deep', 'soil', 'soilWet', 'dirt', 'stone', 'deck', 'plank', 'tile', 'checker', 'carpet', 'void'],
  };
  let search = '';
  try { search = (typeof location !== 'undefined' && location.search) || ''; } catch (e) { /* no location */ }
  if (!/demo/.test(search) || typeof game.registerScene !== 'function') return;
  const T = game.TILE || 32;
  let ground = null;
  game.kit.terrain.demoKindAt = demoKindAt;
  const over = game.kit.terrain.demoOverrides = {};
  game.registerScene({
    id: 'demo_terrain', name: '地表演示', w: 40, h: 26,
    spawn: { x: 20 * T, y: 12 * T }, arrivals: { town: { x: 20 * T, y: 12 * T } },
    spots: { a: { x: 18 * T, y: 11 * T }, b: { x: 21 * T, y: 11 * T }, c: { x: 18 * T, y: 14 * T }, d: { x: 21 * T, y: 14 * T } },
    music: 'town', portals: [],
    drawGround(ctx, view) {
      if (!ground) { ground = game.kit.terrain.bake({ w: 40, h: 26, kindAt: (tx, ty) => over[tx + ',' + ty] || demoKindAt(tx, ty), seed: 7, decals: true }); game.kit.terrain.demoGround = ground; }
      ground.draw(ctx, view);
    },
    isSolid() { return false; },
  });
}
