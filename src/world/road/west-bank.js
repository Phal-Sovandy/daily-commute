// West route: National Road 5 at Kilometre 6, the cable-stayed bridge over the Tonle Sap, Sovann Machar Boulevard and its roundabout.
// Shops, clutter and concrete go into the street toolkit's buffers; smooth sculpted things (statue, planting, hulls, water edge) are built here with Geo.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { street } from './roadside.js';
import { canvas } from '../../core/kit.js';
import { makeTuktukLow, makeHatchLow } from '../../vehicles/cars.js';

const TAU = Math.PI * 2,
  { sin, cos, abs, min, max, hypot, atan2, PI, floor, ceil, round } = Math;
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  sm = (a, b, x) => {
    x = clamp((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  };
const KH = "'Kantumruy Pro'",
  MO = "'Moul'";

// ------------------------------------------------------------------ smooth geometry
class Geo {
  constructor() {
    this.p = [];
    this.n = [];
    this.t = [];
    this.c = [];
    this.i = [];
    this.m = new THREE.Matrix4();
    this.stack = [];
    this.v = new THREE.Vector3();
  }
  at(x, y, z, rot = 0, s = 1, tilt = 0, roll = 0) {
    this.m.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, rot, roll, 'YXZ')),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
    );
    return this;
  }
  push(x, y, z, rot = 0, s = 1, tilt = 0, roll = 0) {
    this.stack.push(this.m.clone());
    const a = this.m.clone();
    this.at(x, y, z, rot, s, tilt, roll);
    this.m.premultiply(a);
    return this;
  }
  pop() {
    this.m = this.stack.pop();
    return this;
  }
  // f(u,v) -> [x,y,z]; (d/du) x (d/dv) is the outside. closeU joins the seam, nrm(p,u,v) overrides normals.
  grid(f, nu, nv, { col = [1, 1, 1], uv, closeU = false, both = false, nrm } = {}) {
    const W = nu + 1,
      P = [],
      N = new Float32Array(W * (nv + 1) * 3),
      k0 = this.p.length / 3,
      v = this.v;
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const q = f(i / nu, j / nv);
        v.set(q[0], q[1], q[2]).applyMatrix4(this.m);
        P.push(v.x, v.y, v.z);
      }
    const idx = [],
      tri = (a, b, c) => {
        const A = a * 3,
          B = b * 3,
          C = c * 3,
          ux = P[B] - P[A],
          uy = P[B + 1] - P[A + 1],
          uz = P[B + 2] - P[A + 2],
          wx = P[C] - P[A],
          wy = P[C + 1] - P[A + 1],
          wz = P[C + 2] - P[A + 2],
          x = uy * wz - uz * wy,
          y = uz * wx - ux * wz,
          z = ux * wy - uy * wx;
        if (x * x + y * y + z * z < 1e-14) return;
        for (const q of [A, B, C]) {
          N[q] += x;
          N[q + 1] += y;
          N[q + 2] += z;
        }
        idx.push(a, b, c);
      };
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * W + i,
          b = a + 1,
          c = a + W + 1,
          d = a + W;
        tri(a, b, c);
        tri(a, c, d);
      }
    if (closeU)
      for (let j = 0; j <= nv; j++) {
        const a = j * W * 3,
          b = (j * W + nu) * 3;
        for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k];
      }
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const q = (j * W + i) * 3;
        if (nrm) {
          const m = nrm(i / nu, j / nv);
          v.set(...m).transformDirection(this.m);
          this.n.push(v.x, v.y, v.z);
        } else {
          const l = hypot(N[q], N[q + 1], N[q + 2]) || 1;
          this.n.push(N[q] / l, N[q + 1] / l, N[q + 2] / l);
        }
        const c = typeof col === 'function' ? col(i / nu, j / nv) : col;
        this.c.push(c[0], c[1], c[2]);
        const t = uv ? uv(i / nu, j / nv) : [i / nu, j / nv];
        this.t.push(t[0], t[1]);
      }
    for (const q of P) this.p.push(q);
    for (const q of idx) this.i.push(q + k0);
    if (both) for (let i = 0; i < idx.length; i += 3) this.i.push(idx[i] + k0, idx[i + 2] + k0, idx[i + 1] + k0);
    return this;
  }
  lathe(pts, n, o = {}) {
    const s = o.sx ?? 1,
      z = o.sz ?? 1,
      P = o.smooth ? spline(pts, o.smooth) : pts;
    return this.grid(
      (u, v) => {
        const [r, y] = P[min(P.length - 1, round(v * (P.length - 1)))],
          a = u * TAU;
        return [sin(a) * r * s, y, cos(a) * r * z];
      },
      n,
      P.length - 1,
      { closeU: true, ...o },
    );
  }
  ball(x, y, z, rx, ry, rz, n = 12, m = 8, o = {}) {
    return this.grid(
      (u, v) => {
        const a = u * TAU,
          b = (v - 0.5) * PI;
        return [x + sin(a) * cos(b) * rx, y + sin(b) * ry, z + cos(a) * cos(b) * rz];
      },
      n,
      m,
      { closeU: true, ...o },
    );
  }
  // tube through [x,y,z,rx,rz] with parallel-transported frames
  loft(pts, n, k = 4, o = {}) {
    const P = spline(
        pts.map(p => [p[0], p[1], p[2], p[3], p[4] ?? p[3]]),
        k,
      ),
      F = [];
    let X = new THREE.Vector3(...(o.x || [1, 0, 0]));
    const V = p => new THREE.Vector3(p[0], p[1], p[2]);
    P.forEach((p, i) => {
      const d = V(P[min(i + 1, P.length - 1)])
        .sub(V(P[max(i - 1, 0)]))
        .normalize();
      X = X.clone().addScaledVector(d, -X.dot(d)).normalize();
      F.push([p, X, new THREE.Vector3().crossVectors(X, d)]);
    }); // u goes X -> Z', outward for a path going up
    this.grid(
      (u, v) => {
        const [p, x, z] = F[round(v * (P.length - 1))],
          a = u * TAU,
          c = cos(a) * p[3],
          s = -sin(a) * (p[4] ?? p[3]);
        return [p[0] + x.x * c + z.x * s, p[1] + x.y * c + z.y * s, p[2] + x.z * c + z.z * s];
      },
      n,
      P.length - 1,
      { closeU: true, ...o, uv: o.uv || ((u, v) => [u, v]) },
    );
    return F;
  }
  box(x, y, z, w, h, d, col) {
    const a = w / 2,
      b = d / 2,
      Q = [
        [
          [-a, 0, b],
          [a, 0, b],
          [a, h, b],
          [-a, h, b],
        ],
        [
          [a, 0, -b],
          [-a, 0, -b],
          [-a, h, -b],
          [a, h, -b],
        ],
        [
          [a, 0, b],
          [a, 0, -b],
          [a, h, -b],
          [a, h, b],
        ],
        [
          [-a, 0, -b],
          [-a, 0, b],
          [-a, h, b],
          [-a, h, -b],
        ],
        [
          [-a, h, b],
          [a, h, b],
          [a, h, -b],
          [-a, h, -b],
        ],
      ];
    for (const q of Q)
      this.grid(
        (u, v) => {
          const e = q[v ? (u ? 2 : 3) : u ? 1 : 0];
          return [x + e[0], y + e[1], z + e[2]];
        },
        1,
        1,
        { col },
      );
    return this;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh(m, cast = true) {
    const o = new THREE.Mesh(this.geometry(), m);
    o.castShadow = cast;
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    return o;
  }
}
function spline(pts, k) {
  const o = [],
    n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[max(0, i - 1)],
      b = pts[i],
      c = pts[i + 1],
      d = pts[min(n - 1, i + 2)];
    for (let j = 0; j < k; j++) {
      const t = j / k;
      o.push(
        b.map((_, q) => {
          const p0 = a[q],
            p1 = b[q],
            p2 = c[q],
            p3 = d[q];
          return (
            0.5 *
            (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t)
          );
        }),
      );
    }
  }
  o.push(pts[n - 1].slice());
  return o;
}
const smoothPath = (pts, k = 6) => L.path(spline(pts, k));

// ------------------------------------------------------------------ textures
const ctex = (cv, rep = true, srgb = true) => {
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
function speck(g, W, H, R, n, a, r0, r1) {
  for (let i = 0; i < n; i++) {
    const v = R() < 0.5 ? 20 : 250;
    g.fillStyle = `rgba(${v},${v},${(v * 0.95) | 0},${a * R()})`;
    const x = R() * W,
      y = R() * H,
      r = r0 + R() * R() * (r1 - r0);
    for (const ox of [0, -W, W])
      for (const oy of [0, -H, H])
        if (x + ox > -r && x + ox < W + r && y + oy > -r && y + oy < H + r) {
          g.beginPath();
          g.arc(x + ox, y + oy, r, 0, 7);
          g.fill();
        }
  }
}
const hexTexture = R =>
  canvas(768, 443, (g, W, H) => {
    g.fillStyle = '#8f8b82';
    g.fillRect(0, 0, W, H);
    const r = W / 12,
      sx = r * 1.5,
      sy = H / 6; // 8 columns x 6 rows of hexagons, tileable
    const cols = Array.from({ length: 48 }, () => [38 + R() * 10, 5 + R() * 7, 66 + R() * 14]);
    for (let i = -1; i <= 8; i++)
      for (let j = -1; j <= 6; j++) {
        const x = i * sx,
          y = (j + (i & 1 ? 0.5 : 0)) * sy,
          c = cols[((j + 6) % 6) * 8 + ((i + 8) % 8)],
          h = n => {
            g.beginPath();
            for (let k = 0; k < 6; k++)
              g.lineTo(x + cos((k * PI) / 3) * n, y + ((sin((k * PI) / 3) * sy) / (r * 1.732)) * n);
            g.closePath();
          };
        h(r - 1.2);
        g.fillStyle = `hsl(${c[0]},${c[1]}%,${c[2] - 11}%)`;
        g.fill();
        h(r - 4);
        g.fillStyle = `hsl(${c[0]},${c[1]}%,${c[2]}%)`;
        g.fill();
      }
    speck(g, W, H, R, 5200, 0.16, 0.6, 3);
    speck(g, W, H, R, 40, 0.07, 20, 70);
  });
const tileTexture = R =>
  canvas(512, 512, (g, W, H) => {
    g.fillStyle = '#8d8880';
    g.fillRect(0, 0, W, H);
    const n = 8,
      s = W / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const red = (i % 4 === 1 || i % 4 === 2) && (i + j) & 1;
        const l = R() * 8;
        g.fillStyle = red ? `hsl(12,34%,${40 + l}%)` : `hsl(38,8%,${66 + l}%)`;
        g.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3);
        g.fillStyle = 'rgba(0,0,0,.12)';
        for (let k = 1; k < 4; k++) g.fillRect(i * s + (k * s) / 4, j * s + 2, 1.5, s - 4);
      }
    speck(g, W, H, R, 4200, 0.2, 0.6, 3);
    speck(g, W, H, R, 40, 0.1, 14, 60);
  });
const slabTexture = R =>
  canvas(1024, 1024, (g, W, H) => {
    g.fillStyle = '#b6b1a6';
    g.fillRect(0, 0, W, H);
    speck(g, W, H, R, 14000, 0.14, 0.5, 2.4);
    speck(g, W, H, R, 60, 0.06, 30, 130); // 10 m of cast concrete road: two panels
    for (let k = 0; k < 9; k++) {
      let x = R() * W,
        y = R() * H;
      g.strokeStyle = `rgba(60,54,46,${0.18 + R() * 0.25})`;
      g.lineWidth = 1 + R();
      g.beginPath();
      g.moveTo(x, y);
      for (let i = 0; i < 14; i++) {
        x += (R() - 0.5) * 60;
        y += (R() - 0.3) * 44;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (const p of [0, W / 2]) {
      g.fillStyle = 'rgba(46,42,38,.75)';
      g.fillRect(p, 0, 4, H);
      g.fillRect(0, p, W, 4);
      g.fillStyle = 'rgba(255,255,255,.16)';
      g.fillRect(p + 4, 0, 3, H);
      g.fillRect(0, p + 4, W, 3);
    }
    for (let i = 0; i < 26; i++) {
      const x = R() * W,
        y = R() * H,
        r = 8 + R() * 34,
        q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(40,36,34,${0.07 + R() * 0.16})`);
      q.addColorStop(1, 'rgba(40,36,34,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
const stripeTexture = R =>
  canvas(512, 128, (g, W, H) => {
    g.fillStyle = '#c4bfb2';
    g.fillRect(0, 0, W, H);
    const s = W / 2;
    for (let i = -1; i < 3; i++) {
      for (const [o, c] of [
        [0, '#dfa21c'],
        [s / 2, '#222325'],
      ]) {
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(i * s + o, H);
        g.lineTo(i * s + o + s / 2, H);
        g.lineTo(i * s + o + s / 2 + 70, 12);
        g.lineTo(i * s + o + 70, 12);
        g.fill();
      }
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(190,184,170,${R() * 0.5})`;
      g.fillRect(R() * W, R() * H, 1 + R() * 7, 1 + R() * 2);
    }
    const q = g.createLinearGradient(0, H, 0, 60);
    q.addColorStop(0, 'rgba(70,58,44,.5)');
    q.addColorStop(1, 'rgba(70,58,44,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, W, H);
  });
const towerTexture = R =>
  canvas(512, 512, (g, W, H) => {
    // 4 bays x 4 floors, bottom half with balconies
    g.fillStyle = '#eceae4';
    g.fillRect(0, 0, W, H);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        const x = i * 128,
          y = j * 128,
          q = g.createLinearGradient(x, y, x + 60, y + 128);
        q.addColorStop(0, '#8fb0c2');
        q.addColorStop(0.5, '#3d5a6d');
        q.addColorStop(1, '#22333f');
        g.fillStyle = q;
        g.fillRect(x + 14, y + 26, 100, 74);
        g.fillStyle = '#d9dcdc';
        g.fillRect(x + 62, y + 26, 4, 74);
        g.fillRect(x + 14, y + 74, 100, 3);
        if (R() < 0.4) {
          g.fillStyle = 'rgba(240,232,214,.6)';
          g.fillRect(x + 16, y + 28, 22, 70);
        }
        if ((i + j) % 3 === 0) {
          g.fillStyle = '#b7bcbd';
          g.fillRect(x + 84, y + 104, 22, 14);
        }
      }
      g.fillStyle = 'rgba(0,0,0,.2)';
      g.fillRect(0, j * 128 + 18, W, 5);
      g.fillStyle = '#fbfaf6';
      g.fillRect(0, j * 128 + 8, W, 10);
    }
  });
const scaleTexture = () => {
  const W = 256,
    h = (x, y) => {
      let b = 0;
      for (let r = -1; r < 6; r++)
        for (let c = -1; c < 5; c++) {
          const cx = (c + (r & 1 ? 0.5 : 0)) * 64,
            cy = r * 51.2,
            d = hypot(x - cx, y - cy) / 40;
          if (d < 1 && y >= cy - 26) b = max(b, (1 - d * d) ** 0.5 * 0.6 + (cy - y) / 160 + 0.2);
        }
      return b;
    };
  return canvas(W, W, g => {
    const d = g.createImageData(W, W);
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const dx = (h((x + 1) % W, y) - h((x + W - 1) % W, y)) * 3.2,
          dy = (h(x, (y + 1) % W) - h(x, (y + W - 1) % W)) * 3.2,
          l = hypot(dx, dy, 1),
          i = (y * W + x) * 4;
        d.data[i] = 128 - (dx / l) * 127;
        d.data[i + 1] = 128 + (dy / l) * 127;
        d.data[i + 2] = 128 + 127 / l;
        d.data[i + 3] = 255;
      }
    g.putImageData(d, 0, 0);
  });
};
function leafTexture(R) {
  const S = 1024,
    T = 512,
    c = canvas(S, S, () => {}),
    g = c.getContext('2d', { willReadFrequently: true });
  const leaf = (x, y, a, l, w, col, rib) => {
    const dx = cos(a),
      dy = sin(a),
      nx = -dy * w,
      ny = dx * w;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * l * 0.4 + nx, y + dy * l * 0.4 + ny, x + dx * l, y + dy * l);
    g.quadraticCurveTo(x + dx * l * 0.4 - nx, y + dy * l * 0.4 - ny, x, y);
    g.fill();
    if (rib) {
      g.strokeStyle = rib;
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx * l * 0.9, y + dy * l * 0.9);
      g.stroke();
    }
  };
  const tile = (i, j, f) => {
    g.save();
    g.beginPath();
    g.rect(i * T, j * T, T, T);
    g.clip();
    g.translate(i * T, j * T);
    f();
    g.restore();
  };
  tile(0, 0, () => {
    g.fillStyle = 'hsl(98,42%,13%)';
    g.fillRect(0, 0, T, T);
    for (let k = 0; k < 6800; k++) {
      const q = k / 6800,
        l = 15 + q * 21 + R() * 9,
        h = 80 + R() * 22,
        x = R() * T,
        y = R() * T,
        a = R() * TAU;
      for (const ox of [0, -T, T])
        for (const oy of [0, -T, T])
          if (x + ox > -20 && x + ox < T + 20 && y + oy > -20 && y + oy < T + 20)
            leaf(x + ox, y + oy, a, 12 + q * 6, 4, `hsl(${h},50%,${l}%)`, q > 0.6 ? `hsl(${h},42%,${l + 10}%)` : 0);
    }
  });
  tile(1, 0, () => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + R();
      g.strokeStyle = '#5a4a34';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(256, 256);
      g.lineTo(256 + cos(a) * 190, 256 + sin(a) * 190);
      g.stroke();
    }
    for (let k = 0; k < 250; k++) {
      const q = k / 250,
        a = R() * TAU,
        r = R() ** 0.55 * 190,
        l = 17 + q * 22 + R() * 9,
        h = 78 + R() * 24,
        n = 48 + R() * 26;
      leaf(
        256 + cos(a) * r,
        256 + sin(a) * r,
        a + (R() - 0.5) * 2.1,
        n,
        n * 0.26,
        `hsl(${h},52%,${l}%)`,
        `hsl(${h - 8},42%,${l + 12}%)`,
      );
    }
  });
  tile(0, 1, () => {
    for (let k = 0; k < 90; k++) {
      const x = 256 + (R() - 0.5) * 170,
        a = -PI / 2 + (x - 256) / 150 + (R() - 0.5) * 0.5,
        l = 200 + R() * 270;
      leaf(x, 512, a, l, 8 + R() * 9, `hsl(${72 + R() * 26},${40 + R() * 14}%,${22 + R() * 22}%)`, `hsl(74,36%,50%)`);
    }
  });
  tile(1, 1, () => {
    g.fillStyle = '#7b6a56';
    g.fillRect(0, 0, T, T);
    for (let k = 0; k < 900; k++) {
      g.strokeStyle = `hsla(${26 + R() * 14},${12 + R() * 12}%,${26 + R() * 34}%,.5)`;
      g.lineWidth = 2 + R() * 6;
      const x = R() * T,
        y = R() * T;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + (R() - 0.5) * 26, y + 40, x + (R() - 0.5) * 18, y + 60 + R() * 60);
      g.stroke();
    }
  });
  const d = g.getImageData(0, 0, S, S).data,
    A = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 30) {
      A[i] = 60;
      A[i + 1] = 86;
      A[i + 2] = 32;
    } else {
      A[i] = d[i];
      A[i + 1] = d[i + 1];
      A[i + 2] = d[i + 2];
    }
    A[i + 3] = a;
  }
  const t = new THREE.DataTexture(A, S, S);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// uv inside a leaf tile. Row 0 of the data is v = 0, so v is not flipped.
const LT = { dense: [0, 0], twig: [1, 0], blade: [0, 1], bark: [1, 1] },
  luv = (k, u, v) => [(LT[k][0] + 0.01 + clamp(u) * 0.98) / 2, (LT[k][1] + 0.01 + (1 - clamp(v)) * 0.98) / 2];

function signAtlas(R) {
  const S = 2048,
    uv = {},
    cv = canvas(S, S, () => {}),
    g = cv.getContext('2d');
  let x = 0,
    y = 0,
    sh = 0;
  const T = (s, cx, cy, z, col, W, f = KH, w = 700) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = col;
    g.font = `${w} ${z}px ${f}, sans-serif`;
    const m = g.measureText(s).width;
    if (m > W) g.font = `${w} ${(z * W) / m}px ${f}, sans-serif`;
    g.fillText(s, cx, cy);
  };
  const bg = (c, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    },
    grad = (w, h, a, b, d = 0) => {
      const q = g.createLinearGradient(0, 0, d ? w : 0, h);
      q.addColorStop(0, a);
      q.addColorStop(1, b);
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    };
  const reg = (n, w, h, f) => {
    if (x + w > S) {
      x = 0;
      y += sh;
      sh = 0;
    }
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    f(w, h);
    g.restore();
    uv[n] = [(x + 2) / S, 1 - (y + h - 2) / S, (x + w - 2) / S, 1 - (y + 2) / S];
    x += w;
    sh = max(sh, h);
    if (y + sh > S) console.warn('west atlas full', n);
  };
  const face = (cx, cy, r, hair, tone) => {
    const E = (x, y, a, b, c, t = 0) => {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(x, y, a, b, t, 0, 7);
      g.fill();
    };
    E(cx, cy + r * 0.1, r * 1.02, r * 1.3, hair);
    g.fillStyle = tone;
    g.fillRect(cx - r * 0.26, cy + r * 0.8, r * 0.52, r * 0.7);
    E(cx, cy + r * 1.6, r * 1.1, r * 0.5, hair === '#1e1c1e' ? '#33506b' : '#f3f1ec');
    const q = g.createRadialGradient(cx - r * 0.2, cy, r * 0.1, cx, cy + r * 0.1, r * 1.1);
    q.addColorStop(0, tone);
    q.addColorStop(0.7, tone);
    q.addColorStop(1, 'rgba(120,70,50,.75)');
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(cx - r * 0.74, cy - r * 0.2);
    g.bezierCurveTo(cx - r * 0.74, cy + r * 0.8, cx - r * 0.3, cy + r * 1.12, cx, cy + r * 1.14);
    g.bezierCurveTo(cx + r * 0.3, cy + r * 1.12, cx + r * 0.74, cy + r * 0.8, cx + r * 0.74, cy - r * 0.2);
    g.bezierCurveTo(cx + r * 0.6, cy - r * 0.95, cx - r * 0.6, cy - r * 0.95, cx - r * 0.74, cy - r * 0.2);
    g.fill();
    g.fillStyle = q;
    g.fill();
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(cx - r * 0.86, cy + r * 0.1);
    g.quadraticCurveTo(cx - r * 0.6, cy - r * 0.75, cx + r * 0.3, cy - r * 0.72);
    g.quadraticCurveTo(cx + r * 0.75, cy - r * 0.5, cx + r * 0.86, cy + r * 0.1);
    g.lineTo(cx + r * 0.9, cy - r * 0.9);
    g.lineTo(cx - r * 0.9, cy - r * 0.9);
    g.fill();
    E(cx, cy - r * 0.75, r * 0.95, r * 0.5, hair);
    for (const s of [-1, 1]) {
      const x = cx + s * r * 0.34,
        l = g.createLinearGradient(0, cy - r * 0.25, 0, cy + r * 0.25);
      l.addColorStop(0, '#17181c');
      l.addColorStop(1, '#5d4b48');
      E(x, cy + r * 0.04, r * 0.3, r * 0.22, l, s * 0.12);
      g.strokeStyle = '#0e0e10';
      g.lineWidth = r * 0.05;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.beginPath();
      g.ellipse(x - r * 0.1, cy - r * 0.05, r * 0.1, r * 0.045, -0.5, 0, 7);
      g.fill();
    }
    g.fillStyle = '#0e0e10';
    g.fillRect(cx - r * 0.08, cy - r * 0.02, r * 0.16, r * 0.05);
    g.strokeStyle = 'rgba(120,64,48,.7)';
    g.lineWidth = r * 0.045;
    g.beginPath();
    g.moveTo(cx - r * 0.02, cy + r * 0.2);
    g.quadraticCurveTo(cx - r * 0.13, cy + r * 0.46, cx + r * 0.05, cy + r * 0.47);
    g.stroke();
    g.fillStyle = '#b8434a';
    g.beginPath();
    g.moveTo(cx - r * 0.24, cy + r * 0.72);
    g.quadraticCurveTo(cx - r * 0.06, cy + r * 0.6, cx, cy + r * 0.66);
    g.quadraticCurveTo(cx + r * 0.06, cy + r * 0.6, cx + r * 0.24, cy + r * 0.72);
    g.quadraticCurveTo(cx, cy + r * 0.92, cx - r * 0.24, cy + r * 0.72);
    g.fill();
    g.strokeStyle = 'rgba(90,20,26,.8)';
    g.lineWidth = r * 0.025;
    g.beginPath();
    g.moveTo(cx - r * 0.22, cy + r * 0.72);
    g.quadraticCurveTo(cx, cy + r * 0.76, cx + r * 0.22, cy + r * 0.72);
    g.stroke();
  };
  const lens = (cx, cy, r, c) => {
    g.strokeStyle = c;
    g.lineWidth = r * 0.22;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(cx + s * r * 1.15, cy, r, 0, 7);
      g.stroke();
    }
    g.beginPath();
    g.arc(cx, cy, r * 0.3, PI, 0);
    g.stroke();
  };
  reg('optic', 1024, 256, (w, h) => {
    grad(w, h, '#b0122c', '#8a0d22');
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillRect(0, h - 8, w, 3);
    lens(110, 108, 40, '#fff');
    T('វ៉ែនតា រស្មី', 600, 88, 104, '#fff', 720, MO, 400);
    T('REAKSMEY OPTIC', 600, 196, 72, '#f6e9e9', 720);
    T('EYE CARE', 110, 196, 28, '#fff', 190);
  });
  reg('opticArt', 1024, 256, (w, h) => {
    grad(w, h, '#dfe3e6', '#a9b1b7');
    face(330, 128, 96, '#2a2424', '#e9d3c5');
    face(590, 122, 92, '#3a2d26', '#f0dccf');
    face(840, 134, 88, '#1e1c1e', '#dcc0af');
    lens(110, 130, 46, '#8a0d22');
  });
  reg('cash', 512, 256, (w, h) => {
    grad(w, h, '#0c3c78', '#08305f');
    T('CASH 24/7', w / 2, 92, 92, '#fff', 470);
    T('ដកប្រាក់ គ្រប់ពេល', w / 2, 186, 56, '#8fd3ff', 440);
  });
  reg('atm', 256, 256, (w, h) => {
    grad(w, h, '#eef2f5', '#c2ccd4');
    g.fillStyle = '#0c3c78';
    g.fillRect(0, 0, w, 58);
    T('CASH', w / 2, 30, 36, '#fff', 200);
    g.fillStyle = '#10202e';
    g.fillRect(56, 74, 144, 78);
    g.fillStyle = '#48b3ea';
    g.fillRect(64, 82, 128, 62);
    T('សូមស្វាគមន៍', 128, 112, 22, '#fff', 120);
    g.fillStyle = '#39434b';
    g.fillRect(70, 166, 76, 44);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = '#c9d0d5';
      g.fillRect(75 + (i % 4) * 17, 170 + ((i / 4) | 0) * 13, 13, 9);
    }
    g.fillStyle = '#1d242a';
    g.fillRect(160, 172, 40, 7);
    g.fillRect(56, 224, 144, 10);
  });
  reg('v2500', 128, 512, (w, h) => {
    grad(w, h, '#f4f2ee', '#e2dfd8');
    g.strokeStyle = '#c33126';
    g.lineWidth = 8;
    g.strokeRect(5, 5, w - 10, h - 10);
    T('ម៉ាត', 64, 60, 46, '#c33126', 110, MO, 400);
    [...'2500'].forEach((c, i) => T(c, 64, 150 + i * 74, 88, '#c33126', 100));
    T('៛', 64, 450, 64, '#1f2f6a', 90);
  });
  reg('mart', 1024, 256, (w, h) => {
    grad(w, h, '#cf5a4c', '#b84437');
    g.strokeStyle = 'rgba(255,255,255,.7)';
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    T('ម៉ាត', 190, 92, 104, '#fff', 270, MO, 400);
    T('MART', 190, 196, 62, '#ffe9c0', 240);
    T('2500៛', 670, 96, 168, '#fff', 600);
    T('តម្លៃតែមួយ គ្រប់មុខទំនិញ', 670, 210, 50, '#ffe9c0', 620);
  });
  for (const [n, a, b, t] of [
    ['flagA', '#d2347f', '#f0b64a', 'បុណ្យទន្លេ'],
    ['flagB', '#7a3aa0', '#ea5b8c', 'SALE 98%'],
    ['flagC', '#e8a51d', '#c7352b', 'ទីលានថ្មី'],
  ])
    reg(n, 128, 512, (w, h) => {
      grad(w, h, a, b);
      g.fillStyle = 'rgba(255,255,255,.16)';
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.arc(20 + i * 24, 100 + i * 82, 40, 0, 7);
        g.fill();
      }
      g.save();
      g.translate(66, 260);
      g.rotate(-PI / 2);
      T(t, 0, 0, 64, '#fff', 380);
      g.restore();
    });
  reg('off30', 256, 256, (w, h) => {
    bg('#c8102e', w, h);
    T('30%', w / 2, 100, 104, '#fff', 230);
    T('បញ្ចុះតម្លៃ', w / 2, 192, 42, '#ffe27a', 230);
  });
  reg('off70', 256, 256, (w, h) => {
    bg('#1b1c20', w, h);
    T('70%', w / 2, 100, 104, '#fff', 230);
    T('DISCOUNT', w / 2, 192, 40, '#ff6b6b', 230);
  });
  reg('hall', 1024, 128, (w, h) => {
    grad(w, h, '#16508c', '#0f3e70');
    T('មជ្ឈមណ្ឌលពិព័រណ៍ ទន្លេ', 300, 66, 56, '#fff', 540, MO, 400);
    T('TONLE EXHIBITION HALL', 780, 68, 44, '#dfeefa', 430);
  });
  reg('p1', 256, 256, (w, h) => {
    bg('#efe6da', w, h);
    face(128, 112, 78, '#221c1a', '#ecd2c0');
  });
  reg('p2', 256, 256, (w, h) => {
    bg('#e2483d', w, h);
    face(128, 118, 76, '#4b2f22', '#f1dacb');
    T('NEW', 200, 34, 36, '#fff', 90);
  });
  reg('p3', 256, 256, (w, h) => {
    bg('#bcd64b', w, h);
    face(128, 114, 78, '#16161a', '#dcbca6');
  });
  reg('road', 512, 256, (w, h) => {
    bg('#fff', w, h);
    g.fillStyle = '#1455a4';
    g.fillRect(6, 6, w - 12, h - 12);
    T('ស្ពានគីឡូម៉ែត្រលេខ ៦', 220, 62, 46, '#fff', 390);
    T('Kilometre 6 Bridge', 220, 112, 34, '#fff', 390);
    g.fillStyle = '#fff';
    g.fillRect(24, 142, w - 48, 4);
    T('ជ្រោយចង្វារ', 220, 176, 40, '#fff', 380);
    T('Chroy Changvar', 220, 220, 32, '#fff', 380);
    g.beginPath();
    g.moveTo(488, 128);
    g.lineTo(446, 92);
    g.lineTo(446, 116);
    g.lineTo(420, 116);
    g.lineTo(420, 140);
    g.lineTo(446, 140);
    g.lineTo(446, 164);
    g.fill();
  });
  reg('road2', 512, 256, (w, h) => {
    bg('#fff', w, h);
    g.fillStyle = '#1455a4';
    g.fillRect(6, 6, w - 12, h - 12);
    T('មហាវិថី សុវណ្ណមច្ឆា', w / 2, 66, 50, '#fff', 450);
    T('Sovann Machar Blvd', w / 2, 122, 40, '#fff', 450);
    T('ផ្លូវជាតិលេខ ៦   NR 6   300 m', w / 2, 196, 38, '#ffd84a', 450);
  });
  reg('nr5', 512, 128, (w, h) => {
    bg('#fff', w, h);
    g.fillStyle = '#12703c';
    g.fillRect(5, 5, w - 10, h - 10);
    T('ផ្លូវជាតិលេខ ៥', w / 2, 44, 50, '#fff', 460);
    T('NATIONAL ROAD 5', w / 2, 96, 32, '#fff', 440);
  });
  reg('hoard', 512, 128, (w, h) => {
    bg('#eef1f2', w, h);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(0,30,60,.12)';
      g.fillRect(i * 32, 0, 2, h);
    }
    g.fillStyle = '#2f76b5';
    g.fillRect(0, 88, w, 40);
    T('គម្រោងអភិវឌ្ឍន៍ ទីក្រុងមាត់ទន្លេ', w / 2, 46, 40, '#2f76b5', 440);
  });
  reg('hotel', 512, 256, (w, h) => {
    grad(w, h, '#17324f', '#2f7ab0');
    for (let i = 0; i < 6; i++) {
      g.fillStyle = '#f0e2c0';
      g.fillRect(40 + i * 76, 150, 56, 106);
      g.fillStyle = '#28435c';
      for (let j = 0; j < 6; j++) g.fillRect(46 + i * 76 + (j % 2) * 24, 160 + ((j / 2) | 0) * 30, 18, 20);
    }
    T('ផ្ទះសំណាក់ មាត់ទន្លេ', w / 2, 56, 52, '#ffe9b0', 470, MO, 400);
    T('RIVERBANK GUESTHOUSE', w / 2, 116, 34, '#fff', 450);
  });
  reg('ice', 512, 256, (w, h) => {
    grad(w, h, '#e7f5fb', '#8fcbe8');
    T('ទឹកកក ទឹកសុទ្ធ', w / 2, 82, 72, '#0b4a80', 470, MO, 400);
    T('ICE & DRINKING WATER', w / 2, 170, 40, '#0b4a80', 460);
    T('012 000 000', w / 2, 220, 30, '#c33126', 400);
  });
  return { map: ctex(cv, false), uv };
}

let TEX;
export async function build(ctx) {
  const o = await street(ctx, { name: 'west', NB: L.WE, SB: L.EW, seed: 5113, content }),
    u = o.update;
  o.update = (dt, t, p) => {
    const c = p.camera ? p.camera.position : p;
    if (c.x || c.z) u(dt, t, p);
  };
  return o;
} // a camera at the origin has not been placed yet

async function content(a) {
  const { R, rr, pick, C, U, S, M } = a,
    box = a.box,
    WE = a.NB,
    EW = a.SB,
    TR = L.rng(311);
  TEX ??= {
    hex: ctex(hexTexture(TR)),
    tile: ctex(tileTexture(TR)),
    slab: ctex(slabTexture(TR)),
    stripe: ctex(stripeTexture(TR)),
    tower: ctex(towerTexture(TR)),
    scale: ctex(scaleTexture(), true, false),
    leaf: leafTexture(TR),
    sg: signAtlas(TR),
  };
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o }),
    G = TEX.sg.uv,
    WH = C(0xffffff);
  const mt = {
    hex: std({ map: TEX.hex, roughness: 0.9 }),
    tile: std({ map: TEX.tile, roughness: 0.88 }),
    slab: std({ map: TEX.slab, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -20 }),
    stripe: std({ map: TEX.stripe, roughness: 0.8 }),
    sg: std({ map: TEX.sg.map, roughness: 0.5, side: THREE.DoubleSide }),
    tower: std({ map: TEX.tower, roughness: 0.6 }),
    leaf: std({ map: TEX.leaf, alphaTest: 0.42, roughness: 0.75, side: THREE.DoubleSide }),
    red: std({ roughness: 0.42 }),
    gold: std({ roughness: 0.3, metalness: 0.92 }),
    scale: std({ roughness: 0.34, metalness: 0.92, normalMap: TEX.scale, normalScale: new THREE.Vector2(0.9, 0.9) }),
    smooth: std({ roughness: 0.75 }),
    water: new THREE.MeshStandardMaterial({ color: 0x33463f, roughness: 0.07, metalness: 0.0 }),
    urban: std({
      map: M.soil.map,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -0.5,
      polygonOffsetUnits: -2,
    }),
    white: std({ roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -28 }),
  };
  let reg = 'w';
  const geos = {},
    G_ = k => (geos[k + '.' + reg] ??= new Geo()); // merged meshes by material
  const CL8 = WE.length / 8,
    chAt = (x, z) => max(0, min(7, (WE.nearest(x, z).s / CL8) | 0));
  const id = (x, z) => a.frame(0, 0, 0, chAt(x, z)); // world-space frame in the right chunk
  const W5 = L.path([
    [540, -4590],
    [579, -4700],
    [618, -4806],
    [650, -4884],
    [668, -4930],
  ]); // west kerb side of NR5 (WE extended north)
  const S5 = L.path(L.STUBS[8][0]),
    W_ = L.path(L.STUBS[9][0]),
    N5 = L.path(L.STUBS[7][0]),
    SN = L.path(L.STUBS[4][0]),
    SS = L.path(L.STUBS[5][0]);
  const roads = [
      [WE, 4.75],
      [EW, 4.75],
      [N5, 4.5],
      [S5, 8],
      [W_, 4.5],
      [SN, 8],
      [SS, 8],
    ],
    RC = [L.RING_W.at[0], -L.RING_W.at[1]];
  const gap = (x, z) => {
    let d = hypot(x - RC[0], z - RC[1]);
    d = d < 32 ? 32 - d : d - 44;
    for (const [p, h] of roads) d = min(d, p.nearest(x, z).d - h);
    return d;
  }; // metres to the nearest carriageway edge

  // ---- strips -----------------------------------------------------------
  // Sweep a cross-section (counter-clockwise seen from behind, off > 0 is right) along P. y values are above the deck; [off, y, 1] means absolute height.
  function sweep(P, s0, s1, prof, { step = 6, col = C(0xc4bfb3), geo, vs = 3, us = 3, lift = true, y0 } = {}) {
    const n = max(1, ceil((s1 - s0) / step));
    let A = null,
      sa = 0;
    for (let i = 0; i <= n; i++) {
      const s = lerp(s0, s1, i / n),
        c = P.at(s),
        e = y0 ? y0(s) : lift ? L.elev(c.x, c.z) : 0,
        B = prof.map(([o, y, abs_]) => {
          const q = P.at(s, o);
          return [q.x, abs_ ? y : e + y, q.z];
        });
      if (A) {
        if (!geo) id(c.x, c.z);
        let v = 0;
        for (let k = 0; k < prof.length - 1; k++) {
          if (prof[k][3]) continue;
          const l = hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]),
            uv = [sa / us, geo ? 0 : v / vs, s / us, geo ? 1 : (v + l) / vs],
            cc = Array.isArray(col[0]) ? col[k] : col;
          if (geo) quadTo(geo, A[k], B[k], B[k + 1], A[k + 1], uv, cc);
          else a.wquad(a.buf('paint'), A[k], B[k], B[k + 1], A[k + 1], uv, cc);
          v += l;
        }
      }
      A = B;
      sa = s;
    }
  }
  function quadTo(g, A, B, Cc, D, uv, col) {
    g.m.identity();
    g.grid((u, v) => (u ? (v ? Cc : B) : v ? D : A), 1, 1, {
      col,
      uv: (u, v) => [u ? uv[2] : uv[0], v ? uv[3] : uv[1]],
    });
  }
  // Paved strip between offsets o0 < o1 with a kerb on both long sides. Skips anything on a carriageway.
  function pave(
    P,
    s0,
    s1,
    o0,
    o1,
    { k = 'hex', h = 0.14, step = 3, scale = 3.4, kerb = true, col = WH, m = 0.25 } = {},
  ) {
    const n = ceil((s1 - s0) / step),
      ph = scale * (k === 'hex' ? 0.577 : 1),
      kc = C(0xb9b4a9);
    let last = false;
    for (let i = 0; i < n; i++) {
      const p = P.at(lerp(s0, s1, i / n), o0),
        q = P.at(lerp(s0, s1, (i + 1) / n), o0),
        t = P.at(lerp(s0, s1, (i + 1) / n), o1),
        u = P.at(lerp(s0, s1, i / n), o1);
      const ok = [p, q, t, u].every(e => gap(e.x, e.z) > m);
      if (!ok) {
        if (last) endCap(p, u);
        last = false;
        continue;
      }
      const f = e => [e.x, h, e.z],
        g0 = e => [e.x, -0.05, e.z];
      G_(k).m.identity();
      G_(k).grid(
        (x, y) => {
          const e = x ? (y ? t : u) : y ? q : p;
          return f(e);
        },
        1,
        1,
        {
          col,
          uv: (x, y) => {
            const e = x ? (y ? t : u) : y ? q : p;
            return [e.x / scale, e.z / ph];
          },
          nrm: () => [0, 1, 0],
        },
      );
      if (kerb) {
        id(p.x, p.z);
        const b = a.buf('paint'),
          uv = [0, 0, 0.8, 0.06];
        a.wquad(b, g0(p), g0(q), f(q), f(p), uv, kc, C(0xcfcabf));
        a.wquad(b, g0(t), g0(u), f(u), f(t), uv, kc);
        const e = 0.2,
          w = (r, s) => {
            const y = P.at(lerp(s0, s1, (i + s) / n), r);
            return [y.x, h + 0.012, y.z];
          };
        a.wquad(b, w(o0, 0), w(o0, 1), w(o0 + (o1 > o0 ? e : -e), 1), w(o0 + (o1 > o0 ? e : -e), 0), uv, C(0xc9c4b9));
        if (!last) a.wquad(b, g0(u), g0(p), f(p), f(u), uv, kc);
      }
      last = [q, t];
    }
    if (last && kerb) endCap(last[0], last[1]);
    function endCap(p, u) {
      if (!kerb) return;
      id(p.x, p.z);
      a.wquad(a.buf('paint'), [p.x, -0.05, p.z], [u.x, -0.05, u.z], [u.x, h, u.z], [p.x, h, p.z], [0, 0, 1, 0.06], kc);
    }
  }
  // flat world-planar polygon patch ([x,n] corners, any quad)
  function patch(k, pts, y, scale, col = WH, div = 1) {
    const [A, B, Cc, D] = pts,
      ph = scale * (k === 'hex' ? 0.577 : 1),
      P = (u, v) => {
        const x = lerp(lerp(A[0], B[0], u), lerp(D[0], Cc[0], u), v),
          n = lerp(lerp(A[1], B[1], u), lerp(D[1], Cc[1], u), v);
        return [x, y, -n];
      };
    const g = G_(k);
    g.m.identity();
    g.grid(P, div, div, {
      col,
      uv: (u, v) => {
        const p = P(u, v);
        return [p[0] / scale, p[2] / ph];
      },
      nrm: () => [0, 1, 0],
    });
  }

  // raised convex plot: paved top, kerb face all round
  function plaza(pts, k = 'tile', h = 0.13, scale = 2.4) {
    const c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]),
      kc = C(0xc2bdb1),
      ph = scale * (k === 'hex' ? 0.577 : 1);
    if (
      pts.reduce((q, p, i) => {
        const n = pts[(i + 1) % pts.length];
        return q + p[0] * n[1] - n[0] * p[1];
      }, 0) < 0
    )
      pts = [...pts].reverse();
    id(c[0], -c[1]);
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length],
        uv = [0, 0, hypot(q[0] - p[0], q[1] - p[1]) / 3, 0.06],
        m = (e, t, y) => [lerp(e[0], c[0], t), y, -lerp(e[1], c[1], t)];
      a.wquad(a.buf('paint'), m(p, 0, -0.05), m(q, 0, -0.05), m(q, 0, h), m(p, 0, h), uv, kc);
      a.wquad(
        a.buf('paint'),
        m(p, 0, h + 0.008),
        m(q, 0, h + 0.008),
        m(q, 0.05, h + 0.008),
        m(p, 0.05, h + 0.008),
        uv,
        kc,
      );
      const T = [p, q, c];
      const g = G_(k);
      g.m.identity();
      g.grid(
        (u, v) => {
          const e = v ? c : u ? q : p;
          return [e[0], h, -e[1]];
        },
        1,
        1,
        {
          col: WH,
          uv: (u, v) => {
            const e = v ? c : u ? q : p;
            return [e[0] / scale, -e[1] / ph];
          },
          nrm: () => [0, 1, 0],
        },
      );
    });
  }

  // ---- plants -------------------------------------------------------------
  const plants = {},
    put = (k, x, y, z, s = 1, rot = R() * TAU, col = 1, sy = 1) =>
      (plants[k + '.' + reg] ??= []).push([x, y, z, s, rot, col, sy]);
  const defs = plantGeos();
  // ---- people --------------------------------------------------------------
  const SK = [0xb98360, 0xa8714e, 0xc99570],
    SH = [0xd8d4c8, 0x2f5f8f, 0xb8382e, 0x3a7a55, 0xe0a93a, 0x6a4a7c, 0x24272d, 0xd98aa0],
    PT = [0x23262d, 0x3a4a63, 0x5a4a3c, 0x2d2f34];
  function person(x, z, rot, { y = 0.13, sit = false, hat = R() < 0.25 } = {}) {
    const o_ = reg;
    reg = 'p' + floor(x / 70) + '_' + floor(z / 90);
    const g = G_('smooth');
    reg = o_;
    const sk = C(pick(SK)),
      sh = C(pick(SH)),
      pt = C(pick(PT)),
      s = rr(0.94, 1.05),
      H = sit ? 0.46 : 0.86;
    g.at(x, y, z, rot, s);
    const c2 = v => v.map(q => q * 0.72),
      sl = R() < 0.3; // long sleeves
    for (const q of [-1, 1]) {
      if (sit) {
        g.loft(
          [
            [q * 0.1, H + 0.02, -0.04, 0.09, 0.085],
            [q * 0.12, H + 0.03, 0.24, 0.078, 0.07],
            [q * 0.12, H - 0.01, 0.4, 0.06],
            [q * 0.12, 0.3, 0.43, 0.048],
            [q * 0.12, 0.07, 0.42, 0.038],
          ],
          7,
          1,
          { col: (u, v) => (v > 0.8 ? sk : pt) },
        );
      } else
        g.loft(
          [
            [q * 0.11, 0.06, q * 0.07, 0.04, 0.045],
            [q * 0.115, 0.3, 0.03 * q - 0.015, 0.056, 0.062],
            [q * 0.11, 0.5, 0.04 * q, 0.054, 0.062],
            [q * 0.1, 0.74, 0.015, 0.078, 0.088],
            [q * 0.075, 0.93, 0, 0.085, 0.1],
          ],
          7,
          1,
          { col: (u, v) => (v < 0.08 ? sk : pt) },
        );
      g.ball(q * 0.12, 0.045, (sit ? 0.47 : q * 0.07) + 0.05, 0.048, 0.042, 0.115, 7, 4, { col: C(0x2a2522) });
    }
    g.loft(
      [
        [0, H - 0.05, 0, 0.148, 0.108],
        [0, H + 0.06, 0, 0.15, 0.108],
        [0, H + 0.2, 0, 0.135, 0.098],
        [0, H + 0.36, 0.012, 0.16, 0.112],
        [0, H + 0.47, 0.004, 0.178, 0.1],
        [0, H + 0.53, -0.004, 0.13, 0.078],
        [0, H + 0.57, -0.004, 0.062, 0.06],
        [0, H + 0.66, 0.012, 0.05, 0.054],
      ],
      10,
      2,
      { col: (u, v) => (v > 0.84 ? sk : v < 0.09 ? c2(pt) : sh) },
    );
    for (const q of [-1, 1]) {
      const e = R() < 0.45 || sit;
      g.loft(
        [
          [q * 0.14, H + 0.49, 0, 0.03, 0.04],
          [q * 0.185, H + 0.455, 0, 0.042, 0.05],
          [q * 0.21, H + 0.38, -0.004, 0.044, 0.05],
          [q * 0.225, H + 0.26, -0.01, 0.04, 0.044],
          [q * 0.235, H + 0.18, 0, 0.038, 0.042],
          [q * (e ? 0.17 : 0.23), H + (e ? 0.13 : 0.02), e ? 0.2 : 0.05, 0.028, 0.032],
          [q * (e ? 0.13 : 0.225), H + (e ? 0.13 : -0.06), e ? 0.27 : 0.07, 0.032, 0.022],
          [q * (e ? 0.11 : 0.22), H + (e ? 0.14 : -0.12), e ? 0.32 : 0.08, 0.012, 0.01],
        ],
        6,
        1,
        { col: (u, v) => (v < (sl ? 0.75 : 0.45) ? sh : sk), x: [0, 0, 1] },
      );
    }
    g.ball(0, H + 0.775, 0.018, 0.078, 0.115, 0.092, 10, 8, { col: sk });
    g.ball(0, H + 0.765, 0.108, 0.012, 0.02, 0.014, 5, 4, { col: sk });
    for (const q of [-1, 1]) g.ball(q * 0.032, H + 0.79, 0.1, 0.011, 0.007, 0.008, 5, 3, { col: C(0x1b1512) });
    g.ball(0, H + 0.812, -0.012, 0.088, 0.1, 0.1, 10, 7, {
      col: hat ? C(pick([0xd9c79a, 0xb8382e, 0x2f5f8f])) : C(0x17130f),
    });
    if (R() < 0.35) g.ball(0, H + 0.72, -0.07, 0.07, 0.16, 0.05, 8, 6, { col: C(0x17130f) });
    if (hat)
      g.lathe(
        [
          [0.08, H + 0.85],
          [0.2, H + 0.825],
          [0.08, H + 0.86],
        ],
        14,
        { col: C(0xd9c79a) },
      );
  }

  const rx = (poly, n) => {
      for (let i = 1; i < poly.length; i++) {
        const p = poly[i - 1],
          q = poly[i];
        if ((n - p[1]) * (n - q[1]) <= 0) return lerp(p[0], q[0], (n - p[1]) / (q[1] - p[1]));
      }
      return poly[poly.length - 1][0];
    },
    WB = [[600, -3900], ...L.RIVER_W.slice(0, 6)],
    EB = [
      [1250, -5700],
      [1252, -5319],
      [1234, -4914],
      [1221, -4826],
      [1156, -4546],
      [1027, -4134],
    ];
  function bankX(e, n) {
    return rx(e ? EB : WB, n);
  }

  westBank();
  reg = 'b';
  bridge();
  reg = 'e';
  boulevard();
  reg = 'r';
  ring();
  reg = 'f';
  skyline();

  // ------------------------------------------------------------------ finish: meshes, instances
  const far = [],
    cull = (m, d) => {
      m.geometry.computeBoundingSphere();
      const s = m.boundingSphere || m.geometry.boundingSphere;
      far.push([m, s.center.x, s.center.z, s.radius + d]);
    };
  for (const key in geos) {
    const [k, q] = key.split('.'),
      m = geos[key].mesh(mt[k], !['hex', 'tile', 'slab', 'white', 'tower', 'urban'].includes(k));
    m.name = 'west_' + key;
    a.group.add(m);
    if (q[0] === 'p') cull(m, 130);
    else if (k === 'smooth' && q !== 'f' && q !== 'b' && q !== 'w') cull(m, 520);
    if (k === 'sg') cull(m, 380);
  }
  {
    const M4 = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      UP = new THREE.Vector3(0, 1, 0),
      P = new THREE.Vector3(),
      Sc = new THREE.Vector3(),
      cc = new THREE.Color();
    for (const k in plants) {
      const l = plants[k],
        m = new THREE.InstancedMesh(defs[k.split('.')[0]], mt.leaf, l.length);
      l.forEach((p, i) => {
        m.setMatrixAt(
          i,
          M4.compose(P.set(p[0], p[1], p[2]), Q.setFromAxisAngle(UP, p[4]), Sc.set(p[3], p[3] * p[6], p[3])),
        );
        m.setColorAt(i, cc.setRGB(p[5] * rr(0.86, 1.12), p[5] * rr(0.9, 1.1), p[5] * rr(0.8, 1.05)));
      });
      m.castShadow = m.receiveShadow = true;
      m.computeBoundingSphere();
      m.name = 'west_plant_' + k;
      a.group.add(m);
      cull(m, /big/.test(k) ? 900 : 380);
    }
  }
  {
    const up = a.update;
    a.update = (dt, t, p) => {
      up?.(dt, t);
      const c = p?.camera ? p.camera.position : p;
      if (c) for (const [m, x, z, d] of far) m.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < d * d;
    };
  }

  // ================================================================== west bank
  // sign from the west atlas, in the local frame; lean moves the top edge forward
  function sg(n, x0, x1, y0, y1, z, lean = 0, bk = false) {
    const g = G_('sg'),
      W = a.W,
      u = Array.isArray(n) ? n : G[n];
    quadTo(g, W(x0, y0, z), W(x1, y0, z), W(x1, y1, z + lean), W(x0, y1, z + lean), u, WH);
    if (bk) quadTo(g, W(x1, y0, z - bk), W(x0, y0, z - bk), W(x0, y1, z - bk), W(x1, y1, z - bk), u, WH);
  }
  function rev(P) {
    return L.path(P.pts.map(p => [p[0], -p[1]]).reverse());
  }
  function people(n, x0, x1, z0, z1, o = {}) {
    for (let i = 0; i < n; i++) {
      const p = a.W(rr(x0, x1), 0, rr(z0, z1));
      if (gap(p[0], p[2]) > 0.5) person(p[0], p[2], R() * TAU, o);
    }
  }
  function drums(x, z, n, y = 0) {
    for (let i = 0; i < n; i++) {
      const c = C(pick([0x1f5f9c, 0x1f5f9c, 0xb3342a, 0x2a6f50, 0xc98a2a])),
        X = x + (i % 5) * 0.62,
        Z = z - ((i / 5) | 0) * 0.6;
      for (const [q, r] of [
        [0, 0.28],
        [0.3, 0.3],
        [0.6, 0.3],
      ])
        a.cyl(X, y + q, Z, r, 0.28, 0.29, 10, c, q === 0.6);
      if (R() < 0.35) a.cyl(X, y + 0.89, Z, 0.28, 0.28, 0.85, 10, C(pick([0x1f5f9c, 0xb3342a])));
    }
  }
  function plantPot(x, z, k = 'bush', s = 0.8, y = 0.12) {
    a.cyl(x, y, z, 0.2, 0.28, 0.42, 9, C(pick([0x9c5b3b, 0xb8b2a4, 0x6d4a38])));
    const p = a.W(x, y + 0.38, z);
    put(k, p[0], p[1], p[2], s);
  }
  // Upper floors of a custom shop building: recessed facade cells, slab edges, balconies, side and back walls, roof
  function upper(
    w,
    D,
    y0,
    n,
    {
      cell = 'uSlide',
      wall = 0xf0ead8,
      trim = 0xe8e2d2,
      rail = 'rBars',
      proj = 0.9,
      bays = 2,
      acc = 0xb7432f,
      roof = 'flat',
      fh = 3.3,
    } = {},
  ) {
    const x0 = -w / 2,
      bw = w / bays,
      wc = C(wall),
      tc = C(trim),
      H = y0 + n * fh;
    for (let i = 0; i < n; i++) {
      const y = y0 + i * fh,
        cl = Array.isArray(cell) ? cell[i % cell.length] : cell;
      for (let b = 0; b < bays; b++)
        a.wall('fac', x0 + b * bw, x0 + (b + 1) * bw, y, y + fh, -0.7, U[cl], wc, C(wall, 0.74));
      for (let b = 0; b <= bays; b++)
        box('paint', x0 + clamp(b * bw, 0.14, w - 0.14), y, -0.3, 0.28, fh, 0.8, b % 2 ? C(acc) : wc, 'FLR');
      box('paint', 0, y - 0.1, (proj - 0.7) / 2, w + 0.1, 0.22, proj + 0.75, tc, 'FLRTU');
      if (rail) {
        a.quad(
          'fac',
          [x0, y + 0.12, proj - 0.06],
          [x0 + w, y + 0.12, proj - 0.06],
          [x0 + w, y + 1.08, proj - 0.06],
          [x0, y + 1.08, proj - 0.06],
          U[rail],
          WH,
        );
        for (const s of [-1, 1])
          a.side(
            'fac',
            s * (w / 2 - 0.02),
            0.1,
            proj - 0.06,
            y + 0.12,
            y + 1.08,
            s,
            [U[rail][0], U[rail][1], lerp(U[rail][0], U[rail][2], 0.25), U[rail][3]],
            WH,
          );
        if (R() < 0.7) plantPot(rr(x0 + 0.6, -x0 - 0.6), proj - 0.4, 'bush', rr(0.5, 0.75), y + 0.12);
        if (R() < 0.5) box('paint', rr(x0 + 1, -x0 - 1), y + fh - 1, -0.5, 0.8, 0.55, 0.35, C(0xdfe2e2));
      }
      for (const s of [-1, 1]) a.side('fac', (s * w) / 2, -D, -0.6, y, y + fh, s, U[i % 2 ? 'sPlain' : 'sWin'], wc);
    }
    for (const s of [-1, 1]) a.side('fac', (s * w) / 2, -D, 0, 0, y0, s, U.sPlain, wc);
    for (let y = 0; y < H - 0.1; y += 6.4) a.back('fac', x0, -x0, y, min(H, y + 6.4), -D, U.sBack, wc);
    a.flat('paint', x0, -x0, -D, 0, H + 0.02, 0, C(0xa7a39a));
    if (roof === 'flat') {
      box('paint', 0, H - 0.1, 0, w + 0.15, 0.3, 1.7, tc, 'FBLRTU');
      box('paint', 0, H + 0.2, -0.3, w, 0.85, 0.2, wc, 'FBLRT');
      a.tank(w * 0.2, H, -D * 0.5);
      a.sheet(x0 + 0.5, 0, H + 2.9, -D * 0.8, H + 2.4, -3, C(0x7f93a8));
    } else {
      box('paint', 0, H - 0.15, 0, w + 0.3, 0.2, 2.2, tc, 'FBLRTU');
      a.frameKeep(() => {
        a.sub(0, -D / 2 + 0.6);
        a.gable(w + 1.4, D + 3.4, H + 0.15, 0.2, C(roof));
      });
    }
    a.cobb(0, -D / 2, w, D);
  }

  function optic(w = 9.6) {
    const rd = C(0x8e0d24),
      rd2 = C(0xb0122c);
    upper(w, 15, 6.1, 3, { cell: 'uSlide', wall: 0xf2eee2, acc: 0xe8e2d2, rail: 'rGlass' });
    a.flat('paint', -w / 2, w / 2, -1.5, 0.2, 0.3, 0, C(0x8a3a33));
    box('paint', 0, 0, 0.1, w, 0.3, 0.2, C(0x9a9088), 'FT');
    for (let i = 0; i < 2; i++)
      a.wall(
        'fac',
        -w / 2 + 0.5 + (i * (w - 1)) / 2,
        -w / 2 + 0.5 + ((i + 1) * (w - 1)) / 2,
        0.3,
        3.5,
        -1.4,
        U.gPhone,
        WH,
        C(0xffffff, 0.8),
      );
    for (const x of [-w / 2 + 0.3, -0.7, w / 2 - 0.3])
      box('paint', x, 0, -0.5, x === -0.7 ? 1.1 : 0.6, 3.6, 1.7, rd2, 'FLR');
    ['p1', 'p2', 'p3'].forEach((p, i) => sg(p, -1.15, -0.25, 0.55 + i * 0.98, 1.45 + i * 0.98, 0.37));
    ['p3', 'p1', 'p2'].forEach((p, i) => sg(p, -w / 2 + 0.06, -w / 2 + 0.56, 0.7 + i * 0.7, 1.25 + i * 0.7, 0.37));
    sg('off30', 0.4, 1.9, 1.5, 2.8, -1.3);
    sg('off70', 2.3, 4, 1.4, 3, -1.3);
    a.under('paint', -w / 2, w / 2, -1.5, 1, 3.55, C(0x5e0818));
    for (const x of [-3.4, -1.7, 1.2, 3.2]) box('paint', x, 3.48, 0, 0.3, 0.06, 0.3, C(0xffffff, 1.5), 'FBLRU');
    sg('optic', -w / 2, w / 2, 3.45, 5.15, 0.95, 0.45);
    sg('opticArt', -w / 2, w / 2, 5.15, 6.75, 1.4, 0.3);
    for (const s of [-1, 1]) {
      const x = (s * w) / 2,
        q = [
          [x, 3.45, -0.6],
          [x, 3.45, 0.95],
          [x, 6.75, 1.7],
          [x, 6.75, -0.6],
        ];
      if (s > 0) q.reverse();
      a.quad('paint', ...q, [0, 0, 1, 1], rd);
    }
    a.flat('paint', -w / 2, w / 2, -0.6, 1.7, 6.75, 0, rd);
    for (let i = 0; i < 6; i++) {
      const x = -3.8 + i * 1.5;
      a.beam('paint', [x, 6.8, 1.6], [x, 7.05, 2.3], 0.025, 0.025, 4, a.DARK);
      box('paint', x, 6.95, 2.35, 0.3, 0.16, 0.2, C(0x33363a));
    }
    plantPot(-w / 2 + 0.9, 0.75, 'ball', 0.6);
    plantPot(w / 2 - 0.7, 0.75, 'ball', 0.6);
    a.scooter(1.7, 2.3, 0.6);
  }
  function cash(w = 5) {
    const bl = C(0x0c3c78);
    upper(w, 15, 4.2, 3, {
      cell: 'uCurtain',
      wall: 0xdfe6ec,
      trim: 0x0c3c78,
      acc: 0x0c3c78,
      rail: null,
      bays: 1,
      proj: 0.3,
    });
    a.wall('paint', -w / 2, w / 2, 0.15, 4.2, -2.2, 0, C(0xe6ecf0));
    for (const s of [-1, 1]) {
      a.side('paint', s * (w / 2 - 0.2), -2.2, 0, 0, 4.2, -s, 0, C(0xdfe6ea));
      box('paint', s * (w / 2 - 0.12), 0, -0.2, 0.24, 4.2, 0.5, bl, 'FLR');
      a.beam('paint', [s * 1.5, 0, 0.25], [s * 2, 3.2, 0.9], 0.16, 0.16, 8, C(0xf2f3f2));
    }
    a.flat('paint', -w / 2, w / 2, -2.2, 0.2, 0.16, 0, C(0xc9c6bf));
    a.under('paint', -w / 2, w / 2, -2.2, 1, 3.18, C(0xf6f7f7));
    for (const x of [-1.35, 0, 1.35]) {
      box('paint', x, 0.16, -1.85, 1, 1.75, 0.6, C(0xd9dfe3));
      sg('atm', x - 0.48, x + 0.48, 0.7, 1.86, -1.53);
    }
    box('paint', 0, 3.2, 0.35, w, 1.75, 1.5, bl, 'FLRTU');
    sg('cash', -w / 2 + 0.1, w / 2 - 0.1, 3.3, 4.85, 1.13);
    box('paint', 0, 4.95, 0.2, w, 5.6, 0.5, bl, 'FLRTU');
    sg('cash', -1.9, 1.9, 6.4, 8.3, 0.48);
  }
  function mart(w = 15) {
    const D = 14,
      cream = 0xead9b6,
      brick = C(0xa8503a),
      x0 = -w / 2;
    upper(w, D, 6.2, 2, {
      cell: ['uBrown', 'uGrille'],
      wall: cream,
      trim: 0xd9c79d,
      acc: 0xa8503a,
      rail: 'rBars',
      bays: 4,
      roof: 0x9a8a78,
      proj: 1.3,
      fh: 3.5,
    });
    for (const y of [6.3, 9.8])
      for (let i = 0; i < 4; i += 1)
        box(
          'fac',
          x0 + ((i + 0.5) * w) / 4,
          y + 0.1,
          1.32,
          w / 4 - 0.3,
          0.85,
          0.08,
          WH,
          'FLRT',
          U[i % 2 ? 'sBrick' : 'lattice'],
        );
    for (let i = 0; i < 4; i++)
      a.wall(
        'fac',
        x0 + (i * w) / 4,
        x0 + ((i + 1) * w) / 4,
        0.1,
        4.1,
        -1,
        U[['gStore', 'gHalf', 'gStore', 'gTools'][i]],
        WH,
        C(0xffffff, 0.8),
      );
    for (let i = 0; i < 5; i++)
      box('paint', x0 + 0.2 + (i * (w - 0.4)) / 4, 0, -0.4, 0.4, 6.2, 1.2, i % 2 ? brick : C(cream), 'FLR');
    a.under('paint', x0, -x0, -1, 0.4, 4.12, C(0x9a8a6d));
    box('fac', 0, 4.1, -0.05, w, 2.1, 0.4, WH, 'F', [
      U.lattice[0],
      U.lattice[1],
      U.lattice[2],
      lerp(U.lattice[1], U.lattice[3], 0.25),
    ]);
    box('paint', 0, 3.95, 1.25, w - 0.4, 2.1, 0.3, C(0x8e362c));
    sg('mart', x0 + 0.3, -x0 - 0.3, 4, 6, 1.42);
    a.awning(x0 + 0.1, -x0 - 0.1, 3.92, 4, C(0xd8503f), true);
    box('paint', 0, 0.02, -0.2, w, 0.12, 6, C(0xb7b0a2), 'FLRT');
    for (const x of [-5.6, -3.2, 2.6, 5.4]) {
      a.crates(x, 0.7);
      a.crates(x + 0.7, 1);
    }
    a.sacks(-1.2, 1.1);
    drums(x0 - 3.6, 1.8, 5);
    drums(x0 - 3.4, 1, 5);
    a.shopSign(x0 - 4.2, x0 - 0.3, 2.6, 0.9, 5, 1.2);
    a.sheet(x0 - 4.4, x0, 3.6, -3, 3, 1.6, C(0x7fa1b8));
    a.wall('fac', x0 - 4.3, x0, 0, 3.4, -2.6, U.gTools, WH);
    a.cobb(x0 - 2.2, -1, 4.4, 4.6);
    people(5, -6, 6, 1.5, 4.6, { y: 0.02 });
    a.scooter(3.4, 4.3, 0.4);
    a.scooter(4.5, 4.4, 0.3);
    a.scooter(-4.6, 4.5, -0.4);
  }

  function westBank() {
    const sp = W5.nearest(650, 4884).s,
      WEr = rev(WE);
    // pavements on the shop side, kerbed; the flyover strip gets its own below
    pave(W5, 4, W5.length - 1, 5.05, 11, { m: 0.2, k: 'tile', scale: 2.4, step: 2.5, h: 0.13 });
    pave(S5, 14, 190, 8.3, 19, { k: 'tile', scale: 2.4, h: 0.13 });
    pave(W_, 26, 215, 5, 10, { k: 'tile', scale: 2.4, h: 0.13 });
    pave(rev(W_), 0, 184, 5, 10, { k: 'tile', scale: 2.4, h: 0.13 });
    G_('urban');
    {
      const g = G_('urban');
      for (let x = 440; x < 830; x += 26)
        for (let n = -5270; n < -4540; n += 26) {
          if (x + 26 > bankX(0, n) - 14 || x + 26 > bankX(0, n + 26) - 14) continue;
          const q = C(0xa39a88, 0.9 + R() * 0.16);
          g.m.identity();
          g.grid((u, v) => [x + u * 26, -0.045, -(n + v * 26)], 1, 1, {
            col: q,
            uv: (u, v) => [(x + u * 26) / 7, (n + v * 26) / 7],
            nrm: () => [0, 1, 0],
          });
        }
    }
    // shops along the west kerb, the landmark group just ahead of the start point
    a.row(W5, 6, sp + 2, { half: 0, setback: [10.8, 11.2], mix: [0, 0.03, 0.14, 0.99] });
    a.front(W5, sp + 6.2, 10.8);
    frameOld();
    a.front(W5, sp + 16.5, 10.6);
    optic();
    a.front(W5, sp + 24.2, 10.6);
    cash();
    a.front(W5, sp + 31.5, 10.8);
    a.run(2, { tight: true });
    {
      a.front(W5, sp + 11, 6.2);
      sg('v2500', -0.42, 0.42, 1.6, 4.9, 0.05, 0, 0.1);
      a.cyl(-0.55, 0, 0, 0.05, 0.05, 5, 6, a.STEEL);
      a.cyl(0.55, 0, 0, 0.05, 0.05, 5, 6, a.STEEL);
      a.ccir(0, 0, 0.3);
    }
    // the mart on the corner south of the junction looks straight at arriving drivers
    a.frame(667.5, 4964.5, atan2(-14, -84) + 0.02, 2);
    mart();
    a.frame(652.6, 4969, atan2(-14, -84), 2);
    a.run(1, { tight: true, low: true });
    a.row(S5, 38, 180, { half: 0, setback: [19.5, 20], mix: [0.02, 0.08, 0.3, 0.98] });
    a.row(W_, 48, 170, { half: 0, setback: [10.6, 11.2], mix: [0.02, 0.08, 0.24, 0.97] });
    a.row(rev(W_), 40, 172, { half: 0, setback: [10.6, 11.2], mix: [0.04, 0.1, 0.3, 0.97] });
    const FO = flyover();
    plaza([
      [650, -4951.8],
      [678, -4953.6],
      [684.6, -4966],
      [684, -4972],
      [646, -4972],
    ]);
    plaza([
      [661, -4897.5],
      [668.5, -4896.5],
      [676, -4913],
      [675.6, -4931],
      [672.5, -4927],
    ]);
    plaza([
      [704, -4942],
      [746, -4935.9],
      [746, -4933.6],
      [704, -4940.6],
    ]);
    a.frame(712, 4940.4, 0, 1);
    a.cyl(0, 0.13, 0, 0.14, 0.07, 9.6, 8, a.GREY);
    for (const q of [-1, 1]) {
      a.beam('paint', [0, 9.6, 0], [0.3, 10.2, q * 2], 0.05, 0.035, 5, a.GREY);
      box('paint', 0.3, 10.15, q * 2.3, 0.26, 0.1, 0.7, C(0xc9cdd0), 'FBLRTU');
    }
    a.ccir(0, 0, 0.3);
    for (let x = 718; x < 745; x += 2.1) put('bush', x, 0.12, 4940.4 - (x - 712) * 0.152, rr(0.55, 0.8));
    pave(EW, 1096, 1152, 5.1, 13, { k: 'tile', scale: 2.4, h: 0.13 });
    a.front(EW, 1117, 13.4);
    a.market(27);
    a.front(EW, 1140, 13.4);
    a.run(3, { tight: true });
    a.sub(-6.85, -6, -PI / 2);
    box('paint', 0, 2.5, 0, 7.3, 3.8, 0.1, C(0x6a7074));
    sg('hotel', -3.5, 3.5, 2.65, 6.15, 0.08);
    pave(EW, 1160, 1262, 5.1, 11, { k: 'tile', scale: 2.4, h: 0.13 });
    a.front(EW, 1240, 12.4);
    a.market(25);
    for (let s = 1100; s < 1150; s += 7) {
      a.front(EW, s, 8.6);
      R() < 0.5 ? a.scooter(0, 0, rr(-0.3, 0.3)) : R() < 0.5 ? a.stall(0, 0) : a.cart(0, 0, 0);
      people(1, -1, 2, 1, 2);
    }
    a.frame(670, 4910, 0, 1);
    a.stall(0, 0);
    a.umbrella(1.5, 6, 1.6);
    a.table(1.4, 6);
    {
      const p = [
        [666, -4902],
        [673, -4920],
        [669.5, -4905],
      ];
      for (const [x, n] of p) {
        put('bush', x, 0.13, -n, 1.1);
        person(x + 1, -n + 1.2, R() * 6);
      }
    }
    // market and houses east of the flyover
    const FR = rev(FO),
      sOf = n => {
        let b = 0,
          d = 1e9;
        for (let s = 0; s < FR.length; s += 2) {
          const e = abs(-FR.at(s).z - n);
          if (e < d) ((d = e), (b = s));
        }
        return b;
      };
    a.row(FR, sOf(-4897), sOf(-4700), { half: 0, setback: [11.4, 12.2], mix: [0.02, 0.06, 0.5, 0.97] });
    a.row(FR, sOf(-5185), sOf(-5000), { half: 0, setback: [11.4, 12.2], mix: [0.05, 0.15, 0.55, 0.97] });
    pave(FR, sOf(-4905), sOf(-4690), -4.4, 10.5, { k: 'tile', scale: 2.4, h: 0.13, m: 0.3 });
    pave(FR, sOf(-5200), sOf(-4953), -2, 10.5, { k: 'tile', scale: 2.4, h: 0.13, m: 0.3 });
    // life under the deck
    for (let s = sOf(-4895); s < sOf(-4710); s += rr(5, 8)) {
      a.front(FR, s, 3.2);
      const p = a.W(0, 0, 0);
      if (gap(p[0], p[2]) < 2.6) continue;
      const k = R();
      k < 0.35
        ? a.stall(0, 0)
        : k < 0.55
          ? a.cart(0, 0, rr(-0.3, 0.3))
          : k < 0.75
            ? (a.table(0, 0), a.umbrella(0.2, 0))
            : a.scooter(0, 0, rr(-0.4, 0.4));
      people(2, -2, 2, -2.4, 0);
    }
    for (let s = 20; s < 118; s += 5.2) {
      a.front(S5, s, 12.5);
      const k = R();
      if (gap(a.getF().x, a.getF().z) < 2) continue;
      k < 0.5 ? a.stall(0, 0) : k < 0.8 ? a.scooter(0, 1.5, rr(-0.3, 0.3)) : a.cart(0, 1, 0);
    }
    for (let s = 20; s < W5.length - 6; s += rr(4, 8)) {
      a.front(W5, s, 8.6);
      people(R() < 0.4 ? 2 : 1, -1.5, 1.5, -1, 1.6);
    }
    for (const [d, k] of [
      [3, 'u'],
      [-8, 's'],
      [-14, 'u'],
      [-20, 'c'],
      [34, 'u'],
    ]) {
      a.front(W5, sp + d, 7.4);
      if (k === 'u') {
        a.umbrella(0, 0, 1.6);
        a.table(0.1, 0);
        person(...[a.W(-0.8, 0, 0)].flatMap(p => [p[0], p[2]]), a.getF().rot + PI / 2, { sit: true });
      } else if (k === 's') a.stall(0, 0);
      else a.cart(0, 0, 0.1);
    }
    // poles, lamps, masts, signs
    a.powerLine(W5, 10, W5.length - 8, 5.75, { step: 31 });
    a.powerLine(W_, 58, 215, 5.8);
    a.powerLine(S5, 22, 185, 9.2);
    a.lights(rev(N5), 12, 108, 5.4, { arms: -1, step: 34 });
    a.frame(618, 5004, 0.4, 2);
    a.tower(46);
    a.frame(588, 4862, 0.2, 0);
    a.tower(38);
    a.frame(770, 4806, 0.5, 2);
    a.tower(34);
    a.along(W5, sp + 40, 6.6);
    post('road', 3.2, 1.6, 2.7);
    a.along(W5, sp - 58, 6.4);
    post('nr5', 2.6, 0.65, 2.6);
    a.frame(700, 4972, 0, 2);
    // yellow wall, trees behind it, on the way to the bridge ramp
    {
      const y = C(0xd8a93c),
        y2 = C(0xc08f2c),
        s0 = 192,
        s1 = 292;
      sweep(
        WE,
        s0,
        s1,
        [
          [8.9, 0],
          [8.9, 2],
          [8.99, 2.02],
          [8.99, 2.16],
          [8.5, 2.16],
          [8.5, 2.02],
          [8.59, 2],
          [8.59, 0],
        ],
        { lift: false, step: 5, col: [y, y2, C(0xe8c777), C(0xe8c777), C(0xe8c777), y2, y] },
      );
      for (let s = s0; s <= s1; s += 4) {
        a.along(WE, s, 8.74);
        box('paint', 0, 0, 0, 0.42, 2.35, 0.42, y2);
        box('paint', 0, 2.35, 0, 0.52, 0.1, 0.52, C(0xe8c777));
        a.cobb(0, 2, 0.4, 4.1);
        for (const d of [1, 2, 3]) a.cyl(0, 2.16, d, 0.012, 0.004, 0.3, 3, a.DARK, false);
      }
      for (let s = s0 + 2; s < s1; s += rr(6.5, 9)) {
        const p = WE.at(s, rr(11.5, 14));
        put('big', p.x, 0, p.z, rr(0.8, 1.1));
        const q = WE.at(s + 3, 10.3);
        put('bush', q.x, 0.1, q.z, rr(1.2, 2));
      }
      pave(WE, 186, 262, 5.1, 8.4, { k: 'tile', scale: 2.4, h: 0.13 });
    }
    {
      a.frame(744, 5000, PI - 0.15, 2);
      a.warehouse(26, 16, 5, { roof: 0x5f86ad });
      for (const [x, n, r] of [
        [728, -4983, 0.1],
        [716, -4888, 0],
        [738, -4884, 0.2],
        [764, -4896, -0.1],
      ]) {
        a.frame(x, -n, -n > 4950 ? PI + r : r, 2);
        a.house(rr(9, 11), rr(9, 12), 2);
      }
    }
    for (const [x, n, s] of [
      [633, -4934, 0.9],
      [622, -4968, 1],
      [757, -4909, 1.05],
      [700, -4988, 0.95],
      [590, -4975, 1.1],
      [590, -4932, 1],
    ])
      if (gap(x, -n) > 1) {
        put('big', x, 0, -n, s);
        a.colliders.push({ type: 'circle', x, z: -n, r: 0.4 });
      }
    // roofs behind the front rows
    const cols = a.colliders.map(c => [c.x, c.z, c.r ?? hypot(c.hw, c.hd) * 0.8]);
    for (let n = -4600; n > -5230; n -= 19)
      for (let x = 470; x < 850; x += 19) {
        const X = x + rr(-4, 4),
          N = n + rr(-4, 4),
          wb = bankX(0, N);
        if (
          X > wb - 24 ||
          gap(X, -N) < 15 ||
          hypot(X - 744, N + 5000) < 20 ||
          cols.some(c => hypot(c[0] - X, c[1] + N) < c[2] + 8)
        )
          continue;
        const k = R();
        a.frame(X, -N, pick([0, PI / 2, PI, -PI / 2]) + 0.2, chAt(X, -N));
        if (k < 0.66) a.house(rr(8, 12), rr(9, 13), 1 + ((R() * 2.6) | 0));
        else if (k < 0.78) a.warehouse(rr(11, 15), rr(10, 14), rr(4, 5.5));
        else put('big', X, 0, -N, rr(0.8, 1.2));
      }
  }
  function frameOld() {
    // brick and stucco house with a tin lean-to, drums and a hoarding
    a.frameKeep(() => {
      a.sub(0, -6.4);
      a.villa(8.4, 9, 2, 0xa04a34, 0xe6cf9f);
      a.cobb(0, 0, 8.4, 9);
    });
    a.wall('fac', -4.2, 4.2, 0, 3, -1.86, U.sBrick, WH);
    a.wall('fac', -3.8, 0.2, 0.1, 2.8, -1.8, U.gHalf, WH);
    a.sheet(-4.3, 4.3, 3.5, -2, 2.9, 0.9, C(0x7fa1b8));
    for (const x of [-4.1, 0, 4.1]) box('paint', x, 0, 0.8, 0.08, 2.9, 0.08, C(0x7a6248), 'FBLR');
    a.shopSign(-4, -0.2, 2.75, 0.8, 9, 0.85);
    drums(1, 0.3, 5);
    drums(1.3, -0.5, 5);
    a.crates(-3.4, 0.4);
    a.sacks(-2, 0.3);
    a.scooter(-1, 3.4, 0.5);
    person(...[a.W(-1.4, 0, 1.6)].flatMap(p => [p[0], p[2]]), 1);
  }
  function post(n, w, h, y) {
    for (const x of [-w * 0.3, w * 0.3]) a.cyl(x, 0, -0.08, 0.06, 0.06, y + h * 0.95, 6, a.STEEL, false);
    box('paint', 0, y, 0, w, h, 0.06, C(0xc9ced0), 'BLRTU');
    sg(n, -w / 2, w / 2, y, y + h, 0.05);
    a.ccir(0, 0, w * 0.33);
  }

  function flyover() {
    const FO = smoothPath(
        [
          [548, -4560],
          [566, -4632],
          [589, -4690],
          [628, -4795],
          [666, -4888],
          [681, -4925],
          [702, -4964],
          [725, -5058],
          [735, -5100],
          [752, -5180],
          [772, -5262],
        ],
        6,
      ),
      LN = FO.length,
      RP = 105,
      T = 7.6,
      y = s => T * sm(0, RP, s) * sm(LN, LN - RP, s);
    const cc = C(0xbdb8ac),
      st = C(0x85888a),
      st2 = C(0x74787b),
      sa = 62,
      sb = LN - 62; // girders between the abutments
    sweep(
      FO,
      0,
      LN,
      [
        [4.7, -0.32],
        [4.75, 0.95],
        [4.5, 0.95],
        [4.45, 0],
        [-4.45, 0],
        [-4.5, 0.95],
        [-4.75, 0.95],
        [-4.7, -0.32],
        [4.7, -0.32],
      ],
      { y0: y, step: 5, col: [cc, cc, cc, C(0x6a6a6b), cc, cc, cc, C(0x9d988d)] },
    );
    for (const o of [-4.62, 4.62])
      for (let s = 4; s < LN - 4; s += 4) {
        const p = FO.at(s, o),
          q = FO.at(s + 4, o);
        id(p.x, p.z);
        a.beam('metal', [p.x, y(s) + 1.22, p.z], [q.x, y(s + 4) + 1.22, q.z], 0.05, 0.05, 5, C(0xa9b0b4));
        a.beam('paint', [p.x, y(s) + 0.94, p.z], [p.x, y(s) + 1.22, p.z], 0.035, 0.035, 4, C(0x9aa2a6));
      }
    for (const o of [-3.45, -1.15, 1.15, 3.45]) {
      sweep(
        FO,
        sa,
        sb,
        [
          [o + 0.3, -1.72],
          [o + 0.3, -1.66],
          [o + 0.03, -1.66],
          [o + 0.03, -0.38],
          [o + 0.3, -0.36],
          [o + 0.3, -0.31],
        ].concat([]),
        { y0: y, step: 6, col: st },
      );
      sweep(
        FO,
        sa,
        sb,
        [
          [o - 0.3, -0.31],
          [o - 0.3, -0.36],
          [o - 0.03, -0.38],
          [o - 0.03, -1.66],
          [o - 0.3, -1.66],
          [o - 0.3, -1.72],
          [o + 0.3, -1.72],
        ],
        { y0: y, step: 6, col: st },
      );
      for (let s = sa + 1; s < sb; s += 3) {
        a.along(FO, s, o);
        const Y = y(s);
        for (const e of [-0.15, 0.15]) {
          a.wall('paint', e - 0.12, e + 0.12, Y - 1.66, Y - 0.38, 0.01, 0, st2);
          a.back('paint', e - 0.12, e + 0.12, Y - 1.66, Y - 0.38, -0.01, 0, st2);
        }
      }
    }
    for (let s = sa + 4; s < sb; s += 9) {
      a.along(FO, s, 0);
      const Y = y(s);
      for (const o of [-2.3, 0, 2.3]) {
        a.beam('paint', [o - 1.1, Y - 1.5, 0], [o + 1.1, Y - 0.55, 0], 0.05, 0.05, 4, st2);
        a.beam('paint', [o + 1.1, Y - 1.5, 0], [o - 1.1, Y - 0.55, 0], 0.05, 0.05, 4, st2);
        a.beam('paint', [o - 1.1, Y - 1.5, 0], [o + 1.1, Y - 1.5, 0], 0.05, 0.05, 4, st2);
      }
    }
    // solid approach ramps
    for (const [p, q] of [
      [0, sa + 0.5],
      [sb - 0.5, LN],
    ]) {
      const c = C(0xa9a498);
      sweep(
        FO,
        p,
        q,
        [
          [4.55, 0, 1],
          [4.55, -0.3],
        ],
        { y0: y, step: 4, col: c },
      );
      sweep(
        FO,
        p,
        q,
        [
          [-4.55, -0.3],
          [-4.55, 0, 1],
        ],
        { y0: y, step: 4, col: c },
      );
      for (let s = p + 6; s < q; s += 12) {
        a.along(FO, s);
        if (y(s) > 0.3) a.cobb(0, 0, 9.4, 12.2);
      }
      const e = p ? p : q;
      a.along(FO, e, 0);
      (p ? a.wall : a.back)('paint', -4.55, 4.55, 0, y(e) - 0.3, 0, 0, c);
    }
    // T piers: greedy spacing, never closer than 1.4 m to a carriageway edge
    const ok = s => {
      const p = FO.at(s);
      return gap(p.x, p.z) >= 1.45;
    };
    const P = [];
    for (let s = sa + 14; s < sb - 6;) {
      let q = s;
      while (!ok(q) && q < sb) q++;
      if (q >= sb) break;
      P.push(q);
      let n = q + 31;
      while (!ok(n) && n > q + 17) n--;
      s = ok(n) ? n : q + 31;
    }
    for (const s of P) {
      a.along(FO, s, 0);
      const Y = y(s) - 1.74,
        w = 1.05,
        d = 0.85,
        g = G_('smooth'),
        f = a.getF(),
        pc = C(0xb9b4a8);
      g.at(f.x, 0, f.z, f.rot);
      g.grid(
        (u, v) => {
          const t = u * TAU,
            k = 1 + 0.55 * v ** 5,
            e = 3.2;
          const cx = Math.sign(cos(t)) * abs(cos(t)) ** (2 / e),
            cz = Math.sign(sin(t)) * abs(sin(t)) ** (2 / e);
          return [-cx * w * k, v * (Y - 1.5), cz * d * (1 + 0.1 * v ** 5)];
        },
        24,
        9,
        {
          closeU: true,
          col: (u, v) => {
            const b = 0.82 + 0.18 * sm(0, 0.25, v);
            return pc.map(q => q * b);
          },
        },
      );
      const pr = [
          [1.4, Y - 1.55],
          [4.55, Y - 0.62],
          [4.55, Y],
        ],
        z = 1.02;
      for (const e of [1, -1]) {
        const q = [
          [-4.55, Y],
          [-4.55, Y - 0.62],
          [-1.4, Y - 1.55],
          [1.4, Y - 1.55],
          [4.55, Y - 0.62],
          [4.55, Y],
        ].map(p => [p[0] * e, p[1], z * e]);
        a.quad('paint', q[0], q[1], q[2], [q[2][0], Y, z * e], [0, 0, 1, 0.5], pc);
        a.quad('paint', q[2], q[3], [q[3][0], Y, z * e], [q[2][0], Y, z * e], [0, 0, 1, 0.5], pc);
        a.quad('paint', q[3], q[4], q[5], [q[3][0], Y, z * e], [0, 0, 1, 0.5], pc);
        const m = [
          [1.4, Y - 1.55],
          [4.55, Y - 0.62],
          [4.55, Y],
        ];
        for (let i = 0; i < 2; i++) {
          const A = m[i],
            B = m[i + 1];
          a.quad(
            'paint',
            [A[0] * e, A[1], z * e],
            [A[0] * e, A[1], -z * e],
            [B[0] * e, B[1], -z * e],
            [B[0] * e, B[1], z * e],
            [0, 0, 0.7, 1],
            pc.map(v => v * (i ? 1 : 0.8)),
          );
        }
      }
      a.under(
        'paint',
        -1.4,
        1.4,
        -z,
        z,
        Y - 1.55,
        pc.map(v => v * 0.8),
      );
      a.flat('paint', -4.55, 4.55, -z, z, Y, 0, pc);
      for (const o of [-3.45, -1.15, 1.15, 3.45]) box('paint', o, Y, 0, 0.55, 0.05, 0.6, C(0x2c2c2d), 'FBLR');
      a.beam('paint', [1.35, 0.2, 0.5], [1.35, Y - 1.4, 0.5], 0.07, 0.07, 6, C(0x8f9599));
      g.at(f.x, 0, f.z, f.rot);
      for (let k = 0; k < 4; k++) {
        const c = k & 1 ? C(0x202123) : C(0xdfa21c);
        g.grid(
          (u, v) => {
            const t = u * TAU,
              e = 3.2,
              cx = Math.sign(cos(t)) * abs(cos(t)) ** (2 / e),
              cz = Math.sign(sin(t)) * abs(sin(t)) ** (2 / e);
            return [-cx * (w + 0.015), 0.3 + (k + v) * 0.28, cz * (d + 0.015)];
          },
          24,
          1,
          { closeU: true, col: c },
        );
      }
      a.colliders.push({ type: 'circle', x: f.x, z: f.z, r: 1.05 });
    }
    for (let s = 30; s < LN - 30; s += 36) {
      a.along(FO, s, 4.6, undefined);
      const f = a.getF();
      a.frame(f.x, f.z, f.rot, f.ch, y(s));
      a.cyl(0, 0.9, 0, 0.1, 0.06, 7.4, 7, a.GREY);
      a.beam('paint', [0, 8.2, 0], [-2, 8.6, 0], 0.05, 0.035, 5, a.GREY);
      box('paint', -2.2, 8.55, 0, 0.7, 0.1, 0.25, C(0xc9cdd0), 'FBLRTU');
    }
    return FO;
  }

  // ================================================================== bridge
  function bridge() {
    const s0 = 224,
      s1 = 838,
      cp = [];
    for (let s = 204; s <= 856; s += 4) {
      const p = WE.at(s),
        q = EW.nearest(p.x, p.z),
        r = EW.at(q.s);
      cp.push([(p.x + r.x) / 2, -(p.z + r.z) / 2]);
    }
    const CL = L.path(cp),
      cs = x => {
        let l = 0,
          h = CL.length;
        for (let i = 0; i < 30; i++) {
          const m = (l + h) / 2;
          CL.at(m).x < x ? (l = m) : (h = m);
        }
        return l;
      };
    const con = C(0xc7c2b6),
      con2 = C(0xaeaa9f),
      pc = [con2, con, con, con, WH];
    const eS = p => [EW.nearest(WE.at(p).x, WE.at(p).z).s],
      sides = [
        [WE, s0, s1],
        [EW, eS(s1)[0], eS(s0)[0]],
      ];
    for (const [P, p, q] of sides) {
      // parapet: striped foot inside, stepped concrete, steel rail on posts
      sweep(
        P,
        p,
        q,
        [
          [5.72, -0.55],
          [5.72, 0.92],
          [5.36, 0.92],
          [5.3, 0.56],
          [5.2, 0.5],
        ],
        { step: 6, col: [con2, con, con, con] },
      );
      sweep(
        P,
        p,
        q,
        [
          [5.2, 0.5],
          [5.06, -0.05],
        ],
        { geo: G_('stripe'), us: 3.2, step: 4, col: WH },
      );
      for (let s = p + 1; s < q - 1; s += 2.4) {
        const e = min(q - 0.5, s + 2.4),
          A = P.at(s, 5.54),
          B = P.at(e, 5.54),
          ya = L.elev(P.at(s).x, P.at(s).z),
          yb = L.elev(P.at(e).x, P.at(e).z);
        id(A.x, A.z);
        const rc = C(0x9ba3a7);
        a.beam('paint', [A.x, ya + 1.32, A.z], [B.x, yb + 1.32, B.z], 0.062, 0.062, 7, rc);
        a.beam('paint', [A.x, ya + 0.9, A.z], [A.x, ya + 1.32, A.z], 0.045, 0.04, 5, rc);
      }
      for (let s = p; s < q; s += 18) {
        const e = min(q, s + 18),
          m = P.at((s + e) / 2, 5.4),
          A = P.at(s, 5.4),
          B = P.at(e, 5.4);
        a.colliders.push({
          type: 'obb',
          x: m.x,
          z: m.z,
          hw: 0.32,
          hd: hypot(B.x - A.x, B.z - A.z) / 2 + 0.2,
          rot: atan2(B.x - A.x, B.z - A.z),
        });
      }
      for (const e of [p, q]) {
        const c = P.at(e, 5.4);
        a.frame(c.x, c.z, c.heading, chAt(c.x, c.z), L.elev(c.x, c.z));
        box('paint', 0, 0, 0, 0.75, 1.35, 0.75, con);
        for (let k = 0; k < 4; k++)
          box('paint', 0, 0.1 + k * 0.28, 0, 0.78, 0.28, 0.78, k & 1 ? C(0x222325) : C(0xdfa21c), 'FBLR');
      }
      // lamp posts outside the parapet
      for (let s = p + 14; s < q; s += 36) {
        const c = P.at(s, 5.95),
          y = L.elev(P.at(s).x, P.at(s).z);
        a.frame(c.x, c.z, c.heading + PI, chAt(c.x, c.z), y);
        const g = C(0xaab1b5);
        box('paint', 0, -0.35, 0, 0.5, 0.4, 0.6, con);
        a.cyl(0, 0.05, 0, 0.13, 0.065, 9.2, 9, g);
        a.beam('paint', [0, 9.15, 0], [-1.2, 9.75, 0], 0.055, 0.045, 6, g);
        a.beam('paint', [-1.2, 9.75, 0], [-2.5, 9.9, 0], 0.045, 0.035, 6, g);
        box('paint', -2.8, 9.84, 0, 0.8, 0.09, 0.27, C(0xd3d7d9), 'FBLRTU');
        box('paint', 0, 1.2, 0.14, 0.2, 0.45, 0.1, C(0x8d9498));
      }
    }
    // central barrier, one hollow double wall that carries the anchors
    const b0 = cs(748),
      b1 = cs(1350);
    {
      const h = 0.84;
      sweep(
        CL,
        b0,
        b1,
        [
          [0.6, 0.4],
          [0.55, h],
          [0.36, h],
          [0.36, 0.25],
          [-0.36, 0.25],
          [-0.36, h],
          [-0.55, h],
          [-0.6, 0.4],
        ],
        { step: 6, col: con },
      );
      sweep(
        CL,
        b0,
        b1,
        [
          [0.74, -0.05],
          [0.6, 0.4],
        ],
        { geo: G_('stripe'), us: 3.2, step: 4 },
      );
      sweep(
        CL,
        b0,
        b1,
        [
          [-0.6, 0.4],
          [-0.74, -0.05],
        ],
        { geo: G_('stripe'), us: 3.2, step: 4 },
      );
      for (let s = b0; s < b1; s += 18) {
        const e = min(b1, s + 18),
          m = CL.at((s + e) / 2),
          A = CL.at(s),
          B = CL.at(e);
        a.colliders.push({
          type: 'obb',
          x: m.x,
          z: m.z,
          hw: 0.6,
          hd: hypot(B.x - A.x, B.z - A.z) / 2 + 0.2,
          rot: atan2(B.x - A.x, B.z - A.z),
        });
      }
      for (const e of [b0, b1]) {
        const c = CL.at(e),
          d = e === b0 ? -1 : 1;
        a.frame(c.x, c.z, c.heading, chAt(c.x, c.z), L.elev(c.x, c.z));
        for (let k = 0; k < 5; k++) box('paint', 0, k * 0.24, d * 0.4, 1.5, 0.24, 1, k & 1 ? C(0x222325) : C(0xdfa21c));
        a.cobb(0, d * 0.4, 1.5, 1);
      }
    }
    // deck surface under the asphalt, girder, retaining walls of the ramps, joints
    sweep(
      CL,
      cs(738),
      cs(1366),
      [
        [11.3, -0.05],
        [-11.3, -0.05],
      ],
      { step: 6, col: C(0x9f9b91) },
    );
    const xa = 818,
      xb = 1284,
      ga = cs(xa),
      gb = cs(xb);
    sweep(
      CL,
      ga,
      gb,
      [
        [-11.32, -0.1],
        [-11.32, -0.6],
        [-8, -0.95],
        [-6.2, -2.5],
        [6.2, -2.5],
        [8, -0.95],
        [11.32, -0.6],
        [11.32, -0.1],
      ],
      { step: 6, col: [con, con2, C(0xa39e93), C(0x8f8a80), C(0xa39e93), con2, con] },
    );
    for (const [p, q] of [
      [b0 - 4, ga],
      [gb, b1 + 4],
    ])
      for (let s = p; s < q - 0.1; s += 3) {
        const e = min(q, s + 3),
          c = CL.at(s);
        if (L.elev(c.x, c.z) < 0.02) continue;
        for (const o of [11.32, -11.32]) {
          const A = CL.at(s, o),
            B = CL.at(e - 0.06, o),
            ya = L.elev(CL.at(s).x, CL.at(s).z) - 0.1,
            yb = L.elev(CL.at(e).x, CL.at(e).z) - 0.1;
          id(A.x, A.z);
          const b = a.buf('paint'),
            f = [0, 0, 1, max(0.1, ya / 3)],
            c1 = C(0xa8a397),
            c2 = C(0xbab5a9);
          o > 0
            ? a.wquad(b, [A.x, 0, A.z], [B.x, 0, B.z], [B.x, yb, B.z], [A.x, ya, A.z], f, c1, c2)
            : a.wquad(b, [B.x, 0, B.z], [A.x, 0, A.z], [A.x, ya, A.z], [B.x, yb, B.z], f, c1, c2);
        }
      }
    for (const [s, x] of [
      [ga, xa],
      [gb, xb],
    ]) {
      const c = CL.at(s);
      a.frame(c.x, c.z, c.heading, chAt(c.x, c.z));
      const y = L.elev(c.x, c.z);
      for (const k of [a.wall, a.back]) k('paint', -11.3, 11.3, 0, y - 0.1, 0, 0, C(0x9d988c));
    }
    for (const x of [xa, 906, 950, 1040, 1130, 1174, 1240, xb])
      for (const [P, d] of [
        [WE, 1],
        [EW, 1],
      ]) {
        const q = P.nearest(CL.at(cs(x)).x, CL.at(cs(x)).z).s,
          c = P.at(q),
          y = L.elev(c.x, c.z);
        a.frame(c.x, c.z, c.heading, chAt(c.x, c.z), y);
        box('paint', 0, 0.036, 0, 9.7, 0.012, 0.5, C(0x2a2b2d), 'T');
        for (const z of [-0.27, 0.27]) box('paint', 0, 0.036, z, 9.7, 0.016, 0.07, C(0x8f979b), 'T');
      }
    // piers
    const river = C(0x8d877a),
      pier = (x, big) => {
        const c = CL.at(cs(x)),
          y = L.elev(c.x, c.z) - 2.5,
          g = G_('smooth'),
          k = C(0xb7b2a6),
          wet = (u, v) => {
            const t = sm(0, 0.25, v);
            return k.map((q, i) => q * lerp([0.52, 0.5, 0.42][i], 1, t));
          };
        g.at(c.x, 0, c.z, c.heading);
        const col = (ox, rx, rz, flare) =>
          g.grid(
            (u, v) => {
              const t = u * TAU,
                f = 1 + flare * v ** 4;
              return [ox - cos(t) * rx * f, -1 + v * (y + 1), sin(t) * rz];
            },
            28,
            10,
            { closeU: true, col: wet },
          );
        if (big) {
          col(0, 4.4, 2.1, 0.4);
          g.grid(
            (u, v) => {
              const t = u * TAU,
                r = 1 - 0.06 * v;
              return [-cos(t) * 8.2 * r, -1 + v * 2.2, sin(t) * 4.2 * r];
            },
            32,
            2,
            { closeU: true, col: wet },
          );
          g.grid(
            (u, v) => {
              const t = u * TAU;
              return [-cos(t) * 7.7 * (1 - v), 1.2 + v * 0.05, sin(t) * 3.95 * (1 - v)];
            },
            32,
            2,
            { closeU: true, col: k },
          );
          for (let i = 0; i < 14; i++) {
            const t = (i / 14) * TAU;
            g.push(-cos(t) * 8.15, 0.55, sin(t) * 4.2, atan2(-cos(t) * 0.5, sin(t)));
            g.grid(
              (u, v) => {
                const p = u * TAU,
                  q = v * TAU;
                return [cos(p) * (0.42 + 0.15 * cos(q)), sin(p) * (0.42 + 0.15 * cos(q)), 0.15 * sin(q)];
              },
              12,
              6,
              { closeU: true, col: C(0x1c1c1d) },
            );
            g.pop();
          }
        } else {
          for (const o of [-4.6, 4.6]) col(o, 1.15, 1.15, 0.12);
          a.frame(c.x, c.z, c.heading, chAt(c.x, c.z));
          box('paint', 0, y - 1.2, 0, 13.6, 1.2, 2.5, k, 'FBLRTU');
          box('paint', 0, -0.4, 0, 14, 1.3, 4, C(0x8f897c));
        }
      };
    for (const x of [862, 906, 1174, 1218, 1252]) pier(x);
    pier(950, 1);
    pier(1130, 1);
    // pylons in the median line with a single plane of fan cables
    for (const px of [950, 1130]) {
      const s = cs(px),
        c = CL.at(s),
        y0 = L.elev(c.x, c.z),
        H = 46,
        g = G_('smooth'),
        wc = C(0xe9e8e3),
        dk = C(0xc3c2bc);
      g.at(c.x, y0, c.z, c.heading);
      const ring = v => {
        const h = v * H,
          w = lerp(0.78, 0.62, sm(0, 1, v)),
          d = lerp(1.75, 1.05, sm(0, 0.9, v)) * (1 + 0.35 * (1 - sm(0, 0.07, v))),
          k = 0.22,
          n = 0.12;
        return [
          [w - k, d],
          [n, d],
          [n * 0.8, d - 0.14],
          [-n * 0.8, d - 0.14],
          [-n, d],
          [k - w, d],
          [-w, d - k],
          [-w, k - d],
          [k - w, -d],
          [-n, -d],
          [-n * 0.8, 0.14 - d],
          [n * 0.8, 0.14 - d],
          [n, -d],
          [w - k, -d],
          [w, k - d],
          [w, d - k],
        ].map(p => [p[0], h, p[1]]);
      };
      const NV = 14;
      for (let i = 0; i < 16; i++)
        g.grid((u, v) => ring(v)[(i + (u ? 1 : 0)) % 16].map((q, j) => (j === 1 ? q - 0.3 : q)), 1, NV, {
          col: [2, 9].includes(i) || [1, 3, 10, 12].includes(i) ? dk : wc,
        });
      a.frame(c.x, c.z, c.heading, chAt(c.x, c.z), y0);
      box('paint', 0, H - 0.3, 0, 1.5, 0.5, 2.5, C(0xf2f1ec));
      box('paint', 0, H + 0.2, 0, 0.9, 0.7, 1.6, C(0xdddcd6));
      a.cyl(0, H + 0.9, 0, 0.05, 0.02, 3.4, 5, C(0x8f969a));
      a.beam('paint', [0, H + 0.9, 0.5], [0, H + 1.25, 0.5], 0.13, 0.13, 8, C(0xc4241c), true);
      a.cobb(0, 0, 1.4, 4.2);
      for (let k = 0; k < 4; k++)
        box('paint', 0, 0.15 + k * 0.22, 0, 1.68, 0.22, 4.55, k & 1 ? C(0x222325) : C(0xdfa21c), 'FBLR');
      box('paint', 0, 0, 0, 1.64, 0.15, 4.5, con, 'FBLRT');
      for (const d of [-1, 1])
        for (let i = 0; i < 12; i++) {
          const z = d * (9 + i * 6.3),
            top = H * (0.5 + (0.46 * i) / 11),
            q = CL.at(s + z),
            yb = L.elev(q.x, q.z) + 0.3,
            zT = d * lerp(1.45, 0.95, i / 11),
            t = CL.at(s + zT);
          id(q.x, q.z);
          const A = [q.x, yb, q.z],
            B = [t.x, y0 + top, t.z],
            m = f => A.map((v, j) => lerp(v, B[j], f)),
            l = hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
            cw = C(0xeeeeea);
          a.beam('paint', m(3.4 / l), B, 0.085, 0.085, 7, cw);
          a.beam('paint', A, m(3.4 / l), 0.15, 0.14, 8, C(0xd5d6d3));
          a.beam('paint', m(3.35 / l), m(3.6 / l), 0.17, 0.1, 8, C(0x3a3d40));
          a.beam('paint', m(-0.2 / l), m(0.5 / l), 0.24, 0.2, 8, C(0x9a9d9e), true);
        }
    }
    banksAndBoats(CL, cs);
  }

  function banksAndBoats(CL, cs) {
    const g = G_('bank');
    mt.bank = M.soil;
    const no = (x, s) => sin(x * 0.11 + s) * 0.5 + sin(x * 0.037 + s * 2.1) * 0.8 + sin(x * 0.29 + s) * 0.25;
    const gr = C(0x94ae5c),
      gr2 = C(0xb3b572),
      sd = C(0xdcc193),
      md = C(0x9a8460);
    for (const e of [0, 1]) {
      const d = e ? 1 : -1,
        n0 = -4330,
        n1 = -5420,
        N = 180,
        pr = [
          [-4, -0.35],
          [-1.5, 0.02],
          [1, 0.42],
          [4, 1.05],
          [8, 1.35],
          [14, 1.2],
          [22, 0.5],
          [30, -0.1],
        ];
      g.m.identity();
      g.grid(
        (u, v) => {
          const n = lerp(n0, n1, u),
            i = v * (pr.length - 1),
            p = pr[round(i)],
            w = no(n, e * 5),
            y = p[1] > 0 ? p[1] * (1 + 0.18 * sin(n * 0.19 + i) + 0.14 * sin(n * 0.53)) : p[1];
          return [bankX(e, n) + d * (p[0] + w * 1.6 + 1), max(-0.4, y), -n];
        },
        N,
        pr.length - 1,
        {
          col: (u, v) => {
            const n = lerp(n0, n1, u),
              k = clamp(0.5 + no(n + 40, e * 3) * 0.5);
            const c =
              v < 0.2 ? md : e ? (v < 0.45 ? gr : k > 0.55 ? sd : gr2) : k > 0.8 && v < 0.5 ? md : k > 0.4 ? gr : gr2;
            return c;
          },
          uv: (u, v) => [u * 156, v * 5],
          both: true,
        },
      );
      for (let n = n0; n > n1; n -= rr(2.2, 5)) {
        const c = bankX(e, n),
          under = abs(n + lerp(-4918 * -1, -4854 * -1, e) * 1) < 13;
        if (under) continue;
        const w = no(n, e * 5) * 1.6;
        if (R() < 0.85) put('reed', c + d * (rr(-1.5, 1.4) + w), 0, -n, rr(1.1, 2.2));
        put('bush', c + d * (rr(3, 18) + w), 0.7, -n, rr(1, 2.7), undefined, rr(0.8, 1.05));
        if (R() < (e ? 0.06 : 0.16)) put('big', c + d * rr(9, 17), 0.8, -n, rr(0.7, 1.1));
      }
    }
    // moored and working boats
    const hull = (g, L_, B, H, c, c2, blunt = 0.1) => {
      g.grid(
        (u, v) => {
          const t = v * 2 - 1,
            a_ = abs(t),
            w = (B / 2) * (1 - a_ ** (t > 0 ? 2.4 : 5)) + (blunt * B) / 2,
            k = (u - 0.5) * 2,
            sheer = H * (1 + (t > 0 ? 0.9 : 0.5) * a_ ** 3),
            y = -0.35 + (sheer + 0.35) * abs(k) ** 1.7;
          return [k * w, y, (t * L_) / 2];
        },
        8,
        12,
        { both: true, col: (u, v) => (abs(u - 0.5) > 0.4 ? c2 : c) },
      );
      g.grid(
        (u, v) => {
          const t = v * 2 - 1,
            a_ = abs(t),
            w = ((B / 2) * (1 - a_ ** (t > 0 ? 2.4 : 5)) + (blunt * B) / 2) * 0.86;
          return [(0.5 - u) * -2 * w, H * 0.5, ((t * L_) / 2) * 0.97];
        },
        1,
        10,
        { both: true, col: C(0x8a6a48) },
      );
    };
    const canopy = (g, l, w, h, c) => {
      g.grid(
        (u, v) => {
          const t = (u - 0.5) * 2;
          return [(t * w) / 2, h - 0.45 * t * t, (v - 0.5) * l];
        },
        8,
        1,
        { both: true, col: c },
      );
      for (const x of [-1, 1])
        for (const z of [-1, 0, 1])
          g.loft(
            [
              [x * w * 0.47, 0.3, z * l * 0.46, 0.03],
              [x * w * 0.47, h - 0.42, z * l * 0.46, 0.03],
            ],
            5,
            1,
            { col: C(0x6b5236) },
          );
    };
    const BC = [
      [0x2b6b94, 0xe8e2cf],
      [0x2f7a56, 0xd8c04a],
      [0x8c3a2c, 0xe5dccb],
      [0x4c5a63, 0xc9572f],
      [0x6b4a30, 0x9a7448],
    ];
    const boat = (g, kind) => {
      const [c, c2] = pick(BC).map(q => C(q));
      if (kind === 'long') {
        hull(g, 9, 1.35, 0.55, c, c2);
        canopy(g, 3.4, 1.35, 1.75, C(pick([0x9a8a5e, 0x3f77a4, 0xb0b7ba])));
      } else if (kind === 'small') {
        hull(g, 5.4, 1.05, 0.42, c, c2);
        g.loft(
          [
            [0.2, 0.5, -2, 0.03],
            [0.5, 1.2, -3.1, 0.025],
          ],
          5,
          1,
          { col: C(0x5a4632) },
        );
      } else {
        hull(g, 15, 3.6, 1.1, c, c2, 0.2);
        g.box(0, 0.7, -1.2, 2.7, 1.7, 7.6, C(0xe9e4d4));
        for (let i = 0; i < 5; i++)
          for (const s of [-1, 1]) g.box(s * 1.32, 1.35, -4 + i * 1.4, 0.1, 0.7, 0.9, C(0x2b3c48));
        g.push(0, 0, -1.2);
        canopy(g, 9, 3.3, 2.95, C(0x3f77a4));
        g.pop();
        g.box(0, 0.6, 5, 0.8, 0.7, 0.8, C(0x7a5a3c));
      }
    };
    const sm_ = G_('smooth');
    for (let i = 0; i < 30; i++) {
      const e = i % 3 === 2 ? 1 : 0,
        n = -4600 - i * 23 + rr(-8, 8);
      if (abs(n + (e ? 4858 : 4915)) < 15) continue;
      const x = bankX(e, n) + (e ? -1 : 1) * rr(3.5, 7);
      sm_.at(x, 0, -n, rr(-0.35, 0.35) + (R() < 0.4 ? PI / 2 : 0));
      boat(sm_, pick(['long', 'small', 'long', 'house', 'small']));
    }
    // sand barges
    for (const [x, n, r] of [
      [920, -4775, 0.12],
      [1096, -5010, -0.1],
    ]) {
      const g2 = sm_;
      g2.at(x, 0, -n, r);
      const c = C(0x5b3f33),
        c2 = C(0x2f4a5f);
      g2.grid(
        (u, v) => {
          const t = v * 2 - 1,
            e = abs(t) ** 8,
            k = (u - 0.5) * 2;
          return [k * 5, -0.4 + 2 * (abs(k) > 0.98 ? 1 : 0) + e * 1.1 * (abs(k) > 0.98 ? 0.4 : 1), t * 24];
        },
        2,
        20,
        { both: true, col: (u, v) => (u === 0.5 ? c : c2) },
      );
      g2.box(0, 0.2, 0, 9.6, 1.1, 46, C(0x6d665c));
      g2.grid(
        (u, v) => {
          const X = (u - 0.5) * 2,
            Z = (v - 0.5) * 2,
            h = (1 - X * X) * (1 - Z ** 4) * (2.6 + 0.7 * sin(Z * 7) + 0.3 * sin(X * 9 + Z * 13));
          return [X * 4.4, 1.25 + h, Z * 14 + 4];
        },
        14,
        40,
        { col: C(0xc4a673), both: true },
      );
      g2.box(0, 1.3, -17, 6, 2.6, 6, C(0xe8e6de));
      g2.box(0, 3.9, -17.5, 4.2, 2.1, 4, C(0xf1efe8));
      g2.box(0, 4.5, -15.4, 3.9, 0.9, 0.2, C(0x22333f));
      g2.box(0, 6, -17.4, 5, 0.15, 5, C(0x3f77a4));
      for (const s of [-1, 1])
        for (let i = 0; i < 9; i++) g2.ball(s * 5.1, 0.7, -20 + i * 5, 0.2, 0.5, 0.5, 8, 6, { col: C(0x1c1c1d) });
    }
    // two long-tail boats under way
    const mv = [0, 1].map(i => {
      const q = new Geo();
      boat(q, 'long');
      person2(q);
      const m = q.mesh(mt.smooth);
      m.matrixAutoUpdate = true;
      m.name = 'west_boat' + i;
      a.group.add(m);
      return m;
    });
    function person2(q) {
      q.loft(
        [
          [0, 0.4, -3.2, 0.16, 0.12],
          [0, 1, -3.2, 0.19, 0.12],
          [0, 1.15, -3.2, 0.06],
        ],
        8,
        2,
        { col: C(0xb8382e) },
      );
      q.ball(0, 1.32, -3.2, 0.1, 0.13, 0.11, 8, 6, { col: C(0x17130f) });
      q.loft(
        [
          [0.1, 0.6, -4.2, 0.03],
          [0.3, 0.2, -6.2, 0.02],
        ],
        5,
        1,
        { col: a.DARK },
      );
    }
    a.update = (dt, t) => {
      mv.forEach((m, i) => {
        const L_ = 760,
          u = (t * (i ? 3.4 : 4.3) + i * 300) % (2 * L_),
          dn = u < L_,
          n = -4560 - (dn ? u : 2 * L_ - u),
          x = lerp(bankX(0, n), bankX(1, n), i ? 0.32 : 0.6) + sin(t * 0.1 + i) * 4;
        m.position.set(x, 0.02 + sin(t * 1.7 + i) * 0.04, -n);
        m.rotation.set(sin(t * 1.3 + i) * 0.015, dn ? 0 : PI, sin(t * 1.1 + i * 2) * 0.03);
      });
    };
    a.update(0, 60);
    // water hyacinth rafts drifting past
    for (let k = 0; k < 34; k++) {
      const n = -4640 - R() * 560,
        x = lerp(bankX(0, n) + 6, bankX(1, n) - 6, k % 2 ? R() : R() < 0.5 ? R() * 0.12 : 1 - R() * 0.1),
        l = rr(3, 9),
        m = 5 + ((R() * 12) | 0),
        t = rr(-0.4, 0.4) + PI / 2;
      for (let i = 0; i < m; i++) {
        const u = (R() + R() - 1) * l,
          w = (R() - 0.5) * l * 0.4;
        put(
          'reed',
          x + cos(t) * u + sin(t) * w,
          -0.08,
          -n + sin(t) * u - cos(t) * w,
          rr(0.5, 0.85),
          undefined,
          1.25,
          0.45,
        );
      }
    }
  }

  // ================================================================== boulevard
  function boulevard() {
    const cp = [];
    for (let s = 846; s <= 1002; s += 4) {
      const p = WE.at(s),
        r = EW.at(EW.nearest(p.x, p.z).s);
      cp.push([(p.x + r.x) / 2, -(p.z + r.z) / 2]);
    }
    const BL = L.path(cp),
      ce = [];
    for (let s = 1131; s <= 1290; s += 4) {
      const p = WE.at(s),
        r = EW.at(EW.nearest(p.x, p.z).s);
      ce.push([(p.x + r.x) / 2, -(p.z + r.z) / 2]);
    }
    const BE = L.path(ce);
    // concrete carriageways, ring included
    const g = G_('slab');
    g.m.identity();
    const uvw = f => ({
      col: WH,
      uv: (u, v) => {
        const p = f(u, v);
        return [p[0] / 10, p[2] / 10];
      },
      nrm: () => [0, 1, 0],
    });
    const span = (P, s0, s1, st) => {
      for (let s = s0; s < s1 - 0.1; s += st) {
        const q = t => {
            const p = P.at(t),
              w = WE.nearest(p.x, p.z).s,
              e = EW.nearest(p.x, p.z).s;
            return [EW.at(e, 5.15), WE.at(w, 5.15)];
          },
          A = q(s),
          B = q(min(s1, s + st));
        const f = (u, v) => {
          const x = v ? B : A,
            c = x[u];
          return [c.x, 0.032, c.z];
        };
        g.grid(f, 1, 1, uvw(f));
      }
    };
    span(BL, 10, BL.length, 5);
    span(BE, 0, BE.length, 5);
    {
      const f = (u, v) => {
        const t = u * TAU,
          r = lerp(31.9, 44.6, v);
        return [RC[0] + sin(t) * r, 0.034, RC[1] + cos(t) * r];
      };
      g.grid(
        (u, v) => f(u, 1 - v),
        96,
        1,
        uvw((u, v) => f(u, 1 - v)),
      );
    }
    for (const [P, w, s0, s1] of [
      [SN, 16, 0, 60],
      [SS, 16, 0, 60],
    ])
      for (let s = s0; s < s1; s += 6) {
        const f = (u, v) => {
          const p = P.at(s + v * 6, (u - 0.5) * (w + 0.3));
          return [p.x, 0.031, p.z];
        };
        g.grid(f, 1, 1, uvw(f));
      }
    patch(
      'slab',
      [
        [1506, -4828],
        [1531, -4838],
        [1531, -4780],
        [1506, -4796],
      ],
      0.029,
      10,
    );
    patch(
      'slab',
      [
        [1604, -4828],
        [1652, -4796],
        [1652, -4769],
        [1604, -4769],
      ],
      0.029,
      10,
    );
    // zebra crossings with long bars
    const zebra = (P, s, w0 = -10.2, w1 = 10.2, n = 9) => {
      const q = G_('white');
      q.m.identity();
      for (let i = 0; i < n; i++) {
        const e = s + i * 0.95,
          c = [P.at(e, w0), P.at(e, w1), P.at(e + 0.42, w1), P.at(e + 0.42, w0)];
        q.grid(
          (u, v) => {
            const p = c[v ? (u ? 2 : 3) : u ? 1 : 0];
            return [p.x, 0.046, p.z];
          },
          1,
          1,
          { col: C(0xe9e6dc), nrm: () => [0, 1, 0] },
        );
      }
    };
    zebra(BL, 26);
    zebra(BL, 112);
    zebra(BE, 40);
    zebra(SS, 14, -7.6, 7.6, 6);
    zebra(SN, 14, -7.6, 7.6, 6);
    // median of the avenue: flush hatched strip with a few marker posts between the crossings
    for (const [P, s0, s1] of [
      [BL, 40, 106],
      [BE, 52, 126],
    ])
      for (let s = s0; s < s1; s += 2.4) {
        const p = P.at(s, -0.85),
          q = P.at(s + 1.3, 0.85),
          r = P.at(s + 1.65, 0.85),
          t = P.at(s + 0.35, -0.85);
        const k = G_('white');
        k.m.identity();
        k.grid(
          (u, v) => {
            const e = u ? (v ? r : q) : v ? t : p;
            return [e.x, 0.045, e.z];
          },
          1,
          1,
          { col: C(0xdfa92c), nrm: () => [0, 1, 0] },
        );
      }
    // pavements
    pave(WE, 852, 1012, 5.1, 12.5);
    pave(EW, 322, 470, 5.1, 58);
    pave(WE, 1126, 1282, 5.1, 11.5);
    pave(EW, 58, 200, 5.1, 11.5);
    {
      const pts = [];
      for (let i = 0; i <= 120; i++) {
        const t = (i / 120) * TAU;
        pts.push([RC[0] + cos(t) * 44.35, -RC[1] + sin(t) * 44.35]);
      }
      const RP = L.path(pts);
      pave(RP, 0, RP.length, 0, 9, { step: 2 });
      const q = pts.map(p => [lerp(RC[0], p[0], 31.4 / 44.35), lerp(-RC[1], p[1], 31.4 / 44.35)]),
        RI = L.path(q);
      pave(RI, 0, RI.length, -3.2, 0, { step: 2 });
    }
    pave(SS, 26, 180, 8.3, 13.5);
    pave(rev(SS), 0, SS.length - 26, 8.3, 13.5);
    pave(SN, 20, 200, 8.3, 13.5);
    pave(rev(SN), 120, SN.length - 20, 8.3, 13.5);
    // splitter islands
    const island = (pts, plant) => {
      const c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]),
        kc = C(0xc9c4b9),
        h = 0.16;
      id(c[0], -c[1]);
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length],
          b = a.buf('paint'),
          f = (e, k, y) => [lerp(c[0], e[0], k), y, -lerp(c[1], e[1], k)];
        const o = i % 2 ? C(0xdfa21c) : kc;
        const A = [f(p, 1, 0), f(q, 1, 0), f(q, 1, h), f(p, 1, h)];
        const cw = (q[0] - p[0]) * (c[1] - p[1]) - (q[1] - p[1]) * (c[0] - p[0]);
        const w = (B, C_, u, col) => (cw > 0 ? a.wquad(b, ...B, u, col) : a.wquad(b, B[1], B[0], B[3], B[2], u, col));
        w(A, 0, [0, 0, 1, 0.06], kc);
        w([f(p, 1, h), f(q, 1, h), f(q, 0.9, h), f(p, 0.9, h)], 0, [0, 0, 1, 0.1], kc);
        const s = a.buf('soil'),
          t = [f(p, 0.9, h - 0.02), f(q, 0.9, h - 0.02), [c[0], h + 0.1, -c[1]], [c[0], h + 0.1, -c[1]]];
        cw > 0
          ? a.wquad(s, ...t, [0, 0, 1, 1], C(0x7c9a4b))
          : a.wquad(s, t[1], t[0], t[2], t[3], [0, 0, 1, 1], C(0x7c9a4b));
      });
      if (plant)
        for (const [x, n, k, s] of plant) {
          put(k, x, h, -n, s);
          a.colliders.push({ type: 'circle', x, z: -n, r: 0.55 * s });
        }
    };
    island(
      [
        [1508.5, -4812.4],
        [1521, -4816.2],
        [1522.3, -4811],
        [1520.8, -4805],
      ],
      [
        [1518.5, -4811, 'cone', 0.8],
        [1514.5, -4812, 'ball', 0.7],
      ],
    );
    island(
      [
        [1613.8, -4801.5],
        [1615, -4783],
        [1649, -4781.4],
        [1630, -4793.2],
      ],
      [
        [1619, -4794, 'cone', 0.95],
        [1619, -4787, 'cone', 0.95],
        [1626, -4789, 'twin', 0.95],
        [1633, -4786, 'ball', 0.9],
        [1639, -4784, 'ball', 0.75],
      ],
    );
    // street trees in square planters, feather flags, lamps, bins, signal
    const planter = (P, s, o) => {
      const c = P.at(s, o);
      if (gap(c.x, c.z) < 0.8) return;
      a.frame(c.x, c.z, c.heading, chAt(c.x, c.z));
      for (const [x, z, w, d] of [
        [0, 0.7, 1.6, 0.2],
        [0, -0.7, 1.6, 0.2],
        [0.7, 0, 0.2, 1.2],
        [-0.7, 0, 0.2, 1.2],
      ])
        box('paint', x, 0.1, z, w, 0.3, d, C(0xd6d0c2));
      a.flat('soil', -0.6, 0.6, -0.6, 0.6, 0.28, 0, C(0x7a6248));
      put('young', c.x, 0.2, c.z, rr(0.9, 1.15));
      a.ccir(0, 0, 0.8);
    };
    const flag = (P, s, o, n) => {
      const c = P.at(s, o);
      if (gap(c.x, c.z) < 0.7) return;
      a.frame(c.x, c.z, c.heading + PI + rr(-0.5, 0.5), chAt(c.x, c.z));
      const W = a.W,
        u = G[n],
        q = G_('sg');
      q.m.identity();
      box('paint', 0, 0.14, 0, 0.5, 0.16, 0.5, C(0xb3262e));
      a.beam('paint', [0, 0.2, 0], [0, 2.6, 0], 0.022, 0.016, 5, C(0xd9dcde));
      q.grid(
        (x, v) => {
          const h = 0.55 + v * 2.75,
            w = 0.72 * Math.sqrt(clamp(1 - (max(0, v - 0.55) / 0.45) ** 2.2)) * (v < 0.06 ? 0.6 + v * 6 : 1),
            b = 0.5 * sm(0.6, 1, v);
          return W(x * w + b * (1 - x) * 0.3, h - x * 0.16 * sm(0.7, 1, v), 0.06 * sin(v * 7 + x * 3));
        },
        5,
        12,
        { col: WH, uv: (x, v) => [lerp(u[0], u[2], x), lerp(u[1], u[3], v)] },
      );
      a.ccir(0, 0, 0.25);
    };
    for (let s = 862, i = 0; s < 1000; s += 11, i++) {
      planter(WE, s, 7.3);
      if (i % 2) flag(WE, s + 4.5, 6.3, pick(['flagA', 'flagA', 'flagC', 'flagB']));
      if (i % 3 === 0) bin(WE, s + 1.8, 7.3);
    }
    for (let s = 338, i = 0; s < 466; s += 14, i++) {
      planter(EW, s, 7.4);
      flag(EW, s + 6, 6.3, pick(['flagA', 'flagB', 'flagA']));
    }
    for (let s = 1140; s < 1280; s += 13) planter(WE, s, 7.3);
    for (let s = 64; s < 190; s += 13) planter(EW, s, 7.3);
    function bin(P, s, o) {
      a.along(P, s, o);
      a.cyl(0, 0.13, 0, 0.24, 0.3, 0.75, 10, C(0x3b3e40));
      a.cyl(0, 0.85, 0, 0.32, 0.32, 0.06, 10, C(0x5a5e60));
      a.ccir(0, 0, 0.3);
    }
    a.lights(WE, 858, 1000, 6.1, { step: 33, h: 10.4 });
    a.lights(EW, 336, 468, 6.1, { step: 33, h: 10.4 });
    a.lights(WE, 1136, 1275, 6.1, { step: 34, h: 10.4 });
    a.lights(EW, 66, 190, 6.1, { step: 34, h: 10.4 });
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU + 0.12,
        x = RC[0] + cos(t) * 46.2,
        z = RC[1] + sin(t) * 46.2;
      if (gap(x, z) < 1.5) continue;
      a.frame(x, z, atan2(RC[0] - x, RC[1] - z) + PI / 2, chAt(x, z));
      a.cyl(0, 0.1, 0, 0.2, 0.17, 0.5, 9, C(0x9a978f));
      a.cyl(0, 0.5, 0, 0.12, 0.07, 10, 8, a.GREY);
      for (const k of [-1, 1]) {
        a.beam('paint', [0, 10.3, 0], [k * 1.9, 10.8, 0], 0.05, 0.035, 5, a.GREY);
        box('paint', k * 2.2, 10.74, 0, 0.7, 0.1, 0.26, C(0xc9cdd0), 'FBLRTU');
      }
      a.ccir(0, 0, 0.26);
    }
    a.along(WE, 870, 7.6);
    a.ccir(0, 0, 0.3);
    a.along(WE, 846, 7);
    post('road2', 4, 2, 2.6);
    a.along(EW, 74, 7.2);
    post('road', 4, 2, 2.6);
    people(5, -60, -10, 0, 3);
    for (let i = 0; i < 18; i++) {
      const p = i % 2 ? WE.at(rr(860, 1000), rr(6, 11)) : EW.at(rr(336, 465), rr(6.5, 22));
      if (gap(p.x, p.z) > 0.8) person(p.x, p.z, R() * TAU, { y: 0.14 });
    }
    garden();
    hall();
    pond();
    lots();
  }

  function garden() {
    // clipped shrubs and lawns between the pavement and the hall
    const lawn = [[0xa6c667], [0xaccb6d], [0x9fbf61]].map(c => C(c[0])),
      g = G_('bank');
    mt.bank = M.soil;
    const T = (s, o) => {
      const p = WE.at(s, o);
      return p;
    };
    for (let i = 0; i < 28; i++)
      for (let j = 0; j < 8; j++) {
        const s0 = 858 + i * 5,
          o0 = 14.2 + j * 5;
        const c = [
          [s0, o0],
          [s0 + 5, o0],
          [s0 + 5, o0 + 5],
          [s0, o0 + 5],
        ].map(([s, o]) => T(s, o));
        if (c.some(p => gap(p.x, p.z) < 6 || inPond(p.x, -p.z, 4))) continue;
        g.m.identity();
        g.grid(
          (u, v) => {
            const p = c[v ? (u ? 2 : 3) : u ? 1 : 0];
            return [p.x, 0.1 + 0.12 * sin(p.x * 0.09) * sin(p.z * 0.12) + 0.12, p.z];
          },
          1,
          1,
          {
            col: lawn[(i + j) % 3],
            uv: (u, v) => {
              const p = c[v ? (u ? 2 : 3) : u ? 1 : 0];
              return [p.x / 7, p.z / 7];
            },
            nrm: () => [0, 1, 0],
          },
        );
      }
    const ok = (x, z, m = 5.5) => gap(x, z) > m && !inPond(x, -z, 3); // low bushes right behind the paving, then hedges in bows, then balls and cones
    for (let s = 860; s < 1000; s += 1.9) {
      const p = T(s, 13.2 + 0.25 * sin(s));
      if (ok(p.x, p.z, 7)) put('bush', p.x, 0.05, p.z, rr(0.62, 0.86));
    }
    const hedge = (s0, s1, f) => {
      for (let s = s0; s < s1; s += 1) {
        const p = T(s, f(s)),
          q = T(s + 1, f(s + 1));
        if (ok(p.x, p.z)) put('hedge', p.x, 0.15, p.z, 1.06, atan2(-(q.z - p.z), q.x - p.x));
      }
    };
    hedge(866, 912, s => 19.5 + 2.2 * sin(s * 0.16));
    hedge(866, 912, s => 21.4 + 2.2 * sin(s * 0.16));
    hedge(920, 968, s => 18.5 + 1.8 * cos(s * 0.2));
    hedge(872, 905, s => 34 - 2 * sin(s * 0.2));
    let i = 0;
    for (let s = 864; s < 985; s += 5.4, i++)
      for (const [o, k] of [
        [16.6, ['twin', 'ball', 'cone', 'ball']],
        [24.5, ['cone', 'cone', 'ball', 'cone']],
        [30, ['ball', 'cone', 'twin', 'cone']],
        [38, ['cone', 'ball', 'cone', 'cone']],
        [46, ['cone', 'cone', 'cone', 'ball']],
      ]) {
        const p = T(s + (o % 5), o + rr(-0.7, 0.7)),
          kk = k[i % 4],
          z = rr(0.85, 1.25);
        if (!ok(p.x, p.z, 6.5)) continue;
        put(kk, p.x, 0.12, p.z, z);
        a.colliders.push({ type: 'circle', x: p.x, z: p.z, r: 0.5 * z });
      }
    for (const [s, o, r, cs] of [
      [878, 27.5, 3.2, [0xd8486a, 0xe8b23a]],
      [902, 27, 2.6, [0xe8b23a, 0xc93b7a]],
      [934, 24, 3, [0xd8486a, 0xf0ece0]],
      [956, 26, 2.4, [0xe07a2c, 0xd8486a]],
    ]) {
      const p = T(s, o),
        q = G_('smooth');
      if (!ok(p.x, p.z)) continue;
      q.m.identity();
      for (let k = 0; k < 150; k++) {
        const e = Math.sqrt(R()) * r,
          t = R() * TAU,
          x = p.x + cos(t) * e,
          z = p.z + sin(t) * e;
        q.ball(x, 0.42 + 0.25 * (1 - e / r), z, 0.1, 0.08, 0.1, 5, 3, { col: C(cs[e < r * 0.55 ? 0 : 1]) });
      }
      for (let k = 0; k < 14; k++) {
        const e = Math.sqrt(R()) * r * 0.9,
          t = R() * TAU;
        put('bush', p.x + cos(t) * e, -0.08, p.z + sin(t) * e, 0.62, undefined, 1, 0.6);
      }
    }
    // stone lantern posts along the pavement edge and a curved gravel path
    for (let s = 868; s < 985; s += 14) {
      const p = T(s, 15);
      if (!ok(p.x, p.z, 7)) continue;
      const q = G_('smooth');
      q.at(p.x, 0.15, p.z, R());
      q.lathe(
        [
          [0.3, 0],
          [0.3, 0.12],
          [0.2, 0.18],
          [0.13, 0.3],
          [0.11, 0.8],
          [0.2, 0.9],
          [0.24, 1],
          [0.15, 1.06],
          [0.17, 1.3],
          [0.27, 1.36],
          [0.12, 1.5],
          [0.05, 1.7],
          [0, 1.78],
        ],
        12,
        { col: C(0xa9a597) },
      );
      a.colliders.push({ type: 'circle', x: p.x, z: p.z, r: 0.3 });
    }
    const GP = L.path(
      spline(
        [
          [872, 14.5],
          [884, 23],
          [900, 30.5],
          [922, 28],
          [940, 32],
          [962, 40],
        ],
        6,
      ).map(([s, o]) => {
        const p = T(s, o);
        return [p.x, -p.z];
      }),
    );
    pave(GP, 0, GP.length, -0.9, 0.9, { h: 0.27, step: 1.6, kerb: false, m: 5 });
    for (let s = 860; s < 990; s += 3) {
      const A = T(s, 52),
        B = T(s + 3, 52);
      if (!ok(A.x, A.z) || !ok(B.x, B.z)) continue;
      id(A.x, A.z);
      const c = C(0x6b7074);
      a.beam('paint', [A.x, 0, A.z], [A.x, 1.9, A.z], 0.04, 0.04, 4, c);
      for (const y of [0.3, 1.1, 1.8]) a.beam('paint', [A.x, y, A.z], [B.x, y, B.z], 0.025, 0.025, 4, c);
    }
    {
      const A = T(860, 52),
        B = T(925, 52),
        m = T(892, 52);
      a.colliders.push({
        type: 'obb',
        x: (A.x + B.x) / 2,
        z: (A.z + B.z) / 2,
        hw: 0.15,
        hd: hypot(B.x - A.x, B.z - A.z) / 2,
        rot: atan2(B.x - A.x, B.z - A.z),
      });
    }
  }

  function inPond(x, n, m = 0) {
    return x > 1476 - m && x < 1546 + m && n < -4906 + m && n > -5014 - m;
  }
  function pond() {
    const x0 = 1476,
      x1 = 1546,
      n0 = -5014,
      n1 = -4906,
      w = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, n1 - n0).rotateX(-PI / 2).translate((x0 + x1) / 2, 0.1, -(n0 + n1) / 2),
        mt.water,
      );
    w.receiveShadow = true;
    w.name = 'west_pond';
    a.group.add(w);
    const P = L.path([
        [x0, n1],
        [x1, n1],
        [x1, n0],
        [x0, n0],
        [x0, n1],
      ]),
      st = C(0xc9c2b2),
      st2 = C(0x8f8778);
    a.frame(0, 0, 0, 5);
    const T = [
      [x0, n1, x1, n1],
      [x1, n1, x1, n0],
      [x1, n0, x0, n0],
      [x0, n0, x0, n1],
    ];
    for (const [p, q, r, s] of T) {
      const l = hypot(r - p, s - q);
      a.frame((p + r) / 2, -(q + s) / 2, atan2(r - p, -(s - q)), 5);
      box('paint', 0, 0, 0, 0.9, 0.5, l + 0.9, st);
      box('paint', 0, 0.1, 0, 1, 0.12, l + 0.9, st2, 'LR');
      a.cobb(0, 0, 0.9, l);
      for (let z = -l / 2 + 2; z < l / 2; z += 4) {
        a.cyl(0.0, 0.5, z, 0.05, 0.05, 0.8, 6, C(0x5d6468));
        for (const y of [0.85, 1.25])
          a.beam('paint', [0, y, z], [0, y, z + 4 > l / 2 ? l / 2 : z + 4], 0.028, 0.028, 5, C(0x5d6468));
      }
    }
    pave(P, 0, P.length, -5.5, -0.45, { h: 0.12, m: 1, step: 4 });
    for (let s = 3; s < P.length; s += 8.5) {
      const p = P.at(s, -3.2),
        q = P.at(s, -7.5);
      if (gap(p.x, p.z) > 3) put('young', p.x, 0.1, p.z, rr(1, 1.3));
      if (gap(q.x, q.z) > 6 && R() < 0.7) put(pick(['big', 'bush', 'ball', 'bush']), q.x, 0, q.z, rr(0.85, 1.1));
    }
    for (let i = 0; i < 26; i++) {
      const e = i % 2;
      put('reed', e ? x0 + 1.4 : x1 - 1.4, 0.05, -rr(n0 + 3, n1 - 3), rr(0.7, 1.1), undefined, 1.1, 0.7);
    }
    const g = G_('smooth');
    for (let i = 0; i < 5; i++) {
      g.at(lerp(x0, x1, 0.5), 0.1, -lerp(n0, n1, (i + 0.5) / 5));
      g.lathe(
        [
          [0.9, -0.2],
          [0.9, 0.2],
          [0.3, 0.3],
          [0.2, 0.6],
          [0, 0.6],
        ],
        14,
        { col: C(0xb7b2a6) },
      );
    }
  }

  function hall() {
    // long exhibition hall with a pale vaulted roof, front (north gable) towards the boulevard
    const W = 74,
      D = 244,
      H = 13,
      cx = 1398,
      cn = -5078,
      rot = PI - 0.035;
    a.frame(cx, -cn, rot, 5);
    const pale = C(0xe3e6e6),
      wt = C(0xf1f1ed),
      bl = C(0x24587f),
      f0 = a.getF(),
      roofY = t => H + 1 + 8 * (1 - t * t);
    // vault: standing seams from the metal sheet
    const N = 14;
    for (let i = 0; i < N; i++) {
      const p = -1 + (2 * i) / N,
        q = -1 + (2 * (i + 1)) / N,
        X = W / 2 + 3;
      for (let j = 0; j < 4; j++) {
        const z1 = D / 2 + 5 - (j * (D + 8)) / 4,
          z0 = z1 - (D + 8) / 4;
        a.quad(
          'metal',
          [p * X, roofY(p), z1],
          [q * X, roofY(q), z1],
          [q * X, roofY(q), z0],
          [p * X, roofY(p), z0],
          [z1 / 2, p * 6, z0 / 2, q * 6],
          pale,
        );
      }
      a.quad(
        'paint',
        [p * X, roofY(p) - 0.9, D / 2 + 5],
        [q * X, roofY(q) - 0.9, D / 2 + 5],
        [q * X, roofY(q), D / 2 + 5],
        [p * X, roofY(p), D / 2 + 5],
        [0, 0, 1, 0.3],
        wt,
      );
      a.quad(
        'paint',
        [q * X, roofY(q) - 0.9, D / 2 + 5],
        [p * X, roofY(p) - 0.9, D / 2 + 5],
        [p * X, roofY(p) - 0.9, D / 2],
        [q * X, roofY(q) - 0.9, D / 2],
        [0, 0, 1, 1],
        C(0xc9ccca),
      );
      const u = U.uCurtain,
        a0 = (p * W) / 2,
        a1 = (q * W) / 2;
      for (let k = 0; k < 3; k++) a.wall('fac', a0, a1, k * 4.4, (k + 1) * 4.4, D / 2, u, C(0xa9d2ee));
      a.quad(
        'fac',
        [a0, H + 0.2, D / 2],
        [a1, H + 0.2, D / 2],
        [a1, roofY(q) - 0.8, D / 2],
        [a0, roofY(p) - 0.8, D / 2],
        u,
        C(0xa9d2ee),
      );
      if (i % 2 === 0) {
        box('paint', a0, 0, D / 2 + 0.3, 0.7, roofY(p) - 0.9, 0.7, wt, 'FLR');
        a.beam('paint', [a0, 6, D / 2 + 0.5], [a0, roofY(p) - 1, D / 2 + 4.5], 0.16, 0.16, 6, wt);
      }
    }
    for (let j = 0; j < 24; j++) {
      const z1 = D / 2 - (j * D) / 24,
        z0 = z1 - D / 24;
      for (const s of [-1, 1]) {
        a.side('fac', (s * W) / 2, z0, z1, 0, 5, s, U.uCurtain, C(0xa9d2ee));
        a.side('fac', (s * W) / 2, z0, z1, 5, 10, s, U.uCurtain, C(0xa9d2ee));
        a.side('metal', (s * W) / 2, z0, z1, 10, H + 1.2, s, 0, wt);
        box('paint', s * (W / 2 + 0.5), 0, z1, 1, H + 1.4, 0.8, wt, 'FBLR');
      }
    }
    a.back('metal', -W / 2, W / 2, 0, H + 4, -D / 2, 0, pale);
    for (const s of [-1, 1]) box('paint', s * (W / 2 + 1.4), H + 0.6, 0, 3.4, 0.45, D + 8, wt, 'FBLRTU');
    box('paint', 0, 4.6, D / 2 + 3.4, 30, 0.7, 7, C(0xf4f4f1), 'FBLRTU');
    for (const x of [-14, -7, 7, 14]) a.cyl(x, 0, D / 2 + 6, 0.28, 0.28, 4.6, 12, wt);
    sg('hall', -12, 12, 5.5, 8.5, D / 2 + 4.6);
    box('paint', 0, 5.4, D / 2 + 4.4, 24.4, 3.2, 0.3, C(0xd6dade));
    a.flat('paint', -W / 2 - 2, W / 2 + 2, D / 2, D / 2 + 9, 0.14, 0, C(0xbdb8ad));
    a.cobb(0, 0, W + 3, D);
    for (const x of [-14, -7, 7, 14]) a.ccir(x, D / 2 + 6, 0.4);
    // car park on the river side: rows with low shade roofs
    a.frame(1312, 5060, rot, 4);
    a.flat('paint', -24, 24, -90, 90, 0.05, 0, C(0x9b9890));
    for (const x of [-13, 11])
      for (let z = -76; z < 80; z += 26) {
        a.frameKeep(() => {
          a.sub(x, z);
          box('metal', 0, 2.9, 0, 7, 0.1, 23, C(0xc7d0d6), 'FBLRTU');
          for (const q of [-9, 0, 9]) a.cyl(0, 0, q, 0.09, 0.09, 2.9, 6, a.STEEL);
        });
      }
  }

  function lots() {
    // north side: paved lot, vans and tuk-tuks, hoardings, then bare plots; east side walls and shops
    const inst = async () => {},
      veh = [],
      V = (k, x, n, r) => veh.push([k, x, -n, r]);
    V('t', 1484, -4764, 2.6);
    V('t', 1488, -4766, 2.5);
    V('t', 1492, -4768, 2.4);
    V('t', 1480, -4762.5, 2.8);
    V('h', 1440, -4778, 0.3);
    V('h', 1452, -4770, 1.9);
    V('h', 1420, -4776, 2.2);
    V('h', 1403, -4785, -0.4);
    V('t', 1409, -4797, 1.4);
    for (let i = 0; i < 4; i++) V('h', 1301 + (i % 2) * 24, -4995 - i * 13, i % 2 ? 1.5 : -1.6);
    V('h', 725, -4966, 1.75);
    V('t', 640, -4857, 0.4 + PI);
    V('t', 660, -4958.2, 1.6);
    for (const [k, mk] of [
      ['t', () => makeTuktukLow(0x1d5f52)],
      ['h', () => makeHatchLow(0xdcdedd)],
    ]) {
      const l = veh.filter(v => v[0] === k && gap(v[1], v[2]) > 1);
      const src = mk(),
        M4 = new THREE.Matrix4();
      src.updateMatrixWorld(true);
      src.traverse(o => {
        if (!o.isMesh) return;
        const m = new THREE.InstancedMesh(o.geometry, o.material, l.length);
        l.forEach((v, i) =>
          m.setMatrixAt(
            i,
            M4.makeRotationY(v[3])
              .setPosition(v[1], 0.14 * (v[2] < 4850 && v[1] > 1380 ? 1 : v[1] < 700 ? 0.9 : 0), v[2])
              .multiply(o.matrixWorld),
          ),
        );
        m.castShadow = m.receiveShadow = true;
        m.computeBoundingSphere();
        a.group.add(m);
      });
      for (const v of l)
        a.colliders.push({
          type: 'obb',
          x: v[1],
          z: v[2],
          hw: k === 't' ? 0.7 : 0.9,
          hd: k === 't' ? 1.6 : 2.2,
          rot: v[3],
        });
    }
    // hoardings round the empty plots
    const hoard = (P, s0, s1, o) => {
      for (let s = s0; s < s1; s += 6) {
        const A = P.at(s, o),
          B = P.at(min(s1, s + 6), o);
        if (gap(A.x, A.z) < 1.5 || gap(B.x, B.z) < 1.5) continue;
        const l = hypot(B.x - A.x, B.z - A.z);
        a.frame((A.x + B.x) / 2, (A.z + B.z) / 2, atan2(-(B.z - A.z), B.x - A.x) + PI, chAt(A.x, A.z));
        sg('hoard', -l / 2, l / 2, 0.1, 2.3, 0.03, 0, 0.06);
        box('paint', -l / 2, 0, -0.1, 0.1, 2.45, 0.1, a.STEEL, 'FBLR');
        a.cobb(0, 0, l, 0.2);
      }
    };
    hoard(EW, 322, 470, 59);
    hoard(SN, 60, 330, 15);
    hoard(rev(SN), 20, SN.length - 60, 15);
    hoard(rev(SS), 340, SS.length - 40, 16);
    hoard(WE, 1150, 1276, 26);
    for (const [x, n, r] of [
      [1492, -4752, 0.2],
      [1460, -4750, -0.1],
    ]) {
      a.frame(x, -n, r, 5);
      box('paint', 0, 0.14, 0, 5, 0.3, 2, C(0x8d9396));
      for (const q of [-2.2, 0, 2.2]) box('paint', q, 0.4, 0, 0.12, 3, 0.12, a.DARK, 'FBLR');
      sg('hotel', -2.4, 2.4, 1, 3.4, 0.1, 0, 0.2);
      a.cobb(0, 0, 5, 2);
    }
    // stalls by the crossing
    for (let i = 0; i < 6; i++) {
      a.front(EW, 356 + i * 5.2, 15);
      i % 2 ? a.stall(0, 0) : (a.umbrella(0, 0), a.table(0.1, 0));
    }
    a.front(EW, 395, 17);
    a.cart(0, 0, 0.2);
    // sandy ground north and east, with grass tufts and piles
    const bare = [
      [1385, -4700, 1500, -4570, 0xc4b28c],
      [1290, -4800, 1378, -4560, 0xb8a67c],
      [1560, -4760, 1700, -4600, 0x9aa05e],
      [1650, -4830, 1770, -4900, 0x7f9a4c],
      [1640, -4900, 1770, -5080, 0x86a050],
      [1262, -4880, 1345, -5300, 0xc0ab80],
      [1262, -4840, 1360, -4600, 0xc4b28c],
    ];
    for (const [x0, n0, x1, n1, c] of bare) {
      const g = G_('bank'),
        l = min(n0, n1),
        h = max(n0, n1);
      g.m.identity();
      const X = ceil((x1 - x0) / 10),
        Y = ceil((h - l) / 10);
      for (let i = 0; i < X; i++)
        for (let j = 0; j < Y; j++) {
          const p = x0 + ((x1 - x0) * i) / X,
            q = x0 + ((x1 - x0) * (i + 1)) / X,
            r = l + ((h - l) * j) / Y,
            s = l + ((h - l) * (j + 1)) / Y;
          if (
            [
              [p, r],
              [q, r],
              [q, s],
              [p, s],
            ].some(e => gap(e[0], -e[1]) < 9 || L.elev(e[0], -e[1]) > 0)
          )
            continue;
          const k = C(c, 0.92 + R() * 0.16);
          g.grid((u, v) => [u ? q : p, 0.02, -(v ? s : r)], 1, 1, {
            col: k,
            uv: (u, v) => [(u ? q : p) / 7, (v ? s : r) / 7],
            nrm: () => [0, 1, 0],
          });
        }
      for (let i = 0; i < (abs(x1 - x0) * abs(h - l)) / 260; i++) {
        const x = rr(x0, x1),
          n = rr(l, h);
        if (gap(x, -n) > 12) put(R() < 0.7 ? 'reed' : 'bush', x, 0, -n, rr(0.6, 1.3), undefined, 0.95);
      }
    }
    for (const [x, n, r] of [
      [1440, -4660, 4],
      [1470, -4640, 3],
      [1330, -4740, 5],
    ]) {
      a.frame(x, -n, 0, 5);
      a.heap(0, 0, r, r * 0.5, C(0xcdb084));
    }
    a.row(EW, 60, 150, { half: 0, setback: [13, 14], mix: [0, 0.14, 0.4, 0.98], low: true });
    a.frame(1452, 4590, 0.1, 5);
    a.warehouse(44, 22, 7, { roof: 0x8f4a3c });
    a.frame(1330, 4650, PI / 2, 4);
    a.warehouse(60, 18, 6, { roof: 0xd8d8d2 });
    a.frame(1640, 4668, 0.15, 6);
    a.warehouse(36, 18, 6, { roof: 0x4f7fae });
    a.frame(1712, 4700, 0.1, 7);
    a.warehouse(26, 18, 6, { roof: 0x5b8fbb });
  }

  // ================================================================== roundabout and monument
  function ring() {
    const X = RC[0],
      Z = RC[1],
      base = new THREE.Matrix4().makeRotationY(-PI / 2 + 0.07).setPosition(X, 0, Z),
      st = (k, x = 0, y = 0, z = 0, rot = 0, s = 1, tilt = 0, roll = 0) => {
        const g = G_(k);
        g.at(x, y, z, rot, s, tilt, roll);
        g.m.premultiply(base);
        return g;
      };
    const RED = C(0x6a0f33),
      RED2 = C(0x861a45),
      DR = C(0x430820),
      GD = C(0xe0a63c),
      GD2 = C(0xf0c158),
      STN = C(0xc9c4b8),
      STN2 = C(0xaaa598);
    // rounded-square plan with pulled-out corners (corners at 45 degrees)
    const plan = (t, k) => {
        const c = abs(sin(2 * t)) ** 1.6;
        return 1 + k * c;
      },
      corner = t => abs(sin(2 * t)) ** 7;
    const tier = (pts, k, col, o = {}) => {
      const P = spline(
        pts.map(p => [p[0], p[1], p[2] || 0]),
        o.q ?? 4,
      );
      return geo =>
        geo.grid(
          (u, v) => {
            const t = u * TAU,
              p = P[round(v * (P.length - 1))],
              r = p[0] * plan(t, k),
              y = p[1] + (p[2] || 0) * corner(t);
            return [sin(t) * r, y, cos(t) * r];
          },
          o.n ?? 72,
          P.length - 1,
          { closeU: true, col },
        );
    };
    // ring of lotus petals: n petals on the plan curve, leaning out by `lean`, height h, tip curl
    const petals = (geo, n, r, y, h, lean, curl, k, col, { fill = 1.06, down = false, ph = 0 } = {}) => {
      for (let i = 0; i < n; i++) {
        const t0 = ((i + ph) / n) * TAU,
          rr0 = r * plan(t0, k),
          w = (((TAU * rr0) / n) * fill) / 2;
        geo.push(sin(t0) * rr0, y, cos(t0) * rr0, t0);
        geo.grid(
          (u, v) => {
            const a_ = (u - 0.5) * 2,
              wd =
                w *
                (v < 0.55 ? 0.82 + 0.18 * sin(((v / 0.55) * PI) / 2) : (1 - ((v - 0.55) / 0.45) ** 1.9) ** 0.75 + 0.02),
              bul = 0.16 * w * (1 - a_ * a_) * sin(v * PI * 0.8 + 0.4);
            return [
              a_ * wd,
              (down ? -1 : 1) * h * (v - 0.12 * v ** 4 * curl),
              lean * v + curl * 0.35 * h * v ** 4 + bul,
            ];
          },
          4,
          5,
          {
            both: true,
            col: (u, v) => {
              const e = abs(u - 0.5) * 2,
                m = sm(0.72, 0.95, max(e, v));
              return col.map((q, j) => lerp(q * (0.7 + 0.3 * v), (col[3] || GD)[j] ?? q, m));
            },
          },
        );
        geo.pop();
      }
    };
    const redP = [...RED2],
      bead = (r, y, k, n, s) => {
        const g = st('gold');
        for (let i = 0; i < n; i++) {
          const t = (i / n) * TAU,
            q = r * plan(t, k);
          g.push(sin(t) * q, y, cos(t) * q, t);
          g.ball(0, 0, 0, s, s, s, 5, 3, { col: GD });
          g.pop();
        }
      },
      band = (r, y, k, h, d = 0.06, c = GD) =>
        tier(
          [
            [r, y],
            [r + d, y + h * 0.25],
            [r + d, y + h * 0.75],
            [r, y + h],
          ],
          k,
          c,
          { q: 1 },
        )(st('gold'));
    // granite apron: six round steps
    {
      const g = st('smooth');
      let r = 15;
      for (let i = 0; i < 6; i++) {
        const y = i * 0.17;
        g.lathe(
          [
            [r, y - 0.02],
            [r, y + 0.17],
          ],
          72,
          { col: STN2 },
        );
        g.grid(
          (u, v) => {
            const t = u * TAU,
              q = r - v * 0.42;
            return [sin(t) * q, y + 0.17, cos(t) * q];
          },
          72,
          1,
          { col: STN, nrm: () => [0, 1, 0] },
        );
        r -= 0.4;
      }
      g.grid(
        (u, v) => {
          const t = u * TAU,
            q = lerp(r + 0.1, 7, v);
          return [sin(t) * q, 1.02, cos(t) * q];
        },
        72,
        1,
        { col: STN, nrm: () => [0, 1, 0] },
      );
    }
    // lotus terrace
    tier(
      [
        [11.5, 1],
        [11.75, 1.12],
        [11.75, 1.3],
        [11.1, 1.5],
        [10.5, 1.8],
        [10.3, 2.2],
        [10.7, 2.6],
        [11.2, 2.85],
        [11.25, 3.1],
        [11, 3.16],
      ],
      0.04,
      RED,
    )(st('red'));
    petals(st('red'), 44, 10.75, 1.42, 1.1, 0.1, 0.8, 0.04, redP);
    petals(st('red'), 44, 10.62, 1.42, 1.32, 0.2, 0.5, 0.04, [...RED], { ph: 0.5 });
    petals(st('red'), 36, 11.1, 2.9, 0.75, 0.25, 0, 0.04, [...RED], { down: true });
    band(11.2, 3.06, 0.04, 0.12);
    bead(11.32, 2.88, 0.04, 90, 0.08);
    band(11.72, 1.16, 0.04, 0.1, 0.05);
    st('smooth').grid(
      (u, v) => {
        const t = u * TAU,
          q = 11.05 * (1 - v) * plan(t, 0.04);
        return [sin(t) * q, 3.16, cos(t) * q];
      },
      72,
      2,
      { col: C(0xb58f86), nrm: () => [0, 1, 0] },
    );
    // four flights of steps with scrolled red cheeks
    for (let f = 0; f < 4; f++) {
      const t = (f * PI) / 2,
        g = st('smooth', 0, 0, 0, t),
        w = f % 2 ? 3 : 4.4;
      for (let i = 0; i < 13; i++) {
        const y = ((i + 1) * 3.18) / 13;
        g.box(0, 0, 15.2 - i * 0.36, w, y, 0.37, i % 2 ? STN : C(0xd4cfc3));
      }
      for (const s of [-1, 1]) {
        const q = st('red', s * (w / 2 + 0.3), 0, 0, t);
        q.grid(
          (u, v) => {
            const z = lerp(16.1, 10.4, v),
              top = v < 0.12 ? 1.25 - 0.5 * sin((v / 0.12) * PI) * 0 : lerp(1.0, 3.75, sm(0.1, 0.85, v)),
              e = [
                [-0.26, 0],
                [-0.26, 0.9],
                [-0.17, 1],
                [0.17, 1],
                [0.26, 0.9],
                [0.26, 0],
              ][round(u * 5)];
            return [-e[0], top * e[1], z].map((c, i) => (i === 0 ? -c : c));
          },
          5,
          16,
          { both: true, col: RED },
        );
        // scrolled naga-like end
        st('red', s * (w / 2 + 0.3), 0, 0, t).loft(
          [
            [0, 0.2, 15.9, 0.3, 0.3],
            [0, 0.75, 16.5, 0.3, 0.34],
            [0, 1.5, 16.75, 0.26, 0.3],
            [0, 2.15, 16.45, 0.2, 0.24],
            [0, 2.3, 15.95, 0.14, 0.17],
            [0, 1.95, 15.75, 0.09, 0.1],
            [0, 1.8, 15.95, 0.03, 0.03],
          ],
          10,
          4,
          { col: RED2 },
        );
        const h = st('gold', s * (w / 2 + 0.3), 0, 0, t);
        for (let k = 0; k < 5; k++)
          h.loft(
            [
              [0, 0.7 + k * 0.36, 16.62 + 0.12 * sin(k), 0.1, 0.06],
              [0, 0.95 + k * 0.36, 16.95 - k * 0.05, 0.07, 0.04],
              [0, 1.2 + k * 0.36, 16.92 - k * 0.1, 0.01, 0.01],
            ],
            6,
            3,
            { col: GD },
          );
      }
    }
    // pedestal: four flared tiers, each with lotus petals, gold bands and up-curled corner finials
    const tiers = [
        [3.16, 5, 3.05],
        [6.1, 4, 2.85],
        [8.85, 3.1, 2.65],
      ],
      K = 0.13;
    tiers.forEach(([y, r, h], i) => {
      const e = (0.75 * r) / 5;
      tier(
        [
          [r * 0.98, y],
          [r * 1.02, y + h * 0.05],
          [r * 1.0, y + h * 0.13],
          [r * 0.8, y + h * 0.18],
          [r * 0.6, y + h * 0.3],
          [r * 0.52, y + h * 0.46, 0],
          [r * 0.6, y + h * 0.64, 0.06 * e],
          [r * 0.88, y + h * 0.8, 0.3 * e],
          [r * 1.02, y + h * 0.88, 0.7 * e],
          [r * 1.05, y + h * 0.94, 0.85 * e],
          [r * 0.97, y + h * 0.985, 0.6 * e],
          [r * 0.8, y + h, 0],
          [0.4, y + h, 0],
        ],
        K,
        (u, v) => (v > 0.3 && v < 0.5 ? DR : RED),
      )(st('red'));
      const n = 4 * round(r * 1.5);
      petals(st('red'), n, r * 0.8, y + h * 0.12, h * 0.24, -r * 0.02, 0.9, K, redP);
      petals(st('red'), n, r * 0.68, y + h * 0.14, h * 0.32, -r * 0.06, 0.5, K, [...RED], { ph: 0.5 });
      petals(st('red'), n, r * 0.55, y + h * 0.52, h * 0.28, r * 0.2, 0.6, K, redP);
      petals(st('red'), n, r * 0.52, y + h * 0.52, h * 0.36, r * 0.33, 0.3, K, [...RED], { ph: 0.5 });
      band(r * 0.515, y + h * 0.44, K, h * 0.055, 0.05);
      band(r * 0.53, y + h * 0.5, K, h * 0.035, 0.04);
      band(r * 1.0, y + h * 0.04, K, h * 0.05, 0.06);
      bead(r * 0.555, y + h * 0.4, K, n * 2, 0.055);
      {
        const P = tier(
          [
            [r * 1.045, y + h * 0.885, 0.72 * e],
            [r * 1.085, y + h * 0.91, 0.8 * e],
            [r * 1.085, y + h * 0.945, 0.86 * e],
            [r * 1.045, y + h * 0.965, 0.8 * e],
          ],
          K,
          GD,
          { q: 1 },
        );
        P(st('gold'));
      }
      for (let c = 0; c < 4; c++) {
        const t = PI / 4 + (c * PI) / 2,
          R0 = r * 1.03 * (1 + K),
          g = st('red', sin(t) * R0, y + h * 0.9 + 0.7 * e, cos(t) * R0, t),
          q = ((1.25 * e) / 0.75) * 0.75 + 0.25;
        g.loft(
          [
            [0, -0.35 * q, -0.75 * q, 0.34 * q, 0.1 * q],
            [0, -0.05 * q, -0.1 * q, 0.27 * q, 0.16 * q],
            [0, 0.35 * q, 0.42 * q, 0.17 * q, 0.15 * q],
            [0, 0.95 * q, 0.58 * q, 0.1 * q, 0.1 * q],
            [0, 1.4 * q, 0.34 * q, 0.015, 0.015],
          ],
          8,
          4,
          { col: RED2 },
        );
        st('gold', sin(t) * R0, y + h * 0.9 + 0.7 * e, cos(t) * R0, t).loft(
          [
            [0, 0.3 * q, 0.52 * q, 0.05, 0.05],
            [0, 0.95 * q, 0.69 * q, 0.05, 0.05],
            [0, 1.5 * q, 0.36 * q, 0.035, 0.035],
            [0, 1.72 * q, 0.16 * q, 0.005, 0.005],
          ],
          6,
          3,
          { col: GD2 },
        );
      }
      // face ornament on each side
      for (let c = 0; c < 4; c++) {
        const t = (c * PI) / 2,
          g = st('gold', sin(t) * r * 0.56, y + h * 0.47, cos(t) * r * 0.56, t);
        g.lathe(
          [
            [0.001, 0.06],
            [(0.12 * r) / 3, 0.1],
            [(0.2 * r) / 3, 0],
          ],
          14,
          { col: GD2 },
        );
        for (const s of [-1, 1])
          g.loft(
            [
              [0, -0.05, 0.04, 0.06, 0.05],
              [s * r * 0.1, 0.1 * h * 0.4, 0.06, 0.055, 0.05],
              [s * r * 0.2, -0.02, 0.03, 0.05, 0.04],
              [s * r * 0.27, 0.12 * h * 0.5, 0.02, 0.01, 0.01],
            ],
            6,
            4,
            { col: GD },
          );
      }
    });
    mermaid(st, 11.48, 1.03);
    guardians(st);
    // circular lawns: paths, clipped rings, shrubs, uplights
    for (let f = 0; f < 4; f++) {
      const t = (f * PI) / 2 + 0.07,
        c = cos(t),
        s = sin(t),
        p = (r, o) => [X + c * r - s * o, -(Z + s * r + c * o)];
      patch('hex', [p(28.6, 2.6), p(28.6, -2.6), p(14.6, -2.6), p(14.6, 2.6)], 0.075, 3.4);
    }
    const near = (t, r) => {
      const q = (((t - 0.07) % (PI / 2)) + PI / 2) % (PI / 2),
        d = min(q, PI / 2 - q);
      return sin(d) * r < 3.6;
    };
    for (const [r, st_, sz] of [
      [27.2, 0.9, 1],
      [21.5, 0.9, 0.95],
    ])
      for (let i = 0, n = round((TAU * r) / st_); i < n; i++) {
        const t = (i / n) * TAU;
        if (!near(t, r)) put('hedge', X + cos(t) * r, 0, Z + sin(t) * r, sz, -t + PI / 2, 1, 0.85);
      }
    for (let i = 0; i < 40; i++) {
      const t = (i / 40) * TAU,
        r = 24.4;
      if (!near(t, r))
        put(
          i % 5 === 2 ? 'cone' : i % 5 === 0 ? 'twin' : 'ball',
          X + cos(t) * r,
          0,
          Z + sin(t) * r,
          i % 5 === 2 ? 1 : 0.8,
        );
    }
    for (let i = 0; i < 90; i++) {
      const t = (i / 90) * TAU,
        r = 17.6 + sin(i * 1.7) * 0.3;
      if (!near(t, r)) put('bush', X + cos(t) * r, 0, Z + sin(t) * r, 0.7);
    }
    a.colliders.push({ type: 'circle', x: X, z: Z, r: 16 });
    for (let q = 0; q < 4; q++)
      for (let k = 0; k < 6; k++) {
        const t = 0.07 + (q * PI) / 2 + (((k + 0.9) / 6.8) * PI) / 2 + 0.02,
          r = 25.6;
        a.colliders.push({ type: 'obb', x: X + cos(t) * r, z: Z + sin(t) * r, hw: 3.1, hd: 1.9, rot: -t + PI / 2 });
      }
    for (let i = 0; i < 16; i++) {
      const t = (i / 16) * TAU + 0.2,
        x = X + cos(t) * 19.4,
        z = Z + sin(t) * 19.4;
      a.frame(x, z, atan2(X - x, Z - z), chAt(x, z));
      box('paint', 0, 0, 0, 0.3, 0.2, 0.3, a.DARK);
      a.beam('paint', [0, 0.3, -0.1], [0, 0.42, 0.15], 0.14, 0.17, 8, C(0x33373a), true);
    }
  }

  function mermaid(st, y0, s) {
    // own design: a crowned golden dancer rising from a coiled, scaled fish tail
    const GD = C(0xe6ac40),
      GD2 = C(0xf6c960),
      g = () => st('gold', 0, y0, 0, 0, s),
      sc = st('scale', 0, y0, 0, 0, s);
    // cushion of waves
    const w = g();
    w.lathe(
      [
        [1.75, 0],
        [1.85, 0.1],
        [1.7, 0.22],
        [1.45, 0.3],
        [1.5, 0.42],
        [1.2, 0.5],
        [0.01, 0.52],
      ],
      40,
      { col: GD },
    );
    for (let i = 0; i < 14; i++) {
      const t = (i / 14) * TAU,
        q = st('gold', sin(t) * 1.55 * s, y0 + 0.2 * s, cos(t) * 1.55 * s, t, s);
      q.loft(
        [
          [-0.3, 0, 0, 0.1, 0.1],
          [0, 0.26, 0.16, 0.12, 0.12],
          [0.22, 0.42, 0.1, 0.09, 0.09],
          [0.2, 0.62, -0.04, 0.05, 0.05],
          [0.04, 0.6, -0.04, 0.015, 0.015],
        ],
        7,
        4,
        { col: i & 1 ? GD : GD2 },
      );
    }
    // tail: up from the hips, down, round the back and up into the fluke
    const tail = [
      [0.02, 2.72, 0.02, 0.4, 0.35],
      [0.03, 2.3, 0.08, 0.53, 0.47],
      [0, 1.75, 0.2, 0.5, 0.48],
      [-0.12, 1.2, 0.3, 0.45, 0.45],
      [-0.32, 0.78, 0.16, 0.42, 0.42],
      [-0.62, 0.62, -0.35, 0.37, 0.38],
      [-0.4, 0.62, -0.95, 0.33, 0.33],
      [0.3, 0.7, -1.12, 0.29, 0.29],
      [0.95, 0.85, -0.75, 0.24, 0.24],
      [1.22, 1.3, -0.4, 0.19, 0.19],
      [1.24, 1.9, -0.3, 0.14, 0.15],
      [1.16, 2.4, -0.32, 0.1, 0.13],
    ];
    sc.loft(tail, 22, 6, { col: GD, x: [-1, 0, 0], uv: (u, v) => [u * 9, v * 46] });
    const fin = (at, rot, L_, W_, n, tilt = 0, roll = 0, cup = 0.25) => {
      const q = st('gold', at[0] * s, y0 + at[1] * s, at[2] * s, rot, s, tilt, roll);
      q.grid(
        (u, v) => {
          const t = (u - 0.5) * 2,
            r = L_ * v * (1 - 0.3 * (1 - abs(t)) ** 1.5),
            a_ = t * W_;
          return [sin(a_) * r, cos(a_) * r, 0.05 * sin(u * PI * n) * v + cup * v * v * L_ * (1 - abs(t) * 0.5)];
        },
        n * 3,
        9,
        { both: true, col: (u, v) => (sin(u * PI * n) > 0 ? GD2 : GD) },
      );
    };
    fin([1.15, 2.3, -0.32], 0.25, 1.75, 1.05, 9, 0.12, 0, 0.22);
    fin([1.15, 2.32, -0.36], 0.25, 1.15, 0.75, 7, 0.2, 0, -0.3);
    fin([-0.62, 0.75, -0.5], -1.9, 0.95, 0.6, 6, 0.5);
    fin([0.1, 1.9, 0.62], 0.1, 0.8, 0.5, 5, 2.5, 0, 0.1);
    // torso, neck, head
    g().loft(
      [
        [0.02, 2.62, 0.02, 0.42, 0.36],
        [0.03, 2.82, 0.02, 0.4, 0.32],
        [0.03, 3.1, 0.02, 0.28, 0.22],
        [0.02, 3.35, 0.03, 0.3, 0.23],
        [0, 3.62, 0.06, 0.38, 0.28],
        [0, 3.86, 0.03, 0.42, 0.24],
        [0, 4.0, 0, 0.34, 0.18],
        [0, 4.1, 0, 0.14, 0.13],
        [0, 4.3, 0.01, 0.115, 0.115],
        [0, 4.42, 0.03, 0.13, 0.13],
      ],
      20,
      4,
      { col: GD2 },
    );
    const h = g();
    for (const q of [-1, 1]) h.ball(q * 0.16, 3.62, 0.22, 0.165, 0.155, 0.15, 12, 8, { col: GD2 });
    h.ball(0, 4.62, 0.05, 0.215, 0.275, 0.235, 18, 12, { col: GD2 });
    h.loft(
      [
        [0, 4.7, 0.27, 0.02, 0.015],
        [0, 4.62, 0.3, 0.035, 0.03],
        [0, 4.57, 0.3, 0.045, 0.03],
        [0, 4.55, 0.27, 0.02, 0.01],
      ],
      6,
      2,
      { col: GD2 },
    );
    for (const q of [-1, 1]) {
      h.loft(
        [
          [q * 0.03, 4.7, 0.275, 0.012],
          [q * 0.1, 4.725, 0.255, 0.016],
          [q * 0.17, 4.69, 0.2, 0.008],
        ],
        5,
        2,
        { col: GD },
      );
      h.ball(q * 0.09, 4.655, 0.252, 0.04, 0.016, 0.02, 7, 5, { col: C(0x5a3a10) });
      h.loft(
        [
          [q * 0.21, 4.72, 0.02, 0.03],
          [q * 0.235, 4.55, 0.03, 0.05],
          [q * 0.23, 4.32, 0.05, 0.03],
          [q * 0.24, 4.16, 0.06, 0.005],
        ],
        6,
        3,
        { col: GD },
      );
    }
    h.ball(0, 4.5, 0.262, 0.055, 0.018, 0.02, 8, 4, { col: C(0xb4762a) });
    h.ball(0, 4.55, -0.1, 0.22, 0.25, 0.22, 12, 8, { col: GD });
    // tiered crown
    h.lathe(
      [
        [0.245, 4.74],
        [0.275, 4.78],
        [0.275, 4.86],
        [0.235, 4.9],
        [0.25, 4.98],
        [0.2, 5.04],
        [0.215, 5.12],
        [0.16, 5.18],
        [0.175, 5.26],
        [0.12, 5.33],
        [0.13, 5.4],
        [0.075, 5.5],
        [0.05, 5.8],
        [0.02, 6.15],
        [0, 6.35],
      ],
      20,
      { col: GD, smooth: 2 },
    );
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * TAU,
        q = st('gold', sin(t) * 0.25 * s, y0 + 4.84 * s, (cos(t) * 0.25 + 0.02) * s, t, s);
      q.grid((u, v) => [(u - 0.5) * 0.15 * (1 - v ** 1.6), v * (i === 0 ? 0.36 : 0.22), 0.05 * v], 2, 4, {
        both: true,
        col: GD2,
      });
    }
    for (const q of [-1, 1])
      g().loft(
        [
          [q * 0.24, 4.72, -0.02, 0.05, 0.03],
          [q * 0.38, 4.9, -0.06, 0.05, 0.025],
          [q * 0.4, 5.14, -0.08, 0.03, 0.02],
          [q * 0.3, 5.34, -0.08, 0.005, 0.005],
        ],
        7,
        4,
        { col: GD2 },
      );
    // arms: right raised with a lotus, left bent in a dance gesture
    g().loft(
      [
        [-0.38, 3.88, 0.02, 0.12],
        [-0.68, 3.72, 0.1, 0.105],
        [-0.92, 3.95, 0.24, 0.085],
        [-0.98, 4.32, 0.34, 0.07],
        [-0.94, 4.62, 0.38, 0.05],
      ],
      10,
      5,
      { col: GD2, x: [0, 0, 1] },
    );
    g().loft(
      [
        [0.38, 3.88, 0.02, 0.12],
        [0.7, 3.6, 0.04, 0.105],
        [0.92, 3.28, 0.16, 0.088],
        [0.74, 3.14, 0.44, 0.07],
        [0.52, 3.22, 0.62, 0.05],
      ],
      10,
      5,
      { col: GD2, x: [0, 0, 1] },
    );
    const hand = (x, y, z, rot, tilt) => {
      const q = st('gold', x * s, y0 + y * s, z * s, rot, s, tilt);
      q.ball(0, 0.07, 0, 0.065, 0.09, 0.035, 8, 6, { col: GD2 });
      for (let i = 0; i < 4; i++)
        q.loft(
          [
            [-0.05 + i * 0.034, 0.13, 0, 0.017],
            [-0.06 + i * 0.04, 0.22, -0.01, 0.015],
            [-0.07 + i * 0.045, 0.3, -0.05, 0.008],
          ],
          5,
          2,
          { col: GD2 },
        );
      q.loft(
        [
          [0.06, 0.06, 0.01, 0.018],
          [0.11, 0.13, 0.03, 0.012],
        ],
        5,
        1,
        { col: GD2 },
      );
    };
    hand(-0.94, 4.62, 0.38, 0, 0);
    hand(0.52, 3.2, 0.62, 1.2, 1.1);
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 8; i++) {
        const t = ((i + k * 0.5) / 8) * TAU,
          q = st('gold', -0.94 * s, y0 + (4.92 + k * 0.04) * s, 0.36 * s, t, s);
        q.grid(
          (u, v) => {
            const a_ = (u - 0.5) * 2,
              b = 0.085 * sin(v * PI * 0.85 + 0.25);
            return [a_ * b, 0.28 * v, (k ? 0.07 : 0.15) * v + 0.03];
          },
          4,
          5,
          { both: true, col: GD2 },
        );
      }
    for (const [x, y, z, r, t] of [
      [-0.55, 3.78, 0.06, 0.12, 1.1],
      [0.56, 3.72, 0.03, 0.12, -0.9],
      [-0.97, 4.2, 0.3, 0.085, 0.2],
      [0.76, 3.16, 0.4, 0.085, 1.4],
    ]) {
      const q = st('gold', x * s, y0 + y * s, z * s, 0, s, 0, t);
      q.grid(
        (u, v) => {
          const a_ = u * TAU,
            b = v * TAU;
          return [cos(a_) * (r + 0.035 * cos(b)), 0.06 * sin(b), -sin(a_) * (r + 0.035 * cos(b))];
        },
        14,
        6,
        { closeU: true, col: GD },
      );
    }
    // collar, belt, sashes
    const col = (y, r, rz, d, n) => {
      const q = g();
      for (let i = 0; i < n; i++) {
        const t = (i / n) * TAU;
        q.push(sin(t) * r, y, cos(t) * rz + 0.03, t);
        q.grid(
          (u, v) => [
            (((u - 0.5) * TAU * r) / n) * 1.1 * (1 - v ** 2),
            -v * d,
            0.05 * sin(v * 2.4) + 0.02 + v * d * 0.28,
          ],
          2,
          4,
          { both: true, col: i & 1 ? GD : GD2 },
        );
        q.pop();
      }
    };
    col(4.04, 0.24, 0.19, 0.3, 16);
    col(3.99, 0.31, 0.22, 0.36, 18);
    col(2.9, 0.4, 0.33, 0.34, 16);
    col(2.78, 0.43, 0.37, 0.5, 14);
    for (const q of [-1, 1]) {
      const wv = (P, w) => {
        const S_ = spline(P, 5);
        g().grid(
          (u, v) => {
            const p = S_[round(v * (S_.length - 1))],
              k = w * sin(min(1, v * 1.15 + 0.12) * PI) ** 0.6;
            return [p[0] + (u - 0.5) * k * 0.35, p[1] + (u - 0.5) * k, p[2] + 0.04 * cos(u * PI * 2)];
          },
          4,
          S_.length - 1,
          { both: true, col: (u, v) => (abs(u - 0.5) > 0.3 ? GD : GD2) },
        );
      };
      wv(
        [
          [q * 0.4, 2.85, -0.12],
          [q * 0.85, 2.5, -0.3],
          [q * 1.25, 2.55, -0.42],
          [q * 1.55, 3, -0.45],
          [q * 1.45, 3.45, -0.42],
          [q * 1.2, 3.42, -0.4],
        ],
        0.34,
      );
      wv(
        [
          [q * 0.36, 3.9, -0.14],
          [q * 0.75, 4.12, -0.3],
          [q * 0.95, 4.5, -0.38],
          [q * 0.8, 4.85, -0.4],
          [q * 0.66, 4.7, -0.4],
        ],
        0.26,
      );
      g().loft(
        [
          [q * 0.4, 3.95, 0, 0.1, 0.07],
          [q * 0.56, 4.05, 0, 0.08, 0.05],
          [q * 0.64, 4.24, 0, 0.01, 0.01],
        ],
        7,
        3,
        { col: GD },
      );
    }
  }

  function guardians(st) {
    const GD = C(0xdca03a),
      GD2 = C(0xf0c158),
      RED = C(0x74121f); // kneeling guardians on small lotus plinths, on the terrace corners and the lawn
    const fig = (x, y, z, rot, s) => {
      st('red', x, y, z, rot, s).lathe(
        [
          [0.62, 0],
          [0.66, 0.08],
          [0.5, 0.2],
          [0.4, 0.42],
          [0.5, 0.62],
          [0.62, 0.74],
          [0.6, 0.82],
          [0, 0.84],
        ],
        20,
        { col: RED },
      );
      const b = st('gold', x, y, z, rot, s);
      for (let i = 0; i < 12; i++) {
        const t = (i / 12) * TAU;
        b.push(sin(t) * 0.48, 0.46, cos(t) * 0.48, t);
        b.grid((u, v) => [(u - 0.5) * 0.26 * (1 - v ** 2), v * 0.28, 0.12 * v], 2, 3, { both: true, col: GD });
        b.pop();
      }
      b.push(0, 0.82, 0);
      for (const q of [-1, 1]) {
        b.loft(
          [
            [q * 0.12, 0.3, -0.05, 0.15],
            [q * 0.3, 0.2, 0.2, 0.14],
            [q * 0.34, 0.13, 0.42, 0.1],
          ],
          8,
          3,
          { col: GD, x: [0, 1, 0] },
        );
        b.loft(
          [
            [q * 0.34, 0.12, 0.42, 0.1],
            [q * 0.26, 0.08, 0.1, 0.1],
            [q * 0.18, 0.08, -0.25, 0.07],
          ],
          8,
          3,
          { col: GD, x: [0, 1, 0] },
        );
        b.loft(
          [
            [q * 0.24, 0.92, 0, 0.075],
            [q * 0.38, 0.68, 0.08, 0.065],
            [q * 0.3, 0.52, 0.26, 0.05],
            [q * 0.05, 0.62, 0.34, 0.04],
          ],
          8,
          3,
          { col: GD2 },
        );
        b.loft(
          [
            [q * 0.24, 0.95, 0, 0.07, 0.05],
            [q * 0.4, 1.02, 0, 0.05, 0.035],
            [q * 0.45, 1.18, 0, 0.005],
          ],
          6,
          3,
          { col: GD },
        );
      }
      b.loft(
        [
          [0, 0.12, 0, 0.26, 0.22],
          [0, 0.3, 0, 0.25, 0.2],
          [0, 0.5, 0, 0.17, 0.14],
          [0, 0.74, 0.02, 0.23, 0.16],
          [0, 0.92, 0, 0.23, 0.13],
          [0, 1, 0, 0.09, 0.09],
          [0, 1.1, 0, 0.08, 0.08],
        ],
        14,
        3,
        { col: GD2 },
      );
      b.ball(0, 1.24, 0.02, 0.14, 0.17, 0.15, 12, 8, { col: GD2 });
      b.lathe(
        [
          [0.15, 1.3],
          [0.185, 1.33],
          [0.17, 1.4],
          [0.13, 1.42],
          [0.14, 1.48],
          [0.09, 1.54],
          [0.095, 1.6],
          [0.05, 1.68],
          [0.02, 1.95],
          [0, 2.05],
        ],
        12,
        { col: GD, smooth: 2 },
      );
      b.loft(
        [
          [0.34, 0.2, 0.5, 0.035],
          [0.34, 1.9, 0.42, 0.03],
        ],
        6,
        1,
        { col: GD },
      );
      b.lathe(
        [
          [0, 0],
          [0.1, 0.06],
          [0.06, 0.2],
          [0.09, 0.28],
          [0, 0.5],
        ].map(p => [p[0], p[1]]),
        8,
        { col: GD2 },
      );
      b.pop();
    };
    for (let i = 0; i < 4; i++) {
      const t = PI / 4 + (i * PI) / 2;
      fig(sin(t) * 9.7, 3.16, cos(t) * 9.7, t, 1.2);
    }
    for (const f of [0, 1, 2, 3])
      for (const q of [-1, 1]) {
        const t = (f * PI) / 2,
          x = q * 4.6,
          z = 17.6;
        fig(cos(t) * x + sin(t) * z, 0, -sin(t) * x + cos(t) * z, t, 1.35);
      }
  }

  // ================================================================== far away
  function skyline() {
    const g = G_('tower'),
      tw = (x, n, w, d, h, c, r = 0, cap = 1) => {
        g.at(x, 0, -n, r);
        const k = C(c),
          P = [
            [-w / 2, d / 2],
            [w / 2, d / 2],
            [w / 2, -d / 2],
            [-w / 2, -d / 2],
          ];
        for (let i = 0; i < 4; i++) {
          const A = P[i],
            B = P[(i + 1) % 4],
            l = hypot(B[0] - A[0], B[1] - A[1]);
          g.grid(
            (u, v) => {
              const q = u ? B : A;
              return [q[0], v * h, q[1]];
            },
            1,
            1,
            { col: k, uv: (u, v) => [(u * round(l / 3.6)) / 4, (v * round(h / 3.3)) / 4] },
          );
        }
        const s = G_('smooth');
        s.at(x, 0, -n, r);
        s.box(0, h, 0, w + 0.4, 0.9, d + 0.4, C(0xdedbd2));
        if (cap) {
          s.box(w * 0.1, h + 0.9, 0, w * 0.4, 3.6, d * 0.5, C(0xcfccc2));
        }
      };
    // around the peninsula, seen beyond the hall and the roundabout
    tw(1600, -5560, 30, 22, 74, 0xdfe6ee, 0.1);
    tw(1560, -5610, 26, 24, 92, 0x9cc0d6, 0.1);
    tw(1660, -5480, 44, 18, 52, 0xf1ece0, 0.05);
    tw(1700, -5250, 24, 22, 58, 0xe6e6ea, -0.1);
    tw(1490, -5420, 60, 18, 34, 0xf2e7d2, 0.04);
    for (let i = 0; i < 4; i++)
      (tw(1672 + i * 0, -5120 - i * 58, 16, 50, 17, i % 2 ? 0xf4f1e6 : 0xefe6d2, -0.12, 0),
        tw(1705, -5116 - i * 58, 16, 50, 17, 0xf6f3ea, -0.12, 0));
    tw(1240, -5700, 40, 22, 60, 0xdfe3e4, 0);
    tw(1330, -5760, 28, 28, 104, 0xb4cad6, 0.3);
    tw(1420, -4330, 34, 20, 44, 0xefe9dc, 0.2);
    tw(1640, -4380, 28, 20, 38, 0xe3e8ea, 0.1);
    tw(1700, -4470, 24, 18, 30, 0xf3e6cf, 0);
    // construction block in green netting with two cranes, behind the pond
    a.frame(1500, 5120, PI, 5);
    {
      const w = 86,
        n = 7;
      for (let k = 0; k <= n; k++) box('paint', 0, k * 3.5, -9, w, 0.28, 18, a.CONC, 'FBLRTU');
      for (let k = 0; k < n; k++)
        for (let i = 0; i < 12; i++) {
          const X0 = -w / 2 + (i * w) / 12;
          if (R() < 0.86) a.wall('fac', X0, X0 + w / 12, k * 3.5, k * 3.5 + 3.5, 0.3, U.scaff, C(0xbfe8d2));
          box('paint', X0, k * 3.5, -0.6, 0.45, 3.5, 0.45, a.CONC, 'FLR');
        }
      a.cobb(0, -9, w, 18);
      for (const x of [-26, 24]) {
        const y = C(0xd9b02c),
          H = 44;
        a.frameKeep(() => {
          a.sub(x, -20);
          for (const q of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ])
            a.beam('paint', [q[0] * 0.8, 0, q[1] * 0.8], [q[0] * 0.8, H, q[1] * 0.8], 0.09, 0.09, 4, y);
          for (let h = 0; h < H; h += 3)
            for (const s of [-1, 1]) {
              a.beam('paint', [-0.8, h, s * 0.8], [0.8, h + 3, s * 0.8], 0.05, 0.05, 3, y);
              a.beam('paint', [s * 0.8, h, -0.8], [s * 0.8, h + 3, 0.8], 0.05, 0.05, 3, y);
            }
          for (const s of [-0.6, 0.6]) a.beam('paint', [-12, H + 0.4, s], [36, H + 0.4, s], 0.08, 0.08, 4, y);
          a.beam('paint', [-12, H + 1.8, 0], [36, H + 1.4, 0], 0.07, 0.07, 4, y);
          for (let q = -11; q < 36; q += 2) a.beam('paint', [q, H + 0.4, 0.6], [q + 1, H + 1.7, 0], 0.04, 0.04, 3, y);
          a.beam('paint', [0, H, 0], [0, H + 7, 0], 0.3, 0.1, 4, y);
          a.beam('paint', [0, H + 7, 0], [30, H + 1.5, 0], 0.04, 0.04, 3, a.DARK);
          a.beam('paint', [0, H + 7, 0], [-11, H + 1.5, 0], 0.04, 0.04, 3, a.DARK);
          box('paint', -10.5, H - 1.4, 0, 3, 1.8, 1.4, a.CONC);
          box('paint', 1.4, H - 0.8, 0, 1.4, 1.6, 1.4, C(0xe8e6de));
        });
      }
    }
    // Phnom Penh to the south-west, and a few blocks on the west bank
    const Q = L.rng(17);
    for (let i = 0; i < 26; i++) {
      const n = -5650 - Q() * 1100,
        x = 780 - Q() * 420,
        h = 24 + Q() ** 2 * 120;
      tw(x, n, 20 + Q() * 16, 18 + Q() * 12, h, [0xe6e8ea, 0xbfd2dc, 0xf0e8d8, 0x9db8c8, 0xd9d4c8][i % 5], Q());
    }
    for (const [x, n, h] of [
      [430, -4830, 36],
      [390, -5060, 48],
      [470, -5210, 30],
      [420, -4660, 28],
      [700, -4470, 24],
      [640, -4380, 34],
      [560, -4420, 26],
    ])
      tw(x, n, 22, 18, h, pick([0xf1ead8, 0xe3e6e6, 0xd6e0e6, 0xf0dcc2]), 0.2);
  }
}

// ------------------------------------------------------------------ plant geometry (one leaf atlas)
function plantGeos() {
  const R = L.rng(91),
    out = {},
    V = (...q) => new THREE.Vector3(...q);
  const card = (g, p, n, s, tile, col, mode) => {
    // leaf card; normals bend away from the crown centre
    const X = V(R() - 0.5, R() - 0.5, R() - 0.5)
        .cross(n)
        .normalize(),
      Y = V().crossVectors(n, X).normalize(),
      nn = n.toArray();
    if (mode === 'up') {
      X.set(cos(p.x * 9), 0, sin(p.x * 9 + p.z * 7)).normalize();
      Y.set(0, 1, 0);
    }
    g.grid(
      (u, v) => {
        const a = (u - 0.5) * s,
          b = (mode === 'up' ? v : v - 0.5) * s;
        return [p.x + X.x * a + Y.x * b, p.y + X.y * a + Y.y * b, p.z + X.z * a + Y.z * b];
      },
      1,
      1,
      { col, uv: (u, v) => luv(tile, u, v), nrm: () => nn },
    );
  };
  const crown = (g, c, r, n, s, lo = 0.55) => {
    for (let i = 0; i < n; i++) {
      const y = 1 - (2 * (i + 0.5)) / n,
        t = i * 2.4,
        q = Math.sqrt(1 - y * y),
        d = V(cos(t) * q, y, sin(t) * q),
        k = 0.62 + R() * 0.42,
        p = V(c[0] + d.x * r[0] * k, c[1] + d.y * r[1] * k, c[2] + d.z * r[2] * k),
        b = lo + (1 - lo) * clamp(d.y * 0.5 + 0.5) * k;
      card(
        g,
        p,
        d
          .clone()
          .add(V(R() - 0.5, R() * 0.5, R() - 0.5).multiplyScalar(0.9))
          .normalize(),
        s * (0.8 + R() * 0.5),
        'twig',
        [b, b * 1.02, b * 0.92],
      );
    }
  };
  const barkUV = (u, v) => luv('bark', abs(u * 2 - 1), (v * 3) % 1),
    K = [0.8, 0.76, 0.7];
  {
    const g = new Geo();
    g.loft(
      [
        [0, 0, 0, 0.1],
        [0.03, 1.2, 0.02, 0.075],
        [-0.04, 2.4, 0, 0.06],
        [0.02, 3.6, 0.03, 0.04],
        [0, 4.6, 0, 0.02],
      ],
      7,
      2,
      { col: K, uv: barkUV },
    ); // young tiered street tree in a planter
    for (const [y, r, n] of [
      [2.35, 1.2, 4],
      [3.35, 1.45, 5],
      [4.35, 1, 4],
      [5.1, 0.4, 2],
    ])
      for (let i = 0; i < n; i++) {
        const t = (i / n) * TAU + y * 2,
          x = cos(t) * r,
          z = sin(t) * r;
        g.loft(
          [
            [0, y - 0.35, 0, 0.028],
            [x * 0.6, y - 0.05, z * 0.6, 0.018],
            [x, y + 0.08, z, 0.008],
          ],
          4,
          1,
          { col: K, uv: barkUV },
        );
        crown(g, [x * 0.95, y + 0.12, z * 0.95], [0.62, 0.2, 0.62], 6, 0.95);
      }
    out.young = g.geometry();
  }
  {
    const g = new Geo();
    g.loft(
      [
        [0, 0, 0, 0.34],
        [0.05, 0.6, 0, 0.24],
        [0.12, 1.7, 0.08, 0.21],
        [0, 3, 0, 0.19],
      ],
      9,
      3,
      { col: K, uv: barkUV },
    ); // spreading shade tree, about 9 m
    const N = 7;
    for (let i = 0; i < N; i++) {
      const t = (i / N) * TAU + 0.4,
        r = i === N - 1 ? 0.2 : 2.1 + R() * 0.9,
        y = i === N - 1 ? 6.7 : 4.9 + R() * 1.2,
        x = cos(t) * r,
        z = sin(t) * r;
      g.loft(
        [
          [0, 2.7, 0, 0.15],
          [x * 0.4, 3.7, z * 0.4, 0.1],
          [x, y, z, 0.04],
        ],
        5,
        2,
        { col: K, uv: barkUV },
      );
      crown(g, [x, y + 0.35, z], [1.75, 1.15, 1.75], 25, 1.75, 0.42);
    }
    out.big = g.geometry();
  }
  {
    const g = new Geo();
    crown(g, [0, 0.5, 0], [0.72, 0.5, 0.72], 30, 0.72, 0.5);
    out.bush = g.geometry();
  }
  const clip = (g, prof, n = 16, fr = 40) => {
    const P = spline(prof, 2),
      H = P[P.length - 1][1];
    g.grid(
      (u, v) => {
        const [r, y] = P[round(v * (P.length - 1))],
          t = u * TAU,
          k = 1 + 0.035 * sin(t * 5 + y * 9) + 0.03 * sin(t * 11 - y * 14);
        return [sin(t) * r * k, y, cos(t) * r * k];
      },
      n,
      P.length - 1,
      {
        closeU: true,
        col: (u, v) => {
          const b = 0.62 + 0.42 * v;
          return [b, b, b * 0.94];
        },
        uv: (u, v) => {
          const q = P[round(v * (P.length - 1))];
          return luv('dense', abs(((u * 3) % 2) - 1), abs(((q[1] * 0.7) % 2) - 1));
        },
      },
    );
    for (let i = 0; i < fr; i++) {
      const q = P[1 + ((R() * (P.length - 2)) | 0)],
        t = R() * TAU,
        b = 0.6 + (0.4 * q[1]) / H;
      card(
        g,
        V(sin(t) * q[0], q[1], cos(t) * q[0]),
        V(sin(t), 0.35 + R() * 0.5, cos(t)).normalize(),
        0.3 + R() * 0.16,
        'twig',
        [b, b, b * 0.9],
      );
    }
  };
  {
    const g = new Geo();
    clip(g, [
      [0.02, 0],
      [0.42, 0.06],
      [0.66, 0.35],
      [0.7, 0.7],
      [0.5, 1.12],
      [0.02, 1.3],
    ]);
    out.ball = g.geometry();
  }
  {
    const g = new Geo();
    clip(
      g,
      [
        [0.1, 0],
        [0.56, 0.14],
        [0.68, 0.62],
        [0.58, 1.3],
        [0.34, 1.95],
        [0.02, 2.35],
      ],
      16,
      54,
    );
    out.cone = g.geometry();
  }
  {
    const g = new Geo();
    g.loft(
      [
        [0, 0, 0, 0.06],
        [0, 1.9, 0, 0.05],
      ],
      6,
      1,
      { col: K, uv: barkUV },
    );
    clip(
      g,
      [
        [0.05, 0.22],
        [0.5, 0.36],
        [0.68, 0.74],
        [0.5, 1.14],
        [0.05, 1.28],
      ],
      14,
      26,
    );
    clip(
      g,
      [
        [0.05, 1.42],
        [0.4, 1.52],
        [0.52, 1.84],
        [0.38, 2.16],
        [0.02, 2.3],
      ],
      12,
      22,
    );
    out.twin = g.geometry();
  }
  {
    const g = new Geo();
    g.grid(
      (u, v) => {
        const t = v * PI,
          w = 0.34,
          y = sin(t) ** 0.5 * 0.62,
          x = (u - 0.5) * 1.06;
        return [x, y, cos(t) * w * (1 + 0.06 * sin(x * 13))];
      },
      6,
      8,
      {
        col: (u, v) => {
          const b = 0.55 + 0.45 * sin(v * PI);
          return [b, b, b * 0.9];
        },
        uv: (u, v) => luv('dense', u * 0.9, v),
      },
    );
    for (let i = 0; i < 20; i++) {
      const t = 0.15 + R() * 0.7,
        x = R() - 0.5;
      card(
        g,
        V(x, sin(t * PI) ** 0.5 * 0.62, cos(t * PI) * 0.34),
        V(0, sin(t * PI) + 0.3, cos(t * PI)).normalize(),
        0.3,
        'twig',
        [0.95, 0.95, 0.85],
      );
    }
    out.hedge = g.geometry();
  }
  {
    const g = new Geo();
    for (let i = 0; i < 9; i++) {
      const t = i * 2.4,
        r = 0.5 * Math.sqrt(i / 9);
      card(
        g,
        V(cos(t) * r, 0, sin(t) * r),
        V(cos(t) * 0.3, 0.9, sin(t) * 0.3),
        0.6 + R() * 0.5,
        'blade',
        [1, 1, 0.9],
        'up',
      );
    }
    out.reed = g.geometry();
  }
  return out;
}
