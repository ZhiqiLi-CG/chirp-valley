// 啾啾谷 · core engine: state + saves, events, scenes, entities, systems, items, navigation, camera,
// input (keyboard, mouse, touch joystick), draw passes, scene transitions, loop.
// Plain ES module, no dependencies. See CONTRACT.md for the base API; additions are listed here.
//
// ---- additions (all optional for modules) ----
// game.findPath(x1, y1, x2, y2, opts?) -> [{x, y}, ...] (start excluded, goal last) | null
//     Grid A* (16 px cells) over scene.isSolid + the solid entities of the current scene; capped search,
//     string-pulled. Solid entities overlapping the start (the mover itself) never block.
//     opts: {scene: id (another scene: isSolid only), ignore: entity | id, entities: false,
//            partial: true (path to the closest reachable point instead of null), maxNodes: 6000,
//            hw, up, down: feet box half-width / up / down (default 7, 6, 2)}
// game.walkTo(x, y, {run}?)           the player path-finds there (tap-to-walk uses the same)
// game.exportSave() -> JSON string ; game.importSave(json | object, {reload: true}?) -> bool
// game.onMigrate(fn(state, fromVersion, toVersion)) -> off()   called in start() before system init()
//     when the loaded save is older than game.saveVersion ; game.loadedSaveVersion
// game.showTitle(text, sub?)          canvas name card (on scene change only when no ui module shows its own
//     scene card) ; game.isTransitioning()
// game.input {mode: 'key'|'mouse'|'touch', touch} ; game.debug {on, toggle()}   (F3 or ?debug in the URL)
// game.player.vx / .vy (px/s), .running ; events 'player:step' {x, y, running}, 'save:import' {version}
// Entity extras: sortY (y-sort key instead of y) ; layer (see draw order) ; alwaysUpdate (update every
//     frame even far off-screen; other far entities tick at 4 Hz with the accumulated dt) ;
//     fadeWhenBehind + fadeRect {x, y, w, h} (relative to the feet; default from w and drawH = 72) +
//     fadeAlpha (0.45) ; highlight: false (no ring under it) ; ringY ; cullMargin (extra px before draw
//     culling) ; drawOver(ctx, t) (drawn after scene.drawOver: name tags, bubbles, markers).
// Scene extras: drawables(view) -> [{x, y, sortY?, layer?, draw(ctx, t), fadeWhenBehind?, fadeRect?}]
//     y-sorted with entities and the player every frame (return the visible ones; reuse the objects) ;
//     subtitle (second line of the name card) ; footDust: false (no footstep dust, e.g. carpets).
//
// ---- draw order of one frame ----
// world   1 scene.drawGround(ctx, view)
//         2 footstep dust, walk marker, highlight ring under the interact target
//         3 the y-sorted pass: entities with layer < 10, scene.drawables(view) items and the player,
//           ordered by layer (default 0; negative = flat things under everyone; 1..9 = above every
//           layer-0 thing, the player included) and then by sortY ?? y (the feet line).
//           fadeWhenBehind items that cover the player standing behind them are drawn translucent.
//         4 scene.drawOver(ctx, view): ALWAYS above the whole pass, the player included. Use it only for
//           things the player can never stand in front of (eaves of a wall the player walks under, a top
//           border row of trees, bridges, door lintels). Anything the player can also pass in front of
//           (a tree crown, a house roof) belongs in pass 3: an entity, or a drawables item whose y is its
//           base line (+ fadeWhenBehind so the player stays visible behind it).
//         5 entities with layer >= 10, then every drawn entity's drawOver(ctx, t)
//         6 systems' drawWorld(ctx)
// screen  7 systems' drawOverlay(ctx, w, h), portal hints, prompt bubble, touch controls, F3 overlay,
//           scene transition (iris + name card)

const SAVE_KEY = 'chirp_valley_save';
const BACKUP_KEY = 'chirp_valley_save_backup';
const CORRUPT_KEY = 'chirp_valley_save_corrupt';
const SAVE_VERSION = 2;
const BACKUP_EVERY_MS = 60 * 1000;
const TILE = 32;
const VIEW_AREA = 20 * 12 * TILE * TILE;   // aim: roughly 20 x 12 tiles visible
const AUTOSAVE_SEC = 10;
const DT_MAX = 0.1;
const FEET_HW = 7, FEET_UP = 6, FEET_DOWN = 2;   // player feet box around (x, y)
const BG = '#1f2d2a';
const IRIS_COLOR = '#1b1526';
const IRIS_OUT = 0.32, IRIS_HOLD = 0.1, IRIS_IN = 0.44;
const TITLE_IN = 0.22, TITLE_HOLD = 1.0, TITLE_OUT = 0.45;
const OVER_LAYER = 10;
// movement feel
const RUN_MUL = 1.6;
const ACCEL_TIME = 0.11, DECEL_TIME = 0.08;   // seconds from rest to full speed / back
const LOOK_AHEAD = 34, CAM_RATE = 6.5, LOOK_RATE = 2.4;
// navigation
const NAV = 16, NAV_MAX_NODES = 6000, NAV_SNAP = 6;
// far-away entity updates
const FAR_TICK = 0.25, FAR_DT_MAX = 0.35;
// spatial buckets
const BUCKET_SIZE = 64, BUCKET_MIN = 40;
// touch controls (css px)
const JOY_R = 54, JOY_DEAD = 0.16, JOY_TAP_PX = 12, JOY_TAP_MS = 450;
const ACT_R = 34;
const DOUBLE_TAP_MS = 320;

const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC","Source Han Sans SC",system-ui,sans-serif';
const PROMPT_FONT = `600 14px ${FONT}`;
const KEY_FONT = `800 12px ${FONT}`;
const HINT_FONT = `600 12px ${FONT}`;
const TITLE_FONT = `800 22px ${FONT}`;
const SUB_FONT = `600 13px ${FONT}`;
const DEBUG_FONT = '12px ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace';
const TAU = Math.PI * 2;
const DASH = [5, 7];
const NO_DASH = [];
const NDX = [1, -1, 0, 0, 1, 1, -1, -1];
const NDY = [0, 0, 1, -1, 1, -1, 1, -1];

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
    version: SAVE_VERSION,
    player: { scene: 'town', x: null, y: null, name: '小啾', look: { ...DEFAULT_LOOK } },
    coins: 200,
    level: 1,
    xp: 0,
    inventory: {},
    time: { day: 1, minutes: 480 },
    mods: {},
    meta: { created: Date.now(), savedAt: 0, playTime: 0 },
  };
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (Number.isFinite(v) ? v : d);
const easeOutCubic = (p) => 1 - (1 - p) * (1 - p) * (1 - p);
const easeInCubic = (p) => p * p * p;
const easeOutBack = (p) => { const q = p - 1; return 1 + 2.70158 * q * q * q + 1.70158 * q * q; };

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

function parseSave(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try { const s = JSON.parse(raw); return isObj(s) ? s : null; } catch (_) { return null; }
}
const looksLikeSave = (s) => isObj(s) && (isObj(s.player) || isObj(s.mods) || isObj(s.inventory));

// repairs every field core relies on (in place) and returns the object
function normalizeState(s) {
  const d = defaultState();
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
  if (!isObj(s.meta)) s.meta = d.meta;
  if (!Number.isFinite(s.meta.playTime) || s.meta.playTime < 0) s.meta.playTime = 0;
  if (!Number.isFinite(s.version)) s.version = 1;
  return s;
}

// core schema migrations: CORE_MIGRATIONS[v] turns a v-1 save into a v save
const CORE_MIGRATIONS = {
  2(s) {   // v1 -> v2: meta {created, savedAt, playTime}
    if (!isObj(s.meta)) s.meta = { created: Date.now(), savedAt: 0, playTime: 0 };
  },
};
function migrateCore(s, from) {
  for (let v = Math.max(1, Math.floor(from)) + 1; v <= SAVE_VERSION; v++) {
    const fn = CORE_MIGRATIONS[v];
    if (!fn) continue;
    try { fn(s); } catch (err) { console.error(`[啾啾谷] 存档迁移到 v${v} 失败`, err); }
  }
  s.version = SAVE_VERSION;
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

// pill with a tail under it pointing at tx (one path so the outline is continuous)
function bubblePath(c, x, y, w, h, tx, tail) {
  const r = Math.min(h / 2, w / 2);
  tx = clamp(tx, x + r + 6, x + w - r - 6);
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
  c.lineTo(x + w, y + h - r);
  c.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  c.lineTo(tx + 6, y + h);
  c.lineTo(tx, y + h + tail);
  c.lineTo(tx - 6, y + h);
  c.lineTo(x + r, y + h);
  c.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  c.lineTo(x, y + r);
  c.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  c.closePath();
}

function sparklePath(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.34;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.closePath();
}

// spatial hash of entities (rebuilt per frame only when a scene holds many of them)
class Bucket {
  constructor(size) { this.size = size; this.cells = new Map(); this.used = []; this.big = []; this.out = []; this.on = false; }
  reset() {
    for (let i = 0; i < this.used.length; i++) this.used[i].length = 0;
    this.used.length = 0;
    this.big.length = 0;
  }
  clear() { this.reset(); this.cells.clear(); this.on = false; }
  insert(e, x0, y0, x1, y1) {
    const s = this.size;
    const cx0 = Math.floor(x0 / s), cx1 = Math.floor(x1 / s), cy0 = Math.floor(y0 / s), cy1 = Math.floor(y1 / s);
    if (!Number.isFinite(cx0 + cx1 + cy0 + cy1) || (cx1 - cx0 + 1) * (cy1 - cy0 + 1) > 48) { this.big.push(e); return; }
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const k = (cx + 2048) * 8192 + (cy + 2048);
        let a = this.cells.get(k);
        if (!a) { a = []; this.cells.set(k, a); }
        if (a.length === 0) this.used.push(a);
        a.push(e);
      }
    }
  }
  query(x0, y0, x1, y1, stamp) {
    const out = this.out;
    out.length = 0;
    for (let i = 0; i < this.big.length; i++) { const e = this.big[i]; if (e._cvQ !== stamp) { e._cvQ = stamp; out.push(e); } }
    const s = this.size;
    const cx0 = Math.floor(x0 / s), cx1 = Math.floor(x1 / s), cy0 = Math.floor(y0 / s), cy1 = Math.floor(y1 / s);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const a = this.cells.get((cx + 2048) * 8192 + (cy + 2048));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) { const e = a[i]; if (e._cvQ !== stamp) { e._cvQ = stamp; out.push(e); } }
      }
    }
    return out;
  }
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

  // ---------------------------------------------------------------- state + saves
  let knownSaved = false;   // a save exists in localStorage that we wrote / loaded
  let stopSaving = false;   // set when the save was wiped by someone else (reset) -> never write again
  let mainGood = false;     // the stored main save is known to be valid: safe to roll into the backup
  let lastBackupAt = 0;
  let loadedVersion = SAVE_VERSION;
  let loadNote = null;      // shown once the ui is up

  function readKey(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }

  function loadState() {
    const raw = readKey(SAVE_KEY);
    let s = parseSave(raw);
    if (raw != null) knownSaved = true;
    if (s) mainGood = true;
    else if (raw) {
      console.warn('[啾啾谷] 存档损坏，尝试使用备份。');
      try { if (readKey(CORRUPT_KEY) == null) localStorage.setItem(CORRUPT_KEY, raw); } catch (_) { /* no room */ }
      s = parseSave(readKey(BACKUP_KEY));
      if (s && !looksLikeSave(s)) s = null;
      loadNote = s ? '存档读取失败，已从备份恢复' : '存档读取失败，已开始新的存档';
    }
    loadedVersion = s ? num(s.version, 1) : SAVE_VERSION;
    s = normalizeState(s || {});
    if (loadedVersion < SAVE_VERSION) migrateCore(s, loadedVersion);
    else if (loadedVersion > SAVE_VERSION) console.warn(`[啾啾谷] 存档来自更新的版本 v${loadedVersion}（当前 v${SAVE_VERSION}）`);
    return s;
  }

  const state = loadState();

  // ---------------------------------------------------------------- game object
  const game = {
    TILE,
    version: '1.1',
    saveVersion: SAVE_VERSION,
    loadedSaveVersion: loadedVersion,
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
    player: { x: 0, y: 0, dir: 'down', moving: false, speed: 130, frozen: false, hidden: false, vx: 0, vy: 0, running: false },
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
    let prev = null;
    try { prev = localStorage.getItem(SAVE_KEY); } catch (err) { report('save', err); return false; }
    if (knownSaved && prev === null) {
      // the save was wiped while we were running (settings -> reset): do not resurrect it
      stopSaving = true;
      return false;
    }
    syncPlayerToState();
    let json;
    try {
      if (!isObj(state.meta)) state.meta = { created: Date.now(), savedAt: 0, playTime: 0 };
      state.meta.savedAt = Date.now();
      json = JSON.stringify(state);
    } catch (err) { report('save(序列化)', err); return false; }
    const now = Date.now();
    if (mainGood && prev && now - lastBackupAt >= BACKUP_EVERY_MS) {
      lastBackupAt = now;
      try { localStorage.setItem(BACKUP_KEY, prev); } catch (_) { /* no room for a backup: the main save matters more */ }
    }
    try { localStorage.setItem(SAVE_KEY, json); }
    catch (err) {
      try { localStorage.removeItem(BACKUP_KEY); localStorage.setItem(SAVE_KEY, json); }
      catch (err2) { report('save', err2); return false; }
    }
    knownSaved = true;
    mainGood = true;
    return true;
  };

  // wipes the save and reloads the page (helper for a "reset" button)
  game.resetSave = () => {
    stopSaving = true;
    try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(BACKUP_KEY); } catch (_) { /* ignore */ }
    try { location.reload(); } catch (_) { /* ignore */ }
  };

  game.exportSave = () => {
    syncPlayerToState();
    try { return JSON.stringify(state); } catch (err) { report('exportSave', err); return ''; }
  };

  // replaces the save with `json` (string or object) and reloads (modules hold references into state)
  game.importSave = (json, opts) => {
    let s = null;
    if (typeof json === 'string') s = parseSave(json.replace(/^\uFEFF/, '').trim());
    else if (isObj(json)) s = clone(json);
    if (isObj(s) && !looksLikeSave(s) && looksLikeSave(s.state)) s = s.state;
    if (!looksLikeSave(s)) return false;
    const v = num(s.version, 1);
    s = normalizeState(s);
    s.version = v;   // migrations run on the reload
    let text;
    try { text = JSON.stringify(s); } catch (_) { return false; }
    try {
      syncPlayerToState();
      try { localStorage.setItem(BACKUP_KEY, JSON.stringify(state)); } catch (_) { /* no room: import anyway */ }
      localStorage.setItem(SAVE_KEY, text);
    } catch (err) { report('importSave', err); return false; }
    stopSaving = true;   // nothing may overwrite the imported save before the reload
    knownSaved = true;
    game.emit('save:import', { version: v });
    if (!isObj(opts) || opts.reload !== false) setTimeout(() => { try { location.reload(); } catch (_) { /* ignore */ } }, 300);
    return true;
  };

  const migrateHooks = [];
  game.onMigrate = (fn) => {
    if (typeof fn !== 'function') return () => {};
    migrateHooks.push(fn);
    return () => { const i = migrateHooks.indexOf(fn); if (i >= 0) migrateHooks.splice(i, 1); };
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
  const interEnts = [];     // interactable ones among them
  const overlapNow = [];    // solid entities the player already overlaps (never block on those)
  const solidBucket = new Bucket(BUCKET_SIZE);
  const interBucket = new Bucket(BUCKET_SIZE * 2);
  let maxInterR = 0;
  let qStamp = 0;
  let bucketScene = null;
  function refreshSceneEnts() {
    sceneEnts.length = 0;
    solidEnts.length = 0;
    interEnts.length = 0;
    maxInterR = 0;
    const sid = game.scene ? game.scene.id : null;
    if (bucketScene !== sid) { solidBucket.clear(); interBucket.clear(); bucketScene = sid; }
    if (sid == null) return;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      if (e.scene !== sid) continue;
      sceneEnts.push(e);
      if (e.hidden) continue;
      if (e.solid) solidEnts.push(e);
      if (typeof e.interact === 'function') {
        interEnts.push(e);
        const r = num(e.radius, 40);
        if (r > maxInterR) maxInterR = r;
      }
    }
    solidBucket.on = solidEnts.length >= BUCKET_MIN;
    if (solidBucket.on) {
      solidBucket.reset();
      for (let i = 0; i < solidEnts.length; i++) {
        const e = solidEnts[i];
        const hw = (e.w || 0) / 2, hh = (e.h || 0) / 2;
        solidBucket.insert(e, e.x - hw, e.y - hh, e.x + hw, e.y + hh);
      }
    }
    interBucket.on = interEnts.length >= BUCKET_MIN;
    if (interBucket.on) {
      interBucket.reset();
      for (let i = 0; i < interEnts.length; i++) { const e = interEnts[i]; interBucket.insert(e, e.x, e.y, e.x, e.y); }
    }
  }
  // solid entities whose box may touch [x0,x1]x[y0,y1] (padding covers movement since the last rebuild)
  function solidNear(x0, y0, x1, y1) {
    if (!solidBucket.on) return solidEnts;
    return solidBucket.query(x0 - 8, y0 - 8, x1 + 8, y1 + 8, ++qStamp);
  }

  // ---------------------------------------------------------------- collision
  function solidIn(sc, px, py) {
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
    if (solidIn(sc, x, y) ||
        solidIn(sc, x - FEET_HW, y - FEET_UP) || solidIn(sc, x + FEET_HW, y - FEET_UP) ||
        solidIn(sc, x - FEET_HW, y + FEET_DOWN) || solidIn(sc, x + FEET_HW, y + FEET_DOWN) ||
        solidIn(sc, x, y - FEET_UP) || solidIn(sc, x, y + FEET_DOWN)) return true;
    const list = solidNear(x - FEET_HW, y - FEET_UP, x + FEET_HW, y + FEET_DOWN);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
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
    if (bx && Math.abs(sy) < Math.abs(sx) * 0.3) cornerAssist(true, Math.sign(sx), dist);
    else if (by && Math.abs(sx) < Math.abs(sy) * 0.3) cornerAssist(false, Math.sign(sy), dist);
  }

  // ---------------------------------------------------------------- navigation (grid A*)
  const nav = { cols: 0, rows: 0, cap: 0, gen: 0, seen: null, free: null, gst: null, closed: null, g: null, parent: null, hi: [], hf: [] };
  // what a cell test checks: the player rules (blockedAt) or a generic mover box
  const navCtx = { player: true, sc: null, hw: FEET_HW, up: FEET_UP, down: FEET_DOWN, ents: true, ignore: null, skip: [] };

  function navBlocked(x, y) {
    if (navCtx.player) return blockedAt(x, y);
    const sc = navCtx.sc, hw = navCtx.hw, up = navCtx.up, dn = navCtx.down;
    const W = sc.w * TILE, H = sc.h * TILE;
    if (x - hw < 0 || x + hw > W || y - up < 0 || y + dn > H) return true;
    if (solidIn(sc, x, y) || solidIn(sc, x - hw, y - up) || solidIn(sc, x + hw, y - up) ||
        solidIn(sc, x - hw, y + dn) || solidIn(sc, x + hw, y + dn) ||
        solidIn(sc, x, y - up) || solidIn(sc, x, y + dn)) return true;
    if (!navCtx.ents) return false;
    const list = solidNear(x - hw, y - up, x + hw, y + dn);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e._removed || e.hidden || e === navCtx.ignore || navCtx.skip.indexOf(e) >= 0) continue;
      const ew = (e.w || 0) / 2, eh = (e.h || 0) / 2;
      if (x + hw > e.x - ew && x - hw < e.x + ew && y + dn > e.y - eh && y - up < e.y + eh) return true;
    }
    return false;
  }

  function navAlloc(n) {
    if (nav.cap >= n) return;
    nav.cap = n;
    nav.seen = new Uint32Array(n); nav.free = new Uint8Array(n); nav.gst = new Uint32Array(n);
    nav.closed = new Uint32Array(n); nav.g = new Float32Array(n); nav.parent = new Int32Array(n);
    nav.gen = 0;
  }
  function cellFree(ci) {
    if (nav.seen[ci] !== nav.gen) {
      nav.seen[ci] = nav.gen;
      const cx = ci % nav.cols, cy = (ci / nav.cols) | 0;
      nav.free[ci] = navBlocked(cx * NAV + NAV / 2, cy * NAV + NAV / 2) ? 2 : 1;
    }
    return nav.free[ci] === 1;
  }
  function heapPush(i, f) {
    const hi = nav.hi, hf = nav.hf;
    let k = hi.length;
    hi.push(i); hf.push(f);
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hf[p] <= f) break;
      hi[k] = hi[p]; hf[k] = hf[p]; k = p;
    }
    hi[k] = i; hf[k] = f;
  }
  function heapPop() {
    const hi = nav.hi, hf = nav.hf;
    const top = hi[0];
    const li = hi.pop(), lf = hf.pop();
    const n = hi.length;
    if (n > 0) {
      let k = 0;
      for (;;) {
        const a = 2 * k + 1, b = a + 1;
        if (a >= n) break;
        const c = b < n && hf[b] < hf[a] ? b : a;
        if (hf[c] >= lf) break;
        hi[k] = hi[c]; hf[k] = hf[c]; k = c;
      }
      hi[k] = li; hf[k] = lf;
    }
    return top;
  }
  const octile = (ax, ay, bx, by) => {
    const dx = Math.abs(ax - bx), dy = Math.abs(ay - by);
    return dx > dy ? dx + 0.41421 * dy : dy + 0.41421 * dx;
  };
  function lineClear(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d / 4);
    for (let s = 1; s <= n; s++) {
      const t = s / n;
      if (navBlocked(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }
  function smoothPath(x1, y1, pts) {
    if (pts.length <= 1) return pts;
    const out = [];
    let ax = x1, ay = y1, i = 0;
    while (i < pts.length) {
      let j = i;
      const lim = Math.min(pts.length - 1, i + 24);
      for (let k = i + 1; k <= lim; k++) {
        if (pts[k].soft) break;
        if (lineClear(ax, ay, pts[k].x, pts[k].y)) j = k; else break;
      }
      out.push(pts[j]);
      ax = pts[j].x; ay = pts[j].y;
      i = j + 1;
    }
    return out;
  }

  let lastPathMs = 0;
  // A* from (x1,y1) to (x2,y2) in scene sc under the current navCtx.
  // o: {partial, maxNodes, approach (append the exact goal even if blocked, the walker stops at the wall)}
  function astar(sc, x1, y1, x2, y2, o) {
    const t0 = performance.now();
    const cols = Math.max(1, Math.ceil((sc.w * TILE) / NAV)), rows = Math.max(1, Math.ceil((sc.h * TILE) / NAV));
    navAlloc(cols * rows);
    nav.cols = cols; nav.rows = rows;
    nav.gen++;
    if (nav.gen >= 0xfffffff0) { nav.seen.fill(0); nav.gst.fill(0); nav.closed.fill(0); nav.gen = 1; }
    const gen = nav.gen;
    const cellOf = (x, y) => clamp(Math.floor(y / NAV), 0, rows - 1) * cols + clamp(Math.floor(x / NAV), 0, cols - 1);
    const start = cellOf(x1, y1);
    let goal = cellOf(x2, y2);
    let snapped = false;
    if (goal !== start && !cellFree(goal)) {
      // nearest free cell around the goal (prefers cells close to the goal, then close to the start)
      const gx0 = goal % cols, gy0 = (goal / cols) | 0;
      let best = -1, bestS = Infinity;
      for (let r = 1; r <= NAV_SNAP && best < 0; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const cx = gx0 + dx, cy = gy0 + dy;
            if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
            const ci = cy * cols + cx;
            if (!cellFree(ci)) continue;
            const px = cx * NAV + NAV / 2, py = cy * NAV + NAV / 2;
            const sc2 = Math.hypot(px - x2, py - y2) + 0.15 * Math.hypot(px - x1, py - y1);
            if (sc2 < bestS) { bestS = sc2; best = ci; }
          }
        }
      }
      if (best >= 0) { goal = best; snapped = true; }
    }
    const gx = goal % cols, gy = (goal / cols) | 0;
    const maxNodes = Math.max(50, num(o.maxNodes, NAV_MAX_NODES));
    nav.hi.length = 0; nav.hf.length = 0;
    nav.g[start] = 0; nav.gst[start] = gen; nav.parent[start] = -1;
    heapPush(start, octile(start % cols, (start / cols) | 0, gx, gy));
    let best = start, bestH = Infinity, found = false, expanded = 0;
    while (nav.hi.length) {
      const ci = heapPop();
      if (nav.closed[ci] === gen) continue;
      nav.closed[ci] = gen;
      if (ci === goal) { found = true; break; }
      const cx = ci % cols, cy = (ci / cols) | 0;
      const h = octile(cx, cy, gx, gy);
      if (h < bestH) { bestH = h; best = ci; }
      if (++expanded > maxNodes) break;
      const gci = nav.g[ci];
      for (let k = 0; k < 8; k++) {
        const dx = NDX[k], dy = NDY[k];
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const ni = ny * cols + nx;
        if (nav.closed[ni] === gen || !cellFree(ni)) continue;
        if (dx && dy && (!cellFree(cy * cols + nx) || !cellFree(ny * cols + cx))) continue;   // no corner cutting
        const ng = gci + (dx && dy ? 1.41421 : 1);
        if (nav.gst[ni] === gen && nav.g[ni] <= ng) continue;
        nav.gst[ni] = gen; nav.g[ni] = ng; nav.parent[ni] = ci;
        heapPush(ni, ng + octile(nx, ny, gx, gy));
      }
    }
    if (!found && !o.partial) { lastPathMs = performance.now() - t0; return null; }
    const end = found ? goal : best;
    const cells = [];
    for (let c = end; c !== start && c >= 0 && cells.length < 4096; c = nav.parent[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => ({ x: (c % cols) * NAV + NAV / 2, y: ((c / cols) | 0) * NAV + NAV / 2 }));
    if (found) {
      if (!navBlocked(x2, y2)) {
        if (pts.length && !snapped) pts[pts.length - 1] = { x: x2, y: y2 };
        else if (!pts.length || Math.hypot(pts[pts.length - 1].x - x2, pts[pts.length - 1].y - y2) > 1) pts.push({ x: x2, y: y2 });
      } else if (o.approach) {
        const last = pts.length ? pts[pts.length - 1] : { x: x1, y: y1 };
        if (Math.hypot(last.x - x2, last.y - y2) <= 40) pts.push({ x: x2, y: y2, soft: true });
      }
    }
    const out = smoothPath(x1, y1, pts);
    lastPathMs = performance.now() - t0;
    return out;
  }

  game.findPath = (x1, y1, x2, y2, opts) => {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return null;
    const o = isObj(opts) ? opts : {};
    const sc = o.scene != null ? game.scenes[o.scene] : game.scene;
    if (!sc) return null;
    navCtx.player = false;
    navCtx.sc = sc;
    navCtx.hw = num(o.hw, FEET_HW); navCtx.up = num(o.up, FEET_UP); navCtx.down = num(o.down, FEET_DOWN);
    navCtx.ents = o.entities !== false && sc === game.scene;
    navCtx.ignore = o.ignore && typeof o.ignore === 'object' ? o.ignore : o.ignore != null ? entityById.get(o.ignore) || null : null;
    navCtx.skip.length = 0;
    if (navCtx.ents) {
      for (let i = 0; i < solidEnts.length; i++) {
        const e = solidEnts[i], ew = (e.w || 0) / 2, eh = (e.h || 0) / 2;
        if (x1 + navCtx.hw > e.x - ew && x1 - navCtx.hw < e.x + ew && y1 + navCtx.down > e.y - eh && y1 - navCtx.up < e.y + eh) navCtx.skip.push(e);
      }
    }
    try {
      const path = astar(sc, x1, y1, x2, y2, { partial: !!o.partial, maxNodes: o.maxNodes, approach: false });
      return path ? path.map((p) => ({ x: p.x, y: p.y })) : null;
    } catch (err) {
      report('findPath', err);
      return null;
    } finally {
      navCtx.player = true; navCtx.sc = null; navCtx.ignore = null; navCtx.skip.length = 0;
    }
  };

  // ---------------------------------------------------------------- canvas, zoom, camera
  let scale = 1;            // device px per world px
  const camF = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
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
    layout.at = -1;
    if (game.scene) snapCamera();
  }

  const tmpTarget = { x: 0, y: 0 };
  function cameraTarget() {
    const sc = game.scene;
    const vw = game.view.w, vh = game.view.h;
    const W = sc.w * TILE, H = sc.h * TILE;
    let x = player.x + look.x - vw / 2, y = player.y - 18 + look.y - vh / 2;
    x = W <= vw ? (W - vw) / 2 : clamp(x, 0, W - vw);
    y = H <= vh ? (H - vh) / 2 : clamp(y, 0, H - vh);
    tmpTarget.x = x; tmpTarget.y = y;
    return tmpTarget;
  }
  function snapCamera() {
    if (!game.scene) return;
    look.x = 0; look.y = 0;
    const t = cameraTarget();
    camF.x = t.x; camF.y = t.y;
    syncCamera();
  }
  function syncCamera() {
    game.camera.x = Math.round(camF.x * scale) / scale;
    game.camera.y = Math.round(camF.y * scale) / scale;
  }
  function followCamera(dt) {
    // look ahead in the direction of travel, eased so stops and turns do not jerk the view
    const base = num(player.speed, 130) || 130;
    const lx = clamp(player.vx / base, -1.5, 1.5) * LOOK_AHEAD;
    const ly = clamp(player.vy / base, -1.5, 1.5) * LOOK_AHEAD * 0.6;
    const kl = 1 - Math.exp(-dt * LOOK_RATE);
    look.x += (lx - look.x) * kl;
    look.y += (ly - look.y) * kl;
    const t = cameraTarget();
    const dx = t.x - camF.x, dy = t.y - camF.y;
    if (Math.abs(dx) > game.view.w || Math.abs(dy) > game.view.h) { camF.x = t.x; camF.y = t.y; }
    else {
      const k = 1 - Math.exp(-dt * CAM_RATE);
      camF.x += dx * k; camF.y += dy * k;
      if (Math.abs(t.x - camF.x) < 0.05) camF.x = t.x;
      if (Math.abs(t.y - camF.y) < 0.05) camF.y = t.y;
    }
    syncCamera();
  }

  game.screenToWorld = (sx, sy) => ({ x: game.camera.x + sx / game.zoom, y: game.camera.y + sy / game.zoom });
  game.worldToScreen = (wx, wy) => ({ x: (wx - game.camera.x) * game.zoom, y: (wy - game.camera.y) * game.zoom });

  // ---------------------------------------------------------------- scene switching (iris + name card)
  const fade = { active: false, phase: 'out', t: 0, to: null, pos: null };
  const title = { text: '', sub: '', t: -1 };
  let portalLock = true;
  const reducedMotion = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (_) { return false; } })();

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
    player.vx = 0; player.vy = 0;
    walk.active = false;
    dragPointer = null;
    dust.length = 0;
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

  game.showTitle = (text, sub) => {
    if (text == null || text === '') return;
    title.text = String(text);
    title.sub = sub == null ? '' : String(sub);
    title.t = 0;
  };
  // the ui module shows its own scene card on scene:enter (during the closed iris); core's card is the fallback
  const showSceneTitle = (sc) => {
    if (!sc || game.ui) return;
    game.showTitle(sc.name || sc.id, typeof sc.subtitle === 'string' ? sc.subtitle : '');
  };

  game.gotoScene = (id, pos) => {
    if (!game.scenes[id]) {
      toast('即将开放', { icon: '🚧' });
      return false;
    }
    if (fade.active && fade.phase !== 'in' && fade.to !== null) return false;
    if (!game.started || !game.scene) return enterScene(id, pos, !game.scene);
    // called while the iris is still opening: close it again from where it is (opening iris: already shut)
    let t0 = 0;
    if (fade.active) t0 = fade.phase === 'in' ? (1 - clamp(fade.t / IRIS_IN, 0, 1)) * IRIS_OUT : IRIS_OUT;
    fade.active = true;
    fade.phase = 'out';
    fade.t = t0;
    fade.to = id;
    fade.pos = pos || null;
    walk.active = false;
    dragPointer = null;
    pendingInteract = null;
    return true;
  };
  game.isTransitioning = () => fade.active;

  function updateFade(dt) {
    if (title.t >= 0) title.t += dt;
    if (!fade.active) return;
    fade.t += dt;
    if (fade.phase === 'out' && fade.t >= IRIS_OUT) {
      if (!enterScene(fade.to, fade.pos, false)) { fade.active = false; return; }
      fade.phase = 'hold';
      fade.t = 0;
      showSceneTitle(game.scene);
    } else if (fade.phase === 'hold' && fade.t >= IRIS_HOLD) {
      fade.phase = 'in';
      fade.t = 0;
    } else if (fade.phase === 'in' && fade.t >= IRIS_IN) {
      fade.active = false;
    }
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
    player.vx = 0; player.vy = 0;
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
    const r = num(e.radius, 40) + slack;
    const dx = e.x - player.x, dy = e.y - player.y;
    return dx * dx + dy * dy <= r * r;
  }

  function updateInteractTarget() {
    let best = null, bestD = Infinity;
    const R = maxInterR;
    const list = interBucket.on ? interBucket.query(player.x - R, player.y - R, player.x + R, player.y + R, ++qStamp) : interEnts;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e._removed || e.hidden || typeof e.interact !== 'function') continue;
      const r = num(e.radius, 40);
      if (!(r > 0)) continue;
      const dx = e.x - player.x, dy = e.y - player.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r * r && d2 < bestD) { best = e; bestD = d2; }
    }
    interactTarget = best;
    game.interactTarget = best;
  }

  function pickEntity(wx, wy, extra = 0) {
    let best = null, bestD = Infinity;
    for (let i = 0; i < interEnts.length; i++) {
      const e = interEnts[i];
      if (e._removed || e.hidden || typeof e.interact !== 'function') continue;
      if (!(num(e.radius, 40) > 0)) continue;
      const hw = Math.max((e.w || 0) / 2, 14) + 6 + extra;
      const top = Math.max(e.h || 0, 40) + extra;
      if (wx < e.x - hw || wx > e.x + hw || wy < e.y - top || wy > e.y + (e.h || 0) / 2 + 8 + extra) continue;
      const dx = wx - e.x, dy = wy - (e.y - 14);
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD) { best = e; bestD = d2; }
    }
    return best;
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  const walk = { active: false, x: 0, y: 0, tx: 0, ty: 0, path: [], idx: 0, stuck: 0, repaths: 0, mark: 0, run: false };
  const drag = { sx: 0, sy: 0, wx: 0, wy: 0, moved: false, pending: false, planAt: -1 };
  const coarse = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (_) { return false; } })();
  let lastInput = coarse ? 'touch' : 'key';   // 'key' | 'mouse' | 'touch'
  let lastBlockAt = -1e9;           // performance.now() of the last frame the UI was blocking
  let dragPointer = null;
  let hoverCursor = '';
  let keyRun = false;
  const lastMoveKey = { code: '', t: -1e9 };
  const lastTap = { t: -1e9, x: 0, y: 0 };
  const promptRect = { visible: false, x: 0, y: 0, w: 0, h: 0 };
  const touch = { joy: null, actId: null, actPressed: false, used: false };
  const actBtn = { visible: false, x: 0, y: 0 };
  const layout = { at: -1, barTop: null, hudHidden: false, sl: 0, sr: 0, sb: 0 };

  game.input = {
    get mode() { return lastInput; },
    get touch() { return lastInput === 'touch'; },
  };

  function isTypingTarget(t) {
    if (!t || !t.tagName) return false;
    const tag = t.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
  }
  function inputAllowed() {
    return !uiBlocking() && !fade.active && !player.frozen && !!game.scene && performance.now() - lastBlockAt > 220;
  }
  function anyMoveKey() {
    for (const c of keys) if (MOVE_CODES[c] !== undefined) return true;
    return false;
  }

  window.addEventListener('keydown', (ev) => {
    const code = ev.code;
    if (code === 'F3') { ev.preventDefault(); debug.toggle(); return; }
    if (isTypingTarget(ev.target)) return;
    if (code === 'ShiftLeft' || code === 'ShiftRight') { keys.add(code); return; }
    const isMove = MOVE_CODES[code] !== undefined;
    const isAct = ACT_CODES.has(code);
    if (!isMove && !isAct) return;
    if (uiBlocking()) return;   // let the UI handle its own keys
    lastInput = 'key';
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae !== canvas && ae.tagName === 'BUTTON') ae.blur();
    if (code === 'Space' || code.startsWith('Arrow')) ev.preventDefault();
    if (isMove) {
      if (!ev.repeat && !keys.has(code)) {
        // double-tap a direction to run until every direction key is released
        const now = performance.now();
        if (lastMoveKey.code === code && now - lastMoveKey.t < 280) keyRun = true;
        lastMoveKey.code = code; lastMoveKey.t = now;
      }
      keys.add(code);
      return;
    }
    if (isAct && !ev.repeat && inputAllowed()) {
      if (code !== 'KeyE') ev.preventDefault();
      if (interactTarget) doInteract(interactTarget);
    }
  });
  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.code);
    if (keyRun && !anyMoveKey()) keyRun = false;
  });
  window.addEventListener('blur', () => { keys.clear(); keyRun = false; dragPointer = null; touch.joy = null; touch.actId = null; touch.actPressed = false; });

  function canvasPoint(ev) {
    const r = canvas.getBoundingClientRect();
    const sx = (ev.clientX - r.left) * (game.screen.w / (r.width || 1));
    const sy = (ev.clientY - r.top) * (game.screen.h / (r.height || 1));
    return { sx, sy };
  }

  function planWalk(x, y) {
    navCtx.player = true;
    let path = null;
    try { path = astar(game.scene, player.x, player.y, x, y, { partial: true, approach: true }); }
    catch (err) { report('寻路', err); }
    return path || [{ x, y, soft: true }];   // no grid answer: straight line, as before
  }
  function setWalk(x, y, opts) {
    const sc = game.scene;
    if (!sc) return;
    x = clamp(x, FEET_HW + 1, sc.w * TILE - FEET_HW - 1);
    y = clamp(y, FEET_UP + 1, sc.h * TILE - FEET_DOWN - 1);
    walk.tx = x; walk.ty = y;
    walk.path = planWalk(x, y);
    walk.idx = 0;
    walk.stuck = 0;
    walk.repaths = 0;
    walk.run = !!(opts && opts.run);
    const end = walk.path[walk.path.length - 1];
    walk.active = !!end;
    if (end) { walk.x = end.x; walk.y = end.y; }
    if (!(opts && opts.silent)) walk.mark = walk.active ? 0.7 : 0;
  }
  game.walkTo = (x, y, opts) => {
    if (game.scene && Number.isFinite(x) && Number.isFinite(y)) { pendingInteract = null; setWalk(x, y, opts); }
  };

  const hitPrompt = (sx, sy) => promptRect.visible && interactTarget && sx >= promptRect.x && sx <= promptRect.x + promptRect.w &&
    sy >= promptRect.y && sy <= promptRect.y + promptRect.h;
  const hitAction = (sx, sy) => actBtn.visible && Math.hypot(sx - actBtn.x, sy - actBtn.y) <= ACT_R + 10;

  // a click / tap on the world at screen point (sx, sy); returns true if it hit an entity
  function tapAt(sx, sy, run) {
    if (hitPrompt(sx, sy)) { doInteract(interactTarget); return true; }
    const w = game.screenToWorld(sx, sy);
    const hit = pickEntity(w.x, w.y, lastInput === 'touch' ? 8 : 0);
    if (hit) {
      if (inRange(hit)) doInteract(hit);
      else { setWalk(hit.x, hit.y, { run }); pendingInteract = hit; }
      return true;
    }
    pendingInteract = null;
    setWalk(w.x, w.y, { run });
    return false;
  }
  function isDoubleTap(sx, sy, now) {
    return now - lastTap.t < DOUBLE_TAP_MS && Math.hypot(sx - lastTap.x, sy - lastTap.y) < 48;
  }

  canvas.addEventListener('pointerdown', (ev) => {
    const isMouse = ev.pointerType === 'mouse';
    lastInput = isMouse ? 'mouse' : 'touch';
    if (isMouse && ev.button !== 0) return;
    if (ev.cancelable) ev.preventDefault();
    if (!inputAllowed()) return;
    const { sx, sy } = canvasPoint(ev);
    const now = performance.now();
    if (!isMouse && hitAction(sx, sy)) {
      touch.actId = ev.pointerId;
      touch.actPressed = true;
      if (interactTarget) doInteract(interactTarget);
      return;
    }
    if (hitPrompt(sx, sy)) { doInteract(interactTarget); return; }
    const dbl = isDoubleTap(sx, sy, now);
    if (!isMouse && !touch.joy && sx < game.screen.w * 0.5) {
      // left half: a floating stick appears under the thumb (a quick tap there is still tap-to-walk)
      touch.joy = { id: ev.pointerId, ox: sx, oy: sy, x: sx, y: sy, t0: now, active: false, run: dbl };
      try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
      return;
    }
    if (!isMouse && touch.joy && touch.joy.active) return;   // steering with the stick: other fingers only use the button
    if (dragPointer !== null && dragPointer !== ev.pointerId) return;   // ignore extra fingers
    lastTap.t = now; lastTap.x = sx; lastTap.y = sy;
    const onEntity = tapAt(sx, sy, dbl || ev.shiftKey);
    if (onEntity) return;
    dragPointer = ev.pointerId;
    drag.sx = sx; drag.sy = sy; drag.moved = false; drag.pending = false; drag.planAt = game.time;
    try { canvas.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (ev) => {
    const j = touch.joy;
    if (j && ev.pointerId === j.id) {
      const { sx, sy } = canvasPoint(ev);
      j.x = sx; j.y = sy;
      const dx = sx - j.ox, dy = sy - j.oy, d = Math.hypot(dx, dy);
      if (!j.active && d > JOY_TAP_PX) {
        j.active = true;
        touch.used = true;
        walk.active = false;
        pendingInteract = null;
      }
      if (d > JOY_R) { j.ox = sx - (dx / d) * JOY_R; j.oy = sy - (dy / d) * JOY_R; }   // the base trails the thumb
      return;
    }
    if (dragPointer === ev.pointerId) {
      if (!inputAllowed()) { dragPointer = null; return; }
      const { sx, sy } = canvasPoint(ev);
      if (!drag.moved && Math.hypot(sx - drag.sx, sy - drag.sy) < 6) return;
      drag.moved = true;
      const w = game.screenToWorld(sx, sy);
      drag.wx = w.x; drag.wy = w.y; drag.pending = true;
      walk.mark = 0;
      return;
    }
    if (ev.pointerType === 'mouse' && game.scene) {
      const { sx, sy } = canvasPoint(ev);
      const w = game.screenToWorld(sx, sy);
      const cur = (hitPrompt(sx, sy) || pickEntity(w.x, w.y)) && !uiBlocking() ? 'pointer' : '';
      if (cur !== hoverCursor) { hoverCursor = cur; canvas.style.cursor = cur; }
    }
  });
  const endPointer = (ev) => {
    const j = touch.joy;
    if (j && ev.pointerId === j.id) {
      touch.joy = null;
      const now = performance.now();
      if (!j.active && ev.type === 'pointerup' && now - j.t0 < JOY_TAP_MS && inputAllowed()) {
        lastTap.t = now; lastTap.x = j.ox; lastTap.y = j.oy;
        tapAt(j.ox, j.oy, j.run);
      }
      return;
    }
    if (touch.actId === ev.pointerId) { touch.actId = null; touch.actPressed = false; return; }
    if (dragPointer === ev.pointerId) {
      dragPointer = null;
      if (drag.pending && inputAllowed()) { drag.pending = false; setWalk(drag.wx, drag.wy, { silent: true, run: walk.run }); }
      if (walk.active) walk.mark = 0.5;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

  // ---------------------------------------------------------------- player movement
  let stepClock = 0;
  let animClock = 0;
  const dust = [];   // footstep puffs {x, y, t, life}

  function stopPlayer() {
    walk.active = false;
    pendingInteract = null;
    player.moving = false;
    player.running = false;
    player.vx = 0; player.vy = 0;
  }

  function updatePlayer(dt, blocking) {
    const canMove = !blocking && !player.frozen && !fade.active;
    if (!canMove) { stopPlayer(); return; }
    // refresh "already overlapping" list so entities that walked into the player never trap it
    overlapNow.length = 0;
    for (let i = 0; i < solidEnts.length; i++) if (overlapsEnt(player.x, player.y, solidEnts[i])) overlapNow.push(solidEnts[i]);

    // ---- what the player asks for: a unit direction (ix, iy) and an analog factor
    let ix = 0, iy = 0, analog = 1, viaPath = false, walkDist = Infinity;
    for (const code of keys) {
      const d = MOVE_CODES[code];
      if (d === 'up') iy -= 1; else if (d === 'down') iy += 1; else if (d === 'left') ix -= 1; else if (d === 'right') ix += 1;
    }
    ix = clamp(ix, -1, 1); iy = clamp(iy, -1, 1);
    let running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    if (ix || iy) {
      const l = Math.hypot(ix, iy); ix /= l; iy /= l;
      running = running || keyRun;
    } else {
      const j = touch.joy;
      if (j && j.active) {
        const jx = j.x - j.ox, jy = j.y - j.oy, m = Math.hypot(jx, jy) / JOY_R;
        if (m > JOY_DEAD) {
          ix = jx / (m * JOY_R); iy = jy / (m * JOY_R);
          analog = 0.3 + 0.7 * clamp((m - JOY_DEAD) / (0.85 - JOY_DEAD), 0, 1);
          running = running || j.run;
        }
      }
    }
    if (ix || iy) {
      if (walk.active) { walk.active = false; pendingInteract = null; }
    } else if (walk.active) {
      if (pendingInteract) {
        if (pendingInteract._removed || pendingInteract.scene !== game.scene.id) pendingInteract = null;
        else if (inRange(pendingInteract, -4)) { doInteract(pendingInteract); return; }
      }
      let wp = walk.path[walk.idx];
      while (wp) {
        const last = walk.idx === walk.path.length - 1;
        const d = Math.hypot(wp.x - player.x, wp.y - player.y);
        if (d < (last ? 1.5 : 7)) { walk.idx++; wp = walk.path[walk.idx]; } else break;
      }
      if (!wp) {
        walk.active = false;
        if (pendingInteract) {
          if (inRange(pendingInteract, 14)) doInteract(pendingInteract);
          else if (walk.repaths < 2) { walk.repaths++; replanWalk(pendingInteract.x, pendingInteract.y); }
          else pendingInteract = null;
        }
      } else {
        const dx = wp.x - player.x, dy = wp.y - player.y, d = Math.hypot(dx, dy);
        ix = dx / d; iy = dy / d;
        viaPath = true;
        if (walk.idx === walk.path.length - 1) walkDist = d;
        running = running || walk.run;
      }
    }

    // ---- velocity eases toward the asked velocity (gentle start and stop, quicker sharp turns)
    const base = num(player.speed, 130);
    const maxSp = base * (running ? RUN_MUL : 1) * analog;
    let tvx = 0, tvy = 0;
    if (ix || iy) {
      const sp = walkDist < Infinity ? Math.min(maxSp, 24 + walkDist * 9) : maxSp;
      tvx = ix * sp; tvy = iy * sp;
      if (Math.abs(ix) > Math.abs(iy) + 0.01) player.dir = ix > 0 ? 'right' : 'left';
      else player.dir = iy > 0 ? 'down' : 'up';
    }
    const cur = Math.hypot(player.vx, player.vy), tgt = Math.hypot(tvx, tvy);
    let rate = tgt >= cur ? base / ACCEL_TIME : base / DECEL_TIME;
    if (cur > 1 && tgt > 1 && player.vx * tvx + player.vy * tvy < 0.7 * cur * tgt) rate *= viaPath ? 3 : 2;
    const ddx = tvx - player.vx, ddy = tvy - player.vy, dd = Math.hypot(ddx, ddy), maxDv = rate * dt;
    if (dd <= maxDv) { player.vx = tvx; player.vy = tvy; }
    else { player.vx += (ddx / dd) * maxDv; player.vy += (ddy / dd) * maxDv; }
    if (!(ix || iy) && Math.abs(player.vx) < 2 && Math.abs(player.vy) < 2) {
      player.vx = 0; player.vy = 0; player.moving = false; player.running = false;
      return;
    }

    let sx = player.vx * dt, sy = player.vy * dt;
    if (walkDist < Infinity) {
      const sl = Math.hypot(sx, sy);
      if (sl > walkDist) { sx *= walkDist / sl; sy *= walkDist / sl; }
    }
    const ox = player.x, oy = player.y;
    moveBy(sx, sy);
    const moved = Math.hypot(player.x - ox, player.y - oy);
    const intended = Math.hypot(sx, sy);
    player.moving = moved > Math.max(0.05, intended * 0.1) && moved > 8 * dt;
    player.running = running && player.moving;

    if (walk.active && viaPath) {
      if (moved < Math.max(0.05, intended * 0.3)) {
        walk.stuck += dt;
        if (walk.stuck > 0.2) {
          const wp = walk.path[walk.idx];
          if (wp && !wp.soft && walk.repaths < 2) { walk.repaths++; replanWalk(walk.tx, walk.ty); }
          else {
            walk.active = false;
            player.vx = 0; player.vy = 0;
            if (pendingInteract && inRange(pendingInteract, 14)) doInteract(pendingInteract);
            pendingInteract = null;
          }
        }
      } else walk.stuck = 0;
    }
    if (player.moving) {
      const ratio = clamp(moved / dt / (base || 130), 0.4, RUN_MUL);
      stepClock += dt * ratio;
      if (stepClock >= 0.42) {
        stepClock = 0;
        try { game.audio?.sfx?.('step'); } catch (err) { report('audio.sfx', err); }
        game.emit('player:step', { x: player.x, y: player.y, running: player.running });
        if (game.scene.footDust !== false && (player.running || game.kit?.fx?.footDust)) {
          if (dust.length >= 16) dust.shift();
          dust.push({ x: player.x + (Math.random() - 0.5) * 6, y: player.y + 1, t: 0, life: player.running ? 0.5 : 0.42 });
        }
      }
    } else stepClock = 0.3;   // the first step of a new walk sounds quickly
  }
  function replanWalk(x, y) {
    walk.tx = x; walk.ty = y;
    walk.path = planWalk(x, y);
    walk.idx = 0;
    walk.stuck = 0;
    walk.active = walk.path.length > 0;
  }

  // ---------------------------------------------------------------- update
  let autosaveClock = 0;
  let frameDt = 0;
  const dbg = { fps: 0, frames: 0, acc: 0, ms: 0, upd: 0, drw: 0, drawn: 0, updated: 0, skipped: 0 };
  function update(dt) {
    game.time += dt;
    animClock += dt * (player.running ? 1.45 : 1);
    if (isObj(state.meta)) state.meta.playTime = num(state.meta.playTime, 0) + dt;
    const blocking = uiBlocking();
    if (blocking) { lastBlockAt = performance.now(); dragPointer = null; touch.joy = null; touch.actPressed = false; }
    updateFade(dt);

    if (!game.scene && sceneCount > 0 && game.started) enterInitial();

    if (game.scene) {
      refreshSceneEnts();
      if (drag.pending && dragPointer !== null && game.time - drag.planAt >= 0.15) {
        drag.pending = false;
        drag.planAt = game.time;
        setWalk(drag.wx, drag.wy, { silent: true, run: walk.run });
      }
      updatePlayer(dt, blocking);
      if (!fade.active) checkPortals();
      // entities far outside the view tick at 4 Hz with the accumulated dt (alwaysUpdate: every frame)
      const m = Math.max(game.view.w, game.view.h);
      const fx0 = game.camera.x - m, fx1 = game.camera.x + game.view.w + m;
      const fy0 = game.camera.y - m, fy1 = game.camera.y + game.view.h + m;
      let updated = 0, skipped = 0;
      for (let i = 0; i < sceneEnts.length; i++) {
        const e = sceneEnts[i];
        if (e._removed || typeof e.update !== 'function') continue;
        let edt = dt;
        if (!e.alwaysUpdate && (e.x < fx0 || e.x > fx1 || e.y < fy0 || e.y > fy1)) {
          e._cvAcc = (e._cvAcc || 0) + dt;
          if (e._cvAcc < FAR_TICK) { skipped++; continue; }
          edt = Math.min(e._cvAcc, FAR_DT_MAX);
          e._cvAcc = 0;
        } else if (e._cvAcc) { edt = Math.min(dt + e._cvAcc, FAR_DT_MAX); e._cvAcc = 0; }
        updated++;
        try { e.update(edt); } catch (err) { report(`实体 ${e.id}.update`, err); }
      }
      dbg.updated = updated; dbg.skipped = skipped;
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
    for (let i = dust.length - 1; i >= 0; i--) { dust[i].t += dt; if (dust[i].t >= dust[i].life) dust.splice(i, 1); }

    autosaveClock += dt;
    if (autosaveClock >= AUTOSAVE_SEC) { autosaveClock = 0; game.save(); }
  }

  // ---------------------------------------------------------------- drawing
  const drawList = [];
  const overList = [];
  const hookList = [];
  const playerDrawable = { isPlayer: true, x: 0, y: 0, layer: 0 };
  const chirpOpts = { dir: 'down', frame: 0, scale: 1, moving: false, running: false };
  const sortDrawables = (a, b) => (a._cvL - b._cvL) || (a._cvY - b._cvY);
  let promptFor = null, promptAge = 0, ringA = 0, ringFor = null;
  const cover = { x0: 0, y0: 0, x1: 0, y1: 0 };
  let fadeCanvas = null, fadeCtx = null;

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
    chirpOpts.running = player.running;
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

  function drawDust(c) {
    if (!dust.length) return;
    const fx = game.kit?.fx;
    const fn = fx && typeof fx.footDust === 'function' ? fx.footDust : null;
    c.save();
    for (let i = 0; i < dust.length; i++) {
      const d = dust[i];
      const a = clamp(1 - d.t / d.life, 0, 1);
      c.globalAlpha = a;
      if (fn) {
        try { fn.call(fx, c, d.x, d.y, d.t); } catch (err) { report('kit.fx.footDust', err); }
      } else {
        const p = d.t / d.life;
        c.globalAlpha = a * 0.45;
        c.fillStyle = '#e8d9b8';
        for (let k = -1; k <= 1; k += 2) {
          c.beginPath(); c.arc(d.x + k * (3 + p * 6), d.y - 1 - p * 4, 1.6 + p * 3, 0, TAU); c.fill();
        }
      }
    }
    c.restore();
  }

  function drawWalkMark(c) {
    if (!walk.active || walk.mark <= 0) return;
    const a = clamp(walk.mark / 0.7, 0, 1);
    const r = 6 + (1 - a) * 6;
    c.save();
    // breadcrumbs along the planned route
    c.fillStyle = '#fff8e0';
    c.globalAlpha = a * 0.55;
    let px = player.x, py = player.y;
    for (let i = walk.idx; i < walk.path.length; i++) {
      const q = walk.path[i];
      const d = Math.hypot(q.x - px, q.y - py), n = Math.floor(d / 14);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        c.beginPath(); c.arc(px + (q.x - px) * t, py + (q.y - py) * t, 1.6, 0, TAU); c.fill();
      }
      px = q.x; py = q.y;
    }
    c.globalAlpha = a * 0.85;
    c.strokeStyle = '#fff8e0';
    c.lineWidth = 2;
    c.beginPath(); c.ellipse(walk.x, walk.y, r, r * 0.5, 0, 0, TAU); c.stroke();
    c.globalAlpha = a * 0.5;
    c.beginPath(); c.ellipse(walk.x, walk.y, r * 0.45, r * 0.22, 0, 0, TAU); c.stroke();
    c.restore();
  }

  function promptShown(e) {
    return !!e && !e._removed && !fade.active && !player.frozen && !uiBlocking();
  }

  // soft ring on the ground under the interact target
  function drawTargetRing(c) {
    const e = interactTarget;
    const show = promptShown(e) && e.highlight !== false;
    if (show && ringFor !== e) { ringFor = e; ringA = 0; }
    ringA = clamp(ringA + (show ? 1 : -1) * frameDt * 6, 0, 1);
    const t = show ? e : ringFor;
    if (!t || t._removed || ringA <= 0) return;
    const rx = clamp(Math.max(t.w || 0, 16) / 2 + 10, 15, 46), ry = rx * 0.42;
    const x = t.x, y = t.y + num(t.ringY, 1);
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 4);
    c.save();
    c.globalAlpha = ringA;
    c.fillStyle = 'rgba(255,236,150,0.18)';
    c.beginPath(); c.ellipse(x, y, rx + pulse * 2, ry + pulse, 0, 0, TAU); c.fill();
    c.lineWidth = 2;
    c.strokeStyle = 'rgba(255,250,228,0.9)';
    c.stroke();
    c.setLineDash(DASH);
    c.lineDashOffset = -game.time * 14;
    c.lineWidth = 1.6;
    c.strokeStyle = 'rgba(255,196,84,0.9)';
    c.beginPath(); c.ellipse(x, y, rx + 4 + pulse * 2, ry + 2 + pulse, 0, 0, TAU); c.stroke();
    c.setLineDash(NO_DASH);
    c.restore();
  }

  function coverRectOf(d) {
    const r = d.fadeRect;
    if (isObj(r) && Number.isFinite(r.x) && Number.isFinite(r.y)) {
      cover.x0 = d.x + r.x; cover.y0 = d.y + r.y; cover.x1 = cover.x0 + num(r.w, 0); cover.y1 = cover.y0 + num(r.h, 0);
    } else {
      const hw = Math.max((d.w || 0) / 2 + 10, 24);
      cover.x0 = d.x - hw; cover.x1 = d.x + hw; cover.y0 = d.y - num(d.drawH, 72); cover.y1 = d.y - 4;
    }
    return cover;
  }
  function fadeFor(d, afterPlayer) {
    let target = 1;
    if (afterPlayer && !player.hidden) {
      const r = coverRectOf(d);
      if (player.x + 10 > r.x0 && player.x - 10 < r.x1 && player.y - 2 > r.y0 && player.y - 34 < r.y1) target = clamp(num(d.fadeAlpha, 0.45), 0.1, 1);
    }
    const cur = num(d._cvFade, 1);
    let next = cur + (target - cur) * Math.min(1, frameDt * 8);
    if (Math.abs(next - target) < 0.01) next = target;
    d._cvFade = next;
    return next;
  }
  // draws one item translucently via an offscreen layer (robust to draw code that resets globalAlpha)
  function drawFaded(c, d, alpha, t, ox, oy) {
    if (!fadeCanvas) {
      fadeCanvas = document.createElement('canvas');
      fadeCtx = fadeCanvas.getContext('2d');
    }
    if (fadeCanvas.width !== canvas.width || fadeCanvas.height !== canvas.height) {
      fadeCanvas.width = canvas.width; fadeCanvas.height = canvas.height;
    }
    const r = coverRectOf(d), pad = 96;
    const dx0 = clamp(Math.floor((r.x0 - pad) * scale - ox), 0, canvas.width);
    const dy0 = clamp(Math.floor((r.y0 - pad) * scale - oy), 0, canvas.height);
    const dx1 = clamp(Math.ceil((r.x1 + pad) * scale - ox), 0, canvas.width);
    const dy1 = clamp(Math.ceil((Math.max(r.y1, d.y) + pad * 0.5) * scale - oy), 0, canvas.height);
    if (dx1 <= dx0 || dy1 <= dy0) return;
    const lc = fadeCtx;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalAlpha = 1;
    lc.clearRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
    lc.setTransform(scale, 0, 0, scale, -ox, -oy);
    lc.save();
    try { d.draw(lc, t); } catch (err) { report(`实体 ${d.id || '(场景物件)'}.draw`, err); }
    lc.restore();
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = alpha;
    c.drawImage(fadeCanvas, dx0, dy0, dx1 - dx0, dy1 - dy0, dx0, dy0, dx1 - dx0, dy1 - dy0);
    c.restore();
  }

  function drawItem(c, d, t) {
    c.save();
    try { d.draw(c, t); } catch (err) { report(`实体 ${d.id || '(场景物件)'}.draw`, err); }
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
    if (!promptShown(e)) { promptFor = null; return; }
    if (promptFor !== e) { promptFor = e; promptAge = 0; }
    promptAge += frameDt;
    const label = String(e.prompt || '互动');
    const touchMode = lastInput === 'touch';
    const z = game.zoom;
    const lift = Number.isFinite(e.promptY) ? e.promptY : 46;
    const bx = (e.x - game.camera.x) * z;
    const by = (e.y - lift - game.camera.y) * z + Math.sin(game.time * 3.2) * 1.5;
    c.font = PROMPT_FONT;
    const tw = c.measureText(label).width;
    const capW = 20, gap = 7, h = 30, tail = 7;
    const w = tw + capW + gap + 24;
    const x = clamp(bx - w / 2, 4, game.screen.w - w - 4);
    const y = clamp(by - h - tail - 2, 4, game.screen.h - h - tail - 4);
    const tipX = clamp(bx, x + h / 2 + 6, x + w - h / 2 - 6), tipY = y + h + tail;
    const p = clamp(promptAge / 0.2, 0, 1);
    const s = 0.7 + 0.3 * easeOutBack(p);
    c.save();
    c.translate(tipX, tipY); c.scale(s, s); c.translate(-tipX, -tipY);
    c.globalAlpha = clamp(p * 2, 0, 1);
    // drop shadow, body, rim light
    c.fillStyle = 'rgba(70,45,25,0.22)';
    bubblePath(c, x + 1, y + 3, w, h, tipX + 1, tail); c.fill();
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#fffef9'); g.addColorStop(1, '#fbeed3');
    c.fillStyle = g;
    bubblePath(c, x, y, w, h, tipX, tail); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#7a5a40'; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(x + h / 2, y + 3); c.lineTo(x + w - h / 2, y + 3); c.stroke();
    // key cap (desktop) or tap mark (touch)
    const kx = x + 9, ky = y + 5, kh = h - 10;
    c.textBaseline = 'middle';
    if (!touchMode) {
      c.fillStyle = '#c98f2e';
      roundRectPath(c, kx, ky + 1.5, capW, kh, 5); c.fill();
      const kg = c.createLinearGradient(0, ky, 0, ky + kh);
      kg.addColorStop(0, '#ffe58a'); kg.addColorStop(1, '#ffc94d');
      c.fillStyle = kg;
      roundRectPath(c, kx, ky - 0.5, capW, kh, 5); c.fill();
      c.strokeStyle = '#a8741f'; c.lineWidth = 1.1; c.stroke();
      c.fillStyle = '#4a3426';
      c.font = KEY_FONT; c.textAlign = 'center';
      c.fillText('E', kx + capW / 2, ky + kh / 2);
    } else {
      const cx = kx + capW / 2, cy = ky + kh / 2;
      const pr = (game.time * 1.6) % 1;
      c.strokeStyle = '#6fae4a'; c.lineWidth = 1.5;
      c.globalAlpha *= 1 - pr;
      c.beginPath(); c.arc(cx, cy, 5 + pr * 5, 0, TAU); c.stroke();
      c.globalAlpha = clamp(p * 2, 0, 1);
      c.fillStyle = '#7cc356';
      c.beginPath(); c.arc(cx, cy, 6.5, 0, TAU); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(cx, cy, 2.6, 0, TAU); c.fill();
    }
    c.font = PROMPT_FONT;
    c.textAlign = 'left';
    c.fillStyle = '#4a3426';
    c.fillText(label, kx + capW + gap, y + h / 2 + 0.5);
    c.restore();
    promptRect.visible = true;
    promptRect.x = x; promptRect.y = y; promptRect.w = w; promptRect.h = h + tail;
  }

  // ---- touch controls (screen space, css px; drawn under the DOM UI so they never cover it)
  function refreshLayout() {
    layout.at = game.time;
    try {
      const bar = document.querySelector('.cv-hud-bar');
      let top = null;
      if (bar) { const r = bar.getBoundingClientRect(); if (r.width > 0 && r.height > 0) top = r.top; }
      layout.barTop = top;
      const root = document.querySelector('.cv-root');
      layout.hudHidden = !!(root && root.classList.contains('cv-hud-hidden'));
      const probe = document.getElementById('cv-safe');
      if (probe) {
        const cs = getComputedStyle(probe);
        layout.sl = parseFloat(cs.paddingLeft) || 0;
        layout.sr = parseFloat(cs.paddingRight) || 0;
        layout.sb = parseFloat(cs.paddingBottom) || 0;
      }
    } catch (_) { /* layout probing is best effort */ }
  }

  function drawStick(c, ox, oy, kx, ky, alpha, run, active) {
    const R = JOY_R;
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = 'rgba(40,30,22,0.2)';
    c.beginPath(); c.arc(ox, oy, R, 0, TAU); c.fill();
    c.lineWidth = 2.5; c.strokeStyle = 'rgba(255,250,236,0.78)'; c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(255,250,236,0.35)';
    c.beginPath(); c.arc(ox, oy, R * 0.56, 0, TAU); c.stroke();
    const dx = kx - ox, dy = ky - oy;
    if (active && Math.hypot(dx, dy) > R * JOY_DEAD) {
      const a = Math.atan2(dy, dx);
      c.lineWidth = 5; c.lineCap = 'round';
      c.strokeStyle = run ? 'rgba(255,168,76,0.95)' : 'rgba(255,236,170,0.9)';
      c.beginPath(); c.arc(ox, oy, R - 1, a - 0.5, a + 0.5); c.stroke();
    }
    c.fillStyle = 'rgba(50,30,15,0.25)';
    c.beginPath(); c.arc(kx + 1, ky + 3, 23, 0, TAU); c.fill();
    const g = c.createRadialGradient(kx - 7, ky - 8, 2, kx, ky, 24);
    g.addColorStop(0, '#fffdf6'); g.addColorStop(1, run ? '#ffc27a' : '#f3dfb6');
    c.fillStyle = g;
    c.beginPath(); c.arc(kx, ky, 23, 0, TAU); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#a77d4f'; c.stroke();
    c.restore();
  }

  function drawActionButton(c, cx, cy) {
    const R = ACT_R;
    const e = interactTarget;
    const has = promptShown(e);
    if (has) {
      // the current prompt in a pill pointing at the button
      const label = String(e.prompt || '互动');
      c.font = PROMPT_FONT;
      const tw = Math.min(c.measureText(label).width, game.screen.w * 0.5);
      const ph = 30, pw = tw + 26;
      const px = Math.max(8, cx - R - 12 - pw), py = cy - ph / 2;
      c.save();
      c.fillStyle = 'rgba(70,45,25,0.2)';
      roundRectPath(c, px + 1, py + 3, pw, ph, ph / 2); c.fill();
      c.fillStyle = 'rgba(255,251,240,0.97)';
      roundRectPath(c, px, py, pw, ph, ph / 2); c.fill();
      c.lineWidth = 2; c.strokeStyle = '#7a5a40'; c.stroke();
      c.fillStyle = '#7a5a40';
      c.beginPath(); c.moveTo(px + pw + 1, cy - 5); c.lineTo(px + pw + 8, cy); c.lineTo(px + pw + 1, cy + 5); c.closePath(); c.fill();
      c.fillStyle = '#4a3426'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, px + pw / 2, cy + 0.5, tw);
      c.restore();
    }
    const s = (touch.actPressed ? 0.9 : 1) * (has ? 1 + Math.sin(game.time * 4.5) * 0.025 : 0.94);
    c.save();
    c.globalAlpha = has ? 1 : 0.5;
    c.translate(cx, cy); c.scale(s, s);
    c.fillStyle = 'rgba(60,38,20,0.28)';
    c.beginPath(); c.arc(1.5, 4, R, 0, TAU); c.fill();
    const g = c.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#fffef8'); g.addColorStop(1, has ? '#ffcf73' : '#eadcc0');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    c.lineWidth = 3; c.strokeStyle = has ? '#b87a34' : '#a8987c'; c.stroke();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.beginPath(); c.arc(0, 0, R - 5, Math.PI * 1.05, Math.PI * 1.75); c.stroke();
    c.fillStyle = has ? '#9c5a1c' : '#9a8b70';
    sparklePath(c, 0, 1, R * 0.46); c.fill();
    c.beginPath(); c.arc(R * 0.36, -R * 0.33, R * 0.08, 0, TAU); c.fill();
    c.restore();
  }

  function drawTouchControls(c, W, H) {
    actBtn.visible = false;
    if (lastInput !== 'touch' || !game.scene) return;
    if (layout.at < 0 || game.time - layout.at > 0.5) refreshLayout();
    const blocked = uiBlocking() || fade.active || player.frozen;
    const j = touch.joy;
    if (j && !blocked) {
      const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy), k = d > JOY_R ? JOY_R / d : 1;
      drawStick(c, j.ox, j.oy, j.ox + dx * k, j.oy + dy * k, j.active ? 1 : 0.55, j.run, j.active);
    } else if (!touch.used && !blocked && !layout.hudHidden) {
      const gx = Math.max(16, layout.sl + 10) + JOY_R + 14, gy = H - Math.max(16, layout.sb + 10) - JOY_R - 22;
      drawStick(c, gx, gy, gx, gy, 0.32, false, false);
      c.save();
      c.globalAlpha = 0.7;
      c.font = HINT_FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = 'rgba(40,28,20,0.55)'; c.strokeText('按住左侧拖动', gx, gy + JOY_R + 14);
      c.fillStyle = '#fffaf0'; c.fillText('按住左侧拖动', gx, gy + JOY_R + 14);
      c.restore();
    }
    if (blocked || layout.hudHidden) return;
    const cx = W - Math.max(16, layout.sr + 10) - ACT_R;
    let cy = layout.barTop != null ? layout.barTop - 16 - ACT_R : H - Math.max(16, layout.sb + 10) - 96 - ACT_R;
    cy = Math.max(cy, H * 0.4);
    actBtn.visible = true; actBtn.x = cx; actBtn.y = cy;
    drawActionButton(c, cx, cy);
  }

  // ---- scene transition: iris closing on the player, name card, iris opening at the arrival
  function drawTransition(c, W, H) {
    if (fade.active) {
      let open = 1;
      if (fade.phase === 'out') open = 1 - easeInCubic(clamp(fade.t / IRIS_OUT, 0, 1));
      else if (fade.phase === 'hold') open = 0;
      else open = easeOutCubic(clamp(fade.t / IRIS_IN, 0, 1));
      if (reducedMotion) {
        c.globalAlpha = 1 - open;
        c.fillStyle = IRIS_COLOR;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
      } else if (open < 1) {
        const z = game.zoom;
        const cx = clamp((player.x - game.camera.x) * z, 0, W), cy = clamp((player.y - 16 - game.camera.y) * z, 0, H);
        const R0 = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy)) + 8;
        const r = R0 * open;
        c.fillStyle = IRIS_COLOR;
        c.beginPath();
        c.rect(0, 0, W, H);
        if (r > 0.5) c.arc(cx, cy, r, 0, TAU, true);
        c.fill('evenodd');
        if (r > 0.5) {
          c.strokeStyle = 'rgba(27,21,38,0.45)'; c.lineWidth = 10;
          c.beginPath(); c.arc(cx, cy, r + 4, 0, TAU); c.stroke();
          c.strokeStyle = 'rgba(255,236,190,0.35)'; c.lineWidth = 2;
          c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
        }
      }
    }
    drawTitleCard(c, W, H);
  }

  function leafPair(c, x, y, dir) {
    c.save();
    c.translate(x, y);
    c.scale(dir, 1);
    c.fillStyle = '#8cc05a'; c.strokeStyle = '#5d8a3a'; c.lineWidth = 1;
    c.beginPath(); c.ellipse(-6, -3, 6, 2.6, -0.5, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(-6, 3, 6, 2.6, 0.5, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#e8775a';
    c.beginPath(); c.arc(2, 0, 2.6, 0, TAU); c.fill();
    c.restore();
  }

  function drawTitleCard(c, W, H) {
    if (title.t < 0 || !title.text) return;
    const t = title.t;
    if (t >= TITLE_IN + TITLE_HOLD + TITLE_OUT) { title.t = -1; return; }
    const a = t < TITLE_IN ? t / TITLE_IN : t > TITLE_IN + TITLE_HOLD ? 1 - (t - TITLE_IN - TITLE_HOLD) / TITLE_OUT : 1;
    const slide = (1 - easeOutCubic(clamp(t / (TITLE_IN * 1.8), 0, 1))) * -12;
    c.save();
    c.globalAlpha = clamp(a, 0, 1);
    c.font = TITLE_FONT;
    if ('letterSpacing' in c) c.letterSpacing = '4px';
    const tw = c.measureText(title.text).width;
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    let sw = 0;
    if (title.sub) { c.font = SUB_FONT; sw = c.measureText(title.sub).width; }
    const w = Math.min(W - 16, Math.max(tw, sw) + 100), h = title.sub ? 62 : 46;
    const x = W / 2 - w / 2, y = Math.round(H * 0.16 + slide);
    c.fillStyle = 'rgba(40,25,15,0.28)';
    roundRectPath(c, x + 2, y + 4, w, h, h / 2); c.fill();
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f5e3bd');
    c.fillStyle = g;
    roundRectPath(c, x, y, w, h, h / 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = '#8a6544'; c.stroke();
    c.lineWidth = 1; c.strokeStyle = 'rgba(138,101,68,0.4)';
    roundRectPath(c, x + 4, y + 4, w - 8, h - 8, (h - 8) / 2); c.stroke();
    leafPair(c, x + 30, y + h / 2, 1);
    leafPair(c, x + w - 30, y + h / 2, -1);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = TITLE_FONT;
    if ('letterSpacing' in c) c.letterSpacing = '4px';
    c.fillStyle = '#5a3e2b';
    c.fillText(title.text, W / 2 + 2, y + (title.sub ? 23 : h / 2 + 1), w - 80);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    if (title.sub) {
      c.font = SUB_FONT; c.fillStyle = '#8a6a50';
      c.fillText(title.sub, W / 2, y + 45, w - 80);
    }
    c.restore();
  }

  // ---- F3 debug overlay
  const debug = {
    on: (() => { try { return /[?&]debug\b/.test(location.search); } catch (_) { return false; } })(),
    toggle(v) { debug.on = typeof v === 'boolean' ? v : !debug.on; return debug.on; },
  };
  game.debug = debug;

  function drawDebugWorld(c) {
    c.save();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(255,70,70,0.85)';
    for (let i = 0; i < solidEnts.length; i++) {
      const e = solidEnts[i];
      c.strokeRect(e.x - (e.w || 0) / 2, e.y - (e.h || 0) / 2, e.w || 0, e.h || 0);
    }
    c.strokeStyle = 'rgba(90,200,255,0.35)';
    for (let i = 0; i < interEnts.length; i++) {
      const e = interEnts[i], r = num(e.radius, 40);
      if (r > 0) { c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.stroke(); }
    }
    c.strokeStyle = '#ffe14d';
    c.strokeRect(player.x - FEET_HW, player.y - FEET_UP, FEET_HW * 2, FEET_UP + FEET_DOWN);
    if (walk.active && walk.path.length) {
      c.strokeStyle = 'rgba(120,255,140,0.9)';
      c.beginPath(); c.moveTo(player.x, player.y);
      for (let i = walk.idx; i < walk.path.length; i++) c.lineTo(walk.path[i].x, walk.path[i].y);
      c.stroke();
    }
    const ps = game.scene.portals || [];
    c.strokeStyle = 'rgba(200,120,255,0.9)';
    for (let i = 0; i < ps.length; i++) { const p = ps[i]; if (p) c.strokeRect(p.x, p.y, p.w, p.h); }
    c.restore();
  }
  function drawDebugPanel(c) {
    const sc = game.scene;
    const lines = [
      `FPS ${dbg.fps.toFixed(0)}  帧 ${dbg.ms.toFixed(1)}ms  更新 ${dbg.upd.toFixed(2)}ms  绘制 ${dbg.drw.toFixed(2)}ms`,
      `场景 ${sc ? sc.id : '-'} ${sc ? sc.w + '×' + sc.h : ''}  实体 ${sceneEnts.length}/${entities.length}  绘制 ${dbg.drawn}  更新 ${dbg.updated} 跳过 ${dbg.skipped}`,
      `碰撞 ${solidEnts.length}${solidBucket.on ? '(分桶)' : ''}  可互动 ${interEnts.length}${interBucket.on ? '(分桶)' : ''}  系统 ${systems.length}`,
      `玩家 ${player.x.toFixed(0)},${player.y.toFixed(0)}  速度 ${Math.hypot(player.vx, player.vy).toFixed(0)}${player.running ? ' 跑' : ''}  路径 ${walk.active ? walk.idx + '/' + walk.path.length : '-'}  寻路 ${lastPathMs.toFixed(2)}ms`,
      `缩放 ${game.zoom.toFixed(2)} dpr ${game.dpr}  视野 ${game.view.w.toFixed(0)}×${game.view.h.toFixed(0)}  输入 ${lastInput}  目标 ${interactTarget ? interactTarget.id : '-'}`,
    ];
    c.save();
    c.font = DEBUG_FONT;
    let w = 0;
    for (const l of lines) w = Math.max(w, c.measureText(l).width);
    const x = 10, y = 112, lh = 16;
    c.fillStyle = 'rgba(16,14,24,0.72)';
    roundRectPath(c, x, y, w + 16, lines.length * lh + 10, 8); c.fill();
    c.fillStyle = '#e8f6d8'; c.textAlign = 'left'; c.textBaseline = 'top';
    for (let i = 0; i < lines.length; i++) c.fillText(lines[i], x + 8, y + 6 + i * lh);
    c.restore();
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

    // 1 ground
    c.save();
    try {
      if (typeof sc.drawGround === 'function') sc.drawGround(c, viewRect);
      else { c.fillStyle = '#8fcf7a'; c.fillRect(0, 0, sc.w * TILE, sc.h * TILE); }
    } catch (err) { report(`场景 ${sc.id}.drawGround`, err); }
    c.restore();

    // 2 ground marks
    drawDust(c);
    drawWalkMark(c);
    drawTargetRing(c);

    // 3 the y-sorted pass
    drawList.length = 0;
    overList.length = 0;
    hookList.length = 0;
    const vx0 = viewRect.x - 240, vx1 = viewRect.x + viewRect.w + 240;
    const vy0 = viewRect.y - 200, vy1 = viewRect.y + viewRect.h + 320;
    for (let i = 0; i < sceneEnts.length; i++) {
      const e = sceneEnts[i];
      if (e._removed || e.hidden || typeof e.draw !== 'function') continue;
      const m = num(e.cullMargin, 0);
      if (e.x < vx0 - m || e.x > vx1 + m || e.y < vy0 - m || e.y > vy1 + m) continue;
      e._cvL = num(e.layer, 0);
      e._cvY = num(e.sortY, num(e.y, 0));
      if (e._cvL >= OVER_LAYER) overList.push(e); else drawList.push(e);
      if (typeof e.drawOver === 'function') hookList.push(e);
    }
    if (typeof sc.drawables === 'function') {
      let items = null;
      try { items = sc.drawables(viewRect); } catch (err) { report(`场景 ${sc.id}.drawables`, err); }
      if (Array.isArray(items)) {
        for (let i = 0; i < items.length; i++) {
          const d = items[i];
          if (!d || typeof d.draw !== 'function') continue;
          d._cvL = num(d.layer, 0);
          d._cvY = num(d.sortY, num(d.y, 0));
          if (d._cvL >= OVER_LAYER) overList.push(d); else drawList.push(d);
        }
      }
    }
    playerDrawable.x = player.x;
    playerDrawable.y = player.y;
    playerDrawable._cvL = 0;
    playerDrawable._cvY = player.y;
    drawList.push(playerDrawable);
    drawList.sort(sortDrawables);
    const t = game.time;
    let afterPlayer = false;
    for (let i = 0; i < drawList.length; i++) {
      const d = drawList[i];
      if (d === playerDrawable) { drawPlayer(c); afterPlayer = true; continue; }
      if (d.fadeWhenBehind) {
        const a = fadeFor(d, afterPlayer);
        if (a < 0.995) { drawFaded(c, d, a, t, ox, oy); continue; }
      }
      drawItem(c, d, t);
    }
    dbg.drawn = drawList.length - 1 + overList.length;

    // 4 scene overlay
    if (typeof sc.drawOver === 'function') {
      c.save();
      try { sc.drawOver(c, viewRect); } catch (err) { report(`场景 ${sc.id}.drawOver`, err); }
      c.restore();
    }
    // 5 over-layer entities and entity drawOver hooks
    if (overList.length) {
      overList.sort(sortDrawables);
      for (let i = 0; i < overList.length; i++) drawItem(c, overList[i], t);
    }
    if (hookList.length) {
      hookList.sort(sortDrawables);
      for (let i = 0; i < hookList.length; i++) {
        const e = hookList[i];
        c.save();
        try { e.drawOver(c, t); } catch (err) { report(`实体 ${e.id}.drawOver`, err); }
        c.restore();
      }
    }
    // 6 systems
    for (let i = 0; i < systems.length; i++) {
      const s = systems[i];
      if (typeof s.drawWorld !== 'function') continue;
      c.save();
      try { s.drawWorld(c); } catch (err) { report(`系统 ${s.id}.drawWorld`, err); }
      c.restore();
    }
    if (debug.on) drawDebugWorld(c);

    // 7 screen space (css px)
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
    c.save();
    drawTouchControls(c, W, H);
    c.restore();
    if (debug.on) drawDebugPanel(c);
    c.save();
    drawTransition(c, W, H);
    c.restore();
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
  let rafId = 0;
  let paused = false;
  function frame(ts) {
    if (paused) { rafId = 0; return; }
    rafId = requestAnimationFrame(frame);   // schedule first: an exception below never stops the loop
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    if (!(dt > 0)) dt = 0;
    if (dt > DT_MAX) dt = DT_MAX;
    frameDt = dt;
    const t0 = debug.on ? performance.now() : 0;
    try { update(dt); } catch (err) { report('core.update', err); }
    const t1 = debug.on ? performance.now() : 0;
    try { render(); } catch (err) { report('core.render', err); }
    if (debug.on) {
      const t2 = performance.now();
      dbg.upd = dbg.upd * 0.9 + (t1 - t0) * 0.1;
      dbg.drw = dbg.drw * 0.9 + (t2 - t1) * 0.1;
      dbg.frames++; dbg.acc += dt;
      if (dbg.acc >= 0.5) { dbg.fps = dbg.frames / dbg.acc; dbg.ms = (dbg.acc / dbg.frames) * 1000; dbg.frames = 0; dbg.acc = 0; }
    }
  }

  game.start = () => {
    if (game.started) return;
    if (loadedVersion < SAVE_VERSION) {
      for (const fn of migrateHooks.slice()) {
        try { fn(state, loadedVersion, SAVE_VERSION); } catch (err) { report('存档迁移', err); }
      }
    }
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
    if (game.scene) {
      // open on an iris while the boot screen fades out
      fade.active = true; fade.phase = 'hold'; fade.t = -0.25; fade.to = null; fade.pos = null;
      showSceneTitle(game.scene);
    }
    game.emit('game:start', {});
    if (loadNote) { const note = loadNote; loadNote = null; setTimeout(() => toast(note, { icon: '💾' }), 900); }
    lastTs = performance.now();
    rafId = requestAnimationFrame(frame);
  };

  // ---------------------------------------------------------------- window hooks
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));
  document.addEventListener('visibilitychange', () => {
    keys.clear();
    keyRun = false;
    touch.joy = null; touch.actId = null; touch.actPressed = false;
    dragPointer = null;
    if (document.visibilityState === 'hidden') {
      if (game.started) game.save();
      paused = true;
    } else {
      paused = false;
      lastTs = performance.now();
      if (game.started && !rafId) rafId = requestAnimationFrame(frame);
    }
  });
  window.addEventListener('pagehide', () => { if (game.started) game.save(); });
  document.addEventListener('freeze', () => { if (game.started) game.save(); });

  return game;
}
