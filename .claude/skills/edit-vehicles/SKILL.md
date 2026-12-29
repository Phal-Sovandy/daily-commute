---
name: edit-vehicles
description: Add or change a vehicle in Daily Commute, such as a new motorbike or car, its speed and handling, its colour, a rider pose, the menu picture or city traffic.
---

# Edit vehicles

## Find the place

| To change | Go to |
| --- | --- |
| Speed, brakes, steering, camera, name | `VEHICLES` in `src/game/drive.js` |
| Road's Emperor (tuk-tuk) and the shared car tools | `src/vehicles/cars.js` |
| Ah Poy (compact 4x4) | `src/vehicles/suv.js` |
| Clang 125, Ah Kok 110, ScoppyDoo 110, the rider | `src/vehicles/bikes.js` |
| Traffic, parked cars and bikes, pedestrians | `src/vehicles/fleet.js` |

Only change handling? The table in `drive.js` is enough. Speeds are metres per second.

## Vehicle space

`+z` is forward, `+x` is the rider's left, `y` is up and the ground is `y = 0`.

## What a player vehicle returns

```js
{ group, wheels: [{ node, radius, steer }], steerNodes, tail, head, size: { w, l, h }, eye: [x, y, z], name }
```

- `wheels[].node` spins about its x axis. `addWheel()` in `cars.js` makes these for you.
- `tail` and `head` are materials; the game makes them glow.
- `size` is the collision box, `eye` the camera inside.
- Bikes also need `rider`: where the seat, grips and foot rests are. Copy one from `bikes.js`.

## Add one

1. Write a `makeSomething()` that returns the object above.
2. Add an entry to `VEHICLES`. `from` is a key of `makers` in `main.js`, `make` is the function name. Bikes have `lean: 1`.
3. Add its id to `VEHICLES` in `tools/game.mjs`, in the same order.
4. Run `npm run menu-pictures -- <id>`.

## Design rules

- Your own design. Real vehicles may inspire the type, never the badge, the name or a copied shape.
- No downloaded models, even with credit. Many licences forbid sharing the file, and a public repo shares it.

Then follow the `check-your-work` skill. A new vehicle needs `npm test` to pass with it.
