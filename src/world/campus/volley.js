// The volleyball game on the court road: ten players keep a rally going. Now and then a wild shot sails into the trees and
// bounces off the head of somebody sitting at a table; the player who hit it jogs over, laughs, grabs the ball and runs off without a word of apology.
import * as THREE from 'three';
import * as L from '../../core/layout.js';

const { sin, cos, abs, min, max, hypot, atan2, PI } = Math,
  G = 9.8,
  V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t,
  wrap = a => atan2(sin(a), cos(a)),
  ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function bubble(text, w) {
  // small speech bubble
  const c = document.createElement('canvas');
  c.width = 256 * w;
  c.height = 160;
  const g = c.getContext('2d'),
    W = c.width;
  g.fillStyle = '#fff';
  g.strokeStyle = '#17336e';
  g.lineWidth = 7;
  g.lineJoin = 'round';
  g.beginPath();
  g.roundRect(8, 8, W - 16, 104, 40);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(W / 2 - 20, 109);
  g.lineTo(W / 2 - 4, 148);
  g.lineTo(W / 2 + 20, 109);
  g.fill();
  g.stroke();
  g.fillRect(W / 2 - 17, 98, 34, 14);
  g.fillStyle = '#17336e';
  g.font = "800 58px 'Kantumruy Pro', 'Battambang', sans-serif";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, 61);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(0.62 * w, 0.39, 1);
  s.visible = false;
  s.userData.keep = true;
  return s;
}

// toWorld(x, z): court frame to world, net along x at z = 0. people: 10 meshes. heads: [{ mesh, u, x, z, y, out }] seated people who can be hit.
export function volleyGame({ group, toWorld, players, heads, ball, circles, seed = 5 }) {
  const R = L.rng(seed),
    rr = (a, b) => a + (b - a) * R(),
    pick = a => a[(R() * a.length) | 0],
    HOME = [
      [-2.3, 1.7],
      [2.3, 1.9],
      [0, 3.7],
      [-2.6, 5.9],
      [2.6, 5.7],
    ];
  const P = players.map((p, i) => {
    const s = i < 5 ? 1 : -1,
      h = HOME[i % 5],
      q = toWorld(h[0] * s, h[1] * s);
    return {
      ...p,
      side: s,
      home: q,
      x: q.x,
      z: q.z,
      h: 0,
      v: 0,
      ph: i,
      raise: 0.5,
      want: 0.5,
      crouch: 0.2,
      wantC: 0.2,
      jump: 9,
      bend: 0,
      tx: q.x,
      tz: q.z,
      go: 0,
    };
  });
  const ouch = bubble('អូយ!', 1),
    laugh = bubble('ហាហា!', 1.25);
  group.add(ouch, laugh);
  ouch.t = laugh.t = 0;
  const b = { p: V3(), a: V3(), v: V3(), t: 0, T: 1, spin: 0 };
  let mode = 'serve',
    wait = 1,
    holder = P[2],
    next = null,
    last = P[2],
    touches = 0,
    wild = 7,
    clock = 0,
    victim = null,
    count = 0;
  const hand = p => V3(p.x + sin(p.h) * 0.34, L.elev(p.x, p.z) + 1.12, p.z + cos(p.h) * 0.34);
  const launch = (to, T) => {
    b.a.copy(b.p);
    b.T = T;
    b.t = 0;
    b.v.set((to.x - b.a.x) / T, (to.y - b.a.y) / T + (G * T) / 2, (to.z - b.a.z) / T);
    b.spin = rr(3, 9);
  };
  function pass(from) {
    // choose who plays the ball next and send it there
    last = from;
    touches = next && next.side === from.side && mode === 'rally' ? touches + 1 : 1;
    count++;
    if (count >= wild && heads.length) {
      victim = pick(heads);
      const d = hypot(victim.x - b.p.x, victim.z - b.p.z);
      launch(V3(victim.x, victim.y + 0.2, victim.z), Math.min(2.3, max(1.25, d / 11.5)));
      mode = 'wild';
      next = null;
      from.jump = 0;
      from.want = 2.9;
      return 1;
    }
    const over = touches >= 3 || R() < 0.45 || mode === 'serve',
      to = pick(P.filter(p => p !== from && (over ? p.side !== from.side : p.side === from.side))),
      dig = R() < 0.3,
      x = to.home.x + rr(-0.8, 0.8),
      z = to.home.z + rr(-0.8, 0.8),
      y = dig ? 1 : 2.2;
    let T = over ? rr(1.35, 1.65) : rr(1.05, 1.3);
    launch(V3(x, y, z), T);
    next = to;
    to.dig = dig;
    to.tx = x - sin(to.h) * 0.22;
    to.tz = z - cos(to.h) * 0.22;
    to.go = 4.2;
    if (over) from.jump = 0;
    mode = 'rally';
    return over ? 0.55 : 0.3;
  }
  function steer(p, dt, sp) {
    // walk to (tx, tz) round trees and tables
    let dx = p.tx - p.x,
      dz = p.tz - p.z;
    const d = hypot(dx, dz);
    if (d < 0.06) {
      p.v = ease(p.v, 0, 12, dt);
      return d;
    }
    dx /= d;
    dz /= d;
    let ax = dx,
      az = dz;
    if (sp > 2)
      for (const c of circles) {
        const ex = p.x - c.x,
          ez = p.z - c.z,
          q = hypot(ex, ez),
          m = c.r + 0.4;
        if (q > m + 1.1 || q < 0.01) continue;
        const ahead = -(ex * dx + ez * dz);
        if (ahead < -0.2 || ahead > d + 0.3) continue;
        const k = min(1.6, ((m + 1.1 - q) / 1.1) * 1.6),
          s = ex * dz - ez * dx > 0 ? 1 : -1;
        ax += (ex / q) * k * 0.7 + dz * s * k;
        az += (ez / q) * k * 0.7 - dx * s * k;
      }
    const l = hypot(ax, az) || 1;
    ax /= l;
    az /= l;
    p.v = ease(p.v, min(sp, d * 5), 7, dt);
    const st = min(d, p.v * dt);
    p.x += ax * st;
    p.z += az * st;
    p.dir = atan2(ax, az);
    return d;
  }

  return {
    get state() {
      return {
        mode,
        count,
        wild,
        victim: victim && [victim.x, victim.z],
        ball: b.p.toArray(),
        P: P.map(p => [p.x, p.z]),
      };
    },
    soon() {
      wild = count + 1;
    },
    update(dt, o) {
      dt = min(dt, 0.05);
      clock += dt;
      let snd = 0,
        held = false;
      if (mode === 'serve') {
        held = true;
        holder.want = 1.05;
        holder.tx = holder.home.x;
        holder.tz = holder.home.z;
        holder.go = 2.4;
        if ((wait -= dt) < 0) {
          b.p.copy(hand(holder));
          snd = pass(holder);
          wild = max(wild, count + 3);
        }
      } else if (mode === 'rally' || mode === 'wild') {
        b.t += dt;
        const t = min(b.t, b.T);
        b.p.set(b.a.x + b.v.x * t, b.a.y + b.v.y * t - (G * t * t) / 2, b.a.z + b.v.z * t);
        if (mode === 'rally') {
          const left = b.T - b.t;
          next.want = left < 0.42 ? (next.dig ? 1.2 : 2.75) : 0.8;
          next.wantC = left < 0.5 && next.dig ? 0.55 : 0.2;
          if (left <= 0) snd = pass(next);
        } else if (b.t >= b.T) {
          // bonk: off the head, away from the table
          const a = victim.out + rr(-0.45, 0.45),
            s = rr(2.1, 3);
          b.v.set(sin(a) * s, rr(3.2, 4.2), cos(a) * s);
          victim.t = 0;
          ouch.t = 1.9;
          ouch.at = victim;
          snd = 1.3;
          mode = 'loose';
          clock = 0;
          holder = last;
          holder.go = 0;
          for (const p of P) if (p !== last) p.oops = rr(1, 1.8);
        }
      } else if (mode === 'loose' || mode === 'fetch') {
        // rolling free
        b.v.y -= G * dt;
        b.p.addScaledVector(b.v, dt);
        const g = L.elev(b.p.x, b.p.z) + 0.13;
        if (b.p.y < g) {
          b.p.y = g;
          if (b.v.y < -1) {
            if (b.v.y < -2) snd = 0.35;
            b.v.y *= -0.58;
            b.v.x *= 0.8;
            b.v.z *= 0.8;
          } else {
            b.v.y = 0;
            const f = Math.exp(-1.15 * dt);
            b.v.x *= f;
            b.v.z *= f;
          }
        }
        for (const c of circles) {
          const table = c.r > 0.9;
          if (b.p.y > (table ? 0.95 : 3)) continue;
          const ex = b.p.x - c.x,
            ez = b.p.z - c.z,
            q = hypot(ex, ez),
            m = c.r + 0.14;
          if (q < m && q > 0.01) {
            const nx = ex / q,
              nz = ez / q,
              vn = b.v.x * nx + b.v.z * nz;
            b.p.x = c.x + nx * m;
            b.p.z = c.z + nz * m;
            if (vn < 0) {
              b.v.x -= 1.6 * vn * nx;
              b.v.z -= 1.6 * vn * nz;
            }
          }
        }
        if (mode === 'loose' && clock > 0.7) mode = 'fetch';
        if (mode === 'fetch') {
          const p = holder;
          p.tx = b.p.x;
          p.tz = b.p.z;
          p.go = 3.7;
          p.want = 0.35;
          p.wantC = 0;
          const d = hypot(p.tx - p.x, p.tz - p.z);
          if ((d < 0.5 && hypot(b.v.x, b.v.z) < 1.4 && b.p.y < L.elev(b.p.x, b.p.z) + 0.5) || clock > 20) {
            mode = 'pick';
            wait = 1.05;
            p.h = atan2(b.p.x - p.x, b.p.z - p.z);
          }
        }
      } else if (mode === 'pick') {
        wait -= dt;
        const p = holder;
        p.go = 0;
        p.bend = sin(PI * (1 - max(0, wait) / 1.05));
        p.want = lerp(1.05, 1.25, p.bend);
        p.wantC = p.bend * 0.5;
        if (wait < 0.5) held = true;
        else {
          b.p.x = ease(b.p.x, p.x + sin(p.h) * 0.42, 9, dt);
          b.p.z = ease(b.p.z, p.z + cos(p.h) * 0.42, 9, dt);
          b.p.y = L.elev(b.p.x, b.p.z) + 0.13;
        }
        if (wait < 0.35 && laugh.t <= 0 && !p.said) {
          p.said = true;
          laugh.t = 2;
          laugh.at = p;
        }
        if (wait < 0) {
          p.bend = 0;
          p.said = false;
          mode = 'back';
          clock = 0;
        }
      } else if (mode === 'back') {
        held = true;
        const p = holder;
        p.want = 1.05;
        p.tx = p.home.x;
        p.tz = p.home.z;
        p.go = 3.3;
        if (hypot(p.tx - p.x, p.tz - p.z) < 0.35 || clock > 22) {
          if (clock > 22) {
            p.x = p.home.x;
            p.z = p.home.z;
          }
          mode = 'serve';
          wait = 1.1;
          count = 0;
          wild = (12 + R() * 15) | 0;
          next = null;
        }
      }

      for (const p of P) {
        const busy = p === holder && mode !== 'rally' && mode !== 'wild',
          recv = p === next && mode === 'rally';
        if (!busy && !recv) {
          p.tx = p.home.x + sin(clock * 0.5 + p.i * 2) * 0.25;
          p.tz = p.home.z + cos(clock * 0.6 + p.i) * 0.25;
          p.go = 1.7;
          p.want = p.jump < 0.5 ? 2.8 : 0.55;
          p.wantC = mode === 'rally' ? 0.24 : 0.04;
        }
        if (p.oops > 0) {
          p.oops -= dt;
          p.want = 2.35;
          p.wantC = 0;
        }
        if (o && o.x !== undefined) {
          const ex = p.x - o.x,
            ez = p.z - o.z,
            q = hypot(ex, ez);
          if (q < 2.3 && q > 0.01) {
            p.x += (ex / q) * dt * 5;
            p.z += (ez / q) * dt * 5;
          }
        } // step aside for traffic
        const d = steer(p, dt, p.go),
          run = p.v > 2.1 || (busy && p.v > 0.6),
          face = run ? p.dir : mode === 'pick' && p === holder ? p.h : atan2(b.p.x - p.x, b.p.z - p.z);
        p.h += wrap(face - p.h) * min(1, dt * 9);
        p.ph += p.v * dt * 4.3;
        p.raise = ease(p.raise, p.want, p.want > 1.5 ? 15 : 8, dt);
        p.crouch = ease(p.crouch, p.wantC, 9, dt);
        p.jump += dt;
        const J = p.jump < 0.55 ? 0.42 * 4 * (p.jump / 0.55) * (1 - p.jump / 0.55) : 0;
        p.mesh.position.set(p.x, L.elev(p.x, p.z) + J - 0.84 * (1 - cos(p.crouch)), p.z);
        p.mesh.rotation.set(0, p.h, 0, 'YXZ');
        p.u.value.set(p.ph, min(0.62, p.v * 0.15), p.raise, p.bend * 1.3);
        p.c.value = p.crouch;
      }
      if (held) {
        const q = hand(holder);
        if (holder.bend > 0.1) {
          q.x += sin(holder.h) * 0.25 * holder.bend;
          q.z += cos(holder.h) * 0.25 * holder.bend;
          q.y -= 0.75 * holder.bend;
        }
        b.p.lerp(q, 1 - Math.exp(-22 * dt));
      }
      ball.position.copy(b.p);
      if (!held) {
        ball.rotation.x += dt * (mode === 'fetch' ? hypot(b.v.x, b.v.z) * 7 : b.spin);
        ball.rotation.z += dt * 1.5;
      }
      for (const h of heads)
        if (h.t !== undefined && h.t < 2.6) {
          h.t += dt;
          const k = Math.exp(-h.t * 2.6);
          h.u.value.w = 0.85 * k * cos(h.t * 9);
          h.mesh.rotation.x = 0.09 * k * cos(h.t * 8);
        } else if (h.u.value.w) h.u.value.w = 0;
      for (const s of [ouch, laugh]) {
        s.t -= dt;
        s.visible = s.t > 0;
        if (s.visible) {
          const q = s.at,
            y = s === ouch ? q.y + 0.5 : L.elev(q.x, q.z) + 2.05;
          s.position.set(q.x, y + 0.05 * sin(s.t * 6), q.z);
          s.material.opacity = min(1, s.t * 3);
        }
      }
      if (snd && o && o.pop) o.pop(snd, b.p.x, b.p.z);
    },
  };
}
