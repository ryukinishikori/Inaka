// 閉園した 遊園地「ひなたランド」（赤橋通りの 東の 先）。やって いるのは 本物だけ
import * as THREE from './three.js';
import { model, PEOPLE, MAT } from './assets.js';
import { basho, skyline, clouds, game, film, clamp, eatShop, byId as $ } from './basho.js';
import { player } from './player.js';
import { life, earn, saveLife } from './store.js';
import { time } from './daynight.js';
import { later } from './timer.js';
import { Rig, POSE } from './rig.js';
import { say } from './villagers.js';
import { mesh, me, lam, board } from './parts.js';
import { stage, caption } from './cast.js';
import { lit } from './ghost.js';
import { spark, puff } from './fx.js';
import { sfx, jingle } from './audio.js';
import { rr, pick } from './game.js';

const V3 = THREE.Vector3,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  rnd = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1,
  n2 = (x, z) => Math.sin(x * 0.11 + Math.sin(z * 0.09) * 1.7) * Math.cos(z * 0.1 + x * 0.05),
  WH = [-34, 2, 0.75], // 観覧車
  MR = [-15, 13],
  CP = [17, 15],
  OB = [31, -6, -0.62], // お化け屋敷
  KU = [0, 20, 0], // ひなたん
  PD = [-5, 30, 2.2];
let A, P;
const O = {};
const H = (x, z) =>
  n2(x, z) * 0.12 * smooth(20, 40, Math.hypot(x, z - 10)) + 7 * smooth(56, 90, Math.hypot(x, (z + 14) * 0.95));
basho('yuen', {
  name: 'ひなたランド',
  sub: '閉園した 遊園地',
  files: ['models16', 'models17'],
  gate: [254.5, -123.5, -2.02, 4.6],
  fuda: [
    250.5,
    -116.6,
    [
      ['ひなたランド', 44],
      ['この先　閉園ずみ', 30]
    ],
    -Math.PI / 2
  ],
  label: 'ひなたランドへ いく',
  start: [0, 45, Math.PI],
  door: [0, 50],
  exit: '日向町へ かえる',
  exitR: 3,
  h: H,
  kind: (x, z) => (Math.hypot(x, z - 10) < 36 ? 'road' : 'grass'),
  edge: [-50, -78, 50, 53],
  bgm: 'yuen',
  map: { src: 'assets/map_yuen.webp', x: -65, z: -85, L: 145, c: '#6f7f52', top: 200 },
  names: [
    ['入場門', 0, 37, 1],
    ['観覧車', WH[0], WH[1], 1],
    ['ジェットコースター', -4, -27, 1],
    ['お化け屋敷', OB[0], OB[1], 1],
    ['回転木馬', MR[0], MR[1], 0],
    ['日向町へ', 0, 50, 1]
  ],
  build,
  update
});
/* ---------- 線路 ---------- */
const C = new THREE.CatmullRomCurve3(
    [
      [-16, 1.5, -25],
      [4, 1.5, -25],
      [22, 1.7, -25.5],
      [37, 3.4, -32],
      [43, 9, -46],
      [34, 17.5, -60],
      [14, 21.5, -66],
      [-4, 11, -63],
      [-17, 3, -55],
      [-29, 8.5, -49],
      [-42, 14.5, -44],
      [-45, 11, -33],
      [-34, 4, -26]
    ].map(a => new V3(...a)),
    true,
    'centripetal'
  ),
  LEN = C.getLength(),
  N = Math.round(LEN / 1.15);
const Q = { p: new V3(), t: new V3(), r: new V3(), u: new V3() };
// 長さ s の ところの 場所・向き・右・上（カーブでは 内がわに かたむく）
function rail(s) {
  const u = (((s / LEN) % 1) + 1) % 1;
  C.getPointAt(u, Q.p);
  C.getTangentAt(u, Q.t);
  const a = C.getTangentAt((u + 0.012) % 1),
    k = (Q.t.x * a.z - Q.t.z * a.x) * 3.2;
  Q.r.set(-Q.t.z, 0, Q.t.x).normalize();
  Q.u.crossVectors(Q.r, Q.t).normalize();
  Q.r.addScaledVector(Q.u, -k).normalize();
  Q.u.crossVectors(Q.r, Q.t).normalize();
  return Q;
}
const M4 = new THREE.Matrix4(),
  ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
// きれて いる ところ [はじまり, 長さ]（1しゅうめ・2しゅうめ・3しゅうめ と ふえる）
const GAP = [
  [
    [78, 4.5],
    [158, 5],
    [30, 4.5]
  ],
  [
    [56, 5.5],
    [124, 6]
  ],
  [
    [96, 6.5],
    [186, 6]
  ]
];
const gaps = lap => GAP.slice(0, lap + 1).flat(),
  inGap = (s, L) => {
    const q = ((s % LEN) + LEN) % LEN;
    return L.find(([a, b]) => q > a && q < a + b);
  };
function setRails(lap) {
  const L = gaps(lap);
  for (let i = 0; i < N; i++) {
    const s = ((i + 0.5) / N) * LEN,
      cut = inGap(s, L),
      q = rail(s);
    M4.makeBasis(q.r, q.u, q.t.clone());
    for (const [m, x, y] of [
      [O.ra, -0.55, 0],
      [O.ra2, 0.55, 0],
      [O.ne, 0, -0.16]
    ]) {
      M4.setPosition(q.p.x + q.r.x * x + q.u.x * y, q.p.y + q.r.y * x + q.u.y * y, q.p.z + q.r.z * x + q.u.z * y);
      m.setMatrixAt(i, cut ? ZERO : M4);
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
function track(p) {
  const inst = (geo, c, n) => {
      const m = new THREE.InstancedMesh(geo, lam(c), n);
      m.castShadow = true;
      m.frustumCulled = false;
      p.g.add(m);
      return m;
    },
    L = LEN / N + 0.1;
  O.ra = inst(new THREE.BoxGeometry(0.12, 0.14, L), 0xb8553c, N);
  O.ra2 = inst(new THREE.BoxGeometry(0.12, 0.14, L), 0xb8553c, N);
  O.ne = inst(new THREE.BoxGeometry(1.25, 0.12, 0.16), 0x8a8478, N);
  setRails(0);
  // 柱
  const T = [],
    q = new V3();
  for (let s = 2; s < LEN; s += 7.4) {
    const r = rail(s);
    if (r.p.y < 2.2) continue;
    const y0 = H(r.p.x, r.p.z),
      lean = Math.min(2.6, (r.p.y - y0) * 0.16);
    for (const e of [-1, 1]) {
      const top = q
          .copy(r.p)
          .addScaledVector(r.r, e * 0.5)
          .addScaledVector(r.u, -0.2)
          .clone(),
        bot = new V3(r.p.x + r.r.x * e * (0.5 + lean), y0 - 0.2, r.p.z + r.r.z * e * (0.5 + lean));
      T.push([top, bot]);
      p.post(bot.x, bot.z, 0.22, 20);
    }
    if (r.p.y - y0 > 5) {
      const a = T[T.length - 2],
        b = T[T.length - 1];
      for (let k = 0.3; k < 0.95; k += 0.33) T.push([a[0].clone().lerp(a[1], k), b[0].clone().lerp(b[1], k), 0.5]);
    }
  }
  const m = inst(new THREE.CylinderGeometry(0.13, 0.15, 1, 7), 0xcfc9ba, T.length),
    z = new V3(0, 1, 0),
    w = new THREE.Quaternion();
  T.forEach(([a, b, k = 1], i) => {
    const d = a.clone().sub(b),
      l = d.length();
    w.setFromUnitVectors(z, d.normalize());
    M4.compose(a.clone().add(b).multiplyScalar(0.5), w, new V3(k, l, k));
    m.setMatrixAt(i, M4);
  });
  // さいしょの 切れ目の、ぐにゃりと まがった レール
  for (const [s, e] of [
    [78, 1],
    [82.5, -1]
  ]) {
    const r = rail(s),
      R0 = [r.p.clone(), r.t.clone(), r.r.clone(), r.u.clone()];
    for (const k of [-1, 1]) {
      const pt = [0, 0.7, 1.3, 1.8].map((d, i) =>
        R0[0]
          .clone()
          .addScaledVector(R0[2], k * (0.55 + i * i * 0.05 * (k > 0 ? 1 : 0.3)))
          .addScaledVector(R0[1], e * d)
          .addScaledVector(R0[3], (k > 0 ? 1 : -1) * i * i * 0.09)
      );
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pt), 8, 0.075, 6), 0x8a4028, p.g, 0, 0, 0);
    }
  }
  // のりば
  mesh(new THREE.BoxGeometry(17, 1.1, 3), 0x9a8f80, p.g, -4, 0.55, -22.6).receiveShadow = true;
  p.solid(-4, -22.6, 17, 3, 1.1);
  p.floor(-4, -22.6, 17, 3, 1.1, 'road');
  for (let i = 0; i < 5; i++) {
    mesh(new THREE.BoxGeometry(2.6, 0.22, 0.5), 0x8a8074, p.g, -4, 0.11 + i * 0.22, -19.1 - i * 0.44).receiveShadow =
      true;
    p.floor(-4, -19.1 - i * 0.44, 2.6, 0.5, 0.22 + i * 0.22, 'road');
  }
  for (const x of [-11.5, 3.5]) mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 8), 0xd8c050, p.g, x, 3.2, -21.6);
  mesh(new THREE.BoxGeometry(17.6, 0.16, 5), 0xb0503c, p.g, -4, 5.4, -23).castShadow = true;
  const b = board(
    [
      ['ジェットコースター「そらのはて」', 56],
      ['※とちゅうで 線路が ありません', 34]
    ],
    8.4,
    1.5,
    '#f4e6b8',
    '#8a2a20',
    '#8a2a20',
    768
  );
  b.position.set(-4, 6.5, -20.4);
  p.g.add(b);
  mesh(new THREE.BoxGeometry(8.4, 1.5, 0.06), 0x9a8f80, p.g, -4, 6.5, -20.45);
  O.cart = p.put('u_cart', 0, 0);
  parkCart();
}
function parkCart() {
  const r = rail(11);
  O.cart.position.copy(r.p).addScaledVector(r.u, 0.08);
  M4.makeBasis(r.r.clone().negate(), r.u, r.t);
  O.cart.quaternion.setFromRotationMatrix(M4);
  O.cart.visible = true;
}
/* ---------- 園内 ---------- */
function build(p) {
  P = p;
  A = p.api;
  p.ground({
    x0: -130,
    x1: 130,
    z0: -150,
    z1: 120,
    nx: 116,
    nz: 116,
    third: 'concrete',
    rep: 0.3,
    mix(x, z) {
      const k =
          smooth(37, 33, Math.hypot(x, z - 10) + n2(x * 3, z * 3) * 1.6) +
          smooth(4.6, 3.6, Math.abs(x)) * smooth(30, 34, z),
        r = Math.min(1, k) * (0.72 + 0.28 * smooth(0.55, 0.1, Math.abs(n2(x * 2.6, z * 2.9)))),
        g = (1 - r) * clamp(0.72 + n2(x * 1.9, z * 1.7) * 0.5);
      return [g, 1 - g - r, r];
    },
    col(x, z) {
      const v = 1 + n2(x * 2.3, z * 2.1) * 0.08;
      return [v, v * 0.99, v * 0.95];
    }
  });
  skyline(p, 560, a => 90 + 34 * Math.sin(a * 13 + 2) + 14 * Math.sin(a * 44) + 6 * Math.sin(a * 131));
  clouds(p, [
    [2.4, 1, 600, 230],
    [3.7, 0, 560, 210],
    [-1.6, 2, 440, 200],
    [0.5, 3, 430, 210]
  ]);
  /* 門 */
  p.put('u_gate', 0, 37, 0);
  for (const s of [-1, 1]) {
    p.solid(s * 5.2, 37, 2.4, 2.4, 6);
    for (const x of [1.1, 3.1]) p.solid(s * x, 37, 0.5, 1, 1.1);
    for (let i = 0; i < 4; i++) {
      const x = s * (11.2 + i * 9.7);
      p.put('fence', x, 37 + H(x, 37) * 0, 0);
    }
  }
  const nb = board([['ひなたラン゛', 98]], 7.4, 1.3, '#f4ead0', '#c23a28', '#d8a030', 768); // 「ド」が 半分 おちて いる
  nb.position.set(0, 6.15, 37.62);
  p.g.add(nb);
  mesh(new THREE.BoxGeometry(7.4, 1.3, 0.05), 0xb0a080, p.g, 0, 6.15, 37.58);
  const fd = board([['ト', 90]], 1.1, 1.2, '#f4ead0', '#c23a28', '#f4ead0');
  fd.rotation.set(-Math.PI / 2, 0, 0.5);
  fd.position.set(3.9, H(3.9, 39.4) + 0.05, 39.4);
  p.g.add(fd);
  p.sign(
    [
      ['閉園の お知らせ', 46],
      ['12年 まえの 8月31日を もちまして', 22],
      ['閉園 いたしました', 30]
    ],
    7.9,
    40.3,
    0.3,
    2.2,
    1.2,
    { y: 1.3, edge: '#555' }
  );
  p.put('u_kippu', -7.4, 41.4, 0.25);
  p.post(-7.4, 41.4, 1.6, 4);
  p.sign(
    [
      ['入園料', 34],
      ['おとな 800円　こども 400円', 26],
      ['死者 無料', 40]
    ],
    -4.7,
    42.6,
    0.3,
    1.7,
    1,
    { y: 1.1 }
  );
  /* 観覧車 */
  p.put('c_wheelb', ...WH);
  p.solid(WH[0], WH[1], 22, 9, 0.5, WH[2]);
  p.floor(WH[0], WH[1], 22, 9, 0.5, 'road', WH[2]);
  const w = (O.w = new THREE.Group());
  w.position.set(WH[0], H(WH[0], WH[1]), WH[1]);
  w.rotation.y = WH[2];
  p.g.add(w);
  O.wr = model('c_wheel', w);
  O.wr.position.y = 20.5;
  const GC = [0xc86a5a, 0xd8b060, 0x7aa880, 0x7a9ab8, 0xb890b0];
  O.go = Array.from({ length: 16 }, (_, i) => {
    const c = model('c_gond', w);
    c.children.forEach(m => {
      m.castShadow = false;
      if (m.material === MAT.glass2) return void ((i === 4 || i === 5) && (m.visible = false)); // ぼくと 先客の まどは あけて おく
      if (m.material.name === 'gloss' || /gloss/.test(m.material.name || '') || !m.material.transparent) {
        m.material = m.material.clone();
        m.material.color.set(GC[i % 5]);
      }
    });
    return c;
  });
  O.wa = 0.1;
  O.boo = lit('yurei', 0.85);
  O.boo.scale.setScalar(0.8);
  w.add(O.boo);
  /* 回転木馬 */
  const g = (O.me = new THREE.Group());
  g.position.set(MR[0], H(...MR), MR[1]);
  p.g.add(g);
  model('u_meri', g);
  O.um = Array.from({ length: 10 }, (_, i) => {
    const m = model('u_uma', g),
      a = (i / 10) * Math.PI * 2,
      r = i % 2 ? 2.35 : 3.7;
    m.userData = { a, r, i };
    return m;
  });
  p.solid(MR[0], MR[1], 2.3, 2.3, 4);
  p.floor(MR[0], MR[1], 6.8, 6.8, H(...MR) + 0.33, 'deck');
  p.post(MR[0], MR[1], 1.25, 4);
  /* コーヒーカップ */
  mesh(new THREE.CylinderGeometry(5.6, 5.8, 0.24, 30), 0xa89a90, p.g, CP[0], H(...CP) + 0.1, CP[1]).receiveShadow =
    true;
  p.floor(CP[0], CP[1], 8, 8, H(...CP) + 0.22, 'road');
  const CC = [0xd88a80, 0x8ab0c8, 0xe0c070, 0x90b890, 0xc8a0c0, 0xe8e0d0];
  O.cu = CC.map((c, i) => {
    const a = (i / 6) * 6.283,
      m = p.put('u_cup', CP[0] + Math.cos(a) * 3.5, CP[1] + Math.sin(a) * 3.5, i * 1.3, 1, H(...CP) + 0.22);
    m.traverse(o => {
      if (o.isMesh && !o.material.map && o.material.specular !== undefined) {
        o.material = o.material.clone();
        o.material.color.set(c);
      }
    });
    p.post(CP[0] + Math.cos(a) * 3.5, CP[1] + Math.sin(a) * 3.5, 1.2, 1.4);
    return m;
  });
  /* お化け屋敷 */
  p.put('u_obake', ...OB);
  p.solid(OB[0], OB[1], 15, 8.8, 8, OB[2]);
  const ob = (x, z) => [
      OB[0] + x * Math.cos(OB[2]) + z * Math.sin(OB[2]),
      OB[1] - x * Math.sin(OB[2]) + z * Math.cos(OB[2])
    ],
    kb = board([['お化け屋敷', 84]], 5.2, 1.2, '#1a1418', '#d8e8b0', '#6a2a2a', 512),
    [kx, kz] = ob(0, 5.35);
  kb.position.set(kx, 8.9, kz);
  kb.rotation.y = OB[2];
  p.g.add(kb);
  const [sx, sz] = ob(-4.9, 7.6);
  p.sign(
    [
      ['スタッフ 募集', 44],
      ['生死 問わず', 36],
      ['時給 980円', 30]
    ],
    sx,
    sz,
    OB[2] + 0.15,
    1.5,
    1,
    { y: 1.2, bg: '#efe2c4', fg: '#2a1a10', edge: '#6a2a2a' }
  );
  staff(p, ob);
  const [gx, gz] = ob(0, 8.2);
  p.game('odokasu', gx, gz, 2.4);
  /* 線路と のりば */
  track(p);
  p.game('jetto', -4, -22.4, 3.2);
  p.spot(MR[0] + 5.4, MR[1] + 1.5, 2.4, '回転木馬に のる', merry);
  p.spot(MR[0], MR[1], 4.6, '回転木馬に のる', merry);
  {
    const a = WH[2];
    p.spot(WH[0] + Math.sin(a) * 4.4, WH[1] + Math.cos(a) * 4.4, 4, '観覧車に のる', wheel);
  }
  /* パンダ */
  O.pa = p.put('u_panda', PD[0], PD[1], PD[2]);
  p.spot(PD[0], PD[1], 2.2, () => (life.yen >= 100 ? 'パンダに のる　100円' : 'パンダ（100円が ない）'), pandaRide, {
    ok: () => !O.ride
  });
  p.sign([['パンダ 1回 100円', 40]], PD[0] - 1.6, PD[1] - 0.9, 0.8, 1.3, 0.36, { y: 0.8 });
  /* ごみ箱・ベンチ・あかり・売店 */
  for (const [x, z, r] of [
    [-7.5, 22, 1],
    [9.5, 24, -1],
    [-9, 2, 0.4],
    [14, 2, -0.3]
  ]) {
    p.put('u_gomi', x, z, r);
    p.post(x, z, 0.4, 1.2);
  }
  for (const [x, z, r] of [
    [-9.6, 23.6, 1.3],
    [11.2, 21.8, -1.2],
    [5, -12, Math.PI],
    [-12, -10, 2.9]
  ]) {
    p.put('bench', x, z, r);
    p.solid(x, z, 1.7, 0.6, 0.45, r);
  }
  p.put('u_wagon', 8.4, 8.6, -0.5);
  p.solid(8.4, 8.6, 1.7, 1.1, 2.6, -0.5);
  /* 三角の 旗（かたほう おちて いる） */
  const FL = [[], [], []];
  [
    [-8, 24, 8, 24, 0],
    [-10, 4, 0, 12, 0],
    [12, 4, 0, 12, 1]
  ].forEach(([a, b, c, d, drop], j) => {
    for (const [x, z] of [
      [a, b],
      [c, d]
    ])
      if (Math.hypot(x, z - 12) > 1 || j === 1) {
        mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 7), 0xd8d0c0, p.g, x, 2.3 + H(x, z), z);
        p.post(x, z, 0.14, 4.6);
      }
    for (let i = 0; i <= 15; i++) {
      const k = i / 15,
        y = 4.5 - Math.sin(k * Math.PI) * 0.9 - (drop ? Math.max(0, 0.72 - k) * 5.6 : 0);
      FL[(i + j) % 3].push([lerp(a, c, k), Math.max(0.12, y), lerp(b, d, k), Math.atan2(-(d - b), c - a)]);
    }
  });
  FL.forEach((L, i) => {
    const s = new THREE.Shape();
    s.moveTo(-0.26, 0).lineTo(0.26, 0).lineTo(0, -0.5);
    const m = new THREE.InstancedMesh(
      new THREE.ShapeGeometry(s),
      lam([0xc86050, 0xe0c060, 0x6a98b0][i], { side: THREE.DoubleSide }),
      L.length
    );
    L.forEach(([x, y, z, r], k) => m.setMatrixAt(k, M4.makeRotationY(r).setPosition(x, y, z)));
    m.frustumCulled = false;
    p.g.add(m);
  });
  /* のびほうだいの 草・木 */
  const K = [[], []],
    T = [[], [], []];
  for (let i = 0; i < 420; i++) {
    const a = rnd(i) * 6.283,
      r = 8 + rnd(i + 0.31) * 56,
      x = Math.sin(a) * r,
      z = 10 + Math.cos(a) * r,
      inn = r < 34;
    if (
      (inn && rnd(i + 0.7) < 0.72) ||
      Math.hypot(x - MR[0], z - MR[1]) < 5.4 ||
      Math.hypot(x - CP[0], z - CP[1]) < 6.4
    )
      continue;
    if (
      Math.hypot(x - OB[0], z - OB[1]) < 10 ||
      (Math.abs(x) < 3 && z > 24) ||
      (Math.abs(x + 4) < 9 && z < -18 && z > -28)
    )
      continue;
    K[i % 2].push([x, z, i, inn ? 0.5 + rnd(i + 0.2) * 0.5 : 0.9 + rnd(i + 0.2) * 1.1]);
  }
  p.many('g_kusa1', K[0]);
  p.many('g_kusa2', K[1]);
  for (let i = 0; i < 190; i++) {
    const a = rnd(i + 70) * 6.283,
      r = 58 + rnd(i + 70.4) * 46,
      x = Math.sin(a) * r,
      z = -12 + Math.cos(a) * r * 1.02;
    if (Math.abs(x) < 9 && z > 30) continue;
    T[i % 3].push([x, z, i, 0.85 + rnd(i) * 0.5]);
  }
  p.many('tree_a', T[0]);
  p.many('tree_b', T[1]);
  p.many('cedar_a', T[2]);
  kuma(p);
  // スピーカー
  p.put('pole', -11.4, 31, 0.4, 0.62);
  p.post(-11.4, 31, 0.2, 6);
  O.sp = { pos: new V3(p.x - 11.4, 3.2, 31), tall: 1, pitch: 0.95 };
}
/* ---------- スタッフ（本物） ---------- */
function staff(p, ob) {
  const gh = (n, s) => {
    const g = new THREE.Group(),
      m = lit(n, 0.8);
    m.scale.setScalar(s);
    g.add(m);
    return g;
  };
  // もぎり
  p.mono('mogiri', gh('yurei', 0.95), -7.0, 43.6, 0.2, {
    name: 'もぎりの 幽霊',
    fuwa: 0.16,
    R: 1.8,
    pitch: 1.3,
    lines: [
      'いらっしゃいませ。おとな、こども、死者、どちらで？',
      '閉園してから 来園者が ふえたんです。わたしどもの ほうの。',
      '足もとに お気を つけて。……わたしは ないので、いいですけど。',
      '再入園は、手の こうに スタンプを。……あ、つきぬけちゃった。'
    ]
  });
  const [tx, tz] = ob(-3.1, 7.2);
  O.ten = p.mono('tencho', gh('yurei', 1.08), tx, tz, OB[2], {
    name: 'お化け屋敷の 店長',
    fuwa: 0.2,
    R: 1.9,
    pitch: 0.85,
    lines: () =>
      life.tabi.kuma === 1
        ? ['ん？　その 封筒……まさか、ひなたんの？']
        : [
            '本物が はたらいて います。人手は 足りません。足も 足りません。',
            'お客さんに「作りものっぽい」と 言われるのが、いちばん つらい。',
            '労災は おりません。もう 死んで いるので。',
            '閉園した ことは 知って います。でも、シフトが 入って いるので。',
            '夏は いそがしくて、お盆も 実家に 帰れません。'
          ],
    deal: {
      l: () => (life.tabi.kuma === 1 ? '退職届を わたす' : 'バイトを する'),
      f: () => {
        if (life.tabi.kuma === 1) {
          life.tabi.kuma = 2;
          earn(1200);
          saveLife();
          sfx('stamp');
          later(0.4, () => A.fun('taisyoku'));
          later(0.2, () => A.toast('退職届を うけとった', 'おつかいの お礼に 1,200円', 3.4));
          seat();
          return '……12年、おつかれさまでした。ハンコ。……有給が 480日 のこって ますね。';
        }
        later(0.3, () => A.end());
        later(0.45, () => A.game('odokasu'));
        return 'たすかります！　白い 布と、三角の やつ。はい。';
      }
    }
  });
  const [dx, dz] = ob(3.3, 7.3),
    ic = new THREE.Group(),
    im = lit('ichimatsu', 0.7);
  im.position.y = 0.78;
  im.scale.setScalar(1.15);
  ic.add(im);
  mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), 0x6a3a30, ic, 0, 0.75, 0);
  mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.75, 8), 0x3a3030, ic, 0, 0.37, 0);
  p.mono('ichi', ic, dx, dz, OB[2], {
    name: 'ベテランの 市松人形',
    tall: 1.5,
    R: 1.4,
    pitch: 1.7,
    move(dt, now) {
      // 見て いないと ちかづいて いる
      im.rotation.y = Math.sin(now * 0.3) * 0.1;
    },
    lines: [
      'この道 60年。髪は のびるけど、お給料は のびないわ。',
      '新人さんは、すぐ「ばあ」って 言うのよ。「ばあ」は 古いの。だまって 立つのよ。',
      '夜中に 首を かたむけるの。45度が いちばん こわい。46度だと かわいい。',
      '美容院？　月に 3回。のびるのよ。'
    ]
  });
  // 売店の がいこつ
  const ga = gh('gaikotsu', 1);
  p.mono('gai', ga, 7.0, 9.5, -0.2, {
    name: '売店の がいこつ',
    R: 1.8,
    pitch: 0.95,
    move(dt, now) {
      ga.children[0].rotation.z = Math.sin(now * 2.1) * 0.05;
      ga.children[0].position.y = Math.abs(Math.sin(now * 2.1)) * 0.03;
    },
    lines: [
      'いらっしゃい！　骨が おれる 仕事だよ。',
      '味見？　したいけど、ぜんぶ 下に おちるんだ。',
      '賞味期限？　おれを 見て みな。気に するほうが おかしいだろ。',
      'カルシウム、足りてる？'
    ],
    deal: {
      l: '売店を 見る',
      f: () => (
        later(0.25, () => A.end()),
        later(0.4, () =>
          eatShop('がいこつ売店', '閉園 記念セール（12年目）', [
            ['ポップコーン', 180, 14, 6, '12年もの。しっとりして いる。'],
            ['メロンソーダ', 150, 6, 8, '色だけは げんき。'],
            ['ひなたんまんじゅう', 400, 30, 20, '顔の 印刷が ずれて、こわい。'],
            ['ホットドッグ（骨つき）', 320, 34, 24, 'だれの 骨かは 聞かない。']
          ])
        ),
        '毎度！　おつりは おれの 手から とって。'
      )
    }
  });
}
/* ---------- やめどきを 失った 着ぐるみ ---------- */
// 前が +z の 手づくりの 人形：おなか・頭・うで・足
function kigurumi() {
  const g = new THREE.Group(),
    b = new THREE.Group();
  g.add(b);
  b.position.y = 0.5;
  model('u_kbody', b);
  const part = (n, x, y, z, par = b) => {
    const q = new THREE.Group();
    q.position.set(x, y, z);
    par.add(q);
    model(n, q);
    return q;
  };
  const o = {
    g,
    b,
    hd: part('u_khead', 0, 0.8, 0),
    in: part('u_khead', 0, 0.78, 0),
    al: part('u_karm', 0.36, 0.68, 0),
    ar: part('u_karm', -0.36, 0.68, 0),
    ll: part('u_kleg', 0.18, 0.5, 0, g),
    lr: part('u_kleg', -0.18, 0.5, 0, g)
  };
  o.in.scale.setScalar(0.6);
  o.in.visible = false;
  return o;
}
function kuma(p) {
  const k = (O.ku = kigurumi());
  // 風船
  const f = (O.fu = new THREE.Group());
  [0xe05848, 0xf0c040, 0x58a0d0].forEach((c, i) => {
    const m = mesh(new THREE.SphereGeometry(0.24, 16, 12), c, f, (i - 1) * 0.3, 1.35 + (i % 2) * 0.24, 0);
    m.scale.y = 1.18;
    const l = mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 1.2, 4),
      0xf0f0f0,
      f,
      (i - 1) * 0.15,
      0.6 + (i % 2) * 0.1,
      0
    );
    l.rotation.z = -(i - 1) * 0.24;
  });
  k.g.add(f);
  O.sg = new THREE.Group(); // サングラスと 浮き輪
  for (const s of [-1, 1]) {
    const m = mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.04, 16).rotateX(Math.PI / 2),
      0x101014,
      O.sg,
      s * 0.17,
      0.47,
      0.42
    );
    m.rotation.y = s * 0.3;
  }
  mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), 0x101014, O.sg, 0, 0.5, 0.45);
  k.hd.add(O.sg);
  p.put('bench', 4.6, 15.2, -0.4);
  p.solid(4.6, 15.2, 1.7, 0.6, 0.45, -0.4);
  O.kp = p.mono('kuma', k.g, KU[0], KU[1], KU[2], {
    name: 'ひなたん',
    tall: 2.2,
    R: 1.8,
    pitch: 1.1,
    move: kumaMove,
    lines: () =>
      [
        [
          'やあ！　ひなたランドへ ようこそ！　きょうも 満員だね！（だれも いない）',
          'ぼく ひなたん！　はみがき したかな？（12年 おなじ せりふ）',
          '閉園時間？　まだ アナウンスが ないから、きょうも がんばるよ！',
          '…………（ぜえ……ぜえ……）……きょうは、あついね！',
          'さいごの お客さんが 帰るまでが、お仕事だよ！　……さいごの お客さん、いつ 帰るんだろう。'
        ],
        [
          'その 封筒を、お化け屋敷の 店長に……。自分では、わたせなくて。',
          '12年 まえに 書いたんです。毎年 日付だけ 直して。'
        ],
        [
          '有給中です。することが なくて、来ちゃいました。',
          'お客さんとして 来ると、いい 遊園地ですね。だれも いなくて。',
          '着ぐるみ？　ぬぎかたを わすれました。',
          '風船、くださいって 言ったら、「自分で くばれ」って。',
          '来月から ハローワークに 行きます。この かっこうで。'
        ]
      ][life.tabi.kuma || 0],
    deal: {
      l: () => ['「もう 閉園 してるよ」', 'がんばれと 言う', 'いっしょに のんびりする'][life.tabi.kuma || 0],
      f: () => {
        const k0 = life.tabi.kuma || 0;
        if (k0 === 1) return '……はい。お化け屋敷は、あっちです。';
        if (k0 === 2) return (sfx('wind'), '……いい 風ですね。12年ぶりに、風を 感じました。着ぐるみごしに。');
        later(0.25, () => A.end());
        later(0.4, reveal);
        return '…………え？';
      }
    }
  });
  seat();
}
// 仕事を やめた あとは、ベンチに すわって いる
function seat() {
  const n = O.kp,
    done = life.tabi.kuma === 2,
    [x, z, f] = done ? [4.52, 15.34, -0.4] : KU;
  n.g.position.set(x, H(x, z) + (done ? 0.28 : 0), z);
  n.pos.set(P.x + x, H(x, z), z);
  n.f0 = n.face = f;
  n.fix = done;
  n.y0 = n.g.position.y;
  n.g.rotation.y = f;
  n.tall = done ? 1.9 : 2.2;
  O.sg.visible = done;
  O.fu.visible = !life.tabi.kuma;
}
function kumaMove(dt, now, n) {
  const k = O.ku,
    talk = n.stay > 10,
    done = life.tabi.kuma === 2;
  if (O.rev) return;
  const t = now,
    w = Math.sin(t * 5);
  k.hd.rotation.set(0.05 + Math.sin(t * 1.3) * 0.04, 0, Math.sin(t * 2.5) * 0.07);
  k.b.rotation.z = Math.sin(t * 2.5) * (done ? 0.01 : 0.05);
  if (done) {
    k.ll.rotation.x = k.lr.rotation.x = -1.35;
    k.al.rotation.set(-0.3, 0, 0.3);
    k.ar.rotation.set(-0.3, 0, -0.3);
    return;
  }
  k.ll.rotation.x = k.lr.rotation.x = 0;
  // 手を ふる・ときどき 肩で いきを する
  const tired = Math.sin(t * 0.21) > 0.55 && !talk;
  n.tk = lerp(n.tk || 0, tired ? 1 : 0, 1 - Math.exp(-dt * 3));
  k.b.rotation.x = n.tk * (0.42 + Math.sin(t * 6) * 0.05);
  k.hd.rotation.x += n.tk * 0.3;
  k.ar.rotation.set(lerp(-0.1, -0.5, n.tk), 0, lerp(-2.5 + w * 0.35, -0.15, n.tk));
  k.al.rotation.set(-0.9, 0, 0.25);
  O.fu.position.set(0.46, 0.9, 0.42);
  O.fu.rotation.z = Math.sin(t * 1.1) * 0.1;
}
// 頭を とると、中から 小さい 頭
function reveal() {
  const k = O.ku,
    n = O.kp,
    L = [
      [0.4, '……閉園……？'],
      [3, '…………12年……まえ……？'],
      [6, '……だれも……教えて くれなかった……。'],
      [9.2, 'あの、これ。退職届です。12年 まえから、書いて あるんです。']
    ];
  let i = 0,
    pop = 0;
  film({
    sec: 12.6,
    start() {
      O.rev = true;
      player.pos.set(P.x + 1.3, H(1.3, 22.6) + 0.02, 22.6);
      player.face = Math.PI + 0.5;
      n.g.rotation.y = n.face = 0.25;
      O.fy = O.fu.position.y;
    },
    tick(t, dt, eye) {
      if (L[i] && t > L[i][0]) say(n, L[i++][1], 2.5);
      const up = smooth(4.6, 5.8, t),
        o = smooth(6.6, 7.4, t);
      O.fu.position.y = O.fy + smooth(0.8, 5, t) * 9;
      O.fu.position.x = 0.46 + smooth(0.8, 5, t) * 1.6;
      k.hd.rotation.set(t < 4.4 ? 0.1 + Math.sin(t * 20) * 0.012 : 0, 0, 0);
      k.hd.position.set(0, 0.8 + up * 0.5 - o * 1.5, o * 0.62);
      k.b.rotation.x = 0;
      k.al.rotation.set(lerp(-0.2, lerp(-2.7, -0.85, o), smooth(3.9, 4.6, t)), 0, 0.1);
      k.ar.rotation.set(lerp(-0.2, lerp(-2.7, -0.85, o), smooth(3.9, 4.6, t)), 0, -0.1);
      if (up > 0.02) {
        k.in.visible = true;
        if (!pop) {
          pop = 1;
          sfx('pop');
          for (let j = 0; j < 14; j++) puff(P.x + KU[0] + rr(-0.4, 0.4), 2, KU[1] + rr(-0.2, 0.6), 0.5, 0.9, 0xf0e8d0);
        }
      }
      k.in.rotation.set(0.12 + Math.sin(t * 2) * 0.05, Math.sin(t * 1.3) * 0.15, 0);
      const z = smooth(4, 5.4, t);
      eye.position.set(P.x + lerp(2.6, 1.1, z), lerp(1.7, 1.65, z), KU[1] + lerp(5.2, 4, z));
      eye.lookAt(P.x + KU[0] + 0.1, lerp(1.35, 1.5, z) - o * 0.45, KU[1]);
    },
    end() {
      O.rev = false;
      k.in.visible = false;
      k.hd.position.set(0, 0.8, 0);
      life.tabi.kuma = 1;
      saveLife();
      sfx('page');
      A.toast('ひなたんの 退職届', 'お化け屋敷の 店長に わたす', 3.6);
      seat();
      player.pos.set(P.x + 1.3, H(1.3, 22.6) + 0.02, 22.6);
    }
  });
}
/* ---------- 回転木馬：とめかたを だれも 知らない ---------- */
function merry() {
  let a = 0,
    v = 0.5,
    fly = null,
    i = 0;
  const h = O.um[2],
    L = [
      [0.8, '♪', 1.2],
      [4.2, '……ちょっと はやく ない？', 1.8],
      [6.6, 'とめて とめて とめて！', 1.8]
    ];
  film({
    sec: 13.4,
    start() {
      jingle();
      O.ride = true;
    },
    tick(t, dt, eye) {
      if (L[i] && t > L[i][0]) {
        say(me, L[i][1], L[i][2]);
        i++;
      }
      if (i === 3 && t > 8) {
        i++;
        say(O.sp, '……とめかたを、だれも 知りません。', 2.4);
      }
      v = lerp(0.6, 7.5, smooth(3, 9, t));
      if (t > 10.4) v = lerp(7.5, 0.4, smooth(10.4, 12.6, t));
      a += v * dt;
      O.ma = a;
      horses(t, v);
      const g = O.me.position,
        q = a + h.userData.a;
      if (t < 9.3) {
        player.pose = 'sit';
        player.pos.set(
          P.x + g.x + Math.cos(-q) * h.userData.r,
          g.y + h.position.y - 0.28,
          g.z + Math.sin(-q) * h.userData.r
        );
        player.face = q + Math.PI;
        player.tilt = 0;
        fly = null;
      } else {
        if (!fly) {
          fly = { x: player.pos.x, y: player.pos.y + 0.6, z: player.pos.z, t: 0 };
          sfx('hyu');
          say(me, 'うわああああ！', 1.6);
          player.pose = null;
        }
        fly.t += dt;
        const k = Math.min(1, fly.t / 1.7);
        player.pos.set(lerp(fly.x, P.x - 7.5, k), lerp(fly.y, 0.9, k) + Math.sin(k * Math.PI) * 6, lerp(fly.z, 22, k));
        player.tilt = k < 1 ? -k * 12.4 : Math.PI;
        player.pose = 'swim';
        if (k >= 1 && !fly.hit) {
          fly.hit = 1;
          sfx('bighit');
          player.shake = 0.5;
          for (let j = 0; j < 20; j++) puff(P.x - 7.5 + rr(-0.6, 0.6), 1, 22 + rr(-0.6, 0.6), 0.8, 1, 0xd8d0b8);
        }
      }
      if (t < 9.3) {
        // ぼくと いっしょに まわる カメラ。うしろの 景色だけが ながれて いく
        eye.position.set(P.x + g.x + Math.cos(q + 0.3) * 7.2, 2.6 + g.y, g.z - Math.sin(q + 0.3) * 7.2);
        eye.lookAt(player.pos.x, 2.15 + g.y, player.pos.z);
      } else {
        const k = smooth(9.3, 10.9, t);
        eye.position.set(P.x + lerp(g.x + 9.4, -3, k), lerp(2.9, 2.4, k), lerp(g.z + 5.6, 26.5, k));
        eye.lookAt(player.pos.x, player.pos.y + 0.8, player.pos.z);
      }
    },
    end() {
      O.ride = false;
      player.tilt = 0;
      player.pose = null;
      player.pos.set(P.x - 6.4, H(-6.4, 23) + 0.05, 23);
      player.face = 1;
      A.fun('mokuba');
    }
  });
}
function horses(t) {
  O.me.rotation.y = O.ma || 0;
  for (const m of O.um) {
    const { a, r, i } = m.userData;
    m.position.set(Math.cos(a) * r, 1.72 + Math.sin(t * 2.2 + i * 2.1) * 0.3, -Math.sin(a) * r);
    m.rotation.y = a + Math.PI;
  }
}
/* ---------- 観覧車 ---------- */
function gond() {
  O.wr.rotation.z = O.wa;
  O.go.forEach((c, i) => {
    const a = O.wa + (i / 16) * 6.283;
    c.position.set(Math.cos(a) * 17, 20.5 + Math.sin(a) * 17, 0);
    c.rotation.z = Math.sin(performance.now() / 900 + i) * 0.03;
  });
  const g = O.go[5].position;
  O.boo.position.set(g.x, g.y - 2.35, 0.1);
}
function wheel() {
  let i = 0;
  const s0 = O.wa,
    q = O.go[4],
    from = -Math.PI / 2 - (4 / 16) * 6.283,
    L = [
      [1, () => say(O.sp, '閉園まで ごゆっくり お楽しみください。', 2.4)],
      [7.4, () => (sfx('creak'), (player.shake = 0.12))],
      [7.7, () => say(me, '……とまった。', 1.6)],
      [
        9.6,
        () => (
          sfx('hyudoro'),
          say({ pos: O.gp, tall: 2, pitch: 1.2 }, 'いい 景色でしょう。わたし、12年 のってます。', 3.2)
        )
      ],
      [13.2, () => say(me, '……。', 1.4)]
    ];
  O.gp = new V3();
  const w = new V3(),
    b = new V3();
  film({
    sec: 19,
    start() {
      O.ride = true;
      sfx('kan');
    },
    tick(t, dt, eye) {
      if (L[i] && t > L[i][0]) L[i++][1]();
      const k = t < 7.4 ? smooth(0, 7.4, t) * 0.5 : t < 14.4 ? 0.5 : 0.5 + smooth(14.4, 18.6, t) * 0.5;
      O.wa = from + k * 6.283;
      gond();
      q.getWorldPosition(w);
      O.boo.getWorldPosition(b);
      O.gp.copy(b);
      const a = WH[2];
      player.pos.set(w.x, w.y - 2.42, w.z);
      player.pose = 'sit';
      player.face = a + 0.4;
      // 前（観覧車の 正面）から、ゴンドラを 見る
      const near = smooth(8.6, 10, t) * (1 - smooth(14.2, 15.6, t)),
        D = lerp(9.5, 7.6, near),
        sd = lerp(-3.6, -2.6, near);
      eye.position.set(
        w.x + Math.sin(a) * D + Math.cos(a) * sd,
        w.y + lerp(1.4, 0.3, near),
        w.z + Math.cos(a) * D - Math.sin(a) * sd
      );
      eye.lookAt(lerp(w.x, (w.x + b.x) / 2, near), w.y - 1.5, lerp(w.z, (w.z + b.z) / 2, near));
    },
    end() {
      O.ride = false;
      O.wa = s0;
      player.pose = null;
      A.fun('kanran');
    }
  });
}
/* ---------- パンダ：100円で 3メートル ---------- */
function pandaRide() {
  if (life.yen < 100) return A.toast('100円が たりない', '', 2);
  earn(-100);
  sfx('coin');
  const m = O.pa,
    f = m.rotation.y,
    x0 = m.position.x,
    z0 = m.position.z;
  let end = 0;
  film({
    sec: 8.6,
    start() {
      O.ride = true;
      jingle();
    },
    tick(t, dt, eye) {
      const k = clamp((t - 0.8) / 5),
        d = k * 2.2;
      m.position.set(
        x0 + Math.sin(f) * d,
        H(x0, z0) + Math.abs(Math.sin(t * 4)) * 0.03 * (k < 1 ? 1 : 0),
        z0 + Math.cos(f) * d
      );
      m.rotation.z = k > 0 && k < 1 ? Math.sin(t * 4) * 0.05 : 0;
      player.pos.set(P.x + m.position.x, m.position.y + 0.62, m.position.z);
      player.face = f;
      player.pose = 'sit';
      if (t > 6.2 && !end) {
        end = 1;
        sfx('ng');
        say(me, '……え？', 1.4);
        later(1, () => caption('100円ぶん　おわり（2メートル）'));
      }
      eye.position.set(P.x + x0 + Math.sin(f + 0.9) * 4.4, 1.5, z0 + Math.cos(f + 0.9) * 4.4);
      eye.lookAt(P.x + m.position.x, 1.0, m.position.z);
    },
    end() {
      O.ride = false;
      m.position.set(x0, H(x0, z0), z0);
      m.rotation.z = 0;
      player.pose = null;
      player.pos.set(P.x + x0 + 1.5, H(x0 + 1.5, z0) + 0.03, z0 + 0.6);
      A.fun('panda');
    }
  });
}
/* ---------- 毎フレーム ---------- */
let voice = 14;
function update(dt, now) {
  if (!O.ride) {
    O.wa += dt * 0.035;
    O.ma = (O.ma || 0) + dt * 0.12;
    horses(now * 0.5);
  }
  const near = Math.hypot(player.pos.x - P.x - WH[0], player.pos.z - WH[1]) < 130;
  if (near && !O.ride) gond();
  O.cu.forEach((m, i) => (m.rotation.y += dt * 0.09 * (i % 2 ? 1 : -1)));
  O.boo.visible = O.ride || time.night > 0.3;
  if ((voice -= dt) < 0) {
    voice = rr(36, 60);
    if (Math.hypot(player.pos.x - P.x, player.pos.z - 14) < 40 && !A.busy())
      say(
        O.sp,
        pick([
          'まもなく 閉園時間です。……12年 まえから。',
          '迷子の お知らせです。……わたしです。',
          '本日の 来園者は、1名さまです。……1名さまです！',
          'ヒーローショーは、敵が かった ため、中止です。'
        ]),
        3.6
      );
  }
}

/* ================= ジェットコースター ================= */
const G0 = 17;
game(
  'yuen',
  'jetto',
  'そらのはて',
  '線路が ない ところで 画面を おして、とびこえろ！　ギリギリで とぶほど 高得点',
  [1500, 1000, 550],
  {
    unit: '点',
    pad: { g: 'tap', down: g => jump(g), key: g => jump(g) },
    hud: g => `${Math.min(3, g.lap + 1)}しゅうめ／3　${Math.round(g.score)}点`,
    setup(g) {
      Object.assign(g, { s: 11, v: 0, o: 0, vo: 0, lap: 0, air: 0, fall: 0, L: [], pit: 0, ren2: 0, buf: 0 });
      O.ride = true;
      setRails(0);
      this.stars(g);
      g.boo = [-1, 0, 1].map(i => {
        const m = g.obj(lit('yurei', 0.85), 0, -60, 0);
        m.userData.i = i;
        return m;
      });
      player.pose = 'sit';
      this.place(g, 0, 1);
      say(O.sp, '安全バーは、ありません。', 2.2);
    },
    // とばないと とれない 星・じゃまな ごみ箱
    stars(g) {
      for (const o of g.L) g.drop(o.m);
      g.L = [];
      const L = gaps(g.lap);
      for (const [a, b] of L)
        for (const k of [0.1, 0.5, 0.9]) {
          const r = rail(a + b * k),
            h = 1.5 + Math.sin(k * 3.1) * 1.5,
            m = g.obj(new THREE.Group(), P.x + r.p.x + r.u.x * h, r.p.y + r.u.y * h, r.p.z + r.u.z * h);
          mesh(new THREE.OctahedronGeometry(0.34), 0xffd040, m, 0, 0, 0, { emissive: 0xb07000 });
          g.L.push({ m, s: a + b * k, h, star: 1 });
        }
      for (let i = 0; i < 2 + g.lap; i++) {
        let s;
        for (let j = 0; j < 40; j++) {
          s = rr(24, LEN - 8);
          const t = s;
          if (!L.some(([a, b]) => t > a - 13 && t < a + b + 11) && !g.L.some(o => !o.star && Math.abs(o.s - t) < 16))
            break;
          s = null;
        }
        if (s === null) continue;
        const r = rail(s),
          m = g.model('u_gomi', P.x + r.p.x, r.p.y + 0.05, r.p.z, Math.atan2(-r.t.x, -r.t.z), 1.15);
        g.L.push({ m, s, h: 0 });
      }
    },
    idle(g, dt) {
      this.place(g, dt);
    },
    place(g, dt, cut) {
      const r = rail(g.s),
        c = O.cart,
        px = P.x + r.p.x + r.u.x * (g.o + 0.08),
        py = r.p.y + r.u.y * (g.o + 0.08),
        pz = r.p.z + r.u.z * (g.o + 0.08);
      M4.makeBasis(r.r.clone().negate(), r.u, r.t);
      c.position.set(px - P.x, py, pz);
      c.quaternion.setFromRotationMatrix(M4);
      const w = g.air ? clamp(-g.vo * 0.045, -0.35, 0.35) : 0;
      c.rotateX(w + (g.fall > 0 ? Math.sin(g.fall * 9) * 0.5 : 0));
      // 体は こしの 高さ（0.7）を 中心に かたむくので、その ぶんを あわせる
      player.pos.set(
        px + r.u.x * 0.7 - r.t.x * 0.4,
        py + r.u.y * 0.7 - 0.7 - r.t.y * 0.4,
        pz + r.u.z * 0.7 - r.t.z * 0.4
      );
      player.face = Math.atan2(r.t.x, r.t.z);
      player.tilt = Math.asin(clamp(-r.t.y, -1, 1)) * 0.9;
      player.pose = g.air || g.fall > 0 || r.t.y < -0.35 ? 'banzai' : 'sit';
      const a = rail(g.s + 7.5),
        b = [a.p.x, a.p.y, a.p.z],
        q = rail(g.s - 4.6);
      g.look(
        P.x + q.p.x + q.u.x * 3,
        q.p.y + q.u.y * 3 + g.o * 0.45,
        q.p.z + q.u.z * 3,
        P.x + b[0],
        b[1] + 0.9 + g.o * 0.3,
        b[2],
        64
      );
      if (cut) g.cut();
    },
    update(g, dt) {
      const r = rail(g.s),
        up = r.t.y > 0.12,
        want = Math.min(up ? 11.5 + g.lap : 99, 10.5 + g.lap * 1.4 + Math.max(0, 21 - r.p.y) * 0.3),
        L = gaps(g.lap);
      g.buf -= dt;
      if (g.fall > 0) {
        // おちた → 幽霊が もちあげて、つぎの 線路に のせて くれる
        g.fall -= dt;
        const t = 2 - g.fall;
        g.o = t < 0.55 ? g.o + ((g.vo -= 16 * dt), g.vo * dt) : lerp(g.o, 0.5, 1 - Math.exp(-dt * 4));
        if (t > 0.5 && !g.res) {
          g.res = 1;
          sfx('hyudoro');
          say({ pos: player.pos, tall: 2.4, pitch: 1.3 }, 'よいしょ。', 1.2);
        }
        if (t > 0.6) g.s += ((g.to - g.s) * dt) / Math.max(0.1, g.fall);
        const e = rail(g.s);
        for (const m of g.boo) {
          const i = m.userData.i;
          m.position.set(
            P.x + e.p.x + e.r.x * i * 1.15 - e.t.x * (i ? 0 : 1.5),
            e.p.y + g.o - 1.25 - (t < 0.6 ? (0.6 - t) * 20 : 0),
            e.p.z + e.r.z * i * 1.15 - e.t.z * (i ? 0 : 1.5)
          );
          m.rotation.y = Math.atan2(e.t.x, e.t.z);
        }
        if (g.fall <= 0) {
          g.v = 7;
          g.o = g.vo = 0;
          g.res = 0;
          for (const m of g.boo) m.position.y = -60;
        }
        this.place(g, dt);
        return;
      }
      g.v += (want - g.v) * Math.min(1, dt * (g.v < want ? 1.1 : 0.8));
      const s0 = g.s;
      g.s += g.v * dt;
      if (Math.floor(g.s * 0.55) !== Math.floor(s0 * 0.55) && !g.air) sfx('rail', 0.25);
      if (g.air) {
        g.vo -= G0 * dt;
        g.o += g.vo * dt;
        if (g.o <= 0 && !inGap(g.s, L)) {
          g.air = 0;
          g.o = g.vo = 0;
          player.shake = 0.18;
          sfx('land');
          for (let i = 0; i < 14; i++)
            spark(
              player.pos.x + rr(-0.7, 0.7),
              player.pos.y + 0.1,
              player.pos.z + rr(-0.7, 0.7),
              rr(-3, 3),
              rr(1, 4),
              rr(-3, 3),
              0xffb050,
              0.5,
              0.07,
              9
            );
          if (g.over1) {
            g.ren2++;
            const e = g.edge,
              b = e < 1.6 ? 60 : e < 3.4 ? 30 : 0;
            g.add(40 + b, b === 60 ? 'ギリギリ！！' : b ? 'ナイス ジャンプ！' : 'とびこえた！', 'ok');
            if (b === 60) sfx('just');
          }
          g.over1 = 0;
          if (g.buf > 0) jump(g);
        }
      }
      if (!g.air && inGap(g.s, L)) this.drop(g, L);
      else if (g.air && g.o < -0.7) this.drop(g, L);
      const u = ((g.s % LEN) + LEN) % LEN;
      for (const o of g.L) {
        if (o.hit) continue;
        o.m.rotation.y += o.star ? dt * 3 : 0;
        const d = Math.abs(o.s - u);
        if (d < 1.1 && (o.star ? Math.abs(o.h - 0.7 - g.o) < 1.5 : g.o < 0.75)) {
          o.hit = 1;
          if (o.star) {
            g.add(15, '', 'ok');
            sfx('star', Math.min(6, g.ren2 + 1));
            o.m.visible = false;
          } else {
            g.add(-Math.min(g.score, 20), 'ゴミばこ！', 'ng');
            sfx('kan');
            player.shake = 0.3;
            g.v *= 0.6;
            o.v = new V3(rr(-6, 6), 9, rr(-6, 6));
          }
        }
      }
      for (const o of g.L)
        if (o.v) {
          o.v.y -= 16 * dt;
          o.m.position.addScaledVector(o.v, dt);
          o.m.rotation.x += dt * 8;
        }
      if (g.s >= LEN + 11) {
        g.s -= LEN;
        g.lap++;
        if (g.lap >= 3) {
          g.s = 11;
          g.finish(Math.max(0, Math.round(g.score)));
          return;
        }
        g.add(50, '', 'ok');
        g.pop(g.lap === 1 ? '線路が へった！' : 'もっと へった！', 'keep');
        g.after(1.2, () => g.pop(''));
        setRails(g.lap);
        this.stars(g);
        sfx('crash');
      }
      this.place(g, dt);
    },
    drop(g, L) {
      const q = inGap(g.s, L) || L.reduce((a, b) => (Math.abs(a[0] - g.s) < Math.abs(b[0] - g.s) ? a : b));
      g.fall = 2;
      g.air = 0;
      g.over1 = 0;
      g.ren2 = 0;
      g.vo = Math.min(g.vo, 0);
      g.to = q[0] + q[1] + 1.2;
      g.add(-Math.min(g.score, 30), 'おちたーー！', 'ng');
      say(me, 'うわあああ！', 1.3);
      sfx('fall');
    },
    done() {
      player.tilt = 0;
    },
    clean() {
      O.ride = false;
      player.tilt = 0;
      player.pose = null;
      if (O.ra) {
        setRails(0);
        parkCart();
      }
    }
  }
);
function jump(g) {
  if (g.fall > 0 || g.st !== 'run') return;
  if (g.air) {
    g.buf = 0.16; // すこし はやく おしても、着地で とぶ
    return;
  }
  g.air = 1;
  g.vo = 7.6;
  g.o = 0.02;
  const u = ((g.s % LEN) + LEN) % LEN,
    q = gaps(g.lap).find(([a]) => a > u && a - u < 11);
  g.over1 = !!q;
  g.edge = q ? q[0] - u : 99;
  sfx('hop');
  sfx('dash');
}

/* ================= おどかす バイト ================= */
const RZ = -330; // ろうかは、ずっと おくに つくる
const GUEST = [
  ['girl', 'きゃーー！', 1],
  ['ossan', 'ぎゃあああ！', 1],
  ['neesan', 'ひいいっ！', 1],
  ['obasan', 'いやあああ！', 1],
  ['cook', 'ぬおおお！', 1],
  ['gasu', '……で？', 2],
  ['baa', 'あら、おひさしぶり。', 2]
];
function corridor() {
  const g = (O.ro = new THREE.Group());
  g.position.set(0, 0, RZ);
  const B = (w, h, d, c, x, y, z) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), c, g, x, y, z);
    m.receiveShadow = true;
    m.castShadow = false;
    return m;
  };
  B(34, 0.2, 9, 0x4a3a34, 0, -0.1, 0);
  for (let i = 0; i < 17; i++) B(1.96, 3.6, 0.1, i % 2 ? 0x5a4648 : 0x4c3c42, -16 + i * 2, 1.8, -2.4);
  for (let i = 0; i < 9; i++) B(0.24, 3.8, 0.24, 0x2a1e20, -16 + i * 4, 1.9, -2.25);
  B(34, 0.3, 0.3, 0x2a1e20, 0, 3.7, -2.25);
  // しょうじの 手・お札・ちょうちん
  for (const x of [-10.5, -4.2, 7.2]) {
    const c = lit('chochin', 1.1, 0xffa060);
    c.position.set(x, 2.5, -1.7);
    c.scale.setScalar(1.5);
    g.add(c);
  }
  for (const [x, y] of [
    [-8, 1.9],
    [-6.6, 1.5],
    [5.6, 2],
    [9, 1.7]
  ]) {
    const o = model('ofuda', g);
    o.position.set(x, y, -2.3);
    o.scale.setScalar(2.4);
  }
  const s = model('sotoba', g);
  s.position.set(3.6, 0, -1.7);
  const s2 = model('haimon', g);
  s2.position.set(-13, 0, -1.6);
  // おく（出口）の あかり
  const e = mesh(new THREE.PlaneGeometry(1.6, 2.6), 0xffe8b0, g, 14.6, 1.3, -2.3, { emissive: 0xffd890 });
  e.castShadow = false;
  const b = board([['出口', 60]], 1.2, 0.5, '#2a8a4a', '#fff', '#fff');
  b.position.set(14.6, 2.95, -2.28);
  g.add(b);
  P.g.add(g);
}
game(
  'yuen',
  'odokasu',
  'おどかす バイト',
  'お客さんが 井戸の まえに 来たら、画面を おして とびだす！　同僚（幽霊）は おどかさないこと',
  [800, 560, 300],
  {
    sec: 48,
    unit: '点',
    pad: { g: 'tap', down: g => boo(g), key: g => boo(g) },
    hud: g => `悲鳴 ${g.n || 0}回　${Math.round(g.score)}点`,
    setup(g) {
      if (!O.ro) corridor();
      O.ro.visible = true;
      if (!g.back) {
        g.h0 = time.hour;
        g.back = stage(18.9);
        $('app').classList.remove('film');
      }
      Object.assign(g, { L: [], n: 0, nx: 0.6, rise: 0, cd: 0, i: 0, ren2: 0 });
      g.X = P.x + 1.6;
      g.well = g.model('ido', g.X, 0, RZ - 0.6, 0, 1);
      g.sh = g.obj(new THREE.Group());
      // 白い 布と、ひたいの 三角
      const c = mesh(new THREE.ConeGeometry(0.13, 0.2, 3), 0xffffff, g.sh, 0, 0, 0);
      c.scale.z = 0.25;
      const nu = mesh(
        new THREE.LatheGeometry(
          [
            [0.16, -0.36],
            [0.3, -0.5],
            [0.36, -0.85],
            [0.44, -1.5]
          ].map(a => new THREE.Vector2(...a)),
          14
        ),
        0xf4f6ff,
        g.sh,
        0,
        0,
        -0.12,
        { side: THREE.DoubleSide }
      );
      nu.castShadow = true;
      g.zone = g.obj(
        new THREE.Mesh(
          new THREE.PlaneGeometry(1.7, 1.5).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0x8affc0, transparent: true, opacity: 0.16, depthWrite: false })
        ),
        g.X - 0.95,
        0.03,
        RZ + 1.05
      );
      player.hold = '';
      this.pose(g, 0);
    },
    idle(g, dt) {
      this.pose(g, dt);
    },
    pose(g) {
      const k = g.rise;
      player.pos.set(g.X, lerp(-0.95, 0.5, k), RZ - 0.55);
      player.face = -0.5;
      player.pose = k > 0.1 ? 'tele' : 'idle';
      g.sh.position.set(g.X, lerp(0.4, 1.92, k), RZ - 0.42);
      g.look(g.X - 2.6, 2.1, RZ + 7.4, g.X - 2.2, 1.15, RZ, 50);
    },
    come(g) {
      const hard = clamp(g.t / 42),
        gh = g.i > 2 && Math.random() < 0.22,
        q = GUEST[g.i < 2 ? g.i : (Math.random() * GUEST.length) | 0];
      g.i++;
      const root = g.obj(new THREE.Group(), g.X - 10.5, 0, RZ + 1.05),
        o = { x: -10.5, root, v: rr(1.7, 2.3) + hard * 1.5, k: gh ? 'do' : 'kyaku', t: 0, hp: gh ? 1 : q[2], q };
      if (gh) {
        const m = lit('yurei', 0.95);
        root.add(m);
        o.m = m;
        const nb = board(
          [
            ['STAFF', 40],
            ['研修中', 30]
          ],
          0.42,
          0.26,
          '#fff',
          '#c02020',
          '#c02020'
        );
        nb.position.set(0, 1.0, 0.34);
        m.add(nb);
      } else {
        if (!PEOPLE[q[0]]) return g.drop(root);
        o.r = new Rig(q[0]);
        root.add(o.r.root);
      }
      root.rotation.y = Math.PI / 2;
      o.p = { pos: root.position, tall: 2, pitch: q[0] === 'girl' ? 1.5 : 1 };
      g.L.push(o);
    },
    update(g, dt) {
      const hard = clamp(g.t / 42);
      g.cd -= dt;
      g.rise += ((g.cd > 0.35 ? 1 : 0) - g.rise) * (1 - Math.exp(-dt * 16));
      if ((g.nx -= dt) < 0) {
        g.nx = lerp(3, 1.55, hard) * rr(0.85, 1.25);
        this.come(g);
      }
      for (let i = g.L.length - 1; i >= 0; i--) {
        const o = g.L[i];
        o.t += dt;
        if (o.run) {
          // にげる
          o.run += dt;
          const v = o.run < 0.45 ? 0 : 6.5;
          o.x -= v * dt;
          if (o.r) {
            if (v) {
              o.root.rotation.y = -Math.PI / 2;
              o.r.walk(dt, v, 1);
              o.r.apply();
            } else {
              o.r.set(POSE.ears(o.t), 20, dt);
              o.r.apply();
            }
            o.root.position.y = o.run < 0.45 ? Math.sin((o.run / 0.45) * Math.PI) * 0.5 : 0;
          } else {
            o.m.rotation.z += dt * 4;
            o.root.position.y -= dt * 0.9;
          }
        } else {
          const st = o.stop > 0;
          if (st) o.stop -= dt;
          else o.x += o.v * dt;
          if (o.r) {
            if (st) o.r.set(POSE.idle(o.t), 9, dt);
            else o.r.walk(dt, o.v, 1);
            o.r.apply();
          } else o.root.position.y = 0.15 + Math.sin(o.t * 3) * 0.06;
          if (o.x > 1.2 && !o.past) {
            o.past = 1;
            if (o.k === 'kyaku') {
              g.ren2 = 0;
              g.add(-Math.min(g.score, 10), 'スルー された', 'ng');
              say(o.p, pick(['……なんか 井戸が あった。', 'ここ、作りもの っぽいね。', '出口 あっちだって。']), 1.5);
            } else {
              g.add(10, '');
              say(o.p, 'おつかれさまでーす。', 1.3);
            }
          }
        }
        o.root.position.x = g.X + o.x;
        if (o.x > 11 || o.x < -12 || o.root.position.y < -3) {
          g.drop(o.root);
          g.L.splice(i, 1);
        }
      }
      this.pose(g, dt);
    },
    done(g) {
      g.score = Math.max(0, Math.round(g.score));
    },
    clean(g) {
      if (O.ro) O.ro.visible = false;
      g.back?.(g.h0);
      g.back = null;
      player.pose = null;
    },
    after() {
      A.fun('baito');
    }
  }
);
function boo(g) {
  if (g.st !== 'run' || g.cd > 0) return;
  g.cd = 0.85;
  sfx('hyudoro');
  // いちばん 近い お客さん
  const o = g.L.filter(q => !q.run && !q.past && q.x > -3.6 && q.x < 1.3).sort(
    (a, b) => Math.abs(a.x + 0.9) - Math.abs(b.x + 0.9)
  )[0];
  if (!o) {
    g.ren2 = 0;
    g.pop('だれも いない……', 'ng');
    return;
  }
  if (o.k === 'do') {
    o.run = 0.01;
    g.ren2 = 0;
    g.add(-Math.min(g.score, 30), '同僚が 気絶した', 'ng');
    say(o.p, 'ひっ！　お、おばけ……！', 1.5);
    sfx('sakebi');
    return;
  }
  const d = Math.abs(o.x + 0.9),
    v = d < 0.55 ? 50 : d < 1.3 ? 30 : 15;
  o.hp--;
  if (o.hp > 0) {
    o.stop = 0.5;
    g.add(10, 'まだ 平気そう', 'ok');
    say(o.p, o.q[1], 1.3);
    g.cd = 0.5;
    return;
  }
  o.run = 0.01;
  g.n++;
  g.ren2++;
  g.add(v + Math.min(20, g.ren2 * 2), v === 50 ? '絶叫！！' : v === 30 ? '悲鳴！' : 'びくっ', 'ok');
  sfx('sakebi');
  if (v === 50) player.shake = 0.15;
  say(o.p, o.q[2] > 1 ? 'ぎゃああああ！！' : o.q[1], 1.4);
}
export const jettoDbg = { LEN, gaps };
