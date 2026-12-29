# Instructions for coding agents

Daily Commute is a browser driving game: plain ES modules, three.js 0.186, WebGL 2, no build step. People ride from National Road 6 in Phnom Penh to the CADT campus.

## Commands

```bash
npm start             # play at http://localhost:5173 (needs no install)
npm ci                # once, before the commands below
npx playwright install chromium   # once, or set CHROME_PATH to an installed Chrome
npm run check         # fast rules, no browser
npm test              # builds the whole world, rides the campus with all five vehicles
npm run look -- /tmp/shot "-22,-1,4 -8,36,3.6"       # picture: camera, then target, as east,north,height
npm run ride -- "5.5,-90" "-6.5,-51.5" "-21,-7"      # can every vehicle ride this line?
npm run format        # Prettier
```

## Where things are

- `src/core/layout.js`: every real coordinate. Move things here first.
- `src/world/campus/`: school buildings, trees, students, parking, volleyball.
- `src/world/road/`: National Road 6, the west bank and bridge, shops, signs.
- `src/vehicles/`: player vehicles and traffic. `src/game/`: driving rules.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.

## Coordinates (the most common mistake)

- Units are metres. `layout.js` writes points as `[east, north]`.
- World space is `x = east`, `y = up`, `z = -north`. **North is negative z.**
- A building's own frame has its front at `+z`, and `+x` on the right for someone facing the front.
- `rot` is three.js `rotation.y`.

## Rules

1. Everything is made by code. No 3D models, photos, fonts or sounds copied from anywhere, whatever their licence.
2. No real brands, logos, adverts or phone numbers. Invent shop names. Place names, CADT and its institutes are fine.
3. Whatever looks solid needs a collider. No collider may stand on a road.
4. Do not leave two flat surfaces at the same height: they flicker. Trim one, or lift it.
5. Merge static meshes with `bake()` and use `InstancedMesh` for repeats. Keep an eye on the draw calls that `npm run look` prints.
6. Use `L.rng(seed)`, never `Math.random()`, when building the world, so that it is the same every time.
7. Keep the OpenStreetMap credit in `index.html`.
8. Khmer text must be real, correctly spelled Khmer.

## Before you say it is done

1. `npm run check`
2. `npm run look` at rider height (about 1.5 to 2.5 m) from two sides, and open the pictures.
3. If you touched a place where people ride: `npm run ride` through it.
4. `npm test`
5. `npm run format`

## Skills

Step-by-step guides are in `.claude/skills/`: `edit-campus`, `edit-road`, `edit-vehicles` and `check-your-work`. They are plain Markdown, so any agent can read them.
