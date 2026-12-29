// Procedural surface detail. One tileable texture holds height (r), normal (g,b) and soft grime noise (a);
// it is projected on every plain wall, slab and sheet in world space, so nothing in the scene is a flat colour.
import * as THREE from 'three';
export function detailTexture(S = 512) {
  const lat = (n, seed) => {
    const a = new Float32Array(n * n);
    let s = seed;
    for (let i = 0; i < a.length; i++) {
      s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) | 0;
      a[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296;
    }
    return a;
  };
  const oct = (out, n, amp, seed) => {
    const L = lat(n, seed),
      k = n / S;
    for (let y = 0; y < S; y++) {
      const v = y * k,
        j = v | 0,
        f = v - j,
        fy = f * f * (3 - 2 * f),
        a = (j % n) * n,
        b = ((j + 1) % n) * n;
      for (let x = 0; x < S; x++) {
        const u = x * k,
          i = u | 0,
          g = u - i,
          fx = g * g * (3 - 2 * g),
          p = i % n,
          q = (i + 1) % n;
        const t = L[a + p] + (L[a + q] - L[a + p]) * fx,
          w = L[b + p] + (L[b + q] - L[b + p]) * fx;
        out[y * S + x] += (t + (w - t) * fy - 0.5) * amp;
      }
    }
  };
  const h = new Float32Array(S * S),
    g = new Float32Array(S * S);
  [
    [16, 0.5],
    [32, 0.5],
    [64, 0.6],
    [128, 0.7],
    [256, 0.8],
  ].forEach(([n, a], i) => oct(h, n, a, 77 + i * 13));
  [
    [4, 1],
    [8, 0.8],
    [16, 0.6],
    [32, 0.35],
    [64, 0.2],
  ].forEach(([n, a], i) => oct(g, n, a, 991 + i * 7));
  const d = new Uint8Array(S * S * 4),
    c = v => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x,
        r = y * S + ((x + 1) % S),
        u = ((y + 1) % S) * S + x;
      d[i * 4] = c(0.5 + h[i] * 0.42);
      d[i * 4 + 1] = c(0.5 + (h[i] - h[r]) * 0.9);
      d[i * 4 + 2] = c(0.5 + (h[i] - h[u]) * 0.9);
      d[i * 4 + 3] = c(0.5 + g[i] * 0.55);
    }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
export const detU = { uDet: { value: null } };
export function weather(m, { bump = 0.55, dirt = 1 } = {}) {
  if (m.userData.det) return;
  m.userData.det = 1;
  m.customProgramCacheKey = () => 'det' + bump + dirt;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, detU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDW;varying vec3 vDN;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n{vec4 dw=vec4(transformed,1.);vec3 dn=objectNormal;\n#ifdef USE_INSTANCING\ndw=instanceMatrix*dw;dn=mat3(instanceMatrix)*dn;\n#endif\nvDW=(modelMatrix*dw).xyz;vDN=mat3(modelMatrix)*dn;}',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vDW;varying vec3 vDN;uniform sampler2D uDet;vec4 dA,dB;vec3 dG;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{vec3 N=vDN/max(length(vDN),1e-4),w=pow(abs(N),vec3(4.));w/=max(w.x+w.y+w.z,1e-5);vec3 p=vDW;
vec4 x=texture2D(uDet,p.zy*.62),y=texture2D(uDet,p.xz*.62),z=texture2D(uDet,p.xy*.62);dA=x*w.x+y*w.y+z*w.z;dB=texture2D(uDet,p.zy*.071)*w.x+texture2D(uDet,p.xz*.071)*w.y+texture2D(uDet,p.xy*.071)*w.z;
dG=vec3(0.,x.g-.5,x.b-.5).zyx*vec3(0.,1.,1.)*w.x+vec3(y.g-.5,0.,y.b-.5)*w.y+vec3(z.g-.5,z.b-.5,0.)*w.z;
float side=1.-smoothstep(.3,.7,abs(N.y)),along=dot(p.xz,normalize(vec2(-N.z,N.x)+1e-4));
float st=texture2D(uDet,vec2(along*.33,p.y*.018)).a*.65+texture2D(uDet,vec2(along*1.1,p.y*.03)).a*.35;
float streak=smoothstep(.5,.78,st)*side*(.35+.65*smoothstep(.35,.7,dB.a)),low=smoothstep(1.5,0.,p.y)*side*smoothstep(.25,.75,dB.a*.6+dA.a*.4+smoothstep(.5,0.,p.y)*.35);
diffuseColor.rgb*=.90+.2*dA.r;diffuseColor.rgb*=.90+.2*dB.a;
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.57,.52),streak*.5*${dirt.toFixed(2)});diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.47,.38),low*.75*${dirt.toFixed(2)});}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(dA.r-.5)*.22+(dB.a-.5)*.2,.05,1.);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>\nnormal=normalize(normal+mat3(viewMatrix)*dG*${bump.toFixed(2)}*smoothstep(70.,12.,length(vViewPosition)));`,
      );
  };
  m.needsUpdate = true;
}
export function weatherAll(root) {
  const seen = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (seen.has(m)) continue;
      seen.add(m);
      if (!m.isMeshStandardMaterial || m.transparent || Object.hasOwn(m, 'onBeforeCompile') || m.emissiveMap) continue;
      const metal = m.metalness > 0.4,
        slick = m.roughness < 0.35;
      if (slick && metal) continue; // glass
      weather(m, { bump: slick ? 0.1 : metal ? 0.25 : 0.6, dirt: slick ? 0.3 : 1 });
    }
  });
}
