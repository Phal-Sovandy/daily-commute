// Illustrated result posters, 1080 x 1350, drawn on a canvas so that the same picture can be shown, saved and copied.
export const W = 1080,
  H = 1350;
const TAU = Math.PI * 2,
  UI = "'Kantumruy Pro', sans-serif",
  HAND = "Fasthand, 'Kantumruy Pro', cursive";
const PAINT = {
  tuktuk: ['#17605c', '#fff3d6'],
  hatch: ['#c3c9cd', '#6f777d'],
  sport: ['#fbf6ee', '#ef5b45'],
  cub: ['#8b2433', '#f4e4c4'],
  city: ['#f29ab4', '#fff6f2'],
};
let g;
const rnd = s => () => (
  (s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0),
  ((s ^ (s >>> 14)) >>> 0) / 4294967296
);
const at = (x, y, s, r, f) => {
  g.save();
  g.translate(x, y);
  g.rotate(r || 0);
  g.scale(s, Math.abs(s));
  f();
  g.restore();
};
const poly = (c, ...p) => {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
  g.fill();
};
const path = (c, d) => {
  g.fillStyle = c;
  g.fill(new Path2D(d));
};
const stroke = (c, w, d) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(d));
};
const disc = (c, x, y, r, ry = r) => {
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(x, y, r, ry, 0, 0, TAU);
  g.fill();
};
const rect = (c, x, y, w, h, r = 0) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};
function text(t, x, y, size, c, { font = UI, weight = 700, align = 'left', max = 1e4, track = 0 } = {}) {
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillStyle = c;
  const f = () => (g.font = `${weight} ${size}px ${font}`);
  f();
  if ('letterSpacing' in g) g.letterSpacing = track + 'px';
  const w = g.measureText(t).width;
  if (w > max) {
    size *= max / w;
    f();
  }
  g.fillText(t, x, y);
  const r = Math.min(w, max);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return r;
}
function wrap(t, x, y, size, c, max, lh = 1.35, o = {}) {
  g.font = `${o.weight || 400} ${size}px ${UI}`;
  let l = '',
    n = 0;
  for (const w of t.split(' ')) {
    if (l && g.measureText(l + ' ' + w).width > max) {
      text(l, x, y + n++ * size * lh, size, c, { weight: 400, ...o });
      l = w;
    } else l = l ? l + ' ' + w : w;
  }
  text(l, x, y + n * size * lh, size, c, { weight: 400, ...o });
  return n + 1;
}
const sky = (...c) => {
  const q = g.createLinearGradient(0, 0, 0, 980);
  c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k));
  g.fillStyle = q;
  g.fillRect(0, 0, W, H);
};

// ---- things ----
function cloud(x, y, s, c) {
  at(x, y, s, 0, () => {
    for (const [a, b, r] of [
      [-60, 0, 34],
      [-20, -22, 46],
      [34, -14, 40],
      [74, 4, 28],
    ])
      disc(c, a, b, r);
    rect(c, -92, -2, 194, 36, 18);
  });
}
function sugarPalm(x, y, s, trunk, leaf, leaf2) {
  at(x, y, s, 0, () => {
    path(trunk, 'M-9 0Q-4-130-7-250L7-250Q5-130 11 0Z');
    for (let i = 0; i < 13; i++) {
      const a = -2.95 + i * 0.46;
      at(0, -262, 1, a, () => {
        for (let k = -3; k <= 3; k++) {
          g.save();
          g.translate(30, 0);
          g.rotate(k * 0.19);
          path((i + k) & 1 ? leaf : leaf2, 'M0-4L58-5L74 0L58 5L0 4Z');
          g.restore();
        }
        stroke(leaf2, 4, 'M0 0L34 0');
      });
    }
    for (const [a, b] of [
      [-14, -240],
      [6, -236],
      [18, -246],
    ])
      disc('#4a2b2a', a, b, 9);
  });
}
function wheel(x, y, r, hub = '#cfd3da') {
  disc('#1b1d24', x, y, r);
  disc('#3a3d47', x, y, r * 0.7);
  disc(hub, x, y, r * 0.52);
  disc('#1b1d24', x, y, r * 0.14);
}
function tuktuk(x, y, s, [c, c2] = PAINT.tuktuk, r = 0) {
  at(x, y, s, r, () => {
    path(c2, 'M-128-62L-120-150Q-116-168-96-168L62-168Q86-168 98-146L128-62Z');
    path(
      '#1d2a33',
      'M-110-74L-104-146L-58-146L-58-74ZM-44-146L26-146L26-40L-44-40ZM42-146L66-146Q78-144 84-132L106-74L42-74Z',
    );
    path('#46606b', 'M52-138L66-138L92-80L74-80Z');
    path('#7a4a30', 'M-42-78L-8-78L-8-46L-42-46Z');
    path(c, 'M-134-70L-44-70L-44-34L26-34L26-74L112-74Q136-68 140-34L132-22L-134-22Q-142-46-134-70Z');
    path('#20242c', 'M-126-160Q-120-182-96-182L66-182Q92-180 102-158L98-152L-126-152Z');
    disc('#ffe9a8', 128, -54, 10);
    disc('#ef4a3a', -132, -52, 6, 9);
    at(-92, -46, 0.5, 0, () => {
      for (let i = 0; i < 3; i++) at(0, 0, 1, i * 2.09, () => disc('#fff', 0, -12, 9, 13));
    });
    wheel(-86, -20, 24);
    wheel(108, -20, 24);
    path(c, 'M80-26Q90-54 114-52Q134-48 138-26L130-30Q124-42 110-42Q94-42 88-26Z');
  });
}
function hatch(x, y, s, [c, c2] = PAINT.hatch, r = 0) {
  at(x, y, s, r, () => {
    rect('#22262c', -186, -118, 20, 76, 9);
    rect(c, -192, -114, 14, 68, 7);
    path(c, 'M-170-40L-172-104Q-160-172-146-178L18-178Q34-176 72-116L148-104Q168-98 170-74L170-40Z');
    path('#16202c', 'M-156-112L-144-166L12-166Q28-160 58-114Z');
    path(
      '#5b7688',
      'M-148-116L-138-160L-98-160L-98-116ZM-90-116L-90-160L-34-160L-34-116ZM-26-116L-26-160L8-160Q22-154 46-116Z',
    );
    path(c2, 'M-172-62L170-62L172-32L-170-32Z');
    rect(c2, -92, -84, 150, 11, 4);
    stroke('#22262c', 6, 'M-138-182Q-134-190-122-190L-4-190Q8-190 12-182');
    stroke('#0007', 2.5, 'M-30-112L-30-36M52-112L56-36M-92-112L-88-60');
    rect('#fff', 138, -96, 28, 17, 5);
    rect('#f39a2b', 158, -96, 10, 17, 4);
    rect('#e02b2b', -174, -104, 12, 32, 4);
    disc('#22262c', -108, -30, 40);
    disc('#22262c', 110, -30, 40);
    wheel(-108, -30, 32);
    wheel(110, -30, 32);
  });
}
function scooter(x, y, s, [c, c2] = PAINT.sport, r = 0) {
  at(x, y, s, r, () => {
    stroke('#2b2e36', 9, 'M70-86L98-26');
    wheel(-74, -24, 25);
    wheel(100, -24, 25);
    path('#2b2e36', 'M-90-44L-20-40L-16-26L-70-24Z');
    path(
      c,
      'M-124-88Q-90-104-34-92L-14-46L34-40L52-108Q58-124 74-122L84-104L72-34Q66-26 50-26L-30-26Q-48-60-90-58Q-118-62-124-88Z',
    );
    path(c2, 'M-108-80Q-76-88-42-80L-26-52Q-58-72-104-68ZM60-104L76-108L66-46L46-44Z');
    path('#23262d', 'M-116-96Q-70-116-22-102L-26-90Q-76-98-114-86Z');
    path(c, 'M74-42Q96-62 124-38L114-34Q98-48 80-32Z');
    stroke('#23262d', 7, 'M58-122L46-140L36-138');
    stroke('#23262d', 4, 'M50-138L58-162');
    disc('#23262d', 60, -166, 11, 7);
    disc('#ffe9a8', 80, -112, 8, 10);
    disc('#ef4a3a', -124, -84, 6, 8);
  });
}
const LIMB = (c, w, ...p) => {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
};
const POSE = {
  fly: [
    [-4, -52, -40, -74, -66, -48],
    [6, -50, 44, -66, 70, -92],
    [-8, 6, -46, 20, -40, 58],
    [8, 8, 40, 32, 78, 22],
  ],
  tumble: [
    [-6, -50, -44, -30, -70, -58],
    [6, -50, 40, -26, 66, -40],
    [-8, 6, -24, 44, -66, 48],
    [8, 8, 46, 14, 66, 50],
  ],
  star: [
    [-6, -52, -42, -70, -76, -90],
    [6, -52, 42, -72, 78, -86],
    [-8, 6, -34, 42, -48, 84],
    [8, 8, 36, 40, 56, 80],
  ],
  cheer: [
    [-8, -52, -34, -84, -28, -124],
    [8, -52, 34, -84, 30, -124],
    [-8, 4, -14, 46, -16, 88],
    [8, 4, 14, 46, 18, 88],
  ],
  sad: [
    [-6, -48, -22, -18, 8, 0],
    [8, -48, 28, -20, 12, 0],
    [-6, 6, 30, -4, 40, 40],
    [6, 8, 44, 2, 54, 40],
  ],
};
function rider(x, y, s, r = 0, pose = 'fly', shirt = '#1d3d86', helmet = true) {
  at(x, y, s, r, () => {
    const [a1, a2, l1, l2] = POSE[pose];
    const arm = a => {
        LIMB('#b9794f', 13, a[2], a[3], a[4], a[5]);
        LIMB(shirt, 18, a[0], a[1], (a[0] + a[2]) / 2, (a[1] + a[3]) / 2);
        disc('#b9794f', a[4], a[5], 8);
      },
      leg = l => {
        LIMB('#2b2d38', 19, ...l);
        const d = Math.atan2(l[5] - l[3], l[4] - l[2]);
        at(l[4], l[5], 1, d - 1.57, () => path('#f6f4ee', 'M-9-4L10-4Q26 2 26 11L-9 11Z'));
      };
    leg(l1);
    arm(a1);
    path('#3f5d47', 'M-34-58Q-40-14-30 0L-14 0L-14-60Z');
    path(shirt, 'M-18-62Q0-70 18-60Q20-26 14 10L-14 10Q-22-24-18-62Z');
    leg(l2);
    path('#2b2d38', 'M-15 2L15 2L16 16L-16 16Z');
    arm(a2);
    rect('#b9794f', -6, -76, 12, 16);
    if (helmet) {
      disc('#fbfaf5', 0, -92, 25);
      path('#1a2230', 'M2-104Q26-104 25-86Q20-78 4-80Z');
      stroke('#d8322a', 5, 'M-22-102Q-6-122 14-113');
    } else {
      disc('#b9794f', 0, -90, 20);
      path('#191a20', 'M-21-90Q-22-114 2-114Q24-112 21-92Q10-104-6-102Q-16-100-21-90Z');
    }
  });
}
function shops(y, seed, cols, dark) {
  const R = rnd(seed);
  for (let x = -20; x < W;) {
    const w = 92 + R() * 46,
      h = 150 + R() * 170,
      c = cols[(R() * cols.length) | 0];
    rect(c, x, y - h, w - 5, h);
    rect(dark, x, y - h, w - 5, 9);
    for (let fy = y - h + 30; fy < y - 90; fy += 62)
      for (let k = 0; k < 2; k++) rect(dark, x + 14 + k * (w - 5) * 0.46, fy, (w - 5) * 0.3, 34, 3);
    poly(R() < 0.5 ? '#d8322a' : '#1746a2', x - 6, y - 62, x + w, y - 62, x + w + 8, y - 40, x - 12, y - 40);
    rect(dark, x + 12, y - 40, w - 29, 40);
    if (R() < 0.5) {
      rect('#dfe6ec', x + 20, y - h - 40, 34, 30, 8);
      rect(dark, x + 24, y - h - 12, 4, 12);
      rect(dark, x + 46, y - h - 12, 4, 12);
    }
    x += w;
  }
}
function wires(y, c) {
  for (const x of [140, 640, 1140]) {
    rect(c, x - 6, y - 430, 12, 430);
    rect(c, x - 44, y - 410, 88, 9);
    rect(c, x - 34, y - 380, 68, 8);
  }
  for (let k = 0; k < 4; k++)
    stroke(
      c,
      3,
      `M-360 ${y - 408 + k * 11}Q-110 ${y - 350 + k * 16} 140 ${y - 408 + k * 11}T640 ${y - 408 + k * 11}T1140 ${y - 408 + k * 11}`.replace(
        /T/g,
        () => 'T',
      ),
    );
}
function road(y, c, line, h = 150) {
  rect(c, 0, y, W, h);
  for (let x = -30; x < W; x += 150)
    poly(line, x + 16, y + h * 0.5 - 6, x + 96, y + h * 0.5 - 6, x + 88, y + h * 0.5 + 8, x + 6, y + h * 0.5 + 8);
}
function vehicle(id, x, y, s, r) {
  id === 'tuktuk'
    ? tuktuk(x, y, s, PAINT.tuktuk, r)
    : id === 'hatch'
      ? hatch(x, y, s, PAINT.hatch, r)
      : scooter(x, y, s * 1.05, PAINT[id], r);
}
function innovation(x, y, s) {
  at(x, y, s, 0, () => {
    rect('#c9d0d8', 20, -330, 330, 330);
    for (let f = 0; f < 4; f++) {
      rect('#2c3a4c', 42, -306 + f * 80, 288, 44);
      for (let k = 1; k < 8; k++) rect('#c9d0d8', 42 + k * 36, -306 + f * 80, 4, 44);
    }
    rect('#3b444f', 130, -326, 232, 46);
    text('innovation center', 246, -294, 24, '#fff', { align: 'center' });
    rect('#454e59', -350, -352, 372, 352);
    rect('#a9d5d0', -330, -336, 332, 150);
    rect('#8fc4c0', -330, -262, 332, 76);
    for (let k = 0; k < 5; k++) rect('#fff', -330 + k * 80, -336, 9, 150);
    rect('#fff', -330, -268, 332, 9);
    poly('#f5ecd6', -400, -376, 60, -392, 60, -356, -400, -346);
    for (let k = 0; k < 8; k++) {
      rect(k & 1 ? '#2c3a4c' : '#fff', -330 + k * 41.5, -176, 40, 82);
      if (!(k & 1))
        for (let j = 0; j < 2; j++)
          at(-310 + k * 41.5, -155 + j * 41, 1, 0, () => {
            for (let q = 0; q < 4; q++) at(0, 0, 1, q * 1.571, () => disc('#454e59', 0, -10, 5, 8));
          });
    }
    rect('#26313f', -330, -88, 332, 88);
    for (let k = 0; k < 4; k++) rect('#d9dde1', -320 + k * 104, -88, 14, 88);
    for (let k = 0; k < 5; k++) {
      rect(k & 1 ? '#b9bec4' : '#cfd3d7', -370 - k * 12, -44 + k * 11, 470 + k * 24, 13);
    }
    rect('#e08a3c', -330, -32, 200, 4);
    rect('#e08a3c', -90, -10, 180, 4);
  });
}
function letters(x, y, s) {
  at(x, y, s, 0, () => {
    g.lineJoin = 'round';
    g.font = `700 150px ${UI}`;
    g.textAlign = 'center';
    for (let k = 14; k > 0; k -= 2) {
      g.fillStyle = '#0d2c6b';
      g.fillText('CADT', k, k * 0.5);
    }
    g.fillStyle = '#2a66d9';
    g.fillText('CADT', 0, 0);
  });
}
function photo(img, x, y, w, r, cap) {
  if (!img) return;
  const h = w * 0.68;
  at(x, y, 1, r, () => {
    g.shadowColor = 'rgba(10,18,40,.38)';
    g.shadowBlur = 34;
    g.shadowOffsetY = 14;
    rect('#fffdf8', -w / 2 - 18, -h / 2 - 18, w + 36, h + 84, 5);
    g.shadowColor = 'transparent';
    const a = img.width / img.height,
      b = w / h,
      sw = a > b ? img.height * b : img.width,
      sh = a > b ? img.height : img.width / b;
    g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
    text(cap, 0, h / 2 + 42, 26, '#14203a', { align: 'center', max: w });
    g.fillStyle = 'rgba(255,214,102,.86)';
    g.save();
    g.translate(0, -h / 2 - 20);
    g.rotate(-0.05);
    g.fillRect(-62, -16, 124, 34);
    g.restore();
  });
}
function stats(list, y, bg, ink, sub, line) {
  const n = list.length,
    w = (W - 120) / n;
  rect(bg, 0, y, W, 176);
  list.forEach(([a, b], i) => {
    if (i) rect(line, 60 + i * w - 1, y + 38, 2, 100);
    const x = 60 + i * w + (i ? 22 : 0);
    text(String(b), x, y + 92, 50, ink, { max: w - 34 });
    text(a, x, y + 132, 25, sub, { weight: 400, max: w - 34 });
  });
}
function foot(y, bg, ink, d) {
  rect(bg, 0, y, W, H - y);
  text('ផ្លូវទៅឋានសួគ៌ក្រោមមេឃ', 56, y + 54, 36, ink, { font: HAND, weight: 400 });
  g.font = `400 36px ${HAND}`;
  const w = g.measureText('ផ្លូវទៅឋានសួគ៌ក្រោមមេឃ').width;
  text('Daily Commute', 56 + w + 22, y + 54, 34, ink, { font: HAND, weight: 400 });
  text(d.date, W - 60, y + 54, 26, ink, { align: 'right', weight: 400 });
}

// ---- posters ----
const POSTERS = {
  fly(d) {
    const Y = 905;
    sky('#ffb01f', '#ffc53a', '#ffdf86');
    disc('#fff0b8', 800, 520, 176);
    disc('#e8432f', 800, 520, 138);
    cloud(150, 520, 1, '#fff3cf');
    cloud(985, 395, 0.72, '#fff3cf');
    shops(Y, 11, ['#f0a03a', '#f5b552', '#e98f35', '#f7c36b'], '#c9702b');
    wires(Y, '#a4562a');
    road(Y, '#3a3550', '#f7dfa0', 145);
    text(d.kh, 56, 122, 74, '#8f1f1a', { font: HAND, weight: 400 });
    const n = d.m.toFixed(1),
      w = text(n, 50, 318, 236, '#7a1512', { track: -8, max: 510 });
    text('m', 66 + w, 318, 120, '#7a1512');
    text(d.record ? 'New personal record' : 'thrown off the ' + d.car, 62, 380, 40, '#7a1512', { max: 620 });
    const x0 = 200,
      x1 = 905,
      top = 560;
    g.setLineDash([4, 22]);
    g.strokeStyle = '#fffdf8';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x0 + 40, Y - 90);
    g.quadraticCurveTo(470, top - 210, x1, Y - 10);
    g.stroke();
    g.setLineDash([]);
    vehicle(d.id, x0 - 20, Y + 34, 1.25, -0.16);
    for (const [a, r] of [
      [-60, 24],
      [-20, 34],
      [22, 26],
      [50, 16],
    ]) {
      disc('#fff3cf', x0 + 150 + a, Y + 6 - Math.abs(a) * 0.2, r);
    }
    for (let i = 0; i < 7; i++)
      at(x0 + 150, Y - 24, 1, -2.7 + i * 0.38, () => poly('#e8432f', 40, -5, 78 + (i % 2) * 22, 0, 40, 5));
    rider(395, 585, 1.0, -0.5, 'star');
    rider(610, 560, 1.25, 0.75, 'fly');
    rider(842, 800, 0.98, 2.35, 'tumble');
    const ry = Y + 104;
    stroke(
      '#fffdf8',
      6,
      `M${x0} ${ry}L${x1} ${ry}M${x0} ${ry - 18}L${x0} ${ry + 18}M${x1} ${ry - 18}L${x1} ${ry + 18}`,
    );
    for (let i = 1; i < 10; i++)
      stroke('#fffdf8', 3, `M${x0 + ((x1 - x0) * i) / 10} ${ry - 9}L${x0 + ((x1 - x0) * i) / 10} ${ry + 9}`);
    photo(d.img, 862, 232, 300, 0.07, d.img?.tag || 'Mid-air');
    rect('#fffdf8', 0, 1050, W, 80);
    text(d.line, 60, 1103, 32, '#14203a', { weight: 400, max: 960 });
    stats(d.stats, 1124, '#fffdf8', '#c4261e', '#4a5876', '#e3dccb');
    foot(1266, '#8f1f1a', '#ffe9b8', d);
  },
  win(d) {
    const Y = 925;
    sky('#1f6fd0', '#58a6ea', '#cfeafb');
    for (let i = 0; i < 14; i++)
      at(700, 640, 1, (i * TAU) / 14 + 0.1, () => poly('rgba(255,255,255,.13)', 0, 0, 1300, -120, 1300, 120));
    cloud(170, 560, 0.9, '#fff');
    cloud(960, 470, 0.8, '#fff');
    path('#7fb857', `M0 ${Y - 46}Q300 ${Y - 90} 620 ${Y - 56}T1080 ${Y - 66}V${Y + 60}H0Z`);
    innovation(620, Y - 38, 1.06);
    sugarPalm(92, Y - 20, 1.16, '#6b4a35', '#2f7d46', '#3f9a55');
    sugarPalm(1020, Y - 24, 0.95, '#6b4a35', '#2f7d46', '#3f9a55');
    path('#93c95f', `M0 ${Y - 26}Q400 ${Y - 44} 1080 ${Y - 24}V${Y + 80}H0Z`);
    letters(300, Y + 22, 0.92);
    road(Y + 24, '#4a5164', '#e9eef6', 118);
    const R = rnd(5);
    for (let i = 0; i < 80; i++)
      at(R() * W, 380 + R() * 520, 1, R() * 6, () =>
        rect(['#ffcf3f', '#e8432f', '#fff', '#2a66d9', '#f29ab4'][i % 5], -8, -4, 16, 9, 2),
      );
    for (const y of [404]) {
      stroke('#fff', 4, `M0 ${y}Q540 ${y + 92} 1080 ${y - 14}`);
      for (let i = 0; i < 13; i++) {
        const u = (i + 0.5) / 13,
          x = u * W,
          yy = (1 - u) ** 2 * y + 2 * u * (1 - u) * (y + 92) + u * u * (y - 14);
        poly(['#e8432f', '#ffcf3f', '#fff', '#1746a2'][i % 4], x - 24, yy, x + 24, yy, x, yy + 48);
      }
    }
    vehicle(d.id, 700, Y + 98, 1.3, 0);
    rider(905, Y - 2, 1.1, 0, 'cheer', '#d8322a', false);
    text(d.kh, 56, 122, 74, '#ffe27a', { font: HAND, weight: 400 });
    text('You made it', 56, 226, 108, '#fff', { track: -3, max: 585 });
    text('to class', 56, 330, 108, '#fff', { track: -3 });
    photo(d.img, 862, 226, 300, 0.06, 'Parked');
    rect('#fffdf8', 0, 1050, W, 80);
    text(d.line, 60, 1103, 32, '#14203a', { weight: 400, max: 960 });
    stats(d.stats, 1124, '#fffdf8', '#1746a2', '#4a5876', '#dbe2ee');
    foot(1266, '#0f3480', '#ffe27a', d);
  },
  fail(d) {
    const Y = 915;
    sky('#2b1747', '#6a2350', '#d1493f');
    const R = rnd(9);
    for (let i = 0; i < 46; i++) disc('rgba(255,240,220,.65)', R() * W, R() * 420, 1.5 + R() * 2.4);
    disc('#ffd9a0', 250, 560, 92);
    disc('#7d2850', 290, 536, 84);
    shops(Y, 23, ['#5a2450', '#672a55', '#4c1f49', '#742e54'], '#35163a');
    wires(Y, '#35163a');
    road(Y, '#241a35', '#c98a6a', 145);
    const sm = [
      [640, 560, 60],
      [690, 480, 76],
      [632, 420, 58],
      [716, 392, 50],
      [600, 640, 42],
    ];
    for (const [x, y, r] of sm) disc('rgba(230,214,222,.32)', x, y, r);
    at(600, Y + 66, 1, 0, () => {
      vehicle(d.id, 0, 0, 1.6, d.id === 'tuktuk' || d.id === 'hatch' ? 0.1 : 0.26);
    });
    for (const [x, r] of [
      [330, 0.4],
      [842, -0.3],
    ])
      at(x, Y + 74, 1, r, () => {
        poly('#ff8a3a', -26, 0, 26, 0, 8, -70, -8, -70);
        poly('#fff3df', -18, -22, 18, -22, 13, -42, -13, -42);
        rect('#ff8a3a', -36, -4, 72, 10, 3);
      });
    wheel(930, Y + 96, 34);
    for (let i = 0; i < 5; i++)
      stroke(
        '#ffcf3f',
        6,
        `M${470 + i * 62} ${Y - 190 - (i % 2) * 26}l8-22M${470 + i * 62 - 9} ${Y - 206 - (i % 2) * 26}l24 8`,
      );
    rider(196, Y + 36, 1.25, 0, 'sad', '#1d5fb0', false);
    at(934, 640, 1, 0.05, () => {
      disc('#fffdf8', 0, 0, 92);
      disc('#d8322a', 0, 0, 92 * 0.06 + 4);
      for (let i = 0; i < 12; i++) at(0, 0, 1, (i * TAU) / 12, () => rect('#241a35', -4, -80, 8, i % 3 ? 11 : 21, 2));
      at(0, 0, 1, 0.55, () => rect('#241a35', -5, -48, 10, 56, 5));
      at(0, 0, 1, 1.85, () => rect('#d8322a', -4, -70, 8, 80, 4));
    });
    text(d.kh, 56, 122, 74, '#ffcf6b', { font: HAND, weight: 400 });
    text('You missed', 56, 226, 108, '#fff', { track: -3, max: 585 });
    text('class', 56, 330, 108, '#fff', { track: -3 });
    photo(d.img, 862, 226, 300, 0.06, 'Crash number three');
    rect('#fffdf8', 0, 1050, W, 80);
    text(d.line, 60, 1103, 32, '#14203a', { weight: 400, max: 960 });
    stats(d.stats, 1124, '#fffdf8', '#7a1c4a', '#4a5876', '#e4dbe2');
    foot(1266, '#2b1747', '#ffcf6b', d);
  },
  ticket(d) {
    const Y = 930;
    sky('#0f3c8c', '#1f5fc0', '#7fb3ec');
    cloud(140, 480, 0.8, '#dcebfb');
    cloud(960, 560, 0.7, '#dcebfb');
    shops(Y, 31, ['#2d66b5', '#3a76c4', '#2558a3', '#4a86cf'], '#173f80');
    road(Y, '#26314a', '#e9eef6', 122);
    text(d.kh, 56, 122, 74, '#ffe27a', { font: HAND, weight: 400 });
    text('Traffic ticket', 56, 226, 116, '#fff', { track: -3, max: 700 });
    at(440, 640, 1, -0.035, () => {
      g.shadowColor = 'rgba(8,16,40,.4)';
      g.shadowBlur = 40;
      g.shadowOffsetY = 16;
      const w = 620,
        h = 590;
      let q = `M${-w / 2} ${-h / 2}H${w / 2}V${h / 2}`;
      for (let i = 0; i < 20; i++) q += `l${-w / 40} ${i % 2 ? 0 : 0}l${-w / 80} 16l${-w / 80}-16`;
      path('#fff6e6', q + 'Z');
      g.shadowColor = 'transparent';
      rect('#d8322a', -w / 2, -h / 2, w, 74);
      text('POLICE COPY', 0, -h / 2 + 50, 34, '#fff', { align: 'center' });
      text('Offence', -270, -165, 26, '#8a7a66', { weight: 400 });
      wrap(d.why, -270, -122, 42, '#14203a', 540, 1.2, { weight: 700 });
      stroke('#d9c9ae', 3, 'M-270-30H270M-270 70H270');
      text('Vehicle', -270, 8, 26, '#8a7a66', { weight: 400 });
      text(d.car, -270, 50, 36, '#14203a', { max: 260 });
      text('Speed limit', 40, 8, 26, '#8a7a66', { weight: 400 });
      text(d.limit + ' km/h', 40, 50, 36, '#14203a');
      text('Penalty', -270, 110, 26, '#8a7a66', { weight: 400 });
      text('+20 seconds', -270, 160, 48, '#d8322a');
      at(206, 158, 0.84, -0.2, () => {
        g.globalAlpha = 0.82;
        g.strokeStyle = '#d8322a';
        g.lineWidth = 9;
        g.beginPath();
        g.roundRect(-120, -48, 240, 92, 14);
        g.stroke();
        text('CAUGHT', 0, 18, 56, '#d8322a', { align: 'center' });
        g.globalAlpha = 1;
      });
      text('In-game ticket. No real riel required.', -270, 238, 22, '#8a7a66', { weight: 400 });
    });
    scooter(890, Y + 78, 1.35, ['#f4f6f8', '#2a66d9']);
    disc('#e8432f', 742, Y - 82, 14);
    disc('#2a8bff', 772, Y - 84, 14);
    at(880, Y - 84, 1.35, 0, () => rider(0, 0, 0.9, 0.06, 'sad', '#8fb0cc'));
    photo(d.img, 872, 396, 290, 0.07, 'Evidence');
    rect('#fffdf8', 0, 1050, W, 80);
    text(d.line, 60, 1103, 32, '#14203a', { weight: 400, max: 960 });
    stats(d.stats, 1124, '#fffdf8', '#1746a2', '#4a5876', '#dbe2ee');
    foot(1266, '#0b2b66', '#ffe27a', d);
  },
};
export function poster(kind, d) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  g = c.getContext('2d');
  d.date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  POSTERS[kind](d);
  return c;
}
