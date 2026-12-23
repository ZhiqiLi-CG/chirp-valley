# 啾啾谷 (Chirp Valley) — module contract

Original cozy community-life browser game (town hub, farming, home decoration, fishing, restaurant,
minigames, pets, quests). Residents are 啾啾: small round birds with a coloured head tuft. Currency: 松果 (🌰).
**Everything is original**: no names, characters, creatures, places, story, text, art, maps or music taken
from any existing game. Web research is for understanding genre mechanics only.

Tech: plain ES modules, no build step, no dependencies, Canvas 2D for the world, DOM for UI.
All in-game text in Simplified Chinese. Icons = emoji. World art is drawn procedurally on canvas.
Served by `python3 -m http.server` from the project root; must also work on touch screens.

## Files and owners (edit ONLY your own file(s))

| file | owner | content |
|---|---|---|
| index.html, style.css, src/main.js, src/core.js | core | engine |
| src/ui.js | ui | DOM UI, `game.ui` |
| src/art.js | art | procedural drawing, `game.art` |
| src/audio.js | audio | WebAudio synth sfx + original music, `game.audio` |
| src/mods/town.js | town | scene `town` (hub) |
| src/mods/farm.js | farm | scene `farm` + crops/animals |
| src/mods/home.js | home | scene `home` (house interior) + furniture placement |
| src/mods/forest.js | forest | scene `forest`: foraging, bug catching, ore |
| src/mods/beach.js | beach | scene `beach` + fishing minigame |
| src/mods/shop.js | shop | scene `shop` (general store) + buy/sell UI for every shop |
| src/mods/restaurant.js | restaurant | scene `restaurant` + cooking/serving |
| src/mods/arcade.js | arcade | scene `arcade` + 3 minigames |
| src/mods/boutique.js | boutique | scene `boutique` + wardrobe / character look editor |
| src/mods/hall.js | hall | scene `hall` (town hall) + NPCs everywhere + quest system `game.quests` |
| src/mods/pet.js | pet | companion pet system |
| src/mods/clock.js | clock | time of day, day/night tint, weather, calendar/festivals |
| src/mods/tasks.js | tasks | daily tasks, achievements, collection album, sign-in reward |

Every file in src/ui.js, src/art.js, src/audio.js, src/mods/*.js does `export default function install(game) {...}`.
main.js creates the game, then dynamically imports (each in try/catch, a missing/failing module must not break
the rest) in this order: art, audio, ui, clock, town, farm, home, forest, beach, shop, restaurant, arcade,
boutique, hall, pet, tasks; calls `install(game)` on each; then `game.start()`.
`install` only registers things. Anything that needs another module goes in a system's `init()` (runs in
`game.start()` after all installs). **Every call into another module uses optional chaining**
(`game.audio?.sfx?.('pop')`, `game.quests?.define?.(...)`) so a missing module never throws.

## Core API (`game`)

Units: world pixels. `game.TILE = 32`. Core handles zoom/camera; modules draw in world coordinates.

```js
game.state            // persisted (localStorage key 'chirp_valley_save'), autosave every 10 s + on scene change
  .player {scene,x,y,name,look}   // look = {body,belly,tuft,cheek (css colours), hat,outfit,accessory (item ids or null)}
  .coins .level .xp
  .inventory {itemId: count}
  .time {day:1, minutes:480}      // minutes of the day 0..1439; advanced by clock module
  .mods {modId: {...}}
game.mod(id, defaults)            // -> persisted object state.mods[id] (defaults filled in). Use for ALL module data.
game.save()
game.on(evt, fn) / game.off(evt, fn) / game.emit(evt, data)
game.now()                        // day*1440 + minutes (game minutes, monotonic)

game.registerScene(scene) ; game.scenes[id] ; game.scene (current) ; game.gotoScene(id, {x,y}?)
game.addEntity(e) ; game.removeEntity(id) ; game.entitiesIn(sceneId)
game.registerSystem({id, init?(), update?(dt), drawWorld?(ctx), drawOverlay?(ctx, w, h)})
   // update: dt seconds, every frame. drawWorld: after entities, world coords. drawOverlay: screen coords.
game.player {x,y,dir:'down'|'up'|'left'|'right',moving,speed,frozen}   // set frozen=true to lock movement
game.items.define(def) / .get(id) / .all()
game.inv.add(id,n=1) / .remove(id,n=1)->bool / .count(id) / .has(id,n=1) / .list() -> [{id,count,def}]
game.coins.get() / .add(n) / .spend(n)->bool
game.addXp(n)
game.camera {x,y} ; game.view {w,h} (visible world size) ; game.time (seconds since start, for animation)
game.art, game.audio, game.ui, game.quests, game.clock, game.pet   // set by their modules
```

### Scene
```js
{ id, name: '中文名', w, h,            // size in tiles
  spawn: {x,y},                        // default arrival point (px)
  arrivals: {fromSceneId: {x,y}},      // where the player appears when coming from that scene
  spots: {npc1:{x,y}, npc2:..., ...},  // >=4 free standing places other modules may put NPCs/objects on
  music: 'town',
  drawGround(ctx, view),               // view = {x,y,w,h} visible world rect; draw only what is visible
  drawOver?(ctx, view),                // drawn above entities (roof edges, tree tops)
  isSolid(px, py) -> bool,             // collision for the player's feet point
  portals: [{x,y,w,h, to:'sceneId', label:'农场'}],   // px rects; walking in -> gotoScene(to)
  onEnter?(), onLeave?() }
```
`gotoScene(to)` places the player at `target.arrivals[fromId] || target.spawn` (or explicit x,y). If the target
scene is not registered, core shows a toast "即将开放" and stays. Every non-town scene has a portal back to
`town` near its entrance, and must keep its `arrivals.town`/`spawn` just inside that entrance (not on the portal).
The town has portals to: farm, home, forest, beach, shop, restaurant, arcade, boutique, hall, with
`arrivals` for each. home is also reachable from farm (farm has a house door portal to `home`;
home's `arrivals.farm` and a portal back to farm; home's main exit goes to farm).

### Entity
```js
{ id, scene, x, y,                  // feet centre, px
  w:20, h:12, solid:true,           // collision box centred on feet
  radius: 40, prompt: '对话',       // if interact exists: core shows the prompt bubble when the player is within radius
  interact?(game), update?(dt), draw(ctx, t) }   // draw in world coords; entities + player are sorted by y
```
Input (core): WASD/arrows move, E/Space/Enter interact with nearest interactable, click/tap ground = walk there,
click/tap an entity in range = interact. Input is ignored while `game.ui.isBlocking()`.

### Item def
```js
{ id:'seed_carrot', name:'胡萝卜种子', icon:'🥕', desc:'', cat:'seed'|'crop'|'fish'|'food'|'forage'|'bug'|'ore'|'furniture'|'cloth'|'tool'|'pet'|'misc',
  buy: 20 | null,        // shop price (null = not sold)
  sell: 8 | null,        // price the general store pays
  shop: 'general'|'boutique'|'furniture'|'seed'|'pet'|null,   // which shop counter lists it
  use?(game) -> bool }   // called from the backpack "use" button; return true to consume one
```
Each module defines its own items in `install`. Shops list items lazily by `shop` tag, so they pick up every module's items.

### Standard events (emit these; listen freely)
`scene:enter {id,from}` `day:new {day}` `clock:tick {day,minutes,text,phase}` `weather:change {weather}`
`coins:change {coins,delta}` `xp:gain {xp,level}` `level:up {level}` `item:add {id,n}` `item:remove {id,n}`
`crop:plant {id}` `crop:water {}` `crop:harvest {id,n}` `animal:collect {id}` `fish:catch {id,size}`
`forage:pick {id}` `bug:catch {id}` `ore:mine {id}` `cook:done {id}` `serve:done {id,coins}`
`shop:buy {id,n,cost}` `shop:sell {id,n,gain}` `npc:talk {npcId}` `npc:gift {npcId,itemId}`
`quest:accept {id}` `quest:complete {id}` `minigame:finish {id,score}` `furniture:place {id}`
`look:change {}` `pet:feed {}` `pet:play {}` `task:complete {id}` `achievement:unlock {id}`

## game.ui (ui module)
```js
ui.toast(text, {icon}?)
ui.dialog({speaker, portrait?: emoji, text | lines:[...], choices?: [{label, value}]}) -> Promise<value|undefined>
ui.confirm(text) -> Promise<bool>
ui.openPanel({id, title, width?, render(body, panel), onClose?}) -> {body, close(), setTitle(t), refresh()}
ui.closePanel(id?)
ui.addHudButton({id, icon, label, onClick}) ; ui.setBadge(id, n)
ui.addStyle(cssText)           // module CSS; prefix classes with your module id
ui.isBlocking() -> bool        // a dialog or panel is open
```
Built in: HUD (🌰 coins, level/xp bar, clock text from `clock:tick`, scene name), backpack panel 🎒 (tabs by cat,
use/inspect), settings (volume, reset save). Shared CSS classes modules may use:
`.cv-btn .cv-btn.primary .cv-card .cv-grid .cv-row .cv-tabs .cv-tab.active .cv-item .cv-muted .cv-bar>i`.
Minigames put their own `<canvas>` inside a panel body.

## game.art (art module)
```js
art.drawChirp(ctx, x, y, look, {dir, frame, scale=1, moving}?)   // resident, feet at (x,y), ~40 px tall
art.drawPet(ctx, x, y, kind, {frame, scale, color}?)
art.drawTile(ctx, kind, x, y)   // 32x32 at top-left x,y. kinds: grass grass2 flowers path sand water stone wood floor carpet soil soilWet dirt
art.drawTree(ctx, x, y, kind?)  // base at (x,y). kinds: round pine fruit palm
art.drawBush / drawRock / drawFlower(ctx, x, y, variant?)
art.drawHouse(ctx, x, y, w, h, {roof, wall, door, sign?: emoji}?)   // x,y = top-left of footprint incl. roof; door bottom-centre
art.drawProp(ctx, kind, x, y)   // base centre. kinds: lamp bench sign fountain crate barrel mailbox table chair stall well fence counter shelf bed stove
art.drawShadow(ctx, x, y, r)
art.drawEmoji(ctx, emoji, x, y, size)
art.registerWearable(itemId, draw(ctx, a))   // a = {x, y (head top), headR, dir, scale}; drawn by drawChirp for look.hat/outfit/accessory
art.palette  // {grass, path, water, wood, ...}
```
## game.audio (audio module)
```js
audio.sfx(name)  // click pop coin plant water harvest splash bite success fail step open close levelup chirp cook
audio.playMusic(trackId)  // town farm home forest beach shop minigame night ; core calls it with scene.music
audio.stopMusic() ; audio.setVolume({music, sfx}) ; audio.getVolume()
```
Audio starts on the first user gesture.

## game.quests (hall module)
```js
quests.define({id, title, desc, giver: npcId, goals: [{event:'crop:harvest', count:3, match?: {id:'crop_carrot'}, label:'收获 3 个胡萝卜'}],
               reward: {coins, xp, items: {id:n}}, requires?: [questId], minLevel?})
quests.active() / quests.isDone(id)
```
## game.clock (clock module)
`clock.phase()` -> 'morning'|'day'|'evening'|'night' ; `clock.weather()` -> 'sunny'|'rain'|'cloudy' ; `clock.text()`.
1 real second = 1 game minute. Farm growth etc. is measured with `game.now()`.

## Rules for every worker
- Edit only your own file(s). Do not start servers or run anything heavy; `node --check <file>` is the only test.
- No top-level side effects besides the default export. No external assets, fonts, CDNs or network requests.
- Keep per-frame work cheap (draw only the visible rect, no allocation storms).
- Final report: at most 10 lines — what you built and any place you deviated from this contract.

## Core additions (v2 engine — see the header of src/core.js for details)
- `scene.drawables(view)` → array of `{y, draw(ctx,t), fadeWhenBehind?, fadeRect?, drawH?, fadeAlpha?}` drawn in the y-sorted pass with entities and the player:
  use it for trees, buildings and tall props so the player walks in front of and behind them; `fadeWhenBehind` makes the object translucent while the player is hidden behind it.
- Entities: optional `sortY`, `layer` (1–9 above the player, ≥10 above scene.drawOver), `drawOver(ctx,t)` (name tags, markers), `fadeWhenBehind`, `alwaysUpdate`, `hidden`, `highlight:false`.
- `game.findPath(x1,y1,x2,y2,{scene,partial}) → [{x,y}]|null`, `game.walkTo(x,y,{run})`, `game.findFreeSpot`, `game.screenToWorld/worldToScreen`.
- Player: `vx, vy, running`; event `player:step`; run with Shift / double tap. Touch: floating joystick + action button drawn on the canvas.
- Saves: versioned, `game.onMigrate(fn)`, `game.exportSave()`, `game.importSave(json)`. F3 or `?debug` shows the debug overlay.
