// 村の人の 1日：朝・昼・夕・夜の 居場所、家への 行き帰り、雨の日、お願いごと
import * as THREE from './three.js';
import { npcs, who, say, alert, tractor } from './villagers.js';
import { TALK, WIN, ASK } from './talk.js';
import { PLACE, heightAt } from './terrain.js';
import { HOUSES, ROADS } from './map.js';
import { blocked, surfaceAt, addBox } from './physics.js';
import { time, weather } from './daynight.js';
import { player } from './player.js';
import { props } from './world.js';
import { ROOMS, room } from './rooms.js';
import { model } from './assets.js';
import { mkCat } from './games.js';
import { life, saveLife, earn } from './store.js';
import { sfx } from './audio.js';

const { baa: BB, hall: HA, super: SU, gas: GS, park: PK, plaza: PZ, ground: GR, school: SC, clubhouse: CH } = PLACE,
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
let scene,
  A = {};

/* ---------- 家と、あつまる 場所 ---------- */
const door = i => [HOUSES[i].x, HOUSES[i].z + HOUSES[i].d / 2 + 0.9],
  st = (x, z, f, pose = 'idle', o = {}) => ({ x, z, f, pose, sec: rr(25, 40), ...o }),
  seat = (x, z, f, y = 0.46, pose = 'sit') => st(x, z, f, pose, { seat: y, sec: 90 });
// 食堂と 駄菓子屋の まえの 縁台（x, z, 向き）。夕方の 夕涼みの 席
const DAI = [
    [43.2, -16.9],
    [46.4, -16.9],
    [15.4, -17.2]
  ],
  dai = (i, k, f = 0) => seat(DAI[i][0] + k * 0.45, DAI[i][1] + 0.12, f);
const HOME = {
    jii: () => [BB.x + 1.5, BB.z + 1.9],
    baa: () => [BB.x + 1.5, BB.z + 1.9],
    obaa: () => door(75),
    ossan: () => door(87),
    obasan: () => [22, -20.3],
    gasu: () => door(70),
    cook: () => [40.4, -20],
    shobo: () => door(19),
    neesan: () => door(72),
    girl: () => door(24),
    yuta: () => door(15),
    saku: () => door(12),
    sensei: () => door(9),
    sanpo: () => door(22),
    kaimono: () => door(13),
    machi: () => door(80),
    kantoku: () => [CH.x - 2, CH.z + 9.6],
    part: () => door(55),
    kacho: () => door(60)
  },
  taiso = (i, j) => st(PZ.x - 4 + i * 2.1, PZ.z + 2 + j * 2, Math.PI, 'taiso', { sec: 60 }),
  en = i => seat(BB.x - 3.4 + i * 1.3, BB.z + 1.55, 0, 0.44);
// [何時から, 居場所]。work=いつもの しごと（villagers.js の stops）、home=家の 中
const DAY = () => ({
  jii: [
    [5.3, 'work'],
    [11.7, [en(0)]],
    [13.2, 'work'],
    [17.3, [en(0)]],
    [20.6, 'home']
  ],
  baa: [
    [5.8, 'work'],
    [12.2, [en(1)]],
    [13.4, 'home'],
    [15, 'work'],
    [17.5, [en(1)]],
    [20.8, 'home']
  ],
  obaa: [
    [6, 'work'],
    [17.4, 'home']
  ],
  ossan: [
    [6.4, 'work'],
    [16.8, [dai(0, -1)]],
    [20.4, 'home']
  ],
  obasan: [
    [6.5, 'work'],
    [17.6, [dai(2, 1)]],
    [20, 'home']
  ],
  gasu: [
    [6.8, 'work'],
    [18.2, [dai(0, 1)]],
    [20.5, 'home']
  ],
  cook: [
    [8.6, 'work'],
    [14.8, [dai(1, -1)]],
    [15.8, 'work'],
    [21, 'home']
  ],
  shobo: [
    [6, [taiso(3, 0)]],
    [7.8, 'work'],
    [11.8, [dai(1, 1)]],
    [13.6, 'work'],
    // 夜まわり
    [
      19,
      [
        [-52, 13],
        [-4, 15],
        [30, -8],
        [60, -9],
        [4, -8],
        [-20, -31]
      ].map(([x, z]) => st(x, z, 0, 'idle', { item: 'chochin', carry: 1, sec: 2, v: 2 })),
      'walk'
    ],
    [24, 'home']
  ],
  neesan: [
    [7.9, 'work'],
    [12, [seat(PK.x + 2, PK.z - 3.9, 0)]],
    [13, 'work'],
    [17.1, [st(SU.x + 4, SU.z + 14.6, 0.3, 'idle')]],
    [18.6, 'home']
  ],
  girl: [
    [6, [taiso(0, 1)]],
    [7.8, 'work'],
    [12, 'home'],
    [13.2, 'work'],
    [17.1, 'home']
  ],
  yuta: [
    [6, [taiso(1, 1)]],
    [7.8, 'work'],
    [12.1, 'home'],
    [13, 'work'],
    [17.3, 'home']
  ],
  saku: [
    [6, [taiso(2, 1)]],
    [7.9, 'work'],
    [11.9, 'home'],
    [13.1, 'work'],
    [17.2, 'home']
  ],
  sensei: [
    [6, [{ ...taiso(1, -1.2), f: 0 }]],
    [7.8, 'work'],
    [17.6, 'home']
  ],
  sanpo: [
    [5.6, 'work'],
    [10.2, [seat(-11.6, 23.9, Math.PI / 2, 0.46)]],
    [12, 'home'],
    [15.8, 'work'],
    [18.4, [dai(2, -1)]],
    [20, 'home']
  ],
  kaimono: [
    [9.4, 'work'],
    [12.3, 'home'],
    [15.4, 'work'],
    [18.8, 'home']
  ],
  machi: [
    [6.2, 'work'],
    [8.8, 'train'],
    [17.4, 'work'],
    [18.6, 'home']
  ],
  kantoku: [
    [7, 'work'],
    [17.4, [dai(1, 1)]],
    [20.3, 'home']
  ],
  part: [
    [8.6, 'work'],
    [21.2, 'home']
  ],
  kacho: [
    [7.8, 'work'],
    [17.7, [dai(1, 0)]],
    [20, 'home']
  ],
  syacho: [
    [8.6, 'work'],
    [19.8, 'home']
  ]
});
let PLAN = {};
// 店の あいている 時間
const OPEN = { super: [9, 21], hall: [8, 18], cars: [9, 19.5], class: [6, 19], gym: [6, 20.5] };
export const closed = k => {
  const o = OPEN[k],
    h = time.hour;
  return !!o && !alert.on && (h < o[0] || h >= o[1]);
};
export const openAt = k => `${OPEN[k][0] < 9 ? 'あさ ' : ''}${OPEN[k][0]}時から`;

/* ---------- 道を たどる ---------- */
let NODE = null;
function graph() {
  NODE = [];
  const R = ROADS.filter(r => !r.lone).map(r => {
    const L = r.line || r.pts,
      out = [];
    let acc = 99;
    for (let i = 0; i < L.length; i++) {
      if (i) acc += far(L[i], L[i - 1]);
      if (acc > 7 || i === L.length - 1) {
        out.push({ x: L[i][0], z: L[i][1], w: r.w || 3, to: [], r });
        acc = 0;
      }
    }
    for (let i = 1; i < out.length; i++) link(out[i], out[i - 1]);
    NODE.push(...out);
    return out;
  });
  R.forEach((a, i) => {
    for (let j = i + 1; j < R.length; j++)
      for (const p of a) {
        const q = R[j].reduce((b, q) => (D2(p, q) < D2(p, b) ? q : b));
        if (D2(p, q) < 36) link(p, q);
      }
  });
}
const D2 = (a, b) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
function link(a, b) {
  const d = Math.sqrt(D2(a, b)) + 0.01;
  a.to.push([b, d]);
  b.to.push([a, d]);
}
// まっすぐ 行くと 建物に ぶつかる 長さ
function wallOn(x0, z0, x1, z1) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.5);
  let c = 0;
  for (let i = 1; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / n,
      z = z0 + ((z1 - z0) * i) / n;
    if (blocked(x, heightAt(x, z) + 1, z)) c++;
  }
  return c;
}
export function route(x0, z0, x1, z1) {
  const dir = Math.hypot(x1 - x0, z1 - z0);
  if (dir < 34 && !wallOn(x0, z0, x1, z1)) return [[x1, z1]];
  if (!NODE) graph();
  const near = (x, z) =>
      NODE.map(n => [Math.hypot(n.x - x, n.z - z), n])
        .sort((a, b) => a[0] - b[0])
        .slice(0, 7)
        .map(([d, n]) => [d * 1.3 + wallOn(x, z, n.x, n.z) * 14, n])
        .sort((a, b) => a[0] - b[0]),
    S = near(x0, z0),
    E = new Map(near(x1, z1).map(([d, n]) => [n, d])),
    done = new Set();
  for (const n of NODE) n.c = 1e9;
  for (const [d, n] of S) {
    n.c = d;
    n.from = null;
  }
  const Q = new Set(S.map(s => s[1]));
  let best = null,
    bc = dir * 1.25 + wallOn(x0, z0, x1, z1) * 14;
  while (Q.size) {
    let n = null;
    for (const q of Q) if (!n || q.c < n.c) n = q;
    Q.delete(n);
    done.add(n);
    if (n.c > bc) break;
    if (E.has(n) && n.c + E.get(n) < bc) {
      bc = n.c + E.get(n);
      best = n;
    }
    for (const [m, d] of n.to)
      if (!done.has(m) && n.c + d < m.c) {
        m.c = n.c + d;
        m.from = n;
        Q.add(m);
      }
  }
  const L = [];
  for (let n = best; n; n = n.from) L.unshift(n);
  // 道の 左はじを 歩く
  const P = L.map((n, i) => {
    const a = L[Math.max(0, i - 1)],
      b = L[Math.min(L.length - 1, i + 1)],
      dx = b.x - a.x,
      dz = b.z - a.z,
      d = Math.hypot(dx, dz) || 1,
      w = Math.max(0.3, n.w / 2 - 0.7);
    return [n.x + (dz / d) * w, n.z - (dx / d) * w];
  });
  P.push([x1, z1]);
  return P;
}

/* ---------- 予定どおりに うごく ---------- */
const seen = p => room.key === null && Math.hypot(p[0] - player.pos.x, p[1] - player.pos.z) < 118,
  slotOf = n => {
    const L = PLAN[n.id],
      h = time.hour + (n.slip || 0);
    let s = L[L.length - 1];
    for (const q of L) if (h >= q[0]) s = q;
    return s;
  };
const busy = n => alert.on || n.ctrl || n.talking;
function arriveAt(n, s) {
  n.trip = null;
  if (s === 'home' || s === 'train') {
    if (s === 'home' && !n.out && seen([n.pos.x, n.pos.z]))
      sfx('door', Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z));
    n.out = true;
    n.stops = [];
    return;
  }
  if (n.drives) {
    tractor.driver = n;
    n.held = true;
    n.stops = [];
    return;
  }
  n.stops = s;
  n.st = 0;
  if (s.length) n.arrive(s[0]);
  else {
    n.pose = n.pose0;
    n.seat = n.seat0;
    n.want = n.home[2];
    n.wait = 1e9;
  }
}
const spot = (n, s) =>
  s === 'home'
    ? HOME[n.id]?.() || [n.home[0], n.home[1]]
    : s === 'train'
      ? [n.home[0], n.home[1]]
      : n.drives
        ? [tractor.x, tractor.z]
        : s.length
          ? [s[0].x, s[0].z]
          : [n.home[0], n.home[1]];
function put(n, x, z, y) {
  n.pos.set(x, 0, z);
  n.pos.y = y ?? surfaceAt(x, z, heightAt(x, z) + 1.5).y;
  n.path = [];
  n.then = null;
}
function move(n, q, jump) {
  let s = q[1] === 'work' ? n.work : q[1];
  n.drives = q[1] === 'work' && n.id === 'ossan';
  if (n.rain) s = n.rain;
  if (tractor.driver === n && !n.drives) {
    tractor.driver = null;
    n.fly = n.held = false;
    n.seat = null;
    n.pose = 'idle';
    n.pos.set(tractor.x + 1.6, heightAt(tractor.x, tractor.z), tractor.z);
  } else if (n.drives && tractor.driver === n) return;
  const to = spot(n, s),
    here = [n.pos.x, n.pos.z],
    inside = n.pos.x > 900;
  n.hold(null);
  n.seat = null;
  n.pose = 'idle';
  n.stops = [];
  n.want = undefined;
  // 部屋の 中で はたらく 人
  if (inside || to[0] > 900) {
    if (to[0] > 900) {
      n.out = false;
      put(n, to[0], to[1], 0);
      n.face = n.want = n.home[2];
      arriveAt(n, s);
      return;
    }
    const d = ROOMS[ROOM_OF[n.id]].out;
    put(n, d[0], d[1]);
  }
  if (n.out) {
    n.out = false;
    const h = HOME[n.id]?.();
    if (h && n.was !== 'train') put(n, h[0], h[1]);
  }
  n.was = s;
  const y = s === n.work && n.y0 !== undefined ? n.y0 : undefined;
  if (jump || (!seen([n.pos.x, n.pos.z]) && !seen(to))) {
    put(n, to[0], to[1], y);
    arriveAt(n, s);
    return;
  }
  n.trip = { s, to, y };
  const kid = ['girl', 'yuta', 'saku'].includes(n.id),
    v = n.rain ? 3.4 : kid ? 3.2 : n.id === 'sanpo' ? 1.2 : 1.9;
  n.go(0, 0, v, () => arriveAt(n, s));
  n.path = route(here[0] > 900 ? n.pos.x : here[0], here[0] > 900 ? n.pos.z : here[1], to[0], to[1]);
}
const ROOM_OF = { part: 'super', kacho: 'hall', syacho: 'cars', ten: 'conbini', mom: 'home' };

/* ---------- 雨：かさを さす 人、のき下へ 走る 人 ---------- */
const RUN = ['jii', 'girl', 'yuta', 'saku', 'kantoku', 'gasu', 'shobo'],
  EAVES = [
    [21.5, -18.9, 0],
    [41, -18.9, 0],
    [GS.x - 1, GS.z - 3.5, Math.PI],
    [-29.7, -4.5, 0],
    [BB.x - 2, BB.z + 1.55, 0],
    [SC.x + 3, SC.z + 7.7, 0],
    [CH.x - 2, CH.z + 9.4, 0],
    [HA.x - 3, HA.z + 9.4, 0],
    [126, -30, 0],
    [-11.9, 23.2, Math.PI / 2]
  ],
  CLOTH = [0xe8eef2, 0x3a5a9a, 0xb03a4a, 0xe8eef2, 0x2f6b55, 0xd0a040, 0x5a4a8a];
let CANOPY = null;
function umbrella(i) {
  if (!CANOPY) {
    CANOPY = new THREE.SphereGeometry(0.74, 16, 5, 0, 6.2832, 0, 0.82);
    CANOPY.scale(1, 0.82, 1);
    // 骨と 骨の あいだの 布を すこし へこませる
    const P = CANOPY.attributes.position;
    for (let k = 0; k < P.count; k++) {
      const a = Math.atan2(P.getZ(k), P.getX(k)),
        r = Math.hypot(P.getX(k), P.getZ(k)),
        d = Math.abs(Math.cos(a * 4)) < 0.5 ? 1 - 0.07 * (r / 0.54) : 1;
      P.setXYZ(k, P.getX(k) * d, P.getY(k) - 0.61, P.getZ(k) * d);
    }
    CANOPY.computeVertexNormals();
  }
  const g = new THREE.Group(),
    clear = CLOTH[i % CLOTH.length] === 0xe8eef2,
    top = new THREE.Mesh(
      CANOPY,
      new THREE.MeshLambertMaterial({
        color: CLOTH[i % CLOTH.length],
        side: THREE.DoubleSide,
        transparent: clear,
        opacity: clear ? 0.5 : 1
      })
    ),
    bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.86, 6).translate(0, -0.42, 0),
      new THREE.MeshLambertMaterial({ color: 0xc8ccd0 })
    );
  top.castShadow = !clear;
  g.add(top, bar);
  return g;
}
const ARM = () => ({ ru: -0.72, rf: -1.72, ro: 0.02, ri: 0.16 });
function kasa(n, on) {
  if (!!n.kasa === on) return;
  n.kasa = on;
  if (on && !n.kasaM) {
    n.kasaM = umbrella(npcs.indexOf(n));
    n.kasaM.position.set(-0.13, n.rig.top + 0.3, 0.2);
    n.kasaM.rotation.x = -0.06;
    n.root.add(n.kasaM);
  }
  n.kasaM.visible = on;
  n.arms = on ? ARM : null;
  if (on) {
    n.hold(null);
    if (['hoe', 'mow', 'light', 'talk', 'wave', 'waveBig', 'fold', 'taiso'].includes(n.pose)) n.pose = 'idle';
  }
}
function rain(n) {
  const wet = weather.rain > 0.35 && !alert.on,
    out = n.pos.x < 900 && !n.out && !n.held && !n.ctrl && n.y0 === undefined;
  if (RUN.includes(n.id) || n.id === 'obaa') {
    const need = wet && out;
    if (need && !n.rain && !n.trip) {
      const e = EAVES.reduce((a, b) => (far([n.pos.x, n.pos.z], b) < far([n.pos.x, n.pos.z], a) ? b : a)),
        mate = npcs.filter(o => o.rain && o.rain.e === e).length;
      if (far([n.pos.x, n.pos.z], e) < 70) {
        const s = [st(e[0] + mate * 0.8, e[1], e[2], 'sky', { sec: 99 })];
        s.e = e;
        n.rain = s;
        move(n, slotOf(n));
      }
    } else if (!wet && n.rain) {
      n.rain = null;
      n.slot = null;
    }
    kasa(n, need && !n.rain && !(n.seat > 0));
  } else kasa(n, wet && out && !n.staff);
}

/* ---------- せりふ：おなじ 話を くりかえさない ---------- */
let won = 0;
function lines(n) {
  const T = TALK[n.id];
  if (!T) return null;
  const h = time.hour,
    k = h < 10 ? 'asa' : h < 16 ? 'hiru' : h < 19.3 ? 'yu' : 'yoru',
    now = [...(weather.rain > 0.35 ? T.ame : []), ...T[k]],
    tail = [...(life.ask[n.id] === 2 ? T.ato : []), ...(won && life.day - won < 2 ? WIN : [])],
    used = (n.used ||= new Set());
  for (const L of [now, tail, T.zutto].sort(() => Math.random() - 0.62)) {
    const q = L.filter(s => !used.has(s));
    if (q.length) {
      const s = pick(q);
      used.add(s);
      return [s];
    }
  }
  used.clear();
  return [pick(T.zutto)];
}
export const winDay = () => {
  won = life.day;
};

/* ---------- お願いごと ---------- */
const IDS = Object.keys(ASK),
  state = id => life.ask[id] || 0,
  doneN = () => IDS.filter(k => state(k) === 2).length;
export const asks = { ids: IDS, state, done: doneN };
// はじめは 4人。1つ かなえるごとに、たのむ 人が ふえる
const openTo = id => IDS.indexOf(id) < 3 + Math.min(life.day, 31) + doneN() * 2;
const FIND = { neko: { at: [-54, 20], n: 'ミケ' }, kaban: { at: [-12.4, 26.6], n: 'わすれものの かばん' } };
function ready(id) {
  const q = ASK[id];
  if (q.k === 'item') return A.have(q.v) > 0;
  if (q.k === 'bug') return A.bag.bugs.some(b => b.k === q.v);
  if (q.k === 'fish') return A.bag.fish.some(b => b.k === q.v);
  if (q.k === 'big') return A.bag.fish.some(b => b.cm >= q.v && b.k !== 'boot');
  if (q.k === 'game') return (A.log.game[q.v]?.m || 0) > 0;
  return state(id) === 3;
}
const near1 = id => {
  const n = who[id];
  if (!n) return null;
  if (n.out) return HOME[id]?.() || null;
  return n.pos.x > 900 ? ROOMS[ROOM_OF[id]].out.slice(0, 2) : [n.pos.x, n.pos.z];
};
const WHERE = {
  korokke: () => ROOMS.super.out.slice(0, 2),
  mugicha: () => ROOMS.super.out.slice(0, 2),
  bento: () => ROOMS.conbini.out.slice(0, 2),
  ramune: () => [28.8, -18.6],
  kabuto: () => A.where('g_mushi'),
  tento: () => null,
  higurashi: () => null,
  ayu: () => A.where('g_fish')
};
function askAt(id) {
  const q = ASK[id];
  if (ready(id)) return near1(id);
  if (q.k === 'go') return near1(q.v);
  if (q.k === 'find') return FIND[q.v].at;
  if (q.k === 'game') return A.where('g_' + q.v);
  if (q.k === 'big') return A.where('g_fish');
  return WHERE[q.v]?.() || null;
}
// 目標の 紙に のせる ぶん
const ENT = {};
export const askList = () =>
  IDS.filter(id => [1, 3].includes(state(id))).map(
    id => (ENT[id] ||= { id: 'ask_' + id, c: 'ask', q: ASK[id].n, h: '', at: () => askAt(id), now: () => true })
  );
const THX = ['ありがとう！　たすかったよ。', 'うわあ、ほんとに！？　ありがとう！', 'さすが。これ、おれいだよ。'];
function pay(id, n) {
  const q = ASK[id];
  life.ask[id] = 2;
  earn(q.y);
  saveLife();
  sfx('medal');
  sfx('yen');
  A.toast(q.n, `おれい ＋${q.y.toLocaleString()}円`, 3);
  say(n, pick(THX), 3);
  if (!n.ctrl && n.seat === null) {
    const p = n.pose;
    n.pose = 'bow';
    A.later(1.6, () => {
      if (n.pose === 'bow') n.pose = p;
    });
  }
  A.fun('ask');
  if (doneN() === IDS.length) {
    earn(5000);
    A.later(3.4, () => A.toast('村の みんなと ともだち', '＋5,000円', 5));
  }
}
export const whereIs = id => (id ? near1(id) : null);
// はなしかけた とき：'done'=とどけた（お礼を 言う）　'new'=たのみたい　'again'=まだ？
export function talkAsk(n) {
  if (alert.on) return false;
  // とどけもの：あいて が この人
  const g = IDS.find(id => state(id) === 1 && ASK[id].k === 'go' && ASK[id].v === n.id);
  if (g) {
    pay(g, n);
    return 'done';
  }
  const q = ASK[n.id],
    s = state(n.id);
  if (!q || s === 2 || (!s && !openTo(n.id))) return false;
  if (s && ready(n.id)) {
    if (q.k === 'item') A.take(q.v);
    const L = q.k === 'bug' ? A.bag.bugs : A.bag.fish;
    if (['bug', 'fish', 'big'].includes(q.k)) {
      const i = L.findIndex(b => (q.k === 'big' ? b.cm >= q.v && b.k !== 'boot' : b.k === q.v));
      L.splice(i, 1);
      A.saveBag();
    }
    pay(n.id, n);
    return 'done';
  }
  if (!s) return 'new';
  // 2回めからは、3回に 1回だけ くりかえす
  n.asked = (n.asked || 0) + 1;
  return n.asked % 3 === 1 ? 'again' : false;
}
// 「いいよ！」と 言った
export function accept(n) {
  life.ask[n.id] = 1;
  saveLife();
  sfx('page');
  A.goal('ask_' + n.id);
  if (ASK[n.id].k === 'find') lost();
}
/* 頭の 上の しるし：！=お願いが ある、○=わたせる */
const MARK = {};
function mark(k) {
  if (MARK[k]) return MARK[k];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = k === 'new' ? '#fffaf0' : '#ffd24a';
  g.beginPath();
  g.arc(32, 27, 23, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(24, 46);
  g.lineTo(32, 62);
  g.lineTo(40, 46);
  g.fill();
  g.fillStyle = '#c8402f';
  if (k === 'new') {
    g.fillRect(28.5, 13, 7, 17);
    g.beginPath();
    g.arc(32, 37, 4.2, 0, 7);
    g.fill();
  } else {
    g.lineWidth = 6;
    g.strokeStyle = '#c8402f';
    g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    g.moveTo(21, 28);
    g.lineTo(29, 36);
    g.lineTo(43, 19);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return (MARK[k] = new THREE.SpriteMaterial({ map: t, fog: false, transparent: true }));
}
// この人に いま 話すと、お願いごとが すすむ？ new=たのみたい ok=わたせる
export function wants(n) {
  if (alert.on || n.out) return null;
  const s = state(n.id);
  if (IDS.some(id => state(id) === 1 && ASK[id].k === 'go' && ASK[id].v === n.id) || (s && s !== 2 && ready(n.id)))
    return 'ok';
  return ASK[n.id] && !s && openTo(n.id) ? 'new' : null;
}
function signs(now) {
  const free = A.free();
  for (const n of npcs) {
    const d = Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z),
      k = free && n.root.visible && d < 42 && !(n.talkT > 0) ? wants(n) : null;
    if (!k) {
      if (n.sign) n.sign.visible = false;
      continue;
    }
    if (!n.sign) {
      n.sign = new THREE.Sprite();
      scene.add(n.sign);
    }
    n.sign.material = mark(k);
    n.sign.visible = true;
    const z = 0.42 + Math.min(0.5, d * 0.014);
    n.sign.scale.setScalar(z);
    n.sign.position.set(
      n.pos.x,
      n.root.position.y +
        (n.kasa ? n.rig.top + 0.75 : n.seat ? n.rig.top * 0.82 + 0.35 : n.rig.top + 0.36) +
        z * 0.3 +
        Math.sin(now * 2.4) * 0.035,
      n.pos.z
    );
  }
}
/* さがしもの */
const LOST = {};
function lost() {
  for (const [id, q] of Object.entries(ASK)) {
    if (q.k !== 'find') continue;
    const on = state(id) === 1;
    if (on && !LOST[id]) {
      const [x, z] = FIND[q.v].at;
      let g;
      if (q.v === 'neko') {
        const K = [];
        g = new THREE.Group();
        mkCat(
          {
            ball(r, c) {
              const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshLambertMaterial({ color: c }));
              K.push(m);
              return m;
            },
            objs: K,
            obj: o => g.add(o)
          },
          0xe8a050
        );
        g.scale.setScalar(1.3);
      } else {
        g = new THREE.Group();
        const m = new THREE.MeshLambertMaterial({ color: 0x6a3f22 }),
          a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.14), m),
          b = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 6, 12, 3.14), m);
        a.position.y = 0.16;
        b.position.y = 0.32;
        g.add(a, b);
      }
      g.position.set(x, surfaceAt(x, z, heightAt(x, z) + 1).y, z);
      g.rotation.y = 0.6;
      scene.add(g);
      LOST[id] = { g, q, t: 1 };
    } else if (!on && LOST[id]) {
      scene.remove(LOST[id].g);
      delete LOST[id];
    }
  }
}
function search(dt) {
  for (const id in LOST) {
    const L = LOST[id],
      d = Math.hypot(L.g.position.x - player.pos.x, L.g.position.z - player.pos.z);
    if (L.q.v === 'neko' && (L.t -= dt) < 0 && d < 40) {
      L.t = rr(2.5, 5);
      sfx('cat', Math.max(0.1, 1 - d / 40));
    }
    if (d < 1.7 && !alert.on) {
      life.ask[id] = 3;
      saveLife();
      sfx('caught');
      A.toast(FIND[L.q.v].n, 'みつけた！', 2.5);
      lost();
      return;
    }
  }
}

/* ---------- まい回の しごと ---------- */
let tick = 0,
  clock = -1;
export function initKurashi(s, api) {
  scene = s;
  A = api;
  PLAN = DAY();
  for (const [x, z] of DAI) {
    const m = model('bench', scene);
    m.position.set(x, heightAt(x, z), z);
    addBox(x, z, 1.8, 0.5, 0.9);
  }
  for (const n of npcs) {
    n.work = n.stops;
    n.seat0 = n.seat;
    if (props.platform && Math.abs(n.pos.y - props.platform.y) < 0.02 && ['ekiin', 'machi'].includes(n.id))
      n.y0 = props.platform.y;
    n.slip = PLAN[n.id] ? rr(-0.18, 0.18) : 0;
    n.lines0 = lines;
  }
  lost();
}
// 襲来・映像の まえに、家から みんなを よび出す
export function callOut() {
  for (const n of npcs) {
    n.trip = null;
    n.rain = null;
    kasaOff(n);
    if (n.out && !['machi', 'part', 'kacho', 'syacho'].includes(n.id)) {
      n.out = false;
      const h = HOME[n.id]?.();
      if (h) put(n, h[0], h[1]);
    }
    n.slot = null;
  }
}
const kasaOff = n => {
  if (n.kasa) kasa(n, false);
};
export function updateKurashi(dt, now, on) {
  if (on) signs(now);
  search(dt);
  if ((tick -= dt) > 0) return;
  tick = 0.4;
  if (alert.on) return;
  // 時間が とんだ とき（ねた・電車）は、みんな もう つぎの 場所に いる
  const t = life.day * 24 + time.hour,
    jump = clock < 0 || t - clock > 0.9 || t < clock - 0.01;
  clock = t;
  for (const n of npcs) {
    if (!PLAN[n.id] || busy(n) || (n.graveT === life.day && time.hour < 11)) continue;
    if (n.staff && ROOM_OF[n.id] === room.key && !jump) continue;
    rain(n);
    const s = slotOf(n);
    if (n.slot !== s && !(n.rain && !jump)) {
      if (jump) n.rain = null;
      n.slot = s;
      move(n, s, jump);
    } else if (n.trip && !seen([n.pos.x, n.pos.z]) && !seen(n.trip.to)) {
      const T = n.trip;
      put(n, T.to[0], T.to[1], T.y);
      arriveAt(n, T.s);
    }
  }
}
export const kurashiDbg = { PLAN: () => PLAN, route, HOME, move, slotOf, EAVES };
