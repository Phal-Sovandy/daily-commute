// Students' motorbikes on the IDT forecourt and under the shelter. Built after the trees, so the rows never push a tree out of its place.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { parkedBikes, parkedCars } from '../../vehicles/fleet.js';
import { sign } from '../../core/kit.js';

const PAINTS = [
  0xb8252c, 0x15181c, 0x15181c, 0x1f4f94, 0xe9e9e6, 0xe9e9e6, 0x767c82, 0x6d1a33, 0xd9a3ad, 0x2f6f68, 0x3a3f45,
  0xc9b99a,
];
const STEP = 0.74,
  HALF = 0.92; // spacing between bikes, half length

export async function build({ avoid = [] } = {}) {
  const S = L.B.IDT,
    co = Math.cos(S.rot),
    si = Math.sin(S.rot),
    R = L.rng(4021),
    root = new THREE.Group(),
    colliders = [],
    chunks = [];
  const world = (x, z) => [S.at[0] + x * co + z * si, -S.at[1] - x * si + z * co]; // from the IDT frame: +x east along the front, +z out towards the road
  const { material, kinds } = parkedBikes(),
    rr = (a, b) => a + (b - a) * R();
  // One row. along: 'x' or 'z'; face: heading of the noses in the IDT frame; skip: [from, to] stretches to leave open
  function row({ along = 'x', at, from, to, face, skip = [], y = 0.024, gap = 0.07, wob = 0.13 }) {
    let run = null,
      chunk = [],
      t0 = from;
    const put = (t, o) => (along === 'x' ? [t, at + o] : [at + o, t]);
    const close = () => {
      if (run) {
        const [a, b] = run,
          [x, z] = world(...put((a + b) / 2, 0)),
          h = (b - a) / 2 + 0.24;
        colliders.push({
          type: 'obb',
          x,
          z,
          hw: along === 'x' ? h : HALF - 0.04,
          hd: along === 'x' ? HALF - 0.04 : h,
          rot: S.rot,
        });
        run = null;
      }
    };
    const flush = () => {
      if (chunk.length) chunks.push(chunk);
      chunk = [];
    };
    for (let t = from; t <= to; t += STEP) {
      if (t - t0 > 9.5) {
        flush();
        t0 = t;
      }
      if (skip.some(([a, b]) => t > a && t < b) || R() < gap) {
        close();
        continue;
      }
      const [x, z] = world(...put(t + rr(-0.04, 0.04), rr(-wob, wob))),
        k = R(),
        back = R() < 0.06 ? Math.PI : 0;
      chunk.push({
        x,
        y,
        z,
        r: S.rot + face + back + rr(-0.07, 0.07),
        lean: -rr(0.115, 0.15),
        k: k < 0.3 ? 0 : k < 0.45 ? 1 : k < 0.8 ? 2 : 3,
        c: PAINTS[(R() * PAINTS.length) | 0],
      });
      run ? (run[1] = t) : (run = [t, t]);
    }
    close();
    flush();
  }
  const N = Math.PI,
    E = Math.PI / 2;
  row({
    at: 28.9,
    from: -20.5,
    to: 26,
    face: 0,
    skip: [
      [-12.6, -10.2],
      [10.4, 12.8],
    ],
  }); // noses to the rain trees
  row({
    at: 25.1,
    from: -19,
    to: 25,
    face: N,
    skip: [
      [2.4, 4.2],
      [-8.8, -5],
      [12.6, 16.4],
    ],
  }); // middle row, open for the lamp post and two ways through
  // three rows in front of the porch: the first stands close to the columns with a walkway of about a metre behind it, the other two are packed; and a footpath to the entrance; the way through for vehicles is under the porch
  for (const [at, from, to, face, skip, wob] of [
    [
      23.1,
      -12.2,
      13.4,
      0,
      [
        [-1.1, 1.1],
        [2.5, 4.1],
      ],
    ],
    [21.12, -11.8, 13.0, N, [[-1.1, 1.1]]],
    [18.15, -12.0, 12.8, N, [[-1.1, 1.1]], 0.05],
  ])
    row({ at, from, to, face, skip, gap: 0.035, wob });
  row({ at: 13.1, from: -25, to: -15.5, face: N });
  row({ at: 13.1, from: 18.6, to: 25.6, face: N }); // against the palms, either side of the porch
  const posts = [11.8, 15.1, 18.4, 21.7, 25, 28.3].map(z => [z - 0.42, z + 0.42]);
  row({ along: 'z', at: 29.05, from: 11.4, to: 28.2, face: E, skip: posts, y: 0.062, gap: 0.04 });
  row({ along: 'z', at: 31, from: 11.4, to: 28.2, face: E, skip: posts, y: 0.062, gap: 0.04 }); // shelter

  const q = new THREE.Quaternion(),
    e = new THREE.Euler(0, 0, 0, 'YXZ'),
    M = new THREE.Matrix4(),
    one = new THREE.Vector3(1, 1, 1),
    p = new THREE.Vector3(),
    col = new THREE.Color();
  let count = 0;
  for (const c of chunks) {
    const cx = c.reduce((s, b) => s + b.x, 0) / c.length,
      cz = c.reduce((s, b) => s + b.z, 0) / c.length,
      lod = new THREE.LOD(),
      near = new THREE.Group(),
      mid = new THREE.Group(),
      far = new THREE.Group();
    lod.position.set(cx, 0, cz);
    count += c.length;
    kinds.forEach((K, k) => {
      const mine = c.filter(b => b.k === k);
      if (!mine.length) return;
      const paint = new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(b => col.set(b.c).toArray())), 3);
      for (const [src, to] of [
        [K.near, near],
        [K.mid, mid],
        [K.far, far],
      ]) {
        const g = new THREE.BufferGeometry();
        for (const n in src.attributes) g.setAttribute(n, src.attributes[n]);
        g.setIndex(src.index);
        g.setAttribute('paint', paint);
        const m = new THREE.InstancedMesh(g, material, mine.length);
        mine.forEach((b, i) => {
          e.set(0, b.r, b.lean);
          m.setMatrixAt(i, M.compose(p.set(b.x - cx, b.y, b.z - cz), q.setFromEuler(e), one));
        });
        m.computeBoundingSphere();
        m.castShadow = m.receiveShadow = true;
        to.add(m);
      }
    });
    lod.addLevel(near, 0);
    lod.addLevel(mid, 15, 0.06);
    lod.addLevel(far, 42, 0.06);
    lod.addLevel(new THREE.Object3D(), 190, 0.04);
    root.add(lod);
  }

  // ---- Car Park 1, behind IDT: cars nose-in or backed in, a few bays free, and the sign at the entrance
  {
    const K = L.LOT1,
      lot = L.path(K.pts),
      T = parkedCars(),
      C = [0xe9eaea, 0xe9eaea, 0x17191c, 0x17191c, 0xb7bbbe, 0x7d8388, 0x23344c, 0x6d1f26, 0xcfc6b2, 0x8a9aa6],
      SIZE = [
        [1.8, 4.5],
        [1.86, 4.6],
        [1.9, 5.2],
        [1.8, 4.75],
      ],
      cars = [];
    for (const [side, n] of [
      [-1, K.north],
      [1, K.south],
    ])
      for (let i = 0; i < n; i++) {
        if (R() < 0.16) continue;
        const q = lot.at(K.from + (i + 0.5) * K.bay + rr(-0.1, 0.1), side * (K.off + rr(-0.12, 0.1))),
          v = R(),
          k = v < 0.34 ? 0 : v < 0.68 ? 1 : v < 0.82 ? 2 : 3;
        const r = q.heading + (side < 0 ? E : -E) + (R() < 0.3 ? Math.PI : 0) + rr(-0.025, 0.025);
        cars.push({ x: q.x, z: q.z, r, k, c: C[(R() * C.length) | 0], end: i < n / 2 ? 0 : 1 });
        colliders.push({ type: 'obb', x: q.x, z: q.z, hw: SIZE[k][0] / 2, hd: SIZE[k][1] / 2, rot: r });
      }
    // along the west wall: one line of cars, nose to tail beside the gravel road, clear of posts and trees
    {
      const road = L.path(L.CAMPUS_ROADS.find(r => r.name === 'main').pts),
        wall = L.path(L.WALL[0]),
        near = avoid.filter(c => c.type === 'circle' && Math.abs(c.x) < 90 && Math.abs(c.z) < 130);
      let end = 2,
        count = 0;
      for (let s = 24; s < road.length - 34; s += 5.75) {
        const r = road.at(s),
          W = wall.nearest(r.x, r.z),
          w = wall.at(W.s),
          d = Math.hypot(w.x - r.x, w.z - r.z),
          k0 = R(),
          v = R(),
          k = v < 0.36 ? 0 : v < 0.72 ? 1 : v < 0.86 ? 2 : 3,
          t = 1 - 1.42 / d,
          x = r.x + (w.x - r.x) * t,
          z = r.z + (w.z - r.z) * t,
          h = w.heading,
          head = Math.cos(h - r.heading) > 0 ? h : h + Math.PI;
        if (k0 < 0.12 || near.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 2.5)) continue;
        const rot = head + (R() < 0.12 ? 0 : Math.PI) + rr(-0.02, 0.02); // most face the gate, as the left side of the road runs
        cars.push({ x, z, r: rot, k, c: C[(R() * C.length) | 0], end });
        colliders.push({ type: 'obb', x, z, hw: SIZE[k][0] / 2, hd: SIZE[k][1] / 2, rot });
        if (++count % 6 === 0) end++;
      }
    }
    for (const end of new Set(cars.map(q => q.end))) {
      const c = cars.filter(q => q.end === end),
        cx = c.reduce((s, b) => s + b.x, 0) / c.length,
        cz = c.reduce((s, b) => s + b.z, 0) / c.length,
        lod = new THREE.LOD(),
        near = new THREE.Group(),
        far = new THREE.Group();
      lod.position.set(cx, 0, cz);
      T.kinds.forEach((Q, k) => {
        const mine = c.filter(b => b.k === k);
        if (!mine.length) return;
        const paint = new THREE.InstancedBufferAttribute(
          new Float32Array(mine.flatMap(b => col.set(b.c).toArray())),
          3,
        );
        for (const [src, to, m0] of [
          [Q.near, near, T.material],
          [Q.glass, near, T.glassMaterial],
          [Q.far, far, T.material],
        ]) {
          let g = src;
          if (m0 === T.material) {
            g = new THREE.BufferGeometry();
            for (const a in src.attributes) g.setAttribute(a, src.attributes[a]);
            g.setIndex(src.index);
            g.setAttribute('paint', paint);
          }
          const m = new THREE.InstancedMesh(g, m0, mine.length);
          mine.forEach((b, i) => {
            e.set(0, b.r, 0);
            m.setMatrixAt(i, M.compose(p.set(b.x - cx, 0.03, b.z - cz), q.setFromEuler(e), one));
          });
          m.computeBoundingSphere();
          m.castShadow = m0 === T.material;
          m.receiveShadow = true;
          if (m0 !== T.material) m.renderOrder = 2;
          to.add(m);
        }
      });
      lod.addLevel(near, 0);
      lod.addLevel(far, end < 2 ? 48 : 30, 0.06);
      lod.addLevel(new THREE.Object3D(), 260, 0.04);
      root.add(lod);
    }
    {
      const q = lot.at(4.3, -8.7),
        g = new THREE.Group(),
        steel = new THREE.MeshStandardMaterial({ color: 0x8b9298, roughness: 0.45, metalness: 0.5 }),
        back = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.6, metalness: 0.3 });
      g.position.set(q.x, L.lift(q.x, q.z), q.z);
      g.rotation.y = -0.12;
      for (const x of [-1, 1]) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.9, 10), steel);
        m.position.set(x, 1.45, -0.05);
        g.add(m);
      }
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.15, 0.04), back);
      b.position.set(0, 2.3, 0);
      g.add(b);
      const f = sign(
        [
          { text: 'P', size: 0.62, x: 0.115, y: 0.52, weight: 800 },
          { text: 'ចំណតរថយន្តលេខ ១', size: 0.2, x: 0.6, y: 0.31 },
          { text: 'Car Park 1', size: 0.25, x: 0.6, y: 0.7 },
        ],
        { w: 2.56, h: 1.1, bg: '#1450a8', px: 200 },
      );
      f.position.set(0, 2.3, 0.024);
      g.add(f);
      g.traverse(o => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      root.add(g);
      colliders.push({ type: 'circle', x: q.x, z: q.z, r: 0.3 });
    }
    root.userData.cars = cars.length;
  }
  root.userData = {
    cars: root.userData.cars,
    count,
    tris: kinds.map(k => [k.near.index.count / 3, k.mid.index.count / 3, k.far.index.count / 3]),
  };
  root.name = 'parking';
  return { group: root, colliders };
}
