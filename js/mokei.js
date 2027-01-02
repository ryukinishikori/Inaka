// 神社の 裏に ある、日向町の 模型。つつくと、本物の 町で 巨大な 指が 空から おりて くる
import * as THREE from './three.js';
import { model, hasModel } from './assets.js';
import { PLACE, heightAt, railZ } from './terrain.js';
import { HOUSES } from './map.js';
import { treeList } from './ground.js';
import { surfaceAt, addBox } from './physics.js';
import { player, cam } from './player.js';
import { room } from './rooms.js';
import { stage, caption, gather, lend } from './cast.js';
import { who, hush, say, laySays, alert } from './villagers.js';
import { POSE } from './rig.js';
import { life, wrong, saveLife } from './store.js';
import { time } from './daynight.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { board, box, lam, me, mesh } from './parts.js';

const { shrine: SH, hall: HA, school: SC, conbini: CO, plaza: PZ, home: HO, super: SU } = PLACE,
  X = SH.x,
  Z = SH.z - 15.1, // 台の まん中
  E = { x: -262, z: -292, L: 582 }, // 地図の 絵の はんい
  W = 3.3, // 台の 大きさ
  S = W / E.L,
  TOP = 0.66,
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = k => k * k * (3 - 2 * k),
  mix = (a, b, k) => a + (b - a) * k;
const $ = id => document.getElementById(id);
let scene,
  eye,
  A,
  O = null,
  Y = 0,
  clock = 0;
// 本物の 場所 → 模型の 上の 場所（台の まん中が 原点）
const mini = (x, z, y = heightAt(x, z)) =>
  V((x - E.x) * S - W / 2, TOP + Math.max(-0.02, y * S * 1.15), (z - E.z) * S - W / 2);

function build() {
  if (O || !hasModel('yubi')) return;
  O = {};
  Y = surfaceAt(X, Z, 90).y;
  const g = (O.g = new THREE.Group());
  g.position.set(X, Y, Z);
  scene.add(g);
  box(W + 0.22, TOP - 0.05, W + 0.22, 0x6a4a30, g, 0, (TOP - 0.05) / 2, 0);
  for (const s of [-1, 1]) {
    box(W + 0.34, 0.13, 0.08, 0x8a6442, g, 0, TOP + 0.01, s * (W / 2 + 0.13));
    box(0.08, 0.13, W + 0.34, 0x8a6442, g, s * (W / 2 + 0.13), TOP + 0.01, 0);
  }
  addBox(X, Z, W + 0.5, W + 0.5, 1.6);
  // 土地：本物と 同じ 高さの 地面に、空から 見た 絵を はる
  const n = 110,
    G = new THREE.PlaneGeometry(W, W, n, n).rotateX(-Math.PI / 2),
    P = G.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = (P.getX(i) + W / 2) / S + E.x,
      z = (P.getZ(i) + W / 2) / S + E.z;
    P.setY(i, mini(x, z).y);
  }
  G.computeVertexNormals();
  const land = new THREE.Mesh(G, lam(0x8fae5c)); // 絵が 届くまでは みどり
  new THREE.TextureLoader().load('assets/map.webp', t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    land.material.map = t;
    land.material.color.set(0xffffff);
    land.material.needsUpdate = true;
  });
  land.receiveShadow = true;
  g.add(land);
  // 家：かべの 箱と、屋根
  const L = HOUSES.map(h => [h.x, h.z, h.w, h.d, h.ry || 0, 5.2, 0]);
  for (const [p, w, d, h] of [
    [SC, 62, 13, 12],
    [HA, 30, 15, 10],
    [SU, 32, 20, 7],
    [CO, 18, 11, 5],
    [PLACE.gym, 30, 24, 11],
    [PLACE.station, 20, 8, 6],
    [PLACE.cars, 26, 14, 7]
  ])
    L.push([p.x, p.z, w, d, 0, h, 1]);
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lam(0xffffff), L.length),
    roof = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.0001, 0.72, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0),
      lam(0xffffff),
      L.length
    ),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    U = V(0, 1, 0),
    C = new THREE.Color();
  L.forEach(([x, z, w, d, ry, h, flat], i) => {
    const p = mini(x, z),
      k = 1.25;
    Q.setFromAxisAngle(U, ry);
    wall.setMatrixAt(i, M.compose(p, Q, V(w * S * k, h * S * 1.5, d * S * k)));
    wall.setColorAt(i, C.set(flat ? 0xf0ece0 : [0xe8dcc4, 0xd8c8a8, 0x8a6a4c][i % 3]));
    p.y += h * S * 1.5;
    roof.setMatrixAt(i, M.compose(p, Q, V(w * S * k * 1.05, (flat ? 1 : 3.4) * S * 1.5, d * S * k * 1.1)));
    roof.setColorAt(i, C.set(flat ? 0xb8bcc0 : [0x4a5058, 0x39414c, 0x7a4636, 0x5a5048][i % 4]));
  });
  // 木
  const T = treeList().filter((q, i) => i % 6 === 0 && Math.abs(q.x) < 255 && q.z > -285 && q.z < 285),
    tree = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.2, 6).translate(0, 1, 0), lam(0xffffff), T.length);
  Q.identity();
  T.forEach((q, i) => {
    const s = (2.6 + (i % 4) * 0.5) * S;
    tree.setMatrixAt(i, M.compose(mini(q.x, q.z), Q, V(s, s, s)));
    tree.setColorAt(i, C.set([0x2f6a34, 0x3f7f3c, 0x275a30][i % 3]));
  });
  for (const m of [wall, roof, tree]) {
    m.frustumCulled = false;
    m.castShadow = m !== tree;
    g.add(m);
  }
  // 走る 電車
  O.train = box(0.13, 0.026, 0.02, 0xe8e2d0, g, 0, 0, 0);
  box(0.132, 0.008, 0.021, 0xc8342a, O.train, 0, 0, 0);
  O.train.rotation.y = Math.atan2(-(railZ(50) - railZ(-50)), 100);
  // 模型の 中の 模型と、ぼく
  const q = mini(X, Z, heightAt(X, Z));
  box(0.05, 0.016, 0.05, 0x6a4a30, g, q.x, q.y + 0.01, q.z);
  box(0.044, 0.004, 0.044, 0x5f9a4a, g, q.x, q.y + 0.02, q.z);
  const b = (O.boy = new THREE.Group());
  mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.022, 8), 0x2c4f94, b, 0, 0.011, 0);
  mesh(new THREE.CylinderGeometry(0.008, 0.007, 0.018, 8), 0xf6f4ee, b, 0, 0.031, 0);
  mesh(new THREE.SphereGeometry(0.008, 10, 8), 0xe8b890, b, 0, 0.047, 0);
  mesh(new THREE.CylinderGeometry(0.006, 0.016, 0.006, 14), 0xe0c070, b, 0, 0.055, 0);
  g.add(b);
  // 立て札
  const s = board(
    [
      ['日向町', 64],
      ['176分の1', 30],
      ['つつかないで ください', 22]
    ],
    0.86,
    0.52,
    '#e9dcc0',
    '#3a2a1c',
    '#6a4a30'
  );
  s.position.set(-W / 2 - 0.62, 1.02, W / 2 + 0.1);
  s.rotation.y = 0.3;
  g.add(s);
  box(0.07, 1, 0.05, 0x6a4a30, g, -W / 2 - 0.62, 0.45, W / 2 + 0.06).castShadow = false;
  // ぼくの 指（模型を つつく）と、空の 指
  O.big = model('yubi', scene);
  O.big.visible = false;
  O.big.traverse(o => (o.frustumCulled = false));
  O.small = model('yubi', g);
  O.small.scale.setScalar(0.012);
  O.small.visible = false;
}
// つつける 場所：[名まえ, x, z, 指が とまる 高さ, カメラの 向き, はなれる きょり, 町の 人の ことば]
const SPOT = {
  hall: [
    '役場',
    HA.x,
    HA.z,
    11.4,
    -0.06,
    36,
    ['ゆ、ゆびだーーっ！', '町長！ 屋上に、つめが！', '防災マニュアルに のって いません！']
  ],
  school: [
    '小学校',
    SC.x + 6,
    SC.z + 1,
    13.4,
    0.35,
    44,
    ['みんな、つくえの 下へ！', '校長先生の あたまが、つつかれた！', '……宿題に 書く ことが できた。']
  ],
  conbini: [
    'ヒナタマート',
    CO.x + 1,
    CO.z,
    5.2,
    0.4,
    32,
    ['いらっしゃいま……ええっ！？', '人さし指 1本、ごらいてん！', 'あたため ますかーーっ！？']
  ],
  plaza: [
    'みんなの 広場',
    PZ.x + 2,
    PZ.z + 3,
    0.1,
    -0.5,
    27,
    ['でっかい 指だーーっ！', '逃げろ、ふまれ……つつかれるぞ！', 'つめが、きれいに 切って ある！']
  ],
  home: [
    'ぼくの うち',
    HO.x + 1,
    HO.z - 1,
    7.6,
    -0.3,
    30,
    ['こらーっ！ 屋根を つついたの、だれ！', 'せんたく物が！', 'ちゃんと 手を あらった 指かしら。']
  ]
};
const LEAD = { hall: 'neesan', school: 'sensei', conbini: 'part', plaza: 'shobo', home: 'mom' }; // さいしょに さけぶ 人
function poke(k) {
  const [, sx, sz, sh, ya, far, SAY] = SPOT[k],
    gy = heightAt(sx, sz),
    top = gy + sh,
    at = mini(sx, sz),
    n = (life.yubi = (life.yubi || 0) + 1),
    twist = n >= 3 && (n === 3 || Math.random() < 0.3); // 3回めからは、ぼくの 上にも……
  let t = 0,
    ph = 0,
    back = null,
    M = [],
    done = 0,
    sh0 = 0;
  const go = p => {
      ph = p;
      t = 0;
    },
    pz = Z + clamp(at.z, -1.2, 1.35), // ぼくは 台の 東がわ
    R = 1.75, // 空の 指の 太さ
    thump = (x, y, z, s) => {
      sfx('boom', 1.5);
      sfx('stomp', 1.4);
      player.shake = 0.5;
      for (let i = 0; i < 34; i++) {
        const a = rr(0, 6.3),
          q = rr(1, 8) * s;
        puff(x + Math.cos(a) * q, y + rr(0, 1), z + Math.sin(a) * q, rr(1.2, 2.8) * s, rr(1, 2), 0xc8baa0);
        spark(x, y + 0.5, z, Math.cos(a) * 9 * s, rr(3, 9) * s, Math.sin(a) * 9 * s, 0xb8a888, 0.9, 0.14 * s);
      }
    };
  return {
    film: true,
    calm: true,
    label: () => '',
    enter() {
      hush();
      back = stage(time.hour);
      $('app').classList.add('talky');
      player.pos.set(X + W / 2 + 0.62, Y, pz);
      player.face = -Math.PI / 2;
      player.pose = 'push';
      wrong('yubi');
      saveLife();
      A.fun('mokei');
    },
    exit() {
      back?.(time.hour);
      $('app').classList.remove('talky');
      caption('');
      hush();
      O.big.visible = O.small.visible = false;
      O.big.scale.setScalar(1);
      for (const m of M) m.back();
      M = [];
      cam.yaw = 0.35;
      cam.pitch = 0.3;
    },
    act() {
      if (ph < 3) {
        for (const m of M) m.back();
        M = [];
        O.big.visible = false;
        go(3);
        this.home();
      } else A.end();
    },
    town() {
      O.small.visible = false;
      O.big.visible = true;
      O.big.scale.setScalar(R);
      O.big.rotation.set(0.1, ya + 0.5, 0, 'YXZ');
      // ちかくに いる 人に 見て もらう
      M = gather(5);
      const lead = who[LEAD[k]];
      if (lead && !M.some(m => m.n === lead)) {
        M[0].back();
        M[0] = lend(lead);
      } else if (lead) M.sort((a, b) => (b.n === lead) - (a.n === lead));
      M.forEach(({ n: a }, i) => {
        const q = ya + ((i - 2) * 2.3) / far + 0.01,
          d = far - 8.5 - (i % 2) * 2.5;
        a.pos.set(sx + Math.sin(q) * d, 0, sz + Math.cos(q) * d);
        a.pos.y = surfaceAt(a.pos.x, a.pos.z, 90).y;
        a.face = q + Math.PI;
        a.act = s => POSE.idle(s);
      });
    },
    home() {
      player.pose = null;
      player.face = 1.1;
      O.big.visible = false;
    },
    update(dt) {
      t += dt;
      eye.fov = ph === 1 || ph === 2 ? 62 : 50;
      if (ph === 0) {
        // ぼくが 模型を つつく
        const q = clamp((t - 0.35) / 0.8),
          d = Math.sin(clamp(q * 1.25) * Math.PI) * 0.16;
        O.small.visible = true;
        O.small.position.set(at.x, at.y + 0.19 - d + sh * S, at.z);
        O.small.rotation.set(-0.5, Math.PI, 0);
        eye.position.set(X + at.x * 0.8 - 1.25, Y + 1.6, Z + at.z + 1.25);
        eye.lookAt(X + at.x, Y + at.y + 0.06, Z + at.z);
        if (q > 0.4 && !done) {
          done = 1;
          sfx('blip', 1.6);
          for (let i = 0; i < 8; i++)
            spark(X + at.x, Y + at.y + 0.04, Z + at.z, rr(-0.5, 0.5), rr(0.2, 0.7), rr(-0.5, 0.5), 0xd8c8a0, 0.4, 0.02);
        }
        if (t > 1.5) {
          caption('つん。');
        }
        if (t > 2.1) {
          go(1);
          A.fade(() => {
            if (ph === 1) this.town();
          });
          t = -0.42;
        }
      } else if (ph === 1 && t > 0) {
        // 空から 指が おりて くる
        const q = clamp(t / 2.5),
          y = top + (1 - q ** 2.2) * 92;
        O.big.position.set(sx, y, sz);
        eye.position.set(sx + Math.sin(ya) * far, gy + 2.2, sz + Math.cos(ya) * far);
        eye.position.y = Math.max(eye.position.y, heightAt(eye.position.x, eye.position.z) + 1.9);
        eye.lookAt(sx, mix(gy + 22, top + 2, ease(q)), sz);
        if (t - dt <= 0) {
          caption('');
          sfx('omen');
        }
        M.forEach(({ n: a }, i) => (a.act = s => (t > 0.3 + i * 0.16 ? POSE.sky(s) : POSE.idle(s))));
        if (M[0] && t > 1.1 && t - dt <= 1.1) say(M[0].n, SAY[0], 2.4, true);
        if (q >= 1) {
          go(2);
          thump(sx, top, sz, 1);
          sfx('scare');
        }
      } else if (ph === 2) {
        // ぐりぐり して、もどって いく。人は 大あわて
        const up = clamp((t - 1.9) / 2),
          w = t < 1.9 ? Math.sin(t * 9) * 0.12 : 0;
        O.big.position.set(sx + w * 2, top + up * up * 95, sz);
        O.big.rotation.y = ya + 0.5 + w * 2;
        if ((sh0 -= dt) < 0 && t < 1.9) {
          sh0 = 0.35;
          player.shake = 0.14;
          for (let i = 0; i < 5; i++) puff(sx + rr(-4, 4), top, sz + rr(-4, 4), 1.6, 1.2, 0xc8baa0);
        }
        const c = ya - t * 0.006;
        eye.position.set(sx + Math.sin(c) * far, gy + 2.2, sz + Math.cos(c) * far);
        eye.position.y = Math.max(eye.position.y, heightAt(eye.position.x, eye.position.z) + 1.9);
        eye.position.x += Math.sin(clock * 50) * Math.max(0, 0.5 - t) * 0.5;
        eye.position.y += Math.cos(clock * 43) * Math.max(0, 0.5 - t) * 0.5;
        eye.lookAt(sx, top + 2 + up * 9, sz);
        M.forEach(({ n: a }, i) => {
          const v = 4.2 + i * 0.35,
            f = ya + Math.PI / 2 + (i % 2 ? 0 : Math.PI) + Math.sin(t * 2.4 + i) * 0.5;
          a.face += Math.atan2(Math.sin(f - a.face), Math.cos(f - a.face)) * Math.min(1, dt * 9);
          a.pos.x += Math.sin(a.face) * v * dt;
          a.pos.z += Math.cos(a.face) * v * dt;
          a.pos.y = surfaceAt(a.pos.x, a.pos.z, a.pos.y + 0.6).y;
          a.v = v;
          a.act = null;
          a.arms = s => ({ lu: -2.7 + Math.sin(s * 13) * 0.3, ru: -2.7 - Math.sin(s * 13) * 0.3, lf: -0.4, rf: -0.4 });
        });
        if (M[1] && t > 0.5 && t - dt <= 0.5) say(M[1].n, SAY[1], 2.2, true);
        if (M[2] && t > 2.1 && t - dt <= 2.1) say(M[2].n, SAY[2], 2.2, true);
        if (t > 4.2) {
          for (const { n: a } of M) a.arms = null;
          go(3);
          A.fade(() => {
            if (ph !== 3) return;
            for (const m of M) m.back();
            M = [];
            hush();
            this.home();
          });
          t = -0.42;
        }
      } else if (ph === 3 && t > 0) {
        const x = player.pos.x,
          z = player.pos.z;
        if (!twist) {
          eye.position.set(x + 2.9, Y + 1.45, z + 0.9);
          eye.lookAt(x - 0.5, Y + 1.0, z - 0.3);
          if (t - dt <= 0)
            say(
              me,
              n === 1
                ? '……この 模型、本物だ。'
                : ['……おもしろい。', 'おかあさんには、だまって おこう。', '指、けっこう つかれる。'][n % 3],
              2.6
            );
          if (t > 3) A.end();
        } else {
          // ……ぼくの 上にも、指
          const q = clamp((t - 1.5) / 1.5),
            hit = t > 3,
            y = Y + 1.34 + (1 - q ** 2) * 46 + (t > 4.1 ? (t - 4.1) ** 2 * 26 : 0);
          O.big.visible = t > 1.2;
          O.big.scale.setScalar(0.62);
          O.big.rotation.set(0.05, 0.5, 0, 'YXZ');
          O.big.position.set(x, y, z);
          eye.position.set(x + 5.8, Y + 1.2, z + 1.6);
          eye.lookAt(x, Y + mix(1.2, 2.6, clamp((t - 0.9) * 1.4)), z);
          if (t - dt <= 0) say(me, '……あれ？　ぼくも、模型の 中に いる？', 2.2);
          if (t > 0.9) player.pose = hit ? 'crouch' : 'sky';
          if (hit && !(sh0 > 50)) {
            sh0 = 99;
            sfx('pop');
            player.shake = 0.3;
            for (let i = 0; i < 10; i++)
              puff(x + rr(-0.7, 0.7), Y + 0.1, z + rr(-0.7, 0.7), rr(0.5, 0.9), 0.9, 0xc8baa0);
            caption('つん。');
          }
          if (t > 5.3) A.end();
        }
      }
      eye.updateProjectionMatrix();
      laySays(eye);
    }
  };
}
const choose = () =>
  A.menu(
    '日向町の 模型',
    'どこを つつく？',
    Object.entries(SPOT).map(([k, q]) => [q[0], 'つん', true, () => A.mode(poke(k))])
  );
export const MOKEI_AT = [X + 1, Z + 2.6];
export const mokeiSpots = () => [
  {
    x: X,
    z: Z,
    k: null,
    hide: 1,
    ok: p =>
      !!O &&
      room.key === null &&
      !alert.on &&
      !player.car &&
      !player.bike &&
      Math.max(Math.abs(p.x - X), Math.abs(p.z - Z)) < W / 2 + 1.5,
    label: 'つつく',
    go: choose
  }
];
export function initMokei(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
}
export function updateMokei(dt) {
  clock += dt;
  const p = player.pos,
    d = p.x > 900 ? 999 : Math.hypot(p.x - X, p.z - Z);
  if (!O) {
    if (scene && d < 150) build();
    return;
  }
  O.g.visible = d < 110;
  if (!O.g.visible) return;
  const x = ((clock * 14) % 520) - 260,
    q = mini(x, railZ(x));
  O.train.position.set(q.x, q.y + 0.016, q.z);
  const b = mini(p.x, p.z);
  O.boy.position.copy(b);
  O.boy.rotation.y = player.face;
}
export const mokeiDbg = {
  poke,
  build,
  SPOT,
  at: [X, Z],
  get O() {
    return O;
  }
};
