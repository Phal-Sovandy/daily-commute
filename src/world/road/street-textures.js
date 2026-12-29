// Painted atlases for the street kit (roadside.js): facades and shop interiors, signs, metal sheet. All artwork is drawn here.
import * as THREE from 'three';
const TAU = Math.PI * 2,
  K = "'Kantumruy Pro'",
  MO = "'Moul'",
  BA = "'Battambang'";
const mk = (w, h, read) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.ctx = c.getContext('2d', read ? { willReadFrequently: true } : undefined);
  return c;
};
export function tex(cv, srgb, repeat, aniso = 8) {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// ---- organic noise: a tileable field and the stains, rust and peeled patches cut from it
function field(S, seed, oct) {
  const out = new Float32Array(S * S),
    I = new Uint16Array(S),
    J = new Uint16Array(S),
    F = new Float32Array(S),
    row = new Float32Array(256);
  let s = seed;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
  for (const [nx, ny, amp] of oct) {
    const L = new Float32Array(nx * ny);
    for (let i = 0; i < L.length; i++) L[i] = rnd();
    for (let x = 0; x < S; x++) {
      const u = (x * nx) / S,
        i = u | 0,
        g = u - i;
      I[x] = i;
      J[x] = (i + 1) % nx;
      F[x] = g * g * (3 - 2 * g);
    }
    for (let y = 0; y < S; y++) {
      const v = (y * ny) / S,
        j = v | 0,
        f = v - j,
        fy = f * f * (3 - 2 * f),
        a = j * nx,
        b = ((j + 1) % ny) * nx;
      for (let i = 0; i < nx; i++) row[i] = (L[a + i] + (L[b + i] - L[a + i]) * fy - 0.5) * amp;
      for (let x = 0, o = y * S; x < S; x++, o++) {
        const p = row[I[x]];
        out[o] += p + (row[J[x]] - p) * F[x];
      }
    }
  }
  return out;
}
const cut = (f, S, lo, hi, [r, g, b], a, vary = 0) => {
  const c = mk(S, S),
    im = c.ctx.createImageData(S, S),
    d = im.data;
  for (let i = 0; i < f.length; i++) {
    let t = (f[i] - lo) / (hi - lo);
    if (t <= 0) continue;
    if (t > 1) t = 1;
    const k = 1 + f[(i * 7 + 131) & 262143] * vary;
    d[i * 4] = r * k;
    d[i * 4 + 1] = g * k;
    d[i * 4 + 2] = b * k;
    d[i * 4 + 3] = t * a * 255;
  }
  c.ctx.putImageData(im, 0, 0);
  return c;
};
let N; // shared by all atlases
const noise = () =>
  (N ??= (() => {
    const S = 512,
      a = field(S, 71, [
        [4, 4, 1],
        [9, 9, 0.7],
        [20, 20, 0.5],
        [48, 48, 0.35],
        [128, 128, 0.3],
      ]),
      b = field(S, 193, [
        [11, 2, 0.9],
        [30, 2, 0.8],
        [80, 3, 0.6],
        [190, 6, 0.35],
        [6, 5, 0.5],
      ]),
      c = field(S, 407, [
        [5, 5, 0.8],
        [14, 14, 0.7],
        [40, 40, 0.6],
        [110, 110, 0.6],
      ]);
    return {
      S,
      dirt: cut(a, S, -0.1, 0.9, [74, 64, 50], 0.55),
      mould: cut(a, S, 0.32, 0.62, [38, 42, 36], 0.7, 0.3),
      streak: cut(b, S, 0.12, 0.95, [52, 48, 40], 0.85),
      rust: cut(c, S, 0.34, 0.52, [128, 66, 32], 0.95, 0.9),
      rustS: cut(b, S, 0.55, 1, [122, 66, 34], 0.8),
      peel: cut(c, S, 0.5, 0.54, [168, 160, 148], 1, 0.5),
      peelE: cut(c, S, 0.47, 0.52, [60, 54, 46], 0.6),
      fade: cut(a, S, -0.2, 0.8, [255, 252, 240], 0.45),
      moss: cut(a, S, 0.4, 0.8, [70, 84, 44], 0.6, 0.4),
    };
  })());
// guillotine packing: what is left beside and below a cell is used by the next smaller ones
function packer(W, H) {
  const free = [];
  let cy = 0;
  return (w, hh) => {
    let i = free.findIndex(f => f[2] >= w && f[3] >= hh),
      f;
    if (i >= 0) f = free.splice(i, 1)[0];
    else {
      if (cy + hh > H) return null;
      f = [0, cy, W, hh];
      cy += hh;
    }
    if (f[2] > w) free.push([f[0] + w, f[1], f[2] - w, f[3]]);
    if (f[3] > hh) free.unshift([f[0], f[1] + hh, w, f[3] - hh]);
    return f;
  };
}
// product-like pictures used on signs, posters and crates; drawn in a unit circle around 0,0
export function picture(g, k, x, y, s, R) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineCap = g.lineJoin = 'round';
  const f = c => (g.fillStyle = c),
    el = (x, y, a, b, c, rot = 0) => {
      f(c);
      g.beginPath();
      g.ellipse(x, y, a, b, rot, 0, TAU);
      g.fill();
    },
    re = (x, y, w, h, c, r = 0) => {
      f(c);
      g.beginPath();
      g.roundRect(x, y, w, h, r);
      g.fill();
    },
    ln = (c, w, ...p) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      g.stroke();
    },
    po = (c, ...p) => {
      f(c);
      g.beginPath();
      p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      g.fill();
    },
    gr = (x0, x1, ...c) => {
      const q = g.createLinearGradient(x0, 0, x1, 0);
      c.forEach((v, i) => q.addColorStop(i / (c.length - 1), v));
      return q;
    },
    ring = (x, y, r, w, c) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.stroke();
    };
  const bottle = (x, y, w, h, c, cap, lab) => {
    re(x - w * 0.18, y - h, w * 0.36, h * 0.2, cap, w * 0.06);
    f(c);
    g.beginPath();
    g.moveTo(x - w * 0.16, y - h * 0.84);
    g.quadraticCurveTo(x - w * 0.5, y - h * 0.7, x - w * 0.5, y - h * 0.55);
    g.lineTo(x - w * 0.5, y);
    g.lineTo(x + w * 0.5, y);
    g.lineTo(x + w * 0.5, y - h * 0.55);
    g.quadraticCurveTo(x + w * 0.5, y - h * 0.7, x + w * 0.16, y - h * 0.84);
    g.fill();
    re(x - w * 0.5, y - h * 0.46, w, h * 0.26, lab);
    re(x - w * 0.36, y - h * 0.62, w * 0.12, h * 0.56, 'rgba(255,255,255,.5)', w * 0.05);
  };
  if (k === 'coffee') {
    el(0, 0.72, 0.8, 0.16, 'rgba(0,0,0,.25)');
    el(0, 0.66, 0.72, 0.15, '#f7f3ec');
    g.lineWidth = 0.13;
    g.strokeStyle = '#eee6da';
    g.beginPath();
    g.arc(0.55, 0.12, 0.24, -1.4, 1.6);
    g.stroke();
    f(gr(-0.6, 0.6, '#cfc6b8', '#ffffff', '#e4dccf'));
    g.beginPath();
    g.moveTo(-0.6, -0.2);
    g.bezierCurveTo(-0.58, 0.5, -0.3, 0.66, 0, 0.66);
    g.bezierCurveTo(0.3, 0.66, 0.58, 0.5, 0.6, -0.2);
    g.fill();
    el(0, -0.2, 0.6, 0.17, '#fff');
    el(0, -0.18, 0.53, 0.13, '#5b341b');
    el(-0.08, -0.19, 0.3, 0.07, '#c99a66');
    for (const a of [-0.2, 0.05, 0.28]) {
      g.strokeStyle = 'rgba(255,255,255,.6)';
      g.lineWidth = 0.05;
      g.beginPath();
      g.moveTo(a, -0.42);
      g.bezierCurveTo(a + 0.16, -0.58, a - 0.14, -0.7, a + 0.04, -0.92);
      g.stroke();
    }
  } else if (k === 'iced') {
    bottle(0.45, 0.8, 0.34, 1.2, '#7a4a22', '#eee', '#f4e6c8');
    f(gr(-0.5, 0.1, '#9c6534', '#d9a56c', '#8d5a2e'));
    g.beginPath();
    g.moveTo(-0.55, -0.5);
    g.lineTo(0.12, -0.5);
    g.lineTo(0.02, 0.8);
    g.lineTo(-0.45, 0.8);
    g.fill();
    el(-0.21, -0.5, 0.34, 0.09, '#f6efe2');
    for (let i = 0; i < 5; i++)
      re(-0.42 + (i % 3) * 0.15, -0.36 + (i >> 1) * 0.22, 0.14, 0.14, 'rgba(255,255,255,.35)', 0.03);
    ln('#2f8a5b', 0.06, [-0.1, -0.5], [0.06, -0.98]);
  } else if (k === 'phone') {
    for (const [a, x, c] of [
      [-0.2, -0.32, '#1f2a36'],
      [0.12, 0.3, '#d9dde2'],
    ]) {
      g.save();
      g.translate(x, 0.02);
      g.rotate(a);
      re(-0.33, -0.82, 0.66, 1.62, c, 0.1);
      const q = g.createLinearGradient(-0.3, -0.7, 0.3, 0.7);
      q.addColorStop(0, '#36b7e8');
      q.addColorStop(0.5, '#7a59d8');
      q.addColorStop(1, '#f08a4c');
      re(-0.29, -0.74, 0.58, 1.46, q, 0.05);
      for (let i = 0; i < 12; i++)
        re(
          -0.22 + (i % 4) * 0.125,
          -0.2 + ((i / 4) | 0) * 0.2,
          0.09,
          0.12,
          ['#fff', '#ffd84a', '#66e0a0', '#ff7a7a'][i % 4],
          0.03,
        );
      g.restore();
    }
  } else if (k === 'tyre') {
    ring(0, 0, 0.68, 0.44, '#1b1c1e');
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU;
      ln(
        '#3a3c40',
        0.05,
        [Math.cos(a) * 0.78, Math.sin(a) * 0.78],
        [Math.cos(a + 0.06) * 0.9, Math.sin(a + 0.06) * 0.9],
      );
    }
    el(0, 0, 0.46, 0.46, '#8c9298');
    el(0, 0, 0.4, 0.4, '#c9ced3');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      po(
        '#4a4f55',
        [Math.cos(a - 0.2) * 0.36, Math.sin(a - 0.2) * 0.36],
        [Math.cos(a + 0.2) * 0.36, Math.sin(a + 0.2) * 0.36],
        [Math.cos(a) * 0.12, Math.sin(a) * 0.12],
      );
    }
    el(0, 0, 0.09, 0.09, '#5b6066');
  } else if (k === 'oil') {
    for (const [x, c, s2] of [
      [-0.38, '#d42a24', 1],
      [0.36, '#e7b41f', 0.86],
    ]) {
      re(x - 0.32 * s2, 0.8 - 1.25 * s2, 0.64 * s2, 1.25 * s2, gr(x - 0.3, x + 0.3, c, '#fff', c, '#222'), 0.08);
      re(x - 0.32 * s2, 0.8 - 1.25 * s2, 0.64 * s2, 1.25 * s2, c, 0.08);
      re(x - 0.26 * s2, 0.8 - 0.85 * s2, 0.52 * s2, 0.5 * s2, '#fff', 0.04);
      re(x - 0.26 * s2, 0.8 - 0.6 * s2, 0.52 * s2, 0.12 * s2, '#1d2a40');
      re(x - 0.22 * s2, 0.8 - 1.5 * s2, 0.2 * s2, 0.26 * s2, '#20242a', 0.04);
      re(x - 0.26 * s2, 0.8 - 1.2 * s2, 0.08 * s2, 1.1 * s2, 'rgba(255,255,255,.35)', 0.03);
    }
  } else if (k === 'eye') {
    for (const x of [-0.44, 0.44]) {
      el(x, 0.05, 0.34, 0.3, 'rgba(190,225,240,.75)');
      g.strokeStyle = '#16181c';
      g.lineWidth = 0.11;
      g.beginPath();
      g.ellipse(x, 0.05, 0.36, 0.32, 0, 0, TAU);
      g.stroke();
      ln('rgba(255,255,255,.9)', 0.05, [x - 0.16, 0.1], [x + 0.06, -0.12]);
    }
    ln('#16181c', 0.1, [-0.1, 0], [0, -0.05], [0.1, 0]);
    ln('#16181c', 0.1, [-0.8, -0.02], [-0.96, -0.2]);
    ln('#16181c', 0.1, [0.8, -0.02], [0.96, -0.2]);
  } else if (k === 'pills') {
    re(-0.24, -0.8, 0.48, 1.6, '#fff', 0.05);
    re(-0.8, -0.24, 1.6, 0.48, '#fff', 0.05);
    re(-0.17, -0.73, 0.34, 1.46, '#12a05a', 0.03);
    re(-0.73, -0.17, 1.46, 0.34, '#12a05a', 0.03);
    g.save();
    g.translate(0.5, 0.56);
    g.rotate(-0.6);
    re(-0.36, -0.13, 0.36, 0.26, '#e0412f', 0.13);
    re(0, -0.13, 0.36, 0.26, '#fff3d0', 0.13);
    g.restore();
  } else if (k === 'bowl') {
    el(0, 0.74, 0.76, 0.14, 'rgba(0,0,0,.25)');
    f(gr(-0.8, 0.8, '#c9d4dc', '#fff', '#b9c6d0'));
    g.beginPath();
    g.moveTo(-0.84, -0.05);
    g.bezierCurveTo(-0.7, 0.6, -0.4, 0.72, 0, 0.72);
    g.bezierCurveTo(0.4, 0.72, 0.7, 0.6, 0.84, -0.05);
    g.fill();
    ln('#2d5fa8', 0.06, [-0.7, 0.3], [0.7, 0.3]);
    el(0, -0.05, 0.84, 0.25, '#f4f6f7');
    el(0, -0.05, 0.74, 0.2, '#c98238');
    g.strokeStyle = '#f6e3b0';
    g.lineWidth = 0.05;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(-0.4 + i * 0.1, -0.02, 0.16, 0.2 + i, 2.6 + i);
      g.stroke();
    }
    for (const [x, y, c] of [
      [-0.3, -0.08, '#a34a35'],
      [0.05, -0.14, '#b9583f'],
      [0.32, -0.04, '#eee4cf'],
    ])
      el(x, y, 0.18, 0.075, c, 0.3);
    for (let i = 0; i < 10; i++) el(-0.4 + R() * 0.8, -0.16 + R() * 0.2, 0.04, 0.025, '#4f9a3a', R() * 3);
    ln('#8a4b22', 0.05, [0.2, -0.2], [0.86, -0.86]);
    ln('#8a4b22', 0.05, [0.32, -0.16], [0.96, -0.76]);
  } else if (k === 'grill') {
    el(0, 0.3, 0.88, 0.4, '#f7f5ef');
    el(0, 0.27, 0.72, 0.3, '#e9e5da');
    el(-0.3, 0.16, 0.34, 0.2, '#fdfcf6');
    for (let i = 0; i < 40; i++)
      el(-0.3 + (R() - 0.5) * 0.56, 0.13 + (R() - 0.5) * 0.28, 0.03, 0.015, '#e4decd', R() * 3);
    g.save();
    g.translate(0.26, 0.2);
    g.rotate(-0.12);
    for (let i = 0; i < 5; i++) {
      re(-0.3 + i * 0.13, -0.2, 0.12, 0.42, '#a4532a', 0.04);
      re(-0.28 + i * 0.13, -0.16, 0.03, 0.34, '#d98b4c', 0.02);
      re(-0.3 + i * 0.13, 0.04, 0.12, 0.03, '#5a2814');
    }
    g.restore();
    el(-0.05, 0.42, 0.1, 0.06, '#7fb04a');
    el(0.08, 0.45, 0.1, 0.05, '#d84532');
    el(-0.5, -0.4, 0.28, 0.12, '#fff');
    el(-0.5, -0.42, 0.23, 0.09, '#b5651f');
  } else if (k === 'rice') {
    for (const [x, s2, c] of [
      [-0.4, 0.9, '#f2ead2'],
      [0.36, 1, '#fbf6e8'],
    ]) {
      f(gr(x - 0.4, x + 0.4, '#cbbf9c', c, '#d8cca8'));
      g.beginPath();
      g.moveTo(x - 0.36, 0.8);
      g.bezierCurveTo(x - 0.48, 0.2, x - 0.36, -0.3, x - 0.26, -0.62 * s2);
      g.lineTo(x + 0.26, -0.62 * s2);
      g.bezierCurveTo(x + 0.36, -0.3, x + 0.48, 0.2, x + 0.36, 0.8);
      g.fill();
      po(c, [x - 0.26, -0.6 * s2], [x - 0.3, -0.8 * s2], [x + 0.3, -0.8 * s2], [x + 0.26, -0.6 * s2]);
      el(x, 0.1, 0.24, 0.28, '#2f8a3f');
      el(x, 0.1, 0.17, 0.2, '#ffe27a');
    }
  } else if (k === 'tools') {
    g.save();
    g.rotate(0.7);
    re(-0.09, -0.85, 0.18, 1.6, '#c9772e', 0.05);
    re(-0.36, -0.92, 0.72, 0.26, '#7b838a', 0.04);
    g.restore();
    g.save();
    g.rotate(-0.7);
    re(-0.08, -0.5, 0.16, 1.35, '#c33327', 0.06);
    re(-0.04, -0.95, 0.08, 0.5, '#cfd5d9');
    g.restore();
  } else if (k === 'build') {
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++)
        re(
          -0.9 + x * 0.42 + (y & 1) * 0.14,
          0.5 - y * 0.24,
          0.4,
          0.22,
          ['#c2694a', '#b45c3f', '#cf7a58'][(x + y) % 3],
          0.02,
        );
    f(gr(0.1, 0.9, '#aab0b2', '#e6e8e8', '#a0a6a8'));
    g.fillRect(0.32, -0.62, 0.56, 0.84);
    re(0.32, -0.4, 0.56, 0.36, '#1d5fa8');
    re(0.42, -0.34, 0.36, 0.1, '#fff');
    for (let i = 0; i < 6; i++) ln('#6b7278', 0.05, [-0.95 + i * 0.07, 0.1], [-0.4 + i * 0.07, -0.95]);
  } else if (k === 'shirt') {
    for (const [x, c, s2] of [
      [-0.34, '#e24a78', 0.86],
      [0.3, '#2f7fc4', 1],
    ]) {
      po(
        c,
        [x - 0.22 * s2, -0.62],
        [x - 0.56 * s2, -0.36],
        [x - 0.42 * s2, -0.08],
        [x - 0.3 * s2, -0.2],
        [x - 0.3 * s2, 0.72],
        [x + 0.3 * s2, 0.72],
        [x + 0.3 * s2, -0.2],
        [x + 0.42 * s2, -0.08],
        [x + 0.56 * s2, -0.36],
        [x + 0.22 * s2, -0.62],
      );
      el(x, -0.62, 0.15 * s2, 0.1, '#f7d9c0');
      re(x - 0.02, -0.5, 0.04, 1.2, 'rgba(255,255,255,.35)');
      ln('#8d9499', 0.04, [x, -0.68], [x, -0.86], [x + 0.08, -0.94]);
    }
  } else if (k === 'sofa') {
    el(0, 0.62, 0.96, 0.12, 'rgba(0,0,0,.25)');
    re(-0.86, -0.32, 1.72, 0.7, '#a8572e', 0.14);
    re(-0.72, -0.24, 0.7, 0.5, '#c87244', 0.1);
    re(0.02, -0.24, 0.7, 0.5, '#c87244', 0.1);
    re(-0.74, 0.14, 1.48, 0.28, '#d98a58', 0.08);
    re(-0.98, -0.04, 0.3, 0.56, '#94491f', 0.1);
    re(0.68, -0.04, 0.3, 0.56, '#94491f', 0.1);
    re(-0.84, 0.5, 0.08, 0.14, '#3b2414');
    re(0.76, 0.5, 0.08, 0.14, '#3b2414');
  } else if (k === 'water') {
    for (const x of [-0.4, 0.4]) {
      f(gr(x - 0.34, x + 0.34, '#3f9ed6', '#bfe6fa', '#58b2e2', '#2b83bd'));
      g.beginPath();
      g.moveTo(x - 0.1, -0.82);
      g.lineTo(x - 0.1, -0.62);
      g.quadraticCurveTo(x - 0.34, -0.5, x - 0.34, -0.3);
      g.lineTo(x - 0.34, 0.8);
      g.lineTo(x + 0.34, 0.8);
      g.lineTo(x + 0.34, -0.3);
      g.quadraticCurveTo(x + 0.34, -0.5, x + 0.1, -0.62);
      g.lineTo(x + 0.1, -0.82);
      g.fill();
      re(x - 0.13, -0.94, 0.26, 0.14, '#1c5fa8', 0.03);
      for (let i = 0; i < 3; i++) re(x - 0.34, -0.16 + i * 0.3, 0.68, 0.04, 'rgba(20,80,130,.35)');
      re(x - 0.24, -0.02, 0.48, 0.3, '#fff', 0.03);
      el(x, 0.13, 0.07, 0.1, '#1c8fd0');
    }
  } else if (k === 'ice') {
    for (const [x, y, s2] of [
      [-0.45, 0.3, 0.5],
      [0.12, 0.36, 0.55],
      [-0.15, -0.2, 0.5],
      [0.42, -0.1, 0.42],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(x);
      re(-s2 / 2, -s2 / 2, s2, s2, '#9ed8f2', 0.08);
      re(-s2 / 2 + 0.05, -s2 / 2 + 0.05, s2 * 0.6, s2 * 0.5, 'rgba(255,255,255,.75)', 0.06);
      g.restore();
    }
  } else if (k === 'tooth') {
    f('#fff');
    g.beginPath();
    g.moveTo(-0.5, -0.5);
    g.bezierCurveTo(-0.3, -0.9, -0.1, -0.6, 0, -0.6);
    g.bezierCurveTo(0.1, -0.6, 0.3, -0.9, 0.5, -0.5);
    g.bezierCurveTo(0.7, -0.1, 0.4, 0.2, 0.34, 0.7);
    g.bezierCurveTo(0.2, 0.9, 0.12, 0.3, 0, 0.22);
    g.bezierCurveTo(-0.12, 0.3, -0.2, 0.9, -0.34, 0.7);
    g.bezierCurveTo(-0.4, 0.2, -0.7, -0.1, -0.5, -0.5);
    g.fill();
    g.strokeStyle = '#8fc4de';
    g.lineWidth = 0.06;
    g.stroke();
    el(-0.24, -0.34, 0.1, 0.16, '#dff1fa');
  } else if (k === 'book') {
    for (let i = 0; i < 4; i++) {
      const c = ['#d5402f', '#2f7fc4', '#e8b22a', '#3c9a5b'][i];
      re(-0.8 + i * 0.06, 0.44 - i * 0.3, 1.4, 0.26, c, 0.03);
      re(-0.74 + i * 0.06, 0.49 - i * 0.3, 1.3, 0.16, '#f4efe0');
      re(-0.8 + i * 0.06, 0.44 - i * 0.3, 0.14, 0.26, c);
    }
    g.save();
    g.translate(0.5, -0.3);
    g.rotate(0.5);
    re(-0.05, -0.7, 0.1, 1, '#f0b02a');
    po('#f1d9b0', [-0.05, 0.3], [0.05, 0.3], [0, 0.46]);
    g.restore();
  } else if (k === 'gold') {
    ring(-0.24, 0.2, 0.44, 0.15, '#c8912a');
    ring(-0.24, 0.2, 0.46, 0.07, '#ffe59a');
    po('#dff4ff', [-0.24, -0.72], [-0.02, -0.5], [-0.24, -0.22], [-0.46, -0.5]);
    po('#9fd8f0', [-0.24, -0.72], [-0.02, -0.5], [-0.24, -0.5]);
    ring(0.42, 0.34, 0.34, 0.12, '#b98324');
    ring(0.42, 0.33, 0.35, 0.05, '#ffe08a');
  } else if (k === 'laptop') {
    re(-0.7, -0.62, 1.4, 0.92, '#22262c', 0.05);
    const q = g.createLinearGradient(-0.6, -0.5, 0.6, 0.3);
    q.addColorStop(0, '#2b7de0');
    q.addColorStop(1, '#53d6c0');
    re(-0.63, -0.55, 1.26, 0.78, q);
    po('#b9c0c6', [-0.72, 0.3], [0.72, 0.3], [0.94, 0.56], [-0.94, 0.56]);
    re(-0.94, 0.56, 1.88, 0.08, '#8b939a', 0.03);
  } else if (k === 'bread') {
    el(0, 0.5, 0.9, 0.16, 'rgba(0,0,0,.2)');
    g.save();
    g.rotate(-0.24);
    re(-0.9, -0.1, 1.8, 0.46, '#c47a32', 0.22);
    re(-0.86, -0.08, 1.72, 0.22, '#e8ab5c', 0.14);
    for (let i = 0; i < 5; i++) ln('#f6dba6', 0.06, [-0.6 + i * 0.28, 0.1], [-0.46 + i * 0.28, -0.06]);
    g.restore();
    el(0.3, -0.42, 0.36, 0.26, '#d08a3e');
    el(0.28, -0.48, 0.3, 0.16, '#f0bd72');
  } else if (k === 'cake') {
    re(-0.6, -0.1, 1.2, 0.7, '#f7d5df', 0.05);
    re(-0.6, 0.2, 1.2, 0.12, '#c4587a');
    el(0, -0.1, 0.6, 0.16, '#fff3f6');
    for (let i = 0; i < 5; i++) el(-0.4 + i * 0.2, -0.16, 0.08, 0.08, '#d42f3f');
    ln('#ffd84a', 0.06, [0, -0.2], [0, -0.58]);
    el(0, -0.68, 0.05, 0.1, '#ff9a2a');
  } else if (k === 'moto') {
    for (const x of [-0.6, 0.6]) {
      ring(x, 0.4, 0.3, 0.11, '#17181b');
      ring(x, 0.4, 0.2, 0.03, '#c4c9cd');
      el(x, 0.4, 0.06, 0.06, '#888');
    }
    po(
      '#c9252c',
      [-0.72, 0.02],
      [-0.2, -0.16],
      [0.12, 0.1],
      [0.32, -0.42],
      [0.5, -0.4],
      [0.42, 0.22],
      [0.1, 0.42],
      [-0.3, 0.4],
    );
    po('#22252a', [-0.72, -0.06], [-0.24, -0.24], [0.02, -0.06], [-0.2, 0.02]);
    ln('#8c9298', 0.07, [0.46, -0.4], [0.6, 0.4]);
    ln('#1b1d20', 0.07, [0.34, -0.56], [0.56, -0.5]);
    el(0.54, -0.32, 0.09, 0.1, '#fff4c8');
  } else if (k === 'helmet') {
    f('#d7302b');
    g.beginPath();
    g.arc(0, 0.05, 0.68, Math.PI * 0.95, Math.PI * 2.1);
    g.lineTo(0.5, 0.5);
    g.lineTo(-0.6, 0.5);
    g.fill();
    po('#1b2a38', [0.04, -0.2], [0.66, -0.14], [0.66, 0.2], [0.1, 0.2]);
    po('rgba(255,255,255,.5)', [0.16, -0.14], [0.4, -0.12], [0.3, 0.1], [0.16, 0.1]);
  } else if (k === 'plant') {
    po('#b5623c', [-0.34, 0.3], [0.34, 0.3], [0.24, 0.85], [-0.24, 0.85]);
    re(-0.38, 0.22, 0.76, 0.14, '#c9764c', 0.03);
    for (let i = 0; i < 9; i++) {
      g.save();
      g.translate(0, 0.22);
      g.rotate(-1.2 + i * 0.3);
      el(0, -0.52, 0.13, 0.46, ['#3f8a3c', '#5ba84a', '#2f7434'][i % 3]);
      ln('rgba(255,255,255,.3)', 0.02, [0, -0.1], [0, -0.9]);
      g.restore();
    }
  } else if (k === 'fruit') {
    for (const [x, y, r, c] of [
      [-0.42, 0.3, 0.38, '#e88a1c'],
      [0.36, 0.34, 0.36, '#d23a2c'],
      [0, -0.1, 0.36, '#8fb83a'],
      [-0.5, -0.24, 0.24, '#8a2f55'],
      [0.5, -0.16, 0.24, '#f2c832'],
    ]) {
      el(x, y, r, r, c);
      el(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.2, 'rgba(255,255,255,.55)');
    }
    po('#3f8a3c', [0, -0.44], [0.2, -0.72], [0.26, -0.5]);
  } else if (k === 'scissors') {
    ring(-0.36, 0.5, 0.2, 0.1, '#d7302b');
    ring(0.36, 0.5, 0.2, 0.1, '#d7302b');
    po('#d3d9dd', [-0.26, 0.36], [0.38, -0.86], [0.12, 0.3]);
    po('#aeb6bc', [0.26, 0.36], [-0.38, -0.86], [-0.12, 0.3]);
    el(0, 0.12, 0.05, 0.05, '#555');
  } else if (k === 'spa') {
    el(0, 0.1, 0.56, 0.72, '#f3cdb0');
    f('#33211a');
    g.beginPath();
    g.ellipse(0, -0.16, 0.66, 0.72, 0, Math.PI, TAU);
    g.bezierCurveTo(0.76, 0.5, 0.6, 0.9, 0.5, 0.9);
    g.bezierCurveTo(0.6, 0.3, 0.4, -0.2, 0.1, -0.36);
    g.bezierCurveTo(-0.3, -0.3, -0.5, 0, -0.52, 0.9);
    g.bezierCurveTo(-0.76, 0.6, -0.7, 0, -0.66, -0.16);
    g.fill();
    ln('#33211a', 0.04, [-0.32, 0.08], [-0.12, 0.08]);
    ln('#33211a', 0.04, [0.12, 0.08], [0.32, 0.08]);
    el(0, 0.46, 0.13, 0.05, '#d2425a');
  } else if (k === 'fan') {
    re(-0.86, -0.5, 1.72, 0.62, '#f4f6f7', 0.1);
    re(-0.78, -0.02, 1.56, 0.08, '#b9c3c9', 0.03);
    re(0.4, -0.36, 0.3, 0.12, '#2fb4e0', 0.02);
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = 'rgba(120,205,240,.95)';
      g.lineWidth = 0.06;
      g.beginPath();
      g.moveTo(-0.6 + i * 0.3, 0.24);
      g.bezierCurveTo(-0.5 + i * 0.3, 0.4, -0.74 + i * 0.3, 0.56, -0.6 + i * 0.3, 0.8);
      g.stroke();
    }
  } else if (k === 'paint') {
    for (const [x, c] of [
      [-0.42, '#e8b22a'],
      [0.36, '#2f7fc4'],
    ]) {
      f(gr(x - 0.36, x + 0.36, '#9aa1a6', '#eef1f3', '#8b9298'));
      g.fillRect(x - 0.36, -0.3, 0.72, 1.05);
      re(x - 0.36, -0.06, 0.72, 0.56, c);
      el(x, -0.3, 0.36, 0.1, '#dfe4e7');
      el(x, -0.29, 0.3, 0.075, c);
      g.strokeStyle = '#777';
      g.lineWidth = 0.03;
      g.beginPath();
      g.arc(x, -0.28, 0.36, Math.PI, TAU);
      g.stroke();
    }
  } else if (k === 'steel') {
    for (let i = 0; i < 5; i++) {
      ring(-0.6 + i * 0.3, 0.2 - (i % 2) * 0.42, 0.2, 0.07, '#7c858c');
      el(-0.6 + i * 0.3, 0.2 - (i % 2) * 0.42, 0.15, 0.15, '#30363b');
    }
    for (let i = 0; i < 4; i++) ln(i & 1 ? '#9aa3a9' : '#5f686f', 0.1, [-0.9, 0.62 + i * 0.09], [0.9, 0.5 + i * 0.09]);
  } else if (k === 'cam') {
    re(-0.75, -0.4, 1.5, 1, '#20242a', 0.1);
    re(-0.3, -0.6, 0.6, 0.3, '#20242a', 0.06);
    ring(0, 0.1, 0.34, 0.12, '#555d66');
    el(0, 0.1, 0.28, 0.28, '#18314a');
    el(-0.08, 0, 0.09, 0.07, '#8fd0f0');
    re(0.46, -0.28, 0.18, 0.1, '#ffe27a');
  } else if (k === 'atm') {
    re(-0.6, -0.8, 1.2, 1.6, '#e9eef1', 0.08);
    re(-0.42, -0.62, 0.84, 0.5, '#1f6fb4', 0.03);
    re(-0.42, 0.02, 0.5, 0.3, '#5b646c', 0.02);
    re(0.18, 0.02, 0.24, 0.1, '#2fa86a');
    g.save();
    g.rotate(-0.1);
    re(-0.4, 0.42, 0.8, 0.3, '#7fb98a', 0.02);
    el(0, 0.57, 0.1, 0.1, '#e9f3ea');
    g.restore();
  } else if (k === 'house') {
    re(-0.62, -0.1, 1.24, 0.82, '#f7efdc');
    po('#b5402b', [-0.8, -0.08], [0, -0.72], [0.8, -0.08]);
    re(-0.14, 0.26, 0.28, 0.46, '#6b4a31');
    re(-0.48, 0.08, 0.26, 0.24, '#36566b');
    re(0.22, 0.08, 0.26, 0.24, '#36566b');
  }
  g.restore();
}

// ------------------------------------------------------------------ facades, interiors, street props
// Colour 4096, normal 2048 (from a painted height field), occlusion/roughness/metalness 2048, light 1024.
export function facadeAtlas(R) {
  const S = 4096,
    n = noise(),
    g = mk(S, S).ctx,
    o = mk(S / 2, S / 2).ctx,
    h = mk(S / 2, S / 2, true).ctx,
    e = mk(S / 4, S / 4).ctx,
    uv = {};
  o.fillStyle = 'rgb(255,215,0)';
  o.fillRect(0, 0, S, S);
  h.fillStyle = 'rgb(128,128,128)';
  h.fillRect(0, 0, S, S);
  e.fillStyle = '#000';
  e.fillRect(0, 0, S, S);
  let gutter = 3;
  const slot = packer(S, S);
  const cell = (name, w, hh, fn, clear) => {
    const at = slot(w, hh);
    if (!at) return console.warn('facade atlas full', name);
    const X = at[0],
      Y = at[1];
    [
      [g, 1],
      [o, 0.5],
      [h, 0.5],
      [e, 0.25],
    ].forEach(([c, k]) => {
      c.save();
      c.beginPath();
      c.rect(X * k, Y * k, w * k, hh * k);
      c.clip();
      c.translate(X * k, Y * k);
      c.scale((w * k) / 256, (hh * k) / 256);
    });
    if (!clear) {
      g.fillStyle = '#f1eee8';
      g.fillRect(0, 0, 256, 256);
    }
    fn();
    for (const c of [g, o, h, e]) c.restore();
    uv[name] = [(X + gutter) / S, 1 - (Y + hh - gutter) / S, (X + w - gutter) / S, 1 - (Y + gutter) / S];
  };
  const pick = a => a[(R() * a.length) | 0],
    rr = (a, b) => a + (b - a) * R();
  const r = (c, x, y, w, hh) => {
    g.fillStyle = c;
    g.fillRect(x, y, w, hh);
  };
  const H = (v, x, y, w, hh) => {
    h.fillStyle = `rgb(${v},${v},${v})`;
    h.fillRect(x, y, w, hh);
  };
  const O = (ro, me, x, y, w, hh) => {
    o.fillStyle = `rgb(255,${(ro * 255) | 0},${(me * 255) | 0})`;
    o.fillRect(x, y, w, hh);
  };
  const E = (c, x, y, w, hh) => {
    e.fillStyle = c;
    e.fillRect(x, y, w, hh);
  };
  const gv = (x, y, w, hh, ...st) => {
    const q = g.createLinearGradient(0, y, 0, y + hh);
    st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c));
    g.fillStyle = q;
    g.fillRect(x, y, w, hh);
  };
  const gh = (x, y, w, hh, ...st) => {
    const q = g.createLinearGradient(x, 0, x + w, 0);
    st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c));
    g.fillStyle = q;
    g.fillRect(x, y, w, hh);
  };
  const over = (cv, x, y, w, hh, a = 1, zx = 1, zy = zx) => {
    const sw = Math.min(cv.width, w * 2 * zx),
      sh = Math.min(cv.height, hh * 2 * zy);
    g.globalAlpha = a;
    g.drawImage(cv, R() * (cv.width - sw), R() * (cv.height - sh), sw, sh, x, y, w, hh);
    g.globalAlpha = 1;
  };
  const line = (c, w, ...p) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.stroke();
  };
  const disc = (c, x, y, a, b = a) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, TAU);
    g.fill();
  };
  const T = (s, x, y, size, c, W = 200, f = K, w = 700) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = c;
    g.font = `${w} ${size}px ${f}, sans-serif`;
    g.fillText(s, x, y, W);
  };
  // --- plaster and its wear
  const wear = (k = 1, top = true) => {
    over(n.dirt, 0, 0, 256, 256, 0.55 * k);
    over(n.streak, 0, 0, 256, 256, 0.5 * k, 0.8, 0.5);
    if (R() < 0.8 * k) {
      over(n.mould, 0, top ? 0 : 150, 256, 106, 0.55 * k);
    }
    if (R() < 0.7 * k) {
      const x = R() * 150,
        y = 120 + R() * 60,
        w = 60 + R() * 40;
      over(n.peelE, x, y, w, 70, 0.7 * k, 0.7);
      over(n.peel, x, y, w, 70, 0.85 * k, 0.7);
    }
    gv(0, 218, 256, 38, 'rgba(92,74,52,0)', 'rgba(92,74,52,.3)');
    gv(0, 0, 256, 26, `rgba(40,38,34,${0.34 * k})`, 'rgba(40,38,34,0)');
    for (let i = 0; i < 3 * k; i++) {
      let x = R() * 256,
        y = R() * 160;
      g.strokeStyle = 'rgba(60,54,46,.4)';
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let j = 0; j < 7; j++) g.lineTo((x += rr(-9, 9)), (y += R() * 13));
      g.stroke();
    }
  };
  const drip = (x, y, w, len, a = 0.4) => {
    for (let i = 0; i < w; i += 1.5) {
      const l = len * (0.3 + R() * 0.7);
      gv(x + i, y, 1 + R() * 2, l, `rgba(46,40,30,${a * R()})`, 'rgba(46,40,30,0)');
    }
  };
  // --- openings
  const skyline = (x, m, w, y1, a, c) => {
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i < w;) {
      const b = w * rr(0.12, 0.3),
        t = m - R() * a;
      if (R() < 0.55) g.rect(x + i, t, b, y1 - t);
      else {
        g.moveTo(x + i + b, m + a * 0.1);
        g.ellipse(x + i + b / 2, m + a * 0.2, b * 0.6, a * rr(0.5, 0.9), 0, 0, TAU);
        g.rect(x + i, m + a * 0.2, b, y1 - m - a * 0.2);
      }
      i += b * 0.92;
    }
    g.fill('nonzero');
  };
  const sky = (x, y, w, hh) => {
    // dark glass with the opposite side of the street in it
    g.save();
    g.beginPath();
    g.rect(x, y, w, hh);
    g.clip();
    gv(x, y, w, hh, '#8fa9ba', '#5f7a8c', '#2b3a45', '#161d22');
    const m = y + hh * rr(0.4, 0.6);
    skyline(x, m, w, y + hh, hh * 0.2, 'rgba(24,34,34,.6)');
    g.fillStyle = 'rgba(235,244,250,.14)';
    const k = rr(0.05, 0.5);
    g.beginPath();
    g.moveTo(x + w * k, y);
    g.lineTo(x + w * (k + 0.22), y);
    g.lineTo(x + w * (k - 0.12), y + hh);
    g.lineTo(x + w * (k - 0.34), y + hh);
    g.fill();
    g.restore();
    O(0.12, 0.35, x, y, w, hh);
  };
  const curtain = (x, y, w, hh, c) => {
    r(c, x, y, w, hh);
    for (let i = 0; i < w; i += 3) {
      r('rgba(0,0,0,.16)', x + i, y, 1.2, hh);
      r('rgba(255,255,255,.14)', x + i + 1.4, y, 0.8, hh);
    }
    gv(x, y, w, hh, 'rgba(0,0,0,.45)', 'rgba(0,0,0,.05)');
  };
  const frame = (x, y, w, hh, t, c, d = 'rgba(0,0,0,.4)') => {
    for (const [a, b, p, q] of [
      [x - t, y - t, w + 2 * t, t],
      [x - t, y + hh, w + 2 * t, t],
      [x - t, y, t, hh],
      [x + w, y, t, hh],
    ]) {
      r(c, a, b, p, q);
      H(168, a, b, p, q);
      O(0.5, 0, a, b, p, q);
    }
    r('rgba(255,255,255,.35)', x - t, y - t, w + 2 * t, 0.7);
    r(d, x, y, w, 2.2);
    r(d, x, y, 1.6, hh);
    r('rgba(0,0,0,.3)', x - t, y + hh + t, w + 2 * t, 1.6);
  };
  const win = (x, y, w, hh, k = 2, fr = '#dfe3e5', cur) => {
    H(84, x - 4, y - 4, w + 8, hh + 8);
    r('rgba(30,28,25,.5)', x - 5, y - 6, w + 10, 4);
    sky(x, y, w, hh);
    if (cur) {
      curtain(x, y, w * 0.3, hh, cur);
      curtain(x + w * 0.74, y, w * 0.26, hh, cur);
      g.fillStyle = 'rgba(190,215,230,.2)';
      g.fillRect(x, y, w, hh);
    }
    frame(x, y, w, hh, 3, fr);
    for (let i = 1; i < k; i++) {
      r(fr, x + (w * i) / k - 1.6, y, 3.2, hh);
      r('rgba(0,0,0,.35)', x + (w * i) / k + 1.6, y, 1, hh);
      H(168, x + (w * i) / k - 1.6, y, 3.2, hh);
    }
    r('#cfc8ba', x - 7, y + hh + 3, w + 14, 5);
    r('rgba(255,255,255,.4)', x - 7, y + hh + 3, w + 14, 1);
    r('rgba(40,34,26,.45)', x - 7, y + hh + 8, w + 14, 2.5);
    H(190, x - 7, y + hh + 3, w + 14, 5);
    drip(x - 6, y + hh + 9, 14, 44);
    drip(x + w - 8, y + hh + 9, 14, 50);
  };
  const louvre = (x, y, w, hh, c, d) => {
    H(90, x - 3, y - 3, w + 6, hh + 6);
    r(d, x - 3, y - 3, w + 6, hh + 6);
    r(c, x, y, w, hh);
    H(160, x, y, w, hh);
    O(0.62, 0, x, y, w, hh);
    const pan = (a, b) => {
      r('rgba(0,0,0,.5)', x + 5, a, w - 10, b);
      H(100, x + 5, a, w - 10, b);
      for (let i = a + 1; i < a + b - 2; i += 4.4) {
        r(c, x + 5.5, i, w - 11, 3);
        r('rgba(255,255,255,.28)', x + 5.5, i, w - 11, 0.8);
        r('rgba(0,0,0,.35)', x + 5.5, i + 3, w - 11, 1.2);
        H(150, x + 5.5, i, w - 11, 2.4);
      }
    };
    pan(y + 6, hh * 0.42);
    pan(y + hh * 0.52, hh * 0.43);
    r('rgba(0,0,0,.45)', x + w - 0.8, y, 0.8, hh);
    over(n.dirt, x, y, w, hh, 0.7);
    over(n.peel, x, y + hh * 0.7, w, hh * 0.3, 0.5);
  };
  const acU = (x, y, s = 1, len = 60) => {
    r('rgba(0,0,0,.35)', x + 3, y + 4, 42 * s, 29 * s);
    r('#dfe0dc', x, y, 42 * s, 28 * s);
    H(200, x, y, 42 * s, 28 * s);
    O(0.5, 0, x, y, 42 * s, 28 * s);
    g.save();
    g.translate(x + 16 * s, y + 14 * s);
    g.scale(s, s);
    disc('#3c4042', 0, 0, 11.5);
    disc('#6b7072', 0, 0, 10);
    for (let i = 0; i < 5; i++) {
      g.rotate(TAU / 5);
      g.fillStyle = '#2b2e30';
      g.beginPath();
      g.ellipse(0, -5, 3.4, 5, 0.5, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#c4c7c6';
    g.lineWidth = 0.7;
    for (let i = 3; i < 12; i += 2.2) {
      g.beginPath();
      g.arc(0, 0, i, 0, TAU);
      g.stroke();
    }
    g.restore();
    for (let i = 0; i < 7; i++) r('rgba(0,0,0,.22)', x + 31 * s, y + (4 + i * 3) * s, 8 * s, 1);
    r('#8b8f8e', x - 2, y + 28 * s, 46 * s, 2);
    over(n.rustS, x, y, 42 * s, 28 * s, 0.5);
    drip(x + 24 * s, y + 29 * s, 9, len, 0.75);
    line('#e6e3da', 1.6, [x + 40 * s, y + 24 * s], [x + 47 * s, y + 24 * s], [x + 47 * s, y - 26]);
  };
  const roller = (c, x, y, w, hh, rust = 0.6) => {
    r(c, x, y, w, hh);
    O(0.52, 0.25, x, y, w, hh);
    for (let i = y; i < y + hh; i += 5.2) {
      gv(x, i, w, 5.2, 'rgba(255,255,255,.22)', 'rgba(255,255,255,.04)', 'rgba(0,0,0,.12)', 'rgba(0,0,0,.42)');
      const q = h.createLinearGradient(0, i, 0, i + 5.2);
      q.addColorStop(0, 'rgb(120,120,120)');
      q.addColorStop(0.35, 'rgb(188,188,188)');
      q.addColorStop(0.8, 'rgb(150,150,150)');
      q.addColorStop(1, 'rgb(76,76,76)');
      h.fillStyle = q;
      h.fillRect(x, i, w, 5.2);
    }
    over(n.dirt, x, y, w, hh, 0.8);
    over(n.streak, x, y, w, hh, 0.7, 0.8, 0.6);
    over(n.rustS, x, y, w, hh, rust);
    over(n.rust, x, y + hh * 0.72, w, hh * 0.28, rust * 0.8);
    gv(x, y + hh * 0.8, w, hh * 0.2, 'rgba(100,76,48,0)', 'rgba(100,76,48,.5)');
    r('rgba(0,0,0,.4)', x, y, 3, hh);
    r('rgba(0,0,0,.4)', x + w - 3, y, 3, hh);
  };
  const stickers = (x, y, w, hh, k) => {
    for (let i = 0; i < k; i++) {
      const a = x + R() * w,
        b = y + R() * hh,
        c = pick(['#e8e4d8', '#f0c43a', '#d5463a', '#3d7fb8', '#4aa06a']);
      r(c, a, b, 11, 7.5);
      T('0' + ((10 + R() * 89) | 0) + ' ' + ((100 + R() * 899) | 0), a + 5.5, b + 5.3, 2.6, '#222', 9);
      r('rgba(0,0,0,.35)', a + 2, b + 1.6, 7, 1.2);
    }
  };
  // --- goods
  const GC = [
    '#c8402e',
    '#e2a72b',
    '#2f6fae',
    '#3f8f4d',
    '#e8e3d5',
    '#d9783a',
    '#7f4f96',
    '#e7d24c',
    '#58a7b0',
    '#f0f0f0',
    '#a52a45',
    '#1f3f73',
    '#7bb04a',
    '#e08aa4',
  ];
  const item = (k, x, y, w, hh, c, c2) => {
    // y is the shelf the thing stands on
    if (k === 1) {
      r(c, x, y - hh * 0.72, w, hh * 0.72);
      r(c, x + w * 0.32, y - hh * 0.92, w * 0.36, hh * 0.25);
      r(c2, x + w * 0.28, y - hh, w * 0.44, hh * 0.12);
      r('#f3efe4', x, y - hh * 0.5, w, hh * 0.24);
      r(c2, x, y - hh * 0.42, w, hh * 0.07);
    } else if (k === 2) {
      r(c, x, y - hh * 0.6, w, hh * 0.6);
      r('#c8ccce', x, y - hh * 0.64, w, hh * 0.06);
      r(c2, x, y - hh * 0.42, w, hh * 0.2);
    } else if (k === 3) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + 0.5, y);
      g.lineTo(x, y - hh * 0.8);
      g.lineTo(x + w * 0.5, y - hh * 0.86);
      g.lineTo(x + w, y - hh * 0.8);
      g.lineTo(x + w - 0.5, y);
      g.fill();
      disc(c2, x + w / 2, y - hh * 0.4, w * 0.32, hh * 0.2);
      r('rgba(255,255,255,.4)', x + w * 0.16, y - hh * 0.76, w * 0.1, hh * 0.6);
    } else if (k === 4) {
      r('#e9e2cf', x, y - hh * 0.62, w, hh * 0.62);
      r(c, x + 0.4, y - hh * 0.5, w - 0.8, hh * 0.46);
      r(c2, x, y - hh * 0.72, w, hh * 0.12);
    } else {
      r(c, x, y - hh * 0.8, w, hh * 0.8);
      r(c2, x, y - hh * 0.56, w, hh * 0.22);
      r('rgba(255,255,255,.55)', x + w * 0.2, y - hh * 0.5, w * 0.6, hh * 0.07);
      r('rgba(255,255,255,.3)', x, y - hh * 0.8, w, 0.7);
    }
    r('rgba(255,255,255,.26)', x + w * 0.14, y - hh * 0.72, w * 0.14, hh * 0.7);
    r('rgba(0,0,0,.28)', x + w * 0.8, y - hh * 0.8, w * 0.2, hh * 0.8);
  };
  const row = (x, y, w, hh, kinds, sz = 1) => {
    for (let i = x + 1; i < x + w - 3;) {
      const k = pick(kinds),
        c = pick(GC),
        c2 = pick(GC),
        iw = (k === 1 ? rr(3, 4.4) : k === 3 ? rr(6, 9) : k === 2 ? rr(3.6, 4.6) : rr(4, 9)) * sz,
        ih = hh * rr(0.62, 0.92);
      const m = (2 + R() * 4) | 0;
      for (let j = 0; j < m && i + iw < x + w - 1; j++, i += iw + 0.3)
        item(k, i, y, iw, ih * (R() < 0.1 ? 0.9 : 1), c, c2);
      if (R() < 0.16) i += rr(2, 7);
    }
  };
  const rack = (x, y, w, hh, k, kinds = [0, 0, 1, 2, 3, 4], sz = 1, board = '#d9d4c6') => {
    r('#2a2621', x, y, w, hh);
    const s = hh / k;
    for (let i = 0; i < k; i++) {
      const b = y + s * (i + 1) - 2.4;
      g.globalAlpha = 0.45;
      row(x + 1, b - s * 0.1, w, s * 0.84, kinds, sz * 0.9);
      g.globalAlpha = 1;
      row(x, b, w, s * 0.86, kinds, sz);
      r(board, x, b, w, 2.4);
      r('rgba(0,0,0,.35)', x, b + 2.4, w, 1.2);
      for (let j = x + 3; j < x + w - 4; j += rr(6, 12)) r(R() < 0.7 ? '#fff' : '#ffd23c', j, b + 0.3, 4, 1.7);
      gv(x, y + s * i, w, s * 0.5, 'rgba(12,10,8,.72)', 'rgba(12,10,8,0)');
      H(120, x, y + s * i, w, s - 2.4);
      H(170, x, b, w, 2.4);
    }
    r(board, x - 1.4, y, 1.6, hh);
    r(board, x + w, y, 1.6, hh);
    H(170, x - 1.4, y, 1.6, hh);
  };
  const hang = (y, x0, x1, len, dens = 1) => {
    for (let i = x0; i < x1; i += rr(4, 9) / dens) {
      const w = rr(3.5, 7),
        l = len * rr(0.5, 1.1),
        c = pick(GC);
      line('rgba(20,18,16,.6)', 0.4, [i + w / 2, y - 3], [i + w / 2, y]);
      for (let j = 0; j < l - 5; j += 6) {
        r(c, i, y + j, w, 5.4);
        r('rgba(255,255,255,.35)', i + 1, y + j + 0.6, w * 0.3, 4);
        r(pick(GC), i + 1, y + j + 2.2, w - 2, 1.4);
      }
    }
  };
  const lampG = (x, y, rad, c = '255,236,200', a = 1) => {
    const q = g.createRadialGradient(x, y, 0, x, y, rad);
    q.addColorStop(0, `rgba(${c},${0.85 * a})`);
    q.addColorStop(0.18, `rgba(${c},${0.4 * a})`);
    q.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = q;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  };
  const tube = (x, y, w) => {
    lampG(x + w / 2, y + 1, w * 1.1, '226,240,255', 0.55);
    r('#9fa5a8', x - 2, y - 2.4, w + 4, 2.4);
    r('#fbfeff', x, y, w, 2.2);
    E('#dfeeff', x, y, w, 2.6);
    E('rgba(200,220,255,.10)', x - 10, y - 8, w + 20, 30);
  };
  const bulb = (x, y) => {
    line('#15130f', 0.7, [x, 0], [x, y]);
    lampG(x, y + 2, 20);
    disc('#fff6dc', x, y + 2, 2.4);
    E('#ffdfa0', x - 2.6, y - 0.6, 5.2, 5.2);
  };
  const person = (x, y, s, c, leg = '#2a2f3a', skin = '#8a5a3c', o2 = {}) => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    disc('rgba(0,0,0,.35)', 0, 0, 9, 2);
    g.fillStyle = leg;
    g.beginPath();
    if (o2.sit) {
      g.roundRect(-6, -17, 15, 7, 3);
      g.roundRect(5, -16, 5, 16, 2);
    } else {
      g.roundRect(-5.6, -31, 5.2, 31, 2);
      g.roundRect(0.6, -31, 5.2, 31, 2);
    }
    g.fill();
    const b = o2.sit ? 16 : 0;
    g.fillStyle = c;
    g.beginPath();
    g.roundRect(-7.4, -54 + b, 14.8, 25, 4.5);
    g.fill();
    g.strokeStyle = skin;
    g.lineWidth = 3.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-7.6, -49 + b);
    g.lineTo(-10.4, -39 + b);
    g.lineTo(-7 + (o2.arm || 0), -31 + b);
    g.moveTo(7.6, -49 + b);
    g.lineTo(10.4, -39 + b);
    g.lineTo(8, -31 + b);
    g.stroke();
    r('rgba(0,0,0,.25)', 2, -54 + b, 5.4, 25);
    disc(skin, 0, -60.5 + b, 4.6, 5.8);
    g.fillStyle = '#15110f';
    g.beginPath();
    g.ellipse(0, -62.6 + b, 5.2, 5.2, 0, Math.PI * 0.92, Math.PI * 2.08);
    g.fill();
    g.lineCap = 'butt';
    g.restore();
  };
  const bike = (x, y, s, c) => {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    disc('rgba(0,0,0,.45)', 0, 1, 34, 4);
    for (const a of [-20, 21]) {
      g.strokeStyle = '#131415';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(a, -11, 10, 0, TAU);
      g.stroke();
      disc('#6d7276', a, -11, 3.6);
    }
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-27, -24);
    g.lineTo(-6, -29);
    g.lineTo(6, -18);
    g.lineTo(13, -38);
    g.lineTo(19, -38);
    g.lineTo(18, -16);
    g.lineTo(6, -9);
    g.lineTo(-12, -9);
    g.fill();
    g.fillStyle = '#17181a';
    g.beginPath();
    g.roundRect(-28, -32, 27, 6, 3);
    g.fill();
    line('#1b1d20', 2, [12, -42], [22, -39]);
    line('#8d9398', 2.4, [17, -38], [21, -12]);
    disc('#fff3cf', 20, -34, 2.6, 3.2);
    r('rgba(255,255,255,.35)', -10, -26, 10, 1.6);
    g.restore();
  };
  const tyre = (x, y, a, b = a) => {
    g.strokeStyle = '#141516';
    g.lineWidth = a * 0.42;
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, TAU);
    g.stroke();
    g.strokeStyle = 'rgba(150,154,156,.3)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.ellipse(x, y, a * 1.1, b * 1.1, 0, 3.4, 5.6);
    g.stroke();
  };
  const fridge = (x, y, w, hh, c) => {
    r(c, x, y, w, hh);
    H(180, x, y, w, hh);
    T('ត្រជាក់', x + w / 2, y + 6, 6, '#fff', w - 4);
    E('rgba(120,150,170,.5)', x + 2, y + 12, w - 4, hh - 22);
    r('#dcebf2', x + 2.4, y + 12, w - 4.8, hh - 22);
    for (let i = 0; i < 5; i++) {
      row(x + 2.6, y + 12 + ((hh - 22) * (i + 1)) / 5 - 1.4, w - 5.4, (hh - 22) / 5.6, [1, 1, 2]);
      r('#aebbc2', x + 2.6, y + 12 + ((hh - 22) * (i + 1)) / 5 - 1.4, w - 5.2, 1.2);
    }
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.beginPath();
    g.moveTo(x + 4, y + 12);
    g.lineTo(x + w * 0.5, y + 12);
    g.lineTo(x + w * 0.26, y + hh - 10);
    g.lineTo(x + 4, y + hh - 10);
    g.fill();
    r('#30353a', x + w - 5, y + hh * 0.4, 1.6, hh * 0.25);
    r('rgba(0,0,0,.4)', x + w, y, 2.4, hh);
    O(0.15, 0.1, x + 2, y + 12, w - 4, hh - 22);
  };
  const poster = (x, y, w, hh, k, c, t) => {
    r('rgba(0,0,0,.3)', x + 1, y + 1.4, w, hh);
    gv(x, y, w, hh, c, '#ffffff');
    picture(g, k, x + w / 2, y + hh * 0.56, Math.min(w, hh) * 0.36, R);
    if (t) T(t, x + w / 2, y + hh * 0.13, hh * 0.13, '#fff', w * 0.9);
  };
  const mop = (x, y, w, hh, a, b) => {
    r(a, x, y, w, hh);
    for (let i = 0; i < w; i += 7)
      for (let j = 0; j < hh; j += 7) {
        if (R() < 0.5) r(`rgba(255,255,255,${R() * 0.12})`, x + i, y + j, 7, 7);
        r(b, x + i, y + j, 7, 0.6);
        r(b, x + i, y + j, 0.6, 7);
      }
  };
  const room = (wall, floor = '#8f8574', low) => {
    gv(0, 0, 256, 212, '#14110e', wall, wall);
    over(n.dirt, 0, 0, 256, 212, 0.9);
    if (low) {
      r(low, 0, 150, 256, 62);
      r('rgba(0,0,0,.3)', 0, 149, 256, 1.4);
    }
    gv(0, 212, 256, 44, '#3b342b', floor);
    for (let i = -6; i < 14; i++) line('rgba(0,0,0,.18)', 0.6, [128 + (i - 4) * 18, 212], [128 + (i - 4) * 40, 256]);
    for (const y of [219, 229, 242]) r('rgba(0,0,0,.16)', 0, y, 256, 0.7);
  };
  const shade = (a = 1) => {
    gv(0, 0, 256, 70, `rgba(8,7,6,${0.8 * a})`, 'rgba(8,7,6,0)');
    gh(0, 0, 40, 256, `rgba(8,7,6,${0.7 * a})`, 'rgba(8,7,6,0)');
    gh(216, 0, 40, 256, 'rgba(8,7,6,0)', `rgba(8,7,6,${0.7 * a})`);
  };
  // glass front: what was painted so far becomes the inside, then reflections and frames go over it
  const glaze = (cols, fr = '#c9ced1', top = 30) => {
    g.fillStyle = 'rgba(60,84,100,.22)';
    g.fillRect(0, 0, 256, 256);
    gv(0, 0, 256, 150, 'rgba(178,204,220,.34)', 'rgba(178,204,220,0)');
    skyline(0, 126, 256, 256, 44, 'rgba(16,26,24,.26)');
    for (const [x, w] of [
      [24, 26],
      [60, 8],
      [150, 34],
    ]) {
      g.fillStyle = 'rgba(255,255,255,.09)';
      g.beginPath();
      g.moveTo(x + 40, 0);
      g.lineTo(x + 40 + w, 0);
      g.lineTo(x + w - 46, 256);
      g.lineTo(x - 46, 256);
      g.fill();
    }
    O(0.08, 0.12, 0, 0, 256, 256);
    for (const x of cols) {
      gh(x - 2.4, 0, 4.8, 256, '#fff', fr, '#6f7579');
      H(200, x - 2.4, 0, 4.8, 256);
      O(0.35, 0.6, x - 2.4, 0, 4.8, 256);
      r('rgba(0,0,0,.4)', x + 2.4, 0, 1.4, 256);
    }
    for (const [y, t] of [
      [0, 5],
      [top, 4],
      [250, 6],
    ]) {
      r(fr, 0, y, 256, t);
      H(200, 0, y, 256, t);
      r('rgba(0,0,0,.4)', 0, y + t, 256, 1.6);
      r('rgba(255,255,255,.5)', 0, y, 256, 0.8);
    }
  };
  const Q = 682;
  // ================= shop fronts, 682 px each. Closed ones sit in the opening, open ones are the back wall of a real room.
  cell('gShutA', Q, Q, () => {
    roller('#b4b7b6', 0, 0, 256, 256, 0.75);
    r('#6d7274', 0, 0, 256, 7);
    r('#7d8385', 0, 247, 256, 9);
    H(200, 0, 247, 256, 9);
    over(n.rust, 0, 240, 256, 16, 0.9);
    r('#3b3e40', 116, 236, 24, 5);
    r('#8d6a2c', 122, 240, 12, 9);
    stickers(14, 60, 210, 120, 9);
    T('លក់ដុំ និងរាយ', 128, 96, 19, 'rgba(38,58,120,.62)', 200);
    T('012 000 0' + 142, 128, 120, 13, 'rgba(38,58,120,.6)', 160);
  });
  cell('gShutB', Q, Q, () => {
    roller('#3f6f97', 0, 0, 123, 256, 0.8);
    roller('#3a6890', 133, 0, 123, 256, 0.8);
    over(n.peel, 0, 130, 123, 126, 0.35);
    r('#cfcabf', 123, 0, 10, 256);
    H(210, 123, 0, 10, 256);
    over(n.dirt, 123, 0, 10, 256, 1);
    for (const x of [0, 133]) {
      r('#2c4c66', x, 246, 123, 10);
      r('#22282d', x + 50, 235, 22, 5);
    }
    r('#26343f', 0, 0, 256, 6);
    stickers(10, 90, 100, 90, 5);
    stickers(142, 70, 90, 110, 5);
  });
  cell('gFold', Q, Q, () => {
    const c = '#6f8797';
    r(c, 0, 0, 256, 256);
    O(0.5, 0.3, 0, 0, 256, 256);
    for (let i = 0; i < 32; i++) {
      const x = i * 8;
      gh(x, 0, 8, 256, i & 1 ? '#8fa6b4' : '#4d6472', i & 1 ? '#5b7382' : '#86a0af');
      r('rgba(0,0,0,.4)', x, 0, 0.7, 256);
      const q = h.createLinearGradient(x, 0, x + 8, 0);
      q.addColorStop(0, i & 1 ? 'rgb(210,210,210)' : 'rgb(90,90,90)');
      q.addColorStop(1, i & 1 ? 'rgb(90,90,90)' : 'rgb(210,210,210)');
      h.fillStyle = q;
      h.fillRect(x, 0, 8, 256);
      for (const y of [40, 128, 216]) {
        r('#2d3a42', x, y, 8, 2.4);
        r('rgba(255,255,255,.2)', x, y - 1, 8, 1);
      }
    }
    over(n.dirt, 0, 0, 256, 256, 1);
    over(n.rust, 0, 0, 256, 256, 0.8);
    over(n.rust, 0, 190, 256, 66, 0.8);
    over(n.rustS, 0, 0, 256, 256, 0.9);
    r('#30383d', 0, 0, 256, 6);
    r('#4d4438', 0, 250, 256, 6);
    r('#1e2326', 126.4, 0, 1.6, 256);
    disc('#a58a44', 128, 140, 4, 5);
    stickers(20, 80, 200, 80, 6);
    gv(0, 200, 256, 56, 'rgba(96,74,48,0)', 'rgba(96,74,48,.5)');
  });
  cell('gGate', Q, Q, () => {
    room('#a08d70', '#b0a288', '#6f8f86');
    r('#5b3a26', 92, 84, 44, 128);
    r('#7a5236', 97, 90, 34, 122);
    r('#23180f', 112, 90, 1.4, 122);
    poster(150, 80, 40, 52, 'plant', '#4a86b5');
    r('#c79a4a', 196, 176, 46, 36);
    r('#222', 200, 142, 38, 28);
    E('#1b2c44', 202, 144, 34, 24);
    r('#3e6fa5', 202, 144, 34, 24);
    bike(50, 238, 1.61, '#b8252c');
    bike(196, 246, 1.75, '#23272d');
    tube(92, 40, 62);
    shade(0.8);
    g.save();
    for (let i = 0; i <= 26; i++) {
      const x = i * 10;
      gh(x - 1.2, 0, 2.4, 256, '#aeb6ba', '#5f676c');
      H(210, x - 1.2, 0, 2.4, 256);
      O(0.5, 0.4, x - 1.2, 0, 2.4, 256);
    }
    g.strokeStyle = '#7d868b';
    g.lineWidth = 1.1;
    for (let i = 0; i < 26; i++)
      for (let y = 6; y < 250; y += 41) {
        g.beginPath();
        g.moveTo(i * 10, y);
        g.lineTo(i * 10 + 10, y + 36);
        g.moveTo(i * 10 + 10, y);
        g.lineTo(i * 10, y + 36);
        g.stroke();
      }
    g.restore();
    r('#6b7276', 0, 0, 256, 6);
    r('#6b7276', 0, 250, 256, 6);
    over(n.rust, 0, 226, 256, 30, 0.5);
  });
  cell('gPhone', Q, Q, () => {
    room('#dfe7ea', '#c9cfd2');
    gv(0, 0, 256, 60, '#eef6fa', '#cfe2ec');
    for (let i = 0; i < 4; i++) {
      tube(14 + i * 62, 34, 44);
    }
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        r('#f7fafb', 8 + i * 41, 60 + j * 35, 38, 32);
        for (let k = 0; k < 4; k++) {
          r('#16191d', 11 + i * 41 + k * 8.6, 65 + j * 35, 7, 21);
          gv(
            11.6 + i * 41 + k * 8.6,
            66 + j * 35,
            5.8,
            18,
            pick(['#31a4e0', '#7a56d0', '#f08a4c', '#3fc4a0']),
            pick(['#e8f3fa', '#1d2a4a', '#e2556f']),
          );
        }
      }
    person(150, 232, 1.52, '#1f5fa8');
    person(62, 232, 1.49, '#e2dfd8', '#33405a', '#7d5136');
    gv(0, 176, 256, 68, '#f5f8f9', '#c4ced4');
    r('#a9d4ea', 4, 178, 248, 24);
    E('rgba(110,150,180,.6)', 4, 178, 248, 24);
    for (let i = 0; i < 24; i++) r(i % 5 ? '#1a1d21' : '#e8c9a0', 8 + i * 10.2, 184, 6, 13);
    r('#1f6fc0', 0, 206, 256, 9);
    T('ទូរស័ព្ទ គ្រឿងបន្លាស់', 128, 211, 6, '#fff');
    poster(6, 100, 44, 74, 'phone', '#e8582c', 'បញ្ចុះតម្លៃ');
    glaze([64, 128, 192], '#d5dadd');
  });
  cell('gOptic', Q, Q, () => {
    room('#e9e3da', '#a99f90');
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 62;
      r('#fbf9f4', x, 44, 56, 128);
      E('rgba(130,125,110,.35)', x, 44, 56, 128);
      for (let j = 0; j < 7; j++) {
        r('#cfc6b6', x + 1, 58 + j * 17, 54, 1.4);
        for (let k = 0; k < 4; k++) {
          const a = x + 5 + k * 13,
            b = 53 + j * 17;
          g.strokeStyle = pick(['#17181b', '#5b2f1c', '#8d2a35', '#24476f', '#777']);
          g.lineWidth = 1.1;
          g.beginPath();
          g.ellipse(a + 2, b, 2.4, 1.9, 0, 0, TAU);
          g.moveTo(a + 9.4, b);
          g.ellipse(a + 7, b, 2.4, 1.9, 0, 0, TAU);
          g.stroke();
        }
      }
    }
    tube(30, 32, 70);
    tube(150, 32, 70);
    person(132, 232, 1.52, '#f2f2f2');
    gv(70, 178, 130, 50, '#f7f7f7', '#c9c9c6');
    r('#c01f38', 70, 186, 130, 5);
    poster(10, 96, 46, 78, 'eye', '#c4163c', 'វ៉ែនតា');
    T('30%', 214, 116, 30, 'rgba(255,255,255,.92)', 60);
    T('ពិនិត្យភ្នែក', 214, 142, 12, 'rgba(255,255,255,.92)', 64);
    glaze([84, 172], '#a91b34');
  });
  cell('gPharm', Q, Q, () => {
    room('#eef3f0', '#c8cdc8');
    rack(4, 42, 120, 132, 6, [0, 0, 4, 1], 0.72, '#f4f6f4');
    rack(132, 42, 120, 132, 6, [0, 0, 4, 2], 0.72, '#f4f6f4');
    for (const x of [20, 100, 180]) tube(x, 30, 56);
    person(118, 228, 1.55, '#fbfbfb', '#2b3340');
    person(196, 242, 1.66, '#b54a62', '#3a2f3a', '#8a5a3c');
    r('#fff', 40, 180, 150, 62);
    gv(40, 180, 150, 62, '#fafcfb', '#ccd6d0');
    r('#0f9a55', 40, 206, 150, 8);
    r('#bfe0ee', 42, 183, 146, 20);
    row(44, 202, 140, 15, [0, 4], 0.7);
    shade(0.45);
  });
  cell('gBank', Q, Q, () => {
    gv(0, 0, 256, 256, '#1c5fa4', '#0f3e74');
    r('#0c2f59', 0, 0, 256, 34);
    T('អេធីអឹម  ATM 24H', 128, 18, 18, '#fff', 230);
    E('rgba(160,190,230,.6)', 20, 8, 216, 20);
    for (const x of [46, 146]) {
      gv(x, 48, 66, 208, '#eef2f5', '#b8c2ca');
      H(196, x, 48, 66, 208);
      r('#17303f', x + 10, 62, 46, 34);
      gv(x + 12, 64, 42, 30, '#2f86d8', '#123c78');
      E('#2a5a90', x + 12, 64, 42, 30);
      r('#59636b', x + 12, 104, 26, 22);
      for (let i = 0; i < 12; i++) r('#e4e8ea', x + 14 + (i % 3) * 8, 106 + ((i / 3) | 0) * 5, 6, 3.6);
      r('#27a567', x + 43, 106, 13, 5);
      r('#22282d', x + 8, 136, 50, 9);
      r('#0f161b', x + 12, 139, 42, 2.6);
      picture(g, 'atm', x + 33, 184, 20, R);
    }
    gh(0, 34, 40, 222, 'rgba(0,0,0,.4)', 'rgba(0,0,0,0)');
    glaze([4, 126, 252], '#dfe4e7', 34);
  });
  cell('gSlide', Q, Q, () => {
    room('#c9beac', '#a89c88');
    r('#8a5c38', 30, 172, 90, 44);
    r('#a8744a', 26, 168, 98, 6);
    r('#22262b', 58, 146, 30, 20);
    poster(150, 70, 44, 58, 'house', '#3b7fb8', 'ជួល');
    person(94, 230, 1.45, '#e4e6ea', '#2c3444');
    person(190, 234, 1.52, '#3c4a63');
    tube(96, 40, 64);
    shade(0.8);
    r('rgba(255,255,255,.32)', 0, 126, 256, 13);
    T('ស្វាគមន៍', 64, 133, 9, 'rgba(255,255,255,.95)');
    T('WELCOME', 192, 133, 8, 'rgba(255,255,255,.95)');
    glaze([4, 66, 128, 190, 252], '#b9c0c4');
    for (const x of [120, 136]) {
      r('#2b3034', x - 1, 128, 2.4, 26);
    }
  });
  // open rooms
  cell('gStore', Q, Q, () => {
    room('#b7a88c', '#8b8070');
    rack(4, 34, 74, 150, 6);
    rack(88, 34, 80, 150, 6);
    fridge(178, 62, 36, 132, '#c9281f');
    fridge(216, 62, 36, 132, '#1f63b0');
    hang(26, 4, 172, 34, 1.1);
    person(120, 238, 1.63, '#e6b83a', '#30405c');
    for (let i = 0; i < 6; i++) {
      const x = 6 + i * 17,
        c = pick(GC);
      r(c, x, 202 + (i & 1) * 3, 16, 14);
      r('rgba(0,0,0,.35)', x + 2, 205, 12, 2.4);
      r('rgba(0,0,0,.3)', x + 2, 210, 12, 2.4);
    }
    gv(134, 196, 66, 50, '#d3a467', '#8d6538');
    r('#e6bd84', 131, 193, 72, 4);
    row(136, 193, 54, 17, [4, 3, 1], 0.9);
    for (let i = 0; i < 5; i++) {
      r('#e8dfc8', 8 + i * 22, 226, 20, 20);
      r(pick(GC), 11 + i * 22, 232, 14, 7);
      r('rgba(0,0,0,.25)', 8 + i * 22, 244, 20, 2);
    }
    tube(40, 24, 60);
    tube(150, 24, 60);
    shade(0.75);
  });
  cell('gHalf', Q, Q, () => {
    room('#c6b78f', '#9a8d78', '#5f9a90');
    mop(0, 128, 256, 84, '#e3e6df', 'rgba(90,96,90,.5)');
    r('#a9b0b3', 10, 156, 104, 5);
    gv(10, 161, 104, 56, '#8d9598', '#43484a');
    for (const [x, w] of [
      [24, 20],
      [56, 24],
      [88, 18],
    ]) {
      gh(x - w / 2, 136, w, 20, '#8b9194', '#eef1f2', '#7b8184');
      disc('#dfe3e4', x, 136, w / 2, 3);
      lampG(x, 126, 16, '235,240,242', 0.55);
    }
    rack(14, 66, 92, 44, 2, [1, 4, 1], 0.9, '#a9794a');
    r('#17324a', 128, 52, 66, 60);
    T('តារាងមុខម្ហូប', 161, 60, 8, '#ffe27a', 60);
    for (let i = 0; i < 7; i++) {
      r('#e9eef0', 133, 68 + i * 6, 26 + R() * 12, 1.7);
      r('#ffd45a', 178, 68 + i * 6, 11, 1.7);
    }
    poster(202, 54, 44, 58, 'bowl', '#d5402f', 'ឆ្ងាញ់');
    person(70, 220, 1.45, '#c94b3a', '#333c4e', '#7c4f35', { arm: 6 });
    person(216, 242, 1.52, '#5b8fbf', '#2d3440', '#8a5a3c', { sit: 1 });
    r('#c8cdd0', 164, 198, 52, 4);
    r('#5a5f62', 188, 202, 3, 34);
    disc('#f2f2ee', 180, 196, 7, 2.2);
    r('#c8322c', 172, 188, 3, 9);
    bulb(60, 38);
    bulb(190, 38);
    tube(100, 26, 58);
    shade(0.75);
  });
  cell('gCafe', Q, Q, () => {
    room('#6f4b30', '#8f7a60');
    for (let i = 0; i < 24; i++) {
      r(i & 1 ? 'rgba(30,16,8,.32)' : 'rgba(210,150,96,.1)', i * 10.7, 22, 10, 190);
    }
    r('#22332b', 10, 44, 92, 66);
    T('កាហ្វេ', 36, 54, 11, '#f4ead2');
    for (let i = 0; i < 7; i++) {
      r('#d9d0b8', 16, 64 + i * 6, 24 + R() * 14, 1.6);
      r('#f0c46a', 46, 64 + i * 6, 8, 1.6);
      r('#d9d0b8', 62, 64 + i * 6, 20 + R() * 12, 1.6);
    }
    picture(g, 'coffee', 86, 56, 9, R);
    rack(118, 48, 126, 58, 3, [1, 4, 2, 4], 0.9, '#8b5a30');
    for (let i = 0; i < 26; i++) r(i & 1 ? '#8b5a34' : '#a06b3f', 6 + i * 6, 166, 5.6, 60);
    r('#e8ddc8', 2, 160, 164, 7);
    r('#fff', 2, 160, 164, 1.2);
    gv(24, 128, 44, 32, '#e2e5e7', '#6d7478');
    r('#1f2326', 30, 146, 32, 12);
    disc('#c9382e', 36, 136, 2);
    r('#2e2a27', 78, 138, 16, 22);
    disc('#7c5333', 86, 136, 7, 8);
    r('#1c1f23', 128, 138, 24, 17);
    E('#234058', 130, 140, 20, 13);
    person(108, 228, 1.55, '#2e4a3e', '#222', '#8a5a3c');
    r('#6b4526', 188, 190, 52, 4);
    r('#2f2015', 212, 194, 4, 40);
    person(230, 244, 1.52, '#d8d3c8', '#38435a', '#7c4f35', { sit: 1 });
    r('#6b4526', 176, 206, 18, 3);
    r('#33241a', 178, 209, 2, 30);
    r('#33241a', 190, 209, 2, 30);
    for (const x of [34, 84, 134, 206]) bulb(x, 36);
    shade(0.7);
  });
  cell('gTools', Q, Q, () => {
    room('#a49c8c', '#6e675c');
    r('#7d7f7c', 6, 34, 150, 100);
    for (let x = 9; x < 154; x += 5) for (let y = 38; y < 132; y += 5) r('rgba(0,0,0,.28)', x, y, 1, 1);
    for (let i = 0; i < 26; i++) {
      const x = 9 + (i % 13) * 11,
        y = 40 + ((i / 13) | 0) * 46,
        c = pick(['#d23a28', '#e8b11f', '#2a62a8', '#22262a', '#c9772e']);
      r('#c9d0d4', x + 2, y, 2.4, 22 + R() * 8);
      r(c, x + 1, y + 20, 4.6, 15);
      if (i % 3 === 0) r('#aab2b7', x - 1, y - 1, 9, 5);
    }
    hang(28, 160, 252, 60, 0.8);
    rack(164, 92, 86, 92, 4, [0, 2, 4, 1], 1, '#8d6a44');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) tyre(20 + i * 26, 236 - j * 17, 13, 7.4);
    tyre(148, 226, 17);
    tyre(158, 206, 14);
    person(126, 234, 1.52, '#3f4d63', '#1f2733', '#7c4f35');
    bike(204, 246, 1.68, '#2a5fa5');
    tube(50, 28, 60);
    shade(0.75);
    over(n.dirt, 0, 180, 256, 76, 1);
  });
  cell('gBuild', Q, Q, () => {
    room('#aaa79c', '#857c6e');
    rack(6, 38, 108, 116, 4, [4, 2, 0], 1.7, '#7c8286');
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 3; j++) {
        const x = 122 + i * 18,
          y = 92 - j * 20;
        r('#c8ced1', x, y, 15, 17);
        r(pick(['#e8b22a', '#d5402f', '#2f7fc4', '#3f9a55', '#f2f2ee']), x, y + 5, 15, 8);
        r('rgba(0,0,0,.3)', x + 12, y, 3, 17);
      }
    for (let i = 0; i < 16; i++) gh(124 + i * 4, 104, 3.6, 118, '#f2f4f4', i % 3 ? '#a9c4d6' : '#c9772e', '#6d747a');
    for (let i = 0; i < 4; i++) {
      r(i & 1 ? '#b9b19e' : '#c9c1ab', 6, 224 - i * 14, 62, 13);
      r('#2f62a0', 22, 227 - i * 14, 28, 7);
      r('rgba(0,0,0,.35)', 6, 236 - i * 14, 62, 1.6);
    }
    for (let i = 0; i < 4; i++) {
      r(['#fff', '#d9e2e6', '#fafafa', '#cfdde2'][i], 198 + i * 13, 166, 12, 56);
      r('rgba(0,0,0,.3)', 208 + i * 13, 166, 2, 56);
    }
    person(104, 238, 1.57, '#8f3b2c', '#2a3342', '#7c4f35');
    for (let i = 0; i < 5; i++) {
      g.strokeStyle = ['#d5402f', '#2c2f33', '#e8b22a', '#2f7fc4', '#3f9a55'][i];
      g.lineWidth = 3.4;
      g.beginPath();
      g.arc(82 + i * 9, 214, 7, 0, TAU);
      g.stroke();
    }
    tube(90, 28, 72);
    shade(0.8);
    over(n.dirt, 0, 170, 256, 86, 1);
  });
  cell('gCloth', Q, Q, () => {
    room('#e2d4c6', '#a9977f');
    for (const [y, l] of [
      [44, 58],
      [118, 74],
    ]) {
      r('#8e9498', 4, y - 2, 248, 2);
      for (let i = 6; i < 246; i += rr(6, 9)) {
        const w = rr(7, 12),
          c = pick([
            '#d8436b',
            '#2f5d9e',
            '#e9d9c2',
            '#1f2126',
            '#7a9e57',
            '#e3a53a',
            '#8d5ba5',
            '#f4f1ea',
            '#b43a2c',
            '#4b9fb0',
            '#e78fb0',
          ]),
          L2 = l * rr(0.7, 1);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(i + w * 0.3, y);
        g.lineTo(i, y + 7);
        g.lineTo(i + 1, y + L2);
        g.lineTo(i + w - 1, y + L2 - 1);
        g.lineTo(i + w, y + 7);
        g.lineTo(i + w * 0.7, y);
        g.fill();
        r('rgba(0,0,0,.28)', i + w * 0.72, y + 6, w * 0.24, L2 - 7);
        r('rgba(255,255,255,.22)', i + w * 0.2, y + 6, w * 0.12, L2 - 9);
        if (R() < 0.4) for (let j = 12; j < L2 - 4; j += 6) disc('rgba(255,255,255,.5)', i + w * 0.45, y + j, 1.2);
      }
    }
    for (const x of [36, 212]) {
      r('#caa98d', x - 1.2, 226, 2.4, 20);
      g.fillStyle = x < 99 ? '#c92f55' : '#2d4f86';
      g.beginPath();
      g.moveTo(x - 9, 160);
      g.lineTo(x + 9, 160);
      g.lineTo(x + 7, 188);
      g.lineTo(x + 14, 228);
      g.lineTo(x - 14, 228);
      g.lineTo(x - 7, 188);
      g.fill();
      disc('#e6c7a8', x, 151, 5, 7);
    }
    r('#c89a68', 78, 206, 100, 30);
    r('#dcb486', 76, 202, 104, 5);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) r(pick(GC), 80 + i * 11, 198 - j * 3.4, 10, 3);
    person(128, 238, 1.49, '#edb7c4', '#444', '#8a5a3c');
    tube(24, 28, 80);
    tube(150, 28, 80);
    shade(0.6);
  });
  cell('gFurn', Q, Q, () => {
    room('#cdb994', '#97866c');
    const W = '#7c4522',
      W2 = '#a4642f';
    for (const [x, w] of [
      [8, 58],
      [74, 50],
    ]) {
      gv(x, 58, w, 152, W2, W);
      r('rgba(0,0,0,.5)', x + w / 2 - 0.5, 62, 1, 144);
      for (const a of [x + 4, x + w / 2 + 3]) {
        g.strokeStyle = 'rgba(40,16,4,.6)';
        g.lineWidth = 1.2;
        g.strokeRect(a, 66, w / 2 - 8, 60);
        g.strokeRect(a, 134, w / 2 - 8, 66);
      }
      disc('#e0b44a', x + w / 2 - 4, 132, 1.4);
      disc('#e0b44a', x + w / 2 + 4, 132, 1.4);
    }
    picture(g, 'sofa', 186, 200, 58, R);
    r('#5a2f16', 134, 76, 52, 60);
    r('#a9c4d0', 138, 80, 44, 52);
    r('rgba(255,255,255,.4)', 144, 80, 9, 52);
    r(W2, 200, 96, 48, 5);
    r(W, 204, 101, 4, 60);
    r(W, 240, 101, 4, 60);
    disc('#e9dcc0', 224, 90, 9, 8);
    for (let i = 0; i < 4; i++) {
      r(W2, 20 + i * 24, 216, 18, 4);
      r(W, 21 + i * 24, 220, 2.6, 24);
      r(W, 34 + i * 24, 220, 2.6, 24);
      r(W, 34 + i * 24, 194, 2.6, 24);
    }
    bulb(60, 30);
    bulb(170, 34);
    tube(96, 26, 60);
    shade(0.75);
  });
  cell('gWater', Q, Q, () => {
    room('#c4d4d8', '#8f9490', '#4f8db0');
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 9; i++) {
        const x = 6 + i * 17,
          y = 232 - j * 34;
        gh(x, y - 26, 15, 26, '#2a7fb8', '#bfe6fa', '#4aa6d8', '#1f6fa8');
        r('#8ccbe8', x + 5, y - 32, 5, 7);
        r('#1c5fa8', x + 4.6, y - 33.6, 5.8, 3);
        r('rgba(10,60,100,.45)', x, y - 17, 15, 1.6);
        r('#f4fafd', x + 3, y - 14, 9, 8);
        r('rgba(0,0,0,.4)', x, y, 15, 1.4);
      }
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 7; j++) {
        r('#dfeef5', 164 + i * 17, 222 - j * 12, 16, 11);
        r(pick(['#2f8fd0', '#36a8a0']), 164 + i * 17, 226 - j * 12, 16, 4);
      }
    r('#eef2f3', 176, 70, 60, 54);
    for (let i = 0; i < 3; i++) {
      gh(182 + i * 18, 78, 12, 40, '#8fa0a8', '#f4f7f8', '#7e8e96');
    }
    person(206, 244, 1.55, '#2f8fd0', '#2a3342', '#7c4f35');
    tube(60, 34, 72);
    shade(0.7);
  });
  cell('gSalon', Q, Q, () => {
    room('#eed9d6', '#b7a79c');
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 82;
      r('#d9b45a', x, 56, 56, 82);
      gv(x + 3, 59, 50, 76, '#dfe9ee', '#8ea3ae');
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.beginPath();
      g.moveTo(x + 12, 59);
      g.lineTo(x + 26, 59);
      g.lineTo(x + 10, 135);
      g.lineTo(x + 3, 135);
      g.fill();
      O(0.06, 0.6, x + 3, 59, 50, 76);
      r('#f6efe9', x - 4, 146, 64, 6);
      row(x - 2, 146, 58, 15, [1, 4, 1], 0.7);
      r('#222428', x + 14, 182, 30, 24);
      r('#30343a', x + 18, 158, 22, 30);
      r('#9aa1a5', x + 27, 206, 4, 24);
      disc('#7d858a', x + 29, 232, 13, 3);
    }
    person(66, 228, 1.49, '#c7577a', '#2b2b33');
    person(200, 222, 1.38, '#efe7dc', '#333', '#8a5a3c', { sit: 1 });
    tube(30, 34, 70);
    tube(150, 34, 70);
    shade(0.5);
  });
  // ================= upper storeys, plaster tinted by vertex colour
  const M = 512,
    G1 = '#4d7a63',
    W1 = '#84552f';
  cell('uGreen', M, M, () => {
    wear(0.8);
    louvre(80, 56, 46, 194, G1, '#26392f');
    louvre(130, 56, 46, 194, G1, '#26392f');
    frame(77, 53, 102, 200, 4, '#dcd8cc');
    win(18, 82, 42, 86, 2, '#d8d5ca', '#c9b48c');
    win(197, 82, 42, 86, 2, '#d8d5ca', '#c9b48c');
  });
  cell('uBrown', M, M, () => {
    wear(0.8);
    louvre(24, 62, 40, 190, W1, '#3a2110');
    louvre(67, 62, 40, 190, W1, '#3a2110');
    frame(21, 59, 89, 196, 4, '#e2ddd0');
    win(136, 88, 92, 88, 3, '#5f3c22', '#d8d2c4');
    acU(188, 22);
  });
  cell('uSlide', M, M, () => {
    wear(0.6);
    H(80, 30, 46, 196, 208);
    sky(34, 50, 188, 202);
    curtain(36, 52, 44, 198, '#d9cbb0');
    curtain(176, 52, 44, 198, '#d9cbb0');
    g.fillStyle = 'rgba(170,200,220,.18)';
    g.fillRect(34, 50, 188, 202);
    O(0.14, 0.2, 34, 50, 188, 202);
    frame(34, 50, 188, 202, 4, '#c6cbce');
    for (const x of [80, 127, 174]) {
      gh(x - 2.5, 50, 5, 202, '#fff', '#c6cbce', '#80878b');
      H(180, x - 2.5, 50, 5, 202);
    }
    r('#33383b', 121, 146, 2, 18);
    r('#33383b', 131, 146, 2, 18);
  });
  cell('uArch', M, M, () => {
    wear(0.7);
    for (const x of [32, 146]) {
      const path = (c, a, y1) => {
        c.beginPath();
        c.arc(x + 39, 92, a, Math.PI, 0);
        c.lineTo(x + 39 + a, y1);
        c.lineTo(x + 39 - a, y1);
        c.fill();
      };
      h.fillStyle = 'rgb(196,196,196)';
      path(h, 48, 254);
      g.fillStyle = 'rgba(40,34,26,.4)';
      path(g, 49.5, 256);
      g.fillStyle = '#fbf8f0';
      path(g, 47, 254);
      h.fillStyle = 'rgb(80,80,80)';
      path(h, 38, 250);
      g.save();
      g.beginPath();
      g.arc(x + 39, 92, 38, Math.PI, 0);
      g.lineTo(x + 77, 250);
      g.lineTo(x + 1, 250);
      g.clip();
      sky(x, 52, 78, 200);
      curtain(x + 1, 90, 20, 162, '#c9a77c');
      curtain(x + 57, 90, 20, 162, '#c9a77c');
      r('rgba(0,0,0,.5)', x, 52, 78, 4);
      g.restore();
      for (const [a, b, c, d] of [
        [x + 37, 54, 4, 198],
        [x, 90, 78, 4],
        [x, 172, 78, 3],
      ]) {
        r('#f1ede2', a, b, c, d);
        r('rgba(0,0,0,.35)', a, b + (c > d ? d : 0), c > d ? c : 1, c > d ? 1.4 : d);
        H(170, a, b, c, d);
      }
      r('#f6f2e8', x + 33, 40, 12, 14);
      H(210, x + 33, 40, 12, 14);
      drip(x - 6, 200, 10, 50);
    }
  });
  cell('uCurtain', M, M, () => {
    r('#b4babd', 0, 0, 256, 256);
    H(160, 0, 0, 256, 256);
    O(0.35, 0.5, 0, 0, 256, 256);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const x = i * 64 + 2.6,
          y = j * 85.3 + 2.6;
        H(110, x, y, 59, 80);
        sky(x, y, 59, 80);
        if (R() < 0.35) {
          r('rgba(214,206,190,.5)', x, y, 59, 16 + R() * 44);
          for (let k = 0; k < 60; k += 3) r('rgba(90,84,74,.2)', x, y + k, 59, 0.8);
        }
        g.fillStyle = 'rgba(40,96,132,.3)';
        g.fillRect(x, y, 59, 80);
      }
    over(n.streak, 0, 0, 256, 256, 0.35);
  });
  const grid = (x, y, w, hh, st) => {
    for (let i = 0; i <= w; i += st) {
      gh(x + i - 0.9, y, 1.8, hh, '#fafafa', '#8c9092');
      H(205, x + i - 0.9, y, 1.8, hh);
    }
    for (const b of [y, y + hh / 2, y + hh - 1.6]) {
      r('#e6e8e8', x - 2, b, w + 4, 1.8);
      H(205, x - 2, b, w + 4, 1.8);
    }
    over(n.rustS, x, y, w, hh, 0.6);
  };
  cell('uGrille', M, M, () => {
    wear(1.1);
    for (const x of [26, 148]) {
      win(x, 78, 82, 98, 2, '#cfd3d4', x < 99 ? '#a9c0c8' : null);
      grid(x - 2, 74, 86, 106, 7.2);
    }
    acU(36, 196, 1, 56);
    line('#d9d6cc', 2.4, [236, 0], [236, 256]);
  });
  cell('uLaundry', M, M, () => {
    wear(1.2);
    win(20, 76, 82, 96, 2, '#b9a684', '#c2616b');
    r('#4b3522', 134, 58, 70, 198);
    r('#7e5b3d', 138, 62, 62, 194);
    H(100, 134, 58, 70, 198);
    for (const y of [68, 160])
      for (const x of [143, 171]) {
        r('rgba(0,0,0,.35)', x, y, 24, 84);
        r('#8a6545', x + 2, y + 2, 20, 80);
        H(150, x + 2, y + 2, 20, 80);
      }
    line('#2b2b2b', 0.9, [0, 114], [60, 121], [134, 116], [256, 112]);
    for (let i = 0; i < 13; i++) {
      const x = 6 + i * 9.4 + R() * 3,
        w = rr(7, 13),
        l = rr(24, 50),
        c = pick(GC);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x, 118);
      g.lineTo(x + w, 118);
      g.lineTo(x + w + rr(-1, 1.5), 118 + l);
      g.lineTo(x + rr(-1.5, 1), 118 + l);
      g.fill();
      r('rgba(0,0,0,.22)', x + w * 0.6, 119, w * 0.3, l - 2);
      r('rgba(255,255,255,.2)', x + 1, 119, w * 0.16, l - 2);
      H(170, x, 118, w, l);
    }
  });
  cell('uBand', M, M, () => {
    wear(0.7);
    win(10, 74, 236, 96, 5, '#d3d8db', '#e4ddcc');
    r('rgba(255,255,255,.35)', 0, 204, 256, 1);
    r('rgba(0,0,0,.25)', 0, 205.6, 256, 3);
    H(90, 0, 205, 256, 3);
    acU(202, 210, 0.9, 20);
  });
  // sides and backs
  cell('sPlain', M, M, () => {
    over(n.peel, 0, 120, 256, 136, 0.4, 0.8);
    wear(1.5);
    wear(0.8);
    over(n.mould, 0, 0, 256, 256, 0.5);
    over(n.moss, 0, 190, 256, 66, 0.8);
    line('#cfcac0', 3, [40, 0], [40, 256]);
    r('rgba(0,0,0,.3)', 41.6, 0, 1.6, 256);
  });
  cell('sWin', M, M, () => {
    wear(1.4);
    over(n.mould, 0, 0, 256, 140, 0.5);
    win(48, 90, 46, 60, 2, '#bfc3c4');
    win(160, 90, 46, 60, 2, '#bfc3c4', '#b5a48a');
    grid(46, 88, 50, 64, 7);
    acU(162, 186, 0.9, 40);
  });
  cell('sBack', M, M, () => {
    wear(1.5);
    over(n.mould, 0, 0, 256, 200, 0.6);
    win(22, 80, 54, 74, 2, '#aeb2b2');
    grid(20, 78, 58, 78, 7);
    roller('#717c80', 120, 88, 50, 168, 0.8);
    win(196, 82, 34, 38, 1);
    line('#a7aaa8', 6, [104, 0], [104, 256]);
    r('rgba(0,0,0,.35)', 107, 0, 2, 256);
    H(200, 101, 0, 6, 256);
    acU(190, 152, 1, 60);
  });
  cell('sBrick', M, M, () => {
    r('#a89f90', 0, 0, 256, 256);
    H(90, 0, 0, 256, 256);
    for (let y = 0; y < 256; y += 8)
      for (let x = ((y / 8) & 1) * -10.7; x < 256; x += 21.33) {
        const k = R();
        r(['#b4603f', '#a85536', '#c06c49', '#b2643f', '#9a4c33', '#c67a55'][(k * 6) | 0], x + 0.8, y + 0.8, 19.8, 6.5);
        r('rgba(255,220,180,.16)', x + 0.8, y + 0.8, 19.8, 1);
        r('rgba(0,0,0,.2)', x + 0.8, y + 6.2, 19.8, 1.1);
        const v = (150 + R() * 50) | 0;
        H(v, x + 0.8, y + 0.8, 19.8, 6.5);
        if (R() < 0.1) r('rgba(60,34,24,.35)', x + 4, y + 2, R() * 14, 4);
      }
    over(n.dirt, 0, 0, 256, 256, 0.9);
    over(n.streak, 0, 0, 256, 256, 0.6);
  });
  // blocks
  cell('bApt', M, M, () => {
    wear(0.4);
    win(18, 50, 88, 204, 2, '#cdd2d4', '#dcd0b8');
    win(140, 80, 94, 96, 2, '#cdd2d4', '#dcd0b8');
    acU(164, 200, 1, 26);
  });
  cell('bHotel', M, M, () => {
    wear(0.35);
    r('#d2c092', 0, 0, 256, 32);
    r('rgba(0,0,0,.25)', 0, 32, 256, 2.4);
    r('rgba(255,255,255,.35)', 0, 0, 256, 1.4);
    H(180, 0, 0, 256, 32);
    win(38, 60, 180, 146, 3, '#7a5d36', '#e6d8b8');
    r('#d2c092', 26, 216, 204, 10);
    H(190, 26, 216, 204, 10);
  });
  cell('bSchool', M, M, () => {
    wear(0.5);
    r('#cfa64e', 0, 212, 256, 44);
    over(n.dirt, 0, 212, 256, 44, 1);
    r('rgba(0,0,0,.25)', 0, 211, 256, 1.4);
    win(16, 68, 64, 88, 3, '#dfe3e5');
    win(98, 68, 64, 88, 3, '#dfe3e5');
    grid(14, 66, 68, 92, 8);
    grid(96, 66, 68, 92, 8);
    louvre(181, 56, 28, 198, '#3a7ba4', '#1c4259');
    louvre(210, 56, 28, 198, '#3a7ba4', '#1c4259');
  });
  cell('bOffice', M, M, () => {
    wear(0.3);
    H(96, 0, 50, 256, 156);
    for (let i = 0; i < 4; i++) {
      sky(i * 64, 52, 64, 152);
      if (R() < 0.5) r('rgba(226,222,210,.45)', i * 64, 52, 64, 30 + R() * 60);
    }
    for (let i = 0; i < 5; i++) {
      gh(i * 64 - 3, 52, 6, 152, '#fff', '#c8cdd0', '#8a9094');
      H(190, i * 64 - 3, 52, 6, 152);
    }
    r('#d5d9da', 0, 48, 256, 5);
    r('rgba(0,0,0,.4)', 0, 53, 256, 3);
    r('#d5d9da', 0, 200, 256, 6);
    r('rgba(0,0,0,.25)', 0, 206, 256, 3);
    drip(0, 209, 250, 30, 0.25);
  });
  // texture sheets
  cell('tile', M, M, () => {
    r('#5b5550', 0, 0, 256, 256);
    H(40, 0, 0, 256, 256);
    for (let y = 0; y < 256; y += 12.8)
      for (let x = 0; x < 256; x += 12.8) {
        const v = (190 + R() * 60) | 0;
        gh(
          x + 0.4,
          y,
          12,
          11.6,
          `rgb(${(v * 0.72) | 0},${(v * 0.7) | 0},${(v * 0.68) | 0})`,
          `rgb(${v},${v - 5},${v - 9})`,
          `rgb(${(v * 0.7) | 0},${(v * 0.68) | 0},${(v * 0.66) | 0})`,
        );
        gv(x + 0.4, y, 12, 11.6, 'rgba(0,0,0,.4)', 'rgba(0,0,0,0)', 'rgba(255,255,255,.12)');
        const q = h.createLinearGradient(x, 0, x + 12.8, 0);
        q.addColorStop(0, 'rgb(80,80,80)');
        q.addColorStop(0.5, 'rgb(220,220,220)');
        q.addColorStop(1, 'rgb(80,80,80)');
        h.fillStyle = q;
        h.fillRect(x, y, 12.8, 11.4);
      }
    over(n.dirt, 0, 0, 256, 256, 0.8);
    over(n.mould, 0, 0, 256, 256, 0.7);
  });
  cell('vFront', M, M, () => {
    wear(0.5);
    r('#d6ccb6', 0, 124, 256, 11);
    r('rgba(0,0,0,.3)', 0, 135, 256, 3);
    H(200, 0, 124, 256, 11);
    louvre(26, 158, 32, 96, '#6d4a2e', '#33200f');
    louvre(59, 158, 32, 96, '#6d4a2e', '#33200f');
    win(118, 162, 112, 60, 3, '#e4e6e6', '#d6c7a6');
    win(26, 30, 74, 66, 2, '#e4e6e6', '#d6c7a6');
    win(140, 24, 92, 98, 3, '#e4e6e6', '#d6c7a6');
    acU(104, 44, 0.7, 40);
  });
  cell('vSide', M, M, () => {
    wear(1);
    for (const [x, y, w, q] of [
      [60, 34, 42, 58],
      [160, 34, 42, 58],
      [60, 164, 42, 58],
      [172, 164, 30, 38],
    ])
      win(x, y, w, q, 2, '#e0e3e3');
    r('#d6ccb6', 0, 124, 256, 9);
    r('rgba(0,0,0,.3)', 0, 133, 256, 3);
    H(200, 0, 124, 256, 9);
    line('#d8d5cc', 3, [18, 0], [18, 256]);
  });
  cell('scaff', M, M, () => {
    r('#37896a', 0, 0, 256, 256);
    O(0.7, 0, 0, 0, 256, 256);
    for (let i = 0; i < 256; i += 2) {
      r('rgba(0,40,24,.25)', i, 0, 0.7, 256);
      r('rgba(200,255,226,.13)', 0, i, 256, 0.7);
    }
    for (let i = 0; i < 9; i++) {
      const x = R() * 256;
      gh(x, 0, 22, 256, 'rgba(0,30,18,0)', 'rgba(0,30,18,.32)', 'rgba(220,255,236,.18)', 'rgba(0,30,18,0)');
    }
    for (let i = 0; i < 5; i++) {
      r('rgba(40,34,20,.5)', i * 60 + 6, 0, 3.4, 256);
      r('rgba(40,34,20,.42)', 0, i * 62 + 8, 256, 3);
    }
    r('rgba(230,240,230,.5)', 0, 0, 256, 1.4);
    over(n.dirt, 0, 0, 256, 256, 1);
    over(n.fade, 0, 0, 256, 256, 0.5);
  });
  cell('metalDoor', M, M, () => {
    wear(0.8);
    roller('#7d8b96', 56, 40, 144, 216, 0.8);
    r('#5c676f', 50, 28, 156, 14);
    r('rgba(0,0,0,.4)', 50, 42, 156, 3);
    H(210, 50, 28, 156, 14);
    for (const x of [50, 200]) {
      r('#59636b', x, 42, 6, 214);
      H(200, x, 42, 6, 214);
    }
    r('#2e3336', 116, 234, 24, 5);
  });
  cell('iSide', M, M, () => {
    gv(0, 0, 256, 256, '#6b604e', '#a8997e', '#8a7c65');
    rack(4, 60, 248, 176, 6, [0, 1, 2, 3, 4], 0.8);
    hang(52, 2, 252, 26, 1);
    r('#5a5044', 0, 238, 256, 18);
  });
  cell('iWall', M, M, () => {
    r('#d8cfbb', 0, 0, 256, 256);
    wear(1);
    r('#7fa79f', 0, 168, 256, 88);
    over(n.dirt, 0, 168, 256, 88, 1);
    r('rgba(0,0,0,.3)', 0, 167, 256, 1.6);
    poster(36, 76, 46, 64, 'plant', '#3b7fb8', 'ឆ្នាំថ្មី');
    poster(148, 84, 32, 42, 'gold', '#b3261e');
    r('#efe9dc', 104, 90, 24, 30);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) r('#777', 107 + i * 4, 98 + j * 4, 2, 2);
    r('#8b2b20', 206, 70, 34, 44);
    r('#e0b440', 210, 76, 26, 34);
    disc('#ff5a3a', 217, 106, 1.6);
    disc('#ff5a3a', 229, 106, 1.6);
    r('#f0ede4', 20, 0, 3, 168);
    r('#f4f4f0', 14, 120, 14, 18);
  });
  cell('iFloor', M, M, () => {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        r((i + j) & 1 ? '#b7a88f' : '#cfc5b1', i * 32, j * 32, 32, 32);
        r(`rgba(70,50,30,${R() * 0.14})`, i * 32, j * 32, 32, 32);
        g.strokeStyle = 'rgba(120,70,46,.35)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(i * 32 + 16, j * 32 + 16, 9, 0, TAU);
        g.stroke();
        r('rgba(50,42,32,.45)', i * 32, j * 32, 32, 0.8);
        r('rgba(50,42,32,.45)', i * 32, j * 32, 0.8, 32);
      }
    over(n.dirt, 0, 0, 256, 256, 1);
    O(0.45, 0, 0, 0, 256, 256);
  });
  cell('cPeel', M, M, () => {
    over(n.peelE, 0, 0, 256, 256, 0.8);
    over(n.peel, 0, 0, 256, 256, 0.9);
    wear(1.3);
  });
  cell('fruit', M, M, () => {
    const cs = [
      ['#d63a28', '#ff8a5c'],
      ['#e88c1a', '#ffd07a'],
      ['#7ca336', '#c8e07a'],
      ['#ecc52e', '#fff0a0'],
      ['#8d2148', '#d8688c'],
      ['#4f7f2e', '#a4c86a'],
    ];
    r('#3a2414', 0, 0, 256, 256);
    H(40, 0, 0, 256, 256);
    for (let k = 0; k < 6; k++) {
      const X = (k % 3) * 85.33,
        Y = ((k / 3) | 0) * 128;
      g.save();
      g.beginPath();
      g.rect(X, Y, 85.33, 128);
      g.clip();
      h.save();
      h.beginPath();
      h.rect(X, Y, 85.33, 128);
      h.clip();
      const s = [8, 8.6, 6.4, 10, 6, 11][k];
      for (let y = 0; y < 136; y += s * 1.35)
        for (let x = ((y / s / 1.35) & 1) * s; x < 94; x += s * 1.86) {
          const a = X + x + rr(-1.6, 1.6),
            b = Y + y + rr(-1.6, 1.6),
            ry = k === 5 ? s * 1.1 : s;
          const q = g.createRadialGradient(a - s * 0.35, b - s * 0.4, s * 0.1, a, b, s * 1.1);
          q.addColorStop(0, cs[k][1]);
          q.addColorStop(0.5, cs[k][0]);
          q.addColorStop(1, '#2a160c');
          g.fillStyle = q;
          g.beginPath();
          g.ellipse(a, b, s, ry, 0, 0, TAU);
          g.fill();
          if (k === 5)
            for (let t = -2; t < 3; t++)
              line('rgba(20,50,10,.5)', 1.1, [a + t * 3.4, b - s * 0.9], [a + t * 4.2, b], [a + t * 3.4, b + s * 0.9]);
          disc('rgba(255,255,255,.55)', a - s * 0.35, b - s * 0.45, s * 0.16, s * 0.11);
          const w = h.createRadialGradient(a, b, 0, a, b, s);
          w.addColorStop(0, 'rgb(230,230,230)');
          w.addColorStop(0.7, 'rgb(165,165,165)');
          w.addColorStop(1, 'rgb(50,50,50)');
          h.fillStyle = w;
          h.beginPath();
          h.ellipse(a, b, s, ry, 0, 0, TAU);
          h.fill();
        }
      g.restore();
      h.restore();
    }
    O(0.45, 0, 0, 0, 256, 256);
  });
  // railings (cut out)
  const bar = (x, y, w, hh, c, c2) => {
    gh(x, y, w, hh, '#ffffff', c, c2);
  };
  cell(
    'rBars',
    M,
    M / 2,
    () => {
      for (let x = 3; x < 256; x += 8.4) {
        bar(x, 20, 2.7, 226, '#d8dcdd', '#83898c');
        for (const y of [92, 170]) disc('#cdd1d2', x + 1.35, y, 2.6, 7);
      }
      for (const [y, t] of [
        [4, 20],
        [236, 14],
        [44, 7],
      ])
        gv(0, y, 256, t, '#fff', '#d5d9da', '#7d8386');
      O(0.4, 0.5, 0, 0, 256, 256);
      g.globalCompositeOperation = 'source-atop';
      over(n.rustS, 0, 0, 256, 256, 0.7);
      over(n.dirt, 0, 0, 256, 256, 0.6);
    },
    1,
  );
  cell(
    'rGold',
    M,
    M / 2,
    () => {
      for (let x = 3; x < 256; x += 14.2) bar(x, 20, 2.8, 226, '#4a3b26', '#1d160d');
      g.lineWidth = 3;
      for (let x = 17; x < 256; x += 28.4) {
        for (const [y, a] of [
          [84, 1],
          [178, -1],
        ]) {
          g.strokeStyle = '#b58d38';
          g.beginPath();
          g.ellipse(x - 4, y, 4.4, 17 * a * a, 0, 0, TAU);
          g.moveTo(x + 8, y);
          g.ellipse(x + 5.6, y, 4.4, 17, 0, 0, TAU);
          g.stroke();
        }
        disc('#e2bd62', x + 0.8, 131, 4, 9);
      }
      for (const [y, t] of [
        [4, 20],
        [236, 14],
      ])
        gv(0, y, 256, t, '#8a744c', '#4a3b26', '#1d160d');
      O(0.42, 0.5, 0, 0, 256, 256);
    },
    1,
  );
  cell(
    'rBalus',
    M,
    M / 2,
    () => {
      for (const [y, t] of [
        [0, 40],
        [222, 34],
      ]) {
        gv(0, y, 256, t, '#fff', '#efeade', '#a59d8c');
        H(180, 0, y, 256, t);
      }
      for (let x = 10.7; x < 256; x += 21.33) {
        g.save();
        g.beginPath();
        g.moveTo(x - 4, 38);
        g.bezierCurveTo(x - 3, 96, x - 9.4, 120, x - 8.4, 168);
        g.bezierCurveTo(x - 8, 190, x - 4, 200, x - 6.6, 224);
        g.lineTo(x + 6.6, 224);
        g.bezierCurveTo(x + 4, 200, x + 8, 190, x + 8.4, 168);
        g.bezierCurveTo(x + 9.4, 120, x + 3, 96, x + 4, 38);
        g.clip();
        gh(x - 9, 38, 18, 188, '#b7ae9c', '#fffdf6', '#e8e2d2', '#7f7768');
        for (const y of [52, 96, 206]) r('rgba(60,50,36,.35)', x - 9, y, 18, 3);
        g.restore();
        const q = h.createLinearGradient(x - 9, 0, x + 9, 0);
        q.addColorStop(0, 'rgb(60,60,60)');
        q.addColorStop(0.5, 'rgb(220,220,220)');
        q.addColorStop(1, 'rgb(60,60,60)');
        h.fillStyle = q;
        h.fillRect(x - 9, 38, 18, 186);
      }
      g.globalCompositeOperation = 'source-atop';
      over(n.streak, 0, 0, 256, 256, 0.8);
      over(n.mould, 0, 0, 256, 256, 0.7);
    },
    1,
  );
  cell(
    'rGlass',
    M,
    M / 2,
    () => {
      gv(0, 22, 256, 226, '#a9c6cf', '#6f95a2', '#4f7480');
      g.fillStyle = 'rgba(255,255,255,.2)';
      for (const x of [20, 120, 190]) {
        g.beginPath();
        g.moveTo(x + 30, 22);
        g.lineTo(x + 52, 22);
        g.lineTo(x + 18, 248);
        g.lineTo(x - 4, 248);
        g.fill();
      }
      O(0.1, 0.3, 0, 0, 256, 256);
      gv(0, 2, 256, 20, '#fff', '#c9ced1', '#777d80');
      H(190, 0, 2, 256, 20);
      for (let x = 0; x < 256; x += 63) {
        gh(x, 22, 5, 226, '#fff', '#b9c0c4', '#70777b');
        H(200, x, 22, 5, 226);
      }
    },
    1,
  );
  cell(
    'rMesh',
    M,
    M / 2,
    () => {
      g.lineWidth = 2.4;
      for (let i = -40; i < 300; i += 12.8) {
        line('#a4adb1', 2.2, [i, 16], [i + 40, 246]);
        line('#6d777c', 2.2, [i + 40, 16], [i, 246]);
      }
      for (let x = 0; x < 256; x += 64) bar(x, 6, 4, 244, '#7b868b', '#434a4e');
      for (const [y, t] of [
        [4, 18],
        [238, 14],
      ])
        gv(0, y, 256, t, '#a7b0b4', '#606b70', '#3a4145');
      O(0.55, 0.4, 0, 0, 256, 256);
      g.globalCompositeOperation = 'source-atop';
      over(n.rust, 0, 0, 256, 256, 0.8);
    },
    1,
  );
  cell(
    'leaf',
    M,
    M / 2,
    () => {
      for (let i = 0; i < 90; i++) {
        const a = R(),
          x = 128 + (R() - 0.5) * 200 * (1 - a * 0.4),
          y = 236 - a * 210,
          l = rr(26, 46);
        g.save();
        g.translate(128 + (x - 128) * 0.5, y + 16);
        g.scale(0.5, 1);
        g.rotate((x - 128) / 60 + rr(-0.5, 0.5));
        const c = pick(['#3d6f2c', '#4f8a35', '#2c5522', '#6b9d42', '#83ad50']);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(-8, -l * 0.5, 0, -l);
        g.quadraticCurveTo(8, -l * 0.5, 0, 0);
        g.fill();
        line('rgba(220,240,170,.5)', 0.8, [0, -2], [0, -l + 4]);
        g.restore();
      }
      line('#4c3a24', 3, [128, 256], [128, 150]);
    },
    1,
  );
  // small 256 px cells
  const Z = 256;
  cell('stripe', Z, Z, () => {
    for (let i = 0; i < 8; i++) r(i & 1 ? '#fbfaf5' : '#8f8f8f', i * 32, 0, 32, 256);
    over(n.dirt, 0, 0, 256, 256, 1);
    over(n.fade, 0, 0, 256, 256, 0.4);
    for (let i = 0; i < 5; i++)
      gv(0, 20 + i * 50, 256, 16, 'rgba(0,0,0,0)', 'rgba(0,0,0,.12)', 'rgba(255,255,255,.12)', 'rgba(0,0,0,0)');
  });
  cell(
    'crate',
    Z,
    Z,
    () => {
      gv(0, 0, 256, 256, '#f2f2f2', '#c9c9c9');
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++) {
          g.beginPath();
          g.roundRect(14 + i * 39.5, 78 + j * 54, 27, 38, 5);
          g.fill();
          H(70, 11 + i * 39.5, 75 + j * 54, 33, 44);
        }
      g.beginPath();
      g.roundRect(88, 20, 80, 26, 10);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      r('rgba(255,255,255,.5)', 0, 0, 256, 8);
      r('rgba(0,0,0,.25)', 0, 60, 256, 5);
      H(190, 0, 0, 256, 12);
      H(190, 0, 60, 256, 8);
      g.globalCompositeOperation = 'source-atop';
      over(n.dirt, 0, 0, 256, 256, 1);
      O(0.45, 0, 0, 0, 256, 256);
    },
    1,
  );
  cell('lattice', Z, Z, () => {
    r('#ddd7c9', 0, 0, 256, 256);
    H(180, 0, 0, 256, 256);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 64,
          y = j * 64;
        for (const [a, b] of [
          [6, 6],
          [36, 6],
          [6, 36],
          [36, 36],
        ]) {
          r('#2b2722', x + a, y + b, 22, 22);
          H(40, x + a, y + b, 22, 22);
          g.fillStyle = '#ddd7c9';
          g.beginPath();
          g.moveTo(x + 32, y + 18);
          g.lineTo(x + 46, y + 32);
          g.lineTo(x + 32, y + 46);
          g.lineTo(x + 18, y + 32);
          g.fill();
          gv(x + a, y + b, 22, 8, 'rgba(0,0,0,.6)', 'rgba(0,0,0,0)');
        }
      }
    over(n.streak, 0, 0, 256, 256, 1);
  });
  cell('acBox', Z, Z, () => {
    r('#e4e4df', 0, 0, 256, 256);
    O(0.5, 0, 0, 0, 256, 256);
    g.save();
    g.translate(98, 128);
    disc('#2f3335', 0, 0, 92);
    disc('#55595b', 0, 0, 84);
    for (let i = 0; i < 5; i++) {
      g.rotate(TAU / 5);
      g.fillStyle = '#26292b';
      g.beginPath();
      g.ellipse(0, -42, 26, 40, 0.5, 0, TAU);
      g.fill();
    }
    g.strokeStyle = '#d8dad8';
    g.lineWidth = 2.6;
    for (let i = 14; i < 92; i += 11) {
      g.beginPath();
      g.arc(0, 0, i, 0, TAU);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      g.rotate(TAU / 8);
      r('#d8dad8', -1.6, 0, 3.2, 90);
    }
    g.restore();
    for (let i = 0; i < 12; i++) r('rgba(0,0,0,.3)', 204, 60 + i * 12, 38, 4);
    r('#3f7fc0', 206, 26, 34, 10);
    over(n.rustS, 0, 0, 256, 256, 1);
    over(n.dirt, 0, 0, 256, 256, 1);
  });
  cell(
    'chairB',
    Z,
    Z,
    () => {
      gv(0, 0, 256, 256, '#fff', '#dadada');
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.roundRect(30 + i * 29.5, 56, 15, 150, 7);
        g.fill();
      }
      for (const [x, a] of [
        [0, 1],
        [256, -1],
      ]) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + a * 44, 0);
        g.quadraticCurveTo(x, 0, x, 60);
        g.fill();
      }
      O(0.38, 0, 0, 0, 256, 256);
    },
    1,
  );
  cell('goods', Z, Z, () => {
    rack(0, 0, 256, 256, 3, [1, 1, 2, 4, 3], 2.6);
  });
  cell(
    'cloth',
    Z,
    Z,
    () => {
      for (let i = 0; i < 9; i++) {
        const c = pick([
            '#d8436b',
            '#2f5d9e',
            '#e9d9c2',
            '#1f2126',
            '#7a9e57',
            '#e3a53a',
            '#8d5ba5',
            '#f4f1ea',
            '#b43a2c',
            '#4b9fb0',
          ]),
          x = i * 28 + 2,
          w = 27,
          l = rr(170, 240);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(x + 9, 14);
        g.lineTo(x, 34);
        g.lineTo(x + 2, l);
        g.lineTo(x + w - 2, l - 4);
        g.lineTo(x + w, 34);
        g.lineTo(x + 18, 14);
        g.fill();
        g.globalCompositeOperation = 'source-atop';
        r('rgba(0,0,0,.25)', x + 19, 20, 6, l);
        r('rgba(255,255,255,.22)', x + 6, 30, 3, l);
        g.globalCompositeOperation = 'source-over';
      }
      r('#aeb4b8', 0, 8, 256, 7);
    },
    1,
  );
  cell('case', Z, Z, () => {
    gv(0, 0, 256, 256, '#7d5a35', '#c79a5e');
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 7; i++) picture(g, ['bread', 'fruit', 'cake'][k], 22 + i * 35, 48 + k * 82, 19, R);
      r('#dfe6e9', 0, 78 + k * 82, 256, 5);
    }
    g.fillStyle = 'rgba(210,232,242,.22)';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,.3)';
    g.beginPath();
    g.moveTo(60, 0);
    g.lineTo(110, 0);
    g.lineTo(40, 256);
    g.lineTo(0, 256);
    g.lineTo(0, 200);
    g.fill();
    O(0.1, 0.1, 0, 0, 256, 256);
  });
  cell('gCol', Z, Z, () => {
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = (214 + R() * 34) | 0;
        r(`rgb(${v},${v - 3},${v - 8})`, i * 64, j * 64, 64, 64);
        over(n.dirt, i * 64, j * 64, 64, 64, 0.35);
        r('rgba(80,70,56,.7)', i * 64, j * 64, 64, 2);
        r('rgba(80,70,56,.7)', i * 64, j * 64, 2, 64);
        H(70, i * 64, j * 64, 64, 3);
        H(70, i * 64, j * 64, 3, 64);
      }
    O(0.22, 0, 0, 0, 256, 256);
  });
  // flat swatches with their own shine: glossy plastic, steel, rubber, painted metal
  const sw = (name, ro, me, c = '#fff') =>
    cell(name, 64, 64, () => {
      r(c, 0, 0, 256, 256);
      O(ro, me, 0, 0, 256, 256);
    });
  gutter = 12;
  sw('pGloss', 0.34, 0);
  sw('pSteel', 0.32, 0.85);
  sw('pRubber', 0.82, 0);
  sw('pEnamel', 0.42, 0.25);
  sw('pMatte', 0.86, 0);
  cell('pLamp', 64, 64, () => {
    r('#ffffff', 0, 0, 256, 256);
    E('#eef4ff', -40, -40, 336, 336);
  });
  // normals from the painted heights
  const D = S / 2,
    src = h.getImageData(0, 0, D, D).data,
    nc = mk(D, D),
    im = nc.ctx.createImageData(D, D),
    d = im.data,
    px = new Uint32Array(d.buffer),
    HT = new Uint8Array(D * D);
  for (let i = 0; i < HT.length; i++) HT[i] = src[i * 4];
  px.fill(0xffff8080);
  for (let y = 1; y < D - 1; y++)
    for (let i = y * D + 1, m = i + D - 2; i < m; i++) {
      const dx = HT[i - 1] - HT[i + 1],
        dy = HT[i + D] - HT[i - D];
      if (dx || dy) {
        const a = dx * 0.012,
          b = dy * 0.012,
          l = 127 / Math.sqrt(a * a + b * b + 1);
        px[i] = 0xff000000 | ((128 + l) << 16) | ((128 + b * l) << 8) | ((128 + a * l) & 255);
      }
    }
  nc.ctx.putImageData(im, 0, 0);
  return {
    map: tex(g.canvas, true),
    orm: tex(o.canvas, false),
    nor: tex(nc, false),
    emi: tex(e.canvas, true, false, 4),
    uv,
  };
}

// ------------------------------------------------------------------ signs
// Khmer, English, background, text, shop front, picture, goods line. The first 24 keep their numbers: other modules refer to them.
export const SHOPS = [
  ['កាហ្វេ ផ្កាយព្រឹក', 'MORNING STAR COFFEE', '#3b2417', '#f4d9a4', 'gCafe', 'coffee', 'កាហ្វេទឹកដោះគោ • តែបៃតង'],
  ['ហាងកាហ្វេ ទន្លេ', 'TONLE COFFEE', '#0f5a52', '#ffffff', 'gCafe', 'iced', 'កាហ្វេ • តែ • ទឹកក្រឡុក'],
  ['ទូរស័ព្ទដៃ រស្មី', 'REAKSMEY PHONE SHOP', '#1467b3', '#ffffff', 'gPhone', 'phone', 'លក់ • ជួសជុល • ស៊ីមកាត'],
  ['ហាងទូរស័ព្ទ មករា', 'MAKARA MOBILE', '#e8582c', '#ffffff', 'gPhone', 'phone', 'គ្រឿងបន្លាស់ទូរស័ព្ទ'],
  ['ជួសជុលម៉ូតូ វិចិត្រ', 'MOTORBIKE REPAIR', '#c7202b', '#fff2c4', 'gTools', 'moto', 'ប្តូរប្រេង • ប៉ះកង់'],
  ['កង់ឡាន ប្រេងម៉ាស៊ីន', 'TYRES & ENGINE OIL', '#f0b91e', '#1c1c1c', 'gTools', 'tyre', 'សំបកកង់ • អាគុយ • ប្រេង'],
  ['គុយទាវ យាយម៉ៅ', 'NOODLE SOUP', '#d8372a', '#ffe36b', 'gHalf', 'bowl', 'គុយទាវ • មីឆា • បបរ'],
  ['បាយសាច់ជ្រូក', 'RICE & GRILLED PORK', '#f6e7c1', '#b3261e', 'gHalf', 'grill', 'បើកពីព្រឹក ៥:៣០'],
  ['ឱសថស្ថាន សុខភាព', 'PHARMACY', '#0b8a4a', '#ffffff', 'gPharm', 'pills', 'ថ្នាំពេទ្យ • សម្ភារៈពេទ្យ'],
  ['ដេប៉ូលក់អង្ករ', 'RICE DEPOT', '#1f6b34', '#ffe27a', 'gStore', 'rice', 'អង្ករផ្កាម្លិះ • លក់ដុំរាយ'],
  ['គ្រឿងសំណង់ មានជ័យ', 'HARDWARE', '#173f7c', '#ffd23c', 'gBuild', 'build', 'ស៊ីម៉ងត៍ • ដែក • ទុយោ'],
  ['កាត់ដេរ បុប្ផា', 'TAILOR', '#a43a74', '#ffffff', 'gCloth', 'scissors', 'សម្លៀកបំពាក់បុរស នារី'],
  ['កែសម្ផស្ស ចាន់ធី', 'BEAUTY SALON', '#e88aa9', '#5b1636', 'gSalon', 'spa', 'អ៊ុតសក់ • ផាត់មុខ'],
  ['លាងឡាន លាងម៉ូតូ', 'CAR & MOTO WASH', '#1c91c9', '#ffffff', 'gGate', 'moto', 'បើកជារៀងរាល់ថ្ងៃ'],
  ['ម៉ាត ២៤ ម៉ោង', 'MINI MART 24H', '#f7f7f2', '#0a7c43', 'gStore', 'fruit', 'ភេសជ្ជៈ • នំ • ទឹកកក'],
  ['គ្រឿងសង្ហារិម', 'FURNITURE', '#6c4323', '#ffffff', 'gFurn', 'sofa', 'តុ • ទូ • គ្រែ • សាឡុង'],
  ['គ្លីនិកធ្មេញ', 'DENTAL CLINIC', '#f3f8fa', '#1572a8', 'gSlide', 'tooth', 'ពិគ្រោះដោយឥតគិតថ្លៃ'],
  ['សៀវភៅ សម្ភារៈសិក្សា', 'BOOKS & STATIONERY', '#2b4aa0', '#ffffff', 'gStore', 'book', 'ថតចម្លង • បោះពុម្ព'],
  ['មាស ពេជ្រ សុវណ្ណ', 'GOLD & JEWELLERY', '#a3161c', '#f5cf62', 'gPhone', 'gold', 'ទិញចូល • លក់ចេញ'],
  ['ទឹកសុទ្ធ ទឹកកក', 'WATER & ICE', '#dff1fa', '#1261a4', 'gWater', 'ice', 'ដឹកជូនដល់ផ្ទះ'],
  ['បោកអ៊ុត', 'LAUNDRY', '#57b7c9', '#ffffff', 'gHalf', 'shirt', '១គីឡូ ២៥០០៛'],
  ['ហាងនំប៉័ង', 'BAKERY', '#f3c87a', '#5a2e10', 'gCafe', 'bread', 'នំប៉័ង • នំខេក'],
  ['កុំព្យូទ័រ', 'COMPUTER REPAIR', '#23272e', '#59d0ff', 'gPhone', 'laptop', 'ជួសជុល • បញ្ចូលកម្មវិធី'],
  ['ភេសជ្ជៈ ត្រជាក់', 'COLD DRINKS', '#e33a2f', '#ffffff', 'gStore', 'iced', 'ទឹកអំពៅ • ទឹកដូង'],
  ['វ៉ែនតា ភ្នែកភ្លឺ', 'BRIGHT EYE OPTIC', '#c4163c', '#ffffff', 'gOptic', 'eye', 'ពិនិត្យភ្នែកដោយឥតគិតថ្លៃ'],
  ['ម៉ាត ភូមិថ្មី', 'PHUM THMEY MART', '#0d7f8c', '#ffffff', 'gStore', 'fruit', 'ទំនិញប្រើប្រាស់ប្រចាំថ្ងៃ'],
  ['ដេប៉ូ ស៊ីម៉ងត៍ ដែក', 'CEMENT & STEEL DEPOT', '#e7e3d6', '#b3261e', 'gBuild', 'steel', 'ឥដ្ឋ • ខ្សាច់ • ដែក'],
  ['ឱសថស្ថាន មេត្តា', 'METTA PHARMACY', '#f4f8f4', '#0b8a4a', 'gPharm', 'pills', 'បើក ២៤ ម៉ោង'],
  ['សម្លៀកបំពាក់ នារី', 'LADIES FASHION', '#f1b8c8', '#8c1d4a', 'gCloth', 'shirt', 'ម៉ូដថ្មីៗ បញ្ចុះតម្លៃ'],
  ['ដេប៉ូទឹកសុទ្ធ ស្រះចក', 'WATER DELIVERY', '#1b6fb5', '#ffffff', 'gWater', 'water', 'ដឹកជញ្ជូនរហ័ស'],
  ['ហាងបាយ បងស្រី', 'BONG SREY RESTAURANT', '#8f1f1c', '#ffe9b0', 'gHalf', 'grill', 'សម្លម្ជូរ • ឆាក្តៅ'],
  ['ថ្នាលកូនឈើ បៃតង', 'GREEN NURSERY', '#2f7a34', '#fff7d0', 'gGate', 'plant', 'កូនឈើ • ផ្កា • ដី'],
  ['ម៉ាស៊ីនត្រជាក់', 'AIR-CON SERVICE', '#1a4f9a', '#ffffff', 'gTools', 'fan', 'លាង • ដំឡើង • ជួសជុល'],
  ['ហាងថ្នាំលាប ឥន្ទធនូ', 'RAINBOW PAINT', '#fbf6e6', '#2358a8', 'gBuild', 'paint', 'ថ្នាំលាបផ្ទះ ថ្នាំការពារច្រែះ'],
  ['ហាងថតរូប អនុស្សា', 'PHOTO STUDIO', '#2c2a4a', '#ffd778', 'gSlide', 'cam', 'ថតរូប • កាត់ត'],
  ['មួកសុវត្ថិភាព', 'HELMET SHOP', '#f3d02f', '#1c1c1c', 'gStore', 'helmet', 'មួក • អាវភ្លៀង'],
  ['ម៉ាស៊ីនដកប្រាក់', 'CASH MACHINE 24H', '#134a86', '#ffffff', 'gBank', 'atm', 'បម្រើ ២៤ ម៉ោង'],
  ['ដេប៉ូផ្លែឈើ ដំណាក់', 'FRUIT DEPOT', '#f08a24', '#ffffff', 'gStore', 'fruit', 'ផ្លែឈើស្រស់រាល់ថ្ងៃ'],
  ['ដែក អ៊ីណុក ហេង', 'STEEL & INOX DOORS', '#4b5560', '#ffffff', 'gTools', 'steel', 'ទ្វារ • របង • បង្អួច'],
  ['នំខួបកំណើត', 'BIRTHDAY CAKES', '#fbdde6', '#b02a5b', 'gCafe', 'cake', 'ទទួលកុម្ម៉ង់'],
  ['ប្តូរប្រេង លាងម៉ូតូ', 'OIL CHANGE', '#1f2329', '#f7b500', 'gTools', 'oil', 'ប្រេងម៉ាស៊ីនគ្រប់ប្រភេទ'],
  ['អចលនទ្រព្យ បឹងថ្មី', 'LAND & HOUSE AGENCY', '#0f3f6b', '#f5d36a', 'gSlide', 'house', 'ទិញ • លក់ • ជួល'],
  ['សាឡន អ៊ុតសក់ លីណា', 'LINA HAIR SALON', '#efe2ee', '#6b2a7a', 'gSalon', 'spa', 'កាត់សក់ • អ៊ុតសក់'],
  ['ម្ហូបខ្មែរ ដើមអម្ពិល', 'TAMARIND TREE FOOD', '#e9d9a8', '#6a2a14', 'gHalf', 'bowl', 'សាច់អាំង • បុកល្ហុង'],
  ['គ្រឿងបន្លាស់ម៉ូតូ', 'MOTO SPARE PARTS', '#0e8f4f', '#fff34a', 'gTools', 'tyre', 'គ្រឿងបន្លាស់សុទ្ធ'],
  ['ហាងសៀវភៅ កុមារ', 'TOYS & SCHOOL', '#f6c12d', '#c02a24', 'gStore', 'book', 'ប្រដាប់លេង • សៀវភៅ'],
  ['អង្ករ គ្រឿងទេស', 'RICE & GROCERY', '#b7372b', '#fff6d6', 'gStore', 'rice', 'ម្សៅស៊ុប • ប្រេងឆា'],
  ['ឡានជួល ដឹកទំនិញ', 'TRUCK FOR HIRE', '#f2f2ee', '#1d4f91', 'gGate', 'tyre', 'ដឹកទំនិញទូទាំងប្រទេស'],
  ['ទូរទស្សន៍ ទូទឹកកក', 'HOME ELECTRICAL', '#d11f2f', '#ffffff', 'gFurn', 'fan', 'ទិញរាយបង់រំលោះ'],
  ['ទឹកអំពៅ ទឹកក្រូច', 'SUGAR CANE & ORANGE', '#7cb52f', '#ffffff', 'gStore', 'iced', 'ស្រស់ៗ ត្រជាក់ៗ'],
];
const hexRgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
  lum = c => {
    const [r, g, b] = hexRgb(c);
    return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
  };
export function signAtlas(R) {
  const SW = 4096,
    SH = 3072,
    n = noise(),
    cv = mk(SW, SH),
    g = cv.ctx,
    em = mk(SW / 4, SH / 4).ctx,
    uv = {},
    slot = packer(SW, SH);
  em.fillStyle = '#000';
  em.fillRect(0, 0, SW, SH);
  const rr = (a, b) => a + (b - a) * R();
  const T = (s, cx, cy, size, color, W, font = K, w = 700, fx) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${w} ${size}px ${font}, sans-serif`;
    const m = g.measureText(s).width;
    if (m > W) g.font = `${w} ${(size = (size * W) / m)}px ${font}, sans-serif`;
    if (fx === 1) {
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillText(s, cx + size * 0.05, cy + size * 0.06);
    } else if (fx === 2) {
      g.lineJoin = 'round';
      g.lineWidth = size * 0.2;
      g.strokeStyle = lum(color) > 0.5 ? 'rgba(20,16,30,.85)' : '#fff';
      g.strokeText(s, cx, cy);
    }
    g.fillStyle = color;
    g.fillText(s, cx, cy);
    return Math.min(m, W);
  };
  const wear = (w, h, k = 1) => {
    const ov = (c, a, zx = 1, zy = 1) => {
      const sw = Math.min(512, w * 0.8 * zx),
        sH = Math.min(512, h * 0.8 * zy);
      g.globalAlpha = a;
      g.drawImage(c, R() * (512 - sw), R() * (512 - sH), sw, sH, 0, 0, w, h);
      g.globalAlpha = 1;
    };
    ov(n.fade, 0.55 * k * rr(0.3, 1));
    ov(n.streak, 0.55 * k, 1, 0.6);
    ov(n.dirt, 0.4 * k);
    if (R() < 0.35 * k) ov(n.rustS, 0.8);
    const q = g.createLinearGradient(0, h * 0.8, 0, h);
    q.addColorStop(0, 'rgba(60,48,34,0)');
    q.addColorStop(1, `rgba(60,48,34,${0.35 * k})`);
    g.fillStyle = q;
    g.fillRect(0, h * 0.8, w, h * 0.2);
  };
  const reg = (name, w, h, fn, vw = w, vh = h, glow = 0, k = 0.6) => {
    const at = slot(w, h);
    if (!at) return console.warn('sign atlas full', name);
    const [x, y] = at;
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    g.save();
    g.scale(w / vw, h / vh);
    fn(vw, vh);
    g.restore();
    if (k) wear(w, h, k);
    g.restore();
    if (glow) {
      em.fillStyle = `rgb(${(glow * 255) | 0},${(glow * 250) | 0},${(glow * 235) | 0})`;
      em.fillRect(x / 4 + 2, y / 4 + 2, w / 4 - 4, h / 4 - 4);
    }
    uv[name] = [(x + 3) / SW, 1 - (y + h - 3) / SH, (x + w - 3) / SW, 1 - (y + 3) / SH];
  };
  const bg = (c, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    },
    sky = (w, h, a, b) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    };
  const mix = (c, d, t) => {
    const a = hexRgb(c),
      b = hexRgb(d);
    return `rgb(${a.map((v, i) => (v + (b[i] - v) * t) | 0)})`;
  };
  const panel = (c, w, h, b = 7) => {
    bg('#fff', w, h);
    g.fillStyle = c;
    g.fillRect(b, b, w - 2 * b, h - 2 * b);
  };
  const back = (b, c, w, h, st) => {
    const q = g.createLinearGradient(0, 0, st === 1 ? w : 0, h);
    q.addColorStop(0, mix(b, '#ffffff', 0.16));
    q.addColorStop(0.55, b);
    q.addColorStop(1, mix(b, '#000000', 0.24));
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.13;
    g.fillStyle = c;
    if (st === 0) {
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.arc(w * 0.82, h * 1.1, h * (0.4 + i * 0.3), 0, TAU);
        g.lineWidth = h * 0.05;
        g.strokeStyle = c;
        g.stroke();
      }
    } else if (st === 1) {
      for (let i = -2; i < 9; i++) {
        g.beginPath();
        g.moveTo(i * w * 0.14, 0);
        g.lineTo(i * w * 0.14 + w * 0.06, 0);
        g.lineTo(i * w * 0.14 + w * 0.06 - h * 0.8, h);
        g.lineTo(i * w * 0.14 - h * 0.8, h);
        g.fill();
      }
    } else if (st === 2) {
      g.beginPath();
      g.moveTo(0, h);
      g.bezierCurveTo(w * 0.3, h * 0.45, w * 0.6, h * 1.05, w, h * 0.4);
      g.lineTo(w, h);
      g.fill();
    }
    g.globalAlpha = 1;
  };
  const arrow = (cx, cy, s, kind) => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 0.2;
    g.beginPath();
    if (kind === 'u') {
      g.moveTo(0.32, 0.55);
      g.lineTo(0.32, -0.12);
      g.arc(0, -0.12, 0.32, 0, Math.PI, true);
      g.lineTo(-0.32, 0.15);
      g.stroke();
      g.beginPath();
      g.moveTo(-0.62, 0.1);
      g.lineTo(-0.02, 0.1);
      g.lineTo(-0.32, 0.52);
      g.fill();
    } else {
      if (kind === 'r') g.rotate(Math.PI / 2);
      g.moveTo(0, 0.55);
      g.lineTo(0, -0.15);
      g.stroke();
      g.beginPath();
      g.moveTo(-0.34, -0.08);
      g.lineTo(0.34, -0.08);
      g.lineTo(0, -0.58);
      g.fill();
    }
    g.restore();
  };
  const FT = [
      [MO, 400],
      [K, 700],
      [BA, 700],
      [MO, 400],
      [K, 700],
    ],
    tel = i =>
      `០${1 + (i % 9)} ០០០ ០${String(((i * 7 + 12) % 90) + 10)}`.replace(
        /\d/g,
        d => '០១២៣៤៥៦៧៨៩'[d],
      ); /* not real numbers */
  SHOPS.forEach(([k, e, b, c, , pic, sub], i) =>
    reg(
      's' + i,
      816,
      204,
      (w, h) => {
        const st = i % 4,
          [f, fw] = FT[i % 5],
          fx = i % 3;
        back(b, c, w, h, i % 4);
        const dark = lum(b) < 0.55,
          accent = dark ? '#ffd84a' : '#c3271f';
        if (st === 3) {
          bg(b, w, h);
          g.fillStyle = c;
          g.fillRect(0, h - 34, w, 34);
          T(sub, w * 0.42, h - 16, 22, b, w * 0.6);
          T(tel(i), w * 0.84, h - 16, 23, b, w * 0.26);
          picture(g, pic, 88, 84, 66, R);
          T(k, 480, 58, 74, c, 600, f, fw, fx);
          T(e, 480, 132, 34, c, 560, K, 700);
        } else if (st === 2) {
          g.save();
          g.beginPath();
          g.moveTo(w - 210, 0);
          g.lineTo(w, 0);
          g.lineTo(w, h);
          g.lineTo(w - 270, h);
          g.fillStyle = mix(c, '#ffffff', 0.75);
          g.fill();
          g.restore();
          picture(g, pic, w - 112, h * 0.5, 82, R);
          T(k, 285, 64, 72, c, 520, f, fw, fx);
          T(e, 285, 134, 33, c, 500);
          T(sub, 285, 177, 23, accent, 500);
        } else if (st === 1) {
          g.lineWidth = 7;
          g.strokeStyle = c;
          g.strokeRect(9, 9, w - 18, h - 18);
          for (const X of [94, w - 94]) {
            g.fillStyle = 'rgba(255,255,255,.92)';
            g.beginPath();
            g.arc(X, h / 2, 68, 0, TAU);
            g.fill();
            picture(g, pic, X, h / 2, 50, R);
          }
          T(k, w / 2, 72, 72, c, 450, f, fw, fx);
          T(e, w / 2, 140, 32, accent, 440);
          T(tel(i), w / 2, 174, 20, c, 300);
        } else {
          picture(g, pic, 104, h * 0.52, 84, R);
          T(k, 500, 68, 78, c, 570, f, fw, fx || 1);
          g.fillStyle = c;
          g.fillRect(230, 112, 540, 3);
          T(e, 400, 146, 34, c, 340);
          T(tel(i), 690, 146, 24, accent, 190);
          T(sub, 500, 182, 21, c, 540);
        }
        // a printed skin on panels: seams, screws and the tubes behind a lightbox
        if (i % 3 === 0)
          for (let j = 1; j < 4; j++) {
            g.fillStyle = 'rgba(0,0,0,.28)';
            g.fillRect((w * j) / 4, 0, 1.5, h);
            g.fillStyle = 'rgba(255,255,255,.2)';
            g.fillRect((w * j) / 4 + 1.5, 0, 1.2, h);
          }
        if (i % 3 === 1)
          for (const Y of [h * 0.3, h * 0.72]) {
            const q = g.createLinearGradient(0, Y - 34, 0, Y + 34);
            q.addColorStop(0, 'rgba(255,255,255,0)');
            q.addColorStop(0.5, 'rgba(255,255,255,.16)');
            q.addColorStop(1, 'rgba(255,255,255,0)');
            g.fillStyle = q;
            g.fillRect(0, Y - 34, w, 68);
          }
        g.fillStyle = 'rgba(0,0,0,.35)';
        for (const [a, d] of [
          [0, 0],
          [0, h - 3],
        ])
          g.fillRect(a, d, w, 3);
        g.fillRect(0, 0, 3, h);
        g.fillRect(w - 3, 0, 3, h);
      },
      816,
      204,
      i % 3 === 1 ? 0.2 : 0,
      1,
    ),
  );
  const B = '#1455a4';
  for (let i = 0; i < 20; i++) {
    const q = i < 10 ? (i * 5 + 2) % 24 : 24 + (((i - 10) * 5) % 26),
      [k, e, b, c, , pic, sub] = SHOPS[q];
    reg(
      'v' + i,
      204,
      408,
      (w, h) => {
        back(b, c, w, h, i % 3);
        g.fillStyle = 'rgba(255,255,255,.93)';
        g.beginPath();
        if (i & 1) g.arc(102, 100, 78, 0, TAU);
        else g.roundRect(18, 20, 168, 160, 14);
        g.fill();
        picture(g, pic, 102, 100, 58, R);
        const [f, fw] = FT[i % 5],
          ws = k.split(' ');
        T(ws[0], 102, 218, 46, c, 184, f, fw, 1);
        T(ws.slice(1).join(' ') || sub.split(' • ')[0], 102, 272, 38, c, 184, f, fw);
        T(e, 102, 318, 22, c, 184);
        g.fillStyle = c;
        g.fillRect(0, 344, w, 64);
        T(tel(q), 102, 364, 23, b, 180);
        T(sub, 102, 391, 16, b, 188);
        g.strokeStyle = 'rgba(0,0,0,.4)';
        g.lineWidth = 5;
        g.strokeRect(0, 0, w, h);
      },
      204,
      408,
      i % 2 ? 0.2 : 0,
      0.9,
    );
  }
  reg(
    'bb0',
    384,
    512,
    (w, h) => {
      sky(w, h, '#2a7cc4', '#d7eefa');
      for (let i = 0; i < 6; i++) {
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.beginPath();
        g.ellipse(40 + i * 70, 210 + ((i * 37) % 50), 60, 14, 0, 0, TAU);
        g.fill();
      }
      sky;
      g.fillStyle = '#4e8f45';
      g.fillRect(0, 400, w, 112);
      for (let i = 0; i < 3; i++) {
        const X = 22 + i * 118,
          q = g.createLinearGradient(X, 0, X + 104, 0);
        q.addColorStop(0, '#fffaf0');
        q.addColorStop(1, '#d8cdb6');
        g.fillStyle = q;
        g.fillRect(X, 290, 104, 130);
        g.fillStyle = '#b5402b';
        g.beginPath();
        g.moveTo(X - 8, 292);
        g.lineTo(X + 52, 240);
        g.lineTo(X + 112, 292);
        g.fill();
        for (const [a, b] of [
          [12, 16],
          [58, 16],
          [58, 74],
        ]) {
          g.fillStyle = '#efe6d4';
          g.fillRect(X + a - 3, 290 + b - 3, 38, 40);
          g.fillStyle = '#36566b';
          g.fillRect(X + a, 290 + b, 32, 34);
          g.fillStyle = 'rgba(200,225,240,.5)';
          g.fillRect(X + a, 290 + b, 12, 34);
        }
        g.fillStyle = '#6b4a31';
        g.fillRect(X + 12, 366, 30, 54);
        g.fillStyle = 'rgba(0,0,0,.2)';
        g.fillRect(X, 352, 104, 5);
        for (let j = 0; j < 9; j++) {
          g.fillStyle = ['#2f6f2c', '#4f9340', '#3c7f35'][j % 3];
          g.beginPath();
          g.arc(X - 6 + j * 13, 424, 9, 0, TAU);
          g.fill();
        }
      }
      T('បុរី មេឃខៀវ', w / 2, 80, 64, '#fff', 340, MO, 400, 1);
      T('BOREY BLUE SKY', w / 2, 150, 36, '#fff', 330);
      T('ផ្ទះថ្មី ជិតផ្លូវជាតិ ៦', w / 2, 466, 32, '#fff', 340);
    },
    384,
    512,
    0.3,
  );
  reg(
    'bb1',
    384,
    512,
    (w, h) => {
      sky(w, h, '#5b3219', '#c98a45');
      g.globalAlpha = 0.2;
      for (let i = 0; i < 30; i++) {
        g.fillStyle = '#ffe0a8';
        g.beginPath();
        g.arc(R() * w, R() * h, R() * 26, 0, TAU);
        g.fill();
      }
      g.globalAlpha = 1;
      picture(g, 'coffee', 192, 320, 132, R);
      T('ហាងកាហ្វេ ទន្លេ', w / 2, 84, 54, '#ffe9c4', 340, MO, 400, 1);
      T('TONLE COFFEE', w / 2, 146, 34, '#fff', 330);
      T('បើកពីម៉ោង ៦ ព្រឹក', w / 2, 480, 30, '#fff', 330);
    },
    384,
    512,
    0.3,
  );
  reg(
    'cadtU',
    640,
    320,
    (w, h) => {
      panel(B, w, h, 8);
      T('CADT', 470, 82, 110, '#fff', 480);
      T('បណ្ឌិត្យសភាបច្ចេកវិទ្យា', 470, 172, 50, '#fff', 520);
      T('ឌីជីថលកម្ពុជា', 470, 236, 50, '#fff', 520);
      T('Cambodia Academy of Digital Technology', 470, 296, 28, '#fff', 540);
      T('200 m', 470, 344, 36, '#ffd84a', 300);
      arrow(108, 180, 170, 'u');
    },
    768,
    384,
    0,
    0.35,
  );
  reg(
    'cadtR',
    640,
    320,
    (w, h) => {
      panel(B, w, h, 8);
      T('CADT', 300, 86, 116, '#fff', 480);
      T('បណ្ឌិត្យសភាបច្ចេកវិទ្យា', 300, 182, 50, '#fff', 520);
      T('ឌីជីថលកម្ពុជា', 300, 250, 50, '#fff', 520);
      T('Cambodia Academy of Digital Technology', 300, 320, 28, '#fff', 540);
      arrow(660, 192, 160, 'r');
    },
    768,
    384,
    0,
    0.35,
  );
  reg(
    'dirA',
    512,
    256,
    (w, h) => {
      panel(B, w, h);
      T('ព្រែកលៀប', 230, 62, 58, '#fff', 340);
      T('Prek Leap', 230, 122, 42, '#fff', 340);
      T('2 km', 530, 90, 52, '#fff', 150);
      g.fillStyle = '#fff';
      g.fillRect(30, 158, w - 60, 4);
      T('សៀមរាប', 230, 208, 52, '#fff', 340);
      T('Siem Reap', 230, 264, 40, '#fff', 340);
      T('310 km', 530, 236, 48, '#fff', 160);
    },
    640,
    320,
    0,
    0.5,
  );
  reg(
    'dirB',
    512,
    256,
    (w, h) => {
      panel(B, w, h);
      T('រាជធានីភ្នំពេញ', 270, 110, 58, '#fff', 400);
      T('Phnom Penh', 270, 190, 46, '#fff', 380);
      arrow(560, 155, 120, 's');
      T('6 km', 270, 262, 40, '#fff', 300);
    },
    640,
    320,
    0,
    0.5,
  );
  reg(
    'bb2',
    512,
    256,
    (w, h) => {
      sky(w, h, '#0e6b46', '#2aa36b');
      picture(g, 'helmet', 112, 160, 104, R);
      T('បើកបរដោយសុវត្ថិភាព', 410, 120, 56, '#fff', 410, K, 700, 1);
      T('DRIVE SAFELY', 410, 205, 50, '#ffd23c', 400);
      T('ពាក់មួកសុវត្ថិភាព', 410, 268, 32, '#fff', 380);
    },
    640,
    320,
    0.25,
  );
  reg(
    'bb3',
    512,
    256,
    (w, h) => {
      sky(w, h, '#1b9ad6', '#e6f7ff');
      for (let i = 0; i < 24; i++) {
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.beginPath();
        g.arc(R() * w, R() * h, 2 + R() * 7, 0, TAU);
        g.fill();
      }
      picture(g, 'water', 138, 168, 118, R);
      T('ទឹកសុទ្ធ ដំណក់ថ្មី', 445, 120, 56, '#0b4a80', 350);
      T('DAMNOK WATER', 445, 200, 42, '#0b4a80', 340);
    },
    640,
    320,
    0.25,
  );
  const low3 = [
    [
      'hotel',
      1024,
      (w, h) => {
        back('#5a2b22', '#f5cf62', w, h, 0);
        T('សណ្ឋាគារ ពន្លឺទន្លេ', 170, 48, 42, '#f5cf62', 300, MO, 400, 1);
        T('RIVERLIGHT HOTEL', 412, 50, 26, '#fff', 180);
      },
    ],
    [
      'school',
      1024,
      (w, h) => {
        bg('#1f5a8f', w, h);
        T('សាលារៀន ចំណេះដឹងថ្មី', w / 2, 34, 42, '#fff', 480);
        T('NEW KNOWLEDGE SCHOOL', w / 2, 76, 22, '#ffe27a', 400);
      },
    ],
    [
      'whouse',
      1024,
      (w, h) => {
        bg('#f2f2ee', w, h);
        T('ឃ្លាំងទំនិញ', 150, 50, 46, '#223344', 250);
        T('WAREHOUSE', 380, 52, 40, '#b3261e', 230);
      },
    ],
  ];
  const dia = (name, fn) =>
    reg(name, 128, 128, w => {
      bg('#f5b81c', w, w);
      g.strokeStyle = g.fillStyle = '#17181a';
      g.lineWidth = 5;
      g.strokeRect(7, 7, w - 14, w - 14);
      g.translate(64, 64);
      g.rotate(Math.PI / 4);
      g.lineWidth = 12;
      fn();
    });
  for (const [name, w, fn] of low3) reg(name, w * 0.75, 144, fn, 512, 96);
  reg(
    'fuelBand',
    768,
    108,
    (w, h) => {
      bg('#f4f5f3', w, h);
      g.fillStyle = '#e77817';
      g.fillRect(0, 70, w, 26);
      T('ស្ថានីយប្រេងឥន្ធនៈ ផ្កាយថ្មី', 260, 36, 42, '#174a7c', 480);
      T('PHKAY THMEY FUEL', 640, 36, 28, '#e77817', 230);
    },
    768,
    96,
    0.3,
  );
  dia('wT', () => {
    g.fillRect(-6, -42, 12, 84);
    g.fillRect(0, -8, 34, 12);
  });
  dia('wU', () => {
    g.fillRect(10, -20, 11, 60);
    g.beginPath();
    g.arc(0, -20, 15, 0, Math.PI, true);
    g.stroke();
    g.fillRect(-21, -20, 11, 20);
    g.beginPath();
    g.moveTo(-32, -4);
    g.lineTo(1, -4);
    g.lineTo(-15, 22);
    g.fill();
  });
  dia('wPed', () => {
    g.beginPath();
    g.arc(0, -32, 9, 0, TAU);
    g.fill();
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(0, -22);
    g.lineTo(0, 8);
    g.lineTo(-14, 38);
    g.moveTo(0, 8);
    g.lineTo(16, 36);
    g.moveTo(-16, 0);
    g.lineTo(0, -14);
    g.lineTo(18, 0);
    g.stroke();
  });
  reg('km', 96, 128, (w, h) => {
    bg('#f5f3ec', w, h);
    g.fillStyle = '#c7202b';
    g.fillRect(0, 0, w, 42);
    T('NR 6', 48, 23, 30, '#fff', 84);
    T('គ.ម', 48, 66, 26, '#222', 80);
    T('8', 48, 100, 42, '#222', 80);
  });
  reg('white', 32, 32, (w, h) => bg('#fff', w, h), 32, 32, 0, 0);
  reg(
    'menu',
    408,
    144,
    (w, h) => {
      back('#fff6dc', '#c02a1e', w, h, 2);
      for (let i = 0; i < 4; i++) {
        const X = 52 + i * 101;
        picture(g, ['bowl', 'iced', 'grill', 'bread'][i], X, 52, 38, R);
        T(['គុយទាវ', 'ទឹកក្រឡុក', 'សាច់អាំង', 'នំប៉័ង'][i], X, 106, 19, '#b3261e', 94);
        T(['៨០០០៛', '៤០០០៛', '៦០០០៛', '៣០០០៛'][i], X, 130, 16, '#1c4f8f', 90);
      }
    },
    408,
    144,
    0,
    0.8,
  );
  reg(
    'fuelTotem',
    128,
    256,
    (w, h) => {
      bg('#174a7c', w, h);
      T('★', 96, 60, 84, '#ffb02e', 100);
      T('ផ្កាយថ្មី', 96, 130, 40, '#fff', 170);
      [
        ['EA 92', '4100'],
        ['EA 95', '4750'],
        ['DO', '3950'],
      ].forEach(([a, b], i) => {
        g.fillStyle = '#0d1620';
        g.fillRect(14, 170 + i * 68, 164, 56);
        T(a, 50, 200 + i * 68, 24, '#fff', 60);
        T(b, 126, 200 + i * 68, 34, '#ff5a3c', 90);
      });
    },
    192,
    384,
    0.4,
  );
  return { map: tex(cv, true), emi: tex(em.canvas, true, false, 4), uv };
}
// ------------------------------------------------------------------ roofing sheet, tileable: 8 ribs, side laps, screws, rust from the laps down
export function corrugated(R) {
  const S = 1024,
    n = noise(),
    W = 256,
    g = mk(S, S).ctx;
  g.scale(4, 4);
  g.fillStyle = '#dededb';
  g.fillRect(0, 0, W, W);
  const all = fn => {
    for (const a of [0, -W, W])
      for (const b of [0, -W, W]) {
        g.save();
        g.translate(a, b);
        fn();
        g.restore();
      }
  };
  for (let x = 0; x < W; x += 32) {
    const q = g.createLinearGradient(x, 0, x + 32, 0);
    q.addColorStop(0, 'rgba(0,0,0,.34)');
    q.addColorStop(0.3, 'rgba(255,255,255,.2)');
    q.addColorStop(0.6, 'rgba(255,255,255,.12)');
    q.addColorStop(1, 'rgba(0,0,0,.34)');
    g.fillStyle = q;
    g.fillRect(x, 0, 32, W);
  }
  for (const [c, a] of [
    [n.dirt, 0.9],
    [n.streak, 0.8],
    [n.rustS, 1],
  ]) {
    g.globalAlpha = a;
    g.drawImage(c, 0, 0, W, W);
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {
    const x = R() * W,
      y = R() * W,
      w = 6 + R() * 26,
      h = 30 + R() * 90;
    all(() => {
      g.globalAlpha = 0.75;
      g.drawImage(n.rust, i * 20, i * 13, 120, 200, x, y, w, h);
      g.globalAlpha = 1;
    });
  }
  for (const y of [0, 128]) {
    const q = g.createLinearGradient(0, y, 0, y + 10);
    q.addColorStop(0, 'rgba(0,0,0,.5)');
    q.addColorStop(0.25, 'rgba(0,0,0,.18)');
    q.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = q;
    g.fillRect(0, y, W, 10);
    for (let x = 16; x < W; x += 32) {
      g.fillStyle = 'rgba(94,48,24,.5)';
      g.fillRect(x - 1, y + 20, 2, 16);
      g.fillStyle = '#4b4d4e';
      g.beginPath();
      g.arc(x, y + 20, 1.5, 0, TAU);
      g.fill();
    }
  }
  const nc = mk(256, 4).ctx;
  for (let x = 0; x < W; x++) {
    const a = -Math.cos(((x % 32) / 32) * TAU + Math.PI / 2) * 0.85,
      l = Math.hypot(a, 1);
    nc.fillStyle = `rgb(${(128 + (127 * a) / l) | 0},128,${(128 + 127 / l) | 0})`;
    nc.fillRect(x, 0, 1, 4);
  }
  return { map: tex(g.canvas, true, true), nor: tex(nc.canvas, false, true) };
}
// ------------------------------------------------------------------ plaster and earth, tileable
export function plasterTex() {
  const S = 512,
    n = noise(),
    g = mk(S, S).ctx;
  g.fillStyle = '#f5f2ec';
  g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.2;
  g.drawImage(n.dirt, 0, 0);
  g.globalAlpha = 0.13;
  g.drawImage(n.peel, 0, 0);
  g.globalAlpha = 0.07;
  g.drawImage(n.mould, 0, 0);
  g.globalAlpha = 1;
  return tex(g.canvas, true, true);
}
export function soilTex(R) {
  const S = 1024,
    n = noise(),
    g = mk(S, S).ctx;
  g.fillStyle = '#dcd8d2';
  g.fillRect(0, 0, S, S);
  g.globalAlpha = 0.7;
  g.drawImage(n.dirt, 0, 0, S, S);
  g.globalAlpha = 0.4;
  g.drawImage(n.fade, 0, 0, S, S);
  g.globalAlpha = 1;
  for (let i = 0; i < 5200; i++) {
    const v = (R() * 150) | 0,
      x = R() * S,
      y = R() * S,
      s = 1 + R() * R() * 7;
    g.fillStyle = `rgba(${v},${(v * 0.9) | 0},${(v * 0.8) | 0},.5)`;
    g.beginPath();
    g.ellipse(x, y, s, s * 0.7, 0, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,250,240,.3)';
    g.fillRect(x - s * 0.5, y - s * 0.5, s * 0.6, s * 0.5);
  }
  return tex(g.canvas, true, true);
}
