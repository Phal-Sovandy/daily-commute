// Living rider: the seated mesh is skinned to a skeleton and posed every frame from what the vehicle is doing.
// Everything here is in vehicle space: +z forward, +x rider's left, y up. Lean phi is positive to the left.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  sm = (x, a, b) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
const A = V(),
  B = V(),
  C = V(),
  D = V(),
  Q = new THREE.Quaternion(),
  QT = new THREE.Quaternion(),
  QH = new THREE.Quaternion(),
  QI = new THREE.Quaternion(),
  QB = new THREE.Quaternion(),
  QF = new THREE.Quaternion(),
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  M = new THREE.Matrix4(),
  M2 = new THREE.Matrix4(),
  ONE = V(1, 1, 1);
// joints, in the order the ragdoll uses
const N = ['pelvis', 'chest', 'head', 'sL', 'sR', 'eL', 'eR', 'wL', 'wR', 'hL', 'hR', 'kL', 'kR', 'aL', 'aR'],
  K = Object.fromEntries(N.map((n, i) => [n, i]));
const seg = (x, y, z, a, b) => {
  const ex = b.x - a.x,
    ey = b.y - a.y,
    ez = b.z - a.z,
    t = clamp(((x - a.x) * ex + (y - a.y) * ey + (z - a.z) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1);
  return Math.hypot(x - a.x - ex * t, y - a.y - ey * t, z - a.z - ez * t);
};
class Spring {
  constructor(w, z) {
    this.w = w;
    this.z = z;
    this.x = 0;
    this.v = 0;
  }
  to(t, dt) {
    this.v += (this.w * this.w * (t - this.x) - 2 * this.z * this.w * this.v) * dt;
    this.x += this.v * dt;
    return this.x;
  }
}

export class Rider {
  constructor(still, model, bike) {
    const J = still.userData.J,
      v = a => V(...a),
      m = ([x, y, z]) => V(-x, y, z);
    this.model = model;
    this.bike = bike;
    const R = (this.R = [
      v(J.at(0)),
      v(J.at(0.42)),
      v(J.at(0.66, 0.03)),
      v(J.S),
      m(J.S),
      v(J.elbow),
      m(J.elbow),
      v(J.W),
      m(J.W),
      v(J.hip),
      m(J.hip),
      v(J.knee),
      m(J.knee),
      v(J.ank),
      m(J.ank),
    ]);
    this.P = R.map(p => p.clone());
    this.neck = R[1].clone().lerp(R[2], 0.35);
    const top = R[2].clone().addScaledVector(A.subVectors(R[2], R[1]), 0.35);
    const hand = [1, -1].map(s => V(J.grip[0] * s, J.grip[1], J.grip[2] + 0.02)),
      toe = [1, -1].map(s => V(J.foot[0] * s, J.foot[1] + 0.03, J.foot[2] + 0.13));
    this.footY = J.foot[1];
    this.L = {
      ua: R[3].distanceTo(R[5]),
      fa: R[5].distanceTo(R[7]),
      th: R[9].distanceTo(R[11]),
      sh: R[11].distanceTo(R[13]),
    };
    // bone: rest segment, weighting radius, side
    const S = (this.S = [
      [R[0], R[1], 0.15, 0],
      [this.neck, top, 0.12, 0],
    ]);
    [1, -1].forEach((s, i) =>
      S.push(
        [R[3 + i], R[5 + i], 0.055, s],
        [R[5 + i], R[7 + i], 0.042, s],
        [R[7 + i], hand[i], 0.05, s],
        [R[9 + i], R[11 + i], 0.085, s],
        [R[11 + i], R[13 + i], 0.06, s],
        [R[13 + i], toe[i], 0.062, s],
      ),
    );
    this.bones = S.map(() => {
      const b = new THREE.Bone();
      b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false;
      return b;
    });
    this.skeleton = new THREE.Skeleton(
      this.bones,
      S.map(() => new THREE.Matrix4()),
    );
    this.group = new THREE.Group();
    this.group.name = 'rider';
    still.updateMatrixWorld(true);
    const inv = still.matrixWorld.clone().invert();
    still.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.clone();
      g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld));
      const p = g.attributes.position,
        si = new Uint16Array(p.count * 4),
        sw = new Float32Array(p.count * 4),
        w = new Float64Array(S.length);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        for (let k = 0; k < S.length; k++) {
          const [a, b, r, s] = S[k];
          w[k] = s && x * s < -0.02 ? 0 : 1 / Math.pow(Math.max(seg(x, y, z, a, b) / r, 0.15), 7);
        }
        let sum = 0;
        for (let j = 0; j < 4; j++) {
          let b = 0;
          for (let k = 1; k < S.length; k++) if (w[k] > w[b]) b = k;
          si[i * 4 + j] = b;
          sw[i * 4 + j] = w[b];
          sum += w[b];
          w[b] = -1;
        }
        for (let j = 0; j < 4; j++) sw[i * 4 + j] /= sum;
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
      const s = new THREE.SkinnedMesh(g, o.material);
      s.bindMode = 'detached';
      s.bind(this.skeleton, new THREE.Matrix4());
      s.frustumCulled = false;
      this.group.add(s);
    });
    // handlebar: the node that carries the grips, and its rest transform inside the vehicle
    const bar = (this.bar = model.steerNodes[model.steerNodes.length - 1]);
    this.barP = new THREE.Matrix4();
    for (let o = bar.parent; o && o !== model.group; o = o.parent) {
      o.updateMatrix();
      this.barP.premultiply(o.matrix);
    }
    const y0 = bar.rotation.y;
    bar.rotation.y = 0;
    bar.updateMatrix();
    this.bar0 = this.barP.clone().multiply(bar.matrix).invert();
    bar.rotation.y = y0;
    this.roll = new Spring(9, 0.62);
    this.yaw = new Spring(10, 0.8);
    this.pit = new Spring(8.5, 0.5);
    this.sit = new Spring(15, 0.32);
    this.shift = new Spring(8, 0.8);
    this.hy = new Spring(8, 0.85);
    this.hr = new Spring(8, 0.9);
    this.hp = new Spring(9, 0.7);
    this.foot = [0, 0];
    this.kick = [0, 0];
    this.walk = 0;
    this.phase = 0;
    this.t = 0;
    this.update(0, { v: 0, steer: 0, throttle: 0 });
  }

  // two-link limb: puts the middle joint, returns nothing; the end may be out of reach by a hair, then the root gives a little
  limb(a, b, l1, l2, px, py, pz, mid, give) {
    D.subVectors(b, a);
    let d = D.length();
    const max = (l1 + l2) * 0.995;
    if (d > max) {
      if (give) a.addScaledVector(D, (d - max) / d);
      else b.addScaledVector(D, -(d - max) / d);
      d = max;
    }
    D.normalize();
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    C.set(px, py, pz);
    C.addScaledVector(D, -C.dot(D)).normalize();
    mid
      .copy(a)
      .addScaledVector(D, k)
      .addScaledVector(C, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  }
  bone(k, at, q) {
    A.copy(this.S[k][0]).applyQuaternion(q);
    this.bones[k].matrixWorld.compose(B.copy(at).sub(A), q, ONE);
  }
  swing(k, i, j, base) {
    A.subVectors(this.R[j], this.R[i]).normalize().applyQuaternion(base);
    B.subVectors(this.P[j], this.P[i]).normalize();
    Q.setFromUnitVectors(A, B).multiply(base);
    this.bone(k, this.P[i], Q);
  }

  update(dt, p) {
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const { P, R, bike } = this,
      t = this.t,
      v = p.v,
      av = Math.abs(v),
      phi = p.phi || 0,
      n = Math.max(1, Math.ceil(dt / 0.009)),
      h = dt / n;
    const fast = sm(av, 2, 7),
      lat = bike ? clamp(phi / 0.62, -1, 1) : clamp((v * v * Math.tan(p.steer)) / 10, -1, 1),
      slow = clamp(p.steer / 0.6, -1, 1) * (1 - fast),
      rate = clamp(p.lr || 0, -2, 2),
      acc = clamp(p.ax || 0, -9, 5),
      rev = v < -0.25 ? 1 : 0,
      idle = 1 - sm(av, 0.2, 1.5),
      sk = p.beta || 0,
      rough = p.road === false ? sm(av, 2, 7) : 0,
      wh = p.wh || 0,
      tug = clamp((p.wv || 0) * 0.22, -0.12, 0.3);
    const glance = idle * (sm(Math.sin(t * 0.43), 0.55, 0.8) - sm(Math.sin(t * 0.43 + 2.6), 0.6, 0.85)) * 0.65;
    // body targets
    const roll = bike ? lat * fast * 0.2 + rate * 0.07 - slow * 0.16 - sk * 0.35 : lat * 0.16,
      yaw = (this.bars || 0) * 0.5 + lat * fast * 0.1 + rev * -0.5 + glance * 0.12,
      pit =
        -0.05 * idle +
        0.2 * sm(av, 6, 27) -
        acc * 0.017 +
        Math.abs(slow) * 0.1 +
        rough * 0.1 +
        Math.abs(lat) * fast * 0.05 +
        wh * 0.3 -
        tug,
      shift = bike ? lat * fast * 0.05 - slow * 0.03 : 0,
      sit = rough * 0.045 + sm(wh, 0.05, 0.4) * 0.03 - (p.heave || 0) * 0.5;
    for (let i = 0; i < n; i++) {
      this.roll.to(roll, h);
      this.yaw.to(yaw, h);
      this.pit.to(pit, h);
      this.shift.to(shift, h);
      this.sit.to(sit, h);
      this.hy.to(lat * fast * 0.42 + slow * 0.75 + rev * -1.05 + glance + sk * -0.8, h);
      this.hr.to(phi * 0.72, h);
      this.hp.to(0.03 + 0.1 * sm(av, 6, 27) - acc * 0.006 + wh * 0.8, h);
    }
    const breathe = Math.sin(t * 1.7) * 0.006,
      y0 = clamp(this.sit.x, -0.012, 0.07);
    QT.setFromEuler(E.set(clamp(this.pit.x, -0.2, 0.5) + breathe, this.yaw.x, -this.roll.x));
    const O = P[0].copy(R[0]);
    O.x += this.shift.x;
    O.y += y0;
    O.z += -acc * 0.003;
    const body = (r, o) => o.subVectors(r, R[0]).applyQuaternion(QT).add(O);
    body(R[1], P[1]);
    body(R[3], P[3]);
    body(R[4], P[4]);
    // head keeps the horizon level and looks where it is going
    const ny = clamp(this.hy.x - this.yaw.x, -1.15, 1.15) + this.yaw.x;
    QH.setFromEuler(E.set(this.hp.x, ny, this.hr.x));
    body(this.neck, C);
    this.nk ??= V();
    this.nk.copy(C);
    P[2].subVectors(R[2], this.neck).applyQuaternion(QH).add(C);
    // hands stay on the turning grips
    this.bar.updateMatrix();
    M.multiplyMatrices(this.barP, this.bar.matrix).multiply(this.bar0);
    QB.setFromRotationMatrix(M2.extractRotation(M));
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        W = P[7 + i].copy(R[7 + i]).applyMatrix4(M),
        inner = clamp(s * lat, 0, 1) * fast;
      this.limb(
        P[3 + i],
        W,
        this.L.ua,
        this.L.fa,
        s * (0.6 + inner * 0.5 + 0.3 * sm(av, 6, 27)),
        -1 + inner * 0.45,
        -0.25,
        P[5 + i],
        true,
      );
    }
    // feet: on the board, down when stopped, paddling backwards, or out for balance in a slide
    this.walk += ((bike ? rev : 0) - this.walk) * Math.min(1, dt * 8);
    this.phase += (v * dt) / 0.22;
    const side = p.side || 1,
      stop = bike && av < 1.3 && !(p.throttle > 0.3) && !rev ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        near = s === side,
        slide = bike && av > 3 && Math.abs(sk) > 0.1 && s * sk > 0 ? 1 : 0;
      this.foot[i] += (Math.max(stop && near ? 1 : 0, this.walk) - this.foot[i]) * Math.min(1, dt * (stop ? 8 : 5.5));
      this.kick[i] += (slide - this.kick[i]) * Math.min(1, dt * 9);
      const f = this.foot[i],
        k = this.kick[i] * (1 - f),
        a = P[13 + i].copy(R[13 + i]),
        hp = P[9 + i].copy(R[9 + i]);
      hp.x += this.shift.x * 0.8;
      hp.y += y0 * 0.8;
      const ph = this.phase + (i ? Math.PI : 0),
        wx = s * 0.285,
        ground = x => s * x * Math.tan(phi) * s;
      if (f > 0.002) {
        const w = this.walk;
        A.set(wx, ground(wx) + 0.1 + w * Math.max(0, Math.cos(ph)) * 0.07, -0.03 + w * Math.sin(ph) * 0.17);
        a.lerp(A, f);
        a.x += s * Math.sin(f * Math.PI) * 0.09;
        a.y += Math.sin(f * Math.PI) * 0.02;
      }
      if (k > 0.002) {
        const kx = s * 0.37;
        A.set(kx, ground(kx) + 0.15, 0.2);
        a.lerp(A, k);
        a.x += s * Math.sin(k * Math.PI) * 0.06;
      }
      const inner = clamp(s * lat, 0, 1) * fast;
      this.limb(hp, a, this.L.th, this.L.sh, s * (0.22 + inner * 0.75 + f * 0.35 + k * 0.5), 0.4, 1, P[11 + i], false);
      QF.setFromEuler(
        E.set(
          k * -0.25 + f * this.walk * Math.max(0, Math.cos(ph)) * 0.35,
          s * (0.12 * f + 0.2 * inner),
          phi * Math.max(f, k),
        ),
      );
      const b = 2 + i * 6;
      this.swing(b, 3 + i, 5 + i, QT);
      this.swing(b + 1, 5 + i, 7 + i, QT);
      Q.copy(QB);
      if (i) Q.multiply(QI.setFromAxisAngle(A.set(1, 0, 0), -(p.throttle || 0) * 0.3));
      this.bone(b + 2, P[7 + i], Q);
      QI.identity();
      this.swing(b + 3, 9 + i, 11 + i, QI);
      this.swing(b + 4, 11 + i, 13 + i, QI);
      this.bone(b + 5, a, QF);
    }
    this.bone(0, O, QT);
    this.bone(1, this.nk, QH);
    this.skeleton.update();
  }
}
