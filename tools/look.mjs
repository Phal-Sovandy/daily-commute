// Take pictures of the game world.
//   npm run look -- <out prefix> "east,north,height east,north,height" ["..."]
// The first point is the camera, the second is what it looks at. Metres, as in src/core/layout.js.
// Environment: TIER=low|medium|high|ultra  TIME=morning|midday|sunset|rain  W, H, CHROME_PATH
import { openGame } from './game.mjs';

const [out, ...views] = process.argv.slice(2);
if (!out || !views.length) {
  console.error('Usage: npm run look -- <out prefix> "camE,camN,camH toE,toN,toH" ["..."]');
  process.exit(1);
}
const shots = views.map(v =>
  v
    .trim()
    .split(/\s+/)
    .map(p => p.split(',').map(Number)),
);
if (shots.some(s => s.length !== 2 || s.some(p => p.length !== 3 || p.some(Number.isNaN)))) {
  console.error('Each view needs two points of three numbers: "camE,camN,camH toE,toN,toH"');
  process.exit(1);
}
const game = await openGame({ tier: process.env.TIER || 'high', time: process.env.TIME || 'midday' });
for (const [i, [from, to]] of shots.entries()) {
  const file = `${out}${i}.jpg`;
  console.log(file, JSON.stringify(await game.look(from, to, file)));
}
game.errors.forEach(e => console.error('page error:', e));
await game.close();
process.exitCode = game.errors.length ? 1 : 0;
