// 時間の流れ：約10分で朝→昼→夕方→夜
import * as THREE from './three.js';
import { windowMat, signMat, waterMat, paddyMat, farMat, cloudMat, lights } from './world.js';
import { riverZ, heightAt, clamp, smooth, rnd } from './terrain.js';

export const DAY = 600;            // 1日の長さ（秒）
// 経過秒 → ゲーム内の時刻。朝150秒・昼180秒・夕方130秒・夜140秒
const MAP = [[0, 5], [150, 10], [330, 16], [460, 19.2], [600, 29]];
export const time = {
  sec: 28, hour: 6, night: 0, evening: 0, morning: 0, noon: 0,
  set(h) { if (h < 5) h += 24; const i = Math.max(1, MAP.findIndex(m => m[1] >= h)); const [a, b] = MAP[i - 1], [c, d] = MAP[i]; this.sec = a + (h - b) / (d - b) * (c - a); }
};
//        時刻  空の上    地平線    太陽光   強さ  環境光   強さ  遠山      雲
const KEY = [
  [5,    0x5a7fb5, 0xf6c9a8, 0xffc9a0, 1.2, 0xc8d0f0, 1.5, 0x8f9fc0, 0xffd8c8],
  [7,    0x6db4e2, 0xe4eee0, 0xffedc8, 2.1, 0xd4e8ff, 2.0, 0x8fb2c8, 0xfff8ee],
  [11,   0x3f9ce0, 0xc6e6f2, 0xfff6e0, 2.8, 0xd4ecff, 1.8, 0x80aacb, 0xffffff],
  [15,   0x4a9fdc, 0xd4e8e8, 0xfff0cc, 2.6, 0xd8e8f8, 1.7, 0x86a9c4, 0xffffff],
  [17,   0x6d9ccb, 0xffd49a, 0xffc070, 2.4, 0xf4dcc8, 1.4, 0xa0909c, 0xffe0b0],
  [18.4, 0x6a5f9c, 0xff8f56, 0xff8448, 1.8, 0xd8a8b0, 1.1, 0x805f80, 0xff9a78],
  [19.4, 0x232c5c, 0x7a5a86, 0x8a86c8, .7,  0x7480b8, 1.25, 0x363a62, 0x62587c],
  [20.5, 0x0a1230, 0x223458, 0x93aee8, .75, 0x6a80b8, 1.35, 0x16213f, 0x2a3656],
  [27.5, 0x0c1636, 0x2a3c62, 0x93aee8, .7,  0x6a80b8, 1.35, 0x1a2746, 0x2e3a5c],
  [29,   0x5a7fb5, 0xf6c9a8, 0xffc9a0, 1.2, 0xc8d0f0, 1.5, 0x8f9fc0, 0xffd8c8]
].map(k => k.map((v, i) => [1, 2, 3, 5, 7, 8].includes(i) ? new THREE.Color(v) : v));

let scene, sun, hemi, dome, stars, glow, flies, pools;
export const uTime = { value: 0 };
const dir = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color();

export function buildSky(s, sunLight, hemiLight) {
  scene = s; sun = sunLight; hemi = hemiLight;
  dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sd: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, night: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,low,sd,sc; uniform float night; varying vec3 d;
      void main(){ vec3 n=normalize(d); vec3 c=mix(low,top,pow(clamp(n.y*1.5,0.,1.),.6)); float a=max(dot(n,sd),0.);
      c+=sc*(pow(a,14.)*.22*(1.-night)+pow(a,180.)*.4); c=mix(c,mix(vec3(1.,.96,.84),vec3(.95,.96,1.),night),smoothstep(.9988,.9991,a));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);

  const sp = [];
  for (let i = 0; i < 700; i++) { const a = rnd(6.283), y = rnd(.06, 1), r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  stars.frustumCulled = false; stars.renderOrder = -9; scene.add(stars);

  // 家や街灯のぼんやりした光
  const spot = (blink) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: uTime, amt: { value: 0 }, h: { value: 500 } },
    vertexShader: `attribute vec3 col; attribute float size; uniform float t,h; varying vec3 c; varying float b;
      void main(){ c=col; vec3 p=position; ${blink ? `float k=position.x*3.1+position.z*1.7; p+=vec3(sin(t*.5+k),sin(t*.8+k*2.)*.5,cos(t*.43+k))*1.3; b=pow(max(0.,sin(t*1.5+k*5.)),2.);` : 'b=1.;'}
      vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*h/-m.z,${blink ? '60.' : '420.'}); b*=clamp((190.+m.z)/60.,0.,1.); }`,
    fragmentShader: `uniform float amt; varying vec3 c; varying float b; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.2)*amt*b; if(a<.004) discard; gl_FragColor=vec4(c*a*${blink ? '2.2' : '.7'},1.); }`
  });
  const points = (list, blink) => {
    const g = new THREE.BufferGeometry(), p = [], c = [], z = [], C = new THREE.Color();
    for (const l of list) { p.push(l.x, l.y, l.z); C.set(l.color); c.push(C.r, C.g, C.b); z.push(l.size); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(z, 1));
    const m = new THREE.Points(g, spot(blink)); m.frustumCulled = false; scene.add(m); return m;
  };
  glow = points(lights, false);
  // 蛍：川ぞいと田んぼ
  const f = [];
  for (let i = 0; i < 420; i++) {
    const x = rnd(-215, 215), river = i % 4 !== 0, z = river ? riverZ(x) + rnd(-10, 10) : rnd(72, 185);
    f.push({ x, y: Math.max(heightAt(x, z), -.7) + rnd(.5, 2.6), z, size: .85, color: 0xc8ff5a });
  }
  flies = points(f, true);

  // 明かりが地面を照らす丸
  const pg = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), pc = [];
  for (let i = 0; i < pg.attributes.position.count; i++) { const v = i ? 0 : 1; pc.push(v, v, v); }
  pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
  pools = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), lights.length);
  const m = new THREE.Matrix4();
  lights.forEach((l, i) => { m.makeScale(l.pool, 1, l.pool).setPosition(l.x, (l.py ?? heightAt(l.x, l.z)) + .12, l.z); pools.setMatrixAt(i, m); pools.setColorAt(i, cA.set(l.color)); });
  pools.frustumCulled = false; scene.add(pools);
}

export function updateTime(dt, now, player, camera, height) {
  time.sec = (time.sec + dt) % DAY;
  const i = MAP.findIndex((m, k) => k && time.sec <= m[0]), [a, b] = MAP[i - 1], [c, d] = MAP[i];
  const h = time.hour = b + (time.sec - a) / (c - a) * (d - b);
  const night = time.night = smooth(18.6, 19.8, h) * (1 - smooth(27.8, 28.9, h));
  time.evening = smooth(16, 17, h) * (1 - smooth(19.3, 20, h));
  time.noon = smooth(7, 9, h) * (1 - smooth(16.3, 17.3, h));
  time.morning = 1 - smooth(8, 10, h);
  uTime.value = now;

  let k = 1; while (k < KEY.length - 1 && KEY[k][0] < h) k++;
  const A = KEY[k - 1], Z = KEY[k], t = clamp((h - A[0]) / (Z[0] - A[0])), mix = (out, n) => out.copy(A[n]).lerp(Z[n], t), num = n => A[n] + (Z[n] - A[n]) * t;
  const u = dome.material.uniforms;
  mix(u.top.value, 1); mix(u.low.value, 2); mix(sun.color, 3); u.sc.value.copy(sun.color);
  hemi.intensity = num(6); mix(hemi.color, 5); hemi.groundColor.copy(hemi.color).multiply(cA.set(0xb0a878));
  mix(farMat.color, 7).lerp(u.low.value, .3); mix(cloudMat.color, 8); cloudMat.emissive.copy(cloudMat.color); cloudMat.emissiveIntensity = .45 * (1 - night * .5);
  scene.fog.color.copy(u.low.value).lerp(u.top.value, .12);

  // 太陽（昼）と月（夜）。入れかわる瞬間は光を弱める
  const isDay = h < 19.3 && h >= 5, p = isDay ? (h - 4.6) / 14.9 : (h - 18.6) / 11;
  const ang = Math.PI * p, el = Math.sin(ang) * (isDay ? 1.05 : .75);
  dir.set(Math.cos(ang), Math.max(.03, el), .42).normalize();
  u.sd.value.copy(dir); u.night.value = isDay ? 0 : 1;
  sun.intensity = num(4) * clamp(Math.abs(h - 19.3) * 3) * clamp(Math.abs(h - 29) * 3 + .25);
  if (dir.y < .2) dir.setY(.2).normalize();
  const q = 80 / 1024 * 2, sx = Math.round(player.x / q) * q, sz = Math.round(player.z / q) * q;
  sun.target.position.set(sx, player.y, sz); sun.position.copy(sun.target.position).addScaledVector(dir, 120); sun.target.updateMatrixWorld();

  const lamp = smooth(17.8, 19, h) * (1 - smooth(28, 29, h));
  windowMat.emissiveIntensity = lamp * .95; signMat.emissiveIntensity = .12 + lamp * .7;
  glow.material.uniforms.amt.value = lamp; glow.visible = pools.visible = lamp > .01;
  pools.material.color.setScalar(lamp * .3);
  flies.material.uniforms.amt.value = night; flies.visible = night > .02;
  glow.material.uniforms.h.value = flies.material.uniforms.h.value = height;
  stars.material.opacity = night * .9; stars.visible = night > .02;
  waterMat.color.set(0x6fb4c8).lerp(cB.copy(u.low.value), .4);
  paddyMat.color.set(0x84b49a).lerp(cB, .3);
  dome.position.copy(camera.position); stars.position.copy(camera.position);
}
export function clockText() {
  const m = Math.floor(time.hour * 6) * 10, h = Math.floor(m / 60) % 24;
  const n = time.hour < 10 ? '朝' : time.hour < 16 ? '昼' : time.hour < 19.2 ? '夕方' : '夜';
  return `${n}　${h}:${String(m % 60).padStart(2, '0')}`;
}
