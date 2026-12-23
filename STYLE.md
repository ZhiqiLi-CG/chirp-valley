# 啾啾谷 visual style and scenery kit

The first pass looked like a prototype: flat single-colour square tiles with a visible grid, sparse props,
ball-shaped characters, no depth, no light. The target is a **hand-painted storybook world** that a player
would take for a finished commercial cozy game. Original look — do not imitate the art of any existing game.

## Style rules (all drawing code follows these)
- View: top-down 3/4. Light from the top-left; soft drop shadows fall to the bottom-right (ellipse, ~25% dark blue-brown, never pure black).
- **No visible tile grid.** Terrain kinds meet along organic, wobbly, blended borders (grass creeping over paths, wet sand at the shore, foam lines); large areas carry low-contrast painterly variation (patches, strokes, speckles), never a checkerboard.
- Objects: a slightly darker same-hue outline (1–1.5 px), a lit top-left side and a shaded bottom-right side, 2–3 tone shading, small highlights. Rounded, chunky, friendly shapes.
- Palette: warm pastel base, saturated accents kept for points of interest (flowers, roofs, signs, fruit). Grass `#8fcf6a → #6fb457`, path `#ecd9a8`, water `#6cc4e0 → #3f9fcf`, wood `#b9824f`, roof reds/teals/mustard, night tint deep blue-violet.
- Density and layering: every screen (about 20×12 tiles) shows at least three depth layers (ground decals → mid props → tall things overlapping the player) and 15+ small details (tufts, pebbles, petals, mushrooms, crates, flower pots, puddles…). Nothing floats on an empty lawn.
- Life: things move a little — foliage sway, water shimmer, chimney smoke, drifting petals/leaves, blinking lights, critters. Driven by `game.time`, cheap per frame.
- Day/night: lamps and windows glow warm at dusk/night (`game.clock?.phase?.()`).
- Performance: bake static ground into offscreen canvases (chunks ≤ 512 px), draw only the visible rect, no per-frame allocation storms, deterministic randomness from a seed (no flicker).

## Scenery kit (`game.kit.*`, files in src/kit/, each `export default function install(game)`; `game.kit = game.kit || {}`)
All coordinates are world px. `seed` = any integer; same seed → same picture. `t` = `game.time` seconds. Unknown kinds draw a sensible default, never throw.

### game.kit.terrain  (src/kit/terrain.js)
```js
const ground = kit.terrain.bake({ w, h,                     // tiles (32 px)
  kindAt(tx, ty) -> kind,                                   // grass meadow path plaza sand water deep soil dirt stone deck plank tile checker carpet void
  seed, decals: true })                                     // auto-scattered tufts/pebbles/petals/shells matched to the kind
ground.draw(ctx, view)        // baked ground + animated water/foam/shimmer for the visible rect
ground.invalidate(tx, ty)     // re-bake around a changed tile (e.g. tilled soil)
```
### game.kit.flora  (src/kit/flora.js)
```js
flora.tree(ctx, x, y, {kind:'oak'|'pine'|'birch'|'fruit'|'blossom'|'willow'|'palm'|'maple', seed, t, scale, part:'all'|'trunk'|'top', fruit?:emoji-free colour})
flora.bush(ctx,x,y,{kind:'round'|'berry'|'flower'|'hedge',seed,t})  flora.flowers(ctx,x,y,{kind,seed,t,n})  flora.tallGrass(ctx,x,y,{seed,t})
flora.mushroom / reed / lilypad / stump / log / rock / fern / vine / pumpkin / hay (ctx,x,y,{seed,t,scale})
flora.crop(ctx,x,y,{kind, stage:0..3, t, color})   // generic leafy / root / vine / stalk / bush crop shapes
```
`part:'top'` lets a scene draw canopies in `drawOver` so the player walks behind them.
### game.kit.build  (src/kit/build.js)
```js
build.house(ctx, x, y, w, h, {style:'cottage'|'shop'|'hall'|'cafe'|'arcade'|'boutique'|'barn'|'hut', roof, wall, trim, sign, t, lit, seed, part:'all'|'base'|'roof'})  // x,y top-left of the footprint; door bottom-centre
build.room(ctx, {w, h, wall:'plaster'|'wood'|'brick'|'stripe'|'floral', color, trim, windows:[tx...], door:{tx}, t, lit})  // interior back wall with depth, skirting, windows with light shafts
build.prop(ctx, kind, x, y, {seed, t, lit, color, variant})   // base centre. kinds: lamp bench fountain well stall signpost noticeboard mailbox crate barrel cart fence gate bridge dock
      // flowerpot planter table chair stool counter shelf bookshelf bed rug stove sink fridge oven cabinet barrelTable wardrobe mirror mannequin rack
      // arcadeMachine prizeCase jukebox aquarium fireplace clock painting window curtain banner bunting awning haystack trough coop scarecrow boat umbrella towel sandcastle buoy lighthouse tent campfire
build.fence(ctx, x1, y1, x2, y2, {kind:'wood'|'picket'|'stone'|'hedge'})   build.path? no — paths are terrain.
```
### game.kit.fx  (src/kit/fx.js)
```js
fx.shadow(ctx,x,y,rx,ry?)   fx.glow(ctx,x,y,r,color,alpha)   fx.lightShaft(ctx,x,y,w,h,alpha)   fx.sparkle(ctx,x,y,t,seed)
const em = fx.emitter({kind:'petals'|'leaves'|'fireflies'|'dust'|'smoke'|'bubbles'|'snow'|'rainSplash'|'butterflies'|'birds'|'seagulls'|'steam'|'confetti'|'motes', area:{x,y,w,h}, density, seed})
em.update(dt) ; em.draw(ctx, view, t)
fx.water(ctx, rect, t, {kind:'pond'|'river'|'sea', flow})        // extra shimmer/ripples/caustics over water
fx.grade(ctx, w, h, {phase, weather, indoor})                    // screen-space colour grade + soft vignette (subtle!)
fx.ripple(ctx,x,y,t)  fx.footDust(ctx,x,y,t)
```
Scenes must keep working when a kit part is missing (optional chaining + their existing fallback).

## Looking at your work
`node tests/shot.mjs <port> <sceneId> <out.png> [x,y] [minutes] [weather] [hud] [buttonText]` renders a real
screenshot (headless Chromium, takes ~6 s; use your own port number; save PNGs under tests/shots/<your-name>/).
Open the PNG with the Read tool and judge it honestly against the rules above; iterate until it looks finished.
`QUERY='?demo=1' node tests/shot.mjs ...` passes a query string (kit files may register a `demo_<name>` scene only
when `location.search` contains `demo`). Emoji show as empty boxes on this machine (no emoji font): ignore that.
Screenshots are the only heavy thing you may run; no other servers or long jobs.

## Scene brief (for every scene worker)
The owner's verdict on the first pass: too crude, no complexity, no beauty. Scene complexity and beauty are the top
priority of the whole project. The bar is a finished commercial cozy game, reached in our own original world.

Complexity — a scene is a *place*, not a lawn with props:
- 4–6 distinct sub-areas with their own character, connected by paths that curve, fork and loop (no single straight corridor), with at least one landmark visible from far (a tall, unusual, memorable structure of your own invention).
- Height and depth cues: terraces/cliff edges with stairs, bridges over water, things to walk behind (canopies, arches, roofs via drawOver or entity layering), foreground silhouettes.
- 8+ interactive set pieces beyond what the gameplay module already has (things to examine, sit on, ring, open, feed, collect once a day; small secrets; a hidden nook reached by an inconspicuous path), each with a short original text and a tiny reward or effect.
- Ambient life: 3+ kinds of moving things (critters, flags, smoke, water wheels, boats, swings, laundry…), residents' spots placed where it makes sense.
- Time and weather: looks different at night (lit windows/lamps via game.kit?.fx?.addLight) and in rain.
- Keep every existing gameplay object, portal, arrival and spot working and reachable (contract rules: arrivals not on portals, spots walkable); you may enlarge the map.

Beauty — follow the style rules at the top of this file; ground through `game.kit.terrain.bake` (no visible grid), plants through
`game.kit.flora`, buildings/furniture through `game.kit.build`, atmosphere through `game.kit.fx`. Those kit files are being written
right now: run `ls src/kit` before each round; when a file exists, read its header and use it; until then compose with `game.art`
and your own shaded drawing, structured so the kit calls drop in (keep fallbacks: the scene must never throw when a kit is missing).

Process: at least 8 screenshot rounds, covering every sub-area, plus one night shot (minutes=1290) and one rain shot; open each PNG
with the Read tool and write down honestly what still looks cheap, empty, flat or repetitive, then fix it. Finish with
`node --check` and `node tests/smoke.mjs <free port>` (no problems caused by your file; 404s of files still being written are expected).
