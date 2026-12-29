// Vegetation, grass, campus props and students. Also the plant library that planting.js (southern route) uses.
// Every plant species is ONE geometry (bark + leaf cards share a texture atlas), so a species costs one draw call per chunk.
import * as THREE from 'three';
import { volleyGame } from './volley.js';
import * as L from '../../core/layout.js';
import { bake, texture } from '../../core/kit.js';

const TAU = Math.PI * 2,
  { sin, cos, sqrt, abs, max, min, PI } = Math;
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const uT = { value: 0 };
export const setWind = t => {
  uT.value = t;
};

// ------------------------------------------------------------------ texture atlas (4 x 4 tiles)
const TILE = {
  rain: 0,
  red: 1,
  broad: 2,
  small: 3,
  spray: 4,
  banana: 5,
  frond: 6,
  fan: 7,
  dense: 8,
  bark: 9,
  palmbark: 10,
  stem: 11,
  grass: 12,
  litter: 13,
  pink: 14,
  yellow: 15,
};
const N = 4;
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
function atlas(px) {
  const T = px / N,
    c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d', { willReadFrequently: true }),
    R = L.rng(5);
  // one leaf: dark half, lit half, pale midrib, darker foot; that is what makes it read as a leaf and feeds the normal map
  const leaf = (x, y, a, len, w, h, s, l, rib = 1) => {
    const dx = cos(a),
      dy = sin(a),
      nx = -dy * w,
      ny = dx * w,
      X = x + dx * len,
      Y = y + dy * len,
      mx = x + dx * len * 0.4,
      my = y + dy * len * 0.4;
    g.fillStyle = hsl(h, s, l * 0.82);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(mx + nx, my + ny, X, Y);
    g.quadraticCurveTo(mx - nx, my - ny, x, y);
    g.fill();
    g.fillStyle = hsl(h - 3, s, l * 1.14);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(mx + nx, my + ny, X, Y);
    g.quadraticCurveTo(mx + nx * 0.1, my + ny * 0.1, x, y);
    g.fill();
    if (rib && w > 5) {
      g.strokeStyle = hsl(h - 10, s * 0.7, min(80, l * 1.5));
      g.lineWidth = max(0.7, w * 0.07);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx * len * 0.93, y + dy * len * 0.93);
      g.stroke();
    }
  };
  const tile = (i, f) => {
    g.save();
    g.beginPath();
    g.rect((i % N) * T, ((i / N) | 0) * T, T, T);
    g.clip();
    g.translate((i % N) * T, ((i / N) | 0) * T);
    g.scale(T / 512, T / 512);
    f();
    g.restore();
  };
  const hue = (h, k = 0.06) => (R() < k ? 52 + R() * 14 : h); // a few yellowing leaves
  // A leafy branch: stalk enters at the bottom centre, side twigs fan out. put(x,y,angle,depth 0 back..1 front) draws the leaves at a node.
  const branch = (put, { twigs = 13, len = 205, step = 9, lean = 0.95 } = {}) => {
    for (const layer of [0, 1])
      for (let k = 0; k < twigs; k++) {
        const t = (k + R()) / twigs,
          sx = 256 + sin(t * 3 + layer) * 13,
          sy = 500 - t * 330,
          side = k & 1 ? 1 : -1;
        let a = -PI / 2 + side * (lean + 0.3 - t * 0.85 + (R() - 0.5) * 0.3),
          x = sx,
          y = sy;
        const n = (len * (0.62 + 0.5 * sin(clamp(t * 0.8 + 0.15) * PI)) * (0.8 + R() * 0.3)) / step;
        g.strokeStyle = layer ? '#75603f' : '#4a3d29';
        g.lineWidth = 2.4;
        for (let i = 0; i < n; i++) {
          const X = x + cos(a) * step,
            Y = y + sin(a) * step;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(X, Y);
          g.stroke();
          x = X;
          y = Y;
          a += (R() - 0.5) * 0.16 - side * 0.012;
          if (x < 22 || x > 490 || y < 22) break;
          put(x, y, a, layer * 0.6 + R() * 0.4, i / n);
        }
      }
    g.strokeStyle = '#6b573a';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(256, 512);
    g.quadraticCurveTo(272, 340, 256, 180);
    g.stroke();
  };
  // rain tree: feathery twigs with pairs of small oblong leaflets
  const twigs = () => {
    for (let k = 0; k < 7; k++) {
      const a = -PI * (0.1 + 0.8 * R());
      g.strokeStyle = '#5d4c36';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(256, 512);
      g.quadraticCurveTo(256, 330, 256 + cos(a) * 190, 300 + sin(a) * 230);
      g.stroke();
    }
  };
  const spot = () => {
    const a = R() * TAU,
      r = sqrt(R()) * (205 + 34 * sin(a * 5 + 1) + 22 * sin(a * 9)) * 0.86;
    return [256 + cos(a) * r, 262 + sin(a) * r, a];
  }; // inside an uneven outline
  tile(TILE.rain, () => {
    twigs();
    for (let k = 0; k < 96; k++) {
      const q = k / 96;
      let [x, y, a] = spot();
      a += (R() - 0.5) * 2.2;
      const h = hue(74 + R() * 20, 0.04),
        l = 24 + q * 24 + R() * 8,
        n = 6 + R() * 5;
      for (let i = 0; i < n; i++) {
        x += cos(a) * 7;
        y += sin(a) * 7;
        if (x < 24 || x > 488 || y < 24 || y > 488) break;
        const z = 11 + 8 * sin(((i + 1) / n) * PI);
        for (const e of [-1, 1]) leaf(x, y, a + e * 1.1, z, 5.4, h, 47, l + R() * 5, 0);
      }
    }
  });
  tile(TILE.broad, () => {
    twigs();
    for (let k = 0; k < 175; k++) {
      const q = k / 175,
        [x, y, a] = spot(),
        z = 40 + R() * 20;
      leaf(x, y, a + (R() - 0.5) * 2.4, z, z * 0.3, hue(82 + R() * 20), 47, 20 + q * 25 + R() * 7);
    }
  });
  const smallBranch = () => {
    for (let k = 0; k < 8; k++) {
      const a = -PI * (0.1 + 0.8 * R());
      g.strokeStyle = '#64523a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(256, 512);
      g.quadraticCurveTo(256, 330, 256 + cos(a) * 190, 300 + sin(a) * 230);
      g.stroke();
    } // twiggy tuft, leaves at every angle
    for (let k = 0; k < 430; k++) {
      const q = k / 430,
        a = R() * TAU,
        r = sqrt(R()) * (205 + 34 * sin(a * 5 + 1) + 22 * sin(a * 9)) * 0.86,
        z = 23 + R() * 13;
      leaf(
        256 + cos(a) * r,
        262 + sin(a) * r,
        a + (R() - 0.5) * 3,
        z,
        z * 0.38,
        hue(80 + R() * 20, 0.03),
        46,
        19 + q * 25 + R() * 8,
      );
    }
  };
  tile(TILE.small, smallBranch);
  const bloom = (h0, h1, s, l, n, r) => {
    smallBranch();
    for (let k = 0; k < n; k++) {
      const a = -PI * R(),
        q = sqrt(R()) * 200,
        X = 256 + cos(a) * q * 0.95,
        Y = 330 + sin(a) * q * 1.2,
        h = lerp(h0, h1, R());
      for (let j = 0; j < 3 + R() * 4; j++) {
        const x = X + (R() - 0.5) * 38,
          y = Y + (R() - 0.5) * 38,
          z = r * (0.7 + R() * 0.6),
          o = R() * 6;
        if (x < 24 || x > 488 || y < 24) continue;
        for (let p = 0; p < 5; p++) leaf(x, y, o + (p * TAU) / 5, z, z * 0.55, h, s, l * (0.72 + R() * 0.45), 0);
        g.fillStyle = hsl(50, 80, 66);
        g.beginPath();
        g.arc(x, y, z * 0.16, 0, 7);
        g.fill();
      }
    }
  };
  tile(TILE.red, () => bloom(352, 368, 76, 46, 60, 15));
  tile(TILE.pink, () => bloom(318, 334, 66, 55, 58, 14));
  tile(TILE.yellow, () => bloom(44, 53, 88, 52, 66, 14));
  // tiered tree: flat spray seen from above
  tile(TILE.spray, () =>
    branch(
      (x, y, a, d) => {
        for (let j = 0; j < 3; j++) {
          const z = 15 + R() * 10;
          leaf(x, y, a + (R() - 0.5) * 2.7, z, z * 0.42, hue(76 + R() * 20, 0.05), 48, 27 + d * 22 + R() * 7, 0);
        }
      },
      { twigs: 17, len: 235, step: 11, lean: 1.0 },
    ),
  );
  // banana leaf: one long blade with wind splits
  tile(TILE.banana, () => {
    for (const s of [-1, 1]) {
      let cut = 0;
      for (let y = 474; y > 24; y -= 4) {
        const t = (500 - y) / 480;
        if (R() < 0.045) cut = (1 + R() * 2) | 0;
        const w =
            172 * Math.pow(sin(clamp(t * 0.93 + 0.05) * PI), 0.55) * (cut-- > 0 ? 0.25 + R() * 0.4 : 0.96 + R() * 0.04),
          dry = R() < 0.1,
          gr = g.createLinearGradient(256, 0, 256 + s * w, 0),
          l = 30 + R() * 9 + (s > 0 ? 4 : 0);
        gr.addColorStop(0, hsl(76, 48, l + 8));
        gr.addColorStop(0.75, hsl(86, 48, l));
        gr.addColorStop(1, dry ? hsl(38, 42, 44) : hsl(80, 46, l - 2));
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(256, y + 4);
        g.lineTo(256 + s * w, y - 31);
        g.lineTo(256 + s * w, y - 36);
        g.lineTo(256, y - 2);
        g.fill();
      }
    }
    g.strokeStyle = '#6f7d3a';
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(256, 512);
    g.lineTo(256, 24);
    g.stroke();
    g.strokeStyle = '#c2cd8a';
    g.lineWidth = 7;
    g.stroke();
  });
  // coconut / areca frond
  tile(TILE.frond, () => {
    for (const layer of [0, 1])
      for (let y = 486; y > 26; y -= 5.5) {
        const t = (500 - y) / 480,
          w = 220 * Math.pow(sin(clamp(t * 0.8 + 0.17) * PI), 0.6);
        for (const s of [-1, 1])
          leaf(
            256,
            y,
            -PI / 2 + s * (1.25 - t * 0.6 + (R() - 0.5) * 0.22),
            w * (0.85 + R() * 0.15),
            7.5,
            hue(74 + R() * 18, 0.05),
            44,
            21 + layer * 14 + R() * 10,
          );
      }
    g.strokeStyle = '#a49d58';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(256, 512);
    g.lineTo(256, 34);
    g.stroke();
  });
  // fan palm leaf: stiff pleated segments, split half way
  tile(TILE.fan, () => {
    for (let i = 0; i <= 46; i++) {
      const t = (i / 46) * 2 - 1,
        a = -PI / 2 + t * 2.2,
        r = (222 - 34 * t * t) * (0.9 + R() * 0.1),
        l = 25 + R() * 9 + (i & 1) * 9;
      leaf(256, 292, a, r, 15, 84 + R() * 14, 30, l);
      if (R() < 0.3)
        leaf(256 + cos(a) * r * 0.8, 292 + sin(a) * r * 0.8, a + (R() - 0.5) * 0.5, r * 0.2, 4, 45, 34, 48, 0);
    }
    g.fillStyle = hsl(72, 32, 44);
    g.beginPath();
    g.arc(256, 292, 15, 0, 7);
    g.fill();
    g.strokeStyle = '#8b8a50';
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(256, 512);
    g.lineTo(256, 290);
    g.stroke();
  });
  // clipped foliage, opaque
  tile(TILE.dense, () => {
    g.fillStyle = hsl(96, 40, 9);
    g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 8200; k++) {
      const q = k / 8200,
        z = 11 + R() * 8;
      leaf(R() * 512, R() * 512, R() * TAU, z, z * 0.4, hue(78 + R() * 22, 0.03), 46, 14 + q * 26 + R() * 9, 0);
    }
  });
  tile(TILE.bark, () => {
    g.fillStyle = '#6f5f4e';
    g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 2600; k++) {
      const x = R() * 512,
        y = R() * 540 - 30,
        dark = R() < 0.5,
        l = dark ? 13 + R() * 14 : 38 + R() * 22,
        h = 20 + R() * 40;
      g.strokeStyle = `hsla(${26 + R() * 14},${10 + R() * 12}%,${l}%,${dark ? 0.6 : 0.42})`;
      g.lineWidth = dark ? 1 + R() * 3 : 2 + R() * 6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (R() - 0.5) * 9, y + h * 0.5);
      g.lineTo(x + (R() - 0.5) * 9, y + h);
      g.stroke();
    }
    for (let k = 0; k < 46; k++) {
      const x = R() * 512,
        y = R() * 512,
        r = 6 + R() * 26;
      g.fillStyle = `hsla(${R() < 0.5 ? 90 : 60},${8 + R() * 10}%,${50 + R() * 18}%,.22)`;
      for (let j = 0; j < 9; j++) {
        g.beginPath();
        g.arc(x + (R() - 0.5) * r * 1.6, y + (R() - 0.5) * r * 2, r * (0.15 + R() * 0.4), 0, 7);
        g.fill();
      }
    }
  }); // lichen
  tile(TILE.palmbark, () => {
    g.fillStyle = '#7c7263';
    g.fillRect(0, 0, 512, 512);
    for (let y = -20; y < 520; y += 19)
      for (let x = -20; x < 520; x += 46) {
        const o = (((y / 19) | 0) & 1) * 23,
          l = 34 + R() * 20;
        g.fillStyle = hsl(33, 11, l);
        g.beginPath();
        g.moveTo(x + o, y);
        g.lineTo(x + o + 23, y + 21 + R() * 6);
        g.lineTo(x + o + 46, y);
        g.lineTo(x + o + 40, y - 9);
        g.lineTo(x + o + 6, y - 9);
        g.fill();
        g.strokeStyle = 'rgba(28,22,15,.75)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(x + o, y);
        g.lineTo(x + o + 23, y + 22);
        g.lineTo(x + o + 46, y);
        g.stroke();
      }
    for (let k = 0; k < 900; k++) {
      g.fillStyle = `rgba(${R() < 0.5 ? '30,24,16' : '180,165,140'},${R() * 0.3})`;
      g.fillRect(R() * 512, R() * 512, 2, 6 + R() * 30);
    }
  });
  tile(TILE.stem, () => {
    for (let x = 0; x < 512; x += 6) {
      g.fillStyle = hsl(62 + R() * 22, 30, 34 + R() * 17);
      g.fillRect(x, 0, 7, 512);
    }
    for (let k = 0; k < 90; k++) {
      g.fillStyle = `rgba(${R() < 0.6 ? '92,62,34' : '40,36,20'},${0.25 + R() * 0.4})`;
      const w = 8 + R() * 30;
      g.fillRect(R() * 512, R() * 512, w, 40 + R() * 170);
    }
  });
  // grass: fine bent blades of uneven height, straw-coloured tips and a few dry stalks
  tile(TILE.grass, () => {
    for (let k = 0; k < 135; k++) {
      const q = k / 135,
        x = 34 + R() * 444,
        H = (0.32 + R() * R() * 0.66) * 455 * (1 - (0.35 * abs(x - 256)) / 256),
        b = (R() - 0.5) * 120,
        w = 3.4 + R() * 3.6,
        dry = R() < 0.13,
        l = 23 + q * 15 + R() * 8,
        gr = g.createLinearGradient(0, 512, 0, 512 - H);
      gr.addColorStop(0, dry ? hsl(48, 30, l) : hsl(86, 42, l * 0.62));
      gr.addColorStop(0.55, dry ? hsl(46, 38, l + 22) : hsl(80 + R() * 14, 46, l + 3));
      gr.addColorStop(1, dry ? hsl(44, 42, l + 30) : hsl(62 + R() * 14, 44, l + 16));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - w, 512);
      g.quadraticCurveTo(x - w * 0.8 + b * 0.2, 512 - H * 0.6, x + b, 512 - H);
      g.quadraticCurveTo(x + w * 0.9 + b * 0.25, 512 - H * 0.55, x + w, 512);
      g.fill();
    }
  });
  tile(TILE.litter, () => {
    for (let k = 0; k < 120; k++) {
      const a = R() * TAU,
        r = sqrt(R()) * 215,
        z = 17 + R() * 18,
        q = R();
      leaf(
        256 + cos(a) * r,
        256 + sin(a) * r,
        R() * TAU,
        z,
        z * 0.36,
        q < 0.5 ? 26 + R() * 10 : q < 0.85 ? 42 + R() * 9 : 74,
        32 + R() * 18,
        24 + R() * 24,
      );
    }
    g.strokeStyle = '#4e3c28';
    for (let k = 0; k < 9; k++) {
      const x = 90 + R() * 330,
        y = 90 + R() * 330,
        a = R() * 6;
      g.lineWidth = 2 + R() * 2;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + cos(a) * 60, y + sin(a) * 60);
      g.stroke();
    }
  });
  // give transparent texels a leaf colour, otherwise mip-mapping draws dark outlines round every leaf
  const d = g.getImageData(0, 0, px, px).data,
    A = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 24) {
      A[i] = 66;
      A[i + 1] = 84;
      A[i + 2] = 36;
    } else {
      A[i] = d[i];
      A[i + 1] = d[i + 1];
      A[i + 2] = d[i + 2];
    }
    A[i + 3] = a;
  }
  const make = (D, w) => {
    const t = new THREE.DataTexture(D, w, w, THREE.RGBAFormat);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  // normal map from the painted relief (light = raised), half size
  const n = px >> 1,
    H = new Float32Array(n * n),
    B = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let s = 0;
      for (const o of [0, 4, px * 4, px * 4 + 4]) {
        const i = (y * 2 * px + x * 2) * 4 + o;
        s += (d[i] * 0.4 + d[i + 1] * 0.6) * d[i + 3];
      }
      H[y * n + x] = s / 260100;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = y * n + x,
        u = H[y * n + min(n - 1, x + 1)] - H[y * n + max(0, x - 1)],
        v = H[min(n - 1, y + 1) * n + x] - H[max(0, y - 1) * n + x];
      B[i * 4] = clamp(128 - u * 330, 0, 255);
      B[i * 4 + 1] = clamp(128 - v * 330, 0, 255);
      B[i * 4 + 2] = 255;
      B[i * 4 + 3] = 255;
    }
  const map = make(A, px);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, nrm: make(B, n) };
}

// Wind sway, unflipped (bent) normals with relief, mip-compensated alpha so distant crowns do not thin out, and leaf translucency.
// The translucency sits inside RE_Direct: directLight.color already holds the shadow factor, whichever light type calls it.
let leafCache = {};
export function leafMaterial(quality = 'high') {
  const px = quality === 'low' ? 1024 : 2048;
  if (leafCache[px]) return leafCache[px];
  const { map, nrm } = atlas(px),
    m = new THREE.MeshStandardMaterial({
      map,
      alphaTest: 0.42,
      alphaToCoverage: true,
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.7,
    });
  m.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.uniforms.uNrm = { value: nrm };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uT;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
 { vec2 o=instanceMatrix[3].xz; float p=uT*1.15+o.x*.13+o.y*.17;
   vec2 w=vec2(sin(p)+.45*sin(p*2.3+1.),.7*cos(p*.83)+.35*sin(p*2.9));
   float f=sin(uT*3.7+dot(position,vec3(2.1,1.3,1.7))+o.x);
   transformed.xz+=aSway*(w+.35*f); transformed.y+=aSway*.3*f; }
#endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNrm;')
      .replace(
        '#include <normal_fragment_begin>',
        `float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;
 { float k=smoothstep(45.,6.,length(vViewPosition)); if(k>0.){ vec2 r=texture2D(uNrm,vMapUv).xy*2.-1.; vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 t0=dFdx(vMapUv),t1=dFdy(vMapUv);
   vec3 T=q0*t1.y-q1*t0.y,B=q1*t0.x-q0*t1.x; float l=max(dot(T,T),dot(B,B)); if(l>0.){ float j=inversesqrt(l)*sign(t0.x*t1.y-t0.y*t1.x); normal=normalize(normal+(T*r.x+B*r.y)*j*k*1.1); } } }`,
      )
      .replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
void RE_Direct_Leaf(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 RE_Direct_Physical(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
 vec3 c=material.diffuseColor; float leaf=smoothstep(.02,.22,(c.g-c.r)/max(c.g,.001)); // bark is brown, so it gets none
 float through=saturate(dot(-directLight.direction,geometryViewDir)); through*=through*through;
 float wrap=saturate(.45-.55*dot(geometryNormal,directLight.direction));
 reflectedLight.directDiffuse+=directLight.color*c*vec3(1.3,1.,.32)*RECIPROCAL_PI*leaf*(.85*through+.3*wrap);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Leaf`,
      )
      .replace(
        '#include <alphatest_fragment>',
        `
 { vec2 tx=vMapUv*vec2(textureSize(map,0)); vec2 a=dFdx(tx),b=dFdy(tx); float lod=max(0.,.5*log2(max(max(dot(a,a),dot(b,b)),1e-6))); diffuseColor.a*=1.+lod*.2; }
#include <alphatest_fragment>`,
      );
  };
  return (leafCache[px] = m);
}

// ------------------------------------------------------------------ geometry builder
class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.s = [];
    this.i = [];
  }
  vert(p, n, u, v, c, s, tile) {
    const e = 0.035;
    if (tile !== undefined) {
      u = ((tile % N) + e + clamp(u) * (1 - 2 * e)) / N;
      v = (((tile / N) | 0) + e + (1 - clamp(v)) * (1 - 2 * e)) / N;
    }
    this.p.push(p.x, p.y, p.z);
    this.n.push(n.x, n.y, n.z);
    this.u.push(u, v);
    if (Array.isArray(c)) this.c.push(c[0], c[1], c[2]);
    else this.c.push(c, c, c);
    this.s.push(s);
    return this.p.length / 3 - 1;
  }
  tube(P, r, sides, tile, col = 1, sway = 0) {
    // tapered tube through points; bark is mirrored lengthways every ring
    let prev = null;
    const X = V3(),
      Y = V3(),
      d = V3();
    P.forEach((p, k) => {
      d.copy(P[min(k + 1, P.length - 1)])
        .sub(P[max(k - 1, 0)])
        .normalize();
      X.set(1, 0, 0.01).addScaledVector(d, -d.x).normalize();
      if (abs(d.x) > 0.9) X.set(0, 0, 1).addScaledVector(d, -d.z).normalize();
      Y.crossVectors(d, X);
      const row = [];
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * TAU,
          n = V3().addScaledVector(X, cos(a)).addScaledVector(Y, sin(a)),
          q = r[k] * (k === 0 && r[k] > 0.3 ? 1 + 0.22 * sin(j * 2.4) : 1); // buttressed foot
        row.push(
          this.vert(
            p.clone().addScaledVector(n, q),
            n,
            j / sides,
            k % 2,
            Array.isArray(col) ? col[k] : col,
            (sway * k) / (P.length - 1),
            tile,
          ),
        );
      }
      if (prev)
        for (let j = 0; j < sides; j++) this.i.push(prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]);
      prev = row;
    });
  }
  card(c, x, y, w, h, tile, nf, col, sway, sway1 = sway) {
    // quad centred on c; nf(point) gives its bent normal; the stalk is at -y
    const v = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([a, b]) => {
      const p = c
        .clone()
        .addScaledVector(x, (a * w) / 2)
        .addScaledVector(y, (b * h) / 2);
      return this.vert(p, nf(p), (a + 1) / 2, (b + 1) / 2, col, b < 0 ? sway : sway1, tile);
    });
    this.i.push(v[0], v[1], v[2], v[0], v[2], v[3]);
  }
  blade(base, az, el, len, w, droop, seg, tile, col, sway, fold = 0.25) {
    // arching strip with a V fold: palm fronds, banana leaves
    const side = V3(-sin(az), 0, cos(az));
    let p = base.clone(),
      prev = null,
      e = el;
    for (let k = 0; k <= seg; k++) {
      const t = k / seg,
        d = V3(cos(az) * cos(e), sin(e), sin(az) * cos(e)),
        up = V3().crossVectors(side, d);
      if (up.y < 0) up.negate();
      const row = [-1, 0, 1].map(s =>
        this.vert(
          p
            .clone()
            .addScaledVector(side, (s * w) / 2)
            .addScaledVector(up, -abs(s) * w * fold),
          up
            .clone()
            .addScaledVector(side, s * 0.45)
            .add(V3(0, 0.4, 0))
            .normalize(),
          (s + 1) / 2,
          t,
          col * (0.72 + 0.28 * min(1, t * 2 + 0.2)),
          sway * t * t,
          tile,
        ),
      );
      if (prev) for (const j of [0, 1]) this.i.push(prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]);
      prev = row;
      p = p.clone().addScaledVector(d, len / seg);
      e -= droop / seg;
    }
  }
  done() {
    const g = new THREE.BufferGeometry(),
      f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.p, 3);
    f('normal', this.n, 3);
    f('uv', this.u, 2);
    f('color', this.c, 3);
    f('aSway', this.s, 1);
    g.setIndex(this.i);
    return g;
  }
}
const tone = (R, k, v = 0.13) => {
  const w = (R() - 0.5) * 2 * v,
    b = k * (1 + (R() - 0.5) * v * 1.6);
  return [b * (1 + w), b, b * (1 - abs(w))];
};
// A leafy pad on a dome. Two card families: tangent ones cover, radial ones grow outward as real branches and break up the outline.
function pad(G, R, c, rx, ry, count, size, tiles, crown, under = 0.25, out = 0.5) {
  for (let k = 0; k < count; k++) {
    const a = k * 2.39996 + R() * 0.8,
      y = lerp(-under, 1, (k + R()) / count),
      q = sqrt(max(0, 1 - y * y)),
      rad = (k / count) % 0.1 < 0.1 * out,
      f = rad ? 0.66 + R() * 0.2 : 0.74 + R() * 0.2,
      s = size * (0.72 + R() * 0.5);
    const o = V3(cos(a) * q, y, sin(a) * q),
      p = V3(c.x + o.x * rx * f, c.y + o.y * ry * f, c.z + o.z * rx * f);
    let x, yv;
    if (rad) {
      yv = o
        .clone()
        .add(V3((R() - 0.5) * 0.9, (R() - 0.35) * 0.7, (R() - 0.5) * 0.9))
        .normalize();
      x = V3(R() - 0.5, (R() - 0.5) * 0.5, R() - 0.5)
        .cross(yv)
        .normalize();
      p.addScaledVector(yv, s * 0.3);
    } else {
      const n = o
        .clone()
        .add(V3(R() - 0.5, R() * 0.9, R() - 0.5))
        .normalize();
      x = V3(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(n)
        .normalize();
      yv = V3().crossVectors(n, x);
    }
    const ao = (0.56 + 0.5 * clamp(((y + under) / (1 + under)) * 1.25)) * (rad ? 1.06 : 0.94);
    G.card(
      p,
      x,
      yv,
      s,
      s,
      tiles[k % tiles.length],
      v => {
        const m = V3((v.x - c.x) / rx, ((v.y - c.y) / ry) * 0.9 + 0.35, (v.z - c.z) / rx).normalize();
        return m
          .add(
            V3(v.x - crown.x, (v.y - crown.y) * 1.5, v.z - crown.z)
              .normalize()
              .multiplyScalar(0.7),
          )
          .normalize();
      },
      tone(R, ao),
      0.03,
      0.03 + 0.05 * q,
    );
  }
}
const twig = (G, a, b, r, R, sag = 0.25) => {
  const m = a
    .clone()
    .lerp(b, 0.5)
    .add(V3((R() - 0.5) * 0.3, sag * a.distanceTo(b) * 0.3, (R() - 0.5) * 0.3));
  G.tube([a, m, b], [r, r * 0.7, r * 0.3], r > 0.06 ? 5 : 3, TILE.bark, [0.8, 0.68, 0.5]);
};

// ------------------------------------------------------------------ species
function rainTree() {
  // about 14 m wide, 10 m high at scale 1
  const G = new Geo(),
    R = L.rng(11),
    fork = V3(0.15, 2.7, -0.1),
    crown = V3(0, 5.6, 0),
    n = 7;
  G.tube(
    [V3(0, -0.2, 0), V3(0.02, 0.3, 0), V3(0.08, 1.1, -0.03), V3(0.13, 1.9, -0.09), fork],
    [0.68, 0.45, 0.37, 0.345, 0.37],
    10,
    TILE.bark,
    [0.55, 0.8, 0.9, 0.9, 0.85],
  );
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (R() - 0.5) * 0.35,
      r = 4.35 + R() * 0.7,
      h = 7 + R() * 0.8,
      end = V3(cos(a) * r, h, sin(a) * r);
    if (i % 2 === 0 || i === 5) {
      const m = V3(cos(a + 0.16) * r * 0.34, 4.35 + R() * 0.4, sin(a + 0.16) * r * 0.34),
        q = V3(cos(a - 0.1) * r * 0.68, 6.0, sin(a - 0.1) * r * 0.68);
      G.tube(
        [V3(0.12, 2.35, -0.08), V3(cos(a) * r * 0.15, 3.45, sin(a) * r * 0.15), m, q, end],
        [0.27, 0.205, 0.16, 0.1, 0.035],
        6,
        TILE.bark,
        [0.8, 0.82, 0.78, 0.62, 0.45],
      );
      const b = a + 0.62;
      G.tube(
        [m, V3(cos(b) * r * 0.62, 5.8, sin(b) * r * 0.62), V3(cos(b) * r * 0.95, h, sin(b) * r * 0.95)],
        [0.125, 0.075, 0.025],
        5,
        TILE.bark,
        [0.72, 0.58, 0.45],
      );
      for (let k = 0; k < 3; k++) {
        const t = a + (R() - 0.5) * 1.3;
        twig(
          G,
          k ? q : m,
          V3(cos(t) * r * (0.5 + R() * 0.35), 6.6 + R() * 0.7, sin(t) * r * (0.5 + R() * 0.35)),
          0.05,
          R,
        );
      }
    }
    pad(G, R, end.clone().add(V3(0, -0.1, 0)), 2.6, 1.25, 46, 2.05, [TILE.rain], crown);
  }
  G.tube([V3(0.1, 2.6, 0), V3(0.4, 5, 0.3), V3(0.1, 7.8, 0)], [0.2, 0.13, 0.04], 5, TILE.bark, [0.8, 0.66, 0.45]);
  pad(G, R, V3(0.2, 8.2, 0), 3.35, 1.5, 70, 2.2, [TILE.rain], crown, 0.1);
  return G.done();
}
function tieredTree() {
  // Terminalia, about 6.6 m high, 5.8 m wide
  const G = new Geo(),
    R = L.rng(23),
    tiers = [
      [2, 2.9],
      [2.95, 2.65],
      [3.85, 2.25],
      [4.7, 1.8],
      [5.45, 1.3],
      [6.1, 0.8],
    ];
  G.tube(
    [V3(0, -0.1, 0), V3(0.02, 0.5, 0), V3(0.03, 2, 0.02), V3(-0.02, 4.2, 0), V3(0, 6.4, 0)],
    [0.17, 0.12, 0.1, 0.07, 0.025],
    8,
    TILE.bark,
    [0.8, 1.05, 1.05, 0.9, 0.8],
  );
  tiers.forEach(([y, r], t) => {
    const n = t < 3 ? 7 : t < 5 ? 6 : 4,
      o = R() * TAU,
      nf = v => V3(v.x * 0.22, 1, v.z * 0.22).normalize();
    for (let i = 0; i < n; i++) {
      const a = o + ((i + (R() - 0.5) * 0.45) / n) * TAU,
        d = V3(cos(a), 0.04 + R() * 0.12, sin(a)).normalize(),
        s = V3(-sin(a), (R() - 0.5) * 0.3, cos(a)).normalize(),
        l = r * (0.76 + R() * 0.34);
      if (t < 5)
        G.tube(
          [
            V3(0, y - 0.16, 0),
            V3(cos(a + 0.05) * l * 0.45, y - 0.02, sin(a + 0.05) * l * 0.45),
            V3(cos(a) * l * 0.9, y + 0.06, sin(a) * l * 0.9),
          ],
          [0.036, 0.024, 0.006],
          3,
          TILE.bark,
          0.75,
        );
      G.card(
        V3(0, y, 0).addScaledVector(d, l * 0.55),
        s,
        d,
        l * 0.95,
        l * 1.05,
        TILE.spray,
        nf,
        tone(R, 1),
        0.005 * r,
        0.03 * r,
      );
      if (t < 5)
        for (let k = 0; k < 4; k++) {
          const b = a + (R() - 0.5) * 0.9,
            q = l * (0.4 + R() * 0.5),
            z = 1.0 * (0.6 + r * 0.14),
            dd = V3(cos(b), (R() - 0.45) * 0.8, sin(b)).normalize(),
            ss = V3(-sin(b), (R() - 0.5) * 1.3, cos(b)).normalize();
          G.card(
            V3(cos(b) * q, y + (R() - 0.3) * 0.16, sin(b) * q),
            ss,
            dd,
            z,
            z,
            TILE.spray,
            nf,
            tone(R, 0.86 + R() * 0.2),
            0.02 * r,
          );
        }
    }
  });
  return G.done();
}
function streetTree(dense = 1, tile = TILE.broad, seed = 31) {
  // broadleaf, about 7 m high
  const G = new Geo(),
    R = L.rng(seed),
    crown = V3(0, 3.9, 0),
    F = V3(-0.04, 2.2, 0.05);
  G.tube(
    [V3(0, -0.15, 0), V3(0.03, 0.35, 0), V3(0.05, 1.1, 0), F],
    [0.24, 0.155, 0.135, 0.14],
    8,
    TILE.bark,
    [0.7, 0.95, 1, 0.9],
  );
  const P = [
    [0.1, 5.6, 0, 1.75, 1.45, 29],
    [1.4, 4.4, 0.5, 1.5, 1.2, 22],
    [-1.25, 4.6, 0.9, 1.45, 1.15, 22],
    [-0.1, 4.15, -1.5, 1.5, 1.15, 22],
  ];
  for (const [x, y, z, r, h, n] of P) {
    const c = V3(x, y, z),
      m = V3(x * 0.5, 3.35, z * 0.5);
    G.tube([F.clone().add(V3(0, -0.15, 0)), m, c], [0.105, 0.07, 0.02], 5, TILE.bark, [0.85, 0.7, 0.5]);
    for (let k = 0; k < 2; k++) {
      const a = R() * TAU;
      twig(G, m, V3(x + cos(a) * r * 0.7, y + (R() - 0.3) * h * 0.6, z + sin(a) * r * 0.7), 0.034, R);
    }
    pad(G, R, c, r, h, (n * dense) | 0, 1.68, [tile], crown, 0.55);
  }
  return G.done();
}
function youngTree() {
  // newly planted, held by three stakes
  const G = new Geo(),
    R = L.rng(37),
    crown = V3(0, 2.7, 0);
  G.tube(
    [V3(0, -0.1, 0), V3(0.03, 1.3, 0), V3(-0.02, 2.5, 0.03), V3(0.02, 3.7, 0)],
    [0.06, 0.045, 0.035, 0.012],
    6,
    TILE.bark,
    [0.9, 1.1, 1, 0.8],
  );
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.4;
    G.tube(
      [V3(cos(a) * 0.62, -0.05, sin(a) * 0.62), V3(-cos(a) * 0.03, 1.75, -sin(a) * 0.03)],
      [0.028, 0.024],
      4,
      TILE.stem,
      [0.9, 1.1],
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      y = 2.1 + i * 0.27,
      e = V3(cos(a) * (0.95 - i * 0.08), y + 0.55, sin(a) * (0.95 - i * 0.08));
    twig(G, V3(0, y - 0.1, 0), e, 0.018, R, 0.1);
    pad(G, R, e, 0.5, 0.4, 9, 0.82, [TILE.small], crown, 0.6, 0.7);
  }
  pad(G, R, V3(0.02, 3.7, 0), 0.5, 0.5, 12, 0.8, [TILE.small], crown, 0.5, 0.7);
  return G.done();
}
function backTree() {
  // light version for behind the houses
  const G = new Geo(),
    R = L.rng(39),
    crown = V3(0, 4, 0);
  G.tube([V3(0, -0.2, 0), V3(0.05, 2.6, 0), V3(0.2, 5.4, 0.1)], [0.22, 0.15, 0.05], 5, TILE.bark, [0.7, 0.85, 0.6]);
  for (const [x, y, z, r, h, n] of [
    [0, 6.1, 0, 2, 1.7, 16],
    [1.4, 4.6, 0.8, 1.8, 1.35, 11],
    [-1.4, 4.8, 0.3, 1.8, 1.4, 11],
    [0.1, 4.3, -1.5, 1.8, 1.3, 11],
  ]) {
    twig(G, V3(0.05, 2.5, 0), V3(x, y, z), 0.07, R);
    pad(G, R, V3(x, y, z), r, h, n, 2.45, [TILE.broad], crown, 0.6, 0.6);
  }
  return G.done();
}
function banana() {
  const G = new Geo(),
    R = L.rng(41);
  for (const [x, z, h, n] of [
    [0, 0, 2.3, 8],
    [0.75, 0.35, 1.6, 6],
  ]) {
    G.tube(
      [V3(x, -0.1, z), V3(x + 0.03, h * 0.5, z), V3(x + 0.08, h, z)],
      [0.17, 0.125, 0.07],
      7,
      TILE.stem,
      [0.8, 1.1, 1.1],
    );
    for (let i = 0; i < n; i++)
      G.blade(
        V3(x + 0.08, h - 0.12, z),
        i * 2.4 + x,
        1.3 - (i / n) * 0.7,
        1.7 + h * 0.3 + R() * 0.35,
        0.64,
        1.5 + R() * 0.8,
        3,
        TILE.banana,
        0.95 + R() * 0.25,
        0.11,
        0.16,
      );
    for (let i = 0; i < 2; i++)
      G.card(
        V3(x + cos(i * 3 + 1) * 0.24, h * 0.62, z + sin(i * 3 + 1) * 0.24),
        V3(-sin(i * 3 + 1), 0, cos(i * 3 + 1)),
        V3(cos(i * 3 + 1) * 0.2, -1, sin(i * 3 + 1) * 0.2).normalize(),
        0.34,
        1.3,
        TILE.banana,
        v => V3(v.x - x, 0.5, v.z - z).normalize(),
        [1.5, 0.85, 0.6],
        0.01,
        0.04,
      );
  } // hanging dead leaves
  return G.done();
}
function coconut() {
  const G = new Geo(),
    R = L.rng(43),
    top = V3(1.15, 8.3, 0.2);
  G.tube(
    [V3(0, -0.2, 0), V3(0.08, 0.5, 0), V3(0.3, 2.2, 0.03), V3(0.55, 4, 0.07), V3(0.87, 6.2, 0.13), top],
    [0.32, 0.2, 0.165, 0.15, 0.135, 0.13],
    7,
    TILE.palmbark,
    1.05,
  );
  for (let i = 0; i < 17; i++) {
    const t = i / 17;
    G.blade(
      top,
      i * 2.4,
      1.25 - t * 1.6,
      3.5 + R() * 0.5,
      1.3,
      1.1 + R() * 0.5,
      4,
      TILE.frond,
      1.12 - t * 0.25,
      0.16,
      0.2,
    );
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.1,
      c = V3(top.x + cos(a) * 0.27, top.y - 0.28 - (i & 1) * 0.14, top.z + sin(a) * 0.27);
    G.tube(
      [c.clone().add(V3(0, -0.17, 0)), c, c.clone().add(V3(0, 0.17, 0))],
      [0.03, 0.14, 0.02],
      5,
      TILE.stem,
      [0.8, 1, 0.9],
    );
  }
  return G.done();
}
function fanPalm(H, fans, seed, dark = 1) {
  // Borassus / Livistona: stiff pleated fans on petioles, dead skirt below
  const G = new Geo(),
    R = L.rng(seed),
    c = V3(0, H + 0.2, 0);
  G.tube(
    [V3(0, -0.2, 0), V3(0, 0.45, 0), V3(0.03, H * 0.35, 0), V3(0.04, H * 0.7, 0), V3(0, H, 0)],
    [0.4, 0.27, 0.22, 0.2, 0.27],
    9,
    TILE.palmbark,
    [0.75 * dark, 0.9 * dark, 0.95 * dark, 0.9 * dark, 0.8 * dark],
  );
  for (let i = 0; i < fans; i++) {
    const y = 0.98 - (i / (fans - 1)) * 1.62,
      q = sqrt(max(0, 1 - y * y)),
      a = i * 2.39996,
      d = V3(cos(a) * q, y, sin(a) * q),
      dead = y < -0.42,
      u = d
        .clone()
        .add(V3(0, dead ? -0.5 : 0.04 - R() * 0.16, 0))
        .normalize(),
      r = dead ? 0.5 : 0.8 + R() * 0.28,
      z = 1.95 + R() * 0.3;
    const s = V3(-sin(a), (R() - 0.5) * 0.8, cos(a)).normalize(),
      w = V3().crossVectors(s, u).normalize(),
      nf = v =>
        v
          .clone()
          .sub(c)
          .add(V3(0, 0.5, 0))
          .normalize(),
      col = dead ? [1.15, 0.8, 0.55] : tone(R, 0.8 + 0.32 * clamp(y + 0.5), 0.08),
      B = c.clone().addScaledVector(u, r - 0.15);
    if (!dead)
      G.tube([c.clone().addScaledVector(d, 0.1), B.clone().addScaledVector(u, 0.4)], [0.028, 0.016], 3, TILE.stem, 0.8);
    const I = [-1, 0, 1].map(k =>
      [0, 1, 2].map(j => {
        const v = j / 2,
          p = B.clone()
            .addScaledVector(s, ((k * z) / 2) * (dead ? 0.7 : 1))
            .addScaledVector(u, v * z)
            .addScaledVector(w, (k ? 0.26 : 0) - (j === 2 ? 0.22 : 0));
        p.y -= j === 2 ? 0.13 : 0;
        return G.vert(p, nf(p), (k + 1) / 2, v, col, 0.02 + 0.03 * v, TILE.fan);
      }),
    );
    for (const k of [0, 1])
      for (const j of [0, 1]) G.i.push(I[k][j], I[k + 1][j], I[k + 1][j + 1], I[k][j], I[k + 1][j + 1], I[k][j + 1]);
  }
  return G.done();
}
function smallPalm() {
  // areca-like, about 3 m
  const G = new Geo(),
    R = L.rng(53);
  for (const [x, z, h] of [
    [0, 0, 1.25],
    [0.2, 0.15, 0.75],
  ]) {
    G.tube([V3(x, -0.1, z), V3(x, h * 0.5, z), V3(x, h, z)], [0.1, 0.07, 0.06], 6, TILE.palmbark, 1.05);
    const n = h > 1 ? 11 : 7;
    for (let i = 0; i < n; i++)
      G.blade(
        V3(x, h, z),
        i * 2.4 + z,
        1.35 - (i / n) * 0.8,
        1.7 + R() * 0.35,
        0.7,
        1.3 + R() * 0.3,
        4,
        TILE.frond,
        1.3 - i * 0.03,
        0.1,
        0.22,
      );
  }
  return G.done();
}
// Clipped plant: dark leafy body, then a shell of small leaf sprays lying at all angles, so that both surface and outline are leaves.
function leafBlob(shape, cards, size, R, { tiles = [TILE.small], lift = 0.35, h = 1.3, cen = 0.5 } = {}) {
  const G = new Geo(),
    g = shape.index ? shape.toNonIndexed() : shape,
    P = g.attributes.position,
    nf = p => V3(p.x, (p.y - h * cen) * 1.15 + 0.1, p.z).normalize(),
    area = [],
    A = V3(),
    B = V3(),
    C = V3();
  let sum = 0,
    e1,
    e2,
    ou,
    ov;
  for (let i = 0; i < P.count; i++) {
    const p = V3().fromBufferAttribute(P, i),
      n = nf(p);
    p.addScaledVector(n, -0.05);
    const j = i % 3;
    if (!j) {
      A.fromBufferAttribute(P, i);
      e1 = V3()
        .fromBufferAttribute(P, i + 1)
        .sub(A)
        .normalize();
      B.fromBufferAttribute(P, i + 2).sub(A);
      e2 = B.clone().addScaledVector(e1, -B.dot(e1)).normalize();
      ou = R() * 0.3;
      ov = R() * 0.3;
    }
    C.fromBufferAttribute(P, i).sub(A); // each triangle takes its own patch of the leaf tile, at true leaf size
    G.i.push(
      G.vert(
        p,
        n,
        ou + (C.dot(e1) + (C.dot(e1) < 0 ? 0.1 : 0)) / 0.95,
        ov + C.dot(e2) / 0.95,
        0.58 + 0.42 * clamp(p.y / h),
        0.002,
        TILE.dense,
      ),
    );
  }
  for (let i = 0; i < P.count; i += 3) {
    A.fromBufferAttribute(P, i);
    B.fromBufferAttribute(P, i + 1).sub(A);
    C.fromBufferAttribute(P, i + 2).sub(A);
    sum += B.cross(C).length();
    area.push(sum);
  }
  for (let k = 0; k < cards; k++) {
    const t = ((k + R()) / cards) * sum;
    let j = area.findIndex(v => v >= t) * 3;
    const q = [R(), R(), R()],
      s = q[0] + q[1] + q[2],
      p = V3();
    for (let m = 0; m < 3; m++) p.addScaledVector(A.fromBufferAttribute(P, j + m), q[m] / s);
    if (p.y < 0.06) continue;
    const o = nf(p),
      n = o
        .clone()
        .add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(1.5))
        .normalize(),
      x = V3(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(n)
        .normalize(),
      y = V3().crossVectors(n, x).addScaledVector(o, lift).normalize(),
      z = size * (0.7 + R() * 0.6);
    x.crossVectors(y, n).normalize();
    G.card(
      p.addScaledVector(o, z * 0.06),
      x,
      y,
      z,
      z,
      tiles[k % tiles.length],
      nf,
      tone(R, 0.7 + 0.45 * clamp(p.y / h), 0.1),
      0.003,
      0.012,
    );
  }
  return G.done();
}
const ball = (r, cy, sy, flat = 0) => {
  const g = new THREE.IcosahedronGeometry(r, 1),
    P = g.attributes.position; // corner copies share a position, so hash it
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i);
    const f = 1 + 0.05 * sin(x * 13 + y * 7 + z * 17),
      k = flat
        ? 1 / Math.pow(Math.pow(abs(x / r), 4) + Math.pow(abs(y / r), 4) + Math.pow(abs(z / r), 4), 0.25 * flat)
        : 1;
    P.setXYZ(i, x * f * k, max(0.02, y * f * k * sy + cy), z * f * k);
  }
  return g;
};
const clippedBall = () => leafBlob(ball(0.72, 0.64, 0.97), 72, 0.37, L.rng(61)); // round, 1.45 m
const clippedDrum = () => {
  const G = leafBlob(ball(0.86, 0.98, 1.06, 0.55), 92, 0.42, L.rng(63), { h: 1.9 });
  return G;
}; // barrel, 1.9 m, as along Prek Leap
const hedge = () => {
  const g = new THREE.BoxGeometry(2.08, 0.56, 0.66, 4, 1, 1),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i) + 0.28,
      z = P.getZ(i),
      x = P.getX(i);
    P.setXYZ(i, x, y + 0.03 * sin(x * 5 + z * 9), z * (y > 0.5 ? 0.86 : 1) + 0.03 * sin(x * 7));
  }
  return leafBlob(g, 50, 0.36, L.rng(67), { h: 0.6 });
};
function looseShrub(tiles, seed, n = 32) {
  // unclipped shrub with arching shoots, 1.4 m
  const G = new Geo(),
    R = L.rng(seed),
    c = V3(0, 0.3, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    twig(G, V3(cos(a) * 0.05, -0.05, sin(a) * 0.05), V3(cos(a) * 0.5, 0.75 + R() * 0.3, sin(a) * 0.5), 0.022, R, 0.1);
  }
  pad(G, R, V3(0, 0.55, 0), 0.72, 0.62, n, 0.86, tiles, c, 0.75, 0.75);
  return G.done();
}
function flowerBed(tile) {
  // about 1.5 x 1 m of bedding plants, .4 m high
  const G = new Geo(),
    R = L.rng(71 + tile);
  for (let k = 0; k < 17; k++) {
    const x = (R() - 0.5) * 1.7,
      z = (R() - 0.5) * 1.0,
      a = R() * TAU,
      e = 0.35 + R() * 0.8;
    G.card(
      V3(x, 0.1 + R() * 0.12, z),
      V3(cos(a), (R() - 0.5) * 0.4, sin(a)).normalize(),
      V3(-sin(a) * cos(e), sin(e), cos(a) * cos(e)),
      0.56,
      0.5,
      k % 4 ? tile : TILE.small,
      v => V3(v.x * 0.5, 1, v.z * 0.5).normalize(),
      tone(R, 1.05, 0.06),
      0.002,
      0.014,
    );
  }
  return G.done();
}
function grassTuft(cards, w, h) {
  const G = new Geo(),
    R = L.rng(73),
    nf = () => V3(0, 1, 0);
  for (let k = 0; k < cards; k++) {
    const a = (k * PI) / cards + R() * 0.4,
      H = h * (0.8 + R() * 0.4),
      t = (R() - 0.5) * 0.5;
    G.card(
      V3((R() - 0.5) * w * 0.3, H * 0.46, (R() - 0.5) * w * 0.3),
      V3(cos(a), 0, sin(a)),
      V3(-sin(a) * t, 1, cos(a) * t).normalize(),
      w,
      H,
      TILE.grass,
      nf,
      1,
      0,
      h * 0.1,
    );
  }
  return G.done();
}
function litterPatch() {
  const G = new Geo();
  G.card(V3(0, 0.035, 0), V3(1, 0, 0), V3(0, 0, -1), 1.7, 1.7, TILE.litter, () => V3(0, 1, 0), 1, 0);
  return G.done();
}
const geoCache = {},
  geo = (k, f) => () => (geoCache[k] ??= f());
export const species = {
  rain: geo('rain', rainTree),
  tiered: geo('tiered', tieredTree),
  street: geo('street', () => streetTree()),
  neem: geo('neem', () => streetTree(1.15, TILE.small, 33)),
  young: geo('young', youngTree),
  back: geo('back', backTree),
  banana: geo('banana', banana),
  coconut: geo('coconut', coconut),
  sugar: geo('sugar', () => fanPalm(10.3, 25, 47, 0.8)),
  fanPalm: geo('fanPalm', () => fanPalm(5.6, 44, 49)),
  palm: geo('palm', smallPalm),
  ball: geo('ball', clippedBall),
  drum: geo('drum', clippedDrum),
  hedge: geo('hedge', hedge),
  shrub: geo('shrub', () => looseShrub([TILE.small, TILE.broad], 81)),
  pink: geo('pink', () => looseShrub([TILE.pink, TILE.small, TILE.pink], 83)),
  redBed: geo('redBed', () => flowerBed(TILE.red)),
  yellowBed: geo('yellowBed', () => flowerBed(TILE.yellow)),
  lawn: geo('lawn', () => grassTuft(2, 0.62, 0.15)),
  tuft: geo('tuft', () => grassTuft(3, 0.7, 0.52)),
  litter: geo('litter', litterPatch),
};

// items: {x, z, s scale, sy height factor, w width factor, ry, l lightness, tilt, y}
export function plant(group, geometry, items, R, { m, cast = true, hue = 0.16, light = 0.16 } = {}) {
  if (!items.length) return null;
  const I = new THREE.InstancedMesh(geometry, m, items.length),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    C = new THREE.Color(),
    P = V3(),
    S = V3();
  items.forEach((t, i) => {
    E.set(t.tilt || 0, t.ry ?? R() * TAU, 0);
    Q.setFromEuler(E);
    const w = t.s * (t.w ?? 1);
    M.compose(P.set(t.x, t.y || 0, t.z), Q, S.set(w, t.s * (t.sy ?? 1), w));
    I.setMatrixAt(i, M);
    const h = (R() - 0.5) * 2 * hue,
      k = (t.l ?? 1) * (1 + (R() - 0.5) * 2 * light);
    I.setColorAt(i, C.setRGB(k * (1 + h), k, k * (1 - abs(h) * 0.7)));
  });
  I.castShadow = cast;
  I.receiveShadow = true;
  I.computeBoundingSphere();
  I.computeBoundingBox();
  I.matrixAutoUpdate = false;
  group.add(I);
  return I;
}
// Hides meshes whose bounding sphere is further than its limit from the camera. list: [[mesh, limit]]
export const hideFar = (list, p) => {
  for (const [m, d] of list) {
    const c = m.boundingSphere.center,
      r = d + m.boundingSphere.radius,
      x = p.x - c.x,
      y = p.y - c.y,
      z = p.z - c.z;
    m.visible = x * x + y * y + z * z < r * r;
  }
};
// Fast clearance test against the colliders of other modules: clear(x, z, margin)
export function clearance(avoid, small = 0) {
  const K = 24,
    H = new Map(); // small > 0 keeps only objects smaller than that, e.g. posts on a median
  for (const c of avoid) {
    const o = { x: c.x, z: c.z, r: c.r || 0, hw: c.hw || 0, hd: c.hd || 0, c: cos(c.rot || 0), s: sin(c.rot || 0) },
      q = c.type === 'circle' ? c.r : Math.hypot(c.hw, c.hd);
    if (small && q > small) continue;
    o.R = q;
    for (let i = Math.floor((c.x - q - 4) / K); i <= Math.floor((c.x + q + 4) / K); i++)
      for (let j = Math.floor((c.z - q - 4) / K); j <= Math.floor((c.z + q + 4) / K); j++) {
        const k = i * 65536 + j;
        H.has(k) ? H.get(k).push(o) : H.set(k, [o]);
      }
  }
  return (x, z, m) => {
    const l = H.get(Math.floor(x / K) * 65536 + Math.floor(z / K));
    if (l)
      for (const o of l) {
        const dx = x - o.x,
          dz = z - o.z,
          q = o.R + m;
        if (dx * dx + dz * dz > q * q) continue;
        const u = max(0, abs(dx * o.c - dz * o.s) - o.hw),
          v = max(0, abs(dx * o.s + dz * o.c) - o.hd);
        if (Math.hypot(u, v) - o.r < m) return false;
      }
    return true;
  };
}

// ------------------------------------------------------------------ people. aAnim = hipY, kneeY, amplitude, phase
// Texture, 2 x 2 tiles: face (front half of the head), shirt cloth, trouser cloth, hair strands | plain. Vertex colours tint it.
const PT = { face: 0, shirt: 1, trouser: 2, hair: 3, plain: 4 };
function peopleTexture() {
  const R = L.rng(9),
    t = texture(
      1024,
      1024,
      g => {
        const cell = (i, f) => {
          g.save();
          g.beginPath();
          g.rect((i & 1) * 512, (i >> 1) * 512, 512, 512);
          g.clip();
          g.translate((i & 1) * 512, (i >> 1) * 512);
          f();
          g.restore();
        };
        const blob = (x, y, rx, ry, c, a) => {
          g.save();
          g.translate(x, y);
          g.scale(rx, ry);
          const q = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          q.addColorStop(0, `rgba(${c},${a})`);
          q.addColorStop(0.5, `rgba(${c},${a * 0.6})`);
          q.addColorStop(1, `rgba(${c},0)`);
          g.fillStyle = q;
          g.fillRect(-1, -1, 2, 2);
          g.restore();
        };
        cell(0, () => {
          g.fillStyle = '#f0ece8';
          g.fillRect(0, 0, 512, 512);
          for (let k = 0; k < 1500; k++) {
            g.fillStyle = `rgba(${R() < 0.5 ? '140,80,60' : '255,250,240'},${R() * 0.07})`;
            g.fillRect(R() * 512, R() * 512, 3, 3);
          }
          const Y = v => 256 - v * 163; // v = height on the unit head
          for (const s of [-1, 1]) {
            const x = 256 + s * 62,
              y = Y(0.1);
            blob(x, y - 4, 58, 34, '110,62,46', 0.42);
            blob(256 + s * 86, Y(-0.2), 52, 42, '220,110,90', 0.24);
            blob(256 + s * 26, Y(-0.02), 16, 60, '120,70,52', 0.3);
            g.fillStyle = '#f4f1ec';
            g.beginPath();
            g.ellipse(x, y, 25, 10.5, 0, 0, 7);
            g.fill();
            g.fillStyle = '#3a2115';
            g.beginPath();
            g.arc(x, y - 0.5, 10.5, 0, 7);
            g.fill();
            g.fillStyle = '#0c0705';
            g.beginPath();
            g.arc(x, y - 0.5, 5, 0, 7);
            g.fill();
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(x + 4, y - 4, 2.4, 0, 7);
            g.fill();
            g.strokeStyle = '#1e120d';
            g.lineWidth = 5;
            g.beginPath();
            g.moveTo(x - 27, y + 1);
            g.quadraticCurveTo(x, y - 19, x + 27, y + 1);
            g.stroke();
            g.strokeStyle = 'rgba(90,50,40,.6)';
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x - 23, y + 5);
            g.quadraticCurveTo(x, y + 14, x + 23, y + 5);
            g.stroke();
            g.beginPath();
            g.moveTo(x - 25, y - 10);
            g.quadraticCurveTo(x, y - 25, x + 25, y - 10);
            g.stroke();
            g.strokeStyle = 'rgba(26,18,14,.9)';
            for (let k = 0; k < 26; k++) {
              const q = k / 25,
                X = x + (q - 0.5) * 64,
                YY = y - 34 - sin(q * PI) * 8 + (s > 0 ? q : 1 - q) * 4;
              g.lineWidth = 2.4;
              g.beginPath();
              g.moveTo(X, YY + 4);
              g.lineTo(X + s * 6, YY - 4);
              g.stroke();
            }
            g.fillStyle = 'rgba(70,32,24,.8)';
            g.beginPath();
            g.ellipse(256 + s * 13, Y(-0.27), 6, 3.6, s * 0.4, 0, 7);
            g.fill();
          }
          blob(256, Y(-0.12), 15, 44, '255,245,230', 0.35);
          blob(256, Y(-0.31), 34, 9, '110,62,46', 0.5);
          blob(256, Y(0.6), 130, 60, '255,240,225', 0.16);
          const m = Y(-0.46);
          g.fillStyle = '#b8645a';
          g.beginPath();
          g.moveTo(218, m);
          g.quadraticCurveTo(243, m - 14, 256, m - 8);
          g.quadraticCurveTo(269, m - 14, 294, m);
          g.quadraticCurveTo(256, m + 22, 218, m);
          g.fill();
          g.strokeStyle = '#5b2822';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(216, m);
          g.quadraticCurveTo(256, m + 5, 296, m);
          g.stroke();
          blob(256, m + 27, 30, 8, '100,56,42', 0.5);
          blob(256, Y(-1), 260, 70, '95,54,40', 0.55);
        });
        const cloth = (base, folds, grain) => {
          g.fillStyle = base;
          g.fillRect(0, 0, 512, 512);
          for (let k = 0; k < folds; k++) {
            const x = R() * 512,
              y = R() * 512,
              a = (R() - 0.5) * 1.3,
              l = 50 + R() * 110,
              w = 7 + R() * 13;
            for (const [o, c, q] of [
              [-w * 0.6, '15,15,28', 0.2],
              [w * 0.6, '255,255,255', 0.3],
            ]) {
              g.save();
              g.translate(x + o * cos(a), y + o * sin(a));
              g.rotate(a);
              blob(0, 0, w, l, c, q);
              g.restore();
            }
          }
          for (let k = 0; k < 5000; k++) {
            g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * grain})`;
            const v = R() < 0.5;
            g.fillRect(R() * 512, R() * 512, v ? 1.5 : 6, v ? 6 : 1.5);
          }
        };
        cell(1, () => {
          cloth('#dcdcdc', 34, 0.09);
          for (const s of [0, 512]) {
            g.fillStyle = 'rgba(0,0,0,.1)';
            g.fillRect(s - 13, 26, 26, 150);
            g.strokeStyle = 'rgba(0,0,0,.4)';
            g.lineWidth = 2;
            g.strokeRect(s - 13, 0, 26, 176);
            g.fillStyle = '#fbfbf5';
            for (const y of [62, 104, 146]) {
              g.beginPath();
              g.arc(s + (s ? -5 : 5), y, 4, 0, 7);
              g.fill();
            }
          }
          g.strokeStyle = 'rgba(0,0,0,.22)';
          g.lineWidth = 2;
          for (const y of [488, 494]) {
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(512, y);
            g.stroke();
          }
        });
        cell(2, () => {
          cloth('#cfcfcf', 40, 0.12);
          g.strokeStyle = 'rgba(0,0,0,.35)';
          g.lineWidth = 2.5;
          for (const x of [128, 384]) {
            g.beginPath();
            g.moveTo(x, 0);
            g.lineTo(x, 512);
            g.stroke();
          }
        });
        cell(3, () => {
          g.fillStyle = '#6a6a6a';
          g.fillRect(0, 0, 256, 512);
          for (let k = 0; k < 1500; k++) {
            const x = R() * 256,
              l = (50 + R() * R() * 200) | 0;
            g.strokeStyle = `rgba(${l},${l},${l},.5)`;
            g.lineWidth = 1 + R() * 1.6;
            g.beginPath();
            g.moveTo(x, -5);
            g.bezierCurveTo(x + (R() - 0.5) * 26, 170, x + (R() - 0.5) * 26, 340, x + (R() - 0.5) * 20, 517);
            g.stroke();
          }
          g.fillStyle = '#ececec';
          g.fillRect(256, 0, 256, 512);
          for (let k = 0; k < 1200; k++) {
            g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.035})`;
            g.fillRect(256 + R() * 256, R() * 512, 2, 2);
          }
        });
      },
      { aniso: 4 },
    );
  return t;
}
const puv = (t, u, v) => {
  u = 0.02 + clamp(u) * 0.96;
  v = 0.02 + clamp(v) * 0.96;
  const h = t >= 3 ? [512 + (t === 4 ? 256 : 0), 512, 256, 512] : [(t & 1) * 512, (t >> 1) * 512, 512, 512];
  return [(h[0] + u * h[2]) / 1024, 1 - (h[1] + (1 - v) * h[3]) / 1024];
};
class Body extends Geo {
  constructor() {
    super();
    this.a = [];
  }
  push(p, n, u, v, c, t) {
    const q = puv(t, u, v);
    return this.vert(p, n, q[0], q[1], c, 0);
  }
  limb(P, r, col, { an = [0, 0, 0, 0], sides = 9, t = PT.plain, caps = true, squash = 1 } = {}) {
    const s = this.p.length / 3,
      c = new THREE.Color(col).toArray(),
      k = P.length - 1;
    if (caps) {
      const a = P[0].clone().sub(P[1]).normalize(),
        b = P[k]
          .clone()
          .sub(P[k - 1])
          .normalize();
      P = [P[0].clone().addScaledVector(a, r[0] * 0.8), ...P, P[k].clone().addScaledVector(b, r[k] * 0.8)];
      r = [r[0] * 0.15, ...r, r[k] * 0.15];
    }
    let prev = null;
    const X = V3(),
      Y = V3(),
      d = V3();
    let len = 0;
    const tot = P.reduce((q, p, i) => (i ? q + p.distanceTo(P[i - 1]) : 0), 0);
    P.forEach((p, i) => {
      if (i) len += p.distanceTo(P[i - 1]);
      d.copy(P[min(i + 1, P.length - 1)])
        .sub(P[max(i - 1, 0)])
        .normalize();
      X.set(1, 0, 0).addScaledVector(d, -d.x);
      if (X.lengthSq() < 0.1) X.set(0, 0, 1).addScaledVector(d, -d.z);
      X.normalize();
      Y.crossVectors(d, X);
      const q = caps && i === 0 ? -1.5 : caps && i === P.length - 1 ? 1.5 : 0,
        row = [];
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * TAU,
          n = V3().addScaledVector(X, cos(a)).addScaledVector(Y, sin(a));
        row.push(
          this.push(
            p
              .clone()
              .addScaledVector(X, cos(a) * r[i])
              .addScaledVector(Y, sin(a) * r[i] * squash),
            n.addScaledVector(d, q).normalize(),
            j / sides,
            1 - len / tot,
            c,
            t,
          ),
        );
      }
      if (prev)
        for (let j = 0; j < sides; j++) this.i.push(prev[j], prev[j + 1], row[j], row[j], prev[j + 1], row[j + 1]);
      prev = row;
    });
    this.tag(s, an);
  }
  solid(g, col, { an = [0, 0, 0, 0], t = PT.plain, fuv } = {}) {
    const s = this.p.length / 3,
      c = new THREE.Color(col).toArray(),
      P = g.attributes.position,
      Q = g.attributes.normal,
      U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const q = fuv ? fuv(U.getX(i), U.getY(i)) : [U.getX(i), U.getY(i)];
      this.push(V3().fromBufferAttribute(P, i), V3().fromBufferAttribute(Q, i), q[0], q[1], c, t);
    }
    for (const i of g.index.array) this.i.push(s + i);
    this.tag(s, an);
  }
  tag(from, an) {
    for (let i = from; i < this.p.length / 3; i++) this.a.push(...an);
  }
  done() {
    const g = super.done();
    g.setAttribute('aAnim', new THREE.Float32BufferAttribute(this.a, 4));
    return g;
  }
}
// rings: [y, half width, half depth, z offset]; k > 0 adds small folds
function lofted(rings, seg, fold = 0, seed = 1) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, rings.length - 1, true),
    P = g.attributes.position,
    U = g.attributes.uv; // rings run from top to bottom
  for (let j = 0; j < rings.length; j++)
    for (let i = 0; i <= seg; i++) {
      const k = j * (seg + 1) + i,
        a = (i / seg) * TAU,
        [y, w, d, z = 0] = rings[j],
        f = 1 + fold * sin(a * 3 + y * 21 + seed) * sin(a * 2 - y * 13 + seed * 2);
      P.setXYZ(k, sin(a) * w * f, y, cos(a) * d * f + z);
      U.setXY(k, i / seg, 1 - j / (rings.length - 1));
    }
  g.computeVertexNormals();
  const Q = g.attributes.normal;
  for (let j = 0; j < rings.length; j++) {
    const a = j * (seg + 1),
      b = a + seg,
      n = V3().fromBufferAttribute(Q, a).add(V3().fromBufferAttribute(Q, b)).normalize();
    Q.setXYZ(a, n.x, n.y, n.z);
    Q.setXYZ(b, n.x, n.y, n.z);
  }
  return g;
}
const gs = (x, s) => Math.exp((-x * x) / (2 * s * s));
function headGeo(hair) {
  // unit sphere shaped into a head; with hair > 0 it is the hair shell instead
  const g = new THREE.SphereGeometry(1, 26, 20),
    P = g.attributes.position,
    U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    let u = U.getX(i),
      v = U.getY(i);
    const th = (1 - v) * PI,
      f = u * 4 - 1;
    let a = abs(f) <= 1 ? (Math.sign(f) * Math.pow(abs(f), 1.3) * PI) / 2 : (f * PI) / 2; // columns crowd towards the nose
    const x = sin(a) * sin(th),
      y = cos(th),
      z = cos(a) * sin(th),
      jaw = y < 0 ? 1 - 0.33 * Math.pow(-y, 1.6) : 1,
      fr = clamp(z * 2);
    let X = x * 0.0745 * jaw * (y > 0.2 ? 1.02 : 1),
      Y = y * 0.113,
      Z = z * (z > 0 ? 0.089 : 0.098) * (y < 0 && z < 0 ? 1 + 0.35 * y : 1) + (y < -0.55 && z > 0 ? 0.006 : 0);
    Z +=
      fr *
      (0.0135 *
        gs(x, 0.11) *
        (y > 0.16 ? gs(y - 0.16, 0.12) * 0.3 : y < -0.2 ? gs(y + 0.2, 0.08) : lerp(1, 0.3, (y + 0.2) / 0.36)) -
        0.0075 * gs(abs(x) - 0.36, 0.13) * gs(y - 0.11, 0.1) +
        0.0035 * gs(y - 0.27, 0.07) +
        0.005 * gs(x, 0.2) * gs(y + 0.46, 0.08) +
        0.005 * gs(x, 0.2) * gs(y + 0.84, 0.12) +
        0.003 * gs(abs(x) - 0.55, 0.2) * gs(y + 0.15, 0.2) +
        0.005 * gs(y - 0.5, 0.3));
    if (hair) {
      const line =
          z > 0
            ? lerp(-0.12, 0.56, Math.pow(clamp(z * 1.25), 0.55)) + 0.05 * sin(x * 14 + hair)
            : lerp(-0.12, -0.62, -z),
        k = clamp((y - line) * 7),
        o = k > 0 ? 0.004 + 0.015 * k + 0.004 * sin(x * 31 + z * 23 + hair * 3) * k : -0.012;
      const m = V3(x, y * 0.8 + 0.1, z).normalize();
      X += m.x * o;
      Y += m.y * o * 1.2;
      Z += m.z * o;
    }
    P.setXYZ(i, X, Y, Z);
    U.setXY(i, hair ? u : clamp(0.5 + a / PI), v);
  } // the back of the head gets plain skin
  g.computeVertexNormals();
  const Q = g.attributes.normal;
  for (let j = 0; j <= 20; j++) {
    const p = j * 27,
      q = p + 26,
      n = V3().fromBufferAttribute(Q, p).add(V3().fromBufferAttribute(Q, q)).normalize();
    Q.setXYZ(p, n.x, n.y, n.z);
    Q.setXYZ(q, n.x, n.y, n.z);
  }
  return g;
}
const roundBox = (w, h, d, k = 0.7) => {
  const g = new THREE.SphereGeometry(1, 14, 10),
    P = g.attributes.position,
    e = v => Math.sign(v) * Math.pow(abs(v), k);
  for (let i = 0; i < P.count; i++) P.setXYZ(i, (e(P.getX(i)) * w) / 2, (e(P.getY(i)) * h) / 2, (e(P.getZ(i)) * d) / 2);
  g.computeVertexNormals();
  return g;
};
function person({
  act,
  pose = 'stand',
  shirt = '#1d2c4f',
  pants = '#23262d',
  skin = '#b98360',
  long = false,
  bag,
  ph = 0,
}) {
  const B = new Body(),
    sit = pose === 'sit',
    walk = pose === 'walk',
    play = pose === 'play',
    dy = sit ? -0.4 : 0,
    hip = 0.9 + dy,
    sh = 1.38 + dy,
    A = walk ? 0.46 : 0,
    HAIR = '#2a211d',
    seed = ph + 1,
    slim = long ? 0.93 : 1,
    sk = new THREE.Color(skin).multiplyScalar(1.12);
  // polo shirt over trousers
  B.solid(
    lofted(
      [
        [sh + 0.062, 0.062, 0.06],
        [sh + 0.045, 0.1, 0.072],
        [sh + 0.012, 0.168 * slim, 0.088],
        [sh - 0.04, 0.19 * slim, 0.102],
        [sh - 0.13, 0.182 * slim, 0.115, 0.006],
        [sh - 0.25, 0.163 * slim, 0.108, 0.006],
        [sh - 0.36, 0.152 * slim, 0.1, 0.004],
        [sh - 0.46, 0.163 * slim, 0.11],
        [hip - 0.055, 0.174 * slim, 0.12],
        [hip - 0.075, 0.172 * slim, 0.117],
        [hip - 0.07, 0.15, 0.1],
      ],
      22,
      0.022,
      seed,
    ),
    shirt,
    { t: PT.shirt },
  );
  B.solid(
    lofted(
      [
        [hip + 0.02, 0.15 * slim, 0.1],
        [hip - 0.06, 0.166 * slim, 0.113],
        [hip - 0.12, 0.16 * slim, 0.112],
        [hip - 0.17, 0.1, 0.09],
        [hip - 0.18, 0.001, 0.001],
      ],
      16,
    ),
    pants,
    { t: PT.trouser },
  );
  // collar: two folded flaps; neck; head
  for (const s of [-1, 1])
    B.limb(
      [
        V3(s * 0.012, sh + 0.022, 0.092),
        V3(s * 0.058, sh + 0.062, 0.05),
        V3(s * 0.056, sh + 0.085, -0.03),
        V3(0, sh + 0.092, -0.062),
      ],
      [0.017, 0.021, 0.02, 0.018],
      new THREE.Color(shirt).multiplyScalar(1.15),
      { sides: 6, squash: 0.5, t: PT.shirt },
    );
  B.limb([V3(0, sh - 0.01, -0.012), V3(0, sh + 0.07, -0.004), V3(0, sh + 0.15, 0.006)], [0.062, 0.05, 0.049], sk, {
    sides: 12,
    caps: false,
  });
  const hy = sh + 0.225,
    nod = act === 'eat' ? 0.2 : act === 'tray' ? 0.12 : act === 'serve' ? 0.28 : act ? 0.36 : 0,
    h0 = headGeo(0)
      .rotateX(nod)
      .translate(0, hy - nod * 0.02, 0.012 + nod * 0.06);
  B.solid(h0, sk, { t: PT.face });
  B.solid(
    headGeo(seed)
      .rotateX(nod)
      .translate(0, hy + 0.003 - nod * 0.02, 0.01 + nod * 0.06),
    HAIR,
    { t: PT.hair, fuv: (u, v) => [u, v] },
  );
  for (const s of [-1, 1])
    B.solid(
      new THREE.SphereGeometry(1, 7, 6)
        .scale(0.011, 0.031, 0.019)
        .rotateY(s * 0.35)
        .translate(s * 0.0765, hy + 0.004, 0.004),
      sk,
    );
  if (long) {
    B.solid(
      lofted(
        [
          [hy + 0.075, 0.072, 0.06, -0.03],
          [hy + 0.02, 0.089, 0.062, -0.045],
          [hy - 0.08, 0.092, 0.05, -0.056],
          [hy - 0.19, 0.094, 0.036, -0.072],
          [hy - 0.3, 0.084, 0.026, -0.082],
          [hy - 0.335, 0.05, 0.012, -0.082],
        ],
        16,
        0.05,
        seed,
      ),
      HAIR,
      { t: PT.hair },
    );
  }
  for (const s of [-1, 1]) {
    const x = s * 0.082,
      pa = ph + (s > 0 ? PI : 0),
      la = { an: [hip, 0.49, A, pa], sides: 11, t: PT.trouser },
      K = sit ? V3(x * 1.25, hip + 0.005, 0.43) : V3(x * 1.06, 0.49, 0.018),
      F = sit ? V3(x * 1.25, 0.085, 0.45) : V3(x * 1.12 + (walk ? 0 : s * 0.02), 0.085, -0.005),
      H0 = V3(x, hip - 0.03, 0);
    B.limb(
      [H0, H0.clone().lerp(K, 0.35), H0.clone().lerp(K, 0.8), K, K.clone().lerp(F, 0.3), K.clone().lerp(F, 0.85), F],
      [0.086, 0.083, 0.064, 0.06, 0.058, 0.05, 0.053],
      pants,
      la,
    );
    const ft = { an: la.an },
      sole = roundBox(0.088, 0.03, 0.262, 0.5).translate(F.x, 0.017, F.z + 0.052),
      up = roundBox(0.08, 0.085, 0.24, 0.75).translate(F.x, 0.056, F.z + 0.044),
      shoe = bag ? '#d9d8d2' : '#2a2a2e';
    B.solid(sole, bag ? '#f2f1ec' : '#16161a', ft);
    B.solid(up, shoe, ft);
    const S = V3(s * 0.172 * slim, sh - 0.03, 0),
      E =
        sit || act
          ? V3(s * 0.225, sh - 0.26, 0.13)
          : play
            ? V3(s * 0.25, sh + 0.02, 0.24)
            : V3(s * 0.222, sh - 0.29, -0.025),
      W =
        sit || act
          ? V3(s * 0.12, sh - 0.255 + (act === 'serve' ? 0.03 : 0), 0.35)
          : play
            ? V3(s * 0.11, sh + 0.27, 0.29)
            : V3(s * 0.232, sh - 0.515, 0.055),
      aa = { an: [sh - 0.03, 0, A * -0.7, pa], sides: 9 },
      f = W.clone().sub(E).normalize(),
      M = S.clone().lerp(E, 0.68);
    const arm0 = B.p.length / 3;
    B.limb([S, S.clone().lerp(E, 0.5), E, E.clone().lerp(W, 0.3), W], [0.046, 0.042, 0.035, 0.037, 0.0235], sk, aa);
    B.limb(
      [S.clone().add(V3(-s * 0.012, 0.004, 0)), S.clone().lerp(M, 0.5), M, M.clone().lerp(S, 0.06)],
      [0.062, 0.063, 0.061, 0.045],
      shirt,
      { ...aa, sides: 11, t: PT.shirt },
    );
    // hand: palm, four fingers, thumb
    const side = V3(1, 0, 0).addScaledVector(f, -f.x).normalize(),
      up2 = V3().crossVectors(f, side),
      rel = !sit && !play && !act,
      wd = rel ? up2 : side,
      th = rel ? side : up2,
      ha = { an: aa.an, sides: 5 },
      C = W.clone().addScaledVector(f, 0.045);
    B.limb([W, C, W.clone().addScaledVector(f, 0.085)], [0.024, 0.036, 0.034], sk, {
      an: aa.an,
      sides: 8,
      squash: rel ? 1 : 0.5,
    });
    for (let k = 0; k < 4; k++) {
      const o = (k - 1.5) * 0.017,
        b = W.clone().addScaledVector(f, 0.085).addScaledVector(wd, o),
        l = [0.058, 0.068, 0.064, 0.05][k],
        c = b
          .clone()
          .addScaledVector(f, l * 0.55)
          .addScaledVector(th, rel ? -s * 0.006 : -0.004),
        e = c
          .clone()
          .addScaledVector(f, l * 0.42)
          .addScaledVector(th, rel ? -s * 0.018 : -0.014);
      B.limb([b, c, e], [0.0088, 0.008, 0.0062], sk, ha);
    }
    const tb = W.clone()
      .addScaledVector(f, 0.03)
      .addScaledVector(wd, rel ? -Math.sign(up2.z) * -0.026 : -s * 0.028);
    B.limb(
      [
        tb,
        tb
          .clone()
          .addScaledVector(f, 0.035)
          .addScaledVector(wd, rel ? Math.sign(up2.z) * 0.02 : -s * 0.018),
        tb
          .clone()
          .addScaledVector(f, 0.062)
          .addScaledVector(wd, rel ? Math.sign(up2.z) * 0.022 : -s * 0.018),
      ],
      [0.012, 0.0105, 0.007],
      sk,
      ha,
    );
    if (act === 'tray' && s < 0) {
      B.solid(new THREE.CylinderGeometry(0.125, 0.09, 0.016, 18).translate(0, W.y + 0.03, 0.47), '#f4f2ea');
      B.solid(
        new THREE.SphereGeometry(1, 10, 6).scale(0.055, 0.034, 0.055).translate(-0.025, W.y + 0.045, 0.47),
        '#f7f3e6',
      );
      B.solid(
        new THREE.SphereGeometry(1, 9, 6).scale(0.045, 0.02, 0.04).translate(0.045, W.y + 0.043, 0.48),
        '#a4582c',
      );
    }
    if (act === 'serve' && s < 0) {
      B.solid(
        lofted(
          [
            [sh - 0.1, 0.1, 0.012, 0.125],
            [sh - 0.3, 0.15, 0.02, 0.118],
            [hip - 0.02, 0.185, 0.03, 0.118],
            [hip - 0.34, 0.19, 0.02, 0.125],
          ],
          14,
        ),
        '#9c2f3a',
        { t: PT.trouser },
      );
      B.solid(
        new THREE.SphereGeometry(1, 16, 8, 0, TAU, 0, 1.45).scale(0.092, 0.075, 0.108).translate(0, sh + 0.275, 0.0),
        '#f6f6f2',
      );
    }
    if (act && act !== 'tray' && s < 0) {
      if (act === 'serve') {
        B.limb([V3(W.x, W.y + 0.05, W.z + 0.05), V3(W.x * 0.6, W.y - 0.06, W.z + 0.27)], [0.007, 0.007], '#c9ced2', {
          sides: 6,
        });
        B.solid(
          new THREE.SphereGeometry(1, 10, 6).scale(0.05, 0.026, 0.05).translate(W.x * 0.55, W.y - 0.075, W.z + 0.3),
          '#c9ced2',
        );
        B.solid(
          new THREE.SphereGeometry(1, 8, 5).scale(0.042, 0.024, 0.042).translate(W.x * 0.55, W.y - 0.058, W.z + 0.3),
          '#c98a3a',
        );
      } else if (act === 'eat') {
        B.limb([V3(W.x, W.y + 0.035, W.z + 0.09), V3(W.x * 0.6, W.y + 0.06, W.z - 0.03)], [0.004, 0.004], '#c9ced2', {
          sides: 5,
        });
        B.solid(
          new THREE.SphereGeometry(1, 8, 6).scale(0.017, 0.006, 0.024).translate(W.x * 0.55, W.y + 0.062, W.z - 0.045),
          '#d5d9dc',
        );
      } else if (act === 'write')
        B.limb(
          [V3(W.x + 0.02, W.y - 0.02, W.z + 0.13), V3(W.x - 0.02, W.y + 0.1, W.z + 0.07)],
          [0.005, 0.005],
          '#1f4fb8',
          { sides: 5 },
        );
      for (let i = arm0; i < B.p.length / 3; i++) {
        const k = clamp((B.p[i * 3 + 2] - 0.15) / 0.19);
        if (k > 0) {
          B.a[i * 4] = k;
          B.a[i * 4 + 1] = -1;
          B.a[i * 4 + 2] = act === 'eat' ? 1 : act === 'serve' ? 0.35 : 0.1;
          B.a[i * 4 + 3] = ph * 1.7;
        }
      }
    }
  }
  if (bag) {
    const dk = new THREE.Color(bag).multiplyScalar(0.7),
      y = sh - 0.2;
    B.solid(roundBox(0.3, 0.42, 0.17, 0.55).translate(0, y, -0.185), bag, { t: PT.trouser });
    B.solid(roundBox(0.24, 0.2, 0.07, 0.5).translate(0, y - 0.08, -0.275), new THREE.Color(bag).multiplyScalar(1.15), {
      t: PT.trouser,
    });
    B.limb([V3(-0.1, y + 0.035, -0.305), V3(0.1, y + 0.035, -0.305)], [0.005, 0.005], '#b9b9b4', { sides: 4 });
    B.limb(
      [V3(-0.14, y + 0.12, -0.2), V3(-0.07, y + 0.19, -0.245), V3(0.07, y + 0.19, -0.245), V3(0.14, y + 0.12, -0.2)],
      [0.006, 0.006, 0.006, 0.006],
      dk,
      { sides: 4 },
    );
    B.limb([V3(-0.03, y + 0.2, -0.16), V3(0, y + 0.25, -0.16), V3(0.03, y + 0.2, -0.16)], [0.008, 0.008, 0.008], dk, {
      sides: 5,
    });
    for (const s of [-1, 1])
      B.limb(
        [
          V3(s * 0.09, sh + 0.03, -0.1),
          V3(s * 0.105, sh + 0.058, -0.02),
          V3(s * 0.115, sh + 0.012, 0.1),
          V3(s * 0.118, sh - 0.14, 0.125),
          V3(s * 0.15, sh - 0.29, 0.06),
          V3(s * 0.14, sh - 0.34, -0.09),
        ],
        [0.022, 0.024, 0.024, 0.021, 0.012, 0.01],
        dk,
        { sides: 6, squash: 0.4 },
      );
  }
  return B.done();
}
// live: a person posed by hand each frame. uP = stride phase, stride size, arm raise, nod; uC = crouch
let _ptex;
function peopleMaterial(live) {
  const t = (_ptex ??= peopleTexture()),
    m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.5, vertexColors: true, roughness: 0.72 });
  if (live) m.customProgramCacheKey = () => 'livePerson';
  m.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    if (live) Object.assign(s.uniforms, live);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aAnim; uniform float uT; ${live ? 'uniform vec4 uP; uniform float uC, uNeck;' : ''}
void turn(inout vec3 p,float y,float a){ float c=cos(a),s=sin(a); p.y-=y; p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); p.y+=y; }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
bool jt=aAnim.z!=0.&&aAnim.y>-.5;
${
  live
    ? `float ga=uP.x+aAnim.w, leg=step(.0001,aAnim.z), hipA=leg>.5?-sin(ga)*uP.y-uC:sin(ga)*uP.y*.8-uP.z, kneeA=aAnim.y>0.?(max(0.,cos(ga))*1.6*uP.y+2.*uC)*smoothstep(aAnim.y+.06,aAnim.y-.06,position.y):0.;`
    : `float ga=uT*5.6+aAnim.w, hipA=-sin(ga)*aAnim.z, kneeA=aAnim.y>0.?max(0.,cos(ga))*1.5*aAnim.z*smoothstep(aAnim.y+.06,aAnim.y-.06,position.y):0.;`
}
if(jt){ turn(objectNormal,0.,kneeA); turn(objectNormal,0.,hipA); }
${live ? 'float nd=uP.w*(aAnim.z<0.?1.:smoothstep(uNeck-.04,uNeck+.05,position.y)); if(aAnim.y>-.5&&(aAnim.z>=0.||uNeck<1.)) turn(objectNormal,0.,nd);' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if(jt){ turn(transformed,aAnim.y,kneeA); turn(transformed,aAnim.x,hipA); }
if(aAnim.y<-.5){ if(aAnim.z>.5){ float e=smoothstep(.25,.8,.5+.5*sin(uT*1.15+aAnim.w)); transformed+=aAnim.x*e*vec3(.075,.335,-.17); } else if(aAnim.z>.2){ float q3=uT*1.7+aAnim.w; transformed+=aAnim.x*vec3(.13*sin(q3),.05+.06*cos(q3*2.),.05*cos(q3)); } else { float q2=uT*5.+aAnim.w; transformed.x+=aAnim.x*(.02*sin(q2)+.03*sin(q2*.13)); transformed.z+=aAnim.x*.008*sin(q2*1.7); } }
${live ? 'if(aAnim.y>-.5&&(aAnim.z>=0.||uNeck<1.)) turn(transformed,uNeck,nd);' : ''}
{ float h=max(0.,position.y-.45), q=uT*1.3+aAnim.w*step(-.5,aAnim.y); transformed.x+=h*.016*sin(q); transformed.z+=h*.012*sin(q*.77+1.); }`,
      );
  };
  return m;
}

// ------------------------------------------------------------------ placement rules
const inRiver = (x, z) => L.inPoly(x, z, L.RIVER_E) || L.inPoly(x, z, L.RIVER_W);
const ROADS = [
  [L.path(L.NB), L.NR6_WIDTH],
  [L.path(L.SB), L.NR6_WIDTH],
  [L.path(L.LANE), L.LANE_WIDTH],
  ...L.CAMPUS_ROADS.map(r => [L.path(r.pts), r.w]),
];
const WALLS = L.WALL.map(w => L.path(w));
const roadGap = (x, z) => {
  let d = 1e9;
  for (const [p, w] of ROADS) d = min(d, p.nearest(x, z).d - w / 2);
  return d;
};
const boxGap = (x, z, s) => {
  const dx = x - s.at[0],
    dz = z + s.at[1],
    c = cos(s.rot),
    n = sin(s.rot),
    lx = abs(dx * c - dz * n) - s.w / 2,
    lz = abs(dx * n + dz * c) - s.d / 2;
  return Math.hypot(max(lx, 0), max(lz, 0)) + min(0, max(lx, lz));
};
const LETTER_BOX = { at: L.LETTERS.at, rot: L.LETTERS.rot, w: L.LETTERS.width, d: 1.6 };
const buildGap = (x, z) => {
  let d = Math.hypot(x - L.DISH.at[0], z + L.DISH.at[1]) - L.DISH.dia / 2;
  for (const b of Object.values(L.B)) d = min(d, boxGap(x, z, b));
  return min(
    d,
    boxGap(x, z, L.COURT) - 1,
    boxGap(x, z, LETTER_BOX),
    boxGap(x, z, L.VOLLEY) - 0.4,
    boxGap(x, z, L.PARK),
  );
};
const wallGap = (x, z) => min(...WALLS.map(w => w.nearest(x, z).d));
const SIGHT = [
  [-16.8, -20],
  [-20, -12],
  [-23, -3],
  [-25.5, 5],
].flatMap(a =>
  [
    [-15.9, 22.9],
    [-9.85, 24.4],
    [-3.9, 25.9],
  ].map(b => L.path([a, b])),
);
const sightGap = (x, z) => min(...SIGHT.map(s => s.nearest(x, z).d));

// avoid (optional): colliders of modules built earlier; plants keep clear of them.
export async function build({ quality = 'high', avoid = [] } = {}) {
  const group = new THREE.Group(),
    colliders = [],
    R = L.rng(2024),
    low = quality === 'low';
  const used = []; // trunks and props already placed, {x,z,r}
  const free = (x, z, r) => used.every(u => (u.x - x) ** 2 + (u.z - z) ** 2 > (u.r + r) ** 2);
  const clearOf = clearance(avoid);
  const ok = (x, z, { build = 1, wall = 0.7, road = 1.5, gap = 0.6 } = {}) =>
    roadGap(x, z) >= road && buildGap(x, z) >= build && wallGap(x, z) >= wall && clearOf(x, z, gap);
  const circle = (x, z, r) => colliders.push({ type: 'circle', x, z, r });

  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    leafMat = leafMaterial(quality),
    far = [],
    instances = (g, items, o = {}, limit = 0) => {
      for (const t of items) t.y = (t.y || 0) + L.lift(t.x, t.z);
      const I = plant(group, g, items, R, { m: leafMat, ...o });
      if (I && limit) far.push([I, limit]);
      return I;
    };

  // ---- props first, so that trees keep clear of them
  const props = new THREE.Group(),
    vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  const paint = (g, col) => {
    const c = new THREE.Color(col),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const part = (to, g, col, x = 0, y = 0, z = 0, rx = 0) => {
    const o = new THREE.Mesh(paint(g, col), vcMat);
    o.position.set(x, y, z);
    o.rotation.x = rx;
    to.add(o);
    return o;
  };
  const bx = (to, w, h, d, col, x, y, z, rx = 0) => part(to, new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, rx);
  const cy = (to, r0, r1, h, col, x, y, z, n = 8) =>
    part(to, new THREE.CylinderGeometry(r1, r0, h, n), col, x, y + h / 2, z);
  const at = (x, z, ry) => {
    const g = new THREE.Group();
    g.position.set(x, L.lift(x, z), z);
    g.rotation.y = ry;
    props.add(g);
    return g;
  };
  const crowd = [],
    seat = (g, lx, lz, ry, o) => {
      const v = V3(lx, 0, lz).applyAxisAngle(V3(0, 1, 0), g.rotation.y);
      crowd.push({ ...o, pose: 'sit', x: g.position.x + v.x, z: g.position.z + v.z, ry: g.rotation.y + ry });
    };

  // green concrete tables along the grove's south edge
  const g0 = L.GROVE[3],
    g1 = L.GROVE[2],
    el = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]),
    ex = (g1[0] - g0[0]) / el,
    en = (g1[1] - g0[1]) / el,
    eRot = Math.atan2(en, ex);
  const tables = [];
  for (let i = 0; i < 7; i++) {
    const t = 4 + i * 4.6;
    let inn = 2.6 + (i % 2) * 2.4,
      x,
      z;
    do {
      x = g0[0] + ex * t - en * inn;
      z = -(g0[1] + en * t + ex * inn);
      inn += 0.3;
    } while (roadGap(x, z) < 2.6 && inn < 12);
    if (!ok(x, z, { build: 2.5 }) || !free(x, z, 1.5)) continue;
    const g = at(x, z, eRot + (R() - 0.5) * 0.12),
      G1 = i % 3 ? '#3d8560' : '#377a57',
      G2 = '#2e6b4c';
    tables.push(g);
    used.push({ x, z, r: 1.7 });
    circle(x, z, 1.15);
    bx(g, 1.75, 0.09, 0.8, G1, 0, 0.69, 0);
    bx(g, 1.6, 0.1, 0.06, G2, 0, 0.6, 0.33);
    bx(g, 1.6, 0.1, 0.06, G2, 0, 0.6, -0.33);
    for (const s of [-1, 1]) {
      bx(g, 0.12, 0.7, 0.58, G2, s * 0.6, 0, 0);
      bx(g, 0.1, 0.06, 1.7, G2, s * 0.6, 0, 0);
    }
    for (const s of [-1, 1]) {
      bx(g, 1.7, 0.08, 0.38, G1, 0, 0.38, s * 0.82);
      bx(g, 1.7, 0.3, 0.07, G1, 0, 0.58, s * 1.03, s * 0.14);
      for (const q of [-1, 1]) {
        bx(g, 0.1, 0.4, 0.32, G2, q * 0.6, 0, s * 0.82);
        bx(g, 0.08, 0.5, 0.07, G2, q * 0.6, 0.36, s * 1.06, s * 0.14);
      }
    }
  }
  const NAVY = '#1f2f58',
    WHITE = '#eceae4',
    skins = ['#b98360', '#a9734f', '#c79470', '#9c6846'];

  // more places to sit, set by hand in the gaps between the rain trees: bench tables, and three long tables with umbrellas facing IDG
  const BROWN = '#5f3a22',
    BROWN2 = '#73492d',
    brolly = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const umbrella = (g, x, z, r = 1.5, y = 2.28) => {
    const cloth = (geo, c, yy) => {
      const o = new THREE.Mesh(paint(geo, c), brolly);
      o.position.set(x, yy, z);
      o.rotation.y = PI / 8;
      g.add(o);
    };
    cy(g, 0.24, 0.2, 0.1, '#5a5a58', x, 0, z, 12);
    cy(g, 0.024, 0.024, y + 0.5, '#3a2a1f', x, 0.05, z, 8);
    cloth(new THREE.CylinderGeometry(0.16, r, 0.46, 8, 1, true), BROWN, y + 0.23);
    cloth(new THREE.CylinderGeometry(r, r * 0.985, 0.17, 8, 1, true), BROWN2, y - 0.085);
    cloth(new THREE.ConeGeometry(0.24, 0.15, 8, 1, true), BROWN2, y + 0.53);
    cy(g, 0.02, 0.012, 0.1, '#3a2a1f', x, y + 0.58, z, 6);
    for (let k = 0; k < 8; k++) {
      const a = (k * PI) / 4 + PI / 8,
        o = part(
          g,
          new THREE.BoxGeometry(0.014, 0.02, r * 0.98),
          '#3a2a1f',
          x + sin(a) * r * 0.5,
          y + 0.205,
          z + cos(a) * r * 0.5,
        );
      o.rotation.set(Math.atan2(0.46, r), a, 0, 'YXZ');
    }
  };
  const benchTable = (x, n, ry) => {
    const g = at(x, -n, ry),
      G1 = '#3d8560',
      G2 = '#2e6b4c';
    circle(x, -n, 1.15);
    bx(g, 1.75, 0.09, 0.8, G1, 0, 0.69, 0);
    bx(g, 1.6, 0.1, 0.06, G2, 0, 0.6, 0.33);
    bx(g, 1.6, 0.1, 0.06, G2, 0, 0.6, -0.33);
    for (const s of [-1, 1]) {
      bx(g, 0.12, 0.7, 0.58, G2, s * 0.6, 0, 0);
      bx(g, 0.1, 0.06, 1.7, G2, s * 0.6, 0, 0);
    }
    for (const s of [-1, 1]) {
      bx(g, 1.7, 0.08, 0.38, G1, 0, 0.38, s * 0.82);
      bx(g, 1.7, 0.3, 0.07, G1, 0, 0.58, s * 1.03, s * 0.14);
      for (const q of [-1, 1]) {
        bx(g, 0.1, 0.4, 0.32, G2, q * 0.6, 0, s * 0.82);
        bx(g, 0.08, 0.5, 0.07, G2, q * 0.6, 0.36, s * 1.06, s * 0.14);
      }
    }
    return g;
  };
  const longTable = (x, n, ry) => {
    const g = at(x, -n, ry),
      W = '#8a5d3a',
      W2 = '#76502f',
      S = '#2b2d30',
      len = 4.4;
    colliders.push({ type: 'obb', x, z: -n, hw: len / 2, hd: 0.95, rot: ry });
    for (let i = 0; i < 5; i++) bx(g, len, 0.05, 0.165, i % 2 ? W2 : W, 0, 0.71, (i - 2) * 0.175);
    for (const s of [-1, 1])
      for (let i = 0; i < 2; i++) bx(g, len - 0.1, 0.045, 0.16, i ? W2 : W, 0, 0.41, s * (0.68 + i * 0.175));
    for (const q of [-1, 0, 1]) {
      const X = q * (len / 2 - 0.35) + (q ? 0 : 0.001);
      bx(g, 0.06, 0.05, 1.8, S, X, 0.36, 0);
      bx(g, 0.06, 0.05, 0.84, S, X, 0.66, 0);
      for (const s of [-1, 1]) {
        bx(g, 0.06, 0.7, 0.06, S, X, 0, s * 0.34);
        bx(g, 0.06, 0.4, 0.06, S, X, 0, s * 0.8);
      }
    }
    for (const s of [-1, 1]) umbrella(g, s * 1.12, 0, 1.42, 2.36);
    return g;
  };
  const seats = {
    bench: [
      [-1.5, -14.5, 0.2],
      [9.8, -19.2, 1.1],
      [13.3, -12.3, -0.3],
      [-1.4, 1.2, 0.5],
      [13.5, 7.6, 0.25],
      [-10.6, -4.5, 1.4],
      [1, -22.5, 0.3],
      [9.2, -10, 0.9],
      [7.2, 0.4, 0.1],
      [22.8, -2.2, 0.6],
      [18.7, 8.9, 0.4],
    ].map(p => benchTable(...p)),
    long: [-11, 14.5, 21.1].map(t => longTable(27.43 - 0.242 * t, -11.39 + 0.97 * t, L.B.IDG.rot + PI)),
  };
  // students at the tables: some eat, some study, some just talk. What they are doing is laid out on the table in front of them
  const heads = [];
  {
    const r = L.rng(314),
      pickR = a => a[(r() * a.length) | 0],
      SHIRT = [WHITE, WHITE, NAVY, NAVY, '#6d7f93', '#8d3b3f', '#3f6b57', '#c9b48a'],
      PANTS = ['#23262d', '#2c3550', '#3a3d42'];
    const drink = (g, x, z, y) => {
      const c = pickR(['#7a4a26', '#b98a5a', '#d9722b', '#6fae57', '#5a2f1c']);
      cy(g, 0.031, 0.041, 0.1, c, x, y, z, 14);
      cy(g, 0.042, 0.043, 0.022, '#e9e6de', x, y + 0.1, z, 14);
      const st = cy(g, 0.0045, 0.0045, 0.13, pickR(['#d8342c', '#2f8f4e', '#1c1e22']), x + 0.008, y + 0.1, z, 5);
      st.rotation.z = -0.14;
    };
    const lump = (g, c, x, y, z, a, b, d) => part(g, new THREE.SphereGeometry(1, 12, 7), c, x, y, z).scale.set(a, b, d);
    const meal = (g, x, s, y) => {
      const z = s * 0.2;
      if (r() < 0.6) {
        cy(g, 0.115, 0.135, 0.016, '#f3f2ec', x, y, z, 18);
        lump(g, '#f7f3e6', x - 0.025, y + 0.018, z, 0.06, 0.035, 0.06);
        lump(g, pickR(['#8a4b24', '#7a5a2c', '#a4482c']), x + 0.05, y + 0.018, z + 0.012, 0.045, 0.018, 0.04);
        lump(g, '#4f8a3a', x + 0.015, y + 0.018, z - 0.06 * s, 0.04, 0.014, 0.025);
      } else {
        cy(g, 0.055, 0.095, 0.062, pickR(['#f1efe8', '#2f5fa8', '#e9d9b8']), x, y, z, 18);
        cy(g, 0.086, 0.088, 0.006, pickR(['#b5662a', '#8f5a2b', '#c98a3a']), x, y + 0.058, z, 16);
        for (let i = 0; i < 4; i++)
          bx(
            g,
            0.03,
            0.008,
            0.012,
            i % 2 ? '#5d9a3f' : '#e8d9b0',
            x - 0.04 + i * 0.026,
            y + 0.062,
            z + (i % 2 ? 0.02 : -0.02),
          );
      }
      if (r() < 0.75) drink(g, x + 0.19 * (r() < 0.5 ? 1 : -1), s * 0.24, y);
    };
    const laptop = (g, x, s, y) => {
      const c = pickR(['#a9adb0', '#3a3d42', '#c9cbcd']),
        z = s * 0.2;
      bx(g, 0.31, 0.014, 0.21, c, x, y, z);
      bx(g, 0.27, 0.003, 0.1, '#202226', x, y + 0.014, z - s * 0.035);
      const sc = new THREE.Group();
      sc.position.set(x, y + 0.014, z - s * 0.1);
      sc.rotation.x = s * -0.3;
      g.add(sc);
      bx(sc, 0.31, 0.2, 0.009, c, 0, 0, 0);
      bx(sc, 0.285, 0.172, 0.003, '#dfeaf6', 0, 0.014, s * 0.006);
      for (let i = 0; i < 6; i++)
        bx(
          sc,
          0.05 + r() * 0.14,
          0.008,
          0.002,
          i % 3 ? '#3f6fb8' : '#c2552f',
          -0.06 + r() * 0.05,
          0.04 + i * 0.022,
          s * 0.0085,
        );
    };
    const book = (g, x, s, y) => {
      const b = new THREE.Group();
      b.position.set(x, y, s * 0.2);
      b.rotation.y = (r() - 0.5) * 0.3;
      g.add(b);
      bx(b, 0.33, 0.008, 0.225, pickR(['#2f5fa8', '#9c2f3a', '#2f7a55']), 0, 0, 0);
      for (const q of [-1, 1]) {
        bx(b, 0.155, 0.012, 0.21, '#f6f3e9', q * 0.079, 0.008, 0);
        for (let i = 0; i < 7; i++)
          bx(b, 0.11 - (i === 6 ? 0.05 : 0), 0.0015, 0.004, '#8a8a88', q * 0.079, 0.02, -0.08 + i * 0.026);
      }
    };
    const satchel = (g, x, s, y) => {
      const c = pickR(['#30343c', '#7c2f35', '#27406e', '#5a5f3c']);
      part(g, roundBox(0.3, 0.38, 0.17, 0.6), c, x, y + 0.19, s * 0.8);
      part(g, roundBox(0.22, 0.18, 0.07, 0.5), c, x, y + 0.13, s * 0.9);
    };
    const all = [...tables.map(g => [g, 0]), ...seats.bench.map(g => [g, 0]), ...seats.long.map(g => [g, 1])],
      cx = L.VOLLEY.at[0],
      cz = -L.VOLLEY.at[1];
    for (const [g, long] of all) {
      const y = long ? 0.76 : 0.78,
        sy = 0.46,
        near = Math.hypot(g.position.x - cx, g.position.z - cz) < 30,
        mood = r(),
        full = low ? 0.5 : quality === 'medium' ? 0.66 : 0.8;
      for (const s of [-1, 1])
        for (const x0 of long ? [-1.65, -0.62, 0.62, 1.65] : [-0.42, 0.42]) {
          const u = r(),
            x = x0 + (r() - 0.5) * 0.1,
            w = r();
          if (u > full) {
            if (u > 0.93) satchel(g, x, s, sy);
            continue;
          }
          const act =
            mood < 0.45
              ? w < 0.75
                ? 'eat'
                : w < 0.9
                  ? 'study'
                  : null
              : w < 0.4
                ? 'study'
                : w < 0.72
                  ? 'write'
                  : w < 0.85
                    ? 'eat'
                    : null;
          if (act === 'eat') meal(g, x, s, y);
          else if (act === 'study') laptop(g, x, s, y);
          else if (act === 'write') book(g, x, s, y);
          else drink(g, x + 0.1, s * 0.25, y);
          if (act && act !== 'eat' && r() < 0.4) drink(g, x + 0.24, s * 0.22, y);
          seat(g, x, s * 0.76, s > 0 ? PI : 0, {
            act,
            shirt: pickR(SHIRT),
            pants: pickR(PANTS),
            skin: skins[(r() * 4) | 0],
            long: r() < 0.48,
            live: near && !long,
          });
          crowd.at(-1).table = g;
        }
    }
  }

  // the little satellite dish on the hill: concrete pad, steel pedestal, ribbed dish with its feed on three struts, and a cable box
  {
    const [hx, hn] = L.HILL.at,
      g = at(hx, -hn, 2.35 + PI),
      W = '#dfe2e1',
      S = '#8b9296',
      D = '#5c6367';
    circle(hx, -hn, 0.8);
    used.push({ x: hx, z: -hn, r: 2 });
    bx(g, 1.5, 0.24, 1.5, '#b9b4a8', 0, -0.08, 0);
    bx(g, 1.3, 0.03, 1.3, '#c6c1b6', 0, 0.16, 0);
    cy(g, 0.2, 0.2, 0.04, D, 0, 0.19, 0, 14);
    cy(g, 0.085, 0.075, 1.12, S, 0, 0.2, 0, 14);
    for (let k = 0; k < 4; k++) {
      const a = (k * PI) / 2 + PI / 4;
      cy(g, 0.018, 0.018, 0.05, D, sin(a) * 0.15, 0.22, cos(a) * 0.15, 6);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3 + 0.5,
        o = part(g, new THREE.CylinderGeometry(0.018, 0.018, 0.78, 6), S, sin(a) * 0.24, 0.52, cos(a) * 0.24);
      o.rotation.set(-0.62, a, 0, 'YXZ');
    }
    const head = new THREE.Group();
    head.position.set(0, 1.42, 0);
    head.rotation.x = 0.72;
    g.add(head);
    bx(head, 0.26, 0.16, 0.22, D, 0, -0.2, 0);
    for (const s of [-1, 1]) bx(head, 0.03, 0.34, 0.2, S, s * 0.14, -0.26, 0);
    const F = 0.82,
      R0 = 1.18,
      y = r => (r * r) / (4 * F),
      prof = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(0.001 + (R0 * i) / 12, y((R0 * i) / 12))),
      dish = new THREE.Mesh(paint(new THREE.LatheGeometry(prof, 44), W), brolly);
    head.add(dish);
    part(head, new THREE.TorusGeometry(R0, 0.02, 6, 44), S, 0, y(R0), 0, PI / 2);
    part(head, new THREE.TorusGeometry(R0 * 0.55, 0.014, 5, 36), S, 0, y(R0 * 0.55) - 0.035, 0, PI / 2);
    cy(head, 0.16, 0.2, 0.06, D, 0, -0.07, 0, 16);
    const strut = (p, q, r, c) => {
      const a = V3(...p),
        b = V3(...q),
        o = part(head, new THREE.CylinderGeometry(r, r, a.distanceTo(b), 6), c);
      o.position.copy(a).lerp(b, 0.5);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), b.sub(a).normalize());
    };
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12,
        at2 = (r, d) => [sin(a) * r, y(r) - d, cos(a) * r];
      strut(at2(0.14, 0.055), at2(0.62, 0.055), 0.012, S);
      strut(at2(0.62, 0.055), at2(R0 - 0.01, 0.04), 0.01, S);
    }
    for (let k = 0; k < 3; k++) {
      const a = (k * TAU) / 3;
      strut([sin(a) * R0 * 0.93, y(R0 * 0.93), cos(a) * R0 * 0.93], [sin(a) * 0.06, F + 0.02, cos(a) * 0.06], 0.011, D);
    }
    cy(head, 0.075, 0.06, 0.12, W, 0, F - 0.06, 0, 14);
    cy(head, 0.04, 0.04, 0.16, D, 0, F + 0.05, 0, 10);
    bx(g, 0.34, 0.46, 0.2, '#c9cdca', -0.5, 0.19, -0.46);
    bx(g, 0.3, 0.015, 0.22, '#aeb3b0', -0.5, 0.65, -0.46);
    part(g, new THREE.TorusGeometry(0.2, 0.012, 5, 14, PI), '#1c1e20', -0.28, 0.4, -0.3).rotation.y = 0.7;
  }

  // lawn outline pushed clear of the roads, used for kerb and hedges
  const COURT_ROAD = ROADS[3 + L.CAMPUS_ROADS.findIndex(r => r.name === 'court')],
    lawnGap = (x, z) => {
      let d = 1e9;
      for (const r of ROADS) if (r !== COURT_ROAD) d = min(d, r[0].nearest(x, z).d - r[1] / 2);
      return d;
    }; // the lawn's south kerb doubles as the kerb of the court road
  const outline = (inset, step) => {
    const o = [],
      P = L.LAWN,
      cx = P.reduce((a, p) => a + p[0], 0) / 4,
      cn = P.reduce((a, p) => a + p[1], 0) / 4;
    for (let k = 0; k < 4; k++) {
      const a = P[k],
        b = P[(k + 1) % 4],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
      for (let i = 0; i < n; i++) {
        let x = lerp(a[0], b[0], i / n),
          y = lerp(a[1], b[1], i / n),
          d = Math.hypot(cx - x, cn - y),
          ux = (cx - x) / d,
          un = (cn - y) / d;
        x += ux * inset;
        y += un * inset;
        let q = 0;
        while (lawnGap(x, -y) < 1.55 + max(0, inset) && q++ < 60) {
          x += ux * 0.1;
          y += un * 0.1;
        }
        o.push([x, -y, k]);
      }
    }
    return o;
  };
  const kerb = outline(0, 1.5);

  // brown benches facing the lawn, bins next to them
  const W1 = '#8a5a34',
    W2 = '#6f4527',
    centre = [-8, -25];
  const bench = (x, z, ry) => {
    const g = at(x, z, ry);
    for (let i = 0; i < 3; i++) bx(g, 1.7, 0.045, 0.13, W1, 0, 0.42, -0.15 + i * 0.15);
    for (let i = 0; i < 2; i++) bx(g, 1.7, 0.14, 0.04, W1, 0, 0.56 + i * 0.18, -0.27 - i * 0.03, -0.14);
    for (const s of [-1, 1]) {
      bx(g, 0.09, 0.42, 0.42, W2, s * 0.68, 0, 0);
      bx(g, 0.08, 0.5, 0.06, W2, s * 0.68, 0.4, -0.3, -0.14);
    }
    used.push({ x, z, r: 1 });
    colliders.push({ type: 'obb', x, z, hw: 0.85, hd: 0.32, rot: ry });
    return g;
  };
  const benches = [];
  {
    const ring = outline(-1.2, 1);
    for (const f of [0.05, 0.19, 0.42, 0.55, 0.63, 0.71]) {
      const p = ring[(f * ring.length) | 0];
      if (
        roadGap(p[0], p[1]) < 1.9 ||
        !ok(p[0], p[1], { build: 1 }) ||
        !free(p[0], p[1], 1.4) ||
        sightGap(p[0], p[1]) < 1.4
      )
        continue;
      benches.push(bench(p[0], p[1], Math.atan2(centre[0] - p[0], centre[1] - p[1])));
    }
  }
  if (benches[0]) seat(benches[0], 0.35, 0.02, 0, { shirt: NAVY, skin: skins[2], long: true });
  const bin = (x, z) => {
    if (!ok(x, z, { build: 0.6 }) || !free(x, z, 0.5)) return;
    const g = at(x, z, R() * 6);
    cy(g, 0.2, 0.25, 0.72, '#2f6d4c', 0, 0.06, 0, 12);
    cy(g, 0.27, 0.27, 0.06, '#23543a', 0, 0.78, 0, 12);
    cy(g, 0.22, 0.14, 0.09, '#23543a', 0, 0.84, 0, 12);
    used.push({ x, z, r: 0.5 });
    circle(x, z, 0.28);
  };
  for (const [b, o] of [...benches.slice(0, 4).map(b => [b, 1.6]), [tables[0], 2.3], [tables[4], 2.3]])
    if (b) {
      const v = V3(o, 0, 0.1).applyAxisAngle(V3(0, 1, 0), b.rotation.y);
      bin(b.position.x + v.x, b.position.z + v.z);
    }

  // volleyball
  const vg = at(L.VOLLEY.at[0], -L.VOLLEY.at[1], L.VOLLEY.rot),
    HW = 4.1,
    rot = (lx, lz) =>
      V3(lx, 0, lz)
        .applyAxisAngle(V3(0, 1, 0), L.VOLLEY.rot)
        .add(vg.position);
  for (const s of [-1, 1]) {
    cy(vg, 0.3, 0.27, 0.14, '#26282c', s * HW, 0, 0, 14);
    cy(vg, 0.055, 0.055, 2.5, '#2149ad', s * HW, 0.1, 0, 10);
    cy(vg, 0.115, 0.115, 1.15, '#f2c31c', s * HW, 0.32, 0, 12);
    const p = rot(s * HW, 0);
    circle(p.x, p.z, 0.32);
  }
  const netTex = texture(1024, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#1c1f24';
    g.lineWidth = 2.6;
    g.beginPath();
    for (let x = 0; x <= w; x += 12.8) {
      g.moveTo(x, 0);
      g.lineTo(x, h);
    }
    for (let y = 0; y <= h; y += 12.8) {
      g.moveTo(0, y);
      g.lineTo(w, y);
    }
    g.stroke();
    g.fillStyle = '#f4f4ef';
    g.fillRect(0, 0, w, 11);
    g.fillRect(0, h - 7, w, 7);
  });
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(HW * 2 - 0.1, 1),
    new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.9,
      depthWrite: false,
    }),
  );
  net.position.set(vg.position.x, 2.03, vg.position.z);
  net.rotation.y = L.VOLLEY.rot;
  group.add(net);
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 18, 12),
    new THREE.MeshStandardMaterial({
      roughness: 0.55,
      map: texture(256, 128, (g, w, h) => {
        g.fillStyle = '#f6cf22';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#1f4fb8';
        for (const y of [0.34, 0.56]) g.fillRect(0, h * y, w, h * 0.1);
      }),
    }),
  );
  ball.castShadow = true;
  group.add(ball);
  const pA = rot(-0.6, 3.1),
    pB = rot(0.7, -3.1);
  for (const p of [pA, pB]) used.push({ x: p.x, z: p.z, r: 0.6 });

  // no lamp posts on this campus; the spots stay reserved so that nothing else grows there
  for (const [i, st, off, from] of [
    [0, 27, 1, 14],
    [1, 21, -1, 12],
    [2, 26, 1, 14],
  ]) {
    const [p, w] = ROADS[3 + i];
    for (let s = from; s < p.length - 8; s += st)
      for (const o of [off, -off]) {
        const a = p.at(s, o * (w / 2 + 1.6));
        if (ok(a.x, a.z, { build: 0.8 }) && free(a.x, a.z, 0.8) && sightGap(a.x, a.z) > 0.9) {
          used.push({ x: a.x, z: a.z, r: 0.7 });
          break;
        }
      }
  }

  // standing and walking students; walkers move along straight paths off the road
  const stand = (x, z, ry, o) => {
    if (!ok(x, z, { build: 0.8 }) || !free(x, z, 0.4)) return;
    used.push({ x, z, r: 0.5 });
    crowd.push({ pose: 'stand', x, z, ry, ...o });
  };
  stand(-1.5, -15.8, 2.6, { shirt: NAVY, skin: skins[0], bag: '#30343c' });
  stand(-0.7, -16.8, -0.6, { shirt: WHITE, skin: skins[2], long: true });
  stand(9, -28, -0.5, { shirt: NAVY, skin: skins[3], long: true, bag: '#7c2f35' });
  const walks = [
    { a: [-22, 29.5], b: [3, 36], shirt: WHITE, skin: skins[1], bag: '#27406e' },
    { a: [9, 32.5], b: [-3, 29.4], shirt: NAVY, skin: skins[2], long: true, bag: '#8d5b3a' },
  ];

  {
    // people in the IDG canteen: at its tables, in the queue, and behind the counter
    const B = L.B.IDG,
      c = cos(B.rot),
      s = sin(B.rot),
      K = L.CANTEEN,
      r = L.rng(808),
      pickR = a => a[(r() * a.length) | 0],
      put = (pose, lx, dp, face, o) => {
        const lz = B.d / 2 - dp;
        crowd.push({
          pose,
          x: B.at[0] + lx * c + lz * s,
          z: -B.at[1] - lx * s + lz * c,
          ry: B.rot + face,
          y: L.IDG_Y + K.floor,
          shirt: pickR([WHITE, WHITE, NAVY, NAVY, '#6d7f93', '#8d3b3f', '#3f6b57']),
          skin: skins[(r() * 4) | 0],
          long: r() < 0.5,
          ...o,
        });
      };
    for (const [lx, dp] of L.CANTEEN_TABLES)
      for (const e of [-1, 1])
        for (const q of [-0.32, 0.32])
          if (r() < (low ? 0.4 : 0.68))
            put('sit', lx + q, dp - e * 0.74, e > 0 ? PI : 0, { act: r() < 0.75 ? 'eat' : null });
    for (const [dp, f] of [
      [2.35, 0],
      [3.75, 1],
      [5.2, 0],
    ])
      put('stand', K.x0 + 1.16, dp, PI / 2, { act: 'serve', shirt: '#efece4', long: !!f }); // servers scooping food on to plates
    for (const [lx, dp, f, a] of [
      [2.98, 2.3, -PI / 2, 'tray'],
      [2.98, 3.7, -PI / 2, 'tray'],
      [2.98, 5.1, -PI / 2, 'tray'],
      [3.35, 6.1, -2.4, null],
      [7, 2.3, 0.9, 'tray'],
    ])
      put('stand', K.x0 + lx, dp, f, { act: a, bag: a ? undefined : '#27406e' });
    for (const [lx, p] of L.CANTEEN_OUT)
      for (const e of [-1, 1])
        for (const q of [-0.32, 0.32])
          if (r() < (low ? 0.45 : 0.72))
            put('sit', lx + q, -p - e * 0.74, e > 0 ? PI : 0, { act: r() < 0.75 ? 'eat' : null, y: L.IDG_Y });
    put('stand', -8.6, -1.5, 2, { bag: '#7c2f35', y: L.IDG_Y });
    put('stand', -7.7, -1.9, -1.2, { long: true, y: L.IDG_Y });
  }
  group.add(bake(props));
  const pmMat = peopleMaterial(),
    merged = new Geo(),
    an = [];
  const livePerson = o => {
    const live = {
        uP: { value: new THREE.Vector4() },
        uC: { value: 0 },
        uNeck: { value: o.pose === 'sit' ? 1.06 : 0.95 },
      },
      m = new THREE.Mesh(person(o), peopleMaterial(live));
    m.castShadow = m.receiveShadow = true;
    m.userData.keep = true;
    group.add(m);
    return { mesh: m, u: live.uP, c: live.uC };
  };
  crowd.forEach((o, k) => {
    if (o.live) {
      const p = livePerson({ ...o, ph: k * 1.7 }),
        y = L.lift(o.x, o.z);
      p.mesh.position.set(o.x, y, o.z);
      p.mesh.rotation.order = 'YXZ';
      p.mesh.rotation.y = o.ry;
      heads.push({
        ...p,
        x: o.x,
        z: o.z,
        y: y + 1.32,
        out: Math.atan2(o.x - o.table.position.x, o.z - o.table.position.z),
      });
      return;
    }
    const g = person({ ...o, ph: k * 1.7 });
    M.compose(
      V3(o.x, o.y ?? L.lift(o.x, o.z), o.z),
      Q.setFromAxisAngle(V3(0, 1, 0), o.ry),
      V3(1, 1, 1).multiplyScalar(0.96 + ((k * 37) % 9) * 0.01),
    );
    g.applyMatrix4(M);
    const s = merged.p.length / 3,
      A = g.attributes;
    for (const [d, n] of [
      ['p', 'position'],
      ['n', 'normal'],
      ['u', 'uv'],
      ['c', 'color'],
      ['s', 'aSway'],
    ])
      for (const v of A[n].array) merged[d].push(v);
    for (let i = 0; i < A.position.count; i++) an.push(0, 0, 0, k * 1.7);
    for (const i of g.index.array) merged.i.push(s + i);
  });
  const cg = merged.done();
  cg.setAttribute('aAnim', new THREE.Float32BufferAttribute(an, 4));
  const cm = new THREE.Mesh(cg, pmMat);
  cm.castShadow = cm.receiveShadow = true;
  group.add(cm);
  const walkers = walks.map((w, k) => {
    const m = new THREE.Mesh(person({ ...w, pose: 'walk', ph: k * 2 }), pmMat);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return {
      m,
      ax: w.a[0],
      az: -w.a[1],
      dx: w.b[0] - w.a[0],
      dz: w.a[1] - w.b[1],
      len: Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]),
      ph: k * 9,
    };
  });

  // ---- campus trees
  const trunk = (x, z, r, c = r) => {
    used.push({ x, z, r });
    if (roadGap(x, z) < 14 || L.inPoly(x, z, L.GROVE)) circle(x, z, c);
  };
  const rain = [],
    inGrove = (x, z) => L.inPoly(x, z, L.GROVE);
  {
    const pts = [];
    for (let k = 0; k < 26; k++) {
      let best = null,
        bd = -1; // best-candidate sampling: even, but not a grid
      for (let q = 0; q < 160; q++) {
        const x = lerp(-20, 34, R()),
          z = -lerp(-37, 18, R());
        if (!inGrove(x, z) || !ok(x, z, { build: 4 }) || sightGap(x, z) < 1.2 || !free(x, z, 0.7)) continue;
        let d = 1e9;
        for (const p of pts) d = min(d, Math.hypot(p.x - x, p.z - z));
        if (d > bd) {
          bd = d;
          best = { x, z };
        }
      }
      if (!best || bd < 4) continue;
      const s = 0.8 + R() * 0.24;
      pts.push(best);
      rain.push({ ...best, s, sy: 1 + R() * 0.16, l: 1.12 });
    }
    for (const p of pts) trunk(p.x, p.z, 0.55, 0.45);
  }
  const inside = rain.length;
  for (let i = 0; i < 8; i++) {
    const t = (i + 0.5) / 8,
      x = lerp(18, 76, t),
      n = lerp(-100, -84, t) + 2.6 + R(),
      z = -n;
    if (ok(x, z, { build: 4, wall: 3.4 }) && free(x, z, 1)) {
      rain.push({ x, z, s: 0.76 + R() * 0.16, sy: 1.08, l: 1.12 });
      trunk(x, z, 0.5, 0.42);
    }
  }
  {
    const e = L.path([
      [20, 127],
      [79.5, -86.5],
    ]);
    for (let s = 14; s < e.length - 24; s += 14 + R() * 6)
      for (const o of [-4.6, -6.5, 4.2]) {
        const a = e.at(s, o);
        if (!ok(a.x, a.z, { build: 5, wall: 3.6 }) || !free(a.x, a.z, 4)) continue;
        rain.push({ x: a.x, z: a.z, s: 0.7 + R() * 0.24, sy: 1.05, l: 1.12 });
        trunk(a.x, a.z, 0.5, 0.42);
        break;
      }
  }
  // a few big ones in the field beyond the west wall and across the lane, as in the reel
  for (const [x, n] of [
    [-72, 60],
    [-88, 12],
    [-66, -40],
    [-40, -152],
    [32, -128],
    [66, -119],
  ])
    if (ok(x, -n, { road: 3 })) {
      rain.push({ x, z: -n, s: 0.72 + R() * 0.26, sy: 1.05, l: 1.12 });
      trunk(x, -n, 0.5, 0.42);
    }

  {
    const B = L.B.IDG,
      nx = sin(B.rot),
      nz = cos(B.rot);
    for (const t of rain) {
      const d = L.PROMENADE + 1.15 - boxGap(t.x, t.z, B);
      if (d <= 0 || d > 6 || !L.inPoly(t.x, t.z, L.GROVE)) continue;
      const c = colliders.find(q => q.type === 'circle' && q.x === t.x && q.z === t.z),
        u = used.find(q => q.x === t.x && q.z === t.z);
      t.x += nx * d;
      t.z += nz * d;
      for (const q of [c, u])
        if (q) {
          q.x = t.x;
          q.z = t.z;
        }
    }
  } // rain trees stand back behind the kerb of the IDG road
  const tier = [],
    addTier = (x, z, s) => {
      const mr = ROADS[3][0].nearest(x, z);
      if (
        (mr.d < 8 && (mr.side < 0 || L.lift(x, z))) ||
        !ok(x, z, { build: 2.2 * s }) ||
        !free(x, z, 1.9) ||
        sightGap(x, z) < 3.4
      )
        return;
      const w = min(1, (wallGap(x, z) - 0.35) / (3.1 * s));
      if (w < 0.5) return;
      const t = { x, z, s, w, sy: 0.94 + R() * 0.14, l: 1.08 },
        D = L.B.IDT,
        dx = x - D.at[0],
        dz = z + D.at[1],
        lx = dx * cos(D.rot) - dz * sin(D.rot),
        lz = dx * sin(D.rot) + dz * cos(D.rot);
      if ((lz > 9 && abs(lx) < 48) || (lz > -4.2 && abs(lx) < 38)) return;
      tier.push(t);
      trunk(x, z, 0.5, 0.3);
    }; // none on the IDT forecourt or in front of its side doors
  {
    const ring = outline(-1.5, 1);
    ring.forEach((p, i) => {
      if (p[2] !== 0 && i % 7 === 3) addTier(p[0], p[1], 0.82 + R() * 0.22);
    });
    const [sp] = ROADS[4];
    for (const s of [5, 12, 33, 40])
      for (const o of [4.7, 5.6]) {
        const a = sp.at(s, -o);
        addTier(a.x, a.z, 0.7 + R() * 0.12);
      } // both ends of the Innovation Center front only
    const [mp] = ROADS[3];
    for (let s = 18; s < mp.length - 30; s += 9.5)
      for (const o of [1, -1]) {
        const a = mp.at(s, o * 4.75);
        if (o < 0 && s > 88 && s < 150) continue;
        addTier(a.x, a.z, 0.74 + R() * 0.24);
      }
  }

  const palms = [];
  {
    const w = L.path([
      [-1.5, -86],
      [-12.5, -51],
      [-27, -7],
      [-41, 41],
      [-59, 90],
    ]);
    for (let s = 4; s < w.length; s += 6.4) {
      const a = w.at(s, 1.3);
      if (roadGap(a.x, a.z) >= 1.5 && wallGap(a.x, a.z) > 0.9 && free(a.x, a.z, 0.8)) {
        palms.push({ x: a.x, z: a.z, s: 0.85 + R() * 0.3, w: 0.52 });
        trunk(a.x, a.z, 0.35, 0.2);
      }
    }
    const D = L.B.IDT;
    for (let i = 0; i < 9; i++) {
      const lx = -24 + i * 6,
        lz = D.d / 2 + 1.3;
      if (abs(lx) < 9 || i === 6) continue;
      const x = D.at[0] + lx * cos(D.rot) + lz * sin(D.rot),
        z = -D.at[1] - lx * sin(D.rot) + lz * cos(D.rot);
      if (roadGap(x, z) >= 1.5 && free(x, z, 0.6)) {
        palms.push({ x, z, s: 0.85 + R() * 0.2 });
        trunk(x, z, 0.35, 0.2);
      }
    }
  }

  const hedges = [];
  {
    const ring = outline(0.75, 2);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      if (p[2] === 3 || p[2] !== q[2] || (p[2] === 0 && i % 6 > 3)) return;
      const x = (p[0] + q[0]) / 2,
        z = (p[1] + q[1]) / 2;
      if (sightGap(x, z) < 0.8 || !free(x, z, 0.9) || buildGap(x, z) < 0.8) return;
      hedges.push({ x, z, s: 0.92, sy: 0.85, ry: -Math.atan2(q[1] - p[1], q[0] - p[0]) });
    });
  }

  // ---- National Road 6, in chunks along the road
  const NBp = ROADS[0][0],
    SBp = ROADS[1][0],
    CH = 6,
    chunk = [...Array(CH)].map(() => ({ shrub: [], tree: [], ban: [] })),
    ch = s => chunk[min(CH - 1, ((s / NBp.length) * CH) | 0)];
  const ux = (L.UTURN[0][0] + L.UTURN[1][0]) / 2,
    uz = -(L.UTURN[0][1] + L.UTURN[1][1]) / 2,
    onBridge = (z, m) => -z < L.BRIDGE.from + m && -z > L.BRIDGE.to - m;
  for (let s = 6; s < NBp.length; s += 9) {
    const a = NBp.at(s),
      q = SBp.at(SBp.nearest(a.x, a.z).s),
      x = (a.x + q.x) / 2,
      z = (a.z + q.z) / 2;
    if (
      Math.hypot(x - ux, z - uz) < 25 ||
      onBridge(z, 4) ||
      L.JUNCTIONS.some(j => Math.hypot(x - j[0], z + j[1]) < 14) ||
      Math.hypot(a.x - q.x, a.z - q.z) < L.NR6_WIDTH + 2 ||
      roadGap(x, z) < 1.5
    )
      continue;
    ch(s).shrub.push({ x, z, s: 0.92 + R() * 0.3, sy: 0.92 + R() * 0.2 });
    circle(x, z, 0.5);
  }
  const sugar = [],
    coco = [],
    side = (s, o) => {
      if (o > 0) return NBp.at(s, o);
      const b = NBp.at(s);
      return SBp.at(SBp.nearest(b.x, b.z).s, -o);
    };
  for (let s = 15; s < NBp.length - 10; s += 32 + R() * 24)
    for (const d of [1, -1]) {
      const k = R(),
        o = k < 0.5 ? 9.6 + R() * 1.2 : 24 + R() * 26,
        a = side(s + R() * 14, d * o);
      if (onBridge(a.z, 9) || !ok(a.x, a.z, { road: 3.2, wall: 3, build: 4, gap: 1.5 }) || !free(a.x, a.z, 2.5))
        continue;
      ch(s).tree.push({ x: a.x, z: a.z, s: 0.8 + R() * 0.5, sy: 0.9 + R() * 0.25 });
      trunk(a.x, a.z, 1, 0.35);
    }
  for (let s = 40; s < NBp.length - 10; s += 40 + R() * 30)
    for (const d of [1, -1]) {
      const a = side(s, d * (R() < 0.3 ? 11.5 + R() * 2 : 20 + R() * 34));
      if (onBridge(a.z, 9) || !ok(a.x, a.z, { road: 4, wall: 3.2, build: 3, gap: 1.3 }) || !free(a.x, a.z, 1.6))
        continue;
      ch(s).ban.push({ x: a.x, z: a.z, s: 0.85 + R() * 0.45 });
      trunk(a.x, a.z, 0.8, 0.35);
    }
  {
    const lp = ROADS[2][0];
    for (let s = 24; s < lp.length - 10; s += 17 + R() * 9) {
      const d = R() < 0.5 ? 1 : -1,
        a = lp.at(s, d * (6.4 + R() * 2));
      if (!ok(a.x, a.z, { road: 2.2, wall: 3.6, build: 4, gap: 1.5 }) || !free(a.x, a.z, 2)) continue;
      const c = chunk[CH - 1];
      (R() < 0.55 ? c.tree : c.ban).push({ x: a.x, z: a.z, s: 0.8 + R() * 0.35 });
      trunk(a.x, a.z, 0.9, 0.32);
    }
  }
  for (let k = 0, t = 0; k < 52 && t < 2000; t++) {
    const near = R() < 0.3;
    let x, z;
    if (near) {
      x = lerp(-260, 200, R());
      z = -lerp(-230, 260, R());
    } else {
      const a = side(R() * NBp.length, (R() < 0.5 ? -1 : 1) * (32 + R() * R() * 190));
      x = a.x;
      z = a.z;
    }
    if ((x > -62 && x < 84 && -z > -112 && -z < 130) || inRiver(x, z)) continue;
    if (!ok(x, z, { road: 5, wall: 4, build: 6, gap: 2 }) || !free(x, z, 4)) continue;
    k++;
    const n = 1 + ((R() * 3) | 0);
    for (let j = 0; j < n; j++) {
      const X = x + j * (3 + R() * 4),
        Z = z + (R() - 0.5) * 9;
      if (!ok(X, Z, { road: 5, wall: 3, build: 5, gap: 2 }) || inRiver(X, Z)) continue;
      (k % 5 < 3 ? sugar : coco).push({ x: X, z: Z, s: 0.78 + R() * 0.42, tilt: (R() - 0.5) * 0.06 });
      trunk(X, Z, 1, 0.32);
    }
  }

  // ---- grass
  const G = [],
    want = low ? 3500 : 8000;
  let guard = 0;
  while (G.length < want * 0.7 && guard++ < 60000) {
    const x = lerp(-31, 14, R()),
      z = -lerp(9, 40, R());
    if (
      !L.inPoly(x, z, L.LAWN) ||
      roadGap(x, z) < 1.7 ||
      boxGap(x, z, LETTER_BOX) < 0.1 ||
      boxGap(x, z, L.VOLLEY) < 0.15
    )
      continue;
    G.push({ x, z, s: 0.75 + R() * 0.6 });
  }
  const rim = kerb.filter(p => p[2] !== 0); // a denser line against the kerb
  for (let i = 0; i < want * 0.06; i++) {
    const p = rim[(R() * rim.length) | 0],
      x = p[0] + (R() - 0.5) * 1.6,
      z = p[1] + (R() - 0.5) * 1.6;
    if (roadGap(x, z) >= 1.5 && buildGap(x, z) > 0.3) G.push({ x, z, s: 0.9 + R() * 0.7 });
  }
  guard = 0;
  while (G.length < want && guard++ < 30000) {
    const t = R() * el,
      i = 0.5 + R() * R() * 12,
      x = g0[0] + ex * t - en * i,
      z = -(g0[1] + en * t + ex * i);
    if (roadGap(x, z) < 1.5 || buildGap(x, z) < 0.5) continue;
    G.push({ x, z, s: 0.8 + R() * 0.8, l: 0.92 });
  }
  {
    const r = L.rng(91),
      more = low ? 1500 : 5200;
    for (let i = 0; i < more; i++) {
      const x = lerp(-21, 35, r()),
        z = -lerp(-38, 19, r());
      if (!L.inPoly(x, z, L.GROVE) || roadGap(x, z) < 0.4 || buildGap(x, z) < 3.4) continue;
      G.push({ x, z, s: 0.75 + r() * 0.75, l: 0.95 });
    }
  } // grass right through the grove
  const F = [];
  guard = 0;
  while (F.length < (low ? 500 : 1400) && guard++ < 9000) {
    let x, z;
    if (R() < 0.72) {
      const a = side(R() * NBp.length, (R() < 0.5 ? -1 : 1) * (9 + R() * R() * 26));
      x = a.x;
      z = a.z;
      if (onBridge(z, 3)) continue;
    } else {
      x = lerp(-120, -30, R());
      z = -lerp(-110, 110, R());
      if (wallGap(x, z) > 30) continue;
    }
    if (ok(x, z, { road: 2.2 })) F.push({ x, z, s: 0.7 + R() * 0.9, l: 0.95 });
  }

  const LT = [];
  for (const t of rain)
    for (let k = 0; k < 6; k++) {
      const a = R() * TAU,
        d = 1 + R() * 4.6,
        x = t.x + cos(a) * d,
        z = t.z + sin(a) * d;
      if (roadGap(x, z) > 1.2 && buildGap(x, z) > 1 && wallGap(x, z) > 1.1)
        LT.push({ x, z, s: 0.7 + R() * 0.7, y: R() * 0.012 });
    }
  const offWalk = q => boxGap(q.x, q.z, L.B.IDG) > L.PROMENADE + 0.15;
  for (const A of [G]) {
    const k = A.filter(offWalk);
    A.length = 0;
    for (const q of k) A.push(q);
  }
  const S = species;
  instances(S.rain(), rain);
  instances(S.tiered(), tier);
  instances(S.palm(), palms);
  instances(S.hedge(), hedges, {}, 420);
  instances(S.litter(), LT, { cast: false }, 220);
  instances(S.sugar(), sugar, {}, 1100);
  instances(S.coconut(), coco, {}, 1100);
  for (const c of chunk) {
    instances(S.ball(), c.shrub, {}, 260);
    instances(S.street(), c.tree, {}, 900);
    instances(S.banana(), c.ban, {}, 420);
  }
  instances(S.lawn(), G, { cast: false, hue: 0.1, light: 0.2 }, 90);
  instances(S.tuft(), F, { cast: false, hue: 0.16, light: 0.2 }, 700);

  // ---- the volleyball game: five a side, and the people at the tables near enough to be hit
  const KIT = [
      '#d8433a',
      '#d8433a',
      '#e9e6df',
      '#d8433a',
      '#2b2f38',
      '#2f62b8',
      '#e2b23a',
      '#2f62b8',
      '#2f62b8',
      '#3f8a5c',
    ],
    players = KIT.map((shirt, i) => ({
      i,
      ...livePerson({
        pose: 'walk',
        shirt,
        pants: ['#23262d', '#2c3550', '#4a4d52'][i % 3],
        skin: skins[i % 4],
        long: i % 4 === 2,
        ph: 0,
      }),
    }));
  const round = [
    ...colliders.filter(c => c.type === 'circle' && Math.hypot(c.x - L.VOLLEY.at[0], c.z + L.VOLLEY.at[1]) < 48),
    ...seats.long.flatMap(g =>
      [-1.5, 0, 1.5].map(t => {
        const v = V3(t, 0, 0).applyAxisAngle(V3(0, 1, 0), g.rotation.y);
        return { x: g.position.x + v.x, z: g.position.z + v.z, r: 1.1 };
      }),
    ),
  ];
  const clear = h => {
    const s = h.x - L.VOLLEY.at[0],
      t = h.z + L.VOLLEY.at[1],
      l2 = s * s + t * t;
    return rain.every(q => {
      const k = clamp(((q.x - L.VOLLEY.at[0]) * s + (q.z + L.VOLLEY.at[1]) * t) / l2);
      return k > 0.97 || Math.hypot(q.x - L.VOLLEY.at[0] - s * k, q.z + L.VOLLEY.at[1] - t * k) > 0.75;
    });
  };
  const game = volleyGame({ group, toWorld: rot, players, heads: heads.filter(clear), ball, circles: round });
  globalThis.__volley = game;
  game.hits = heads.filter(clear).length;

  function update(dt, time, o) {
    setWind(time);
    if (o && o.camera) hideFar(far, o.camera.position);
    if (!o || !o.camera || Math.hypot(o.camera.position.x - L.VOLLEY.at[0], o.camera.position.z + L.VOLLEY.at[1]) < 130)
      game.update(dt || 0.016, o);
    for (const w of walkers) {
      const t = (time * 1.15 + w.ph) % (w.len * 2),
        back = t > w.len,
        k = (back ? w.len * 2 - t : t) / w.len;
      w.m.position.set(w.ax + w.dx * k, L.KERB, w.az + w.dz * k);
      w.m.rotation.y = Math.atan2(back ? -w.dx : w.dx, back ? -w.dz : w.dz);
    }
  }
  update(0, 0);
  let tris = 0,
    calls = 0;
  group.traverse(m => {
    if (m.isMesh) {
      calls++;
      tris += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.count ?? 1);
    }
  });
  return {
    group,
    colliders,
    update,
    stats: {
      tris,
      calls,
      grove: inside,
      rain: rain.length,
      tier: tier.length,
      palms: palms.length,
      hedges: hedges.length,
      sugar: sugar.length,
      coco: coco.length,
      grass: G.length,
      field: F.length,
      people: crowd.length + walkers.length,
      tables: tables.length,
      benches: benches.length,
      chunks: chunk.map(c => [c.shrub.length, c.tree.length, c.ban.length].join('/')),
    },
  };
}
