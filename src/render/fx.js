// Post-processing in one place: ambient occlusion, volumetric sun shafts, bloom, motion blur, colour grade, planar mirror.
import * as THREE from 'three';

export const TIERS = {
  low: { dpr: 1, shadow: 1024, range: 90, msaa: 0, post: false },
  medium: { dpr: 1.25, shadow: 2048, range: 140, msaa: 4, post: true, ao: 8 },
  high: { dpr: 1.5, shadow: 2048, range: 190, msaa: 4, post: true, ao: 11, vol: 14, blur: 9, mirror: 0.5 },
  ultra: { dpr: 2, shadow: 4096, range: 240, msaa: 4, post: true, ao: 16, vol: 26, blur: 13, mirror: 0.75 },
};
export const GRADES = {
  // lift, gain, saturation, contrast, exposure, shaft strength
  morning: { lift: [0.004, 0.006, 0.014], gain: [1.03, 1.0, 0.96], sat: 1.08, con: 1.05, exp: 0.92, vol: 0.5 },
  midday: { lift: [0, 0.002, 0.006], gain: [1.01, 1.0, 0.98], sat: 1.06, con: 1.07, exp: 0.84, vol: 0.28 },
  sunset: { lift: [0.012, 0.004, 0.02], gain: [1.05, 0.99, 0.93], sat: 1.0, con: 1.03, exp: 1.2, vol: 1.0 },
  rain: { lift: [0.0, 0.006, 0.014], gain: [0.98, 1.0, 1.03], sat: 1.04, con: 1.07, exp: 0.98, vol: 0.55 },
};
// Shared by the wet-surface shader in ground.js
export const mirrorU = {
  uMirror: { value: null },
  uMirM: { value: new THREE.Matrix4() },
  uWet: { value: 0 },
  uMirOn: { value: 0 },
  uTime: { value: 0 },
};

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = `varying vec2 u;uniform sampler2D tD;uniform mat4 iP,iV;uniform vec2 px;
vec3 vp(vec2 c){vec4 p=iP*vec4(vec3(c,texture2D(tD,c).r)*2.-1.,1.);return p.xyz/p.w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

export class FX {
  constructor(renderer, scene, camera) {
    Object.assign(this, {
      r: renderer,
      scene,
      camera,
      prev: new THREE.Matrix4(),
      size: new THREE.Vector2(),
      blurAmt: 1,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.oc = new THREE.OrthographicCamera();
    this.vcam = new THREE.PerspectiveCamera();
    this.first = true;
  }
  mat(fs, uniforms, defines = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: VS,
      fragmentShader: fs,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }
  configure(tier, sun) {
    const T = (this.T = TIERS[tier]),
      r = this.r;
    this.dispose();
    this.sun = sun;
    this.first = true;
    const pr = Math.min(devicePixelRatio || 1, T.dpr);
    r.setPixelRatio(pr);
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = T.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    const W = Math.max(2, Math.floor(innerWidth * pr)),
      H = Math.max(2, Math.floor(innerHeight * pr)),
      hf = { type: THREE.HalfFloatType, depthBuffer: false };
    this.W = W;
    this.H = H;
    mirrorU.uMirOn.value = T.mirror ? 1 : 0;
    if (T.mirror) {
      this.mir = new THREE.WebGLRenderTarget((W * T.mirror) | 0, (H * T.mirror) | 0, { type: THREE.HalfFloatType });
      mirrorU.uMirror.value = this.mir.texture;
    }
    if (!T.post) return;
    this.A = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: T.msaa });
    this.A.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    const w = W >> 1,
      h = H >> 1;
    this.B = new THREE.WebGLRenderTarget(w, h, hf);
    this.C = new THREE.WebGLRenderTarget(w, h, hf);
    this.mips = [];
    for (let i = 0; i < 5; i++)
      this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)), hf));
    const D = { value: this.A.depthTexture },
      iP = { value: this.camera.projectionMatrixInverse },
      iV = { value: this.camera.matrixWorld },
      px = { value: new THREE.Vector2(1 / W, 1 / H) };
    this.U = {
      P: { value: this.camera.projectionMatrix },
      sm: { value: null },
      sM: { value: null },
      sC: { value: null },
      sd: { value: new THREE.Vector3() },
      grade: {},
    };
    this.mAO = this.mat(
      HEAD +
        `uniform mat4 P;uniform vec3 sd;
#if VOL
uniform highp sampler2DShadow sm;uniform mat4 sM[2];uniform vec4 sC[2];
#endif
void main(){float d=texture2D(tD,u).r;vec3 p=vp(u);float n=ign(gl_FragCoord.xy),ao=1.,vol=0.;
if(d<1.&&-p.z<160.){vec2 e=px*1.5;vec3 r=vp(u+vec2(e.x,0.))-p,l=p-vp(u-vec2(e.x,0.)),t=vp(u+vec2(0.,e.y))-p,b=p-vp(u-vec2(0.,e.y));
vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));float R=1.1,rs=min(.16,R*P[1][1]/(-p.z)*.5),s=0.;
for(int i=0;i<AO;i++){float a=(float(i)+n)/float(AO),th=float(i)*2.399+n*6.283;vec2 c=u+vec2(cos(th)*px.x/px.y,sin(th))*a*rs;vec3 v=vp(c)-p;float vv=dot(v,v);s+=max(0.,dot(v,N)-.012*-p.z*.12-.02)/(vv+.04)*smoothstep(R*R*2.,0.,vv);}
ao=clamp(1.-s*1.7/float(AO),0.,1.);ao=mix(ao,1.,smoothstep(90.,160.,-p.z));}
#if VOL
{vec3 o=iV[3].xyz,w=(iV*vec4(p,1.)).xyz-o;float L=min(length(w),95.);vec3 dir=normalize(w);float cz=-normalize(p).z,st=L/float(VOL);
for(int i=0;i<VOL;i++){float t=(float(i)+n)*st,z=t*cz;vec3 q=o+dir*t;int k=z<sC[0].y?0:1;vec4 c=sM[k]*vec4(q,1.);c.xyz/=c.w;float lit=texture(sm,vec3(c.xy,c.z-.0004));vol+=lit*exp(-max(q.y,0.)*.045)*st;}
float g=.72,co=dot(dir,sd);vol*=.0052*((1.-g*g)/pow(1.+g*g-2.*g*co,1.5)*.5+.28);}
#endif
gl_FragColor=vec4(ao,vol,min(-p.z,500.),1.);}`,
      { tD: D, iP, iV, px, P: this.U.P, sd: this.U.sd, sm: this.U.sm, sM: this.U.sM, sC: this.U.sC },
      { AO: T.ao, VOL: T.vol || 0 },
    );
    this.mBl = this.mat(
      `varying vec2 u;uniform sampler2D t;uniform vec2 dir;void main(){vec4 c=texture2D(t,u);float W=1.;vec2 s=c.rg;for(int i=-4;i<=4;i++){if(i==0)continue;vec4 q=texture2D(t,u+dir*float(i));float w=exp(-abs(q.b-c.b)/(.06*c.b+.05))*(1.-abs(float(i))/5.5);s+=q.rg*w;W+=w;}gl_FragColor=vec4(s/W,c.b,1.);}`,
      { t: { value: null }, dir: { value: new THREE.Vector2() } },
    );
    this.mDn = this.mat(
      `varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float th;vec3 s(vec2 p){vec3 q=texture2D(t,p).rgb;return any(isnan(q))?vec3(0.):min(q,vec3(40.));}void main(){vec3 c=s(u)*4.;c+=s(u+px)+s(u-px)+s(u+vec2(px.x,-px.y))+s(u-vec2(px.x,-px.y));c/=8.;c=min(c,vec3(24.));if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.2,l);}gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } },
    );
    this.mUp = this.mat(
      `varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 a=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=texture2D(t,u+a*px).rgb*2.+texture2D(t,u+vec2(a.x*2.*float(i%2),a.y*2.*float((i+1)%2))*px).rgb;}gl_FragColor=vec4(c/12.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() } },
    );
    this.mUp.blending = THREE.AdditiveBlending;
    this.mUp.transparent = true;
    this.mOut = this.mat(
      HEAD +
        `uniform sampler2D tA,tB,tG;uniform mat4 pv;uniform vec3 pl,lift,gain,sunC;uniform vec4 q;uniform float mb,vs,time,plr;
vec3 aces(vec3 c){c/=.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec3 c;vec3 v=vp(u);
#if BLUR
vec4 w=iV*vec4(v,1.);vec4 o=pv*w;vec2 vel=(u-(o.xy/o.w*.5+.5))*mb;vel*=smoothstep(plr,plr+1.4,distance(w.xyz,pl));float l=length(vel);vel*=min(1.,.045/max(l,1e-5));
if(l>.0006){c=vec3(0.);float n=ign(gl_FragCoord.xy)-.5;for(int i=0;i<BLUR;i++)c+=min(texture2D(tA,u-vel*((float(i)+.5+n)/float(BLUR)-.5)).rgb,vec3(30.));c/=float(BLUR);}else c=texture2D(tA,u).rgb;
#else
c=texture2D(tA,u).rgb;
#endif
if(any(isnan(c)))c=vec3(.2);vec4 b=texture2D(tB,u);c*=mix(1.,b.r,.82);c+=sunC*b.g*vs;c+=texture2D(tG,u).rgb*.05;
c=aces(c*q.z);c=pow(c,vec3(1./2.2));c=c*gain+lift*(1.-c);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,q.x);c=mix(c,c*c*(3.-2.*c),(q.y-1.)*4.);
vec2 k=u-.5;c*=1.-dot(k,k)*.34;c+=(ign(gl_FragCoord.xy+fract(time)*61.)-.5)/200.;gl_FragColor=vec4(c,1.);}`,
      {
        tD: D,
        iP,
        iV,
        px,
        tA: { value: this.A.texture },
        tB: { value: this.B.texture },
        tG: { value: this.mips[0].texture },
        pv: { value: this.prev },
        pl: { value: new THREE.Vector3() },
        plr: { value: 2 },
        lift: { value: new THREE.Vector3() },
        gain: { value: new THREE.Vector3(1, 1, 1) },
        sunC: { value: new THREE.Color() },
        q: { value: new THREE.Vector4(1, 1, 1, 0) },
        mb: { value: 1 },
        vs: { value: 1 },
        time: { value: 0 },
      },
      { BLUR: T.blur || 0 },
    );
    if (this.g) this.grade(this.g);
  }
  grade(k) {
    this.g = k;
    const G = GRADES[k];
    this.r.toneMappingExposure = G.exp;
    if (!this.mOut) return;
    const u = this.mOut.uniforms;
    u.lift.value.set(...G.lift);
    u.gain.value.set(...G.gain);
    u.q.value.set(G.sat, G.con, G.exp, 0);
    u.vs.value = G.vol;
  }
  pass(m, rt) {
    this.quad.material = m;
    this.r.setRenderTarget(rt);
    this.r.render(this.quad, this.oc);
  }
  render(dt, time, focus, radius) {
    const { r, scene, camera, T } = this;
    r.info.reset();
    mirrorU.uTime.value = time;
    if (T.mirror && mirrorU.uWet.value > 0.02) {
      // scene mirrored in the ground plane
      const v = this.vcam,
        p = camera.position,
        d = new THREE.Vector3();
      camera.updateMatrixWorld();
      camera.getWorldDirection(d);
      v.position.set(p.x, -p.y, p.z);
      v.up.set(0, 1, 0);
      v.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z);
      v.projectionMatrix.copy(camera.projectionMatrix);
      v.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      v.updateMatrixWorld();
      mirrorU.uMirM.value
        .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(v.projectionMatrix)
        .multiply(v.matrixWorldInverse);
      const wet = mirrorU.uWet.value,
        au = r.shadowMap.autoUpdate;
      mirrorU.uWet.value = 0;
      mirrorU.uMirror.value = null;
      if (!this.first) r.shadowMap.autoUpdate = false;
      r.setRenderTarget(this.mir);
      r.render(scene, v);
      r.shadowMap.autoUpdate = au;
      mirrorU.uWet.value = wet;
      mirrorU.uMirror.value = this.mir.texture;
    }
    if (!T.post) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      this.first = false;
      return;
    }
    r.setRenderTarget(this.A);
    r.render(scene, camera);
    const sh = this.sun.shadow;
    if (T.vol && sh.map?.depthTexture) {
      this.U.sm.value = sh.map.depthTexture;
      this.U.sM.value = sh._matrices;
      this.U.sC.value = sh._cascadeData;
    }
    this.U.sd.value.copy(this.sun.position).normalize();
    if (!T.vol || sh.map?.depthTexture) {
      this.pass(this.mAO, this.B);
      const b = this.mBl.uniforms;
      b.t.value = this.B.texture;
      b.dir.value.set(1 / this.B.width, 0);
      this.pass(this.mBl, this.C);
      b.t.value = this.C.texture;
      b.dir.value.set(0, 1 / this.B.height);
      this.pass(this.mBl, this.B);
    }
    const dn = this.mDn.uniforms,
      up = this.mUp.uniforms,
      M = this.mips;
    let src = this.A;
    M.forEach((m, i) => {
      dn.t.value = src.texture;
      dn.px.value.set(1 / src.width, 1 / src.height);
      dn.th.value = i ? 0 : 1.6;
      this.pass(this.mDn, m);
      src = m;
    });
    const ac = r.autoClear;
    r.autoClear = false;
    for (let i = M.length - 1; i > 0; i--) {
      up.t.value = M[i].texture;
      up.px.value.set(0.5 / M[i].width, 0.5 / M[i].height);
      this.pass(this.mUp, M[i - 1]);
    }
    r.autoClear = ac;
    const o = this.mOut.uniforms;
    o.time.value = time;
    o.pl.value.set(...focus);
    o.plr.value = radius;
    o.mb.value = this.first ? 0 : Math.min(1.2, (0.5 * 0.0167) / Math.max(dt, 0.004)) * this.blurAmt;
    o.sunC.value.copy(this.sun.color);
    this.pass(this.mOut, null);
    this.prev.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.first = false;
  }
  dispose() {
    for (const t of [this.A, this.B, this.C, this.mir, ...(this.mips || [])]) t?.dispose();
    for (const m of [this.mAO, this.mBl, this.mDn, this.mUp, this.mOut]) m?.dispose();
    this.A = this.B = this.C = this.mir = this.mOut = null;
    this.mips = [];
    mirrorU.uMirror.value = null;
  }
}

export class Particles {
  // tyre dust, drifting leaves and light motes in a single draw call
  constructor(scene, n = 420, leaves = 150) {
    this.n = n;
    this.leaves = leaves;
    this.i = leaves;
    const g = (this.g = new THREE.BufferGeometry());
    this.p = new Float32Array(n * 3).fill(-99);
    this.c = new Float32Array(n * 4);
    this.s = new Float32Array(n * 2);
    this.v = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('col', new THREE.BufferAttribute(this.c, 4));
    g.setAttribute('sz', new THREE.BufferAttribute(this.s, 2));
    this.U = { h: { value: 800 }, sun: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.U,
      vertexShader:
        'attribute vec4 col;attribute vec2 sz;varying vec4 c;varying float a;uniform float h;void main(){c=col;a=sz.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(sz.x*h/-p.z,h*.5);}',
      fragmentShader:
        'varying vec4 c;varying float a;uniform vec3 sun;void main(){vec2 q=gl_PointCoord-.5;float k;if(a>0.){float s=sin(a),o=cos(a);q=vec2(q.x*o-q.y*s,q.x*s+q.y*o);k=step(length(q*vec2(1.,2.1+1.6*abs(sin(a*.7)))),.46);}else k=pow(max(0.,1.-length(q)*2.),1.4);if(k*c.a<.01)discard;gl_FragColor=vec4(c.rgb*sun,k*c.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.o = new THREE.Points(g, m);
    this.o.frustumCulled = false;
    this.o.renderOrder = 5;
    scene.add(this.o);
  }
  puff(x, y, z, vx, vz, size, a, col = [0.62, 0.53, 0.4]) {
    const i = this.i;
    this.i = i + 1 >= this.n ? this.leaves : i + 1;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, 0.5 + Math.random() * 0.5, vz], i * 3);
    this.c.set([...col, a], i * 4);
    this.s.set([size, 0], i * 2);
    this.life[i] = a;
  }
  update(dt, t, x, z, zones) {
    const { p, v, c, s, life } = this;
    for (let i = this.leaves; i < this.n; i++)
      if (life[i] > 0) {
        life[i] -= dt * 0.42;
        c[i * 4 + 3] = Math.max(0, life[i]);
        s[i * 2] += dt * 1.5;
        for (let k = 0; k < 3; k++) p[i * 3 + k] += v[i * 3 + k] * dt;
        v[i * 3] *= 1 - dt;
        v[i * 3 + 2] *= 1 - dt;
      }
    for (let i = 0; i < this.leaves; i++) {
      const k = i * 3;
      p[k + 1] -= dt * (0.5 + (i % 5) * 0.08);
      p[k] += Math.sin(t * 1.3 + i) * dt * 0.5;
      p[k + 2] += Math.cos(t * 1.1 + i * 2) * dt * 0.5;
      s[i * 2 + 1] = 1 + ((t * (1 + (i % 3)) + i) % 6.28);
      if (p[k + 1] < 0.05) {
        const f = zones[i % zones.length],
          a = Math.random() * 6.28,
          r = Math.sqrt(Math.random()) * f[2];
        p[k] = f[0] + Math.cos(a) * r;
        p[k + 1] = 2 + Math.random() * 7;
        p[k + 2] = f[1] + Math.sin(a) * r;
        s[i * 2] = 0.09 + Math.random() * 0.06;
        const g = Math.random();
        c.set([0.45 + g * 0.25, 0.42 + g * 0.1, 0.12, 1], i * 4);
      }
    }
    for (const n in this.g.attributes) this.g.attributes[n].needsUpdate = true;
  }
}
