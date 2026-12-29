// National Road 6, north -4000 to -2493: timber restaurant, wholesale warehouse and hotel, the great Buddhist gate.
// Own materials (carved stone, paving, timber, gold, signs, leaves, flags) sit next to the shared street toolkit.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { street } from './roadside.js';
import { canvas } from '../../core/kit.js';
import { makeHatchLow, makeTuktukLow } from '../../vehicles/cars.js';

const TAU = Math.PI * 2,
  KP = "'Kantumruy Pro'",
  MO = "'Moul'";
const cut = (pts, n0, n1) => {
  // part of a polyline between two north coordinates, in its own direction
  const lo = Math.min(n0, n1),
    hi = Math.max(n0, n1),
    out = [];
  pts.forEach((p, i) => {
    if (i) {
      const q = pts[i - 1];
      for (const n of p[1] > q[1] ? [lo, hi] : [hi, lo])
        if ((q[1] - n) * (p[1] - n) < 0) {
          const t = (n - q[1]) / (p[1] - q[1]);
          out.push([q[0] + (p[0] - q[0]) * t, n]);
        }
    }
    if (p[1] >= lo && p[1] <= hi) out.push(p);
  });
  return out;
};
export const OPENINGS = [
  [-3432, -3416],
  [-2796, -2780],
]; // median gaps, north coordinates

// ------------------------------------------------------------------ textures
const texOf = (cv, srgb, rep) => {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const gray = v => {
  v = Math.max(0, Math.min(255, (v * 255) | 0));
  return `rgb(${v},${v},${v})`;
};
// Relief painting: every stroke and fill is drawn as nested shapes of rising grey, which gives rounded profiles.
const tube = (g, p, w, h0, h1, n = 7) => {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let k = 0; k < n; k++) {
    const r = 1 - k / n;
    g.lineWidth = w * r;
    g.strokeStyle = gray(h0 + (h1 - h0) * Math.sqrt(1 - r * r + (1 / n) * r));
    g.stroke(p);
  }
};
const LEAF = new Path2D(
  'M-.26 0C-.52 .26-.42 .5-.3 .6C-.33 .68-.2 .74-.16 .74C-.14 .86.02 .92.14 1.06C.14 .92.2 .86.26 .8C.24 .74.36 .66.36 .56C.5 .42.46 .14.26 0Z',
);
const leaf = (g, x, y, a, l, h0, h1, w = 0.8) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(l * w, l);
  for (let k = 0; k < 6; k++) {
    const s = 1 - k * 0.15;
    g.save();
    g.translate(0, 0.36 * (1 - s));
    g.scale(s, s);
    g.fillStyle = gray(h0 + (h1 - h0) * (k ? 0.45 + k * 0.11 : 0.22));
    g.fill(LEAF);
    g.restore();
  }
  g.strokeStyle = gray(h0 + (h1 - h0) * 0.35);
  g.lineWidth = 0.045;
  g.beginPath();
  g.moveTo(0, 0.02);
  g.quadraticCurveTo(-0.03, 0.5, 0.09, 0.92);
  for (const t of [0.2, 0.4, 0.6]) {
    g.moveTo(-0.01, t);
    g.lineTo(-0.24, t + 0.16);
    g.moveTo(0, t);
    g.lineTo(0.27, t + 0.14);
  }
  g.stroke();
  g.restore();
};
const scroll = (g, x, y, r, dir, a0, h0, h1) => {
  // vine volute with leaflets and a rosette
  for (let i = 0; i < 7; i++) {
    const a = a0 + dir * i * 0.8;
    leaf(
      g,
      x + Math.cos(a) * r * 0.8,
      y + Math.sin(a) * r * 0.8,
      a - Math.PI / 2 + dir * 0.75,
      r * 0.75,
      h0,
      h1 * 0.92,
    );
  }
  const p = new Path2D();
  for (let i = 0; i <= 34; i++) {
    const t = i / 34,
      a = a0 + dir * t * 9.4,
      q = r * (0.86 - 0.66 * t);
    p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  tube(g, p, r * 0.25, h0, h1, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const c = new Path2D();
    c.arc(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.15, 0.001, 0, TAU);
    tube(g, c, r * 0.16, h0, h1, 4);
  }
  const c = new Path2D();
  c.arc(x, y, 0.001, 0, TAU);
  tube(g, c, r * 0.2, h0, h1 * 1.1, 4);
};
function blurF(src, W, H, r, wrap) {
  // separable box blur with running sums
  const mid = new Float32Array(W * H),
    out = new Float32Array(W * H),
    k = 1 / (2 * r + 1);
  for (let y = 0; y < H; y++) {
    const o = y * W;
    let a = 0;
    for (let i = -r; i <= r; i++) a += src[o + (wrap ? (i + W) % W : i < 0 ? 0 : i)];
    for (let x = 0; x < W; x++) {
      mid[o + x] = a * k;
      const p = x + r + 1,
        q = x - r;
      a += src[o + (p < W ? p : wrap ? p - W : W - 1)] - src[o + (q >= 0 ? q : wrap ? q + W : 0)];
    }
  }
  const c = new Float32Array(W),
    row = y => (wrap ? (y + H) % H : y < 0 ? 0 : y >= H ? H - 1 : y) * W;
  for (let i = -r; i <= r; i++) {
    const o = row(i);
    for (let x = 0; x < W; x++) c[x] += mid[o + x];
  }
  for (let y = 0; y < H; y++) {
    const o = y * W,
      p = row(y + r + 1),
      q = row(y - r);
    for (let x = 0; x < W; x++) {
      out[o + x] = c[x] * k;
      c[x] += mid[p + x] - mid[q + x];
    }
  }
  return out;
}
function relief(W, H, draw, { k, amp, wrap = false, base = [97, 103, 107], R }) {
  // k px per metre, amp metres of depth at white
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = gray(0.12);
  g.fillRect(0, 0, W, H);
  draw(g);
  const im = g.getImageData(0, 0, W, H),
    d = im.data;
  let h = new Float32Array(W * H);
  for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255;
  h = blurF(h, W, H, 1, wrap);
  const soft = blurF(h, W, H, Math.round(k * 0.07), wrap),
    wide = blurF(h, W, H, Math.round(k * 0.3), wrap);
  const n = document.createElement('canvas'),
    c = document.createElement('canvas');
  n.width = c.width = W;
  n.height = c.height = H;
  const gn = n.getContext('2d'),
    gc = c.getContext('2d'),
    N = gn.createImageData(W, H),
    A = gc.createImageData(W, H),
    s = amp * k * 0.5;
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i++) {
      const l = wrap ? y * W + ((x + W - 1) % W) : i - (x > 0),
        r = wrap ? y * W + ((x + 1) % W) : i + (x < W - 1),
        u = i - (y > 0 ? W : 0),
        b = i + (y < H - 1 ? W : 0),
        nx = (h[l] - h[r]) * s,
        ny = (h[b] - h[u]) * s,
        q = 127 / Math.hypot(nx, ny, 1),
        j = i * 4;
      N.data[j] = 128 + nx * q;
      N.data[j + 1] = 128 + ny * q;
      N.data[j + 2] = 128 + q;
      N.data[j + 3] = 255;
      const ao =
          Math.max(0.42, Math.min(1.42, 0.98 + (h[i] - soft[i]) * 1.9 + (h[i] - wide[i]) * 0.75)) * (0.95 + R() * 0.1),
        dust = Math.max(0, (ny * q) / 127) * 0.12;
      for (let t = 0; t < 3; t++) A.data[j + t] = base[t] * ao + dust * 255 * [0.9, 0.86, 0.78][t];
      A.data[j + 3] = 255;
    }
  gn.putImageData(N, 0, 0);
  gc.putImageData(A, 0, 0);
  return { h, map: c, nor: n };
}

// Pediment, right half: x 0..7.6 m, y 8.9..18.5 m
const PX = 7.6,
  PY0 = 8.9,
  PH = 9.6,
  PK = 1024 / PX;
const OUT = [
  [0, 17],
  [0.3, 16.55],
  [1, 16.2],
  [2, 15.78],
  [3, 15.2],
  [4, 14.4],
  [5, 13.35],
  [5.8, 12.3],
  [6.45, 11.2],
  [6.9, 10.1],
  [7.05, 9.45],
];
for (const o of OUT) o[1] = 9.45 + (o[1] - 9.45) * 1.14;
const topAt = x => {
  x = Math.abs(x);
  for (let i = 1; i < OUT.length; i++)
    if (x <= OUT[i][0]) {
      const a = OUT[i - 1],
        b = OUT[i],
        t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  return OUT.at(-1)[1];
};
function pedimentRelief(R) {
  return relief(
    1024,
    Math.round(PH * PK),
    g => {
      g.setTransform(PK, 0, 0, -PK, 0, (PY0 + PH) * PK);
      const spots = [];
      for (let i = 0; i < 900; i++) {
        const x = R() * 7.3,
          y = 9.6 + R() * 8.2,
          r = 0.24 + R() * 0.3;
        if (y > topAt(x) - 0.1 || spots.some(s => Math.hypot(s[0] - x, s[1] - y) < (s[2] + r) * 0.86)) continue;
        spots.push([x, y, r]);
      }
      for (let i = 0; i < 700; i++) {
        const x = R() * 7.4,
          y = 9.4 + R() * 8.6;
        if (y < topAt(x)) leaf(g, x, y, R() * TAU, 0.24 + R() * 0.16, 0.1, 0.42);
      }
      for (const [x, y, r] of spots) scroll(g, x, y, r, R() < 0.5 ? 1 : -1, R() * TAU, 0.12, 0.56);
      // flame leaves along the rim, three rows deep
      const rim = [];
      for (let x = 0; x <= 7; x += 0.02) rim.push([x, topAt(x)]);
      let acc = 0;
      for (const [off, l, h] of [
        [1.0, 0.62, 0.5],
        [0.62, 0.66, 0.62],
        [0.2, 0.6, 0.72],
      ]) {
        acc = l * 0.3;
        for (let i = 1; i < rim.length; i++) {
          const [x0, y0] = rim[i - 1],
            [x1, y1] = rim[i],
            d = Math.hypot(x1 - x0, y1 - y0);
          acc += d;
          if (acc < l * 0.62) continue;
          acc = 0;
          const t = Math.atan2(y1 - y0, x1 - x0),
            nx = -Math.sin(t),
            ny = Math.cos(t);
          leaf(g, x0 - nx * off, y0 - ny * off, t + 0.18, l, 0.14, h, 0.95);
        }
      }
      // nested naga arches with folded lobes
      const arch = (sx, sy, w, h1) => {
        const P = (x, y) => [x * sx, 9.55 + y * sy * 1.12],
          p = new Path2D(),
          c = (...a) => p.bezierCurveTo(...P(a[0], a[1]), ...P(a[2], a[3]), ...P(a[4], a[5]));
        p.moveTo(...P(-0.3, 3.05));
        c(-0.1, 3.12, 0.05, 3.2, 0, 3.2);
        c(0.55, 3.12, 1.05, 2.75, 1.2, 2.25);
        c(1.28, 1.95, 0.98, 1.98, 1.02, 2.12);
        c(1.05, 1.72, 1.4, 1.78, 1.62, 1.7);
        c(2.05, 1.55, 2.12, 1.25, 2.08, 0.95);
        c(2.02, 0.62, 1.76, 0.72, 1.84, 0.86);
        c(1.86, 0.42, 2.25, 0.5, 2.5, 0.42);
        c(2.8, 0.32, 2.95, 0.2, 2.95, -0.05);
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = gray(0.1);
        g.lineWidth = w * 1.35;
        g.stroke(p);
        tube(g, p, w * 1.12, 0.2, h1 * 0.72, 4);
        tube(g, p, w * 0.78, h1 * 0.6, h1, 7);
        g.save();
        g.lineCap = 'butt';
        g.setLineDash([0.07, 0.075]);
        g.lineWidth = w * 0.5;
        g.strokeStyle = gray(h1 * 0.86);
        g.stroke(p);
        g.restore();
        g.lineWidth = 0.035;
        g.strokeStyle = gray(h1 * 0.55);
        g.stroke(p);
      };
      arch(2.12, 2.0, 0.52, 0.84);
      arch(1.55, 1.48, 0.46, 0.92);
      {
        const p = new Path2D();
        p.moveTo(-0.2, 13);
        p.bezierCurveTo(0.6, 12.95, 1.05, 12.6, 1.2, 12);
        p.bezierCurveTo(1.6, 11.5, 2.05, 11.2, 2.1, 10.5);
        p.lineTo(2.6, 9.5);
        p.lineTo(-0.2, 9.5);
        g.fillStyle = gray(0.16);
        g.fill(p);
        g.fillStyle = gray(0.13);
        for (let i = 0; i < 260; i++) {
          const x = R() * 2.2,
            y = 9.6 + R() * 2.8;
          leaf(g, x, y, R() * TAU, 0.16, 0.13, 0.25);
        }
      }
      arch(1, 1, 0.4, 1);
      // tympanum: wheel of the law on a lotus
      {
        const c = (r, w, h) => {
          const p = new Path2D();
          p.arc(0, 11.05, r, 0, TAU);
          tube(g, p, w, 0.16, h);
        };
        g.fillStyle = gray(0.15);
        g.beginPath();
        g.arc(0, 11.05, 0.92, 0, TAU);
        g.fill();
        c(0.74, 0.15, 0.5);
        c(0.54, 0.06, 0.4);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU,
            p = new Path2D();
          p.moveTo(Math.cos(a) * 0.18, 11.05 + Math.sin(a) * 0.18);
          p.lineTo(Math.cos(a) * 0.72, 11.05 + Math.sin(a) * 0.72);
          tube(g, p, 0.09, 0.16, 0.46, 4);
          leaf(
            g,
            Math.cos(a + 0.39) * 0.82,
            11.05 + Math.sin(a + 0.39) * 0.82,
            a + 0.39 - Math.PI / 2,
            0.26,
            0.15,
            0.42,
          );
        }
        c(0.001, 0.34, 0.6);
        for (let i = -4; i < 5; i++) leaf(g, i * 0.24, 9.72, -i * 0.12, 0.52 - Math.abs(i) * 0.03, 0.15, 0.46, 0.9);
      }
      for (let i = 0; i < 24; i++) leaf(g, 0.16 + i * 0.315, 8.98, 0, 0.5, 0.2, 0.8, 0.72);
      g.fillStyle = gray(0.66);
      g.fillRect(0, 8.9, 8, 0.1);
    },
    { k: PK, amp: 0.5, R },
  );
}
// Repeating bands, 4 m long: v in metres from the bottom. frieze 3..4, lotus 2.5..3, beads 2..2.5, panelled wall 0..2
const BK = 256;
function bandRelief(R) {
  return relief(
    1024,
    1024,
    g => {
      g.setTransform(BK, 0, 0, -BK, 0, 1024);
      const wrap = f => {
          for (const o of [-4, 0, 4]) {
            g.save();
            g.translate(o, 0);
            f();
            g.restore();
          }
        },
        clip = (y, h, v) => {
          g.beginPath();
          g.rect(-1, y, 6, h);
          g.clip();
          g.fillStyle = gray(v);
          g.fillRect(-1, y, 6, h);
        };
      g.save();
      clip(3, 1, 0.12);
      const lf = [];
      for (let i = 0; i < 90; i++) lf.push([R() * 4, 3.08 + R() * 0.84, R() * TAU, 0.17 + R() * 0.1]);
      wrap(() => {
        for (const q of lf) leaf(g, ...q, 0.1, 0.36);
        const p = new Path2D();
        for (let i = 0; i <= 96; i++) {
          const x = (i / 96) * 4;
          p[i ? 'lineTo' : 'moveTo'](x, 3.5 + Math.sin(x * Math.PI * 2) * 0.24);
        }
        tube(g, p, 0.1, 0.15, 0.7);
        for (let i = 0; i < 8; i++)
          scroll(g, 0.25 + i * 0.5, 3.5 - (i & 1 ? -0.1 : 0.1), 0.25, i & 1 ? -1 : 1, i & 1 ? 1.2 : -1.2, 0.15, 0.85);
      });
      g.fillStyle = gray(0.75);
      g.fillRect(-1, 3, 6, 0.05);
      g.fillRect(-1, 3.95, 6, 0.05);
      g.restore();
      g.save();
      clip(2.5, 0.5, 0.16);
      wrap(() => {
        for (let i = 0; i < 20; i++) leaf(g, i * 0.2 + 0.1, 2.52, 0, 0.34, 0.15, 0.5, 0.6);
        for (let i = 0; i < 20; i++) leaf(g, i * 0.2, 2.52, 0, 0.42, 0.2, 0.95, 0.5);
      });
      g.fillStyle = gray(0.8);
      g.fillRect(-1, 2.5, 6, 0.04);
      g.fillRect(-1, 2.95, 6, 0.05);
      g.restore();
      g.save();
      clip(2, 0.5, 0.3);
      wrap(() => {
        for (let i = 0; i < 40; i++) {
          const p = new Path2D();
          p.arc(i * 0.1 + 0.05, 2.41, 0.001, 0, TAU);
          tube(g, p, 0.09, 0.2, 0.9, 5);
        }
        for (let i = 0; i < 80; i++) {
          const p = new Path2D();
          p.moveTo(i * 0.05, 2.02);
          p.lineTo(i * 0.05 + 0.06, 2.1);
          tube(g, p, 0.05, 0.3, 0.7, 3);
        }
        for (let i = 0; i < 16; i++) leaf(g, i * 0.25 + 0.12, 2.33, Math.PI, 0.2, 0.3, 0.8, 0.9);
      });
      g.fillStyle = gray(0.65);
      g.fillRect(-1, 2.12, 6, 0.03);
      g.fillRect(-1, 2.34, 6, 0.02);
      g.restore();
      g.save();
      clip(0, 2, 0.34);
      for (let j = 0; j < 4; j++)
        for (let i = -1; i < 5; i++) {
          const x = i + (j & 1) * 0.5,
            y = j * 0.5;
          g.fillStyle = gray(0.5 + R() * 0.05);
          g.fillRect(x + 0.012, y + 0.012, 0.976, 0.476);
        }
      wrap(() => {
        for (let j = 0; j < 4; j++)
          for (let i = 0; i < 4; i++) {
            const x = i + 0.5 + (j & 1) * 0.5,
              y = j * 0.5 + 0.25;
            for (let k = 0; k < 8; k++)
              leaf(
                g,
                x + Math.cos(k * 0.785) * 0.05,
                y + Math.sin(k * 0.785) * 0.05,
                k * 0.785 - Math.PI / 2,
                0.13,
                0.5,
                0.68,
                0.8,
              );
            const p = new Path2D();
            p.arc(x, y, 0.001, 0, TAU);
            tube(g, p, 0.07, 0.5, 0.75, 4);
          }
      });
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = gray(0.4 + R() * 0.16);
        g.globalAlpha = 0.35;
        g.fillRect(R() * 4, R() * 2, 0.012 + R() * 0.03, 0.01 + R() * 0.02);
      }
      g.globalAlpha = 1;
      g.restore();
    },
    { k: BK, amp: 0.13, wrap: true, R },
  );
}

function signAtlas() {
  const S = 2048,
    uv = {};
  let x = 0,
    y = 0,
    sh = 0;
  const cv = canvas(S, S, () => {}),
    g = cv.getContext('2d');
  const T = (s, cx, cy, z, c, W, f = KP, w = 700) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c;
    g.font = `${w} ${z}px ${f}, sans-serif`;
    const m = g.measureText(s).width;
    if (m > W) g.font = `${w} ${(z * W) / m}px ${f}, sans-serif`;
    g.fillText(s, cx, cy);
  };
  const todo = [],
    reg = (n, w, h, fn) => todo.push([n, w, h, fn]),
    lay = (n, w, h, fn) => {
      if (x + w > S) {
        x = 0;
        y += sh;
        sh = 0;
      }
      if (y + h > S) console.warn('seg3 sign atlas full', n);
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.translate(x, y);
      fn(w, h);
      g.restore();
      uv[n] = [(x + 2) / S, 1 - (y + h - 2) / S, (x + w - 2) / S, 1 - (y + 2) / S];
      x += w;
      sh = Math.max(sh, h);
    };
  const bg = (c, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    },
    grad = (w, h, a, b, hor) => {
      const q = g.createLinearGradient(0, 0, hor ? w : 0, hor ? 0 : h);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    };
  const poly = (c, ...p) => {
    g.fillStyle = c;
    g.beginPath();
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q));
    g.fill();
  };
  const R = L.rng(5);
  reg('letR', 1024, 176, (w, h) => {
    T('ភោជនីយដ្ឋាន', w / 2, h / 2, 118, '#b32430', w * 0.94, MO, 400);
  });
  reg('letB', 1024, 176, (w, h) => {
    T('ផ្ទះឈើ ទន្លេធំ', w / 2, h / 2, 118, '#2b35a8', w * 0.94, MO, 400);
  });
  reg('whBan', 1024, 128, (w, h) => {
    grad(w, h, '#3b3f93', '#2b2f78');
    g.fillStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse(R() * w, R() * h, 90, 26, 0.4, 0, TAU);
      g.fill();
    }
    T('ឃ្លាំងលក់ដុំ រុងរឿង', 470, 60, 78, '#d8e04a', 700, MO, 400);
    g.fillStyle = '#e9edf4';
    g.beginPath();
    g.ellipse(64, 64, 46, 30, 0, 0, TAU);
    g.fill();
    T('រុងរឿង', 64, 66, 26, '#2b2f78', 80);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = ['#e8edf2', '#cfd8e6', '#f1f3f6', '#d7502f', '#e4c04a'][i];
      g.fillRect(858 + i * 30, 32 + (i % 2) * 14, 24, 70 - (i % 2) * 14);
      g.fillRect(864 + i * 30, 20 + (i % 2) * 14, 12, 14);
    }
    g.fillStyle = 'rgba(40,30,20,.25)';
    g.fillRect(0, h - 5, w, 5);
  });
  reg('plaque', 1024, 104, (w, h) => {
    bg('#3a2f28', w, h);
    g.strokeStyle = '#b08a3e';
    g.lineWidth = 5;
    g.strokeRect(9, 9, w - 18, h - 18);
    T('វត្តពុទ្ធមណ្ឌល ព្រែកលៀប', w / 2, 54, 60, '#e2bb5a', 640, MO, 400);
    for (const s of [130, w - 130]) {
      g.strokeStyle = '#d0a548';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(s, 52, 24, 0, TAU);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        g.moveTo(s + Math.cos(a) * 24, 52 + Math.sin(a) * 24);
        g.lineTo(s - Math.cos(a) * 24, 52 - Math.sin(a) * 24);
      }
      g.stroke();
    }
  });
  reg('gym', 1024, 208, (w, h) => {
    grad(w, h, '#58b52e', '#2f8f22');
    poly('#f2d21e', [0, 150], [w, 110], [w, h], [0, h]);
    T('កីឡដ្ឋាន ជ័យជំនះ', w / 2, 66, 84, '#fff', 640, MO, 400);
    T('VICTORY SPORT HALL', w / 2, 166, 48, '#1d5a1a', 620);
    for (const s of [110, w - 110]) {
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(s, 100, 66, 0, TAU);
      g.fill();
      g.strokeStyle = '#1d5a1a';
      g.lineWidth = 12;
      g.beginPath();
      g.moveTo(s - 40, 100);
      g.lineTo(s + 40, 100);
      for (const k of [-34, -22, 22, 34]) {
        g.moveTo(s + k, 74);
        g.lineTo(s + k, 126);
      }
      g.stroke();
    }
  });
  const road = (w, h) => {
    poly('#5b6168', [0, h], [w, h], [w, h * 0.78], [0, h * 0.84]);
    g.strokeStyle = '#fff';
    g.setLineDash([40, 30]);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, h * 0.93);
    g.lineTo(w, h * 0.89);
    g.stroke();
    g.setLineDash([]);
  };
  reg('gantA', 1024, 256, (w, h) => {
    grad(w, h, '#bfe3df', '#5fb0a8', 1);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(30,90,95,${0.18 + R() * 0.2})`;
      g.fillRect(620 + i * 34, 60 + R() * 60, 28, 160);
    }
    road(w, h);
    T('ចូលរួម ប្រណាំង', 300, 80, 88, '#c2264a', 520, MO, 400);
    T('ដោយសុវត្ថិភាព', 300, 170, 64, '#14565a', 500);
    g.strokeStyle = '#17302f';
    g.lineWidth = 12;
    for (const X of [660, 770]) {
      g.beginPath();
      g.arc(X, 206, 24, 0, TAU);
      g.stroke();
    }
    poly('#1f8a4c', [650, 190], [700, 130], [742, 160], [790, 178], [770, 200], [700, 204]);
    g.fillStyle = '#24594a';
    g.fillRect(690, 78, 44, 66);
    g.fillStyle = '#f2f2ec';
    g.beginPath();
    g.arc(714, 62, 20, 0, TAU);
    g.fill();
  });
  reg('gantB', 1024, 256, (w, h) => {
    grad(w, h, '#2ea64a', '#14783a', 1);
    road(w, h);
    poly(
      '#e8ecee',
      [150, 196],
      [170, 150],
      [300, 134],
      [370, 84],
      [560, 80],
      [640, 138],
      [700, 150],
      [706, 200],
      [150, 206],
    );
    {
      const q = g.createLinearGradient(0, 80, 0, 206);
      q.addColorStop(0, 'rgba(255,255,255,.7)');
      q.addColorStop(0.5, 'rgba(150,165,175,.25)');
      q.addColorStop(1, 'rgba(30,40,46,.6)');
      poly(q, [150, 196], [170, 150], [300, 134], [370, 84], [560, 80], [640, 138], [700, 150], [706, 200], [150, 206]);
    }
    g.strokeStyle = 'rgba(40,50,56,.7)';
    g.lineWidth = 2;
    g.beginPath();
    for (const X of [330, 462, 588]) {
      g.moveTo(X, 134);
      g.lineTo(X - 6, 196);
    }
    g.moveTo(180, 160);
    g.lineTo(690, 160);
    g.stroke();
    poly('#f7e9a8', [168, 152], [206, 148], [200, 164], [164, 166]);
    poly('#c0262c', [684, 150], [702, 154], [704, 170], [686, 168]);
    poly('#26333c', [318, 134], [380, 94], [456, 92], [456, 134]);
    poly('#26333c', [470, 92], [552, 92], [606, 136], [470, 134]);
    for (const X of [250, 600]) {
      g.fillStyle = '#17191b';
      g.beginPath();
      g.arc(X, 200, 38, 0, TAU);
      g.fill();
      g.fillStyle = '#b9c0c4';
      g.beginPath();
      g.arc(X, 200, 21, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#c8203c';
    g.beginPath();
    g.arc(120, 80, 58, 0, TAU);
    g.fill();
    T('៥០%', 120, 84, 46, '#fff', 100);
    T('ផ្សារឡាន ជិតអ្នក', 830, 76, 60, '#fff', 340, MO, 400);
    T('CAR MARKET', 850, 150, 46, '#ffe04a', 320);
  });
  reg('bbJ', 384, 512, (w, h) => {
    grad(w, h, '#0f3f86', '#1a78b8');
    T('ទឹកផ្លែឈើ', w / 2, 70, 60, '#fff', 330, MO, 400);
    T('FRESH JUICE', w / 2, 126, 34, '#ffd94a', 300);
    g.fillStyle = '#e8a21c';
    g.beginPath();
    g.roundRect(96, 230, 62, 210, 14);
    g.fill();
    g.fillRect(114, 176, 26, 60);
    g.fillStyle = '#fff';
    g.fillRect(96, 300, 62, 60);
    poly('#f7c93a', [200, 210], [284, 210], [272, 440], [212, 440]);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(200, 200, 84, 22);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.fillRect(212, 222, 14, 210);
    g.fillStyle = '#6fb33a';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.ellipse(40 + i * 38, 470, 30, 13, i, 0, TAU);
      g.fill();
    }
  });
  reg('bbH', 384, 512, (w, h) => {
    grad(w, h, '#79b4e4', '#e9eef0');
    poly('#d8452f', [0, 0], [150, 0], [0, 90]);
    poly('#f0a93a', [150, 0], [230, 0], [0, 140], [0, 90]);
    g.fillStyle = '#f5efe2';
    g.fillRect(20, 150, 230, 190);
    for (let i = 0; i < 4; i++) {
      poly('#b34f36', [16 + i * 58, 150], [49 + i * 58, 112], [82 + i * 58, 150]);
      for (let j = 0; j < 3; j++) {
        g.fillStyle = '#43617a';
        g.fillRect(30 + i * 58, 162 + j * 60, 34, 38);
        g.fillStyle = '#d9cbb0';
        g.fillRect(24 + i * 58, 204 + j * 60, 46, 5);
      }
    }
    {
      const q = g.createLinearGradient(20, 0, 250, 0);
      q.addColorStop(0, 'rgba(255,240,210,.35)');
      q.addColorStop(1, 'rgba(40,40,70,.32)');
      g.fillStyle = q;
      g.fillRect(16, 112, 236, 230);
    }
    for (const [X, Y, H] of [
      [318, 300, 150],
      [272, 318, 90],
      [362, 320, 110],
    ]) {
      g.fillStyle = '#6a4e36';
      g.fillRect(X - 4, Y - 20, 8, 60);
      for (let i = 0; i < 130; i++) {
        const t = R() * TAU,
          d = Math.sqrt(R()) * H * 0.36;
        g.fillStyle = `rgba(${(50 + R() * 70) | 0},${(100 + R() * 70) | 0},${(40 + R() * 30) | 0},.8)`;
        g.beginPath();
        g.ellipse(X + Math.cos(t) * d, Y - H * 0.4 + Math.sin(t) * d, 9, 6, t, 0, TAU);
        g.fill();
      }
    }
    g.fillStyle = '#7fa04a';
    g.fillRect(0, 322, w, 20);
    {
      const q = g.createRadialGradient(330, 40, 4, 330, 40, 120);
      q.addColorStop(0, 'rgba(255,252,230,.95)');
      q.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = q;
      g.fillRect(200, 0, 184, 170);
    }
    grad2(g, w, h);
    T('បុរី រស់ស្រួល', w / 2, 392, 58, '#fff', 340, MO, 400);
    T('ផ្ទះថ្មី បង់រំលស់', w / 2, 446, 34, '#ffe27a', 330);
    T('NEW HOMES', w / 2, 488, 28, '#fff', 300);
  });
  function grad2(g, w, h) {
    g.fillStyle = '#14304f';
    g.fillRect(0, 340, w, h - 340);
  }
  reg('truck', 512, 256, (w, h) => {
    bg('#e9ebec', w, h);
    poly('#2f6cc0', [0, 0], [380, 0], [0, 200]);
    poly('#d23c34', [0, 200], [0, 256], [40, 256], [250, 90], [250, 40]);
    poly('#f0ece0', [150, 100], [250, 24], [290, 24], [150, 130]);
    poly('#eab53a', [40, 256], [66, 256], [250, 112], [250, 90]);
    T('ដឹកជញ្ជូន', 390, 170, 48, '#2f4a80', 200);
    T('EXPRESS', 390, 212, 26, '#777', 180);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(0,0,0,.05)';
      g.fillRect(i * 32, 0, 2, h);
    }
  });
  reg('redB', 192, 640, (w, h) => {
    grad(w, h, '#c41f28', '#8f1219');
    'ឃ្លាំង លក់ដុំ រុងរឿង'.split(' ').forEach((s, i) => T(s, w / 2, 110 + i * 110, 58, '#ffe9b0', 170));
    T('OPEN', w / 2, 460, 48, '#fff', 150);
    T('៧ - ១៩', w / 2, 540, 50, '#fff', 160);
  });
  reg('post', 320, 256, (w, h) => {
    bg('#c9c4d0', w, h);
    const c = ['#1f4fa8', '#b5262c', '#2d3f9a', '#d8d8d4', '#e0862a', '#1d6f7e'];
    for (let i = 0; i < 10; i++) {
      const X = 6 + (i % 5) * 63,
        Y = 10 + ((i / 5) | 0) * 122;
      g.fillStyle = c[i % 6];
      g.fillRect(X, Y, 56, 108);
      g.fillStyle = c[(i + 3) % 6];
      g.beginPath();
      g.arc(X + 28, Y + 44, 18, 0, TAU);
      g.fill();
      T('លក់ដុំ', X + 28, Y + 84, 18, '#fff', 50);
    }
  });
  reg('fest', 512, 112, (w, h) => {
    for (let i = 0; i < 2; i++)
      for (const [o, c] of [
        [0, '#f4f4f0'],
        [16, '#1d1f22'],
        [22, '#f4f4f0'],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(i * 256, 0);
        g.quadraticCurveTo(i * 256 + 128, 176 - o * 2, i * 256 + 256, 0);
        g.fill();
      }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 2; i++) {
      g.beginPath();
      g.moveTo(i * 256 + 22, 0);
      g.quadraticCurveTo(i * 256 + 128, 88, i * 256 + 234, 0);
      g.fill();
    }
  });
  reg('inside', 512, 256, (w, h) => {
    grad(w, h, '#171310', '#3b2e24');
    for (let i = 0; i < 9; i++) {
      g.fillStyle = `rgba(${90 + R() * 60},${64 + R() * 40},40,.8)`;
      g.fillRect(i * 58, 60, 44, 90);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(i * 58 + 5, 66, 34, 40);
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = ['#7b3a2a', '#b58a4a', '#dcd3c0', '#4b6b52', '#2f4a6a'][i % 5];
      g.fillRect(R() * w, 150 + R() * 40, 6 + R() * 12, 10 + R() * 14);
    }
    for (let i = 0; i < 8; i++) {
      g.fillStyle = '#5a3b26';
      g.fillRect(14 + i * 64, 196, 46, 5);
      g.fillRect(20 + i * 64, 200, 4, 40);
      g.fillRect(50 + i * 64, 200, 4, 40);
    }
    for (let i = 0; i < 10; i++) {
      const X = 26 + i * 51,
        Y = 40 + (i % 3) * 8,
        q = g.createRadialGradient(X, Y, 1, X, Y, 26);
      q.addColorStop(0, 'rgba(255,236,190,1)');
      q.addColorStop(0.2, 'rgba(255,205,130,.55)');
      q.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = q;
      g.fillRect(X - 26, Y - 26, 52, 52);
    }
  });
  reg('sch', 768, 96, (w, h) => {
    bg('#e9ecee', w, h);
    T('បឋមសិក្សា ពុទ្ធមណ្ឌល', w / 2, 50, 58, '#1f4f8f', 700, MO, 400);
  });
  reg('hot', 512, 96, (w, h) => {
    T('សណ្ឋាគារ មេគង្គខៀវ', w / 2, 30, 46, '#1a5fa0', 480, MO, 400);
    T('BLUE MEKONG HOTEL', w / 2, 76, 28, '#b3261e', 420);
  });
  reg('ped', 128, 128, w => {
    bg('#1455a4', w, w);
    poly('#fff', [64, 16], [114, 104], [14, 104]);
    g.strokeStyle = g.fillStyle = '#16181a';
    g.beginPath();
    g.arc(66, 44, 7, 0, TAU);
    g.fill();
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(66, 50);
    g.lineTo(62, 74);
    g.lineTo(50, 96);
    g.moveTo(62, 74);
    g.lineTo(76, 96);
    g.moveTo(50, 66);
    g.lineTo(64, 58);
    g.lineTo(78, 68);
    g.stroke();
  });
  reg('carton', 128, 128, w => {
    bg('#b98e5e', w, w);
    g.fillStyle = '#d9c096';
    g.fillRect(52, 0, 24, w);
    g.strokeStyle = 'rgba(80,50,20,.6)';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, w - 4);
    g.fillStyle = 'rgba(60,35,15,.7)';
    g.fillRect(14, 88, 26, 5);
    g.fillRect(14, 98, 20, 5);
  });
  reg('pub1', 256, 128, (w, h) => {
    bg('#c5222b', w, h);
    T('ទូរស័ព្ទ', w / 2, 46, 56, '#fff', 230);
    T('NEW 4 YOU', w / 2, 98, 30, '#ffe27a', 220);
  });
  reg('blackA', 256, 192, (w, h) => {
    grad(w, h, '#17120d', '#3a2410');
    poly('#d9a13a', [70, 110], [150, 60], [200, 90], [120, 140]);
    poly('#8f5f1c', [70, 110], [120, 140], [120, 150], [70, 122]);
    T('មាស', 56, 40, 36, '#f0c65a', 90);
  });
  reg('white', 32, 32, (w, h) => bg('#fff', w, h));
  // flags in one strip so that the cloth shader needs one material
  reg('fN', 256, 160, (w, h) => {
    bg('#032ea1', w, h);
    g.fillStyle = '#e00025';
    g.fillRect(0, h / 4, w, h / 2);
    g.fillStyle = '#fff';
    g.fillRect(78, 104, 100, 8);
    g.fillRect(86, 94, 84, 10);
    for (const [X, H] of [
      [92, 26],
      [120, 40],
      [150, 26],
    ]) {
      poly('#fff', [X - 6, 96], [X + 8, 52 + 40 - H], [X + 22, 96]);
    }
  });
  reg('fB', 256, 160, (w, h) => {
    const c = ['#1f3fa0', '#f2cf1d', '#d3202a', '#f5f5f0', '#ee8a1d'];
    c.forEach((k, i) => {
      g.fillStyle = k;
      g.fillRect((i * w) / 6, 0, w / 6 + 1, h);
      g.fillRect((w * 5) / 6, (i * h) / 5, w / 6 + 1, h / 5 + 1);
    });
  });
  reg('fU', 256, 160, (w, h) => {
    bg('#16307e', w, h);
    g.strokeStyle = '#f0cf4a';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, h / 2, 40, 0, TAU);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      g.moveTo(w / 2 + Math.cos(a) * 40, h / 2 + Math.sin(a) * 40);
      g.lineTo(w / 2 - Math.cos(a) * 40, h / 2 - Math.sin(a) * 40);
    }
    g.stroke();
  });
  reg('fY', 256, 160, (w, h) => {
    bg('#f0b41c', w, h);
    g.fillStyle = '#c2461c';
    g.beginPath();
    g.arc(w / 2, h / 2, 34, 0, TAU);
    g.fill();
  });
  for (const q of todo.sort((p, q) => q[2] - p[2])) lay(...q);
  return { cv, uv };
}

function leafAtlas(R) {
  return canvas(1024, 512, g => {
    // left: broadleaf spray, right: palm frond (stem along x)
    for (let i = 0; i < 270; i++) {
      const a = R() * TAU,
        d = R() ** 0.7 * (150 + 62 * Math.sin(a * 5 + 1) * Math.sin(a * 2.3)),
        x = 256 + Math.cos(a) * d,
        y = 256 + Math.sin(a) * d,
        l = 34 + R() * 28,
        v = R();
      g.save();
      g.translate(x, y);
      g.rotate(a + (R() - 0.5) * 1.8);
      g.fillStyle = `rgb(${(46 + v * 64) | 0},${(68 + v * 62) | 0},${(24 + v * 26) | 0})`;
      g.beginPath();
      g.moveTo(-l * 0.5, 0);
      g.quadraticCurveTo(0, -l * 0.27, l * 0.62, 0);
      g.quadraticCurveTo(0, l * 0.27, -l * 0.5, 0);
      g.fill();
      g.strokeStyle = 'rgba(190,205,120,.45)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(-l * 0.5, 0);
      g.lineTo(l * 0.5, 0);
      g.stroke();
      g.restore();
    }
    g.save();
    g.translate(512, 0);
    g.strokeStyle = '#8a8a4a';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, 256);
    g.lineTo(500, 256);
    g.stroke();
    g.fillStyle = '#8a7660';
    g.fillRect(470, 0, 42, 60);
    for (let i = 0; i < 52; i++) {
      const x = 20 + i * 8.6,
        l = 212 * Math.sin(0.25 + (i / 52) * 2.75),
        v = R();
      for (const s of [-1, 1]) {
        g.fillStyle = `rgb(${(62 + v * 50) | 0},${(96 + v * 52) | 0},${(36 + v * 20) | 0})`;
        g.beginPath();
        g.moveTo(x, 252);
        g.lineTo(x + 7, 260);
        g.quadraticCurveTo(x + 27, 256 + s * l * 0.5, x + 48 + R() * 14, 256 + s * l);
        g.quadraticCurveTo(x + 14, 256 + s * l * 0.5, x, 252);
        g.fill();
      }
    }
    g.restore();
  });
}

const LAZY = {};
function materials() {
  return (LAZY.m ??= (() => {
    const R = L.rng(303),
      std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o });
    const tt = performance.now();
    const ped = pedimentRelief(R);
    const t1 = performance.now();
    const band = bandRelief(R);
    const t2 = performance.now();
    const sg = signAtlas();
    window.S3T?.push(['ped', t1 - tt, 'band', t2 - t1, 'sign', performance.now() - t2]);
    const pave = canvas(512, 512, (g, w) => {
      g.fillStyle = '#8f8b84';
      g.fillRect(0, 0, w, w);
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const v = (150 + R() * 34) | 0;
          g.fillStyle = `rgb(${v},${v - 4},${v - 11})`;
          g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
          g.fillStyle = 'rgba(255,255,255,.1)';
          g.fillRect(i * 64 + 2, j * 64 + 2, 60, 2);
          g.fillStyle = 'rgba(0,0,0,.12)';
          g.fillRect(i * 64 + 2, j * 64 + 60, 60, 2);
          if (R() < 0.1) {
            g.strokeStyle = 'rgba(40,34,28,.55)';
            g.lineWidth = 1.2;
            g.beginPath();
            g.moveTo(i * 64 + R() * 60, j * 64 + 2);
            g.lineTo(i * 64 + 30 + R() * 20, j * 64 + 30);
            g.lineTo(i * 64 + R() * 60, j * 64 + 62);
            g.stroke();
          }
        }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${R() < 0.6 ? '96,78,54' : '50,46,42'},${R() * 0.16})`;
        g.beginPath();
        g.ellipse(R() * w, R() * w, 10 + R() * 50, 8 + R() * 30, R() * 3, 0, TAU);
        g.fill();
      }
    });
    const wood = canvas(256, 512, (g, w, h) => {
      g.fillStyle = '#d8d2c8';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        const v = R() < 0.55 ? '70,48,34' : '255,250,240';
        g.fillStyle = `rgba(${v},${R() * 0.16})`;
        g.fillRect(R() * w, R() * h, 1 + R() * 1.6, 30 + R() * 200);
      }
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = 'rgba(60,38,24,.5)';
        const x = R() * w,
          y = R() * h;
        for (let k = 1; k < 4; k++) {
          g.beginPath();
          g.ellipse(x, y, k * 3, k * 8, 0, 0, TAU);
          g.stroke();
        }
      }
    });
    const grass = canvas(512, 512, (g, w) => {
      g.fillStyle = '#5f7436';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 15000; i++) {
        const x = R() * w,
          y = R() * w,
          l = 5 + R() * 11,
          t = R() * TAU,
          v = R();
        g.strokeStyle = `rgba(${(70 + v * 78) | 0},${(96 + v * 66) | 0},${(36 + v * 34) | 0},.75)`;
        g.lineWidth = 1 + R();
        for (const o of x > w - 16 ? [0, -w] : [0])
          for (const q of y > w - 16 ? [0, -w] : [0]) {
            g.beginPath();
            g.moveTo(x + o, y + q);
            g.lineTo(x + o + Math.cos(t) * l, y + q + Math.sin(t) * l);
            g.stroke();
          }
      }
      for (let i = 0; i < 26; i++) {
        g.fillStyle = `rgba(${R() < 0.6 ? '150,130,78' : '52,66,30'},.16)`;
        g.beginPath();
        g.ellipse(60 + R() * 390, 60 + R() * 390, 14 + R() * 44, 12 + R() * 30, R() * 3, 0, TAU);
        g.fill();
      }
    });
    const conc = canvas(512, 512, (g, w) => {
      g.fillStyle = '#cfcabd';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 9000; i++) {
        const v = R() < 0.5 ? '90,84,74' : '244,240,230';
        g.fillStyle = `rgba(${v},${R() * 0.28})`;
        g.fillRect(R() * w, R() * w, 1 + R() * 1.6, 1 + R() * 1.6);
      }
      for (let i = 0; i < 36; i++) {
        g.fillStyle = `rgba(${R() < 0.6 ? '92,80,62' : '235,230,220'},${0.04 + R() * 0.08})`;
        g.beginPath();
        g.ellipse(70 + R() * 370, 70 + R() * 370, 16 + R() * 54, 10 + R() * 40, R() * 3, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgba(70,62,50,.55)';
      g.fillRect(0, 0, w, 3);
      g.fillRect(0, 0, 3, w);
      g.strokeStyle = 'rgba(70,60,48,.5)';
      g.lineWidth = 1.3;
      for (let i = 0; i < 3; i++) {
        let x = R() * w,
          y = 0;
        g.beginPath();
        g.moveTo(x, y);
        while (y < w) {
          x += (R() - 0.5) * 34;
          y += 18 + R() * 20;
          g.lineTo(x, y);
        }
        g.stroke();
      }
    });
    const M = {
      grass: std({ map: texOf(grass, true, true), roughness: 1 }),
      conc: std({ map: texOf(conc, true, true), roughness: 0.95 }),
      ped: std({
        map: texOf(ped.map, true),
        normalMap: texOf(ped.nor),
        roughness: 0.72,
        normalScale: new THREE.Vector2(1.1, 1.1),
      }),
      band: std({ map: texOf(band.map, true, true), normalMap: texOf(band.nor, false, true), roughness: 0.74 }),
      pave: std({ map: texOf(pave, true, true), roughness: 0.92 }),
      wood: std({ map: texOf(wood, true, true), roughness: 0.8 }),
      gold: std({ roughness: 0.36, metalness: 0.55 }),
      body: std({ roughness: 0.32, metalness: 0.15 }),
      glass: std({ roughness: 0.1, metalness: 0.6 }),
      sg3: std({ map: texOf(sg.cv, true), roughness: 0.55, alphaTest: 0.5 }),
    };
    M.leaf = std({ map: texOf(leafAtlas(R), true), roughness: 0.75, alphaTest: 0.42, side: THREE.DoubleSide });
    M.leaf.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*vec3(.05,.07,.02);\n#include <opaque_fragment>',
        );
    };
    M.uT = { value: 0 };
    M.flag = std({ map: M.sg3.map, roughness: 0.8, side: THREE.DoubleSide });
    M.flag.onBeforeCompile = s => {
      s.uniforms.uT = M.uT;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aF;uniform float uT;')
        .replace(
          '#include <begin_vertex>', // aF: distance from the pole, phase, heading of the cloth
          `#include <begin_vertex>\nfloat q=aF.x*3.6-uT*(3.+fract(aF.y)*1.2)+aF.y*6.,am=.07*aF.x+.03*aF.x*aF.x;transformed+=vec3(-cos(aF.z),0.,-sin(aF.z)).zyx*vec3(1.,0.,-1.)*sin(q)*am;transformed.y+=sin(q*.7+1.)*am*.35;`,
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nvColor.rgb*=1.+.35*cos(aF.x*3.6-uT*(3.+fract(aF.y)*1.2)+aF.y*6.)*min(1.,aF.x);',
        );
    };
    return { M, U3: sg.uv, ped };
  })());
}

// ------------------------------------------------------------------ content
const NBP = cut(L.NB_S, -4000, -2493),
  SBP = cut(L.SB_S, -2499.5, -4000);
export const build = ctx => street(ctx, { name: 'seg3', NB: NBP, SB: SBP, seed: 3303, content });

async function content(a) {
  const {
      C,
      NB,
      SB,
      R,
      rr,
      pick,
      U,
      S,
      W,
      front,
      along,
      sub,
      frameKeep,
      box,
      beam,
      cyl,
      wall,
      flat,
      quad,
      cobb,
      ccir,
      E0,
    } = a,
    { M, U3, ped } = materials(),
    WH = C(0xffffff);
  const sN = (P, n) => {
    let lo = 0,
      hi = P.length;
    const up = -P.at(hi).z > -P.at(0).z;
    for (let i = 0; i < 24; i++) {
      const m = (lo + hi) / 2;
      -P.at(m).z < n === up ? (lo = m) : (hi = m);
    }
    return (lo + hi) / 2;
  };
  // ---- geometry writers for the materials of this file
  const own = new Map();
  const buf = m => {
    if (a.M[m]) return a.buf(m);
    const z = ['pave', 'grass', 'conc'].includes(m) ? a.getF().ch >> 1 : a.getF().ch < 3 ? 0 : a.getF().ch < 6 ? 1 : 2,
      k = m + '|' + z;
    if (!own.has(k)) own.set(k, { m, p: [], n: [], t: [], c: [], i: [], f: [] });
    return own.get(k);
  };
  const Q = (m, A, B, D, E, uv, col, top) => a.wquad(buf(m), W(...A), W(...B), W(...D), W(...E), uv, col, top);
  const bx = (m, x, y, z, w, h, d, col, faces = 'FBLRT', sc = 1) => {
    const x0 = x - w / 2,
      x1 = x + w / 2,
      z0 = z - d / 2,
      z1 = z + d / 2,
      y1 = y + h,
      u = (p, q) => [0, 0, p / sc, q / sc],
      f = c => faces.includes(c);
    if (f('F')) Q(m, [x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], u(w, h), col);
    if (f('B')) Q(m, [x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], u(w, h), col);
    if (f('L')) Q(m, [x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], u(d, h), col);
    if (f('R')) Q(m, [x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], u(d, h), col);
    if (f('T')) Q(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], u(w, d), col);
    if (f('U')) Q(m, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], u(w, d), col);
  };
  const slab = (m, x0, x1, z0, z1, y, col = WH, t = 3) =>
    Q(m, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [x0 / t, -z1 / t, x1 / t, -z0 / t], col);
  const sg = (id, x0, x1, y0, y1, z, col = WH) =>
      Q('sg3', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], U3[id], col),
    sgB = (id, x0, x1, y0, y1, z, col = WH) =>
      Q('sg3', [x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], U3[id], col);
  const m4 = new THREE.Matrix4(),
    v3 = new THREE.Vector3(),
    eu = new THREE.Euler(),
    qt = new THREE.Quaternion();
  const put = (m, geo, p, r, s, col) => {
    const g = geo.index ? geo.toNonIndexed() : geo,
      P = g.attributes.position,
      N = g.attributes.normal,
      T = g.attributes.uv,
      b = buf(m),
      k = b.p.length / 3,
      F = a.getF();
    m4.compose(v3.set(...p), qt.setFromEuler(eu.set(...(r || [0, 0, 0]))), new THREE.Vector3(...(s || [1, 1, 1])));
    const nm = new THREE.Matrix3().getNormalMatrix(m4),
      v = new THREE.Vector3(),
      flip = m4.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m4);
      b.p.push(...W(v.x, v.y, v.z));
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      b.n.push(v.x * F.c + v.z * F.s, v.y, -v.x * F.s + v.z * F.c);
      b.t.push(T ? T.getX(i) : 0, T ? T.getY(i) : 0);
      b.c.push(...col);
    }
    for (let i = 0; i < P.count; i += 3)
      flip ? b.i.push(k + i, k + i + 2, k + i + 1) : b.i.push(k + i, k + i + 1, k + i + 2);
  };
  function sweep(m, pts, rad, n, col, sq = 1) {
    // tapered tube through local points
    const V = pts.map(p => new THREE.Vector3(...p)),
      up = new THREE.Vector3(0.13, 0.2, 1).normalize();
    const ring = V.map((p, i) => {
      const t = V[Math.min(i + 1, V.length - 1)]
          .clone()
          .sub(V[Math.max(i - 1, 0)])
          .normalize(),
        e = up.clone().cross(t).normalize(),
        f = t.clone().cross(e);
      return Array.from({ length: n + 1 }, (_, j) => {
        const c = Math.cos((j / n) * TAU),
          s = Math.sin((j / n) * TAU),
          d = e
            .clone()
            .multiplyScalar(c)
            .addScaledVector(f, s * sq);
        return [p.clone().addScaledVector(d, rad[i]), d.normalize()];
      });
    });
    const b = buf(m),
      k = b.p.length / 3,
      F = a.getF();
    for (const r of ring)
      r.forEach(([p, d], j) => {
        b.p.push(...W(p.x, p.y, p.z));
        b.n.push(d.x * F.c + d.z * F.s, d.y, -d.x * F.s + d.z * F.c);
        b.t.push(j / n, 0);
        b.c.push(...col);
      });
    for (let i = 0; i < ring.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const q = k + i * (n + 1) + j;
        b.i.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1);
      }
  }
  const lathe = (m, prof, x, y, z, seg, col, s = 1) =>
    put(
      m,
      new THREE.LatheGeometry(
        prof.map(p => new THREE.Vector2(p[0], p[1])),
        seg,
      ),
      [x, y, z],
      0,
      [s, s, s],
      col,
    );
  // Square stepped mouldings: rings of [y, half width x, half depth z] joined by sloping faces; opt colour per step
  const stack = (m, x, z, rows, col, uvf) => {
    for (let i = 1; i < rows.length; i++) {
      const [y0, w0, d0] = rows[i - 1],
        [y1, w1, d1, c = col] = rows[i],
        P = [
          [-1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ];
      P.forEach((p, j) => {
        const q = P[(j + 1) % 4],
          l = 2 * (j & 1 ? Math.max(d0, d1) : Math.max(w0, w1)),
          h = Math.hypot(y1 - y0, w1 - w0);
        Q(
          m,
          [x + p[0] * w0, y0, z + p[1] * d0],
          [x + q[0] * w0, y0, z + q[1] * d0],
          [x + q[0] * w1, y1, z + q[1] * d1],
          [x + p[0] * w1, y1, z + p[1] * d1],
          uvf ? uvf(l, h) : [0, 0, l / 3, h / 3],
          c,
        );
      });
    }
    const [y, w, d] = rows.at(-1);
    Q(
      m,
      [x - w, y, z + d],
      [x + w, y, z + d],
      [x + w, y, z - d],
      [x - w, y, z - d],
      uvf ? uvf(2 * w, 0.3) : [0, 0, 1, 1],
      col,
    );
  };

  // ---- median: kerbs with painted ends, soil, lamps
  const gapAt = s => {
      const p = NB.at(s);
      return SB.nearest(p.x, p.z).d;
    },
    mid = s => {
      const p = NB.at(s, -gapAt(s) / 2);
      return a.frame(p.x, p.z, p.heading + Math.PI, Math.min(7, (s / (NB.length / 8)) | 0));
    };
  const ops = OPENINGS.map(([n0, n1]) => [sN(NB, n0), sN(NB, n1)]),
    sEnd = NB.length,
    blocks = [];
  {
    let s = 0;
    for (const [p, q] of ops) {
      blocks.push([s, p]);
      s = q;
    }
    blocks.push([s, sEnd]);
  }
  for (const [s0, s1] of blocks) {
    const o0 = s0 > 1,
      o1 = s1 < sEnd - 1;
    for (let s = s0; s < s1 - 0.01;) {
      const nearE = (s > sEnd - 72 && s1 === sEnd) || (o0 && s - s0 < 14) || (o1 && s1 - s < 14.5),
        e = Math.min(s1, s + (nearE ? 1 : 7)),
        P = (t, k, y) => {
          const g = gapAt(t) - E0 * 2,
            o = [-E0 - 0.02, -E0 - 0.32, -E0 - g + 0.32, -E0 - g + 0.02][k],
            p = NB.at(t, o);
          return [p.x, y, p.z];
        };
      const m = NB.at(s, -6);
      a.frame(m.x, m.z, 0, Math.min(7, (s / (sEnd / 8)) | 0));
      const G = a.buf('paint'),
        c = nearE ? (Math.floor(s) & 1 ? C(0xe9b41c) : C(0x1e1f21)) : C(0xb9b4a8),
        h = 0.2,
        uv = [0, 0, (e - s) / 3, 0.1],
        cT = nearE ? c : C(0xc9c4b8);
      a.wquad(G, P(s, 0, 0), P(e, 0, 0), P(e, 0, h), P(s, 0, h), uv, c);
      a.wquad(G, P(s, 0, h), P(e, 0, h), P(e, 1, h), P(s, 1, h), uv, cT);
      a.wquad(G, P(e, 3, 0), P(s, 3, 0), P(s, 3, h), P(e, 3, h), uv, c);
      a.wquad(G, P(e, 3, h), P(s, 3, h), P(s, 2, h), P(e, 2, h), uv, cT);
      a.wquad(
        buf('grass'),
        P(s, 1, 0.16),
        P(e, 1, 0.16),
        P(e, 2, 0.16),
        P(s, 2, 0.16),
        [s / 2.2, 0, e / 2.2, 0.55],
        WH,
      );
      if (o0 && s === s0) a.wquad(G, P(s, 3, 0), P(s, 0, 0), P(s, 0, h), P(s, 3, h), uv, C(0xe9b41c));
      if (o1 && e === s1) a.wquad(G, P(e, 0, 0), P(e, 3, 0), P(e, 3, h), P(e, 0, h), uv, C(0xe9b41c));
      s = e;
    }
    for (let s = s0; s < s1 - 0.5; s += 18) {
      const e = Math.min(s1, s + 18),
        A = NB.at(s, -gapAt(s) / 2),
        B = NB.at(e, -gapAt(e) / 2);
      a.colliders.push({
        type: 'obb',
        x: (A.x + B.x) / 2,
        z: (A.z + B.z) / 2,
        hw: Math.max(0.5, gapAt((s + e) / 2) / 2 - E0 - 0.15),
        hd: Math.hypot(B.x - A.x, B.z - A.z) / 2,
        rot: Math.atan2(B.x - A.x, B.z - A.z),
      });
    }
  }
  for (const [p, q] of ops) {
    // closed turning gaps: concrete, plastic barriers down the middle, arrow boards
    const m = mid((p + q) / 2),
      w = gapAt((p + q) / 2) - E0 * 2 + 0.5;
    slab('conc', -w / 2, w / 2, -(q - p) / 2, (q - p) / 2, 0.066, C(0xe0dbcf), 4);
    for (let i = 0, n = 9; i < n; i++) {
      const z = -(q - p) / 2 + ((i + 0.5) * (q - p)) / n,
        c = C(i & 1 ? 0xe9e7e2 : 0xc9302b);
      stack(
        'paint',
        0,
        z,
        [
          [0.066, 0.26, 0.78],
          [0.2, 0.26, 0.78],
          [0.5, 0.13, 0.76],
          [0.92, 0.09, 0.74],
        ],
        c,
      );
      cyl(0, 0.92, z, 0.05, 0.05, 0.06, 6, C(0x33363a));
      ccir(0, z, 0.5);
    }
    for (const k of [-1, 1]) {
      a.setF(m);
      sub(0, k * ((q - p) / 2 + 0.7));
      cyl(0, 0, 0, 0.04, 0.04, 1.9, 6, C(0xd4dade));
      for (const z of [1, -1]) {
        box('paint', 0, 1.2, z * 0.05, 0.8, 0.7, 0.04, C(0xe9b41c), 'FBLRTU');
        for (const x of [-0.22, 0.02]) {
          const f = z * 0.075;
          for (const [y0, y1] of [
            [1.28, 1.55],
            [1.82, 1.55],
          ]) {
            const A = [x, y0, f],
              B = [x + 0.12, y0, f],
              D = [x + 0.32, y1, f],
              E = [x + 0.2, y1, f],
              ccw = y1 > y0 === z > 0;
            quad('paint', ...(ccw ? [A, B, D, E] : [B, A, E, D]), [0, 0, 0.1, 0.1], C(0x1b1c1e));
          }
        }
      }
      ccir(0, 0, 0.12);
    }
  }
  const inGap = s => ops.some(([p, q]) => s > p - 2 && s < q + 2),
    GREY = a.GREY,
    STEEL = a.STEEL,
    DARK = a.DARK;
  for (let s = 16, i = 0; s < sEnd - 4; s += 38, i++) {
    if (inGap(s)) continue;
    mid(s);
    cyl(0, 0.1, 0, 0.24, 0.2, 0.5, 8, C(0x9a978f));
    cyl(0, 0.5, 0, 0.12, 0.07, 9.3, 8, GREY, false);
    for (const k of [-1, 1]) {
      beam('paint', [0, 9.7, 0], [k * 1.2, 10.3, 0], 0.055, 0.05, 5, GREY);
      beam('paint', [k * 1.2, 10.3, 0], [k * 2.3, 10.45, 0], 0.05, 0.045, 5, GREY);
      box('paint', k * 2.7, 10.38, 0, 0.95, 0.12, 0.3, GREY, 'FBLRT');
      box('paint', k * 2.7, 10.34, 0, 0.8, 0.05, 0.24, C(0xf5f3ea), 'FBLRU');
    }
  }
  // median flags and advertising boxes
  const flags = []; // local pole positions are turned into cloth later
  const flag = (x, z, y, w, h, id, dir) => {
    const p = W(x, y, z),
      F = a.getF();
    flags.push([p, w, h, id, F.rot + dir, F.ch]);
  };
  for (let s = 9 + (sN(NB, -3700) % 19); s < sEnd - 6; s += 19) {
    if (inGap(s) || s % 38 < 2) continue;
    mid(s);
    if (R() < 0.3) continue;
    cyl(0, 0.15, 0.35, 0.022, 0.018, 2.9, 5, C(0xd9dcde));
    flag(0, 0.35, 2.95, 0.85, 0.58, 'fN', R() < 0.5 ? 0.4 : 2.6);
  }
  function adBox(s, w, h, y, f, b, lit) {
    mid(s);
    sub(0, 0, 0);
    const c = C(0x4b5055);
    cyl(0, 0, 0, 0.26, 0.24, y, 12, C(0x747b80));
    cyl(0, 0, 0, 0.42, 0.42, 0.28, 12, C(0x9c988e));
    beam('paint', [-w * 0.36, y + 0.12, 0], [w * 0.36, y + 0.12, 0], 0.17, 0.17, 10, C(0x747b80), true);
    box('paint', 0, y + 0.3, 0, w + 0.26, h + 0.26, 0.46, c, 'FBLRTU');
    sg(f, -w / 2, w / 2, y + 0.43, y + 0.43 + h, 0.245);
    sgB(b, -w / 2, w / 2, y + 0.43, y + 0.43 + h, -0.245);
    for (const k of [-1, 1])
      for (const z of [-0.3, 0.3]) {
        box('paint', k * w * 0.3, y + h + 0.62, z * 2, 0.3, 0.08, 0.12, C(0xd9dcde), 'FBLRTU');
        beam('paint', [k * w * 0.3, y + h + 0.5, 0], [k * w * 0.3, y + h + 0.64, z * 1.8], 0.02, 0.02, 4, DARK);
      }
    if (lit)
      for (const z of [-0.25, 0.25]) {
        box('paint', 0, y + 0.32, z, w + 0.2, 0.05, 0.04, C(0xf2c230));
        box('paint', 0, y + h + 0.47, z, w + 0.2, 0.05, 0.04, C(0xf2c230));
      }
    ccir(0, 0, 0.4);
  }
  const s37 = sN(NB, -3700),
    s31 = sN(NB, -3100),
    s25 = sN(NB, -2550);
  for (const [s, i] of [
    [s37 + 20, 0],
    [s37 + 78, 1],
    [s37 + 136, 0],
    [s37 - 110, 1],
    [s31 + 60, 0],
    [s31 - 120, 1],
    [s31 + 210, 0],
  ])
    adBox(s, 2.2, 3, 2.3, i ? 'bbH' : 'bbJ', i ? 'bbJ' : 'bbH', 1);
  adBox(s25 + 7.5, 3.6, 5, 3.3, 'bbH', 'bbJ');
  adBox(s25 - 150, 3, 4.2, 3, 'bbJ', 'bbH');
  {
    mid(s25 + 92);
    if (s25 + 92 > sEnd) mid(sEnd - 3);
  }

  // ---- gantry billboard over both carriageways, just north of the gate
  {
    const s = s25 + 55;
    mid(s);
    const g = gapAt(s),
      X = g / 2 + E0 + 2.3,
      GN = C(0x2d3a38);
    for (const k of [-1, 1]) {
      box('paint', k * X, 0, 0, 0.75, 11.4, 0.5, GN, 'FBLRT');
      box('paint', k * X, 0, 0, 1.3, 0.35, 1.1, a.CONC);
      cobb(k * X, 0, 1, 0.8);
    }
    for (const z of [-0.45, 0.45])
      for (const y of [6.3, 7.5, 9, 10.2]) box('paint', 0, y, z, X * 2, 0.14, 0.14, GN, 'FBTU');
    for (const y of [6.37, 9.07])
      for (const z of [-0.45, 0.45])
        for (let i = 0, n = 22; i < n; i++) {
          const x = -X + (i * 2 * X) / n,
            e = x + (2 * X) / n;
          beam('paint', [x, y + (i & 1 ? 1.2 : 0), z], [e, y + (i & 1 ? 0 : 1.2), z], 0.045, 0.045, 4, GN);
        }
    for (let i = 0; i <= 11; i++)
      for (const y of [6.37, 7.57, 9.07, 10.27])
        box('paint', -X + (i * X * 2) / 11, y - 0.04, 0, 0.07, 0.07, 0.9, GN, 'LRTU');
    const w = X - 3.6;
    box('paint', 0, 5.85, 0, w * 2 + 0.3, 5.1, 1.24, C(0x5d6366), 'FBLRTU');
    sg('gantA', -w, 0, 6, 10.8, 0.64);
    sg('gantB', 0, w, 6, 10.8, 0.64);
    sgB('gantB', -w, 0, 6, 10.8, -0.64);
    sgB('gantA', 0, w, 6, 10.8, -0.64);
    for (let i = -3; i < 4; i++)
      for (const z of [1.5, -1.5]) {
        beam('paint', [i * 3, 10.9, z * 0.4], [i * 3, 11.6, z], 0.03, 0.03, 4, DARK);
        box('paint', i * 3, 11.5, z, 0.5, 0.14, 0.2, C(0x8d9499), 'FBLRTU');
      }
  }

  // ---- pavements
  const KERB = C(0xa9a08f),
    RK = C(0xa5806a);
  function pave(P, s0, s1, { o1 = 9.4, kerb = KERB, tint = 0xffffff, tree = 0 } = {}) {
    const h = 0.14,
      o0 = E0 + 0.12;
    for (let s = s0; s < s1 - 0.05;) {
      const e = Math.min(s1, s + 6),
        A = P.at(s, 0),
        n = (t, o, y) => {
          const p = P.at(t, o);
          return [p.x, y, p.z];
        };
      a.frame(A.x, A.z, 0, Math.min(7, (NB.nearest(A.x, A.z).s / (sEnd / 8)) | 0));
      const G = a.buf('paint'),
        uv = [0, 0, (e - s) / 3, 0.1],
        v = C(tint, 0.92 + R() * 0.12),
        kc = kerb.map(q => q * (0.9 + R() * 0.2));
      a.wquad(G, n(e, o0, 0), n(s, o0, 0), n(s, o0 + 0.02, h + 0.02), n(e, o0 + 0.02, h + 0.02), uv, kc);
      a.wquad(
        G,
        n(s, o0 + 0.02, h + 0.02),
        n(s, o0 + 0.24, h + 0.02),
        n(e, o0 + 0.24, h + 0.02),
        n(e, o0 + 0.02, h + 0.02),
        [0, 0, 0.1, (e - s) / 3],
        kc,
      );
      a.wquad(
        buf('pave'),
        n(s, o0 + 0.24, h),
        n(s, o1, h),
        n(e, o1, h),
        n(e, o0 + 0.24, h),
        [o0 / 2.4, s / 2.4, o1 / 2.4, e / 2.4],
        v,
      );
      a.wquad(G, n(s, o1, -0.02), n(e, o1, -0.02), n(e, o1, h), n(s, o1, h), uv, kc);
      s = e;
    }
    for (const [t, d] of [
      [s0, 1],
      [s1, -1],
    ]) {
      const p = P.at(t, (o0 + o1) / 2);
      a.frame(p.x, p.z, p.heading + (d > 0 ? Math.PI : 0), Math.min(7, (NB.nearest(p.x, p.z).s / (sEnd / 8)) | 0));
      const w = (o1 - o0) / 2;
      a.quad('paint', [-w, -0.02, 0.7], [w, -0.02, 0.7], [w, h, 0], [-w, h, 0], [0, 0, 1, 0.2], C(0xb9b2a4));
    }
  }
  // Side street: concrete strip with corner kerbs, a hanging sign and parked things
  const streetAt = (P, s, w, len = 90) => {
    front(P, s, E0);
    slab('conc', -w / 2, w / 2, -len, 0.3, 0.066, C(0xe6e2d8), 6);
    for (const k of [-1, 1]) {
      box('paint', k * (w / 2 + 0.12), 0, -len / 2, 0.24, 0.18, len - 3, C(0xb4aea2), 'LRFT');
      beam('paint', [k * (w / 2 + 0.9), 0, -5.5], [k * (w / 2 + 0.9), 7.6, -5.5], 0.13, 0.1, 7, C(0xaaa69c));
      ccir(k * (w / 2 + 0.9), -5.5, 0.2);
    }
    cyl(-w / 2 - 0.5, 0, -1.2, 0.04, 0.04, 3, 6, STEEL);
    box('paint', -w / 2 - 0.5, 2.5, -1.2, 1.1, 0.42, 0.05, C(0x1455a4), 'FBLRTU');
  };

  // ---- parked vehicles
  const cars = [];
  const parkCar = (x, z, r, c, k = 'h') => {
    const F = a.getF(),
      p = W(x, 0, z);
    cars.push([p, F.rot + r, c, k]);
    const f = sub(x, z, r);
    cobb(0, 0, k === 'h' ? 1.8 : 1.4, k === 'h' ? 4.4 : 3);
    a.setF(f);
  };
  const RUB = C(0x17181a),
    GLS = C(0x2a3942),
    CHR = C(0xc4c9cc);
  const prof = (m, pts, hw, col, bev = 0.07) => {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0], p[1])));
    put(
      m,
      new THREE.ExtrudeGeometry(s, {
        depth: hw * 2 - bev * 2,
        bevelSize: bev,
        bevelThickness: bev,
        bevelSegments: 2,
        bevelOffset: -bev,
        steps: 1,
      }),
      [-hw + bev, 0, 0],
      [0, Math.PI / 2, 0],
      0,
      col,
    );
  };
  const wheel = (x, z, r, w) => {
    beam('paint', [x - w / 2, r, z], [x + w / 2, r, z], r, r, 16, RUB, true);
    const o = Math.sign(x) * (w / 2 + 0.01);
    beam('paint', [x + o * 0.9, r, z], [x + o, r, z], r * 0.62, r * 0.58, 12, C(0xb5babd), true);
    beam('paint', [x + o * 0.95, r, z], [x + o * 1.15, r, z], r * 0.16, r * 0.14, 8, C(0x5e6366), true);
  };
  const sideWin = (hw, pts) => {
    for (const k of [-1, 1]) {
      const p = pts.map(([z, y]) => [k * (hw + 0.008), y, z]);
      k > 0
        ? Q('glass', p[1], p[0], p[3], p[2], [0, 0, 1, 1], GLS)
        : Q('glass', p[0], p[1], p[2], p[3], [0, 0, 1, 1], GLS);
    }
  };
  const lamp = (x, y, z, w, h, c) => box('paint', x, y, z, w, h, 0.05, c, 'FBLRTU');
  function van(x, z, r, col, open) {
    const f = sub(x, z, r),
      c = C(col),
      hw = 0.86; // front towards +z, 4.7 m
    prof(
      'body',
      [
        [-2.3, 0.38],
        [2.2, 0.38],
        [2.32, 0.62],
        [2.26, 0.98],
        [1.75, 1.18],
        [1.05, 1.92],
        [0.8, 2],
        [-2.1, 2],
        [-2.32, 1.78],
      ],
      hw,
      c,
    );
    Q('glass', [-0.72, 1.2, 1.76], [0.72, 1.2, 1.76], [0.66, 1.86, 1.13], [-0.66, 1.86, 1.13], [0, 0, 1, 1], GLS);
    sideWin(hw, [
      [0.62, 1.2],
      [1.6, 1.2],
      [1, 1.82],
      [0.62, 1.84],
    ]);
    sideWin(hw, [
      [-0.72, 1.2],
      [0.5, 1.2],
      [0.5, 1.84],
      [-0.72, 1.84],
    ]);
    sideWin(hw, [
      [-2.1, 1.2],
      [-0.86, 1.2],
      [-0.86, 1.84],
      [-2.05, 1.82],
    ]);
    if (open) {
      box('paint', 0, 0.72, -2.34, 1.5, 1.14, 0.02, C(0x15130f), 'B');
      a.box('body', 0, 0, 0, 0, 0, 0, c, '');
      put('body', new THREE.BoxGeometry(1.56, 0.05, 1.1), [0, 2.02, -2.8], [0.12, 0, 0], 0, c);
      for (const [X, Y, k] of [
        [-0.4, 0.74, 0.5],
        [0.2, 0.74, 0.6],
        [-0.3, 1.2, 0.4],
      ])
        bxC(X, Y, -2.2, k, 0.44, 0.4);
    } else {
      Q(
        'glass',
        [0.66, 1.22, -2.335],
        [-0.66, 1.22, -2.335],
        [-0.62, 1.8, -2.325],
        [0.62, 1.8, -2.325],
        [0, 0, 1, 1],
        GLS,
      );
    }
    for (const k of [-1, 1]) {
      lamp(k * 0.68, 0.78, 2.3, 0.28, 0.18, C(0xe9edef));
      lamp(k * 0.74, 0.95, -2.31, 0.14, 0.42, C(0xa3141c));
      for (const q of [-1.45, 1.42]) {
        beam('paint', [k * (hw + 0.004), 0.36, q], [k * (hw - 0.1), 0.36, q], 0.4, 0.4, 14, C(0x0c0d0e), true);
        wheel(k * (hw - 0.08), q, 0.33, 0.2);
      }
      box('body', 0, 0, 0, 0, 0, 0, c, '');
      beam('paint', [k * hw, 1.25, 1.35], [k * (hw + 0.2), 1.3, 1.4], 0.03, 0.03, 4, RUB);
      box('paint', k * (hw + 0.24), 1.2, 1.4, 0.12, 0.24, 0.1, RUB, 'FBLRTU');
    }
    box('paint', 0, 0.38, 2.26, 1.66, 0.24, 0.18, C(0x3a3d40), 'FBLRTU');
    box('paint', 0, 0.38, -2.32, 1.66, 0.2, 0.14, C(0x3a3d40), 'FBLRTU');
    lamp(0, 0.66, -2.33, 0.46, 0.13, C(0xe9e9e4));
    lamp(0, 0.52, 2.36, 0.46, 0.13, C(0xe9e9e4));
    cobb(0, 0, 1.8, 4.8);
    a.setF(f);
  }
  const bxC = (x, y, z, w, h, d) => {
    for (const fc of ['F', 'B', 'L', 'R', 'T']) {
      const X0 = x - w / 2,
        X1 = x + w / 2,
        Z0 = z - d / 2,
        Z1 = z + d / 2,
        Y = y + h,
        p = {
          F: [
            [X0, y, Z1],
            [X1, y, Z1],
            [X1, Y, Z1],
            [X0, Y, Z1],
          ],
          B: [
            [X1, y, Z0],
            [X0, y, Z0],
            [X0, Y, Z0],
            [X1, Y, Z0],
          ],
          L: [
            [X0, y, Z0],
            [X0, y, Z1],
            [X0, Y, Z1],
            [X0, Y, Z0],
          ],
          R: [
            [X1, y, Z1],
            [X1, y, Z0],
            [X1, Y, Z0],
            [X1, Y, Z1],
          ],
          T: [
            [X0, Y, Z1],
            [X1, Y, Z1],
            [X1, Y, Z0],
            [X0, Y, Z0],
          ],
        }[fc];
      Q('sg3', ...p, U3.carton, C(0xffffff, 0.85 + ((x * 7) % 1) * 0.1));
    }
  };
  function truck(x, z, r) {
    const f = sub(x, z, r),
      w = C(0xeef0f0),
      hw = 0.84; // cab towards +z, about 5.6 m
    prof(
      'body',
      [
        [1.25, 0.42],
        [2.62, 0.42],
        [2.75, 0.7],
        [2.68, 1.15],
        [2.2, 1.98],
        [1.95, 2.06],
        [1.25, 2.06],
      ],
      hw,
      w,
    );
    Q('glass', [-0.7, 1.2, 2.66], [0.7, 1.2, 2.66], [0.64, 1.92, 2.25], [-0.64, 1.92, 2.25], [0, 0, 1, 1], GLS);
    sideWin(hw, [
      [1.5, 1.18],
      [2.5, 1.18],
      [2.12, 1.86],
      [1.5, 1.88],
    ]);
    box('paint', 0, 0.5, -0.6, 0.9, 0.16, 4, C(0x2a2c2e), 'FBLRTU');
    const y0 = 0.78,
      y1 = 2.78,
      z0 = -2.75,
      z1 = 1.12,
      X = 0.92;
    for (const k of [-1, 1]) {
      const A = [k * X, y0, k > 0 ? z1 : z0],
        B = [k * X, y0, k > 0 ? z0 : z1];
      Q(
        'sg3',
        A,
        B,
        [k * X, y1, B[2]],
        [k * X, y1, A[2]],
        k > 0 ? U3.truck : [U3.truck[2], U3.truck[1], U3.truck[0], U3.truck[3]],
        WH,
      );
      Q(
        'paint',
        [k * (X - 0.05), y0, B[2]],
        [k * (X - 0.05), y0, A[2]],
        [k * (X - 0.05), y1, A[2]],
        [k * (X - 0.05), y1, B[2]],
        [0, 0, 1, 1],
        C(0xb9b2a2),
      );
    }
    box('paint', 0, y0 - 0.06, (z0 + z1) / 2, X * 2, 0.08, z1 - z0, C(0x6a6d70), 'FBLRTU');
    box('paint', 0, y1, (z0 + z1) / 2, X * 2 + 0.04, 0.06, z1 - z0 + 0.04, w, 'FBLRTU');
    box('paint', 0, y0, z1 - 0.03, X * 2, y1 - y0, 0.05, w);
    for (const k of [-1, 1])
      for (const [px, pz] of [
        [k * X, z0],
        [k * X, z1],
      ])
        box('paint', px, y0, pz, 0.07, y1 - y0, 0.07, C(0xaeb3b6), 'FBLR');
    box('paint', 0, y1 - 0.1, z0, X * 2, 0.12, 0.07, C(0xaeb3b6), 'FBTU');
    // open rear doors, one folded back along the side
    {
      const g = sub(-X, z0, 0.12);
      box('paint', -0.03, y0, 0.46, 0.05, y1 - y0, 0.92, C(0xdadddd), 'FBLRT');
      beam('paint', [-0.07, y0 + 0.1, 0.7], [-0.07, y1 - 0.1, 0.7], 0.018, 0.018, 5, STEEL);
      a.setF(g);
    }
    {
      const g = sub(X, z0, -1.0);
      box('paint', 0.03, y0, -0.46, 0.05, y1 - y0, 0.92, C(0xdadddd), 'FBLRT');
      a.setF(g);
    }
    for (let i = 0; i < 9; i++)
      bxC(-0.55 + (i % 3) * 0.55, y0 + 0.02 + ((i / 3) | 0) * 0.48, z0 + 0.55 + (i % 2) * 0.14, 0.5, 0.46, 0.6);
    for (const k of [-1, 1]) {
      lamp(k * 0.64, 0.72, 2.74, 0.26, 0.17, C(0xe6eaec));
      lamp(k * 0.72, 0.52, z0 - 0.04, 0.3, 0.13, C(0xb0161c));
      wheel(k * (hw - 0.1), 1.95, 0.34, 0.2);
      wheel(k * (hw - 0.12), -1.55, 0.34, 0.26);
      beam('paint', [k * hw, 1.5, 2.35], [k * (hw + 0.26), 1.62, 2.42], 0.02, 0.02, 4, RUB);
      box('paint', k * (hw + 0.3), 1.35, 2.42, 0.06, 0.42, 0.18, RUB, 'FBLRTU');
    }
    box('paint', 0, 0.4, 2.74, 1.66, 0.24, 0.14, C(0xd4d8d9), 'FBLRTU');
    lamp(0, 0.5, z0 - 0.05, 0.46, 0.14, C(0xe9e9e4));
    box('paint', 0, 0.46, z0 + 0.02, 1.7, 0.1, 0.1, C(0x3a3d40), 'FBLRTU');
    cobb(0, 0, 1.95, 5.6);
    a.setF(f);
  }
  function pickup(x, z, r, col, tarp) {
    const f = sub(x, z, r),
      c = C(col),
      hw = 0.88;
    prof(
      'body',
      [
        [-2.55, 0.5],
        [2.35, 0.5],
        [2.52, 0.74],
        [2.44, 1.06],
        [1.5, 1.16],
        [0.95, 1.74],
        [0.75, 1.8],
        [-0.42, 1.8],
        [-0.62, 1.72],
        [-0.72, 1.12],
        [-2.55, 1.12],
      ],
      hw,
      c,
    );
    Q('glass', [-0.72, 1.18, 1.5], [0.72, 1.18, 1.5], [0.64, 1.7, 1.01], [-0.64, 1.7, 1.01], [0, 0, 1, 1], GLS);
    sideWin(hw, [
      [0.5, 1.16],
      [1.36, 1.16],
      [0.9, 1.68],
      [0.5, 1.7],
    ]);
    sideWin(hw, [
      [-0.6, 1.16],
      [0.4, 1.16],
      [0.4, 1.7],
      [-0.5, 1.68],
    ]);
    for (const k of [-1, 1]) {
      lamp(k * 0.68, 0.84, 2.47, 0.3, 0.17, C(0xe9edef));
      lamp(k * 0.8, 0.82, -2.56, 0.14, 0.3, C(0xa3141c));
      for (const q of [-1.6, 1.55]) {
        beam('paint', [k * (hw + 0.004), 0.42, q], [k * (hw - 0.1), 0.42, q], 0.46, 0.46, 14, C(0x0c0d0e), true);
        wheel(k * (hw - 0.08), q, 0.38, 0.24);
      }
    }
    box('paint', 0, 0.5, 2.5, 1.7, 0.22, 0.16, C(0x3a3d40), 'FBLRTU');
    box('paint', 0, 0.5, -2.56, 1.66, 0.16, 0.16, CHR, 'FBLRTU');
    lamp(0, 0.8, -2.57, 0.46, 0.13, C(0xe9e9e4));
    if (tarp) {
      const tc = C(0x3f6f9c),
        pts = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8,
          q = [];
        for (let i = 0; i <= 8; i++) {
          const u = (i / 8) * 2 - 1;
          q.push([
            u * 0.92,
            1.1 +
              (1 - u ** 4) *
                (0.62 + 0.18 * Math.sin(t * 7) + 0.1 * Math.sin(u * 5 + t * 4)) *
                Math.sin(Math.min(1, t * 6 + 0.15) * 1.57) *
                Math.sin(Math.min(1, (1 - t) * 6 + 0.15) * 1.57),
            -2.5 + t * 1.8,
          ]);
        }
        pts.push(q);
      }
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++)
          quad(
            'paint',
            pts[j + 1][i],
            pts[j + 1][i + 1],
            pts[j][i + 1],
            pts[j][i],
            [i / 8, j / 8, i / 8 + 0.2, j / 8 + 0.2],
            tc.map(v => v * (0.86 + ((i * 3 + j * 5) % 7) * 0.04)),
          );
      for (const t of [0.25, 0.5, 0.75])
        beam('paint', [-0.93, 1.12, -2.5 + t * 1.8], [0.93, 1.86, -2.5 + t * 1.8 + 0.1], 0.012, 0.012, 3, C(0xe2ddcf));
    }
    cobb(0, 0, 1.9, 5.2);
    a.setF(f);
  }

  // ---- plants of the landmarks (instanced)
  const trees = [[], [], []],
    tree = (x, z, s, k = 0) => {
      const p = W(x, 0, z);
      trees[k].push([p, s, R() * TAU, 0.82 + R() * 0.3]);
    };

  // ================================================================ -3700 right: timber restaurant
  function restaurant() {
    // frame: front line of the shaded forecourt, 27 m wide, +x is south
    const w = 27,
      X = w / 2,
      SL = [0xe2dcd2, 0xd6cdc2, 0xe9e4da, 0xcfc3b6, 0xddd0c6],
      BR = C(0x7c4231),
      BR2 = C(0x6a3a2c),
      H0 = 3.05,
      H1 = 4.35,
      H2 = 11.2,
      n = 6;
    slab('conc', -X, X, -13, 7.7, 0.1, C(0xcdc6ba), 4);
    box('paint', 0, 0, 7.85, w + 3, 0.13, 0.3, C(0x9c6f5a), 'FBLRT');
    for (let i = 0; i <= n; i++) {
      const x = -X + (i * w) / n;
      box('paint', x, 0, -0.35, 0.22, H1, 0.22, C(0x3f5a4e), 'FBLR');
      box('paint', x, H1, -0.42, 0.2, H2 - H1 + 0.5, 0.24, BR2, 'FBLRT');
      ccir(x, -0.35, 0.18);
      for (let k = 0; k < 3; k++)
        beam('paint', [x, H1 + 0.4 + k * 2.3, -0.5], [x, H1 + 1.9 + k * 2.2, -3.6], 0.05, 0.05, 5, BR2);
      box('paint', x, 0, -3.7, 0.2, H2 - 1, 0.2, BR2, 'FBLR');
    }
    // open slats, each a real board in three lengths with slightly different paint
    const st = 0.215,
      rows = Math.floor((H2 - H1) / st);
    for (let j = 0; j < rows; j++) {
      const y = H1 + j * st,
        mb = Math.abs(j - rows * 0.47) < 1.2;
      let x = -X - 0.3;
      while (x < X + 0.3) {
        const l = Math.min(X + 0.3 - x, 5 + R() * 6),
          c = C(pick(SL), 0.84 + R() * 0.18),
          q = mb || (y > H1 + 2.1 && y < H1 + 3.3 && R() < 0.8) ? C(0xb0705a, 0.8 + R() * 0.25) : c;
        bx('wood', x + l / 2, y + (R() - 0.5) * 0.012, -0.2, l - 0.015, 0.145, 0.05, q, 'FBTU', 1.4);
        x += l;
      }
    }
    for (const y of [H1 + 0.02, H1 + 3.2, H2]) box('paint', 0, y, -0.29, w + 0.7, 0.2, 0.12, BR, 'FBTULR');
    for (let i = 0; i < 9; i++)
      (beam(
        'paint',
        [-X + (i * w) / 9, H1 + 3.2, -0.33],
        [-X + ((i + 0.5) * w) / 9, H1 + 3.75, -0.33],
        0.035,
        0.035,
        4,
        BR,
      ),
        beam(
          'paint',
          [-X + ((i + 0.5) * w) / 9, H1 + 3.75, -0.33],
          [-X + ((i + 1) * w) / 9, H1 + 3.2, -0.33],
          0.035,
          0.035,
          4,
          BR,
        ));
    // roof behind the screen and its side slats
    quad('metal', [-X, 7.2, -0.6], [X, 7.2, -0.6], [X, 10.4, -8], [-X, 10.4, -8], [0, 0, 13, 4], C(0x8d4a3b));
    quad('metal', [X, 7.2, -15.4], [-X, 7.2, -15.4], [-X, 10.4, -8], [X, 10.4, -8], [0, 0, 13, 4], C(0x8d4a3b));
    for (const k of [-1, 1])
      for (let j = 0; j < 24; j++)
        bx('wood', k * (X + 0.1), 3.4 + j * 0.3, -2, 0.05, 0.15, 3.4, C(pick(SL), 0.85), 'LRTU', 1.4);
    a.back('metal', -X, X, 0, 7.4, -15.3, 0, C(0xb0b5b5));
    // corrugated fascia with thick letters
    for (let j = 0; j < 7; j++)
      box(
        'paint',
        0,
        H0 + j * 0.186,
        0.06 - (j & 1) * 0.035,
        w + 0.5,
        0.186,
        0.1,
        C(j & 1 ? 0xb9bdc0 : 0xe3e5e6),
        'FTULR',
      );
    const let3 = (id, x0, x1) => {
      for (let k = 0; k < 5; k++)
        sg(id, x0, x1, H0 + 0.06, H0 + 0.06 + (x1 - x0) * 0.172, 0.16 + k * 0.018, C(0xffffff, k < 4 ? 0.5 : 1.05));
    };
    let3('letR', -12.6, -5.4);
    let3('letB', -3.6, 4.4);
    let3('letR', 5.6, 12.8);
    a.sheet(-X, X, H0 + 0.02, 0.1, H0 - 0.5, 2.5, C(0x6d6c6a));
    quad(
      'metal',
      [-X, H0 - 0.02, 0.1],
      [X, H0 - 0.02, 0.1],
      [X, H0 - 0.54, 2.5],
      [-X, H0 - 0.54, 2.5],
      [0, 0, 13, 1],
      C(0x4a4642),
    );
    for (let i = 0; i <= 9; i++) {
      const x = -X + 0.2 + (i * (w - 0.4)) / 9;
      box('paint', x, 0, 2.4, 0.08, H0 - 0.55, 0.08, C(0x47695c), 'FBLR');
      if (i % 3 === 0) ccir(x, 2.4, 0.12);
    }
    // deep dark dining hall: back wall, side walls, ceiling, tables, pendant lamps, hanging plants
    for (let i = 0; i < 4; i++)
      Q(
        'sg3',
        [-X + (i * w) / 4, 0.1, -9],
        [-X + ((i + 1) * w) / 4, 0.1, -9],
        [-X + ((i + 1) * w) / 4, H0 + 0.6, -9],
        [-X + (i * w) / 4, H0 + 0.6, -9],
        U3.inside,
        C(0xffffff, 0.8),
      );
    a.side('paint', -X, -9, 0, 0, H1, 1, 0, C(0x4a3427));
    a.side('paint', X, -9, 0, 0, H1, -1, 0, C(0x4a3427));
    a.side('paint', -X, -15, 0, 0, 7, -1, 0, C(0xb9ab98));
    a.side('paint', X, -15, 0, 0, 7, 1, 0, C(0xb9ab98));
    a.under('paint', -X, X, -9, 0.1, H0 + 0.5, C(0x3b2c22));
    flat('paint', -X, X, -9, -0.2, 0.13, 0, C(0x7a4d3a));
    for (let i = 0; i < 8; i++)
      for (const z of [-2.2, -5.2]) {
        const x = -X + 1.8 + i * 3.35;
        if (i === 4) continue;
        box('wood', 0, 0, 0, 0, 0, 0, WH, '');
        bx('wood', x, 0.76, z, 1.5, 0.06, 0.85, C(0x8a5232), 'FBLRT', 1);
        for (const [p, q] of [
          [-0.6, -0.3],
          [0.6, -0.3],
          [-0.6, 0.3],
          [0.6, 0.3],
        ])
          box('paint', x + p, 0.13, z + q, 0.07, 0.64, 0.07, BR2, 'FBLR');
        for (const [p, q, t] of [
          [-0.4, 0.75, Math.PI],
          [0.4, 0.75, Math.PI],
          [-0.4, -0.75, 0],
          [0.4, -0.75, 0],
        ])
          a.chair(x + p, z + q, t, C(0x6b4028));
        cyl(x, H0 - 0.7, z, 0.2, 0.06, 0.22, 8, C(0xf0d9a0), true);
        beam('paint', [x, H0 - 0.5, z], [x, H0 + 0.4, z], 0.008, 0.008, 3, DARK);
      }
    for (let i = 0; i < 12; i++) {
      const x = -X + 1.2 + i * 2.2;
      cyl(x, H0 - 1.25, 2.1, 0.09, 0.14, 0.18, 7, C(0xe9e6de));
      beam('paint', [x, H0 - 1.07, 2.1], [x, H0 - 0.5, 2.1], 0.006, 0.006, 3, DARK);
      a.cone('paint', x, H0 - 1.12, 2.1, 0.2, 0.22, 6, C(0x4c7a38), C(0x6a9a4a));
    }
    for (const x of [-11.5, 3.2, 12]) {
      cyl(x, 0.1, 3.2, 0.34, 0.42, 0.5, 10, C(0xa05a3c));
      tree(x, 3.2, 0.2, 2);
    }
    cobb(0, -7.5, w, 14);
  }
  function planter(x, z, w, d, h) {
    const c = [0x98968f, 0xa5a29a, 0x8c8a84];
    for (let j = 0; j * 0.2 < h; j++)
      for (const [px, pz, l, o] of [
        [0, d / 2 - 0.06, w, 0],
        [0, -d / 2 + 0.06, w, 0],
        [w / 2 - 0.06, 0, d - 0.24, 1],
        [-w / 2 + 0.06, 0, d - 0.24, 1],
      ]) {
        const n = Math.round(l / 0.4);
        for (let i = 0; i < n; i++) {
          const t = -l / 2 + ((i + 0.5) * l) / n + (j & 1 ? 0.04 : -0.04),
            k = C(pick(c), 0.9 + R() * 0.2);
          o
            ? box('paint', x + px, j * 0.2, z + t, 0.12, 0.19, l / n - 0.015, k)
            : box('paint', x + t, j * 0.2, z + pz, l / n - 0.015, 0.19, 0.12, k);
        }
      }
    box('soil', x, 0, z, w - 0.24, h - 0.12, d - 0.24, C(0x6d5a44), 'T');
    cobb(x, z, w, d);
  }
  function bigUmbrella(x, z, r, h, c1, c2) {
    cyl(x, 0, z, 0.03, 0.03, h + 0.55, 6, STEEL);
    cyl(x, 0, z, 0.22, 0.16, 0.3, 8, C(0x8d8a83));
    const n = 16,
      P = (i, k) => {
        const t = (i / n) * TAU,
          s = [0, 0.4, 0.75, 1][k] * r;
        return [x + Math.sin(t) * s, h + [0.55, 0.45, 0.25, 0][k] - (k === 3 && i % 2 ? 0.03 : 0), z + Math.cos(t) * s];
      };
    for (let i = 0; i < n; i++) {
      const c = C((i >> 1) & 1 ? c1 : c2);
      for (let k = 0; k < 3; k++) {
        quad('paint', P(i, k + 1), P(i + 1, k + 1), P(i + 1, k), P(i, k), [0, 0, 0.2, 0.2], c);
        quad(
          'paint',
          P(i + 1, k + 1),
          P(i, k + 1),
          P(i, k),
          P(i + 1, k),
          [0, 0, 0.2, 0.2],
          c.map(v => v * 0.55),
        );
      }
      const p = P(i, 3),
        q = P(i + 1, 3);
      quad('paint', [p[0], p[1] - 0.16, p[2]], [q[0], q[1] - 0.16, q[2]], q, p, [0, 0, 0.2, 0.1], c);
      quad(
        'paint',
        [q[0], q[1] - 0.16, q[2]],
        [p[0], p[1] - 0.16, p[2]],
        p,
        q,
        [0, 0, 0.2, 0.1],
        c.map(v => v * 0.6),
      );
    }
    ccir(x, z, 0.2);
  }

  // ================================================================ -3100 right: wholesale warehouse and hotel
  function wholesale() {
    // front wall line, 33 m wide
    const w = 33,
      X = w / 2,
      SG = C(0x9fc0b4),
      BL = C(0x2f6fa8),
      DO = C(0xb9b2c0),
      hw = 5,
      H = 6.2,
      D = 34,
      RH = 3.4;
    flat('soil', -X, X, -8, 9, 0.068, 0, C(0xb3aa9b));
    // shell and gable
    for (const k of [-1, 1]) a.side('metal', k * X, -D, 0, 0, H, k, 0, SG);
    a.back('metal', -X, X, 0, H, -D, 0, SG);
    quad('metal', [-X, hw, 0], [X, hw, 0], [X, H, 0], [-X, H, 0], [0, 0, w / 2, 0.6], SG);
    quad('metal', [-X, H, 0], [X, H, 0], [0, H + RH, 0], [0, H + RH, 0], [0, 0, w / 2, 1.5], SG);
    a.back('metal', -X, X, H, H + 0.01, -D, 0, SG);
    quad('metal', [X, H, -D], [-X, H, -D], [0, H + RH, -D], [0, H + RH, -D], [0, 0, 8, 1], SG);
    const E = X + 0.5,
      yE = H - 0.1,
      zf = 0.6;
    quad('metal', [-E, yE, -D], [-E, yE, zf], [0, H + RH + 0.05, zf], [0, H + RH + 0.05, -D], [0, 0, D / 2, 8], BL);
    quad('metal', [E, yE, zf], [E, yE, -D], [0, H + RH + 0.05, -D], [0, H + RH + 0.05, zf], [0, 0, D / 2, 8], BL);
    for (const k of [-1, 1]) {
      quad(
        'paint',
        k < 0 ? [-E, yE - 0.3, zf + 0.02] : [0, H + RH - 0.25, zf + 0.02],
        k < 0 ? [0, H + RH - 0.25, zf + 0.02] : [E, yE - 0.3, zf + 0.02],
        k < 0 ? [0, H + RH + 0.1, zf + 0.02] : [E, yE + 0.05, zf + 0.02],
        k < 0 ? [-E, yE + 0.05, zf + 0.02] : [0, H + RH + 0.1, zf + 0.02],
        [0, 0, 5, 0.1],
        BL,
      );
    }
    // canopy with the long banner
    quad('metal', [-X, 4.55, 3], [X, 4.55, 3], [X, 5.6, 0.02], [-X, 5.6, 0.02], [0, 0, 16, 1.6], C(0xc9bda6));
    quad('metal', [X, 4.5, 3], [-X, 4.5, 3], [-X, 5.55, 0.02], [X, 5.55, 0.02], [0, 0, 16, 1.6], C(0x5a5048));
    for (let i = 0; i < 4; i++) {
      const x0 = -X + (i * w) / 4,
        x1 = x0 + w / 4 - 0.06;
      Q('sg3', [x0, 3.55, 3.22], [x1, 3.55, 3.22], [x1, 4.6, 3.02], [x0, 4.6, 3.02], U3.whBan, WH);
      quad('paint', [x1, 3.55, 3.2], [x0, 3.55, 3.2], [x0, 4.6, 3], [x1, 4.6, 3], [0, 0, 1, 1], C(0x777799));
      beam('paint', [x0, 4.6, 3.02], [x0, 4.7, 0.1], 0.04, 0.04, 5, C(0x8b8f93));
    }
    beam('paint', [-X, 3.55, 3.2], [X, 3.55, 3.2], 0.035, 0.035, 5, C(0x9aa0a4));
    for (const x of [-X + 0.1, -5.8, X - 0.15]) {
      box('paint', x, 0, 2.9, 0.1, 4.5, 0.1, C(0x9aa0a4), 'FBLR');
      ccir(x, 2.9, 0.12);
    }
    for (const x of [X + 0.6]) box('paint', x, 5, 0.1, 2.2, 1.5, 0.1, BL, 'FBLRTU');
    // steel doors: closed leaves right, folded leaves, dark open bay with cartons left
    const leafD = (x, z, r, l, h) => {
      const f = sub(x, z, r);
      box('paint', l / 2, 0.06, 0, l, h, 0.07, C(0xb9b2c0, 0.88 + R() * 0.16), 'FBLRT');
      for (const y of [0.1, h * 0.5, h - 0.1]) box('paint', l / 2, y, 0.05, l - 0.08, 0.07, 0.03, C(0x9a94a4), 'FTU');
      for (const t of [0.05, l - 0.05]) box('paint', t, 0.06, 0.05, 0.06, h, 0.03, C(0x9a94a4), 'FLR');
      for (let i = 0; i < 6; i++) box('paint', 0.02, 0.5 + i * 0.75, 0.08, 0.07, 0.12, 0.06, C(0x7b4c38), 'FLR');
      a.setF(f);
    };
    for (let i = 0; i < 6; i++) leafD(X - 0.7 - (i + 1) * 1.55, 0.12, 0, 1.53, 4.7);
    for (let i = 0; i < 4; i++)
      leafD(X - 10.2 - i * 0.7, 0.3, 1.15 * (i & 1 ? 1 : -1) + (i & 1 ? 0 : Math.PI * 0), 1.3, 4.7);
    box('paint', X - 0.35, 0, 0.1, 0.7, 5, 0.3, C(0xcfd4cf));
    for (let i = 0; i < 3; i++) leafD(-X + 0.5 + i * 1.5, 0.12, 0, 1.48, 4.7);
    quad(
      'paint',
      [-X + 5, 5, 0.15],
      [X - 0.7, 5, 0.15],
      [X - 0.7, 5.6, 0.15],
      [-X + 5, 5.6, 0.15],
      [0, 0, 8, 0.2],
      C(0x6f6a78),
    );
    wall('fac', -X + 5, 0, 0, 5, -7, U.gStore, C(0x6d655c), C(0x2a2622));
    wall('fac', 0, X - 12.4, 0, 5, -7, U.gStore, C(0x6d655c), C(0x2a2622));
    a.side('paint', -X + 5, -7, 0, 0, 5, 1, 0, C(0x57514b));
    a.under('paint', -X + 5, X - 0.7, -7, 0, 5.01, C(0x3a3631));
    for (let i = 0; i < 46; i++) {
      const x = -X + 5.8 + (i % 15) * 1.02,
        k = (i / 15) | 0;
      if (x < X - 12.6) bxC(x + R() * 0.1, 0.07 + k * 0.56, -1.7 - k * 0.5 + R() * 0.3, 0.9, 0.55, 0.7);
    }
    for (let i = 0; i < 8; i++)
      bxC(-X + 7 + (i % 4) * 0.8 + R() * 0.2, 0.07 + (i >> 2) * 0.46, 1.7 + R() * 0.4, 0.62, 0.45, 0.5);
    Q('sg3', [X - 7.4, 0.8, 0.22], [X - 3.4, 0.8, 0.22], [X - 3.4, 2.7, 0.22], [X - 7.4, 2.7, 0.22], U3.post, WH);
    cobb(0, -D / 2, w, D);
    // red blade sign on a post
    {
      const f = sub(X + 0.9, 2.4, Math.PI / 2);
      cyl(0, 0, 0, 0.12, 0.12, 3.4, 8, C(0x3a3034));
      box('paint', 0, 3.2, 0, 1.5, 5, 0.42, C(0x2c2528), 'FBLRTU');
      sg('redB', -0.68, 0.68, 3.3, 8.1, 0.22);
      sgB('redB', -0.68, 0.68, 3.3, 8.1, -0.22);
      ccir(0, 0, 0.3);
      a.setF(f);
    }
  }
  function spiritHouse(x, z, s = 1) {
    const f = sub(x, z, 0.2),
      G = C(0xd9a02c),
      G2 = C(0xf0c35a),
      Wc = C(0xe9dcc0);
    stack(
      'paint',
      0,
      0,
      [
        [0, 0.3, 0.3],
        [0.1, 0.3, 0.3],
        [0.16, 0.2, 0.2],
        [0.24, 0.15, 0.15],
        [0.95, 0.11, 0.11],
        [1.05, 0.16, 0.16],
        [1.16, 0.3, 0.3],
        [1.24, 0.34, 0.34],
      ].map(r => r.map(v => v * s)),
      Wc,
    );
    for (let i = 0; i < 5; i++)
      for (const t of [0, 1, 2, 3]) {
        const g = sub(0, 0, (t * Math.PI) / 2);
        put('gold', LEAFL(), [0, (0.3 + i * 0.13) * s, 0.13 * s], [-0.1, 0, 0], [0.09 * s, 0.13 * s, 0.3 * s], G);
        a.setF(g);
      }
    const y = 1.24 * s;
    box('gold', 0, 0, 0, 0, 0, 0, G, '');
    stack(
      'gold',
      0,
      0,
      [
        [y, 0.33 * s, 0.33 * s],
        [y + 0.05 * s, 0.33 * s, 0.33 * s],
      ],
      G,
    );
    for (const k of [-1, 1])
      for (const q of [-1, 1])
        lathe(
          'gold',
          [
            [0.03, 0],
            [0.018, 0.05],
            [0.018, 0.3],
            [0.034, 0.34],
          ],
          k * 0.2 * s,
          y + 0.04 * s,
          q * 0.2 * s,
          7,
          G2,
          s,
        );
    stack(
      'gold',
      0,
      0,
      [
        [y + 0.05 * s, 0.12 * s, 0.12 * s],
        [y + 0.34 * s, 0.12 * s, 0.12 * s],
      ],
      C(0x8c2f22),
    );
    stack(
      'gold',
      0,
      0,
      [
        [y + 0.36 * s, 0.34 * s, 0.34 * s],
        [y + 0.4 * s, 0.34 * s, 0.34 * s],
        [y + 0.48 * s, 0.22 * s, 0.22 * s],
        [y + 0.52 * s, 0.24 * s, 0.24 * s],
        [y + 0.62 * s, 0.13 * s, 0.13 * s],
        [y + 0.65 * s, 0.15 * s, 0.15 * s],
        [y + 0.76 * s, 0.06 * s, 0.06 * s],
      ],
      G,
    );
    lathe(
      'gold',
      [
        [0.06, 0],
        [0.075, 0.03],
        [0.03, 0.08],
        [0.04, 0.1],
        [0.018, 0.16],
        [0.022, 0.18],
        [0.004, 0.42],
      ],
      0,
      y + 0.74 * s,
      0,
      9,
      G2,
      s,
    );
    for (const t of [0, 1, 2, 3]) {
      const g = sub(0, 0, (t * Math.PI) / 2);
      put('gold', LEAFL(), [0, y + 0.38 * s, 0.33 * s], [-0.15, 0, 0], [0.3 * s, 0.3 * s, 0.3 * s], G2);
      for (const k of [-1, 1])
        put(
          'gold',
          LEAFL(),
          [k * 0.32 * s, y + 0.4 * s, 0.32 * s],
          [-0.1, 0, -k * 0.3],
          [k * 0.1 * s, 0.22 * s, 0.25 * s],
          G2,
        );
      a.setF(g);
    }
    ccir(0, 0, 0.35 * s);
    a.setF(f);
  }
  function clothesLine(x0, x1, z) {
    for (const x of [x0, x1]) {
      beam('paint', [x - 0.25, 0, z + 0.3], [x + 0.06, 1.95, z], 0.045, 0.035, 5, C(0x7a6248));
      beam('paint', [x + 0.3, 0, z - 0.3], [x - 0.06, 1.9, z], 0.045, 0.035, 5, C(0x7a6248));
      ccir(x, z, 0.3);
    }
    beam('paint', [x0, 1.82, z], [x1, 1.8, z], 0.02, 0.02, 4, C(0x8a8478));
    const cs = [
      0xe9e6e2, 0x8c2f3a, 0x24262b, 0xd7b32c, 0x3b2c4f, 0xb0245c, 0x7a1f28, 0x2b4a7a, 0xc22b44, 0x9a1f2a, 0x2f2a33,
    ];
    for (let x = x0 + 0.3, i = 0; x < x1 - 0.3; x += 0.36 + R() * 0.12, i++) {
      const c = C(cs[i % cs.length], 0.85 + R() * 0.3),
        w = 0.34 + R() * 0.1,
        h = 0.75 + R() * 0.5,
        y = 1.8,
        dz = (R() - 0.5) * 0.1,
        P = (u, v) => [
          x + (u - 0.5) * w * (v > 0.82 ? 1 : 0.72 + (1 - v) * 0.2) + Math.sin(v * 5 + i) * 0.015,
          y - (1 - v) * h,
          z + dz + Math.sin(u * 9 + v * 3 + i) * 0.045,
        ];
      for (let k = 0; k < 4; k++)
        for (let j = 0; j < 4; j++) {
          const A = P(j / 4, k / 4),
            B = P((j + 1) / 4, k / 4),
            D = P((j + 1) / 4, (k + 1) / 4),
            E = P(j / 4, (k + 1) / 4),
            t = c.map(v => v * (0.8 + ((j + k) % 2) * 0.22));
          quad('paint', A, B, D, E, [0, 0, 0.1, 0.1], t);
          quad(
            'paint',
            B,
            A,
            E,
            D,
            [0, 0, 0.1, 0.1],
            t.map(v => v * 0.8),
          );
        }
    }
  }
  function drain(s0, s1, off) {
    // broken concrete slabs over a roadside drain
    for (let s = s0; s < s1; s += 1.25) {
      const f = along(NB, s, off);
      const k = R();
      if (k < 0.16) {
        box('paint', 0, 0.02, 0, 1.3, 0.03, 1.1, C(0x2b2824), 'T');
        beam('paint', [-0.6, 0.1, -0.4], [0.5, 0.06, 0.3], 0.012, 0.012, 4, C(0x7b4c38));
        beam('paint', [-0.6, 0.1, 0.1], [0.6, 0.08, 0.1], 0.012, 0.012, 4, C(0x7b4c38));
        continue;
      }
      sub(rr(-0.05, 0.05), rr(-0.05, 0.05), rr(-0.05, 0.05) * (k > 0.75 ? 5 : 1));
      const t = k > 0.75 ? rr(0.04, 0.16) : 0.02,
        h = 0.1,
        w = 0.68,
        d = 0.58,
        c = C(0xa8a297, 0.85 + R() * 0.25),
        y = q => 0.02 + (q > 0 ? t : 0);
      quad('paint', [-w, y(-1) + h, d], [w, y(1) + h, d], [w, y(1) + h, -d], [-w, y(-1) + h, -d], [0, 0, 0.5, 0.4], c);
      quad('paint', [-w, 0, d], [w, 0, d], [w, y(1) + h, d], [-w, y(-1) + h, d], [0, 0, 0.5, 0.05], c);
      quad('paint', [w, 0, -d], [-w, 0, -d], [-w, y(-1) + h, -d], [w, y(1) + h, -d], [0, 0, 0.5, 0.05], c);
      quad('paint', [w, 0, d], [w, 0, -d], [w, y(1) + h, -d], [w, y(1) + h, d], [0, 0, 0.5, 0.05], c);
      quad('paint', [-w, 0, -d], [-w, 0, d], [-w, y(-1) + h, d], [-w, y(-1) + h, -d], [0, 0, 0.5, 0.05], c);
    }
  }
  function hotel() {
    // cream, 9 storeys: narrow road front with a blue glass stair tower, long flank to the south (+x)
    const w = 17,
      d = 34,
      n = 9,
      g = 4.4,
      fh = 3.35,
      H = g + (n - 1) * fh,
      CR = C(0xf0dfb0),
      TR = C(0xe6d2a2),
      BG = C(0x2c86b4),
      RL = C(0x9c5140);
    box('paint', 0, 0, -d / 2, w, H, d, CR, 'FBLR');
    const win = (x, y, W2, h, f) => {
      box('paint', x, y - 0.1, f, W2 + 0.3, 0.12, 0.22, C(0xfaf3df), 'FLRTU');
      Q(
        'glass',
        [x - W2 / 2, y, f + 0.02],
        [x + W2 / 2, y, f + 0.02],
        [x + W2 / 2, y + h, f + 0.02],
        [x - W2 / 2, y + h, f + 0.02],
        [0, 0, 1, 1],
        C(0x3f86a4),
      );
      for (const k of [-0.5, 0, 0.5]) box('paint', x + k * W2, y, f + 0.04, 0.07, h, 0.05, C(0xf4f4ee), 'FLR');
      box('paint', x, y + h, f, W2 + 0.1, 0.07, 0.12, C(0xf4f4ee), 'FLU');
    };
    const faceRow = (len, bays, y, balc) => {
      for (let i = 0; i < bays; i++) {
        const x = -len / 2 + ((i + 0.5) * len) / bays;
        win(x, y + 0.85, 1.7, 1.65, 0.02);
      }
      if (balc) {
        box('paint', 0, y - 0.05, 0.45, len, 0.16, 0.9, TR, 'FLRTU');
        wall('fac', -len / 2, len / 2, y + 0.1, y + 1, 0.88, [U.rGold[0], U.rGold[1], U.rGold[2], U.rGold[3]], RL);
        box('paint', 0, y + 0.98, 0.88, len, 0.06, 0.07, RL, 'FBTU');
        for (let q = -len / 2; q < len / 2 + 0.1; q += len / bays) box('paint', q, y + 0.1, 0.88, 0.22, 1, 0.2, TR);
      } else box('paint', 0, y - 0.08, 0.06, len, 0.24, 0.14, TR, 'FTU');
    };
    for (let k = 1; k < n; k++) {
      const y = g + (k - 1) * fh;
      {
        const f = sub(-4.6, 0);
        faceRow(6.4, 2, y, 0);
        a.setF(f);
      }
      {
        const f = sub(6.6, 0);
        faceRow(3.4, 1, y, 0);
        a.setF(f);
      }
      {
        const f = sub(w / 2, -d / 2, Math.PI / 2);
        faceRow(d, 10, y, k % 2 === 1 || k > 5);
        a.setF(f);
      }
      {
        const f = sub(-w / 2, -d / 2, -Math.PI / 2);
        faceRow(d, 10, y, k % 2 === 0);
        a.setF(f);
      }
    }
    // glass tower
    box('glass', 0, 0, 0, 0, 0, 0, BG, '');
    for (let k = 0; k < 21; k++)
      for (let i = 0; i < 3; i++)
        bx('glass', 1 + i * 1.3, 3.8 + k * 1.3, 0.2, 1.24, 1.24, 0.9, C(0x2f8fc0, 0.8 + R() * 0.4), 'FLR');
    box('paint', 2.3, 3.6, 0.1, 4.1, H - 3, 0.7, C(0xe9eef0), 'LRT');
    box('paint', 2.3, 3.4, 1.4, 5.4, 0.35, 4, C(0xf4ecd2), 'FLRTU');
    for (const x of [0.1, 4.5]) cyl(x, 0, 3.1, 0.22, 0.22, 3.4, 12, C(0xf4ecd2));
    wall('fac', -8, 0, 0, 3.6, 0.03, U.uCurtain, WH);
    wall('fac', 0.2, 4.6, 0, 3.4, 0.25, U.gCafe, WH);
    wall('fac', 4.6, 8.4, 0, 3.6, 0.03, U.uCurtain, WH);
    const cz = -d / 2;
    stack(
      'paint',
      0,
      cz,
      [
        [H - 0.2, w / 2 + 0.05, d / 2 + 0.05],
        [H, w / 2 + 0.5, d / 2 + 0.5],
        [H + 0.25, w / 2 + 0.5, d / 2 + 0.5],
        [H + 0.4, w / 2 + 0.1, d / 2 + 0.1],
        [H + 1.3, w / 2 + 0.1, d / 2 + 0.1],
        [H + 1.45, w / 2 + 0.9, d / 2 + 0.9],
        [H + 1.8, w / 2 + 0.9, d / 2 + 0.9],
      ],
      C(0xf5e9c8),
    );
    stack(
      'paint',
      2,
      cz - 11,
      [
        [H + 1.8, 4.6, 4],
        [H + 5.4, 4.6, 4],
        [H + 5.6, 5.3, 4.7],
        [H + 5.9, 5.3, 4.7],
      ],
      CR,
    );
    stack(
      'paint',
      -3,
      -4,
      [
        [H + 1.8, 3, 3],
        [H + 3.6, 3, 3],
        [H + 3.7, 3.4, 3.4],
        [H + 3.9, 3.4, 3.4],
      ],
      CR,
    );
    sg('hot', -8.1, 0, H - 2.35, H - 0.85, 0.3);
    a.tank(5, H + 1.8, -8);
    a.tank(5, H + 1.8, -10);
    cobb(0, -d / 2, w, d);
  }
  function office() {
    // pale block with dark strip openings, 20 m front
    const w = 20,
      d = 26,
      n = 7,
      fh = 3.5,
      g = 4.2,
      H = g + (n - 1) * fh,
      Wc = C(0xe9e4e0),
      PK = C(0xd9b3a4);
    box('paint', 0, 0, -d / 2, w, H, d, Wc, 'BL');
    for (let k = 0; k < n; k++) {
      const y = k ? g + (k - 1) * fh : 0,
        h = k ? fh : g;
      for (const [len, tr] of [
        [w, [0, 0, 0]],
        [d, [w / 2, -d / 2, Math.PI / 2]],
        [d, [-w / 2, -d / 2, -Math.PI / 2]],
      ]) {
        const f = sub(...tr);
        if (!k) {
          wall('fac', -len / 2, 0, 0, g, 0, U.gShutA, WH);
          wall('fac', 0, len / 2, 0, g, 0, U.gShutB, WH);
          a.setF(f);
          continue;
        }
        box('paint', 0, y, 0, len, 1.35, 0.3, Wc, 'FTULR');
        box('paint', 0, y + 0.5, 0.16, len, 0.22, 0.04, PK, 'FTU');
        box('paint', 0, y + h - 0.35, 0, len, 0.35, 0.3, Wc, 'FULR');
        quad(
          'paint',
          [-len / 2, y, -0.75],
          [len / 2, y, -0.75],
          [len / 2, y + h + 0.3, -0.75],
          [-len / 2, y + h + 0.3, -0.75],
          [0, 0, 6, 1],
          C(0x4b3d36),
        );
        quad(
          'paint',
          [-len / 2, y + 1.35, 0.1],
          [len / 2, y + 1.35, 0.1],
          [len / 2, y + 1.35, -0.75],
          [-len / 2, y + 1.35, -0.75],
          [0, 0, 6, 0.3],
          Wc,
        );
        a.under('paint', -len / 2, len / 2, -0.75, 0.1, y + h - 0.35, C(0xb9b2ab));
        for (let i = 0; i < 15; i++) {
          const X = -len / 2 + 0.9 + (i * (len - 1.8)) / 15,
            W2 = (len - 1.8) / 15 - 0.25;
          Q(
            'glass',
            [X, y + 1.45, -0.71],
            [X + W2, y + 1.45, -0.71],
            [X + W2, y + h - 0.45, -0.71],
            [X, y + h - 0.45, -0.71],
            [0, 0, 1, 1],
            C(0x52616b),
          );
        }
        for (let i = 0; i <= 5; i++)
          box('paint', -len / 2 + 0.3 + (i * (len - 0.6)) / 5, y, -0.1, 0.6, h, 0.7, Wc, 'FLR');
        if (k % 2)
          for (const q of [-0.3, 0.22]) box('paint', q * len, y + 0.1, 0.35, 0.85, 0.6, 0.35, C(0xd5d8d8), 'FBLRTU');
        a.setF(f);
      }
    }
    box('paint', 0, H, -d / 2, w + 0.8, 0.5, d + 0.8, Wc, 'FBLRTU');
    box('paint', 0, H + 0.5, -d * 0.6, 7, 3, 6, Wc);
    cobb(0, -d / 2, w, d);
  }

  // ================================================================ -2550 right: the great gate
  let _leaf;
  function LEAFG() {
    return (_leaf ??= (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.26, 0);
      s.bezierCurveTo(-0.52, 0.26, -0.42, 0.5, -0.32, 0.58);
      s.lineTo(-0.27, 0.66);
      s.lineTo(-0.2, 0.68);
      s.lineTo(-0.15, 0.78);
      s.bezierCurveTo(-0.1, 0.95, 0.05, 1.08, 0.24, 1.32);
      s.bezierCurveTo(0.18, 1.08, 0.2, 0.92, 0.27, 0.8);
      s.lineTo(0.28, 0.7);
      s.lineTo(0.37, 0.6);
      s.bezierCurveTo(0.5, 0.42, 0.46, 0.14, 0.26, 0);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.14,
        bevelSize: 0.07,
        bevelThickness: 0.09,
        bevelOffset: -0.06,
        bevelSegments: 1,
        curveSegments: 3,
      });
      g.translate(0, 0, -0.07);
      return g;
    })());
  }
  let _lf;
  function LEAFL() {
    return (_lf ??= (() => {
      const s = new THREE.Shape();
      [
        [-0.24, 0],
        [-0.42, 0.28],
        [-0.33, 0.6],
        [-0.16, 0.8],
        [0.2, 1.3],
        [0.2, 0.92],
        [0.36, 0.6],
        [0.42, 0.28],
        [0.24, 0],
      ].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p));
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
      g.translate(0, 0, -0.08);
      return g;
    })());
  }
  const ST = C(0x596165),
    STL = C(0x70777b);
  function gate() {
    // centre of the portal on the ground, +z to the road
    const B = { frieze: [3, 4], lotus: [2.5, 3], bead: [2, 2.5], wall: [0, 2] },
      bv = (k, l, o = 0) => {
        const [p, q] = B[k];
        return [o, p / 4 + 0.002, o + l / 4, q / 4 - 0.002];
      };
    const bq = (k, A, Bq, D, E, l, col = WH) => Q('band', A, Bq, D, E, bv(k, l, R() * 0.02), col);
    const vq = (x0, x1, y0, y1, z, back) => {
      const b = buf('band'),
        n0 = b.t.length,
        X = back ? [x1, x0] : [x0, x1];
      Q('band', [X[0], y0, z], [X[1], y0, z], [X[1], y1, z], [X[0], y1, z], [0, 0, 1, 1], WH);
      const L4 = (y1 - y0) / 4,
        v0 = 0.752,
        v1 = 0.998;
      b.t.splice(n0, 8, 0, v0, 0, v1, L4, v1, L4, v0);
    }; // vine running up
    // Mouldings round a block: [height, projection, band] per course
    const mould = (x, z, hx, hz, y, rows, col = WH) => {
      let p = rows[0][1];
      for (let i = 1; i < rows.length; i++) {
        const [h, q, k] = rows[i],
          y1 = y + h,
          P = [
            [-1, 1],
            [1, 1],
            [1, -1],
            [-1, -1],
          ];
        P.forEach((s, j) => {
          const t = P[(j + 1) % 4],
            l = 2 * (j & 1 ? hz : hx),
            pt = (s, o, yy) => [x + s[0] * (hx + o), yy, z + s[1] * (hz + o)];
          if (k) bq(k, pt(s, p, y), pt(t, p, y), pt(t, q, y1), pt(s, q, y1), l * (h > 0.5 ? 1 : (0.5 / h) * 0.62), col);
          else
            quad('paint', pt(s, p, y), pt(t, p, y), pt(t, q, y1), pt(s, q, y1), [0, 0, l / 3, 0.1], i & 1 ? ST : STL);
        });
        p = q;
        y = y1;
      }
      const o = p;
      quad(
        'paint',
        [x - hx - o, y, z + hz + o],
        [x + hx + o, y, z + hz + o],
        [x + hx + o, y, z - hz - o],
        [x - hx - o, y, z - hz - o],
        [0, 0, 1, 1],
        ST,
      );
    };
    const block = (x0, x1, z, y0, y1) => {
      for (let y = y0; y < y1 - 0.01; y += 2) {
        const e = Math.min(y1, y + 2),
          v = (e - y) / 4 - 0.002,
          w = x1 - x0,
          uv = l => [x0 / 4, 0.002, x0 / 4 + l / 4, v];
        Q('band', [x0, y, z], [x1, y, z], [x1, e, z], [x0, e, z], uv(w), WH);
        Q('band', [x1, y, -z], [x0, y, -z], [x0, e, -z], [x1, e, -z], uv(w), WH);
        Q('band', [x0, y, -z], [x0, y, z], [x0, e, z], [x0, e, -z], uv(2 * z), WH);
        Q('band', [x1, y, z], [x1, y, -z], [x1, e, -z], [x1, e, z], uv(2 * z), WH);
      }
    };
    const frame2 = (x0, x1, y0, y1, z, t, s = 1) => {
      for (const k of [1, -1])
        for (const [a0, a1, b0, b1] of [
          [x0, x1, y0, y0 + t],
          [x0, x1, y1 - t, y1],
          [x0, x0 + t, y0, y1],
          [x1 - t, x1, y0, y1],
        ])
          box('paint', (a0 + a1) / 2, b0, k * z, a1 - a0, b1 - b0, 0.1 * s, STL, 'FBLRTU');
    };
    const BASE = [
        [0, 0.42],
        [0.42, 0.42],
        [0.12, 0.36],
        [0.4, 0.36, 'bead'],
        [0.1, 0.26],
        [0.42, 0.16, 'lotus'],
        [0.12, 0.06],
      ],
      CAP = [
        [0, 0],
        [0.1, 0.1],
        [0.34, 0.1, 'bead'],
        [0.42, 0.34, 'lotus'],
        [0.12, 0.42],
        [0.16, 0.42],
        [0.1, 0.32],
      ];
    for (const s of [-1, 1]) {
      const X = (p, q) => (s > 0 ? [p, q] : [-q, -p]);
      block(...X(3.5, 3.95), 0.72, 0, 6.05);
      block(...X(3.95, 4.4), 0.98, 0, 6.6);
      for (const k of [1, -1]) vq(...X(3.98, 4.37), 0.1, 6.6, k * 0.995, k < 0);
      // main pilaster
      block(...X(4.4, 6.4), 1.3, 0, 8.6);
      mould(s * 5.4, 0, 1, 1.3, 0, BASE);
      mould(s * 5.4, 0, 1, 1.3, 7.36, CAP);
      for (const k of [1, -1]) {
        vq(...X(4.9, 5.9), 1.85, 7.1, k * 1.33, k < 0);
      }
      frame2(...X(4.62, 6.18), 1.72, 7.24, 1.33, 0.13);
      block(...X(6.4, 7.05), 1.02, 0, 8.6);
      mould(s * 6.72, 0, 0.33, 1.02, 0, BASE);
      for (const k of [1, -1]) vq(...X(6.5, 6.98), 1.7, 8.4, k * 1.035, k < 0);
      // sweeping wing wall
      const top = t => 7.9 - 2.9 * t * t * 0.55 - 1.35 * t + 0.18 * Math.sin(t * Math.PI),
        N = 14,
        x0 = 7.05,
        wl = 3.85,
        z = 0.66;
      for (let i = 0; i < N; i++) {
        const p = i / N,
          q = (i + 1) / N,
          a0 = s * (x0 + wl * p),
          a1 = s * (x0 + wl * q),
          y0 = top(p),
          y1 = top(q);
        for (let y = 0; y < 8; y += 2) {
          const u0 = Math.min(y + 2, y0),
            u1 = Math.min(y + 2, y1);
          if (u0 <= y && u1 <= y) continue;
          const A = [a0, y],
            B1 = [a1, y],
            D = [a1, Math.max(y, u1)],
            E = [a0, Math.max(y, u0)],
            uvs = [(p * wl) / 4, 0.002, (q * wl) / 4, 0.498],
            ps = s > 0 ? [A, B1, D, E] : [B1, A, E, D];
          for (const k of [1, -1]) {
            const g = (k > 0 ? ps : [ps[1], ps[0], ps[3], ps[2]]).map(e => [e[0], e[1], k * z]);
            Q('band', ...g, uvs, WH);
          }
        }
        const cp = (xx, yy, o, e) => [xx, yy + o, e],
          c = [
            [cp(a0, y0, 0, z + 0.2), cp(a1, y1, 0, z + 0.2), cp(a1, y1, 0.3, z + 0.2), cp(a0, y0, 0.3, z + 0.2)],
            [cp(a0, y0, 0.3, z + 0.2), cp(a1, y1, 0.3, z + 0.2), cp(a1, y1, 0.3, -z - 0.2), cp(a0, y0, 0.3, -z - 0.2)],
            [cp(a1, y1, 0, -z - 0.2), cp(a0, y0, 0, -z - 0.2), cp(a0, y0, 0.3, -z - 0.2), cp(a1, y1, 0.3, -z - 0.2)],
            [cp(a1, y1, 0, z + 0.2), cp(a0, y0, 0, z + 0.2), cp(a0, y0, 0, -z - 0.2), cp(a1, y1, 0, -z - 0.2)],
          ];
        for (const f of c) quad('paint', ...(s > 0 ? f : [f[1], f[0], f[3], f[2]]), [0, 0, 0.2, 0.1], STL);
      }
      for (let i = 0; i < 10; i++) {
        const t = (i + 0.5) / 10;
        put(
          'paint',
          LEAFG(),
          [s * (x0 + wl * t), top(t) + 0.22, 0],
          [0, 0, -s * (0.42 + t * 0.35)],
          [s * 0.62, 0.72, 1.8],
          ST,
        );
      }
      mould(s * (x0 + wl / 2), 0, wl / 2, z, 0, BASE);
      block(...X(10.5, 11.1), 0.84, 0, 3.7);
      mould(s * 10.8, 0, 0.3, 0.84, 0, BASE);
      mould(s * 10.8, 0, 0.3, 0.84, 3.5, CAP);
      lathe(
        'paint',
        [
          [0.3, 0],
          [0.42, 0.16],
          [0.42, 0.3],
          [0.2, 0.5],
          [0.26, 0.6],
          [0.12, 0.85],
          [0.02, 1.35],
        ],
        s * 10.8,
        4.7,
        0,
        12,
        ST,
      );
      // inset panel with lotus medallion on the wing
      frame2(...X(7.35, 10.2), 1.75, 4.6, z + 0.02, 0.14);
      frame2(...X(7.62, 9.93), 2.02, 4.33, z + 0.01, 0.07);
      for (const k of [1, -1]) {
        for (let i = 0; i < 12; i++)
          put(
            'paint',
            LEAFG(),
            [s * 8.78, 3.17, k * (z + 0.02)],
            [0, 0, (i / 12) * TAU],
            [0.6, 0.62 + (i & 1) * 0.14, 0.5],
            i & 1 ? ST : STL,
          );
        lathe(
          'paint',
          [
            [0, 0.22],
            [0.2, 0.2],
            [0.3, 0.1],
            [0.32, 0],
          ],
          s * 8.78,
          0,
          0,
          10,
          ST,
          0.001,
        );
        put('paint', new THREE.SphereGeometry(0.2, 12, 8), [s * 8.78, 3.17, k * (z + 0.06)], 0, [1, 1, 0.6], STL);
      }
      // entablature volutes and naga corner
      volute(s, 7.65, 9.1, 0.62, 1.05);
      naga(s);
    }
    // lintel, name plaque, friezes and entablature
    block(-4.4, 4.4, 0.96, 6.05, 7.4);
    a.under('paint', -4.4, 4.4, -0.96, 0.96, 6.05, ST);
    frame2(-3.5, 3.5, 6.05, 6.95, 0.98, 0.1);
    sg('plaque', -3.3, 3.3, 6.16, 6.84, 1.0);
    sgB('plaque', -3.3, 3.3, 6.16, 6.84, -1.0);
    for (const k of [1, -1]) {
      const zz = k * 1.0;
      k > 0
        ? bq('frieze', [-4.4, 7, zz], [4.4, 7, zz], [4.4, 7.6, zz], [-4.4, 7.6, zz], 8.8 * 1.6)
        : bq('frieze', [4.4, 7, zz], [-4.4, 7, zz], [-4.4, 7.6, zz], [4.4, 7.6, zz], 8.8 * 1.6);
    }
    mould(0, 0, 4.45, 0.98, 7.36, CAP);
    mould(0, 0, 6.9, 1.2, 8.55, [
      [0, 0],
      [0.12, 0.16],
      [0.62, 0.2, 'frieze'],
      [0.1, 0.3],
      [0.38, 0.5, 'lotus'],
      [0.14, 0.56],
      [0.1, 0.56],
      [0.16, 0.3],
    ]);
    // pediment: both faces displaced from the painted relief
    const zf = 0.42,
      amp = 0.5,
      nx = 84,
      ny = 78,
      hAt = (x, y) => {
        const u = Math.min(1023, (Math.abs(x) * PK) | 0),
          v = Math.max(0, Math.min(Math.round(PH * PK) - 1, ((PY0 + PH - y) * PK) | 0));
        return ped.h[v * 1024 + u];
      },
      F = a.getF(),
      XM = 7.05;
    for (const k of [1, -1])
      for (const s of [1, -1]) {
        const b = buf('ped'),
          k0 = b.p.length / 3,
          NX = k > 0 ? nx : nx >> 1,
          NY = k > 0 ? ny : ny >> 1;
        for (let i = 0; i <= NX; i++)
          for (let j = 0; j <= NY; j++) {
            const x = (i / NX) * XM,
              y0 = 9.05,
              y = y0 + ((topAt(x) - y0) * j) / NY,
              z = k * (zf + hAt(x, y) * amp);
            b.p.push(...W(s * x, y, z));
            b.n.push(k * F.s, 0, k * F.c);
            b.t.push(x / PX, (y - PY0) / PH);
            b.c.push(1, 1, 1);
          }
        for (let i = 0; i < NX; i++)
          for (let j = 0; j < NY; j++) {
            const q = k0 + i * (NY + 1) + j,
              r = q + NY + 1;
            s * k > 0 ? b.i.push(q, r, r + 1, q, r + 1, q + 1) : b.i.push(r, q, q + 1, r, q + 1, r + 1);
          }
      }
    for (let i = 0; i < 60; i++)
      for (const s of [-1, 1]) {
        const x0 = (i / 60) * XM,
          x1 = ((i + 1) / 60) * XM,
          z0 = zf + 0.3,
          f = [
            [s * x0, topAt(x0), z0],
            [s * x1, topAt(x1), z0],
            [s * x1, topAt(x1), -z0],
            [s * x0, topAt(x0), -z0],
          ];
        quad('paint', ...(s > 0 ? f : [f[1], f[0], f[3], f[2]]), [0, 0, 0.1, 0.4], ST);
      }
    // flame leaves standing free along the edge, in two staggered layers
    for (const [st, off, sz, zz, dz] of [
      [0.6, -0.42, 1, 0, 1.3],
      [0.6, -0.6, 0.88, 0.5, 0.9],
      [0.6, -0.6, 0.88, -0.5, 0.9],
    ]) {
      let acc = zz ? 0.1 : 0.4,
        p = [0, topAt(0)];
      for (let x = 0.02; x < XM; x += 0.02) {
        const q = [x, topAt(x)];
        acc += Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (acc > st) {
          acc = 0;
          const t = Math.atan2(q[1] - p[1], q[0] - p[0]),
            nxx = -Math.sin(t),
            nyy = Math.cos(t),
            al = t * 0.7;
          for (const s of [-1, 1])
            put(
              'paint',
              LEAFG(),
              [s * (q[0] + nxx * off), q[1] + nyy * off, zz],
              [0, 0, s * al],
              [s * sz * 0.92, sz, dz],
              i2(q[0]),
            );
        }
        p = q;
      }
    }
    put('paint', LEAFG(), [-0.08, 17.0, 0], 0, [1.15, 1.75, 1.7], ST);
    lathe(
      'paint',
      [
        [0.2, 0],
        [0.26, 0.1],
        [0.1, 0.24],
        [0.14, 0.32],
        [0.05, 0.5],
        [0.01, 0.95],
      ],
      0,
      18.6,
      0,
      8,
      STL,
    );
    // iron leaves folded back inside
    for (const s of [-1, 1]) {
      const f = sub(s * 3.4, -1.0, s * -1.35);
      for (const y of [0.15, 2.3, 4.4]) box('paint', -s * 1.55, y, 0, 3.1, 0.1, 0.07, C(0x6b4534));
      for (let i = 0; i < 16; i++) {
        box(
          'paint',
          -s * (0.05 + i * 0.2),
          0.15,
          0,
          0.045,
          4.7 + Math.sin((i / 15) * Math.PI) * 0.5,
          0.045,
          C(0x5d3b2c),
          'FBLR',
        );
        if (i % 3 === 1) put('gold', LEAFL(), [-s * (0.05 + i * 0.2), 2.5, 0], 0, [0.3, 0.5, 0.4], C(0xb58a3a));
      }
      a.setF(f);
    }
    cobb(-7.3, 0, 7.6, 2.6);
    cobb(7.3, 0, 7.6, 2.6);
  }
  const i2 = x => C(0x596165, 0.86 + ((x * 13.7) % 1) * 0.26);
  function volute(s, x, y, r, z) {
    for (const k of [1, -1]) {
      const p = [],
        rad = [];
      for (let i = 0; i <= 26; i++) {
        const t = i / 26,
          q = r * (1 - 0.78 * t),
          an = Math.PI * 0.5 - t * 8.4;
        p.push([s * (x + Math.cos(an) * q), y + Math.sin(an) * q, k * (z + 0.1 + t * 0.12)]);
        rad.push(0.2 * (1 - t * 0.55));
      }
      sweep('paint', p, rad, 8, ST);
      put('paint', new THREE.SphereGeometry(0.17, 10, 8), [s * x, y, k * (z + 0.24)], 0, 0, STL);
      for (let i = 0; i < 4; i++)
        put(
          'paint',
          LEAFG(),
          [s * (x + r * 0.8), y - 0.3 + i * 0.3, k * z],
          [0, 0, -s * (1.9 - i * 0.5)],
          [s * 0.45, 0.6, 0.8],
          ST,
        );
    }
  }
  function naga(s) {
    // multi-headed naga rearing at the corner of the pediment
    const X = 7.0,
      Y = 9.75;
    for (const k of [1, -1]) {
      const p = [],
        rad = [];
      for (let i = 0; i <= 30; i++) {
        const t = i / 30,
          q = 1.02 * (1 - 0.74 * t),
          an = Math.PI * 1.15 + t * 7.6;
        p.push([s * (X + 0.25 + Math.cos(an) * q), Y + 1 + Math.sin(an) * q, k * (0.5 + t * 0.22)]);
        rad.push(0.3 * (1 - t * 0.6));
      }
      sweep('paint', p, rad, 9, ST, 0.8);
      put('paint', new THREE.SphereGeometry(0.24, 12, 8), [s * (X + 0.25), Y + 1, k * 0.75], 0, 0, STL);
      for (let i = 0; i < 8; i++) {
        const an = 0.3 + i * 0.42;
        put(
          'paint',
          LEAFG(),
          [s * (X + 0.25 + Math.sin(an) * 0.95), Y + 1 + Math.cos(an) * 0.95, k * 0.5],
          [0, 0, -s * an],
          [s * 0.5, 0.62, 1.2],
          i2(i),
        );
      }
    }
    [
      [-0.18, 2.3, 0.8],
      [0.12, 2.9, 0.95],
      [0.42, 2.55, 0.85],
      [0.74, 1.95, 0.72],
      [1.06, 1.45, 0.6],
    ].forEach(([an, l, w], i) => {
      put(
        'paint',
        LEAFG(),
        [s * (X + 0.15 + i * 0.13), Y + 1.15 - i * 0.12, 0],
        [0, 0, -s * an],
        [s * w * 1.25, l, 1.5 - i * 0.1],
        i2(i * 0.3),
      );
      for (const k of [1, -1]) {
        put(
          'paint',
          LEAFG(),
          [s * (X + 0.18 + i * 0.13), Y + 1.3 - i * 0.12, k * 0.24],
          [k * 0.06, 0, -s * an],
          [s * w * 0.75, l * 0.68, 1],
          STL,
        );
        put(
          'paint',
          new THREE.SphereGeometry(0.09, 8, 6),
          [s * (X + 0.15 + i * 0.13 + Math.sin(an) * l * 0.52), Y + 1.15 - i * 0.12 + Math.cos(an) * l * 0.52, k * 0.3],
          0,
          0,
          STL,
        );
      }
    });
  }
  // enclosure wall of dark stone panels with a pale notched coping, along local x
  function stoneWall(x0, x1, z, h = 3.1) {
    const n = Math.max(1, Math.round((x1 - x0) / 4)),
      w = (x1 - x0) / n;
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * w;
      box('paint', x, 0, z, 0.56, h + 0.25, 0.56, STL);
      stack(
        'paint',
        x,
        z,
        [
          [h + 0.25, 0.36, 0.36],
          [h + 0.4, 0.36, 0.36],
          [h + 0.62, 0.1, 0.1],
          [h + 0.9, 0.02, 0.02],
        ],
        C(0x99a0a3),
      );
      if (i === n) break;
      const p = x + 0.28,
        q = x + w - 0.28;
      for (const k of [1, -1]) {
        const A = k > 0 ? p : q,
          B = k > 0 ? q : p,
          zz = z + k * 0.14;
        Q('band', [A, 0.5, zz], [B, 0.5, zz], [B, h - 0.5, zz], [A, h - 0.5, zz], [0, 0.01, w / 4, 0.49], WH);
        Q(
          'band',
          [A, h - 0.5, zz + k * 0.04],
          [B, h - 0.5, zz + k * 0.04],
          [B, h - 0.1, zz + k * 0.04],
          [A, h - 0.1, zz + k * 0.04],
          [0, 0.752, w / 2.2, 0.998],
          WH,
        );
      }
      box('paint', x + w / 2, 0, z, w - 0.56, 0.5, 0.4, STL, 'FBT');
      box('paint', x + w / 2, h - 0.1, z, w - 0.56, 0.16, 0.5, C(0x99a0a3), 'FBTU');
      for (let j = 0; j < 14; j++)
        box('paint', x + 0.5 + (j * (w - 1)) / 13, h + 0.06, z, 0.14, 0.16, 0.44, C(0xa9afb0), 'FBLRT');
    }
    cobb((x0 + x1) / 2, z, x1 - x0 + 0.5, 0.6);
  }
  function flagpole(x, z, id, h = 7.4) {
    stack(
      'paint',
      x,
      z,
      [
        [0, 0.3, 0.3],
        [0.35, 0.28, 0.28],
        [0.45, 0.2, 0.2],
        [0.75, 0.16, 0.16],
      ],
      C(0x5c6a60),
    );
    cyl(x, 0.7, z, 0.055, 0.035, h - 0.7, 8, C(0xdfe3e6));
    lathe(
      'gold',
      [
        [0.02, 0],
        [0.07, 0.05],
        [0.07, 0.1],
        [0.01, 0.2],
      ],
      x,
      h,
      z,
      8,
      C(0xe0b040),
    );
    flag(x, z, h - 0.15, 1.75, 1.15, id, -0.5 + R() * 0.5);
    ccir(x, z, 0.3);
  }

  // Golden stupa: white terraces with gold trim, ribbed bell and ringed spire, 31 m
  function stupa() {
    const Wt = C(0xf0e6cc),
      G = C(0xd9a233),
      G2 = C(0xf2c65c),
      G3 = C(0xb97f22);
    stack(
      'paint',
      0,
      0,
      [
        [0, 9.5, 9.5],
        [0.5, 9.5, 9.5],
        [0.6, 9, 9],
        [1.5, 9, 9],
        [1.7, 9.3, 9.3],
        [1.9, 9.3, 9.3],
      ],
      Wt,
    );
    for (let i = 0; i < 19; i++)
      for (const t of [0, 1, 2, 3]) {
        const f = sub(0, 0, (t * Math.PI) / 2);
        box('paint', -8.9 + i * 0.99, 1.9, 8.9, 0.16, 0.85, 0.16, Wt, 'FBLR');
        if (!i) box('paint', 0, 2.7, 8.9, 18, 0.14, 0.26, G);
        a.setF(f);
      }
    const plan = (r, k = 0.22) => {
      const a1 = r,
        b = r * (1 - k),
        c = r * (1 - 2 * k),
        q = [
          [c, a1],
          [c, b + (a1 - b) * 0.4],
          [b, b + (a1 - b) * 0.4],
          [b, b],
          [a1 - (a1 - b) * 0.6, b],
          [a1 - (a1 - b) * 0.6, c],
          [a1, c],
        ];
      const o = [];
      for (let t = 0; t < 4; t++)
        for (const [x, z] of q) {
          let X = x,
            Z = z;
          for (let i = 0; i < t; i++) [X, Z] = [Z, -X];
          o.push([X, Z]);
        }
      return o;
    };
    const terr = (m, rows) => {
      for (let i = 1; i < rows.length; i++) {
        const [y0, r0] = rows[i - 1],
          [y1, r1, c] = rows[i],
          P = plan(r0),
          T = plan(r1),
          n = P.length;
        for (let j = 0; j < n; j++) {
          const e = (j + 1) % n;
          Q(
            m,
            [P[j][0], y0, P[j][1]],
            [P[e][0], y0, P[e][1]],
            [T[e][0], y1, T[e][1]],
            [T[j][0], y1, T[j][1]],
            [0, 0, 0.5, 0.3],
            c,
          );
        }
      }
    };
    // order of plan points runs clockwise seen from above, so faces are flipped through a mirrored radius
    const flipP = plan;
    terr('paint', [
      [1.9, 6.6],
      [2.6, 6.6, Wt],
      [2.8, 7, G],
      [3.1, 7, G],
      [3.3, 6.2, G2],
      [5.4, 6.1, Wt],
      [5.6, 6.6, G],
      [6, 6.6, G],
      [6.1, 5.4, G2],
    ]);
    terr('gold', [
      [6.1, 5.3],
      [7.4, 5.2, G],
      [7.6, 5.6, G2],
      [7.9, 5.6, G2],
      [8, 4.6, G3],
      [9.1, 4.5, G],
      [9.3, 4.9, G2],
      [9.6, 4.9, G2],
      [9.7, 4, G3],
      [10.6, 3.9, G],
      [10.8, 4.2, G2],
      [11.1, 4.2, G2],
      [11.2, 3.2, G3],
    ]);
    for (const t of [0, 1, 2, 3]) {
      const f = sub(0, 0, (t * Math.PI) / 2);
      box('paint', 0, 3.3, 6.2, 1.5, 1.7, 0.3, C(0x3a2a1c), 'F');
      for (const k of [-1, 1])
        lathe(
          'gold',
          [
            [0.16, 0],
            [0.1, 0.15],
            [0.1, 1.6],
            [0.18, 1.75],
          ],
          k * 0.85,
          3.3,
          6.35,
          8,
          G,
        );
      put('gold', LEAFL(), [0, 5, 6.3], 0, [2, 1.7, 1.4], G2);
      for (const y of [7.9, 9.6, 11.1]) {
        const r = y === 7.9 ? 5.1 : y === 9.6 ? 4.4 : 3.8;
        for (let i = -2; i < 3; i++)
          put('gold', LEAFL(), [i * r * 0.24, y, r * 0.98], [-0.12, 0, 0], [0.55, 0.8, 0.7], G2);
      }
      {
        const g = sub(6.4, 6.4);
        lathe(
          'gold',
          [
            [0.8, 0],
            [0.8, 0.3],
            [0.55, 0.5],
            [0.62, 0.8],
            [0.5, 1.3],
            [0.24, 1.7],
            [0.3, 1.85],
            [0.16, 2.2],
            [0.02, 3.7],
          ],
          0,
          6,
          0,
          10,
          G,
        );
        a.setF(g);
      }
      a.setF(f);
    }
    lathe(
      'gold',
      [
        [3.3, 11.2],
        [3.3, 11.6],
        [2.9, 11.8],
        [3.1, 12.1],
        [3.05, 12.5],
        [2.75, 13.4],
        [2.35, 14.6],
        [1.95, 15.7],
        [1.5, 16.5],
        [1.25, 16.8],
      ],
      0,
      0,
      0,
      28,
      G,
    );
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * TAU;
      put('gold', LEAFL(), [Math.sin(t) * 3.02, 11.9, Math.cos(t) * 3.02], [-0.14, t, 0], [0.62, 1.3, 0.8], G2);
    }
    for (const [r, y] of [
      [2.84, 13.2],
      [2.45, 14.35],
    ])
      put('gold', new THREE.TorusGeometry(r, 0.1, 5, 28), [0, y, 0], [Math.PI / 2, 0, 0], 0, G2);
    stack(
      'gold',
      0,
      0,
      [
        [16.7, 1.5, 1.5],
        [16.9, 1.5, 1.5],
        [17, 1.15, 1.15],
        [17.9, 1.15, 1.15],
        [18.1, 1.55, 1.55],
        [18.4, 1.55, 1.55],
      ],
      G,
    );
    const pr = [];
    for (let i = 0; i < 13; i++) {
      const y = 18.4 + i * 0.52,
        r = 1.28 * (1 - i / 14.5);
      pr.push([r * 0.78, y], [r, y + 0.12], [r, y + 0.28], [r * 0.78, y + 0.42]);
    }
    pr.push(
      [0.24, 25.2],
      [0.36, 25.5],
      [0.3, 25.9],
      [0.12, 26.6],
      [0.2, 26.9],
      [0.08, 27.3],
      [0.05, 29],
      [0.12, 29.1],
      [0.03, 29.4],
      [0.012, 31.2],
    );
    lathe('gold', pr, 0, 0, 0, 16, G2);
    cobb(0, 0, 19, 19);
  }
  // Vihara: colonnade, three overlapping tiers of concave tiled roof, gilded gables, chofa horns. Gable faces +z.
  function vihara(w, d, h, o = {}) {
    const TL = o.tile || 0xd0752a,
      G = C(0xdba638),
      G2 = C(0xf2cb62),
      Wt = C(0xf6efdc),
      rc = C(TL),
      bd = C(o.band || 0x2f7a4a),
      b = o.base ?? 1;
    stack(
      'paint',
      0,
      0,
      [
        [0, w / 2 + 1.6, d / 2 + 1.6],
        [b * 0.4, w / 2 + 1.6, d / 2 + 1.6],
        [b * 0.5, w / 2 + 1.3, d / 2 + 1.3],
        [b, w / 2 + 1.3, d / 2 + 1.3],
      ],
      C(0xd9cfb8),
    );
    const nx = Math.round(w / 3.2),
      nz = Math.round(d / 3.6);
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++) {
        if (i && i < nx && j && j < nz) continue;
        const x = -w / 2 + (i * w) / nx,
          z = -d / 2 + (j * d) / nz;
        cyl(x, b, z, 0.24, 0.2, h - 0.5, 10, Wt);
        lathe(
          'gold',
          [
            [0.2, 0],
            [0.3, 0.15],
            [0.26, 0.25],
            [0.42, 0.5],
          ],
          x,
          b + h - 0.55,
          z,
          10,
          G,
        );
        lathe(
          'gold',
          [
            [0.36, 0],
            [0.36, 0.2],
            [0.26, 0.35],
          ],
          x,
          b,
          z,
          10,
          G,
        );
      }
    if (!o.open) {
      box('paint', 0, b, 0, w - 3.4, h, d - 3.4, C(0xf1e4c6), 'FBLR');
      for (const k of [-1, 1]) {
        const f = sub(0, 0, k > 0 ? 0 : Math.PI);
        box('gold', 0, 0, 0, 0, 0, 0, G, '');
        box('paint', 0, b, (d - 3.4) / 2 + 0.04, 1.9, 3, 0.1, C(0x7a2c1c));
        put('gold', LEAFL(), [0, b + 2.9, (d - 3.4) / 2 + 0.1], 0, [2.6, 1.6, 0.8], G);
        for (const x of [-w * 0.25, w * 0.25]) {
          box('paint', x, b + 1, (d - 3.4) / 2 + 0.04, 1.1, 1.7, 0.1, C(0x7a2c1c));
          put('gold', LEAFL(), [x, b + 2.6, (d - 3.4) / 2 + 0.1], 0, [1.5, 1, 0.8], G);
        }
        a.setF(f);
      }
    }
    box('paint', 0, b + h - 0.1, 0, w + 0.7, 0.4, d + 0.7, C(0x8c2f22), 'FBLRU');
    const tier = (W2, D2, y0, rise, lip) => {
      const N = 6,
        P = i => {
          const t = i / N;
          return [(W2 / 2) * t, y0 + rise * (1 - t) ** 1.45 + lip * Math.max(0, t - 0.8) * 1.5];
        };
      for (const s of [-1, 1])
        for (let i = 0; i < N; i++) {
          const [x0, ya] = P(i),
            [x1, yb] = P(i + 1),
            col = i === N - 1 ? bd : rc,
            nn = Math.max(1, Math.round(D2 / 6));
          for (let j = 0; j < nn; j++) {
            const z0 = -D2 / 2 + (j * D2) / nn,
              z1 = z0 + D2 / nn,
              f = [
                [s * x1, yb, s > 0 ? z1 : z0],
                [s * x1, yb, s > 0 ? z0 : z1],
                [s * x0, ya, s > 0 ? z0 : z1],
                [s * x0, ya, s > 0 ? z1 : z0],
              ];
            const u = U.tile,
              vv = (u[3] - u[1]) * Math.min(1, Math.hypot(x1 - x0, ya - yb) / 5);
            quad('fac', ...f, [u[0], u[1], u[2], u[1] + vv], col);
            quad('paint', f[1], f[0], f[3], f[2], [0, 0, 1, 1], C(0x6a3a22));
          }
        }
      for (const k of [-1, 1]) {
        const zz = (k * D2) / 2;
        for (let i = 0; i < N; i++)
          for (const s of [-1, 1]) {
            const [x0, ya] = P(i),
              [x1, yb] = P(i + 1);
            beam('gold', [s * x0, ya + 0.06, zz], [s * x1, yb + 0.06, zz], 0.15, 0.15, 6, G);
            const zi = zz - k * 0.35,
              q = [
                [s * x0, y0, zi],
                [s * x1, y0, zi],
                [s * x1, yb, zi],
                [s * x0, ya, zi],
              ];
            {
              const b = buf('ped'),
                n0 = b.t.length,
                pp = s * k > 0 ? q : [q[1], q[0], q[3], q[2]];
              Q('ped', ...pp, [0, 0, 1, 1], C(0xe2ab3a, 5.2));
              b.t.splice(
                n0,
                8,
                ...pp.flatMap(v => [(Math.abs(v[0]) / (W2 / 2)) * 0.93, 0.05 + ((v[1] - y0) / rise) * 0.86]),
              );
            }
            put(
              'gold',
              LEAFL(),
              [(s * (x0 + x1)) / 2, (ya + yb) / 2 + 0.1, zz],
              [0, 0, -s * 0.5],
              [s * 0.5, 0.75, 0.8],
              G2,
            );
          }
        for (const s of [-1, 1])
          sweep(
            'gold',
            [
              [(s * W2) / 2, P(N)[1], zz],
              [s * (W2 / 2 + 0.5), P(N)[1] + 0.05, zz],
              [s * (W2 / 2 + 0.85), P(N)[1] + 0.5, zz],
              [s * (W2 / 2 + 0.8), P(N)[1] + 1.1, zz],
            ],
            [0.16, 0.15, 0.1, 0.02],
            6,
            G2,
          );
        sweep(
          'gold',
          [
            [0, y0 + rise - 0.1, zz - k * 0.3],
            [0, y0 + rise + 0.5, zz + k * 0.25],
            [0, y0 + rise + 1.1, zz + k * 0.3],
            [0, y0 + rise + 1.7, zz + k * 0.05],
            [0, y0 + rise + 2.4, zz + k * 0.35],
          ],
          [0.2, 0.17, 0.13, 0.09, 0.01],
          6,
          G2,
        );
      }
      box('gold', 0, 0, 0, 0, 0, 0, G, '');
      bx('gold', 0, y0 + rise - 0.06, 0, 0.26, 0.3, D2, G, 'LRT');
    };
    const yb = b + h + 0.1;
    tier(w + 3.4, d + 3, yb, w * 0.32, 0.5);
    tier(w * 0.74, d * 0.8 + 1, yb + w * 0.16, w * 0.36, 0.4);
    tier(w * 0.5, d * 0.58, yb + w * 0.33, w * 0.36, 0.3);
    if (o.spire) {
      const y = yb + w * 0.69;
      stack(
        'gold',
        0,
        0,
        [
          [y - 1.6, 1.5, 1.5],
          [y, 1.4, 1.4],
          [y + 0.2, 1.9, 1.9],
          [y + 0.5, 1.2, 1.2],
          [y + 1.3, 1.1, 1.1],
          [y + 1.5, 1.5, 1.5],
          [y + 1.7, 0.8, 0.8],
        ],
        G,
      );
      lathe(
        'gold',
        [
          [0.8, 0],
          [0.9, 0.3],
          [0.5, 0.9],
          [0.6, 1.1],
          [0.3, 1.8],
          [0.36, 2],
          [0.12, 3],
          [0.02, 5.4],
        ],
        0,
        y + 1.7,
        0,
        12,
        G2,
      );
    }
    cobb(0, 0, w + 1.5, d + 1.5);
  }
  const G3 = () => C(0xb97f22);

  // ================================================================ -2550 left: balustraded yard with a blue-roofed hall
  function balustrade(x0, x1, z) {
    const n = Math.max(1, Math.round((x1 - x0) / 4.6)),
      w = (x1 - x0) / n,
      WT = C(0xeceae4);
    for (let i = 0; i <= n; i++) {
      const x = x0 + i * w;
      box('paint', x, 0, z, 0.5, 1.75, 0.5, WT);
      stack(
        'paint',
        x,
        z,
        [
          [1.75, 0.34, 0.34],
          [1.87, 0.34, 0.34],
          [2.05, 0.06, 0.06],
        ],
        WT,
      );
      if (i === n) break;
      box('paint', x + w / 2, 0, z, w - 0.5, 0.62, 0.26, C(0xd9d6cf), 'FBT');
      for (const y of [0.62, 1.36]) box('paint', x + w / 2, y, z, w - 0.5, 0.09, 0.14, WT, 'FBTU');
      const m = Math.floor((w - 0.6) / 0.24);
      for (let j = 0; j < m; j++) {
        const q = x + 0.36 + (j * (w - 0.72)) / (m - 1);
        box('paint', q, 0.7, z, 0.1, 0.92, 0.06, WT, 'FBLR');
        quad(
          'paint',
          [q - 0.05, 1.62, z + 0.03],
          [q + 0.05, 1.62, z + 0.03],
          [q, 1.72, z],
          [q, 1.72, z],
          [0, 0, 0.1, 0.1],
          WT,
        );
      }
    }
    cobb((x0 + x1) / 2, z, x1 - x0 + 0.5, 0.5);
  }
  function festoon(x0, x1, y, z) {
    const n = Math.round((x1 - x0) / 5);
    for (let i = 0; i < n; i++) {
      const p = x0 + (i * (x1 - x0)) / n,
        q = x0 + ((i + 1) * (x1 - x0)) / n;
      Q('sg3', [p, y - 1.05, z + 0.05], [q, y - 1.05, z + 0.05], [q, y, z], [p, y, z], U3.fest, WH);
      Q(
        'sg3',
        [q, y - 1.05, z + 0.04],
        [p, y - 1.05, z + 0.04],
        [p, y, z - 0.01],
        [q, y, z - 0.01],
        U3.fest,
        C(0xffffff, 0.7),
      );
    }
  }
  function blueHall(w, d) {
    const h = 3.7,
      Wc = C(0xcfd9df);
    box('paint', 0, 0, 0, w + 2, 0.4, d + 2, C(0xb7b2a6));
    wall('paint', -w / 2, w / 2, 0.4, h, d / 2, 0, Wc);
    a.back('paint', -w / 2, w / 2, 0.4, h, -d / 2, 0, Wc);
    for (const k of [-1, 1]) {
      a.side('paint', (k * w) / 2, -d / 2, d / 2, 0.4, h, k, 0, Wc);
      quad(
        'paint',
        ...(k > 0
          ? [
              [w / 2, h, d / 2],
              [w / 2, h, -d / 2],
            ]
          : [
              [-w / 2, h, -d / 2],
              [-w / 2, h, d / 2],
            ]),
        [(k * w) / 2, h + 1.6, 0],
        [(k * w) / 2, h + 1.6, 0],
        [0, 0, 1, 1],
        Wc,
      );
    }
    const n = 5;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      if (i === 2) {
        box('paint', x, 0.4, d / 2 + 0.03, 1.7, 2.4, 0.08, C(0x35586e));
      } else {
        box('paint', x, 1.3, d / 2 + 0.02, 2.4, 1.6, 0.1, C(0xf4f5f3));
        Q(
          'glass',
          [x - 1.1, 1.38, d / 2 + 0.08],
          [x + 1.1, 1.38, d / 2 + 0.08],
          [x + 1.1, 2.8, d / 2 + 0.08],
          [x - 1.1, 2.8, d / 2 + 0.08],
          [0, 0, 1, 1],
          C(0x33424c),
        );
        for (const q of [-0.37, 0.37]) box('paint', x + q, 1.38, d / 2 + 0.1, 0.06, 1.42, 0.04, C(0xf4f5f3), 'FLR');
      }
    }
    for (const z of [-1.6, 0.4]) box('paint', w / 2 + 0.3, 2.7, z, 0.4, 0.6, 0.9, C(0xe9ebeb), 'FBLRTU');
    a.gable(w + 1.8, d + 2.4, h, 0.42, C(0x3aa0e0));
    for (let i = 0; i <= n; i++) {
      const x = -w / 2 + (i * w) / n;
      box('paint', x, 0.4, d / 2 + 0.95, 0.16, h - 0.4, 0.16, C(0xf0f1ee), 'FBLR');
    }
    cobb(0, 0, w + 2, d + 2);
  }

  // ================================================================ -3700 left: small shops, stone gate shop
  function gateShop() {
    // green and yellow front between two old laterite pillars, 13 m
    const br = [0x8d7a68, 0x9a8672, 0x7f6d5d, 0xa08f7c],
      pil = (x, w, h) => {
        for (let j = 0; j * 0.28 < h; j++)
          for (const k of [0, 1]) {
            const o = j & 1 ? 0.12 : -0.12,
              c = C(pick(br), 0.85 + R() * 0.3);
            box(
              'paint',
              x + (k ? w / 4 + o / 2 : -w / 4 + o / 2),
              j * 0.28,
              0.1 + (R() - 0.5) * 0.03,
              w / 2 - o * (k ? 1 : -1) - 0.02,
              0.265,
              w * 0.8,
              c,
            );
          }
        cobb(x, 0.1, w, w * 0.8);
      };
    pil(-6.6, 1.5, 4.8);
    pil(5.9, 1.25, 4.3);
    wall('fac', -5.6, 0, 0, 3, -1.2, U.gCafe, WH);
    wall('fac', 0, 5.2, 0, 3, -1.2, U.gStore, WH);
    box('paint', -0.2, 2.95, -4, 11, 0.2, 8, C(0x4f8f2a));
    sg('gym', -5.4, 5, 3.1, 5.2, 0.32);
    box('paint', -0.2, 3.05, 0.15, 10.6, 2.2, 0.3, C(0x2f8f22), 'LRTUB');
    for (let i = 0; i < 7; i++) {
      const x = -5.3 + i * 1.72;
      box('paint', x + 0.43, 2.62, 1.3, 0.85, 0.4, 0.05, C(0xf0d020));
      box('paint', x + 1.28, 2.62, 1.3, 0.85, 0.4, 0.05, C(0x3f9a26));
    }
    a.sheet(-5.5, 5.1, 3.1, 0.3, 3, 1.3, C(0xf0d020));
    for (const x of [-5.4, 0, 5]) box('paint', x, 0, 1.25, 0.1, 2.7, 0.1, C(0x3f9a26), 'FBLR');
    a.box('fac', -0.2, 0, -5, 10.8, 3.1, 7.6, C(0xe9e2cc), 'BLR', U.sPlain);
    cobb(-0.2, -5, 11, 8);
    for (const x of [-3, 2.4]) {
      a.table(x, 3);
      a.umbrella(x + 1, 3.2, 1.3, 2.2);
    }
    a.scooter(4.4, 3.6, 0.3);
    a.scooter(5.1, 3.7, 0.25);
  }
  function sheds(len) {
    // tight run of awning shops with pots, crates and an umbrella
    const n = Math.round(len / 4.6),
      w = len / n;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (i + 0.5) * w,
        h = rr(2.9, 3.5),
        c = C(pick([0x7f93a8, 0xb0b5b5, 0x9d4a38, 0xd9c48a, 0x5f7f9a]));
      wall(
        'fac',
        x - w / 2,
        x + w / 2,
        0,
        h,
        -1.4,
        U[pick(['gStore', 'gHalf', 'gTools', 'gStore', 'gCafe'])],
        WH,
        C(0xffffff, 0.7),
      );
      a.sheet(x - w / 2, x + w / 2, h + 1.6, -6, h, 0.2, c);
      a.back('metal', x - w / 2, x + w / 2, 0, h + 1.6, -6, 0, C(0xb0b5b5));
      a.awning(
        x - w / 2 + 0.05,
        x + w / 2 - 0.05,
        h - 0.1,
        rr(2, 2.8),
        C(pick([0xe9dc9a, 0xd8382c, 0x2f6fa8, 0xf0e4b0, 0xdcdcd6])),
        R() < 0.6,
      );
      if (R() < 0.8) a.shopSign(x - w / 2 + 0.1, x + w / 2 - 0.1, h + 0.02, 0.85, (R() * 24) | 0, 0.3);
      a.crates(x - 1, 1.2);
      if (R() < 0.6) a.crates(x + 1, 1.3);
      if (R() < 0.6) a.stall(x, 3.4);
      else a.table(x, 3);
      if (R() < 0.5) {
        cyl(x + 1.6, 0, 3.8, 0.3, 0.38, 0.42, 9, C(0xa85a36));
        tree(x + 1.6, 3.8, 0.2, 2);
      }
      if (R() < 0.5) a.scooter(x - 1.5, 4.3, rr(-0.3, 0.3));
    }
    cobb(0, -3, len, 6);
    a.side('metal', -len / 2, -6, 0.1, 0, 3.4, -1, 0, C(0xa5acaf));
    a.side('metal', len / 2, -6, 0.1, 0, 3.4, 1, 0, C(0xa5acaf));
  }

  window.S3T?.push(['content funcs', performance.now()]);
  // ================================================================ lay everything out
  const reserved = [];
  const keep = r => {
    const F = a.getF();
    reserved.push([F.x, F.z, r]);
  };
  const W37 = SB.nearest(NB.at(s37).x, NB.at(s37).z).s,
    W31 = SB.nearest(NB.at(s31).x, NB.at(s31).z).s,
    W25 = SB.nearest(NB.at(s25).x, NB.at(s25).z).s;
  const pE = (s25 + 38) % 38,
    stE = [-3905, -3560, -3395, -3215, -2905, -2700].map(n => pE + 19 + Math.round((sN(NB, n) - pE - 19) / 38) * 38),
    stW = [-3830, -3480, -3290, -2960, -2790, -2640].map(n => sN(SB, n)),
    sw = 6;
  const gS = s25 + 19,
    gateLen = [s25 - 22, sEnd - 1];
  const fxE = [
    { s: s37 - 2.5, len: 30, set: 8.4, fn: restaurant },
    { s: s31 + 24.7, len: 38, set: 9.6, fn: wholesale },
    { s: s31 - 7, len: 23, set: 13, fn: office },
    { s: (gateLen[0] + sEnd) / 2, len: sEnd - gateLen[0] },
    ...stE.map(s => ({ s, len: sw + 1.5, set: 0, fn: () => 0 })),
  ];
  // SB runs south: larger s is further south, and +x in a front frame is north
  const fxW = [
    { s: W37 + 6, len: 30, set: 7, fn: () => sheds(28) },
    { s: W37 - 23, len: 15, set: 9.5, fn: gateShop },
    {
      s: W37 - 43,
      len: 22,
      set: 11,
      fn: () =>
        a.block(20, 13, 3, {
          wall: 0xf4e9e4,
          trim: 0xffffff,
          acc: 0xb5563c,
          cell: 'bApt',
          ground: 'gHalf',
          balc: 1,
          rail: 'rBalus',
          pitched: 1,
        }),
    },
    { s: W25 - 12, len: 84 },
    ...stW.map(s => ({ s, len: sw + 1.5, set: 0, fn: () => 0 })),
  ];
  a.row(NB, 2, sEnd - 1, { mix: [0.05, 0.13, 0.24, 0.97], fixed: fxE, setback: [8.6, 11.5] });
  a.row(SB, 4, SB.length - 1.5, { mix: [0.06, 0.16, 0.32, 0.97], fixed: fxW, setback: [8.6, 11.5] });
  a.powerLine(NB, pE, sEnd - 2, 9.6, { step: 38 });
  a.powerLine(SB, 30, SB.length - 4, 9.6, { step: 40, skip: s => stW.some(q => Math.abs(q - s) < 4.5) });
  for (const s of stE) streetAt(NB, s, sw);
  for (const s of stW) streetAt(SB, s, sw);
  // heavy black cable bundles below the thin wires
  for (const P of [NB])
    for (let s = pE; s + 38 < sEnd - 1; s += 38)
      for (const [dy, dz, sag, r] of [
        [0, 0, 0.8, 0.055],
        [-0.25, 0.1, 1.05, 0.04],
      ]) {
        const A = P.at(s, 9.6 + dz),
          B = P.at(s + 38, 9.6 + dz);
        let o = null;
        a.frame(A.x, A.z, 0, Math.min(7, (s / (sEnd / 8)) | 0));
        for (let i = 0; i <= 6; i++) {
          const t = i / 6,
            p = [(B.x - A.x) * t, 6.75 + dy - sag * 4 * t * (1 - t), (B.z - A.z) * t];
          if (o) beam('paint', o, p, r, r, 4, C(0x17181a));
          o = p;
        }
      }

  window.S3T?.push(['rows done', performance.now()]);
  // restaurant forecourt, planters, umbrella stall and cars
  front(NB, s37 + 14.5, 7.3);
  planter(1, 0.2, 2.4, 1.7, 0.62);
  tree(1, 0.2, 0.95);
  planter(-2.4, 0, 2.6, 2, 0.62);
  tree(-2.4, 0, 1.12);
  bx('paint', 0, 0, 0, 0, 0, 0, WH, '');
  box('paint', -2.6, 0.62, 0.4, 1.2, 0.26, 0.4, C(0xb5b1a8));
  box('paint', 1.5, 0.62, 0.5, 1.1, 0.2, 0.36, C(0xb5b1a8));
  bigUmbrella(2.9, 0.6, 1.45, 2.05, 0x9fd4ea, 0xe6f3f6);
  a.chair(0.1, 1.5, 0.5, C(0xc62a2e));
  a.chair(-0.5, 1.75, -0.4, C(0xc62a2e));
  a.chair(3.6, 0.9, 1.8, C(0xc62a2e));
  cyl(3, 0, -0.3, 0.3, 0.3, 0.5, 10, C(0xd9dfe2));
  a.crates(3.7, -0.4);
  front(NB, s37 + 25, 9.9);
  planter(0, 0, 2.2, 1.6, 0.5);
  tree(0, 0, 0.9);
  front(NB, s37 + 2, 9.7);
  van(-1.2, 0.3, 2.5, 0x3a3330);
  parkCar(-6.6, 0, 0.9, 0x7d8388);
  parkCar(5.4, 0.2, 2.4, 0xd9dcdc);
  for (let i = 0; i < 6; i++) a.scooter(-10 + i * 0.75, -1, 0.3 + R() * 0.2);
  front(NB, s37 - 13, 9.9);
  parkCar(0, 0, 1.2, 0x23282c);
  front(NB, s37 + 13.6, 12.6);
  {
    const f = sub(-2, 0);
    for (const x of [-1.9, 1.9]) box('paint', x, 0, 0, 0.09, 5.4, 0.09, STEEL, 'FBLR');
    wall('sign', -1.9, 1.9, 3.6, 5.3, 0.06, S.s6, WH);
    a.back('paint', -1.9, 1.9, 3.6, 5.3, 0.02, 0, C(0x9a3030));
    a.setF(f);
  }

  // warehouse yard
  along(NB, s31 + 12.4, 8.7);
  sub(0, 0, 0);
  truck(0, 0, Math.PI + 0.1);
  along(NB, s31 + 29, 8.6);
  van(0, 0, Math.PI - 0.06, 0x77756c, 1);
  along(NB, s31 + 38, 8.5);
  pickup(0, 0, Math.PI + 0.05, 0x59666e, 1);
  front(NB, s31 + 7.6, 11.4);
  spiritHouse(0, 0, 1.28);
  front(NB, s31 + 2.6, 11.2);
  clothesLine(-2.7, 2.7, 0);
  tree(-3.6, -1.6, 0.5, 2);
  tree(-2.2, -2, 0.62, 2);
  tree(0.4, -2.3, 0.7, 2);
  tree(2.6, -2, 0.55, 2);
  tree(-3, -2.6, 0.55);
  drain(s31 - 9, s31 + 9, 6.6);
  for (let i = 0; i < 16; i++) {
    front(NB, s31 - 6 + R() * 16, 7.6 + R() * 2.6);
    sub(0, 0, R() * 3);
    box(
      'paint',
      0,
      0.07,
      0,
      0.2 + R() * 0.3,
      0.02,
      0.2 + R() * 0.2,
      C(pick([0xe9e7e0, 0xd9d2c0, 0x9ab0c4, 0xc9b23a])),
      'FBLRT',
    );
  }
  front(NB, s31 + 76, 27 + E0);
  hotel();
  keep(34);
  front(NB, s31 + 64, E0 + 27);
  front(NB, s31 + 10, 40);
  keep(30);

  window.S3T?.push(['to gate', performance.now()]);
  // the gate precinct
  const GO = 28.4;
  {
    front(NB, gS, GO);
    const F0 = a.getF();
    keep(30);
    gate();
    a.setF(F0);
    // apron, inner road, verges with kerbs
    const z1 = GO - E0 - 0.15;
    const AP = C(0xe9ddc6);
    slab('conc', -5.9, 5.9, -80, z1, 0.069, AP, 5);
    for (const s of [-1, 1]) {
      const q = [
        [s * 5.9, 0.069, z1],
        [s * 9.6, 0.069, z1],
        [s * 7.3, 0.069, 12.4],
        [s * 5.9, 0.069, 9],
      ];
      if (s < 0) q.reverse();
      Q('conc', ...q, [0, 0, 0.8, 1.6], AP);
    }
    const KB = C(0xc9bfae),
      edge = (p, q) => {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
          f = sub((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[0] - p[0], q[1] - p[1]));
        box('paint', 0, 0, 0, 0.26, 0.26, l + 0.1, KB, 'FBLRT');
        a.setF(f);
      };
    for (const s of [-1, 1]) {
      const far = s < 0 ? -(sEnd - gS) + 1 : gS - gateLen[0],
        P0 = [s * 5.7, 1.8],
        P1 = [s * 5.9, 8.6],
        P2 = [s * 7.2, 12.4],
        P3 = [s * 9.4, z1 - 4.3],
        P4 = [s < 0 ? far : far, z1 - 4.3];
      edge(P0, P1);
      edge(P1, P2);
      edge(P2, P3);
      edge(P3, P4);
      for (const [p, q] of [
        [P0, P1],
        [P1, P2],
        [P2, P3],
        [P3, P4],
      ]) {
        const A = [p[0], 0.2, p[1]],
          B = [q[0], 0.2, q[1]],
          D = [q[0], 0.2, 1.2],
          E = [p[0], 0.2, 1.2];
        const b = buf('grass'),
          n0 = b.t.length,
          pts = s > 0 ? [A, B, D, E] : [B, A, E, D];
        Q('grass', ...pts, [0, 0, 1, 1], WH);
        b.t.splice(n0, 8, ...pts.flatMap(v => [v[0] / 2.4, v[2] / 2.4]));
      }
      stoneWall(Math.min(s * 11.4, far), Math.max(s * 11.4, far), 0.2);
      const ids = ['fB', 'fU', 'fN', 'fB', 'fU', 'fB', 'fN', 'fY'];
      const n = s < 0 ? 14 : 8;
      for (let i = 0; i < n; i++)
        flagpole(
          s * (8.4 + i * (s < 0 ? 2.35 : 1.35)),
          s < 0 ? 5.6 + Math.min(i, 7) * 0.85 : 4.2 + i * 1.1,
          ids[(i * 3 + (s > 0 ? 1 : 0)) % 8],
          7.6,
        );
      for (let x = 9.4; x < Math.abs(far) - 2; x += 1.5) tree(s * x, 2.2 + R() * 0.5, 0.24 + R() * 0.08, 2);
      if (s < 0)
        for (let x = 27; x < Math.abs(far) - 3; x += 5.6) {
          tree(-x, 6 + R() * 4, 0.62 + R() * 0.25);
          tree(-x - 2, 3, 0.5, 2);
        }
    }
    // inside: planted yard, open pavilion, prayer halls, stupa, trees
    slab('grass', -78, -4.6, -84, -0.6, 0.062, WH, 2.4);
    slab('grass', 4.6, 40, -84, -0.6, 0.062, WH, 2.4);
    for (const [x, z, s, k] of [
      [-3.3, -13, 0.62, 2],
      [-3.4, -18, 0.7, 2],
      [2.9, -15, 0.75, 2],
      [3.4, -20, 0.8, 2],
      [6.5, -9, 0.9, 2],
    ]) {
      if (Math.abs(x) < 4.4) {
        const f = sub(x + Math.sign(x) * 2.4, z);
        cyl(0, 0, 0, 0.6, 0.7, 0.5, 12, C(0x9a978f));
        a.setF(f);
      }
      tree(x + Math.sign(x) * 2.4, z, s, k);
    }
    const at = (x, z, r, fn) => {
      const f = sub(x, z, r);
      fn();
      a.setF(f);
    };
    at(-14, -26, 0.3, () => vihara(9, 11, 4.2, { open: 1, tile: 0xe0a02c, band: 0xa83a22, base: 0.6 }));
    at(-65, -48, 0.08, stupa);
    at(-30, -62, 0, () => vihara(15, 26, 6.4, { spire: 1 }));
    at(23, -40, Math.PI / 2, () => vihara(11, 20, 4.8, { tile: 0xc9682c }));
    at(0, -88, 0, () => vihara(12, 16, 5, { tile: 0xd98a30 }));
    at(-46, -16, Math.PI / 2, () => {
      a.villa(9, 16, 1, 0xb5563c, 0xe9dcc0);
      cobb(0, 0, 9, 16);
    });
    for (const [x, z, s, k] of [
      [-9, -13, 1, 0],
      [-24, -9, 1.15, 0],
      [-34, -28, 1.25, 0],
      [-38, -8, 1, 0],
      [-54, -26, 1.1, 0],
      [-62, -30, 1.2, 0],
      [-16, -42, 1.2, 0],
      [-40, -60, 1.1, 0],
      [12, -14, 1.1, 0],
      [15, -26, 1.2, 0],
      [28, -14, 1.2, 0],
      [33, -26, 1.1, 0],
      [9, -40, 1.05, 0],
      [8.5, -52, 1.25, 0],
      [-9, -60, 1.1, 0],
      [10, -66, 1.2, 0],
      [-12, -76, 1.2, 0],
      [14, -80, 1.2, 0],
      [-7.5, -34, 1.1, 1],
      [7, -30, 1.15, 1],
      [10.5, -33, 0.95, 1],
      [6.6, -58, 1.2, 1],
      [-20, -18, 1, 1],
      [-44, -34, 1.2, 1],
      [18, -20, 1.1, 1],
      [-30, -40, 1.1, 1],
    ])
      tree(x, z, s, k);
    a.setF(F0);
    sub(-30, -45);
    keep(66);
    a.setF(F0);
    sub(12, -45);
    keep(50);
    a.setF(F0);
    parkCar(6.8, -24, 0, 0x8a2f2f);
    parkCar(-6.8, -7.6, 0.1, 0xd9dcdc);
  }
  window.S3T?.push(['gate done', performance.now()]);
  // left side of the gate: balustrade, hall, yard trees
  {
    const w0 = W25 - 52,
      w1 = W25 + 28;
    front(SB, (w0 + w1) / 2 - 6, E0 + 8);
    const F0 = a.getF();
    keep(38);
    balustrade(-36, 32, 0);
    festoon(-31, -6, 1.5, 0.34);
    const f = sub(-4, 0);
    sg('sch', -3.4, 3.4, 0.06, 0.6, 0.28);
    a.setF(F0);
    slab('grass', -38, 34, -48, -0.3, 0.062, C(0xf0e2b4), 2.4);
    slab('conc', -14, 28, -8, -3, 0.07, WH, 4);
    {
      const g = sub(6, -13, 0);
      blueHall(17, 8);
      a.setF(g);
    }
    {
      const g = sub(-24, -26, 0);
      a.block(24, 10, 2, {
        wall: 0xf3e3b4,
        trim: 0xfaf6ea,
        acc: 0x2f6a8f,
        cell: 'bSchool',
        ground: 'bSchool',
        pitched: 1,
      });
      a.setF(g);
    }
    for (const [x, z, s] of [
      [-33, -5, 1],
      [-26, -8, 0.9],
      [-18, -5, 0.8],
      [-9, -20, 1.2],
      [20, -8, 0.9],
      [27, -16, 1.1],
      [16, -26, 1.2],
      [-34, -18, 1.1],
    ])
      tree(x, z, s);
    {
      const g = sub(25, -3);
      beam('paint', [0, 0, 0], [0, 8.5, 0], 0.05, 0.035, 7, C(0xe2e5e7));
      flag(0, 0, 8.4, 1.9, 1.25, 'fN', 0.3);
      a.setF(g);
    }
    a.setF(F0);
    sub(21, 2.2);
    for (const x of [-1, 0.4]) a.scooter(x, 0, 1.4);
    a.umbrella(4, 1, 1.4, 2.3);
    a.cart(4.2, 0.2, 0.1);
    beam('paint', [13, 0.14, 0.6], [13, 1.05, 0.6], 0.3, 0.32, 10, C(0x2f8f4a), true);
  }
  // pavements: dressed at the gate and the restaurant, plain slabs elsewhere, open at side streets
  const paveBetween = (P, s0, s1, cuts, o) => {
    let s = s0;
    for (const c of [...cuts].sort((x, y) => x[0] - y[0])) {
      if (c[1] < s0 || c[0] > s1) continue;
      if (c[0] - s > 3) pave(P, s, c[0], o);
      s = Math.max(s, c[1]);
    }
    if (s1 - s > 3) pave(P, s, s1, o);
  };
  const cE = stE.map(s => [s - sw / 2 - 0.8, s + sw / 2 + 0.8]),
    cW = stW.map(s => [s - sw / 2 - 0.8, s + sw / 2 + 0.8]);
  paveBetween(NB, 1, sEnd - 1, [...cE, [s37 - 18, s37 + 12], [s31 - 22, s31 + 46], [gS - 10, gS + 10]], {
    o1: 9.3,
    kerb: KERB,
  });
  paveBetween(SB, 2, SB.length - 1, [...cW, [W31 - 60, W31 + 40]], { o1: 9.3, kerb: RK });
  {
    // wide pavement in front of the balustrade
    pave(SB, W25 - 48, W25 + 30, { o1: 12.9, kerb: RK, tint: 0xe9ddcf });
  }

  // left at -3100: old van, dusty clutter; crossings and road signs
  along(SB, W31 - 16, 8.8);
  van(0, 0, Math.PI + 0.1, 0xa9a79c);
  along(SB, W31 + 12, 8.7);
  parkCar(0, 0, Math.PI, 0x5c6b74);
  along(SB, W37 - 36, 8.9);
  parkCar(0, 0, Math.PI + 0.1, 0x9aa3a8);
  for (const [P, s, k] of [
    [NB, s37 + 60, 0],
    [NB, s31 - 60, 1],
    [SB, W37 + 48, 1],
    [SB, W31 - 90, 0],
    [NB, s37 - 160, 1],
    [NB, s31 + 130, 0],
  ]) {
    along(P, s, 8);
    parkCar(0, 0, Math.PI, [0x2f5d50, 0x1f4a7a][k], 't');
  }
  const zebra = (P, s) => {
    for (let o = -4.5; o < 4.7; o += 1) {
      const A = P.at(s, o);
      a.frame(A.x, A.z, A.heading, Math.min(7, (NB.nearest(A.x, A.z).s / (sEnd / 8)) | 0));
      flat('paint', -0.27, 0.27, -1.6, 1.6, 0.06, 0, C(0xdedbd0));
    }
    along(P, s - 4, 6.35);
    cyl(0, 0, 0, 0.045, 0.045, 3, 6, STEEL);
    box('paint', 0, 2.3, 0.02, 0.78, 0.78, 0.04, C(0x8a9094), 'BLRTU');
    sg('ped', -0.38, 0.38, 2.31, 3.07, 0.06);
    ccir(0, 0, 0.12);
  };
  for (const n of [-3770, -3010, -2620]) {
    const s = sN(NB, n);
    zebra(NB, s);
    const p = NB.at(s);
    zebra(SB, SB.nearest(p.x, p.z).s);
  }
  a.overhead(NB, s37 - 200, 'dirA', 4.4, 2.2);
  a.overhead(SB, W31 + 150, 'dirB', 4.4, 2.2);
  a.overhead(NB, s31 + 300, 'dirA', 4.4, 2.2);
  a.diamond(NB, s25 + 38, 'wT');
  a.diamond(NB, ops[0][0] - 60, 'wU');
  a.diamond(SB, sN(SB, OPENINGS[1][1]) - 60, 'wU');
  a.diamond(SB, W37 - 120, 'wPed');
  for (const [P, s, id, w, h, y] of [
    [NB, s37 + 95, 'bb2', 9, 4.5, 6.5],
    [SB, W37 - 130, 'bb3', 9, 4.5, 6.5],
    [NB, s31 + 175, 'bb1', 3.6, 4.8, 3.4],
    [SB, W31 - 175, 'bb0', 8, 4.6, 6],
    [NB, s31 - 200, 'bb3', 9, 4.5, 6.6],
    [SB, W37 + 180, 'bb2', 9, 4.5, 6.5],
    [NB, s25 - 60, 'bb0', 3.6, 4.8, 3.4],
    [SB, W25 + 110, 'bb1', 3.6, 4.8, 3.4],
  ])
    a.billboard(P, s, 11.6, id, w, h, y);
  for (const P of [NB, SB])
    for (let s = 40; s < P.length - 20; s += rr(30, 64)) {
      if (
        P === NB
          ? s > gateLen[0] - 4 ||
            Math.abs(s - s37) < 24 ||
            Math.abs(s - s31 - 12) < 40 ||
            stE.some(q => Math.abs(q - s) < 7)
          : Math.abs(s - W25 + 12) < 50 || stW.some(q => Math.abs(q - s) < 7)
      )
        continue;
      along(P, s, rr(10, 10.8));
      const h = rr(2.2, 3.4),
        w = h / 2,
        y = rr(1.8, 3),
        u = S['v' + ((R() * 10) | 0)];
      cyl(0, 0, 0, 0.06, 0.06, y, 6, STEEL, false);
      wall('sign', -w / 2, w / 2, y, y + h, 0.09, u, WH);
      a.back('sign', -w / 2, w / 2, y, y + h, -0.09, u, WH);
      box('paint', 0, y, 0, w, h, 0.17, C(0x9a9d9e), 'LRTU');
      ccir(0, 0, 0.2);
    }

  window.S3T?.push(['front done', performance.now()]);
  // ---- behind the first row: estates of red-roofed row houses, sheds, a few towers
  const tw = (P, s, off, w, d, n, o) => {
    front(P, s, off);
    keep(Math.max(w, d) * 0.75);
    a.block(w, d, n, o);
  };
  tw(SB, SB.nearest(NB.at(s37 + 300).x, NB.at(s37 + 300).z).s, 62, 30, 18, 12, {
    wall: 0xf4f4f0,
    trim: 0xffffff,
    acc: 0xdfe3e4,
    cell: 'bApt',
    ground: 'gShutA',
    balc: 1,
    alt: 1,
  });
  tw(NB, s31 - 230, 120, 26, 18, 14, {
    wall: 0xe9e2d0,
    trim: 0xf6f1e4,
    acc: 0x9d5a3b,
    cell: 'bApt',
    ground: 'uCurtain',
    balc: 1,
  });
  tw(SB, W31 + 260, 130, 32, 18, 16, {
    wall: 0xdfe6ea,
    trim: 0xf4f6f6,
    acc: 0x4d7690,
    cell: 'bOffice',
    ground: 'uCurtain',
  });
  tw(SB, W25 + 230, 100, 24, 18, 11, {
    wall: 0xf3ead2,
    trim: 0xffffff,
    acc: 0xb7432f,
    cell: 'bHotel',
    ground: 'gShutB',
    balc: 1,
    rail: 'rBars',
  });
  const clear = (x, z, r) =>
    NB.nearest(x, z).d > r + 27 &&
    SB.nearest(x, z).d > r + 27 &&
    !reserved.some(o => Math.hypot(o[0] - x, o[1] - z) < r + o[2]);
  const ROOFS = [0xa8402f, 0xb5563c, 0x9c4a35, 0xa34a30];
  for (const P of [NB, SB])
    for (let s = 22; s < P.length - 12; s += 40) {
      const st = (P === NB ? stE : stW).some(q => Math.abs(q - s) < 23);
      for (const off of [50, 82, 116, 152]) {
        if (off > 60 && st && off < 100) continue;
        const p = P.at(s, off),
          r = 19;
        if (!clear(p.x, p.z, off < 60 ? 12 : r)) continue;
        if (st && off < 60) continue;
        front(P, s, off);
        if (-p.z < -3995 || -p.z > -2505) continue;
        const k = R();
        reserved.push([p.x, p.z, 15]);
        if (k < 0.62) {
          const rf = pick(ROOFS),
            c = pick(a.WALLS),
            n = R() < 0.4 ? 3 : 2;
          for (const z of off < 60 ? [0] : [-8, 8]) {
            for (let i = 0; i < 5; i++) {
              const f = sub(-14 + i * 7, z, z < 0 ? Math.PI : 0);
              a.villa(6.9, 10, n, rf, c, true);
              a.setF(f);
            }
            cobb(0, z, 35, 10);
          }
        } else if (k < 0.78) a.warehouse(rr(22, 32), rr(12, 20), rr(5, 7));
        else if (k < 0.95)
          for (let i = 0; i < 4; i++) {
            const f = sub(((i % 2) - 0.5) * 17 + rr(-2, 2), ((i >> 1) - 0.5) * (off < 60 ? 12 : 17), rr(-0.2, 0.2));
            a.house(rr(7, 9), rr(8, 10), 1 + ((R() * 2.4) | 0));
            a.setF(f);
          }
        else
          a.block(22, 13, 4 + ((R() * 4) | 0), {
            wall: pick(a.WALLS),
            trim: 0xf4f1e8,
            acc: pick(a.ACC),
            cell: pick(['bApt', 'bOffice', 'bHotel']),
            ground: 'gShutA',
            balc: R() < 0.6,
          });
      }
    }

  window.S3T?.push(['back done', performance.now()]);
  // ================================================================ meshes of this file
  const grp = a.group,
    far = [];
  const G = (b, extra) => {
    const g = new THREE.BufferGeometry(),
      f = v => new Float32Array(v);
    g.setAttribute('position', new THREE.BufferAttribute(f(b.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(f(b.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(f(b.t), 2));
    g.setAttribute('color', new THREE.BufferAttribute(f(b.c), 3));
    if (extra) g.setAttribute('aF', new THREE.BufferAttribute(f(b.f), 3));
    g.setIndex(b.i);
    g.computeBoundingSphere();
    return g;
  };
  for (const b of own.values()) {
    if (!b.i.length) continue;
    const m = new THREE.Mesh(G(b), M[b.m]);
    m.name = 'seg3_' + b.m;
    m.castShadow = !['pave', 'grass', 'conc'].includes(b.m);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    grp.add(m);
    far.push([m, b.m === 'gold' || b.m === 'ped' || b.m === 'glass' ? 1600 : 650]);
  }
  {
    // cloth
    const b = { p: [], n: [], t: [], c: [], i: [], f: [] };
    for (const [p, w, h, id, r, ch] of flags) {
      const ph = R() * 10,
        k0 = b.p.length / 3,
        u = U3[id],
        nx = 9,
        ny = 4,
        c = Math.cos(r),
        s = Math.sin(r),
        dr = 0.35 + R() * 0.5;
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= ny; j++) {
          const d = (i / nx) * w,
            y = (-j / ny) * h,
            X = d * (1 - dr * 0.32),
            dy = ((-dr * d * d * 0.32) / w) * 1.7;
          b.p.push(p[0] + X * c, p[1] + y + dy, p[2] - X * s);
          b.n.push(s * 0.85, 0.5, c * 0.85);
          b.t.push(u[0] + ((u[2] - u[0]) * i) / nx, u[3] - ((u[3] - u[1]) * j) / ny);
          b.c.push(1, 1, 1);
          b.f.push(d, ph, r);
          if (i && j) {
            const q = k0 + i * (ny + 1) + j;
            b.i.push(q - ny - 2, q - ny - 1, q, q - ny - 2, q, q - 1);
          }
        }
    }
    const m = new THREE.Mesh(G(b, 1), M.flag);
    m.name = 'seg3_flags';
    m.castShadow = true;
    m.matrixAutoUpdate = false;
    m.frustumCulled = false;
    grp.add(m);
  }
  {
    // trees: broadleaf, palm, shrub; trunk and leaves share one instanced geometry each
    const TR2 = L.rng(88),
      mk = () => ({ p: [], n: [], t: [], c: [], i: [] }),
      geoOf = [broad(mk(), TR2), palm(mk(), TR2), bush(mk(), TR2)],
      Mx = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      Y = new THREE.Vector3(0, 1, 0),
      cc = new THREE.Color();
    trees.forEach((list, k) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(G(geoOf[k]), M.leaf, list.length);
      list.forEach(([p, s, r, v], i) => {
        im.setMatrixAt(
          i,
          Mx.compose(
            new THREE.Vector3(p[0], p[1], p[2]),
            q.setFromAxisAngle(Y, r),
            new THREE.Vector3(s, s * (0.92 + v * 0.1), s),
          ),
        );
        im.setColorAt(i, cc.setRGB(v, v * 0.98 + 0.02, v * 0.9));
      });
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      im.name = 'seg3_tree' + k;
      grp.add(im);
    });
    for (const [p, s] of trees[0]) a.colliders.push({ type: 'circle', x: p[0], z: p[2], r: 0.3 * s });
    for (const [p, s] of trees[1]) a.colliders.push({ type: 'circle', x: p[0], z: p[2], r: 0.25 * s });
  }
  {
    // parked cars: one instanced mesh per part and colour
    const by = new Map();
    for (const c of cars) {
      const k = c[3] + c[2];
      if (!by.has(k)) by.set(k, []);
      by.get(k).push(c);
    }
    const src = {};
    const one = new THREE.Vector3(1, 1, 1),
      up = new THREE.Vector3(0, 1, 0);
    const parts = new Map();
    for (const list of by.values()) {
      const [, , col, kind] = list[0],
        g = kind === 'h' ? makeHatchLow(col) : makeTuktukLow(col);
      g.updateMatrixWorld(true);
      let idx = 0;
      g.traverse(o => {
        if (!o.isMesh) return;
        const body = o.material.color && o.material.color.getHex() === new THREE.Color(col).getHex() && !o.material.map,
          key = kind + idx++;
        if (!parts.has(key))
          parts.set(key, {
            geo: o.geometry,
            mat: body ? o.material.clone() : o.material,
            body,
            mw: o.matrixWorld.clone(),
            at: [],
          });
        const P = parts.get(key);
        for (const c of list) P.at.push([c[0], c[1], col]);
      });
    }
    for (const [key, P] of parts) {
      const im = new THREE.InstancedMesh(P.geo, P.mat, P.at.length);
      if (P.body) P.mat.color.set(0xffffff);
      P.at.forEach(([p, r, col], i) => {
        im.setMatrixAt(
          i,
          new THREE.Matrix4()
            .compose(new THREE.Vector3(p[0], 0.03, p[2]), new THREE.Quaternion().setFromAxisAngle(up, r), one)
            .multiply(P.mw),
        );
        if (P.body) im.setColorAt(i, new THREE.Color(col));
      });
      im.castShadow = im.receiveShadow = true;
      im.computeBoundingSphere();
      im.name = 'seg3_car_' + key;
      grp.add(im);
      far.push([im, 420]);
    }
  }
  a.update = (dt, t, p) => {
    M.uT.value = t;
    const c = p.camera ? p.camera.position : p;
    for (const [m, r] of far) {
      const s = m.boundingSphere || m.geometry.boundingSphere,
        dx = s.center.x - c.x,
        dz = s.center.z - c.z,
        q = r + s.radius;
      m.visible = dx * dx + dz * dz < q * q;
    }
  };
}

// ------------------------------------------------------------------ plant geometry
function card(b, c, ux, uy, n, uv, col) {
  const k = b.p.length / 3;
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    b.p.push(c[0] + ux[0] * i + uy[0] * j, c[1] + ux[1] * i + uy[1] * j, c[2] + ux[2] * i + uy[2] * j);
    b.n.push(...n);
    b.t.push(i < 0 ? uv[0] : uv[2], j < 0 ? uv[1] : uv[3]);
    b.c.push(...col);
  }
  b.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
function limb(b, A, B, r0, r1, n, col) {
  const d = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(),
    e = new THREE.Vector3(0.31, 0.1, 0.94).cross(d).normalize(),
    f = d.clone().cross(e),
    k = b.p.length / 3;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * TAU,
      c = Math.cos(t),
      s = Math.sin(t),
      N = [e.x * c + f.x * s, e.y * c + f.y * s, e.z * c + f.z * s];
    for (const [P, r] of [
      [A, r0],
      [B, r1],
    ]) {
      b.p.push(P[0] + N[0] * r, P[1] + N[1] * r, P[2] + N[2] * r);
      b.n.push(...N);
      b.t.push(0.982, 0.95);
      b.c.push(...col);
    }
    if (i < n) {
      const j = k + i * 2;
      b.i.push(j, j + 2, j + 1, j + 1, j + 2, j + 3);
    }
  }
}
function foliage(b, R, c, rad, count, size, dark = 0.5) {
  for (let i = 0; i < count; i++) {
    const u = R() * 2 - 1,
      t = R() * TAU,
      q = Math.sqrt(1 - u * u),
      d = [q * Math.cos(t), u, q * Math.sin(t)],
      k = 0.62 + R() * 0.42;
    if (d[1] < -0.55) d[1] *= 0.5;
    const p = [c[0] + d[0] * rad[0] * k, c[1] + d[1] * rad[1] * k, c[2] + d[2] * rad[2] * k],
      s = size * (0.75 + R() * 0.5),
      a = R() * TAU,
      up = new THREE.Vector3(d[0], d[1] + 0.35, d[2]).normalize(),
      e = new THREE.Vector3(Math.cos(a), R() - 0.5, Math.sin(a)).cross(up).normalize(),
      f = up
        .clone()
        .multiplyScalar(0.45 + R() * 0.3)
        .add(e.clone().cross(up).multiplyScalar(0.8))
        .normalize(),
      l = (dark + (1 - dark) * (0.5 + 0.5 * d[1])) * (0.65 + 0.5 * (k - 0.5)) * (0.85 + R() * 0.3) * 1.25;
    card(
      b,
      p,
      [e.x * s, e.y * s, e.z * s],
      [f.x * s, f.y * s, f.z * s],
      [up.x, up.y, up.z],
      [0.004, 0.008, 0.496, 0.992],
      [l * 1.02, l, l * 0.85],
    );
  }
}
const BK2 = [0.8, 0.74, 0.7];
function broad(b, R) {
  limb(b, [0, 0, 0], [0.1, 2.4, 0.05], 0.24, 0.17, 8, BK2);
  const tips = [
    [1.6, 4.5, 0.4],
    [-1.5, 4.7, 0.7],
    [0.3, 5.6, -1.2],
    [-0.4, 4.3, -1.7],
    [0.6, 4.9, 1.7],
    [0, 6.4, 0.2],
  ];
  for (const t of tips) {
    const m = [t[0] * 0.45 + 0.05, 2.4 + (t[1] - 2.4) * 0.55, t[2] * 0.45];
    limb(b, [0.1, 2.3, 0.05], m, 0.13, 0.08, 6, BK2);
    limb(b, m, t, 0.08, 0.03, 5, BK2);
    foliage(b, R, t, [1.75, 1.35, 1.75], 52, 0.72);
  }
  foliage(b, R, [0, 5, 0], [2.2, 1.9, 2.2], 60, 0.8, 0.35);
  return b;
}
function palm(b, R) {
  let p = [0, 0, 0];
  for (let i = 1; i <= 7; i++) {
    const q = [0.05 * i * i * 0.22, i * 1.15, 0.02 * i];
    limb(b, p, q, 0.2 - i * 0.012, 0.188 - i * 0.012, 8, [1.1, 1.05, 1]);
    p = q;
  }
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      e = 0.95 - i * 0.11,
      L2 = 3.3;
    let q = p.slice(),
      t = e;
    for (let k = 0; k < 6; k++) {
      const s = L2 / 6,
        n = [q[0] + Math.cos(a) * Math.cos(t) * s, q[1] + Math.sin(t) * s, q[2] + Math.sin(a) * Math.cos(t) * s],
        w = 0.62,
        u0 = 0.505 + k * 0.082,
        u1 = u0 + 0.082,
        sx = [-Math.sin(a) * w, -0.22, Math.cos(a) * w],
        K = b.p.length / 3,
        l = 0.75 + R() * 0.3;
      for (const [P, u] of [
        [q, u0],
        [n, u1],
      ])
        for (const j of [-1, 0, 1]) {
          b.p.push(P[0] + sx[0] * j, P[1] + (j ? sx[1] : 0), P[2] + sx[2] * j);
          b.n.push(-Math.cos(a) * Math.sin(t) * 0.5, 1, -Math.sin(a) * Math.sin(t) * 0.5);
          b.t.push(u, 0.5 + j * 0.48);
          b.c.push(l, l, l * 0.9);
        }
      for (const j of [0, 1]) b.i.push(K + j, K + j + 1, K + j + 4, K + j, K + j + 4, K + j + 3);
      q = n;
      t -= 0.3;
    }
  }
  return b;
}
function bush(b, R) {
  for (let i = 0; i < 5; i++)
    limb(b, [0, 0, 0], [Math.cos(i * 1.3) * 0.5, 1.1, Math.sin(i * 1.3) * 0.5], 0.04, 0.02, 4, BK2);
  foliage(b, R, [0, 1.15, 0], [1.05, 1, 1.05], 60, 0.55, 0.45);
  return b;
}
