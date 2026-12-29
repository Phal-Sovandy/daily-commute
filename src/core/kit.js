// Shared helpers used by every world module.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const cache = new Map();
// Cached standard material. Same arguments give the same material, so geometry can be merged.
export function mat(color, o = {}) {
  const k = 'm' + color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o }));
  return cache.get(k);
}
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
export function texture(w, h, draw, { repeat, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
export function box(w, h, d, m, x = 0, y = 0, z = 0) {
  // y is the BOTTOM of the box
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y + h / 2, z);
  return b;
}
// Text panel facing +z. Loaded fonts: 'Kantumruy Pro' (Khmer+Latin, 400/700), 'Battambang', 'Moul' (Khmer display).
export function sign(lines, { w, h, bg = null, px = 128, emissive = 0 } = {}) {
  const t = texture(Math.min(2048, (w * px) | 0), Math.min(2048, (h * px) | 0), (g, W, H) => {
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const l of lines) {
      let s = l.size * H;
      g.fillStyle = l.color || '#fff';
      const f = () => (g.font = `${l.weight || 700} ${s}px ${l.font || "'Kantumruy Pro'"}, sans-serif`);
      f();
      const mw = g.measureText(l.text).width;
      if (mw > W * 0.94) {
        s *= (W * 0.94) / mw;
        f();
      }
      g.fillText(l.text, W * (l.x ?? 0.5), H * l.y);
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, transparent: !bg, alphaTest: bg ? 0 : 0.35 });
  if (emissive) {
    m.emissive = new THREE.Color(0xffffff);
    m.emissiveMap = t;
    m.emissiveIntensity = emissive;
  }
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
// Merge all static meshes below `root` by material (InstancedMesh and userData.keep objects are left alone). Returns a new Group in world space.
export function bake(root, { cast = true, receive = true } = {}) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group(),
    by = new Map(),
    keep = [];
  (function walk(o) {
    if (o.userData.keep || o.isInstancedMesh || o.isLight || o.isSprite || o.isPoints || o.isLine) {
      keep.push(o);
      return;
    }
    if (o.isMesh) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      if (o.matrixWorld.determinant() < 0)
        for (const a of Object.values(g.attributes)) {
          const n = a.itemSize,
            A = a.array;
          for (let i = 0; i < a.count; i += 3)
            for (let k = 0; k < n; k++) {
              const p = (i + 1) * n + k,
                q = (i + 2) * n + k,
                v = A[p];
              A[p] = A[q];
              A[q] = v;
            }
        }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv)
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      for (const n of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv', ...(o.material.vertexColors ? ['color'] : [])].includes(n))
          g.deleteAttribute(n);
      const nc = o.userData.noShadow ? 1 : 0,
        k = o.material.uuid + nc;
      if (!by.has(k)) by.set(k, { m: o.material, nc, g: [] });
      by.get(k).g.push(g);
    }
    for (const c of o.children) walk(c);
  })(root);
  for (const { m, nc, g } of by.values()) {
    const mesh = new THREE.Mesh(g.length > 1 ? mergeGeometries(g) : g[0], m);
    mesh.castShadow = cast && !nc && !m.transparent;
    mesh.receiveShadow = receive;
    out.add(mesh);
  }
  for (const o of keep) {
    const w = o.matrixWorld.clone();
    o.removeFromParent();
    w.decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  return out;
}
// Place a building group built in its local frame; also returns its box collider.
export function place(group, spec) {
  group.position.set(spec.at[0], 0, -spec.at[1]);
  group.rotation.y = spec.rot;
  return group;
}
export const obb = (at, rot, w, d) => ({ type: 'obb', x: at[0], z: -at[1], hw: w / 2, hd: d / 2, rot });
