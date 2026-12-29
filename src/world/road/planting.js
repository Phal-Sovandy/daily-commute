// Planting along the southern route: median, verges, the palm garden of the Chroy Changvar roundabout, river banks, back gardens.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { species as S, leafMaterial, plant, hideFar, clearance, setWind } from '../campus/nature.js';

const TAU = Math.PI * 2,
  { sin, cos, abs, min, max, hypot } = Math;
export async function build({ quality = 'high', avoid = [] } = {}) {
  const group = new THREE.Group(),
    colliders = [],
    far = [],
    R = L.rng(4711),
    m = leafMaterial(quality),
    low = quality === 'low';
  const rr = (a, b) => a + (b - a) * R(),
    clear = clearance(avoid),
    clearPost = clearance(avoid, 1.3);
  const NB = L.path(L.NBF),
    SB = L.path(L.SBF),
    END = NB.nearest(1198, 2493).s,
    W2 = L.NR6_WIDTH / 2;
  const ROADS = [
      [NB, W2],
      [SB, W2],
      [L.path(L.WE), L.W_WIDTH / 2],
      [L.path(L.EW), L.W_WIDTH / 2],
      [L.path(L.C_ROAD), 6.5],
      ...L.STUBS.map(([p, w]) => [L.path(p), w / 2]),
    ],
    RINGS = [L.RING_W, L.RING_S];
  const roadGap = (x, z, stop = 0) => {
    let d = 1e9;
    for (const [p, h] of ROADS) {
      d = min(d, p.nearest(x, z).d - h);
      if (d < stop) return d;
    }
    for (const r of RINGS) {
      const q = hypot(x - r.at[0], z + r.at[1]);
      d = min(d, abs(q - r.r) - r.w / 2);
    }
    return d;
  };
  const inRing = (x, z, k = 9) => RINGS.some(r => hypot(x - r.at[0], z + r.at[1]) < r.r + r.w / 2 + k),
    wet = (x, z) => L.inPoly(x, z, L.RIVER_W) || L.inPoly(x, z, L.RIVER_E);
  const used = new Map(),
    key = (i, j) => i * 65536 + j,
    free = (x, z, r) => {
      const i = Math.floor(x / 8),
        j = Math.floor(z / 8);
      for (let a = -1; a < 2; a++)
        for (let b = -1; b < 2; b++)
          for (const u of used.get(key(i + a, j + b)) || [])
            if ((u[0] - x) ** 2 + (u[1] - z) ** 2 < (u[2] + r) ** 2) return false;
      return true;
    };
  const take = (x, z, r) => {
      const k = key(Math.floor(x / 8), Math.floor(z / 8));
      used.has(k) ? used.get(k).push([x, z, r]) : used.set(k, [[x, z, r]]);
    },
    solid = (x, z, r) => colliders.push({ type: 'circle', x, z, r });

  // ---- chunks along the road, by distance on NB. Three kinds of tree and three of small plants per chunk keep the draw calls down.
  const LEN = 640,
    NC = Math.ceil((END + 60) / LEN),
    bins = {},
    bin = (k, c) => (bins[k] ??= [...Array(NC)].map(() => []))[max(0, min(NC - 1, c))];
  const north = s => -NB.at(s).z,
    chunkOf = s => (s / LEN) | 0;
  const kinds = [
    ['tiered', 'street'],
    ['street', 'neem'],
    ['neem', 'young'],
    ['street', 'young'],
    ['neem', 'street'],
    ['young', 'neem'],
    ['neem', 'street'],
    ['street', 'young'],
    ['tiered', 'neem'],
    ['street', 'neem'],
  ];
  const R0 = { tiered: 1.9, street: 1.6, neem: 1.6, young: 0.8 };

  // ---- median: the pattern changes with the district, as in the photos
  const mid = s => {
    const a = NB.at(s),
      q = SB.nearest(a.x, a.z),
      b = SB.at(q.s);
    return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: hypot(a.x - b.x, a.z - b.z) - L.NR6_WIDTH, h: a.heading };
  };
  const jun = L.JUNCTIONS.map(j => NB.nearest(j[0], -j[1]))
      .filter((q, i) => q.s < END)
      .map(q => q.s),
    jGap = s => min(...jun.map(j => abs(s - j)));
  const small = (k, s, x, z, o, r) => {
    if (!clearPost(x, z, r * 0.55) || !free(x, z, r * 0.7) || inRing(x, z, 1)) return false;
    bin(k, chunkOf(s)).push({ x, z, ...o });
    take(x, z, r * 0.7);
    return true;
  };
  const s0 = NB.nearest(1812, 7015).s;
  for (let s = s0; s < END; s += rr(11, 15)) {
    const p = mid(s),
      n = north(s),
      g = jGap(s);
    if (p.w < 1.6 || g < 24) continue;
    const off = p.w > 6 ? rr(-2, 2) : 0,
      x = p.x + cos(p.h) * off,
      z = p.z - sin(p.h) * off;
    const fit = min(1, (p.w / 2 - 0.12) / 0.95);
    let hit;
    if (n < -5300)
      hit = small(R() < 0.62 ? 'ball' : 'drum', s, x, z, { s: rr(0.88, 1.12) * fit, sy: rr(0.9, 1.15) }, 0.8); // clipped balls and barrels
    else if (n < -4800) {
      hit = small('shrub', s, x, z, { s: rr(0.85, 1.1) * fit, l: 1.12 }, 0.8);
    } // loose, yellow-green, behind a low hedge
    else if (n < -4200)
      hit = small('ball', s, x, z, { s: rr(0.95, 1.2) * fit, sy: 0.8 }, 0.85); // flattened balls
    else if (n < -3300)
      hit = small('drum', s, x, z, { s: rr(0.98, 1.16) * fit, sy: rr(0.95, 1.12) }, 0.95); // big barrels
    else
      hit = small(['drum', 'pink', 'shrub', 'pink', 'ball'][(R() * 5) | 0], s, x, z, { s: rr(0.9, 1.15) * fit }, 0.8); // mixed with bougainvillea
    if (hit) solid(x, z, 0.55);
  }
  const hedgeRun = (s, e, off) => {
    for (let q = s; q < e; q += 1.93) {
      const p = mid(q),
        h = p.w / 2 - 0.5;
      if (h < 0.4) continue;
      for (const d of off ? [-1, 1] : [0]) {
        const x = p.x + cos(p.h) * d * min(h, 1.15),
          z = p.z - sin(p.h) * d * min(h, 1.15);
        if (!clearPost(x, z, 0.3) || jGap(q) < 14.5) continue;
        bin('hedge', chunkOf(q)).push({ x, z, s: 0.93, w: 1, ry: p.h + Math.PI / 2, l: 0.98 });
      }
    }
  };
  for (const j of jun)
    for (const d of [-1, 1]) {
      const a = d > 0 ? j + 15 : j - 24;
      hedgeRun(a, a + 9, 1);
      for (let k = 0; k < 6; k++) {
        const q = a + 1 + k * 1.4,
          p = mid(q);
        bin('shrub', chunkOf(q)).push({ x: p.x, z: p.z, s: rr(0.7, 0.95), l: 1.08 });
      }
      solid(mid(a + 4.5).x, mid(a + 4.5).z, 1);
    } // hedged noses at the crossings
  {
    const a = NB.nearest(1898, 5005).s,
      b = NB.nearest(1935, 5155).s;
    hedgeRun(min(a, b), max(a, b), 0);
  } // continuous hedge near n=-5000

  // ---- verge trees, 6.6 to 8.3 m from the carriageway centreline, on both sides
  const density = n =>
    n < -6500 ? 15 : n < -6000 ? 13 : n < -5200 ? 19 : n < -4900 ? 11 : n < -4100 ? 17 : n < -3400 ? 13 : 12;
  for (const side of [1, -1])
    for (let s = s0 + 20; s < END - 6;) {
      const n = north(s);
      s += density(n) * rr(0.95, 2.15);
      if (s > END - 6) break;
      if (jGap(s) < 22) continue;
      let put = false;
      for (let t = 0; t < 5 && !put; t++) {
        const q = s + (t ? rr(-3, 3) : 0),
          a0 = NB.at(q),
          P = side > 0 ? NB : SB,
          a = P.at(side > 0 ? q : SB.nearest(a0.x, a0.z).s, rr(6.75, 8.3)),
          k = kinds[chunkOf(q) % kinds.length][R() < 0.62 ? 0 : 1];
        if (inRing(a.x, a.z, 4) || roadGap(a.x, a.z, 1.4) < 1.4 || !clear(a.x, a.z, 0.55) || !free(a.x, a.z, 2.2))
          continue;
        const roomy = clear(a.x, a.z, 1.9),
          z = k === 'young' ? rr(0.95, 1.35) : rr(0.82, 1.2);
        bin(k, chunkOf(q)).push({ x: a.x, z: a.z, s: z, w: roomy ? 1 : 0.72, sy: rr(1, 1.22), l: rr(0.94, 1.12) });
        take(a.x, a.z, R0[k]);
        solid(a.x, a.z, k === 'young' ? 0.15 : 0.28);
        put = true;
      }
    }

  // ---- behind the first row of buildings: shade trees, palms, bananas
  for (const side of [1, -1])
    for (let s = 30; s < END - 10; s += rr(20, 36)) {
      for (let t = 0; t < 4; t++) {
        const a0 = NB.at(s),
          P = side > 0 ? NB : SB,
          a = P.at(side > 0 ? s : SB.nearest(a0.x, a0.z).s, 23 + R() * 42),
          kind = R();
        if (
          inRing(a.x, a.z, 14) ||
          wet(a.x, a.z) ||
          roadGap(a.x, a.z, 5) < 5 ||
          !clear(a.x, a.z, 1.2) ||
          !free(a.x, a.z, 3)
        )
          continue;
        const k = kind < 0.6 ? 'back' : kind < 0.76 ? 'banana' : kind < 0.9 ? 'coconut' : 'sugar';
        bin(k, (chunkOf(s) / (k === 'back' ? 2 : 4)) | 0).push({
          x: a.x,
          z: a.z,
          s: k === 'back' ? rr(0.95, 1.5) : rr(0.85, 1.2),
          sy: rr(0.95, 1.2),
          tilt: k === 'coconut' ? rr(-0.06, 0.06) : 0,
        });
        take(a.x, a.z, 2);
        break;
      }
    }

  // ---- Buddhist gate (east side): thick planting along its wall, the opening stays free
  {
    const g = NB.nearest(1250, 2560).s;
    for (let i = 0; i < 90; i++) {
      const s = g + rr(-62, 66),
        a = NB.at(s, rr(8.6, 14));
      if (abs(s - g) < 9 || roadGap(a.x, a.z, 2.6) < 2.6 || !clear(a.x, a.z, 0.5) || !free(a.x, a.z, 0.75)) continue;
      if (R() < 0.16) {
        bin('neem', chunkOf(s)).push({ x: a.x, z: a.z, s: rr(0.55, 0.8), sy: 1.1 });
        solid(a.x, a.z, 0.25);
      } else bin(R() < 0.75 ? 'shrub' : 'pink', chunkOf(s)).push({ x: a.x, z: a.z, s: rr(0.9, 1.5), sy: rr(0.9, 1.3) });
      take(a.x, a.z, 0.7);
    }
  }

  // ---- grass and weeds: median tufts and the edge of the verges
  for (let i = 0; i < (low ? 700 : 2000); i++) {
    const s = rr(s0, END),
      onMid = R() < 0.55;
    let x, z;
    if (onMid) {
      const p = mid(s),
        o = rr(-0.5, 0.5) * max(0, p.w - 0.9);
      x = p.x + cos(p.h) * o;
      z = p.z - sin(p.h) * o;
      if (jGap(s) < 14 || inRing(x, z, 0) || !clearPost(x, z, 0.1)) continue;
    } else {
      const d = R() < 0.5,
        a0 = NB.at(s),
        a = d ? NB.at(s, rr(9, 24)) : SB.at(SB.nearest(a0.x, a0.z).s, rr(9, 24));
      x = a.x;
      z = a.z;
      if (roadGap(x, z, 3) < 3 || inRing(x, z, 3) || !clear(x, z, 0.25)) continue;
    }
    bin('tuft', (chunkOf(s) / 2) | 0).push({ x, z, s: onMid ? rr(0.3, 0.5) : rr(0.6, 1.2), sy: onMid ? 0.8 : 1 });
  }

  // ---- palm garden on the Chroy Changvar island, fitted to the paths that nr6-south.js builds: rings at 27.5-30.5 m and 46-49.4 m,
  // a plaza of 8.5 m, a cross turned by 20 degrees, stone steles and a pavilion. The island itself is one collider there.
  const G = {},
    ring = L.RING_S,
    RI = ring.r - ring.w / 2,
    D = Math.PI / 180,
    T0 = 20 * D,
    walled = avoid.some(c => c.type === 'circle' && c.r > 40 && hypot(c.x - ring.at[0], c.z + ring.at[1]) < 2);
  const at = (r, a) => [cos(a) * r, sin(a) * r],
    keep = [
      [...at(40, 131 * D), 5.4],
      [...at(40, 148 * D), 4.2],
    ];
  for (let i = 0; i < 4; i++)
    for (const k of [10, 45, 80]) keep.push([...at(k === 45 ? 36.6 : 44.6, (20 + i * 90 + k) * D), 1.3]);
  const cross = (r, a, w) => {
    const q = (((a - T0) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    return r * min(sin(q), sin(Math.PI / 2 - q)) < w;
  };
  const arc = (k, r, step, make, w, c = 0, da = 0) => {
    const n = Math.round((TAU * r) / step);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + da,
        [x, y] = at(r, a);
      if (
        cross(r, a, w) ||
        keep.some(q => hypot(q[0] - x, q[1] - y) < q[2] + (c || 0.5)) ||
        !clearPost(ring.at[0] + x, -ring.at[1] - y, c || 0.15)
      )
        continue;
      const [kind, o] = make(a, i);
      (G[kind || k] ??= []).push({ x: ring.at[0] + x, z: -ring.at[1] - y, ...o });
      if (c && !walled) solid(ring.at[0] + x, -ring.at[1] - y, c);
    }
  };
  arc(
    'drum',
    51.9,
    6.2,
    (a, i) => (i % 3 ? ['drum', { s: rr(0.72, 0.84), sy: 0.8, w: 1.15 }] : ['ball', { s: rr(0.95, 1.1), sy: 0.95 }]),
    4,
    0.65,
  );
  for (const [r, step, z, h, da] of [
    [43.6, 13, 1.06, 1.1, 0.03],
    [37.6, 15, 0.96, 1, 0.16],
    [18, 13.5, 0.82, 0.9, 0],
  ])
    arc('fanPalm', r, step, () => [0, { s: z * rr(0.92, 1.1), sy: h * rr(0.9, 1.14), l: 1.05 }], 4.2, 0.4, da);
  for (const r of [41.3, 31.7, 26.3])
    arc('hedge', r, 1.9, a => [0, { s: 0.95, sy: rr(0.8, 0.95), ry: a + Math.PI / 2 }], 3.6);
  for (const [k, r] of [
    ['yellowBed', 40.1],
    ['redBed', 39],
    ['redBed', 35.4],
    ['yellowBed', 24.9],
    ['redBed', 23.8],
    ['redBed', 13.2],
    ['yellowBed', 10.6],
  ])
    arc(k, r, 1.55, a => [0, { s: rr(0.95, 1.15), sy: rr(0.8, 1.1), ry: a + Math.PI / 2 }], 3.6);
  arc('ball', 21, 9, () => [0, { s: rr(0.6, 0.8) }], 4, 0.5);
  arc('ball', 15.4, 9, () => [0, { s: rr(0.55, 0.7) }], 3.6, 0.45);
  for (let i = 0; i < (low ? 700 : 2400); i++) {
    const r = R() < 0.6 ? rr(49.9, 54.3) : rr(42.3, 45.6),
      a = R() * TAU,
      [x, y] = at(r, a);
    if (!cross(r, a, 2.7)) (G.lawn ??= []).push({ x: ring.at[0] + x, z: -ring.at[1] - y, s: rr(0.75, 1.3), sy: 0.85 });
  }
  // trees and shops' greenery round the outer edge
  let ringTrees = 0;
  for (let i = 0; i < 60; i++) {
    const a = R() * TAU,
      r = ring.r + ring.w / 2 + rr(5, 18),
      x = ring.at[0] + cos(a) * r,
      z = -ring.at[1] - sin(a) * r;
    if (roadGap(x, z, 2.2) < 2.2 || !clear(x, z, 1.1) || !free(x, z, 2.6)) continue;
    bin('street', 0).push({ x, z, s: rr(0.85, 1.15), sy: rr(1, 1.2) });
    take(x, z, 2.2);
    solid(x, z, 0.3);
    if (++ringTrees > 16) break;
  }

  // ---- river banks by the cable bridge, and gardens beside the western approach
  const B = { shrub: [], tuft: [], back: [], banana: [] },
    we = ROADS[2][0];
  for (const pts of [L.RIVER_W.slice(0, 4), L.RIVER_W.slice(15, 19)]) {
    const p = L.path(pts);
    for (let s = 0; s < p.length; s += rr(1.6, 4))
      for (let t = 0; t < 2; t++) {
        const o = rr(-1, 15) * (R() < 0.5 ? 1 : -1),
          a = p.at(s, o);
        if (
          we.nearest(a.x, a.z).d > 330 ||
          wet(a.x, a.z) ||
          roadGap(a.x, a.z, 11) < 11 ||
          !clear(a.x, a.z, 0.8) ||
          !free(a.x, a.z, 0.9)
        )
          continue;
        const k = R(),
          kind = k < 0.52 ? 'shrub' : k < 0.8 ? 'tuft' : k < 0.92 ? 'back' : 'banana';
        if (abs(o) < 4 && kind === 'back') continue;
        B[kind].push({
          x: a.x,
          z: a.z,
          s: kind === 'shrub' ? rr(0.9, 1.9) : kind === 'tuft' ? rr(1.4, 2.6) : rr(0.8, 1.3),
          sy: rr(0.8, 1.2),
          l: rr(0.9, 1.1),
        });
        take(a.x, a.z, kind === 'back' ? 2.2 : 0.8);
      }
  }
  for (const [pts, a, b] of [
    [L.WE, 0, 160],
    [L.EW, 0, 1e4],
  ]) {
    const p = L.path(pts);
    for (let s = a; s < min(b, p.length); s += rr(12, 24)) {
      const q = p.at(s, rr(13, 34));
      if (
        (q.x > 730 && q.x < 1255) ||
        inRing(q.x, q.z, 8) ||
        wet(q.x, q.z) ||
        roadGap(q.x, q.z, 3) < 3 ||
        !clear(q.x, q.z, 1.6) ||
        !free(q.x, q.z, 3)
      )
        continue;
      B[R() < 0.8 ? 'back' : 'banana'].push({ x: q.x, z: q.z, s: rr(0.85, 1.25) });
      take(q.x, q.z, 2.4);
    }
  }

  const LIMIT = {
      tuft: 160,
      lawn: 110,
      hedge: 260,
      ball: 260,
      drum: 260,
      shrub: 260,
      pink: 260,
      redBed: 260,
      yellowBed: 260,
      banana: 420,
    },
    NO = new Set(['tuft', 'lawn', 'redBed', 'yellowBed']);
  const put = (k, items, lim) => {
    const I = plant(group, S[k](), items, R, { m, cast: !NO.has(k), hue: k === 'fanPalm' ? 0.06 : 0.15 });
    if (I) far.push([I, lim ?? LIMIT[k] ?? 900]);
  };
  for (const k in bins) for (const c of bins[k]) put(k, c);
  for (const k in G) put(k, G[k]);
  for (const k in B) put(k, B[k], k === 'back' ? 900 : 260);
  const update = (dt, time, o) => {
    setWind(time);
    if (o && o.camera) hideFar(far, o.camera.position);
  };
  let tris = 0;
  const by = {};
  group.traverse(o => {
    if (o.isMesh) tris += (o.geometry.index.count / 3) * o.count;
  });
  for (const k in bins) by[k] = bins[k].reduce((a, c) => a + c.length, 0);
  return {
    group,
    colliders,
    update,
    stats: {
      tris,
      calls: group.children.length,
      by,
      ring: Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v.length])),
      bank: Object.fromEntries(Object.entries(B).map(([k, v]) => [k, v.length])),
      colliders: colliders.length,
    },
  };
}
