// お父さんの 出張先「となりの 銀河」。小さな 星の 上の、ふつうの 雑居ビルの、ふつうの 会社。お父さんは 残業して いる
import * as THREE from './three.js';
import { model, TEX } from './assets.js';
import { basho, goTo, goBack, game, film, clamp, eatShop, board } from './basho.js';
import { ROOMS, room, addRoom, setRoom, inRoom } from './rooms.js';
import { player, cam } from './player.js';
import { life, earn, saveLife } from './store.js';
import { later } from './timer.js';
import { Rig, POSE } from './rig.js';
import { hito } from './hito.js';
import { say } from './villagers.js';
import { mesh, me, lam } from './parts.js';
import { spark } from './fx.js';
import { sfx } from './audio.js';
import { CIRCLE, far } from './circle.js';
import { rr, pick } from './game.js';

const N = Math.PI,
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => {
    const k = clamp((v - a) / (b - a));
    return k * k * (3 - 2 * k);
  },
  rnd = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1,
  BL = [0, -10], // 会社の ビル（前は z=-5.9）
  ROAD = 7.4,
  BUS = [10.5, 13],
  SEE = [-14.5, 13.5, -0.75]; // 銀河が 見える ベンチ
let A, P;
const O = {};
// クレーター [x, z, 半径, 深さ]
const PIT = [
  [-19, -7, 4.6, 1.1],
  [17, -6, 3.6, 0.9],
  [-24, 8, 3, 0.7],
  [19, 18, 4, 0.9],
  [-4, 21, 3.4, 0.8],
  [12, -20, 5, 1.2],
  [-13, -22, 4, 1],
  [26, 4, 2.6, 0.6],
  [-9, 15.5, 1.5, 0.35],
  [33, -18, 7, 2],
  [-36, -14, 8, 2.2],
  [-30, 30, 7, 2],
  [30, 34, 8, 2.2],
  [0, 40, 7, 1.8]
];
const H = (x, z) => {
  let y = -(x * x + z * z) / 170;
  const flat = Math.max(
    smooth(10.5, 7.5, Math.hypot(x / 1.05, (z + 9) * 1.1)),
    smooth(5, 3, Math.abs(z - ROAD)) * smooth(31, 25, Math.abs(x))
  );
  let b = Math.sin(x * 0.31 + Math.sin(z * 0.23) * 1.6) * Math.cos(z * 0.27) * 0.3;
  for (const [a, c, r, d] of PIT) {
    const q = Math.hypot(x - a, z - c) / r;
    if (q < 1.6) b += q < 1 ? d * (q * q * 1.25 - 1) : d * 0.25 * (1 - (q - 1) / 0.6) ** 2;
  }
  return y * 0.9 + b * (1 - flat);
};
basho('ginga', {
  name: 'アンドロメダ',
  sub: 'お父さんの 出張先',
  files: ['models20'],
  people: ['papa'],
  walk: true,
  home: [CIRCLE.x + 0.4, CIRCLE.z + 3, 0.4],
  start: [3.5, 9.6, N],
  h: H,
  kind: () => 'dirt',
  edge: 27,
  bgm: 'ginga',
  quiet: true,
  roof: true,
  wind: 0,
  sky: {
    top: 0x020208,
    low: 0x0a0a1c,
    fog: [0x0a0a1c, 0],
    hemi: [0x8a94c8, 0x5a5068, 1.8],
    sun: [0xfff4e4, 4.2, [0.62, 0.5, 0.62]],
    stars: 1,
    milky: 0,
    grey: 1, // 空気が ないので、すじ雲も ない
    amb: 0.6,
    lamp: 1
  },
  map: { src: 'assets/map_ginga.webp', x: -36, z: -36, L: 72, c: '#0c0c18', top: 40 },
  names: [
    ['ふつう商事', -3.6, -5, 1],
    ['宇宙バスのりば', BUS[0], BUS[1], 1],
    ['ベンチ', SEE[0], SEE[1], 0]
  ],
  build,
  update,
  inside,
  arrive() {
    player.spring = 1.35; // 重力が よわい
  },
  left() {
    player.spring = 1;
  },
  town(s, api) {
    A = api;
    O.scene = s;
  },
  mapView(on) {
    for (const o of [...(O.far || []), O.ufo]) if (o) o.visible = !on;
  }
});
ROOMS.kaisha = { name: 'ふつう商事', base: 'ginga', enter: '会社に はいる' };
far.go = (from, before) => goTo('ginga', undefined, { still: true, from, before });

/* ---------- 空 ---------- */
function sky(p) {
  O.far = [];
  const t = (O.tx = new THREE.TextureLoader().load('assets/ginga.webp'));
  t.colorSpace = THREE.SRGBColorSpace;
  const add = (m, x, y, z, o = -8) => {
    m.position.set(x, y, z);
    m.renderOrder = o;
    m.frustumCulled = false;
    p.g.add(m);
    O.far.push(m);
    return m;
  };
  // ぼくたちの 銀河（ベンチの ほう と、ビルの うしろ）
  const G = new THREE.MeshBasicMaterial({
    map: t,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide
  });
  const g = (O.gal = add(new THREE.Mesh(new THREE.PlaneGeometry(620, 620), G), -400, 190, 420));
  g.lookAt(p.x + 60, 260, -60);
  g.rotateX(-0.75);
  const b = add(new THREE.Mesh(new THREE.PlaneGeometry(200, 200), G), 330, 260, -520);
  b.lookAt(p.x, 0, 0);
  b.rotateX(1.05);
  b.rotateZ(1);
  // 輪の ある 星
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(70, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader:
        'varying vec3 n,q; void main(){ n=normalize(mat3(modelMatrix)*normal); q=position/70.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 n,q; void main(){ float l=smoothstep(-.15,.9,dot(normalize(n),normalize(vec3(.62,.5,.62)))); float y=q.y*9.+sin(q.x*5.+q.y*14.)*.16; vec3 c=mix(vec3(.93,.72,.50),vec3(.70,.42,.36),.5+.5*sin(y*1.9)); c=mix(c,vec3(.98,.90,.76),smoothstep(.5,1.,sin(y*4.3+1.))*.6); float s=smoothstep(.16,.05,length((q.xy-vec2(.25,-.25))*vec2(1.,2.))); c=mix(c,vec3(.80,.28,.22),s*.8); gl_FragColor=vec4(c*(.02+l*1.05),1.); }'
    })
  );
  add(ball, -250, 78, -560, -7);
  ball.rotation.set(0.35, 0, 0.3);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(92, 168, 96, 1).rotateX(-N / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 q; void main(){ q=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:
        'varying vec3 q; void main(){ float r=length(q.xz), f=1.-smoothstep(.5,2.6,fwidth(r)*.55), a=.5+(.3*sin(r*.4)*sin(r*.17+1.)+.14*sin(r*.9))*f; a*=smoothstep(92.,97.,r)*smoothstep(168.,158.,r)*(1.-.9*f*smoothstep(4.5,0.,abs(r-136.))); gl_FragColor=vec4(vec3(.95,.84,.68),clamp(a,0.,1.)*.85); }'
    })
  );
  ring.frustumCulled = false;
  ring.renderOrder = -6;
  ball.add(ring);
  // 月が 2つ
  const moon = (r, c, x, y, z) => {
    const m = add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), lam(c)), x, y, z, -7);
    m.castShadow = false;
  };
  moon(13, 0xd8d4e8, 300, 150, -330);
  moon(7, 0xe8c8b0, 360, 110, -260);
}
/* ---------- 外 ---------- */
function build(p) {
  P = p;
  A = p.api;
  sky(p);
  p.ground({
    x0: -84,
    z0: -84,
    x1: 84,
    z1: 84,
    nx: 120,
    nz: 120,
    third: 'gravel',
    rep: 0.3,
    mix: (x, z, y) => [0, 0.45 + 0.2 * Math.sin(x * 0.5) * Math.cos(z * 0.43), 0.6],
    col(x, z) {
      let k = 0.92 + 0.1 * Math.sin(x * 0.7 + z * 0.4) + 0.06 * Math.sin(z * 1.3 - x * 0.9);
      for (const [a, c, r] of PIT) {
        const q = Math.hypot(x - a, z - c) / r;
        if (q < 1.35) k *= q < 0.85 ? 0.74 + 0.1 * q : 1.12;
      }
      return [0.86 * k, 0.8 * k, 1.0 * k];
    }
  });
  const sg = (L, x, y, z, w, h, bg, fg, e = '', px = 512) => {
    const b = board(L, w, h, bg, fg, e, px);
    b.position.set(x, y, z);
    p.g.add(b);
    return b;
  };
  // ビル
  const y0 = H(...BL);
  p.put('o_bill', ...BL, 0, 1, y0);
  p.solid(BL[0], BL[1], 12.5, 8.3, 12);
  p.solid(6.8, -10, 1.3, 6.4, 5);
  const fz = -5.9;
  sg([['ふつう商事　アンドロメダ支店', 46]], 0, y0 + 3.25, fz + 0.21, 8.6, 0.56, '#eef0ee', '#22406a', '', 1024);
  {
    const g = new THREE.Group();
    g.position.set(5.7, y0 + 7, -4.7);
    p.g.add(g);
    for (const s of [-1, 1]) {
      const b = board(
        [
          ['３Ｆ', 30],
          ['カラオケ', 40],
          ['ブラック', 40],
          ['ホール', 40],
          ['出られません', 22],
          ['', 20],
          ['２Ｆ', 30],
          ['空室', 44],
          ['', 20],
          ['１Ｆ', 30],
          ['ふつう', 42],
          ['商事', 42]
        ],
        0.94,
        5.1,
        '#f4f2e6',
        '#a8281e',
        '#a8281e',
        640
      );
      b.rotation.y = (s * N) / 2;
      b.position.x = s * 0.075;
      g.add(b);
    }
  }
  p.sign(
    [
      ['社訓', 44],
      ['一、なるべく 定時', 34],
      ['二、むりなら あした', 34]
    ],
    -7.2,
    -3.9,
    0.3,
    1.5,
    0.9,
    { y: 1.0, bg: '#4a3a2c', fg: '#f4ead0', edge: '#8a7048' }
  );
  p.put('vending', 5.3, -5.2, 0);
  p.solid(5.3, -5.3, 1.2, 0.9, 2);
  p.spot(5.3, -3.9, 1.5, '自動はんばいき', () =>
    eatShop('自動はんばいき', 'おつりは 100億年 以内に', [
      ['つめたい お茶', 130, 4, 8, '地球の 味が する。'],
      ['あったかい 真空', 130, 0, 0, '……からっぽ。でも、あったかい。'],
      ['星くず サイダー', 160, 6, 14, 'しゅわしゅわが、口の 中で 流れた。']
    ])
  );
  // 営業車
  p.put('van', -9.6, -5.6, 0.25);
  p.solid(-9.6, -5.6, 2, 4.4, 2, 0.25);
  // 道と 横断歩道、だれも こない 信号
  p.road(
    [
      [-25, ROAD],
      [-12, ROAD],
      [0, ROAD],
      [12, ROAD],
      [25, ROAD]
    ],
    5.4
  );
  for (let i = 0; i < 5; i++) {
    const w = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.5).rotateX(-N / 2),
      lam(0xf4f4f0, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })
    );
    w.position.set(-9, H(-9, ROAD - 2 + i) + 0.06, ROAD - 2 + i);
    w.receiveShadow = true;
    p.g.add(w);
  }
  for (const [z, f] of [
    [ROAD - 3.5, 0],
    [ROAD + 3.5, N]
  ]) {
    const g = new THREE.Group();
    g.position.set(-7, H(-7, z), z);
    g.rotation.y = f;
    p.g.add(g);
    mesh(new THREE.CylinderGeometry(0.05, 0.06, 3, 8), 0xb4b8bc, g, 0, 1.5, 0);
    mesh(new THREE.BoxGeometry(0.34, 0.66, 0.2), 0x3a4044, g, 0, 2.55, -0.14);
    for (const [y, c] of [
      [0.16, 0xff3a28],
      [-0.16, 0x12382c]
    ]) {
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.115, 20), new THREE.MeshBasicMaterial({ color: c }));
      l.position.set(0, 2.55 + y, -0.245);
      l.rotation.y = N;
      g.add(l);
    }
    p.post(-7, z, 0.12, 3);
  }
  // 電柱。線は どこにも つながって いない
  for (const [x, z] of [
    [13, 3.6],
    [-15, 3.6]
  ]) {
    p.put('pole', x, z, N / 2);
    p.post(x, z, 0.2, 7);
  }
  // バスてい と 円盤
  const [bx, bz] = BUS;
  p.put('busstop', bx, bz, N);
  p.solid(bx, bz + 1.05, 4.7, 0.16, 2.4);
  for (const s of [-1, 1]) p.solid(bx + s * 2.3, bz + 0.1, 0.14, 2, 2.4);
  p.solid(bx, bz + 0.6, 3.6, 0.45, 0.5);
  p.post(bx - 3.3, bz - 0.9, 0.2, 2.4);
  const tt = sg(
    [
      ['宇宙バス', 40],
      ['地球ゆき　1日 1本', 30],
      ['つぎの つぎは 来年', 26]
    ],
    bx + 0.1,
    H(bx, bz) + 1.55,
    bz + 0.99,
    1.3,
    0.8,
    '#fffdf2',
    '#1d3c6c',
    '#1d3c6c',
    256
  );
  tt.rotation.y = N;
  tt.material.emissive.set(0x999999);
  tt.material.emissiveMap = tt.material.map;
  O.ufo = p.put('mothership', 20, 13.5, 0, 0.17, H(20, 13.5) + 3.4);
  p.spot(bx, bz - 1.3, 2.3, '宇宙バスで かえる', () => {
    sfx('ufo');
    goBack(['地球に 着いた', '250万光年。10分で 着いた。']);
  });
  // 岩
  const L1 = [],
    L2 = [];
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996,
      r = 15 + Math.sqrt(rnd(i)) * 34,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      s = 0.35 + rnd(i + 0.3) * (r > 28 ? 2.4 : 0.9);
    if (Math.abs(z - ROAD) < 4.5 && Math.abs(x) < 27) continue;
    if ([BUS, SEE, [20, 13], [-7, 11], [0, -10], [-9, -5]].some(q => Math.hypot(x - q[0], z - q[1]) < 6)) continue;
    (i % 2 ? L1 : L2).push([x, z, a, s, H(x, z) - s * 0.12]);
    if (r < 29) p.post(x, z, s * 0.8, H(x, z) + s * 0.8);
  }
  p.many('o_iwa1', L1);
  p.many('o_iwa2', L2);
  // ベンチ
  p.put('bench', SEE[0], SEE[1], SEE[2]);
  p.solid(SEE[0], SEE[1], 1.7, 0.5, 0.5, SEE[2]);
  p.spot(SEE[0] + Math.sin(SEE[2]) * 0.8, SEE[1] + Math.cos(SEE[2]) * 0.8, 1.7, 'すわる', () => sitSee(), {
    ok: () => !A.busy()
  });
  people(p);
  // 会社の 中（入ってから 組み立てる）
  ROOMS.kaisha.out = [p.x - 3.6, -4.5, 0, 1.9];
  addRoom(O.scene, 'kaisha');
  office();
}
// むねの まん中に 小物を つける
function tie(r, c) {
  const h = new THREE.Group(),
    b = r.b.spine_03;
  h.quaternion.copy(b.w).invert();
  b.o.add(h);
  const s = new THREE.Shape();
  s.moveTo(-0.018, 0.09);
  s.lineTo(0.018, 0.09);
  s.lineTo(0.012, 0.06);
  s.lineTo(0.03, -0.14);
  s.lineTo(0, -0.18);
  s.lineTo(-0.03, -0.14);
  s.lineTo(-0.012, 0.06);
  const m = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), c, h, 0, 0.0, 0.098);
  m.rotation.x = -0.06;
  return m;
}
function people(p) {
  p.who({
    k: 'ao',
    body: 'alien',
    s: 1.3,
    name: '信号まちの 宇宙人',
    at: [-9.2, ROAD - 3.3, 0],
    pitch: 0.7,
    lines: [
      '車、来マセンネ。……270年、来マセン。',
      'デモ、赤デス。',
      'ワタッテモ、ダレモ 見テ イマセン。……自分ガ、見テ イマス。',
      '青ハ、祖父ノ 代ニ 1回 見タ ソウデス。'
    ]
  });
  p.who({
    k: 'tissue',
    body: 'alien',
    s: 1.22,
    name: 'ティッシュくばり',
    at: [8.9, -1.6, -0.5],
    pitch: 1.1,
    act: t => ({ ...POSE.idle(t), ru: -1.0 - Math.max(0, Math.sin(t * 1.6)) * 0.45, rf: -0.5, tx: 0.08 }),
    put: r => (tie(r, 0xd8a020), mesh(new THREE.BoxGeometry(0.09, 0.012, 0.06), 0xf4f8ff, r.handR, 0, -0.03, 0.04)),
    lines: [
      'ティッシュ、ドウゾ。……モウ 1ツ、ドウゾ。',
      '1日 2オク個 ノルマデス。今日ハ、アナタデ 1人目。',
      '宇宙ニハ 空気ガ ナイノデ、ハナヲ カムト 後ロニ 進ミマス。'
    ]
  });
  O.eig = p.who({
    k: 'eigyo',
    body: 'alien',
    s: 1.34,
    name: '営業の 宇宙人',
    at: [-0.9, -3.2, 0.1],
    pitch: 0.85,
    put: r => tie(r, 0x2a4a8a),
    lines: [
      'オ世話ニ ナッテ オリマス。',
      '名刺交換ハ、頭ノ 低イ ホウガ 勝チデス。',
      '昔ハ 星ヲ 侵略シテ イマシタ。今ハ、見積書ヲ 出シテ イマス。'
    ],
    deal: {
      l: '名刺を 交換する',
      f: () => {
        later(0.9, () => (A.end(), later(0.2, meishi)));
        return 'コレハ コレハ。……ワタクシ、コウイウ 者デス。';
      }
    }
  });
}
/* ---------- 名刺交換：どちらが 低いか ---------- */
function meishi() {
  const n = O.eig,
    at = n.at,
    X = n.g.position.x,
    Z = n.g.position.z,
    y = n.g.position.y,
    D = 1.25;
  // 深さ 0=立つ 1=ふかい おじぎ 2=土下座 3=地面に めりこむ
  const bow = k => t => {
    const a = clamp(k),
      b = clamp(k - 1);
    return {
      ...POSE.idle(t),
      px: lerp(0, 0.75, a) + b * 0.35,
      tx: lerp(0, 0.55, a) + b * 0.25,
      hx: 0.25 * a - b * 0.2,
      lu: lerp(-1.1, -1.5, a) - b * 0.7,
      ru: lerp(-1.1, -1.5, a) - b * 0.7,
      lf: lerp(-0.45, -0.1, a),
      rf: lerp(-0.45, -0.1, a),
      li: 0.35,
      ri: 0.35,
      lt: -b * 1.75,
      rt: -b * 1.75,
      ls: b * 2.5,
      rs: b * 2.5
    };
  };
  const L = [
    [0.2, 'e', 0.35, 'ドウゾ ヨロシク オ願イシマス。', 1.6],
    [2.0, 'm', 0.7, 'よ、よろしく おねがいします。', 1.5],
    [3.8, 'e', 1, 'イエイエ、コチラコソ。', 1.3],
    [5.2, 'm', 1.15, 'いえいえいえ。', 1.1],
    [6.4, 'e', 2, 'イエイエイエイエ！！', 1.3],
    [7.8, 'm', 2, 'いえいえいえいえ！！', 1.3],
    [9.2, 'e', 3, '…………。', 1.6]
  ];
  let i = 0,
    a = 0,
    b = 0,
    ka = 0,
    kb = 0;
  const card = (h, c) => {
    const m = board([['名刺', 60]], 0.11, 0.07, c, '#222', '');
    m.rotation.x = -0.9;
    m.position.set(0, -0.06, 0.06);
    h.add(m);
    return m;
  };
  let c1, c2;
  film({
    sec: 13.2,
    start() {
      n.at = [X, y, Z, 0];
      c1 = card(n.r.handR, '#fff');
      player.hold = '';
    },
    tick(t, dt, eye) {
      while (L[i] && t > L[i][0]) {
        const [, w, k, s, sec] = L[i++];
        if (w === 'e') a = k;
        else b = k;
        say(w === 'e' ? n.p : me, s, sec, k > 1.5);
        sfx(k > 2.5 ? 'stomp' : k > 1.5 ? 'land' : 'swish');
        if (k > 2.5) {
          player.shake = 0.25;
          for (let j = 0; j < 20; j++)
            spark(X + rr(-0.5, 0.5), y + 0.1, Z + 0.5, rr(-2, 2), rr(1, 4), rr(-2, 2), 0xc0b8d0, 1, 0.09, 4);
        }
      }
      ka += (a - ka) * (1 - Math.exp(-dt * 7));
      kb += (b - kb) * (1 - Math.exp(-dt * 7));
      n.act = bow(Math.min(2, ka));
      n.face = 0;
      n.g.position.y = y - clamp(ka - 2) * 0.75;
      player.pos.set(X + 0.02, y, Z + D + clamp(kb - 1) * 0.35);
      player.face = N;
      player.pose = 'act';
      player.act = bow(Math.min(2, kb));
      if (!c2 && t > 2 && 1) c2 = card(player.bones.rf, '#ffe9a0');
      const q = smooth(5.6, 7.2, t);
      eye.position.set(X + lerp(2.9, 2.5, q), y + lerp(1.35, 0.65, q), Z + D / 2 + 0.5);
      eye.lookAt(X, y + lerp(0.95, 0.42, q), Z + D / 2 + 0.1);
    },
    end() {
      c1?.removeFromParent();
      c2?.removeFromParent();
      n.at = at;
      n.act = null;
      n.g.position.y = y;
      player.pose = player.act = null;
      player.pos.set(X + 0.1, y, Z + D + 0.5);
      A.toast('まけた', '頭が 地面より 低かった', 3);
      later(1.2, () => A.fun('meishi'));
    }
  });
}
/* ---------- ベンチ ---------- */
function sitSee() {
  const [x, z, f] = SEE;
  A.mode({
    calm: true,
    map: true,
    quit: '立つ',
    label: () => '',
    act: () => A.end(),
    enter() {
      player.pos.set(P.x + x, H(x, z), z);
      player.face = f;
      player.pose = 'sit';
      cam.yaw = f + N;
      cam.pitch = -0.12;
      say(me, 'あの うずまきが、ぼくたちの 銀河。', 2.6);
    },
    exit() {
      player.pose = null;
      player.pos.set(P.x + x + Math.sin(f) * 0.9, H(x, z), z + Math.cos(f) * 0.9);
    }
  });
}
function update(dt, now) {
  O.ufo.position.y = H(20, 13.5) + 3.4 + Math.sin(now * 1.1) * 0.18;
  O.ufo.rotation.y = now * 0.3;
  player.spring = 1.35;
}
/* ================= 会社の 中 ================= */
const SIT = t => ({
  ...POSE.sit(t),
  lu: -0.62,
  ru: -0.62,
  lf: -1.02 + Math.sin(t * 13) * 0.06,
  rf: -1.02 + Math.sin(t * 11 + 1) * 0.06,
  li: 0.25,
  ri: 0.25,
  hx: 0.1
});
function office() {
  const r = ROOMS.kaisha,
    g = r.g;
  if (!g || O.off) return;
  O.off = { paper: [], t: 0 };
  const X = r.x,
    sp = k => r.d.spot[k],
    put = (L, x, y, z, ry, w, h, bg, fg, e, px = 384) => {
      const b = board(L, w, h, bg, fg, e, px);
      b.position.set(x, y, z);
      b.rotation.y = ry;
      g.add(b);
      return b;
    };
  // 窓の 外
  const t = O.tx.clone();
  t.repeat.set(0.36, 0.15);
  [-3.9, 0.3, 4.5].forEach((x, i) => {
    const w = t.clone();
    w.offset.set(0.12 + i * 0.27, 0.42);
    w.needsUpdate = true;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(3.36, 1.36),
      new THREE.MeshBasicMaterial({ map: w, color: 0xd0d0e8 })
    );
    m.position.set(x, 1.75, -5.102);
    g.add(m);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 1.4), lam(0xa0a4a8));
    b.position.set(x, 1.75, -5.09);
    g.add(b);
  });
  // 行き先の 表・もくひょう・時計
  put(
    [
      ['行き先　　　　　　　　もどり', 22],
      ['部長　　ブラックホール　直帰', 24],
      ['課長　　席　　　　　　 　−　', 24],
      ['田中星人　となりの 宇宙　3億年後', 24],
      ['日向（父）　残業　　　　 ？？', 24]
    ],
    -7.42,
    1.55,
    1.2,
    N / 2,
    2.0,
    1.05,
    '#fafcfc',
    '#223a5a',
    '#9aa4aa'
  );
  put(
    [
      ['今月の 目標', 26],
      ['定時', 76]
    ],
    7.4,
    2.35,
    -2.9,
    -N / 2,
    1.1,
    0.62,
    '#fff',
    '#b3271e',
    '#b3271e'
  );
  O.off.clock = put([['20:47', 84]], 7.4, 2.3, 0.6, -N / 2, 0.8, 0.3, '#101410', '#8affa0', '#555');
  put(
    [
      ['受付', 46],
      ['ベルを 鳴らして ください', 26]
    ],
    -1.6,
    0.62,
    3.46,
    0,
    1.2,
    0.4,
    '#f8f4e8',
    '#3a2a1a',
    ''
  );
  put(
    [
      ['つかった 湯のみは', 30],
      ['じぶんで あらう', 30],
      ['（手が 8本 ある 人も）', 22]
    ],
    7.16,
    1.45,
    3.0,
    -N / 2,
    0.62,
    0.42,
    '#fffdf2',
    '#2a2420',
    ''
  );
  // コピー機の ふた
  O.off.futa = model('o_futa', g);
  O.off.futa.position.set(-7.14, 1.085, -1.3);
  O.off.futa.rotation.y = N / 2;
  // お父さん
  const [px, pz] = sp('papa');
  O.papa = hito({
    k: 'papa',
    body: 'papa',
    name: 'お父さん',
    at: [X + px, 0, pz - 0.38, 0],
    seat: 0.5,
    act: n => (O.off.tel > 0 ? { ...SIT(n), ru: -1.1, rf: -2.25, ri: 0.5, hx: 0.25 + Math.sin(n * 5) * 0.12 } : SIT(n)),
    pitch: 0.72,
    R: 1.85,
    on: inRoomNow,
    lines: () => [
      ...(life.tabi.papa
        ? ['おう、また 来たのか。……学校は？　ああ、夏休みか。いいなあ。']
        : ['おう。……え？　なんで いるんだ。……まあ、すわれ。いす、回るぞ。']),
      'ちょっと 待っててな。この メール だけ。……この メールと、つぎの メールだけ。',
      '晩ごはん、ちゃんと 食べてるか。',
      '宇宙って いっても、やってる ことは エクセルだ。',
      '電車の 定期が、250万光年ぶん ある。……6か月で 3割引きだ。',
      '課長は いい 人だよ。目が 合うと、体が うくけど。',
      '8月の おわりには、帰るよ。……たぶん。……できれば。',
      '家の セミ、もう 鳴いてるか。……ここは、しずかで いけない。'
    ],
    deal: {
      l: () => (life.tabi.tetu ? '外の 空気、すいに いこう' : 'いっしょに 帰ろう'),
      f: () => {
        if (!life.tabi.tetu) {
          say(me, 'いっしょに 帰ろう。', 1.2);
          return 'うん。……あと これだけ やったらな。手つだって くれるか。そこの 席、あいてるぞ。';
        }
        later(1.5, () => (A.end(), later(0.2, soto)));
        return 'おまえの おかげで、1件 へったしな。……よし、5分だけ。';
      }
    }
  });
  const al = (k, name, at, o) =>
    hito({ k: 'ks_' + k, body: 'alien', s: 1.24, name, at: [X + at[0], 0, at[1], at[2]], on: inRoomNow, ...o });
  const [kx, kz] = sp('kacho');
  al('kacho', '課長', [kx + 0.1, kz, -N / 2], {
    seat: 0.4,
    s: 1.34,
    act: t => ({ ...SIT(t), lf: -1.7, rf: -1.7, li: 0.7, ri: 0.7, lu: -0.5, ru: -0.5 }),
    pitch: 0.5,
    R: 1.9,
    put: r => tie(r, 0x8a1f1f),
    lines: [
      'オ父サンニハ、イツモ 助ケラレテ イマス。……本当ニ。',
      '地球侵略ノ 企画書、書キ直シデス。予算ガ 出マセン。',
      'ワタシモ 帰リタイ。部長ガ 帰ラナイ。部長ハ ブラックホール。',
      '「定時」トイウ 星ガ アル ソウデス。マダ、ダレモ 着イテ イマセン。'
    ]
  });
  al('a', '経理の 宇宙人', [-0.7, 0.86, N], {
    seat: 0.42,
    act: SIT,
    pitch: 1.25,
    put: r => tie(r, 0x2a7a4a),
    lines: [
      '領収書ニ「上様」ト 書クト、本当ニ 上カラ 来マス。',
      '1円 合イマセン。……昨年度カラ。',
      'オ父サンノ 交通費、桁ガ 多クテ 入力 デキマセン。'
    ]
  });
  al('b', '新人の 宇宙人', [-0.7, -1.5, 0], {
    seat: 0.4,
    s: 1.16,
    act: t => ({ ...SIT(t), hx: 0.45 + Math.max(0, Math.sin(t * 0.8)) * 0.35, tx: 0.2 }),
    pitch: 1.5,
    put: r => tie(r, 0xd87a20),
    lines: ['……ハッ。ネテマセン。', '先輩（お父さん）ガ、オニギリヲ クレマシタ。', '大学デハ 侵略学部 デシタ。']
  });
  al('c', 'コピー機の まえの 宇宙人', [-5.5, -2.2, -1.0], {
    pitch: 0.95,
    put: r => tie(r, 0x6a3a8a),
    lines: [
      '紙ヅマリ デス。宇宙デ イチバン 強イ 敵デス。',
      'UFOハ 直セマス。コレハ 直セマセン。',
      'ヨコヲ 1回 タタクト 直ル、ト オ父サンガ。'
    ]
  });
  al('d', '給湯室の 宇宙人', [5.5, 2.5, 1.3], {
    s: 1.28,
    pitch: 1.35,
    put: r => (
      tie(r, 0xc83a6a),
      mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10), 0x5a8a6a, r.handR, 0, -0.03, 0.04)
    ),
    act: t => ({ ...POSE.idle(t), ru: -0.7, rf: -1.5 - Math.max(0, Math.sin(t * 0.6)) ** 6 * 0.5, ri: 0.4 }),
    lines: [
      'ココダケノ 話、部長ハ 吸イコミスギデ 健康診断ニ ヒッカカッタ ソウヨ。',
      'オ父サン、写真 持チ歩イテルノヨ。アナタノ。……コナイダ 20回 見セラレタワ。',
      'オ茶ッ葉、地球ノガ イチバンネ。'
    ]
  });
  // できること
  const S = (k, rad, label, go, o = {}) => {
    const q = inRoom('kaisha', k);
    A.spot({
      x: q.x,
      z: q.z,
      k: 'kaisha',
      hide: 1,
      ok: p => inRoomNow() && Math.hypot(p.x - q.x, p.z - q.z) < rad && (!o.ok || o.ok()),
      label,
      go
    });
  };
  S('copy', 1.2, 'コピー機を たたく', copy);
  S('uke', 1.1, 'ベルを 鳴らす', () => {
    sfx('bell');
    say(O.papa.p, 'はーい、少々 お待ちくださ……おまえか。', 2.2);
  });
  S('time', 1.0, 'タイムカードを 押す', () => {
    sfx('stamp');
    A.toast(
      'ガチャン',
      pick([
        '出勤 20:47。……ちこく 11時間47分。',
        '「小学生」の らんが なかった。',
        'お父さんの カード、退勤の らんが まっ白だ。'
      ]),
      3.2
    );
  });
  S('yu', 1.2, 'お茶を いれる', () => {
    sfx('pump');
    later(0.8, () => sfx('can'));
    if (O.cha) return A.toast('お茶', 'もう もって いる。お父さんに わたそう。', 2.6);
    O.cha = 1;
    A.toast('お茶を いれた', 'お父さんの ところへ もって いこう', 3);
  });
  S(
    'papa',
    2.3,
    'お茶を わたす',
    () => {
      O.cha = 0;
      sfx('pop');
      say(
        O.papa.p,
        pick([
          'お、気が きくな。……お母さんの 味だ。お湯だけど。',
          'ありがとう。……しみるなあ。',
          '……うまい。よし、あと 3件 いける。'
        ]),
        2.8
      );
      if (!life.tabi.cha) {
        life.tabi.cha = 1;
        earn(1000);
        saveLife();
        later(3, () => {
          say(O.papa.p, 'これで アイスでも 買え。……お母さんには ないしょな。', 2.8);
          A.toast('おこづかい 1,000円', '', 2.6);
          sfx('coin');
        });
      }
    },
    { ok: () => O.cha }
  );
  const q = inRoom('kaisha', 'men');
  A.spot(A.gameSpot('zangyo', q.x, q.z, 1.1, 'kaisha'));
}
const inRoomNow = () => room.key === 'kaisha';
// コピー機：たたくと、紙が とまらない
function copy() {
  const o = O.off;
  sfx('knock');
  player.shake = 0.08;
  if (o.t > 0) return;
  o.t = 5.5;
  if (!o.fly) {
    o.fly = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.21, 0.3), lam(0xfafaf6, { side: THREE.DoubleSide }), 70);
    o.fly.frustumCulled = false;
    ROOMS.kaisha.g.add(o.fly);
  }
  o.fly.visible = true;
  o.paper = [];
  later(0.5, () => say({ pos: { x: ROOMS.kaisha.x - 5.5, y: 0, z: -2.2 }, tall: 1.9, pitch: 0.95 }, 'ア。', 1));
  later(3.4, () => say(O.papa.p, 'あー……。それ、うら紙に するから 集めといて。', 2.6));
}
const M4 = new THREE.Matrix4(),
  Q4 = new THREE.Quaternion(),
  E4 = new THREE.Euler(),
  V4 = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1);
function inside(dt, now) {
  const o = O.off;
  player.spring = 1;
  if (!o) return;
  if (!life.tabi.papa && O.papa.p && !(O.papa.p.stay > 0)) O.papa.p.li = 0;
  // はじめて 会った とき
  if (O.papa.p?.stay > 10 && !life.tabi.papa) {
    life.tabi.papa = 1;
    saveLife();
    later(2.2, () => A.fun('papa'));
  }
  if (o.t > 0) {
    o.t -= dt;
    o.futa.rotation.z = Math.abs(Math.sin(now * 21)) * 0.12;
    if (o.t > 1.2 && o.paper.length < 70 && Math.random() < dt * 22) {
      sfx('page');
      o.paper.push([-6.4, 0.86, -1.3, rr(1.2, 3.6), rr(1.2, 3.2), rr(-1.6, 1.6), rr(0, 6), rr(-5, 5), rr(-5, 5)]);
    }
  } else o.futa.rotation.z = 0;
  if (!o.fly?.visible) return;
  let mv = o.t > 0;
  o.paper.forEach((q, i) => {
    if (q[1] > 0.012) {
      mv = true;
      q[4] -= dt * 3.2;
      q[3] *= 1 - dt * 0.9;
      q[5] *= 1 - dt * 0.9;
      q[4] = Math.max(-0.9, q[4]);
      q[0] = clamp(q[0] + (q[3] + Math.sin(now * 3 + i) * 0.5) * dt, -7.2, 7);
      q[1] = Math.min(2.6, Math.max(0.01 + (i % 9) * 0.002, q[1] + q[4] * dt));
      q[2] = clamp(q[2] + (q[5] + Math.cos(now * 2.6 + i) * 0.5) * dt, -4.9, 4.9);
      q[6] += q[7] * dt * 0.5;
      E4.set(-N / 2 + Math.sin(now * 2 + i) * 0.9 * clamp(q[1] * 2), q[6], 0, 'YXZ');
    } else E4.set(-N / 2, q[6], 0, 'YXZ');
    o.fly.setMatrixAt(i, M4.compose(V4.set(q[0], q[1], q[2]), Q4.setFromEuler(E4), ONE));
  });
  o.fly.count = o.paper.length;
  if (mv) o.fly.instanceMatrix.needsUpdate = true;
}
/* ---------- 外の 空気 ---------- */
function soto() {
  const [x, z, f] = SEE,
    y = H(x, z),
    s = Math.sin(f),
    c = Math.cos(f),
    // ベンチの 横（+=ぼくから 見て 左）
    W = (u, v, h) => [P.x + x + c * u + s * v, y + h, z - s * u + c * v];
  let r = null,
    can = null,
    i = 0,
    tel = 0,
    look = 0,
    lp = 0;
  const dad = { pos: new THREE.Vector3(...W(-0.45, 0, 0)), tall: 1.55, pitch: 0.72 };
  const L = [
    [0.6, 0, () => say(dad, '空気、ないけどな。', 1.7), 'back'],
    [2.9, 0, () => (sfx('can'), say(dad, 'ほら。ジュース。', 1.5)), 'two'],
    [5.0, 0, () => say(me, '地球、どれ？', 1.5), 'two'],
    [7.0, 1, () => say(dad, 'あの うずまきの、はしっこの ほう。', 2.5), 'back'],
    [10.2, 0, () => say(me, '……見えないよ。', 1.7), 'me'],
    [12.4, 0, () => say(dad, 'うん。見えない。', 1.7), 'dad'],
    [14.8, 0, () => say(dad, 'でも、毎日 見てる。', 2.6), 'dad'],
    [18.2, 0, () => {}, 'back'],
    [21.0, 2, () => (sfx('denwa'), (tel = 1)), 'two'],
    [22.6, 2, () => say(dad, 'はい！　お世話に なっております！　はい！', 2.2, true), 'dad'],
    [25.0, 2, () => say(dad, 'いえ！　こちらこそ！　はい！　すぐ もどります！', 2.4, true), 'two'],
    [27.6, 2, () => say(me, '……電話なのに、おじぎ してる。', 2.2), 'me']
  ];
  const V = {
    back: [0.1, -4.6, 1.5, 0, 6, 2.75, 50],
    two: [0.5, 3.0, 1.25, 0, 0, 0.95, 42],
    me: [1.05, 1.5, 1.15, 0.5, 0, 1.0, 42],
    dad: [-1.0, 1.55, 1.2, -0.45, 0, 1.12, 42]
  };
  let C = V.back;
  A.fade(() => {
    setRoom('ginga');
    film({
      sec: 30.2,
      start() {
        r = new Rig('papa');
        O.scene.add(r.root);
        can = [new THREE.Group(), new THREE.Group()];
        for (const [j, h] of [r.handR, player.bones.rf].entries()) {
          if (!h) continue;
          mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 12), j ? 0xe87a28 : 0x3a5a3a, can[j], 0, -0.03, 0.05);
          h.add(can[j]);
          can[j].visible = false;
        }
        player.pos.set(...W(0.45, 0, 0));
      },
      tick(t, dt, eye) {
        while (L[i] && t > L[i][0]) {
          look = L[i][1];
          L[i][2]();
          C = V[L[i][3]];
          i++;
          for (const q of can) q.visible ||= i > 1;
        }
        player.pos.set(...W(0.45, 0, 0));
        player.face = f;
        player.pose = 'act';
        player.act = k => ({
          ...POSE.sit(k),
          ru: -0.6,
          rf: -1.1,
          ri: 0.3,
          hx: C === V.back ? -0.3 : t > 27 ? 0 : -0.15,
          hy: (t > 9.8 && t < 12) || t > 27 ? -0.7 : 0
        });
        player.seat = 0.43;
        r.root.position.set(...W(-0.45, 0, 0));
        r.root.rotation.y = f;
        lp += dt;
        const B = Math.max(0, Math.sin(lp * 5.4));
        r.set(
          look === 1
            ? { ...POSE.sit(t), lu: -1.75, lf: -0.12, lo: 0.1, ru: -0.6, rf: -1.0, hx: -0.28 }
            : look === 2
              ? {
                  ...POSE.sit(t),
                  lu: -0.95,
                  lf: -2.35,
                  li: 0.35,
                  ru: -0.5,
                  rf: -0.9,
                  tx: 0.1 + B * 0.5,
                  hx: 0.1 + B * 0.35
                }
              : { ...POSE.sit(t), ru: -0.6, rf: -1.1, ri: 0.3, hx: -0.16, hy: t > 11 && t < 12.6 ? 0.5 : 0 },
          7,
          dt
        );
        r.apply(0.5);
        const e = W(C[0], C[1], C[2]),
          l = W(C[3], C[4], C[5]);
        eye.position.set(...e);
        if (C === V.back) eye.position.y += Math.sin(t * 0.3) * 0.03;
        eye.fov = C[6];
        eye.lookAt(...l);
      },
      end() {
        r?.root.removeFromParent();
        for (const q of can || []) q.removeFromParent();
        player.pose = player.act = player.seat = null;
        player.pos.set(...W(0.3, 0.9, 0));
        cam.yaw = f + N;
        life.tabi.kuuki = (life.tabi.kuuki || 0) + 1;
        saveLife();
        later(0.5, () => A.fun('tikyu'));
        if (life.tabi.kuuki === 1) later(4.2, () => A.toast('お父さんは、会社に もどった', 'きょうも 残業', 3.2));
      }
    });
  });
}

/* ================= 残業の てつだい：はんこの おじぎ ================= */
// [書類の 名まえ, 出す 相手, おじぎの 角度]
const DOC = [
    ['会議の ための 会議の 件', '課長', 20],
    ['コピー用紙 1兆枚の 件', '部長', 40],
    ['お歳暮（ブラックホール様）', '部長', 40],
    ['出張旅費（250万光年）', '課長', 20],
    ['流れ星の 落としもの 届', '課長', 20],
    ['社長の 誕生日会の 件', '社長', 65],
    ['有給休暇の 申請（却下ずみ）', '部長', 40],
    ['銀河系の かたづけ 当番', '社長', 65],
    ['地球侵略の 申請書', '会長', 90],
    ['残業を へらす 会議（深夜）', '社長', 65],
    ['重力の 使いすぎに ついて', '部長', 40],
    ['地球侵略の 申請書（再提出）', '会長', 90]
  ],
  PW = 2.1,
  PH = 2.9;
function sheet([name, to, deg]) {
  const c = document.createElement('canvas');
  c.width = 420;
  c.height = 580;
  const g = c.getContext('2d'),
    F = s => (g.font = `bold ${s}px "Zen Kaku Gothic New", sans-serif`);
  g.fillStyle = '#fbfaf4';
  g.fillRect(0, 0, 420, 580);
  g.fillStyle = '#23283a';
  g.textAlign = 'center';
  F(30);
  g.fillText(name, 210, 62, 384);
  F(21);
  g.textAlign = 'left';
  g.fillText(`${to} 様`, 30, 112);
  g.fillStyle = '#aab0ba';
  for (let i = 0; i < 9; i++) g.fillRect(30, 142 + i * 22, i % 4 === 3 ? 190 : 330 + ((i * 37) % 30), 6);
  // はんこの らん。左が えらい 人
  g.strokeStyle = '#23283a';
  g.lineWidth = 3;
  g.textAlign = 'center';
  for (let i = 0; i < 2; i++) {
    const x = 60 + i * 150;
    g.strokeRect(x, 350, 150, 40);
    g.strokeRect(x, 390, 150, 150);
    g.fillStyle = '#23283a';
    F(24);
    g.fillText(i ? '担当' : to, x + 75, 379);
  }
  // えらい 人の はんこは まっすぐ
  seal(g, 135, 465, 0, to.slice(0, 1), 1);
  // めやす
  g.save();
  g.translate(285, 465);
  g.rotate((-deg * N) / 180);
  g.strokeStyle = 'rgba(208,40,24,.38)';
  g.lineWidth = 4;
  g.setLineDash([9, 8]);
  g.beginPath();
  g.arc(0, 0, 56, 0, 7);
  g.moveTo(0, -4);
  g.lineTo(0, -56);
  g.stroke();
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return { c, g, t };
}
function seal(g, x, y, a, s, k = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.strokeStyle = g.fillStyle = `rgba(206,38,24,${0.9 * k})`;
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 52, 0, 7);
  g.stroke();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${s.length > 1 ? 44 : 62}px "Yuji Boku", "Zen Kaku Gothic New", serif`;
  [...s].forEach((q, i) => g.fillText(q, 0, s.length > 1 ? -22 + i * 44 : 3));
  g.restore();
}
const NICE = ['りっぱな おじぎ！', 'ぴったり！', '出世する！', 'うつくしい！'];
game('ginga', 'zangyo', '残業の てつだい', 'はんこが「おじぎ」する 角度で おす', [400, 290, 170], {
  sec: 40,
  unit: '点',
  btn: g => (g.down ? '' : 'おす'),
  setup(g) {
    const X = ROOMS.kaisha.x + 34,
      Z = 0;
    g.X = X;
    g.put(X - 14, Z, 0);
    player.hide = true;
    g.box(9, 0.2, 7, 0xb8bab8, X, -0.1, Z);
    g.hk = g.model('o_hanko', X, 1, Z, 0, 0.62);
    // おすと こう なる、の 見本
    {
      const c = document.createElement('canvas');
      c.width = c.height = 120;
      seal(c.getContext('2d'), 60, 60, 0, 'ぼく');
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      g.pre = g.obj(
        new THREE.Mesh(
          new THREE.PlaneGeometry(0.6, 0.6).rotateX(-N / 2),
          new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, depthWrite: false })
        ),
        X,
        0.06,
        Z
      );
    }
    g.sh = g.disc(0.34, 0x202028, X, 0.03, Z);
    g.sh.material = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.25, depthWrite: false });
    g.pad = g.box(0.8, 0.14, 0.8, 0xb02418, X + 1.9, 0.07, Z + 0.7);
    g.box(0.95, 0.1, 0.95, 0x2a2a30, X + 1.9, 0.05, Z + 0.7);
    // ぼくが とおした 書類の 山
    g.pile = g.box(PW * 0.72, 0.02, PH * 0.72, 0xf4f2ea, X - 2.7, 0.02, Z - 0.3);
    g.k = 0;
    g.n = 0;
    g.list = DOC.map((d, i) => ({ d, i })).sort((a, b) => (a.i > 2 && b.i > 2 ? Math.random() - 0.5 : a.i - b.i));
    g.pages = [];
    g.look(X - 0.2, 3.55, Z + 2.55, X - 0.2, 0, Z + 0.15, 46);
    g.def.next(g);
  },
  next(g) {
    const { d } = g.list[g.k++ % g.list.length],
      s = sheet(d),
      m = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH).rotateX(-N / 2), lam(0xffffff, { map: s.t }));
    m.receiveShadow = true;
    g.obj(m, g.X + 5, 0.03, 0);
    g.cur = { m, s, d, t: 0, out: 0 };
    g.pages.push(g.cur);
    g.down = 0;
    g.ph = rr(0, 6);
    g.w = Math.min(4.6, 1.9 + g.n * 0.16) * (Math.random() < 0.5 ? -1 : 1);
  },
  // はんこの 角度（度）。左に 100° 〜 右に 25°
  deg: g => 38 + 64 * Math.sin(g.ph),
  act(g) {
    const c = g.cur;
    if (g.down || c.t < 0.35) return;
    g.down = 0.001;
    const a = g.def.deg(g),
      e = a - c.d[2],
      q = Math.abs(e);
    g.a0 = a;
    g.after(0.09, () => {
      sfx('stamp');
      player.shake = 0.1;
      seal(c.s.g, 285, 465, (-a * N) / 180, 'ぼく', q < 14 ? 1 : 0.8);
      c.s.t.needsUpdate = true;
      const inv = c.d[0].startsWith('地球侵略');
      if (q < 6) g.add(q < 2.5 ? 30 : 24, inv ? '……とおして いいの？' : pick(NICE), 'ok');
      else if (q < 14) g.add(12, 'まあまあ', 'ok');
      else
        g.add(
          0,
          a < -4
            ? 'そっぽを むいた！'
            : e > 0
              ? a > 84
                ? 'ねてる！'
                : 'おじぎ しすぎ！'
              : a < 9
                ? 'えらそう！'
                : '頭が 高い！',
          'ng'
        );
      g.n++;
    });
    g.after(0.62, () => {
      c.out = 0.001;
      sfx('page');
      g.def.next(g);
    });
  },
  update(g, dt) {
    const X = g.X;
    for (const c of g.pages) {
      c.t += dt;
      if (c.out) {
        c.out += dt;
        const k = smooth(0, 0.42, c.out);
        c.m.position.set(X - 2.7 * k, 0.04 + Math.sin(k * N) * 0.7 + g.n * 0.012 * k, -0.3 * k);
        c.m.rotation.y = k * 0.2 * Math.sin(c.d[0].length);
        c.m.scale.setScalar(1 - 0.28 * k);
      } else c.m.position.x = X + 5 * (1 - smooth(0, 0.34, c.t));
    }
    while (g.pages.length > 14) g.pages.shift().m.visible = false;
    if (g.down) g.down += dt;
    else g.ph += g.w * dt;
    const a = ((g.down ? g.a0 : g.def.deg(g)) * N) / 180,
      hx = X + (285 / 420 - 0.5) * PW,
      hz = (465 / 580 - 0.5) * PH,
      d = g.down,
      y = !d
        ? 0.95 + Math.sin(g.t * 3) * 0.02
        : d < 0.09
          ? lerp(0.95, 0.04, d / 0.09)
          : d < 0.2
            ? 0.04
            : lerp(0.04, 1.15, smooth(0.2, 0.5, d));
    // はんこは 右上で まち、おす ときだけ 下りて くる
    const u = !d ? 1 : d < 0.09 ? 1 - d / 0.09 : d < 0.2 ? 0 : smooth(0.2, 0.5, d);
    g.hk.position.set(hx + 0.55 * u, y, hz - 0.5 * u);
    g.hk.rotation.set(0, a + N, 0);
    g.sh.position.set(hx + 0.55 * u, 0.05, hz - 0.5 * u);
    g.pre.visible = !d && g.cur.t > 0.3;
    g.pre.position.set(hx, 0.06, hz);
    g.pre.rotation.y = a;
  },
  done(g) {
    life.tabi.zangyo = Math.max(life.tabi.zangyo || 0, g.n);
    if (g.score >= 170) life.tabi.tetu = 1;
    saveLife();
  },
  after(g, m) {
    if (m) later(0.6, () => A.toast('お父さんの 仕事が 1件 へった', 'お父さんに 声を かけて みよう', 3.4));
  },
  clean() {
    player.hide = false;
  }
});
