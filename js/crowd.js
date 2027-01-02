// 村の 人たち（名まえの ない 人）：道を 歩く人、畑しごと、立ち話、草とり。町が 大きくなると、信号待ちや 店の 列も。
// 1人ずつ 骨で 動かすと 重いので、歩く 形を 絵（テクスチャ）に やきつけて、まとめて かく
import * as THREE from './three.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MAT, PEOPLE, model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { ROADS, CROSS, FIELDS, HOUSES } from './map.js';
import { roadDist, props } from './world.js';
import { heightAt, PLACE } from './terrain.js';
import { surfaceAt, wallAt } from './physics.js';
import { player, cam } from './player.js';
import { time, weather } from './daynight.js';
import { quality } from './ground.js';
import { room } from './rooms.js';
import { alert, TOOL } from './villagers.js';
import { rank, isBuilt } from './city.js';

const CITY = ['machi1', 'machi2', 'machi3', 'machi4'],
  FARM = ['ossan', 'obasan', 'baa'], // 村の 人
  BODY = [...CITY, ...FARM],
  MANY = [15, 24, 38, 58, 90], // 町の 大きさごとの 人数（歩く人）
  WF = 16, // 歩きの 1しゅうきを 何枚に わけるか
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  SHIRT = [
    0xffffff, 0xffffff, 0xe8f0ff, 0x8fb4d8, 0x3f5f8c, 0xd8636a, 0xf0c95c, 0x6f9f78, 0x2c3038, 0xb79fd0, 0xe79f6a,
    0x58a7a8
  ];
let scene,
  state = 0, // 0=まだ 1=よみこみ中 2=やきつけ中 3=できた
  baker = null,
  M = [], // 体ごとの まとめて かく 形
  LANE = [],
  SUM = 0,
  W = [], // 歩く人
  S = [], // 立っている人・ならぶ人
  X = [], // 横断歩道
  KASA = null;

/* ---------- 形を やきつける ---------- */
// [名前, 枚数, 姿勢]。walk は 手足の しゅうきを WF 枚に わける
const stand = (f, t) => r => {
    for (let i = 0; i < 3; i++) r.set({ ...POSE.idle(t), ...f }, 1e3, 1);
  },
  ARM = { ru: -0.72, rf: -1.72, ro: 0.02, ri: 0.16 },
  gait = (v, arm) => (r, k, n) => {
    r.phase = (k / n) * 6.2832;
    for (let i = 0; i < 4; i++) r.walk(1, v, 99);
    if (arm) r.set(arm, 1e3, 1);
  };
const loop = (pose, sec, f) => (r, k, n) => {
  for (let i = 0; i < 3; i++) r.set({ ...POSE[pose]((k / n) * sec), ...f }, 1e3, 1);
};
// 立ち話：手ぶりと うなずき
const chat = (a, b) => (r, k, n) => {
  const s = Math.sin((k / n) * 6.283),
    q = Math.sin((k / n) * 12.57);
  for (let i = 0; i < 3; i++)
    r.set(
      {
        ...POSE.idle(0),
        ru: -0.55 - 0.3 * s * a,
        rf: -1.15 - 0.35 * q * a,
        lu: -0.2 * b,
        lf: -0.5 * b,
        hx: 0.1 * q * b,
        hz: 0.07 * s,
        ty: 0.08 * s
      },
      1e3,
      1
    );
};
const CITY_M = [
    ['walk', WF, gait(1.25)],
    ['kasa', WF, gait(1.25, ARM)],
    ['run', WF, gait(4)],
    ['idle', 1, stand({}, 1)],
    ['phone', 1, stand({ ru: -0.55, rf: -1.75, ri: 0.35, hx: 0.5, lf: -0.3 }, 2)],
    ['fold', 1, r => stand(POSE.fold(1), 1)(r)],
    ['bagR', 1, stand({ rf: -0.9, ru: -0.1, lt: 0.06, rt: -0.05, hy: 0.35 }, 3)],
    ['talk1', 1, stand({ ru: -0.5, rf: -1.2, hz: 0.08 }, 1)],
    ['talk2', 1, stand({ ru: -0.7, rf: -0.9, ro: 0.15, hx: 0.06 }, 1)],
    ['wait', 1, stand(ARM, 1)],
    ['chat1', 10, chat(1, 0)],
    ['chat2', 10, chat(0.35, 1)]
  ],
  FARM_M = [
    ['walk', WF, gait(1.05)],
    ['run', 12, gait(4)],
    ['idle', 1, stand({}, 1)],
    ['fold', 1, r => stand(POSE.fold(1), 1)(r)],
    ['chat1', 10, chat(1, 0)],
    ['chat2', 10, chat(0.35, 1)],
    ['hoe', 12, loop('hoe', 1 / 0.55)],
    ['mow', 10, loop('mow', 6.283 / 1.3)],
    ['weed', 8, loop('crouch', 3.1416)],
    ['sky', 1, stand(POSE.sky(1), 1)]
  ],
  SEC = { chat1: 3.2, chat2: 3.2, hoe: 1.82, mow: 4.83, weed: 3.14, walk: 0, run: 0, kasa: 0 }; // 1まわりの 秒
// 体ごとの 形の ならび：名まえ → [はじめの 段, 枚数]
const sheet = L => {
  const o = {};
  let n = 0;
  for (const [k, c] of L) {
    o[k] = [n, c];
    n += c;
  }
  return Object.assign(o, { total: n });
};
const SHEET = { c: sheet(CITY_M), f: sheet(FARM_M) };
const STRIDE = { walk: 0, run: 0 }; // 1しゅうきで 進む 長さ（足が すべらない）

const HAND = Object.fromEntries(FARM.map(k => [k, []]));
function* bake(id) {
  const MODES = FARM.includes(id) ? FARM_M : CITY_M,
    ROWS = SHEET[FARM.includes(id) ? 'f' : 'c'].total;
  const r = new Rig(id, { shadow: false }),
    m = r.mesh,
    g = m.geometry,
    n = g.attributes.position.count,
    P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    J = new Uint8Array(n * 4),
    Wt = new Float32Array(n * 4),
    data = new Uint16Array(n * ROWS * 2 * 4),
    h = THREE.DataUtils.toHalfFloat,
    v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i).toArray(P, i * 3);
    v.fromBufferAttribute(g.attributes.normal, i).toArray(N, i * 3);
    for (let k = 0; k < 4; k++) {
      J[i * 4 + k] = g.attributes.skinIndex.getComponent(i, k);
      Wt[i * 4 + k] = g.attributes.skinWeight.getComponent(i, k);
    }
  }
  const nb = m.skeleton.bones.length,
    T = new Float32Array(nb * 16),
    a = new THREE.Matrix4(),
    b = new THREE.Matrix4();
  let row = 0;
  for (const [, cnt, f] of MODES)
    for (let k = 0; k < cnt; k++, row++) {
      f(r, k, cnt);
      r.apply();
      r.root.updateMatrixWorld(true);
      if (HAND[id]) HAND[id][row] = r.handR.matrixWorld.clone(); // 手に 持つ 道具の ための 右手の 場所
      m.skeleton.update();
      b.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse);
      for (let j = 0; j < nb; j++) {
        a.fromArray(m.skeleton.boneMatrices, j * 16)
          .premultiply(b)
          .multiply(m.bindMatrix)
          .toArray(T, j * 16);
      }
      for (let i = 0; i < n; i++) {
        const x = P[i * 3],
          y = P[i * 3 + 1],
          z = P[i * 3 + 2],
          u = N[i * 3],
          s = N[i * 3 + 1],
          w = N[i * 3 + 2];
        let X0 = 0,
          Y0 = 0,
          Z0 = 0,
          U = 0,
          V = 0,
          Q = 0;
        for (let k2 = 0; k2 < 4; k2++) {
          const q = Wt[i * 4 + k2];
          if (!q) continue;
          const o = J[i * 4 + k2] * 16;
          X0 += q * (T[o] * x + T[o + 4] * y + T[o + 8] * z + T[o + 12]);
          Y0 += q * (T[o + 1] * x + T[o + 5] * y + T[o + 9] * z + T[o + 13]);
          Z0 += q * (T[o + 2] * x + T[o + 6] * y + T[o + 10] * z + T[o + 14]);
          U += q * (T[o] * u + T[o + 4] * s + T[o + 8] * w);
          V += q * (T[o + 1] * u + T[o + 5] * s + T[o + 9] * w);
          Q += q * (T[o + 2] * u + T[o + 6] * s + T[o + 10] * w);
        }
        const d = Math.hypot(U, V, Q) || 1,
          p = (row * 2 * n + i) * 4,
          t = ((row * 2 + 1) * n + i) * 4;
        data[p] = h(X0);
        data[p + 1] = h(Y0);
        data[p + 2] = h(Z0);
        data[t] = h(U / d);
        data[t + 1] = h(V / d);
        data[t + 2] = h(Q / d);
      }
      yield;
    }
  const L = (r.L1 + r.L2) * 0.985,
    run = (4 - 2.2) / 2.2;
  STRIDE.walk ||= (L * (0.34 + 0.5 * 1.25)) / 0.6;
  STRIDE.run ||= (L * 0.96) / (0.6 - run * 0.36);
  const tex = new THREE.DataTexture(data, n, ROWS * 2, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.needsUpdate = true;
  tex.onUpdate = () => (tex.image.data = null); // GPUに わたしたら、こちらの ぶんは すてる
  return build(g, tex, n, r.top, id);
}
function build(g, tex, n, top, id) {
  const geo = new THREE.InstancedBufferGeometry(),
    id4 = new Float32Array(n);
  for (let i = 0; i < n; i++) id4[i] = i;
  geo.index = g.index;
  geo.setAttribute('position', g.attributes.position);
  geo.setAttribute('normal', g.attributes.normal);
  geo.setAttribute('uv', g.attributes.uv);
  geo.setAttribute('aV', new THREE.BufferAttribute(id4, 1));
  const max = 44,
    aF = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3),
    aT = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  aF.setUsage(THREE.DynamicDrawUsage);
  aT.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aF', aF);
  geo.setAttribute('aT', aT);
  const patch = (s, col) => {
    s.uniforms.vat = { value: tex };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aV; attribute vec3 aF; ${col ? 'attribute vec3 aT; varying vec3 vT;' : ''}
uniform highp sampler2D vat;
vec3 vat3(float row){ return texelFetch(vat, ivec2(int(aV + .5), int(row + .5)), 0).xyz; }`
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 objectNormal = normalize(mix(vat3(aF.x * 2. + 1.), vat3(aF.y * 2. + 1.), aF.z));${col ? ' vT = aT;' : ''}`
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = mix(vat3(aF.x * 2.), vat3(aF.y * 2.), aF.z);');
    if (col)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT;').replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{ vec3 q = sampledDiffuseColor.rgb; float a = max(q.r, max(q.g, q.b)), b = min(q.r, min(q.g, q.b));
  diffuseColor.rgb *= mix(vec3(1.), vT, smoothstep(.3, .46, b) * smoothstep(.22, .1, (a - b) / a)); }`
      );
  };
  const mat = new THREE.MeshLambertMaterial({ map: MAT['p_' + id].map });
  mat.color.setScalar(FARM.includes(id) ? 1.05 : 1.22);
  mat.emissive.setScalar(FARM.includes(id) ? 0.04 : 0.1);
  mat.emissiveMap = mat.map;
  mat.onBeforeCompile = s => patch(s, true);
  mat.customProgramCacheKey = () => 'crowd';
  const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dep.onBeforeCompile = s => patch(s, false);
  dep.customProgramCacheKey = () => 'crowdD';
  const o = new THREE.InstancedMesh(geo, mat, max);
  o.customDepthMaterial = dep;
  o.castShadow = o.receiveShadow = true;
  o.frustumCulled = false;
  o.count = 0;
  scene.add(o);
  return { o, aF, aT, max, top, sheet: SHEET[FARM.includes(id) ? 'f' : 'c'] };
}
function load() {
  state = 1;
  const T = new THREE.TextureLoader();
  Promise.all(
    CITY.map(async n => {
      const [g, t] = await Promise.all([
        new GLTFLoader().loadAsync(`assets/people/${n}.glb`),
        T.loadAsync(`assets/tex/p_${n}.webp`)
      ]);
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      MAT['p_' + n] = new THREE.MeshLambertMaterial({ map: t });
      g.scene.traverse(o => {
        if (o.isMesh) o.material = MAT['p_' + n];
      });
      PEOPLE[n] = g.scene;
    })
  )
    .then(() => {
      baker = (function* () {
        for (const n of BODY) M.push(yield* bake(n));
      })();
      state = 2;
    })
    .catch(() => {
      state = -1; // 人ごみが なくても 遊べる
    });
}

/* ---------- 歩く ところ ---------- */
const ZONE = (x, z) => x > -62 && x < 138 && z > -72 && z < 72, // 町の まん中
  ALL = (x, z) => x > -235 && x < 245 && z > -200 && z < 205;
function lanes() {
  LANE = [];
  X = CROSS.filter(([x, z]) => ZONE(x, z)).map(([x, z, ry]) => ({
    x,
    z,
    nx: Math.sin(ry) === 0 ? 0 : Math.sin(ry),
    nz: Math.cos(ry),
    t: 0,
    go: false,
    q: []
  }));
  ROADS.forEach((r, id) => {
    if (r.lone) return;
    const main = r.kind === 'main',
      dirt = r.kind === 'dirt',
      o = main ? r.w / 2 + 1 : dirt ? 0.5 : r.w / 2 - 0.55,
      L = r.line;
    for (const s of dirt ? [1] : [-1, 1]) {
      let run = [];
      const end = () => {
        if (run.length > 3 && run[run.length - 1][2] > 14)
          LANE.push({ p: run, len: run[run.length - 1][2], main, dirt });
        run = [];
      };
      for (let i = 0; i < L.length; i++) {
        const a = L[Math.max(0, i - 1)],
          b = L[Math.min(L.length - 1, i + 1)],
          d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          x = L[i][0] + (-(b[1] - a[1]) / d) * o * s,
          z = L[i][1] + ((b[0] - a[0]) / d) * o * s;
        if (!ALL(x, z) || roadDist(x, z, id, ['main']) < 0.2) {
          end();
          continue;
        }
        if (wallAt(x, heightAt(x, z) + 1, z)) continue;
        if (run.length && Math.hypot(x - run[run.length - 1][0], z - run[run.length - 1][1]) > 9) end();
        const q = run[run.length - 1],
          l = q ? Math.hypot(x - q[0], z - q[1]) : 0;
        if (q && l < 0.8) continue;
        run.push([x, z, q ? q[2] + l : 0]);
      }
      end();
    }
  });
  // にぎやかな 大通りほど、人が 多い
  SUM = 0;
  for (const L of LANE) L.w = SUM += L.len * (L.dirt ? 0.5 : L.main ? 3 : 1.3);
}
const lane = () => {
  const k = Math.random() * SUM;
  return LANE.find(L => L.w >= k) || LANE[0];
};
const at = (L, d) => {
  const p = L.p;
  let a = 0,
    b = p.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    p[m][2] > d ? (b = m) : (a = m);
  }
  const k = (d - p[a][2]) / (p[b][2] - p[a][2] || 1),
    dx = p[b][0] - p[a][0],
    dz = p[b][1] - p[a][1],
    l = Math.hypot(dx, dz) || 1;
  return [p[a][0] + dx * k, p[a][1] + dz * k, dx / l, dz / l];
};
// 村の うちは 村の 人が 多く、町が 大きくなると 町の 人が ふえる
const VOICE = [1.3, 0.9, 1.2, 0.85, 0.78, 1.15, 1.05];
function person(farm) {
  const city = farm ? false : Math.random() < 0.45 + rank() * 0.14,
    b = city ? (Math.random() * CITY.length) | 0 : CITY.length + ((Math.random() * FARM.length) | 0);
  const w = {
    b,
    pitch: VOICE[b] * rr(0.94, 1.06),
    t: new THREE.Color(pick(SHIRT)),
    v: rr(1.05, 1.5),
    ph: Math.random(),
    off: rr(-0.55, 0.55),
    s: rr(0.95, 1.05),
    x: 0,
    y: 0,
    z: 0,
    f: 0,
    u: 0,
    k: 'walk',
    kasa: (Math.random() * 7) | 0,
    far: 1e9,
    tip: 0, // たおれて いる 角度
    hop: 0, // 地面からの 高さ
    stay: 0, // 立ちどまる 残りの 秒
    label: '村の 人',
    crowd: true,
    talkT: 0,
    look(x, z) {
      w.to = Math.atan2(x - w.x, z - w.z);
    }
  };
  // ふきだし・会話が つかう 場所
  w.pos = {
    get x() {
      return w.x;
    },
    get y() {
      return w.y;
    },
    get z() {
      return w.z;
    }
  };
  w.tall = 1.95;
  return w;
}
// 見えない ところに 出てくる
function place(w, cut) {
  const p = player.pos,
    sx = -Math.sin(cam.yaw),
    sz = -Math.cos(cam.yaw);
  // はじめから 信号で 待っている 人
  if (cut && w.b < 4 && Math.random() < 0.3) {
    const c = pick(X);
    if (c && c.q.length < 9 && Math.hypot(c.x - p.x, c.z - p.z) < 70) {
      const s = Math.random() < 0.5 ? -1 : 1;
      c.q.push(w);
      Object.assign(w, {
        cross: c,
        side: s,
        go: null,
        u: 0,
        L: null,
        wk: pick(WAIT),
        f: Math.atan2(-c.nx * s, -c.nz * s)
      });
      [w.x, w.z] = waitAt(c, w);
      return true;
    }
  }
  for (let i = 0; i < 40; i++) {
    const L = lane(),
      d = Math.random() * L.len,
      [x, z] = at(L, d),
      r = Math.hypot(x - p.x, z - p.z);
    if (r > 74 || (!cut && r < 62 && (r < 24 || (x - p.x) * sx + (z - p.z) * sz > 0))) continue;
    Object.assign(w, { L, d, dir: Math.random() < 0.5 ? -1 : 1, cross: null, u: 0, go: null });
    w.f = null;
    return true;
  }
  return false;
}
const WAIT = ['idle', 'phone', 'phone', 'bagR', 'fold'],
  waitAt = (c, w) => {
    const k = c.q.filter(o => o.side === w.side).indexOf(w),
      r = 4.8 + 0.8 * ((k / 3) | 0) + ((k * 0.37) % 0.3),
      s = ((k % 3) - 1) * 0.9 + ((k * 0.61) % 0.3);
    return [c.x + c.nx * w.side * r + c.nz * s, c.z + c.nz * w.side * r - c.nx * s];
  },
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function step(w, dt, flee) {
  const p = player.pos;
  let dx,
    dz,
    tx,
    tz,
    v = w.v;
  if (w.cross) {
    // 横断歩道：赤で 待って、青で わたる
    const c = w.cross;
    if (!w.go) {
      [tx, tz] = waitAt(c, w);
      if (c.go && c.t > 1 && c.t < 5 && Math.hypot(tx - w.x, tz - w.z) < 1.2) {
        w.go = [w.x - c.nx * w.side * 10, w.z - c.nz * w.side * 10];
        c.q.splice(c.q.indexOf(w), 1);
      }
    }
    if (w.go) [tx, tz] = w.go;
    dx = tx - w.x;
    dz = tz - w.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.25) {
      if (!w.go) {
        w.u = 0;
        w.f += wrap(Math.atan2(-c.nx * w.side, -c.nz * w.side) - w.f) * (1 - Math.exp(-dt * 6));
        w.k = w.wk;
        return;
      }
      // わたりおわった：いちばん 近い 歩道へ
      let b = null,
        bd = 9;
      for (const L of LANE)
        for (const q of L.p) {
          const e = Math.hypot(q[0] - w.x, q[1] - w.z);
          if (e < bd) {
            bd = e;
            b = [L, q[2]];
          }
        }
      if (!b) {
        place(w, false);
        return;
      }
      w.cross = w.go = null;
      w.L = b[0];
      w.d = b[1];
      w.dir = Math.random() < 0.5 ? -1 : 1;
      w.skip = 14;
      return;
    }
    dx /= d;
    dz /= d;
  } else {
    w.d += w.dir * v * dt * (flee ? 3 : 1);
    if (w.skip > 0) w.skip -= dt;
    if (w.d < 0 || w.d > w.L.len) {
      w.d = Math.max(0, Math.min(w.L.len, w.d));
      w.dir = -w.dir;
    }
    const [x, z, ex, ez] = at(w.L, w.d);
    // ぼくに ぶつかりそうなら よける
    const px = p.x - w.x,
      pz = p.z - w.z,
      pd = Math.hypot(px, pz),
      o =
        w.off * w.dir + (pd < 2.6 && px * ex * w.dir + pz * ez * w.dir > 0 ? (px * -ez + pz * ex > 0 ? -0.8 : 0.8) : 0);
    w.o = (w.o ?? o) + (o - (w.o ?? o)) * (1 - Math.exp(-dt * 3));
    tx = x - ez * w.o;
    tz = z + ex * w.o;
    if (w.f === null) {
      w.x = tx;
      w.z = tz;
      w.f = Math.atan2(ex * w.dir, ez * w.dir);
    }
    dx = tx - w.x;
    dz = tz - w.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001) {
      dx /= d;
      dz /= d;
    }
    v = Math.min(d / Math.max(dt, 0.001), v * (flee ? 3.2 : 1.6));
    // 横断歩道の そばを とおると、ときどき わたる
    if (!(w.skip > 0) && !flee && w.b < 4)
      for (const c of X) {
        const s = (w.x - c.x) * c.nx + (w.z - c.z) * c.nz,
          q = Math.abs((w.x - c.x) * c.nz - (w.z - c.z) * c.nx);
        if (q < 1 && Math.abs(s) < 7 && Math.abs(s) > 3.5) {
          w.skip = 9;
          if (Math.random() < 0.6 && c.q.length < 9) {
            w.cross = c;
            w.side = Math.sign(s);
            w.go = null;
            w.wk = pick(WAIT);
            c.q.push(w);
          }
          break;
        }
      }
  }
  w.u += (v - w.u) * (1 - Math.exp(-dt * 8));
  w.x += dx * w.u * dt;
  w.z += dz * w.u * dt;
  if (w.u > 0.15) w.f += wrap(Math.atan2(dx, dz) - w.f) * (1 - Math.exp(-dt * 8));
  w.k = flee ? 'run' : 'walk';
  w.ph += (w.u * dt) / (STRIDE[w.k] * w.s);
}

/* ---------- 立っている人：列・おしゃべり・バス待ち ---------- */
function groups() {
  S = [];
  const add = (x, z, f, k, r = 1, o) => {
      const w = person(o?.farm);
      Object.assign(w, { x, z, f, f0: f, k, k0: k, rank: r, still: true, ...o });
      S.push(w);
      return w;
    },
    // 畑・庭で はたらく 人（雨と 夜は いない）
    work = (x, z, f, k, o) => add(x, z, f, k, 0, { farm: true, day: 1, ...o }),
    line = (x, z, dx, dz, n, f, r) => {
      for (let i = 0; i < n; i++)
        add(
          x + dx * i + rr(-0.12, 0.12),
          z + dz * i + rr(-0.12, 0.12),
          f + rr(-0.25, 0.25),
          pick(['idle', 'phone', 'fold', 'bagR', 'phone']),
          r + (i > 3 ? 1 : 0)
        );
    },
    duo = (x, z, a, r) => {
      const c = Math.sin(a) * 0.45,
        s = Math.cos(a) * 0.45;
      add(x - c * 1.3, z - s * 1.3, a, 'chat1', r);
      add(x + c * 1.3, z + s * 1.3, a + Math.PI, 'chat2', r);
    },
    { park: PK, hall: HA, conbini: CO, super: SU } = PLACE;
  // 村の 暮らし：畑を たがやす・草とり・あぜの 草かり
  let k = 0;
  for (const f of FIELDS) {
    if (f.k === 'grass' || f.x < -210 || f.x > 230) continue;
    const q = (a, b) => [f.x + a * f.c + b * f.s, f.z - a * f.s + b * f.c];
    k++;
    if (f.k === 'veg') {
      let [x, z] = q(f.w * rr(-0.3, 0.3), f.d * 0.5 - 1.6);
      work(x, z, rr(-3, 3), 'hoe');
      [x, z] = q(f.w * rr(-0.35, 0.35), -f.d * 0.5 + 2);
      work(x, z, rr(-3, 3), 'weed');
    } else if (k % 2 && f.k !== 'sun') {
      const [x, z] = q(f.w * rr(-0.3, 0.3), f.d * 0.5 - 0.5);
      work(x, z, f.ry + Math.PI * (k % 4 > 1 ? 1 : 0), 'mow');
    }
  }
  // 家の まえ：はき そうじ・草とり・おとなりさんと 立ち話
  HOUSES.forEach((h, i) => {
    const x = h.x + (i % 2 ? 1 : -1) * h.w * 0.28,
      z = h.z + h.d / 2 + 2.6;
    if (roadDist(x, z) < 0.3 || roadDist(x, z) > 20) return;
    if (i % 5 === 1) work(x, z, rr(-0.6, 0.6), 'mow', { rain: 0 });
    else if (i % 5 === 3) work(x, z, rr(-3, 3), 'weed');
    else if (i % 10 === 5) duo(x, z, rr(0, 3), 0);
    else if (i % 10 === 0) add(x, z, rr(-0.5, 0.5), pick(['fold', 'idle']), 0, { farm: true, day: 1 });
  });
  duo(PK.x - 8, PK.z + 2, 1.9, 0);
  duo(SU.x - 14, SU.z + 14.3, 1.2, 0);
  duo(-62, 12.4, 0.3, 0); // 商店街の はずれ
  duo(0.6, -17.5, 0.5, 0);
  line(33.6, -17.9, -0.95, 0.03, 3, 1.57, 0); // 食堂の 列
  line(-12.9, 27.4, -0.1, 0.95, 2, Math.PI * 0.9, 0); // バス停
  line(30.7, -17.8, -0.95, 0.03, 3, 1.57, 1);
  line(-13.1, 29.3, -0.1, 0.95, 2, Math.PI * 0.9, 1);
  line(23.4, -17.2, 0.1, 0.9, 3, Math.PI, 2); // くじの 列
  duo(CO.x + 8, CO.z + 7.6, 0.8, 1);
  duo(PK.x + 13, PK.z + 3, 0.4, 2);
  duo(HA.x + 12, HA.z + 11.4, 2.6, 2);
  duo(53, -4.6, 1.5, 3);
  if (isBuilt('dept')) line(37.6, 20.7, -0.95, 0, 7, 1.57, 2);
  if (isBuilt('wheel')) {
    line(200, 47.6, -0.95, 0, 7, 1.57, 2);
  }
  const P = props.platform;
  for (let i = 0; i < 7; i++) {
    const [x, z] = P.L(-7 + i * 1.9 + rr(-0.3, 0.3), 0.9);
    add(x, z, -0.14 + rr(-0.2, 0.2), pick(['phone', 'phone', 'idle', 'bagR']), i % 3 ? 2 : 0);
    S[S.length - 1].y0 = P.y;
  }
  S = S.filter(w => w.y0 !== undefined || !wallAt(w.x, heightAt(w.x, w.z) + 1, w.z));
  for (const w of S) w.y = w.y0 ?? surfaceAt(w.x, w.z, heightAt(w.x, w.z) + 1).y;
}

/* ---------- かさ ---------- */
function umbrellas() {
  const g = new THREE.SphereGeometry(0.72, 12, 4, 0, 6.2832, 0, 0.82).scale(1, 0.8, 1).translate(0, -0.58, 0);
  KASA = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 110);
  KASA.castShadow = true;
  KASA.frustumCulled = false;
  KASA.count = 0;
  scene.add(KASA);
}
// くわ・草かり機
const TOOLS = { hoe: ['kuwa', null], mow: ['kusakari', null] };
function tools() {
  for (const k in TOOLS) {
    const T = TOOLS[k],
      g = model(T[0]),
      L = [];
    g.updateMatrixWorld(true);
    g.traverse(m => {
      if (!m.isMesh) return;
      const o = new THREE.InstancedMesh(m.geometry, m.material, 24);
      o.castShadow = true;
      o.frustumCulled = false;
      o.count = 0;
      scene.add(o);
      L.push([o, m.matrixWorld.clone()]);
    });
    T[1] = { L, n: 0, fix: new THREE.Matrix4().makeRotationX(TOOL[T[0]]) };
  }
}
const KC = [0xe4ecf0, 0xe4ecf0, 0x2c3a5c, 0x23262c, 0xa83848, 0x2f6b55, 0xd8b048].map(c => new THREE.Color(c));

/* ---------- まい回 ---------- */
export function initCrowd(s) {
  scene = s;
}
const crossers = [];
// 車が 止まる ための、いま わたっている 横断歩道
export const walking = () => crossers;
let clock = 0,
  was = -1,
  lastX = 0,
  lastZ = 0,
  scare = 0;
const m4 = new THREE.Matrix4(),
  hm = new THREE.Matrix4(),
  hm2 = new THREE.Matrix4(),
  q4 = new THREE.Quaternion(),
  qt = new THREE.Quaternion(),
  XX = new THREE.Vector3(1, 0, 0),
  UP = new THREE.Vector3(0, 1, 0),
  v3 = new THREE.Vector3(),
  s3 = new THREE.Vector3();
export function updateCrowd(dt, camera, film) {
  const r = rank();
  if (state < 0) return;
  clock += dt;
  if (!state) load();
  if (state === 2) {
    if (baker.next().done) {
      state = 3;
      umbrellas();
      tools();
    }
    return;
  }
  if (state !== 3) return;
  if (was !== r) {
    was = r;
    lanes();
    groups();
    W = [];
  }
  const p = player.pos,
    out = room.key === null && !film,
    h = time.hour,
    wet = weather.rain > 0.3,
    busy = (h > 7 && h < 21 ? 1 : h > 5.5 && h < 24 ? 0.5 : 0.22) * (wet ? 0.75 : 1) * (quality.grass < 0.5 ? 0.6 : 1),
    want = Math.round(MANY[r] * busy);
  scare = alert.on ? Math.min(9, scare + dt) : 0;
  const gone = !out || scare > 7;
  const cut = Math.hypot(p.x - lastX, p.z - lastZ) > 30;
  lastX = p.x;
  lastZ = p.z;
  crossers.length = 0;
  for (const c of X) {
    c.t += dt;
    if (c.t > (c.go ? 9 : 11)) {
      c.t = 0;
      c.go = !c.go;
    }
  }
  const N = M.map(() => 0);
  let nk = 0;
  const cx = camera.position.x,
    cz = camera.position.z,
    lx = -Math.sin(cam.yaw),
    lz = -Math.cos(cam.yaw);
  const draw = (w, k) => {
    const dx = w.x - cx,
      dz = w.z - cz,
      d = Math.hypot(dx, dz);
    if (!w.air && (d > 84 || (d > 9 && dx * lx + dz * lz < -d * 0.1))) return;
    const b = M[w.b],
      i = N[w.b];
    if (i >= b.max) return;
    N[w.b]++;
    q4.setFromAxisAngle(UP, w.f);
    if (w.tip) q4.multiply(qt.setFromAxisAngle(XX, w.tip));
    v3.set(0, w.air ? -0.9 : 0, 0).applyQuaternion(q4); // 空を とんで いる ときは、おなかを まん中に まわる
    m4.compose(v3.add(s3.set(w.x, w.y + w.hop + (w.air ? 0.9 : 0), w.z)), q4, s3.setScalar(w.s));
    b.o.setMatrixAt(i, m4);
    const [row, cnt] = b.sheet[k] || b.sheet[k === 'kasa' ? 'walk' : 'idle'];
    if (cnt > 1) {
      const u = SEC[k] ? clock / SEC[k] + w.v * 7 : w.ph,
        q = (((u % 1) + 1) % 1) * cnt,
        a = Math.floor(q) % cnt;
      b.aF.setXYZ(i, row + a, row + ((a + 1) % cnt), q - Math.floor(q));
    } else b.aF.setXYZ(i, row, row, 0);
    b.aT.setXYZ(i, w.t.r, w.t.g, w.t.b);
    const T = TOOLS[k]?.[1];
    if (T && T.n < 24 && d < 45) {
      const H = HAND[BODY[w.b]],
        A = H[b.aF.getX(i)].elements,
        B = H[b.aF.getY(i)].elements,
        z = b.aF.getZ(i);
      for (let e = 0; e < 16; e++) hm2.elements[e] = A[e] + (B[e] - A[e]) * z;
      hm.multiplyMatrices(m4, hm2).multiply(T.fix);
      for (const [o, e] of T.L) o.setMatrixAt(T.n, hm2.multiplyMatrices(hm, e));
      T.n++;
    }
    if (wet && nk < 110 && k !== 'run' && w.b < 4 && !w.tip) {
      // かさは 体の すこし まえ、右手の 上
      const c = Math.cos(w.f),
        s = Math.sin(w.f);
      m4.compose(
        v3.set(w.x - 0.12 * c + 0.18 * s, w.y + (b.top + 0.3) * w.s, w.z + 0.12 * s + 0.18 * c),
        q4,
        s3.setScalar(1)
      );
      KASA.setMatrixAt(nk, m4);
      KASA.setColorAt(nk++, KC[w.kasa]);
    }
  };
  if (!gone) {
    while (W.length < want) {
      const w = person();
      if (!place(w, true)) break;
      W.push(w);
    }
    if (W.length > want) {
      const i = W.findIndex(w => Math.hypot(w.x - p.x, w.z - p.z) > 50 && !w.cross);
      if (i >= 0) W.splice(i, 1);
    }
    for (const w of W) {
      if (w.f !== null && !w.hit && Math.hypot(w.x - p.x, w.z - p.z) > 78) {
        if (w.cross) {
          const k = w.cross.q.indexOf(w);
          if (k >= 0) w.cross.q.splice(k, 1);
          w.cross = null;
        }
        if (!place(w, cut)) continue;
      }
      if (!w.L && !w.cross && !w.hit && !place(w, cut)) continue; // わたって いる とちゅうで 消えた 人は、道へ もどす
      if (w.hit) w.hit(w, dt);
      else if (w.stay > 0) turnTo(w, dt);
      else step(w, dt, scare > 0);
      if (w.f === null) continue;
      if (w.go && w.cross) crossers.push(w.cross);
      if (w.away) continue; // 星に なって いる あいだ
      if (!w.air) w.y = surfaceAt(w.x, w.z, heightAt(w.x, w.z) + 0.4).y;
      draw(w, wet && !scare ? (w.k === 'walk' ? 'kasa' : 'wait') : w.k);
      const d = Math.hypot(w.x - p.x, w.z - p.z);
      if (d < 0.5 && !w.air && !player.lock && !player.car && Math.abs(w.y - p.y) < 1) {
        const k = 0.5 / Math.max(d, 0.05);
        p.x = w.x + (p.x - w.x) * k;
        p.z = w.z + (p.z - w.z) * k;
      }
    }
    if (!scare)
      for (const w of S) {
        if (w.rank > r || (busy < 0.4 && w.y0 === undefined) || (w.day && (wet || h < 6.5 || h > 18))) {
          w.gone = true;
          continue;
        }
        w.gone = false;
        if (Math.hypot(w.x - cx, w.z - cz) > 84) continue;
        if (w.hit) w.hit(w, dt);
        else if (w.stay > 0) turnTo(w, dt);
        else if (w.k !== w.k0 || w.f !== w.f0) {
          w.k = w.k0;
          w.f += wrap(w.f0 - w.f) * (1 - Math.exp(-dt * 5));
        }
        if (w.away) continue;
        draw(w, wet && w.y0 === undefined && !w.tip ? 'wait' : w.k);
        const d = Math.hypot(w.x - p.x, w.z - p.z);
        if (d < 0.5 && !w.air && !player.lock && !player.car && Math.abs(w.y - p.y) < 1) {
          const k = 0.5 / Math.max(d, 0.05);
          p.x = w.x + (p.x - w.x) * k;
          p.z = w.z + (p.z - w.z) * k;
        }
      }
  }
  M.forEach((b, i) => {
    b.o.count = N[i];
    b.o.visible = N[i] > 0;
    if (!N[i]) return;
    b.o.instanceMatrix.needsUpdate = b.aF.needsUpdate = b.aT.needsUpdate = true;
  });
  for (const k in TOOLS) {
    const T = TOOLS[k][1];
    for (const [o] of T.L) {
      o.count = T.n;
      o.visible = T.n > 0;
      if (T.n) o.instanceMatrix.needsUpdate = true;
    }
    T.n = 0;
  }
  KASA.count = nk;
  KASA.visible = nk > 0;
  if (nk) {
    KASA.instanceMatrix.needsUpdate = true;
    KASA.instanceColor.needsUpdate = true;
  }
}
// はなして いる あいだ：立ちどまって こちらを むく
function turnTo(w, dt) {
  w.stay -= dt;
  w.talkT -= dt;
  w.u = 0;
  w.k = w.talkT > 0 ? 'chat1' : 'idle';
  if (w.to !== undefined) w.f += wrap(w.to - w.f) * (1 - Math.exp(-dt * 7));
  if (w.stay <= 0) w.to = undefined;
}
// (x, z) へ 歩く。のこりの 距離を かえす
export function stroll(w, x, z, v, dt) {
  const dx = x - w.x,
    dz = z - w.z,
    d = Math.hypot(dx, dz),
    m = Math.min(d, v * dt);
  if (d > 0.01) {
    w.x += (dx / d) * m;
    w.z += (dz / d) * m;
    w.f += wrap(Math.atan2(dx, dz) - w.f) * (1 - Math.exp(-dt * 8));
  }
  w.y = surfaceAt(w.x, w.z, heightAt(w.x, w.z) + 0.4).y;
  w.k = 'walk';
  w.ph += m / (STRIDE.walk * w.s);
  return d - m;
}
// 車に あたりそうな 人たち
export function folkNear(x, z, r) {
  const L = [];
  if (state !== 3 || room.key || scare) return L;
  for (const Q of [W, S])
    for (const w of Q)
      if (!w.gone && !w.hit && w.f !== null && !(w.rank > rank()) && Math.hypot(w.x - x, w.z - z) < r) L.push(w);
  return L;
}
// いちばん 近い 人
export function nearestFolk(p, r = 1.9) {
  if (state !== 3 || room.key || scare) return null;
  let b = null;
  for (const L of [W, S])
    for (const w of L) {
      if (w.gone || w.hit || w.f === null || w.rank > rank() || w.cross?.go) continue;
      const d = Math.hypot(w.x - p.x, w.z - p.z);
      if (d < r && Math.abs(w.y - p.y) < 1.4) {
        r = d;
        b = w;
      }
    }
  return b;
}
export const crowdDbg = { W: () => W, S: () => S, LANE: () => LANE, X: () => X, M: () => M, state: () => state };
