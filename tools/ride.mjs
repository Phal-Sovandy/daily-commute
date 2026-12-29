// Ride a line of points with every vehicle and report whether it gets through without a bump.
//   npm run ride -- "east,north" "east,north" ...
import { openGame, VEHICLES } from './game.mjs';

const points = process.argv.slice(2).map(p => p.split(',').map(Number));
if (points.length < 2 || points.some(p => p.length !== 2 || p.some(Number.isNaN))) {
  console.error('Usage: npm run ride -- "east,north" "east,north" ["east,north" ...]');
  process.exit(1);
}
const game = await openGame({ tier: 'low', width: 640, height: 360 });
let bad = 0;
for (const [i, name] of VEHICLES.entries()) {
  const r = await game.drive(i, points);
  const ok = r.arrived && !r.bumps;
  if (!ok) bad++;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(7)} ${r.seconds} s, bumps ${r.bumps}${r.arrived ? '' : `, stopped at ${r.at.map(v => v.toFixed(1))}`}`,
  );
}
await game.close();
process.exitCode = bad ? 1 : 0;
