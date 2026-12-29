// National Road 6 between north -5900 and -4000: garage and hospital tower, restaurant hall, the junction with
// Sovann Machar Boulevard, the machinery dealer and the white villa. Everything else on the way is filled by the toolkit.
import * as THREE from 'three';
import * as L from '../../core/layout.js';
import { street } from './roadside.js';
import { canvas } from '../../core/kit.js';
import { weather } from '../../render/detail.js';
import { makeHatchLow, makeTuktukLow } from '../../vehicles/cars.js';

const N0 = -5900,
  N1 = -4000,
  TAU = Math.PI * 2;
// openings in the median, [from, to] in north coordinates: no planting and no kerb here
export const GAPS = [
  [-4958, -4940],
  [-4768, -4731],
  [-4312, -4288],
];
const cut = (pts, a, b) => {
  // part of a polyline between two north coordinates
  const up = pts[pts.length - 1][1] > pts[0][1],
    lo = up ? a : b,
    hi = up ? b : a,
    o = [],
    sg = up ? 1 : -1;
  const at = n => {
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i],
        q = pts[i + 1];
      if ((p[1] - n) * (q[1] - n) <= 0 && p[1] !== q[1])
        return [p[0] + ((q[0] - p[0]) * (n - p[1])) / (q[1] - p[1]), n];
    }
  };
  o.push(at(lo));
  for (const p of pts) if ((p[1] - lo) * sg > 0.01 && (hi - p[1]) * sg > 0.01) o.push(p);
  o.push(at(hi));
  return o;
};
const NBs = cut(L.NB_S, N0, N1),
  SBs = cut(L.SB_S, N0, N1);

// ------------------------------------------------------------------ own textures
const K = "'Kantumruy Pro'",
  MO = "'Moul'";
function atlas(R) {
  const S = 2048,
    uv = {},
    cv = canvas(S, S, () => {}),
    g = cv.getContext('2d');
  let x = 0,
    y = 0,
    sh = 0;
  const T = (s, cx, cy, size, color, W, font = K, w = 700, sk) => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const f = z => (g.font = `${w} ${z}px ${font}, sans-serif`);
    f(size);
    const m = g.measureText(s).width;
    if (m > W) f((size * W) / m);
    if (sk) {
      g.lineJoin = 'round';
      g.lineWidth = size * 0.09;
      g.strokeStyle = sk;
      g.strokeText(s, cx, cy);
    }
    g.fillStyle = color;
    g.fillText(s, cx, cy);
  };
  const r = (c, a, b, w, h) => {
    g.fillStyle = c;
    g.fillRect(a, b, w, h);
  };
  const grad = (w, h, a, b, c) => {
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, a);
    if (c) q.addColorStop(0.55, c);
    q.addColorStop(1, b);
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
  };
  const wear = (w, h, n = 40, a = 0.1) => {
    for (let i = 0; i < n; i++) {
      const q = R() * w,
        l = h * (0.2 + R() * 0.8);
      const k = g.createLinearGradient(0, 0, 0, l);
      k.addColorStop(0, `rgba(60,48,34,${a * R()})`);
      k.addColorStop(1, 'rgba(60,48,34,0)');
      g.fillStyle = k;
      g.fillRect(q, 0, 2 + R() * w * 0.03, l);
    }
    for (let i = 0; i < n * 3; i++) {
      g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '70,55,40'},${a * R()})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 4, 1 + R() * 3);
    }
  };
  const reg = (name, w, h, fn) => {
    if (x + w > S) {
      x = 0;
      y += sh;
      sh = 0;
    }
    if (y + h > S) console.warn('seg2 atlas full', name);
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
  const goods = [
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
    ],
    pick = a => a[(R() * a.length) | 0];
  const hills = (w, h, y0, c, k) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let i = 0; i <= w; i += 8) g.lineTo(i, y0 + Math.sin(i * k) * 14 + Math.sin(i * k * 2.7 + 2) * 9);
    g.lineTo(w, h);
    g.fill();
  };
  const tractor = (cx, cy, s) => {
    g.save();
    g.translate(cx, cy);
    g.scale(s, s);
    r('#d9541e', -30, -46, 74, 30);
    r('#b9410f', -30, -22, 74, 8);
    r('#f2eee4', -62, -104, 52, 8);
    r('#2b3138', -58, -96, 44, 46);
    r('#7fa3b5', -54, -92, 36, 38);
    r('#d9541e', -66, -52, 40, 34);
    r('#23262a', 36, -44, 8, 24);
    r('#ffe9b0', 40, -42, 6, 8);
    r('#23262a', 18, -74, 5, 28);
    for (const [a, b, q] of [
      [-44, -16, 34],
      [32, -4, 21],
    ]) {
      g.fillStyle = '#1c1d1f';
      g.beginPath();
      g.arc(a, b, q, 0, TAU);
      g.fill();
      g.fillStyle = '#e9b44a';
      g.beginPath();
      g.arc(a, b, q * 0.52, 0, TAU);
      g.fill();
      g.fillStyle = '#c98f2b';
      g.beginPath();
      g.arc(a, b, q * 0.2, 0, TAU);
      g.fill();
    }
    g.restore();
  };
  // --- wide gantry pictures
  reg('gRiver', 1024, 224, (w, h) => {
    grad(w, h, '#5b3a22', '#d9975a', '#c06f3b');
    g.fillStyle = 'rgba(255,220,150,.8)';
    g.beginPath();
    g.arc(770, 112, 40, 0, TAU);
    g.fill();
    hills(w, h, 128, '#6a3f24', 0.012);
    hills(w, h, 150, '#4a2c1a', 0.019);
    r('#8a5a34', 0, 172, w, 52);
    for (let i = 0; i < 60; i++) r('rgba(255,210,150,.35)', R() * w, 174 + R() * 46, 20 + R() * 60, 1.5);
    for (let i = 0; i < 5; i++) {
      const X = 560 + i * 90;
      r('#2e1b10', X, 108 + i * 5, 12, 62);
      r('#2e1b10', X - 8, 104 + i * 5, 28, 6);
    }
    T('បុរី មាត់ទន្លេ', 260, 78, 76, '#fff3d6', 480, MO, 400);
    T('RIVERSIDE BOREY', 260, 146, 42, '#ffe2a8', 460);
    wear(w, h, 60);
  });
  reg('gRent', 1024, 224, (w, h) => {
    r('#8f969b', 0, 0, w, h);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2; j++) {
        const v = (138 + R() * 18) | 0;
        r(`rgb(${v},${v + 6},${v + 10})`, i * 128 + 1, j * 112 + 1, 126, 110);
      }
    T('ទីតាំងផ្សាយពាណិជ្ជកម្ម', w / 2, 92, 56, 'rgba(236,240,242,.55)', 700);
    T('SPACE FOR RENT', w / 2, 156, 36, 'rgba(236,240,242,.5)', 600);
    wear(w, h, 90, 0.3);
  });
  reg('gGreen', 1024, 224, (w, h) => {
    grad(w, h, '#0b6b52', '#1f9a6d');
    hills(w, h, 160, '#0a5542', 0.01);
    g.fillStyle = '#ffd23c';
    g.beginPath();
    g.arc(120, 112, 76, 0, TAU);
    g.fill();
    T('៦០', 120, 118, 90, '#0b6b52', 130);
    T('សូមគោរពច្បាប់ចរាចរណ៍', 610, 82, 70, '#fff', 760);
    T('RESPECT THE TRAFFIC LAW', 610, 160, 44, '#ffe27a', 740);
    wear(w, h, 60);
  });
  reg('gMilk', 1024, 224, (w, h) => {
    grad(w, h, '#1d6fb8', '#bfe4f7');
    for (let i = 0; i < 4; i++) {
      r('#fff', 70 + i * 74, 60, 54, 150);
      r('#e0452f', 70 + i * 74, 112, 54, 46);
      r('#1c4f86', 78 + i * 74, 38, 38, 24);
    }
    T('ទឹកដោះគោ ព្រៃផ្អែម', 680, 84, 78, '#fff', 600, K, 700, '#1c4f86');
    T('PREY PHAEM FRESH MILK', 680, 164, 42, '#12406f', 600);
    wear(w, h, 50);
  });
  // --- billboards
  reg('bClinic', 640, 320, (w, h) => {
    r('#fbfaf7', 0, 0, w, h);
    r('#c7362d', 0, 0, w, 10);
    r('#c7362d', 0, h - 46, w, 46);
    T('មន្ទីរពហុព្យាបាល ទន្លេថ្មី', 270, 62, 50, '#c7362d', 490);
    T('TONLE THMEY POLYCLINIC', 270, 112, 28, '#26364a', 470);
    for (let i = 0; i < 6; i++) r('#8b949c', 60, 148 + i * 18, 210 + R() * 170, 6);
    T('ថែទាំ ២៤ ម៉ោង  •  24 HOURS', 300, h - 22, 28, '#fff', 520);
    g.fillStyle = '#e8c5a8';
    g.beginPath();
    g.arc(548, 126, 42, 0, TAU);
    g.fill();
    g.fillStyle = '#2a2020';
    g.beginPath();
    g.arc(548, 112, 46, Math.PI, 0);
    g.fill();
    g.fillStyle = '#e9f1f4';
    g.beginPath();
    g.moveTo(480, 274);
    g.quadraticCurveTo(548, 130, 616, 274);
    g.fill();
    r('#2f7fb8', 540, 186, 16, 88);
    wear(w, h, 30, 0.06);
  });
  reg('bTractor', 640, 320, (w, h) => {
    grad(w, h, '#3b7fb0', '#e6d9a8', '#a9d0de');
    hills(w, h, 196, '#6f9a45', 0.013);
    r('#8a6a35', 0, 236, w, 84);
    for (let i = 0; i < 40; i++) r('rgba(60,40,15,.35)', R() * w, 238 + R() * 80, 30 + R() * 60, 2);
    tractor(178, 270, 1.75);
    g.save();
    g.translate(450, 70);
    g.rotate(-0.05);
    T('គ្រឿងចក្រកសិកម្ម', 0, 0, 52, '#fff', 340, K, 700, '#a33310');
    T('ស្រូវមាស', 0, 66, 66, '#ffe03a', 330, MO, 400, '#a33310');
    g.restore();
    r('#c43d12', 0, h - 52, w, 52);
    T('SROV MEAS  •  TRACTORS & HARVESTERS', w / 2, h - 25, 30, '#fff', 600);
    wear(w, h, 30, 0.06);
  });
  // --- facade cells
  reg('tower', 256, 256, (w, h) => {
    r('#eef0f1', 0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const q = g.createLinearGradient(0, 70, 40, 200);
      q.addColorStop(0, '#7fa9c9');
      q.addColorStop(0.5, '#24527f');
      q.addColorStop(1, '#1b3f66');
      g.fillStyle = q;
      g.fillRect(i * 64 + 12, 66, 40, 124);
      r('#dfe3e6', i * 64 + 31, 66, 2, 124);
      r('rgba(0,0,0,.3)', i * 64 + 12, 66, 40, 5);
      r('#cfd4d7', i * 64 + 8, 190, 48, 5);
    }
    r('#c4cacd', 0, 0, w, 3);
    wear(w, h, 14, 0.1);
  });
  // --- signs
  reg('restB', 1024, 128, (w, h) => {
    grad(w, h, '#23306e', '#141d4c');
    g.strokeStyle = '#c79a3a';
    g.lineWidth = 5;
    g.strokeRect(7, 7, w - 14, h - 14);
    T('ភោជនីយដ្ឋាន ស្រះឈូក សម្លម្ជូរ ត្រីដុត', w / 2, 52, 60, '#e2563f', 950, MO, 400, '#f1c84b');
    T('SRAS CHHOUK RESTAURANT', w / 2, 104, 24, '#f1d27a', 700);
    wear(w, h, 50, 0.12);
  });
  reg('pharm', 512, 176, (w, h) => {
    r('#e9edf0', 0, 0, w, h);
    g.strokeStyle = '#a9b7c2';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    r('#7fa9d6', 38, 66, 96, 32);
    r('#7fa9d6', 70, 34, 32, 96);
    T('ឱសថស្ថាន', 320, 62, 66, '#8fa3b6', 340);
    T('បុប្ផា សុខភាព  PHARMACY', 320, 128, 34, '#8fa3b6', 340);
    wear(w, h, 40, 0.2);
  });
  reg('garR', 512, 72, (w, h) => {
    r('#b3221f', 0, 0, w, h);
    T('លាងឡាន ប្តូរប្រេងម៉ាស៊ីន ជួសជុល', w / 2, 38, 38, '#ffe9b8', 490);
    wear(w, h, 30, 0.16);
  });
  reg('garG', 512, 72, (w, h) => {
    r('#2c6b3f', 0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      r('#dfe8da', 14 + i * 126, 10, 104, 52);
      r(pick(goods), 20 + i * 126, 16, 36, 40);
      r('#5d7a62', 64 + i * 126, 20, 46, 6);
      r('#5d7a62', 64 + i * 126, 34, 38, 5);
    }
    wear(w, h, 30, 0.16);
  });
  reg('hosp', 512, 96, (w, h) => {
    r('#ffffff', 0, 0, w, h);
    r('#1b5fa8', 20, 34, 60, 22);
    r('#1b5fa8', 39, 15, 22, 60);
    T('មន្ទីរពេទ្យ ទន្លេថ្មី', 296, 32, 44, '#1b5fa8', 400);
    T('TONLE THMEY HOSPITAL', 296, 74, 28, '#1b5fa8', 400);
  });
  reg('red1', 384, 160, (w, h) => {
    r('#c21d24', 0, 0, w, h);
    r('#fff', 14, 20, 96, 96);
    r('#c21d24', 26, 34, 72, 12);
    r('#c21d24', 26, 56, 72, 12);
    r('#c21d24', 26, 78, 50, 12);
    T('ម៉ាត តូច', 250, 52, 66, '#fff', 250);
    T('ភេសជ្ជៈ ទឹកកក ត្រជាក់', 250, 112, 30, '#ffe27a', 250);
    T('COLD DRINKS & ICE', 190, 142, 20, '#fff', 340);
    wear(w, h, 30, 0.14);
  });
  reg('hallF', 512, 72, (w, h) => {
    r('#2c6fae', 0, 0, w, h);
    T('ផ្សារផ្លែឈើ ជ្រោយចង្វារ', w / 2, 38, 42, '#eaf4fb', 480);
    wear(w, h, 24, 0.14);
  });
  reg('dealC', 512, 72, (w, h) => {
    r('#d8501a', 0, 0, w, h);
    T('គ្រឿងចក្រ ស្រូវមាស   SROV MEAS', w / 2, 38, 38, '#fff', 480);
  });
  reg('stone', 512, 160, (w, h) => {
    r('#34383a', 0, 0, w, h);
    for (let i = 0; i < 900; i++)
      r(`rgba(${R() < 0.5 ? '150,150,146' : '10,12,14'},${R() * 0.35})`, R() * w, R() * h, 2 + R() * 5, 1 + R() * 3);
    for (let i = 0; i <= 4; i++) r('rgba(0,0,0,.5)', i * 128, 0, 2, h);
    r('rgba(0,0,0,.5)', 0, 80, w, 2);
    T('គ្រឿងចក្រ', 230, 54, 62, '#e9c04a', 400, MO, 400, '#2a1d08');
    T('ស្រូវមាស', 320, 118, 58, '#e9c04a', 340, MO, 400, '#2a1d08');
  });
  for (let i = 0; i < 2; i++)
    reg('ban' + i, 96, 224, (w, h) => {
      grad(w, h, i ? '#b3202c' : '#c8302e', i ? '#7f1220' : '#a01a20');
      r('#fff', 10, 14, 76, 50);
      r(i ? '#1e6d9b' : '#d7a02c', 16, 20, 64, 38);
      T(i ? 'ស្វាគមន៍' : 'បុណ្យទន្លេ', 48, 94, 24, '#ffe9b0', 82);
      T(i ? 'WELCOME' : 'ភ្នំពេញ', 48, 126, 20, '#fff', 80);
      for (let k = 0; k < 4; k++) r('rgba(255,255,255,.55)', 14, 150 + k * 14, 40 + R() * 28, 4);
    });
  const disc = (n, f) =>
    reg(n, 128, 128, w => {
      r('#8b8f91', 0, 0, w, w);
      f(w);
    });
  disc('noEnt', w => {
    r('#d3202a', 0, 0, w, w);
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(64, 64, 59, 0, TAU);
    g.stroke();
    r('#fff', 24, 52, 80, 24);
  });
  disc('keepR', w => {
    r('#1c62b4', 0, 0, w, w);
    g.strokeStyle = '#fff';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(64, 64, 59, 0, TAU);
    g.stroke();
    g.save();
    g.translate(64, 64);
    g.rotate(Math.PI * 0.75);
    g.fillStyle = '#fff';
    g.fillRect(-9, -10, 18, 50);
    g.beginPath();
    g.moveTo(-26, -6);
    g.lineTo(0, -42);
    g.lineTo(26, -6);
    g.fill();
    g.restore();
  });
  disc('logo', w => {
    r('#d8501a', 0, 0, w, w);
    g.fillStyle = '#f3f1ea';
    g.beginPath();
    g.arc(64, 64, 56, 0, TAU);
    g.fill();
    g.fillStyle = '#3a3d40';
    g.beginPath();
    g.arc(64, 64, 47, 0, TAU);
    g.fill();
    g.fillStyle = '#f0b93a';
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        g.save();
        g.translate(64 + s * 9, 92 - i * 14);
        g.rotate(s * 0.6);
        g.beginPath();
        g.ellipse(0, 0, 6, 12, 0, 0, TAU);
        g.fill();
        g.restore();
      }
    r('#f0b93a', 62, 24, 4, 84);
  });
  disc('oval', w => {
    r('#e79a1e', 0, 0, w, w);
    g.strokeStyle = '#8a1c10';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(64, 64, 57, 0, TAU);
    g.stroke();
    T('គោដុត', 64, 52, 34, '#8a1c10', 96, MO, 400);
    T('ស៊ុប', 64, 90, 26, '#8a1c10', 80);
  });
  reg('dir', 512, 320, (w, h) => {
    r('#fff', 0, 0, w, h);
    r('#145ca8', 7, 7, w - 14, h - 14);
    T('មហាវិថី សុវណ្ណមច្ឆា', 290, 50, 40, '#fff', 380);
    T('Sovann Machar Blvd', 290, 92, 28, '#fff', 380);
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(84, 74);
    g.lineTo(40, 74);
    g.stroke();
    g.beginPath();
    g.moveTo(18, 74);
    g.lineTo(48, 52);
    g.lineTo(48, 96);
    g.fill();
    r('#fff', 24, 126, w - 48, 4);
    T('ព្រែកលៀប', 290, 172, 44, '#fff', 380);
    T('Prek Leap', 290, 214, 30, '#fff', 380);
    T('ស្ពានគីឡូម៉ែត្រ ៦  ←  Km 6 Bridge', 260, 278, 28, '#ffe27a', 470);
    g.beginPath();
    g.moveTo(60, 240);
    g.lineTo(60, 184);
    g.stroke();
    g.beginPath();
    g.moveTo(60, 152);
    g.lineTo(38, 184);
    g.lineTo(82, 184);
    g.fill();
  });
  reg('stBlue', 256, 80, (w, h) => {
    r('#fff', 0, 0, w, h);
    r('#1b4f9c', 4, 4, w - 8, h - 8);
    T('ផ្លូវបេតុង', 128, 28, 30, '#fff', 230);
    T('STREET', 128, 60, 20, '#fff', 200);
  });
  reg('drink', 256, 80, (w, h) => {
    r('#c9211f', 0, 0, w, h);
    T('ទឹកអំពៅ កាហ្វេ', 128, 30, 34, '#fff', 236);
    T('SUGAR CANE • COFFEE', 128, 62, 17, '#ffe27a', 230);
    wear(w, h, 14, 0.14);
  });
  reg('corn', 256, 160, (w, h) => {
    r('#f3e9c8', 0, 0, w, h);
    r('#2f7a3c', 0, 0, w, 40);
    T('ពោតស្ងោរ ដូងក្រអូប', 128, 22, 26, '#fff', 240);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = '#f1c22e';
      g.beginPath();
      g.ellipse(34 + i * 24, 100, 9, 36, 0.15, 0, TAU);
      g.fill();
      g.fillStyle = '#6fa23b';
      g.beginPath();
      g.ellipse(26 + i * 24, 118, 5, 26, 0.3, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#5e9a3c';
    for (const a of [186, 226]) {
      g.beginPath();
      g.arc(a, 102, 21, 0, TAU);
      g.fill();
    }
    T('1$ = 3', 206, 146, 22, '#b3261e', 90);
    wear(w, h, 14, 0.1);
  });
  reg('sideG', 256, 384, (w, h) => {
    grad(w, h, '#0f5b3e', '#0a4230');
    r('#e9e2c6', 20, 20, 216, 130);
    g.fillStyle = '#6a8f3e';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(30 + R() * 196, 60 + R() * 80, 16, 6, R() * 3, 0, TAU);
      g.fill();
    }
    T('តែបៃតង', 128, 200, 58, '#fff', 220);
    T('GREEN TEA', 128, 252, 34, '#f2dd8c', 220);
    T('ភ្នំខ្ពស់', 128, 312, 40, '#f2dd8c', 200, MO, 400);
    wear(w, h, 20, 0.1);
  });
  // --- shop interior packed with goods, hanging bags on top
  const item = (X, Y, a, b) => {
    const c = pick(goods),
      l = pick(['#f4f1e6', '#ffe27a', '#fff', '#1f3f7a', '#b3221f']),
      k = R();
    if (k < 0.4) {
      r(c, X, Y - b * 0.72, a, b * 0.72);
      r('#ddd8cc', X + a * 0.3, Y - b * 0.9, a * 0.4, b * 0.2);
      r(pick(goods), X + a * 0.26, Y - b, a * 0.48, b * 0.12);
      r(l, X, Y - b * 0.5, a, b * 0.26);
    } else if (k < 0.75) {
      r(c, X, Y - b, a, b);
      r(l, X + a * 0.12, Y - b * 0.82, a * 0.76, b * 0.3);
      r('rgba(0,0,0,.45)', X + a * 0.2, Y - b * 0.42, a * 0.6, 1.5);
      r('rgba(0,0,0,.35)', X + a * 0.2, Y - b * 0.3, a * 0.45, 1.5);
    } else {
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(X + a / 2, Y - b * 0.45, a / 2, b * 0.47, 0, 0, TAU);
      g.fill();
      r(l, X + a * 0.15, Y - b * 0.55, a * 0.7, b * 0.2);
    }
    r('rgba(255,255,255,.3)', X + 1, Y - b * 0.7, 1.4, b * 0.6);
    r('rgba(0,0,0,.4)', X + a - 1.5, Y - b * 0.8, 1.6, b * 0.8);
  };
  reg('packed', 512, 256, (w, h) => {
    grad(w, h, '#15120f', '#40352a');
    for (let k = 0; k < 5; k++) {
      const Y = 88 + k * 33;
      r('#8d7753', 0, Y, w, 3);
      r('rgba(0,0,0,.5)', 0, Y + 3, w, 4);
      for (let i = 0; i < w - 4;) {
        const n = 1 + ((R() * 4) | 0),
          a = 7 + R() * 9,
          b = 15 + R() * 11,
          sd = pick(goods);
        void sd;
        for (let q = 0; q < n && i < w - 8; q++) {
          item(i, Y, a, b);
          i += a + 0.8;
        }
        i += R() * 4;
      }
    }
    for (let i = 0; i < 46; i++) {
      const X = i * 11.2,
        l = 16 + R() * 34;
      g.fillStyle = pick(goods);
      g.beginPath();
      g.ellipse(X + 5, l, 4.6, 11, 0, 0, TAU);
      g.fill();
      r('rgba(255,255,255,.4)', X + 3, l - 6, 2, 10);
      r('#222', X + 4.5, 0, 1.2, l - 10);
    }
    for (const X of [130, 380]) {
      const q = g.createRadialGradient(X, 8, 1, X, 8, 70);
      q.addColorStop(0, 'rgba(255,240,200,.8)');
      q.addColorStop(1, 'rgba(255,220,150,0)');
      g.fillStyle = q;
      g.fillRect(X - 70, 0, 140, 80);
    }
    r('rgba(10,8,6,.4)', 0, 224, w, 32);
  });
  reg('shelf', 512, 64, (w, h) => {
    grad(w, h, '#1c1814', '#4a3e30');
    for (let i = 0; i < w - 4;) {
      const n = 1 + ((R() * 3) | 0),
        a = 13 + R() * 14,
        b = 34 + R() * 24;
      for (let q = 0; q < n && i < w - 10; q++) {
        item(i, h - 2, a, b);
        i += a + 1.5;
      }
      i += 1;
    }
  });
  reg('carve', 128, 256, (w, h) => {
    r('#4b2a16', 0, 0, w, h);
    for (let i = 0; i < 160; i++)
      r(`rgba(${R() < 0.5 ? '120,70,34' : '24,12,6'},.35)`, R() * w, R() * h, 1.5, 10 + R() * 40);
    g.strokeStyle = '#8a5a2e';
    g.lineWidth = 3;
    for (let k = 0; k < 8; k++)
      for (const s of [0, 1, 2]) {
        g.beginPath();
        g.arc(22 + s * 42, 16 + k * 32, 11, 0, 5);
        g.stroke();
        g.beginPath();
        g.arc(22 + s * 42, 16 + k * 32, 5, 1, 6);
        g.stroke();
      }
  });
  reg('vent', 256, 128, (w, h) => {
    r('#e9e2d2', 0, 0, w, h);
    for (let i = 0; i < 12; i++)
      for (let j = 0; j < 3; j++) {
        r('#4a433a', 8 + i * 20.5, 10 + j * 38, 15, 30);
        r('#e9e2d2', 8 + i * 20.5, 23 + j * 38, 15, 4);
      }
  });
  reg('glassBlue', 128, 128, (w, h) => {
    const q = g.createLinearGradient(0, 0, 50, h);
    q.addColorStop(0, '#7db0dc');
    q.addColorStop(0.5, '#2566ae');
    q.addColorStop(1, '#174a87');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    r('#dfe6ea', 62, 0, 3, h);
    r('#dfe6ea', 0, 0, w, 3);
  });
  // --- leaves (cut-outs)
  reg('frond', 512, 128, (w, h) => {
    for (let i = 0; i < 58; i++)
      for (const s of [-1, 1]) {
        const X = 14 + i * 8.4,
          k = Math.sin(Math.min(1, (i + 6) / 58) * Math.PI) ** 0.6,
          l = 14 + 46 * k;
        g.strokeStyle = pick(['#4b7a33', '#5c8f3c', '#3d6a2c', '#6d9c45']);
        g.lineWidth = 5.4;
        g.beginPath();
        g.moveTo(X, 64);
        g.quadraticCurveTo(X + 12, 64 + s * l * 0.6, X + 26, 64 + s * l);
        g.stroke();
      }
    r('#8b9a52', 0, 61, 500, 6);
  });
  reg('leafy', 256, 256, (w, h) => {
    for (let i = 0; i < 330; i++) {
      const a = R() * TAU,
        d = Math.sqrt(R()) * 104;
      g.save();
      g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
      g.rotate(R() * TAU);
      g.fillStyle = pick(['#3f6d2e', '#4f8238', '#345c28', '#639544', '#2b4d22']);
      g.beginPath();
      g.ellipse(0, 0, 15, 6, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,220,.12)';
      g.fillRect(-12, -1, 24, 1.4);
      g.restore();
    }
  });
  reg('grassy', 256, 128, (w, h) => {
    for (let i = 0; i < 120; i++) {
      g.strokeStyle = pick(['#5f8a3a', '#7a9a4a', '#48702e', '#94a05a']);
      g.lineWidth = 3.4;
      const X = 20 + R() * 216;
      g.beginPath();
      g.moveTo(X, h);
      g.quadraticCurveTo(X + (R() - 0.5) * 20, h * 0.5, X + (R() - 0.5) * 90, 8 + R() * 70);
      g.stroke();
    }
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { t, uv };
}
function paving(R) {
  // 2 x 2 m of running-bond blocks, tinted by vertex colour
  const S = 512,
    cv = canvas(S, S, g => {
      g.fillStyle = '#8d8a84';
      g.fillRect(0, 0, S, S);
      const w = 64,
        h = 32;
      for (let j = 0; j < S / h; j++)
        for (let i = -1; i <= S / w; i++) {
          const k = ((i + S / w) % (S / w)) * 31 + j * 17,
            v = 186 + ((((Math.sin(k * 12.9898) * 43758.5453) % 1) + 1) % 1) * 52;
          g.fillStyle = `rgb(${v | 0},${(v - 3) | 0},${(v - 8) | 0})`;
          const X = i * w + ((j & 1) * w) / 2;
          g.fillRect(X + 1.5, j * h + 1.5, w - 3, h - 3);
          g.fillStyle = 'rgba(255,255,255,.14)';
          g.fillRect(X + 1.5, j * h + 1.5, w - 3, 2);
          g.fillStyle = 'rgba(0,0,0,.14)';
          g.fillRect(X + 1.5, j * h + h - 4, w - 3, 2);
        }
      for (let i = 0; i < 4000; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '255,250,240' : '50,42,34'},${R() * 0.16})`;
        g.fillRect(R() * S, R() * S, 1 + R() * 3, 1 + R() * 3);
      }
    });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

let MINE, ctxApi;
const clean0 = t => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
};
const content = async a => {
  const {
    C,
    R,
    rr,
    pick,
    M,
    U,
    quad,
    box,
    beam,
    cyl,
    wall,
    side,
    flat,
    back,
    sub,
    frameKeep: keep,
    front,
    along,
    frame,
    cobb,
    ccir,
    W,
    NB,
    SB,
    E0,
    S: TS,
  } = a;
  MINE ??= (() => {
    const R2 = L.rng(4242),
      clean = new THREE.CanvasTexture(
        canvas(256, 256, (g, w, h) => {
          g.fillStyle = '#f4f3f0';
          g.fillRect(0, 0, w, h);
          for (let i = 0; i < 2600; i++) {
            g.fillStyle = `rgba(${R2() < 0.5 ? '255,255,255' : '120,112,100'},${R2() * 0.07})`;
            g.fillRect(R2() * w, R2() * h, 1 + R2() * 3, 1 + R2() * 3);
          }
        }),
      ),
      at = atlas(R2),
      std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
    return {
      uv: at.uv,
      m: {
        s2_sign: std({ map: at.t, roughness: 0.6, alphaTest: 0.45, side: THREE.DoubleSide }),
        s2_tall: std({ map: at.t, roughness: 0.6 }),
        s2_clean: std({ map: clean, roughness: 0.8 }),
        s2_pave: std({ map: paving(R2), roughness: 0.92 }),
        s2_glass: std({ roughness: 0.09, metalness: 0.62 }),
        s2_mark: std({ roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }),
      },
    };
  })();
  clean0(MINE.m.s2_clean.map);
  weather(MINE.m.s2_clean, { bump: 0.4, dirt: 0.22 });
  weather(MINE.m.s2_tall, { bump: 0.3, dirt: 0.2 });
  weather(MINE.m.s2_sign, { bump: 0.2, dirt: 0.35 });
  Object.assign(M, MINE.m);
  const V = MINE.uv;
  const WH = C(0xffffff),
    CREAM = C(0xece3c9),
    OR = C(0xd9501a),
    DK = C(0x2a2b2d),
    ST = a.STEEL,
    CO = a.CONC,
    YE = C(0xdca91f),
    BK = C(0x232324),
    AS = C(0x606165),
    GY = C(0x8d9498);
  const lerp = (p, q, t) => p + (q - p) * t,
    id0 = [0, 0, 1, 1];
  const sN = (P, n) => {
    let lo = 0,
      hi = P.length;
    const up = P === NB;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (-P.at(m).z < n === up) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  };
  const e = n => sN(NB, n),
    w = n => sN(SB, n);
  const pt = (P, s, off, y = 0) => {
    const p = P.at(Math.max(0, s - 0.02), off),
      q = P.at(Math.min(P.length, s + 0.02), off);
    return [(p.x + q.x) / 2, y, (p.z + q.z) / 2];
  };
  const world = p => {
    const c = Math.max(0, Math.min(7, ((NB.nearest(p[0], p[2]).s / NB.length) * 8) | 0));
    frame(0, 0, 0, c);
  };
  // quad split into nu x nv cells so that a non-repeating atlas cell can tile
  const grid = (m, A, B, Cc, D, nu, nv, uv, col) => {
    const P = (u, v) => [0, 1, 2].map(i => lerp(lerp(A[i], B[i], u), lerp(D[i], Cc[i], u), v));
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++)
        quad(
          m,
          P(i / nu, j / nv),
          P((i + 1) / nu, j / nv),
          P((i + 1) / nu, (j + 1) / nv),
          P(i / nu, (j + 1) / nv),
          uv,
          col,
        );
  };
  const tri = (m, A, B, Cc, col, uv = id0) => quad(m, A, B, Cc, Cc, uv, col);
  const disc = (id, x, y, z, r, sx = 1) => {
    const u = V[id],
      cu = (u[0] + u[2]) / 2,
      cv = (u[1] + u[3]) / 2,
      hu = (u[2] - u[0]) / 2,
      hv = (u[3] - u[1]) / 2,
      n = 22,
      P = (t, q) => W(x + Math.cos(t) * r * sx * q, y + Math.sin(t) * r * q, z);
    const b = a.buf('s2_sign'),
      nor = [a.getF().s, 0, a.getF().c],
      k = b.p.length / 3;
    b.p.push(...W(x, y, z));
    b.n.push(...nor);
    b.t.push(cu, cv);
    b.c.push(1, 1, 1);
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU;
      b.p.push(...P(t, 1));
      b.n.push(...nor);
      b.t.push(cu + Math.cos(t) * hu, cv + Math.sin(t) * hv);
      b.c.push(1, 1, 1);
      if (i < n) b.i.push(k, k + 1 + i, k + 2 + i);
    }
  };
  const sgn = (id, x0, x1, y0, y1, z, o = {}) => {
    wall('s2_sign', x0, x1, y0, y1, z + 0.09, V[id], WH);
    if (o.two) back('s2_sign', x0, x1, y0, y1, z - 0.09, V[o.two === 1 ? id : o.two], WH);
    box(
      'paint',
      (x0 + x1) / 2,
      y0 - 0.04,
      z,
      x1 - x0 + 0.08,
      y1 - y0 + 0.08,
      0.15,
      o.fr || GY,
      o.two ? 'LRTU' : 'BLRTU',
    );
  };
  const goods = (x0, x1, y0, y1, z) => wall('s2_sign', x0, x1, y0, y1, z, V.packed, WH);

  // ---------------------------------------------------------------- plants, stones, people's things
  const leafQuad = (p, q, h, id, c) => {
    quad('s2_sign', [p[0], p[1], p[2]], [q[0], q[1], q[2]], [q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]], V[id], c);
  };
  const bush = (x, y, z, r, c = WH) => {
    // shell of leaf clumps, shaded like a rounded volume
    const n = r > 0.7 ? 26 : r > 0.4 ? 16 : 10,
      b = a.buf('s2_sign'),
      sz = r * (n > 20 ? 0.62 : 0.72);
    for (let i = 0; i < n; i++) {
      const v = 1 - ((i + 0.5) / n) * 1.55,
        q = Math.sqrt(Math.max(0, 1 - v * v)),
        t = i * 2.4 + x,
        d = [Math.cos(t) * q, v, Math.sin(t) * q],
        k = r * rr(0.5, 0.72),
        o = [x + d[0] * k, y + d[1] * k, z + d[2] * k],
        w1 = R() * TAU;
      let u = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [-d[2], 0, d[0]];
      const ul = Math.hypot(...u);
      u = u.map(m => m / ul);
      const w2 = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
        cs = Math.cos(w1),
        sn = Math.sin(w1),
        e1 = u.map((m, l) => (m * cs + w2[l] * sn) * sz + d[l] * rr(-0.25, 0.25) * sz),
        e2 = u.map((m, l) => (-m * sn + w2[l] * cs) * sz + d[l] * rr(-0.25, 0.25) * sz),
        P = (f, g) => o.map((m, l) => m + e1[l] * f + e2[l] * g),
        sh = 0.55 + 0.5 * (v * 0.5 + 0.5);
      quad(
        's2_sign',
        P(-1, -1),
        P(1, -1),
        P(1, 1),
        P(-1, 1),
        V.leafy,
        c.map(m => m * sh * rr(0.85, 1.1)),
      );
      const F = a.getF(),
        N = [d[0] * F.c + d[2] * F.s, d[1] + 0.35, -d[0] * F.s + d[2] * F.c],
        nl = Math.hypot(...N),
        L0 = b.n.length - 12;
      for (let m = 0; m < 12; m++) b.n[L0 + m] = N[m % 3] / nl;
    }
  };
  const pot = (x, z, r = 0.26, h = 0.4, k = (R() * 3) | 0, y = 0.1) => {
    const c = C(pick([0x9c5b3b, 0x8a8f92, 0x2f5f94, 0xcfc8b8, 0x6d3f2b]));
    beam('paint', [x, y, z], [x, y + h, z], r * 0.72, r, 10, c);
    beam('paint', [x, y + h - 0.06, z], [x, y + h, z], r * 1.08, r * 1.08, 10, c, true);
    if (k === 0) bush(x, y + h + 0.1, z, r * 1.5);
    else if (k === 1)
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * TAU,
          l = r * 3.4;
        quad(
          's2_sign',
          [x + Math.cos(t + 1.57) * 0.12, y + h, z + Math.sin(t + 1.57) * 0.12],
          [x + Math.cos(t) * l, y + h + l * 0.75, z + Math.sin(t) * l],
          [x + Math.cos(t) * l, y + h + l * 0.8, z + Math.sin(t) * l],
          [x, y + h + l * 0.55, z],
          V.frond,
          WH,
        );
      }
    else {
      cyl(x, y + h, z, 0.03, 0.02, 0.7, 5, C(0x6b5136));
      bush(x, y + h + 0.75, z, r * 1.7);
    }
  };
  const palm = (x, z, h, r = 2.6) => {
    const lx = rr(-0.5, 0.5),
      lz = rr(-0.5, 0.5);
    let p = [x, 0, z];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6,
        q = [x + lx * t * t, h * t, z + lz * t * t];
      beam('paint', p, q, 0.2 - 0.07 * t + 0.03, 0.17 - 0.07 * t, 9, C(i & 1 ? 0x8a7a66 : 0x7c6d5a));
      p = q;
    }
    for (let i = 0; i < 17; i++) {
      const t = i * 2.4 + rr(-0.2, 0.2),
        up = rr(-0.1, 0.75) * (i < 9 ? 1.2 : 0.55),
        c = C(0xffffff, rr(0.72, 1.05)),
        N = 4,
        wd = 0.42;
      let A = p,
        d = up;
      const nx = -Math.sin(t) * wd,
        nz = Math.cos(t) * wd;
      for (let k = 0; k < N; k++) {
        const l = r / N,
          B = [A[0] + Math.cos(t) * Math.cos(d) * l, A[1] + Math.sin(d) * l, A[2] + Math.sin(t) * Math.cos(d) * l],
          u = V.frond,
          u0 = lerp(u[0], u[2], k / N),
          u1 = lerp(u[0], u[2], (k + 1) / N);
        quad(
          's2_sign',
          [A[0] - nx, A[1] - 0.12, A[2] - nz],
          [B[0] - nx, B[1] - 0.12, B[2] - nz],
          [B[0], B[1], B[2]],
          [A[0], A[1], A[2]],
          [u0, u[1], u1, (u[1] + u[3]) / 2],
          c,
        );
        quad(
          's2_sign',
          [A[0], A[1], A[2]],
          [B[0], B[1], B[2]],
          [B[0] + nx, B[1] - 0.12, B[2] + nz],
          [A[0] + nx, A[1] - 0.12, A[2] + nz],
          [u0, (u[1] + u[3]) / 2, u1, u[3]],
          c,
        );
        A = B;
        d -= 0.42;
      }
    }
    ccir(x, z, 0.3);
  };
  const ICO = new THREE.IcosahedronGeometry(1, 0).attributes.position.array,
    stone = (x, y, z, s, c) => {
      const sx = s * rr(0.4, 0.65),
        sy = s * rr(0.22, 0.42),
        sz = s * rr(0.4, 0.65),
        t = R() * TAU,
        k1 = R() * 9,
        b = a.buf('soil'),
        P = i => {
          const p = [ICO[i], ICO[i + 1], ICO[i + 2]],
            j = 1 + 0.28 * Math.sin(p[0] * 5 + k1) * Math.cos(p[1] * 4 + p[2] * 6 + k1),
            X = p[0] * sx * j,
            Z = p[2] * sz * j;
          return [
            x + X * Math.cos(t) - Z * Math.sin(t),
            y + sy * 0.55 + p[1] * sy * j,
            z + X * Math.sin(t) + Z * Math.cos(t),
          ];
        };
      void b;
      for (let i = 0; i < 180; i += 9) {
        const A = P(i),
          B = P(i + 3),
          D = P(i + 6);
        if ((A[1] + B[1] + D[1]) / 3 < y) continue;
        quad(
          'soil',
          A,
          B,
          D,
          D,
          [0, 0, 0.12, 0.12],
          c.map(v => v * rr(0.86, 1.08)),
        );
      }
    };
  const rubble = (x, z, r, n, cs = [0xb0aa9f, 0x9a8f80, 0xa9714f, 0x8d8274]) => {
    for (let i = 0; i < n; i++) {
      const t = R() * TAU,
        d = Math.sqrt(R()) * r;
      stone(
        x + Math.cos(t) * d,
        Math.max(0.08, 0.32 - (d / r) * 0.3),
        z + Math.sin(t) * d * 0.7,
        0.1 + R() * R() * 0.55,
        C(pick(cs)),
      );
    }
  };
  const pile = (x, z, r, h, c) => {
    // smooth sand heap
    const n = 20,
      m = 6,
      P = (i, j) => {
        const t = (i / n) * TAU,
          q = j / m,
          d = r * q * (1 + 0.13 * Math.sin(t * 3 + x) + 0.06 * Math.sin(t * 7));
        return [
          x + Math.sin(t) * d,
          h * Math.exp(-q * q * 3.2) * (1 + 0.08 * Math.sin(t * 5 + j)) - h * 0.042 - 0.02,
          z + Math.cos(t) * d * 0.8,
        ];
      };
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++)
        quad(
          'soil',
          P(i, j + 1),
          P(i + 1, j + 1),
          P(i + 1, j),
          P(i, j),
          [i / 8, j / 8, (i + 1) / 8, (j + 1) / 8],
          c.map(v => v * rr(0.94, 1.04)),
        );
  };
  const umb = (x, z, r, h, c1, c2 = c1) => {
    cyl(x, 0.05, z, 0.028, 0.028, h + 0.5, 6, ST, false);
    cyl(x, 0.05, z, 0.22, 0.2, 0.14, 8, CO);
    const n = 10;
    for (let i = 0; i < n; i++) {
      const p = (i / n) * TAU,
        q = ((i + 1) / n) * TAU,
        c = i & 1 ? c2 : c1,
        A = [x + Math.sin(p) * r, h, z + Math.cos(p) * r],
        B = [x + Math.sin(q) * r, h, z + Math.cos(q) * r],
        A2 = [x + Math.sin(p) * r * 0.5, h + 0.36, z + Math.cos(p) * r * 0.5],
        B2 = [x + Math.sin(q) * r * 0.5, h + 0.36, z + Math.cos(q) * r * 0.5],
        Tt = [x, h + 0.52, z],
        lo = p2 => [p2[0], h - 0.17, p2[2]];
      quad('paint', A, B, B2, A2, [0, 0, 0.3, 0.3], c);
      tri('paint', A2, B2, Tt, c);
      quad(
        'paint',
        lo(A),
        lo(B),
        B,
        A,
        [0, 0, 0.3, 0.1],
        c.map(v => v * 0.85),
      );
      const u = c.map(v => v * 0.5);
      quad('paint', B, A, A2, B2, [0, 0, 0.3, 0.3], u);
      tri('paint', B2, A2, Tt, u);
      beam('paint', [x, h + 0.1, z], [(A[0] + A2[0]) / 2, h + 0.15, (A[2] + A2[2]) / 2], 0.008, 0.008, 3, ST);
    }
  };
  const RED = C(0xcc2a22),
    YEL = C(0xf0b21e),
    GRN = C(0x2f8f58),
    BLU = C(0x2a63a8),
    OFF = C(0xf1ece0);
  const stool = (x, z, c) => {
    box('paint', x, 0.38, z, 0.3, 0.05, 0.3, c, 'FBLRTU');
    for (const i of [-0.11, 0.11])
      for (const j of [-0.11, 0.11])
        box(
          'paint',
          x + i,
          0.05,
          z + j,
          0.04,
          0.34,
          0.04,
          c.map(v => v * 0.8),
          'FBLR',
        );
  };
  const tab = (x, z, c = C(0xc9ccce)) => {
    box('paint', x, 0.7, z, 1.1, 0.04, 0.7, c, 'FBLRTU');
    for (const i of [-0.48, 0.48])
      for (const j of [-0.28, 0.28]) box('paint', x + i, 0.05, z + j, 0.04, 0.66, 0.04, DK, 'FBLR');
  };
  const fridge = (x, z, c = RED) => {
    box('paint', x, 0.08, z, 0.8, 1.9, 0.7, c);
    wall('s2_sign', x - 0.33, x + 0.33, 0.35, 1.6, z + 0.36, V.packed, WH);
    box('paint', x, 1.66, z + 0.36, 0.78, 0.26, 0.03, OFF, 'FTU');
    box('paint', x + 0.35, 0.9, z + 0.38, 0.03, 0.4, 0.04, ST);
  };
  const chest = (x, z, c, t = C(0x8d9aa2)) => {
    box('paint', x, 0.1, z, 1.35, 0.74, 0.68, c);
    box('paint', x, 0.84, z, 1.4, 0.1, 0.72, t);
    wall('s2_sign', x - 0.55, x + 0.55, 0.28, 0.68, z + 0.35, V.drink, WH);
  };
  const counter = (x, z, len, c) => {
    box('paint', x, 0.08, z, len, 0.86, 0.55, c);
    box('paint', x, 0.94, z, len + 0.1, 0.05, 0.66, C(0xd6d9da));
    for (let i = 0; i < len * 4; i++) {
      const k = x - len / 2 + 0.1 + i * 0.25;
      beam(
        'paint',
        [k, 0.99, z + rr(-0.15, 0.15)],
        [k, 0.99 + rr(0.16, 0.34), z + rr(-0.1, 0.1)],
        0.05,
        0.035,
        6,
        C(pick([0xc8402e, 0xe2a72b, 0x3f8f4d, 0xf0f0f0, 0x7a4a2b, 0xd9783a])),
        true,
      );
    }
  };
  function drinks(x, z, c1, c2) {
    keep(() => {
      sub(x, z, rr(-0.06, 0.06));
      umb(0, 1.2, 1.75, 2.35, c1, c2);
      counter(-0.4, 0.7, 1.7, C(pick([0xb8bec1, 0x9a6f45, 0x3f79a8])));
      fridge(1.15, -0.1, pick([RED, BLU, OFF]));
      chest(-1.6, -0.35, OFF);
      for (let i = 0; i < 4; i++) stool(-1.4 + i * 0.8, 2.1 + rr(-0.2, 0.2), pick([RED, BLU, GRN]));
      a.crates(-2.5, 0.4);
      a.crates(1.9, 0.5);
      box('s2_sign', -0.4, 0.3, 0.985, 1.5, 0.47, 0.02, WH, 'F', V.drink);
      cobb(-0.2, 0.2, 3.4, 1.7);
    });
  }
  function foodcart(x, z, r) {
    keep(() => {
      sub(x, z, r);
      const s = C(0xc4cacd),
        bl = C(0x2d62a4);
      box('paint', 0, 0.55, 0, 1.9, 0.42, 0.85, s, 'FBLRTU');
      box('paint', 0, 0.97, 0, 2, 0.05, 0.95, C(0xe2e5e6), 'FBLRTU');
      wall('s2_sign', -0.85, 0.85, 0.58, 0.94, 0.435, V.corn, WH);
      for (const i of [-0.92, 0.92])
        for (const j of [-0.4, 0.4]) box('paint', i, 1.02, j, 0.035, 1.15, 0.035, s, 'FBLR');
      box('paint', 0, 1.42, 0, 1.84, 0.03, 0.8, C(0xdde4e6), 'FBLRTU');
      box('paint', 0, 1.76, 0, 1.84, 0.03, 0.8, s, 'FBLRTU');
      for (const [y, n] of [
        [1.02, 9],
        [1.45, 11],
      ])
        for (let i = 0; i < n; i++) {
          const X = -0.8 + (i * 1.6) / (n - 1);
          box(
            'paint',
            X,
            y,
            rr(-0.15, 0.15),
            0.13,
            rr(0.1, 0.26),
            0.2,
            C(pick([0xc8402e, 0xe2a72b, 0xe9dfc2, 0x6f8f3d, 0x9a5a34])),
          );
        }
      box('paint', 0, 1.79, 0.36, 1.8, 0.3, 0.03, OFF, 'FB');
      for (const [q, y0, y1] of [[1.25, 2.2, 2.32]]) {
        quad('metal', [-q, y0, 0.85], [q, y0, 0.85], [q, y1, 0], [-q, y1, 0], [0, 0, 1.3, 0.5], bl);
        quad('metal', [q, y0, -0.85], [-q, y0, -0.85], [-q, y1, 0], [q, y1, 0], [0, 0, 1.3, 0.5], bl);
      }
      for (const j of [-0.5, 0.44]) {
        beam('paint', [-0.35, 0.38, j], [-0.35, 0.38, j + 0.06], 0.38, 0.38, 18, DK, true);
        beam('paint', [-0.35, 0.38, j - 0.01], [-0.35, 0.38, j + 0.07], 0.29, 0.29, 14, C(0xb9bdbf), true);
      }
      beam('paint', [0.8, 0.2, 0], [0.8, 0.2, 0.06], 0.2, 0.2, 12, DK, true);
      box('paint', 0.8, 0.2, 0.03, 0.06, 0.4, 0.06, s);
      beam('paint', [-0.95, 1, -0.35], [-1.5, 1.05, -0.35], 0.022, 0.022, 6, s);
      beam('paint', [-0.95, 1, 0.35], [-1.5, 1.05, 0.35], 0.022, 0.022, 6, s);
      beam('paint', [-1.5, 1.05, -0.35], [-1.5, 1.05, 0.35], 0.022, 0.022, 6, s);
      beam('paint', [0.55, 0.97, 0], [0.55, 1.3, 0], 0.22, 0.22, 12, ST, true);
      cobb(0, 0, 2.2, 1);
    });
  }

  // ---------------------------------------------------------------- vehicles (instanced at the end)
  const cars = [],
    park = (k, x, z, r, c) => {
      const p = W(x, a.parkY || 0.02, z);
      cars.push([k, p[0], p[1], p[2], a.getF().rot + r, c]);
      if (!a.noCol) {
        keep(() => {
          sub(x, z, r);
          k ? cobb(0, 0, 1.3, 2.9) : cobb(0, 0, 1.75, 4.3);
        });
      }
    };
  const CC = [0xe9eaea, 0x8f969b, 0x24272b, 0x6d1f24, 0xc9ccce, 0x35506b, 0xb7a98a],
    TC = [0x1f6f4a, 0xb3261e, 0x23508c, 0xd9a122, 0xe6e3da, 0x0f5a5c];
  function tractor(x, z, r, c = OR) {
    keep(() => {
      sub(x, z, r);
      const cr = C(0xe7dcc0);
      const wh = (X, Z, q, wd) => {
        beam('paint', [X - wd / 2, q, Z], [X + wd / 2, q, Z], q, q, 18, C(0x1e1f21), true);
        for (const s of [-1, 1]) {
          beam('paint', [X + (s * wd) / 2, q, Z], [X + s * (wd / 2 + 0.02), q, Z], q * 0.56, q * 0.5, 14, cr, true);
          beam('paint', [X + (s * wd) / 2, q, Z], [X + s * (wd / 2 + 0.06), q, Z], q * 0.16, q * 0.14, 8, DK, true);
        }
        for (let i = 0; i < 12; i++) {
          const t = (i / 12) * TAU;
          beam(
            'paint',
            [X - wd * 0.45, q + Math.cos(t) * q, Z + Math.sin(t) * q],
            [X, q + Math.cos(t + 0.16) * q * 1.02, Z + Math.sin(t + 0.16) * q * 1.02],
            0.03,
            0.03,
            3,
            C(0x17181a),
          );
        }
      };
      for (const s of [-1, 1]) {
        wh(s * 0.74, -0.75, 0.74, 0.42);
        wh(s * 0.62, 1.18, 0.44, 0.28);
        box('paint', s * 0.74, 1.42, -0.78, 0.5, 0.07, 1.05, c, 'FBLRTU');
        box('paint', s * 0.74, 1.05, -0.27, 0.5, 0.42, 0.06, c);
      }
      box('paint', 0, 0.5, 0.3, 0.42, 0.42, 2.3, C(0x3a3d40), 'FBLRTU');
      box('paint', 0, 0.4, 1.18, 1.1, 0.14, 0.16, DK, 'FBLRTU');
      quad('paint', [-0.33, 0.85, 1.66], [0.33, 0.85, 1.66], [0.3, 1.4, 1.6], [-0.3, 1.4, 1.6], id0, DK);
      quad('paint', [-0.3, 1.4, 1.6], [0.3, 1.4, 1.6], [0.34, 1.55, 0.3], [-0.34, 1.55, 0.3], id0, c);
      side('paint', 0.33, 0.3, 1.63, 0.85, 1.45, 1, 0, c);
      side('paint', -0.33, 0.3, 1.63, 0.85, 1.45, -1, 0, c);
      for (const s of [-1, 1]) {
        box('paint', s * 0.2, 1.2, 1.63, 0.14, 0.1, 0.05, C(0xfff3cf));
        box('paint', s * 0.335, 1, 0.9, 0.01, 0.22, 0.8, C(0x26282a), 'LR');
      }
      beam('paint', [0.24, 1.45, 0.9], [0.24, 2.15, 0.9], 0.035, 0.035, 6, DK);
      for (const X of [-0.62, 0.62])
        for (const Z of [-1.15, 0.15]) box('paint', X, 1.4, Z, 0.06, 1.15, 0.06, DK, 'FBLR');
      box('paint', 0, 2.52, -0.5, 1.5, 0.1, 1.7, c, 'FBLRTU');
      box('paint', 0, 1.05, -0.75, 0.5, 0.12, 0.5, DK);
      box('paint', 0, 1.15, -1, 0.5, 0.5, 0.1, DK);
      wall('s2_glass', -0.6, 0.6, 1.62, 2.48, 0.16, 0, C(0x5b7482));
      back('s2_glass', -0.6, 0.6, 1.62, 2.48, -1.16, 0, C(0x5b7482));
      beam('paint', [0, 1.5, 0.1], [0, 1.72, -0.12], 0.02, 0.02, 5, DK);
      beam('paint', [0, 1.7, -0.1], [0, 1.73, -0.13], 0.19, 0.19, 12, DK, true);
      cobb(0, 0.2, 1.8, 3.4);
    });
  }

  // ================================================================ road: kerbs, pavements, median, markings
  const paved = [
      [N0, 'grey'],
      [-5640, 'brick'],
      [-5505, 'grey'],
      [-5330, 'dirt'],
      [-5230, 'grey'],
      [-4775, 'broken'],
      [-4695, 'grey'],
      [-4540, 'dirt'],
      [-4460, 'grey'],
    ],
    pavedW = [
      [N0, 'dirt'],
      [-5700, 'grey'],
      [-5420, 'dirt'],
      [-5250, 'grey'],
      [-4560, 'dirt'],
      [-4470, 'grey'],
    ];
  const kindAt = (t, n) => {
    let k = t[0][1];
    for (const [q, v] of t) if (n >= q) k = v;
    return k;
  };
  const stE = [-5830, -5546, -5400, -5120, -4868, -4590, -4420, -4150],
    stW = [-5760, -5480, -5310, -5085, -4850, -4575, -4425, -4110]; // side streets
  const drives = { E: [[-5562, 0]], W: [[-4277, 16]] };
  function strip(P, s0, s1, o0, o1, y, m, cf, uk, step = 6) {
    for (let s = s0; s < s1 - 0.05; s += step) {
      const q = Math.min(s1, s + step),
        A = pt(P, s, o0, y),
        B = pt(P, s, o1, y),
        D = pt(P, q, o0, y),
        Cc = pt(P, q, o1, y);
      world(A);
      quad(m, A, B, Cc, D, [o0 / uk, s / uk, o1 / uk, q / uk], typeof cf === 'function' ? cf(s) : cf);
    }
  }
  function kerb(P, s0, s1, o, wd, h, cf, step = 2, sg = 1) {
    for (let s = s0; s < s1 - 0.05; s += step) {
      const q = Math.min(s1, s + step),
        g = q - s > 0.5 ? 0.012 : 0,
        c = cf(s),
        A = pt(P, s + g, o),
        D = pt(P, q - g, o),
        B = pt(P, s + g, o + wd * sg),
        Cc = pt(P, q - g, o + wd * sg),
        up = (p, y) => [p[0], y, p[2]],
        u = [s / 3, 0, q / 3, 0.1];
      world(A);
      if (sg > 0) {
        quad(
          'paint',
          D,
          A,
          up(A, h),
          up(D, h),
          u,
          c.map(v => v * 0.92),
        );
        quad('paint', up(A, h), up(B, h), up(Cc, h), up(D, h), u, c);
      } else {
        quad(
          'paint',
          A,
          D,
          up(D, h),
          up(A, h),
          u,
          c.map(v => v * 0.92),
        );
        quad('paint', up(B, h), up(A, h), up(D, h), up(Cc, h), u, c);
      }
    }
  }
  const KC = [0xb9b5ab, 0xaea99e, 0xc2beb3, 0xa39d91],
    kc = () => C(pick(KC));
  for (const [P, f, tb, st] of [
    [NB, e, paved, stE],
    [SB, w, pavedW, stW],
  ]) {
    const cuts = st.map(n => [f(n) - 5, f(n) + 5]);
    if (P === SB) {
      cuts.push([f(-4732), f(-4775)], [f(-4270), f(-4286)]);
    } else cuts.push([f(-5551), f(-5541)]);
    cuts.sort((x, y) => x[0] - y[0]);
    let s = 0;
    const segs = [];
    for (const [p, q] of cuts) {
      if (p > s) segs.push([s, p]);
      s = Math.max(s, q);
    }
    segs.push([s, P.length]);
    for (const [p, q] of segs)
      for (let s = p; s < q - 0.05;) {
        const n = -P.at(s + 0.5).z,
          k = kindAt(tb, n);
        let t = s;
        while (t < q && kindAt(tb, -P.at(t + 0.5).z) === k) t = Math.min(q, t + 4);
        if (t <= s) t = Math.min(q, s + 4);
        if (k === 'broken') {
          for (let z = s; z < t; z += 1.6) {
            const g = R();
            if (g < 0.22) continue;
            const c = P.at(z + 0.8, 5.45);
            frame(c.x, c.z, c.heading + (g < 0.5 ? rr(-0.16, 0.16) : 0), undefined);
            a.getF().ch = Math.max(0, Math.min(7, ((NB.nearest(c.x, c.z).s / NB.length) * 8) | 0));
            box('paint', 0, -0.05, 0, 0.24, 0.2 + rr(-0.05, 0.03), 1.5, kc());
          }
          strip(P, s, t, 5.6, 10.4, 0.1, 'soil', z => C(0xb8a68a, 0.95 + 0.07 * Math.sin(z * 0.7)), 7, 4);
          kerb(P, s, t, 10.4, 0.1, 0.1, kc, 4, -1);
        } else {
          kerb(P, s, t, 5.3, 0.22, 0.16, kc);
          const dirt = k === 'dirt',
            o1 = k === 'brick' ? 13 : 9.2;
          if (dirt) {
            strip(P, s, t, 5.5, 9.4, 0.09, 'soil', () => C(0xb39e7c, 0.97 + 0.06 * Math.sin(s * 0.13)), 7);
          } else {
            strip(
              P,
              s,
              t,
              5.52,
              o1,
              0.14,
              's2_pave',
              () => (k === 'brick' ? C(pick([0xc0a48c, 0xb79a84, 0xc4aa94])) : C(pick([0xc3bfb6, 0xb9b5ac, 0xcac6bd]))),
              2,
            );
            if (k === 'brick') strip(P, s, t, 8.1, 8.3, 0.146, 's2_mark', C(0xd6b24a), 2);
            kerb(P, s, t, o1, 0.14, 0.17, kc, 4, -1);
          }
          for (let z = s + 9; z < t - 3; z += 27) {
            const c = P.at(z, 5.41);
            frame(c.x, c.z, c.heading, 0);
            world([c.x, 0, c.z]);
            const g = a.getF();
            const f2 = frame(c.x, c.z, c.heading, g.ch);
            void f2;
            box('paint', 0, 0.03, 0, 0.235, 0.1, 1, C(0x1b1b1c), 'LR');
            box('paint', 0.3, 0.13, 0, 0.5, 0.03, 1.1, C(0x77736b), 'FBLRT');
          }
        }
        s = t;
      }
    // apron between the pavement and the shops: worn concrete, asphalt patches and sand, by plot
    for (const [p, q] of segs)
      for (let s = p; s < q - 0.5;) {
        const l = Math.min(q - s, rr(7, 22));
        strip(P, s, s + l, 9.2, 17.6, 0.05, 'soil', C(pick([0xaaa59a, 0xb5b0a5, 0x9d978b, 0xbfae92, 0xb5a487])), 7, 8);
        s += l;
      }
  }
  // median
  const SBof = s => {
    const p = pt(NB, s, -6.5);
    return SB.nearest(p[0], p[2]).s;
  };
  const gaps = GAPS.map(([p, q]) => [e(p), e(q)]),
    spans = [];
  {
    let s = 0;
    for (const [p, q] of gaps) {
      spans.push([s, p]);
      s = q;
    }
    spans.push([s, NB.length]);
  }
  const inGap = (s, m = 0) => gaps.some(([p, q]) => s > p - m && s < q + m);
  const stripes = s => {
    const n = -NB.at(s).z;
    return (
      gaps.some(([p, q]) => s > p - 34 && s < q + 34) ||
      (n > -5640 && n < -5520) ||
      (n > -5060 && n < -4900) ||
      (n > -4300 && n < -4200)
    );
  };
  for (const [p, q] of spans) {
    const nose = [p > 1, q < NB.length - 1];
    let last = p;
    for (let s = p; s < q - 0.05;) {
      const y = stripes(s),
        t = Math.min(q, s + (y ? 1.4 : 5)),
        c = y ? (Math.floor(s / 1.4) & 1 ? YE : BK) : kc(),
        cj = c.map(v => v * rr(0.86, 1.06)),
        sa = SBof(s),
        sb = SBof(t);
      const A = pt(NB, s, -5.27),
        B = pt(NB, t, -5.27),
        A1 = pt(NB, s, -5.6),
        B1 = pt(NB, t, -5.6),
        D = pt(SB, sa, -5.27),
        E = pt(SB, sb, -5.27),
        D1 = pt(SB, sa, -5.6),
        E1 = pt(SB, sb, -5.6),
        h = 0.22,
        up = (v, y) => [v[0], y, v[2]],
        u = [0, 0, (t - s) / 3, 0.1];
      world(A);
      quad('paint', A, B, up(B, h), up(A, h), u, cj);
      quad('paint', up(A1, h), up(A, h), up(B, h), up(B1, h), u, cj);
      quad('paint', E, D, up(D, h), up(E, h), u, cj);
      quad('paint', up(E1, h), up(E, h), up(D, h), up(D1, h), u, cj);
      quad(
        'soil',
        up(D1, 0.17),
        up(A1, 0.17),
        up(B1, 0.17),
        up(E1, 0.17),
        [0, s / 7, 0.5, t / 7],
        C(0x73763f, 0.92 + 0.1 * Math.sin(s * 0.05) + 0.06 * Math.sin(s * 0.31)),
      );
      if (t - last > 20 || t >= q - 0.05) {
        const a0 = pt(NB, last, -5.27),
          a1 = pt(NB, t, -5.27),
          b0 = pt(SB, SBof(last), -5.27),
          b1 = pt(SB, sb, -5.27),
          m0 = [(a0[0] + b0[0]) / 2, (a0[2] + b0[2]) / 2],
          m1 = [(a1[0] + b1[0]) / 2, (a1[2] + b1[2]) / 2];
        a.colliders.push({
          type: 'obb',
          x: (m0[0] + m1[0]) / 2,
          z: (m0[1] + m1[1]) / 2,
          hw: (Math.hypot(a0[0] - b0[0], a0[2] - b0[2]) + Math.hypot(a1[0] - b1[0], a1[2] - b1[2])) / 4 - 0.42,
          hd: Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) / 2,
          rot: Math.atan2(m1[0] - m0[0], m1[1] - m0[1]),
        });
        last = t;
      }
      s = t;
    }
    [p, q].forEach((s, i) => {
      if (!nose[i]) return;
      const A = pt(NB, s, -5.27),
        D = pt(SB, SBof(s), -5.27),
        cx = (A[0] + D[0]) / 2,
        cz = (A[2] + D[2]) / 2,
        r = Math.hypot(A[0] - D[0], A[2] - D[2]) / 2,
        t = NB.at(s),
        sg = i ? 1 : -1,
        f = frame(cx, cz, Math.atan2(t.dx * sg, t.dz * sg), 0);
      world(A);
      f.ch = a.getF().ch;
      a.setF(f);
      const n = 10,
        P = (k, q, y) => {
          const th = -Math.PI / 2 + (k / n) * Math.PI;
          return [Math.sin(th) * r * q, y, Math.cos(th) * r * q * 0.9];
        };
      for (let k = 0; k < n; k++) {
        const c = k & 1 ? YE : BK;
        quad('paint', P(k, 1, 0), P(k + 1, 1, 0), P(k + 1, 1, 0.22), P(k, 1, 0.22), [0, 0, 0.3, 0.1], c);
        const o = Math.max(0.1, 1 - 0.28 / r);
        quad('paint', P(k, 1, 0.22), P(k + 1, 1, 0.22), P(k + 1, o, 0.22), P(k, o, 0.22), [0, 0, 0.3, 0.1], c);
        tri('soil', P(k, o, 0.17), P(k + 1, o, 0.17), [0, 0.17, 0], C(0x74793f));
        quad(
          's2_mark',
          P(k, (r + 0.75) / r, 0.053),
          P(k + 1, (r + 0.75) / r, 0.053),
          P(k + 1, (r + 0.55) / r, 0.053),
          P(k, (r + 0.55) / r, 0.053),
          id0,
          YE,
        );
      }
      ccir(0, r * 0.2, r * 0.75);
    });
  }
  for (const [p, q] of gaps)
    for (let s = p - 2; s < q + 2; s += 3) {
      const t = Math.min(s + 3, q + 2),
        A = pt(NB, s, -4.82, 0.047),
        B = pt(NB, t, -4.82, 0.047),
        D = pt(SB, SBof(s), -4.82, 0.047),
        E = pt(SB, SBof(t), -4.82, 0.047);
      world(A);
      quad('s2_mark', D, A, B, E, [0, 0, 0.6, 0.6], AS);
    }
  // pedestrian crossings
  const zebra = (P, s) => {
    for (let o = -4.4; o < 4.7; o += 1.1) {
      const A = pt(P, s, o - 0.28, 0.046),
        B = pt(P, s, o + 0.28, 0.046),
        Cc = pt(P, s + 3.4, o + 0.28, 0.046),
        D = pt(P, s + 3.4, o - 0.28, 0.046);
      world(A);
      quad('s2_mark', A, B, Cc, D, id0, C(0xe4e2d8, rr(0.8, 1)));
    }
    strip(P, s - 1.9, s - 1.5, -4.8, 4.8, 0.046, 's2_mark', C(0xe4e2d8), 1, 0.4);
  };
  for (const n of [-5570, -5205, -4925, -4262, -4070]) {
    zebra(NB, e(n) - 1.7);
    zebra(SB, w(n) - 1.7);
    a.diamond(NB, e(n) - 24, 'wPed');
    a.diamond(SB, w(n) - 24, 'wPed');
  }
  // street lamps with red banners on the median
  const roundSigns = z => {
    cyl(0.0, 0, z, 0.04, 0.04, 2.6, 7, GY);
    for (const [id, y] of [
      ['noEnt', 2.45],
      ['keepR', 1.62],
    ]) {
      beam('paint', [0, y, z + 0.04], [0, y, z + 0.055], 0.4, 0.4, 22, C(0x9a9fa2), true);
      disc(id, 0, y, z + 0.06, 0.39);
    }
  };
  {
    const lampAt = (s, sign) => {
      const A = pt(NB, s, -5.3),
        D = pt(SB, SBof(s), -5.3),
        t = NB.at(s),
        x = (A[0] + D[0]) / 2,
        z = (A[2] + D[2]) / 2;
      world(A);
      const ch = a.getF().ch;
      frame(x, z, t.heading + Math.PI, ch);
      const h = 9.6;
      box('paint', 0, 0.15, 0, 0.55, 0.3, 0.55, CO);
      cyl(0, 0.4, 0, 0.14, 0.13, 0.7, 12, C(0x747b7f));
      cyl(0, 1.1, 0, 0.11, 0.065, h - 1.1, 12, GY);
      for (const k of [-1, 1]) {
        let p = [0, h - 0.2, 0];
        for (let i = 1; i <= 4; i++) {
          const u = i / 4,
            q = [k * 2.3 * u, h - 0.2 + 0.75 * Math.sin(u * 1.4), 0];
          beam('paint', p, q, 0.045, 0.04, 7, GY);
          p = q;
        }
        box('paint', k * 2.65, h + 0.46, 0, 0.85, 0.1, 0.28, C(0xc3c8cb), 'FBLRTU');
        box('paint', k * 2.7, h + 0.435, 0, 0.6, 0.03, 0.2, C(0xfaf6e6), 'FBLRU');
      }
      const id = 'ban' + (Math.floor(s / 38) & 1);
      for (const y of [5.05, 7.05]) beam('paint', [0, y, 0], [0.95, y, 0], 0.02, 0.02, 5, GY);
      wall('s2_sign', 0.1, 0.92, 5.1, 7, 0.03, V[id], WH);
      back('s2_sign', 0.1, 0.92, 5.1, 7, -0.03, V[id], WH);
      box('paint', 0.51, 5.1, 0, 0.82, 1.9, 0.05, C(0x8f1a1e), 'LRTU');
      ccir(0, 0, 0.28);
      if (sign) roundSigns(0.42);
    };
    for (const [p, q] of spans) {
      const a0 = p > 1 ? p + 1.6 : p + 14,
        b0 = q < NB.length - 1 ? q - 1.6 : q - 8,
        n = Math.max(1, Math.round((b0 - a0) / 38));
      for (let i = 0; i <= n; i++) lampAt(a0 + ((b0 - a0) * i) / n, i === 0 && p > 1);
    }
    // southbound drivers see the same pair of signs on the northern tips
    for (const [p, q] of gaps) {
      const A = pt(NB, p - 1.2, -5.3),
        D = pt(SB, SBof(p - 1.2), -5.3);
      world(A);
      const ch = a.getF().ch;
      frame((A[0] + D[0]) / 2, (A[2] + D[2]) / 2, NB.at(p).heading, ch);
      roundSigns(0);
    }
  }
  // sign gantries across the whole road
  function gantry(n, id, id2, full) {
    const s = e(n),
      A = pt(NB, s, full ? 7.3 : 7.3),
      D = full ? pt(SB, SBof(s), 7.3) : pt(NB, s, -6.7),
      t = NB.at(s),
      l = Math.hypot(A[0] - D[0], A[2] - D[2]);
    world(A);
    const ch = a.getF().ch;
    frame((A[0] + D[0]) / 2, (A[2] + D[2]) / 2, t.heading + Math.PI, ch);
    const g = C(0x5d666c);
    for (const x of [-l / 2, l / 2]) {
      for (const z of [-0.45, 0.45]) cyl(x, 0, z, 0.17, 0.15, 11.4, 12, g);
      for (let y = 1; y < 11; y += 1.6) beam('paint', [x, y, -0.45], [x, y + 1.6, 0.45], 0.04, 0.04, 5, g);
      box('paint', x, 0, 0, 1.1, 0.35, 1.7, CO);
      cobb(x, 0, 0.8, 1.4);
    }
    for (const y of [6.3, 7.1, 11.2]) for (const z of [-0.45, 0.45]) box('paint', 0, y, z, l, 0.16, 0.14, g, 'FBLRTU');
    for (let x = -l / 2; x < l / 2 - 0.5; x += 1.6)
      for (const z of [-0.45, 0.45])
        beam('paint', [x, 6.38, z], [Math.min(l / 2, x + 1.6), 7.18, z], 0.035, 0.035, 4, g);
    box('paint', 0, 6.95, 1, l, 0.05, 0.9, C(0x7c858a), 'FBLRTU');
    for (let x = -l / 2; x <= l / 2 + 0.1; x += l / 12) box('paint', x, 7, 1.42, 0.04, 0.9, 0.04, g, 'FBLR');
    box('paint', 0, 7.9, 1.42, l, 0.04, 0.04, g, 'FBTU');
    const sw = l * 0.94,
      y0 = 7.5,
      y1 = 7.5 + sw * 0.205;
    box('paint', 0, y0 - 0.1, 0, sw + 0.3, y1 - y0 + 0.2, 0.7, C(0x474e53), 'FBLRTU');
    wall('s2_sign', -sw / 2, sw / 2, y0, y1, 0.37, V[id], WH);
    back('s2_sign', -sw / 2, sw / 2, y0, y1, -0.37, V[id2], WH);
    for (let i = 0; i < 6; i++) {
      const x = -sw / 2 + ((i + 0.5) * sw) / 6;
      for (const k of [-1, 1]) {
        beam('paint', [x, y1 + 0.1, k * 0.4], [x, y1 + 0.5, k * 1.5], 0.03, 0.03, 4, g);
        box('paint', x, y1 + 0.42, k * 1.55, 0.4, 0.12, 0.25, DK, 'FBLRTU');
      }
    }
  }
  gantry(-4888, 'gRent', 'gMilk', 1);
  gantry(-4632, 'gRiver', 'gGreen', 1);
  // signals and direction signs
  {
    const j = L.JUNCTIONS[2],
      sj = NB.nearest(j[0], -j[1]).s,
      sk = SB.nearest(j[0], -j[1]).s;
    a.signal(NB, sj - 10, 6.7, 5);
    a.signal(SB, sk - 15.5, 6.7, 5);
    a.signal(NB, sj + 17, 6.7, 0);
    a.overhead(SB, sk - 120, 'dirB', 4.4, 2.2);
    a.overhead(NB, e(-4120), 'dirA', 4.4, 2.2);
    a.overhead(NB, e(-5780), 'dirA', 4.4, 2.2);
    a.overhead(SB, w(-5420), 'dirB', 4.4, 2.2);
    along(NB, sj - 100, 6.8);
    for (const x of [-1.2, 1.2]) {
      cyl(x + 0.9, 0, 0, 0.08, 0.07, 5.2, 9, GY);
      ccir(x + 0.9, 0, 0.16);
    }
    sgn('dir', -1.1, 2.9, 2.6, 5.1, 0.12);
  }

  // ================================================================ landmarks
  const pillarBill = (P, s, off, id, id2, bw, bh, y, turn = 0) => {
    along(P, s, off);
    sub(0, 0, turn);
    const g = C(0x4f585e);
    box('paint', 0, 0, 0, 1.8, 0.4, 1.8, CO);
    cyl(0, 0.3, 0, 0.46, 0.4, y, 18, C(0x4a565e));
    box('paint', 0, y - 0.3, 0, 1.2, 0.3, 1.4, g, 'FBLRTU');
    for (const z of [-0.6, 0.6])
      for (const yy of [y, y + bh]) box('paint', 0, yy - 0.1, z, bw, 0.16, 0.14, g, 'FBLRTU');
    for (let i = 0; i <= 10; i++) {
      const x = -bw / 2 + (i * bw) / 10;
      box('paint', x, y, 0, 0.09, bh, 1.2, g, 'LR');
      beam('paint', [x, y, -1.5], [x, y, 1.5], 0.035, 0.035, 4, g);
      if (i < 10)
        for (const z of [-1.3, 1.3]) beam('paint', [x, y - 0.02, z], [x + bw / 10, y - 0.02, z], 0.03, 0.03, 4, g);
    }
    for (const [k, i] of [
      [1, id],
      [-1, id2],
    ]) {
      (k > 0 ? wall : back)('s2_sign', -bw / 2, bw / 2, y + 0.1, y + bh, k * 0.72, V[i], WH);
    }
    box('paint', 0, y + 0.05, 0, bw + 0.06, bh, 1.42, C(0x6a7378), 'LRTU');
    ccir(0, 0, 1);
  };
  const lane = (len, id = 'stBlue') => {
    // side street, frame origin on the carriageway edge
    const g = C(pick([0x6a6864, 0x77736c, 0x8b857a]));
    flat('soil', -3.6, 3.6, -62, -0.02, 0.055, 0, g);
    for (const x of [-3.9, 3.9]) {
      box('paint', x, 0, -33, 0.22, 0.16, 56, kc(), 'FLRT');
      flat('soil', Math.min(x, x * 1.35), Math.max(x, x * 1.35), -60, -5, 0.05, 0, C(0xa89c86));
    }
    keep(() => {
      sub(5, -4.6);
      cyl(0, 0, 0, 0.035, 0.035, 2.7, 7, GY);
      wall('s2_sign', -0.55, 0.55, 2.35, 2.7, 0.05, V[id], WH);
      back('s2_sign', -0.55, 0.55, 2.35, 2.7, -0.05, V[id], WH);
      ccir(0, 0, 0.12);
    });
    for (const x of [-1, 1]) {
      const n = 2;
      for (let i = 0; i < n; i++)
        if (R() < 0.6)
          keep(() => {
            sub(x * 2.9, -24 - i * 12 - R() * 6, 0);
            park(R() < 0.5 ? 0 : 1, 0, 0, R() < 0.5 ? 0 : Math.PI, pick(CC));
          });
    }
  };

  // --- garage: big open steel shed
  function garage() {
    const w2 = 22,
      D = 30,
      SG = C(0xe9e4d2),
      IN = C(0x5a5650),
      ro = C(0xd5d9da);
    flat('paint', -w2, w2, -D, 0.6, 0.09, 0, C(0x8f8a81));
    a.back('metal', -w2, w2, 0, 5.6, -D - 0.02, 0, SG);
    wall('metal', -w2, w2, 0, 5.6, -D + 0.05, 0, IN);
    for (const s of [-1, 1]) {
      side('metal', s * w2, -D, 0, 0, 5.4, s, 0, SG);
      side('metal', s * (w2 - 0.06), -D, -0.2, 0, 5.4, -s, 0, IN);
    }
    // steel frames, front posts, roof with a cream gable set back over the canopy
    const ey = 6,
      pk = 9.6,
      gz = -5;
    for (let i = 0; i <= 4; i++) {
      const x = -w2 + 0.2 + (i * (2 * w2 - 0.4)) / 4,
        c = i % 2 ? C(0x5b7f62) : C(0xcfc9b6);
      box('paint', x, 0, 0, 0.26, 4.9, 0.26, c);
      box('paint', x, 0, 0, 0.42, 0.5, 0.42, CO);
      for (const z of [-10, -20]) if (i > 0 && i < 4) box('paint', x, 0, z, 0.22, 6, 0.22, C(0x7d766a), 'FBLR');
      beam('paint', [x, 4.8, 0], [x, 5.7, -5], 0.07, 0.07, 6, C(0x8d867a));
      ccir(x, 0, 0.3);
    }
    quad(
      'metal',
      [-w2 - 0.7, 4.75, 1.7],
      [w2 + 0.7, 4.75, 1.7],
      [w2 + 0.7, ey + 0.25, gz],
      [-w2 - 0.7, ey + 0.25, gz],
      [0, 0, 23, 3.4],
      ro,
    );
    quad('paint', [w2, 4.7, 1.6], [-w2, 4.7, 1.6], [-w2, ey + 0.1, gz], [w2, ey + 0.1, gz], id0, C(0x6f6a60));
    box('paint', 0, 4.62, 1.72, 2 * w2 + 1.5, 0.2, 0.1, C(0xf0eee6), 'FBLRTU');
    for (let i = 0; i < 3; i++) cyl(-w2 + 11 * i + 0.1, 0, 0.25, 0.05, 0.05, 4.7, 6, OFF);
    const g = [
      [-w2 - 0.3, ey],
      [0, pk],
      [w2 + 0.3, ey],
    ];
    for (const s of [0, 1]) {
      const [p, q] = [g[s], g[s + 1]];
      quad(
        'metal',
        [p[0], ey - 0.2, gz + 0.02],
        [q[0], ey - 0.2, gz + 0.02],
        [q[0], q[1], gz + 0.02],
        [p[0], p[1], gz + 0.02],
        [0, 0, 11, 1.8],
        SG,
      );
      quad(
        'metal',
        s ? [q[0] + 0.4, q[1] - 0.05, gz + 0.4] : [0, pk + 0.1, gz + 0.4],
        s ? [q[0] + 0.4, q[1] - 0.05, -D - 0.4] : [0, pk + 0.1, -D - 0.4],
        s ? [0, pk + 0.1, -D - 0.4] : [p[0] - 0.4, p[1] - 0.05, -D - 0.4],
        s ? [0, pk + 0.1, gz + 0.4] : [p[0] - 0.4, p[1] - 0.05, gz + 0.4],
        [0, 0, 13, 11],
        ro,
      );
      beam('paint', [p[0], p[1] + 0.05, gz + 0.15], [q[0], q[1] + 0.05, gz + 0.15], 0.13, 0.13, 5, C(0xcfcabb));
      a.back('metal', p[0], q[0], 5, ey + 0.1, -D - 0.05, 0, SG);
      quad(
        'paint',
        [p[0], p[1] - 0.1, -D],
        [p[0], p[1] - 0.1, gz],
        [q[0], q[1] - 0.1, gz],
        [q[0], q[1] - 0.1, -D],
        id0,
        C(0x4c4842),
      );
    }
    tri('metal', [w2, ey, -D - 0.05], [-w2, ey, -D - 0.05], [0, pk, -D - 0.05], SG);
    for (let i = 0; i < 8; i++)
      sgn(i % 3 === 1 ? 'garR' : i === 6 ? 'garR' : 'garG', -w2 + 0.5 + i * 5.4, -w2 + 5.6 + i * 5.4, 3.95, 4.62, 0.1);
    // left bay: potted trees and lattice; middle: cars and lift; right: bikes, tank, planter
    for (let i = 0; i < 13; i++)
      pot(-w2 + 1 + (i % 7) * 1.45, -1.4 - ((i / 7) | 0) * 1.6 + rr(-0.2, 0.2), rr(0.24, 0.4), rr(0.4, 0.7));
    for (let i = 0; i < 9; i++) {
      const x = -w2 + 1 + i * 1.2;
      box('paint', x, 0.1, -6, 0.06, 3.2, 0.06, C(0xa33a26), 'FBLR');
    }
    for (const y of [0.4, 1.7, 3.1]) box('paint', -w2 + 5.8, y, -6, 10, 0.06, 0.06, C(0xa33a26), 'FBTU');
    wall('fac', -w2 + 0.5, -w2 + 11, 0.1, 3.6, -9, U.gStore, C(0xc9b99a));
    keep(() => {
      a.noCol = 1;
      a.parkY = 0.12;
      park(0, 2.2, -7, 0.12, 0xeceded);
      park(0, 6.6, -11, -0.1, 0x8f969b);
      park(0, -5, -14, 0.3, 0x24272b);
      a.parkY = 0;
      a.noCol = 0;
    });
    for (const x of [-1, 5])
      for (const z of [-1.5, 1.5]) box('paint', x + z * 0.1, 0.1, -16 + z, 0.3, 3.2, 0.3, C(0x2458a0));
    wall('fac', -6, 3, 0.1, 3.7, -21, U.gTools, C(0xb8b2a6));
    wall('fac', 3, 12, 0.1, 3.7, -21, U.gStore, C(0xa8a296));
    for (let i = 0; i < 16; i++) {
      const x = 9 + (i % 4) * 0.74,
        y = 0.1 + ((i / 4) | 0) * 0.24;
      beam('paint', [x, y, -5], [x, y + 0.22, -5], 0.34, 0.34, 14, C(0x1f2022), true);
    }
    box('paint', 9.5, 0.1, -3, 2.4, 0.85, 0.7, C(0x2f6f9f));
    box('paint', 9.5, 0.95, -3, 2.6, 0.06, 0.8, C(0x9b7a52));
    for (let i = 0; i < 6; i++)
      box(
        'paint',
        8.6 + i * 0.35,
        1.01,
        -3,
        0.16,
        rr(0.15, 0.35),
        0.16,
        C(pick([0xc8402e, 0xe2a72b, 0x2f6fae, 0x222222])),
      );
    a.scooter(13.4, 1.6, 1.3);
    a.scooter(15, 2.2, 1.1);
    a.scooter(-9.5, 2.4, -1.2);
    fridge(-11.2, -0.9, RED);
    tab(12, -2.4);
    for (let i = 0; i < 4; i++) stool(11 + i * 0.6, -1.6, pick([RED, BLU]));
    cyl(16.4, 1.1, -0.6, 0.42, 0.42, 0.9, 14, C(0xeeeeea));
    box('paint', 16.4, 0.1, -0.6, 0.9, 1, 0.9, C(0x8a3a2b));
    box('paint', 18.8, 0.1, 0.8, 4.6, 0.55, 0.9, C(0x9b4a35));
    for (let i = 0; i < 6; i++) bush(16.9 + i * 0.75, 0.75, 0.8, rr(0.35, 0.6));
    for (let i = 0; i < 4; i++) pot(17.5 + i * 1.2, 2.1, 0.3, 0.5);
    for (let i = 0; i < 5; i++) bush(20.6 + rr(-0.4, 0.4), 1 + i * 0.6, -0.5 + rr(-0.5, 0.5), 0.8);
    box('paint', -13.2, 4.3, -2, 1.4, 0.06, 0.3, C(0xfdf8e2), 'FBU');
    for (let i = 0; i < 4; i++) box('paint', -8 + i * 8, 5.2, -8, 1.4, 0.06, 0.2, C(0xfffbe8), 'FBU');
    cobb(0, -15.5, 44, 29);
    cobb(18.8, 0.9, 4.8, 1.2);
    cobb(9.5, -3, 2.6, 1);
  }
  // --- eleven storey hospital with a curved blue glass front
  function hospital() {
    const fh = 3.9,
      n = 11,
      H = n * fh,
      r = 13,
      WT = C(0xe9ecee),
      BL = C(0x2f6fb4),
      B2 = C(0x3f86c8),
      PN = C(0xdde2e5),
      sg = 16,
      x0 = -18,
      x1 = 16;
    // plan: left slab (flat), rounded bay in the middle, right slab
    for (let k = 0; k < n; k++) {
      const y = k * fh,
        last = k === n - 1;
      for (let i = 0; i < 3; i++) {
        quad(
          's2_tall',
          [x0 + i * 2.6, y, 0],
          [x0 + (i + 1) * 2.6, y, 0],
          [x0 + (i + 1) * 2.6, y + fh, 0],
          [x0 + i * 2.6, y + fh, 0],
          [lerp(V.tower[0], V.tower[2], 0.02), V.tower[1], lerp(V.tower[0], V.tower[2], 0.52), V.tower[3]],
          i === 1 ? WT.map(v => v * 0.97) : WT,
        );
      }
      if (k) {
        wall('s2_glass', x0 + 2.4, x0 + 5.4, y + 0.06, y + fh - 0.06, 0.16, 0, k % 2 ? BL : B2);
      }
      for (let i = 0; i < sg; i++) {
        const t0 = -1.05 + (i * 2.1) / sg,
          t1 = -1.05 + ((i + 1) * 2.1) / sg,
          P = (t, q, yy) => [2 + Math.sin(t) * q, yy, -9 + Math.cos(t) * q],
          pier = (i + (k >> 1)) % 4 === 0;
        const cc = i % 2 ? BL : B2;
        quad(
          pier ? 's2_clean' : 's2_glass',
          P(t0, r, y + (pier ? 0 : 0.95)),
          P(t1, r, y + (pier ? 0 : 0.95)),
          P(t1, r, y + fh),
          P(t0, r, y + fh),
          id0,
          pier ? WT : cc.map(v => v * rr(0.85, 1.1)),
        );
        if (!pier) {
          quad(
            's2_clean',
            P(t0, r + 0.22, y),
            P(t1, r + 0.22, y),
            P(t1, r + 0.22, y + 0.95),
            P(t0, r + 0.22, y + 0.95),
            [0, 0, 0.5, 0.3],
            WT,
          );
          quad(
            's2_clean',
            P(t0, r + 0.22, y + 0.95),
            P(t1, r + 0.22, y + 0.95),
            P(t1, r, y + 0.95),
            P(t0, r, y + 0.95),
            id0,
            PN,
          );
        }
      }
      box('s2_clean', 2 - 0, y + fh - 0.12, -9, 0.01, 0.01, 0.01, WT, 'T');
      for (let i = 0; i < 2; i++)
        quad(
          's2_tall',
          [13.3 + i * 2.6, y, -3.5],
          [15.9 + i * 2.6, y, -3.5],
          [15.9 + i * 2.6, y + fh, -3.5],
          [13.3 + i * 2.6, y + fh, -3.5],
          [V.tower[0], V.tower[1], lerp(V.tower[0], V.tower[2], 0.5), V.tower[3]],
          WT,
        );
      for (const [x, d, z1] of [
        [x0, -1, 0],
        [18.5, 1, -3.5],
      ])
        for (let i = 0; i < 4; i++) {
          const a0 = z1 - (i * (22 + z1)) / 4,
            b0 = z1 - ((i + 1) * (22 + z1)) / 4;
          side('s2_tall', x, b0, a0, y, y + fh, d, V.tower, WT);
          if (d < 0 && (i === 1 || i === 3) && k)
            side('s2_glass', x - 0.1, b0 + 0.5, a0 - 0.5, y + 0.05, y + fh - 0.05, d, 0, BL);
        }
      for (let i = 0; i < 5; i++) back('s2_tall', x0 + i * 7.3, x0 + (i + 1) * 7.3, y, y + fh, -22, V.tower, WT);
    }
    flat('s2_clean', x0, 18.5, -22, 0, H, 0, C(0xb0aea6));
    box('s2_clean', (x0 + 18.5) / 2, H, -21.8, 36.5, 1.4, 0.3, WT);
    box('s2_clean', x0 + 0.15, H, -11, 0.3, 1.4, 22, WT, 'LRT');
    box('s2_clean', 18.35, H, -12.7, 0.3, 1.4, 18.4, WT, 'LRT');
    box('s2_clean', x0 + 4, H, 0, 8, 1.4, 0.3, WT, 'FBLRT');
    for (let i = 0; i < sg; i++) {
      const t0 = -1.05 + (i * 2.1) / sg,
        t1 = t0 + 2.1 / sg,
        P = (t, q, yy) => [2 + Math.sin(t) * q, yy, -9 + Math.cos(t) * q];
      quad(
        's2_clean',
        P(t0, r + 0.5, H - 0.4),
        P(t1, r + 0.5, H - 0.4),
        P(t1, r + 0.5, H + 3.4),
        P(t0, r + 0.5, H + 3.4),
        id0,
        WT,
      );
      quad(
        's2_clean',
        P(t0, r + 0.5, H + 3.4),
        P(t1, r + 0.5, H + 3.4),
        P(t1, r - 4, H + 3.4),
        P(t0, r - 4, H + 3.4),
        id0,
        PN,
      );
      tri('s2_clean', P(t0, r + 0.22, H - 0.02), P(t1, r + 0.22, H - 0.02), [2, H, -9], PN);
    }
    box('s2_clean', 2, H + 3.4, -8, 7, 3, 6, WT);
    beam('s2_clean', [2, H + 6.4, -8], [2, H + 13, -8], 0.12, 0.04, 6, GY);
    a.tank(-10, H, -14);
    a.tank(-7, H, -14);
    wall('s2_tall', x0 + 0.4, x0 + 7.6, H - 3.2, H - 1.8, 0.3, V.hosp, WH);
    keep(() => {
      sub(2, -9, -0.1);
      wall('s2_tall', -5, 5, H + 0.8, H + 2.7, r + 0.75, V.hosp, WH);
    });
    box('s2_clean', 0, 4.4, 5, 16, 0.5, 9, WT, 'FBLRTU');
    for (const x of [-7, -2.3, 2.3, 7]) cyl(x, 0, 8.6, 0.35, 0.35, 4.4, 14, WT);
    wall('s2_glass', -8, 8, 0.1, 4, 4.3, 0, C(0x2b4a63));
    flat('s2_clean', -20, 20, 0, 16, 0.08, 0, C(0xb9b6ad));
    cobb(0, -9, 37, 27);
    for (let i = 0; i < 5; i++) park(0, -14 + i * 2.9, 13, i % 2 ? 0 : Math.PI, CC[i]);
  }
  // --- low clinic with a blue roof band
  function blueLow() {
    const w2 = 13,
      D = 12,
      BL = C(0x2b7cc4),
      Wt = C(0xf0f1ee);
    box('paint', 0, 3.4, -D / 2 + 0.6, 2 * w2 + 1.4, 1.1, D + 1.4, BL, 'FBLRTU');
    box('paint', 0, 4.5, -D / 2 + 0.6, 2 * w2 + 1.6, 0.12, D + 1.6, Wt, 'FBLRTU');
    box('fac', 0, 0, -D / 2, 2 * w2, 3.4, D, Wt, 'BLR', U.sPlain);
    for (let i = 0; i < 8; i++) {
      const x = -w2 + ((i + 0.5) * 2 * w2) / 8;
      wall('s2_glass', x - 1.5, x + 1.5, 0.5, 3.3, -0.3, 0, C(0x31506a));
      box('paint', x, 0.1, -0.2, 3.2, 0.42, 0.3, Wt);
      box('paint', x + w2 / 8, 0, 0, 0.3, 3.4, 0.36, Wt);
      box('paint', x, 0.5, -0.27, 0.05, 2.8, 0.05, Wt, 'FLR');
      box('paint', x, 2.4, -0.27, 3, 0.05, 0.05, Wt, 'FTU');
    }
    sgn('hosp', -4, 4, 3.45, 4.45, 1.36);
    flat('paint', -w2, w2, 0, 5, 0.1, 0, C(0xb4b0a7));
    cobb(0, -D / 2, 2 * w2, D);
    for (let i = 0; i < 3; i++) park(0, -8 + i * 6, 3.4, 1.57, pick(CC));
  }
  const framedBoard = (id, bw, bh, y, turn) =>
    keep(() => {
      sub(0, 0, turn);
      const g = C(0x5c666c);
      for (const x of [-bw * 0.38, 0, bw * 0.38]) {
        box('paint', x, 0, -0.15, 0.2, y + bh, 0.2, g, 'FBLR');
        beam('paint', [x, y + bh * 0.6, -0.2], [x, 0, -2.6], 0.06, 0.06, 6, g);
        ccir(x, -0.15, 0.2);
        ccir(x, -2.6, 0.15);
      }
      for (const q of [y - 0.1, y + bh]) box('paint', 0, q, -0.05, bw + 0.3, 0.14, 0.2, g, 'FBLRTU');
      sgn(id, -bw / 2, bw / 2, y, y + bh, 0.05);
    });

  // --- cream sheet-metal hall with drink stalls
  function creamHall() {
    const w2 = 19,
      D = 26,
      c = C(0xddcfa4),
      h = 6.2,
      pk = 9.8,
      rf = C(0xd8c98f),
      z0 = -1;
    const zs = [
      [z0, h],
      [-D / 2, pk],
      [-D, h],
    ];
    wall('s2_clean', -w2, w2, 0.6, h, z0, 0, c);
    wall('paint', -w2, w2, 0, 0.6, z0 + 0.02, 0, C(0xb7ad96));
    a.back('metal', -w2, w2, 0, h, -D, 0, c);
    for (const s of [-1, 1]) {
      side('s2_clean', s * w2, -D, z0, 0, h, s, 0, c);
      const P = zs.map(([z, y]) => [s * w2, y, z]);
      s > 0 ? tri('s2_clean', P[0], P[2], P[1], c, [0, 0, 11, 2]) : tri('s2_clean', P[2], P[0], P[1], c, [0, 0, 11, 2]);
      for (let i = 0; i < 7; i++)
        box(
          'paint',
          s * (w2 + 0.03),
          0.1,
          z0 - 0.1 - i * 4.1,
          0.06,
          h + (i === 3 ? 3.2 : i === 0 || i === 6 ? 0 : i === 1 || i === 5 ? 1.1 : 2.2),
          0.14,
          C(0xb39f70),
          'FBLR',
        );
      box('paint', s * (w2 + 0.04), h - 0.1, -D / 2, 0.06, 0.16, D, C(0xb39f70), 'LRTU');
    }
    quad(
      'metal',
      [-w2 - 0.8, h - 0.15, z0 + 0.9],
      [w2 + 0.8, h - 0.15, z0 + 0.9],
      [w2 + 0.8, pk + 0.1, -D / 2],
      [-w2 - 0.8, pk + 0.1, -D / 2],
      [0, 0, 20, 6.6],
      rf,
    );
    quad(
      'metal',
      [w2 + 0.8, h - 0.15, -D - 0.9],
      [-w2 - 0.8, h - 0.15, -D - 0.9],
      [-w2 - 0.8, pk + 0.1, -D / 2],
      [w2 + 0.8, pk + 0.1, -D / 2],
      [0, 0, 20, 6.6],
      rf,
    );
    box('paint', 0, h - 0.3, z0 + 0.95, 2 * w2 + 1.7, 0.2, 0.1, C(0xa99a6d), 'FBLRTU');
    box('metal', 0, pk, -D / 2, 2 * w2 + 1.7, 0.2, 0.7, rf);
    for (let i = 1; i < 19; i++) box('paint', -w2 + i * 2, 0.6, z0 + 0.02, 0.05, h - 0.7, 0.04, C(0xc4b588), 'FLR');
    for (let i = 0; i < 5; i++) {
      const x = -w2 + 3 + i * 8;
      box('fac', x + 2, 4.2, z0 + 0.03, 3, 1, 0.05, WH, 'F', [
        U.lattice[0],
        U.lattice[1],
        U.lattice[2],
        lerp(U.lattice[1], U.lattice[3], 0.4),
      ]);
    }
    wall('fac', -17, -12.5, 0, 4, z0 + 0.05, U.metalDoor, C(0xcfc29b));
    wall('s2_sign', -7, 1, 0.1, 3, z0 + 0.06, V.packed, WH);
    wall('s2_sign', 5, 12, 0.1, 3, z0 + 0.06, V.packed, WH);
    // lean-to awnings, green and dull red
    for (const [p, q, cl, y] of [
      [-9, 2, 0x5f8f86, 3.5],
      [2.4, 13, 0x77a08f, 3.4],
      [13.4, 18.4, 0x9aa3a6, 3.2],
    ]) {
      quad(
        'metal',
        [p, y - 0.7, 3.4],
        [q, y - 0.7, 3.4],
        [q, y + 0.35, z0],
        [p, y + 0.35, z0],
        [0, 0, (q - p) / 2, 2],
        C(cl),
      );
      for (let x = p + 0.15; x <= q; x += (q - p - 0.3) / 3) {
        box('paint', x, 0, 3.2, 0.09, y - 0.75, 0.09, C(0x7d7a70), 'FBLR');
        beam('paint', [x, y - 0.75, 3.3], [x, y + 0.2, z0], 0.035, 0.035, 4, C(0x7d7a70));
      }
      box('paint', (p + q) / 2, y - 0.95, 3.42, q - p, 0.25, 0.03, C(pick([0xb7352a, 0x2b63a5, 0xd8cda8])), 'FBTU');
    }
    drinks(-6, 5.2, RED, RED);
    drinks(-1.2, 4.6, C(0x3d7f78), C(0x3d7f78));
    drinks(5.8, 5, YEL, YEL);
    drinks(11, 4.6, RED, OFF);
    for (const x of [-4, 2, 8]) {
      tab(x, 1.4);
      for (let i = 0; i < 3; i++) stool(x - 0.5 + i * 0.5, 2.1, pick([RED, BLU, GRN]));
    }
    fridge(-8.2, 0, BLU);
    fridge(-7.2, 0, RED);
    fridge(3.2, 0, RED);
    chest(4.6, 0.1, OFF);
    for (let i = 0; i < 5; i++) a.crates(12.6 + (i % 3) * 0.7, -0.1 + ((i / 3) | 0) * 0.6);
    sgn('drink', -6.8, -4.6, 2.75, 3.4, 3.5);
    sgn('drink', 7, 9.2, 2.7, 3.35, 3.5);
    a.scooter(15, 4.4, 2.9);
    a.scooter(16, 4.5, 3.3);
    a.scooter(17.1, 4.4, 3.1);
    for (let i = 0; i < 10; i++) stone(-w2 + 1 + i * 0.7, 0.05, 1 + rr(-0.8, 1), rr(0.15, 0.4), C(0x9a8f80));
    cobb(0, -D / 2 - 0.5, 2 * w2, D - 1);
  }
  // --- dark red brick shop with barrels of plants, teal lean-to beside it
  function brickShop() {
    const br = C(0x9b4a3c),
      u = U.sBrick;
    for (const [p, q, y0, y1] of [
      [-8, -5.4, 0, 4],
      [5.4, 8, 0, 4],
      [-5.4, 5.4, 3.1, 4],
    ])
      grid(
        'fac',
        [p, y0, 0],
        [q, y0, 0],
        [q, y1, 0],
        [p, y1, 0],
        Math.max(1, Math.round((q - p) / 2.3)),
        Math.max(1, Math.round((y1 - y0) / 2)),
        u,
        br,
      );
    for (const s of [-1, 1]) {
      const x = s * 8;
      s > 0
        ? grid('fac', [x, 0, 0], [x, 0, -11], [x, 4, -11], [x, 4, 0], 5, 2, u, br)
        : grid('fac', [x, 0, -11], [x, 0, 0], [x, 4, 0], [x, 4, -11], 5, 2, u, br);
    }
    wall('fac', -5.4, 5.4, 0.1, 3.1, -2.6, U.gStore, C(0x8d7a66));
    flat('paint', -8, 8, -3, 3, 0.12, 0, C(0xa39c90));
    quad('metal', [-8.8, 3.7, 3], [8.8, 3.7, 3], [8.8, 5.6, -5.5], [-8.8, 5.6, -5.5], [0, 0, 9, 4.4], C(0xa23c30));
    quad('metal', [8.8, 3.7, -12], [-8.8, 3.7, -12], [-8.8, 5.6, -5.5], [8.8, 5.6, -5.5], [0, 0, 9, 4], C(0xa23c30));
    for (const x of [-8.4, -2.8, 2.8, 8.4]) box('paint', x, 0, 2.8, 0.16, 3.7, 0.16, C(0x6b4a3a), 'FBLR');
    for (const x of [-3, 3]) {
      tab(x, 0);
      for (let i = 0; i < 4; i++) stool(x - 0.7 + i * 0.45, 0.8, C(0x6b4a3a));
    }
    keep(() => {
      sub(8.6, 6.4, -1.2);
      for (const x of [-1, 1]) box('paint', x, 0, 0, 0.1, 5, 0.1, C(0x5a2a22), 'FBLR');
      box('paint', 0, 1.6, 0, 2.3, 3.5, 0.14, C(0x7d1f22));
      wall('s2_sign', -0.95, 0.95, 2, 4.8, 0.09, V.sideG, C(0xe08070));
      ccir(0, 0, 1);
    });
    for (let i = 0; i < 6; i++) {
      const x = -1.5 + i * 1.5,
        b = C(pick([0x23548c, 0x2b63a5, 0x8a8f92]));
      beam('paint', [x, 0.08, 5.2], [x, 0.85, 5.2], 0.36, 0.38, 14, b, true);
      beam('paint', [x, 0.45, 5.2], [x, 0.5, 5.2], 0.4, 0.4, 14, b);
      bush(x, 1.2, 5.2, rr(0.5, 0.85));
    }
    cobb(2.3, 5.2, 9, 0.9);
    a.scooter(-5, 4.6, 0.2);
    a.scooter(-6.2, 4.7, -0.1);
    palm(12, -5, 7.5, 3.2);
    palm(14.5, -2.5, 5.6, 2.8);
    for (let i = 0; i < 9; i++) bush(10.5 + rr(0, 7), rr(0.4, 1.2), rr(-6, 0.5), rr(0.8, 1.5));
    cobb(13.5, -3, 8, 6);
    cobb(0, -5.8, 16, 11);
  }
  function tealHut() {
    const T1 = C(0x5b9a94);
    for (const x of [-3.4, 0, 3.4])
      for (const z of [-3, 1.6]) box('paint', x, 0, z, 0.11, 2.5, 0.11, C(0x74604a), 'FBLR');
    quad('metal', [-4, 2.35, 2.1], [4, 2.35, 2.1], [4, 3.2, -3.5], [-4, 3.2, -3.5], [0, 0, 4, 2.9], T1);
    wall('metal', -3.4, 3.4, 0, 2.6, -3, 0, C(0x9aa5a0));
    goods(-3.2, 1.4, 0.3, 2.3, -2.9);
    counter(-1, 0.7, 3, C(0x8a6a48));
    a.crates(2.4, 0.2);
    a.crates(3, 0.5);
    stool(1.2, 1.8, BLU);
    cobb(0, -0.8, 7, 5);
    foodcart(6.6, 3.2, 0.15);
    for (let i = 0; i < 4; i++) bush(-5 - i * 0.9, 0.5, 1.4 + rr(-1, 1), 0.7);
  }

  // --- long restaurant hall with carved columns
  function restaurant() {
    const w2 = 29,
      D = 15,
      SA = C(0xc4774f),
      BG = C(0x8a9aa6),
      WD = C(0x6a3d22),
      WL = C(0x4a2a18);
    flat('paint', -w2, w2, -D, 1.4, 0.16, 0, C(0x9c6f54));
    wall('paint', -w2, w2, 0, 0.16, 1.4, 0, C(0x8a8378));
    for (let i = 0; i <= 14; i++) {
      const x = -w2 + 0.5 + (i * (2 * w2 - 1)) / 14,
        tall = i > 2;
      if (tall) {
        box('s2_sign', x, 0.16, 0, 0.52, 1, 0.52, WH, 'FBLR', V.carve);
        box('paint', x, 1.16, 0, 0.62, 0.1, 0.62, WD, 'FBLRTU');
        for (const [y, r0, r1, h] of [
          [1.26, 0.24, 0.17, 0.22],
          [1.48, 0.17, 0.2, 0.9],
          [2.38, 0.2, 0.15, 0.3],
          [2.68, 0.15, 0.24, 0.24],
        ])
          cyl(x, y, 0, r0, r1, h, 14, WD, false);
        box('s2_sign', x, 2.92, 0, 0.56, 0.42, 0.56, WH, 'FBLRTU', V.carve);
        for (const s of [-1, 1])
          quad(
            's2_sign',
            [x + s * 0.25, 2.9, 0.02],
            [x + s * 0.95, 3.32, 0.02],
            [x + s * 0.95, 3.38, 0.02],
            [x + s * 0.25, 3.38, 0.02],
            V.carve,
            WH,
          );
      } else box('paint', x, 0.16, 0, 0.14, 3.2, 0.14, C(0xa9a49a), 'FBLR');
      ccir(x, 0, 0.3);
    }
    wall('s2_sign', -w2, 0, 0.16, 3.5, -D + 0.1, V.packed, C(0x9b7a5c));
    for (let i = 0; i < 9; i++)
      wall('fac', i * 3.2, (i + 1) * 3.2, 0.16, 3.5, -D + 0.1, U[i % 3 === 1 ? 'gGate' : 'gCafe'], C(0xa08a72));
    for (const s of [-1, 1]) {
      side('paint', s * w2, -D, 0, 0, 4, s, 0, SA);
      side('paint', s * (w2 - 0.05), -D, -0.1, 0, 4, -s, 0, WL);
    }
    a.under('paint', -w2, w2, -D, 1.6, 3.42, C(0x4d3a2c));
    for (let i = 0; i < 18; i++) box('paint', -w2 + 1.6 + i * 3.2, 3.2, -4, 0.12, 0.2, 7, WL, 'FBLRU');
    // tables, chairs and big planters inside
    for (let i = 0; i < 16; i++)
      for (const z of [-3, -7]) {
        const x = -w2 + 2.4 + i * 3.5;
        if (R() < 0.15) continue;
        box('paint', x, 0.85, z, 1.5, 0.07, 0.9, C(0x7a4a2a), 'FBLRTU');
        for (const k of [-0.6, 0.6]) box('paint', x + k, 0.16, z, 0.1, 0.7, 0.6, WL, 'FBLR');
        for (const k of [-0.45, 0.45])
          for (const j of [-0.8, 0.8]) {
            box('paint', x + k, 0.55, z + j, 0.42, 0.06, 0.42, WD, 'FBLRT');
            box('paint', x + k, 0.16, z + j, 0.34, 0.4, 0.34, WL, 'FBLR');
            box('paint', x + k, 0.6, z + j + Math.sign(j) * 0.2, 0.42, 0.6, 0.05, WD);
          }
      }
    for (let i = 0; i < 12; i++) pot(-w2 + 3 + i * 4.7, 0.85, 0.3, 0.5, i % 3, 0.16);
    // fascia: blue-grey sheet on the left, salmon eave, raised orange block with the dark-blue banner on the right
    quad(
      'metal',
      [-w2 - 0.4, 3.45, 2.6],
      [-1, 3.45, 2.6],
      [-1, 3.9, -0.4],
      [-w2 - 0.4, 3.9, -0.4],
      [0, 0, 14, 1.5],
      SA,
    );
    box('paint', -w2 / 2 - 0.7, 3.3, 2.6, w2 - 0.5, 0.3, 0.12, SA, 'FBLRTU');
    wall('metal', -w2 - 0.2, -1, 3.9, 5.5, -0.35, 0, BG);
    box('paint', -w2 / 2 - 0.6, 5.5, -0.45, w2 - 0.6, 0.16, 0.4, C(0xaab5bd), 'FBLRTU');
    for (let i = 0; i < 8; i++) box('paint', -w2 + i * 3.8, 3.9, -0.3, 0.1, 1.6, 0.08, C(0x76848f), 'FLR');
    box('paint', w2 / 2, 3.45, 0.2, w2 + 1, 2.5, 1.2, SA, 'FBLRTU');
    box('paint', w2 / 2, 5.95, 0.2, w2 + 1.4, 0.22, 1.6, C(0xe0a07c), 'FBLRTU');
    box('paint', w2 / 2, 3.35, 0.85, w2 + 1.2, 0.16, 0.2, C(0xe0a07c), 'FBLRTU');
    sgn('restB', 1.4, w2 - 1.6, 3.95, 5.65, 0.92, { fr: C(0xb98a34) });
    for (let i = 0; i < 4; i++) {
      const x = 4 + i * 7;
      beam('paint', [x, 6.1, 0.4], [x, 6.4, 1.6], 0.025, 0.025, 5, DK);
      box('paint', x, 6.3, 1.65, 0.3, 0.12, 0.2, DK, 'FBLRTU');
    }
    // roofs: green gable facing the road behind the banner, red tiles to the left
    const gx = 11,
      gw = 9,
      gy = 6,
      gp = 10.2,
      G1 = C(0x2f6b4a),
      G2 = C(0x3c4f45);
    tri('metal', [gx - gw, gy, -2.5], [gx + gw, gy, -2.5], [gx, gp, -2.5], C(0x3a5c50), [0, 0, 9, 2.1]);
    quad(
      'metal',
      [gx - gw - 0.6, gy - 0.25, -26],
      [gx - gw - 0.6, gy - 0.25, -1.8],
      [gx, gp + 0.1, -1.8],
      [gx, gp + 0.1, -26],
      [0, 0, 12, 5],
      G1,
    );
    quad(
      'metal',
      [gx + gw + 0.6, gy - 0.25, -1.8],
      [gx + gw + 0.6, gy - 0.25, -26],
      [gx, gp + 0.1, -26],
      [gx, gp + 0.1, -1.8],
      [0, 0, 12, 5],
      G1,
    );
    for (const s of [-1, 1])
      beam('paint', [gx + s * (gw + 0.6), gy - 0.2, -1.75], [gx, gp + 0.15, -1.75], 0.12, 0.12, 5, G2);
    box('paint', gx, 5.8, -14, 18, 0.3, 24, C(0xbdb6a6), 'FBLR');
    const T = U.tile,
      RT = C(0xa5452f);
    grid('fac', [-w2 - 0.5, 5.6, -1], [gx - gw, 5.6, -1], [gx - gw - 3, 8.8, -8], [-w2 + 3, 8.8, -8], 5, 1, T, RT);
    grid('fac', [gx - gw, 5.6, -15], [-w2 - 0.5, 5.6, -15], [-w2 + 3, 8.8, -8], [gx - gw - 3, 8.8, -8], 5, 1, T, RT);
    tri('fac', [-w2 - 0.5, 5.6, -15], [-w2 - 0.5, 5.6, -1], [-w2 + 3, 8.8, -8], RT, T);
    tri('fac', [gx - gw, 5.6, -1], [gx - gw, 5.6, -15], [gx - gw - 3, 8.8, -8], RT, T);
    beam('paint', [-w2 + 3, 8.85, -8], [gx - gw - 3, 8.85, -8], 0.16, 0.16, 6, C(0xc46a4a));
    quad('metal', [gx + gw, 6, 0.2], [w2, 6, 0.2], [w2, 6.6, -15], [gx + gw, 6.6, -15], [0, 0, 5, 7], C(0x8a9298));
    a.back('paint', -w2, w2, 0, 5.8, -D, 0, C(0xcfc4ae));
    for (const [x, r] of [
      [-20, 0],
      [-17, 0],
      [-13.8, 0.05],
      [20, 0],
    ])
      park(0, x, 5.2, r + (R() < 0.5 ? 0 : Math.PI), pick(CC));
    for (let i = 0; i < 9; i++) a.scooter(-7 + i * 0.9 + (i > 4 ? 3 : 0), 4, rr(-0.1, 0.1) + Math.PI);
    park(1, 15, 5.4, 1.2, pick(TC));
    cobb(0, -D / 2 - 0.6, 2 * w2, D - 1.2);
  }

  // --- pharmacy and shops packed with goods
  function stripeAwn(x0, x1, y, z, c1, c2) {
    const n = Math.round((x1 - x0) / 0.34);
    for (let i = 0; i < n; i++) {
      const p = lerp(x0, x1, i / n),
        q = lerp(x0, x1, (i + 1) / n),
        c = i & 1 ? c1 : c2;
      quad('paint', [p, y - 0.75, z], [q, y - 0.75, z], [q, y, 0.1], [p, y, 0.1], [0, 0, 0.1, 0.7], c);
      quad(
        'paint',
        [q, y - 0.76, z],
        [p, y - 0.76, z],
        [p, y - 0.01, 0.1],
        [q, y - 0.01, 0.1],
        [0, 0, 0.1, 0.7],
        c.map(v => v * 0.55),
      );
      quad('paint', [p, y - 1, z], [q, y - 1, z], [q, y - 0.75, z], [p, y - 0.75, z], [0, 0, 0.1, 0.1], c);
    }
    for (const x of [x0 + 0.1, x1 - 0.1]) {
      cyl(x, 0.1, z - 0.05, 0.035, 0.035, y - 0.9, 7, ST, false);
    }
  }
  const racks = (x0, x1, z) => {
    for (let x = x0; x < x1 - 0.8;) {
      const k = R(),
        l = rr(1, 1.7);
      if (k < 0.35) {
        for (const y of [0.25, 0.7, 1.15]) box('paint', x + l / 2, y, z, l, 0.04, 0.45, ST, 'FBLRT');
        for (const q of [0, l]) box('paint', x + q, 0.1, z, 0.04, 1.5, 0.4, ST, 'FBLR');
        for (const y of [0.29, 0.74, 1.19]) {
          const u = V.shelf,
            u0 = lerp(u[0], u[2], R() * 0.55),
            q = [u0, u[1], u0 + (u[2] - u[0]) * 0.24 * l, u[3]];
          box('s2_sign', x + l / 2, y, z, l - 0.06, 0.37, 0.34, WH, 'FBT', q);
        }
      } else if (k < 0.55) {
        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 2; i++)
            box(
              'fac',
              x + 0.3 + i * 0.6,
              0.1 + j * 0.33,
              z,
              0.56,
              0.32,
              0.42,
              C(pick([0xc8322c, 0x2b6cb0, 0xe2a52b, 0x2f8a5b])),
              'FBLRT',
              U.crate,
            );
      } else if (k < 0.75) {
        for (let i = 0; i < 3; i++)
          beam(
            'paint',
            [x + 0.25 + i * 0.42, 0.1, z],
            [x + 0.25 + i * 0.42, 0.52, z],
            0.15,
            0.19,
            12,
            C(pick([0xe9e9e6, 0x2b6cb0, 0xc8322c])),
            true,
          );
        box('paint', x + 0.6, 0.52, z, 1.3, 0.03, 0.4, C(0xb9a47c));
        box('fac', x + 0.6, 0.55, z, 1.2, 0.22, 0.36, WH, 'FBLRT', U.fruit);
      } else if (k < 0.88) chest(x + 0.7, z, pick([RED, OFF, BLU]));
      else a.sacks(x + 0.4, z);
      x += l + rr(0.05, 0.5);
    }
  };
  function packedShop(w0, o) {
    // one deep open bay full of goods below a normal upper storey
    const x0 = -w0 / 2,
      x1 = w0 / 2,
      wc = C(o.wall),
      H = 3.9 + o.n * 3.3,
      D = 14;
    for (const x of [x0 + 0.13, x1 - 0.13]) box('paint', x, 0.1, -0.9, 0.26, 3.8, 1.8, wc, 'FLR');
    goods(x0 + 0.25, x1 - 0.25, 0.1, 3.1, -1.7);
    box('paint', 0, 3.1, -0.85, w0, 0.8, 1.75, wc, 'FU');
    flat('paint', x0, x1, -1.8, 2.2, 0.13, 0, C(0xa79f92));
    racks(x0 + 0.4, x1 - 0.3, -0.6);
    if (o.sign !== undefined) a.shopSign(x0 + 0.1, x1 - 0.1, 3.05, 0.95, o.sign);
    for (let i = 0; i < o.n; i++) {
      const y = 3.9 + i * 3.3;
      wall('fac', x0, x1, y, y + 3.3, -0.6, U[o.up], wc);
      box('paint', 0, y - 0.05, -0.05, w0, 0.16, 1.2, C(0xe9e4d8), 'FBLRTU');
      if (o.rail)
        quad('fac', [x0, y + 0.1, 0.5], [x1, y + 0.1, 0.5], [x1, y + 1.05, 0.5], [x0, y + 1.05, 0.5], U[o.rail], WH);
      for (const x of [x0 + 0.08, x1 - 0.08]) box('paint', x, y, -0.3, 0.16, 3.3, 0.6, wc, 'FLR');
    }
    box('paint', 0, H, -0.4, w0 + 0.1, 0.7, 0.4, C(o.acc || 0xe9e4d8));
    for (const s of [-1, 1]) {
      side('fac', (s * w0) / 2, -D, -0.6, 0, H, s, U.sPlain, wc);
    }
    a.back('fac', x0, x1, 0, H, -D, U.sBack, wc);
    flat('paint', x0, x1, -D, -0.2, H + 0.02, 0, C(0xa39f95));
    if (R() < 0.6) a.tank(0, H, -5);
    cobb(0, -D / 2 - 0.4, w0, D - 0.8);
  }
  function pharmacyRow() {
    // frame centred on 40 m of frontage; the pharmacy is the near (right) end
    const at = (x, f) =>
      keep(() => {
        sub(x, 0);
        f();
      });
    at(16.5, () => {
      packedShop(7, { wall: 0xe6e2d4, n: 0 });
      box('paint', 0, 3, 0.1, 7, 2.5, 0.3, C(0xd6dadd));
      sgn('pharm', -3.3, 3.3, 3.15, 5.35, 0.32);
      stripeAwn(-3.4, 3.2, 3.05, 2.9, C(0x8fb3cf), C(0xf0efe9));
      racks(-3.2, 2.8, 1.2);
      keep(() => {
        sub(-2.4, 4.2);
        umb(0, 0, 1.5, 2.3, C(0x9cc0de), C(0x8fb6d8));
        for (const [p, q] of [
          [0.6, 0.18],
          [0.18, 0.6],
        ])
          quad(
            'paint',
            [-p / 2, 2.52, 1.02 + q / 2],
            [p / 2, 2.52, 1.02 + q / 2],
            [p / 2, 2.68, 0.86 - q / 2 + 0.2],
            [-p / 2, 2.68, 0.86 - q / 2 + 0.2],
            id0,
            C(0x2f6fc0),
          );
        counter(0, 0, 1.7, C(0xb9bec1));
        cobb(0, 0, 1.8, 0.8);
      });
      for (let i = 0; i < 3; i++) {
        beam(
          'paint',
          [0.6 + i * 0.5, 0.14, 3.1],
          [0.6 + i * 0.5, 0.5, 3.1],
          0.16,
          0.2,
          14,
          C([0xf0f0ec, 0xd8443a, 0xf0f0ec][i]),
          true,
        );
      }
    });
    at(9.8, () => {
      packedShop(6, { wall: 0xc9b48a, n: 2, up: 'uBrown', rail: 'rGold', sign: 9 });
      a.awning(-2.9, 2.9, 3.05, 2.8, C(0x7a8f9e));
      racks(-2.7, 2.5, 1.7);
    });
    at(3.8, () => {
      packedShop(5.6, { wall: 0xe4dfd2, n: 3, up: 'uGrille', sign: 23, acc: 0x9d4a38 });
      a.awning(-2.7, 2.7, 3.05, 2.6, C(0x9a5a48));
      racks(-2.6, 2.4, 1.5);
      a.umbrella(-1, 4.4);
      a.table(-1, 4.4);
    });
    at(-2, () => {
      packedShop(5.6, { wall: 0xd9c39a, n: 2, up: 'uGreen', rail: 'rBars', sign: 10 });
      racks(-2.6, 2.4, 1.2);
      keep(() => {
        sub(0.6, 4);
        umb(0, 0, 1.6, 2.3, C(0xb7526a), C(0xd98a9a));
        racks(-1, 1.2, 0);
        cobb(0, 0, 2.2, 0.8);
      });
    });
    at(-8, () => {
      packedShop(6, { wall: 0xefe9da, n: 4, up: 'uSlide', rail: 'rGlass', sign: 17 });
      a.awning(-2.9, 2.9, 3.05, 2.4, C(0x5b7f98));
      racks(-2.8, 2.6, 1.4);
    });
    at(-14, () => {
      packedShop(5.8, { wall: 0xb9a58a, n: 2, up: 'uLaundry', rail: 'rMesh', sign: 6 });
      racks(-2.6, 2.4, 1);
      umb(-1, 4.2, 1.6, 2.3, C(0xb7526a), C(0xb7526a));
    });
    for (let i = 0; i < 9; i++) a.scooter(-16 + i * 3.4, 6.2, 1.57 + rr(-0.3, 0.3));
    park(1, -11, 6.6, 1.57, pick(TC));
    park(1, 5.6, 6.8, -1.57, 0x0f5a5c);
  }

  // --- blue gabled market hall on the corner; frame front faces NR6, its long side (-x) faces the boulevard
  function marketHall() {
    const w2 = 13,
      D = 32,
      BL = C(0x2f7ab8),
      BD = C(0x245f92),
      BE = C(0xd2c4a2),
      RF = C(0x6f9fc4),
      h = 5.2;
    for (const [p, q] of [[-w2, w2]]) {
      wall('paint', p, q, 0, 4, 0, 0, BE);
      a.back('paint', p, q, 0, h, -D, 0, BE);
    }
    side('paint', -w2, -D, 0, 0, 4, -1, 0, BE);
    side('paint', w2, -D, 0, 0, h, 1, 0, BE);
    for (let i = 0; i < 8; i++) {
      const z = (-(i + 0.5) * D) / 8;
      box('paint', -w2 - 0.03, 0.1, z + 2, 0.12, 3.9, 0.3, C(0xb9a986), 'FBL');
      if (i % 2) side('fac', -w2 - 0.05, z - 1.3, z + 1.3, 0.1, 3.3, -1, U.metalDoor, C(0xcfc0a0));
      else {
        side('s2_sign', -w2 - 0.05, z - 1.5, z + 1.5, 0.1, 2.9, -1, V.packed, WH);
      }
    }
    for (let i = 0; i < 5; i++) {
      const x = -w2 + (i + 0.5) * 5.2;
      box('paint', x + 2.6, 0.1, 0.03, 0.3, 3.9, 0.12, C(0xb9a986), 'FLR');
      if (i % 2 === 0) wall('fac', x - 1.9, x + 1.9, 0.1, 3.4, 0.05, U.gShutB, WH);
      else wall('s2_sign', x - 2, x + 2, 2.4, 3.6, 0.05, V.vent, WH);
    }
    // blue fascia band all round, standing out like a canopy
    box('metal', 0, 3.9, 1, 2 * w2 + 3, 1.35, 0.14, BL, 'FBTU');
    box('metal', -w2 - 1.5, 3.9, -D / 2 + 0.5, 0.14, 1.35, D + 1.1, BL, 'LRTU');
    a.under('paint', -w2 - 1.5, w2 + 1.5, -D, 1, 3.92, C(0x8d9aa2));
    flat('metal', -w2 - 1.5, w2 + 1.5, -D, 1, 5.2, 0, C(0x9fb3c0));
    sgn('hallF', -5, 5, 4.05, 5.1, 1.12);
    keep(() => {
      sub(-w2 - 1.62, -D / 2, -Math.PI / 2);
      sgn('hallF', -5, 5, 4.05, 5.1, 0);
    });
    for (let i = 0; i < 7; i++) {
      cyl(-w2 - 1.4, 0.1, (-i * D) / 6.2 + 0.8, 0.06, 0.06, 3.8, 8, BD);
      ccir(-w2 - 1.4, (-i * D) / 6.2 + 0.8, 0.12);
    }
    // two gables over the long side, one blue and one beige, ridges running across
    for (const [zc, hw, pk, c, rc] of [
      [-9, 8, 9.2, BL, C(0xb8a888)],
      [-24, 7.6, 8.5, C(0xb5a88c), C(0xa79a80)],
    ]) {
      const X0 = -w2 - 0.6,
        X1 = w2 + 0.5;
      quad('metal', [X0, 5.2, zc - hw], [X0, 5.2, zc + hw], [X0, pk, zc], [X0, pk, zc], [0, 0, hw, 2], c);
      tri('metal', [X1, 5.2, zc + hw], [X1, 5.2, zc - hw], [X1, pk, zc], c, [0, 0, hw, 2]);
      quad(
        'metal',
        [X0 - 0.7, 5.05, zc + hw + 0.4],
        [X1 + 0.5, 5.05, zc + hw + 0.4],
        [X1 + 0.5, pk + 0.15, zc],
        [X0 - 0.7, pk + 0.15, zc],
        [0, 0, 14, 4.4],
        rc,
      );
      quad(
        'metal',
        [X1 + 0.5, 5.05, zc - hw - 0.4],
        [X0 - 0.7, 5.05, zc - hw - 0.4],
        [X0 - 0.7, pk + 0.15, zc],
        [X1 + 0.5, pk + 0.15, zc],
        [0, 0, 14, 4.4],
        rc,
      );
      for (const s of [-1, 1])
        beam('paint', [X0 - 0.72, 5.1, zc + s * (hw + 0.4)], [X0 - 0.72, pk + 0.2, zc], 0.11, 0.11, 5, C(0x3f86bf));
      side('fac', X0 - 0.04, zc - 1.6, zc + 1.6, 5.9, 7, -1, U.lattice, C(0xd8e2ea));
    }
    cobb(0, -D / 2, 2 * w2, D);
    void RF;
    // fruit stalls and tuk-tuks along the boulevard side
    for (let i = 0; i < 6; i++)
      keep(() => {
        sub(-w2 - 4.6, -2.5 - i * 5, -Math.PI / 2);
        const o = i % 2 ? C(0xd8552a) : C(0xc92f26);
        for (const x of [-1.6, 1.6])
          for (const z of [-1, 1]) box('paint', x, 0.1, z, 0.06, 2.4 - (z > 0 ? 0.3 : 0), 0.06, C(0x7d766a), 'FBLR');
        quad(
          'paint',
          [-1.9, 2.15, 1.5],
          [1.9, 2.15, 1.5],
          [1.9, 2.6, -1.3],
          [-1.9, 2.6, -1.3],
          [0, 0, 1.2, 1],
          i % 3 === 2 ? BL : o,
        );
        quad(
          'paint',
          [1.9, 2.14, 1.5],
          [-1.9, 2.14, 1.5],
          [-1.9, 2.59, -1.3],
          [1.9, 2.59, -1.3],
          id0,
          o.map(v => v * 0.5),
        );
        box('paint', 0, 0.1, 0.3, 3.2, 0.55, 1.2, C(0x8a6a48), 'FBLR');
        for (let k = 0; k < 3; k++)
          quad(
            'fac',
            [-1.6, 0.66 + k * 0.13, 0.9 - k * 0.42],
            [1.6, 0.66 + k * 0.13, 0.9 - k * 0.42],
            [1.6, 0.86 + k * 0.13, 0.48 - k * 0.42],
            [-1.6, 0.86 + k * 0.13, 0.48 - k * 0.42],
            U.fruit,
            WH,
          );
        for (let k = 0; k < 7; k++)
          beam(
            'paint',
            [-1.4 + k * 0.46, 1.9, 1.2],
            [-1.4 + k * 0.46, 2.2, 1.2],
            0.1,
            0.03,
            7,
            C(pick([0xe0a52a, 0xb0304a, 0x7fae3a])),
            true,
          );
        a.crates(2, 0.4);
        stool(0.8, -1.2, RED);
        cobb(0, 0.2, 3.4, 1.6);
      });
    for (let i = 0; i < 4; i++)
      keep(() => {
        sub(-w2 - 1.5 + i * 6.4, 5.2, 0.1);
        if (i !== 1) a.stall(0, 0);
      });
    park(1, -11.5, 6.4, 0.5, 0xd9a122);
    park(1, -8.6, 6.6, 0.4, 0x1f6f4a);
    park(1, 9, 6, 1.4, 0xb3261e);
    for (let i = 0; i < 7; i++) a.scooter(-4 + i * 0.85, 6.8, rr(-0.15, 0.15));
    palm(-15.2, 4.4, 4.6, 2.3);
    palm(-12.8, 3.6, 3.8, 2);
    palm(-17, -13, 4.2, 2.2);
    keep(() => {
      sub(6, 7.4);
      cyl(0, 0, 0, 0.05, 0.04, 5, 8, GY);
      for (let i = 0; i < 5; i++)
        quad(
          'paint',
          [0.05 + i * 0.26, 4.1 + Math.sin(i) * 0.05, 0],
          [0.31 + i * 0.26, 4.1 + Math.sin(i + 1) * 0.05, 0],
          [0.31 + i * 0.26, 4.9 + Math.sin(i + 1) * 0.05, 0],
          [0.05 + i * 0.26, 4.9 + Math.sin(i) * 0.05, 0],
          id0,
          BLU,
        );
      ccir(0, 0, 0.15);
    });
  }
  // --- dark-red warehouse with a folding gate, red sign and fridge stall
  function redWarehouse() {
    const OCH = C(0xd9b48c),
      MR = C(0x7a2426),
      BR = C(0x6a2c1c),
      x0 = -5,
      x1 = 15; // main shed x0..x1, lean-to stall on the left (north)
    for (const [p, q, y0, y1] of [
      [x0, -1.6, 0, 4.9],
      [10, x1, 0, 4.9],
      [-1.6, 10, 3.6, 4.9],
    ])
      wall('paint', p, q, y0, y1, 0, 0, OCH);
    for (const [p, q] of [
      [-4.6, -2.2],
      [10.6, 14.4],
    ]) {
      wall('s2_sign', p, q, 3.6, 4.5, 0.02, V.vent, C(0xd8c0a0));
    }
    wall('s2_sign', 0.4, 8.4, 3.85, 4.6, 0.03, V.vent, C(0xd8c0a0));
    side('paint', x0, -24, 0, 0, 5, -1, 0, OCH);
    side('paint', x1, -24, 0, 0, 5, 1, 0, OCH);
    a.back('paint', x0, x1, 0, 5, -24, 0, OCH);
    // folding gate: real bars and scissor lattice
    wall('paint', -1.6, 10, 0, 3.6, -1.1, 0, C(0x2b1a14));
    for (let i = 0; i <= 38; i++)
      box('paint', -1.55 + i * 0.3, 0.05, -0.08 + (i & 1) * 0.07, 0.05, 3.5, 0.05, BR, 'FLR');
    for (const y of [0.1, 1.75, 3.45]) box('paint', 4.2, y, 0, 11.6, 0.1, 0.09, BR, 'FBTU');
    for (let i = 0; i < 19; i++)
      for (const y of [0.6, 1.9, 2.7]) {
        const x = -1.55 + i * 0.6;
        quad('paint', [x, y, 0.03], [x + 0.04, y, 0.03], [x + 0.62, y + 0.6, 0.03], [x + 0.58, y + 0.6, 0.03], id0, BR);
        quad(
          'paint',
          [x + 0.58, y, 0.035],
          [x + 0.62, y, 0.035],
          [x + 0.04, y + 0.6, 0.035],
          [x, y + 0.6, 0.035],
          id0,
          BR,
        );
      }
    box('paint', 4.2, 3.6, 0.35, 12.4, 0.12, 0.9, C(0x8a4a30), 'FBLRTU');
    // corrugated gable, double pitch
    const e2 = 5,
      pk = 8.6,
      xm = (x0 + x1) / 2;
    wall('metal', x0 - 0.1, x1 + 0.1, 4.9, 5.6, 0.12, 0, MR);
    tri('metal', [x0 - 0.1, 5.6, 0.12], [x1 + 0.1, 5.6, 0.12], [xm, pk, 0.12], MR, [0, 0, 10, 1.5]);
    quad(
      'metal',
      [x0 - 0.8, e2 + 0.4, -24.6],
      [x0 - 0.8, e2 + 0.4, 0.9],
      [xm, pk + 0.15, 0.9],
      [xm, pk + 0.15, -24.6],
      [0, 0, 12.5, 5.5],
      C(0x6d2023),
    );
    quad(
      'metal',
      [x1 + 0.8, e2 + 0.4, 0.9],
      [x1 + 0.8, e2 + 0.4, -24.6],
      [xm, pk + 0.15, -24.6],
      [xm, pk + 0.15, 0.9],
      [0, 0, 12.5, 5.5],
      C(0x6d2023),
    );
    for (const s of [x0 - 0.8, x1 + 0.8])
      beam('paint', [s, e2 + 0.45, 0.92], [xm, pk + 0.2, 0.92], 0.1, 0.1, 5, C(0x541a1c));
    // stall
    keep(() => {
      sub(-9.6, 0);
      wall('metal', -4.6, 4.6, 0, 4.4, -5, 0, C(0x8d9aa2));
      side('metal', -4.6, -5, 0, 0, 3.4, -1, 0, C(0x8d9aa2));
      goods(-4.4, 4.4, 0.1, 3, -4.9);
      quad('metal', [-4.9, 2.7, 3], [4.7, 2.7, 3], [4.7, 3.5, -0.2], [-4.9, 3.5, -0.2], [0, 0, 4.8, 1.7], C(0x56646e));
      quad(
        'metal',
        [-4.9, 3.7, -0.1],
        [4.7, 3.7, -0.1],
        [4.7, 5.2, -7],
        [-4.9, 5.2, -7],
        [0, 0, 4.8, 3.6],
        C(0x3f5f8f),
      );
      for (const x of [-4.6, 0, 4.4]) cyl(x, 0.05, 2.8, 0.045, 0.045, 2.7, 8, C(0x6d6a62));
      keep(() => {
        sub(1, 1.1, 0.06);
        sgn('red1', -2.7, 2.7, 3.45, 5.65, 0, { fr: C(0x8a1418) });
      });
      keep(() => {
        sub(4.2, 2.9, 0.3);
        sgn('corn', -0.8, 0.8, 1.7, 2.7, 0);
        sgn('drink', -0.7, 0.7, 1.1, 1.65, 0);
      });
      chest(1.5, 2.2, OFF, C(0xb8c4ca));
      box('paint', 3.1, 0.08, 2.5, 0.9, 0.72, 0.7, RED);
      box('paint', 3.1, 0.8, 2.5, 0.95, 0.1, 0.75, C(0xb5221c));
      fridge(-0.4, 0.6, RED);
      fridge(0.5, 0.5, OFF);
      a.sacks(-1.4, 2.2);
      racks(-4, -1.4, 0.8);
      tab(-3, 2.3);
      stool(-2, 2.6, RED);
      stool(-3.6, 1.6, BLU);
      quad('paint', [-0.3, 0.05, 3.2], [0.35, 0.05, 3.2], [0.2, 0.95, 2.75], [-0.15, 0.95, 2.75], id0, C(0x3b67a5));
      cobb(0, -1.2, 9, 7);
    });
    cobb(xm, -12, x1 - x0, 24);
    // dug-up ground, stones, sand and broken kerb in front; meter box; oval sign further on
    pile(1, 5.6, 2, 0.75, C(0xc9a676));
    pile(12.5, 3.6, 2.4, 0.7, C(0xa77f58));
    pile(9.6, 5, 1.5, 0.4, C(0x9a7350));
    rubble(12, 5.2, 3.2, 60);
    rubble(6, 5.8, 2.6, 34);
    rubble(-2.5, 6, 2.4, 26, [0xb8b3a8, 0xa39d91, 0xc2beb3]);
    rubble(-9, 5.6, 2, 18, [0xb8b3a8, 0xa39d91]);
    for (let i = 0; i < 6; i++)
      keep(() => {
        sub(-6 + rr(-1.5, 1.5), 5.4 + rr(-0.6, 0.6), R() * 3);
        box('paint', 0, 0.02 + (i % 2) * 0.2, 0, 0.9, 0.24, 0.3, kc());
      });
    ccir(1, 5.6, 1.2);
    ccir(12.5, 4, 1.8);
    cobb(-6, 5.4, 3, 1.4);
    keep(() => {
      sub(8, 6.4);
      box('paint', 0, 0, 0, 0.16, 1.3, 0.16, CO);
      box('paint', 0, 1.2, 0.05, 0.95, 1.1, 0.4, C(0xb9bfc2));
      box('paint', 0, 2.3, 0.05, 1.05, 0.06, 0.5, C(0x9ca3a6));
      box('paint', 0.3, 1.6, 0.26, 0.05, 0.2, 0.03, DK);
      cobb(0, 0, 0.9, 0.4);
    });
    bush(10.5, 0.6, 4.2, 0.9);
    for (let i = 0; i < 12; i++)
      leafQuad(
        [-3 + i * 1.6, 0, 3.2 + rr(-0.6, 1.6)],
        [-2.3 + i * 1.6, 0, 3.4 + rr(-0.6, 1.6)],
        rr(0.25, 0.55),
        'grassy',
        WH,
      );
    keep(() => {
      sub(-19, 4.5);
      cyl(0, 0, 0, 0.06, 0.05, 3.4, 8, GY);
      keep(() => {
        sub(0, 0, -0.55);
        beam('paint', [0, 3.7, -0.04], [0, 3.7, 0.04], 0.7, 0.7, 22, C(0x8a1c10), true);
        disc('oval', 0, 3.7, 0.06, 0.72, 1.35);
      });
      ccir(0, 0, 0.15);
    });
  }
  function machineLot() {
    // tuk-tuks and tractors for sale beyond the stall
    flat('soil', -13, 13, -14, 2, 0.07, 0, C(0xa9a090));
    for (let i = 0; i < 5; i++)
      tractor(-10 + i * 3.1, -4 + rr(-0.3, 0.3), rr(-0.1, 0.1), i % 2 ? C(0x2f6f9f) : C(0xc8372c));
    for (let i = 0; i < 3; i++) park(1, 6.4 + i * 2.2, -3.4, rr(-0.1, 0.1), TC[i]);
    quad('metal', [-13, 3.6, -1], [13, 3.6, -1], [13, 4.6, -12], [-13, 4.6, -12], [0, 0, 13, 5.5], C(0x9aa6ae));
    for (let i = 0; i < 6; i++)
      for (const z of [-1.2, -11.5]) box('paint', -12.8 + i * 5.1, 0, z, 0.14, z < -5 ? 4.5 : 3.6, 0.14, ST, 'FBLR');
    wall('metal', -13, 13, 0, 4.4, -12, 0, C(0xb5b9b6));
    a.back('metal', -13, 13, 0, 4.4, -12.05, 0, C(0xb5b9b6));
    cobb(0, -12, 26, 0.4);
  }

  // --- machinery dealer: orange drum, arched canopy, forecourt
  function dealer() {
    const n = 34,
      r = 10.5,
      cx = -19,
      cz = -13,
      P = (t, q, y) => [cx + Math.sin(t) * q, y, cz + Math.cos(t) * q],
      O2 = C(0xc4430f),
      GR = C(0xb9b7ae);
    flat('soil', -30, 40, -44, 5, 0.058, 0, C(0xb3afa6));
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU,
        t1 = ((i + 1) / n) * TAU,
        c = C(i % 2 ? 0xd9501a : 0xd34b16); // drum
      quad(
        's2_glass',
        P(t0, r - 0.8, 0),
        P(t1, r - 0.8, 0),
        P(t1, r - 0.8, 4.6),
        P(t0, r - 0.8, 4.6),
        id0,
        C(0x4a5c66),
      );
      quad('paint', P(t0, r - 0.75, 0), P(t1, r - 0.75, 0), P(t1, r - 0.75, 0.6), P(t0, r - 0.75, 0.6), id0, GR);
      {
        quad('paint', P(t0, r - 0.7, 2.9), P(t1, r - 0.7, 2.9), P(t1, r - 0.7, 3), P(t0, r - 0.7, 3), id0, C(0xd9d9d4));
        const p = P(t0, r - 0.74, 0);
        if (i % 2) cyl(p[0], 0.6, p[2], 0.04, 0.04, 3.9, 6, C(0xd9d9d4), false);
        else cyl(p[0], 0, p[2], 0.11, 0.11, 4.6, 8, C(0xd9d9d4), false);
      }
      quad('paint', P(t0, r, 4.5), P(t1, r, 4.5), P(t1, r, 7.4), P(t0, r, 7.4), [0, 0, 0.6, 1], c);
      quad(
        'paint',
        P(t0, r - 0.06, 7.4),
        P(t1, r - 0.06, 7.4),
        P(t1, r - 0.06, 7.52),
        P(t0, r - 0.06, 7.52),
        id0,
        C(0x8a2f0c),
      );
      quad('paint', P(t0, r, 7.52), P(t1, r, 7.52), P(t1, r, 10.8), P(t0, r, 10.8), [0, 0, 0.6, 1], c);
      quad(
        'paint',
        P(t0, r + 0.12, 10.8),
        P(t1, r + 0.12, 10.8),
        P(t1, r + 0.12, 11.15),
        P(t0, r + 0.12, 11.15),
        id0,
        O2,
      );
      quad(
        'paint',
        P(t0, r + 0.12, 11.15),
        P(t1, r + 0.12, 11.15),
        P(t1, r - 0.4, 11.15),
        P(t0, r - 0.4, 11.15),
        id0,
        O2,
      );
      tri('paint', P(t0, r - 0.3, 10.6), P(t1, r - 0.3, 10.6), [cx, 10.7, cz], C(0xa9a59b));
      quad('paint', P(t1, r, 4.5), P(t0, r, 4.5), P(t0, r - 1, 4.5), P(t1, r - 1, 4.5), id0, C(0x8f8a80));
    }
    for (let i = 0; i < n; i += 2) {
      const p = P((i / n) * TAU, r + 0.01, 0),
        q = (i / n) * TAU;
      keep(() => {
        sub(p[0], p[2], q);
        box('paint', 0, 4.5, 0, 0.05, 6.3, 0.03, C(0xa93a0e), 'F');
      });
    }
    keep(() => {
      sub(cx, cz, 0.62);
      beam('paint', [0, 8.2, r], [0, 8.2, r + 0.22], 1.75, 1.75, 30, C(0xe8e6df), true);
      disc('logo', 0, 8.2, r + 0.24, 1.7);
      wall('s2_sign', -4.2, 4.2, 5.1, 6.3, r + 0.2, V.dealC, WH);
    });
    // workshop block on the left
    for (let i = 0; i < 4; i++) {
      const x = -46 + i * 4.6;
      wall('s2_glass', x + 0.3, x + 4.3, 0.6, 3.9, -7, 0, C(0x50636d));
      box('paint', x, 0, -7, 0.5, 7.8, 0.6, GR, 'FLR');
      wall('s2_glass', x + 0.4, x + 4.2, 4.9, 7, -7, 0, C(0x44565f));
    }
    box('paint', -37, 3.9, -7, 19, 1, 0.7, C(0xe4e1d8), 'FBLRTU');
    box('paint', -37, 7, -7, 19, 0.9, 0.7, OR, 'FBLRTU');
    box('fac', -37, 0, -17, 18.6, 7.8, 19, C(0xe4e1d8), 'BLRT', U.sPlain);
    cobb(-37, -16, 19, 21);
    ccir(cx, cz, r - 0.4);
    box('paint', -36, 7.8, -14, 9, 2.6, 8, O2);
    grid('fac', [-31, 2.9, -0.6], [-22, 2.9, -0.6], [-22, 4.3, -4], [-31, 4.3, -4], 4, 1, U.tile, C(0xb2583c)); // tiled lean-to in front
    for (const x of [-30.6, -22.4]) box('paint', x, 0, -0.8, 0.2, 2.9, 0.2, C(0xe4e1d8), 'FBLR');
    // arched canopy: two arched trusses, curved sheet, posts
    const X0 = -9,
      X1 = 27,
      N = 20,
      z0 = -7,
      z1 = -30,
      y = x => 5.4 + 3.6 * Math.sin(((x - X0) / (X1 - X0)) * Math.PI * 0.86 + 0.32);
    for (let i = 0; i < N; i++) {
      const p = lerp(X0, X1, i / N),
        q = lerp(X0, X1, (i + 1) / N),
        a0 = y(p),
        b0 = y(q);
      quad('metal', [p, a0, z0], [q, b0, z0], [q, b0, z1], [p, a0, z1], [i, 0, i + 1, 11], C(0xb9713a));
      quad(
        'metal',
        [q, b0 + 0.1, z1],
        [p, a0 + 0.1, z1],
        [p, a0 + 0.1, z0],
        [q, b0 + 0.1, z0],
        [i, 0, i + 1, 11],
        C(0xe2dccf),
      );
      for (const z of [z0, z1]) {
        quad(
          'paint',
          [p, a0 - 0.45, z + 0.06],
          [q, b0 - 0.45, z + 0.06],
          [q, b0 + 0.35, z + 0.06],
          [p, a0 + 0.35, z + 0.06],
          [0, 0, 0.6, 0.2],
          OR,
        );
        quad(
          'paint',
          [q, b0 - 0.45, z - 0.06],
          [p, a0 - 0.45, z - 0.06],
          [p, a0 + 0.35, z - 0.06],
          [q, b0 + 0.35, z - 0.06],
          [0, 0, 0.6, 0.2],
          O2,
        );
        quad(
          'paint',
          [p, a0 + 0.35, z + 0.06],
          [q, b0 + 0.35, z + 0.06],
          [q, b0 + 0.35, z - 0.06],
          [p, a0 + 0.35, z - 0.06],
          id0,
          O2,
        );
        quad(
          'paint',
          [q, b0 - 0.45, z + 0.06],
          [p, a0 - 0.45, z + 0.06],
          [p, a0 - 0.45, z - 0.06],
          [q, b0 - 0.45, z - 0.06],
          id0,
          O2,
        );
      }
      for (const z of [-7.4, -14.6, -22.3]) {
        const l0 = a0 - 1.1 + 0.15 * Math.sin(i),
          l1 = b0 - 1.1;
        void l0;
        beam('paint', [p, a0 - 0.9, z], [q, l1 + 0.2, z], 0.06, 0.06, 5, C(0x7a2f12));
        beam('paint', [p, a0 - 0.9, z], [q, b0 - 0.1, z], 0.035, 0.035, 4, C(0x7a2f12));
      }
    }
    for (const z of [-8, -18.5, -29])
      for (const x of [-7.5, 3, 14, 25]) {
        cyl(x, 0.05, z, 0.17, 0.15, y(x) - 0.9, 12, C(0xd5d2c9));
        box('paint', x, 0.05, z, 0.6, 0.7, 0.6, C(0xb3410f));
        ccir(x, z, 0.36);
      }
    keep(() => {
      sub(9, -6.85);
      sgn('dealC', -5.4, 5.4, y(9) - 0.42, y(9) + 0.33, 0);
    });
    for (let i = 0; i < 8; i++) tractor(-6 + i * 3.9 - (i > 4 ? -0.6 : 0), -12.5 + (i % 2) * 0.4, rr(-0.12, 0.12));
    for (let i = 0; i < 6; i++) tractor(-5 + i * 4.6, -23, 0.2, i % 3 === 2 ? C(0xe0a92a) : OR);
    for (let i = 0; i < 6; i++)
      keep(() => {
        sub(-4 + i * 5.4, -17.4, rr(-0.3, 0.3));
        box('paint', 0, 0.45, 0, 2, 0.12, 0.12, C(0xc4430f));
        for (let k = 0; k < 7; k++)
          beam('paint', [-0.9 + k * 0.3, 0.42, 0.05], [-0.9 + k * 0.3, 0.42, 0.1], 0.3, 0.3, 12, C(0x84898c), true);
      });
    // showroom behind with orange band
    box('paint', 27, 0, -41, 24, 4.4, 8, C(0xe7e3d8), 'BLR');
    for (let i = 0; i < 6; i++) {
      wall('s2_glass', 15.4 + i * 4, 18.8 + i * 4, 0.4, 3.4, -36.95, 0, C(0x4a5c66));
      box('paint', 15.2 + i * 4, 0, -36.9, 0.4, 3.6, 0.4, C(0xe7e3d8), 'FLR');
    }
    box('paint', 27, 3.4, -38.5, 26, 1.3, 5, OR, 'FBLRTU');
    sgn('dealC', 20, 34, 3.55, 4.6, -35.85);
    box('paint', 27, 4.7, -41, 23, 0.3, 8, C(0x9a958a));
    cobb(27, -40.5, 24, 9);
    park(0, 20, -31, 2.8, 0x8f969b);
    park(0, 23.4, -31.4, 3, 0xe9eaea);
    park(0, 27, -31, 3.2, 0x24272b);
    // front wall, gate posts, granite sign, planters
    const gp = x => {
      box('paint', x, 0, -0.4, 0.75, 2.1, 0.75, C(0xcfc5ae));
      box('paint', x, 0, -0.4, 0.95, 0.35, 0.95, C(0xb7ad97));
      box('paint', x, 2.1, -0.4, 1, 0.16, 1, C(0xe2dac6), 'FBLRTU');
      box('paint', x, 2.26, -0.4, 0.5, 0.2, 0.5, C(0xcfc5ae));
      cyl(x, 2.46, -0.4, 0.06, 0.06, 0.2, 8, DK);
      const b = C(0xf3eee0);
      for (let i = 0; i < 5; i++) {
        const t0 = -1.35 + i * 0.54,
          t1 = t0 + 0.54;
        beam(
          'paint',
          [x, 2.86 + Math.sin(t0) * 0.24, -0.4],
          [x, 2.86 + Math.sin(t1) * 0.24, -0.4],
          Math.cos(t0) * 0.24,
          Math.cos(t1) * 0.24,
          14,
          b,
        );
      }
      cobb(x, -0.4, 0.9, 0.9);
    };
    gp(-9.6);
    gp(8.6);
    box('paint', 14.4, 0, -0.5, 10.6, 0.4, 0.9, C(0x8a867c));
    box('paint', 14.4, 0.4, -0.5, 10, 2.1, 0.5, C(0x3a3f42), 'BLRT');
    wall('s2_sign', 9.4, 19.4, 0.4, 2.5, -0.24, V.stone, WH);
    box('paint', 14.4, 2.5, -0.5, 10.2, 0.1, 0.64, C(0x55595b));
    cobb(14.4, -0.5, 10.6, 0.9);
    for (const [p, q] of [
      [-30, -10.4],
      [20.2, 32],
    ]) {
      box('paint', (p + q) / 2, 0, -0.3, q - p, 0.5, 1.5, C(0xb7ad97));
      cobb((p + q) / 2, -0.3, q - p, 1.5);
      for (let x = p + 0.4; x < q; x += 0.62)
        bush(x, 0.72, -0.3 + rr(-0.12, 0.12), rr(0.5, 0.62), C(0xffffff, rr(0.75, 1)));
    }
    for (let x = -29; x < -11; x += 2.2) {
      box('paint', x, 0.5, -1.2, 0.06, 1.7, 0.06, C(0xe9e7df), 'FBLR');
    }
    box('paint', -20, 1.95, -1.2, 19, 0.06, 0.06, C(0xe9e7df), 'FBTU');
    box('paint', -20, 1.2, -1.2, 19, 0.05, 0.05, C(0xe9e7df), 'FBTU');
    park(0, 0, -5.4, 0.3, 0x35506b);
    for (const x of [-26, -21, -16]) umb(x, 2.2, 1.1, 2.2, pick([GRN, RED]), OFF);
  }

  // --- white villa behind a panelled wall
  function villaWhite() {
    const w2 = 25,
      Wt = C(0xe9ebec),
      Mo = C(0xdadddf),
      h = 3.5;
    wall('s2_clean', -w2, w2, 0, h, 0, 0, Wt);
    a.back('s2_clean', -w2, w2, 0, h, -0.3, 0, Wt);
    for (const s of [-1, 1]) {
      side('s2_clean', s * w2, -0.3, 0, 0, h, s, 0, Wt);
      keep(() => {
        sub(s * w2, -18);
        box('s2_clean', 0, 0, 0, 0.3, h, 36, Wt);
        cobb(0, 0, 0.3, 36);
      });
    }
    box('s2_clean', 0, h, -0.12, 2 * w2 + 0.3, 0.14, 0.62, Mo, 'FBLRTU');
    box('s2_clean', 0, h + 0.14, -0.12, 2 * w2 + 0.1, 0.1, 0.42, Wt, 'FBLRT');
    box('s2_clean', 0, 0, 0.05, 2 * w2, 0.42, 0.12, C(0xc9cbca), 'FT');
    const np = 10;
    for (let i = 0; i < np; i++) {
      const x = -w2 + ((i + 0.5) * 2 * w2) / np,
        pw = 3.4,
        y0 = 0.8,
        y1 = 3.05;
      for (const [p, q, a0, b0] of [
        [x - pw / 2, x + pw / 2, y0, y0 + 0.1],
        [x - pw / 2, x + pw / 2, y1 - 0.1, y1],
        [x - pw / 2, x - pw / 2 + 0.1, y0, y1],
        [x + pw / 2 - 0.1, x + pw / 2, y0, y1],
      ])
        box('s2_clean', (p + q) / 2, a0, 0.035, q - p, b0 - a0, 0.07, Mo, 'FLRTU');
      wall('s2_clean', x - pw / 2 + 0.1, x + pw / 2 - 0.1, y0 + 0.1, y1 - 0.1, 0.012, 0, C(0xe1e4e5));
      if (i) {
        const X = x - w2 / np;
        box('s2_clean', X, 1.75, 0.1, 0.2, 0.75, 0.16, DK, 'FBLRTU');
        box('s2_clean', X, 1.83, 0.16, 0.12, 0.58, 0.1, C(0xf4dfae), 'FLR');
        box('s2_clean', X, 2.5, 0.1, 0.28, 0.06, 0.24, DK, 'FBLRTU');
        box('s2_clean', X, 1.69, 0.1, 0.28, 0.06, 0.24, DK, 'FBLRTU');
      }
    }
    for (let i = 0; i < 16; i++) bush(4.5 + i * 0.62, 0.42, 0.55, 0.42, C(0xffffff, 0.8));
    box('s2_clean', 9.2, 0.1, 0.5, 10.4, 0.3, 0.7, C(0xb9bbb9));
    cobb(0, 0, 2 * w2, 0.7);
    // single storey wing with grey tiles, then the main house
    const T = U.tile,
      GT = C(0x6d7276),
      win = (x, y, z, ww, hh) => {
        box('s2_clean', x, y - 0.12, z + 0.05, ww + 0.5, 0.12, 0.3, Mo, 'FBLRTU');
        wall('s2_glass', x - ww / 2, x + ww / 2, y, y + hh, z + 0.02, 0, C(0x26323a));
        for (const s of [-1, 1]) box('s2_clean', x + s * (ww / 2 + 0.1), y, z + 0.04, 0.2, hh + 0.1, 0.16, Mo, 'FLR');
        box('s2_clean', x, y + hh, z + 0.05, ww + 0.6, 0.24, 0.22, Mo, 'FBLRTU');
        box('s2_clean', x, y, z + 0.05, 0.06, hh, 0.06, DK, 'FLR');
        for (const k of [0.36, 0.7]) box('s2_clean', x, y + hh * k, z + 0.05, ww, 0.05, 0.06, DK, 'FTU');
      };
    const hip = (X0, X1, Z0, Z1, y, rh, c, nu, nv) => {
      const d = (Z1 - Z0) / 2,
        zc = (Z0 + Z1) / 2;
      grid('fac', [X0, y, Z1], [X1, y, Z1], [X1 - d, y + rh, zc], [X0 + d, y + rh, zc], nu, nv, T, c);
      grid('fac', [X1, y, Z0], [X0, y, Z0], [X0 + d, y + rh, zc], [X1 - d, y + rh, zc], nu, nv, T, c);
      grid('fac', [X1, y, Z1], [X1, y, Z0], [X1 - d, y + rh, zc], [X1 - d, y + rh, zc], Math.max(1, nu >> 1), nv, T, c);
      grid('fac', [X0, y, Z0], [X0, y, Z1], [X0 + d, y + rh, zc], [X0 + d, y + rh, zc], Math.max(1, nu >> 1), nv, T, c);
      beam('s2_clean', [X0 + d, y + rh, zc], [X1 - d, y + rh, zc], 0.14, 0.14, 6, C(0x565b5f));
      for (const [x, xx] of [
        [X0, X0 + d],
        [X1, X1 - d],
      ])
        for (const z of [Z0, Z1]) beam('s2_clean', [x, y, z], [xx, y + rh, zc], 0.11, 0.11, 5, C(0x565b5f));
    };
    box('s2_clean', 3, 0, -6.5, 40, 4.6, 10, Wt, 'FBLR');
    box('s2_clean', 3, 4.4, -6.5, 41, 0.3, 11, Mo, 'FBLRTU');
    hip(-18, 24, -12.4, -0.7, 4.7, 3, GT, 6, 1);
    box('s2_clean', 6, 0, -20, 24, 10.6, 14, Wt, 'FBLR');
    for (const y of [4.7, 7.7]) box('s2_clean', 6, y, -20, 24.4, 0.18, 14.4, Mo, 'FBLRTU');
    for (let i = 0; i < 5; i++) {
      win(-3.4 + i * 4.7, 8.2, -13, 1.35, 1.9);
      win(-3.4 + i * 4.7, 5.3, -13, 1.35, 1.6);
    }
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        keep(() => {
          sub(6 + s * 12, -20, (s * Math.PI) / 2);
          win(-4.4 + i * 4.4, 8.2, 0, 1.3, 1.9);
          win(-4.4 + i * 4.4, 5.2, 0, 1.3, 1.6);
        });
    for (let i = 0; i < 6; i++) box('s2_clean', -5.8 + i * 4.72, 4.9, -12.9, 0.5, 5.5, 0.22, Mo, 'FLR');
    for (const [y, o, hh] of [
      [10.4, 0.3, 0.25],
      [10.65, 0.6, 0.2],
      [10.85, 0.9, 0.28],
      [11.13, 0.5, 0.5],
    ])
      box('s2_clean', 6, y, -20, 24 + o * 2, hh, 14 + o * 2, y > 10.8 ? Wt : Mo, 'FBLRTU');
    box('s2_clean', -14, 0, -20, 16, 7.6, 12, Wt, 'FBLR');
    for (let i = 0; i < 3; i++) win(-19 + i * 4.6, 4.6, -14, 1.3, 1.9);
    box('s2_clean', -14, 7.5, -20, 17, 0.4, 13, Mo, 'FBLRTU');
    hip(-22.8, -5.6, -26.6, -13.4, 7.9, 2.4, GT, 3, 1);
    cobb(0, -16, 48, 26);
    keep(() => {
      sub(-20, 2.4);
      park(1, 0, 0, 1.57, 0xe6e3da);
    });
    park(0, 17, 2.6, 1.57, 0xeceded);
  }
  function cornStall() {
    const G = C(0x4f9a6a);
    umb(1.5, 3.6, 1.9, 2.4, G, C(0x9fd0b0));
    counter(1.2, 3.4, 2, C(0x8a8f92));
    beam('paint', [0.6, 0.95, 3.3], [0.6, 1.3, 3.3], 0.34, 0.36, 16, ST, true);
    beam('paint', [0.6, 1.3, 3.3], [0.6, 1.36, 3.3], 0.4, 0.1, 16, C(0xb5babd));
    for (let i = 0; i < 14; i++)
      beam(
        'paint',
        [1.2 + (i % 7) * 0.14, 1 + ((i / 7) | 0) * 0.07, 3.25],
        [1.2 + (i % 7) * 0.14, 1 + ((i / 7) | 0) * 0.07, 3.6],
        0.035,
        0.022,
        7,
        C(0xf0c234),
        true,
      ); // coconuts
    for (let i = 0; i < 26; i++) {
      const x = -1.6 + (i % 6) * 0.3,
        z = 3 + (((i / 6) | 0) % 3) * 0.28,
        y = 0.28 + ((i / 18) | 0) * 0.24;
      beam('paint', [x, y - 0.13, z], [x, y, z], 0.06, 0.15, 9, C(0x5f9a3e));
      beam('paint', [x, y, z], [x, y + 0.13, z], 0.15, 0.05, 9, C(0x6fae48), true);
    }
    box('paint', -0.9, 0.02, 3.3, 2.2, 0.14, 1.1, C(0x8a6a48));
    wall('s2_sign', 0.4, 2, 0.3, 0.88, 3.69, V.corn, WH);
    a.scooter(3.6, 4, 1.2);
    a.scooter(-3.4, 3.8, -0.4);
    stool(2.4, 2.6, RED);
    stool(-0.4, 2.3, BLU);
    cobb(0.4, 3.4, 4.6, 1.4);
    sgn('corn', -3.4, -1.8, 1.5, 2.5, 4.2);
    for (const x of [-3.3, -1.9]) cyl(x, 0, 4.2, 0.03, 0.03, 1.5, 6, GY);
    // long pale awnings behind, on timber posts
    for (let i = 0; i < 3; i++) {
      const x = -9 + i * 6.2,
        c = C([0xd9cfa2, 0xd89a52, 0xcfc79a][i]);
      quad('metal', [x - 3.1, 2.7, 2.2], [x + 3.1, 2.7, 2.2], [x + 3.1, 3.7, -4], [x - 3.1, 3.7, -4], [0, 0, 3, 3], c);
      for (const p of [-2.9, 2.9]) box('paint', x + p, 0, 2, 0.1, 2.7, 0.1, C(0x6d5840), 'FBLR');
      goods(x - 3, x + 3, 0.1, 3.2, -3.9);
      a.back('metal', x - 3.1, x + 3.1, 0, 3.5, -4, 0, C(0x9ba2a2));
      racks(x - 2.7, x + 2.5, -0.2);
      if (i !== 1) {
        tab(x, 1.1);
        stool(x - 0.5, 1.8, RED);
        stool(x + 0.5, 1.8, BLU);
      }
    }
    cobb(-3, -2, 18.6, 4.4);
  }

  const apt = (floors, len) => {
    // white slab block with black windows
    const D = 14,
      bw = 4.2,
      nb = Math.round(len / bw),
      H = floors * 3.3;
    for (let i = 0; i < nb; i++)
      for (let k = 0; k < floors; k++) {
        const x = -len / 2 + i * bw,
          y = k * 3.3;
        wall('fac', x, x + bw, y, y + 3.3, 0, U.bApt, C(0xf4f4f1));
        a.back('fac', x, x + bw, y, y + 3.3, -D, U.bApt, C(0xf4f4f1));
        if ((i + k) % 3 === 0) box('paint', x + bw / 2, y + 0.1, 0.5, bw * 0.8, 1, 1, C(0xe1e2df), 'FLRTU');
        if (i % 4 === 0) box('paint', x, y, 0.1, 0.35, 3.3, 0.3, C(0x4a5055), 'FLR');
      }
    for (const s of [-1, 1])
      for (let k = 0; k < floors; k++)
        side('fac', (s * len) / 2, -D, 0, k * 3.3, (k + 1) * 3.3, s, U.sWin, C(0xeeeeea));
    flat('paint', -len / 2, len / 2, -D, 0, H, 0, C(0xaaa79e));
    box('paint', 0, H, 0, len + 0.4, 1, 0.4, C(0xf7f7f4));
    box('paint', 0, H, -D / 2, 9, 3.4, 6, C(0xe4e4e0));
    cobb(0, -D / 2, len, D);
  };
  const highrise = (fl, wd, c, acc) => {
    const D = wd * 0.8,
      fh = 3.4,
      H = fl * fh,
      nb = Math.round(wd / 4.5),
      bw = wd / nb,
      nd = Math.round(D / 4.5),
      dw = D / nd;
    for (let k = 0; k < fl; k++) {
      const y = k * fh,
        u = U[k < 2 ? 'bOffice' : 'bApt'];
      for (let i = 0; i < nb; i++) {
        const x = -wd / 2 + i * bw;
        wall('fac', x, x + bw, y, y + fh, D / 2, u, c);
        a.back('fac', x, x + bw, y, y + fh, -D / 2, u, c);
      }
      for (let i = 0; i < nd; i++)
        for (const s of [-1, 1]) side('fac', (s * wd) / 2, -D / 2 + i * dw, -D / 2 + (i + 1) * dw, y, y + fh, s, u, c);
      if (k > 1) box('paint', 0, y - 0.06, 0, wd * 0.55, 0.2, D + 2.2, C(0xf0efe9), 'FBLRTU');
      if (k > 1)
        for (const z of [-1, 1]) box('paint', 0, y + 0.14, z * (D / 2 + 1.05), wd * 0.55, 0.85, 0.08, acc, 'FBLRT');
    }
    for (const x of [-wd * 0.29, wd * 0.29]) box('paint', x, 0, 0, 0.6, H + 1.5, D + 1.4, acc, 'FBLRT');
    flat('paint', -wd / 2, wd / 2, -D / 2, D / 2, H, 0, C(0xaaa79e));
    box('paint', 0, H, 0, wd * 0.5, 4, D * 0.5, C(0xe9e7df));
    box('paint', 0, H, 0, wd + 0.3, 1.1, D + 0.3, C(0xe9e7df), 'FBLR');
    cobb(0, 0, wd, D);
  };

  // ================================================================ frontage
  const mix = [0.04, 0.11, 0.24, 0.985],
    occ = [],
    mark = (x, z, r) => occ.push([x, z, r]),
    here = r => {
      const f = a.getF();
      mark(f.x, f.z, r);
    };
  const F1 = (P, n, len, set, fn) => ({ s: P === NB ? e(n) : w(n), len, set, fn }),
    street1 = P => n => F1(P, n, 10.5, 0, () => lane(60));
  a.row(NB, 4, e(-4700), {
    mix,
    fixed: [
      ...stE.filter(n => n < -4700).map(street1(NB)),
      F1(NB, -5575, 46, 13.6, garage),
      F1(NB, -5519, 34, 14, blueLow),
      F1(NB, -4970, 43, 9.2, pharmacyRow),
      F1(NB, -4731, 34, 7, redWarehouse),
      F1(NB, -5290, 30, 14, () =>
        a.block(26, 15, 5, {
          wall: 0xf4efe1,
          trim: 0xffffff,
          acc: 0x7a4a2b,
          cell: 'bHotel',
          ground: 'gCafe',
          balc: 1,
          rail: 'rGold',
        }),
      ),
      F1(NB, -5700, 28, 12, () =>
        a.block(24, 14, 4, {
          wall: 0xe9d3a8,
          trim: 0xf8f2e2,
          acc: 0xa85b3a,
          cell: 'bApt',
          ground: 'gStore',
          balc: 1,
          rail: 'rBars',
        }),
      ),
    ],
  });
  a.row(NB, e(-4700) + 1, NB.length - 3, {
    mix,
    fixed: [
      ...stE.filter(n => n > -4700).map(street1(NB)),
      F1(NB, -4680, 28, 9, machineLot),
      F1(NB, -4307, 52, 5.6, villaWhite),
      F1(NB, -4270, 21, 7.6, cornStall),
      F1(NB, -4242, 30, 12, () =>
        a.block(26, 14, 3, {
          wall: 0xeec98f,
          trim: 0xf8f2e2,
          acc: 0x8c3f36,
          cell: 'bHotel',
          ground: 'gStore',
          balc: 1,
          rail: 'rBalus',
          pitched: 1,
        }),
      ),
      F1(NB, -4500, 26, 12, () => a.construction(20)),
      F1(NB, -4060, 28, 13, () =>
        a.block(24, 14, 5, {
          wall: 0xe6e8e8,
          trim: 0xf6f6f4,
          acc: 0x2f6a8f,
          cell: 'bOffice',
          ground: 'gPhone',
          sign: undefined,
        }),
      ),
    ],
  });
  a.row(SB, 4, w(-4718), {
    mix,
    fixed: [
      ...stW.filter(n => n > -4718).map(street1(SB)),
      F1(SB, -4290, 82, 14, dealer),
      F1(SB, -4236, 12, 10),
      F1(SB, -4701, 30, 13, marketHall),
      F1(SB, -4480, 30, 12, () =>
        a.block(26, 15, 4, {
          wall: 0xf3e3c0,
          trim: 0xffffff,
          acc: 0x9d4a38,
          cell: 'bApt',
          ground: 'gShutA',
          balc: 1,
          rail: 'rBalus',
          pitched: 1,
        }),
      ),
      F1(SB, -4640, 26, 12, () =>
        a.block(22, 13, 3, {
          wall: 0xefcfa8,
          trim: 0xf8f2e2,
          acc: 0xb7432f,
          cell: 'bHotel',
          ground: 'gCafe',
          balc: 1,
          rail: 'rGold',
          pitched: 1,
        }),
      ),
    ],
  });
  a.row(SB, w(-4802), SB.length - 3, {
    mix,
    fixed: [
      ...stW.filter(n => n < -4802).map(street1(SB)),
      F1(SB, -5003, 62, 9.5, restaurant),
      F1(SB, -5563, 41, 11, creamHall),
      F1(SB, -5589.5, 11, 7, tealHut),
      F1(SB, -5609, 26, 9, brickShop),
      F1(SB, -5365, 38, 11, a.petrol),
      F1(SB, -5180, 28, 12, () =>
        a.block(24, 14, 5, { wall: 0xf6f5f1, trim: 0xffffff, acc: 0x3b7d5a, cell: 'bOffice', ground: 'gPhone' }),
      ),
      F1(SB, -5840, 26, 12, () => a.construction(20)),
    ],
  });

  // ================================================================ the junction corners
  const wpoly = (q, m, y, c, uk, nu = 6, nv = 3) => {
    const P = q.map(p => [p[0], y, -p[1]]);
    world(P[0]);
    const [A, B, Cc, D] = P,
      f = (u, v) => [0, 1, 2].map(i => lerp(lerp(A[i], B[i], u), lerp(D[i], Cc[i], u), v));
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const p = f(i / nu, j / nv),
          r1 = f((i + 1) / nu, (j + 1) / nv);
        quad(
          m,
          p,
          f((i + 1) / nu, j / nv),
          r1,
          f(i / nu, (j + 1) / nv),
          [p[0] / uk, -p[2] / uk, r1[0] / uk, -r1[2] / uk],
          c(),
        );
      }
  };
  const edgeK = (p, q) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = Math.max(1, Math.round(l / 1.5));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        x = lerp(p[0], q[0], t),
        z = -lerp(p[1], q[1], t);
      world([x, 0, z]);
      const ch = a.getF().ch;
      frame(x, z, Math.atan2(q[0] - p[0], -(q[1] - p[1])), ch);
      if (R() < 0.08) sub(0, 0, 0.12);
      box('paint', 0, -0.03, 0, 0.26, 0.18, l / n - 0.02, kc());
    }
  };
  const pc = () => C(pick([0xc3b9ab, 0xb9afa2, 0xc9c0b3]));
  wpoly(
    [
      [1765, -4743.6],
      [1811.5, -4736.6],
      [1807.5, -4718.5],
      [1762, -4727],
    ],
    's2_pave',
    0.13,
    pc,
    2,
    10,
    4,
  );
  edgeK([1765, -4743.8], [1806, -4738]);
  edgeK([1806, -4738], [1811.8, -4734.5]);
  edgeK([1811.8, -4734.5], [1809.4, -4726]);
  wpoly(
    [
      [1770, -4801],
      [1828.2, -4801],
      [1821.4, -4774],
      [1773, -4768.6],
    ],
    's2_pave',
    0.13,
    pc,
    2,
    10,
    5,
  );
  edgeK([1773, -4768.4], [1815, -4773]);
  edgeK([1815, -4773], [1821.8, -4776]);
  {
    // south-west corner: parked cars and tuk-tuks on the paved lot, tyre shack, low walls
    const f = front(SB, w(-4787), E0);
    f.ch = f.ch;
    void f;
    const row1 = [0, 1, 1, 0, 0, 1, 0];
    row1.forEach((k, i) => {
      keep(() => {
        sub(10 - i * 0.1, -14 - i * 5.2, Math.PI / 2 + rr(-0.08, 0.08));
        park(k, 0, 0, i & 1 ? Math.PI : 0, k ? pick(TC) : pick(CC));
      });
    });
    for (let i = 0; i < 6; i++)
      keep(() => {
        sub(-9, -12 - i * 5, 0);
        park(i % 3 === 1 ? 1 : 0, 0, 0, rr(-0.1, 0.1), pick(CC));
      });
    keep(() => {
      sub(-2, -16);
      a.hut(7, 5);
      cobb(0, 0, 7, 5);
      goods(-3.2, 3.2, 0.2, 2.4, 2.56);
      for (let i = 0; i < 12; i++)
        beam(
          'paint',
          [-2.8 + (i % 4) * 0.72, 0.13 + ((i / 4) | 0) * 0.23, 3.6],
          [-2.8 + (i % 4) * 0.72, 0.34 + ((i / 4) | 0) * 0.23, 3.6],
          0.33,
          0.33,
          14,
          C(0x1f2022),
          true,
        );
      sgn('red1', -1.8, 1.8, 2.7, 4.1, 2.9);
    });
    drinks(4, -9.5, BLU, OFF);
    drinks(-3, -8.5, YEL, RED);
    foodcart(9, -8, 0.4);
    for (let i = 0; i < 6; i++) a.scooter(-6.5 + i * 0.85, -6.2, rr(-0.1, 0.1));
    pile(-11.5, -7.4, 1.5, 0.5, C(0xc9a676));
    rubble(-10, -7.8, 1.6, 16);
    ccir(-11.5, -7.4, 1);
  }
  for (const [n, P, t] of [[-4640, NB, 1]]) {
    void t;
    const s = e(n);
    along(P, s, 9.6);
    void s;
  }

  // ================================================================ big billboards
  pillarBill(SB, w(-4236), 15, 'bTractor', 'bClinic', 14, 7, 9.5, 0.12);
  pillarBill(NB, e(-5135), 14.5, 'bTractor', 'bClinic', 11, 5.5, 8.5, -0.1);
  pillarBill(SB, w(-5690), 14, 'bClinic', 'bTractor', 12, 6, 9, 0.1);
  pillarBill(NB, e(-4438), 14, 'bClinic', 'bTractor', 11, 5.5, 8.5, -0.1);
  front(NB, e(-5549.5) - 0, E0 + 15);
  framedBoard('bClinic', 11, 5.6, 5.6, 0.85);
  for (const [P, n, o] of [
    [NB, -4175, 11],
    [SB, -4175, 11],
    [NB, -4905, 10.5],
    [SB, -4930, 10.5],
    [SB, -4395, 11],
    [NB, -5470, 11],
    [SB, -5520, 11],
    [NB, -4560, 11],
  ]) {
    along(P, P === NB ? e(n) : w(n), o);
    for (const x of [-1, 1]) cyl(x, 0, 0, 0.07, 0.07, 3, 8, GY);
    sgn('sideG', -1.5, 1.5, 2.4, 6.9, 0, { two: 1 });
    ccir(-1, 0, 0.16);
    ccir(1, 0, 0.16);
  }
  for (const [P, n, id, w1, h1] of [
    [NB, -5250, 'bb1', 3.6, 4.8],
    [SB, -5270, 'bb0', 3.6, 4.8],
    [SB, -4130, 'bb2', 8, 4],
  ])
    a.billboard(P, P === NB ? e(n) : w(n), 12, id, w1, h1, w1 > 5 ? 6.5 : 3.2);

  // ================================================================ hospital tower and skyline
  {
    front(NB, e(-5536), 74);
    hospital();
    here(38);
    front(SB, w(-4985), 95);
    apt(8, 54);
    here(34);
    front(SB, w(-5070), 105);
    apt(8, 46);
    here(30);
    front(SB, w(-4905), 118);
    apt(7, 42);
    here(28);
    for (const [P, n, o, fl, wd, c, ac] of [
      [SB, -5640, 150, 19, 24, 0xe4e6e6, 0x6f8799],
      [SB, -5180, 190, 26, 26, 0xefe9dc, 0x9a6a48],
      [NB, -4950, 150, 15, 24, 0xdfe5e9, 0x3b6f94],
      [SB, -4560, 165, 21, 24, 0xf0eee8, 0x8a8f94],
      [NB, -4480, 130, 13, 22, 0xe9dcc3, 0xa85b3a],
      [SB, -4180, 150, 17, 24, 0xe2e4e2, 0x4f7d68],
      [NB, -5290, 160, 18, 24, 0xf1ece0, 0x7b8a94],
      [NB, -5760, 140, 12, 22, 0xe8e2d2, 0x9d4a38],
    ]) {
      front(P, P === NB ? e(n) : w(n), o);
      highrise(fl, wd, C(c), C(ac));
      here(24);
    }
  }
  const we = L.path(L.WE),
    ew = L.path(L.EW),
    stubs = L.STUBS.map(([p, wd]) => [L.path(p), wd]),
    lanesP = [];
  for (const n of stE) {
    const p = NB.at(e(n), 34);
    lanesP.push([p.x, p.z]);
  }
  for (const n of stW) {
    const p = SB.at(w(n), 34);
    lanesP.push([p.x, p.z]);
  }
  for (const p of lanesP) mark(p[0], p[1], 14);
  const clear = (x, z, r) => {
    if (
      NB.nearest(x, z).d < r + 38 ||
      SB.nearest(x, z).d < r + 38 ||
      we.nearest(x, z).d < r + 42 ||
      ew.nearest(x, z).d < r + 42 ||
      stubs.some(([p, wd]) => p.nearest(x, z).d < r + wd)
    )
      return false;
    for (const o of occ) if (Math.hypot(o[0] - x, o[1] - z) < r + o[2]) return false;
    return true;
  };
  for (const P of [NB, SB])
    for (let s = 24; s < P.length - 20; s += 43)
      for (const off of [64, 110, 160]) {
        const p = P.at(s + rr(-5, 5), off + rr(-5, 5)),
          r = 19;
        if ((off > 150 && R() < 0.45) || !clear(p.x, p.z, r)) continue;
        const k = R();
        mark(p.x, p.z, r);
        front(P, s, off);
        const f = a.getF();
        f.x = p.x;
        f.z = p.z;
        if (k < 0.62) {
          const rf = pick([0xa8402f, 0xb5563c, 0x9c4a35, 0xa94c33]),
            c = pick(a.WALLS),
            n = R() < 0.35 ? 3 : 2;
          for (const z of [-9, 9]) {
            for (let i = 0; i < 5; i++)
              keep(() => {
                sub(-14 + i * 7, z, z < 0 ? Math.PI : 0);
                a.villa(6.9, 10, n, rf, c, off > 70);
                if (off < 70) {
                  box('paint', 0, n * 3.3 + 1.9, 0, 0.5, 0.9, 0.5, C(0xd8cdb8));
                }
              });
            cobb(0, z, 35, 10);
          }
        } else if (k < 0.74) {
          a.warehouse(rr(24, 32), rr(15, 22), rr(5, 7));
        } else if (k < 0.93) {
          for (let i = 0; i < 4; i++)
            keep(() => {
              sub(((i % 2) - 0.5) * 17 + rr(-2, 2), ((i >> 1) - 0.5) * 17, rr(-0.2, 0.2));
              a.house(rr(7, 10), rr(8, 12), 1 + ((R() * 2.4) | 0));
            });
        } else
          a.block(24, 14, 4 + ((R() * 4) | 0), {
            wall: pick(a.WALLS),
            trim: 0xf4f1e8,
            acc: pick(a.ACC),
            cell: pick(['bApt', 'bOffice', 'bHotel']),
            ground: 'gShutA',
            balc: 1,
          });
      }
  {
    const p = SB.at(w(-5130), 52);
    frame(p.x, p.z, 0.3, 3);
    world([p.x, 0, p.z]);
    const ch = a.getF().ch;
    frame(p.x, p.z, 0.3, ch);
    if (!occ.some(o => Math.hypot(o[0] - p.x, o[1] - p.z) < o[2])) a.tower(36);
  }

  // ================================================================ power lines: concrete poles, thick cable bundles, tangles
  const poleRow = (P, f, skip) => {
    let prev = null,
      i = 0;
    for (let s = 10; s < P.length - 4; s += 37, i++) {
      let q = s;
      for (const [p0, p1] of skip) if (q > p0 && q < p1) q = q - p0 < p1 - q ? p0 : p1;
      const c = P.at(q, 8.7),
        PC = C(0xa9a59b);
      frame(c.x, c.z, c.heading, 0);
      world([c.x, 0, c.z]);
      const ch = a.getF().ch;
      frame(c.x, c.z, c.heading, ch);
      const H = 10.4;
      for (let k = 0; k < 4; k++) {
        const t0 = k / 4,
          t1 = (k + 1) / 4;
        beam(
          'paint',
          [0, H * t0, 0],
          [0, H * t1, 0],
          0.23 - 0.09 * t0,
          0.23 - 0.09 * t1,
          8,
          k % 2 ? PC : PC.map(v => v * 0.95),
        );
      }
      box('paint', 0, 0, 0, 0.6, 0.12, 0.6, CO);
      for (const [y, l] of [
        [9.9, 2.4],
        [9, 2],
        [6.75, 1.1],
      ]) {
        box('paint', 0, y, 0.15, l, 0.12, 0.1, C(0x7b776e), 'FBLRTU');
        if (l > 1.5)
          for (const x of [-l / 2 + 0.1, 0, l / 2 - 0.1]) {
            cyl(x, y + 0.12, 0.15, 0.035, 0.05, 0.1, 7, C(0x7a3d28));
            cyl(x, y + 0.22, 0.15, 0.075, 0.05, 0.1, 8, C(0x7a3d28));
          }
        if (l > 1.5)
          for (const k of [-1, 1])
            beam('paint', [0, y - 0.5, 0.12], [k * l * 0.35, y, 0.15], 0.02, 0.02, 4, C(0x7b776e));
      }
      if (i % 6 === 2) {
        box('paint', 0, 7.35, 0.75, 1.7, 0.1, 0.8, C(0x6d6a62), 'FBLRTU');
        for (const x of [-0.55, 0.4]) {
          cyl(x, 7.45, 0.75, 0.38, 0.38, 1.05, 14, C(0x8d9a93));
          for (let k = 0; k < 8; k++)
            box(
              'paint',
              x + Math.sin(k * 0.785) * 0.42,
              7.55,
              0.75 + Math.cos(k * 0.785) * 0.42,
              0.05,
              0.8,
              0.05,
              C(0x7d8a83),
            );
          for (const e1 of [-0.15, 0.15]) cyl(x + e1, 8.5, 0.75, 0.05, 0.035, 0.28, 7, C(0x7a3d28));
        }
      }
      const nb = 1 + ((R() * 3) | 0);
      for (let k = 0; k < nb; k++) {
        box(
          'paint',
          k % 2 ? 0.24 : -0.24,
          1.5 + k * 0.62,
          0.02,
          0.28,
          0.5,
          0.36,
          C(pick([0xb9bfc2, 0xa9b0b2, 0xcfd2d0])),
        );
      }
      if (i % 3 === 1) {
        box('paint', 0, 5.6, 0.3, 0.55, 0.42, 0.28, C(0x3a3d40));
        box('paint', 0.1, 6.1, 0.28, 0.3, 0.3, 0.2, C(0xd8d8d2));
      }
      ccir(0, 0, 0.3);
      // coils and hanging ends
      const l = a.chunks[a.getF().ch].line;
      for (let k = 0; k < 5; k++) {
        const cx = rr(-0.25, 0.25),
          cz = 0.2 + rr(-0.1, 0.25),
          cy = 5.6 + rr(-0.4, 0.9),
          rd = rr(0.22, 0.42),
          n = 14;
        for (let j = 0; j < n; j++)
          for (const u of [j, j + 1]) {
            const t = (u / n) * TAU;
            l.push(...W(cx + Math.sin(t) * rd * 0.4, cy + Math.cos(t) * rd, cz + Math.sin(t) * rd));
          }
      }
      for (let k = 0; k < 4; k++)
        a.wire(W(rr(-0.3, 0.3), rr(6, 7.5), 0.15), W(rr(-0.3, 0.3), rr(3, 5), 0.2 + rr(0, 0.3)), rr(-0.2, 0.3), 5);
      const tops = [
          [-1.1, 10.15],
          [0, 10.15],
          [1.1, 10.15],
          [-0.9, 9.25],
          [0, 9.25],
          [0.9, 9.25],
        ].map(([x, y]) => W(x, y, 0.15)),
        low = Array.from({ length: 9 }, (_, k) => W(((k % 3) - 1) * 0.2, 6.35 + ((k / 3) | 0) * 0.22, 0.15)),
        bun = [W(-0.22, 6.62, 0.1), W(0.16, 6.4, 0.1), W(0.02, 6.85, 0.1)];
      if (prev && Math.hypot(prev.x - c.x, prev.z - c.z) < 90) {
        tops.forEach((p, k) => a.wire(prev.tops[k], p, k < 3 ? 0.5 : 0.65));
        low.forEach((p, k) => a.wire(prev.low[k], p, 0.7 + ((k * 7 + i) % 6) * 0.13));
        const sv = a.getF();
        frame(0, 0, 0, sv.ch);
        bun.forEach((p, k) => {
          const A = prev.bun[k];
          let o = A;
          const sag = 0.85 + k * 0.13;
          for (let j = 1; j <= 8; j++) {
            const t = j / 8,
              q2 = [lerp(A[0], p[0], t), lerp(A[1], p[1], t) - sag * 4 * t * (1 - t), lerp(A[2], p[2], t)];
            beam('paint', o, q2, 0.055 - k * 0.012, 0.055 - k * 0.012, 5, C(0x161719));
            o = q2;
          }
        });
        a.setF(sv);
      }
      for (let k = 0; k < 2; k++) {
        const d = rr(-14, 14),
          t = P.at(Math.max(0, Math.min(P.length, q + d)), 14.2 + rr(0, 1));
        a.wire(W(0, 6.5, 0.1), [t.x, rr(3.9, 4.6), t.z], rr(0.3, 0.8), 7);
      }
      prev = { x: c.x, z: c.z, tops, low, bun };
    }
  };
  poleRow(NB, e, [...stE.map(n => [e(n) - 6, e(n) + 6]), [e(-5552), e(-5540)]]);
  poleRow(SB, w, [...stW.map(n => [w(n) - 6, w(n) + 6]), [w(-4266), w(-4290)], [w(-4727), w(-4776)]]);
  // loose verge life: grass tufts, litter bins, bollards, small stones
  for (const [P, st] of [
    [NB, stE.map(e)],
    [SB, stW.map(w)],
  ])
    for (let s = 6; s < P.length - 6; s += rr(3.5, 9)) {
      const c = P.at(s, rr(8.9, 9.8));
      if (P === SB && s > w(-4727) && s < w(-4778)) continue;
      if (st.some(q => Math.abs(q - s) < 6)) continue;
      frame(c.x, c.z, c.heading, 0);
      world([c.x, 0, c.z]);
      const ch = a.getF().ch;
      frame(c.x, c.z, c.heading, ch);
      const k = R();
      if (k < 0.62)
        for (let i = 0; i < 3; i++)
          leafQuad(
            [rr(-0.5, 0.1), 0.04, rr(-0.6, 0.6)],
            [rr(0.3, 0.8), 0.04, rr(-0.6, 0.6)],
            rr(0.2, 0.45),
            'grassy',
            C(0xffffff, rr(0.7, 1)),
          );
      else if (k < 0.8)
        for (let i = 0; i < 4; i++)
          stone(rr(-0.5, 0.5), 0.05, rr(-1, 1), rr(0.08, 0.22), C(pick([0xb0aa9f, 0x9a8f80])));
      else if (k < 0.84) {
        cyl(0, 0.1, 0, 0.24, 0.28, 0.8, 12, C(pick([0x2f6f4a, 0x2b63a5, 0x55595c])));
        ccir(0, 0, 0.3);
      }
    }

  // ================================================================ parked vehicles as instances
  const Z = [0, NB.length / 3, (NB.length * 2) / 3];
  a.lod = [];
  for (const k of [0, 1])
    for (let g = 0; g < 3; g++) {
      const list = cars.filter(c => c[0] === k && Math.min(2, (NB.nearest(c[1], c[3]).s / (NB.length / 3)) | 0) === g);
      if (!list.length) continue;
      const src = k ? makeTuktukLow(0xffffff) : makeHatchLow(0xffffff),
        m4 = new THREE.Matrix4(),
        q = new THREE.Quaternion(),
        up = new THREE.Vector3(0, 1, 0),
        one = new THREE.Vector3(1, 1, 1),
        grp = new THREE.Group();
      src.updateMatrixWorld(true);
      for (const o of src.children) {
        const im = new THREE.InstancedMesh(o.geometry, o.material, list.length),
          paint = o.material.color.getHex() === 0xffffff && !o.material.map && !o.material.emissiveMap;
        list.forEach((c, i) => {
          im.setMatrixAt(i, m4.compose(new THREE.Vector3(c[1], c[2], c[3]), q.setFromAxisAngle(up, c[4]), one));
          if (paint) im.setColorAt(i, new THREE.Color(c[5]));
        });
        im.castShadow = im.receiveShadow = true;
        im.computeBoundingSphere();
        grp.add(im);
      }
      a.group.add(grp);
      const f = pt(NB, Math.min(NB.length, Z[g] + NB.length / 6), 0);
      a.lod.push([grp, f[0], f[2]]);
    }
  ctxApi = a;
  a.update = (dt, t, p) => {
    const c = p.camera ? p.camera.position : p;
    for (const [g, x, z] of a.lod) g.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < 750 * 750;
    if (a.inst) for (const [m, x, z, r] of a.inst) m.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < r * r;
  };
};

export async function build(ctx) {
  const o = await street(ctx, { name: 'seg2', NB: NBs, SB: SBs, seed: 5207, content });
  o.group.traverse(m => {
    if (m.isMesh && /_s2_(mark|pave)$/.test(m.name)) m.castShadow = false;
  });
  ctxApi.inst = o.group.children
    .filter(m => m.isInstancedMesh)
    .map(m => {
      const b = m.boundingSphere;
      return [m, b.center.x, b.center.z, b.radius + 260];
    });
  return o;
}
