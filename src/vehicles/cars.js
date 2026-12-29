// Two original vehicles: "Road's Emperor" (three-wheel passenger tuk-tuk) and a five-door hatchback, plus the modelling tools that suv.js uses too.
// Bodies are smooth spline nets that are cut by 2D outlines (windows, arches, lamps), so every opening has a real edge.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bake, texture } from '../core/kit.js';

// ---------- materials ----------
const SW = {
  gloss: [0x0a0b0d, 0.22, 0.1],
  plastic: [0x1b1d20, 0.72, 0],
  rubber: [0x141516, 0.92, 0],
  trim: [0x34383d, 0.9, 0],
  fabric: [0x474e57, 0.95, 0],
  chrome: [0xd5dade, 0.2, 0.9],
  alloy: [0xb4babf, 0.34, 0.65],
  silver: [0xc3c8ca, 0.4, 0.3],
  darkAlloy: [0x2d3136, 0.42, 0.5],
  vinyl: [0xb99f74, 0.7, 0],
  canvas: [0x2b3a3b, 0.95, 0],
  white: [0xf2f2ee, 0.5, 0],
  amber: [0xe87a10, 0.3, 0],
  steel: [0x6d7276, 0.5, 0.5],
  screen: [0x1d5f86, 0.25, 0],
  strap: [0x8a6a3f, 0.85, 0],
  liner: [0xa9a596, 0.9, 0],
  clad: [0x83898c, 0.5, 0.35],
  bowl: [0x646c72, 0.3, 0.7],
  lens: [0xe9edf0, 0.12, 0.2],
};
const KEYS = Object.keys(SW);
let _pal, _env, _dec, _glass, _clear;
function env() {
  // small painted sky so that paint and chrome have something to reflect
  if (_env) return _env;
  _env = texture(512, 256, (g, W, H) => {
    let l = g.createLinearGradient(0, 0, 0, H);
    for (const [p, c] of [
      [0, '#5b93cf'],
      [0.3, '#a5cbec'],
      [0.44, '#eef3f3'],
      [0.495, '#f6efe0'],
      [0.5, '#7d7b70'],
      [0.6, '#6b675c'],
      [1, '#4a473f'],
    ])
      l.addColorStop(p, c);
    g.fillStyle = l;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const x = i * 20 + ((i * 37) % 11),
        h = 5 + ((i * 53) % 17);
      g.fillStyle = ['#5f7a4c', '#c9c2b2', '#8b9486', '#4f6b45'][i % 4];
      g.fillRect(x, H / 2 - h, 12 + ((i * 29) % 14), h + 1);
    }
    const s = g.createRadialGradient(150, 62, 2, 150, 62, 34);
    s.addColorStop(0, '#fff');
    s.addColorStop(0.3, 'rgba(255,250,235,.9)');
    s.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = s;
    g.fillRect(100, 20, 110, 90);
  });
  _env.mapping = THREE.EquirectangularReflectionMapping;
  return _env;
}
function pal() {
  if (_pal) return _pal;
  const n = KEYS.length,
    c = new Uint8Array(n * 4),
    r = new Uint8Array(n * 4);
  KEYS.forEach((k, i) => {
    const [h, ro, me] = SW[k];
    c.set([h >> 16, (h >> 8) & 255, h & 255, 255], i * 4);
    r.set([255, ro * 255, me * 255, 255], i * 4);
  });
  const map = new THREE.DataTexture(c, n, 1),
    orm = new THREE.DataTexture(r, n, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = orm.needsUpdate = true;
  return (_pal = new THREE.MeshStandardMaterial({
    map,
    roughnessMap: orm,
    metalnessMap: orm,
    roughness: 1,
    metalness: 1,
    envMap: env(),
    envMapIntensity: 0.55,
  }));
}
const paintMat = color =>
  new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.42,
    metalness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMap: env(),
    envMapIntensity: 0.75,
  });
const glassMat = () =>
  (_glass ||= new THREE.MeshStandardMaterial({
    color: 0x0c1a1e,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    envMap: env(),
    envMapIntensity: 1.3,
  }));
const clearMat = () =>
  (_clear ||= new THREE.MeshStandardMaterial({
    color: 0xdfe9ee,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    opacity: 0.2,
    depthWrite: false,
    envMap: env(),
    envMapIntensity: 1.6,
  }));
const headMat = () =>
  new THREE.MeshStandardMaterial({
    color: 0xf4f7fa,
    roughness: 0.15,
    metalness: 0.1,
    emissive: 0xfff4dc,
    emissiveIntensity: 0.25,
    envMap: env(),
    envMapIntensity: 0.7,
  });
const tailMat = () =>
  new THREE.MeshStandardMaterial({
    color: 0x8e080c,
    roughness: 0.16,
    emissive: 0xff1408,
    emissiveIntensity: 0.07,
    envMap: env(),
    envMapIntensity: 0.7,
  });

// Decal atlas, 1024 x 512. Cells are [x, y, w, h] in pixels.
const CELL = {
  flower: [0, 0, 384, 384],
  plate: [400, 0, 560, 160],
  romdoul: [400, 180, 600, 130],
  mekong: [400, 330, 600, 130],
};
function decals() {
  if (_dec) return _dec;
  const t = texture(1024, 512, g => {
    // Romdoul flower: three broad fleshy outer petals, three small inner ones, a domed centre.
    g.save();
    g.translate(192, 200);
    const petal = (l, w, fill) => {
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-w, -l * 0.25, -w * 1.05, -l * 0.8, 0, -l);
      g.bezierCurveTo(w * 1.05, -l * 0.8, w, -l * 0.25, 0, 0);
      g.fillStyle = fill;
      g.fill();
    };
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate((i * Math.PI * 2) / 3);
      petal(178, 96, '#fbf8ee');
      g.strokeStyle = 'rgba(140,150,130,.55)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(0, -78);
      g.lineTo(0, -140);
      g.stroke();
      g.restore();
    }
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate(((i + 0.5) * Math.PI * 2) / 3);
      petal(100, 56, '#d8d3b4');
      petal(90, 47, '#fffdf4');
      g.restore();
    }
    g.fillStyle = '#e2b84a';
    g.beginPath();
    g.arc(0, 0, 25, 0, 7);
    g.fill();
    g.restore();
    let [x, y, w, h] = CELL.plate;
    g.fillStyle = '#f7f7f2';
    g.fillRect(x, y, w, h);
    g.strokeStyle = '#1c3f94';
    g.lineWidth = 7;
    g.strokeRect(x + 8, y + 8, w - 16, h - 16);
    g.fillStyle = '#1c3f94';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = "700 116px 'Kantumruy Pro', sans-serif";
    g.fillText('2A-CADT', x + w / 2, y + h / 2 + 6, w - 50);
    for (const [k, s] of [
      ['romdoul', "Road's Emperor"],
      ['mekong', 'Ah Poy'],
    ]) {
      [x, y, w, h] = CELL[k];
      g.fillStyle = k === 'mekong' ? '#dfe4e8' : '#fbf8ee';
      g.font = "italic 700 104px 'Kantumruy Pro', sans-serif";
      g.fillText(s, x + w / 2, y + h / 2 + 4, w - 20);
    }
  });
  return (_dec = new THREE.MeshStandardMaterial({
    map: t,
    roughness: 0.5,
    transparent: true,
    alphaTest: 0.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }));
}

// ---------- geometry tools ----------
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
const curve = pts => x => {
  // smooth 1D interpolation through [x,y] pairs, ascending x
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++)
    if (x <= pts[i][0]) {
      const [a, p] = pts[i - 1],
        [b, q] = pts[i],
        sl = k => (k < 1 || k > pts.length - 2 ? 0 : (pts[k + 1][1] - pts[k - 1][1]) / (pts[k + 1][0] - pts[k - 1][0]));
      const h = b - a,
        t = (x - a) / h,
        t2 = t * t,
        t3 = t2 * t;
      return (
        (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * h * sl(i - 1) + (3 * t2 - 2 * t3) * q + (t3 - t2) * h * sl(i)
      );
    }
  return pts.at(-1)[1];
};
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function herm(P, K, i, t) {
  // cubic through P at knots K, segment i, local t
  const n = P.length,
    h = K[i + 1] - K[i],
    T = k => {
      const a = Math.max(0, k - 1),
        b = Math.min(n - 1, k + 1);
      return [0, 1, 2].map(c => {
        if (a === k || b === k) return (P[b][c] - P[a][c]) / (K[b] - K[a]);
        const u = (P[k][c] - P[a][c]) / (K[k] - K[a]),
          v = (P[b][c] - P[k][c]) / (K[b] - K[k]),
          w = (K[b] - K[k]) / (K[b] - K[a]);
        return u * w + v * (1 - w);
      });
    };
  const A = T(i),
    B = T(i + 1),
    t2 = t * t,
    t3 = t2 * t;
  return [0, 1, 2].map(
    c =>
      (2 * t3 - 3 * t2 + 1) * P[i][c] +
      (t3 - 2 * t2 + t) * h * A[c] +
      (3 * t2 - 2 * t3) * P[i + 1][c] +
      (t3 - t2) * h * B[c],
  );
}
// Control net[row][col] of [x,y,z]; columns run front centre -> +x side -> rear centre, rows run upward then inward. Returns a triangle list.
function surface(net, stepU, stepV, post) {
  const R = net.length,
    C = net[0].length,
    ku = [0],
    kv = [0];
  for (let i = 1; i < C; i++) ku[i] = ku[i - 1] + net.reduce((s, r) => s + d3(r[i], r[i - 1]), 0) / R + 1e-4;
  for (let k = 1; k < R; k++) kv[k] = kv[k - 1] + net[k].reduce((s, p, i) => s + d3(p, net[k - 1][i]), 0) / C + 1e-4;
  const ref = net[R >> 1],
    turn = i => {
      if (i < 1 || i > C - 2) return 0.3;
      const [a, b, c] = [ref[i - 1], ref[i], ref[i + 1]],
        d = Math.atan2(c[0] - b[0], c[2] - b[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]);
      return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
    };
  const samp = (K, st) => {
    const o = [];
    for (let i = 0; i < K.length - 1; i++) {
      const flat = K === ku && Math.max(turn(i), turn(i + 1)) < 0.12,
        n = Math.max(1, Math.round((K[i + 1] - K[i]) / (flat ? st * 1.5 : st)));
      for (let j = 0; j < n; j++) o.push([i, j / n]);
    }
    o.push([K.length - 2, 1]);
    return o;
  };
  const U = samp(ku, stepU),
    V = samp(kv, stepV),
    G = [];
  for (const [k, t] of V) {
    const row = net[0].map((_, i) =>
      herm(
        net.map(r => r[i]),
        kv,
        k,
        t,
      ),
    ); // mirror ghosts keep the centre line flat
    const m = p => [-p[0], p[1], p[2]],
      ext = [m(row[1]), ...row, m(row[C - 2])],
      ke = [2 * ku[0] - ku[1], ...ku, 2 * ku[C - 1] - ku[C - 2]];
    G.push(
      U.map(([i, u]) => {
        let p = herm(ext, ke, i + 1, u);
        if (post) p = post(p);
        return { p, n: [0, 0, 0] };
      }),
    );
  }
  const tris = [],
    nu = U.length,
    nv = V.length;
  for (const r of G) {
    r[0].p[0] = 0;
    r[nu - 1].p[0] = 0;
  }
  const push = (a, b, c) => {
    const [A, B, D] = [a.p, b.p, c.p],
      u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      v = [D[0] - A[0], D[1] - A[1], D[2] - A[2]],
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (Math.hypot(...n) < 1e-9) return;
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) q.n[k] += n[k];
    tris.push([a, b, c]);
  };
  for (let j = 0; j < nv - 1; j++)
    for (let i = 0; i < nu - 1; i++) {
      const a = G[j][i],
        b = G[j][i + 1],
        c = G[j + 1][i + 1],
        d = G[j + 1][i];
      push(a, b, d);
      push(b, c, d);
    }
  for (const r of G)
    r.forEach((q, i) => {
      if (i === 0 || i === nu - 1 || q.p[0] < 1e-6) q.n[0] = 0;
      const l = Math.hypot(...q.n) || 1;
      q.n = q.n.map(x => x / l);
    });
  return tris;
}
const mixV = (a, b, t) => {
  const n = [0, 1, 2].map(k => lerp(a.n[k], b.n[k], t)),
    l = Math.hypot(...n) || 1;
  return { p: [0, 1, 2].map(k => lerp(a.p[k], b.p[k], t)), n: n.map(x => x / l) };
};
// Split by implicit f(p) (<0 is inside). cut = edges directed so that walls face the inside region.
function split(tris, f) {
  const I = [],
    O = [],
    cut = [];
  for (const t of tris) {
    const d = t.map(v => f(v.p)),
      s = d.map(x => x < 0),
      n = s[0] + s[1] + s[2];
    if (n === 0) {
      O.push(t);
      continue;
    }
    if (n === 3) {
      I.push(t);
      continue;
    }
    const k = s.findIndex(x => x === (n === 1)),
      a = t[k],
      b = t[(k + 1) % 3],
      c = t[(k + 2) % 3],
      da = d[k];
    const X = (q, dq) => {
      let lo = 0,
        hi = 1,
        fl = da,
        u = da / (da - dq);
      for (let i = 0; i < 5; i++) {
        const v = f(mixV(a, q, u).p);
        if (v < 0 === fl < 0) lo = u;
        else hi = u;
        u = (lo + hi) / 2;
      }
      return mixV(a, q, u);
    };
    const p = X(b, d[(k + 1) % 3]),
      q = X(c, d[(k + 2) % 3]),
      one = [[a, p, q]],
      two = [
        [p, b, c],
        [p, c, q],
      ];
    if (n === 1) {
      I.push(...one);
      O.push(...two);
      cut.push([q, p]);
    } else {
      O.push(...one);
      I.push(...two);
      cut.push([p, q]);
    }
  }
  return { in: I, out: O, cut };
}
function sdPoly(poly, r = 0) {
  const n = poly.length;
  return (x, y) => {
    let d = Infinity,
      s = 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = poly[i],
        [bx, by] = poly[j],
        ex = bx - ax,
        ey = by - ay,
        wx = x - ax,
        wy = y - ay,
        t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1));
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) s = -s;
    }
    return s * d - r;
  };
}
// Outline given at full size; it is shrunk by r then rounded by r.
function rpoly(pts, r) {
  let A = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i],
      b = pts[(i + 1) % n];
    A += a[0] * b[1] - b[0] * a[1];
  }
  const s = Math.sign(A);
  const off = pts.map((p, i) => {
    const a = pts[(i + n - 1) % n],
      b = pts[(i + 1) % n],
      N = (u, v) => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]);
        return [(-(v[1] - u[1]) / l) * s, ((v[0] - u[0]) / l) * s];
      },
      u = N(a, p),
      v = N(p, b),
      k = r / (1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
  return sdPoly(off, r);
}
function geo(tris) {
  const P = [],
    N = [];
  for (const t of tris)
    for (const v of t) {
      P.push(...v.p);
      N.push(...v.n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  return g;
}
const shift = (tris, f) => tris.map(t => t.map(v => ({ p: f(v.p, v.n), n: v.n })));
const flip = tris => tris.map(([a, b, c]) => [a, c, b].map(v => ({ p: v.p, n: v.n.map(x => -x) })));
const inward = d => (p, n) => [p[0] - n[0] * d, p[1] - n[1] * d, p[2] - n[2] * d];
function walls(cut, f) {
  const o = [];
  for (const [a, b] of cut) {
    const A = a.p,
      B = b.p,
      A2 = f(a.p, a.n),
      B2 = f(b.p, b.n),
      u = A2.map((x, i) => x - A[i]),
      v = B.map((x, i) => x - A[i]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) continue;
    n = n.map(x => x / l);
    const V = p => ({ p, n });
    o.push([V(A), V(A2), V(B)], [V(B), V(A2), V(B2)]);
  }
  return o;
}
function project(tris, o, d) {
  let best = null,
    bt = Infinity;
  const [dx, dy, dz] = d;
  for (const t of tris) {
    const [A, B, C] = [t[0].p, t[1].p, t[2].p],
      e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]],
      px = dy * e2[2] - dz * e2[1],
      py = dz * e2[0] - dx * e2[2],
      pz = dx * e2[1] - dy * e2[0],
      det = e1[0] * px + e1[1] * py + e1[2] * pz;
    if (det < 1e-12) continue;
    const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]],
      u = (s[0] * px + s[1] * py + s[2] * pz) / det;
    if (u < -1e-6 || u > 1.000001) continue;
    const qx = s[1] * e1[2] - s[2] * e1[1],
      qy = s[2] * e1[0] - s[0] * e1[2],
      qz = s[0] * e1[1] - s[1] * e1[0],
      v = (dx * qx + dy * qy + dz * qz) / det;
    if (v < -1e-6 || u + v > 1.000001) continue;
    const h = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
    if (h < bt) {
      bt = h;
      const n = [0, 1, 2].map(k => t[0].n[k] * (1 - u - v) + t[1].n[k] * u + t[2].n[k] * v),
        l = Math.hypot(...n);
      best = { p: [o[0] + dx * h, o[1] + dy * h, o[2] + dz * h], n: n.map(x => x / l) };
    }
  }
  return best;
}
// Views: 2D point -> surface point. side (z,y), front/rear (x,y), top (x,z)
const VIEW = {
  side: (a, b) => [
    [3, b, a],
    [-1, 0, 0],
  ],
  front: (a, b) => [
    [a, b, 4],
    [0, 0, -1],
  ],
  rear: (a, b) => [
    [a, b, -4],
    [0, 0, 1],
  ],
  top: (a, b) => [
    [a, 4, b],
    [0, -1, 0],
  ],
};
const on = (tris, view, a, b) => project(tris, ...VIEW[view](a, b));
function ribbon(tris, view, pts, w = 0.005, step = 0.04, up = 0.0015) {
  // thin strip that follows the surface
  const S = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]],
      n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / step));
    for (let j = i ? 1 : 0; j <= n; j++) S.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]);
  }
  const H = S.map(p => on(tris, view, ...p)),
    out = [];
  let L = null;
  H.forEach((h, i) => {
    if (!h) {
      L = null;
      return;
    }
    const a = H[i - 1] || h,
      b = H[i + 1] || h,
      t = b.p.map((x, k) => x - a.p[k]),
      n = h.n;
    let c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
    const l = Math.hypot(...c) || 1;
    c = c.map(x => ((x / l) * w) / 2);
    const m = h.p.map((x, k) => x + n[k] * up),
      Q = [
        { p: m.map((x, k) => x + c[k]), n },
        { p: m.map((x, k) => x - c[k]), n },
      ];
    if (L) out.push([L[0], L[1], Q[0]], [L[1], Q[1], Q[0]]);
    L = Q;
  });
  return out;
}
function round(pts, r, n = 4) {
  const o = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i],
      f = q => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
          k = Math.min(r, l * 0.48) / l;
        return [lerp(p[0], q[0], k), lerp(p[1], q[1], k)];
      },
      a = f(pts[i - 1]),
      b = f(pts[i + 1]);
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      o.push([0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * p[k] + t * t * b[k]));
    }
  }
  o.push(pts.at(-1));
  return o;
}

const swUV = (g, k) => {
  const u = (KEYS.indexOf(k) + 0.5) / KEYS.length,
    n = g.attributes.position.count,
    a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    a[i * 2] = u;
    a[i * 2 + 1] = 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(a, 2));
  return g;
};
function kitFor(root) {
  // m is a swatch name or a material
  const add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    if (Array.isArray(g)) {
      if (!g.length) return null;
      g = geo(g);
    }
    const k = new THREE.Mesh(typeof m === 'string' ? swUV(g, m) : g, typeof m === 'string' ? pal() : m);
    k.position.set(x, y, z);
    k.rotation.set(rx, ry, rz);
    root.add(k);
    return k;
  };
  return {
    root,
    add,
    rbox: (w, h, d, r, m, x, y, z, rx, ry, rz, s = 1) =>
      add(new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, rx, ry, rz),
    box: (w, h, d, m, x, y, z, rx, ry, rz) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz),
    cyl: (r, l, m, x, y, z, rx, ry, rz, n = 14, r2 = r) =>
      add(new THREE.CylinderGeometry(r, r2, l, n), m, x, y, z, rx, ry, rz),
    ball: (r, m, x, y, z, sx = 1, sy = 1, sz = 1, a = 14, b = 10) => {
      const k = add(new THREE.SphereGeometry(r, a, b), m, x, y, z);
      k.scale.set(sx, sy, sz);
      return k;
    },
    pod: (w, h, d, m, x, y, z, p = 0.75, a = 16, b = 8) => {
      const g = new THREE.SphereGeometry(1, a, b),
        q = g.attributes.position,
        f = (v, s) => (Math.sign(v) * Math.abs(v) ** p * s) / 2;
      for (let i = 0; i < q.count; i++) q.setXYZ(i, f(q.getX(i), w), f(q.getY(i), h), f(q.getZ(i), d));
      g.computeVertexNormals();
      return add(g, m, x, y, z);
    },
    tube: (pts, r, m, n = 16, k = 7, closed = false) => {
      const V = pts.map(p => new THREE.Vector3(...p));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V, closed, 'centripetal'), n, r, k, closed), m);
      if (!closed) for (const e of [V[0], V.at(-1)]) add(new THREE.SphereGeometry(r, k, 2), m, e.x, e.y, e.z);
    },
    ring: (r, t, m, x, y, z, rx, ry, rz, a = 20, b = 5) =>
      add(new THREE.TorusGeometry(r, t, b, a), m, x, y, z, rx, ry, rz),
  };
}
const cellUV = (k, u, v) => {
  const [x, y, w, h] = CELL[k];
  return [(x + u * w) / 1024, 1 - (y + (1 - v) * h) / 512];
};
function decalPlane(add, k, w, h, x, y, z, rx = 0, ry = 0) {
  const g = new THREE.PlaneGeometry(w, h),
    a = g.attributes.uv;
  for (let i = 0; i < a.count; i++) a.setXY(i, ...cellUV(k, a.getX(i), a.getY(i)));
  return add(g, decals(), x, y, z, rx, ry);
}
// Decal that follows the body on both sides (never mirrored). view 'side': u runs to screen right for each side.
function decalSide(add, tris, k, w, h, cz, cy, n = 5) {
  for (const s of [1, -1]) {
    const P = [],
      N = [],
      T = [],
      I = [];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          v = j / n,
          q = on(tris, 'side', cz - s * (u - 0.5) * w, cy + (v - 0.5) * h) || { p: [0.7, cy, cz], n: [1, 0, 0] };
        P.push(s * (q.p[0] + q.n[0] * 0.003), q.p[1] + q.n[1] * 0.003, q.p[2] + q.n[2] * 0.003);
        N.push(s * q.n[0], q.n[1], q.n[2]);
        T.push(...cellUV(k, u, v));
      }
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + 1,
          c = a + n + 1,
          d = c + 1;
        I.push(a, b, d, a, d, c);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
    g.setIndex(I);
    add(g, decals());
  }
}

function wellGeo(r, x0, x1, zc, yc, k, m, y0 = 0.1) {
  // half-tube wheel housing with an inner end wall
  const a0 = Math.asin(clamp((y0 - yc) / r, -1, 1)),
    n = 18,
    t = [];
  const V = (x, a, nn) => ({
    p: [x, yc + Math.sin(a) * r, zc + Math.cos(a) * r],
    n: nn || [0, -Math.sin(a), -Math.cos(a)],
  });
  for (let i = 0; i < n; i++) {
    const a = lerp(a0, Math.PI - a0, i / n),
      b = lerp(a0, Math.PI - a0, (i + 1) / n);
    t.push([V(x0, a), V(x1, b), V(x1, a)], [V(x0, a), V(x0, b), V(x1, b)]);
    const X = [1, 0, 0];
    t.push([{ p: [x0, yc, zc], n: X }, V(x0, b, X), V(x0, a, X)]);
  }
  k.add(t, m);
}

// ---------- wheels ----------
function lathe(pts, n) {
  const g = new THREE.LatheGeometry(
    pts.map(p => new THREE.Vector2(p[0], p[1])),
    n,
  );
  g.rotateZ(-Math.PI / 2);
  return g;
} // [radius, x]
function wheelMesh({ R, W, rim, style, seg = 26, twin = false }) {
  // outer face at +x
  const g = new THREE.Group(),
    k = kitFor(g),
    w = W / 2,
    s = R - rim;
  k.add(
    lathe(
      [
        [rim - 0.006, -w * 0.8],
        [rim + s * 0.45, -w],
        [R - 0.012, -w * 0.88],
        [R, -w * 0.66],
        [R, -w * 0.16],
        [R - 0.009, -w * 0.1],
        [R - 0.009, w * 0.1],
        [R, w * 0.16],
        [R, w * 0.66],
        [R - 0.012, w * 0.88],
        [rim + s * 0.6, w],
        [rim + s * 0.25, w * 0.98],
        [rim - 0.006, w * 0.8],
      ],
      seg,
    ),
    'rubber',
  );
  k.add(
    lathe(
      [
        [rim - 0.02, -w * 0.8],
        [rim - 0.035, 0],
        [rim - 0.03, w * 0.55],
      ].reverse(),
      20,
    ),
    'darkAlloy',
  );
  k.add(
    lathe(
      [
        [rim - 0.028, w * 0.55],
        [rim - 0.016, w * 0.86],
        [rim + 0.004, w * 0.86],
      ].reverse(),
      seg,
    ),
    style === 'steel' ? 'white' : twin ? 'silver' : 'alloy',
  );
  if (style === 'alloy') {
    // six petal windows, each split by a slim vein
    const sh = new THREE.Shape(
      [...Array(30)].map(
        (_, i) =>
          new THREE.Vector2(Math.cos((i / 30) * 6.28319) * (rim - 0.018), Math.sin((i / 30) * 6.28319) * (rim - 0.018)),
      ),
    );
    if (twin)
      for (let i = 0; i < 5; i++) {
        // five pairs of straight spokes: a wide window between the pairs, a slot inside each pair
        const slot = (a, r0, r1, w0, w1) => {
          const h = new THREE.Path(),
            P = (r, b) => [Math.cos(a + b) * r * rim, Math.sin(a + b) * r * rim];
          h.moveTo(...P(r0, -w0));
          h.lineTo(...P(r1, -w1));
          h.quadraticCurveTo(...P(r1 + 0.04, 0), ...P(r1, w1));
          h.lineTo(...P(r0, w0));
          h.closePath();
          sh.holes.push(h);
        };
        slot((i * Math.PI * 2) / 5, 0.4, 0.85, 0.16, 0.34);
        slot(((i + 0.5) * Math.PI * 2) / 5, 0.42, 0.85, 0.075, 0.062);
      }
    else
      for (let i = 0; i < 6; i++)
        for (const e of [-1, 1]) {
          const a = (i * Math.PI) / 3,
            h = new THREE.Path(),
            P = (r, b) => [Math.cos(a + b * e) * r, Math.sin(a + b * e) * r],
            q = rim;
          h.moveTo(...P(q * 0.33, 0.1));
          h.quadraticCurveTo(...P(q * 0.55, 0.06), ...P(q * 0.86, 0.05));
          h.quadraticCurveTo(...P(q * 0.9, 0.2), ...P(q * 0.84, 0.33));
          h.quadraticCurveTo(...P(q * 0.66, 0.43), ...P(q * 0.33, 0.3));
          h.closePath();
          sh.holes.push(h);
        }
    const e = new THREE.ExtrudeGeometry(sh, {
        depth: 0.016,
        bevelEnabled: true,
        bevelSize: 0.004,
        bevelThickness: 0.005,
        bevelSegments: 1,
        curveSegments: 3,
      }),
      p = e.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(p.getX(i), p.getY(i)) / rim;
      p.setZ(i, p.getZ(i) - 0.022 * (1 - r) ** 1.0 - 0.0);
    }
    e.computeVertexNormals();
    e.rotateY(Math.PI / 2);
    {
      const N = e.attributes.normal,
        P = [],
        M = [];
      for (let i = 0; i < p.count; i += 3)
        if (N.getX(i) > -0.3)
          for (let j = i; j < i + 3; j++) {
            P.push(p.getX(j), p.getY(j), p.getZ(j));
            M.push(N.getX(j), N.getY(j), N.getZ(j));
          } // the unseen back is dropped
      const f = new THREE.BufferGeometry();
      f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      f.setAttribute('normal', new THREE.Float32BufferAttribute(M, 3));
      k.add(f, twin ? 'silver' : 'alloy', w * 0.62);
    }
    k.cyl(rim * 0.19, 0.03, 'darkAlloy', w * 0.62 + 0.004, 0, 0, 0, 0, Math.PI / 2, 18);
    k.cyl(rim * 0.13, 0.034, 'chrome', w * 0.62 + 0.004, 0, 0, 0, 0, Math.PI / 2, 14);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 + 0.3;
      k.cyl(
        0.007,
        0.012,
        'steel',
        w * 0.62 + 0.012,
        Math.sin(a) * rim * 0.25,
        Math.cos(a) * rim * 0.25,
        0,
        0,
        Math.PI / 2,
        6,
      );
    }
    k.cyl(rim * 0.74, 0.018, 'steel', w * 0.05, 0, 0, 0, 0, Math.PI / 2, 18);
  } else {
    // pressed steel disc, cream, with slots and a hub cap
    k.add(
      lathe(
        [
          [rim - 0.028, w * 0.5],
          [rim * 0.72, w * 0.62],
          [rim * 0.5, w * 0.28],
          [rim * 0.3, w * 0.3],
          [rim * 0.27, w * 0.75],
          [0, w * 0.82],
        ].reverse(),
        28,
      ),
      'white',
    );
    k.add(
      lathe(
        [
          [rim - 0.028, -w * 0.6],
          [rim * 0.5, -w * 0.3],
          [0, -w * 0.5],
        ],
        20,
      ),
      'steel',
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      k.box(0.008, 0.034, 0.016, 'plastic', w * 0.53, Math.sin(a) * rim * 0.66, Math.cos(a) * rim * 0.66, -a);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.283 + 0.4;
      k.cyl(0.007, 0.014, 'chrome', w * 0.32, Math.sin(a) * rim * 0.4, Math.cos(a) * rim * 0.4, 0, 0, Math.PI / 2, 6);
    }
    k.cyl(rim * 0.16, 0.012, 'chrome', w * 0.82, 0, 0, 0, 0, Math.PI / 2, 14);
  }
  return bake(g).children[0];
}
function addWheel(group, mesh, x, r, z, steer, out) {
  const node = new THREE.Group(),
    m = new THREE.Mesh(mesh.geometry, mesh.material);
  m.castShadow = m.receiveShadow = true;
  if (x < 0) m.rotation.y = Math.PI;
  node.add(m);
  if (steer) {
    const p = new THREE.Group();
    p.position.set(x, r, z);
    p.add(node);
    group.add(p);
    out.steerNodes.push(p);
  } else {
    node.position.set(x, r, z);
    group.add(node);
  }
  out.wheels.push({ node, radius: r, steer });
  return node.parent;
}
const mirrorX = half => {
  const m = half.clone();
  m.scale.x = -1;
  return m;
};

// ---------- contour helpers ----------
const normals2 = c =>
  c.map((p, i) => {
    const a = i ? c[i - 1] : [-c[1][0], c[1][1]],
      b = i < c.length - 1 ? c[i + 1] : [-c.at(-2)[0], c.at(-2)[1]],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz);
    return [-dz / l, dx / l];
  });
const insetC = (c, f) => {
  const N = normals2(c);
  return c.map((p, i) => {
    const d = f(i, N[i]);
    return [Math.max(0, p[0] - N[i][0] * d), p[1] - N[i][1] * d];
  });
};

// ======================= MEKONG H =======================
const HW = { z: 1.325, r: 0.322, x: 0.748, arch: 0.372 };
const H_PLAN = [
  [0, 2.2],
  [0.34, 2.185],
  [0.6, 2.115],
  [0.755, 1.985],
  [0.832, 1.78],
  [0.862, 1.45],
  [0.872, 0.9],
  [0.875, 0],
  [0.872, -0.9],
  [0.862, -1.45],
  [0.835, -1.8],
  [0.765, -2.03],
  [0.62, -2.125],
  [0.36, -2.17],
  [0, -2.185],
];
const hTop = curve([
  [-2.2, 0.985],
  [-1.2, 0.985],
  [0, 0.955],
  [0.6, 0.945],
  [1.1, 0.93],
  [1.6, 0.872],
  [2.0, 0.785],
  [2.2, 0.72],
]);
const hY = (x, z) => hTop(z) + 0.042 * (1 - (x / 0.8) ** 2) * sm(2.15, 1.7, z);
const H_BASE = [
  [0, 1.13],
  [0.34, 1.095],
  [0.58, 0.99],
  [0.715, 0.83],
  [0.77, 0.58],
  [0.783, 0.2],
  [0.787, -0.3],
  [0.785, -0.9],
  [0.77, -1.4],
  [0.74, -1.72],
  [0.665, -1.945],
  [0.52, -2.035],
  [0.3, -2.075],
  [0, -2.09],
];
const H_ROOF = [
  [0, 0.33],
  [0.28, 0.305],
  [0.455, 0.24],
  [0.55, 0.13],
  [0.585, -0.02],
  [0.6, -0.25],
  [0.605, -0.6],
  [0.6, -1.0],
  [0.587, -1.26],
  [0.565, -1.43],
  [0.505, -1.565],
  [0.39, -1.63],
  [0.23, -1.655],
  [0, -1.665],
];
const hRoofY = curve([
  [-1.9, 1.375],
  [-1.3, 1.418],
  [-0.5, 1.437],
  [0, 1.425],
  [0.4, 1.388],
]);
function hatchShells(su, sv) {
  const prof = [
    [0, 0.085, 0.12, 0.1],
    [0.1, 0.04, 0.05, 0.045],
    [0.3, 0.01, 0.006, 0.012],
    [0.52, 0.002, 0, 0],
    [0.68, -0.006, 0.014, -0.004],
    [0.8, 0.012, 0.045, 0.006],
    [0.92, 0.03, 0.1, 0.022],
    [1, 0.072, 0.185, 0.055],
  ];
  const net = prof.map(([h, s, f, r]) => {
    const c = insetC(H_PLAN, (i, n) => {
      const wf = sm(0.25, 0.85, n[1]),
        wr = sm(0.25, 0.85, -n[1]);
      return s * (1 - wf - wr) + f * wf + r * wr;
    });
    return c.map(([x, z]) => {
      const yb = 0.19 + 0.02 * sm(1.7, 2.2, z) + 0.05 * sm(-1.7, -2.2, z);
      return [x, lerp(yb, hY(x, z), h), z];
    });
  });
  const e = net.at(-1);
  for (const a of [0.22, 0.6, 1])
    net.push(
      e.map(([x, , z]) => {
        const zz = lerp(z, z * 0.9, a),
          xx = x * (1 - a);
        return [xx, hY(xx, zz), zz];
      }),
    );
  const flare = ([x, y, z]) => {
    if (x > 0.62)
      for (const s of [1, -1]) {
        const r = Math.hypot(z - s * HW.z, y - HW.r);
        x += 0.013 * Math.exp(-(((r - HW.arch) / 0.06) ** 2)) * sm(0.62, 0.75, x) * sm(0.1, 0.3, y);
      }
    return [x, y, z];
  };
  const lower = surface(net, su, sv, flare);
  const gn = [0, 0.2, 0.45, 0.7, 0.88, 0.96, 1].map(t =>
    H_BASE.map((b, i) => {
      const r = H_ROOF[i],
        q = 0.8 * t ** 1.12 + 0.2 * t ** 7,
        x = lerp(b[0], r[0], q),
        z = lerp(b[1], r[1], q);
      return [x, lerp(hY(b[0], b[1]) - 0.025, hRoofY(r[1]), t), z];
    }),
  );
  const g = gn.at(-1);
  for (const a of [0.12, 0.4, 0.72, 1])
    gn.push(
      g.map(([x, y, z]) => {
        const zz = lerp(z, z * 0.8 - 0.15, a),
          xx = x * (1 - a);
        return [xx, hRoofY(zz) + 0.042 * (1 - (xx / 0.6) ** 2) * sm(0, 0.5, a), zz];
      }),
    );
  if (su > 0.3) for (const k of [8, 5, 3, 1]) gn.splice(k, 1); // traffic version: fewer rows
  const upper = surface(gn, su, sv);
  const poly = H_BASE.map(p => [p[0], p[1]]),
    full = sdPoly([
      ...poly,
      ...poly
        .slice(1, -1)
        .reverse()
        .map(p => [-p[0], p[1]]),
    ]);
  return { lower, upper, inCabin: p => (p[1] > 0.8 ? full(p[0], p[2]) : 1) };
}
const H_DLO = [
  [0.81, 0.985],
  [0.17, 1.36],
  [-0.14, 1.385],
  [-0.93, 1.378],
  [-1.24, 1.335],
  [-1.62, 1.115],
  [-1.56, 1.035],
];
const H_PANES = [
  [
    [0.66, 1.0],
    [0.12, 1.345],
    [-0.215, 1.368],
    [-0.255, 1.012],
  ],
  [
    [-0.335, 1.014],
    [-0.295, 1.368],
    [-0.93, 1.362],
    [-1.1, 1.342],
    [-1.155, 1.035],
  ],
  [
    [-1.215, 1.038],
    [-1.165, 1.332],
    [-1.23, 1.322],
    [-1.585, 1.115],
    [-1.54, 1.05],
  ],
];
const H_WS = [
    [-0.755, 0.98],
    [0.755, 0.98],
    [0.545, 1.395],
    [-0.545, 1.395],
  ],
  H_RW = [
    [-0.6, 1.06],
    [0.6, 1.06],
    [0.455, 1.345],
    [-0.455, 1.345],
  ];
const H_LAMP = [
  [0.43, 0.598],
  [0.7, 0.612],
  [0.83, 0.672],
  [0.8, 0.735],
  [0.66, 0.715],
  [0.43, 0.672],
];
const H_TAIL = [
  [-0.6, 0.842],
  [0.56, 0.842],
  [0.62, 0.775],
  [0.9, 0.785],
  [0.9, 0.905],
  [0.6, 0.905],
  [0.56, 0.888],
  [-0.6, 0.888],
];

// Seats, dashboard, wheel and door trim. H takes the parts that are mirrored, K the rest.
function cabin(H, K, root = K.root) {
  H.box(0.012, 0.66, 2.75, 'trim', 0.735, 0.64, -0.35);
  H.box(0.09, 0.02, 2.55, 'trim', 0.745, 0.955, -0.42);
  H.rbox(0.05, 0.05, 0.62, 0.02, 'fabric', 0.715, 0.7, 0.18);
  H.rbox(0.05, 0.05, 0.5, 0.02, 'fabric', 0.715, 0.7, -0.75);
  K.box(1.47, 0.02, 3.0, 'trim', 0, 0.27, -0.42);
  K.box(1.47, 0.72, 0.02, 'trim', 0, 0.6, 1.0);
  K.box(1.24, 0.02, 0.56, 'trim', 0, 0.955, -1.66);
  K.box(1.42, 0.7, 0.02, 'trim', 0, 0.62, -1.38);
  {
    const sh = new THREE.Shape(
        [
          [0.98, 0.55],
          [0.98, 0.955],
          [0.8, 0.975],
          [0.6, 0.965],
          [0.52, 0.925],
          [0.53, 0.85],
          [0.6, 0.78],
          [0.64, 0.6],
        ].map(p => new THREE.Vector2(-p[0], p[1])),
      ),
      g = new THREE.ExtrudeGeometry(sh, { depth: 1.44, bevelEnabled: false });
    g.rotateY(Math.PI / 2);
    K.add(g, 'trim', -0.72);
  }
  K.rbox(0.26, 0.15, 0.016, 0.008, 'screen', 0, 0.985, 0.565, -0.15);
  K.rbox(0.28, 0.17, 0.014, 0.008, 'gloss', 0, 0.985, 0.574, -0.15);
  K.rbox(0.3, 0.09, 0.12, 0.03, 'gloss', 0.36, 0.97, 0.6, 0.1);
  K.box(0.22, 0.05, 0.004, 'screen', 0.36, 0.972, 0.537, 0.1);
  K.rbox(0.2, 0.26, 0.95, 0.03, 'trim', 0, 0.42, 0.12);
  K.rbox(0.05, 0.1, 0.05, 0.02, 'gloss', 0, 0.6, 0.32);
  K.rbox(1.2, 0.022, 0.012, 0.005, 'chrome', 0, 0.875, 0.525);
  {
    const g = new THREE.Group();
    g.position.set(0.36, 0.9, 0.4);
    g.rotation.x = 0.42;
    root.add(g);
    const w = kitFor(g);
    w.ring(0.178, 0.0145, 'rubber', 0, 0, 0, 0, 0, 0, 26, 6);
    w.rbox(0.13, 0.1, 0.035, 0.015, 'plastic', 0, 0, 0.012);
    w.rbox(0.33, 0.032, 0.014, 0.006, 'steel', 0, 0.005, 0.008, 0, 0, 0, 1);
    w.rbox(0.035, 0.16, 0.014, 0.006, 'steel', 0, -0.09, 0.008, 0, 0, 0, 1);
    w.cyl(0.03, 0.28, 'plastic', 0, 0, 0.15, Math.PI / 2);
  }
  for (const x of [0.36, -0.36]) {
    K.rbox(0.49, 0.15, 0.52, 0.06, 'fabric', x, 0.53, -0.02, -0.08);
    K.rbox(0.47, 0.6, 0.14, 0.06, 'fabric', x, 0.83, -0.33, -0.24);
    K.rbox(0.27, 0.17, 0.1, 0.045, 'fabric', x, 1.2, -0.44, -0.18);
    for (const e of [-0.05, 0.05]) K.cyl(0.007, 0.12, 'steel', x + e, 1.1, -0.415, -0.2, 0, 0, 6);
    for (const e of [-0.2, 0.2]) K.rbox(0.07, 0.5, 0.1, 0.03, 'trim', x + e, 0.82, -0.295, -0.24);
    K.box(0.4, 0.3, 0.3, 'trim', x, 0.38, -0.02);
  }
  K.rbox(1.34, 0.16, 0.5, 0.06, 'fabric', 0, 0.54, -0.93, -0.08);
  K.rbox(1.34, 0.6, 0.14, 0.06, 'fabric', 0, 0.82, -1.25, -0.28);
  for (const x of [-0.42, 0, 0.42]) K.rbox(0.25, 0.13, 0.09, 0.04, 'fabric', x, 1.14, -1.36, -0.2);
  K.rbox(0.24, 0.065, 0.03, 0.015, 'gloss', 0, 1.345, 0.28, -0.15);
  K.cyl(0.008, 0.05, 'gloss', 0, 1.385, 0.295, 0.3, 0, 0, 6);
}

function hatchBody(paint, M, lod) {
  const root = new THREE.Group(),
    half = new THREE.Group(),
    H = kitFor(half),
    K = kitFor(root),
    low = lod === 'low';
  const { lower, upper, inCabin } = low ? hatchShells(0.42, 0.32) : hatchShells(0.09, 0.074),
    inner = low ? null : hatchShells(0.2, 0.13);
  const arch = p =>
    p[0] > 0.5 ? Math.min(...[1, -1].map(s => Math.hypot(p[2] - s * HW.z, p[1] - HW.r))) - HW.arch : 1;
  const X = [-1, 0, 0],
    along = (v, d) => p => [p[0] + v[0] * d, p[1] + v[1] * d, p[2] + v[2] * d];
  // lower body
  let s = split(lower, inCabin),
    B = s.out;
  s = split(B, arch);
  B = s.out;
  if (!low) {
    H.add(walls(s.cut, along(X, 0.06)), paint);
  }
  const lamp = rpoly(H_LAMP, 0.018),
    tail = rpoly(H_TAIL, 0.014);
  if (low) {
    s = split(B, p => (p[2] > 1.6 ? lamp(p[0], p[1]) : 1));
    H.add(s.in, 'white');
    B = s.out;
    s = split(B, p => (p[2] < -1.6 ? tail(p[0], p[1]) : 1));
    H.add(s.in, M.tail);
    B = s.out;
    s = split(B, p => p[1] - 0.27);
    H.add(s.in, 'plastic');
    B = s.out;
    H.add(B, paint);
    s = split(upper, p => (p[2] > 0 && p[1] < 1.42 ? sdPoly(H_WS)(p[0], p[1]) : 1));
    H.add(s.in, 'gloss');
    s = split(s.out, p => (p[2] < -1.5 ? sdPoly(H_RW)(p[0], p[1]) : 1));
    H.add(s.in, 'gloss');
    s = split(s.out, p => (p[0] > 0.5 ? sdPoly(H_DLO)(p[2], p[1]) : 1));
    H.add(s.in, 'gloss');
    H.add(s.out, paint);
    root.add(half, mirrorX(half));
    return { root, K };
  }
  const under = split(B, p => p[1] - (0.262 + 0.05 * sm(-1.7, -2.05, p[2]) + 0.0 * p[2]));
  H.add(under.in, 'plastic');
  B = under.out;
  // headlamps: housing 6 cm deep, two lens barrels, light blade, clear cover
  s = split(B, p => (p[2] > 1.55 ? lamp(p[0], p[1]) : 1));
  B = s.out;
  const back = d => (p, n) => [p[0] - n[0] * d * 0.5, p[1], p[2] - d];
  H.add(walls(s.cut, back(0.055)), 'gloss');
  H.add(shift(s.in, back(0.055)), 'darkAlloy');
  H.add(
    shift(s.in, (p, n) => [p[0] - n[0] * 0.002, p[1] - n[1] * 0.002, p[2] - n[2] * 0.002]),
    M.clear,
  );
  for (const [x, y] of [
    [0.5, 0.64],
    [0.6, 0.65],
    [0.695, 0.665],
  ]) {
    const q = on(lower, 'front', x, y),
      z = q.p[2] - 0.034;
    H.cyl(0.027, 0.04, 'chrome', x, y, z - 0.006, Math.PI / 2, 0, 0, 14, 0.02);
    H.ball(0.0215, M.head, x, y, z + 0.01, 1, 1, 0.6, 12, 6);
  }
  H.add(
    ribbon(
      lower,
      'front',
      [
        [0.445, 0.685],
        [0.66, 0.704],
        [0.79, 0.722],
      ],
      0.01,
      0.03,
      -0.004,
    ),
    M.head,
  );
  H.add(
    ribbon(
      lower,
      'front',
      [
        [0.445, 0.608],
        [0.695, 0.621],
        [0.775, 0.66],
      ],
      0.007,
      0.03,
      -0.004,
    ),
    M.head,
  );
  // slim bridge between the lamps
  s = split(B, p =>
    p[2] > 1.8
      ? rpoly(
          [
            [-0.45, 0.612],
            [0.45, 0.612],
            [0.45, 0.666],
            [-0.45, 0.666],
          ],
          0.01,
        )(p[0], p[1])
      : 1,
  );
  B = s.out;
  H.add(walls(s.cut, back(0.02)), 'gloss');
  H.add(shift(s.in, back(0.02)), 'gloss');
  H.add(
    ribbon(
      lower,
      'front',
      [
        [0, 0.639],
        [0.425, 0.639],
      ],
      0.006,
      0.05,
      -0.006,
    ),
    'chrome',
  );
  // lower intake with blades, corner vents
  s = split(B, p =>
    p[2] > 1.8
      ? rpoly(
          [
            [-0.58, 0.285],
            [0.58, 0.285],
            [0.5, 0.455],
            [-0.5, 0.455],
          ],
          0.03,
        )(p[0], p[1])
      : 1,
  );
  B = s.out;
  H.add(walls(s.cut, back(0.05)), 'plastic');
  H.add(shift(s.in, back(0.05)), 'rubber');
  for (const y of [0.322, 0.354, 0.386, 0.418]) {
    const e = 0.53 - (y - 0.3) * 0.4;
    H.add(
      ribbon(
        lower,
        'front',
        [
          [0, y],
          [e, y],
        ],
        0.011,
        0.06,
        -0.018,
      ),
      'steel',
    );
  }
  s = split(B, p =>
    p[2] > 1.6
      ? rpoly(
          [
            [0.655, 0.33],
            [0.76, 0.36],
            [0.785, 0.5],
            [0.7, 0.48],
          ],
          0.015,
        )(p[0], p[1])
      : 1,
  );
  B = s.out;
  H.add(walls(s.cut, back(0.035)), 'gloss');
  H.add(shift(s.in, back(0.035)), 'rubber');
  {
    const q = on(lower, 'front', 0.715, 0.42);
    H.box(0.012, 0.08, 0.01, M.head, 0.715, 0.42, q.p[2] - 0.018, 0, 0.7, 0.15);
  }
  // tail lamps: full-width bar, stepped inner elements
  const fwd = d => (p, n) => [p[0] - n[0] * d, p[1], p[2] + d * clamp(-n[2] * 2)];
  s = split(B, p => (p[2] < -1.72 ? tail(p[0], p[1]) : 1));
  B = s.out;
  H.add(walls(s.cut, fwd(0.014)), 'gloss');
  const t2 = split(shift(s.in, fwd(0.014)), p =>
    rpoly(
      [
        [0.655, 0.812],
        [0.74, 0.812],
        [0.74, 0.835],
        [0.655, 0.835],
      ],
      0.006,
    )(p[0], p[1]),
  );
  H.add(t2.out, M.tail);
  H.add(t2.in, 'white');
  H.add(
    ribbon(
      lower,
      'rear',
      [
        [0.8, 0.858],
        [0.64, 0.858],
        [0.56, 0.865],
        [0, 0.865],
      ],
      0.009,
      0.05,
      -0.008,
    ),
    M.tail,
  );
  for (const y of [0.805, 0.848, 0.888])
    H.add(
      ribbon(
        lower,
        'rear',
        [
          [0.605, y],
          [0.7, y],
          [0.82, y + 0.004],
        ],
        0.005,
        0.03,
        -0.002,
      ),
      'gloss',
    );
  // plate recess on the tailgate, rear reflectors, lower diffuser
  s = split(B, p =>
    p[2] < -1.9
      ? rpoly(
          [
            [-0.31, 0.555],
            [0.31, 0.555],
            [0.28, 0.735],
            [-0.28, 0.735],
          ],
          0.02,
        )(p[0], p[1])
      : 1,
  );
  B = s.out;
  H.add(
    walls(s.cut, p => [p[0], p[1], -2.135]),
    paint,
  );
  H.add(
    shift(s.in, p => [p[0], p[1], -2.135]),
    'plastic',
  );
  s = split(B, p =>
    p[2] < -1.8
      ? rpoly(
          [
            [-0.56, 0.325],
            [0.56, 0.325],
            [0.52, 0.42],
            [-0.52, 0.42],
          ],
          0.03,
        )(p[0], p[1])
      : 1,
  );
  B = s.out;
  H.add(walls(s.cut, along([0, 0, 1], 0.03)), 'plastic');
  H.add(shift(s.in, along([0, 0, 1], 0.03)), 'plastic');
  H.add(
    ribbon(
      lower,
      'rear',
      [
        [0.585, 0.445],
        [0.665, 0.447],
        [0.745, 0.452],
      ],
      0.02,
      0.03,
      0.003,
    ),
    M.tail,
  );
  H.add(B, paint);
  K.box(0.045, 0.02, 0.02, 'white', 0.16, 0.725, -2.145);
  K.box(0.045, 0.02, 0.02, 'white', -0.16, 0.725, -2.145);
  for (const x of [-0.27, 0.27]) K.box(0.012, 0.11, 0.035, 'plastic', x, 0.32, -2.15);
  // shut lines
  const line = (v, pts, w = 0.0055, t = lower) => H.add(ribbon(t, v, pts, w, 0.035), 'rubber');
  line(
    'side',
    round(
      [
        [0.735, 0.945],
        [0.8, 0.7],
        [0.79, 0.4],
        [0.7, 0.305],
        [-0.27, 0.305],
        [-0.27, 0.955],
      ],
      0.08,
    ),
  );
  line(
    'side',
    round(
      [
        [-0.27, 0.305],
        [-0.78, 0.305],
        [-0.96, 0.42],
        [-1.07, 0.74],
        [-1.17, 0.975],
      ],
      0.1,
    ),
  );
  line('side', [
    [1.82, 0.725],
    [1.735, 0.7],
    [1.692, 0.56],
  ]);
  line('side', [
    [-1.7, 0.57],
    [-1.76, 0.74],
    [-1.8, 0.78],
  ]);
  line(
    'top',
    round(
      [
        [0.0, 2.035],
        [0.45, 1.985],
        [0.625, 1.86],
        [0.7, 1.55],
        [0.735, 1.0],
      ],
      0.1,
    ),
    0.006,
  );
  line(
    'rear',
    round(
      [
        [0, 0.5],
        [0.5, 0.5],
        [0.6, 0.56],
        [0.655, 0.775],
      ],
      0.06,
    ),
  );
  line('rear', [
    [0.655, 0.905],
    [0.64, 0.97],
  ]);
  line(
    'side',
    [
      [0.6, 0.322],
      [-0.75, 0.322],
    ],
    0.003,
  );
  {
    const q = on(lower, 'side', -1.52, 0.8);
    H.add(new THREE.RingGeometry(0.066, 0.071, 28), 'rubber', q.p[0] + 0.003, 0.8, -1.52, 0, Math.PI / 2 - 0.05, 0);
  }
  // door handles
  for (const [z, y] of [
    [-0.13, 0.815],
    [-1.0, 0.835],
  ]) {
    const q = on(lower, 'side', z, y);
    H.ball(0.05, 'rubber', q.p[0] - 0.001, y - 0.004, z + 0.01, 0.07, 0.5, 1.1, 10, 6);
    H.rbox(0.018, 0.024, 0.175, 0.009, paint, q.p[0] + 0.017, y, z, 0, 0, 0);
    for (const e of [-0.066, 0.066]) H.box(0.03, 0.016, 0.02, paint, q.p[0] + 0.004, y, z + e);
  }
  // glasshouse
  const pane = H_PANES.map(p => rpoly(p, 0.025)),
    trim = rpoly(H_DLO, 0.03),
    ws = rpoly(H_WS, 0.05),
    rw = rpoly(H_RW, 0.05);
  const isWS = p => (p[2] > 0 && p[1] < 1.42 ? ws(p[0], p[1]) : 1),
    isRW = p => (p[2] < -1.6 ? rw(p[0], p[1]) : 1);
  const glass = [],
    frit = [],
    cuts = [];
  let U = upper;
  for (const [f, w] of [
    [isWS, 0.03],
    [isRW, 0.028],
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
    H.add(flip(shift(split(inner.lower, p => (inCabin(p) < 0 ? -1 : p[1] - 0.82)).out, inward(0.012))), 'trim');
  }
  {
    const e = (v, pts, r, inn = 1) => {
        const q = ribbon(upper, v, round(pts, r, 5), 0.018, 0.06, 0.0025);
        H.add(q, 'gloss');
        if (inn)
          H.add(
            flip(shift(ribbon(upper, v, round(pts, r, 5), 0.05, 0.08, 0), inward(v === 'side' ? 0.034 : 0.028))),
            'trim',
          );
      },
      h = ([, b, t]) => [[0, b[1]], b, t, [0, t[1]]],
      D = H_DLO;
    e('front', h(H_WS), 0.085);
    e('rear', h(H_RW), 0.085);
    e('side', [D[6], D[5], D[4], D[3], D[2], D[1], D[0]], 0.06);
  }
  H.add(
    ribbon(
      upper,
      'side',
      [
        [0.7, 0.988],
        [-1.59, 1.033],
      ],
      0.012,
      0.05,
      0.003,
    ),
    'chrome',
  );

  // roof: rails, spoiler, fin
  H.tube(
    [
      [0.555, 1.442, 0.0],
      [0.567, 1.468, -0.12],
      [0.572, 1.478, -0.6],
      [0.566, 1.462, -1.12],
      [0.552, 1.435, -1.27],
    ],
    0.011,
    'gloss',
    12,
    5,
  );
  {
    const P = [
        [0, -1.57],
        [0.3, -1.56],
        [0.47, -1.5],
        [0.538, -1.4],
      ],
      v = [],
      tr = [];
    for (let i = 0; i <= 12; i++) {
      const c = herm(
          P.map(p => [p[0], 0, p[1]]),
          [0, 0.3, 0.49, 0.62],
          Math.min(2, Math.floor(i / 4)),
          i / 4 - Math.min(2, Math.floor(i / 4)),
        ),
        y = hRoofY(c[2]) + 0.042 * (1 - (c[0] / 0.6) ** 2),
        d = 0.185 - 0.11 * (i / 12) ** 2,
        zb = c[2] - d;
      v.push([
        [c[0], y + 0.003, c[2] + 0.05],
        [c[0], y + 0.016, c[2] - d * 0.45],
        [c[0] * 1.0, y + 0.01, zb],
        [c[0], y - 0.012, zb - 0.004],
        [c[0] * 0.99, y - 0.028, zb + 0.03],
        [c[0] * 0.96, y - 0.04, c[2] + 0.02],
      ]);
    }
    const flat = (a, b, c) => {
      const A = new THREE.Vector3(...a),
        n = new THREE.Vector3(...b)
          .sub(A)
          .cross(new THREE.Vector3(...c).sub(A))
          .normalize()
          .toArray();
      return [a, b, c].map(p => ({ p, n }));
    };
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 5; j++)
        tr.push(flat(v[i][j], v[i + 1][j], v[i + 1][j + 1]), flat(v[i][j], v[i + 1][j + 1], v[i][j + 1]));
    for (let j = 1; j < 5; j++) tr.push(flat(v[12][0], v[12][j + 1], v[12][j]));
    const g = geo(tr);
    H.add(g, paint);
    H.add(
      ribbon(
        tr,
        'rear',
        [
          [0, 1.392],
          [0.14, 1.391],
        ],
        0.01,
        0.05,
        0.002,
      ),
      M.tail,
    );
  }
  K.rbox(0.035, 0.05, 0.13, 0.016, 'gloss', 0, hRoofY(-1.36) + 0.058, -1.36, -0.25, 0, 0);
  // cowl, wipers
  H.add(
    ribbon(
      upper,
      'front',
      [
        [0, 0.985],
        [0.35, 0.985],
        [0.62, 0.985],
      ],
      0.035,
      0.05,
      0.004,
    ),
    'plastic',
  );
  {
    const wp = (a, b, k = K) => {
      const pt = (x, y, u) => {
        const q = on(upper, 'front', Math.abs(x), y);
        return q.p.map((c, i) => (i || x >= 0 ? c : -c) + (i || x >= 0 ? q.n[i] : -q.n[i]) * u);
      };
      k.tube(
        [pt(...a, 0.012), pt(lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5), 0.022), pt(...b, 0.016)],
        0.006,
        'plastic',
        8,
        5,
      );
      const c = lerp(a[0], b[0], 0.35),
        d = lerp(a[1], b[1], 0.35) + 0.012;
      k.tube(
        [pt(c, d, 0.006), pt((c + b[0]) / 2, (d + b[1]) / 2 + 0.012, 0.006), pt(b[0] + 0.06, b[1] + 0.02, 0.006)],
        0.005,
        'rubber',
        8,
        4,
      );
    };
    wp([0.52, 1.0], [-0.02, 1.035]);
    wp([-0.06, 1.0], [-0.54, 1.04]);
  }
  {
    const q = on(upper, 'rear', 0, 1.065);
    K.cyl(0.02, 0.03, 'plastic', 0, 1.055, q.p[2] - 0.008, Math.PI / 2, 0, 0, 12);
    K.box(0.3, 0.012, 0.012, 'plastic', 0.14, 1.075, on(upper, 'rear', 0.14, 1.075).p[2] - 0.012, 0, 0.05, 0.07);
  }
  // mirrors
  {
    const m = H.pod(0.215, 0.145, 0.15, paint, 0.945, 1.045, 0.6, 0.7);
    m.rotation.set(0, -0.16, 0.05);
    const e = H.pod(0.2, 0.13, 0.06, 'gloss', 0.943, 1.043, 0.54, 0.55, 14, 6);
    e.rotation.set(0, -0.16, 0.05);
    H.add(new THREE.CircleGeometry(0.086, 20), 'chrome', 0.943, 1.043, 0.5085, 0, Math.PI - 0.16, 0).scale.set(
      1,
      0.62,
      1,
    );
    H.tube(
      [
        [0.765, 0.985, 0.625],
        [0.82, 0.975, 0.62],
        [0.9, 1.005, 0.6],
      ],
      0.022,
      'gloss',
      6,
      7,
    );
    H.box(0.075, 0.009, 0.006, 'amber', 0.985, 1.045, 0.672, 0, 0.35, 0);
  }
  // wheel housings and floor
  for (const z of [1, -1]) wellGeo(HW.arch + 0.014, 0.52, 0.846, z * HW.z, HW.r, H, 'rubber', 0.19);
  {
    const c = insetC(H_PLAN, () => 0.1).filter((_, i) => true),
      sh = new THREE.Shape();
    sh.moveTo(0, c[0][1]);
    for (const p of c.slice(1)) {
      const wz = Math.abs(Math.abs(p[1]) - HW.z) < 0.3;
      sh.lineTo(wz ? 0.52 : p[0], p[1]);
    }
    const g = new THREE.ShapeGeometry(sh);
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    const g2 = g.clone();
    H.add(g, 'rubber', 0, 0.215, 0);
    const q = H.add(g2, 'rubber', 0, 0.215, 0);
    q.scale.y = 1;
  }
  cabin(H, K);
  // plates and badge
  K.box(0.47, 0.125, 0.008, 'plastic', 0, 0.515, 2.198);
  decalPlane(K.add, 'plate', 0.44, 0.115, 0, 0.515, 2.2035);
  K.box(0.47, 0.125, 0.008, 'plastic', 0, 0.645, -2.142);
  decalPlane(K.add, 'plate', 0.44, 0.115, 0, 0.645, -2.1475, 0, Math.PI);
  {
    const q = on(lower, 'rear', 0.4, 0.8);
    decalPlane(K.add, 'mekong', 0.2, 0.043, 0.43, 0.795, q.p[2] - 0.006, 0, Math.PI - 0.1);
  }
  root.add(half, mirrorX(half));
  return { root, K };
}
export function makeHatch(o = {}) {
  const M = { head: headMat(), tail: tailMat(), glass: glassMat(), clear: clearMat() },
    paint = paintMat(o.color ?? 0x124a7d);
  const group = bake(hatchBody(paint, M).root),
    out = {
      group,
      wheels: [],
      steerNodes: [],
      tail: M.tail,
      head: M.head,
      size: { w: 1.75, l: 4.39, h: 1.49 },
      eye: [0.36, 1.2, -0.12],
      name: 'Ah Poy',
    };
  const w = wheelMesh({ R: HW.r, W: 0.205, rim: 0.222, style: 'alloy' });
  for (const z of [1, -1]) for (const x of [1, -1]) addWheel(group, w, x * HW.x, HW.r, z * HW.z, z > 0, out);
  group.name = out.name;
  return out;
}

// ======================= ROMDOUL 3 =======================
const TW = { z: 1.025, r: 0.235, x: 0.575, arch: 0.292 };
const T_PLAN = [
  [0, 1.44],
  [0.2, 1.42],
  [0.38, 1.345],
  [0.51, 1.215],
  [0.59, 1.03],
  [0.64, 0.78],
  [0.668, 0.45],
  [0.685, 0],
  [0.692, -0.6],
  [0.692, -1.1],
  [0.675, -1.4],
  [0.6, -1.555],
  [0.42, -1.612],
  [0, -1.63],
];
const T_ROOF = [
  [0, 1.03],
  [0.19, 1.015],
  [0.355, 0.965],
  [0.47, 0.87],
  [0.54, 0.74],
  [0.578, 0.58],
  [0.6, 0.36],
  [0.615, 0],
  [0.622, -0.6],
  [0.622, -1.05],
  [0.608, -1.3],
  [0.55, -1.44],
  [0.4, -1.495],
  [0, -1.51],
];
const BELT = 0.98,
  HEAD = 1.6;
function tukShells(su, sv) {
  const rows = [
      [0, 0.05, 0.14, 0.06],
      [0.13, 0.014, 0.05, 0.02],
      [0.4, 0, 0.004, 0],
      [0.72, 0, 0.02, 0],
      [1, 0.016, 0.115, 0.02],
    ],
    bl = (s, f, r) => (i, n) => {
      const a = sm(0.2, 0.85, n[1]),
        b = sm(0.2, 0.85, -n[1]);
      return s * (1 - a - b) + f * a + r * b;
    };
  const base = insetC(T_PLAN, bl(...rows.at(-1).slice(1)));
  const net = rows.map(([h, ...c]) =>
    insetC(T_PLAN, bl(...c)).map(([x, z]) => [x, lerp(0.3 + 0.225 * sm(0.62, 1.1, z), BELT, h), z]),
  );
  const lower = surface(net, su, sv);
  const upper = surface(
    [0, 0.3, 0.65, 0.9, 1].map(t =>
      base.map((b, i) => {
        const r = T_ROOF[i],
          q = 0.85 * t ** 1.1 + 0.15 * t ** 6;
        return [lerp(b[0], r[0], q), lerp(BELT, HEAD + 0.03, t), lerp(b[1], r[1], q)];
      }),
    ),
    su,
    sv,
  );
  const rf = [
    [-0.028, 1.582, 0],
    [-0.036, 1.612, 0],
    [-0.026, 1.652, 0],
    [0.012, 1.69, 0],
    [0.012, 1.752, 0.32],
    [0.012, 1.8, 0.7],
    [0.012, 1.812, 1],
  ].map(([d, y, a]) =>
    insetC(T_ROOF, () => d).map(([x, z]) => {
      const zz = lerp(z, z * 0.62 - 0.06, a);
      return [
        x * (1 - a),
        y - 0.045 * sm(-0.1, 1.1, zz) * sm(0, 0.4, a) - 0.035 * sm(-0.5, -1.5, zz) * sm(0, 0.4, a),
        zz,
      ];
    }),
  );
  const BOW = [0.62, 0.1, -0.42, -0.94]; // the fabric sags a little between the frame bows
  const roof = surface(rf, su, sv, ([x, y, z]) => {
    if (y > 1.7) {
      const c = (z - 0.1) / 0.52;
      y -= 0.011 * Math.sin(Math.PI * c) ** 2 * sm(1.7, 1.76, y) * (z < 0.75 && z > -1.1 ? 1 : 0);
    }
    return [x, y, z];
  });
  return { lower, upper, roof, base, BOW };
}
const T_OPEN = [
    [-0.6, 0.5],
    [0.755, 0.5],
    [0.6, 1.565],
    [-0.6, 1.565],
  ],
  T_WS = [
    [-0.565, 1.02],
    [0.565, 1.02],
    [0.485, 1.55],
    [-0.485, 1.55],
  ],
  T_RW = [
    [-0.42, 1.1],
    [0.42, 1.1],
    [0.39, 1.46],
    [-0.39, 1.46],
  ],
  T_QW = [
    [-0.72, 1.07],
    [-0.72, 1.47],
    [-1.2, 1.47],
    [-1.24, 1.07],
  ];
function tukBody(paint, cream, M, lod) {
  const root = new THREE.Group(),
    half = new THREE.Group(),
    H = kitFor(half),
    K = kitFor(root),
    low = lod === 'low';
  const { lower, upper, roof, base, BOW } = low ? tukShells(0.2, 0.16) : tukShells(0.08, 0.066),
    inner = low ? null : tukShells(0.17, 0.15);
  const drv = rpoly(
      [
        [0.1, 0.385],
        [0.6, 0.385],
        [0.665, 0.6],
        [0.752, 0.98],
        [0.8, 1.3],
        [0.1, 1.3],
      ],
      0.06,
    ),
    psg = rpoly(
      [
        [-0.58, 0.8],
        [0.06, 0.8],
        [0.06, 1.3],
        [-0.58, 1.3],
      ],
      0.05,
    ),
    open = rpoly(T_OPEN, 0.07);
  const arch = p => (p[0] > 0.4 ? Math.hypot(p[2] + TW.z, p[1] - TW.r) - TW.arch : 1);
  let s = split(lower, arch),
    L = s.out;
  const cutsA = s.cut;
  if (low) {
    s = split(L, p => (p[0] > 0.4 ? drv(p[2], p[1]) : 1));
    L = s.out;
    H.add(s.in, 'rubber');
    s = split(L, p => (p[2] > 1.1 ? Math.hypot(p[0] - 0.3, p[1] - 0.74) - 0.085 : 1));
    L = s.out;
    H.add(s.in, 'white');
    s = split(L, p =>
      p[2] < -1.3
        ? rpoly(
            [
              [0.45, 0.7],
              [0.63, 0.7],
              [0.63, 0.82],
              [0.45, 0.82],
            ],
            0.02,
          )(p[0], p[1])
        : 1,
    );
    L = s.out;
    H.add(s.in, M.tail);
    s = split(L, p => 0.875 - p[1]);
    H.add(s.in, 'white');
    H.add(s.out, paint);
    s = split(upper, p => (p[0] > 0.35 ? open(p[2], p[1]) : 1));
    H.add(s.in, 'rubber');
    let U = s.out;
    s = split(U, p => (p[2] > 0.6 ? sdPoly(T_WS)(p[0], p[1]) : 1));
    H.add(s.in, 'gloss');
    s = split(s.out, p => (p[2] < -1.3 ? sdPoly(T_RW)(p[0], p[1]) : 1));
    H.add(s.in, 'gloss');
    H.add(s.out, 'white');
    H.add(roof, 'canvas');
    root.add(half, mirrorX(half));
    K.box(0.03, 1.2, 0.03, 'white', 0.665, 0.98, 0.08);
    K.box(0.03, 1.2, 0.03, 'white', -0.665, 0.98, 0.08);
    return { root, K };
  }
  H.add(
    walls(cutsA, p => [p[0] - 0.05, p[1], p[2]]),
    paint,
  );
  const openCuts = [];
  s = split(L, p => (p[0] > 0.4 ? drv(p[2], p[1]) : 1));
  L = s.out;
  openCuts.push(...s.cut);
  s = split(L, p => (p[0] > 0.4 ? psg(p[2], p[1]) : 1));
  L = s.out;
  openCuts.push(...s.cut);
  {
    let I = split(inner.lower, arch).out;
    for (const f of [drv, psg]) I = split(I, p => (p[0] > 0.4 ? f(p[2], p[1]) : 1)).out;
    H.add(flip(shift(split(I, p => p[1] - 0.34).out, inward(0.026))), 'liner');
  }
  H.add(walls(openCuts, inward(0.026)), 'plastic');
  // headlamp bowls
  const lx = 0.31,
    ly = 0.735,
    lr = 0.088;
  s = split(L, p => (p[2] > 1 ? Math.hypot(p[0] - lx, p[1] - ly) - lr : 1));
  L = s.out;
  {
    const q = on(lower, 'front', lx, ly),
      n = new THREE.Vector3(...q.n),
      g = new THREE.Group();
    g.position.set(...q.p);
    g.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(n.x * 0.55, n.y * 0.3, 1).normalize(),
    );
    half.add(g);
    const k = kitFor(g);
    H.add(
      walls(s.cut, p => [p[0], p[1], q.p[2] - 0.06]),
      'plastic',
    );
    k.ring(0.092, 0.0165, 'chrome', 0, 0, 0.008, 0, 0, 0, 26, 7);
    const bowl = lathe(
      [
        [0.094, 0.012],
        [0.08, -0.012],
        [0.055, -0.034],
        [0.0, -0.044],
      ],
      22,
    );
    bowl.rotateY(-Math.PI / 2);
    k.add(bowl, 'chrome');
    const lens = new THREE.SphereGeometry(0.16, 22, 3, 0, Math.PI * 2, 0, 0.585);
    lens.rotateX(Math.PI / 2);
    k.add(lens, M.clear, 0, 0, -0.118);
    k.ball(0.036, M.head, 0, 0, -0.004, 1, 1, 0.5, 18, 10);
    k.ring(0.06, 0.006, M.head, 0, 0, -0.012, 0, 0, 0, 22, 5);
  }
  // indicators, tail lamps
  {
    const q = on(lower, 'front', 0.475, 0.735);
    H.ball(0.034, 'amber', 0.475, 0.735, q.p[2] - 0.006, 0.9, 1.25, 0.75, 14, 10).rotation.y = 0.75;
    H.ring(0.036, 0.005, 'chrome', 0.475, 0.735, q.p[2] + 0.002, 0, 0.8, 0, 18, 5).scale.set(0.9, 1.25, 1);
  }
  s = split(L, p =>
    p[2] < -1.2
      ? rpoly(
          [
            [0.475, 0.6],
            [0.6, 0.6],
            [0.6, 0.83],
            [0.475, 0.83],
          ],
          0.03,
        )(p[0], p[1])
      : 1,
  );
  L = s.out;
  const inn = d => (p, n) => [p[0] - n[0] * d, p[1], p[2] - n[2] * d];
  H.add(walls(s.cut, inn(0.018)), 'gloss');
  {
    let r = split(shift(s.in, inn(0.012)), p => p[1] - 0.668);
    H.add(r.in, 'amber');
    r = split(r.out, p => p[1] - 0.7);
    H.add(r.in, 'white');
    H.add(r.out, M.tail);
    for (const y of [0.668, 0.7])
      H.add(
        ribbon(
          lower,
          'rear',
          [
            [0.476, y],
            [0.6, y],
          ],
          0.006,
          0.03,
          -0.008,
        ),
        'gloss',
      );
    const q = on(lower, 'rear', 0.537, 0.768);
    H.ring(0.034, 0.006, M.tail, 0.537, 0.768, q.p[2] + 0.008, 0, 0.3, 0, 20, 6);
  }
  // engine louvres and plate at the rear
  s = split(L, p =>
    p[2] < -1.4
      ? rpoly(
          [
            [-0.36, 0.375],
            [0.36, 0.375],
            [0.36, 0.545],
            [-0.36, 0.545],
          ],
          0.02,
        )(p[0], p[1])
      : 1,
  );
  L = s.out;
  H.add(
    walls(s.cut, p => [p[0], p[1], p[2] + 0.03]),
    'plastic',
  );
  H.add(
    shift(s.in, p => [p[0], p[1], p[2] + 0.03]),
    'rubber',
  );
  for (const y of [0.398, 0.428, 0.458, 0.488, 0.518]) K.box(0.7, 0.018, 0.016, 'plastic', 0, y, -1.602, 0.6);
  // two-tone split and pinstripe
  const bandY = 0.872;
  s = split(L, p => bandY - p[1]);
  H.add(s.in, cream);
  H.add(s.out, paint);
  const lineV = (v, pts, m = 'rubber', w = 0.006) => H.add(ribbon(L, v, pts, w, 0.035), m);
  lineV(
    'front',
    [
      [0, bandY],
      [0.5, bandY],
    ],
    'chrome',
    0.009,
  );
  lineV(
    'side',
    [
      [1.1, bandY],
      [0.61, bandY],
    ],
    'chrome',
    0.009,
  );
  lineV(
    'side',
    [
      [-0.585, bandY],
      [-1.52, bandY],
    ],
    'chrome',
    0.009,
  );
  lineV(
    'rear',
    [
      [0, bandY],
      [0.62, bandY],
    ],
    'chrome',
    0.009,
  );
  // passenger door: shut line, rail, handle, hinge
  lineV(
    'side',
    round(
      [
        [-0.53, 0.795],
        [-0.53, 0.4],
        [0.045, 0.4],
        [0.045, 0.795],
      ],
      0.05,
    ),
  );
  H.tube(
    [-0.55, -0.35, -0.1, 0.05].map(z => [on(lower, 'side', z, 0.79).p[0] - 0.012, 0.806, z]),
    0.017,
    'plastic',
    12,
    8,
  );
  {
    const x = on(lower, 'side', -0.44, 0.7).p[0];
    H.rbox(0.018, 0.028, 0.12, 0.008, 'chrome', x + 0.018, 0.72, -0.43);
    H.box(0.02, 0.018, 0.018, 'plastic', x + 0.006, 0.72, -0.385);
    H.box(0.02, 0.018, 0.018, 'plastic', x + 0.006, 0.72, -0.475);
    for (const y of [0.5, 0.68]) H.cyl(0.011, 0.06, 'steel', x + 0.004, y, 0.047, 0, 0, 0, 8);
  }
  H.add(
    ribbon(
      lower,
      'side',
      [
        [-0.45, 0.56],
        [-0.02, 0.56],
      ],
      0.014,
      0.05,
      0.004,
    ),
    cream,
  ); // pressed rib on the door
  // front crest line and bumper
  lineV('top', [
    [0, 1.355],
    [0.001, 1.356],
  ]);
  {
    const bx = (x, d = 0.03) => {
      const q = on(lower, 'front', Math.abs(x), 0.575);
      return [x, 0.555, q.p[2] + d];
    };
    K.tube(
      [-0.5, -0.4, -0.2, 0, 0.2, 0.4, 0.5].map(x => bx(x)),
      0.021,
      'chrome',
      22,
      7,
    );
    for (const x of [-0.27, 0.27]) K.cyl(0.012, 0.09, 'plastic', x, 0.557, bx(x)[2] - 0.04, Math.PI / 2, 0, 0, 8);
  }
  H.add(
    ribbon(
      lower,
      'side',
      [
        [0.62, 0.33],
        [-0.7, 0.33],
      ],
      0.05,
      0.06,
      0.004,
    ),
    'plastic',
  );
  // belt line
  H.tube(
    base
      .slice(0, 5)
      .map(([x, z]) => [x, BELT, z])
      .concat([
        [0.605, BELT, 0.9],
        [0.624, BELT, 0.775],
      ]),
    0.0125,
    'plastic',
    18,
    5,
  );
  H.tube([[0.678, BELT, -0.6], ...base.slice(9).map(([x, z]) => [x, BELT, z])], 0.0125, 'plastic', 16, 5);
  H.tube(
    base.slice(0, 6).map(([x, z]) => [Math.max(0, x - 0.024 * (x > 0)), BELT, z - 0.022]),
    0.014,
    'plastic',
    12,
    4,
  );
  H.tube(
    [
      [0.654, BELT, -0.61],
      ...insetC(base, () => 0.024)
        .slice(9)
        .map(([x, z]) => [x, BELT, z]),
    ],
    0.014,
    'liner',
    10,
    4,
  );
  // upper body
  s = split(upper, p => (p[0] > 0.35 ? open(p[2], p[1]) : 1));
  let U = s.out;
  const uc = [...s.cut],
    gl = [];
  const fw = rpoly(T_WS, 0.06),
    fr = rpoly(T_RW, 0.06),
    fq = rpoly(T_QW, 0.06),
    regs = [
      p => (p[0] > 0.35 ? open(p[2], p[1]) : 1),
      p => (p[2] > 0.6 ? fw(p[0], p[1]) : 1),
      p => (p[2] < -1.35 ? fr(p[0], p[1]) : 1),
      p => (p[0] > 0.5 ? fq(p[2], p[1]) : 1),
    ];
  for (const f of regs.slice(1)) {
    s = split(U, f);
    U = s.out;
    gl.push(...s.in);
    uc.push(...s.cut);
  }
  const halfPath = ([, b, t]) => [[0, b[1]], b, t, [0, t[1]]],
    seal = (v, pts, r, w = 0.026) => {
      const q = ribbon(upper, v, round(pts, r, 5), w, 0.06, 0.004);
      H.add(q, 'rubber');
      H.add(flip(shift(q, inward(0.034))), 'plastic');
    };
  seal('front', halfPath(T_WS), 0.1);
  seal('rear', halfPath(T_RW), 0.1);
  {
    const m = [-0.95, 1.07];
    seal('side', [m, T_QW[0], T_QW[1], T_QW[2], T_QW[3], m], 0.1);
  }
  seal(
    'side',
    [
      [-0.6, 0.99],
      [-0.6, 1.565],
      [0.6, 1.565],
      [0.752, 0.99],
    ],
    0.11,
    0.022,
  );
  H.add(U, cream);
  {
    let I = inner.upper;
    for (const f of regs) I = split(I, p => f(p) + 0.012).out;
    H.add(flip(shift(I, inward(0.024))), 'liner');
  }
  H.add(walls(uc, inward(0.024)), 'plastic');
  H.add(shift(gl, inward(0.006)), M.glass);
  // roof fabric, piping, bows and frame
  H.add(roof, 'canvas');
  H.add(flip(shift(inner.roof, inward(0.012))), 'liner');
  H.tube(
    insetC(T_ROOF, () => -0.034).map(([x, z]) => [x, 1.584, z]),
    0.008,
    'strap',
    30,
    4,
  );
  for (const z of BOW) {
    const P = [...Array(6)]
      .map((_, i) => on(roof, 'top', lerp(0.585, 0.001, i / 5), z))
      .filter(Boolean)
      .map(q => [q.p[0], q.p[1] - 0.022, q.p[2]]);
    H.tube([[0.598, 1.6, z], ...P], 0.011, 'steel', 8, 5);
  }
  H.tube(
    [
      [0.672, 0.36, 0.08],
      [0.664, 0.98, 0.08],
      [0.645, 1.3, 0.08],
      [0.607, 1.6, 0.08],
    ],
    0.019,
    cream,
    14,
    8,
  );
  H.tube(
    [
      [0.597, 1.585, 0.5],
      [0.606, 1.585, 0],
      [0.612, 1.585, -0.6],
    ],
    0.016,
    'steel',
    8,
    6,
  );
  // rolled side curtains with straps
  for (const [a, b] of [
    [0.45, 0.13],
    [0.03, -0.56],
  ]) {
    const X = 0.632,
      Y = 1.525;
    H.cyl(0.036, a - b, 'canvas', X, Y, (a + b) / 2, Math.PI / 2, 0, 0, 12);
    for (const e of [a, b]) {
      H.ring(0.021, 0.006, 'strap', X, Y, e + (e === a ? 0.002 : -0.002), 0, 0, 0, 10, 3);
      H.cyl(0.012, 0.006, 'strap', X, Y, e, Math.PI / 2, 0, 0, 8);
    }
    const n = a - b > 0.4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const z = lerp(a - 0.05, b + 0.05, i / (n - 1));
      H.cyl(0.0385, 0.022, 'strap', X, Y, z, Math.PI / 2, 0, 0, 12);
      H.box(0.004, 0.05, 0.02, 'strap', X + 0.012, Y + 0.05, z, 0, 0, 0.3);
    }
  }
  // grab handle, wiper, mirrors
  K.tube(
    [
      [-0.44, 0.98, 0.02],
      [-0.44, 1.04, 0.02],
      [0, 1.05, 0.02],
      [0.44, 1.04, 0.02],
      [0.44, 0.98, 0.02],
    ],
    0.014,
    'chrome',
    16,
    6,
  );
  {
    const pt = (x, y, u) => {
      const q = on(upper, 'front', Math.abs(x), y);
      return [x, y + q.n[1] * u, q.p[2] + q.n[2] * u];
    };
    K.cyl(0.017, 0.04, 'plastic', 0, 1.012, pt(0, 1.012, 0)[2] + 0.01, 1.2, 0, 0, 10);
    K.tube([pt(0, 1.012, 0.025), pt(0.13, 1.12, 0.022), pt(0.24, 1.23, 0.014)], 0.0055, 'plastic', 8, 5);
    K.tube([pt(0.12, 1.06, 0.007), pt(0.22, 1.2, 0.007), pt(0.3, 1.36, 0.007)], 0.006, 'rubber', 10, 5);
  }
  H.tube(
    [
      [0.585, 1.07, 0.84],
      [0.68, 1.1, 0.9],
      [0.725, 1.17, 0.9],
    ],
    0.008,
    'plastic',
    10,
    6,
  );
  {
    const m = H.rbox(0.135, 0.19, 0.035, 0.017, 'plastic', 0.735, 1.24, 0.9, 0, -0.15, 0, 2);
    m.name = 'mirror';
    H.rbox(0.112, 0.165, 0.006, 0.003, 'chrome', 0.7365, 1.24, 0.8805, 0, -0.15, 0, 1);
  }
  // floor, wells, seats
  K.box(1.3, 0.03, 1.34, 'plastic', 0, 0.345, -0.05);
  {
    const sh = new THREE.Shape();
    sh.moveTo(-0.61, 0.6);
    sh.lineTo(0.61, 0.6);
    sh.lineTo(0.5, 1.12);
    sh.lineTo(0.3, 1.28);
    sh.lineTo(-0.3, 1.28);
    sh.lineTo(-0.5, 1.12);
    const g = new THREE.ShapeGeometry(sh);
    g.rotateX(Math.PI / 2);
    H.add(g, 'rubber', 0, 0.535, 0);
    const u = g.clone();
    u.rotateZ(Math.PI);
    H.add(u, 'rubber', 0, 0.54, 0);
    K.box(1.2, 0.2, 0.02, 'plastic', 0, 0.44, 0.62, 0.1);
  }
  K.box(0.9, 0.02, 0.82, 'rubber', 0, 0.32, -1.05);
  wellGeo(TW.arch + 0.012, 0.44, 0.655, -TW.z, TW.r, H, 'rubber', 0.28);
  K.box(0.9, 0.03, 0.52, 'plastic', 0, 0.545, -1.2);
  K.rbox(0.6, 0.1, 0.38, 0.045, 'vinyl', 0, 0.665, 0.27, -0.04);
  K.rbox(0.52, 0.28, 0.3, 0.03, 'plastic', 0, 0.49, 0.27, 0, 0, 0, 1);
  K.rbox(0.46, 0.3, 0.075, 0.035, 'vinyl', 0, 0.9, 0.075, -0.12);
  for (const x of [-0.16, 0.16]) K.cyl(0.011, 0.26, 'steel', x, 0.75, 0.062, -0.1, 0, 0, 7);
  K.rbox(1.2, 0.13, 0.5, 0.05, 'vinyl', 0, 0.635, -0.93, -0.05);
  K.rbox(1.2, 0.46, 0.11, 0.05, 'vinyl', 0, 0.9, -1.24, -0.16);
  K.box(1.18, 0.24, 0.03, 'plastic', 0, 0.46, -0.7);
  for (const x of [-0.2, 0.2]) {
    K.box(0.006, 0.4, 0.004, 'strap', x, 0.9, -1.181, -0.16);
    K.box(0.006, 0.004, 0.46, 'strap', x, 0.701, -0.93, -0.05);
  }
  K.rbox(0.6, 0.08, 0.15, 0.03, 'plastic', 0, 1.0, 1.075, 0.15);
  K.cyl(0.055, 0.03, 'gloss', 0, 1.055, 1.03, 1.0, 0, 0, 20);
  K.cyl(0.046, 0.032, 'white', 0, 1.0555, 1.0295, 1.0, 0, 0, 20);
  K.box(0.003, 0.034, 0.034, 'amber', 0.008, 1.062, 1.022, -0.57, 0, 0.4);
  // decals
  const L2 = lower;
  decalSide(K.add, L2, 'flower', 0.2, 0.2, -1.41, 0.7);
  decalSide(K.add, L2, 'romdoul', 0.3, 0.065, -0.245, 0.665);
  {
    const q = on(lower, 'front', 0, 0.735);
    decalPlane(K.add, 'flower', 0.17, 0.17, 0, 0.735, q.p[2] + 0.012, -Math.atan2(q.n[1], q.n[2]), 0);
  }
  K.box(0.38, 0.115, 0.008, 'plastic', 0, 0.7, -1.636);
  decalPlane(K.add, 'plate', 0.355, 0.1, 0, 0.7, -1.6415, 0, Math.PI);
  K.box(0.05, 0.02, 0.03, 'plastic', 0, 0.768, -1.645);
  K.tube(
    [
      [0.34, 0.3, -1.45],
      [0.36, 0.27, -1.56],
      [0.36, 0.265, -1.66],
    ],
    0.018,
    'steel',
    8,
    8,
  );
  for (const x of [-0.575, 0.575]) K.box(0.13, 0.19, 0.008, 'rubber', x, 0.225, -1.36);
  K.cyl(0.024, 1.02, 'steel', 0, TW.r, -TW.z, 0, 0, Math.PI / 2, 8);
  root.add(half, mirrorX(half));
  return { root, K };
}
export function makeTuktuk(o = {}) {
  const M = { head: headMat(), tail: tailMat(), glass: glassMat(), clear: clearMat() },
    paint = paintMat(o.color ?? 0x0b5a5c),
    cream = paintMat(0xe9dcbc);
  cream.metalness = 0;
  const group = bake(tukBody(paint, cream, M).root),
    out = {
      group,
      wheels: [],
      steerNodes: [],
      tail: M.tail,
      head: M.head,
      size: { w: 1.4, l: 3.1, h: 1.83 },
      eye: [0, 1.36, 0.26],
      name: "Road's Emperor",
    };
  const w = wheelMesh({ R: TW.r, W: 0.115, rim: 0.142, style: 'steel', seg: 26 });
  const piv = addWheel(group, w, 0, TW.r, TW.z, true, out);
  for (const x of [1, -1]) addWheel(group, w, x * TW.x, TW.r, -TW.z, false, out);
  // fork and mudguard turn with the wheel
  {
    const g = new THREE.Group(),
      k = kitFor(g),
      R = 0.262,
      tr = [];
    const V = (a, u) => {
      const x = u * 0.088,
        r = R - 0.03 * u * u * (Math.abs(u) > 0.8 ? 1.5 : 1);
      return {
        p: [x, Math.sin(a) * r, Math.cos(a) * r],
        n: new THREE.Vector3(u * 0.8, Math.sin(a), Math.cos(a)).normalize().toArray(),
      };
    };
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 6; j++) {
        const a = lerp(0.12, 2.75, i / 15),
          b = lerp(0.12, 2.75, (i + 1) / 15),
          u = j / 3 - 1,
          v = u + 1 / 3;
        tr.push([V(a, u), V(a, v), V(b, v)], [V(a, u), V(b, v), V(b, u)]);
      }
    k.add(tr, paint);
    k.add(flip(shift(tr, inward(0.004))), 'rubber');
    for (const x of [-0.085, 0.085]) {
      k.cyl(0.016, 0.3, 'steel', x, 0.13, -0.03, -0.22, 0, 0, 10);
      k.cyl(0.024, 0.03, 'steel', x, 0, 0, 0, 0, Math.PI / 2, 10);
    }
    k.box(0.2, 0.03, 0.06, 'steel', 0, 0.283, -0.06, -0.22);
    k.cyl(0.022, 0.1, 'steel', 0, 0.32, -0.07, -0.22);
    piv.add(bake(g));
  }
  // handlebar: tilted parent, turning pivot
  {
    const tilt = new THREE.Group();
    tilt.position.set(0, 0.99, 0.8);
    tilt.rotation.x = -0.42;
    group.add(tilt);
    const p = new THREE.Group();
    tilt.add(p);
    const g = new THREE.Group(),
      k = kitFor(g);
    k.cyl(0.024, 0.52, 'plastic', 0, -0.24, 0, 0, 0, 0, 12);
    k.rbox(0.17, 0.06, 0.08, 0.025, 'plastic', 0, 0.03, 0);
    k.tube(
      [
        [-0.31, 0.05, -0.1],
        [-0.2, 0.045, -0.02],
        [0, 0.04, 0],
        [0.2, 0.045, -0.02],
        [0.31, 0.05, -0.1],
      ],
      0.012,
      'chrome',
      22,
      7,
    );
    for (const e of [1, -1]) {
      k.cyl(0.019, 0.12, 'rubber', e * 0.325, 0.0505, -0.111, Math.PI / 2, 0, -e * 0.95, 10);
      k.tube(
        [
          [e * 0.23, 0.045, 0.02],
          [e * 0.32, 0.045, -0.03],
          [e * 0.39, 0.045, -0.09],
        ],
        0.006,
        'steel',
        8,
        5,
      );
    }
    p.add(bake(g));
    out.steerNodes.push(p);
  }
  group.name = out.name;
  return out;
}

// ---------- traffic versions ----------
function lowWheels(K, list, seg = 10) {
  for (const [x, r, z, w] of list) {
    K.cyl(r, w, 'rubber', x, r, z, 0, 0, Math.PI / 2, seg);
    K.add(
      new THREE.CircleGeometry(r * 0.64, 10),
      'alloy',
      x + Math.sign(x || 1) * (w / 2 + 0.003),
      r,
      z,
      0,
      (Math.sign(x || 1) * Math.PI) / 2,
      0,
    );
  }
}
const lowPaint = c =>
  new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.2, envMap: env(), envMapIntensity: 0.7 });
const lowTail = () => (lowTail.m ||= tailMat());
export function makeHatchLow(color = 0x124a7d) {
  const p = lowPaint(color),
    { root, K } = hatchBody(p, { tail: lowTail() }, 'low');
  lowWheels(
    K,
    [1, -1].flatMap(z => [1, -1].map(x => [x * 0.755, HW.r, z * HW.z, 0.2])),
  );
  for (const x of [1, -1]) K.box(0.24, 0.11, 0.09, p, x * 0.87, 0.98, 0.6);
  K.box(1.29, 0.46, 3.86, 'rubber', 0, 0.43, -0.02);
  K.box(0.92, 0.1, 0.2, 'rubber', 0, 0.32, 2.082);
  K.box(0.44, 0.11, 0.02, 'white', 0, 0.505, 2.195);
  K.box(0.44, 0.11, 0.02, 'white', 0, 0.62, -2.18);
  return bake(root);
}
export function makeTuktukLow(color = 0x0b5a5c) {
  const p = lowPaint(color),
    { root, K } = tukBody(p, null, { tail: lowTail() }, 'low');
  lowWheels(K, [
    [0, TW.r, TW.z, 0.12],
    [TW.x, TW.r, -TW.z, 0.12],
    [-TW.x, TW.r, -TW.z, 0.12],
  ]);
  K.box(1.02, 0.42, 2.0, 'rubber', 0, 0.48, -0.5);
  K.box(0.05, 0.2, 0.05, 'plastic', 0, 0.45, 0.98);
  K.box(0.2, 0.1, 0.3, p, 0, 0.43, 1.06);
  K.box(0.36, 0.1, 0.02, 'white', 0, 0.65, -1.635);
  for (const x of [1, -1]) {
    K.box(0.13, 0.18, 0.03, 'plastic', x * 0.7, 1.24, 0.86);
    K.box(0.14, 0.02, 0.02, 'plastic', x * 0.62, 1.2, 0.85);
  }
  return bake(root);
}

export async function build() {
  const group = new THREE.Group();
  [makeTuktuk().group, makeHatch().group, makeTuktukLow(), makeHatchLow()].forEach((g, i) => {
    g.position.x = i * 5;
    group.add(g);
  });
  return { group, colliders: [] };
}

// shared with suv.js and handy for new vehicles
export {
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
  geo,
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
  lathe,
  addWheel,
  wheelMesh,
  mirrorX,
  insetC,
  cabin,
};
