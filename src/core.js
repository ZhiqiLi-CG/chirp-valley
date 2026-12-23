// 啾啾谷 · core engine: state, events, scenes, entities, systems, items, camera, input, loop.
// Plain ES module, no dependencies. See CONTRACT.md for the API.

const SAVE_KEY = 'chirp_valley_save';
const TILE = 32;
const VIEW_AREA = 20 * 12 * TILE * TILE;   // aim: roughly 20 x 12 tiles visible
const AUTOSAVE_SEC = 10;
const FADE_OUT = 0.18;
const FADE_IN = 0.26;
const DT_MAX = 0.1;
const FEET_HW = 7, FEET_UP = 6, FEET_DOWN = 2;   // player feet box around (x, y)
const BG = '#1f2d2a';
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC","Source Han Sans SC",system-ui,sans-serif';
const PROMPT_FONT = `600 14px ${FONT}`;
const KEY_FONT = `700 12px ${FONT}`;
const HINT_FONT = `600 12px ${FONT}`;
const MOVE_CODES = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
const ACT_CODES = new Set(['KeyE', 'Space', 'Enter', 'NumpadEnter']);

const DEFAULT_LOOK = {
  body: '#ffd36e', belly: '#fff4d8', tuft: '#ff7f50', cheek: '#ffaaa5',
  hat: null, outfit: null, accessory: null,
};

function defaultState() {
  return {
    version: 1,
    player: { scene: 'town', x: null, y: null, name: '小啾', look: { ...DEFAULT_LOOK } },
    coins: 200,
    level: 1,
    xp: 0,
    inventory: {},
    time: { day: 1, minutes: 480 },
    mods: {},
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function clone(v) {
  if (v === null || typeof v !== 'object') return v;
  try { return structuredClone(v); } catch (_) { /* functions inside: fall through */ }
  try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; }
}

function fillDefaults(target, defaults) {
  for (const k of Object.keys(defaults)) {
    const dv = defaults[k];
    if (target[k] === undefined) target[k] = clone(dv);
    else if (isObj(dv) && isObj(target[k])) fillDefaults(target[k], dv);
  }
  return target;
}

function roundRectPath(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function createGame(canvas) {
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'game';
    document.body.prepend(canvas);
  }
  const ctx = canvas.getContext('2d');

  // ---------------------------------------------------------------- errors
  const reported = new Set();
  function report(src, err) {
    if (reported.has(src)) return;
    reported.add(src);
    console.error(`[啾啾谷] ${src} 出错（同一来源只报告一次）:`, err);
  }

  // ---------------------------------------------------------------- state
  let knownSaved = false;   // a save exists in localStorage that we wrote / loaded
  let stopSaving = false;   // set when the save was wiped by someone else (reset) -> never write again

  function loadState() {
    const d = defaultState();
    let s = null;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) { s = JSON.parse(raw); knownSaved = true; }
    } catch (err) {
      console.warn('[啾啾谷] 存档损坏或无法读取，已使用新存档。', err);
      s = null;
      knownSaved = false;
    }
    if (!isObj(s)) s = {};
    fillDefaults(s, d);
    if (!isObj(s.player)) s.player = d.player;
    const p = s.player;
    if (!isObj(p.look)) p.look = { ...DEFAULT_LOOK };
    else fillDefaults(p.look, DEFAULT_LOOK);
    if (typeof p.name !== 'string' || !p.name.trim()) p.name = '小啾';
    if (typeof p.scene !== 'string' || !p.scene) p.scene = 'town';
    if (!Number.isFinite(p.x)) p.x = null;
    if (!Number.isFinite(p.y)) p.y = null;
    s.coins = Number.isFinite(s.coins) ? Math.max(0, Math.round(s.coins)) : d.coins;
    s.level = Number.isFinite(s.level) ? Math.max(1, Math.floor(s.level)) : d.level;
    s.xp = Number.isFinite(s.xp) ? Math.max(0, s.xp) : 0;
    if (!isObj(s.inventory)) s.inventory = {};
    for (const id of Object.keys(s.inventory)) {
      const n = s.inventory[id];
      if (!Number.isFinite(n) || n <= 0) delete s.inventory[id];
    }
    if (!isObj(s.time)) s.time = { day: 1, minutes: 480 };
    if (!Number.isFinite(s.time.day) || s.time.day < 1) s.time.day = 1;
    if (!Number.isFinite(s.time.minutes)) s.time.minutes = 480;
    s.time.minutes = clamp(s.time.minutes, 0, 1439);
    if (!isObj(s.mods)) s.mods = {};
    return s;
  }

  const state = loadState();

  // ---------------------------------------------------------------- game object
  const game = {
    TILE,
    version: '1.0',
    canvas,
    ctx,
    state,
    scenes: {},
    scene: null,
    camera: { x: 0, y: 0 },
    view: { w: 20 * TILE, h: 12 * TILE },
    screen: { w: 1, h: 1 },   // css px
    zoom: 1,                  // css px per world px
    dpr: 1,
    time: 0,
    started: false,
    interactTarget: null,
    player: { x: 0, y: 0, dir: 'down', moving: false, speed: 130, frozen: false, hidden: false },
    art: null, audio: null, ui: null, quests: null, clock: null, pet: null,
  };
  const player = game.player;

  function toast(text, opts) {
    try {
      if (game.ui && typeof game.ui.toast === 'function') { game.ui.toast(text, opts); return; }
    } catch (err) { report('ui.toast', err); }
    console.info('[啾啾谷]', text);
  }
  game.toast = toast;

  game.mod = (id, defaults) => {
    if (!isObj(state.mods[id])) state.mods[id] = {};
    if (isObj(defaults)) fillDefaults(state.mods[id], defaults);
    return state.mods[id];
  };

  function syncPlayerToState() {
    if (game.scene) {
      state.player.scene = game.scene.id;
      state.player.x = Math.round(player.x * 10) / 10;
      state.player.y = Math.round(player.y * 10) / 10;
    }
  }

  game.save = () => {
    if (stopSaving) return false;
    try {
      if (knownSaved && localStorage.getItem(SAVE_KEY) === null) {
        // the save was wiped while we were running (settings -> reset): do not resurrect it
        stopSaving = true;
        return false;
      }
      syncPlayerToState();
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      knownSaved = true;
      return true;
    } catch (err) {
      report('save', err);
      return false;
    }
  };

  // wipes the save and reloads the page (helper for a "reset" button)
  game.resetSave = () => {
    stopSaving = true;
    try { localStorage.removeItem(SAVE_KEY); } catch (_) { /* ignore */ }
    try { location.reload(); } catch (_) { /* ignore */ }
  };

  game.now = () => state.time.day * 1440 + state.time.minutes;

  // ---------------------------------------------------------------- events
  const handlers = new Map();
  game.on = (evt, fn) => {
    if (typeof fn !== 'function') return () => {};
    let set = handlers.get(evt);
    if (!set) { set = new Set(); handlers.set(evt, set); }
    set.add(fn);
    return () => game.off(evt, fn);
  };
  game.off = (evt, fn) => { handlers.get(evt)?.delete(fn); };
  game.emit = (evt, data) => {
    const set = handlers.get(evt);
    if (!set || set.size === 0) return;
    for (const fn of Array.from(set)) {
      try { fn(data, evt); } catch (err) { report(`事件 ${evt} 的回调 ${fn.name || '(匿名)'}`, err); }
    }
  };

  // ---------------------------------------------------------------- items + inventory
  const itemDefs = new Map();
  game.items = {
    define(def) {
      if (!def || !def.id) { console.warn('[啾啾谷] items.define 需要 id', def); return null; }
      if (def.name == null) def.name = def.id;
      if (def.icon == null) def.icon = '❔';
      if (def.desc == null) def.desc = '';
      if (def.cat == null) def.cat = 'misc';
      if (def.buy === undefined) def.buy = null;
      if (def.sell === undefined) def.sell = null;
      if (def.shop === undefined) def.shop = null;
      itemDefs.set(def.id, def);
      return def;
    },
    get(id) { return itemDefs.get(id) || null; },
    all() { return Array.from(itemDefs.values()); },
  };
  const unknownDef = (id) => ({ id, name: id, icon: '❔', desc: '', cat: 'misc', buy: null, sell: null, shop: null });

  game.inv = {
    add(id, n = 1) {
      n = Math.floor(Number(n));
      if (!id || !(n > 0)) return game.inv.count(id);
      state.inventory[id] = (state.inventory[id] || 0) + n;
      game.emit('item:add', { id, n });
      return state.inventory[id];
    },
    remove(id, n = 1) {
      n = Math.floor(Number(n));
      if (!id || !(n > 0)) return false;
      const have = state.inventory[id] || 0;
      if (have < n) return false;
      if (have - n > 0) state.inventory[id] = have - n;
      else delete state.inventory[id];
      game.emit('item:remove', { id, n });
      return true;
    },
    count(id) { return state.inventory[id] || 0; },
    has(id, n = 1) { return (state.inventory[id] || 0) >= n; },
    list() {
      const out = [];
      for (const id of Object.keys(state.inventory)) {
        const count = state.inventory[id];
        if (count > 0) out.push({ id, count, def: itemDefs.get(id) || unknownDef(id) });
      }
      return out;
    },
  };

  // ---------------------------------------------------------------- coins + xp
  game.coins = {
    get() { return state.coins; },
    add(n) {
      n = Math.round(Number(n));
      if (!Number.isFinite(n) || n === 0) return state.coins;
      const before = state.coins;
      state.coins = Math.max(0, before + n);
      const delta = state.coins - before;
      if (delta !== 0) game.emit('coins:change', { coins: state.coins, delta });
      return state.coins;
    },
    spend(n) {
      n = Math.round(Number(n));
      if (!Number.isFinite(n) || n < 0) return false;
      if (n === 0) return true;
      if (state.coins < n) return false;
      game.coins.add(-n);
      return true;
    },
  };

  // xp needed to go from `level` to `level + 1`; state.xp is the progress inside the current level
  game.xpNeed = (level = state.level) => Math.round(40 + 30 * level + 6 * level * level);
  game.addXp = (n) => {
    n = Math.round(Number(n));
    if (!(n > 0)) return;
    state.xp += n;
    while (state.xp >= game.xpNeed(state.level) && state.level < 99) {
      state.xp -= game.xpNeed(state.level);
      state.level += 1;
      const reward = state.level * 20;
      game.emit('level:up', { level: state.level });
      try { game.audio?.sfx?.('levelup'); } catch (err) { report('audio.sfx', err); }
      game.coins.add(reward);
      toast(`升到 Lv.${state.level} 啦！奖励 ${reward} 🌰`, { icon: '🎉' });
    }
    game.emit('xp:gain', { xp: state.xp, level: state.level, gained: n, need: game.xpNeed(state.level) });
  };

  // ---------------------------------------------------------------- scenes
  let sceneCount = 0;
  game.registerScene = (scene) => {
    if (!scene || !scene.id) { console.warn('[啾啾谷] registerScene 需要 id', scene); return null; }
    if (!Number.isFinite(scene.w) || scene.w <= 0) scene.w = 30;
    if (!Number.isFinite(scene.h) || scene.h <= 0) scene.h = 20;
    if (scene.name == null) scene.name = scene.id;
    if (!isObj(scene.spawn) || !Number.isFinite(scene.spawn.x) || !Number.isFinite(scene.spawn.y)) {
      scene.spawn = { x: (scene.w * TILE) / 2, y: (scene.h * TILE) / 2 };
    }
    if (!isObj(scene.arrivals)) scene.arrivals = {};
    if (!isObj(scene.spots)) scene.spots = {};
    if (!Array.isArray(scene.portals)) scene.portals = [];
    if (!game.scenes[scene.id]) sceneCount++;
    game.scenes[scene.id] = scene;
    if (game.scene && game.scene.id === scene.id) game.scene = scene;
    return scene;
  };

  // ---------------------------------------------------------------- entities
  const entities = [];
  const entityById = new Map();
  let autoId = 0;
  game.addEntity = (e) => {
    if (!e || typeof e !== 'object') return null;
    if (e.id == null) e.id = `ent_${++autoId}`;
    if (entityById.has(e.id)) game.removeEntity(e.id);
    if (e.w == null) e.w = 20;
    if (e.h == null) e.h = 12;
    if (e.solid == null) e.solid = true;
    if (e.radius == null) e.radius = 40;
    if (!Number.isFinite(e.x)) e.x = 0;
    if (!Number.isFinite(e.y)) e.y = 0;
    e._removed = false;
    entities.push(e);
    entityById.set(e.id, e);
    return e;
  };
  game.removeEntity = (idOrEnt) => {
    const id = idOrEnt && typeof idOrEnt === 'object' ? idOrEnt.id : idOrEnt;
    const e = entityById.get(id);
    if (!e) return false;
    entityById.delete(id);
    const i = entities.indexOf(e);
    if (i >= 0) entities.splice(i, 1);
    e._removed = true;
    if (interactTarget === e) { interactTarget = null; game.interactTarget = null; }
    if (pendingInteract === e) pendingInteract = null;
    return true;
  };
  game.entitiesIn = (sceneId) => entities.filter((e) => e.scene === sceneId);
  game.getEntity = (id) => entityById.get(id) || null;

  // ---------------------------------------------------------------- systems
  const systems = [];
  game.registerSystem = (sys) => {
    if (!sys || typeof sys !== 'object') return null;
    if (!sys.id) sys.id = `system_${systems.length + 1}`;
    const i = systems.findIndex((s) => s.id === sys.id);
    if (i >= 0) systems[i] = sys; else systems.push(sys);
    if (game.started && typeof sys.init === 'function') {
      try { sys.init(); } catch (err) { report(`系统 ${sys.id}.init`, err); }
    }
    return sys;
  };

  // ---------------------------------------------------------------- per-frame scene caches
  const sceneEnts = [];     // entities of the current scene (snapshot per frame)
  const solidEnts = [];     // solid ones among them
  const overlapNow = [];    // solid entities the player already overlaps (never block on those)
  function refreshSceneEnts() {
    sceneEnts.length = 0;
    solidEnts.length = 0;
    const sid = game.scene ? game.scene.id : null;
    if (sid == null) return;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.scene !== sid) continue;
      sceneEnts.push(e);
      if (e.solid && !e.hidden) solidEnts.push(e);
    }
  }

  // ---------------------------------------------------------------- collision
  function sceneSolidAt(px, py) {
    const sc = game.scene;
    if (typeof sc.isSolid !== 'function') return false;
    try { return !!sc.isSolid(px, py); } catch (err) { report(`场景 ${sc.id}.isSolid`, err); return false; }
  }
  function overlapsEnt(x, y, e) {
    const hw = (e.w || 0) / 2, hh = (e.h || 0) / 2;
    return x + FEET_HW > e.x - hw && x - FEET_HW < e.x + hw && y + FEET_DOWN > e.y - hh && y - FEET_UP < e.y + hh;
  }
  function blockedAt(x, y) {
    const sc = game.scene;
    if (!sc) return true;
    const W = sc.w * TILE, H = sc.h * TILE;
    if (x - FEET_HW < 0 || x + FEET_HW > W || y - FEET_UP < 0 || y + FEET_DOWN > H) return true;
    if (sceneSolidAt(x, y) ||
        sceneSolidAt(x - FEET_HW, y - FEET_UP) || sceneSolidAt(x + FEET_HW, y - FEET_UP) ||
        sceneSolidAt(x - FEET_HW, y + FEET_DOWN) || sceneSolidAt(x + FEET_HW, y + FEET_DOWN) ||
        sceneSolidAt(x, y - FEET_UP) || sceneSolidAt(x, y + FEET_DOWN)) return true;
    for (let i = 0; i < solidEnts.length; i++) {
      const e = solidEnts[i];
      if (e._removed || e.hidden) continue;
      if (overlapsEnt(x, y, e) && overlapNow.indexOf(e) < 0) return true;
    }
    return false;
  }
  function findFree(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (!blockedAt(x, y)) return { x, y };
    for (let r = 6; r <= 192; r += 6) {
      const n = Math.max(8, Math.round(r / 3));
      for (let a = 0; a < n; a++) {
        const ang = (a / n) * Math.PI * 2;
        const nx = x + Math.cos(ang) * r, ny = y + Math.sin(ang) * r;
        if (!blockedAt(nx, ny)) return { x: nx, y: ny };
      }
    }
    return null;
  }
  game.isBlockedAt = (x, y) => blockedAt(x, y);
  game.findFreeSpot = (x, y) => findFree(x, y);

  function cornerAssist(horizontal, sign, amount) {
    // moving along one axis and blocked: slide around a corner if a small side-step frees the way
    for (let o = 2; o <= 12; o += 2) {
      for (let k = 0; k < 2; k++) {
        const s = k === 0 ? -1 : 1;
        const step = s * Math.min(o, amount);
        if (horizontal) {
          if (!blockedAt(player.x + sign * 2, player.y + s * o) && !blockedAt(player.x, player.y + step)) {
            player.y += step; return true;
          }
        } else if (!blockedAt(player.x + s * o, player.y + sign * 2) && !blockedAt(player.x + step, player.y)) {
          player.x += step; return true;
        }
      }
    }
    return false;
  }

  function moveBy(dx, dy) {
    const dist = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(dist / 4));
    const sx = dx / n, sy = dy / n;
    let bx = false, by = false;
    for (let i = 0; i < n; i++) {
      if (sx) { if (!blockedAt(player.x + sx, player.y)) player.x += sx; else bx = true; }
      if (sy) { if (!blockedAt(player.x, player.y + sy)) player.y += sy; else by = true; }
    }
    if (bx && !sy) cornerAssist(true, Math.sign(sx), dist);
    else if (by && !sx) cornerAssist(false, Math.sign(sy), dist);
  }

  // ---------------------------------------------------------------- canvas, zoom, camera
  let scale = 1;            // device px per world px
  const camF = { x: 0, y: 0 };
  const viewRect = { x: 0, y: 0, w: 0, h: 0 };

  function resize() {
    const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
    const cssW = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 640);
    const cssH = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 384);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    const ideal = Math.sqrt((cssW * cssH) / VIEW_AREA);
    // multiples of 0.5 device px per world px keep 32-px tiles on whole device pixels (no seams)
    scale = Math.max(0.5, Math.round(ideal * dpr * 2) / 2);
    game.dpr = dpr;
    game.zoom = scale / dpr;
    game.view.w = canvas.width / scale;
    game.view.h = canvas.height / scale;
    game.screen.w = cssW;
    game.screen.h = cssH;
    if (game.scene) snapCamera();
  }

  function cameraTarget() {
    const sc = game.scene;
    const vw = game.view.w, vh = game.view.h;
    const W = sc.w * TILE, H = sc.h * TILE;
    let x = player.x - vw / 2, y = player.y - 18 - vh / 2;
    x = W <= vw ? (W - vw) / 2 : clamp(x, 0, W - vw);
    y = H <= vh ? (H - vh) / 2 : clamp(y, 0, H - vh);
    tmpTarget.x = x; tmpTarget.y = y;
    return tmpTarget;
  }
  const tmpTarget = { x: 0, y: 0 };
  function snapCamera() {
    if (!game.scene) return;
    const t = cameraTarget();
    camF.x = t.x; camF.y = t.y;
    syncCamera();
  }
  function syncCamera() {
    game.camera.x = Math.round(camF.x * scale) / scale;
    game.camera.y = Math.round(camF.y * scale) / scale;
  }
  function followCamera(dt) {
    const t = cameraTarget();
    const dx = t.x - camF.x, dy = t.y - camF.y;
    if (Math.abs(dx) > game.view.w || Math.abs(dy) > game.view.h) { camF.x = t.x; camF.y = t.y; }
    else {
      const k = 1 - Math.exp(-dt * 9);
      camF.x += dx * k; camF.y += dy * k;
      if (Math.abs(t.x - camF.x) < 0.05) camF.x = t.x;
      if (Math.abs(t.y - camF.y) < 0.05) camF.y = t.y;
    }
    syncCamera();
  }

  game.screenToWorld = (sx, sy) => ({ x: game.camera.x + sx / game.zoom, y: game.camera.y + sy / game.zoom });
  game.worldToScreen = (wx, wy) => ({ x: (wx - game.camera.x) * game.zoom, y: (wy - game.camera.y) * game.zoom });

  // ---------------------------------------------------------------- scene switching
  const fade = { active: false, phase: 'out', t: 0, to: null, pos: null };
  let portalLock = true;

  function callScene(sc, fn, ...args) {
    if (!sc || typeof sc[fn] !== 'function') return undefined;
    try { return sc[fn](...args); } catch (err) { report(`场景 ${sc.id}.${fn}`, err); return undefined; }
  }

  function placePlayerIn(target, fromId, pos) {
    const validPt = (q) => isObj(q) && Number.isFinite(q.x) && Number.isFinite(q.y);
    const spawn = validPt(target.spawn) ? target.spawn : { x: (target.w * TILE) / 2, y: (target.h * TILE) / 2 };
    const arr = isObj(target.arrivals) && fromId != null ? target.arrivals[fromId] : null;
    const p = validPt(pos) ? pos : validPt(arr) ? arr : spawn;
    overlapNow.length = 0;
    const free = findFree(p.x, p.y) || findFree(spawn.x, spawn.y) || p;
    player.x = free.x;
    player.y = free.y;
  }

  function enterScene(id, pos, initial) {
    const target = game.scenes[id];
    if (!target) return false;
    const from = game.scene;
    if (from && !initial) callScene(from, 'onLeave');
    game.scene = target;
    state.player.scene = id;
    refreshSceneEnts();
    placePlayerIn(target, from && !initial ? from.id : null, pos);
    player.moving = false;
    walk.active = false;
    pendingInteract = null;
    interactTarget = null;
    game.interactTarget = null;
    portalLock = true;   // released once the player stands outside every portal
    snapCamera();
    callScene(target, 'onEnter');
    game.emit('scene:enter', { id, from: from && !initial ? from.id : null });
    if (target.music) {
      try { game.audio?.playMusic?.(target.music); } catch (err) { report('audio.playMusic', err); }
    }
    game.save();
    return true;
  }

  game.gotoScene = (id, pos) => {
    if (!game.scenes[id]) {
      toast('即将开放', { icon: '🚧' });
      return false;
    }
    if (fade.active) return false;
    if (!game.started || !game.scene) return enterScene(id, pos, !game.scene);
    fade.active = true;
    fade.phase = 'out';
    fade.t = 0;
    fade.to = id;
    fade.pos = pos || null;
    walk.active = false;
    pendingInteract = null;
    return true;
  };

  function updateFade(dt) {
    if (!fade.active) return;
    fade.t += dt;
    if (fade.phase === 'out' && fade.t >= FADE_OUT) {
      if (!enterScene(fade.to, fade.pos, false)) { fade.active = false; return; }
      fade.phase = 'in';
      fade.t = 0;
    } else if (fade.phase === 'in' && fade.t >= FADE_IN) {
      fade.active = false;
    }
  }
  function fadeAlpha() {
    if (!fade.active) return 0;
    return fade.phase === 'out' ? clamp(fade.t / FADE_OUT, 0, 1) : clamp(1 - fade.t / FADE_IN, 0, 1);
  }

  function checkPortals() {
    const ps = game.scene.portals;
    if (!Array.isArray(ps)) return;
    // the player's feet box touching the portal rect counts (doors set into walls stay enterable)
    const x0 = player.x - FEET_HW, x1 = player.x + FEET_HW, y0 = player.y - FEET_UP, y1 = player.y + FEET_DOWN;
    let inside = null;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p && x1 >= p.x && x0 <= p.x + p.w && y1 >= p.y && y0 <= p.y + p.h) { inside = p; break; }
    }
    if (!inside) { portalLock = false; return; }
    if (portalLock || player.frozen) return;
    portalLock = true;
    if (inside.to) game.gotoScene(inside.to);
  }

  // ---------------------------------------------------------------- interaction
  let interactTarget = null;
  let pendingInteract = null;
  let lastInteractAt = 0;

  function uiBlocking() {
    const ui = game.ui;
    if (!ui || typeof ui.isBlocking !== 'function') return false;
    try { return !!ui.isBlocking(); } catch (err) { report('ui.isBlocking', err); return false; }
  }

  function faceTowards(x, y) {
    const dx = x - player.x, dy = y - player.y;
    if (Math.abs(dx) > Math.abs(dy)) player.dir = dx > 0 ? 'right' : 'left';
    else if (dy !== 0) player.dir = dy > 0 ? 'down' : 'up';
  }

  function doInteract(e) {
    if (!e || e._removed || typeof e.interact !== 'function') return;
    const now = performance.now();
    if (now - lastInteractAt < 250) return;
    lastInteractAt = now;
    walk.active = false;
    pendingInteract = null;
    player.moving = false;
    faceTowards(e.x, e.y);
    try {
      const r = e.interact(game);
      if (r && typeof r.catch === 'function') r.catch((err) => report(`实体 ${e.id}.interact`, err));
    } catch (err) {
      report(`实体 ${e.id}.interact`, err);
    }
  }
  game.interact = () => { if (interactTarget) doInteract(interactTarget); };

  function inRange(e, slack = 0) {
    const r = (e.radius ?? 40) + slack;
    const dx = e.x - player.x, dy = e.y - player.y;
    return dx * dx + dy * dy <= r * r;
  }

  function updateInteractTarget() {
    let best = null, bestD = Infinity;
    for (let i = 0; i < sceneEnts.length; i++) {
      const e = sceneEnts[i];
      if (e._removed || e.hidden || typeof e.interact !== 'function') continue;
      const r = e.radius ?? 40;
      if (!(r > 0)) continue;
      const dx = e.x - player.x, dy = e.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r * r && d2 < bestD) { best = e; bestD = d2; }
    }
    interactTarget = best;
    game.interactTarget = best;
  }

  function pickEntity(wx, wy) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < sceneEnts.length; i++) {
      const e = sceneEnts[i];
      if (e._removed || e.hidden || typeof e.interact !== 'function') continue;
      if (!((e.radius ?? 40) > 0)) continue;
      const hw = Math.max((e.w || 0) / 2, 14) + 6;
      const top = Math.max(e.h || 0, 40);
      if (wx < e.x - hw || wx > e.x + hw || wy < e.y - top || wy > e.y + (e.h || 0) / 2 + 8) continue;
      const dx = wx - e.x, dy = wy - (e.y - 14);
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD) { best = e; bestD = d2; }
    }
    return best;
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  const walk = { active: false, x: 0, y: 0, stuck: 0, mark: 0 };
  let lastInput = 'key';            // 'key' | 'mouse' | 'touch'
  let lastBlockAt = -1e9;           // performance.now() of the last frame the UI was blocking
  let dragPointer = null;
  let hoverCursor = '';
  const promptRect = { visible: false, x: 0, y: 0, w: 0, h: 0 };

  function isTypingTarget(t) {
    if (!t || !t.tagName) return false;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }
  function inputAllowed() {
    return !uiBlocking() && !fade.active && !player.frozen && !!game.scene && performance.now() - lastBlockAt > 220;
  }

  window.addEventListener('keydown', (ev) => {
    if (isTypingTarget(ev.target)) return;
    const code = ev.code;
    const isMove = MOVE_CODES[code] !== undefined;
    const isAct = ACT_CODES.has(code);
    if (!isMove && !isAct) return;
    if (uiBlocking()) return;   // let the UI handle its own keys
    lastInput = 'key';
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae !== canvas && ae.tagName === 'BUTTON') ae.blur();
    if (code === 'Space' || code.startsWith('Arrow')) ev.preventDefault();
    if (isMove) { keys.add(code); return; }
    if (isAct && !ev.repeat && inputAllowed()) {
      if (code !== 'KeyE') ev.preventDefault();
      if (interactTarget) doInteract(interactTarget);
    }
  });
  window.addEventListener('keyup', (ev) => { keys.delete(ev.code); });
  window.addEventListener('blur', () => { keys.clear(); dragPointer = null; });

  function canvasPoint(ev) {
    const r = canvas.getBoundingClientRect();
    const sx = (ev.clientX - r.left) * (game.screen.w / (r.width || 1));
    const sy = (ev.clientY - r.top) * (game.screen.h / (r.height || 1));
    return { sx, sy };
  }

  function setWalk(x, y) {
    const sc = game.scene;
    walk.x = clamp(x, FEET_HW + 1, sc.w * TILE - FEET_HW - 1);
    walk.y = clamp(y, FEET_UP + 1, sc.h * TILE - FEET_DOWN - 1);
    walk.active = true;
    walk.stuck = 0;
    walk.mark = 0.7;
  }
  game.walkTo = (x, y) => { if (game.scene) { pendingInteract = null; setWalk(x, y); } };

  canvas.addEventListener('pointerdown', (ev) => {
    lastInput = ev.pointerType === 'mouse' ? 'mouse' : 'touch';
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    if (!inputAllowed()) return;
    if (dragPointer !== null && dragPointer !== ev.pointerId) return;   // ignore extra fingers
    if (ev.cancelable) ev.preventDefault();
    const { sx, sy } = canvasPoint(ev);
    if (promptRect.visible && interactTarget && sx >= promptRect.x && sx <= promptRect.x + promptRect.w &&
        sy >= promptRect.y && sy <= promptRect.y + promptRect.h) {
      doInteract(interactTarget);
      return;
    }
    const w = game.screenToWorld(sx, sy);
    const hit = pickEntity(w.x, w.y);
    if (hit) {
      if (inRange(hit)) doInteract(hit);
      else { setWalk(hit.x, hit.y); pendingInteract = hit; }
      return;
    }
    pendingInteract = null;
    setWalk(w.x, w.y);
    dragPointer = ev.pointerId;
    try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (dragPointer === ev.pointerId) {
      if (!inputAllowed()) { dragPointer = null; return; }
      const { sx, sy } = canvasPoint(ev);
      const w = game.screenToWorld(sx, sy);
      setWalk(w.x, w.y);
      walk.mark = 0;
      return;
    }
    if (ev.pointerType === 'mouse' && game.scene) {
      const { sx, sy } = canvasPoint(ev);
      const w = game.screenToWorld(sx, sy);
      const overPrompt = promptRect.visible && sx >= promptRect.x && sx <= promptRect.x + promptRect.w &&
        sy >= promptRect.y && sy <= promptRect.y + promptRect.h;
      const cur = (overPrompt || pickEntity(w.x, w.y)) && !uiBlocking() ? 'pointer' : '';
      if (cur !== hoverCursor) { hoverCursor = cur; canvas.style.cursor = cur; }
    }
  });
  const endDrag = (ev) => {
    if (dragPointer === ev.pointerId) {
      dragPointer = null;
      if (walk.active) walk.mark = 0.5;
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ---------------------------------------------------------------- player movement
  let stepClock = 0;
  let animClock = 0;

  function updatePlayer(dt, blocking) {
    const canMove = !blocking && !player.frozen && !fade.active;
    if (!canMove) {
      walk.active = false;
      pendingInteract = null;
      player.moving = false;
      return;
    }
    // refresh "already overlapping" list so entities that walked into the player never trap it
    overlapNow.length = 0;
    for (let i = 0; i < solidEnts.length; i++) if (overlapsEnt(player.x, player.y, solidEnts[i])) overlapNow.push(solidEnts[i]);

    let mx = 0, my = 0;
    for (const code of keys) {
      const d = MOVE_CODES[code];
      if (d === 'up') my -= 1; else if (d === 'down') my += 1; else if (d === 'left') mx -= 1; else if (d === 'right') mx += 1;
    }
    mx = clamp(mx, -1, 1); my = clamp(my, -1, 1);
    let walkDist = Infinity;
    if (mx || my) {
      walk.active = false;
      pendingInteract = null;
    } else if (walk.active) {
      if (pendingInteract) {
        if (pendingInteract._removed || pendingInteract.scene !== game.scene.id) pendingInteract = null;
        else if (inRange(pendingInteract, -4)) { doInteract(pendingInteract); player.moving = false; return; }
      }
      const dx = walk.x - player.x, dy = walk.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 1.5) { walk.active = false; }
      else { mx = dx / d; my = dy / d; walkDist = d; }
    }
    if (!mx && !my) { player.moving = false; return; }

    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    let step = (Number.isFinite(player.speed) ? player.speed : 130) * dt;
    if (step > walkDist) step = walkDist;
    const ox = player.x, oy = player.y;
    moveBy(mx * step, my * step);
    const moved = Math.hypot(player.x - ox, player.y - oy);
    if (Math.abs(mx) > Math.abs(my) + 0.01) player.dir = mx > 0 ? 'right' : 'left';
    else player.dir = my > 0 ? 'down' : 'up';
    player.moving = moved > step * 0.1;

    if (walk.active) {
      if (moved < step * 0.3) {
        walk.stuck += dt;
        if (walk.stuck > 0.18) {
          walk.active = false;
          if (pendingInteract && inRange(pendingInteract, 14)) doInteract(pendingInteract);
          pendingInteract = null;
        }
      } else walk.stuck = 0;
    }
    if (player.moving) {
      stepClock += dt;
      if (stepClock >= 0.42) {
        stepClock = 0;
        try { game.audio?.sfx?.('step'); } catch (err) { report('audio.sfx', err); }
      }
    }
  }

  // ---------------------------------------------------------------- update
  let autosaveClock = 0;
  function update(dt) {
    game.time += dt;
    animClock += dt;
    const blocking = uiBlocking();
    if (blocking) { lastBlockAt = performance.now(); dragPointer = null; }
    updateFade(dt);

    if (!game.scene && sceneCount > 0 && game.started) enterInitial();

    if (game.scene) {
      refreshSceneEnts();
      updatePlayer(dt, blocking);
      if (!fade.active) checkPortals();
      for (let i = 0; i < sceneEnts.length; i++) {
        const e = sceneEnts[i];
        if (e._removed || typeof e.update !== 'function') continue;
        try { e.update(dt); } catch (err) { report(`实体 ${e.id}.update`, err); }
      }
    }
    for (let i = 0; i < systems.length; i++) {
      const s = systems[i];
      if (typeof s.update !== 'function') continue;
      try { s.update(dt); } catch (err) { report(`系统 ${s.id}.update`, err); }
    }
    if (game.scene) {
      refreshSceneEnts();
      followCamera(dt);
      updateInteractTarget();
    }
    if (walk.mark > 0) walk.mark = Math.max(0, walk.mark - dt);

    autosaveClock += dt;
    if (autosaveClock >= AUTOSAVE_SEC) { autosaveClock = 0; game.save(); }
  }

  // ---------------------------------------------------------------- drawing
  const drawList = [];
  const playerDrawable = { isPlayer: true, y: 0, layer: 0 };
  const chirpOpts = { dir: 'down', frame: 0, scale: 1, moving: false };
  const sortDrawables = (a, b) => ((a.layer || 0) - (b.layer || 0)) || (a.y - b.y);

  function drawFallbackChirp(c, x, y, look, dir, moving) {
    const bob = moving ? Math.abs(Math.sin(game.time * 12)) * 2 : 0;
    const cy = y - 14 - bob;
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(x, y, 11, 4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = look.tuft || '#ff7f50';
    c.beginPath(); c.moveTo(x - 4, cy - 11); c.lineTo(x + 1, cy - 21); c.lineTo(x + 5, cy - 11); c.closePath(); c.fill();
    c.fillStyle = look.body || '#ffd36e';
    c.strokeStyle = 'rgba(60,40,30,0.55)';
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(x, cy, 13, 0, Math.PI * 2); c.fill(); c.stroke();
    if (dir !== 'up') {
      c.fillStyle = look.belly || '#fff4d8';
      c.beginPath(); c.ellipse(x, cy + 5, 8, 6.5, 0, 0, Math.PI * 2); c.fill();
      const ex = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
      c.fillStyle = '#3a2a22';
      c.beginPath(); c.arc(x - 4.5 + ex, cy - 3, 1.8, 0, Math.PI * 2); c.arc(x + 4.5 + ex, cy - 3, 1.8, 0, Math.PI * 2); c.fill();
      c.fillStyle = look.cheek || '#ffaaa5';
      c.globalAlpha = 0.7;
      c.beginPath(); c.arc(x - 8 + ex, cy + 1, 2.4, 0, Math.PI * 2); c.arc(x + 8 + ex, cy + 1, 2.4, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = '#f2a23a';
      c.beginPath(); c.moveTo(x - 2.5 + ex, cy); c.lineTo(x + 2.5 + ex, cy); c.lineTo(x + ex, cy + 3.5); c.closePath(); c.fill();
    }
  }

  function drawPlayer(c) {
    if (player.hidden) return;
    const look = isObj(state.player.look) ? state.player.look : DEFAULT_LOOK;
    chirpOpts.dir = player.dir;
    chirpOpts.moving = player.moving;
    chirpOpts.frame = Math.floor(animClock * 8);
    chirpOpts.scale = 1;
    const art = game.art;
    if (art && typeof art.drawChirp === 'function') {
      c.save();
      try { art.drawChirp(c, player.x, player.y, look, chirpOpts); c.restore(); return; }
      catch (err) { report('art.drawChirp', err); }
      c.restore();
    }
    c.save();
    drawFallbackChirp(c, player.x, player.y, look, player.dir, player.moving);
    c.restore();
  }

  function drawWalkMark(c) {
    if (!walk.active || walk.mark <= 0) return;
    const a = clamp(walk.mark / 0.7, 0, 1);
    const r = 6 + (1 - a) * 6;
    c.save();
    c.globalAlpha = a * 0.8;
    c.strokeStyle = '#fff8e0';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(walk.x, walk.y, r, r * 0.5, 0, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  function drawPortalHints(c) {
    const ps = game.scene.portals;
    if (!Array.isArray(ps) || !ps.length) return;
    const z = game.zoom;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!p || !p.to) continue;
      const nx = clamp(player.x, p.x, p.x + p.w), ny = clamp(player.y, p.y, p.y + p.h);
      const d = Math.hypot(player.x - nx, player.y - ny);
      if (d > 80) continue;
      const label = '→ ' + (p.label || game.scenes[p.to]?.name || p.to);
      c.font = HINT_FONT;
      const tw = c.measureText(label).width;
      const w = tw + 14, h = 20;
      let sx = (p.x + p.w / 2 - game.camera.x) * z - w / 2;
      let sy = (p.y - game.camera.y) * z - h - 4;
      sx = clamp(sx, 4, game.screen.w - w - 4);
      sy = clamp(sy, 4, game.screen.h - h - 4);
      c.globalAlpha = clamp(1.2 - d / 80, 0.35, 1);
      c.fillStyle = 'rgba(48,34,26,0.78)';
      roundRectPath(c, sx, sy, w, h, 10); c.fill();
      c.fillStyle = '#fffaf0';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, sx + w / 2, sy + h / 2 + 0.5);
      c.globalAlpha = 1;
    }
  }

  function drawPrompt(c) {
    promptRect.visible = false;
    const e = interactTarget;
    if (!e || e._removed || fade.active || player.frozen || uiBlocking()) return;
    const label = String(e.prompt || '互动');
    const showKey = lastInput !== 'touch';
    const z = game.zoom;
    const lift = Number.isFinite(e.promptY) ? e.promptY : 46;
    const bx = (e.x - game.camera.x) * z;
    const by = (e.y - lift - game.camera.y) * z + Math.sin(game.time * 4) * 1.5;
    c.font = PROMPT_FONT;
    const tw = c.measureText(label).width;
    const capW = showKey ? 18 : 0, gap = showKey ? 6 : 0;
    const w = tw + capW + gap + 18, h = 26;
    const x = clamp(bx - w / 2, 4, game.screen.w - w - 4);
    const y = clamp(by - h - 7, 4, game.screen.h - h - 4);
    c.fillStyle = 'rgba(255,253,246,0.96)';
    c.strokeStyle = '#6b4f3a';
    c.lineWidth = 2;
    roundRectPath(c, x, y, w, h, 12);
    c.fill(); c.stroke();
    const tx = clamp(bx, x + 12, x + w - 12);
    c.beginPath(); c.moveTo(tx - 6, y + h - 1); c.lineTo(tx, y + h + 6); c.lineTo(tx + 6, y + h - 1); c.closePath();
    c.fill();
    c.beginPath(); c.moveTo(tx - 6, y + h); c.lineTo(tx, y + h + 6); c.lineTo(tx + 6, y + h); c.stroke();
    c.textBaseline = 'middle';
    let cx = x + 9;
    if (showKey) {
      c.fillStyle = '#ffd25a';
      roundRectPath(c, cx, y + 4, capW, h - 8, 5); c.fill();
      c.strokeStyle = '#b8862e'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#4a3426';
      c.font = KEY_FONT; c.textAlign = 'center';
      c.fillText('E', cx + capW / 2, y + h / 2 + 0.5);
      cx += capW + gap;
    }
    c.font = PROMPT_FONT;
    c.textAlign = 'left';
    c.fillStyle = '#4a3426';
    c.fillText(label, cx, y + h / 2 + 0.5);
    promptRect.visible = true;
    promptRect.x = x; promptRect.y = y; promptRect.w = w; promptRect.h = h + 6;
  }

  function drawMessage(c, lines) {
    const W = game.screen.w, H = game.screen.h;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffe9a8';
    c.font = `700 28px ${FONT}`;
    c.fillText(lines[0], W / 2, H / 2 - 36);
    c.fillStyle = '#f3efe6';
    c.font = `500 16px ${FONT}`;
    for (let i = 1; i < lines.length; i++) c.fillText(lines[i], W / 2, H / 2 - 4 + (i - 1) * 26);
  }

  function render() {
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = BG;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const dpr = game.dpr;

    const sc = game.scene;
    if (!sc) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawMessage(c, ['啾啾谷', '还没有可以进入的场景。', '可能是场景模块加载失败，请打开浏览器控制台查看错误。']);
      return;
    }

    const ox = Math.round(camF.x * scale), oy = Math.round(camF.y * scale);
    game.camera.x = ox / scale;
    game.camera.y = oy / scale;
    viewRect.x = game.camera.x; viewRect.y = game.camera.y;
    viewRect.w = game.view.w; viewRect.h = game.view.h;
    c.setTransform(scale, 0, 0, scale, -ox, -oy);

    // ground
    c.save();
    try {
      if (typeof sc.drawGround === 'function') sc.drawGround(c, viewRect);
      else { c.fillStyle = '#8fcf7a'; c.fillRect(0, 0, sc.w * TILE, sc.h * TILE); }
    } catch (err) { report(`场景 ${sc.id}.drawGround`, err); }
    c.restore();

    drawWalkMark(c);

    // y-sorted entities + player
    drawList.length = 0;
    const vx0 = viewRect.x - 240, vx1 = viewRect.x + viewRect.w + 240;
    const vy0 = viewRect.y - 200, vy1 = viewRect.y + viewRect.h + 320;
    for (let i = 0; i < sceneEnts.length; i++) {
      const e = sceneEnts[i];
      if (e._removed || e.hidden || typeof e.draw !== 'function') continue;
      if (e.x < vx0 || e.x > vx1 || e.y < vy0 || e.y > vy1) continue;
      drawList.push(e);
    }
    playerDrawable.y = player.y;
    drawList.push(playerDrawable);
    drawList.sort(sortDrawables);
    const t = game.time;
    for (let i = 0; i < drawList.length; i++) {
      const e = drawList[i];
      if (e === playerDrawable) { drawPlayer(c); continue; }
      c.save();
      try { e.draw(c, t); } catch (err) { report(`实体 ${e.id}.draw`, err); }
      c.restore();
    }

    if (typeof sc.drawOver === 'function') {
      c.save();
      try { sc.drawOver(c, viewRect); } catch (err) { report(`场景 ${sc.id}.drawOver`, err); }
      c.restore();
    }
    for (let i = 0; i < systems.length; i++) {
      const s = systems[i];
      if (typeof s.drawWorld !== 'function') continue;
      c.save();
      try { s.drawWorld(c); } catch (err) { report(`系统 ${s.id}.drawWorld`, err); }
      c.restore();
    }

    // screen space (css px)
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = game.screen.w, H = game.screen.h;
    for (let i = 0; i < systems.length; i++) {
      const s = systems[i];
      if (typeof s.drawOverlay !== 'function') continue;
      c.save();
      try { s.drawOverlay(c, W, H); } catch (err) { report(`系统 ${s.id}.drawOverlay`, err); }
      c.restore();
    }
    c.save();
    if (!fade.active && !uiBlocking()) drawPortalHints(c);
    drawPrompt(c);
    c.restore();

    const fa = fadeAlpha();
    if (fa > 0) {
      c.globalAlpha = fa;
      c.fillStyle = '#1a1424';
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------- start + loop
  function pickInitialScene() {
    let id = state.player.scene;
    if (!game.scenes[id]) id = game.scenes.town ? 'town' : Object.keys(game.scenes)[0];
    return id || null;
  }
  function enterInitial() {
    const id = pickInitialScene();
    if (!id) return false;
    const saved = id === state.player.scene && Number.isFinite(state.player.x) && Number.isFinite(state.player.y)
      ? { x: state.player.x, y: state.player.y } : null;
    return enterScene(id, saved, true);
  }

  let lastTs = 0;
  function frame(ts) {
    requestAnimationFrame(frame);   // schedule first: an exception below never stops the loop
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > DT_MAX) dt = DT_MAX;
    try { update(dt); } catch (err) { report('core.update', err); }
    try { render(); } catch (err) { report('core.render', err); }
  }

  game.start = () => {
    if (game.started) return;
    // place the player in the initial scene first so system init() can read game.scene / game.player
    const id = pickInitialScene();
    let initialId = null;
    if (id) {
      const target = game.scenes[id];
      const saved = id === state.player.scene && Number.isFinite(state.player.x) && Number.isFinite(state.player.y)
        ? { x: state.player.x, y: state.player.y } : null;
      game.scene = target;
      state.player.scene = id;
      refreshSceneEnts();
      placePlayerIn(target, null, saved);
      snapCamera();
      initialId = id;
    }
    game.started = true;
    for (const s of systems.slice()) {
      if (typeof s.init !== 'function') continue;
      try { s.init(); } catch (err) { report(`系统 ${s.id}.init`, err); }
    }
    if (initialId && game.scene && game.scene.id === initialId) {
      // nobody moved us during init: run the regular enter sequence (onEnter, scene:enter, music, save)
      const pos = { x: player.x, y: player.y };
      game.scene = null;
      enterScene(initialId, pos, true);
    } else if (!game.scene) {
      enterInitial();
    }
    game.emit('game:start', {});
    lastTs = performance.now();
    requestAnimationFrame(frame);
  };

  // ---------------------------------------------------------------- window hooks
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && game.started) game.save();
    keys.clear();
  });
  window.addEventListener('pagehide', () => { if (game.started) game.save(); });

  return game;
}
