// 雲の 上の「日向町役場 上空支所」（虹や 竜で 行く）。天気の 窓口・織姫と 彦星の 調停。帰りは とびおりる
import * as THREE from './three.js';
import { model, TEX } from './assets.js';
import { basho, goTo, game, film, clamp, eatShop, leaveTo, board, clouds } from './basho.js';
import { player, cam } from './player.js';
import { moveVector } from './input.js';
import { life, earn, saveLife } from './store.js';
import { time, weather } from './daynight.js';
import { later } from './timer.js';
import { surfaceAt } from './physics.js';
import { heightAt } from './terrain.js';
import { Rig, POSE } from './rig.js';
import { say } from './villagers.js';
import { mesh, me } from './parts.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { niji } from './chaos.js';
import { fly } from './sumu.js';
import { rr, pick } from './game.js';

const lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  rnd = i => (((Math.sin(i * 12.9898 + 9.7) * 43758.5453) % 1) + 1) % 1,
  HQ = [0, -10], // 庁舎（前は z=-6.8）
  WIN = [-6.375, -2.125, 2.125, 6.375], // 窓口
  TB = [-16.5, 5], // 調停の 机
  VL = [15, 4], // 雨の 元栓
  DV = [23.5, 15, 0.95]; // とびおり台と その 向き
let A, P;
const O = {};
// 雲の はし
const rim = a => 31 + Math.sin(a * 3 + 1) * 2.4 + Math.sin(a * 5 + 4) * 1.5 + Math.sin(a * 8) * 0.8;
const H = (x, z) => {
  const r = Math.hypot(x, z),
    e = rim(Math.atan2(x, z)) - r,
    flat = smooth(13, 9, Math.hypot(x - HQ[0], (z - HQ[1]) * 1.5)),
    b =
      (Math.sin(x * 0.42 + Math.sin(z * 0.3)) * Math.cos(z * 0.37 + 1) * 0.24 +
        Math.sin(x * 0.9) * Math.sin(z * 0.8) * 0.06) *
      (1 - flat);
  return e > 0 ? b - 0.5 * smooth(2.5, 0, e) : -0.5 - Math.min(60, e * e * 6 - e * 4);
};
basho('kumo', {
  name: '日向町役場',
  sub: '上空支所',
  files: ['models19'],
  walk: true,
  home: [-46, 66, 0.9], // どこから 来たか わからない ときの 帰り先
  start: [0, 17, Math.PI],
  h: H,
  kind: () => 'grass',
  edge(p, x) {
    const r = Math.hypot(p.x - x, p.z);
    if (r > 46) {
      p.x = x + ((p.x - x) * 46) / r;
      p.z *= 46 / r;
    }
  },
  bgm: 'kumo',
  quiet: true,
  roof: true,
  wind: 2.2,
  sky: (h, n) => ({
    top: n > 0.5 ? 0x0a1434 : h > 16.6 || h < 6.5 ? 0x4a78c0 : 0x1c6fd8,
    low: n > 0.5 ? 0x2a3a68 : h > 16.6 || h < 6.5 ? 0xffc89a : 0xd4ecff,
    fog: [n > 0.5 ? 0x2a3a68 : h > 16.6 || h < 6.5 ? 0xf4c8a8 : 0xd4ecff, 0.0016],
    // まっ白な 雲が とばない ように、昼は 光を おさえる
    ...(n > 0.5
      ? { hemi: [0x9ab0f0, 0x6a78b0, 2.3], milky: 1 }
      : { hemi: [0xb8d4ff, 0x9fb4dc, 2.1], sun: [h > 16.6 || h < 6.5 ? 0xffc890 : 0xfff2d8, 3.3, [0.55, 0.62, 0.5]] })
  }),
  map: { src: 'assets/map_kumo.webp', x: -40, z: -40, L: 80, c: '#a8cdec', top: 60 },
  names: [
    ['役場', ...HQ, 1],
    ['調停中', ...TB, 0],
    ['雨の 元栓', ...VL, 0],
    ['とびおり台', DV[0], DV[1], 1],
    ['雲の わたあめ', 15, -16, 0]
  ],
  build,
  update,
  arrive() {
    player.spring = 1.45; // ふわふわ
    O.fall = false;
  },
  left() {
    player.spring = 1;
  },
  town(_, api) {
    A = api;
    // 雲の竜（物ほしざお）に つれて いって もらう
    fly.go = () => {
      const p = player.pos,
        y0 = p.y;
      A.end();
      sfx('ryuken');
      player.fly = {
        t: 0,
        T: 2.6,
        roll: 0.2,
        act: t => ({
          ...POSE.idle(t),
          lu: -2.9,
          ru: -2.9,
          lf: -0.1,
          rf: -0.1,
          lt: 0.3 + Math.sin(t * 6) * 0.3,
          rt: 0.3 - Math.sin(t * 6) * 0.3,
          ls: 0.6,
          rs: 0.6
        }),
        step(k) {
          if (p.x < 900) p.y = y0 + 70 * k ** 2.2;
          cam.pitch += (0.75 - cam.pitch) * 0.03;
          for (let i = 0; i < 3; i++) puff(p.x + rr(-1, 1), p.y - 0.5, p.z + rr(-1, 1), 0.9, 1, 0xf4f8ff);
          if (k > 0.45 && !this.g) this.g = goTo('kumo', undefined, { still: true }) || 1;
        },
        done() {
          if (!player.air) p.y = surfaceAt(p.x, p.z, p.y).y;
        }
      };
    };
  },
  mapView(on) {
    for (const o of O.far) o.visible = !on;
  }
});
/* ---------- 雲 ---------- */
function ground(p) {
  const NA = 84,
    NR = 26,
    V = [0, H(0, 0), 0],
    C = [1, 1, 1],
    I = [];
  for (let i = 1; i <= NR; i++)
    for (let j = 0; j < NA; j++) {
      const a = (j / NA) * 6.28319,
        R = rim(a),
        k = i / NR,
        u = k < 0.8 ? k / 0.8 : 1,
        o = k < 0.8 ? 0 : (k - 0.8) / 0.2, // はしは まるめて、下へ
        r = u * (R - 0.6) + Math.sin(o * 2.6) * 2.4,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        y = o ? H(Math.sin(a) * (R - 0.6), Math.cos(a) * (R - 0.6)) - (1 - Math.cos(o * 2.6)) * 2.6 : H(x, z);
      V.push(x, y, z);
      const s = o ? lerp(0.84, 0.62, o) : 0.8 + clamp(y * 0.75, -0.24, 0.16);
      C.push(s * 0.97, s * 1.0, Math.min(1, s * 1.05 + 0.03));
      const q = 1 + (i - 1) * NA + j,
        n = 1 + (i - 1) * NA + ((j + 1) % NA);
      if (i === 1) I.push(0, q, n);
      else I.push(q - NA, q, n - NA, n - NA, q, n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffffff, emissive: 0x141a24 })
  );
  m.receiveShadow = true;
  p.g.add(m);
}
function sea(p) {
  // ふちの もこもこ
  const A1 = [],
    B1 = [];
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283 + rnd(i) * 0.1,
      r = rim(a) + 0.9 + rnd(i + 0.4) * 1.4,
      s = 1.2 + rnd(i + 0.7) * 1.3;
    if (Math.hypot(Math.sin(a) * r - DV[0], Math.cos(a) * r - DV[1]) < 6) continue;
    (i % 2 ? A1 : B1).push([Math.sin(a) * r, Math.cos(a) * r, i, s, -1.5 - s * 0.72]);
  }
  // 足もとの ちぎれ雲（とおりぬけられる）
  const C1 = [];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.39996,
      r = 11 + Math.sqrt(i / 34) * 18,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      s = 0.3 + rnd(i + 0.2) * 0.45;
    if (z < -3 && Math.abs(x) < 11) continue;
    if (Math.abs(x) < 2 || [TB, VL, DV, [15, -16], [-14, -14]].some(q => Math.hypot(x - q[0], z - q[1]) < 5.5))
      continue;
    C1.push([x, z, i, s, H(x, z) - s * 0.3]);
  }
  p.many('k_moko', C1, false);
  p.many('k_kumo', A1, false);
  p.many('k_moko', B1, false);
  // 下の ほうの 雲の 海
  const L = [];
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996,
      r = 46 + Math.sqrt(i / 90) * 330;
    L.push([Math.sin(a) * r, Math.cos(a) * r, i, 9 + rnd(i) * 16, -34 - rnd(i + 0.5) * 34]);
  }
  O.far = [].concat(p.many('k_moko', L, false) || []);
  // 雲の すきまに 見える 日向町
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    c.getContext('2d').drawImage(im, 0, 0, 1024, 1024);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(582, 582).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: t, fog: false, color: 0xb8ccd8 })
    );
    m.position.set(0, -210, -20);
    p.g.add(m);
    O.far.push(m);
  };
  im.src = 'assets/map.webp';
  clouds(
    p,
    [
      [0.3, 0, 300, 20],
      [1.5, 1, 340, 30],
      [2.4, 0, 280, 12],
      [3.5, 1, 380, 26],
      [4.6, 0, 320, 18],
      [5.6, 1, 300, 34]
    ],
    700
  );
}
/* ---------- 庁舎と 広場 ---------- */
function build(p) {
  P = p;
  A = p.api;
  ground(p);
  sea(p);
  const [hx, hz] = HQ,
    f = hz + 3.2;
  p.put('k_yakuba', hx, hz, 0, 1, 0);
  p.solid(hx, f, 17.2, 0.5, 1.15);
  p.solid(hx, hz - 3.1, 17.2, 0.4, 9);
  for (const s of [-1, 1]) p.solid(hx + s * 8.5, hz, 0.3, 6.4, 9);
  for (const x of WIN) p.solid(hx + x, f, 0.2, 0.3, 4);
  const sg = (L, x, y, z, w, h, bg, fg, e = '') => {
    const b = board(L, w, h, bg, fg, e, 512);
    b.material.emissive?.setScalar(0.25);
    b.material.emissiveMap = b.material.map;
    b.position.set(x, y, z);
    p.g.add(b);
  };
  sg([['日向町役場 上空支所', 50]], 0, 3.98, f + 0.62, 6.4, 0.72, '#2f5f58', '#fff', '#e0b050');
  [
    ['1', '天気', '#2a6ab0'],
    ['2', '届け出', '#4a7a40'],
    ['3', '落としもの', '#a06a20'],
    ['4', '苦情（人手不足）', '#b03a30']
  ].forEach(([n, t, c], i) => sg([[`${n}　${t}`, 62]], WIN[i], 3.14, f + 0.24, 3.4, 0.5, c, '#fff'));
  /* 1番：天気課の 課長 */
  const t = (O.teru = new THREE.Group()),
    tm = model('k_teru', t);
  O.tp = p.mono('teru', t, WIN[0], hz + 1.7, 0, {
    name: '天気課の 課長（てるてる坊主）',
    mado: 1,
    fuwa: 0.14,
    y: 0.35,
    tall: 2.3,
    R: 2.9,
    pitch: 1.35,
    lines: [
      '天気課です。晴れれば「暑い」、ふれば「ふるな」。ほめられた ことが ありません。',
      '「さわやかな 晴れ」は 予算が たりなくて、年に 6日です。',
      'むかしは 首を ちょんぎる 歌を 歌われました。いまは コンプライアンスが ありますので。',
      '台風は 本庁の あつかいです。うちでは 受けつけて おりません。',
      '天気予報？　あれは、わたしの ひとりごとを ぬすみ聞き して いるんです。'
    ],
    deal: {
      l: '天気を かえて もらう',
      f: () => {
        later(0.3, () => A.end());
        later(0.45, tenki);
        return 'では、こちらの 用紙に。……ハンコは お持ちですか。';
      }
    },
    move: (dt, now) => (tm.rotation.z = Math.sin(now * 1.4) * 0.06)
  });
  /* 2番：ヤギ */
  const y = new THREE.Group();
  model('k_yagi', y);
  O.yh = model('k_yagih', y);
  O.yh.position.set(0, 1.66, 0.12);
  O.paper = mesh(new THREE.PlaneGeometry(0.24, 0.33), 0xfafaf4, y, 0, 1.1, 0.7, { side: THREE.DoubleSide });
  O.paper.visible = false;
  p.mono('yagi', y, WIN[1], hz + 1.75, 0, {
    name: '届け出課の ヤギ',
    mado: 1,
    y: 0.26,
    tall: 2.1,
    R: 2.9,
    pitch: 0.7,
    lines: [
      'メェ。……書類は 3部 ひつようです。朝、昼、夜。',
      '婚姻届は あまい。離婚届は しょっぱい。',
      '電子化？　……とんでも ない。電子は、腹に たまりません。',
      'ボールペンで 書いて ください。えんぴつは、にがい。',
      'シュレッダー係を かねて います。'
    ],
    deal: {
      l: '書類を 出す',
      f: () => {
        O.eat = 3.4;
        later(3.6, () => A.fun('yagi'));
        return 'はい、おあずかりします。……もぐもぐ。……受理しました。';
      }
    },
    move(dt, now, n) {
      const e = (O.eat = Math.max(0, (O.eat || 0) - dt)),
        chew = e > 0 && e < 2.5 ? Math.sin(now * 16) * 0.1 : n.talkT > 0 ? Math.sin(now * 11) * 0.05 : 0;
      O.yh.rotation.x = chew + (e > 2.5 ? 0.25 : 0);
      O.yh.rotation.z = e > 0 && e < 2.5 ? Math.sin(now * 8) * 0.08 : 0;
      O.paper.visible = e > 0.6;
      const k = clamp((3.4 - e) / 0.9);
      O.paper.position.set(0, lerp(1.1, 1.6, k), lerp(0.75, 0.5, k));
      O.paper.scale.setScalar(clamp((e - 0.6) / 1.9) * 0.8 + 0.2);
      O.paper.rotation.x = -0.7 * k;
      if (e > 0.6 && e < 2.5 && Math.random() < dt * 9) {
        spark(P.x + WIN[1], 1.9, hz + 2.2, rr(-0.6, 0.6), rr(0, 1), rr(0, 1), 0xffffff, 0.8, 0.05, 4);
        if (Math.random() < 0.6) sfx('eat');
      }
    }
  });
  /* 3番：落としもの */
  p.who({
    k: 'otoshi',
    body: 'neesan',
    name: '落としもの係（天女の パート）',
    mado: 1,
    at: [WIN[2], hz + 1.7, 0, 0.26],
    R: 2.9,
    pitch: 1.25,
    tint: [1.15, 0.85, 1.05],
    lines: [
      '手を はなした 風船は、ぜんぶ ここに とどいて います。1983年の ぶんから。',
      'わたし、はごろもを 落として 帰れなく なって。300年、パートで 働いてます。',
      'いちばん 多い 落としものですか？　……「やる気」ですね。月曜日に まとめて とどきます。',
      'この 靴？　「あーした 天気に なあれ」で、けりすぎた 子の です。'
    ],
    deal: {
      l: 'ぼくの 落としものは？',
      f: () => {
        const L = [
          '……ありました。「やる気」。小学 3年の 春ですね。だいぶ 小さく なってます。',
          '……「夏休みの 前半」が とどいて います。お返しは できません。',
          '……「さっき 言おうと した こと」。はい、どうぞ。……あ、また 落とした。',
          '……「宿題の プリント」。……ないことに しますか？　ヤギに まわして おきますね。'
        ];
        return L[(O.ot = ((O.ot ?? -1) + 1) % L.length)];
      }
    }
  });
  /* 4番：苦情係（バイト） */
  p.game('kujo', WIN[3], f + 1.9, 2);
  p.sign(
    [
      ['苦情係 バイト募集', 34],
      ['心の 強い 方', 28]
    ],
    WIN[3] + 3.4,
    f + 2,
    -0.3,
    1.4,
    0.62,
    { y: 1, bg: '#fff6dc', fg: '#a02a20', edge: '#a02a20' }
  );
  /* 発券機と まっている 人 */
  p.put('k_hakken', -0.1, -3.2, Math.PI, 1);
  p.post(-0.1, -3.2, 0.35, 1.3);
  p.spot(-0.1, -2.5, 1.5, '番号札を とる', () => {
    sfx('page');
    O.no = (O.no || 8402) + 1;
    A.toast(`番号札 ${O.no.toLocaleString()}番`, 'いま よんで いるのは 3番です', 3);
  });
  for (const [x, z] of [
    [-5.5, 1.5],
    [-1.8, 1.9],
    [1.9, 1.9],
    [5.6, 1.5]
  ]) {
    p.put('bench', x, z, Math.PI);
    p.solid(x, z, 1.7, 0.6, 0.45, Math.PI);
  }
  p.who({
    k: 'sennin',
    body: 'jii',
    name: '12番の 仙人',
    at: [-5.2, 1.45, Math.PI, 0],
    pose: 'sit',
    seat: 0.5,
    tint: [1.3, 1.3, 1.25],
    R: 1.5,
    pitch: 0.65,
    lines: [
      '番号札 12番じゃ。……300年 まって おる。いま、3番。',
      'きょうは はやいほうじゃ。',
      '用事が なんだったか、もう おぼえて おらん。'
    ]
  });
  p.who({
    k: 'fuku',
    body: 'ossan',
    name: '七福神の 6番目',
    at: [2.2, 1.85, Math.PI, 0],
    pose: 'sit',
    seat: 0.5,
    R: 1.5,
    pitch: 0.85,
    lines: [
      '七福神の 6番目です。ほかの 6人は 有給で ハワイ。',
      '宝船が 車検に 落ちまして。',
      '福なら ありますよ。……少し しめって ますが。',
      '名まえ、当てて みて ください。……ほら。だれも 言えない。'
    ]
  });
  p.who({
    k: 'soji',
    body: 'obaa',
    name: '雲の そうじの おばあさん',
    at: [-10, 12, 0],
    walk: [
      [-10, 12, 4, 2],
      [8, 13, 5, -2],
      [11, -1, 4, 1]
    ],
    R: 1.5,
    pitch: 1.05,
    lines: [
      'はいても はいても、雲だよ。',
      'ときどき、よごれた 雲が 来るだろ。あれが 雨雲さ。せんたくして ふらせるんだ。',
      '下に 落とした ごみ？　……流れ星って ことに してあるよ。'
    ]
  });
  motosen(p);
  chotei(p);
  /* 虹の 巻きとり */
  p.put('k_maki', -14, -14, 0.5);
  O.drum = p.put('k_drum', -14, -14, 0.5);
  O.drum.position.y = H(-14, -14) + 1.2;
  p.solid(-14, -14, 2.4, 1.5, 1.9, 0.5);
  p.sign(
    [
      ['虹（ロール）', 38],
      ['1本 300m', 30]
    ],
    -11.9,
    -12.6,
    0.4,
    1.3,
    0.56,
    { y: 1 }
  );
  /* わたあめ */
  p.put('k_wata', 15, -16, -0.7);
  p.solid(15, -16, 2.4, 1.2, 2.6, -0.7);
  const s = [15 + Math.sin(-0.7) * -1.2, -16 + Math.cos(-0.7) * -1.2];
  p.who({
    k: 'wata',
    body: 'obasan',
    name: '雲の わたあめ屋',
    mado: 1,
    at: [...s, -0.7],
    R: 3,
    pitch: 1.15,
    lines: [
      '材料は 足もとに いくらでも あるからね。もとで ゼロ！',
      '雨雲味は しょっぱいよ。',
      '食べすぎると うくよ。……ほんとに。'
    ],
    deal: {
      l: 'わたあめを 見る',
      f: () => (
        later(0.25, () => A.end()),
        later(0.4, () =>
          eatShop('雲の わたあめ', 'その場で ちぎって います', [
            ['入道雲（大）', 400, 30, 24, '口の 中で 雷が 鳴った。'],
            ['ひつじ雲', 250, 20, 16, '1ぴき、2ひき……ねむく なって きた。'],
            ['夕やけ雲', 300, 22, 20, 'すこし、さびしい 味が する。'],
            ['雨雲', 120, 10, 6, 'しょっぱい。だれかの なみだの 味。']
          ])
        ),
        'はい、どれに する？'
      )
    }
  });
  /* とびおり台 */
  p.put('k_dai', DV[0], DV[1], DV[2], 1, H(DV[0], DV[1]) - 0.1);
  {
    const q = DV[2],
      at = (a, b) => [DV[0] + Math.sin(q) * b + Math.cos(q) * a, DV[1] + Math.cos(q) * b - Math.sin(q) * a],
      y0 = H(DV[0], DV[1]) - 0.1;
    p.floor(...at(0, 0.9), 1.1, 4.6, y0 + 0.67, 'deck', q);
    for (let i = 0; i < 3; i++) p.floor(...at(0, -1.45 - i * 0.3), 1.1, 0.32, y0 + 0.5 - i * 0.18, 'deck', q);
    p.sign(
      [
        ['お帰りは こちら ↓', 40],
        ['かさを お持ちください', 26]
      ],
      ...at(-1.7, -1),
      q + Math.PI,
      1.9,
      0.7,
      { y: 1.2, bg: '#fff', fg: '#b3271e' }
    );
    p.spot(...at(0, 1.6), 2.6, 'とびおりて 帰る', () => dive());
  }
}
/* ---------- 雨の 元栓 ---------- */
function motosen(p) {
  const r = -0.7,
    y = H(...VL);
  p.put('k_motosen', ...VL, r, 1, y);
  O.hd = p.put('k_handle', VL[0] + Math.sin(r) * 0.62, VL[1] + Math.cos(r) * 0.62, r, 1, y + 1.35);
  p.solid(...VL, 3.6, 0.9, 2, r);
  p.sign(
    [
      ['雨の 元栓', 44],
      ['いたずらで ひねらないこと', 24]
    ],
    VL[0] - 2.3,
    VL[1] - 1.1,
    r,
    1.5,
    0.6,
    { y: 1.1, bg: '#fff', fg: '#1d5c9c', edge: '#1d5c9c' }
  );
  p.spot(
    VL[0] + Math.sin(r) * 1.5,
    VL[1] + Math.cos(r) * 1.5,
    1.7,
    () => (order() === 'ame' ? '雨の 元栓を しめる' : '雨の 元栓を ひねる'),
    () => {
      const on = order() !== 'ame';
      O.hv = on ? 9 : -9;
      sfx('creak');
      later(0.7, () => sfx(on ? 'shower' : 'kan'));
      setSky(on ? 'ame' : 'hare');
      A.toast(
        on ? '雨の 元栓を ひらいた' : '雨の 元栓を しめた',
        on ? 'いま、日向町は どしゃぶり' : '日向町の 雨が やんだ',
        3.4
      );
      later(1.2, () => A.fun('tenki'));
    }
  );
}
const order = () => (weather.left > 0 ? weather.order : null);
function setSky(k) {
  weather.order = k;
  weather.left = 330; // 町に いる 時間で、およそ 半日
  if (k !== 'ame') weather.wet = 0;
  if (k === 'niji') niji.did = 0;
}
function tenki() {
  const t = O.tp,
    go = (k, yen, text, sub, f) => () => {
      earn(-yen);
      setSky(k);
      sfx('stamp');
      say(t, text, 2.6);
      A.toast('天気の 変更届', sub, 3.6);
      later(1.5, () => A.fun('tenki'));
      f?.();
    },
    y = life.yen;
  A.menu('天気の 変更届', '手数料が かかります', [
    [
      '晴れ',
      '300円',
      y >= 300,
      go('hare', 300, '晴れですね。……暑いって 言わないで くださいよ。', 'いま、日向町は 晴れ')
    ],
    [
      '虹',
      '500円',
      y >= 500 && time.hour > 6 && time.hour < 17.8,
      go('niji', 500, '虹を 1本。……足もとに 気を つけて。', time.hour < 17.8 ? '町に 虹が かかった。のぼれるかも' : '')
    ],
    [
      '真夏の 雪',
      '1,000円',
      y >= 1000,
      go('yuki', 1000, '……前例が ありません。……でも、いちど やって みたかったんです。', 'いま、日向町は 雪')
    ],
    ['宿題が なくなる 天気', '却下', true, () => say(t, 'それは 天気では ありません。', 2.4)]
  ]);
}
/* ---------- 織姫と 彦星の 調停 ---------- */
function chotei(p) {
  const [x, z] = TB,
    y = H(x, z);
  p.put('k_tsukue', x, z, 0, 1, y);
  p.post(x, z, 0.95, 0.8);
  for (const s of [-1, 1]) p.put('k_isu', x + s * 1.75, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, 1, y);
  O.ama = p.put('k_amano', x, z + 1.9, 0, 1.1, y);
  p.sign(
    [
      ['離婚 調停中', 44],
      ['1,300回目', 32]
    ],
    x - 3.1,
    z + 2.6,
    0.5,
    1.6,
    0.66,
    { y: 1.1, bg: '#fff', fg: '#5a2a5a', edge: '#5a2a5a' }
  );
  const see = {
    l: '調停に 立ちあう',
    f: () => {
      later(0.3, () => A.end());
      later(0.45, mediate);
      return 'ちょうど いいわ、証人に なって！';
    }
  };
  O.ori = p.who({
    k: 'ori',
    body: 'orihime',
    name: '織姫',
    at: [x - 1.75, z, Math.PI / 2, y],
    pose: 'sit',
    seat: 0.47,
    R: 1.6,
    pitch: 1.35,
    lines: () =>
      life.tabi.rikon
        ? [
            '……来月も、調停 あるわよ。',
            '牛の 世話は、わたしが 見てるの。……あの人、朝 よわいから。',
            'べつに、楽しみに して ないわよ。ぜんぜん。'
          ]
        : [
            'もう がまん できないの。1,300年よ、1,300年。',
            'この ひと、1年に 1回しか 帰って こないのよ！',
            '短冊の 返事も、わたし ひとりで 書いてるの！'
          ],
    deal: see
  });
  O.hiko = p.who({
    k: 'hiko',
    body: 'hikoboshi',
    name: '彦星',
    at: [x + 1.75, z, -Math.PI / 2, y],
    pose: 'sit',
    seat: 0.47,
    R: 1.6,
    pitch: 0.95,
    lines: () =>
      life.tabi.rikon
        ? [
            '来月の 調停の 服、どれが いいと 思う？',
            'べつに、楽しみに して ないぞ。ぜんぜん。',
            '橋が なくても、調停なら 役場の バスが 出るんだ。'
          ]
        : [
            '帰りたくても、橋が 年に 1日しか 出ないんだ！',
            '単身赴任 1,300年目です……。',
            '牛だけが、わたしの 話を 聞いて くれる。'
          ],
    deal: { l: '調停に 立ちあう', f: () => (see.f(), 'きみ、いい ところに。男どうし、わかるだろう？') }
  });
  O.med = p.who({
    k: 'med',
    body: 'cook',
    name: '調停委員',
    at: [x, z - 1.9, 0, y],
    R: 1.6,
    pitch: 0.9,
    tint: [0.5, 0.55, 0.7],
    lines: [
      '調停を 担当して、1,300年に なります。',
      'ここだけの 話、この しごと、きらいじゃ ないんです。',
      'おふたりとも、きのうから 服を えらんで いた そうですよ。'
    ]
  });
  const u = new THREE.Group(),
    m = model('ushi', u);
  m.scale.setScalar(0.9);
  O.ushi = p.mono('ushi', u, x + 4.6, z - 0.6, -1.3, {
    name: '彦星の 牛',
    tall: 1.9,
    R: 2,
    pitch: 0.4,
    lines: [
      'モー。',
      'モー。（親権の 話を して いる らしい）',
      'モー……。（ふたりとも、すなおじゃ ないと 言って いる）'
    ],
    move: (dt, now) => (m.rotation.x = Math.max(0, Math.sin(now * 0.5)) * 0.05)
  });
  p.post(x + 4.6, z - 0.6, 1, 1.5);
}
function mediate() {
  const X = P.x + TB[0],
    Z = TB[1],
    a = O.ori.p,
    b = O.hiko.p,
    m = O.med.p,
    u = O.ushi,
    // [話す 人, せりふ, 秒, カメラ]
    play = (L, next) => {
      let i = -1,
        end = 0,
        C = null;
      const c = [0, 0, 0, 0, 0, 0],
        V = {
          all: [0.2, 2.5, 6.6, 0, 1.0, -0.4],
          ori: [0.25, 1.42, 1.1, -1.7, 1.28, -0.1, 34],
          hiko: [-0.25, 1.42, 1.1, 1.7, 1.28, -0.1, 34],
          med: [0.25, 1.6, 1.9, 0, 1.5, -1.9],
          ushi: [1.3, 1.6, 2.6, 4.3, 1.2, -0.5],
          two: [0, 1.7, 4.1, 0, 1.15, 0],
          me: [0.4, 1.35, 1.2, 0.1, 1.1, 3.3, 40]
        };
      film({
        sec: 999,
        tick(t, dt, eye) {
          if (t > end) {
            i++;
            if (i >= L.length) return A.end();
            const [n, s, sec, v, loud, f] = L[i];
            if (s) say(n, s, sec, loud);
            f?.();
            C = V[v || 'two'];
            c[6] = 0;
            C.forEach((q, j) => (c[j] = q));
            end = t + sec + 0.35;
          }
          player.pos.set(X + 0.1, H(TB[0], TB[1] + 3.3), Z + 3.3);
          player.face = Math.PI;
          eye.position.set(X + c[0], c[1] + 0.05, Z + c[2]);
          eye.fov = c[6] || 50;
          eye.lookAt(X + c[3], c[4], Z + c[5]);
        },
        end: next
      });
    };
  const moo = () => sfx('moo');
  play(
    [
      [m, 'えー、それでは 1,300回目の 調停を はじめます。', 2.4, 'all'],
      [a, 'この ひと、1年に 1回しか 帰って こないんです！', 2.6, 'ori'],
      [b, '橋が その日しか 出ないんだよ！', 2, 'hiko'],
      [a, 'しかも 雨だと「中止」って。運動会じゃ ないのよ！', 2.6, 'ori'],
      [b, 'きみだって、短冊の 返事ばかり 書いてるじゃ ないか！', 2.6, 'hiko'],
      [u, 'モー。', 1.4, 'ushi', false, moo],
      [m, '牛さん、親権の 話は あとで。', 2, 'med'],
      [m, '立会人の 方。どちらの 言いぶんが 正しいと 思いますか。', 2.6, 'med']
    ],
    () => {
      const go = i => () => later(0.25, () => fin(i));
      let done = false;
      const once = f => () => {
        if (!done) f();
        done = true;
      };
      A.menu('どちらが 正しい？', '証人の 意見', [
        ['織姫が 正しい', '', true, once(go(0))],
        ['彦星が 正しい', '', true, once(go(1))],
        ['牛が 正しい', '', true, once(go(2))]
      ]);
    }
  );
  const fin = i =>
    play(
      [
        ...[
          [
            [a, 'ほら！　この子は わかってる！', 1.8, 'ori'],
            [b, '……子どもに、天の川の はばの 何が わかる。……ぐすっ。', 2.6, 'hiko']
          ],
          [
            [b, 'わかって くれるか！　心の 友よ！', 1.9, 'hiko'],
            [a, 'あなたには 聞いて ないわよ。……あと、その 服 なに。にあうじゃ ない。', 2.8, 'ori']
          ],
          [
            [u, 'モーーーーッ！！', 1.6, 'ushi', true, moo],
            [m, '……いちばん 筋が とおって います。', 2, 'med']
          ]
        ][i],
        [m, 'では、離婚届です。提出は 7月7日に、おふたり そろって どうぞ。', 2.9, 'med'],
        [a, '……7月7日。', 1.5, 'ori'],
        [b, '……年に 1回、会える 日じゃ ないか。', 2, 'hiko'],
        [null, '', 1.3, 'two'],
        [a, '……会えたら、出しそびれるわね。', 2, 'ori'],
        [b, '……毎年な。', 1.5, 'hiko'],
        [m, 'では、つづきは 来月の 調停で。', 1.9, 'all'],
        [a, 'はい！', 0.9, 'two', true],
        [b, 'はい！！', 1.1, 'two', true],
        [me, '……なかよしじゃん。', 1.7, 'me'],
        [m, '調停だと 月に 1回 会えるんですよ。……ここだけの 話。', 3, 'med']
      ],
      () => {
        player.pos.set(X + 0.1, H(TB[0], TB[1] + 3.6), Z + 3.6);
        life.tabi.rikon = 1;
        saveLife();
        A.fun('rikon');
      }
    );
}
/* ---------- とびおりて 帰る ---------- */
const TOP = 165,
  OPEN = 52;
function dive(slip) {
  if (O.fall) return;
  O.fall = true;
  sfx(slip ? 'scare' : 'hop');
  if (!slip) {
    player.air = true;
    player.vy = 5;
  }
  A.fade(() => {
    leaveTo(18, 52, 2.6);
    sky();
  });
}
function sky() {
  const p = player.pos;
  let v = 14,
    open = 0,
    wob = 0,
    kasa = null,
    sh = 0;
  p.y = heightAt(p.x, p.z) + TOP;
  cam.pitch = 0.95;
  const end = () => {
    kasa?.removeFromParent();
    player.fly = null;
    O.fall = false;
  };
  A.mode({
    calm: true,
    map: true,
    quit: '',
    label: () => '',
    act() {},
    enter() {
      player.hold = '';
      player.fly = {
        t: 0,
        T: 90,
        roll: 1.3,
        act: t =>
          open > 0
            ? {
                ...POSE.idle(t),
                ru: -2.95,
                rf: -0.12,
                ri: 0.1,
                lu: -0.5 + Math.sin(t * 2) * 0.15,
                lo: 0.5,
                lt: -0.25 + Math.sin(t * 2.2) * 0.25,
                rt: -0.1 - Math.sin(t * 2.2) * 0.25,
                ls: 0.4,
                rs: 0.35
              }
            : {
                ...POSE.idle(t),
                lu: -1.9,
                ru: -1.9,
                lo: 1.0 + Math.sin(t * 17) * 0.07,
                ro: 1.0 + Math.sin(t * 15) * 0.07,
                lf: -0.5,
                rf: -0.5,
                lt: 0.2,
                rt: 0.25,
                ls: 0.9 + Math.sin(t * 13) * 0.08,
                rs: 0.9 + Math.sin(t * 12) * 0.08,
                la: 0.3,
                ra: 0.3,
                hx: -0.7
              },
        step(k, dt) {
          const f = player.fly,
            g = surfaceAt(p.x, p.z, p.y).y,
            up = p.y - g,
            [x, y] = moveVector(),
            s = Math.sin(cam.yaw),
            c = Math.cos(cam.yaw),
            wx = x * c + y * s,
            wz = -x * s + y * c,
            l = Math.hypot(x, y);
          if (!open && up < OPEN) {
            open = 0.01;
            sfx('just');
            kasa = model('k_kasa');
            player.bones.body.add(kasa);
            kasa.position.set(-0.2, 1.36, 0.04);
            say(me, 'ふわっ。', 1.4);
          }
          open = open ? Math.min(1, open + dt * 1.6) : 0;
          v += ((open ? 5.2 : 34) - v) * (1 - Math.exp(-dt * (open ? 2.6 : 0.55)));
          f.roll = lerp(1.3, 0.05, open);
          if (kasa) kasa.scale.setScalar(0.3 + 0.8 * smooth(0, 0.6, open));
          p.y -= v * dt;
          const sp = open ? 9 : 17;
          p.x = clamp(p.x + wx * sp * dt, -245, 300);
          p.z = clamp(p.z + wz * sp * dt, -270, 270);
          if (l > 0.15)
            player.face +=
              Math.atan2(Math.sin(Math.atan2(wx, wz) - player.face), Math.cos(Math.atan2(wx, wz) - player.face)) *
              (1 - Math.exp(-dt * 3));
          cam.pitch += ((open ? 0.42 : 0.95) - cam.pitch) * (1 - Math.exp(-dt * 1.2));
          if (!open) {
            if ((sh -= dt) < 0) {
              sh = 0.5;
              sfx('wind');
            }
            for (let i = 0; i < 2; i++)
              spark(p.x + rr(-5, 5), p.y - 9, p.z + rr(-5, 5), 0, 20, 0, 0xffffff, 0.5, 0.05, 0);
          }
          wob += dt;
          if (up < 0.7 + v * dt) {
            end();
            player.air = true;
            player.vy = -3;
            player.spring = 1.01; // たかい ところから でも けがを しない
            later(0.8, () => (player.spring = 1));
            A.end();
            for (let i = 0; i < 9; i++) puff(p.x + rr(-0.6, 0.6), g + 0.1, p.z + rr(-0.6, 0.6), 0.6, 0.8, 0xe8e4d8);
            later(0.9, () => A.fun('tobiori'));
            A.toast('日向町へ 帰ってきた', 'かさは 役場の 備品。……あとで かえそう。', 3.4);
          }
        },
        done: end
      };
    },
    exit: end
  });
}
/* ---------- 毎フレーム ---------- */
function update(dt, now) {
  O.hv = (O.hv || 0) * Math.exp(-dt * 1.5);
  O.hd.rotation.z += O.hv * dt;
  O.drum.rotation.x = now * 0.5;
  O.ama.position.y = H(...TB) + 0.12 + Math.sin(now * 1.3) * 0.05;
  // はしから おちたら、そのまま 帰る
  if (player.pos.y < -5 && !O.fall && !A.busy()) dive(true);
}

/* ================= 苦情係の バイト ================= */
const ANS = ['晴れ', '雨', '風', '雪'],
  WANT = [
    [
      'あした 結婚式なの！',
      'せんたく物が かわかない！',
      'ひなたぼっこが したい',
      'てるてる坊主を 100こ つくった',
      'カビが はえて きた！',
      'おふとんを ほしたい',
      'ソーラーカーが とまった'
    ],
    [
      '田んぼが カラカラじゃ',
      'マラソン大会、いやだ…',
      'かえるが げんき ない',
      '水やりが めんどう',
      '新しい 長ぐつ、はきたい！',
      '洗車を さぼりたい',
      'かたつむりに 会いたい'
    ],
    [
      'たこが あがらない！',
      '風鈴が ならない',
      'ヨットが うごかない',
      'こいのぼりが しょんぼり',
      'おならを ごまかしたい',
      '風車が とまった',
      'スカートじゃ ない 日なのに！'
    ],
    [
      '雪だるま つくりたい！',
      'ソリを かったのに',
      'スキー場が もうからない',
      'ペンギンが あつがってる',
      'こたつで みかんが 食べたい',
      'サンタが まよってる'
    ]
  ],
  BODY = ['obasan', 'jii', 'boy', 'neesan', 'ossan', 'gasu', 'girl', 'baa'];
const pool = [];
game(
  'kumo',
  'kujo',
  '苦情係の バイト',
  'お客さんの 苦情を 聞いて、ぴったりの 天気を えらぼう。はやいほど 高得点',
  [330, 230, 120],
  {
    sec: 45,
    unit: '点',
    hud: g => `${Math.round(g.score)}点　${g.n}人`,
    setup(g) {
      Object.assign(g, { n: 0, c: null, next: 0.2, fx: null, last: '', bag: [] });
      g.put(P.x + WIN[3] - 1.15, HQ[1] + 2.0, 0.35, 0.26);
      this.see(g);
    },
    see(g) {
      g.look(P.x + WIN[3] + 0.1, 1.95, HQ[1] + 1.5, P.x + WIN[3], 1.22, HQ[1] + 4.6, 54);
    },
    idle(g) {
      this.see(g);
    },
    call(g) {
      const i = (Math.random() * BODY.length) | 0,
        b = BODY[i];
      let q = pool.find(o => o.b === b);
      if (!q) {
        const o = new THREE.Group(),
          r = new Rig(b);
        o.add(r.root);
        P.g.add(o);
        pool.push((q = { b, o, r }));
      }
      for (const o of pool) o.o.visible = o === q;
      const k = (Math.random() * 4) | 0;
      let s;
      do s = pick(WANT[k]);
      while (s === g.last);
      g.last = s;
      g.c = {
        ...q,
        k,
        s,
        t: 0,
        st: 'in',
        pos: q.o.position,
        tall: q.r.top + 0.42,
        pitch: b === 'boy' || b === 'girl' ? 1.5 : b === 'neesan' || b === 'obasan' ? 1.2 : 0.8
      };
      q.o.position.set(WIN[3] + 3.6, 0, HQ[1] + 4.45);
      q.o.rotation.set(0, -Math.PI / 2, 0);
      q.r.root.position.set(0, 0, 0);
    },
    pick(g, i) {
      const c = g.c;
      if (!c || c.st !== 'ask') return;
      g.noAsk();
      const ok = i === c.k,
        fast = clamp(1 - (c.t - 0.5) / c.T);
      c.st = ok ? 'ok' : 'ng';
      c.t = 0;
      c.w = i;
      sfx(['kira', 'shower', 'wind', 'star'][i]);
      if (ok) {
        g.n++;
        g.add(10 + Math.round(fast * 10) + Math.min(5, g.ren), fast > 0.7 ? 'はやい！' : 'ありがとう！', 'ok');
      } else {
        g.add(-5, 'ちがーう！！', 'ng');
        sfx('boo');
      }
    },
    update(g, dt) {
      const c = g.c,
        X = WIN[3],
        Z = HQ[1] + 4.45;
      this.see(g);
      if (!c) {
        if ((g.next -= dt) < 0) this.call(g);
        return;
      }
      c.t += dt;
      const o = c.o,
        r = c.r;
      let pose = POSE.talk(g.t);
      if (c.st === 'in') {
        o.position.x = Math.max(X, o.position.x - dt * 7);
        r.walk(dt, 4, r.top / 1.5);
        if (o.position.x <= X) {
          c.st = 'ask';
          c.t = 0;
          c.T = Math.max(2.2, 5 - g.n * 0.16);
          g.ask(c.s, ANS, i => this.pick(g, i));
        }
        r.apply(null);
        return;
      }
      const f = o.rotation.y;
      o.rotation.y += (Math.PI - (f < 0 ? f + 6.283 : f)) * (1 - Math.exp(-dt * 14));
      if (c.st === 'ask') {
        g.gauge(clamp(1 - c.t / c.T));
        if (c.t > c.T) {
          g.noAsk();
          c.st = 'ng';
          c.w = -1;
          c.t = 0;
          g.add(-5, 'おそい！', 'ng');
          sfx('boo');
        }
      } else {
        g.gauge(null);
        const q = c.t,
          y = c.r.top + 0.9,
          w = [P.x + o.position.x, Z];
        pose =
          c.st === 'ok'
            ? POSE.cheer(g.t)
            : { ...POSE.talk(g.t), lu: -2.2, ru: -2.2, lf: -0.6, rf: -0.6, tx: 0.1 + Math.sin(g.t * 30) * 0.05 };
        // えらんだ 天気が、その 人だけに おこる
        for (let i = 0; i < 2; i++) {
          if (c.w === 0)
            spark(w[0] + rr(-0.6, 0.6), y + rr(-0.2, 0.5), w[1] + rr(-0.4, 0.4), 0, -0.6, 0, 0xffe070, 0.6, 0.16, 0);
          if (c.w === 1) spark(w[0] + rr(-0.5, 0.5), y + 0.3, w[1] + rr(-0.4, 0.4), 0, -7, 0, 0x8ac8ff, 0.35, 0.07, 6);
          if (c.w === 2)
            spark(w[0] + 1.2, rr(0.4, 1.8), w[1] + rr(-0.5, 0.5), -9, rr(-0.5, 1), 0, 0xffffff, 0.3, 0.06, 0);
          if (c.w === 3)
            spark(
              w[0] + rr(-0.7, 0.7),
              y + rr(0, 0.4),
              w[1] + rr(-0.5, 0.5),
              rr(-0.4, 0.4),
              -1.3,
              0,
              0xffffff,
              0.9,
              0.11,
              0.4
            );
        }
        if (c.w === 2) {
          o.position.x -= q * q * dt * 46;
          o.position.y = q * q * 1.6;
          o.rotation.z = q * 5;
        } else if (q > 0.45) {
          o.position.x -= dt * 8;
          o.rotation.y = -Math.PI / 2;
        }
        if (q > 0.85) {
          o.visible = false;
          o.position.y = 0;
          o.rotation.z = 0;
          g.c = null;
          g.next = 0.05;
          return;
        }
      }
      r.set(pose, 10, dt);
      r.apply(null);
    },
    done: g => g.noAsk(),
    clean() {
      for (const o of pool) o.o.visible = false;
    }
  }
);
