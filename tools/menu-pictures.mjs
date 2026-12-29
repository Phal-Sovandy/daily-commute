// Redraw the vehicle pictures in the menu (assets/img/<vehicle>.jpg) after a vehicle has changed.
//   npm run menu-pictures            all vehicles
//   npm run menu-pictures -- hatch   one vehicle
import path from 'path';
import { openGame, VEHICLES } from './game.mjs';
import { ROOT } from './serve.mjs';

const want = process.argv.slice(2);
const BIKES = ['sport', 'cub', 'city'];
const game = await openGame({ tier: 'high', time: 'morning', width: 420, height: 274 });
for (const [i, id] of VEHICLES.entries()) {
  if (want.length && !want.includes(id)) continue;
  const [from, to] = await game.page.evaluate(
    ([v, bike]) => {
      const g = __game;
      g.select(v);
      g.traffic().list.forEach(t => (t.g.visible = false));
      const { x, z, h } = g.p;
      const at = (side, ahead, up) => [
        x + side * Math.cos(h) + ahead * Math.sin(h),
        -(z - side * Math.sin(h) + ahead * Math.cos(h)),
        up,
      ];
      return bike ? [at(1.5, 1.9, 1.15), at(0, 0.05, 0.62)] : [at(2.75, 4.1, 1.5), at(0, 0.1, 0.78)];
    },
    [i, BIKES.includes(id)],
  );
  const file = path.join(ROOT, 'assets', 'img', `${id}.jpg`);
  await game.page.evaluate(() => document.querySelectorAll('#menu, #hud').forEach(e => (e.style.display = 'none')));
  await game.look(from, to, file);
  console.log('wrote', path.relative(ROOT, file));
}
await game.close();
