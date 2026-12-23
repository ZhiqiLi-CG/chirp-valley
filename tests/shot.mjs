// Screenshot tool for visual work.
// node tests/shot.mjs <port> <sceneId> <out.png> [x,y] [minutes] [weather] [hud=0|1] [panelButtonText]
//   port     any free port, use your own (e.g. 19000 + something) so parallel runs do not collide
//   x,y      player position in world px (default: scene spawn)
//   minutes  minute of the day 0..1439 (default 600 = 10:00); weather sunny|cloudy|rain (default sunny)
//   hud      1 keeps the HUD (default 0 hides it so the world is visible)
//   panelButtonText  if given, clicks the first UI button whose text contains it before the shot
// Emoji may render as empty boxes on this machine (no emoji font) — ignore that, real browsers show them.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE || '/mnt/home/zhiqili/sunny_town/tests/node_modules/playwright-core');
const EXE = process.env.CHROME_EXE || '/mnt/home/zhiqili/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [port, scene, out, pos, minutes = '600', weather = 'sunny', hud = '0', btn] = process.argv.slice(2);
if (!port || !scene || !out) { console.log('usage: node tests/shot.mjs <port> <sceneId> <out.png> [x,y] [minutes] [weather] [hud] [buttonText]'); process.exit(1); }
const server = spawn('python3', ['-m', 'http.server', port, '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(700);
let browser;
try {
  browser = await chromium.launch({ executablePath: EXE });
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log('[pageerror]', String(e.stack || e).slice(0, 400)));
  await page.goto(`http://127.0.0.1:${port}/index.html${process.env.QUERY || ''}`);
  await page.waitForFunction(() => window.game && window.game.scene, null, { timeout: 15000 });
  await sleep(1200);
  const dismiss = async () => { for (let i = 0; i < 30; i++) { if (!(await page.evaluate(() => !!game.ui?.isBlocking?.()))) return; await page.keyboard.press('Escape'); await sleep(50); await page.keyboard.press('Enter'); await sleep(50); await page.evaluate(() => game.ui?.closePanel?.()); } };
  for (let i = 0; i < 4; i++) { await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('跳过')); if (b) b.click(); }); await sleep(400); await dismiss(); }
  await page.evaluate(([m, w]) => { game.state.time.minutes = Number(m); const c = game.state.mods?.clock; if (c) { for (const k of Object.keys(c)) if (/weather/i.test(k) && typeof c[k] === 'string') c[k] = w; } }, [minutes, weather]);
  const p = pos && pos.includes(',') ? pos.split(',').map(Number) : null;
  await page.evaluate(([s, q]) => game.gotoScene(s, q ? { x: q[0], y: q[1] } : undefined), [scene, p]);
  await sleep(1500);
  await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('跳过')); if (b) b.click(); });
  await sleep(300);
  await dismiss();
  if (p) await page.evaluate((q) => { game.player.x = q[0]; game.player.y = q[1]; }, p);
  await sleep(600);
  if (btn) { await page.evaluate((t) => { const b = [...document.querySelectorAll('#ui-root button')].find((x) => x.textContent.includes(t)); if (b) b.click(); }, btn); await sleep(500); }
  else if (hud !== '1') await page.addStyleTag({ content: '#ui-root{visibility:hidden !important}' });
  await sleep(300);
  await page.screenshot({ path: out });
  console.log('saved', out, '| scene', await page.evaluate(() => game.scene?.id), '| player', await page.evaluate(() => Math.round(game.player.x) + ',' + Math.round(game.player.y)));
} catch (e) { console.log('[fatal]', String(e.stack || e).slice(0, 600)); }
finally { if (browser) await browser.close(); server.kill(); }
