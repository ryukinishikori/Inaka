// 火花・しぶき・波紋・雨・虹・打ち上げ花火
import * as THREE from './three.js';
import { time, weather } from './daynight.js';
import { sky } from './ground.js';
import { sfx } from './audio.js';
import { waterAt, tabi } from './terrain.js';
import { later } from './timer.js';
const N = 2200,
  P = new Float32Array(N * 3),
  V = new Float32Array(N * 3),
  C = new Float32Array(N * 3),
  L = new Float32Array(N * 2),
  K = new Float32Array(N * 3);
let next = 0,
  pts,
  rings = [],
  rain,
  bow,
  scene;
const PN = 420,
  pP = new Float32Array(PN * 3),
  pC = new Float32Array(PN * 3),
  pL = new Float32Array(PN * 3),
  pV = new Float32Array(PN * 3);
let pi = 0,
  smoke;
const col = new THREE.Color(),
  rr = (a, b) => a + Math.random() * (b - a);
export function initFx(s) {
  scene = s;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('col', new THREE.BufferAttribute(C, 3));
  g.setAttribute('lf', new THREE.BufferAttribute(L, 2));
  pts = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { h: { value: 500 } },
      vertexShader:
        'attribute vec3 col; attribute vec2 lf; uniform float h; varying vec3 c; void main(){ c=col*clamp(lf.x*2.,0.,1.); vec4 m=viewMatrix*vec4(position,1.); gl_Position=lf.x>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); gl_PointSize=clamp(lf.y*h/-m.z,1.5,60.); }',
      fragmentShader:
        'varying vec3 c; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(c*(a*a+pow(a,6.)*1.5),1.); }'
    })
  );
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pP, 3));
  sg.setAttribute('col', new THREE.BufferAttribute(pC, 3));
  sg.setAttribute('lf', new THREE.BufferAttribute(pL, 3));
  smoke = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { h: { value: 500 }, amb: sky.amb },
      vertexShader:
        'attribute vec3 col; attribute vec3 lf; uniform float h; varying vec3 c; varying float a; void main(){ c=col; float k=clamp(lf.x/lf.z,0.,1.); a=k*k*.5*min(1.,(1.-k)*9.); vec4 m=viewMatrix*vec4(position,1.); gl_Position=lf.x>0.?projectionMatrix*m:vec4(2.,2.,2.,1.); gl_PointSize=clamp(lf.y*(1.6-k)*h/-m.z,2.,190.); }',
      fragmentShader:
        'varying vec3 c; varying float a; uniform float amb; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float n=.85+.15*sin(q.x*17.+q.y*11.); gl_FragColor=vec4(c*(.75-q.y*.5)*amb,a*smoothstep(1.,.25,r)*n); }'
    })
  );
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  scene.add(smoke);
  const rg = new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(
      rg,
      new THREE.MeshBasicMaterial({ color: 0xdfeef0, transparent: true, opacity: 0, depthWrite: false })
    );
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
    rings.push({ m, t: 9, k: 1 });
  }
  const rp = [],
    n = 1100;
  for (let i = 0; i < n; i++) {
    const x = rr(0, 26),
      y = rr(0, 14),
      z = rr(0, 26);
    rp.push(x, y, z, 0, x, y, z, 1);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute(
    'position',
    new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(rp), 4), 3, 0)
  );
  r.setAttribute('e', new THREE.InterleavedBufferAttribute(r.attributes.position.data, 1, 3));
  rain = new THREE.LineSegments(
    r,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } },
      vertexShader:
        'attribute float e; uniform float t; uniform vec3 c; void main(){ vec3 s=vec3(26.,14.,26.); vec3 p=position; p.y-=t*17.; p.x+=t*1.2; p=c+mod(p-c+s*.5,s)-s*.5; p.y+=e*.55; p.x-=e*.04; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform float a; void main(){ gl_FragColor=vec4(.8,.86,.9,a*.34); }'
    })
  );
  rain.frustumCulled = false;
  rain.renderOrder = 4;
  scene.add(rain);
  bow = new THREE.Mesh(
    new THREE.RingGeometry(330, 372, 90, 1, 0, Math.PI),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { a: { value: 0 } },
      vertexShader:
        'varying vec3 q; void main(){ q=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 q; uniform float a; void main(){ float k=(length(q.xy)-330.)/42.; vec3 c=clamp(abs(mod((1.-k)*.78*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); float e=smoothstep(0.,.18,k)*smoothstep(1.,.82,k)*smoothstep(0.,120.,q.y); gl_FragColor=vec4(c*e*a*.26,1.); }'
    })
  );
  bow.frustumCulled = false;
  bow.renderOrder = -5;
  scene.add(bow);
}
// 真夏の 雪（たのまれた ときだけ つくる）
let snow = null;
function makeSnow() {
  const n = 2600,
    a = new Float32Array(n * 3).map(() => Math.random() * 40);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  snow = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } },
      vertexShader:
        'uniform float t; uniform vec3 c; varying float k; void main(){ vec3 s=vec3(30.,16.,30.); vec3 p=position; float h=fract(position.x*3.7+position.z); p.y-=t*(1.1+h*.7); p.x+=sin(t*.8+position.z)*.7+t*.3; p.z+=cos(t*.6+position.x)*.6; p=c+mod(p-c+s*.5,s)-s*.5; vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp((44.+h*44.)/max(.6,-q.z),2.5,34.); k=smoothstep(15.,9.,-q.z); }',
      fragmentShader:
        'uniform float a; varying float k; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,a*k*.9*smoothstep(.5,.2,r)); }'
    })
  );
  snow.frustumCulled = false;
  snow.renderOrder = 4;
  rain.parent.add(snow);
}
export function spark(x, y, z, vx, vy, vz, c, life, size, grav = 9.8, drag = 0) {
  const i = next;
  next = (next + 1) % N;
  P.set([x, y, z], i * 3);
  V.set([vx, vy, vz], i * 3);
  col.set(c);
  C.set([col.r, col.g, col.b], i * 3);
  L.set([life, size], i * 2);
  K.set([grav, drag, 1 / life], i * 3);
}
export function puff(x, y, z, size, life, c) {
  const i = pi;
  pi = (pi + 1) % PN;
  pP.set([x, y, z], i * 3);
  col.set(c);
  pC.set([col.r, col.g, col.b], i * 3);
  pL.set([life, size, life], i * 3);
  pV.set([rr(-0.6, 0.6) * size * 0.4, rr(0.3, 0.9) * Math.min(1.5, size * 0.6), rr(-0.6, 0.6) * size * 0.4], i * 3);
}
export function splash(x, z, k = 1, y = waterAt(x, z)) {
  for (let i = 0; i < 26 * k; i++) {
    const a = Math.random() * 6.28,
      r = rr(0.3, 1.6) * Math.sqrt(k);
    spark(x, y, z, Math.cos(a) * r, rr(1, 3.4) * Math.sqrt(k), Math.sin(a) * r, 0x9ab4bc, rr(0.3, 0.7), 0.06);
  }
  ring(x, z, k, y);
}
export function ring(x, z, k = 1, y = waterAt(x, z)) {
  let b = rings[0];
  for (const r of rings) if (r.t > b.t) b = r;
  b.t = 0;
  b.k = k;
  b.m.position.set(x, y + 0.02, z);
  b.m.visible = true;
}
const shells = [];
let fwT = 0,
  done = null;
const HUE = [0xff5a4a, 0xffc04a, 0x7affa0, 0x6ab8ff, 0xd890ff, 0xfff0c0];
export function burst(x, y, z, k = 1, n = 150, sz = 2.1) {
  const c = HUE[(Math.random() * 6) | 0],
    c2 = HUE[(Math.random() * 6) | 0],
    willow = Math.random() < 0.3;
  for (let i = 0; i < n; i++) {
    const u = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996,
      q = Math.sqrt(1 - u * u),
      s = (i % 3 === 0 ? 17 : 30) * k * rr(0.93, 1.05);
    spark(
      x,
      y,
      z,
      Math.cos(a) * q * s,
      u * s,
      Math.sin(a) * q * s,
      willow ? 0xffb050 : i % 3 ? c : c2,
      willow ? rr(2.4, 3.4) : rr(1.5, 2.2) * (n < 150 ? 0.6 : 1),
      sz,
      willow ? 5.5 : 3.4,
      0.9
    );
  }
}
export function updateFx(dt, now, cam, h) {
  pts.material.uniforms.h.value = h;
  for (let i = 0; i < N; i++) {
    if (L[i * 2] <= 0) continue;
    const j = i * 3,
      d = 1 - Math.min(1, K[j + 1] * dt);
    L[i * 2] -= dt;
    V[j] *= d;
    V[j + 1] = V[j + 1] * d - K[j] * dt;
    V[j + 2] *= d;
    P[j] += V[j] * dt;
    P[j + 1] += V[j + 1] * dt;
    P[j + 2] += V[j + 2] * dt;
  }
  smoke.material.uniforms.h.value = h;
  let any = false;
  for (let i = 0; i < PN; i++) {
    if (pL[i * 3] <= 0) continue;
    any = true;
    const j = i * 3;
    pL[j] -= dt;
    for (let k = 0; k < 3; k++) {
      pP[j + k] += pV[j + k] * dt;
      pV[j + k] *= 1 - Math.min(1, dt * 0.9);
    }
  }
  smoke.visible = any;
  if (any) for (const n of ['position', 'col', 'lf']) smoke.geometry.attributes[n].needsUpdate = true;
  for (const n of ['position', 'col', 'lf']) pts.geometry.attributes[n].needsUpdate = true;
  for (const r of rings)
    if (r.m.visible) {
      r.t += dt;
      const s = (0.15 + r.t * 1.1) * r.k;
      r.m.scale.set(s, 1, s);
      r.m.material.opacity = Math.max(0, 0.5 - r.t * 0.42) * sky.amb.value;
      if (r.t > 1.2) r.m.visible = false;
    }
  // 夕立：1日1回、60%の確率で 14:20 ごろ
  const hr = time.hour;
  if (hr < 14) weather.today = undefined;
  else if (weather.today === undefined) weather.today = Math.random() < 0.6;
  // 雲の 上の 役場で たのんだ 天気（js/kumo.js）
  const od = weather.left > 0 && weather.force == null ? weather.order : null;
  if (od && !tabi.d) weather.left -= dt;
  const want = weather.force ?? (od ? (od === 'ame' ? 1 : 0) : weather.today && hr > 14.3 && hr < 15.5 ? 1 : 0);
  if (want && weather.rain < 0.05 && !weather.said) {
    weather.said = true;
    sfx('thunder');
  }
  if (!want) weather.said = false;
  weather.rain += (want - weather.rain) * (1 - Math.exp(-dt * 0.7));
  weather.wet = Math.max(weather.rain, (weather.wet || 0) - dt * 0.02);
  weather.rainbow =
    Math.max(0, Math.min(1, weather.wet * 2.2)) * (1 - Math.min(1, weather.rain * 2)) * (hr > 15 && hr < 17.8 ? 1 : 0);
  if (od === 'niji' && hr > 6 && hr < 18.5) weather.rainbow = Math.max(weather.rainbow, 0.9);
  if (weather.bow) weather.rainbow = Math.max(weather.rainbow, 0.9);
  const roof = tabi.d?.roof; // ほら穴・雲の上・宇宙では ふらない
  rain.visible = weather.rain > 0.03 && !roof;
  rain.material.uniforms.t.value = now % 1000;
  rain.material.uniforms.c.value.copy(cam);
  rain.material.uniforms.a.value = weather.rain;
  weather.snow = (weather.snow || 0) + ((od === 'yuki' ? 1 : 0) - (weather.snow || 0)) * (1 - Math.exp(-dt * 0.7));
  if (weather.snow > 0.02 && !snow) makeSnow();
  if (snow) {
    snow.visible = weather.snow > 0.02 && !roof && cam.x < 900;
    snow.material.uniforms.t.value = now % 1000;
    snow.material.uniforms.c.value.copy(cam);
    snow.material.uniforms.a.value = weather.snow;
  }
  bow.visible = weather.rainbow > 0.01 && !roof;
  bow.material.uniforms.a.value = weather.rainbow * (weather.niji ? 0.25 : 1);
  bow.position.set(cam.x + 560, -70, cam.z - 330);
  bow.lookAt(cam.x, -70, cam.z);
  // 夜の花火大会 19:50〜22:30
  if (hr > 19.8 && hr < 22.5 && weather.rain < 0.2) {
    fwT -= dt;
    if (fwT < 0) {
      fwT = rr(0.5, 1.7);
      const x = rr(-110, 110),
        z = 330 + rr(-20, 20);
      shells.push({ x, z, y: 30, top: rr(88, 132), t: 0 });
      if (Math.random() < 0.5) sfx('whistle');
    }
  }
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i];
    s.t += dt / 1.3;
    const y = 30 + (s.top - 30) * (1 - (1 - Math.min(1, s.t)) ** 2);
    spark(s.x, y, s.z, rr(-1, 1), -4, 0, 0xffc890, 0.4, 1.3, 2);
    if (s.t >= 1) {
      burst(s.x, s.top, s.z, rr(0.8, 1.25));
      later(0.9, () => sfx('boom', 0.8));
      shells.splice(i, 1);
    }
  }
}
