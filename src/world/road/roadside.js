// Everything built along National Road 6 and the access lane: road furniture, shophouses, stalls, fences, signs.
// Geometry is written straight into per-chunk, per-material buffers (8 chunks along the road + 1 for the lane).
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { makeBikeLow } from '../../vehicles/bikes.js';
import { weather } from '../../render/detail.js';
import { facadeAtlas, signAtlas, corrugated, plasterTex, soilTex, SHOPS } from './street-textures.js';

const TAU = Math.PI * 2,
  NC = 9,
  LANE_CH = 8;
const LIN = new Map();
const C = (hex, k = 1) => {
  if (!LIN.has(hex)) {
    const c = new THREE.Color(hex);
    LIN.set(hex, [c.r, c.g, c.b]);
  }
  const c = LIN.get(hex);
  return k === 1 ? c : [c[0] * k, c[1] * k, c[2] * k];
};

// Textures are painted in street-textures.js. Open shop fronts are real rooms; the others are closed or glazed.
const ROOMS = new Set([
  'gStore',
  'gHalf',
  'gCafe',
  'gTools',
  'gBuild',
  'gCloth',
  'gFurn',
  'gWater',
  'gSalon',
  'gPharm',
]);
// swatches of the facade atlas that act as materials of their own: glossy plastic, bright steel, rubber, enamel, lamp
const SW = { gloss: 'pGloss', steel: 'pSteel', rubber: 'pRubber', enamel: 'pEnamel', lamp: 'pLamp' };

// ------------------------------------------------------------------ buffers
// i: triangles that are always drawn; j: fine detail, drawn only when the camera is near the chunk
class Buf {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.c = [];
    this.i = [];
    this.j = [];
  }
}

let SHARED; // atlases and materials are made once and used by every street module
export const build = ctx => street(ctx);
// street(ctx) builds the northern stretch near the campus. street(ctx, seg) gives another module the same toolkit:
// seg = { name, NB, SB, nc, seed, content(api) } with NB/SB as [east,north] polylines in driving direction (SB may equal NB on two-way roads).
export async function street(ctx, seg) {
  const R = L.rng(seg?.seed ?? 6011),
    TR = L.rng(77),
    pick = a => a[(R() * a.length) | 0],
    rr = (a, b) => a + (b - a) * R();
  SHARED ??= (() => {
    const fa = facadeAtlas(TR),
      sa = signAtlas(TR),
      co = corrugated(TR),
      U = fa.uv,
      S = sa.uv,
      plaster = plasterTex(),
      soil = soilTex(TR);
    const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o }),
      v2 = k => new THREE.Vector2(k, k);
    const M = {
      paint: std({ map: plaster }),
      fac: std({
        map: fa.map,
        alphaTest: 0.42,
        roughness: 1,
        metalness: 1,
        roughnessMap: fa.orm,
        metalnessMap: fa.orm,
        normalMap: fa.nor,
        normalScale: v2(0.9),
        emissive: 0xffffff,
        emissiveMap: fa.emi,
        emissiveIntensity: 0.95,
      }),
      metal: std({
        map: co.map,
        normalMap: co.nor,
        roughness: 0.58,
        metalness: 0.15,
        normalScale: v2(0.7),
        side: THREE.DoubleSide,
      }),
      sign: std({ map: sa.map, roughness: 0.42, emissive: 0xffffff, emissiveMap: sa.emi, emissiveIntensity: 0.5 }),
      soil: std({ map: soil, roughness: 1 }),
    };
    const M_prop = M.fac.clone();
    weather(M_prop, { bump: 0.12, dirt: 0.35 });
    weather(M.fac, { bump: 0.2, dirt: 0.5 });
    weather(M.sign, { bump: 0.08, dirt: 0.4 }); // done here because weatherAll skips materials that glow
    return { fa, sa, co, U, S, plaster, soil, std, M, M_prop };
  })();
  const { fa, sa, co, U, S, plaster, soil, std, M } = SHARED;
  const chunks = Array.from({ length: NC }, () => ({ line: [] })),
    colliders = [];
  const NB = L.path(seg?.NB ?? L.NB),
    SB = L.path(seg?.SB ?? L.SB),
    LN = L.path(L.LANE),
    CL = NB.length / 8;
  const chAt = (x, z) => Math.max(0, Math.min(7, (NB.nearest(x, z).s / CL) | 0));

  // current local frame: origin on the ground, +z towards the road, +x along it
  let F = null;
  const frame = (x, z, rot, ch, y = 0) => (F = { x, y, z, rot, c: Math.cos(rot), s: Math.sin(rot), ch });
  const front = (P, s, off, ch) => {
    const a = P.at(s, off),
      k = off < 0 ? -1 : 1;
    return frame(a.x, a.z, Math.atan2(a.dz * k, -a.dx * k), ch ?? chAt(a.x, a.z));
  };
  const along = (P, s, off, ch) => {
    const a = P.at(s, off);
    return frame(a.x, a.z, a.heading + Math.PI, ch ?? chAt(a.x, a.z));
  }; // +z faces oncoming traffic
  const sub = (x, z, dr = 0, y = 0) => {
    const f = F;
    F = {
      x: f.x + x * f.c + z * f.s,
      y: f.y + y,
      z: f.z - x * f.s + z * f.c,
      rot: f.rot + dr,
      c: Math.cos(f.rot + dr),
      s: Math.sin(f.rot + dr),
      ch: f.ch,
    };
    return f;
  };
  const W = (x, y, z) => [F.x + x * F.c + z * F.s, F.y + y, F.z - x * F.s + z * F.c];
  const cobb = (x, z, w, d) => {
    const p = W(x, 0, z);
    colliders.push({ type: 'obb', x: p[0], z: p[2], hw: w / 2, hd: d / 2, rot: F.rot });
  };
  const ccir = (x, z, r) => {
    const p = W(x, 0, z);
    colliders.push({ type: 'circle', x: p[0], z: p[2], r });
  };
  let DT = 0;
  const fine = fn => {
    const o = DT,
      f = F;
    DT = 1;
    fn();
    DT = o;
    F = f;
  }; // detail that is dropped when the camera is far away
  let VR = L.rng((seg?.seed ?? 6011) ^ 0x5a17),
    vr = (a, b) => a + (b - a) * VR(),
    vp = a => a[(VR() * a.length) | 0]; // looks only; R alone decides the layout
  // ---- props: small street objects are modelled once per variant and drawn as instances of one BatchedMesh.
  // prop(key, make, x, z, r, { y, s, c, far }): make() models the thing around the local origin; c tints it; far = distance at which it is dropped
  let CAP = null;
  const placed = [],
    PROPS = (SHARED.props ??= new Map()),
    sw = m => SW[m] ?? (CAP && (m === 'paint' || m === 'metal') ? 'pMatte' : undefined);
  function prop(key, make, x, z, r = 0, { y = 0, s = 1, c, far = 140 } = {}) {
    const f0 = F;
    if (CAP) {
      F = sub(x, z, r, y) && F;
      make();
      F = f0;
      return;
    }
    if (!PROPS.has(key)) {
      const v0 = VR,
        d0 = DT;
      let h = 7;
      for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) | 0;
      VR = L.rng(h);
      DT = 0;
      CAP = new Buf();
      F = { x: 0, y: 0, z: 0, rot: 0, c: 1, s: 0, ch: 0 };
      make();
      const b = CAP,
        g = new THREE.BufferGeometry(),
        at = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k));
      at('position', b.p, 3);
      at('normal', b.n, 3);
      at('uv', b.t, 2);
      at('color', b.c, 3);
      g.setIndex(b.i.concat(b.j));
      g.computeBoundingSphere();
      PROPS.set(key, g);
      CAP = null;
      VR = v0;
      DT = d0;
      F = f0;
    }
    const q = W(x, y, z);
    placed.push({ key, x: q[0], y: q[1], z: q[2], r: F.rot + r, s, c, far });
  }
  const buf = m => {
    if (CAP) return CAP;
    if (sw(m)) m = 'fac';
    return chunks[F.ch][m] || (chunks[F.ch][m] = new Buf());
  };
  function wquad(b, A, B, Cc, D, uv, col, colT) {
    // world-space corners, counter-clockwise from the front; uv [u0,v0,u1,v1]; col may hold 4 corner colours (12 numbers)
    let ux = B[0] - A[0],
      uy = B[1] - A[1],
      uz = B[2] - A[2],
      vx = D[0] - A[0],
      vy = D[1] - A[1],
      vz = D[2] - A[2];
    if (ux * ux + uy * uy + uz * uz < 1e-9) {
      ux = Cc[0] - A[0];
      uy = Cc[1] - A[1];
      uz = Cc[2] - A[2];
    } else if (vx * vx + vy * vy + vz * vz < 1e-9) {
      vx = Cc[0] - A[0];
      vy = Cc[1] - A[1];
      vz = Cc[2] - A[2];
    }
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const k = b.p.length / 3,
      T = colT || col,
      c = b.c,
      ix = DT ? b.j : b.i;
    b.p.push(A[0], A[1], A[2], B[0], B[1], B[2], Cc[0], Cc[1], Cc[2], D[0], D[1], D[2]);
    b.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    b.t.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3]);
    if (col.length === 12) for (let i = 0; i < 12; i++) c.push(col[i]);
    else c.push(col[0], col[1], col[2], col[0], col[1], col[2], T[0], T[1], T[2], T[0], T[1], T[2]);
    ix.push(k, k + 1, k + 2);
    if (Cc[0] !== D[0] || Cc[1] !== D[1] || Cc[2] !== D[2]) ix.push(k, k + 2, k + 3);
  }
  const quad = (m, a, b, c, d, uv, col, colT) =>
    wquad(
      buf(m),
      W(a[0], a[1], a[2]),
      W(b[0], b[1], b[2]),
      W(c[0], c[1], c[2]),
      W(d[0], d[1], d[2]),
      sw(m) ? U[sw(m)] : uv,
      col,
      colT,
    );
  const scaleOf = { paint: 3, metal: 2, soil: 7 };
  const muv = (m, w, h) => {
    if (sw(m)) return U[sw(m)];
    const s = scaleOf[m] || 1;
    return [0, 0, w / s, h / s];
  };
  const sub4 = (u, a, b, c, d) => [
    u[0] + (u[2] - u[0]) * a,
    u[1] + (u[3] - u[1]) * b,
    u[0] + (u[2] - u[0]) * c,
    u[1] + (u[3] - u[1]) * d,
  ]; // part of an atlas cell, fractions from bottom left
  const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k],
    four = (c, a, b, d, e) => [...dim(c, a), ...dim(c, b), ...dim(c, d), ...dim(c, e)];
  const wall = (m, x0, x1, y0, y1, z, uv, col, colT) =>
    quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], uv || muv(m, x1 - x0, y1 - y0), col, colT);
  // side wall at x, facing dir (+1/-1), from z0 (back) to z1 (front)
  const side = (m, x, z0, z1, y0, y1, dir, uv, col, colT) =>
    dir > 0
      ? quad(m, [x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], uv || muv(m, z1 - z0, y1 - y0), col, colT)
      : quad(m, [x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], uv || muv(m, z1 - z0, y1 - y0), col, colT);
  const flat = (m, x0, x1, z0, z1, y, uv, col) =>
    quad(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], uv || muv(m, x1 - x0, z1 - z0), col);
  const under = (m, x0, x1, z0, z1, y, col) =>
    quad(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], muv(m, x1 - x0, z1 - z0), col);
  const back = (m, x0, x1, y0, y1, z, uv, col) =>
    quad(m, [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], uv || muv(m, x1 - x0, y1 - y0), col);
  function box(m, x, y, z, w, h, d, col, faces = 'FBLRT', uv) {
    // x,z centre, y bottom
    const x0 = x - w / 2,
      x1 = x + w / 2,
      z0 = z - d / 2,
      z1 = z + d / 2,
      y1 = y + h;
    if (faces.includes('F')) wall(m, x0, x1, y, y1, z1, uv, col);
    if (faces.includes('B')) back(m, x0, x1, y, y1, z0, uv, col);
    if (faces.includes('L')) side(m, x0, z0, z1, y, y1, -1, uv, col);
    if (faces.includes('R')) side(m, x1, z0, z1, y, y1, 1, uv, col);
    if (faces.includes('T')) flat(m, x0, x1, z0, z1, y1, uv, col);
    if (faces.includes('U')) under(m, x0, x1, z0, z1, y, col);
  }
  function beam(m, a, b, r0, r1, n, col, cap) {
    // tube between local points
    const A = W(a[0], a[1], a[2]),
      Bp = W(b[0], b[1], b[2]),
      d = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]],
      l = Math.hypot(d[0], d[1], d[2]) || 1;
    d[0] /= l;
    d[1] /= l;
    d[2] /= l;
    const u = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
      e = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
      el = Math.hypot(e[0], e[1], e[2]);
    e[0] /= el;
    e[1] /= el;
    e[2] /= el;
    const f = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
      G = buf(m),
      k = G.p.length / 3,
      ix = DT ? G.j : G.i,
      u4 = sw(m) ? U[sw(m)] : null;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU,
        c = Math.cos(t),
        s = Math.sin(t),
        nx = e[0] * c + f[0] * s,
        ny = e[1] * c + f[1] * s,
        nz = e[2] * c + f[2] * s;
      G.p.push(A[0] + nx * r0, A[1] + ny * r0, A[2] + nz * r0, Bp[0] + nx * r1, Bp[1] + ny * r1, Bp[2] + nz * r1);
      G.n.push(nx, ny, nz, nx, ny, nz);
      if (u4) G.t.push(u4[0], u4[1], u4[2], u4[3]);
      else G.t.push(i / n, 0, i / n, l / 3);
      G.c.push(col[0], col[1], col[2], col[0], col[1], col[2]);
      if (i < n) {
        const j = k + i * 2;
        ix.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
      }
    }
    if (cap)
      for (const [P, r, q] of [
        [A, r0, -1],
        [Bp, r1, 1],
      ]) {
        const c0 = G.p.length / 3,
          uu = u4 ? u4[0] : 0.5,
          vv = u4 ? u4[1] : 0.5;
        G.p.push(P[0], P[1], P[2]);
        G.n.push(d[0] * q, d[1] * q, d[2] * q);
        G.t.push(uu, vv);
        G.c.push(col[0], col[1], col[2]);
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * TAU,
            c = Math.cos(t),
            s = Math.sin(t);
          G.p.push(
            P[0] + (e[0] * c + f[0] * s) * r,
            P[1] + (e[1] * c + f[1] * s) * r,
            P[2] + (e[2] * c + f[2] * s) * r,
          );
          G.n.push(d[0] * q, d[1] * q, d[2] * q);
          G.t.push(uu, vv);
          G.c.push(col[0], col[1], col[2]);
          if (i < n) q > 0 ? ix.push(c0, c0 + i + 1, c0 + i + 2) : ix.push(c0, c0 + i + 2, c0 + i + 1);
        }
      }
  }
  const cyl = (x, y, z, r0, r1, h, n, col, cap = true, m = 'paint') =>
    beam(m, [x, y, z], [x, y + h, z], r0, r1, n, col, cap);
  function cone(m, x, y, z, r, h, n, col, col2) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU,
        p = [x + Math.sin(a) * r, y, z + Math.cos(a) * r],
        q = [x + Math.sin(b) * r, y, z + Math.cos(b) * r],
        t = [x, y + h, z];
      if (!col2) continue;
      quad(m, p, q, t, t, [0, 0, 1, 1], i & 1 ? col2 : col);
      if (m === 'paint') quad(m, q, p, t, t, [0, 0, 1, 1], C(0x6b6458));
    }
    if (!col2)
      lathe(
        m,
        x,
        y,
        z,
        [
          [r, 0],
          [0, h],
        ],
        n,
        col,
      );
  }
  // smooth surface over a (nu x nv) grid; P(u,v) returns local coordinates, u x v gives the front. two: also draw the back, tinted
  function grid(m, P, nu, nv, uv, col, two) {
    const b = buf(m),
      q = [],
      ix = DT ? b.j : b.i;
    if (sw(m)) uv = U[sw(m)];
    uv ||= [0, 0, 1, 1];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const p = P(i / nu, j / nv);
        q.push(W(p[0], p[1], p[2]));
      }
    const at = (i, j) => q[Math.max(0, Math.min(nv, j)) * (nu + 1) + Math.max(0, Math.min(nu, i))];
    for (const s of two ? [1, -1] : [1]) {
      const k = b.p.length / 3,
        c = s > 0 ? col : two === true ? dim(col, 0.55) : two;
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const p = at(i, j),
            a = at(i - 1, j),
            e = at(i + 1, j),
            d = at(i, j - 1),
            f = at(i, j + 1),
            ux = e[0] - a[0],
            uy = e[1] - a[1],
            uz = e[2] - a[2],
            vx = f[0] - d[0],
            vy = f[1] - d[1],
            vz = f[2] - d[2];
          let nx = uy * vz - uz * vy,
            ny = uz * vx - ux * vz,
            nz = ux * vy - uy * vx;
          const l = s / (Math.hypot(nx, ny, nz) || 1);
          b.p.push(p[0], p[1], p[2]);
          b.n.push(nx * l, ny * l, nz * l);
          b.t.push(uv[0] + ((uv[2] - uv[0]) * i) / nu, uv[1] + ((uv[3] - uv[1]) * j) / nv);
          b.c.push(c[0], c[1], c[2]);
          if (i < nu && j < nv) {
            const o = k + j * (nu + 1) + i;
            s > 0
              ? ix.push(o, o + 1, o + nu + 2, o, o + nu + 2, o + nu + 1)
              : ix.push(o, o + nu + 2, o + 1, o, o + nu + 1, o + nu + 2);
          }
        }
    }
  }
  const N_ = p => p.length - 1;
  // turned shape: prof [[radius, y], ...] from the bottom up; edges sharper than about 50 degrees stay sharp
  function lathe(m, x, y, z, prof, n, col, { uv, sx = 1, sz = 1, wob } = {}) {
    const yb = prof[0][1],
      yh = Math.max(0.01, prof[N_(prof)][1] - yb);
    const b = buf(m),
      ix = DT ? b.j : b.i,
      N = prof.length - 1,
      nr = [];
    if (sw(m)) uv = U[sw(m)];
    uv ||= [0, 0, 2, 1];
    for (let i = 0; i < N; i++) {
      const dr = prof[i + 1][0] - prof[i][0],
        dy = prof[i + 1][1] - prof[i][1],
        l = Math.hypot(dr, dy) || 1;
      nr.push([dy / l, -dr / l]);
    }
    const bl = (a, c) => {
      if (!c || a[0] * c[0] + a[1] * c[1] < 0.62) return a;
      const p = a[0] + c[0],
        q = a[1] + c[1],
        l = Math.hypot(p, q);
      return [p / l, q / l];
    };
    for (let i = 0; i < N; i++) {
      const k = b.p.length / 3,
        e = [bl(nr[i], nr[i - 1]), bl(nr[i], nr[i + 1])];
      for (let t = 0; t < 2; t++) {
        const [r, h] = prof[i + t],
          [a, q] = e[t],
          v = uv[1] + ((uv[3] - uv[1]) * (i + t)) / N;
        for (let j = 0; j <= n; j++) {
          const w = (j / n) * TAU,
            s = Math.sin(w),
            c = Math.cos(w),
            sh = 0.62 + 0.38 * Math.min(1, ((h - yb) / yh) * 1.6),
            f = wob && r ? r * (1 + wob * Math.sin((j % n) * 5.3 + i * 2.1 + t * 2.1)) : r,
            p = W(x + s * f * sx, y + h, z + c * f * sz),
            nx = (s * a) / sx,
            nz = (c * a) / sz,
            l = 1 / Math.hypot(nx, q, nz);
          b.p.push(p[0], p[1], p[2]);
          b.n.push((nx * F.c + nz * F.s) * l, q * l, (nz * F.c - nx * F.s) * l);
          b.t.push(uv[0] + ((uv[2] - uv[0]) * j) / n, v);
          b.c.push(col[0] * sh, col[1] * sh, col[2] * sh);
        }
      }
      const o0 = prof[i][0] > 1e-4,
        o1 = prof[i + 1][0] > 1e-4;
      for (let j = 0; j < n; j++) {
        const o = k + j,
          u = o + n + 1;
        if (o0) ix.push(o, o + 1, u + 1);
        if (o1) ix.push(o, u + 1, u);
      }
    }
  }
  const blob = (m, x, y, z, rx, ry, rz, n, k, col, o = {}) =>
    lathe(
      m,
      x,
      y,
      z,
      Array.from({ length: k + 1 }, (_, i) => {
        const a = (i / k - 0.5) * Math.PI,
          e = o.pow ?? 1;
        return [
          Math.pow(Math.max(0, Math.cos(a)), e) * rx,
          Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * ry,
        ];
      }),
      n,
      col,
      { ...o, sz: rz / rx },
    );
  function torus(m, x, y, z, r, t, n, k, col, ax = 'y', flat = 1) {
    grid(
      m,
      (u, v) => {
        const a = u * TAU,
          w = v * TAU,
          q = r + Math.cos(w) * t,
          s = Math.sin(w) * t * flat,
          c = Math.cos(a) * q,
          d = Math.sin(a) * q;
        return ax === 'y' ? [x + c, y - s, z + d] : ax === 'x' ? [x - s, y + c, z + d] : [x + d, y + c, z - s];
      },
      n,
      k,
      [0, 0, 4, 1],
      col,
    );
  }
  function tube(m, pts, r, n, col) {
    for (let i = 1; i < pts.length; i++) beam(m, pts[i - 1], pts[i], r, r, n, col, false);
  }
  // slab with rounded corners (seats, table tops, cushions); y is the bottom
  function pad(m, x, y, z, w, h, d, r, col, top = col) {
    const q = [],
      np = 3;
    for (const [sx, sz, a0] of [
      [1, 1, 0],
      [1, -1, 1],
      [-1, -1, 2],
      [-1, 1, 3],
    ])
      for (let i = 0; i < np; i++) {
        const a = ((a0 + i / (np - 1)) * Math.PI) / 2;
        q.push([
          x + sx * (w / 2 - r) + Math.sin(a) * r,
          z + sz * (d / 2 - r) + Math.cos(a) * r,
          Math.sin(a),
          Math.cos(a),
        ]);
      }
    const b = buf(m),
      ix = DT ? b.j : b.i,
      u = sw(m) ? U[sw(m)] : [0, 0, w / 3, d / 3],
      k = b.p.length / 3,
      n = q.length;
    for (let i = 0; i <= n; i++)
      for (const e of [0, 1]) {
        const c = q[i % n],
          p = W(c[0], y + e * h, c[1]);
        b.p.push(p[0], p[1], p[2]);
        b.n.push(c[2] * F.c + c[3] * F.s, 0, c[3] * F.c - c[2] * F.s);
        b.t.push(u[0] + ((u[2] - u[0]) * i) / n, e ? u[3] : u[1]);
        b.c.push(col[0], col[1], col[2]);
        if (i < n) {
          const o = k + i * 2;
          ix.push(o, o + 2, o + 3, o, o + 3, o + 1);
        }
      }
    for (const e of [1, 0]) {
      const o = b.p.length / 3,
        cc = e ? top : dim(col, 0.6);
      for (const c of q) {
        const p = W(c[0], y + e * h, c[1]);
        b.p.push(p[0], p[1], p[2]);
        b.n.push(0, e ? 1 : -1, 0);
        b.t.push(u[0] + (u[2] - u[0]) * ((c[0] - x) / w + 0.5), u[1] + (u[3] - u[1]) * ((c[1] - z) / d + 0.5));
        b.c.push(cc[0], cc[1], cc[2]);
      }
      for (let i = 1; i < n - 1; i++) e ? ix.push(o, o + i, o + i + 1) : ix.push(o, o + i + 1, o + i);
    }
  }
  // moulding along x: prof [[z, y], ...] from the bottom to the top, offsets from (y, z); ends closes both sides
  function mould(m, x0, x1, y, z, prof, col, ends) {
    for (let i = 1; i < prof.length; i++) {
      const [a, b] = prof[i - 1],
        [c, d] = prof[i],
        s = c > a + 0.001 && d - b < 0.02 ? 0.62 : 1;
      quad(
        m,
        [x0, y + b, z + a],
        [x1, y + b, z + a],
        [x1, y + d, z + c],
        [x0, y + d, z + c],
        muv(m, x1 - x0, 0.15),
        dim(col, s),
      );
    }
    if (ends) {
      const y0 = y + prof[0][1],
        y1 = y + prof[prof.length - 1][1],
        zm = z + Math.max(...prof.map(q => q[0])) * 0.8;
      for (const s of [-1, 1]) side(m, s < 0 ? x0 : x1, z + Math.min(...prof.map(q => q[0])), zm, y0, y1, s, 0, col);
    }
  }

  // ---------------------------------------------------------------- buildings
  const WALLS = [
    0xf3ead2, 0xf6f3ea, 0xefdcae, 0xf0cfa0, 0xe8e6df, 0xd9e2d3, 0xcfdde6, 0xf2dcd0, 0xe9c97f, 0xdedad0, 0xf7f5f0,
    0xc9d3cf,
  ];
  const ACC = [0xb7432f, 0x2f6f9f, 0x3b7d5a, 0xd9a22b, 0x7a4a2b, 0x5b6670, 0xc46a2d];
  const ROOF = [0x9aa6ae, 0x7f93a8, 0xb0b5b5, 0x9d4a38, 0x5f7f9a, 0xa9a59b, 0x6d8a78];
  const STEEL = C(0xd4dade),
    CONC = C(0xb7b3aa),
    DARK = C(0x3b3b3c);
  const rails = ['rBars', 'rGold', 'rBalus', 'rGlass', 'rMesh'],
    ups = ['uGreen', 'uBrown', 'uSlide', 'uArch', 'uGrille', 'uLaundry', 'uBand', 'uCurtain'];
  const WH = C(0xffffff),
    ALU = C(0xc4c9cc),
    GALV = C(0x9aa1a3),
    BLK = C(0x1c1d1f),
    RUST = C(0x8a5a3c),
    WOOD = C(0x8b5e38),
    BLUEP = C(0x2d7fc4);
  function acUnit(x, y, z, s0 = 1) {
    prop(
      'ac',
      () => {
        const s = 1;
        const w = 0.82 * s,
          h = 0.56 * s;
        box('enamel', 0, 0, 0, w, h, 0.3 * s, C(0xdedfd9), 'LRTU');
        wall('fac', -w / 2, w / 2, 0, h, 0.15 * s, U.acBox, WH);
        for (const a of [-0.3, 0.3]) {
          box('paint', a * s, -0.05, -0.06, 0.04, 0.05, 0.42, GALV, 'FLR');
          beam('paint', [a * s, -0.32, -0.2], [a * s, -0.04, 0.1], 0.014, 0.014, 3, GALV);
        }
      },
      x,
      z,
      0,
      { y, s: s0, far: 200 },
    );
  }
  function tank(tx, ty, tz) {
    const v = R() < 0.6,
      k = (VR() * 3) | 0;
    prop(
      'tank' + k + v,
      () => {
        const h = 0.95,
          x = 0,
          y = 0,
          z = 0;
        for (const a of [-0.48, 0.48])
          for (const b of [-0.42, 0.42]) box('paint', x + a, y, z + b, 0.06, h, 0.06, GALV, b > 0 ? 'FLR' : 'LR');
        box('paint', x, y + h - 0.06, z, 1.1, 0.08, 1, GALV, 'FBLRU');
        const c = [STEEL, STEEL, C(0x2f6fa8)][k],
          m = c === STEEL ? 'steel' : 'gloss';
        if (v) {
          lathe(
            m,
            x,
            y + h,
            z,
            [
              [0.62, 0],
              [0.62, 1.3],
              [0.3, 1.5],
              [0.18, 1.56],
              [0, 1.6],
            ],
            20,
            c,
          );
          fine(() => {
            lathe(
              m,
              x,
              y + h + 0.62,
              z,
              [
                [0.635, 0],
                [0.635, 0.06],
              ],
              14,
              dim(c, 0.8),
            );
          });
        } else {
          beam(m, [x - 0.8, y + h + 0.56, z], [x + 0.8, y + h + 0.56, z], 0.56, 0.56, 20, c);
          for (const s of [-1, 1])
            beam(m, [x + s * 0.8, y + h + 0.56, z], [x + s * 0.95, y + h + 0.56, z], 0.56, 0.3, 14, c, true);
          fine(() => {
            cyl(x, y + h + 1.08, z, 0.18, 0.18, 0.12, 10, c, true, m);
            for (const s of [-0.5, 0.5]) box('paint', x + s, y + h - 0.02, z, 0.06, 0.3, 0.9, GALV, 'FBLR');
          });
        }
        fine(() => {
          beam('paint', [x - 0.48, y, z + 0.45], [x + 0.48, y + h, z + 0.45], 0.018, 0.018, 3, GALV);
          tube(
            'gloss',
            [
              [x + 0.55, y + h + 0.3, z],
              [x + 0.75, y + h + 0.3, z],
              [x + 0.75, y, z],
            ],
            0.025,
            5,
            C(0x5f8fb4),
          );
        });
      },
      tx,
      tz,
      0,
      { y: ty, far: 900 },
    );
  }
  function sheet(x0, x1, yb, zb, yf, zf, col) {
    // sloping metal sheet from the back edge (high) to the front edge, in strips of slightly different age
    const n = Math.max(1, Math.round((x1 - x0) / 4)),
      u = Math.hypot(yb - yf, zb - zf) / 2;
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n,
        b = x0 + ((x1 - x0) * (i + 1)) / n,
        o = VR(),
        c = dim(col, 0.88 + VR() * 0.2);
      quad('metal', [a, yf, zf], [b, yf, zf], [b, yb, zb], [a, yb, zb], [o, o, o + (b - a) / 2, o + u], c);
    }
  }
  function awning(x0, x1, y, dep, col, striped) {
    const w = x1 - x0,
      G = C(0x7f8688);
    if (striped) {
      const n = Math.max(1, Math.round(w / 4.2)),
        bays = Math.max(2, Math.round(w / n / 1.05));
      for (let i = 0; i < n; i++) {
        const a = x0 + (w * i) / n,
          ww = w / n;
        grid(
          'fac',
          (u, v) => {
            const s = Math.sin(u * bays * Math.PI) ** 2;
            return [
              a + u * ww,
              y - 0.7 * (1 - v) - s * 0.1 * Math.sin(Math.PI * Math.min(1, v * 0.75 + 0.25)),
              dep + (0.05 - dep) * v,
            ];
          },
          bays * 3,
          3,
          U.stripe,
          col,
          dim(col, 0.5),
        );
        grid(
          'fac',
          (u, v) => [
            a + u * ww,
            y - 0.7 - (1 - v) * (0.2 + 0.06 * Math.abs(Math.sin(u * Math.PI * 8))),
            dep + 0.02 * Math.sin(u * 40) * (1 - v),
          ],
          16,
          1,
          U.stripe,
          col,
          dim(col, 0.6),
        );
      }
      fine(() => {
        for (let x = x0 + 0.08; x < x1; x += (w / Math.ceil(w / 1.05)) * 0.999)
          beam('steel', [x, y - 0.06, 0.06], [x, y - 0.76, dep - 0.02], 0.014, 0.014, 4, G);
      });
      beam('paint', [x0, y - 0.73, dep - 0.02], [x1, y - 0.73, dep - 0.02], 0.022, 0.022, 5, G);
    } else {
      sheet(x0, x1, y, 0.05, y - 0.55, dep, col);
      const n = Math.max(2, Math.round(w / 1.6));
      box('paint', (x0 + x1) / 2, y - 0.66, dep - 0.12, w - 0.1, 0.08, 0.05, G, 'FBU');
      fine(() => {
        for (let i = 0; i <= n; i++) {
          const x = x0 + 0.08 + ((w - 0.16) * i) / n;
          beam('paint', [x, y - 0.1, 0.05], [x, y - 0.63, dep - 0.08], 0.025, 0.025, 3, G);
        }
        for (const k of [0.3, 0.62])
          box('paint', (x0 + x1) / 2, y - 0.09 - 0.55 * k, 0.05 + (dep - 0.05) * k, w - 0.1, 0.04, 0.04, G, 'FBU');
        box('enamel', (x0 + x1) / 2, y - 0.64, dep + 0.05, w + 0.06, 0.11, 0.11, C(0xa7b0b3), 'FBLRU');
      });
    }
    for (const x of w > 6 ? [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1] : [x0 + 0.1, x1 - 0.1]) {
      cyl(x, 0, dep - 0.1, 0.032, 0.032, y - 0.6, 6, C(0x8b9194), false);
      fine(() => box('paint', x, 0.1, dep - 0.1, 0.18, 0.05, 0.18, CONC));
    }
  }
  function lampArm(x, y, z) {
    prop(
      'lamparm',
      () => {
        const l = 0.7;
        tube(
          'paint',
          [
            [0, 0, 0],
            [0, 0.22, l * 0.3],
            [0, 0.24, l * 0.75],
            [0, 0.12, l],
          ],
          0.014,
          4,
          DARK,
        );
        lathe(
          'enamel',
          0,
          -0.02,
          l,
          [
            [0.13, 0],
            [0.11, 0.06],
            [0.04, 0.14],
          ],
          9,
          C(0x2c3032),
        );
        lathe(
          'lamp',
          0,
          -0.03,
          l,
          [
            [0, 0],
            [0.07, 0.03],
          ],
          7,
          WH,
        );
      },
      x,
      z,
      0,
      { y },
    );
  }
  function shopSign(x0, x1, y, h, id, z = 0.12) {
    const u = S['s' + id],
      c = C(SHOPS[id][2] === '#f7f7f2' ? 0xdddddd : SHOPS[id][2], 0.7),
      cx = (x0 + x1) / 2,
      w = x1 - x0;
    wall('sign', x0, x1, y, y + h, z + 0.12, u, WH);
    box('enamel', cx, y, z, w, h, 0.22, c, 'LRTU');
    fine(() => {
      for (const a of [y - 0.02, y + h - 0.02]) box('enamel', cx, a, z + 0.125, w + 0.04, 0.04, 0.04, ALU, 'FTU');
      for (const a of [x0, x1]) box('enamel', a, y, z + 0.125, 0.04, h, 0.04, ALU, 'FLR');
      const k = VR();
      if (k < 0.34) for (const a of [-0.3, 0.3]) lampArm(cx + a * w, y + h, z);
      else if (k < 0.6)
        for (const a of [-0.33, 0, 0.33]) {
          beam('paint', [cx + a * w, y + h - 0.02, z], [cx + a * w, y + h + 0.1, z + 0.62], 0.012, 0.012, 3, DARK);
          box('enamel', cx + a * w, y + h + 0.07, z + 0.66, 0.26, 0.05, 0.16, DARK, 'FBLRT');
        }
    });
  }
  function blade(x, y, z, w, h, id) {
    if (VR() < 0.5) id += 10;
    const u = S['v' + id];
    frameKeep(() => {
      sub(x, z, Math.PI / 2);
      wall('sign', -w / 2, w / 2, y, y + h, 0.075, u, WH);
      back('sign', -w / 2, w / 2, y, y + h, -0.075, u, WH);
      box('enamel', 0, y, 0, w, h, 0.14, C(0x9a9a98), 'LRTU');
      fine(() => {
        for (const a of [0.2, 0.8])
          beam('paint', [w / 2, y + h * a, 0], [w / 2 + z - 0.1, y + h * a, 0], 0.022, 0.022, 5, DARK);
        beam('paint', [w / 2, y + h * 0.95, 0], [w / 2 + z - 0.1, y + h + 0.6, 0], 0.008, 0.008, 3, DARK);
      });
    });
  }
  function frameKeep(fn) {
    const f = F;
    fn();
    F = f;
  }
  function dish(x, y, z, r0 = 0.4) {
    prop(
      'dish',
      () => {
        const r = 0.4,
          y = 0;
        cyl(0, 0, 0, 0.025, 0.025, 0.7, 6, GALV, false);
        grid(
          'enamel',
          (u, v) => {
            const a = u * TAU,
              q = v * r,
              d = (0.3 * q * q) / r;
            return [Math.sin(a) * q, y + 0.75 + Math.cos(a) * q * 0.8 + d, 0.08 + d * 1.3 - Math.cos(a) * q * 0.55];
          },
          18,
          4,
          0,
          C(0xc9cccb),
          C(0x8b9092),
        );
        beam('paint', [0, y + 0.45, 0.15], [0, y + 0.95, 0.5], 0.012, 0.012, 3, DARK);
        box('enamel', 0, y + 0.92, 0.5, 0.07, 0.09, 0.09, C(0xe6e6e2));
      },
      x,
      z,
      vr(0.2, 0.9),
      { y, s: r0 / 0.4, far: 500 },
    );
  }
  function antenna(x, y, z, h0) {
    prop(
      'antenna',
      () => {
        const h = 3;
        beam('paint', [0, 0, 0], [0, h, 0], 0.028, 0.02, 4, GALV);
        fine(() => {
          beam('steel', [-0.1, h - 0.1, -0.7], [-0.1, h - 0.1, 0.7], 0.012, 0.012, 3, ALU);
          for (let i = 0; i < 7; i++)
            beam(
              'steel',
              [-0.1 - 0.42 + i * 0.03, h - 0.1, -0.65 + i * 0.21],
              [-0.1 + 0.42 - i * 0.03, h - 0.1, -0.65 + i * 0.21],
              0.007,
              0.007,
              3,
              ALU,
            );
        });
      },
      x,
      z,
      vr(0, 3),
      { y, s: [1, h0 / 3, 1], far: 420 },
    );
  }
  function washing(x0, x1, y, z) {
    for (const x of [x0, x1]) beam('paint', [x, y, z], [x, y + 1.7, z], 0.022, 0.022, 4, GALV);
    const n = Math.max(1, Math.round((x1 - x0) / 1.7));
    for (let i = 0; i < n; i++) {
      const a = x0 + ((x1 - x0) * i) / n,
        b = x0 + ((x1 - x0) * (i + 1)) / n - 0.1;
      wall('fac', a, b, y + 0.55, y + 1.7, z + 0.01, U.cloth, WH);
      back('fac', a, b, y + 0.55, y + 1.7, z - 0.01, U.cloth, C(0xffffff, 0.7));
    }
  }
  // open shop front: a real room with shelves on the sides, a floor, a ceiling lamp and its own back wall
  function shopRoom(x0, x1, y0, y1, z0, d, cell, wc) {
    const zb = z0 - d,
      a = x0,
      b = x1,
      sd = U[['gStore', 'gPharm', 'gTools', 'gBuild'].includes(cell) ? 'iSide' : 'iWall'];
    wall('fac', a, b, y0, y1, zb, U[cell], four(WH, 0.8, 0.8, 0.55, 0.55));
    quad('fac', [a, y0, z0], [a, y0, zb], [a, y1, zb], [a, y1, z0], sd, four(WH, 0.9, 0.62, 0.42, 0.6));
    quad('fac', [b, y0, zb], [b, y0, z0], [b, y1, z0], [b, y1, zb], sd, four(WH, 0.62, 0.9, 0.6, 0.42));
    quad('fac', [a, y0, z0], [b, y0, z0], [b, y0, zb], [a, y0, zb], U.iFloor, four(WH, 0.95, 0.95, 0.5, 0.5));
    quad(
      'paint',
      [a, y1 - 0.02, zb],
      [b, y1 - 0.02, zb],
      [b, y1 - 0.02, z0],
      [a, y1 - 0.02, z0],
      [0, 0, 1.4, 1.2],
      four(wc, 0.3, 0.3, 0.5, 0.5),
    );
    const cx = (a + b) / 2;
    fine(() => {
      box('lamp', cx, y1 - 1.04, z0 - d * 0.42, 1.25, 0.045, 0.06, WH, 'FBLRU');
      box('enamel', cx, y1 - 0.995, z0 - d * 0.42, 1.32, 0.05, 0.11, C(0xb9bdbf), 'FBLRT');
      for (const s of [-0.5, 0.5])
        beam('paint', [cx + s, y1 - 0.95, z0 - d * 0.42], [cx + s, y1, z0 - d * 0.42], 0.006, 0.006, 3, DARK);
      if (VR() < 0.5) {
        const fx = cx + vr(-0.6, 0.6),
          fy = y1 - 0.82,
          fz = z0 - d * 0.72;
        beam('paint', [fx, fy, fz], [fx, y1, fz], 0.014, 0.014, 4, DARK);
        lathe(
          'enamel',
          fx,
          fy - 0.06,
          fz,
          [
            [0.03, 0],
            [0.09, 0.03],
            [0.09, 0.1],
            [0.02, 0.14],
          ],
          9,
          C(0x5d4632),
        );
        const q = VR();
        for (let i = 0; i < 3; i++) {
          const t = q + (i * TAU) / 3,
            c = Math.cos(t),
            s = Math.sin(t);
          quad(
            'enamel',
            [fx + c * 0.1 - s * 0.07, fy, fz + s * 0.1 + c * 0.07],
            [fx + c * 0.62 - s * 0.07, fy, fz + s * 0.62 + c * 0.07],
            [fx + c * 0.62 + s * 0.07, fy + 0.02, fz + s * 0.62 - c * 0.07],
            [fx + c * 0.1 + s * 0.07, fy + 0.02, fz + s * 0.1 - c * 0.07],
            0,
            C(0x4a3828),
          );
        }
      }
      if (cell === 'gStore' || cell === 'gPharm' || cell === 'gHalf') {
        const x = cx + vr(-0.5, 0.5),
          z = z0 - 1;
        box('fac', x, y0, z, 1.5, 0.85, 0.5, C(0xffffff, 0.92), 'FLR', U.goods);
        box('gloss', x, y0 + 0.85, z, 1.56, 0.05, 0.56, C(0xd8c9a6), 'FLRT');
        for (let i = 0; i < 3; i++)
          lathe(
            'gloss',
            x - 0.5 + i * 0.3,
            y0 + 0.9,
            z,
            [
              [0.07, 0],
              [0.07, 0.16],
              [0.05, 0.22],
              [0, 0.22],
            ],
            7,
            C(vp([0xc8402e, 0xe2a72b, 0xe8e3d5, 0x3f8f4d])),
          );
      }
    });
  }
  const RAILH = 0.95;
  function railing(x0, x1, y, z, rail, rc, ends = 0) {
    const ru = U[rail],
      w = x1 - x0,
      n = Math.max(1, Math.round(w / 4.3));
    for (let i = 0; i < n; i++) {
      const a = x0 + (w * i) / n,
        b = x0 + (w * (i + 1)) / n;
      wall('fac', a, b, y, y + RAILH, z, ru, rc);
    }
    if (ends) {
      const e = sub4(ru, 0, 0, 0.25, 1);
      side('fac', x0 + 0.02, z - ends, z, y, y + RAILH, -1, e, rc);
      side('fac', x1 - 0.02, z - ends, z, y, y + RAILH, 1, e, rc);
    }
    const cr = rail === 'rBalus' ? rc : C(rail === 'rGold' ? 0x4a3b26 : rail === 'rMesh' ? 0x59646a : 0xd2d6d8);
    fine(() => {
      if (rail === 'rBalus') {
        mould(
          'paint',
          x0,
          x1,
          y + RAILH - 0.12,
          z - 0.02,
          [
            [0.03, 0],
            [0.09, 0.03],
            [0.09, 0.09],
            [0.06, 0.13],
            [-0.08, 0.13],
          ],
          cr,
        );
        for (const x of [x0 + 0.1, x1 - 0.1]) box('paint', x, y, z - 0.02, 0.2, RAILH + 0.06, 0.2, cr, 'FLRT');
      } else {
        beam(rail === 'rBars' ? 'steel' : 'enamel', [x0, y + RAILH, z], [x1, y + RAILH, z], 0.032, 0.032, 6, cr);
        for (let i = 0; i <= n * 2; i++)
          box('enamel', x0 + 0.03 + ((w - 0.06) * i) / n / 2, y, z - 0.02, 0.045, RAILH, 0.045, cr, 'FLR');
      }
    });
  }

  function shophouse(x0, w, o) {
    const x1 = x0 + w,
      cx = x0 + w / 2,
      wc = C(o.wall),
      ac = C(o.acc),
      D = o.depth,
      gf = o.gf,
      fh = 3.3,
      H = gf + o.n * fh,
      rec = 1.25,
      id = o.sign,
      trim = C(o.trim),
      fl = 0.24;
    // ground floor
    let shop = id == null ? pick(['gShutA', 'gShutB', 'gGate', 'gShutA']) : R() < 0.16 ? 'gShutA' : SHOPS[id][4];
    if (shop === 'gShutA' || shop === 'gShutB') shop = vp(['gShutA', 'gShutB', 'gFold', 'gFold', 'gShutA']);
    const open = ROOMS.has(shop),
      shut = !open && /Shut|Fold|Gate/.test(shop),
      zf = open ? -0.45 : shut ? -0.3 : -0.55,
      y1 = gf - (id == null ? 0.5 : 1.12),
      a = x0 + 0.3,
      b = x1 - 0.3;
    for (const s of [0, 1]) {
      const x = s ? x1 - 0.15 : x0 + 0.15;
      box('paint', x, 0, -0.3, 0.3, gf, 0.6, wc, s ? 'FL' : 'FR');
      if (o.tiled) box('fac', x, 0.1, -0.28, 0.33, 1.2, 0.62, WH, s ? 'FLT' : 'FRT', sub4(U.gCol, 0, 0, 0.5, 1));
    }
    if (open) shopRoom(x0 + 0.16, x1 - 0.16, fl, gf, zf, Math.min(3.6, D - 2), shop, wc);
    else {
      wall('fac', a, b, fl - 0.04, gf, zf, U[shop], WH, C(0xffffff, 0.8));
      under('paint', a, b, zf, 0, y1 - 0.02, C(o.wall, 0.5));
      flat('paint', a, b, zf, 0.02, fl - 0.04, 0, C(0x9f9686));
    }
    box('paint', cx, y1, -0.16, w - 0.5, gf - y1, 0.3, trim, id == null ? 'FU' : 'U');
    box('fac', cx, 0.08, 0.13, w - 0.04, fl - 0.08, 0.34, C(0xd9d2c2), 'FLRT', sub4(U.iFloor, 0, 0, 1, 0.12));
    fine(() => {
      if (!open) {
        box('enamel', cx, y1 - 0.3, zf + 0.16, b - a, 0.32, 0.3, C(shut ? 0x7d868a : 0xc5cacd), 'FU');
        for (const x of [a, b])
          box('enamel', x, fl - 0.04, zf + 0.06, 0.08, y1 - fl, 0.1, C(shut ? 0x6d767a : 0xd3d7da), 'FLR');
        if (!shut) box('enamel', cx, fl - 0.04, zf + 0.05, b - a, 0.1, 0.08, C(0xc5cacd), 'FT');
      } else {
        box('enamel', cx, y1 - 0.24, -0.2, w - 0.62, 0.26, 0.28, C(0x8b9396), 'FBU');
        for (const x of [a, b]) box('enamel', x, fl, -0.2, 0.07, y1 - fl, 0.09, C(0x7b8488), 'FLR');
        if (VR() < 0.22) {
          const d = vr(0.3, 0.9);
          wall('fac', a, b, y1 - 0.2 - d, y1 - 0.2, -0.18, sub4(U.gShutA, 0, 0.3, 1, 0.3 + d / 3.8), WH);
          box('enamel', cx, y1 - 0.24 - d, -0.18, b - a, 0.06, 0.05, DARK, 'FU');
        }
      }
      if (VR() < 0.28)
        quad(
          'metal',
          [cx - 0.75, 0.125, 0.95],
          [cx + 0.75, 0.125, 0.95],
          [cx + 0.75, fl + 0.01, 0.28],
          [cx - 0.75, fl + 0.01, 0.28],
          [0, 0, 0.7, 0.4],
          C(0x8d9294),
        );
    });
    if (id != null) shopSign(x0 + 0.12, x1 - 0.12, gf - 1.12, o.sh, id);
    else {
      box('paint', cx, gf - 0.5, 0.02, w, 0.5, 0.1, trim, 'FU');
    }
    const aw = R();
    if (aw < 0.42)
      awning(x0 + 0.05, x1 - 0.05, gf - 1.14, rr(1.7, 2.8), C(aw < 0.2 ? pick(ACC) : pick(ROOF)), aw < 0.2);
    // upper floors
    for (let i = 0; i < o.n; i++) {
      const y = gf + i * fh,
        T = y + fh,
        u = U[o.up],
        bal = o.style !== 1;
      if (bal) {
        const pr = o.proj;
        box('paint', cx, y - 0.02, (pr - 0.25) / 2, w, 0.2, pr + 0.15, trim, o.uni ? 'TU' : 'LRTU');
        mould(
          'paint',
          x0,
          x1,
          y - 0.02,
          pr - 0.05,
          [
            [-0.12, -0.05],
            [-0.05, -0.05],
            [-0.05, 0],
            [0, 0],
            [0, 0.1],
            [0.05, 0.13],
            [0.05, 0.2],
            [-0.05, 0.2],
          ],
          trim,
        );
        flat('paint', x0, x1, -rec, 0, y + 0.16, 0, C(0x8f8576));
        wall('fac', x0 + 0.12, x1 - 0.12, y + 0.16, T, -rec, u, wc, C(o.wall, 0.5));
        for (const s of [0, 1]) {
          const x = s ? x1 : x0,
            q = s ? -1 : 1;
          wall('paint', Math.min(x, x + q * 0.24), Math.max(x, x + q * 0.24), y, T, 0, 0, wc, C(o.wall, 0.8));
          side(
            'paint',
            x + q * 0.24,
            -rec,
            0,
            y,
            T,
            q,
            0,
            q > 0 ? four(wc, 1, 0.62, 0.42, 0.7) : four(wc, 0.62, 1, 0.7, 0.42),
          );
        }
        const ry = y + 0.18,
          rc = o.rail === 'rBalus' ? wc : WH;
        if (o.solid) {
          box('paint', cx, ry, pr - 0.06, w - 0.04, 0.85, 0.12, i & 1 ? wc : ac, 'FBLR');
          mould(
            'paint',
            x0,
            x1,
            ry + 0.82,
            pr - 0.02,
            [
              [0, 0],
              [0.05, 0.03],
              [0.05, 0.1],
              [-0.14, 0.1],
            ],
            trim,
          );
          fine(() =>
            mould(
              'paint',
              x0 + 0.3,
              x1 - 0.3,
              ry + 0.18,
              pr,
              [
                [0, 0],
                [0.03, 0.02],
                [0.03, 0.48],
                [0, 0.5],
              ],
              i & 1 ? wc : dim(ac, 0.9),
              1,
            ),
          );
        } else {
          railing(x0, x1, ry, pr - 0.03, o.rail, rc, pr);
          if (R() < 0.3) {
            const p = cx + rr(-1.2, 1.2),
              q = cx + rr(-1.2, 1.2);
            fine(() => {
              frameKeep(() => {
                sub(0, 0, 0, ry);
                plant(p, pr - 0.3, 0.75);
                plant(q, pr - 0.32, 0.6);
              });
            });
          }
        }
        if (i < 2)
          fine(() => {
            mould(
              'paint',
              x0,
              x1,
              T - 0.3,
              -0.02,
              [
                [0, 0],
                [0.04, 0.04],
                [0.04, 0.12],
                [0.08, 0.16],
                [0.08, 0.24],
              ],
              trim,
            );
            if (VR() < 0.45) {
              const x = VR() < 0.5 ? x0 + 0.75 : x1 - 0.75;
              acUnit(x, ry + 0.12, 0.1, 0.95);
            }
          });
        under('paint', x0, x1, -rec, 0, T - 0.03, C(o.wall, 0.5));
        wall('paint', x0, x1, T - 0.3, T, 0.002, 0, C(o.wall, 0.8));
      } else {
        wall('fac', x0, x1, y, T, 0, u, wc);
        mould(
          'paint',
          x0,
          x1,
          y - 0.04,
          0,
          [
            [0, 0],
            [0.14, 0],
            [0.18, 0.06],
            [0.18, 0.16],
            [0.12, 0.2],
            [0, 0.2],
          ],
          trim,
          !o.uni,
        );
        const hood = R() < 0.6;
        if (hood) box('paint', cx, y + 2.9, 0.3, w * 0.8, 0.08, 0.6, trim, 'FLRTU');
        box('paint', x0 + 0.1, y, 0.12, 0.2, fh, 0.24, ac, 'FLR');
        fine(() => {
          if (hood)
            for (const s of [-0.3, 0.3])
              quad(
                'paint',
                [cx + s * w, y + 2.62, 0.02],
                [cx + s * w, y + 2.9, 0.02],
                [cx + s * w, y + 2.9, 0.5],
                [cx + s * w, y + 2.86, 0.5],
                [0, 0, 0.1, 0.1],
                trim,
              );
          if (o.up === 'uCurtain') {
            for (let k = 1; k < 4; k++)
              box('enamel', x0 + (w * k) / 4, y + 0.16, 0.05, 0.07, fh - 0.16, 0.12, ALU, 'FLR');
            for (const k of [1, 2]) box('enamel', cx, y + (fh * k) / 3 - 0.03, 0.03, w, 0.06, 0.08, ALU, 'FTU');
          } else if (o.up === 'uBand') {
            box('paint', cx, y + 1.02, 0.06, w * 0.94, 0.08, 0.16, trim, 'FLRTU');
            if (i < 3 && VR() < 0.5) acUnit(cx + vr(-1, 1), y + 0.34, 0.2, 0.95);
          } else if (i < 3) {
            box('paint', cx, y + 0.92, 0.05, w * 0.9, 0.07, 0.14, trim, 'FLRTU');
            if (VR() < 0.6) acUnit(cx + vr(-1.2, 1.2), y + 0.3, 0.2, 0.95);
          }
        });
      }
    }
    if (o.style === 1 || !o.n) under('paint', x0, x1, 0, 0.01, gf, wc);
    // shell and roof
    const ph = o.par;
    box('paint', cx, H, -0.12, w, ph, 0.24, wc, 'FB');
    mould(
      'paint',
      x0,
      x1,
      H + ph,
      0,
      [
        [0, -0.12],
        [0.05, -0.08],
        [0.05, -0.02],
        [0.09, 0.02],
        [0.09, 0.08],
        [-0.3, 0.1],
      ],
      trim,
      !o.uni,
    );
    if (o.n)
      mould(
        'paint',
        x0,
        x1,
        H - 0.12,
        0.02,
        [
          [0, 0],
          [0.08, 0.02],
          [0.08, 0.1],
          [0.2, 0.18],
          [0.26, 0.26],
          [0.26, 0.34],
          [0, 0.36],
        ],
        trim,
        !o.uni,
      );
    if (o.crest) {
      const y = H + ph + 0.08;
      box('paint', cx, y, -0.1, w * 0.56, 0.5, 0.2, trim, 'FBLR');
      mould(
        'paint',
        cx - w * 0.3,
        cx + w * 0.3,
        y + 0.5,
        0,
        [
          [0, 0],
          [0.07, 0.03],
          [0.07, 0.1],
          [-0.24, 0.1],
        ],
        trim,
        1,
      );
      box('paint', cx, y + 0.6, -0.1, w * 0.28, 0.32, 0.2, ac, 'FBLRT');
      lathe(
        'paint',
        cx,
        y + 0.25,
        0.01,
        [
          [0.19, -0.02],
          [0.19, 0.02],
        ],
        12,
        ac,
      );
      fine(() => {
        for (const s of [-1, 1]) {
          cyl(cx + s * w * 0.45, H + ph + 0.08, -0.1, 0.1, 0.07, 0.2, 8, trim);
          blob('paint', cx + s * w * 0.45, H + ph + 0.38, -0.1, 0.13, 0.13, 0.13, 10, 6, trim);
        }
        for (const s of [-1, 1])
          grid(
            'paint',
            (u, v) => [cx + s * (w * 0.28 + u * w * 0.14), H + ph + 0.08 + v * 0.5 * (1 - u) ** 2, -0.02],
            6,
            1,
            0,
            trim,
            true,
          );
      });
    }
    const zs = o.n && o.style !== 1 ? -rec : 0,
      su = i => (i ? U.sPlain : U.sWin);
    if (o.sl) side('fac', x0, -D, zs, 0, H + ph * 0.6, -1, su((R() * 2) | 0), wc);
    if (o.sr) side('fac', x1, -D, zs, 0, H + ph * 0.6, 1, su((R() * 2) | 0), wc);
    if (o.n && o.style !== 1) {
      if (o.sl) side('paint', x0, -rec, 0, 0, H, -1, 0, wc);
      if (o.sr) side('paint', x1, -rec, 0, 0, H, 1, 0, wc);
    }
    for (let i = 0; i <= o.n; i += 2)
      back('fac', x0, x1, i ? gf + (i - 1) * fh : 0, Math.min(H, gf + (i + 1) * fh), -D, U.sBack, wc);
    flat('paint', x0, x1, -D, 0, H + 0.02, 0, C(0x8d897f));
    const top = R();
    if (top < 0.3) {
      sheet(x0, x1, H + 3.1, -D * 0.75, H + 2.5, -0.6, C(pick(ROOF)));
      for (const x of [x0 + 0.15, x1 - 0.15]) box('paint', x, H, -0.7, 0.1, 2.5, 0.1, STEEL, 'FBLR');
      wall('fac', x0 + 0.1, x1 - 0.1, H, H + 2.6, -4, U.uGrille, wc);
      if (VR() < 0.4) washing(x0 + 0.4, x1 - 0.4, H, -1.4);
    } else if (top < 0.62) {
      box('fac', cx, H, -D * 0.6, w * 0.8, 2.6, 4, wc, 'FBLR', U.sPlain);
      wall('fac', cx - 0.6, cx + 0.6, H, H + 2.2, -D * 0.6 + 2.02, sub4(U.metalDoor, 0.2, 0, 0.8, 0.86), WH);
      sheet(x0, x1, H + 3, -D * 0.6 - 2.4, H + 2.6, -D * 0.6 + 2.6, C(pick(ROOF)));
    }
    if (R() < 0.42) tank(cx + rr(-0.7, 0.7), H + (top < 0.3 ? 2.9 : 0), -rr(2, 4));
    else if (R() < 0.3) antenna(cx, H, -3, 4);
    else {
      const k = VR();
      if (k < 0.2) dish(cx + vr(-1.2, 1.2), H + (top < 0.3 ? 2.8 : ph), -0.4, 0.42);
      else if (k < 0.4) antenna(cx + 1, H + (top < 0.3 ? 2.6 : 0), -2.5, vr(2.5, 4));
      else if (k < 0.52 && top > 0.3) washing(x0 + 0.5, x1 - 0.5, H + 0.3, -1.2);
    }
    // pipes, meters and conduits on the party wall
    const px = x0 + 0.06,
      zp = 0.07;
    if (VR() < 0.55) {
      const pc = C(vp([0xc9c6bc, 0x8fa3ad, 0xa39a88]));
      beam('gloss', [px, 0.1, zp], [px, H + 0.1, zp], 0.052, 0.052, 6, pc);
      fine(() => {
        for (let y = 1.4; y < H; y += 1.6) box('paint', px, y, zp - 0.03, 0.16, 0.05, 0.14, GALV, 'FLRTU');
        tube(
          'gloss',
          [
            [px, 0.3, zp],
            [px, 0.16, zp + 0.06],
            [px, 0.13, zp + 0.3],
          ],
          0.055,
          6,
          pc,
        );
      });
    }
    fine(() => {
      if (VR() < 0.6) {
        const n = 1 + ((VR() * 3) | 0),
          x = x0 + 0.2,
          zm = 0.04;
        for (let i = 0; i < n; i++)
          prop(
            'meter',
            () => {
              box('enamel', 0, 0, 0, 0.24, 0.31, 0.14, C(0xc6c9c4), 'FLRTU');
              box('gloss', 0, 0.13, 0.075, 0.13, 0.12, 0.02, C(0x20272b), 'FLRTU');
              lathe(
                'steel',
                0,
                0.05,
                0.08,
                [
                  [0.02, 0],
                  [0.02, 0.01],
                  [0, 0.01],
                ],
                6,
                DARK,
              );
            },
            x,
            zm + 0.02,
            0,
            { y: 1.5 + i * 0.36 },
          );
        tube(
          'paint',
          [
            [x - 0.05, 1.5 + n * 0.36, zm],
            [x - 0.05, y1 - 0.1, zm],
            [x - 0.1, gf + 0.1, 0.3],
          ],
          0.014,
          4,
          BLK,
        );
        tube(
          'paint',
          [
            [x + 0.06, 1.5, zm],
            [x + 0.06, 0.3, zm],
          ],
          0.012,
          3,
          BLK,
        );
      }
    });
    if (o.front !== 0)
      fine(() =>
        frameKeep(() => {
          sub(cx, 0, 0, 0.12);
          shopGoods(shop, w);
        }),
      );
  }
  let lastSign = 0;
  const nextSign = () => {
    lastSign = (lastSign + 1 + ((R() * 9) | 0)) % SHOPS.length;
    return lastSign;
  };
  // facade cables: a sagging bundle along the balcony edges, clipped at every party wall
  function facadeCables(len, w, prs) {
    const n = prs.length;
    for (let k = 0; k < 3; k++) {
      const y0 = 4.24 + k * 0.05 + VR() * 0.05,
        c = k === 2 ? C(0x2c4a63) : BLK,
        r = [0.03, 0.018, 0.012][k];
      let p = null;
      for (let i = 0; i <= n; i++) {
        const z = Math.max(prs[Math.max(0, i - 1)], prs[Math.min(n - 1, i)]) + 0.1 + k * 0.02,
          q = [-len / 2 + i * w, y0, z];
        if (p) {
          const d = vr(0.05, 0.3),
            m = [
              [p[0] + w * 0.25, y0 - d * 0.75, p[2]],
              [p[0] + w * 0.5, y0 - d, (p[2] + z) / 2],
              [p[0] + w * 0.75, y0 - d * 0.75, z],
            ];
          tube('paint', [p, m[0], m[2], q], r, 3, c);
        }
        p = q;
      }
    }
    if (VR() < 0.5) {
      const x = -len / 2 + ((VR() * n) | 0) * w,
        z = prs[0] + 0.14;
      for (let i = 0; i < 3; i++)
        torus('paint', x + 0.2, 4.0 - i * 0.03, z + i * 0.03, 0.24 + i * 0.02, 0.012, 14, 3, BLK, 'z');
      box('enamel', x - 0.25, 4.02, z, 0.34, 0.24, 0.13, C(0x2a2c2e));
    }
  }
  function run(n, o = {}) {
    // n shophouses centred on the frame, returns length
    const w = rr(4.1, 4.5),
      len = n * w,
      uni = R() < 0.55,
      D = rr(12, 18),
      prs = [];
    const base = () => ({
      wall: pick(WALLS),
      acc: pick(ACC),
      trim: pick([0xf4f1e8, 0xe6dfcf, 0xffffff, 0xcfc8ba]),
      n: o.low ? (R() < 0.5 ? 0 : 1) : 1 + ((R() * R() * 4.4) | 0) + (R() < 0.3 ? 1 : 0),
      style: R() < 0.22 ? 1 : 0,
      up: pick(ups),
      rail: pick(rails),
      solid: R() < 0.2,
      proj: rr(0.75, 1.15),
      gf: 4,
      par: rr(0.6, 1),
      crest: R() < 0.3,
      sh: rr(0.86, 1.02),
      depth: D,
      tiled: VR() < 0.45,
    });
    const gf4 = 4,
      b = base();
    if (b.n > 4) b.n = 4;
    if (b.style) b.up = pick(['uCurtain', 'uBand', 'uGrille']);
    flat('paint', -len / 2 - 0.3, len / 2 + 0.3, 0, 3.6, 0.12, 0, C(0xc4b9a4));
    wall('paint', -len / 2 - 0.3, len / 2 + 0.3, 0, 0.12, 3.6, 0, C(0x8a8478));
    fine(() => {
      for (let x = -len / 2; x < len / 2; x += w / 2) box('paint', x, 0.115, 1.8, 0.02, 0.008, 3.58, C(0x6d675c), 'T');
    });
    for (let i = 0; i < n; i++) {
      let u = b;
      if (!uni) {
        u = base();
        u.n = Math.max(o.low ? 0 : 1, Math.min(4, b.n + ((R() * 3) | 0) - 1));
        if (u.style) u.up = pick(['uCurtain', 'uBand', 'uGrille']);
      } else if (R() < 0.2) u = { ...b, wall: pick(WALLS), rail: pick(rails) };
      shophouse(-len / 2 + i * w, w, {
        ...u,
        uni: uni && i > 0 && i < n - 1,
        sl: !uni || !i,
        sr: !uni || i === n - 1,
        sign: R() < 0.8 ? nextSign() : null,
      });
      prs.push(u.n ? (u.style === 1 ? 0.2 : u.proj) : 0.3);
      if (R() < 0.3) blade(-len / 2 + i * w + 0.1, 4.4 + R(), 1.45, 0.9, 1.8, (R() * 10) | 0);
    }
    fine(() => facadeCables(len, w, prs));
    if (VR() < 0.4) spirit(len / 2 - 0.5, 3, 0.9);
    cobb(0, -D / 2, len, D);
    clutter(len, o.tight);
    for (let i = 0; i < n; i += 2) {
      const q = W(-len / 2 + (i + 0.5) * w, gf4 + 0.15, 1.1);
      let best = null,
        bd = 24;
      for (const p of poles) {
        const d = Math.hypot(p[0] - q[0], p[1] - q[2]);
        if (d < bd) {
          bd = d;
          best = p;
        }
      }
      if (best)
        for (const e of [0, 0.12]) wire([best[2][0], best[2][1] + e, best[2][2]], [q[0] + e, q[1], q[2]], 0.5 + e, 6);
    }
  }
  // ---- street life
  const SC = [0xb8252c, 0x20242a, 0x2b5fa5, 0xe8e8e6, 0x6f757b, 0x7b1d3b];
  const bikesAt = [];
  function scooter(x, z, r) {
    frameKeep(() => {
      sub(x, z, r);
      bikesAt.push([F.x, F.y, F.z, F.rot, pick(SC), Math.min(7, F.ch)]);
    });
  } // drawn below as instances of the traffic scooter
  const CH = [0xc8322c, 0x2b6cb0, 0x2f8a5b, 0xe2a52b, 0xe9e7e0];
  // ---- small things. All of them are drawn only near the camera
  const fr = k => sub4(U.fruit, (k % 3) / 3, k < 3 ? 0.5 : 0, ((k % 3) + 1) / 3, k < 3 ? 1 : 0.5),
    FRC = [0xd8432e, 0xec9a2c, 0x8fb43e, 0xeac93a, 0x952850, 0x5b8a38];
  function chair(x, z, r, c) {
    prop(
      'chair',
      () => {
        pad('gloss', 0, 0.42, 0, 0.42, 0.03, 0.4, 0.09, WH);
        grid(
          'fac',
          (u, v) => {
            const a = u * 2 - 1;
            return [
              a * (0.21 + v * 0.01),
              0.45 + v * 0.41 - (v > 0.5 ? a * a * 0.04 : 0),
              -0.2 + a * a * 0.07 - v * 0.09,
            ];
          },
          8,
          3,
          U.chairB,
          WH,
          dim(WH, 0.8),
        );
        tube(
          'gloss',
          [
            [-0.2, 0.85, -0.31],
            [-0.1, 0.865, -0.345],
            [0.1, 0.865, -0.345],
            [0.2, 0.85, -0.31],
          ],
          0.014,
          5,
          WH,
        );
        for (const s of [-1, 1]) {
          tube(
            'gloss',
            [
              [s * 0.2, 0.68, -0.19],
              [s * 0.245, 0.67, -0.02],
              [s * 0.235, 0.64, 0.13],
              [s * 0.2, 0.43, 0.17],
            ],
            0.017,
            6,
            WH,
          );
          for (const b of [-1, 1])
            beam('gloss', [s * 0.165, 0.43, b * 0.155], [s * 0.235, 0, b * 0.225], 0.026, 0.017, 6, WH);
        }
      },
      x,
      z,
      r,
      { c },
    );
  }
  function stool(x, z, c) {
    prop(
      'stool',
      () => {
        lathe(
          'gloss',
          0,
          0,
          0,
          [
            [0.17, 0],
            [0.15, 0.02],
            [0.115, 0.4],
            [0.15, 0.43],
            [0.15, 0.45],
            [0, 0.455],
          ],
          12,
          WH,
        );
      },
      x,
      z,
      0,
      { c, far: 110 },
    );
  }
  const bottle = (x, y, z, c, h = 0.24, r = 0.034) =>
    lathe(
      'gloss',
      x,
      y,
      z,
      [
        [r, 0],
        [r, h * 0.6],
        [r * 0.4, h * 0.84],
        [r * 0.4, h],
      ],
      6,
      c,
    );
  function tableTop(x, z, y) {
    bottle(x - 0.16, y, z + 0.05, C(0x7a1f14), 0.22);
    bottle(x - 0.08, y, z + 0.1, C(0xc9331f), 0.19);
    lathe(
      'steel',
      x + 0.02,
      y,
      z - 0.02,
      [
        [0.05, 0],
        [0.055, 0.1],
        [0, 0.1],
      ],
      7,
      ALU,
    );
    beam('paint', [x + 0.02, y + 0.02, z - 0.02], [x + 0.06, y + 0.25, z], 0.01, 0.012, 3, WOOD);
    box('gloss', x + 0.2, y, z + 0.03, 0.13, 0.09, 0.13, C(vp([0xe887a5, 0x4aa3d0, 0x59b06a])), 'FBLRT');
    lathe(
      'gloss',
      x + 0.05,
      y,
      z - 0.24,
      [
        [0.05, 0],
        [0.09, 0.05],
        [0, 0.02],
      ],
      9,
      C(0xf3f1ea),
    );
    lathe(
      'gloss',
      x + 0.25,
      y,
      z - 0.22,
      [
        [0.03, 0],
        [0.037, 0.13],
        [0, 0.1],
      ],
      6,
      C(0xb9713a),
    );
  }
  function table(x, z) {
    const c = C(pick(CH)),
      v = (VR() * 7) | 0;
    prop(
      'table' + v,
      () => {
        const cl = C([0xc93b3b, 0x3d78b5, 0xe9e2cf, 0x4d9a78][v % 4]);
        if (v > 3) {
          pad('steel', 0, 0.7, 0, 0.92, 0.035, 0.92, 0.06, ALU);
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              beam('steel', [a * 0.4, 0.7, b * 0.38], [a * 0.34, 0, b * 0.42], 0.016, 0.016, 6, ALU);
          for (const b of [-0.4, 0.4]) beam('steel', [-0.38, 0.2, b], [0.38, 0.2, b], 0.011, 0.011, 5, ALU);
        } else {
          pad('gloss', 0, 0.72, 0, 1, 0.012, 0.8, 0.03, cl);
          for (const [a, b, r2, w] of [
            [0, 0.4, 0, 1],
            [0, -0.4, Math.PI, 1],
            [0.5, 0, Math.PI / 2, 0.8],
            [-0.5, 0, -Math.PI / 2, 0.8],
          ]) {
            const f = sub(a, b, r2);
            grid(
              'gloss',
              (u, q) => [(u - 0.5) * w, 0.46 + q * 0.262, 0.015 + 0.02 * Math.sin(u * 19) * (1 - q) + (1 - q) * 0.035],
              12,
              2,
              0,
              dim(cl, 0.92),
              true,
            );
            F = f;
          }
          for (const a of [-0.42, 0.42])
            for (const b of [-0.32, 0.32]) beam('paint', [a, 0.7, b], [a, 0, b], 0.02, 0.02, 5, DARK);
        }
        tableTop(0, 0, 0.735);
      },
      x,
      z,
    );
    for (let i = 0; i < 2; i++) {
      const a = i * 2.6 + R();
      chair(x + Math.sin(a) * 0.85, z + Math.cos(a) * 0.85, a + Math.PI, c);
    }
    if (VR() < 0.5) stool(x + 0.75, z - 0.5, c);
  }
  function umbrella(x, z, r = 1.5, h = 2.3) {
    const p1 = pick([0xd6342c, 0x2467b0, 0xf0b323, 0x2c8f56, 0xe2672a]),
      p2 = pick([0xf4f1e6, 0xf5d04a, 0xf4f1e6]);
    prop(
      'umb' + p1 + p2,
      () => {
        const c1 = C(p1),
          c2 = C(p2),
          N = 8,
          x = 0,
          z = 0,
          r = 1.5,
          h = 2.3,
          yy = v => h + 0.52 * (1 - Math.pow(v, 1.7));
        cyl(x, 0, z, 0.027, 0.024, h + 0.56, 7, STEEL, false, 'steel');
        for (let i = 0; i < N; i++) {
          const a0 = (i / N) * TAU,
            c = i & 1 ? c2 : c1,
            P = (u, v) => {
              const a = a0 + (u * TAU) / N,
                k = Math.sin(u * Math.PI),
                q = v * r * (1 - 0.055 * k * v);
              return [x + Math.sin(a) * q, yy(v) - 0.05 * k * v * v, z + Math.cos(a) * q];
            };
          grid('paint', (u, v) => P(u, 1 - v), 4, 4, 0, c);
          grid('paint', (u, v) => P(1 - u, 1 - v), 1, 2, 0, dim(c, 0.42));
          grid(
            'paint',
            (u, v) => {
              const p = P(u, 1);
              return [p[0], p[1] - (1 - v) * (0.13 + 0.035 * Math.abs(Math.sin(u * Math.PI * 2))), p[2]];
            },
            4,
            1,
            0,
            dim(c, 0.95),
            dim(c, 0.5),
          );
        }
        fine(() => {
          for (let i = 0; i < N; i++) {
            const a = (i / N) * TAU,
              s = Math.sin(a),
              c = Math.cos(a);
            beam(
              'steel',
              [x + s * r * 0.1, h + 0.46, z + c * r * 0.1],
              [x + s * r, yy(1) - 0.02, z + c * r],
              0.006,
              0.006,
              3,
              ALU,
            );
          }
          lathe(
            'paint',
            x,
            0,
            z,
            [
              [0.24, 0],
              [0.24, 0.1],
              [0.07, 0.14],
              [0.05, 0.3],
            ],
            14,
            CONC,
          );
        });
      },
      x,
      z,
      VR() * 6,
      { s: [r / 1.5, h / 2.3, r / 1.5], far: 420 },
    );
  }
  function crate(px, py, pz, col, fill = 0) {
    const hex = CH.find(h => C(h) === col) ?? CH[0];
    prop(
      'crate' + hex + '_' + fill,
      () => {
        const c = C(hex),
          x = 0,
          y = 0,
          z = 0,
          w = 0.54,
          d = 0.38,
          h = 0.29,
          u = U.crate,
          c2 = dim(c, 0.55);
        for (const s of [1, -1]) {
          const zz = z + (s * d) / 2,
            xx = x + (s * w) / 2;
          s > 0
            ? wall('fac', x - w / 2, x + w / 2, y, y + h, zz, u, c)
            : back('fac', x - w / 2, x + w / 2, y, y + h, zz, u, c);
          s > 0
            ? back('fac', x - w / 2, x + w / 2, y, y + h, zz - 0.015, u, c2)
            : wall('fac', x - w / 2, x + w / 2, y, y + h, zz + 0.015, u, c2);
          side('fac', xx, z - d / 2, z + d / 2, y, y + h, s, u, c);
          side('fac', xx - s * 0.015, z - d / 2, z + d / 2, y, y + h, -s, u, c2);
        }
        box('gloss', x, y + 0.02, z, w - 0.03, 0.02, d - 0.03, c2, 'T');
        if (fill === 1)
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 2; j++)
              lathe(
                'gloss',
                x - 0.19 + i * 0.127,
                y + 0.04,
                z - 0.08 + j * 0.16,
                [
                  [0.04, 0.1],
                  [0.036, 0.19],
                  [0.014, 0.27],
                  [0, 0.28],
                ],
                5,
                C([0x5a2a14, 0x2f6b36, 0xb8431f][(i + j) % 3]),
              );
        else if (fill > 1) mound(x, y + 0.16, z, w - 0.05, d - 0.05, 0.2, fill - 2, 8, 6);
      },
      px,
      pz,
      0,
      { y: py },
    );
  }
  // heap of round goods with a bumpy outline; k picks the fruit
  function mound(x, y, z, w, d, h, k, nu = 9, nv = 7) {
    const q = VR() * 9;
    grid(
      'fac',
      (u, v) => {
        const a = u * 2 - 1,
          b = 1 - v * 2,
          e = Math.max(0, 1 - Math.pow(Math.abs(a), 2.6)) * Math.max(0, 1 - Math.pow(Math.abs(b), 2.6));
        return [
          x + (a * w) / 2,
          y + h * Math.pow(e, 0.6) + (e > 0 ? 0.02 * Math.sin(u * 23 + q) * Math.cos(v * 19 + q) : 0),
          z + (b * d) / 2,
        ];
      },
      nu,
      nv,
      fr(k),
      WH,
    );
    const r = [0.045, 0.045, 0.036, 0.055, 0.034, 0.085][k],
      c = C(FRC[k]);
    for (let i = 0; i < 4; i++)
      blob('gloss', x + vr(-0.36, 0.36) * w, y + h * vr(0.7, 0.98), z + vr(-0.36, 0.36) * d, r, r, r, 9, 6, c);
  }
  function crates(x, z) {
    const n = 1 + ((R() * 3) | 0),
      c = C(pick(CH));
    const f = (VR() * 8) | 0;
    for (let i = 0; i < n; i++)
      crate(
        x + vr(-0.03, 0.03),
        i * 0.295 + 0.02,
        z + vr(-0.03, 0.03),
        i && VR() < 0.3 ? C(vp(CH)) : c,
        i === n - 1 ? f : 0,
      );
  }
  function sacks(x, z) {
    for (let i = 0; i < 3; i++)
      sack(
        x + (i % 2) * 0.72,
        i > 1 ? 0.24 : 0.02,
        z + (i > 1 ? 0.1 : 0),
        C(pick([0xe6dfcc, 0xd8cdb2, 0xcdd6da])),
        vr(-0.15, 0.15),
      );
  }
  function sack(x, y, z, c, r = 0) {
    prop(
      'sack',
      () => {
        blob('paint', 0, 0.13, 0, 0.36, 0.12, 0.23, 14, 5, WH, { pow: 0.62 });
        quad(
          'paint',
          [-0.09, 0.252, 0.07],
          [0.09, 0.252, 0.07],
          [0.09, 0.252, -0.07],
          [-0.09, 0.252, -0.07],
          [0, 0, 0.1, 0.1],
          C(0x51759c),
        );
      },
      x,
      z,
      r,
      { y, c },
    );
  }
  function tyre(x, y, z, r = 0.3, ax = 'y') {
    prop(
      'tyre' + ax,
      () => {
        torus('rubber', 0, 0, 0, 0.23, 0.08, 22, 8, C(0x2a2a2b), ax, 0.95);
        torus('rubber', 0, 0, 0, 0.3, 0.012, 22, 4, C(0x1a1a1b), ax, 4);
      },
      x,
      z,
      0,
      { y, s: r / 0.3 },
    );
  }
  function jug(x, y, z) {
    prop(
      'jug',
      () => {
        lathe(
          'gloss',
          0,
          0,
          0,
          [
            [0.12, 0],
            [0.135, 0.02],
            [0.135, 0.14],
            [0.127, 0.155],
            [0.135, 0.17],
            [0.135, 0.3],
            [0.05, 0.4],
            [0.04, 0.41],
            [0.04, 0.45],
          ],
          14,
          C(0x6db6de),
        );
        lathe(
          'gloss',
          0,
          0.43,
          0,
          [
            [0.043, 0],
            [0.043, 0.04],
            [0, 0.04],
          ],
          10,
          BLUEP,
        );
        quad('gloss', [-0.06, 0.19, 0.137], [0.06, 0.19, 0.137], [0.06, 0.28, 0.137], [-0.06, 0.28, 0.137], 0, WH);
      },
      x,
      z,
      vr(-0.5, 0.5),
      { y, far: 110 },
    );
  }
  function gasBottle(x, y, z) {
    const i = (VR() * 4) | 0,
      c = C([0x3f7f9f, 0xb5472f, 0x8d9296, 0x4a8a55][i]);
    prop(
      'gas' + i,
      () => {
        lathe(
          'enamel',
          0,
          0,
          0,
          [
            [0.13, 0.02],
            [0.17, 0.09],
            [0.17, 0.38],
            [0.13, 0.46],
            [0, 0.49],
          ],
          14,
          c,
        );
        lathe(
          'enamel',
          0,
          0.48,
          0,
          [
            [0.1, 0],
            [0.1, 0.11],
            [0.08, 0.11],
          ],
          10,
          dim(c, 0.7),
        );
        cyl(0, 0.48, 0, 0.02, 0.02, 0.08, 6, C(0xb99a4a), true, 'steel');
      },
      x,
      z,
      0,
      { y },
    );
  }
  function drum(x, y, z, c = C(vp([0x2c5f9e, 0xa63a2b, 0x3a7a52, 0x8a6b3a]))) {
    prop(
      'drum',
      () =>
        lathe(
          'enamel',
          0,
          0,
          0,
          [
            [0.29, 0],
            [0.29, 0.28],
            [0.305, 0.3],
            [0.29, 0.32],
            [0.29, 0.58],
            [0.305, 0.6],
            [0.29, 0.62],
            [0.29, 0.88],
            [0.3, 0.9],
            [0.27, 0.9],
            [0.27, 0.87],
            [0, 0.87],
          ],
          20,
          WH,
        ),
      x,
      z,
      0,
      { y, c },
    );
  }
  function jerry(x, y, z, r, c) {
    prop(
      'jerry',
      () => {
        pad('gloss', 0, 0, 0, 0.26, 0.32, 0.15, 0.035, WH);
        pad('gloss', -0.02, 0.32, 0, 0.16, 0.03, 0.1, 0.03, WH);
        tube(
          'gloss',
          [
            [-0.09, 0.33, 0],
            [-0.07, 0.39, 0],
            [0.03, 0.39, 0],
            [0.05, 0.33, 0],
          ],
          0.014,
          5,
          WH,
        );
        cyl(0.09, 0.32, 0, 0.027, 0.027, 0.06, 8, C(0xd8d3c6), true, 'gloss');
      },
      x,
      z,
      r,
      { y, c, far: 100 },
    );
  }
  function bucket(x, y, z, c) {
    prop(
      'bucket',
      () => {
        lathe(
          'gloss',
          0,
          0,
          0,
          [
            [0.12, 0],
            [0.165, 0.28],
            [0.175, 0.29],
            [0.165, 0.3],
            [0.155, 0.28],
            [0.115, 0.02],
            [0, 0.02],
          ],
          16,
          WH,
        );
        tube(
          'steel',
          [
            [-0.17, 0.28, 0],
            [-0.12, 0.18, 0.13],
            [0.12, 0.18, 0.13],
            [0.17, 0.28, 0],
          ],
          0.004,
          3,
          ALU,
        );
      },
      x,
      z,
      vr(0, 6),
      { y, c, far: 100 },
    );
  }
  function plant(px, pz, sz = 1) {
    const k = (VR() * 8) | 0;
    prop(
      'plant' + k,
      () => {
        const x = 0,
          z = 0,
          s = 1,
          c = C([0xb5623c, 0x8f8a80, 0xa8764c, 0xe4e0d6, 0x4c6f86][k % 5]),
          q = VR();
        lathe(
          'paint',
          x,
          0,
          z,
          [
            [0.16 * s, 0],
            [0.22 * s, 0.3 * s],
            [0.25 * s, 0.37 * s],
            [0, 0.34 * s],
          ],
          16,
          c,
        );
        const h = vr(0.8, 1.4) * s,
          w = h * 0.42,
          t = dim(WH, vr(0.8, 1.15));
        for (let i = 0; i < 5; i++) {
          const f = sub(x, z, q * 3 + (i * TAU) / 10, 0.24 * s);
          wall('fac', -w, w, 0, h, 0.004, U.leaf, t, WH);
          back('fac', -w, w, 0, h, -0.004, U.leaf, t, WH);
          F = f;
        }
      },
      px,
      pz,
      VR() * 6,
      { s: sz, far: 180 },
    );
  }
  // small golden shrine on a post, with a tray of offerings
  function spirit(x, z, s = 1) {
    prop(
      'spirit',
      () => {
        const G = C(0xd9a32c),
          G2 = C(0xb5431f),
          RD = C(0xa3281c);
        lathe(
          'paint',
          0,
          0,
          0,
          [
            [0.34, 0],
            [0.34, 0.12],
            [0.22, 0.18],
            [0.13, 0.3],
            [0.12, 0.85],
            [0.17, 0.95],
            [0.3, 1.02],
            [0.42, 1.06],
            [0.42, 1.14],
            [0, 1.14],
          ],
          16,
          C(0xe6d9b8),
        );
        box('enamel', 0, 1.14, 0, 0.72, 0.05, 0.72, G, 'FBLRTU');
        box('enamel', 0, 1.19, -0.06, 0.36, 0.34, 0.34, C(0xf0dfae), 'BLR');
        box('enamel', 0, 1.19, -0.2, 0.34, 0.34, 0.05, G2, 'F');
        const roof = (y, w, h, c) => {
          for (const [e, k] of [
            [0, 1],
            [0.1, 0.72],
          ])
            for (const q of [1, -1]) {
              grid(
                'enamel',
                (u, v) => {
                  const t = q > 0 ? v : 1 - v;
                  return [(u - 0.5) * w * k, y + e + h * Math.pow(t, 1.6), q * (w * 0.5 * k) * (1 - t)];
                },
                1,
                5,
                0,
                c,
                dim(c, 0.6),
              );
            }
          for (const q of [-1, 1]) {
            const X = q * w * 0.5;
            quad('enamel', [X, y, q * w * 0.42], [X, y, -q * w * 0.42], [X, y + h * 0.8, 0], [X, y + h * 0.8, 0], 0, G);
            beam('enamel', [X, y + h * 0.95, 0], [X + q * 0.09, y + h * 1.5, 0], 0.022, 0.004, 5, G);
          }
        };
        roof(1.53, 0.62, 0.3, G2);
        roof(1.74, 0.4, 0.26, G);
        lathe(
          'enamel',
          0,
          2.02,
          0,
          [
            [0.05, 0],
            [0.035, 0.08],
            [0.045, 0.1],
            [0.015, 0.25],
            [0, 0.42],
          ],
          9,
          G,
        );
        fine(() => {
          for (const a of [-1, 1])
            for (const b of [-1, 1])
              lathe(
                'enamel',
                a * 0.27,
                1.19,
                b * 0.27,
                [
                  [0.035, 0],
                  [0.02, 0.04],
                  [0.02, 0.3],
                  [0.035, 0.35],
                  [0, 0.35],
                ],
                7,
                G,
              );
          for (const a of [-1, 1]) {
            box('enamel', a * 0.33, 1.19, 0, 0.02, 0.1, 0.7, G, 'LRT');
          }
          blob('enamel', 0, 1.3, -0.08, 0.05, 0.09, 0.04, 8, 5, G);
          lathe(
            'gloss',
            0,
            1.19,
            0.26,
            [
              [0.045, 0],
              [0.05, 0.06],
              [0, 0.05],
            ],
            9,
            RD,
          );
          for (let i = 0; i < 6; i++)
            beam('paint', [0, 1.23, 0.26], [vr(-0.04, 0.04), 1.43, 0.26 + vr(-0.03, 0.03)], 0.004, 0.004, 3, RD);
          blob('gloss', 0.16, 1.23, 0.28, 0.04, 0.04, 0.04, 7, 4, C(0xe8952a));
          blob('gloss', -0.16, 1.23, 0.28, 0.04, 0.04, 0.04, 7, 4, C(0x8fb43e));
        });
      },
      x,
      z,
      0,
      { s, far: 260 },
    );
  }
  function pot(x, y, z, sz, lid) {
    prop(
      'pot' + (lid ? 1 : 0),
      () => {
        const r = 0.2;
        lathe(
          'steel',
          0,
          0,
          0,
          [
            [r * 0.9, 0],
            [r, 0.03],
            [r, r * 1.15],
            [r * 1.04, r * 1.17],
            ...(lid
              ? [
                  [r * 0.7, r * 1.32],
                  [0.03, r * 1.36],
                  [0.03, r * 1.5],
                  [0, r * 1.5],
                ]
              : [
                  [r * 0.94, r * 1.15],
                  [r * 0.92, r * 0.7],
                  [0, r * 0.7],
                ]),
          ],
          14,
          ALU,
        );
        for (const s of [-1, 1]) box('steel', s * r * 1.08, r * 0.9, 0, 0.05, 0.015, 0.09, ALU, 'FBLRT');
      },
      x,
      z,
      0,
      { y, s: sz / 0.2 },
    );
  }
  function rack(x, z, w) {
    prop(
      'rack',
      () => {
        box('fac', 0, 0.06, 0, 0.95, 1.25, 0.34, WH, 'FLR', U.goods);
        box('enamel', 0, 1.31, 0, 0.99, 0.05, 0.38, C(0xc9402f), 'FBLRT');
        for (const s of [-1, 1]) box('enamel', s * 0.475, 0, 0, 0.04, 1.36, 0.38, ALU, 'FBLR');
        for (let i = 0; i < 6; i++)
          box(
            'gloss',
            -0.4 + i * 0.16,
            1.36,
            0,
            0.13,
            0.2,
            0.2,
            C(vp([0xc8402e, 0xe2a72b, 0x2f6fae, 0xe8e3d5, 0x3f8f4d])),
            'FBLRT',
          );
      },
      x,
      z,
      0,
      { s: [w / 0.95, 1, 1] },
    );
  }
  function clothesRail(x, z, wd) {
    prop(
      'rail',
      () => {
        const w = 1.3;
        for (const s of [-1, 1]) {
          beam('steel', [(s * w) / 2, 0, 0], [(s * w) / 2, 1.6, 0], 0.016, 0.016, 5, ALU);
          beam('steel', [(s * w) / 2, 0.03, -0.28], [(s * w) / 2, 0.03, 0.28], 0.016, 0.016, 4, ALU);
        }
        beam('steel', [-w / 2, 1.58, 0], [w / 2, 1.58, 0], 0.014, 0.014, 5, ALU);
        for (const [d, r] of [
          [0.05, 0.05],
          [-0.05, -0.05],
        ]) {
          const f = sub(0, d, r);
          wall('fac', -w / 2 + 0.05, w / 2 - 0.05, 0.55, 1.6, 0.01, U.cloth, WH);
          back('fac', -w / 2 + 0.05, w / 2 - 0.05, 0.55, 1.6, -0.01, U.cloth, dim(WH, 0.8));
          F = f;
        }
      },
      x,
      z,
      0,
      { s: [wd / 1.3, 1, 1] },
    );
  }
  function aboard(x, z, r) {
    const f = sub(x, z, r),
      u = S['v' + ((VR() * 20) | 0)];
    fine(() => {
      quad('sign', [-0.3, 0.05, 0.24], [0.3, 0.05, 0.24], [0.3, 1.1, 0.02], [-0.3, 1.1, 0.02], u, WH);
      quad('sign', [0.3, 0.05, -0.24], [-0.3, 0.05, -0.24], [-0.3, 1.1, -0.02], [0.3, 1.1, -0.02], u, WH);
    });
    prop(
      'aboard',
      () => {
        for (const s of [-1, 1])
          for (const k of [-1, 1]) beam('enamel', [s * 0.3, 0, k * 0.25], [s * 0.3, 1.12, 0], 0.015, 0.015, 4, DARK);
      },
      0,
      0,
    );
    F = f;
  }
  // goods that a shop puts out in front of its door, y = 0 is the pavement
  function shopGoods(k, w) {
    const L2 = -w / 2 + 0.55,
      R2 = w / 2 - 0.55,
      sd = VR() < 0.5 ? -1 : 1,
      q = VR();
    if (k === 'gStore') {
      rack(sd * (w / 2 - 0.75), 0.62, 0.95);
      crate(-sd * (w / 2 - 0.6), 0.02, 0.6, C(vp(CH)), 1);
      crate(-sd * (w / 2 - 0.62), 0.32, 0.6, C(vp(CH)), 2 + ((VR() * 6) | 0));
      if (q < 0.5) for (let i = 0; i < 2; i++) jug(-sd * (w / 2 - 1.15) + i * 0.02, 0, 0.5 + i * 0.29);
      else
        prop(
          'icebox',
          () => {
            box('enamel', 0, 0.06, 0, 1.05, 0.74, 0.62, C(0xe4eaec), 'FBLR');
            box('gloss', 0, 0.3, 0.315, 0.8, 0.3, 0.01, C(0x2b7fc0), 'F');
            pad('gloss', 0, 0.8, 0, 1.08, 0.06, 0.65, 0.05, C(0xf2f4f4));
            for (const a of [-0.45, 0.45])
              for (const b of [-0.24, 0.24]) cyl(a, 0, b, 0.03, 0.03, 0.06, 8, DARK, false);
            box('steel', 0, 0.76, 0.34, 0.3, 0.03, 0.03, ALU, 'FTU');
          },
          -sd * 0.3,
          0.72,
        );
    } else if (k === 'gTools') {
      for (let s = 0; s < 2; s++) {
        const n = 1 + ((VR() * 3) | 0);
        for (let i = 0; i < n; i++)
          tyre(sd * (w / 2 - 0.62 - s * 0.62) + vr(-0.02, 0.02), 0.08 + i * 0.155, 0.5 + s * 0.05, 0.29);
      }
      tyre(-sd * (w / 2 - 0.5), 0.3, 0.22, 0.3, 'z');
      drum(-sd * (w / 2 - 0.62), 0, 0.75);
      jerry(-sd * (w / 2 - 1.12), 0, 0.7, 0.4, C(0xd9d3c0));
      bucket(-sd * 0.5, 0, 0.9, C(0x3b3d40));
    } else if (k === 'gBuild') {
      for (let i = 0; i < 5; i++)
        sack(
          sd * (w / 2 - 0.8) + vr(-0.03, 0.03),
          i * 0.22,
          0.72,
          C(vp([0xb9b2a2, 0xc7c0ae, 0xaaa79c])),
          vr(-0.06, 0.06),
        );
      prop(
        'pipes',
        () => {
          for (let i = 0; i < 9; i++)
            beam(
              i & 1 ? 'gloss' : 'steel',
              [-0.28 + i * 0.07, 0.02, 0.3 + (i % 2) * 0.05],
              [-0.25 + i * 0.065, 2.4 + ((i * 7) % 5) * 0.1, -0.36],
              0.028,
              0.028,
              9,
              C([0xe9edef, 0x5f8fb4, 0xc9772e][i % 3]),
            );
        },
        -sd * (w / 2 - 0.7),
        0.46,
      );
      prop(
        'cans',
        () => {
          for (let i = 0; i < 7; i++) {
            const X = -0.3 + (i % 3) * 0.3 + (i > 3 ? 0.15 : 0),
              Y = i > 2 ? 0.27 : 0,
              c = C([0xe8b22a, 0xd5402f, 0xe9eef0, 0x3a78b8, 0x3f9a55][i % 5]);
            if (i > 4) break;
            lathe(
              'steel',
              X,
              Y,
              0,
              [
                [0.13, 0],
                [0.13, 0.06],
              ],
              14,
              ALU,
            );
            lathe(
              'gloss',
              X,
              Y + 0.06,
              0,
              [
                [0.131, 0],
                [0.131, 0.13],
              ],
              14,
              c,
            );
            lathe(
              'steel',
              X,
              Y + 0.19,
              0,
              [
                [0.13, 0],
                [0.13, 0.06],
                [0.12, 0.07],
                [0.11, 0.055],
                [0, 0.055],
              ],
              14,
              ALU,
            );
          }
        },
        -sd * 0.4,
        0.55,
      );
    } else if (k === 'gCloth') {
      clothesRail(sd * (w / 2 - 1), 0.75, 1.35);
      if (q < 0.6) clothesRail(-sd * (w / 2 - 0.95), 0.8, 1.15);
    } else if (k === 'gHalf') {
      prop(
        'counter',
        () => {
          box('steel', 0, 0.08, 0, 1.3, 0.74, 0.6, ALU, 'FBLRT');
          for (const a of [-0.6, 0.6])
            for (const b of [-0.26, 0.26]) box('steel', a, 0, b, 0.04, 0.1, 0.04, ALU, 'FBLR');
          box('fac', 0, 0.83, 0.04, 1.2, 0.5, 0.42, WH, 'FBLR', sub4(U.case, 0, 0.33, 1, 1));
          for (const a of [-0.6, 0.6])
            for (const b of [-0.17, 0.25]) beam('steel', [a, 0.82, b], [a, 1.33, b], 0.014, 0.014, 5, ALU);
          box('steel', 0, 1.33, 0.04, 1.24, 0.03, 0.46, ALU, 'FBLRTU');
          for (let i = 0; i < 4; i++)
            lathe(
              'gloss',
              -0.45 + i * 0.16,
              1.36,
              0,
              [
                [0.05, 0],
                [0.09, 0.05],
                [0, 0.02],
              ],
              11,
              WH,
            );
          bottle(0.3, 1.36, 0.05, C(0xc9331f), 0.2);
          bottle(0.42, 1.36, 0, C(0x5a2a14), 0.24);
        },
        sd * (w / 2 - 0.95),
        0.7,
      );
      pot(-sd * (w / 2 - 0.7), 0.5, 0.6, 0.2, 1);
      prop(
        'stove',
        () => {
          lathe(
            'paint',
            0,
            0,
            0,
            [
              [0.22, 0],
              [0.25, 0.1],
              [0.25, 0.42],
              [0.22, 0.5],
              [0.16, 0.5],
              [0.14, 0.3],
              [0, 0.28],
            ],
            16,
            C(0x8a6a58),
          );
          box('gloss', 0, 0.1, 0.24, 0.16, 0.14, 0.04, C(0x1b1512), 'F');
        },
        -sd * (w / 2 - 0.7),
        0.6,
      );
      gasBottle(-sd * (w / 2 - 1.2), 0, 0.5);
    } else if (k === 'gCafe') {
      plant(L2, 0.5, 1);
      plant(R2, 0.5, 0.9);
      aboard(sd * (w / 2 - 1.25), 1, sd * -0.3);
      stool(-sd * 0.7, 1, WOOD);
    } else if (k === 'gWater') {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 2; j++) {
          jug(sd * (w / 2 - 0.5 - i * 0.29), 0, 0.45 + j * 0.3);
          if (i < 3 && !j) jug(sd * (w / 2 - 0.64 - i * 0.29), 0.45, 0.45);
        }
    } else if (k === 'gFurn') {
      prop(
        'bench',
        () => {
          const c = C(0x7c4522);
          pad('gloss', 0, 0.4, 0, 1.2, 0.05, 0.48, 0.04, c);
          for (const a of [-0.52, 0.52]) {
            for (const b of [-0.19, 0.19]) box('gloss', a, 0, b, 0.06, b < 0 ? 0.9 : 0.4, 0.06, dim(c, 0.85), 'FBLR');
            beam('gloss', [a, 0.62, -0.19], [a, 0.6, 0.2], 0.025, 0.025, 6, c);
          }
          box('gloss', 0, 0.82, -0.19, 1.12, 0.09, 0.04, c, 'FBTU');
          for (let i = 0; i < 9; i++) box('gloss', -0.42 + i * 0.105, 0.45, -0.19, 0.035, 0.38, 0.02, c, 'FB');
        },
        sd * (w / 2 - 0.85),
        0.7,
      );
      chair(-sd * (w / 2 - 0.7), 0.7, -sd * 0.3, C(0x8a4e28));
      chair(-sd * (w / 2 - 1.3), 0.75, 0, C(0x8a4e28));
    } else if (/Shut|Fold|Gate/.test(k)) {
      if (q < 0.4) plant(sd * (w / 2 - 0.5), 0.45, vr(0.7, 1.1));
      if (q > 0.3 && q < 0.6) {
        bucket(-sd * (w / 2 - 0.5), 0, 0.5, C(vp(CH)));
        stool(-sd * (w / 2 - 0.9), 0.55, C(vp(CH)));
      }
      if (q > 0.8)
        for (let i = 0; i < 3; i++)
          prop(
            'carton',
            () => {
              box('paint', 0, 0, 0, 0.5, 0.29, 0.38, C(0xb98f5c), 'FBLRT');
              box('paint', 0, 0.291, 0, 0.5, 0.001, 0.05, C(0xd9c49a), 'T');
              box('paint', 0, 0.291, 0, 0.008, 0.002, 0.38, C(0x5b4024), 'T');
              box('gloss', 0.1, 0.08, 0.1905, 0.16, 0.12, 0.001, C(0x7d2a20), 'F');
            },
            sd * (w / 2 - 0.7) + vr(-0.05, 0.05),
            0.5,
            vr(-0.2, 0.2),
            { y: i * 0.29 },
          );
    } else {
      plant(sd * (w / 2 - 0.5), 0.42, vr(0.8, 1.1));
      if (q < 0.5) aboard(-sd * (w / 2 - 0.7), 0.9, sd * 0.25);
      else plant(-sd * (w / 2 - 0.5), 0.42, 0.8);
    }
  }
  function stall(x, z) {
    frameKeep(() => {
      sub(x, z, rr(-0.12, 0.12));
      const hex = pick([0x8a6a48, 0x3f79a8, 0xb9bec1, 0x4b8a63]),
        T = VR(),
        kind = T < 0.5 ? 0 : T < 0.8 ? 1 : 2;
      const um = rr(1.3, 1.7);
      umbrella(0.2, -0.1, um, 2.25);
      const board = R() < 0.5 ? (R() * SHOPS.length) | 0 : -1;
      prop(
        'stall' + kind + hex + ((VR() * 3) | 0),
        () => {
          const c = C(hex);
          if (kind === 0) {
            // fruit in crates on a stepped table
            for (let k = 0; k < 2; k++) {
              box('paint', 0, 0.52 + k * 0.22, 0.24 - k * 0.48, 1.9, 0.05, 0.48, WOOD, 'FBLRTU');
              for (let i = 0; i < 3; i++) {
                const X = -0.62 + i * 0.62,
                  Y = 0.57 + k * 0.22,
                  Z = 0.24 - k * 0.48,
                  f = (VR() * 6) | 0;
                box('paint', X, Y, Z, 0.56, 0.1, 0.42, C(0xc9a472), 'FBLR');
                mound(X, Y + 0.05, Z, 0.54, 0.4, vr(0.14, 0.22), f);
              }
            }
            for (const a of [-0.88, 0.88])
              for (const b of [-0.42, 0, 0.42]) box('paint', a, 0, b, 0.05, b < 0 ? 0.74 : 0.52, 0.05, DARK, 'FBLR');
            for (const s of [-1, 1]) crate(s * 0.55, 0.02, 0.1, C(vp(CH)), 2 + ((VR() * 6) | 0));
            for (const [a, b, q] of [
              [-0.75, 0.85, 0.13],
              [-0.45, 0.9, 0.12],
            ])
              blob('gloss', a, q, b, q, q, q, 10, 6, C(0x5b8a38));
            beam('paint', [-0.9, 1.9, -0.45], [0.9, 1.9, -0.45], 0.012, 0.012, 3, DARK);
            for (let i = 0; i < 4; i++) {
              const X = -0.6 + i * 0.4;
              beam('paint', [X, 1.9, -0.45], [X, 1.62, -0.45], 0.004, 0.004, 3, DARK);
              lathe(
                'gloss',
                X,
                1.32,
                -0.45,
                [
                  [0.02, 0],
                  [0.1, 0.1],
                  [0.03, 0.3],
                ],
                6,
                C(0xe3bf3c),
              );
            }
            for (const s of [-0.9, 0.9]) beam('paint', [s, 0.7, -0.45], [s, 1.95, -0.45], 0.016, 0.016, 4, GALV);
          } else if (kind === 1) {
            // drinks: cool boxes, bottles, a glass case
            box('enamel', 0, 0.02, 0, 1.8, 0.74, 0.7, c, 'FBLR');
            box('steel', 0, 0.76, 0, 1.86, 0.04, 0.76, ALU, 'FBLRT');
            for (const [X, cc] of [
              [-0.62, 0xe2672a],
              [0.05, 0x2b6cb0],
            ]) {
              pad('gloss', X, 0.8, -0.08, 0.5, 0.3, 0.36, 0.05, C(cc));
              pad('gloss', X, 1.1, -0.08, 0.53, 0.05, 0.39, 0.05, C(0xf0eee6));
            }
            for (let i = 0; i < 9; i++)
              bottle(-0.8 + i * 0.13, 0.8, 0.27, C([0xd8432e, 0x5a2a14, 0xe9a22c, 0x3f8f4d][i % 4]), 0.23, 0.035);
            box('fac', 0.62, 0.8, -0.02, 0.44, 0.5, 0.5, WH, 'FBLRT', sub4(U.case, 0, 0.33, 0.5, 1));
            lathe(
              'steel',
              0.62,
              1.3,
              -0.02,
              [
                [0.14, 0],
                [0.14, 0.3],
                [0.1, 0.36],
                [0, 0.37],
              ],
              12,
              ALU,
            );
            for (const s of [-1, 1]) crate(s * 0.5, 0.02, 0.66, C(vp(CH)), 1);
          } else {
            // hot food
            box('enamel', 0, 0.02, 0, 1.8, 0.74, 0.7, ALU, 'FBLR');
            box('steel', 0, 0.76, 0, 1.86, 0.04, 0.76, ALU, 'FBLRT');
            pot(-0.55, 0.8, -0.05, 0.22, 0);
            pot(-0.02, 0.8, -0.08, 0.17, 1);
            box('fac', 0.55, 0.8, 0, 0.62, 0.48, 0.5, WH, 'FBLRT', sub4(U.case, 0, 0, 1, 0.66));
            gasBottle(-1.12, 0, -0.1);
            bucket(1.15, 0, 0.3, C(vp(CH)));
            bucket(1.25, 0, -0.1, C(vp(CH)));
            tableTop(-0.2, 0.25, 0.8);
          }
        },
        0,
        0,
        0,
        { far: 230 },
      );
      if (board >= 0)
        box('sign', 0, 0.1, kind ? 0.37 : 0.5, 1.6, 0.4, 0.02, WH, 'F', VR() < 0.5 ? S.menu : S['s' + board]);
      chair(rr(-1, 1), -1, 0, C(pick(CH)));
      cobb(0, 0, 2, 1.1);
    });
  }
  function wheel(x, y, z, r, c) {
    torus('rubber', x, y, z, r, 0.026, 24, 6, C(0x232324), 'z');
    torus('steel', x, y, z, r - 0.032, 0.012, 24, 4, ALU, 'z');
    beam('steel', [x, y, z - 0.05], [x, y, z + 0.05], 0.03, 0.03, 8, ALU, true);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      beam(
        'steel',
        [x, y, z + (i & 1 ? 0.03 : -0.03)],
        [x + Math.sin(a) * (r - 0.04), y + Math.cos(a) * (r - 0.04), z],
        0.004,
        0.004,
        3,
        ALU,
      );
    }
  }
  function cart(x, z, r) {
    frameKeep(() => {
      sub(x, z, r);
      const hex = pick([0xc8cdd0, 0xd84a30, 0x2f7fb8, 0xe9b52b]),
        rh = pick(ROOF),
        id = (R() * SHOPS.length) | 0,
        u = VR() < 0.4;
      prop(
        'cart' + hex + u,
        () => {
          const c = C(hex),
            rf = dim(C(rh), 0.9);
          box('enamel', 0, 0.5, 0, 1.5, 0.5, 0.76, c, 'FBLRU');
          box('steel', 0, 1, 0, 1.56, 0.04, 0.84, ALU, 'FBLRTU');
          for (const a of [-0.72, 0.72])
            for (const b of [-0.36, 0.36]) beam('steel', [a, 1.02, b], [a, 2.1, b], 0.016, 0.016, 5, ALU);
          if (u) awning(-0.85, 0.85, 2.5, 0.6, c, true);
          sheet(-0.95, 0.95, 2.24, -0.62, 2.1, 0.62, rf);
          box('enamel', 0, 2.02, 0.6, 1.9, 0.1, 0.03, dim(rf, 0.8), 'FBLRU');
          for (const b of [-0.43, 0.43]) wheel(-0.12, 0.36, b, 0.335, c);
          for (const b of [-0.3, 0.3]) {
            beam('steel', [0.55, 0.5, b], [0.6, 0.02, b], 0.018, 0.018, 5, ALU);
            beam('steel', [-0.75, 0.92, b], [-1.25, 0.98, b], 0.018, 0.018, 6, ALU);
          }
          beam('steel', [-1.25, 0.98, -0.32], [-1.25, 0.98, 0.32], 0.018, 0.018, 6, ALU);
          beam('steel', [-0.12, 0.36, -0.43], [-0.12, 0.36, 0.43], 0.014, 0.014, 5, ALU);
          box('fac', 0.28, 1.04, 0.08, 0.82, 0.52, 0.5, WH, 'FBLR', sub4(U.case, 0, 0.33, 1, 1));
          box('steel', 0.28, 1.56, 0.08, 0.86, 0.03, 0.54, ALU, 'FBLRT');
          for (const a of [-0.14, 0.7])
            for (const b of [-0.17, 0.33]) beam('steel', [a, 1.04, b], [a, 1.56, b], 0.011, 0.011, 4, ALU);
          pot(-0.42, 1.04, -0.02, 0.17, 1);
          pot(-0.06, 1.04, -0.22, 0.11, 0);
          for (let i = 0; i < 4; i++)
            bottle(-0.62 + i * 0.1, 1.04, 0.33, C([0xc9331f, 0x5a2a14, 0xe9a22c, 0x3f8f4d][i]), 0.2, 0.03);
          for (const a of [-0.6, -0.16]) beam('paint', [a, 2.02, 0.4], [a, 2.1, 0.4], 0.004, 0.004, 3, DARK);
          for (let i = 0; i < 6; i++)
            wall(
              'fac',
              0.1 + i * 0.13,
              0.2 + i * 0.13,
              1.66,
              2.05,
              0.44,
              sub4(U.goods, i / 7, 0.02, (i + 1) / 7, 0.32),
              WH,
            );
          gasBottle(0.35, 0.02, -0.62);
          bucket(-0.62, 0.02, -0.7, C(vp(CH)));
          lathe(
            'lamp',
            0,
            1.95,
            0,
            [
              [0, 0],
              [0.04, 0.03],
              [0.03, 0.08],
              [0, 0.1],
            ],
            7,
            WH,
          );
        },
        0,
        0,
        0,
        { far: 230 },
      );
      box('sign', 0, 0.56, 0.385, 1.4, 0.38, 0.01, WH, 'F', S['s' + id]);
      box('sign', -0.38, 1.72, 0.4, 0.6, 0.3, 0.01, WH, 'FB', S.menu);
      stool(0.3, 0.95, C(vp(CH)));
      if (VR() < 0.6) stool(-0.4, 1.05, C(vp(CH)));
    });
  }
  function clutter(len, tight) {
    // forecourt life between the shops (z=0) and the verge (z about 7)
    for (let x = -len / 2 + 1.5; x < len / 2 - 1; x += rr(4, 10)) {
      const k = tight ? 0.4 + R() * 0.36 : R();
      if (k < 0.4) {
        const n = 1 + ((R() * 1.8) | 0),
          t = rr(-0.3, 0.3);
        for (let i = 0; i < n && x < len / 2 - 0.6; i++, x += 0.85)
          scooter(x, 4.6, t + rr(-0.1, 0.1) + (R() < 0.8 ? 0 : Math.PI));
      } else if (k < 0.55) table(x, tight ? 1.6 : 2.8);
      else if (k < 0.68) {
        crates(x, 1.5);
        if (R() < 0.5) crates(x + 0.65, 1.6);
      } else if (k < 0.76) sacks(x, 1.6);
      else if (k < 0.86) stall(x, 4.8);
      else if (k < 0.92) (umbrella(x, 3.6), table(x + 0.1, 3.6));
      else cart(x, 5, rr(-0.2, 0.2));
    }
  }
  // ---- plots, sheds
  function fence(x0, x1, z, h = 2.1) {
    const pal = R() < 0.75 ? [0xb9c0c4, 0xc7ccce, 0xa9b0b3, 0xc0b8ac] : [0x7fa6bd, 0x8ab0c4, 0x7b9fb4, 0xb0bfc6];
    for (let x = x0; x < x1 - 0.1;) {
      const w = Math.min(x1 - x, rr(1.6, 3.6));
      const y = h + rr(-0.12, 0.12),
        t = rr(-0.04, 0.04);
      wall('metal', x, x + w, 0.02, y, z + t, 0, C(pick(pal)));
      box('paint', x, 0, z - 0.08, 0.08, h + 0.15, 0.08, C(0x7d6a55), 'FB');
      x += w;
    }
    cobb((x0 + x1) / 2, z, x1 - x0, 0.3);
  }
  function heap(x, z, r, h, c) {
    const n = 9,
      c2 = c.map(v => v * 0.86);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU,
        b = ((i + 1) / n) * TAU,
        f = t => r * (1 + 0.16 * Math.sin(t * 3 + x));
      const p = [x + Math.sin(a) * f(a), 0, z + Math.cos(a) * f(a) * 0.8],
        q = [x + Math.sin(b) * f(b), 0, z + Math.cos(b) * f(b) * 0.8],
        m = 0.42;
      const P = [x + (p[0] - x) * m, h * 0.8, z + (p[2] - z) * m],
        Q = [x + (q[0] - x) * m, h * 0.8, z + (q[2] - z) * m];
      quad('soil', p, q, Q, P, [0, 0, 0.4, 0.3], i & 1 ? c : c2);
      quad('soil', P, Q, [x, h, z], [x, h, z], [0, 0, 0.3, 0.3], c);
    }
  }
  const SAND = C(0xd9b98c),
    CLAY = C(0xb9764a);
  function plot(len) {
    // zinc fence on an empty sandy plot
    fence(-len / 2, len / 2, rr(-1.5, 1.5));
    const D = 32;
    flat('soil', -len / 2 + 0.5, len / 2 - 0.5, -D, -2.5, 0.065, 0, C(pick([0xcdb48a, 0xbfa77d, 0x97995f])));
    const k = R();
    if (k < 0.3) {
      const x = rr(-len / 3, len / 3);
      for (let j = 0; j < 4; j++)
        box(
          'fac',
          x,
          j * 0.55,
          4.2 - j * 0.06,
          3.2 - j * 0.55 * (R() + 0.4),
          0.55,
          1.6 - j * 0.15,
          C(0xffffff),
          'FBLRT',
          [U.sBrick[0], U.sBrick[1], U.sBrick[2], U.sBrick[1] + 0.03],
        );
      cobb(x, 4.2, 3.2, 1.7);
    } else if (k < 0.62) {
      const x = rr(-len / 3, len / 3),
        r = rr(1.6, 2.8);
      heap(x, 3.8, r, r * 0.55, R() < 0.6 ? SAND : CLAY);
      ccir(x, 3.8, r * 0.8);
    } else if (k < 0.8) {
      stall(rr(-len / 4, 0), 4);
      stall(rr(2, len / 4), 4.2);
    }
    if (R() < 0.4)
      frameKeep(() => {
        sub(rr(-len / 4, len / 4), -16);
        hut(rr(6, 11), 6);
      });
  }
  function hut(w, d) {
    const h = rr(2.7, 3.4),
      c = C(pick([0xb9c0c4, 0xd9cfb8, 0x86a0b2, 0xe4dccb]));
    wall('metal', -w / 2, w / 2, 0, h, d / 2, 0, c);
    back('metal', -w / 2, w / 2, 0, h, -d / 2, 0, c);
    side('metal', -w / 2, -d / 2, d / 2, 0, h, -1, 0, c);
    side('metal', w / 2, -d / 2, d / 2, 0, h, 1, 0, c);
    wall('fac', -w * 0.2, w * 0.2, 0, h * 0.9, d / 2 + 0.03, U.metalDoor, C(0xffffff));
    gable(w + 0.8, d + 1, h, 0.22, C(pick(ROOF)));
  }
  function gable(w, d, h, k, c, m = 'metal') {
    // ridge along x
    const r = (d / 2) * k,
      l = Math.hypot(d / 2, r),
      t = m === 'fac' ? U.tile : muv(m, w, l);
    quad(m, [-w / 2, h, d / 2], [w / 2, h, d / 2], [w / 2, h + r, 0], [-w / 2, h + r, 0], t, c);
    quad(m, [w / 2, h, -d / 2], [-w / 2, h, -d / 2], [-w / 2, h + r, 0], [w / 2, h + r, 0], t, c);
    const e = c.map(v => v * 0.7);
    for (const s of [1, -1]) {
      const x = s * (w / 2 - 0.4),
        a = [x, h, ((s * d) / 2) * 0.92],
        b = [x, h, ((-s * d) / 2) * 0.92],
        p = [x, h + r * 0.95, 0];
      quad('paint', a, b, p, p, [0, 0, 1, 1], C(0xcfc8b8));
    }
    box('paint', 0, h - 0.12, d / 2, w, 0.14, 0.06, e, 'FU');
  }
  function warehouse(w, d, h, o = {}) {
    const c = C(o.wall || pick([0xc9d0d4, 0xdfe1dd, 0xaebbc4, 0xe6dfcd]));
    wall('paint', -w / 2, w / 2, 0, 1, d / 2 + 0.04, 0, C(0xc9c3b4));
    wall('metal', -w / 2, w / 2, 0, h, d / 2, 0, c);
    back('metal', -w / 2, w / 2, 0, h, -d / 2, 0, c);
    side('metal', -w / 2, -d / 2, d / 2, 0, h, -1, 0, c);
    side('metal', w / 2, -d / 2, d / 2, 0, h, 1, 0, c);
    const n = Math.max(1, (w / 9) | 0);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      wall('fac', x - 2, x + 2, 0, Math.min(4, h - 0.6), d / 2 + 0.07, i % 2 ? U.metalDoor : U.gShutA, C(0xffffff));
      box('paint', x, Math.min(4, h - 0.6), d / 2 + 0.5, 4.6, 0.1, 1, C(0x8f979b), 'FLRTU');
    }
    gable(w + 1, d + 1.4, h, 0.2, C(o.roof || pick(ROOF)));
    if (o.sky)
      for (let i = 0; i < 5; i++)
        for (const s of [1, -1]) {
          const x = -w / 2 + ((i + 0.5) * w) / 5,
            y = z => h + (d / 2 + 0.7 - Math.abs(z)) * 0.2 + 0.05,
            a = s * d * 0.12,
            b = s * d * 0.4;
          const p = [
            [x - 0.5, y(b), b],
            [x + 0.5, y(b), b],
            [x + 0.5, y(a), a],
            [x - 0.5, y(a), a],
          ];
          if (s < 0) p.reverse();
          quad('paint', ...p, [0, 0, 1, 1], C(0xe8eef0));
        }
    if (o.sign) wall('sign', -3, 3, h - 1.15, h - 0.1, d / 2 + 0.12, S.whouse, C(0xffffff));
    if (o.col !== false) cobb(0, 0, w, d);
  }
  function market(len) {
    const n = Math.max(2, (len / 3.6) | 0),
      w = len / n;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * w,
        c = C(pick(ROOF)),
        h = rr(2.6, 3.1);
      sheet(x - w / 2, x + w / 2, h + 0.7, -5, h, 1.2, c);
      for (const a of [-w / 2 + 0.1, w / 2 - 0.1]) box('paint', x + a, 0, 1, 0.08, h, 0.08, C(0x7a6248), 'FBLR');
      wall(
        'fac',
        x - w / 2,
        x + w / 2,
        0,
        h + 0.5,
        -3,
        U[pick(['gStore', 'gTools', 'gHalf', 'gStore', 'gCafe'])],
        C(0xffffff),
        C(0xffffff, 0.7),
      );
      back('metal', x - w / 2, x + w / 2, 0, h + 0.6, -5, 0, C(0xa5acaf));
      if (R() < 0.7)
        wall('sign', x - w / 2 + 0.2, x + w / 2 - 0.2, h - 0.15, h + 0.55, 1.25, S['s' + nextSign()], C(0xffffff));
      if (R() < 0.75) stall(x, rr(2.8, 3.6));
      else crates(x, 2.2);
    }
    side('metal', -len / 2, -5, 1, 0, 2.6, -1, 0, C(0xa5acaf));
    side('metal', len / 2, -5, 1, 0, 2.6, 1, 0, C(0xa5acaf));
    cobb(0, -2, len, 6);
    for (let x = -len / 2 + 1; x < len / 2; x += rr(7, 16)) scooter(x, 5.6, rr(-0.3, 0.3) + Math.PI);
  }
  function shed(len) {
    const w = len - 1,
      d = rr(9, 14),
      h = rr(3.2, 4.2);
    frameKeep(() => {
      sub(0, -d / 2);
      warehouse(w, d, h);
    });
    awning(-w * 0.4, w * 0.4, h - 0.2, 3, C(pick(ROOF)));
    clutter(w * 0.8);
  }
  // ---- larger blocks
  function block(w, d, n, o) {
    const bay = o.bay || 4,
      nb = Math.round(w / bay),
      bw = w / nb,
      fh = 3.4,
      g = 4,
      H = g + (n - 1) * fh,
      wc = C(o.wall),
      tc = C(o.trim),
      nd = Math.max(2, Math.round(d / 5));
    for (let i = 0; i < nb; i++) {
      const x0 = -w / 2 + i * bw,
        x1 = x0 + bw,
        xc = x0 + bw / 2;
      wall('fac', x0, x1, 0, g, -0.5, U[i === nb >> 1 ? 'gGate' : o.ground], C(0xffffff), C(0xffffff, 0.8));
      box('paint', x0 + 0.2, 0, -0.2, 0.4, H, 0.5, tc, 'FLR');
      for (let k = 1; k < n; k++) {
        const y = g + (k - 1) * fh;
        wall('fac', x0, x1, y, y + fh, -0.5, U[o.cell], wc, C(o.wall, 0.85));
        back('fac', x0, x1, y, y + fh, -d, U.sBack, wc);
        if (o.balc && (i + (o.alt ? k : 0)) % 2 === 0) {
          box('paint', xc, y, 0.3, bw * 0.8, 0.16, 1.4, tc, 'FLRTU');
          quad(
            'fac',
            [xc - bw * 0.4, y + 0.16, 0.98],
            [xc + bw * 0.4, y + 0.16, 0.98],
            [xc + bw * 0.4, y + 1.15, 0.98],
            [xc - bw * 0.4, y + 1.15, 0.98],
            U[o.rail || 'rBars'],
            C(0xffffff),
          );
        }
      }
      back('fac', x0, x1, 0, g, -d, U.sPlain, wc);
    }
    box('paint', w / 2 - 0.2, 0, -0.2, 0.4, H, 0.5, tc, 'FLR');
    for (let k = 0; k < n; k++)
      box('paint', 0, g + k * fh - 0.25, -0.15, w + 0.3, 0.32, 0.9, k === n - 1 || !k ? C(o.acc) : tc, 'FLRTU');
    for (let j = 0; j < nd; j++) {
      const z1 = -0.4 - (j * (d - 0.4)) / nd,
        z0 = z1 - (d - 0.4) / nd;
      for (let k = 0; k < n; k++) {
        const y = k ? g + (k - 1) * fh : 0,
          y1 = g + k * fh - (k === n ? 0 : 0);
        side('fac', -w / 2, z0, z1, y, k ? y + fh : g, -1, U[k && j % 2 ? 'sWin' : 'sPlain'], wc);
        side('fac', w / 2, z0, z1, y, k ? y + fh : g, 1, U[k && j % 2 ? 'sWin' : 'sPlain'], wc);
      }
    }
    flat('paint', -w / 2, w / 2, -d, 0, H + 0.02, 0, C(0xa9a59b));
    box('paint', 0, H, -0.1, w, 1, 0.25, wc, 'FBT');
    box('paint', 0, H, -d + 0.1, w, 1, 0.25, wc, 'FBT');
    for (const s of [-1, 1]) box('paint', s * (w / 2 - 0.12), H, -d / 2, 0.25, 1, d, wc, 'LRT');
    if (o.pitched)
      frameKeep(() => {
        sub(0, -d / 2);
        gable(w + 1.6, d + 2, H + 0.9, 0.45, C(0xb5563c), 'fac');
      });
    else {
      box('fac', w * 0.2, H, -d * 0.55, 6, 3, 5, wc, 'FBLRT', U.sPlain);
      tank(-w * 0.25, H, -d * 0.5);
      tank(-w * 0.25 + 2, H, -d * 0.5);
    }
    if (o.sign) {
      const sw = Math.min(w * 0.7, 12);
      box('paint', 0, H + 0.9, 0.1, sw + 0.2, sw * 0.19 + 0.2, 0.2, C(0x888888), 'BLRTU');
      wall('sign', -sw / 2, sw / 2, H + 1, H + 1 + sw * 0.19, 0.22, S[o.sign], C(0xffffff));
    }
    flat('paint', -w / 2 - 1, w / 2 + 1, 0, 6, 0.12, 0, C(0xc6c1b6));
    cobb(0, -d / 2, w, d);
  }
  function petrol() {
    // 34 m frontage
    const O = C(0xe77817),
      Wt = C(0xf4f5f3);
    flat('paint', -17, 17, -13, 7.5, 0.1, 0, C(0xb9b7b1));
    box('paint', 0, 5.2, -1, 25, 1.15, 13, Wt, 'BLRTU');
    wall('sign', -12.5, -2.5, 5.2, 6.35, 5.52, S.fuelBand, C(0xffffff));
    wall('sign', -2.5, 7.5, 5.2, 6.35, 5.52, S.fuelBand, C(0xffffff));
    wall(
      'sign',
      7.5,
      12.5,
      5.2,
      6.35,
      5.52,
      [S.fuelBand[0], S.fuelBand[1], (S.fuelBand[0] + S.fuelBand[2]) / 2, S.fuelBand[3]],
      C(0xffffff),
    );
    for (const x of [-12.52, 12.52]) box('paint', x, 5.2, -1, 0.04, 0.32, 13, O, 'LR');
    for (let i = 0; i < 6; i++) box('paint', -9 + i * 3.6, 5.14, 1.8, 1.4, 0.07, 0.5, C(0xffffff, 1.6), 'FBLRU');
    for (const x of [-7, 7]) {
      box('paint', x, 0.1, -1, 1.2, 0.18, 7, C(0xd9d6cd));
      box('paint', x, 0.1, -3.6, 0.5, 5.1, 0.5, Wt, 'FBLR');
      box('paint', x, 0.1, 1.6, 0.5, 5.1, 0.5, Wt, 'FBLR');
      box('paint', x, 0.28, 1.6, 0.54, 1, 0.54, O, 'FBLR');
      cobb(x, -1, 1.2, 7);
      for (const z of [-2.2, 0.2]) {
        box('paint', x, 0.28, z, 0.7, 1.75, 0.5, Wt);
        box('paint', x, 1.6, z, 0.74, 0.45, 0.54, O);
        for (const s of [-1, 1]) {
          box('paint', x + s * 0.36, 1.05, z, 0.02, 0.4, 0.36, C(0x1b2430), 'LR');
          beam('paint', [x + s * 0.38, 1.2, z + 0.3], [x + s * 0.42, 0.5, z + 0.34], 0.025, 0.025, 4, DARK);
        }
      }
    }
    const wc = C(0xf2f1ec);
    for (let i = 0; i < 4; i++)
      wall(
        'fac',
        -9 + i * 4.5,
        -4.5 + i * 4.5,
        0.1,
        3.8,
        -13,
        U[i === 1 ? 'gStore' : i === 3 ? 'gCafe' : 'uCurtain'],
        C(0xffffff),
      );
    box('paint', 0, 3.8, -16.5, 19, 1, 8, O, 'FBLRTU');
    box('fac', 0, 0, -17, 18, 3.8, 7.9, wc, 'BLR', U.sPlain);
    cobb(0, -17, 18, 8);
    frameKeep(() => {
      sub(15.5, 5.6, Math.PI / 2);
      box('paint', 0, 0, 0, 1.9, 0.8, 0.5, C(0x8c8f90));
      box('paint', 0, 0.8, 0, 1.8, 4.6, 0.4, C(0x174a7c), 'LRTU');
      wall('sign', -0.9, 0.9, 0.9, 5.3, 0.21, S.fuelTotem, C(0xffffff));
      back('sign', -0.9, 0.9, 0.9, 5.3, -0.21, S.fuelTotem, C(0xffffff));
      cobb(0, 0, 1.9, 0.6);
    });
  }
  function construction(w) {
    const n = 4;
    for (let k = 0; k < n; k++) {
      box('paint', 0, 3.6 * (k + 1), -7, w, 0.25, 13, CONC, 'FBLRTU');
      for (let x = -w / 2 + 0.4; x <= w / 2; x += (w - 0.8) / 4)
        for (const z of [-0.9, -7, -13]) box('paint', x, 3.6 * k, z, 0.35, 3.6, 0.35, CONC, 'FBLR');
    }
    for (const x of [-w * 0.3, w * 0.1])
      for (let k = 1; k < 3; k++)
        (back('fac', x, x + w * 0.2, 3.6 * k + 0.2, 3.6 * k + 3.4, -13.3, U.sBrick, C(0xffffff)),
          wall('fac', x, x + w * 0.2, 3.6 * k + 0.2, 3.6 * k + 3.4, -13.2, U.sBrick, C(0xffffff)));
    for (let i = 0; i < 4; i++)
      for (let k = 1; k < 4; k++)
        if (R() < 0.9)
          wall(
            'fac',
            -w / 2 + (i * w) / 4,
            -w / 2 + ((i + 1) * w) / 4,
            k * 3.6,
            k * 3.6 + 3.7,
            0.4 + rr(-0.08, 0.08),
            U.scaff,
            C(0xffffff),
          );
    fence(-w / 2 - 1, w / 2 + 1, 2.2, 2.4);
    cobb(0, -7, w, 13);
  }
  function tower(h) {
    const a = 1.6;
    let y = 0,
      r = a;
    const cs = [C(0xc8372c), C(0xf2f0ea)];
    for (let i = 0; i < 8; i++) {
      const y1 = y + h / 8,
        r1 = a * (1 - ((i + 1) / 8) * 0.72),
        c = cs[i & 1],
        q = [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ];
      q.forEach(([x, z], j) => {
        const [X, Z] = q[(j + 1) % 4];
        beam('paint', [x * r, y, z * r], [x * r1, y1, z * r1], 0.07, 0.06, 4, c);
        beam('paint', [x * r, y, z * r], [X * r1, y1, Z * r1], 0.035, 0.035, 3, c);
        beam('paint', [x * r1, y1, z * r1], [X * r1, y1, Z * r1], 0.03, 0.03, 3, c);
      });
      y = y1;
      r = r1;
    }
    for (let j = 0; j < 6; j++) {
      const t = (j * TAU) / 6;
      box('paint', Math.sin(t) * 0.9, h - 2.4, Math.cos(t) * 0.9, 0.3, 2, 0.25, C(0xeceae4));
    }
    cobb(0, 0, 3.6, 3.6);
  }
  function villa(w, d, n, roof, c, lite) {
    const h = n * 3.3,
      wc = C(c),
      rc = C(roof),
      e = 0.7,
      X = w / 2 + e,
      Z = d / 2 + e,
      rh = Math.min(w, d) * 0.3,
      k = Math.max(0, (d - w) / 2),
      q = Math.max(0, (w - d) / 2);
    wall('fac', -w / 2, w / 2, 0, h, d / 2, U.vFront, wc);
    back('fac', -w / 2, w / 2, 0, h, -d / 2, U.vSide, wc);
    side('fac', -w / 2, -d / 2, d / 2, 0, h, -1, U.vSide, wc);
    side('fac', w / 2, -d / 2, d / 2, 0, h, 1, U.vSide, wc);
    if (!lite) box('paint', w * 0.2, h * 0.5, d / 2 + 0.5, w * 0.5, 0.15, 1, C(0xf1ede2), 'FLRTU');
    const T = U.tile;
    quad('fac', [-X, h, Z], [X, h, Z], [q, h + rh, k], [-q, h + rh, k], T, rc);
    quad('fac', [X, h, -Z], [-X, h, -Z], [-q, h + rh, -k], [q, h + rh, -k], T, rc);
    quad('fac', [X, h, Z], [X, h, -Z], [q, h + rh, -k], [q, h + rh, k], T, rc);
    quad('fac', [-X, h, -Z], [-X, h, Z], [-q, h + rh, k], [-q, h + rh, -k], T, rc);
    if (!lite) under('paint', -X, X, -Z, Z, h, C(0xd8d2c4));
  }
  function house(w, d, n = 1) {
    villa(w, d, n, pick([0xa04a34, 0xb2583c, 0x8c3f36, 0x7d5140]), pick(WALLS));
    sheet(-w * 0.45, w * 0.45, 2.9, d / 2, 2.4, d / 2 + 2.4, C(pick(ROOF)));
    for (const x of [-w * 0.43, w * 0.43]) box('paint', x, 0, d / 2 + 2.3, 0.08, 2.4, 0.08, DARK, 'FBLR');
    cobb(0, 0, w, d);
  }

  const GREY = C(0x8f979c),
    LAMP = C(0xf5f3ea);
  const RAIL = C(0x9ba2a6);
  const occ = [],
    mark = (x, z, r) => occ.push([x, z, r]); // reserved circles for the back rows
  const poles = [],
    lamps = [],
    PC = C(0xaaa69c),
    E0 = 5.25;
  const wire = (a, b, sag, n = 9) => {
    const l = chunks[F.ch].line;
    for (let i = 0; i < n; i++)
      for (const t of [i / n, (i + 1) / n])
        l.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t);
  };
  // ---- generic pieces for the other stretches ----
  // Fill one side of a road with shops, sheds, markets and plots between s0 and s1. fixed: [{ s, len, set, fn }] landmarks placed at s with their front `set` metres from the carriageway edge.
  function row(
    P,
    s0,
    s1,
    { mix = [0.07, 0.17, 0.3, 0.95], fixed = [], half = E0, low = false, setback = [8.5, 12] } = {},
  ) {
    const fx = [...fixed].sort((a, b) => a.s - b.s);
    let s = s0,
      fi = 0,
      prev = '';
    while (s < s1) {
      const nf = fx[fi],
        lim = nf ? nf.s - nf.len / 2 : s1,
        room = lim - s;
      if (room < 7) {
        if (!nf) break;
        if (nf.fn) {
          front(P, nf.s, half + (nf.set ?? 11));
          nf.fn();
        }
        s = nf.s + nf.len / 2 + 2;
        fi++;
        continue;
      }
      let k = R(),
        set = rr(...setback),
        len,
        fn;
      if (k < mix[0] && prev === 'plot') k = mix[2] + 0.02;
      if (k < mix[0]) {
        len = rr(18, 30);
        fn = plot;
        prev = 'plot';
      } else if (k < mix[1]) {
        len = rr(12, 20);
        fn = shed;
        prev = 'shed';
      } else if (k < mix[2]) {
        len = rr(12, 24);
        fn = market;
        prev = 'mk';
      } else if (k < mix[3]) {
        len = (3 + ((R() * 8) | 0)) * 4.5 + 0.4;
        fn = 'run';
        prev = 'run';
      } else {
        len = rr(5, 8);
        fn = null;
        prev = '';
      }
      if (len > room) {
        len = room;
        if (len < 12 && fn) fn = plot;
      }
      if (fn) {
        front(P, s + len / 2, half + set);
        fn === 'run' ? run(Math.max(1, Math.floor(len / 4.55)), { low: low || R() < 0.12 }) : fn(len);
      }
      s += len + (R() < 0.35 ? rr(1.5, 5) : 0.5);
    }
  }
  // Power poles with sagging cable bundles. skip(s) returns true where no pole may stand.
  function powerLine(P, s0, s1, off = 9.3, { step = 40, skip } = {}) {
    let prev = null,
      i = 0;
    for (let s = s0; s < s1; s += step, i++) {
      if (skip?.(s)) {
        prev = null;
        continue;
      }
      const a = P.at(s, off);
      frame(a.x, a.z, a.heading, chAt(a.x, a.z));
      beam('paint', [0, 0, 0], [0, 9, 0], 0.19, 0.12, 6, PC);
      for (const y of [8.6, 7.9]) box('paint', 0, y, 0, 1.9, 0.11, 0.11, C(0x77736b), 'FBLRTU');
      for (const x of [-0.8, 0, 0.8]) cyl(x, 8.71, 0, 0.045, 0.06, 0.16, 6, C(0x8c5a3c));
      if (i % 5 === 2) {
        box('paint', 0.55, 6.4, 0, 0.62, 0.95, 0.5, GREY);
        box('paint', -0.5, 1.5, 0.2, 0.4, 0.6, 0.22, C(0xcfd2d0));
      }
      ccir(0, 0, 0.28);
      poles.push([a.x, a.z]);
      const p = [
        [-0.8, 8.8],
        [0, 8.8],
        [0.8, 8.8],
        [-0.35, 7.1],
        [-0.1, 6.95],
        [0.12, 7.05],
        [0.3, 6.8],
        [0.05, 6.6],
        [-0.25, 6.7],
        [0.2, 6.45],
      ].map(([x, y]) => W(x, y, 0));
      if (prev) p.forEach((q, k) => wire(prev[k], q, k < 3 ? 0.5 : 0.7 + ((k * 37) % 11) / 14));
      prev = p;
    }
  }
  // Median street lights with double arms, `off` metres right of path P
  function lights(P, s0, s1, off, { step = 38, arms = 2, skip, h = 9.4, solid = true } = {}) {
    for (let s = s0; s < s1; s += step) {
      if (skip?.(s)) continue;
      const a = P.at(s, off),
        y0 = L.elev(a.x, a.z);
      frame(a.x, a.z, a.heading, chAt(a.x, a.z), y0);
      cyl(0, 0, 0, 0.22, 0.2, 0.45, 10, C(0x9a978f));
      cyl(0, 0.4, 0, 0.12, 0.07, h - 0.4, 8, GREY);
      for (const k of arms === 2 ? [-1, 1] : [arms]) {
        beam('paint', [0, h - 0.15, 0], [k * 2.1, h + 0.45, 0], 0.05, 0.035, 6, GREY);
        box('paint', k * 2.35, h + 0.38, 0, 0.75, 0.11, 0.26, C(0xc9cdd0), 'FBLRTU');
      }
      if (solid) ccir(0, 0, 0.26);
    }
  }
  // Raised kerb line following P at offset `off`, painted yellow-black where paint(s) is true
  function kerb(P, s0, s1, off, { w = 0.3, h = 0.2, paint, collide = false, step = 6 } = {}) {
    for (let s = s0; s < s1 - 0.05;) {
      const p = paint?.(s),
        e = Math.min(s1, s + (p ? 1 : step)),
        a = P.at(s, off),
        b = P.at(e, off),
        l = Math.hypot(b.x - a.x, b.z - a.z);
      frame(
        (a.x + b.x) / 2,
        (a.z + b.z) / 2,
        Math.atan2(b.x - a.x, b.z - a.z),
        chAt(a.x, a.z),
        L.elev((a.x + b.x) / 2, (a.z + b.z) / 2),
      );
      box(
        'paint',
        0,
        -0.05,
        0,
        w,
        h + 0.05,
        l + 0.04,
        p ? (Math.floor(s) & 1 ? C(0xe8b51f) : C(0x1d1d1e)) : C(0xb4b0a6),
        'FBLRT',
      );
      if (collide) cobb(0, 0, w, l);
      s = e;
    }
  }
  if (seg) {
    const api = {
      L,
      THREE,
      R,
      TR,
      rr,
      pick,
      C,
      NB,
      SB,
      M,
      U,
      S,
      chunks,
      colliders,
      lamps,
      group: new THREE.Group(),
      extra: [],
      getF: () => F,
      setF: f => {
        F = f;
      },
      frame,
      front,
      along,
      sub,
      frameKeep,
      fine,
      lathe,
      blob,
      torus,
      tube,
      pad,
      mould,
      grid,
      sub4,
      dim,
      W,
      buf,
      wquad,
      quad,
      wall,
      side,
      flat,
      under,
      back,
      box,
      beam,
      cyl,
      cone,
      muv,
      cobb,
      ccir,
      wire,
      row,
      powerLine,
      lights,
      kerb,
      signal,
      billboard,
      board,
      overhead,
      diamond,
      tank,
      sheet,
      awning,
      shopSign,
      blade,
      shophouse,
      run,
      scooter,
      chair,
      table,
      umbrella,
      stall,
      cart,
      crates,
      sacks,
      clutter,
      fence,
      heap,
      plot,
      hut,
      gable,
      mound,
      crate,
      stool,
      tyre,
      jug,
      gasBottle,
      drum,
      jerry,
      bucket,
      plant,
      spirit,
      pot,
      rack,
      clothesRail,
      aboard,
      acUnit,
      dish,
      antenna,
      washing,
      railing,
      shopRoom,
      shopGoods,
      lampArm,
      wheel,
      warehouse,
      market,
      shed,
      block,
      petrol,
      construction,
      tower,
      villa,
      house,
      GREY,
      CONC,
      STEEL,
      DARK,
      WALLS,
      ACC,
      ROOF,
      E0,
    };
    await seg.content(api);
    const out = finish();
    out.group.name = seg.name;
    for (const c of api.group.children.slice()) out.group.add(c);
    if (api.update) {
      const u = out.update;
      out.update = (dt, t, p) => {
        u(dt, t, p);
        api.update(dt, t, p);
      };
    }
    return out;
  }

  // ---------------------------------------------------------------- road furniture
  const uS = NB.nearest(L.UTURN[0][0], -L.UTURN[0][1]).s,
    uA = NB.nearest(245.4, -42.5).s,
    uB = NB.nearest(242, -59).s,
    bA = NB.nearest(270, 132).s,
    bB = NB.nearest(269, 95).s; // U-turn, bridge range on NB
  const sbN = (s, off) => {
    const p = NB.at(s, -7.4),
      q = SB.nearest(p.x, p.z);
    return SB.at(q.s, off);
  };
  const onBridge = s => s > bA && s < bB;
  {
    // median: two kerbs, planted soil between, painted ends
    const stops = [0];
    const add = s => {
      if (s - stops[stops.length - 1] > 0.05) stops.push(s);
    };
    for (let s = 0; s < NB.length;) {
      const near = Math.min(Math.abs(s - uB), Math.abs(s - uA), Math.abs(s - 365), Math.abs(s - 2287));
      s += near < 26 ? 1 : 9;
      for (const e of [uA, uB, bA, bB]) if (s > e && stops[stops.length - 1] < e - 0.05) add(e);
      add(Math.min(s, NB.length));
    }
    const Y = C(0xf0b81c),
      K1 = C(0x26272a),
      GR = C(0x6f8a45),
      KB = C(0xc2beb4),
      h = 0.2;
    let last = null;
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i],
        b = stops[i + 1],
        m = (a + b) / 2;
      if (m > uA && m < uB) {
        last = null;
        continue;
      }
      const p = NB.at(a, -7.4),
        q = NB.at(b, -7.4);
      F = { x: 0, y: 0, z: 0, rot: 0, c: 1, s: 0, ch: chAt(p.x, p.z) };
      const G = buf('paint'),
        k = b - a < 1.2 ? (Math.floor(a + 0.5) & 1 ? Y : K1) : KB;
      const P = (s, f, y) => {
        const t = f < 2 ? NB.at(s, f ? -5.58 : -5.27) : sbN(s, f === 2 ? -5.58 : -5.27);
        return [t.x, y, t.z];
      };
      const uv = [0, 0, (b - a) / 3, 0.1];
      wquad(G, P(a, 0, 0), P(b, 0, 0), P(b, 0, h), P(a, 0, h), uv, k);
      wquad(G, P(a, 0, h), P(b, 0, h), P(b, 1, h), P(a, 1, h), uv, k);
      wquad(G, P(b, 3, 0), P(a, 3, 0), P(a, 3, h), P(b, 3, h), uv, k);
      wquad(G, P(b, 3, h), P(a, 3, h), P(a, 2, h), P(b, 2, h), uv, k);
      const br = onBridge(m);
      wquad(
        br ? G : buf('soil'),
        P(a, 1, br ? h : 0.16),
        P(b, 1, br ? h : 0.16),
        P(b, 2, br ? h : 0.16),
        P(a, 2, br ? h : 0.16),
        [a / 7, 0, b / 7, 0.6],
        br ? CONC : GR,
      );
      if (Math.abs(b - uB) < 0.06 || Math.abs(a - uA) < 0.06) {
        const s = Math.abs(b - uB) < 0.06 ? b : a,
          f = s === b;
        const A = P(s, 0, 0),
          B2 = P(s, 3, 0),
          A1 = P(s, 0, h),
          B1 = P(s, 3, h);
        f ? wquad(G, A, B2, B1, A1, uv, Y) : wquad(G, B2, A, A1, B1, uv, Y);
      }
      if (!last) last = a;
      if (b - last > 17 || Math.abs(b - uB) < 0.06 || i === stops.length - 2) {
        const A = NB.at(last, -5.25),
          B3 = NB.at(b, -5.25),
          A2 = sbN(last, -5.25),
          B4 = sbN(b, -5.25),
          sx = (A.x + A2.x) / 2,
          sz = (A.z + A2.z) / 2,
          ex = (B3.x + B4.x) / 2,
          ez = (B3.z + B4.z) / 2;
        colliders.push({
          type: 'obb',
          x: (sx + ex) / 2,
          z: (sz + ez) / 2,
          hw: (Math.hypot(A.x - A2.x, A.z - A2.z) + Math.hypot(B3.x - B4.x, B3.z - B4.z)) / 4 - 0.3,
          hd: Math.hypot(ex - sx, ez - sz) / 2,
          rot: Math.atan2(ex - sx, ez - sz),
        });
        last = b;
      }
    }
  }
  const mid = s => {
    const p = NB.at(s, -5.25),
      q = sbN(s, -5.25),
      c = frame((p.x + q.x) / 2, (p.z + q.z) / 2, p.heading + Math.PI, 0);
    c.ch = chAt(c.x, c.z);
    return c;
  }; // +z faces northbound drivers, +x is the southbound side... mirrored below
  for (let s = 20, i = 0; s < NB.length; s += 38, i++) {
    if (s > uA - 3 && s < uB + 3) continue;
    mid(s);
    const single = i % 7 === 3;
    cyl(0, 0.1, 0, 0.24, 0.2, 0.5, 8, C(0x9a978f));
    cyl(0, 0.5, 0, 0.13, 0.07, 9.3, 7, GREY, false);
    for (const k of single ? [1] : [-1, 1]) {
      beam('paint', [0, 9.7, 0], [k * 1.2, 10.35, 0], 0.055, 0.05, 5, GREY);
      beam('paint', [k * 1.2, 10.35, 0], [k * 2.3, 10.5, 0], 0.05, 0.045, 5, GREY);
      box('paint', k * 2.7, 10.42, 0, 0.95, 0.12, 0.3, GREY, 'FBLRT');
      box('paint', k * 2.7, 10.38, 0, 0.8, 0.05, 0.24, LAMP, 'FBLRU');
    }
  }
  // bridge parapets
  for (const [P, off, a, b] of [
    [NB, 5.85, bA - 3, bB + 3],
    [SB, 5.85, 0, 0],
    [NB, -5.95, bA, bB],
    [SB, -5.95, 1, 1],
  ]) {
    let s0 = a,
      s1 = b;
    if (P === SB) {
      const p = NB.at(b ? bB : bB + 3, 0),
        q = NB.at(b ? bA : bA - 3, 0);
      s0 = SB.nearest(p.x, p.z).s;
      s1 = SB.nearest(q.x, q.z).s;
    }
    const n = Math.round((s1 - s0) / 2.4),
      st = (s1 - s0) / n,
      h = off > 0 ? 1.05 : 0.8,
      c = C(0xcbc6b8);
    for (let i = 0; i <= n; i++) {
      along(P, s0 + i * st, off);
      box('paint', 0, 0, 0, i % n ? 0.24 : 0.5, h + (i % n ? 0 : 0.25), i % n ? 0.28 : 0.5, c);
      if (i < n) {
        const m = P.at(s0 + (i + 0.5) * st, off);
        frame(m.x, m.z, m.heading, F.ch);
        box('paint', 0, 0.1, 0, 0.34, 0.22, st, c, 'LRT');
        for (const y of [h - 0.22, h - 0.52]) box('paint', 0, y, 0, 0.16, 0.16, st, c, 'LRTU');
      }
    }
    const m = P.at((s0 + s1) / 2, off);
    frame(m.x, m.z, m.heading, 0);
    cobb(0, 0, 0.4, s1 - s0 + 0.4);
  }
  // power poles and cables
  const lnS = SB.nearest(247, 47.5).s; // lane mouth on SB
  for (const P of [NB, SB]) {
    let prev = null,
      i = 0;
    for (let s = 14; s < P.length - 5; s += 40, i++) {
      let q = s;
      if (P === SB && Math.abs(q - lnS) < 9) q = lnS - 9;
      const wp = P.at(q, 9.3),
        east = P === NB;
      if (east ? q > bA - 6 && q < bB + 6 : wp.z > 92 && wp.z < 138) {
        q += east ? (q < (bA + bB) / 2 ? bA - 8 - q : bB + 8 - q) : 0;
        if (!east && wp.z > 92) q += wp.z < 115 ? -(wp.z - 88) : 142 - wp.z;
      }
      const a = P.at(q, 9.3),
        f = frame(a.x, a.z, a.heading, chAt(a.x, a.z));
      beam('paint', [0, 0, 0], [0, 10, 0], 0.21, 0.12, 4, PC);
      box('paint', 0, 9.3, 0, 2.3, 0.12, 0.12, C(0x77736b), 'FBLRTU');
      box('paint', 0, 8.3, 0, 1.7, 0.1, 0.1, C(0x77736b), 'FBLRTU');
      box('paint', 0, 6.05, 0, 0.5, 0.5, 0.34, C(0x4a4d50));
      ccir(0, 0, 0.3);
      const top = [-1.05, 0, 1.05].map(x => {
        cyl(x, 9.42, 0, 0.06, 0.05, 0.24, 5, C(0x6d3b28), false);
        return W(x, 9.66, 0);
      });
      if (i % 5 === 2) {
        box('paint', 0.55, 6.9, 0, 0.8, 1.15, 0.7, C(0x8d9a93), 'FBLRTU');
        for (const z of [-0.2, 0.2]) cyl(0.55, 8.05, z, 0.05, 0.04, 0.3, 5, C(0x7a3d28));
        box('paint', -0.32, 1.5, 0, 0.3, 0.7, 0.45, C(0xb9bec0), 'FBLRTU');
      }
      if (i % 6 === 4)
        for (let k = 0; k < 2; k++)
          for (const e of [0, 1]) {
            const N = 9,
              r = 0.34;
            for (let j = 0; j < N; j++) {
              const t = (j / N) * TAU,
                u = ((j + 1) / N) * TAU;
              const p = W(0.16 + k * 0.05, 5.4 + Math.cos(t) * r * (1 - e * 0.2), Math.sin(t) * r * (1 - e * 0.2)),
                v = W(0.16 + k * 0.05, 5.4 + Math.cos(u) * r * (1 - e * 0.2), Math.sin(u) * r * (1 - e * 0.2));
              chunks[F.ch].line.push(...p, ...v);
            }
          }
      const pts = [...top, W(-0.75, 8.44, 0), W(0, 8.44, 0), W(0.75, 8.44, 0)];
      for (let k = 0; k < 7; k++) pts.push(W(((k % 3) - 1) * 0.16, 5.75 + k * 0.1, 0));
      if (prev && Math.hypot(prev.x - a.x, prev.z - a.z) < 62) {
        const cur = F;
        F = { ...F, ch: prev.ch };
        pts.forEach((p, k) => wire(prev.pts[k], p, k < 3 ? 0.45 : k < 6 ? 0.7 : 0.75 + ((k * 7) % 5) * 0.17));
        F = { x: 0, y: 0, z: 0, rot: 0, c: 1, s: 0, ch: prev.ch };
        for (const [k, sg, r] of [[6, 1, 0.04]]) {
          const A = prev.pts[k],
            B = pts[k];
          let o = A;
          for (let j = 1; j <= 5; j++) {
            const t = j / 5,
              n = [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sg * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t];
            beam('paint', o, n, r, r, 3, C(0x18191b));
            o = n;
          }
        }
        F = cur;
      }
      poles.push([a.x, a.z, W(0, 5.9, 0)]);
      prev = { x: a.x, z: a.z, ch: f.ch, pts };
    }
  }
  // signs
  function board(P, s, id, w, h, y = 2.6, off = 6.9) {
    along(P, s, off + w / 2 - 0.9);
    for (const x of [-w * 0.3, w * 0.3]) {
      cyl(x, 0, -0.12, 0.07, 0.07, y + h * 0.9, 6, RAIL, false);
      ccir(x, -0.12, 0.15);
    }
    wall('sign', -w / 2, w / 2, y, y + h, 0.03, S[id], C(0xffffff));
    back('paint', -w / 2, w / 2, y, y + h, -0.03, 0, C(0x8a9094));
    box('paint', 0, y, 0, w, h, 0.06, C(0xe8eaea), 'LRTU');
  }
  function overhead(P, s, id, w, h) {
    along(P, s, 6.6);
    cyl(0, 0, 0, 0.17, 0.12, 7.6, 8, RAIL);
    ccir(0, 0, 0.3);
    beam('paint', [0, 7.3, 0], [-w - 1, 7.3, 0], 0.1, 0.07, 6, RAIL);
    beam('paint', [0, 6.2, 0], [-w - 0.8, 6.2, 0], 0.08, 0.06, 6, RAIL);
    wall('sign', -w - 0.9, -0.9, 5.5, 5.5 + h, 0.16, S[id], C(0xffffff));
    back('paint', -w - 0.9, -0.9, 5.5, 5.5 + h, 0.1, 0, C(0x8a9094));
    box('paint', -w / 2 - 0.9, 5.5, 0.13, w, h, 0.05, C(0xffffff), 'LRTU');
  }
  function diamond(P, s, id) {
    along(P, s, 6.6);
    cyl(0, 0, -0.05, 0.045, 0.045, 3.2, 6, RAIL, false);
    ccir(0, 0, 0.12);
    const r = 0.62,
      y = 2.8,
      u = S[id];
    quad('sign', [0, y - r, 0.02], [r, y, 0.02], [0, y + r, 0.02], [-r, y, 0.02], u, C(0xffffff));
    quad('paint', [0, y - r, -0.01], [-r, y, -0.01], [0, y + r, -0.01], [r, y, -0.01], [0, 0, 0.3, 0.3], RAIL);
  }
  // `along` frames: local +x is the driver's right-hand side seen from the front, so negative x reaches over the road
  overhead(NB, 470, 'dirA', 4.4, 2.2);
  overhead(NB, 1880, 'dirA', 4.4, 2.2);
  overhead(SB, 1010, 'dirB', 4.4, 2.2);
  overhead(SB, 2350, 'dirB', 4.4, 2.2);
  overhead(NB, bA - 8, 'cadtU', 5, 2.5);
  board(NB, uS - 45, 'cadtU', 3.4, 1.7);
  board(SB, lnS - 14, 'cadtR', 3.8, 1.9, 2.5);
  board(SB, lnS - 110, 'cadtR', 3.8, 1.9, 2.8);
  for (const [P, s, id] of [
    [NB, 300, 'wPed'],
    [NB, 820, 'wT'],
    [NB, 1420, 'wPed'],
    [NB, 2090, 'wT'],
    [NB, uS - 90, 'wU'],
    [SB, 300, 'wPed'],
    [SB, lnS - 60, 'wT'],
    [SB, 1450, 'wT'],
    [SB, 2050, 'wPed'],
  ])
    diamond(P, s, id);
  for (const s of [640, 1640, 2620]) {
    along(NB, s, 6.4);
    box('paint', 0, 0, 0, 0.5, 0.75, 0.2, C(0xf0ede4));
    wall('sign', -0.24, 0.24, 0.12, 0.74, 0.105, S.km, C(0xffffff));
  }
  function signal(P, s, off, arm) {
    along(P, s, off);
    const k = C(0x23262a),
      head = (x, y) => {
        box('paint', x, y, 0.05, 0.36, 1.05, 0.26, k);
        [0x4a1512, 0x4d3a10, 0x0c3a20].forEach((c, i) => {
          const yy = y + 0.86 - i * 0.33;
          lamps.push({ i, x: F.x + x * F.c + 0.215 * F.s, y: yy, z: F.z - x * F.s + 0.215 * F.c, rot: F.rot });
          beam('paint', [x, yy, 0.17], [x, yy, 0.2], 0.125, 0.125, 10, C(c, 1), true);
          box('paint', x, yy + 0.13, 0.27, 0.3, 0.03, 0.2, k, 'FLRTU');
        });
      };
    box('paint', 0, 0, 0, 0.5, 0.25, 0.5, CONC);
    cyl(0, 0, 0, 0.13, 0.09, arm ? 6.6 : 3.8, 8, GREY);
    ccir(0, 0, 0.3);
    head(0, arm ? 2.9 : 2.75);
    if (arm) {
      beam('paint', [0, 6.3, 0], [-arm, 6.5, 0], 0.08, 0.05, 6, GREY);
      head(-arm + 0.3, 5.55);
      head(-arm * 0.5, 5.5);
    }
  }
  {
    const a = SB.nearest(300, 383),
      b = NB.nearest(1031, 2168);
    signal(SB, a.s, a.d * 1, 5);
    signal(NB, NB.nearest(300, 383).s - 1, 6.7, 5);
    signal(NB, b.s, -7.3, 0);
    signal(NB, b.s, 6.7, 5);
    const c = SB.nearest(1031, 2168);
    signal(SB, c.s, 6.7, 5);
  }
  function billboard(P, s, off, id, w, h, y) {
    along(P, s, off);
    cyl(0, 0, 0, 0.32, 0.28, y, 10, GREY);
    box('paint', 0, 0, 0, 1.2, 0.3, 1.2, CONC);
    ccir(0, 0, 0.6);
    box('paint', 0, y, 0, w + 0.3, h + 0.3, 0.5, C(0x4a4f54), 'FBLRTU');
    wall('sign', -w / 2, w / 2, y + 0.15, y + h + 0.15, 0.27, S[id], C(0xffffff));
    back(
      'sign',
      -w / 2,
      w / 2,
      y + 0.15,
      y + h + 0.15,
      -0.27,
      S[id === 'bb0' ? 'bb1' : id === 'bb2' ? 'bb3' : 'bb0'],
      C(0xffffff),
    );
  }

  // ---------------------------------------------------------------- plots along NR6
  const sbOf = s => {
    const p = NB.at(s, -7.4);
    return SB.nearest(p.x, p.z).s;
  };
  const fixed = [
    [
      'E',
      545,
      34,
      13,
      () =>
        block(30, 16, 5, {
          wall: 0xf6f5f1,
          trim: 0xffffff,
          acc: 0xb9c4ca,
          cell: 'bApt',
          ground: 'gShutA',
          balc: 1,
          alt: 1,
          rail: 'rBars',
        }),
    ],
    ['E', 770, 38, 11, petrol],
    [
      'W',
      660,
      34,
      14,
      () =>
        block(28, 16, 5, {
          wall: 0xf0dfba,
          trim: 0xf8f2e2,
          acc: 0x8c5a33,
          cell: 'bHotel',
          ground: 'uCurtain',
          balc: 1,
          rail: 'rGold',
          sign: 'hotel',
        }),
    ],
    ['W', 450, 26, 12, () => construction(20)],
    [
      'E',
      1700,
      52,
      15,
      () =>
        block(46, 12, 3, {
          wall: 0xf3e3b4,
          trim: 0xfaf6ea,
          acc: 0x2f6a8f,
          cell: 'bSchool',
          ground: 'bSchool',
          pitched: 1,
          sign: 'school',
        }),
    ],
    [
      'W',
      1330,
      30,
      13,
      () => block(26, 15, 5, { wall: 0xe6e8e8, trim: 0xf6f6f4, acc: 0x9d3f33, cell: 'bOffice', ground: 'gPhone' }),
    ],
    ['E', 1180, 24, 12, () => construction(18)],
    [
      'E',
      2440,
      32,
      14,
      () =>
        block(28, 14, 4, {
          wall: 0xf4f2ec,
          trim: 0xe3ded0,
          acc: 0x5b7f98,
          cell: 'bApt',
          ground: 'gShutB',
          balc: 1,
          rail: 'rBars',
        }),
    ],
    [
      'E',
      2905,
      30,
      14,
      () => block(24, 14, 4, { wall: 0xf7f0de, trim: 0xffffff, acc: 0xa85b3a, cell: 'bOffice', ground: 'gStore' }),
    ],
  ];
  for (const sd of ['E', 'W']) {
    const P = sd === 'E' ? NB : SB,
      end = P.length - 8;
    const fx = fixed
      .filter(f => f[0] === sd)
      .map(f => ({ s: sd === 'E' ? f[1] : sbOf(f[1]), len: f[2], set: f[3], fn: f[4] }));
    if (sd === 'E') fx.push({ s: (bA + bB) / 2, len: bB - bA + 22, set: 14 });
    else fx.push({ s: lnS + 28, len: 104, set: 14 }); // ditch, lane mouth
    fx.sort((a, b) => a.s - b.s);
    let s = 8,
      fi = 0,
      prevK = '';
    while (s < end) {
      const nf = fx[fi],
        lim = nf ? nf.s - nf.len / 2 : end,
        room = lim - s;
      if (room < 7) {
        if (!nf) break;
        front(P, nf.s, E0 + nf.set);
        if (nf.fn) {
          nf.fn();
          mark(F.x, F.z, 34);
        }
        s = nf.s + nf.len / 2 + 2;
        fi++;
        continue;
      }
      const pn = P.at(s),
        north = -pn.z,
        campus = sd === 'W' && north > -470,
        nearE = sd === 'E' && north > -470;
      let k = R(),
        set = rr(9, 12.5),
        len,
        fn;
      const T = campus ? [0.46, 0.64, 0.76, 0.9] : nearE ? [0.2, 0.34, 0.5, 0.92] : [0.09, 0.17, 0.29, 0.95]; // plot, shed, market, run, side street
      if (k < T[0] && !campus && prevK === 'plot') k = T[2] + 0.02;
      if (k < T[0]) {
        len = rr(18, campus ? 46 : 30);
        fn = plot;
        prevK = 'plot';
      } else if (k < T[1]) {
        len = rr(12, 20);
        fn = shed;
        prevK = 'shed';
      } else if (k < T[2]) {
        len = rr(12, 24);
        fn = market;
        set = rr(9, 10);
        prevK = 'mk';
      } else if (k < T[3]) {
        const n = campus ? 2 + ((R() * 3) | 0) : 3 + ((R() * 9) | 0);
        len = n * 4.5 + 0.4;
        fn = 'run';
        prevK = 'run';
      } else {
        len = rr(5, 8);
        fn = null;
        prevK = '';
      }
      if (len > room) {
        len = room;
        if (fn === 'run' && len < 9.5) fn = plot;
        if (len < 12 && fn && fn !== 'run') fn = l => plot(l);
      }
      if (fn) {
        front(P, s + len / 2, E0 + set);
        if (fn === 'run') run(Math.max(1, Math.floor(len / 4.55)), { low: campus || (nearE && R() < 0.5) });
        else fn(len);
      } else {
        front(P, s + len / 2, E0);
        flat('soil', -len / 2 + 0.6, len / 2 - 0.6, -60, -0.35, 0.075, 0, C(0xb5aea0));
      }
      s += len + (R() < 0.35 ? rr(1.5, 5) : 0.5);
    }
  }
  // billboards
  for (const [P, s, off, id, w, h, y] of [
    [SB, 2620, 10.8, 'bb0', 3.6, 4.8, 3.2],
    [NB, 700, 11.5, 'bb1', 3.6, 4.8, 3.4],
    [NB, 1015, 11.5, 'bb2', 9, 4.5, 6.5],
    [SB, 1700, 11.5, 'bb3', 9, 4.5, 6.5],
    [NB, 1560, 11.5, 'bb0', 3.6, 4.8, 3.4],
    [NB, 2215, 11.5, 'bb3', 8, 4, 6],
    [SB, 760, 11.5, 'bb2', 9, 4.5, 6.5],
    [NB, 1990, 11.5, 'bb1', 3.6, 4.8, 3.4],
    [SB, 250, 11.5, 'bb0', 3.6, 4.8, 3.4],
  ])
    billboard(P, s, off, id, w, h, y);
  // vertical shop boards on the verge
  for (const P of [NB, SB])
    for (let s = 40; s < P.length - 20; s += rr(26, 60)) {
      const p = P.at(s, 11);
      if ((p.z > 85 && p.z < 142) || (P === SB && (Math.abs(s - lnS) < 24 || (-p.z > -300 && R() < 0.6)))) continue;
      along(P, s, rr(10.6, 11.6));
      const h = rr(2.2, 3.2),
        w = h / 2,
        y = rr(1.6, 2.8),
        u = S['v' + ((R() * 10) | 0)];
      cyl(0, 0, 0, 0.06, 0.06, y, 6, RAIL, false);
      wall('sign', -w / 2, w / 2, y, y + h, 0.09, u, C(0xffffff));
      back('sign', -w / 2, w / 2, y, y + h, -0.09, u, C(0xffffff));
      box('paint', 0, y, 0, w, h, 0.17, C(0x9a9d9e), 'LRTU');
      ccir(0, 0, 0.2);
    }

  // ---------------------------------------------------------------- lane (runs west; right-hand side is north)
  {
    const lane = (s, off) => front(LN, s, off, LANE_CH),
      low = (s0, s1, off, h, c) => {
        for (let s = s0; s < s1 - 0.1; s += 12) {
          const e = Math.min(s1, s + 12),
            a = LN.at(s, off),
            b = LN.at(e, off),
            l = Math.hypot(b.x - a.x, b.z - a.z);
          frame((a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(b.x - a.x, b.z - a.z), LANE_CH);
          box('paint', 0, 0, 0, 0.2, h, l, c, 'LRT');
          box('paint', 0, h, 0, 0.32, 0.1, l + 0.1, C(0xd8d2c4), 'LRTU');
          box('paint', 0, 0, -l / 2, 0.34, h + 0.25, 0.34, C(0xd8d2c4));
          cobb(0, 0, 0.25, l);
        }
      };
    // north side, NR6 to campus (campus wall ends near s = 178)
    low(20, 52, 5.4, 1.5, C(0xcfc8b6));
    let s = 62;
    for (const [w, d, rf, h] of [
      [20, 9, 0x6d6a66, 3.4],
      [15, 10, 0xd9d6cc, 3.8],
      [17, 9, 0x9aa1a6, 3.5],
    ]) {
      lane(s + w / 2, 6.8 + d / 2 + 0.4);
      warehouse(w - 0.4, d, h, { roof: rf });
      s += w + 0.4;
    }
    low(s + 2, 168, 5.6, 1.3, C(0xc4bfb2));
    lane(150, 34);
    frameKeep(() => {
      sub(0, 0, Math.PI / 2);
      warehouse(38, 13, 4.6, { roof: 0x8f9ba6, wall: 0xc6ccd0 });
    });
    lane(38, 26);
    warehouse(24, 20, 5.2, { roof: 0xc9c8c0, sign: 1 });
    // south side
    lane(48, -26);
    warehouse(44, 22, 6.5, { roof: 0x6f84a0, wall: 0xb9c6d2, sky: 1, sign: 1 });
    low(20, 66, -5.6, 1.1, C(0xc9c2b1));
    lane(94, -7.4);
    fence(-20, 20, 0, 2);
    flat('soil', -20, 20, -26, 0, 0.065, 0, C(0xd8d3c8));
    lane(100, -22);
    heap(0, 0, 4, 1.8, C(0xd5d0c4));
    lane(108, -34);
    frameKeep(() => {
      sub(0, 0, Math.PI / 2);
      warehouse(30, 10, 4.6, { roof: 0x5f789a });
    });
    lane(131, -7.6);
    run(2, { low: 1, tight: 1 });
    lane(146, -13.5);
    house(9, 11, 2);
    lane(158, -13);
    house(8.5, 10, 1);
    lane(174, -7.6);
    shophouse(-4.4, 8.8, {
      wall: 0xf4e6c8,
      acc: 0x7a4a2b,
      trim: 0x5a3b25,
      n: 0,
      style: 0,
      up: 'uSlide',
      rail: 'rBars',
      proj: 1,
      gf: 3.8,
      par: 0.8,
      sh: 1,
      depth: 10,
      sign: 0,
      sl: 1,
      sr: 1,
    });
    cobb(0, -5, 8.8, 10);
    for (const x of [-3, 0, 3]) (umbrella(x, 2.4, 1.3, 2.2), table(x, 2.6));
    lane(188, -14);
    house(9, 12, 2);
    lane(200, -13);
    warehouse(11, 11, 3.8, { roof: 0x9aa7b0 });
    lane(214, -10);
    hut(9, 7);
    cobb(0, 0, 9, 7);
    lane(226, -7.4);
    fence(-6, 6, 0, 1.9);
    lane(258, -7.8);
    run(1, { low: 1, tight: 1 });
    for (const x of [-5, 5]) (umbrella(x, 3, 1.4, 2.2), table(x, 3));
    lane(276, -14);
    frameKeep(() => {
      sub(0, -12, Math.PI / 2);
      warehouse(30, 11, 4.2, { roof: 0xb08c62 });
    });
    low(290, 392, -5.6, 1.6, C(0xd9d3c4));
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 15; i++) {
        const f = lane(345, -17 - k * 26);
        sub(-42 + i * 6, 0, k % 2 ? Math.PI : 0);
        villa(5.9, 12, 2, 0xa8402f, i % 5 ? 0xf0e6d2 : 0xe6dcc6);
        F = f;
        if (!i) cobb(0, 0, 90, 12);
      }
    low(400, 640, -5.8, 1.2, C(0xc6c0b2));
    for (let q = 415; q < 690; q += rr(17, 28)) {
      lane(q, -rr(14, 20));
      R() < 0.6 ? house(rr(7, 10), rr(8, 12), R() < 0.5 ? 1 : 2) : warehouse(rr(9, 14), rr(9, 14), 3.8);
    }
    // lane poles, north side past the campus and south side before it
    let prev = null;
    for (let q = 22; q < 700; q += 38) {
      const off = q < 330 ? -4.9 : 4.9,
        a = LN.at(q, off);
      frame(a.x, a.z, a.heading, LANE_CH);
      beam('paint', [0, 0, 0], [0, 7.5, 0], 0.16, 0.1, 4, PC);
      box('paint', 0, 7, 0, 1.3, 0.1, 0.1, C(0x77736b), 'FBLRTU');
      ccir(0, 0, 0.25);
      const p = [
        W(-0.6, 7.1, 0),
        W(0, 7.1, 0),
        W(0.6, 7.1, 0),
        W(0.1, 5.9, 0),
        W(-0.1, 5.8, 0),
        W(0, 5.7, 0),
        W(0.05, 5.6, 0),
      ];
      if (prev) p.forEach((v, k) => wire(prev[k], v, 0.5 + (k % 3) * 0.2));
      prev = p;
    }
    for (const q of [60, 126, 172, 180, 205, 262]) {
      const f = lane(q, -5.9);
      scooter(0, 0, rr(-0.3, 0.3) + (Math.PI / 2) * (R() < 0.5 ? 1 : 0));
      F = f;
    }
  }
  // low banks along the ditch (its water belongs to ground.js)
  frame(0, 0, 0, LANE_CH);
  const bank = (p, close) => {
    for (let i = 0; i < p.length - (close ? 0 : 1); i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        nx = (b[1] - a[1]) / l,
        nz = -(b[0] - a[0]) / l,
        c1 = C(0x7d7a4a),
        c2 = C(0x8d8558);
      for (const [s, col] of [
        [1, c1],
        [-1, c2],
      ]) {
        const A = [a[0], 0.5, a[1]],
          B = [b[0], 0.5, b[1]],
          D = [a[0] + nx * 1.5 * s, 0.03, a[1] + nz * 1.5 * s],
          E = [b[0] + nx * 1.5 * s, 0.03, b[1] + nz * 1.5 * s];
        s > 0 ? quad('soil', D, E, B, A, [0, 0, l / 7, 0.3], col) : quad('soil', E, D, A, B, [0, 0, l / 7, 0.3], col);
      }
      colliders.push({
        type: 'obb',
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        hw: l / 2,
        hd: 0.6,
        rot: -Math.atan2(b[1] - a[1], b[0] - a[0]),
      });
    }
  };
  bank([
    [285.5, 98.2],
    [345, 81.7],
    [405, 65],
  ]);
  bank([
    [409.5, 79],
    [349, 95],
    [287.5, 111],
  ]);
  for (const q of [
    [300, 105, 26],
    [330, 97, 26],
    [360, 88, 26],
    [395, 76, 26],
    [222, 118, 26],
  ])
    mark(...q);

  // ---------------------------------------------------------------- back rows: estates, warehouses, houses
  const wallP = L.WALL[0],
    clear = (x, z, r) => {
      if (
        NB.nearest(x, z).d < r + 34 ||
        SB.nearest(x, z).d < r + 34 ||
        LN.nearest(x, z).d < r + 38 ||
        L.inPoly(x, z, wallP)
      )
        return false;
      for (const p of wallP) if (Math.hypot(p[0] - x, -p[1] - z) < r + 24) return false;
      for (const o of occ) if (Math.hypot(o[0] - x, o[1] - z) < r + o[2]) return false;
      return true;
    };
  // open fields west and north of the campus stay empty
  const field = (x, z) => x < 130 && z < 110 && z > -330;
  for (const [P, sg] of [
    [NB, 1],
    [SB, 1],
  ])
    for (let s = 60; s < P.length - 40; s += 42)
      for (const off of [62, 108, 158]) {
        const a = P.at(s + rr(-6, 6), off + rr(-5, 5)),
          r = 19;
        if ((off > 150 && s % 84 < 42) || field(a.x, a.z) || !clear(a.x, a.z, r)) continue;
        const k = R();
        if (P === SB && -a.z > -450 && k < 0.55) continue;
        mark(a.x, a.z, r);
        front(P, s, off);
        F.x = a.x;
        F.z = a.z;
        F.ch = chAt(a.x, a.z);
        if (k < 0.5) {
          const rf = pick([0xa8402f, 0xb5563c, 0x9c4a35, 0x6f5a4c]),
            c = pick(WALLS),
            n = R() < 0.35 ? 3 : 2;
          for (const z of [-9, 9]) {
            for (let i = 0; i < 4; i++) {
              const f = sub(-13 + i * 8.7, z, z < 0 ? Math.PI : 0);
              villa(7, 10, n, rf, c, off > 70);
              F = f;
            }
            cobb(0, z, 34, 10);
          }
        } else if (k < 0.72) {
          if (R() < 0.5) sub(0, 0, Math.PI / 2);
          warehouse(rr(24, 34), rr(16, 24), rr(5, 7.5));
        } else if (k < 0.93) {
          for (let i = 0; i < 4; i++) {
            const f = sub(((i % 2) - 0.5) * 18 + rr(-3, 3), ((i >> 1) - 0.5) * 18 + rr(-2, 2), rr(-0.3, 0.3));
            house(rr(7, 10), rr(8, 12), 1 + ((R() * 2.4) | 0));
            F = f;
          }
        } else
          block(24, 14, 4 + ((R() * 4) | 0), {
            wall: pick(WALLS),
            trim: 0xf4f1e8,
            acc: pick(ACC),
            cell: pick(['bApt', 'bOffice', 'bHotel']),
            ground: 'gShutA',
            balc: R() < 0.5,
          });
      }
  {
    const a = SB.at(sbOf(890), 40);
    frame(a.x, a.z, 0.3, chAt(a.x, a.z));
    tower(38);
    const b = NB.at(2010, 46);
    frame(b.x, b.z, 0.3, chAt(b.x, b.z));
    tower(34);
  }

  return finish();

  function finish() {
    // ---------------------------------------------------------------- meshes
    const group = new THREE.Group();
    group.name = seg?.name ?? 'roadside';
    const lm = new THREE.LineBasicMaterial({ color: 0x2b2d31 });
    let tris = 0,
      base = 0;
    chunks.forEach((c, ci) => {
      for (const m of Object.keys(M)) {
        const b = c[m];
        if (!b || (!b.i.length && !b.j.length)) continue;
        const g = new THREE.BufferGeometry(),
          f = a => new Float32Array(a);
        g.setAttribute('position', new THREE.BufferAttribute(f(b.p), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(f(b.n), 3));
        g.setAttribute('uv', new THREE.BufferAttribute(f(b.t), 2));
        g.setAttribute('color', new THREE.BufferAttribute(f(b.c), 3));
        const nb = b.i.length,
          nt = nb + b.j.length,
          ix = new Uint32Array(nt);
        ix.set(b.i);
        ix.set(b.j, nb);
        g.setIndex(new THREE.BufferAttribute(ix, 1));
        g.computeBoundingSphere();
        const me = new THREE.Mesh(g, M[m]);
        me.name = `street_${ci}_${m}`;
        me.castShadow = m !== 'soil';
        me.receiveShadow = true;
        me.matrixAutoUpdate = false;
        group.add(me);
        tris += nt / 3;
        base += nb / 3;
        if (b.j.length) {
          const s = g.boundingSphere,
            near = Math.min(s.radius, 200) + 115;
          me.onBeforeRender = (r, sc, cam) => {
            const e = cam.matrixWorld.elements,
              dx = s.center.x - e[12],
              dz = s.center.z - e[14];
            g.setDrawRange(0, dx * dx + dz * dz < near * near ? Infinity : nb);
          };
        }
      }
      if (c.line.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.line), 3));
        const l = new THREE.LineSegments(g, lm);
        l.matrixAutoUpdate = false;
        l.name = `street_${ci}_line`;
        group.add(l);
      }
    });
    group.userData = { tris, base, drawCalls: group.children.length };
    // signs, soil and cables of chunks far from the camera are skipped; big shapes stay for the skyline
    for (const o of group.children) {
      if (!/_(line|sign|soil)$/.test(o.name)) continue;
      const g = o.geometry,
        b = g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere),
        r2 = (b.radius + (/line$/.test(o.name) ? 260 : 620)) ** 2,
        old = o.onBeforeRender,
        had = o.isMesh && old !== THREE.Object3D.prototype.onBeforeRender;
      o.onBeforeRender = (r, sc, cam) => {
        const e = cam.matrixWorld.elements,
          dx = b.center.x - e[12],
          dz = b.center.z - e[14];
        if (dx * dx + dz * dz > r2) g.setDrawRange(0, 0);
        else if (had) old(r, sc, cam);
        else g.setDrawRange(0, Infinity);
      };
    }
    const update = () => {};
    for (let i = 0; i < 8; i++)
      for (const h of [0, 1]) {
        const chunk = bikesAt.filter((b, k) => b[5] === i && (k & 1) === h);
        if (!chunk.length) continue;
        const src = makeBikeLow(SC[(i + h * 3 + (i >> 1)) % 6], null).children[0],
          m = new THREE.InstancedMesh(src.geometry, src.material, chunk.length),
          M = new THREE.Matrix4(),
          q = new THREE.Quaternion(),
          U = new THREE.Vector3(0, 1, 0),
          one = new THREE.Vector3(1, 1, 1);
        chunk.forEach((b, k) =>
          m.setMatrixAt(k, M.compose(new THREE.Vector3(b[0], b[1], b[2]), q.setFromAxisAngle(U, b[3]), one)),
        );
        m.castShadow = m.receiveShadow = true;
        m.computeBoundingSphere();
        const bs = m.boundingSphere,
          r2 = (bs.radius + 170) ** 2,
          n = chunk.length;
        m.onBeforeRender = (r, sc, cam) => {
          const e = cam.matrixWorld.elements,
            dx = bs.center.x - e[12],
            dz = bs.center.z - e[14];
          m.count = dx * dx + dz * dz < r2 ? n : 0;
        };
        group.add(m);
      }
    if (placed.length) {
      const keys = [...new Set(placed.map(o => o.key))],
        ge = keys.map(k => PROPS.get(k)),
        bm = new THREE.BatchedMesh(
          placed.length,
          ge.reduce((a, g) => a + g.attributes.position.count, 0),
          ge.reduce((a, g) => a + g.index.count, 0),
          SHARED.M_prop,
        ),
        ids = new Map(keys.map((k, i) => [k, bm.addGeometry(ge[i])]));
      let pt = 0;
      const m = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        up = new THREE.Vector3(0, 1, 0),
        v = new THREE.Vector3(),
        sc = new THREE.Vector3(),
        col = new THREE.Color();
      for (const o of placed) {
        const i = bm.addInstance(ids.get(o.key));
        Array.isArray(o.s) ? sc.set(...o.s) : sc.setScalar(o.s);
        bm.setMatrixAt(i, m.compose(v.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.r), sc));
        if (o.c) bm.setColorAt(i, col.setRGB(o.c[0], o.c[1], o.c[2]));
        else bm.setColorAt(i, col.setRGB(1, 1, 1));
        pt += PROPS.get(o.key).index.count / 3;
      }
      bm.name = 'street_props';
      bm.castShadow = bm.receiveShadow = true;
      bm.sortObjects = false;
      bm.frustumCulled = false;
      const X = Float32Array.from(placed, o => o.x),
        Z = Float32Array.from(placed, o => o.z),
        D2 = Float32Array.from(placed, o => o.far * o.far),
        P0 = THREE.BatchedMesh.prototype.onBeforeRender;
      let lx = 1e9,
        lz = 1e9;
      bm.onBeforeRender = function (r, scn, cam, g, mt) {
        if (scn) {
          const e = cam.matrixWorld.elements,
            x = e[12],
            z = e[14];
          if ((x - lx) ** 2 + (z - lz) ** 2 > 36) {
            lx = x;
            lz = z;
            const lim = (globalThis.rtcView || 1e9) ** 2;
            for (let i = 0; i < X.length; i++)
              this.setVisibleAt(i, (X[i] - x) ** 2 + (Z[i] - z) ** 2 < Math.min(D2[i], lim));
          }
        }
        P0.call(this, r, scn, cam, g, mt);
      };
      group.add(bm);
      Object.assign(group.userData, { props: placed.length, propKinds: keys.length, propTris: pt });
    }
    return { group, colliders, update, lamps };
  }
}
