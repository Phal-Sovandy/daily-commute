# Architecture

There is no build step. `index.html` loads three.js through an import map and starts `src/main.js`.

## Start-up

1. `main.js` makes the renderer, sky, post-processing and sound.
2. `load()` builds the parts near the campus and the menu, in this order: `ground`, `ic`, `campus`, `roadside`, `nature`, `parking`. The menu then appears.
3. `loadRest()` builds the rest of the route behind the menu: `seg3`, `seg2`, `seg1`, `west`, `green`.

These short names are the keys of `MODULES` in `main.js`, which says where each file is:

| Key | File | What it builds |
| --- | --- | --- |
| `ground` | `world/ground.js` | Ground, roads, markings, lawns, kerbs, water |
| `ic` | `world/campus/innovation-center.js` | Innovation Center |
| `campus` | `world/campus/campus.js` | IDT, IDG and its canteen, dormitory, gate, wall, letters |
| `roadside` | `world/road/roadside.js` | Shops near campus, and the street toolkit |
| `nature` | `world/campus/nature.js` | Trees, tables, students, volleyball |
| `parking` | `world/campus/parking.js` | Motorbikes and cars |
| `seg1`, `seg2`, `seg3` | `world/road/nr6-south.js`, `nr6-middle.js`, `nr6-north.js` | National Road 6 |
| `west` | `world/road/west-bank.js` | National Road 5, the cable bridge, the boulevard |
| `green` | `world/road/planting.js` | Trees along the route |

Order matters: a later module gets the colliders of the earlier ones as `avoid`, so trees do not grow through buildings.

## A world module

```js
export async function build({ THREE, L, quality, avoid }) {
  return { group, colliders, update };
}
```

- `group`: a `THREE.Group` in world space. Pass static parts through `bake()` from `core/kit.js`.
- `colliders`: `{ type: 'obb', x, z, hw, hd, rot }` or `{ type: 'circle', x, z, r }`, in world x and z.
- `update(dt, time, ctx)`: optional, runs every frame. `ctx` has the player's `x` and `z`, the `camera`, and `pop()` for small sounds. Do not create objects in it.

`quality` is `low`, `medium`, `high` or `ultra`.

## Coordinates

`core/layout.js` is the map. Points are `[east, north]` in metres from one origin near the campus. World space is `x = east`, `y = up`, `z = -north`.

`L.path(points)` turns a line into a road you can walk along: `at(s, off)` gives the position `s` metres along and `off` metres to the right, and `nearest(x, z)` finds the closest place on it. `L.elev(x, z)` is the ground height for vehicles; `L.lift(x, z)` is the raised lawns, for things that stand on them.

Buildings are in `L.B` with a centre, rotation, width and depth. Each is modelled in its own frame, front at `+z`.

## Playing

- `game/drive.js`: the `VEHICLES` table (handling), `Player`, `Traffic`, `Sound` and the collision world.
- `game/police.js`: traffic signals and police.
- `game/rider.js` and `game/ragdoll.js`: the person on the bike, seated or thrown.
- `game/cards.js`: the result pictures, drawn on a canvas.

## Tools

Tools open the real game in a headless browser, stop its clock and use `window.__game` (end of `main.js`) to step and draw it. `tools/game.mjs` is the shared part. With software rendering, the world takes a minute or so to load.

## Things that have gone wrong before

- **Flicker or lawn showing through concrete:** two ground polygons overlap. Trim one at the kerb.
- **Trees gone after an edit in `nature.js`:** an error in one module only logs to the console, and the game goes on without it. Look at the console.
- **Vehicle stops at nothing:** a collider is larger than the thing you see. `npm run ride` prints where it stopped.
- **Random things move after an unrelated edit:** modules draw random numbers in order. Adding or removing one `R()` call shifts everything after it.
