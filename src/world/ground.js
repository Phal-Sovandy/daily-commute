// Ground, roads, lane markings, lawns and water.
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { texture, bake } from '../core/kit.js';
import { mirrorU } from '../render/fx.js';
import { detU } from '../render/detail.js';

const R = L.rng(7);
function noiseTex(base, spots, size = 512, tile = 8) {
  const t = texture(size, size, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (const [c, n, r0, r1, a] of spots) {
      g.fillStyle = c;
      for (let i = 0; i < n; i++) {
        g.globalAlpha = a * (0.4 + R() * 0.6);
        const r = r0 + R() * (r1 - r0),
          x = R() * w,
          y = R() * h;
        for (const ox of [0, -w, w])
          for (const oy of [0, -h, h])
            if (x + ox > -r && x + ox < w + r && y + oy > -r && y + oy < h + r) {
              g.beginPath();
              g.ellipse(x + ox, y + oy, r, r * (0.5 + R() * 0.5), R() * 3, 0, 7);
              g.fill();
            }
      }
    }
    g.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tile, 1 / tile);
  return t;
}

// Crushed stone: packed fines with thousands of separate chips, each with its own shadow and lit edge. Returns colour and height, both seamless.
function gravelTex(size = 1024, tile = 1.7) {
  const cs = [0, 1].map(() => {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      return c;
    }),
    [g, b] = cs.map(c => c.getContext('2d')),
    TAU = 6.2832;
  g.fillStyle = '#8b857a';
  g.fillRect(0, 0, size, size);
  b.fillStyle = '#3a3a3a';
  b.fillRect(0, 0, size, size);
  const chip = (x, y, r, sq, a, tone, warm) => {
    const n = 5 + ((R() * 3) | 0),
      P = Array.from({ length: n }, (_, i) => {
        const t = ((i + R() * 0.5) / n) * TAU,
          q = r * (0.78 + R() * 0.34);
        return [Math.cos(t) * q, Math.sin(t) * q * sq];
      });
    for (const ox of [0, -size, size])
      for (const oy of [0, -size, size]) {
        const X = x + ox,
          Y = y + oy;
        if (X < -r * 2 || X > size + r * 2 || Y < -r * 2 || Y > size + r * 2) continue;
        const path = (c, dx, dy, k) => {
            c.save();
            c.translate(X + dx, Y + dy);
            c.rotate(a);
            c.beginPath();
            P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0] * k, p[1] * k));
            c.closePath();
            c.fill();
            c.restore();
          },
          rgb = t => `rgb(${(t + warm) | 0},${t | 0},${(t - warm * 1.4) | 0})`;
        g.fillStyle = 'rgba(44,39,32,.36)';
        path(g, r * 0.16, r * 0.24, 1.08);
        g.fillStyle = rgb(tone);
        path(g, 0, 0, 1);
        g.fillStyle = rgb(Math.min(238, tone * 1.13 + 6));
        path(g, -r * 0.1, -r * 0.14, 0.66);
        const h = Math.min(255, 90 + r * 13);
        b.fillStyle = `rgb(${(h * 0.62) | 0},${(h * 0.62) | 0},${(h * 0.62) | 0})`;
        path(b, 0, 0, 1);
        b.fillStyle = `rgb(${h | 0},${h | 0},${h | 0})`;
        path(b, 0, 0, 0.68);
      }
  };
  for (let i = 0; i < 15000; i++)
    chip(R() * size, R() * size, 1.3 + R() * 1.9, 0.6 + R() * 0.4, R() * TAU, 105 + R() * 75, 3 + R() * 9);
  for (let i = 0; i < 3600; i++)
    chip(R() * size, R() * size, 2.8 + R() * 2.8, 0.55 + R() * 0.4, R() * TAU, 108 + R() * 82, 1 + R() * 10);
  for (let i = 0; i < 230; i++)
    chip(R() * size, R() * size, 5.5 + R() * 3.5, 0.55 + R() * 0.35, R() * TAU, 118 + R() * 84, R() * 9);
  return cs.map((c, i) => {
    const t = new THREE.CanvasTexture(c);
    if (!i) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / tile, 1 / tile);
    return t;
  });
}

// World-planar UVs keep overlapping road pieces seamless.
function planar(verts, idx, y) {
  const n = verts.length,
    p = new Float32Array(n * 3),
    u = new Float32Array(n * 2),
    m = new Float32Array(n * 3);
  verts.forEach((v, i) => {
    p.set([v[0], y, v[1]], i * 3);
    u.set([v[0], v[1]], i * 2);
    m.set([0, 1, 0], i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  g.setAttribute('normal', new THREE.BufferAttribute(m, 3));
  g.setIndex(idx);
  return g;
}
export function ribbon(pts, w, y, off = 0, s0 = 0, s1 = 1e9, lift = false) {
  // strip along a polyline with mitred joints
  const p = L.path(pts);
  s1 = Math.min(s1, p.length);
  let S = [s0, ...p.cum.filter(s => s > s0 + 0.01 && s < s1 - 0.01), s1];
  const v = [],
    idx = [];
  if (lift) {
    const q = [];
    S.forEach((s, i) => {
      if (i) {
        const a = S[i - 1],
          n = Math.ceil((s - a) / 8);
        for (let k = 1; k < n; k++) q.push(a + ((s - a) * k) / n);
      }
      q.push(s);
    });
    S = q;
  }
  S.forEach((s, i) => {
    const a = p.at(s - 0.01),
      b = p.at(s + 0.01);
    let nx = -(a.dz + b.dz) / 2,
      nz = (a.dx + b.dx) / 2;
    const c = Math.max(0.35, nx * nx + nz * nz);
    nx /= c;
    nz /= c;
    const q = p.at(s);
    v.push([q.x + nx * (off - w / 2), q.z + nz * (off - w / 2)], [q.x + nx * (off + w / 2), q.z + nz * (off + w / 2)]);
    if (i) {
      const k = i * 2;
      idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  });
  // make every triangle face up
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [v[idx[i]], v[idx[i + 1]], v[idx[i + 2]]];
    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0)
      [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const g = planar(v, idx, y);
  if (lift) {
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) a.setY(i, y + L.elev(a.getX(i), a.getZ(i)));
    g.computeVertexNormals();
  }
  return g;
}
const disc = (x, z, r, y) => {
  const v = [[x, z]],
    idx = [];
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * 6.2832;
    v.push([x + Math.cos(a) * r, z + Math.sin(a) * r]);
    if (i) idx.push(0, i + 1, i);
  }
  return planar(v, idx, y);
};
const poly = (pts, y) => {
  const s = pts.map(p => new THREE.Vector2(p[0], -p[1])),
    f = THREE.ShapeUtils.triangulateShape(s, []),
    v = s.map(q => [q.x, q.y]),
    idx = [];
  for (const [a, b, c] of f) {
    const A = v[a],
      B = v[b],
      C = v[c];
    (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0 ? idx.push(a, c, b) : idx.push(a, b, c);
  }
  return planar(v, idx, y);
};
export const grow = (pts, k) => {
  const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length,
    cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(p => {
    const d = Math.hypot(p[0] - cx, p[1] - cy);
    return [p[0] + ((p[0] - cx) / d) * k, p[1] + ((p[1] - cy) / d) * k];
  });
};

// World-space procedural noise breaks up tiling in colour and roughness. `wet` surfaces also collect
// puddles that sample the planar mirror (or the sky, when the mirror is off).
function vary(m, { amt = 0.15, tint, rough = 0.12, wet = 0, bump = 0.7, sc = 0.8 }) {
  m.customProgramCacheKey = () => [amt, tint, rough, wet, bump, sc].join();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, mirrorU, detU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vW; uniform sampler2D uDet; vec4 gA,gB; uniform sampler2D uMirror; uniform mat4 uMirM; uniform float uWet,uMirOn,uTime;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return n2(p)*.5+n2(p*2.7+9.)*.3+n2(p*7.1+3.)*.2;}
float pud=0.;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
gA=texture2D(uDet,vW.xz*${sc.toFixed(2)});gB=texture2D(uDet,vW.xz*${(sc * 0.13).toFixed(3)}+.37);diffuseColor.rgb*=(.80+.4*gA.r)*(.86+.28*gB.a);
float nn=fb(vW.xz*.045),nf=fb(vW.xz*.9);${tint ? `diffuseColor.rgb*=mix(vec3(1.),vec3(${tint}),smoothstep(.42,.68,fb(vW.xz*.017+40.)));` : ''}
diffuseColor.rgb*=1.+${amt.toFixed(3)}*(nn-.5)*2.+(nf-.5)*${(amt * 0.5).toFixed(3)};
${wet ? `pud=${wet >= 2 ? 'max(uWet,.55)' : `smoothstep(.70-.34*uWet,.80-.30*uWet,fb(vW.xz*.16+7.)*.75+nf*.25)*min(1.,uWet*1.6)`};diffuseColor.rgb*=1.-.42*max(pud,uWet*.55);` : ''}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(nf-.5)*${(rough * 2).toFixed(3)}+(nn-.5)*${rough.toFixed(3)},.04,1.);${wet ? 'roughnessFactor=mix(roughnessFactor,.42,uWet*.55);roughnessFactor=mix(roughnessFactor,.05,pud);' : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
normal=normalize(normal+mat3(viewMatrix)*vec3(gA.g-.5+(gB.g-.5)*.5,0.,gA.b-.5+(gB.b-.5)*.5)*${bump.toFixed(2)}${wet ? '*(1.-pud)' : ''}*smoothstep(60.,8.,length(vViewPosition)));`,
      )
      .replace(
        '#include <opaque_fragment>',
        wet
          ? `
if(uMirOn>.5&&pud>.01){vec4 mc=uMirM*vec4(vW,1.);vec2 rp=(vec2(n2(vW.xz*3.+uTime*.6),n2(vW.xz*3.+20.-uTime*.5))-.5)*.006;vec3 mr=texture2D(uMirror,mc.xy/mc.w+rp).rgb;
float fr=.04+.96*pow(1.-clamp(dot(normalize(cameraPosition-vW),vec3(0.,1.,0.)),0.,1.),4.);outgoingLight=mix(outgoingLight,totalDiffuse*.8+mr*min(1.,fr*1.1+.04),pud);}
#include <opaque_fragment>`
          : '#include <opaque_fragment>',
      );
  };
  return m;
}

export async function build({ quality }) {
  const g = new THREE.Group(),
    add = (geo, m) => {
      const o = new THREE.Mesh(geo, m);
      o.receiveShadow = true;
      g.add(o);
      return o;
    };
  const M = (map, o, amt, tint, wet = 0, rough = 0.1, bump = 0.7, sc = 0.8) =>
    vary(new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.6, ...o }), {
      amt,
      tint,
      wet,
      rough,
      bump,
      sc,
    });
  const grassT = noiseTex(
    '#6c7f3c',
    [
      ['#7f9347', 2600, 1, 5, 0.5],
      ['#54682c', 2600, 1, 4, 0.5],
      ['#a79a5c', 500, 1, 4, 0.4],
    ],
    512,
    7,
  );
  const lawnT = noiseTex(
    '#66803f',
    [
      ['#7c954a', 5000, 1, 3, 0.5],
      ['#4f6a30', 5000, 1, 3, 0.5],
      ['#9a9355', 500, 1, 3, 0.35],
    ],
    512,
    5,
  );
  const sandT = noiseTex(
    '#b79f77',
    [
      ['#c7b189', 2500, 1, 6, 0.4],
      ['#957f5c', 1800, 1, 4, 0.4],
      ['#7a6a50', 260, 1, 3, 0.7],
    ],
    512,
    6,
  );
  const asphT = noiseTex(
    '#5b5b5e',
    [
      ['#6e6e70', 9000, 0.5, 1.6, 0.5],
      ['#444447', 9000, 0.5, 1.6, 0.5],
      ['#50504f', 14, 20, 60, 0.25],
    ],
    512,
    5,
  );
  const concT = noiseTex(
    '#aaa59a',
    [
      ['#b9b5aa', 5000, 0.6, 2.5, 0.4],
      ['#8f8a7e', 4000, 0.6, 2.2, 0.35],
      ['#98917f', 22, 12, 60, 0.16],
    ],
    512,
    6,
  );
  const P = i => ({ polygonOffset: true, polygonOffsetFactor: -i, polygonOffsetUnits: -4 * i });
  const field = M(grassT, {}, 0.3, '1.45,1.2,1.15'),
    sand = M(sandT, P(1), 0.16),
    asph = M(asphT, { ...P(3), roughness: 0.84 }, 0.14, 0, 1, 0.16, 0.9, 1.6),
    conc = M(concT, P(2), 0.14, 0, 1, 0.12, 0.6, 0.7),
    lawn = M(lawnT, P(3), 0.16, '1.2,1.1,.95'),
    earth = M(sandT, { ...P(2), color: 0xd2ccae }, 0.24, '.8,.98,.62');
  const [gravC, gravH] = gravelTex(quality === 'low' ? 512 : 1024),
    gravel = M(
      gravC,
      { ...P(3), roughness: 0.97, vertexColors: true, bumpMap: gravH, bumpScale: 1.5 },
      0.3,
      '1.10,1.0,.84',
      0,
      0.05,
      0.4,
      0.55,
    ),
    stony = (geo, f = () => 1) => {
      const n = geo.attributes.position.count,
        c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = f(i);
        c.set([k, k * 0.985, k * 0.955], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return geo;
    };
  const base = add(new THREE.PlaneGeometry(14000, 14000), field);
  base.rotation.x = -Math.PI / 2;
  base.position.set(1200, -0.06, 3400);
  {
    const u = base.geometry.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14000, u.getY(i) * 14000);
  }

  // National Road 6: sandy shoulders, median, asphalt, markings
  const W = L.NR6_WIDTH;
  add(ribbon(L.NBF, 34, -0.03, 9), sand);
  add(ribbon(L.SBF, 30, -0.03, 8), sand);
  add(ribbon(L.NBF, 8, -0.01, -W / 2 - 2), lawn);
  add(ribbon(L.NBF, W, 0.02), asph);
  add(ribbon(L.SBF, W, 0.02), asph);
  // West route, roundabouts and side roads
  const we = L.path(L.WE),
    ew = L.path(L.EW);
  for (const [r, p] of [
    [L.WE, we],
    [L.EW, ew],
  ]) {
    add(ribbon(r, 24, -0.03, 6, 0, p.length), sand);
    add(ribbon(r, L.W_WIDTH, 0.02, 0, 0, p.length, true), asph);
  }
  add(ribbon(L.C_ROAD, 13, 0.019), asph);
  add(ribbon(L.C_ROAD, 26, -0.031), sand);
  for (const [p, w] of L.STUBS) {
    add(ribbon(p, w, 0.018), asph);
    add(ribbon(p, w + 14, -0.032), sand);
  }
  const ring = (k, sideWalk) => {
    const v = [],
      ix = [],
      n = 96,
      q = L[k];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.28319;
      for (const r of [q.r - q.w / 2, q.r + q.w / 2]) v.push([q.at[0] + Math.cos(a) * r, -q.at[1] + Math.sin(a) * r]);
      if (i) {
        const b = i * 2;
        ix.push(b - 2, b, b - 1, b - 1, b, b + 1);
      }
    }
    return planar(v, ix, 0.021);
  };
  for (const k of ['RING_W', 'RING_S']) {
    const q = L[k];
    add(ring(k), asph);
    add(disc(q.at[0], -q.at[1], q.r - q.w / 2, 0.012), lawn);
    add(disc(q.at[0], -q.at[1], q.r + q.w / 2 + 9, -0.029), sand);
  }
  // mouths of the southern roundabout, same asphalt as the ring so no patches show
  {
    const q = L.RING_S;
    for (const [d0, d1] of [
      [-9, 73],
      [131, 148],
      [186, 212],
      [238, 260],
    ]) {
      const v = [],
        ix = [],
        n = Math.ceil((d1 - d0) / 3);
      for (let i = 0; i <= n; i++) {
        const a = (d0 + ((d1 - d0) * i) / n) / 57.2958;
        for (const r of [68, 78]) v.push([q.at[0] + Math.cos(a) * r, -q.at[1] - Math.sin(a) * r]);
        if (i) {
          const b = i * 2;
          ix.push(b - 2, b - 1, b, b - 1, b + 1, b);
        }
      }
      add(planar(v, ix, 0.0205), asph);
    }
    add(
      poly(
        [
          [1752, -7090],
          [1760, -7079],
          [1797, -7049],
          [1770, -7043],
          [1744, -7046],
          [1728, -7050],
          [1737, -7066],
        ],
        0.0205,
      ),
      asph,
    );
  }
  add(
    ribbon(
      [
        [1795, -4757],
        [1845, -4744],
      ],
      26,
      0.021,
    ),
    asph,
  ); // boulevard meets NR6
  add(
    ribbon(
      [
        [243, 53],
        [228.7, 49],
      ],
      15,
      0.021,
    ),
    asph,
  );
  // Lane and campus
  add(ribbon(L.LANE, 12, -0.03), sand);
  add(ribbon(L.LANE, L.LANE_WIDTH, 0.024), conc);
  add(poly(L.RAISED[0], L.KERB), M(lawnT, {}, 0.16, '1.2,1.1,.95'));
  add(poly(L.RAISED[1], L.KERB), field);
  {
    const H = L.HILL,
      v = [[H.at[0], -H.at[1]]],
      idx = [],
      A = 48,
      N = 18;
    for (let j = 1; j <= N; j++)
      for (let i = 0; i < A; i++) {
        const a = (i / A) * 6.2832,
          r = (H.r * j) / N;
        v.push([H.at[0] + Math.cos(a) * r, -H.at[1] + Math.sin(a) * r]);
        const k = 1 + (j - 1) * A + i,
          n = 1 + (j - 1) * A + ((i + 1) % A);
        if (j === 1) idx.push(0, n, k);
        else idx.push(k - A, n - A, k, n - A, n, k);
      }
    const geo = planar(v, idx, 0),
      p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, L.KERB + 0.003 + L.hill(p.getX(i), p.getZ(i)));
    geo.computeVertexNormals();
    add(geo, field).castShadow = true;
  }
  {
    const K = new THREE.Group(),
      m = ['#c4c0b5', '#b7b3a8'].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.92 })); // precast kerb stones, one metre each
    for (const P of L.RAISED) {
      const cx = P.reduce((a, p) => a + p[0], 0) / P.length,
        cn = P.reduce((a, p) => a + p[1], 0) / P.length;
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.round(l),
          ux = (b[0] - a[0]) / l,
          un = (b[1] - a[1]) / l,
          s = (cx - a[0]) * -un + (cn - a[1]) * ux > 0 ? 1 : -1;
        for (let k = 0; k < n; k++) {
          const t = ((k + 0.5) / n) * l,
            o = new THREE.Mesh(new THREE.BoxGeometry(l / n - 0.012, 0.4, 0.2), m[k % 2]);
          o.position.set(a[0] + ux * t - un * s * 0.1, L.KERB + 0.022 - 0.2, -(a[1] + un * t + ux * s * 0.1));
          o.rotation.y = Math.atan2(un, ux);
          K.add(o);
        }
      });
    }
    g.add(bake(K));
  }
  const IDT = L.B.IDT,
    yard = [
      [8, -100],
      [72, -84],
      [66, -62],
      [2, -80],
    ];
  add(stony(poly(yard, 0.005)), gravel);
  for (const r of L.CAMPUS_ROADS) {
    const m = r.name === 'northlot' || r.name === 'court' ? conc : gravel,
      S = m === gravel ? stony : q => q;
    if (r.name === 'main') {
      // wheels have packed two pale tracks each way; loose stone lies between them and along the edges
      const e = [
        [-3, 0.78],
        [-2.4, 0.86],
        [-1.85, 1.2],
        [-1.2, 1.2],
        [-0.65, 0.88],
        [0, 0.8],
        [0.65, 0.88],
        [1.2, 1.2],
        [1.85, 1.2],
        [2.4, 0.86],
        [3, 0.78],
      ];
      for (let i = 1; i < e.length; i++) {
        const [a, ca] = e[i - 1],
          [b, cb] = e[i];
        add(
          stony(ribbon(r.pts, b - a, 0.027, (a + b) / 2), k => (k % 2 ? cb : ca)),
          gravel,
        );
      }
    } else add(S(ribbon(r.pts, r.w, 0.022)), m);
    if (r.name === 'main' || r.name === 'south')
      for (const p of L.path(r.pts).pts) add(S(disc(p[0], p[1], r.w / 2, 0.02)), m);
  }
  for (const r of L.CAMPUS_ROADS)
    if (r.name === 'main' || r.name === 'south') {
      // ragged edges, where gravel has crept over the grass
      const p = L.path(r.pts);
      for (const o of [-1, 1]) {
        const v = [],
          idx = [];
        for (let s = 0, i = 0; s < p.length; s += 0.22 + R() * 0.3, i++) {
          const w = r.w / 2,
            a = p.at(s, o * (w - 0.15)),
            b = p.at(s, o * (w + 0.02 + (L.raisedGap(a.x, a.z) > -0.9 ? 0.3 : R() * R() * 0.42)));
          v.push([a.x, a.z], [b.x, b.z]);
          if (i) {
            const k = i * 2;
            o > 0 ? idx.push(k - 2, k, k - 1, k - 1, k, k + 1) : idx.push(k - 2, k - 1, k, k - 1, k + 1, k);
          }
        }
        for (let i = 0; i < idx.length; i += 3) {
          const [a, b, c] = [v[idx[i]], v[idx[i + 1]], v[idx[i + 2]]];
          if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0)
            [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
        }
        add(
          stony(planar(v, idx, 0.018), () => 0.82),
          gravel,
        );
      }
    }
  if (quality !== 'low') {
    // stones kicked off the gravel on to the verge
    const spots = [];
    for (const r of L.CAMPUS_ROADS)
      if (['main', 'south', 'yard', 'iclot'].includes(r.name)) {
        const p = L.path(r.pts);
        for (let s = 1; s < p.length - 1; s += 0.16) {
          const o = (R() < 0.5 ? -1 : 1) * (r.w / 2 + (R() * R() * 0.9 - 0.12)),
            q = p.at(s, o);
          if (
            L.CAMPUS_ROADS.every(k => k === r || L.path(k.pts).nearest(q.x, q.z).d > k.w / 2 + 0.1) &&
            L.raisedGap(q.x, q.z) < -0.1
          )
            spots.push(q);
        }
      }
    const m = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1, 0),
        new THREE.MeshStandardMaterial({ roughness: 0.95 }),
        spots.length,
      ),
      X = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      C = new THREE.Color();
    spots.forEach((q, i) => {
      const k = 0.012 + R() * R() * 0.03,
        t = 0.42 + R() * 0.3;
      X.compose(
        new THREE.Vector3(q.x, 0.022 + k * 0.3, q.z),
        Q.setFromEuler(E.set(R() * 6, R() * 6, R() * 6)),
        new THREE.Vector3(k * 1.3, k * 0.8, k),
      );
      m.setMatrixAt(i, X);
      m.setColorAt(i, C.setRGB(t * 1.03, t, t * 0.93));
    });
    m.computeBoundingSphere();
    m.receiveShadow = true;
    g.add(m);
  }
  // Pavement round the buildings
  for (const [b, e] of [
    [L.B.IC, 5],
    [IDT, 4],
    [L.B.IDG, 3],
    [L.B.CAFE, 4],
  ]) {
    const c = Math.cos(b.rot),
      s = Math.sin(b.rot),
      hw = b.w / 2 + e,
      hd = b.d / 2 + e;
    add(
      poly(
        [
          [-hw, -hd],
          [hw, -hd],
          [hw, hd],
          [-hw, hd],
        ].map(([x, z]) => [b.at[0] + x * c + z * s, b.at[1] + x * s - z * c]),
        0.008,
      ),
      conc,
    );
  }

  {
    const b = L.B.IDG,
      c = Math.cos(b.rot),
      s = Math.sin(b.rot),
      z0 = b.d / 2,
      z1 = z0 + L.PROMENADE + 0.1;
    add(
      poly(
        [
          [-34, z0],
          [33.5, z0],
          [33.5, z1],
          [-36.5, z1],
        ].map(([x, z]) => [b.at[0] + x * c + z * s, b.at[1] + x * s - z * c]),
        0.012,
      ),
      conc,
    );
  } // the walk in front of IDG

  // Markings: merged quads
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e7de, roughness: 0.8, ...P(6) }),
    yellow = new THREE.MeshStandardMaterial({ color: 0xe0ae2b, roughness: 0.8, ...P(6) }),
    mk = new THREE.Group();
  const line = (pts, off, w, m, dash, gap, a = 0, b = 1e9) => {
    const p = L.path(pts);
    b = Math.min(b, p.length);
    if (!dash) return mk.add(new THREE.Mesh(ribbon(pts, w, 0.04, off, a, b), m));
    for (let s = a; s < b - dash; s += dash + gap) mk.add(new THREE.Mesh(ribbon(pts, w, 0.04, off, s, s + dash), m));
  };
  for (const r of [L.NBF, L.SBF]) {
    const p = L.path(r),
      u = p.nearest(238, -46).s,
      north = r === L.NBF,
      A = north ? 62 : 0,
      Z = north ? p.length : p.length - 66;
    line(r, 1.7, 0.13, white, 3, 6, A + 4, Z);
    line(r, -1.7, 0.13, white, 3, 6, A + 4, Z);
    line(r, 4.95, 0.14, white, 0, 0, A, Z);
    const j = p.nearest(1829, 4748).s;
    line(r, -4.95, 0.14, yellow, 0, 0, A, Math.min(j, u) - 14);
    line(r, -4.95, 0.14, yellow, 0, 0, Math.min(j, u) + 14, Math.max(j, u) - (j < u ? 8 : 14));
    line(r, -4.95, 0.14, yellow, 0, 0, Math.max(j, u) + (j < u ? 8 : 14), Z);
  }
  const lineUp = (pts, off, w, m, dash, gap) => {
    const p = L.path(pts),
      b = p.length;
    if (!dash) return mk.add(new THREE.Mesh(ribbon(pts, w, 0.04, off, 0, b, true), m));
    for (let s = 3; s < b - dash; s += dash + gap) {
      const q = p.at(s);
      if (Math.hypot(q.x - L.RING_W.at[0], q.z + L.RING_W.at[1]) > 48)
        mk.add(new THREE.Mesh(ribbon(pts, w, 0.04, off, s, s + dash, true), m));
    }
  };
  for (const r of [L.WE, L.EW]) {
    lineUp(r, 0, 0.13, white, 3, 6);
    lineUp(r, 4.4, 0.14, white);
    lineUp(r, -4.4, 0.14, yellow);
  }
  for (const k of ['RING_W', 'RING_S']) {
    const q = L[k],
      n = Math.round((6.28 * q.r) / 9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        c = [-1, 1].map(d => {
          const t = a + (d * 1.5) / q.r;
          return [q.at[0] + Math.cos(t) * q.r, q.at[1] + Math.sin(t) * q.r];
        });
      mk.add(new THREE.Mesh(ribbon(c, 0.13, 0.04), white));
    }
  }
  for (const at of L.JUNCTIONS)
    for (const pp of [L.NBF, L.SBF]) {
      const p = L.path(pp),
        s = p.nearest(at[0], -at[1]).s - 14;
      for (let o = -4.4; o < 4.6; o += 1.1) mk.add(new THREE.Mesh(ribbon(pp, 0.55, 0.041, o, s, s + 3), white));
      mk.add(new THREE.Mesh(ribbon(pp, W - 1, 0.041, 0, s - 1.6, s - 1.2), white));
    }
  // Bays in the north car park, and the goal bay
  const bay = (at, rot, w, d, m, y = 0.042) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    q.rotation.set(-Math.PI / 2, 0, rot);
    q.position.set(at[0], y, -at[1]);
    mk.add(q);
  };
  {
    const K = L.LOT1,
      lot = L.path(K.pts),
      a = Math.atan2(K.pts[1][1] - K.pts[0][1], K.pts[1][0] - K.pts[0][0]); // Car Park 1: a row of bays on each side of the aisle, with an arrow each way
    for (const [side, n] of [
      [-1, K.north],
      [1, K.south],
    ]) {
      for (let i = 0; i <= n; i++) {
        const q = lot.at(K.from + i * K.bay, side * K.off);
        bay([q.x, -q.z], a, 0.11, 5, white);
      }
      const m = lot.at(K.from + (n * K.bay) / 2, side * (K.off + 2.5));
      bay([m.x, -m.z], a, n * K.bay + 0.11, 0.11, white);
    }
    for (const [s, o, d] of [
      [13, 1.4, 1],
      [33, 1.4, 1],
      [19, -1.4, -1],
      [39, -1.4, -1],
    ]) {
      const q = lot.at(s, o),
        D = [Math.cos(a) * d, Math.sin(a) * d];
      bay([q.x, -q.z], a, 1.7, 0.16, white);
      for (const k of [-1, 1])
        bay([q.x + D[0] * 0.62 - D[1] * k * 0.2, -q.z + D[1] * 0.62 + D[0] * k * 0.2], a - k * 0.75, 0.75, 0.16, white);
    }
  }
  {
    const p = L.path(L.CAMPUS_ROADS.find(r => r.name === 'court').pts),
      joint = new THREE.MeshStandardMaterial({ color: 0x8d8a82, roughness: 0.95, ...P(5) }),
      a = L.VOLLEY.rot;
    for (let s = 5; s < p.length; s += 4.9) {
      const q = p.at(s);
      bay([q.x, -q.z], a - Math.PI / 2, 0.035, 9.9, joint, 0.034);
    }
  } // saw cuts in the slab
  {
    const V = L.VOLLEY,
      c = Math.cos(V.rot),
      s = Math.sin(V.rot),
      at = (x, y) => [V.at[0] + x * c - y * s, V.at[1] + x * s + y * c];
    for (const k of [-1, 1]) {
      bay(at((k * V.w) / 2, 0), V.rot, 0.08, V.d, white);
      bay(at(0, (k * V.d) / 2), V.rot, V.w, 0.08, white);
      bay(at(0, k * 2.5), V.rot, V.w, 0.06, white);
    }
  }
  const e = [Math.cos(L.PARK.rot), Math.sin(L.PARK.rot)],
    n = [-e[1], e[0]],
    pk = L.PARK;
  for (const k of [-1, 1]) {
    bay([pk.at[0] + (e[0] * k * pk.w) / 2, pk.at[1] + (e[1] * k * pk.w) / 2], pk.rot, 0.16, pk.d, yellow);
    bay([pk.at[0] + (n[0] * k * pk.d) / 2, pk.at[1] + (n[1] * k * pk.d) / 2], pk.rot, pk.w, 0.16, yellow);
  }
  {
    const we = L.path(L.WE),
      ew = L.path(L.EW),
      s = 1290,
      a = we.at(s, 5.4),
      b = ew.at(ew.nearest(we.at(s).x, we.at(s).z).s, 5.4),
      dk = new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.9, ...P(7) }),
      st = new THREE.MeshStandardMaterial({ color: 0x8d8b85, roughness: 0.5, metalness: 0.4, ...P(8) });
    for (const [w, y, m, d] of [
      [1.7, 0.046, dk, 0],
      [0.22, 0.05, st, 0],
    ])
      mk.add(
        new THREE.Mesh(
          ribbon(
            [
              [a.x, -a.z],
              [b.x, -b.z],
            ],
            w,
            y,
          ),
          m,
        ),
      );
  }
  g.add(bake(mk, { cast: false }));

  // Water: ditch under the bridge, Mekong to the east
  const water = M(null, { color: 0x55664a, ...P(2) }, 0.05, 0, 2, 0.02, 0.05),
    river = M(null, { color: 0x84745a, ...P(2) }, 0.05, 0, 2, 0.02, 0.05);
  add(
    poly(
      [
        [286, -99],
        [405, -66],
        [409, -78],
        [288, -110],
      ],
      -0.01,
    ),
    water,
  );
  add(poly(L.RIVER_E, -0.02), river);
  add(poly(L.RIVER_W, -0.02), river);
  g.traverse(o => {
    if (o.isMesh && o.geometry.attributes.position.count < 5000) ((o.matrixAutoUpdate = false), o.updateMatrix());
  });
  return { group: g, colliders: [] };
}
