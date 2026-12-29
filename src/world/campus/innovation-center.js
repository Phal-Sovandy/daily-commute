// Innovation Center: the hero building. Built in a local frame (front = +z, x east-ish, y up) and placed with layout B.IC.
import * as THREE from 'three';
import { mat, texture, bake, place } from '../../core/kit.js';
import { B, rng } from '../../core/layout.js';

const S = B.IC,
  W = S.w / 2,
  D = S.d / 2; // 25, 15.5
const P = 2.5; // podium / terrace level
const XS = 2; // seam between the west volume and the east block
const ZE = 12.5; // front face of the east block (the west volume stands 3 m proud of it)
const TOP = 16.2; // parapet
const XU = 13.4; // east end of the steps, start of the open undercroft
const F = [P, 5.9, 9.3, 12.7]; // floor levels
const R = rng(71);

// ---------- textures ----------
function speckle(base, amp, n, seed) {
  // fine mottling plus faint vertical weathering
  const r = rng(seed);
  return (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const v = r() > 0.5 ? 255 : 0,
        big = i % 12 === 0,
        x = r() * w,
        y = r() * h;
      if (big) {
        const q = 30 + r() * 70,
          k = g.createRadialGradient(x, y, 0, x, y, q);
        k.addColorStop(0, `rgba(${v},${v},${v},${amp * 0.32})`);
        k.addColorStop(1, `rgba(${v},${v},${v},0)`);
        g.fillStyle = k;
        g.fillRect(x - q, y - q, q * 2, q * 2);
      } else {
        g.fillStyle = `rgba(${v},${v},${v},${amp * r()})`;
        const s = 1 + r() * 2;
        g.fillRect(x, y, s, s);
      }
    }
  };
}
function latticeTex() {
  // one panel: three stacked motifs, white on transparent
  return texture(384, 1152, (g, w) => {
    const c = w;
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineJoin = 'miter';
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(c / 2, c * (k + 0.5));
      g.lineWidth = 17;
      for (const s of [0.5, 0.345]) {
        g.beginPath();
        g.moveTo(0, -c * s);
        g.lineTo(c * s, 0);
        g.lineTo(0, c * s);
        g.lineTo(-c * s, 0);
        g.closePath();
        g.stroke();
      }
      const petal = (x, y, a, l, b) => {
        g.save();
        g.translate(x, y);
        g.rotate(a);
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(b, -l * 0.35, b, -l * 0.8, 0, -l);
        g.bezierCurveTo(-b, -l * 0.8, -b, -l * 0.35, 0, 0);
        g.fill();
        g.restore();
      };
      for (let q = 0; q < 4; q++) petal(0, 0, (q * Math.PI) / 2, c * 0.25, c * 0.105);
      for (const [x, y] of [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5],
      ]) {
        // quarter flowers in the corners
        for (let q = 0; q < 4; q++) petal(x * c, y * c, (q * Math.PI) / 2 + Math.PI / 4, c * 0.23, c * 0.085);
        g.beginPath();
        g.arc(x * c, y * c, c * 0.1, 0, 7);
        g.lineWidth = 13;
        g.stroke();
      }
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.arc(0, 0, c * 0.045, 0, 7);
      g.fill();
      g.restore();
    }
    g.lineWidth = 34;
    g.strokeRect(0, 0, c, c * 3);
  });
}
function plantTex() {
  // left half: leaf cluster, right half: hanging vine strands
  const r = rng(5);
  return texture(1024, 512, g => {
    const leaf = (x, y, a, l, c) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(0, 0, l, l * 0.42, 0, 0, 7);
      g.fill();
      g.restore();
    };
    const col = () => `hsl(${74 + r() * 26},${34 + r() * 20}%,${33 + r() * 25}%)`;
    for (let i = 0; i < 520; i++) {
      const a = r() * 7,
        d = Math.pow(r(), 0.62) * (165 + 62 * Math.sin(a * 5 + 1) * Math.sin(a * 2));
      leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, r() * 7, 13 + r() * 11, col());
    }
    for (let s = 0; s < 15; s++) {
      let x = 540 + s * 32 + r() * 14;
      const len = 190 + r() * 310;
      g.strokeStyle = '#4d6a2c';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x, 0);
      const pts = [];
      for (let y = 0; y < len; y += 11) {
        x += (r() - 0.5) * 5;
        g.lineTo(x, y);
        pts.push([x, y]);
      }
      g.stroke();
      for (const [px, py] of pts)
        for (let k = 0; k < 2; k++)
          leaf(Math.min(1012, Math.max(524, px + (r() - 0.5) * 18)), py, 1.57 + (r() - 0.5) * 1.7, 6 + r() * 6, col());
    }
  });
}
// "innovation center" drawn as heavy round geometric strokes, like the real lettering
const LETTERING = 'innovation center';
function letteringTex() {
  return texture(2048, 256, (g, W0, H) => {
    const base = 214,
      x0 = 112,
      lw = 38; // baseline, x-height, stroke
    const adv = { i: 50, n: 118, o: 130, v: 116, a: 130, t: 82, c: 112, e: 130, r: 84, ' ': 62 };
    const total = [...LETTERING].reduce((s, c) => s + adv[c], 0);
    g.translate((W0 - total * 1.06) / 2, 0);
    g.scale(1.06, 1);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = lw;
    g.lineCap = 'butt';
    let x = 0;
    const top = base - x0,
      r = x0 / 2 - lw / 2,
      cy = base - x0 / 2,
      l = lw / 2;
    const path = f => {
      g.beginPath();
      f();
      g.stroke();
    };
    for (const c of LETTERING) {
      const a = adv[c],
        m = x + a / 2;
      if (c === 'i') {
        path(() => {
          g.moveTo(m, top);
          g.lineTo(m, base);
        });
        g.beginPath();
        g.arc(m, top - 30, 20, 0, 7);
        g.fill();
      }
      if (c === 'n')
        path(() => {
          const q = 35;
          g.moveTo(m - q, base);
          g.lineTo(m - q, top + l + q);
          g.arc(m, top + l + q, q, Math.PI, 0);
          g.lineTo(m + q, base);
        });
      if (c === 'o') path(() => g.arc(m, cy, r + 3, 0, 7));
      if (c === 'v') {
        g.lineJoin = 'bevel';
        path(() => {
          g.moveTo(m - 44, top);
          g.lineTo(m, base - 14);
          g.lineTo(m + 44, top);
        });
      }
      if (c === 'a') {
        path(() => g.arc(m, cy, r + 3, 0, 7));
        path(() => {
          g.moveTo(m + r + 3, top);
          g.lineTo(m + r + 3, base);
        });
      }
      if (c === 't') {
        path(() => {
          g.moveTo(m - 8, top - 48);
          g.lineTo(m - 8, base - 40);
          g.arc(m + 15, base - 40, 23, Math.PI, Math.PI / 2, true);
          g.lineTo(m + 34, base - 17);
        });
        path(() => {
          g.moveTo(m - 38, top + 15);
          g.lineTo(m + 34, top + 15);
        });
      }
      if (c === 'c') path(() => g.arc(m + 6, cy, r + 3, 0.85, Math.PI * 2 - 0.85));
      if (c === 'e') {
        path(() => g.arc(m, cy, r + 3, 0.75, Math.PI * 2));
        g.lineWidth = 24;
        path(() => {
          g.moveTo(m - r, cy + 2);
          g.lineTo(m + r + 20, cy + 2);
        });
        g.lineWidth = lw;
      }
      if (c === 'r')
        path(() => {
          g.moveTo(m - 22, base);
          g.lineTo(m - 22, top + 48);
          g.arc(m + 10, top + 48, 32, Math.PI, Math.PI * 1.62);
        });
      x += a;
    }
  });
}

export async function build() {
  const M = {
    grey: mat(0xffffff, {
      map: texture(512, 512, speckle('#c3c3c5', 0.06, 1500, 1), { repeat: [0.2, 0.2] }),
      roughness: 0.9,
    }),
    dark: mat(0xffffff, {
      map: texture(256, 256, speckle('#6b6e75', 0.07, 500, 2), { repeat: [0.25, 0.25] }),
      roughness: 0.8,
    }),
    white: mat(0xf1f1ec, { roughness: 0.7, emissive: 0xffffff, emissiveIntensity: 0.05 }),
    cream: mat(0xece6d3, { roughness: 0.8, emissive: 0xece2c6, emissiveIntensity: 0.2 }),
    conc: mat(0xffffff, {
      map: texture(
        512,
        512,
        (g, w, h) => {
          speckle('#b0b1ac', 0.07, 1300, 3)(g, w, h);
          g.fillStyle = 'rgba(40,40,40,.35)';
          g.fillRect(0, 0, 2, h);
        },
        { repeat: [1 / 3, 1 / 3] },
      ),
      roughness: 0.93,
    }),
    mull: mat(0x25282c, { roughness: 0.5, metalness: 0.3 }),
    timber: mat(0xffffff, {
      map: texture(
        256,
        64,
        (g, w, h) => {
          const r = rng(9);
          g.fillStyle = '#c97d45';
          g.fillRect(0, 0, w, h);
          for (let i = 0; i < 60; i++) {
            g.fillStyle = `rgba(${r() > 0.5 ? '70,30,8' : '255,190,130'},${0.16 * r()})`;
            g.fillRect(0, r() * h, w, 1 + r() * 3);
          }
          g.fillStyle = 'rgba(50,20,0,.7)';
          g.fillRect(0, 0, 2, h);
        },
        { repeat: [0.5, 2] },
      ),
      roughness: 0.7,
    }),
    lamp: mat(0xfff4dc, { emissive: 0xffeccb, emissiveIntensity: 0.9, roughness: 0.6 }),
    glass: mat(0xffffff, {
      vertexColors: true,
      roughness: 0.1,
      metalness: 0.3,
      map: texture(32, 256, (g, w, h) => {
        const k = g.createLinearGradient(0, 0, 0, h);
        k.addColorStop(0, '#ffffff');
        k.addColorStop(0.55, '#c9d3dc');
        k.addColorStop(1, '#98a2ac');
        g.fillStyle = k;
        g.fillRect(0, 0, w, h);
      }),
    }),
    clear: mat(0xcdeee4, {
      transparent: true,
      opacity: 0.4,
      roughness: 0.06,
      metalness: 0.1,
      emissive: 0xb4e4d8,
      emissiveIntensity: 0.3,
      depthWrite: false,
    }),
    lattice: mat(0xffffff, { map: latticeTex(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }),
    tile: mat(0xffffff, {
      map: texture(
        512,
        512,
        (g, w, h) => {
          const r = rng(4),
            n = 8,
            s = w / n;
          for (let i = 0; i < n; i++)
            for (let j = 0; j < n; j++) {
              g.fillStyle = `hsl(${15 + r() * 5},${34 + r() * 8}%,${46 + r() * 8}%)`;
              g.fillRect(i * s, j * s, s, s);
              g.strokeStyle = 'rgba(90,60,48,.55)';
              g.lineWidth = 2;
              g.strokeRect(i * s, j * s, s, s);
            }
        },
        { repeat: [0.25, 0.25] },
      ),
      roughness: 0.9,
    }),
    plant: mat(0xffffff, {
      emissive: 0x243214,
      emissiveIntensity: 0.35,
      map: plantTex(),
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.85,
    }),
    sign: mat(0xffffff, { map: letteringTex(), alphaTest: 0.5, roughness: 0.5, emissive: 0x555555 }),
    hazard: mat(0xffffff, {
      map: texture(64, 256, (g, w, h) => {
        for (let i = 0; i < 6; i++) {
          g.fillStyle = i % 2 ? '#1d1d1f' : '#f2c21a';
          g.fillRect(0, (i * h) / 6, w, h / 6 + 1);
        }
      }),
      roughness: 0.7,
    }),
  };
  const root = new THREE.Group();
  let cur = root; // current parent (facade groups set it)
  const add = (g, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    cur.add(o);
    return o;
  };
  // box from min/max corners, uv in metres so that textures keep their scale
  const bx = (x0, x1, y0, y1, z0, z1, m, raw) => {
    const w = x1 - x0,
      h = y1 - y0,
      d = z1 - z0,
      g = new THREE.BoxGeometry(w, h, d),
      u = g.attributes.uv;
    if (!raw) {
      const s = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ];
      for (let i = 0; i < 24; i++)
        u.setXY(i, u.getX(i) * s[i >> 2][0] + (x0 + z0) * 0.37, u.getY(i) * s[i >> 2][1] + y0 * 0.37);
    }
    return add(g, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  const facade = (x, z, ry, f) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    root.add(g);
    cur = g;
    f();
    cur = root;
  };
  // gridded window: panes with individual tints (blinds, sky, dark rooms), frame and mullions. Glass at depth z.
  const TINT = [0x62747f, 0x6d808c, 0x54656f, 0x7a8d98, 0x5f717c, 0xb4c0c4, 0xd3dada];
  const col = new THREE.Color();
  const win = (x0, x1, y0, y1, nx, ny, z = -0.2, { light = 0.22, t = 0.06, dp = 0.1 } = {}) => {
    const pw = (x1 - x0) / nx,
      ph = (y1 - y0) / ny;
    for (let i = 0; i < nx; i++) {
      const blind = R() < light;
      for (let j = 0; j < ny; j++) {
        const g = new THREE.PlaneGeometry(pw, ph),
          c = new Float32Array(12);
        col.setHex(TINT[blind ? 5 + ((R() * 2) | 0) : (R() * 5) | 0]);
        for (let k = 0; k < 4; k++) col.toArray(c, k * 3);
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        add(g, M.glass, x0 + pw * (i + 0.5), y0 + ph * (j + 0.5), z);
      }
    }
    for (let i = 0; i <= nx; i++) {
      const e = i === 0 || i === nx ? t : t * 0.8,
        x = x0 + pw * i;
      bx(Math.max(x0, x - e / 2), Math.min(x1, x + e / 2), y0, y1, z, z + dp, M.mull);
    }
    for (let j = 0; j <= ny; j++) {
      const y = y0 + ph * j;
      bx(x0, x1, Math.max(y0, y - t / 2), Math.min(y1, y + t / 2), z, z + dp * 0.8, M.mull);
    }
  };
  // wall with real openings; o = [x0,x1,y0,y1,nx,ny,opts]
  const wall = (x0, x1, y0, y1, holes, m, th = 0.35) => {
    const s = new THREE.Shape(
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ].map(p => new THREE.Vector2(...p)),
    );
    for (const h of holes)
      s.holes.push(
        new THREE.Path(
          [
            [h[0], h[2]],
            [h[0], h[3]],
            [h[1], h[3]],
            [h[1], h[2]],
          ].map(p => new THREE.Vector2(...p)),
        ),
      );
    add(new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false }), m, 0, 0, -th);
    for (const h of holes) {
      win(h[0], h[1], h[2], h[3], h[4], h[5], -0.24, h[6]);
      if (!h[7]) bx(h[0] - 0.06, h[1] + 0.06, h[2] - 0.08, h[2], -0.2, 0.07, m);
    }
  };
  const quad = (a, b, c, d, m) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.computeVertexNormals();
    return add(g, m);
  };

  // ---------- plants ----------
  const card = (x, y, z, w, h, rx, ry, vine) => {
    const g = new THREE.PlaneGeometry(w, h),
      u = g.attributes.uv;
    for (let i = 0; i < 4; i++) u.setX(i, (vine ? 0.51 : 0.0) + u.getX(i) * (vine ? 0.48 : 0.5));
    if (!vine) for (let i = 0; i < 4; i++) g.attributes.normal.setXYZ(i, 0, 0.5, 0.86);
    const o = add(g, M.plant, x, y, z);
    o.rotation.set(rx, ry, 0, 'YXZ');
    return o;
  };
  const shrub = (x, y, z, r, h = r * 1.5) => {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R(),
        k = r * 0.34;
      card(
        x + Math.cos(a) * k,
        y + h * (0.36 + R() * 0.32),
        z + Math.sin(a) * k,
        r * 1.5,
        h * 0.85,
        -0.3 + R() * 0.3,
        a + 1.2 + R() * 0.6,
      );
    }
  };
  const tree = (x, y, z, h) => {
    // young layered terrace tree, as in the photos
    const t = add(new THREE.CylinderGeometry(0.03, 0.06, h, 6), M.mull, x, y + h / 2, z);
    t.rotation.z = (R() - 0.5) * 0.06;
    [
      [0.5, 0.3],
      [0.68, 0.4],
      [0.85, 0.32],
      [0.99, 0.18],
    ].forEach(([f, q], k) => {
      const c = h * q;
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257 + k * 0.7 + R() * 0.5,
          d = c * (0.45 + R() * 0.35);
        card(
          x + Math.sin(a) * d,
          y + h * f + (R() - 0.5) * 0.25,
          z + Math.cos(a) * d * 0.7,
          c * 1.25,
          c * 0.95,
          -1.05 + R() * 0.7,
          a + R(),
        );
      }
    });
  };

  // ================= podium, undercroft =================
  bx(-W, XU, 0, P, -D, D, M.conc); // solid podium under the west and centre
  bx(XU, W, P - 0.4, P, -D, ZE, M.grey); // slab over the undercroft
  bx(XU, W, 0, 0.08, -D, ZE + 0.1, M.conc); // undercroft floor
  bx(XU, W, P - 0.75, P - 0.4, ZE - 0.3, ZE, M.grey);
  bx(XU, W, P - 0.75, P - 0.4, -D, -D + 0.3, M.grey);
  bx(W - 0.3, W, P - 0.75, P - 0.4, -D, ZE, M.grey);
  for (const z of [11.9, 5.2, -1.6, -8.4, -14.9]) {
    if (Math.abs(z) < 11) bx(XU, W, P - 0.7, P - 0.4, z - 0.18, z + 0.18, M.grey);
    for (const x of [14.2, 19.4, 24.7]) {
      bx(x - 0.24, x + 0.24, 0, P - 0.4, z - 0.24, z + 0.24, M.grey);
      bx(x - 0.27, x + 0.27, 0.08, 1.28, z - 0.27, z + 0.27, M.hazard, 1);
    }
  }
  bx(XU, XU + 0.1, 0.08, P - 0.4, -D + 0.4, ZE - 0.4, M.dark);
  for (const z of [8.5, 1.8, -5, -11.7])
    for (const x of [16.8, 22]) bx(x - 0.6, x + 0.6, P - 0.47, P - 0.4, z - 0.06, z + 0.06, M.lamp);

  // ================= steps and amphitheatre (z 15.5 to 20.5) =================
  const n = 5,
    rise = P / n,
    run = 0.94;
  // dark planter at the far west
  bx(-W, -20.3, 0, 1.5, D, D + 3.4, M.dark);
  bx(-W, -20.3, 1.5, 2.9, D, D + 0.9, M.dark);
  for (let i = 0; i < 5; i++) shrub(-24.3 + i * 0.85, 1.45, D + 2.2 + (i % 2) * 0.5, 0.85, 1.3 + R() * 0.5);
  tree(-22.4, 1.4, D + 2, 3.4);
  // main stair
  const k = 15;
  for (let i = 0; i < k - 1; i++) bx(-20, -9, 0, (P * (i + 1)) / k, D, D + 4.75 - i * 0.335, M.conc);
  bx(-20.3, -20, 0, P + 0.1, D, D + 0.8, M.conc);
  bx(-20.3, -20, 0, 0.9, D + 0.8, D + 4.8, M.conc);
  for (const x of [-16.3, -12.7]) {
    for (let i = 0; i < 4; i++) {
      const zz = D + 0.15 + i * 1.5,
        yy = P - (zz - D) * 0.535;
      bx(x - 0.025, x + 0.025, yy - 0.2, yy + 0.9, zz - 0.025, zz + 0.025, M.mull);
    } // handrails
    const h = bx(x - 0.03, x + 0.03, -0.03, 0.03, -2.65, 2.65, M.mull);
    h.position.set(x, P + 0.9 - 2.4 * 0.535, D + 2.4);
    h.rotation.x = Math.atan(0.535);
  }
  // seating tiers
  for (let i = 0; i < n; i++) {
    const zf = D + 0.25 + (n - i) * run,
      y = rise * (i + 1),
      a = -9,
      e = XU - 0.35;
    bx(a, e, 0, y, D, zf - 0.02, M.conc);
    const spans =
      i % 2
        ? [
            [a + 1.2, 3.4],
            [4.8, e - 0.5],
          ]
        : [[a + 0.5, e - 3 + (i === 0 ? 2.4 : 0)]];
    if (i < 4) for (const [s0, s1] of spans) bx(s0, s1, y, y + 0.07, zf - 0.42, zf + 0.03, M.timber);
    for (let x = a + 1.5 + (i % 2) * 1.6; x < e - 0.6; x += 3.3) {
      bx(x - 0.13, x + 0.13, y - 0.29, y - 0.15, zf - 0.04, zf + 0.005, M.mull);
      bx(x - 0.09, x + 0.09, y - 0.255, y - 0.215, zf, zf + 0.012, M.lamp);
    }
  }
  bx(-9.2, -8.95, 0, P + 0.1, D, D + 1.4, M.conc);
  bx(-9.2, -8.95, 0, 1.35, D + 1.4, D + 3.4, M.conc);
  bx(XU - 0.35, XU, 0, P + 0.5, ZE, D + 1.6, M.grey);
  bx(XU - 0.35, XU, 0, 1.9, D + 1.6, D + 3.4, M.grey);
  bx(XU - 0.35, XU, 0, 1.0, D + 3.4, D + 5, M.grey);
  // terrace planters behind the seating
  bx(2.6, XU - 0.35, P, P + 0.5, 14.5, 15.1, M.grey);
  for (let x = 3.1; x < 12.8; x += 0.95) shrub(x, P + 0.4, 14.75, 0.62 + R() * 0.25, 1.0 + R() * 0.7);
  for (const [x, h] of [
    [4.4, 3.1],
    [8, 3],
    [11.7, 3.4],
  ])
    tree(x, P + 0.4, 14.8, h);
  bx(-5.6, -3.2, rise * 3, rise * 3 + 0.5, D + 0.6, D + 1.6, M.grey);
  shrub(-4.9, rise * 3 + 0.4, D + 1.1, 0.75);
  shrub(-3.9, rise * 3 + 0.4, D + 1.1, 0.6);
  tree(-4.4, rise * 3 + 0.4, D + 1.1, 3);
  shrub(12.4, rise * 3, D + 1.3, 0.7, 1.3);
  shrub(-8.2, rise * 3, D + 1.3, 0.6, 1.1);

  // ================= west volume, front =================
  // ground floor: recessed glazing, columns, entrance
  facade(0, ZE, 0, () => {
    wall(
      -W,
      XS,
      P,
      F[1],
      [
        [-24.4, -16.2, P + 0.35, 5.3, 6, 3, { light: 0.35 }],
        [-15.2, -10.6, P + 0.02, 5.3, 4, 2, { light: 0.05 }, 1],
        [-5.4, 1.4, P + 0.02, 5.3, 6, 2, { light: 0.05 }, 1],
      ],
      M.grey,
    );
    // entrance bay: darker portal with double doors
    bx(-10.6, -5.4, 5.0, 5.35, 0, 0.9, M.white);
    win(-10.4, -5.6, P + 0.02, 5.0, 4, 1, 0.06, { light: 0, t: 0.09 });
    for (const x of [-8.12, -7.88]) bx(x - 0.02, x + 0.02, P + 0.9, P + 1.9, 0.16, 0.24, M.white);
    bx(-9.6, -6.4, P, P + 0.03, 0.3, 1.7, M.dark);
    for (const x of [-20, -13, -8, -2]) bx(x - 0.35, x + 0.35, F[1] - 0.46, F[1] - 0.4, 1, 1.12, M.lamp);
  });
  bx(-W, XS, F[1] - 0.4, F[1], ZE - 0.1, D, M.white); // slab edge over the terrace
  for (const x of [-24.7, -15.7, -7.4, 1.65]) bx(x - 0.26, x + 0.26, P, F[1] - 0.4, 14.6, 15.12, M.grey);
  // level 1 behind the lattice
  facade(0, D - 0.1, 0, () => {
    const h = [];
    for (let i = 0; i < 6; i++) h.push([-24.6 + i * 4.4, -24.6 + i * 4.4 + 4.15, 6.95, 8.95, 4, 3, { light: 0.12 }]);
    wall(-W, XS, F[1], F[2], h, M.dark);
  });
  // lattice cage, standing 0.9 m proud
  const zl = D + 0.85,
    yl = F[1] - 0.3,
    yh = F[2] - 0.02;
  bx(-W - 0.2, XS + 0.35, yl - 0.1, yl + 0.06, D - 0.1, zl + 0.08, M.white);
  bx(-W - 0.2, XS + 0.35, yh - 0.1, yh, D - 0.1, zl + 0.08, M.white);
  for (const x of [-W - 0.14, XS + 0.29]) {
    bx(x - 0.06, x + 0.06, yl, yh, zl - 0.05, zl + 0.07, M.white);
  }
  bx(-W - 0.2, -W - 0.08, yl, yh, D - 0.1, D + 0.02, M.white);
  const panel = (x, z, w, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    root.add(g);
    cur = g;
    const h = yh - yl - 0.2;
    add(new THREE.PlaneGeometry(w, h), M.lattice, 0, yl + 0.08 + h / 2, 0);
    for (const s of [-1, 1]) bx((s * w) / 2 - 0.035, (s * w) / 2 + 0.035, yl, yh, -0.04, 0.04, M.white);
    cur = root;
  };
  for (let i = 0; i < 5; i++) for (const s of [-0.8, 0.8]) panel(-22.35 + i * 5.43 + s, zl, 1.36);
  // upper two floors: dark frame around a glazed gallery
  const gx0 = -24.35,
    gx1 = 1.4,
    gy0 = F[2] + 0.55,
    gy1 = 15.65,
    zb = 11.9,
    ym = 12.55;
  bx(-W, XS, F[2], gy0, zb - 0.3, D + 0.12, M.dark);
  bx(-W, XS, gy1, TOP, zb - 0.3, D + 0.12, M.dark);
  bx(-W, gx0, gy0, gy1, zb - 0.3, D + 0.12, M.dark);
  bx(gx1, XS, gy0, gy1, zb - 0.3, D + 0.12, M.dark);
  bx(gx0, gx1, gy0, gy0 + 0.03, zb, D - 0.3, M.tile);
  bx(gx0, gx1, gy1 - 0.03, gy1, zb, D - 0.3, M.white);
  bx(gx0, gx1, ym - 0.2, ym + 0.2, zb, D - 0.55, M.white); // white balcony slab
  bx(gx0, gx1, ym + 0.2, ym + 0.75, D - 0.66, D - 0.58, M.white);
  for (const x of [-15.4, -11.6, -6.9, -2.2]) bx(x - 0.17, x + 0.17, gy0, gy1, D - 1.3, D - 0.96, M.white);
  facade(0, zb, 0, () => {
    // back wall of the gallery: white rooms to the left, dark glazing to the right
    bx(gx0, -15.8, gy0, ym, -0.2, 0, M.white);
    win(-15.8, gx1, gy0, ym, 10, 2, 0, { light: 0.1 });
    win(gx0, gx1, ym + 0.2, gy1, 14, 2, 0, { light: 0.14 });
    bx(-19.5, -18.4, gy0, gy0 + 2.1, 0, 0.05, M.grey);
    bx(-23.6, -20.6, gy0 + 0.8, gy0 + 1.9, 0, 0.05, M.dark);
    for (const y of [ym - 0.24, gy1 - 0.07])
      for (let x = -23; x < 1; x += 2.6) bx(x - 0.4, x + 0.4, y, y + 0.04, 1.2, 1.34, M.lamp);
  });
  add(
    new THREE.PlaneGeometry(gx1 - gx0, gy1 - gy0),
    M.clear,
    (gx0 + gx1) / 2,
    (gy0 + gy1) / 2,
    D - 0.1,
  ).userData.noShadow = true;
  for (let i = 1; i < 6; i++) {
    const x = gx0 + ((gx1 - gx0) * i) / 6;
    bx(x - 0.025, x + 0.025, gy0, gy1, D - 0.14, D - 0.06, M.white);
  }
  bx(gx0, gx1, ym - 0.03, ym + 0.03, D - 0.14, D - 0.06, M.white);

  // cream floating roof: thin outer edge, soffit rising outwards, top falling gently back
  const zr = -5,
    I = [
      [-W, TOP, D + 0.1],
      [4.3, TOP, D + 0.1],
      [4.3, TOP, zr],
      [-W, TOP, zr],
    ];
  const O = [
      [-28, 17.75, 19.4],
      [5.4, 17.15, 19.4],
      [5.4, 16.75, zr - 0.8],
      [-28, 17.3, zr - 0.8],
    ],
    T = O.map(p => [p[0], p[1] + 0.2, p[2]]);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(O[i], O[j], T[j], T[i], M.cream);
    quad(I[i], I[j], O[j], O[i], M.cream);
  }
  quad(T[0], T[1], T[2], T[3], M.cream);
  bx(XS, 4.3, 15.55, TOP + 0.02, ZE - 0.3, D + 0.1, M.dark); // dark return under the roof, over the east block

  // ================= east block, front =================
  const b1 = [XS + 0.3, 9.0],
    b2 = [9.7, 16.75],
    b3 = [17.4, 24.3];
  facade(0, ZE, 0, () => {
    const h = [];
    for (const b of [b1, b2, b3]) {
      h.push([...b, 7.0, 8.65, 6, 3, { light: 0.4 }]);
      h.push([...b, 9.75, 11.75, 6, 3, { light: 0.25 }]);
    }
    h.push(
      [...b1, 13.0, 14.95, 6, 3, { light: 0.3 }],
      [9.75, 16.85, 12.95, 15.15, 6, 3, { light: 0.3 }, 1],
      [17.15, 24.35, 12.95, 15.15, 6, 3, { light: 0.3 }, 1],
    );
    wall(XS, W, F[1] - 0.5, TOP, h, M.grey);
    wall(XU - 0.35, W, P, F[1] - 0.5, [[XU + 0.3, 24.4, P + 0.45, F[1] - 0.6, 8, 2, { light: 0.55, t: 0.11 }]], M.grey);
    // white frame round the upper right windows
    bx(9.1, 9.65, 12.7, 15.75, 0, 0.55, M.white);
    bx(24.45, 25.05, 12.7, 15.75, 0, 0.55, M.white);
    bx(9.65, 24.45, 15.25, 15.75, 0, 0.55, M.white);
    bx(16.88, 17.12, 12.95, 15.25, 0, 0.2, M.white);
    // projecting fascia with the lettering
    bx(8.7, 25.35, 11.55, 12.8, 0, 1.35, M.dark);
    for (const z of [1.37, 1.41, 1.45]) add(new THREE.PlaneGeometry(9.6, 1.2), M.sign, 17.5, 12.2, z);
    // level 1 planter band
    bx(XS, 25.4, 5.35, 6.6, 0, 2.0, M.dark);
    for (const x of [9.35, 17.05]) bx(x - 0.25, x + 0.25, P, 5.4, x > XU ? -0.1 : 1.0, x > XU ? 0.06 : 1.5, M.grey);
  });
  facade(0, 11.2, 0, () =>
    wall(XS, XU, P, F[1], [[XS + 0.5, XU - 0.6, P + 0.02, 5.2, 9, 2, { light: 0.12, t: 0.09 }, 1]], M.grey),
  );
  bx(XS, XU, 5.2, 5.4, 11.2, ZE, M.grey);
  bx(XS - 0.05, XS + 0.05, P, F[2], 10.8, D - 0.1, M.grey);
  bx(XU - 0.35, XU - 0.25, P, F[1] - 0.4, 10.8, ZE - 0.3, M.grey);
  // creepers and planting along the band
  for (let x = 2.6; x < 25.2; x += 0.5) {
    const dense = x < 14 ? 1 : 0.42;
    if (R() > dense) continue;
    const h = (x < 14 ? 1.7 : 2.3) + R() * 1.1;
    card(x, 6.72 - h / 2, ZE + 2.05 + R() * 0.1, 1.15, h, 0, (R() - 0.5) * 0.3, 1);
  }
  for (let x = 2.7; x < 25; x += 0.85)
    if (x < 14 || R() < 0.55) shrub(x, 6.45, ZE + 1.3 + R() * 0.4, 0.5, 0.7 + R() * 0.45);
  for (let i = 0; i < 3; i++) card(25.47, 5.5, ZE + 0.5 + i * 0.55, 1, 2.3, 0, Math.PI / 2, 1);

  // ================= other sides =================
  const rows = [
    [P + 0.9, 5.1],
    [6.85, 8.65],
    [10.15, 11.95],
    [13.4, 15.0],
  ];
  const slabs = (a, b) => {
    for (const y of F.slice(1)) bx(a, b, y - 0.14, y + 0.14, 0, 0.12, M.white);
  };
  facade(-W, 0, -Math.PI / 2, () => {
    // west: local x = world +z
    const h = [],
      bays = [
        [-14.6, -9],
        [-8.2, -2.6],
        [-1.8, 3.8],
        [4.6, 10.2],
      ];
    for (const [y0, y1] of rows) for (const b of bays) h.push([...b, y0, y1, 4, 2, { light: 0.3 }]);
    wall(-D, zb - 0.3, P, TOP, h, M.grey);
    slabs(-D, zb - 0.3);
    for (const x of [-8.6, -2.2, 4.2]) bx(x - 0.2, x + 0.2, P, TOP - 0.4, 0, 0.18, M.grey);
    wall(zb - 0.3, D - 0.1, F[1], F[2], [[zb + 0.3, D - 0.7, 6.95, 8.95, 2, 3]], M.grey);
    for (let x = -13; x < 11; x += 4.8) bx(x, x + 1.6, 1.3, 1.9, -0.02, 0.03, M.mull);
  });
  facade(W, 0, Math.PI / 2, () => {
    // east: local x = world -z
    const h = [],
      bays = [
        [-11.8, -5.6],
        [-4.8, 1.4],
        [2.2, 8.4],
        [9.2, 14.8],
      ];
    for (const [y0, y1] of rows) for (const b of bays) h.push([...b, y0, y1, 4, 2, { light: 0.3 }]);
    wall(-ZE, D, P, TOP, h, M.grey);
    slabs(-ZE + 0.05, D);
  });
  facade(0, -D, Math.PI, () => {
    // north: local x = world -x
    const h = [],
      bays = [];
    for (let i = 0; i < 7; i++) bays.push([-24.4 + i * 7.02, -24.4 + i * 7.02 + 6.3]);
    rows.forEach(([y0, y1], r) =>
      bays.forEach((b, i) => {
        if (i !== 4) h.push([...b, y0, y1, 5, 2, { light: 0.3 }]);
      }),
    );
    h.push([4.3, 9.3, P + 0.6, 15, 4, 11, { light: 0.15 }]); // stair core glazing
    wall(-W, W, P, TOP, h, M.grey);
    slabs(-W, 3.7);
    slabs(9.9, W);
    bx(3.7, 4.2, 0, TOP + 0.5, 0, 0.5, M.dark);
    bx(9.4, 9.9, 0, TOP + 0.5, 0, 0.5, M.dark);
    bx(4.2, 9.4, 15.2, TOP + 0.5, 0, 0.5, M.dark);
    for (const b of bays) bx(b[1] + 0.16, b[1] + 0.56, P, TOP - 0.4, 0, 0.16, M.grey);
    // sunshade blades over the windows
    for (const y of [8.75, 12.05, 15.1])
      for (const [a, b] of [
        [-24.6, 3.6],
        [10, 24.6],
      ])
        bx(a, b, y, y + 0.08, 0, 0.75, M.white);
    // rear entrance at car park level, louvres beside it
    win(4.6, 9, 0.05, 2.35, 4, 1, 0.02, { light: 0, t: 0.09 });
    bx(3.7, 9.9, 2.5, 2.72, 0, 2.2, M.white);
    for (const x of [3.95, 9.65]) bx(x - 0.12, x + 0.12, 0, 2.5, 1.85, 2.09, M.grey);
    for (const x of [-9, -5, -1, 12, 16, 20])
      for (let j = 0; j < 6; j++) bx(x, x + 2.6, 1.1 + j * 0.18, 1.2 + j * 0.18, 0, 0.06, M.mull);
  });

  // ================= roof =================
  const yr = 15.6;
  bx(-W + 0.3, XS, yr - 0.2, yr, -D + 0.3, zb - 0.32, M.tile);
  bx(XS, W - 0.3, yr - 0.2, yr, -D + 0.3, ZE - 0.3, M.tile);
  for (const [a, b, c, d] of [
    [-W - 0.05, W + 0.05, -D - 0.05, -D + 0.35],
    [XS, W + 0.05, ZE - 0.35, ZE + 0.05],
    [W - 0.35, W + 0.05, -D, ZE],
    [-W - 0.05, -W + 0.35, -D, ZE],
  ])
    bx(a, b, TOP, TOP + 0.12, c, d, M.white); // coping
  bx(-W + 0.3, W - 0.3, yr, TOP, -D + 0.3, -D + 0.36, M.grey);
  bx(W - 0.36, W - 0.3, yr, TOP, -D + 0.3, ZE - 0.3, M.grey);
  bx(XS, W - 0.3, yr, TOP, ZE - 0.36, ZE - 0.3, M.grey);
  bx(-W + 0.3, -W + 0.36, yr, TOP, -D + 0.3, ZE - 0.3, M.grey);
  // star skylight: glazed pyramid on a kerb
  const sky = (x, z, r, h) => {
    bx(x - r, x + r, yr, yr + 0.4, z - r, z + r, M.white);
    const c = [
      [-1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ];
    for (let i = 0; i < 4; i++) {
      const a = c[i],
        b = c[(i + 1) % 4],
        g = quad(
          [x + a[0] * r, yr + 0.4, z + a[1] * r],
          [x + b[0] * r, yr + 0.4, z + b[1] * r],
          [x, yr + 0.4 + h, z],
          [x, yr + 0.4 + h, z],
          M.glass,
        );
      const cc = new Float32Array(18);
      col.setHex(i % 2 ? 0x6f8794 : 0x8ea4ad);
      for (let q = 0; q < 6; q++) col.toArray(cc, q * 3);
      g.geometry.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      const e = add(
        new THREE.CylinderGeometry(0.06, 0.06, Math.hypot(r, r, h), 4),
        M.white,
        x + (a[0] * r) / 2,
        yr + 0.4 + h / 2,
        z + (a[1] * r) / 2,
      );
      e.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-a[0] * r, h, -a[1] * r).normalize(),
      );
    }
  };
  sky(3, -10.4, 2.7, 1.2);
  for (let i = 0; i < 7; i++) {
    bx(7.2 + i * 1.25, 8.1 + i * 1.25, yr, yr + 0.35, -1.5, 3.5, M.white);
    facade(7.65 + i * 1.25, 3.4, 0, () => {
      const g = bx(-0.38, 0.38, yr + 0.36, yr + 0.37, -4.8, 0, M.mull);
      g.castShadow = false;
    });
  } // strip rooflights
  for (const [x, z] of [
    [11, -12.6],
    [13.4, -12.6],
    [15.8, -12.6],
    [18.2, -12.6],
    [18.2, -9.8],
    [15.8, -9.8],
  ]) {
    // condensers
    bx(x - 0.8, x + 0.8, yr + 0.15, yr + 1.35, z - 0.5, z + 0.5, M.white);
    bx(x - 0.7, x + 0.7, yr, yr + 0.15, z - 0.4, z + 0.4, M.mull);
    for (const s of [-0.38, 0.38]) add(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 14), M.mull, x + s, yr + 1.37, z);
  }
  bx(20.4, 24, yr, yr + 2.3, -14.6, -10.6, M.grey);
  bx(20.2, 24.2, yr + 2.3, yr + 2.5, -14.8, -10.4, M.white);
  bx(21.4, 22.4, yr, yr + 2, -10.6, -10.55, M.mull);
  bx(9.8, 19, yr + 0.05, yr + 0.2, -14.2, -14, M.white);
  bx(-20, -4, yr + 0.05, yr + 0.2, -13.9, -13.7, M.white);
  for (const x of [-21, -18.6]) add(new THREE.CylinderGeometry(0.85, 0.85, 1.7, 18), M.white, x, yr + 0.95, -9.5);
  for (const [x, z, w, d] of [
    [-12, -10, 4, 2.6],
    [-7.6, -8.6, 2.2, 3.4],
    [20.5, 4, 2.6, 3],
    [22, 7.5, 1.6, 2],
  ])
    bx(x, x + w, yr, yr + 0.03, z, z + d, M.cream); // repaired patches

  place(root, S);
  const group = bake(root);
  group.name = 'ic';

  const cs = Math.cos(S.rot),
    sn = Math.sin(S.rot),
    ob = (x0, x1, z0, z1) => {
      const x = (x0 + x1) / 2,
        z = (z0 + z1) / 2;
      return {
        type: 'obb',
        x: S.at[0] + x * cs + z * sn,
        z: -S.at[1] - x * sn + z * cs,
        hw: (x1 - x0) / 2,
        hd: (z1 - z0) / 2,
        rot: S.rot,
      };
    };
  return { group, colliders: [ob(-W, W, -D, ZE), ob(-W, XU, ZE, D + 5), ob(-9.9, -3.7, -D - 2.1, -D)] };
}
