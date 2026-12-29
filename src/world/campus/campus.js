// CADT campus: IDT, IDG, dormitory, gate, perimeter wall, lawn letters, court, dish, shelter, flags.
import * as THREE from 'three';
import { texture, sign, bake, obb } from '../../core/kit.js';
import { makeMinibus } from '../../vehicles/fleet.js';

const BUS = { x: 0.3, z: 12.35 }; // where the minibus stands in the IDT frame, nose to the west, door to the entrance

const PI = Math.PI,
  _c = new THREE.Color();
const COL = {
  cream: 0xffe6ae,
  creamDk: 0xf0d08c,
  white: 0xf4f0e6,
  plinth: 0xcfcdc6,
  pale: 0xdcdedd,
  paleDk: 0xbfc3c4,
  conc: 0xb5b1a7,
  wall: 0xf6e8c6,
  frame: 0xf2f2ee,
  alu: 0x3c444b,
  glass: 0x6f8aa2,
  blind: 0xb9c3c8,
  navy: 0x15233f,
  black: 0x1b1d20,
  steel: 0x8b9298,
  dish: 0xeef0ef,
  green: 0x174a35,
  wood: 0x8a5f3c,
};

// Geometry accumulator: one vertex-coloured buffer per material, so the whole campus is a handful of draw calls.
class Builder {
  constructor() {
    this.by = new Map();
    this.T = new THREE.Matrix4();
    this.stack = [];
    this.v = [0, 1, 2, 3].map(() => new THREE.Vector3());
    this.n = new THREE.Vector3();
    this.e = new THREE.Vector3();
  }
  in(m, f) {
    this.stack.push(this.T.clone());
    this.T.multiply(m);
    f();
    this.T = this.stack.pop();
  }
  buf(m) {
    if (!this.by.has(m)) this.by.set(m, { p: [], n: [], u: [], c: [] });
    return this.by.get(m);
  }
  // counter-clockwise quad (or triangle); col may be one colour or one per corner; uv defaults to metres
  poly(m, pts, col = 0xffffff, uv) {
    const b = this.buf(m),
      v = this.v,
      k = pts.length,
      L = [];
    for (let i = 0; i < k; i++) v[i].set(...pts[i]);
    this.n.subVectors(v[1], v[0]);
    this.e.subVectors(v[2], v[0]);
    this.n.cross(this.e);
    const ax = Math.abs(this.n.x),
      ay = Math.abs(this.n.y),
      az = Math.abs(this.n.z);
    for (let i = 0; i < k; i++)
      L.push(
        uv
          ? uv[i]
          : ay > ax && ay > az
            ? [pts[i][0], pts[i][2]]
            : ax > az
              ? [pts[i][2], pts[i][1]]
              : [pts[i][0], pts[i][1]],
      );
    for (let i = 0; i < k; i++) v[i].applyMatrix4(this.T);
    this.n.subVectors(v[1], v[0]);
    this.e.subVectors(v[2], v[0]);
    this.n.cross(this.e).normalize();
    for (const i of k === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      b.p.push(v[i].x, v[i].y, v[i].z);
      b.n.push(this.n.x, this.n.y, this.n.z);
      b.u.push(L[i][0], L[i][1]);
      _c.set(Array.isArray(col) ? col[i] : col);
      b.c.push(_c.r, _c.g, _c.b);
    }
  }
  // y is the bottom. skip: letters of faces to leave out (f b l r t d)
  box(m, w, h, d, x, y, z, col, skip = '') {
    const a = x - w / 2,
      b = x + w / 2,
      c = y,
      e = y + h,
      f = z - d / 2,
      g = z + d / 2,
      s = k => !skip.includes(k);
    if (s('f'))
      this.poly(
        m,
        [
          [a, c, g],
          [b, c, g],
          [b, e, g],
          [a, e, g],
        ],
        col,
      );
    if (s('b'))
      this.poly(
        m,
        [
          [b, c, f],
          [a, c, f],
          [a, e, f],
          [b, e, f],
        ],
        col,
      );
    if (s('r'))
      this.poly(
        m,
        [
          [b, c, g],
          [b, c, f],
          [b, e, f],
          [b, e, g],
        ],
        col,
      );
    if (s('l'))
      this.poly(
        m,
        [
          [a, c, f],
          [a, c, g],
          [a, e, g],
          [a, e, f],
        ],
        col,
      );
    if (s('t'))
      this.poly(
        m,
        [
          [a, e, g],
          [b, e, g],
          [b, e, f],
          [a, e, f],
        ],
        col,
      );
    if (s('d'))
      this.poly(
        m,
        [
          [a, c, f],
          [b, c, f],
          [b, c, g],
          [a, c, g],
        ],
        col,
      );
  }
  geo(m, g, mx, col) {
    const b = this.buf(m),
      G = g.index ? g.toNonIndexed() : g,
      M = this.T.clone();
    if (mx) M.multiply(mx);
    const N = new THREE.Matrix3().getNormalMatrix(M),
      P = G.attributes.position,
      Q = G.attributes.normal,
      U = G.attributes.uv,
      v = new THREE.Vector3();
    _c.set(col);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(M);
      b.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize();
      b.n.push(v.x, v.y, v.z);
      b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
      b.c.push(_c.r, _c.g, _c.b);
    }
  }
  // straight member between two points
  rod(m, p, q, w, col, h = w) {
    const a = new THREE.Vector3(...p),
      b = new THREE.Vector3(...q),
      len = a.distanceTo(b),
      M = new THREE.Matrix4();
    const z = b.clone().sub(a).normalize(),
      up = Math.abs(z.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const x = up.clone().cross(z).normalize(),
      y = z.clone().cross(x);
    M.makeBasis(x, y, z).setPosition(a.lerp(b, 0.5));
    this.in(M, () => this.box(m, w, h, len, 0, -h / 2, 0, col, 'fb'));
  }
  meshes() {
    const g = new THREE.Group();
    for (const [m, b] of this.by) {
      const G = new THREE.BufferGeometry(),
        A = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
      G.setAttribute('position', A(b.p, 3));
      G.setAttribute('normal', A(b.n, 3));
      G.setAttribute('uv', A(b.u, 2));
      G.setAttribute('color', A(b.c, 3));
      g.add(new THREE.Mesh(G, m));
    }
    return g;
  }
}
const at = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

// Own plain block alphabet (unit height), round C and D, pointed A.
function letterShapes() {
  const S = THREE.Shape,
    s = 0.3,
    C = new S(),
    A = new S(),
    D = new S(),
    T = new S();
  C.absarc(0.5, 0.5, 0.5, PI * 0.25, PI * 1.75, false);
  C.lineTo(0.5 + 0.2 * Math.SQRT1_2, 0.5 - 0.2 * Math.SQRT1_2);
  C.absarc(0.5, 0.5, 0.2, PI * 1.75, PI * 0.25, true);
  C.closePath();
  A.moveTo(0, 0);
  A.lineTo(0.31, 0);
  A.lineTo(0.375, 0.2);
  A.lineTo(0.725, 0.2);
  A.lineTo(0.79, 0);
  A.lineTo(1.1, 0);
  A.lineTo(0.73, 1);
  A.lineTo(0.37, 1);
  A.closePath();
  const h = new THREE.Path();
  h.moveTo(0.45, 0.42);
  h.lineTo(0.55, 0.74);
  h.lineTo(0.65, 0.42);
  h.closePath();
  A.holes.push(h);
  D.moveTo(0, 0);
  D.lineTo(0.48, 0);
  D.absarc(0.48, 0.5, 0.5, -PI / 2, PI / 2, false);
  D.lineTo(0, 1);
  D.closePath();
  const d = new THREE.Path();
  d.moveTo(s, 0.26);
  d.lineTo(s, 0.74);
  d.lineTo(0.46, 0.74);
  d.absarc(0.46, 0.5, 0.24, PI / 2, -PI / 2, true);
  d.closePath();
  D.holes.push(d);
  T.moveTo(0.33, 0);
  T.lineTo(0.63, 0);
  T.lineTo(0.63, 0.72);
  T.lineTo(0.96, 0.72);
  T.lineTo(0.96, 1);
  T.lineTo(0, 1);
  T.lineTo(0, 0.72);
  T.lineTo(0.33, 0.72);
  T.closePath();
  return [
    [C, 0.9],
    [A, 1.1],
    [D, 0.98],
    [T, 0.96],
  ];
}

export async function build({ L }) {
  const b = new Builder(),
    R = L.rng(77),
    colliders = [],
    root = new THREE.Group();
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });

  // ---- materials ----
  const noise = texture(
    512,
    512,
    (g, W, H) => {
      g.fillStyle = '#f6f6f6';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) {
        const x = R() * W,
          y = R() * H,
          r = 8 + R() * 50,
          a = 0.018 * R();
        g.fillStyle = R() < 0.5 ? `rgba(110,100,85,${a})` : `rgba(255,255,255,${a * 2})`;
        for (const ox of [-W, 0, W])
          for (const oy of [-H, 0, H]) {
            g.beginPath();
            g.arc(x + ox, y + oy, r, 0, 7);
            g.fill();
          }
      }
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(90,80,70,${R() * 0.07})`;
        g.fillRect(R() * W, R() * H, 1.5, 1.5);
      }
    },
    { repeat: [0.2, 0.2] },
  );
  const M = {
    plaster: std({ map: noise }),
    metal: std({ roughness: 0.45, metalness: 0.35 }),
    glass: std({ roughness: 0.1, metalness: 0.6 }),
    leaf: std({ side: THREE.DoubleSide, roughness: 0.7 }),
    paint: std({ roughness: 0.38 }),
    tile: std({
      roughness: 0.8,
      map: texture(
        512,
        512,
        (g, W, H) => {
          const n = 8,
            s = W / n;
          for (let j = 0; j < n; j++)
            for (let i = 0; i < n; i++) {
              const l = 40 + R() * 9,
                x = i * s,
                y = j * s;
              g.fillStyle = `hsl(${12 + R() * 6},${36 + R() * 9}%,${l + 2}%)`;
              g.fillRect(x, y, s, s);
              const q = g.createLinearGradient(x, 0, x + s, 0);
              q.addColorStop(0, 'rgba(40,10,5,.38)');
              q.addColorStop(0.25, 'rgba(255,190,160,.14)');
              q.addColorStop(0.6, 'rgba(0,0,0,0)');
              q.addColorStop(1, 'rgba(40,10,5,.3)');
              g.fillStyle = q;
              g.fillRect(x, y, s, s);
              g.fillStyle = 'rgba(35,8,4,.5)';
              g.fillRect(x, y + s - 6, s, 6);
              g.fillStyle = 'rgba(255,200,170,.13)';
              g.fillRect(x, y, s, 5);
            }
        },
        { repeat: [1 / 2.4, 1 / 2.4] },
      ),
    }),
    mesh: std({
      side: THREE.DoubleSide,
      alphaTest: 0.4,
      metalness: 0.3,
      roughness: 0.5,
      map: texture(
        128,
        128,
        (g, W) => {
          g.strokeStyle = '#fff';
          g.lineWidth = 9;
          for (let i = -1; i < 3; i++) {
            g.beginPath();
            g.moveTo((i * W) / 2, 0);
            g.lineTo((i * W) / 2 + W, W);
            g.moveTo((i * W) / 2 + W / 2, 0);
            g.lineTo((i * W) / 2 - W / 2, W);
            g.stroke();
          }
        },
        { repeat: [3, 3] },
      ),
    }),
  };
  const P = M.plaster,
    GL = M.glass,
    X = M.metal;

  // ---- shared architectural parts (facade frame: x along the wall, y up, +z outward) ----
  const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
  function windowUnit(
    x,
    y,
    w,
    h,
    { wall, rec = 0.16, frame = COL.frame, mull = [0.5], trans = [0.68], sill = COL.white, t = 0.07 },
  ) {
    const a = x - w / 2,
      c = x + w / 2,
      e = y + h,
      z = -rec,
      dk = shade(wall, 0.8);
    b.poly(
      P,
      [
        [a, y, z],
        [a, y, 0],
        [a, e, 0],
        [a, e, z],
      ].reverse(),
      dk,
    );
    b.poly(
      P,
      [
        [c, y, 0],
        [c, y, z],
        [c, e, z],
        [c, e, 0],
      ].reverse(),
      dk,
    );
    b.poly(
      P,
      [
        [a, e, 0],
        [c, e, 0],
        [c, e, z],
        [a, e, z],
      ].reverse(),
      dk,
    );
    b.poly(
      P,
      [
        [a, y, z],
        [c, y, z],
        [c, y, 0],
        [a, y, 0],
      ].reverse(),
      dk,
    );
    const k = 0.75 + R() * 0.5,
      lo = shade(COL.glass, k * 0.62),
      hi = shade(COL.glass, k * 1.25),
      bl = R() < 0.28 ? h * (0.2 + R() * 0.45) : 0,
      m = e - bl;
    b.poly(
      GL,
      [
        [a, y, z],
        [c, y, z],
        [c, m, z],
        [a, m, z],
      ],
      [lo, lo, hi, hi],
    );
    if (bl)
      b.poly(
        GL,
        [
          [a, m, z],
          [c, m, z],
          [c, e, z],
          [a, e, z],
        ],
        shade(COL.blind, 0.7 + R() * 0.3),
      );
    const f = z + 0.03,
      bar = (bw, bh, bx, by, s) => b.box(P, bw, bh, 0.06, bx, by, f, frame, s);
    bar(t, h, a + t / 2, y, 'btdl');
    bar(t, h, c - t / 2, y, 'btdr');
    bar(w, t, x, y, 'blrd');
    bar(w, t, x, e - t, 'blrt');
    for (const q of mull) bar(t * 0.8, h, a + w * q, y, 'btd');
    for (const q of trans) bar(w, t * 0.7, x, y + h * q, 'blr');
    if (sill) b.box(P, w + 0.24, 0.09, 0.2, x, y - 0.09, 0.04, sill, 'b');
  }
  // solid wall with openings. rows: [{y,h,wins:[{x,w}]}] from bottom to top
  function wall(len, y0, y1, rows, col, opt = {}) {
    const q = (a, c, d, e) =>
      c - a > 0.001 &&
      e - d > 0.001 &&
      b.poly(
        P,
        [
          [a, d, 0],
          [c, d, 0],
          [c, e, 0],
          [a, e, 0],
        ],
        col,
      );
    let y = y0;
    for (const r of rows) {
      if (!r.wins.length) continue;
      q(0, len, y, r.y);
      let x = 0;
      for (const w of r.wins) {
        q(x, w.x - w.w / 2, r.y, r.y + r.h);
        windowUnit(w.x, r.y, w.w, r.h, { wall: col, ...opt, ...r.opt });
        x = w.x + w.w / 2;
      }
      q(x, len, r.y, r.y + r.h);
      y = r.y + r.h;
    }
    q(0, len, y, y1);
  }
  const band = (len, y, h, out, col = COL.white) => b.box(P, len + out * 2, h, out, len / 2, y, out / 2, col, 'b');
  const even = (n, len, w, pad = 0) =>
    Array.from({ length: n }, (_, i) => ({ x: pad + ((len - 2 * pad) * (i + 0.5)) / n, w }));
  // run f(len, index) in the frame of every edge of a footprint; pts go left to right as seen from outside
  function edges(pts, f) {
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length],
        dx = q[0] - p[0],
        dz = q[1] - p[1];
      b.in(at(p[0], 0, p[1], Math.atan2(-dz, dx)), () => f(Math.hypot(dx, dz), i));
    });
  }
  const quoins = (len, y0, y1, l, r) => {
    for (let y = y0, i = 0; y + 0.36 <= y1; y += 0.44, i++) {
      const w = i % 2 ? 0.42 : 0.7;
      if (l) b.box(P, w + 0.05, 0.36, 0.05, w / 2 - 0.025, y, 0.025, COL.white, 'b');
      if (r) b.box(P, w + 0.05, 0.36, 0.05, len - w / 2 + 0.025, y, 0.025, COL.white, 'b');
    }
  };
  const cap = (p, q) => b.rod(M.tile, p, q, 0.3, 0xd9b8a8, 0.14);
  const TP = Math.tan((21 * PI) / 180),
    SP = Math.hypot(1, TP);
  const roofPoly = (pts, along) => {
    const y0 = Math.min(...pts.map(p => p[1]));
    b.poly(
      M.tile,
      pts,
      0xffffff,
      pts.map(p => [p[along], ((p[1] - y0) / TP) * SP]),
    );
  };
  function hip(x0, x1, z0, z1, y) {
    // ridge along the longer side
    const w = x1 - x0,
      d = z1 - z0,
      r = Math.min(w, d) / 2,
      h = y + r * TP,
      cz = (z0 + z1) / 2,
      cx = (x0 + x1) / 2;
    const A = w > d ? [x0 + r, h, cz] : [cx, h, z1 - r],
      C = w > d ? [x1 - r, h, cz] : [cx, h, z0 + r];
    const sw = [x0, y, z1],
      se = [x1, y, z1],
      ne = [x1, y, z0],
      nw = [x0, y, z0];
    if (w > d) {
      roofPoly([sw, se, C, A], 0);
      roofPoly([ne, nw, A, C], 0);
      roofPoly([se, ne, C], 2);
      roofPoly([nw, sw, A], 2);
      cap(sw, A);
      cap(nw, A);
      cap(se, C);
      cap(ne, C);
    } else {
      roofPoly([sw, se, A], 0);
      roofPoly([ne, nw, C], 0);
      roofPoly([se, ne, C, A], 2);
      roofPoly([nw, sw, A, C], 2);
      cap(sw, A);
      cap(se, A);
      cap(nw, C);
      cap(ne, C);
    }
    cap(A, C);
  }
  function wingRoof(cx, r, zf, zb, y) {
    // cross-hip projecting to +z, dies into the main roof at zb
    const h = y + r * TP,
      A = [cx, h, zf - r],
      C = [cx, h, zb],
      l = [cx - r, y, zf],
      q = [cx + r, y, zf];
    roofPoly([l, q, A], 0);
    roofPoly([q, [cx + r, y, zb], C, A], 2);
    roofPoly([[cx - r, y, zb], l, A, C], 2);
    cap(l, A);
    cap(q, A);
    cap(A, C);
  }
  const eave = (x0, x1, z0, z1, y) => {
    b.box(P, x1 - x0, 0.28, z1 - z0, (x0 + x1) / 2, y - 0.3, (z0 + z1) / 2, COL.white);
    b.box(P, x1 - x0 - 0.5, 0.2, z1 - z0 - 0.5, (x0 + x1) / 2, y - 0.5, (z0 + z1) / 2, COL.white, 't');
  };
  const solid = (spec, x, z, w, d) => {
    const c = Math.cos(spec.rot),
      s = Math.sin(spec.rot);
    colliders.push({
      type: 'obb',
      x: spec.at[0] + x * c + z * s,
      z: -spec.at[1] - x * s + z * c,
      hw: w / 2,
      hd: d / 2,
      rot: spec.rot,
    });
  };
  const post = (spec, x, z, r) => {
    const c = Math.cos(spec.rot),
      s = Math.sin(spec.rot);
    colliders.push({ type: 'circle', x: spec.at[0] + x * c + z * s, z: -spec.at[1] - x * s + z * c, r });
  };
  const spot = (spec, f) => b.in(at(spec.at[0], 0, -spec.at[1], spec.rot), f);
  const label = (lines, o, spec, x, y, z, layers = 1, ry = 0, step = 0.012) => {
    const s = sign(lines, o),
      g = new THREE.Group();
    g.position.set(spec.at[0], 0, -spec.at[1]);
    g.rotation.y = spec.rot;
    for (let i = 0; i < layers; i++) {
      const m = i ? new THREE.Mesh(s.geometry, s.material) : s;
      m.position.set(x, y, z + i * step);
      m.rotation.y = ry;
      g.add(m);
    }
    root.add(g);
  };
  function strapPlants(x0, x1, z, y, n, h = 0.55) {
    for (let i = 0; i < n; i++) {
      const cx = x0 + ((x1 - x0) * (i + 0.5)) / n + (R() - 0.5) * 0.1,
        cz = z + (R() - 0.5) * 0.25;
      for (let j = 0; j < 13; j++) {
        const a = R() * 2 * PI,
          ln = h * (0.7 + R() * 0.6),
          w = 0.022,
          dx = Math.cos(a),
          dz = Math.sin(a),
          px = -dz * w,
          pz = dx * w,
          c = shade([0x4f7d33, 0x3f6b2c, 0x6c9440][j % 3], 0.8 + R() * 0.4);
        const p = (t, k) => [
          cx + dx * ln * 0.75 * t + px * k,
          y + ln * (1.75 * t - 1.05 * t * t),
          cz + dz * ln * 0.55 * t + pz * k,
        ];
        b.poly(M.leaf, [p(0, 1), p(0, -1), p(0.5, -1.2), p(0.5, 1.2)], c);
        b.poly(M.leaf, [p(0.5, 1.2), p(0.5, -1.2), p(1, 0)], c);
      }
    }
  }
  function grille(x0, x1, y0, y1, z, step = 0.14) {
    // black steel bars
    const w = x1 - x0,
      cx = (x0 + x1) / 2;
    for (const y of [y0, y1 - 0.05]) b.box(X, w, 0.05, 0.05, cx, y, z, COL.black);
    b.box(X, w, 0.04, 0.04, cx, y1 - 0.3, z, COL.black);
    const n = Math.round(w / step);
    for (let i = 0; i <= n; i++) b.box(X, 0.022, y1 - y0, 0.022, x0 + (w * i) / n, y0, z, COL.black, 'td');
  }
  function door(x, y, w, h, z, n = 4, fr = COL.frame) {
    b.poly(
      GL,
      [
        [x - w / 2, y, z],
        [x + w / 2, y, z],
        [x + w / 2, y + h, z],
        [x - w / 2, y + h, z],
      ],
      [0x34424f, 0x34424f, 0x7690a6, 0x7690a6],
    );
    for (let i = 0; i <= n; i++) b.box(P, 0.08, h, 0.08, x - w / 2 + (w * i) / n, y, z + 0.04, fr, 'bd');
    for (const q of [0, 0.76, 1]) b.box(P, w, 0.08, 0.08, x, y + (h - 0.08) * q, z + 0.04, fr, 'b');
  }

  // ---- 1. IDT ----
  {
    const S = L.B.IDT,
      C = COL.cream,
      zr = 7.6,
      zc = 8.6,
      E = 11.5,
      o = 0.9,
      PZ = 17.6;
    solid(S, 0, 0, S.w, S.d);
    spot(S, () => {
      const F = [
        [-27.5, 9.5],
        [-14.5, 9.5],
        [-14.5, zr],
        [-7.85, zr],
        [-7.85, zc],
        [7.85, zc],
        [7.85, zr],
        [14.5, zr],
        [14.5, 9.5],
        [27.5, 9.5],
        [27.5, -9.5],
        [-27.5, -9.5],
      ];
      const rows = (w0, w1 = w0) => [
        { y: 1.35, h: 2, wins: w0 },
        { y: 5, h: 1.95, wins: w1 },
        { y: 8.6, h: 1.75, wins: w1 },
      ];
      const wing = even(3, 13, 1.75, 0.9),
        rec = even(2, 6.65, 1.5, 0.5),
        n = [];
      edges(F, (len, i) => {
        let w = [],
          w0;
        if (i === 0 || i === 8) w = wing;
        else if (i === 2 || i === 6) w = rec;
        else if (i === 4) {
          w = even(5, len, 1.75, 0.6);
          w0 = [w[0], w[4]];
        } else if (i === 9 || i === 11) w = [2.3, 5.4, 13.6, 16.7].map(x => ({ x, w: 1.6 }));
        else if (i === 10) {
          w = even(15, len, 1.7, 0.5);
          w0 = w.filter((_, k) => k !== 7);
        }
        wall(len, 0, E - 0.3, rows(w0 || w, w), C, { mull: [0.33, 0.67], trans: [0.33, 0.7], t: 0.06 });
        for (const r of rows(w0 || w, w))
          for (const q of r.wins) b.box(P, q.w + 0.3, 0.14, 0.1, q.x, r.y + r.h + 0.04, 0.05, COL.white, 'b');
        band(len, 0, 0.85, 0.1, COL.plinth);
        band(len, 0.85, 0.1, 0.15);
        for (const y of [4.02, 7.62]) {
          band(len, y, 0.32, 0.1);
          band(len, y + 0.24, 0.13, 0.2);
        }
        band(len, 10.62, 0.2, 0.1);
        band(len, 10.85, 0.4, 0.22);
        if (len > 10) quoins(len, 1, 10.5, i !== 4 || 1, i !== 4 || 1);
        if (i === 9 || i === 11) {
          // stair bay: tall white fins over dark glazing, with the small side entrance under them
          b.box(P, 3.4, 7.05, 0.18, 9.5, 3.5, 0.09, COL.white, 'b');
          b.poly(
            GL,
            [
              [8, 3.75, 0.2],
              [11, 3.75, 0.2],
              [11, 10.3, 0.2],
              [8, 10.3, 0.2],
            ],
            0x33424f,
          );
          for (let k = 0; k < 9; k++) b.box(P, 0.1, 6.55, 0.3, 8.1 + k * 0.35, 3.75, 0.32, COL.white, 'b');
          for (const e of [-1, 1]) b.box(P, 0.62, 3.5, 0.2, 9.5 + e * 1.39, 0, 0.1, COL.white, 'bdt');
          b.box(P, 2.16, 0.72, 0.2, 9.5, 2.78, 0.1, COL.white, 'b'); // surround
          b.box(P, 2.2, 0.3, 0.12, 9.5, 0, 0.1, COL.plinth, 'bd');
          door(9.5, 0.3, 2.1, 2.46, 0.11, 2);
          for (const e of [-1, 1]) {
            b.rod(X, [9.5 + e * 0.13, 0.98, 0.26], [9.5 + e * 0.13, 1.55, 0.26], 0.018, 0xd6dadc);
            for (const y of [1.02, 1.51])
              b.rod(X, [9.5 + e * 0.13, y, 0.15], [9.5 + e * 0.13, y, 0.26], 0.012, 0xd6dadc);
          }
          b.box(P, 3.3, 0.16, 1.55, 9.5, 3.08, 0.92, COL.white, 'b');
          b.box(P, 3.4, 0.07, 1.62, 9.5, 3.24, 0.95, COL.plinth, 'b');
          for (const e of [-1, 1]) b.rod(X, [9.5 + e * 1.5, 3.15, 1.5], [9.5 + e * 1.5, 4.1, 0.2], 0.02, 0x3a3f44); // slim canopy on two stays
          b.geo(P, new THREE.CylinderGeometry(0.15, 0.15, 0.03, 16), at(9.5, 3.06, 0.95), 0xfffdf4);
          b.box(P, 2.9, 0.3, 1.3, 9.5, 0, 0.75, COL.conc, 'bd');
          b.box(P, 3.5, 0.15, 1.7, 9.5, 0, 0.95, COL.plinth, 'bd');
        } // landing and one step
        if (i === 10) {
          door(len / 2, 0.1, 2.6, 2.9, 0.06);
          b.box(P, 5, 0.25, 2.2, len / 2, 3.4, 1.1, COL.white, 'b');
          b.box(P, 4.4, 0.14, 1.8, len / 2, 0, 0.9, COL.conc, 'bd');
        }
        if (i === 4) {
          door(len / 2, 0.3, 6.4, 3, 0.06, 6);
          b.box(P, 9, 0.15, 1.5, len / 2, 0, 0.75, COL.conc, 'bd');
          b.box(P, 8, 0.3, 0.9, len / 2, 0, 0.45, COL.plinth, 'bd');
        }
      });
      // roofs share one pitch, so the wing roofs die cleanly into the main one
      const x = 27.5 + o;
      eave(-x, x, -9.5 - o, zr + o, E);
      for (const s of [-1, 1]) eave(s * 21 - 6.5 - o, s * 21 + 6.5 + o, 0, 9.5 + o, E);
      eave(-7.85 - o, 7.85 + o, 0, zc + o, E);
      hip(-x, x, -9.5 - o, zr + o, E);
      for (const s of [-1, 1]) wingRoof(s * 21, 6.5 + o, 9.5 + o, 0.6, E);
      wingRoof(0, 7.85 + o, zc + o, -0.6, E);
      // porte-cochere
      // deep enough to drive through: the campus minibus waits under it, with a lane left open beside it
      const fw = 17.6,
        z0 = zc,
        z1 = PZ,
        d = z1 - z0,
        zm = (z0 + z1) / 2,
        zf = z1 - 1,
        cols = [-7.9, -4.9, 4.9, 7.9];
      b.box(P, fw, 1.75, d, 0, 4.15, zm, C, 'b');
      b.box(P, fw + 0.5, 0.16, d + 0.25, 0, 5.9, zm + 0.12, COL.white, 'b');
      b.box(P, fw + 0.3, 0.14, d + 0.15, 0, 5.76, zm + 0.07, COL.white, 'bt');
      b.box(P, fw + 0.3, 0.2, d + 0.15, 0, 4.05, zm + 0.07, COL.white, 'b');
      // downstand beams on the column lines, and round ceiling lamps in the bays between them
      for (const cz of [9.35, zf]) b.box(P, fw - 1.4, 0.26, 0.46, 0, 3.8, cz, COL.white, 't');
      for (const cx of cols) b.box(P, 0.46, 0.26, zf - 9.35 - 0.46, cx, 3.8, (9.35 + zf) / 2, COL.white, 't');
      for (const cx of [-6.4, -2.4, 2.4, 6.4])
        for (const cz of [11.4, 14.6]) {
          b.geo(P, new THREE.CylinderGeometry(0.24, 0.27, 0.07, 18), at(cx, 4.02, cz), COL.frame);
          b.geo(P, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 18), at(cx, 3.98, cz), 0xfffdf4);
        }
      for (const cx of cols)
        for (const cz of [9.35, zf]) {
          b.box(P, 0.66, 4, 0.66, cx, 0, cz, C, 'td');
          b.box(P, 0.96, 0.75, 0.96, cx, 0, cz, COL.white, 'd');
          b.box(P, 0.82, 0.14, 0.82, cx, 0.75, cz, COL.white, 'd');
          b.box(P, 0.8, 0.14, 0.8, cx, 3.45, cz, COL.white);
          b.box(P, 0.9, 0.3, 0.9, cx, 3.75, cz, COL.white);
          post(S, cx, cz, 0.5);
        }
      // potted plants beside the front columns
      for (const cx of [-6.7, -6.1, -3.95, 3.95, 6.1, 6.7]) {
        const cz = zf + 0.05;
        b.geo(P, new THREE.CylinderGeometry(0.25, 0.18, 0.42, 14), at(cx, 0.21, cz), 0xe9e4d8);
        b.geo(P, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 14), at(cx, 0.415, cz), 0x4d3a28);
        for (const h of [0.95, 0.7]) strapPlants(cx - 0.05, cx + 0.05, cz, 0.42, 1, h);
        post(S, cx, cz, 0.26);
      }
      // flag planter in front of the east recess
      b.box(P, 5.2, 0.5, 1.2, 11.6, 0, 11.6, COL.plinth, 'd');
      b.box(P, 5.35, 0.1, 1.35, 11.6, 0.5, 11.6, COL.white);
      b.box(P, 4.9, 0.02, 0.9, 11.6, 0.6, 11.6, 0x5b4632, 'd');
      strapPlants(9.2, 14, 11.6, 0.6, 16, 0.4);
      for (const [px, h] of [
        [10, 8],
        [11.6, 9.5],
        [13.2, 8],
      ]) {
        b.geo(X, new THREE.CylinderGeometry(0.035, 0.06, h, 8, 1, true), at(px, h / 2 + 0.6, 11.6), 0xd9dcdd);
        b.geo(X, new THREE.SphereGeometry(0.09, 8, 6), at(px, h + 0.64, 11.6), 0xd8b24a);
      }
    });
    for (const e of [-1, 1]) solid(S, e * 28.3, 0, 1.7, 3.5); // steps of the side entrances
    solid(S, 11.6, 11.6, 5.35, 1.35);
    label(
      [
        { text: 'វិទ្យាស្ថានបច្ចេកវិទ្យាឌីជីថល', font: "'Moul'", weight: 400, size: 0.42, y: 0.33, color: '#15233f' },
        { text: 'INSTITUTE OF DIGITAL TECHNOLOGY', size: 0.25, y: 0.82, color: '#15233f' },
      ],
      { w: 13, h: 1.55, px: 155 },
      S,
      0,
      5.03,
      PZ + 0.02,
      4,
    );
    solid(S, BUS.x, BUS.z, 7.0, 2.1);
  }

  // The canteen: a furnished room behind a wide opening. Runs in the frame of the front wall, x from 0 to w, inwards along -z
  const soft = o => {
      const m = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.75,
        emissive: 0x3b342a,
        emissiveIntensity: 0.8,
        ...o,
      });
      m.onBeforeCompile = () => {};
      return m;
    },
    IN = soft(),
    LIT = soft({ emissive: 0xfff0d2, emissiveIntensity: 1.5 }),
    CLEAR = new THREE.MeshStandardMaterial({
      color: 0xcfe0e6,
      vertexColors: true,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  function canteen(w) {
    const K = L.CANTEEN,
      D = K.depth,
      y = K.floor,
      h = 3.2,
      cx = w / 2,
      WALL = 0xf3e7cd,
      TER = 0xc9713f,
      WOOD = 0x9a6a42,
      DK = 0x33373b;
    b.poly(
      IN,
      [
        [0, y, -D],
        [0, y, 0],
        [w, y, 0],
        [w, y, -D],
      ],
      0xd9d0bf,
    );
    for (let i = 0; i * 0.9 < w; i++)
      for (let j = 0; j * 0.9 < D; j++)
        if ((i + j) % 2) {
          const a = i * 0.9,
            c = Math.min(w, a + 0.9),
            e = -j * 0.9,
            f = Math.max(-D, e - 0.9);
          b.poly(
            IN,
            [
              [a, y + 0.004, f],
              [a, y + 0.004, e],
              [c, y + 0.004, e],
              [c, y + 0.004, f],
            ],
            0xc4b8a2,
          );
        }
    b.poly(
      IN,
      [
        [0, y, -D],
        [w, y, -D],
        [w, h, -D],
        [0, h, -D],
      ],
      WALL,
    );
    b.poly(
      IN,
      [
        [0, y, 0],
        [0, y, -D],
        [0, h, -D],
        [0, h, 0],
      ],
      WALL,
    );
    b.poly(
      IN,
      [
        [w, y, -D],
        [w, y, 0],
        [w, h, 0],
        [w, h, -D],
      ],
      WALL,
    );
    b.poly(
      IN,
      [
        [0, h, 0],
        [0, h, -D],
        [w, h, -D],
        [w, h, 0],
      ],
      0xf5f3ee,
    );
    b.box(IN, w, 1.05, 0.03, cx, y, -D + 0.015, TER, 'b');
    for (const s of [0, 1]) b.box(IN, 0.03, 1.05, D, s ? w - 0.015 : 0.015, y, -D / 2, TER);
    for (let i = 0; i < 5; i++)
      for (const z of [-1.7, -4]) {
        const x = (w * (i + 0.5)) / 5;
        b.box(LIT, 1.2, 0.05, 0.22, x, h - 0.09, z, 0xffffff);
      }
    for (const x of [w * 0.3, w * 0.7]) {
      b.box(IN, 0.04, 0.35, 0.04, x, h - 0.38, -2.9, DK);
      for (let k = 0; k < 3; k++)
        b.in(at(x, h - 0.4, -2.9, k * 2.094 + x), () => b.box(IN, 0.13, 0.015, 0.62, 0, 0, 0.36, WOOD));
    } // ceiling fans
    // serving counter down the left-hand side: trays of cooked food under a glass guard, rice at one end, plates at the other
    b.in(at(2, y, -3.7, PI / 2), () => {
      const N = 5.2,
        ST = 0xc9ced1,
        FOOD = [0xb5562a, 0x5f8f3a, 0xe3b04a, 0x8a4a28, 0xc93f2c, 0x7a9a3a, 0xd98a3a, 0x9a5a30];
      b.box(IN, N, 0.82, 0.66, 0, 0, 0, 0xe9e4d8);
      for (let k = 0; k < 13; k++) b.box(IN, 0.015, 0.78, 0.01, -2.4 + k * 0.4, 0.03, 0.335, 0xc3bcab);
      b.box(IN, N, 0.1, 0.67, 0, 0, 0, 0x4b5053);
      b.box(IN, N + 0.06, 0.05, 0.74, 0, 0.82, 0, ST);
      for (const z of [0.46, 0.54, 0.62]) b.rod(IN, [-N / 2, 0.8, z], [N / 2, 0.8, z], 0.024, ST);
      for (let k = 0; k < 5; k++) b.box(IN, 0.03, 0.03, 0.32, -2.4 + k * 1.2, 0.76, 0.48, ST);
      for (let k = 0; k < 8; k++) {
        const x = -1.55 + k * 0.44,
          c = FOOD[k];
        b.box(IN, 0.41, 0.05, 0.54, x, 0.87, -0.02, ST);
        b.box(IN, 0.37, 0.02, 0.49, x, 0.905, -0.02, shade(c, 0.7));
        for (let q = 0; q < 9; q++) {
          const m = 0.05 + R() * 0.03;
          b.geo(
            IN,
            new THREE.SphereGeometry(m, 7, 5).scale(1, 0.5, 1),
            at(x + (R() - 0.5) * 0.27, 0.925, -0.02 + (R() - 0.5) * 0.38),
            q % 4 === 3 ? 0x6f9a3c : shade(c, 0.8 + R() * 0.5),
          );
        }
        b.rod(IN, [x + 0.1, 0.94, -0.05], [x + 0.13, 1.12, -0.32], 0.012, 0xe2e5e6);
      }
      for (const x of [-2.5, -0.6, 1.2, 2.5]) {
        b.box(IN, 0.03, 0.52, 0.03, x, 0.87, 0.22, ST);
      }
      b.box(IN, N, 0.025, 0.34, 0, 1.39, 0.12, ST);
      b.box(LIT, N - 0.4, 0.02, 0.06, 0, 1.37, 0.08, 0xffffff);
      b.poly(
        CLEAR,
        [
          [-2.5, 1, 0.36],
          [2.5, 1, 0.36],
          [2.5, 1.38, 0.24],
          [-2.5, 1.38, 0.24],
        ],
        0xffffff,
      );
      b.geo(IN, new THREE.CylinderGeometry(0.24, 0.22, 0.3, 20), at(2.22, 1.02, -0.04), ST);
      b.geo(IN, new THREE.SphereGeometry(0.21, 14, 7).scale(1, 0.35, 1), at(2.22, 1.17, -0.04), 0xf8f5ec);
      for (let c = 0; c < 3; c++)
        for (let k = 0; k < 12; k++)
          b.geo(
            IN,
            new THREE.CylinderGeometry(0.115, 0.08, 0.012, 14),
            at(-2.36 + c * 0.26, 0.876 + k * 0.013, -0.05 + (c % 2) * 0.1),
            k % 2 ? 0xf4f2ea : 0xe4e1d8,
          );
      b.box(IN, 0.22, 0.14, 0.16, -1.88, 0.87, 0.2, 0x7d5333);
    });
    b.box(IN, 0.5, 0.8, 4.6, 0.28, y, -3.7, 0xc9ced1);
    for (let k = 0; k < 4; k++) {
      b.geo(IN, new THREE.CylinderGeometry(0.21, 0.2, 0.34, 18), at(0.28, y + 0.97, -2 - k * 1.05), 0xb4babd);
      b.geo(IN, new THREE.CylinderGeometry(0.22, 0.22, 0.02, 18), at(0.28, y + 1.15, -2 - k * 1.05), 0xd6dadc);
      b.geo(IN, new THREE.SphereGeometry(0.03, 7, 5), at(0.28, y + 1.18, -2 - k * 1.05), 0x2a2d30);
    } // cooking pots behind the servers
    b.box(IN, 1.2, 0.85, 0.5, w - 0.9, y, -D + 0.35, 0xd6d9da);
    b.box(IN, 0.5, 0.08, 0.34, w - 0.9, y + 0.84, -D + 0.35, 0x9aa0a4);
    b.geo(IN, new THREE.CylinderGeometry(0.24, 0.2, 0.7, 16), at(w - 0.5, y + 0.35, -D + 1.3), 0x2f6d4c); // hand basin and bin
    for (const [lx, dp] of L.CANTEEN_TABLES) {
      const x = lx - K.x0;
      b.box(IN, 1.35, 0.045, 0.74, x, y + 0.7, -dp, 0xc9a06c);
      b.box(IN, 1.35, 0.02, 0.74, x, y + 0.68, -dp, DK);
      for (const q of [-0.55, 0.55])
        for (const r of [-0.28, 0.28]) b.box(IN, 0.045, 0.7, 0.045, x + q, y, -dp + r, DK, 'td');
      for (const e of [-1, 1]) {
        b.box(IN, 1.3, 0.05, 0.3, x, y + 0.41, -dp + e * 0.7, TER);
        for (const q of [-0.5, 0.5]) b.box(IN, 0.045, 0.42, 0.24, x + q, y, -dp + e * 0.7, DK, 't');
      }
      b.box(IN, 0.12, 0.12, 0.09, x, y + 0.745, -dp, 0xefe9dc);
      b.geo(IN, new THREE.CylinderGeometry(0.025, 0.03, 0.15, 8), at(x + 0.13, y + 0.82, -dp), 0xc93f2c);
      for (const [q, e] of [
        [-0.32, 1],
        [0.32, 1],
        [-0.32, -1],
        [0.32, -1],
      ])
        if ((lx * 7 + q * 9 + e) % 3 > -1) {
          b.geo(IN, new THREE.CylinderGeometry(0.115, 0.08, 0.025, 14), at(x + q, y + 0.757, -dp + e * 0.2), 0xf6f4ec);
          b.geo(
            IN,
            new THREE.SphereGeometry(0.06, 10, 6).scale(1, 0.5, 1),
            at(x + q, y + 0.775, -dp + e * 0.2),
            0xf3ecd8,
          );
        }
    }
    // front wall: three windows and one ordinary double door, standing open
    const O = [
      [0.1, 2.9, 0.95, 2.9],
      [3.5, 6.4, 0.95, 2.9],
      [7.5, 9.4, 0, 2.9],
      [10.4, 13.3, 0.95, 2.9],
    ];
    let px = 0;
    const bit = (a, c, d, e) => c - a > 0.01 && b.box(P, c - a, e - d, 0.22, (a + c) / 2, d, -0.11, COL.pale);
    for (const [a, c, d, e] of O) {
      const m = (a + c) / 2,
        ww = c - a,
        bar = (bw, bh, x, y0) => b.box(P, bw, bh, 0.08, x, y0, -0.12, COL.alu);
      bit(px, a, 0, h);
      bit(a, c, 0, d);
      bit(a, c, e, h);
      px = c;
      bar(0.06, e - d, a + 0.03, d);
      bar(0.06, e - d, c - 0.03, d);
      bar(ww, 0.06, m, e - 0.06);
      if (d) {
        bar(ww, 0.06, m, d);
        bar(ww, 0.045, m, d + 1.35);
        for (const q of [0.333, 0.667]) bar(0.05, e - d, a + ww * q, d);
        b.poly(
          CLEAR,
          [
            [a, d, -0.12],
            [c, d, -0.12],
            [c, e, -0.12],
            [a, e, -0.12],
          ],
          0xffffff,
        );
        b.box(P, ww + 0.2, 0.07, 0.3, m, d - 0.07, -0.02, COL.white);
      } else {
        bar(ww, 0.06, m, 2.3);
        b.poly(
          CLEAR,
          [
            [a, 2.36, -0.12],
            [c, 2.36, -0.12],
            [c, e, -0.12],
            [a, e, -0.12],
          ],
          0xffffff,
        );
        for (const s of [-1, 1]) {
          const x = m + s * (ww / 2 - 0.06);
          for (const z of [-0.2, -0.98]) b.box(P, 0.045, 2.26, 0.07, x, 0.02, z, COL.alu);
          for (const y0 of [0.02, 1, 2.2]) b.box(P, 0.045, 0.08, 0.82, x, y0, -0.59, COL.alu);
          b.box(CLEAR, 0.02, 2.2, 0.72, x, 0.05, -0.59, 0xffffff);
          b.box(P, 0.09, 0.32, 0.03, x - s * 0.03, 0.98, -0.9, 0xc9ced2);
        }
      }
    }
    bit(px, w, 0, h);
  }
  // Front of IDG after the photograph: storey-and-a-half of glass in a dark grid between white piers, white fins on rails above it,
  // glazed entrance under a white band, and a glass canopy hung from steel arms
  const cos1 = Math.cos,
    sin1 = Math.sin;
  // what the big panes mirror: the rain trees across the walk, bright sky in the gaps, everything a little dark and green
  const MIR = (() => {
    const t = texture(
      2048,
      768,
      (g, W, H) => {
        const r = L.rng(66),
          q = g.createLinearGradient(0, 0, 0, H);
        q.addColorStop(0, '#9fb9c4');
        q.addColorStop(0.45, '#8ca6ad');
        q.addColorStop(0.72, '#5f757a');
        q.addColorStop(1, '#2f3c3f');
        g.fillStyle = q;
        g.fillRect(0, 0, W, H);
        const W3 = f => {
            for (const o of [-W, 0, W]) {
              g.save();
              g.translate(o, 0);
              f();
              g.restore();
            }
          },
          leaf = (x, y, s, c, a) => {
            g.globalAlpha = a;
            g.fillStyle = c;
            g.beginPath();
            g.ellipse(x, y, s * 1.6, s, r() * 3, 0, 7);
            g.fill();
          };
        const limb = (x, y, a, l, w, d, out) => {
          const X = x + Math.cos(a) * l,
            Y = y + Math.sin(a) * l;
          out.push([x, y, X, Y, w]);
          if (d)
            for (let k = 0; k < 2 + (r() < 0.4); k++)
              limb(X, Y, a + (r() - 0.5) * 1.25, l * (0.62 + r() * 0.2), w * 0.62, d - 1, out);
        };
        for (let k = 0; k < 7; k++) {
          const out = [],
            x = ((k + 0.3 + r() * 0.5) * W) / 7;
          limb(x, H * 0.9, -1.57 + (r() - 0.5) * 0.2, H * 0.3, 26 + r() * 12, 4, out);
          W3(() => {
            g.strokeStyle = '#1c2623';
            g.lineCap = 'round';
            g.globalAlpha = 0.85;
            for (const [a, b2, c, d, w] of out) {
              g.lineWidth = w;
              g.beginPath();
              g.moveTo(a, b2);
              g.lineTo(c, d);
              g.stroke();
            }
          });
          const pts = out.slice(-Math.ceil(out.length * 0.7));
          for (let n = 0; n < 520; n++) {
            const p = pts[(r() * pts.length) | 0],
              X = p[2] + (r() - 0.5) * 190,
              Y = p[3] + (r() - 0.5) * 120,
              s = 4 + r() * 9,
              c = ['#24382a', '#31492f', '#3f5c37', '#58763f', '#1d2d25'][(r() * 5) | 0],
              al = 0.5 + r() * 0.4;
            for (const o of [-W, 0, W]) {
              const X1 = X + o;
              if (X1 > -40 && X1 < W + 40) leaf(X1, Y, s, c, al);
            }
          }
        }
        g.globalAlpha = 0.5;
        g.fillStyle = '#26332c';
        g.fillRect(0, H * 0.9, W, H * 0.1);
        g.globalAlpha = 1;
      },
      { repeat: [1, 1] },
    );
    const m = new THREE.MeshStandardMaterial({
      map: t,
      vertexColors: true,
      roughness: 0.1,
      metalness: 0.15,
      color: 0xb9c4c4,
      envMapIntensity: 0.9,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 0.2,
    });
    m.onBeforeCompile = () => {};
    return m;
  })();
  function front(len, top, opt) {
    const G = 4.9,
      c0 = len / 2,
      WH = 0xf1f1ec,
      DARK = 0x353c40,
      w = even(16, len, 2.75, 0.5);
    wall(
      len,
      G + 0.1,
      top + 1.05,
      [5.95, 9, 12.05].map(y => ({ y, h: 1.95, wins: w })),
      WH,
      opt,
    );
    const glass = (a, c, y0, y1, step = 1.02, row = 0.96) => {
      const n = Math.max(1, Math.round((c - a) / step)),
        m = Math.max(1, Math.round((y1 - y0) / row)),
        dx = (c - a) / n,
        dy = (y1 - y0) / m;
      b.poly(
        P,
        [
          [a, y0, -0.14],
          [a, y0, 0],
          [a, y1, 0],
          [a, y1, -0.14],
        ].reverse(),
        WH,
      );
      b.poly(
        P,
        [
          [c, y0, 0],
          [c, y0, -0.14],
          [c, y1, -0.14],
          [c, y1, 0],
        ].reverse(),
        WH,
      );
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const x = a + i * dx,
            y = y0 + j * dy,
            q = shade(0xffffff, 0.86 + R() * 0.18),
            j1 = (R() - 0.5) * 0.02;
          b.poly(
            MIR,
            [
              [x, y, -0.14],
              [x + dx, y, -0.14],
              [x + dx, y + dy, -0.14],
              [x, y + dy, -0.14],
            ],
            q,
            [
              [x, y],
              [x + dx, y],
              [x + dx, y + dy],
              [x, y + dy],
            ].map(([u, v]) => [u / 14 + j1, v / 5 + j1]),
          );
        }
      for (let i = 0; i <= n; i++) b.box(P, 0.065, y1 - y0, 0.13, a + i * dx, y0, -0.09, DARK, 'btd');
      for (let j = 0; j <= m; j++)
        b.box(P, c - a, 0.06, 0.12, (a + c) / 2, Math.min(y1 - 0.06, y0 + j * dy - (j ? 0.03 : 0)), -0.09, DARK, 'blr');
    };
    const pier = (a, c, y0 = 0, y1 = G + 0.1) => b.box(P, c - a, y1 - y0, 0.34, (a + c) / 2, y0, -0.02, WH, 'b'),
      X0 = L.CANTEEN.x0 + c0,
      X1 = L.CANTEEN.x1 + c0;
    pier(0, 0.7);
    glass(0.7, X0 - 0.5, 0.02, G);
    pier(X0 - 0.5, X0);
    b.box(P, X1 - X0, G + 0.1 - 3.2, 0.2, (X0 + X1) / 2, 3.2, -0.1, WH, 'b');
    pier(X1, X1 + 0.5); // canteen end
    glass(X1 + 0.5, c0 - 4.9, 0.02, G);
    pier(c0 - 4.9, c0 - 3.7);
    pier(c0 + 3.4, c0 + 4.7);
    glass(c0 + 4.7, c0 + 17, 0.02, G);
    pier(c0 + 17, c0 + 18.1);
    glass(c0 + 18.1, len - 0.8, 0.02, G);
    pier(len - 0.8, len);
    // entrance bay: doors, white band with the name, glass above
    const a = c0 - 3.7,
      c = c0 + 3.4,
      dm = (a + c) / 2;
    glass(a, dm - 1.75, 0.02, 2.55, 1, 1.25);
    glass(dm + 1.75, c, 0.02, 2.55, 1, 1.25);
    for (const s of [-1, 1])
      for (const k of [0, 1]) {
        const x = dm + s * (0.44 + k * 0.87);
        b.poly(
          MIR,
          [
            [x - 0.43, 0.04, -0.12],
            [x + 0.43, 0.04, -0.12],
            [x + 0.43, 2.5, -0.12],
            [x - 0.43, 2.5, -0.12],
          ],
          0xc4ccca,
          [
            [x - 0.43, 0.04],
            [x + 0.43, 0.04],
            [x + 0.43, 2.5],
            [x - 0.43, 2.5],
          ].map(([u, v]) => [u / 14, v / 5]),
        );
        for (const q of [-0.41, 0.41]) b.box(P, 0.055, 2.5, 0.08, x + q, 0.02, -0.08, DARK);
        for (const y of [0.02, 2.44]) b.box(P, 0.87, 0.08, 0.08, x, y, -0.08, DARK);
        if (!k) b.box(P, 0.035, 0.7, 0.05, x - s * 0.32, 0.85, -0.02, 0xc9ced2);
      }
    b.box(P, c - a, 0.82, 0.3, dm, 2.55, -0.04, WH, 'b');
    glass(a, c, 3.37, G, 1.02, 0.8);
    b.box(P, len, 0.24, 0.3, len / 2, G, 0.02, WH, 'b');
    // canopy: glass plates on white arms, held back by rods, over a grid of tubes
    const cy = 2.72,
      out = 2.25,
      cw = 6.4;
    b.box(CLEAR, cw, 0.025, out, dm, cy + 0.1, out / 2 + 0.12, 0xffffff);
    for (let k = 0; k <= 4; k++) {
      const x = dm - cw / 2 + 0.35 + (k * (cw - 0.7)) / 4;
      b.rod(P, [x, cy - 0.06, 0.08], [x, cy + 0.03, out], 0.06, WH, 0.1);
      b.rod(P, [x, cy + 0.85, 0.1], [x, cy + 0.1, out * 0.72], 0.028, 0xdfe3e4);
      b.box(P, 0.13, 0.18, 0.05, x, cy + 0.78, 0.12, 0xdfe3e4);
      for (const z of [0.5, 1.25, 2]) {
        b.box(P, 0.16, 0.02, 0.03, x, cy + 0.07, z, 0xc9ced2);
        b.box(P, 0.03, 0.02, 0.16, x, cy + 0.07, z, 0xc9ced2);
      }
    }
    for (const z of [0.45, 1.25, out - 0.08])
      b.rod(P, [dm - cw / 2 + 0.1, cy - 0.03, z], [dm + cw / 2 - 0.1, cy - 0.03, z], 0.05, WH);
    // fins: slim white blades on two rails a storey, their feet stepping up and down
    const n = Math.round(len / 0.82);
    for (let k = 0; k <= n; k++) {
      const x = 0.15 + ((len - 0.3) * k) / n,
        y0 = [4.72, 4.98, 4.6, 5.12][k % 4];
      b.box(P, 0.055, top + 0.55 - y0, 0.24, x, y0, 0.62, k % 2 ? 0xffffff : 0xe9eae7, '');
    }
    for (const y of [5.42, 8.3, 11.35, 14.3]) {
      b.rod(P, [0.1, y, 0.47], [len - 0.1, y, 0.47], 0.05, 0xe3e4e0);
      for (let x = 0.6; x < len; x += 1.64) b.box(P, 0.05, 0.07, 0.48, x, y - 0.035, 0.24, 0xe3e4e0, 'b');
    }
  }

  // Raised front of IDG: one wide stair serves the main entrance and the canteen. The canteen's roofed seating stands at right angles to the
  // main entrance and opens towards it; its roof comes out as far as the stair, and a steel barrier closes its road side and far end
  function terrace(d2) {
    const T = L.TERRACE,
      U = L.IDG_Y,
      z0 = d2,
      zi = d2 + T.deep,
      zo = d2 + T.out,
      TILE = 0xb9b3a6,
      STEEL = 0x34393c,
      GREY = 0x3d4447,
      STONE = 0xb4b0a6;
    const slab = (a, c, z) => {
      b.box(P, c - a, U - 0.07, z - z0, (a + c) / 2, 0, (z0 + z) / 2, STONE, 'bt');
      b.box(P, c - a + 0.1, 0.07, z - z0 + 0.05, (a + c) / 2, U - 0.07, (z0 + z) / 2 + 0.025, TILE, 'bd');
      for (let x = Math.ceil(a / 0.6) * 0.6; x < c; x += 0.6)
        b.box(P, 0.012, 0.003, z - z0, x, U, (z0 + z) / 2, 0xaaa393, 'fbd');
      for (let q = z0 + 0.6; q < z; q += 0.6) b.box(P, c - a, 0.003, 0.012, (a + c) / 2, U, q, 0xaaa393, 'lrd');
    };
    slab(T.x0, T.xc, zo);
    slab(T.xc, T.x1, zi);
    const N = 3,
      tr = (T.out - T.deep) / N,
      rs = U / (N + 1),
      sw = T.x1 - T.xc,
      sx = (T.x1 + T.xc) / 2;
    for (let k = 0; k < N; k++) {
      const top = U - rs * (k + 1);
      b.box(P, sw, top, tr, sx, 0, zi + tr * (k + 0.5), STONE, 'bd');
      b.box(P, sw, 0.035, tr + 0.03, sx, top - 0.034, zi + tr * (k + 0.5) + 0.02, 0xb3aea3, 'bd');
    }
    // steel barrier: posts, a round top rail and three bars
    const rail = (p, q, n, y0 = U, y1 = U) => {
      const V = (t, h) => [p[0] + (q[0] - p[0]) * t, y0 + (y1 - y0) * t + h, p[1] + (q[1] - p[1]) * t];
      for (let i = 0; i <= n; i++) b.box(X, 0.05, 1, 0.05, ...V(i / n, 0), STEEL, 'd');
      b.rod(X, V(0, 1.02), V(1, 1.02), 0.06, STEEL);
      for (const h of [0.17, 0.34, 0.51, 0.68, 0.85]) b.rod(X, V(0, h), V(1, h), 0.02, STEEL);
    };
    rail([T.x0 + 0.06, zo - 0.07], [T.xc - 0.05, zo - 0.07], 8);
    rail([T.x0 + 0.06, z0 + 0.1], [T.x0 + 0.06, zo - 0.07], 3);
    rail([T.xc - 0.05, zo - 0.07], [T.xc - 0.05, zi - 0.25], 1);
    const G = [0xc3ea4a, 0xd6f060, 0xaed83c, 0xe6f680, 0x94c63a];
    const bamboo = (pa, pb, ph, zb, tall) => {
      for (let x = pa + 0.3; x < pb - 0.2; x += 0.27) {
        const h = tall + R() * 0.8,
          z = zb + R() * 0.45;
        for (let c = 0; c < 3; c++) {
          const lx = (R() - 0.5) * 0.7,
            lz = (R() - 0.35) * 0.6,
            bx0 = x + (R() - 0.5) * 0.2,
            tip = [bx0 + lx, ph + h, z + lz];
          b.rod(P, [bx0, ph, z], [bx0 + lx * 0.4, ph + h * 0.55, z + lz * 0.4], 0.022, 0x8fa648);
          b.rod(P, [bx0 + lx * 0.4, ph + h * 0.55, z + lz * 0.4], tip, 0.014, 0x9fb84e);
          for (let q = 0; q < 62; q++) {
            const t = 0.22 + 0.78 * R(),
              o = [
                bx0 + lx * t * t + (R() - 0.5) * 0.5,
                ph + h * t + (R() - 0.5) * 0.12,
                z + lz * t * t + (R() - 0.5) * 0.5,
              ],
              a = R() * 6.28,
              l = 0.2 + R() * 0.2,
              dx = cos1(a) * l,
              dz = sin1(a) * l,
              dy = -0.02 - R() * 0.1,
              nx = -sin1(a) * 0.026,
              nz = cos1(a) * 0.026,
              col = G[(R() * 5) | 0];
            b.poly(
              M.leaf,
              [
                [o[0] - nx, o[1], o[2] - nz],
                [o[0] + nx, o[1], o[2] + nz],
                [o[0] + dx, o[1] + dy, o[2] + dz],
              ],
              col,
            );
          }
        }
      }
    };
    {
      const pa = T.x0 + 0.1,
        pb = T.xc - 0.3,
        ph = 0.4,
        pd = 0.78,
        z = zo + pd / 2 + 0.02;
      b.box(P, pb - pa, ph, pd, (pa + pb) / 2, 0, z, STONE, 'bd');
      b.box(P, pb - pa - 0.16, 0.02, pd - 0.16, (pa + pb) / 2, ph + 0.005, z, 0x4d3a28, 'd');
      bamboo(pa, pb, ph, zo + 0.2, 1.35);
    } // and in front of the canteen barrier
    // ramp down beside the stair, along the glass, with a stone side wall and its own railing; then bamboo in a long stone planter
    {
      const r0 = z0 + 1.15,
        r1 = zi,
        xa = T.x1,
        xb = T.ramp,
        w = r1 - r0;
      b.poly(
        P,
        [
          [xa, U, r1],
          [xb, 0.02, r1],
          [xb, 0.02, r0],
          [xa, U, r0],
        ],
        TILE,
      );
      b.poly(
        P,
        [
          [xa, 0, r1],
          [xb, 0, r1],
          [xb, 0.02, r1],
          [xa, U, r1],
        ],
        STONE,
      );
      b.poly(
        P,
        [
          [xb, 0, r0],
          [xa, 0, r0],
          [xa, U, r0],
          [xb, 0.02, r0],
        ],
        STONE,
      );
      b.rod(P, [xa, U + 0.03, r1 - 0.06], [xb, 0.05, r1 - 0.06], 0.14, 0x8d897f, 0.08);
      rail([xa + 0.05, r1 - 0.07], [xb - 0.1, r1 - 0.07], 6, U + 0.03, 0.05);
      slab(xa - 0.02, xa + 1.5, r0);
      rail([xa + 1.45, z0 + 0.1], [xa + 1.45, r0 - 0.05], 1);
      const pa = xa + 1.9,
        pb = 28.2,
        ph = 0.42,
        pd = 1.02;
      b.box(P, pb - pa, ph, pd, (pa + pb) / 2, 0, z0 + pd / 2, STONE, 'bd');
      b.box(P, pb - pa, 0.02, pd - 0.2, (pa + pb) / 2, ph + 0.005, z0 + pd / 2, 0x4d3a28, 'd');
      bamboo(pa, pb, ph, z0 + 0.3, 2);
    }
    for (const x of [T.xc + 0.1, T.xc + sw / 3, T.xc + (sw * 2) / 3, T.x1 - 0.07]) {
      b.rod(X, [x, U + 0.92, zi - 0.1], [x, rs + 0.72, zo - 0.05], 0.055, STEEL);
      b.rod(X, [x, U + 0.5, zi - 0.1], [x, rs + 0.3, zo - 0.05], 0.028, STEEL);
      b.box(X, 0.05, 0.92, 0.05, x, U, zi - 0.1, STEEL, 'd');
      b.box(X, 0.05, 0.74, 0.05, x, rs - 0.02, zo - 0.08, STEEL, 'd');
    }
    for (let k = 0; k < 900; k++) {
      const x = T.x0 - 5 + R() * 58,
        z =
          z0 +
          (x > T.x0 && x < T.x1 ? T.out + 0.85 + R() * 4 : x > T.x1 && x < T.ramp ? 2.8 + R() * 2.6 : 1.4 + R() * 4),
        a = R() * 6.28,
        l = 0.035 + R() * 0.03,
        q = l * 0.42,
        dx = cos1(a),
        dz = sin1(a),
        y = 0.03 + R() * 0.01;
      b.poly(
        M.leaf,
        [
          [x - dx * l, y, z - dz * l],
          [x - dz * q, y + 0.008, z + dx * q],
          [x + dx * l, y, z + dz * l],
          [x + dz * q, y + 0.008, z - dx * q],
        ],
        [0xd9a92e, 0xc98a22, 0xe3c04a, 0x9a6a2a][k % 4],
      );
    } // fallen leaves
    // roof over the seating: posts, beams, ribbed sheet falling away from the wall, gutter, lights and fans
    const ya = U + 3.12,
      yb = U + 2.72,
      ze = zo + 0.35,
      yr = z => ya + ((yb - ya) * (z - z0)) / (ze - z0),
      a = T.x0 - 0.35,
      c = T.roof,
      zp = zo - 0.16;
    for (const x of [T.x0 + 0.15, -20.8, -16.6, T.xc]) b.box(X, 0.11, yr(zp) - U - 0.1, 0.11, x, U, zp, GREY, 'td');
    b.box(X, 0.11, yr(zi) - U - 0.1, 0.11, c - 0.25, U, zi - 0.22, GREY, 'td');
    b.rod(X, [a, yr(zp) - 0.1, zp], [c, yr(zp) - 0.1, zp], 0.1, GREY, 0.14);
    b.rod(X, [a, ya - 0.1, z0 + 0.06], [c, ya - 0.1, z0 + 0.06], 0.08, GREY, 0.14);
    for (let x = a + 0.3; x < c; x += 1.55) b.rod(X, [x, ya - 0.05, z0], [x, yb - 0.05, ze], 0.06, GREY, 0.09);
    const n = Math.round((c - a) / 0.13),
      RP = (i, z) => [a + ((c - a) * i) / n, yr(z) + (i % 2 ? 0.035 : 0), z];
    for (let i = 0; i < n; i++) b.poly(M.leaf, [RP(i, ze), RP(i + 1, ze), RP(i + 1, z0), RP(i, z0)], 0xa9b6bd);
    b.box(X, c - a, 0.12, 0.13, (a + c) / 2, yb - 0.1, ze + 0.05, 0xd9dcdd);
    for (const x of [-22.6, -18.6, -14.4]) {
      b.box(LIT, 1.2, 0.05, 0.12, x, U + 2.6, d2 + 2.3, 0xffffff);
    }
    for (const x of [-20.6, -16.4]) {
      b.box(X, 0.03, 0.3, 0.03, x, U + 2.5, d2 + 1.9, GREY);
      for (let k = 0; k < 3; k++)
        b.in(at(x, U + 2.48, d2 + 1.9, k * 2.094 + x), () => b.box(P, 0.11, 0.015, 0.5, 0, 0, 0.3, 0x8a5d3a));
    }
    for (const [x, dp] of L.CANTEEN_OUT) {
      const z = d2 + dp;
      b.box(P, 1.35, 0.045, 0.74, x, U + 0.7, z, 0xd9dcdb);
      for (const q of [-0.55, 0.55])
        for (const r of [-0.28, 0.28]) b.box(P, 0.045, 0.7, 0.045, x + q, U, z + r, GREY, 'td');
      for (const e of [-1, 1]) {
        b.box(P, 1.3, 0.05, 0.3, x, U + 0.41, z + e * 0.74, 0x2f6fa8);
        for (const q of [-0.5, 0.5]) b.box(P, 0.045, 0.42, 0.24, x + q, U, z + e * 0.74, GREY, 't');
      }
      b.box(P, 0.12, 0.12, 0.09, x, U + 0.745, z, 0xefe9dc);
      b.geo(P, new THREE.CylinderGeometry(0.025, 0.03, 0.15, 8), at(x + 0.13, U + 0.82, z), 0xc93f2c);
      for (const [q, e] of [
        [-0.32, 1],
        [0.32, -1],
        [0.32, 1],
      ]) {
        b.geo(P, new THREE.CylinderGeometry(0.115, 0.08, 0.025, 14), at(x + q, U + 0.757, z + e * 0.2), 0xf6f4ec);
        b.geo(P, new THREE.SphereGeometry(0.06, 10, 6).scale(1, 0.5, 1), at(x + q, U + 0.775, z + e * 0.2), 0xf3ecd8);
      }
    }
    for (const x of [T.x1 - 0.6, T.xc + 0.55]) {
      b.geo(P, new THREE.CylinderGeometry(0.25, 0.19, 0.44, 14), at(x, U + 0.22, z0 + 0.5), 0xb5683f);
      strapPlants(x - 0.05, x + 0.05, z0 + 0.5, U + 0.42, 2, 0.8);
    }
  }

  // ---- 2. IDG ----
  {
    const S = L.B.IDG,
      C = COL.pale,
      H = 3.6,
      top = 14.4,
      w2 = S.w / 2,
      d2 = S.d / 2,
      UP = L.IDG_Y,
      TR = L.TERRACE;
    solid(S, 0, 0, S.w, S.d);
    spot(S, () => {
      edges(
        [
          [-w2, d2],
          [w2, d2],
          [w2, -d2],
          [-w2, -d2],
        ],
        len => {
          b.box(P, len + 0.16, UP - 0.06, 0.08, len / 2, 0, 0.04, COL.plinth, 'b');
          b.box(P, len + 0.3, 0.1, 0.17, len / 2, UP - 0.08, 0.085, COL.white, 'b');
        },
      );
      terrace(d2);
      b.in(at(0, UP, 0), () => {
        edges(
          [
            [-w2, d2],
            [w2, d2],
            [w2, -d2],
            [-w2, -d2],
          ],
          (len, i) => {
            const long = i % 2 === 0,
              rows = [];
            for (let f = 0; f < 4; f++) {
              let w = long
                ? even(16, len, 2.95, 0.5)
                : [
                    { x: len * 0.2, w: 1.8 },
                    { x: len * 0.8, w: 1.8 },
                  ];
              if (i === 0 && f === 0) w = w.filter((_, k) => k !== 7 && k !== 8);
              rows.push({ y: f * H + 0.95, h: 1.95, wins: w });
            }
            const opt = {
              frame: COL.alu,
              mull: long ? [0.333, 0.667] : [0.5],
              trans: [0.7],
              rec: 0.22,
              t: 0.055,
              sill: 0,
            };
            if (i === 0) {
              front(len, top, opt);
              b.in(at(L.CANTEEN.x0 + w2, 0, 0), () => canteen(L.CANTEEN.x1 - L.CANTEEN.x0));
            } else {
              wall(len, 0, top + 1.05, rows, C, opt);
              band(len, 0, 0.45, 0.08, COL.paleDk);
            }
            if (i) for (let f = 1; f < 5; f++) band(len, f * H - 0.16, 0.32, 0.2, COL.white);
            band(len, top + 0.95, 0.16, 0.15, COL.white);
            const step = (len - 1) / 16;
            if (i === 2)
              for (let k = 0; k <= 16; k++) b.box(P, 0.22, top, 0.22, 0.5 + step * k, 0, 0.11, COL.white, 'btd');
            if (!long) {
              const cx = len / 2;
              b.box(P, 2.6, 13.4, 0.2, cx, 0.5, 0.1, COL.white, 'b');
              b.poly(
                GL,
                [
                  [cx - 1, 1, 0.21],
                  [cx + 1, 1, 0.21],
                  [cx + 1, 13.6, 0.21],
                  [cx - 1, 13.6, 0.21],
                ],
                [0x2c3a47, 0x2c3a47, 0x5b7389, 0x5b7389],
              );
              for (let y = 1; y < 13.7; y += 1.8) b.box(P, 2, 0.08, 0.08, cx, y, 0.24, COL.alu, 'b');
              b.box(P, 0.07, 12.6, 0.08, cx, 1, 0.24, COL.alu, 'btd');
            }
          },
        );
        // roof deck, inner parapet, plant
        b.poly(
          P,
          [
            [-w2, top + 0.3, d2],
            [w2, top + 0.3, d2],
            [w2, top + 0.3, -d2],
            [-w2, top + 0.3, -d2],
          ],
          0xb37a5c,
        );
        for (const s of [-1, 1]) {
          b.box(P, S.w, 0.8, 0.2, 0, top + 0.3, s * (d2 - 0.1), COL.pale, 'd');
          b.box(P, 0.2, 0.8, S.d, s * (w2 - 0.1), top + 0.3, 0, COL.pale, 'd');
        }
        b.box(P, 9, 2.7, 5.6, 22.8, top + 0.3, -3.6, COL.pale);
        b.box(P, 9.5, 0.2, 6.1, 22.8, top + 3, -3.6, COL.white);
        b.box(P, 2.6, 2.4, 2.6, 25.8, top + 0.3, 4.6, COL.white);
        b.box(X, 4.5, 0.9, 2.2, 6, top + 0.3, 0, COL.steel);
        for (let k = 0; k < 9; k++) b.box(X, 0.3, 0.08, 2.3, 4 + k * 0.5, top + 1.2, 0, 0x5d646a);
        for (let k = 0; k < 6; k++) b.box(P, 1.1, 0.8, 0.5, -20 + k * 3, top + 0.3, -5.8, 0xe6e8e6);
      });
    });
    label(
      [{ text: 'Institute of Digital Governance', size: 0.56, y: 0.52, color: '#1b2c4a' }],
      { w: 5.6, h: 0.46, px: 190 },
      S,
      -0.15,
      3.02 + UP,
      d2 + 0.1,
      2,
    );
    solid(S, (TR.x0 + TR.x1) / 2, d2 + TR.out / 2, TR.x1 - TR.x0, TR.out);
    solid(S, (TR.x0 + TR.xc) / 2, d2 + TR.out + 0.4, TR.xc - TR.x0, 0.8);
    solid(S, (TR.x1 + TR.ramp) / 2, d2 + 1.35, TR.ramp - TR.x1, 2.7);
    solid(S, (TR.ramp + 28.4) / 2, d2 + 0.65, 28.4 - TR.ramp, 1.3);
  }

  // ---- 3. Dormitory ----
  {
    const S = L.B.CAFE,
      C = COL.cream,
      w2 = S.w / 2,
      d2 = S.d / 2,
      E = 10.6,
      o = 0.95;
    solid(S, 0, 0, S.w, S.d);
    spot(S, () => {
      edges(
        [
          [-w2, d2],
          [w2, d2],
          [w2, -d2],
          [-w2, -d2],
        ],
        (len, i) => {
          const u = i % 2 ? even(5, len, 1.6, 0.6) : even(8, len, 1.7, 0.6),
            g = i === 0 ? [] : i === 2 ? u : u.filter((_, k) => k !== 2);
          wall(
            len,
            0,
            E - 0.3,
            [
              { y: 1.2, h: 1.8, wins: g },
              { y: 4.8, h: 1.75, wins: u },
              { y: 7.95, h: 1.65, wins: u },
            ],
            C,
            { mull: [0.5], trans: [0.7] },
          );
          if (i) {
            band(len, 0, 0.6, 0.1, COL.plinth);
          }
          for (const y of [3.85, 7.05]) {
            band(len, y, 0.26, 0.1);
            band(len, y + 0.2, 0.1, 0.18);
          }
          band(len, 9.98, 0.34, 0.2);
          quoins(len, 0.7, 9.8, 1, 1);
          if (i === 0) {
            // glazed café front between cream piers
            for (let k = 0; k < 6; k++) {
              const x = 2.3 + k * 4.28;
              door(x + 0, 0.12, 3.7, 3.2, 0.05, k === 2 || k === 3 ? 4 : 3, 0x23292c);
            }
            for (let k = 0; k <= 6; k++) b.box(P, 0.5, 3.5, 0.3, 0.22 + k * 4.26, 0, 0.15, k % 6 ? C : COL.white, 'b');
            b.box(P, len + 0.4, 0.22, 3.3, len / 2, 3.5, 1.65, COL.white, 'b');
            b.box(P, len + 0.46, 0.1, 3.36, len / 2, 3.56, 1.65, COL.green, 'btd');
            b.box(P, len, 0.1, 4.4, len / 2, 0, 2.2, 0xb9a58c, 'bd');
            for (let k = 0; k < 5; k++) {
              const x = 1 + k * 6;
              b.box(X, 0.12, 3.4, 0.12, x, 0.1, 3.1, COL.black, 'td');
              post(S, x - w2, d2 + 3.1, 0.2);
            }
            for (let k = 0; k < 8; k++)
              if (k % 2) {
                const q = u[k];
                b.box(X, 0.85, 0.6, 0.35, q.x + 1.5, 4.9, 0.2, 0xe4e6e4, 'b');
              }
          }
        },
      );
      eave(-w2 - o, w2 + o, -d2 - o, d2 + o, E);
      hip(-w2 - o, w2 + o, -d2 - o, d2 + o, E);
    });
  }

  // ---- 4. perimeter wall and gate ----
  const W = L.WALL[0],
    end = W[W.length - 1],
    prev = W[W.length - 2],
    gl = Math.hypot(prev[0] - end[0], prev[1] - end[1]);
  const gdir = [(prev[0] - end[0]) / gl, (prev[1] - end[1]) / gl],
    GF = { at: end, rot: Math.atan2(gdir[1], gdir[0]) }; // gate frame: x runs east along the wall, +z faces the lane
  {
    const pts = W.slice(0, -1).concat([[end[0] + gdir[0] * 9.2, end[1] + gdir[1] * 9.2]]);
    const pilaster = (x, h = 2.3) => {
      b.box(P, 0.4, h, 0.4, x, 0, 0, COL.wall, 'td');
      b.box(P, 0.52, 0.1, 0.52, x, h, 0, COL.white);
    };
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i],
        q = pts[i + 1],
        len = Math.hypot(q[0] - p[0], q[1] - p[1]),
        rot = Math.atan2(q[1] - p[1], q[0] - p[0]),
        n = Math.round(len / 3.1),
        s = len / n;
      colliders.push(obb([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], rot, len, 0.4));
      b.in(at(p[0], 0, -p[1], rot), () => {
        for (let k = 0; k < n; k++) {
          const x = s * (k + 0.5),
            open = i === pts.length - 2 && k >= n - 5;
          pilaster(s * k);
          if (open) {
            b.box(P, s - 0.4, 0.55, 0.24, x, 0, 0, COL.wall, 'dlr');
            b.box(P, s - 0.4, 0.08, 0.34, x, 0.55, 0, COL.white, 'lr');
            grille(s * k + 0.2, s * (k + 1) - 0.2, 0.75, 2.05, 0, 0.15);
          } else {
            const c = shade(COL.wall, 0.95 + R() * 0.08);
            b.box(P, s - 0.4, 2.1, 0.14, x, 0, 0, c, 'dlrt');
            b.box(P, s - 0.4, 0.3, 0.24, x, 0, 0, COL.plinth, 'dlr');
            b.box(P, s - 0.4, 0.12, 0.3, x, 2.08, 0, COL.white, 'lr');
          }
        }
        if (i === pts.length - 2) pilaster(len);
      });
    }
  }
  spot(GF, () => {
    const big = (x, z, h = 2.7) => {
      b.box(P, 0.62, h, 0.62, x, 0, z, COL.wall, 'td');
      b.box(P, 0.7, 0.45, 0.7, x, 0, z, COL.plinth, 'd');
      b.box(P, 0.8, 0.14, 0.8, x, h, z, COL.white);
      b.box(P, 0.5, 0.14, 0.5, x, h + 0.14, z, COL.white, 'd');
    };
    big(0, 0);
    big(9.2, 0, 2.55);
    big(-12.1, -1.2);
    post(GF, 0, 0, 0.45);
    post(GF, 9.2, 0, 0.4);
    post(GF, -12.1, -1.2, 0.4);
    // sign wall 8.4 x 2.4 with coping, planter and strap leaves
    b.box(P, 8.6, 2.4, 0.32, 4.6, 0, 0, 0xf3f0e8, 'dlr');
    b.box(P, 8.6, 0.16, 0.56, 4.6, 2.4, 0, COL.white, 'lr');
    solid(GF, 4.6, 0.35, 9.2, 1.2);
    b.box(P, 8.4, 0.42, 0.8, 4.6, 0, 0.56, 0xefece4, 'db');
    b.box(P, 8.5, 0.07, 0.12, 4.6, 0.42, 0.94, COL.white);
    b.box(P, 8.3, 0.02, 0.66, 4.6, 0.4, 0.53, 0x4d3b2a, 'd');
    strapPlants(0.6, 8.6, 0.52, 0.4, 34, 0.4);
    // steel gate slid open behind the sign wall, with its rail across the opening
    b.box(X, 22, 0.02, 0.07, -1.2, 0.06, -0.62, 0x55595d, 'd');
    grille(-0.2, 9.9, 0.16, 2.15, -0.62, 0.16);
    b.box(X, 10.1, 0.16, 0.05, 4.85, 0.16, -0.62, COL.black);
    solid(GF, 4.85, -0.62, 10.1, 0.12);
    // guard hut
    const hx = -0.4,
      hz = -3.9;
    solid(GF, hx, hz, 2.3, 2.3);
    b.box(P, 2.3, 0.15, 2.3, hx, 0, hz, COL.conc, 'd');
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) b.box(P, 0.22, 2.6, 0.22, hx + sx * 0.98, 0.1, hz + sz * 0.98, COL.white, 'td');
    b.box(P, 2.1, 0.95, 2.1, hx, 0.12, hz, COL.wall, 'dt');
    b.box(P, 2.2, 0.06, 2.2, hx, 1.07, hz, COL.white);
    b.box(GL, 2, 1.25, 2, hx, 1.12, hz, 0x3d5162, 'dt');
    b.box(P, 2.1, 0.3, 2.1, hx, 2.35, hz, COL.wall, 'dt');
    b.box(P, 2.9, 0.14, 2.9, hx, 2.65, hz, COL.white);
    b.box(P, 2.5, 0.12, 2.5, hx, 2.79, hz, 0xa4563e);
    for (const s of [-1, 1]) {
      b.box(P, 0.06, 1.25, 2.06, hx + s * 0.3, 1.12, hz, COL.frame, 'td');
      b.box(P, 2.06, 1.25, 0.06, hx, 1.12, hz + s * 0.3, COL.frame, 'td');
    }
    // boom barrier, raised
    b.box(M.paint, 0.34, 1.05, 0.34, -2.3, 0, -2.6, 0xd9a21c, 'd');
    post(GF, -2.3, -2.6, 0.3);
    const a = (84 * PI) / 180,
      bx = -2.3,
      L2 = 6.5;
    for (let k = 0; k < 10; k++) {
      const p = t => [bx - Math.cos(a) * L2 * t, 0.95 + Math.sin(a) * L2 * t, -2.38];
      b.rod(M.paint, p(k / 10), p((k + 1) / 10), 0.1, k % 2 ? 0xc8261f : 0xf5f5f2);
    }
  });
  const letters = letterShapes();
  const word = (h, depth, gap, m, col, bevel) => {
    let w = 0;
    for (const l of letters) w += l[1] * h;
    w += gap * 3;
    let x = -w / 2;
    for (const [s, lw] of letters) {
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 1,
        curveSegments: 14,
        bevelEnabled: !!bevel,
        bevelSize: bevel / h,
        bevelThickness: bevel / depth,
        bevelSegments: 1,
      });
      g.applyMatrix4(new THREE.Matrix4().makeScale(h, h, depth));
      g.computeVertexNormals();
      b.geo(m, g, at(x, 0, -depth / 2), col);
      x += lw * h + gap;
    }
    return w;
  };
  spot(GF, () => b.in(at(2.3, 1.8, 0.2), () => word(0.52, 0.08, 0.08, M.paint, COL.navy, 0)));
  label(
    [
      { text: 'បណ្ឌិត្យសភាបច្ចេកវិទ្យាឌីជីថលកម្ពុជា', size: 0.52, y: 0.27, color: '#15233f' },
      { text: 'Cambodia Academy of Digital Technology', size: 0.43, y: 0.8, color: '#15233f' },
    ],
    { w: 7, h: 0.95, px: 256 },
    GF,
    4.45,
    1.25,
    0.165,
    3,
    0,
    0.009,
  );

  // ---- 5. lawn letters ----
  {
    const S = L.LETTERS;
    spot(S, () => {
      b.in(at(0, 0.05 + L.KERB, 0), () => word(S.height - 0.1, 0.75, 0.85, M.paint, 0x1d58bd, 0.025));
      b.box(P, S.width + 0.3, 0.07, 1.1, 0, L.KERB, 0, COL.conc, 'd');
    });
    solid(S, 0, 0, S.width, 0.9);
  }

  // ---- 6. basketball court, moved 1.5 m east so that it clears the Innovation Center footprint ----
  {
    const S0 = L.COURT,
      c = Math.cos(S0.rot),
      s = Math.sin(S0.rot),
      S = { ...S0, at: [S0.at[0] + 1.5 * c, S0.at[1] + 1.5 * s] },
      w = S.w,
      d = S.d;
    const tex = texture(560, 1040, (g, W, H) => {
      const k = 40;
      g.fillStyle = '#b3aa98';
      g.fillRect(0, 0, W, H);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '80,72,60' : '225,218,200'},${R() * 0.07})`;
        g.beginPath();
        g.arc(R() * W, R() * H, 6 + R() * 50, 0, 7);
        g.fill();
      }
      g.fillStyle = 'rgba(52,96,140,.6)';
      for (const y of [1.2, 19]) g.fillRect((7 - 2.45) * k, y * k, 4.9 * k, 5.8 * k);
      g.strokeStyle = '#f3f1ea';
      g.lineWidth = 3;
      const Rr = (x, y, a, e) => g.strokeRect(x * k, y * k, a * k, e * k),
        A = (x, y, r, p, q) => {
          g.beginPath();
          g.arc(x * k, y * k, r * k, p, q);
          g.stroke();
        };
      Rr(0.6, 1.2, 12.8, 23.6);
      Rr(4.55, 1.2, 4.9, 5.8);
      Rr(4.55, 19, 4.9, 5.8);
      A(7, 13, 1.8, 0, 7);
      A(7, 7, 1.8, 0, 7);
      A(7, 19, 1.8, 0, 7);
      A(7, 2.7, 6.2, 0.1, PI - 0.1);
      A(7, 23.3, 6.2, PI + 0.1, -0.1);
      g.beginPath();
      g.moveTo(0.6 * k, 13 * k);
      g.lineTo(13.4 * k, 13 * k);
      g.stroke();
    });
    const slab = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }),
    );
    slab.rotation.set(-PI / 2, 0, S.rot, 'YXZ');
    slab.rotation.set(-PI / 2, S.rot, 0, 'YXZ');
    slab.position.set(S.at[0], 0.08, -S.at[1]);
    slab.userData.noShadow = true;
    root.add(slab);
    spot(S, () => {
      b.box(P, w + 0.2, 0.075, d + 0.2, 0, 0, 0, COL.conc, 'd');
      for (const q of [-1, 1])
        b.in(at(0, 0, q * 12.6, q > 0 ? PI : 0), () => {
          b.box(X, 0.16, 3.2, 0.16, 0, 0.05, 0, 0x27476f, 'td');
          b.rod(X, [0, 3.1, 0], [0, 3.45, 1.1], 0.1, 0x27476f);
          b.rod(X, [0, 2.3, 0], [0, 3.05, 1.1], 0.07, 0x27476f);
          b.box(M.paint, 1.8, 1.05, 0.05, 0, 2.95, 1.15, 0xf4f4f0);
          for (const [bw, bh, by] of [
            [0.6, 0.04, 3.1],
            [0.6, 0.04, 3.51],
          ])
            b.box(M.paint, bw, bh, 0.01, 0, by, 1.182, 0xc93a2a, 'b');
          for (const e of [-0.29, 0.29]) b.box(M.paint, 0.04, 0.45, 0.01, e, 3.1, 1.182, 0xc93a2a, 'b');
          b.geo(
            X,
            new THREE.TorusGeometry(0.23, 0.018, 5, 16),
            at(0, 3.05, 1.45).multiply(new THREE.Matrix4().makeRotationX(PI / 2)),
            0xd9531e,
          );
          b.geo(M.mesh, new THREE.CylinderGeometry(0.22, 0.14, 0.4, 12, 1, true), at(0, 2.84, 1.45), 0xf5f5f5);
          post(S, 0, q * 12.6, 0.3);
        });
      const run = (x0, z0, x1, z1, h = 3) => {
        const len = Math.hypot(x1 - x0, z1 - z0),
          n = Math.round(len / 3),
          ry = Math.atan2(-(z1 - z0), x1 - x0);
        b.in(at(x0, 0, z0, ry), () => {
          for (let k = 0; k <= n; k++) b.box(X, 0.07, h, 0.07, (len * k) / n, 0, 0, 0x4d6b5c, 'td');
          for (const y of [0.12, h - 0.06]) b.box(X, len, 0.05, 0.05, len / 2, y, 0, 0x4d6b5c, 'lr');
          b.poly(
            M.mesh,
            [
              [0, 0.15, 0],
              [len, 0.15, 0],
              [len, h, 0],
              [0, h, 0],
            ],
            0x9db5a6,
          );
        });
        const cx = (x0 + x1) / 2,
          cz = (z0 + z1) / 2;
        colliders.push({
          type: 'obb',
          x: S.at[0] + cx * c + cz * s,
          z: -S.at[1] - cx * s + cz * c,
          hw: len / 2,
          hd: 0.08,
          rot: S.rot + ry,
        });
      };
      run(w / 2, -d / 2, w / 2, d / 2);
      run(-w / 2, -d / 2, w / 2, -d / 2);
      run(1, d / 2, w / 2, d / 2);
    });
  }

  // ---- satellite dish: paraboloid on a round pedestal, tilted east as in the aerial ----
  {
    const S = { at: L.DISH.at, rot: 0 },
      r = L.DISH.dia / 2,
      f = 6.2,
      y = q => (q * q) / (4 * f),
      hub = 6.6,
      col = COL.dish,
      lat = 0xc9cecf;
    post(S, 0, 0, 3);
    spot(S, () => {
      b.geo(P, new THREE.CylinderGeometry(2.7, 2.8, 3, 28, 1, true), at(0, 1.5, 0), 0xe3e0d8);
      b.geo(P, new THREE.CylinderGeometry(2.95, 2.95, 0.25, 28), at(0, 3.1, 0), COL.white);
      b.box(P, 1, 2.1, 0.1, 0, 0, 2.77, COL.alu, 'b');
      b.geo(X, new THREE.CylinderGeometry(0.75, 1.1, 2.1, 16), at(0, 4.2, 0), lat);
      b.box(X, 1.2, 1.3, 2.4, 0, 5, 0, lat);
      b.rod(X, [-1.8, 3.2, 0], [-2.6, 5.4, 0], 0.22, COL.steel);
      b.in(at(0, hub, 0, 0.25).multiply(new THREE.Matrix4().makeRotationZ((-28 * PI) / 180)), () => {
        const prof = [];
        for (let i = 0; i <= 7; i++) {
          const q = 0.15 + ((r - 0.15) * i) / 7;
          prof.push(new THREE.Vector2(q, y(q)));
        }
        const lathe = new THREE.LatheGeometry(prof, 48);
        b.geo(M.leaf, lathe, null, col);
        b.geo(X, new THREE.CylinderGeometry(1.1, 0.9, 1.3, 16), at(0, -0.65, 0), lat);
        const N = 24,
          bk = q => y(q) - 0.12 - 0.95 * (1 - (q / r) ** 2); // back chord of the lattice
        for (let k = 0; k < N; k++) {
          const a = (k / N) * 2 * PI,
            c = Math.cos(a),
            s = Math.sin(a),
            pt = (q, h) => [c * q, h, s * q],
            Q = [1, 2.8, 4.6, 6.3, r - 0.05];
          for (let i = 0; i < 4; i++) {
            b.rod(X, pt(Q[i], bk(Q[i])), pt(Q[i + 1], bk(Q[i + 1])), 0.07, lat);
            if (i < 3) b.rod(X, pt(Q[i], bk(Q[i])), pt(Q[i + 1], y(Q[i + 1])), 0.045, lat);
            if (i) {
              const a2 = ((k + 1) / N) * 2 * PI;
              b.rod(X, pt(Q[i], bk(Q[i])), [Math.cos(a2) * Q[i], bk(Q[i]), Math.sin(a2) * Q[i]], 0.05, lat);
            }
          }
        }
        b.geo(
          X,
          new THREE.TorusGeometry(r, 0.06, 5, 48),
          new THREE.Matrix4().makeRotationX(PI / 2).setPosition(0, y(r), 0),
          col,
        );
        for (let k = 0; k < 4; k++) {
          const a = (k * PI) / 2 + 0.4;
          b.rod(X, [Math.cos(a) * 5, y(5), Math.sin(a) * 5], [Math.cos(a) * 0.3, f, Math.sin(a) * 0.3], 0.1, col);
        }
        b.geo(X, new THREE.CylinderGeometry(0.35, 0.5, 0.9, 12), at(0, f, 0), col);
        b.geo(X, new THREE.CylinderGeometry(0.18, 0.4, 1.6, 12), at(0, 0.9, 0), col);
      });
    });
  }

  // ---- motorbike shelter: east of the forecourt paving, long side facing it ----
  {
    const S = { at: [69.3, -71], rot: ((15.1 - 90) * PI) / 180 },
      len = 17,
      dp = 4.6; // +z faces west
    spot(S, () => {
      b.box(P, len, 0.06, dp, 0, 0, 0, COL.conc, 'd');
      for (let k = 0; k < 6; k++) {
        const x = -len / 2 + 0.3 + (k * (len - 0.6)) / 5;
        for (const [z, h] of [
          [-1.9, 2.35],
          [1.9, 2.75],
        ]) {
          b.box(X, 0.1, h, 0.1, x, 0, z, COL.steel, 'td');
          post(S, x, z, 0.15);
        }
        b.rod(X, [x, 2.32, -2.4], [x, 2.83, 2.5], 0.07, COL.steel, 0.12);
      }
      for (const z of [-2.1, -0.7, 0.7, 2.1]) b.box(X, len, 0.07, 0.05, 0, 2.6 + z * 0.104, z, COL.steel, 'lr');
      const n = 84,
        rp = (i, z) => [-len / 2 - 0.2 + ((len + 0.4) * i) / n, 2.68 + z * 0.104 + (i % 2 ? 0.045 : 0), z];
      for (let i = 0; i < n; i++) b.poly(M.leaf, [rp(i, 2.6), rp(i + 1, 2.6), rp(i + 1, -2.6), rp(i, -2.6)], 0xb9c4cb);
    });
  }

  // ---- flags ----
  const FS = L.B.IDT,
    fg = new THREE.Group();
  fg.position.set(FS.at[0], 0, -FS.at[1]);
  fg.rotation.y = FS.rot;
  const flagTex = texture(384, 256, (g, W, H) => {
    g.fillStyle = '#032ea1';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#e00025';
    g.fillRect(0, H / 4, W, H / 2);
    g.fillStyle = '#fff';
    const cx = W / 2,
      by = H * 0.69,
      rc = (x, y, w, h) => g.fillRect(cx + x - w / 2, by - y - h, w, h),
      tower = (x, y, w, h) => {
        g.beginPath();
        g.moveTo(cx + x - w / 2, by - y);
        g.quadraticCurveTo(cx + x - w / 2, by - y - h * 0.7, cx + x, by - y - h);
        g.quadraticCurveTo(cx + x + w / 2, by - y - h * 0.7, cx + x + w / 2, by - y);
        g.fill();
      };
    rc(0, 0, 150, 10);
    rc(0, 12, 130, 9);
    rc(0, 23, 112, 18);
    tower(-42, 41, 24, 38);
    tower(42, 41, 24, 38);
    tower(0, 41, 30, 56);
    g.fillStyle = '#e00025';
    for (const x of [-44, -22, 0, 22, 44]) rc(x, 23, 7, 12);
  });
  const fGeo = new THREE.PlaneGeometry(2.4, 1.6, 10, 4);
  fGeo.translate(1.24, 0, 0);
  const flag = new THREE.Mesh(
    fGeo,
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }),
  );
  flag.position.set(11.6, 9.2, 11.6);
  flag.userData.keep = true;
  flag.castShadow = true;
  fg.add(flag);
  root.add(fg);
  spot(FS, () => {
    for (const px of [10, 13.2])
      for (let i = 0; i < 6; i++) {
        const p = (k, y) => [px + 0.04 + k * 0.3, y - k * 0.03, 11.6 + (Math.sin(k * 1.1 + px) * 0.1 * k) / 3];
        b.poly(M.leaf, [p(i, 7.2), p(i + 1, 7.2), p(i + 1, 8.4), p(i, 8.4)], 0x1d58bd);
      }
  });
  const fp = ((fGeo.userData.dyn = 1), fGeo).attributes.position,
    fx = Float32Array.from({ length: fp.count }, (_, i) => fp.getX(i));

  root.add(b.meshes());
  const out = bake(root);
  {
    const S = L.B.IDT,
      c = Math.cos(S.rot),
      s = Math.sin(S.rot),
      m = makeMinibus();
    m.position.set(S.at[0] + BUS.x * c + BUS.z * s, 0.045, -S.at[1] - BUS.x * s + BUS.z * c);
    m.rotation.y = S.rot - PI / 2;
    out.add(m);
  }
  return {
    group: out,
    colliders,
    update(dt, t) {
      if (!fp.array) return;
      for (let i = 0; i < fp.count; i++) {
        const x = fx[i];
        fp.setZ(i, Math.sin(x * 2.6 - t * 5) * 0.11 * x);
      }
      fp.needsUpdate = true;
    },
  };
}
