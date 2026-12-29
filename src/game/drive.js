// Vehicle handling, collisions, traffic and sound.
import * as THREE from 'three';
import * as L from '../core/layout.js';

// Handling numbers are game-feel choices, not manufacturer data. Speeds in m/s.
export const VEHICLES = [
  {
    id: 'tuktuk',
    from: 'cars',
    make: 'makeTuktuk',
    name: "Road's Emperor",
    kind: 'Passenger tuk-tuk',
    top: 17,
    acc: 2.7,
    brake: 7,
    wb: 2.0,
    turn: 0.72,
    grip: 5.2,
    roll: 0.035,
    engine: [38, 'square', 0.5],
    cam: [6.6, 2.7],
    note: 'Tiny turning circle, slow on the highway',
  },
  {
    id: 'hatch',
    from: 'suv',
    make: 'makeSuv',
    name: 'Ah Poy',
    kind: 'Compact 4x4',
    top: 38,
    acc: 4.6,
    brake: 9.5,
    wb: 2.45,
    turn: 0.6,
    grip: 8.2,
    roll: 0.03,
    engine: [30, 'triangle', 0.35],
    cam: [6.6, 2.3],
    note: 'Fastest of all, sits high above the traffic',
  },
  {
    id: 'sport',
    from: 'bikes',
    make: 'makeSport',
    name: 'Clang 125',
    kind: 'Sporty scooter',
    top: 29,
    acc: 4.8,
    brake: 8.5,
    wb: 1.28,
    turn: 0.62,
    grip: 7.6,
    lean: 1,
    agile: 1.12,
    engine: [58, 'sawtooth', 0.3],
    cam: [4.6, 1.9],
    note: 'Quick off the line, cuts through traffic',
  },
  {
    id: 'cub',
    from: 'bikes',
    make: 'makeCub',
    name: 'Ah Kok 110',
    kind: 'Step-through commuter',
    top: 25,
    acc: 3.7,
    brake: 7.2,
    wb: 1.24,
    turn: 0.64,
    grip: 6.8,
    lean: 1,
    agile: 0.92,
    engine: [46, 'square', 0.3],
    cam: [4.6, 1.9],
    note: 'Steady and easy, the everyday classic',
  },
  {
    id: 'city',
    from: 'bikes',
    make: 'makeCity',
    name: 'ScoppyDoo 110',
    kind: 'Small city scooter',
    top: 24,
    acc: 4.1,
    brake: 7.6,
    wb: 1.24,
    turn: 0.72,
    grip: 6.9,
    lean: 1,
    agile: 1.05,
    engine: [54, 'sawtooth', 0.24],
    cam: [4.4, 1.8],
    note: 'Light and nimble on campus',
  },
];

// Traffic paths continue where the map would otherwise end: southbound traffic circles the palm garden and heads north again,
// eastbound boulevard traffic turns left onto National Road 6.
const loop = [];
for (let a = 60; a <= 372; a += 8)
  loop.push([L.RING_S.at[0] + Math.cos(a / 57.2958) * L.RING_S.r, L.RING_S.at[1] + Math.sin(a / 57.2958) * L.RING_S.r]);
const nb = L.path(L.NBF),
  sb = L.path([...L.SBF, ...loop]),
  we = L.path([...L.WE.slice(0, -1), [1803, -4753], [1820, -4748], [1829, -4735], [1827, -4712]]),
  ew = L.path(L.EW),
  cr = L.path(L.C_ROAD),
  lane = L.path(L.LANE),
  inner = L.CAMPUS_ROADS.map(r => [L.path(r.pts), r.w / 2]);
export const roads = { nb, sb, we, ew, cr, lane };
const stubs = L.STUBS.map(([p, w]) => [L.path(p), w / 2]);
const stone = L.CAMPUS_ROADS.filter(r => ['main', 'south', 'yard', 'iclot'].includes(r.name)).map(r => [
  L.path(r.pts),
  r.w / 2,
]);
export const onGravel = (x, z) =>
  z > -120 && z < 115 && Math.abs(x) < 80 && stone.some(([p, w]) => p.nearest(x, z).d < w);
export function onRoad(x, z) {
  const h = L.NR6_WIDTH / 2 + 0.4;
  if (z > 2600) {
    if (we.nearest(x, z).d < 5.2 || ew.nearest(x, z).d < 5.2 || cr.nearest(x, z).d < 6.6) return true;
    for (const q of [L.RING_W, L.RING_S])
      if (Math.abs(Math.hypot(x - q.at[0], z + q.at[1]) - q.r) < q.w / 2 + 0.5) return true;
    for (const [p, w] of stubs) if (p.nearest(x, z).d < w + 0.3) return true;
  }
  if (
    nb.nearest(x, z).d < h ||
    sb.nearest(x, z).d < h ||
    lane.nearest(x, z).d < 3.9 ||
    Math.hypot(x - 236, z + 51) < 10
  )
    return true;
  for (const [p, w] of inner) if (p.nearest(x, z).d < w + 0.4) return true;
  return x > 0 && x < 72 && z > 60 && z < 101;
}

export function makeWorld(all) {
  // uniform grid broad phase
  const C = 16,
    grid = new Map();
  const build = cols => {
    grid.clear();
    for (const c of cols) {
      const r = c.type === 'circle' ? c.r : Math.hypot(c.hw, c.hd);
      for (let i = Math.floor((c.x - r) / C); i <= Math.floor((c.x + r) / C); i++)
        for (let j = Math.floor((c.z - r) / C); j <= Math.floor((c.z + r) / C); j++) {
          if (c.type === 'obb' && c.hw + c.hd > 20) {
            const cx = (i + 0.5) * C,
              cz = (j + 0.5) * C,
              h = push(c, cx, cz, C * 0.75);
            if (!h) continue;
          }
          const k = i * 65536 + j;
          let a = grid.get(k);
          if (!a) grid.set(k, (a = []));
          a.push(c);
        }
    }
  };
  build(all);
  return {
    rebuild: build,
    push,
    near: (x, z) => grid.get(Math.floor(x / C) * 65536 + Math.floor(z / C)),
    blocked(x, z) {
      const a = grid.get(Math.floor(x / C) * 65536 + Math.floor(z / C));
      if (a) for (const c of a) if (c.type === 'obb' && Math.min(c.hw, c.hd) > 1.5 && push(c, x, z, 0.5)) return true;
      return false;
    },
  };
}
const hit = { x: 0, z: 0, d: 0 },
  BOX = { type: 'obb', x: 0, z: 0, hw: 0, hd: 0, rot: 0 };
function push(c, x, z, r) {
  const dx = x - c.x,
    dz = z - c.z;
  if (c.type === 'circle') {
    const d = Math.hypot(dx, dz),
      m = c.r + r - d;
    if (m <= 0) return null;
    hit.x = d ? dx / d : 1;
    hit.z = d ? dz / d : 0;
    hit.d = m;
    return hit;
  }
  const co = Math.cos(c.rot),
    si = Math.sin(c.rot),
    lx = dx * co - dz * si,
    lz = dx * si + dz * co; // world to box frame
  const px = Math.max(-c.hw, Math.min(c.hw, lx)),
    pz = Math.max(-c.hd, Math.min(c.hd, lz));
  let nx = lx - px,
    nz = lz - pz,
    d = Math.hypot(nx, nz);
  if (d >= r) return null;
  if (d > 1e-4) {
    nx /= d;
    nz /= d;
    hit.d = r - d;
  } else {
    const ax = c.hw - Math.abs(lx),
      az = c.hd - Math.abs(lz);
    if (ax < az) {
      nx = Math.sign(lx) || 1;
      nz = 0;
      hit.d = ax + r;
    } else {
      nx = 0;
      nz = Math.sign(lz) || 1;
      hit.d = az + r;
    }
  }
  hit.x = nx * co + nz * si;
  hit.z = -nx * si + nz * co;
  return hit;
}

const sm = (x, a, b) => {
    x = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return x * x * (3 - 2 * x);
  },
  lim = (x, m) => Math.max(-m, Math.min(m, x));
// small height changes under the tyres: worn asphalt, or lumpy ground beside the road
const bump = (x, z, road) =>
  road
    ? 0.0035 * Math.sin(x * 2.1 + z * 1.3) +
      0.003 * Math.sin(z * 3.7 - x) +
      0.009 * Math.max(0, Math.sin(x * 0.11 + z * 0.23) * Math.sin(z * 0.61) - 0.8) * 5
    : 0.02 * Math.sin(x * 3.1) * Math.cos(z * 2.7) + 0.013 * Math.sin(z * 1.7 + x * 0.9);
export class Player {
  constructor(spec, model, world) {
    Object.assign(this, {
      spec,
      model,
      world,
      x: 0,
      z: 0,
      h: 0,
      v: 0,
      slip: 0,
      steer: 0,
      roll: 0,
      pitch: 0,
      throttle: 0,
      bumps: 0,
      hitCool: 0,
      impact: 0,
      road: true,
      spin: 0,
      side: 1,
      now: 0,
    });
    this.calm();
  }
  calm() {
    Object.assign(this, {
      phi: 0,
      lr: 0,
      beta: 0,
      br: 0,
      gz: 0,
      bk: 0,
      yf: 0,
      yr: 0,
      hf: 0,
      hr: 0,
      vf: 0,
      vr: 0,
      ax: 0,
      cut: 0,
      gear: 0,
      heave: 0,
      skid: 0,
      bars: 0,
      wh: 0,
      wv: 0,
      whT: 0,
      whD: 0,
      whTop: 0,
    });
  }
  place(x, z, h) {
    Object.assign(this, { x, z, h, v: 0, hitCool: 0, slip: 0, steer: 0, roll: 0, pitch: 0 });
    this.calm();
    this.sync(0);
  }
  step(dt, inp, traffic) {
    const s = this.spec;
    if (s.lean) return this.ride(dt, inp, traffic);
    this.hitCool -= dt;
    this.impact *= Math.exp(-6 * dt);
    this.road = onRoad(this.x, this.z);
    if (!inp.brake) this.latch = false;
    else if (this.v > 0.3) this.latch = true;
    const top = this.road ? s.top : s.top * 0.45,
      fwd = inp.gas,
      back = inp.brake;
    let a = 0;
    if (fwd > 0)
      a +=
        this.v < 0
          ? s.brake * fwd
          : s.acc * fwd * Math.max(0, 1 - (this.v / top) ** 2) * (1 + 0.5 * Math.exp(-this.v / 6));
    if (back > 0) a -= this.v > 0.3 ? s.brake * back : !this.latch && this.v > -4.5 ? s.acc * 0.8 * back : 0;
    if (inp.hand) a -= Math.sign(this.v) * Math.min(6, Math.abs(this.v) / dt);
    a -=
      this.v * (this.road ? 0.035 : 0.22) +
      Math.sign(this.v) * Math.min(0.35, (Math.abs(this.v) / dt) * 0.5) * (fwd || (back && !this.latch) ? 0 : 1);
    if (this.v > top) a -= (this.v - top) * 1.4;
    this.v += a * dt;
    this.throttle = fwd;
    this.braking = (back > 0 && this.v > 0.3) || inp.hand;
    const av = Math.abs(this.v),
      max = Math.min(s.turn, Math.atan((s.wb * s.grip) / Math.max(av * av, 0.1))),
      tgt = inp.steer * max;
    this.steer += (tgt - this.steer) * Math.min(1, dt * (inp.steer ? 6.5 : 9));
    const yaw = (this.v * Math.tan(this.steer)) / s.wb;
    this.h += yaw * dt * (inp.hand && av > 5 ? 1.45 : 1);
    this.slip += ((inp.hand && av > 5 ? -yaw * av * 0.1 : 0) - this.slip) * Math.min(1, dt * 4);
    const sh = Math.sin(this.h),
      ch = Math.cos(this.h);
    this.x += (sh * this.v + ch * this.slip) * dt;
    this.z += (ch * this.v - sh * this.slip) * dt;
    // body motion
    const lat = this.v * yaw;
    const tr = s.lean ? -Math.atan(lat / 9.8) * 0.95 : (lat * s.roll) / 5;
    this.roll += (tr - this.roll) * Math.min(1, dt * 7);
    this.pitch += (-a * (s.lean ? 0.008 : 0.0055) - this.pitch) * Math.min(1, dt * 7);
    this.collide(traffic);
    this.sync(dt);
  }
  // Two-wheeler: turning comes from leaning. The bars flick the other way to start a lean, the lean has weight and settles,
  // grip is shared between braking and cornering, and each end sits on its own spring.
  ride(dt, inp, traffic) {
    const s = this.spec,
      G = 9.8;
    this.now += dt;
    this.hitCool -= dt;
    this.impact *= Math.exp(-6 * dt);
    this.road = onRoad(this.x, this.z);
    const road = this.road,
      ease = (a, b, up, dn) => {
        a += (b - a) * Math.min(1, dt * (b > a ? up : dn));
        return Math.abs(a - b) < 0.01 ? b : a;
      };
    this.gz = ease(this.gz, inp.gas, 6, 13);
    this.bk = ease(this.bk, inp.brake, 9, 14);
    if (!inp.brake) this.latch = false;
    else if (this.v > 0.3) this.latch = true;
    const fwd = this.gz,
      back = this.bk,
      top = road ? s.top : s.top * 0.45,
      hold = inp.hand;
    let a = 0,
      br = 0;
    if (s.id === 'cub') {
      const g = Math.min(3, Math.floor((Math.max(0, this.v) / s.top) * 4));
      if (g > this.gear && fwd > 0.2) this.cut = 0.17;
      this.gear = g;
      this.cut -= dt;
    } // foot-shift gearbox
    if (fwd > 0)
      a +=
        this.v < 0
          ? s.brake * fwd
          : s.acc *
            fwd *
            Math.max(0, 1 - (this.v / top) ** 2) *
            (1 + 0.5 * Math.exp(-this.v / 6)) *
            (this.cut > 0 ? 0.12 : 1);
    if (back > 0) {
      if (this.v > 0.3) a -= br = s.brake * back * (road ? 1 : 0.62);
      else if (inp.brake && !this.latch && this.v > -1.7) a -= 1.6 * back;
    }
    if (hold) a -= Math.sign(this.v) * Math.min(5.2, Math.abs(this.v) / dt);
    const lat = this.v * (this.yaw || 0);
    a -=
      this.v * (road ? 0.035 : 0.2) +
      Math.sign(this.v) *
        Math.min(0.35 + (fwd < 0.05 && this.v > 2 ? 0.55 : 0), (Math.abs(this.v) / dt) * 0.5) *
        (fwd || (back && !this.latch) ? 0 : 1) +
      Math.sign(this.v) * Math.abs(lat) * 0.035;
    if (this.v > top) a -= (this.v - top) * 1.4;
    const v0 = this.v;
    this.v += a * dt;
    this.throttle = fwd;
    this.braking = (back > 0 && this.v > 0.3) || hold;
    this.ax += ((this.v - v0) / dt - this.ax) * Math.min(1, dt * 14);
    // wheelie: pull with the throttle open and the front climbs; let go of the pull and it floats down, brake and it drops, hold too long and it flips
    const up = this.wh > 0;
    if (!up && inp.lift && fwd > 0.35 && this.v > 2.5 && this.v < s.top * 0.8 && Math.abs(this.phi) < 0.3 && !hold) {
      this.wh = 0.001;
      this.wv = 1.1;
      this.whT = this.whD = this.whTop = 0;
    }
    if (this.wh > 0) {
      const climb =
        back > 0.1 || hold
          ? -2.8
          : this.v < 1.5
            ? -2
            : fwd < 0.3
              ? -1.05
              : inp.lift
                ? this.wh < 0.42
                  ? 1.5
                  : 0.36
                : -0.2;
      this.wv += (climb - this.wv) * Math.min(1, dt * 7);
      this.wh += this.wv * dt;
      this.whT += dt;
      this.whD += this.v * dt;
      this.whTop = Math.max(this.whTop, this.wh);
      if (this.wh > 1.12) {
        this.hitCool = 1.8;
        this.bumps++;
        this.hitV = this.v;
        this.hitH = this.h;
        this.impact = 0.5;
        this.loop = true;
        this.onHit?.(0.5, this.x - Math.sin(this.h) * 0.7, this.z - Math.cos(this.h) * 0.7);
        this.loop = false;
        this.v *= 0.55;
        this.wv = -1;
        this.wh = 1;
      } else if (this.wh <= 0) {
        const hard = Math.min(1, -this.wv / 2.8);
        this.wh = 0;
        this.vf -= 0.25 + hard * 0.5;
        this.onLand?.(this.whT, this.whD, this.whTop, hard);
        this.wv = 0;
      }
    }
    // how hard it may corner right now, and the lean that needs
    const lifted = sm(this.wh, 0, 0.25),
      av = Math.abs(this.v),
      used = Math.min(0.86, br / (s.brake * 1.12)),
      grip = s.grip * (road ? 1 : 0.58) * Math.sqrt(1 - used * used) * (1 - 0.6 * lifted),
      want = inp.steer * Math.min(s.turn, Math.atan((s.wb * grip) / Math.max(av * av, 0.1))),
      k = sm(av, 1.6, 5);
    if (inp.steer) this.side = Math.sign(inp.steer);
    const still = sm(1.3 - av, 0, 1) * (fwd > 0.3 ? 0 : 1),
      sway =
        Math.exp(-((av - 1.6) ** 2) / 1.2) * Math.sin(this.now * 4.7) * 0.022 +
        (road ? 0 : k * 0.03 * Math.sin(this.now * 7.3) * Math.sin(this.now * 3.1));
    const phiT = Math.atan((av * av * Math.tan(want)) / (s.wb * G)) + still * this.side * 0.065 + sway,
      w = (inp.steer ? 6.3 : 7) * s.agile * (1 - 0.011 * Math.max(0, av - 12));
    this.lr += (w * w * (phiT - this.phi) - 2 * 0.84 * w * this.lr) * dt;
    this.phi = lim(this.phi + this.lr * dt, 0.82);
    this.low = (this.low || 0) + (want - (this.low || 0)) * Math.min(1, dt * 7);
    const lean = lim(Math.atan((s.wb * G * Math.tan(this.phi)) / Math.max(av * av, 1)), s.turn);
    this.steer = this.low + (lean - this.low) * k;
    // rear wheel locked: the back steps out, then snaps into line when it grips again
    const slide = hold && av > 3.5 ? 1 : back > 0.8 && !road && av > 4 ? 0.5 : 0;
    this.skid += (slide - this.skid) * Math.min(1, dt * 9);
    const yaw = (this.yaw = (this.v * Math.tan(this.steer)) / s.wb),
      bT = slide * lim(((yaw * av) / s.grip) * 0.4 + Math.sin(this.now * 5) * 0.035, 0.5);
    this.br += (90 * (bT - this.beta) - 9.5 * this.br) * dt;
    this.beta += this.br * dt;
    this.h += yaw * dt * (1 + 0.3 * this.skid);
    this.slip += (-yaw * av * 0.12 * slide - this.slip) * Math.min(1, dt * 4);
    const sh = Math.sin(this.h),
      ch = Math.cos(this.h);
    this.x += (sh * this.v + ch * this.slip) * dt;
    this.z += (ch * this.v - sh * this.slip) * dt;
    this.roll = -this.phi;
    // suspension: load moves forward when braking, back when pulling away, and corners press both ends down
    const hw = s.wb / 2,
      load = lim(this.ax, 9),
      press = (1 / Math.cos(this.phi) - 1) * 0.05;
    this.hf = bump(this.x + sh * hw, this.z + ch * hw, road) * Math.min(1, av / 3);
    this.hr = bump(this.x - sh * hw, this.z - ch * hw, road) * Math.min(1, av / 3);
    const end = (y, vy, h, off) => vy + (210 * (h + off - y) - 11.5 * vy) * dt;
    this.vf = end(this.yf, this.vf, this.hf, load * 0.0062 - press);
    this.vr = end(this.yr, this.vr, this.hr, -load * 0.0045 - press);
    this.yf = lim(this.yf + this.vf * dt, 0.07);
    this.yr = lim(this.yr + this.vr * dt, 0.06);
    this.heave = (this.vf + this.vr) * 0.06;
    this.pitch = (this.yr - this.yf) / s.wb;
    this.bars = lim(this.steer * (0.8 + 0.7 * k) - this.lr * 0.075 * k - this.beta * 0.9 + sway * 2 * (1 - k), 0.52);
    if (lifted) this.bars *= 1 - 0.5 * lifted;
    this.collide(traffic);
    this.sync(dt);
  }
  collide(traffic) {
    const { w, l } = this.model.size,
      r = this.spec.lean ? 0.27 : w / 2 - 0.04,
      n = l > 2.4 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const o = (i / (n - 1) - 0.5) * (l - 2 * r);
      const sh = Math.sin(this.h),
        ch = Math.cos(this.h),
        px = this.x + sh * o,
        pz = this.z + ch * o,
        a = this.world.near(px, pz);
      if (a)
        for (const c of a) {
          const k = push(c, this.x + sh * o, this.z + ch * o, r);
          if (k) this.bounce(k, o);
        }
      if (this.extra)
        for (const c of this.extra) {
          const k = push(c, this.x + sh * o, this.z + ch * o, r);
          if (k) this.bounce(k, o);
        }
      for (const t of traffic) {
        if (t.ghost > 0 || t.hide || Math.abs(t.x - px) + Math.abs(t.z - pz) > 10) continue;
        const [hw, z0, z1] = t.box || [t.r, -t.len / 2, t.len / 2],
          c = (z0 + z1) / 2,
          ts = Math.sin(t.h),
          tc = Math.cos(t.h); // the body itself, mirrors left out
        BOX.x = t.x + ts * c;
        BOX.z = t.z + tc * c;
        BOX.hw = hw;
        BOX.hd = (z1 - z0) / 2;
        BOX.rot = t.h;
        const k = push(BOX, this.x + sh * o, this.z + ch * o, r);
        if (k) {
          this.bounce(k, o, ts * t.v, tc * t.v);
          t.v = 0;
          t.touch = (t.touch || 0) + 0.017;
          if (t.touch > 2.2) {
            t.ghost = 4;
            t.touch = 0;
          }
        }
      }
    }
  }
  // k: contact normal and depth; o: contact point along the vehicle; wall speed (tx,tz) for moving objects
  bounce(k, o, tx = 0, tz = 0) {
    this.x += k.x * k.d;
    this.z += k.z * k.d;
    const sh = Math.sin(this.h),
      ch = Math.cos(this.h),
      vn = (sh * k.x + ch * k.z) * this.v,
      rel = vn - (tx * k.x + tz * k.z);
    if (vn >= 0 || rel >= 0) return;
    const f = Math.abs(vn / (this.v || 1)),
      side = Math.sign(o || 1) * Math.sign(ch * k.x - sh * k.z);
    if (-rel > 3 && vn < -1.2 && this.hitCool <= 0) {
      // a real crash: thrown back, spun a little, counted once
      this.hitCool = 1.8;
      this.bumps++;
      this.hitV = this.v;
      this.hitH = this.h;
      this.impact = Math.min(1, -rel / 12);
      this.v = f > 0.55 ? -Math.sign(this.v) * Math.min(4.5, -rel * 0.3) : this.v * (1 - f);
      this.h += side * 0.1 * this.impact;
      if (this.spec.lean) {
        this.lr += side * 2.4 * this.impact;
        this.vf -= 0.5 * this.impact;
      }
      this.onHit?.(this.impact, this.x - k.x * 0.6, this.z - k.z * 0.6);
      return;
    }
    this.h += side * Math.min(0.05, (0.05 * Math.abs(this.v)) / 5);
    this.v *= Math.max(0, 1 - f * f * 1.25);
  }
  sync(dt) {
    const m = this.model,
      g = m.group,
      b = this.spec.lean,
      E = L.elev(this.x, this.z),
      E1 = E || this.elev ? L.elev(this.x + Math.sin(this.h), this.z + Math.cos(this.h)) : 0;
    this.elev = E;
    this.grade = Math.atan(E1 - E);
    g.position.set(
      this.x,
      E +
        0.02 +
        (b
          ? (this.yf + this.yr) / 2
          : this.road
            ? 0
            : Math.abs(Math.sin(this.x * 3.1) * Math.cos(this.z * 2.7)) * 0.03 * Math.min(1, Math.abs(this.v) / 4)),
      this.z,
    );
    g.rotation.set(this.pitch - this.grade - (this.wh || 0), this.h + this.beta, this.roll, 'YXZ');
    if (this.wh > 0) {
      const w = m.wheels[1],
        r = w.radius,
        l = -w.node.position.z,
        S = Math.sin(this.wh),
        C = Math.cos(this.wh),
        f = r * S - l + l * C;
      g.position.x += Math.sin(this.h) * f;
      g.position.z += Math.cos(this.h) * f;
      g.position.y += r - r * C + l * S;
    }
    m.wheels.forEach((w, i) => {
      if (!(b && i && this.skid > 0.5)) {
        if (b && !i && this.wh > 0.02) w.spin = (w.spin ?? this.v) * Math.exp(-0.5 * dt);
        else w.spin = this.v;
        w.node.rotation.x += (w.spin * dt) / w.radius;
      }
      if (b) {
        w.y0 ??= w.node.position.y;
        w.node.position.y = w.y0 + (i ? this.hr - this.yr : this.wh > 0.02 ? -0.035 : this.hf - this.yf);
      }
    });
    for (const n of m.steerNodes) n.rotation.y = b ? this.bars : this.steer;
    if (m.tail) m.tail.emissiveIntensity = this.braking ? 3.2 : 0.5;
  }
}

export class Traffic {
  // simple car following in three lanes each way
  constructor(scene, makers, count) {
    this.all = [];
    this.list = this.all;
    const R = L.rng(11);
    if (Array.isArray(makers)) {
      const T = makers.reduce((a, f) => a + f.weight, 0);
      for (let i = 0; i < count; i++) {
        let u = ((i * 0.618034 + 0.13) % 1) * T,
          f = makers[0];
        for (const q of makers) {
          if (u < q.weight) {
            f = q;
            break;
          }
          u -= q.weight;
        }
        const g = f.make(i),
          n =
            f.kind === 'bike'
              ? [-0.5, 0.5]
              : f.len > 6
                ? [-f.len / 2 + f.r, -f.len / 5, f.len / 5, f.len / 2 - f.r]
                : [-f.len / 2 + f.r, 0, f.len / 2 - f.r],
          want = f.speed[0] + R() * (f.speed[1] - f.speed[0]);
        scene.add(g);
        this.all.push({
          g,
          box: f.box,
          len: f.len,
          r: f.r,
          probe: n,
          path: i % 2 ? sb : nb,
          off: 0,
          kind: f.kind,
          want,
          v: want,
          s: 0,
          x: 0,
          z: 0,
          h: 0,
          ghost: 0,
          touch: 0,
          R,
        });
      }
      return;
    }
    for (let i = 0; i < count; i++) {
      const k = i % 10,
        kind = k < 5 ? 'bike' : k < 8 ? 'hatch' : 'tuktuk',
        g = makers[kind](i),
        len = kind === 'bike' ? 1.9 : kind === 'hatch' ? 4.4 : 3.1,
        r = kind === 'bike' ? 0.4 : 0.85;
      const t = {
        g,
        len,
        r,
        probe: kind === 'bike' ? [-0.5, 0.5] : [-len / 2 + r, 0, len / 2 - r],
        path: i % 2 ? sb : nb,
        kind,
        off: kind === 'bike' ? 3.2 + R() * 1 : [3.1, 0, 0, -3.1][(R() * 4) | 0],
        want: kind === 'hatch' ? 13 + R() * 6 : kind === 'bike' ? 10 + R() * 5 : 9 + R() * 3,
        v: 10,
        s: 0,
        x: 0,
        z: 0,
        h: 0,
        ghost: 0,
        touch: 0,
        R,
      };
      t.s = R() * t.path.length;
      scene.add(g);
      this.list.push(t);
    }
  }
  size(n) {
    this.list = this.all.slice(0, n);
    this.all.forEach((t, i) => (t.g.visible = i < n));
  }
  // roads close enough to the player to carry traffic
  local(px, pz) {
    const o = [];
    for (const p of [nb, sb, we, ew]) {
      const n = p.nearest(px, pz);
      if (n.d < 330) o.push([p, n.s]);
    }
    return o.length
      ? o
      : [
          [nb, nb.nearest(px, pz).s],
          [sb, sb.nearest(px, pz).s],
        ];
  }
  put(t, p) {
    t.path = p;
    if (this.pass && p === nb) {
      t.off = -3.2;
      return;
    }
    if (p === we || p === ew) t.off = t.kind === 'bike' ? 2.6 + t.R() * 0.9 : t.R() < 0.5 ? 2 : -2.1;
    else t.off = t.kind === 'bike' ? 3.2 + t.R() : [3.1, 0, 0, -3.1][(t.R() * 4) | 0];
  }
  free(t, r) {
    return (
      t.s > 1 &&
      t.s < t.path.length - 6 &&
      !this.list.some(
        o => o !== t && !o.hide && o.path === t.path && Math.abs(o.s - t.s) < r && Math.abs(o.off - t.off) < 1.8,
      )
    );
  }
  reset(px, pz) {
    const W = this.local(px, pz);
    this.list.forEach((t, i) => {
      const [p, c] = W[i % W.length];
      t.hide = 0;
      this.put(t, p);
      for (let k = 0; k < 24; k++) {
        t.s = c + (t.R() - 0.38) * 470;
        if (Math.abs(t.s - c) > 35 && this.free(t, 12)) break;
      }
      if (t.s < 2 || t.s > p.length - 8 || !this.free(t, 9)) {
        t.hide = 1;
        t.x = 1e6;
        t.g.visible = false;
        t.s = 5;
        return;
      }
      t.v = t.want;
      t.h = p.at(t.s).heading;
    });
  }
  step(dt, p, signals) {
    const near = new Map();
    for (const q of [nb, sb, we, ew]) {
      const n = q.nearest(p.x, p.z),
        d = q.at(n.s);
      n.sg = Math.sin(p.h) * d.dx + Math.cos(p.h) * d.dz >= 0 ? 1 : -1;
      near.set(q, n);
    }
    let W;
    for (const t of this.list) {
      const me = near.get(t.path);
      if (t.hide && me) t.ghost = 0.3;
      let gap = 1e3,
        lead = t.want;
      const look = (s, off, v, len) => {
        const d = s - t.s - (len + t.len) / 2;
        if (s > t.s && d < gap && Math.abs(off - t.off) < 1.9) {
          gap = d;
          lead = v;
        }
      };
      for (const o of this.list) if (o !== t && !o.hide && o.path === t.path) look(o.s, o.off, o.v, o.len);
      if (me.d < 6.5 && !this.pass) {
        const q = t.path.at(me.s),
          along = (Math.sin(p.h) * q.dx + Math.cos(p.h) * q.dz) * p.v;
        look(me.s, me.d * me.side, Math.max(0, along), p.model.size.l + 1);
      }
      const red = signals?.stopFor(t.path, t.s + t.len / 2, t.v);
      if (red != null) look(red + (0.5 + t.len) / 2, t.off, 0, 0.5);
      t.ghost -= dt;
      t.touch = Math.max(0, (t.touch || 0) - dt * 0.3);
      const want = t.want,
        safe = Math.max(0, gap - 2.5) / 1.3,
        tv = gap < 40 ? Math.min(want, safe, Math.max(0, lead * 0.6 + safe * 0.4)) : want;
      t.v += Math.max(-8, Math.min(2.4, tv - t.v)) * dt * (tv < t.v ? 1.6 : 1);
      if (t.v < 0) t.v = 0;
      t.s += t.v * dt;
      const c = me.s,
        ah = (t.s - c) * me.sg,
        dp = Math.hypot(t.x - p.x, t.z - p.z);
      if (!t.hide && t.s > t.path.length - 3 && (t.path === sb || t.path === we)) {
        const e = t.path.at(t.path.length, t.off);
        t.path = nb;
        t.s = nb.nearest(e.x, e.z).s;
        t.off = t.kind === 'bike' ? 3.4 : 0;
      } else if (t.hide || me.d > 340 || ah > 300 || ah < -210 || t.s > t.path.length - 3) {
        // move it out of sight, then let it in again far from the player
        if (!t.hide && dp < 130 && (t.x - p.x) * Math.sin(p.h) + (t.z - p.z) * Math.cos(p.h) > -10) {
          t.v = 0;
          t.s = Math.min(t.s, t.path.length - 3);
        } else {
          W ??= this.local(p.x, p.z);
          const [np, nc] = W[(t.R() * W.length) | 0],
            sg = near.get(np).sg;
          this.put(t, np);
          t.s = nc + sg * (t.R() < 0.6 ? 215 + t.R() * 80 : -140 - t.R() * 60);
          const ok = t.s > 2 && t.s < np.length - 6,
            e = ok && np.at(t.s, t.off);
          if (ok && Math.hypot(e.x - p.x, e.z - p.z) > 130 && this.free(t, 11)) {
            t.v = t.want * 0.8;
            t.hide = 0;
            t.h = e.heading;
          } else {
            t.hide = 1;
            t.x = 1e6;
            t.g.visible = false;
            continue;
          }
        }
      }
      const q = t.path.at(t.s, t.off);
      t.x = q.x;
      t.z = q.z;
      let dh = q.heading - t.h;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const h0 = t.h;
      t.h += Math.abs(dh) > 1.2 ? dh : dh * Math.min(1, dt * 4);
      if (t.kind === 'bike')
        t.tip =
          (t.tip || 0) +
          (Math.abs(dh) > 1.2 || !dt ? 0 : -Math.atan(lim((t.v * (t.h - h0)) / dt / 9.8, 0.7)) - (t.tip || 0)) *
            Math.min(1, dt * 5);
      const e = L.elev(q.x, q.z);
      t.g.position.set(q.x, 0.02 + e, q.z);
      t.g.rotation.set(e ? -Math.atan(L.elev(q.x + q.dx, q.z + q.dz) - e) : 0, t.h, t.tip || 0, 'YXZ');
      const far = Math.hypot(q.x - p.x, q.z - p.z);
      t.g.visible = far < 330;
      const cs = far < 85;
      if (cs !== t.cs) {
        t.cs = cs;
        t.ms ??= (() => {
          const m = [];
          t.g.traverse(o => o.isMesh && m.push(o));
          return m;
        })();
        for (const m of t.ms) m.castShadow = cs && !m.material.transparent;
      }
    }
  }
}

export class Sound {
  // all synthesised
  start(spec) {
    try {
      this.ac ??= new (window.AudioContext || window.webkitAudioContext)();
      this.ac.resume();
    } catch {
      return;
    }
    const a = this.ac;
    if (!this.master) {
      this.master = a.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(a.destination);
      const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate),
        d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b;
      const n = a.createBufferSource();
      n.buffer = b;
      n.loop = true;
      this.wf = a.createBiquadFilter();
      this.wf.type = 'bandpass';
      this.wf.frequency.value = 400;
      this.wind = a.createGain();
      this.wind.gain.value = 0;
      this.sq = a.createGain();
      this.sq.gain.value = 0;
      const sf = a.createBiquadFilter();
      sf.type = 'bandpass';
      sf.frequency.value = 1150;
      sf.Q.value = 7;
      n.connect(sf).connect(this.sq).connect(this.master);
      n.connect(this.wf).connect(this.wind).connect(this.master);
      n.start();
    }
    this.osc?.forEach(o => o.stop());
    this.spec = spec;
    const f = (this.f = a.createBiquadFilter());
    f.type = 'lowpass';
    f.frequency.value = 500;
    f.Q.value = 2;
    this.eg = a.createGain();
    this.eg.gain.value = 0;
    f.connect(this.eg).connect(this.master);
    this.osc = [
      [1, 1],
      [2.01, 0.45],
      [0.5, 0.6],
    ].map(([k, g]) => {
      const o = a.createOscillator(),
        q = a.createGain();
      o.type = spec.engine[1];
      o.k = k;
      q.gain.value = g;
      o.connect(q).connect(f);
      o.start();
      return o;
    });
  }
  update(p, on) {
    if (!this.eg) return;
    const t = this.ac.currentTime,
      v = Math.abs(p.v),
      g = 4,
      r = (v / this.spec.top) * g,
      gear = Math.min(g - 1, Math.floor(r)),
      rev =
        this.spec.id === 'cub'
          ? 0.25 + (r - gear) * 0.75
          : 0.2 + Math.min(1, (v / this.spec.top) * 0.8 + p.throttle * 0.25);
    const f = this.spec.engine[0] * (1 + rev * 2.4);
    for (const o of this.osc) o.frequency.setTargetAtTime(f * o.k, t, 0.06);
    this.f.frequency.setTargetAtTime(260 + rev * 900 + p.throttle * 500, t, 0.08);
    this.eg.gain.setTargetAtTime(on ? this.spec.engine[2] * (0.18 + p.throttle * 0.2 + rev * 0.1) : 0, t, 0.1);
    this.wind.gain.setTargetAtTime(
      on ? Math.min(0.35, (v * v) / 2600) + (p.road ? 0 : Math.min(0.3, v * 0.03)) : 0,
      t,
      0.1,
    );
    this.wf.frequency.setTargetAtTime(p.road ? 500 + v * 20 : 180, t, 0.1);
  }
  screech(k) {
    if (this.sq) this.sq.gain.setTargetAtTime(k, this.ac.currentTime, 0.05);
  }
  horn(on) {
    if (!this.master) return;
    if (on && !this.h) {
      this.h = [this.spec.lean ? 520 : 410, this.spec.lean ? 655 : 515].map(f => {
        const o = this.ac.createOscillator(),
          g = this.ac.createGain();
        o.type = 'square';
        o.frequency.value = f;
        g.gain.value = 0.07;
        o.connect(g).connect(this.master);
        o.start();
        return o;
      });
    } else if (!on && this.h) {
      this.h.forEach(o => o.stop());
      this.h = null;
    }
  }
  thud(k) {
    if (!this.master) return;
    const a = this.ac,
      n = a.createBufferSource(),
      f = a.createBiquadFilter(),
      g = a.createGain();
    n.buffer = this.noise;
    f.type = 'lowpass';
    f.frequency.value = 320;
    g.gain.setValueAtTime(0.4 + k, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.35);
    n.connect(f).connect(g).connect(this.master);
    n.start();
    n.stop(a.currentTime + 0.4);
  }
  pop(k, d) {
    if (!this.master || d > 60) return;
    const a = this.ac,
      t = a.currentTime,
      o = a.createOscillator(),
      g = a.createGain(),
      v = Math.min(0.5, (k * 3.2) / (d + 5));
    o.type = 'sine';
    o.frequency.setValueAtTime(k > 1 ? 420 : 250, t);
    o.frequency.exponentialRampToValueAtTime(k > 1 ? 150 : 110, t + 0.11);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (k > 1 ? 0.24 : 0.13));
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.26);
  } // hand or head on a volleyball
  siren(on) {
    if (!this.master) return;
    if (on && !this.sr) {
      const a = this.ac,
        o = a.createOscillator(),
        l = a.createOscillator(),
        d = a.createGain(),
        g = (this.sg = a.createGain());
      o.type = 'triangle';
      o.frequency.value = 860;
      l.frequency.value = 0.7;
      d.gain.value = 260;
      g.gain.value = 0;
      l.connect(d).connect(o.frequency);
      o.connect(g).connect(this.master);
      o.start();
      l.start();
      this.sr = [o, l];
    } else if (!on && this.sr) {
      this.sr.forEach(o => o.stop());
      this.sr = null;
    }
  }
  sirenAt(d) {
    if (this.sr) this.sg.gain.setTargetAtTime(Math.min(0.16, 2.4 / (d + 12)), this.ac.currentTime, 0.1);
  }
  whoosh(k = 1) {
    if (!this.master) return;
    const a = this.ac,
      t = a.currentTime,
      n = a.createBufferSource(),
      f = a.createBiquadFilter(),
      g = a.createGain();
    n.buffer = this.noise;
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(1500, t);
    f.frequency.exponentialRampToValueAtTime(320, t + 0.4);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.5);
    const o = a.createOscillator(),
      q = a.createGain();
    o.type = 'triangle';
    o.frequency.value = 660 * 1.122 ** Math.min(7, 2 * (k - 1));
    q.gain.setValueAtTime(0.22, t + 0.05);
    q.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(q).connect(this.master);
    o.start(t + 0.05);
    o.stop(t + 0.45);
  }
  chime() {
    if (!this.master) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      const a = this.ac,
        o = a.createOscillator(),
        g = a.createGain(),
        t = a.currentTime + i * 0.13;
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.8);
    });
  }
  mute(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
}
