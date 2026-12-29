// Daily Commute (formerly Road to CADT): game flow, camera, navigation and settings.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { makeSky, TIMES } from './render/sky.js';
import { FX, Particles, TIERS, mirrorU } from './render/fx.js';
import { detailTexture, detU, weatherAll } from './render/detail.js';
import { poster } from './game/cards.js';
import { Rider } from './game/rider.js';
import { Ragdoll } from './game/ragdoll.js';
import { Signals, Police, limitAt } from './game/police.js';
import { VEHICLES, roads, onGravel, makeWorld, Player, Traffic, Sound } from './game/drive.js';

const $ = id => document.getElementById(id),
  store = {
    get(k) {
      try {
        return localStorage.getItem('rtc-' + k);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem('rtc-' + k, v);
      } catch {}
    },
  };
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, 1800);
const touch = matchMedia('(pointer:coarse)').matches;
if (touch) {
  document.body.classList.add('touch');
  $('keys').innerHTML =
    '<dt><kbd>◀</kbd> <kbd>▶</kbd></dt><dd>Steer</dd><dt><kbd>▲</kbd></dt><dd>Accelerate</dd><dt><kbd>■</kbd></dt><dd>Brake, hold to reverse</dd><dt><kbd>◢</kbd></dt><dd>Wheelie: hold with the accelerator, tap to stay up</dd>';
}
function guess() {
  if (touch) return 'medium';
  try {
    const g = renderer.getContext(),
      e = g.getExtension('WEBGL_debug_renderer_info'),
      n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '';
    if (/swiftshader|llvmpipe|basic render/i.test(n)) return 'low';
    if (/intel|uhd|iris|mali|adreno/i.test(n)) return 'medium';
  } catch {}
  return 'high';
}
let tier = TIERS[store.get('gfx')] ? store.get('gfx') : guess(),
  time = TIMES[store.get('time')] ? store.get('time') : 'morning',
  pick = Math.max(
    0,
    VEHICLES.findIndex(v => v.id === (store.get('car') || 'tuktuk')),
  );

// Static geometry only needs to live on the graphics card: drop the copy in main memory after upload.
function drop() {
  this.array = null;
}
function slim(root) {
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isBatchedMesh || o.geometry.userData.dyn) return;
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    for (const a of [...Object.values(g.attributes), g.index])
      if (a && a.isBufferAttribute && a.usage === THREE.StaticDrawUsage) a.onUpload(drop);
  });
}
let cullAt = 0;
const cols = [],
  lamps = [],
  culled = [],
  VIEW = { low: 650, medium: 950, high: 1400, ultra: 1900 };
const sky = makeSky(renderer, scene, TIERS[tier].shadow),
  fx = new FX(renderer, scene, camera),
  sound = new Sound();
function applyTier() {
  const T = TIERS[tier],
    s = sky.sun.shadow;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  s.map?.dispose();
  s.map = null;
  s.mapSize.set(T.shadow, T.shadow);
  s.camera.far = T.range;
  s.radius = T.shadow > 1024 ? 2.8 : 1.6;
  scene.fog.density = { low: 0.0021, medium: 0.0015, high: 0.00112, ultra: 0.0009 }[tier];
  camera.far = VIEW[tier] * 1.6;
  globalThis.rtcView = VIEW[tier] * 0.85;
  cullAt = 0;
  camera.updateProjectionMatrix();
  fx.configure(tier, sky.sun);
  mirrorU.uWet.value = TIMES[time].wet ? TIMES[time].wet : tier === 'ultra' ? 0.22 : 0;
  $('gfx').value = tier;
}
function applyTime() {
  sky.set(time);
  mirrorU.uWet.value = TIMES[time].wet ? TIMES[time].wet : tier === 'ultra' ? 0.22 : 0;
  fx.grade(time);
  $('time').value = time;
}

// ---- route and navigation ----
const TAIL = [
  [247.5, 30],
  [244.5, 44],
  [239, 51],
  [232.5, 50.5],
  [229, 43],
  [230.5, 34],
  [240, -15],
  [243.5, -38],
  [234, -51],
  [98.5, -88],
  [18, -109],
  [10.5, -106],
  [4.5, -86.5],
  [-6.5, -51.5],
  [-21, -7],
  [-25, 3],
  [-36, 40],
  [-53, 88],
  [-54, 96],
  [-46, 102],
  [-20, 102.5],
];
const ringPts = (q, a0, a1) => {
  const o = [];
  for (let a = a0; a <= a1 + 0.01; a += (a1 - a0) / Math.round((a1 - a0) / 9))
    o.push([q.at[0] + Math.cos(a / 57.2958) * q.r, q.at[1] + Math.sin(a / 57.2958) * q.r]);
  return o;
};
const up = n0 => L.NBF.filter(p => p[1] > n0 && p[1] < 20);
const HEADS = {
  near: up(-2600),
  chroy: up(-7040),
  garden: [...L.C_ROAD.slice(0, 4), ...ringPts(L.RING_S, 66, 368), [1760.5, -7074], ...up(-7063)],
  bridge: [
    ...L.WE.filter(p => p[0] > 640 && p[0] < 1700),
    [1724, -4770],
    [1800, -4753],
    [1822, -4746],
    [1829, -4732],
    [1826, -4706],
    ...up(-4690),
  ],
};
const ICON = {
  up: 'M20 36V7M9 17 20 6l11 11',
  uturn: 'M29 36V17a9 9 0 0 0-18 0v13M3 23l8 8 8-8',
  right: 'M10 36V18h22M23 8l10 10-10 10',
  left: 'M30 36V18H8M17 8 7 18l10 10',
  ring: 'M20 37v-8M20 29a10 10 0 1 1 9.5-7M35 27l-5.5-5-6 4.5',
  park: 'M13 35V6h9a8 8 0 0 1 0 16h-9',
};
let ROUTE,
  STEPS,
  spawn = 'near',
  S_TURN = 0;
const at = (e, n) => ROUTE.nearest(e, -n).s;
function plan(k) {
  spawn = k;
  ROUTE = L.path([...HEADS[k], ...TAIL]);
  S_TURN = at(247.5, 30);
  STEPS = [];
  if (k === 'bridge')
    STEPS.push(
      [at(1380, -4845), 'up', 'Cross the Kilometre 6 bridge'],
      [at(1604, -4818), 'ring', 'Go straight across the mermaid roundabout'],
      [at(1826, -4742), 'left', 'Turn left onto National Road 6'],
    );
  if (k === 'garden')
    STEPS.push(
      [at(1716, -7030), 'ring', 'Enter the roundabout and keep right of the garden'],
      [at(1762, -7072), 'right', 'Leave the roundabout onto National Road 6'],
    );
  STEPS.push(
    [at(230.5, 34), 'uturn', 'Make a U-turn at the median gap'],
    [at(234, -51), 'right', 'Turn right into the campus lane'],
    [at(14, -109), 'right', 'Turn right at the CADT gate'],
    [ROUTE.length - 1, 'park', 'Park behind the Innovation Center'],
  );
}
plan('near');
let prog = 0;
// progress along the route: look near the last known place first, so loops and U-turns do not jump ahead
function onRoute(x, z) {
  const { pts: P, cum: C } = ROUTE;
  let b = { d: 1e9, s: prog };
  for (let i = 0; i < P.length - 1; i++) {
    if (C[i + 1] < prog - 70 || C[i] > prog + 160) continue;
    const a = P[i],
      q = P[i + 1],
      ex = q[0] - a[0],
      ez = q[1] - a[1],
      l2 = ex * ex + ez * ez,
      t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l2)),
      d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
    if (d < b.d) b = { d, s: C[i] + t * Math.sqrt(l2) };
  }
  if (b.d > 60) {
    const g = ROUTE.nearest(x, z);
    if (g.d < b.d - 20) b = g;
  }
  if (b.d < 45) prog = b.s;
  return b;
}
const PLACES = [
  [L.LETTERS.at, 24, 'CADT letters', 'The photo spot, behind the volleyball court'],
  [[-10, 47], 20, 'Innovation Center', 'Makerspace, labs and the grand steps'],
  [[36, -80], 22, 'Institute of Digital Technology', 'វិទ្យាស្ថានបច្ចេកវិទ្យាឌីជីថល'],
  [[12, 47], 13, 'Dormitory', 'The cream building beside IDG'],
  [[20, -39], 18, 'Car Park 1', 'ចំណតរថយន្តលេខ ១ · Behind IDT'],
  [L.PARK.at, 13, 'Innovation Center car park', 'The giant dish stands next door'],
];

// ---- state ----
let signals,
  police,
  dens = ['22', '54', '90'].includes(store.get('dens')) ? store.get('dens') : '54',
  cops = store.get('cops') || 'random';
let rest,
  restDone = false,
  busy = false;
let mode = 'load',
  player,
  traffic,
  dust,
  world,
  last = 0,
  T0 = 0,
  clock = 0,
  camMode = 0,
  steps = 0,
  seen = new Set(),
  models = {},
  makers,
  riderOf,
  slow = 0,
  frames = 0,
  shake = 0;
const key = { left: 0, right: 0, gas: 0, brake: 0, hand: 0, lift: 0 },
  inp = { lift: 0, gas: 0, brake: 0, steer: 0, hand: false };
const cpos = new THREE.Vector3(),
  look = new THREE.Vector3(),
  tmp = new THREE.Vector3(),
  updates = [];
const chev = (() => {
  const s = new THREE.Shape(
      [
        [0, 1.1],
        [1.25, -0.3],
        [1.25, -1.1],
        [0, 0.3],
        [-1.25, -1.1],
        [-1.25, -0.3],
      ].map(p => new THREE.Vector2(...p)),
    ),
    g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  g.rotateY(Math.PI);
  const m = new THREE.InstancedMesh(
    g,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.04, 0.32, 1.7),
      transparent: true,
      opacity: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -30,
      depthWrite: false,
    }),
    12,
  );
  m.frustumCulled = false;
  m.visible = false;
  scene.add(m);
  return m;
})();
const goal = (() => {
  const g = new THREE.Group(),
    p = L.PARK,
    m = new THREE.MeshBasicMaterial({
      color: 0x2f7bff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  for (const [w, x, z, r] of [
    [p.w, 0, p.d / 2, 0],
    [p.w, 0, -p.d / 2, 0],
    [p.d, p.w / 2, 0, Math.PI / 2],
    [p.d, -p.w / 2, 0, Math.PI / 2],
  ]) {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.6), m);
    q.position.set(x, 0.8, z);
    q.rotation.y = r;
    g.add(q);
  }
  g.position.set(p.at[0], 0, -p.at[1]);
  g.rotation.y = p.rot;
  g.visible = false;
  scene.add(g);
  return g;
})();

// Every world module, and where it lives. Each one exports build(ctx) and is added to the scene by add().
const MODULES = {
  ground: './world/ground.js',
  ic: './world/campus/innovation-center.js',
  campus: './world/campus/campus.js',
  roadside: './world/road/roadside.js',
  nature: './world/campus/nature.js',
  parking: './world/campus/parking.js',
  seg3: './world/road/nr6-north.js',
  seg2: './world/road/nr6-middle.js',
  seg1: './world/road/nr6-south.js',
  west: './world/road/west-bank.js',
  green: './world/road/planting.js',
};
async function add(m) {
  let o;
  try {
    o = await (await import(MODULES[m])).build({ THREE, L, quality: tier, avoid: cols });
  } catch (e) {
    console.error(m, e);
    return;
  }
  if (m !== 'ground') weatherAll(o.group);
  scene.add(o.group);
  slim(o.group);
  for (const c of o.colliders) cols.push(c);
  if (o.update) updates.push(o.update);
  if (o.lamps) lamps.push(...o.lamps);
  if (m !== 'ground') {
    o.group.updateMatrixWorld(true);
    for (const c of o.group.children)
      if (c.isMesh || c.isLineSegments) {
        const g = c.isInstancedMesh ? c : c.geometry;
        g.boundingSphere || g.computeBoundingSphere();
        const q = g.boundingSphere.clone().applyMatrix4(c.matrixWorld);
        if (q.radius < 900 && q.radius > 0) culled.push({ c, x: q.center.x, z: q.center.z, r: q.radius, off: false });
      }
  }
}
let cullX = 1e9,
  cullZ = 1e9;
function cull(t) {
  const cx = camera.position.x,
    cz = camera.position.z;
  if (t < cullAt && t > cullAt - 1 && Math.hypot(cx - cullX, cz - cullZ) < 30) return;
  cullAt = t + 0.3;
  cullX = cx;
  cullZ = cz;
  const R = VIEW[tier];
  for (const o of culled) {
    const far = Math.hypot(o.x - camera.position.x, o.z - camera.position.z) - o.r > R;
    if (far !== o.off) {
      o.off = far;
      o.c.layers.mask = far ? 0 : 1;
    }
  }
}
async function loadRest() {
  const list = [
    ['seg3', 'Building National Road 6, part 3…'],
    ['seg2', 'Building National Road 6, part 2…'],
    ['seg1', 'Building Chroy Changvar…'],
    ['west', 'Raising the cable bridge…'],
    ['green', 'Planting the roadside…'],
  ];
  const bar = $('load').firstElementChild,
    msg = $('load').lastElementChild;
  let n = 0;
  for (const [m, t] of list) {
    msg.textContent = t;
    bar.style.transform = `scaleX(${n++ / list.length})`;
    await new Promise(r => setTimeout(r, 120));
    await add(m);
  }
  world.rebuild(cols);
  scene.remove(signals.mesh);
  signals = new Signals(scene, lamps);
  police.signals = signals;
  restDone = true;
  window.__game.all = true;
}
async function load() {
  const bar = $('load').firstElementChild,
    msg = $('load').lastElementChild,
    list = [
      ['ground', 'Laying the roads…'],
      ['ic', 'Building the Innovation Center…'],
      ['campus', 'Building IDT, the gate and the café…'],
      ['roadside', 'Opening the shops on National Road 6…'],
      ['nature', 'Planting the rain trees…'],
      ['parking', 'Parking the motorbikes…'],
    ];
  await Promise.race([
    Promise.all(
      [
        "700 20px 'Kantumruy Pro'",
        "400 20px 'Kantumruy Pro'",
        '400 20px Moul',
        '400 20px Fasthand',
        "800 20px 'Roboto Condensed'",
        "900 20px 'Roboto Condensed'",
        '700 20px Battambang',
      ].map(f => document.fonts.load(f, 'កខ Aa')),
    ),
    new Promise(r => setTimeout(r, 5000)),
  ]).catch(() => {});
  detU.uDet.value = detailTexture();
  let n = 0;
  for (const [m, t] of list) {
    msg.textContent = t;
    bar.style.transform = `scaleX(${n++ / 7})`;
    await new Promise(r => setTimeout(r, 30));
    await add(m);
  }
  signals = new Signals(scene, lamps);
  msg.textContent = 'Polishing the vehicles…';
  bar.style.transform = `scaleX(${n / 7})`;
  await new Promise(r => setTimeout(r, 30));
  makers = {
    cars: await import('./vehicles/cars.js'),
    bikes: await import('./vehicles/bikes.js'),
    suv: await import('./vehicles/suv.js'),
  };
  world = makeWorld(cols);
  const R = L.rng(5),
    paint = [0xdedfe0, 0x2b2d31, 0x8d9298, 0x7c1f24, 0x23456e, 0xb9b4a6],
    tk = [0x1f6f6b, 0x2d5fa0, 0xb4532a, 0x3b7a3f],
    bk = [0x9c2b2b, 0x23262b, 0xe5e2d8, 0x2b5c9e, 0x6b6f75],
    sh = [0x2d6cc0, 0xd8d3c4, 0xc2433a, 0x3c8a5a, 0x2a2f3c, 0xe0a53a];
  let FLEET = null;
  try {
    ({ FLEET } = await import('./vehicles/fleet.js'));
  } catch {}
  traffic = new Traffic(
    scene,
    FLEET || {
      bike: i => makers.bikes.makeBikeLow(bk[i % 5], sh[(R() * 6) | 0]),
      hatch: i => makers.cars.makeHatchLow(paint[(R() * 6) | 0]),
      tuktuk: i => makers.cars.makeTuktukLow(tk[(R() * 4) | 0]),
    },
    90,
  );
  traffic.size(+dens);
  police = new Police(scene, makers.bikes, signals);
  police.on = copEvent;
  for (const t of traffic.list)
    t.g.traverse(o => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
  dust = new Particles(scene);
  sound.muted = store.get('mute') === '1';
  wave();
  select(pick);
  traffic.pass = true;
  traffic.reset(player.x, player.z);
  $('load').hidden = true;
  $('go').hidden = false;
  mode = 'menu';
  setTimeout(() => $('splash')?.classList.add('off'), 250);
  setTimeout(() => $('splash')?.remove(), 1200);
  window.__game.ready = true;
  rest = loadRest();
}

function model(i) {
  const v = VEHICLES[i];
  if (!models[v.id]) {
    const m = makers[v.from][v.make]();
    if (m.rider || v.id === 'tuktuk') {
      const r = makers.bikes.makeRider(
        m.rider || { seatY: 0.82, seatZ: 0.28, gripY: 1.02, gripZ: 0.78, gripHalf: 0.3, footY: 0.34, footZ: 0.66 },
      );
      m.riderStill = r;
      m.rig = new Rider(r, m, !!v.lean);
      m.riderNode = m.rig.group;
      m.group.add(m.riderNode);
    }
    m.group.traverse(o => {
      if (o.isMesh) {
        o.castShadow = !o.material.transparent;
        o.receiveShadow = true;
      }
    });
    m.group.visible = false;
    scene.add(m.group);
    models[v.id] = m;
  }
  return models[v.id];
}
function select(i) {
  pick = i;
  store.set('car', VEHICLES[i].id);
  for (const k in models) models[k].group.visible = false;
  const m = model(i);
  m.group.visible = true;
  player = new Player(VEHICLES[i], m, world);
  player.onHit = crash;
  player.onLand = landed;
  document.body.classList.toggle('bike', !!VEHICLES[i].lean);
  park();
  [...$('cars').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
  card(VEHICLES[i]);
}
const PITCH = roads.nb.at(5000, 4.9); // where the chosen vehicle waits on the menu: the right edge of National Road 6
function park() {
  player.place(PITCH.x, PITCH.z, PITCH.heading);
}
function card(v) {
  $('vn').textContent = v.name;
  $('vn').classList.toggle('long', v.name.length > 11);
  $('vk').textContent = v.kind;
  [v.top / 38, v.acc / 4.8, (1.4 * Math.tan(v.turn)) / v.wb].forEach(
    (k, i) => ($('bars').querySelectorAll('i')[i].style.width = Math.min(10, Math.round(k * 10)) * 10 + '%'),
  );
}
function shape() {
  const w = innerWidth,
    h = innerHeight,
    m = w / h < 1.12 ? 'tall' : h < 560 || Math.min(w / 1600, h / 900) < 0.62 ? 'short' : 'wide',
    u =
      m === 'tall'
        ? Math.min(w / 560, h / 1120)
        : m === 'short'
          ? Math.min(w / 1400, h / 640)
          : Math.min(w / 1600, h / 900),
    c = $('menu');
  c.className = m === 'tall' && w / h > 0.7 ? 'tall squat' : m;
  c.style.setProperty('--u', Math.min(1.5, u).toFixed(3) + 'px');
  c.style.setProperty(
    '--t',
    (m === 'tall' ? Math.min(w * 0.92, h * 0.5) / 900 : m === 'short' ? u * 0.72 : Math.min(1.5, u)).toFixed(3) + 'px',
  );
}
shape();
addEventListener('resize', shape);
// the start sign and the settings are plain buttons that drive the hidden selects
function stops() {
  for (const r of $('stops').children) {
    const on = r.dataset.v === $('from').value;
    r.setAttribute('aria-checked', on);
    r.tabIndex = on || $('start').classList.contains('open') ? 0 : -1;
  }
}
for (const r of $('stops').children)
  r.onclick = () => {
    const S = $('start').classList;
    if (!$('menu').classList.contains('wide') && !S.contains('open')) {
      S.add('open');
      stops();
      return;
    }
    S.remove('open');
    $('from').value = r.dataset.v;
    $('from').onchange({ target: $('from') });
    stops();
  };
function chips() {
  for (const id of ['time', 'dens', 'cops', 'gfx']) {
    const q = $(id);
    let c = q.nextElementSibling;
    if (!c) {
      c = document.createElement('div');
      c.className = 'chips';
      q.after(c);
      for (const o of q.options) {
        const b = document.createElement('button');
        b.textContent = o.text;
        b.onclick = () => {
          q.value = o.value;
          q.onchange({ target: q });
          chips();
        };
        c.append(b);
      }
    }
    [...c.children].forEach((b, i) => b.setAttribute('aria-pressed', q.options[i].value === q.value));
  }
}
const TABS = [
  ['bh', 'help'],
  ['bs', 'opts'],
  ['ba', 'about'],
];
for (const x of document.querySelectorAll('.panel .x'))
  x.onclick = () => {
    const b = $(TABS.find(t => !$(t[1]).hidden)[0]);
    tab('');
    b.focus();
  };
addEventListener('keydown', e => {
  if (mode !== 'menu' || TABS.some(t => !$(t[1]).hidden) || e.ctrlKey || e.metaKey || e.altKey) return;
  const dx = (e.code === 'ArrowRight') - (e.code === 'ArrowLeft'),
    dy = (e.code === 'ArrowDown') - (e.code === 'ArrowUp');
  if (dx) {
    select((pick + dx + VEHICLES.length) % VEHICLES.length);
    e.preventDefault();
  }
  if (dy) {
    const q = $('from');
    q.selectedIndex = (q.selectedIndex + dy + q.length) % q.length;
    q.onchange({ target: q });
    stops();
    e.preventDefault();
  }
  if (e.code === 'Enter' && !e.repeat && document.activeElement === document.body && !$('go').hidden)
    $('drive').click();
});
for (const [b, p] of TABS) $(b).onclick = () => tab($(p).hidden ? p : '');
function tab(p) {
  if (p === 'opts') chips();
  $('start').classList.remove('open');
  stops();
  for (const [b, q] of TABS) {
    $(q).hidden = q !== p;
    $(b).setAttribute('aria-expanded', q === p);
  }
}
$('view').addEventListener('pointerdown', () => tab(''));
addEventListener('keydown', e => {
  if (e.code === 'Escape' && mode === 'menu') tab('');
});
VEHICLES.forEach((v, i) => {
  const b = document.createElement('button');
  b.innerHTML = `<img src="assets/img/${v.id}.jpg" alt="" draggable="false"><b class="road${v.name.length > 11 ? ' long' : ''}">${v.name}</b><small>${Math.round(v.top * 3.6)} km/h</small>`;
  b.title = v.note;
  b.onclick = () => mode !== 'load' && select(i);
  b.setAttribute('aria-pressed', i === pick);
  $('cars').append(b);
});
card(VEHICLES[pick]);
for (const k in TIMES) $('time').add(new Option(TIMES[k].name, k));
$('time').onchange = e => {
  time = e.target.value;
  store.set('time', time);
  applyTime();
  e.target.blur();
};
$('from').value = L.SPAWNS[store.get('from')] ? store.get('from') : 'random';
$('from').onchange = e => {
  store.set('from', e.target.value);
  e.target.blur();
};
$('dens').value = dens;
$('cops').value = cops;
$('dens').onchange = e => {
  dens = e.target.value;
  store.set('dens', dens);
  traffic?.size(+dens);
  traffic?.reset(player.x, player.z);
  e.target.blur();
};
$('cops').onchange = e => {
  cops = e.target.value;
  store.set('cops', cops);
  e.target.blur();
};
stops();
$('gfx').onchange = e => {
  tier = e.target.value;
  store.set('gfx', tier);
  applyTier();
  slow = 0;
  e.target.blur();
};

async function start(explore, again) {
  if (busy) return;
  if (!explore && !again) {
    const v = $('from').value,
      far = ['bridge', 'chroy', 'garden'];
    const k = v === 'random' ? far[(Math.random() * 3) | 0] : v;
    if (k !== 'near' && !restDone) {
      busy = true;
      $('go').hidden = true;
      $('load').hidden = false;
      await rest;
      busy = false;
      $('go').hidden = false;
      $('load').hidden = true;
      if (mode !== 'menu') return;
    }
    plan(k);
  }
  mode = explore ? 'explore' : 'drive';
  clock = 0;
  steps = 0;
  seen.clear();
  tab('');
  $('menu').hidden = true;
  $('sheet').hidden = true;
  $('hud').hidden = false;
  $('done').style.transform = 'scaleX(0)';
  inert(false);
  if (explore) player.place(6.3, 95, Math.PI - 0.24);
  else {
    const s = spawn === 'near' ? 250 : spawn === 'chroy' ? 12 : spawn === 'bridge' ? 8 : 55,
      q = ROUTE.at(s, laneOff(s));
    prog = s;
    player.place(q.x, q.z, q.heading);
  }
  endFly();
  player.bumps = 0;
  failing = 0;
  pips();
  reds = 0;
  saved = passes = wheelies = passBumps = 0;
  noPass();
  $('bonus').classList.remove('on');
  police.reset(cops, player);
  $('cop').hidden = true;
  signals.t = 0;
  traffic.pass = false;
  traffic.reset(player.x, player.z);
  goal.visible = !explore;
  cpos.set(0, 0, 0);
  fx.first = true;
  sound.start(player.spec);
  toast(
    explore ? 'Explore the campus' : 'Class starts soon',
    explore
      ? 'Find all six places'
      : 'From ' + L.SPAWNS[spawn].name + '. Pass others closely at speed to win back time.',
  );
  document.activeElement?.blur();
}
function menu() {
  endFly();
  mode = 'menu';
  failing = 0;
  police.reset('off');
  sound.siren(false);
  $('menu').hidden = false;
  $('hud').hidden = true;
  $('sheet').hidden = true;
  goal.visible = chev.visible = false;
  select(pick);
  traffic.pass = true;
  traffic.reset(player.x, player.z);
  fx.first = true;
  sound.update(player, false);
}
function inert(on) {
  $('hud').inert = on;
}
// Result cards: text for screen readers and as a fallback, plus an illustrated poster that can be saved or copied
let art = null,
  want = null,
  saver = null;
const kinds = { fly: 'flight', win: 'arrived', fail: 'missed-class', ticket: 'ticket' };
function sheet(t, p, stats, b, fn, a) {
  $('sheet').hidden = false;
  $('sheet').classList.remove('art');
  $('sh').textContent = t;
  $('sp').textContent = p;
  $('stats').innerHTML = stats.map(([a, c]) => `<div><b>${c}</b>${a}</div>`).join('');
  $('stats').hidden = !stats.length;
  $('s1').textContent = b;
  $('s1').onclick = fn;
  $('s1').focus();
  inert(true);
  $('note').textContent = '';
  $('copy').textContent = 'Copy photo';
  $('save').textContent = 'Save photo';
  art = want = null;
  if (a) {
    want = {
      kind: a.kind,
      title: t,
      d: {
        id: player.spec.id,
        car: player.spec.name,
        kh: { fly: 'ហោះហើរ', win: 'ដល់សាលាហើយ', fail: 'យឺតរៀនហើយ', ticket: 'លិខិតពិន័យ' }[a.kind],
        line: p,
        stats,
        ...a,
      },
    };
    if (a.img) makeCard();
  }
}
function snap(at) {
  const s = renderer.domElement,
    W = s.width,
    H = s.height,
    c = document.createElement('canvas');
  c.width = 760;
  c.height = 610;
  let w = Math.min(W, H * 1.246),
    x = 0.5,
    y = 0.5;
  if (at) {
    w *= W > H ? 0.55 : 0.8;
    x = (at.x + 1) / 2;
    y = (1 - at.y) / 2;
  }
  const h = w / 1.246;
  c.getContext('2d').drawImage(
    s,
    Math.max(0, Math.min(W - w, x * W - w / 2)),
    Math.max(0, Math.min(H - h, y * H - h / 2)),
    w,
    h,
    0,
    0,
    760,
    610,
  );
  return c;
}
function makeCard() {
  const w = want;
  want = null;
  try {
    const c = poster(w.kind, w.d),
      me = (art = { name: `daily-commute-${kinds[w.kind]}${w.d.m ? '-' + Math.round(w.d.m) + 'm' : ''}.png` });
    c.toBlob(b => {
      if (art !== me || !b) return;
      me.blob = b;
      const im = $('poster');
      if (im.src) URL.revokeObjectURL(im.src);
      im.onload = () => {
        if (art === me) $('sheet').classList.add('art');
      };
      im.alt = `${w.title}. ${w.d.line}`;
      im.src = URL.createObjectURL(b);
    }, 'image/png');
  } catch (e) {
    console.error(e);
  }
}
$('save').onclick = async () => {
  if (!art?.blob || !saver) return;
  try {
    await saver.save({ filename: art.name, data: art.blob });
    $('save').textContent = 'Saved';
  } catch {
    $('note').textContent = touch
      ? 'Not saved. Press and hold the picture to save it instead.'
      : 'Not saved. Right-click the picture and choose Save image instead.';
  }
};
$('copy').onclick = async () => {
  if (!art?.blob) return;
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': art.blob })]);
    $('copy').textContent = 'Copied';
    $('note').textContent = 'Now paste it into Telegram, Messenger or a post.';
  } catch {
    $('note').textContent = touch
      ? 'Press and hold the picture, then choose Share or Copy.'
      : 'Right-click the picture and choose Copy image.';
  }
};
(async () => {
  try {
    saver = (await window.claude?.use?.('downloads')) || null;
  } catch {}
  $('save').hidden = !saver;
})();
let before;
function pause() {
  if (mode !== 'drive' && mode !== 'explore') return;
  before = mode;
  mode = 'pause';
  sound.siren(false);
  sound.update(player, false);
  sound.horn(false);
  sheet('Paused', 'Your drive is waiting.', [], 'Continue', resume);
}
function resume() {
  inert(false);
  mode = before;
  $('sheet').hidden = true;
  $('sheet').hidden = true;
  last = 0;
}
$('drive').onclick = () => start(false);
$('explore').onclick = () => start(true);
$('s2').onclick = menu;
$('pause').onclick = pause;
$('resc').onclick = () => {
  if (mode === 'drive' || mode === 'explore') rescue();
};
$('cam').onclick = () => {
  camMode = (camMode + 1) % 3;
  cpos.set(0, 0, 0);
};
function dial(v) {
  const k = Math.round(Math.abs(v) * 3.6);
  if (k === dial.k) return;
  dial.k = k;
  $('kmh').textContent = k;
  $('arc').setAttribute('stroke-dasharray', `${Math.min(75, (k / 140) * 75).toFixed(1)} 100`);
}
function wave() {
  $('wave').style.display = sound.muted ? 'none' : '';
}
$('snd').onclick = () => {
  sound.mute(!sound.muted);
  store.set('mute', sound.muted ? '1' : '0');
  wave();
};
let tt;
function toast(a, b = '') {
  const e = $('toast');
  e.textContent = a;
  if (b) {
    const s = document.createElement('small');
    s.textContent = b;
    e.append(s);
  }
  e.classList.add('on');
  clearTimeout(tt);
  tt = setTimeout(() => e.classList.remove('on'), 3200);
}
let reds = 0;
function copEvent(k, a, b) {
  if (k === 'red') {
    reds++;
    toast('You ran a red light', 'Maybe nobody saw that');
  }
  if (k === 'start') {
    sound.siren(true);
    $('cop').firstElementChild.textContent = 'Police: ' + a.toLowerCase();
  }
  if (k === 'lost') {
    sound.siren(false);
    toast('You lost the police', 'Drive carefully now');
  }
  if (k === 'ticket') {
    sound.siren(false);
    before = mode;
    mode = 'pause';
    $('cop').hidden = true;
    clock += 20;
    for (const q in key) key[q] = 0;
    sheet(
      'Traffic ticket',
      `${a}. The officer writes you a ticket and you lose 20 seconds.`,
      [
        ['Time lost', '+0:20'],
        ['Tickets', police.fines.length],
        ['Red lights run', reds],
        ['Crashes', player.bumps + ' of ' + LIVES],
      ],
      'Drive on',
      resume,
      { kind: 'ticket', why: a, limit: limitAt(player.x, player.z) },
    );
  }
}
function copHud() {
  const c = police.chase,
    k = Math.abs(player.v) * 3.6,
    l = limitAt(player.x, player.z);
  $('limit').textContent = l;
  $('speed').classList.toggle('over', k > l + 5);
  $('cop').hidden = !c;
  if (c) {
    sound.siren(true);
    sound.sirenAt(c.d || 40);
    $('copd').textContent = c.stopped > 0 ? 'Stay there…' : `Pull over and stop (${Math.round(c.d || 0)} m behind)`;
  }
}
const fmt = t => `${(t / 60) | 0}:${String((t % 60) | 0).padStart(2, '0')}`;
const LIVES = 3;
let failing = 0;
function pips() {
  $('pips').hidden = mode === 'explore';
  const n = Math.min(LIVES, player.bumps);
  $('pips').setAttribute('aria-label', `${n} of ${LIVES} crashes`);
  [...$('pips').children].forEach((e, i) => e.classList.toggle('on', i < n));
}
function crash(k, x, z) {
  sound.thud(k);
  shake = 0.5 + k;
  const y = L.elev(x, z) + 0.6;
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * 6.28,
      v = 1 + Math.random() * 3;
    dust.puff(
      x,
      y,
      z,
      Math.cos(a) * v,
      Math.sin(a) * v,
      i % 2 ? 0.12 : 0.5,
      i % 2 ? 1 : 0.45,
      i % 2 ? [2.4, 1.2, 0.3] : [0.5, 0.5, 0.5],
    );
  }
  const f = $('flash');
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
  const thrown = eject();
  if (mode !== 'drive') return;
  pips();
  if (thrown) return;
  const n = LIVES - player.bumps;
  if (n > 0) toast(`Crash ${player.bumps} of ${LIVES}`, n === 1 ? 'One more and you fail' : 'Two left');
  else if (!failing) {
    failing = 1.3;
    toast('Wrecked');
  }
}
// ---- rider thrown off a bike ----
const EJECT = 40 / 3.6;
let fly = null;
function eject() {
  const p = player,
    m = p.model,
    v = p.hitV || 0;
  if (!p.spec.lean || (v < EJECT && !p.loop) || fly || !m.riderNode || (mode !== 'drive' && mode !== 'explore'))
    return false;
  m.riderNode.visible = true;
  m.group.updateMatrixWorld(true);
  if (!m.doll) {
    m.doll = new Ragdoll(m.riderStill);
    scene.add(m.doll.group);
  }
  const s = Math.sin(p.hitH),
    c = Math.cos(p.hitH),
    out = v * (p.loop ? 0.72 : 0.92);
  m.doll.launch(m.riderNode.matrixWorld, s * out, p.loop ? 1.4 : 2.6 + v * 0.24, c * out, world, m.rig.P);
  m.riderNode.visible = false;
  fly = { doll: m.doll, v, t: 0, wait: 0, side: Math.random() < 0.5 ? 1 : -1, fall: 0, h: p.hitH, thud: false };
  for (const q in key) key[q] = 0;
  sound.siren(false);
  $('cop').hidden = true;
  $('toast').classList.remove('on');
  $('fly').hidden = false;
  chev.visible = false;
  cpos.set(0, 0, 0);
  return true;
}
const slowmo = () => (fly && fly.t < 1.1 ? 0.4 : 1);
// ---- close passes: overtake or meet another vehicle within a metre at speed and win back time ----
const CLOSE = 45 / 3.6;
let near = new Map(),
  streak = 0,
  streakT = 0,
  saved = 0,
  passes = 0,
  passBumps = 0;
function noPass() {
  near.clear();
  streak = 0;
  streakT = 0;
}
function closePass(dt) {
  const p = player,
    sh = Math.sin(p.h),
    ch = Math.cos(p.h),
    hw = p.spec.lean ? 0.27 : p.model.size.w / 2 - 0.04,
    hl = p.model.size.l / 2 - hw;
  if ((streakT -= dt) <= 0) streak = 0;
  if (p.bumps !== passBumps) {
    passBumps = p.bumps;
    noPass();
  }
  for (const t of traffic.list) {
    const dx = t.x - p.x,
      dz = t.z - p.z;
    if (t.hide || t.ghost > 0 || Math.abs(dx) + Math.abs(dz) > 26) {
      near.delete(t);
      continue;
    }
    const ahead = dx * sh + dz * ch,
      L2 = p.model.size.l / 2,
      [bw, z0, z1] = t.box;
    let n = near.get(t);
    if (!n) {
      if (ahead > L2 + 1) near.set(t, (n = { gap: 9, v: 0, done: false }));
      else continue;
    }
    if (n.done) continue;
    const ts = Math.sin(t.h),
      tc = Math.cos(t.h);
    for (const o of [-hl, 0, hl]) {
      const ex = p.x + sh * o - t.x,
        ez = p.z + ch * o - t.z,
        lx = Math.abs(ex * tc - ez * ts) - bw,
        lz = ex * ts + ez * tc,
        oz = Math.max(z0 - lz, lz - z1, 0);
      if (oz > 0) continue;
      const gap = lx - hw;
      if (gap < n.gap) {
        n.gap = Math.max(0, gap);
        n.v = p.v;
      }
    } // only the sideways gap while alongside
    if (ahead < -(L2 + t.len / 2) * 0.8) {
      n.done = true;
      if (n.gap < 1 && n.v >= CLOSE && p.v > 5) {
        streak = streakT > 0 ? streak + 1 : 1;
        streakT = 5;
        const sec = Math.min(
            5,
            (n.gap < 0.3 ? 3 : n.gap < 0.6 ? 2 : 1) + (n.v > 70 / 3.6 ? 1 : 0) + Math.min(2, streak - 1),
          ),
          won = Math.min(sec, clock);
        clock -= won;
        saved += won;
        passes++;
        const b = $('bonus');
        b.innerHTML = `<b>−${sec} s</b><span>${n.gap < 0.3 ? 'Whisker close' : n.gap < 0.6 ? 'Very close' : 'Close pass'}, ${Math.round(n.gap * 100)} cm${streak > 1 ? `<br>${streak} in a row` : ''}</span>`;
        b.classList.remove('on');
        $('clockbox').classList.remove('won');
        void b.offsetWidth;
        b.classList.add('on');
        $('clockbox').classList.add('won');
        sound.whoosh(streak);
      }
    }
  }
}
// a wheelie of 1.5 s or more, brought down without a crash, wins back time in the same way
function landed(t, d, top, hard) {
  sound.thud(0.1 + hard * 0.35);
  shake = Math.max(shake, hard * 0.22);
  if ((mode !== 'drive' && mode !== 'explore') || t < 1.5) return;
  const sec = mode === 'drive' ? Math.min(5, Math.floor(t / 1.5)) : 0,
    won = Math.min(sec, clock);
  clock -= won;
  saved += won;
  wheelies++;
  const best = +store.get('wheelie') || 0,
    rec = d > best;
  if (rec) store.set('wheelie', d);
  prize(
    sec ? `−${sec} s` : `${Math.round(d)} m`,
    `Wheelie, ${sec ? Math.round(d) + ' m, ' : ''}${t.toFixed(1)} s${rec ? '<br>Your longest yet' : ''}`,
    sec > 0,
  );
  sound.whoosh(1 + sec / 2);
}
function prize(big, small, tick) {
  const b = $('bonus');
  b.innerHTML = `<b>${big}</b><span>${small}</span>`;
  b.classList.remove('on');
  $('clockbox').classList.remove('won');
  void b.offsetWidth;
  b.classList.add('on');
  if (tick) $('clockbox').classList.add('won');
}
let wheelies = 0;
const NONE = { gas: 0, brake: 0, steer: 0, hand: true };
function flyStep(dt) {
  const f = fly,
    p = player,
    d = f.doll;
  chev.visible = false;
  dial(p.v);
  $('speed').classList.remove('over');
  f.t += dt / slowmo();
  d.step(dt);
  p.hitCool = 1;
  p.step(dt, NONE, []);
  f.fall += (1.42 - f.fall) * Math.min(1, dt * 5);
  p.model.group.rotation.z = f.side * f.fall;
  p.model.group.position.y += (0.16 * f.fall) / 1.42;
  if (d.landed && !f.thud) {
    f.thud = true;
    sound.thud(0.5);
    shake = 0.4;
    for (let i = 0; i < 8; i++)
      dust.puff(
        d.pos.x,
        d.pos.y,
        d.pos.z,
        Math.random() * 3 - 1.5,
        Math.random() * 3 - 1.5,
        0.5,
        0.4,
        [0.66, 0.57, 0.43],
      );
  }
  $('flym').textContent = d.dist.toFixed(1);
  if (d.done && (f.wait += dt) > 0.7) flyCard();
}
function endFly() {
  if (!fly) return;
  fly.doll.group.visible = false;
  player.model.riderNode.visible = true;
  fly = null;
  $('fly').hidden = true;
}
function flyCard() {
  const f = fly,
    d = f.doll,
    m = d.dist,
    was = +store.get('fly') || 0,
    rec = m > was;
  if (rec) store.set('fly', m);
  before = mode;
  const over = mode === 'drive' && player.bumps >= LIVES;
  mode = 'pause';
  sound.update(player, false);
  $('fly').hidden = true;
  const n = m / 3.1,
    like =
      m < 6
        ? 'Barely left the bike.'
        : n < 5
          ? `That is ${n.toFixed(1)} tuk-tuks parked end to end.`
          : m < 50
            ? `That is ${Math.round(n)} tuk-tuks parked end to end, or the length of ${(m / 28).toFixed(1)} basketball courts.`
            : `That is further than the Innovation Center is wide.`;
  sheet(
    `You flew ${m.toFixed(1)} m`,
    (rec && was ? 'New record! ' : '') + like + (over ? ' That was crash three.' : ''),
    [
      ['Highest point', d.top.toFixed(1) + ' m'],
      ['Air time', d.air.toFixed(1) + ' s'],
      ['Speed at crash', Math.round(f.v * 3.6) + ' km/h'],
      ['Best flight', Math.max(was, m).toFixed(1) + ' m'],
      ...(before === 'drive' ? [['Crashes', player.bumps + ' of ' + LIVES]] : []),
    ],
    over ? 'See result' : 'Get back on',
    () => {
      const im = f.img;
      endFly();
      if (over) {
        fail(im);
        return;
      }
      resume();
      police.end();
      rescue();
    },
    { kind: 'fly', m, record: rec, img: f.img },
  );
}
function fail(img) {
  const tickets = police.fines.length;
  failing = 0;
  mode = 'done';
  police.reset('off');
  $('cop').hidden = true;
  sound.siren(false);
  sound.horn(false);
  sound.update(player, false);
  goal.visible = chev.visible = false;
  for (const q in key) key[q] = 0;
  const left = ROUTE.length - prog;
  sheet(
    'You missed class',
    `Three crashes and the ${player.spec.name} is wrecked, ${left > 1000 ? (left / 1000).toFixed(1) + ' km' : Math.round(left) + ' m'} from campus.`,
    [
      ['Time', fmt(clock)],
      ['Tickets', tickets],
      saved ? ['Time won back', `−${Math.round(saved)} s`] : ['Red lights run', reds],
      ['Still to go', left > 1000 ? (left / 1000).toFixed(1) + ' km' : Math.round(left) + ' m'],
    ],
    'Try again',
    () => {
      mode = 'menu';
      start(false, true);
    },
    { kind: 'fail', img },
  );
}
function finish() {
  if (police.chase || failing) return;
  mode = 'done';
  sound.siren(false);
  sound.update(player, false);
  sound.chime();
  goal.visible = chev.visible = false;
  const best = +store.get('best-' + spawn + player.spec.id) || 1e9;
  if (clock < best) store.set('best-' + spawn + player.spec.id, clock);
  sheet(
    'You made it to class',
    player.bumps
      ? `Parked behind the Innovation Center in the ${player.spec.name}.`
      : 'Parked without a single crash. Lok Kru would be proud.',
    [
      ['Time', fmt(clock)],
      ['Crashes', player.bumps + ' of ' + LIVES],
      ['Best', fmt(Math.min(best, clock))],
      ['Tickets', police.fines.length],
      saved ? ['Time won back', `−${Math.round(saved)} s`] : ['Red lights run', reds],
    ],
    'Explore campus',
    () => {
      mode = 'explore';
      $('sheet').hidden = true;
      inert(false);
      pips();
      seen.clear();
      toast('Explore the campus', 'Find all six places');
    },
    { kind: 'win' },
  );
}
function rescue() {
  if (fly) return;
  noPass();
  if (mode === 'explore' && Math.hypot(player.x - 5, player.z) < 200) {
    player.place(6.3, 95, Math.PI - 0.24);
  } else {
    const s = Math.max(prog, 6),
      q = ROUTE.at(s, laneOff(s));
    player.place(q.x, q.z, q.heading);
  }
  cpos.set(0, 0, 0);
  fx.first = true;
}

const KEYS = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'gas',
  KeyW: 'gas',
  ArrowDown: 'brake',
  KeyS: 'brake',
  Space: 'hand',
  KeyE: 'lift',
};
addEventListener('keydown', e => {
  const play = mode === 'drive' || mode === 'explore';
  if (KEYS[e.code] && play) {
    key[KEYS[e.code]] = 1;
    e.preventDefault();
  }
  if (e.repeat) return;
  if (e.code === 'Escape') mode === 'pause' ? resume() : pause();
  if (!play) return;
  if (e.code === 'KeyC') $('cam').click();
  if (e.code === 'KeyR') rescue();
  if (e.code === 'KeyH') sound.horn(true);
});
addEventListener('keyup', e => {
  if (KEYS[e.code]) key[KEYS[e.code]] = 0;
  if (e.code === 'KeyH') sound.horn(false);
});
addEventListener('blur', () => {
  for (const k in key) key[k] = 0;
  pause();
});
document.addEventListener('visibilitychange', () => document.hidden && pause());
for (const b of $('touch').querySelectorAll('button')) {
  const k = b.dataset.k,
    f = v => e => {
      e.preventDefault();
      key[k] = v;
      b.classList.toggle('on', !!v);
    };
  b.addEventListener('pointerdown', e => {
    f(1)(e);
    try {
      b.setPointerCapture(e.pointerId);
    } catch {}
  });
  b.addEventListener('pointerup', f(0));
  b.addEventListener('pointercancel', f(0));
}
addEventListener('contextmenu', e => {
  if (e.target.id !== 'poster') e.preventDefault();
});

// ---- minimap ----
const MS = 0.36,
  mapImg = (() => {
    const ox = -500,
      oy = -560,
      w = 3300,
      h = 7960,
      c = document.createElement('canvas');
    c.width = w * MS;
    c.height = h * MS;
    const g = c.getContext('2d');
    g.scale(MS, MS);
    g.translate(-ox, -oy);
    g.fillStyle = '#c8d3b4';
    g.fillRect(ox, oy, w, h);
    const poly = (p, f) => {
        g.beginPath();
        p.forEach(q => g.lineTo(q[0], -q[1]));
        g.closePath();
        g.fillStyle = f;
        g.fill();
      },
      line = (p, w, s) => {
        g.beginPath();
        p.forEach(q => g.lineTo(q[0], -q[1]));
        g.lineWidth = w;
        g.strokeStyle = s;
        g.lineJoin = g.lineCap = 'round';
        g.stroke();
      };
    poly(L.RIVER_E, '#a9c4d6');
    poly(L.RIVER_W, '#a9c4d6');
    poly(L.WALL[0], '#e9e4d4');
    poly(L.GROVE, '#8fae6c');
    poly(L.LAWN, '#a9c97e');
    line(L.LANE, 9, '#fff');
    for (const r of L.CAMPUS_ROADS) line(r.pts, r.w, '#fff');
    for (const [p, w] of L.STUBS) line(p, w, '#fff');
    for (const p of [L.NBF, L.SBF, L.WE, L.EW, L.C_ROAD]) line(p, 13, '#fff');
    line(L.UTURN, 12, '#fff');
    for (const q of [L.RING_W, L.RING_S]) {
      g.beginPath();
      g.arc(q.at[0], -q.at[1], q.r, 0, 7);
      g.lineWidth = q.w;
      g.strokeStyle = '#fff';
      g.stroke();
    }
    for (const b of Object.values(L.B)) {
      g.save();
      g.translate(b.at[0], -b.at[1]);
      g.rotate(-b.rot);
      g.fillStyle = '#1746a2';
      g.fillRect(-b.w / 2, -b.d / 2, b.w, b.d);
      g.restore();
    }
    return { c, ox, oy, w, h };
  })();
const mg = $('map').getContext('2d');
function drawMap() {
  const s = mode === 'explore' || Math.hypot(player.x, player.z) < 230 ? 1.5 : 0.62;
  mg.save();
  mg.clearRect(0, 0, 336, 336);
  mg.fillStyle = '#c8d3b4';
  mg.fillRect(0, 0, 336, 336);
  mg.translate(168, 200);
  mg.rotate(player.h - Math.PI);
  mg.scale(s, s);
  mg.translate(-player.x, -player.z);
  mg.imageSmoothingQuality = 'high';
  {
    const R = 250 / s,
      x0 = player.x - R - mapImg.ox,
      y0 = player.z - R - mapImg.oy;
    mg.drawImage(mapImg.c, x0 * MS, y0 * MS, 2 * R * MS, 2 * R * MS, player.x - R, player.z - R, 2 * R, 2 * R);
  }
  if (mode === 'drive') {
    const a = prog;
    mg.beginPath();
    for (let d = 0; d <= 380; d += 8) {
      const q = ROUTE.at(a + d);
      mg.lineTo(q.x, q.z);
    }
    mg.lineWidth = 7 / s;
    mg.strokeStyle = '#2f7bff';
    mg.lineJoin = 'round';
    mg.stroke();
  }
  mg.fillStyle = '#d8322a';
  for (const p of PLACES)
    if (mode === 'explore' && !seen.has(p)) {
      mg.beginPath();
      mg.arc(p[0][0], -p[0][1], 6 / s, 0, 7);
      mg.fill();
    }
  mg.restore();
  mg.save();
  mg.translate(168, 200);
  mg.fillStyle = '#d8322a';
  mg.strokeStyle = '#fff';
  mg.lineWidth = 4;
  mg.beginPath();
  mg.moveTo(0, -16);
  mg.lineTo(12, 13);
  mg.lineTo(0, 7);
  mg.lineTo(-12, 13);
  mg.closePath();
  mg.stroke();
  mg.fill();
  mg.restore();
}

const laneOff = s => {
  if (s > S_TURN - 40) return 0;
  const q = ROUTE.at(s);
  return roads.nb.nearest(q.x, q.z).d < 1 ? 3 : 0;
};
const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  ONE = new THREE.Vector3(1, 1, 1);
function guide(t) {
  const n = onRoute(player.x, player.z),
    S = ROUTE.length;
  chev.visible = mode === 'drive';
  if (mode !== 'drive') return;
  const s0 = Math.ceil((n.s + 7) / 9) * 9;
  for (let i = 0; i < 12; i++) {
    const s = Math.min(S - 3, s0 + i * 9),
      q = ROUTE.at(s, laneOff(s));
    const k = 0.75 + 0.25 * Math.sin(t * 5 - i * 0.8);
    M4.compose(tmp.set(q.x, 0.08 + L.elev(q.x, q.z), q.z), Q.setFromAxisAngle(UP, q.heading), ONE.setScalar(k * 1.3));
    chev.setMatrixAt(i, M4);
  }
  ONE.setScalar(1);
  chev.instanceMatrix.needsUpdate = true;
  while (steps < STEPS.length - 1 && n.s > STEPS[steps][0]) steps++;
  const [s, ic, txt] = STEPS[steps],
    d = Math.max(0, s - n.s);
  $('arrow').setAttribute('d', d > 260 ? ICON.up : ICON[ic]);
  $('dist').textContent =
    n.d > 40 ? 'Off route' : d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m';
  $('step').textContent = n.d > 40 ? (touch ? 'Tap the arrow button to return' : 'Press R to return to the road') : txt;
  const p = L.PARK,
    dx = player.x - p.at[0],
    dz = player.z + p.at[1],
    c = Math.cos(p.rot),
    si = Math.sin(p.rot);
  if (Math.abs(dx * c - dz * si) < p.w / 2 && Math.abs(dx * si + dz * c) < p.d / 2 && Math.abs(player.v) < 1) finish();
}
function places() {
  for (const p of PLACES)
    if (!seen.has(p) && Math.hypot(player.x - p[0][0], player.z + p[0][1]) < p[1]) {
      seen.add(p);
      toast(p[2], p[3]);
      if (mode === 'explore') sound.chime();
    }
  if (mode === 'explore') {
    let b,
      bd = 1e9;
    for (const p of PLACES)
      if (!seen.has(p)) {
        const d = Math.hypot(player.x - p[0][0], player.z + p[0][1]);
        if (d < bd) ((bd = d), (b = p));
      }
    $('arrow').setAttribute('d', b ? ICON.up : ICON.park);
    $('dist').textContent = `${seen.size} of ${PLACES.length} places`;
    $('step').textContent = b
      ? `Nearest: ${b[2]}, ${Math.round(bd / 5) * 5} m`
      : 'You found them all. Drive anywhere you like.';
  }
}

function cameraStep(dt, t) {
  const p = player,
    m = p.model;
  if (mode === 'menu' || mode === 'load') {
    const M = $('menu').classList,
      tall = M.contains('tall'),
      bike = p.spec.lean,
      W = innerWidth,
      H = innerHeight,
      d =
        (bike ? 3.55 : p.spec.id === 'hatch' ? 7.6 : 6.3) *
        (tall ? (M.contains('squat') ? 1.75 : 2.3) : M.contains('short') ? 1.25 : 1),
      h = p.h + (bike ? 0.55 : 0.5) + Math.sin(t * 0.13) * 0.1,
      y = L.elev(p.x, p.z);
    look.set(p.x, y + 0.84, p.z);
    camera.position.set(
      p.x + Math.sin(h) * d,
      y + (bike ? 0.8 : 1.15) + Math.sin(t * 0.21) * 0.06,
      p.z + Math.cos(h) * d,
    );
    camera.fov = 42;
    camera.setViewOffset(
      W,
      H,
      tall ? 0 : -W * (M.contains('short') ? 0.1 : bike ? 0.185 : 0.12),
      H * (tall ? 0.15 : 0.02),
      W,
      H,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.updateProjectionMatrix();
    return;
  }
  if (camera.view) camera.clearViewOffset();
  if (fly) {
    const d = fly.doll.pos,
      a = fly.h + fly.side * (1.9 - Math.min(1, fly.t * 0.22)),
      r = 5.2 + Math.min(2.5, fly.t * 0.8),
      e = L.elev(d.x, d.z);
    let cx = d.x + Math.sin(a) * r,
      cz = d.z + Math.cos(a) * r;
    for (let k = 2; k <= 6; k++) {
      const f = k / 6;
      if (world.blocked(d.x + (cx - d.x) * f, d.z + (cz - d.z) * f)) {
        cx = d.x + (cx - d.x) * Math.max(0.3, f - 0.2);
        cz = d.z + (cz - d.z) * Math.max(0.3, f - 0.2);
        break;
      }
    }
    tmp.set(cx, Math.max(e + 1.1, d.y * 0.55 + 1.1), cz);
    if (!cpos.y) {
      cpos.copy(tmp);
      look.copy(d);
      fx.first = true;
    }
    cpos.lerp(tmp, 1 - Math.exp(-dt * 9));
    look.lerp(d, 1 - Math.exp(-dt * 16));
    camera.position.copy(cpos);
    shake *= Math.exp(-5 * dt);
    camera.position.y += Math.sin(t * 47) * shake * 0.12;
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov += (52 - camera.fov) * Math.min(1, dt * 5);
    camera.updateProjectionMatrix();
    return;
  }
  const av = Math.abs(p.v),
    [cd, ch] = p.spec.cam;
  let fov = 58 + Math.min(14, av * 0.42);
  m.riderNode && !fly && (m.riderNode.visible = camMode !== 2);
  if (camMode === 2) {
    tmp.set(...m.eye).applyMatrix4(m.group.matrixWorld);
    camera.position.copy(tmp);
    look.set(
      p.x + Math.sin(p.h + (p.spec.lean ? p.phi * 0.22 : p.steer * 0.25)) * 20,
      tmp.y - 0.9,
      p.z + Math.cos(p.h + (p.spec.lean ? p.phi * 0.22 : p.steer * 0.25)) * 20,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.rotateZ(p.spec.lean ? p.roll * -0.5 : 0);
    fov = 66;
  } else {
    const D = camMode ? cd * 1.75 : cd,
      H = camMode ? ch * 1.6 : ch,
      back = p.v < -1.2 ? -1 : 1,
      view = p.h - (p.wh || 0) * 0.42,
      sx = Math.sin(view) * back,
      cz = Math.cos(view) * back;
    const E = L.elev(p.x, p.z),
      bx = p.x - sx * (D + av * 0.05),
      bz = p.z - cz * (D + av * 0.05);
    tmp.set(bx, H + (E ? Math.max(E, L.elev(bx, bz)) : 0), bz);
    for (let k = 1; k <= 8; k++) {
      const f = k / 8;
      if (world.blocked(p.x + (tmp.x - p.x) * f, p.z + (tmp.z - p.z) * f)) {
        const g = Math.max(0.25, f - 0.16);
        tmp.x = p.x + (tmp.x - p.x) * g;
        tmp.z = p.z + (tmp.z - p.z) * g;
        break;
      }
    }
    if (!cpos.y) {
      cpos.copy(tmp);
      look.set(p.x + sx * 5, 1 + E, p.z + cz * 5);
    }
    const k = 1 - Math.exp(-dt * 6.5);
    cpos.x += p.v * Math.sin(p.h) * dt * 0.72;
    cpos.z += p.v * Math.cos(p.h) * dt * 0.72;
    cpos.lerp(tmp, k);
    tmp.set(p.x + sx * (4 + av * 0.12), 1.05 + L.elev(p.x + sx * 4, p.z + cz * 4), p.z + cz * (4 + av * 0.12));
    look.x += p.v * Math.sin(p.h) * dt * 0.8;
    look.z += p.v * Math.cos(p.h) * dt * 0.8;
    look.lerp(tmp, 1 - Math.exp(-dt * 9));
    camera.position.copy(cpos);
    shake *= Math.exp(-5 * dt);
    camera.position.y += Math.sin(t * 47) * shake * 0.14;
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (p.spec.lean) camera.rotateZ(p.roll * -0.13);
  }
  camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();
}

const ctx = {
    x: 0,
    z: 0,
    camera,
    pop: (k, x, z) => sound.pop(k, Math.hypot(x - camera.position.x, z - camera.position.z)),
  },
  ZONES = [
    [8, 12, 20],
    [-3, 5, 18],
    [45, 92, 16],
    [-10, -28, 14],
  ];
function step(dt, t) {
  if (!player) return;
  dt *= slowmo();
  const play = mode === 'drive' || mode === 'explore';
  if (play && fly) {
    clock += dt;
    flyStep(dt);
  } else if (play) {
    clock += dt;
    inp.gas = key.gas;
    inp.brake = key.brake;
    inp.hand = !!key.hand;
    inp.lift = key.lift;
    inp.steer = key.left - key.right;
    if (failing) {
      inp.gas = inp.brake = inp.steer = inp.lift = 0;
      inp.hand = true;
    }
    player.extra = police.solids();
    const n = Math.ceil(dt / 0.017);
    for (let i = 0; i < n; i++) player.step(dt / n, inp, traffic.list);
    if (
      Math.abs(player.v) > 3 &&
      Math.random() < Math.min(0.55, Math.abs(player.v) * 0.05) &&
      !TIMES[time].wet &&
      onGravel(player.x, player.z)
    ) {
      const s = Math.random() - 0.5,
        b = player.model.size.l * 0.45;
      dust.puff(
        player.x - Math.sin(player.h) * b + s * 0.5,
        0.1,
        player.z - Math.cos(player.h) * b + s * 0.5,
        Math.sin(player.h) * player.v * 0.2 + s,
        Math.cos(player.h) * player.v * 0.2 - s,
        0.4,
        0.2,
        [0.68, 0.64, 0.56],
      );
    }
    if (
      (!player.road && Math.abs(player.v) > 2) ||
      ((player.spec.lean ? player.skid > 0.5 : player.braking) && Math.abs(player.v) > (player.spec.lean ? 3 : 9))
    )
      for (let i = 0; i < 2; i++) {
        const s = Math.random() - 0.5,
          b = player.model.size.l * 0.45;
        dust.puff(
          player.x - Math.sin(player.h) * b + s,
          0.15 + L.elev(player.x, player.z),
          player.z - Math.cos(player.h) * b + s,
          Math.sin(player.h) * player.v * 0.25 + s,
          Math.cos(player.h) * player.v * 0.25 - s,
          0.5,
          player.road ? 0.12 : 0.34,
          player.road ? [0.6, 0.6, 0.6] : [0.66, 0.57, 0.43],
        );
      }
    let dm = Math.min(
      Math.hypot(player.x - 5, player.z) - 110,
      Math.abs(Math.hypot(player.x - L.RING_S.at[0], player.z + L.RING_S.at[1]) - L.RING_S.r),
    );
    for (const k in roads) dm = Math.min(dm, roads[k].nearest(player.x, player.z).d);
    if (dm > 95 || player.z < -400 || player.z > 7240) {
      rescue();
      toast('End of the map', 'Back on the road');
    }
    if (mode === 'drive' && !failing && !fly) closePass(dt);
    police.step(dt, t, player);
    copHud();
    guide(t);
    places();
    dial(player.v);
    if (mode === 'drive') $('done').style.transform = `scaleX(${Math.min(1, prog / ROUTE.length).toFixed(3)})`;
    $('clock').textContent = fmt(clock);
    if (failing && (failing -= dt) <= 0) {
      fail();
      return;
    }
    drawMap();
  }
  if (mode !== 'pause') {
    traffic.step(dt, player, signals);
    signals.step(dt);
    sky.update(t);
    ctx.x = player.x;
    ctx.z = player.z;
    for (const u of updates) u(dt, t, ctx);
    dust.U.sun.value.copy(sky.sun.color).multiplyScalar(1.5);
    dust.U.h.value = fx.H || innerHeight;
    dust.update(dt, t, player.x, player.z, ZONES);
  }
  if (mode !== 'pause' && !fly && player.model.rig) {
    player.model.rig.bars = player.spec.lean ? player.bars : player.steer;
    player.model.rig.update(dt, player);
  }
  if (play && !fly && player.wh > 0.85) shake = Math.max(shake, (player.wh - 0.85) * 0.9);
  sound.update(player, play);
  sound.screech(play && !fly && player.road ? player.skid * Math.min(0.5, Math.abs(player.v) * 0.04) : 0);
  cameraStep(dt, t);
  cull(t);
}
const focus = [0, 0, 0];
function draw(dt, t) {
  focus[0] = player?.x || 0;
  focus[1] = 0.8 + (player ? L.elev(player.x, player.z) : 0);
  focus[2] = player?.z || 0;
  if (fly) {
    const d = fly.doll.pos;
    focus[0] = d.x;
    focus[1] = d.y;
    focus[2] = d.z;
  }
  fx.render(dt, t, focus, (player?.model.size.l || 3) * 0.62 + 0.3);
  if (want && !want.d.img) {
    want.d.img = snap();
    makeCard();
  }
  if (fly && !fly.img && fly.doll.t > 0.3) {
    const d = fly.doll.pos,
      q = tmp.set(d.x, d.y, d.z).project(camera),
      ok = q.z < 1 && Math.abs(q.x) < 0.7 && Math.abs(q.y) < 0.75;
    if (ok || fly.doll.t > 1.4) {
      fly.img = snap(ok ? q : null);
      fly.img.tag = !fly.doll.landed ? 'Mid-air' : 'Touchdown';
    }
  }
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (window.__hold || mode === 'load') return;
  const raw = last ? (ms - last) / 1000 : 0.016;
  last = ms;
  const dt = Math.min(0.05, raw);
  if (mode === 'pause' && frames++ % 6) return;
  step(dt, ms / 1000);
  draw(dt, ms / 1000);
  if ((mode === 'drive' || mode === 'explore') && raw < 0.5) {
    slow = Math.max(0, slow + (raw > 1 / 34 ? raw : -raw * 0.7));
    if (slow > 4) {
      const o = ['low', 'medium', 'high', 'ultra'],
        i = o.indexOf(tier);
      if (i > 0) {
        tier = o[i - 1];
        applyTier();
        toast('Graphics set to ' + tier, 'To keep the drive smooth');
      }
      slow = 0;
    }
  }
}
let rz;
addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(applyTier, 160);
});
$('view').addEventListener('webglcontextlost', e => e.preventDefault());
$('view').addEventListener('webglcontextrestored', () => location.reload());
// Handle for the tools in tools/ and for the browser console.
window.__game = {
  /** Show and hide distant parts of the world for where the camera is now. */
  cullNow() {
    cullX = 1e9;
    cull(0);
  },
  PITCH,
  step,
  draw,
  start,
  key,
  select,
  menu,
  get p() {
    return player;
  },
  get mode() {
    return mode;
  },
  get info() {
    return renderer.info.render;
  },
  set(a, b) {
    if (a) {
      tier = a;
      applyTier();
    }
    if (b) {
      time = b;
      applyTime();
    }
  },
  camera,
  get ROUTE() {
    return ROUTE;
  },
  plan(k) {
    plan(k);
    prog = 0;
  },
  set prog(v) {
    prog = v;
  },
  scene,
  world,
  traffic: () => traffic,
  police: () => police,
  signals: () => signals,
  cam(i) {
    camMode = i;
    cpos.set(0, 0, 0);
  },
  fx,
  sky,
};
applyTier();
applyTime();
load().catch(e => {
  console.error(e);
  $('load').lastElementChild.textContent = 'Could not load. Please reload the page.';
});
requestAnimationFrame(frame);
