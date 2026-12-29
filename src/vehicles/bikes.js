// Original two-wheeler designs (fictional: Clang 125, Ah Kok 110, ScoppyDoo 110), a rider, and a cheap traffic version.
// Everything is authored in bike space: +z forward, +x rider's left, y up, ground y=0.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake, canvas } from '../core/kit.js';

const PI = Math.PI,
  { sin, cos, abs, sign, max, min, hypot } = Math,
  rad = d => (d * PI) / 180;
const DARK = 0x1b1d20,
  BLACK = 0x101113,
  GREY = 0x3a3d41,
  ALU = 0xb4b8bc,
  STEEL = 0x8b9095,
  CHROME = 0xd6d9dc,
  AMBER = 0xff8a12,
  SMOKE = 0x1c242c;

// ------------------------------------------------------------------ materials
let M;
function mats() {
  if (M) return M;
  const env = new THREE.CanvasTexture(
    canvas(512, 256, (g, W, H) => {
      // small painted sky for reflections
      const s = g.createLinearGradient(0, 0, 0, H);
      for (const [p, c] of [
        [0, '#7fb0e4'],
        [0.3, '#bcd9f2'],
        [0.46, '#eef1ee'],
        [0.49, '#8d877a'],
        [0.52, '#4a4842'],
        [0.75, '#2f2e2b'],
        [1, '#262523'],
      ])
        s.addColorStop(p, c);
      g.fillStyle = s;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#7c8a7c';
      g.beginPath();
      g.moveTo(0, H * 0.51);
      for (let i = 0; i <= W; i += 4) g.lineTo(i, H * 0.455 - 5 * sin((i / W) * 6 * PI) - 3 * sin((i / W) * 14 * PI));
      g.lineTo(W, H * 0.51);
      g.fill();
      const r = g.createRadialGradient(150, 50, 4, 150, 50, 60);
      r.addColorStop(0, '#fff');
      r.addColorStop(0.3, 'rgba(255,255,255,.85)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(60, 0, 190, 120);
    }),
  );
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.colorSpace = THREE.SRGBColorSpace;
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, envMap: env, ...o });
  const atlas = new THREE.CanvasTexture(
    canvas(512, 512, g => {
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#f4f5f2';
      g.fillRect(0, 0, 256, 192);
      g.strokeStyle = '#1d3f8f';
      g.lineWidth = 7;
      g.strokeRect(9, 9, 238, 174);
      g.fillStyle = '#1d3f8f';
      g.font = "700 38px 'Kantumruy Pro',sans-serif";
      g.fillText('ភ្នំពេញ', 128, 44);
      g.font = "700 66px 'Kantumruy Pro',sans-serif";
      g.fillText('1X-0110', 128, 106, 220);
      g.font = "700 22px 'Kantumruy Pro',sans-serif";
      g.fillText('PHNOM PENH', 128, 160);
      g.fillStyle = '#0a0e13';
      g.fillRect(256, 0, 256, 192);
      g.strokeStyle = '#31d3e6';
      g.lineWidth = 9;
      g.beginPath();
      g.arc(384, 112, 76, PI * 1.02, PI * 1.62);
      g.stroke();
      g.strokeStyle = '#33424c';
      g.beginPath();
      g.arc(384, 112, 76, PI * 1.66, PI * 1.98);
      g.stroke();
      g.fillStyle = '#eefcff';
      g.font = "700 70px 'Kantumruy Pro',sans-serif";
      g.fillText('40', 384, 104);
      g.font = "400 20px 'Kantumruy Pro',sans-serif";
      g.fillText('km/h', 384, 148);
      g.fillStyle = '#3fdc7a';
      g.fillRect(276, 166, 56, 9);
      g.fillStyle = '#ffb02e';
      g.fillRect(436, 166, 56, 9);
      [
        ['CLANG 125', '#17191c', '#fff'],
        ['AH KOK 110', '#5a1420', '#f3dfae'],
        ['ScoppyDoo 110', '#c9708a', '#fff'],
      ].forEach(([t, b, c], i) => {
        g.fillStyle = b;
        g.fillRect(0, 192 + i * 96, 512, 96);
        g.fillStyle = c;
        g.font = "italic 700 74px 'Kantumruy Pro',sans-serif";
        g.fillText(t, 256, 244 + i * 96, 470);
      });
    }),
  );
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  return (M = {
    env,
    paint: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      envMap: env,
      envMapIntensity: 0.75,
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
    }),
    matte: S({ roughness: 0.72, envMapIntensity: 0.45 }),
    metal: S({ roughness: 0.17, metalness: 0.95, envMapIntensity: 1.05 }),
    lens: S({ roughness: 0.08, metalness: 0.15, envMapIntensity: 1 }),
    decal: new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.4, envMap: env, envMapIntensity: 0.4 }),
  });
}
const lamp = (color, emissive, i) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: i,
    roughness: 0.15,
    envMap: mats().env,
    envMapIntensity: 0.8,
  });

// ------------------------------------------------------------------ geometry
// Outward winding (by signed volume) and smooth normals broken only at real creases.
function fin(g, crease = 40) {
  if (g.index) g = g.toNonIndexed();
  {
    const p = g.attributes.position.array,
      ok = []; // drop zero-area triangles
    for (let i = 0; i < p.length; i += 9) {
      const a = p[i + 3] - p[i],
        b = p[i + 4] - p[i + 1],
        c = p[i + 5] - p[i + 2],
        d = p[i + 6] - p[i],
        e = p[i + 7] - p[i + 1],
        f = p[i + 8] - p[i + 2];
      if (hypot(b * f - c * e, c * d - a * f, a * e - b * d) > 2e-9) ok.push(i / 9);
    }
    if (ok.length * 9 < p.length)
      for (const [k, t] of Object.entries(g.attributes)) {
        const n = t.itemSize * 3,
          A = new Float32Array(ok.length * n);
        ok.forEach((q, i) => A.set(t.array.subarray(q * n, q * n + n), i * n));
        g.setAttribute(k, new THREE.BufferAttribute(A, t.itemSize));
      }
  }
  const a = g.attributes.position.array;
  let v = 0;
  for (let i = 0; i < a.length; i += 9)
    v +=
      a[i] * (a[i + 4] * a[i + 8] - a[i + 5] * a[i + 7]) -
      a[i + 1] * (a[i + 3] * a[i + 8] - a[i + 5] * a[i + 6]) +
      a[i + 2] * (a[i + 3] * a[i + 7] - a[i + 4] * a[i + 6]);
  if (v < 0)
    for (const t of Object.values(g.attributes)) {
      const n = t.itemSize,
        A = t.array;
      for (let i = 0; i < t.count; i += 3)
        for (let k = 0; k < n; k++) {
          const p = (i + 1) * n + k,
            q = p + n,
            w = A[p];
          A[p] = A[q];
          A[q] = w;
        }
    }
  return toCreasedNormals(g, rad(crease));
}
// Monotone cubic through (ts,vs): no overshoot.
function pchip(ts, vs) {
  const n = ts.length,
    d = [],
    m = [];
  for (let i = 0; i < n - 1; i++) d.push((vs[i + 1] - vs[i]) / (ts[i + 1] - ts[i]));
  for (let i = 0; i < n; i++)
    m.push(
      i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  return t => {
    let i = 0;
    while (i < n - 2 && t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i],
      s = (t - ts[i]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * vs[i] +
      (s3 - 2 * s2 + s) * h * m[i] +
      (-2 * s3 + 3 * s2) * vs[i + 1] +
      (s3 - s2) * h * m[i + 1]
    );
  };
}
// Curvature-adaptive thinning: drop rings and columns that lie within EPS of the straight line between their neighbours.
let EPS = 0.002;
function thin(R, least = 2) {
  const n = R.length,
    keep = [0],
    off = (a, b, p) => {
      const u = b[0] - a[0],
        v = b[1] - a[1],
        w = b[2] - a[2],
        l = u * u + v * v + w * w || 1e-12,
        t = max(0, min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v + (p[2] - a[2]) * w) / l));
      return hypot(p[0] - a[0] - u * t, p[1] - a[1] - v * t, p[2] - a[2] - w * t);
    };
  const gap = max(1, Math.floor(n / least));
  for (let i = 0; i < n - 1;) {
    let j = i + 1;
    grow: while (j + 1 < n && j + 1 - i <= gap) {
      for (let k = i + 1; k <= j; k++)
        for (let c = 0; c < R[0].length; c++) if (off(R[i][c], R[j + 1][c], R[k][c]) > EPS) break grow;
      j++;
    }
    keep.push(j);
    i = j;
  }
  return keep.map(i => R[i]);
}
const flip = R => R[0].map((_, j) => R.map(r => r[j]));
// Closed rings of [x,y,z] to a capped solid. cap = [depth, shrink 0..1]; shrink 1 is a full dome.
function rings(R, { cap = [0.008, 0.12], cap2 = cap, crease = 40, steps = 3, least = 6, eps } = {}) {
  const e0 = EPS;
  if (eps) EPS = min(EPS, eps);
  R = thin(R);
  {
    const C = flip(R);
    C.push(C[0]);
    const T = thin(C, least);
    T.pop();
    R = flip(T);
  }
  EPS = e0;
  if (cap[0] < 0.013) steps = min(steps, 1);
  else if (cap[0] < 0.025) steps = min(steps, 2);
  const N = R[0].length,
    cen = r =>
      [0, 1, 2].map(k => {
        let a = 1e9,
          b = -1e9;
        for (const p of r) {
          a = min(a, p[k]);
          b = max(b, p[k]);
        }
        return (a + b) / 2;
      });
  const ends = (r, q, [d, s]) => {
    const c = cen(r),
      e = cen(q);
    let n = [c[0] - e[0], c[1] - e[1], c[2] - e[2]];
    const l = hypot(...n) || 1;
    n = n.map(v => v / l);
    const out = [];
    if (d)
      for (let k = 1; k <= steps; k++) {
        const t = ((k / steps) * PI) / 2,
          f = 1 - s * (1 - cos(t)),
          o = d * sin(t);
        if (f < 0.02) break;
        out.push(r.map(p => p.map((v, i) => c[i] + (v - c[i]) * f + n[i] * o)));
      }
    return [out, c.map((v, i) => v + n[i] * d)];
  };
  const [a, ca] = ends(R[0], R[1], cap),
    [b, cb] = ends(R[R.length - 1], R[R.length - 2], cap2);
  const all = [...a.reverse(), ...R, ...b],
    pos = [],
    T = (...p) => p.forEach(q => pos.push(...q));
  for (let i = 0; i < all.length - 1; i++)
    for (let j = 0; j < N; j++) {
      const k = (j + 1) % N,
        p = all[i][j],
        q = all[i][k],
        r = all[i + 1][j],
        s = all[i + 1][k];
      T(p, q, r);
      T(q, s, r);
    }
  const f = all[0],
    l = all[all.length - 1];
  for (let j = 0; j < N; j++) {
    const k = (j + 1) % N;
    T(f[k], f[j], ca);
    T(l[j], l[k], cb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return fin(g, crease);
}
// Loft through sections {x,y,z,a,w,t,b,e,c}: half width w, extents t/b along U = cos(a)*y + sin(a)*z, superellipse exponent e, edge sweep c.
// A section may instead hold p = half outline [[x,u]...] from top centre to bottom centre, for faceted bodies. shell: thin sheet spanning x.
function loft(secs, { sub = 5, n = 24, shell = false, ...o } = {}) {
  const ts = [0];
  secs.forEach((s, i) => {
    if (i) {
      const q = secs[i - 1];
      ts.push(ts[i - 1] + max(0.002, hypot((s.y || 0) - (q.y || 0), (s.z || 0) - (q.z || 0), (s.x || 0) - (q.x || 0))));
    }
  });
  const D = { x: 0, y: 0, z: 0, a: 0, w: 0.1, t: 0.1, b: null, e: 2.5, c: 0 },
    F = {};
  for (const k in D)
    F[k] = pchip(
      ts,
      secs.map(s => s[k] ?? (k === 'b' ? (s.t ?? 0.1) : D[k])),
    );
  const P =
    secs[0].p &&
    secs[0].p.map((_, j) =>
      [0, 1].map(k =>
        pchip(
          ts,
          secs.map(s => s.p[j][k]),
        ),
      ),
    );
  const R = [];
  for (let i = 0; i < ts.length - 1; i++)
    for (let k = i ? 1 : 0; k <= sub; k++) {
      const t = ts[i] + ((ts[i + 1] - ts[i]) * k) / sub,
        v = {};
      for (const f in F) v[f] = F[f](t);
      let pts;
      if (P) {
        const h = P.map(([a, b]) => [a(t), b(t)]);
        pts = [
          ...h,
          ...h
            .slice(1, -1)
            .reverse()
            .map(([x, u]) => [-x, u]),
        ];
      } else if (shell) {
        const m = n / 2,
          th = q => v.t * (1 - abs(q) ** 8) ** 0.125;
        pts = [];
        for (let j = 0; j <= m; j++) {
          const q = -cos((j / m) * PI) * (0.55 + 0.45 * abs(cos((j / m) * PI)));
          pts.push([q * v.w, th(q)]);
        }
        pts = [
          ...pts,
          ...pts
            .slice(1, -1)
            .reverse()
            .map(([x, u]) => [x, -u]),
        ];
      } else {
        pts = [];
        for (let j = 0; j < n; j++) {
          const q = (j / n) * 2 * PI,
            s = sin(q),
            c = cos(q);
          pts.push([v.w * sign(s) * abs(s) ** (2 / v.e), (c > 0 ? v.t : v.b) * sign(c) * abs(c) ** (2 / v.e)]);
        }
      }
      R.push(
        pts.map(([x, u]) => {
          u += v.c * (x / (v.w || 1)) ** 2;
          return [v.x + x, v.y + u * cos(v.a), v.z + u * sin(v.a)];
        }),
      );
    }
  return rings(R, o);
}
// Swept round tube through points; r is a number or a list (one per point).
function tube(pts, r, { seg = 8, sub = 4, cap = [0.6, 1], flat = 1, crease = 75, eps } = {}) {
  const c = new THREE.CatmullRomCurve3(
      pts.map(p => new THREE.Vector3(...p)),
      false,
      'centripetal',
    ),
    n = (pts.length - 1) * (pts.length === 2 && !Array.isArray(r) ? 1 : sub);
  const rf = Array.isArray(r)
      ? pchip(
          r.map((_, i) => i / (r.length - 1)),
          r,
        )
      : () => r,
    R = [],
    T = new THREE.Vector3(),
    N = new THREE.Vector3(),
    B = new THREE.Vector3();
  let up = null;
  for (let i = 0; i <= n; i++) {
    const p = c.getPoint(i / n);
    c.getTangent(i / n, T);
    if (!up) up = abs(T.x) > 0.8 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    N.copy(up).addScaledVector(T, -up.dot(T)).normalize();
    up.copy(N);
    B.crossVectors(T, N);
    const q = rf(i / n);
    R.push(
      Array.from({ length: seg }, (_, j) => {
        const a = (j / seg) * 2 * PI,
          s = q * cos(a),
          t = q * sin(a) * flat;
        return [p.x + N.x * s + B.x * t, p.y + N.y * s + B.y * t, p.z + N.z * s + B.z * t];
      }),
    );
  }
  return rings(R, {
    cap: [cap[0] * rf(0), cap[1]],
    cap2: [cap[0] * rf(1), cap[1]],
    crease,
    eps,
    least: min(5, seg),
    steps: cap[1] === 1 ? 2 : 1,
  });
}
// Raised side panel between two curves [[z,y]...], following x(z,y).
const VS = [-1, -0.95, -0.64, -0.22, 0.22, 0.64, 0.95, 1];
function skin({ top, bot, x, to = 0.008, ti = 0.01, e = 5, n = 20, hard = false }) {
  const samp = c => {
    const t = c.map((_, i) => i / (c.length - 1));
    if (hard)
      return u => {
        const f = min(c.length - 1.0001, u * (c.length - 1)),
          i = f | 0,
          k = f - i;
        return [c[i][0] + (c[i + 1][0] - c[i][0]) * k, c[i][1] + (c[i + 1][1] - c[i][1]) * k];
      };
    const a = pchip(
        t,
        c.map(p => p[0]),
      ),
      b = pchip(
        t,
        c.map(p => p[1]),
      );
    return u => [a(u), b(u)];
  };
  const A = samp(top),
    B = samp(bot),
    X = typeof x === 'function' ? x : () => x,
    R = [];
  for (let i = 0; i <= n; i++) {
    const a = A(i / n),
      b = B(i / n),
      pt = (v, t) => {
        const z = (a[0] + b[0]) / 2 + ((a[0] - b[0]) / 2) * v,
          y = (a[1] + b[1]) / 2 + ((a[1] - b[1]) / 2) * v;
        return [X(z, y) + t, y, z];
      },
      th = v => (1 - abs(v) ** e) ** (1 / e);
    R.push([...VS.map(v => pt(v, to * th(v))), pt(0.9, -ti), pt(-0.9, -ti)]);
  }
  return rings(R, { cap: [0, 0], crease: 50, least: 8, eps: 0.0009 });
}
// x of the outermost surface of a geometry at (z,y); outside its outline the nearest edge is used.
function hug(geo) {
  const a = geo.attributes.position.array,
    memo = new Map();
  let cz = 0,
    cy = 0;
  for (let i = 0; i < a.length; i += 3) {
    cy += a[i + 1];
    cz += a[i + 2];
  }
  cz /= a.length / 3;
  cy /= a.length / 3;
  const at = (z, y) => {
    let best = -1;
    for (let i = 0; i < a.length; i += 9) {
      const z0 = a[i + 2],
        y0 = a[i + 1],
        z1 = a[i + 5] - z0,
        y1 = a[i + 4] - y0,
        z2 = a[i + 8] - z0,
        y2 = a[i + 7] - y0,
        d = z1 * y2 - z2 * y1;
      if (abs(d) < 1e-12) continue;
      const p = z - z0,
        q = y - y0,
        u = (p * y2 - z2 * q) / d,
        v = (z1 * q - p * y1) / d;
      if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001)
        best = max(best, a[i] + u * (a[i + 3] - a[i]) + v * (a[i + 6] - a[i]));
    }
    return best;
  };
  return (z, y) => {
    const k = z.toFixed(4) + y.toFixed(4);
    if (!memo.has(k)) {
      let v = -1,
        s = 0;
      while (v <= 0 && s < 1) {
        v = at(z + (cz - z) * s, y + (cy - y) * s);
        s += 0.02;
      }
      memo.set(k, max(v, 0));
    }
    return memo.get(k);
  };
}
// Solid of revolution about the x axis at (x,y,z): profile [[radius, x]...], closed.
function turn(prof, x = 0, y = 0, z = 0, seg = 20, crease = 35) {
  const g = new THREE.LatheGeometry(
    [...prof, prof[0]].map(([r, h]) => new THREE.Vector2(r, h)),
    seg,
  );
  g.rotateZ(-PI / 2);
  g.translate(x, y, z);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return fin(g, crease);
}
const disc = (r, h, x, y, z, seg = 14, b = 0.15) =>
  turn(
    [
      [0, -h / 2],
      [r * (1 - b), -h / 2],
      [r, -h / 2 + r * b * 0.6 > 0 ? 0 : -h / 2 + r * b * 0.6],
      [r, h / 2 - r * b * 0.6 < 0 ? 0 : h / 2 - r * b * 0.6],
      [r * (1 - b), h / 2],
      [0, h / 2],
    ],
    x,
    y,
    z,
    seg,
  );
// Mudguard: curved sheet around an axle, angles in degrees (0 = forward, 90 = up).
function guard(y, z, r, a0, a1, w, drop, { th = 0.004, taper = 0.75, n = 18 } = {}) {
  const R = [],
    m = 8;
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      a = rad(a0 + (a1 - a0) * f),
      k = w * (1 - (1 - taper) * abs(2 * f - 1) ** 4),
      row = s =>
        Array.from({ length: m + 1 }, (_, j) => {
          const q = (j / m) * 2 - 1,
            u = r + s * th - drop * abs(q) ** 2.6;
          return [q * k, y + u * sin(a), z + u * cos(a)];
        });
    R.push([...row(1), ...row(-1).reverse()]);
  }
  return rings(R, { cap: [0.003, 0.02], steps: 1, crease: 50 });
}
const swap = g => {
  for (const t of [g.attributes.position, g.attributes.normal])
    for (let i = 0; i < t.count; i++) {
      const x = t.getX(i);
      t.setX(i, t.getZ(i));
      t.setZ(i, x);
    }
  return fin(g, 30);
}; // trade x and z, to hug a front face
const shift = (g, x, y, z) => g.translate(x, y, z);

const __log = {};
class Parts {
  // collects geometry by material; colour lives in the vertices
  constructor() {
    this.g = new THREE.Group();
  }
  add(geo, m, color = 0xffffff, both = false) {
    {
      const l = new Error().stack.split('\n')[2].match(/(\d+):\d+\)?$/)[1];
      __log[l] = (__log[l] || 0) + (geo.attributes.position.count / 3) * (both ? 2 : 1);
    }
    const M = mats();
    if (typeof m === 'string') m = M[m];
    if (m.vertexColors && !geo.attributes.color) {
      const c = new THREE.Color(color),
        n = geo.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }
    this.g.add(new THREE.Mesh(geo, m));
    if (both) {
      const k = new THREE.Mesh(geo, m);
      k.scale.x = -1;
      this.g.add(k);
    }
    return geo;
  }
  done(parent, inv) {
    const b = bake(this.g);
    for (const m of [...b.children]) {
      if (inv) m.geometry.applyMatrix4(inv);
      parent.add(m);
    }
  }
}
// Atlas quads. rect = [u0,v0,u1,v1]
const RECT = {
  plate: [0, 0.625, 0.5, 1],
  dash: [0.5, 0.625, 1, 1],
  naga: [0, 0.4375, 1, 0.625],
  apsara: [0, 0.25, 1, 0.4375],
  lotus: [0, 0.0625, 1, 0.25],
};
function quad(w, h, rect, rx, x, y, z, back = true) {
  const g = new THREE.PlaneGeometry(w, h),
    u = g.attributes.uv,
    [a, b, c, d] = RECT[rect];
  for (let i = 0; i < 4; i++) u.setXY(i, a + (c - a) * u.getX(i), b + (d - b) * u.getY(i));
  g.rotateX(rx);
  if (back) g.rotateY(PI);
  return g.translate(x, y, z);
}
// Name badge that follows the bodywork on both sides.
function badge(P, X, z, y, w, h, rect, tilt = 0) {
  const [a, b, c, d] = RECT[rect];
  for (const s of [1, -1]) {
    const g = new THREE.PlaneGeometry(w, h, 8, 3),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const l = p.getX(i) * -s,
        zz = z + l,
        yy = y + p.getY(i) - l * tilt;
      u.setXY(i, a + (c - a) * u.getX(i), b + (d - b) * u.getY(i));
      p.setXYZ(i, s * (X(zz, yy) + 0.0035), yy, zz);
    }
    g.computeVertexNormals();
    P.add(g, 'decal');
  }
}

// ------------------------------------------------------------------ shared assemblies
function tyre(R, Rr, W, seg = 38) {
  const h = R - Rr,
    rc = Rr + h * 0.42,
    A = [-140, -100, -68, -50, -30, -9, 9, 30, 50, 68, 100, 140],
    pos = [],
    col = [],
    P = [];
  for (let i = 0; i < seg; i++)
    P.push(
      A.map((d, j) => {
        const a = rad(d),
          k = abs(j - 5.5),
          cut = k < 3 && k > 0.6 && (i + (k | 0)) % 3 === 0 ? 1 : 0,
          r = rc + h * 0.58 * cos(a) * (cos(a) < 0 ? 0.72 : 1) - cut * 0.0045,
          t = (i / seg) * 2 * PI;
        return { p: [W * sin(a), r * cos(t), r * sin(t)], c: cut ? 0.008 : k < 3 ? 0.03 : 0.022 };
      }),
    );
  const T = (...q) =>
    q.forEach(v => {
      pos.push(...v.p);
      col.push(v.c, v.c, v.c * 1.08);
    });
  for (let i = 0; i < seg; i++) {
    const a = P[i],
      b = P[(i + 1) % seg];
    for (let j = 0; j < A.length - 1; j++) {
      const k = j + 1;
      T(a[j], b[j], a[k]);
      T(a[k], b[j], b[k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return fin(g, 38);
}
function wheel(o) {
  // centred on the origin, axle along x
  const P = new Parts(),
    { R, Rr, W } = o,
    rw = W * 0.62;
  P.add(tyre(R, Rr, W), 'matte');
  const rm = o.wire ? 'metal' : 'metal',
    rc = o.rim ?? 0x3a3c40;
  P.add(
    turn(
      [
        [Rr + 0.012, -rw],
        [Rr + 0.012, -rw + 0.006],
        [Rr - 0.008, -rw * 0.55],
        [Rr - 0.008, rw * 0.55],
        [Rr + 0.012, rw - 0.006],
        [Rr + 0.012, rw],
        [Rr - 0.006, rw * 0.92],
        [Rr - 0.024, rw * 0.5],
        [Rr - 0.024, -rw * 0.5],
        [Rr - 0.006, -rw * 0.92],
      ],
      0,
      0,
      0,
      28,
    ),
    rm,
    rc,
  );
  if (o.wire) {
    P.add(
      turn(
        [
          [0, -0.05],
          [0.03, -0.05],
          [0.034, -0.04],
          [0.034, -0.03],
          [0.02, -0.024],
          [0.02, 0.024],
          [0.034, 0.03],
          [0.034, 0.04],
          [0.03, 0.05],
          [0, 0.05],
        ],
        0,
        0,
        0,
        14,
      ),
      'metal',
      ALU,
    );
    for (let i = 0; i < 32; i++) {
      const s = i % 2 ? 1 : -1,
        a = (i / 32) * 2 * PI,
        b = a + (i % 4 < 2 ? 0.42 : -0.42),
        r = Rr - 0.018;
      P.add(
        tube(
          [
            [s * 0.034, 0.032 * cos(b), 0.032 * sin(b)],
            [s * 0.004, r * cos(a), r * sin(a)],
          ],
          0.0017,
          { seg: 3, cap: [0, 0] },
        ),
        'metal',
        CHROME,
      );
    }
  } else {
    P.add(
      turn(
        [
          [0, -0.045],
          [0.032, -0.045],
          [0.04, -0.03],
          [0.04, 0.03],
          [0.032, 0.045],
          [0, 0.045],
        ],
        0,
        0,
        0,
        24,
      ),
      'metal',
      rc,
    );
    const n = o.spokes || 5,
      tw = o.twist || 0; // cast spokes, split in pairs
    for (let i = 0; i < n; i++)
      for (const s of o.split ? [-1, 1] : [0]) {
        const a = (i / n) * 2 * PI,
          a1 = a + s * (o.split || 0) + tw,
          k = Rr - 0.014,
          w0 = o.sw || 0.013;
        const g = loft(
          [
            [0.03, a + s * 0.12, w0 * 1.15, 0.02],
            [(k + 0.03) / 2, a + (a1 - a) * 0.45, w0 * 0.85, 0.013],
            [k, a1, w0 * 1.1, 0.016],
          ].map(([r, q, t, w]) => ({ y: r * cos(q), z: r * sin(q), a: PI / 2 + ((a + a1) / 2) * 0 - q, w, t, e: 3.5 })),
          { sub: 3, n: 10, cap: [0, 0] },
        );
        P.add(g, 'metal', o.face ?? rc);
      }
  }
  P.add(
    turn(
      [
        [0, -0.062],
        [0.012, -0.062],
        [0.012, 0.062],
        [0, 0.062],
      ],
      0,
      0,
      0,
      10,
    ),
    'metal',
    STEEL,
  );
  if (o.disc) {
    const x = o.disc,
      r = o.discR || 0.1;
    P.add(
      turn(
        [
          [r, x - 0.002],
          [r, x + 0.002],
          [r * 0.68, x + 0.002],
          [r * 0.68, x - 0.002],
        ],
        0,
        0,
        0,
        40,
      ),
      'metal',
      0xd4d8dc,
    );
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * PI;
      P.add(
        tube(
          [
            [x, 0.03 * cos(a), 0.03 * sin(a)],
            [x, r * 0.74 * cos(a + 0.3), r * 0.74 * sin(a + 0.3)],
          ],
          0.005,
          { seg: 5 },
        ),
        'metal',
        DARK,
      );
    }
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * 2 * PI,
        q = r * (0.78 + 0.06 * (i % 3));
      P.add(
        turn(
          [
            [0, -0.0026],
            [0.0036, -0.0026],
            [0.0036, 0.0026],
            [0, 0.0026],
          ],
          x,
          q * cos(a),
          q * sin(a),
          6,
        ),
        'metal',
        0x1a1a1a,
      );
    }
  }
  if (o.drum)
    P.add(
      turn(
        [
          [0, 0],
          [0.055, 0],
          [0.062, 0.006],
          [0.062, 0.022],
          [0.05, 0.03],
          [0, 0.03],
        ],
        o.drum < 0 ? o.drum - 0.03 : o.drum,
        0,
        0,
        18,
      ),
      'metal',
      STEEL,
    );
  const node = new THREE.Group();
  P.done(node);
  return node;
}
function shock(P, a, b, spring = 0xe8e8e8, r = 0.021, both = false) {
  const A = new THREE.Vector3(...a),
    D = new THREE.Vector3(...b).sub(A),
    at = t => A.clone().addScaledVector(D, t).toArray(),
    n = 6,
    k = n * 7,
    N = new THREE.Vector3(1, 0, 0),
    B = D.clone().normalize().cross(N),
    pts = [];
  P.add(tube([a, at(0.5)], 0.0095, { seg: 10 }), 'metal', DARK, both);
  P.add(tube([at(0.4), b], 0.006, { seg: 8 }), 'metal', CHROME, both);
  P.add(tube([at(0.78), b], 0.015, { seg: 10 }), 'metal', DARK, both);
  P.add(tube([at(0.02), at(0.12)], r + 0.003, { seg: 12, cap: [0.2, 0.2] }), 'matte', DARK, both);
  P.add(tube([at(0.8), at(0.86)], r + 0.003, { seg: 12, cap: [0.2, 0.2] }), 'matte', DARK, both);
  for (let i = 0; i <= k; i++) {
    const t = (i / k) * n * 2 * PI,
      p = new THREE.Vector3(...at(0.12 + (0.69 * i) / k)).addScaledVector(N, r * cos(t)).addScaledVector(B, r * sin(t));
    pts.push(p.toArray());
  }
  P.add(tube(pts, 0.0042, { seg: 4, sub: 1, crease: 100 }), 'metal', spring, both);
  for (const q of [a, b]) P.add(disc(0.013, 0.03, ...q, 12), 'matte', DARK, both);
}
// Handlebar, grips, levers, switchgear and mirrors.
function controls(P, { y, z, half, grip = DARK, mirror = 'shard', mc = DARK, bar = DARK, sweep = 0.04, my = -0.02 }) {
  const gz = x => z - (sweep * (x - 0.1)) / (half - 0.1);
  P.add(
    tube(
      [
        [-half, y, gz(half)],
        [-0.13, y, gz(0.13)],
        [0, y - 0.015, z + 0.01],
        [0.13, y, gz(0.13)],
        [half, y, gz(half)],
      ],
      0.011,
      { seg: 8 },
    ),
    'metal',
    bar,
  );
  const gx0 = half - 0.115,
    prof = [];
  for (let i = 0; i <= 9; i++) prof.push(0.0165 + (i % 2 ? 0.0016 : 0));
  P.add(
    tube(
      prof.map((_, i) => {
        const x = gx0 + (0.115 * i) / 9;
        return [x, y, gz(x)];
      }),
      prof,
      { seg: 10, sub: 1, crease: 40 },
    ),
    'matte',
    grip,
    true,
  );
  P.add(
    turn(
      [
        [0, 0],
        [0.019, 0],
        [0.02, 0.006],
        [0.017, 0.016],
        [0, 0.018],
      ],
      half - 0.002,
      y,
      gz(half),
      14,
    ),
    'metal',
    STEEL,
    true,
  );
  const sx = gx0 - 0.028;
  P.add(
    loft(
      [
        { x: sx, y: y + 0.001, z: gz(sx) - 0.024, w: 0.024, t: 0.018, e: 4 },
        { x: sx, y: y + 0.001, z: gz(sx), w: 0.028, t: 0.024, e: 4 },
        { x: sx, y: y + 0.001, z: gz(sx) + 0.026, w: 0.022, t: 0.018, e: 4 },
      ],
      { sub: 2, n: 16 },
    ),
    'matte',
    DARK,
    true,
  );
  for (const [dx, dy, c] of [
    [-0.008, 0.008, 0x8a8d90],
    [0.01, 0.008, 0xb3261e],
    [0, -0.01, 0x8a8d90],
  ])
    P.add(shift(new THREE.SphereGeometry(0.0055, 6, 4).toNonIndexed(), sx + dx, y + dy, gz(sx) - 0.034), 'matte', c);
  P.add(
    tube(
      [
        [sx - 0.004, y, gz(sx) + 0.03],
        [sx + 0.03, y - 0.003, gz(sx) + 0.058],
        [half - 0.05, y - 0.006, gz(half) + 0.058],
        [half + 0.004, y - 0.006, gz(half) + 0.05],
      ],
      [0.0065, 0.006, 0.005, 0.006],
      { seg: 7, sub: 3, flat: 1.5 },
    ),
    'metal',
    ALU,
    true,
  );
  const bx = sx - 0.01,
    my0 = y + 0.18 + my,
    mz = z + 0.0,
    mx = half - 0.02;
  P.add(
    tube(
      [
        [bx, y + 0.018, gz(bx) + 0.012],
        [bx + 0.012, y + 0.07, z + 0.02],
        [mx - 0.03, my0 - 0.05, z + 0.02],
        [mx, my0 - 0.01, mz + 0.012],
      ],
      0.0052,
      { seg: 7, sub: 3 },
    ),
    'metal',
    mc === CHROME ? CHROME : DARK,
    true,
  );
  P.add(disc(0.011, 0.02, bx, y + 0.02, gz(bx) + 0.012, 10), 'matte', DARK, true);
  const mm = mc === CHROME ? 'metal' : 'matte',
    yaw = 0.12;
  const mk = (s, dz, d) => {
    let g;
    if (mirror === 'round')
      g = loft(
        [
          { z: 0, w: 0.052 * s, t: 0.046 * s, e: 2 },
          { z: d * 0.5, w: 0.049 * s, t: 0.043 * s, e: 2 },
          { z: d, w: 0.03 * s, t: 0.026 * s, e: 2 },
        ],
        { sub: 2, n: 20, cap: [0.002, 0.03], cap2: [0.004, 0.8], eps: 0.0012 },
      );
    else {
      const O = [
          [-0.055, 0.012],
          [-0.02, 0.036],
          [0.045, 0.04],
          [0.068, 0.026],
          [0.058, -0.016],
          [0.02, -0.034],
          [-0.04, -0.028],
        ],
        f = [
          [0, 1],
          [d * 0.5, 0.95],
          [d, 0.55],
        ];
      g = rings(
        f.map(([q, k]) => O.map(([x, u]) => [x * k * s, u * k * s, q])),
        { cap: [0.002, 0.03], crease: 28 },
      );
    }
    g.rotateY(yaw);
    return shift(g, mx + 0.01, my0 + 0.012, mz + dz);
  };
  P.add(mk(0.86, 0, 0.024), mm, mc, true);
  P.add(mk(0.78, -0.0035, 0.002), 'metal', 0xe6edf4, true);
}
function fork(
  P,
  { y, z, top, rake, half = 0.062, r = 0.0135, low = 0.021, lowCol = DARK, legs = 0.55, chrome = CHROME },
) {
  const at = (h, x, off = -0.0) => [x, y + h, z - Math.tan(rake) * h + off],
    H = top - y;
  P.add(tube([at(H * 0.35, half), at(H, half)], r, { seg: 12 }), 'metal', chrome, true);
  P.add(
    tube(
      [at(-0.012, half), at(0.03, half), at(H * legs - 0.01, half), at(H * legs, half)],
      [low * 0.9, low * 1.05, low, low * 1.1],
      { seg: 12, sub: 2, cap: [0.3, 0.4] },
    ),
    'metal',
    lowCol,
    true,
  );
  P.add(
    tube([at(H * legs - 0.004, half), at(H * legs + 0.014, half)], low * 1.12, { seg: 12, cap: [0.3, 0.4] }),
    'matte',
    BLACK,
    true,
  );
  P.add(tube([at(H * 0.97, -half - 0.012), at(H * 0.97, half + 0.012)], 0.018, { seg: 10 }), 'metal', DARK);
  P.add(tube([at(H * 0.8, 0), at(H + 0.16, 0)], 0.02, { seg: 10 }), 'metal', DARK);
  P.add(
    tube(
      [
        [-half - 0.02, y, z],
        [half + 0.02, y, z],
      ],
      0.009,
      { seg: 10 },
    ),
    'metal',
    STEEL,
  );
}
function caliper(P, x, y, z, ang, r, c = 0xb8892e) {
  const cy = y + r * sin(ang),
    cz = z + r * cos(ang);
  const g = loft(
    [
      { z: -0.034, w: 0.017, t: 0.014, e: 4 },
      { z: 0, w: 0.021, t: 0.02, e: 4 },
      { z: 0.034, w: 0.017, t: 0.014, e: 4 },
    ],
    { sub: 2, n: 16 },
  );
  g.rotateX(-ang + PI / 2);
  P.add(shift(g, x, cy, cz), 'metal', c);
  for (const s of [-1, 1])
    P.add(disc(0.006, 0.046, x, cy - s * 0.018 * cos(ang), cz + s * 0.018 * sin(ang), 8), 'metal', DARK);
}
// Scooter drive unit: belt case on the left, engine lump, muffler on the right.
function drive(P, { z, R, W, sharp, cover = 0x55595e, muff = 0x2a2c2f, shield = ALU, spring }) {
  const y = R,
    x0 = W + 0.028;
  const g = loft(
    [
      { x: x0 + 0.02, z: z - 0.075, y: y + 0.0, w: 0.022, t: 0.05, e: sharp ? 3.4 : 2.4 },
      { x: x0 + 0.026, z: z, y, w: 0.032, t: 0.083, b: 0.08, e: sharp ? 3.4 : 2.4 },
      { x: x0 + 0.024, z: z + 0.16, y: y + 0.012, w: 0.03, t: 0.062, b: 0.055, e: 3 },
      { x: x0 + 0.026, z: z + 0.33, y: y + 0.02, w: 0.034, t: 0.078, b: 0.074, e: sharp ? 3.4 : 2.4 },
      { x: x0 + 0.02, z: z + 0.42, y: y + 0.025, w: 0.022, t: 0.045, e: 3 },
    ],
    { sub: 5, n: 26, cap: [0.012, 0.7] },
  );
  P.add(g, 'metal', cover);
  const X = hug(g);
  P.add(
    skin({
      top: [
        [z + 0.36, y + 0.062],
        [z + 0.2, y + 0.042],
        [z + 0.02, y + 0.05],
      ],
      bot: [
        [z + 0.36, y - 0.01],
        [z + 0.2, y - 0.012],
        [z + 0.02, y - 0.026],
      ],
      x: X,
      to: 0.005,
    }),
    'matte',
    DARK,
  );
  for (let i = 0; i < 5; i++)
    P.add(
      skin({
        top: [
          [z + 0.31 - i * 0.05, y + 0.042 - i * 0.001],
          [z + 0.295 - i * 0.05, y + 0.042 - i * 0.001],
        ],
        bot: [
          [z + 0.295 - i * 0.05, y + 0.004 - i * 0.002],
          [z + 0.28 - i * 0.05, y + 0.004 - i * 0.002],
        ],
        x: X,
        to: 0.009,
        n: 2,
      }),
      'metal',
      STEEL,
    );
  for (const [a, b] of [
    [0.4, 0.05],
    [0.4, -0.01],
    [0.22, 0.06],
    [0.22, -0.032],
    [-0.055, 0.03],
    [-0.05, -0.04],
    [0.06, -0.066],
  ])
    P.add(disc(0.006, 0.012, X(z + a, y + b) + 0.003, y + b, z + a, 6), 'metal', CHROME);
  P.add(
    loft(
      [
        { z: z + 0.15, y: y + 0.0, w: W * 0.6, t: 0.05 },
        { z: z + 0.3, y: y + 0.01, w: 0.08, t: 0.075, e: 3.5 },
        { z: z + 0.48, y: y + 0.02, w: 0.075, t: 0.07, e: 3.5 },
        { z: z + 0.56, y: y + 0.02, w: 0.05, t: 0.05, e: 3 },
      ],
      { sub: 3, n: 20 },
    ),
    'metal',
    0x6f7478,
  ); // engine
  P.add(
    tube(
      [
        [-0.05, y + 0.02, z + 0.33],
        [-0.09, y + 0.02, z + 0.22],
        [-W - 0.028, y + 0.005, z + 0.05],
        [-W - 0.028, y, z - 0.012],
      ],
      [0.024, 0.022, 0.018, 0.02],
      { seg: 10 },
    ),
    'metal',
    DARK,
  ); // right arm
  for (let i = 0; i < 5; i++)
    P.add(
      loft(
        [
          { x: -0.072, z: z + 0.33 + i * 0.024, y: y + 0.02, w: 0.026, t: 0.055, e: 4 },
          { x: -0.072, z: z + 0.336 + i * 0.024, y: y + 0.02, w: 0.026, t: 0.055, e: 4 },
        ],
        { sub: 1, n: 14, cap: [0.001, 0.02] },
      ),
      'metal',
      STEEL,
    );
  // exhaust
  const mx = -(W + 0.085);
  P.add(
    tube(
      [
        [-0.05, y - 0.05, z + 0.45],
        [-0.075, y - 0.1, z + 0.4],
        [mx + 0.02, y - 0.1, z + 0.28],
        [mx, y - 0.06, z + 0.16],
      ],
      0.0135,
      { seg: 10, sub: 5 },
    ),
    'metal',
    0x8d7d6c,
  );
  const mg = loft(
    [
      { x: mx, z: z + 0.19, y: y - 0.055, w: 0.02, t: 0.022 },
      { x: mx, z: z + 0.13, y: y - 0.035, w: 0.04, t: 0.05, e: sharp ? 3 : 2.2 },
      { x: mx, z: z - 0.1, y: y + 0.025, w: 0.046, t: 0.06, e: sharp ? 3 : 2.2 },
      { x: mx, z: z - 0.235, y: y + 0.06, w: 0.04, t: 0.05, e: sharp ? 3 : 2.2 },
      { x: mx, z: z - 0.26, y: y + 0.067, w: 0.03, t: 0.038 },
    ],
    { sub: 4, n: 24 },
  );
  P.add(mg, 'metal', muff);
  const mgx = mg.clone().scale(-1, 1, 1),
    MX = hug(fin(mgx)),
    sh = skin({
      top: [
        [z + 0.1, y + 0.012],
        [z - 0.06, y + 0.058],
        [z - 0.215, y + 0.09],
      ],
      bot: [
        [z + 0.12, y - 0.05],
        [z - 0.06, y - 0.012],
        [z - 0.235, y + 0.035],
      ],
      x: MX,
      to: 0.009,
      e: 3,
    });
  sh.scale(-1, 1, 1);
  P.add(fin(sh), 'metal', shield);
  for (let i = 0; i < 3; i++) {
    const s = skin({
      top: [
        [z + 0.03 - i * 0.07, y + 0.015 + i * 0.02],
        [z - 0.01 - i * 0.07, y + 0.028 + i * 0.02],
      ],
      bot: [
        [z + 0.03 - i * 0.07, y + 0.005 + i * 0.02],
        [z - 0.01 - i * 0.07, y + 0.018 + i * 0.02],
      ],
      x: MX,
      to: 0.0115,
      n: 4,
    });
    s.scale(-1, 1, 1);
    P.add(fin(s), 'matte', BLACK);
  }
  P.add(
    tube(
      [
        [mx, y + 0.072, z - 0.262],
        [mx, y + 0.08, z - 0.285],
      ],
      0.014,
      { seg: 12, cap: [0.1, 0.3] },
    ),
    'metal',
    CHROME,
  );
  P.add(
    tube(
      [
        [mx, y + 0.0795, z - 0.283],
        [mx, y + 0.081, z - 0.288],
      ],
      0.01,
      { seg: 10, cap: [0.1, 0.1] },
    ),
    'matte',
    0x050505,
  );
  // air box and shock
  P.add(
    loft(
      [
        { x: x0 + 0.012, z: z - 0.05, y: y + 0.135, w: 0.026, t: 0.03, e: 3.5 },
        { x: x0 + 0.012, z: z + 0.06, y: y + 0.125, w: 0.036, t: 0.046, e: 3.5 },
        { x: x0 + 0.012, z: z + 0.2, y: y + 0.115, w: 0.032, t: 0.038, e: 3.5 },
      ],
      { sub: 3, n: 18, cap: [0.01, 0.4] },
    ),
    'matte',
    DARK,
  );
  P.add(guard(y, z, R + 0.024, 40, 128, W * 0.95, 0.02), 'matte', DARK);
}
function stand(P, x, y, z) {
  P.add(
    tube(
      [
        [x, y, z],
        [x + 0.035, y - 0.07, z - 0.05],
        [x + 0.05, y - 0.075, z - 0.17],
        [x + 0.052, y - 0.07, z - 0.21],
      ],
      [0.011, 0.009, 0.009, 0.013],
      { seg: 8 },
    ),
    'metal',
    DARK,
  );
  P.add(disc(0.013, 0.05, x, y, z, 10), 'metal', STEEL);
}
function plate(P, y, z, tail) {
  // hanger with number plate and reflector
  P.add(
    loft(
      [
        { z: z + 0.11, y: y + 0.19, w: 0.075, t: 0.02, a: -0.4 },
        { z: z + 0.05, y: y + 0.13, w: 0.07, t: 0.014, a: -0.9 },
        { z: z + 0.02, y: y + 0.05, w: 0.078, t: 0.008, a: -1.3 },
        { z: z + 0.002, y: y - 0.06, w: 0.078, t: 0.006, a: -1.4 },
        { z: z - 0.012, y: y - 0.13, w: 0.062, t: 0.005, a: -1.4 },
      ],
      { sub: 4, n: 20 },
    ),
    'matte',
    DARK,
  );
  const g = loft(
    [
      { z: -0.002, w: 0.1, t: 0.075, e: 9 },
      { z: 0.002, w: 0.1, t: 0.075, e: 9 },
    ],
    { sub: 1, n: 28, cap: [0.001, 0.02] },
  );
  g.rotateX(0.17);
  P.add(shift(g, 0, y, z - 0.006), 'matte', 0xd8dad8);
  P.add(quad(0.188, 0.138, 'plate', -0.17 * -1 * -1, 0, y, z - 0.0105), 'decal');
  const r = loft(
    [
      { z: 0, w: 0.03, t: 0.012, e: 3 },
      { z: -0.006, w: 0.028, t: 0.01, e: 3 },
    ],
    { sub: 1, n: 14 },
  );
  r.rotateX(0.17);
  P.add(shift(r, 0, y - 0.1, z - 0.014), 'lens', 0xc4161c);
}
function indicator(P, x, y, z, both = true) {
  P.add(
    tube(
      [
        [x - 0.035, y, z],
        [x, y, z],
      ],
      0.006,
      { seg: 6 },
    ),
    'matte',
    DARK,
    both,
  );
  P.add(
    loft(
      [
        { x: x + 0.008, z: z + 0.022, y, w: 0.013, t: 0.01 },
        { x: x + 0.01, z, y, w: 0.02, t: 0.017 },
        { x: x + 0.008, z: z - 0.024, y, w: 0.012, t: 0.009 },
      ],
      { sub: 3, n: 14, cap: [0.006, 0.8], eps: 0.001, crease: 60 },
    ),
    'lens',
    AMBER,
    both,
  );
}

// Frame of a model: pivot at the steering head, axles, wheels.
function chassis(o) {
  const group = new THREE.Group(),
    pivot = new THREE.Group();
  group.name = o.name;
  pivot.position.set(0, o.head[0], o.head[1]);
  pivot.rotation.x = -o.rake;
  group.add(pivot);
  pivot.updateMatrixWorld(true);
  const inv = pivot.matrixWorld.clone().invert(),
    F = new Parts(),
    S = new Parts();
  return {
    group,
    pivot,
    F,
    S,
    finish(front, rear, extra) {
      S.done(group);
      F.done(pivot, inv);
      front.position.set(0, o.fy, o.fz).applyMatrix4(inv);
      pivot.add(front);
      rear.position.set(0, o.ry, o.rz);
      group.add(rear);
      const s = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
      return {
        group,
        wheels: [
          { node: front, radius: o.fy, steer: true },
          { node: rear, radius: o.ry, steer: false },
        ],
        steerNodes: [pivot],
        size: { w: s.x, l: s.z, h: s.y },
        name: o.name,
        ...extra,
      };
    },
  };
}

// ------------------------------------------------------------------ Clang 125: faceted sporty scooter
export function makeSport(o = {}) {
  const main = o.color ?? 0xf3efe6,
    acc = o.accent ?? 0xf0583e,
    FZ = 0.655,
    RZ = -0.655,
    R = 0.28,
    rake = rad(26);
  const tail = lamp(0x9c0f14, 0xff1a12, 0.35),
    head = lamp(0xeef5fb, 0xeaf3ff, 0.45);
  const c = chassis({ name: 'Clang 125', head: [0.85, 0.35], rake, fy: R, fz: FZ, ry: R, rz: RZ }),
    { S, F } = c;
  // front apron, stations by height
  const ap = loft(
    [
      [0.27, 0.3, 0.29, 0.05, 0.12, 0.245, 0.128, 0.195, 0.08, 0.19],
      [0.44, 0.355, 0.345, 0.065, 0.168, 0.3, 0.186, 0.215, 0.12, 0.222],
      [0.555, 0.4, 0.385, 0.08, 0.192, 0.335, 0.214, 0.228, 0.135, 0.24],
      [0.62, 0.525, 0.5, 0.09, 0.202, 0.36, 0.224, 0.238, 0.14, 0.25],
      [0.735, 0.585, 0.54, 0.078, 0.196, 0.39, 0.222, 0.25, 0.14, 0.262],
      [0.8, 0.575, 0.53, 0.072, 0.18, 0.385, 0.208, 0.255, 0.13, 0.262],
      [0.9, 0.46, 0.44, 0.06, 0.135, 0.34, 0.16, 0.255, 0.1, 0.258],
      [0.95, 0.39, 0.375, 0.05, 0.095, 0.32, 0.115, 0.255, 0.08, 0.255],
    ].map(([y, z0, z1, x1, x2, z2, x3, z3, x4, z4]) => ({
      y,
      a: PI / 2,
      p: [
        [0, z0],
        [x1, z1],
        [x2, z2],
        [x3, z3],
        [x4, z4],
        [0, z4],
      ],
    })),
    { eps: 0.0007, sub: 5, crease: 30 },
  );
  S.add(ap, 'paint', main);
  const AX = hug(ap),
    both = true;
  S.add(
    skin({
      hard: true,
      n: 24,
      top: [
        [0.44, 0.712],
        [0.36, 0.735],
        [0.262, 0.72],
      ],
      bot: [
        [0.4, 0.655],
        [0.29, 0.47],
        [0.236, 0.4],
      ],
      x: AX,
      to: 0.007,
    }),
    'paint',
    acc,
    both,
  ); // coral flank
  S.add(
    skin({
      hard: true,
      n: 12,
      top: [
        [0.385, 0.7],
        [0.29, 0.705],
      ],
      bot: [
        [0.36, 0.62],
        [0.275, 0.6],
      ],
      x: AX,
      to: 0.0105,
    }),
    'matte',
    DARK,
    both,
  ); // vent
  for (let i = 0; i < 3; i++)
    S.add(
      skin({
        n: 6,
        top: [
          [0.372 - i * 0.007, 0.686 - i * 0.024],
          [0.297 - i * 0.004, 0.688 - i * 0.028],
        ],
        bot: [
          [0.37 - i * 0.007, 0.679 - i * 0.024],
          [0.296 - i * 0.004, 0.681 - i * 0.028],
        ],
        x: AX,
        to: 0.014,
      }),
      'paint',
      acc,
      both,
    );
  S.add(
    skin({
      hard: true,
      n: 20,
      top: [
        [0.548, 0.802],
        [0.47, 0.828],
        [0.345, 0.865],
      ],
      bot: [
        [0.545, 0.765],
        [0.46, 0.782],
        [0.335, 0.842],
      ],
      x: AX,
      to: 0.006,
    }),
    'lens',
    0x12161b,
    both,
  ); // lamp surround
  S.add(
    skin({
      n: 16,
      top: [
        [0.527, 0.799],
        [0.46, 0.82],
        [0.36, 0.853],
      ],
      bot: [
        [0.522, 0.784],
        [0.455, 0.799],
        [0.353, 0.845],
      ],
      x: AX,
      to: 0.0115,
    }),
    head,
    0,
    both,
  ); // LED blade
  S.add(
    skin({
      n: 8,
      top: [
        [0.525, 0.777],
        [0.475, 0.787],
      ],
      bot: [
        [0.522, 0.768],
        [0.47, 0.776],
      ],
      x: AX,
      to: 0.0105,
    }),
    head,
    0,
    both,
  );
  S.add(
    skin({
      n: 10,
      top: [
        [0.5, 0.738],
        [0.4, 0.762],
      ],
      bot: [
        [0.485, 0.722],
        [0.395, 0.75],
      ],
      x: AX,
      to: 0.01,
    }),
    'lens',
    AMBER,
    both,
  );
  S.add(
    swap(
      skin({
        hard: true,
        n: 8,
        top: [
          [-0.026, 0.915],
          [0, 0.922],
          [0.026, 0.915],
        ],
        bot: [
          [-0.05, 0.8],
          [0, 0.775],
          [0.05, 0.8],
        ],
        x: hug(swap(ap.clone())),
        to: 0.007,
      }),
    ),
    'lens',
    0x12161b,
  ); // nose panel
  // inner leg panel, glovebox, hook
  S.add(
    loft(
      [
        { y: 0.36, z: 0.222, a: PI / 2, w: 0.1, t: 0.02, e: 4 },
        { y: 0.55, z: 0.235, a: PI / 2, w: 0.15, t: 0.022, e: 4 },
        { y: 0.74, z: 0.246, a: PI / 2, w: 0.17, t: 0.022, e: 4 },
        { y: 0.88, z: 0.248, a: PI / 2, w: 0.11, t: 0.02, e: 4 },
      ],
      { sub: 4, n: 24 },
    ),
    'matte',
    GREY,
  );
  S.add(
    loft(
      [
        { y: 0.66, z: 0.224, a: PI / 2, w: 0.05, t: 0.008, e: 5 },
        { y: 0.79, z: 0.23, a: PI / 2, w: 0.06, t: 0.008, e: 5 },
      ],
      { sub: 2, n: 20 },
    ),
    'matte',
    DARK,
    false,
  );
  S.add(
    tube(
      [
        [0, 0.62, 0.232],
        [0, 0.6, 0.2],
        [0, 0.585, 0.195],
        [0, 0.59, 0.18],
      ],
      0.006,
      { seg: 6 },
    ),
    'metal',
    STEEL,
  );
  S.add(
    shift(
      turn(
        [
          [0, 0],
          [0.014, 0],
          [0.014, 0.008],
          [0, 0.008],
        ],
        0,
        0,
        0,
        14,
      ).rotateY(PI / 2),
      0.1,
      0.8,
      0.226,
    ),
    'metal',
    CHROME,
  );
  // floor
  const fl = loft(
    [
      [0.3, 0.12],
      [0.2, 0.155],
      [0.02, 0.165],
      [-0.12, 0.13],
    ].map(([z, w]) => ({
      z,
      p: [
        [0, 0.335],
        [w - 0.02, 0.335],
        [w, 0.318],
        [w - 0.012, 0.275],
        [w - 0.05, 0.235],
        [0, 0.23],
      ],
    })),
    { sub: 4, crease: 22 },
  );
  S.add(fl, 'paint', main);
  S.add(
    loft(
      [
        { z: 0.23, y: 0.337, w: 0.11, t: 0.006, e: 7 },
        { z: 0.05, y: 0.337, w: 0.14, t: 0.006, e: 7 },
        { z: -0.03, y: 0.337, w: 0.135, t: 0.006, e: 7 },
      ],
      { sub: 3, n: 28 },
    ),
    'matte',
    DARK,
  );
  for (let i = 0; i < 6; i++)
    S.add(
      loft(
        [
          { x: 0.08, z: 0.2 - i * 0.038, y: 0.344, w: 0.042 + i * 0.002, t: 0.003, e: 5 },
          { x: 0.08, z: 0.188 - i * 0.038, y: 0.344, w: 0.042 + i * 0.002, t: 0.003, e: 5 },
        ],
        { sub: 1, n: 12, cap: [0.001, 0.02] },
      ),
      'matte',
      0x2c2e31,
      both,
    );
  const FX = hug(fl);
  S.add(
    skin({
      n: 14,
      top: [
        [0.25, 0.318],
        [0.05, 0.318],
        [-0.1, 0.32],
      ],
      bot: [
        [0.22, 0.285],
        [0.05, 0.28],
        [-0.1, 0.29],
      ],
      x: FX,
      to: 0.005,
    }),
    'paint',
    acc,
    both,
  );
  S.add(
    loft(
      [
        { z: 0.24, y: 0.23, w: 0.07, t: 0.03 },
        { z: 0.05, y: 0.215, w: 0.095, t: 0.04, e: 3 },
        { z: -0.15, y: 0.25, w: 0.085, t: 0.06, e: 3 },
      ],
      { sub: 3, n: 18 },
    ),
    'matte',
    DARK,
  );
  // rear body
  const rb = loft(
    [
      [-0.03, 0.655, 0.085, 0.125, 0.59, 0.135, 0.45, 0.1, 0.3],
      [-0.2, 0.7, 0.1, 0.16, 0.635, 0.152, 0.49, 0.11, 0.385],
      [-0.42, 0.745, 0.115, 0.172, 0.69, 0.152, 0.575, 0.11, 0.5],
      [-0.68, 0.8, 0.095, 0.135, 0.762, 0.115, 0.685, 0.07, 0.635],
      [-0.93, 0.85, 0.045, 0.066, 0.832, 0.055, 0.79, 0.03, 0.768],
    ].map(([z, y0, x1, x2, y2, x3, y3, x4, y4]) => ({
      z,
      p: [
        [0, y0],
        [x1, y0],
        [x2, y2],
        [x3, y3],
        [x4, y4],
        [0, y4],
      ],
    })),
    { eps: 0.0007, sub: 6, crease: 22, cap: [0.02, 0.3] },
  );
  S.add(rb, 'paint', main);
  const X = hug(rb);
  S.add(
    skin({
      hard: true,
      n: 30,
      top: [
        [-0.08, 0.6],
        [-0.36, 0.652],
        [-0.78, 0.775],
      ],
      bot: [
        [-0.12, 0.47],
        [-0.36, 0.565],
        [-0.7, 0.735],
      ],
      x: X,
      to: 0.007,
    }),
    'paint',
    acc,
    both,
  );
  S.add(
    skin({
      hard: true,
      n: 20,
      top: [
        [-0.06, 0.43],
        [-0.3, 0.505],
        [-0.52, 0.575],
      ],
      bot: [
        [-0.06, 0.325],
        [-0.25, 0.425],
        [-0.46, 0.528],
      ],
      x: X,
      to: 0.006,
    }),
    'matte',
    DARK,
    both,
  );
  badge(S, (z, y) => X(z, y) + 0.009, -0.3, 0.592, 0.15, 0.028, 'naga', 0.27);
  S.add(
    loft(
      [
        { z: -0.1, y: 0.4, w: 0.075, t: 0.07 },
        { z: -0.28, y: 0.44, w: 0.08, t: 0.07 },
        { z: -0.45, y: 0.53, w: 0.07, t: 0.05 },
        { z: -0.8, y: 0.7, w: 0.05, t: 0.05 },
      ],
      { sub: 3, n: 16 },
    ),
    'matte',
    BLACK,
  ); // inner frame
  // stepped seat: base, rider pad, passenger pad, piping
  S.add(
    loft(
      [
        { z: 0.0, y: 0.672, w: 0.07, t: 0.03, e: 3 },
        { z: -0.12, y: 0.7, w: 0.115, t: 0.035, e: 3 },
        { z: -0.4, y: 0.75, w: 0.135, t: 0.035, e: 3 },
        { z: -0.72, y: 0.82, w: 0.09, t: 0.03, e: 3 },
      ],
      { sub: 5, n: 24 },
    ),
    'matte',
    BLACK,
  );
  S.add(
    loft(
      [
        { z: 0.015, y: 0.69, w: 0.05, t: 0.025, e: 2.8 },
        { z: -0.08, y: 0.715, w: 0.105, t: 0.04, e: 2.8 },
        { z: -0.22, y: 0.73, w: 0.14, t: 0.043, e: 3 },
        { z: -0.36, y: 0.75, w: 0.145, t: 0.046, b: 0.05, e: 3 },
        { z: -0.43, y: 0.775, w: 0.13, t: 0.06, e: 3 },
      ],
      { sub: 6, n: 28, cap: [0.02, 0.7] },
    ),
    'matte',
    0x24262a,
  );
  S.add(
    loft(
      [
        { z: -0.4, y: 0.785, w: 0.11, t: 0.045, e: 3 },
        { z: -0.47, y: 0.805, w: 0.128, t: 0.058, b: 0.05, e: 3 },
        { z: -0.62, y: 0.828, w: 0.112, t: 0.052, e: 3 },
        { z: -0.76, y: 0.85, w: 0.07, t: 0.035, e: 3 },
      ],
      { sub: 6, n: 28, cap: [0.02, 0.7] },
    ),
    'matte',
    0x2f3237,
  );
  S.add(
    tube(
      [
        [0.128, 0.795, -0.41],
        [0.139, 0.78, -0.33],
        [0.138, 0.762, -0.2],
        [0.1, 0.745, -0.08],
      ],
      0.0028,
      { seg: 5 },
    ),
    'matte',
    acc,
    both,
  );
  // grab rail, tail lamp, plate
  S.add(
    tube(
      [
        [0.09, 0.775, -0.62],
        [0.115, 0.815, -0.72],
        [0.09, 0.87, -0.86],
        [0, 0.885, -0.9],
        [-0.09, 0.87, -0.86],
        [-0.115, 0.815, -0.72],
        [-0.09, 0.775, -0.62],
      ],
      0.0115,
      { seg: 9, flat: 1.4 },
    ),
    'metal',
    DARK,
  );
  S.add(
    skin({
      hard: true,
      n: 14,
      top: [
        [-0.79, 0.815],
        [-0.925, 0.836],
      ],
      bot: [
        [-0.8, 0.794],
        [-0.925, 0.797],
      ],
      x: X,
      to: 0.006,
      e: 4,
    }),
    tail,
    0,
    both,
  );
  S.add(
    loft(
      [
        { z: -0.918, y: 0.817, w: 0.0705, t: 0.021, e: 5 },
        { z: -0.95, y: 0.819, w: 0.062, t: 0.019, e: 5 },
        { z: -0.966, y: 0.82, w: 0.05, t: 0.015, e: 5 },
      ],
      { sub: 2, n: 24, eps: 0.0008 },
    ),
    tail,
  );
  indicator(S, 0.105, 0.745, -0.87);
  plate(S, 0.585, -0.99);
  S.add(
    loft(
      [
        { z: -0.72, y: 0.7, w: 0.06, t: 0.03 },
        { z: -0.86, y: 0.755, w: 0.055, t: 0.03 },
        { z: -0.92, y: 0.775, w: 0.05, t: 0.02 },
      ],
      { sub: 3, n: 16 },
    ),
    'matte',
    DARK,
  );
  drive(S, { z: RZ, R, W: 0.056, sharp: true });
  shock(S, [0.105, 0.625, -0.52], [0.105, 0.335, -0.675], 0xf0583e);
  stand(S, 0.1, 0.22, -0.12);
  // steering assembly
  const cw = loft(
    [
      [0.425, 0.975, 0.03, 0.05, 0.965, 0.05, 0.955, 0.03, 0.945],
      [0.37, 1.01, 0.05, 0.09, 0.985, 0.1, 0.965, 0.06, 0.945],
      [0.29, 1.045, 0.06, 0.115, 1.015, 0.125, 0.985, 0.07, 0.95],
      [0.215, 1.04, 0.055, 0.1, 1.015, 0.1, 0.985, 0.06, 0.955],
    ].map(([z, y0, x1, x2, y2, x3, y3, x4, y4]) => ({
      z,
      p: [
        [0, y0],
        [x1, y0],
        [x2, y2],
        [x3, y3],
        [x4, y4],
        [0, y4],
      ],
    })),
    { sub: 4, crease: 22, eps: 0.0008 },
  );
  F.add(cw, 'paint', main);
  const CX = hug(cw);
  F.add(
    skin({
      hard: true,
      n: 10,
      top: [
        [0.39, 0.985],
        [0.28, 1.022],
      ],
      bot: [
        [0.39, 0.966],
        [0.25, 0.985],
      ],
      x: CX,
      to: 0.007,
    }),
    'paint',
    acc,
    both,
  );
  F.add(
    loft(
      [
        { z: 0.345, y: 1.045, w: 0.045, t: 0.006, e: 3, a: 0.5 },
        { z: 0.325, y: 1.09, w: 0.062, t: 0.004, e: 3, a: 1.1 },
        { z: 0.3, y: 1.125, w: 0.04, t: 0.004, a: 1.1 },
      ],
      { sub: 4, n: 18 },
    ),
    'paint',
    SMOKE,
  ); // fly screen
  {
    const g = loft(
      [
        { z: 0, w: 0.062, t: 0.034, e: 5 },
        { z: 0.016, w: 0.068, t: 0.04, e: 5 },
      ],
      { sub: 1, n: 24 },
    );
    g.rotateX(0.85 + PI);
    F.add(shift(g, 0, 1.056, 0.252), 'matte', BLACK);
    F.add(quad(0.112, 0.058, 'dash', -0.85, 0, 1.0752, 0.235), 'decal');
  }
  controls(F, { y: 1.0, z: 0.275, half: 0.335, sweep: 0.05 });
  fork(F, { y: R, z: FZ, top: 0.8, rake, low: 0.02, lowCol: 0x2c2e31, half: 0.066 });
  F.add(guard(R, FZ, R + 0.022, 28, 168, 0.064, 0.03), 'paint', main);
  F.add(guard(R, FZ, R + 0.029, 62, 118, 0.035, 0.008, { taper: 0.3 }), 'paint', acc);
  F.add(
    skin({
      hard: true,
      n: 8,
      top: [
        [0.65, 0.47],
        [0.56, 0.52],
      ],
      bot: [
        [0.655, 0.41],
        [0.585, 0.42],
      ],
      x: 0.066,
      to: 0.024,
      ti: 0.012,
    }),
    'matte',
    DARK,
    both,
  );
  caliper(F, -0.049, R, FZ, rad(150), 0.1);
  F.add(
    tube(
      [
        [-0.06, 0.345, 0.565],
        [-0.088, 0.45, 0.56],
        [-0.07, 0.6, 0.5],
      ],
      0.004,
      { seg: 5 },
    ),
    'matte',
    BLACK,
  );
  const w = { R, Rr: 0.182, rim: 0x2b2d31, spokes: 5, split: 0.26, twist: 0.12, sw: 0.009 };
  return c.finish(wheel({ ...w, W: 0.046, disc: -0.049, discR: 0.11 }), wheel({ ...w, W: 0.054, drum: -0.045 }), {
    tail,
    head,
    eye: [0, 1.5, -0.12],
    rider: { seatY: 0.77, seatZ: -0.26, gripY: 1.0, gripZ: 0.23, gripHalf: 0.278, footY: 0.345, footZ: 0.1 },
  });
}

// ------------------------------------------------------------------ Ah Kok 110: step-through commuter
export function makeCub(o = {}) {
  const main = o.color ?? 0x6a0f1e,
    cream = o.accent ?? 0xf1e3c4,
    FZ = 0.62,
    RZ = -0.62,
    R = 0.29,
    rake = rad(27),
    both = true;
  const tail = lamp(0x9c0f14, 0xff1a12, 0.35),
    head = lamp(0xc9d0d2, 0xfff0d0, 0.1);
  const c = chassis({ name: 'Ah Kok 110', head: [0.84, 0.315], rake, fy: R, fz: FZ, ry: R, rz: RZ }),
    { S, F } = c;
  // spine and rear body in one flowing loft
  const bd = loft(
    [
      { z: 0.365, y: 0.8, w: 0.045, t: 0.05, b: 0.07 },
      { z: 0.3, y: 0.74, w: 0.058, t: 0.1, b: 0.09 },
      { z: 0.19, y: 0.625, w: 0.062, t: 0.09, b: 0.08 },
      { z: 0.06, y: 0.525, w: 0.066, t: 0.07, b: 0.06 },
      { z: -0.06, y: 0.52, w: 0.08, t: 0.09, b: 0.07 },
      { z: -0.18, y: 0.57, w: 0.108, t: 0.12, b: 0.1 },
      { z: -0.4, y: 0.635, w: 0.125, t: 0.085, b: 0.095 },
      { z: -0.68, y: 0.69, w: 0.1, t: 0.05, b: 0.065 },
      { z: -0.9, y: 0.73, w: 0.055, t: 0.03, b: 0.04 },
    ],
    { eps: 0.0012, sub: 6, n: 24, cap: [0.02, 0.7] },
  );
  S.add(bd, 'paint', main);
  const X = hug(bd);
  S.add(
    skin({
      n: 26,
      top: [
        [-0.125, 0.6],
        [-0.2, 0.648],
        [-0.38, 0.672],
        [-0.52, 0.69],
      ],
      bot: [
        [-0.13, 0.535],
        [-0.2, 0.505],
        [-0.36, 0.567],
        [-0.5, 0.65],
      ],
      x: X,
      to: 0.013,
      ti: 0.012,
      e: 3,
    }),
    'paint',
    cream,
    both,
  );
  badge(S, (z, y) => X(z, y) + 0.0135, -0.31, 0.621, 0.13, 0.026, 'apsara', 0.12);
  S.add(
    skin({
      n: 20,
      top: [
        [-0.55, 0.708],
        [-0.7, 0.722],
        [-0.86, 0.742],
      ],
      bot: [
        [-0.55, 0.7],
        [-0.7, 0.715],
        [-0.86, 0.737],
      ],
      x: X,
      to: 0.005,
    }),
    'metal',
    CHROME,
    both,
  );
  // leg shields: painted outside, cream inside
  const ls = [
    [0.29, 0.235, 0.155, -0.075],
    [0.4, 0.262, 0.2, -0.1],
    [0.56, 0.315, 0.212, -0.105],
    [0.7, 0.365, 0.19, -0.09],
    [0.8, 0.395, 0.135, -0.06],
    [0.895, 0.405, 0.085, -0.04],
  ];
  S.add(
    loft(
      ls.map(([y, z, w, k]) => ({ y, z, a: PI / 2 - 0.3, w, t: 0.007, c: k })),
      { eps: 0.0011, shell: true, n: 32, sub: 5 },
    ),
    'paint',
    main,
  );
  S.add(
    loft(
      ls.map(([y, z, w, k]) => ({ y: y + 0.004, z: z - 0.013, a: PI / 2 - 0.3, w: w * 0.965, t: 0.006, c: k })),
      { shell: true, n: 32, sub: 4 },
    ),
    'paint',
    cream,
  );
  S.add(
    tube(
      ls.map(([y, z, w, k]) => [w, y + k * sin(0.3) + 0.0, z + k * cos(0.3)]),
      0.0065,
      { seg: 7 },
    ),
    'metal',
    CHROME,
    both,
  );
  S.add(
    loft(
      [
        { y: 0.46, z: 0.287, a: PI / 2 - 0.3, w: 0.04, t: 0.012, e: 4 },
        { y: 0.6, z: 0.334, a: PI / 2 - 0.3, w: 0.05, t: 0.012, e: 4 },
      ],
      { sub: 3, n: 20 },
    ),
    'matte',
    DARK,
  );
  for (let i = 0; i < 5; i++)
    S.add(
      tube(
        [
          [-0.034, 0.485 + i * 0.025, 0.309 + i * 0.0082],
          [0, 0.485 + i * 0.025, 0.312 + i * 0.0082],
          [0.034, 0.485 + i * 0.025, 0.309 + i * 0.0082],
        ],
        0.003,
        { seg: 5, sub: 2 },
      ),
      'metal',
      CHROME,
    );
  indicator(S, 0.165, 0.72, 0.345);
  S.add(
    tube(
      [
        [0.08, 0.725, 0.36],
        [0.14, 0.72, 0.345],
      ],
      0.007,
      { seg: 6 },
    ),
    'metal',
    CHROME,
    both,
  );
  // engine
  const ez = -0.05,
    ey = 0.3;
  S.add(
    loft(
      [
        { z: ez - 0.15, y: ey + 0.01, w: 0.06, t: 0.05, e: 3.5 },
        { z: ez - 0.1, y: ey + 0.01, w: 0.085, t: 0.085, b: 0.08, e: 3.5 },
        { z: ez + 0.04, y: ey, w: 0.085, t: 0.085, b: 0.085, e: 3.5 },
        { z: ez + 0.1, y: ey, w: 0.062, t: 0.06, e: 3.5 },
      ],
      { sub: 4, n: 24, cap: [0.01, 0.4] },
    ),
    'metal',
    ALU,
  );
  const cover = (s, r, x, y, z, col) => {
    S.add(
      turn(
        [
          [0, 0],
          [r, 0],
          [r, 0.012],
          [r * 0.9, 0.024],
          [r * 0.55, 0.03],
          [r * 0.5, 0.026],
          [0, 0.026],
        ].map(([a, b]) => [a, b * s]),
        x * s,
        y,
        z,
        20,
      ),
      'metal',
      col,
    );
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 2 * PI + 0.3;
      S.add(disc(0.0055, 0.012, s * (x + 0.02), y + r * 0.93 * cos(a), z + r * 0.93 * sin(a), 6), 'metal', CHROME);
    }
  };
  cover(1, 0.078, 0.082, ey, ez + 0.02, 0xd0d3d6);
  cover(-1, 0.086, 0.082, ey, ez + 0.01, 0xd0d3d6);
  cover(1, 0.045, 0.078, ey + 0.01, ez - 0.1, STEEL);
  S.add(
    tube(
      [
        [0, ey + 0.005, ez + 0.08],
        [0, ey + 0.02, ez + 0.24],
      ],
      0.043,
      { seg: 16, cap: [0.1, 0.1] },
    ),
    'metal',
    STEEL,
  );
  for (let i = 0; i < 6; i++)
    S.add(
      loft(
        [
          { z: ez + 0.098 + i * 0.018, y: ey + 0.008 + i * 0.0012, w: 0.07, t: 0.064, e: 4 },
          { z: ez + 0.104 + i * 0.018, y: ey + 0.008 + i * 0.0012, w: 0.07, t: 0.064, e: 4 },
        ],
        { sub: 1, n: 16, cap: [0, 0] },
      ),
      'metal',
      i % 2 ? ALU : 0xa3a8ad,
    );
  S.add(
    loft(
      [
        { z: ez + 0.205, y: ey + 0.018, w: 0.066, t: 0.06, e: 3.5 },
        { z: ez + 0.245, y: ey + 0.021, w: 0.06, t: 0.056, e: 3.5 },
        { z: ez + 0.26, y: ey + 0.022, w: 0.045, t: 0.042 },
      ],
      { sub: 2, n: 22, cap: [0.01, 0.6] },
    ),
    'metal',
    ALU,
  );
  S.add(
    turn(
      [
        [0, 0],
        [0.03, 0],
        [0.03, 0.008],
        [0.022, 0.014],
        [0, 0.014],
      ],
      0.062,
      ey + 0.02,
      ez + 0.235,
      18,
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [0, ey + 0.07, ez + 0.21],
        [0, ey + 0.12, ez + 0.2],
        [0, ey + 0.15, ez + 0.12],
      ],
      0.016,
      { seg: 10 },
    ),
    'metal',
    DARK,
  );
  S.add(
    loft(
      [
        { z: ez + 0.15, y: ey + 0.15, w: 0.03, t: 0.03 },
        { z: ez + 0.04, y: ey + 0.152, w: 0.036, t: 0.036, e: 3 },
      ],
      { sub: 2, n: 14 },
    ),
    'metal',
    STEEL,
  );
  S.add(
    tube(
      [
        [-0.03, ey + 0.02, ez + 0.25],
        [-0.045, ey + 0.09, ez + 0.24],
        [-0.03, ey + 0.16, ez + 0.18],
      ],
      0.0035,
      { seg: 5 },
    ),
    'matte',
    BLACK,
  );
  for (const x of [-0.05, 0.05])
    S.add(
      tube(
        [
          [x * 0.8, 0.5, -0.02],
          [x, 0.42, -0.13],
          [x, 0.33, -0.2],
        ],
        0.014,
        { seg: 8 },
      ),
      'metal',
      DARK,
    );
  // chrome exhaust, right side
  S.add(
    tube(
      [
        [-0.02, ey - 0.04, ez + 0.235],
        [-0.05, ey - 0.1, ez + 0.21],
        [-0.1, ey - 0.135, ez + 0.08],
        [-0.125, ey - 0.135, ez - 0.15],
        [-0.13, 0.185, -0.33],
      ],
      0.0135,
      { seg: 10, sub: 6 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [-0.13, 0.183, -0.31],
        [-0.131, 0.19, -0.37],
        [-0.134, 0.215, -0.55],
        [-0.137, 0.245, -0.8],
        [-0.137, 0.249, -0.83],
      ],
      [0.015, 0.036, 0.042, 0.038, 0.026],
      { seg: 20, sub: 5, cap: [0.3, 0.3] },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [-0.137, 0.249, -0.835],
        [-0.137, 0.253, -0.87],
      ],
      0.013,
      { seg: 12, cap: [0.1, 0.1] },
    ),
    'metal',
    STEEL,
  );
  S.add(
    tube(
      [
        [-0.137, 0.2528, -0.868],
        [-0.137, 0.2535, -0.8735],
      ],
      0.0095,
      { seg: 10, cap: [0.1, 0.1] },
    ),
    'matte',
    0x050505,
  );
  S.add(
    tube(
      [
        [-0.105, 0.3, -0.6],
        [-0.132, 0.235, -0.6],
      ],
      0.009,
      { seg: 6 },
    ),
    'metal',
    DARK,
  );
  S.add(
    tube(
      [
        [-0.177, 0.205, -0.4],
        [-0.182, 0.222, -0.55],
        [-0.178, 0.24, -0.68],
      ],
      [0.005, 0.016, 0.005],
      { seg: 8, sub: 5, flat: 0.35 },
    ),
    'metal',
    STEEL,
  );
  // swingarm, chain case, shocks
  S.add(
    tube(
      [
        [0.074, 0.335, -0.19],
        [0.08, 0.315, -0.4],
        [0.08, R, RZ - 0.02],
      ],
      0.015,
      { seg: 8, flat: 1.3 },
    ),
    'metal',
    DARK,
    both,
  );
  S.add(
    skin({
      n: 26,
      top: [
        [-0.12, 0.365],
        [-0.3, 0.357],
        [-0.5, 0.352],
        [-0.68, 0.33],
      ],
      bot: [
        [-0.13, 0.285],
        [-0.3, 0.262],
        [-0.5, 0.24],
        [-0.67, 0.255],
      ],
      x: 0.098,
      to: 0.017,
      ti: 0.015,
      e: 3,
    }),
    'paint',
    main,
  );
  S.add(
    skin({
      n: 14,
      top: [
        [-0.2, 0.327],
        [-0.55, 0.315],
      ],
      bot: [
        [-0.2, 0.315],
        [-0.55, 0.302],
      ],
      x: 0.098,
      to: 0.021,
    }),
    'metal',
    CHROME,
  );
  S.add(
    turn(
      [
        [0, 0],
        [0.02, 0],
        [0.018, 0.012],
        [0, 0.014],
      ],
      0.095,
      R,
      RZ,
      6,
    ),
    'metal',
    CHROME,
    both,
  );
  shock(S, [0.118, 0.655, -0.47], [0.118, 0.325, -0.635], CHROME, 0.022, both);
  S.add(
    tube(
      [
        [0.09, 0.655, -0.47],
        [0.13, 0.655, -0.47],
      ],
      0.011,
      { seg: 8 },
    ),
    'metal',
    CHROME,
    both,
  );
  S.add(guard(R, RZ, R + 0.035, 38, 158, 0.062, 0.04), 'paint', main);
  S.add(
    loft(
      [
        { z: -0.45, y: 0.575, w: 0.05, t: 0.04 },
        { z: -0.65, y: 0.64, w: 0.055, t: 0.03 },
        { z: -0.8, y: 0.665, w: 0.05, t: 0.035 },
      ],
      { sub: 3, n: 16 },
    ),
    'paint',
    main,
  );
  // seat
  S.add(
    loft(
      [
        { z: -0.1, y: 0.69, w: 0.075, t: 0.02, e: 4 },
        { z: -0.25, y: 0.702, w: 0.12, t: 0.025, e: 4 },
        { z: -0.55, y: 0.73, w: 0.128, t: 0.022, e: 4 },
        { z: -0.79, y: 0.757, w: 0.1, t: 0.018, e: 4 },
      ],
      { sub: 5, n: 28 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    loft(
      [
        { z: -0.095, y: 0.71, w: 0.07, t: 0.035, b: 0.02, e: 3 },
        { z: -0.2, y: 0.727, w: 0.118, t: 0.047, b: 0.02, e: 3.2 },
        { z: -0.4, y: 0.74, w: 0.136, t: 0.046, b: 0.02, e: 3.4 },
        { z: -0.6, y: 0.757, w: 0.134, t: 0.046, b: 0.02, e: 3.4 },
        { z: -0.8, y: 0.775, w: 0.105, t: 0.036, b: 0.02, e: 3 },
      ],
      { sub: 7, n: 32, cap: [0.016, 0.5] },
    ),
    'matte',
    0x231c1b,
  );
  for (let i = 0; i < 7; i++) {
    const z = -0.27 - i * 0.07,
      y = 0.7775 + i * 0.07 * 0.083;
    S.add(
      tube(
        [
          [-0.105, y - 0.0125, z],
          [-0.05, y - 0.0015, z],
          [0, y - 0.0005, z],
          [0.05, y - 0.0015, z],
          [0.105, y - 0.0125, z],
        ],
        0.0032,
        { seg: 5, sub: 3 },
      ),
      'matte',
      0x3a2e2b,
    );
  }
  S.add(
    tube(
      [
        [0.105, 0.715, -0.62],
        [0.12, 0.745, -0.75],
        [0.095, 0.79, -0.86],
        [0, 0.8, -0.89],
        [-0.095, 0.79, -0.86],
        [-0.12, 0.745, -0.75],
        [-0.105, 0.715, -0.62],
      ],
      0.0085,
      { seg: 9 },
    ),
    'metal',
    CHROME,
  );
  // front carrier fixed to the head cover
  for (const x of [-0.09, -0.045, 0, 0.045, 0.09])
    S.add(
      tube(
        [
          [x, 0.8 - abs(x) * 0.3, 0.395 - abs(x) * 0.5],
          [x, 0.822, 0.47],
          [x, 0.824, 0.61],
          [x, 0.85, 0.632],
        ],
        0.0048,
        { seg: 6, sub: 5 },
      ),
      'metal',
      CHROME,
    );
  S.add(
    tube(
      [
        [-0.09, 0.83, 0.43],
        [-0.1, 0.828, 0.56],
        [-0.085, 0.85, 0.632],
        [0, 0.85, 0.636],
        [0.085, 0.85, 0.632],
        [0.1, 0.828, 0.56],
        [0.09, 0.83, 0.43],
      ],
      0.006,
      { seg: 7, sub: 5 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [-0.095, 0.818, 0.52],
        [0.095, 0.818, 0.52],
      ],
      0.0045,
      { seg: 6 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [0.045, 0.72, 0.375],
        [0.06, 0.76, 0.45],
        [0.06, 0.82, 0.52],
      ],
      0.0055,
      { seg: 6 },
    ),
    'metal',
    CHROME,
    both,
  );
  // foot controls
  S.add(
    tube(
      [
        [-0.25, 0.255, 0.02],
        [-0.1, 0.225, 0.02],
        [0.1, 0.225, 0.02],
        [0.25, 0.255, 0.02],
      ],
      0.0095,
      { seg: 8 },
    ),
    'metal',
    STEEL,
  );
  S.add(
    tube(
      [
        [0.165, 0.247, 0.02],
        [0.255, 0.262, 0.02],
      ],
      0.018,
      { seg: 12, cap: [0.2, 0.3] },
    ),
    'matte',
    BLACK,
    both,
  );
  S.add(
    tube(
      [
        [0.12, ey - 0.03, ez + 0.02],
        [0.135, ey - 0.03, 0.12],
        [0.135, ey - 0.02, 0.17],
      ],
      0.0065,
      { seg: 6 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [0.115, ey - 0.02, 0.168],
        [0.175, ey - 0.02, 0.168],
      ],
      0.011,
      { seg: 8 },
    ),
    'matte',
    BLACK,
  );
  S.add(
    tube(
      [
        [-0.11, ey - 0.04, -0.02],
        [-0.15, ey - 0.06, 0.09],
        [-0.15, ey - 0.05, 0.14],
      ],
      0.0065,
      { seg: 6 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [-0.13, ey - 0.048, 0.14],
        [-0.19, ey - 0.048, 0.14],
      ],
      0.011,
      { seg: 8, flat: 0.6 },
    ),
    'matte',
    BLACK,
  );
  S.add(
    tube(
      [
        [-0.115, ey, ez - 0.09],
        [-0.14, ey + 0.02, ez - 0.11],
        [-0.145, ey + 0.12, ez - 0.2],
        [-0.17, ey + 0.125, ez - 0.205],
      ],
      0.0075,
      { seg: 7 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    tube(
      [
        [0.08, 0.37, -0.44],
        [0.13, 0.37, -0.44],
        [0.21, 0.385, -0.44],
      ],
      [0.009, 0.009, 0.014],
      { seg: 8 },
    ),
    'matte',
    BLACK,
    both,
  );
  S.add(
    tube(
      [
        [0.08, 0.32, -0.42],
        [0.085, 0.37, -0.44],
      ],
      0.009,
      { seg: 6 },
    ),
    'metal',
    DARK,
    both,
  );
  stand(S, 0.1, 0.235, -0.05);
  // tail
  S.add(
    loft(
      [
        { z: -0.87, y: 0.72, w: 0.055, t: 0.034, e: 3 },
        { z: -0.93, y: 0.72, w: 0.058, t: 0.038, e: 3 },
      ],
      { sub: 2, n: 22 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    loft(
      [
        { z: -0.935, y: 0.72, w: 0.051, t: 0.032, e: 3 },
        { z: -0.965, y: 0.72, w: 0.044, t: 0.026, e: 3 },
      ],
      { sub: 2, n: 22, cap: [0.01, 0.5] },
    ),
    tail,
  );
  indicator(S, 0.12, 0.69, -0.885);
  S.add(
    tube(
      [
        [0.04, 0.69, -0.86],
        [0.09, 0.69, -0.885],
      ],
      0.007,
      { seg: 6 },
    ),
    'matte',
    DARK,
    both,
  );
  plate(S, 0.55, -0.965);
  F.add(
    loft(
      [
        { y: 0.835, z: 0.317, a: PI / 2 - rake, w: 0.032, t: 0.032 },
        { y: 0.89, z: 0.29, a: PI / 2 - rake, w: 0.04, t: 0.04 },
        { y: 0.95, z: 0.29, a: PI / 2 - rake, w: 0.07, t: 0.07 },
      ],
      { sub: 3, n: 24 },
    ),
    'paint',
    main,
  );
  // steering assembly: rounded nacelle with a hexagonal-soft lamp
  F.add(
    loft(
      [
        { z: 0.435, y: 0.985, w: 0.078, t: 0.07, b: 0.07, e: 2.6 },
        { z: 0.39, y: 0.985, w: 0.088, t: 0.078, b: 0.076, e: 2.6 },
        { z: 0.32, y: 0.985, w: 0.092, t: 0.076, b: 0.07, e: 2.8 },
        { z: 0.25, y: 0.985, w: 0.075, t: 0.06, b: 0.05, e: 3 },
      ],
      { sub: 5, n: 32, cap: [0.008, 0.1] },
    ),
    'paint',
    main,
  );
  F.add(
    loft(
      [
        { x: 0, z: 0.315, y: 0.99, w: 0.15, t: 0.026, e: 3 },
        { x: 0, z: 0.27, y: 0.99, w: 0.16, t: 0.028, e: 3 },
      ],
      { sub: 2, n: 24, cap: [0.012, 0.3] },
    ),
    'paint',
    main,
  );
  F.add(
    loft(
      [
        { z: 0.43, y: 0.985, w: 0.083, t: 0.076, e: 2.6 },
        { z: 0.45, y: 0.985, w: 0.08, t: 0.073, e: 2.6 },
      ],
      { sub: 1, n: 32 },
    ),
    'metal',
    CHROME,
  );
  F.add(
    loft(
      [
        { z: 0.452, y: 0.985, w: 0.071, t: 0.064, e: 2.6 },
        { z: 0.46, y: 0.985, w: 0.066, t: 0.059, e: 2.6 },
      ],
      { sub: 1, n: 32, cap: [0.016, 1], eps: 0.001 },
    ),
    head,
  );
  {
    const g = loft(
      [
        { z: 0, w: 0.055, t: 0.036, e: 3 },
        { z: 0.014, w: 0.06, t: 0.041, e: 3 },
      ],
      { sub: 1, n: 26 },
    );
    g.rotateX(1 + PI);
    F.add(shift(g, 0, 1.052, 0.285), 'metal', CHROME);
    F.add(quad(0.085, 0.054, 'dash', -1, 0, 1.0718, 0.2723), 'decal');
  }
  controls(F, { y: 0.99, z: 0.275, half: 0.335, sweep: 0.075, mirror: 'round', mc: CHROME, bar: CHROME });
  fork(F, { y: R, z: FZ, top: 0.84, rake, low: 0.021, lowCol: ALU, half: 0.064 });
  F.add(
    loft(
      [
        { y: 0.66, z: 0.425, a: PI / 2 - rake, w: 0.07, t: 0.032, e: 3 },
        { y: 0.8, z: 0.353, a: PI / 2 - rake, w: 0.075, t: 0.034, e: 3 },
      ],
      { sub: 2, n: 24 },
    ),
    'paint',
    main,
  );
  F.add(guard(R, FZ, R + 0.022, 25, 178, 0.056, 0.045), 'paint', main);
  F.add(
    tube(
      [
        [0.06, R + 0.02, FZ],
        [0.06, 0.42, 0.71],
        [0.053, 0.532, 0.75],
      ],
      0.0045,
      { seg: 6 },
    ),
    'metal',
    CHROME,
    both,
  );
  F.add(
    tube(
      [
        [-0.07, 0.34, 0.6],
        [-0.092, 0.5, 0.53],
        [-0.066, 0.72, 0.41],
      ],
      0.004,
      { seg: 5 },
    ),
    'matte',
    BLACK,
  );
  const w = { R, Rr: 0.226, rim: 0xc9cdd0, wire: true };
  return c.finish(wheel({ ...w, W: 0.036, drum: -0.03 }), wheel({ ...w, W: 0.042, drum: -0.03 }), {
    tail,
    head,
    eye: [0, 1.5, -0.12],
    rider: { seatY: 0.775, seatZ: -0.27, gripY: 0.99, gripZ: 0.2, gripHalf: 0.278, footY: 0.283, footZ: 0.05 },
  });
}

// ------------------------------------------------------------------ ScoppyDoo 110: rounded city scooter
export function makeCity(o = {}) {
  const main = o.color ?? 0xf0a9b8,
    white = o.accent ?? 0xfbf6f0,
    tan = 0xa9713f,
    FZ = 0.615,
    RZ = -0.615,
    R = 0.238,
    rake = rad(26),
    both = true;
  const tail = lamp(0x9c0f14, 0xff1a12, 0.35),
    head = lamp(0xc9d0d2, 0xfff3dc, 0.1);
  const c = chassis({ name: 'ScoppyDoo 110', head: [0.82, 0.305], rake, fy: R, fz: FZ, ry: R, rz: RZ }),
    { S, F } = c;
  const as = [
    [0.25, 0.24, 0.125, 0.045, 0.04, -0.02],
    [0.36, 0.265, 0.175, 0.06, 0.045, -0.035],
    [0.47, 0.29, 0.198, 0.07, 0.05, -0.045],
    [0.545, 0.305, 0.206, 0.19, 0.05, -0.05],
    [0.68, 0.322, 0.2, 0.155, 0.055, -0.045],
    [0.81, 0.312, 0.16, 0.1, 0.05, -0.03],
    [0.9, 0.295, 0.1, 0.06, 0.04, -0.01],
  ];
  const ap = loft(
    as.map(([y, z, w, t, b, k]) => ({ y, z, a: PI / 2, w, t, b, c: k, e: 2.3 })),
    { eps: 0.0007, sub: 6, n: 36, cap: [0.016, 0.5] },
  );
  S.add(ap, 'paint', main);
  const AX = hug(ap);
  // white lotus: three petals on the nose
  const petal = (cx, y0, h, w, lean) => {
    const R = [],
      n = 14;
    for (let i = 0; i <= n; i++) {
      const f = i / n,
        q = max(0.02, sin(PI * f ** 0.8)) * w,
        y = y0 + h * f,
        xm = cx + lean * f;
      const row = d =>
        Array.from({ length: 7 }, (_, j) => {
          const x = xm + q * (j / 3 - 1);
          return [x, y, front(x, y) + 0.002 + d * (1 - 0.75 * abs(j / 3 - 1) ** 3)];
        });
      R.push([...row(0.007), ...row(-0.006).reverse()]);
    }
    return rings(R, { cap: [0, 0], crease: 55, eps: 0.0008 });
  };
  const front = hug(swap(ap.clone()));
  S.add(petal(0, 0.615, 0.17, 0.03, 0), 'paint', white);
  S.add(petal(0.024, 0.608, 0.138, 0.023, 0.052), 'paint', white, both);
  S.add(petal(0.04, 0.602, 0.09, 0.017, 0.08), 'paint', white, both);
  S.add(
    tube(
      as.map(([y, z, w, t, b, k]) => [w * 0.985, y, z + k - 0.012]),
      0.0075,
      { seg: 8, sub: 5 },
    ),
    'metal',
    CHROME,
    both,
  );
  {
    const ig = (s, d) =>
        loft(
          [
            { x: 0.125, y: 0.755, z: -0.03, w: 0.034 * s, t: 0.02 * s },
            { x: 0.125, y: 0.755, z: d, w: 0.031 * s, t: 0.018 * s },
          ],
          { sub: 1, n: 20, cap: [0.008, 0.7] },
        ),
      z0 = front(0.125, 0.755);
    S.add(shift(ig(1.18, 0.004), 0, 0, z0), 'metal', CHROME, both);
    S.add(shift(ig(1, 0.01), 0, 0, z0), 'lens', AMBER, both);
  }
  // inner panel
  S.add(
    loft(
      [
        { y: 0.32, z: 0.215, a: PI / 2, w: 0.12, t: 0.02, c: -0.02 },
        { y: 0.5, z: 0.245, a: PI / 2, w: 0.165, t: 0.025, c: -0.035 },
        { y: 0.7, z: 0.258, a: PI / 2, w: 0.165, t: 0.022, c: -0.03 },
        { y: 0.84, z: 0.258, a: PI / 2, w: 0.11, t: 0.02, c: -0.015 },
      ],
      { sub: 5, n: 26 },
    ),
    'paint',
    white,
  );
  S.add(
    loft(
      [
        { y: 0.55, z: 0.222, a: PI / 2, w: 0.085, t: 0.02, e: 3 },
        { y: 0.67, z: 0.222, a: PI / 2, w: 0.1, t: 0.028, e: 3 },
        { y: 0.7, z: 0.228, a: PI / 2, w: 0.1, t: 0.022, e: 3 },
      ],
      { sub: 3, n: 24 },
    ),
    'matte',
    0xd9b48b,
  );
  S.add(
    tube(
      [
        [0, 0.77, 0.242],
        [0, 0.757, 0.21],
        [0, 0.742, 0.2],
        [0, 0.748, 0.188],
      ],
      0.006,
      { seg: 6 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    shift(
      turn(
        [
          [0, 0],
          [0.014, 0],
          [0.014, 0.01],
          [0, 0.01],
        ],
        0,
        0,
        0,
        14,
      ).rotateY(PI / 2),
      0.075,
      0.79,
      0.235,
    ),
    'metal',
    CHROME,
  );
  // floor
  S.add(
    loft(
      [
        { z: 0.28, y: 0.275, w: 0.11, t: 0.035, b: 0.04, e: 3.4 },
        { z: 0.15, y: 0.275, w: 0.155, t: 0.035, b: 0.05, e: 3.4 },
        { z: -0.02, y: 0.275, w: 0.165, t: 0.035, b: 0.055, e: 3.4 },
        { z: -0.14, y: 0.285, w: 0.14, t: 0.035, b: 0.05, e: 3.2 },
      ],
      { sub: 4, n: 30 },
    ),
    'paint',
    main,
  );
  S.add(
    loft(
      [
        { z: 0.2, y: 0.31, w: 0.1, t: 0.006, e: 5 },
        { z: 0.08, y: 0.311, w: 0.135, t: 0.006, e: 5 },
        { z: -0.04, y: 0.311, w: 0.14, t: 0.006, e: 5 },
      ],
      { sub: 3, n: 28 },
    ),
    'matte',
    0x7d5535,
  );
  for (let i = 0; i < 6; i++)
    S.add(
      loft(
        [
          { z: 0.17 - i * 0.036, y: 0.318, w: 0.1 + min(i, 2) * 0.012, t: 0.003, e: 5 },
          { z: 0.16 - i * 0.036, y: 0.318, w: 0.1 + min(i, 2) * 0.012, t: 0.003, e: 5 },
        ],
        { sub: 1, n: 12, cap: [0.001, 0.02] },
      ),
      'matte',
      0x9a6b45,
    );
  S.add(
    tube(
      [
        [0.12, 0.275, 0.25],
        [0.163, 0.272, 0.12],
        [0.174, 0.272, -0.02],
        [0.15, 0.28, -0.12],
      ],
      0.006,
      { seg: 7 },
    ),
    'metal',
    CHROME,
    both,
  );
  S.add(
    loft(
      [
        { z: 0.2, y: 0.22, w: 0.07, t: 0.025 },
        { z: 0.02, y: 0.2, w: 0.095, t: 0.04, e: 3 },
        { z: -0.16, y: 0.23, w: 0.085, t: 0.06, e: 3 },
      ],
      { sub: 3, n: 18 },
    ),
    'matte',
    DARK,
  );
  // rounded rear body
  const rb = loft(
    [
      { z: -0.035, y: 0.48, w: 0.11, t: 0.165, b: 0.18, e: 2.8 },
      { z: -0.12, y: 0.5, w: 0.15, t: 0.175, b: 0.165, e: 2.6 },
      { z: -0.27, y: 0.535, w: 0.182, t: 0.17, b: 0.15, e: 2.4 },
      { z: -0.45, y: 0.575, w: 0.192, t: 0.15, b: 0.14, e: 2.3 },
      { z: -0.65, y: 0.625, w: 0.165, t: 0.115, b: 0.115, e: 2.2 },
      { z: -0.82, y: 0.665, w: 0.105, t: 0.075, b: 0.085, e: 2.1 },
    ],
    { eps: 0.0007, sub: 7, n: 36, cap: [0.055, 1], steps: 5 },
  );
  S.add(rb, 'paint', main);
  const X = hug(rb);
  S.add(
    skin({
      n: 30,
      top: [
        [-0.09, 0.49],
        [-0.22, 0.575],
        [-0.42, 0.605],
        [-0.62, 0.655],
        [-0.76, 0.69],
      ],
      bot: [
        [-0.085, 0.4],
        [-0.2, 0.43],
        [-0.4, 0.485],
        [-0.6, 0.565],
        [-0.74, 0.655],
      ],
      x: X,
      to: 0.007,
      e: 4,
    }),
    'paint',
    white,
    both,
  );
  S.add(
    tube(
      [-0.09, -0.16, -0.22, -0.32, -0.42, -0.52, -0.62, -0.7, -0.76].map((z, i) => {
        const y = [0.497, 0.545, 0.583, 0.6, 0.613, 0.636, 0.664, 0.683, 0.697][i];
        return [X(z, y) + 0.003, y, z];
      }),
      0.0048,
      { seg: 6, sub: 3 },
    ),
    'metal',
    CHROME,
    both,
  );
  badge(S, (z, y) => X(z, y) + 0.0085, -0.37, 0.542, 0.15, 0.03, 'lotus', 0.16);
  S.add(
    loft(
      [
        { z: -0.1, y: 0.36, w: 0.08, t: 0.07 },
        { z: -0.28, y: 0.41, w: 0.09, t: 0.07 },
        { z: -0.45, y: 0.49, w: 0.08, t: 0.06 },
        { z: -0.72, y: 0.59, w: 0.06, t: 0.05 },
      ],
      { sub: 3, n: 16 },
    ),
    'matte',
    BLACK,
  );
  // tan seat with white piping
  S.add(
    loft(
      [
        { z: -0.05, y: 0.652, w: 0.075, t: 0.03, e: 2.8 },
        { z: -0.2, y: 0.69, w: 0.135, t: 0.03, e: 3 },
        { z: -0.45, y: 0.715, w: 0.15, t: 0.03, e: 3 },
        { z: -0.7, y: 0.73, w: 0.105, t: 0.03, e: 2.8 },
      ],
      { sub: 6, n: 30, cap: [0.02, 0.6] },
    ),
    'paint',
    white,
  );
  S.add(
    loft(
      [
        { z: -0.04, y: 0.675, w: 0.065, t: 0.035, b: 0.02, e: 2.5 },
        { z: -0.14, y: 0.702, w: 0.12, t: 0.047, b: 0.02, e: 2.6 },
        { z: -0.3, y: 0.722, w: 0.15, t: 0.046, b: 0.02, e: 2.7 },
        { z: -0.46, y: 0.737, w: 0.155, t: 0.05, b: 0.02, e: 2.7 },
        { z: -0.62, y: 0.75, w: 0.135, t: 0.05, b: 0.02, e: 2.6 },
        { z: -0.72, y: 0.752, w: 0.095, t: 0.04, b: 0.02, e: 2.4 },
      ],
      { sub: 7, n: 34, cap: [0.035, 1], steps: 4 },
    ),
    'matte',
    tan,
  );
  for (const z of [-0.3, -0.36, -0.42, -0.48, -0.54]) {
    const y = 0.7685 + (-0.3 - z) * 0.105;
    S.add(
      tube(
        [
          [-0.1, y - 0.008, z],
          [0, y, z],
          [0.1, y - 0.008, z],
        ],
        0.003,
        { seg: 5, sub: 4 },
      ),
      'matte',
      0x7f5029,
    );
  }
  S.add(
    tube(
      [
        [0.12, 0.7, -0.62],
        [0.125, 0.725, -0.75],
        [0.085, 0.765, -0.86],
        [0, 0.775, -0.89],
        [-0.085, 0.765, -0.86],
        [-0.125, 0.725, -0.75],
        [-0.12, 0.7, -0.62],
      ],
      0.0095,
      { seg: 9 },
    ),
    'metal',
    CHROME,
  );
  // tail
  S.add(
    loft(
      [
        { z: -0.8, y: 0.665, w: 0.08, t: 0.05 },
        { z: -0.88, y: 0.665, w: 0.062, t: 0.036 },
      ],
      { sub: 2, n: 24 },
    ),
    'metal',
    CHROME,
  );
  S.add(
    loft(
      [
        { z: -0.86, y: 0.665, w: 0.058, t: 0.032 },
        { z: -0.9, y: 0.665, w: 0.046, t: 0.025 },
      ],
      { sub: 2, n: 24, cap: [0.012, 1] },
    ),
    tail,
  );
  indicator(S, 0.125, 0.63, -0.81);
  S.add(
    tube(
      [
        [0.06, 0.63, -0.78],
        [0.1, 0.63, -0.81],
      ],
      0.007,
      { seg: 6 },
    ),
    'matte',
    DARK,
    both,
  );
  plate(S, 0.49, -0.92);
  S.add(
    loft(
      [
        { z: -0.6, y: 0.53, w: 0.06, t: 0.03 },
        { z: -0.76, y: 0.59, w: 0.06, t: 0.035 },
        { z: -0.84, y: 0.625, w: 0.055, t: 0.03 },
      ],
      { sub: 3, n: 16 },
    ),
    'matte',
    DARK,
  );
  drive(S, { z: RZ, R, W: 0.054, cover: 0x9da2a7, muff: 0x4a4d50, shield: CHROME });
  shock(S, [0.1, 0.55, -0.5], [0.1, 0.29, -0.63], 0xf4f4f4);
  stand(S, 0.1, 0.2, -0.12);
  // steering assembly
  const cw = loft(
    [
      { z: 0.42, y: 0.955, w: 0.085, t: 0.06, b: 0.055, e: 2.2 },
      { z: 0.36, y: 0.965, w: 0.115, t: 0.072, b: 0.062, e: 2.2 },
      { z: 0.27, y: 0.975, w: 0.135, t: 0.062, b: 0.055, e: 2.4 },
      { z: 0.21, y: 0.98, w: 0.115, t: 0.045, b: 0.045, e: 2.6 },
    ],
    { sub: 6, n: 36, cap: [0.016, 0.5] },
  );
  F.add(cw, 'paint', main);
  F.add(
    loft(
      [
        { z: 0.41, y: 0.955, w: 0.083, t: 0.058, e: 2.2 },
        { z: 0.442, y: 0.953, w: 0.076, t: 0.053, e: 2.2 },
      ],
      { sub: 2, n: 32 },
    ),
    'metal',
    CHROME,
  );
  F.add(
    loft(
      [
        { z: 0.445, y: 0.953, w: 0.068, t: 0.046, e: 2.2 },
        { z: 0.452, y: 0.953, w: 0.063, t: 0.042, e: 2.2 },
      ],
      { sub: 1, n: 32, cap: [0.014, 1], eps: 0.001 },
    ),
    head,
  );
  {
    const g = loft(
      [
        { z: 0, w: 0.06, t: 0.036, e: 2.3 },
        { z: 0.014, w: 0.066, t: 0.042, e: 2.3 },
      ],
      { sub: 1, n: 26 },
    );
    g.rotateX(1 + PI);
    F.add(shift(g, 0, 1.036, 0.245), 'metal', CHROME);
    F.add(quad(0.086, 0.05, 'dash', -1, 0, 1.0558, 0.2323), 'decal');
  }
  controls(F, {
    y: 0.98,
    z: 0.265,
    half: 0.325,
    sweep: 0.05,
    grip: 0x8a5a33,
    mirror: 'round',
    mc: CHROME,
    bar: CHROME,
  });
  fork(F, { y: R, z: FZ, top: 0.77, rake, low: 0.02, lowCol: ALU, half: 0.068 });
  F.add(
    loft(
      [
        { y: 0.86, z: 0.3, a: PI / 2 - rake, w: 0.06, t: 0.04 },
        { y: 0.93, z: 0.28, a: PI / 2 - rake, w: 0.075, t: 0.05 },
      ],
      { sub: 2, n: 24 },
    ),
    'paint',
    white,
  );
  F.add(guard(R, FZ, R + 0.028, 12, 172, 0.072, 0.055, { taper: 0.6, n: 24 }), 'paint', main);
  F.add(guard(R, FZ, R + 0.0375, 20, 130, 0.009, 0.001, { taper: 0.3 }), 'metal', CHROME);
  F.add(
    tube(
      [
        [-0.08, 0.29, 0.59],
        [-0.098, 0.42, 0.53],
        [-0.07, 0.53, 0.475],
      ],
      0.004,
      { seg: 5 },
    ),
    'matte',
    BLACK,
  );
  const w = { R, Rr: 0.155, rim: 0xc6cacd, spokes: 6, sw: 0.014, face: 0xc6cacd };
  return c.finish(wheel({ ...w, W: 0.047, drum: -0.04 }), wheel({ ...w, W: 0.05, drum: -0.04 }), {
    tail,
    head,
    eye: [0, 1.48, -0.14],
    rider: { seatY: 0.765, seatZ: -0.28, gripY: 0.98, gripZ: 0.215, gripHalf: 0.268, footY: 0.317, footZ: 0.08 },
  });
}

// ------------------------------------------------------------------ rider
function ik(a, b, l1, l2, pole) {
  // mid joint
  const A = new THREE.Vector3(...a),
    D = new THREE.Vector3(...b).sub(A),
    d = min(D.length(), (l1 + l2) * 0.998);
  D.normalize();
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    p = new THREE.Vector3(...pole);
  p.addScaledVector(D, -p.dot(D)).normalize();
  return A.addScaledVector(D, k)
    .addScaledVector(p, Math.sqrt(max(0, l1 * l1 - k * k)))
    .toArray();
}
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function pose(o) {
  // joint positions from contact points
  const { seatY = 0.77, seatZ = -0.26, gripY = 1, gripZ = 0.22, gripHalf = 0.28, footY = 0.345, footZ = 0.1 } = o,
    W = [gripHalf, gripY + 0.032, gripZ - 0.068];
  let L = 0.06,
    S;
  do {
    L += 0.02;
    S = [0.178, seatY + 0.1 + 0.43 * cos(L), seatZ + 0.43 * sin(L)];
  } while (L < 0.6 && hypot(W[0] - S[0], W[1] - S[1], W[2] - S[2]) > 0.515);
  const hip = [0.085, seatY + 0.088, seatZ + 0.02],
    foot = [0.115, footY, footZ],
    ank = [0.115, footY + 0.095, footZ - 0.068];
  return {
    L,
    S,
    W,
    hip,
    foot,
    ank,
    knee: ik(hip, ank, 0.425, 0.405, [0.22, 0.4, 1]),
    elbow: ik(S, W, 0.285, 0.255, [0.55, -1, -0.25]),
    at: (h, f = 0) => [0, seatY + 0.1 + h * cos(L) - f * sin(L), seatZ + h * sin(L) + f * cos(L)],
    grip: [gripHalf, gripY, gripZ],
  };
}
// white placket and buttons of the polo
const skinFront = (at, [a, b]) =>
  rings(
    [a, (a + b) / 2, b].map((h, i) => {
      const p = at(h, [0.119, 0.11, 0.07][i]),
        q = at(h, [0.1, 0.09, 0.05][i]);
      return [
        [-0.009, p[1], p[2]],
        [0.009, p[1], p[2]],
        [0.009, q[1], q[2]],
        [-0.009, q[1], q[2]],
      ];
    }),
    { cap: [0.001, 0], least: 4 },
  );
export function makeRider(o = {}) {
  const e0 = EPS;
  EPS = 0.0045;
  const P = new Parts(),
    J = pose(o),
    { L, S, W, hip, foot, ank, knee, elbow, at, grip } = J,
    shirt = o.shirt ?? 0x1d2f57,
    pants = o.pants ?? 0x2a2c33,
    skinC = o.skin ?? 0xb57a50,
    helm = o.helmet ?? 0xf2f2ee,
    pack = o.pack ?? 0x3d4a3f,
    both = true;
  const sec = (h, w, f, b, off = 0, e = 2.4) => {
    const p = at(h, off);
    return { y: p[1], z: p[2], a: PI / 2 + L, w, t: f, b, e };
  };
  // trousers, polo, neck
  P.add(
    loft([sec(-0.09, 0.13, 0.1, 0.11), sec(-0.02, 0.165, 0.115, 0.13), sec(0.07, 0.15, 0.105, 0.115)], {
      sub: 4,
      n: 20,
      cap: [0.02, 0.6],
    }),
    'matte',
    pants,
  );
  P.add(
    loft(
      [
        sec(0.035, 0.158, 0.115, 0.122),
        sec(0.12, 0.15, 0.115, 0.105),
        sec(0.25, 0.165, 0.122, 0.108),
        sec(0.36, 0.185, 0.115, 0.108),
        sec(0.418, 0.18, 0.088, 0.095),
        sec(0.455, 0.13, 0.07, 0.078),
        sec(0.485, 0.07, 0.056, 0.06),
      ],
      { sub: 4, n: 24, cap: [0.006, 0.1], eps: 0.002 },
    ),
    'matte',
    shirt,
  );
  P.add(
    loft([sec(0.468, 0.078, 0.066, 0.066), sec(0.492, 0.064, 0.06, 0.056)], { sub: 2, n: 18 }),
    'matte',
    new THREE.Color(shirt).offsetHSL(0, 0, 0.06).getHex(),
  );
  P.add(tube([at(0.46), at(0.56, 0.012)], [0.052, 0.05], { seg: 12, sub: 2 }), 'matte', skinC);
  // legs
  P.add(
    tube(
      [
        [hip[0] - 0.02, hip[1] - 0.012, hip[2] - 0.03],
        mix(hip, knee, 0.35),
        mix(hip, knee, 0.8),
        knee,
        mix(knee, ank, 0.2),
        mix(knee, ank, 0.6),
        mix(knee, ank, 0.95),
      ],
      [0.092, 0.086, 0.068, 0.062, 0.06, 0.055, 0.05],
      { seg: 10, sub: 3, cap: [0.3, 0.5], eps: 0.0034 },
    ),
    'matte',
    pants,
    both,
  );
  P.add(
    tube([mix(knee, ank, 0.88), ank, [ank[0], ank[1] - 0.03, ank[2] + 0.004]], 0.037, { seg: 10, sub: 2 }),
    'matte',
    0xe9e9e6,
    both,
  );
  const sx = foot[0] + 0.004,
    sh = (z, y, w, t, b) => ({ x: sx, z: foot[2] + z, y: foot[1] + y, w, t, b, e: 2.6 });
  P.add(
    loft(
      [
        sh(-0.115, 0.045, 0.03, 0.032, 0.03),
        sh(-0.07, 0.055, 0.038, 0.045, 0.04),
        sh(0.0, 0.045, 0.042, 0.043, 0.03),
        sh(0.07, 0.036, 0.047, 0.024, 0.022),
        sh(0.135, 0.03, 0.034, 0.014, 0.016),
      ],
      { sub: 4, n: 16, cap: [0.012, 0.7] },
    ),
    'matte',
    0x3f6fa8,
    both,
  );
  P.add(
    loft(
      [
        sh(-0.122, 0.012, 0.034, 0.012, 0.012),
        sh(-0.06, 0.012, 0.041, 0.013, 0.012),
        sh(0.0, 0.012, 0.042, 0.012, 0.012),
        sh(0.07, 0.012, 0.05, 0.012, 0.012),
        sh(0.142, 0.014, 0.036, 0.01, 0.01),
      ],
      { sub: 3, n: 14, cap: [0.008, 0.4] },
    ),
    'matte',
    0xf0f0ec,
    both,
  );
  for (let i = 0; i < 2; i++)
    P.add(
      tube(
        [
          [sx - 0.025, foot[1] + 0.076 - i * 0.008, foot[2] + 0.01 + i * 0.022],
          [sx, foot[1] + 0.087 - i * 0.008, foot[2] + 0.008 + i * 0.022],
          [sx + 0.025, foot[1] + 0.076 - i * 0.008, foot[2] + 0.01 + i * 0.022],
        ],
        0.0035,
        { seg: 4, sub: 2 },
      ),
      'matte',
      0xffffff,
      both,
    );
  // arms
  P.add(
    tube(
      [
        [S[0] - 0.075, S[1] + 0.004, S[2]],
        [S[0] - 0.012, S[1] - 0.006, S[2]],
        mix(S, elbow, 0.35),
        mix(S, elbow, 0.66),
      ],
      [0.05, 0.058, 0.056, 0.055],
      { seg: 12, sub: 3, cap: [0.12, 0.2] },
    ),
    'matte',
    shirt,
    both,
  );
  P.add(
    tube(
      [mix(S, elbow, 0.5), mix(S, elbow, 0.9), elbow, mix(elbow, W, 0.25), mix(elbow, W, 0.7), W],
      [0.043, 0.041, 0.039, 0.041, 0.031, 0.026],
      { seg: 11, sub: 3 },
    ),
    'matte',
    skinC,
    both,
  );
  // hand: back of the hand, four curled fingers, thumb
  P.add(
    loft(
      [
        { x: W[0], y: W[1], z: W[2] - 0.004, w: 0.028, t: 0.021 },
        { x: grip[0], y: grip[1] + 0.03, z: grip[2] - 0.03, w: 0.038, t: 0.017, a: -0.2 },
        { x: grip[0], y: grip[1] + 0.03, z: grip[2] + 0.006, w: 0.04, t: 0.013, a: -0.3 },
      ],
      { sub: 3, n: 14, cap: [0.008, 0.6] },
    ),
    'matte',
    skinC,
    both,
  );
  for (let i = 0; i < 4; i++) {
    const x = grip[0] - 0.03 + i * 0.02;
    P.add(
      tube(
        [
          [x, grip[1] + 0.03, grip[2]],
          [x, grip[1] + 0.018, grip[2] + 0.028],
          [x, grip[1] - 0.012, grip[2] + 0.026],
          [x, grip[1] - 0.024, grip[2] + 0.002],
        ],
        0.0105,
        { seg: 6, sub: 2 },
      ),
      'matte',
      skinC,
      both,
    );
  }
  P.add(
    tube(
      [
        [grip[0] - 0.03, grip[1] + 0.024, grip[2] - 0.03],
        [grip[0] - 0.044, grip[1] - 0.002, grip[2] - 0.028],
        [grip[0] - 0.042, grip[1] - 0.022, grip[2] - 0.008],
      ],
      0.011,
      { seg: 6, sub: 2 },
    ),
    'matte',
    skinC,
    both,
  );
  // head and open helmet with visor
  const C = at(0.645, 0.035),
    N = 22;
  P.add(skinFront(at, [0.3, 0.47]), 'matte', 0xe9e9ea);
  P.add(
    loft(
      [
        [-0.115, 0.012, 0.042, 0.05, 0.03],
        [-0.09, 0.008, 0.06, 0.072, 0.055],
        [-0.03, 0.0, 0.074, 0.09, 0.075],
        [0.05, 0, 0.076, 0.09, 0.085],
      ].map(([y, z, w, t, b]) => ({ y: C[1] + y, z: C[2] + z, a: PI / 2, w, t, b, e: 2.2 })),
      { sub: 3, n: 18, cap: [0.012, 0.6] },
    ),
    'matte',
    skinC,
  );
  P.add(
    tube(
      [
        [0, C[1] - 0.022, C[2] + 0.088],
        [0, C[1] - 0.048, C[2] + 0.102],
        [0, C[1] - 0.056, C[2] + 0.09],
      ],
      [0.008, 0.012, 0.009],
      { seg: 7, sub: 2 },
    ),
    'matte',
    skinC,
  );
  P.add(
    tube(
      [
        [-0.022, C[1] - 0.082, C[2] + 0.079],
        [0, C[1] - 0.083, C[2] + 0.084],
        [0.022, C[1] - 0.082, C[2] + 0.079],
      ],
      0.0045,
      { seg: 5, sub: 2 },
    ),
    'matte',
    0x9a5a48,
  );
  const dome = (r0, r1, rim, az0, az1, th0, n, m) => {
    const R = [],
      pt = (r, th, a) => [
        r * 0.92 * sin(th) * sin(a),
        C[1] + 0.012 + r * cos(th),
        C[2] - 0.006 + r * 1.08 * sin(th) * cos(a),
      ];
    for (let i = 0; i <= n; i++) {
      const a = az0 + ((az1 - az0) * i) / n,
        e = rim(a),
        row = r => Array.from({ length: m + 1 }, (_, j) => pt(r, th0 + ((e - th0) * j) / m, a));
      R.push([...row(r1), ...row(r0).reverse()]);
    }
    return R;
  };
  const rim = a => {
    const q = abs(a) / PI,
      s = THREE.MathUtils.smoothstep(q, 0.36, 0.5);
    return rad(72 + 50 * s - 6 * THREE.MathUtils.smoothstep(q, 0.7, 1));
  };
  P.add(rings(dome(0.122, 0.14, rim, -PI, PI, 0.02, N, 7), { cap: [0, 0], crease: 50, eps: 0.001 }), 'paint', helm);
  P.add(
    rings(
      dome(0.141, 0.1445, () => rad(118), -1.32, 1.32, rad(64), 14, 5),
      { cap: [0.001, 0.02], steps: 1, crease: 50 },
    ),
    'lens',
    0x141c26,
  );
  P.add(
    rings(
      dome(0.14, 0.1425, () => rad(60), -PI, PI, rad(52), N, 2),
      { cap: [0, 0], crease: 50 },
    ),
    'paint',
    o.stripe ?? 0x1d2f57,
  );
  P.add(disc(0.017, 0.012, 0.131, C[1] + 0.014, C[2] + 0.022, 14), 'matte', DARK, both);
  P.add(
    tube(
      [
        [0.105, C[1] - 0.06, C[2] + 0.02],
        [0.075, C[1] - 0.11, C[2] + 0.035],
        [0, C[1] - 0.132, C[2] + 0.045],
      ],
      0.006,
      { seg: 5, flat: 0.5 },
    ),
    'matte',
    BLACK,
    both,
  );
  // backpack
  if (o.backpack !== false) {
    P.add(
      loft(
        [
          sec(0.03, 0.115, 0.045, 0.055, -0.155, 3.4),
          sec(0.1, 0.135, 0.05, 0.075, -0.158, 3.4),
          sec(0.28, 0.13, 0.05, 0.07, -0.158, 3.4),
          sec(0.4, 0.11, 0.045, 0.045, -0.15, 3),
          sec(0.44, 0.07, 0.035, 0.025, -0.145, 2.6),
        ],
        { sub: 4, n: 22, cap: [0.014, 0.5] },
      ),
      'matte',
      pack,
    );
    P.add(
      loft(
        [
          sec(0.06, 0.09, 0.03, 0.03, -0.225, 3.5),
          sec(0.13, 0.1, 0.03, 0.032, -0.228, 3.5),
          sec(0.21, 0.09, 0.025, 0.022, -0.225, 3.5),
        ],
        { sub: 3, n: 18, cap: [0.01, 0.4] },
      ),
      'matte',
      new THREE.Color(pack).offsetHSL(0, 0, 0.07).getHex(),
    );
    P.add(tube([at(0.4, -0.185), at(0.47, -0.18), at(0.47, -0.13), at(0.4, -0.125)], 0.006, { seg: 6 }), 'matte', DARK);
    const st = (x, h, f) => {
      const p = at(h, f);
      return [x, p[1], p[2]];
    };
    P.add(
      tube(
        [
          st(0.075, 0.41, -0.13),
          st(0.092, 0.468, -0.045),
          st(0.105, 0.43, 0.07),
          st(0.112, 0.32, 0.117),
          st(0.13, 0.2, 0.1),
          st(0.155, 0.12, 0.0),
          st(0.12, 0.08, -0.12),
        ],
        0.013,
        { seg: 7, sub: 4, flat: 0.4 },
      ),
      'matte',
      new THREE.Color(pack).offsetHSL(0, 0, -0.06).getHex(),
      both,
    );
  }
  const g = new THREE.Group();
  g.name = 'rider';
  g.userData.J = J;
  P.done(g);
  EPS = e0;
  return g;
}

// ------------------------------------------------------------------ traffic version, one draw call
let lowM;
const lowC = new Map();
export function makeBikeLow(color = 0x8a1f2b, shirt = 0x4f7ea8) {
  lowM ??= new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.05,
    envMap: mats().env,
    envMapIntensity: 0.5,
  });
  const key = color + '_' + shirt;
  if (!lowC.has(key)) {
    const e0 = EPS;
    EPS = 0.013;
    const P = new Parts(),
      A = (g, c, b) => P.add(g, lowM, c, b),
      t = { seg: 5, sub: 1, cap: [0, 0] },
      l = { sub: 1, n: 8, cap: [0, 0], crease: 60 },
      R = 0.275;
    for (const z of [0.64, -0.64]) {
      A(
        turn(
          [
            [R, -0.022],
            [R, 0.022],
            [R - 0.035, 0.045],
            [R - 0.09, 0.03],
            [R - 0.09, -0.03],
            [R - 0.035, -0.045],
          ],
          0,
          R,
          z,
          14,
          50,
        ),
        0x141416,
      );
      A(
        turn(
          [
            [R - 0.08, -0.012],
            [R - 0.08, 0.012],
            [0, 0.02],
            [0, -0.02],
          ],
          0,
          R,
          z,
          14,
        ),
        0x85898d,
      );
    }
    A(
      loft(
        [
          { y: 0.28, z: 0.24, a: PI / 2, w: 0.13, t: 0.05 },
          { y: 0.6, z: 0.32, a: PI / 2, w: 0.205, t: 0.09, b: 0.06 },
          { y: 0.78, z: 0.33, a: PI / 2, w: 0.19, t: 0.13, b: 0.06 },
          { y: 0.93, z: 0.3, a: PI / 2, w: 0.1, t: 0.06 },
        ],
        l,
      ),
      color,
    );
    A(
      loft(
        [
          { z: 0.3, y: 0.3, w: 0.13, t: 0.035, e: 4 },
          { z: -0.12, y: 0.3, w: 0.15, t: 0.035, e: 4 },
        ],
        l,
      ),
      GREY,
    );
    A(
      loft(
        [
          { z: -0.03, y: 0.48, w: 0.12, t: 0.17 },
          { z: -0.4, y: 0.6, w: 0.17, t: 0.13 },
          { z: -0.88, y: 0.74, w: 0.06, t: 0.05 },
        ],
        l,
      ),
      color,
    );
    A(
      loft(
        [
          { z: -0.03, y: 0.69, w: 0.07, t: 0.035 },
          { z: -0.3, y: 0.735, w: 0.14, t: 0.045 },
          { z: -0.78, y: 0.79, w: 0.09, t: 0.04 },
        ],
        l,
      ),
      0x1d1e21,
    );
    A(
      loft(
        [
          { z: -0.1, y: 0.32, w: 0.1, t: 0.07 },
          { z: -0.68, y: 0.3, w: 0.1, t: 0.06 },
        ],
        l,
      ),
      0x3b3e42,
    );
    A(
      tube(
        [
          [-0.14, 0.25, -0.4],
          [-0.14, 0.34, -0.9],
        ],
        0.045,
        t,
      ),
      0x76797d,
    );
    A(
      loft(
        [
          { z: 0.42, y: 0.97, w: 0.07, t: 0.05 },
          { z: 0.24, y: 1, w: 0.1, t: 0.045 },
        ],
        l,
      ),
      color,
    );
    A(
      loft(
        [
          { z: 0.435, y: 0.965, w: 0.055, t: 0.035 },
          { z: 0.45, y: 0.965, w: 0.05, t: 0.03 },
        ],
        l,
      ),
      0xfff7e0,
    );
    A(
      loft(
        [
          { z: -0.9, y: 0.74, w: 0.055, t: 0.035 },
          { z: -0.915, y: 0.74, w: 0.05, t: 0.03 },
        ],
        l,
      ),
      0xc01018,
    );
    A(
      tube(
        [
          [-0.33, 1, 0.23],
          [0, 1, 0.28],
          [0.33, 1, 0.23],
        ],
        0.014,
        t,
      ),
      0x1b1d20,
    );
    A(
      tube(
        [
          [0, 0.9, 0.32],
          [0, R, 0.64],
        ],
        0.035,
        t,
      ),
      0x55585c,
    );
    A(guard(R, 0.64, R + 0.025, 30, 160, 0.06, 0.02, { n: 5 }), color);
    A(
      tube(
        [
          [0.23, 1, 0.25],
          [0.31, 1.16, 0.26],
        ],
        0.006,
        { ...t, seg: 3 },
      ),
      0x1b1d20,
      true,
    );
    A(
      loft(
        [
          { x: 0.32, z: 0.25, y: 1.18, w: 0.05, t: 0.035 },
          { x: 0.32, z: 0.27, y: 1.18, w: 0.04, t: 0.028 },
        ],
        { ...l, n: 6 },
      ),
      0x2a2c2f,
      true,
    );
    if (shirt !== null) {
      // rider; null gives a parked bike
      const J = pose({}),
        s = (h, w, f, off = 0) => {
          const p = J.at(h, off);
          return { y: p[1], z: p[2], a: PI / 2 + J.L, w, t: f, b: f };
        };
      A(
        loft(
          [s(-0.08, 0.15, 0.11), s(0.05, 0.16, 0.115), s(0.35, 0.185, 0.11), s(0.43, 0.165, 0.08), s(0.49, 0.06, 0.05)],
          l,
        ),
        shirt,
      );
      A(tube([J.at(0.46), J.at(0.58)], 0.05, t), 0xb57a50);
      A(tube([J.hip, J.knee, J.ank], [0.088, 0.064, 0.046], { ...t, sub: 2 }), 0x2a2c33, true);
      A(
        loft(
          [
            { x: 0.118, z: J.foot[2] - 0.11, y: J.foot[1] + 0.045, w: 0.035, t: 0.04 },
            { x: 0.118, z: J.foot[2] + 0.13, y: J.foot[1] + 0.03, w: 0.04, t: 0.022 },
          ],
          { ...l, n: 6 },
        ),
        0xdadada,
        true,
      );
      A(
        tube([mix(J.S, J.elbow, 0.5), J.elbow, [J.grip[0], J.grip[1] + 0.015, J.grip[2]]], [0.045, 0.041, 0.034], {
          ...t,
          sub: 1,
        }),
        0xb57a50,
        true,
      );
      A(
        tube([[J.S[0] - 0.06, J.S[1], J.S[2]], [J.S[0], J.S[1] - 0.01, J.S[2]], mix(J.S, J.elbow, 0.7)], 0.057, t),
        shirt,
        true,
      );
      const C = J.at(0.67, 0.025),
        h = new THREE.SphereGeometry(0.14, 10, 7).toNonIndexed();
      h.scale(0.92, 1, 1.05);
      h.translate(...C);
      A(h, 0xeceae4);
      A(
        loft(
          [
            { y: C[1] - 0.05, z: C[2] + 0.015, a: PI / 2, w: 0.108, t: 0.138, b: 0.0 },
            { y: C[1] + 0.04, z: C[2] + 0.015, a: PI / 2, w: 0.112, t: 0.143, b: 0.0 },
          ],
          l,
        ),
        0x18202a,
      );
    }
    const g = new THREE.Group();
    P.done(g);
    lowC.set(key, g.children[0].geometry);
    EPS = e0;
  }
  const g = new THREE.Group(),
    m = new THREE.Mesh(lowC.get(key), lowM);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
}

export async function build() {
  const group = new THREE.Group(),
    put = (g, i) => {
      g.position.x = i * 2.2;
      group.add(g);
    },
    stats = {};
  const count = (n, g) => {
    let t = 0,
      c = 0;
    g.traverse(m => {
      if (m.isMesh) {
        c++;
        t += m.geometry.attributes.position.count / 3;
      }
    });
    stats[n] = [t, c];
  };
  const all = [makeSport(), makeCub(), makeCity()];
  all.forEach((b, i) => {
    put(b.group, i);
    count(b.name, b.group);
  });
  const b = makeSport({ color: 0x2f6f8f, accent: 0xf2efe6 });
  put(b.group, 3);
  const r = makeRider(b.rider);
  count('rider', r);
  b.group.add(r);
  if (typeof location !== 'undefined' && location.hash === '#steer')
    for (const a of [...all, b]) a.steerNodes[0].rotation.y = 0.5;
  const l = makeBikeLow();
  put(l, 4);
  count('low', l);
  group.userData = { stats, all };
  if (typeof window !== 'undefined' && window.location?.pathname.includes('preview'))
    console.warn('bikes', JSON.stringify(stats), JSON.stringify(all.map(a => a.size)));
  return { group, colliders: [] };
}
