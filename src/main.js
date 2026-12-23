// 啾啾谷 · entry: create the engine, install every module in contract order, start.
import { createGame } from './core.js';

// contract order; extra modules found in src/mods are appended and skipped quietly if absent
const MODULES = [
  'art', 'audio', 'ui',
  'mods/clock', 'mods/town', 'mods/farm', 'mods/home', 'mods/forest', 'mods/beach',
  'mods/shop', 'mods/restaurant', 'mods/arcade', 'mods/boutique', 'mods/hall', 'mods/pet', 'mods/tasks',
];
const OPTIONAL = ['mods/jobs', 'mods/social', 'mods/story', 'mods/guide', 'mods/workshop', 'mods/restore', 'mods/market', 'mods/events', 'mods/talents', 'kit/terrain', 'kit/flora', 'kit/build', 'kit/fx'];

function bootEl() { return document.getElementById('boot'); }
function bootText(text, isError) {
  const el = bootEl();
  if (!el) return;
  const msg = el.querySelector('.boot-msg') || el;
  msg.textContent = text;
  if (isError) el.classList.add('boot-error');
}
function hideBoot() {
  const el = bootEl();
  if (!el) return;
  el.classList.add('boot-done');
  setTimeout(() => el.remove(), 600);
}

async function boot() {
  let game;
  try {
    game = createGame(document.getElementById('game'));
  } catch (err) {
    console.error('[啾啾谷] 引擎启动失败', err);
    bootText('引擎启动失败：' + (err && err.message ? err.message : err), true);
    return;
  }
  window.game = game;

  const names = MODULES.concat(OPTIONAL);
  // fetch all modules in parallel, install strictly in order
  const loads = names.map((name) => import(`./${name}.js`).then((m) => ({ m }), (err) => ({ err })));
  const result = { loaded: [], failed: [] };
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const optional = i >= MODULES.length;
    bootText(`正在准备 ${name.replace('mods/', '')}…`);
    const r = await loads[i];
    if (r.err) {
      if (optional) console.info(`[啾啾谷] 可选模块 ${name} 未加载`, r.err && r.err.message);
      else { console.error(`[啾啾谷] 模块 ${name} 加载失败`, r.err); result.failed.push(name); }
      continue;
    }
    const install = r.m && r.m.default;
    if (typeof install !== 'function') {
      console.warn(`[啾啾谷] 模块 ${name} 没有默认导出的 install(game)`);
      if (!optional) result.failed.push(name);
      continue;
    }
    try {
      install(game);
      result.loaded.push(name);
    } catch (err) {
      console.error(`[啾啾谷] 模块 ${name} 安装失败`, err);
      result.failed.push(name);
    }
  }
  game.modules = result;

  try {
    game.start();
  } catch (err) {
    console.error('[啾啾谷] 启动失败', err);
    bootText('启动失败：' + (err && err.message ? err.message : err), true);
    return;
  }
  hideBoot();
  if (result.failed.length) {
    console.warn('[啾啾谷] 未能加载的模块：', result.failed.join(', '));
    game.toast?.(`有 ${result.failed.length} 个模块没能加载，部分内容暂不可用`, { icon: '⚠️' });
  }
}

boot();
