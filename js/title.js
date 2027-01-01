// はじめの 画面：夕方の 田んぼ道。平和な はずの 山の むこうに、襲来する なにかの 大きな 影が 見える
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { drawKaiju } from './foes.js';
import { player } from './player.js';
import { heightAt } from './terrain.js';
import { time } from './daynight.js';
import { farMat } from './world.js';
import { LS } from './store.js';
import { view } from './view.js';

const V3 = THREE.Vector3,
  HOUR = 18.15, // 夕日が 山に かかる ころ
  SPOT = { x: 60, z: 160, a: -1.2 }, // 田んぼ道に 立つ ところと、見ている 向き
  FAR = 712, // 影は、遠くの 山なみ 2まい（660 と 780）の あいだに 立つ
  STEP = 3.4, // 1歩に かかる 秒数
  KINDS = ['giant', 'kaiju', 'ship', 'dokuro'];
const h1 = document.querySelector('#title h1');
let root = null,
  show = null,
  sec0 = 0,
  t = 0,
  foot = 0,
  glow = [],
  birds = null;

/* ---------- 影の 色：下は もやに とけて、夕日の がわの ふちだけ 光る ---------- */
const U = { uLow: { value: new THREE.Color() }, uRim: { value: new THREE.Color() }, uSun: { value: new V3() } };
const shade = new THREE.MeshBasicMaterial({ fog: false });
shade.onBeforeCompile = s => {
  Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader
    .replace('void main() {', 'varying float vTY; varying vec3 vTN, vTV;\nvoid main() {')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
    vTY = (modelMatrix * vec4(transformed, 1.)).y;
    #ifdef USE_SKINNING
      vec3 tn = objectNormal;
    #else
      vec3 tn = normal;
    #endif
    vTN = normalize(normalMatrix * tn);
    vTV = normalize(-mvPosition.xyz);`
    );
  s.fragmentShader = s.fragmentShader
    .replace('void main() {', 'uniform vec3 uLow, uRim, uSun; varying float vTY; varying vec3 vTN, vTV;\nvoid main() {')
    .replace(
      '#include <opaque_fragment>',
      `vec3 tn = normalize(vTN) * (gl_FrontFacing ? 1. : -1.);
      outgoingLight = mix(uLow, outgoingLight, smoothstep(30., 230., vTY));
      outgoingLight += uRim * pow(1. - abs(dot(tn, normalize(vTV))), 2.5) * smoothstep(-.1, .7, dot(tn, uSun));
      #include <opaque_fragment>`
    );
};
const paint = o =>
  o.traverse(m => {
    if (!m.isMesh) return;
    m.material = shade;
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
  });
// まん中が 明るく、はしへ きえる 光
const soft = (geo, k) => {
  const p = geo.attributes.position,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const v = k(p.getX(i), p.getY(i));
    c.push(v, v, v);
  }
  return geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
};
const light = (parent, x, y, z, r, c) => {
  const m = new THREE.Mesh(
    soft(new THREE.RingGeometry(0, r, 16, 4), (a, b) => Math.max(0, 1 - Math.hypot(a, b) / r) ** 1.6 * 2.4),
    new THREE.MeshBasicMaterial({
      color: c,
      vertexColors: true,
      fog: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })
  );
  m.position.set(x, y, z);
  m.frustumCulled = false;
  parent.add(m);
  glow.push(m);
  return m;
};

/* ---------- 4しゅるいの 影。k=歩きの すすみぐあい ---------- */
const NIGHT = new THREE.Color(0.01, 0.002, 0.035);
const MAKE = {
  giant(g) {
    const r = new Rig('giant', { shadow: false });
    r.root.scale.setScalar(226);
    g.add(r.root);
    paint(r.root);
    for (const s of [-1, 1]) light(g, s * 7.4, 351, 66, 8, 0xffb45a);
    return (dt, k) => {
      r.phase = k * Math.PI;
      r.set(
        {
          ...POSE.idle(t * 0.4),
          lu: -0.3 + Math.sin(k * Math.PI) * 0.22,
          ru: -0.3 - Math.sin(k * Math.PI) * 0.22,
          tx: 0.16,
          hx: 0.2
        },
        3,
        dt
      );
      r.apply();
      g.rotation.z = Math.sin(k * Math.PI) * 0.03;
    };
  },
  kaiju(g) {
    const q = new THREE.Group(),
      P = [];
    q.scale.setScalar(38);
    g.add(q);
    const add = (n, i) => {
      const m = model(n, q);
      m.matrixAutoUpdate = false;
      (P[i] ||= []).push(m);
    };
    ['body', 'jaw', 'tail', 'leg', 'leg', 'arm', 'arm'].forEach((n, i) => add('kaiju_' + n, [0, 1, 2, 3, 3, 4, 4][i]));
    paint(q);
    for (const s of [-1, 1]) light(g, s * 8, 326, 112, 8, 0x7affd0);
    const I = new THREE.Matrix4();
    return (dt, k) => {
      const n = [0, 0, 0, 0, 0];
      drawKaiju(I, k * Math.PI, 0.16 + Math.max(0, Math.sin(t * 0.7)) * 0.3, (i, m) => P[i][n[i]++].matrix.copy(m));
      g.rotation.z = Math.sin(k * Math.PI) * 0.03;
    };
  },
  ship(g) {
    const m = model('mothership', g);
    m.scale.setScalar(7);
    paint(m);
    const cone = new THREE.Mesh(
      soft(new THREE.CylinderGeometry(16, 62, 250, 24, 6, true), (a, b) => (b + 125) / 250),
      new THREE.MeshBasicMaterial({
        color: 0xbfffe0,
        vertexColors: true,
        fog: false,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      })
    );
    cone.position.y = -128;
    cone.frustumCulled = false;
    g.add(cone);
    const S = [0, 1, 2, 3, 4, 5].map(i => light(g, 0, 0, 0, 10 + (i % 3) * 3, i % 2 ? 0xff8a5a : 0x9affe0));
    return () => {
      g.position.y = 300 + Math.sin(t * 0.5) * 5;
      m.rotation.y = t * 0.12;
      g.rotation.z = Math.sin(t * 0.4) * 0.04;
      cone.material.opacity = 0.4 + Math.sin(t * 3) * 0.06;
      S.forEach((q, i) => {
        const a = t * (0.35 + i * 0.05) + i * 1.9;
        q.position.set(
          Math.cos(a) * (150 + i * 26),
          24 + Math.sin(t * 1.3 + i * 2) * 26 - i * 9,
          Math.sin(a) * 60 + 70
        );
      });
    };
  },
  dokuro(g) {
    const q = new THREE.Group();
    q.scale.setScalar(39);
    g.add(q);
    model('ribcage', q);
    const sk = model('skull', q),
      j = model('skulljaw', sk);
    sk.position.set(0, 6.9, 0.1);
    sk.scale.setScalar(1.25);
    j.position.set(0, -0.12, 0.02);
    const A = [1, -1].map(s => {
      const a = model('bonearm', q),
        h = model('bonehand', a);
      a.position.set(s * 1.75, 5.4, 0.1);
      h.position.y = -3;
      h.scale.setScalar(1.25);
      a.rotation.order = h.rotation.order = 'YXZ';
      return [a, h, s];
    });
    paint(q);
    for (const s of [-1, 1]) light(sk, s * 0.25, 0.02, 1, 0.3, 0x7ac4ff);
    return (dt, k) => {
      sk.rotation.set(-0.05 + Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.4) * 0.22, Math.sin(k * Math.PI) * 0.06);
      j.rotation.x = 0.1 + Math.max(0, Math.sin(t * 7)) * 0.16 * (Math.sin(t * 0.8) > 0.3 ? 1 : 0.1);
      for (const [a, h, s] of A) {
        const w = Math.sin(t * 0.8 + s);
        a.rotation.set(-0.62 + w * 0.12, s * 0.2, s * 0.62);
        h.rotation.set(-0.35 - w * 0.35, 0, 0);
      }
      g.rotation.z = Math.sin(k * Math.PI) * 0.02;
    };
  }
};

/* ---------- 山から にげてくる 鳥 ---------- */
const N = 14,
  M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new V3(),
  S = new V3();
function flock() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 0, 0, -0.35, 1.5, 0, -0.2], 3));
  const m = new THREE.InstancedMesh(
    g,
    new THREE.MeshBasicMaterial({ color: 0x2c2036, fog: true, side: THREE.DoubleSide }),
    N * 2
  );
  m.frustumCulled = false;
  return m;
}
function fly(c) {
  for (let i = 0; i < N; i++) {
    const T = 15,
      u = ((t + i * 0.16 + (i % 4) * 0.5) % T) / T,
      a = SPOT.a + 0.2 - u * 0.95 + Math.sin(i * 7.3) * 0.06,
      d = 190 - u * 60 + (i % 5) * 7,
      f = Math.sin(t * 9 + i * 1.7) * 0.7;
    P.set(c.x + Math.sin(a) * d, 34 + u * 26 + Math.sin(i * 4.1) * 7 + Math.sin(t + i) * 1.2, c.z + Math.cos(a) * d);
    for (const s of [0, 1]) {
      Q.setFromEuler(E.set(0, a - 1.9 + (s ? Math.PI : 0), (s ? -1 : 1) * 0 + f, 'YXZ'));
      birds.setMatrixAt(i * 2 + s, M.compose(P, Q, S.setScalar(1.25)));
    }
  }
  birds.instanceMatrix.needsUpdate = true;
}

export function initTitle(scene, kind) {
  const n = LS.get('natsu-title', 0); // ひらく たびに、ちがう ものが 来る
  LS.set('natsu-title', (n + 1) % KINDS.length);
  root = new THREE.Group();
  glow = [];
  const g = new THREE.Group();
  root.add(g, (birds = flock()));
  root.userData.g = g;
  show = MAKE[kind || KINDS[n % KINDS.length] || 'giant'](g);
  scene.add(root);
  sec0 = time.sec;
  time.set(HOUR);
  player.pos.set(SPOT.x, heightAt(SPOT.x, SPOT.z), SPOT.z);
  player.face = SPOT.a + 0.05;
  t = foot = 0;
}
// 毎フレーム：カメラと 影を うごかす
export function updateTitle(dt, camera) {
  t += dt;
  const k = t / STEP,
    p = player.pos,
    a = SPOT.a,
    wide = Math.min(1, view.w / view.h / 2.16),
    b = a + 0.17 + Math.sin(t * 0.05) * 0.012; // 見ている 向き（影は まん中より 左）
  const down = Math.max(0, 1 - (k % 1) * 4); // 足が ついた ときの ゆれ
  camera.position.set(
    p.x - Math.sin(a) * 5.4 - Math.cos(a) * 1.7 + Math.sin(t * 0.11) * 0.15,
    p.y + 1.5 + Math.sin(t * 50) * 0.012 * down,
    p.z - Math.cos(a) * 5.4 + Math.sin(a) * 1.7
  );
  camera.lookAt(
    camera.position.x + Math.sin(b) * 100,
    camera.position.y + 13 + (1 - wide) * 4,
    camera.position.z + Math.cos(b) * 100
  );
  const g = root.userData.g,
    q = a + 0.27 - Math.sin(t * 0.02) * 0.02;
  g.position.set(camera.position.x + Math.sin(q) * FAR, -6, camera.position.z + Math.cos(q) * FAR);
  g.rotation.y = q + Math.PI;
  show(dt, k);
  shade.color.copy(farMat.color).multiplyScalar(0.05).add(NIGHT);
  U.uLow.value.copy(farMat.color).multiplyScalar(0.86);
  U.uRim.value.setRGB(1.1, 0.5, 0.2);
  U.uSun.value.set(-0.75, 0.35, -0.2).normalize();
  const e = 0.72 + Math.sin(t * 1.7) * 0.28;
  for (const m of glow) m.material.opacity = e;
  fly(camera.position);
  if (Math.floor(k) > foot) {
    foot = Math.floor(k);
    h1.classList.remove('hit');
    void h1.offsetWidth;
    h1.classList.add('hit'); // 足音で、題名の 字が びくっと はねる
  }
}
export function endTitle() {
  if (!root) return;
  root.parent.remove(root);
  root.traverse(o => {
    if (o.isInstancedMesh || o.material?.transparent) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  shade.dispose();
  root = show = birds = null;
  glow = [];
  time.sec = sec0;
}
