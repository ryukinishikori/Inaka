// とどめ：村の みんなが それぞれの やりかたで 力を ためて、走って、とんで、いっせいに うって、さいごは きめポーズ
import * as THREE from './three.js';
import { player } from './player.js';
import { POSE } from './rig.js';
import { who, say } from './villagers.js';
import { GEAR, hand } from './squad.js';
import { W, shoot, boomFx, volt, STY, line } from './combat.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { opt } from './options.js';

const rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  ease = t => t * t * (3 - 2 * t),
  out = t => 1 - (1 - t) ** 3,
  I = t => POSE.idle(t),
  $ = id => document.getElementById(id);
let P = null, // (横, 前, 高さ) → 世界の 場所
  A = null,
  mode = null, // いまの うごき
  T = 0,
  clock = 0,
  k = 0, // ためた 力
  orb = null,
  beat = 0,
  kind = '',
  scene = null;
const LINE = ['obaa', 'girl', 'gasu', 'ossan', 'jii', 'shobo', 'cook', 'neesan', 'obasan', 'baa'];
// 襲来ごとの わざ。how = みんなの うごき　cut = 大うつしに なる 3人
const WAZA = {
  giant: { how: 'leap', cut: ['girl', 'jii', 'ossan'] },
  alien: { how: 'antena', cut: ['neesan', 'gasu', 'girl'] },
  kaiju: { how: 'pull', cut: ['shobo', 'ossan', 'cook'] },
  dokuro: { how: 'clap', cut: ['baa', 'jii', 'obasan'] },
  tako: { how: 'pull', cut: ['cook', 'ossan', 'gasu'] },
  tanabata: { how: 'leap', cut: ['girl', 'neesan', 'obasan'] },
  suika: { how: 'smash', cut: ['jii', 'cook', 'ossan'] },
  ryu: { how: 'shout', cut: ['baa', 'shobo', 'gasu'] },
  raibo: { how: 'raise', cut: ['girl', 'obaa', 'jii'] }
};
const SHOUT = {
  jii: '……斬る。',
  obaa: 'よっこら ミサイル！',
  baa: 'ええい、ままよ！',
  ossan: 'ふんぬうう！',
  obasan: 'おまけよ！',
  gasu: 'レギュラー 満タン！',
  cook: '三枚おろし！',
  shobo: '放水、はじめ！',
  neesan: 'ご案内します！',
  girl: '計算どおり！'
};
/* ---------- ポーズ ---------- */
const legs = (a, b, c, d) => ({ lt: a, ls: b, rt: c, rs: d }),
  GUN = { ru: -1.5, rf: -0.12, ri: 0.1, ro: 0, lu: -1.2, lf: -0.7, li: 0.55, ty: 0.25, hy: -0.18 };
// 力を ためる（p = たまり具合 0〜1）
const TAME = {
  blade: (t, p) => ({
    ...I(t),
    ...legs(-0.95 - p * 0.2, 1.2, 0.55, 0.75),
    ru: -0.35,
    rf: -1.5,
    ri: 0.7,
    lu: -0.5,
    lf: -1.1,
    li: 0.5,
    ty: 0.75,
    hy: -0.6,
    tx: 0.38 + p * 0.1,
    y: Math.sin(t * 40) * 0.006 * p
  }),
  gat: (t, p) => ({
    ...I(t),
    ...GUN,
    ...legs(-0.55, 0.6, 0.45, 0.35),
    ru: -1.35 - p * 0.9 + Math.sin(t * 46) * 0.05 * p,
    tx: -0.12 - p * 0.12,
    ty: Math.sin(t * 3) * 0.3
  }),
  mis: (t, p) => ({
    ...I(t),
    ...legs(-1.2, 1.7, -0.9, 1.6),
    ru: -2.7,
    rf: -0.4,
    lu: -2.5,
    lf: -0.5,
    li: 0.5,
    tx: 0.35 - p * 0.3 + Math.sin(t * 34) * 0.03 * p
  }),
  slam: (t, p) => ({
    ...I(t),
    ...legs(-0.5, 0.5, 0.4, 0.3),
    lo2: 0.25,
    ro2: 0.25,
    ru: -2.85 + Math.sin(t * (6 + p * 12)) * 0.3,
    lu: -2.85 + Math.cos(t * (6 + p * 12)) * 0.3,
    rf: -0.45,
    lf: -0.45,
    ri: 0.4,
    li: 0.4,
    tx: Math.cos(t * (6 + p * 12)) * 0.14,
    tz: Math.sin(t * (6 + p * 12)) * 0.18
  }),
  gren: (t, p) => {
    const s = Math.sin(t * (7 + p * 9));
    return {
      ...I(t),
      ...legs(-0.45, 0.5, 0.3, 0.3),
      ru: -1.1,
      rf: -1.1,
      lu: -1.3 - Math.max(0, s) * 0.5,
      lf: -1.5 + s * 0.5,
      li: 0.5,
      ty: s * 0.14,
      hx: 0.25
    };
  },
  plasma: (t, p) => {
    const s = Math.sin(t * (8 + p * 8));
    return {
      ...I(t),
      ...legs(-0.6, 0.9 + s * 0.3, 0.2, 0.9 + s * 0.3),
      ru: -1.5,
      rf: -0.5,
      ri: 0.2,
      lu: -1.25,
      lf: -0.9 + s * 0.6,
      li: 0.5,
      tx: 0.2 + s * 0.1
    };
  },
  twin: (t, p) => {
    const s = Math.abs(Math.sin(t * (5 + p * 9)));
    return {
      ...I(t),
      ...legs(-0.8, 0.9, 0.5, 0.5),
      ru: -1.5,
      rf: -1.0,
      ro: 0.5 * s,
      ri: 0.75 * (1 - s),
      lu: -1.5,
      lf: -1.0,
      lo: 0.5 * s,
      li: 0.75 * (1 - s),
      tx: 0.18,
      hx: 0.1
    };
  },
  water: (t, p) => ({
    ...I(t),
    ...GUN,
    ...legs(-0.8, 0.7, 0.55, 0.25),
    ty: 0.25 + Math.sin(t * 29) * 0.1 * p,
    tx: -0.16 + Math.sin(t * 37) * 0.07 * p
  }),
  drone: (t, p) => ({
    ...I(t),
    ...legs(-0.3, 0.2, 0.25, 0.1),
    ru: -1.95,
    rf: -1.55,
    ri: 0.35,
    lu: -2.3 - Math.sin(t * (5 + p * 5)) * 0.5,
    lf: -0.2,
    lo: 0.3,
    tx: -0.2,
    hx: -0.2
  }),
  rail: (t, p) => ({
    ...I(t),
    ...legs(-1.5, 1.5, 0.05, 1.55),
    ...{ ru: -1.45, rf: -0.25, ri: 0.1, lu: -1.25, lf: -0.6, li: 0.5 },
    tx: 0.12 + Math.sin(t * 50) * 0.02 * p,
    hx: 0.05,
    ty: 0.2
  })
};
// 空中（s = 0〜1）
const TUCK = legs(-1.35, 1.75, 0.55, 1.5),
  STAR = { ...legs(-0.5, 0.3, 0.35, 0.3), lo2: 0.5, ro2: 0.5 };
const AIR = {
  blade: s => ({
    ...I(0),
    ...TUCK,
    ru: -3.05 + out(clamp(s * 3 - 1.6)) * 2.5,
    lu: -2.9 + out(clamp(s * 3 - 1.6)) * 2.2,
    rf: -0.35,
    lf: -0.5,
    li: 0.5,
    ri: 0.3,
    tx: -0.4 + clamp(s * 3 - 1.6) * 0.9,
    hx: -0.1
  }),
  slam: s => ({
    ...I(0),
    ...legs(-1.5, 1.9, -0.2, 1.8),
    ru: -3.1 + out(clamp(s * 3 - 1.5)) * 2.3,
    lu: -3.1 + out(clamp(s * 3 - 1.5)) * 2.3,
    rf: -0.3,
    lf: -0.3,
    li: 0.4,
    ri: 0.4,
    tx: -0.45 + clamp(s * 3 - 1.5)
  }),
  twin: s => ({
    ...I(0),
    ...TUCK,
    ru: -1.7,
    lu: -1.7,
    ro: 1.3 - clamp(s * 2.5 - 1) * 1.2,
    lo: 1.3 - clamp(s * 2.5 - 1) * 1.2,
    rf: -0.15,
    lf: -0.15,
    tx: -0.2 + s * 0.5
  }),
  gat: s => ({ ...I(0), ...GUN, ...STAR, tx: -0.25 + Math.sin(s * 90) * 0.04 }),
  mis: () => ({ ...I(0), ...legs(-1.5, 1.6, -1.3, 1.5), ru: -2.7, rf: -0.4, lu: -2.5, lf: -0.5, li: 0.5, tx: 0.1 }),
  gren: s => ({
    ...I(0),
    ...STAR,
    ru: -2.9 + clamp(s * 3 - 1.4) * 1.8,
    rf: -0.4,
    lu: -1.4,
    lf: -0.3,
    lo: 0.6,
    ty: 0.4 - s * 0.7
  }),
  plasma: () => ({ ...I(0), ...GUN, ...TUCK, tx: -0.15 }),
  water: () => ({ ...I(0), ...GUN, ...legs(-0.9, 0.4, 0.7, 0.6), tx: -0.3 }),
  drone: () => ({ ...I(0), ...STAR, ru: -1.95, rf: -1.55, ri: 0.35, lu: -1.6, lf: -0.05, lo: 0.25, tx: -0.1 }),
  rail: () => ({
    ...I(0),
    ...legs(-1.6, 1.7, 0.3, 1.2),
    ru: -1.5,
    rf: -0.15,
    ri: 0.1,
    lu: -1.25,
    lf: -0.6,
    li: 0.5,
    ty: 0.2,
    tx: -0.1
  }),
  raise: s => ({
    ...I(0),
    ...legs(-0.2, 0.9, 0.35, 1.5),
    ru: -3.0,
    lu: -3.0,
    ro: 0.3,
    lo: 0.3,
    rf: -0.05,
    lf: -0.05,
    tx: -0.25,
    hx: -0.3,
    y: 0,
    ty: Math.sin(s * 9) * 0.05
  })
};
// きめポーズ [横, 前, ポーズ]
const KIME = {
  jii: [
    -1.9,
    59.2,
    t => ({
      ...I(t),
      ...legs(-1.25, 1.55, 0.75, 0.9),
      lo2: 0.25,
      ru: -1.5,
      ro: 1.05,
      rf: -0.05,
      lu: -0.9,
      lf: -1.9,
      li: 0.3,
      ty: 0.4,
      hy: -0.4,
      tx: 0.15
    })
  ],
  girl: [
    1.9,
    59.2,
    t => ({
      ...I(t),
      ...legs(-1.5, 1.5, 0.05, 1.6),
      ru: -0.5,
      rf: -1.1,
      lu: -2.6,
      lf: -0.55,
      lo: 0.2,
      hz: 0.18,
      tx: -0.05
    })
  ],
  ossan: [
    -3.9,
    60.3,
    t => ({
      ...I(t),
      ...legs(-0.45, 0.3, 0.3, 0.2),
      lo2: 0.2,
      ro2: 0.2,
      ru: -0.75,
      rf: -2.15,
      ri: 0.25,
      lu: -1.3,
      lf: -1.9,
      lo: 0.5,
      tx: -0.14
    })
  ],
  cook: [
    3.9,
    60.3,
    t => ({
      ...I(t),
      ...legs(-0.7, 0.75, 0.55, 0.5),
      ru: -2.15,
      lu: -2.15,
      ri: 0.75,
      li: 0.75,
      rf: -0.75,
      lf: -0.75,
      tx: -0.1
    })
  ],
  shobo: [
    -1.35,
    61.6,
    t => ({
      ...I(t),
      ru: -3.0,
      rf: -0.05,
      lu: -0.55,
      lf: -1.75,
      lo: 0.75,
      ...legs(-0.1, 0, 0.1, 0),
      lo2: 0.18,
      ro2: 0.18,
      tx: -0.1
    })
  ],
  neesan: [
    1.35,
    61.6,
    t => ({
      ...I(t),
      ...legs(0, 0, -1.15, 1.9),
      ru: -1.95,
      rf: -1.55,
      ri: 0.35,
      lu: -2.7,
      lf: -0.1,
      lo: 0.55,
      tz: 0.14
    })
  ],
  gasu: [
    -5.6,
    61.3,
    t => ({
      ...I(t),
      ...legs(-0.3, 0.2, 0.3, 0.1),
      ru: -2.7,
      rf: -0.15,
      ro: 0.25,
      lu: -1.5,
      lf: 0,
      li: 0.1,
      ty: -0.3,
      hy: 0.25
    })
  ],
  obasan: [5.6, 61.3, t => ({ ...POSE.fold(t), ...legs(-0.1, 0, 0.1, 0), ro2: 0.2, lo2: 0.2, tx: -0.14, hx: -0.12 })],
  baa: [-3.1, 62.7, t => ({ ...I(t), ...GUN, ...legs(-0.5, 0.35, 0.4, 0.2), ru: -2.5, lu: -2.1, tx: -0.2 })],
  // ……こしが。
  obaa: [
    3.1,
    62.7,
    t =>
      T < 1.15
        ? { ...I(t), ru: -2.9, lu: -2.9, ro: 0.5, lo: 0.5, ...legs(-0.5, 0.3, 0.4, 0.2), tx: -0.3 }
        : {
            ...I(t),
            tx: 0.95,
            px: 0.3,
            hx: -0.5,
            ru: 0.75,
            rf: -1.15,
            ri: 0.5,
            lu: -1.0,
            lf: -0.1,
            ...legs(-0.45, 0.7, -0.3, 0.7)
          }
  ]
};
// ぼく
let boy = () => I(clock);
POSE.todo = () => boy();
const RUN = t => {
  const s = Math.sin(t * 15),
    c = Math.cos(t * 15);
  return {
    ...I(0),
    lt: -0.45 - s * 0.95,
    rt: -0.45 + s * 0.95,
    ls: 0.9 + c * 0.75,
    rs: 0.9 - c * 0.75,
    lu: s * 1.05,
    lf: -1.5,
    ru: -2.3,
    rf: -0.5,
    tx: 0.34,
    hx: -0.25,
    y: Math.abs(c) * 0.06
  };
};
const BAT = s => ({
  ...I(0),
  ...TUCK,
  ru: -3.0 + out(clamp(s * 3 - 1.5)) * 2.2,
  lu: -2.9 + out(clamp(s * 3 - 1.5)) * 2.1,
  rf: -0.3,
  lf: -0.45,
  li: 0.5,
  ri: 0.35,
  tx: -0.45 + clamp(s * 3 - 1.5) * 0.9
});

/* ---------- 道具 ---------- */
const V = () => new THREE.Vector3();
function makeOrb() {
  orb = new THREE.Group();
  const g = new THREE.SphereGeometry(1, 20, 14),
    m = (o, c = 0xffffff) =>
      new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: o,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false
      });
  for (const [s, o] of [
    [0.45, 1],
    [0.72, 0.4],
    [1, 0.16]
  ]) {
    const q = new THREE.Mesh(g, m(o));
    q.scale.setScalar(s);
    q.castShadow = false;
    orb.add(q);
  }
  orb.visible = false;
  orb.userData.fx = 1;
  scene.add(orb);
}
const color = () => STY[A.style]?.c ?? 0xffc060,
  face = (n, f) => (n.face = n.want = f),
  ground = n => (n.pos.y = A.gy(n.pos.x, n.pos.z)),
  lines = on => ($('shu').hidden = !on || opt('calm')),
  typ = n => GEAR[n.id].t;
const clear = n => {
  n.lift = n.roll = n.spin = n.v = n.hj = n.hv = 0;
  n.act = n.arms = null;
  n.aimY = 0;
};
function each(f) {
  W.squad.forEach((n, i) => f(n, i, LINE.indexOf(n.id) - 4.5));
}
const own = n => (n.ctrl = () => {}); // 位置も ポーズも ここで きめる
function dust(p, s = 0.8, c = 0xcfc4a8) {
  puff(p.x + rr(-0.3, 0.3), p.y + 0.15, p.z + rr(-0.3, 0.3), s, rr(0.4, 0.8), c);
}

/* ---------- 力を ためる ---------- */
export const initTodome = s => (scene = s);
export function startTame(api, kd) {
  A = api;
  P = api.P;
  kind = kd;
  T = k = beat = 0;
  if (!orb) makeOrb();
  for (const m of orb.children) m.material.color.set(color());
  orb.visible = true;
  each((n, i, c) => {
    clear(n);
    own(n);
    n.down = 0;
    n.hp = 100;
    n.q = rr(0, 3);
    const p = P(c * 2.3 + Math.sign(c) * 1.1, 60.9 - Math.abs(c) * 0.5 + (i % 2 ? 0.8 : 0), 0);
    n.pos.set(p.x, 0, p.z);
    ground(n);
    face(n, api.r);
    n.aimGun = GEAR[n.id].r[1] > 4;
  });
  player.pose = 'todo';
  boy = () => ({
    ...I(clock),
    ...legs(-0.75 - k * 0.2, 0.95, 0.5, 0.55),
    ru: -2.6 - Math.sin(clock * 30) * 0.05 * k,
    lu: -2.5,
    rf: -0.55,
    lf: -0.7,
    ri: 0.4,
    li: 0.55,
    tx: -0.12 - k * 0.12,
    ty: 0.25
  });
  mode = tame;
}
export const tap = (big = 1) => {
  beat = 1;
  each(n => {
    if (Math.random() < 0.75) n.hv = rr(1.6, 2.6) * big;
  });
  player.lift = 0.02;
  hopB = 2.2 * big;
};
let hopB = 0;
export const setPower = v => (k += (v - k) * 0.2);
function tame(dt) {
  beat = Math.max(0, beat - dt * 3.5);
  const o = P(0, 64, 5.2 + k * 2.6),
    s = (0.25 + k * 2.3) * (1 + beat * 0.3 + Math.sin(clock * 22) * 0.04);
  orb.position.copy(o);
  orb.scale.setScalar(s);
  hopB -= 20 * dt;
  player.lift = Math.max(0, player.lift + hopB * dt);
  const c = color();
  each(n => {
    n.q += dt;
    n.hv = (n.hv || 0) - 20 * dt;
    const h = (n.hj || 0) + n.hv * dt;
    if (h <= 0 && n.hj > 0) {
      dust(n.pos, 0.9);
      dust(n.pos, 0.9);
    }
    n.hj = n.lift = Math.max(0, h);
    if (!n.hj) n.hv = Math.max(0, n.hv);
    const t = typ(n);
    n.act = () => TAME[t](n.q, k);
    if (t === 'twin' && Math.sin(n.q * (5 + k * 9)) ** 2 < 0.06) {
      const q = hand(n, 0.55);
      for (let i = 0; i < 2; i++) spark(q.x, q.y + 0.25, q.z, rr(-4, 4), rr(0, 4), rr(-4, 4), 0xffd080, 0.25, 0.1, 9);
    }
    if (Math.random() < dt * (3 + k * 16)) {
      const q = hand(n, 0.3),
        L = rr(0.35, 0.6);
      spark(q.x, q.y, q.z, (o.x - q.x) / L, (o.y - q.y) / L, (o.z - q.z) / L, c, L, 0.16 + k * 0.1, 0);
    }
    if (Math.random() < dt * k * 9)
      spark(n.pos.x + rr(-0.5, 0.5), n.pos.y + 0.1, n.pos.z + rr(-0.5, 0.5), 0, rr(2, 5), 0, c, 0.5, 0.1, -2);
  });
  if (Math.random() < dt * k * 5) {
    const n = W.squad[(Math.random() * W.squad.length) | 0];
    if (n) volt(hand(n, 0.4), o, 0.05, c);
  }
}

/* ---------- 映像 ---------- */
const go = (f, init) => {
  T = 0;
  init?.();
  mode = f;
};
// ① 走る
function run() {
  lines(true);
  player.pose = 'todo';
  player.lift = 0;
  boy = () => RUN(clock);
  sfx('march');
  go(
    dt => {
      const v = 7.6;
      each(n => {
        n.pos.x += Math.sin(A.r) * v * dt;
        n.pos.z += Math.cos(A.r) * v * dt;
        ground(n);
        n.v = v;
        if (Math.random() < dt * 9) dust(n.pos);
      });
      const p = player.pos;
      p.x += Math.sin(A.r) * v * dt;
      p.z += Math.cos(A.r) * v * dt;
      p.y = A.gy(p.x, p.z);
      orb.visible = false;
    },
    () => {
      each((n, i, c) => {
        clear(n);
        own(n);
        const q = P(c * 1.35 + Math.sign(c) * 0.5, 47.5 - Math.abs(c) * 0.9, 0);
        n.pos.set(q.x, 0, q.z);
        ground(n);
        face(n, A.r);
        n.aimGun = false;
        n.arms = () => ({ ru: -0.8, rf: -1.5, ri: 0.2, tx: 0.28, hx: -0.15 });
      });
      const q = P(0, 48.6, 0);
      player.pos.set(q.x, A.gy(q.x, q.z), q.z);
      player.face = A.r;
    }
  );
}
// ② ひとりずつ 大うつし
function cut(i) {
  const n = who[WAZA[kind].cut[i]],
    t = typ(n);
  lines(true);
  sfx('swish');
  sfx(t === 'blade' || t === 'twin' ? 'kan' : 'dash');
  A.caption(n.label, SHOUT[n.id]);
  player.hide = true;
  go(
    () => {
      const s = clamp(T / 0.95);
      n.lift = 1.5 + out(s) * 1.5;
      n.act = () => AIR[t](s);
      n.aimGun = GEAR[n.id].r[1] > 4;
      if (t === 'twin') n.spin = -2.6 * (1 - out(s));
      if (t === 'slam') n.roll = -6.283 * (1 - out(clamp(s * 1.7)));
      if (s > 0.45 && Math.random() < 0.5) {
        const q = hand(n, 0.8);
        spark(q.x, q.y + 0.2, q.z, rr(-5, 5), rr(-2, 5), rr(-5, 5), GEAR[n.id].c, 0.35, 0.16, 3);
      }
    },
    () => {
      each(m => {
        clear(m);
        m.gone = m !== n;
      });
      const q = P(0, 60, 0);
      n.pos.set(q.x, 0, q.z);
      ground(n);
      face(n, A.r);
      n.arms = null;
    }
  );
  return n;
}
const camCut = i => () => {
  const n = who[WAZA[kind].cut[i]],
    a = A.r + [0.5, -0.6, 0.35][i],
    d = 2.5 - clamp(T) * 0.35;
  return V().set(n.pos.x + Math.sin(a) * d, n.pos.y + n.lift + 0.25, n.pos.z + Math.cos(a) * d);
};
const lookCut = i => () => {
  const n = who[WAZA[kind].cut[i]];
  return V().set(n.pos.x, n.pos.y + n.lift + n.tall * 0.58, n.pos.z);
};
// ③ いっせいに
function line10(v, gap = 1.9, mid = 1) {
  each((n, i, c) => {
    clear(n);
    own(n);
    n.gone = false;
    const q = P(c * gap + Math.sign(c) * mid, v - Math.abs(c) * 0.35, 0);
    n.pos.set(q.x, 0, q.z);
    ground(n);
    face(n, A.r);
  });
  const q = P(0, v + 0.3, 0);
  player.pos.set(q.x, A.gy(q.x, q.z), q.z);
  Object.assign(player, { face: A.r, hide: false, pose: 'todo', lift: 0 });
}
const big = tgt => {
  sfx(A.style === 'rocket' ? 'whistle' : 'laser');
  const from = orb.visible ? orb.position.clone() : P(0, 62, 3);
  orb.visible = false;
  shoot(A.style, from, tgt, 0, { big: 5, done: A.hit });
  if (['bolt', 'light', 'volt'].includes(A.style))
    for (let i = 0; i < 3; i++) line(from, tgt, color(), 0.5 + i * 0.8, 1.7, true, 0.55 - i * 0.17);
};
function leap(tgt) {
  const how = WAZA[kind].how,
    all = how === 'smash' ? 'slam' : how === 'raise' || how === 'antena' ? 'raise' : 0,
    T0 = 0.28,
    L = 1.9;
  let fired = false;
  line10(60);
  lines(false);
  orb.visible = true;
  const pose = (t, s) => AIR[all || t](s);
  go(dt => {
    const s = clamp((T - T0) / L),
      h = (x = 1) => (T < T0 ? 0 : Math.sin(Math.PI * s ** 0.72) * 3.3 * x);
    each((n, i, c) => {
      const t = typ(n);
      n.lift = h(1 - Math.abs(c) * 0.05);
      n.aimGun = GEAR[n.id].r[1] > 4 && !all;
      n.aimY = -0.25;
      n.act = T < T0 ? () => ({ ...POSE.crouch(0), lu: 0.7, ru: 0.7, tx: 0.6 }) : () => pose(t, s);
      if (!all && t === 'slam') n.roll = s > 0 && s < 0.5 ? -6.283 * out(s * 2) * 1 + 6.283 : 0;
      if (!all && t === 'twin') n.spin = 6.283 * out(clamp(s * 1.8));
      if (T >= T0 && T - dt < T0) for (let j = 0; j < 3; j++) dust(n.pos, 1.3);
    });
    boy =
      T < T0
        ? () => ({ ...POSE.crouch(0), lu: 0.7, ru: 0.7, tx: 0.6 })
        : () => (all === 'raise' ? AIR.raise(s) : BAT(s));
    player.lift = h(1.15);
    const o = P(0, 63.5, 4.5 + h(0.9));
    orb.position.copy(o);
    orb.scale.setScalar(1.7 + Math.sin(clock * 30) * 0.12 + s);
    if (T >= T0 && T - dt < T0) sfx('hop');
    if (T > 1.0 && !fired) {
      fired = true;
      big(tgt);
      const st = A.style === 'hook' ? 'rocket' : A.style;
      each(n => A.later(rr(0, 0.35), () => shoot(st, hand(n), tgt, 0, { big: 1.5 })));
      const p = player.pos;
      boomFx(p.x, p.y + player.lift + 1, p.z, 0.7, color());
      player.shake = 0.3;
    }
    if (s >= 1)
      for (const n of W.squad)
        n.act = () => ({ ...POSE.crouch(0), ...legs(-1.5, 1.6, 0.3, 1.2), tx: 0.35, ru: -0.2, lu: -0.5, lf: -0.2 });
  });
}
// つなを ひく：オーエス！ → つなが ゆるんで、みんな しりもち
function pull(tgt) {
  lines(false);
  orb.visible = false;
  line10(60.5, 1.6, 1.1);
  each(n => {
    n.hold(null);
    if (n.off) n.off.visible = false;
    n.aimGun = false;
  });
  const t1 = 2.15;
  each((n, i) =>
    line(
      () => hand(n, 0.45).setY(n.pos.y + 1),
      i % 2 ? () => tgt().add(V().set(0, -6, 0)) : tgt,
      0x8a7048,
      0.05,
      t1,
      false
    )
  );
  line(() => V().set(player.pos.x, player.pos.y + 0.9, player.pos.z), tgt, 0x8a7048, 0.06, t1, false);
  A.caption('みんな', 'オー、エス！　オー、エス！');
  let b = -1;
  go(dt => {
    const c = Math.floor(T / 0.52);
    if (T < t1 && c !== b) {
      b = c;
      sfx('taiko', 1);
      player.shake = 0.14;
      each(n => dust(n.pos, 1));
    }
    const g = T < t1 ? Math.max(0, 1 - ((T % 0.52) / 0.52) * 2.2) * 1.5 : 0;
    const w = {
      ...POSE.pull(0),
      tx: -0.3 - g * 0.2,
      lf: -0.3 - g * 0.5,
      rf: -0.45 - g * 0.5,
      ...legs(-0.8 - g * 0.1, 0.55, 0.05 + g * 0.1, 0.6)
    };
    const fall = clamp((T - t1) / 0.35);
    const sit = {
      ...I(0),
      ...legs(-1.9, 0.7, -1.7, 0.5),
      lu: -1.9,
      ru: -2.1,
      lo: 0.7,
      ro: 0.7,
      lf: -0.3,
      rf: -0.3,
      tx: -0.2,
      hx: 0.3
    };
    each(n => {
      n.pos.x -= Math.sin(A.r) * g * dt;
      n.pos.z -= Math.cos(A.r) * g * dt;
      ground(n);
      n.act = () => (fall ? sit : w);
      n.lift = fall ? Math.sin(fall * Math.PI) * 0.4 - 0.45 * fall : 0;
      n.roll = -0.55 * fall;
    });
    boy = () => (fall ? sit : w);
    player.lift = fall ? Math.sin(fall * Math.PI) * 0.4 - 0.3 * fall : 0;
    if (T >= t1 && T - dt < t1) {
      sfx('whistle');
      A.hit();
      A.caption('みんな', 'わっ！？');
    }
  });
}
// かしわ手：大きく ひらいて、いっせいに パンッ
function clap(tgt) {
  lines(false);
  line10(60);
  orb.visible = true;
  each(n => {
    n.aimGun = false;
    n.hold(null);
    if (n.off) n.off.visible = false;
  });
  let done = false;
  go(() => {
    const s = clamp(T / 1.15),
      q = T < 1.15 ? ease(s) : 0;
    const f = () => ({
      ...I(0),
      ...legs(-0.55, 0.75, 0.25, 0.6),
      lo2: 0.25,
      ro2: 0.25,
      lu: -1.35 - q * 0.3,
      ru: -1.35 - q * 0.3,
      lo: q * 1.25,
      ro: q * 1.25,
      li: (1 - q) * 0.55,
      ri: (1 - q) * 0.55,
      lf: -0.35 - (1 - q) * 0.25,
      rf: -0.35 - (1 - q) * 0.25,
      tx: -0.15 * q + (1 - q) * 0.12,
      hx: 0.1
    });
    each(n => (n.act = f));
    boy = f;
    orb.position.copy(P(0, 62.5, 2.2));
    orb.scale.setScalar(0.4 + q * 1.8);
    if (T >= 1.15 && !done) {
      done = true;
      sfx('clap');
      sfx('boom', 0.8);
      player.shake = 0.5;
      A.flash(0.6);
      for (let r = 0; r < 3; r++) A.later(r * 0.12, () => ring(P(0, 62.5, 1.4), 9 + r * 5, color()));
      big(tgt);
      each(n => shoot('pulse', hand(n), tgt, 0, { big: 1.4 }));
    }
  });
}
function ring(p, v, c) {
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * 6.283;
    spark(p.x, p.y, p.z, Math.cos(a) * v, 0.6, Math.sin(a) * v, c, 0.9, 0.4, 0);
  }
}
// みんなで さけぶ：からだごと まえへ
function shout(tgt) {
  lines(false);
  line10(60);
  orb.visible = true;
  each(n => {
    n.aimGun = false;
    n.hold(null);
    if (n.off) n.off.visible = false;
  });
  let done = false;
  go(dt => {
    const q = T < 0.7 ? -ease(clamp(T / 0.7)) : clamp((T - 0.7) / 0.12),
      z = T > 0.8 ? Math.sin(T * 60) * 0.03 : 0;
    const f = () => ({
      ...I(0),
      ...legs(-0.5, 0.5, 0.45, 0.25),
      lu: -1.95,
      ru: -1.95,
      lf: -1.75,
      rf: -1.75,
      li: 0.35,
      ri: 0.35,
      tx: q * 0.42 + z,
      px: q * 0.1,
      hx: -q * 0.3
    });
    each((n, i) => {
      n.act = f;
      n.lift = T > 0.82 ? Math.abs(Math.sin(T * 9 + i)) * 0.05 : 0;
    });
    boy = f;
    orb.position.copy(P(0, 62.8, 2.2));
    orb.scale.setScalar(0.5 + clamp(T / 0.7) * 1.4);
    if (T > 0.8 && T < 1.9)
      each(n => {
        if (Math.random() < dt * 14) ring2(hand(n, 0.7).setY(n.pos.y + n.tall * 0.72));
      });
    if (T > 0.85 && !done) {
      done = true;
      sfx('roar', 'giant');
      player.shake = 0.5;
      big(tgt);
      each(n => shoot('pulse', hand(n), tgt, 0, { big: 1.4 }));
    }
  });
}
const ring2 = p => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283,
      x = Math.cos(A.r) * Math.cos(a),
      z = -Math.sin(A.r) * Math.cos(a);
    spark(
      p.x,
      p.y,
      p.z,
      Math.sin(A.r) * 11 + x * 2,
      Math.sin(a) * 2,
      Math.cos(A.r) * 11 + z * 2,
      color(),
      0.5,
      0.16,
      0
    );
  }
};
// ④ きめポーズ。うしろで ばくはつ
function kime() {
  lines(false);
  orb.visible = false;
  A.caption('', '');
  const B = [0xff5a5a, 0xffd23c, 0x58d078, 0x58a8ff, 0xff8ad8];
  let boomed = false,
    koshi = false;
  player.pose = 'todo';
  const pb = P(0, 58.4, 0);
  player.pos.set(pb.x, A.gy(pb.x, pb.z), pb.z);
  Object.assign(player, { face: A.r + Math.PI, hide: false, lift: 0, tilt: 0 });
  boy = () => ({
    ...I(clock),
    ...legs(-0.3, 0.1, 0.3, 0.1),
    lo2: 0.15,
    ro2: 0.15,
    ru: -3.0,
    rf: -0.05,
    lu: -0.55,
    lf: -1.75,
    lo: 0.75,
    tx: -0.14,
    hx: -0.1
  });
  each(n => {
    const [u, v] = KIME[n.id],
      q = P(u, v, 0),
      G = GEAR[n.id];
    clear(n);
    own(n);
    n.gone = false;
    n.pos.set(q.x, 0, q.z);
    ground(n);
    face(n, A.r + Math.PI);
    n.hold(G.w);
    if (n.off) n.off.visible = true;
    n.aimGun = false;
  });
  go(dt => {
    each((n, i) => {
      const s = clamp((T - 0.04 * i) / 0.3);
      n.act = () => (s < 0.25 ? { ...POSE.crouch(0), tx: 0.5 } : KIME[n.id][2](clock));
      n.lift = Math.sin(s * Math.PI) * 0.35;
      if (T - dt < 0.04 * i + 0.3 && T >= 0.04 * i + 0.3) {
        dust(n.pos, 1);
        if (!(i % 3)) sfx('kan');
      }
    });
    if (T > 0.42 && !boomed) {
      boomed = true;
      sfx('boom', 1.5);
      player.shake = 0.5;
      A.flash(0.35);
      B.forEach((c, i) => {
        const q = P((i - 2) * 5, 69, 0),
          y = A.gy(q.x, q.z);
        boomFx(q.x, y + 1, q.z, 3.2, c);
        for (let j = 0; j < 26; j++)
          spark(
            q.x,
            y + 0.5,
            q.z,
            rr(-3, 3),
            rr(6, 19),
            rr(-3, 3),
            j % 4 ? c : 0xffffff,
            rr(0.8, 1.7),
            rr(0.3, 0.7),
            9
          );
        for (let j = 0; j < 9; j++)
          A.later(j * 0.07, () =>
            puff(q.x + rr(-1.6, 1.6), y + 0.8 + j * 0.8, q.z + rr(-1, 1), rr(3.4, 5), rr(1.6, 2.6), c)
          );
      });
    }
    if (T > 1.15 && !koshi) {
      koshi = true;
      sfx('creak');
      say(who.obaa, 'こ、こしが……。', 1.8, true);
    }
  });
}
// 場面の ならび
export function films(tgt) {
  const how = WAZA[kind].how,
    act = { pull, clap, shout }[how] || leap,
    L3 = { pull: 2.5, clap: 2, shout: 2.2 }[how] || 2;
  const p = (a, b) => [a, b],
    close = how === 'clap' || how === 'shout';
  return {
    start: [
      [1.5, p([1.6, 62.5, 0.55], [-1.2, 63.5, 0.8]), p([0, 50, 1.3], [0, 58, 1.2]), 50, run],
      ...[0, 1, 2].map(i => [0.85, camCut(i), lookCut(i), 52, () => cut(i)]),
      [
        L3,
        how === 'pull'
          ? p([8, 63.5, 1.3], [6, 65.5, 1.0])
          : close
            ? p([4.6, 54.4, 0.8], [2.6, 55.4, 1.0])
            : p([6.5, 51, 0.7], [3.5, 52.2, 1.1]),
        how === 'pull'
          ? p([-2, 60.5, 0.9], [-2, 59.4, 0.8])
          : close
            ? () => tgt().lerp(P(-0.6, 62, 1.5), 0.9)
            : q => tgt().lerp(P(0, 62, 2.5 + Math.sin(clamp(T / 2) * Math.PI) * 2.5), 0.72 - q * 0.06),
        how === 'pull' ? 46 : 60,
        () => {
          for (const n of W.squad) n.gone = false;
          player.hide = false;
          A.caption('みんな', how === 'shout' || how === 'raise' ? A.go : 'せーのっ！');
          sfx('mortar');
          act(tgt);
        }
      ]
    ],
    pose: [2.5, p([0.6, 54.2, 0.7], [0, 51.6, 1.15]), p([0, 60.5, 1.5], [0, 61, 1.9]), 48, kime]
  };
}
// もとに もどす
export function relax() {
  if (!A) return;
  mode = null;
  lines(false);
  if (orb) orb.visible = false;
  for (const n of W.squad) {
    clear(n);
    n.gone = false;
    n.ctrl = null;
    n.hold(GEAR[n.id].w);
    if (n.off) n.off.visible = true;
  }
  if (player.pose === 'todo') player.pose = null;
  player.lift = 0;
  player.hide = false;
}
export function updateTodome(dt) {
  clock += dt;
  if (!mode) return;
  T += dt;
  mode(dt);
}
