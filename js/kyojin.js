// 巨人の村（北の 峠道の 先）：家も 自販機も 10ばい。ここでは ぼくが「小人の 襲来」
import * as THREE from './three.js';
import { model } from './assets.js';
import { basho, skyline, clouds, game, film, chimei, clamp } from './basho.js';
import { player, cam } from './player.js';
import { ROADS } from './map.js';
import { heal, eat } from './store.js';
import { time } from './daynight.js';
import { later } from './timer.js';
import { POSE } from './rig.js';
import { wear } from './hito.js';
import { say } from './villagers.js';
import { mesh, me } from './parts.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { rr } from './game.js';

const V3 = THREE.Vector3,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  rnd = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1,
  n2 = (x, z) => Math.sin(x * 0.11 + Math.sin(z * 0.09) * 1.7) * Math.cos(z * 0.1 + x * 0.05),
  road = ROADS.find(r => r.name === '峠道').pts,
  north = (() => {
    for (let i = 1; i < road.length; i++) {
      const [a, b] = [road[i - 1], road[i]].sort((p, q) => p[1] - q[1]);
      if (a[1] <= -254 && b[1] > -254) return lerp(a[0], b[0], (-254 - a[1]) / (b[1] - a[1]));
    }
    return 130;
  })(),
  X10 = 10,
  GZ = [-27, -9], // ござの まん中
  KID = [15, -2, -0.9];
let A,
  P,
  N = {},
  O = { up: 0 };
const H = (x, z) => n2(x, z) * 0.35 + 9 * smooth(60, 95, Math.abs(x)) + 5 * smooth(76, 100, z);
basho('kyojin', {
  name: '巨人の村',
  sub: '峠の むこう　なにもかも 10ばい',
  files: ['models16'],
  people: [],
  gate: [north, -254, 0, 5],
  fuda: [
    north + 5.4,
    -247,
    [
      ['巨人の村', 44],
      ['↑ 足もと 注意', 28]
    ]
  ],
  label: '巨人の村へ いく',
  start: [0, 60, Math.PI],
  door: [0, 67],
  exit: '日向町へ かえる',
  exitR: 4,
  h: H,
  kind: () => 'grass',
  edge: [-54, -44, 54, 72],
  bgm: 'kyojin',
  map: { src: 'assets/map_kyojin.webp', x: -75, z: -72, L: 150, c: '#7c8f4e', top: 300 },
  names: [
    ['ござ（おやつ）', GZ[0], GZ[1], 1],
    ['自販機', 31, -24, 1],
    ['半鐘', -19, 36, 1],
    ['日向町へ', 0, 67, 1]
  ],
  build,
  update,
  arrive
});
/* ---------- 村 ---------- */
function build(p) {
  P = p;
  A = p.api;
  p.ground({
    x0: -150,
    x1: 150,
    z0: -190,
    z1: 110,
    nx: 100,
    nz: 100,
    third: 'gravel',
    rep: 0.055,
    mix(x, z) {
      const r = smooth(13, 8, Math.abs(x + n2(x, z * 2) * 3)),
        g = clamp(0.55 + n2(x * 1.9, z * 1.7) * 0.6) * (1 - r);
      return [g, 1 - g - r * 0.35, r * 0.35];
    },
    col: (x, z) => {
      const v = 1 + n2(x * 2.3, z * 2.1) * 0.09;
      return [v, v, v * 0.94];
    }
  });
  skyline(p, 620, a => 60 + 40 * Math.sin(a * 19 + 1) + 18 * Math.sin(a * 50) + 8 * Math.sin(a * 143));
  clouds(p, [
    [2.5, 0, 620, 260],
    [3.6, 1, 560, 220],
    [-1.7, 3, 430, 190],
    [0.4, 2, 460, 230],
    [1.5, 0, 520, 210],
    [-0.8, 1, 500, 200]
  ]);
  /* 10ばいの 建物 */
  p.put('kominka', -14, -142, 0, X10, 0);
  p.put('house_b', 128, -96, -0.5, X10, 2);
  p.put('shed', -118, -62, 1.1, X10, 4);
  p.put('laundry', 62, -62, -0.35, X10);
  p.put('h7a', -150, -150, 0.5, X10, 2);
  for (const [x, z, r] of [
    [-62, 52, 0],
    [-60, -58, 0]
  ])
    p.put('pole', x, z, r + Math.PI / 2, X10);
  for (const s of [-1, 0, 1]) {
    const L = [];
    for (let i = 0; i <= 16; i++) {
      const k = i / 16;
      L.push(new V3(lerp(-62, -60, k) + 0, 84 - 26 * k * (1 - k) * 1.3, lerp(52, -58, k) + s * 0));
      L[i].x += s * 7;
    }
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(L), 20, 0.16, 5), 0x1c1e22, p.g, 0, 0, 0).castShadow = false;
  }
  p.put('vending', 31, -26, -0.55, X10);
  p.solid(32, -26.6, 28, 11, 19, -0.55);
  p.put('post', 27, 26, -1.9, X10);
  p.post(27, 26, 3, 16);
  p.put('g_hansho', -19, 36, Math.PI / 2 - 0.25, X10);
  for (const s of [-1, 1]) p.post(-19 + s * 1.3, 36 + s * 5.3, 0.7, 26);
  /* ござの 上 */
  const [gx, gz] = GZ,
    y = (O.y = 0.45),
    G = (n, x, z, r = 0, s = X10) => p.put(n, gx + x, gz + z, r, s, y + 0.1);
  p.put('g_goza', gx, gz, 0, X10, y);
  p.floor(gx, gz, 22, 18, y + 0.1, 'grass');
  G('g_kashi', -6.4, -5.8, 0.4, 14);
  p.post(gx - 6.4, gz - 5.8, 1.7, 1.8);
  for (const [x, z] of [
    [-8.6, 1.6],
    [6.6, -6.8]
  ]) {
    G('g_yunomi', x, z, x, 14);
    p.post(gx + x, gz + z, 0.55, 1.7);
  }
  for (const [x, z] of [
    [8.7, 4.8],
    [9.6, 5.6],
    [8.9, 6.3]
  ]) {
    G('g_mikan', x, z, x * 2, 12);
    p.post(gx + x, gz + z, 0.42, 1.1);
  }
  G('g_zabuton', 0, -12.4, 0.05);
  G('g_zabuton', -14.6, 0, 0.1);
  p.put('g_geta', -11, 4.5, 0.5, 13);
  p.solid(-11, 4.5, 2.6, 3, 1, 0.5);
  /* 虫かご・たんぽぽ・草 */
  p.put('g_kago', 7, -7.5, 0.75, 20);
  p.solid(7, -7.5, 4, 2.6, 3.2, 0.75);
  p.sign([['こびと', 70]], 9.1, -5.2, 0.75, 1.5, 0.66, { y: 1.9 });
  p.put('g_spray', -41, 3.4, 0.5, 14);
  p.post(-41, 3.4, 0.6, 3.5);
  p.sign(
    [
      ['コビトコロリ', 40],
      ['※目に 入ると いたい だけ', 18]
    ],
    -40.2,
    5.2,
    0.4,
    1.7,
    0.6,
    { y: 0.9 }
  );
  const K = [[], []],
    T = [];
  for (let i = 0; i < 620; i++) {
    const x = rnd(i) * 250 - 125,
      z = rnd(i + 0.37) * 190 - 100;
    if (Math.abs(x) < 15 || (Math.abs(x) < 48 && z > -46 && z < 74 && rnd(i + 0.8) < 0.83)) continue;
    if (
      Math.hypot((x - gx) / 20, (z - gz) / 17) < 1 ||
      Math.hypot(x - 30, z + 20) < 17 ||
      Math.hypot(x - 15, z + 2) < 12
    )
      continue;
    if (Math.hypot(x + 21, z - 36) < 12) continue;
    K[i % 2].push([x, z, i, 9 + rnd(i + 0.6) * 6]);
  }
  for (let i = 0; i < 44; i++) {
    const x = rnd(i + 50) * 104 - 52,
      z = rnd(i + 50.4) * 112 - 42;
    if (
      Math.abs(x) < 9 ||
      Math.hypot(x - gx, z - gz) < 19 ||
      Math.hypot(x - 30, z + 20) < 14 ||
      Math.hypot(x - 14, z + 3) < 11
    )
      continue;
    T.push([x, z, i, 10 + rnd(i) * 3]);
    p.post(x, z, 0.35, 3);
  }
  p.many('g_kusa1', K[0]);
  p.many('g_kusa2', K[1]);
  p.many('g_tampopo', T);
  p.many(
    'sunflower',
    [-46, -38, -30, 22, 31, 40, 49].map((x, i) => [x, -62 - (i % 2) * 5, 0.1 * i - 0.2, X10 * (0.9 + 0.06 * (i % 3))])
  );
  const R = [];
  for (let i = 0; i < 90; i++) {
    const x = rnd(i + 9) * 100 - 50,
      z = rnd(i + 9.4) * 120 - 46,
      s = 0.25 + rnd(i + 9.8) ** 3 * 1.5;
    if (Math.hypot((x - gx) / 15, (z - gz) / 13) < 1 || (Math.abs(x) < 5 && s > 0.5)) continue;
    R.push([x, z, i, s]);
    if (s > 0.55) p.post(x, z, s * 0.9, H(x, z) + s * 0.8);
  }
  p.many('rock', R);
  p.sign(
    [
      ['巨人の村', 54],
      ['小人 おことわり', 26]
    ],
    -9.5,
    42,
    0.25,
    7.6,
    3.8,
    { y: 6, bg: '#efe2c4', fg: '#2a1a10', edge: '#7a5a3a' }
  );
  people(p);
  mushi(p);
  p.spot(26.5, -16, 5, '自販機を けとばす', kick, { ok: () => !O.can });
  p.spot(0, 0, 999, 'よじのぼって のむ', drink, {
    ok: q => O.can && O.can.t > 1.3 && Math.hypot(q.x - P.x - O.can.m.position.x, q.z - O.can.m.position.z) < 2.6
  });
  p.game('kobito', gx + 7.5, gz + 9.6, 3.2);
}
/* ---------- 巨人たち ---------- */
function people(p) {
  const big = o => p.who({ s: X10, pitch: 0.5, blind: 1, fix: 1, far: 190, ...o });
  // 見はり番：半鐘を たたく
  N.ban = big({
    k: 'ban',
    body: 'giant',
    name: '見はり番の 巨人',
    at: [-30, 37, 1.5],
    R: 7,
    act: t => {
      const k = O.ring > 0 ? Math.max(0, Math.sin(t * 9)) : 0;
      return {
        ...POSE.idle(t),
        ru: O.ring > 0 ? -1.9 + k * 0.5 : -0.1,
        rf: O.ring > 0 ? -0.5 - k * 0.3 : -0.3,
        hx: O.ring > 0 ? 0.25 : 0.05
      };
    },
    put(r) {
      const b = mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.3, 10).rotateX(Math.PI / 2),
        0x9a7a50,
        r.handR,
        0,
        0,
        0.14
      );
      b.castShadow = true;
      wear(r, 'y_megane', 0.03, 0.1);
    },
    lines: [
      '小人だーっ！　……あ、ちかくで 見ると、あんがい かわいいな。',
      'まえに 小人が 来たのは 200年まえ。つまようじを 1本 とられた。',
      'おまえの 町にも、うちの 若いのが 行ったろう。電車を ふんだ やつ。',
      '小人は さされると かゆい、と きいて いる。',
      '襲来の マニュアル：①さけぶ ②鐘を ならす ③おちゃを のむ。'
    ]
  });
  // とうさん：ござで おやつ。ハエたたき
  N.tou = big({
    k: 'tou',
    body: 'giant',
    name: '巨人の とうさん',
    at: [GZ[0], GZ[1] - 12.4, 0, 0.9],
    seat: 0.1,
    R: 8.5,
    act: t => ({
      ...POSE.agura(t * 0.25),
      ru: -1.1 + (O.slap || 0) * 0.5,
      rf: -0.9 + (O.slap || 0) * 0.5,
      lu: -0.75,
      lf: -1.1,
      hx: 0.34
    }),
    put(r) {
      const h = model('g_hae', r.handR);
      h.rotation.set(0.3, 0, 0);
      h.scale.setScalar(1.5);
      O.hae = h;
      wear(r, 'y_megane', 0.03, 0.1);
    },
    lines: [
      '動くな……。そこに、小人が いる。',
      'さっき 角砂糖が 1こ、歩いて いった。とうとう おれも 年かと。',
      '小人の 襲来は、夏の 風物詩だな。',
      'うちの むすこが、そっちの 町で 駅員を してる？　……りっぱに なった。',
      'ハエたたきで すまんな。武器は これしか ない。'
    ],
    deal: {
      l: 'おやつを ねらう',
      f: () => (later(0.3, () => A.end()), later(0.45, () => A.game('kobito')), '……やはり、小人か。さあ、やるか。')
    }
  });
  N.baa = big({
    k: 'baa',
    body: 'baa',
    name: '巨人の おばあちゃん',
    at: [GZ[0] - 14.6, GZ[1], Math.PI / 2, 0.9],
    pose: 'seiza',
    seat: 0.12,
    R: 9,
    tint: [0.95, 0.85, 1.15],
    lines: [
      'おや、ことしの 小人は、ぼうしを かぶって いるねえ。',
      'ちゃんと 食べてるかい？　そんなに 小さくて……。10ばい 食べな。',
      'むかしは 小人が たんすの うらに、よく いたもんだよ。',
      'みかん、ひとつ もって おいき。……もてないかい。そうかい。',
      'おまえさんの お母さんも、さぞ 小さいんだろうねえ。'
    ]
  });
  N.okaa = big({
    k: 'okaa',
    body: 'neesan',
    name: '巨人の おくさん',
    at: [40, -44, -0.5],
    R: 12,
    tint: [1.2, 0.9, 0.75],
    act: t => ({
      ...POSE.idle(t),
      lu: -2.2 + Math.sin(t) * 0.1,
      ru: -2.2 - Math.sin(t) * 0.1,
      lf: -0.5,
      rf: -0.5,
      li: 0.25,
      ri: 0.25
    }),
    lines: [
      'きゃあっ！　……なんだ、小人か。ゴ……かと 思った。',
      'シーツ 1まいで、あなたの 学校が くるめるわね。',
      'せんたくばさみに、はさまれないでね。とれないから。'
    ]
  });
  // 散歩の じいさん
  big({
    k: 'jii',
    body: 'jii',
    name: '散歩中の 巨人',
    at: [-3, -30, 0],
    sp: 0.34,
    walk: [
      [-3, 46, 5, 0],
      [3, -58, 6, 3.1]
    ],
    R: 6,
    tint: [0.8, 1, 0.85],
    step(dt, t, n) {
      const s = Math.sin(n.r.phase || 0) > 0;
      if (s !== n.foot) {
        n.foot = s;
        const d = Math.hypot(player.pos.x - n.g.position.x, player.pos.z - n.g.position.z);
        if (d < 46 && n.g.position.distanceTo(n.was || n.g.position) > 0.1) {
          sfx('stomp', 0.4);
          player.shake = Math.max(player.shake || 0, 0.16 * (1 - d / 46));
        }
        n.was = n.g.position.clone();
      }
    },
    lines: [
      'ん？　いま、なにか ふんだか？',
      'まい朝、となりの 県まで 散歩じゃ。',
      '足もとを 見て 歩く。わしの くせで、おまえさんらの ためじゃ。'
    ]
  });
  // 子ども：虫あみと 虫かご
  N.kid = big({
    k: 'kid',
    body: 'boy',
    name: '巨人の 子',
    at: [...KID],
    s: 9.5,
    pitch: 0.8,
    R: 7.5,
    tint: [1.25, 1.05, 0.6],
    act: t => {
      const k = O.up,
        a = POSE.crouch(t * 0.6),
        b = POSE.idle(t),
        o = {};
      for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k);
      o.hx = lerp(0.42, 0.2, k);
      o.tx = lerp(0.5, 0.06, k);
      o.hz = 0.1 * Math.sin(t * 0.7);
      return o;
    },
    step(dt, t, n) {
      // 右の てのひらを、地面から 顔の まえまで
      const q = new V3(lerp(-0.1, -0.1, O.up), lerp(0.06, 1.02, O.up), lerp(0.62, 0.42, O.up));
      n.r.reach('upperarm_r', 'lowerarm_r', 'hand_r', q, new V3(-0.6, -0.6, 0.1));
      O.palm = n.r.root.localToWorld(q.clone());
    },
    lines: [
      'しゃべった！　小人、しゃべった！',
      '……あれ？　ぼくと おなじ ぼうし。まね しないでよ。',
      'これ、虫かご。ふかふかに して あるよ。……入る？',
      'なに 食べるの？　きゅうり？',
      'なつやすみの じゆうけんきゅう、「小人」に する。',
      'ねえ、あと 何年 生きるの？　カブトより ながい？'
    ],
    deal: {
      l: 'てのひらに のる',
      f: () => (later(0.3, () => A.end()), later(0.5, palm), 'いいの！？　そーっと……そーっと……。')
    }
  });
  p.spot(KID[0] - 6.6, KID[1] + 4.4, 3, 'てのひらに のる', palm);
  p.post(KID[0], KID[1], 3.4, 9);
  p.post(-30, 37, 2.6, 9);
  p.post(GZ[0], GZ[1] - 12.8, 4, 9);
  p.post(GZ[0] - 15, GZ[1], 3.4, 9);
  p.post(40, -44, 2.6, 9);
}
/* ---------- 虫 ---------- */
function mushi(p) {
  O.kabu = p.put('beetle', 12, 24, -2.2, 34);
  p.post(12, 24, 1.5, 1.6);
  // とぶ ときだけ ひらく 羽（虫は 34ばいに して あるので、その ぶん 小さく）
  O.hane = [-1, 1].map(s => {
    const w = mesh(
      new THREE.CircleGeometry(0.03, 14)
        .scale(1, 0.42, 1)
        .rotateX(-Math.PI / 2)
        .translate(s * 0.032, 0, -0.006),
      0xf4e4c0,
      O.kabu,
      0,
      0.034,
      -0.004,
      { transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }
    );
    w.castShadow = w.visible = false;
    return w;
  });
  p.spot(12, 24, 3.6, 'カブトムシに のる', fly);
  O.kuwa = p.put('stag', -12, 20, 0.8, 30);
  p.post(-12, 20, 1.3, 1.2);
  // 角砂糖を はこぶ アリ
  O.ari = [0, 1, 2, 3, 4].map(i => {
    const m = p.put('g_ari', 0, 0, 0, 0.85);
    if (i % 2 === 0) mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), 0xfcfaf4, m, 0, 0.66, 0.35);
    m.userData.i = i;
    return m;
  });
  const w = (O.cho = new THREE.Group());
  for (const s of [1, -1]) {
    const q = model('swallowtail', w);
    q.scale.set(s * 42, 42, 42);
    q.userData.s = s;
  }
  p.g.add(w);
}
const ARI = new THREE.CatmullRomCurve3(
  [
    [-17, 1],
    [-8, 8],
    [-3, 13],
    [4, 16],
    [17, 19],
    [30, 14],
    [40, 8]
  ].map(([x, z]) => new V3(x, 0, z))
);

/* ---------- 小人の 襲来 ---------- */
function arrive(p, again) {
  O.up = 0;
  O.ring = 0;
  O.can && p.g.remove(O.can.m);
  O.can = null;
  if (again) return;
  const at = (s, f) => later(s, () => P.d.P && player.pos.x > 5600 && f());
  at(3.1, () => {
    O.ring = 4.2;
    for (let i = 0; i < 4; i++) at(i * 1.05, () => (sfx('hansho'), (player.shake = 0.1)));
    if (N.ban.p) say(N.ban.p, '小人だーーーっ！！', 2.6, true);
  });
  at(4.3, () => {
    chimei('小人の 襲来', '巨人の村に　小人が 1ぴき', true);
    sfx('omen');
  });
  at(6.3, () => N.tou.p && say(N.tou.p, '……さあ、やるか。', 2.6));
  at(8, () => N.kid.p && say(N.kid.p, 'つかまえて いい！？', 2.4));
}
/* ---------- てのひら ---------- */
function palm() {
  const k = N.kid,
    q = player.pos,
    T = k.p.tall;
  let L = 0;
  const line = (i, t, T, f) => {
    if (L === i && t > T) {
      L++;
      f();
    }
  };
  film({
    sec: 12.6,
    start() {
      O.up = 0;
      player.pose = 'idle';
      sfx('page');
    },
    tick(t, dt, eye) {
      O.up = t < 9.6 ? smooth(1.4, 3.6, t) : 1 - smooth(9.8, 11.8, t);
      const h = O.palm || q,
        g = k.g.position;
      q.set(h.x + Math.sin(k.face) * 0.35, h.y + 0.26, h.z + Math.cos(k.face) * 0.35);
      player.face = Math.atan2(g.x - h.x, g.z - h.z);
      player.pose = t > 1.6 && t < 3.4 ? 'ears' : t > 9.8 && t < 11.6 ? 'ears' : 'idle';
      k.p.tall = lerp(8.6, 11.6, O.up);
      const f = k.face,
        z = smooth(3, 5, t) * (1 - smooth(8.8, 10.4, t)),
        a = f + lerp(1.15, 0.72, z),
        u = O.up,
        R = lerp(15, 5.4, z);
      eye.position.set(h.x + Math.sin(a) * R, lerp(3.2, h.y + 1.2, u), h.z + Math.cos(a) * R);
      eye.lookAt(lerp(h.x, g.x, 0.3), lerp(4.4, h.y + 0.9, u), lerp(h.z, g.z, 0.3));
      line(0, t, 0.3, () => say(k.p, 'そーっと……。', 1.2));
      line(1, t, 3.9, () => (say(k.p, '……ちいさい。', 1.6), sfx('hyu')));
      line(2, t, 5.7, () => say(k.p, 'かあさーん、これ、飼って いいーー？', 2.3));
      line(
        3,
        t,
        8.1,
        () => (say(N.okaa.p, 'もとの ところに かえして らっしゃい！！', 2.2, true), (player.shake = 0.3), sfx('stomp'))
      );
      line(4, t, 10, () => say(k.p, '……はぁい。', 1.8));
    },
    end() {
      O.up = 0;
      k.p.tall = T;
      A.fun('tenohira');
      player.pos.set(P.x + KID[0] - 7.4, H(KID[0] - 7.4, KID[1] + 5) + 0.05, KID[1] + 5);
      player.pose = null;
      cam.yaw = Math.PI * 0.72;
    }
  });
}
/* ---------- 自販機 ---------- */
function kick() {
  const q = player.pos;
  player.face = Math.atan2(P.x + 31 - q.x, -26 - q.z);
  sfx('bighit');
  player.shake = 0.3;
  say(me, 'えいっ！', 1);
  later(0.7, () => {
    sfx('stomp');
    player.shake = 0.5;
    const m = P.put('g_can', 24.6, -18.6, 0, 12, 4);
    m.rotation.order = 'YXZ';
    O.can = { m, t: 0 };
  });
}
function drink() {
  const c = O.can;
  player.lock = true;
  player.pose = 'agura';
  const g = c.m.position;
  player.pos.set(P.x + g.x, g.y + 1.45, g.z);
  cam.pitch = 0.05;
  sfx('can');
  later(0.5, () => sfx('eat'));
  later(1.3, () => sfx('eat'));
  later(2.2, () => {
    player.lock = false;
    player.pose = null;
    player.pos.set(P.x + g.x - 1.6, H(g.x - 1.6, g.z + 1.4) + 0.1, g.z + 1.4);
    heal(100);
    eat(60);
    A.fun('kyokan');
    A.toast('巨人サイダー　350リットル', '3口で おなか いっぱい。のこりは アリに あげた。', 4);
    P.g.remove(c.m);
    O.can = null;
  });
}
/* ---------- カブトムシで ひとっとび ---------- */
function fly() {
  const b = O.kabu,
    home = b.position.clone(),
    ry = b.rotation.y,
    C = new THREE.CatmullRomCurve3(
      [
        [home.x, home.y, home.z],
        [home.x - 3, 5, home.z - 5],
        [-4, 17, 2],
        [-22, 24, -28],
        [-6, 40, -58],
        [30, 46, -46],
        [44, 30, -4],
        [30, 15, 20],
        [home.x + 4, 5, home.z + 2],
        [home.x, home.y, home.z]
      ].map(a => new V3(...a))
    ),
    q = new V3(),
    d = new V3();
  let hum = 0;
  film({
    sec: 15.5,
    start() {
      say(me, 'わっ、とんだ！', 1.6);
    },
    tick(t, dt, eye) {
      const k = clamp((t - 0.6) / 14.2),
        u = k * k * (3 - 2 * k);
      C.getPoint(u, q);
      C.getTangent(Math.min(0.999, u + 0.001), d);
      b.position.copy(q);
      b.position.y += Math.sin(t * 40) * 0.03;
      const a = Math.atan2(d.x, d.z);
      b.rotation.set(-d.y * 0.2, k > 0 && k < 1 ? a : ry, 0, 'YXZ');
      const e = 0.92;
      player.pos.set(P.x + q.x - Math.sin(a) * 0.3, b.position.y + e - d.y * 0.1, q.z - Math.cos(a) * 0.3);
      O.hane.forEach((w, i) => {
        w.visible = k > 0 && k < 1;
        w.rotation.z = (i ? 1 : -1) * (0.35 + Math.sin(t * 70) * 0.6);
      });
      player.face = a;
      player.pose = 'floor';
      if ((hum -= dt) < 0 && k > 0 && k < 1) {
        hum = 0.5;
        sfx('buun');
      }
      const w = smooth(0, 0.14, k) * (1 - smooth(0.88, 1, k)),
        r = lerp(6, 9.5, w);
      eye.position.set(P.x + q.x - Math.sin(a - 0.5) * r, q.y + 3.2, q.z - Math.cos(a - 0.5) * r);
      eye.lookAt(P.x + q.x + d.x * 5, q.y + 0.6, q.z + d.z * 5);
    },
    end() {
      b.position.copy(home);
      b.rotation.set(0, ry, 0);
      for (const w of O.hane) w.visible = false;
      player.pose = null;
      player.pos.set(P.x + home.x - 2.6, H(home.x - 2.6, home.z + 1) + 0.05, home.z + 1);
      A.fun('kabutobi');
    }
  });
}
/* ---------- 毎フレーム ---------- */
function update(dt, now) {
  O.ring = Math.max(0, (O.ring || 0) - dt);
  O.ari.forEach(m => {
    const u = (now * 0.022 + m.userData.i * 0.2) % 1,
      a = ARI.getPoint(u),
      t = ARI.getTangent(u);
    m.position.set(a.x, H(a.x, a.z) + Math.abs(Math.sin(now * 9 + m.userData.i)) * 0.03, a.z);
    m.rotation.y = Math.atan2(t.x, t.z);
    m.visible = u > 0.02 && u < 0.98;
  });
  const c = O.cho,
    a = now * 0.22;
  c.position.set(Math.sin(a) * 26 + 4, 10.5 + Math.sin(now * 0.9) * 2.4, Math.cos(a * 1.3) * 26 + 14);
  c.rotation.y = Math.atan2(Math.cos(a) * 26 * 0.22, -Math.sin(a * 1.3) * 26 * 0.286);
  for (const w of c.children) w.rotation.z = w.userData.s * (0.25 + Math.sin(now * 8) * 0.75);
  c.visible = time.night < 0.5;
  O.kuwa.rotation.y = 0.8 + Math.sin(now * 0.4) * 0.3;
  const q = O.can;
  if (q && q.t < 1.4) {
    q.t += dt;
    const k = Math.min(1, q.t / 1.2),
      x = lerp(24.6, 19, k),
      z = lerp(-18.6, -10, k);
    q.m.position.set(x, H(x, z) + Math.abs(Math.cos(k * 7.8)) * 3.4 * (1 - k) ** 1.4, z);
    q.m.rotation.set((1 - k) * 9, 0.4, 0);
    if (q.t >= 1.4) sfx('can');
  }
}

/* ================= おやつを ねらえ ================= */
const SIZE = 30;
game(
  'kyojin',
  'kobito',
  'おやつを ねらえ',
  '角砂糖を ひろって あつめる。黒い 影が 出たら、ハエたたきが おちて くる！',
  [300, 200, 110],
  {
    sec: 45,
    unit: '点',
    free: true,
    alone: true,
    far: 'kyojin',
    hud: g => `角砂糖 ${g.n || 0}こ　${Math.round(g.score)}点`,
    setup(g) {
      Object.assign(g, { L: [], B: [], n: 0, wait: 2, pe: 0, ren2: 0, Y: O.y + 0.1 + P.h(...GZ) * 0 });
      g.put(P.x + GZ[0] + 6, GZ[1] + 6.4, Math.PI, g.Y);
      for (let i = 0; i < 6; i++) this.sugar(g);
      this.eyes(g);
      cam.yaw = 0;
      if (N.tou.p) say(N.tou.p, '……さあ、やるか。', 2);
    },
    eyes(g) {
      const p = player.pos,
        k = clamp((p.x - P.x - GZ[0]) / 11, -1, 1),
        j = clamp((p.z - GZ[1]) / 8, -1, 1);
      g.look(
        P.x + GZ[0] + k * 6.4,
        g.Y + 9.4,
        GZ[1] + 14.4 + j * 3,
        P.x + GZ[0] + k * 5.6,
        g.Y + 0.9,
        GZ[1] + 0.3 + j * 3,
        50
      );
    },
    sugar(g) {
      const gold = Math.random() < 0.14;
      let x, z;
      for (let i = 0; i < 20; i++) {
        x = rr(-9.6, 9.6);
        z = rr(-5, 7.6);
        if (
          Math.hypot(x + 8.6, z - 1.6) > 1.7 &&
          Math.hypot(x - 9, z - 5.5) > 2 &&
          Math.hypot(x + 6.4, z + 5.8) > 2.6 &&
          Math.hypot(player.pos.x - P.x - GZ[0] - x, player.pos.z - GZ[1] - z) > 3
        )
          break;
      }
      const m = g.obj(new THREE.Group(), P.x + GZ[0] + x, g.Y + 0.35, GZ[1] + z);
      if (gold) {
        const q = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 18), 0xd88a3a, m, 0, 0.3, 0);
        q.rotation.x = 1.3;
      } else mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), 0xfdfbf6, m, 0, 0, 0);
      m.rotation.y = rr(0, 3);
      g.L.push({ m, gold });
    },
    idle(g) {
      this.eyes(g);
    },
    update(g, dt, now) {
      const p = player.pos;
      cam.yaw = 0;
      p.x = clamp(p.x, P.x + GZ[0] - 10.4, P.x + GZ[0] + 10.4);
      p.z = clamp(p.z, GZ[1] - 7.6, GZ[1] + 8.4);
      for (let i = g.L.length - 1; i >= 0; i--) {
        const o = g.L[i];
        o.m.position.y = g.Y + 0.42 + Math.sin(now * 4 + i) * 0.08;
        if (o.gold) o.m.rotation.y += dt * 3;
        if (g.pe <= 0 && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < 0.95) {
          g.n++;
          g.ren2++;
          g.add(o.gold ? 30 : 10, o.gold ? 'せんべいの かけら！' : '', 'ok');
          sfx('star', Math.min(7, g.ren2));
          for (let j = 0; j < 8; j++)
            spark(p.x, p.y + 1, p.z, rr(-3, 3), rr(1, 5), rr(-3, 3), o.gold ? 0xffb040 : 0xffffff, 0.5, 0.1, 9);
          g.drop(o.m);
          g.L.splice(i, 1);
          this.sugar(g);
        }
      }
      // ハエたたき
      if ((g.wait -= dt) < 0) {
        const hard = clamp(g.t / 40),
          n = g.t > 16 && Math.random() < 0.3 + hard * 0.3 ? 2 : 1;
        g.wait = lerp(2.1, 1.25, hard);
        for (let i = 0; i < n; i++) {
          const T = lerp(1.25, 0.82, hard),
            f = i ? 0 : rr(0.2, 0.75),
            x = clamp(
              p.x + Math.sin(player.face) * player.speed * T * f + (i ? rr(-6, 6) : 0),
              P.x + GZ[0] - 9.5,
              P.x + GZ[0] + 9.5
            ),
            z = clamp(
              p.z + Math.cos(player.face) * player.speed * T * f + (i ? rr(-5, 5) : 0),
              GZ[1] - 6.5,
              GZ[1] + 7.6
            ),
            s = g.obj(
              new THREE.Mesh(
                new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
                new THREE.MeshBasicMaterial({ color: 0x140a06, transparent: true, opacity: 0, depthWrite: false })
              ),
              x,
              g.Y + 0.05,
              z
            ),
            h = g.obj(model('g_hae'), x, g.Y + 0.2, z - 12.6);
          h.scale.setScalar(SIZE * 1.06);
          h.visible = false;
          g.B.push({ x, z, t: 0, T, s, h });
        }
      }
      O.slap = Math.max(0, (O.slap || 0) - dt * 3);
      for (let i = g.B.length - 1; i >= 0; i--) {
        const b = g.B[i];
        b.t += dt;
        const k = b.t / b.T;
        b.s.scale.setScalar(lerp(1.4, 3.9, Math.min(1, k)));
        b.s.material.opacity = Math.min(0.62, k * 0.66);
        b.h.visible = k > 0.55;
        b.h.rotation.x = k < 1 ? -lerp(1.1, 0, smooth(0.72, 1, k) ** 2) : 0;
        if (k >= 1 && !b.hit) {
          b.hit = 1;
          O.slap = 1;
          sfx('harisen');
          player.shake = 0.35;
          for (let j = 0; j < 16; j++) puff(b.x + rr(-2, 2), g.Y + 0.2, b.z + rr(-2, 2), 0.9, 0.6, 0xe8dcb0);
          if (Math.abs(p.x - b.x) < 1.95 && Math.abs(p.z - b.z) < 2.05 && g.pe <= 0) {
            g.pe = 1.5;
            g.ren2 = 0;
            g.add(-Math.min(g.score, 20), 'ペチャッ', 'ng');
            player.lock = true;
            sfx('splat');
          }
        }
        if (k > 1.32) b.h.rotation.x = -(k - 1.32) * 4;
        if (k > 1.5) {
          g.drop(b.s);
          g.drop(b.h);
          g.B.splice(i, 1);
        }
      }
      if (g.pe > 0) {
        g.pe -= dt;
        // ぺちゃんこ → ぽよんと もどる
        const k = g.pe > 0.45 ? 0.1 : g.pe > 0 ? 1 + Math.sin((0.45 - g.pe) * 18) * 0.35 * (g.pe / 0.45) : 1;
        player.bones.body.scale.set(k < 0.5 ? 1.7 : 1, k, k < 0.5 ? 1.7 : 1);
        if (g.pe <= 0) {
          player.bones.body.scale.set(1, 1, 1);
          player.lock = false;
        }
      }
      this.eyes(g);
    },
    done() {
      player.bones.body.scale.set(1, 1, 1);
    },
    clean() {
      player.bones.body.scale.set(1, 1, 1);
    }
  }
);
