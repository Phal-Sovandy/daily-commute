---
name: edit-road
description: Change the route to CADT in Daily Commute, such as National Road 6, the Kilometre 6 bridge, shops, signs, billboards, market stalls, power lines or roadside trees.
---

# Edit the road

## Find the place

| Part of the route | File in `src/world/road/` |
| --- | --- |
| Close to campus, and the street toolkit | `roadside.js` |
| Chroy Changvar to north -5900 | `nr6-south.js` |
| North -5900 to -4000 | `nr6-middle.js` |
| North -4000 to -2493 | `nr6-north.js` |
| National Road 5, cable bridge, boulevard | `west-bank.js` |
| Trees and flower beds | `planting.js` |
| Painted fronts and shop signs | `street-textures.js` |

## Shop signs

`SHOPS` in `street-textures.js` is a list of `[Khmer, English, background, text colour, front, picture, goods]`. Other files refer to the first 24 by number, so do not move them. Add new shops at the end.

- Invent the name. Do not use a real shop, product or bank, and do not copy an advert.
- The Khmer must be real Khmer. If you are not sure of the spelling, ask for a check in the pull request.
- Phone numbers must be plainly fake: keep the `000` in the middle.

## Building with the toolkit

A section file calls `street(ctx, { name, NB, SB, seed, content(a) { ... } })`. Inside `content`:

- `a.front(P, s, off)`: go `s` metres along path `P`, `off` metres to its right, facing the road. `+z` is towards the road.
- `a.sub(dx, dz, rot)` nests a frame, `a.frameKeep(fn)` puts the old one back.
- `a.box(mat, x, y, z, w, h, d, colour, faces)`: here `faces` are the ones to **draw** (`F B L R T U`), the opposite of `campus.js`.
- Ready pieces: `a.row`, `a.shophouse`, `a.block`, `a.petrol`, `a.market`, `a.stall`, `a.billboard`, `a.powerLine`, `a.signal` and more, in the `api` object of `roadside.js`.
- `a.cobb(x, z, w, d)` and `a.ccir(x, z, r)`: colliders.

## Keep clear

- National Road 6 is 5.25 m wide on each side of a carriageway's centre line. Shops start 9 to 14 m out.
- Leave the strip from 6 to 8.5 m free here and there for trees.

Then follow the `check-your-work` skill.
