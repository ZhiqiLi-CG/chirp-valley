// Headless smoke test: boots the game, visits every scene, opens every HUD panel, interacts with
// every entity once, and reports console errors. Usage: node tests/smoke.mjs [port] [shotDir]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pwPath = process.env.PLAYWRIGHT_CORE || '/mnt/home/zhiqili/sunny_town/tests/node_modules/playwright-core';
const { chromium } = require(pwPath);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || 8765);
const shotDir = process.argv[3] || path.join(root, 'tests', 'shots');
mkdirSync(shotDir, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(800);

const errors = [];
const note = (kind, text) => { errors.push(`[${kind}] ${text}`); };
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_EXE || '/mnt/home/zhiqili/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell' });
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  let where = 'boot';
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') note(`${m.type()} @${where}`, m.text().slice(0, 400)); });
  page.on('pageerror', (e) => note(`pageerror @${where}`, String(e.stack || e).slice(0, 600)));
  await page.goto(`http://127.0.0.1:${port}/index.html`);
  await page.waitForFunction(() => window.game && window.game.scene, null, { timeout: 15000 }).catch(() => note('fatal', 'game.scene never became ready'));
  await sleep(1500);

  // dismiss whatever dialogs/panels are open
  const dismiss = async () => {
    for (let i = 0; i < 40; i++) {
      const blocking = await page.evaluate(() => !!(window.game?.ui?.isBlocking?.()));
      if (!blocking) return true;
      await page.keyboard.press('Escape'); await sleep(60);
      await page.keyboard.press('Enter'); await sleep(60);
      await page.evaluate(() => window.game?.ui?.closePanel?.());
      await sleep(60);
    }
    return false;
  };
  for (let i = 0; i < 4; i++) { await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('跳过')); if (b) b.click(); }); await sleep(400); await dismiss(); }
  await page.screenshot({ path: path.join(shotDir, '00_boot.png') });

  const info = await page.evaluate(() => ({
    scenes: Object.keys(game.scenes), items: game.items.all().length,
    hud: [...document.querySelectorAll('#ui-root button')].map((b) => b.textContent.trim().slice(0, 12)),
  }));
  console.log('scenes:', info.scenes.join(', '));
  console.log('items:', info.items, '| ui buttons:', info.hud.length);

  // geometry checks per scene
  const geo = await page.evaluate(() => {
    const out = [];
    for (const [id, s] of Object.entries(game.scenes)) {
      const pts = { spawn: s.spawn, ...Object.fromEntries(Object.entries(s.arrivals || {}).map(([k, v]) => ['arrival.' + k, v])),
        ...Object.fromEntries(Object.entries(s.spots || {}).map(([k, v]) => ['spot.' + k, v])) };
      for (const [k, p] of Object.entries(pts)) {
        if (!p) { out.push(`${id}: ${k} missing`); continue; }
        let solid = false; try { solid = !!s.isSolid(p.x, p.y); } catch (e) { out.push(`${id}: isSolid threw ${e.message}`); }
        if (solid) out.push(`${id}: ${k} is solid (${p.x},${p.y})`);
        if (k.startsWith('arrival') || k === 'spawn') for (const q of s.portals || []) if (p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h) out.push(`${id}: ${k} sits on portal to ${q.to}`);
      }
      for (const q of s.portals || []) if (!game.scenes[q.to]) out.push(`${id}: portal to unregistered scene ${q.to}`);
      // reachability of portals and spots from spawn (BFS on a 16px grid)
      const step = 16, W = s.w * 32, H = s.h * 32; const seen = new Set(); const key = (x, y) => x + ',' + y;
      const sx = Math.round(s.spawn.x / step) * step, sy = Math.round(s.spawn.y / step) * step; const queue = [[sx, sy]]; seen.add(key(sx, sy));
      while (queue.length) { const [x, y] = queue.pop(); for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > W || ny > H) continue; const k = key(nx, ny); if (seen.has(k)) continue; let so = true; try { so = s.isSolid(nx, ny); } catch (e) {} if (so) continue; seen.add(k); queue.push([nx, ny]); } }
      const near = (x, y, w, h) => { for (let px = Math.floor(x / step) * step; px <= x + w + step; px += step) for (let py = Math.floor(y / step) * step; py <= y + h + step; py += step) if (seen.has(key(px, py))) return true; return false; };
      for (const q of s.portals || []) if (!near(q.x, q.y, q.w, q.h)) out.push(`${id}: portal to ${q.to} unreachable from spawn`);
      for (const [k, p] of Object.entries(s.spots || {})) if (!near(p.x - step, p.y - step, 2 * step, 2 * step)) out.push(`${id}: spot ${k} unreachable from spawn`);
    }
    return out;
  });
  geo.forEach((g) => note('geometry', g));

  // visit each scene, screenshot, interact with every entity
  for (const id of info.scenes) {
    where = 'scene:' + id;
    await page.evaluate((sid) => game.gotoScene(sid), id);
    await sleep(1200);
    await dismiss();
    const cur = await page.evaluate(() => game.scene?.id);
    if (cur !== id) note('scene', `gotoScene(${id}) ended in ${cur}`);
    await sleep(400);
    await page.screenshot({ path: path.join(shotDir, `scene_${id}.png`) });
    const ents = await page.evaluate((sid) => game.entitiesIn(sid).filter((e) => typeof e.interact === 'function').map((e) => e.id), id);
    for (const eid of ents) {
      where = `scene:${id} entity:${eid}`;
      await page.evaluate(([sid, e]) => { const en = game.entitiesIn(sid).find((x) => x.id === e); if (en) { try { en.interact(game); } catch (err) { console.error('interact threw: ' + (err.stack || err)); } } }, [id, eid]);
      await sleep(150);
      const ok = await dismiss();
      if (!ok) { note('stuck', `ui still blocking after ${eid}`); await page.evaluate(() => { for (let i = 0; i < 10; i++) game.ui?.closePanel?.(); }); }
      const back = await page.evaluate(() => game.scene?.id);
      if (back !== id) { await page.evaluate((sid) => game.gotoScene(sid), id); await sleep(900); await dismiss(); }
    }
  }

  // HUD buttons
  where = 'hud';
  await page.evaluate(() => game.gotoScene('town')); await sleep(1000); await dismiss();
  const n = await page.evaluate(() => document.querySelectorAll('#ui-root button').length);
  for (let i = 0; i < n; i++) {
    const label = await page.evaluate((k) => { const b = document.querySelectorAll('#ui-root button')[k]; if (!b || b.offsetParent === null) return null; b.click(); return b.textContent.trim().slice(0, 10); }, i);
    if (label == null) continue;
    where = 'hud:' + label;
    await sleep(250);
    await page.screenshot({ path: path.join(shotDir, `hud_${String(i).padStart(2, '0')}.png`) });
    await dismiss();
  }

  // simulate walking + a few minutes of play events
  where = 'play';
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await page.keyboard.down(k); await sleep(500); await page.keyboard.up(k); }
  await page.evaluate(() => { for (const ev of ['day:new']) game.emit(ev, { day: (game.state.time.day += 1) }); game.coins.add(500); game.addXp(300); });
  await sleep(1500); await dismiss();
  await page.screenshot({ path: path.join(shotDir, '99_end.png') });
} catch (e) {
  note('fatal', String(e.stack || e));
} finally {
  if (browser) await browser.close();
  server.kill();
}
const uniq = [...new Set(errors)];
console.log(`\n${uniq.length} distinct problems`);
uniq.forEach((e) => console.log(e));
process.exit(0);
