// npm test: the whole world builds without an error, and every vehicle can ride through the campus.
import { openGame, VEHICLES } from './game.mjs';

const RIDES = {
  'main campus road': [
    [5.5, -90],
    [-6.5, -51.5],
    [-21, -7],
  ],
  'road in front of IDG': [
    [26.3, 14.2],
    [30, -0.4],
    [36, -24.5],
  ],
};
const game = await openGame({ tier: 'low', width: 640, height: 360 });
let failed = 0;
const say = (ok, text) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
};
say(!game.errors.length, `world built${game.errors.length ? ': ' + game.errors.join('\n') : ''}`);
const seen = game.errors.length;
for (const [road, points] of Object.entries(RIDES))
  for (const [i, name] of VEHICLES.entries()) {
    const r = await game.drive(i, points);
    say(
      r.arrived && !r.bumps,
      `${name} on the ${road} (${r.seconds} s, bumps ${r.bumps}${r.arrived ? '' : `, stopped at ${r.at.map(v => v.toFixed(1))}`})`,
    );
  }
say(game.errors.length === seen, `no errors while riding${game.errors.slice(seen).join('\n')}`);
await game.close();
process.exitCode = failed ? 1 : 0;
