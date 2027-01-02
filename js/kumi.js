// 町はずれの「日向組」。表むきは 金物屋。中で、組長から 武器を 買える
import * as THREE from './three.js';
import { model, hasModel } from './assets.js';
import { addBox, addCircle, surfaceAt } from './physics.js';
import { PLACE } from './terrain.js';
import { ROOMS, room, addRoom, inRoom } from './rooms.js';
import { player, cam } from './player.js';
import { life, earn, saveLife } from './store.js';
import { later } from './timer.js';
import { sfx, jingle } from './audio.js';
import { spark } from './fx.js';
import { alert } from './villagers.js';
import { board, mesh } from './parts.js';
import { hito, wear } from './hito.js';
import { BUKI, ORDER, equip, owns, arm } from './buki.js';

const { kumi: KU } = PLACE,
  rr = (a, b) => a + Math.random() * (b - a),
  yen = n => n.toLocaleString() + '円';
export const KUMI_AT = [KU.x + 12.5, KU.z];
// 建物の 中の 座標 → 町の 座標（門が 東むき）
const W = (x, z) => [KU.x + z, KU.z - x];
let scene,
  A,
  O = null,
  R = null,
  y0 = 0;

/* ---------- 外 ---------- */
function build() {
  O = {};
  y0 = surfaceAt(KU.x + 8, KU.z + 6, 90).y;
  const g = model('kumi', scene);
  g.position.set(KU.x, y0, KU.z);
  g.rotation.y = Math.PI / 2;
  O.g = g;
  // へい
  const B = (x, z, w, d, h) => addBox(KU.x + z, KU.z - x, d, w, h);
  for (const s of [-1, 1]) {
    B(s * 7.32, 10.4, 10.2, 0.6, 2.4);
    B(s * 12.4, 0, 0.6, 20.8, 2.4);
    B(s * 1.9, 9.7, 0.5, 1.7, 3);
  }
  B(0, -10.4, 24.8, 0.6, 2.4);
  B(0, -2.2, 15.9, 8, 6);
  for (const s of [-1, 1]) {
    B(s * 1.6, 3.5, 0.24, 0.24, 3);
    addCircle(...W(s * 3.2, 6.6), 0.55, 2.2);
  }
  B(7.4, 3.9, 1.5, 1.5, 1.4);
  for (const [x, z] of [
    [-8.6, 6.2],
    [8.8, 5.6],
    [-9.6, -2.5]
  ])
    addCircle(...W(x, z), 0.35, 3);
  // かんばん
  const k = board(
    [
      ['日向組', 46],
      ['金物・工具・ねじ 1本から', 15]
    ],
    2.5,
    0.6,
    '#8a633c',
    '#140c08',
    ''
  );
  k.position.set(0, 2.96, 10.62);
  g.add(k);
  const q = board(
    [
      ['セールス おことわり', 34],
      ['回覧板は ポストへ', 30]
    ],
    0.9,
    0.5
  );
  q.position.set(-3.1, 1.35, 10.72);
  g.add(q);
  // 裏庭に ころがして ある 電柱
  const d = model('w_denchu', g);
  d.rotation.set(Math.PI / 2, 0, 0.3, 'YXZ');
  d.rotation.set(0, 0, Math.PI / 2);
  d.position.set(4.2, 0.3, -8.4);
  // 番犬
  const inu = (O.inu = model('y_inu', g));
  inu.position.set(6.3, 0.05, 6.3);
  inu.rotation.y = -0.5;
  inu.scale.setScalar(1.15);
  hito({
    k: 'kumi_mon',
    body: 'sita',
    name: '見張りの 若い衆',
    at: [...at(-3.1, 8.2), Math.PI / 2 - 0.25],
    act: t => ({ lu: -0.35, lf: -2.1, li: 0.5, ru: -0.35, rf: -2.1, ri: 0.5, hx: Math.sin(t * 0.7) * 0.06 }),
    pitch: 0.95,
    lines: [
      'おう、ぼうず。……こんにちは。あいさつは 大事って、兄貴が。',
      '見張りだ。きのうは 回覧板が 来た。きょうは まだ なにも 来ねえ。',
      'この 犬は マメだ。組で いちばん 強い。おれは 5番目。',
      '武器が ほしいなら、中の 組長に 聞きな。くつは ぬげよ。',
      '夏祭りの やきそばは、おれたちが やってる。ことしは キャベツ 多めだ。',
      'うちは ことし、町内の 草むしりで 1位だった。'
    ],
    on: () => room.key === null && !alert.on
  });
}
const at = (x, z) => {
  const [a, b] = W(x, z);
  return [a, y0 + 0.03, b];
};

/* ---------- 中 ---------- */
const RACK = ['bokuto', 'harisen', 'kugibat', 'kusari', 'katana', 'kanabo', 'chain', 'denchu', 'tekkyu', 'ryuken'];
function inside() {
  const r = ROOMS.kumi,
    g = r.g;
  R = { rack: [] };
  const gaku = board([['整理整頓', 92]], 1.9, 0.62, '#f6efdc', '#1a1410', '#3a2418');
  gaku.position.set(0, 3.16, -4.62);
  g.add(gaku);
  const fuda = (k, n) =>
    board(
      [
        [BUKI[k].n, 34],
        [n, 38]
      ],
      1.16,
      0.34,
      '#fff8e0',
      '#2a1a10',
      '#8a1f1f'
    );
  RACK.forEach((k, i) => {
    const s = i < 5 ? 1 : -1,
      z = 3.5 - (i % 5) * 1.5,
      m = model(BUKI[k].m),
      b = new THREE.Box3().setFromObject(m),
      h = Math.min(1, 1.62 / (b.max.y - b.min.y)),
      q = new THREE.Group();
    m.position.y = -(b.max.y + b.min.y) / 2;
    q.add(m);
    q.scale.setScalar(h);
    q.position.set(s * 6.28, 1.93, z);
    q.rotation.y = -s * (Math.PI / 2);
    q.rotation.order = 'YXZ';
    q.rotation.z = k === 'katana' || k === 'bokuto' ? 0.25 : 0;
    g.add(q);
    const f = fuda(k, yen(BUKI[k].yen));
    f.position.set(s * 6.36, 0.83, z);
    f.rotation.y = -s * (Math.PI / 2);
    g.add(f);
    R.rack.push({ k, q, f, z, s, sold: false });
  });
  const X = r.x;
  hito({
    k: 'kumicho',
    body: 'kumicho',
    name: '組長',
    at: [X, 0.02, -3.62, 0],
    seat: 0.6,
    pose: 'sit',
    act: t => {
      // いちごパフェを ひとくち
      const k = Math.max(0, Math.sin(t * 0.7)) ** 3;
      return {
        ...SIT(t),
        ru: -0.55 - k * 0.5,
        rf: -1.15 - k * 0.95,
        ri: 0.3,
        lu: -0.55,
        lf: -1.1,
        li: 0.25,
        hx: k * 0.12
      };
    },
    pitch: 0.55,
    R: 1.9,
    deal: {
      l: '武器を 見せて',
      f: () => {
        later(0.9, () => {
          if (!A.mode()?.talk) return;
          A.end();
          shop();
        });
        return 'おう。……さわる ときは、声を かけろ。';
      }
    },
    lines: [
      '日向組の 組長だ。表むきは 金物屋。……裏も、だいたい 金物屋だ。',
      '子どもに 売る 物じゃねえ。だが、空から 来る やつらが 相手なら 話は べつだ。',
      '人には むけるな。むけて いいのは、襲来の ときだけ。やくそくだ。',
      'この パフェか。……だれにも 言うな。',
      'おめえの おふくろさんには、昔から 世話に なってる。……なぜか 頭が 上がらねえ。',
      '電柱か。電力会社には、ちゃんと 領収書を もらってある。',
      'おれたちも 襲来は こまる。シマが ふまれる。文字どおりな。'
    ],
    put: r0 => wear(r0, 'y_shades', 0.03, 0.118)
  });
  hito({
    k: 'waka',
    body: 'waka',
    name: '若頭',
    at: [X + 2.5, 0, -3.1, -0.35],
    act: t => ({
      lu: -0.1,
      ru: -0.1,
      lf: -0.95,
      rf: -0.95,
      li: 0.75,
      ri: 0.75,
      tx: 0.03,
      hx: Math.sin(t * 0.5) * 0.03
    }),
    pitch: 0.75,
    lines: [
      'いらっしゃいませ。……失礼。ご用件を うかがいます。',
      '当店は ポイントカードを やって おりません。よく 聞かれます。',
      '本日 おすすめは 特大ハリセンです。だれも けがを しません。だれも。',
      '組長は 甘い物を ひかえて います。わたしは、見て いない ことに なって います。',
      '返品は 1週間 以内に おねがいします。鉄球は 着ばらいで。'
    ],
    put: r0 => wear(r0, 'y_shades', 0.03, 0.112)
  });
  hito({
    k: 'kumi_soji',
    body: 'sita',
    name: '掃除当番',
    at: [X - 1.9, 0, 3.0, 2.2],
    tint: [0.8, 1.15, 0.85],
    act: t => ({
      lu: -0.9 + Math.sin(t * 2.4) * 0.12,
      ru: -0.7 - Math.sin(t * 2.4) * 0.12,
      lf: -0.8,
      rf: -0.9,
      li: 0.5,
      ri: 0.5,
      tx: 0.22,
      ty: Math.sin(t * 2.4) * 0.2
    }),
    put(r0) {
      const g = new THREE.Group();
      mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.2, 6), 0xb08a50, g, 0, -0.35, 0);
      mesh(new THREE.CylinderGeometry(0.03, 0.13, 0.36, 8), 0x8a6a3a, g, 0, -1.1, 0);
      g.rotation.x = 0.35;
      r0.handR.add(g);
    },
    pitch: 1.05,
    lines: [
      'あっ、そこ、いま ふいた とこっす！　……どうぞ、とおって ください。',
      '入って 3年、ずっと 掃除っす。おかげで 家でも やるように なったっす。',
      '兄貴たち、顔は こわいけど、盆おどりの 練習は いちばん まじめっす。',
      '金棒は、鬼の 人が 売りに 来たっす。2月が きつかったらしいっす。'
    ]
  });
}
const SIT = t => ({
  lt: -1.45,
  rt: -1.45,
  ls: 1.45,
  rs: 1.45,
  la: 0,
  ra: 0,
  tx: 0.05 + Math.sin(t * 1.3) * 0.012,
  lo: 0.1,
  ro: 0.1
});

/* ---------- 買う ---------- */
export function shop() {
  A.menu(
    '日向組の 武器',
    '',
    ORDER.filter(k => k !== 'bat').map(k => {
      const d = BUKI[k],
        own = owns(k);
      return [
        d.n,
        own ? (arm() === d ? '手に もっている' : 'もちかえる') : yen(d.yen),
        own ? arm() !== d : life.yen >= d.yen,
        () => (own ? (equip(k), sfx('ok')) : buy(k)),
        d.d
      ];
    })
  );
}
function buy(k) {
  const d = BUKI[k];
  if (owns(k) || life.yen < d.yen) return;
  earn(-d.yen);
  life.buki.have.push(k);
  equip(k);
  saveLife();
  sfx('yen');
  A.fun('buki');
  if (k === 'ryuken' || ORDER.slice(1).every(owns)) A.fun('ikatsui');
  A.mode(mise(k));
}
// 買った 武器を かまえて 見せる
function mise(k) {
  let t = 0;
  const keep = [cam.yaw, cam.pitch];
  return {
    film: false,
    calm: true,
    label: () => '',
    enter() {
      player.hold = 'wep';
      player.pose = 'cheer';
      player.face = 0;
      cam.yaw = 0.35;
      cam.pitch = 0.16;
      jingle();
      A.toast(BUKI[k].n, 'もちもので もちかえられる', 3.6);
    },
    act() {
      if (t > 0.8) A.end();
    },
    update(dt) {
      t += dt;
      player.auto = 0;
      if (t < 1.4)
        for (let i = 0; i < 2; i++)
          spark(
            player.pos.x + rr(-0.8, 0.8),
            player.pos.y + rr(1, 2.6),
            player.pos.z + rr(-0.6, 0.6),
            rr(-1, 1),
            rr(0, 2),
            rr(-1, 1),
            i ? 0xffe080 : BUKI[k].c,
            0.6,
            0.16,
            2
          );
      if (t > 2.6) A.end();
    },
    exit() {
      player.hold = '';
      player.pose = null;
      [cam.yaw, cam.pitch] = keep;
    }
  };
}
const near = (s, r) => p => {
  if (room.key !== 'kumi') return false;
  const q = inRoom('kumi', s);
  return Math.hypot(p.x - q.x, p.z - q.z) < r;
};
export const kumiSpots = () => [
  { x: 0, z: 0, k: 'kumi', hide: 1, ok: near('desk', 0.9), label: '武器を 見る', go: shop },
  ...RACK.map((k, i) => ({
    x: 0,
    z: 0,
    k: 'kumi',
    hide: 1,
    ok: near('r' + i, 0.75),
    label: () =>
      owns(k)
        ? arm() === BUKI[k]
          ? '手に もっている'
          : `${BUKI[k].n}に もちかえる`
        : `${BUKI[k].n}（${yen(BUKI[k].yen)}）`,
    go() {
      if (owns(k)) {
        equip(k);
        sfx('ok');
      } else if (life.yen < BUKI[k].yen) {
        sfx('miss');
        A.toast('おこづかいが たりない', '', 2);
      } else A.menu(BUKI[k].n, BUKI[k].d, [['買う', yen(BUKI[k].yen), true, () => buy(k)]]);
    }
  })),
  {
    x: 0,
    z: 0,
    k: 'kumi',
    hide: 1,
    ok: near('kinko', 0.8),
    label: '金庫を のぞく',
    go: () => A.toast('金庫の 中', 'スタンプカードと、非常用の プリン', 3)
  }
];
export function initKumi(s, api) {
  scene = s;
  A = api;
}
let clock = 0,
  seen = false;
export function updateKumi(dt) {
  if (!scene) return;
  if (!O) {
    if (hasModel('kumi') && hasModel('w_tama')) build();
    else return;
  }
  if (!ROOMS.kumi.g) addRoom(scene, 'kumi');
  if (!R && ROOMS.kumi.g) inside();
  clock += dt;
  const p = player.pos,
    d = Math.hypot(p.x - KU.x, p.z - KU.z);
  O.g.visible = p.x < 900;
  if (d < 40 && p.x < 900) {
    // 番犬：近づくと、ふるえながら ほえる
    const i = O.inu,
      w = i.getWorldPosition(new THREE.Vector3()),
      e = Math.hypot(w.x - p.x, w.z - p.z),
      bark = e < 7 && Math.sin(clock * 9) > 0.6;
    i.position.y = 0.05 + (bark ? 0.05 : 0);
    i.rotation.y = e < 9 ? Math.atan2(p.x - w.x, p.z - w.z) - Math.PI / 2 : -0.5;
    i.position.x = 6.3 + (e < 7 ? Math.sin(clock * 60) * 0.006 : 0);
    if (e < 7 && (O.wan = (O.wan || 0) - dt) < 0) {
      O.wan = rr(0.5, 1.3);
      sfx('kyan');
    }
  }
  if (room.key === 'kumi') {
    if (!seen) {
      seen = true;
      A.fun('kumi');
    }
    for (const q of R.rack) {
      // 手に もっている 武器は、たなから なくなる
      q.q.visible = arm() !== BUKI[q.k];
      const o = owns(q.k);
      if (o !== q.sold) {
        q.sold = o;
        q.f.visible = !o;
      }
    }
  }
}
