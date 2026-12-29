// Thrown rider: the riding-pose mesh is skinned to a small skeleton that follows a verlet particle body.
import * as THREE from 'three';
import * as L from '../core/layout.js';

const v3 = a => new THREE.Vector3(...a),
  A = new THREE.Vector3(),
  B = new THREE.Vector3(),
  D = new THREE.Vector3(),
  X = new THREE.Vector3(),
  Y = new THREE.Vector3(),
  Z = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  QT = new THREE.Quaternion(),
  QI = new THREE.Quaternion(),
  M = new THREE.Matrix4(),
  I = new THREE.Matrix4(),
  ONE = new THREE.Vector3(1, 1, 1);
const N = ['pelvis', 'chest', 'head', 'sL', 'sR', 'eL', 'eR', 'wL', 'wR', 'hL', 'hR', 'kL', 'kR', 'aL', 'aR'],
  K = Object.fromEntries(N.map((n, i) => [n, i]));
// bone: from, to, radius used for weighting, side (0 = both)
const BONES = [
  ['pelvis', 'chest', 0.15, 0],
  ['chest', 'head', 0.12, 0],
  ['sL', 'eL', 0.055, 1],
  ['eL', 'wL', 0.045, 1],
  ['sR', 'eR', 0.055, -1],
  ['eR', 'wR', 0.045, -1],
  ['hL', 'kL', 0.085, 1],
  ['kL', 'aL', 0.06, 1],
  ['hR', 'kR', 0.085, -1],
  ['kR', 'aR', 0.06, -1],
];
const RADIUS = [0.13, 0.13, 0.14, 0.07, 0.07, 0.05, 0.05, 0.05, 0.05, 0.1, 0.1, 0.07, 0.07, 0.07, 0.07];
const RIGID = ['pelvis', 'chest', 'sL', 'sR', 'hL', 'hR'];

function segDist(px, py, pz, a, b) {
  const ex = b.x - a.x,
    ey = b.y - a.y,
    ez = b.z - a.z,
    t = Math.max(0, Math.min(1, ((px - a.x) * ex + (py - a.y) * ey + (pz - a.z) * ez) / (ex * ex + ey * ey + ez * ez)));
  return Math.hypot(px - a.x - ex * t, py - a.y - ey * t, pz - a.z - ez * t);
}

export class Ragdoll {
  constructor(rider) {
    const J = rider.userData.J,
      m = ([x, y, z]) => [-x, y, z],
      R = (this.rest = [
        J.at(0),
        J.at(0.42),
        J.at(0.66, 0.03),
        J.S,
        m(J.S),
        J.elbow,
        m(J.elbow),
        J.W,
        m(J.W),
        J.hip,
        m(J.hip),
        J.knee,
        m(J.knee),
        J.ank,
        m(J.ank),
      ].map(v3)),
      toe = [1, -1].map(s => new THREE.Vector3(J.foot[0] * s, J.foot[1], J.foot[2] + 0.13)),
      hand = [1, -1].map(s => new THREE.Vector3(J.grip[0] * s, J.grip[1], J.grip[2] + 0.02));
    const top = R[2].clone().add(A.subVectors(R[2], R[1]).multiplyScalar(0.35)),
      neck = R[1].clone().lerp(R[2], 0.35);
    this.bones = BONES.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = false;
      b.matrixWorldAutoUpdate = false;
      return b;
    });
    this.skeleton = new THREE.Skeleton(
      this.bones,
      BONES.map(() => new THREE.Matrix4()),
    );
    this.group = new THREE.Group();
    this.group.visible = false;
    rider.updateMatrixWorld(true);
    const inv = rider.matrixWorld.clone().invert();
    rider.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
      const p = g.attributes.position,
        si = new Uint16Array(p.count * 4),
        sw = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          w = BONES.map(([a, b, r, side], k) => {
            if (side && x * side < -0.02) return 0;
            let d = k === 1 ? segDist(x, y, z, neck, top) : segDist(x, y, z, R[K[a]], R[K[b]]);
            if (b[0] === 'a') d = Math.min(d, segDist(x, y, z, R[K[b]], toe[side > 0 ? 0 : 1]));
            if (b[0] === 'w') d = Math.min(d, segDist(x, y, z, R[K[b]], hand[side > 0 ? 0 : 1]));
            return 1 / Math.pow(Math.max(d / r, 0.15), 7);
          });
        const ord = w
            .map((q, k) => k)
            .sort((a, b) => w[b] - w[a])
            .slice(0, 4),
          sum = ord.reduce((a, k) => a + w[k], 0);
        ord.forEach((k, j) => {
          si[i * 4 + j] = k;
          sw[i * 4 + j] = w[k] / sum;
        });
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const s = new THREE.SkinnedMesh(g, o.material);
      s.bindMode = 'detached';
      s.bind(this.skeleton, new THREE.Matrix4());
      s.frustumCulled = false;
      s.castShadow = !o.material.transparent;
      s.receiveShadow = true;
      this.group.add(s);
    });
    this.p = R.map(() => new THREE.Vector3());
    this.q = R.map(() => new THREE.Vector3());
    const c = (this.links = []),
      add = (a, b, min = 0) => c.push([K[a], K[b], R[K[a]].distanceTo(R[K[b]]), min]);
    for (let i = 0; i < RIGID.length; i++) for (let j = i + 1; j < RIGID.length; j++) add(RIGID[i], RIGID[j]);
    for (const n of ['chest', 'sL', 'sR']) add('head', n);
    for (const s of 'LR') {
      add('s' + s, 'e' + s);
      add('e' + s, 'w' + s);
      add('h' + s, 'k' + s);
      add('k' + s, 'a' + s);
    }
    const far = (a, b, d) => c.push([K[a], K[b], d, 1]);
    for (const s of 'LR') {
      far('s' + s, 'w' + s, 0.2);
      far('h' + s, 'a' + s, 0.32);
      far('e' + s, 'pelvis', 0.2);
      far('k' + s, 'chest', 0.3);
      far('w' + s, 'head', 0.2);
      far('a' + s, 'head', 0.45);
    }
    far('kL', 'kR', 0.15);
    far('aL', 'aR', 0.13);
    far('head', 'pelvis', 0.5);
  }

  // m0: world matrix of the seated rider; vx,vy,vz: launch velocity
  launch(m0, vx, vy, vz, world, from = this.rest) {
    this.world = world;
    this.t = 0;
    this.still = 0;
    this.done = false;
    this.air = 0;
    this.top = 0;
    this.landed = false;
    this.acc = 0;
    this.group.visible = true;
    const h = 1 / 120,
      sp = Math.hypot(vx, vz) || 1,
      spin = 3 + Math.random() * 3.5,
      yaw = (Math.random() - 0.5) * 5,
      rx = vz / sp,
      rz = -vx / sp;
    from.forEach((r, i) => this.p[i].copy(r).applyMatrix4(m0));
    const c = this.p[0];
    this.start = c.clone();
    this.p.forEach((p, i) => {
      A.subVectors(p, c);
      D.set(rx * spin, yaw, rz * spin).cross(A);
      const j = i > 4 ? 0.8 : 0.2;
      this.q[i].set(
        p.x - (vx + D.x + (Math.random() - 0.5) * j) * h,
        p.y - (vy + D.y + (Math.random() - 0.5) * j) * h,
        p.z - (vz + D.z + (Math.random() - 0.5) * j) * h,
      );
    });
    this.dist = 0;
    this.skin();
  }
  get pos() {
    return this.p[0];
  }
  step(dt) {
    if (this.done) return;
    this.acc += Math.min(dt, 0.05);
    const h = 1 / 120;
    while (this.acc >= h) {
      this.acc -= h;
      this.tick(h);
    }
    this.skin();
  }
  tick(h) {
    this.t += h;
    const { p, q } = this;
    let ground = false;
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = q[i],
        dx = (a.x - b.x) * 0.9995,
        dy = (a.y - b.y) * 0.9995,
        dz = (a.z - b.z) * 0.9995;
      b.copy(a);
      a.x += dx;
      a.y += dy - 9.81 * h * h;
      a.z += dz;
    }
    for (let k = 0; k < 7; k++) {
      for (const [i, j, len, min] of this.links) {
        const a = p[i],
          b = p[j];
        D.subVectors(b, a);
        const d = D.length() || 1e-5;
        if (min && d > len) continue;
        D.multiplyScalar(((d - len) / d) * 0.5);
        a.add(D);
        b.sub(D);
      }
      if (k > 3) for (let i = 0; i < p.length; i++) if (this.contact(i)) ground = true;
    }
    const v = p[0].distanceTo(q[0]) / h,
      g = L.elev(p[0].x, p[0].z);
    this.dist = Math.hypot(p[0].x - this.start.x, p[0].z - this.start.z);
    this.top = Math.max(this.top, p[0].y - g);
    if (ground && this.t > 0.15) {
      if (!this.landed) {
        this.landed = true;
        this.hit = v;
      }
    } else if (!this.landed) this.air = this.t;
    this.still = v < 0.35 ? this.still + h : 0;
    if ((this.still > 0.45 && this.landed) || this.t > 9) this.done = true;
  }
  contact(i) {
    const a = this.p[i],
      b = this.q[i],
      r = RADIUS[i],
      y = L.elev(a.x, a.z) + 0.03 + r;
    let on = false;
    if (a.y < y) {
      const vy = a.y - b.y;
      a.y = y;
      b.y = y + Math.min(0, vy) * 0.28;
      b.x += (a.x - b.x) * 0.045;
      b.z += (a.z - b.z) * 0.045;
      on = true;
    }
    const c = this.world.near(a.x, a.z);
    if (c)
      for (const o of c) {
        const box = o.type === 'obb',
          thick = box ? Math.min(o.hw, o.hd) : o.r,
          top = box ? (thick > 2 ? 14 : thick > 0.4 ? 2.2 : 1) : 4.5;
        if (a.y > top || (thick <= 2 && this.t < 0.35)) continue;
        const k = this.world.push(o, a.x, a.z, r);
        if (!k) continue;
        if (k.d > 0.9 && thick <= 2) continue;
        a.x += k.x * k.d;
        a.z += k.z * k.d;
        const vx = a.x - b.x,
          vz = a.z - b.z,
          vn = vx * k.x + vz * k.z;
        if (vn < 0) {
          b.x += k.x * vn * 1.3;
          b.z += k.z * vn * 1.3;
        }
        b.x += (a.x - b.x) * 0.03;
        b.z += (a.z - b.z) * 0.03;
      }
    return on;
  }
  frame(P, o) {
    Y.subVectors(P[1], P[0]).normalize();
    X.subVectors(P[3], P[4]).addScaledVector(Y, -X.dot(Y));
    X.addScaledVector(Y, -X.dot(Y)).normalize();
    Z.crossVectors(X, Y);
    M.makeBasis(X, Y, Z);
    return o.setFromRotationMatrix(M);
  }
  skin() {
    const { p, rest } = this;
    this.frame(rest, QI).invert();
    this.frame(p, QT).multiply(QI);
    QI.copy(QT).invert(); // torso turn from rest to now
    BONES.forEach(([a, b], k) => {
      const i = K[a],
        j = K[b];
      if (k) {
        A.subVectors(rest[j], rest[i]).normalize();
        B.subVectors(p[j], p[i]).normalize().applyQuaternion(QI);
        Q.setFromUnitVectors(A, B).premultiply(QT);
      } else Q.copy(QT);
      D.copy(rest[i]).applyQuaternion(Q);
      this.bones[k].matrixWorld.compose(A.copy(p[i]).sub(D), Q, ONE);
    });
    this.skeleton.update();
  }
}
