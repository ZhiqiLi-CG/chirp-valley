// 啾啾谷 — home: house interior + furniture decoration system (original art & design)
export default function install(game) {
  const T = 32;
  const SIZES = [[12, 10], [14, 12], [16, 14]];
  const EXPAND_COST = [800, 2000];
  const WALL_ROWS = 2;
  const DEF = { given: false, size: 0, wall: 'cream', floor: 'wood', ownW: ['cream'], ownF: ['wood'], placed: [], chest: {}, uid: 1 };
  const S = () => game.mod('home', DEF);
  const toast = (t, icon) => game.ui?.toast?.(t, icon ? { icon } : undefined);
  const sfx = (n) => game.audio?.sfx?.(n);

  // ---------- tiny draw helpers ----------
  const rect = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const rr = (c, col, x, y, w, h, r = 4, stroke) => {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
    c.fillStyle = col; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.5; c.stroke(); }
  };
  const oval = (c, col, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, 7); c.fillStyle = col; c.fill(); };
  const poly = (c, col, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = col; c.fill(); };
  const shadow = (c, x, y, w, h) => oval(c, 'rgba(0,0,0,.2)', x + w / 2, y + h - 2, w * 0.46, Math.min(7, h * 0.16));
  const phase = () => game.clock?.phase?.() || 'day';

  // ---------- furniture draw functions: (c,x,y,w,h,o,d) ----------
  const D = {};
  D.bed = (c, x, y, w, h, o, d) => {
    rr(c, 'rgba(0,0,0,.18)', x + 2, y + 3, w - 2, h - 1, 6);
    rr(c, d.frame, x, y, w, h, 5);
    rr(c, '#fff8ee', x + 3, y + 3, w - 6, h - 6, 4);
    if (w > 40) { rr(c, '#fff', x + 6, y + 6, w / 2 - 9, 13, 5, '#e6dccb'); rr(c, '#fff', x + w / 2 + 3, y + 6, w / 2 - 9, 13, 5, '#e6dccb'); }
    else rr(c, '#fff', x + 6, y + 6, w - 12, 13, 5, '#e6dccb');
    rr(c, d.col, x + 3, y + h * 0.38, w - 6, h * 0.62 - 3, 4);
    rect(c, 'rgba(255,255,255,.4)', x + 3, y + h * 0.38, w - 6, 5);
    for (let i = 0; i < 3; i++) oval(c, d.col2 || 'rgba(255,255,255,.3)', x + w * (0.25 + i * 0.25), y + h * 0.7, 3, 3);
    rect(c, d.frame, x, y, w, 4);
    if (d.fancy) { for (const [px, py] of [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + h - 3], [x + w - 3, y + h - 3]]) { oval(c, '#e9c25a', px, py, 4, 4); } }
  };
  D.rugRound = (c, x, y, w, h, o, d) => {
    const cx = x + w / 2, cy = y + h / 2;
    oval(c, d.col, cx, cy, w / 2 - 2, h / 2 - 2); oval(c, d.col2, cx, cy, w / 2 - 8, h / 2 - 8);
    oval(c, d.col, cx, cy, w / 2 - 15, h / 2 - 15); oval(c, '#fff3', cx - 4, cy - 4, w / 6, h / 6);
  };
  D.rugStripe = (c, x, y, w, h, o, d) => {
    rr(c, d.col, x + 1, y + 1, w - 2, h - 2, 4);
    for (let i = 8; i < h - 8; i += 14) rect(c, d.col2, x + 5, y + i, w - 10, 6);
    for (let i = 3; i < w - 3; i += 5) { rect(c, '#fff8e8', x + i, y - 1, 2, 4); rect(c, '#fff8e8', x + i, y + h - 3, 2, 4); }
  };
  D.rugMat = (c, x, y, w, h, o, d) => { rr(c, d.col, x + 3, y + 6, w - 6, h - 12, 6, d.col2); rect(c, d.col2, x + 8, y + h / 2 - 1, w - 16, 2); };
  D.rugGreen = (c, x, y, w, h, o, d) => {
    rr(c, d.col2, x + 1, y + 1, w - 2, h - 2, 8); rr(c, d.col, x + 5, y + 5, w - 10, h - 10, 6);
    for (const [fx, fy] of [[.3, .3], [.7, .3], [.3, .7], [.7, .7]]) oval(c, d.col2, x + w * fx, y + h * fy, 6, 6);
    oval(c, '#fff6', x + w / 2, y + h / 2, 5, 5);
  };
  D.rugStar = (c, x, y, w, h, o, d) => {
    rr(c, d.col, x + 1, y + 1, w - 2, h - 2, 10); rr(c, d.col2, x + 6, y + 6, w - 12, h - 12, 7);
    const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) * 0.34;
    const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * 0.45 : R; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    poly(c, '#ffe28a', pts);
  };
  D.seat = (c, x, y, w, h, o, d) => { // back at top
    shadow(c, x, y, w, h);
    if (d.sofa) {
      rr(c, d.dark, x + 1, y + 3, w - 2, h - 5, 6); rr(c, d.dark, x, y + 8, 8, h - 10, 4); rr(c, d.dark, x + w - 8, y + 8, 8, h - 10, 4);
      rr(c, d.col, x + 8, y + 12, (w - 16) / 2 - 1, h - 18, 4); rr(c, d.col, x + w / 2 + 1, y + 12, (w - 16) / 2 - 1, h - 18, 4);
    } else if (d.arm) {
      rr(c, d.dark, x + 2, y + 3, w - 4, h - 5, 6); rr(c, d.dark, x + 1, y + 9, 7, h - 12, 4); rr(c, d.dark, x + w - 8, y + 9, 7, h - 12, 4);
      rr(c, d.col, x + 8, y + 11, w - 16, h - 17, 4);
    } else if (d.stool) { oval(c, d.dark, x + w / 2, y + h / 2 + 3, w * .34, h * .3); oval(c, d.col, x + w / 2, y + h / 2, w * .34, h * .3); }
    else { rr(c, d.col, x + 5, y + 8, w - 10, h - 13, 4); rr(c, d.dark, x + 4, y + 3, w - 8, 8, 3); rect(c, d.dark, x + 6, y + h - 6, 3, 4); rect(c, d.dark, x + w - 9, y + h - 6, 3, 4); }
  };
  D.tableRound = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); rect(c, d.dark, x + w / 2 - 3, y + h * .45, 6, h * .45); oval(c, d.dark, x + w / 2, y + h - 4, 9, 3);
    oval(c, d.dark, x + w / 2, y + h * .48, w * .44, h * .22); oval(c, d.col, x + w / 2, y + h * .43, w * .44, h * .22);
    oval(c, '#fff', x + w / 2 + 5, y + h * .38, 4, 2); oval(c, '#c0845a', x + w / 2 + 5, y + h * .38, 2.5, 1.2);
  };
  D.tableWood = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h);
    rect(c, d.dark, x + 5, y + h * .4, 5, h * .5); rect(c, d.dark, x + w - 10, y + h * .4, 5, h * .5);
    rr(c, d.dark, x + 1, y + h * .26 + 4, w - 2, 8, 3); rr(c, d.col, x + 1, y + h * .26, w - 2, 9, 3);
    rr(c, '#fff8ee', x + w * .3, y + h * .2, 12, 5, 2); oval(c, '#e66', x + w * .7, y + h * .24, 3, 2.5);
  };
  D.tableDining = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h);
    for (const lx of [x + 6, x + w - 12]) { rect(c, d.dark, lx, y + h * .5, 6, h * .42); }
    rr(c, d.dark, x + 2, y + h * .2 + 8, w - 4, h * .38, 5); rr(c, d.col, x + 2, y + h * .2, w - 4, h * .4, 5);
    rect(c, '#fff', x + w * .12, y + h * .28, w * .76, h * .12);
    oval(c, '#fff', x + w * .28, y + h * .42, 8, 3.5); oval(c, '#fff', x + w * .72, y + h * .42, 8, 3.5);
    rect(c, '#7ec8a0', x + w / 2 - 3, y + h * .2 - 8, 6, 9); oval(c, '#f27c9a', x + w / 2, y + h * .2 - 10, 6, 5);
  };
  D.chest = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h);
    rr(c, d.dark, x + 3, y + h * .42, w - 6, h * .5, 3); rr(c, d.col, x + 3, y + h * .3, w - 6, h * .22, 6);
    rect(c, d.dark, x + 8, y + h * .3, 3, h * .6); rect(c, d.dark, x + w - 11, y + h * .3, 3, h * .6);
    rr(c, '#f0cf5f', x + w / 2 - 3, y + h * .46, 6, 7, 2);
  };
  D.dresser = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h);
    rr(c, d.dark, x + 1, y - 8, w - 2, h + 2, 4); rr(c, d.col, x + 3, y - 6, w - 6, 10, 3);
    for (const [dx, dy] of [[4, 6], [w / 2 + 1, 6], [4, 17], [w / 2 + 1, 17]]) { rr(c, d.col, x + dx, y + dy - 8, w / 2 - 5, 9, 2, d.dark); oval(c, '#f0cf5f', x + dx + (w / 2 - 5) / 2, y + dy - 3, 1.8, 1.8); }
    oval(c, '#7ec8a0', x + w - 12, y - 11, 4, 4);
  };
  D.bookshelf = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h);
    rr(c, d.dark, x + 1, y - 38, w - 2, h + 38, 4); rect(c, '#3a2a22', x + 4, y - 35, w - 8, h + 32);
    const cols = ['#e86a6a', '#6aa6e8', '#f2c14e', '#7ec8a0', '#b88ae0', '#f29a5a'];
    for (let s = 0; s < 3; s++) {
      const sy = y - 35 + s * 24; rect(c, d.col, x + 3, sy + 22, w - 6, 3);
      let bx = x + 5, k = s * 3;
      while (bx < x + w - 9) { const bw = 4 + (k % 3), bh = 14 + (k * 7 % 6); rect(c, cols[k % 6], bx, sy + 22 - bh, bw, bh); bx += bw + 1; k++; }
    }
  };
  D.plant = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); const cx = x + w / 2, by = y + h - 3;
    const pot = () => { poly(c, d.pot || '#c8754c', [[cx - 9, by - 12], [cx + 9, by - 12], [cx + 6, by], [cx - 6, by]]); rect(c, 'rgba(255,255,255,.25)', cx - 9, by - 12, 18, 3); };
    pot();
    if (d.sub === 'leafy') { for (const [dx, dy, r] of [[-7, -20, 7], [7, -21, 7], [0, -27, 8], [-3, -17, 7], [5, -16, 6]]) oval(c, '#4fae5f', cx + dx, by + dy, r, r * .9); oval(c, '#7bd17d', cx - 2, by - 26, 4, 3); }
    else if (d.sub === 'tall') { rect(c, '#7a5638', cx - 2, by - 40, 4, 30); for (const [dx, dy, r] of [[-8, -42, 9], [8, -44, 9], [0, -52, 10], [0, -38, 9]]) oval(c, '#3f9a55', cx + dx, by + dy, r, r); oval(c, '#7bd17d', cx - 3, by - 54, 4, 3); }
    else if (d.sub === 'cactus') { rr(c, '#58b36a', cx - 5, by - 32, 10, 24, 5); rr(c, '#58b36a', cx - 11, by - 24, 5, 10, 3); rr(c, '#58b36a', cx + 6, by - 28, 5, 10, 3); oval(c, '#f27c9a', cx, by - 33, 3, 3); rect(c, '#2d6b3e', cx - 1, by - 28, 2, 16); }
    else { poly(c, '#9ad0e8', [[cx - 6, by - 20], [cx + 6, by - 20], [cx + 8, by - 3], [cx - 8, by - 3]]); rect(c, '#2d7a4a', cx - 1, by - 36, 2, 17); for (const [dx, dy, col] of [[-6, -34, '#f27c9a'], [5, -37, '#ffd34e'], [0, -41, '#fff'], [-9, -27, '#b88ae0']]) { oval(c, col, cx + dx, by + dy, 4.5, 4.5); oval(c, '#ffd34e', cx + dx, by + dy, 1.6, 1.6); } }
  };
  D.lamp = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); const cx = x + w / 2, by = y + h - 3;
    if (d.sub === 'lantern') {
      oval(c, '#5a4636', cx, by, 8, 3); rect(c, '#5a4636', cx - 1, by - 20, 2, 20); rect(c, '#5a4636', cx - 7, by - 24, 14, 3);
      rr(c, o.on ? '#ffe49a' : '#d9c9a0', cx - 6, by - 38, 12, 14, 3, '#5a4636'); poly(c, '#5a4636', [[cx - 8, by - 38], [cx + 8, by - 38], [cx, by - 45]]);
    } else {
      oval(c, '#5a4636', cx, by, 9, 3); rect(c, '#6b5a4a', cx - 1.5, by - 34, 3, 34);
      poly(c, o.on ? '#ffe49a' : d.col, [[cx - 8, by - 30], [cx + 8, by - 30], [cx + 5, by - 42], [cx - 5, by - 42]]); rect(c, 'rgba(255,255,255,.35)', cx - 6, by - 32, 12, 2);
    }
  };
  D.sconce = (c, x, y, w, h, o) => {
    const cx = x + w / 2; rr(c, '#8b6a4a', cx - 6, y + 22, 12, 6, 2); rect(c, '#8b6a4a', cx - 2, y + 14, 4, 10);
    poly(c, o.on ? '#ffe49a' : '#e8dcc0', [[cx - 6, y + 14], [cx + 6, y + 14], [cx + 4, y + 4], [cx - 4, y + 4]]);
  };
  D.painting = (c, x, y, w, h, o, d) => {
    rr(c, d.col, x + 3, y + 2, w - 6, h - 4, 3); const ix = x + 7, iy = y + 6, iw = w - 14, ih = h - 12;
    const g = c.createLinearGradient(0, iy, 0, iy + ih); g.addColorStop(0, d.sky || '#9ad0f0'); g.addColorStop(1, '#f6e6b8'); c.fillStyle = g; c.fillRect(ix, iy, iw, ih);
    poly(c, '#6cb36a', [[ix, iy + ih], [ix + iw * .35, iy + ih * .5], [ix + iw * .7, iy + ih]]); poly(c, '#4e9a58', [[ix + iw * .4, iy + ih], [ix + iw * .75, iy + ih * .45], [ix + iw, iy + ih]]);
    oval(c, '#ffe28a', ix + iw * .8, iy + ih * .25, 4, 4);
  };
  D.window = (c, x, y, w, h, o) => {
    const ph = phase(); const sky = ph === 'night' ? ['#1b2350', '#3b4a86'] : ph === 'evening' ? ['#f2a56a', '#f8d9a0'] : ph === 'morning' ? ['#bfe3f5', '#fff0c8'] : ['#8fd0f5', '#d6f0ff'];
    rr(c, '#fffaf0', x + 2, y, w - 4, h, 3, '#d8c8a8'); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]);
    c.fillStyle = g; c.fillRect(x + 6, y + 4, w - 12, h - 8);
    if (ph === 'night') { for (let i = 0; i < 5; i++) oval(c, '#fff', x + 12 + i * (w - 24) / 4, y + 9 + (i % 2) * 8, 1.2, 1.2); }
    else { oval(c, '#fff', x + w * .3, y + 14, 8, 4); oval(c, '#fff', x + w * .38, y + 12, 6, 4); }
    rect(c, '#fffaf0', x + w / 2 - 1.5, y + 4, 3, h - 8); rect(c, '#fffaf0', x + 6, y + h / 2 - 1, w - 12, 3);
    poly(c, '#f2a5b4', [[x + 2, y], [x + 12, y], [x + 8, y + h - 2], [x + 2, y + h - 2]]); poly(c, '#f2a5b4', [[x + w - 2, y], [x + w - 12, y], [x + w - 8, y + h - 2], [x + w - 2, y + h - 2]]);
  };
  D.mirror = (c, x, y, w, h, o, d) => {
    const cx = x + w / 2, cy = y + h / 2;
    oval(c, '#e9c25a', cx, cy, 13, 21); oval(c, '#cfe9f2', cx, cy, 10, 18); poly(c, 'rgba(255,255,255,.55)', [[cx - 6, cy - 6], [cx - 2, cy - 12], [cx + 1, cy - 12], [cx - 5, cy]]);
  };
  D.clock = (c, x, y, w, h) => {
    const cx = x + w / 2, cy = y + h / 2 - 2; const m = game.state?.time?.minutes || 0;
    oval(c, '#8b6a4a', cx, cy, 13, 13); oval(c, '#fffaf0', cx, cy, 10.5, 10.5);
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; rect(c, '#8b6a4a', cx + Math.cos(a) * 8 - .5, cy + Math.sin(a) * 8 - .5, 1.2, 1.2); }
    c.strokeStyle = '#4a3a30'; c.lineWidth = 2; c.lineCap = 'round';
    const ha = (m / 60 % 12) / 12 * Math.PI * 2 - Math.PI / 2, ma = (m % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ha) * 5, cy + Math.sin(ha) * 5); c.stroke();
    c.lineWidth = 1.3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ma) * 8, cy + Math.sin(ma) * 8); c.stroke();
  };
  D.wshelf = (c, x, y, w, h, o, d) => {
    rr(c, d.col, x + 2, y + 24, w - 4, 6, 2); rect(c, d.dark, x + 6, y + 30, 4, 5); rect(c, d.dark, x + w - 10, y + 30, 4, 5);
    rect(c, '#e86a6a', x + 8, y + 12, 5, 12); rect(c, '#6aa6e8', x + 13, y + 14, 5, 10); rr(c, '#fffaf0', x + w - 24, y + 17, 8, 7, 2); oval(c, '#4fae5f', x + w - 14, y + 19, 4, 5);
  };
  D.tv = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); rect(c, '#4a3a30', x + 8, y + h - 8, 5, 6); rect(c, '#4a3a30', x + w - 13, y + h - 8, 5, 6);
    rr(c, '#2b2b36', x + 3, y - 14, w - 6, h - 4, 4); const sx = x + 7, sy = y - 10, sw = w - 14, sh = h - 12;
    if (o.on) { const cols = ['#ff6b6b', '#ffd34e', '#6bd68c', '#6bb6ff', '#b88ae0']; const k = ((o.t || 0) * 2) | 0; for (let i = 0; i < 5; i++) rect(c, cols[(i + k) % 5], sx + sw / 5 * i, sy, sw / 5 + 1, sh); }
    else { rect(c, '#1c2230', sx, sy, sw, sh); rect(c, 'rgba(255,255,255,.12)', sx + 2, sy + 2, sw * .4, 3); }
  };
  D.piano = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); rr(c, '#2b2230', x + 1, y - 12, w - 2, h + 2, 4); rect(c, '#3a2f44', x + 4, y - 9, w - 8, 6);
    rect(c, '#fff', x + 5, y + 2, w - 10, 9);
    for (let i = 0; i < 9; i++) rect(c, '#ccc', x + 5 + i * (w - 10) / 9, y + 2, 1, 9);
    for (const i of [1, 2, 4, 5, 6, 8]) rect(c, '#222', x + 5 + i * (w - 10) / 9 - 2, y + 2, 4, 5);
    rect(c, '#2b2230', x + 6, y + h - 4, 4, 5); rect(c, '#2b2230', x + w - 10, y + h - 4, 4, 5);
  };
  D.aquarium = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); rr(c, '#8b6a4a', x + 2, y + h * .55, w - 4, h * .38, 3);
    rr(c, 'rgba(160,220,245,.85)', x + 3, y - 12, w - 6, h * .75, 4, '#fff'); rect(c, '#e8d6a4', x + 5, y + h * .55 - 6, w - 10, 5);
    const t = game.time || 0; const fx = x + w / 2 + Math.sin(t * 1.3) * (w * .25), fy = y + 6 + Math.sin(t * .9) * 4; const dir = Math.cos(t * 1.3) > 0 ? 1 : -1;
    oval(c, '#ff9a4e', fx, fy, 5, 3); poly(c, '#ff9a4e', [[fx - dir * 4, fy], [fx - dir * 9, fy - 3], [fx - dir * 9, fy + 3]]); oval(c, '#fff', fx + dir * 2, fy - 1, 1, 1);
    rect(c, '#3f9a55', x + 8, y + h * .55 - 18, 2, 14); rect(c, '#3f9a55', x + w - 12, y + h * .55 - 14, 2, 10);
    oval(c, 'rgba(255,255,255,.7)', x + w * .7, y + 10 - ((t * 8) % 14), 1.5, 1.5);
  };
  D.musicbox = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); const cx = x + w / 2, by = y + h - 4;
    rr(c, '#a8683c', cx - 11, by - 12, 22, 12, 3); rr(c, '#c98a56', cx - 11, by - 17, 22, 6, 3); oval(c, '#f0cf5f', cx, by - 7, 2.5, 2.5);
    if (o.on) { const t = game.time || 0; c.font = '12px sans-serif'; c.fillStyle = '#e86a9a'; c.fillText('♪', cx + Math.sin(t * 3) * 6, by - 22 - (t * 14 % 16)); c.fillText('♫', cx - 8 + Math.cos(t * 2) * 5, by - 24 - ((t * 14 + 8) % 16)); }
  };
  D.teddy = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); const cx = x + w / 2, by = y + h - 4;
    oval(c, '#b8794a', cx, by - 8, 9, 9); oval(c, '#e6c298', cx, by - 7, 5, 6); oval(c, '#b8794a', cx - 10, by - 6, 3.5, 3.5); oval(c, '#b8794a', cx + 10, by - 6, 3.5, 3.5);
    oval(c, '#b8794a', cx, by - 22, 8, 7.5); oval(c, '#b8794a', cx - 7, by - 28, 3, 3); oval(c, '#b8794a', cx + 7, by - 28, 3, 3);
    oval(c, '#e6c298', cx, by - 20, 4, 3); oval(c, '#3a2a22', cx - 3, by - 23, 1, 1); oval(c, '#3a2a22', cx + 3, by - 23, 1, 1); oval(c, '#3a2a22', cx, by - 21, 1.3, 1);
    poly(c, '#e86a6a', [[cx - 5, by - 15], [cx + 5, by - 15], [cx, by - 12]]);
  };
  D.fireplace = (c, x, y, w, h, o, d) => {
    shadow(c, x, y, w, h); rr(c, '#a9a3b0', x + 1, y - 26, w - 2, h + 26, 5); rr(c, '#8b8594', x - 1, y - 30, w + 2, 7, 3);
    rr(c, '#2b2230', x + 10, y - 12, w - 20, h + 8, 8);
    for (let i = 0; i < 4; i++) rect(c, '#bdb7c6', x + 3 + i * 14, y - 22 + (i % 2) * 7, 10, 5);
    rect(c, '#6b4a30', x + 15, y + h - 6, w - 30, 5);
    if (o.on) { const t = game.time || 0; for (let i = 0; i < 3; i++) { const fx = x + w / 2 + (i - 1) * 9, s = 1 + Math.sin(t * 7 + i * 2) * .25; oval(c, '#ff7a3a', fx, y + h - 12, 6, 10 * s); oval(c, '#ffd34e', fx, y + h - 9, 3.5, 6 * s); } }
  };

  // ---------- furniture catalogue ----------
  // [key,name,icon,w,h,type,buy,cosy,draw,opts]
  const CAT = [
    ['bed_cot', '小木床', '🛏️', 1, 2, 'bed', 180, 8, 'bed', { rot: 1, act: 'sleep', frame: '#a8683c', col: '#7fb6e8', col2: '#a9d0f5' }],
    ['bed_double', '双人软床', '🛏️', 2, 2, 'bed', 520, 14, 'bed', { rot: 1, act: 'sleep', frame: '#8a5a3c', col: '#f2a5b4', col2: '#ffd0da' }],
    ['bed_royal', '云朵大床', '👑', 2, 3, 'bed', 1200, 24, 'bed', { rot: 1, act: 'sleep', frame: '#e8d8b0', col: '#b8a2e8', col2: '#d8c8f5', fancy: 1 }],
    ['table_round', '圆边茶几', '☕', 1, 1, 'table', 90, 4, 'tableRound', { col: '#d9a566', dark: '#a8763c' }],
    ['table_wood', '长条木桌', '🪵', 2, 1, 'table', 160, 6, 'tableWood', { col: '#e0b070', dark: '#a8763c' }],
    ['table_dining', '大餐桌', '🍽️', 2, 2, 'table', 420, 12, 'tableDining', { col: '#c98a56', dark: '#8a5a3c' }],
    ['chair_wood', '小木椅', '🪑', 1, 1, 'chair', 60, 3, 'seat', { rot: 1, act: 'sit', col: '#e8c08a', dark: '#a8763c' }],
    ['stool_round', '蘑菇凳', '🍄', 1, 1, 'chair', 50, 3, 'seat', { rot: 1, act: 'sit', stool: 1, col: '#f27c6a', dark: '#c85a4a' }],
    ['armchair', '软垫扶手椅', '🛋️', 1, 1, 'chair', 240, 9, 'seat', { rot: 1, act: 'sit', arm: 1, col: '#9ad0a8', dark: '#6aa87c' }],
    ['sofa', '双人沙发', '🛋️', 2, 1, 'chair', 480, 14, 'seat', { rot: 1, act: 'sit', sofa: 1, col: '#f5b88a', dark: '#c98a5a' }],
    ['chest_wood', '储物箱', '📦', 1, 1, 'storage', 120, 4, 'chest', { act: 'chest', col: '#c98a56', dark: '#7a4e2e' }],
    ['dresser', '五斗柜', '🗄️', 2, 1, 'storage', 300, 8, 'dresser', { act: 'chest', col: '#e8c08a', dark: '#a8763c' }],
    ['bookshelf', '高高书架', '📚', 2, 1, 'storage', 380, 11, 'bookshelf', { col: '#c98a56', dark: '#6b4a30' }],
    ['plant_leaf', '圆叶盆栽', '🪴', 1, 1, 'plant', 70, 5, 'plant', { sub: 'leafy' }],
    ['plant_tree', '小盆景树', '🌳', 1, 1, 'plant', 160, 8, 'plant', { sub: 'tall', pot: '#a8763c' }],
    ['plant_cactus', '圆滚滚仙人掌', '🌵', 1, 1, 'plant', 80, 5, 'plant', { sub: 'cactus', pot: '#e8a85a' }],
    ['plant_vase', '野花花瓶', '💐', 1, 1, 'plant', 100, 6, 'plant', { sub: 'vase' }],
    ['lamp_floor', '暖光落地灯', '💡', 1, 1, 'lamp', 130, 7, 'lamp', { act: 'toggle', onDef: 1, col: '#f5d2a0', light: 1, glowY: 36 }],
    ['lamp_lantern', '小灯笼', '🏮', 1, 1, 'lamp', 90, 6, 'lamp', { act: 'toggle', onDef: 1, sub: 'lantern', light: 1, glowY: 30 }],
    ['rug_round', '奶油圆毯', '🟤', 2, 2, 'rug', 110, 6, 'rugRound', { rot: 1, col: '#f5d9b0', col2: '#e8b88a' }],
    ['rug_stripe', '彩虹长毯', '🌈', 2, 3, 'rug', 210, 9, 'rugStripe', { rot: 1, col: '#9ad0f0', col2: '#f5b0c8' }],
    ['rug_mat', '小门垫', '🟫', 1, 1, 'rug', 40, 2, 'rugMat', { rot: 1, col: '#e8c08a', col2: '#a8763c' }],
    ['rug_green', '三叶草毯', '🍀', 2, 2, 'rug', 150, 7, 'rugGreen', { rot: 1, col: '#9bd08a', col2: '#5fa66a' }],
    ['rug_star', '星星大地毯', '⭐', 2, 3, 'rug', 360, 13, 'rugStar', { rot: 1, col: '#6a5ac8', col2: '#8a7ae0' }],
    ['w_painting', '山谷小画', '🖼️', 2, 1, 'wall', 140, 6, 'painting', { wall: 1, col: '#c98a56' }],
    ['w_painting2', '黄昏海景画', '🌅', 2, 1, 'wall', 180, 7, 'painting', { wall: 1, col: '#e8d8b0', sky: '#f6a56a' }],
    ['w_window', '花边窗户', '🪟', 2, 1, 'wall', 200, 8, 'window', { wall: 1 }],
    ['w_mirror', '金边魔镜', '🪞', 1, 1, 'wall', 220, 7, 'mirror', { wall: 1, act: 'mirror' }],
    ['w_clock', '圆圆挂钟', '🕰️', 1, 1, 'wall', 110, 4, 'clock', { wall: 1, noflip: 1 }],
    ['w_sconce', '壁灯', '🔆', 1, 1, 'wall', 100, 5, 'sconce', { wall: 1, act: 'toggle', onDef: 1, light: 1, glowY: 20 }],
    ['w_shelf', '壁挂小搁板', '🧺', 2, 1, 'wall', 120, 5, 'wshelf', { wall: 1, col: '#c98a56', dark: '#7a4e2e' }],
    ['fun_tv', '方块电视', '📺', 2, 1, 'fun', 450, 10, 'tv', { act: 'toggle' }],
    ['fun_piano', '小立式钢琴', '🎹', 2, 1, 'fun', 900, 16, 'piano', { act: 'play' }],
    ['fun_aquarium', '鱼缸', '🐠', 1, 1, 'fun', 320, 12, 'aquarium', { act: 'look' }],
    ['fun_musicbox', '八音盒', '🎼', 1, 1, 'fun', 150, 6, 'musicbox', { act: 'toggle' }],
    ['fun_teddy', '抱抱熊', '🧸', 1, 1, 'fun', 110, 6, 'teddy', { act: 'hug' }],
    ['fun_fireplace', '石砌壁炉', '🔥', 2, 1, 'fun', 700, 18, 'fireplace', { act: 'toggle' }],
  ];
  const FD = {}; // item id -> def
  for (const a of CAT) {
    const d = { key: a[0], id: 'fn_' + a[0], name: a[1], icon: a[2], fw: a[3], fh: a[4], type: a[5], buy: a[6], cosy: a[7], draw: a[8], ...a[9] };
    d.solid = !(d.type === 'rug' || d.wall);
    FD[d.id] = d;
  }
  const TYPE_NAME = { bed: '床', table: '桌子', chair: '座椅', storage: '收纳', plant: '植物', lamp: '灯', rug: '地毯', wall: '墙饰', fun: '趣味' };

  const WALLS = [
    { id: 'cream', name: '奶油白', buy: 0, base: '#f4e8d0', acc: '#e8d6b4', pat: 'plain', cosy: 1 },
    { id: 'sky', name: '天空蓝条纹', buy: 120, base: '#cfe6f5', acc: '#a9d0ea', pat: 'stripe', cosy: 2 },
    { id: 'mint', name: '薄荷圆点', buy: 150, base: '#d5f0dc', acc: '#aedcba', pat: 'dots', cosy: 2 },
    { id: 'rose', name: '玫瑰小花', buy: 180, base: '#f8d8de', acc: '#ee9fb0', pat: 'flower', cosy: 3 },
    { id: 'brick', name: '暖砖墙', buy: 200, base: '#c97b5c', acc: '#a65f45', pat: 'brick', cosy: 3 },
    { id: 'wave', name: '海浪纹', buy: 220, base: '#bfe3e8', acc: '#7fc0cc', pat: 'wave', cosy: 3 },
    { id: 'night', name: '星夜深蓝', buy: 260, base: '#2f3a68', acc: '#ffe28a', pat: 'stars', cosy: 4 },
  ];
  const FLOORS = [
    { id: 'wood', name: '原木地板', buy: 0, a: '#d9a566', b: '#c8935a', pat: 'planks', cosy: 1 },
    { id: 'light', name: '浅橡木', buy: 100, a: '#ecd3a3', b: '#d9bd88', pat: 'planks', cosy: 2 },
    { id: 'check', name: '奶茶格子', buy: 140, a: '#f1e3c4', b: '#c9a779', pat: 'check', cosy: 2 },
    { id: 'pink', name: '粉粉格子', buy: 160, a: '#fde0e6', b: '#f5b5c4', pat: 'check', cosy: 3 },
    { id: 'tile', name: '海蓝瓷砖', buy: 180, a: '#c4dcea', b: '#9cc2d8', pat: 'tile', cosy: 3 },
    { id: 'grass', name: '草坪地毯', buy: 200, a: '#a6d085', b: '#8fc06f', pat: 'carpet', cosy: 4 },
    { id: 'dark', name: '深胡桃木', buy: 240, a: '#8a5a3c', b: '#74492f', pat: 'planks', cosy: 3 },
  ];
  const WD = Object.fromEntries(WALLS.map((w) => [w.id, w]));
  const FL = Object.fromEntries(FLOORS.map((w) => [w.id, w]));

  // ---------- items ----------
  function startHold(id) {
    if (game.scene?.id !== 'home') { toast('回到小屋里才能摆放家具哦', '🏠'); return false; }
    enterEdit(); setHold({ id, r: 0 }); return false;
  }
  for (const d of Object.values(FD)) {
    game.items?.define?.({ id: d.id, name: d.name, icon: d.icon, cat: 'furniture', buy: d.buy, sell: Math.floor(d.buy * 0.4), shop: 'furniture',
      desc: `${TYPE_NAME[d.type]} · ${d.fw}×${d.fh} 格 · 舒适度 +${d.cosy}`, use: () => startHold(d.id) });
  }
  for (const w of WALLS) if (w.buy) game.items?.define?.({ id: 'wp_' + w.id, name: '墙纸·' + w.name, icon: '🎨', cat: 'furniture', buy: w.buy, sell: Math.floor(w.buy * 0.4), shop: 'furniture', desc: '使用后解锁并贴上这款墙纸', use: () => { unlockStyle('wall', w.id); applyStyle('wall', w.id); return true; } });
  for (const f of FLOORS) if (f.buy) game.items?.define?.({ id: 'fl_' + f.id, name: '地板·' + f.name, icon: '🟫', cat: 'furniture', buy: f.buy, sell: Math.floor(f.buy * 0.4), shop: 'furniture', desc: '使用后解锁并铺上这款地板', use: () => { unlockStyle('floor', f.id); applyStyle('floor', f.id); return true; } });

  function unlockStyle(kind, id) { const s = S(); const k = kind === 'wall' ? 'ownW' : 'ownF'; if (!s[k].includes(id)) s[k].push(id); }
  function applyStyle(kind, id) { const s = S(); s[kind] = id; bgKey = ''; game.save?.(); sfx('pop'); toast((kind === 'wall' ? '换上了墙纸：' : '换上了地板：') + (kind === 'wall' ? WD : FL)[id].name, '🎨'); }

  // ---------- geometry ----------
  const fp = (d, r) => (d.rot && r % 2 ? [d.fh, d.fw] : [d.fw, d.fh]);
  const dims = () => SIZES[S().size] || SIZES[0];
  let occ = new Set();
  const doorCols = () => { const w = dims()[0]; return [w / 2 - 1, w / 2]; };

  function canPlace(d, r, x, y, ignoreU) {
    const [w, h] = dims(); const [fw, fh] = fp(d, r);
    if (d.wall) {
      if (y !== 0 || x < 0 || x + fw > w) return false;
      return !S().placed.some((p) => p.u !== ignoreU && FD[p.id]?.wall && x < p.x + fp(FD[p.id], p.r)[0] && p.x < x + fw);
    }
    if (x < 0 || y < WALL_ROWS || x + fw > w || y + fh > h) return false;
    const isRug = d.type === 'rug';
    for (const p of S().placed) {
      if (p.u === ignoreU) continue; const q = FD[p.id]; if (!q || q.wall) continue;
      const [qw, qh] = fp(q, p.r);
      if (x < p.x + qw && p.x < x + fw && y < p.y + qh && p.y < y + fh) { if (isRug ? q.type === 'rug' : q.solid) { if (isRug || d.solid) return false; } }
    }
    if (d.solid) {
      const [c0, c1] = doorCols();
      if (y + fh > h - 2 && x < c1 + 1 && c0 < x + fw) return false;
      const px = game.player?.x / T, py = game.player?.y / T;
      if (game.scene?.id === 'home' && px >= x && px < x + fw && py >= y && py < y + fh) return false;
    }
    return true;
  }

  // ---------- scene ----------
  const scene = {
    id: 'home', name: '我的小屋', w: 12, h: 10, music: 'home', spawn: { x: 6 * T, y: 9 * T }, arrivals: {}, spots: {}, portals: [],
    drawGround(ctx, view) { drawRoom(ctx, view); },
    drawOver(ctx) { drawGlow(ctx); },
    isSolid(px, py) {
      const W = scene.w * T, H = scene.h * T;
      if (px < 6 || px > W - 6 || py < WALL_ROWS * T + 14) return true;
      if (py > H - 4) { const dx = (scene.w / 2 - 1) * T; return !(px > dx + 4 && px < dx + 2 * T - 4 && py < H + 14); }
      return occ.has(((py / T) | 0) * 64 + ((px / T) | 0));
    },
    onEnter() { applySize(); rebuild(); setHudVisible(true); firstEntry(); },
    onLeave() { if (edit) exitEdit(); unsit(true); setHudVisible(false); },
  };
  function applySize() {
    const [w, h] = dims(); scene.w = w; scene.h = h;
    const dx = (w / 2 - 1) * T, ax = w / 2 * T, ay = (h - 1) * T + 2;
    scene.portals = [{ x: dx, y: h * T - 14, w: 2 * T, h: 26, to: 'farm', label: '农场' }];
    scene.spawn = { x: ax, y: ay }; scene.arrivals = { farm: { x: ax, y: ay }, town: { x: ax, y: ay } };
    scene.spots = { npc1: { x: 3 * T, y: 5 * T }, npc2: { x: (w - 3) * T, y: 5 * T }, npc3: { x: 3 * T, y: (h - 3) * T }, npc4: { x: (w - 3) * T, y: (h - 3) * T } };
  }
  game.registerScene?.(scene);
  try { applySize(); } catch (e) { /* state not ready yet; onEnter re-applies */ }

  // ---------- room rendering (cached) ----------
  let bg = null, bgKey = '';
  function buildBg() {
    const s = S(); const [w, h] = dims(); const W = w * T, H = h * T;
    bg = document.createElement('canvas'); bg.width = W; bg.height = H + 18; const c = bg.getContext('2d');
    const wl = WD[s.wall] || WALLS[0], fl = FL[s.floor] || FLOORS[0];
    // floor
    for (let j = WALL_ROWS; j < h; j++) for (let i = 0; i < w; i++) {
      const x = i * T, y = j * T;
      if (fl.pat === 'check') { rect(c, (i + j) % 2 ? fl.b : fl.a, x, y, T, T); }
      else if (fl.pat === 'tile') { rect(c, fl.a, x, y, T, T); c.strokeStyle = fl.b; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, T - 2, T - 2); rect(c, 'rgba(255,255,255,.3)', x + 4, y + 4, 8, 3); }
      else if (fl.pat === 'carpet') { rect(c, (i + j) % 2 ? fl.b : fl.a, x, y, T, T); for (let k = 0; k < 5; k++) rect(c, 'rgba(255,255,255,.18)', x + ((k * 13 + i * 7) % 28), y + ((k * 9 + j * 5) % 28), 2, 2); }
      else { rect(c, fl.a, x, y, T, T); for (let k = 0; k < 4; k++) { rect(c, fl.b, x, y + k * 8, T, 1.5); rect(c, fl.b, x + ((k + i + j) % 2 ? 10 : 22), y + k * 8, 1.5, 8); } }
    }
    // wall
    const WH = WALL_ROWS * T; rect(c, wl.base, 0, 0, W, WH);
    c.fillStyle = wl.acc;
    if (wl.pat === 'stripe') for (let x = 0; x < W; x += 16) c.fillRect(x, 0, 8, WH);
    else if (wl.pat === 'dots') for (let y = 8; y < WH; y += 16) for (let x = (y / 16 % 2) * 8 + 4; x < W; x += 16) { c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }
    else if (wl.pat === 'flower') for (let y = 10; y < WH - 8; y += 20) for (let x = (y / 20 % 2) * 12 + 6; x < W; x += 24) { for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2.2, 0, 7); c.fill(); } oval(c, '#ffe28a', x, y, 1.8, 1.8); c.fillStyle = wl.acc; }
    else if (wl.pat === 'brick') { for (let y = 0; y < WH; y += 10) { rect(c, wl.acc, 0, y + 9, W, 1.5); for (let x = (y / 10 % 2) * 12; x < W; x += 24) rect(c, wl.acc, x, y, 1.5, 10); } }
    else if (wl.pat === 'wave') for (let y = 8; y < WH; y += 12) { c.strokeStyle = wl.acc; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W; x += 4) c.lineTo(x, y + Math.sin(x / 6 + y) * 2.5); c.stroke(); }
    else if (wl.pat === 'stars') for (let k = 0; k < W / 12; k++) { const x = (k * 53) % W, y = 6 + (k * 29) % (WH - 16); oval(c, wl.acc, x, y, 1.4 + (k % 3) * .5, 1.4 + (k % 3) * .5); }
    rect(c, 'rgba(0,0,0,.12)', 0, WH - 12, W, 12); rect(c, 'rgba(255,255,255,.35)', 0, WH - 12, W, 2);
    rect(c, '#8b6a4a', 0, WH - 8, W, 8); rect(c, 'rgba(255,255,255,.25)', 0, WH - 8, W, 2);
    rect(c, '#8b6a4a', 0, 0, W, 4);
    const g = c.createLinearGradient(0, WH, 0, WH + 14); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, WH, W, 14);
    // side + bottom frame with door
    rect(c, '#8b6a4a', 0, 0, 4, H); rect(c, '#8b6a4a', W - 4, 0, 4, H);
    rect(c, '#8b6a4a', 0, H, W, 14); rect(c, '#6b4e34', 0, H + 10, W, 4);
    const dx = (w / 2 - 1) * T; rect(c, '#f3dfae', dx, H - 2, 2 * T, 16); rect(c, '#e0c488', dx + 4, H + 2, 2 * T - 8, 6);
    rect(c, '#6b4e34', dx - 4, H - 4, 4, 18); rect(c, '#6b4e34', dx + 2 * T, H - 4, 4, 18);
    rr(c, '#c0453a', dx + 8, H - T + 8, 2 * T - 16, 18, 5); rect(c, 'rgba(255,255,255,.3)', dx + 12, H - T + 11, 2 * T - 24, 2);
    bgKey = `${w}x${h}|${s.wall}|${s.floor}`;
  }
  const curKey = () => { const s = S(); const [w, h] = dims(); return `${w}x${h}|${s.wall}|${s.floor}`; };
  function drawRoom(ctx, view) {
    ctx.fillStyle = '#2b2233'; ctx.fillRect(view.x - 2, view.y - 2, view.w + 4, view.h + 4);
    if (!bg || bgKey !== curKey()) buildBg();
    ctx.drawImage(bg, 0, 0);
    const t = game.time || 0;
    for (const p of S().placed) { const d = FD[p.id]; if (d && d.type === 'rug') drawItem(ctx, d, p, t, 1); }
  }
  function drawGlow(ctx) {
    const ph = phase(); const a = ph === 'night' ? 0.34 : ph === 'evening' ? 0.26 : 0.12;
    ctx.save();
    for (const p of S().placed) {
      const d = FD[p.id]; if (!d || !d.light || !isOn(p, d)) continue; const [fw] = fp(d, p.r);
      const cx = (p.x + fw / 2) * T, cy = d.wall ? 30 : (p.y + 1) * T - d.glowY, R = 96;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, R); g.addColorStop(0, `rgba(255,224,140,${a})`); g.addColorStop(1, 'rgba(255,224,140,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    for (const p of S().placed) {
      const d = FD[p.id]; if (d?.draw === 'fireplace' && isOn(p, d)) { const cx = (p.x + 1) * T, cy = (p.y + 1) * T - 8; const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 110); g.addColorStop(0, `rgba(255,150,70,${a + 0.1})`); g.addColorStop(1, 'rgba(255,150,70,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 110, cy - 110, 220, 220); }
    }
    ctx.restore();
  }
  const isOn = (p, d) => (p.on === undefined ? !!d.onDef : p.on);

  function drawItem(c, d, p, t, alpha) {
    const [fw, fh] = fp(d, p.r); const o = { r: p.r, on: isOn(p, d), t };
    let x = p.x * T, y = p.y * T, w = fw * T, h = fh * T;
    if (d.wall) { y = 8; h = 44; }
    c.save(); if (alpha < 1) c.globalAlpha = alpha;
    if (d.rot) {
      const cw = p.r % 2 ? h : w, ch = p.r % 2 ? w : h;
      c.translate(x + w / 2, y + h / 2); c.rotate(p.r * Math.PI / 2); D[d.draw](c, -cw / 2, -ch / 2, cw, ch, o, d);
    } else {
      if (p.r % 2 && !d.noflip) { c.translate(x + w, 0); c.scale(-1, 1); x = 0; }
      D[d.draw](c, x, y, w, h, o, d);
    }
    c.restore();
  }

  // ---------- entities ----------
  let entIds = [];
  const PROMPT = { sleep: '睡觉', sit: '坐下', toggle: '开关', chest: '打开', mirror: '照镜子', play: '弹奏', hug: '抱抱', look: '看看' };
  function rebuild() {
    for (const id of entIds) game.removeEntity?.(id);
    entIds = []; occ = new Set();
    for (const p of S().placed) {
      const d = FD[p.id]; if (!d) continue; const [fw, fh] = fp(d, p.r);
      if (d.solid) for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) occ.add((p.y + j) * 64 + p.x + i);
      if (d.type === 'rug') continue;
      const e = { id: 'home_f_' + p.u, scene: 'home', x: (p.x + fw / 2) * T, y: d.wall ? 62 : (p.y + fh) * T - 2, w: 2, h: 2, solid: false, radius: d.wall ? 60 : 52,
        prompt: PROMPT[d.act] || '', draw: (c, t) => drawItem(c, d, p, t, 1) };
      if (d.act) e.interact = () => { if (!edit) act(p, d); };
      game.addEntity?.(e); entIds.push(e.id);
    }
    if (edit) updateBar();
  }

  // ---------- interactions ----------
  function act(p, d) {
    switch (d.act) {
      case 'sleep': return sleep();
      case 'sit': return sit(p, d);
      case 'toggle': p.on = !isOn(p, d); sfx('click'); game.save?.(); return;
      case 'chest': sfx('open'); return openChest();
      case 'mirror': sfx('pop'); return game.emit('look:open');
      case 'play': sfx('chirp'); toast('♪ 叮叮咚咚～啾啾弹了一小段曲子', '🎹'); return;
      case 'hug': sfx('pop'); toast('抱抱熊软软的，心情变好了', '🧸'); return;
      case 'look': toast('小鱼悠闲地游来游去', '🐠'); return;
    }
  }
  let fade = null;
  async function sleep() {
    if (fade) return;
    const ok = (await game.ui?.confirm?.('现在去睡觉吗？睡一觉会进入新的一天。')) ?? true;
    if (!ok) return;
    game.player.frozen = true; fade = { a: 0, ph: 0, t: 0 };
  }
  function sit(p, d) {
    if (sitting) return; const [fw, fh] = fp(d, p.r);
    sitting = { px: game.player.x, py: game.player.y, frozen: game.player.frozen, at: performance.now() };
    const dirs = ['down', 'left', 'up', 'right'];
    game.player.x = (p.x + fw / 2) * T; game.player.y = (p.y + fh / 2) * T + 8; game.player.dir = dirs[p.r % 4]; game.player.frozen = true;
    sfx('pop'); toast('坐下休息一会儿…（按任意键或点一下起身）', '🪑');
  }
  let sitting = null;
  function unsit(silent) {
    if (!sitting) return; const s = sitting; sitting = null;
    game.player.x = s.px; game.player.y = s.py; game.player.frozen = !!s.frozen && !silent ? s.frozen : false;
  }

  // ---------- chest panel ----------
  function openChest() {
    game.ui?.openPanel?.({ id: 'home-chest', title: '📦 储物箱', width: 560, render(body) { chestRender(body); } });
  }
  function chestRender(body) {
    body.innerHTML = ''; const chest = S().chest;
    const col = (title, rows, label, fn) => {
      const box = el('div', 'home-col'); box.append(el('div', 'home-colh', title));
      if (!rows.length) box.append(el('div', 'cv-muted', '空空的'));
      for (const r of rows) {
        const row = el('div', 'home-row'); row.append(el('span', '', `${r.icon} ${r.name} ×${r.n}`));
        const b1 = el('button', 'cv-btn', label + '1'), b2 = el('button', 'cv-btn', label + '全部');
        b1.onclick = () => { fn(r.id, 1); chestRender(body); }; b2.onclick = () => { fn(r.id, r.n); chestRender(body); };
        row.append(b1, b2); box.append(row);
      }
      return box;
    };
    const inv = (game.inv?.list?.() || []).map((e) => ({ id: e.id, n: e.count, icon: e.def?.icon || '❔', name: e.def?.name || e.id }));
    const stored = Object.entries(chest).filter(([, n]) => n > 0).map(([id, n]) => { const df = game.items?.get?.(id); return { id, n, icon: df?.icon || '❔', name: df?.name || id }; });
    const wrap = el('div', 'home-cols');
    wrap.append(col('🎒 背包', inv, '存', (id, n) => { if (game.inv.remove(id, n)) chest[id] = (chest[id] || 0) + n; game.save?.(); }),
      col('📦 箱子', stored, '取', (id, n) => { n = Math.min(n, chest[id] || 0); if (n > 0) { chest[id] -= n; if (!chest[id]) delete chest[id]; game.inv.add(id, n); } game.save?.(); }));
    body.append(wrap);
  }

  // ---------- cosiness ----------
  const TITLES = [[0, '空空如也'], [20, '简朴小窝'], [50, '温馨小屋'], [100, '舒适之家'], [170, '甜蜜暖窝'], [260, '梦幻啾巢'], [360, '啾啾谷传说之家']];
  function cosyScore() {
    const s = S(); let v = 0; const types = new Set(), ids = new Set();
    for (const p of s.placed) { const d = FD[p.id]; if (!d) continue; v += d.cosy; types.add(d.type); ids.add(d.id); if (d.light && isOn(p, d)) v += 2; }
    v += types.size * 4 + ids.size + (WD[s.wall]?.cosy || 0) + (FL[s.floor]?.cosy || 0) + s.size * 6;
    return Math.round(v);
  }
  const cosyTitle = (v) => { let t = TITLES[0]; for (const x of TITLES) if (v >= x[0]) t = x; const i = TITLES.indexOf(t); return { title: t[1], next: TITLES[i + 1] }; };

  // ---------- DOM helpers + css ----------
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  const CSS = `
.home-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:60;max-width:96vw;width:640px;background:rgba(255,248,232,.96);border:2px solid #c9a779;border-radius:14px;padding:8px 10px;box-shadow:0 4px 16px rgba(0,0,0,.3);font-family:inherit;color:#5a4636;touch-action:manipulation}
.home-bar .home-top{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px;font-size:13px}
.home-bar .home-top b{flex:1;min-width:120px}
.home-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}
.home-chip{flex:0 0 auto;min-width:62px;min-height:58px;border:2px solid #e0cba4;border-radius:10px;background:#fff;padding:4px 6px;text-align:center;font-size:11px;cursor:pointer;line-height:1.25}
.home-chip span{display:block;font-size:22px}.home-chip.sel{border-color:#e8793a;background:#fff0dc}
.home-bar button.cv-btn{min-height:36px;padding:4px 10px}
.home-col{flex:1;min-width:0}.home-cols{display:flex;gap:12px;flex-wrap:wrap}.home-cols>div{min-width:230px}
.home-colh{font-weight:700;margin-bottom:6px}.home-row{display:flex;gap:6px;align-items:center;margin:4px 0}.home-row span{flex:1;min-width:0}
.home-styles{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.home-style{min-width:92px}.home-style.cur{outline:3px solid #e8793a}
.home-score{font-size:30px;font-weight:800;color:#e8793a}`;
  function addCss() { if (game.ui?.addStyle) game.ui.addStyle(CSS); else { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); } }

  // ---------- menu panel ----------
  function openMenu() {
    if (game.scene?.id !== 'home') { toast('回到自己的小屋才能布置哦', '🏠'); return; }
    game.ui?.openPanel?.({ id: 'home-menu', title: '🛋️ 我的小屋', width: 560, render(body, panel) { menuRender(body, panel); } });
  }
  function menuRender(body, panel) {
    body.innerHTML = ''; const s = S(); const v = cosyScore(); const ct = cosyTitle(v);
    const card = el('div', 'cv-card'); card.append(el('div', 'home-score', `舒适度 ${v}`), el('div', '', `称号：${ct.title}`));
    if (ct.next) card.append(el('div', 'cv-muted', `再 +${ct.next[0] - v} 升级为「${ct.next[1]}」`));
    const cnt = {}; for (const p of s.placed) { const d = FD[p.id]; if (d) cnt[d.type] = (cnt[d.type] || 0) + 1; }
    card.append(el('div', 'cv-muted', '已摆放：' + (Object.keys(cnt).map((k) => `${TYPE_NAME[k]}×${cnt[k]}`).join('  ') || '还没有家具')));
    body.append(card);
    const row = el('div', 'cv-row'); const be = el('button', 'cv-btn primary', '🛋️ 进入布置模式');
    be.onclick = () => { game.ui?.closePanel?.('home-menu'); enterEdit(); }; row.append(be);
    const [w, h] = dims();
    if (s.size < 2) {
      const [nw, nh] = SIZES[s.size + 1]; const cost = EXPAND_COST[s.size]; const bx = el('button', 'cv-btn', `🏗️ 扩建到 ${nw}×${nh}（🌰${cost}）`);
      bx.onclick = async () => {
        if ((game.coins?.get?.() ?? 0) < cost) { toast('松果不够扩建哦', '🌰'); return; }
        if (!(await game.ui?.confirm?.(`花 ${cost} 松果把小屋扩建到 ${nw}×${nh} 吗？`) ?? true)) return;
        if (!game.coins.spend(cost)) return; s.size++; bgKey = ''; applySize(); rebuild(); game.save?.(); sfx('success'); toast(`小屋扩建啦！现在是 ${nw}×${nh}`, '🏗️'); menuRender(body, panel);
        game.player.x = scene.spawn.x; game.player.y = scene.spawn.y - 20;
      };
      row.append(bx);
    } else row.append(el('span', 'cv-muted', `小屋已是最大尺寸 ${w}×${h}`));
    body.append(row);
    const styleSec = (title, list, kind, own, cur) => {
      body.append(el('div', 'home-colh', title)); const box = el('div', 'home-styles');
      for (const st of list) {
        const owned = own.includes(st.id); const b = el('button', 'cv-btn home-style' + (cur === st.id ? ' cur' : ''), owned ? st.name : `${st.name} 🌰${st.buy}`);
        b.onclick = async () => {
          if (!owned) { if ((game.coins?.get?.() ?? 0) < st.buy) { toast('松果不够哦', '🌰'); return; } if (!game.coins.spend(st.buy)) return; unlockStyle(kind, st.id); sfx('coin'); }
          applyStyle(kind, st.id); menuRender(body, panel);
        };
        box.append(b);
      }
      body.append(box);
    };
    styleSec('🎨 墙纸（商店也有售）', WALLS, 'wall', s.ownW, s.wall); styleSec('🟫 地板', FLOORS, 'floor', s.ownF, s.floor);
    body.append(el('div', 'cv-muted', '小提示：在家具店 🛒 买新家具，进入布置模式即可摆放；地毯可以踩上去，其他家具是实心的。'));
  }

  // ---------- edit mode ----------
  let edit = false, hold = null, hov = { x: 0, y: 0, on: false }, bar = null, prevFrozen = false, hudEl = null;
  function enterEdit() {
    if (game.scene?.id !== 'home' || edit) return;
    unsit(true); edit = true; prevFrozen = !!game.player.frozen; game.player.frozen = true;
    bar = el('div', 'home-bar'); document.body.append(bar); updateBar(); sfx('open');
  }
  function exitEdit() {
    if (!edit) return; cancelHold(); edit = false; game.player.frozen = prevFrozen;
    bar?.remove(); bar = null; game.save?.(); rebuild();
  }
  function setHold(h) { cancelHold(); hold = h; updateBar(); }
  function cancelHold() {
    if (hold?.orig) { S().placed.push(hold.orig); rebuild(); }
    hold = null; updateBar();
  }
  function updateBar() {
    if (!edit || !bar) return; bar.innerHTML = '';
    const top = el('div', 'home-top'); top.append(el('b', '', `🛋️ 布置 · 舒适度 ${cosyScore()}（${cosyTitle(cosyScore()).title}）`));
    const bRot = el('button', 'cv-btn', '↻ 旋转'); bRot.onclick = rotate;
    const bPick = el('button', 'cv-btn', '📥 收回'); bPick.onclick = pickupHold;
    const bMenu = el('button', 'cv-btn', '🎨'); bMenu.title = '墙纸/地板/扩建'; bMenu.onclick = () => { exitEdit(); openMenu(); };
    const bDone = el('button', 'cv-btn primary', '✔ 完成'); bDone.onclick = exitEdit;
    top.append(bRot, bPick, bMenu, bDone); bar.append(top);
    bar.append(el('div', 'cv-muted', hold ? `${FD[hold.id].name}：点地面放下（红色=放不下），R / ↻ 旋转` : '点下方家具来摆放，或直接点屋里的家具来移动'));
    const chips = el('div', 'home-chips'); let any = false;
    for (const e of game.inv?.list?.() || []) {
      const d = FD[e.id]; if (!d) continue; any = true;
      const c = el('div', 'home-chip' + (hold && !hold.orig && hold.id === d.id ? ' sel' : '')); c.append(el('span', '', d.icon), document.createTextNode(`${d.name} ×${e.count}`));
      c.onclick = () => { if (hold && !hold.orig && hold.id === d.id) { cancelHold(); } else setHold({ id: d.id, r: 0 }); };
      chips.append(c);
    }
    if (!any) chips.append(el('span', 'cv-muted', '背包里没有家具了，去家具店逛逛吧～'));
    bar.append(chips);
  }
  function rotate() { if (hold) { hold.r = (hold.r + 1) % 4; sfx('click'); } }
  function pickupHold() {
    if (!hold) { toast('先点一件屋里的家具，再按「收回」', '📥'); return; }
    if (hold.orig) { game.inv.add(hold.id, 1); hold.orig = null; toast('收回背包啦', '📥'); }
    hold = null; rebuild(); game.save?.(); updateBar();
  }
  function anchor() {
    const d = FD[hold.id]; const [fw, fh] = fp(d, hold.r);
    return d.wall ? { x: Math.max(0, Math.min(dims()[0] - fw, hov.x - ((fw - 1) >> 1))), y: 0 } : { x: hov.x - ((fw - 1) >> 1), y: hov.y - ((fh - 1) >> 1) };
  }
  function place() {
    if (!hold) return; const d = FD[hold.id]; const a = anchor();
    if (!canPlace(d, hold.r, a.x, a.y, hold.orig?.u)) { sfx('fail'); toast('这里放不下哦', '🚫'); return; }
    const s = S(); let fresh = false;
    if (hold.orig) { s.placed.push({ ...hold.orig, x: a.x, y: a.y, r: hold.r }); hold.orig = null; }
    else { if (!game.inv.remove(hold.id, 1)) { toast('背包里没有这件家具了', '🎒'); hold = null; updateBar(); return; } s.placed.push({ u: s.uid++, id: hold.id, x: a.x, y: a.y, r: hold.r }); fresh = true; }
    sfx('pop'); rebuild(); game.save?.();
    if (fresh) game.emit('furniture:place', { id: hold.id });
    if (!fresh || game.inv.count(hold.id) <= 0) hold = null;
    updateBar();
  }
  function pickAt(tx, ty) {
    const s = S(); let best = null;
    for (const p of s.placed) {
      const d = FD[p.id]; if (!d) continue; const [fw, fh] = fp(d, p.r);
      const hit = d.wall ? (ty < WALL_ROWS && tx >= p.x && tx < p.x + fw) : (tx >= p.x && tx < p.x + fw && ty >= p.y && ty < p.y + fh);
      if (hit && (!best || (d.type !== 'rug' && FD[best.id].type === 'rug'))) best = p;
    }
    if (!best) return;
    s.placed.splice(s.placed.indexOf(best), 1); rebuild();
    hold = { id: best.id, r: best.r, orig: best }; updateBar(); sfx('click');
  }

  // ---------- pointer / key routing ----------
  const getCv = () => game.canvas || document.getElementById('game') || document.querySelector('canvas');
  function tileOf(e) {
    const cv = getCv(); const r = cv.getBoundingClientRect(); const v = game.view, cam = game.camera;
    const wx = cam.x + (e.clientX - r.left) / r.width * v.w, wy = cam.y + (e.clientY - r.top) / r.height * v.h;
    return { x: Math.floor(wx / T), y: Math.floor(wy / T) };
  }
  const BLOCK = ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mouseup', 'mousemove', 'click', 'touchstart', 'touchmove', 'touchend', 'contextmenu'];
  function onPointer(e) {
    if (game.scene?.id !== 'home') return;
    if (sitting && (e.type === 'pointerdown') && performance.now() - sitting.at > 300) { unsit(); }
    if (!edit || !e.target || e.target.tagName !== 'CANVAS') return;
    e.stopPropagation(); if (e.cancelable) e.preventDefault();
    if (e.type === 'pointerdown' || e.type === 'pointermove') { const t = tileOf(e); hov = { x: t.x, y: t.y, on: true }; }
    else if (e.type === 'pointerup') {
      const t = tileOf(e); hov = { x: t.x, y: t.y, on: true };
      if (hold) place(); else pickAt(t.x, t.y);
    }
  }
  function onKey(e) {
    if (sitting && performance.now() - sitting.at > 300 && e.type === 'keydown') { unsit(); e.stopPropagation(); return; }
    if (!edit || e.type !== 'keydown') return;
    const k = e.key.toLowerCase();
    if (k === 'r') { rotate(); e.stopPropagation(); }
    else if (k === 'escape') { if (hold) cancelHold(); else exitEdit(); e.stopPropagation(); }
    else if (k === 'e' || k === ' ' || k === 'enter') e.stopPropagation();
  }

  // ---------- HUD button ----------
  function findHud() {
    if (hudEl && document.contains(hudEl)) return hudEl;
    const q = document.querySelector('[data-id="home-edit"],#hud-home-edit,#hud-btn-home-edit,.hud-home-edit,[data-hud="home-edit"]');
    if (q) return (hudEl = q);
    for (const b of document.querySelectorAll('button,.cv-hud-btn,.hud-btn')) if (!b.closest('.home-bar') && b.textContent.includes('🛋️') && b.textContent.length < 14) return (hudEl = b);
    return null;
  }
  function setHudVisible(v) { const b = findHud(); if (b) b.style.display = v ? '' : 'none'; }

  // ---------- first entry ----------
  function firstEntry() {
    const s = S(); if (s.given) return; s.given = true;
    const put = (key, x, y, r = 0, on) => { const p = { u: s.uid++, id: 'fn_' + key, x, y, r }; if (on !== undefined) p.on = on; s.placed.push(p); };
    put('bed_cot', 1, 2); put('table_round', 4, 3); put('chair_wood', 5, 3, 1); put('lamp_floor', 10, 2);
    for (const k of ['rug_round', 'plant_leaf', 'chest_wood', 'w_painting', 'fun_teddy', 'w_window']) game.inv?.add?.('fn_' + k, 1);
    rebuild(); game.save?.();
    setTimeout(() => { toast('欢迎来到你的小屋！背包里有一些家具，点右上的 🛋️ 来布置', '🏠'); }, 600);
  }

  // ---------- system ----------
  game.registerSystem?.({
    id: 'home',
    init() {
      addCss();
      const ui = game.ui; let r = null;
      if (ui?.addHudButton) r = ui.addHudButton({ id: 'home-edit', icon: '🛋️', label: '小屋', onClick: openMenu });
      if (r instanceof Element) hudEl = r;
      setTimeout(() => setHudVisible(game.scene?.id === 'home'), 0);
      for (const t of BLOCK) window.addEventListener(t, onPointer, true);
      window.addEventListener('keydown', onKey, true);
      game.on?.('scene:enter', (d) => { setHudVisible(d?.id === 'home'); if (d?.id !== 'home' && edit) exitEdit(); });
      game.on?.('item:add', () => { if (edit) updateBar(); }); game.on?.('item:remove', () => { if (edit) updateBar(); });
      game.on?.('day:new', () => {});
      applySize(); rebuild();
      if (game.scene?.id === 'home') { setHudVisible(true); firstEntry(); }
    },
    update(dt) {
      if (fade) {
        fade.t += dt;
        if (fade.ph === 0) { fade.a = Math.min(1, fade.t / 0.8); if (fade.t >= 0.8) { fade.ph = 1; fade.t = 0; if (game.clock?.sleep) game.clock.sleep(); else toast('呼呼……睡了个好觉！', '😴'); } }
        else if (fade.ph === 1) { fade.a = 1; if (fade.t >= 0.7) { fade.ph = 2; fade.t = 0; } }
        else { fade.a = Math.max(0, 1 - fade.t / 0.8); if (fade.t >= 0.8) { fade = null; game.player.frozen = false; if (game.clock?.sleep) toast('新的一天开始啦！', '🌅'); } }
      }
      if (sitting && game.scene?.id !== 'home') unsit(true);
    },
    drawWorld(ctx) {
      if (!edit || game.scene?.id !== 'home') return;
      const [w, h] = dims(); ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= w; i++) { ctx.moveTo(i * T + .5, WALL_ROWS * T); ctx.lineTo(i * T + .5, h * T); }
      for (let j = WALL_ROWS; j <= h; j++) { ctx.moveTo(0, j * T + .5); ctx.lineTo(w * T, j * T + .5); }
      ctx.stroke();
      if (hold && hov.on) {
        const d = FD[hold.id], a = anchor(), [fw, fh] = fp(d, hold.r), ok = canPlace(d, hold.r, a.x, a.y, hold.orig?.u);
        drawItem(ctx, d, { id: hold.id, x: a.x, y: a.y, r: hold.r, on: true }, game.time || 0, 0.8);
        const ry = d.wall ? 0 : a.y * T, rh = d.wall ? WALL_ROWS * T : fh * T;
        ctx.fillStyle = ok ? 'rgba(80,220,120,.35)' : 'rgba(240,70,70,.4)'; ctx.fillRect(a.x * T, ry, fw * T, rh);
        ctx.strokeStyle = ok ? '#3fc870' : '#e84646'; ctx.lineWidth = 2; ctx.strokeRect(a.x * T + 1, ry + 1, fw * T - 2, rh - 2);
      }
      ctx.restore();
    },
    drawOverlay(ctx, w, h) { if (fade && fade.a > 0) { ctx.save(); ctx.fillStyle = `rgba(10,8,30,${fade.a})`; ctx.fillRect(0, 0, w, h); if (fade.a > 0.8) { ctx.fillStyle = '#fff'; ctx.font = '28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('😴 Zzz…', w / 2, h / 2); } ctx.restore(); } },
  });
}
