// City traffic: original, unbranded vehicles for generic classes, plus riders and pedestrians.
// Every vehicle is one opaque mesh (colour, finish and panel detail live in vertex data and one atlas), one glass mesh and two spinning axles.
// Vehicle space: +z forward, +x the driver's left, ground at y = 0, origin midway between the axles.
import * as THREE from 'three';
import { canvas } from '../core/kit.js';
import { makeTuktukLow } from './cars.js';

const { PI, sin, cos, abs, sign, max, min, hypot, floor, round: rnd } = Math;
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rng = s => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const curve = P => x => {
  // smooth, no overshoot, ascending x
  const n = P.length;
  if (x <= P[0][0]) return P[0][1];
  if (x >= P[n - 1][0]) return P[n - 1][1];
  let i = 1;
  while (x > P[i][0]) i++;
  const d = k => (P[k + 1][1] - P[k][1]) / (P[k + 1][0] - P[k][0]),
    m = k =>
      k === 0 ? d(0) : k === n - 1 ? d(n - 2) : d(k - 1) * d(k) <= 0 ? 0 : (2 * d(k - 1) * d(k)) / (d(k - 1) + d(k));
  const a = P[i - 1],
    b = P[i],
    h = b[0] - a[0],
    t = (x - a[0]) / h,
    t2 = t * t,
    t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i - 1) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i)
  );
};

// ================================================================== finishes: [colour, roughness, metalness, glow, paint share]
const F = (c, r = 0.8, m = 0, e = 0, k = 0) => ({ c, r, m, e, k });
const PAINT = F(0xffffff, 0.13, 0.25, 0, 1),
  BLACKG = F(0x08090a, 0.12),
  PLAST = F(0x17181a, 0.62),
  RUB = F(0x121213, 0.93),
  DARK = F(0x0c0c0d, 0.9),
  CHROME = F(0xc9ced2, 0.16, 0.95),
  ALLOY = F(0xb9bec3, 0.3, 0.7),
  STEEL = F(0x767b80, 0.42, 0.7),
  SEAT = F(0x35383c, 0.92),
  TRIM = F(0x1e2023, 0.9),
  HEAD = F(0xffffff, 0.08, 0.1, 0.12),
  TAIL = F(0xffffff, 0.1, 0, 0.22),
  TEX = F(0xffffff, 0.6),
  PLATE = F(0xffffff, 0.45),
  AMBER = F(0xd97410, 0.15, 0, 0.1);
const DUST = 0xa48f70;

// ================================================================== atlas, 2048 x 2048
const S1 = 1024,
  Q = 256,
  CELL = {
    sedan: [0, 0, S1, Q],
    suv: [S1, 0, S1, Q],
    pickup: [0, Q, S1, Q],
    minivan: [S1, Q, S1, Q],
    oldvan: [0, 512, S1, Q],
    cab: [S1, 512, 512, Q],
    bus: [0, 768, S1, Q],
    boxA: [0, 1536, 512, 320],
    boxB: [512, 1536, 512, 320],
    boxC: [1024, 1536, 512, 320],
    doors: [1536, 1536, 256, 320],
    carton: [1792, 1536, 256, 160],
    tarp: [1792, 1696, 256, 160],
    tread: [0, 1860, 96, 180],
    plate: [100, 1860, 200, 88],
    mplate: [100, 1952, 110, 88],
    bustext: [304, 1860, 420, 60],
    busroute: [304, 1924, 220, 50],
    sack: [216, 1952, 84, 88],
    check: [530, 1924, 92, 116],
    batik: [626, 1924, 92, 116],
    stripe: [724, 1860, 92, 90],
    folds: [724, 1954, 92, 90],
    denim: [820, 1860, 92, 90],
    knit: [820, 1954, 92, 90],
    headA: [920, 1860, 180, 90],
    headB: [920, 1954, 180, 90],
    tailA: [1104, 1860, 150, 90],
    tailB: [1104, 1954, 150, 90],
    grilA: [1258, 1860, 180, 90],
    grilB: [1258, 1954, 180, 90],
    mesh: [1442, 1860, 120, 90],
    krama: [1442, 1954, 120, 90],
    engine: [1566, 1860, 180, 90],
    fruit: [1566, 1954, 180, 90],
    delivery: [1750, 1860, 180, 180],
    white: [1936, 1860, 60, 60],
    tyreside: [1936, 1930, 100, 100],
  };
[
  ['sedanF', 'sedanR', 'suvF', 'suvR', 'pickupF', 'pickupR', 'minivanF', 'minivanR'],
  ['oldvanF', 'oldvanR', 'cabF', 'cabR', 'busF', 'busR', 'sedanT', 'suvT'],
  ['wheelA', 'wheelB'],
  ['wheelC', 'faceM', 'faceF', 'pickupT'],
].forEach((r, j) =>
  r.forEach(
    (k, i) =>
      (CELL[k] = [
        [0, 1024],
        [0, 1280],
        [1536, 512],
        [1024, 768],
      ][j]
        .map((v, n) => v + (n ? 0 : i * Q))
        .concat(Q, Q)),
  ),
);
const uvOf = (k, u, v) => {
  const [x, y, w, h] = CELL[k];
  return [(x + 1.5 + clamp(u) * (w - 3)) / 2048, 1 - (y + 1.5 + (1 - clamp(v)) * (h - 3)) / 2048];
};
const WUV = uvOf('white', 0.5, 0.5);
CELL.coach = CELL.coachF = CELL.coachR = CELL.white;

// Flat panel sheets. Range of each sheet in metres: side [z0,z1,y0,y1], front/rear [x0,x1,y0,y1], top [x0,x1,z0,z1].
const RANGE = {
  sedan: [-2.6, 2.6, 0.15, 1.45],
  suv: [-2.6, 2.6, 0.15, 1.45],
  pickup: [-2.8, 2.8, 0.2, 1.6],
  minivan: [-2.6, 2.6, 0.15, 1.45],
  oldvan: [-2.6, 2.6, 0.2, 1.5],
  cab: [-1.1, 1.1, 0.3, 1.4],
  bus: [-5.4, 5.4, 0.25, 3.05],
  coach: [-4, 4, 0, 3],
};

const roundPts = (P, r, n = 3, closed = true) => {
  const o = [],
    N = P.length;
  for (let i = 0; i < N; i++) {
    const p = P[i];
    if (!closed && (i === 0 || i === N - 1)) {
      o.push(p);
      continue;
    }
    const R = p[2] ?? r;
    if (!R) {
      o.push([p[0], p[1]]);
      continue;
    }
    const f = q => {
        const l = hypot(q[0] - p[0], q[1] - p[1]),
          k = min(R, l * 0.46) / l;
        return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
      },
      a = f(P[(i + N - 1) % N]),
      b = f(P[(i + 1) % N]);
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      o.push([0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * p[k] + t * t * b[k]));
    }
  }
  return o;
};

let _atlas;
function atlas() {
  if (_atlas) return _atlas;
  const R = rng(5),
    kh = (s, w = 700) => `${w} ${s}px 'Kantumruy Pro','Battambang',sans-serif`;
  const cv = canvas(2048, 2048, g => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 2048, 2048);
    g.lineJoin = g.lineCap = 'round';
    const cell = (k, f) => {
      const [x, y, w, h] = CELL[k];
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x, y);
      f(w, h);
      g.restore();
    };
    const metres = (k, r, f) =>
      cell(k, (w, h) => {
        g.translate(0, h);
        g.scale(w / (r[1] - r[0]), -h / (r[3] - r[2]));
        g.translate(-r[0], -r[2]);
        f();
      });
    const path = (P, r = 0.05, closed = false) => {
      const q = roundPts(P, r, 5, closed);
      g.beginPath();
      q.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      if (closed) g.closePath();
    };
    const gap = (P, r, w = 0.009, closed) => {
      path(
        P.map(p => [p[0] + 0.005, p[1] - 0.005, p[2]]),
        r,
        closed,
      );
      g.lineWidth = w * 1.8;
      g.strokeStyle = 'rgba(20,20,22,.16)';
      g.stroke();
      path(P, r, closed);
      g.lineWidth = w;
      g.strokeStyle = 'rgba(12,12,14,.88)';
      g.stroke();
    };
    const base = r => {
      g.fillStyle = '#f7f7f7';
      g.fillRect(r[0], r[2], r[1] - r[0], r[3] - r[2]); // soft occlusion and road dirt towards the sill
      const l = g.createLinearGradient(0, r[2], 0, r[2] + 0.55);
      l.addColorStop(0, 'rgba(70,52,34,.55)');
      l.addColorStop(0.35, 'rgba(110,90,66,.26)');
      l.addColorStop(1, 'rgba(120,100,80,0)');
      g.fillStyle = l;
      g.fillRect(r[0], r[2], r[1] - r[0], 0.6);
      for (let i = 0; i < 160 * (r[1] - r[0]); i++) {
        const y = r[2] + R() ** 3 * 0.6,
          s = 0.002 + R() ** 3 * 0.007;
        g.fillStyle = `rgba(74,56,38,${0.05 + R() * 0.14})`;
        g.beginPath();
        g.ellipse(lerp(r[0], r[1], R()), y, s * 1.8, s, 0, 0, 7);
        g.fill();
      }
    };
    const flap = (z, y, s = 0.085) =>
      gap(
        [
          [z - s, y - s],
          [z + s, y - s],
          [z + s, y + s],
          [z - s, y + s],
        ],
        0.03,
        0.007,
        true,
      );
    const archS = (z, y, r) => {
      g.lineWidth = 0.05;
      g.strokeStyle = 'rgba(20,18,16,.13)';
      g.beginPath();
      g.arc(z, y, r + 0.03, 0, 7);
      g.stroke();
      g.lineWidth = 0.01;
      g.strokeStyle = 'rgba(20,18,16,.4)';
      g.beginPath();
      g.arc(z, y, r + 0.012, 0, 7);
      g.stroke();
    };
    const key = (z, y) => {
      g.fillStyle = '#333';
      g.beginPath();
      g.arc(z, y, 0.008, 0, 7);
      g.fill();
    };
    const hollow = (z, y) => {
      const q = g.createRadialGradient(z, y - 0.01, 0.01, z, y, 0.07);
      q.addColorStop(0, 'rgba(0,0,0,.5)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(z - 0.09, y - 0.09, 0.18, 0.18);
    };
    // --- side sheets
    metres('sedan', RANGE.sedan, () => {
      base(RANGE.sedan);
      archS(1.34, 0.32, 0.37);
      archS(-1.32, 0.32, 0.37);
      gap(
        [
          [0.8, 1.0],
          [0.84, 0.72],
          [0.82, 0.33],
          [-0.3, 0.33],
          [-0.29, 1.05],
        ],
        0.07,
      );
      gap(
        [
          [-0.3, 0.33],
          [-0.86, 0.33],
          [-0.98, 0.52],
          [-1.14, 0.8],
          [-1.28, 1.08],
        ],
        0.1,
      );
      gap(
        [
          [1.735, 0.68],
          [1.72, 0.5],
        ],
        0,
      );
      gap(
        [
          [-1.72, 0.5],
          [-1.8, 0.72],
          [-1.8, 0.8],
        ],
        0.02,
      );
      flap(-1.55, 0.84, 0.07);
      hollow(-0.12, 0.8);
      hollow(-1.02, 0.83);
      key(-0.02, 0.79);
      g.lineWidth = 0.012;
      g.strokeStyle = 'rgba(0,0,0,.5)';
      path([
        [0.92, 0.29],
        [-0.9, 0.29],
      ]);
      g.stroke();
    });
    metres('suv', RANGE.suv, () => {
      base(RANGE.suv);
      archS(1.36, 0.36, 0.42);
      archS(-1.36, 0.36, 0.42);
      gap(
        [
          [0.84, 1.15],
          [0.87, 0.85],
          [0.84, 0.42],
          [-0.28, 0.42],
          [-0.27, 1.2],
        ],
        0.07,
      );
      gap(
        [
          [-0.28, 0.42],
          [-0.84, 0.42],
          [-0.98, 0.66],
          [-1.1, 0.95],
          [-1.15, 1.2],
        ],
        0.1,
      );
      gap(
        [
          [1.8, 0.8],
          [1.79, 0.6],
        ],
        0,
      );
      gap(
        [
          [-1.8, 0.55],
          [-1.88, 0.8],
        ],
        0.02,
      );
      flap(-1.58, 0.94, 0.08);
      hollow(-0.1, 0.93);
      hollow(-0.98, 0.95);
      key(0, 0.92);
      g.lineWidth = 0.02;
      g.strokeStyle = 'rgba(0,0,0,.35)';
      path([
        [0.9, 0.52],
        [-0.9, 0.52],
      ]);
      g.stroke();
    });
    metres('pickup', RANGE.pickup, () => {
      base(RANGE.pickup);
      archS(1.54, 0.39, 0.45);
      archS(-1.54, 0.39, 0.45);
      gap(
        [
          [1.0, 1.2],
          [1.03, 0.9],
          [1.0, 0.47],
          [0.08, 0.47],
          [0.09, 1.2],
        ],
        0.07,
      );
      gap(
        [
          [0.08, 0.47],
          [-0.66, 0.47],
          [-0.74, 0.7],
          [-0.78, 1.25],
        ],
        0.08,
      );
      gap(
        [
          [-0.88, 0.3],
          [-0.88, 1.5],
        ],
        0,
        0.022,
      );
      gap(
        [
          [1.99, 0.9],
          [1.99, 0.6],
        ],
        0,
      );
      gap(
        [
          [-2.42, 0.5],
          [-2.42, 1.3],
        ],
        0,
        0.014,
      );
      flap(-1.92, 0.93, 0.08);
      hollow(0.24, 0.96);
      hollow(-0.6, 0.98);
      g.lineWidth = 0.02;
      g.strokeStyle = 'rgba(0,0,0,.25)';
      path([
        [-0.95, 1.12],
        [-2.4, 1.12],
      ]);
      g.stroke();
    });
    metres('minivan', RANGE.minivan, () => {
      base(RANGE.minivan);
      archS(1.46, 0.33, 0.38);
      archS(-1.4, 0.33, 0.38);
      gap(
        [
          [1.02, 1.1],
          [1.02, 0.7],
          [0.96, 0.34],
          [0.04, 0.34],
          [0.05, 1.2],
        ],
        0.07,
      );
      gap(
        [
          [0.04, 0.34],
          [-0.94, 0.34],
          [-1.02, 0.55],
          [-1.06, 1.2],
        ],
        0.05,
      );
      gap(
        [
          [-1.1, 0.93],
          [-2.05, 0.95],
        ],
        0,
        0.02,
      );
      gap(
        [
          [1.88, 0.72],
          [1.87, 0.55],
        ],
        0,
      );
      flap(-1.7, 0.78, 0.075);
      hollow(0.2, 0.86);
      hollow(-0.12, 0.86);
    });
    metres('oldvan', RANGE.oldvan, () => {
      base(RANGE.oldvan);
      archS(1.36, 0.33, 0.37);
      archS(-1.24, 0.33, 0.37);
      gap(
        [
          [1.92, 1.3],
          [1.9, 0.95],
          [1.76, 0.78],
          [0.98, 0.78],
          [0.92, 1.3],
        ],
        0.06,
        0.012,
      );
      gap(
        [
          [0.86, 1.4],
          [0.86, 0.38],
          [-0.44, 0.38],
          [-0.44, 1.4],
        ],
        0.05,
        0.012,
      );
      gap(
        [
          [-0.44, 1.02],
          [-1.9, 1.02],
        ],
        0,
        0.024,
      );
      flap(-1.72, 0.72, 0.075);
      hollow(1.02, 0.98);
      hollow(0.76, 1.0);
      g.lineWidth = 0.028;
      g.strokeStyle = 'rgba(30,60,120,.55)';
      path([
        [2.6, 0.87],
        [-2.6, 0.87],
      ]);
      g.stroke();
      g.lineWidth = 0.012;
      path([
        [2.6, 0.82],
        [-2.6, 0.82],
      ]);
      g.stroke();
      for (let i = 0; i < 26; i++) {
        const z = lerp(-2.4, 2.4, R()),
          y = 0.3 + R() * 0.16,
          q = g.createRadialGradient(z, y, 0, z, y, 0.05);
        q.addColorStop(0, 'rgba(112,54,20,.75)');
        q.addColorStop(1, 'rgba(130,70,30,0)');
        g.fillStyle = q;
        g.fillRect(z - 0.06, y - 0.06, 0.12, 0.12);
      }
    });
    metres('cab', RANGE.cab, () => {
      base(RANGE.cab);
      gap(
        [
          [0.62, 1.5],
          [0.64, 1.0],
          [0.5, 0.82],
          [0.44, 0.74],
          [-0.4, 0.74],
          [-0.42, 1.5],
        ],
        0.05,
        0.012,
      );
      hollow(-0.28, 1.0);
      g.strokeStyle = 'rgba(30,60,130,.6)';
      g.lineWidth = 0.03;
      path([
        [1.1, 1.1],
        [-1.1, 1.1],
      ]);
      g.stroke();
      for (let i = 0; i < 14; i++) {
        const z = lerp(-1, 1, R()),
          y = 0.45 + R() * 0.25,
          q = g.createRadialGradient(z, y, 0, z, y, 0.05);
        q.addColorStop(0, 'rgba(112,54,20,.8)');
        q.addColorStop(1, 'rgba(130,70,30,0)');
        g.fillStyle = q;
        g.fillRect(z - 0.06, y - 0.06, 0.12, 0.12);
      }
    });
    metres('bus', RANGE.bus, () => {
      const r = RANGE.bus;
      g.fillStyle = '#f4f6f7';
      g.fillRect(-6, 0, 12, 4);
      g.fillStyle = '#1c62b4';
      g.beginPath();
      g.moveTo(-5.6, 0.2);
      g.lineTo(-5.6, 1.18);
      g.bezierCurveTo(-2, 1.18, -0.5, 0.62, 5.6, 0.62);
      g.lineTo(5.6, 0.2);
      g.fill();
      g.fillStyle = '#4fa3dd';
      g.beginPath();
      g.moveTo(-5.6, 1.22);
      g.bezierCurveTo(-2, 1.22, -0.5, 0.68, 5.6, 0.68);
      g.lineTo(5.6, 0.74);
      g.bezierCurveTo(-0.4, 0.74, -1.6, 1.32, -5.6, 1.32);
      g.fill();
      g.fillStyle = '#1c62b4';
      g.fillRect(-6, 2.72, 12, 0.06);
      const l = g.createLinearGradient(0, 0.3, 0, 0.9);
      l.addColorStop(0, 'rgba(120,98,70,.5)');
      l.addColorStop(1, 'rgba(120,98,70,0)');
      g.fillStyle = l;
      g.fillRect(-6, 0.2, 12, 0.8);
      for (const z of [-4.6, -3.7, -1.1, 0.1, 1.3])
        gap(
          [
            [z, 0.3],
            [z, 1.15],
          ],
          0,
          0.014,
        );
      gap(
        [
          [-6, 0.62],
          [6, 0.62],
        ],
        0,
        0.012,
      );
      for (let i = 0; i < 7; i++) {
        g.fillStyle = 'rgba(10,14,20,.7)';
        g.fillRect(-4.45, 0.7 + i * 0.05, 0.62, 0.026);
      }
    });
    // --- front and rear sheets, half width, mirrored
    const fr = [0, 1, 0.2, 1.2],
      half = (k, f, r = fr) =>
        metres(k, r, () => {
          base(r);
          f();
        }),
      boot = (x, y0, y1, w = 0.01) =>
        gap(
          [
            [-0.1, y0],
            [x - 0.06, y0],
            [x, y0 + 0.1],
            [x + 0.04, y1],
          ],
          0.06,
          w,
        );
    half('sedanF', () => {});
    half('sedanR', () => {
      boot(0.56, 0.52, 0.8);
      g.fillStyle = 'rgba(15,16,18,.93)';
      path(
        [
          [-0.1, 0.2],
          [0.6, 0.2],
          [0.66, 0.3],
          [-0.1, 0.33],
        ],
        0.02,
        true,
      );
      g.fill();
    });
    half('suvF', () => {});
    half('suvR', () => {
      boot(0.66, 0.5, 0.86);
      g.fillStyle = 'rgba(15,16,18,.93)';
      path(
        [
          [-0.1, 0.2],
          [0.9, 0.2],
          [0.9, 0.44],
          [-0.1, 0.44],
        ],
        0.02,
        true,
      );
      g.fill();
    });
    half('pickupF', () => {});
    half('pickupR', () => {
      gap(
        [
          [-0.1, 0.62],
          [0.7, 0.62],
          [0.7, 1.2],
        ],
        0.03,
        0.014,
      );
      g.fillStyle = 'rgba(0,0,0,.7)';
      g.fillRect(-0.1, 1.0, 0.19, 0.07);
      g.strokeStyle = 'rgba(0,0,0,.18)';
      g.lineWidth = 0.02;
      path(
        [
          [-0.1, 0.72],
          [0.6, 0.72],
          [0.6, 0.94],
          [-0.1, 0.94],
        ],
        0.04,
      );
      g.stroke();
    });
    half('minivanF', () => {});
    half('minivanR', () => {
      boot(0.7, 0.48, 0.9);
    });
    half('oldvanF', () => {
      gap(
        [
          [-0.1, 1.07],
          [0.56, 1.07],
          [0.6, 0.96],
          [-0.1, 0.94],
        ],
        0.03,
      );
      g.strokeStyle = 'rgba(30,60,120,.55)';
      g.lineWidth = 0.028;
      path([
        [-0.1, 0.87],
        [1, 0.87],
      ]);
      g.stroke();
    });
    half('oldvanR', () => {
      gap(
        [
          [-0.1, 0.5],
          [0.68, 0.5],
          [0.72, 1.3],
        ],
        0.06,
        0.012,
      );
    });
    half(
      'cabF',
      () => {
        gap(
          [
            [-0.1, 1.14],
            [0.6, 1.14],
            [0.66, 0.98],
            [-0.1, 0.97],
          ],
          0.03,
        );
        g.strokeStyle = 'rgba(30,60,130,.6)';
        g.lineWidth = 0.03;
        path([
          [-0.1, 1.21],
          [1, 1.21],
        ]);
        g.stroke();
      },
      [0, 1, 0.4, 1.4],
    );
    half('cabR', () => {}, [0, 1, 0.4, 1.4]);
    metres('busF', [0, 1.3, 0.3, 1.6], () => {
      g.fillStyle = '#f4f6f7';
      g.fillRect(0, 0, 2, 2);
      g.fillStyle = '#1c62b4';
      g.fillRect(0, 0, 2, 0.62);
      g.fillStyle = '#4fa3dd';
      g.fillRect(0, 0.66, 2, 0.07);
      gap(
        [
          [-0.1, 1.2],
          [0.85, 1.2],
          [0.92, 0.78],
          [-0.1, 0.74],
        ],
        0.04,
        0.012,
      );
    });
    metres('busR', [0, 1.3, 0.3, 1.6], () => {
      g.fillStyle = '#1c62b4';
      g.fillRect(0, 0, 2, 2);
      g.fillStyle = '#4fa3dd';
      g.fillRect(0, 1.22, 2, 0.1);
      g.fillStyle = '#f4f6f7';
      g.fillRect(0, 1.36, 2, 1);
      gap(
        [
          [-0.1, 1.18],
          [0.86, 1.18],
          [0.86, 0.56],
          [-0.1, 0.56],
        ],
        0.04,
        0.014,
      );
      for (let i = 0; i < 8; i++) {
        g.fillStyle = 'rgba(8,12,18,.75)';
        g.fillRect(0, 0.66 + i * 0.055, 0.55, 0.028);
      }
      const l = g.createLinearGradient(0, 0.3, 0, 0.9);
      l.addColorStop(0, 'rgba(60,45,30,.6)');
      l.addColorStop(1, 'rgba(60,45,30,0)');
      g.fillStyle = l;
      g.fillRect(0, 0.2, 2, 0.8);
    });
    const topS = (k, r, x0, z0, z1) =>
      metres(k, r, () => {
        g.fillStyle = '#f7f7f7';
        g.fillRect(-1, -3, 4, 6);
        gap(
          [
            [x0 - 0.1, z1 - 0.06],
            [x0 - 0.02, z1 - 0.34],
            [x0 + 0.02, z0],
          ],
          0.3,
          0.009,
        );
        g.lineWidth = 0.05;
        g.strokeStyle = 'rgba(0,0,0,.05)';
        path([
          [0.36, z1 - 0.1],
          [0.46, z0],
        ]);
        g.stroke();
      });
    topS('sedanT', [0, 1, 0.7, 2.4], 0.7, 0.7, 2.08);
    topS('suvT', [0, 1, 0.7, 2.4], 0.74, 0.7, 2.08);
    topS('pickupT', [0, 1, 0.9, 2.7], 0.74, 0.9, 2.42);
    // --- wheels
    const wheel = (k, f) =>
      cell(k, w => {
        g.fillStyle = '#0d0d0e';
        g.fillRect(0, 0, w, w);
        g.translate(w / 2, w / 2);
        g.scale(w / 2, w / 2);
        const q = g.createRadialGradient(0, 0, 0.2, 0, 0, 1);
        q.addColorStop(0, '#3a3a3a');
        q.addColorStop(0.55, '#1a1a1b');
        q.addColorStop(0.86, '#0b0b0b');
        g.fillStyle = q;
        g.beginPath();
        g.arc(0, 0, 0.9, 0, 7);
        g.fill();
        g.strokeStyle = '#5d5f61';
        g.lineWidth = 0.1;
        g.beginPath();
        g.arc(0, 0, 0.48, 0, 7);
        g.stroke();
        f();
      });
    const spoke = (n, w0, w1, twin, face, side) => {
      for (let i = 0; i < n; i++)
        for (const s of twin ? [-twin, twin] : [0]) {
          g.save();
          g.rotate((i / n) * 2 * PI + s);
          g.fillStyle = side;
          g.beginPath();
          g.moveTo(-w0 * 1.35, 0.1);
          g.lineTo(-w1 * 1.4, 0.95);
          g.lineTo(w1 * 1.4, 0.95);
          g.lineTo(w0 * 1.35, 0.1);
          g.fill();
          const l = g.createLinearGradient(-w1, 0, w1, 0);
          l.addColorStop(0, '#fff');
          l.addColorStop(0.5, face);
          l.addColorStop(1, '#c4c6c8');
          g.fillStyle = l;
          g.beginPath();
          g.moveTo(-w0, 0.1);
          g.lineTo(-w1, 0.95);
          g.lineTo(w1, 0.95);
          g.lineTo(w0, 0.1);
          g.fill();
          g.restore();
        }
      g.strokeStyle = '#eceeef';
      g.lineWidth = 0.1;
      g.beginPath();
      g.arc(0, 0, 0.94, 0, 7);
      g.stroke();
      g.strokeStyle = '#8b8e90';
      g.lineWidth = 0.02;
      g.beginPath();
      g.arc(0, 0, 0.885, 0, 7);
      g.stroke();
      g.fillStyle = '#dfe1e3';
      g.beginPath();
      g.arc(0, 0, 0.25, 0, 7);
      g.fill();
      for (let i = 0; i < 5; i++) {
        g.fillStyle = '#2b2c2e';
        g.beginPath();
        g.arc(0.17 * cos(i * 1.2566 + 0.3), 0.17 * sin(i * 1.2566 + 0.3), 0.034, 0, 7);
        g.fill();
      }
      g.fillStyle = '#6b6e71';
      g.beginPath();
      g.arc(0, 0, 0.095, 0, 7);
      g.fill();
      g.fillStyle = '#b9bcbe';
      g.beginPath();
      g.arc(-0.01, -0.01, 0.075, 0, 7);
      g.fill();
    };
    wheel('wheelA', () => spoke(5, 0.1, 0.045, 0.16, '#e4e6e8', '#6d7073'));
    wheel('wheelB', () => spoke(6, 0.15, 0.15, 0, '#d9dcde', '#606366'));
    cell('wheelC', w => {
      g.translate(w / 2, w / 2);
      g.scale(w / 2, w / 2);
      g.fillStyle = '#e2e3e0';
      g.beginPath();
      g.arc(0, 0, 1, 0, 7);
      g.fill();
      const ring = (r, c, l) => {
        g.strokeStyle = c;
        g.lineWidth = l;
        g.beginPath();
        g.arc(0, 0, r, 0, 7);
        g.stroke();
      };
      ring(0.86, '#77736b', 0.04);
      ring(0.76, '#c4c3bd', 0.16);
      ring(0.52, '#a9a79f', 0.1);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * 2 * PI;
        g.save();
        g.rotate(a);
        g.fillStyle = '#16150f';
        g.beginPath();
        g.ellipse(0, 0.72, 0.085, 0.055, 0, 0, 7);
        g.fill();
        g.restore();
      }
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * PI;
        g.fillStyle = '#6a5a48';
        g.beginPath();
        g.arc(0.36 * cos(a), 0.36 * sin(a), 0.055, 0, 7);
        g.fill();
        g.fillStyle = '#b1aca2';
        g.beginPath();
        g.arc(0.36 * cos(a) - 0.01, 0.36 * sin(a) - 0.01, 0.035, 0, 7);
        g.fill();
      }
      g.fillStyle = '#6e6c67';
      g.beginPath();
      g.arc(0, 0, 0.24, 0, 7);
      g.fill();
      g.fillStyle = '#a8a59e';
      g.beginPath();
      g.arc(0, 0, 0.19, 0, 7);
      g.fill();
      for (let i = 0; i < 160; i++) {
        const a = R() * 7,
          r = R() * 0.95;
        g.fillStyle = `rgba(110,72,40,${R() * 0.3})`;
        g.beginPath();
        g.arc(r * cos(a), r * sin(a), 0.02 + R() * 0.05, 0, 7);
        g.fill();
      }
    });
    cell('tread', (w, h) => {
      g.fillStyle = '#b4b0a8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#17171a';
      for (const y of [0.3, 0.5, 0.7]) g.fillRect(0, h * y - 4, w, 8);
      for (let i = 0; i < 6; i++)
        for (const [y0, y1, s] of [
          [0.02, 0.28, 6],
          [0.32, 0.48, -5],
          [0.52, 0.68, 5],
          [0.72, 0.98, -6],
        ]) {
          g.beginPath();
          const x = ((i + 0.3) * w) / 6;
          g.moveTo(x, h * y0);
          g.lineTo(x + s, h * y1);
          g.lineWidth = 3.4;
          g.strokeStyle = '#1c1c1f';
          g.stroke();
        }
    });
    cell('tyreside', (w, h) => {
      g.fillStyle = '#e8e4dc';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(0,0,0,${i % 2 ? 0.22 : 0.08})`;
        g.fillRect(0, (i * h) / 9, w, 3);
      }
    });
    // --- faces: planar front view, 17 x 25 cm
    const face = (k, fem) =>
      cell(k, (w, h) => {
        const X = x => w * (0.5 + x / 0.17),
          Y = y => h * (0.5 - y / 0.25),
          S = w / 0.17,
          V = h / 0.25;
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, h);
        const blob = (x, y, rx, ry, c) => {
          g.save();
          g.translate(X(x), Y(y));
          g.scale(rx * S, ry * V);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          q.addColorStop(0, c);
          q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
          g.fillStyle = q;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        };
        for (const s of [-1, 1]) {
          blob(s * 0.031, 0.012, 0.022, 0.016, 'rgba(90,45,30,.42)');
          blob(s * 0.04, -0.03, 0.028, 0.024, fem ? 'rgba(200,70,60,.22)' : 'rgba(170,80,60,.14)');
          g.save();
          g.translate(X(s * 0.031), Y(0.01));
          g.fillStyle = '#efe6e0';
          g.beginPath();
          g.ellipse(0, 0, 0.0135 * S, 0.0056 * V, -s * 0.07, 0, 7);
          g.fill();
          g.fillStyle = '#24130c';
          g.beginPath();
          g.arc(-s * 0.001 * S, 0, 0.0058 * S, 0, 7);
          g.fill();
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(0.002 * S, -0.002 * V, 0.0014 * S, 0, 7);
          g.fill();
          g.strokeStyle = '#1b0e08';
          g.lineWidth = fem ? 5 : 3.6;
          g.beginPath();
          g.ellipse(0, 0.001 * V, 0.0145 * S, 0.0068 * V, -s * 0.07, PI * 1.03, PI * 1.97);
          g.stroke();
          g.restore();
          g.strokeStyle = 'rgba(28,16,10,.86)';
          g.lineWidth = fem ? 4.5 : 8;
          g.beginPath();
          g.moveTo(X(s * 0.014), Y(0.027));
          g.quadraticCurveTo(X(s * 0.032), Y(0.036), X(s * 0.05), Y(0.026));
          g.stroke();
          blob(s * 0.0085, -0.03, 0.006, 0.0045, 'rgba(50,18,10,.75)');
          blob(s * 0.012, -0.012, 0.008, 0.03, 'rgba(120,60,40,.2)');
        }
        blob(0, -0.036, 0.02, 0.008, 'rgba(110,50,34,.4)');
        g.fillStyle = fem ? '#c4585a' : '#b98070';
        g.beginPath();
        g.moveTo(X(-0.024), Y(-0.055));
        g.quadraticCurveTo(X(-0.008), Y(-0.048), X(0), Y(-0.0505));
        g.quadraticCurveTo(X(0.008), Y(-0.048), X(0.024), Y(-0.055));
        g.quadraticCurveTo(X(0), Y(-0.07), X(-0.024), Y(-0.055));
        g.fill();
        g.strokeStyle = 'rgba(70,24,18,.8)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(X(-0.023), Y(-0.055));
        g.quadraticCurveTo(X(0), Y(-0.058), X(0.023), Y(-0.055));
        g.stroke();
        blob(0, -0.078, 0.02, 0.007, 'rgba(110,55,38,.35)');
      });
    face('faceM', false);
    face('faceF', true);
    // --- lamps and grilles
    const lens = (x, y, r) => {
      const q = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r);
      q.addColorStop(0, '#ffffff');
      q.addColorStop(0.35, '#c4d2dc');
      q.addColorStop(0.75, '#54616b');
      q.addColorStop(1, '#0c0e10');
      g.fillStyle = q;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.strokeStyle = '#e4e9ec';
      g.lineWidth = 2.5;
      g.stroke();
    };
    cell('headA', (w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#22272b');
      q.addColorStop(1, '#59626a');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(255,255,255,${0.05 + R() * 0.12})`;
        g.fillRect((i * w) / 16, 0, 3, h);
      }
      lens(w * 0.26, h * 0.52, h * 0.27);
      lens(w * 0.56, h * 0.5, h * 0.25);
      g.fillStyle = '#e88f2a';
      g.fillRect(w * 0.78, h * 0.3, w * 0.16, h * 0.34);
      g.fillStyle = '#f4f9ff';
      g.fillRect(0, h * 0.84, w, h * 0.1);
    });
    cell('headB', (w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#7d878e');
      q.addColorStop(0.5, '#dfe5e8');
      q.addColorStop(1, '#8d979e');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      const r = g.createRadialGradient(w * 0.4, h * 0.5, 3, w * 0.4, h * 0.5, h * 0.46);
      r.addColorStop(0, '#fffdf2');
      r.addColorStop(0.3, '#aab4ba');
      r.addColorStop(0.7, '#e8eef1');
      r.addColorStop(1, '#6d767c');
      g.fillStyle = r;
      g.beginPath();
      g.arc(w * 0.4, h * 0.5, h * 0.44, 0, 7);
      g.fill();
      g.strokeStyle = 'rgba(40,46,50,.35)';
      g.lineWidth = 1.6;
      for (let i = 0; i < 18; i++) {
        g.beginPath();
        g.moveTo((i * w) / 18, 0);
        g.lineTo((i * w) / 18, h);
        g.stroke();
      }
      g.fillStyle = '#e4902f';
      g.fillRect(w * 0.8, 0, w * 0.2, h);
    });
    cell('tailA', (w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#7c0509');
      q.addColorStop(0.5, '#b80d10');
      q.addColorStop(1, '#690407');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff5a48';
      g.fillRect(w * 0.06, h * 0.16, w * 0.88, h * 0.1);
      g.fillRect(w * 0.06, h * 0.74, w * 0.88, h * 0.1);
      g.fillStyle = '#e8d9d2';
      g.fillRect(w * 0.1, h * 0.42, w * 0.28, h * 0.18);
      g.fillStyle = '#e0791f';
      g.fillRect(w * 0.44, h * 0.42, w * 0.28, h * 0.18);
      g.strokeStyle = 'rgba(40,0,0,.35)';
      g.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        g.beginPath();
        g.moveTo((i * w) / 24, 0);
        g.lineTo((i * w) / 24, h);
        g.stroke();
      }
    });
    cell('tailB', (w, h) => {
      [
        ['#a90b0e', 0.42],
        ['#d9741c', 0.24],
        ['#d9dcdc', 0.14],
        ['#8f080b', 0.2],
      ].reduce((y, [c, k]) => {
        g.fillStyle = c;
        g.fillRect(0, y * h, w, k * h);
        g.fillStyle = 'rgba(20,0,0,.5)';
        g.fillRect(0, (y + k) * h - 2, w, 3);
        return y + k;
      }, 0);
      g.fillStyle = 'rgba(255,190,170,.6)';
      g.fillRect(w * 0.1, h * 0.1, w * 0.8, h * 0.05);
      g.strokeStyle = 'rgba(30,0,0,.3)';
      g.lineWidth = 1;
      for (let i = 0; i < 20; i++) {
        g.beginPath();
        g.moveTo((i * w) / 20, 0);
        g.lineTo((i * w) / 20, h);
        g.stroke();
      }
    });
    cell('grilA', (w, h) => {
      g.fillStyle = '#0a0a0b';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) {
        const y = ((i + 0.5) * h) / 6,
          q = g.createLinearGradient(0, y - 4, 0, y + 4);
        q.addColorStop(0, '#8b9095');
        q.addColorStop(0.4, '#3b3e41');
        q.addColorStop(1, '#101112');
        g.fillStyle = q;
        g.fillRect(0, y - 4, w, 7);
      }
    });
    cell('grilB', (w, h) => {
      g.fillStyle = '#070708';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#33363a';
      g.lineWidth = 2.6;
      for (let j = 0; j < 9; j++)
        for (let i = -1; i < 14; i++) {
          const x = ((i + (j % 2) / 2) * w) / 13,
            y = (j * h) / 8;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + w / 26, y + h / 16);
          g.lineTo(x + w / 13, y);
          g.lineTo(x + w / 26, y - h / 16);
          g.closePath();
          g.stroke();
        }
    });
    cell('mesh', (w, h) => {
      g.fillStyle = '#0c0c0d';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2b2d30';
      for (let i = 0; i < 7; i++) g.fillRect(0, ((i + 0.2) * h) / 7, w, h / 20);
    });
    cell('engine', (w, h) => {
      g.fillStyle = '#9a9ea2';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = '#26282a';
        g.fillRect(w * 0.55 + i * w * 0.05, 0, w * 0.022, h);
      }
      g.strokeStyle = '#4a4d50';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w * 0.27, h * 0.5, h * 0.34, 0, 7);
      g.stroke();
      for (let i = 0; i < 6; i++) {
        g.fillStyle = '#303234';
        g.beginPath();
        g.arc(w * 0.27 + h * 0.4 * cos(i), h * 0.5 + h * 0.4 * sin(i), 4, 0, 7);
        g.fill();
      }
    });
    // --- plates, print, cloth
    cell('plate', (w, h) => {
      g.fillStyle = '#f5f6f2';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1c3f94';
      g.lineWidth = 4;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#1c3f94';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = kh(20);
      g.fillText('ភ្នំពេញ', w / 2, 21);
      g.font = kh(40);
      g.fillText('2X-0000', w / 2, 54, w - 24);
    });
    cell('mplate', (w, h) => {
      g.fillStyle = '#f5f6f2';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1c3f94';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#1c3f94';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = kh(18);
      g.fillText('ភ្នំពេញ', w / 2, 24);
      g.font = kh(30);
      g.fillText('1X-000', w / 2, 57, w - 16);
    });
    cell('bustext', (w, h) => {
      g.fillStyle = '#f4f6f7';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#17549c';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = kh(30);
      g.fillText('រថយន្តក្រុង  CITY BUS', w / 2, h / 2, w - 20);
    });
    cell('busroute', (w, h) => {
      g.fillStyle = '#050505';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffb02e';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = kh(28);
      g.fillText('06  ផ្សារធំថ្មី', w / 2, h / 2 + 1, w - 12);
    });
    const grime = (w, h, n = 34) => {
      for (let i = 0; i < n; i++) {
        const x = R() * w,
          y = R() < 0.5 ? R() * 12 : h * (0.55 + R() * 0.45),
          l = 20 + R() * 90,
          q = g.createLinearGradient(0, y, 0, y + l);
        const c = R() < 0.45 ? '118,58,22' : '90,84,74';
        q.addColorStop(0, `rgba(${c},${0.15 + R() * 0.3})`);
        q.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = q;
        g.fillRect(x, y, 1.5 + R() * 5, l);
      }
      const l = g.createLinearGradient(0, h * 0.55, 0, h);
      l.addColorStop(0, 'rgba(130,108,80,0)');
      l.addColorStop(1, 'rgba(130,108,80,.42)');
      g.fillStyle = l;
      g.fillRect(0, 0, w, h);
    };
    const ribs = (w, h, n) => {
      for (let i = 0; i <= n; i++) {
        const x = (i * w) / n;
        g.fillStyle = 'rgba(30,34,40,.16)';
        g.fillRect(x - 1.5, 0, 3, h);
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(x + 1.5, 0, 2, h);
      }
      for (const y of [0, h - 11]) {
        g.fillStyle = 'rgba(120,126,132,.9)';
        g.fillRect(0, y, w, 11);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = 'rgba(40,44,48,.55)';
          g.fillRect((i * w) / 26 + 6, y + 4, 3, 3);
        }
      }
    };
    cell('boxA', (w, h) => {
      g.fillStyle = '#eef0ee';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f8a5a';
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.62);
      g.bezierCurveTo(w * 0.3, h * 0.85, w * 0.55, h * 0.5, w, h * 0.66);
      g.lineTo(w, h);
      g.fill();
      g.fillStyle = '#f0b429';
      g.beginPath();
      g.moveTo(0, h * 0.6);
      g.bezierCurveTo(w * 0.3, h * 0.83, w * 0.55, h * 0.48, w, h * 0.64);
      g.lineTo(w, h * 0.67);
      g.bezierCurveTo(w * 0.55, h * 0.52, w * 0.3, h * 0.87, 0, h * 0.64);
      g.fill();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#146744';
      g.font = kh(58);
      g.fillText('ដឹកជញ្ជូន សុខា', 30, h * 0.24, w * 0.7);
      g.font = kh(24);
      g.fillStyle = '#333';
      g.fillText('SOKHA DELIVERY  ·  លឿន ទុកចិត្តបាន', 32, h * 0.42, w * 0.72);
      g.strokeStyle = '#1f8a5a';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(w * 0.87, h * 0.3, 40, 0, 7);
      g.stroke();
      g.fillStyle = '#f0b429';
      g.beginPath();
      g.moveTo(w * 0.87 - 20, h * 0.3 - 18);
      g.lineTo(w * 0.87 + 26, h * 0.3);
      g.lineTo(w * 0.87 - 20, h * 0.3 + 18);
      g.fill();
      ribs(w, h, 9);
      grime(w, h);
    });
    cell('boxB', (w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#1d66b0');
      q.addColorStop(1, '#0f4483');
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.14)';
      for (let i = 0; i < 24; i++) {
        g.beginPath();
        g.arc(R() * w, h * (0.4 + R() * 0.6), 5 + R() * 24, 0, 7);
        g.fill();
      }
      g.save();
      g.translate(w * 0.82, h * 0.52);
      for (let i = -3; i <= 3; i++) {
        g.save();
        g.rotate(i * 0.36);
        g.fillStyle = i % 2 ? '#f6b7cd' : '#f9d3e0';
        g.beginPath();
        g.moveTo(0, 40);
        g.bezierCurveTo(-34, 0, -20, -56, 0, -76);
        g.bezierCurveTo(20, -56, 34, 0, 0, 40);
        g.fill();
        g.restore();
      }
      g.restore();
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = '#fff';
      g.font = kh(62);
      g.fillText('ទឹកសុទ្ធ ផ្កាឈូក', 28, h * 0.34, w * 0.62);
      g.font = kh(27);
      g.fillStyle = '#cfe6fb';
      g.fillText('LOTUS DRINKING WATER', 30, h * 0.58, w * 0.6);
      g.fillStyle = '#fff';
      g.fillRect(30, h * 0.72, w * 0.5, 4);
      ribs(w, h, 9);
      grime(w, h);
    });
    cell('boxC', (w, h) => {
      g.fillStyle = '#cfd3d4';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const x = (i * w) / 46;
        const q = g.createLinearGradient(x, 0, x + w / 46, 0);
        q.addColorStop(0, 'rgba(255,255,255,.4)');
        q.addColorStop(0.5, 'rgba(90,96,100,.22)');
        q.addColorStop(1, 'rgba(60,66,70,.34)');
        g.fillStyle = q;
        g.fillRect(x, 0, w / 46, h);
      }
      g.fillStyle = '#b3282d';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = kh(52);
      g.fillText('គ្រឿងសំណង់ រុងរឿង', w / 2, h * 0.38, w * 0.8);
      g.font = kh(23);
      g.fillStyle = '#2a2d30';
      g.fillText('RUNG ROEUNG BUILDING SUPPLY', w / 2, h * 0.6, w * 0.76);
      ribs(w, h, 5);
      grime(w, h, 70);
    });
    cell('doors', (w, h) => {
      g.fillStyle = '#e4e6e4';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#6d7174';
      g.lineWidth = 9;
      g.strokeRect(5, 5, w - 10, h - 10);
      g.fillStyle = '#26282a';
      g.fillRect(w / 2 - 2, 8, 4, h - 16);
      g.strokeStyle = 'rgba(60,64,66,.35)';
      g.lineWidth = 3;
      for (const s of [0, 1]) g.strokeRect(20 + s * (w / 2 - 4), 24, w / 2 - 36, h - 48);
      for (const x of [0.4, 0.6]) {
        g.fillStyle = '#8c9194';
        g.fillRect(w * x - 4, 6, 8, h - 12);
        g.fillStyle = '#3c3f41';
        g.fillRect(w * x - 8, h * 0.62, 16, 8);
        g.fillStyle = '#aab0b3';
        g.fillRect(w * x - (x < 0.5 ? 40 : 0), h * 0.62 + 1, 40, 6);
      }
      for (const y of [0.12, 0.5, 0.88])
        for (const x of [4, w - 24]) {
          g.fillStyle = '#565a5d';
          g.fillRect(x, h * y, 20, 10);
        }
      g.fillStyle = '#c22';
      g.fillRect(20, h - 30, 60, 9);
      g.fillRect(w - 80, h - 30, 60, 9);
      grime(w, h, 40);
    });
    cell('carton', (w, h) => {
      g.fillStyle = '#b98d5c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 300; i++) {
        g.fillStyle = `rgba(80,50,20,${R() * 0.1})`;
        g.fillRect(R() * w, R() * h, 30, 1);
      }
      g.fillStyle = '#d8c08e';
      g.fillRect(0, h * 0.46, w, h * 0.1);
      g.fillStyle = 'rgba(50,30,16,.75)';
      g.font = kh(26);
      g.textAlign = 'center';
      g.fillText('មី ៣០ កញ្ចប់', w * 0.5, h * 0.33);
      g.fillRect(w * 0.1, h * 0.7, 26, 30);
      g.fillRect(w * 0.1 + 34, h * 0.7, 26, 30);
      g.strokeStyle = 'rgba(60,36,14,.6)';
      g.lineWidth = 3;
      g.strokeRect(1, 1, w - 2, h - 2);
    });
    cell('tarp', (w, h) => {
      g.fillStyle = '#d6d6d6';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        const x = R() * w,
          y = R() * h,
          a = R() * 3,
          l = 20 + R() * 60;
        g.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,.4)' : 'rgba(30,36,46,.25)';
        g.lineWidth = 1 + R() * 5;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + cos(a) * l, y + sin(a) * l);
        g.stroke();
      }
      g.strokeStyle = 'rgba(0,0,0,.09)';
      g.lineWidth = 1;
      for (let i = 0; i < w; i += 5) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, h);
        g.stroke();
      }
    });
    cell('sack', (w, h) => {
      g.fillStyle = '#e9e4d6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(120,110,90,.18)';
      for (let i = 0; i < w; i += 4) g.fillRect(i, 0, 1.4, h);
      for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 1.4);
      g.fillStyle = '#2c7a45';
      g.font = kh(20);
      g.textAlign = 'center';
      g.fillText('អង្ករ', w / 2, h * 0.5);
      g.fillStyle = '#b5322c';
      g.fillRect(12, h * 0.62, w - 24, 5);
    });
    cell('check', (w, h) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = 'rgba(20,24,40,.40)';
        g.fillRect((i * w) / 9, 0, w / 20, h);
        g.fillRect(0, (i * h) / 9, w, h / 20);
        g.fillStyle = 'rgba(255,250,235,.4)';
        g.fillRect(((i + 0.7) * w) / 9, 0, 1, h);
      }
    });
    cell('batik', (w, h) => {
      g.fillStyle = '#bdb4b6';
      g.fillRect(0, 0, w, h);
      for (let j = 0; j < 12; j++)
        for (let i = 0; i < 9; i++) {
          const x = ((i + 0.5 + (j % 2) / 2) * w) / 9,
            y = ((j + 0.5) * h) / 12;
          for (let k = 0; k < 5; k++) {
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(x + 2.3 * cos(k * 1.257), y + 2.3 * sin(k * 1.257), 1.6, 0, 7);
            g.fill();
          }
          g.fillStyle = '#f3d77a';
          g.beginPath();
          g.arc(x, y, 1.1, 0, 7);
          g.fill();
        }
    });
    cell('stripe', (w, h) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(24,28,44,.62)';
      for (let i = 0; i < 11; i++) g.fillRect(0, (i * h) / 11, w, h / 28);
    });
    const folds = (w, h, n, a) => {
      for (let i = 0; i < n; i++) {
        const x = R() * w,
          y = R() * h;
        g.strokeStyle = R() < 0.6 ? `rgba(30,26,30,${a * R()})` : `rgba(255,255,255,${a * R()})`;
        g.lineWidth = 2 + R() * 7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 10 * R(), y + 14, x + (R() - 0.5) * 30, y + 16 + R() * 26);
        g.stroke();
      }
    };
    cell('folds', (w, h) => {
      g.fillStyle = '#ececec';
      g.fillRect(0, 0, w, h);
      folds(w, h, 46, 0.17);
    });
    cell('denim', (w, h) => {
      g.fillStyle = '#dcdcdc';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.25)' : 'rgba(20,24,40,.16)';
        g.fillRect(R() * w, R() * h, 1.2, 5);
      }
      folds(w, h, 26, 0.26);
      g.fillStyle = 'rgba(20,20,30,.4)';
      g.fillRect(w * 0.25, 0, 2, h);
      g.fillRect(w * 0.75, 0, 2, h);
    });
    cell('knit', (w, h) => {
      g.fillStyle = '#e6e6e6';
      g.fillRect(0, 0, w, h);
      folds(w, h, 30, 0.24);
      g.fillStyle = '#fff';
      g.fillRect(w * 0.465, 0, w * 0.07, h * 0.3);
      g.fillStyle = 'rgba(0,0,0,.45)';
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(w * 0.5, h * (0.06 + i * 0.09), 1.8, 0, 7);
        g.fill();
      }
      g.fillStyle = 'rgba(0,0,0,.16)';
      g.fillRect(w * 0.58, h * 0.24, w * 0.12, 2);
    });
    cell('krama', (w, h) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i % 2 && j % 2 ? '#8d1420' : i % 2 || j % 2 ? '#d08088' : '#fff8f4';
          g.fillRect((i * w) / 12, (j * h) / 9, w / 12 + 1, h / 9 + 1);
        }
    });
    cell('fruit', (w, h) => {
      g.fillStyle = '#3c3a1c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const x = R() * w,
          y = R() * h,
          r = 5 + R() * 4,
          c = [
            ['#ffd23c', '#c07a10'],
            ['#8ec641', '#3d6e18'],
            ['#ff8a35', '#b84a10'],
          ][floor((x / w) * 3) % 3],
          q = g.createRadialGradient(x - 2, y - 2, 1, x, y, r);
        q.addColorStop(0, c[0]);
        q.addColorStop(1, c[1]);
        g.fillStyle = q;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
    });
    cell('delivery', (w, h) => {
      g.fillStyle = '#f2f2f2';
      g.fillRect(0, 0, w, h);
      folds(w, h, 16, 0.12);
      g.strokeStyle = 'rgba(0,0,0,.4)';
      g.lineWidth = 2;
      g.strokeRect(6, 6, w - 12, h - 12);
      g.setLineDash([5, 4]);
      g.strokeRect(11, 11, w - 22, h - 22);
      g.setLineDash([]);
      g.fillStyle = '#d9dde0';
      g.fillRect(6, h * 0.8, w - 12, 9);
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.roundRect(w * 0.17, h * 0.24, w * 0.66, h * 0.36, 8);
      g.fill();
      g.fillStyle = '#26282c';
      g.font = kh(34);
      g.fillText('ដឹកម្ហូប', w / 2, h * 0.38, w * 0.6);
      g.font = kh(15);
      g.fillText('HOT FOOD', w / 2, h * 0.53);
    });
  });
  _atlas = new THREE.CanvasTexture(cv);
  _atlas.colorSpace = THREE.SRGBColorSpace;
  _atlas.anisotropy = 8;
  return _atlas;
}

// ================================================================== materials
const HOOK = {
  vp: '#include <common>\nattribute vec4 fx;varying vec4 vFx;',
  fp: '#include <common>\nvarying vec4 vFx;',
};
function solidShader(s) {
  s.vertexShader = s.vertexShader
    .replace('#include <common>', HOOK.vp)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx=fx;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', HOOK.fp)
    .replace(
      '#include <map_fragment>',
      'vec3 tx=texture2D(map,vMapUv).rgb;diffuseColor.rgb=tx*mix(vColor.rgb,diffuse,vFx.w);if(!gl_FrontFacing)diffuseColor.rgb=diffuseColor.rgb*.12+.012;',
    )
    .replace('#include <color_fragment>', '')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gl_FrontFacing?vFx.x:.9;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gl_FrontFacing?vFx.y:0.;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vFx.z*4.;');
}
const solids = new Map();
let _glass;
export function solidMat(color = 0xffffff) {
  // one program, one material per paint colour
  if (!solids.has(color)) {
    const m = new THREE.MeshStandardMaterial({
      color,
      map: atlas(),
      vertexColors: true,
      side: THREE.DoubleSide,
      envMapIntensity: 1.15,
    });
    m.onBeforeCompile = solidShader;
    m.customProgramCacheKey = () => 'fleetSolid';
    solids.set(color, m);
  }
  return solids.get(color);
}
function glassMat() {
  if (_glass) return _glass;
  const m = (_glass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.05,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.2,
  }));
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      'float fr=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);float al=mix(diffuseColor.a,1.,fr*.75);outgoingLight=totalDiffuse+totalSpecular/max(al,.25)+vec3(.012,.016,.018);diffuseColor.a=al;\n#include <opaque_fragment>',
    );
  };
  m.customProgramCacheKey = () => 'fleetGlass';
  return m;
}

// ================================================================== geometry kernel: triangle lists of {p,n,t?}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm = a => {
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
// G[row][col] of points; optional T[row][col] cell coordinates; wrap closes the columns.
function grid(G, { wrap = false, mirror = false, uv = false } = {}) {
  const R = G.length,
    C = G[0].length,
    V = G.map((r, j) => r.map((p, i) => ({ p, n: [0, 0, 0], t: uv ? [i / (wrap ? C : C - 1), j / (R - 1)] : null }))),
    out = [],
    K = wrap ? C : C - 1;
  const push = (a, b, c) => {
    const n = cross(sub3(b.p, a.p), sub3(c.p, a.p));
    if (hypot(...n) < 1e-10) return;
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) q.n[k] += n[k];
    out.push([a, b, c]);
  };
  for (let j = 0; j < R - 1; j++)
    for (let i = 0; i < K; i++) {
      const k = (i + 1) % C,
        a = V[j][i],
        b = V[j][k],
        c = V[j + 1][k],
        d = V[j + 1][i];
      const e = hypot(...sub3(a.p, c.p)) <= hypot(...sub3(b.p, d.p));
      if (e) {
        push(a, b, c);
        push(a, c, d);
      } else {
        push(a, b, d);
        push(b, c, d);
      }
    }
  for (const r of V)
    for (const q of r) {
      if (mirror && abs(q.p[0]) < 1e-5) q.n[0] = 0;
      q.n = mirror && hypot(...q.n) < 1e-9 ? [0, 1, 0] : norm(q.n);
    }
  if (uv && wrap)
    for (const t of out)
      if (t.some(v => v.t[0] === 0) && t.some(v => v.t[0] > 0.6))
        for (let i = 0; i < 3; i++) if (t[i].t[0] === 0) t[i] = { ...t[i], t: [1, t[i].t[1]] };
  return out;
}
const vol = T => {
  const m = [0, 0, 0];
  let v = 0;
  for (const t of T) for (const q of t) for (let k = 0; k < 3; k++) m[k] += q.p[k] / T.length / 3;
  for (const [a, b, c] of T) {
    const k = cross(sub3(b.p, m), sub3(c.p, m)),
      d = sub3(a.p, m);
    v += d[0] * k[0] + d[1] * k[1] + d[2] * k[2];
  }
  return v;
};
const turnOver = T => T.map(([a, b, c]) => [a, c, b].map(v => ({ ...v, n: v.n.map(x => -x) })));
const outward = T => (vol(T) < 0 ? turnOver(T) : T);
// Loft through sections {x,y,z,a,w,t,b,e}: half width w, extents t/b along U = cos(a) y + sin(a) z, superellipse exponent e.
function loft(S, { n = 10, sub = 1, cap = [0.5, 0.5], uv = false, tweak } = {}) {
  const D = { x: 0, y: 0, z: 0, a: 0, w: 0.1, t: 0.1, e: 2.3 },
    get = (s, k) => (k === 'b' ? (s.b ?? s.t ?? 0.1) : (s[k] ?? D[k])),
    keys = ['x', 'y', 'z', 'a', 'w', 't', 'b', 'e'];
  const ts = [0];
  S.forEach((s, i) => {
    if (i) {
      const q = S[i - 1];
      ts.push(
        ts[i - 1] + max(0.002, hypot(get(s, 'x') - get(q, 'x'), get(s, 'y') - get(q, 'y'), get(s, 'z') - get(q, 'z'))),
      );
    }
  });
  const fs = keys.map(k => curve(S.map((s, i) => [ts[i], get(s, k)]))),
    R = [];
  const ring = (v, m = 1, dy = 0, dz = 0) =>
    Array.from({ length: n }, (_, j) => {
      const q = (j / n) * 2 * PI,
        s = sin(q),
        c = cos(q),
        x = v[4] * m * sign(s) * abs(s) ** (2 / v[7]),
        u = (c > 0 ? v[5] : v[6]) * m * sign(c) * abs(c) ** (2 / v[7]);
      const p = [v[0] + x, v[1] + u * cos(v[3]) + dy, v[2] + u * sin(v[3]) + dz];
      return tweak ? tweak(p, j, v) : p;
    });
  for (let i = 0; i < ts.length - 1; i++)
    for (let k = i ? 1 : 0; k <= sub; k++) R.push(fs.map(f => f(lerp(ts[i], ts[i + 1], k / sub))));
  const G = R.map(v => ring(v)),
    end = (v, q, d) => {
      const r = min(v[4], v[5], v[6]) * d,
        sg = Math.sign((v[2] - q[2]) * -cos(v[3]) * -1 + (v[1] - q[1]) * -sin(v[3])) || 1,
        dy = -sin(v[3]) * r * sg,
        dz = cos(v[3]) * r * sg;
      return d ? [ring(v, 0.72, dy * 0.72, dz * 0.72), ring(v, 0.001, dy, dz)] : [ring(v, 0.001)];
    };
  const a = cap[0] === null ? [] : end(R[0], R[1], cap[0]),
    b = cap[1] === null ? [] : end(R.at(-1), R.at(-2), cap[1]);
  if (cap[0] === 0 || cap[1] === 0) {
    const T = outward(grid([...(cap[0] ? a.reverse() : []), ...G, ...(cap[1] ? b : [])], { wrap: true, uv }));
    const flat = (ring, c, s) => {
      const N = norm(cross(sub3(ring[1], ring[0]), sub3(ring[2], ring[0]))),
        cen = c,
        dir = sub3(cen, s),
        k = dir[0] * N[0] + dir[1] * N[1] + dir[2] * N[2] >= 0 ? 1 : -1,
        nn = N.map(x => x * k);
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % n],
          t = [cen, p, q].map(p => ({ p, n: nn, t: uv ? [0.5, 0.5] : null }));
        const m = cross(sub3(p, cen), sub3(q, cen));
        T.push(m[0] * nn[0] + m[1] * nn[1] + m[2] * nn[2] > 0 ? t : [t[0], t[2], t[1]]);
      });
    };
    const cen = v => [v[0], v[1], v[2]];
    if (cap[0] === 0) flat(G[0], cen(R[0]), cen(R[1]));
    if (cap[1] === 0) flat(G.at(-1), cen(R.at(-1)), cen(R.at(-2)));
    return T;
  }
  return outward(grid([...a.reverse(), ...G, ...b], { wrap: true, uv }));
}
// Round tube through points; r is a number or one radius per point. flat squeezes it across its first normal (x where possible).
function tube(P, r, { n = 6, sub = 1, flat = 1, cap = 0.5, uv = false } = {}) {
  const V = P.map(p => new THREE.Vector3(...p)),
    c = V.length > 2 ? new THREE.CatmullRomCurve3(V, false, 'centripetal') : new THREE.LineCurve3(V[0], V[1]),
    N = (P.length - 1) * sub,
    rf = Array.isArray(r) ? curve(r.map((q, i) => [i / (r.length - 1), q])) : () => r;
  const T = new THREE.Vector3(),
    X = new THREE.Vector3(),
    Y = new THREE.Vector3(),
    G = [];
  let up = null;
  for (let i = 0; i <= N; i++) {
    const p = c.getPoint(i / N);
    c.getTangent(i / N, T);
    if (!up) up = abs(T.x) > 0.8 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    X.copy(up).addScaledVector(T, -up.dot(T)).normalize();
    up.copy(X);
    Y.crossVectors(T, X);
    const q = rf(i / N);
    const ring = (m, d) =>
      Array.from({ length: n }, (_, j) => {
        const a = (j / n) * 2 * PI,
          s = q * m * cos(a),
          t = q * m * sin(a) * flat;
        return [
          p.x + X.x * s + Y.x * t + T.x * d,
          p.y + X.y * s + Y.y * t + T.y * d,
          p.z + X.z * s + Y.z * t + T.z * d,
        ];
      });
    if (i === 0 && cap !== null) G.push(ring(0.001, -q * cap));
    G.push(ring(1, 0));
    if (i === N && cap !== null) G.push(ring(0.001, q * cap));
  }
  return outward(grid(G, { wrap: true, uv }));
}
// Solid of revolution about x: profile [[radius, x], ...]. breaks: indices where the shading creases.
function turn(prof, n = 16, { breaks = [], uv = false } = {}) {
  const out = [],
    cut = [0, ...breaks, prof.length - 1];
  for (let k = 0; k < cut.length - 1; k++) {
    const s = prof.slice(cut[k], cut[k + 1] + 1);
    if (s.length > 1)
      out.push(
        ...grid(
          s.map(([r, x]) =>
            Array.from({ length: n }, (_, j) => [x, r * cos((j / n) * 2 * PI), r * sin((j / n) * 2 * PI)]),
          ),
          { wrap: true, uv },
        ),
      );
  }
  return outward(out);
}
// Box with eased edges: flat faces keep flat shading and the bevels roll between them. y is the bottom.
function rbox(w, h, d, r = 0.01) {
  const out = [],
    H = [w / 2, h / 2, d / 2],
    rr = min(r, ...H.map(v => v * 0.98)),
    at = (s, ax) => ({
      p: s.map((v, k) => v * (H[k] - (k === ax ? 0 : rr)) + (k === 1 ? h / 2 : 0)),
      n: [0, 1, 2].map(k => (k === ax ? s[k] : 0)),
      t: [0.5 + s[ax === 0 ? 2 : 0] * 0.49, 0.5 + s[1] * 0.49],
    });
  const tri = (a, b, c) => {
    const m = cross(sub3(b.p, a.p), sub3(c.p, a.p)),
      s = m[0] * (a.n[0] + b.n[0] + c.n[0]) + m[1] * (a.n[1] + b.n[1] + c.n[1]) + m[2] * (a.n[2] + b.n[2] + c.n[2]);
    out.push(s > 0 ? [a, b, c] : [a, c, b]);
  };
  for (let ax = 0; ax < 3; ax++)
    for (const s of [-1, 1]) {
      const u = (ax + 1) % 3,
        v = (ax + 2) % 3,
        P = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) => {
          const q = [0, 0, 0];
          q[ax] = s;
          q[u] = a;
          q[v] = b;
          const o = at(q, ax);
          o.t = [
            ax === 0 ? 0.5 - (s * q[2]) / 2 : 0.5 + ((ax === 2 ? s : 1) * q[0]) / 2,
            ax === 1 ? 0.5 + q[2] / 2 : 0.5 + q[1] / 2,
          ];
          return o;
        });
      tri(P[0], P[1], P[2]);
      tri(P[0], P[2], P[3]);
    }
  if (r > 0) {
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3,
        v = (ax + 2) % 3;
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          const q = (e, f) => {
            const s = [0, 0, 0];
            s[ax] = e;
            s[u] = a;
            s[v] = b;
            return at(s, f);
          };
          const A = q(-1, u),
            B = q(1, u),
            C = q(1, v),
            D = q(-1, v);
          tri(A, B, C);
          tri(A, C, D);
        }
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) for (const c of [-1, 1]) tri(at([a, b, c], 0), at([a, b, c], 1), at([a, b, c], 2));
  }
  return out;
}
const move = (T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
  const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(s, s, s),
    ),
    e = m.elements,
    r = new THREE.Matrix3().setFromMatrix4(m).elements;
  const f = ({ p, n, t }) => ({
    p: [
      e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12],
      e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13],
      e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14],
    ],
    n: norm([
      r[0] * n[0] + r[3] * n[1] + r[6] * n[2],
      r[1] * n[0] + r[4] * n[1] + r[7] * n[2],
      r[2] * n[0] + r[5] * n[1] + r[8] * n[2],
    ]),
    t,
  });
  return T.map(t => [f(t[0]), f(t[1]), f(t[2])]);
};
const quad = (a, b, c, d) => {
  const n = norm(cross(sub3(b, a), sub3(c, a))),
    V = [
      [a, [0, 0]],
      [b, [1, 0]],
      [c, [1, 1]],
      [d, [0, 1]],
    ].map(([p, t]) => ({ p, n, t }));
  return [
    [V[0], V[1], V[2]],
    [V[0], V[2], V[3]],
  ];
};
const card = (w, h, x, y, z, ry = 0, rx = 0) =>
  move(quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]), x, y, z, rx, ry);
// Exact cut of a surface by a convex outline seen along one axis. cut = border edges of the inside, in winding order.
const VIEW = { side: p => [p[2], p[1]], front: p => [p[0], p[1]], top: p => [p[0], p[2]] };
function clip(T, view, poly, ok) {
  const pr = VIEW[view];
  let A = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i],
      b = poly[(i + 1) % n];
    A += a[0] * b[1] - b[0] * a[1];
  }
  const s = sign(A),
    E = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i],
      b = poly[(i + 1) % n],
      l = hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-6) E.push([((b[1] - a[1]) / l) * s, (-(b[0] - a[0]) / l) * s, a, l]);
  }
  E.sort((a, b) => b[3] - a[3]);
  const O = [],
    I = [],
    cut = [],
    D = (e, q) => (q[0] - e[2][0]) * e[0] + (q[1] - e[2][1]) * e[1],
    mv = (a, b, t) => ({ p: mix(a.p, b.p, t), n: norm(mix(a.n, b.n, t)), t: null, q: mix(a.q, b.q, t) }),
    fan = (P, to) => {
      for (let i = 1; i < P.length - 1; i++) to.push([P[0], P[i], P[i + 1]]);
    };
  for (const t of T) {
    if (ok && !ok(t)) {
      O.push(t);
      continue;
    }
    let c = t.map(v => ({ ...v, q: pr(v.p) }));
    if (E.some(e => c.every(v => D(e, v.q) > -1e-5))) {
      O.push(t);
      continue;
    }
    const outs = [];
    for (const e of E) {
      const d = c.map(v => D(e, v.q));
      if (d.every(x => x < 1e-5)) continue;
      if (d.every(x => x > -1e-5)) {
        c = null;
        break;
      }
      const a = [],
        b = [];
      for (let i = 0; i < c.length; i++) {
        const j = (i + 1) % c.length;
        (d[i] <= 0 ? a : b).push(c[i]);
        if (d[i] <= 0 !== d[j] <= 0) {
          const x = mv(c[i], c[j], d[i] / (d[i] - d[j]));
          a.push(x);
          b.push(x);
        }
      }
      outs.push(b);
      c = a;
    }
    if (!c || c.length < 3) {
      O.push(t);
      continue;
    }
    outs.forEach(o => fan(o, O));
    fan(c, I);
    for (let i = 0; i < c.length; i++) {
      const a = c[i],
        b = c[(i + 1) % c.length];
      if (E.some(e => abs(D(e, a.q)) < 1e-4 && abs(D(e, b.q)) < 1e-4) && hypot(...sub3(a.p, b.p)) > 1e-4)
        cut.push([a, b]);
    }
  }
  return { in: I, out: O, cut };
}
const walls = (cut, f) =>
  cut.flatMap(([a, b]) => {
    const A = f(a.p, a.n),
      B = f(b.p, b.n),
      n = norm(cross(sub3(b.p, a.p), sub3(B, a.p))),
      V = p => ({ p, n, t: null });
    return [
      [V(a.p), V(b.p), V(B)],
      [V(a.p), V(B), V(A)],
    ];
  });
const push = (T, f) => T.map(t => t.map(v => ({ ...v, p: f(v.p, v.n) })));

// ================================================================== mesh builder
const col = new Map(),
  lin = h => {
    if (!col.has(h)) {
      const c = new THREE.Color(h);
      col.set(h, [c.r, c.g, c.b]);
    }
    return col.get(h);
  };
class Mesh3 {
  constructor() {
    this.buf = new Float32Array(15 * 6144);
    this.n = 0;
    this.g = [];
    this.dust = 0;
    this.limb = null;
    this.z = [];
    this.pre = null;
  }
  // cell: atlas cell for coordinates carried by the triangles; uv: (p, n) => [u, v] in the atlas; both: mirror to -x too
  add(T, f, { both = false, cell = null, uv = null, x = 0, y = 0, z = 0 } = {}) {
    const c = lin(f.c),
      d = lin(DUST),
      pk = f.k;
    let U = null;
    if (uv) {
      U = T.map(t => {
        const a = norm([0, 1, 2].map(k => t[0].n[k] + t[1].n[k] + t[2].n[k])),
          q = [0, 1, 2].map(k => (t[0].p[k] + t[1].p[k] + t[2].p[k]) / 3);
        return t.map(v => uv(v.p, a, q));
      });
    }
    if (this.pre) T = this.pre(T);
    this.room(T.length * (both ? 90 : 45));
    const A = this.buf;
    let o = this.n;
    for (let s = 1; s >= (both ? -1 : 1); s -= 2)
      for (let i = 0; i < T.length; i++) {
        const t = T[i];
        for (let e = 0; e < 3; e++) {
          const m = s > 0 || e === 0 ? e : 3 - e,
            v = t[m],
            p = v.p,
            n = v.n,
            u = U ? U[i][m] : cell && v.t ? uvOf(cell, v.t[0], v.t[1]) : WUV,
            k = this.dust ? this.dust * sm(0.6, 0.14, p[1] + y) * (pk ? 0.58 : 0.38) : 0,
            q = pk ? 1 : k;
          A[o] = s * (p[0] + x);
          A[o + 1] = p[1] + y;
          A[o + 2] = p[2] + z;
          A[o + 3] = s * n[0];
          A[o + 4] = n[1];
          A[o + 5] = n[2];
          A[o + 6] = u[0];
          A[o + 7] = u[1];
          A[o + 8] = lerp(c[0], d[0], q);
          A[o + 9] = lerp(c[1], d[1], q);
          A[o + 10] = lerp(c[2], d[2], q);
          A[o + 11] = lerp(f.r, 0.85, min(1, k * 1.5));
          A[o + 12] = f.m * (1 - k);
          A[o + 13] = f.e;
          A[o + 14] = pk * (1 - k);
          o += 15;
          if (this.limb !== null) this.z.push(this.limb, f.tint || 0);
        }
      }
    this.n = o;
    return this;
  }
  glass(T, c = 0x0b1214, a = 0.62, both = false) {
    const q = lin(c);
    for (const s of both ? [1, -1] : [1])
      for (const t of T)
        for (const v of s > 0 ? t : [t[0], t[2], t[1]])
          this.g.push(s * v.p[0], v.p[1], v.p[2], s * v.n[0], v.n[1], v.n[2], q[0], q[1], q[2], a);
    return this;
  }
  get a() {
    return this.buf.subarray(0, this.n);
  }
  merge(m) {
    const a = m.a;
    this.room(a.length);
    this.buf.set(a, this.n);
    this.n += a.length;
  }
  room(k) {
    if (this.n + k > this.buf.length) {
      const b = new Float32Array(max(this.buf.length * 2, this.n + k));
      b.set(this.a);
      this.buf = b;
    }
  }
  part(k) {
    if (this.limb !== null) this.limb = { torso: 0, legL: 1, legR: 2, armL: 3, armR: 4 }[k];
  }
  geometry() {
    if (this.limb !== null) {
      const a = [];
      for (let i = 0, j = 0; i < this.a.length; i += 15, j += 2)
        a.push(...this.a.slice(i, i + 15), this.z[j], this.z[j + 1]);
      return weld(a, 17, [
        ['position', 0, 3],
        ['normal', 3, 3],
        ['uv', 6, 2],
        ['color', 8, 3],
        ['fx', 11, 4],
        ['limb', 15, 2],
      ]);
    }
    return weld(this.a, 15, [
      ['position', 0, 3],
      ['normal', 3, 3],
      ['uv', 6, 2],
      ['color', 8, 3],
      ['fx', 11, 4],
    ]);
  }
  glassGeometry() {
    return this.g.length
      ? weld(this.g, 10, [
          ['position', 0, 3],
          ['normal', 3, 3],
          ['color', 6, 4],
        ])
      : null;
  }
  get tris() {
    return this.n / 45 + this.g.length / 30;
  }
}
function weld(a, S, layout) {
  // index equal vertices
  const A = new Float32Array(a),
    n = A.length / S,
    B = new Int32Array(A.buffer),
    size = 1 << Math.ceil(Math.log2(n * 2 + 2)),
    tab = new Int32Array(size).fill(-1),
    id = new Uint32Array(n),
    keep = [];
  for (let i = 0; i < A.length; i++) A[i] = rnd(A[i] * 1e5) / 1e5 + 0;
  for (let i = 0; i < n; i++) {
    let h = 0;
    for (let k = 0; k < S; k++) h = Math.imul(h ^ B[i * S + k], 0x9e3779b1) ^ (h >>> 13);
    h = (h ^ (h >>> 16)) & (size - 1);
    for (;;) {
      const j = tab[h];
      if (j < 0) {
        tab[h] = keep.length;
        id[i] = keep.length;
        keep.push(i);
        break;
      }
      const o = keep[j];
      let eq = true;
      for (let k = 0; k < S; k++)
        if (B[o * S + k] !== B[i * S + k]) {
          eq = false;
          break;
        }
      if (eq) {
        id[i] = j;
        break;
      }
      h = (h + 1) & (size - 1);
    }
  }
  const g = new THREE.BufferGeometry(),
    m = keep.length;
  for (const [name, o, w] of layout) {
    const q = new Float32Array(m * w);
    for (let i = 0; i < m; i++) for (let k = 0; k < w; k++) q[i * w + k] = A[keep[i] * S + o + k];
    g.setAttribute(name, new THREE.BufferAttribute(q, w));
  }
  g.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(id) : id, 1));
  return g;
}
// Distance version, one draw call: vertices are clustered on a coarse lattice, windows become dark gloss, wheels are fixed.
const LOD_AT = 38;
function farGeometry(B, axles, q) {
  const M = new Mesh3(),
    rep = new Map(),
    K = [0, 0, 0],
    v = new Float32Array(45);
  const put = () => {
    for (let k = 0; k < 3; k++)
      K[k] =
        (rnd(v[k * 15] / q[0]) + 60) * 1e6 + (rnd(v[k * 15 + 1] / q[1]) + 60) * 1e3 + rnd(v[k * 15 + 2] / q[2]) + 200;
    if (K[0] === K[1] || K[1] === K[2] || K[0] === K[2]) return;
    for (let k = 0; k < 3; k++) {
      let p = rep.get(K[k]);
      if (!p) rep.set(K[k], (p = [v[k * 15], v[k * 15 + 1], v[k * 15 + 2]]));
      v[k * 15] = p[0];
      v[k * 15 + 1] = p[1];
      v[k * 15 + 2] = p[2];
    }
    M.room(45);
    M.buf.set(v, M.n);
    M.n += 45;
  };
  for (const [d, x, y, z] of [[B.a, 0, 0, 0], ...axles.map(x => [x.mesh.a, x.x || 0, x.y, x.z])])
    for (let i = 0; i < d.length; i += 45) {
      v.set(d.subarray(i, i + 45));
      for (let k = 0; k < 45; k += 15) {
        v[k] += x;
        v[k + 1] += y;
        v[k + 2] += z;
      }
      put();
    }
  const g = B.g,
    dk = [...WUV, 0.012, 0.015, 0.018, 0.1, 0, 0, 0];
  for (let i = 0; i < g.length; i += 30) {
    for (let k = 0; k < 3; k++) {
      for (let e = 0; e < 6; e++) v[k * 15 + e] = g[i + k * 10 + e];
      v.set(dk, k * 15 + 6);
    }
    put();
  }
  return M.geometry();
}
// Wheels roll with the distance the vehicle has really covered since the last frame.
function roll() {
  const e = this.matrixWorld.elements,
    u = this.userData,
    x = e[12],
    z = e[14];
  if (u.x !== undefined) {
    const d = (x - u.x) * e[8] + (z - u.z) * e[10];
    if (d && abs(d) < 4)
      for (const a of u.axles) {
        a.rotation.x = (a.rotation.x + d / a.userData.r) % (2 * PI);
      }
  }
  u.x = x;
  u.z = z;
}
const made = new Map();
// Build once per key; every call returns a light Group that shares geometry and materials.
let empty = false; // while true, models are built without anyone inside
function assemble(key, color, build) {
  if (empty) key = 'empty-' + key;
  if (!made.has(key)) {
    const B = new Mesh3(),
      axles = build(B) || [];
    made.set(key, {
      far: farGeometry(B, axles, B.cell || [0.13, 0.105, 0.2]),
      solid: B.geometry(),
      glass: B.glassGeometry(),
      axles: axles.map(a => ({ ...a, geo: a.mesh.geometry() })),
      tris: rnd(B.tris + axles.reduce((s, a) => s + a.mesh.tris, 0)),
    });
  }
  const q = made.get(key),
    root = new THREE.Group(),
    lod = new THREE.LOD(),
    g = new THREE.Group(),
    far = new THREE.Mesh(q.far, solidMat(color));
  far.castShadow = far.receiveShadow = true;
  lod.addLevel(g, 0);
  lod.addLevel(far, LOD_AT, 0.08);
  root.add(lod);
  const M = (geo, m) => {
    const k = new THREE.Mesh(geo, m);
    k.castShadow = !m.transparent;
    k.receiveShadow = true;
    g.add(k);
    return k;
  };
  const s = M(q.solid, solidMat(color));
  s.userData.axles = q.axles.map(a => {
    const k = M(a.geo, solidMat(a.paint ? color : 0xffffff));
    k.position.set(a.x || 0, a.y, a.z);
    k.userData.r = a.r ?? a.y;
    return k;
  });
  s.onBeforeRender = roll;
  if (q.glass) {
    const k = M(q.glass, glassMat());
    k.renderOrder = 2;
  }
  root.userData = { tris: q.tris, calls: g.children.length, farTris: q.far.index.count / 3 };
  return root;
}

// ================================================================== wheels
const tread = (R, w, n) => {
  const out = [],
    V = (i, s) => {
      const a = (i / n) * 2 * PI;
      return { p: [s * w, R * cos(a), R * sin(a)], n: [0, cos(a), sin(a)] };
    };
  for (let i = 0; i < n; i++) {
    const a = { ...V(i, -1), t: [0, 0] },
      b = { ...V(i, 1), t: [0, 1] },
      c = { ...V(i + 1, 1), t: [1, 1] },
      d = { ...V(i + 1, -1), t: [1, 0] };
    out.push([a, c, b], [a, d, c]);
  }
  return out;
};
const TYRE = F(0x2a2927, 0.92);
function carWheel(B, R, W, x, cell, { n = 14, rr = R * 0.66, deep = 0.55, both = true, steel = false } = {}) {
  const w = W / 2,
    o = { both, x },
    s = move,
    put = (T, f, k = {}) => B.add(s(T, x), f, { both, ...k });
  put(tread(R, w * 0.74, n), TYRE, { cell: 'tread' });
  put(
    turn(
      [
        [R, w * 0.74],
        [R * 0.965, w * 0.97],
        [rr, w * 0.9],
      ],
      n,
    ),
    TYRE,
  );
  put(
    turn(
      [
        [R, -w * 0.74],
        [R * 0.93, -w * 0.98],
        [0.001, -w * 0.5],
      ],
      n,
    ),
    F(0x161615, 0.9),
  );
  put(
    turn(
      [
        [rr, w * 0.9],
        [rr * 0.965, w * 0.96],
        [rr * 0.9, w * deep],
      ],
      n,
    ),
    steel ? F(0xd8d6cf, 0.5, 0.1) : ALLOY,
  );
  const q = rr * 0.915,
    d = grid(
      [
        [q, w * deep],
        [q * 0.6, w * (deep + (steel ? 0.12 : -0.08))],
        [q * 0.25, w * (deep + (steel ? 0.5 : 0.05))],
        [0.0005, w * (deep + (steel ? 0.55 : 0.06))],
      ].map(([r, h]) => Array.from({ length: n }, (_, j) => [h, r * cos((j / n) * 2 * PI), r * sin((j / n) * 2 * PI)])),
      { wrap: true },
    );
  put(d[0][0].n[0] < 0 ? turnOver(d) : d, steel ? F(0xffffff, 0.55, 0.15) : F(0xf4f6f8, 0.3, 0.55), {
    uv: p => uvOf(cell, 0.5 + p[2] / q / 2, 0.5 + p[1] / q / 2),
  });
}
const carAxle = (R, W, track, z, cell, o) => {
  const B = new Mesh3();
  B.dust = 0;
  carWheel(B, R, W, track - W / 2, cell, o);
  return { mesh: B, y: R, z };
};

// ================================================================== people
const SKIN = [0xc68e63, 0xb67c52, 0xa56b44, 0xd19c72],
  HAIR = 0x15110f;
function ik(a, b, l1, l2, pole) {
  const A = new THREE.Vector3(...a),
    D = new THREE.Vector3(...b).sub(A),
    d = min(D.length(), (l1 + l2) * 0.999);
  D.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    p = new THREE.Vector3(...pole);
  p.addScaledVector(D, -p.dot(D)).normalize();
  return A.addScaledVector(D, k)
    .addScaledVector(p, Math.sqrt(max(0, l1 * l1 - k * k)))
    .toArray();
}
// j: { hip:[y,z], lean, look, hand:[l,r], foot:[l,r], pole } in metres for a full-size adult; s scales the figure about its hip.
// w: clothes. lod 0 is for people seen up close, 1 for riders, 2 for drivers behind glass.
function person(B, j, w = {}, lod = 1) {
  if (empty) return;
  const S = j.s || 1,
    L = j.lean || 0,
    [hy, hz] = j.hip,
    hx = j.x || 0,
    N = [12, 8, 7][lod],
    n2 = [8, 6, 5][lod],
    fem = w.fem,
    tn = (f, k) => ((f.tint = k), f),
    skin = tn(F(w.skin ?? SKIN[0], 0.62), 3),
    shirt = tn(F(w.shirt ?? 0x4d6f92, 0.92), 1),
    pants = tn(F(w.pants ?? 0x2b2e38, 0.92), 2),
    sC = w.cloth || 'folds',
    pC = w.pcloth || 'denim',
    old = B.pre,
    zn = k => B.part?.(k);
  const at = (h, f = 0) => [hx, hy + S * (h * cos(L) - f * sin(L)), hz + S * (h * sin(L) + f * cos(L))],
    sec = (h, W, f, b, e = 2.4, off = 0) => {
      const p = at(h, off);
      return { x: hx, y: p[1], z: p[2], a: PI / 2 + L, w: W * S, t: f * S, b: b * S, e };
    };
  const sh = fem ? 0.162 : 0.182,
    wa = fem ? 0.118 : 0.14,
    hipW = fem ? 0.165 : 0.155;
  zn('torso');
  B.add(
    loft([sec(-0.105, hipW * 0.93, 0.085, 0.11), sec(-0.03, hipW, 0.105, 0.128), sec(0.07, wa * 1.08, 0.1, 0.105)], {
      n: N,
      cap: [0.45, null],
      uv: true,
    }),
    pants,
    { cell: pC },
  );
  const chest = fem ? 0.122 : 0.112,
    T = [
      sec(w.tuck ? 0.03 : -0.08, w.tuck ? wa * 1.06 : hipW * 1.13, 0.124, 0.148),
      sec(-0.02, hipW * 1.06, 0.12, 0.138),
      sec(0.075, wa * 1.1, 0.108, 0.112),
      sec(0.19, wa * 1.05, 0.105, 0.1),
      sec(0.31, (sh + wa) * 0.5 * 1.04, chest, 0.112),
      sec(0.4, sh * 1.0, chest * 0.92, 0.112),
      sec(0.448, sh * 0.9, 0.08, 0.094),
      sec(0.485, sh * 0.62, 0.062, 0.075),
      sec(0.508, 0.075, 0.052, 0.06),
      sec(0.525, 0.06, 0.05, 0.056),
    ];
  B.add(loft(T, { n: N, sub: lod === 0 ? 2 : 1, cap: [0.12, null], uv: true }), shirt, { cell: sC });
  if (w.vest)
    B.add(
      loft(
        [
          sec(0.05, wa * 1.16, 0.118, 0.122),
          sec(0.19, wa * 1.12, 0.115, 0.11),
          sec(0.31, (sh + wa) * 0.53, chest + 0.012, 0.122),
          sec(0.41, sh * 0.93, chest * 0.96, 0.12),
          sec(0.455, sh * 0.72, 0.088, 0.1),
        ],
        { n: N, cap: [null, null] },
      ),
      F(w.vest, 0.8),
    );
  const nk = at(0.5, -0.002),
    HT = j.head ?? 0.16,
    hd = [hx, nk[1] + 0.15 * S, nk[2] + (0.045 + sin(L) * 0.05) * S],
    pitch = j.pitch || 0,
    yaw = j.look || 0;
  B.add(
    tube(
      [at(0.47, -0.004), [hx, nk[1] + 0.045 * S, nk[2] + 0.012 * S], [hx, nk[1] + 0.1 * S, nk[2] + 0.03 * S]],
      [0.058 * S, 0.05 * S, 0.049 * S],
      { n: lod > 1 ? 6 : 8, cap: null },
    ),
    skin,
  );
  {
    // head: chin, jaw, cheeks, brow and crown rings with a small nose
    const old2 = B.pre;
    B.pre = T => {
      T = move(T, hd[0], hd[1], hd[2], pitch, yaw, 0, S * (j.headS || 1));
      return old2 ? old2(T) : T;
    };
    const f = fem ? 0.94 : 1,
      Hs = [
        [-0.117, 0.047, 0.022, 0.027, 0.03],
        [-0.108, 0.04, 0.036 * f, 0.042, 0.055],
        [-0.08, 0.016, 0.053 * f, 0.073, 0.072],
        [-0.052, 0.004, 0.062, 0.089, 0.08],
        [-0.034, 0, 0.0655, 0.0925, 0.084],
        [-0.012, 0, 0.069, 0.0905, 0.092],
        [0.012, 0, 0.071, 0.089, 0.096],
        [0.04, 0, 0.0715, 0.0915, 0.098],
        [0.072, 0, 0.066, 0.082, 0.092],
        [0.098, -0.004, 0.049, 0.058, 0.07],
        [0.113, -0.006, 0.026, 0.032, 0.04],
      ];
    const use = lod > 1 ? Hs.filter((_, i) => ![2, 4, 6, 9].includes(i)) : lod ? Hs.filter((_, i) => i !== 6) : Hs,
      nose = { '-0.052': 0.006, '-0.034': 0.021, '-0.012': 0.01 };
    const H = loft(
      use.map(([y, z, a, t, b]) => ({ y, z, a: PI / 2, w: a, t, b, e: 2.15 })),
      {
        n: [12, 10, 8][lod],
        cap: [0.4, 0.4],
        tweak: (p, i, v) =>
          i === 0 && v[0] === 0
            ? [
                p[0],
                p[1],
                p[2] + (nose[(rnd(v[1] * 1000) / 1000).toFixed(3)] || nose[String(rnd(v[1] * 1000) / 1000)] || 0),
              ]
            : p,
      },
    );
    const cell = fem ? 'faceF' : 'faceM',
      skirt = (c, d, m, o) =>
        B.add(
          walls(c, (p, n) => [p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d]),
          m,
          o,
        ),
      grow =
        (d, k = 1) =>
        (p, n) => [p[0] * k + n[0] * d, p[1] + n[1] * d, p[2] * k + n[2] * d];
    B.add(H, skin, {
      uv: (p, a, c) => (c[2] > 0.015 && a[2] > 0.12 ? uvOf(cell, 0.5 + p[0] / 0.17, 0.5 + p[1] / 0.25) : WUV),
    });
    if (lod < 2)
      B.add(
        loft(
          [
            { x: 0.068, y: -0.012, z: -0.012, w: 0.01, t: 0.03, b: 0.026 },
            { x: 0.08, y: -0.008, z: -0.022, w: 0.008, t: 0.026, b: 0.022 },
          ].map(s => ({ ...s, a: 0 })),
          { n: 6, cap: [null, 0.3] },
        ),
        skin,
        { both: true },
      );
    if (w.mask) {
      const m = clip(H, 'side', [
        [0.0, -0.1],
        [0.03, -0.012],
        [0.2, -0.012],
        [0.2, -0.2],
        [0.03, -0.2],
      ]).in;
      B.add(push(m, grow(0.005)), F(w.mask, 0.9), { cell: 'folds' });
      B.add(
        tube(
          [
            [0.066, -0.03, 0.02],
            [0.074, -0.02, -0.02],
          ],
          0.0018,
          { n: 3, cap: null },
        ),
        F(w.mask, 0.9),
        { both: true },
      );
    }
    const hat = w.hat;
    if (hat === 'helmet' || hat === 'full') {
      // half shell with peak, or a rounder shell with a visor
      const G = [];
      for (let i = 0; i <= 5; i++) {
        const a = (i / 5) * 1.98 + 0.02;
        G.push(
          Array.from({ length: 12 }, (_, k) => {
            const b = (k / 12) * 2 * PI;
            return [
              0.108 * sin(a) * sin(b),
              0.035 + 0.112 * cos(a),
              -0.006 + (cos(b) > 0 ? 0.122 : 0.13) * sin(a) * cos(b),
            ];
          }),
        );
      }
      const D = outward(grid(G, { wrap: true })),
        side =
          hat === 'full'
            ? [
                [0.3, 0.062],
                [0.045, 0.055],
                [0.03, -0.05],
                [-0.06, -0.085],
                [-0.3, -0.085],
                [-0.3, 0.4],
                [0.3, 0.4],
              ]
            : null;
      const a =
          hat === 'full'
            ? clip(D, 'side', [
                [-0.3, -0.085],
                [0.028, -0.06],
                [0.04, 0.062],
                [0.04, 0.4],
                [-0.3, 0.4],
              ])
            : clip(D, 'side', [
                [-0.3, -0.045],
                [0.02, -0.015],
                [0.3, 0.058],
                [0.3, 0.4],
                [-0.3, 0.4],
              ]),
        b =
          hat === 'full'
            ? clip(a.out, 'side', [
                [0.03, 0.062],
                [0.3, 0.062],
                [0.3, 0.4],
                [0.03, 0.4],
              ])
            : { in: [], cut: [] },
        hc = F(w.hatC ?? 0xe9e9e6, 0.16);
      B.add([...a.in, ...b.in], hc);
      for (const c of [a.cut, b.cut]) skirt(c, 0.022, F(0x1a1a1c, 0.8));
      if (hat === 'full')
        B.glass(
          B.pre(
            push(
              clip(D, 'side', [
                [0.034, -0.052],
                [0.3, -0.03],
                [0.3, 0.066],
                [0.036, 0.066],
              ]).in,
              grow(0.004),
            ),
          ),
          0x101820,
          0.55,
        );
      else
        B.add(
          push(
            clip(D, 'side', [
              [0.06, 0.03],
              [0.3, 0.072],
              [0.3, 0.05],
              [0.06, 0.012],
            ]).in,
            p => [p[0] * 0.98, p[1] - 0.004, p[2] + 0.035 * sm(0.06, 0.12, p[2])],
          ),
          F(0x1a1a1c, 0.4),
        );
      if (lod < 2)
        B.add(
          tube(
            [
              [0.093, -0.02, 0.0],
              [0.066, -0.08, 0.018],
              [0, -0.121, 0.045],
            ],
            0.0045,
            { n: 4, cap: null },
          ),
          F(0x17171a, 0.8),
          { both: true },
        );
      if (fem)
        B.add(
          loft(
            [
              { y: -0.03, z: -0.09, a: PI / 2, w: 0.055, t: 0.03 },
              { y: -0.12, z: -0.115, a: PI / 2, w: 0.05, t: 0.028 },
              { y: -0.25, z: -0.125, a: PI / 2, w: 0.034, t: 0.018 },
            ],
            { n: 7, uv: true },
          ),
          F(HAIR, 0.55),
          { cell: 'folds' },
        );
    } else {
      const hc = F(w.hair ?? HAIR, 0.5),
        c = clip(
          H,
          'side',
          fem
            ? [
                [-0.3, -0.115],
                [-0.022, -0.1],
                [0.004, 0.0],
                [0.004, 0.4],
                [-0.3, 0.4],
              ]
            : [
                [-0.3, -0.062],
                [-0.018, -0.045],
                [0.004, 0.0],
                [0.004, 0.4],
                [-0.3, 0.4],
              ],
        ),
        d = clip(c.out, 'side', [
          [0.0, -0.006],
          [0.4, 0.386],
          [0.4, 0.5],
          [0.0, 0.5],
        ]),
        V = hat ? 1 : 1.03;
      const up = (p, n) => {
        const k = (0.007 + 0.012 * sm(0.02, 0.11, p[1])) * (hat ? 0.5 : 1);
        return [p[0] * V + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k];
      };
      B.add(push([...c.in, ...d.in], up), hc, { uv: p => uvOf('folds', 0.5 + p[2] * 3, 0.5 + p[0] * 3) });
      B.add(
        walls(
          [...c.cut, ...d.cut].map(([a, b]) => [
            { ...a, p: up(a.p, a.n) },
            { ...b, p: up(b.p, b.n) },
          ]),
          (p, n) => [p[0] - n[0] * 0.014, p[1] - n[1] * 0.014, p[2] - n[2] * 0.014],
        ),
        hc,
      );
      if (fem && w.hairdo !== 'bun')
        B.add(
          loft(
            [
              { y: 0.02, z: -0.088, a: PI / 2, w: 0.062, t: 0.03 },
              { y: -0.1, z: -0.105, a: PI / 2, w: 0.066, t: 0.03 },
              { y: -0.22, z: -0.115, a: PI / 2, w: 0.058, t: 0.024 },
              { y: -0.33, z: -0.118, a: PI / 2, w: 0.036, t: 0.014 },
            ],
            { n: 8, uv: true },
          ),
          hc,
          { cell: 'folds' },
        );
      if (fem && w.hairdo === 'bun')
        B.add(
          loft(
            [
              { y: 0.02, z: -0.105, w: 0.03, t: 0.03 },
              { y: 0.02, z: -0.13, w: 0.038, t: 0.038 },
              { y: 0.02, z: -0.155, w: 0.028, t: 0.028 },
            ],
            { n: 8 },
          ),
          hc,
        );
      if (hat === 'cap') {
        const D = push(
          clip(H, 'side', [
            [-0.3, 0.028],
            [0.3, 0.046],
            [0.3, 0.4],
            [-0.3, 0.4],
          ]).in,
          grow(0.016),
        );
        B.add(D, F(w.hatC ?? 0x26406b, 0.85), { uv: p => uvOf('folds', 0.5 + p[0] * 2, 0.5 + p[2] * 2) });
        B.add(
          loft(
            [
              { y: 0.058, z: 0.085, w: 0.066, t: 0.006, e: 3 },
              { y: 0.055, z: 0.125, w: 0.064, t: 0.005, e: 3 },
              { y: 0.042, z: 0.165, w: 0.045, t: 0.004, e: 3 },
            ],
            { n: 8 },
          ),
          F(w.hatC ?? 0x26406b, 0.85),
        );
      }
      if (hat === 'straw') {
        const G = [
          [0.205, 0.03],
          [0.17, 0.052],
          [0.105, 0.066],
          [0.088, 0.115],
          [0.06, 0.138],
          [0.001, 0.142],
        ].map(([r, y]) =>
          Array.from({ length: 14 }, (_, k) => [
            r * sin((k / 14) * 2 * PI),
            y + (r > 0.16 ? 0.012 * cos((k / 7) * 2 * PI) : 0),
            r * 1.05 * cos((k / 14) * 2 * PI),
          ]),
        );
        B.add(outward(grid(G, { wrap: true, uv: true })), F(0xd8bd83, 0.9), {
          cell: 'sackplain' in CELL ? 'sackplain' : 'folds',
        });
        B.add(
          turn(
            [
              [0.09, 0],
              [0.0905, 0.016],
              [0.088, 0.018],
            ].map(q => q),
            14,
          )
            .map(t => t.map(v => ({ ...v, p: [v.p[2], 0.072 + v.p[0], v.p[1] * 1.05], n: [v.n[2], v.n[0], v.n[1]] })))
            .map(([a, b, c]) => [a, b, c]),
          F(0x7a2430, 0.9),
        );
      }
    }
    B.pre = old2;
    if (w.krama) {
      B.add(
        loft([sec(0.455, 0.1, 0.085, 0.092), sec(0.5, 0.092, 0.088, 0.088), sec(0.545, 0.07, 0.072, 0.07)], {
          n: N,
          cap: [null, null],
          uv: true,
        }),
        F(0xffffff, 0.95),
        { cell: 'krama' },
      );
      B.add(
        loft(
          [
            sec(0.47, 0.045, 0.02, 0.02, 3, 0.095),
            sec(0.36, 0.05, 0.014, 0.014, 3, 0.125),
            sec(0.24, 0.055, 0.01, 0.01, 3, 0.118),
          ],
          { n: 6, uv: true },
        ),
        F(0xffffff, 0.95),
        { cell: 'krama' },
      );
    }
  }
  // arms: sleeve, forearm, hand with thumb
  const sleeve = w.sleeve ?? 0.55;
  [1, -1].forEach((s, i) => {
    const Sh = at(0.415, -0.004);
    Sh[0] += s * sh * S * 0.95;
    const H = j.hand[i],
      W = [H[0], H[1] + 0.02 * S, H[2] - 0.055 * S].map((v, k) => (j.wrist ? j.wrist[i][k] : v)),
      E = ik(Sh, W, 0.285 * S, 0.25 * S, j.elbow ? [s * j.elbow[0], j.elbow[1], j.elbow[2]] : [s * 0.6, -1, -0.35]);
    zn(s > 0 ? 'armL' : 'armR');
    const top = [Sh[0] - s * 0.06 * S, Sh[1] + 0.01 * S, Sh[2]],
      long = sleeve > 1;
    B.add(
      tube(
        long
          ? [top, Sh, mix(Sh, E, 0.55), E, mix(E, W, 0.5), mix(E, W, 0.93)]
          : [top, Sh, mix(Sh, E, 0.4), mix(Sh, E, max(0.45, sleeve))],
        (long ? [0.04, 0.054, 0.05, 0.045, 0.041, 0.035] : [0.04, 0.055, 0.054, 0.056]).map(
          r => r * S * (fem ? 0.9 : 1),
        ),
        { n: n2, uv: true, cap: null },
      ),
      shirt,
      { cell: sC === 'knit' ? 'folds' : sC },
    );
    if (!long)
      B.add(
        tube(
          [mix(Sh, E, max(0.35, sleeve - 0.12)), E, mix(E, W, 0.3), W],
          [0.043, 0.038, 0.04, 0.024].map(r => r * S * (fem ? 0.88 : 1)),
          { n: n2, cap: null },
        ),
        skin,
      );
    if (lod < 2) {
      const d = norm(sub3(H, W)),
        o = (k, y) => [W[0] + d[0] * k * S, W[1] + d[1] * k * S + y * S, W[2] + d[2] * k * S],
        c = j.curl ?? 0.035;
      B.add(
        tube([W, o(0.035, 0.002), o(0.075, -0.004), o(0.1, -c)], [0.029 * S, 0.036 * S, 0.037 * S, 0.026 * S], {
          n: 5,
          flat: 0.56,
          cap: 0.5,
        }),
        skin,
      );
      B.add(
        tube(
          [
            [...o(0.02, 0)].map((v, k) => (k ? v : v - s * 0.022 * S)),
            [...o(0.06, -0.012)].map((v, k) => (k ? v : v - s * 0.042 * S)),
          ],
          [0.013 * S, 0.01 * S],
          { n: 3 },
        ),
        skin,
      );
    }
  });
  // legs
  if (j.foot)
    [1, -1].forEach((s, i) => {
      const Hp = [hx + s * 0.078 * S, hy - 0.035 * S, hz + 0.005 * S],
        Ft = j.foot[i],
        A = [Ft[0], Ft[1] + 0.085 * S, Ft[2] - 0.055 * S],
        K = ik(Hp, A, 0.425 * S, 0.405 * S, j.knee ? [s * j.knee[0], j.knee[1], j.knee[2]] : [s * 0.15, 0.3, 1]),
        bare = w.shorts || w.skirt,
        k = fem ? 0.94 : 1;
      zn(s > 0 ? 'legL' : 'legR');
      const up = mix(Hp, K, -0.02),
        R = [0.092, 0.086, 0.068, 0.062, 0.061, 0.052, 0.046].map(r => r * S * k);
      if (bare) {
        B.add(
          tube(
            [mix(Hp, K, 0.7), K, mix(K, A, 0.3), mix(K, A, 0.65), A],
            [0.062, 0.052, 0.053, 0.038, 0.031].map(r => r * S * k),
            { n: n2, cap: null },
          ),
          skin,
        );
        if (w.shorts)
          B.add(
            tube(
              [up, mix(Hp, K, 0.4), mix(Hp, K, 0.92)],
              [0.094, 0.088, 0.078].map(r => r * S),
              { n: n2, uv: true, cap: 0.2 },
            ),
            pants,
            { cell: pC },
          );
      } else
        B.add(
          tube([up, mix(Hp, K, 0.35), mix(Hp, K, 0.82), K, mix(K, A, 0.28), mix(K, A, 0.7), mix(K, A, 1.0)], R, {
            n: n2,
            uv: true,
            cap: null,
          }),
          pants,
          { cell: pC },
        );
      const p = j.toe || 0,
        fs = (z, y, W, t, b) => ({
          x: Ft[0] + s * 0.006 * S,
          y: Ft[1] + (y - sin(p) * z) * S,
          z: Ft[2] + z * S * cos(p),
          w: W * S,
          t: t * S,
          b: b * S,
          e: 2.5,
        });
      if (w.shoes === 'flip') {
        B.add(tube([mix(K, A, 0.9), [A[0], A[1] - 0.03 * S, A[2] + 0.004]], 0.033 * S, { n: 5, cap: null }), skin);
        B.add(
          loft(
            [
              fs(-0.105, 0.035, 0.027, 0.028, 0.02),
              fs(-0.04, 0.05, 0.032, 0.034, 0.032),
              fs(0.05, 0.034, 0.042, 0.02, 0.016),
              fs(0.125, 0.024, 0.032, 0.01, 0.01),
            ],
            { n: 7, cap: [0.6, 0.5] },
          ),
          skin,
        );
        B.add(
          loft(
            [
              fs(-0.12, 0.009, 0.034, 0.01, 0.009),
              fs(0.0, 0.009, 0.036, 0.01, 0.009),
              fs(0.08, 0.009, 0.046, 0.01, 0.009),
              fs(0.14, 0.01, 0.032, 0.009, 0.009),
            ],
            { n: 6, cap: [0, 0] },
          ),
          F(w.shoeC ?? 0x26374f, 0.9),
        );
        if (lod < 2)
          B.add(
            tube(
              [
                [Ft[0] - s * 0.03 * S, Ft[1] + 0.035 * S, Ft[2] + 0.01 * S],
                [Ft[0], Ft[1] + 0.055 * S, Ft[2] + 0.07 * S],
                [Ft[0] + s * 0.04 * S, Ft[1] + 0.035 * S, Ft[2] + 0.01 * S],
              ],
              0.006 * S,
              { n: 4, cap: null },
            ),
            F(w.shoeC ?? 0x26374f, 0.9),
          );
      } else {
        B.add(
          loft(
            [
              fs(-0.115, 0.05, 0.031, 0.034, 0.034),
              fs(-0.06, 0.06, 0.037, 0.044, 0.042),
              fs(0.02, 0.05, 0.041, 0.04, 0.034),
              fs(0.085, 0.036, 0.046, 0.024, 0.022),
              fs(0.145, 0.03, 0.032, 0.014, 0.016),
            ],
            { n: 7, cap: [0.4, 0.6] },
          ),
          F(w.shoeC ?? 0x2c2d31, 0.7),
        );
        B.add(
          loft(
            [
              fs(-0.125, 0.012, 0.034, 0.013, 0.012),
              fs(-0.02, 0.012, 0.04, 0.012, 0.012),
              fs(0.075, 0.012, 0.05, 0.012, 0.012),
              fs(0.155, 0.014, 0.034, 0.01, 0.01),
            ],
            { n: 6, cap: [0.2, 0.2] },
          ),
          F(w.sole ?? 0xe6e4de, 0.8),
        );
      }
    });
  if (w.skirt && j.foot) {
    zn('torso');
    const len = w.skirt === 'long' ? 0.95 : 0.55,
      K = [0, 1].map(i => {
        const s = i ? -1 : 1,
          Ft = j.foot[i];
        return ik(
          [hx + s * 0.078 * S, hy - 0.035 * S, hz],
          [Ft[0], Ft[1] + 0.085 * S, Ft[2] - 0.055 * S],
          0.425 * S,
          0.405 * S,
          j.knee ? [s * j.knee[0], j.knee[1], j.knee[2]] : [s * 0.15, 0.3, 1],
        );
      }),
      kn = mix(K[0], K[1], 0.5),
      an = [hx, (j.foot[0][1] + j.foot[1][1]) / 2 + 0.1 * S, (j.foot[0][2] + j.foot[1][2]) / 2 - 0.05 * S],
      c0 = [hx, hy, hz];
    const sit = abs(kn[2] - hz) > 0.2,
      wid = max(0.13 * S, abs(K[0][0] - hx) + 0.085 * S);
    const P = sit
        ? [at(0.06), at(-0.02), mix(c0, kn, 0.5), kn, mix(kn, an, len > 0.6 ? 0.75 : 0.2)]
        : [at(0.06), at(-0.03), mix(c0, kn, 0.45), kn, mix(kn, an, len > 0.6 ? 0.75 : 0.1)],
      W = [wa * S * 1.1, hipW * S * 1.12, ((hipW * S + wid) / 2) * 1.05, wid * 1.05, wid * 1.08],
      D = [0.115, 0.135, sit ? 0.095 : 0.125, sit ? 0.085 : 0.115, sit ? 0.085 : 0.12].map(v => v * S);
    B.add(
      loft(
        P.map((p, i) => {
          const q = P[min(i + 1, 4)],
            r = P[max(i - 1, 0)],
            d = norm(sub3(r, q));
          return { x: hx, y: p[1], z: p[2], a: Math.atan2(d[1], -d[2]), w: W[i], t: D[i], b: D[i], e: 2.5 };
        }),
        { n: N, sub: 1, cap: [null, null], uv: true },
      ),
      pants,
      { cell: w.skirtCell || 'batik' },
    );
  }
  B.pre = old;
}
const pick = (R, a) => a[floor(R() * a.length)];
const CLOTH = {
  m: [0x3f6189, 0xd9d6cb, 0x7a2f2f, 0x2f5a46, 0x24262d, 0xc9a24a, 0x8d9aa6, 0xb7563a, 0x5a4a7a],
  f: [0xd77f8d, 0xeee6da, 0x8fb4c4, 0xc7483f, 0x6c5a92, 0xe3b352, 0x3f7f78, 0xf1c9cf],
  p: [0x2b3550, 0x25262b, 0x55504a, 0x3b4a66, 0x6d6555, 0x1f2b2b],
};
function outfit(R, o = {}) {
  const fem = o.fem ?? R() < 0.48;
  return {
    fem,
    skin: pick(R, SKIN),
    shirt: pick(R, fem ? CLOTH.f : CLOTH.m),
    pants: pick(R, CLOTH.p),
    cloth: pick(R, ['folds', 'folds', 'check', 'knit', 'stripe', 'batik'].slice(0, fem ? 6 : 5)),
    sleeve: R() < 0.4 ? 1.2 : 0.55,
    shoes: R() < 0.55 ? 'flip' : 'shoe',
    shoeC: pick(R, [0x26374f, 0x3a2a20, 0x202124, 0xc9c5bb, 0x7c2b30]),
    hat: 'helmet',
    hatC: pick(R, [0xe9e9e6, 0x18191c, 0xb7222a, 0x1e4c8a, 0xe0a7b5, 0x2f6b56, 0xd8a02c]),
    mask: R() < 0.3 ? pick(R, [0xa8cfe0, 0x222326, 0xe9e7e2]) : 0,
    ...o,
  };
}

// ================================================================== car bodies
// A body is two smooth nets (lower shell and greenhouse) made of plan outlines stacked by height; openings are cut exactly by 2D outlines.
function outline({ zf, zr, w, cf, cr, nf = 3, nr = 3 }, [F0, S0, R0], bar = 0.02) {
  const o = [],
    q = (v, n) => max(0, v) ** (2 / n),
    zc = (zf + zr) / 2,
    h = (zf - zr) / 2,
    X = (x, z) => x * (1 - bar * ((z - zc) / h) ** 2);
  for (let i = 0; i <= F0; i++) {
    const a = ((i / F0) * PI) / 2,
      z = zf - cf * (1 - q(cos(a), nf));
    o.push([X(w * q(sin(a), nf), z), z]);
  }
  for (let i = 1; i < S0; i++) {
    const z = lerp(zf - cf, zr + cr, i / S0);
    o.push([X(w, z), z]);
  }
  for (let i = R0; i >= 0; i--) {
    const a = ((i / R0) * PI) / 2,
      z = zr + cr * (1 - q(cos(a), nr));
    o.push([X(w * q(sin(a), nr), z), z]);
  }
  o[0][0] = 0;
  o.at(-1)[0] = 0;
  return o;
}
const disk = (z, y, r, n = 16) =>
  Array.from({ length: n }, (_, i) => [z + r * cos(((i + 0.5) / n) * 2 * PI), y + r * sin(((i + 0.5) / n) * 2 * PI)]);
function carBody(B, S) {
  const C = S.cols || [5, 5, 5],
    lo = S.low,
    up = S.up,
    top = curve(lo.top),
    bot = curve(lo.bot),
    crown = lo.crown ?? 0.03,
    half = { both: true };
  const row = (o, i, f, r) => outline({ ...o, w: o.w - i, zf: o.zf - f, zr: o.zr + r }, C, S.bar);
  const hoodY = (x, z) => top(z) + crown * (1 - (x / lo.w) ** 2) * sm(lo.zf, lo.zf - 0.5, z);
  const G = lo.rows.map(([h, i, f, r]) => row(lo, i, f, r).map(([x, z]) => [x, lerp(bot(z), hoodY(x, z), h), z])),
    e = G.at(-1);
  for (const a of S.box ? [0.3] : [0.25, 0.62, 1])
    G.push(
      e.map(([x, , z]) => {
        const zz = lerp(z, z * 0.9, a),
          xx = x * (1 - a);
        return [xx, hoodY(xx, zz), zz];
      }),
    );
  let T = outward2(grid(G, { mirror: true })),
    s;
  const base = outline(up.base, C, S.bar),
    roof = outline(up.roof, C, S.bar),
    ry = curve(up.y),
    ts = up.t || [0, 0.4, 0.78, 0.95, 1],
    rc = up.crown ?? 0.035;
  const U = ts.map(t =>
      base.map(([x, z], i) => {
        const r = roof[i],
          q = lerp(t, 0.8 * t ** 1.15 + 0.2 * t ** 6, up.bulge ?? 1),
          y0 = hoodY(x, z) - 0.012;
        return [lerp(x, r[0], q), lerp(y0, ry(r[1]), t), lerp(z, r[1], lerp(t, q, 0.6))];
      }),
    ),
    ue = U.at(-1),
    mz = (roof[0][1] + roof.at(-1)[1]) / 2;
  for (const a of up.close || [0.1, 0.5, 1])
    U.push(
      ue.map(([x, , z]) => {
        const zz = lerp(z, lerp(z, mz, 0.25), a),
          xx = x * (1 - a);
        return [xx, ry(zz) + rc * (1 - (xx / up.roof.w) ** 2) * sm(0, 0.3, a), zz];
      }),
    );
  let W = outward2(grid(U, { mirror: true }));
  if (S.shape) T = push(T, S.shape);
  // texture coordinates by the direction a panel faces
  const rs = RANGE[S.cell],
    face = S.face || [0, 1, 0.2, 1.2],
    tc = S.topCell,
    uv = (p, n, c) => {
      const x = abs(p[0]);
      if (abs(n[0]) > 0.62 && abs(c[0]) > lo.w * 0.5)
        return uvOf(S.cell, (p[2] - rs[0]) / (rs[1] - rs[0]), (p[1] - rs[2]) / (rs[3] - rs[2]));
      if (tc && n[1] > 0.75 && c[2] > 0.72) return uvOf(tc[0], x, (p[2] - tc[1]) / (tc[2] - tc[1]));
      if (n[1] > 0.75) return WUV;
      return uvOf(
        S.cell + (n[2] > 0 ? 'F' : 'R'),
        (x - face[0]) / (face[1] - face[0]),
        (p[1] - face[2]) / (face[3] - face[2]),
      );
    };
  const P = { both: true, uv };
  // interior opening in the bonnet surface
  if (!S.box)
    T = clip(
      T,
      'top',
      [...base.map(([x, z]) => [max(0, x - 0.015), z]), [-0.05, base.at(-1)[1]], [-0.05, base[0][1]]].filter(
        (p, i, a) => i === 0 || hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.01,
      ),
      t => t[0].n[1] > 0.4 && t[0].p[1] > 0.6,
    ).out;
  // wheel arches
  for (const z of S.axles) {
    const a = S.arch,
      isS = t => (t[0].p[0] + t[1].p[0] + t[2].p[0]) / 3 > lo.w * 0.55;
    if (S.clad) {
      const c = clip(T, 'side', disk(z, S.R, a + 0.055, 14), isS);
      T = c.out;
      const d = clip(c.in, 'side', disk(z, S.R, a, 14));
      B.add(
        push(d.out, (p, n) => [p[0] + 0.014, p[1], p[2]]),
        PLAST,
        half,
      );
      B.add(
        walls(d.cut, p => [p[0] - 0.09, p[1], p[2]]),
        RUB,
        half,
      );
    } else {
      const d = clip(T, 'side', disk(z, S.R, a, 14), isS);
      T = d.out;
      B.add(
        walls(d.cut, p => [p[0] - 0.05, p[1], p[2]]),
        PAINT,
        half,
      );
    }
  }
  // openings cut from the front and rear, each a recess with its own printed or moulded floor
  for (const o of S.cuts || []) {
    const xs = o.p.map(p => p[0]),
      ys = o.p.map(p => p[1]),
      bb = [max(0, min(...xs)), max(...xs), min(...ys), max(...ys)],
      d = o.d ?? 0.03,
      sd = o.rear ? 1 : -1,
      poly = roundPts(o.p, o.r ?? 0.025, 2);
    const zl = o.lim ?? o.z,
      H = o.lim
        ? clip(T, 'side', [
            [zl, bb[2] - 0.01],
            [zl - sd * 3, bb[2] - 0.01],
            [zl - sd * 3, bb[3] + 0.01],
            [zl, bb[3] + 0.01],
          ])
        : { in: T, out: [] };
    s = clip(H.in, 'front', poly, t => (o.rear ? t[0].p[2] < o.z : t[0].p[2] > o.z));
    T = [...H.out, ...s.out];
    const f = p => [p[0], p[1], p[2] + sd * d];
    if (d) B.add(walls(s.cut, f), o.wall || PLAST, half);
    B.add(push(s.in, f), o.f, {
      both: true,
      uv: o.cell ? p => uvOf(o.cell, (abs(p[0]) - bb[0]) / (bb[1] - bb[0]), (p[1] - bb[2]) / (bb[3] - bb[2])) : null,
    });
  }
  if (S.sideCuts)
    for (const o of S.sideCuts) {
      s = clip(T, 'side', roundPts(o.p, o.r ?? 0.03, 2), t => t[0].p[0] > lo.w * 0.5);
      T = s.out;
      B.add(
        push(s.in, p => [p[0] - (o.d || 0), p[1], p[2]]),
        o.f,
        half,
      );
    }
  if (S.skirt) {
    s = clip(T, 'side', [
      [-9, -1],
      [9, -1],
      [9, S.skirt],
      [-9, S.skirt],
    ]);
    T = s.out;
    B.add(s.in, PLAST, half);
  }
  if (S.bed) {
    const b = S.bed;
    s = clip(
      T,
      'top',
      [
        [-0.05, b.z0],
        [b.w, b.z0],
        [b.w, b.z1],
        [-0.05, b.z1],
      ],
      t => t[0].n[1] > 0.4 && t[0].p[1] > 0.7,
    );
    T = s.out;
    B.add(
      walls(
        s.cut.filter(([a, c]) => max(a.p[0], c.p[0]) > 0.001 || true),
        p => [p[0], b.y, p[2]],
      ),
      F(0x2a2c2e, 0.75),
      half,
    );
    B.add(quad([-b.w, b.y, b.z1], [b.w, b.y, b.z1], [b.w, b.y, b.z0], [-b.w, b.y, b.z0]), F(0x2a2c2e, 0.75));
  }
  B.add(T, PAINT, P);
  // glazing
  const ga = S.tint || [0.5, 0.68];
  s = clip(
    W,
    'front',
    roundPts(S.ws, 0.05, 2),
    t => t[0].n[2] > 0.15 && t[0].p[2] > (up.base.zf + up.base.zr) / 2 && t[0].n[1] < 0.93,
  );
  W = s.out;
  const wsG = s.in;
  B.add(
    walls(s.cut, (p, n) => [p[0] - n[0] * 0.02, p[1] - n[1] * 0.02, p[2] - n[2] * 0.02]),
    BLACKG,
    half,
  );
  B.glass(wsG, 0x0d1618, ga[0], true);
  if (S.rw) {
    s = clip(
      W,
      'front',
      roundPts(S.rw, 0.05, 2),
      t => t[0].n[2] < -0.15 && t[0].p[2] < (up.base.zf + up.base.zr) / 2 && t[0].n[1] < 0.93,
    );
    W = s.out;
    B.add(
      walls(s.cut, (p, n) => [p[0] - n[0] * 0.02, p[1] - n[1] * 0.02, p[2] - n[2] * 0.02]),
      BLACKG,
      half,
    );
    B.glass(s.in, 0x0a1113, ga[1], true);
  }
  const isSide = t => (t[0].p[0] + t[1].p[0] + t[2].p[0]) / 3 > lo.w * 0.45 && t[0].n[0] + t[1].n[0] + t[2].n[0] > 1.5;
  s = clip(W, 'side', roundPts(S.dlo, 0.03, 2), isSide);
  W = s.out;
  let K = s.in;
  for (const [i, p] of S.panes.entries()) {
    s = clip(K, 'side', roundPts(p, 0.035, 2));
    K = s.out;
    B.glass(s.in, 0x0a1113, i ? ga[1] : lerp(ga[0], ga[1], 0.55), true);
  }
  B.add(K, S.frame || BLACKG, half);
  B.add(W, PAINT, S.upTex ? P : half);
  // wheel housings, floor
  for (const z of S.axles) {
    const r = S.arch + 0.015,
      n = 7,
      a0 = -0.25,
      V = (x, a) => ({ p: [x, S.R + sin(a) * r, z + cos(a) * r], n: [0, -sin(a), -cos(a)], t: null }),
      t = [],
      x0 = lo.w - 0.34,
      x1 = lo.w - 0.04;
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, PI - a0, i / n),
        b = lerp(a0, PI - a0, (i + 1) / n);
      t.push(
        [V(x0, a), V(x1, b), V(x1, a)],
        [V(x0, a), V(x0, b), V(x1, b)],
        [
          { p: [x0, S.R, z], n: [1, 0, 0], t: null },
          { ...V(x0, b), n: [1, 0, 0] },
          { ...V(x0, a), n: [1, 0, 0] },
        ],
      );
    }
    B.add(t, DARK, half);
  }
  {
    const f = S.floor || 0.5,
      w = lo.w - 0.36,
      z0 = lo.zf - 0.32,
      z1 = lo.zr + 0.3;
    B.add(move(rbox(w * 2, f - 0.22, z0 - z1, 0), 0, 0.22, (z0 + z1) / 2), DARK);
    if (S.axles.length > 1) {
      const m0 = S.axles[0] - S.arch - 0.02,
        m1 = S.axles[1] + S.arch + 0.02;
      B.add(move(rbox((lo.w - 0.06) * 2, f - 0.24, m0 - m1, 0), 0, 0.24, (m0 + m1) / 2), DARK);
    }
  }
  return {
    hoodY,
    front: x => {
      const o = outline(lo, C, S.bar);
      for (let i = 1; i < o.length; i++)
        if (o[i][0] >= x) return lerp(o[i - 1][1], o[i][1], (x - o[i - 1][0]) / (o[i][0] - o[i - 1][0] || 1));
      return o[C[0]][1];
    },
  };
}
const outward2 = T => {
  let s = 0;
  for (const t of T) for (const v of t) s += v.n[0] * v.p[0];
  if (s < 0) T = turnOver(T);
  return T.map(t => {
    const m = cross(sub3(t[1].p, t[0].p), sub3(t[2].p, t[0].p));
    return [0, 1, 2].reduce((q, k) => q + m[k] * (t[0].n[k] + t[1].n[k] + t[2].n[k]), 0) < 0 ? [t[0], t[2], t[1]] : t;
  });
};
function mirrors(B, x, y, z, { f = PAINT, w = 0.2, h = 0.135, stalk = true } = {}) {
  const m = move(
    loft(
      [
        { z: 0.055, w: w * 0.3, t: h * 0.3 },
        { z: 0.03, w: w * 0.46, t: h * 0.46, e: 2.8 },
        { z: -0.03, w: w * 0.5, t: h * 0.5, e: 3 },
        { z: -0.055, w: w * 0.48, t: h * 0.47, e: 3 },
      ],
      { n: 10, cap: [0.5, 0] },
    ),
    x + w * 0.5,
    y,
    z,
    0,
    0.14,
  );
  B.add(m, f, { both: true });
  B.add(
    move(
      quad([w * 0.42, -h * 0.4, 0], [-w * 0.42, -h * 0.4, 0], [-w * 0.42, h * 0.4, 0], [w * 0.42, h * 0.4, 0]),
      x + w * 0.5 - 0.008,
      y,
      z - 0.0575,
      0,
      0.14,
    ),
    F(0x9fb0bb, 0.04, 0.9),
    { both: true },
  );
  if (stalk)
    B.add(
      tube(
        [
          [x - 0.07, y - h * 0.42, z + 0.01],
          [x + w * 0.25, y - h * 0.22, z],
        ],
        0.018,
        { n: 5 },
      ),
      PLAST,
      { both: true },
    );
}
const handles = (B, L, f = PAINT) => {
  for (const [x, y, z] of L) B.add(move(rbox(0.026, 0.022, 0.17, 0.008), x + 0.012, y - 0.011, z), f, { both: true });
};
const plates = (B, yf, zf, yr, zr) => {
  B.add(move(rbox(0.36, 0.16, 0.012, 0.004), 0, yf - 0.08, zf), PLAST);
  B.add(card(0.33, 0.145, 0, yf, zf + 0.0075), PLATE, { cell: 'plate' });
  if (zr) {
    B.add(card(0.33, 0.145, 0, yr, zr - 0.004, PI), PLATE, { cell: 'plate' });
  }
};
function cabin(B, { rows, dash, y = 0.56, roof = 0, wheelX = 0.36, w = 0.5, driver = null, col = 0x35383c, dashW }) {
  // seats, dashboard, wheel, driver
  const f = F(col, 0.92);
  rows.forEach(([z, n, h = 0.62], r) => {
    const xs = n === 1 ? [0] : n === 2 ? [-wheelX, wheelX] : [0],
      W = n === 3 ? 1.28 : w;
    for (const x of xs) {
      B.add(move(rbox(W, 0.16, 0.48, 0), x, y - 0.1, z), f);
      B.add(move(rbox(W * 0.96, h, 0.13, 0.05), x, y + 0.02, z - 0.25, -0.2), f);
    }
    for (const x of n === 3 ? [-0.42, 0.42] : xs)
      B.add(move(rbox(0.26, 0.17, 0.09, 0.035), x, y + h - 0.03, z - 0.36, -0.15), f);
  });
  B.add(move(rbox((dashW ?? wheelX + 0.32) * 2, 0.22, 0.34, 0), 0, dash[0] - 0.22, dash[1]), TRIM);
  const wh = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * 2 * PI;
    return [0.18 * cos(a), 0.18 * sin(a), 0];
  });
  B.add(
    move(
      [...tube([...wh, wh[0]], 0.014, { n: 3, cap: null }), ...rbox(0.34, 0.03, 0.02, 0)],
      wheelX,
      dash[0] - 0.03,
      dash[1] - 0.28,
      -0.42,
    ),
    RUB,
  );
  if (driver) {
    const z = rows[0][0],
      hy = y + 0.15,
      W = [wheelX, dash[0] + 0.02, dash[1] - 0.28];
    person(
      B,
      {
        x: wheelX,
        hip: [hy, z - 0.1],
        lean: -0.18,
        hand: [
          [W[0] + 0.15, W[1] + 0.06, W[2]],
          [W[0] - 0.15, W[1] + 0.06, W[2]],
        ],
      },
      driver,
      2,
    );
  }
}

const drv = seed => {
  const R = rng(seed),
    o = outfit(R, { hat: '', mask: 0 });
  return o;
};
// ------------------------------------------------------------------ compact saloon
export function makeSedan(color = 0xc9ccce) {
  return assemble('sedan', color, B => {
    B.dust = 1;
    const R = 0.325,
      Z = [1.34, -1.32];
    carBody(B, {
      cell: 'sedan',
      topCell: ['sedanT', 0.7, 2.4],
      R,
      arch: 0.368,
      axles: Z,
      floor: 0.5,
      skirt: 0,
      low: {
        zf: 2.27,
        zr: -2.27,
        w: 0.885,
        cf: 0.74,
        cr: 0.6,
        nf: 2.7,
        nr: 2.9,
        crown: 0.035,
        bot: [
          [-2.3, 0.27],
          [-1.9, 0.2],
          [1.9, 0.19],
          [2.3, 0.22],
        ],
        top: [
          [-2.3, 0.975],
          [-1.75, 1.015],
          [-1, 0.985],
          [0, 0.95],
          [0.8, 0.93],
          [1.2, 0.9],
          [1.75, 0.815],
          [2.1, 0.725],
          [2.3, 0.67],
        ],
        rows: [
          [0, 0.085, 0.1, 0.09],
          [0.1, 0.028, 0.02, 0.02],
          [0.42, 0.012, 0.008, 0.008],
          [0.7, 0, 0.03, 0.01],
          [0.79, 0.015, 0.045, 0.03],
          [0.92, 0.036, 0.09, 0.055],
          [1, 0.085, 0.2, 0.12],
        ],
      },
      up: {
        base: { zf: 1.13, zr: -1.8, w: 0.775, cf: 0.52, cr: 0.52, nf: 2.9, nr: 3 },
        roof: { zf: 0.26, zr: -1.02, w: 0.565, cf: 0.34, cr: 0.34, nf: 2.8, nr: 2.8 },
        y: [
          [-1.3, 1.385],
          [-0.5, 1.445],
          [0, 1.44],
          [0.4, 1.395],
        ],
      },
      ws: [
        [-0.1, 0.955],
        [0.66, 0.955],
        [0.6, 1.18],
        [0.505, 1.375],
        [-0.1, 1.395],
      ],
      rw: [
        [-0.1, 1.06],
        [0.6, 1.06],
        [0.455, 1.355],
        [-0.1, 1.37],
      ],
      dlo: [
        [0.7, 0.975],
        [0.05, 1.375],
        [-0.3, 1.405],
        [-0.78, 1.375],
        [-0.95, 1.325],
        [-1.42, 1.04],
        [-1.3, 1.005],
      ],
      panes: [
        [
          [0.6, 0.99],
          [0.03, 1.352],
          [-0.26, 1.378],
          [-0.26, 1.0],
        ],
        [
          [-0.33, 1.003],
          [-0.33, 1.378],
          [-0.76, 1.348],
          [-1.0, 1.1],
          [-1.0, 1.02],
        ],
        [
          [-1.06, 1.03],
          [-1.06, 1.24],
          [-1.345, 1.05],
        ],
      ],
      cuts: [
        {
          z: 1.6,
          p: [
            [0.44, 0.6],
            [0.7, 0.62],
            [0.9, 0.7],
            [0.9, 0.775],
            [0.72, 0.73],
            [0.44, 0.665],
          ],
          cell: 'headA',
          lim: 1.86,
          f: HEAD,
          d: 0.025,
          wall: CHROME,
        },
        {
          z: 1.8,
          p: [
            [-0.1, 0.605],
            [0.42, 0.605],
            [0.42, 0.655],
            [-0.1, 0.665],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.03,
        },
        {
          z: 1.8,
          p: [
            [-0.1, 0.3],
            [0.5, 0.3],
            [0.42, 0.5],
            [-0.1, 0.5],
          ],
          cell: 'grilB',
          f: TEX,
          d: 0.05,
        },
        {
          z: 1.6,
          p: [
            [0.6, 0.34],
            [0.76, 0.37],
            [0.78, 0.47],
            [0.62, 0.44],
          ],
          cell: 'headB',
          f: HEAD,
          d: 0.03,
          r: 0.03,
        },
        {
          rear: 1,
          z: -1.7,
          p: [
            [0.5, 0.8],
            [0.95, 0.76],
            [0.95, 0.93],
            [0.72, 0.935],
            [0.5, 0.89],
          ],
          lim: -1.93,
          cell: 'tailA',
          f: TAIL,
          d: 0.008,
        },
        {
          rear: 1,
          z: -1.8,
          p: [
            [-0.1, 0.6],
            [0.27, 0.6],
            [0.25, 0.77],
            [-0.1, 0.77],
          ],
          f: PAINT,
          d: 0.025,
          wall: PAINT,
        },
        {
          rear: 1,
          z: -1.7,
          p: [
            [0.55, 0.4],
            [0.72, 0.41],
            [0.72, 0.45],
            [0.55, 0.44],
          ],
          f: F(0x9d1014, 0.2, 0, 0.1),
          d: 0,
        },
      ],
    });
    mirrors(B, 0.77, 1.0, 0.6);
    handles(B, [
      [0.873, 0.8, -0.12],
      [0.873, 0.83, -1.02],
    ]);
    plates(B, 0.43, 2.272, 0.685, -2.238);
    B.add(move(rbox(0.55, 0.018, 0.02, 0.004), 0, 0.775, -2.262), CHROME);
    B.add(
      tube(
        [
          [-0.02, 1.0, 1.06],
          [0.3, 1.01, 0.93],
          [0.55, 1.03, 0.8],
        ],
        0.008,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [-0.5, 0.99, 0.98],
          [-0.25, 1.01, 1.0],
          [0.05, 1.03, 0.98],
        ],
        0.008,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [0.5, 0.28, -2.05],
          [0.5, 0.27, -2.28],
        ],
        0.028,
        { n: 7 },
      ),
      CHROME,
    );
    cabin(B, {
      rows: [
        [0.02, 2],
        [-0.8, 3, 0.54],
      ],
      dash: [0.93, 0.72],
      y: 0.52,
      driver: drv(3),
    });
    return Z.map(z => carAxle(R, 0.2, 0.8, z, 'wheelA'));
  });
}
// ------------------------------------------------------------------ mid-size crossover with dark cladding and roof rails
export function makeSUV(color = 0xe8e9ea) {
  return assemble('suv', color, B => {
    B.dust = 1;
    const R = 0.365,
      Z = [1.36, -1.36];
    carBody(B, {
      cell: 'suv',
      topCell: ['suvT', 0.7, 2.4],
      R,
      arch: 0.415,
      axles: Z,
      floor: 0.56,
      clad: true,
      skirt: 0.44,
      low: {
        zf: 2.28,
        zr: -2.27,
        w: 0.925,
        cf: 0.66,
        cr: 0.46,
        nf: 3,
        nr: 3.4,
        crown: 0.045,
        bot: [
          [-2.3, 0.36],
          [-1.9, 0.27],
          [1.9, 0.26],
          [2.3, 0.31],
        ],
        top: [
          [-2.3, 1.1],
          [-1.2, 1.115],
          [0, 1.085],
          [0.8, 1.06],
          [1.3, 1.035],
          [1.8, 0.985],
          [2.1, 0.925],
          [2.3, 0.87],
        ],
        rows: [
          [0, 0.07, 0.08, 0.05],
          [0.12, 0.015, 0, 0],
          [0.42, 0.014, 0.01, 0.015],
          [0.7, 0, 0.015, 0.02],
          [0.79, 0.016, 0.035, 0.035],
          [0.93, 0.035, 0.08, 0.06],
          [1, 0.075, 0.17, 0.1],
        ],
      },
      up: {
        base: { zf: 1.12, zr: -2.17, w: 0.83, cf: 0.48, cr: 0.36, nf: 3, nr: 3.4 },
        roof: { zf: 0.34, zr: -1.72, w: 0.64, cf: 0.36, cr: 0.28, nf: 2.9, nr: 3.2 },
        y: [
          [-1.9, 1.585],
          [-1.2, 1.645],
          [-0.3, 1.675],
          [0.1, 1.66],
          [0.4, 1.62],
        ],
      },
      ws: [
        [-0.1, 1.09],
        [0.72, 1.09],
        [0.58, 1.6],
        [-0.1, 1.615],
      ],
      rw: [
        [-0.1, 1.15],
        [0.66, 1.15],
        [0.545, 1.55],
        [-0.1, 1.57],
      ],
      dlo: [
        [0.78, 1.1],
        [0.17, 1.575],
        [-0.2, 1.61],
        [-1.25, 1.6],
        [-1.62, 1.55],
        [-1.93, 1.2],
        [-1.75, 1.14],
      ],
      panes: [
        [
          [0.68, 1.12],
          [0.13, 1.545],
          [-0.23, 1.578],
          [-0.23, 1.13],
        ],
        [
          [-0.3, 1.13],
          [-0.3, 1.578],
          [-1.06, 1.572],
          [-1.16, 1.36],
          [-1.13, 1.15],
        ],
        [
          [-1.24, 1.17],
          [-1.17, 1.56],
          [-1.58, 1.52],
          [-1.84, 1.215],
        ],
      ],
      cuts: [
        {
          z: 1.6,
          p: [
            [0.5, 0.81],
            [0.74, 0.82],
            [0.95, 0.88],
            [0.95, 0.95],
            [0.74, 0.915],
            [0.5, 0.875],
          ],
          lim: 1.9,
          cell: 'headA',
          f: HEAD,
          d: 0.02,
          wall: CHROME,
        },
        {
          z: 1.8,
          p: [
            [-0.1, 0.62],
            [0.34, 0.62],
            [0.46, 0.74],
            [0.46, 0.87],
            [-0.1, 0.87],
          ],
          cell: 'grilB',
          f: TEX,
          d: 0.04,
          wall: CHROME,
          r: 0.03,
        },
        {
          z: 1.8,
          p: [
            [-0.1, 0.36],
            [0.56, 0.36],
            [0.5, 0.54],
            [-0.1, 0.54],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.05,
        },
        {
          z: 1.6,
          p: [
            [0.63, 0.56],
            [0.79, 0.6],
            [0.79, 0.72],
            [0.65, 0.69],
          ],
          cell: 'headB',
          f: HEAD,
          d: 0.03,
          r: 0.03,
        },
        {
          rear: 1,
          z: -1.7,
          p: [
            [0.62, 0.9],
            [0.98, 0.88],
            [0.98, 1.05],
            [0.78, 1.06],
            [0.62, 1.0],
          ],
          lim: -2.0,
          cell: 'tailA',
          f: TAIL,
          d: 0.008,
        },
        {
          rear: 1,
          z: -1.9,
          p: [
            [-0.1, 0.955],
            [0.6, 0.955],
            [0.6, 0.985],
            [-0.1, 0.985],
          ],
          f: F(0x7d0a0d, 0.15, 0, 0.12),
          d: 0.006,
          r: 0.01,
        },
        {
          rear: 1,
          z: -1.8,
          p: [
            [-0.1, 0.66],
            [0.28, 0.66],
            [0.25, 0.85],
            [-0.1, 0.85],
          ],
          f: PLAST,
          d: 0.025,
          wall: PAINT,
        },
      ],
    });
    B.add(
      tube(
        [
          [0.6, 1.655, 0.02],
          [0.615, 1.7, -0.08],
          [0.615, 1.715, -0.8],
          [0.6, 1.685, -1.5],
          [0.585, 1.625, -1.62],
        ],
        0.017,
        { n: 5 },
      ),
      STEEL,
      { both: true },
    );
    B.add(
      loft(
        [
          { z: -1.62, y: 1.625, w: 0.56, t: 0.02, e: 5 },
          { z: -1.8, y: 1.6, w: 0.54, t: 0.016, e: 5 },
          { z: -1.92, y: 1.575, w: 0.5, t: 0.01, e: 5 },
        ],
        { n: 12 },
      ),
      PAINT,
    );
    mirrors(B, 0.83, 1.15, 0.62, { w: 0.22, h: 0.16 });
    handles(B, [
      [0.912, 0.93, -0.1],
      [0.912, 0.95, -0.98],
    ]);
    plates(B, 0.53, 2.272, 0.765, -2.236);
    B.add(move(rbox(0.95, 0.05, 0.03, 0.01), 0, 0.32, 2.235), STEEL);
    B.add(move(rbox(0.95, 0.05, 0.03, 0.01), 0, 0.37, -2.235), STEEL);
    B.add(
      tube(
        [
          [-0.02, 1.13, 1.05],
          [0.3, 1.15, 0.93],
          [0.55, 1.18, 0.8],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [-0.5, 1.12, 0.98],
          [-0.25, 1.15, 1.0],
          [0.05, 1.18, 0.98],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    cabin(B, {
      rows: [
        [0.02, 2],
        [-0.84, 3],
      ],
      dash: [1.06, 0.74],
      y: 0.68,
      w: 0.52,
      wheelX: 0.38,
      driver: drv(9),
    });
    return Z.map(z => carAxle(R, 0.225, 0.855, z, 'wheelB'));
  });
}
// ------------------------------------------------------------------ double-cab pickup
export function makePickup(color = 0xf0f0ee) {
  return assemble('pickup', color, B => {
    B.dust = 1;
    const R = 0.385,
      Z = [1.54, -1.54];
    carBody(B, {
      cell: 'pickup',
      topCell: ['pickupT', 0.9, 2.7],
      R,
      arch: 0.44,
      axles: Z,
      floor: 0.62,
      clad: true,
      skirt: 0.5,
      face: [0, 1, 0.2, 1.2],
      bed: { z0: -2.44, z1: -0.98, w: 0.76, y: 0.72 },
      low: {
        zf: 2.58,
        zr: -2.58,
        w: 0.93,
        cf: 0.6,
        cr: 0.2,
        nf: 3.2,
        nr: 4.5,
        crown: 0.04,
        bot: [
          [-2.6, 0.46],
          [-2, 0.38],
          [2, 0.32],
          [2.6, 0.38],
        ],
        top: [
          [-2.6, 1.18],
          [-0.85, 1.175],
          [0, 1.155],
          [0.9, 1.135],
          [1.5, 1.11],
          [2.1, 1.06],
          [2.4, 1.0],
          [2.6, 0.95],
        ],
        rows: [
          [0, 0.06, 0.07, 0.03],
          [0.12, 0.012, 0, 0],
          [0.45, 0.012, 0.01, 0.005],
          [0.72, 0, 0.015, 0.005],
          [0.8, 0.014, 0.03, 0.01],
          [0.94, 0.026, 0.07, 0.015],
          [1, 0.06, 0.14, 0.035],
        ],
      },
      up: {
        base: { zf: 1.36, zr: -0.86, w: 0.845, cf: 0.46, cr: 0.16, nf: 3, nr: 4 },
        roof: { zf: 0.6, zr: -0.7, w: 0.665, cf: 0.34, cr: 0.16, nf: 2.9, nr: 3.6 },
        y: [
          [-0.8, 1.735],
          [-0.2, 1.785],
          [0.3, 1.775],
          [0.65, 1.73],
        ],
      },
      ws: [
        [-0.1, 1.165],
        [0.73, 1.165],
        [0.6, 1.71],
        [-0.1, 1.725],
      ],
      rw: [
        [-0.1, 1.26],
        [0.62, 1.26],
        [0.55, 1.65],
        [-0.1, 1.66],
      ],
      dlo: [
        [1.01, 1.175],
        [0.44, 1.68],
        [0.1, 1.725],
        [-0.5, 1.715],
        [-0.66, 1.66],
        [-0.74, 1.2],
      ],
      panes: [
        [
          [0.92, 1.19],
          [0.41, 1.652],
          [0.115, 1.692],
          [0.115, 1.2],
        ],
        [
          [0.045, 1.2],
          [0.045, 1.692],
          [-0.48, 1.682],
          [-0.6, 1.64],
          [-0.67, 1.22],
        ],
      ],
      cuts: [
        {
          z: 1.9,
          p: [
            [0.53, 0.86],
            [0.95, 0.9],
            [0.95, 1.03],
            [0.7, 1.015],
            [0.53, 0.985],
          ],
          lim: 2.2,
          cell: 'headB',
          f: HEAD,
          d: 0.025,
          wall: CHROME,
        },
        {
          z: 2.1,
          p: [
            [-0.1, 0.72],
            [0.44, 0.72],
            [0.49, 0.985],
            [-0.1, 0.995],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.045,
          wall: CHROME,
          r: 0.035,
        },
        {
          z: 2.1,
          p: [
            [-0.1, 0.45],
            [0.54, 0.45],
            [0.5, 0.6],
            [-0.1, 0.6],
          ],
          cell: 'grilB',
          f: TEX,
          d: 0.05,
        },
        {
          z: 1.9,
          p: [
            [0.64, 0.52],
            [0.8, 0.55],
            [0.8, 0.66],
            [0.66, 0.64],
          ],
          cell: 'headB',
          f: HEAD,
          d: 0.03,
          r: 0.03,
        },
        {
          rear: 1,
          z: -2.3,
          p: [
            [0.745, 0.8],
            [0.99, 0.8],
            [0.99, 1.12],
            [0.745, 1.12],
          ],
          lim: -2.47,
          cell: 'tailB',
          f: TAIL,
          d: 0.006,
          r: 0.02,
        },
      ],
    });
    B.add(move(rbox(1.72, 0.12, 0.16, 0.03), 0, 0.5, -2.66), CHROME);
    B.add(move(rbox(0.8, 0.02, 0.13, 0.005), 0, 0.622, -2.67), PLAST); // step bumper
    B.add(
      tube(
        [
          [0.8, 0.4, 0.95],
          [0.84, 0.39, 0.88],
          [0.84, 0.39, -0.88],
          [0.8, 0.4, -0.95],
        ],
        0.035,
        { n: 6 },
      ),
      STEEL,
      { both: true },
    );
    B.add(
      tube(
        [
          [0.7, 1.18, -1.05],
          [0.62, 1.72, -1.02],
          [0.45, 1.8, -1.0],
          [-0.45, 1.8, -1.0],
          [-0.62, 1.72, -1.02],
          [-0.7, 1.18, -1.05],
        ],
        0.028,
        { n: 6, sub: 2 },
      ),
      F(0x1d1f21, 0.45),
    );
    B.add(
      tube(
        [
          [0.72, 1.19, -1.85],
          [0.62, 1.7, -1.05],
        ],
        0.024,
        { n: 6 },
      ),
      F(0x1d1f21, 0.45),
      { both: true },
    );
    B.add(move(rbox(0.62, 0.34, 0.5, 0.02), 0.3, 0.74, -1.35, 0, 0.08), TEX, { cell: 'carton' });
    B.add(move(rbox(0.55, 0.3, 0.42, 0.02), -0.34, 0.74, -1.32, 0, -0.1), TEX, { cell: 'carton' });
    mirrors(B, 0.845, 1.22, 0.86, { w: 0.23, h: 0.19, f: CHROME });
    handles(
      B,
      [
        [0.916, 0.96, 0.24],
        [0.916, 0.98, -0.6],
      ],
      CHROME,
    );
    plates(B, 0.66, 2.565, 0.56, -2.742);
    B.add(
      tube(
        [
          [-0.02, 1.2, 1.28],
          [0.3, 1.22, 1.17],
          [0.55, 1.25, 1.04],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [-0.5, 1.19, 1.22],
          [-0.25, 1.22, 1.24],
          [0.05, 1.25, 1.21],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    cabin(B, {
      rows: [
        [0.28, 2],
        [-0.42, 3, 0.56],
      ],
      dash: [1.12, 0.98],
      y: 0.74,
      w: 0.52,
      wheelX: 0.38,
      driver: drv(12),
    });
    return Z.map(z => carAxle(R, 0.24, 0.865, z, 'wheelB'));
  });
}
// ------------------------------------------------------------------ family van
export function makeMinivan(color = 0x23262b) {
  return assemble('minivan', color, B => {
    B.dust = 1;
    const R = 0.335,
      Z = [1.46, -1.4];
    carBody(B, {
      cell: 'minivan',
      R,
      arch: 0.38,
      axles: Z,
      floor: 0.5,
      skirt: 0,
      tint: [0.42, 0.74],
      low: {
        zf: 2.32,
        zr: -2.4,
        w: 0.925,
        cf: 0.72,
        cr: 0.34,
        nf: 2.9,
        nr: 3.8,
        crown: 0.05,
        bot: [
          [-2.4, 0.29],
          [-1.9, 0.21],
          [1.9, 0.19],
          [2.4, 0.23],
        ],
        top: [
          [-2.4, 1.03],
          [-0.5, 1.02],
          [0.8, 1.0],
          [1.3, 0.995],
          [1.7, 0.955],
          [2.05, 0.875],
          [2.35, 0.78],
        ],
        rows: [
          [0, 0.07, 0.09, 0.06],
          [0.1, 0.02, 0.015, 0.015],
          [0.45, 0.012, 0.005, 0.01],
          [0.72, 0, 0.02, 0.01],
          [0.79, 0.014, 0.035, 0.018],
          [0.93, 0.03, 0.08, 0.03],
          [1, 0.065, 0.17, 0.06],
        ],
      },
      up: {
        base: { zf: 1.62, zr: -2.34, w: 0.845, cf: 0.6, cr: 0.28, nf: 2.8, nr: 3.8 },
        roof: { zf: 0.72, zr: -2.12, w: 0.69, cf: 0.4, cr: 0.24, nf: 2.8, nr: 3.6 },
        y: [
          [-2.2, 1.7],
          [-1.4, 1.76],
          [-0.2, 1.775],
          [0.4, 1.745],
          [0.75, 1.7],
        ],
      },
      ws: [
        [-0.1, 1.03],
        [0.72, 1.03],
        [0.62, 1.66],
        [-0.1, 1.685],
      ],
      rw: [
        [-0.1, 1.13],
        [0.72, 1.13],
        [0.615, 1.62],
        [-0.1, 1.65],
      ],
      dlo: [
        [1.18, 1.03],
        [0.5, 1.64],
        [0.1, 1.7],
        [-1.75, 1.685],
        [-2.02, 1.6],
        [-2.12, 1.1],
        [-2.0, 1.06],
      ],
      panes: [
        [
          [0.86, 1.07],
          [0.44, 1.6],
          [0.075, 1.665],
          [0.075, 1.06],
        ],
        [
          [-0.0, 1.06],
          [-0.0, 1.668],
          [-1.02, 1.655],
          [-1.02, 1.075],
        ],
        [
          [-1.1, 1.08],
          [-1.1, 1.655],
          [-1.73, 1.645],
          [-1.95, 1.57],
          [-2.04, 1.12],
        ],
      ],
      cuts: [
        {
          z: 1.6,
          p: [
            [0.5, 0.7],
            [0.72, 0.72],
            [0.94, 0.82],
            [0.94, 0.92],
            [0.72, 0.85],
            [0.5, 0.785],
          ],
          lim: 1.93,
          cell: 'headA',
          f: HEAD,
          d: 0.02,
          wall: CHROME,
        },
        {
          z: 1.9,
          p: [
            [-0.1, 0.52],
            [0.46, 0.52],
            [0.42, 0.73],
            [-0.1, 0.74],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.035,
          wall: CHROME,
        },
        {
          z: 1.9,
          p: [
            [-0.1, 0.29],
            [0.56, 0.29],
            [0.5, 0.42],
            [-0.1, 0.42],
          ],
          cell: 'grilB',
          f: TEX,
          d: 0.05,
        },
        {
          rear: 1,
          z: -2.1,
          p: [
            [0.74, 0.72],
            [0.99, 0.72],
            [0.99, 1.02],
            [0.76, 1.02],
          ],
          lim: -2.2,
          cell: 'tailB',
          f: TAIL,
          d: 0.008,
        },
        {
          rear: 1,
          z: -2.1,
          p: [
            [-0.1, 0.7],
            [0.3, 0.7],
            [0.27, 0.88],
            [-0.1, 0.88],
          ],
          f: PAINT,
          d: 0.025,
          wall: PAINT,
        },
      ],
    });
    B.add(move(rbox(0.95, 0.04, 0.02, 0.006), 0, 0.905, -2.375), CHROME);
    B.add(
      loft(
        [
          { z: -2.06, y: 1.742, w: 0.6, t: 0.02, e: 5 },
          { z: -2.24, y: 1.715, w: 0.57, t: 0.014, e: 5 },
          { z: -2.33, y: 1.695, w: 0.54, t: 0.008, e: 5 },
        ],
        { n: 12 },
      ),
      PAINT,
    );
    B.add(move(rbox(0.012, 0.02, 1.02, 0.004), 0.913, 0.92, -1.55), PLAST, { both: true });
    mirrors(B, 0.85, 1.1, 1.06, { w: 0.21, h: 0.16 });
    handles(
      B,
      [
        [0.914, 0.86, 0.22],
        [0.914, 0.86, -0.11],
      ],
      CHROME,
    );
    plates(B, 0.43, 2.318, 0.79, -2.372);
    B.add(
      tube(
        [
          [-0.02, 1.05, 1.55],
          [0.3, 1.07, 1.43],
          [0.55, 1.1, 1.28],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [-0.5, 1.05, 1.42],
          [-0.25, 1.07, 1.5],
          [0.05, 1.1, 1.49],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    cabin(B, {
      rows: [
        [0.46, 2],
        [-0.5, 2],
        [-1.4, 3, 0.56],
      ],
      dash: [1.02, 1.18],
      y: 0.62,
      wheelX: 0.38,
      driver: drv(21),
    });
    return Z.map(z => carAxle(R, 0.205, 0.855, z, 'wheelA'));
  });
}
// ------------------------------------------------------------------ old forward-control van, the shared taxi to the provinces, with a loaded roof
export function makeOldVan(color = 0xe9e6dc) {
  return assemble('oldvan', color, B => {
    B.dust = 1.25;
    const R = 0.325,
      Z = [1.36, -1.24],
      X = rng(7);
    carBody(B, {
      cell: 'oldvan',
      box: true,
      R,
      arch: 0.37,
      axles: Z,
      floor: 0.62,
      skirt: 0,
      bar: 0.012,
      tint: [0.3, 0.48],
      frame: PLAST,
      low: {
        zf: 2.26,
        zr: -2.36,
        w: 0.845,
        cf: 0.42,
        cr: 0.22,
        nf: 3.1,
        nr: 4,
        crown: 0,
        bot: [
          [-2.4, 0.36],
          [-1.9, 0.3],
          [2.3, 0.3],
        ],
        top: [
          [-2.4, 1.15],
          [2.3, 1.15],
        ],
        rows: [
          [0, 0.05, 0.05, 0.03],
          [0.1, 0.008, 0, 0],
          [0.34, 0, 0.01, 0],
          [0.38, 0.006, 0.015, 0.004],
          [0.72, 0.006, 0.05, 0.006],
          [0.76, 0.0, 0.055, 0.004],
          [1, 0.012, 0.12, 0.012],
        ],
      },
      up: {
        base: { zf: 2.14, zr: -2.35, w: 0.833, cf: 0.42, cr: 0.22, nf: 3.1, nr: 4 },
        roof: { zf: 1.62, zr: -2.22, w: 0.73, cf: 0.38, cr: 0.22, nf: 3, nr: 3.8 },
        y: [
          [-2.3, 1.86],
          [-1.5, 1.905],
          [0.8, 1.905],
          [1.3, 1.875],
          [1.7, 1.81],
        ],
        crown: 0.045,
        bulge: 0.8,
      },
      ws: [
        [-0.1, 1.21],
        [0.72, 1.21],
        [0.645, 1.75],
        [-0.1, 1.775],
      ],
      rw: [
        [-0.1, 1.27],
        [0.66, 1.27],
        [0.6, 1.72],
        [-0.1, 1.73],
      ],
      dlo: [
        [1.82, 1.2],
        [1.44, 1.74],
        [1.2, 1.785],
        [-2.08, 1.765],
        [-2.12, 1.21],
      ],
      panes: [
        [
          [1.7, 1.24],
          [1.41, 1.7],
          [0.92, 1.735],
          [0.92, 1.24],
        ],
        [
          [0.8, 1.24],
          [0.8, 1.735],
          [-0.38, 1.73],
          [-0.38, 1.24],
        ],
        [
          [-0.5, 1.24],
          [-0.5, 1.73],
          [-1.2, 1.725],
          [-1.2, 1.24],
        ],
        [
          [-1.28, 1.24],
          [-1.28, 1.725],
          [-2.04, 1.72],
          [-2.06, 1.24],
        ],
      ],
      cuts: [
        {
          z: 1.7,
          p: [
            [0.46, 0.68],
            [0.74, 0.69],
            [0.74, 0.9],
            [0.46, 0.9],
          ],
          cell: 'headB',
          f: HEAD,
          d: 0.03,
          wall: CHROME,
          r: 0.02,
        },
        {
          z: 1.9,
          p: [
            [-0.1, 0.7],
            [0.43, 0.7],
            [0.43, 0.88],
            [-0.1, 0.88],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.035,
          r: 0.01,
        },
        {
          z: 1.9,
          p: [
            [-0.1, 0.4],
            [0.4, 0.4],
            [0.4, 0.48],
            [-0.1, 0.48],
          ],
          cell: 'mesh',
          f: TEX,
          d: 0.03,
          r: 0.01,
        },
        {
          rear: 1,
          z: -2.2,
          p: [
            [0.66, 0.7],
            [0.8, 0.7],
            [0.8, 1.05],
            [0.66, 1.05],
          ],
          cell: 'tailB',
          f: TAIL,
          d: 0.0,
          r: 0.01,
        },
      ],
    });
    for (const [z, s] of [
      [2.29, 1],
      [-2.4, -1],
    ])
      B.add(
        loft(
          [
            { x: -0.8, y: 0.52, z: z - s * 0.16, w: 0.001 },
            { x: 0.8, y: 0.52, z: z - s * 0.16, w: 0.001 },
          ].length
            ? [
                { y: 0.42, z: z - s * 0.02, a: PI / 2, w: 0.8, t: 0.06, b: 0.1, e: 5 },
                { y: 0.57, z: z - s * 0.02, a: PI / 2, w: 0.8, t: 0.06, b: 0.1, e: 5 },
              ]
            : [],
          { n: 14, cap: [0.3, 0.3] },
        ),
        F(0xb9b7b0, 0.35, 0.6),
      );
    B.add(move(rbox(0.055, 0.17, 0.16, 0.015), 0.795, 0.71, 2.01, 0, -0.2), AMBER, { both: true });
    plates(B, 0.54, 2.352, 0.82, -2.375);
    mirrors(B, 0.82, 1.32, 1.78, { w: 0.15, h: 0.24, f: PLAST });
    handles(
      B,
      [
        [0.842, 1.0, 1.02],
        [0.842, 1.02, 0.74],
      ],
      PLAST,
    );
    B.add(
      tube(
        [
          [-0.3, 1.21, 2.16],
          [-0.1, 1.24, 2.15],
          [0.25, 1.25, 2.13],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [0.3, 1.21, 2.13],
          [0.5, 1.25, 2.05],
          [0.66, 1.29, 1.96],
        ],
        0.009,
        { n: 4 },
      ),
      PLAST,
    );
    // roof rack and its load: sacks, boxes, baskets, a motorbike-sized bundle under a tarpaulin
    const rk = F(0x55585a, 0.5, 0.6);
    for (const x of [-0.66, 0.66]) {
      B.add(
        tube(
          [
            [x, 1.99, 1.0],
            [x, 1.99, -2.15],
          ],
          0.016,
          { n: 4 },
        ),
        rk,
      );
      B.add(
        tube(
          [
            [x, 2.12, 0.98],
            [x, 2.12, -2.13],
          ],
          0.014,
          { n: 4 },
        ),
        rk,
      );
      for (let i = 0; i < 6; i++) {
        const z = 0.98 - i * 0.622;
        B.add(
          tube(
            [
              [x, 1.86, z],
              [x, 2.12, z],
            ],
            0.013,
            { n: 3, cap: null },
          ),
          rk,
        );
      }
    }
    for (let i = 0; i < 6; i++)
      B.add(
        tube(
          [
            [-0.66, 1.99, 0.98 - i * 0.622],
            [0.66, 1.99, 0.98 - i * 0.622],
          ],
          0.013,
          { n: 3, cap: null },
        ),
        rk,
      );
    const lump = (x, y, z, w, h, d, f, cell, ry = 0) =>
      B.add(
        move(
          loft(
            [
              { z: -d / 2, w: w * 0.36, t: h * 0.32, e: 3 },
              { z: -d * 0.36, w: w * 0.5, t: h * 0.5, e: 3 },
              { z: d * 0.3, w: w * 0.48, t: h * 0.47, e: 3 },
              { z: d / 2, w: w * 0.34, t: h * 0.3, e: 3 },
            ],
            { n: 9, uv: true },
          ),
          x,
          y + h / 2,
          z,
          0,
          ry,
        ),
        f,
        { cell },
      );
    const sk = F(0xffffff, 0.9);
    lump(-0.34, 2.0, 0.55, 0.5, 0.24, 0.78, sk, 'sack', 0.1);
    lump(0.26, 2.0, 0.6, 0.52, 0.25, 0.74, sk, 'sack', -0.15);
    lump(-0.05, 2.22, 0.56, 0.52, 0.22, 0.76, sk, 'sack', 1.45);
    B.add(move(rbox(0.52, 0.36, 0.42, 0.015), 0.32, 2.0, 0.02, 0, 0.1), TEX, { cell: 'carton' });
    B.add(move(rbox(0.58, 0.3, 0.46, 0.015), -0.3, 2.0, 0.0, 0, -0.08), TEX, { cell: 'carton' });
    B.add(move(rbox(0.46, 0.3, 0.4, 0.015), -0.26, 2.31, 0.0, 0, 0.2), TEX, { cell: 'carton' });
    lump(0, 1.99, -1.15, 1.34, 0.62, 1.75, F(0x3f78a8, 0.75), 'tarp');
    for (const z of [-0.75, -1.2, -1.65])
      B.add(
        tube(
          [
            [-0.69, 2.1, z],
            [-0.58, 2.5, z],
            [0, 2.63 - abs(z + 1.2) * 0.08, z + 0.04],
            [0.58, 2.5, z],
            [0.69, 2.1, z],
          ],
          0.008,
          { n: 3 },
        ),
        F(0xd8c36a, 0.9),
      );
    lump(0.44, 2.0, -2.08, 0.4, 0.32, 0.34, F(0xb8433a, 0.8), 'check', 0.3);
    lump(-0.36, 2.0, -2.06, 0.5, 0.3, 0.34, F(0x5c7f4a, 0.8), 'stripe', -0.2);
    cabin(B, {
      rows: [
        [1.18, 2],
        [0.1, 3],
        [-0.72, 3],
        [-1.54, 3, 0.5],
      ],
      dash: [1.2, 1.84],
      y: 0.84,
      wheelX: 0.38,
      col: 0x6b5a48,
      driver: drv(33),
    });
    for (const [x, z, s] of [
      [-0.35, 0.02, 41],
      [0.42, -0.8, 43],
    ])
      person(
        B,
        {
          x,
          hip: [0.97, z - 0.1],
          lean: -0.1,
          hand: [
            [x + 0.12, 1.0, z + 0.3],
            [x - 0.12, 1.0, z + 0.3],
          ],
        },
        drv(s),
        2,
      );
    return Z.map(z => carAxle(R, 0.18, 0.775, z, 'wheelC', { steel: true, rr: R * 0.6, deep: 0.35 }));
  });
}
// ------------------------------------------------------------------ light cab-over truck with a printed box body
export function makeBoxTruck(color = 0xdfe3e4, variant = 0) {
  const v = ((variant % 3) + 3) % 3;
  return assemble('truck' + v, color, B => {
    B.dust = 1.2;
    const R = 0.37,
      Z = [1.62, -1.42],
      CZ = 1.72; // the cab is authored about its own origin and moved forward
    B.pre = T => move(T, 0, 0, CZ);
    const g0 = B.glass.bind(B);
    B.glass = (T, ...a) => g0(move(T, 0, 0, CZ), ...a);
    carBody(B, {
      cell: 'cab',
      face: [0, 1, 0.4, 1.4],
      box: true,
      R,
      arch: 0.42,
      axles: [Z[0] - CZ],
      floor: 0.7,
      skirt: 0,
      bar: 0.01,
      tint: [0.3, 0.46],
      frame: PLAST,
      cols: [5, 3, 4],
      low: {
        zf: 0.84,
        zr: -0.86,
        w: 0.845,
        cf: 0.34,
        cr: 0.14,
        nf: 3.2,
        nr: 4,
        crown: 0,
        bot: [
          [-0.9, 0.46],
          [0.9, 0.4],
        ],
        top: [
          [-0.9, 1.3],
          [0.9, 1.3],
        ],
        rows: [
          [0, 0.05, 0.05, 0.01],
          [0.12, 0, 0, 0],
          [0.55, 0, 0.02, 0],
          [0.6, 0.006, 0.025, 0],
          [1, 0.01, 0.075, 0],
        ],
      },
      up: {
        base: { zf: 0.765, zr: -0.86, w: 0.835, cf: 0.34, cr: 0.14, nf: 3.2, nr: 4 },
        roof: { zf: 0.36, zr: -0.8, w: 0.75, cf: 0.3, cr: 0.14, nf: 3, nr: 4 },
        y: [
          [-0.9, 1.985],
          [-0.1, 2.0],
          [0.4, 1.94],
        ],
        crown: 0.035,
        bulge: 0.8,
      },
      ws: [
        [-0.1, 1.36],
        [0.72, 1.36],
        [0.665, 1.86],
        [-0.1, 1.885],
      ],
      rw: [
        [-0.1, 1.5],
        [0.5, 1.5],
        [0.5, 1.8],
        [-0.1, 1.8],
      ],
      dlo: [
        [0.46, 1.34],
        [0.2, 1.84],
        [0.05, 1.9],
        [-0.42, 1.9],
        [-0.42, 1.34],
      ],
      panes: [
        [
          [0.37, 1.38],
          [0.17, 1.8],
          [0.04, 1.855],
          [-0.37, 1.855],
          [-0.37, 1.38],
        ],
      ],
      cuts: [
        {
          z: 0.5,
          p: [
            [0.5, 0.72],
            [0.78, 0.73],
            [0.78, 0.9],
            [0.5, 0.9],
          ],
          lim: 0.56,
          cell: 'headB',
          f: HEAD,
          d: 0.025,
          wall: CHROME,
          r: 0.03,
        },
        {
          z: 0.5,
          p: [
            [-0.1, 0.93],
            [0.55, 0.93],
            [0.55, 1.1],
            [-0.1, 1.1],
          ],
          cell: 'grilA',
          f: TEX,
          d: 0.02,
          r: 0.02,
        },
      ],
    });
    B.add(
      loft(
        [
          { y: 0.43, z: 0.74, a: PI / 2, w: 0.83, t: 0.13, b: 0.1, e: 4.5 },
          { y: 0.6, z: 0.76, a: PI / 2, w: 0.84, t: 0.13, b: 0.1, e: 4.5 },
        ],
        { n: 14, cap: [0.3, 0.3] },
      ),
      F(0x3a3d40, 0.55),
    );
    B.add(card(0.33, 0.145, 0, 0.52, 0.895), PLATE, { cell: 'plate' });
    B.add(move(rbox(0.1, 0.12, 0.12, 0.015), 0.8, 0.74, 0.5), AMBER, { both: true });
    for (const s of [1, -1]) {
      B.add(
        tube(
          [
            [s * 0.83, 1.42, 0.5],
            [s * 1.0, 1.44, 0.6],
            [s * 1.0, 1.86, 0.6],
            [s * 0.8, 1.88, 0.46],
          ],
          0.012,
          { n: 4 },
        ),
        PLAST,
      );
      B.add(move(rbox(0.17, 0.3, 0.045, 0.015), s * 1.0, 1.5, 0.6), PLAST);
      B.add(card(0.145, 0.27, s * 1.0, 1.65, 0.574, PI), F(0x9fb0bb, 0.04, 0.9));
    }
    handles(B, [[0.845, 1.02, -0.28]], PLAST);
    B.add(
      tube(
        [
          [-0.35, 1.37, 0.775],
          [-0.1, 1.42, 0.765],
          [0.25, 1.43, 0.755],
        ],
        0.009,
        { n: 3 },
      ),
      PLAST,
    );
    cabin(B, {
      rows: [[-0.12, 2, 0.56]],
      dash: [1.34, 0.5],
      dashW: 0.56,
      y: 0.92,
      wheelX: 0.4,
      col: 0x3d3f42,
      driver: drv(51),
    });
    B.pre = null;
    B.glass = g0;
    // ladder frame, tanks, mudguards
    const fr = F(0x232426, 0.8),
      rust = F(0x5b3a26, 0.9);
    for (const x of [-0.4, 0.4]) B.add(move(rbox(0.09, 0.16, 4.4, 0), x, 0.56, -0.45), fr);
    for (const z of [0.6, -0.4, -2.5]) B.add(move(rbox(0.8, 0.1, 0.08, 0), 0, 0.59, z), rust);
    B.add(move(rbox(0.4, 0.36, 0.72, 0.05), 0.72, 0.36, 0.28), F(0x8d9194, 0.4, 0.6));
    B.add(move(rbox(0.34, 0.3, 0.5, 0.02), -0.72, 0.4, 0.25), PLAST);
    B.add(
      tube(
        [
          [-0.8, 0.42, -0.25],
          [-0.8, 0.42, -0.85],
        ],
        0.11,
        { n: 9, cap: 0.3 },
      ),
      F(0x7a2a24, 0.5),
    );
    B.add(
      tube(
        [
          [0.42, 0.62, 0.9],
          [0.45, 0.42, 0.2],
          [0.45, 0.42, -0.75],
        ],
        0.035,
        { n: 5 },
      ),
      rust,
    );
    for (const s of [1, -1]) {
      B.add(guardArc(R + 0.09, 0.46, Z[1], R, s * 0.72), F(0x1b1c1e, 0.8));
      B.add(move(rbox(0.4, 0.36, 0.012, 0), s * 0.72, 0.26, Z[1] - 0.56), F(0x141416, 0.9));
    }
    // box body: printed panels, aluminium edge rails, corner posts, doors
    const bx = 0.985,
      y0 = 0.86,
      h = 1.92,
      z1 = 0.74,
      z0 = -2.66,
      cell = ['boxA', 'boxB', 'boxC'][v],
      rail = F(0x9a9fa2, 0.45, 0.5),
      hh = y0 + h,
      side = F(0xffffff, 0.5);
    for (const s of [1, -1])
      B.add(
        quad(
          ...(s > 0
            ? [
                [bx, y0, z1],
                [bx, y0, z0],
                [bx, hh, z0],
                [bx, hh, z1],
              ]
            : [
                [-bx, y0, z0],
                [-bx, y0, z1],
                [-bx, hh, z1],
                [-bx, hh, z0],
              ]),
        ),
        side,
        { cell },
      );
    B.add(card(bx * 2, h, 0, y0 + h / 2, z0, PI), side, { cell: 'doors' });
    B.add(quad([-bx, y0, z1], [bx, y0, z1], [bx, hh, z1], [-bx, hh, z1]), F(0xd4d7d6, 0.6));
    B.add(quad([-bx, hh, z1], [bx, hh, z1], [bx, hh, z0], [-bx, hh, z0]), F(0xc3c4bd, 0.75), { cell: 'tarp' });
    B.add(quad([-bx, y0, z0], [bx, y0, z0], [bx, y0, z1], [-bx, y0, z1]), DARK);
    for (const x of [bx, -bx]) {
      for (const y of [y0, hh])
        B.add(move(rbox(0.055, 0.075, z1 - z0 + 0.04, 0.012), x, y - 0.037, (z0 + z1) / 2), rail);
      for (const z of [z0, z1]) B.add(move(rbox(0.06, h, 0.06, 0.014), x, y0, z), rail);
    }
    for (const y of [y0, hh])
      for (const z of [z0, z1]) B.add(move(rbox(bx * 2, 0.075, 0.055, 0.012), 0, y - 0.037, z), rail);
    for (const x of [0.4, -0.4]) {
      B.add(
        tube(
          [
            [x, y0 + 0.04, z0 - 0.045],
            [x, hh - 0.04, z0 - 0.045],
          ],
          0.016,
          { n: 5 },
        ),
        rail,
      );
      B.add(move(rbox(0.2, 0.03, 0.025, 0), x + sign(x) * -0.1, y0 + 0.62, z0 - 0.06), STEEL);
    }
    for (const s of [1, -1]) {
      B.add(move(rbox(0.028, 0.06, 2.0, 0), s * 0.955, 0.56, 0.0 - 0.1), rail);
      for (const z of [0.8, -0.95]) B.add(move(rbox(0.02, 0.28, 0.04, 0), s * 0.945, 0.58, z), rail);
      B.add(move(rbox(0.3, 0.12, 0.05, 0.01), s * 0.72, 0.7, z0 + 0.02), PLAST);
      B.add(card(0.28, 0.1, s * 0.72, 0.76, z0 - 0.008, PI), TAIL, { cell: 'tailA' });
      B.add(move(rbox(0.05, 0.05, 0.02, 0), s * 0.93, hh - 0.1, z0 - 0.04), F(0xb0161a, 0.2, 0, 0.1));
      B.add(move(rbox(0.05, 0.05, 0.02, 0), s * 0.9, hh - 0.09, z1 + 0.03), AMBER);
    }
    B.add(move(rbox(1.7, 0.1, 0.07, 0.01), 0, 0.44, z0 + 0.04), F(0xb9402c, 0.7));
    B.add(card(0.33, 0.145, 0, 0.68, z0 - 0.01, PI), PLATE, { cell: 'plate' });
    const steer = carAxle(R, 0.2, 0.8, Z[0], 'wheelC', { steel: true, deep: 0.35, rr: R * 0.62 }),
      rear = new Mesh3();
    carWheel(rear, R, 0.19, 0.84, 'wheelC', { steel: true, deep: -0.35, rr: R * 0.62 });
    carWheel(rear, R, 0.19, 0.62, 'wheelC', { steel: true, n: 10 });
    return [steer, { mesh: rear, y: R, z: Z[1] }];
  });
}
function guardArc(r, w, z, y, x) {
  const P = Array.from({ length: 8 }, (_, i) => {
    const a = lerp(-0.05, PI + 0.05, i / 7);
    return [y + r * sin(a), z + r * cos(a)];
  });
  return grid(
    P.map(([q, k]) => [
      [x - w / 2, q, k],
      [x + w / 2, q, k],
    ]),
  ).map(t => (t[0].n[1] < 0 ? [t[0], t[2], t[1]].map(v => ({ ...v, n: v.n.map(k => -k) })) : t));
}
// ------------------------------------------------------------------ city bus, 10.4 m, doors on the kerb (right-hand) side
export function makeCityBus() {
  return assemble('bus', 0xffffff, B => {
    B.dust = 0.9;
    B.cell = [0.22, 0.16, 0.34];
    const R = 0.47,
      Z = [2.7, -2.7];
    carBody(B, {
      cell: 'bus',
      box: true,
      R,
      arch: 0.54,
      axles: Z,
      floor: 0.85,
      skirt: 0,
      bar: 0.004,
      cols: [6, 6, 5],
      face: [0, 1.3, 0.3, 1.6],
      tint: [0.26, 0.52],
      frame: BLACKG,
      low: {
        zf: 5.22,
        zr: -5.22,
        w: 1.25,
        cf: 0.42,
        cr: 0.28,
        nf: 3.2,
        nr: 3.6,
        crown: 0,
        bot: [
          [-5.3, 0.36],
          [5.3, 0.32],
        ],
        top: [
          [-5.3, 1.24],
          [5.3, 1.24],
        ],
        rows: [
          [0, 0.05, 0.07, 0.05],
          [0.08, 0, 0, 0],
          [0.5, 0, 0.01, 0],
          [1, 0.004, 0.05, 0.01],
        ],
      },
      up: {
        base: { zf: 5.17, zr: -5.21, w: 1.246, cf: 0.42, cr: 0.28, nf: 3.2, nr: 3.6 },
        roof: { zf: 4.98, zr: -5.1, w: 1.12, cf: 0.4, cr: 0.28, nf: 3.2, nr: 3.4 },
        y: [
          [-5.3, 2.96],
          [5.3, 2.96],
        ],
        crown: 0.09,
        bulge: 1,
        t: [0, 0.45, 0.8, 0.92, 1],
      },
      upTex: true,
      ws: [
        [-0.1, 1.3],
        [1.13, 1.3],
        [1.08, 2.38],
        [-0.1, 2.42],
      ],
      rw: [
        [-0.1, 1.75],
        [0.92, 1.75],
        [0.88, 2.45],
        [-0.1, 2.48],
      ],
      dlo: [
        [4.72, 1.34],
        [4.68, 2.52],
        [-4.78, 2.52],
        [-4.82, 1.34],
      ],
      panes: [
        [4.62, 3.62],
        [3.54, 2.42],
        [2.34, 1.12],
        [1.04, -0.18],
        [-0.26, -1.48],
        [-1.56, -2.78],
        [-2.86, -3.76],
        [-3.84, -4.7],
      ].map(([a, b]) => [
        [a, 1.39],
        [a, 2.46],
        [b, 2.46],
        [b, 1.39],
      ]),
      cuts: [
        {
          z: 4.6,
          p: [
            [0.66, 0.74],
            [1.12, 0.76],
            [1.1, 0.95],
            [0.66, 0.92],
          ],
          lim: 4.92,
          cell: 'headA',
          f: HEAD,
          d: 0.02,
          wall: CHROME,
        },
        {
          z: 4.6,
          p: [
            [-0.1, 0.42],
            [0.58, 0.42],
            [0.58, 0.56],
            [-0.1, 0.56],
          ],
          cell: 'mesh',
          f: TEX,
          d: 0.03,
        },
        {
          z: 4.6,
          p: [
            [-0.1, 2.5],
            [0.86, 2.5],
            [0.84, 2.74],
            [-0.1, 2.76],
          ],
          f: BLACKG,
          d: 0.015,
        },
        {
          rear: 1,
          z: -4.8,
          p: [
            [1.0, 0.78],
            [1.17, 0.78],
            [1.17, 1.3],
            [1.0, 1.3],
          ],
          cell: 'tailB',
          f: TAIL,
          d: 0,
          r: 0.02,
        },
        {
          rear: 1,
          z: -4.8,
          p: [
            [-0.1, 0.42],
            [0.5, 0.42],
            [0.5, 0.5],
            [-0.1, 0.5],
          ],
          cell: 'mesh',
          f: TEX,
          d: 0.02,
        },
      ],
    });
    const lab = (c, w, h, x, y, z, ry) =>
      B.add(card(w, h, x, y, z, ry), F(0xffffff, 0.5, 0, c === 'busroute' ? 0.5 : 0), { cell: c });
    lab('busroute', 1.3, 0.21, 0, 2.63, 5.085, 0);
    lab('bustext', 1.9, 0.26, 1.247, 2.62, 1.0, PI / 2);
    lab('bustext', 1.9, 0.26, -1.247, 2.62, 1.0, -PI / 2);
    lab('busroute', 0.9, 0.19, 0, 2.62, -5.155, PI);
    // two double-leaf doors
    for (const z of [4.12, -0.83]) {
      const d = 1.08;
      B.add(
        quad(
          [-1.262, 0.42, z - d / 2],
          [-1.262, 0.42, z + d / 2],
          [-1.258, 2.44, z + d / 2],
          [-1.258, 2.44, z - d / 2],
        ),
        F(0x1d5fae, 0.3),
      );
      for (const k of [-1, 1]) {
        const c = z + (k * d) / 4,
          w = d / 4 - 0.055;
        B.glass(
          quad([-1.268, 0.58, c - w], [-1.268, 0.58, c + w], [-1.262, 2.36, c + w], [-1.262, 2.36, c - w]),
          0x0a1113,
          0.82,
        );
        B.add(
          tube(
            [
              [-1.285, 1.0, z + k * 0.06],
              [-1.285, 1.55, z + k * 0.06],
            ],
            0.014,
            { n: 4 },
          ),
          F(0xe0b030, 0.4),
        );
      }
      for (const q of [z - d / 2, z, z + d / 2]) B.add(move(rbox(0.03, 2.04, 0.035, 0), -1.262, 0.41, q), PLAST);
    }
    for (const s of [1, -1]) {
      B.add(
        tube(
          [
            [s * 0.96, 2.6, 4.86],
            [s * 1.16, 2.62, 5.36],
            [s * 1.27, 2.32, 5.44],
          ],
          0.022,
          { n: 5, sub: 2 },
        ),
        PLAST,
      );
      B.add(
        move(
          loft(
            [
              { z: 0.06, w: 0.08, t: 0.14, e: 3 },
              { z: 0, w: 0.12, t: 0.21, e: 3 },
              { z: -0.05, w: 0.12, t: 0.21, e: 3 },
            ],
            { n: 10, cap: [0.4, 0] },
          ),
          s * 1.28,
          2.1,
          5.44,
        ),
        PLAST,
      );
      B.add(card(0.2, 0.37, s * 1.28, 2.1, 5.385, PI), F(0x9fb0bb, 0.04, 0.9));
    }
    B.add(
      tube(
        [
          [-0.9, 1.32, 5.19],
          [-0.45, 1.4, 5.2],
          [0.05, 1.46, 5.2],
        ],
        0.013,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [0.1, 1.32, 5.21],
          [0.5, 1.4, 5.19],
          [0.95, 1.46, 5.09],
        ],
        0.013,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(move(rbox(1.7, 0.22, 2.3, 0.06), 0, 3.0, -1.6), F(0xe4e7e8, 0.6));
    B.add(move(rbox(1.3, 0.16, 1.2, 0.05), 0, 3.02, 2.0), F(0xe4e7e8, 0.6));
    for (const z of [-2.3, -1.6, -0.9]) B.add(move(rbox(0.52, 0.02, 0.5, 0), 0, 3.22, z), F(0x2a2d30, 0.8));
    plates(B, 0.5, 5.232, 0, 0);
    B.add(card(0.33, 0.145, 0, 0.46 + 0.56, -5.235, PI), PLATE, { cell: 'plate' });
    // saloon: floor, seats, grab rails, passengers
    const st = F(0x2c5f9e, 0.7);
    for (const z of [2.6, 1.7, 0.8, -1.9, -2.8, -3.7])
      for (const x of [-0.78, 0.78])
        if (!(x < 0 && z > 3)) {
          B.add(move(rbox(0.84, 0.1, 0.42, 0), x, 1.12, z), st);
          B.add(move(rbox(0.84, 0.62, 0.08, 0), x, 1.18, z - 0.22, -0.12), st);
        }
    for (const x of [-0.42, 0.42]) {
      B.add(
        tube(
          [
            [x, 2.55, 4.0],
            [x, 2.55, -4.4],
          ],
          0.016,
          { n: 4 },
        ),
        F(0xe0b030, 0.4),
      );
      for (const z of [3, 0, -2.4])
        B.add(
          tube(
            [
              [x, 0.85, z],
              [x, 2.55, z],
            ],
            0.016,
            { n: 4 },
          ),
          F(0xe0b030, 0.4),
        );
    }
    B.add(move(rbox(1.0, 0.5, 0.5, 0), 0.62, 1.0, 4.62), TRIM);
    person(
      B,
      {
        x: 0.62,
        hip: [1.28, 3.92],
        lean: 0,
        hand: [
          [0.8, 1.58, 4.38],
          [0.44, 1.58, 4.38],
        ],
      },
      drv(61),
      2,
    );
    B.add(move(rbox(0.5, 0.75, 0.12, 0), 0.62, 1.15, 3.72), SEAT);
    for (const [x, z, s] of [
      [0.95, 1.62, 62],
      [-0.95, 0.72, 63],
      [0.62, -1.98, 64],
    ])
      person(
        B,
        {
          x,
          hip: [1.32, z],
          lean: -0.08,
          hand: [
            [x + 0.12, 1.36, z + 0.3],
            [x - 0.12, 1.36, z + 0.3],
          ],
        },
        drv(s),
        2,
      );
    const rear = new Mesh3();
    carWheel(rear, R, 0.26, 1.09, 'wheelC', { steel: true, deep: -0.3, rr: R * 0.6 });
    return [
      carAxle(R, 0.28, 1.23, Z[0], 'wheelC', { steel: true, deep: 0.4, rr: R * 0.6 }),
      { mesh: rear, y: R, z: Z[1] },
    ];
  });
}
// ------------------------------------------------------------------ campus minibus: plain white 25-seater, 7 m, folding door on the right
export function makeMinibus(color = 0xf1f1ec) {
  return assemble('coach', color, B => {
    B.dust = 0.3;
    B.cell = [0.2, 0.15, 0.3];
    const R = 0.385,
      Z = [1.97, -1.97],
      W = 1.03,
      SEAM = F(0x55585a, 0.8),
      LINE = F(0x9aa0a4, 0.45, 0.3);
    carBody(B, {
      cell: 'coach',
      box: true,
      R,
      arch: 0.455,
      axles: Z,
      floor: 0.72,
      skirt: 0,
      bar: 0.02,
      cols: [6, 6, 5],
      tint: [0.34, 0.52],
      frame: BLACKG,
      low: {
        zf: 3.13,
        zr: -3.78,
        w: W,
        cf: 0.4,
        cr: 0.24,
        nf: 2.7,
        nr: 3.6,
        crown: 0,
        bot: [
          [-3.9, 0.42],
          [-2.6, 0.33],
          [3.3, 0.3],
        ],
        top: [
          [-3.9, 1.2],
          [3.3, 1.2],
        ],
        rows: [
          [0, 0.06, 0.06, 0.05],
          [0.07, 0.004, 0, 0],
          [0.3, 0, 0, 0],
          [0.34, 0.006, 0.02, 0.012],
          [0.62, 0, 0.035, 0.016],
          [1, 0.01, 0.085, 0.03],
        ],
      },
      up: {
        base: { zf: 3.045, zr: -3.75, w: W - 0.01, cf: 0.4, cr: 0.24, nf: 2.7, nr: 3.6 },
        roof: { zf: 2.58, zr: -3.56, w: 0.885, cf: 0.42, cr: 0.26, nf: 2.7, nr: 3.4 },
        y: [
          [-3.8, 2.47],
          [-2.8, 2.52],
          [1.6, 2.52],
          [2.7, 2.45],
        ],
        crown: 0.085,
        bulge: 0.9,
        t: [0, 0.3, 0.58, 0.8, 0.93, 1],
      },
      ws: [
        [-0.1, 1.22],
        [0.9, 1.24],
        [0.8, 2.1],
        [-0.1, 2.16],
      ],
      rw: [
        [-0.1, 1.42],
        [0.76, 1.42],
        [0.7, 2.08],
        [-0.1, 2.11],
      ],
      dlo: [
        [2.66, 1.24],
        [2.36, 2.1],
        [2.2, 2.13],
        [-3.36, 2.13],
        [-3.42, 1.26],
      ],
      panes: [
        [
          [2.55, 1.28],
          [2.3, 2.05],
          [1.72, 2.08],
          [1.72, 1.28],
        ],
        ...[
          [1.62, 0.72],
          [0.64, -0.36],
          [-0.44, -1.44],
          [-1.52, -2.42],
          [-2.5, -3.32],
        ].map(([a, b]) => [
          [a, 1.3],
          [a, 2.09],
          [b, 2.09],
          [b, 1.3],
        ]),
      ],
      cuts: [
        {
          z: 2.5,
          p: [
            [0.55, 0.72],
            [0.88, 0.73],
            [0.87, 0.94],
            [0.55, 0.93],
          ],
          lim: 2.66,
          cell: 'headA',
          f: HEAD,
          d: 0.02,
          wall: CHROME,
        },
        {
          z: 2.7,
          p: [
            [-0.1, 0.76],
            [0.49, 0.76],
            [0.49, 0.9],
            [-0.1, 0.9],
          ],
          cell: 'mesh',
          f: TEX,
          d: 0.03,
          r: 0.02,
        },
        {
          z: 2.7,
          p: [
            [-0.1, 0.4],
            [0.46, 0.4],
            [0.46, 0.5],
            [-0.1, 0.5],
          ],
          cell: 'mesh',
          f: TEX,
          d: 0.03,
          r: 0.02,
        },
        {
          rear: 1,
          z: -3.2,
          p: [
            [0.76, 0.72],
            [0.92, 0.72],
            [0.92, 1.16],
            [0.76, 1.16],
          ],
          cell: 'tailB',
          f: TAIL,
          d: 0,
          r: 0.02,
        },
      ],
    });
    // bumper parting lines, waist moulding, window sliders
    for (const x of [W + 0.002]) {
      B.add(move(rbox(0.012, 0.035, 4.0, 0.004), x, 1.075, -0.55), LINE, { both: true });
      B.add(move(rbox(0.01, 0.03, 2.9, 0.004), x, 0.6, 0), LINE, { both: true });
      for (const z of [2.62, 1.36, -1.36, -2.66])
        B.add(move(rbox(0.006, 0.62, 0.01, 0), x - 0.003, 0.42, z), SEAM, { both: true });
    }
    for (const z of [0.18, -0.9, -1.97])
      B.add(move(rbox(0.014, 0.78, 0.022, 0), 0.985, 1.305, z, 0, 0, 0.085), F(0x24272a, 0.4), { both: true });
    B.add(move(rbox(1.02, 0.012, 0.012, 0), 0, 1.02, 3.105), LINE);
    // driver's door on the right-hand-drive side is only a seam; passenger door is a glazed folding pair
    {
      const zc = 1.17,
        d = 0.84,
        x = -(W + 0.006),
        xt = -0.945;
      B.add(
        quad([x, 0.44, zc - d / 2], [x, 0.44, zc + d / 2], [x, 1.26, zc + d / 2], [x, 1.26, zc - d / 2]),
        F(0xeeeeea, 0.3, 0.1),
      );
      B.add(
        quad(
          [x, 1.26, zc - d / 2],
          [x, 1.26, zc + d / 2],
          [xt - 0.02, 2.12, zc + d / 2],
          [xt - 0.02, 2.12, zc - d / 2],
        ),
        F(0x16181a, 0.3),
      );
      for (const k of [-1, 1]) {
        const c = zc + (k * d) / 4,
          w = d / 4 - 0.05;
        B.glass(
          quad([x - 0.006, 0.62, c - w], [x - 0.006, 0.62, c + w], [x - 0.006, 1.24, c + w], [x - 0.006, 1.24, c - w]),
          0x0a1113,
          0.8,
        );
        B.glass(
          quad([x - 0.006, 1.3, c - w], [x - 0.006, 1.3, c + w], [xt - 0.028, 2.05, c + w], [xt - 0.028, 2.05, c - w]),
          0x0a1113,
          0.8,
        );
        B.add(
          tube(
            [
              [x - 0.03, 0.95, zc + k * 0.06],
              [x - 0.03, 1.35, zc + k * 0.06],
            ],
            0.011,
            { n: 4 },
          ),
          CHROME,
        );
      }
      for (const q of [zc - d / 2, zc, zc + d / 2]) B.add(move(rbox(0.014, 0.84, 0.024, 0), x, 0.43, q), PLAST);
      B.add(move(rbox(0.16, 0.03, d, 0.008), x + 0.02, 0.4, zc), PLAST);
    }
    // mirrors on arms, wipers, lamps, plates, roof units
    for (const s of [1, -1]) {
      B.add(
        tube(
          [
            [s * 0.86, 2.05, 2.62],
            [s * 1.02, 2.1, 3.02],
            [s * 1.13, 1.96, 3.1],
          ],
          0.015,
          { n: 5, sub: 2 },
        ),
        PLAST,
      );
      B.add(
        move(
          loft(
            [
              { z: 0.045, w: 0.06, t: 0.11, e: 3 },
              { z: 0, w: 0.09, t: 0.17, e: 3 },
              { z: -0.04, w: 0.09, t: 0.17, e: 3 },
            ],
            { n: 10, cap: [0.4, 0] },
          ),
          s * 1.14,
          1.8,
          3.1,
        ),
        PLAST,
      );
      B.add(card(0.155, 0.3, s * 1.14, 1.8, 3.057, PI), F(0x9fb0bb, 0.04, 0.9));
    }
    B.add(
      tube(
        [
          [-0.72, 1.2, 2.98],
          [-0.35, 1.27, 3.03],
          [0.02, 1.31, 3.03],
        ],
        0.011,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(
      tube(
        [
          [0.1, 1.2, 3.06],
          [0.46, 1.27, 3.02],
          [0.8, 1.32, 2.87],
        ],
        0.011,
        { n: 4 },
      ),
      PLAST,
    );
    B.add(move(rbox(0.05, 0.1, 0.15, 0.012), 0.985, 0.78, 2.86, 0, -0.55), AMBER, { both: true });
    plates(B, 0.6, 3.128, 0, 0);
    B.add(card(0.33, 0.145, 0, 0.96, -3.782, PI), PLATE, { cell: 'plate' });
    B.add(move(rbox(1.5, 0.16, 0.07, 0.03), 0, 0.42, -3.79), F(0xe6e6e2, 0.4));
    B.add(move(rbox(1.25, 0.15, 1.75, 0.06), 0, 2.585, -1.5), F(0xe8e9e6, 0.5));
    for (const z of [-1.95, -1.1]) B.add(move(rbox(0.46, 0.012, 0.46, 0), 0, 2.732, z), F(0x2a2d30, 0.8));
    B.add(move(rbox(0.6, 0.07, 0.5, 0.03), 0, 2.59, 1.1), F(0xe8e9e6, 0.5));
    // saloon: dashboard, steering wheel, seats with white head covers, curtains tied at the pillars
    B.add(move(rbox(1.66, 0.34, 0.42, 0.06), 0, 0.92, 2.62), TRIM);
    {
      const w = Array.from({ length: 13 }, (_, i) => [0.21 * cos((i / 6) * PI), 0.21 * sin((i / 6) * PI), 0]);
      B.add(move(tube(w, 0.015, { n: 4, cap: null }), -0.46, 1.3, 2.3, -0.95), RUB);
    }
    const st = F(0x56606b, 0.85),
      hc = F(0xdedbd2, 0.9);
    for (const [x, z] of [
      [-0.46, 1.86],
      ...[0.95, 0.2, -0.55, -1.3, -2.05, -2.85].flatMap(z => [
        [0.55, z],
        [-0.6, z],
      ]),
    ]) {
      if (x < 0 && z === 0.95) continue;
      const w = x === -0.46 ? 0.48 : 0.72;
      B.add(move(rbox(w, 0.12, 0.44, 0), x, 1.0, z), st);
      B.add(move(rbox(w, 0.66, 0.1, 0.03), x, 1.08, z - 0.22, -0.14), st);
      B.add(move(rbox(w * 0.9, 0.22, 0.115, 0.03), x, 1.54, z - 0.285, -0.14), hc);
    }
    for (const z of [0.68, -0.4, -1.48, -2.46])
      B.add(move(rbox(0.03, 0.74, 0.13, 0.012), 0.9, 1.32, z, 0, 0, 0.085), F(0xb9a988, 0.9), { both: true });
    const rear = new Mesh3();
    carWheel(rear, R, 0.21, 0.9, 'wheelC', { steel: true, deep: -0.3, rr: R * 0.6 });
    return [
      carAxle(R, 0.2, 1.0, Z[0], 'wheelC', { steel: true, deep: 0.4, rr: R * 0.6 }),
      { mesh: rear, y: R, z: Z[1] },
    ];
  });
}
// ================================================================== two-wheelers
const RUBM = F(0x1d1c1b, 0.9),
  GREYP = F(0x33363a, 0.55),
  ALU = F(0x9da2a6, 0.38, 0.7),
  SADDLE = F(0x1c1d20, 0.7);
function motoWheel(B, R, W, { rim = ALU, spokes = 5, wire = false, disc = 0 } = {}) {
  const h = W / 2,
    rr = R - 0.058;
  B.add(
    turn(
      [
        [rr, -h * 0.7],
        [R - 0.028, -h],
        [R - 0.003, -h * 0.45],
        [R - 0.003, h * 0.45],
        [R - 0.028, h],
        [rr, h * 0.7],
      ],
      16,
      { uv: true },
    ),
    RUBM,
    { cell: 'tyreside' },
  );
  B.add(
    turn(
      [
        [rr + 0.004, h * 0.74],
        [rr - 0.004, h * 0.8],
        [rr - 0.014, 0],
        [rr - 0.004, -h * 0.8],
        [rr + 0.004, -h * 0.74],
      ],
      16,
    ),
    rim,
  );
  B.add(
    turn(
      [
        [0.001, -0.05],
        [0.036, -0.045],
        [0.04, 0],
        [0.036, 0.045],
        [0.001, 0.05],
      ],
      9,
    ),
    ALU,
  );
  B.add(
    turn(
      [
        [0.001, -0.075],
        [0.011, -0.075],
        [0.011, 0.075],
        [0.001, 0.075],
      ],
      6,
    ),
    STEEL,
  );
  if (wire)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 2 * PI,
        b = a + (i % 4 < 2 ? 0.5 : -0.5),
        s = i % 2 ? 1 : -1;
      B.add(
        tube(
          [
            [s * 0.035, 0.03 * cos(b), 0.03 * sin(b)],
            [0, rr * cos(a), rr * sin(a)],
          ],
          0.0022,
          { n: 3, cap: null },
        ),
        CHROME,
      );
    }
  else
    for (let i = 0; i < spokes; i++)
      for (const s of [-0.17, 0.17]) {
        const a = (i / spokes) * 2 * PI;
        B.add(
          tube(
            [
              [0, 0.03 * cos(a), 0.03 * sin(a)],
              [0, rr * cos(a + s), rr * sin(a + s)],
            ],
            0.011,
            { n: 4, cap: null },
          ),
          rim,
        );
      }
  if (disc)
    B.add(
      turn(
        [
          [0.06, disc],
          [0.092, disc],
          [0.092, disc + 0.004],
          [0.06, disc + 0.004],
        ],
        14,
      ),
      F(0xb9bec2, 0.25, 0.85),
    );
}
// curved sheet around an axle, angles in degrees, 0 = ahead, 90 = up
function guard(B, y, z, r, a0, a1, w, f, n = 8, drop = 0.03) {
  const G = [];
  for (let i = 0; i <= n; i++) {
    const a = (lerp(a0, a1, i / n) * PI) / 180,
      k = w * (1 - 0.3 * abs((i / n) * 2 - 1) ** 4);
    G.push(
      [-1, -0.8, 0, 0.8, 1].map(q => {
        const R = r - drop * abs(q) ** 4;
        return [q * k, y + R * sin(a), z + R * cos(a)];
      }),
    );
  }
  const T = grid(G);
  B.add(T[0][0].n[1] * sin((a0 * PI) / 180) + T[0][0].n[2] * cos((a0 * PI) / 180) < 0 ? turnOver(T) : T, f);
}
const B2 = { both: true };
function bars(B, y, z, half, f = PLAST, mir = true) {
  B.add(
    tube(
      [
        [half, y, z - 0.05],
        [0.12, y + 0.01, z],
        [-0.12, y + 0.01, z],
        [-half, y, z - 0.05],
      ],
      0.011,
      { n: 5 },
    ),
    STEEL,
  );
  B.add(
    tube(
      [
        [half - 0.11, y, z - 0.034],
        [half + 0.005, y, z - 0.051],
      ],
      0.018,
      { n: 7, cap: 0.3 },
    ),
    RUBM,
    B2,
  );
  B.add(move(rbox(0.05, 0.038, 0.05, 0), half - 0.145, y - 0.018, z - 0.02), PLAST, B2);
  B.add(
    tube(
      [
        [half - 0.14, y, z + 0.01],
        [half - 0.02, y - 0.006, z + 0.012],
      ],
      0.006,
      { n: 4 },
    ),
    ALU,
    B2,
  );
  if (mir) {
    B.add(
      tube(
        [
          [half - 0.13, y + 0.02, z - 0.01],
          [half - 0.08, y + 0.12, z + 0.02],
          [half - 0.02, y + 0.19, z + 0.01],
        ],
        0.006,
        { n: 4, cap: null },
      ),
      PLAST,
      B2,
    );
    B.add(
      move(
        loft(
          [
            { z: 0.022, w: 0.03, t: 0.018 },
            { z: 0.008, w: 0.056, t: 0.036, e: 2.8 },
            { z: -0.004, w: 0.056, t: 0.036, e: 2.8 },
          ],
          { n: 8, cap: [0.3, 0] },
        ),
        half + 0.005,
        y + 0.2,
        z + 0.01,
        0,
        0.1,
      ),
      f,
      B2,
    );
    B.add(
      move(
        quad([0.044, -0.027, 0], [-0.044, -0.027, 0], [-0.044, 0.027, 0], [0.044, 0.027, 0]),
        half + 0.005,
        y + 0.2,
        z + 0.004,
        0,
        0.1,
      ),
      F(0xa9bac4, 0.04, 0.9),
      B2,
    );
  }
}
const YA = (y, z, w, t, b = t, e = 2.4) => ({ y, z, a: PI / 2, w, t, b, e }),
  ZA = (z, y, w, t, b = t, e = 2.4) => ({ z, y, w, t, b, e });
// Step-through commuter: leg shields, exposed horizontal engine, wire wheels.
function stepBike(B, { basket = false, accent = 0xe9e7e0 } = {}) {
  const R = 0.28,
    FZ = 0.64,
    RZ = -0.6,
    ac = F(accent, 0.3);
  B.add(
    loft(
      [
        YA(0.27, 0.19, 0.1, 0.02, 0.03),
        YA(0.42, 0.25, 0.175, 0.032, 0.028),
        YA(0.6, 0.295, 0.215, 0.045, 0.024),
        YA(0.76, 0.285, 0.195, 0.055, 0.024),
        YA(0.88, 0.255, 0.1, 0.05, 0.03),
      ],
      { n: 10, cap: [0.2, 0.3] },
    ),
    ac,
  );
  B.add(
    loft(
      [
        YA(0.44, 0.295, 0.045, 0.03),
        YA(0.62, 0.335, 0.085, 0.05),
        YA(0.8, 0.315, 0.085, 0.06),
        YA(0.92, 0.27, 0.06, 0.05),
      ],
      { n: 8, cap: [0.4, 0.3] },
    ),
    PAINT,
  );
  B.add(
    loft(
      [
        ZA(0.26, 0.62, 0.05, 0.06),
        ZA(0.1, 0.47, 0.062, 0.055),
        ZA(-0.06, 0.43, 0.07, 0.07),
        ZA(-0.2, 0.5, 0.085, 0.11),
      ],
      { n: 8, cap: [null, null] },
    ),
    PAINT,
  );
  B.add(
    loft(
      [
        ZA(-0.03, 0.52, 0.075, 0.13, 0.1),
        ZA(-0.18, 0.575, 0.125, 0.125, 0.13),
        ZA(-0.42, 0.635, 0.135, 0.09, 0.1),
        ZA(-0.7, 0.7, 0.1, 0.06, 0.06),
        ZA(-0.92, 0.755, 0.05, 0.035, 0.03),
      ],
      { n: 10, cap: [0.3, 0.5] },
    ),
    PAINT,
  );
  B.add(move(rbox(0.012, 0.05, 0.34, 0.003), 0.132, 0.6, -0.42, 0.22), ac, B2);
  B.add(
    loft(
      [
        ZA(0.0, 0.715, 0.065, 0.025),
        ZA(-0.16, 0.735, 0.115, 0.04),
        ZA(-0.42, 0.755, 0.135, 0.045),
        ZA(-0.66, 0.785, 0.125, 0.045),
        ZA(-0.84, 0.81, 0.085, 0.035),
      ],
      { n: 9, cap: [0.6, 0.6] },
    ),
    SADDLE,
  );
  B.add(
    tube(
      [
        [0.1, 0.74, -0.72],
        [0.12, 0.8, -0.88],
        [0, 0.835, -0.98],
      ],
      0.01,
      { n: 4 },
    ),
    CHROME,
    B2,
  );
  // engine, exhaust, chain case, swing arm, shocks
  B.add(
    loft([ZA(0.16, 0.335, 0.055, 0.055, 0.055, 4), ZA(0.02, 0.33, 0.062, 0.06, 0.06, 4)], {
      n: 8,
      cap: [0.2, null],
      uv: true,
    }),
    F(0xffffff, 0.5, 0.4),
    { cell: 'mesh' },
  );
  B.add(
    loft(
      [{ x: -0.115, y: 0.3, z: -0.1, a: 0, w: 0.001, t: 0.01 }].concat([]).length
        ? [
            ZA(0.03, 0.31, 0.11, 0.07, 0.07, 3),
            ZA(-0.1, 0.3, 0.13, 0.1, 0.1, 2.6),
            ZA(-0.25, 0.31, 0.1, 0.075, 0.08, 2.6),
          ]
        : [],
      { n: 9, cap: [0.2, 0.3] },
    ),
    ALU,
  );
  B.add(
    turn(
      [
        [0.001, 0.135],
        [0.07, 0.135],
        [0.08, 0.12],
        [0.08, 0.09],
      ],
      12,
    ).map(t => t.map(v => ({ ...v, p: [v.p[0], v.p[1] + 0.3, v.p[2] - 0.11] }))),
    F(0x8a8f93, 0.3, 0.7),
    B2,
  );
  B.add(
    tube(
      [
        [-0.05, 0.27, 0.1],
        [-0.1, 0.2, 0.02],
        [-0.125, 0.2, -0.25],
        [-0.13, 0.24, -0.42],
      ],
      0.015,
      { n: 5, sub: 2 },
    ),
    CHROME,
  );
  B.add(
    loft(
      [
        ZA(-0.38, 0.235, 0.034, 0.034),
        ZA(-0.48, 0.255, 0.046, 0.046),
        ZA(-0.86, 0.335, 0.046, 0.046),
        ZA(-0.93, 0.35, 0.03, 0.03),
      ],
      { n: 8, cap: [0.2, 0.1] },
    ).map(t => t.map(v => ({ ...v, p: [v.p[0] - 0.145, v.p[1], v.p[2]] }))),
    CHROME,
  );
  B.add(
    loft([ZA(-0.22, 0.305, 0.012, 0.045), ZA(-0.42, 0.295, 0.014, 0.05), ZA(-0.66, 0.285, 0.012, 0.045)], {
      n: 7,
      cap: [0.5, 0.5],
    }).map(t => t.map(v => ({ ...v, p: [v.p[0] + 0.085, v.p[1], v.p[2]] }))),
    GREYP,
  );
  B.add(
    tube(
      [
        [0.075, 0.3, -0.2],
        [0.075, 0.28, RZ - 0.03],
      ],
      0.014,
      { n: 4 },
    ),
    GREYP,
    B2,
  );
  B.add(
    tube(
      [
        [0.105, 0.6, -0.5],
        [0.105, 0.46, -0.545],
      ],
      0.02,
      { n: 6 },
    ),
    CHROME,
    B2,
  );
  B.add(
    tube(
      [
        [0.105, 0.47, -0.54],
        [0.1, 0.29, RZ],
      ],
      0.013,
      { n: 5 },
    ),
    F(0xc8412d, 0.4),
    B2,
  );
  // front end
  B.add(
    tube(
      [
        [0.062, 0.9, 0.33],
        [0.062, 0.55, 0.5],
        [0.058, R, FZ],
      ],
      [0.017, 0.019, 0.022],
      { n: 6 },
    ),
    GREYP,
    B2,
  );
  B.add(
    tube(
      [
        [0, 0.6, 0.37],
        [0, 0.95, 0.26],
      ],
      0.03,
      { n: 6 },
    ),
    GREYP,
  );
  guard(B, R, FZ, R + 0.03, 18, 165, 0.062, PAINT);
  guard(B, R, RZ, R + 0.035, 60, 195, 0.062, GREYP, 7);
  B.add(
    loft(
      [
        ZA(0.4, 0.985, 0.07, 0.062),
        ZA(0.32, 1.0, 0.095, 0.062),
        ZA(0.22, 1.01, 0.11, 0.04),
        ZA(0.15, 1.01, 0.08, 0.025),
      ],
      { n: 9, cap: [null, 0.3] },
    ),
    PAINT,
  );
  B.add(
    move(
      grid(
        [
          [1, 0],
          [0.72, 0.012],
          [0.001, 0.018],
        ].map(([k, d]) =>
          Array.from({ length: 10 }, (_, j) => {
            const a = (j / 10) * 2 * PI;
            return [0.066 * k * sin(a), 0.058 * k * cos(a), d];
          }),
        ),
        { wrap: true },
      ).map(t => (t[0].n[2] < 0 ? [t[0], t[2], t[1]].map(v => ({ ...v, n: v.n.map(q => -q) })) : t)),
      0,
      0.985,
      0.4,
    ),
    HEAD,
    { uv: p => uvOf('headB', 0.4 + p[0] * 3.2, 0.5 + (p[1] - 0.985) * 7) },
  );
  B.add(
    card(0.09, 0.05, 0, 1.045, 0.245, PI, 0).map(t =>
      t.map(v => ({
        ...v,
        p: [v.p[0], v.p[1] + (v.p[1] > 1.04 ? -0.004 : -0.012), v.p[2] + (v.p[1] > 1.045 ? 0.03 : -0.01)],
      })),
    ),
    BLACKG,
  );
  bars(B, 1.005, 0.26, 0.33, CHROME);
  for (const [z, y, x] of [
    [0.36, 0.88, 0.12],
    [-0.86, 0.7, 0.1],
  ])
    B.add(
      loft([ZA(z + 0.025, y, 0.018, 0.016), ZA(z, y, 0.03, 0.022), ZA(z - 0.025, y, 0.018, 0.016)], { n: 6 }).map(t =>
        t.map(v => ({ ...v, p: [v.p[0] + x, v.p[1], v.p[2]] })),
      ),
      AMBER,
      B2,
    );
  B.add(loft([ZA(-0.88, 0.735, 0.055, 0.035), ZA(-0.955, 0.725, 0.048, 0.03)], { n: 8, cap: [null, 0.5] }), TAIL, {
    uv: p => uvOf('tailB', 0.5 + p[0] / 0.12, 0.5 + (p[1] - 0.73) / 0.075),
  });
  B.add(
    tube(
      [
        [0, 0.66, -0.84],
        [0, 0.56, -0.95],
      ],
      0.012,
      { n: 4 },
    ),
    PLAST,
  );
  B.add(card(0.19, 0.15, 0, 0.555, -0.962, PI, -0.12), PLATE, { cell: 'mplate' });
  B.add(
    tube(
      [
        [0.1, 0.295, -0.02],
        [0.23, 0.3, -0.02],
      ],
      0.014,
      { n: 5 },
    ),
    RUBM,
    B2,
  );
  B.add(
    tube(
      [
        [0.09, 0.36, -0.44],
        [0.2, 0.37, -0.46],
      ],
      0.012,
      { n: 5 },
    ),
    RUBM,
    B2,
  );
  B.add(
    tube(
      [
        [0.08, 0.22, -0.18],
        [0.13, 0.19, -0.42],
      ],
      0.009,
      { n: 4 },
    ),
    STEEL,
  );
  if (basket) {
    const w = [0.17, 0.13],
      z0 = 0.43,
      G = F(0x9a9ea1, 0.4, 0.6);
    for (const y of [0.8, 0.9, 1.0]) {
      const k = lerp(w[1], w[0], (y - 0.8) / 0.2);
      B.add(
        tube(
          [
            [-k, y, z0],
            [k, y, z0],
            [k, y, z0 + 0.22],
            [-k, y, z0 + 0.22],
            [-k, y, z0],
          ],
          0.004,
          { n: 3, cap: null },
        ),
        G,
      );
    }
    for (let i = 0; i < 6; i++) {
      const u = (i / 5) * 2 - 1;
      for (const z of [z0, z0 + 0.22])
        B.add(
          tube(
            [
              [u * w[1], 0.8, z],
              [u * w[0], 1.0, z],
            ],
            0.003,
            { n: 3, cap: null },
          ),
          G,
        );
    }
    for (let i = 1; i < 4; i++)
      B.add(
        tube(
          [
            [w[1], 0.8, z0 + i * 0.055],
            [w[0], 1.0, z0 + i * 0.055],
          ],
          0.003,
          { n: 3, cap: null },
        ),
        G,
        B2,
      );
    B.add(quad([-w[1], 0.8, z0 + 0.22], [w[1], 0.8, z0 + 0.22], [w[1], 0.8, z0], [-w[1], 0.8, z0]), G);
  }
  const mk = W => {
    const m = new Mesh3();
    motoWheel(m, R, W, { wire: true, rim: CHROME });
    return m;
  };
  return [
    { mesh: mk(0.062), y: R, z: FZ },
    { mesh: mk(0.07), y: R, z: RZ },
  ];
}
// Automatic scooter: flat floorboard, enclosed drive, cast wheels.
function scooter(B, { accent = 0x26282b } = {}) {
  const R = 0.27,
    FZ = 0.66,
    RZ = -0.62,
    ac = F(accent, 0.5);
  B.add(
    loft(
      [
        YA(0.27, 0.27, 0.115, 0.035, 0.02),
        YA(0.42, 0.31, 0.175, 0.055, 0.02),
        YA(0.6, 0.335, 0.205, 0.075, 0.022),
        YA(0.76, 0.32, 0.2, 0.085, 0.024),
        YA(0.89, 0.275, 0.13, 0.07, 0.03),
        YA(0.94, 0.25, 0.07, 0.04, 0.025),
      ],
      { n: 12, cap: [0.2, 0.4] },
    ),
    PAINT,
  );
  B.add(
    loft(
      [
        YA(0.3, 0.245, 0.115, 0.012, 0.02),
        YA(0.55, 0.3, 0.185, 0.01, 0.035),
        YA(0.8, 0.285, 0.17, 0.01, 0.035),
        YA(0.9, 0.25, 0.09, 0.01, 0.02),
      ],
      { n: 8, cap: [0.2, 0.3] },
    ),
    ac,
  );
  B.add(
    loft(
      [ZA(0.3, 0.3, 0.13, 0.025, 0.05, 4), ZA(0.05, 0.285, 0.165, 0.022, 0.05, 4), ZA(-0.14, 0.3, 0.15, 0.03, 0.06, 4)],
      { n: 10, cap: [0.2, 0.2] },
    ),
    ac,
  );
  B.add(
    loft(
      [
        ZA(-0.05, 0.47, 0.09, 0.2, 0.17, 3),
        ZA(-0.18, 0.5, 0.145, 0.19, 0.17, 2.8),
        ZA(-0.42, 0.59, 0.165, 0.12, 0.13),
        ZA(-0.7, 0.68, 0.135, 0.075, 0.085),
        ZA(-0.94, 0.755, 0.06, 0.035, 0.035),
      ],
      { n: 12, cap: [0.2, 0.4] },
    ),
    PAINT,
  );
  B.add(
    loft(
      [
        ZA(-0.13, 0.42, 0.152, 0.04, 0.05, 3),
        ZA(-0.42, 0.5, 0.17, 0.035, 0.05, 3),
        ZA(-0.72, 0.625, 0.142, 0.025, 0.04, 3),
      ],
      { n: 8, cap: [0.1, 0.1] },
    ),
    ac,
  );
  B.add(
    loft(
      [
        ZA(-0.02, 0.715, 0.075, 0.03),
        ZA(-0.18, 0.735, 0.125, 0.042),
        ZA(-0.42, 0.755, 0.145, 0.048),
        ZA(-0.66, 0.79, 0.13, 0.046),
        ZA(-0.86, 0.82, 0.085, 0.034),
      ],
      { n: 10, cap: [0.6, 0.6] },
    ),
    SADDLE,
  );
  B.add(
    tube(
      [
        [0.115, 0.79, -0.76],
        [0.12, 0.845, -0.92],
        [0, 0.87, -1.0],
      ],
      0.012,
      { n: 5 },
    ),
    GREYP,
    B2,
  );
  // drive case, muffler, single shock, centre stand
  const mv = (T, x) => T.map(t => t.map(v => ({ ...v, p: [v.p[0] + x, v.p[1], v.p[2]] })));
  B.add(
    mv(
      loft(
        [
          ZA(-0.17, 0.3, 0.04, 0.075, 0.075, 3),
          ZA(-0.35, 0.285, 0.046, 0.085, 0.08, 3),
          ZA(-0.62, 0.27, 0.042, 0.08, 0.075, 2.6),
        ],
        { n: 9, cap: [0.4, 0.4], uv: true },
      ),
      0.105,
    ),
    F(0x8b9094, 0.45, 0.5),
  );
  B.add(
    mv(
      loft(
        [
          ZA(-0.36, 0.27, 0.035, 0.04),
          ZA(-0.46, 0.285, 0.052, 0.06),
          ZA(-0.8, 0.35, 0.052, 0.062),
          ZA(-0.88, 0.365, 0.032, 0.036),
        ],
        { n: 9, cap: [0.3, 0.1] },
      ),
      -0.15,
    ),
    GREYP,
  );
  B.add(mv(loft([ZA(-0.48, 0.315, 0.012, 0.035), ZA(-0.76, 0.37, 0.012, 0.035)], { n: 6 }), -0.205), CHROME);
  B.add(
    tube(
      [
        [0.12, 0.56, -0.56],
        [0.115, 0.28, RZ],
      ],
      0.02,
      { n: 7 },
    ),
    F(0xb9352c, 0.4),
  );
  B.add(
    tube(
      [
        [0.08, 0.2, -0.22],
        [0.15, 0.06, -0.3],
      ],
      0.01,
      { n: 4 },
    ),
    STEEL,
    B2,
  );
  // front end
  B.add(
    tube(
      [
        [0.058, 0.62, 0.47],
        [0.058, R, FZ],
      ],
      [0.02, 0.024],
      { n: 6 },
    ),
    GREYP,
    B2,
  );
  guard(B, R, FZ, R + 0.032, 10, 160, 0.07, PAINT);
  guard(B, R, RZ, R + 0.035, 70, 200, 0.06, GREYP, 6);
  B.add(
    loft(
      [
        ZA(0.37, 0.985, 0.09, 0.045),
        ZA(0.28, 1.01, 0.13, 0.05),
        ZA(0.18, 1.02, 0.12, 0.032),
        ZA(0.12, 1.015, 0.07, 0.018),
      ],
      { n: 10, cap: [0.5, 0.3] },
    ),
    PAINT,
  );
  B.add(
    move(quad([0.055, -0.025, 0], [-0.055, -0.025, 0], [-0.05, 0.025, 0.03], [0.05, 0.025, 0.03]), 0, 1.052, 0.185),
    BLACKG,
  );
  {
    const G = [
      [0.8, 0.405],
      [0.74, 0.428],
      [0.67, 0.423],
      [0.62, 0.409],
    ].map(([y, z], j) =>
      [-1, -0.6, 0, 0.6, 1].map(u => [
        u * [0.115, 0.13, 0.1, 0.05][j],
        y,
        z - 0.035 * abs(u) ** 2 * [1.1, 1.2, 0.9, 0.5][j] * 1.6 + 0.004,
      ]),
    );
    const T = grid(G, { uv: true });
    B.add(T[0][0].n[2] < 0 ? turnOver(T) : T, HEAD, { cell: 'headA' });
  }
  bars(B, 1.005, 0.24, 0.33, PLAST);
  for (const s of [1, -1]) {
    B.add(mv(loft([ZA(-0.8, 0.7, 0.02, 0.03), ZA(-0.9, 0.725, 0.018, 0.024)], { n: 6 }), s * 0.085), AMBER);
    B.add(
      mv(
        loft([YA(0.8, 0.36, 0.02, 0.016), YA(0.86, 0.33, 0.025, 0.016), YA(0.9, 0.3, 0.012, 0.01)], { n: 6 }),
        s * 0.125,
      ),
      AMBER,
    );
  }
  B.add(loft([ZA(-0.86, 0.745, 0.075, 0.036), ZA(-0.955, 0.752, 0.055, 0.024)], { n: 9, cap: [null, 0.5] }), TAIL, {
    uv: p => uvOf('tailA', 0.5 + p[0] / 0.16, 0.5 + (p[1] - 0.75) / 0.075),
  });
  B.add(loft([ZA(-0.78, 0.6, 0.05, 0.02), ZA(-0.93, 0.5, 0.055, 0.018)], { n: 7 }), PLAST);
  B.add(card(0.19, 0.15, 0, 0.575, -0.945, PI, -0.2), PLATE, { cell: 'mplate' });
  B.add(
    tube(
      [
        [0.15, 0.37, -0.42],
        [0.21, 0.38, -0.44],
      ],
      0.013,
      { n: 5 },
    ),
    RUBM,
    B2,
  );
  const mk = (W, d) => {
    const m = new Mesh3();
    motoWheel(m, R, W, { spokes: 5, rim: F(0x2b2d30, 0.4, 0.4), disc: d });
    return m;
  };
  return [
    { mesh: mk(0.08, 0.055), y: R, z: FZ },
    { mesh: mk(0.088, 0), y: R, z: RZ },
  ];
}
let _parked;
function parkedMat() {
  if (_parked) return _parked;
  const material = (_parked = new THREE.MeshStandardMaterial({
    map: atlas(),
    vertexColors: true,
    side: THREE.DoubleSide,
    envMapIntensity: 1.15,
  }));
  material.onBeforeCompile = s => {
    solidShader(s);
    s.vertexShader = s.vertexShader
      .replace('attribute vec4 fx;', 'attribute vec4 fx;attribute vec3 paint;varying vec3 vPaint;')
      .replace('vFx=fx;', 'vFx=fx;vPaint=paint;');
    s.fragmentShader = s.fragmentShader
      .replace('varying vec4 vFx;', 'varying vec4 vFx;varying vec3 vPaint;')
      .replace('vColor.rgb,diffuse,', 'vColor.rgb,vPaint,');
  };
  material.customProgramCacheKey = () => 'fleetParked';
  return material;
}
// Empty cars for the car parks: body with its wheels, glass, and the distance version, ready for instancing.
export function parkedCars() {
  empty = true;
  for (const f of [makeSedan, makeSUV, makePickup, makeMinivan]) f();
  empty = false;
  return {
    material: parkedMat(),
    glassMaterial: glassMat(),
    kinds: ['sedan', 'suv', 'pickup', 'minivan'].map(k => {
      const q = made.get('empty-' + k),
        parts = [[q.solid, 0, 0, 0], ...q.axles.map(a => [a.geo, a.x || 0, a.y, a.z])],
        g = new THREE.BufferGeometry(),
        I = [];
      let base = 0;
      for (const [p] of parts) {
        for (const i of p.index.array) I.push(i + base);
        base += p.attributes.position.count;
      }
      for (const n of ['position', 'normal', 'uv', 'color', 'fx']) {
        const w = q.solid.attributes[n].itemSize,
          A = new Float32Array(base * w);
        let o = 0;
        for (const [p, x, y, z] of parts) {
          const s = p.attributes[n].array;
          A.set(s, o);
          if (n === 'position')
            for (let i = 0; i < s.length; i += 3) {
              A[o + i] += x;
              A[o + i + 1] += y;
              A[o + i + 2] += z;
            }
          o += s.length;
        }
        g.setAttribute(n, new THREE.BufferAttribute(A, w));
      }
      g.setIndex(I);
      return { near: g, glass: q.glass, far: q.far };
    }),
  };
}
// Riderless bikes on their side stands: whole-bike geometries (near and far) and one material whose paint comes from an instanced attribute.
export function parkedBikes() {
  const kind = (f, helmet) => {
    const B = new Mesh3();
    B.dust = 0.7;
    const ax = f(B);
    B.dust = 0;
    B.add(
      tube(
        [
          [0.08, 0.27, -0.04],
          [0.17, 0.15, -0.09],
          [0.255, 0.036, -0.12],
        ],
        0.011,
        { n: 4 },
      ),
      STEEL,
    );
    B.add(move(rbox(0.05, 0.008, 0.035, 0), 0.262, 0.034, -0.122), STEEL);
    if (helmet) {
      const [x, y, z, c] = helmet;
      B.add(
        loft(
          [
            YA(y - 0.1, z, 0.098, 0.118),
            YA(y - 0.02, z, 0.122, 0.142),
            YA(y + 0.06, z, 0.108, 0.124),
            YA(y + 0.115, z, 0.055, 0.065),
          ],
          { n: 14, cap: [0.02, 0.35] },
        ).map(t => t.map(v => ({ ...v, p: [v.p[0] + x, v.p[1], v.p[2]] }))),
        F(c, 0.2),
      );
      B.add(move(rbox(0.17, 0.012, 0.07, 0.004), x, y - 0.035, z + 0.15, 0.2), F(0x1a1a1c, 0.4));
    }
    const far = farGeometry(B, ax, [0.1, 0.085, 0.13]),
      mid = farGeometry(B, ax, [0.034, 0.036, 0.042]),
      M = new Mesh3();
    M.merge(B);
    for (const a of ax) {
      const d = a.mesh.a.slice();
      for (let i = 0; i < d.length; i += 15) {
        d[i] += a.x || 0;
        d[i + 1] += a.y;
        d[i + 2] += a.z;
      }
      M.merge({ a: d });
    }
    return { near: M.geometry(), mid, far };
  };
  const material = parkedMat();
  return {
    material,
    kinds: [
      kind(B => stepBike(B)),
      kind(B => stepBike(B, { basket: true, accent: 0x2b2d30 }), [0, 0.905, -0.3, 0x20242a]),
      kind(B => scooter(B)),
      kind(B => scooter(B, { accent: 0xd9d6cc }), [0, 0.905, -0.32, 0xc9ccce]),
    ],
  };
}
// seated figures in bike space
const RIDE = (o = {}) => ({
  hip: [0.865, -0.24],
  lean: 0.06,
  hand: [
    [0.285, 1.02, 0.2],
    [-0.285, 1.02, 0.2],
  ],
  foot: [
    [0.17, 0.315, 0.03],
    [-0.17, 0.315, 0.03],
  ],
  knee: [0.42, 0.5, 1],
  elbow: [0.75, -0.8, -0.2],
  curl: 0.05,
  ...o,
});
const PILL = (z = -0.56, o = {}) => ({
  hip: [0.905, z],
  lean: 0.04,
  hand: [
    [0.17, 0.93, z + 0.36],
    [-0.17, 0.93, z + 0.36],
  ],
  foot: [
    [0.185, 0.385, z + 0.14],
    [-0.185, 0.385, z + 0.14],
  ],
  knee: [0.62, 0.4, 1],
  elbow: [0.8, -0.8, -0.4],
  ...o,
});
const bag = (B, x, y, z, f, s = 1) => {
  B.add(
    loft(
      [
        YA(y - 0.3 * s, z, 0.06 * s, 0.045 * s),
        YA(y - 0.26 * s, z, 0.105 * s, 0.07 * s),
        YA(y - 0.12 * s, z, 0.1 * s, 0.065 * s),
        YA(y - 0.02 * s, z, 0.045 * s, 0.02 * s),
        YA(y + 0.06 * s, z, 0.012 * s, 0.008 * s),
      ],
      { n: 8, uv: true },
    ).map(t => t.map(v => ({ ...v, p: [v.p[0] + x, v.p[1], v.p[2]] }))),
    f,
    { cell: 'folds' },
  );
};
export function makeMotoFamily(color = 0x8a1f2b, seed = 0) {
  const k = ((seed % 6) + 6) % 6;
  return assemble('fam' + k, color, B => {
    B.dust = 0.8;
    B.cell = [0.09, 0.08, 0.12];
    const R = rng(101 + k * 17),
      step = k % 2 === 0,
      ax = step ? stepBike(B, { basket: k === 2 }) : scooter(B);
    B.dust = 0;
    const y0 = step ? 0 : 0.01;
    person(
      B,
      RIDE({ hip: [0.865 + y0, -0.17] }),
      outfit(R, { fem: k % 3 === 2, hat: k === 5 ? 'cap' : 'helmet', shoes: 'flip' }),
      1,
    );
    const kid = k % 4 === 1 || k % 4 === 2; // a child between the two adults, or standing at the front
    person(
      B,
      PILL(kid ? -0.7 : -0.55, {
        hip: [kid ? 0.92 : 0.905, kid ? -0.7 : -0.55],
        hand: [
          [0.19, 1.02, kid ? -0.3 : -0.12],
          [-0.19, 1.02, kid ? -0.3 : -0.12],
        ],
        look: k % 2 ? 0.35 : -0.2,
      }),
      outfit(R, { fem: k % 3 !== 2, hat: k % 3 ? 'helmet' : '', hatC: 0xe0a7b5, skirt: 0 }),
      1,
    );
    if (kid)
      person(
        B,
        {
          s: 0.66,
          headS: 1.18,
          hip: [0.875, -0.42],
          lean: 0.05,
          hand: [
            [0.13, 0.98, -0.22],
            [-0.13, 0.98, -0.22],
          ],
          foot: [
            [0.2, 0.53, -0.24],
            [-0.2, 0.53, -0.24],
          ],
          knee: [0.8, 0.3, 1],
          elbow: [0.8, -0.8, 0],
          look: 0.5,
        },
        outfit(R, {
          hat: 'helmet',
          hatC: pick(R, [0xe0567a, 0x3f8fd0, 0xf0c040]),
          shorts: 1,
          mask: 0,
          sleeve: 0.5,
          cloth: 'stripe',
        }),
        1,
      );
    else if (k % 4 === 0)
      person(
        B,
        {
          s: 0.58,
          headS: 1.22,
          hip: [0.8, 0.06],
          lean: -0.02,
          hand: [
            [0.12, 1.03, 0.2],
            [-0.12, 1.03, 0.2],
          ],
          foot: [
            [0.1, 0.42, 0.13],
            [-0.1, 0.42, 0.13],
          ],
          knee: [0.5, 0.4, 1],
        },
        outfit(R, { hat: k === 4 ? 'cap' : '', shorts: 1, mask: 0, sleeve: 0.5, cloth: 'check' }),
        1,
      );
    bag(B, 0.02, 0.8, 0.16, F(pick(R, [0xf2a9bd, 0xe9eef0, 0x86c9e0, 0xd84c4c]), 0.45));
    if (k % 2) bag(B, 0.27, 0.92, 0.22, F(pick(R, [0xeef0ee, 0x9fd3a0, 0xf4d35e]), 0.45), 0.8);
    if (k === 4) bag(B, -0.27, 0.92, 0.22, F(0xe7e9ea, 0.45), 0.75);
    return ax;
  });
}
// one rider, the most common sight of all
export function makeMotoSolo(color = 0x2f5d8a, seed = 0) {
  const k = ((seed % 6) + 6) % 6;
  return assemble('solo' + k, color, B => {
    B.dust = 0.8;
    B.cell = [0.09, 0.08, 0.12];
    const R = rng(501 + k * 23),
      step = k % 3 === 0,
      ax = step ? stepBike(B, { basket: k === 3 }) : scooter(B, { accent: k % 2 ? 0x26282b : 0x54433a });
    B.dust = 0;
    const o = outfit(R, { fem: k % 2 === 1, hat: k === 2 ? 'cap' : k % 3 === 1 ? 'full' : 'helmet' });
    if (k === 5) {
      o.shirt = 0xf1f1ee;
      o.pants = 0x1f2c4d;
      o.cloth = 'folds';
      o.krama = 0;
    }
    if (k === 0) o.krama = 1;
    person(B, RIDE({ hip: [0.87, -0.26], look: k === 3 ? 0.4 : 0 }), o, 1);
    if (k % 2) {
      const z = -0.5;
      B.add(
        loft(
          [
            YA(0.95, z, 0.13, 0.06, 0.07, 3),
            YA(1.02, z - 0.01, 0.145, 0.07, 0.08, 3),
            YA(1.24, z - 0.02, 0.135, 0.065, 0.075, 3),
            YA(1.35, z - 0.01, 0.08, 0.04, 0.045, 3),
          ],
          { n: 9, uv: true },
        ),
        F(pick(R, [0x33424f, 0x6a3b46, 0x2c2e33]), 0.85),
        { cell: 'folds' },
      );
    }
    if (k === 2 || k === 4) bag(B, 0.02, 0.8, 0.16, F(k === 2 ? 0xeceeee : 0x8ac6de, 0.45));
    return ax;
  });
}
export function makeMotoDelivery(color = 0x3a3f45) {
  return assemble('delivery' + color, color, B => {
    B.dust = 0.8;
    B.cell = [0.09, 0.08, 0.12];
    const ax = scooter(B);
    B.dust = 0;
    const c = F(DELIV.get(color) ?? 0x1f8f5f, 0.7),
      X = F(new THREE.Color(c.c).multiplyScalar(0.75).getHex(), 0.8);
    person(
      B,
      RIDE({ hip: [0.87, -0.16] }),
      {
        skin: SKIN[1],
        shirt: c.c,
        pants: 0x25272c,
        sleeve: 1.2,
        cloth: 'folds',
        hat: 'full',
        hatC: 0x1b1c1f,
        shoes: 'shoe',
        shoeC: 0xc9c5bb,
      },
      1,
    );
    const b = move(rbox(0.52, 0.5, 0.48, 0.03), 0, 0.9, -0.72);
    B.add(b, c, { cell: 'delivery' });
    B.add(move(rbox(0.535, 0.05, 0.495, 0.015), 0, 1.355, -0.72), X);
    for (const y of [1.0])
      for (const z of [-0.478, -0.962]) B.add(move(rbox(0.5, 0.025, 0.006, 0), 0, y, z), F(0xd9dde0, 0.3, 0.3));
    B.add(move(rbox(0.4, 0.03, 0.44, 0), 0, 0.868, -0.72), STEEL);
    B.add(
      tube(
        [
          [0.16, 0.7, -0.66],
          [0.18, 0.87, -0.9],
        ],
        0.01,
        { n: 4 },
      ),
      STEEL,
      B2,
    );
    B.add(move(rbox(0.075, 0.13, 0.012, 0.004), 0.1, 1.07, 0.3, -0.5), BLACKG);
    return ax;
  });
}
const DELIV = new Map([
  [0x3a3f45, 0x1f8f5f],
  [0xb0b5b8, 0xd8481f],
  [0x8c1d22, 0xc52a55],
  [0x24466e, 0x2b66b8],
]);
// ------------------------------------------------------------------ motorbike with a cargo trailer (even variants) or a street-food cart (odd)
export function makeCargoTrike(color = 0x6d2226, variant = 0) {
  const k = ((variant % 4) + 4) % 4,
    food = k % 2 === 1;
  return assemble('trike' + k, color, B => {
    B.dust = 0.9;
    B.cell = [0.11, 0.1, 0.15];
    const O = 1.02,
      R = rng(300 + k),
      wood = F(0x8a6a48, 0.85),
      iron = F(0x3f5f7d, 0.55, 0.2),
      T = -1.55; // everything is authored about the bike, then moved so the origin sits between front and trailer axles
    B.pre = t => move(t, 0, 0, O);
    const g0 = B.glass.bind(B);
    B.glass = (t, ...a) => g0(move(t, 0, 0, O), ...a);
    const ax = stepBike(B, { accent: 0xd8d4c8 });
    B.dust = 0;
    person(
      B,
      RIDE({ hip: [0.87, -0.25] }),
      outfit(R, {
        fem: food && k === 3,
        hat: food ? 'straw' : 'cap',
        krama: k === 0 ? 1 : 0,
        sleeve: 1.2,
        shoes: 'flip',
        mask: 0,
      }),
      1,
    );
    B.dust = 0.9;
    B.add(
      tube(
        [
          [0, 0.74, -0.7],
          [0, 0.66, -0.95],
          [0, 0.52, T + 0.72],
        ],
        0.024,
        { n: 6 },
      ),
      iron,
    );
    B.add(move(rbox(0.09, 0.07, 0.11, 0.01), 0, 0.7, -0.8), STEEL);
    const w = 0.56,
      l = 0.82;
    for (const s of [1, -1]) {
      B.add(move(rbox(0.05, 0.07, l * 2, 0), s * w, 0.46, T), iron);
      guardAt(B, 0.28, T, 0.33, s * (w + 0.09));
      B.add(
        tube(
          [
            [s * w, 0.47, T + 0.25],
            [s * w, 0.3, T],
            [s * w, 0.47, T - 0.25],
          ],
          0.014,
          { n: 4 },
        ),
        iron,
      );
    }
    for (const z of [-l, -0.2, 0.4, l]) B.add(move(rbox(w * 2, 0.05, 0.05, 0), 0, 0.46, T + z), iron);
    B.add(move(rbox(w * 2 + 0.04, 0.025, l * 2 + 0.04, 0), 0, 0.53, T), wood);
    B.add(card(0.26, 0.09, 0, 0.43, T - l - 0.03, PI), TAIL, { cell: 'tailA' });
    const bl = (x, y, z, W, H, D, f, cell, ry = 0) => B.add(move(rbox(W, H, D, 0.012), x, y, z, 0, ry), f, { cell });
    if (!food) {
      // plank sides and a load of sacks, crates, water bottles and a stem of bananas
      for (const s of [1, -1])
        for (const y of [0.6, 0.74, 0.88]) B.add(move(rbox(0.022, 0.1, l * 2, 0), s * (w + 0.01), y, T), wood);
      for (const s of [1, -1])
        for (const y of [0.6, 0.74, 0.88]) B.add(move(rbox(w * 2, 0.1, 0.022, 0), 0, y, T + s * l), wood);
      for (const x of [-w, 0, w])
        for (const s of [1, -1]) B.add(move(rbox(0.04, 0.48, 0.04, 0), x, 0.53, T + s * (l + 0.02)), iron);
      const sack = (x, y, z, ry) =>
        B.add(
          move(
            loft(
              [
                { z: -0.36, w: 0.15, t: 0.06, e: 3 },
                { z: -0.27, w: 0.24, t: 0.11, e: 3 },
                { z: 0.24, w: 0.23, t: 0.105, e: 3 },
                { z: 0.36, w: 0.14, t: 0.05, e: 3 },
              ],
              { n: 8, cap: [0.4, 0.4], uv: true },
            ),
            x,
            y,
            z,
            0,
            ry,
          ),
          F(0xffffff, 0.9),
          { cell: 'sack' },
        );
      if (k === 0) {
        sack(-0.27, 0.66, T - 0.38, 0);
        sack(0.27, 0.66, T - 0.38, 0.05);
        sack(-0.26, 0.66, T + 0.38, 0.06);
        sack(0.27, 0.66, T + 0.38, -0.04);
        sack(-0.22, 0.88, T - 0.3, 0.3);
        sack(0.24, 0.87, T - 0.34, -0.1);
        sack(0, 0.88, T + 0.36, 1.5);
        sack(0.02, 1.09, T - 0.1, 0.12);
        sack(0.05, 1.09, T + 0.42, 1.4);
        bl(-0.24, 1.18, T - 0.32, 0.42, 0.28, 0.34, TEX, 'carton', 0.2);
      } else {
        for (let i = 0; i < 3; i++)
          for (let j = 0; j < 4; j++) {
            const x = -0.36 + i * 0.36,
              z = T - 0.56 + j * 0.37;
            B.add(
              move(
                turn(
                  [
                    [0.001, -0.24],
                    [0.125, -0.235],
                    [0.135, -0.2],
                    [0.135, 0.08],
                    [0.12, 0.13],
                    [0.035, 0.2],
                    [0.03, 0.25],
                    [0.001, 0.25],
                  ],
                  9,
                ),
                x,
                0.8,
                z,
                0,
                0,
                PI / 2,
              ),
              F(0x5aa9dc, 0.12, 0, 0.02),
            );
            B.add(
              move(
                turn(
                  [
                    [0.001, 0.24],
                    [0.034, 0.24],
                    [0.034, 0.275],
                    [0.001, 0.275],
                  ],
                  7,
                ),
                x,
                0.8,
                z,
                0,
                0,
                PI / 2,
              ),
              F(0xf0f0ee, 0.5),
            );
          }
        bl(-0.22, 1.1, T + 0.3, 0.48, 0.24, 0.6, F(0xc8372f, 0.5), 'mesh');
        B.add(
          move(quad([-0.23, 0, 0.29], [0.23, 0, 0.29], [0.23, 0, -0.29], [-0.23, 0, -0.29]), -0.22, 1.33, T + 0.3),
          TEX,
          { cell: 'fruit' },
        );
        bl(0.24, 1.09, T - 0.3, 0.46, 0.32, 0.4, TEX, 'carton', 0.1);
      }
      for (const z of [T - 0.4, T + 0.1, T + 0.5])
        B.add(
          tube(
            [
              [-w - 0.02, 0.92, z],
              [-0.42, 1.08, z],
              [0, 1.2, z],
              [0.42, 1.08, z + 0.03],
              [w + 0.02, 0.92, z],
            ],
            0.007,
            { n: 3, cap: null },
          ),
          F(0xd9b23a, 0.9),
        );
    } else {
      // food cart: steel counter, glass case, pots, gas bottle, bright parasol
      const inox = F(0xc3c8ca, 0.28, 0.75),
        c = pick(R, [0xd13b2f, 0x2b7fb5]);
      bl(0, 0.55, T, 1.1, 0.46, 1.4, inox, null);
      B.add(card(1.3, 0.3, 0.563, 0.78, T, PI / 2), F(c, 0.5));
      B.add(card(1.3, 0.3, -0.563, 0.78, T, -PI / 2), F(c, 0.5));
      B.add(card(0.9, 0.3, 0, 0.78, T - 0.712, PI), F(c, 0.5));
      B.add(move(rbox(1.2, 0.03, 1.5, 0.006), 0, 1.01, T), inox);
      for (const x of [-0.5, 0.5])
        for (const z of [-0.62, 0.06])
          B.add(
            tube(
              [
                [x, 1.03, T + z],
                [x, 1.5, T + z],
              ],
              0.013,
              { n: 4 },
            ),
            inox,
          );
      B.add(move(rbox(1.08, 0.03, 0.76, 0.006), 0, 1.5, T - 0.28), inox);
      for (const s of [1, -1])
        B.glass(
          s > 0
            ? quad([0.5, 1.04, T + 0.06], [0.5, 1.04, T - 0.62], [0.5, 1.5, T - 0.62], [0.5, 1.5, T + 0.06])
            : quad([-0.5, 1.04, T - 0.62], [-0.5, 1.04, T + 0.06], [-0.5, 1.5, T + 0.06], [-0.5, 1.5, T - 0.62]),
          0xb8d2d6,
          0.16,
        );
      B.glass(
        quad([0.5, 1.04, T - 0.62], [-0.5, 1.04, T - 0.62], [-0.5, 1.5, T - 0.62], [0.5, 1.5, T - 0.62]),
        0xb8d2d6,
        0.16,
      );
      B.add(move(rbox(0.92, 0.02, 0.6, 0), 0, 1.24, T - 0.28), inox);
      B.add(
        move(quad([-0.42, 0, 0.27], [0.42, 0, 0.27], [0.42, 0, -0.27], [-0.42, 0, -0.27]), 0, 1.075, T - 0.28),
        TEX,
        { cell: 'fruit' },
      );
      for (let i = 0; i < 6; i++)
        B.add(
          loft([ZA(-0.09, 1.29, 0.035, 0.03), ZA(0, 1.305, 0.05, 0.04), ZA(0.09, 1.29, 0.035, 0.03)], { n: 6 }).map(t =>
            t.map(v => ({ ...v, p: [v.p[0] - 0.36 + i * 0.145, v.p[1], v.p[2] + T - 0.3 + (i % 2) * 0.1] })),
          ),
          F([0xc98a44, 0xb5702f, 0xe0b069][i % 3], 0.6),
        );
      for (const [x, z, r0] of [
        [-0.24, 0.42, 0.17],
        [0.25, 0.45, 0.14],
      ])
        B.add(
          move(
            turn(
              [
                [0.001, -0.02],
                [r0, -0.015],
                [r0, 0.17],
                [r0 * 1.06, 0.175],
                [r0 * 0.9, 0.2],
                [0.02, 0.225],
                [0.001, 0.25],
              ],
              11,
            ),
            x,
            1.05,
            T + z,
            0,
            0,
            PI / 2,
          ),
          inox,
        );
      B.add(
        move(
          turn(
            [
              [0.001, 0],
              [0.13, 0.02],
              [0.14, 0.06],
              [0.14, 0.34],
              [0.08, 0.42],
              [0.001, 0.43],
            ],
            10,
          ),
          -0.0,
          0.56,
          T + 0.84,
          0,
          0,
          PI / 2,
        ),
        F(0x2f7d4a, 0.5),
      );
      const uy = 2.02;
      B.add(
        tube(
          [
            [0, 0.55, T + 0.1],
            [0, uy + 0.26, T + 0.1],
          ],
          0.018,
          { n: 5 },
        ),
        F(0xe8e8e6, 0.4),
      );
      for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * 2 * PI,
          a1 = ((i + 1) / 8) * 2 * PI,
          P = (r, y, a) => [r * sin(a), y, T + 0.1 + r * cos(a)],
          f = F(i % 2 ? 0xf3f1ea : c, 0.8),
          G = [
            [0.001, uy + 0.27],
            [0.45, uy + 0.19],
            [0.88, uy],
            [0.92, uy - 0.1],
          ].map(([r, y]) => [0, 0.5, 1].map(u => P(r * (u === 0.5 ? 0.985 : 1), y, lerp(a0, a1, u)))),
          q = grid(G);
        B.add(q[2][0].n[1] < 0 ? turnOver(q) : q, f);
      }
      for (const [x, col0] of [
        [-0.46, 0xd13b2f],
        [0.4, 0x2a75c0],
      ])
        for (let i = 0; i < 2; i++)
          B.add(
            move(
              turn(
                [
                  [0.13, 0],
                  [0.1, 0.2],
                  [0.001, 0.205],
                ],
                8,
              ),
              x,
              1.55 + i * 0.035,
              T - 0.3,
              0,
              0,
              PI / 2,
            ),
            F(col0, 0.5),
          );
      bag(B, 0.62, 1.0, T - 0.4, F(0xf0f0f0, 0.45), 0.7);
    }
    B.pre = null;
    B.glass = g0;
    const tr = new Mesh3();
    for (const s of [1, -1]) {
      const m = new Mesh3();
      motoWheel(m, 0.28, 0.075, { wire: true, rim: CHROME });
      for (let i = 0; i < m.n; i += 15) m.buf[i] += s * (w + 0.1);
      tr.merge(m);
    }
    const [f, r] = ax;
    f.z += O;
    r.z += O;
    return [f, r, { mesh: tr, y: 0.28, z: T + O }];
  });
}
const guardAt = (B, y, z, r, x) => {
  const b = B.pre;
  B.pre = T => {
    T = T.map(t => t.map(v => ({ ...v, p: [v.p[0] + x, v.p[1], v.p[2]] })));
    return b ? b(T) : T;
  };
  guard(B, y, z, r, 10, 170, 0.065, F(0x3f5f7d, 0.5, 0.2), 7);
  B.pre = b;
};
// ------------------------------------------------------------------ bicycle: students in uniform and market women
export function makeCyclist(seed = 0) {
  const k = ((seed % 4) + 4) % 4;
  return assemble('cycle' + k, [0x2a5b8c, 0xb03b4a, 0x2c2e31, 0x3f7a5a][k], B => {
    B.dust = 0.4;
    B.cell = [0.09, 0.08, 0.12];
    const R = rng(900 + k * 7),
      Y = 0.32,
      FZ = 0.55,
      RZ = -0.53,
      t = (P, r = 0.014, f = PAINT, o) => B.add(tube(P, r, { n: 5, cap: null }), f, o);
    t(
      [
        [0, 0.85, 0.3],
        [0, 0.7, 0.355],
      ],
      0.019,
    );
    t(
      [
        [0, 0.72, 0.35],
        [0, 0.58, 0.12],
        [0, 0.3, -0.1],
      ],
      0.017,
    );
    t(
      [
        [0, 0.8, 0.315],
        [0, 0.62, 0.02],
        [0, 0.42, -0.14],
      ],
      0.014,
    );
    t(
      [
        [0, 0.29, -0.1],
        [0, 0.8, -0.26],
      ],
      0.016,
    );
    t(
      [
        [0.03, 0.3, -0.1],
        [0.05, Y, RZ],
      ],
      0.01,
      PAINT,
      B2,
    );
    t(
      [
        [0.02, 0.7, -0.23],
        [0.05, Y, RZ],
      ],
      0.009,
      PAINT,
      B2,
    );
    t(
      [
        [0.05, 0.7, 0.37],
        [0.05, 0.55, 0.43],
        [0.045, Y, FZ],
      ],
      0.011,
      PAINT,
      B2,
    );
    t(
      [
        [0, 0.85, 0.3],
        [0, 1.0, 0.26],
      ],
      0.013,
      CHROME,
    );
    B.add(
      tube(
        [
          [0.27, 0.99, 0.1],
          [0.24, 1.02, 0.2],
          [0.06, 1.01, 0.27],
          [-0.06, 1.01, 0.27],
          [-0.24, 1.02, 0.2],
          [-0.27, 0.99, 0.1],
        ],
        0.011,
        { n: 5 },
      ),
      CHROME,
    );
    B.add(
      tube(
        [
          [0.268, 0.99, 0.16],
          [0.27, 0.985, 0.06],
        ],
        0.017,
        { n: 6 },
      ),
      RUBM,
      B2,
    );
    t(
      [
        [0.22, 1.0, 0.2],
        [0.25, 0.97, 0.14],
      ],
      0.005,
      ALU,
      B2,
    );
    B.add(
      loft([ZA(-0.12, 0.85, 0.03, 0.022), ZA(-0.22, 0.855, 0.07, 0.03), ZA(-0.34, 0.87, 0.095, 0.035)], { n: 8 }),
      SADDLE,
    );
    guard(B, Y, FZ, Y + 0.025, 30, 170, 0.026, PAINT, 8, 0.012);
    guard(B, Y, RZ, Y + 0.025, 30, 185, 0.026, PAINT, 8, 0.012);
    B.add(
      turn(
        [
          [0.001, 0.04],
          [0.085, 0.04],
          [0.085, 0.046],
          [0.001, 0.046],
        ],
        12,
      ).map(q => q.map(v => ({ ...v, p: [v.p[0] - 0.09, v.p[1] + 0.295, v.p[2] - 0.1] }))),
      STEEL,
    );
    B.add(move(rbox(0.012, 0.07, 0.46, 0.004), -0.06, 0.275, -0.31), GREYP);
    const a = 0.5;
    t(
      [
        [-0.05, 0.295, -0.1],
        [-0.09, 0.295 - 0.16 * cos(a), -0.1 + 0.16 * sin(a)],
      ],
      0.01,
      ALU,
    );
    t(
      [
        [0.05, 0.295, -0.1],
        [0.09, 0.295 + 0.16 * cos(a), -0.1 - 0.16 * sin(a)],
      ],
      0.01,
      ALU,
    );
    const PL = [0.295 + 0.16 * cos(a), -0.1 - 0.16 * sin(a)],
      PR = [0.295 - 0.16 * cos(a), -0.1 + 0.16 * sin(a)];
    B.add(move(rbox(0.09, 0.022, 0.08, 0), 0.135, PL[0] - 0.01, PL[1]), RUBM);
    B.add(move(rbox(0.09, 0.022, 0.08, 0), -0.135, PR[0] - 0.01, PR[1]), RUBM);
    B.add(move(rbox(0.13, 0.012, 0.34, 0), 0, 0.7, -0.55), STEEL);
    t(
      [
        [0.055, 0.7, -0.62],
        [0.05, Y, RZ],
      ],
      0.006,
      STEEL,
      B2,
    );
    B.add(move(rbox(0.04, 0.05, 0.015, 0.004), 0, 0.6, -0.86), TAIL, { cell: 'tailA' });
    {
      const y0 = 0.74,
        y1 = 0.96,
        z0 = 0.4,
        wire = F(0x8f9497, 0.5, 0.5);
      for (const [y, w, d] of [
        [y0, 0.12, 0.18],
        [(y0 + y1) / 2, 0.14, 0.2],
        [y1, 0.16, 0.23],
      ])
        t(
          [
            [-w, y, z0],
            [w, y, z0],
            [w, y, z0 + d],
            [-w, y, z0 + d],
            [-w, y, z0],
          ],
          0.004,
          wire,
        );
      for (let i = 0; i < 6; i++) {
        const u = (i / 5) * 2 - 1;
        t(
          [
            [u * 0.12, y0, z0],
            [u * 0.16, y1, z0],
          ],
          0.003,
          wire,
        );
        t(
          [
            [u * 0.12, y0, z0 + 0.18],
            [u * 0.16, y1, z0 + 0.23],
          ],
          0.003,
          wire,
        );
      }
      B.add(quad([-0.12, y0, z0 + 0.18], [0.12, y0, z0 + 0.18], [0.12, y0, z0], [-0.12, y0, z0]), wire);
    }
    B.dust = 0;
    const stu = k < 3,
      fem = k !== 0,
      w = outfit(R, { fem, hat: k === 3 ? 'straw' : '', mask: 0, shoes: stu ? 'shoe' : 'flip' });
    if (stu)
      Object.assign(w, {
        shirt: 0xf3f3f0,
        cloth: 'folds',
        pants: 0x1f2d55,
        pcloth: 'folds',
        sleeve: 0.55,
        shoeC: 0x1d1d20,
        skirt: 0,
      });
    else Object.assign(w, { sleeve: 1.2, cloth: 'batik', krama: 1 });
    person(
      B,
      {
        hip: [0.955, -0.26],
        lean: 0.22,
        hand: [
          [0.27, 1.01, 0.13],
          [-0.27, 1.01, 0.13],
        ],
        foot: [
          [0.135, PL[0] + 0.012, PL[1] + 0.0],
          [-0.135, PR[0] + 0.012, PR[1] + 0.0],
        ],
        knee: [0.12, 0.4, 1],
        elbow: [0.5, -0.9, -0.4],
        curl: 0.05,
      },
      w,
      1,
    );
    if (stu)
      B.add(
        loft(
          [
            YA(1.04, -0.44, 0.125, 0.06, 0.06, 3),
            YA(1.12, -0.435, 0.14, 0.07, 0.075, 3),
            YA(1.3, -0.4, 0.13, 0.065, 0.07, 3),
            YA(1.42, -0.36, 0.08, 0.045, 0.045, 3),
          ],
          { n: 9, uv: true },
        ),
        F([0x2c3e66, 0xb95a78, 0x4a5a3c][k], 0.85),
        { cell: 'folds' },
      );
    else {
      B.add(
        loft([YA(0.71, -0.55, 0.15, 0.13), YA(0.9, -0.55, 0.21, 0.18)], { n: 10, cap: [0.1, null], uv: true }),
        F(0xc7a468, 0.9),
        { cell: 'sack' },
      );
      B.add(
        loft([YA(0.88, -0.55, 0.2, 0.17), YA(0.93, -0.55, 0.15, 0.12), YA(0.98, -0.55, 0.02, 0.02)], {
          n: 10,
          uv: true,
        }),
        F(0x5c9a45, 0.7),
        { cell: 'folds' },
      );
    }
    const mk = () => {
      const m = new Mesh3(),
        h = 0.017;
      m.add(
        turn(
          [
            [Y - 0.034, -h * 0.6],
            [Y - 0.016, -h],
            [Y, 0],
            [Y - 0.016, h],
            [Y - 0.034, h * 0.6],
          ],
          20,
        ),
        RUBM,
      );
      m.add(
        turn(
          [
            [Y - 0.03, -h * 0.7],
            [Y - 0.044, 0],
            [Y - 0.03, h * 0.7],
          ],
          20,
        ),
        CHROME,
      );
      m.add(
        turn(
          [
            [0.001, -0.045],
            [0.022, -0.04],
            [0.022, 0.04],
            [0.001, 0.045],
          ],
          6,
        ),
        ALU,
      );
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 2 * PI,
          b = a + (i % 4 < 2 ? 0.6 : -0.6),
          s = i % 2 ? 1 : -1;
        m.add(
          tube(
            [
              [s * 0.03, 0.02 * cos(b), 0.02 * sin(b)],
              [0, (Y - 0.04) * cos(a), (Y - 0.04) * sin(a)],
            ],
            0.0018,
            { n: 3, cap: null },
          ),
          CHROME,
        );
      }
      return m;
    };
    return [
      { mesh: mk(), y: Y, z: FZ },
      { mesh: mk(), y: Y, z: RZ },
    ];
  });
}
// ================================================================== pedestrians: six instanced figures, clothes and skin vary per instance, walking is done in the vertex shader
const PED = { t: { value: 0 } };
let _pedMat, _pedDepth, _pedGeo;
const PED_HEAD = `attribute vec2 limb;attribute vec3 iShirt;attribute vec3 iPants;attribute vec3 iWalk;uniform float uT;
void rx(inout vec3 p,inout vec3 n,vec2 c,float a){float s=sin(a),k=cos(a);vec2 q=p.yz-c;p.yz=c+vec2(q.x*k-q.y*s,q.x*s+q.y*k);n.yz=vec2(n.y*k-n.z*s,n.y*s+n.z*k);}
void stride(inout vec3 p,inout vec3 n){ if(iWalk.y<=0.)return; float w=uT*iWalk.z*4.1+iWalk.x*40.,L=limb.x,sd=(L<1.5||L>3.5)?1.:-1.;
 if(L>.5&&L<2.5){rx(p,n,vec2(.48,.03),max(0.,cos(w)*sd)*.85*smoothstep(.56,.40,p.y));rx(p,n,vec2(.90,0.),-(.40*sin(w)*sd+.04)*smoothstep(.96,.80,p.y));}
 else if(L>2.5)rx(p,n,vec2(1.30,-.02),-.36*sin(w)*sd*smoothstep(1.34,1.20,p.y));
 p.y+=.018*cos(2.*w)-.01; float R=iWalk.y,u=mod(uT*iWalk.z+iWalk.x*97.,4.*R),z=u<2.*R?u-R:3.*R-u,h=3.14159*(smoothstep(2.*R-.45,2.*R,u)+smoothstep(4.*R-.45,4.*R,u)),s=sin(h),k=cos(h);
 p.xz=vec2(p.x*k+p.z*s,-p.x*s+p.z*k);n.xz=vec2(n.x*k+n.z*s,-n.x*s+n.z*k);p.z+=z;}`;
function pedShader(s) {
  solidShader(s);
  s.uniforms.uT = PED.t;
  s.vertexShader = s.vertexShader
    .replace('void main() {', PED_HEAD + '\nvoid main() {')
    .replace(
      '#include <beginnormal_vertex>',
      '#include <beginnormal_vertex>\nvec3 pp=position;stride(pp,objectNormal);',
    )
    .replace('#include <begin_vertex>', 'vec3 transformed=pp;')
    .replace(
      '#include <color_vertex>',
      '#include <color_vertex>\nif(limb.y>.5&&limb.y<1.5)vColor.rgb=iShirt;else if(limb.y>1.5&&limb.y<2.5)vColor.rgb=iPants;else if(limb.y>2.5)vColor.rgb*=1.12-.42*fract(iWalk.x*7.);',
    );
}
export function makePedestrians(count = 40, seed = 1) {
  const R = rng(seed * 7919 + 3),
    group = new THREE.Group();
  group.name = 'pedestrians';
  if (!_pedGeo) {
    const fig = fn => {
        const B = new Mesh3();
        B.limb = 0;
        fn(B);
        const g = B.geometry();
        g.computeBoundingSphere();
        g.userData.tris = rnd(B.tris);
        return g;
      },
      up = (o = {}) => ({
        s: 0.96,
        hip: [0.912, 0],
        lean: 0,
        hand: [
          [0.245, 0.8, 0.11],
          [-0.245, 0.8, 0.11],
        ],
        foot: [
          [0.085, 0.0, 0.035],
          [-0.085, 0.0, 0.035],
        ],
        knee: [0.08, 0.1, 1],
        elbow: [0.5, -0.4, -1],
        curl: 0.02,
        ...o,
      });
    const stool = (B, c) => {
      B.part('torso');
      const f = F(c, 0.45);
      B.add(move(rbox(0.34, 0.025, 0.34, 0.012), 0, 0.4, -0.05), f);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          B.add(
            tube(
              [
                [x * 0.125, 0.405, z * 0.125 - 0.05],
                [x * 0.165, 0, z * 0.165 - 0.05],
              ],
              0.02,
              { n: 4 },
            ),
            f,
          );
      for (const s of [-1, 1]) {
        B.add(move(rbox(0.27, 0.045, 0.015, 0), 0, 0.3, s * 0.142 - 0.05), f);
        B.add(move(rbox(0.015, 0.045, 0.27, 0), s * 0.142, 0.3, -0.05), f);
      }
    };
    const sit = o => ({
      s: 0.96,
      hip: [0.515, -0.04],
      lean: 0.1,
      foot: [
        [0.14, 0.0, 0.36],
        [-0.13, 0.0, 0.3],
      ],
      knee: [0.3, 1, 0.6],
      elbow: [0.6, -0.7, -0.5],
      ...o,
    });
    _pedGeo = {
      walk: [
        fig(B => person(B, up({ lean: 0.03 }), { hat: '', shoes: 'shoe', cloth: 'check', sleeve: 0.55 }, 1)),
        fig(B => {
          person(B, up({ lean: 0.03 }), { fem: 1, hat: '', shoes: 'flip', cloth: 'folds', sleeve: 0.5 }, 1);
          B.part('torso');
          B.add(
            tube(
              [
                [-0.1, 1.36, 0.1],
                [0.05, 1.15, 0.14],
                [0.19, 0.93, 0.06],
              ],
              0.008,
              { n: 4, cap: null },
            ),
            F(0x3a2a22, 0.7),
          );
          B.add(
            tube(
              [
                [-0.1, 1.36, -0.1],
                [0.06, 1.15, -0.13],
                [0.19, 0.93, -0.03],
              ],
              0.008,
              { n: 4, cap: null },
            ),
            F(0x3a2a22, 0.7),
          );
          B.add(move(rbox(0.075, 0.2, 0.26, 0.025), 0.215, 0.74, 0.01), F(0x6b3a2c, 0.6));
        }),
      ],
      stand: [
        fig(B =>
          person(
            B,
            up({
              hand: [
                [0.16, 1.1, 0.34],
                [-0.215, 0.81, 0.12],
              ],
              elbow: [0.45, -1, -0.5],
              look: -0.3,
              pitch: 0.16,
              foot: [
                [0.11, 0, 0.05],
                [-0.09, 0, 0.0],
              ],
            }),
            { hat: 'cap', shoes: 'flip', cloth: 'stripe', shorts: 1, sleeve: 0.5 },
            1,
          ),
        ),
        fig(B => {
          person(
            B,
            up({
              hand: [
                [0.12, 1.0, 0.26],
                [-0.12, 1.0, 0.26],
              ],
              look: 0.4,
            }),
            { fem: 1, hat: '', hairdo: 'bun', shoes: 'flip', cloth: 'batik', krama: 1, skirt: 'long', sleeve: 0.6 },
            1,
          );
        }),
      ],
      sit: [
        fig(B => {
          person(
            B,
            sit({
              hand: [
                [0.15, 0.6, 0.3],
                [-0.1, 0.66, 0.3],
              ],
              look: 0.5,
            }),
            { hat: '', shoes: 'flip', cloth: 'folds', sleeve: 0.5 },
            1,
          );
          stool(B, 0xb3262b);
        }),
        fig(B => {
          person(
            B,
            sit({
              hand: [
                [0.12, 0.6, 0.26],
                [-0.13, 0.6, 0.26],
              ],
              look: -0.45,
              foot: [
                [0.1, 0, 0.34],
                [-0.1, 0, 0.34],
              ],
            }),
            { fem: 1, hat: 'straw', shoes: 'flip', cloth: 'batik', sleeve: 1.2 },
            1,
          );
          stool(B, 0x2b63ad);
        }),
      ],
    };
  }
  if (!_pedMat) {
    _pedMat = new THREE.MeshStandardMaterial({ map: atlas(), vertexColors: true, side: THREE.DoubleSide });
    _pedMat.onBeforeCompile = pedShader;
    _pedMat.customProgramCacheKey = () => 'fleetPed';
    _pedDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    _pedDepth.onBeforeCompile = s => {
      s.uniforms.uT = PED.t;
      s.vertexShader = s.vertexShader
        .replace('void main() {', PED_HEAD + '\nvoid main() {')
        .replace('#include <begin_vertex>', 'vec3 transformed=position,nn=vec3(0.,1.,0.);stride(transformed,nn);');
    };
    _pedDepth.customProgramCacheKey = () => 'fleetPedDepth';
  }
  const sets = {};
  for (const k of Object.keys(_pedGeo))
    sets[k] = _pedGeo[k].map((src, sx) => {
      const g = new THREE.BufferGeometry();
      g.index = src.index;
      for (const [n, a] of Object.entries(src.attributes)) g.setAttribute(n, a);
      const at = {};
      for (const n of ['iShirt', 'iPants', 'iWalk']) {
        at[n] = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
        at[n].setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(n, at[n]);
      }
      const m = new THREE.InstancedMesh(g, _pedMat, count);
      m.customDepthMaterial = _pedDepth;
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      m.userData = { keep: true, at, sx };
      group.add(m);
      return m;
    });
  let people = [],
    wait = 0;
  const M = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    U = new THREE.Vector3(0, 1, 0),
    P = new THREE.Vector3(),
    S = new THREE.Vector3();
  function pack(cx, cz, far) {
    for (const k in sets) for (const m of sets[k]) m.count = 0;
    for (const p of people) {
      if (far && hypot(p.x - cx, p.z - cz) > far) continue;
      const m = sets[p.pose][p.sx];
      if (m.count >= count) continue;
      const i = m.count++;
      m.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), q.setFromAxisAngle(U, p.rot), S.setScalar(p.s)));
      const a = m.userData.at;
      a.iShirt.setXYZ(i, ...lin(p.shirt));
      a.iPants.setXYZ(i, ...lin(p.pants));
      a.iWalk.setXYZ(i, p.ph, p.range, p.v);
    }
    for (const k in sets)
      for (const m of sets[k]) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = true;
        for (const a of Object.values(m.userData.at)) a.needsUpdate = true;
      }
  }
  return {
    group,
    count, // place({x, z, rot, pose: 'stand' | 'sit' | 'walk', y?, range?, fem?}): walkers stroll `range` metres either way along rot
    place(list) {
      people = list.slice(0, count).map(o => {
        const sx = o.fem ?? (R() < 0.5 ? 1 : 0),
          pose = sets[o.pose] ? o.pose : 'stand';
        return {
          x: o.x,
          y: o.y ?? 0.13,
          z: o.z,
          rot: o.rot || 0,
          pose,
          sx: +sx,
          s: (sx ? 0.95 : 1) * (0.95 + R() * 0.09),
          shirt: pick(R, sx ? CLOTH.f : CLOTH.m),
          pants: pick(R, CLOTH.p),
          ph: R(),
          range: pose === 'walk' ? max(1, o.range ?? 3.5) : 0,
          v: 1 + R() * 0.35,
        };
      });
      pack(0, 0, 0);
      wait = 0;
    },
    update(dt, t, ctx) {
      PED.t.value = t;
      wait -= dt;
      if (ctx && ctx.x !== undefined && wait <= 0) {
        wait = 0.5;
        pack(ctx.x, ctx.z, 130);
      }
    },
  }; // ctx = {x, z} of the viewer drops distant figures
}

// ================================================================== the mix on Phnom Penh roads. Weights add up to 100.
const CAR = [0xe9eaea, 0x1a1b1e, 0xb7bbbe, 0x6f7478, 0xe9eaea, 0x5e1a1f, 0x23344c, 0xa39a86, 0x2d3b35],
  BIKE = [0x1c1d20, 0x8a1f2b, 0xe6e6e2, 0x24466e, 0x6d7276, 0x2f5d4a, 0xb8737f],
  at = (a, i) => a[(Math.imul(i + 11, 2654435761) >>> 9) % a.length],
  idx = (i, n) => (Math.imul(i + 5, 1597334677) >>> 11) % n;
const TUK = [0x0b5a5c, 0x1b4f8a, 0x8a1c22, 0x2f6b35],
  tuks = new Map();
function tuktuk(i) {
  const c = TUK[idx(i, 4)];
  if (!tuks.has(c)) tuks.set(c, makeTuktukLow(c));
  const g = new THREE.Group();
  for (const m of tuks.get(c).children) {
    const k = new THREE.Mesh(m.geometry, m.material);
    k.castShadow = m.castShadow;
    k.receiveShadow = true;
    g.add(k);
  }
  return g;
}
export const FLEET = [
  {
    make: i => makeMotoSolo(at(BIKE, i), idx(i, 6)),
    len: 1.95,
    r: 0.4,
    kind: 'bike',
    weight: 21,
    box: [0.3, -0.97, 0.92],
    speed: [9, 15],
  },
  {
    make: i => makeMotoFamily(at(BIKE, i), idx(i, 6)),
    len: 1.95,
    r: 0.4,
    kind: 'bike',
    weight: 18,
    box: [0.3, -0.97, 0.92],
    speed: [8, 12.5],
  },
  {
    make: i => makeMotoDelivery([...DELIV.keys()][idx(i, 4)]),
    len: 1.95,
    r: 0.4,
    kind: 'bike',
    weight: 9,
    box: [0.32, -0.97, 0.92],
    speed: [10, 16],
  },
  {
    make: i => makeCargoTrike(at(BIKE, i), idx(i, 4)),
    len: 3.9,
    r: 0.68,
    kind: 'bike',
    weight: 4,
    box: [0.64, -1.33, 1.88],
    speed: [5, 8],
  },
  {
    make: i => makeCyclist(idx(i, 4)),
    len: 1.75,
    r: 0.35,
    kind: 'bike',
    weight: 3,
    box: [0.25, -0.83, 0.83],
    speed: [3.2, 5],
  },
  {
    make: i => makeSedan(at(CAR, i)),
    len: 4.55,
    r: 0.9,
    kind: 'car',
    weight: 11,
    box: [0.85, -2.24, 2.23],
    speed: [11, 18],
  },
  {
    make: i => makeSUV(at(CAR, i)),
    len: 4.55,
    r: 0.93,
    kind: 'car',
    weight: 11,
    box: [0.89, -2.22, 2.23],
    speed: [11, 18],
  },
  {
    make: i => makePickup(at(CAR, i)),
    len: 5.35,
    r: 0.94,
    kind: 'car',
    weight: 6,
    box: [0.9, -2.7, 2.53],
    speed: [10, 17],
  },
  { make: tuktuk, len: 3.1, r: 0.75, kind: 'car', weight: 10, box: [0.66, -1.58, 1.38], speed: [7, 11] },
  {
    make: i => makeMinivan(at(CAR, i)),
    len: 4.75,
    r: 0.93,
    kind: 'car',
    weight: 2.5,
    box: [0.88, -2.34, 2.28],
    speed: [10, 16],
  },
  {
    make: i => makeOldVan(at([0xe9e6dc, 0xdedfdd, 0xc9d3d6], i)),
    len: 4.75,
    r: 0.92,
    kind: 'big',
    weight: 1.6,
    box: [0.83, -2.43, 2.31],
    speed: [9, 14],
  },
  {
    make: i => makeBoxTruck(at([0xe4e6e6, 0x2d62a6, 0xd9d3c2], i), idx(i, 3)),
    len: 5.4,
    r: 1.05,
    kind: 'big',
    weight: 2.1,
    box: [0.96, -2.68, 2.57],
    speed: [8, 13],
  },
  { make: () => makeCityBus(), len: 10.5, r: 1.3, kind: 'big', weight: 0.8, box: [1.26, -5.19, 5.48], speed: [7, 11] },
];
const LIST = [
  ['sedan', () => makeSedan(0xb7bbbe), 0, 0],
  ['suv', () => makeSUV(0xe9eaea), 5, 0],
  ['pickup', () => makePickup(0x23344c), 10, 0],
  ['minivan', () => makeMinivan(0x1a1b1e), 15, 0],
  ['tuktuk', () => tuktuk(1), 20, 0],
  ['oldvan', () => makeOldVan(), 0, -15],
  ['truckA', () => makeBoxTruck(0xe4e6e6, 0), 5, -15],
  ['truckB', () => makeBoxTruck(0x2d62a6, 1), 10, -15],
  ['truckC', () => makeBoxTruck(0xd9d3c2, 2), 15, -15],
  ['bus', () => makeCityBus(), 21, -15],
  ...[0, 1, 2, 3, 4, 5].map(i => ['family' + i, () => makeMotoFamily(BIKE[i], i), i * 2.4, -26]),
  ...[0, 1, 2, 3, 4, 5].map(i => ['solo' + i, () => makeMotoSolo(BIKE[5 - i], i), 14.4 + i * 2.4, -26]),
  ...[...DELIV.keys()].map((c, i) => ['delivery' + i, () => makeMotoDelivery(c), i * 2.4, -32]),
  ...[0, 1, 2, 3].map(i => ['trike' + i, () => makeCargoTrike(BIKE[i + 1], i), 10 + i * 2.8, -33]),
  ...[0, 1, 2, 3].map(i => ['cyclist' + i, () => makeCyclist(i), 21.5 + i * 2.2, -32]),
];

// Preview: one of each in rows (cars at z = 0, heavy vehicles at z = -15, two-wheelers at z = -26 and -32, people to the west).
export async function build() {
  const group = new THREE.Group(),
    T0 = performance.now(),
    log = {},
    put = (n, g, x, z, r = 0) => {
      g.position.set(x, 0.03, z);
      g.rotation.y = r;
      group.add(g);
      log[n] = [g.userData.tris, g.userData.calls, g.userData.farTris];
    };
  LIST.forEach(([n, f, x, z]) => put(n, f(), x, z));
  const ped = makePedestrians(24, 2);
  ped.place(
    [...'wwsswwsstt'].map((c, i) => ({
      x: -1.2 - i * 1.1,
      z: 0,
      y: 0.03,
      rot: 0,
      fem: i % 2,
      pose: { w: 'walk', s: 'stand', t: 'sit' }[c],
      range: 3,
    })),
  );
  group.add(ped.group);
  ped.group.userData.tris = Object.values(_pedGeo)
    .flat()
    .map(g => g.userData.tris);
  log.ped = ped.group.userData.tris;
  PED.t.value = 1.3;
  if (typeof window !== 'undefined' && location.pathname.includes('preview')) {
    console.warn('fleet', rnd(performance.now() - T0) + 'ms', JSON.stringify(log));
  }
  return { group, colliders: [] };
}
