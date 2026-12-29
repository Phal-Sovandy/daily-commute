// Road section 1: Chroy Changvar roundabout and National Road 6 from north -7088 to -5900.
// Ring garden hardscape, the closed bridge approach, hotel, market hall, mart, development gate, -6100 junction and the shop rows between.
// Planting (palms, shrubs, lawns, street trees) belongs to planting.js.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { street } from './roadside.js';
import { canvas } from '../../core/kit.js';
import { weather } from '../../render/detail.js';

const TAU = Math.PI * 2,
  D2R = Math.PI / 180,
  END = -5900;
const cut = (pts, n) => {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      q = pts[i + 1];
    if (p[1] <= n) out.push(p);
    if (q && (p[1] - n) * (q[1] - n) < 0) {
      const t = (n - p[1]) / (q[1] - p[1]);
      out.push([p[0] + (q[0] - p[0]) * t, n]);
    }
  }
  return out;
};
const NB1 = cut(L.NB_S, END),
  SB1 = cut(L.SB_S, END);

// ------------------------------------------------------------------ textures
const K = "'Kantumruy Pro'",
  MO = "'Moul'";
function rep(w, h, draw, srgb = true) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const speck = (g, W, H, R, n, a) => {
  for (let i = 0; i < n; i++) {
    const v = R() < 0.5 ? 20 : 245;
    g.fillStyle = `rgba(${v},${v},${v},${a * R()})`;
    g.fillRect(R() * W, R() * H, 1 + R() * 2.5, 1 + R() * 2.5);
  }
};
function brickTex(R) {
  // 2 m x 2 m of interlocking grey pavers
  return rep(512, 512, (g, W) => {
    g.fillStyle = '#6f6d69';
    g.fillRect(0, 0, W, W);
    const bw = 64,
      bh = 32;
    for (let r = 0; r < 16; r++)
      for (let c = -1; c < 8; c++) {
        const x = c * bw + (r & 1) * 32,
          y = r * bh,
          v = (158 + R() * 44) | 0;
        for (const X of c === 7 && r & 1 ? [x, x - W] : [x]) {
          g.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
          g.fillRect(X + 2, y + 2, bw - 4, bh - 4);
          g.fillStyle = 'rgba(255,255,255,.12)';
          g.fillRect(X + 2, y + 2, bw - 4, 3);
          g.fillStyle = 'rgba(0,0,0,.16)';
          g.fillRect(X + 2, y + bh - 5, bw - 4, 3);
        }
      }
    speck(g, W, W, R, 5000, 0.2);
  });
}
function slabTex(R) {
  // 2 m x 2 m of pale 50 cm slabs
  return rep(512, 512, (g, W) => {
    g.fillStyle = '#8d877b';
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = (196 + R() * 26) | 0;
        g.fillStyle = `rgb(${v},${v - 6},${v - 18})`;
        g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
        g.fillStyle = 'rgba(0,0,0,.06)';
        g.beginPath();
        g.ellipse(i * 128 + 30 + R() * 60, j * 128 + 30 + R() * 60, 20 + R() * 20, 14 + R() * 20, R() * 3, 0, 7);
        g.fill();
      }
    speck(g, W, W, R, 7000, 0.16);
  });
}
function lotTex(R) {
  // 6 m x 6 m of worn concrete with joints, stains and hairline cracks
  return rep(1024, 1024, (g, W) => {
    g.fillStyle = '#d6d3cb';
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 70; i++) {
      const x = R() * W,
        y = R() * W,
        r = 30 + R() * 130,
        d = R() < 0.6;
      for (const ox of [0, -W, W])
        for (const oy of [0, -W, W]) {
          if (x + ox < -r || x + ox > W + r || y + oy < -r || y + oy > W + r) continue;
          const q = g.createRadialGradient(x + ox, y + oy, 1, x + ox, y + oy, r);
          q.addColorStop(0, d ? 'rgba(90,82,70,.13)' : 'rgba(255,255,250,.16)');
          q.addColorStop(1, 'rgba(128,120,110,0)');
          g.fillStyle = q;
          g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
    }
    speck(g, W, W, R, 26000, 0.16);
    g.strokeStyle = 'rgba(70,64,56,.4)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      let x = 80 + R() * (W - 160),
        y = 80 + R() * (W - 160),
        t = R() * 6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 14; k++) {
        t += (R() - 0.5) * 1.1;
        x = Math.max(4, Math.min(W - 4, x + Math.cos(t) * 16));
        y = Math.max(4, Math.min(W - 4, y + Math.sin(t) * 16));
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(70,64,56,.42)';
    for (const q of [0, W / 2]) {
      g.fillRect(q, 0, 4, W);
      g.fillRect(0, q, W, 4);
    }
  });
}
function lawnTex(R) {
  return rep(512, 512, (g, W) => {
    g.fillStyle = '#8fa35a';
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = ['rgba(60,90,35,.35)', 'rgba(170,190,110,.35)', 'rgba(110,140,60,.4)', 'rgba(185,170,110,.25)'][
        (R() * 4) | 0
      ];
      g.fillRect(R() * W, R() * W, 1 + R() * 1.5, 2 + R() * 5);
    }
  });
}
function asphTex(R) {
  return rep(512, 512, (g, W) => {
    g.fillStyle = '#535356';
    g.fillRect(0, 0, W, W);
    for (let i = 0; i < 16000; i++) {
      const v = (55 + R() * 70) | 0;
      g.fillStyle = `rgba(${v},${v},${v + 2},.5)`;
      g.fillRect(R() * W, R() * W, 1.4, 1.4);
    }
  });
}
// Tower fronts: 4 bays x 4 floors (14.4 m x 13.2 m) in 1024 px
function towerTex(R, kind) {
  const S = 1024,
    c = canvas(S, S, () => {}),
    r = canvas(S / 2, S / 2, () => {}),
    g = c.getContext('2d'),
    o = r.getContext('2d');
  o.scale(0.5, 0.5);
  o.fillStyle = 'rgb(255,215,0)';
  o.fillRect(0, 0, S, S);
  const f = (col, x, y, w, h) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  const glass = (x, y, w, h) => {
    const q = g.createLinearGradient(x, y, x + w * 0.4, y + h),
      k = R();
    q.addColorStop(0, k < 0.3 ? '#8aa3b2' : '#6a8799');
    q.addColorStop(0.5, '#2c4352');
    q.addColorStop(1, '#1a2730');
    g.fillStyle = q;
    g.fillRect(x, y, w, h);
    if (k > 0.5) f(`rgba(236,228,208,${0.35 + R() * 0.4})`, x, y, w * (0.2 + R() * 0.35), h);
    if (k > 0.9) f('rgba(255,214,140,.5)', x, y, w, h * 0.4);
    o.fillStyle = 'rgb(255,38,150)';
    o.fillRect(x, y, w, h);
  };
  if (kind === 'hotel') {
    f('#eeebe4', 0, 0, S, S);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 256,
          y = j * 256;
        f('#d9d5cb', x, y + 236, 256, 20);
        f('rgba(0,0,0,.25)', x, y, 256, 7);
        f('#b9b4a8', x + 22, y + 34, 212, 206);
        glass(x + 28, y + 40, 100, 196);
        glass(x + 132, y + 40, 96, 196);
        f('#d5d8d9', x + 76, y + 40, 4, 196);
        f('#d5d8d9', x + 178, y + 40, 4, 196);
        f('#d5d8d9', x + 28, y + 88, 200, 4);
        f('rgba(0,0,0,.3)', x + 28, y + 40, 200, 12);
      }
  }
  if (kind === 'apt') {
    f('#e9e5da', 0, 0, S, S);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 256,
          y = j * 256;
        f('rgba(90,80,65,.18)', x, y + 248, 256, 8);
        if (i % 2) {
          f('#8f8a7f', x + 24, y + 20, 208, 224);
          glass(x + 40, y + 40, 80, 200);
          glass(x + 128, y + 40, 90, 200);
          f('#e6e2d7', x + 24, y + 170, 208, 74);
          f('rgba(0,0,0,.2)', x + 24, y + 170, 208, 5);
          for (let k = 0; k < 13; k++) f('rgba(60,55,48,.35)', x + 30 + k * 16, y + 180, 5, 56);
        } else {
          f('#cfcabc', x + 48, y + 56, 128, 128);
          glass(x + 54, y + 62, 116, 116);
          f('#e4e6e6', x + 110, y + 62, 5, 116);
          f('#d8d3c6', x + 42, y + 184, 142, 9);
          f('#c9cdcd', x + 194, y + 120, 40, 28);
          f('#6b7072', x + 200, y + 125, 18, 18);
          f('#aba697', x + 190, y + 148, 48, 5);
        }
      }
  }
  if (kind === 'conc') {
    f('#8f8b82', 0, 0, S, S);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const x = i * 256,
          y = j * 256,
          k = R(),
          q = g.createLinearGradient(0, y, 0, y + 226);
        q.addColorStop(0, '#23211e');
        q.addColorStop(0.7, '#4a463f');
        q.addColorStop(1, '#6b665b');
        g.fillStyle = q;
        g.fillRect(x + 20, y + 8, 216, 218);
        if (k < 0.3) {
          f('#a9644a', x + 20, y + 8, 216, 218);
          for (let b = 0; b < 218; b += 10) f('rgba(230,215,195,.45)', x + 20, y + 8 + b, 216, 1.6);
          f('#201e1b', x + 70, y + 60, 90, 100);
        } else if (k < 0.7) for (let p = 0; p < 7; p++) f('#7d5e3c', x + 34 + p * 29, y + 10, 4, 214);
        else if (k < 0.82) f('#3b8f6d', x + 20, y + 8, 216, 218);
        f('#a9a599', x, y + 226, 256, 24);
        f('rgba(0,0,0,.3)', x, y + 250, 256, 6);
        f('#9b978d', x, y, 20, 250);
        f('#7e7a72', x + 236, y, 20, 250);
      }
  }
  if (kind === 'net') {
    f('#2f6d56', 0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      const x = R() * S,
        w = 6 + R() * 40;
      f(R() < 0.5 ? 'rgba(10,45,32,.13)' : 'rgba(130,205,170,.1)', x, 0, w, S);
    }
    for (let j = 0; j < 4; j++) {
      f('rgba(12,38,28,.45)', 0, j * 256 + 200, S, 40);
      f('rgba(180,220,200,.25)', 0, j * 256 + 240, S, 6);
      f('rgba(6,30,20,.35)', 0, j * 256 + 90, S, 4);
    }
    for (let i = 0; i < 9; i++) f('rgba(8,34,24,.4)', i * 114, 0, 5, S);
    for (let i = 0; i < 9; i++) {
      const x = R() * S,
        y = R() * S;
      f('rgba(205,198,184,.55)', x, y, 30 + R() * 50, 20 + R() * 30);
    }
    for (let i = 0; i < S; i += 5) f('rgba(0,30,18,.14)', 0, i, S, 1.5);
  }
  const st = g => {
    for (let i = 0; i < 60; i++) {
      const x = R() * S,
        h = 100 + R() * 500,
        y = R() * S;
      const q = g.createLinearGradient(0, y, 0, y + h);
      q.addColorStop(0, 'rgba(70,62,50,.14)');
      q.addColorStop(1, 'rgba(70,62,50,0)');
      g.fillStyle = q;
      g.fillRect(x, y, 3 + R() * 14, h);
    }
  };
  st(g);
  const T = (cv, s) => {
    const t = new THREE.CanvasTexture(cv);
    if (s) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  return { map: T(c, true), orm: T(r, false) };
}
function signs1(R) {
  const S = 2048,
    uv = {};
  let x = 0,
    y = 0,
    sh = 0;
  const cv = canvas(S, S, () => {}),
    g = cv.getContext('2d');
  const T = (s, cx, cy, size, color, W, font = K, w = 700) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.font = `${w} ${size}px ${font}, sans-serif`;
    const m = g.measureText(s).width;
    if (m > W) g.font = `${w} ${(size * W) / m}px ${font}, sans-serif`;
    g.fillText(s, cx, cy);
  };
  const reg = (name, w, h, fn) => {
    if (x + w > S) {
      x = 0;
      y += sh;
      sh = 0;
    }
    if (y + h > S) console.warn('seg1 sign atlas full', name);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    fn(w, h);
    g.restore();
    uv[name] = [(x + 1.5) / S, 1 - (y + h - 1.5) / S, (x + w - 1.5) / S, 1 - (y + 1.5) / S];
    x += w;
    sh = Math.max(sh, h);
  };
  const bg = (c, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
    },
    gr = (w, h, ...c) => {
      const q = g.createLinearGradient(0, 0, w * 0.3, h);
      c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k));
      g.fillStyle = q;
      g.fillRect(0, 0, w, h);
    };
  const disc = (X, Y, r, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(X, Y, r, 0, TAU);
    g.fill();
  };
  const tyre = (X, Y, r) => {
    disc(X, Y, r, '#1b1c1e');
    disc(X, Y, r * 0.62, '#b9bec1');
    disc(X, Y, r * 0.2, '#3a3d40');
    g.strokeStyle = '#3a3d40';
    g.lineWidth = r * 0.12;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      g.beginPath();
      g.moveTo(X, Y);
      g.lineTo(X + Math.cos(a) * r * 0.6, Y + Math.sin(a) * r * 0.6);
      g.stroke();
    }
  };
  const bottle = (X, Y, h, c) => {
    g.fillStyle = c;
    g.fillRect(X, Y - h * 0.7, h * 0.34, h * 0.7);
    g.fillRect(X + h * 0.1, Y - h, h * 0.14, h * 0.32);
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.fillRect(X, Y - h * 0.48, h * 0.34, h * 0.22);
  };
  // row 1
  reg('mart', 1024, 96, (w, h) => {
    gr(w, h, '#b01b7c', '#6d1f8f');
    g.fillStyle = '#f6c21c';
    g.fillRect(0, h - 9, w, 9);
    disc(56, 44, 30, '#fff');
    T('ច', 56, 46, 36, '#b01b7c', 50);
    T('ផ្សារទំនើប ចន្ទរះ', 330, 44, 52, '#fff', 440, MO, 400);
    T('CHAN REAS  MART', 790, 46, 52, '#fff', 400);
  });
  reg('mart2', 512, 96, (w, h) => {
    gr(w, h, '#6d1f8f', '#b01b7c');
    g.fillStyle = '#f6c21c';
    g.fillRect(0, h - 9, w, 9);
    T('ម្ហូបអាហារ  •  ភេសជ្ជៈ  •  ផ្លែឈើ', w / 2, 44, 38, '#fff', 480);
  });
  reg('cafe', 512, 96, (w, h) => {
    bg('#1d2723', w, h);
    T('កាហ្វេ សួនត្នោត', 160, 48, 40, '#f1dcae', 270, MO, 400);
    T('PALM GARDEN COFFEE', 400, 50, 26, '#fff', 200);
  });
  // row 2
  reg('gate', 768, 192, (w, h) => {
    gr(w, h, '#a7a59f', '#96948e');
    speck(g, w, h, R, 5000, 0.16);
    for (let i = 0; i <= 4; i++) {
      g.fillStyle = 'rgba(40,38,34,.35)';
      g.fillRect((i * w) / 4 - 1, 0, 2, h);
    }
    g.fillStyle = 'rgba(40,38,34,.35)';
    g.fillRect(0, h / 2 - 1, w, 2);
    T('ទីក្រុងបឹងបៃតង', w / 2, 66, 62, '#2a2926', 600, MO, 400);
    T('GREEN  LAKE  CITY', w / 2, 142, 44, '#2a2926', 560);
  });
  reg('market', 768, 96, (w, h) => {
    bg('#23466e', w, h);
    T('ផ្សារជ្រោយចង្វារ', 230, 48, 50, '#ffe28a', 400, MO, 400);
    T('CHROY CHANGVAR MARKET', 590, 50, 34, '#fff', 330);
  });
  reg('closed', 512, 96, (w, h) => {
    bg('#fff', w, h);
    g.fillStyle = '#c8201f';
    g.fillRect(0, 0, w, 12);
    g.fillRect(0, h - 12, w, 12);
    T('ផ្លូវបិទ', 130, 48, 46, '#c8201f', 220);
    T('ROAD CLOSED', 360, 50, 40, '#1c1c1c', 270);
  });
  // row 3: tall things, 384 high
  reg('totem', 128, 384, (w, h) => {
    gr(w, h, '#7c1420', '#5a0d16');
    T('ច', 64, 62, 64, '#f3d9a2', 90, MO, 400);
    g.fillStyle = '#f3d9a2';
    g.fillRect(18, 108, 92, 3);
    g.save();
    g.translate(64, 246);
    g.rotate(-Math.PI / 2);
    T('ចង្វារ ស្គែរ', 0, -20, 38, '#fff', 250);
    T('CHANGVAR SQUARE', 0, 24, 26, '#f3d9a2', 250);
    g.restore();
  });
  const lb = (n, a, b, t1, t2, t3) =>
    reg(n, 128, 384, (w, h) => {
      gr(w, h, a, b);
      T(t1, 64, 70, 40, '#fff', 112, MO, 400);
      disc(64, 170, 42, 'rgba(255,255,255,.92)');
      T(t2, 64, 172, 40, b, 70);
      T(t3, 64, 262, 30, '#ffe28a', 112);
      g.fillStyle = '#ffe28a';
      g.fillRect(20, 300, 88, 4);
      T('NR 6', 64, 336, 34, '#fff', 100);
    });
  lb('ban0', '#d2202c', '#a01019', 'សួស្តី', 'ភព', 'WELCOME');
  lb('ban1', '#d2202c', '#8f0f18', 'ភ្នំពេញ', '★', 'PHNOM PENH');
  reg('tall0', 256, 384, (w, h) => {
    gr(w, h, '#f6a31c', '#d43c18');
    disc(128, 176, 84, '#ffe9b8');
    bottle(104, 246, 140, '#8a1f12');
    T('ភេសជ្ជៈត្នោត', 128, 48, 40, '#fff', 230, MO, 400);
    T('PALM JUICE', 128, 300, 38, '#fff', 220);
    T('ត្រជាក់ ស្រស់', 128, 346, 28, '#fff', 220);
  });
  reg('tall1', 256, 384, (w, h) => {
    gr(w, h, '#0c5a43', '#0a7a58');
    T('សណ្ឋាគារ', 128, 56, 44, '#fff', 230, MO, 400);
    T('មាត់ទន្លេ', 128, 116, 44, '#ffe28a', 230, MO, 400);
    g.fillStyle = '#cfe9dd';
    for (let i = 0; i < 5; i++) g.fillRect(40 + i * 38, 260 - i * 18, 26, 60 + i * 18);
    T('RIVERSIDE SUITES', 128, 350, 26, '#fff', 230);
  });
  reg('tall2', 256, 384, (w, h) => {
    gr(w, h, '#1f2d58', '#0f1732');
    disc(180, 90, 40, '#f8e5a8');
    g.fillStyle = '#2c3f74';
    for (let i = 0; i < 8; i++) g.fillRect(i * 34, 210 - ((i * 47) % 70), 28, 200);
    T('ផ្សាររាត្រី', 128, 180, 46, '#ffd25a', 230, MO, 400);
    T('NIGHT MARKET', 128, 300, 32, '#fff', 230);
    T('17:00 - 23:00', 128, 344, 26, '#ffd25a', 220);
  });
  reg('red', 512, 160, (w, h) => {
    gr(w, h, '#c91f22', '#9d1216');
    g.strokeStyle = '#f7cf62';
    g.lineWidth = 6;
    g.strokeRect(9, 9, w - 18, h - 18);
    T('ភោជនីយដ្ឋាន ទន្លេមាស', w / 2, 62, 48, '#ffe08a', 460, MO, 400);
    T('TONLE MEAS RESTAURANT', w / 2, 122, 30, '#fff', 440);
  });
  reg('ev', 384, 192, (w, h) => {
    gr(w, h, '#0f8f5f', '#0a6d4b');
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(70, 22);
    g.lineTo(34, 104);
    g.lineTo(62, 104);
    g.lineTo(46, 170);
    g.lineTo(104, 78);
    g.lineTo(72, 78);
    g.lineTo(92, 22);
    g.fill();
    T('ស្ថានីយសាកអគ្គិសនី', 244, 66, 38, '#fff', 250);
    T('EV CHARGING', 244, 130, 38, '#d5ffe9', 250);
  });
  // row: wide billboards
  y += sh;
  x = 0;
  sh = 0;
  reg('bbA', 640, 256, (w, h) => {
    gr(w, h, '#191512', '#3a2a17');
    g.fillStyle = '#c9a04a';
    for (let i = 0; i < 7; i++)
      g.fillRect(36 + i * 34, 210 - [70, 110, 150, 178, 140, 100, 60][i], 26, [70, 110, 150, 178, 140, 100, 60][i]);
    g.fillStyle = 'rgba(255,220,140,.8)';
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 9; j++) if (R() < 0.5) g.fillRect(41 + i * 34 + (j % 2) * 9, 200 - j * 14, 5, 7);
    g.fillStyle = '#c9a04a';
    g.fillRect(0, 214, w, 5);
    T('បុរី បឹងបៃតង', 450, 84, 60, '#f1d389', 330, MO, 400);
    T('LAKESIDE HOMES', 450, 150, 40, '#fff', 320);
    T('023 000 017', 450, 196, 30, '#f1d389', 280);
  });
  reg('bbB', 640, 256, (w, h) => {
    gr(w, h, '#1470c4', '#63c1ee');
    disc(120, 250, 130, 'rgba(255,255,255,.3)');
    for (let i = 0; i < 4; i++)
      bottle(48 + i * 52, 226, 150 - (i % 2) * 22, ['#0b4a80', '#2f9b57', '#e2572b', '#7c2f8f'][i]);
    T('ទឹកផ្លែឈើ ស្រស់ៗ', 448, 92, 56, '#fff', 340, MO, 400);
    T('FRESH EVERY MORNING', 448, 164, 34, '#fff7b8', 340);
  });
  reg('bbC', 640, 256, (w, h) => {
    gr(w, h, '#f7f4ea', '#e7dcc0');
    g.fillStyle = '#b5402b';
    g.fillRect(0, 0, 22, h);
    tyre(150, 132, 92);
    T('កង់ឡាន ប្រេងម៉ាស៊ីន', 440, 84, 52, '#1c1c1c', 360, MO, 400);
    T('TYRES · OIL · BATTERY', 440, 150, 38, '#b5402b', 360);
    T('បើករាល់ថ្ងៃ', 440, 204, 30, '#444', 300);
  });
  // direction boards
  const arrow = (cx, cy, s, rot) => {
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    g.scale(s, s);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 0.2;
    g.beginPath();
    g.moveTo(0, 0.55);
    g.lineTo(0, -0.15);
    g.stroke();
    g.beginPath();
    g.moveTo(-0.34, -0.08);
    g.lineTo(0.34, -0.08);
    g.lineTo(0, -0.58);
    g.fill();
    g.restore();
  };
  y += sh;
  x = 0;
  sh = 0;
  const blue = (w, h) => {
    bg('#fff', w, h);
    g.fillStyle = '#1455a4';
    g.fillRect(6, 6, w - 12, h - 12);
  };
  reg('dirN', 512, 256, (w, h) => {
    blue(w, h);
    arrow(70, 128, 130, 0);
    T('ព្រែកលៀប', 230, 56, 44, '#fff', 230);
    T('Prek Leap', 230, 104, 34, '#fff', 230);
    T('5 km', 440, 80, 40, '#fff', 110);
    g.fillStyle = '#fff';
    g.fillRect(124, 130, 366, 3);
    T('សៀមរាប', 230, 172, 44, '#fff', 230);
    T('Siem Reap', 230, 220, 34, '#fff', 230);
    T('NR 6', 440, 196, 40, '#ffd84a', 110);
  });
  reg('dirR', 512, 256, (w, h) => {
    blue(w, h);
    g.strokeStyle = '#fff';
    g.lineWidth = 15;
    g.beginPath();
    g.arc(256, 142, 46, 0, TAU);
    g.stroke();
    arrow(256, 56, 84, 0);
    arrow(352, 142, 84, Math.PI / 2);
    arrow(160, 142, 84, -Math.PI / 2);
    T('ជ្រោយចង្វារ', 104, 206, 34, '#fff', 180);
    T('ភ្នំពេញ', 420, 60, 40, '#fff', 150);
    T('Phnom Penh', 420, 100, 26, '#fff', 160);
    T('Chroy Changvar', 410, 214, 26, '#fff', 180);
  });
  reg('keep', 128, 128, w => {
    bg('#0f4fa0', w, w);
    disc(64, 64, 63, '#fff');
    disc(64, 64, 57, '#0f4fa0');
    arrow(64, 64, 86, 2.3);
  });
  reg('cross', 128, 128, w => {
    bg('#0f4fa0', w, w);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(64, 14);
    g.lineTo(116, 112);
    g.lineTo(12, 112);
    g.fill();
    g.strokeStyle = g.fillStyle = '#111';
    g.lineWidth = 7;
    disc(66, 44, 7, '#111');
    g.beginPath();
    g.moveTo(65, 52);
    g.lineTo(62, 76);
    g.lineTo(50, 100);
    g.moveTo(62, 76);
    g.lineTo(76, 98);
    g.moveTo(50, 70);
    g.lineTo(64, 58);
    g.lineTo(78, 70);
    g.stroke();
  });
  reg('chev', 256, 128, (w, h) => {
    bg('#c8201f', w, h);
    g.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      const X = 20 + i * 78;
      g.beginPath();
      g.moveTo(X + 40, 10);
      g.lineTo(X + 74, 10);
      g.lineTo(X + 34, 64);
      g.lineTo(X + 74, 118);
      g.lineTo(X + 40, 118);
      g.lineTo(X, 64);
      g.fill();
    }
  });
  reg('flag', 192, 128, (w, h) => {
    bg('#032ea1', w, h);
    g.fillStyle = '#e00025';
    g.fillRect(0, 32, w, 64);
    g.fillStyle = '#fff';
    g.fillRect(62, 82, 68, 8);
    g.fillRect(70, 72, 52, 10);
    for (const [X, H] of [
      [74, 14],
      [92, 24],
      [110, 14],
    ]) {
      g.fillRect(X, 72 - H * 0.6, 8, H * 0.6);
      g.beginPath();
      g.moveTo(X - 1, 72 - H * 0.55);
      g.lineTo(X + 4, 72 - H * 1.3);
      g.lineTo(X + 9, 72 - H * 0.55);
      g.fill();
    }
  });
  reg('lim', 128, 128, w => {
    bg('#d9d9d6', w, w);
    disc(64, 64, 62, '#c8201f');
    disc(64, 64, 46, '#fff');
    T('60', 64, 68, 54, '#111', 80);
  });
  // printed shed banners
  y += sh;
  x = 0;
  sh = 0;
  const bn = [
    ['ជួសជុលរថយន្ត', 'AUTO SERVICE', '#eaf2f8', '#14508c', '#c8201f'],
    ['កង់ ស៊ុម អាគុយ', 'TYRE · RIM · BATTERY', '#fdf6d8', '#b3261e', '#1b1b1b'],
    ['ប្រេងម៉ាស៊ីន ហ្វីល', 'OIL & FILTERS', '#0f4c81', '#ffffff', '#f6c21c'],
    ['លាងឡាន ប៉ូលា', 'WASH & POLISH', '#dff3f5', '#0a7c8c', '#e2572b'],
    ['គ្រឿងបន្លាស់', 'SPARE PARTS', '#d23a20', '#ffffff', '#ffe28a'],
    ['ម៉ាស៊ីនត្រជាក់ឡាន', 'CAR AIR-CON', '#f4f4f1', '#1d6b38', '#1d6b38'],
  ];
  bn.forEach(([k, e, b, c, d], i) =>
    reg('bn' + i, 680, 96, (w, h) => {
      bg(b, w, h);
      g.fillStyle = d;
      g.globalAlpha = 0.16;
      g.beginPath();
      g.moveTo(w * 0.68, 0);
      g.lineTo(w, 0);
      g.lineTo(w, h);
      g.lineTo(w * 0.56, h);
      g.fill();
      g.globalAlpha = 1;
      if (i % 2 === 0) {
        tyre(60, 48, 38);
        bottle(590, 88, 78, d);
        bottle(626, 88, 66, c);
      } else {
        for (let q = 0; q < 3; q++) bottle(24 + q * 32, 88, 74 - q * 8, [d, c, '#777'][q]);
        tyre(626, 48, 38);
      }
      T(k, 270, 48, 50, c, 290, i % 2 ? K : MO, i % 2 ? 700 : 400);
      T(e, 500, 50, 30, d, 170);
      g.fillStyle = 'rgba(0,0,0,.08)';
      for (let q = 1; q < 6; q++) g.fillRect((q * w) / 6, 0, 2, h);
    }),
  );
  reg('orange', 680, 128, (w, h) => {
    bg('#f08a12', w, h);
    g.fillStyle = '#1b1b1b';
    g.fillRect(0, h - 16, w, 16);
    tyre(74, 58, 48);
    T('ហាងកង់ មហាជ័យ', 330, 42, 52, '#1b1b1b', 380, MO, 400);
    T('MOHA CHEY TYRES', 330, 88, 32, '#fff', 380);
    tyre(606, 58, 48);
  });
  reg('hotel6', 680, 96, (w, h) => {
    bg('#7c4a12', w, h);
    T('សណ្ឋាគារ ផ្កាយមាស', 220, 48, 46, '#ffe28a', 380, MO, 400);
    T('GOLDEN STAR HOTEL', 540, 50, 30, '#fff', 250);
  });
  reg('green', 680, 160, (w, h) => {
    gr(w, h, '#2c9b4b', '#9ccf3e');
    disc(90, 80, 58, '#fff3c8');
    disc(90, 80, 40, '#e0862c');
    g.fillStyle = '#7c3a14';
    for (let i = 0; i < 6; i++) g.fillRect(60 + i * 10, 66 + (i % 2) * 14, 6, 12);
    T('សួនបាយ បៃតង', 400, 58, 54, '#fff', 440, MO, 400);
    T('GREEN GARDEN BBQ & SOUP', 400, 122, 34, '#fff8c8', 440);
  });
  reg('topout', 512, 128, (w, h) => {
    bg('#c8141c', w, h);
    T('អបអរសាទរ', w / 2, 44, 50, '#ffe04a', 460, MO, 400);
    T('TOPPING OUT', w / 2, 98, 40, '#ffe04a', 440);
  });
  reg('suites', 512, 96, (w, h) => {
    bg('#20262d', w, h);
    T('MEKONG VIEW SUITES', w / 2, 50, 46, '#f2e3bd', 480);
  });
  reg('hoard', 512, 128, (w, h) => {
    gr(w, h, '#0d5f63', '#13807f');
    T('គម្រោងអភិវឌ្ឍន៍ បឹងបៃតង', w / 2, 44, 44, '#fff', 480);
    T('GREEN LAKE CITY · PHASE 2', w / 2, 96, 32, '#ffe28a', 460);
  });
  reg('rw', 128, 64, (w, h) => {
    bg('#f2f2ee', w, h);
    g.fillStyle = '#cf2420';
    for (let i = -1; i < 4; i++) {
      g.beginPath();
      g.moveTo(i * 64, h);
      g.lineTo(i * 64 + 32, h);
      g.lineTo(i * 64 + 64, 0);
      g.lineTo(i * 64 + 32, 0);
      g.fill();
    }
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { map: t, uv };
}

// ------------------------------------------------------------------ parked vehicles: small lofted bodies, baked with vertex colours
const PAINT = [-1, 0, 0],
  GLASS = [0.018, 0.026, 0.032],
  RUB = [0.012, 0.012, 0.013],
  PLA = [0.03, 0.031, 0.033],
  ALLOY = [0.42, 0.43, 0.45],
  LENS = [0.75, 0.77, 0.78],
  TAIL = [0.42, 0.01, 0.012],
  CHR = [0.55, 0.56, 0.58];
const SEDAN = {
  w: 0.9,
  wz: [1.38, -1.36],
  r: 0.33,
  sec: [
    [2.36, 0.34, 0.6, 0.7, 0.67, 0.48],
    [2.29, 0.24, 0.69, 0.8, 0.77, 0.58],
    [2.06, 0.2, 0.78, 0.87, 0.86, 0.68],
    [1.5, 0.18, 0.87, 0.9, 0.94, 0.72],
    [0.98, 0.18, 0.91, 0.9, 0.99, 0.73],
    [0.22, 0.18, 0.93, 0.9, 1.42, 0.58, 'g'],
    [-0.02, 0.18, 0.935, 0.9, 1.45, 0.6, 'g'],
    [-0.36, 0.18, 0.94, 0.9, 1.46, 0.6, 'g'],
    [-0.44, 0.18, 0.94, 0.9, 1.46, 0.6, 'p'],
    [-1.02, 0.18, 0.95, 0.9, 1.42, 0.58, 'g'],
    [-1.22, 0.18, 0.955, 0.9, 1.38, 0.57, 'p'],
    [-1.8, 0.18, 0.965, 0.89, 1.02, 0.68, 'g'],
    [-2.2, 0.22, 0.95, 0.86, 0.99, 0.66],
    [-2.34, 0.34, 0.86, 0.8, 0.9, 0.6],
  ],
  front: 0.74,
  back: 0.8,
};
const HATCH = {
  w: 0.86,
  wz: [1.24, -1.22],
  r: 0.31,
  sec: [
    [1.98, 0.34, 0.62, 0.68, 0.7, 0.48],
    [1.92, 0.24, 0.72, 0.77, 0.8, 0.56],
    [1.7, 0.2, 0.82, 0.83, 0.9, 0.66],
    [1.26, 0.18, 0.9, 0.855, 0.99, 0.7],
    [0.86, 0.18, 0.94, 0.86, 1.05, 0.71],
    [0.2, 0.18, 0.96, 0.86, 1.45, 0.58, 'g'],
    [-0.05, 0.18, 0.965, 0.86, 1.5, 0.6, 'g'],
    [-0.36, 0.18, 0.97, 0.86, 1.52, 0.6, 'g'],
    [-0.44, 0.18, 0.97, 0.86, 1.52, 0.6, 'p'],
    [-1.1, 0.18, 0.99, 0.86, 1.5, 0.59, 'g'],
    [-1.24, 0.18, 0.99, 0.86, 1.48, 0.58, 'p'],
    [-1.62, 0.2, 1.0, 0.84, 1.4, 0.55, 'p'],
    [-1.86, 0.24, 1.0, 0.82, 1.06, 0.66, 'g'],
    [-1.94, 0.34, 0.94, 0.77, 0.98, 0.62],
  ],
  front: 0.76,
  back: 0.9,
};
const SUV = {
  w: 0.93,
  wz: [1.36, -1.36],
  r: 0.37,
  sec: [
    [2.33, 0.38, 0.78, 0.75, 0.86, 0.54],
    [2.27, 0.28, 0.88, 0.85, 0.97, 0.64],
    [2.05, 0.24, 0.97, 0.905, 1.06, 0.72],
    [1.55, 0.22, 1.04, 0.925, 1.13, 0.75],
    [1.02, 0.22, 1.07, 0.93, 1.16, 0.76],
    [0.36, 0.22, 1.09, 0.93, 1.64, 0.64, 'g'],
    [0.1, 0.22, 1.09, 0.93, 1.69, 0.66, 'g'],
    [-0.3, 0.22, 1.1, 0.93, 1.71, 0.66, 'g'],
    [-0.39, 0.22, 1.1, 0.93, 1.71, 0.66, 'p'],
    [-1.15, 0.22, 1.11, 0.93, 1.69, 0.66, 'g'],
    [-1.25, 0.22, 1.11, 0.93, 1.68, 0.66, 'p'],
    [-1.85, 0.22, 1.12, 0.92, 1.62, 0.64, 'g'],
    [-2.16, 0.24, 1.1, 0.9, 1.18, 0.74, 'g'],
    [-2.3, 0.36, 1.0, 0.86, 1.05, 0.72],
  ],
  front: 0.88,
  back: 0.98,
};
const PICK = {
  w: 0.95,
  wz: [1.72, -1.62],
  r: 0.41,
  bed: 1,
  sec: [
    [2.72, 0.46, 0.9, 0.8, 0.98, 0.6],
    [2.67, 0.36, 0.98, 0.88, 1.07, 0.68],
    [2.45, 0.32, 1.06, 0.925, 1.14, 0.74],
    [1.95, 0.3, 1.1, 0.945, 1.17, 0.76],
    [1.3, 0.3, 1.14, 0.95, 1.21, 0.78],
    [0.62, 0.3, 1.16, 0.95, 1.74, 0.66, 'g'],
    [0.36, 0.3, 1.16, 0.95, 1.8, 0.68, 'g'],
    [-0.06, 0.3, 1.16, 0.95, 1.81, 0.68, 'g'],
    [-0.15, 0.3, 1.16, 0.95, 1.81, 0.68, 'p'],
    [-0.84, 0.3, 1.17, 0.95, 1.78, 0.67, 'g'],
    [-0.98, 0.3, 1.17, 0.95, 1.75, 0.66, 'p'],
    [-1.06, 0.3, 1.17, 0.95, 1.19, 0.84, 'g'],
    [-2.62, 0.34, 1.17, 0.94, 1.19, 0.84],
    [-2.72, 0.46, 1.12, 0.92, 1.14, 0.82],
  ],
  front: 0.98,
  back: 0.98,
};
function carGeo(T) {
  const O = { p: [], n: [], c: [] },
    S = T.sec,
    ring = s => {
      const [, b, belt, hw, top, ht] = s;
      const h = [
        [hw * 0.88, b],
        [hw, b + 0.16],
        [hw + 0.012, (b + belt) / 2 + 0.05],
        [hw * 0.985, belt - 0.05],
        [hw * 0.94, belt],
        [hw * 0.94 + (ht - hw * 0.94) * 0.86, belt + (top - belt) * 0.84],
        [ht * 0.82, top - 0.015],
        [0, top],
      ];
      return [
        ...h,
        ...h
          .slice(0, 7)
          .reverse()
          .map(([x, y]) => [-x, y]),
      ];
    };
  const P = S.map(ring),
    n = P[0].length,
    V = new Float32Array(S.length * n * 3),
    idx = [],
    own = [];
  P.forEach((r, i) => r.forEach((q, j) => V.set([q[0], q[1], S[i][0]], (i * n + j) * 3)));
  for (let i = 0; i < S.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j,
        b = a + 1,
        c = a + n + 1,
        d = a + n,
        J = j < 7 ? j : 13 - j,
        f = S[i + 1][6];
      let col = PAINT;
      if (J === 0) col = PLA;
      else if (f && J >= 4) {
        const slope = Math.abs(S[i][4] - S[i + 1][4]) > 0.14 && f === 'g';
        if (slope ? J >= 5 || (J === 4 && Math.abs(S[i][0] - S[i + 1][0]) > 0.4) : J === 4 && f === 'g') col = GLASS;
      }
      idx.push(a, c, b, a, d, c);
      own.push(col, col);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(V, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal.array;
  let flip = 1;
  {
    const k = (2 * n + 7) * 3;
    if (N[k + 1] < 0) flip = -1;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const tri = flip > 0 ? [idx[t], idx[t + 1], idx[t + 2]] : [idx[t], idx[t + 2], idx[t + 1]];
    for (const k of tri) {
      O.p.push(V[k * 3], V[k * 3 + 1], V[k * 3 + 2]);
      O.n.push(N[k * 3] * flip, N[k * 3 + 1] * flip, N[k * 3 + 2] * flip);
      O.c.push(own[t / 3]);
    }
  }
  const add = (geo, col) => {
    const q = geo.index ? geo.toNonIndexed() : geo,
      p = q.attributes.position.array,
      m = q.attributes.normal.array;
    for (let i = 0; i < p.length; i++) {
      O.p.push(p[i]);
      O.n.push(m[i]);
    }
    for (let i = 0; i < p.length / 3; i++) O.c.push(col);
  };
  const box = (w, h, d, x, y, z, col) => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.translate(x, y, z);
    add(b, col);
  };
  for (const [i, s] of [
    [0, 1],
    [S.length - 1, -1],
  ]) {
    const z = S[i][0],
      r = P[i],
      cy = (S[i][1] + S[i][4]) / 2;
    for (let j = 0; j < n; j++) {
      const a = r[j],
        b = r[(j + 1) % n];
      const tri = s > 0 ? [[0, cy], a, b] : [[0, cy], b, a];
      const ar = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
      if (ar * s < 0) tri.reverse();
      for (const q of tri) {
        O.p.push(q[0], q[1], z);
        O.n.push(0, 0, s);
        O.c.push(PAINT);
      }
    }
  }
  const cw = S.findIndex(q => q[6]) - 1,
    bp = S.findIndex(q => q[6] === 'p'),
    ws = cw + 1,
    zf = S[0][0],
    zb = S[S.length - 1][0],
    w = T.w,
    f = T.front,
    bk = T.back;
  box(w * 0.82, 0.13, 0.05, 0, f - 0.08, zf + 0.01, PLA);
  box(w * 0.84, 0.018, 0.06, 0, f - 0.03, zf + 0.014, CHR);
  box(w * 1.2, 0.14, 0.1, 0, S[0][1] + 0.08, zf - 0.01, PLA);
  box(0.46, 0.11, 0.02, 0, S[0][1] + 0.1, zf + 0.05, LENS);
  for (const s of [1, -1]) {
    box(0.3, 0.1, 0.2, s * w * 0.7, f - 0.02, zf - 0.09, LENS);
    box(0.2, 0.2, 0.1, s * w * 0.78, bk - 0.1, zb + 0.02, TAIL);
    box(0.12, 0.11, 0.16, s * (w + 0.1), S[cw][2] + 0.13, S[cw][0] - 0.3, PAINT);
    box(0.1, 0.02, 0.05, s * (w + 0.02), S[cw][2] + 0.08, S[cw][0] - 0.28, PLA);
    for (const z of [S[bp][0] + 0.16, S[bp + 2][0] + 0.1])
      box(0.03, 0.03, 0.16, s * (w + 0.004), S[bp][2] - 0.13, z - 0.1, CHR);
    for (const z of [S[bp][0] - 0.03, S[ws][0] + 0.34])
      box(0.008, S[bp][2] - 0.52, 0.012, s * (w + 0.012), S[bp][2] / 2 + 0.2, z, PLA);
  }
  box(w * 1.5, 0.14, 0.08, 0, S[S.length - 1][1] + 0.08, zb - 0.01, PLA);
  box(0.46, 0.11, 0.02, 0, bk - 0.16, zb - 0.02, LENS);
  box(w * 1.7, 0.2, -zb + zf - 0.5, 0, 0.28, (zf + zb) / 2, RUB);
  if (T.bed) {
    box(w * 1.56, 0.02, 1.42, 0, 1.196, -1.86, PLA);
    box(w * 1.5, 0.1, 0.06, 0, 1.24, -1.12, PLA);
  }
  for (const z of T.wz)
    for (const s of [1, -1]) {
      const arch = new THREE.CircleGeometry(T.r + 0.07, 18);
      arch.rotateY((s * Math.PI) / 2);
      arch.translate(s * (w + 0.016), T.r + 0.02, z);
      add(arch, RUB);
      const ty = new THREE.CylinderGeometry(T.r, T.r, 0.22, 18, 1);
      ty.rotateZ(Math.PI / 2);
      ty.translate(s * (w - 0.06), T.r, z);
      add(ty, RUB);
      const rim = new THREE.CircleGeometry(T.r * 0.66, 16);
      rim.rotateY((s * Math.PI) / 2);
      rim.translate(s * (w + 0.053), T.r, z);
      add(rim, ALLOY);
      for (let k = 0; k < 5; k++) {
        const h = new THREE.CircleGeometry(T.r * 0.15, 5);
        h.translate(Math.cos((k / 5) * TAU) * T.r * 0.38, Math.sin((k / 5) * TAU) * T.r * 0.38, 0);
        h.rotateY((s * Math.PI) / 2);
        h.translate(s * (w + 0.056), T.r, z);
        add(h, PLA);
      }
    }
  return O;
}

// ------------------------------------------------------------------ the road section
let MAT;
export const build = ctx => street(ctx, { name: 'seg1', NB: NB1, SB: SB1, seed: 7088, content });
function content(a) {
  const flat = (m, x0, x1, z0, z1, y, uv, col) =>
    a.flat(m, x0, x1, z0, z1, y, uv || (m === 'x_lot' ? [0, 0, (x1 - x0) / 6, (z1 - z0) / 6] : 0), col);
  const {
      rr,
      pick,
      C,
      NB,
      SB,
      U,
      W,
      wall,
      side,
      under,
      back,
      box,
      beam,
      cyl,
      cone,
      quad,
      cobb,
      ccir,
      frameKeep,
      sub,
      front,
      along,
      R,
      GREY,
      CONC,
      STEEL,
      DARK,
      E0,
    } = a,
    WH = C(0xffffff),
    X = 'x_sg';
  MAT ??= (() => {
    const T = L.rng(515),
      sg = signs1(T),
      std = o => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...o }),
      tw = k => {
        const t = towerTex(T, k);
        return std({ map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, roughness: 1, metalness: 1 });
      };
    return {
      uv: sg.uv,
      m: {
        x_sg: std({ map: sg.map, roughness: 0.5 }),
        x_brick: std({ map: brickTex(T), roughness: 0.95 }),
        x_slab: std({
          map: slabTex(T),
          roughness: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -16,
        }),
        x_asph: std({
          map: asphTex(T),
          roughness: 0.86,
          polygonOffset: true,
          polygonOffsetFactor: -3.2,
          polygonOffsetUnits: -13,
        }),
        x_hotel: tw('hotel'),
        x_apt: tw('apt'),
        x_conc: tw('conc'),
        x_net: tw('net'),
        x_car: std({ roughness: 0.28, metalness: 0.1 }),
        x_glass: std({ roughness: 0.07, metalness: 0.5 }),
        x_clean: std({ map: a.plaster ?? a.M.paint.map, roughness: 0.7 }),
        x_lot: std({
          map: lotTex(T),
          roughness: 0.93,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -8,
        }),
        x_lawn: std({ map: lawnTex(T), roughness: 1 }),
      },
      dirt: {
        x_sg: [0.2, 0.3],
        x_hotel: [0.15, 0.35],
        x_apt: [0.2, 0.45],
        x_net: [0.3, 0.3],
        x_car: [0.05, 0.25],
        x_clean: [0.2, 0.22],
        x_lawn: [0.6, 0],
      },
      cars: [carGeo(SEDAN), carGeo(SUV), carGeo(PICK), carGeo(HATCH)],
    };
  })();
  for (const [k, [bump, dirt]] of Object.entries(MAT.dirt)) weather(MAT.m[k], { bump, dirt });
  const V = MAT.uv,
    CP = L.path(L.C_ROAD),
    CR = L.path([...L.C_ROAD].reverse()),
    ST = L.STUBS.map(([p, w]) => [L.path(p), w]),
    RC = L.RING_S.at,
    RX = RC[0],
    RZ = -RC[1];
  const chOf = (x, z) => Math.max(0, Math.min(7, (NB.nearest(x, z).s / (NB.length / 8)) | 0));
  const at = (e, n, rot, y = 0) => a.frame(e, -n, rot, chOf(e, -n), y),
    world = (x, z) => a.frame(0, 0, 0, chOf(x, z));
  const sN = (P, n) => {
    let lo = 0,
      hi = P.length;
    const up = P.pts[0][1] > P.pts[P.pts.length - 1][1];
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      -P.at(m).z < n === up ? (lo = m) : (hi = m);
    }
    return (lo + hi) / 2;
  };
  const nb = n => sN(NB, n),
    sb = n => sN(SB, n);
  const rp = (deg, r) => [RX + Math.cos(deg * D2R) * r, RZ - Math.sin(deg * D2R) * r],
    ringF = (deg, r, y = 0) => {
      const p = rp(deg, r);
      return a.frame(p[0], p[1], Math.atan2(RX - p[0], RZ - p[1]), 0, y);
    };

  // ---- strips and slabs in world space
  const val = (v, s) => (typeof v === 'function' ? v(s) : v);
  function strip(P, s0, s1, o0, o1, y, m, col, { step = 8, k = 2 } = {}) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i < n; i++) {
      const p = s0 + ((s1 - s0) * i) / n,
        q = s0 + ((s1 - s0) * (i + 1)) / n,
        A = P.at(p + 0.01, val(o0, p)),
        B = P.at(p + 0.01, val(o1, p)),
        c = P.at(q - 0.01, val(o1, q)),
        D = P.at(q - 0.01, val(o0, q));
      world(A.x, A.z);
      quad(
        m,
        [A.x, y, A.z],
        [B.x, y, B.z],
        [c.x, y, c.z],
        [D.x, y, D.z],
        [val(o0, p) / k, p / k, val(o1, p) / k, q / k],
        col,
      );
    }
  }
  function face(P, s0, s1, o, y0, y1, m, col, dir, step = 8) {
    const n = Math.max(1, Math.ceil((s1 - s0) / step));
    for (let i = 0; i < n; i++) {
      const p = s0 + ((s1 - s0) * i) / n,
        q = s0 + ((s1 - s0) * (i + 1)) / n,
        A = P.at(p, val(o, p)),
        B = P.at(q, val(o, q));
      world(A.x, A.z);
      const [u, v] = dir < 0 ? [A, B] : [B, A];
      quad(m, [u.x, y0, u.z], [v.x, y0, v.z], [v.x, y1, v.z], [u.x, y1, u.z], [0, 0, (q - p) / 3, 0.1], col);
    }
  }
  const arc = (d0, d1, r0, r1, y, m, col, k = 2, da = 3) => {
    const n = Math.max(1, Math.ceil((d1 - d0) / da));
    a.frame(0, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const p = d0 + ((d1 - d0) * i) / n,
        q = d0 + ((d1 - d0) * (i + 1)) / n,
        A = rp(p, r0),
        B = rp(p, r1),
        c = rp(q, r1),
        D = rp(q, r0),
        rm = (((r0 + r1) / 2) * D2R) / k;
      quad(
        m,
        [A[0], y, A[1]],
        [B[0], y, B[1]],
        [c[0], y, c[1]],
        [D[0], y, D[1]],
        [0, p * rm, (r1 - r0) / k, q * rm],
        col,
      );
    }
  };
  const arcW = (d0, d1, r, y0, y1, m, col, out, da = 3) => {
    const n = Math.max(1, Math.ceil((d1 - d0) / da));
    a.frame(0, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      let p = rp(d0 + ((d1 - d0) * i) / n, r),
        q = rp(d0 + ((d1 - d0) * (i + 1)) / n, r);
      if (!out) [p, q] = [q, p];
      quad(
        m,
        [p[0], y0, p[1]],
        [q[0], y0, q[1]],
        [q[0], y1, q[1]],
        [p[0], y1, p[1]],
        [0, 0, Math.hypot(p[0] - q[0], p[1] - q[1]) / 2, (y1 - y0) / 2],
        col,
      );
    }
  };
  const curb = (d0, d1, r, w, h, col = C(0xb4b0a6)) => {
    arcW(d0, d1, r, 0, h, 'paint', col, false);
    arcW(d0, d1, r + w, 0, h, 'paint', col, true);
    arc(d0, d1, r, r + w, h, 'paint', col, 3);
  };
  function poly(pts, y, m, col, { k = 2, edge } = {}) {
    // flat polygon from [east,north] points, with a kerb face round it
    const v = pts.map(p => new THREE.Vector2(p[0], -p[1])),
      cw = THREE.ShapeUtils.area(v) > 0;
    world(pts[0][0], -pts[0][1]);
    for (const t of THREE.ShapeUtils.triangulateShape(v, [])) {
      const [A, B, c] = (cw ? [t[0], t[2], t[1]] : t).map(i => v[i]);
      const G = a.buf(m),
        q = G.p.length / 3;
      const up = (B.x - A.x) * (c.y - A.y) - (B.y - A.y) * (c.x - A.x) < 0;
      for (const p of up ? [A, B, c] : [A, c, B]) {
        G.p.push(p.x, y, p.y);
        G.n.push(0, 1, 0);
        G.t.push(p.x / k, p.y / k);
        G.c.push(...col);
      }
      G.i.push(q, q + 1, q + 2);
    }
    if (edge)
      for (let i = 0; i < v.length; i++) {
        let p = v[i],
          q = v[(i + 1) % v.length];
        if (!cw) [p, q] = [q, p];
        const l = p.distanceTo(q);
        quad(
          'paint',
          [q.x, -0.02, q.y],
          [p.x, -0.02, p.y],
          [p.x, y + 0.004, p.y],
          [q.x, y + 0.004, q.y],
          [0, 0, l / 3, 0.1],
          edge,
        );
      }
  }
  const KERB = C(0xb9b5ab),
    BR = C(0xdedcd8),
    TAC = C(0xd9a92c),
    LOT = C(0x9d9a93),
    FORE = C(0xb8b1a4),
    ASPH = C(0xe8e8ea);

  // pavement on the right of P: kerb, grey pavers, yellow tactile line; gaps are [centre, half width]
  function pavement(P, s0, s1, gaps, w1 = 9) {
    const g = gaps.map(([c, h]) => [c - h, c + h]).sort((p, q) => p[0] - q[0]);
    let s = s0;
    const run = (p, q) => {
      if (q - p < 1.5) return;
      const y = 0.13,
        e = E0 + 0.04;
      face(P, p, q, e, 0, y, 'paint', KERB, -1);
      strip(P, p, q, e, e + 0.28, y, 'paint', KERB, { k: 3 });
      strip(P, p, q, e + 0.28, w1, y, 'x_brick', BR);
      strip(P, p, q, 7.55, 7.9, y + 0.012, 'paint', TAC, { k: 3 });
      face(P, p, q, w1, 0, y, 'paint', KERB, 1);
      for (const [t, d] of [
        [p, 1],
        [q, -1],
      ]) {
        const A = P.at(t, e),
          B = P.at(t, w1),
          c = P.at(t - d * 1.1, w1),
          D = P.at(t - d * 1.1, e);
        world(A.x, A.z);
        const Q = [
          [A.x, y, A.z],
          [B.x, y, B.z],
          [c.x, 0.03, c.z],
          [D.x, 0.03, D.z],
        ];
        if (d > 0) Q.reverse();
        quad('paint', ...Q, [0, 0, 1, 0.4], KERB);
      }
    };
    for (const [p, q] of g) {
      if (p > s) run(s, Math.min(p, s1));
      s = Math.max(s, q);
    }
    if (s < s1) run(s, s1);
  }

  // ---- vehicles
  const CARC = [0xf4f5f4, 0xf1f1ee, 0x16181b, 0x8f969b, 0xc9cdcf, 0x5b6167, 0x1f3f66, 0x7a1f22, 0xd9d2c0, 0x2b2f33];
  function car(t, x, z, r, col, solid = true) {
    frameKeep(() => {
      sub(x, z, r);
      const f = a.getF(),
        B = a.buf('x_car'),
        Q = a.buf('x_glass'),
        O = MAT.cars[t],
        c = C(col ?? pick(CARC)),
        n = O.c.length;
      for (let i = 0; i < n; i++) {
        const G = O.c[i] === GLASS ? Q : B,
          k = G.p.length / 3;
        const j = i * 3,
          px = O.p[j],
          pz = O.p[j + 2],
          nx = O.n[j],
          nz = O.n[j + 2],
          q = O.c[i][0] < 0 ? c : O.c[i];
        G.p.push(f.x + px * f.c + pz * f.s, f.y + O.p[j + 1], f.z - px * f.s + pz * f.c);
        G.n.push(nx * f.c + nz * f.s, O.n[j + 1], -nx * f.s + nz * f.c);
        G.t.push(px * 0.3, pz * 0.3);
        G.c.push(q[0], q[1], q[2]);
        G.i.push(k);
      }
      if (solid) cobb(0, 0, 1.9, t === 2 ? 5.4 : t === 4 ? 3 : 4.7);
    });
  }
  const kind = () => {
    const k = R();
    return k < 0.34 ? 0 : k < 0.7 ? 1 : k < 0.88 ? 2 : 3;
  };
  function carRow(x0, n, z, r, st = 2.75, fill = 0.8) {
    for (let i = 0; i < n; i++)
      if (R() < fill) car(kind(), x0 + i * st, z + rr(-0.25, 0.25), r + rr(-0.03, 0.03) + (R() < 0.3 ? Math.PI : 0));
  }
  const bays = (x0, n, z0, z1, y, st = 2.75) => {
    for (let i = 0; i <= n; i++) flat('paint', x0 + i * st - 0.05, x0 + i * st + 0.05, z0, z1, y, 0, C(0xe6e4db));
  };
  // ---- small parts
  function ball(x, y, z, r, col, n = 9, m = 6) {
    const G = a.buf('paint'),
      k = G.p.length / 3;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const t = (j / m) * Math.PI,
          p = (i / n) * TAU,
          nx = Math.sin(t) * Math.sin(p),
          ny = Math.cos(t),
          nz = Math.sin(t) * Math.cos(p),
          q = W(x + nx * r, y + ny * r, z + nz * r),
          o = W(0, 0, 0),
          w = W(nx, ny, nz);
        G.p.push(...q);
        G.n.push(w[0] - o[0], w[1] - o[1], w[2] - o[2]);
        G.t.push(i / n, j / m);
        G.c.push(...col);
        if (j < m && i < n) {
          const e = k + j * (n + 1) + i;
          G.i.push(e, e + n + 1, e + 1, e + 1, e + n + 1, e + n + 2);
        }
      }
  }
  function lathe(prof, col, n = 14, m = 'paint') {
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j],
        [r1, y1] = prof[j + 1];
      if (Math.abs(y1 - y0) < 1e-3) {
        for (let i = 0; i < n; i++) {
          const p = (i / n) * TAU,
            q = ((i + 1) / n) * TAU;
          quad(
            m,
            [Math.sin(p) * r0, y0, Math.cos(p) * r0],
            [Math.sin(q) * r0, y0, Math.cos(q) * r0],
            [Math.sin(q) * r1, y0, Math.cos(q) * r1],
            [Math.sin(p) * r1, y0, Math.cos(p) * r1],
            [i, 0, i + 1, 1],
            col,
          );
        }
      } else beam(m, [0, y0, 0], [0, y1, 0], r0, r1, n, col, false);
    }
  }
  const cloud = C(0xf7f3e6, 1.15);
  function globePost(h = 3.6) {
    const k = C(0x23272a);
    lathe(
      [
        [0.3, 0],
        [0.3, 0.18],
        [0.2, 0.3],
        [0.16, 0.62],
        [0.08, 0.8],
        [0.06, h * 0.6],
        [0.09, h * 0.62],
        [0.055, h * 0.66],
        [0.045, h],
      ],
      k,
      8,
    );
    beam('paint', [-0.55, h - 0.1, 0], [0.55, h - 0.1, 0], 0.035, 0.035, 6, k);
    for (const x of [-0.55, 0.55]) {
      cyl(x, h - 0.1, 0, 0.05, 0.1, 0.16, 8, k);
      ball(x, h + 0.28, 0, 0.24, cloud);
      beam('paint', [x * 0.1, h - 0.55, 0], [x * 0.9, h - 0.12, 0], 0.02, 0.02, 4, k);
    }
    beam('paint', [0, h, 0], [0, h + 0.5, 0], 0.03, 0.01, 5, C(0xb08a3c));
    ccir(0, 0, 0.22);
  }
  function clusterLamp(h = 8) {
    const k = C(0xdfe1df);
    lathe(
      [
        [0.34, 0],
        [0.34, 0.3],
        [0.2, 0.42],
        [0.15, 1.1],
        [0.09, 1.25],
        [0.065, h],
      ],
      k,
      9,
    );
    for (let i = 0; i < 5; i++) {
      const t = (i / 5) * TAU,
        x = Math.sin(t),
        z = Math.cos(t);
      beam('paint', [x * 0.06, h - 1.5, z * 0.06], [x * 0.7, h - 1.05, z * 0.7], 0.03, 0.025, 5, k);
      cyl(x * 0.72, h - 1.06, z * 0.72, 0.06, 0.1, 0.12, 7, k);
      ball(x * 0.72, h - 0.72, z * 0.72, 0.25, cloud);
    }
    cyl(0, h - 0.05, 0, 0.06, 0.1, 0.12, 7, k);
    ball(0, h + 0.3, 0, 0.27, cloud);
    ccir(0, 0, 0.3);
  }
  function cone1(x, z) {
    box('paint', x, 0.02, z, 0.42, 0.04, 0.42, C(0x1d1d1e));
    beam('paint', [x, 0.05, z], [x, 0.32, z], 0.15, 0.105, 9, C(0xe8481c));
    beam('paint', [x, 0.32, z], [x, 0.46, z], 0.105, 0.08, 9, C(0xf2f0ea));
    beam('paint', [x, 0.46, z], [x, 0.74, z], 0.08, 0.03, 9, C(0xe8481c), true);
  }
  function jersey(x, z, r, i) {
    frameKeep(() => {
      sub(x, z, r);
      const c = i & 1 ? C(0xc92a22) : C(0xeceae3),
        h = 0.85,
        l = 1.96;
      box('paint', 0, 0, 0, l, 0.2, 0.6, c, 'FBLRT');
      for (const s of [1, -1]) {
        const q = [
          [-l / 2, 0.2, s * 0.29],
          [l / 2, 0.2, s * 0.29],
          [l / 2, h, s * 0.1],
          [-l / 2, h, s * 0.1],
        ];
        if (s < 0) q.reverse();
        quad('paint', ...q, [0, 0, 0.7, 0.3], c);
        side('paint', (s * l) / 2, -0.2, 0.2, 0.2, h, s, 0, c);
      }
      flat('paint', -l / 2, l / 2, -0.1, 0.1, h, 0, c);
    });
  }
  function closure(P, s, half, big) {
    along(P, s, 0);
    const n = Math.ceil((half * 2) / 2);
    for (let i = 0; i < n; i++) jersey(-half + 1 + i * 2, 0, rr(-0.03, 0.03), i);
    cobb(0, 0, half * 2, 0.7);
    for (let x = -half + 0.8; x < half; x += big ? 2.6 : 2.2) {
      cone1(x, -1.8 + rr(-0.1, 0.1));
      cone1(x + 1, 1.7 + rr(-0.1, 0.1));
    }
    for (const x of big ? [-6, 6] : [0]) {
      for (const e of [-1.5, 1.5]) box('paint', x + e, 0, -0.7, 0.07, 2.3, 0.07, STEEL, 'FBLR');
      wall(X, x - 1.8, x + 1.8, 1.55, 2.22, -0.64, V.closed, WH);
      back(X, x - 1.8, x + 1.8, 1.55, 2.22, -0.76, V.closed, WH);
      wall(X, x - 1.8, x + 1.8, 1.02, 1.42, -0.64, V.rw, WH);
      back(X, x - 1.8, x + 1.8, 1.02, 1.42, -0.76, V.rw, WH);
    }
  }
  function post(id, w, h, y, { col = GREY, two } = {}) {
    if (two)
      for (const x of [-w * 0.32, w * 0.32]) {
        cyl(x, 0, -0.1, 0.07, 0.07, y + h * 0.92, 7, col, false);
        ccir(x, -0.1, 0.14);
      }
    else {
      cyl(0, 0, -0.06, 0.05, 0.045, y + h * 0.9, 7, col, false);
      ccir(0, 0, 0.12);
    }
    wall(X, -w / 2, w / 2, y, y + h, 0.02, V[id], WH);
    back('paint', -w / 2, w / 2, y, y + h, -0.03, 0, C(0x8f9599));
    box('paint', 0, y, -0.005, w, h, 0.05, C(0xd8dadb), 'LRTU');
  }
  function lightbox(id, w, h, y) {
    box('paint', 0, 0, 0, 0.7, 0.25, 0.7, CONC);
    box('paint', 0, 0.2, 0, 0.34, y - 0.1, 0.3, C(0x55595c), 'FBLR');
    box('paint', 0, y - 0.35, 0, w * 0.5, 0.35, 0.34, C(0x55595c), 'FBLRU');
    box('paint', 0, y, 0, w + 0.24, h + 0.24, 0.42, C(0x3d4144), 'FBLRTU');
    wall(X, -w / 2, w / 2, y + 0.12, y + h + 0.12, 0.222, V[id], WH);
    back(X, -w / 2, w / 2, y + 0.12, y + h + 0.12, -0.222, V[id], WH);
    ccir(0, 0, 0.4);
  }
  function bigBoard(id, w, h, y, id2 = id) {
    cyl(0, 0, 0, 0.45, 0.38, y, 12, C(0x6d7479));
    box('paint', 0, 0, 0, 1.6, 0.4, 1.6, CONC);
    ccir(0, 0, 0.8);
    for (const z of [-0.45, 0.45])
      for (const yy of [y, y + h * 0.5, y + h]) box('paint', 0, yy, z, w, 0.14, 0.12, DARK, 'FBLRTU');
    for (let i = 0; i <= 6; i++) {
      const x = -w / 2 + (i * w) / 6;
      for (const z of [-0.45, 0.45]) box('paint', x, y, z, 0.09, h, 0.09, DARK, 'FBLR');
      if (i < 6) beam('paint', [x, y, 0], [x + w / 6, y + h, 0], 0.035, 0.035, 4, DARK);
    }
    box('paint', 0, y + 0.02, 0, w + 0.1, 0.1, 1.9, C(0x5b6064), 'FBLRTU');
    wall(X, -w / 2, w / 2, y + 0.1, y + h + 0.1, 0.56, V[id], WH);
    back(X, -w / 2, w / 2, y + 0.1, y + h + 0.1, -0.56, V[id2], WH);
    box('paint', 0, y + 0.1, 0, w, h, 1.1, C(0x4a4f54), 'LRT');
    for (let i = 0; i < 4; i++) {
      const x = -w * 0.38 + i * w * 0.253;
      beam('paint', [x, y + h, 0.5], [x, y + h + 0.7, 1.5], 0.03, 0.03, 4, DARK);
      box('paint', x, y + h + 0.62, 1.55, 0.4, 0.12, 0.25, C(0xd8dadb), 'FBLRTU');
    }
  }
  const tyres = (x, z, n = 4) => {
    for (let i = 0; i < n; i++) {
      cyl(x + rr(-0.03, 0.03), i * 0.21, z + rr(-0.03, 0.03), 0.33, 0.33, 0.19, 12, C(0x1a1b1c));
    }
    cyl(x, n * 0.21 - 0.015, z, 0.18, 0.18, 0.01, 10, C(0x050505));
  };
  function parasol(x, z, c1, c2, r = 1.55) {
    cyl(x, 0, z, 0.028, 0.028, 2.75, 5, STEEL, false);
    cyl(x, 0, z, 0.24, 0.2, 0.12, 8, C(0x55585a));
    cone('paint', x, 2.15, z, r, 0.6, 10, c1, c2);
  }
  const RED = C(0xc8242a),
    CRM = C(0xf2ead6);

  // ================================================================ towers
  const TW = (m, w, d, h, col, y = 0, roof = true) => {
    const uw = w / 14.4,
      ud = d / 14.4,
      vh = h / 13.2;
    wall(m, -w / 2, w / 2, y, y + h, d / 2, [0, 0, uw, vh], col);
    back(m, -w / 2, w / 2, y, y + h, -d / 2, [0.5, 0, uw + 0.5, vh], col);
    side(m, -w / 2, -d / 2, d / 2, y, y + h, -1, [0.25, 0, ud + 0.25, vh], col);
    side(m, w / 2, -d / 2, d / 2, y, y + h, 1, [0.75, 0, ud + 0.75, vh], col);
    if (roof) flat('paint', -w / 2, w / 2, -d / 2, d / 2, y + h, 0, C(0x9d988e));
  };
  function sides(w, d, fn) {
    for (const [len, dep, r] of [
      [w, d, 0],
      [d, w, Math.PI / 2],
      [w, d, Math.PI],
      [d, w, -Math.PI / 2],
    ])
      frameKeep(() => {
        sub(0, 0, r);
        sub(0, dep / 2);
        fn(len, r);
      });
  }
  function crane(h, j, r = 0) {
    const c = C(0xe0a51e),
      s = 0.8;
    for (const x of [-s, s]) for (const z of [-s, s]) beam('paint', [x, 0, z], [x, h, z], 0.1, 0.1, 4, c);
    for (let y = 0; y < h; y += 3.2)
      for (const [p, q] of [
        [
          [-s, -s],
          [s, -s],
        ],
        [
          [s, -s],
          [s, s],
        ],
        [
          [s, s],
          [-s, s],
        ],
        [
          [-s, s],
          [-s, -s],
        ],
      ])
        beam('paint', [p[0], y, p[1]], [q[0], Math.min(h, y + 3.2), q[1]], 0.05, 0.05, 3, c);
    frameKeep(() => {
      sub(0, 0, r, h);
      box('paint', 1.2, 0, 1, 1.4, 1.8, 1.4, C(0xe9e7df));
      beam('paint', [0, 0, 0], [0, 7, 0], 0.35, 0.12, 4, c);
      for (const z of [-0.6, 0.6]) beam('paint', [-14, 1.6, z], [j, 1.6, z], 0.09, 0.07, 4, c);
      beam('paint', [-3, 2.8, 0], [j, 2.8, 0], 0.09, 0.06, 4, c);
      for (let x = -3; x < j - 1.5; x += 2.2)
        for (const z of [-0.6, 0.6])
          (beam('paint', [x, 1.6, z], [x + 1.1, 2.8, 0], 0.04, 0.04, 3, c),
            beam('paint', [x + 1.1, 2.8, 0], [x + 2.2, 1.6, z], 0.04, 0.04, 3, c));
      beam('paint', [0, 7, 0], [j * 0.7, 2.8, 0], 0.04, 0.04, 3, DARK);
      beam('paint', [0, 7, 0], [-13, 1.7, 0], 0.04, 0.04, 3, DARK);
      box('paint', -12.4, -0.6, 0, 3, 2.2, 1.5, CONC);
      beam('paint', [j * 0.6, 1.6, 0], [j * 0.6, -16, 0], 0.03, 0.03, 3, DARK);
    });
  }
  {
    // 24-storey hotel, its podium behind the ring corner
    const n = 24,
      fh = 3.35,
      w = 31,
      d = 24,
      y0 = 11.5,
      H = n * fh;
    at(1866, -7099, -0.26);
    const wc = C(0xf4f1ea),
      band = C(0xcabfa9),
      dk = C(0x59616a);
    box('fac', 0, 0, 0, w + 7, y0 - 0.4, d + 5, C(0xe5dfd2), 'FBLR', U.uCurtain);
    sides(w + 7, d + 5, len => {
      for (let x = -len / 2; x <= len / 2 + 0.1; x += len / 6)
        box('x_clean', x, 0, 0.15, 0.7, y0, 0.6, C(0xefe9dc), 'FLR');
      for (const y of [4.6, 7.9]) box('x_clean', 0, y, 0.2, len + 0.4, 0.55, 0.5, C(0xd8cfbd), 'FLRTU');
    });
    box('x_clean', 0, y0 - 0.5, 0, w + 8.4, 0.7, d + 6.4, C(0xe9e2d3), 'FBLRTU');
    TW('x_hotel', w, d, H, wc, y0);
    sides(w, d, (len, r) => {
      const nb2 = len > 28 ? 3 : 2,
        bw = len / (nb2 * 2 + 1);
      for (let i = 0; i < nb2; i++) {
        const x = (i - (nb2 - 1) / 2) * bw * 2;
        for (let k = 0; k < n; k++) {
          const y = y0 + k * fh;
          box('x_clean', x, y - 0.1, 0.85, bw * 0.98, 0.22, 1.7, wc, 'FLRTU');
          quad(
            'fac',
            [x - bw * 0.48, y + 0.1, 1.66],
            [x + bw * 0.48, y + 0.1, 1.66],
            [x + bw * 0.48, y + 1.12, 1.66],
            [x - bw * 0.48, y + 1.12, 1.66],
            U.rGlass,
            WH,
          );
          for (const e of [-1, 1]) side('fac', x + e * bw * 0.48, 0.02, 1.66, y + 0.1, y + 1.12, e, U.rGlass, WH);
        }
        for (const e of [-1, 1]) box('x_clean', x + e * bw * 0.52, y0, 0.5, 0.28, H, 1, band, 'FLR');
      }
      for (const e of [-1, 1])
        box('x_clean', e * (len / 2 - 0.5), y0, 0.12, 1.2, H + 3.2, 0.5, e * (r ? 1 : -1) > 0 ? dk : wc, 'FBLRT');
      for (let k = 6; k < n; k += 6) box('x_clean', 0, y0 + k * fh - 0.35, 0.25, len, 0.5, 0.7, band, 'FLRTU');
      box('x_clean', 0, y0 + H, -0.2, len, 2.2, 0.4, wc, 'FBT');
    });
    box('x_hotel', 0, y0 + H, -2, 17, 6.5, 13, wc, 'FBLRT', [0, 0, 1.2, 0.5]);
    box('x_clean', 0, y0 + H + 6.5, -2, 19, 0.5, 15, dk, 'FBLRTU');
    for (const x of [-8, -4, 0, 4, 8]) box('x_clean', x, y0 + H + 2, 8, 0.4, 5, 0.4, dk);
    box('x_clean', 0, y0 + H + 6.8, 8, 17, 0.5, 0.5, dk, 'FBLRTU');
    frameKeep(() => {
      sub(0, d / 2 + 0.4);
      wall(X, -8, 8, y0 + H - 1.4, y0 + H + 1.6, 0.35, V.suites, WH);
      sub(-w / 2 - 0.4, -d / 2 - 0.4, -Math.PI / 2);
      wall(X, -8, 8, y0 + H - 1.4, y0 + H + 1.6, 0.35, V.suites, WH);
    });
    cobb(0, 0, w + 7, d + 5);
    // old three-storey podium block with deep concrete bands
    at(1809, -7081.5, Math.PI - 0.27);
    a.block(42, 20, 3, {
      wall: 0xd9c9ac,
      trim: 0xe9dfc9,
      acc: 0xb59b78,
      cell: 'uBand',
      ground: 'gPhone',
      balc: 0,
      bay: 5.25,
    });
    for (const y of [4.1, 7.5]) {
      box('paint', 0, y, 0.8, 43, 0.3, 2, C(0xcdbf9f), 'FLRTU');
      box('paint', 0, y + 0.3, 1.7, 43, 0.85, 0.16, C(0xe4d7ba), 'FBLRT');
    }
    box('fac', -10, 11, -10, 10, 3, 8, C(0xd9c9ac), 'FBLRT', U.uBand);
    frameKeep(() => {
      sub(21, -10, Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        wall('fac', -9 + i * 6, -3.4 + i * 6, 0.1, 3.7, 0.06, U[['gStore', 'gCafe', 'gPhone'][i]], WH);
        a.shopSign(-9 + i * 6, -3.4 + i * 6, 3.4, 0.95, [0, 14, 8][i], 0.15);
      }
      for (const y of [4.1, 7.5]) box('paint', 0, y, 0.5, 20, 0.3, 1.2, C(0xcdbf9f), 'FLRTU');
    });
    for (let i = 0; i < 6; i++) a.shopSign(-18.4 + i * 6.4, -13 + i * 6.4, 3.1, 0.95, [1, 10, 17, 21, 3, 12][i], 1.75);
    frameKeep(() => {
      sub(16, 0.8);
      for (const x of [-2.6, 2.6]) box('paint', x, 11, -0.4, 0.2, 7.6, 0.2, DARK);
      wall(X, -3.2, 3.2, 11.6, 21.2, 0.1, V.tall1, WH);
      back('paint', -3.2, 3.2, 11.6, 21.2, 0, 0, C(0x70767a));
      box('paint', 0, 11.6, 0.05, 6.4, 9.6, 0.1, C(0x9aa0a2), 'LRTU');
    });
    flat('x_lot', -24, 24, 0, 13, 0.07, 0, LOT);
    carRow(-19, 13, 8.6, 0, 2.95, 0.85);
    bays(-20.5, 13, 6, 11, 0.078, 2.95);
  }
  {
    at(2150, -6965, 0.5);
    TW('x_apt', 44, 20, 108, C(0xf6f1e2), 6);
    box('paint', 0, 0, 0, 50, 6, 26, C(0xd8d2c4));
    sides(44, 20, len => {
      for (let x = -len / 2 + 3.6; x < len / 2; x += 7.2) box('paint', x, 6, 0.35, 2.6, 108, 0.7, C(0xfaf6ea), 'FLR');
      for (let y = 6; y < 114; y += 13.2) box('paint', 0, y, 0.3, len, 0.35, 0.6, C(0xded5c0), 'FLRTU');
    });
    box('x_apt', 0, 114, 0, 16, 7, 10, C(0xf6f1e2), 'FBLRT', [0, 0, 1, 0.5]);
    cobb(0, 0, 50, 26);
    at(2215, -7060, 0.3);
    TW('x_apt', 30, 20, 92, C(0xe9e6df));
    cobb(0, 0, 30, 20);
    at(2075, -7230, -0.2);
    TW('x_apt', 34, 18, 46, C(0xe8d9bc));
    cobb(0, 0, 34, 18);
  }
  {
    // concrete tower under construction, south
    at(1782, -7338, -0.35);
    const w = 40,
      d = 26,
      fl = 26,
      fh = 3.3;
    TW('x_conc', w, d, fl * fh, C(0xd8d5cd));
    sides(w, d, len => {
      for (let k = 1; k <= fl; k++) box('paint', 0, k * fh - 0.28, 0.25, len + 0.5, 0.28, 0.5, C(0xa9a59b), 'FLRTU');
      for (let x = -len / 2; x <= len / 2 + 0.1; x += len / 6)
        box('paint', x, 0, 0.12, 0.6, fl * fh + 1.6, 0.4, C(0x9c988e), 'FLR');
    });
    for (const x of [-15, -8, 0, 8, 15])
      for (const z of [-9, 0, 9]) box('paint', x, fl * fh, z, 0.5, 2.8, 0.5, CONC, 'FBLRT');
    box('paint', 0, fl * fh, 0, 9, 7, 8, CONC);
    cobb(0, 0, w, d);
    sub(w / 2 + 3, 4);
    crane(fl * fh + 16, 34, 2.4);
  }

  // ================================================================ ring: island, garden hardscape, outer pavement
  {
    const SL = C(0xe9e2d2),
      SL2 = C(0xd8cfbc),
      y = 0.1,
      ST1 = C(0xa9a69e),
      RI = L.RING_S.r - L.RING_S.w / 2,
      arms = [20, 110, 200, 290];
    a.frame(RX, RZ, 0, 0);
    ccir(0, 0, RI - 0.35);
    curb(0, 360, RI - 0.32, 0.3, 0.24, C(0xbdb9af));
    const path = (r0, r1) => {
      arc(0, 360, r0, r1, y, 'x_slab', SL);
      for (const r of [r0, r1]) {
        arcW(0, 360, r + 0.1, 0, y + 0.05, 'paint', C(0xc4beb0), true, 4);
        arcW(0, 360, r - 0.1, 0, y + 0.05, 'paint', C(0xc4beb0), false, 4);
        arc(0, 360, r - 0.1, r + 0.1, y + 0.05, 'paint', C(0xc4beb0), 3, 4);
      }
    };
    path(46, 49.4);
    path(27.5, 30.5);
    arc(0, 360, 0, 8.5, y, 'x_slab', SL2, 2, 10);
    arcW(0, 360, 8.5, 0, y, 'paint', C(0xc4beb0), true, 6);
    for (const t of arms) {
      frameKeep(() => {
        ringF(t, 0);
        sub(0, 0);
      });
      ringF(t, 31, 0);
      /* +z to the centre */ for (const [z0, z1] of [
        [-18.3, -14.9],
        [-14.9, 0.5],
        [3.4, 22.6],
      ]) {
        if (z0 < -15) continue;
        flat('x_slab', -2.2, 2.2, z0, z1, y + 0.002, [0, 0, 2.2, (z1 - z0) / 2], SL2);
        for (const x of [-2.3, 2.3]) box('paint', x, 0, (z0 + z1) / 2, 0.2, y + 0.05, z1 - z0, C(0xc4beb0), 'LRT');
      }
    }
    // centre: stepped plinth with a stone lotus bud
    a.frame(RX, RZ, 20 * D2R, 0);
    lathe(
      [
        [4.6, 0],
        [4.6, 0.3],
        [3.7, 0.3],
        [3.7, 0.6],
        [2.8, 0.6],
        [2.8, 0.9],
        [0, 0.9],
      ],
      C(0xc9c3b4),
      28,
    );
    lathe(
      [
        [1.5, 0.9],
        [1.5, 1.15],
        [1.1, 1.3],
        [0.9, 2.2],
        [1.15, 2.4],
        [1.2, 2.55],
        [0.6, 2.7],
        [0.95, 3.1],
        [1.0, 3.5],
        [0.7, 4.1],
        [0.25, 4.7],
        [0, 5],
      ],
      ST1,
      18,
    );
    for (let i = 0; i < 10; i++) {
      const t = (i / 10) * TAU;
      frameKeep(() => {
        sub(0, 0, t);
        quad(
          'paint',
          [-0.38, 2.6, 0.7],
          [0.38, 2.6, 0.7],
          [0, 3.55, 1.25],
          [0, 3.55, 1.25],
          [0, 0, 0.3, 0.3],
          C(0xb8b4aa),
        );
        quad(
          'paint',
          [0.38, 2.6, 0.7],
          [-0.38, 2.6, 0.7],
          [0, 3.55, 1.25],
          [0, 3.55, 1.25],
          [0, 0, 0.3, 0.3],
          C(0x8f8c84),
        );
      });
    }
    // low white walls with caps, pointed stone steles, benches
    for (let i = 0; i < 4; i++)
      for (const [d0, d1] of [
        [9, 36],
        [54, 81],
      ]) {
        const p = 20 + i * 90 + d0,
          q = 20 + i * 90 + d1,
          r = 33.6;
        const wl = C(0xe9e5da);
        arcW(p, q, r, 0, 0.5, 'paint', wl, false);
        arcW(p, q, r + 0.26, 0, 0.5, 'paint', wl, true);
        arcW(p, q, r - 0.06, 0.5, 0.6, 'paint', C(0xd5cfc0), false);
        arcW(p, q, r + 0.32, 0.5, 0.6, 'paint', C(0xd5cfc0), true);
        arc(p, q, r - 0.06, r + 0.32, 0.6, 'paint', C(0xd5cfc0), 3);
        for (let t = p; t <= q + 0.1; t += (q - p) / 4) {
          ringF(t, r + 0.13);
          box('paint', 0, 0, 0, 0.46, 0.8, 0.46, wl);
          box('paint', 0, 0.8, 0, 0.56, 0.1, 0.56, C(0xd5cfc0), 'FBLRTU');
        }
      }
    const stele = (h, w) => {
      box('paint', 0, 0, 0, w * 1.9, 0.28, w * 1.5, C(0xb9b4a8));
      box('paint', 0, 0.28, 0, w * 1.45, 0.24, w * 1.05, C(0xa39f95));
      box('paint', 0, 0.5, 0, w, h, w * 0.5, ST1, 'FBLR');
      const y0 = h + 0.5,
        z = w * 0.25,
        x = w / 2;
      quad('paint', [-x, y0, z], [x, y0, z], [0, y0 + w * 0.75, 0], [0, y0 + w * 0.75, 0], [0, 0, 0.3, 0.3], ST1);
      quad('paint', [x, y0, -z], [-x, y0, -z], [0, y0 + w * 0.75, 0], [0, y0 + w * 0.75, 0], [0, 0, 0.3, 0.3], ST1);
      quad(
        'paint',
        [x, y0, z],
        [x, y0, -z],
        [0, y0 + w * 0.75, 0],
        [0, y0 + w * 0.75, 0],
        [0, 0, 0.3, 0.3],
        C(0x99958b),
      );
      quad(
        'paint',
        [-x, y0, -z],
        [-x, y0, z],
        [0, y0 + w * 0.75, 0],
        [0, y0 + w * 0.75, 0],
        [0, 0, 0.3, 0.3],
        C(0xb3afa5),
      );
      box('paint', 0, 0.9, w * 0.26, w * 0.6, h * 0.5, 0.03, C(0x8a867d), 'FLRTU');
    };
    for (let i = 0; i < 4; i++)
      for (const k of [10, 45, 80]) {
        ringF(20 + i * 90 + k, k === 45 ? 36.6 : 44.6);
        stele(k === 45 ? 1.7 : 1.1, k === 45 ? 1 : 0.7);
      }
    for (let i = 0; i < 16; i++) {
      ringF(31.25 + i * 22.5, 45.1);
      globePost(3.7);
    }
    for (let i = 0; i < 8; i++) {
      ringF(42.5 + i * 45, 27);
      globePost(3.4);
    }
    for (let i = 0; i < 12; i++) {
      ringF(35 + i * 30, 50.1);
      sub(0, 0, Math.PI);
      box('paint', 0, 0.42, 0, 1.7, 0.1, 0.5, C(0xcfc8b8));
      for (const x of [-0.6, 0.6]) box('paint', x, 0, 0, 0.16, 0.42, 0.42, C(0xb5afa1));
    }
    for (let i = 0; i < 14; i++) {
      ringF(12 + (i * 360) / 14, 53.6);
      clusterLamp(8.2);
    }
    // big stepped stone block and a green garden pavilion on the north-west lawn
    ringF(131, 40);
    for (const [w, d, h0, h1, k] of [
      [8.4, 5.4, 0, 0.5, 1],
      [7.4, 4.4, 0.5, 1, 0.95],
    ])
      box('paint', 0, h0, 0, w, h1 - h0, d, C(0xbab6ac, k));
    {
      const g = C(0x9f9c95),
        q = (w0, d0, y0, w1, d1, y1) => {
          const A = [
              [-w0, y0, d0],
              [w0, y0, d0],
              [w0, y0, -d0],
              [-w0, y0, -d0],
            ],
            B = [
              [-w1, y1, d1],
              [w1, y1, d1],
              [w1, y1, -d1],
              [-w1, y1, -d1],
            ];
          for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4;
            quad('paint', A[i], A[j], B[j], B[i], [0, 0, 1.6, 1.2], C(0x9f9c95, i & 1 ? 0.92 : 1));
          }
          quad('paint', B[0], B[1], B[2], B[3], [0, 0, 1, 1], g);
        };
      q(3.3, 1.9, 1, 2.9, 1.5, 4.6);
      q(3.15, 1.75, 4.6, 3.15, 1.75, 4.9);
      q(2.5, 1.2, 4.9, 2.2, 1, 5.7);
    }
    ringF(148, 40);
    for (const x of [-2.6, 2.6])
      for (const z of [-2.6, 2.6]) box('paint', x, 0, z, 0.16, 2.7, 0.16, C(0xe9e6dc), 'FBLR');
    cone('metal', 0, 2.7, 0, 4.4, 1.5, 4, C(0x2f7a4c), C(0x2a6d44));
    flat('x_slab', -3, 3, -3, 3, 0.12, 0, SL2);
    // chevron boards facing the entries
    for (const d of [30, 62, 137, 197, 245, 1]) {
      ringF(d, 54.1);
      sub(0, 0, Math.PI);
      for (const x of [-0.7, 0.7]) cyl(x, 0, -0.06, 0.035, 0.035, 1.3, 5, GREY, false);
      wall(X, -0.95, 0.95, 0.55, 1.5, 0.02, V.chev, WH);
      back('paint', -0.95, 0.95, 0.55, 1.5, -0.02, 0, GREY);
    }

    // asphalt joints at the mouths, outer pavement
    for (const [p, q, r] of [
      [76, 131.5, 74.5],
      [147, 187.5, 74.5],
      [211, 239.5, 74.5],
      [260, 351, 74.5],
    ]) {
      arcW(p, q, 69.05, 0, 0.13, 'paint', KERB, false);
      arc(p, q, 69.05, 69.33, 0.13, 'paint', KERB, 3);
      arc(p, q, 69.33, r, 0.13, 'x_brick', BR);
      arc(p, q, 71.4, 71.75, 0.142, 'paint', TAC, 3);
      arcW(p, q, r, 0, 0.13, 'paint', KERB, true);
      for (const [t, s] of [
        [p, 1],
        [q, -1],
      ]) {
        const A = rp(t, 69.05),
          B = rp(t, r),
          c = rp(t - s * 1, r),
          D = rp(t - s * 1, 69.05);
        a.frame(0, 0, 0, 0);
        const Q = [
          [A[0], 0.13, A[1]],
          [B[0], 0.13, B[1]],
          [c[0], 0.03, c[1]],
          [D[0], 0.03, D[1]],
        ];
        if (s > 0) Q.reverse();
        quad('paint', ...Q, [0, 0, 2, 0.4], KERB);
      }
      for (let t = p + 6; t < q - 4; t += 13) {
        ringF(t, 69.9);
        clusterLamp(8.4);
      }
    }
  }
  // splitter island between the two carriageways and the median of NR6
  const gapAt = s => {
    const p = NB.at(s, -5.27),
      q = SB.nearest(p.x, p.z);
    return { p, s: q.s, q: SB.at(q.s, -5.27), w: q.d - 5.27 };
  };
  const jN = nb(-6100),
    oA = jN - 9.5,
    oB = jN + 9.5,
    m0 = 14.5; // median runs from the ring to -5900 with one opening
  {
    const GR = C(0xb9c98c),
      Y = C(0xe8b51f),
      K1 = C(0x1d1d1e);
    const st = [];
    for (let s = m0; s < NB.length;) {
      st.push(s);
      const e = [m0, oA, oB].some(o => Math.abs(s - o) < 14) ? 1 : 6;
      s += e;
      for (const o of [oA, oB]) if (st[st.length - 1] < o - 0.02 && s > o) s = o;
    }
    st.push(NB.length);
    let last = null;
    for (let i = 0; i < st.length - 1; i++) {
      const s = st[i],
        e = st[i + 1],
        A = gapAt(s),
        B = gapAt(e),
        open = s >= oA - 0.01 && e <= oB + 0.01;
      world(A.p.x, A.p.z);
      const pt = (G, f, y) => {
        const l = Math.max(0.01, G.w),
          t = f < 0 ? -f / l : 1 - f / l,
          k = f < 0 ? t : t;
        return [G.p.x + (G.q.x - G.p.x) * k, y, G.p.z + (G.q.z - G.p.z) * k];
      };
      if (open) {
        quad(
          'x_asph',
          pt(B, 1e-9, 0.026).map((v, j) => (j === 1 ? 0.026 : v)),
          pt(A, 1e-9, 0.026),
          pt(A, -1e-9, 0.026),
          pt(B, -1e-9, 0.026),
          [0, 0, 1, 0.5],
          ASPH,
        );
        last = null;
        continue;
      }
      const near = [m0, oA, oB].some(o => Math.abs((s + e) / 2 - o) < 12),
        k = near ? (Math.round(s - (s < oB - 0.1 ? 0 : oB)) & 1 ? Y : K1) : KERB,
        h = 0.22,
        u = [0, 0, (e - s) / 3, 0.1];
      // pt(f<0): metres from the NB edge; f>0: metres from the SB edge
      const n0 = (G, y) => pt(G, -1e-9, y),
        n1 = (G, y) => pt(G, -0.3, y),
        q0 = (G, y) => pt(G, 1e-9, y),
        q1 = (G, y) => pt(G, 0.3, y);
      quad('paint', n0(A, 0), n0(B, 0), n0(B, h), n0(A, h), u, k);
      quad('paint', n0(A, h), n0(B, h), n1(B, h), n1(A, h), u, k);
      quad('paint', q0(B, 0), q0(A, 0), q0(A, h), q0(B, h), u, k);
      quad('paint', q1(A, h), q1(B, h), q0(B, h), q0(A, h), u, k);
      quad('x_lawn', n1(A, 0.17), n1(B, 0.17), q1(B, 0.17), q1(A, 0.17), [s / 7, 0, e / 7, A.w / 7], GR);
      if (i === 0 || Math.abs(s - oB) < 0.02) {
        const n = Math.max(2, Math.round(A.w));
        for (let j = 0; j < n; j++) {
          const f = t => [A.p.x + (A.q.x - A.p.x) * t, 0, A.p.z + (A.q.z - A.p.z) * t],
            a0 = f(j / n),
            a1 = f((j + 1) / n),
            c = j & 1 ? Y : K1,
            up = v => [v[0], h, v[2]];
          quad('paint', a1, a0, up(a0), up(a1), u, c);
        }
      }
      if (Math.abs(e - oA) < 0.02) {
        const n = Math.max(2, Math.round(B.w));
        for (let j = 0; j < n; j++) {
          const f = t => [B.p.x + (B.q.x - B.p.x) * t, 0, B.p.z + (B.q.z - B.p.z) * t],
            a0 = f(j / n),
            a1 = f((j + 1) / n),
            c = j & 1 ? Y : K1,
            up = v => [v[0], h, v[2]];
          quad('paint', a0, a1, up(a1), up(a0), u, c);
        }
      }
      last ??= { s, G: A };
      if (e - last.s > 8.5 || Math.abs(e - oA) < 0.02 || i === st.length - 2) {
        const F0 = last.G,
          sx = (F0.p.x + F0.q.x) / 2,
          sz = (F0.p.z + F0.q.z) / 2,
          ex = (B.p.x + B.q.x) / 2,
          ez = (B.p.z + B.q.z) / 2;
        a.colliders.push({
          type: 'obb',
          x: (sx + ex) / 2,
          z: (sz + ez) / 2,
          hw: Math.max(0.3, Math.min(F0.w, B.w) / 2 - 0.55),
          hd: Math.hypot(ex - sx, ez - sz) / 2 - 0.1,
          rot: Math.atan2(ex - sx, ez - sz),
        });
        last = null;
      }
    }
    // double-arm lamps with banners, tall light boxes, nose signs, flags
    const med = s => {
      const G = gapAt(s);
      along(NB, s, -5.27 - G.w / 2);
      return G;
    };
    const lampAt = (s, i) => {
      const G = med(s),
        h = 9.6;
      cyl(0, 0, 0, 0.24, 0.21, 0.55, 10, C(0x9a978f));
      cyl(0, 0.5, 0, 0.13, 0.07, h, 9, C(0x60676c));
      for (const k of [-1, 1]) {
        beam('paint', [0, h + 0.2, 0], [k * 2.4, h + 1.15, 0], 0.05, 0.035, 6, C(0x60676c));
        box('paint', k * 2.7, h + 1.12, 0, 0.85, 0.11, 0.28, C(0x4e5559), 'FBLRTU');
        box('paint', k * 2.7, h + 1.09, 0, 0.65, 0.04, 0.2, C(0xf5f3ea), 'FBLRU');
      }
      const u = V['ban' + (i & 1)];
      for (const y of [3.75, 5.95]) box('paint', 0.52, y, 0, 0.85, 0.05, 0.05, C(0x60676c), 'FBLRTU');
      wall(X, 0.16, 0.9, 3.8, 5.95, 0.03, u, WH);
      back(X, 0.16, 0.9, 3.8, 5.95, -0.03, u, WH);
      box('paint', 0.53, 3.8, 0, 0.74, 2.15, 0.056, C(0x7d141b), 'LRTU');
      return G;
    };
    let i = 0;
    for (let s = m0 + 12; s < NB.length - 4; s += 36, i++) {
      if (s > oA - 6 && s < oB + 6) s = oB + 7;
      lampAt(s, i);
      if ((i % 3 === 1 && s + 18 < oA - 20) || (i % 4 === 2 && s > oB + 20)) {
        const w = Math.min(2.5, med(s + 17).w - 0.5);
        lightbox(['tall0', 'tall2', 'tall0', 'tall1'][((i / 3) | 0) % 4], w, w * 1.5, 3.1);
      }
    }
    med(m0 + 2.4);
    post('keep', 0.8, 0.8, 1.6);
    med(m0 + 5);
    cyl(0, 0, 0, 0.05, 0.035, 6.2, 6, STEEL);
    wall(X, 0.05, 1.7, 4.8, 5.95, 0, V.flag, WH);
    back(X, 0.05, 1.7, 4.8, 5.95, -0.01, V.flag, WH);
    for (const [s, r] of [
      [oB + 1.6, 0],
      [oA - 1.6, Math.PI],
    ]) {
      med(s);
      sub(0, 0, r);
      post('keep', 0.75, 0.75, 1.25);
    }
    med(oB + 4.4);
    cyl(0, 0, 0, 0.05, 0.035, 5.2, 6, STEEL);
    for (const [x, t] of [
      [0.04, 0],
      [0.04, 0.5],
    ]) {
      sub(0, 0, t);
      wall(X, x, 1.5, 3.7, 4.7, 0, V.flag, WH);
      back(X, x, 1.5, 3.7, 4.7, -0.01, V.flag, WH);
    }
  }

  // ---- closed roads that lead out of the map
  {
    const [BP, bw] = ST[0];
    closure(BP, 27, bw / 2 - 0.1, true);
    const h = bw / 2,
      end = BP.length - 4,
      yAt = s => {
        const t = Math.max(0, Math.min(1, (s - 78) / 330));
        return 11.5 * t * t * (3 - 2 * t);
      },
      c = C(0xcfcabd),
      c2 = C(0xb3aea2);
    for (let s = 34; s < end; s += 6) {
      const e = Math.min(end, s + 6),
        y0 = yAt(s),
        y1 = yAt(e),
        P = (q, o, y) => {
          const p = BP.at(q, o);
          return [p.x, y, p.z];
        };
      a.frame(0, 0, 0, 0);
      const u = [0, s / 4, bw / 4, e / 4];
      if (y1 > 0.01)
        quad('x_asph', P(s, -h, y0 + 0.03), P(s, h, y0 + 0.03), P(e, h, y1 + 0.03), P(e, -h, y1 + 0.03), u, ASPH);
      for (const o of [-3.75, 3.75])
        if ((s - 34) % 12 === 0)
          quad(
            'paint',
            P(s, o - 0.08, y0 + 0.05),
            P(s, o + 0.08, y0 + 0.05),
            P(s + 3, o + 0.08, yAt(s + 3) + 0.05),
            P(s + 3, o - 0.08, yAt(s + 3) + 0.05),
            [0, 0, 0.1, 1],
            C(0xe6e4db),
          );
      for (const k of [-1, 1])
        for (const [o0, b, t, cc] of [
          [h + 0.1, -1.7, 0.32, c2],
          [h + 0.1, 0.68, 0.92, c],
        ]) {
          const A = o0 * k,
            B = (o0 + 0.32) * k,
            lo = v => Math.max(0, v + b),
            q = (o, f) =>
              f
                ? quad('paint', P(s, o, lo(y0)), P(e, o, lo(y1)), P(e, o, y1 + t), P(s, o, y0 + t), [0, 0, 2, 0.3], cc)
                : quad('paint', P(e, o, lo(y1)), P(s, o, lo(y0)), P(s, o, y0 + t), P(e, o, y1 + t), [0, 0, 2, 0.3], cc);
          q(A, k > 0);
          q(B, k < 0);
          const [L0, R0] = k > 0 ? [A, B] : [B, A];
          quad('paint', P(s, L0, y0 + t), P(s, R0, y0 + t), P(e, R0, y1 + t), P(e, L0, y1 + t), [0, 0, 0.1, 2], cc);
        }
      for (const o of [-h - 0.25, h + 0.25])
        for (const q of [s, s + 3]) {
          const p = BP.at(q, o);
          a.frame(p.x, p.z, p.heading, 0, yAt(q));
          box('paint', 0, 0.3, 0, 0.22, 0.42, 0.3, c, 'FBLR');
        }
      if (y0 < 5.5 && y1 > 0.3)
        for (const k of [-1, 1]) {
          const o = (h + 0.3) * k,
            Q = [P(s, o, 0), P(e, o, 0), P(e, o, y1), P(s, o, y0)];
          a.frame(0, 0, 0, 0);
          if (k > 0) Q.reverse();
          if (k > 0) quad('paint', P(e, o, 0), P(s, o, 0), P(s, o, y0), P(e, o, y1), [0, 0, 2, y1 / 3], c2);
          else quad('paint', ...Q, [0, 0, 2, y1 / 3], c2);
        }
      if (y0 >= 5.5) {
        a.frame(0, 0, 0, 0);
        quad(
          'paint',
          P(s, h, y0 - 1.7),
          P(s, -h, y0 - 1.7),
          P(e, -h, y1 - 1.7),
          P(e, h, y1 - 1.7),
          [0, 0, 2, 2],
          C(0x8f8b82),
        );
        if ((s - 34) % 36 === 0) {
          const p = BP.at(s);
          a.frame(p.x, p.z, p.heading, 0);
          for (const x of [-6.5, 6.5]) cyl(x, -1, 0, 1, 1, y0 - 1.6, 12, c2);
          box('paint', 0, y0 - 2.8, 0, 19, 1.2, 2.2, c2, 'FBLRTU');
        }
      }
    }
    for (let s = 40; s < end; s += 34)
      for (const k of [-1, 1]) {
        const p = BP.at(s, k * (h + 0.5));
        a.frame(p.x, p.z, p.heading + (k > 0 ? Math.PI : 0), 0, yAt(s));
        cyl(0, 0, 0, 0.14, 0.08, 9, 7, GREY);
        beam('paint', [0, 8.9, 0], [2.2, 9.5, 0], 0.05, 0.04, 5, GREY);
        box('paint', 2.5, 9.42, 0, 0.8, 0.1, 0.26, C(0xd5d9da), 'FBLRTU');
      }
    for (let s = 34; s < 260; s += 30)
      for (const k of [-1, 1]) {
        const p = BP.at(s + 15, k * (h + 0.3));
        a.frame(p.x, p.z, p.heading, 0);
        cobb(0, 0, 0.5, 30);
      }
    along(BP, 20, 0);
    for (const x of [-9, -4.5, 0, 4.5, 9]) cone1(x, 0);
  }
  closure(ST[1][0], 200, 5);
  closure(ST[2][0], 175, 4.5);
  closure(ST[3][0], 150, 4);
  closure(ST[6][0], 120, 4.5);
  {
    at(1667.5, -6864, Math.PI - 0.25);
    for (const [x, w] of [
      [-10, 8],
      [0, 12],
      [10, 8],
    ])
      a.fence(x - w / 2, x + w / 2, 0, 2.4);
    wall(X, -5, 5, 0.5, 3, 0.12, V.hoard, WH);
    back(X, -5, 5, 0.5, 3, -0.14, V.hoard, WH);
  }

  // ================================================================ south-east side: market hall, warehouses
  {
    at(1808, -7134.5, Math.PI - 0.27);
    const w = 60,
      d = 72,
      h = 9.5,
      mc = C(0xa9bccd),
      rf = C(0x8ea6bd),
      pc = C(0xe6e2d8);
    frameKeep(() => {
      sub(0, -d / 2);
      wall('metal', -w / 2, w / 2, 5, h, d / 2, 0, mc);
      back('metal', -w / 2, w / 2, 0, h, -d / 2, 0, mc);
      for (const s of [-1, 1]) {
        side('metal', (s * w) / 2, -d / 2, d / 2, 5, h, s, 0, mc);
        side('fac', s * (w / 2 - 1.2), -d / 2, d / 2, 0, 5, s, U.sPlain, C(0xd9d4c8));
      }
      a.gable(w + 2.4, d + 2.4, h, 0.13, rf);
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const x = -w / 2 + ((i + 0.5) * w) / 7,
            y = z => h + (d / 2 + 1.2 - Math.abs(z)) * 0.13 + 0.06,
            z0 = s * d * 0.1,
            z1 = s * d * 0.42,
            p = [
              [x - 0.6, y(z1), z1],
              [x + 0.6, y(z1), z1],
              [x + 0.6, y(z0), z0],
              [x - 0.6, y(z0), z0],
            ];
          if (s < 0) p.reverse();
          quad('paint', ...p, [0, 0, 1, 1], C(0xe4ecf0));
        }
      box('paint', 0, h + 5.4, 0, w * 0.9, 0.8, 2.4, rf, 'FBLRTU');
    });
    const bays2 = (len, n, sg) => {
      const bw = len / n;
      for (let i = 0; i < n; i++) {
        const x0 = -len / 2 + i * bw,
          x1 = x0 + bw,
          xc = x0 + bw / 2;
        box('paint', x0, 0, 0.1, 0.5, 5, 0.5, pc, 'FBLR');
        wall(
          'fac',
          x0,
          x1,
          0.1,
          4,
          -1.6,
          U[['gStore', 'gTools', 'gGate', 'gStore', 'gHalf', 'gShutB'][(i * 5 + sg) % 6]],
          WH,
          C(0xffffff, 0.75),
        );
        wall('paint', x0, x1, 4, 5, -1.58, 0, pc);
        under('paint', x0, x1, -1.6, 0.3, 4.98, C(0xbfb9ab));
        if (R() < 0.72) a.shopSign(x0 + 0.4, x1 - 0.4, 3.75, 1.05, (R() * 24) | 0, 0.1);
        a.awning(
          x0 + 0.2,
          x1 - 0.2,
          3.7,
          rr(2.2, 3),
          C(pick([0x2d6da3, 0xb8442f, 0x2f8a5b, 0x8ea6bd, 0xd9a22b])),
          R() < 0.5,
        );
        const k = R();
        if (k < 0.5) a.stall(xc, 4);
        else if (k < 0.75) {
          a.crates(xc - 1, 2.6);
          a.crates(xc, 2.7);
          a.sacks(xc + 1.2, 2.6);
        } else a.cart(xc, 4.4, rr(-0.3, 0.3));
      }
      box('paint', len / 2, 0, 0.1, 0.5, 5, 0.5, pc, 'FBLR');
    };
    bays2(w, 11, 0);
    flat('x_lot', -w / 2 - 6, w / 2 + 4, -1.6, 7.5, 0.07, 0, FORE);
    wall(X, -11, 11, 6, 8.75, 0.12, V.market, WH);
    box('paint', 0, 5.9, 0.05, 22.3, 2.95, 0.1, C(0xdfe3e6), 'LRTU');
    frameKeep(() => {
      sub(w / 2, -d / 2, Math.PI / 2);
      bays2(d, 13, 2);
      flat('x_lot', -d / 2, d / 2, -1.6, 12, 0.07, 0, FORE);
      carRow(-30, 19, 9.6, 0, 3.05, 0.7);
    });
    cobb(0, -d / 2, w - 2.4, d - 2.4);
    // corner forecourt between hall and ring
    for (const [x, z] of [
      [36, -6],
      [40, -14],
      [38, -24],
    ]) {
      parasol(x, z, RED, CRM);
      a.table(x + 0.2, z);
    }
    // second hall, long sheds, the yellow-roofed row on the south road
    at(1880, -7176, Math.PI - 0.24);
    sub(0, 0);
    a.warehouse(58, 62, 9, { roof: 0xc4c0b2, wall: 0xd9d4c6, sign: 1, sky: 1 });
    at(1770, -7216, -66 * D2R);
    a.warehouse(108, 19, 6.4, { roof: 0xd2c58d, wall: 0xe6dcb8, sky: 1 });
    for (const [e, n, l, d2, rf2] of [
      [1949, -6985, 150, 17, 0xd8dcdd],
      [1970, -6978, 150, 17, 0xc3c9cd],
      [1991, -6968, 130, 16, 0xe0e2e0],
    ]) {
      at(e, n, -71 * D2R + Math.PI);
      a.warehouse(l, d2, 6, { roof: rf2, sky: 1 });
    }
    for (const [e, n, w2, d2, h2, r, rf2] of [
      [1954, -7202, 40, 46, 7, -0.24, 0xd5d6d0],
      [1731, -7219, 24, 22, 6, 1.18, 0xa8482f],
      [1625, -7196, 28, 34, 7.5, -0.35, 0x6f8fb5],
      [1588, -7216, 24, 40, 6, -0.35, 0xcfcabb],
      [1552, -7232, 24, 34, 6, -0.35, 0xb5b9b7],
      [1666, -7262, 30, 22, 6, 0.3, 0xbfb8a6],
    ]) {
      at(e, n, r);
      a.warehouse(w2, d2, h2, { roof: rf2, sky: w2 > 27 });
    }
  }
  // ring frontages: angle, shophouses, options
  const ringRun = (deg, r, n, low) => {
    ringF(deg, r);
    a.run(n, { low, tight: true });
  };
  arc(80, 131, 74.5, 100, 0.055, 'x_lot', FORE, 6, 4);
  arc(147, 187, 74.5, 82, 0.055, 'x_lot', FORE, 6, 4);
  arc(211, 239, 74.5, 96, 0.055, 'x_lot', FORE, 6, 4);
  arc(261, 351, 74.5, 88, 0.055, 'x_lot', FORE, 6, 4);
  ringRun(216, 86, 3, true);
  ringRun(229, 86, 3, false);
  ringRun(275, 87, 3, false);
  ringRun(286.5, 87, 3, true);
  ringRun(297.5, 87, 3, false);
  for (let i = 0; i < 8; i++) {
    ringF(312 + i * 4.6, 79.5);
    car(kind(), 0, 0, rr(-0.05, 0.05));
  }
  for (const t of [215, 222, 232, 266, 274, 286, 300]) {
    ringF(t, 77.6);
    R() < 0.5 ? a.stall(0, 0) : (parasol(0, 0, RED, CRM), a.table(0.1, 0));
  }
  {
    // north-west corner: pole, food stalls under red umbrellas, white wall and cream gable house, blue-roofed shops
    ringF(93, 88.5);
    {
      const wc = C(0xe8d9b0);
      wall('fac', -4.5, 4.5, 0, 6.4, 0, U.sWin, wc);
      side('fac', -4.5, -13, 0, 0, 6.4, -1, U.sBack, wc);
      side('fac', 4.5, -13, 0, 0, 6.4, 1, U.sWin, wc);
      back('fac', -4.5, 4.5, 0, 6.4, -13, U.sBack, wc);
      quad('paint', [-4.5, 6.4, 0], [4.5, 6.4, 0], [0, 8.6, 0], [0, 8.6, 0], [0, 0, 2, 1], wc);
      quad('paint', [4.5, 6.4, -13], [-4.5, 6.4, -13], [0, 8.6, -13], [0, 8.6, -13], [0, 0, 2, 1], wc);
      quad('metal', [5.2, 6.1, 0.6], [5.2, 6.1, -13.6], [0, 8.75, -13.6], [0, 8.75, 0.6], [0, 0, 7, 3], C(0x9b8f80));
      quad('metal', [-5.2, 6.1, -13.6], [-5.2, 6.1, 0.6], [0, 8.75, 0.6], [0, 8.75, -13.6], [0, 0, 7, 3], C(0x9b8f80));
      cobb(0, -6.5, 9, 13);
    }
    for (const x of [-9, 1]) {
      box('paint', x + (x < 0 ? 0 : 0.2), 0, 3.2, x < 0 ? 9 : 8, 2, 0.16, C(0xeceae2));
      box('paint', x + (x < 0 ? 0 : 0.2), 2, 3.2, x < 0 ? 9.1 : 8.1, 0.1, 0.28, C(0xd5d0c3), 'FBLRTU');
      cobb(x, 3.2, 9, 0.3);
    }
    for (const [t, r] of [
      [85.5, 76.8],
      [89, 77.4],
      [92.5, 77],
      [96, 77.6],
      [99.5, 77.1],
    ]) {
      ringF(t, r);
      parasol(0, 0, RED, C(0xb81d23));
      t % 2 ? a.table(0, 0) : a.table(0.4, 0.2);
    }
    ringF(102.5, 78.4);
    a.cart(0, 0, 0.4);
    ringF(86.5, 81);
    a.stall(0, 0);
    ringF(90.5, 81);
    a.cart(0, 0, -0.2);
    for (let i = 0; i < 6; i++) {
      ringF(86 + i * 2.3, 73.2);
      a.scooter(0, 0, Math.PI + rr(-0.2, 0.2));
    }
    ringF(106, 87);
    {
      const w = 19;
      frameKeep(() => {
        sub(0, -6);
        a.warehouse(w, 12, 6.5, { roof: 0x5f8fb8, wall: 0xb9cfe0 });
      });
      a.awning(-w / 2, w / 2, 3.9, 4.2, C(0x2f6fa8), false);
      for (let i = 0; i < 4; i++) {
        wall(
          'fac',
          -w / 2 + (i * w) / 4 + 0.1,
          -w / 2 + ((i + 1) * w) / 4 - 0.1,
          0,
          3.6,
          0.12,
          U[['gStore', 'gTools', 'gStore', 'gHalf'][i]],
          WH,
        );
        a.crates(-7 + i * 4.6, 2.4);
        a.crates(-6 + i * 4.6, 2.6);
      }
      a.shopSign(-8, -1, 4.4, 1.5, 10, 0.1);
      a.shopSign(1, 8, 4.4, 1.5, 15, 0.1);
      car(2, 4, 8.6, Math.PI / 2, 0xb7bcc0);
      car(3, -5, 8.4, -Math.PI / 2, 0x2f6b3a);
    }
    ringRun(121.5, 87, 3, false);
  }
  {
    // transformer yard behind its wall, west
    const wl = C(0xdcd6c8),
      G2 = C(0x9aa3a6),
      por = C(0x6e4431);
    for (let t = 148.5; t < 187; t += 4.5) {
      ringF(t + 2.25, 82);
      box('paint', 0, 0, 0, 6.5, 2.3, 0.2, wl);
      box('paint', 0, 2.3, 0, 6.6, 0.12, 0.36, C(0xbdb6a6), 'FBLRTU');
      box('paint', -3.2, 0, 0, 0.4, 2.6, 0.4, wl);
      cobb(0, 0, 6.5, 0.4);
      for (const y of [2.6, 2.8, 3]) beam('paint', [-3.2, y, 0], [3.2, y, 0], 0.012, 0.012, 3, DARK);
    }
    at(1540, -7062, 23 * D2R);
    flat('soil', -58, 58, -46, 42, 0.05, 0, C(0xb3afa5));
    for (const [x, z, w2, d2] of [
      [0, 42, 116, 0.3],
      [0, -46, 116, 0.3],
      [-58, -2, 0.3, 88],
    ]) {
      box('paint', x, 0, z, w2, 2.3, d2, wl);
      cobb(x, z, w2, d2);
    }
    const lat = (x, z, h, s) => {
      for (const p of [-s, s])
        for (const q of [-s, s]) beam('paint', [x + p, 0, z + q], [x + p * 0.4, h, z + q * 0.4], 0.07, 0.06, 4, G2);
      for (let y = 0; y < h; y += 1.8) {
        const f = 1 - (y / h) * 0.6,
          g = 1 - (Math.min(h, y + 1.8) / h) * 0.6;
        beam('paint', [x - s * f, y, z + s * f], [x + s * g, y + 1.8, z + s * g], 0.035, 0.035, 3, G2);
        beam('paint', [x + s * f, y, z - s * f], [x - s * g, y + 1.8, z - s * g], 0.035, 0.035, 3, G2);
        beam('paint', [x + s * f, y, z + s * f], [x + s * g, y + 1.8, z - s * g], 0.035, 0.035, 3, G2);
      }
    };
    for (let r = 0; r < 4; r++) {
      const z = -34 + r * 20;
      for (let i = 0; i < 6; i++) {
        const x = -48 + i * 18;
        lat(x, z, 11.5, 0.9);
        if (i < 5) {
          for (const [y, o] of [
            [11.3, -0.35],
            [11.3, 0.35],
            [10.4, 0],
          ])
            beam('paint', [x, y, z + o], [x + 18, y, z + o], 0.06, 0.06, 4, G2);
          for (let k = 0; k < 6; k++) {
            const q = x + k * 3;
            beam('paint', [q, 10.4, z], [q + 1.5, 11.3, z - 0.35], 0.03, 0.03, 3, G2);
            beam('paint', [q + 1.5, 11.3, z - 0.35], [q + 3, 10.4, z], 0.03, 0.03, 3, G2);
          }
          for (const k of [4.5, 9, 13.5]) {
            cyl(x + k, 8.9, z, 0.1, 0.1, 1.5, 6, por);
            if (r < 3) a.wire(W(x + k, 8.9, z), W(x + k, 8.9, z + 20), 0.9, 8);
          }
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const x = -36 + i * 24,
        z = -4;
      box('paint', x, 0, z, 6.4, 0.4, 4.6, CONC);
      box('paint', x, 0.4, z, 4.6, 3.1, 2.6, C(0x8a9591));
      for (const s of [-1, 1])
        for (let k = 0; k < 6; k++) box('paint', x - 2 + k * 0.8, 0.9, z + s * 1.7, 0.12, 2.3, 0.7, C(0x7b8682));
      beam('paint', [x - 1.8, 4.6, z], [x + 1.8, 4.6, z], 0.42, 0.42, 10, C(0x97a29e), true);
      for (const k of [-1.3, 0, 1.3]) {
        cyl(x + k, 3.5, z + 0.6, 0.16, 0.09, 1.9, 7, por);
        ball(x + k, 5.45, z + 0.6, 0.11, STEEL, 6, 4);
      }
    }
    for (let i = 0; i < 9; i++)
      for (const z of [-24, 16]) {
        const x = -46 + i * 10.5;
        box('paint', x, 0, z, 0.3, 2.6, 0.3, G2, 'FBLR');
        cyl(x, 2.6, z, 0.13, 0.11, 1.7, 7, por);
      }
    a.block(1, 1, 1, { wall: 0xe5e0d2, trim: 0xe5e0d2, acc: 0xe5e0d2, cell: 'sWin', ground: 'metalDoor' });
  }
  // ================================================================ C road (start of the "garden" route): green and yellow houses, parked pickups
  {
    const E = (s, off = 11.2) => front(CR, s, off, 0),
      sC = n => {
        let b = 0,
          bd = 1e9;
        for (let s = 0; s < CR.length; s += 0.5) {
          const d = Math.abs(-CR.at(s).z - n);
          if (d < bd) ((bd = d), (b = s));
        }
        return b;
      };
    strip(CP, 2, CP.length - 9, 6.52, 15, 0.05, 'x_lot', FORE, { k: 6 });
    strip(CR, 14, CR.length - 2, 6.52, 13, 0.05, 'x_lot', FORE, { k: 6 });
    const H = {
      trim: 0xf4f1e8,
      proj: 1,
      gf: 3.8,
      par: 0.9,
      sh: 0.95,
      depth: 13,
      sl: 1,
      sr: 1,
      rail: 'rBars',
      style: 0,
    };
    E(sC(-7019), 11);
    a.shophouse(-4.6, 9.2, {
      ...H,
      wall: 0x93b84c,
      acc: 0x4d7a2b,
      trim: 0xf1f0e4,
      n: 2,
      up: 'uSlide',
      sign: 6,
      crest: 0,
    });
    cobb(0, -6.5, 9.2, 13);
    box('paint', 0, 11.3, -1.2, 9.2, 0.12, 2.4, C(0xf1f0e4), 'FLRTU');
    quad('fac', [-4.6, 11.4, 0.02], [4.6, 11.4, 0.02], [4.6, 12.6, 0.02], [-4.6, 12.6, 0.02], U.rBalus, WH);
    E(sC(-7008), 10.6);
    a.shophouse(-4.8, 4.8, { ...H, wall: 0xf0d374, acc: 0xb7732b, n: 2, up: 'uGreen', sign: null, sr: 0, crest: 1 });
    a.shophouse(0, 4.8, { ...H, wall: 0xe9c65a, acc: 0x7a4a2b, n: 2, up: 'uBrown', sign: 4, sl: 0, rail: 'rGold' });
    cobb(0, -6.5, 9.6, 13);
    E(sC(-6995), 11.4);
    frameKeep(() => {
      sub(0, -6);
      a.warehouse(14, 11, 4.2, { roof: 0x6d8a78, wall: 0xe7ddc2 });
    });
    a.awning(-6.5, 6.5, 3.7, 3, C(0x3f7d63), false);
    tyres(-5, 1.6, 5);
    tyres(-4.2, 1.7, 3);
    a.shopSign(-6, 1, 3.6, 1, 4, 0.8);
    for (let i = 0; i < 5; i++) a.scooter(-1 + i * 1.2, 2.6, rr(-0.2, 0.2));
    E(sC(-6981), 11);
    a.shophouse(-4.5, 9, { ...H, wall: 0x7fb07a, acc: 0x2f6b3a, n: 2, up: 'uSlide', sign: 14, rail: 'rGlass' });
    cobb(0, -6.5, 9, 13);
    // left of the first view: beige wall with a sheet gate
    let s = sC(-6972);
    while (s < CR.length - 14) {
      const n = 2 + ((R() * 3) | 0),
        l = n * 4.5 + 1;
      E(s + l / 2, 11 + rr(0, 1));
      R() < 0.75 ? a.run(n, { low: R() < 0.5, tight: true }) : a.shed(l);
      s += l + 1;
    }
    for (const [n, t, c] of [
      [-7024, 2, 0xf4f5f4],
      [-7017.6, 2, 0x17191c],
      [-7011, 1, 0xf1f1ee],
      [-6999, 2, 0x8f969b],
      [-6985, 0, 0xc9cdcf],
      [-6966, 2, 0xf4f5f4],
      [-6952, 1, 0x1f3f66],
      [-6938, 0, 0xf1f1ee],
    ]) {
      E(sC(n), 7.6);
      car(t, 0, 0, -Math.PI / 2 + rr(-0.03, 0.03), c);
    }
    // west side
    const w0 = q => {
      let b = 0,
        bd = 1e9;
      for (let s = 0; s < CP.length; s += 0.5) {
        const d = Math.abs(-CP.at(s).z - q);
        if (d < bd) ((bd = d), (b = s));
      }
      return b;
    };
    a.row(CP, 6, w0(-6996), { half: 6.5, setback: [8, 9.5], mix: [0.02, 0.16, 0.3, 0.97], low: true });
    for (const [n, t] of [
      [-6992, 2],
      [-6978, 1],
      [-6961, 0],
      [-6940, 2],
      [-6920, 1],
    ]) {
      front(CP, w0(n), 7.8, 0);
      car(t, 0, 0, Math.PI / 2 + rr(-0.03, 0.03));
    }
    a.powerLine(CP, 14, CP.length - 8, 8.9, { step: 34 });
    {
      const p = rp(82, 75.2);
      a.frame(p[0], p[1], 0.4, 0);
      beam('paint', [0, 0, 0], [0, 10.5, 0], 0.22, 0.15, 9, C(0xb2aea4));
      for (const y of [9.6, 8.9]) box('paint', 0, y, 0, 2.6, 0.13, 0.13, C(0x77736b), 'FBLRTU');
      for (const x of [-1.1, 0, 1.1]) cyl(x, 9.73, 0, 0.05, 0.07, 0.22, 6, C(0x8c5a3c));
      box('paint', 0.3, 1.6, 0, 0.4, 0.8, 0.28, C(0xb9bec0));
      ccir(0, 0, 0.35);
      const A = [-1.1, 0, 1.1].map(x => W(x, 9.95, 0)),
        T = [
          [1752, 7040.5],
          [1655, 7030],
        ],
        B = CP.at(CP.length - 30, 8.9);
      for (const [i, q] of A.entries()) {
        a.wire(q, [B.x, 8.8, B.z + i * 0.4], 0.7, 10);
        a.wire(q, [RX - 62, 9.4 + i * 0.1, RZ - 53 - i * 0.5], 1.4, 16);
        a.wire(q, [1757, 9 + i * 0.1, 7037 - i * 0.5], 1.1, 14);
      }
      for (let k = 0; k < 7; k++) a.wire(W(0, 7.2 + k * 0.13, 0), [1757, 7 + k * 0.1, 7036.6], 1 + k * 0.16, 14);
    }
    // the wedge towards the ring: low shops with signs, a small two-storey house
    poly(
      [
        [1732, -7043],
        [1741, -7044.6],
        [1751, -7045.6],
        [1761, -7043],
        [1768, -7038.6],
        [1764, -7031],
        [1732, -7030],
      ],
      0.13,
      'x_brick',
      BR,
      { edge: KERB },
    );
    at(1757, -7034.5, -0.24);
    for (const [n, x, lo] of [[2, -2, 1]]) {
      sub(x, 0);
      a.run(n, { low: true, tight: true });
    }
    at(1742.5, -7034, 0.02);
    a.shophouse(-3.6, 7.2, { ...H, wall: 0xf4f2ea, acc: 0xb7432f, n: 1, up: 'uCurtain', sign: 4, depth: 9 });
    cobb(0, -4.5, 7.2, 9);
    for (const x of [-2.6, 2.6]) box('paint', x, 8, -1, 0.14, 2.6, 0.14, DARK);
    wall(X, -3.2, 3.2, 8.6, 10.6, -0.9, V.red, WH);
    back('paint', -3.2, 3.2, 8.6, 10.6, -1, 0, GREY);
    for (let i = 0; i < 5; i++) a.scooter(-3 + i * 0.9, 4.6, rr(-0.2, 0.2));
    at(1757, -7037, 0);
    {
      const p = W(0, 0, 0);
      beam('paint', [0, 0, 0], [0, 9.4, 0], 0.2, 0.13, 8, C(0xaaa69c));
      box('paint', 0, 8.9, 0, 2, 0.12, 0.12, C(0x77736b), 'FBLRTU');
      ccir(0, 0, 0.3);
    }
  }
  // ================================================================ NR6, right side (NB)
  const FX = [],
    gN = [],
    gS = []; // landmarks and pavement gaps
  {
    // set-back mart with its car park
    const s = nb(-7018);
    front(NB, s, 33);
    const w = 55,
      h = 4.3,
      wc = C(0xb9b7b2),
      fr = C(0x3b3e42);
    flat('x_lot', -w / 2 - 3, w / 2 + 9, 0, 26, 0.06, 0, LOT);
    box('x_clean', 0, 0, -9, w, h, 17.4, wc, 'BLR');
    box('x_clean', 0, h, -8, w + 1.6, 1.25, 20.8, C(0xdad8d2), 'FBLRTU');
    box('x_clean', 0, h + 1.25, -8, w + 1.9, 0.14, 21.1, C(0xa9a7a1), 'FBLRT');
    box('x_clean', 0, h - 0.12, 1.2, w + 1, 0.12, 2, C(0xf0ede4), 'FU');
    const bw = w / 11;
    for (let i = 0; i < 11; i++) {
      const x0 = -w / 2 + i * bw,
        blank = i > 8;
      if (blank) {
        wall('paint', x0, x0 + bw, 0, h, 0.02, 0, wc);
        continue;
      }
      wall(
        'fac',
        x0,
        x0 + bw,
        0.1,
        3.4,
        0,
        U[['uCurtain', 'gStore', 'gStore', 'gCafe', 'gStore', 'uCurtain', 'gStore', 'gPhone', 'gCafe'][i]],
        WH,
      );
      wall('paint', x0, x0 + bw, 3.4, h, 0.01, 0, C(0x2b2d31));
      box('paint', x0, 0, 0.12, 0.14, h, 0.3, fr, 'FLR');
      box('paint', x0 + bw / 2, 1.05, 0.05, bw, 0.07, 0.08, fr, 'FTU');
      if (i % 3 === 1)
        for (const x of [bw * 0.5]) {
          box('paint', x0 + x, 0, 0.1, 0.06, 2.4, 0.1, fr, 'FLR');
          box('paint', x0 + x, 2.4, 0.1, bw, 0.08, 0.12, fr, 'FTU');
        }
    }
    for (let x = -w / 2 + 0.3; x < w / 2; x += bw * 2) box('x_clean', x, 0, 2, 0.34, h, 0.34, C(0xe6e4de), 'FBLR');
    box(X, -4, 3.2, 2.3, 26, 1.25, 0.16, WH, 'F', V.mart);
    box('paint', -4, 3.18, 2.25, 26.1, 1.3, 0.18, C(0x6d1f8f), 'BLRTU');
    box(X, 14.6, 3.2, 2.3, 9, 1.25, 0.16, WH, 'F', V.mart2);
    box(X, -22, 3.3, 2.3, 8, 1.1, 0.14, WH, 'F', V.cafe);
    for (const [x, c] of [
      [-14, 0xf0c020],
      [-10.5, 0xe0448c],
      [-7, 0xf0c020],
      [9, 0xe0448c],
    ]) {
      parasol(x, 5.2, C(c), C(c, 0.86), 1.7);
      a.table(x + 0.1, 5.2);
      a.crates(x + 1.6, 3.6);
    }
    for (const x of [2, 5, 8]) {
      box('paint', x, 0.06, 3.4, 1.6, 0.9, 0.6, C(0xe9b81c));
      box('fac', x, 0.96, 3.4, 1.5, 0.35, 0.5, WH, 'FBLRT', U.fruit);
    }
    for (let x = -24; x < 26; x += 1.8) cyl(x, 0.06, 8, 0.06, 0.06, 0.7, 7, C(0xe8b51f));
    flat('paint', -w / 2, w / 2, 0, 7.4, 0.14, 0, C(0xcfcac0));
    wall('paint', -w / 2, w / 2, 0, 0.14, 7.4, 0, KERB);
    for (let i = 0; i < 6; i++) box('paint', -22 + i * 8, h + 1.3, -7 - (i % 2) * 4, 2, 1.1, 1.2, C(0xc9cccc));
    a.tank(20, h + 1.3, -12);
    a.tank(22, h + 1.3, -12);
    carRow(-22, 15, 11.6, Math.PI, 2.9, 0.8);
    bays(-23.4, 15, 9, 14.3, 0.068, 2.9);
    carRow(-20, 13, 20.6, 0, 2.9, 0.5);
    bays(-21.4, 13, 18, 23.2, 0.068, 2.9);
    cobb(0, -9, w, 17.4);
    for (let i = 0; i < 6; i++) a.scooter(21 + i * 0.85, 9.4, rr(-0.1, 0.1));
    front(NB, s + 0, 0);
    // grass corner with the dark red totem, planter beds
    const t0 = nb(-7050),
      t1 = nb(-7034);
    poly(
      [0, 1, 2, 3].map(i => {
        const p = NB.at(i < 1 || i > 2 ? t0 : t1, i < 2 ? 9 : i === 2 ? 21 : 15);
        return [p.x, -p.z];
      }),
      0.14,
      'x_lawn',
      C(0xc8d8a0),
      { k: 7, edge: KERB },
    );
    along(NB, t1 - 1.5, 10.6);
    box('paint', 0, 0, 0, 1.7, 0.4, 0.9, C(0x3a3b3d));
    box('paint', 0, 0.4, 0, 1.35, 7, 0.55, C(0x5d0f18), 'LRTU');
    wall(X, -0.675, 0.675, 0.4, 7.4, 0.276, V.totem, WH);
    back(X, -0.675, 0.675, 0.4, 7.4, -0.276, V.totem, WH);
    box('paint', 0, 7.4, 0, 1.5, 0.12, 0.7, C(0x2b2c2e));
    cobb(0, 0, 1.7, 0.9);
    gN.push([nb(-7014), 14]);
    // EV charging
    const e = nb(-6968);
    front(NB, e, 16);
    flat('x_lot', -14, 14, -9, 9, 0.06, 0, LOT);
    for (const x of [-9, 0, 9]) box('paint', x, 0, -3, 0.35, 4.4, 0.35, C(0xe9ebea), 'FBLR');
    box('paint', 0, 4.4, -1.6, 23, 0.5, 7.5, C(0xf1f2f0), 'FBLRTU');
    box('paint', 0, 4.45, -1.6, 23.06, 0.2, 7.56, C(0x169a63), 'FBLR');
    wall(X, -11.2, -4.2, 4.95, 6.6, 1.6, V.ev, WH);
    back('paint', -11.2, -4.2, 4.95, 6.6, 1.55, 0, GREY);
    bays(-11, 8, -2.6, 2.6, 0.068, 2.75);
    for (let i = 0; i < 4; i++) {
      const x = -8.2 + i * 5.5;
      box('paint', x, 0.06, -3.6, 0.9, 1.9, 0.5, C(0xf4f5f4));
      box('paint', x, 1.25, -3.33, 0.6, 0.42, 0.03, C(0x10202a), 'F');
      box('paint', x, 0.5, -3.33, 0.7, 0.16, 0.03, C(0x169a63), 'F');
      beam('paint', [x + 0.3, 1.1, -3.3], [x + 0.7, 0.4, -2.8], 0.03, 0.03, 5, DARK);
      cobb(x, -3.6, 0.9, 0.6);
    }
    car(3, -9.6, 0, Math.PI, 0x2f7fb8);
    car(1, -4.2, 0, Math.PI, 0xf4f5f4);
    car(0, 6.9, 0, Math.PI, 0x8f969b);
    gN.push([e, 11]);
  }
  const OPT = { setback: [9.5, 12], mix: [0.01, 0.14, 0.26, 0.98] };
  a.row(NB, nb(-6950), nb(-6628), {
    ...OPT,
    fixed: [
      {
        s: nb(-6800),
        len: 34,
        set: 13,
        fn: () =>
          a.block(30, 16, 5, {
            wall: 0xf1ece0,
            trim: 0xffffff,
            acc: 0x7c4a32,
            cell: 'bOffice',
            ground: 'gPhone',
            balc: 0,
          }),
      },
    ],
  });
  const openShed = (len, d, h, ids, { floor = LOT, solid = true } = {}) => {
    const n = ids.length,
      bw = len / n;
    flat('x_lot', -len / 2, len / 2, -d, 3, 0.065, 0, floor);
    a.sheet(-len / 2 - 0.4, len / 2 + 0.4, h + 1.7, -d, h + 0.2, 0.9, C(0xa8b1b6));
    quad(
      'metal',
      [-len / 2, h + 1.6, -d],
      [len / 2, h + 1.6, -d],
      [len / 2, h + 0.1, 0.85],
      [-len / 2, h + 0.1, 0.85],
      [0, 0, len / 2, d / 2],
      C(0x6b7175),
    );
    for (const s of [-1, 1])
      (side('metal', (s * len) / 2, -d, 0.5, 0, h + 0.8, s, 0, C(0xb4bcc0)),
        side('metal', s * (len / 2 - 0.06), -d, 0.5, 0, h + 0.8, -s, 0, C(0x7d8488)));
    back('metal', -len / 2, len / 2, 0, h + 1.6, -d, 0, C(0xa5acaf));
    for (let i = 0; i < n; i++) {
      const x0 = -len / 2 + i * bw;
      wall(
        'fac',
        x0,
        x0 + bw,
        0,
        h + 1,
        -d + 0.4,
        U[['gTools', 'gStore', 'gHalf', 'gTools'][i % 4]],
        WH,
        C(0xffffff, 0.6),
      );
      box('paint', x0 + 0.1, 0, 0.6, 0.12, h + 0.2, 0.12, C(0x5b6266), 'FBLR');
      wall(X, x0 + 0.05, x0 + bw - 0.05, h - 0.95, h + 0.35, 1.02, V['bn' + ids[i]], WH);
      back('paint', x0, x0 + bw, h - 0.95, h + 0.35, 1, 0, C(0x9a9d9e));
    }
    box('paint', len / 2 - 0.1, 0, 0.6, 0.12, h + 0.2, 0.12, C(0x5b6266), 'FBLR');
    if (solid) {
      cobb(0, -d / 2 - 0.6, len, d - 1);
    }
  };
  {
    // the development gate at -6575
    const g = nb(-6576),
      wide = 17;
    gN.push([g, wide]);
    strip(NB, g - wide, g + wide, 5.1, 46, 0.04, 'x_lot', C(0xb9b6ad), { k: 6 });
    for (let i = -wide; i <= wide; i += 5.6) strip(NB, g + i, g + i + 0.06, 5.6, 46, 0.048, 'paint', C(0x8a867d));
    for (const o of [14, 23, 32, 41]) strip(NB, g - wide, g + wide, o, o + 0.06, 0.048, 'paint', C(0x8a867d));
    front(NB, g + 11, 33);
    const sc = C(0xa09e98); // local +x points along the road, north-east
    const nrth = Math.sign(W(1, 0, 0)[2] - W(0, 0, 0)[2]) < 0 ? 1 : -1;
    frameKeep(() => {
      sub(nrth * 3, 0, nrth * 0.32);
      box('paint', 0, 0, 0, 14, 5.6, 1.1, sc);
      for (let i = 0; i < 4; i++) box('paint', 0, 0.1 + i * 1.4, 0, 14.03, 0.03, 1.13, C(0x77756f), 'FBLR');
      wall(X, -5.2, 5.2, 2.1, 4.7, 0.575, V.gate, WH);
      box('paint', 0, 5.6, 0, 14.4, 0.16, 1.5, C(0xc9c7c0), 'FBLRTU');
      box('paint', 0, 0, 1.6, 13, 0.5, 1.4, C(0x8d8b85));
      flat('soil', -6.3, 6.3, 1, 2.2, 0.52, 0, C(0x4f6a33));
      for (let i = 0; i < 16; i++)
        cone('paint', -5.9 + i * 0.78, 0.5, 1.6 + rr(-0.2, 0.2), 0.42, 0.75, 6, C(0x3f6a34), C(0x55843f));
      cobb(0, 0.5, 14, 3);
    });
    frameKeep(() => {
      sub(-nrth * 13, -1);
      const wh = C(0xeff1f0),
        w = 27,
        d = 9,
        s = 1.8,
        y = 6.4,
        nx = 15,
        nz = 5,
        X0 = -w / 2,
        Z0 = -d / 2;
      for (let j = 0; j <= nz; j++)
        for (let i = 0; i <= nx; i++) {
          const x = X0 + i * s,
            z = Z0 + j * s;
          if (i < nx) beam('paint', [x, y + 1.2, z], [x + s, y + 1.2, z], 0.05, 0.05, 4, wh);
          if (j < nz) beam('paint', [x, y + 1.2, z], [x, y + 1.2, z + s], 0.05, 0.05, 4, wh);
          if (i < nx && j < nz) {
            const c = [x + s / 2, y, z + s / 2];
            for (const [p, q] of [
              [0, 0],
              [s, 0],
              [0, s],
              [s, s],
            ])
              beam('paint', c, [x + p, y + 1.2, z + q], 0.035, 0.035, 3, wh);
            if (i < nx - 1) beam('paint', c, [c[0] + s, y, c[2]], 0.045, 0.045, 4, wh);
            if (j < nz - 1) beam('paint', c, [c[0], y, c[2] + s], 0.045, 0.045, 4, wh);
            ball(...c, 0.09, wh, 5, 3);
          }
        }
      flat('metal', X0 - 0.3, -X0 + 0.3, Z0 - 0.3, -Z0 + 0.3, y + 1.32, 0, C(0xe9ecec));
      under('metal', X0 - 0.3, -X0 + 0.3, Z0 - 0.3, -Z0 + 0.3, y + 1.3, C(0xd5d9d9));
      for (const x of [-10.8, 0, 10.8])
        for (const z of [-2.7, 2.7]) {
          for (const [p, q] of [
            [-0.3, -0.3],
            [0.3, -0.3],
            [0.3, 0.3],
            [-0.3, 0.3],
          ])
            beam('paint', [x + p, 0, z + q], [x + p, y, z + q], 0.06, 0.06, 5, wh);
          for (let k = 0; k < 7; k++) {
            beam('paint', [x - 0.3, k * 0.9, z - 0.3], [x + 0.3, k * 0.9 + 0.9, z - 0.3], 0.025, 0.025, 3, wh);
            beam('paint', [x + 0.3, k * 0.9, z + 0.3], [x - 0.3, k * 0.9 + 0.9, z + 0.3], 0.025, 0.025, 3, wh);
          }
          cobb(x, z, 0.8, 0.8);
        }
      box('fac', 0, 0, 0, 2.6, 2.9, 3.6, C(0xe9ebea), 'FBLR', U.uCurtain);
      box('paint', 0, 2.9, 0, 3.2, 0.18, 4.2, C(0xd8dadb), 'FBLRTU');
      cobb(0, 0, 2.6, 3.6);
      for (const x of [-5.2, 5.2]) {
        box('paint', x - 3.6 * Math.sign(x), 0, 0, 0.35, 1.1, 0.35, C(0xe2a21c));
        beam('paint', [x - 3.6 * Math.sign(x), 1, 0], [x + 1.6 * Math.sign(x), 1, 0], 0.05, 0.04, 5, RED);
      }
    });
    // workers' stalls, hoardings, big trees' billboard to the north
    front(NB, nb(-6549), 21);
    for (let i = 0; i < 6; i++) {
      const x = -12 + i * 4;
      box('metal', x, 0, 0, 4, 2.5, 0.1, C(0x2f72b4), 'FBLRT');
    }
    cobb(0, 0, 24, 0.4);
    front(NB, nb(-6549), 12);
    for (const x of [-7, -3.4, 0.4, 4.2]) a.stall(x, rr(-0.4, 0.6));
    a.cart(8, 0, 0.1);
    a.umbrella(-9, 0.3);
    a.umbrella(2.4, 1.6);
    a.heap(9.5, -5, 2.2, 1, C(0xd9b98c));
    a.sacks(-5, -2.4);
    a.crates(5.5, -2);
    along(NB, nb(-6553), 13.6);
    post('hoard', 5.6, 2.8, 3, { two: true });
    along(NB, nb(-6530), 13);
    bigBoard('bbA', 13, 5.2, 9.5, 'bbB');
    front(NB, nb(-6612), 19);
    a.fence(-17, 9, 0, 2.3);
    front(NB, nb(-6614), 11);
    a.market(12);
    // towers on the site
    const T2 = (e, n, r, w, d, fl, m, col, cr2, netTop) => {
      at(e, n, r);
      const h = fl * 3.3;
      if (m === 'x_net') {
        TW('x_net', w + 1.4, d + 1.4, h * 0.9, C(col));
        TW('x_conc', w, d, h, C(0xcfccc4));
      } else {
        TW(m, w, d, h, C(col));
        sides(w, d, len => {
          for (let x = -len / 2 + 3.6; x < len / 2; x += 7.2) box('paint', x, 0, 0.3, 2.2, h, 0.6, C(col, 1.02), 'FLR');
          for (let y = 3.3 * 6; y < h; y += 3.3 * 6) box('paint', 0, y, 0.25, len, 0.4, 0.5, C(0xcfc6b2), 'FLRTU');
        });
        box(m, 0, h, 0, w * 0.4, 5, d * 0.5, C(col), 'FBLRT', [0, 0, 0.8, 0.4]);
      }
      cobb(0, 0, w, d);
      if (cr2) {
        sub(w / 2 + 2.4, 0);
        crane(h + 14, 30, cr2);
      }
    };
    T2(2175, -6622, -0.45, 62, 22, 10, 'x_net', 0xffffff, 1.9);
    frameKeep(() => {
      sub(-33.4 - 0, 0);
    });
    T2(2168, -6568, -0.45 + Math.PI / 2, 40, 20, 12, 'x_net', 0xe9fff4, 0);
    {
      const f = at(2175, -6622, -0.45);
      const y = 25;
      sub(-31.8, 0, -Math.PI / 2);
      wall(X, -9, 9, y - 3.5, y + 1.2, 0.12, V.topout, WH);
    }
    T2(2248, -6655, -0.4, 46, 20, 14, 'x_net', 0xf2fff8, 0.7);
    T2(2262, -6560, -0.4, 34, 20, 24, 'x_apt', 0xf4efe2);
    T2(2300, -6500, -0.4, 36, 20, 27, 'x_apt', 0xe9e7e2);
    T2(2215, -6470, -0.3, 44, 18, 9, 'x_apt', 0xf6f2e8);
    T2(2345, -6610, -0.4, 30, 22, 30, 'x_hotel', 0xeef0f0);
  }
  a.row(NB, nb(-6512), nb(-6124), {
    ...OPT,
    fixed: [
      { s: nb(-6330), len: 38, set: 11, fn: a.petrol },
      {
        s: nb(-6225),
        len: 30,
        set: 13,
        fn: () =>
          a.block(26, 15, 6, {
            wall: 0xe4e9ec,
            trim: 0xffffff,
            acc: 0x2f6f9f,
            cell: 'bApt',
            ground: 'gStore',
            balc: 1,
            rail: 'rGlass',
          }),
      },
    ],
  });
  {
    // -6100: side road east, corner row with pointed red gables
    const P6 = ST[6][0];
    gN.push([nb(-6100), 9.5]);
    strip(P6, 6, 118, -4.9, -4.55, 0.13, 'paint', KERB, { k: 3 });
    strip(P6, 6, 118, 4.55, 4.9, 0.13, 'paint', KERB, { k: 3 });
    face(P6, 6, 118, 4.55, 0, 0.13, 'paint', KERB, -1);
    face(P6, 6, 118, -4.55, 0, 0.13, 'paint', KERB, 1);
    strip(P6, 8, 118, 4.9, 7.4, 0.12, 'x_brick', BR);
    strip(P6, 8, 118, -7.4, -4.9, 0.12, 'x_brick', BR);
    const n = 5,
      w = 4.7;
    front(NB, nb(-6072), E0 + 17);
    const pal = [0xf3dc93, 0xf5f2e6, 0x9fd0c6, 0xf3dc93, 0xf5f2e6];
    const base = {
      trim: 0xf4f1e8,
      proj: 1,
      gf: 4,
      par: 0.35,
      sh: 1,
      depth: 15,
      rail: 'rBars',
      style: 0,
      n: 2,
      up: 'uSlide',
    };
    const nor = Math.sign(W(1, 0, 0)[2] - W(0, 0, 0)[2]) < 0;
    for (let i = 0; i < n; i++) {
      const x0 = (-n * w) / 2 + i * w,
        xc = x0 + w / 2,
        c = pal[nor ? i : n - 1 - i];
      a.shophouse(x0, w, {
        ...base,
        wall: c,
        acc: 0xb7432f,
        up: i % 2 ? 'uGrille' : 'uSlide',
        sign: [20, 11, 19, 23, 16][i],
        sl: !i,
        sr: i === n - 1,
      });
      if (i % 2 === 0) {
        const y = 10.9,
          r = C(0xa9372b),
          H2 = 3.1,
          e = w / 2 + 0.25;
        quad(
          'paint',
          [xc - w / 2, y, 0.15],
          [xc + w / 2, y, 0.15],
          [xc, y + H2 - 0.3, 0.15],
          [xc, y + H2 - 0.3, 0.15],
          [0, 0, 1.5, 1],
          C(c),
        );
        quad(
          'paint',
          [xc + w / 2, y, -7],
          [xc - w / 2, y, -7],
          [xc, y + H2 - 0.3, -7],
          [xc, y + H2 - 0.3, -7],
          [0, 0, 1.5, 1],
          C(c),
        );
        quad(
          'fac',
          [xc + e, y - 0.25, 0.6],
          [xc + e, y - 0.25, -7.3],
          [xc, y + H2, -7.3],
          [xc, y + H2, 0.6],
          U.tile,
          r,
        );
        quad(
          'fac',
          [xc - e, y - 0.25, -7.3],
          [xc - e, y - 0.25, 0.6],
          [xc, y + H2, 0.6],
          [xc, y + H2, -7.3],
          U.tile,
          r,
        );
        for (const s of [-1, 1])
          beam('paint', [xc + s * e, y - 0.3, 0.62], [xc, y + H2, 0.62], 0.09, 0.09, 4, C(0xf4f1e8));
        wall('fac', xc - 0.6, xc + 0.6, y + 0.35, y + 1.55, 0.17, U.uGrille, WH);
      }
    }
    cobb(0, -7.5, n * w, 15);
    frameKeep(() => {
      sub(nor ? (-n * w) / 2 : (n * w) / 2, -7.5, nor ? -Math.PI / 2 : Math.PI / 2);
      for (const y of [4.2, 7.5]) {
        box('paint', 0, y, 0.5, 13, 0.16, 1, C(0xf4f1e8), 'FLRTU');
        quad(
          'fac',
          [-6.5, y + 0.16, 0.96],
          [6.5, y + 0.16, 0.96],
          [6.5, y + 1.1, 0.96],
          [-6.5, y + 1.1, 0.96],
          [U.rBars[0], U.rBars[1], U.rBars[2], U.rBars[3]],
          WH,
        );
        wall('fac', -6, 0, y + 0.16, y + 3.2, 0.05, U.uGreen, C(0xf3dc93));
        wall('fac', 0, 6, y + 0.16, y + 3.2, 0.05, U.uBrown, C(0xf3dc93));
      }
    });
    // steel porch, half finished, and cars in front
    const pc = C(0x596066);
    for (const x of [-11, -5.5, 0, 5.5, 11]) {
      for (const z of [3.2, 8]) box('paint', x, 0, z, 0.18, 5.2, 0.18, pc, 'FBLR');
      beam('paint', [x, 5.2, 0], [x, 5.2, 8.6], 0.07, 0.07, 4, pc);
      beam('paint', [x, 4.6, 3.2], [x, 5.2, 8], 0.04, 0.04, 4, pc);
    }
    for (const z of [1.5, 3.2, 5.6, 8, 8.6]) beam('paint', [-11.4, 5.24, z], [11.4, 5.24, z], 0.06, 0.06, 4, pc);
    a.sheet(-11.6, -1, 5.75, 0.2, 5.3, 8.8, C(0xb9c0c4));
    flat('x_lot', -14, 14, 0, 13.2, 0.06, 0, FORE);
    carRow(-9.5, 8, 10.6, Math.PI, 2.7, 0.9);
    a.heap(5, 5.5, 1.6, 0.8, C(0xb9764a));
    at(2109.6, -6091.2, 0.2);
    a.cart(0, 0, 1.2);
    a.umbrella(0.2, 0.4);
    front(P6, 40, -11);
    frameKeep(() => {
      a.run(4, { low: true, tight: true });
    });
    front(P6, 78, -11);
    a.run(6, { tight: true });
    front(P6, 43, 9.4);
    for (let i = 0; i < 9; i++) {
      box('paint', -22 + i * 6, 0, 0, 5.8, 2.1, 0.18, C(0x9b9a95));
      box('paint', -25 + i * 6, 0, 0, 0.3, 2.4, 0.3, C(0xb1afa8));
    }
    cobb(2, 0, 54, 0.4);
    front(P6, 60, 26);
    a.warehouse(46, 16, 6.5, { roof: 0x7b4a3a, wall: 0xe8ddc0 });
    front(P6, 42, 6.6);
    car(2, 0, 0, Math.PI / 2, 0xf4f5f4);
    front(P6, 26, 6.4);
    box('metal', 0, 0.7, 0, 4.4, 2.3, 2, C(0xe9ebea), 'FBLRTU');
    box('paint', 3, 0.5, 0, 1.5, 1.7, 1.9, C(0xe9ebea));
    box('paint', 3.76, 1.3, 0, 0.02, 0.7, 1.6, C(0x1c262d), 'R');
    for (const x of [-1.4, 3])
      for (const z of [-0.9, 0.9]) beam('paint', [x, 0.42, z - 0.1], [x, 0.42, z + 0.1], 0.42, 0.42, 12, DARK, true);
    cobb(0.6, 0, 6.4, 2);
  }
  a.row(NB, nb(-6054), nb(-5902), {
    ...OPT,
    fixed: [
      {
        s: nb(-6030),
        len: 30,
        set: 11,
        fn: () => {
          flat('x_lot', -14, 14, -2, 9, 0.06, 0, FORE);
          frameKeep(() => {
            sub(0, -7);
            a.warehouse(26, 12, 4.4, { roof: 0xa8482f, wall: 0xe9dcc0 });
          });
          wall(X, -8, 8, 4, 7, 0.7, V.red, WH);
          back('paint', -8, 8, 4, 7, 0.6, 0, GREY);
          for (let i = 0; i < 6; i++) {
            parasol(-10 + i * 4, 4, RED, i & 1 ? RED : CRM);
            a.table(-9.8 + i * 4, 4);
          }
        },
      },
    ],
  });
  // ================================================================ NR6, left side (SB)
  const TREAD = () => {
    for (const x of [-8.4, -7.6, 6.8, 7.6, 8.4]) tyres(x, 1.6, 2 + ((R() * 4) | 0));
  };
  {
    const s = sb(-6604);
    front(SB, s, E0 + 10); // orange tyre shop with its concrete lions' pedestals, long sheds with banners
    box('paint', 0, 0, -6, 18, 5.6, 12, C(0xe8d6a4), 'BLRT');
    wall('fac', -9, -3, 0, 3.7, 0.02, U.gTools, WH);
    wall('fac', -3, 3, 0, 3.7, 0.02, U.gShutA, C(0xe8d6a4));
    wall('fac', 3, 9, 0, 3.7, 0.02, U.gTools, WH);
    for (const x of [-9, -3, 3, 9]) box('paint', x, 0, 0.1, 0.5, 3.7, 0.4, C(0xe8d6a4), 'FLR');
    wall('paint', -9, 9, 3.7, 5.6, 0.02, 0, C(0xf08a12));
    box('paint', 0, 3.6, 1, 19, 2.3, 0.3, C(0xf08a12), 'FBLRTU');
    wall(X, -7, 7, 3.75, 5.75, 1.17, V.orange, WH);
    box('paint', 0, 5.9, -5.8, 19.4, 0.3, 14, C(0xf2b21c), 'FBLRTU');
    flat('x_lot', -11, 11, 0, 4, 0.1, 0, FORE);
    TREAD();
    cobb(0, -6, 18, 12);
    for (const x of [-10.4, 10]) {
      box('paint', x, 0, 2.6, 0.9, 0.9, 0.9, C(0xd9b34a));
      lathe([[0, 0]], CONC);
      frameKeep(() => {
        sub(x, 2.6);
        lathe(
          [
            [0.3, 0.9],
            [0.42, 1.2],
            [0.2, 1.6],
            [0.3, 1.8],
            [0, 2.1],
          ],
          C(0xd9b34a),
          9,
        );
      });
    }
    front(SB, sb(-6572), E0 + 11);
    openShed(46, 14, 4.4, [0, 1, 2, 3, 4, 5]);
    car(0, -16, -4, 0, 0xf1f1ee, false);
    car(1, -8.5, -5, 0, 0x2b2f33, false);
    car(2, 7, -5, Math.PI, 0xf4f5f4, false);
    car(3, 15, -4, 0, 0x7a1f22, false);
    for (const x of [-21, -20, -3, -2, 2, 20.6]) tyres(x, 1.8, 3 + ((R() * 3) | 0));
    for (const x of [-12, 11]) {
      box('paint', x, 0, 1.8, 2.6, 0.1, 0.6, STEEL);
      for (let k = 0; k < 4; k++) {
        box('paint', x, 0.5 * k + 0.1, 1.8, 2.6, 0.05, 0.5, STEEL, 'FBLRTU');
        for (let q = 0; q < 9; q++)
          cyl(
            x - 1.15 + q * 0.28,
            0.5 * k + 0.15,
            1.8,
            0.09,
            0.07,
            0.34,
            6,
            C(pick([0x2f6b3a, 0x1b1c1e, 0xc7202b, 0xd9a22b])),
          );
      }
    }
    parasol(18, 3.4, C(0xc8547a), CRM);
    a.table(18.2, 3.4);
    car(1, 0, 6.2, Math.PI / 2, 0xf4f5f4);
    front(SB, sb(-6531), E0 + 16);
    a.block(24, 16, 3, {
      wall: 0xe9e7e0,
      trim: 0xffffff,
      acc: 0x8f979c,
      cell: 'uBand',
      ground: 'gShutA',
      balc: 1,
      rail: 'rGlass',
    });
    for (const x of [-9, -3, 3, 9]) box('paint', x, 10.8, -3, 0.16, 3, 0.16, STEEL, 'FBLR');
    box('metal', 0, 13.8, -6, 22, 0.14, 9, C(0x3f8f8a), 'FBLRTU');
    wall(X, -8, 8, 4.1, 6.9, 0.7, V.red, WH);
    back('paint', -8, 8, 4.1, 6.9, 0.6, 0, GREY);
    flat('x_lot', -14, 14, 6, 7.5, 0.07, 0, FORE);
    front(SB, sb(-6502), E0 + 5);
    flat('x_lot', -15, 15, -22, 4, 0.062, 0, LOT);
    carRow(-13, 10, -3.4, 0, 2.9, 0.85);
    bays(-14.5, 10, -6, -0.8, 0.07, 2.9);
    carRow(-13, 10, -15, Math.PI, 2.9, 0.7);
    front(SB, sb(-6502), E0 + 28);
    openShed(28, 10, 3.6, [4, 1, 5], {});
    gS.push([sb(-6502), 6]);
    at(1978, -6548, 0.53 + Math.PI / 2);
    a.block(46, 16, 8, {
      wall: 0xdcdedd,
      trim: 0xf0f1ef,
      acc: 0x7f8b92,
      cell: 'bOffice',
      ground: 'gShutA',
      balc: 1,
      alt: 1,
      rail: 'rGlass',
    });
    at(1938, -6602, 0.53 + Math.PI / 2);
    a.block(40, 16, 7, {
      wall: 0xcfd2d0,
      trim: 0xe3e4e0,
      acc: 0x6f7a80,
      cell: 'bApt',
      ground: 'gShutA',
      balc: 1,
      rail: 'rBars',
    });
  }
  {
    front(SB, sb(-6116), E0 + 24);
    const w = 44,
      bays3 = 11,
      d = 17; // yellow six-storey hotel
    a.block(w, d, 6, { wall: 0xf0c860, trim: 0xf7e6b4, acc: 0xc98f2e, cell: 'sPlain', ground: 'uCurtain', bay: 4 });
    for (let k = 1; k < 6; k++)
      for (let i = 0; i < bays3; i++) {
        const x = -w / 2 + ((i + 0.5) * w) / bays3,
          y = 4 + (k - 1) * 3.4;
        box('paint', x, y + 1, -0.46, 1.9, 1.7, 0.1, C(0xfbf6e6), 'F');
        wall('fac', x - 0.82, x + 0.82, y + 1.1, y + 2.6, -0.38, U.uCurtain, WH);
        box('paint', x, y + 0.88, -0.3, 2.2, 0.12, 0.5, C(0xfbf6e6), 'FLRTU');
        box('paint', x, y + 2.75, -0.3, 2.2, 0.14, 0.5, C(0xfbf6e6), 'FLRTU');
        if ((i + k) % 3 === 0) box('fac', x + 0.3, y + 0.3, -0.2, 0.8, 0.5, 0.4, WH, 'FLRTU', U.sPlain);
      }
    wall(X, -9, 9, 21.6, 24.1, 0.1, V.hotel6, WH);
    box('paint', 0, 21.5, 0, 18.2, 2.7, 0.12, C(0x7c4a12), 'BLRTU');
    box('paint', 0, 4, 3, 12, 0.4, 6, C(0xf7e6b4), 'FBLRTU');
    for (const x of [-5.4, 5.4]) box('paint', x, 0, 5.4, 0.5, 4, 0.5, C(0xf0c860), 'FBLR');
    flat('x_lot', -22, 22, 0, 17, 0.062, 0, LOT);
    carRow(-20, 6, 11, 0, 2.9, 0.8);
    carRow(6, 5, 11, 0, 2.9, 0.7);
    for (const [x, z] of [
      [-14, 5],
      [16, 5],
    ]) {
      parasol(x, z, C(0x5b3b9c), C(0x4c2f88));
      a.table(x, z);
    }
    gS.push([sb(-6116), 6]);
    front(SB, sb(-6079), E0 + 7.5); // restaurant sheds with red umbrellas
    for (const [x, l, rf, st] of [
      [-7.5, 14, 0xa65a44, 0x4d86b8],
      [7.5, 14, 0x9aa1a3, 0x3f9b5c],
    ]) {
      a.sheet(x - l / 2, x + l / 2, 4.6, -9, 3.4, 0, C(rf));
      quad(
        'metal',
        [x - l / 2, 4.55, -9],
        [x + l / 2, 4.55, -9],
        [x + l / 2, 3.35, 0],
        [x - l / 2, 3.35, 0],
        [0, 0, 7, 4],
        C(0x5f5a52),
      );
      a.awning(x - l / 2, x + l / 2, 3.3, 2.6, C(st), true);
      box('paint', x, 3.2, 0.06, l, 0.5, 0.1, C(st), 'FBLRTU');
      for (let i = 0; i < 3; i++)
        wall(
          'fac',
          x - l / 2 + (i * l) / 3,
          x - l / 2 + ((i + 1) * l) / 3,
          0,
          3.4,
          -4.4,
          U[['gCafe', 'gHalf', 'gStore'][i]],
          WH,
          C(0xffffff, 0.7),
        );
      for (const s of [-1, 1]) side('metal', x + (s * l) / 2, -9, 0, 0, 3.4, s, 0, C(0xb0a893));
      back('metal', x - l / 2, x + l / 2, 0, 4.5, -9, 0, C(0xa5acaf));
      for (let i = 0; i < 4; i++)
        box('paint', x - l / 2 + 0.1 + (i * (l - 0.2)) / 3, 0, -0.1, 0.12, 3.4, 0.12, C(0x7a6248), 'FBLR');
      for (let i = 0; i < 3; i++) a.table(x - 4.4 + i * 4.2, -1.8);
      cobb(x, -6.7, l, 4.6);
    }
    for (const x of [-10, -5.5, 0.5, 5, 10.5]) {
      parasol(x, 3.8, RED, x > 0 ? C(0xe8722e) : RED, 1.7);
      a.table(x + 0.2, 3.9);
    }
    for (const x of [-13, -2.4, 13]) {
      a.chair(x, 4, 0.4, RED);
      a.chair(x + 0.6, 4.2, -0.3, RED);
    }
    for (let i = 0; i < 5; i++) a.scooter(-14 + i * 1, 5.4, rr(-0.3, 0.3));
    front(SB, sb(-6046), E0 + 6);
    flat('x_lot', -16, 16, -18, 3, 0.062, 0, LOT);
    carRow(-13.6, 10, -4, 0, 2.9, 0.85);
    front(SB, sb(-6046), E0 + 25);
    openShed(30, 10, 3.8, [3, 0, 2]);
    front(SB, sb(-6032), E0 + 9);
    for (const x of [-3, 3]) box('paint', x, 0, -0.2, 0.2, 7.6, 0.2, STEEL);
    box('paint', 0, 4, -0.1, 9, 3.2, 0.2, C(0x5b6266), 'BLRTU');
    wall(X, -4.5, 4.5, 4, 7.2, 0.02, V.green, WH);
    cobb(0, -0.2, 7, 0.5);
    gS.push([sb(-6046), 6]);
  }
  a.row(SB, sb(-6022) - 0 < sb(-5902) ? 0 : sb(-5902), sb(-6022), OPT);
  a.row(SB, sb(-6150), sb(-6484), {
    ...OPT,
    fixed: [
      {
        s: sb(-6290),
        len: 34,
        set: 14,
        fn: () =>
          a.block(30, 16, 5, {
            wall: 0xf2e6cd,
            trim: 0xffffff,
            acc: 0xa85b3a,
            cell: 'bHotel',
            ground: 'gCafe',
            balc: 1,
            rail: 'rGold',
            sign: 'hotel',
          }),
      },
      { s: sb(-6400), len: 24, set: 12, fn: () => a.construction(20) },
    ],
  });
  a.row(SB, sb(-6620), sb(-7022), {
    ...OPT,
    fixed: [
      {
        s: sb(-6760),
        len: 52,
        set: 15,
        fn: () =>
          a.block(46, 12, 4, {
            wall: 0xeef0ee,
            trim: 0xfaf6ea,
            acc: 0x2f6a8f,
            cell: 'bSchool',
            ground: 'bSchool',
            pitched: 1,
            sign: 'school',
          }),
      },
      {
        s: sb(-6990),
        len: 44,
        set: 13,
        fn: () => {
          flat('x_lot', -22, 22, 0, 8, 0.062, 0, LOT);
          openShed(40, 14, 4.6, [5, 0, 3, 1, 2]);
          carRow(-17, 12, 4.4, 0, 2.95, 0.8);
        },
      },
    ],
  });
  gS.push([sb(-6990), 5]);

  // ---- NR6 strips: pavements, concrete forecourts, poles, billboards, signs, signals
  strip(NB, nb(-7000), NB.length, 9, 18.5, 0.045, 'x_lot', FORE, { k: 6 });
  strip(SB, 0, sb(-7025), 9, 18.5, 0.045, 'x_lot', FORE, { k: 6 });
  pavement(NB, 24, NB.length, gN);
  pavement(SB, 0, sb(-7036), gS);
  poly(
    [
      [1764, -7080],
      [1772, -7071.5],
      [1783, -7063.5],
      [1787, -7068],
      [1783, -7078],
      [1776, -7097],
      [1770, -7096],
      [1764.5, -7092],
    ],
    0.13,
    'x_brick',
    BR,
    { edge: KERB },
  );
  poly(
    [
      [1783, -7063],
      [1797, -7053.5],
      [1815, -7061],
      [1833, -7083],
      [1789, -7074],
    ],
    0.05,
    'x_lot',
    FORE,
    { k: 6 },
  );
  at(1770, -7084, 1);
  clusterLamp(8.4);
  at(1778, -7074, 2.2);
  clusterLamp(8.4);
  at(1773.5, -7090, -2);
  post('dirR', 3.6, 1.8, 2.4, { two: true });
  const hitGap = (g, m) => s => g.some(([c, h]) => Math.abs(s - c) < h + m);
  a.powerLine(NB, nb(-6990), NB.length, 9.3, { step: 38, skip: hitGap(gN, 1) });
  a.powerLine(SB, 6, sb(-7024), 9.3, { step: 38, skip: hitGap(gS, 0) });
  for (const [P, s, off, id, w, h, y, id2] of [
    [NB, nb(-6880), 13.4, 'bbB', 11, 4.4, 8, 'bbC'],
    [NB, nb(-6700), 13.4, 'bbC', 11, 4.4, 8, 'bbA'],
    [NB, nb(-6385), 13.4, 'bbB', 11, 4.4, 8, 'bbA'],
    [NB, nb(-6170), 13.4, 'bbA', 11, 4.4, 8, 'bbC'],
    [SB, sb(-6660), 13.4, 'bbA', 11, 4.4, 8, 'bbB'],
    [SB, sb(-6440), 13.4, 'bbC', 11, 4.4, 8, 'bbB'],
    [SB, sb(-6860), 13.4, 'bbB', 11, 4.4, 8, 'bbC'],
    [SB, sb(-6200), 13.4, 'bbC', 11, 4.4, 8, 'bbA'],
    [SB, sb(-5960), 13.4, 'bbA', 11, 4.4, 8, 'bbB'],
    [NB, nb(-5960), 13.4, 'bbC', 11, 4.4, 8, 'bbB'],
  ]) {
    along(P, s, off);
    bigBoard(id, w, h, y, id2);
  }
  along(NB, nb(-6975), 6.7);
  sub(1.1, 0);
  post('dirN', 3.8, 1.9, 2.6, { two: true });
  along(SB, sb(-6900), 7.8);
  post('dirR', 3.8, 1.9, 2.6, { two: true });
  for (const [P, n] of [
    [NB, -6122],
    [SB, -6078],
  ]) {
    along(P, sN(P, n), 6.3);
    post('cross', 0.8, 0.8, 2.3);
  }
  for (const [P, n] of [
    [NB, -6148],
    [SB, -6050],
  ])
    a.diamond(P, sN(P, n), 'wPed');
  for (const [P, n] of [
    [NB, -6940],
    [SB, -5930],
    [NB, -6480],
    [SB, -6700],
  ]) {
    along(P, sN(P, n), 6.3);
    post('lim', 0.75, 0.75, 2.3);
  }
  a.signal(NB, jN - 8.4, 6.7, 5);
  a.signal(SB, sb(-6100) - 1, 6.7, 5);
  for (const P of [NB, SB])
    for (let s = 90; s < P.length - 20; s += rr(30, 62)) {
      if (hitGap(P === NB ? gN : gS, 5)(s) || Math.abs(-P.at(s).z + 6100) < 26 || (P === SB && s > sb(-7000))) continue;
      along(P, s, 9.9);
      const u = a.S['v' + ((R() * 10) | 0)],
        h = rr(2.1, 3),
        w = h / 2,
        y = rr(1.8, 2.7);
      cyl(0, 0, 0, 0.06, 0.06, y, 6, GREY, false);
      wall('sign', -w / 2, w / 2, y, y + h, 0.09, u, WH);
      back('sign', -w / 2, w / 2, y, y + h, -0.09, u, WH);
      box('paint', 0, y, 0, w, h, 0.17, C(0x9a9d9e), 'LRTU');
      ccir(0, 0, 0.2);
    }
  // side road fronts
  a.row(ST[1][0], 178, 198, { half: 5, setback: [6, 8], low: true });
  for (const [i, s0, s1] of [
    [2, 60, 168],
    [3, 66, 145],
  ]) {
    const P = ST[i][0],
      Q = L.path([...L.STUBS[i][0]].reverse());
    a.row(P, s0, s1, { half: ST[i][1] / 2, setback: [6.5, 8], low: true, mix: [0.05, 0.2, 0.3, 1] });
    a.row(Q, Q.length - s1, Q.length - s0, {
      half: ST[i][1] / 2,
      setback: [6.5, 8],
      low: true,
      mix: [0.05, 0.2, 0.3, 1],
    });
  }

  // ================================================================ back rows: whatever plot is still free gets houses, sheds or a small block
  const fineLen = a.chunks.map(c => Object.fromEntries(Object.entries(c).map(([k, b]) => [k, b.j?.length ?? 0]))); // back rows need no close-up detail
  {
    const roadsP = [[NB, 5.25], [SB, 5.25], [CP, 6.5], ...ST.map(([p, w]) => [p, w / 2])],
      cols = a.colliders.slice(),
      S1 = 36;
    const free = (x, z, r) => {
      if (Math.hypot(x - RX, z - RZ) < 82 + r) return false;
      for (const [p, h] of roadsP) if (p.nearest(x, z).d < h + r + 6) return false;
      for (const c of cols) {
        if (c.type === 'circle') {
          if (Math.hypot(c.x - x, c.z - z) < r + c.r) return false;
          continue;
        }
        const dx = x - c.x,
          dz = z - c.z,
          q = Math.cos(c.rot),
          s = Math.sin(c.rot),
          lx = Math.max(0, Math.abs(dx * q - dz * s) - c.hw),
          lz = Math.max(0, Math.abs(dx * s + dz * q) - c.hd);
        if (lx * lx + lz * lz < r * r) return false;
      }
      return !L.inPoly(x, z, L.RIVER_W) && !L.inPoly(x, z, L.RIVER_E);
    };
    for (let e = 1430; e < 2330; e += S1)
      for (let n = -7390; n < -5905; n += S1) {
        const x = e,
          z = -n,
          dN = Math.min(NB.nearest(x, z).d, SB.nearest(x, z).d),
          dR = Math.hypot(x - RX, z - RZ),
          d = Math.min(dN, dR - 60);
        if (d > 175) continue;
        if (d < 28) continue;
        world(x, z);
        const big = free(x, z, 15);
        if (!big && !free(x, z, 9)) continue;
        flat('soil', x - S1 / 2, x + S1 / 2, z - S1 / 2, z + S1 / 2, 0.03, 0, C(pick([0xb0a68f, 0xa79f8c, 0xb5ac98])));
        const far = d > 95;
        at(x, -z, NB.at(NB.nearest(x, z).s).heading + (R() < 0.5 ? Math.PI / 2 : -Math.PI / 2) + rr(-0.06, 0.06));
        const k = R();
        if (!big) {
          a.villa(9, 10, 1 + ((R() * 2) | 0), pick([0xa04a34, 0x8f9aa0, 0x7d5140]), pick(a.WALLS), true);
          cobb(0, 0, 9, 10);
        } else if (k < 0.34) {
          for (const [i, j] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ])
            frameKeep(() => {
              sub(i * 7, j * 7.4, rr(-0.05, 0.05));
              a.villa(
                rr(8, 11),
                rr(9, 11),
                1 + ((R() * 2.6) | 0),
                pick([0xa04a34, 0xb2583c, 0x8f9aa0, 0x7d5140, 0x9d4a38]),
                pick(a.WALLS),
                far,
              );
            });
          cobb(0, 0, 25, 25);
        } else if (k < 0.56) {
          a.warehouse(rr(20, 27), rr(14, 20), rr(4.5, 7), {});
        } else if (k < 0.86) {
          sub(0, 7);
          a.block(rr(20, 26), 14, 3 + ((R() * 4) | 0), {
            wall: pick(a.WALLS),
            trim: 0xf4f1e8,
            acc: pick(a.ACC),
            cell: pick(['bApt', 'bOffice', 'bHotel', 'uBand']),
            ground: 'gShutA',
            balc: !far && R() < 0.6,
            rail: 'rBars',
          });
        } else {
          a.house(10, 11, 2);
          a.heap(9, 6, 2.4, 1.1, C(0xb9764a));
        }
      }
  }

  a.chunks.forEach((c, i) => {
    for (const [k, b] of Object.entries(c)) if (b.j) b.j.length = Math.min(b.j.length, fineLen[i][k] ?? 0);
  });
  finishCustom(a);
}
// Turn the buffers of the extra materials into a few meshes: everything per material, cars and pavers in four stretches.
function finishCustom(a) {
  const split = { x_car: 4, x_brick: 2 };
  for (const [name, m] of Object.entries(MAT.m)) {
    const n = split[name] || 1;
    for (let k = 0; k < n; k++) {
      const B = a.chunks
        .filter((c, i) => c[name] && Math.min(n - 1, ((Math.min(i, 7) * n) / 8) | 0) === k)
        .map(c => c[name]);
      if (!B.length) continue;
      const nv = B.reduce((s, b) => s + b.p.length / 3, 0),
        ni = B.reduce((s, b) => s + b.i.length, 0),
        P = new Float32Array(nv * 3),
        N = new Float32Array(nv * 3),
        T = new Float32Array(nv * 2),
        Cc = new Float32Array(nv * 3),
        I = new Uint32Array(ni);
      let v = 0,
        q = 0;
      for (const b of B) {
        P.set(b.p, v * 3);
        N.set(b.n, v * 3);
        T.set(b.t, v * 2);
        Cc.set(b.c, v * 3);
        for (let i = 0; i < b.i.length; i++) I[q + i] = b.i[i] + v;
        v += b.p.length / 3;
        q += b.i.length;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(T, 2));
      g.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      g.computeBoundingSphere();
      const me = new THREE.Mesh(g, m);
      me.name = `seg1_${name}_${k}`;
      me.castShadow = !['x_brick', 'x_slab', 'x_asph', 'x_lot', 'x_lawn', 'x_glass'].includes(name);
      me.receiveShadow = true;
      me.matrixAutoUpdate = false;
      a.group.add(me);
    }
    for (const c of a.chunks) delete c[name];
  }
}
