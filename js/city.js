// 町づくり：お金を 出すと、田舎の 町が すこしずつ 都会に なる。襲来で こわれ、お金で なおす
import * as THREE from './three.js';
import { packed, dim } from './pack.js';
import { GEO, MAT, model } from './assets.js';
import { HOUSES, ROADS, PLACE } from './map.js';
import { heightAt } from './terrain.js';
import { placed, homes, inst, roadDist, trunks } from './world.js';
import { addBox, addCircle, addPlatform, freeArea, wallAt, blocked } from './physics.js';
import { pave, fell } from './ground.js';
import { cityLights, time } from './daynight.js';
import { player, cam, warpTo } from './player.js';
import { room, setRoom, fade } from './rooms.js';
import { life, earn, saveLife, DAYSEC } from './store.js';
import { spark, puff } from './fx.js';
import { sfx, jingle } from './audio.js';
import { toast } from './memories.js';
import { view } from './view.js';
import { moreCars } from './traffic.js';
import * as events from './events.js';
import { side } from './options.js';
import { every, later, stop } from './timer.js';

const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  N = Math.PI,
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  rr = (a, b) => a + Math.random() * (b - a),
  ease = t => t * t * (3 - 2 * t),
  yen = n => Math.round(n).toLocaleString() + '円';
const C = life.city,
  { hall: HA } = PLACE;
let scene, A, group;

/* ---------- 計画：[id, 名前, ねだん, ふえる 人口, 1日の 収入, せつめい, 家の番号＝ビルに 建てかえ, 大きな 建物] ---------- */
// 大きな 建物：[模型, x, z, 向き, 敷地の はば, おくゆき, 当たり判定の はば, おくゆき]
const P = (id, t, y, pop, inc, x, h = [], big = []) => ({ id, t, y, pop, inc, x, h, big });
export const PLAN = [
  P('ginza', '商店街の アーチと 街灯', 3000, 120, 300, '夜でも 明るい「ヒナタ銀座」に。'),
  P('bank', '日向銀行と 交番', 5000, 200, 600, '銀行が できる。おまわりさんも くる。', [70]),
  P('ekimae', '駅前の ビル 5けん', 8000, 900, 900, '古い家を ビルに 建てかえる。', [71, 72, 75, 76, 81]),
  P(
    'apart',
    'マンションの 町',
    15000,
    4200,
    1500,
    '北町に マンションを 11けん。',
    [45, 46, 47, 48, 49, 50, 51, 52, 36, 38, 39]
  ),
  P('asobi', 'ゲームセンターと レストラン', 18000, 800, 2200, '夜も あそべる 場所。', [74, 82, 83]),
  P('dept', 'ヒナタ百貨店', 25000, 1500, 3000, '駅前に 大きな デパート。', [], [['c_dept', 42, 31, 0, 35, 22, 34, 20]]),
  P(
    'office',
    'オフィス街',
    38000,
    9000,
    5000,
    '県道ぞいに ビルを 13けん。',
    [7, 6, 5, 4, 3, 24, 19, 28, 29, 27, 26, 73, 41]
  ),
  P('neon', 'ネオン街', 42000, 5200, 6000, '夜に 光る 看板の 町。', [14, 15, 16, 17, 18, 20, 21, 22, 23, 25]),
  P(
    'wheel',
    '大観覧車',
    50000,
    1800,
    6000,
    '川の そばで まわる。のれる！',
    [],
    [['c_wheelb', 206, 61, -1.3, 24, 24, 8, 4]]
  ),
  P(
    'tower',
    '日向タワー',
    80000,
    4000,
    9000,
    '高さ 128m。町の しるし。',
    [],
    [['c_tower', 56, 106, 0, 30, 30, 13, 13]]
  ),
  P(
    'manshon',
    'タワーマンション 3けん',
    90000,
    26000,
    12000,
    '27階だて。どの まどからも 山が 見える。',
    [],
    [
      ['c_tm', 84, 140, N, 25, 25, 21, 21],
      ['c_tm', 118, 147, N, 25, 25, 21, 21],
      ['c_tm', 133, -146, 0, 22, 25, 21, 21]
    ]
  ),
  P(
    'sky',
    '超高層ビルと 大都会',
    120000,
    52000,
    20000,
    'のこりの 家も ビルに。町は 大都会に なる。',
    [
      0, 1, 2, 8, 9, 10, 11, 30, 31, 32, 33, 34, 35, 37, 40, 42, 44, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65,
      66, 67
    ],
    [
      ['c_sa', 19, 97, N, 29, 25, 26, 22],
      ['c_sb', 75, -158, 0, 26, 26, 21, 21],
      ['c_sa', 205, 118, -N / 2, 27, 27, 22, 26]
    ]
  )
];
const RANK = ['田舎の 町', 'にぎやかな 町', '地方都市', '大きな 街', '大都会'],
  TOWN = ['日向町', '日向町', '日向市', '日向市', '大都会ヒナタ'],
  HOUSE_T = {
    c_pa: 'ビル',
    c_pb: 'ビル',
    c_zk: '雑居ビル',
    c_ma: 'マンション',
    c_mb: 'マンション',
    c_oa: 'オフィスビル',
    c_ob: 'オフィスビル',
    c_bank: '日向銀行',
    c_game: 'ゲームセンター',
    c_fami: 'レストラン こかげ',
    c_dept: 'ヒナタ百貨店',
    c_wheelb: '大観覧車',
    c_tower: '日向タワー',
    c_tm: 'タワーマンション',
    c_sa: '超高層ビル',
    c_sb: '超高層ビル'
  };
const MIX = {
    ekimae: ['c_pa', 'c_pb', 'c_zk'],
    apart: ['c_ma', 'c_mb', 'c_ma'],
    office: ['c_oa', 'c_ob', 'c_pb', 'c_pa'],
    neon: ['c_zk', 'c_zk', 'c_pa'],
    sky: ['c_mb', 'c_oa', 'c_ma', 'c_ob', 'c_pb'],
    asobi: ['c_game', 'c_fami', 'c_zk'],
    bank: ['c_bank']
  },
  BASE = { c_bank: [14.8, 8.6], c_game: [14.2, 9.6], c_fami: [14.6, 9.6] };
const has = id => C.done.includes(id);
C.done = C.done.filter(id => PLAN.some(p => p.id === id));
export const rank = () => Math.min(4, Math.floor(C.done.length / 3)),
  townName = () => TOWN[rank()],
  isBuilt = has,
  people = () => 1180 + PLAN.reduce((a, p) => a + (has(p.id) ? p.pop : 0), 0);
export const income = () =>
    Math.round(
      (PLAN.reduce((a, p) => a + (has(p.id) ? p.inc : 0), 0) * (1 - Math.min(0.6, C.broken.length * 0.06))) / 10
    ) * 10,
  boost = () => 1 + rank() * 0.5; // 町が 大きいほど、おこづかいも お礼も ふえる

/* ---------- まとめた 形の 一部を、消す・こわす・もどす ---------- */
const PX = new THREE.Vector3(),
  hash = (a, b) => {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
function grab(q) {
  const g = (q.b.mesh || q.b).geometry.attributes,
    p = g.position,
    c = g.color,
    i = q.a * 3,
    n = q.n * 3;
  // 位置は 3つずつ、色は 4つずつ ならんでいる
  if (!q.save) q.save = [p.array.slice(i, i + n), c.array.slice(q.a * 4, (q.a + q.n) * 4)];
  return [p, c, i, n];
}
function dirty(p, c, i, n) {
  p.addUpdateRange(i, n);
  c.addUpdateRange((i / 3) * 4, (n / 3) * 4);
  p.needsUpdate = c.needsUpdate = true;
}
function hideParts(L) {
  for (const q of L) {
    const [p, c, i, n] = grab(q);
    for (let k = i; k < i + n; k += 3) {
      p.array[k] = q.save[0][0];
      p.array[k + 1] = -60;
      p.array[k + 2] = q.save[0][2];
    }
    dirty(p, c, i, n);
  }
}
function restore(L) {
  for (const q of L)
    if (q.save) {
      const [p, c, i, n] = grab(q);
      p.array.set(q.save[0], i);
      c.array.set(q.save[1], q.a * 4);
      dirty(p, c, i, n);
    }
}
// 家は ぺしゃんこに、ビルは 上が くずれる
function crush(L, e) {
  const { x, z, y: g, h } = e,
    a = hash(x, z) * 6.28,
    lx = Math.cos(a),
    lz = Math.sin(a),
    low = h < 9,
    cut = g + h * 0.34;
  for (const q of L) {
    const [p, c, i, n] = grab(q),
      S = q.save[0],
      K = q.save[1];
    for (let k = 0; k < n; k += 3) {
      let X = S[k],
        Y = S[k + 1],
        Z = S[k + 2];
      const u = hash(Math.round(X * 0.8), Math.round(Z * 0.8)),
        v = hash(Math.round(Z * 1.3), Math.round(Y * 0.9) + 3);
      if (low) {
        const t = Math.max(0, Y - g);
        Y = g + t * (0.16 + u * 0.3);
        X += lx * t * 0.32 + (u - 0.5) * 0.9;
        Z += lz * t * 0.32 + (v - 0.5) * 0.9;
      } else if (Y > cut + (u - 0.5) * 5) {
        const t = Y - cut;
        Y = cut + (u - 0.5) * 5 + Math.min(4, t * 0.05) * v;
        X += lx * t * 0.05 + (v - 0.5) * 1.6;
        Z += lz * t * 0.05 + (u - 0.5) * 1.6;
      } else {
        X += (v - 0.5) * 0.5;
        Z += (u - 0.5) * 0.5;
      }
      p.array[i + k] = X;
      p.array[i + k + 1] = Y;
      p.array[i + k + 2] = Z;
      dim(c.array, ((i + k) / 3) * 4, K, (k / 3) * 4, 0.3 + v * 0.3);
    }
    dirty(p, c, i, n);
  }
}

/* ---------- 建物の リスト ---------- */
const H = new Map();
let L = []; // key → {key, n, x, z, y, ry, s, w, d, h, pid, parts}
const size = {};
const box = n =>
    (size[n] ||= GEO[n].reduce((b, g) => {
      g.geo.computeBoundingBox();
      return b.union(g.geo.boundingBox);
    }, new THREE.Box3())),
  facing = (x, z, w, d) =>
    [0, N / 2, N, -N / 2].reduce(
      (b, r) => {
        const q = (r % N ? w : d) / 2 + 3.2,
          k = roadDist(x + Math.sin(r) * q, z + Math.cos(r) * q);
        return k < b[0] ? [k, r] : b;
      },
      [99, 0]
    )[1];
function lots(p) {
  // 計画 p で たつ 建物
  const o = [];
  p.h.forEach((i, k) => {
    const e = homes[i],
      h = e.h,
      n = MIX[p.id][k % MIX[p.id].length],
      r = facing(h.x, h.z, h.w, h.d),
      t = r % N !== 0,
      [W, D] = BASE[n] || [9.7, 8.8],
      low = n === 'c_bank' || n === 'c_game' || n === 'c_fami',
      hw = h.w,
      hd = h.d,
      sy = low ? 1 : 0.88 + hash(i, 4) * 0.3;
    o.push({
      key: 'h' + i,
      i,
      n,
      x: h.x,
      z: h.z,
      y: e.g,
      ry: r,
      s: [(t ? hd : hw) / W, sy, (t ? hw : hd) / D],
      w: hw,
      d: hd,
      h: box(n).max.y * sy,
      pid: p.id
    });
  });
  p.big.forEach(([n, x, z, r, w, d, cw, cd], k) => {
    let y = -99;
    for (let a = -1; a <= 1; a += 0.5)
      for (let b = -1; b <= 1; b += 0.5) y = Math.max(y, heightAt(x + (a * w) / 2, z + (b * d) / 2));
    o.push({
      key: p.id + k,
      n,
      x,
      z,
      y: y + 0.14,
      ry: r,
      s: [1, 1, 1],
      w,
      d,
      cw,
      cd,
      h: box(n).max.y,
      pid: p.id,
      big: 1
    });
  });
  if (p.id === 'bank') {
    const [x, z, r] = KOBAN;
    o.push({
      key: 'koban',
      n: 'c_koban',
      x,
      z,
      y: heightAt(x, z) + 0.03,
      ry: r,
      s: [1, 1, 1],
      w: 5,
      d: 5,
      cw: 5,
      cd: 4,
      h: 3.5,
      pid: p.id,
      solid: 1
    });
  }
  if (p.id === 'ginza') {
    for (const [x, z, r] of [
      [1.9, -1.2, 0.12],
      [31, -9.4, N / 2],
      [76, -10.4, N / 2]
    ])
      o.push({
        key: 'arch' + x,
        n: 'c_arch',
        x,
        z,
        y: heightAt(x, z),
        ry: r,
        s: [1, 1, 1],
        h: 6.5,
        pid: p.id,
        deco: 5.4
      });
    for (const [x, z, r] of lampAt())
      o.push({
        key: 'lamp' + x + z,
        n: 'c_lamp',
        x,
        z,
        y: heightAt(x, z) + 0.05,
        ry: r,
        s: [1, 1, 1],
        h: 4.4,
        pid: p.id,
        deco: 0.01
      });
  }
  return o;
}
export const KOBAN = [-14, -18.6, N / 2];
function lampAt() {
  const o = [];
  for (const [n, x0, x1, z0, z1] of [
    ['県道（東）', 9, 128, -60, 20],
    ['県道（西）', -96, -5, -60, 20],
    ['駅前通り', -40, 20, 4, 68]
  ]) {
    const r = ROADS.find(q => q.name === n),
      l = r.line;
    let acc = 9,
      side = 1;
    for (let i = 1; i < l.length; i++) {
      const [a, b] = l[i - 1],
        [c, d] = l[i],
        q = Math.hypot(c - a, d - b) || 1;
      acc += q;
      if (acc < 15 || c < x0 || c > x1 || d < z0 || d > z1) continue;
      const nx = -(d - b) / q,
        nz = (c - a) / q,
        w = r.w / 2 + 1.5,
        x = c + nx * w * side,
        z = d + nz * w * side;
      if (roadDist(x, z) < 0.7 || wallAt(x, heightAt(x, z) + 1, z)) continue;
      o.push([+x.toFixed(2), +z.toFixed(2), Math.atan2(nx, nz)]);
      acc = 0;
      side = -side;
    }
  }
  return o;
}

/* ---------- 建てる（まとめて 1つの 形に して、軽くする） ---------- */
const M4 = new THREE.Matrix4(),
  M3 = new THREE.Matrix3(),
  Q = new THREE.Quaternion(),
  UP = V(0, 1, 0),
  lotG = new THREE.BoxGeometry(1, 1, 1);
const put = (e, f) => {
  M4.compose(V(e.x, e.y, e.z), Q.setFromAxisAngle(UP, e.ry), V(...e.s));
  for (const g of GEO[e.n]) f(g.geo, g.mat, M4);
  if (e.big) {
    const lo = heightAt(e.x, e.z) - 1.5;
    M4.compose(
      V(e.x, (e.y + lo) / 2, e.z),
      Q.setFromAxisAngle(UP, e.pid === 'wheel' ? 0 : e.ry),
      V(e.w, e.y - lo, e.d)
    );
    f(lotG, 'clean', M4, [0.34, 0.345, 0.35]);
  }
};
function rebuild() {
  for (const m of [...group.children]) {
    group.remove(m);
    m.geometry.dispose();
  }
  const B = new Map();
  for (const e of L) {
    e.parts = [];
    put(e, (geo, mat, m, t) => {
      const k = mat + '|' + Math.floor((e.x + 40) / 150) + ',' + Math.floor(e.z / 190);
      let b = B.get(k);
      if (!b) B.set(k, (b = { mat, n: 0, ni: 0, L: [] }));
      const n = geo.attributes.position.count;
      e.parts.push({ b, a: b.n, n });
      b.L.push([geo, m.clone(), t, b.n]);
      b.n += n;
      b.ni += geo.index ? geo.index.count : n;
    });
  }
  for (const b of B.values()) {
    const p = new Float32Array(b.n * 3),
      nn = new Float32Array(b.n * 3),
      u = new Float32Array(b.n * 2),
      c = new Float32Array(b.n * 3),
      ix = new Uint32Array(b.ni);
    let o = 0,
      j = 0;
    for (const [geo, m, t, base] of b.L) {
      const { position: P_, normal: N_, uv: U_, color: C_ } = geo.attributes;
      M3.getNormalMatrix(m);
      for (let i = 0; i < P_.count; i++, o++) {
        PX.fromBufferAttribute(P_, i)
          .applyMatrix4(m)
          .toArray(p, o * 3);
        PX.fromBufferAttribute(N_, i)
          .applyMatrix3(M3)
          .normalize()
          .toArray(nn, o * 3);
        if (U_) {
          u[o * 2] = U_.getX(i);
          u[o * 2 + 1] = U_.getY(i);
        }
        for (let k = 0; k < 3; k++)
          c[o * 3 + k] = t ? t[k] : C_ ? C_.array[i * C_.itemSize + k] * (C_.normalized ? 1 / 255 : 1) : 1;
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) ix[j++] = geo.index.getX(i) + base;
      else for (let i = 0; i < P_.count; i++) ix[j++] = base + i;
    }
    const g = packed(p, nn, u, c, ix);
    b.mesh = new THREE.Mesh(g, MAT[b.mat]);
    b.mesh.castShadow = b.mat !== 'glow';
    b.mesh.receiveShadow = true;
    group.add(b.mesh);
  }
  const l = [];
  for (const e of L) {
    const o = (a, h, b) => {
        const c = Math.cos(e.ry),
          s = Math.sin(e.ry);
        return [e.x + a * c + b * s, e.y + h, e.z - a * s + b * c];
      },
      li = (a, h, b, size, color, pool = 0) => {
        const [x, y, z] = o(a, h, b);
        l.push({ x, y, z, size, color, pool });
      };
    if (e.n === 'c_lamp') {
      li(-0.8, 3.9, 0, 4, 0xffd890);
      li(0.8, 3.9, 0, 4, 0xffd890);
    } else if (!e.deco) {
      const w = (e.cw || (e.ry % N ? e.d : e.w)) / 2,
        d = (e.cd || (e.ry % N ? e.w : e.d)) / 2;
      li(-w * 0.4, 2, d + 0.8, 9, 0xffe2b0);
      if (w > 5) li(w * 0.5, 2, d + 0.8, 9, 0xffe2b0);
      if (e.n === 'c_zk') li(0, 12, d + 0.5, 16, 0xff4a8a);
      if (e.h > 60) li(0, e.h, 0, 16, 0xff2a10);
    }
  }
  cityLights(l);
  for (const e of L) if (C.broken.includes(e.key)) crush(e.parts, e);
}
const solid = new Set();
function prepare(e) {
  // 古い家・草・木を どかし、当たり判定を つける
  if (solid.has(e.key)) return;
  solid.add(e.key);
  if (e.i !== undefined) {
    const q = homes[e.i];
    hideParts(q.L.flatMap(o => o.parts));
    q.box.top = e.h;
    return;
  }
  if (e.deco) {
    if (e.deco > 1)
      for (const s of [-1, 1]) addCircle(e.x + Math.cos(e.ry) * s * e.deco, e.z - Math.sin(e.ry) * s * e.deco, 0.28);
    else addCircle(e.x, e.z, 0.14);
    return;
  }
  const inn = (x, z, m = 0.6) => Math.abs(x - e.x) < e.w / 2 + m && Math.abs(z - e.z) < e.d / 2 + m;
  freeArea(e.x, e.z, e.w, e.d);
  for (const o of placed)
    if (!o.gone && inn(o.x, o.z, 0) && !/^(pole|lamp|signal|manhole)$/.test(o.name)) {
      o.gone = 1;
      hideParts(o.parts);
    }
  const m = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const { m: I, g } of inst)
    g.forEach((t, i) => {
      if (!inn(t.x, t.z)) return;
      I.setMatrixAt(i, m);
      I.instanceMatrix.needsUpdate = true;
    });
  fell(t => inn(t.x, t.z, 2));
  for (let i = trunks.length - 1; i >= 0; i--) if (inn(trunks[i].x, trunks[i].z, 2)) trunks.splice(i, 1);
  if (e.big) {
    addPlatform(e.x, e.z, e.w, e.d, e.y, 'stone', e.pid === 'wheel' ? 0 : e.ry);
  }
  if (e.n === 'c_tower') {
    addBox(e.x, e.z, 12, 12, 5.4);
    for (const a of [-1, 1]) for (const b of [-1, 1]) addCircle(e.x + a * 14.2, e.z + b * 14.2, 1, 30);
  } else if (e.n === 'c_wheelb') {
    const c = Math.cos(e.ry),
      s = Math.sin(e.ry);
    addBox(e.x + 8 * c + 4 * s, e.z - 8 * s + 4 * c, 7, 3.4, 4, -99, 99, e.ry);
    for (const a of [-1, 1])
      for (const b of [-3, 3]) addCircle(e.x + 8.3 * a * c + b * s, e.z - 8.3 * a * s + b * c, 0.6, 20);
  } else addBox(e.x, e.z, e.cw, e.cd, e.h, -99, 99, e.ry);
}
let wheel = null;
const GC = [
  [1, 0.35, 0.35],
  [1, 0.75, 0.2],
  [0.4, 0.85, 0.45],
  [0.3, 0.65, 1],
  [0.85, 0.5, 1],
  [1, 0.55, 0.75]
];
function wheelOn() {
  const e = H.get('wheel0');
  if (!e || wheel) return;
  const g = new THREE.Group(),
    w = model('c_wheel', g);
  w.position.y = 20.5;
  g.position.set(e.x, e.y, e.z);
  g.rotation.y = e.ry;
  const G = [];
  for (let i = 0; i < 16; i++) {
    const c = model('c_gond', g);
    c.children.forEach(m => {
      if (m.material === MAT.gloss) {
        m.material = m.material.clone();
        m.material.color.setRGB(...GC[i % 6]);
      }
      m.castShadow = false;
    });
    G.push(c);
  }
  scene.add(g);
  wheel = { g, w, G, a: 0, e };
}
function add(p) {
  const o = lots(p);
  for (const e of o) {
    H.set(e.key, e);
    L.push(e);
  }
  return o;
}

/* ---------- こわれた 家 ---------- */
const junk = new Map();
let smokeT = 0;
// こわれる ことが ある もの：まだ 建てかえて いない 家と、建てた ビル
const target = k =>
  H.get(k) ||
  (k[0] === 'h' &&
    homes[+k.slice(1)] &&
    (e => ({
      key: k,
      home: 1,
      x: e.h.x,
      z: e.h.z,
      y: e.g,
      w: e.h.w,
      d: e.h.d,
      h: e.h.fl > 1 ? 7 : 4.5,
      parts: e.L.flatMap(o => o.parts)
    }))(homes[+k.slice(1)])) ||
  null;
const NAMES = [
  '田中',
  '佐藤',
  '山本',
  '木村',
  '林',
  '清水',
  '小川',
  '大野',
  '森',
  '石田',
  '原',
  '松本',
  '谷口',
  '岡',
  '西村',
  '中島'
];
export const nameOf = k => {
  const e = target(k);
  return !e ? '家' : e.home ? NAMES[+k.slice(1) % 16] + 'さんの 家' : HOUSE_T[e.n] || 'たてもの';
};
export const cost = k => {
  const e = target(k);
  return !e
    ? 0
    : e.home
      ? 800
      : e.big
        ? Math.round((PLAN.find(p => p.id === e.pid).y * 0.12) / 100) * 100
        : 1200 + 600 * rank();
};
function junkOn(k) {
  const e = target(k);
  if (!e || junk.has(k)) return;
  const g = new THREE.Group(),
    r = model('c_rub', g);
  r.scale.set(e.w / 8.4, e.home ? 1 : 1.5, e.d / 7.4);
  r.rotation.y = hash(e.x, 3) * 0.4;
  if (!e.big) {
    const t = model('c_tape', g);
    t.scale.set(e.w + 1.6, 1, e.d + 1.6);
  }
  g.position.set(e.x, e.y + 0.02, e.z);
  scene.add(g);
  junk.set(k, { g, e });
}
const junkOff = k => {
  const j = junk.get(k);
  if (j) {
    scene.remove(j.g);
    junk.delete(k);
  }
};
export const broken = () => C.broken;
export const marks = () =>
    C.broken
      .map(k => {
        const e = target(k);
        return e ? [e.x, e.z] : null;
      })
      .filter(Boolean),
  boxes = () => L.filter(e => !e.deco).map(e => [e.x, e.z, e.cw || e.w, e.cd || e.d, e.big ? e.ry : 0, e.h]);
// near の 近くの 建物を 1つ こわす。こわれた 名前を かえす
export function smash(near, quiet) {
  const ok = [
    ...homes.map((e, i) => (e.isHome ? null : 'h' + i)),
    ...L.filter(e => e.big && e.pid !== 'wheel').map(e => e.key)
  ]
    .filter(k => k && !C.broken.includes(k))
    .map(target);
  if (!ok.length || C.broken.length > 23) return null;
  const p = near || player.pos,
    S = ok
      .map(e => [
        Math.hypot(e.x - p.x, e.z - p.z) * rr(0.8, 1.5) +
          (Math.hypot(e.x - player.pos.x, e.z - player.pos.z) < e.w / 2 + 9 ? 200 : 0),
        e
      ])
      .sort((a, b) => a[0] - b[0]),
    e = S[0][1];
  C.broken.push(e.key);
  saveLife();
  crush(e.parts, e);
  junkOn(e.key);
  const hb = e.i !== undefined || e.home ? homes[+e.key.slice(1)].box : null;
  if (hb) hb.top = Math.max(2, e.h * 0.3);
  if (!quiet) boomAt(e);
  return { n: nameOf(e.key), x: e.x, z: e.z, e };
}
function boomAt(e) {
  const h = Math.min(e.h, 26);
  for (let i = 0; i < 26; i++)
    puff(
      e.x + rr(-0.6, 0.6) * e.w,
      e.y + rr(0.2, 1) * h * 0.7,
      e.z + rr(-0.6, 0.6) * e.d,
      rr(2, 4.5),
      rr(1.2, 2.6),
      i % 3 ? 0x9a8c78 : 0x5a5048
    );
  for (let i = 0; i < 60; i++)
    spark(
      e.x + rr(-0.4, 0.4) * e.w,
      e.y + rr(0.2, 0.8) * h,
      e.z + rr(-0.4, 0.4) * e.d,
      rr(-9, 9),
      rr(3, 15),
      rr(-9, 9),
      [0x6a5038, 0x50545a, 0xff9a40][i % 3],
      rr(0.8, 2),
      rr(0.14, 0.5),
      12
    );
  const d = Math.hypot(e.x - player.pos.x, e.z - player.pos.z);
  sfx('crash', clamp(1.4 - d / 130, 0.35, 1.2));
  sfx('boom', clamp(1.1 - d / 150, 0.25, 1));
  player.shake = Math.max(player.shake, clamp(0.6 - d / 160, 0.1, 0.5));
}
function fix(k, quiet) {
  const e = target(k);
  C.broken = C.broken.filter(q => q !== k);
  life.city.broken = C.broken;
  junkOff(k);
  if (!e) return;
  restore(e.parts);
  const hb = e.i !== undefined || e.home ? homes[+k.slice(1)].box : null;
  if (hb) hb.top = e.h;
  if (quiet) return;
  for (let i = 0; i < 12; i++)
    puff(e.x + rr(-0.6, 0.6) * e.w, e.y + rr(0.2, 2), e.z + rr(-0.6, 0.6) * e.d, 1.8, 1, 0xd8d0c0);
  for (let i = 0; i < 40; i++)
    spark(
      e.x + rr(-0.5, 0.5) * e.w,
      e.y + rr(1, Math.min(e.h, 14)),
      e.z + rr(-0.5, 0.5) * e.d,
      rr(-2, 2),
      rr(1, 6),
      rr(-2, 2),
      0xffe27a,
      1.1,
      0.16
    );
}
export function repair(k) {
  const y = cost(k);
  if (life.yen < y) {
    toast('お金が たりない', `なおすには ${yen(y)} かかる。`, 3);
    return;
  }
  earn(-y);
  sfx('yen');
  player.lock = true;
  player.pose = 'pray';
  const n = nameOf(k);
  let i = 0;
  const t = every(0.26, () => {
    sfx('can', 0.9 + (i % 2) * 0.2);
    const e = target(k);
    for (let j = 0; j < 8; j++)
      spark(
        e.x + rr(-0.4, 0.4) * e.w,
        e.y + rr(0.5, 3),
        e.z + rr(-0.4, 0.4) * e.d,
        rr(-3, 3),
        rr(2, 6),
        rr(-3, 3),
        0xffd070,
        0.5,
        0.1,
        9
      );
    if (++i < 6) return;
    stop(t);
    player.lock = false;
    player.pose = null;
    fix(k);
    saveLife();
    A.fun('fix');
    jingle();
    toast(`${n}が なおった！`, 'トンテンカン。まえより ちょっと じょうぶに なった。', 3.5);
  });
}
function repairAll() {
  const y = C.broken.reduce((a, k) => a + cost(k), 0);
  if (life.yen < y) return;
  earn(-y);
  sfx('yen');
  const n = C.broken.length;
  for (const k of [...C.broken]) fix(k, true);
  saveLife();
  A.fun('fix');
  jingle();
  toast(`${n}けん、ぜんぶ なおした！`, '大工さんたちが 一晩で やってくれました。', 4);
}
const nearBroken = p => {
  let b = null,
    r = 4.2;
  for (const k of C.broken) {
    const e = target(k);
    if (!e) continue;
    const d = Math.max(Math.abs(p.x - e.x) - e.w / 2, Math.abs(p.z - e.z) - e.d / 2);
    if (d < r) {
      r = d;
      b = k;
    }
  }
  return b;
};

/* ---------- 町づくりの 画面 ---------- */
export function openTown() {
  A.sawTown?.();
  const r = rank(),
    now = PLAN.slice(r * 3, r * 3 + 3).filter(p => !has(p.id)),
    nx = PLAN[r * 3 + 3],
    n = C.broken.length,
    sum = C.broken.reduce((a, k) => a + cost(k), 0);
  A.menu(
    '町づくり',
    `<div class="town"><b>${TOWN[r]}</b><span>${RANK[r]}</span><div class="tb">${PLAN.map((p, i) => `<i class="${has(p.id) ? 'on' : ''}${i % 3 === 2 ? ' g' : ''}"></i>`).join('')}</div><p>人口 <em>${people().toLocaleString()}</em>人　町から 1日 <em>${income().toLocaleString()}</em>円${n ? `　<u>こわれた 建物 ${n}けん</u>` : ''}</p></div>`,
    [
      ...(n
        ? [
            [
              `こわれた ${n}けんを ぜんぶ なおす`,
              yen(sum),
              life.yen >= sum && !events.busy(),
              repairAll,
              '家が こわれていると、町の 収入が へる。'
            ]
          ]
        : []),
      ...now.map(p => [
        p.t,
        yen(p.y),
        life.yen >= p.y && !events.busy(),
        () => build(p),
        `${p.x}　人口＋${p.pop.toLocaleString()}　1日＋${yen(p.inc)}`
      ]),
      ...(nx
        ? [
            [
              `つぎは「${RANK[r + 1]}」`,
              `あと ${now.length}こ`,
              false,
              () => {},
              `${PLAN.slice(r * 3 + 3, r * 3 + 6)
                .map(p => p.t)
                .join('・')}`
            ]
          ]
        : []),
      ...(now.length || nx
        ? []
        : [['大都会 ヒナタ、かんせい！', '', false, () => {}, 'もう これ以上は 大きく なれません。']])
    ]
  );
}
function build(p) {
  earn(-p.y);
  C.put += p.y;
  C.done.push(p.id);
  life.city.done = C.done;
  saveLife();
  sfx('yen');
  A.fun('town');
  const up = C.done.length % 3 === 0;
  fade(() => {
    if (room.key) {
      const o = [HA.x - 10, HA.z + 15.5];
      setRoom(null);
      warpTo(o[0], o[1]);
    }
    A.setMode(works(p, up));
  });
}
// 工事の 映像：クレーン → ビルが つぎつぎに のびる → 空から ながめる
function works(p, up) {
  let t = 0,
    O = [],
    K = [],
    done = false,
    c,
    R,
    from,
    text = '';
  const cap = s => {
      if (s === text) return;
      text = s;
      $('cap').textContent = s;
      $('cap').classList.remove('in');
      void $('cap').offsetWidth;
      $('cap').classList.add('in');
    },
    T0 = 1.5,
    T1 = 5.6,
    T2 = 9.2;
  return {
    film: true,
    calm: true,
    label: () => '',
    bgm: 'asobi',
    enter() {
      player.lock = true;
      player.hide = false;
      $('app').classList.add('film');
      O = add(p);
      const big = O.filter(e => !e.deco),
        F = big.length ? big : O;
      if (p.id === 'sky') F.splice(0, F.length, ...F.filter(e => e.big));
      c = F.reduce((a, e) => a.add(V(e.x, e.y, e.z)), V(0, 0, 0)).divideScalar(F.length);
      R = Math.min(62, Math.max(12, ...F.map(e => Math.hypot(e.x - c.x, e.z - c.z) + (e.w || 2) / 2)));
      const top = p.id === 'wheel' ? 38 : Math.max(...F.map(e => e.h));
      if (p.id === 'wheel') R = 19;
      if (p.id === 'ginza') {
        c.set(4, heightAt(4, -4), -4);
        R = 15;
      }
      if (p.id === 'sky') {
        c.set(30, heightAt(30, 20), 10);
        R = 118;
      }
      if (p.id === 'manshon') {
        c.set(100, heightAt(100, 130), 132);
        R = 46;
      }
      const D = Math.max(R * 1.25 + 16, top * 1.05 + 14);
      let b = null;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 6.283,
          x = c.x + Math.sin(a) * D,
          z = c.z + Math.cos(a) * D,
          y = heightAt(x, z);
        let q = Math.abs(Math.sin(a) * 0.6 + Math.cos(a) * 0.8 - 1) + (y - c.y) * 0.03;
        for (let da = -0.28; da < 0.3; da += 0.07)
          for (const k of [0.9, 1, 1.05])
            if (
              blocked(
                c.x + Math.sin(a + da) * D * k,
                c.y + 5 + top * 0.12 + (da + 0.28) * 9,
                c.z + Math.cos(a + da) * D * k
              )
            )
              q += 2;
        for (const da of [-0.27, 0, 0.27])
          for (let k = 0.25; k < 1.06; k += 0.08) {
            const X = c.x + Math.sin(a + da) * D * k,
              Z = c.z + Math.cos(a + da) * D * k;
            if (blocked(X, c.y + 3 + k * (6 + top * 0.28), Z)) q += 0.2;
            if (k > 0.4)
              for (const e of O)
                if (e.w > 2 && e.h > 9 && Math.abs(X - e.x) < e.w / 2 + 3 && Math.abs(Z - e.z) < e.d / 2 + 3) q += 0.15;
          }
        if (p.id === 'sky') q = Math.abs(Math.atan2(Math.sin(a + 1), Math.cos(a + 1)));
        if (p.id === 'wheel') {
          const w = a - O[0].ry - 0.5;
          q = Math.abs(Math.atan2(Math.sin(w), Math.cos(w)));
        }
        if (!b || q < b[0]) b = [q, a];
      }
      from = { a: b[1], D, top };
      K = O.map((e, i) => {
        const g = new THREE.Group();
        put({ ...e, y: 0, x: 0, z: 0, ry: 0, big: 0 }, (geo, mat, m) => {
          const o = new THREE.Mesh(geo, MAT[mat]);
          o.castShadow = mat !== 'glow';
          o.receiveShadow = true;
          o.applyMatrix4(m);
          g.add(o);
        });
        g.position.set(e.x, e.y, e.z);
        g.rotation.y = e.ry;
        g.visible = false;
        scene.add(g);
        return { e, g, t: T0 + ((T1 - T0 - 1.1) * i) / Math.max(1, O.length - 1 || 1), on: 0 };
      });
      if (O.length === 1) K[0].t = T0;
      const cr = F.slice(0, 6).filter((e, i) => i % 2 === 0 && !e.deco);
      this.cr = cr.map(e => {
        const g = model('crane', scene);
        g.position.set(e.x + e.w / 2 + 1, e.y, e.z - e.d / 2);
        g.scale.setScalar(clamp(e.h / 26, 0.8, 3));
        return g;
      });
      cap(`${p.t}、工事 かいし！`);
      sfx('taiko', 0.8);
      pave(O.filter(e => e.big).map(e => [e.x, e.z, e.w + 1, e.d + 1]));
    },
    exit() {
      for (const k of K) scene.remove(k.g);
      for (const g of this.cr) scene.remove(g);
      $('app').classList.remove('film');
      $('cap').textContent = '';
      for (const e of O) prepare(e);
      rebuild();
      wheelOn();
      cars();
      cam.pitch = 0.14;
      const q = player.pos;
      for (const e of O)
        if (!e.deco && Math.abs(q.x - e.x) < e.w / 2 + 0.5 && Math.abs(q.z - e.z) < e.d / 2 + 0.5) {
          warpTo(HA.x - 10, HA.z + 15.5);
          break;
        }
      if (up) later(0.5, () => levelUp());
      else toast(`${p.t}が できた！`, `人口 ${people().toLocaleString()}人　町から 1日 ${yen(income())}`, 5);
      saveLife();
    },
    act() {
      if (t > 0.6) t = T2 + 1;
    },
    update(dt) {
      t += dt;
      for (const k of K) {
        const q = clamp((t - k.t) / 1.1);
        if (q <= 0) continue;
        const e = k.e;
        if (!k.on) {
          k.on = 1;
          prepare(e);
          k.g.visible = true;
          sfx(e.deco ? 'can' : 'stomp', 0.8);
          const n = e.deco ? 2 : 9;
          for (let i = 0; i < n; i++)
            puff(
              e.x + rr(-0.6, 0.6) * (e.w || 1),
              e.y + rr(0.2, 2),
              e.z + rr(-0.6, 0.6) * (e.d || 1),
              e.big ? 5 : 2.6,
              1.5,
              0xc8bca8
            );
        }
        const s = q < 1 ? 1 - Math.pow(1 - q, 3) * Math.cos(q * 9) : 1;
        k.g.scale.set(1, Math.max(0.01, s), 1);
        if (q >= 1 && e.n === 'c_wheelb') wheelOn();
      }
      this.cr.forEach((g, i) => {
        g.rotation.y = Math.sin(t * 0.9 + i * 2) * 1.5;
        g.visible = t < T1 + 0.5;
      });
      if (!done && t > T1) {
        done = true;
        cap(`「${p.t}」かんせい！`);
        jingle();
        sfx('cheer');
        for (let j = 0; j < 7; j++)
          later((j * 330) / 1000, () => {
            const x = c.x + rr(-0.7, 0.7) * R,
              y = c.y + Math.min(60, from.top) + rr(4, 14),
              z = c.z + rr(-0.7, 0.7) * R;
            for (let i = 0; i < 46; i++) {
              const a = rr(0, 6.28),
                b = rr(-1, 1),
                v = rr(7, 12);
              spark(
                x,
                y,
                z,
                Math.cos(a) * v * Math.sqrt(1 - b * b),
                b * v,
                Math.sin(a) * v * Math.sqrt(1 - b * b),
                [0xff6a90, 0xffd84a, 0x6ad8ff, 0x9aff8a][j % 4],
                rr(1, 1.8),
                0.5,
                5
              );
            }
            sfx('boom', 0.25);
          });
      }
      const k = ease(clamp(t / T2)),
        a = from.a + (k - 0.5) * 0.55,
        d = from.D * (1 - 0.12 * k),
        y = c.y + 5 + from.top * 0.12 + k * (8 + from.top * 0.3);
      eye.position.set(
        c.x + Math.sin(a) * d,
        Math.max(y, heightAt(c.x + Math.sin(a) * d, c.z + Math.cos(a) * d) + 3),
        c.z + Math.cos(a) * d
      );
      eye.lookAt(c.x, c.y + from.top * (0.24 + k * 0.12), c.z);
      if (eye.fov !== 54) {
        eye.fov = 54;
        eye.updateProjectionMatrix();
      }
      if (t > T2) A.end();
    }
  };
}
function levelUp() {
  const r = rank();
  jingle();
  sfx('cheer');
  A.card(
    `<small>町が 大きくなった</small><div class="town up"><h3>${RANK[r]}</h3><b>${TOWN[r]}</b><p>人口 <em>${people().toLocaleString()}</em>人　町から 1日 <em>${income().toLocaleString()}</em>円<br>ゲームの おこづかいと 襲来の お礼が <em>${boost()}ばい</em>に！</p></div>`,
    'やった！'
  );
}

/* ---------- 大観覧車に のる ---------- */
const ride = () => {
  let t = 0;
  const e = wheel.e,
    R = 17,
    T = 46;
  return {
    film: false,
    calm: true,
    label: () => 'おりる',
    ride: true,
    hint: side('右がわを なぞって、町を 見わたそう'),
    enter() {
      player.lock = true;
      player.hide = true;
      earn(-600);
      sfx('chime');
      A.fun('kanran');
      cam.yaw = Math.atan2(-e.x, -e.z) + N;
      cam.pitch = 0.12;
    },
    exit() {
      player.hide = false;
      const d = V(3, 0, 8).applyAxisAngle(UP, e.ry);
      warpTo(e.x + d.x, e.z + d.z, e.ry, e.y);
    },
    act() {
      A.end();
    },
    update(dt) {
      t += dt;
      const a = -N / 2 + (t / T) * 6.283,
        c = V(R * Math.cos(a), 20.5 + R * Math.sin(a) - 1.35, 0).applyAxisAngle(UP, e.ry);
      eye.position.set(e.x + c.x, e.y + c.y, e.z + c.z);
      const y = cam.yaw + N,
        q = -(cam.pitch - 0.1) * 0.8;
      eye.lookAt(
        eye.position.x + Math.sin(y) * Math.cos(q),
        eye.position.y + Math.sin(q) - 0.06,
        eye.position.z + Math.cos(y) * Math.cos(q)
      );
      if (eye.fov !== 60) {
        eye.fov = 60;
        eye.updateProjectionMatrix();
      }
      wheel.g.visible = false;
      if (t > T) A.end();
    }
  };
};
export const wheelAt = () => {
  const e = H.get('wheel0');
  if (!e) return null;
  const d = V(8, 0, 7.6).applyAxisAngle(UP, e.ry);
  return [e.x + d.x, e.z + d.z];
};
export const citySpots = at => {
  const b = [HA.x - 12.5, HA.z + 11.2];
  return [
    { x: b[0], z: b[1], k: null, icon: 'flag', ok: at(b[0], b[1], 2.4), label: '町づくりの 計画', go: openTown },
    {
      x: 0,
      z: 0,
      k: null,
      hide: 1,
      ok: p => !room.key && !events.busy() && !!nearBroken(p),
      label: () => {
        const k = nearBroken(player.pos);
        return k ? `なおす（${yen(cost(k))}）` : '';
      },
      go: () => {
        const k = nearBroken(player.pos);
        if (k) repair(k);
      }
    },
    {
      x: 0,
      z: 0,
      k: null,
      hide: 1,
      ok: p => {
        const q = !room.key && wheelAt();
        return !!q && Math.hypot(p.x - q[0], p.z - q[1]) < 3;
      },
      label: '観覧車に のる（600円）',
      go: () => (life.yen < 600 ? toast('大観覧車', '600円 たりない。', 2.5) : A.setMode(ride()))
    }
  ];
};
export const boardAt = [HA.x - 12.5, HA.z + 9.6];

/* ---------- はじめ・まいフレーム ---------- */
let eye,
  nCar = 0,
  told = false;
function cars() {
  const n = [0, 1, 3, 5, 8][rank()];
  if (n > nCar) {
    moreCars(n - nCar);
    nCar = n;
  }
}
export function initCity(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
  group = new THREE.Group();
  s.add(group);
  for (const id of C.done) {
    const p = PLAN.find(q => q.id === id);
    add(p);
  }
  const big = L.filter(e => e.big);
  pave(big.map(e => [e.x, e.z, e.w + 1, e.d + 1]));
  for (const e of L) prepare(e);
  rebuild();
  wheelOn();
  cars();
  C.broken = C.broken.filter((k, i, a) => target(k) && a.indexOf(k) === i);
  life.city.broken = C.broken;
  for (const k of C.broken) {
    const e = target(k);
    if (e.home) {
      crush(e.parts, e);
      homes[+k.slice(1)].box.top = 2;
    }
    junkOn(k);
  }
  if (!C.paid) C.paid = life.day;
  group.visible = true;
  {
    const [x, z] = boardAt,
      g = new THREE.Group(),
      c = document.createElement('canvas');
    c.width = 384;
    c.height = 224;
    const q = c.getContext('2d');
    q.fillStyle = '#f6efdc';
    q.fillRect(0, 0, 384, 224);
    q.fillStyle = '#c8281c';
    q.fillRect(0, 0, 384, 62);
    q.fillStyle = '#fff';
    q.font = '900 42px sans-serif';
    q.textAlign = 'center';
    q.fillText('町づくり 計画', 192, 46);
    q.fillStyle = '#48566a';
    for (let i = 0; i < 9; i++) {
      const h = 30 + ((i * 37) % 90);
      q.fillRect(26 + i * 38, 200 - h, 30, h);
      q.fillStyle = i % 2 ? '#48566a' : '#7c90a8';
    }
    q.fillStyle = '#3a7a3a';
    q.fillRect(0, 200, 384, 24);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), new THREE.MeshLambertMaterial({ map: t }));
    m.position.set(0, 1.55, 0.06);
    const w = new THREE.MeshLambertMaterial({ color: 0x6a4a2c }),
      b = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.55, 0.08), w);
    b.position.y = 1.55;
    g.add(m, b);
    for (const s_ of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), w);
      l.position.set(s_ * 1.1, 1.1, -0.05);
      g.add(l);
    }
    g.traverse(o => {
      o.castShadow = o.receiveShadow = true;
    });
    g.position.set(x, heightAt(x, z), z);
    s.add(g);
    addBox(x, z, 2.5, 0.3, 2.2);
  }
}
export function updateCity(dt, now, camera, quiet) {
  const out = (A.filming() ? 0 : player.pos.x) < 900;
  group.visible = out;
  for (const { g } of junk.values()) g.visible = out;
  if (wheel) {
    const riding = A.mode()?.ride;
    wheel.g.visible = out && !(riding && player.hide);
    wheel.a += dt * 0.07;
    wheel.w.rotation.z = wheel.a;
    wheel.G.forEach((c, i) => {
      const a = wheel.a + (i / 16) * 6.283;
      c.position.set(17 * Math.cos(a), 20.5 + 17 * Math.sin(a), 0);
    });
  }
  if ((smokeT -= dt) < 0 && out) {
    smokeT = 0.22;
    for (const { e } of junk.values())
      if (Math.hypot(e.x - camera.position.x, e.z - camera.position.z) < 90 && Math.random() < 0.6)
        puff(
          e.x + rr(-0.3, 0.3) * e.w,
          e.y + rr(1, 2) + (e.home ? 0 : e.h * 0.3),
          e.z + rr(-0.3, 0.3) * e.d,
          rr(1, 2.2),
          rr(1.6, 3),
          0x4a4844
        );
  }
  if (!told && quiet && !C.done.length && life.yen >= 3000) {
    told = true;
    toast('お金が たまった！', 'メニュー →「町づくり」で、この 田舎を 都会に できる。役場の まえの 看板からも。', 7);
  }
  if (C.paid < life.day && quiet) {
    const k = Math.min(1, C.sec / DAYSEC),
      y = Math.round((income() * k) / 10) * 10;
    C.paid = life.day;
    C.sec = 0;
    C.heat = Math.max(0, C.heat - 1);
    saveLife();
    if (y > 0) {
      earn(y);
      later(2.6, () => {
        sfx('yen');
        toast(
          `町から ＋${yen(y)}`,
          k > 0.95
            ? `${townName()}の 1日ぶんの 収入が、町を つくった きみに とどいた。`
            : `きのう 町を 歩いた 時間の ぶん（${Math.round(k * 100)}%）。もっと 遊ぶと、もっと 入る。`,
          5
        );
      });
    }
  }
}
// 町の 人の ひとこと（町が かわると、話も かわる）
const TALK = {
  1: ['街灯が ついてから、夜道が こわく なくなったねえ。', 'アーチ、りっぱだねえ。くぐりたくて 3往復した。'],
  2: [
    'エレベーターって、どこを ひっぱるの？',
    '「市」に なったから、ハンコ ぜんぶ 作りなおし。',
    'マンションの 人に、なすを くばってるの。'
  ],
  3: [
    'ネオンが まぶしくて、にわとりが 朝と まちがえるの。',
    'うちの 田んぼの 上、影が ビルの かたちなんだ。',
    '満員電車って、はじめて 乗ったよ。たのしいね。'
  ],
  4: [
    'むかしは ここ、ぜんぶ 田んぼ だったのよ。きのうまで。',
    '都会に なっても、襲来の 日は 鍬を もつ。',
    '夜景を 見てると、ホタルかと 思うよ。',
    '都会も いいけど、セミの 声は のこして ほしいねえ。'
  ]
};
export const gossip = () =>
  C.broken.length > 2 && Math.random() < 0.4
    ? '家が こわれた ままだと、すきま風が 強くてねえ。なおして くれんか。'
    : rank()
      ? TALK[rank()][(Math.random() * TALK[rank()].length) | 0]
      : null;
// 開発者メニューから
export function devTown(k) {
  if (A.busy() && k !== 'break') return;
  if (k === 'next') {
    const p = PLAN.find(q => !has(q.id));
    if (p) {
      life.yen += p.y;
      build(p);
    }
  } else if (k === 'all') {
    for (const p of PLAN)
      if (!has(p.id)) {
        C.done.push(p.id);
        add(p);
      }
    const big = L.filter(e => e.big);
    pave(big.map(e => [e.x, e.z, e.w + 1, e.d + 1]));
    for (const e of L) prepare(e);
    rebuild();
    wheelOn();
    cars();
    saveLife();
  } else if (k === 'break') smash();
  else if (k === 'reset') {
    life.city.done = [];
    life.city.broken = [];
    saveLife();
    setTimeout(() => location.reload(), 700);
  }
}
export const cityDbg = {
  get L() {
    return L;
  },
  H,
  target,
  group: () => group,
  crush,
  fix,
  lots
};
void view;
void time;
