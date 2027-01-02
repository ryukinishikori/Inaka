// 海辺の町「日向浜」（南の 道の 先）：大ダコの 実家、海の家、サーフィン、メガロドンの 散歩、灯台
import * as THREE from './three.js';
import { model, MAT, TEX, time as wave } from './assets.js';
import { basho, skyline, clouds, sea, game, eatShop, seaMat, clamp } from './basho.js';
import { player, cam } from './player.js';
import { ROADS } from './map.js';
import { life, earn, saveLife } from './store.js';
import { time } from './daynight.js';
import { later } from './timer.js';
import { Chains } from './foes.js';
import { Rig, POSE } from './rig.js';
import { join, lives, SUMU } from './sumu.js';
import { say } from './villagers.js';
import { board, mesh, kao, me } from './parts.js';
import { spark, puff, splash } from './fx.js';
import { sfx, jingle } from './audio.js';
import { rr, pick } from './game.js';

const V3 = THREE.Vector3,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  n2 = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.7) * Math.cos(z * 0.27 + x * 0.11),
  // 駅前通りの 南の はし
  road = ROADS.find(r => r.name === '駅前通り').pts,
  south = (() => {
    for (let i = 1; i < road.length; i++) {
      const [a, b] = [road[i - 1], road[i]];
      if (a[1] <= 254 && b[1] > 254) return lerp(a[0], b[0], (254 - a[1]) / (b[1] - a[1]));
    }
    return -18;
  })(),
  PX = 40, // 突堤
  TO = [PX, 55]; // 灯台
let A,
  P,
  O = {};

// 高さ：北の 道は 2.6、堤防の 下から 砂はま、z=20 が 波うちぎわ
const H = (x, z) => {
  const hill =
    Math.max(0, -41 - z) * 0.5 * smooth(7, 13, Math.abs(x)) +
    Math.max(0, Math.abs(x) - 50) * 0.35 * smooth(-29, -42, z);
  const up = 2.6 + Math.max(0, -30 - z) * 0.04 + hill,
    d = z - 20 - Math.sin(x * 0.07) * 1.6,
    low = d < 0 ? Math.min(1.25, -d * 0.036) + n2(x * 2.2, z * 2.2) * 0.05 : -d * 0.05 - d * d * 0.0011;
  return lerp(up, low, smooth(-15.6, -14.5, z));
};
function edge(p) {
  const x = p.x - P.x;
  if (O.up) {
    // 灯台の 上
    const a = x - TO[0],
      b = p.z - TO[1],
      r = Math.hypot(a, b) || 0.01,
      q = clamp(r, 0.95, 1.28);
    p.x = P.x + TO[0] + (a / r) * q;
    p.z = TO[1] + (b / r) * q;
    return;
  }
  p.x = P.x + clamp(x, -50, 52);
  p.z = clamp(p.z, -50, Math.abs(x - PX) < 2.1 || (p.z > 45 && Math.abs(x - PX) < 5.4) ? 60 : 33);
}
basho('hama', {
  name: '日向浜',
  sub: '海辺の町　日向町から 南へ 3キロ',
  files: ['models15'],
  people: ['nagi', 'machi1', 'machi2', 'machi3'],
  gate: [south + 1.5, 252, Math.PI + 0.06, 5],
  label: '日向浜へ いく',
  start: [0, -44, 0],
  door: [0, -49.6],
  exit: '日向町へ かえる',
  exitR: 3.4,
  h: H,
  water: 0,
  kind: (x, z, y) => (y < -0.13 ? 'water' : z < -19 && z > -27 ? 'stone' : 'grass'),
  sea: (x, z) => clamp(1 - Math.abs(z - 20) / 70, 0.25, 1),
  bgm: 'hama',
  map: { src: 'assets/map_hama.webp', x: -64, z: -60, L: 128, c: '#2f8fa6' },
  names: [
    ['海の家 なぎさ', -20, -6, 1],
    ['大ダコの 実家', -38, 10, 1],
    ['灯台', TO[0], TO[1], 1],
    ['漁港', 40, 20, 1],
    ['日向町へ', 0, -46, 1]
  ],
  build,
  update,
  edge,
  fuda: [
    south + 6.6,
    250,
    [
      ['日向浜', 46],
      ['↓ 3km', 32]
    ],
    Math.PI
  ]
});

function build(p) {
  P = p;
  A = p.api;
  p.ground({
    x0: -95,
    x1: 95,
    z0: -75,
    z1: 47,
    nx: 120,
    nz: 122,
    third: 'gravel',
    rep: 0.3,
    mix(x, z, y) {
      const g =
          z < -15 || y > 2.7
            ? clamp(0.35 + n2(x * 1.7, z * 1.9) * 0.5 + smooth(-29, -34, z) + smooth(2.8, 4, y))
            : smooth(-10.5, -13.5, z + n2(x, z) * 2) * 0.5,
        v = z > -33 && z < -15 ? 0.3 : 0;
      return [g * (1 - v), (1 - g) * (1 - v), v];
    },
    col(x, z, y) {
      if (z < -14.8 || y > 2.7) return [0.98, 0.98, 0.94];
      // かわいた 砂は 白っぽく、波うちぎわは ぬれて 濃い
      const w = smooth(0.4, 0.02, y),
        s = 1 + n2(x * 3.1, z * 2.7) * 0.05;
      return [lerp(1.75, 0.95, w) * s, lerp(1.72, 0.94, w) * s, lerp(1.6, 0.92, w) * s];
    }
  });
  sea(p, { x0: -95, x1: 95, z0: 12, z1: 47, nx: 95, nz: 35 });
  skyline(p, 560, a => {
    // 南の 沖に 島が 3つ、北は 山なみ
    const d = Math.abs(((a + 0.5) % 1) - 0.5),
      isl = (c, w, h) => h * Math.max(0, 1 - ((a - c) / w) ** 2) ** 0.7;
    if (d > 0.27) return 46 + 26 * Math.sin(a * 31) + 12 * Math.sin(a * 77) + 5 * Math.sin(a * 190);
    return Math.max(isl(0.07, 0.035, 26), isl(0.93, 0.05, 38), isl(0.905, 0.02, 24), isl(0.18, 0.025, 15), 0);
  });
  clouds(p, [
    [0.25, 0, 620, 200],
    [-0.75, 1, 560, 160],
    [0.95, 3, 430, 150],
    [-0.2, 2, 360, 330],
    [-1.6, 0, 560, 190],
    [1.7, 1, 520, 170],
    [2.7, 0, 560, 240],
    [-2.6, 3, 480, 230]
  ]);
  p.road(
    [
      [0, -74],
      [0, -52],
      [0, -27]
    ],
    6.6
  );
  p.road(
    [
      [-94, -23.3],
      [0, -23.3],
      [94, -23.3]
    ],
    7.4
  );
  town(p);
  beach(p);
  port(p);
  okan(p);
  mega(p);
}
/* ---------- 道と 家 ---------- */
function town(p) {
  // 堤防：階段の ところだけ あける
  for (const x of [-52.5, -42.5, -32.5, -22.5, -12.5, 0.5, 10.5, 20.5, 30.5]) {
    const m = p.put('h_teibo', x, -15, 0, 1, 1.6);
    void m;
    p.solid(x, -14.9, 10, 1.8, 3.1 - H(x, -14.9));
  }
  p.put('h_kaidan', -6, -15, 0, 1, 1.1);
  p.floor(-6, -14.6, 3, 1.6, 2.6, 'stone');
  p.floor(-6, -12.35, 3, 3, (x, z) => lerp(2.6, 1.2, clamp((z + 13.9) / 2.7)), 'stone');
  for (const [n, x, z] of [
    ['h11a', -14, -35],
    ['h9a', -27, -35.5],
    ['h13a', -41, -36],
    ['h9c', 13, -35],
    ['h15b', 27, -35.5],
    ['h9b', 41, -35.5]
  ]) {
    p.put(n, x, z, 0, 1, H(x, z + 3) - 0.05);
    p.solid(x, z, { h11a: 10, h9a: 8, h13a: 12, h9c: 8, h15b: 14, h9b: 8.5 }[n], 7.4, 6);
  }
  p.sign(
    [
      ['民宿 しおかぜ', 44],
      ['2食つき　ハチも でます', 20]
    ],
    -13.5,
    -29.4,
    0,
    2.4,
    0.8,
    { y: 1.7, bg: '#1d4f7c', fg: '#fff', edge: '#fff' }
  );
  p.sign(
    [
      ['日向町', 50],
      ['↑ 3km', 34]
    ],
    4.4,
    -41,
    0,
    1.7,
    0.86,
    { y: 2.3, bg: '#1d5c9c', fg: '#fff', edge: '#fff' }
  );
  p.put('vending', 7.2, -30.6, 0);
  p.solid(7.2, -30.6, 1.2, 0.8, 2);
  p.put('post', -5.2, -29, 0);
  p.post(-5.2, -29, 0.3, 1.4);
  p.put('busstop', 5.6, -18.1, 0);
  p.solid(5.6, -18.1, 3, 1.4, 2.4);
  p.many(
    'pole',
    [-44, -20, 20, 44].map(x => [x, -28.4, 0])
  );
  for (const x of [-44, -20, 20, 44]) p.post(x, -28.4, 0.25, 8);
  const T = [[], [], []];
  for (let i = 0; i < 260; i++) {
    const x = rnd(i) * 180 - 90,
      z = i < 200 ? -48 - rnd(i + 0.3) * 26 : -30 - rnd(i + 0.3) * 18;
    if (Math.abs(x) < (i < 200 ? 7 : 54)) continue;
    T[i % 3].push([x, z, i, 0.75 + rnd(i + 0.7) * 0.5]);
  }
  p.many('tree_a', T[0]);
  p.many('tree_b', T[1]);
  p.many('cedar_a', T[2]);
  // 堤防ぞいの 松
  p.many('h_matsu', [
    [-35, -18.4, 0.4, 1.1],
    [-16, -18.2, 2.2, 1],
    [16, -18.3, 5.1, 1.05],
    [34, -18.3, 3.4, 1.1]
  ]);
  p.many('h_matsu2', [
    [-27, -18.3, 1.2, 1],
    [-46, -18.3, 4, 1.2],
    [25, -18.4, 0.2, 1.15]
  ]);
  for (const x of [-46, -35, -27, -16, 16, 25, 34]) p.post(x, -18.35, 0.35, 5);
  p.who({
    k: 'obaa',
    body: 'obaa',
    name: '民宿の おかみさん',
    at: [-9.6, -29, 0.3],
    tint: [0.8, 0.95, 1.2],
    pitch: 1.15,
    lines: [
      'いらっしゃい。満室……と いいたい ところだけど、ずっと 空いてるよ。',
      '海は いいよ。なんにも ないのが、いちばん いい。',
      'あそこの つぼの 奥さんが、町内会長さん。まがった ことが きらいでね。',
      '夕方に なったら、灯台へ 行ってごらん。',
      '日向町から？　まあ、襲来で たいへんねえ。うちは 津波くらいよ。'
    ]
  });
}
const rnd = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1;

/* ---------- 砂はま ---------- */
function beach(p) {
  // 海の家
  p.put('h_umi', -20, -6, 0, 1, 0.85);
  const fl = 0.85 + 0.45;
  p.floor(-20, -6, 11, 7, fl, 'wood');
  p.floor(-20, -2.1, 2.4, 1, (x, z) => lerp(fl, 0.9, clamp((z + 2.5) / 0.9)), 'wood');
  p.solid(-20, -9.45, 11, 0.2, 3.4);
  for (const s of [-1, 1]) p.solid(-20 + s * 5.5, -7.8, 0.2, 3.4, 3.4);
  p.solid(-22.6, -7.9, 4.7, 0.9, 1.5);
  p.solid(-19.5, -8.6, 1.1, 0.9, 1.4);
  for (const [x, z] of [
    [1.7, 1.1],
    [3.9, 1.1],
    [2.8, -1.3]
  ])
    p.solid(-20 + x, -6 + z, 1.15, 0.75, 0.8);
  const k = board(
    [
      ['海の家　なぎさ', 40],
      ['氷・ラーメン・うき輪・貸しボード', 15]
    ],
    6.4,
    0.94,
    '#f4ecd6',
    '#a02018',
    ''
  );
  k.position.set(-20, 0.85 + 3.62, -6 + 4.3);
  p.g.add(k);
  p.sign(
    [
      ['ラーメン（のびて います）', 30],
      ['焼きとうもろこし・ラムネ', 24]
    ],
    -14.9,
    -1.6,
    0.25,
    1.5,
    0.6,
    { y: 1 }
  );
  const uk = p.who({
    k: 'nami',
    body: 'obasan',
    name: '海の家の ナミさん',
    at: [-22.4, -8.9, 0, fl - H(-22.4, -8.9)],
    tint: [1.15, 0.85, 0.75],
    pitch: 1.2,
    R: 1.9,
    fix: 1,
    act: t => ({ ...POSE.push(t), lu: -0.9 + Math.sin(t * 5) * 0.15, ru: -0.9 - Math.sin(t * 5) * 0.15, tx: 0.15 }),
    lines: [
      'いらっしゃーい！　すいてるよ！　すいてるのよ……。',
      'ラーメンは ね、潮風で のびるの。うちの せいじゃ ないの。',
      'サーフィン やるなら、ナギに 声 かけな。板は ただ。ころぶのも ただ。',
      'あの サメの 子、ビーチボールを 2つ 食べたのよ。弁償は して もらったけど。',
      '夏だけの 店だからね。冬は、うちも ヒーターの 前に いるよ。'
    ],
    deal: { l: 'メニューを 見る', f: () => (later(0.05, menu), 'はいよ！　なんに する？') }
  });
  void uk;
  p.spot(-22.4, -6.9, 1.3, '海の家の メニュー', menu);
  // パラソル・道具
  const C = [
    [-13, 7, 1, 0.4],
    [-5.5, 10, 2, 2.1],
    [7.5, 7.5, 3, 5],
    [17, 10.5, 1, 1.1],
    [20.4, 6.4, 2, 3.3],
    [-24, 9, 3, 0.1]
  ];
  for (const [x, z, n, r] of C) {
    p.put('h_para' + n, x, z, r);
    p.post(x, z, 0.12, 2);
  }
  p.put('h_kanshi', 2, 12.5, 0);
  p.solid(2, 12.5, 1.4, 1.3, 2.3);
  p.put('h_suna', 12.5, 11.5, 0.4);
  p.post(12.5, 11.5, 1.2, 1.2);
  p.put('h_shower', -8.8, -11.4, 0.5);
  p.post(-8.8, -11.4, 0.15, 2.2);
  p.many('h_board1', [[-12, -9.6, 0, 1, 2.2]]);
  for (const [i, x] of [
    [1, -13.3],
    [2, -12.5],
    [3, -11.7]
  ]) {
    const b = p.put('h_board' + i, x, -11, 0, 1, H(x, -11) + 1.15);
    b.rotation.set(-Math.PI / 2 - 0.2, 0, 0);
  }
  mesh(new THREE.BoxGeometry(3.2, 0.1, 0.1), 0x7a5a3a, p.g, -12.5, H(-12, -11) + 1.3, -11.25);
  for (const s of [-1, 1])
    mesh(new THREE.BoxGeometry(0.1, 1.4, 0.1), 0x7a5a3a, p.g, -12.5 + s * 1.5, H(-12, -11) + 0.7, -11.25);
  p.put('h_himono', 26, -9.5, -0.1);
  p.solid(26, -9.5, 3.4, 1, 1.7);
  p.put('h_himono', 30.5, -8.4, 0.15);
  p.solid(30.5, -8.4, 3.4, 1, 1.7);
  p.sign(
    [
      ['タコは 干しません', 40],
      ['日向浜 漁協', 22]
    ],
    28.3,
    -6.8,
    0,
    1.7,
    0.62,
    { y: 1.05 }
  );
  p.many('rock', [
    [-47, 15, 0.3, 1.6],
    [-44.5, 18, 2, 1.1],
    [-49, 20, 1, 2],
    [-30, 24, 4, 0.9],
    [48, 5, 1.2, 1.3]
  ]);
  /* 人 */
  p.who({
    k: 'nagi',
    body: 'nagi',
    name: 'サーファーの ナギ',
    at: [-8.6, 4.5, 0.5],
    pitch: 1.1,
    act: t => ({ ...POSE.idle(t), lu: -0.25, lf: -2.2, li: 0.5, hx: -0.05, ty: 0.15 }),
    lines: [
      'おっ、日向町の 子？　のってく？　波に。',
      '波は 待つ もの。宿題も……待って くれると いいよな。',
      'むずかしく 考えない。落ちたら、ぬれる。それだけ。',
      '沖に、うき輪で 寝てる おじさんが いるから、気を つけて。もう 3年 いる。',
      'いちばん でかい 波？　去年、大ダコさんの お母さんが くしゃみした とき。'
    ],
    deal: {
      l: '波に のる',
      f: () => (later(0.3, () => A.end()), later(0.45, () => A.game('naminori')), 'オッケー！　板は それ 使いな。')
    }
  });
  p.spot(-12.4, -9.4, 1.9, 'サーフボードを かりる', () => A.game('naminori'));
  p.who({
    k: 'kanshi',
    body: 'machi2',
    name: '監視員さん',
    at: [2, 12.45, 0, 2.03],
    seat: 0.42,
    tint: [1.3, 0.75, 0.7],
    R: 2.4,
    act: t => ({ ...POSE.sit(t), hx: 0.45, hz: 0.12, tx: 0.16 + Math.sin(t * 1.1) * 0.03 }),
    blind: 1,
    lines: [
      '……Zzz……。はっ。見てます。見てました。',
      '異常なし。……サメ？　あれは、さんぽ中です。',
      '勤務中です。目は つぶって いますが、耳で 見て います。',
      'おぼれたら 手を ふって ください。……ふりかえします。'
    ]
  });
  for (const [k, body, x, z, f, c] of [
    ['suna1', 'yuta', 11.4, 12.6, 2.2, [0.8, 1.1, 1.3]],
    ['suna2', 'girl', 13.9, 11, -1.6, [1.2, 1.1, 0.7]]
  ])
    p.who({
      k,
      body,
      name: '砂の城の 子',
      at: [x, z, f],
      tint: c,
      pitch: 1.5,
      act: t => POSE.crouch(t + (body === 'girl' ? 1 : 0)),
      lines:
        body === 'girl'
          ? [
              'これは お城じゃ ないの。「市役所」なの。',
              'わたしが 設計。この子が 現場監督。',
              '耐震工事も したよ。波は むりだけど。'
            ]
          : [
              'ふまないでね！　4時間 かかってるんだから！',
              'さっき サメが 1かい こわした。……2かい目。',
              '夕方の しおで、ぜんぶ なくなるんだ。それが いいんだ。'
            ]
    });
  for (const [k, body, x, z, f, pose, L] of [
    [
      'yasumi',
      'machi1',
      -13.9,
      7.1,
      0.2,
      'sit',
      [
        '有給です。……3年ぶりの。',
        '海を 見てると、メールが 来ない 気が するんです。',
        '（波の 音を 聞いて いる）',
        'ラーメン、のびて いました。……それが よかった。'
      ]
    ],
    [
      'kaimono',
      'machi3',
      18.2,
      10.2,
      -0.1,
      'sit',
      [
        '日やけ止め、ぬりました。……パラソルの 下ですけど。',
        'さっき、サメに おべんとうを ほめられました。たぶん。',
        'となりの 砂の お城、家賃 いくらかしら。'
      ]
    ]
  ])
    p.who({ k, body, name: '海水浴の 人', at: [x, z, f], pose, seat: 0.12, lines: L });
  // 海に むかって さけぶ
  p.spot(-2, 18.5, 2.6, '海に むかって さけぶ', shout);
}
const menu = () =>
  eatShop('海の家 なぎさ', 'ナミさん「ぜんぶ 出るまで 3分。ラーメンは 出る ころに のびてる」', [
    ['のびた ラーメン', 500, 46, 24, 'のびて いる。海で 食べると、なぜか うまい。'],
    ['焼きとうもろこし', 300, 24, 14, 'しょうゆの こげた におい。カモメに 見られて いる。'],
    ['ラムネ', 120, 6, 10, 'ビー玉は、とれそうで とれない。'],
    ['磯の もりあわせ', 1800, 70, 70, 'サザエ・ホタテ・なぞの 貝。なぞの 貝が いちばん うまい。']
  ]);
let cry = 0;
function shout() {
  const L = [
    ['バカヤローーーーッ！！', '沖の おじさん「だれが だー」'],
    ['なつやすみーーーっ！！', '遠くで カモメが「ミャア」と 言った'],
    ['しゅくだいーーーっ！！', '波は、なにも こたえなかった'],
    ['おなか すいたーーーっ！！', 'ナミさん「ラーメン あるよー」'],
    ['とうさーーーん！！', '星が ひとつ、うなずいた 気が した']
  ][cry++ % 5];
  player.face = 0;
  player.lock = true;
  player.pose = 'yobu';
  say(me, L[0], 2.2, true);
  sfx('sakebi');
  player.shake = 0.15;
  later(2.3, () => {
    player.lock = false;
    player.pose = null;
    A.toast('', L[1], 3.2);
  });
}
POSE.yobu = t => ({
  ...POSE.idle(t),
  lu: -2.1,
  ru: -2.1,
  lf: -2.15,
  rf: -2.15,
  lo: 0.3,
  ro: 0.3,
  tx: -0.14,
  hx: -0.16,
  lt: -0.15,
  rt: 0.15
});
POSE.surf = t => ({
  ...POSE.idle(t),
  lt: -0.75,
  rt: -0.35,
  ls: 0.95,
  rs: 0.8,
  la: 0.1,
  tx: 0.32,
  lu: -0.9 + Math.sin(t * 3) * 0.2,
  ru: 0.2,
  lf: -0.3,
  rf: -0.3,
  lo: 1.05,
  ro: 1.15 + Math.sin(t * 3.4) * 0.15,
  hx: -0.15
});

/* ---------- 漁港と 灯台 ---------- */
function port(p) {
  const CON = new THREE.MeshLambertMaterial({
      map: TEX.asphalt,
      color: new THREE.Color(2.1, 2.05, 1.9),
      vertexColors: true
    }),
    con = (w, h, d, x, y, z) => {
      const g = new THREE.BoxGeometry(w, h, d),
        u = g.attributes.uv,
        n = g.attributes.normal;
      for (let i = 0; i < u.count; i++) {
        const a = Math.abs(n.getX(i)) > 0.5 ? d : w,
          b = Math.abs(n.getY(i)) > 0.5 ? d : h;
        u.setXY(i, (u.getX(i) * a) / 2.5, (u.getY(i) * b) / 2.5);
      }
      g.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(0.9), 3)
      );
      const m = new THREE.Mesh(g, CON);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      p.g.add(m);
      return m;
    };
  con(4.2, 4, 44, PX, -0.7, 26);
  con(11, 4, 11, PX, -0.7, 53);
  const ramp = con(4.2, 0.3, 6.6, PX, 0.98, 1.2);
  ramp.rotation.x = -Math.atan2(1.3 - H(PX, -2), 6.2);
  ramp.position.y = (1.3 + H(PX, -2)) / 2 - 0.14;
  p.floor(PX, 1, 4.2, 6.2, (x, z) => lerp(H(PX, -2), 1.3, clamp((z + 2) / 6)), 'stone');
  p.floor(PX, 26, 4.2, 44, 1.3, 'stone');
  p.floor(PX, 53, 11, 11, 1.3, 'stone');
  p.put('h_todai', ...TO, Math.PI, 1, 1.3);
  p.post(...TO, 2.2, 10.4);
  p.floor(...TO, 3, 3, 1.3 + 9.62, 'stone');
  const B = (O.boats = [
    [PX - 4.1, 16, Math.PI, 0.3],
    [PX + 4, 24, 0.05, 1.7],
    [PX - 4.2, 32, Math.PI + 0.05, 2.8]
  ].map(([x, z, r, t]) => {
    const m = p.put('h_gyosen', x, z, r, 0.92, 0);
    m.userData.t = t;
    return m;
  }));
  ['第八 ひなた丸', 'タコ禁漁丸', 'ねむい丸'].forEach((t, i) => {
    for (const s of [-1, 1]) {
      const b = board([[t, 44]], 1.7, 0.34, '#f4f2ea', '#1c2c48', '');
      b.position.set(s * 1.27, 1.12, 2.1);
      b.rotation.y = (s * Math.PI) / 2 + s * -0.16;
      B[i].add(b);
    }
  });
  const T = [];
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1,
      k = rnd(i * 3.3);
    if (i < 22) T.push([PX + 5.9 + rnd(i) * 2.4, 46 + k * 14, i * 1.7, 0.95, -0.5 + rnd(i + 9) * 1.4]);
    else T.push([PX + s * rnd(i) * 7, 59.6 + k * 2.6, i * 2.1, 0.95, -0.4 + rnd(i + 5) * 1.3]);
  }
  p.many('h_tetra', T);
  p.who({
    k: 'ryo',
    body: 'ossan',
    name: '漁師さん',
    at: [PX - 1.1, 19, -1.3, 1.3 - H(PX, 19)],
    tint: [0.75, 0.9, 1.1],
    pitch: 0.9,
    lines: [
      'タコは とらねえ。あそこの 奥さんに、わるいからな。',
      'きょうは イカ。あしたも イカ。イカの 親は まだ 来てねえ。',
      'この 海の ぬしは、あの 奥さんだ。町内会費も ちゃんと はらってる。',
      '沖の うき輪の おじさん？　ありゃあ、灯台より 目じるしに なる。',
      'となり町の タコさん、たこ焼き屋 やってるって？　……奥さんには、だまっとけ。'
    ]
  });
  p.who({
    k: 'todai',
    body: 'jii',
    name: '灯台守の じいさん',
    at: [PX - 3.4, 50.5, -2.4, 1.3 - H(PX - 3.4, 50.5)],
    tint: [0.7, 0.8, 1.2],
    pitch: 0.85,
    lines: [
      'この 灯台はな、わしが まいにち ふいて おる。……息で。',
      '夜の 海は 黒い。じゃから 光を 回すんじゃ。電気代は 町もちじゃ。',
      '上が 見たいか。のぼるのは ただ。おりるのも、ただじゃ。',
      '宇宙人の 船も、ここの 光を たよりに しとる。ウインカーは 出さん。'
    ]
  });
  p.spot(TO[0], TO[1] - 2.9, 1.5, '灯台に のぼる', () => climb(true), { ok: () => !O.up });
  p.spot(TO[0], TO[1], 1.6, 'おりる', () => climb(false), { ok: () => O.up });
  // 光の すじ
  const g = new THREE.CylinderGeometry(0.3, 7, 90, 20, 1, true);
  g.translate(0, -45, 0);
  g.rotateX(-Math.PI / 2);
  O.beam = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { k: { value: 0 } },
      vertexShader:
        'varying float d; void main(){ d=abs(position.z)/90.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying float d; uniform float k; void main(){ gl_FragColor=vec4(vec3(1.,.95,.75)*k*.16*(1.-d)*(1.-d),1.); }'
    })
  );
  O.beam.position.set(TO[0], 1.3 + 10.25, TO[1]);
  p.g.add(O.beam);
}
function climb(up) {
  sfx('door');
  A.fade(() => {
    O.up = up;
    const p = player.pos;
    if (up) {
      p.set(P.x + TO[0] - 1.2, 1.3 + 9.62, TO[1] + 0.1);
      cam.yaw = 0.0;
      cam.pitch = 0.1;
      A.fun('todai');
      A.toast('日向浜灯台', '町も、島も、ぜんぶ 見える。', 4);
    } else {
      p.set(P.x + TO[0], 1.3, TO[1] - 2.9);
      cam.yaw = Math.PI;
    }
    player.face = cam.yaw + Math.PI;
  });
}

/* ---------- 大ダコの 実家 ---------- */
// お母さんダコ：頭を 下げる。8本の 足は、まえに 三つ指
const KA = [-36.5, 15.6];
function okan(p) {
  p.put('h_tsubo', -40, 4, 0.45, 1, 0.7);
  p.post(-40, 4, 3.3, 8);
  p.post(-38.6, 7.2, 2.3, 5);
  p.sign(
    [
      ['大田コ', 62],
      ['町内会長', 20]
    ],
    -35.6,
    9.6,
    0.5,
    1,
    0.6,
    { y: 1.15, bg: '#efe2c4', fg: '#2a1a10', edge: '#7a5a3a' }
  );
  // 8本そでの せんたくもの
  const g = new THREE.Group();
  g.position.set(-45, H(-45, 11), 11);
  g.rotation.y = 0.7;
  p.g.add(g);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8), 0x9a8a70, g, s * 2.9, 1.7, 0);
  mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.9, 6).rotateZ(Math.PI / 2), 0xb8c878, g, 0, 3.25, 0);
  O.wash = [-1.5, 1.45].map((x, i) => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0).lineTo(0.5, 0);
    for (let k = 0; k < 4; k++)
      s.lineTo(1.15, -0.28 - k * 0.42)
        .lineTo(1.08, -0.5 - k * 0.42)
        .lineTo(0.5, -0.32 - k * 0.42);
    s.lineTo(0.5, -2).lineTo(-0.5, -2);
    for (let k = 3; k >= 0; k--)
      s.lineTo(-0.5, -0.32 - k * 0.42)
        .lineTo(-1.08, -0.5 - k * 0.42)
        .lineTo(-1.15, -0.28 - k * 0.42);
    const m = mesh(new THREE.ShapeGeometry(s), i ? 0xf0b8c0 : 0xf4f2ea, g, x, 3.2, 0, { side: THREE.DoubleSide });
    return m;
  });
  p.sign([['そで 8本・手あらい', 30]], -42.6, 13.4, 0.7, 1.1, 0.3, { y: 0.7 });

  const o = (O.ka = { bow: 0, t: 0 }),
    b = (o.g = new THREE.Group());
  b.position.set(KA[0], H(...KA), KA[1]);
  b.rotation.y = -0.35;
  p.g.add(b);
  const h = (o.h = model('tako_head', b));
  h.scale.setScalar(0.42);
  const pm = model('h_perm', h);
  void pm;
  o.face = kao(h, 0, 4.7, 2.0, 1, { w: 1.4, c: 0x3a0e10 });
  // めがねと 口べに
  for (const s of [-1, 1]) {
    const r = mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 22), 0xd8a03a, h, s * 1.05, 3.55, 2.55);
    r.rotation.y = s * 0.28;
  }
  mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6).rotateZ(Math.PI / 2), 0xd8a03a, h, 0, 3.6, 2.75);
  const ep = (o.ep = model('h_epron', b));
  ep.scale.set(1.15, 1.05, 1.1);
  o.ch = new Chains(b, 'tako_seg', 8, 15, 1);
  b.traverse(m => {
    if (m.isMesh) m.frustumCulled = false;
  });
  o.bowed = false;
  o.p = join('hama_kaa', {
    id: 'hama_kaa',
    label: '大ダコの お母さん',
    g: b,
    pos: new V3(P.x + KA[0], H(...KA), KA[1]),
    tall: 5.4,
    R: 3.4,
    pitch: 1.35,
    face: -0.35,
    lines: () => [''],
    own: kaLine,
    deal: {
      l: '荷物を あずかる',
      f: () => {
        if (life.tabi.tutumi === 1) return 'あの子に、よろしくね。……なまものなので、おはやめに。';
        if (!lives('tako')) return 'あの子、いま どこに いるのかしら。見かけたら、電話してって 言ってちょうだい。';
        life.tabi.tutumi = 1;
        saveLife();
        sfx('stamp');
        A.fun('okan');
        return 'これ、あの子に。梅ぼしと、くつ下 4足（8本ぶん）。おねがいね。';
      }
    }
  });
  p.post(...KA, 1.9, 5);
}
let ki = 0;
function kaLine() {
  const first = !life.tabi.kaa;
  O.ka.bow = 2.6;
  if (first) {
    life.tabi.kaa = 1;
    saveLife();
    later(0.4, () => A.fun('okan'));
    return 'まあ、日向町の……！　うちの子が、たいへん お世話に なって おります。';
  }
  const L = lives('tako')
    ? [
        'このたびは、うちの子が 町で おさわがせを……。本当に すみませんでした。',
        'あの子、ちゃんと はたらいて ますか？　なんの お店？　……「まるい もの」？　まあ。',
        'まるい ものって、おだんごかしら。……なぜ 目を そらすの？',
        '小さい ころは、すみを はいて ばかりで。やさしい 子なんですよ。足も 8本 ありますし。',
        'たまには 帰って おいでって、つたえて ください。布団は 8枚 ほして あります。'
      ]
    : [
        'うちの子、「ちょっと 町を おそって くる」って 出て いった きりで……。',
        'もし お宅の 町に ご迷惑を かけたら、えんりょなく たおして やって ください。',
        'おやつに「たこ」と つく ものは、うちでは 禁句なんです。',
        '反抗期なのかしら。足が 8本 あるから、8ばい なのよ。'
      ];
  return L[ki++ % L.length];
}
// 町の 大ダコに 荷物を わたす
SUMU.tako.say = () => {
  if (life.tabi?.tutumi !== 1) return null;
  life.tabi.tutumi = 2;
  earn(800);
  saveLife();
  jingle();
  A?.toast('おふくろの 荷物', '大ダコから お礼に 800円', 3.5);
  return '……おふくろ から……？　くつ下……4足……。……（すみを ふいて いる）';
};
function moveKa(dt, t) {
  const o = O.ka;
  if (!o) return;
  const near = Math.hypot(player.pos.x - P.x - KA[0], player.pos.z - KA[1]);
  if (near > 60) return;
  o.bow = Math.max(0, o.bow - dt);
  // まず 近づいたら、ふかぶかと おじぎ
  if (near < 7 && !o.bowed) {
    o.bowed = true;
    o.bow = 2.4;
    if (!life.tabi.kaa) say(o.p, 'あら……！', 1.6);
  }
  if (near > 22) o.bowed = false;
  o.k = lerp(o.k || 0, o.bow > 0.3 ? 1 : 0, 1 - Math.exp(-dt * 5));
  const k = o.k,
    b = Math.sin(t * 1.5),
    q = o.p;
  q.talkT = Math.max(0, q.talkT - dt);
  const f = near < 12 ? Math.atan2(player.pos.x - P.x - KA[0], player.pos.z - KA[1]) : -0.35;
  o.f = (o.f ?? f) + Math.atan2(Math.sin(f - (o.f ?? f)), Math.cos(f - (o.f ?? f))) * (1 - Math.exp(-dt * 2));
  o.g.rotation.y = q.face = o.f;
  o.h.position.set(0, 2.35 - k * 0.75 + b * 0.04, -0.3 + k * 0.5);
  o.h.rotation.set(0.05 + k * 0.95, 0, b * 0.02);
  o.ep.position.set(0, 2.55 - k * 0.5, -0.15 + k * 0.35);
  o.ep.rotation.x = k * 0.45;
  o.face(t);
  o.ch.draw(
    (i, s) => {
      const a = i - 3.5,
        g = Math.sign(a);
      if (i === 3 || i === 4) {
        // 三つ指
        const z = lerp(0.95, 1.5, k);
        return new V3(
          g * (0.3 + Math.sin(s * 3) * 0.55) * (1 - s * 0.55),
          2.3 * (1 - s) ** 1.2 + 0.14,
          -0.1 + s * z + Math.sin(s * 3.1) * 0.45
        );
      }
      const r = (i < 3 ? 3 - i : i - 4) * 0.5;
      return new V3(
        g * (0.3 + s * (1.1 + r * 0.55) + Math.sin(t * 1.1 + i) * 0.06 * s),
        2.25 * (1 - s) ** 1.5 + 0.16 + Math.max(0, s - 0.72) * (0.9 + Math.sin(t * 1.6 + i) * 0.5),
        -0.35 - r * 0.35 * s + Math.sin(s * 5 + t * 0.9 + i) * 0.16 * s
      );
    },
    s => 0.38 * (1 - s * 0.78)
  );
}

/* ---------- メガロドン ---------- */
const MG = [27, 14.6, -2.2];
function mega(p) {
  const m = (O.mega = p.put('mega', MG[0], MG[1], MG[2], 0.62, H(MG[0], MG[1]) + 0.75));
  m.rotation.order = 'YXZ';
  const c = mesh(new THREE.TorusGeometry(1.55, 0.14, 8, 26), 0xd02a20, m, 0, 0.35, 1.1);
  c.scale.set(1, 0.98, 1);
  mesh(new THREE.SphereGeometry(0.42, 12, 10), 0xf0c040, m, 0, -1.9, 1.2);
  p.sign(
    [
      ['メガちゃん（2さい）', 40],
      ['かみません。たぶん', 26]
    ],
    23.4,
    17,
    -0.5,
    1.7,
    0.66,
    { y: 1.1 }
  );
  p.who({
    k: 'kainushi',
    body: 'neesan',
    name: 'メガロドンの 飼い主',
    at: [21.8, 15.4, -0.6],
    tint: [1.25, 0.85, 1.1],
    pitch: 1.2,
    lines: [
      'うちの メガちゃん、人なつっこいの。なつっこすぎて、3人 なめて はこんだの。',
      'お店では「大きくならない 種類」って 聞いたのよ。',
      'ごはんは マグロ 1日 1本。……1本って、1匹の ことよ。',
      'あたまは いいの。「おて」も できるわ。やると、桟橋が こわれるけど。',
      'さんぽ、かわって くれない？　腕が 5センチ のびちゃって。'
    ],
    deal: {
      l: 'さんぽを かわる',
      f: () => (
        later(0.3, () => A.end()),
        later(0.45, () => A.game('mesanpo')),
        'たすかるわ！　フンは もちかえってね。'
      )
    }
  });
  p.spot(24.2, 11.2, 2.2, 'メガロドンの さんぽ', () => A.game('mesanpo'));
  p.post(MG[0], MG[1], 2.1, 2.5);
}

/* ---------- 毎フレーム ---------- */
function update(dt, now) {
  O.boats.forEach(m => {
    const t = now + m.userData.t;
    m.position.y = Math.sin(t * 0.9) * 0.1;
    m.rotation.z = Math.sin(t * 0.7) * 0.03;
    m.rotation.x = Math.sin(t * 1.1 + 1) * 0.015;
  });
  O.wash.forEach((m, i) => (m.rotation.x = 0.06 + Math.sin(now * 1.8 + i) * 0.1));
  O.beam.visible = time.night > 0.05;
  O.beam.material.uniforms.k.value = time.night;
  O.beam.rotation.y = now * 0.5;
  moveKa(dt, now);
  if (!O.walk && O.mega.visible) {
    // ねそべって、しっぽを ふる
    O.mega.rotation.y = MG[2] + Math.sin(now * 2.2) * 0.03;
    O.mega.rotation.z = Math.sin(now * 2.2) * 0.02;
    O.mega.position.y = H(MG[0], MG[1]) + 0.75 + Math.sin(now * 1.1) * 0.03;
  }
  if (Math.random() < dt * 0.05 && time.night < 0.3) sfx('kamome');
}

/* ================= サーフィン ================= */
const SZ = 92, // 波の ある 沖
  FH = 3.6;
// 波の 面：s=0（下）〜1（てっぺん）→ [高さ, z]
const face = (s, k = 1) => [
  FH * k * (s * s * 0.45 + s * 0.55),
  (-1.7 + 3.1 * s - 1.15 * Math.sin(Math.PI * Math.min(1, s * 1.02))) * (0.6 + 0.4 * k)
];
function waveMesh() {
  const nx = 90,
    V = [],
    U = [],
    I = [],
    R = 26;
  for (let i = 0; i <= nx; i++) {
    const x = -34 + (i / nx) * 90,
      k = x < -3 ? lerp(1, 0.55, smooth(-3, -16, x)) : lerp(1, 0.5, smooth(6, 52, x));
    for (let j = 0; j <= R; j++) {
      const v = j / R;
      let y, z;
      if (v < 0.2) {
        const q = v / 0.2;
        z = lerp(-9, -1.7, q);
        y = -0.35 + 0.35 * q * q;
      } else if (v < 0.72) {
        [y, z] = face((v - 0.2) / 0.52, k);
      } else {
        const q = (v - 0.72) / 0.28,
          [a, b] = face(1, k);
        y = a * (Math.cos(q * Math.PI) * 0.5 + 0.5) + 0.12 * Math.sin(q * 8) * (1 - q) - q * 0.4;
        z = b + q * 9;
      }
      V.push(x, y, z);
      U.push(x, v, k);
    }
    if (i < nx)
      for (let j = 0; j < R; j++) {
        const a = i * (R + 1) + j,
          b = a + R + 1;
        I.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('q', new THREE.Float32BufferAttribute(U, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const u = seaMat(0x0a5f7e, 0x54cfc0).uniforms,
    m = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        fog: true,
        uniforms: Object.assign(u, { run: { value: 0 }, tN: { value: TEX.water_n }, t: wave }),
        vertexShader: `attribute vec3 q; varying vec3 p,nn,w; uniform float run,t;
          #include <fog_pars_vertex>
          void main(){ p=q; vec3 o=position; float u=q.x+run; o.y+=sin(u*.55)*.08*step(.2,q.y)+sin(u*1.7+q.y*9.)*.035; nn=normalize(normal); vec4 a=modelMatrix*vec4(o,1.); w=a.xyz; vec4 mvPosition=viewMatrix*a; gl_Position=projectionMatrix*mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `uniform sampler2D tN; uniform vec3 top,low,sd,sc,deep,shoal; uniform float run,t,amb; varying vec3 p,nn,w;
          #include <fog_pars_fragment>
          void main(){ float u=p.x+run, v=p.y; vec3 a=texture2D(tN,vec2(u*.09,v*1.1-t*.16)).xyz*2.-1., b=texture2D(tN,vec2(u*.27,v*2.6-t*.34)).xyz*2.-1., e=texture2D(tN,vec2(u*.05,v*.5-t*.1)).xyz;
            vec3 V=normalize(cameraPosition-w), n=normalize(nn*(dot(nn,V)<0.?-1.:1.)+vec3(a.x+b.x*.7,a.z*.1,-(a.y+b.y*.7))*.22);
            float f=clamp((v-.2)/.52,0.,1.); vec3 c=mix(deep*.75,shoal*1.05,pow(f,1.7))*(.3+.8*amb); c+=shoal*vec3(.35,.6,.5)*pow(f,3.)*amb*(.6+.4*max(dot(-V,sd),0.)*2.);
            float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y); c=mix(c,mix(low,top,pow(clamp(R.y*1.5,0.,1.),.6)),fr*.75); c+=sc*pow(max(dot(R,sd),0.),90.)*1.1;
            float st=abs(fract(u*.23+e.x*.9+v*.6)-.5); float foam=smoothstep(.07,.0,st)*smoothstep(.2,.5,v)*smoothstep(.55,.7,e.y+.12)*.55;
            float lip=smoothstep(.10,.0,abs(v-.74)-.03+e.x*.07); foam=max(foam,lip*(.55+.45*smoothstep(-.3,.4,b.x+a.y)));
            float br=smoothstep(-3.,-9.,p.x+e.x*5.+sin(v*9.+t*3.)*.6); foam=max(foam,br*smoothstep(-.9,.5,b.x+a.y+e.y)*1.05);
            foam=max(foam,smoothstep(.2,.02,v)*smoothstep(.45,.75,e.x+b.y*.3)*.5);
            c=mix(c,vec3(.97,.99,1.)*(.25+.8*amb),clamp(foam,0.,1.)); gl_FragColor=vec4(c,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`
      })
    );
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}
const slide = (k, y = false) => ({
  g: 'drag',
  down(g, p) {
    g.b0 = g.tg;
    void p;
  },
  move(g, p) {
    g.b0 ??= g.tg;
    g.tg = g.b0 + (y ? -p.dy : p.dx) * k;
  },
  up(g) {
    g.b0 = null;
  },
  key(g) {
    g.tg = y ? (g.tg > 0.5 ? 0.15 : 1.25) : -Math.sign(g.tg || 1) * 2;
  }
});
game(
  'hama',
  'naminori',
  '波のり',
  '指を 上下に すべらせて、波を のぼる・おりる。てっぺんを いきおいよく こえると 空へ！',
  [1400, 850, 400],
  {
    sec: 45,
    unit: '点',
    bgm: 'hama',
    pad: slide(2.6, true),
    hud: g => `${'♥'.repeat(g.hp)}　${Math.round(g.score)}点`,
    setup(g) {
      g.X = P.x - 6;
      O.wave ||= waveMesh();
      g.obj(O.wave, g.X, 0, SZ);
      Object.assign(g, { s: 0.4, vs: 0, tg: 0.45, run: 0, v: 9, hp: 3, inv: 0, air: 0, L: [], nx: 1.5, rk: 0, oj: 0 });
      g.bd = g.model('h_board1', 0, 0, 0, Math.PI / 2, 0.92);
      player.pose = 'surf';
      player.hold = '';
      g.ojii = new Rig('jii');
      const r = new THREE.Group(),
        t = mesh(new THREE.TorusGeometry(0.62, 0.2, 10, 24).rotateX(Math.PI / 2), 0xf0b020, r, 0, 0.12, 0);
      void t;
      r.add(g.ojii.root);
      g.ojii.root.position.y = -0.55;
      g.oj = g.obj(r, 0, -50, 0);
      this.place(g, 0);
    },
    idle(g, dt) {
      this.place(g, dt);
    },
    place(g, dt) {
      const [y, z] = face(clamp(g.s, 0, 1)),
        py = (g.air ? g.ay : y) + 0.06,
        up = clamp(g.vs * 0.5, -0.7, 0.7);
      g.run += g.v * dt;
      O.wave.material.uniforms.run.value = g.run;
      player.pos.set(g.X, py, SZ + z);
      player.face = Math.PI / 2 - up * 0.5 + 0.5;
      player.tilt = g.air ? 0 : -0.25 - g.s * 0.3;
      g.bd.position.set(g.X, py - 0.02, SZ + z);
      g.bd.rotation.set(-up * 0.8, Math.PI / 2 - up * 0.25 + (g.air ? g.sp : 0), 0.25 + clamp(g.s) * 0.55, 'YXZ');
      if (g.air) player.face = g.sp + Math.PI / 2 + 0.5;
      g.look(g.X - 3.4, 2.1 + y * 0.25, SZ - 8.6, g.X + 1.7, 1.25 + py * 0.4, SZ + 0.4, 56);
    },
    update(g, dt) {
      g.v = Math.min(17, 9 + g.t * 0.17);
      g.inv -= dt;
      if (g.air) {
        g.av -= 9.5 * dt;
        g.ay += g.av * dt;
        g.sp += g.sr * dt;
        if (g.av < 0 && g.ay <= face(0.97)[0]) {
          const n = Math.round(Math.abs(g.sp) / 6.283);
          g.air = 0;
          g.s = 0.97;
          g.vs = -1.1;
          g.tg = Math.min(g.tg, 0.35);
          g.b0 = null;
          sfx('splash');
          g.add(40 + n * 40, n > 1 ? `${n}回転 エアー！！` : 'エアー！', 'ok');
          splash(g.X, SZ + 1.2, 1.4, face(0.97)[0]);
        }
      } else {
        const t = clamp(g.tg, 0.04, 1.3);
        g.vs += ((t - g.s) * 30 - g.vs * 7) * dt;
        g.s += g.vs * dt;
        if (g.s > 1) {
          if (g.vs > 1.0) {
            g.air = 1;
            g.ay = face(1)[0];
            g.av = 3.4 + Math.min(3, g.vs);
            g.sp = 0;
            g.sr = ((g.vs > 2.2 ? 2 : 1) * 6.283) / ((g.av / 9.5) * 2);
            sfx('dash');
          } else {
            g.s = 1;
            g.vs = Math.min(0, g.vs);
          }
        }
        g.s = Math.max(0.03, g.s);
      }
      g.score += dt * (6 + g.v * 0.5);
      const [y, z] = face(clamp(g.s));
      for (let i = 0; i < 2; i++)
        spark(
          g.X - 0.9 + rr(-0.2, 0.2),
          (g.air ? g.ay : y) + 0.05,
          SZ + z + rr(-0.2, 0.2),
          rr(-5, -2),
          rr(0.6, 2.4),
          rr(-2.2, 0.4),
          0xe8fbff,
          rr(0.25, 0.6),
          0.1,
          6
        );
      // ながれて くる もの
      if ((g.nx -= dt) < 0) {
        g.nx = rr(0.75, 1.25) * (11 / g.v);
        const q = Math.random(),
          ring = q < 0.56,
          big = !ring && q > 0.86 && !g.L.some(o => o.k === 'oji'),
          s = ring ? rr(0.1, 1.12) : rr(0.12, 0.85);
        let m;
        if (ring) {
          m = g.obj(new THREE.Group());
          const r = mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 26), 0xffc820, m, 0, 0, 0, { emissive: 0xd08a00 });
          r.rotation.y = Math.PI / 2;
        } else if (big) {
          m = g.oj;
        } else if (q < 0.72) {
          m = g.obj(new THREE.Group());
          const d = mesh(new THREE.SphereGeometry(0.55, 16, 10, 0, 6.3, 0, 1.75), 0xd8b8f0, m, 0, 0.2, 0, {
            emissive: 0x6a4a90,
            transparent: true,
            opacity: 0.85
          });
          d.castShadow = false;
          for (let i = 0; i < 6; i++)
            mesh(
              new THREE.CylinderGeometry(0.03, 0.01, 0.8, 5),
              0xc8a0e8,
              m,
              Math.cos(i) * 0.3,
              -0.2,
              Math.sin(i) * 0.3
            );
        } else {
          m = g.obj(new THREE.Group());
          mesh(new THREE.SphereGeometry(0.42, 14, 10), 0xe83a20, m, 0, 0.25, 0);
          mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), 0xf0f0f0, m, 0, 0.95, 0);
          mesh(new THREE.BoxGeometry(0.02, 0.26, 0.4), 0xffd030, m, 0, 1.3, 0.2);
        }
        g.L.push({ m, x: 30, s, k: ring ? 'ring' : big ? 'oji' : 'x' });
      }
      for (let i = g.L.length - 1; i >= 0; i--) {
        const o = g.L[i],
          [oy, oz] = face(Math.min(1, o.s)),
          hi = oy + Math.max(0, o.s - 1) * 9;
        o.x -= g.v * (o.k === 'oji' ? 0.82 : 1) * dt;
        o.m.position.set(g.X + o.x, hi + (o.k === 'ring' ? 0.75 : 0), SZ + oz);
        if (o.k === 'oji') {
          g.ojii.set({ ...POSE.sit(g.t), hx: 0.5, lu: -0.3, ru: -0.3, lf: -0.4, rf: -0.4 }, 10, dt);
          g.ojii.apply(0.4);
          o.m.rotation.y = g.t * 0.7;
        } else o.m.rotation.y = o.k === 'ring' ? 0 : g.t;
        const d = Math.hypot(o.x, hi - (g.air ? g.ay - 0.3 : y));
        if (!o.hit && Math.abs(o.x) < 0.7 && d < (o.k === 'ring' ? 1.15 : 0.95)) {
          o.hit = 1;
          if (o.k === 'ring') {
            g.rk++;
            g.add(20 + Math.min(40, g.rk * 4), '', 'ok');
            sfx('star', Math.min(6, g.rk));
            for (let j = 0; j < 10; j++)
              spark(g.X, hi + 0.8, SZ + oz, rr(-4, 1), rr(-2, 3), rr(-3, 1), 0xffd850, 0.5, 0.12, 4);
            o.x = -99;
          } else if (g.inv < 0) {
            g.hp--;
            g.rk = 0;
            g.inv = 1.6;
            player.inv = 1.4;
            player.shake = 0.35;
            sfx('bigsplash');
            splash(g.X, SZ + oz, 2.4, hi);
            if (o.k === 'oji') {
              say({ pos: new V3(g.X + 1, hi, SZ + oz), tall: 1, pitch: 0.8 }, '……ん？　もう 朝か。', 2);
              g.pop('おじさんに ぶつかった', 'ng');
            } else g.pop('ドボン！', 'ng');
            if (g.hp <= 0) {
              g.finish(Math.round(g.score));
              return;
            }
          }
        }
        if (o.x < -14) {
          if (o.k === 'oji') o.m.position.y = -50;
          else g.drop(o.m);
          g.L.splice(i, 1);
        }
      }
      this.place(g, dt);
    },
    done(g) {
      g.score = Math.round(g.score);
    }
  }
);

/* ================= メガロドンの さんぽ ================= */
const LOOP = new THREE.CatmullRomCurve3(
    [
      [-29, 9],
      [-14, 2.5],
      [4, 1],
      [20, 1.5],
      [32, 5],
      [33.5, 12],
      [22, 17],
      [4, 17.4],
      [-14, 16.5],
      [-27, 15.5]
    ].map(([x, z]) => new V3(x, 0, z)),
    true
  ),
  LEN = LOOP.getLength(),
  on = (s, o = 0) => {
    const u = (((s / LEN) % 1) + 1) % 1,
      a = LOOP.getPointAt(u),
      t = LOOP.getTangentAt(u);
    return [a.x - t.z * o, a.z + t.x * o, Math.atan2(t.x, t.z), t];
  };
function unko(g, x, z, s) {
  const m = new THREE.Group();
  [
    [0.5, 0.2, 0.14],
    [0.36, 0.17, 0.42],
    [0.22, 0.13, 0.66]
  ].forEach(([r, t, y]) => mesh(new THREE.TorusGeometry(r, t, 8, 18).rotateX(Math.PI / 2), 0x7a5028, m, 0, y, 0));
  mesh(new THREE.ConeGeometry(0.15, 0.34, 10), 0x7a5028, m, 0.03, 0.92, 0).rotation.z = -0.3;
  m.scale.setScalar(s);
  return g.obj(m, P.x + x, H(x, z), z);
}
game(
  'hama',
  'mesanpo',
  'メガロドンの さんぽ',
  'リードに ひきずられながら、指を 左右に。物を よけて、フンは ひろう。',
  [200, 130, 60],
  {
    sec: 45,
    unit: '点',
    pad: slide(9),
    hud: g => `${Math.round(g.score)}点　フン ${g.fn}こ`,
    setup(g) {
      O.walk = 1;
      Object.assign(g, { d: 8, o: 0, tg: 0, v: 4.4, L: [], nx: 24, fn: 0, fall: 0, hn: 3, bark: 3 });
      g.mg = O.mega;
      const c = (g.rope = g.obj(
        new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateX(Math.PI / 2),
          new THREE.MeshLambertMaterial({ color: 0xd02a20 })
        )
      ));
      c.frustumCulled = false;
      player.hold = '';
      for (let i = 0; i < 7; i++) this.drop(g, 22 + i * 12);
      this.place(g, 0);
    },
    // 道の さきに 物を 置く
    drop(g, s) {
      const o = rr(-2.6, 2.6),
        [x, z, a] = on(s, o),
        k = pick(['para', 'suika', 'ball', 'suna', 'para']);
      let m;
      if (k === 'para') m = g.model('h_para' + ((1 + Math.random() * 3) | 0), P.x + x, H(x, z), z, a, 1);
      else if (k === 'suika') m = g.model('suika', P.x + x, H(x, z), z, a, 1.3);
      else if (k === 'suna') m = g.model('h_suna', P.x + x, H(x, z), z, a, 0.62);
      else {
        m = g.obj(new THREE.Group(), P.x + x, H(x, z) + 0.45, z);
        [0xe83a30, 0xf4f2ea, 0x2a70c8, 0xf4f2ea, 0xf0c030, 0xf4f2ea].forEach((c, i) =>
          mesh(new THREE.SphereGeometry(0.46, 6, 12, (i * Math.PI) / 3, Math.PI / 3), c, m)
        );
      }
      g.L.push({ m, s, o, k, v: null });
    },
    idle(g, dt) {
      this.place(g, dt);
    },
    place(g, dt) {
      const S = g.d + 8.4,
        [mx, mz, a] = on(S, Math.sin(g.d * 0.13) * 1.3),
        [x, z, f, t] = on(g.d, g.o),
        M = g.mg,
        y = H(mx, mz);
      M.position.set(mx, y + 0.25 + Math.sin(g.d * 0.5) * 0.18, mz);
      M.rotation.set(Math.sin(g.d * 0.5 + 1) * 0.05, a + Math.sin(g.d * 1.1) * 0.12, Math.sin(g.d * 1.1) * 0.06);
      g.put(P.x + x, z, f);
      player.auto = g.fall > 0 ? 0 : g.v;
      player.pose = g.fall > 0 ? 'lie' : null;
      const h = new V3(P.x + x + t.x * 0.4, player.pos.y + (g.fall > 0 ? 0.3 : 0.95), z + t.z * 0.4),
        q = new V3(P.x + mx - Math.sin(a) * -0.6, y + 1.6, mz - Math.cos(a) * -0.6);
      g.rope.position.copy(h).add(q).multiplyScalar(0.5);
      g.rope.scale.z = h.distanceTo(q);
      g.rope.lookAt(q);
      g.look(
        P.x + x - t.x * 5.4,
        player.pos.y + 3,
        z - t.z * 5.4,
        P.x + x + t.x * 5,
        player.pos.y + 1,
        z + t.z * 5,
        60
      );
      if (dt && Math.random() < dt * 40)
        puff(P.x + mx + rr(-1.2, 1.2), y + 0.2, mz + rr(-1.2, 1.2), 0.9, 0.7, 0xe0cfa8);
    },
    update(g, dt) {
      g.v = 4.4 + g.t * 0.085;
      g.fall -= dt;
      g.d += g.v * dt * (g.fall > 0 ? 0.75 : 1);
      g.tg = clamp(g.tg, -3, 3);
      g.o += (g.tg - g.o) * (1 - Math.exp(-dt * (g.fall > 0 ? 1 : 7)));
      g.score += dt * 2;
      if ((g.bark -= dt) < 0) {
        g.bark = rr(6, 10);
        say(
          { pos: g.mg.position.clone().setX(g.mg.position.x + P.x), tall: 2.6, pitch: 0.4 },
          pick(['ワン！', 'クゥーン', 'ハッ ハッ ハッ', 'ワンワン！']),
          1.3
        );
      }
      if (g.d + 40 > g.nx) {
        g.nx += rr(9, 13);
        this.drop(g, g.nx + 26);
      }
      if ((g.hn -= dt) < 0) {
        g.hn = rr(3.2, 5);
        const s = g.d + 7,
          o = rr(-2.2, 2.2),
          [x, z] = on(s, o);
        g.L.push({ m: unko(g, x, z, 0.85), s, o, k: 'fun', v: null });
        sfx('pop');
      }
      for (let i = g.L.length - 1; i >= 0; i--) {
        const q = g.L[i],
          d = q.s - g.d;
        if (q.v) {
          q.v.y -= 14 * dt;
          q.m.position.addScaledVector(q.v, dt);
          q.m.rotation.x += dt * 9;
        } else if (Math.abs(d) < 0.55 && Math.abs(q.o - g.o) < (q.k === 'fun' ? 1.15 : 0.8)) {
          if (q.k === 'fun') {
            g.fn++;
            g.add(15, 'ナイス マナー！', 'ok');
            sfx('coin');
            q.v = new V3(0, 7, 0);
          } else if (g.fall <= 0) {
            g.fall = 0.9;
            g.add(-Math.min(g.score, 12), q.k === 'suna' ? 'お城が……！' : 'ズザーーッ', 'ng');
            player.shake = 0.3;
            sfx('stomp');
            q.v = new V3(rr(-4, 4), rr(5, 8), rr(-4, 4));
            for (let j = 0; j < 8; j++)
              puff(player.pos.x + rr(-0.6, 0.6), player.pos.y + 0.2, player.pos.z + rr(-0.6, 0.6), 0.8, 0.8, 0xe0cfa8);
          } else q.v = new V3(rr(-4, 4), 6, rr(-4, 4));
        }
        if (d < -7) {
          g.drop(q.m);
          g.L.splice(i, 1);
        }
      }
      this.place(g, dt);
    },
    done(g) {
      g.score = Math.round(g.score);
    },
    after(g, m) {
      A.fun('megasan');
      void m;
    },
    clean() {
      O.walk = 0;
      if (O.mega) {
        O.mega.position.set(MG[0], H(MG[0], MG[1]) + 0.75, MG[1]);
        O.mega.rotation.set(0, MG[2], 0);
      }
    }
  }
);
