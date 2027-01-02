// 時間の流れ：約10分で朝→昼→夕方→夜（夏の昼が長い）
import * as THREE from './three.js';
import { farMat, cloudMats, lights } from './world.js';
import { cityNight } from './citytex.js';
import { MAT, CAST, wind, nightWin } from './assets.js';
import { sky } from './ground.js';
import { look } from './post.js';
import { PLACE, riverX, pondR, POND, waterAt, heightAt, clamp, smooth, rnd, tabi, indoors, FAR } from './terrain.js';

export const DAY = 600; // 1日の長さ（秒）
// 経過秒 → ゲーム内の時刻。朝8時から始まり、昼が長く、夜は短め
const MAP = [
  [0, 5],
  [45, 8],
  [350, 16],
  [490, 19.2],
  [600, 29]
];
export const weather = { rain: 0, on: false, rainbow: 0 }; // 夕立
export const time = {
  sec: 45,
  hour: 8,
  night: 0,
  evening: 0,
  morning: 0,
  noon: 0,
  set(h) {
    if (h < 5) h += 24;
    const i = Math.max(
      1,
      MAP.findIndex(m => m[1] >= h)
    );
    const [a, b] = MAP[i - 1],
      [c, d] = MAP[i];
    this.sec = a + ((h - b) / (d - b)) * (c - a);
  }
};
//        時刻  空の上    地平線    太陽光   強さ  環境光   強さ  遠山      雲
const KEY = [
  [5, 0x4a86c8, 0xf6cfae, 0xffc89c, 1.9, 0xc0d0f0, 2.0, 0x86a2c8, 0xffdcc8],
  [7, 0x2478d0, 0xb8def4, 0xffecc8, 4.2, 0xc8e2fa, 2.4, 0x74a4c4, 0xffffff],
  [9.3, 0x2070c6, 0x9ccff0, 0xfff4dc, 5.8, 0xc0e0ff, 2.7, 0x5c98c4, 0xffffff],
  [15, 0x2876ca, 0xa6d4f0, 0xfff0d0, 5.6, 0xc4e2fc, 2.6, 0x629cc4, 0xffffff],
  [17, 0x3c86cc, 0xf2d6a4, 0xffd494, 5.0, 0xeae0d4, 3.0, 0x8492a8, 0xffe8c0],
  [18.4, 0x5a5ca8, 0xffa066, 0xffa868, 4.2, 0xd8bcc8, 3.3, 0x806484, 0xffa07c],
  [19.4, 0x1c2a60, 0x74568a, 0x8886cc, 1.8, 0x7c8ac8, 3.1, 0x3a4078, 0x5c5480],
  [20.5, 0x0c1a40, 0x2a4270, 0x9ab4ec, 2.3, 0x6a88c8, 3.0, 0x1a2a54, 0x26325a],
  [27.5, 0x0e1c42, 0x2e4876, 0x9ab4ec, 2.2, 0x6a88c8, 3.0, 0x1e2e58, 0x2a3660],
  [29, 0x4a86c8, 0xf6cfae, 0xffc89c, 1.9, 0xc0d0f0, 2.0, 0x86a2c8, 0xffdcc8]
].map(k => k.map((v, i) => ([1, 2, 3, 5, 7, 8].includes(i) ? new THREE.Color(v) : v)));

// 襲来のときの空。k=0（ふだん）→1（その色に染まる）
const MC = {};
let CYC = null; // 不気味な ホタル（k=赤さ off=消える）と、きもだめしの 暗さ
export const firefly = { k: 0, off: 0 },
  gloom = { k: 0, want: 0 };
export const mood = {
  k: 0,
  want: 0,
  flash: 0,
  a: 0,
  s: null,
  tint: new THREE.Color(1, 1, 1),
  set(s) {
    this.s = s;
    for (const n of ['top', 'low', 'sun', 'hem', 'far', 'cloud']) MC[n] = new THREE.Color(s[n]);
    CYC = s.cyc?.map(c => c.map(v => new THREE.Color(v))) || null;
  },
  off() {
    this.want = 0;
  }
};
let scene, sun, hemi, dome, stars, glow, flies, pools;
export const uTime = { value: 0 };
const dir = new THREE.Vector3(),
  cV = new THREE.Vector3(),
  cA = new THREE.Color(),
  cB = new THREE.Color();

export function buildSky(s, sunLight, hemiLight) {
  scene = s;
  sun = sunLight;
  hemi = hemiLight;
  dome = new THREE.Mesh(
    new THREE.SphereGeometry(900, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        low: { value: new THREE.Color() },
        sd: { value: new THREE.Vector3() },
        sc: { value: new THREE.Color() },
        night: { value: 0 },
        ecl: { value: 0 },
        boil: { value: 0 },
        t: uTime,
        grey: { value: 0 },
        milky: { value: 0 }
      },
      vertexShader:
        'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 top,low,sd,sc; uniform float night,t,grey,ecl,boil,milky; varying vec3 d;
      float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 n=normalize(d); vec3 c=mix(low,top,pow(clamp(n.y*1.5,0.,1.),.6)); float a=max(dot(n,sd),0.);
      if(n.y>.02){ vec2 q=n.xz/(n.y+.12)*1.4+vec2(t*.004,0.); float w=ns(q*vec2(1.,2.6)+ns(q*2.)*1.5)*.5+ns(q*vec2(3.,7.))*.28+ns(q*vec2(8.,17.))*.14; w=smoothstep(.46,.86,w)*smoothstep(.02,.3,n.y)*(1.-night*.85); c=mix(c,mix(low,vec3(1.),.55)*(.75+.25*(1.-night)),w*.5*step(grey,.95)); }
      if(boil>.01&&n.y>0.){ vec2 q=n.xz/(n.y+.16)*1.1+vec2(t*.02,t*.045); float w=ns(q+ns(q*1.7+t*.03)*1.6)*.6+ns(q*3.1-t*.05)*.28+ns(q*7.)*.12; float e=smoothstep(.36,.72,w); c=mix(c,mix(top*.55,low*1.35,pow(1.-abs(w-.5)*2.,5.)),boil*smoothstep(0.,.14,n.y)*(.35+.6*e)); }
      c=mix(c,vec3(dot(c,vec3(.33)))*.8,grey); c+=sc*(pow(a,14.)*.16*(1.-night)+pow(a,180.)*.35)*(1.-grey); c=mix(c,mix(mix(sc*3.4+vec3(1.1,.85,.5),vec3(1.05,1.08,1.15),night),sc*1.5,boil),smoothstep(.9988,.9991,a)*(1.-grey)*(1.-boil*.6));
      if(ecl>.01){ float r=acos(clamp(a,0.,1.)); c+=vec3(1.,.55,.4)*exp(-max(0.,r-.075)*16.)*.9*ecl*step(.075,r); c=mix(c,vec3(0.),ecl*(1.-smoothstep(.073,.077,r))); }
      if(milky>.01&&n.y>-.05){ vec3 ax=normalize(vec3(.62,.34,-.7)); float q=dot(n,ax); vec2 m=vec2(atan(dot(n,normalize(cross(ax,vec3(0.,1.,0.)))),n.y)*3.,q*7.); float f=ns(m*1.4+ns(m*2.6)*1.3+t*.01)*.6+ns(m*5.)*.28+ns(m*13.)*.12; float b=exp(-q*q*26.); float dk=smoothstep(.42,.66,ns(m*vec2(1.3,2.6)+7.))*exp(-q*q*110.); float s=step(.985,hs(floor(m*vec2(30.,26.))))*b; c+=(mix(vec3(.16,.2,.46),vec3(.95,.84,.8),f*f)*b*f*(1.-dk*.75)*.62+s*.7)*milky*smoothstep(-.05,.2,n.y); }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    })
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  const sp = [];
  for (let i = 0; i < 700; i++) {
    const a = rnd(6.283),
      y = rnd(0.06, 1),
      r = Math.sqrt(1 - y * y);
    sp.push(Math.cos(a) * r * 850, y * 850, Math.sin(a) * r * 850);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(
    sg,
    new THREE.PointsMaterial({
      color: 0xffffff,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false
    })
  );
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  scene.add(stars);

  // 家や街灯のぼんやりした光
  const spot = blink =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: uTime, amt: { value: 0 }, h: { value: 500 }, odd: { value: 0 } },
      vertexShader: `attribute vec3 col; attribute float size; uniform float t,h,odd; varying vec3 c; varying float b;
      void main(){ c=mix(col,fract(position.x*.7)<.8?vec3(1.,.05,.1):vec3(.45,.08,1.),odd); vec3 p=position; ${blink ? `float k=position.x*3.1+position.z*1.7; p+=vec3(sin(t*.5+k),sin(t*.8+k*2.)*.5,cos(t*.43+k))*1.3; b=pow(max(0.,sin(t*1.5+k*5.*(1.-odd*.9))),2.);` : 'b=1.;'}
      vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(size*(1.+odd*1.1)*h/-m.z,${blink ? '90.' : '420.'}); b*=clamp((190.+m.z)/60.,0.,1.); }`,
      fragmentShader: `uniform float amt,odd; varying vec3 c; varying float b; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-r),2.2)*amt*b; if(a<.004) discard; gl_FragColor=vec4(c*a*${blink ? 'mix(2.6,1.25,odd)' : '.5'},1.); }`
    });
  const points = (list, blink) => {
    const g = new THREE.BufferGeometry(),
      p = [],
      c = [],
      z = [],
      C = new THREE.Color();
    for (const l of list) {
      p.push(l.x, l.y, l.z);
      C.set(l.color);
      c.push(C.r, C.g, C.b);
      z.push(l.size);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('col', new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(z, 1));
    const m = new THREE.Points(g, spot(blink));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  glow = points(lights, false);
  lit = L => {
    if (more) {
      scene.remove(more);
      more.geometry.dispose();
      more.material.dispose();
    }
    more = L.length ? points(L, false) : null;
  };
  // 蛍：川ぞいと田んぼ
  const f = [];
  for (let i = 0; i < 420; i++) {
    const u = rnd(-230, 245),
      k = i % 5,
      a = rnd(6.28),
      q = rnd(1, 1.5),
      [x, z] =
        k < 2
          ? [riverX(u) + rnd(-12, 12), u]
          : k < 4
            ? [POND.x + Math.cos(a) * POND.rx * q, POND.z + Math.sin(a) * POND.rz * q]
            : [rnd(-240, 200), rnd(95, 240)];
    f.push({
      x,
      y: Math.max(heightAt(x, z), k < 2 ? waterAt(200, z) : -99) + rnd(0.5, 2.6),
      z,
      size: 0.85,
      color: 0xc8ff5a
    });
  }
  flies = points(f, true);

  // 明かりが地面を照らす丸
  const pg = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2),
    pc = [];
  for (let i = 0; i < pg.attributes.position.count; i++) {
    const v = i ? 0 : 1;
    pc.push(v, v, v);
  }
  pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
  pools = new THREE.InstancedMesh(
    pg,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4
    }),
    lights.length
  );
  const m = new THREE.Matrix4();
  lights.forEach((l, i) => {
    m.makeScale(l.pool, 1, l.pool).setPosition(l.x, (l.py ?? heightAt(l.x, l.z)) + 0.12, l.z);
    pools.setMatrixAt(i, m);
    pools.setColorAt(i, cA.set(l.color));
  });
  pools.frustumCulled = false;
  scene.add(pools);
}

/* ---------- 夜の 窓あかり：店は 閉店で 消え、学校は 先生が 帰ると まっ暗、家は 1けんずつ 寝て いく ---------- */
// [x, z, 半分の はば, 半分の おくゆき, あかりを 消す 時刻, のこって いる 人の 窓の わりあい, その人が 帰る 時刻]
const P_ = PLACE,
  ZONES = [
    [P_.school.x, P_.school.z, 39, 9, 18, 0.1, 20.2],
    [P_.gym.x, P_.gym.z, 15, 17, 20.5, 0, 0],
    [P_.super.x, P_.super.z, 28, 13, 21, 0.12, 22],
    [P_.hall.x, P_.hall.z, 20, 10, 18, 0.16, 20.5],
    [P_.cars.x, P_.cars.z, 17, 9, 19.5, 0, 0],
    [P_.clubhouse.x, P_.clubhouse.z, 9, 10, 19, 0, 0],
    [P_.gas.x, P_.gas.z + 2, 12, 9, 21, 0, 0],
    [20, -23.5, 5.4, 5, 19.5, 0.35, 22.5], // 駄菓子屋（おくで くらして いる）
    [40, -23.5, 6.6, 5, 21, 0.3, 23],
    [P_.station.x, P_.station.z, 9, 6, 23.5, 0, 0]
  ],
  HOMES = [
    [18, 0.55],
    [19, 0.85],
    [21, 0.8],
    [22, 0.55],
    [23, 0.3],
    [24, 0.14],
    [25, 0.05],
    [28, 0.05],
    [29, 0.3]
  ];
export const homeLit = h => {
  const i = HOMES.findIndex(q => q[0] >= h);
  if (i <= 0) return i ? 0.3 : HOMES[0][1];
  const [a, u] = HOMES[i - 1],
    [b, v] = HOMES[i];
  return u + ((v - u) * (h - a)) / (b - a);
};
export const zoneLit = (i, h) => (h < ZONES[i][4] ? 1 : h < ZONES[i][6] ? ZONES[i][5] : 0);
let zoneK = '';
function windows(h, raid) {
  const on = ZONES.map((z, i) => zoneLit(i, h)),
    k = on.join();
  nightWin.hm.value = raid ? 1 : homeLit(h);
  if (k === zoneK) return;
  if (!zoneK) ZONES.forEach((z, i) => nightWin.zr.value[i].set(z[0], z[1], z[2], z[3]));
  zoneK = k;
  nightWin.zo.value = on;
  // 店さきの あかりと、地面を 照らす 丸も いっしょに 消す
  const S = glow.geometry.attributes.size;
  lights.forEach((l, i) => {
    const j = ZONES.findIndex(z => Math.abs(l.x - z[0]) < z[2] && Math.abs(l.z - z[1]) < z[3] + 3),
      b = j < 0 || on[j] >= 1 ? 1 : 0;
    S.setX(i, l.size * b);
    pools.setColorAt(i, cA.set(b ? l.color : 0));
  });
  S.needsUpdate = pools.instanceColor.needsUpdate = true;
}
let more = null,
  lit = () => {};
export const cityLights = L => lit(L); // 町づくりで ふえた 明かり
const DARK = new THREE.Color(0x14110d),
  BACK = new THREE.Color(),
  skyOf = (s, h, n) => (typeof s === 'function' ? s(h, n) : s);
let lastN = 0;
const dtReal = n => {
  const d = clamp(n - lastN, 0, 0.1);
  lastN = n;
  return d;
};
export const hourOf = sec => {
  const i = MAP.findIndex((m, k) => k && sec <= m[0]),
    [a, b] = MAP[i - 1],
    [c, d] = MAP[i];
  return b + ((sec - a) / (c - a)) * (d - b);
};
export function updateTime(dt, now, player, camera, height) {
  time.sec = (time.sec + dt) % DAY;
  const h = (time.hour = hourOf(time.sec));
  const night = (time.night = smooth(18.6, 19.8, h) * (1 - smooth(27.8, 28.9, h)));
  time.evening = smooth(16, 17, h) * (1 - smooth(19.3, 20, h));
  time.noon = smooth(7, 9, h) * (1 - smooth(16.3, 17.3, h));
  time.morning = 1 - smooth(8, 10, h);
  uTime.value = now;

  let k = 1;
  while (k < KEY.length - 1 && KEY[k][0] < h) k++;
  const A = KEY[k - 1],
    Z = KEY[k],
    t = clamp((h - A[0]) / (Z[0] - A[0])),
    mix = (out, n) => out.copy(A[n]).lerp(Z[n], t),
    num = n => A[n] + (Z[n] - A[n]) * t;
  const u = dome.material.uniforms;
  mix(u.top.value, 1);
  mix(u.low.value, 2);
  mix(sun.color, 3);
  u.sc.value.copy(sun.color);
  hemi.intensity = num(6);
  mix(hemi.color, 5);
  hemi.groundColor.copy(hemi.color).multiply(cA.set(0x8a8458));
  mix(farMat.color, 7).lerp(u.low.value, 0.3);
  for (const m of cloudMats) {
    mix(m.color, 8).multiplyScalar(1.25 - weather.rain * 0.7 - night * 0.15);
    m.opacity = 1 - night * 0.35;
  }
  const rain = weather.rain;
  u.grey.value = rain * 0.8;
  scene.fog.color.copy(u.low.value).lerp(u.top.value, 0.22);
  const lum = (scene.fog.color.r + scene.fog.color.g + scene.fog.color.b) / 3;
  scene.fog.color.lerp(cA.setScalar(lum * 0.8), rain * 0.7);
  scene.fog.density = 0.0018 + rain * 0.004;
  sky.top.value.copy(u.top.value).lerp(cA, rain * 0.7);
  sky.low.value.copy(u.low.value).lerp(cA, rain * 0.7);
  sky.sunCol.value.copy(sun.color).multiplyScalar(1 - rain);
  sky.amb.value = Math.max(0.12, 1 - night * 0.85) * (1 - rain * 0.35);
  wind.value = 1 + rain * 1.6;

  const Z_ = mood;
  Z_.k += clamp(Z_.want - Z_.k, -0.03, 0.012) * (dtReal(now) * 40);
  Z_.k = clamp(Z_.k);
  const K = Z_.s ? Z_.k : 0,
    ms = Z_.s || {};
  if (CYC && K > 0.001) {
    const t = now * 0.3,
      i = Math.floor(t),
      a = CYC[i % CYC.length],
      b = CYC[(i + 1) % CYC.length],
      f = smooth(0.15, 0.85, t - i);
    MC.top.lerpColors(a[0], b[0], f);
    MC.low.lerpColors(a[1], b[1], f);
    MC.sun.copy(MC.low).lerp(cA.setScalar(1), 0.5);
    MC.far.copy(MC.top).lerp(MC.low, 0.25);
  }
  if (ms.low) Z_.tint.copy(MC.low);
  Z_.flash = Math.max(0, Z_.flash - 0.06);
  if (K > 0.001) {
    u.top.value.lerp(MC.top, K);
    u.low.value.lerp(MC.low, K);
    u.sc.value.lerp(MC.sun, K * 0.62);
    hemi.color.lerp(cA.copy(MC.hem).lerp(cB.setScalar((MC.hem.r + MC.hem.g + MC.hem.b) / 3), 0.72), K);
    hemi.groundColor.lerp(cA.multiplyScalar(0.42), K);
    hemi.intensity += (ms.hemI - hemi.intensity) * K;
    farMat.color.lerp(MC.far, K);
    for (const m of cloudMats) {
      m.color.lerp(MC.cloud, K);
      m.opacity *= Math.max(0, 1 - K * 1.06);
    }
    scene.fog.color.lerp(cA.copy(MC.low).lerp(MC.top, 0.45), K);
    scene.fog.density += ((ms.fogD || 0.003) * 0.55 - scene.fog.density) * K;
    sky.top.value.lerp(MC.top, K);
    sky.low.value.lerp(MC.low, K);
    sky.sunCol.value.lerp(MC.sun, K);
    u.grey.value *= 1 - K;
  }
  u.boil.value = ms.milky ? K * 0.25 : K;
  u.milky.value = Math.max(night * 0.55 * (1 - K) * (1 - rain), ms.milky ? K * 1.5 : 0);
  u.ecl.value = ms.eclipse ? K : 0;
  hemi.intensity += Z_.flash * 5 * (Math.random() > 0.3 ? 1 : 0.2);
  gloom.k += clamp(gloom.want - gloom.k, -0.02, 0.02);
  const gk = gloom.k;
  if (gk > 0.001) {
    hemi.intensity *= 1 - gk * 0.45;
    scene.fog.color.lerp(cA.setRGB(0.012, 0.006, 0.018), gk);
    scene.fog.density += 0.032 * gk;
    u.top.value.multiplyScalar(1 - gk * 0.75);
    u.low.value.multiplyScalar(1 - gk * 0.75);
  }
  // 太陽（昼）と月（夜）。入れかわる瞬間は光を弱める
  const isDay = h < 19.3 && h >= 5,
    p = isDay ? (h - 4.6) / 14.9 : (h - 18.6) / 11;
  const ang = Math.PI * p,
    el = Math.sin(ang) * (isDay ? 1.05 : 0.75);
  dir.set(Math.cos(ang), Math.max(0.03, el), 0.42).normalize();
  if (K > 0.001)
    dir
      .lerp(
        cV.set(
          Math.sin(mood.a) * 0.7 - Math.cos(mood.a) * 0.55,
          ms.eclipse ? 0.55 : 0.48,
          Math.cos(mood.a) * 0.7 + Math.sin(mood.a) * 0.55
        ),
        K
      )
      .normalize(); // 襲来のときは、敵の背に陽がある
  u.sd.value.copy(dir);
  sky.sunDir.value.copy(dir);
  u.night.value = isDay ? 0 : 1;
  sun.intensity =
    num(4) * (1 - weather.rain * 0.85) * clamp(Math.abs(h - 19.3) * 3) * clamp(Math.abs(h - 29) * 3 + 0.25);
  if (K > 0.001) {
    sun.color.lerp(MC.sun, K * 0.62);
    sun.intensity += (ms.sunI - sun.intensity) * K;
  }
  sun.intensity *= 1 - gk * 0.5;
  if (dir.y < 0.2) dir.setY(0.2).normalize();
  const q = (110 / sun.shadow.mapSize.x) * 2,
    ya = Math.atan2(player.x - camera.position.x, player.z - camera.position.z),
    sx = Math.round((player.x + Math.sin(ya) * 34) / q) * q,
    sz = Math.round((player.z + Math.cos(ya) * 34) / q) * q; // 見ている方向へずらして、遠くまで影を出す
  sun.target.position.set(sx, player.y, sz);
  sun.position.copy(sun.target.position).addScaledVector(dir, 120);
  sun.target.updateMatrixWorld();

  const inn = indoors(player.x), // 建物の中：外の光は使わず、部屋の灯りだけ
    town = player.x < 900,
    // 町の外の 場所が きめた 空（ほら穴・雲の上・宇宙）。なければ 町と 同じ 空
    T = player.x > FAR ? skyOf(tabi.d?.sky, h, night) : null;
  if (inn) {
    const e = clamp(night * 1.2);
    hemi.color.set(0xfff6e8).lerp(cA.set(0xffe2b4), e);
    hemi.groundColor.set(0xd2c8ba);
    hemi.intensity = 3.9 - e * 0.7;
    sun.color.set(0xfff4e0);
    sun.intensity = 1.9;
    dir.set(0.35, 1, 0.45).normalize();
    sun.target.position.set(player.x, 0, player.z);
    sun.position.copy(sun.target.position).addScaledVector(dir, 60);
    sun.target.updateMatrixWorld();
    scene.fog.density = 0;
    sky.amb.value = 0.8;
  }
  if (T) {
    if (T.hemi) {
      hemi.color.set(T.hemi[0]);
      hemi.groundColor.set(T.hemi[1]);
      hemi.intensity = T.hemi[2];
    }
    if (T.sun) {
      sun.color.set(T.sun[0]);
      sun.intensity = T.sun[1];
      if (T.sun[2]) {
        dir.set(...T.sun[2]).normalize();
        sun.position.copy(sun.target.position).addScaledVector(dir, 120);
      }
    }
    if (T.top !== undefined) {
      u.top.value.set(T.top);
      u.low.value.set(T.low);
      sky.top.value.copy(u.top.value);
      sky.low.value.copy(u.low.value);
    }
    if (T.fog) {
      scene.fog.color.set(T.fog[0]);
      scene.fog.density = T.fog[1];
    }
    if (T.grey !== undefined) u.grey.value = T.grey;
    if (T.milky !== undefined) u.milky.value = T.milky;
    if (T.amb !== undefined) sky.amb.value = T.amb;
  }
  if (inn && gk > 0.001) {
    hemi.intensity *= 1 - gk * 0.42;
    hemi.color.lerp(cA.set(0x8fa4d8), gk);
    hemi.groundColor.lerp(cA.set(0x6a3a40), gk);
    sun.intensity *= 1 - gk * 0.6;
    sun.color.lerp(cA.set(0x7a90d8), gk);
  }
  dome.visible = stars.visible = !inn && T?.back === undefined;
  scene.background = inn ? DARK : T?.back !== undefined ? BACK.set(T.back) : null;
  const lamp = inn
    ? 1
    : (T?.lamp ?? Math.max(smooth(17.8, 19, h) * (1 - smooth(28, 29, h)), K > 0.5 ? (K - 0.5) * 1.8 : 0));
  MAT.shoji.emissiveIntensity = lamp * 1.1;
  MAT.glass.emissiveIntensity = lamp * 0.75;
  MAT.glowbox.emissiveIntensity = lamp * 2.2;
  MAT.vending.emissiveIntensity = 0.2 + lamp * 1.1;
  if (inn) {
    // 窓の 外の 明るさ：昼は 空の 色、夕方は オレンジ、夜は こん色
    const n = smooth(17.8, 19.4, h) * (1 - smooth(28.2, 29, h)),
      e = smooth(16.4, 18, h) * (1 - smooth(18.4, 19.4, h));
    MAT.winsky.color.setRGB(1 - n * 0.93 + e * 0.12, 1 - n * 0.9 - e * 0.28, 1 - n * 0.8 - e * 0.5);
  }
  for (const n of CAST) MAT['p_' + n].emissiveIntensity = Math.max(0.25, sky.amb.value);
  for (const n of ['carbody', 'glass2', 'hull', 'glassufo', 'glass'])
    MAT[n].reflectivity = MAT[n].userData.r * sky.amb.value;
  if (more) {
    more.material.uniforms.amt.value = lamp;
    more.material.uniforms.h.value = height;
    more.visible = lamp > 0.01 && town;
  }
  windows(h, K > 0.3);
  cityNight(lamp * (K > 0.3 ? 1 : 0.25 + 0.75 * Math.min(1, homeLit(h) * 1.2)), sky.amb.value);
  glow.material.uniforms.amt.value = lamp;
  glow.visible = pools.visible = lamp > 0.01 && town;
  pools.material.color.setScalar(lamp * 0.11);
  flies.material.uniforms.amt.value = night * (1 - firefly.off) * (1 + firefly.k * 0.5);
  flies.material.uniforms.odd.value = firefly.k;
  flies.visible = night > 0.02 && town;
  glow.material.uniforms.h.value = flies.material.uniforms.h.value = height;
  const sn = T?.stars ?? Math.max(night * (1 - K), ms.night ? K : 0);
  stars.material.opacity = sn * 0.9;
  stars.visible = sn > 0.02 && !inn && T?.back === undefined;
  look.sat = 1 - 0.3 * sn;
  look.haze = 1 - 0.35 * time.evening;
  dome.position.copy(camera.position);
  stars.position.copy(camera.position);
}
export function clockText(hour = time.hour) {
  const m = Math.floor(hour * 6) * 10,
    h = Math.floor(m / 60) % 24;
  const n = hour < 10 ? '朝' : hour < 16 ? '昼' : hour < 19.2 ? '夕方' : '夜';
  return `${n}　${h}:${String(m % 60).padStart(2, '0')}`;
}
