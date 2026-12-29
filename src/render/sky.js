// Sky dome with drifting clouds, sun light and image-based lighting.
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
export const TIMES = {
  morning: {
    name: 'Morning class',
    el: 32,
    az: 118,
    top: 0x2f78c4,
    hor: 0xcfe3ee,
    sun: 0xfff0d2,
    power: 3.6,
    hemi: 0.55,
    env: 0.62,
    fog: 0xc9dbe4,
    cloud: 0xffffff,
    cover: 0.5,
  },
  midday: {
    name: 'Midday heat',
    el: 62,
    az: 170,
    top: 0x1f69bd,
    hor: 0xc4dcea,
    sun: 0xfffaf0,
    power: 4.0,
    hemi: 0.6,
    env: 0.66,
    fog: 0xc4d8e4,
    cloud: 0xffffff,
    cover: 0.44,
  },
  sunset: {
    name: 'Golden evening',
    el: 11,
    az: 262,
    top: 0x35568f,
    hor: 0xf6b878,
    sun: 0xffbd7c,
    power: 3.9,
    hemi: 1.15,
    env: 1.15,
    fog: 0xe4b48e,
    cloud: 0xffd2ab,
    cover: 0.56,
  },
  rain: {
    name: 'After rain',
    el: 38,
    az: 128,
    top: 0x4b7eab,
    hor: 0xd6e2e6,
    sun: 0xfff1da,
    power: 3.1,
    hemi: 0.7,
    env: 0.74,
    fog: 0xcad7dc,
    cloud: 0xe9eef2,
    cover: 0.72,
    wet: 0.8,
  },
};
export function makeSky(renderer, scene, shadowSize) {
  const U = {
    top: { value: new THREE.Color() },
    hor: { value: new THREE.Color() },
    sunC: { value: new THREE.Color() },
    cloud: { value: new THREE.Color() },
    sunD: { value: new THREE.Vector3() },
    t: { value: 0 },
    cover: { value: 0.5 },
    disc: { value: 1 },
  };
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: U,
    vertexShader:
      'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,cloud,sunD;uniform float t,cover,disc;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float f(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62));float s=max(dot(v,sunD),0.);
c+=sunC*(pow(s,6.)*.10+pow(s,60.)*.22);
if(v.y>.015){vec2 p=v.xz/(v.y+.16)*1.25+t*.004;float k=f(p),k2=f(p+sunD.xz*.16);float a=smoothstep(1.-cover,1.-cover+.24,k)*smoothstep(.015,.16,v.y);
float lit=clamp(.62+(k-k2)*2.4,0.,1.);vec3 q=mix(cloud*vec3(.66,.71,.79),cloud*1.06,lit)+sunC*pow(s,10.)*.25;c=mix(c,q,a*.92);}
c+=sunC*disc*smoothstep(.99965,.9999,s)*9.;
gl_FragColor=vec4(v.y<0.?mix(hor,hor*vec3(.62,.6,.5),smoothstep(0.,-.12,v.y)):c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);
  const sun = new SunLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 2.6;
  scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8b7d60, 0.5);
  scene.add(hemi);
  scene.fog = new THREE.FogExp2(0xffffff, 0.00095);
  const pm = new THREE.PMREMGenerator(renderer),
    D = new THREE.Vector3();
  let env;
  return {
    dome,
    sun,
    set(k) {
      const T = TIMES[k],
        e = (T.el * Math.PI) / 180,
        z = (T.az * Math.PI) / 180;
      D.set(Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e));
      U.top.value.set(T.top);
      U.hor.value.set(T.hor);
      U.sunC.value.set(T.sun);
      U.cloud.value.set(T.cloud);
      U.sunD.value.copy(D);
      U.cover.value = T.cover;
      sun.position.copy(D).multiplyScalar(100);
      sun.color.set(T.sun);
      sun.intensity = T.power;
      hemi.color.set(T.top).lerp(new THREE.Color(0xffffff), 0.55);
      hemi.intensity = T.hemi;
      scene.fog.color.set(T.fog);
      const s = new THREE.Scene(),
        c = new THREE.Mesh(dome.geometry, m),
        tm = renderer.toneMapping;
      renderer.toneMapping = THREE.NoToneMapping;
      U.disc.value = 0;
      s.add(c);
      const old = env;
      env = pm.fromScene(s, 0, 0.1, 1000);
      U.disc.value = 1;
      renderer.toneMapping = tm;
      scene.environment = env.texture;
      scene.environmentIntensity = T.env;
      old?.dispose();
    },
    update(time) {
      U.t.value = time;
    },
  };
}
