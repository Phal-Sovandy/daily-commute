// Working traffic signals, and police who may or may not notice speeding and red lights.
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { roads } from './drive.js';
import { mat, box, sign, bake, texture } from '../core/kit.js';

const { nb, sb } = roads,
  CYCLE = [
    ['green', 17],
    ['yellow', 2.6],
    ['red', 11],
  ],
  TOTAL = CYCLE.reduce((a, c) => a + c[1], 0);
export class Signals {
  constructor(scene, lamps) {
    this.t = 0;
    this.junctions = L.JUNCTIONS.map(([e, n], i) => ({
      off: [9, 21, 4, 15][i],
      state: 'green',
      x: e,
      z: -n,
      lines: [nb, sb].map(p => ({ path: p, s: p.nearest(e, -n).s - 15.2 })),
    }));
    this.lines = this.junctions.flatMap(j => j.lines.map(l => ({ ...l, j }))); // stop lines
    this.all = lamps;
    this.lamps = lamps.map(l => ({
      ...l,
      j: this.junctions.reduce((a, b) => (Math.hypot(a.x - l.x, a.z - l.z) < Math.hypot(b.x - l.x, b.z - l.z) ? a : b)),
    }));
    this.mesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(0.135, 16),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      lamps.length,
    );
    const M = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      one = new THREE.Vector3(1, 1, 1);
    this.lamps.forEach((l, i) => {
      this.mesh.setMatrixAt(i, M.compose(new THREE.Vector3(l.x, l.y, l.z), q.setFromAxisAngle(up, l.rot), one));
      this.mesh.setColorAt(i, new THREE.Color(0));
    });
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.paint();
  }
  paint() {
    const on = { red: [0, 6, 0.25, 0.12], yellow: [1, 5, 2.6, 0.2], green: [2, 0.25, 5, 1.6] },
      off = [
        [0.05, 0.008, 0.006],
        [0.05, 0.03, 0.004],
        [0.006, 0.04, 0.015],
      ],
      c = new THREE.Color();
    this.lamps.forEach((l, i) => {
      const [k, ...rgb] = on[l.j.state];
      c.setRGB(...(k === l.i ? rgb : off[l.i]));
      this.mesh.setColorAt(i, c);
    });
    this.mesh.instanceColor.needsUpdate = true;
  }
  step(dt) {
    this.t += dt;
    let ch = false;
    for (const j of this.junctions) {
      let u = (this.t + j.off) % TOTAL,
        s;
      for (const [n, d] of CYCLE) {
        if (u < d) {
          s = n;
          break;
        }
        u -= d;
      }
      if (s !== j.state) {
        j.state = s;
        ch = true;
      }
    }
    if (ch) this.paint();
  }
  // distance along `path` of the next stop line that must be respected
  stopFor(path, s, v) {
    let b = null;
    for (const l of this.lines)
      if (
        l.path === path &&
        l.s > s - 0.5 &&
        l.s - s < 90 &&
        (l.j.state === 'red' || (l.j.state === 'yellow' && l.s - s > v * 1.6))
      )
        if (b === null || l.s < b) b = l.s;
    return b;
  }
}

export const LIMIT = { highway: 60, lane: 40, campus: 20 }; // game rules
export function limitAt(x, z) {
  return nb.nearest(x, z).d < 9 ||
    sb.nearest(x, z).d < 9 ||
    ((roads.we.nearest(x, z).d < 9 || roads.ew.nearest(x, z).d < 9) &&
      Math.hypot(x - L.RING_W.at[0], z + L.RING_W.at[1]) > 50)
    ? LIMIT.highway
    : L.inPoly(x, z, L.WALL[0])
      ? LIMIT.campus
      : LIMIT.lane;
}

const CHANCE = {
  random: { posts: [0, 4], speed: 0.55, red: 0.6, patrol: 0.16 },
  strict: { posts: [4, 5], speed: 0.95, red: 1, patrol: 0.5 },
};
export class Police {
  constructor(scene, makers, signals) {
    this.signals = signals;
    this.mode = 'random';
    this.posts = [];
    this.fines = [];
    this.beaconMats = [new THREE.MeshBasicMaterial({ color: 0x0 }), new THREE.MeshBasicMaterial({ color: 0x0 })];
    const unit = rider => {
      const g = new THREE.Group(),
        m = makers.makeSport({ color: 0xf1f3f5 });
      m.group.add(makers.makeRider({ ...m.rider, shirt: 0x9fb7c9 }));
      g.add(m.group);
      this.lights(g, [0, 0.98, -0.82]);
      const s = sign([{ text: 'ប៉ូលីស POLICE', size: 0.72, y: 0.52, color: '#12306e' }], {
        w: 0.52,
        h: 0.13,
        bg: '#f4f6f8',
        px: 400,
      });
      s.position.set(0, 0.86, -0.99);
      s.rotation.y = Math.PI;
      g.add(s);
      g.traverse(o => o.isMesh && (o.castShadow = true));
      g.model = m;
      scene.add(g);
      g.visible = false;
      return g;
    };
    this.chaser = unit();
    this.stands = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(),
        u = makers.makeBikeLow(0xf1f3f5, 0x8fa9bd);
      u.rotation.y = -0.5;
      g.add(u);
      this.lights(g, [0, 1.06, -0.75]);
      const st = new THREE.Group(),
        or = mat(0xe2571e, { roughness: 0.6 }),
        wh = mat(0xf2f2ee),
        dk = mat(0x23262a);
      for (const z of [2.2, 3.8, 5.4]) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 14), or),
          r = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.125, 0.13, 14), wh);
        c.position.set(-1.5, 0.34, z);
        r.position.set(-1.5, 0.36, z);
        st.add(c, r, box(0.4, 0.04, 0.4, dk, -1.5, 0, z));
      }
      for (const x of [-0.35, 0.35]) st.add(box(0.04, 1.35, 0.04, dk, x + 1, 0, 1.4));
      g.add(bake(st));
      const b = sign(
        [
          { text: 'ប៉ូលីសចរាចរណ៍', size: 0.4, y: 0.32, color: '#fff' },
          { text: 'TRAFFIC POLICE', size: 0.26, y: 0.72, color: '#fff' },
        ],
        { w: 1.05, h: 0.55, bg: '#1b3f8f', px: 300 },
      );
      b.position.set(1, 1.1, 1.44);
      b.material.side = THREE.DoubleSide;
      g.add(b);
      g.traverse(o => o.isMesh && (o.castShadow = true));
      g.visible = false;
      scene.add(g);
      this.stands.push(g);
    }
    this.trail = [];
  }
  lights(g, [x, y, z]) {
    this.beaconMats.forEach((m, i) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.09, 10), m);
      b.position.set(x + (i ? 0.1 : -0.1), y, z);
      b.userData.keep = true;
      g.add(b);
    });
  }
  reset(mode, player = { x: 0, z: 0 }) {
    this.mode = mode;
    this.fines = [];
    this.chase = null;
    this.chaser.visible = false;
    this.trail.length = 0;
    this.notices = 0;
    this.cool = 6;
    this.passed = new Map();
    this.posts = [];
    this.stands.forEach(s => (s.visible = false));
    const C = CHANCE[mode];
    if (!C) return;
    const n = C.posts[0] + Math.floor(Math.random() * (C.posts[1] - C.posts[0] + 1)),
      used = [];
    for (let i = 0; i < n; i++) {
      let P,
        s,
        k = 0;
      do {
        P = Math.random() < 0.8 ? nb : sb;
        const d0 = Math.min(nb.nearest(player.x, player.z).d, 400),
          a = d0 < 300 ? nb.nearest(player.x, player.z).s + 260 : nb.nearest(1835, 4745).s + 200,
          b = nb.nearest(262, 60).s,
          x = nb.at(a + Math.random() * Math.max(300, b - a));
        s = P.nearest(x.x, x.z).s;
      } while (used.some(u => u[0] === P && Math.abs(u[1] - s) < 260) && k++ < 20);
      used.push([P, s]);
      const q = P.at(s, 7.1),
        g = this.stands[i];
      g.position.set(q.x, 0, q.z);
      g.rotation.y = q.heading + Math.PI;
      g.visible = true;
      this.posts.push({ path: P, s, x: q.x, z: q.z, h: q.heading, awake: Math.random() < C.speed, g, done: false });
    }
  }
  solids() {
    return this.posts.filter(p => p.g.visible).map(p => ({ type: 'circle', x: p.x, z: p.z, r: 0.42 }));
  }
  nearPost(x, z, r) {
    return this.posts.find(p => !p.done && Math.hypot(p.x - x, p.z - z) < r);
  }
  begin(player, why, from) {
    if (this.chase || this.cool > 0) return;
    const q = from || { x: player.x - Math.sin(player.h) * 45, z: player.z - Math.cos(player.h) * 45 };
    if (from) {
      from.done = true;
      from.g.visible = false;
    }
    this.trail = [
      [q.x, q.z],
      [player.x, player.z],
    ];
    this.chase = { why, t: 0, x: q.x, z: q.z, h: player.h, v: 6, stopped: 0, top: 21 + Math.random() * 11, wait: 1.1 };
    this.on?.('start', why);
  }
  step(dt, t, p, v0) {
    const C = CHANCE[this.mode],
      bl = Math.floor(t * 7) % 2;
    this.beaconMats[0].color.setRGB(bl ? 7 : 0.15, 0.05, 0.05);
    this.beaconMats[1].color.setRGB(0.05, 0.12, bl ? 0.15 : 8);
    if (!C) return;
    this.cool -= dt;
    const kmh = Math.abs(p.v) * 3.6,
      lim = limitAt(p.x, p.z);
    // red lights: did we cross a stop line in the direction of travel?
    for (const l of this.signals.lines) {
      const n = l.path.nearest(p.x, p.z),
        prev = this.passed.get(l);
      if (n.d < 6.5) {
        const q = l.path.at(n.s),
          fwd = Math.sin(p.h) * q.dx + Math.cos(p.h) * q.dz > 0.3;
        if (
          prev !== undefined &&
          prev < l.s &&
          n.s >= l.s &&
          n.s - prev < 6 &&
          fwd &&
          p.v > 1.5 &&
          l.j.state === 'red'
        ) {
          this.on?.('red');
          if (Math.random() < C.red && (this.mode === 'strict' || this.nearPost(p.x, p.z, 130) || Math.random() < 0.55))
            this.begin(p, 'Ran a red light', this.nearPost(p.x, p.z, 130));
        }
        this.passed.set(l, n.s);
      } else this.passed.delete(l);
    }
    // speeding: seen by a checkpoint, or now and then by a passing patrol
    if (lim === LIMIT.highway && kmh > lim + 6) {
      const c = this.nearPost(p.x, p.z, 58);
      if (c) {
        if (c.awake) this.begin(p, `Speeding at ${Math.round(kmh)} km/h`, c);
        else if (!c.seen) c.seen = true;
      }
      this.over = (this.over || 0) + dt;
      if (this.over > 12) {
        this.over = 0;
        if (Math.random() < C.patrol) this.begin(p, `Speeding at ${Math.round(kmh)} km/h`);
      }
    }
    const c = this.chase;
    if (!c) return;
    c.t += dt;
    c.wait -= dt;
    const T = this.trail,
      e = T[T.length - 1];
    if (Math.hypot(e[0] - p.x, e[1] - p.z) > 1.5) T.push([p.x, p.z]);
    const d = Math.hypot(c.x - p.x, c.z - p.z);
    const want = c.wait > 0 ? 0 : d < 7 ? 0 : d < 16 ? Math.max(3, Math.abs(p.v)) : c.top;
    c.v += Math.max(-11, Math.min(6.5, want - c.v)) * dt * 1.6;
    let go = Math.max(0, c.v) * dt;
    while (go > 0 && T.length > 1) {
      const dx = T[0][0] - c.x,
        dz = T[0][1] - c.z,
        l = Math.hypot(dx, dz);
      if (l < 0.05 || l <= go) {
        c.x = T[0][0];
        c.z = T[0][1];
        go -= l;
        T.shift();
      } else {
        c.x += (dx / l) * go;
        c.z += (dz / l) * go;
        const w = Math.atan2(dx, dz);
        let a = w - c.h;
        a = Math.atan2(Math.sin(a), Math.cos(a));
        c.h += a * Math.min(1, dt * 6);
        c.lean = -a * 0.4;
        go = 0;
      }
    }
    const g = this.chaser;
    g.visible = true;
    g.position.set(c.x, 0.02 + L.elev(c.x, c.z), c.z);
    g.rotation.set(0, c.h, Math.max(-0.4, Math.min(0.4, c.lean || 0)), 'YXZ');
    for (const w of g.model.wheels) w.node.rotation.x += (c.v * dt) / w.radius;
    c.d = d;
    if (d < 14 && Math.abs(p.v) < 1.2) {
      c.stopped += dt;
      if (c.stopped > 1.2) {
        const k = /red/.test(c.why) ? 'red' : 'speed';
        this.fines.push(c.why);
        this.end();
        this.on?.('ticket', c.why, k, c.t);
      }
    } else c.stopped = 0;
    if (c.t > 60 && d < 60) {
      this.fines.push('Failed to stop');
      this.end();
      this.on?.('ticket', c.why + ' and failed to stop', 'speed', c.t);
      return;
    }
    if ((c.t > 14 && d > 170) || c.t > 90) {
      this.end();
      this.on?.('lost');
    }
  }
  end() {
    this.chase = null;
    this.cool = 14;
    this.trail.length = 0;
    setTimeout(() => {
      if (!this.chase) this.chaser.visible = false;
    }, 4000);
  }
}
