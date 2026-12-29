// npm run check: quick rules that need no browser. Runs in about a second.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { ROOT } from './serve.mjs';

const problems = [];
const SKIP = new Set(['node_modules', '.git', '_site']);
const files = (function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (SKIP.has(e.name)) return [];
    const full = path.join(dir, e.name);
    return e.isDirectory() ? walk(full) : [full];
  });
})(ROOT);
const rel = f => path.relative(ROOT, f).split(path.sep).join('/');
const read = f => fs.readFileSync(f, 'utf8');

// 1. No imported 3D models or fonts, and no heavy files. Everything in the world is made by code.
const BANNED = /\.(glb|gltf|fbx|obj|blend|stl|dae|3ds|skp|psd|ttf|otf|woff2?|hdr|exr|mp3|wav|ogg)$/i;
for (const f of files) {
  if (BANNED.test(f)) problems.push(`${rel(f)}: models, fonts, sounds and HDRIs are not kept in this repo`);
  if (fs.statSync(f).size > 600 * 1024) problems.push(`${rel(f)}: larger than 600 KB`);
}

// 2. Every script parses, and every local import points at a real file.
const scripts = files.filter(f => /\.(js|mjs)$/.test(f));
for (const f of scripts) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    problems.push(`${rel(f)}: ${String(e.stderr).split('\n').slice(0, 5).join(' ')}`);
  }
  for (const m of read(f).matchAll(/(?:from\s+|import\(\s*)'(\.[^']+)'/g))
    if (!fs.existsSync(path.resolve(path.dirname(f), m[1]))) problems.push(`${rel(f)}: cannot find ${m[1]}`);
}
const main = read(path.join(ROOT, 'src/main.js'));
for (const m of main.matchAll(/:\s*'(\.\/world\/[^']+)'/g))
  if (!fs.existsSync(path.join(ROOT, 'src', m[1]))) problems.push(`src/main.js: MODULES points at missing ${m[1]}`);

// 3. No real brands on signs or vehicles, and no network assets inside the game code.
const BRANDS =
  /\b(toyota|honda|yamaha|suzuki|lexus|bajaj|hyundai|isuzu|mercedes|samsung|huawei|starbucks|coca[- ]?cola|pepsi|caltex|sokimex|acleda|canadia|metfone|cellcard|foodpanda|passapp|codecup)\b/i;
for (const f of scripts.filter(f => rel(f).startsWith('src/'))) {
  const text = read(f);
  const brand = text.match(BRANDS);
  if (brand) problems.push(`${rel(f)}: real brand name "${brand[0]}"`);
  const url = text.match(/https?:\/\/[^\s'"`)]+/);
  if (url) problems.push(`${rel(f)}: network address ${url[0]}`);
}

// 4. The versions loaded by index.html are the ones the tests use.
const html = read(path.join(ROOT, 'index.html'));
const dev = JSON.parse(read(path.join(ROOT, 'package.json'))).devDependencies;
for (const m of html.matchAll(/cdn\.jsdelivr\.net\/npm\/((?:@[^/]+\/)?[^/@]+)@([^/"]+)/g))
  if (dev[m[1]] !== m[2]) problems.push(`index.html loads ${m[1]}@${m[2]}, package.json has ${dev[m[1]] || 'nothing'}`);
if (!html.includes('openstreetmap.org/copyright')) problems.push('index.html: the OpenStreetMap credit must stay');

if (problems.length) {
  console.error(problems.map(p => '- ' + p).join('\n'));
  console.error(`\n${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`ok: ${files.length} files checked`);
