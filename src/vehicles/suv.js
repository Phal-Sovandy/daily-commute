// "Ah Poy": a compact 4x4 of the early 2000s, modelled for this game from measurements taken off photographs.
// Units are metres: +z forward, +x the driver's left, ground at y = 0. Only the +x half is drawn; the other is its mirror.
import * as THREE from 'three';
import { bake } from '../core/kit.js';
import {
  paintMat,
  glassMat,
  clearMat,
  headMat,
  tailMat,
  lerp,
  clamp,
  sm,
  curve,
  surface,
  split,
  sdPoly,
  rpoly,
  shift,
  flip,
  inward,
  walls,
  on,
  ribbon,
  round,
  kitFor,
  decalPlane,
  wellGeo,
  addWheel,
  wheelMesh,
  mirrorX,
  cabin,
} from './cars.js';

const WZ = 1.245,
  WR = 0.35,
  WX = 0.728,
  ARCH = 0.425; // axles at +-WZ, wheel radius, track, arch radius

// ---------- body shell ----------
// Height of the bonnet and window line along the car, and the slight crown across it
const topLine = curve([
  [-1.95, 1.095],
  [-1.6, 1.125],
  [-1, 1.095],
  [0, 1.05],
  [0.6, 1.045],
  [0.9, 1.045],
  [1.13, 1.012],
  [1.45, 0.945],
  [1.62, 0.9],
  [1.76, 0.85],
]);
const topY = (x, z) => topLine(z) + 0.04 * (1 - (x / 0.8) ** 2);
// One outline per height: nose at F, tail at R, half width W. The first rows are absolute heights, the rest blend up to topLine
const ROWS = [
  [0.3, 1.765, -1.8, 0.77],
  [0.4, 1.845, -1.925, 0.8],
  [0.56, 1.88, -1.992, 0.822],
  [0.67, 1.878, -2.0, 0.828],
  [0.708, 1.862, -1.99, 0.829],
  [0.728, 1.802, -1.94, 0.828],
  [0.78, 1.792, -1.928, 0.827],
];
const RISE = [
  [0.42, 1.782, -1.926, 0.822],
  [0.78, 1.766, -1.916, 0.803],
  [1, 1.735, -1.898, 0.762],
];
function outline(F, R, W) {
  const c = [
    [0, F],
    [0.4, F - 0.012],
    [0.62, F - 0.04],
    [0.8, F - 0.1],
    [0.925, F - 0.205],
    [0.985, F - 0.36],
    [1, F - 0.56],
    [1, 0.62],
    [1, 0],
    [1, -0.7],
    [1, R + 0.62],
    [0.995, R + 0.4],
    [0.965, R + 0.19],
    [0.9, R + 0.075],
    [0.72, R + 0.022],
    [0.4, R + 0.004],
    [0, R],
  ];
  return c.map(([x, z]) => [x * W, z]);
}
const CABIN = [
  [0, 0.985],
  [0.34, 0.965],
  [0.56, 0.905],
  [0.675, 0.8],
  [0.722, 0.62],
  [0.737, 0.3],
  [0.742, -0.3],
  [0.74, -0.9],
  [0.732, -1.35],
  [0.716, -1.62],
  [0.668, -1.8],
  [0.52, -1.862],
  [0.28, -1.876],
  [0, -1.88],
];
const ROOF = [
  [0, 0.275],
  [0.25, 0.26],
  [0.42, 0.215],
  [0.502, 0.135],
  [0.538, 0.0],
  [0.552, -0.25],
  [0.558, -0.6],
  [0.556, -1.0],
  [0.55, -1.3],
  [0.541, -1.48],
  [0.508, -1.588],
  [0.39, -1.628],
  [0.22, -1.642],
  [0, -1.646],
];
const roofY = curve([
  [-1.7, 1.492],
  [-1.4, 1.535],
  [-1, 1.558],
  [-0.5, 1.566],
  [0, 1.553],
  [0.28, 1.505],
]);

function shells(su, sv) {
  const net = ROWS.map(([y, F, R, W]) => outline(F, R, W).map(([x, z]) => [x, y, z]));
  for (const [t, F, R, W] of RISE) net.push(outline(F, R, W).map(([x, z]) => [x, lerp(0.78, topY(x, z), t), z]));
  const e = net.at(-1);
  for (const a of [0.1, 0.3, 0.62, 1])
    net.push(
      e.map(([x, , z]) => {
        const zz = lerp(z, z * 0.9, a),
          xx = x * (1 - a);
        return [xx, topY(xx, zz), zz];
      }),
    );
  // wheel arch flares: a raised lip that falls away to the door skin
  const flare = ([x, y, z]) => {
    if (x > 0.55 && y > 0.28)
      for (const s of [1, -1]) {
        const r = Math.hypot(z - s * WZ, y - WR);
        x += 0.036 * sm(0.36, 0.43, r) * (1 - sm(0.45, 0.62, r)) * sm(0.55, 0.74, x);
      }
    return [x, y, z];
  };
  const lower = surface(net, su, sv, flare);
  const up = [0, 0.2, 0.45, 0.7, 0.88, 0.96, 1].map(t =>
    CABIN.map((b, i) => {
      const r = ROOF[i],
        q = 0.84 * t ** 1.08 + 0.16 * t ** 7,
        x = lerp(b[0], r[0], q),
        z = lerp(b[1], r[1], q);
      return [x, lerp(topY(b[0], b[1]) - 0.025, roofY(r[1]), t), z];
    }),
  );
  const g = up.at(-1);
  for (const a of [0.12, 0.4, 0.72, 1])
    up.push(
      g.map(([x, , z]) => {
        const zz = lerp(z, z * 0.8 - 0.15, a),
          xx = x * (1 - a);
        return [xx, roofY(zz) + 0.04 * (1 - (xx / 0.56) ** 2) * sm(0, 0.5, a), zz];
      }),
    );
  const plan = sdPoly([
    ...CABIN,
    ...CABIN.slice(1, -1)
      .reverse()
      .map(p => [-p[0], p[1]]),
  ]);
  return { lower, upper: surface(up, su, sv), inCabin: p => (p[1] > 0.9 ? plan(p[0], p[2]) : 1) };
}

// ---------- outlines cut into the shell ----------
const PANES = [
  // side windows: front door, rear door, luggage bay. [z, y]
  [
    [0.505, 1.078],
    [0.405, 1.275],
    [0.215, 1.44],
    [0.02, 1.5],
    [-0.29, 1.512],
    [-0.238, 1.108],
  ],
  [
    [-0.312, 1.112],
    [-0.366, 1.512],
    [-0.935, 1.506],
    [-1.105, 1.156],
  ],
  [
    [-1.195, 1.166],
    [-1.035, 1.5],
    [-1.26, 1.484],
    [-1.42, 1.408],
    [-1.575, 1.232],
    [-1.56, 1.186],
  ],
];
const SIDE_GLASS = [
  [0.72, 1.058],
  [0.445, 1.3],
  [0.235, 1.468],
  [0.02, 1.524],
  [-0.35, 1.534],
  [-0.95, 1.528],
  [-1.27, 1.505],
  [-1.44, 1.425],
  [-1.612, 1.225],
  [-1.585, 1.162],
  [-0.25, 1.086],
];
const SCREEN = [
    [-0.655, 1.118],
    [0.655, 1.118],
    [0.492, 1.492],
    [-0.492, 1.492],
  ],
  REAR_GLASS = [
    [-0.645, 1.158],
    [0.645, 1.158],
    [0.53, 1.482],
    [-0.53, 1.482],
  ];
const LAMP = [
  [0.394, 0.738],
  [0.66, 0.736],
  [0.775, 0.802],
  [0.822, 0.905],
  [0.8, 0.962],
  [0.69, 0.948],
  [0.54, 0.905],
  [0.406, 0.853],
];
const GRILLE = [
  [-0.352, 0.738],
  [0.352, 0.738],
  [0.368, 0.85],
  [-0.368, 0.85],
];
const INTAKE = [
    [-0.415, 0.452],
    [0.415, 0.452],
    [0.432, 0.672],
    [-0.432, 0.672],
  ],
  FOG = [
    [0.548, 0.462],
    [0.7, 0.462],
    [0.718, 0.652],
    [0.548, 0.652],
  ];
const TAIL = [
  [0.655, 0.762],
  [0.9, 0.762],
  [0.9, 0.985],
  [0.828, 1.082],
  [0.668, 1.082],
];
const STRIP = [
  [0.605, 0.588],
  [0.64, 0.612],
  [0.62, 0.66],
  [0.4, 0.69],
  [-0.68, 0.735],
  [-0.765, 0.712],
  [-0.735, 0.65],
  [-0.6, 0.628],
];

function body(paint, M) {
  const root = new THREE.Group(),
    half = new THREE.Group(),
    H = kitFor(half),
    K = kitFor(root),
    { lower, upper, inCabin } = shells(0.052, 0.042),
    inner = shells(0.2, 0.13);
  const push = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z],
    back = d => (p, n) => [p[0] - n[0] * d * 0.5, p[1], p[2] - d],
    fwd = d => (p, n) => [p[0] - n[0] * d, p[1], p[2] + d * clamp(-n[2] * 2)],
    out = d => (p, n) => [p[0] + n[0] * d, p[1] + n[1] * d, p[2] + n[2] * d];
  const z = (x, y, v = 'front') => on(lower, v, x, y).p[2],
    sideX = (zz, y) => on(lower, 'side', zz, y).p[0];
  const nose = f => p => (p[2] > 1.2 ? f(p[0], p[1]) : 1),
    stern = f => p => (p[2] < -1.5 ? f(p[0], p[1], p[2]) : 1);
  let s = split(lower, inCabin),
    B = s.out;
  s = split(B, p => (p[0] > 0.5 ? Math.min(...[1, -1].map(q => Math.hypot(p[2] - q * WZ, p[1] - WR))) - ARCH : 1));
  B = s.out;
  H.add(walls(s.cut, push(-0.07, 0, 0)), paint);
  // dark underside: sills, and the skid plates under both bumpers
  const skirt = p => {
    const mid = 1 - sm(0.5, 0.64, p[0]);
    return p[2] > 1.3
      ? lerp(0.318, 0.408, mid)
      : p[2] < -1.7
        ? lerp(0.318, 0.392, mid)
        : Math.abs(p[2]) < 1
          ? 0.372
          : 0.318;
  };
  s = split(B, p => p[1] - skirt(p));
  B = s.out;
  H.add(s.in, 'plastic');
  // headlamps: a deep bright bowl, bulbs, an amber wedge at the outer end and a clear cover
  const lamp = rpoly(LAMP, 0.022);
  s = split(B, nose(lamp));
  B = s.out;
  H.add(walls(s.cut, back(0.06)), 'darkAlloy');
  H.add(flip(walls(s.cut, back(0.06))), 'darkAlloy');
  const cup = split(s.in, p => p[0] - 0.722 - (p[1] - 0.742) * 0.3);
  H.add(shift(cup.in, back(0.055)), M.bowl);
  H.add(shift(cup.out, inward(0.002)), M.amber);
  H.add(shift(cup.in, inward(0.001)), M.clear);
  H.add(walls(cup.cut, back(0.05)), 'chrome');
  for (const [x, y, r] of [
    [0.478, 0.797, 0.052],
    [0.612, 0.82, 0.052],
  ]) {
    const q = z(x, y) - 0.046;
    H.cyl(r, 0.05, 'chrome', x, y, q - 0.004, Math.PI / 2, 0, 0, 22, r * 0.55);
    H.ring(r, 0.004, 'chrome', x, y, q + 0.022, 0, 0, 0, 24, 5);
    H.ball(r * 0.52, M.head, x, y, q + 0.006, 1, 1, 0.8, 14, 8);
  }
  for (let i = 0; i < 6; i++) {
    const x = 0.42 + i * 0.045;
    H.box(0.003, 0.085, 0.006, 'chrome', x, 0.795 + i * 0.004, z(x, 0.795 + i * 0.004) - 0.05, 0, 0, 0.08);
  }
  H.add(ribbon(lower, 'front', round([...LAMP, LAMP[0]], 0.022), 0.008, 0.025, 0.0015), 'gloss');
  // grille: honeycomb behind one broad bar, no badge
  s = split(B, nose(rpoly(GRILLE, 0.018)));
  B = s.out;
  H.add(walls(s.cut, back(0.04)), 'gloss');
  H.add(flip(walls(s.cut, back(0.04))), 'gloss');
  H.add(shift(s.in, back(0.04)), 'rubber');
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 13; i++) {
      const x = i * 0.03 + (j % 2 ? 0.015 : 0),
        y = 0.749 + j * 0.0215;
      if (x > 0.352) continue;
      H.ring(0.0098, 0.0024, 'plastic', x, y, z(x, y) - 0.024, 0, 0, Math.PI / 6, 6, 3);
    }
  H.add(
    ribbon(
      lower,
      'front',
      [
        [0, 0.795],
        [0.352, 0.795],
      ],
      0.02,
      0.05,
      -0.008,
    ),
    'gloss',
  );
  for (const y of [0.742, 0.846])
    H.add(
      ribbon(
        lower,
        'front',
        [
          [0, y],
          [0.352, y],
        ],
        0.008,
        0.05,
        -0.004,
      ),
      'gloss',
    );
  // bumper opening: two rows of slots behind a body-coloured bar
  s = split(B, nose(rpoly(INTAKE, 0.022)));
  B = s.out;
  H.add(walls(s.cut, back(0.06)), paint);
  H.add(shift(s.in, back(0.06)), 'rubber');
  for (const x of [0.095, 0.195, 0.295, 0.385])
    for (const y of [0.507, 0.622]) H.box(0.016, 0.098, 0.05, 'clad', x, y, z(x, y) - 0.035);
  H.tube(
    [
      [0, 0.563, z(0, 0.563) - 0.004],
      [0.21, 0.563, z(0.21, 0.563) - 0.004],
      [0.424, 0.563, z(0.424, 0.563) - 0.008],
    ],
    0.021,
    paint,
    14,
    8,
  );
  for (const y of [0.468, 0.658])
    H.add(
      ribbon(
        lower,
        'front',
        [
          [0, y],
          [0.415, y],
        ],
        0.012,
        0.05,
        -0.03,
      ),
      'clad',
    );
  // indicator over fog lamp
  s = split(B, nose(rpoly(FOG, 0.018)));
  B = s.out;
  H.add(walls(s.cut, back(0.022)), 'plastic');
  {
    const q = split(s.in, p => 0.575 - p[1]);
    H.add(shift(q.in, inward(0.003)), M.amber);
    const r = split(q.out, p => p[1] - 0.562);
    H.add(shift(r.in, back(0.022)), M.bowl);
    H.add(shift(r.out, back(0.012)), 'plastic');
    H.add(shift(r.in, inward(0.002)), M.clear);
    H.ball(0.036, 'white', 0.628, 0.512, z(0.628, 0.512) - 0.022, 1, 1, 0.45, 16, 8);
  }
  const tailLamp = rpoly(TAIL, 0.02);
  // tail lamps: red over a clear reversing lamp over amber
  s = split(
    B,
    stern((x, y, zz) => Math.max(tailLamp(x, y), zz + 1.785 + 0.3 * Math.max(0, 1 - y))),
  );
  B = s.out;
  H.add(walls(s.cut, fwd(0.012)), 'plastic');
  {
    const T = shift(s.in, inward(-0.004)),
      a = split(T, p => 0.912 - p[1]),
      c = split(a.out, p => p[1] - 0.848),
      w = split(c.out, p => 0.7 - p[0]);
    H.add(a.in, M.tail);
    H.add(c.in, M.amber);
    H.add(w.out, M.tail);
    const v = split(w.in, p => p[0] - 0.795);
    H.add(v.in, 'white');
    H.add(v.out, M.tail);
  }
  // number plate recess to the left of the spare wheel, reflectors in the bumper corners
  s = split(
    B,
    stern(
      rpoly(
        [
          [0.262, 0.432],
          [0.64, 0.432],
          [0.64, 0.628],
          [0.262, 0.628],
        ],
        0.014,
      ),
    ),
  );
  B = s.out;
  H.add(walls(split(s.cut.length ? s.in : [], () => 1).cut, fwd(0.02)), paint);
  const PZ = -1.972;
  H.add(
    walls(s.cut, p => [p[0], p[1], PZ]),
    paint,
  );
  H.add(
    shift(s.in, p => [p[0], p[1], PZ]),
    paint,
  );
  s = split(
    B,
    stern(
      rpoly(
        [
          [0.675, 0.412],
          [0.75, 0.412],
          [0.75, 0.462],
          [0.675, 0.462],
        ],
        0.012,
      ),
    ),
  );
  B = s.out;
  H.add(shift(s.in, out(0.004)), M.tail);
  H.add(walls(s.cut, out(0.004)), 'plastic');
  // side rubbing strip: the skin itself, raised
  const strip = rpoly(STRIP, 0.03);
  s = split(B, p => (p[0] > 0.6 && Math.abs(p[2]) < 0.85 ? strip(p[2], p[1]) : 1));
  B = s.out;
  H.add(shift(s.in, out(0.02)), paint);
  H.add(walls(s.cut, out(0.02)), paint);
  H.add(shift(ribbon(lower, 'side', round([...STRIP, STRIP[0]], 0.03), 0.007, 0.03, 0.002), out(0.002)), 'plastic');
  H.add(B, paint);

  // ---------- shut lines ----------
  const line = (v, pts, w = 0.0055, t = lower) => H.add(ribbon(t, v, pts, w, 0.03), 'rubber');
  line(
    'side',
    round(
      [
        [0.7, 1.045],
        [0.775, 0.93],
        [0.775, 0.72],
        [0.72, 0.385],
      ],
      0.1,
    ),
  );
  line('side', [
    [-0.262, 1.075],
    [-0.262, 0.385],
  ]);
  line(
    'side',
    round(
      [
        [-1.165, 1.1],
        [-1.215, 0.985],
        [-1.165, 0.85],
        [-1.03, 0.8],
      ],
      0.09,
    ),
  );
  line(
    'top',
    round(
      [
        [0, 1.752],
        [0.375, 1.735],
        [0.5, 1.66],
        [0.635, 1.47],
        [0.69, 1.15],
        [0.7, 0.9],
      ],
      0.1,
    ),
    0.006,
  );
  line(
    'front',
    [
      [0, 0.718],
      [0.42, 0.718],
      [0.66, 0.718],
    ],
    0.006,
  );
  line(
    'side',
    [
      [1.7, 0.716],
      [1.52, 0.716],
      [1.44, 0.722],
    ],
    0.005,
  );
  line(
    'side',
    [
      [-1.62, 0.715],
      [-1.8, 0.716],
      [-1.9, 0.718],
    ],
    0.005,
  );
  line(
    'rear',
    [
      [0.65, 0.4],
      [0.65, 1.085],
    ],
    0.007,
  );
  line(
    'rear',
    [
      [0, 0.716],
      [0.65, 0.716],
    ],
    0.005,
  );
  {
    const f = round(
      [
        [-1.305, 0.945],
        [-1.305, 1.055],
        [-1.475, 1.062],
        [-1.475, 0.945],
        [-1.305, 0.945],
      ],
      0.035,
    );
    line('side', f, 0.005);
  }
  // door handles: a scooped cup and a bar
  for (const [zz, y] of [
    [-0.115, 0.985],
    [-0.985, 1.04],
  ]) {
    const x = sideX(zz, y);
    H.ball(0.055, 'plastic', x - 0.004, y - 0.002, zz, 0.1, 0.52, 1, 14, 8);
    H.rbox(0.02, 0.026, 0.205, 0.01, paint, x + 0.02, y, zz, 0, 0, 0, 2);
    for (const e of [-0.085, 0.085]) H.rbox(0.03, 0.024, 0.028, 0.008, paint, x + 0.004, y, zz + e);
    H.cyl(0.009, 0.006, 'plastic', x + 0.003, y, zz - 0.118, 0, 0, Math.PI / 2, 10);
  }

  // ---------- cabin glass ----------
  const pane = PANES.map(p => rpoly(p, 0.03)),
    trim = rpoly(SIDE_GLASS, 0.03),
    ws = rpoly(SCREEN, 0.05),
    rw = rpoly(REAR_GLASS, 0.022);
  const isWS = p => (p[2] > 0 && p[1] < 1.52 ? ws(p[0], p[1]) : 1),
    isRW = p => (p[2] < -1.6 ? rw(p[0], p[1]) : 1),
    glass = [],
    frit = [],
    cuts = [];
  let U = upper;
  for (const [f, w] of [
    [isWS, 0.026],
    [isRW, 0.03],
  ]) {
    s = split(U, f);
    U = s.out;
    const i = split(s.in, p => f(p) + w);
    glass.push(...i.in);
    frit.push(...i.out);
    cuts.push(...i.cut);
  }
  s = split(U, p => (p[0] > 0.4 ? trim(p[2], p[1]) : 1));
  U = s.out;
  let T = s.in;
  for (const f of pane) {
    s = split(T, p => f(p[2], p[1]));
    T = s.out;
    glass.push(...s.in);
    cuts.push(...s.cut);
  }
  frit.push(...T);
  H.add(U, paint);
  H.add(frit, 'gloss');
  H.add(shift(glass, inward(0.005)), M.glass);
  H.add(walls(cuts, inward(0.022)), 'plastic');
  {
    let I = inner.upper;
    for (const f of [isWS, isRW, ...pane.map(f => p => (p[0] > 0.4 ? f(p[2], p[1]) : 1))])
      I = split(I, p => f(p) + 0.014).out;
    H.add(flip(shift(I, inward(0.022))), 'liner');
    H.add(flip(shift(split(inner.lower, p => (inCabin(p) < 0 ? -1 : p[1] - 0.92)).out, inward(0.012))), 'trim');
  }
  {
    const edge = (v, pts, r) => {
        const q = round(pts, r, 5);
        H.add(ribbon(upper, v, q, 0.016, 0.05, 0.0025), 'gloss');
        H.add(flip(shift(ribbon(upper, v, q, 0.05, 0.08, 0), inward(0.03))), 'trim');
      },
      h = ([, b, t]) => [[0, b[1]], b, t, [0, t[1]]];
    edge('front', h(SCREEN), 0.085);
    edge('rear', h(REAR_GLASS), 0.03);
    edge('side', [...SIDE_GLASS.slice(0, 10)].reverse(), 0.06);
  }
  H.add(
    ribbon(
      upper,
      'side',
      [
        [0.68, 1.062],
        [-0.25, 1.096],
        [-1.57, 1.172],
      ],
      0.011,
      0.05,
      0.003,
    ),
    'plastic',
  );
  H.add(
    ribbon(
      upper,
      'side',
      [
        [-0.884, 1.152],
        [-0.884, 1.505],
      ],
      0.016,
      0.05,
      0.002,
    ),
    'plastic',
  ); // sill seal, and the bar in the rear door glass
  line(
    'side',
    [
      [-1.165, 1.15],
      [-0.985, 1.515],
    ],
    0.006,
    upper,
  );
  // cowl, wipers, mirror sail
  H.add(
    ribbon(
      upper,
      'front',
      [
        [0, 1.106],
        [0.3, 1.102],
        [0.52, 1.09],
      ],
      0.032,
      0.05,
      0.004,
    ),
    'plastic',
  );
  const wiper = (a, b, view = 'front') => {
    const pt = (x, y, u) => {
        const q = on(upper, view, Math.abs(x), y),
          k = x >= 0 ? 1 : -1;
        return [k * (q.p[0] + q.n[0] * u), q.p[1] + q.n[1] * u, q.p[2] + q.n[2] * u];
      },
      m = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    K.tube([pt(...a, 0.012), pt(...m(0.5), 0.024), pt(...b, 0.016)], 0.0065, 'plastic', 8, 5);
    K.tube(
      [
        pt(m(0.3)[0], m(0.3)[1] + 0.012, 0.007),
        pt(m(0.7)[0], m(0.7)[1] + 0.016, 0.007),
        pt(b[0] + (b[0] - a[0]) * 0.12, b[1] + 0.018, 0.007),
      ],
      0.0055,
      'rubber',
      10,
      4,
    );
  };
  wiper([0.54, 1.125], [-0.02, 1.16]);
  wiper([-0.08, 1.125], [-0.56, 1.155]);
  wiper([-0.02, 1.205], [0.36, 1.2], 'rear');
  // mirrors
  {
    const m = H.pod(0.215, 0.15, 0.125, paint, 0.915, 1.13, 0.52, 0.62, 20, 12);
    m.rotation.set(0, -0.14, 0.03);
    const g = H.pod(0.205, 0.138, 0.05, 'plastic', 0.912, 1.128, 0.47, 0.5, 16, 8);
    g.rotation.set(0, -0.14, 0.03);
    const f = H.add(new THREE.PlaneGeometry(0.165, 0.1), 'chrome', 0.908, 1.128, 0.4435, 0, Math.PI - 0.14, 0);
    f.renderOrder = 1;
    H.rbox(0.17, 0.034, 0.085, 0.015, 'plastic', 0.8, 1.062, 0.53, 0, -0.1, 0.12, 2);
    H.tube(
      [
        [0.695, 1.075, 0.56],
        [0.7, 1.13, 0.53],
        [0.655, 1.235, 0.455],
      ],
      0.012,
      'plastic',
      8,
      5,
    );
  }

  // ---------- roof ----------
  {
    const y = (x, zz) => roofY(zz) + 0.04 * (1 - (x / 0.56) ** 2),
      x = 0.492,
      f = -0.1,
      r = -1.46; // black rails that rise from long feet
    H.tube(
      [
        [x, y(x, f) - 0.002, f + 0.05],
        [x - 0.003, y(x, f - 0.1) + 0.026, f - 0.07],
        [x - 0.006, y(x, -0.42) + 0.058, -0.4],
        [x - 0.006, y(x, -0.8) + 0.064, -0.8],
        [x - 0.004, y(x, -1.2) + 0.06, -1.2],
        [x - 0.002, y(x, -1.36) + 0.04, -1.37],
        [x, y(x, r) + 0.002, r - 0.03],
      ],
      0.0165,
      'plastic',
      44,
      8,
    );
    for (const [zz, l] of [
      [f - 0.035, 0.22],
      [r + 0.055, 0.19],
    ])
      H.rbox(0.036, 0.05, l, 0.014, 'plastic', x - 0.001, y(x, zz) + 0.014, zz, zz > -0.5 ? 0.13 : -0.16, 0, 0, 2);
    H.rbox(0.03, 0.05, 0.06, 0.01, 'plastic', x - 0.004, y(x, -0.8) + 0.03, -0.8);
    for (const zz of [-0.52, -1.12]) K.rbox(0.97, 0.018, 0.052, 0.008, 'plastic', 0, y(x, zz) + 0.058, zz, 0, 0, 0, 2);
  }
  {
    const P = [];
    for (let i = 0; i <= 10; i++) {
      const x = (0.47 * i) / 10,
        d = 0.115 - 0.03 * (i / 10) ** 3,
        zz = -1.6 + 0.03 * (i / 10) ** 2,
        y = roofY(-1.62) + 0.04 * (1 - (x / 0.56) ** 2) + 0.016;
      P.push([
        [x, y - 0.034, zz + 0.03],
        [x, y + 0.004, zz - 0.02],
        [x, y + 0.016, zz - d],
        [x, y + 0.004, zz - d - 0.006],
        [x, y - 0.018, zz - 0.035],
      ]);
    } // tail lip
    const flat = (a, b, c) => {
        const A = new THREE.Vector3(...a),
          n = new THREE.Vector3(...b)
            .sub(A)
            .cross(new THREE.Vector3(...c).sub(A))
            .normalize()
            .toArray();
        return [a, b, c].map(p => ({ p, n }));
      },
      t = [];
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 4; j++)
        t.push(flat(P[i][j], P[i + 1][j], P[i + 1][j + 1]), flat(P[i][j], P[i + 1][j + 1], P[i][j + 1]));
    for (let j = 1; j < 4; j++) t.push(flat(P[10][0], P[10][j + 1], P[10][j]));
    H.add(t, paint);
    H.add(flip(t), paint);
  }
  K.tube(
    [
      [-0.69, 1.05, 0.84],
      [-0.705, 1.4, 0.76],
      [-0.722, 1.8, 0.665],
    ],
    0.0028,
    'gloss',
    10,
    5,
  );
  K.cyl(0.012, 0.03, 'plastic', -0.69, 1.062, 0.838, 0.2, 0, 0, 10); // aerial

  // ---------- tailgate: spare wheel in a painted cover, handle, plate ----------
  {
    const X = -0.095,
      Y = 0.822,
      g = new THREE.Group();
    g.position.set(X, Y, -1.925);
    g.rotation.y = Math.PI;
    root.add(g);
    const k = kitFor(g),
      prof = [
        [0.352, -0.02],
        [0.374, 0.02],
        [0.376, 0.085],
        [0.368, 0.12],
        [0.345, 0.148],
        [0.3, 0.162],
        [0.22, 0.17],
        [0.1, 0.174],
        [0, 0.175],
      ].map(p => new THREE.Vector2(...p)),
      c = new THREE.LatheGeometry(prof, 64);
    c.rotateX(Math.PI / 2);
    c.computeVertexNormals();
    k.add(c, paint);
    k.ring(0.35, 0.01, 'plastic', 0, 0, -0.012, 0, 0, 0, 56, 6);
    k.ring(0.372, 0.005, 'rubber', 0, 0, 0.055, 0, 0, 0, 64, 5);
    for (const e of [1, -1]) k.rbox(0.42, 0.016, 0.022, 0.007, paint, 0, e * 0.165, 0.164, e * 0.05, 0, 0, 2);
    k.cyl(0.11, 0.1, 'plastic', 0, 0, -0.03, Math.PI / 2, 0, 0, 20);
  }
  {
    const x = 0.52,
      y = 0.985,
      q = z(x, y, 'rear');
    K.rbox(0.185, 0.105, 0.014, 0.02, paint, x, y, q - 0.003, 0, 0, 0, 3);
    K.rbox(0.13, 0.062, 0.01, 0.016, 'plastic', x - 0.008, y, q - 0.009, 0, 0, 0, 2);
    K.rbox(0.12, 0.034, 0.016, 0.01, paint, x - 0.008, y + 0.01, q - 0.015, 0, 0, 0, 2);
    K.cyl(0.01, 0.008, 'chrome', x + 0.073, y - 0.024, q - 0.012, Math.PI / 2, 0, 0, 12);
    decalPlane(K.add, 'mekong', 0.17, 0.037, 0.52, 0.815, z(0.52, 0.815, 'rear') - 0.005, 0, Math.PI);
  }
  {
    K.box(0.345, 0.112, 0.008, 'plastic', 0.451, 0.53, PZ - 0.004);
    decalPlane(K.add, 'plate', 0.335, 0.098, 0.451, 0.53, PZ - 0.0095, 0, Math.PI);
    for (const e of [-0.1, 0.1]) K.rbox(0.045, 0.014, 0.018, 0.005, 'white', 0.451 + e, 0.612, PZ - 0.006);
  }
  K.box(0.42, 0.118, 0.012, 'plastic', 0, 0.575, z(0, 0.575) + 0.02);
  decalPlane(K.add, 'plate', 0.4, 0.106, 0, 0.575, z(0, 0.575) + 0.0275);

  // ---------- underneath ----------
  for (const e of [1, -1]) wellGeo(ARCH + 0.012, 0.5, 0.842, e * WZ, WR, H, 'rubber', 0.22);
  for (const [zz, y] of [
    [WZ - 0.455, 0.275],
    [-WZ - 0.425, 0.285],
  ])
    H.rbox(0.235, 0.235, 0.012, 0.006, 'rubber', 0.725, y, zz, 0.06, 0, 0); // mud flaps
  K.box(1.0, 0.02, 3.55, 'rubber', 0, 0.305, -0.05);
  K.box(1.56, 0.02, 1.6, 'rubber', 0, 0.335, 0);
  for (const e of [1, -1]) {
    K.cyl(0.035, 1.35, 'plastic', 0, WR - 0.02, e * WZ, 0, 0, Math.PI / 2, 10);
    K.ball(0.1, 'plastic', 0.05, WR - 0.02, e * WZ, 1, 1, 1.1, 12, 8);
  }
  K.cyl(0.028, 0.3, 'steel', -0.46, 0.335, -1.86, Math.PI / 2, 0, 0, 14);
  {
    const n = new THREE.Group(),
      h2 = new THREE.Group();
    n.position.set(0, 0.07, -0.02);
    h2.position.copy(n.position);
    n.scale.set(0.955, 1, 0.9);
    h2.scale.copy(n.scale);
    root.add(n);
    half.add(h2);
    cabin(kitFor(h2), kitFor(n));
  }
  root.add(half, mirrorX(half));
  return root;
}

export function makeSuv(o = {}) {
  const M = {
      head: headMat(),
      tail: tailMat(),
      glass: glassMat(),
      clear: clearMat(),
      amber: new THREE.MeshStandardMaterial({
        color: 0xf08c1c,
        roughness: 0.22,
        emissive: 0x7a2c00,
        emissiveIntensity: 0.25,
      }),
      bowl: new THREE.MeshStandardMaterial({
        color: 0x1d2023,
        roughness: 0.24,
        metalness: 0.85,
        envMap: glassMat().envMap,
        envMapIntensity: 0.8,
      }),
    },
    paint = paintMat(o.color ?? 0x8d908e);
  paint.metalness = 0.55;
  paint.roughness = 0.34;
  paint.envMapIntensity = 0.95;
  const group = bake(body(paint, M)),
    out = {
      group,
      wheels: [],
      steerNodes: [],
      tail: M.tail,
      head: M.head,
      size: { w: 1.76, l: 4.05, h: 1.66 },
      eye: [0.35, 1.34, -0.12],
      name: 'Ah Poy',
    };
  const w = wheelMesh({ R: WR, W: 0.222, rim: 0.222, style: 'alloy', twin: true });
  for (const z of [1, -1]) for (const x of [1, -1]) addWheel(group, w, x * WX, WR, z * WZ, z > 0, out);
  group.name = out.name;
  return out;
}
