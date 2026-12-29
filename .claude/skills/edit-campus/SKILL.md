---
name: edit-campus
description: Change the CADT campus in Daily Commute, such as buildings, doors, the canteen, trees, tables, students, parking, kerbs, the volleyball court or campus roads.
---

# Edit the campus

## Find the place

| To change | Go to |
| --- | --- |
| Position or size of anything | `src/core/layout.js` |
| IDT, IDG, canteen, dormitory, gate, wall, CADT letters | `src/world/campus/campus.js` |
| Innovation Center | `src/world/campus/innovation-center.js` |
| Trees, tables, umbrellas, benches, students, hill | `src/world/campus/nature.js` |
| Parked motorbikes and cars | `src/world/campus/parking.js` |
| Volleyball players and ball | `src/world/campus/volley.js` |
| Gravel, concrete, lawns, kerbs | `src/world/ground.js` |

If a value is in `layout.js`, change it there and nowhere else: several files read it.

## Work in the building's own frame

`campus.js` draws each building with its front at `+z` and `+x` to the right, seen from the front. `spot(S, () => { ... })` enters that frame. To turn a point of that frame into map coordinates, for a camera or a test ride:

```js
const { at, rot } = L.B.IDG;
const east = at[0] + x * Math.cos(rot) + z * Math.sin(rot);
const north = at[1] + x * Math.sin(rot) - z * Math.cos(rot);
```

## Useful helpers in campus.js

- `b.box(material, w, h, d, x, y, z, colour, skip)`: `y` is the **bottom**. `skip` leaves out faces nobody sees: `t` top, `d` bottom, `l`, `r`, `f` front, `b` back.
- `b.poly`, `b.rod`, `b.geo`: flat shapes, bars, any three.js geometry.
- `door`, `wall`, `band`, `label`: ready parts.
- `solid(S, x, z, w, d)` and `post(S, x, z, r)`: colliders in the building's frame.

## Steps

1. Take a picture of the place as it is.
2. Change `layout.js` first, then the geometry, then the colliders.
3. Removing something? Remove its collider too. Search `solid(`, `post(` and `circle(` near it.
4. Making a road wider? Move the kerb polygon in `RAISED`, then the trees and tables that stood there.
5. In `nature.js`, keep the number of `R()` calls the same where you can, or other plants will move.
6. Follow the `check-your-work` skill.

## The school's look, as its students described it

- Campus roads are gravel, except the concrete road with the volleyball net, the walk in front of IDG and the car parks.
- Lawns stand one kerb higher than the roads. No little hedges along the main road.
- There are no lamp posts on campus and no round tables outside.
- IDG stands about a metre up, with one wide stair for the entrance and the canteen.
