// 地底の「よみがえり商店街」（滝の うら・夜だけ）。百鬼夜行の みんなの、ふだんの くらし
import * as THREE from './three.js';
import { model, TEX } from './assets.js';
import { basho, game, film, clamp, eatShop, goBack, board } from './basho.js';
import { player } from './player.js';
import { life, earn, saveLife } from './store.js';
import { time } from './daynight.js';
import { later } from './timer.js';
import { heightAt } from './terrain.js';
import { say } from './villagers.js';
import { POSE } from './rig.js';
import { mesh, me, onHead } from './parts.js';
import { lit } from './ghost.js';
import { spark, puff } from './fx.js';
import { hideHead } from './osyare.js';
import { sfx } from './audio.js';
import { rr } from './game.js';

const V3 = THREE.Vector3,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  rnd = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1,
  n2 = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.19) * 1.7) * Math.cos(z * 0.23 + x * 0.12),
  T0 = [4.6, -7], // ひとだますくい
  OPEN = () => time.hour >= 19 && time.hour < 27.9;
let A, P;
const O = {};
const H = (x, z) =>
  3.4 * smooth(11, 17, Math.abs(x)) +
  n2(x, z) * 0.1 * smooth(4.5, 9, Math.abs(x)) +
  1.4 * smooth(-38, -46, z) +
  1.2 * smooth(41, 47, z);
basho('chitei', {
  name: 'よみがえり商店街',
  sub: '滝の うら　夜 7時から',
  files: ['models16', 'models18'],
  gate: [161.5, -229.5, 0.9, 4.2],
  can: OPEN,
  walk: true,
  shut: ['滝の うら（準備中）', '準備中', '夜 7時から あさ 4時まで'],
  label: '滝の うらへ はいる',
  start: [0, 37, Math.PI],
  door: [0, 41.5],
  exit: '地上へ もどる',
  exitR: 3,
  h: H,
  kind: () => 'road',
  edge(p, x) {
    p.z = clamp(p.z, -40, 43);
    const w = 13.5 - smooth(33, 43, p.z) * 6.5;
    p.x = clamp(p.x, x - w, x + w);
  },
  bgm: 'chitei',
  quiet: true,
  roof: true,
  wind: 0.3,
  // ほら穴：外の 光は 入らない。ちょうちんの 色
  sky: {
    hemi: [0xb0a8dc, 0xa8705a, 2.5],
    sun: [0xffb878, 1.7, [0.25, 1, 0.4]],
    fog: [0x140e1c, 0.011],
    back: 0x0c0812,
    top: 0x2a2440,
    low: 0x1a1020,
    amb: 0.35,
    lamp: 1
  },
  map: { src: 'assets/map_chitei.webp', x: -50, z: -50, L: 100, c: '#2a2030', top: 9 },
  names: [
    ['バーバー骨', -8, 16.4, 1],
    ['ちょうちん電器', 8, 24, 1],
    ['うらめし屋', -8, 1.2, 1],
    ['写真館', 8, 8.8, 0],
    ['まくら屋', -8, -14, 0],
    ['ひとだますくい', T0[0], T0[1], 0],
    ['地上へ', 0, 41.5, 1]
  ],
  build,
  update,
  arrive() {
    O.warn = 0;
  },
  left() {
    if (!O.sk) return;
    O.sk.visible = false;
    hideHead(player.rig, false);
  },
  town(s) {
    // 滝の よこの 立て札
    const g = new THREE.Group(),
      b = board(
        [
          ['↖ 滝の うら', 40],
          ['よみがえり商店街', 30],
          ['夜 7時〜 あさ 4時', 26]
        ],
        1.5,
        0.95,
        '#3a2a24',
        '#f0d8a0',
        '#8a5a3a'
      ),
      [x, z] = [158.3, -226.4];
    g.position.set(x, heightAt(x, z), z);
    g.rotation.y = -0.5;
    b.position.set(0, 1.15, 0.04);
    g.add(b);
    mesh(new THREE.BoxGeometry(1.5, 0.95, 0.04), 0x4a3428, g, 0, 1.15, 0.01);
    for (const e of [-1, 1]) mesh(new THREE.BoxGeometry(0.07, 1.5, 0.06), 0x4a3428, g, e * 0.55, 0.6, -0.02);
    s.add(g);
  }
});
/* ---------- ひとだま ---------- */
const dropGeo = new THREE.LatheGeometry(
    [
      [0, -0.16],
      [0.1, -0.13],
      [0.155, -0.04],
      [0.14, 0.07],
      [0.08, 0.2],
      [0.035, 0.34],
      [0, 0.48]
    ].map(a => new THREE.Vector2(...a)),
    12
  ),
  fire = (c, o, blend = true) =>
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: o,
      depthWrite: false,
      fog: false,
      blending: blend ? THREE.AdditiveBlending : THREE.NormalBlending
    });
// ひとつずつ うごかす ひとだま
function wisp(c, s = 1) {
  const g = new THREE.Group(),
    a = new THREE.Mesh(dropGeo, fire(c, 0.55)),
    b = new THREE.Mesh(dropGeo, fire(0xffffff, 0.9));
  a.scale.setScalar(s * 1.5);
  b.scale.setScalar(s * 0.75);
  g.add(a, b);
  g.userData = { a, b };
  return g;
}
/* ---------- ほら穴 ---------- */
function cave(p) {
  const nz = 60,
    na = 26,
    V = [],
    C = [],
    U = [],
    I = [];
  for (let i = 0; i <= nz; i++) {
    const k = i / nz,
      z = lerp(56, -62, k),
      w = Math.min(smooth(0, 0.25, k), smooth(1, 0.87, k)) * 0.72 + 0.28;
    for (let j = 0; j <= na; j++) {
      const a = (j / na) * Math.PI,
        q = 1 + n2(z * 0.9 + 30, a * 9) * 0.1 + n2(a * 21, z * 2.1) * 0.05,
        x = Math.cos(a) * 19.5 * w * q,
        y = Math.sin(a) ** 0.8 * 14.5 * w * q - 0.6;
      V.push(x, y, z);
      U.push(a * 4.5, z / 4.5);
      const l = 0.5 + 0.5 * smooth(13, 1, y) + n2(z * 1.7, a * 13) * 0.08;
      C.push(l * 0.95, l * 0.86, l * 0.9);
      if (i < nz && j < na) {
        const e = i * (na + 1) + j,
          f = e + na + 1;
        I.push(e, f, e + 1, e + 1, f, f + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({
      map: TEX.stone,
      color: 0xb0a0a8,
      vertexColors: true,
      side: THREE.DoubleSide,
      emissive: 0x1c1420
    })
  );
  m.userData.roof = 1;
  p.g.add(m);
  O.cave = m;
  const S = [],
    G = [],
    K = [];
  for (let i = 0; i < 46; i++) {
    const z = lerp(31, -50, rnd(i)),
      x = (rnd(i + 0.3) - 0.5) * 25;
    S.push([x, z, i, 0.5 + rnd(i + 0.6) * 0.65, 13.2 * Math.sqrt(Math.max(0.1, 1 - (x / 20) ** 2))]);
  }
  for (let i = 0; i < 40; i++) {
    const s = i % 2 ? 1 : -1,
      z = lerp(44, -48, rnd(i + 20)),
      x = s * (11.9 + rnd(i + 20.4) * 4);
    G.push([x, z, i, 0.6 + rnd(i) * 1.1]);
    K.push([s * (11.4 + rnd(i + 40.4) * 3.4), lerp(43, -47, rnd(i + 40)), i, 0.5 + rnd(i + 3) * 1.1]);
  }
  for (const s of [-1, 1])
    K.push([s * 4.4, 35, s, 0.9], [s * 5.6, 31.5, s + 1, 1.3], [s * 4.8, -29, s, 1.2], [s * 7, -34, s, 1.7]);
  p.many('d_tsurara', S, false);
  p.many('d_iwa', G, false);
  p.many('d_kinoko', K, false);
  // 入り口：うらから 見た 滝
  O.fall = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, m: { value: TEX.water_n } },
    vertexShader:
      'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'uniform sampler2D m; uniform float t; varying vec2 u; void main(){ float a=texture2D(m,vec2(u.x*2.2,u.y*.35+t*.55)).x, b=texture2D(m,vec2(u.x*5.,u.y*.5+t*.9)).y; float k=smoothstep(.35,.75,a*.6+b*.5); vec3 c=mix(vec3(.10,.17,.34),vec3(.62,.78,.95),k*.75); gl_FragColor=vec4(c,.9); }'
  });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(19, 11), O.fall);
  f.position.set(0, 4.6, 47.2);
  p.g.add(f);
}
/* ---------- 商店街 ---------- */
// 中から 光る 看板
const glowing = (b, k) => {
  b.material.emissive?.setScalar(k);
  b.material.emissiveMap = b.material.map;
  return b;
};
// [モデル, がわ, z, 看板, 板の 色, 字の 色]
const SHOPS = [
  ['d_shut', -1, 24, 'あの世銀行（ATM 故障中）', '#e8e4d8', '#2a4a3a'],
  ['d_tokoya', -1, 16.4, 'バーバー 骨', '#f4f2ea', '#1a3a6a'],
  ['d_shut', -1, 8.8, 'スナック 四十九日', '#4a2040', '#f0c8e0'],
  ['d_meshi', -1, 1.2, 'お食事処　うらめし屋', '#3a2418', '#f0d8a0'],
  ['d_shut', -1, -6.4, '学習塾 来世（合格 保証）', '#f0e8c8', '#a02a20'],
  ['d_makura', -1, -14, 'まくらの ろくろ', '#e8c8d0', '#6a2a4a'],
  ['d_shut', -1, -21.6, 'カラオケ 断末魔', '#182848', '#f0e060'],
  ['d_denki', 1, 24, 'ちょうちん電器', '#2a5a94', '#fff'],
  ['d_shut', 1, 16.4, '三途の川 観光（片道）', '#d8e8f0', '#204a70'],
  ['d_shashin', 1, 8.8, '写真館 のっぺら', '#f0ece0', '#2a2a2a'],
  ['d_shut', 1, 1.2, '墓石の いしや　地上へ 移転', '#c8c8c4', '#2a2a2a'],
  ['d_shut', 1, -14, '足の ない 人の くつ屋', '#e0d0b0', '#5a3a20'],
  ['d_shut', 1, -21.6, 'のろいの わら人形工房', '#e8d8a8', '#4a3010']
];
function build(p) {
  P = p;
  A = p.api;
  p.ground({
    x0: -24,
    x1: 24,
    z0: -66,
    z1: 60,
    nx: 48,
    nz: 126,
    third: 'stone',
    rep: 0.28,
    mix: (x, z) => {
      const k = smooth(5.4, 4.8, Math.abs(x + n2(z, x) * 0.15));
      return [0, 1 - k * 0.92, k * 0.92];
    },
    col(x, z) {
      const v = 0.74 + n2(x * 2.1, z * 1.9) * 0.1;
      return [v, v * 0.94, v * 0.98];
    }
  });
  cave(p);
  for (const [n, s, z, t, bg, fg] of SHOPS) {
    const x = s * 8.1,
      ry = (-s * Math.PI) / 2;
    p.put(n, x, z, ry, 1, 0);
    const b = glowing(board([[t, 62]], 6.1, 0.76, bg, fg, '', 768), n === 'd_shut' ? 0.16 : 0.6);
    b.position.set(s * 5.43, 3.62, z);
    b.rotation.y = ry;
    p.g.add(b);
    p.floor(x - s * 0.1, z, 5.2, 6.8, 0.16, 'deck');
    if (n === 'd_shut') p.solid(x, z, 4.9, 6.6, 6);
    else {
      p.solid(x + s * 2.45, z, 0.5, 6.6, 6);
      for (const e of [-1, 1]) p.solid(x, z + e * 3.25, 5, 0.3, 6);
    }
  }
  // アーチ
  p.put('c_arch', 0, 30.5, 0, 1.02);
  for (const s of [-1, 1]) p.post(s * 5.3, 30.5, 0.4, 7);
  for (const [e, t, k] of [
    [1, 'よみがえり商店街', 84],
    [-1, 'また 化けて 出てね', 76]
  ]) {
    const b = glowing(board([[t, k]], 8.7, 1.36, '#6a1a2a', '#ffe8a0', '#f0c050', 768), 0.75);
    b.position.set(0, 5.71, 30.5 + e * 0.19);
    b.rotation.y = e > 0 ? 0 : Math.PI;
    p.g.add(b);
  }
  // ちょうちんの れつ
  const L = [];
  for (let i = 0; i < 8; i++) {
    const z = 27.5 - i * 7.2;
    for (let j = 0; j <= 8; j++) {
      const k = j / 8;
      L.push([lerp(-5.3, 5.3, k), z + Math.sin(k * 9 + i) * 0.05, 0, 1.15, 4.75 - Math.sin(k * Math.PI) * 0.75]);
    }
    const c = new THREE.CatmullRomCurve3(
      [0, 0.25, 0.5, 0.75, 1].map(k => new V3(lerp(-5.4, 5.4, k), 4.92 - Math.sin(k * Math.PI) * 0.75, z))
    );
    mesh(new THREE.TubeGeometry(c, 14, 0.018, 4), 0x14101a, p.g, 0, 0, 0).castShadow = false;
  }
  p.many('chochin', L, false);
  // ひとだまの 街灯（はたらいて いる）
  O.W = Array.from({ length: 14 }, (_, i) => ({
    x: (i % 2 ? 1 : -1) * 4.5,
    z: 29 - i * 4.4,
    c: [0x50a0ff, 0x60ffc0, 0xa080ff][i % 3],
    t: i
  }));
  O.wm = [0.62, 0.9].map((o, i) => {
    const m = new THREE.InstancedMesh(dropGeo, fire(0xffffff, o), 14);
    O.W.forEach((w, k) => m.setColorAt(k, new THREE.Color(i ? 0xffffff : w.c)));
    m.frustumCulled = false;
    p.g.add(m);
    return m;
  });
  p.sign([['街灯 アルバイト募集　ひとだまの 方 歓迎', 26]], 4.9, 33.2, -0.5, 1.5, 0.42, {
    y: 1,
    bg: '#efe2c4',
    fg: '#2a1a10',
    edge: '#7a5a3a'
  });
  barber(p);
  denki(p);
  meshi(p);
  photo(p);
  rokuro(p);
  skulls(p);
  scoop(p);
}
function skulls(p) {
  const who = (k, body, name, at, walk, lines, o = {}) =>
    p.who({ k, body, name, at, walk, lines, pitch: 1, hone: 1, put: r => o.bag && wearBag(r), ...o });
  const wearBag = r => {
    const g = mesh(new THREE.BoxGeometry(0.12, 0.26, 0.3), 0xe8dcc0, r.handL, 0, -0.2, 0.02);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), 0x6aa04a, g, 0, 0.2, 0.06).rotation.x = 0.3;
  };
  who(
    'okusan',
    'obasan',
    'かいもの中の がいこつ',
    [-2.4, 26, 3],
    [
      [-2.4, 20, 4, 1.57],
      [-2.2, 3, 6, -1.57],
      [2.3, -3, 2],
      [2.4, 25, 3, 1.57]
    ],
    [
      '牛乳が 安いの。カルシウム、だいじでしょ？　とくに うちらは。',
      '百鬼夜行？　ああ、あれは 商店街の 慰安旅行。年に 1回なのよ。',
      'おとうさんったら、また あばら骨を ソファに おきっぱなし。',
      'ダイエット？　もう これ以上、やせる ところが ないわ。'
    ],
    { bag: 1, pitch: 1.3 }
  );
  who(
    'salary',
    'machi2',
    '残業がえりの がいこつ',
    [2, -18, 0],
    [
      [1.6, 22, 3, 0.5],
      [1.8, -24, 5, 3]
    ],
    [
      '死んだら 楽に なると 聞いて いたのに、月曜日が ある。',
      '慰安旅行で 地上に 行ったら、たけやりで 出むかえられました。',
      '名刺、どうぞ。……あ、指ごと わたしちゃった。',
      '「骨を うずめる 覚悟で」と 面接で 言ったら、うけた。'
    ],
    { sp: 1.35 }
  );
  who(
    'kozo',
    'boy',
    'がいこつの 小学生',
    [0, 12, 0],
    [
      [-1, -25, 1],
      [1.4, -10, 1],
      [-0.6, 27, 2],
      [1, 10, 0.5]
    ],
    [
      '宿題の 絵日記、きのうの ことが「ねて いた」しか ない。',
      'ねえ、心臓って、どんな 音？　……きかせて！　……うるさっ！',
      'かけっこは とくい。かるいから。風の 日は、いなく なる。'
    ],
    { sp: 2.6, pitch: 1.6, tint: [0.7, 0.8, 1.2] }
  );
  // おくの 大どくろ
  const g = new THREE.Group(),
    h = model('skull', g),
    j = (O.jaw = model('skulljaw', g));
  h.scale.setScalar(4.1);
  j.scale.setScalar(4.1);
  O.big = p.mono('dokuro', g, 0, -43, 0, {
    name: '大どくろ（商店会長）',
    y: 4.1,
    tall: 7,
    R: 8,
    pitch: 0.35,
    fix: 1,
    lines: [
      'おう、ボウズ。地上の 町では、うちの 若いのが さわいだそうじゃな。すまん。',
      '頭が つかえて、ここから 出られんのじゃ。慰安旅行は、あごだけ 行った。',
      '空き店舗が ふえてのう。みんな 成仏して しまって、あとつぎが おらん。',
      '大型ショッピングモールが できたら、うちらは もう……しんで しまう。もう しんどるが。',
      '夏は あつい。頭の 中を 風が とおると、ええ 音が する。……ヒュオオオ。'
    ],
    move(dt, now, n) {
      j.position.y = -0.25 - (n.talkT > 0 ? Math.abs(Math.sin(now * 9)) * 0.9 : Math.sin(now * 0.8) * 0.06);
      g.rotation.y = Math.sin(now * 0.4) * 0.05;
    }
  });
  p.solid(0, -44.5, 9, 7, 9);
  for (const s of [-1, 1]) {
    const e = wisp(0x60ffc0, 2.6);
    e.position.set(s * 1.62, 4.7, -40.2);
    p.g.add(e);
    (O.eye ||= []).push(e);
  }
}
/* ---------- バーバー 骨 ---------- */
const BB = [-9.0, 17.75]; // ぼくが すわる いす
function barber(p) {
  p.put('d_chair', BB[0], BB[1], -Math.PI / 2, 1, 0.16);
  p.put('d_chair', -9.0, 15.05, -Math.PI / 2, 1, 0.16);
  p.post(...BB, 0.45, 1.2);
  p.post(-9, 15.05, 0.45, 1.2);
  // サインポール
  const g = (O.pole = new THREE.Group());
  g.position.set(-5.2, 1.7, 13.4);
  p.g.add(g);
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  ['#f4f4f0', '#c83028', '#f4f4f0', '#2a5ab0'].forEach((q, i) => {
    x.fillStyle = q;
    for (let k = -1; k < 2; k++) {
      x.beginPath();
      x.moveTo(0, i * 16 + k * 64);
      x.lineTo(64, i * 16 + 64 + k * 64);
      x.lineTo(64, i * 16 + 80 + k * 64);
      x.lineTo(0, i * 16 + 16 + k * 64);
      x.fill();
    }
  });
  const t = (O.pt = new THREE.CanvasTexture(c));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.1, 16), 0xffffff, g, 0, 0, 0, { map: t, emissive: 0x555555 });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.19, 14, 8), 0xd8d8d8, g, 0, s * 0.6, 0);
  O.tk = p.who({
    k: 'tokoya',
    body: 'cook',
    name: '床屋の がいこつ',
    at: [-7.7, 16.4, Math.PI / 2, 0.16],
    R: 1.4,
    pitch: 0.8,
    hone: 1,
    lines: [
      'いらっしゃい。ここの お客さんは、みんな 髪が なくてねえ。……ひまで ひまで。',
      '創業 300年。切った 髪は、ぜんぶで 4人ぶん。',
      '「みじかめで」って たのんだ お客さんは、ろくろさんだけだな。首を。',
      'シャンプーは つるつるに、つやだし ワックスは サービス。',
      '生きてる 髪だ！　ほんものだ！　……さわって いい？'
    ],
    deal: {
      l: () => (life.yen >= 500 ? '散髪（500円）' : '散髪（500円。たりない）'),
      f: () => {
        if (life.yen < 500) return '500円だよ。まけられないな。300年ぶりの しごとだ。';
        later(0.3, () => A.end());
        later(0.45, cut);
        return '生きた 髪……！　300年ぶりだ。手が ふるえるねえ。';
      }
    }
  });
  p.who({
    k: 'kyaku',
    body: 'ossan',
    name: '散髪中の がいこつ',
    at: [-9.0, 15.05, -Math.PI / 2, 0.16],
    pose: 'sit',
    seat: 0.6,
    R: 1.1,
    pitch: 0.7,
    hone: 1,
    lines: [
      'もみあげは のこして くれ。',
      'かゆい ところ？　……ぜんぶ 骨だから、わからん。',
      'この 雑誌、いちばん 新しい 号が「明治」だ。'
    ]
  });
}
function cut() {
  earn(-500);
  const X = P.x + BB[0],
    Z = BB[1];
  let i = 0,
    sn = 0;
  const L = [
    [0.5, () => say(O.tb, 'では、はじめます。……チョキ……チョキ……', 2.4)],
    [3.4, () => say(O.tb, '……あっ。', 1.4)],
    [5, () => say(me, '……「あっ」？', 1.4)],
    [
      6.6,
      () => {
        sfx('pop');
        for (let j = 0; j < 26; j++) puff(X + rr(-0.4, 0.4), 1.5 + rr(-0.3, 0.3), Z + rr(-0.4, 0.4), 0.6, 1, 0xf0ece4);
        if (!O.sk) {
          O.sk = model('d_hone', onHead(player.rig));
          O.sk.scale.setScalar(1.12);
          O.sk.position.set(0, 0.075, 0);
        }
        O.sk.visible = true;
        hideHead(player.rig, true);
      }
    ],
    [7.6, () => say(O.tb, 'はい、できました。骨カットです。', 2.3)],
    [10.1, () => say(me, '…………。', 1.5)],
    [11.8, () => say(O.tb, '地上に 出れば もどります。……たぶん。', 2.3)]
  ];
  const n = O.tk,
    at = [...n.at];
  O.tb = n.p;
  film({
    sec: 14.4,
    start() {
      // いすの よこで はさみを かまえる
      n.at = [X + 0.42, 0.16, Z - 0.66, -0.75];
      n.act = t => ({
        ...POSE.push(t),
        rf: -0.75 + Math.sin(t * 9) * 0.16,
        lu: -1.2,
        ru: -1.25 + Math.sin(t * 3) * 0.1
      });
      n.g?.position.set(...n.at.slice(0, 3));
    },
    tick(t, dt, eye) {
      if (L[i] && t > L[i][0]) L[i++][1]();
      player.pos.set(X, 0.16 + 0.17, Z);
      player.face = -Math.PI / 2;
      player.pose = 'sit';
      if (t > 0.9 && t < 6.2 && (sn -= dt) < 0) {
        sn = 0.34;
        sfx('tick');
        for (let j = 0; j < 4; j++)
          spark(
            X + rr(-0.15, 0.2),
            1.66,
            Z + rr(-0.2, 0.2),
            rr(-0.6, 0.9),
            rr(0, 1),
            rr(-0.8, 0.8),
            0x2a1c14,
            0.7,
            0.06,
            6
          );
      }
      const k = smooth(5.6, 7, t);
      eye.position.set(X - lerp(1.22, 1.15, k), lerp(1.72, 1.5, k), Z + lerp(1.05, 0.5, k));
      eye.lookAt(X + lerp(0.35, 0.2, k), lerp(1.36, 1.4, k), Z - 0.12);
    },
    end() {
      n.at = at;
      n.act = null;
      n.g?.position.set(...at.slice(0, 3));
      player.pose = null;
      player.pos.set(P.x - 6.6, 0.2, 17.6);
      player.face = Math.PI / 2;
      A.fun('honecut');
    }
  });
}
/* ---------- ちょうちん電器 ---------- */
const TAMA = [
  ['ろうそく', 0xffffff, 'やっぱり、ろうそくが おちつくねえ。……火の用心。'],
  ['LED', 0x9ad0ff, 'おおっ、まぶしい！　電気代が 10分の1！　……わたし、電気代 はらって たっけ？'],
  ['にじいろ', 0, 'ひかりすぎて、ねむれない！　でも、つよく なった 気が する！']
];
function denki(p) {
  const g = new THREE.Group(),
    m = model('d_bake', g);
  m.position.y = 1.5;
  O.ba = m;
  O.bm = [];
  m.traverse(o => {
    if (o.isMesh && o.material.emissive?.getHex()) {
      o.material = o.material.clone();
      O.bm.push(o.material);
    }
  });
  O.bk = p.mono('denki', g, 6.3, 24.4, -Math.PI / 2, {
    name: '電気屋の ちょうちんおばけ',
    fuwa: 0.18,
    y: 0.1,
    tall: 2.5,
    R: 1.9,
    pitch: 1.25,
    lines: [
      'へい らっしゃい！　さいしんの 電化製品、そろってるよ！　……わたしは ろうそくだけどね。',
      'この テレビ、砂嵐だけ 24時間 うつる。お客さん、みんな 大好き。',
      '停電の 夜？　かきいれどきだよ！　わたしが。',
      '慰安旅行では、先頭を 歩いたよ。道を てらす 係。たけやりで ついたの、きみ？',
      '「省エネ」って 言葉、むねに 火が つくねえ。もう ついてるけど。'
    ],
    deal: {
      l: () => `明かりを「${TAMA[((life.tabi.tama || 0) + 1) % 3][0]}」に かえる`,
      f: () => {
        life.tabi.tama = ((life.tabi.tama || 0) + 1) % 3;
        saveLife();
        sfx('zap');
        for (let i = 0; i < 20; i++)
          spark(P.x + 6.1, 1.6, 24.4, rr(-3, 1), rr(-1, 4), rr(-3, 3), 0xfff0a0, 0.5, 0.08, 5);
        later(0.5, () => A.fun('denkyu'));
        return TAMA[life.tabi.tama][2];
      }
    },
    move(dt, now) {
      const c = life.tabi.tama || 0;
      for (const q of O.bm) {
        if (c === 2) q.emissive.setHSL((now * 0.45) % 1, 1, 0.55);
        else q.emissive.setHex(c ? 0x9ad8ff : 0xffa050);
        q.emissiveIntensity = c ? 2.1 : 1.9 + Math.sin(now * 11) * 0.15 + Math.sin(now * 23) * 0.1;
      }
      m.rotation.z = Math.sin(now * 1.3) * 0.07;
    }
  });
}
/* ---------- うらめし屋 ---------- */
function meshi(p) {
  const g = new THREE.Group(),
    y = lit('yurei', 0.95);
  g.add(y);
  p.mono('urame', g, -8.3, 1.9, Math.PI / 2, {
    name: 'うらめし屋の おかみ',
    mado: 1,
    fuwa: 0.14,
    y: 0.16,
    R: 2.7,
    pitch: 1.2,
    lines: [
      'うらめしや〜。……って 言うと、お客さんが「おすすめは？」って。',
      'うらめし定食は、うらの 田んぼの お米。ほんとうに「うら飯」なの。',
      '足が ないから、出前は はやいわよ。',
      '「死ぬほど おいしい」って 言われるのが、ゆめ。もう みんな 死んでるけど。'
    ],
    deal: {
      l: '食べる',
      f: () => (
        later(0.25, () => A.end()),
        later(0.4, () =>
          eatShop('うらめし屋', 'この世の お客さまも どうぞ', [
            ['うらめし定食', 480, 60, 40, 'うらめしい ほど おいしい。'],
            ['ひとだまの 天ぷら', 260, 26, 20, '口の 中で まだ もえて いる。'],
            ['のっぺらうどん', 300, 34, 20, '具が ない。顔も ない。'],
            ['目玉やき（見て くる）', 200, 18, 14, '食べおわるまで、目が あう。'],
            ['お冷や（ほんとうに 冷たい）', 50, 2, 4, 'せすじが こおる。']
          ])
        ),
        'はーい、うらめし 一丁〜。'
      )
    }
  });
  p.who({
    k: 'jouren',
    body: 'machi4',
    name: '常連の がいこつ',
    at: [-6.85, 3.05, -Math.PI / 2, 0.16],
    pose: 'sit',
    seat: 0.66,
    R: 1.3,
    pitch: 0.75,
    hone: 1,
    lines: [
      'ビールを のむと、ゆかが ぬれる。',
      'おかみさんの 料理は 五臓六腑に しみる。……ない けど。',
      'おれの となり、いつも あいて いるんだ。……いや、いるな。だれか。'
    ]
  });
  for (const z of [0, 1, 2, 3]) p.post(-6.85, 1.9 - 1.25 + z * 1.1 - 1.05, 0.2, 0.8);
  p.solid(-7.6, 1.9, 0.6, 4.6, 1.2);
}
/* ---------- 写真館 のっぺら ---------- */
function photo(p) {
  O.np = p.who({
    k: 'noppe',
    body: 'machi1',
    name: 'のっぺらぼうの 写真屋',
    at: [7.3, 9.1, -Math.PI / 2, 0.16],
    R: 1.6,
    pitch: 1.1,
    put(r) {
      // つるんと した 顔
      const m = mesh(new THREE.SphereGeometry(0.1, 20, 16), 0xe8bc98, onHead(r), 0, 0.045, 0.028);
      m.scale.set(0.84, 1.25, 1.0);
      O.nz = m;
    },
    lines: [
      'はい、わらって〜。……わらって ますよ、わたしも。いま、すごく。',
      '証明写真は、1まい とれば 全員ぶん 使えます。経済的でしょう。',
      'スマホの 顔認証？　だれでも ひらきます。おたがいに。',
      'おけしょう？　まいあさ 2時間。どこに、と 聞かれると こまりますが。',
      '「顔に 出てるよ」って 言われたこと、一回も ないんです。'
    ],
    deal: {
      l: () => (life.yen >= 300 ? '写真を とる（300円）' : '写真（300円。たりない）'),
      f: () => {
        if (life.yen < 300) return '300円です。……がっかりした 顔、して ますね。うらやましい。';
        later(0.3, () => A.end());
        later(0.45, shoot);
        return 'はい、では そこに 立って。カメラを 見て くださいね。';
      }
    }
  });
}
function shoot() {
  earn(-300);
  const X = P.x + 9.5,
    Z = 10.15,
    q = O.np,
    n = q.p;
  let i = 0;
  const L = [
    [0.4, () => say(n, 'はい、チーズ。……うめぼしでも いいです。', 2.2)],
    [
      3,
      () => {
        sfx('zap');
        flash();
      }
    ],
    [3.9, () => say(n, '……！？　う、うつってる……！', 2)],
    [6.1, () => say(n, '生きた 人間が、はっきり うつってる！　こ、こわい！！', 2.8)],
    [9.2, () => say({ pos: player.pos, tall: 2.1, pitch: 1.3 }, '……こっちの せりふだよ。', 2)]
  ];
  film({
    sec: 11.6,
    tick(t, dt, eye) {
      if (L[i] && t > L[i][0]) L[i++][1]();
      player.pos.set(X, 0.16, Z);
      player.face = -Math.PI / 2 - 0.1;
      player.pose = t < 3.4 ? 'wave' : 'idle';
      q.at[3] = 1.0;
      // うつす がわ → うつった 写真屋の がわ → ぼく
      const back = t > 3.7 && t < 9.1;
      q.act = back ? v => ({ ...POSE.cheer(v), tx: -0.22 }) : POSE.push;
      if (back) {
        eye.position.set(X - 0.45, 1.5, Z + 0.55);
        eye.lookAt(P.x + 7.3, 1.42, 9.15);
      } else {
        const k = smooth(0, 3, t) * 0.5 + smooth(9.1, 11, t) * 0.1;
        eye.position.set(X - 2.5 + k, 1.42, Z + 0.95);
        eye.lookAt(X, 1.2, Z - 0.15);
      }
    },
    end() {
      q.at[3] = -Math.PI / 2;
      q.act = null;
      player.pose = null;
      player.pos.set(P.x + 5.2, 0.05, 8.8);
      A.fun('shinrei');
    }
  });
}
function flash() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#fff;pointer-events:none;transition:opacity .7s;z-index:30';
  document.body.append(d);
  later(0.08, () => (d.style.opacity = 0));
  later(1, () => d.remove());
}
/* ---------- ろくろ首の まくら屋 ---------- */
function rokuro(p) {
  const q = new V3();
  p.who({
    k: 'rokuro',
    body: 'orihime',
    name: 'ろくろ首の まくら屋',
    at: [-6.7, -14, Math.PI / 2, 0.16],
    R: 1.7,
    pitch: 1.25,
    tint: [0.85, 0.7, 1.05],
    lines: [
      'まくら選び、むずかしいのよ。頭の 場所と、体の 部屋が ちがうから。',
      '寝ちがえると、3メートル 痛いの。',
      'マフラーは 12メートル。毎年 秋から 編みはじめて、春に できるわ。',
      '慰安旅行？　わたしは 首だけ 参加。体は 店番。',
      'キリンとは、一度 ゆっくり 話して みたいわ。'
    ],
    put(r) {
      O.rk = { r, t: 0, neck: null };
      const m = (O.rk.neck = mesh(new THREE.BufferGeometry(), 0xe8c4a4, r.root, 0, 0, 0));
      m.frustumCulled = false;
      m.castShadow = false;
    },
    step(dt, t, n) {
      // 頭だけ、するする のびる
      const o = O.rk,
        h = o.r.b.head.o,
        talk = n.p.stay > 10,
        up = talk ? 0.25 : 0.55 + Math.sin(t * 0.7) * 0.4;
      o.k = lerp(o.k ?? 0.2, up, 1 - Math.exp(-dt * 2));
      const L = o.k * 1.5,
        sw = Math.sin(t * 0.9) * 0.28 * o.k;
      h.getWorldPosition(q);
      o.r.root.worldToLocal(q);
      const a = q.clone(),
        b = a.clone().add(new V3(sw * 0.5, L, 0.12 * o.k + Math.sin(t * 0.6) * 0.1 * o.k));
      o.r.root.localToWorld(q.copy(b));
      h.parent.worldToLocal(q);
      h.position.copy(q);
      const c = new THREE.CatmullRomCurve3([
        a.clone().add(new V3(0, -0.07, -0.01)),
        a
          .clone()
          .lerp(b, 0.35)
          .add(new V3(sw * 0.5, 0, -0.06 * o.k)),
        a
          .clone()
          .lerp(b, 0.7)
          .add(new V3(-sw * 0.3, 0, -0.02)),
        b.clone().add(new V3(0, 0.03, -0.01))
      ]);
      o.neck.geometry.dispose();
      o.neck.geometry = new THREE.TubeGeometry(c, 16, 0.048, 9);
    }
  });
}
/* ---------- ひとだますくい の 店 ---------- */
function scoop(p) {
  p.put('d_tarai', T0[0] + 1.6, T0[1], 0, 1, 0.02);
  p.post(T0[0] + 1.6, T0[1], 1.6, 0.6);
  const w = mesh(new THREE.CircleGeometry(1.5, 30).rotateX(-Math.PI / 2), 0x0c2a3a, p.g, T0[0] + 1.6, 0.4, T0[1], {
    emissive: 0x0a3a4a
  });
  w.castShadow = false;
  O.tub = new V3(T0[0] + 1.6, 0.42, T0[1]);
  p.sign(
    [
      ['ひとだま すくい', 46],
      ['1回 ただ（たましいは とりません）', 24]
    ],
    T0[0] + 3.9,
    T0[1],
    -Math.PI / 2,
    2.4,
    0.7,
    { y: 1.9, bg: '#1a2a4a', fg: '#c8f0ff', edge: '#60a0c0' }
  );
  O.tw = [0x50a0ff, 0x60ffc0, 0xff7050, 0x50a0ff, 0xffd860].map((c, i) => {
    const m = wisp(c, 0.5);
    m.userData.i = i;
    p.g.add(m);
    return m;
  });
  p.who({
    k: 'sukui',
    body: 'jii',
    name: 'ひとだますくいの 店主',
    at: [T0[0] + 3.3, T0[1] - 1.3, -Math.PI / 2],
    R: 1.5,
    pitch: 0.75,
    hone: 1,
    lines: [
      'すくった ひとだまは、ちゃんと 成仏させて やるよ。',
      '赤いのは 気が みじかい。紙が すぐ もえる。',
      '金色のは、えらい 人の たましいだ。……中身は おんなじだがな。'
    ]
  });
  p.game('hitodama', T0[0] - 0.9, T0[1], 1.9);
}
/* ---------- 毎フレーム ---------- */
const M4 = new THREE.Matrix4(),
  QT = new THREE.Quaternion();
function update(dt, now) {
  O.fall.uniforms.t.value = now % 1000;
  O.pt.offset.y = -now * 0.25;
  O.pole.rotation.y = now * 0.8;
  O.W.forEach((w, i) => {
    const y = 2.75 + Math.sin(now * 1.4 + i * 2) * 0.16,
      s = 1.25 + Math.sin(now * 9 + i * 3) * 0.08;
    O.wm.forEach((m, k) => {
      const q = s * (k ? 0.55 : 1.25);
      M4.compose(
        new V3(w.x + Math.sin(now * 0.7 + i) * 0.15, y - (k ? 0.02 : 0), w.z),
        QT,
        new V3(q, q * (1 + Math.sin(now * 13 + i) * 0.1), q)
      );
      m.setMatrixAt(i, M4);
      m.instanceMatrix.needsUpdate = true;
    });
  });
  if (!O.play)
    O.tw.forEach((m, i) => {
      const a = now * (0.3 + i * 0.07) * (i % 2 ? 1 : -1) + i * 1.3;
      m.position.set(
        O.tub.x + Math.cos(a) * (0.4 + (i % 3) * 0.35),
        O.tub.y + 0.14,
        O.tub.z + Math.sin(a) * (0.4 + (i % 3) * 0.35)
      );
    });
  // とじる 時間
  if (time.hour > 27.2 && !O.warn && OPEN()) {
    O.warn = 1;
    A.toast('もうすぐ 閉店', '夜が あけると みんな ねます', 3.5);
  }
  if (time.hour >= 27.9 && !A.busy()) goBack(['閉店', '朝なので、シャッターが しまった']);
}

/* ================= ひとだま すくい ================= */
const KIND = [
    { c: 0x50a0ff, p: 10, burn: 9, v: 0.35, w: 5 },
    { c: 0x60ffc0, p: 20, burn: 15, v: 0.5, w: 4 },
    { c: 0xff5040, p: 40, burn: 30, v: 0.62, w: 2.2 },
    { c: 0xffd850, p: 80, burn: 20, v: 0.95, w: 0.9 }
  ],
  ray = new THREE.Raycaster(),
  nd = new THREE.Vector2();
// 指の 場所 → たらいの 中
function aim(g, q) {
  const r = window.innerWidth / window.innerHeight;
  nd.set((q.x / r) * 2 - 1, 1 - (q.y - 0.07) * 2);
  ray.setFromCamera(nd, A.eye);
  const k = (O.tub.y - ray.ray.origin.y) / ray.ray.direction.y,
    x = ray.ray.origin.x + ray.ray.direction.x * k - P.x - O.tub.x,
    z = ray.ray.origin.z + ray.ray.direction.z * k - O.tub.z,
    l = Math.max(1, Math.hypot(x, z) / 1.28);
  g.tx = x / l;
  g.tz = z / l;
}
game(
  'chitei',
  'hitodama',
  'ひとだま すくい',
  '指で ポイを 沈めて、ひとだまの 下へ。はなすと すくう！　のせて いる あいだ、紙が もえる',
  [620, 400, 220],
  {
    sec: 45,
    unit: '点',
    pad: {
      g: 'drag',
      down(g, q) {
        if (g.tear > 0) return;
        aim(g, q);
        g.in = 1;
        sfx('plip');
      },
      move(g, q) {
        aim(g, q);
      },
      up(g) {
        if (g.in) scoopUp(g);
      },
      key(g) {
        if (g.in) return scoopUp(g);
        const o = g.L[0];
        g.tx = o.x;
        g.tz = o.z;
        g.in = 1;
      }
    },
    hud: g => `紙 ${'●'.repeat(Math.ceil(g.hp / 20))}${'○'.repeat(5 - Math.ceil(g.hp / 20))}　${Math.round(g.score)}点`,
    setup(g) {
      O.play = true;
      for (const m of O.tw) m.visible = false;
      Object.assign(g, { L: [], hp: 100, tear: 0, in: 0, tx: 0, tz: 0.6, x: 0, z: 0.6, y: 0.5, n: 0 });
      g.poi = g.obj(model('d_poi'));
      g.poi.scale.setScalar(1.5);
      g.pp = mesh(new THREE.CircleGeometry(0.168, 22).rotateX(-Math.PI / 2), 0xfdfaf0, g.poi, 0, 0.004, 0, {
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        emissive: 0x555550
      });
      for (let i = 0; i < 9; i++) this.born(g, i < 4 ? 0 : undefined);
      g.put(P.x + T0[0] - 0.7, T0[1], Math.PI / 2);
      this.see(g);
    },
    see(g) {
      g.look(P.x + O.tub.x, O.tub.y + 3.1, O.tub.z + 1.75, P.x + O.tub.x, O.tub.y, O.tub.z + 0.12, 50);
    },
    born(g, k) {
      if (k === undefined) {
        let r = Math.random() * 12.1;
        k = KIND.findIndex(q => (r -= q.w) < 0);
        if (k < 0) k = 0;
      }
      const a = rr(0, 6.28),
        o = {
          k,
          x: Math.cos(a) * 1.2,
          z: Math.sin(a) * 1.2,
          a: rr(0, 6.28),
          t: rr(0, 9),
          m: g.obj(wisp(KIND[k].c, k === 3 ? 0.62 : 0.5))
        };
      g.L.push(o);
    },
    idle(g) {
      this.see(g);
      this.draw(g, 0.016, 0);
    },
    draw(g, dt, now) {
      const k = 1 - Math.exp(-dt * 16);
      g.x += (g.tx - g.x) * k;
      g.z += (g.tz - g.z) * k;
      g.y += ((g.in ? -0.07 : 0.38) - g.y) * k;
      g.poi.position.set(P.x + O.tub.x + g.x, O.tub.y + g.y, O.tub.z + g.z);
      g.poi.rotation.x = g.in ? 0.06 : 0.28;
      const h = g.hp / 100;
      g.pp.visible = g.tear <= 0;
      g.pp.material.color.setRGB(0.99, lerp(0.5, 0.98, h), lerp(0.25, 0.94, h));
      g.pp.material.opacity = lerp(0.45, 0.85, h);
      for (const o of g.L) {
        o.m.position.set(P.x + O.tub.x + o.x, O.tub.y + 0.1 + (o.up || 0), O.tub.z + o.z);
        const s = 1 + Math.sin(now * 12 + o.t) * 0.09;
        o.m.scale.set(1, s, 1);
        o.m.rotation.z = -Math.cos(o.a) * 0.3;
        o.m.rotation.x = Math.sin(o.a) * 0.3;
      }
    },
    update(g, dt, now) {
      g.tear -= dt;
      const v = Math.hypot(g.tx - g.x, g.tz - g.z);
      let on = 0;
      for (const o of g.L) {
        const q = KIND[o.k],
          d = Math.hypot(o.x - g.x, o.z - g.z);
        o.t += dt;
        o.a += (Math.sin(o.t * 1.3) + Math.sin(o.t * 0.7 + 2)) * dt * 1.6;
        // はやく うごかすと、にげる
        const run = g.in && d < 0.62 && v > 0.1 ? 1 : 0;
        if (run) o.a = Math.atan2(o.z - g.z, o.x - g.x);
        const sp = q.v * (1 + run * 1.8) * (1 + g.t * 0.008);
        o.x += Math.cos(o.a) * sp * dt;
        o.z += Math.sin(o.a) * sp * dt;
        const r = Math.hypot(o.x, o.z);
        if (r > 1.3) {
          o.x *= 1.3 / r;
          o.z *= 1.3 / r;
          o.a = Math.atan2(-o.z, -o.x) + rr(-0.7, 0.7);
        }
        if (g.in && d < 0.27) {
          on++;
          g.hp -= q.burn * dt;
          if (Math.random() < dt * 14)
            spark(
              P.x + O.tub.x + o.x,
              O.tub.y + 0.1,
              O.tub.z + o.z,
              rr(-0.4, 0.4),
              rr(0.5, 1.4),
              rr(-0.4, 0.4),
              0xffa040,
              0.4,
              0.05,
              0
            );
        }
      }
      if (g.in) g.hp -= dt * (2 + v * 5);
      g.on1 = on;
      if (g.hp <= 0 && g.tear <= 0) {
        g.tear = 1.3;
        g.in = 0;
        g.hp = 100;
        g.pop('紙が もえた！', 'ng');
        sfx('spit');
        for (let i = 0; i < 16; i++)
          spark(
            P.x + O.tub.x + g.x,
            O.tub.y + 0.15,
            O.tub.z + g.z,
            rr(-1, 1),
            rr(0.6, 2.4),
            rr(-1, 1),
            0xff9040,
            0.6,
            0.07,
            1
          );
      }
      this.draw(g, dt, now);
      this.see(g);
    },
    clean() {
      O.play = false;
      for (const m of O.tw || []) m.visible = true;
    }
  }
);
function scoopUp(g) {
  g.in = 0;
  const L = g.L.filter(o => Math.hypot(o.x - g.x, o.z - g.z) < 0.27);
  if (!L.length || g.tear > 0) return sfx('plip');
  let p = 0;
  for (const o of L) {
    const q = KIND[o.k];
    p += q.p;
    g.hp -= q.burn * 0.45;
    for (let i = 0; i < 12; i++)
      spark(P.x + O.tub.x + o.x, O.tub.y + 0.3, O.tub.z + o.z, rr(-1, 1), rr(1, 3.4), rr(-1, 1), q.c, 0.7, 0.08, 1);
    g.drop(o.m);
    g.L.splice(g.L.indexOf(o), 1);
    g.def.born(g);
  }
  g.n += L.length;
  if (L.length > 1) p = Math.round(p * (1 + 0.25 * (L.length - 1)));
  g.add(
    p,
    L.length > 1
      ? `${L.length}こ まとめて！`
      : p >= 80
        ? '金の ひとだま！'
        : p >= 40
          ? '赤い ひとだま！'
          : 'すくった！',
    'ok'
  );
  sfx('star', Math.min(6, L.length + (p >= 40 ? 3 : 0)));
}
