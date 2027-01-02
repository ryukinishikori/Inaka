// 町の配置。形は assets/models*.glb（Blender製）、位置は map.js（航空写真）。ここで組み立てて、当たり判定もつける
import * as THREE from './three.js';
import { packed } from './pack.js';
import { makeBike } from './bike.js';
import { dyeBike } from './osyare.js';
import { GEO, MAT, TEX, time as uT, model, foliage, unique } from './assets.js';
import {
  buildShade,
  buildMaps,
  terrainMaterial,
  buildFields,
  updateFields,
  waterMaterial,
  waterMesh,
  fallMesh,
  mist,
  buildTrees,
  updateTrees,
  treeList,
  crop,
  CROP
} from './ground.js';
import {
  prepare,
  skyline,
  buildTerrain,
  heightAt,
  clamp,
  rnd,
  noise,
  SHRINE,
  smooth,
  wild,
  railY,
  waterAt,
  riverX,
  riverDist,
  pondR,
  POND,
  PLACE,
  RAIL,
  railZ,
  railDist,
  edgeDist,
  HILL,
  FALL,
  trail
} from './terrain.js';
import { W, ROADS, FIELDS, HOUSES, CROSS, BRIDGE, KIMO } from './map.js';
import { addBox, addCircle, addPlatform, addRoad } from './physics.js';
import { feedFloor, feedShape, solidify } from './solid.js';
const N = Math.PI,
  H = heightAt;
export const lights = [],
  trunks = [],
  props = {},
  parked = []; // 夜の明かり／虫がとまる木／動かす物
export const CAR = {
  white: [0.92, 0.93, 0.94],
  silver: [0.55, 0.58, 0.62],
  navy: [0.05, 0.1, 0.24],
  red: [0.55, 0.05, 0.05],
  blue: [0.18, 0.42, 0.62],
  cream: [0.88, 0.8, 0.6],
  green: [0.16, 0.32, 0.2],
  black: [0.05, 0.055, 0.06],
  pink: [0.85, 0.55, 0.58],
  yellow: [0.95, 0.68, 0.05]
};
let scene;

/* ---------- 同じ材質の物を 125m ごとに1つにまとめる ---------- */
let wallMat = null,
  wallTint = null,
  tiny = false;
const details = []; // tiny=近くでだけ見せる、細かい物
const bins = new Map(),
  v = new THREE.Vector3(),
  nm = new THREE.Matrix3(),
  ONE = [1, 1, 1];
const ROOF = {
  k: [0.62, 0.64, 0.68],
  g: [1.25, 1.28, 1.3],
  n: [0.5, 0.68, 1.2],
  b: [0.5, 0.95, 1.9],
  r: [1.9, 0.5, 0.38],
  s: [1.9, 2, 2.1]
}; // 屋根の色
function bake(geo, mat, m, tint, x = m.elements[12], z = m.elements[14]) {
  let t = ONE;
  if (wallMat && mat === 'clean') {
    mat = wallMat;
    if (wallTint) t = wallTint;
  }
  if (mat === 'roof') {
    mat = 'kawara';
    t = ROOF[tint] || (Array.isArray(tint) ? ONE : ROOF.k);
  } else if (mat === 'carbody' && Array.isArray(tint)) t = tint;
  else if (Array.isArray(tint) && tint.all) t = tint;
  const S = tiny ? 48 : 125,
    k = mat + (tiny ? 't|' : '|') + Math.floor(x / S) + ',' + Math.floor(z / S);
  if (!bins.has(k)) bins.set(k, { mat, tiny, p: [], n: [], u: [], c: [], i: [], k: 0 });
  const b = bins.get(k),
    { position: P, normal: N, uv: U, color: C } = geo.attributes;
  nm.getNormalMatrix(m);
  rec?.push({ b, a: b.k, n: P.count });
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(m);
    b.p.push(v.x, v.y, v.z);
    v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
    b.n.push(v.x, v.y, v.z);
    b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0);
    C ? b.c.push(C.getX(i) * t[0], C.getY(i) * t[1], C.getZ(i) * t[2]) : b.c.push(t[0], t[1], t[2]);
  }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) b.i.push(geo.index.getX(i) + b.k);
  else for (let i = 0; i < P.count; i++) b.i.push(i + b.k);
  b.k += P.count;
}
const UP = new THREE.Vector3(0, 1, 0),
  mtx = (x, y, z, ry = 0, s = 1) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(UP, ry),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)
    );
function lamp(...l) {
  for (const o of l) {
    const g = H(o.x, o.z);
    lights.push({ ...o, y: g + o.y, py: g });
  }
} // y は地面からの高さ
// 置いた物が、まとめた形の どこからどこまでか を おぼえておく（町づくりで 消す・こわす・なおす ため）
let rec = null;
const put = [];
export const placed = [],
  homes = [],
  inst = [];
export function place(name, x, z, ry = 0, y, s = 1, tint) {
  const m = mtx(x, y ?? H(x, z), z, ry, s);
  rec = [];
  for (const g of GEO[name]) bake(g.geo, g.mat, m, tint);
  placed.push({ name, x, z, parts: rec });
  rec = null;
  put.push([name, x, z, ry, y ?? H(x, z), s]);
  shadeOf(name, x, z, ry, Array.isArray(s) ? s[0] : s);
}
const foot = {},
  shades = [];
function shadeOf(name, x, z, r, s) {
  // 置いた物の床の広さから、足もとの暗がりを決める
  const b = (foot[name] ||= GEO[name].reduce((b, g) => {
      g.geo.computeBoundingBox();
      return b.union(g.geo.boundingBox);
    }, new THREE.Box3())),
    w = b.max.x - b.min.x,
    d = b.max.z - b.min.z,
    h = b.max.y;
  if (w * d < 0.5 || h < 0.4 || name === 'truss' || name === 'tower' || name === 'track') return;
  const cx = ((b.min.x + b.max.x) / 2) * s,
    cz = ((b.min.z + b.max.z) / 2) * s;
  shades.push([
    x + cx * Math.cos(r) + cz * Math.sin(r),
    z - cx * Math.sin(r) + cz * Math.cos(r),
    w * s,
    d * s,
    r,
    Math.min(1.4, h * 0.35)
  ]);
}
function shade(g) {
  g.globalCompositeOperation = 'lighter';
  for (const [x, z, w, d, r, e] of shades) {
    g.save();
    g.translate(x, z);
    g.rotate(-r);
    for (let i = 0; i < 6; i++) {
      const o = e * ((i / 5) * 1.6 - 0.7);
      g.fillStyle = 'rgba(255,255,255,.17)';
      g.beginPath();
      g.roundRect(-w / 2 - o, -d / 2 - o, w + o * 2, d + o * 2, Math.max(0, o));
      g.fill();
    }
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  for (const t of treeList()) {
    const R = (t.type < 2 ? 2.6 : 4.2) * t.s,
      q = g.createRadialGradient(t.x, t.z, 0, t.x, t.z, R);
    q.addColorStop(0, 'rgba(255,255,255,.62)');
    q.addColorStop(0.6, 'rgba(255,255,255,.34)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(t.x - R, t.z - R, R * 2, R * 2);
  }
}
const FLAT = ['asphalt', 'vinyl', 'line', 'ring', 'sand', 'net', 'yline', 'walk'];
function flush() {
  for (const B of bins.values()) {
    const { mat, tiny, p, n, u, c, i } = B;
    if (MAT[mat] && !MAT[mat].transparent && !(MAT[mat].alphaTest > 0)) feedFloor(p, i);
    const g = packed(p, n, u, c, i);
    const m = new THREE.Mesh(g, MAT[mat]);
    m.castShadow = !FLAT.includes(mat);
    m.receiveShadow = true;
    scene.add(m);
    B.mesh = m;
    B.p = B.n = B.u = B.c = B.i = null;
    if (tiny) details.push(m);
  }
  bins.clear();
}
function slab(mat, w, h, d, x, y, z, rx = 0, k = 1.6, ry = 0, tint) {
  // 実寸の模様がつく箱
  const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 6), 1, Math.ceil(d / 6)),
    { position: P, normal: N, uv: U } = g.attributes;
  for (let i = 0; i < P.count; i++) {
    const ax = Math.abs(N.getX(i)),
      ay = Math.abs(N.getY(i));
    U.setXY(i, (ax > 0.5 ? P.getZ(i) + z : P.getX(i) + x) / k, (ay > 0.5 ? P.getZ(i) + z : -P.getY(i)) / k);
  }
  if (rx) g.applyMatrix4(new THREE.Matrix4().makeRotationX(rx));
  if (tint) tint.all = 1;
  bake(g, mat, mtx(x, y, z, ry), tint);
}
function instanced(name, list, cell = 60, shadow = true) {
  const items = list.map(t => ({ ...t, y: t.y ?? H(t.x, t.z) })),
    groups = new Map();
  for (const t of items) {
    const k = Math.floor(t.x / cell) + ',' + Math.floor(t.z / cell);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  for (const g of groups.values())
    for (const { geo, mat } of GEO[name]) {
      const m = new THREE.InstancedMesh(geo, MAT[mat], g.length);
      g.forEach((t, i) => m.setMatrixAt(i, mtx(t.x, t.y, t.z, t.ry, t.s)));
      m.computeBoundingSphere();
      m.castShadow = shadow;
      m.receiveShadow = true;
      scene.add(m);
      inst.push({ m, g });
    }
}

/* ---------- 線と面 ---------- */
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
};
// 角を丸めて、こまかく分ける
function soft(p, d = 2.5) {
  let q = p;
  for (let k = 0; k < 2; k++) {
    const o = [q[0]];
    for (let i = 0; i < q.length - 1; i++) {
      const [a, b] = q[i],
        [c, e] = q[i + 1];
      if (i) o.push([a * 0.75 + c * 0.25, b * 0.75 + e * 0.25]);
      if (i < q.length - 2) o.push([a * 0.25 + c * 0.75, b * 0.25 + e * 0.75]);
    }
    o.push(q[q.length - 1]);
    q = o;
  }
  const o = [q[0]];
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1],
      b = q[i],
      n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / d));
    for (let k = 1; k <= n; k++) o.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return o;
}
for (const r of ROADS) r.line = soft(r.pts);
const roadGrid = new Map();
ROADS.forEach((r, id) =>
  r.line.forEach((p, i) => {
    if (!i) return;
    const a = r.line[i - 1];
    for (const gx of [-1, 0, 1])
      for (const gz of [-1, 0, 1]) {
        const k = (Math.floor(p[0] / 12) + gx) * 1000 + Math.floor(p[1] / 12) + gz;
        if (!roadGrid.has(k)) roadGrid.set(k, []);
        roadGrid.get(k).push([a, p, r.w / 2, id, r.kind]);
      }
  })
);
// 道からの距離（0以下なら道の上）
export function roadDist(x, z, skip = -1, kinds) {
  let d = 99;
  for (const [a, b, w, id, k] of roadGrid.get(Math.floor(x / 12) * 1000 + Math.floor(z / 12)) || [])
    if (id !== skip && (!kinds || kinds.includes(k))) d = Math.min(d, segDist(x, z, a, b) - w);
  return d;
}
const frame = pts =>
  pts.map(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(pts.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x, z, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l };
  });
function emit(mat, p, u, ix, nrm, tint) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  if (nrm)
    g.attributes.normal.array.forEach((_, i, a) => {
      a[i] = i % 3 === 1 ? 1 : 0;
    });
  if (tint) tint.all = 1;
  bake(g, mat, mtx(0, 0, 0), tint, p[0], p[2]);
}
function strip(mat, pts, o0, o1, lift, k = 2.6, c = 1, skip, tint) {
  // 地面にそう帯（道・白線）。模様は世界座標で貼るので、重なっても目立たない
  const f = frame(pts);
  for (let s = 0; s < f.length - 1; s += 24) {
    const e = Math.min(f.length - 1, s + 24),
      p = [],
      u = [],
      ix = [];
    for (let i = s; i <= e; i++)
      for (let j = 0; j <= c; j++) {
        const o = o0 + ((o1 - o0) * j) / c,
          x = f[i].x + f[i].nx * o,
          z = f[i].z + f[i].nz * o;
        p.push(x, H(x, z) + lift, z);
        u.push(x / k, z / k);
        if (
          i < e &&
          j < c &&
          !(
            skip &&
            skip(
              (f[i].x + f[i + 1].x) / 2 + (f[i].nx * (o0 + o1)) / 2,
              (f[i].z + f[i + 1].z) / 2 + (f[i].nz * (o0 + o1)) / 2
            )
          )
        ) {
          const a = (i - s) * (c + 1) + j;
          ix.push(a, a + 1, a + c + 1, a + 1, a + c + 2, a + c + 1);
        }
      }
    if (ix.length) emit(mat, p, u, ix, true, tint);
  }
}
function rail(mat, pts, w, k = 2, skip) {
  // 断面が四角い帯（あぜ・ふち石）。pts=[x,z,底,上]
  const f = frame(pts);
  let L = 0;
  for (let s = 0; s < f.length - 1; s += 16) {
    const e = Math.min(f.length - 1, s + 16),
      p = [],
      u = [],
      ix = [];
    for (let i = s; i <= e; i++) {
      if (i > s) L += Math.hypot(f[i].x - f[i - 1].x, f[i].z - f[i - 1].z);
      const q = f[i],
        [, , y0, y1] = pts[i],
        A = [q.x - (q.nx * w) / 2, q.z - (q.nz * w) / 2],
        B = [q.x + (q.nx * w) / 2, q.z + (q.nz * w) / 2];
      for (const [X, y, vv] of [
        [A, y0, y0],
        [A, y1, y1],
        [A, y1, 0],
        [B, y1, w],
        [B, y1, y1],
        [B, y0, y0]
      ]) {
        p.push(X[0], y, X[1]);
        u.push(L / k, -vv / k);
      }
      if (i < e && !(skip && skip(q.x, q.z)))
        for (const o of [0, 2, 4]) {
          const a = (i - s) * 6 + o;
          ix.push(a, a + 1, a + 6, a + 1, a + 7, a + 6);
        }
    }
    if (ix.length) emit(mat, p, u, ix);
  }
}
function patch(mat, x, z, w, d, lift = 0.05, ry = 0, k = 2.6, tint) {
  // 地面にしく四角い面（駐車場・校庭・白線）
  const nx = Math.max(1, Math.ceil(w / 3)),
    nz = Math.max(1, Math.ceil(d / 3)),
    p = [],
    u = [],
    ix = [],
    c = Math.cos(ry),
    s = Math.sin(ry);
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const a = (i / nx - 0.5) * w,
        b = (j / nz - 0.5) * d,
        X = x + a * c + b * s,
        Z = z - a * s + b * c;
      p.push(X, H(X, Z) + lift, Z);
      u.push(X / k, Z / k);
      if (i < nx && j < nz) {
        const q = j * (nx + 1) + i;
        ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2);
      }
    }
  emit(mat, p, u, ix, true, tint);
}

/* ---------- 駐車場・校庭など：[材質, x, z, 幅, 奥行き, 向き] ---------- */
const {
  school: SC,
  gym: GY,
  pool: PO,
  club: CL,
  ground: GR,
  super: SU,
  hall: HA,
  conbini: CO,
  station: ST,
  ball: BA,
  clubhouse: CH,
  cars: CA,
  home: HO,
  baa: BB,
  park: PK,
  tower: TW,
  grave: GV,
  gas: GS,
  plaza: PZ
} = PLACE;
const LOTS = [
  ['sand', GR.x, GR.z, GR.w, GR.d],
  ['sand', BA.x, BA.z, BA.w, BA.d],
  ['asphalt', GY.x, GY.z + 21, 34, 9],
  ['asphalt', GY.x + 18, GY.z + 4, 7, 32],
  ['asphalt', (PO.x + CL.x) / 2 - 1, -96, 5, 46],
  ['asphalt', SU.x + 9, SU.z + 20, 62, 18],
  ['asphalt', SU.x + 33, SU.z + 0.5, 15, 26],
  ['asphalt', HA.x + 34, HA.z + 3, 24, 32],
  ['asphalt', HA.x - 2, HA.z + 13, 50, 10],
  ['asphalt', HA.x - 27, HA.z - 2, 14, 24],
  ['asphalt', CO.x + 0.5, CO.z + 13, 31, 16],
  ['asphalt', ST.x + 39, ST.z - 3, 14, 11, RAIL.ry],
  [
    'asphalt',
    ST.x - 9 * Math.cos(RAIL.ry) - 9.4 * Math.sin(RAIL.ry),
    ST.z + 9 * Math.sin(RAIL.ry) - 9.4 * Math.cos(RAIL.ry),
    24,
    8.4,
    RAIL.ry
  ],
  ['asphalt', CH.x - 3, CH.z + 13, 22, 9],
  ['asphalt', CA.x + 30, CA.z - 2, 32, 40],
  ['asphalt', CA.x, CA.z + 12, 34, 10],
  ['asphalt', HO.x + 21, HO.z - 7, 10, 24],
  ['asphalt', GS.x, GS.z - 1, 25, 17],
  ['asphalt', -52, 29, 30, 13],
  ['sand', PZ.x, PZ.z, PZ.w, PZ.d],
  ['sand', GV.x, GV.z, GV.w, GV.d],
  ['asphalt', 30, -22, 40, 12],
  ['sand', PLACE.kumi.x, PLACE.kumi.z, 20.6, 24.6]
];
const inLot = (x, z, e) =>
  LOTS.some(([, a, b, w, d, r = 0]) => {
    const c = Math.cos(r),
      s = Math.sin(r),
      p = x - a,
      q = z - b;
    return Math.abs(p * c - q * s) < w / 2 + e && Math.abs(p * s + q * c) < d / 2 + e;
  });
const inField = (x, z, e) =>
  FIELDS.some(f => {
    const a = x - f.x,
      b = z - f.z;
    return Math.abs(a * f.c - b * f.s) < f.w / 2 + e && Math.abs(a * f.s + b * f.c) < f.d / 2 + e;
  });
const keepOut = [];

function paint(a, b) {
  const line = (g, pts, w, c) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
    g.stroke();
  };
  const rect = (g, x, z, w, d, c, ry = 0) => {
      g.save();
      g.translate(x, z);
      g.rotate(-ry);
      g.fillStyle = c;
      g.fillRect(-w / 2, -d / 2, w, d);
      g.restore();
    },
    disc = (g, x, z, r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, z, r, 0, 7);
      g.fill();
    };
  a.fillStyle = b.fillStyle = '#000';
  a.fillRect(-999, -999, 2000, 2000);
  a.globalCompositeOperation = 'lighter';
  b.fillStyle = 'rgb(72,0,0)';
  b.fillRect(-999, -999, 2000, 2000); // 町の中は、刈った草
  for (let i = 0; i < 700; i++) {
    const x = rnd(-262, 262),
      z = rnd(-262, 262),
      w = wild(x, z) > -8 || z > 62;
    disc(b, x, z, rnd(1.5, 6), `rgb(${w ? (140 + rnd(95)) | 0 : (50 + rnd(60)) | 0},0,0)`);
  }
  const bank = [];
  for (let z = -280; z <= 420; z += 4) bank.push([riverX(z), z]);
  line(b, bank, 34, 'rgb(190,0,0)');
  line(b, bank, 27, '#000');
  line(a, bank, 29, 'rgb(0,255,0)');
  const ra = [
    [-360, railZ(-360)],
    [360, railZ(360)]
  ];
  line(b, ra, 11, 'rgb(190,0,0)');
  line(b, ra, 6.4, '#000');
  line(a, ra, 6, 'rgb(0,255,0)');
  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * 6.283;
    disc(b, POND.x + Math.cos(t) * POND.rx * 1.1, POND.z + Math.sin(t) * POND.rz * 1.1, 2.6, 'rgb(215,0,0)');
  }
  b.fillStyle = '#000';
  b.beginPath();
  b.ellipse(POND.x, POND.z, POND.rx * 0.98, POND.rz * 0.98, 0, 0, 7);
  b.fill();
  for (const { line: p, w, kind } of ROADS) {
    if (kind === 'dirt') {
      line(b, p, w + 2.4, 'rgb(130,0,0)');
      line(a, p, w, 'rgb(255,0,0)');
      a.globalCompositeOperation = 'source-over';
      line(a, p, 0.5, 'rgb(95,0,0)');
      a.globalCompositeOperation = 'lighter';
      line(b, p, w - 0.3, '#000');
      line(b, p, 0.4, 'rgb(75,0,0)');
    } // 中央に草がのこる農道
    else {
      const e = kind === 'main' ? 4.4 : 1.2;
      line(a, p, w + e, 'rgb(0,255,0)');
      line(b, p, w + e, '#000');
    }
  }
  for (const h of HOUSES) {
    rect(a, h.x, h.z + 2.4, h.w + 2.5, h.d + 6, 'rgb(0,190,0)');
    rect(b, h.x, h.z + 1.6, h.w + 2, h.d + 5, '#000');
  }
  for (const [x, z, w, d] of [
    [SC.x, SC.z + 1, 78, 20],
    [SC.x, SC.z - 10, 70, 6],
    [GY.x, GY.z, 33, 32],
    [(PO.x + CL.x) / 2, -100, 22, 52],
    [SU.x, SU.z, 54, 26],
    [HA.x, HA.z, 44, 24],
    [HO.x, HO.z + 1, 14, 13]
  ]) {
    rect(a, x, z, w, d, 'rgb(0,235,0)');
    rect(b, x, z, w, d, '#000');
  }
  for (const [, x, z, w, d, r] of LOTS) {
    rect(b, x, z, w + 0.4, d + 0.4, '#000', r);
    rect(a, x, z, w + 0.4, d + 0.4, 'rgb(0,255,0)', r);
  }
  rect(b, PK.x, PK.z, PK.w, PK.d, 'rgb(52,0,0)');
  for (const q of PARK) {
    line(b, q, 2.3, '#000');
    line(a, q, 2, 'rgb(0,255,0)');
  }
  disc(b, PK.x + 9, PK.z, 5.4, '#000');
  disc(a, PK.x + 9, PK.z, 5, 'rgb(0,255,0)');
  rect(a, BB.x, BB.z, 24, 22, 'rgb(215,0,0)');
  rect(b, BB.x, BB.z, 20, 20, 'rgb(34,0,0)');
  rect(b, BB.x, BB.z - 2, 14, 12, '#000');
  disc(a, SHRINE.x, SHRINE.z, 17.5, 'rgb(0,235,0)');
  disc(b, SHRINE.x, SHRINE.z, 18, '#000');
  rect(b, SHRINE.x, SHRINE.z + 31, 6.4, 30, '#000');
  a.fillStyle = 'rgb(0,0,255)';
  a.beginPath();
  a.arc(SHRINE.x, SHRINE.z, 50, 0, 7);
  a.arc(SHRINE.x, SHRINE.z, 19, 0, 7, true);
  a.fill();
  for (const f of FIELDS) {
    if (f.k === 'rice' || f.k === 'gold') {
      rect(b, f.x, f.z, f.w, f.d, 'rgb(95,0,255)', f.ry);
      rect(b, f.x, f.z, f.w - 2.2, f.d - 2.2, 'rgb(0,255,0)', f.ry);
    } else if (f.k !== 'grass') {
      rect(a, f.x, f.z, f.w, f.d, 'rgb(255,0,0)', f.ry);
      rect(b, f.x, f.z, f.w, f.d, '#000', f.ry);
    }
  }
}
const PARK = [
  [
    [PK.x - 31, PK.z + 5],
    [PK.x - 20, PK.z],
    [PK.x - 8, PK.z + 3],
    [PK.x + 9, PK.z],
    [PK.x + 22, PK.z + 2],
    [PK.x + 31, PK.z - 6]
  ],
  [
    [PK.x - 8, PK.z + 3],
    [PK.x - 10, PK.z - 7]
  ],
  [
    [PK.x + 9, PK.z],
    [PK.x + 12, PK.z - 8]
  ],
  [
    [PK.x + 9, PK.z],
    [PK.x + 6, PK.z + 8]
  ]
];

/* ---------- 道 ---------- */
function roads() {
  ROADS.forEach((r, id) => {
    const p = r.line,
      w = r.w / 2,
      near = (x, z) => Math.abs(x) < 300 && z < 300 && z > -300;
    for (let i = 1; i < p.length; i++) if (r.kind !== 'dirt' && near(...p[i])) addRoad(...p[i - 1], ...p[i], r.w + 0.4);
    if (r.kind === 'dirt') return;
    const main = r.kind === 'main',
      skip = e => (x, z) => roadDist(x, z, id, ['main', 'st']) < e;
    strip('asphalt', p, -w, w, main ? 0.07 : 0.06, 2.6, main ? 6 : 4);
    if (main) {
      for (let i = 0; i < p.length - 2; i += 4) strip('line', p.slice(i, i + 3), -0.07, 0.07, 0.09, 1, 1, skip(0));
      for (const s of [-1, 1]) {
        const lot = (x, z) => skip(0.3)(x, z) || inLot(x, z, 1);
        strip('line', p, s * (w - 0.35) - 0.06, s * (w - 0.35) + 0.06, 0.088, 1, 1, skip(0.2));
        const f = frame(p),
          o = s * (w + 0.1),
          edge = f.map(q => {
            const x = q.x + q.nx * o,
              z = q.z + q.nz * o;
            return [x, z, H(x, z) - 0.1, H(x, z) + 0.2];
          });
        rail('walk', edge, 0.18, 2.5, lot);
        strip('walk', p, s * (w + 1) - 0.85, s * (w + 1) + 0.85, 0.17, 2, 1, lot);
      }
    } else
      for (const s of [-1, 1]) strip('line', p, s * (w - 0.22) - 0.05, s * (w - 0.22) + 0.05, 0.078, 1, 1, skip(0.1));
  });
  for (const [x, z, ry] of CROSS) {
    const w = 7;
    for (let i = 0; i < 8; i++) {
      const o = (i - 3.5) * 0.9,
        t = -ry;
      patch('line', x + Math.sin(-t) * o, z + Math.cos(t) * o, 2.8, 0.45, 0.1, ry, 1);
    }
  }
  // 踏切
  const X = -6.6;
  for (const o of [-2.6, 2.6]) {
    const q = [];
    for (let i = 0; i <= 6; i++) {
      const x = X + (i - 3) * 1.25;
      q.push([x, railZ(x) + o]);
    }
    strip('yline', q, -0.07, 0.07, 0.1);
  }
}
/* ---------- 田畑 ---------- */
const loc = (f, a, b) => [f.x + a * f.c + b * f.s, f.z - a * f.s + b * f.c];
function fields() {
  const top = { p: [], u: [], c: [], i: [], k: 0 },
    side = { p: [], u: [], n: [], i: [], k: 0 },
    veg = [],
    sun = [];
  for (const f of FIELDS) {
    const { w, d, y: g } = f;
    if (f.k === 'grass') continue;
    if (f.k === 'veg' || f.k === 'sun') {
      const rows = Math.floor(f.k === 'sun' ? d / 1.15 : d / 1.8);
      for (let r = 0; r < rows; r++) {
        const b = -d / 2 + 0.9 + (r * (d - 1.8)) / (rows - 1);
        if (f.k === 'veg') {
          const [x, z] = loc(f, 0, b);
          slab('dirtm', w - 1, 0.26, 0.9, x, g + 0.08, z, 0, 3, f.ry);
        }
        for (let a = -w / 2 + 1; a < w / 2 - 1; a += f.k === 'sun' ? 0.95 : 1.35) {
          const [x, z] = loc(f, a + rnd(-0.2, 0.2), b + rnd(-0.15, 0.15));
          (f.k === 'sun' ? sun : veg).push({
            x,
            z,
            y: g + 0.1,
            ry: f.k === 'sun' ? rnd(-0.4, 0.4) + 0.2 : rnd(6),
            s: f.k === 'sun' ? rnd(0.85, 1.25) : rnd(0.4, 0.8) * (r % 4 ? 1 : 0.6)
          });
        }
      }
      continue;
    }
    const y0 = g - 0.5,
      y1 = g + 0.34,
      E = (a0, b0, a1, b1) => {
        const n = Math.ceil(Math.hypot(a1 - a0, b1 - b0) / 5);
        return Array.from({ length: n + 1 }, (_, i) => [
          ...loc(f, a0 + ((a1 - a0) * i) / n, b0 + ((b1 - b0) * i) / n),
          y0,
          y1
        ]);
      },
      hw = w / 2 - 0.5,
      hd = d / 2 - 0.5;
    for (const s of [-1, 1]) {
      rail('ridge', E(-w / 2, s * hd, w / 2, s * hd), 1);
      rail('ridge', E(s * hw, -hd + 0.5, s * hw, hd - 0.5), 1);
      let [x, z] = loc(f, 0, s * hd);
      addPlatform(x, z, w, 1, y1, 'grass', f.ry);
      [x, z] = loc(f, s * hw, 0);
      addPlatform(x, z, 1, d, y1, 'grass', f.ry);
    }
    addPlatform(f.x, f.z, w - 2, d - 2, g + 0.02, 'paddy', f.ry);
    const y = g + 0.6,
      A = w / 2 - 1.12,
      B = d / 2 - 1.12,
      n = 6,
      c = f.k === 'gold' ? [1.35, 1.1, 0.62] : [rnd(0.86, 1.12), rnd(0.92, 1.08), rnd(0.8, 1)],
      per = [
        [-A, -B],
        [A, -B],
        [A, B],
        [-A, B]
      ].map(q => loc(f, ...q)); // 遠くから見える稲の面
    for (let j = 0; j <= 2; j++)
      for (let i = 0; i <= n; i++) {
        const [X, Z] = loc(f, -A + (2 * A * i) / n, -B + B * j);
        top.p.push(X, y, Z);
        top.u.push(X / 3, Z / 3);
        top.c.push(...c);
        if (i < n && j < 2) {
          const a = top.k + j * (n + 1) + i;
          top.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
        }
      }
    top.k += (n + 1) * 3;
    per.forEach(([X, Z], i, q) => {
      const [X2, Z2] = q[(i + 1) % 4],
        L = Math.hypot(X2 - X, Z2 - Z);
      side.p.push(X, g + 0.02, Z, X2, g + 0.02, Z2, X2, g + 0.95, Z2, X, g + 0.95, Z);
      side.u.push(0, 1, L, 1, L, 0, 0, 0);
      for (let k = 0; k < 4; k++) side.n.push(0, 1, 0);
      side.i.push(side.k, side.k + 1, side.k + 2, side.k, side.k + 2, side.k + 3);
      side.k += 4;
    });
  }
  const mk = (o, m) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2));
    if (o.c) g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3));
    g.setIndex(o.i);
    o.n ? g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)) : g.computeVertexNormals();
    const e = new THREE.Mesh(g, m);
    e.receiveShadow = true;
    scene.add(e);
  };
  const tm = unique(
    new THREE.MeshLambertMaterial({
      map: TEX.ricetop,
      normalMap: TEX.ricetop_n,
      normalScale: new THREE.Vector2(1.2, -1.2),
      vertexColors: true
    })
  );
  tm.onBeforeCompile = s => {
    // 風の波と色むら
    s.uniforms.uT = uT;
    s.uniforms.tD = { value: TEX.dirt };
    s.uniforms.uCrop = crop.at;
    s.uniforms.tCrop = crop.map;
    s.vertexShader =
      'varying vec3 wq;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwq=position;');
    s.fragmentShader =
      'varying vec3 wq; uniform float uT; uniform sampler2D tD;\n' +
      CROP +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      if(cropAt(wq.xz)>.5) discard;
      float big=texture2D(tD,wq.xz*.013).r, wv=texture2D(tD,wq.xz*.02+vec2(uT*.035,uT*.012)).r;
      diffuseColor.rgb*=mix(vec3(.86,.98,.78),vec3(1.25,1.18,.74),clamp(big*1.3-.1,0.,1.))*(.72+wv*.85); diffuseColor.rgb*=mix(.55,1.,smoothstep(6.,20.,distance(cameraPosition.xz,wq.xz)));`
      );
  };
  mk(top, tm);
  mk(side, foliage(new THREE.MeshLambertMaterial({ map: TEX.rice, color: 0xb4bc8c })));
  instanced('shrub', veg, 60, false);
  instanced('sunflower', sun, 30);
}
function water() {
  const w = [],
    d = [],
    R = [];
  for (let z = -460; z <= 460; z += 4) {
    const x = riverX(z),
      k = (riverX(z + 1) - riverX(z - 1)) / 2,
      l = Math.hypot(1, k);
    R.push([x, z, 14.5 / l, (-k / l) * 14.5, waterAt(200, z), k / l, 1 / l]);
  }
  for (let i = 0; i < R.length - 1; i++) {
    const a = R[i],
      b = R[i + 1],
      q = (o, s) => w.push(o[0] + o[2] * s, o[4], o[1] + o[3] * s);
    q(a, 1);
    q(a, -1);
    q(b, 1);
    q(b, 1);
    q(a, -1);
    q(b, -1);
    for (const o of [a, a, b, b, a, b]) d.push(o[5], o[6]);
  }
  scene.add(waterMesh(w, d, waterMaterial(0.11, 0x1f3a38)));
  const p = [],
    e = [],
    y = waterAt(-60, 90),
    n = 40;
  for (let i = 0; i < n; i++) {
    const P = t => [
      POND.x + Math.cos((t / n) * 6.2832) * POND.rx * 1.2,
      y,
      POND.z + Math.sin((t / n) * 6.2832) * POND.rz * 1.2
    ];
    p.push(POND.x, y, POND.z, ...P(i + 1), ...P(i));
    for (let k = 0; k < 3; k++) e.push(0.3, 0.2);
  }
  scene.add((props.pondW = waterMesh(p, e, waterMaterial(0.02, 0x1c3a34, 0.3))));
  const px = POND.x + 13,
    pz = POND.z + 1,
    Y = y + 0.55;
  slab('wood', 9, 0.1, 2.2, px + 2.5, Y, pz, 0, 1.2);
  addPlatform(px + 2.5, pz, 9, 2.2, Y + 0.05, 'wood');
  for (const a of [-1.6, 2, 6]) for (const b of [-1, 1]) slab('bark', 0.16, 1.6, 0.16, px + a, Y - 0.6, pz + b); // さん橋
}
/* ---------- 線路・橋・鉄塔 ---------- */
function railway() {
  const t = [];
  for (let d = -420; d < 420; d += 9) {
    const x = d * RAIL.dx;
    t.push({ x, z: railZ(x), y: railY(x) + (Math.abs(x + 6.2) < 7 ? 0.02 : 0.03), ry: RAIL.ry, s: 1 });
  }
  instanced('track', t, 90);
  for (const { geo, mat } of GEO.track)
    if (mat === 'gravel2') for (const q of t) feedShape(geo, mtx(q.x, q.y, q.z, q.ry, 1)); // 砂利の 高さ
  for (let x = 262; x < 312; x += 4) slab('concrete', 4.2, 0.7, 3.4, x, railY(x) - 0.3, railZ(x), 0, 2.5, RAIL.ry);
  for (const [s, o] of [
    [-1, 4.2],
    [1, 4.2]
  ]) {
    const x = -6.6 - s * 4.7,
      z = railZ(-6.6) + s * o + x * 0.02;
    place('gate', x, z, s > 0 ? 0 : N);
    addCircle(x, z, 0.3);
    (props.gates ||= []).push({ x, z, s, y: H(x, z) });
  }
  place('station', ST.x, ST.z, RAIL.ry, railY(ST.x) + 0.1);
  const c = Math.cos(RAIL.ry),
    s = Math.sin(RAIL.ry),
    L = (a, b) => [ST.x + a * c + b * s, ST.z - a * s + b * c],
    y = railY(ST.x) + 0.1;
  props.platform = { L, y: y + 1 };
  props.ry0 = RAIL.ry;
  addPlatform(ST.x, ST.z, 42, 7.2, y + 1, 'stone', RAIL.ry);
  {
    const [x, z] = L(23.3, 0);
    addPlatform(
      x,
      z,
      4.6,
      4.8,
      (X, Z) => y + 1 - clamp(((X - ST.x) * c - (Z - ST.z) * s - 21) / 4.6),
      'stone',
      RAIL.ry
    );
  }
  for (let i = 0; i < 5; i++) {
    const [x, z] = L(-11, -3.78 - 0.36 * i);
    addPlatform(x, z, 4, 0.38, y + 0.2 * (5 - i), 'stone', RAIL.ry);
  }
  const box = (a, b, w, d, top, lo = -99, hi = 99) => {
    const [x, z] = L(a, b);
    addBox(x, z, w, d, top, lo, hi, RAIL.ry);
  };
  box(-11, -1.6, 15, 3.6, 5);
  box(-17.6, -3.5, 7, 0.15, 2.1, y + 0.5);
  box(6.4, -3.5, 28.6, 0.15, 2.1, y + 0.5);
  box(-21, 0, 0.2, 7.2, 1);
  box(4.5, 3.62, 51, 0.1, 1, -99, y + 0.5);
  box(-20, 3.62, 2, 0.1, 1, -99, y + 0.5);
  for (const a of [5, 12]) box(a, -0.9, 2.2, 0.6, 2);
  for (const a of [-18, -4, 8, 18]) {
    const [x, z] = L(a, 0.5);
    lamp({ x, z, y: 4.2, size: 6, color: 0xf0f6ff, pool: 7 });
  }
  const B = BRIDGE;
  place('truss', B.x, B.z, B.ry, B.y);
  addPlatform(B.x, B.z, B.L + 1, 5.8, B.y, 'stone', B.ry);
  for (const q of [-1, 1]) {
    const o = addBox(B.x, B.z, B.L, 0.4, 9, B.y - 1, B.y + 2, B.ry);
    o.x += q * 2.95 * Math.sin(B.ry);
    o.z += q * 2.95 * Math.cos(B.ry);
  }
  for (const [x, z] of [
    [TW.x, TW.z],
    [330, 20],
    [300, 290]
  ]) {
    place('tower', x, z, 0.5);
    for (const a of [-1, 1]) for (const b of [-1, 1]) addCircle(x + a * 3.2, z + b * 3.2, 0.5);
  }
  keepOut.push([TW.x, TW.z, 7]);
  const p = [];
  for (const [a, b, c2, d2] of [
    [TW.x, TW.z, 330, 20],
    [TW.x, TW.z, 300, 290]
  ])
    for (const [o, h] of [
      [4.4, 24],
      [-4.4, 24],
      [3.8, 28],
      [-3.8, 28],
      [3.2, 32],
      [-3.2, 32]
    ])
      for (let k = 0; k < 14; k++)
        for (const t of [k / 14, (k + 1) / 14])
          p.push(
            a + (c2 - a) * t + o * 0.7,
            h - 9 * 4 * t * (1 - t) * 0.6 + H(a, b) + (H(c2, d2) - H(a, b)) * t,
            b + (d2 - b) * t + o * 0.7
          );
  wires.push(...p);
}
const wires = [];

/* ---------- 家なみ ---------- */
const CARN = ['keicar', 'sedan', 'van', 'keicar', 'keitora'],
  COLS = Object.keys(CAR).slice(0, 9),
  LEN = { keicar: 3.4, sedan: 4.2, van: 4.4, keitora: 3.4, sports: 4.3, delivery: 6, bus: 8, tractor: 3 };
// 停まっている車は、タイヤを簡単な形にして軽くする
function lowCar(name) {
  const k = name + '_lo';
  if (GEO[k]) return k;
  const box = [[], []];
  GEO[k] = [];
  const inWheel = (P, i) =>
      Math.abs(P.getX(i)) > 0.5 &&
      P.getY(i) < 0.68 &&
      box.some(b => b.z !== undefined && Math.hypot(P.getZ(i) - b.z, P.getY(i) - b.r) < b.r + 0.02),
    ch = GEO[name].find(g => g.mat === 'chrome').geo.attributes.position;
  for (const s of [0, 1]) {
    let y0 = 9,
      y1 = 0,
      z0 = 9,
      z1 = -9;
    for (let i = 0; i < ch.count; i++)
      if (Math.abs(ch.getX(i)) > 0.62 && ch.getY(i) < 0.6 && ch.getZ(i) > 0 === !!s && Math.abs(ch.getZ(i)) < 2.02) {
        y0 = Math.min(y0, ch.getY(i));
        y1 = Math.max(y1, ch.getY(i));
        z0 = Math.min(z0, ch.getZ(i));
        z1 = Math.max(z1, ch.getZ(i));
      }
    box[s] = y1 ? { z: (z0 + z1) / 2, r: (y0 + y1) / 2 } : {};
  }
  for (const g of GEO[name]) {
    if (g.mat !== 'vc' && g.mat !== 'chrome') {
      GEO[k].push(g);
      continue;
    }
    const P = g.geo.attributes.position,
      I = g.geo.index,
      o = [];
    for (let i = 0; i < I.count; i += 3)
      if (!(inWheel(P, I.getX(i)) && inWheel(P, I.getX(i + 1)) && inWheel(P, I.getX(i + 2))))
        o.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
    if (o.length) {
      const q = g.geo.clone();
      q.setIndex(o);
      GEO[k].push({ mat: g.mat, geo: q });
    }
  }
  for (const b of box)
    if (b.z !== undefined)
      for (const s of [-1, 1])
        // タイヤ（黒い 筒）・ホイール（わ と 5本の スポーク）
        for (const [mat, q, c] of [
          ['vc', new THREE.CylinderGeometry(b.r, b.r, 0.19, 12).rotateZ(N / 2), 0.06],
          [
            'chrome',
            new THREE.RingGeometry(b.r * 0.58, b.r * 0.7, 14).rotateY((s * N) / 2).translate(s * 0.098, 0, 0),
            0.6
          ],
          ...[0, 1, 2, 3, 4].map(i => [
            'chrome',
            new THREE.PlaneGeometry(b.r * 0.15, b.r * 0.62)
              .translate(0, b.r * 0.3, 0)
              .rotateZ((i * N * 2) / 5)
              .rotateY((s * N) / 2)
              .translate(s * 0.099, 0, 0),
            0.6
          ])
        ]) {
          q.translate(s * 0.73, b.r, b.z);
          const n = q.attributes.position.count;
          q.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(c), 3));
          GEO[k].push({ mat, geo: q });
        }
  return k;
}
export function parkCar(
  x,
  z,
  ry,
  n = CARN[Math.floor(rnd(5))],
  c = n === 'keitora' || n === 'delivery' ? 'white' : COLS[Math.floor(rnd(9))]
) {
  place(lowCar(n), x, z, ry, undefined, 1, CAR[c]);
  addBox(x, z, n === 'delivery' ? 2.2 : 1.75, LEN[n], 1.8, -99, 99, ry);
  parked.push([x, z]);
  keepOut.push([x, z, 2.6]);
}
// 家のまわりの、生活感のある物
function around(h, W, D, g) {
  let q = Math.abs(Math.floor(h.x * 7.3 + h.z * 3.1));
  const r = () => {
      q = (q * 9301 + 49297) % 233280;
      return q / 233280;
    },
    s = r() < 0.5 ? -1 : 1,
    F = h.z + D,
    B = h.z - D,
    put = (n, x, z, ry = 0, y = g, k = 1) => place(n, x, z, ry, y, k),
    ok = (x, z) => roadDist(x, z) > 0.5 && !inField(x, z, 0.2);
  tiny = true;
  put('aircon', h.x - s * (W * 0.45), B - 0.26, N);
  put('aircon', h.x + s * (W + 0.26), h.z + D * 0.35, (s * N) / 2);
  if (r() < 0.7) put('propane', h.x - s * (W + 0.34), h.z - D * 0.45, (-s * N) / 2);
  put('meter', h.x - s * (W + 0.08), h.z + D * 0.2, (-s * N) / 2);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) put('gutter', h.x + a * (W + 0.05), h.z + b * (D - 0.12), b > 0 ? 0 : N);
  if (r() < 0.75) put('antenna', h.x + s * W * 0.5, h.z - 0.2, r() * 3, g + (h.fl > 1 ? 6.9 : 4.1), 0.8);
  else put('bsdish', h.x + s * (W + 0.03), h.z - D * 0.1, (s * N) / 2, g + (h.fl > 1 ? 4.6 : 2.4));
  if (ok(h.x + s * W * 0.2, F + 0.9)) put(r() < 0.5 ? 'pots' : 'planter', h.x + s * W * 0.24, F + 0.42, r() * 0.2);
  if (r() < 0.5) put('planter', h.x - s * W * 0.7, F + 0.35);
  if (r() < 0.28) put('goya', h.x - s * W * 0.5, F + 0.55);
  else if (r() < 0.5) put('sudare', h.x - s * W * 0.5, F + 0.18);
  if (r() < 0.45 && ok(h.x + s * (W + 1), F)) put('hose', h.x + s * (W + 0.7), F - 0.6, s * 0.6);
  if (ok(h.x + s * W * 0.5, F + 4)) {
    const x = h.x + s * (W * 0.62),
      z = F + 4.05;
    if (roadDist(x, z) > 0.7) {
      put('gatepost', x, z, 0, H(x, z));
      addBox(x, z, 0.5, 0.4, 1.3);
    }
  }
  tiny = false;
}
const SIDE = [
  [0.92, 0.92, 0.9],
  [0.9, 0.8, 0.64],
  [0.6, 0.63, 0.66],
  [0.66, 0.74, 0.8],
  [0.94, 0.88, 0.76],
  [0.72, 0.58, 0.46],
  [0.8, 0.82, 0.74],
  [0.46, 0.48, 0.52]
];
const PICK = {
  1: [
    ['h7a', 7, 8],
    ['h9c', 9, 8],
    ['h15b', 15, 8.5]
  ],
  2: [
    ['h7b', 7.5, 8.5],
    ['h9a', 9, 8.5],
    ['h9b', 9.5, 8.5],
    ['h11a', 11, 8.5],
    ['h11b', 11.5, 8.5],
    ['h13a', 13, 8.5],
    ['h15a', 15, 8.5]
  ]
};
function houses() {
  keepOut.push([HO.x, HO.z, 8.5], [HO.x + 1, HO.z + 9, 5]);
  const taken = (x, z, e) => HOUSES.some(h => Math.abs(x - h.x) < h.w / 2 + e && Math.abs(z - h.z) < h.d / 2 + e),
    clear = (x, z, e = 1.4) =>
      !taken(x, z, e) &&
      roadDist(x, z) > e &&
      !inField(x, z, 0.5) &&
      !inLot(x, z, 0.5) &&
      !parked.some(p => Math.hypot(p[0] - x, p[1] - z) < 2.6);
  for (const h of HOUSES) {
    const first = placed.length;
    const L = PICK[h.fl],
      [n, w, d] = L.reduce((a, b) => (Math.abs(b[1] - h.w) + rnd(0.8) < Math.abs(a[1] - h.w) ? b : a)),
      g = H(h.x, h.z);
    {
      const q = rnd();
      wallMat = q < 0.34 ? null : q < 0.86 ? 'siding' : 'boards';
      wallTint = wallMat === 'siding' ? SIDE[Math.floor(rnd(SIDE.length))] : null;
    }
    place(n, h.x, h.z, 0, g - 0.05, [h.w / w, 1, h.d / d], h.roof);
    wallMat = null;
    around(h, ((h.w / w) * (w - 1.1)) / 2, ((h.d / d) * (d - 1.3)) / 2, g);
    homes.push({ h, g, L: placed.slice(first), box: addBox(h.x, h.z, h.w - 1, h.d - 1.2, h.fl > 1 ? 7 : 4.5) });
    keepOut.push([h.x, h.z, Math.max(h.w, h.d) / 2 + 1.2]);
    lamp({
      x: h.x + (rnd() < 0.5 ? -1 : 1) * h.w * 0.2,
      y: 1.5,
      z: h.z + h.d / 2,
      size: 5.5,
      color: 0xffa550,
      pool: 5
    });
    if (h.fl > 1 && rnd() < 0.6)
      lamp({ x: h.x + h.w * 0.2, y: 4.6, z: h.z + h.d / 2 - 0.4, size: 4, color: 0xffc070, pool: 0 });
    // 庭先：車・塀・生けがき・物干し
    const s = rnd() < 0.5 ? -1 : 1,
      cz = h.z + h.d / 2 + 2.6;
    if (rnd() < 0.5 && clear(h.x + s * h.w * 0.3, cz) && clear(h.x + s * h.w * 0.3, cz + 1.6, 0.6))
      parkCar(h.x + s * h.w * 0.3, cz, rnd(-0.06, 0.06) + (rnd() < 0.5 ? N : 0));
    else if (rnd() < 0.6 && clear(h.x + s * (h.w / 2 + 1.7), h.z, 1))
      parkCar(h.x + s * (h.w / 2 + 1.7), h.z + 1, rnd() < 0.5 ? N : 0);
    const k = rnd() < 0.5 ? 'hedge' : 'blockwall',
      fz = h.z + h.d / 2 + 4.6;
    for (let x = h.x - h.w / 2; x <= h.x + h.w / 2; x += 3.2)
      if (Math.abs(x - h.x - s * h.w * 0.3) > 2.6 && roadDist(x, fz) > 1 && clear(x, fz, 1)) {
        place(k, x, fz, 0);
        addBox(x, fz, 3, 0.5, 1.2);
      }
    for (const q of [-1, 1]) {
      const x = h.x + q * (h.w / 2 + 1.5);
      if (roadDist(x, h.z) > 2 && clear(x, h.z - 1, 1.1) && rnd() < 0.7)
        for (let i = -1; i < 2; i++)
          if (rnd() < 0.7) shrubs.push({ x, z: h.z + i * 2.4, ry: rnd(6), s: rnd(0.9, 1.5) });
    }
    if (rnd() < 0.22 && clear(h.x - s * h.w * 0.25, cz + 0.4, 1.4)) place('laundry', h.x - s * h.w * 0.25, cz, 0);
  }
}
/* ---------- 大きな建物・店 ---------- */
// 校庭の 遊具・花だん・朝礼台（まん中は サッカーと たたかいの ために あける）
function yard(x, z, w, d) {
  const E = x + w / 2,
    W = x - w / 2,
    S = z + d / 2,
    B = z - d / 2;
  for (const q of [-28, -23.4, -18.8, 9, 13.6, 18.2]) {
    place('y_kadan', SC.x + q, SC.z + 7.9);
    addBox(SC.x + q, SC.z + 7.9, 4.1, 1.2, 0.3);
  }
  for (const q of [-10.6, 24.5]) {
    place('y_asagao', SC.x + q, SC.z + 7.6);
    addBox(SC.x + q, SC.z + 7.6, 3.2, 0.5, 0.5);
  }
  place('y_stage', x + 1, B - 1.2, N);
  addBox(x + 1, B - 1.2, 2.4, 1.8, 0.98);
  place('y_hyaku', W + 3.5, B - 2);
  addBox(W + 3.5, B - 2, 0.7, 0.7, 1.8);
  place('y_flags', x + 13, B - 1.6);
  addBox(x + 13, B - 1.6, 5.4, 0.9, 0.5);
  for (const [q, r] of [
    [-26, 0],
    [-19.5, 0]
  ]) {
    place('y_tent', x + q, B + 2.4, N + r);
    for (const a of [-2.7, 0, 2.7]) for (const c of [-1.8, 1.8]) addCircle(x + q + a, B + 2.4 + c, 0.12, 3);
    addBox(x + q, B + 1.9, 4.6, 0.7, 0.75);
  }
  // 東がわ：遊具
  place('y_jungle', E - 2.2, B + 4.5, 0, undefined, 1.6);
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) addCircle(E - 2.2 + a * 1.35, B + 4.5 + b * 1.35, 0.3, 2.2);
  place('y_slide', E - 1.8, B + 14, 0, undefined, 1.35);
  addBox(E - 1.8, B + 12.8, 0.9, 2, 2.3);
  place('y_untei', E - 1.6, B + 22, N / 2, undefined, 1.2);
  for (const s of [-1, 1]) addBox(E - 1.6, B + 22 + s * 2.5, 0.9, 0.35, 2);
  place('y_bars', E - 1.4, B + 30, N / 2, undefined, 1.15);
  for (const q of [-3.1, -1, 1, 3.1]) addCircle(E - 1.4, B + 30 + q, 0.12, 1.7);
  place('y_uni', x + 27, S + 1.5);
  addBox(x + 27, S + 1.5, 4, 0.5, 0.8);
  // 西がわ：タイヤとび・バスケット
  place('y_tires', W + 3.4, z + 8, N / 2, undefined, 1.3);
  for (let i = 0; i < 6; i++) addBox(W + 3.4, z + 8 + (i - 2.5) * 1.3, 0.95, 0.3, 0.58);
  for (const q of [-9, 0]) {
    place('y_hoop', W + 2.6, z + q, N / 2);
    addCircle(W + 2, z + q, 0.15);
  }
  place('y_balls', W + 3, z - 13, 0.3);
  addBox(W + 3, z - 13, 1.1, 0.8, 0.9);
  for (const [q, r] of [
    [-19, -11],
    [-12, -8.4],
    [6, 9.6],
    [21, -6.5],
    [30.5, 7]
  ])
    place('y_ball', x + q, z + r, q);
  for (let i = 0; i < 4; i++) {
    place('y_hurdle', x - 8 + i * 4, S - 1.4, N / 2);
    addBox(x - 8 + i * 4, S - 1.4, 0.2, 1.2, 0.8);
  }
  for (const q of [-16, 2, 20]) {
    place('l_bench', x + q, S + 1.6, N);
    addBox(x + q, S + 1.6, 1.8, 0.7, 0.5);
  }
}
// 駐車場の 小物（[名前, x, z, 向き, 当たりの はば, おくゆき, 高さ]）
function litter(L) {
  for (const [n, x, z, r = 0, w, d, h] of L) {
    place(n, x, z, r);
    if (w) addBox(x, z, w, d, h, -99, 99, r);
  }
}
function slots(x0, x1, z, d, full = 0.5, dir = 1) {
  for (let x = x0; x < x1 - 1; x += 2.6) place('l_stop', x + 1.3, z + dir * 1.95, 0);
  for (let x = x0; x <= x1 + 0.1; x += 2.6) {
    patch('line', x, z, 0.1, d, 0.075, 0, 1);
    if (x < x1 - 1 && rnd() < full) parkCar(x + 1.3, z + rnd(-0.3, 0.3), dir > 0 ? 0 : N);
  }
}
function slotsV(x, z0, z1, d, full = 0.5) {
  for (let z = z0; z < z1 - 1; z += 2.6) place('l_stop', x + 1.95, z + 1.3, N / 2);
  for (let z = z0; z <= z1 + 0.1; z += 2.6) {
    patch('line', x, z, d, 0.1, 0.075, 0, 1);
    if (z < z1 - 1 && rnd() < full) parkCar(x + rnd(-0.3, 0.3), z + 1.3, (N / 2) * (rnd() < 0.5 ? 1 : -1));
  }
}
function town() {
  for (const [m, ...r] of LOTS)
    patch(
      m,
      r[0],
      r[1],
      r[2],
      r[3],
      m === 'sand' ? 0.035 : 0.05,
      r[4] || 0,
      m === 'sand' ? 2.2 : 2.6,
      m === 'sand' ? [1, 1, 1] : [1.12, 1.12, 1.14]
    );
  const Y = H(SC.x, SC.z),
    roof = Y + 11.1,
    line = (x, z, w, d) => patch('line', x, z, w, d, 0.05, 0, 1),
    fenceX = (x0, x1, z) => {
      for (let x = x0 + 2; x < x1; x += 4) place('fence', x, z, 0);
      addBox((x0 + x1) / 2, z, x1 - x0, 0.2, 1.1);
    },
    fenceZ = (x, z0, z1) => {
      for (let z = z0 + 2; z < z1; z += 4) place('fence', x, z, N / 2);
      addBox(x, (z0 + z1) / 2, 0.2, z1 - z0, 1.1);
    };
  // 学校
  place('school', SC.x, SC.z, 0, Y);
  addBox(SC.x, SC.z, 74, 12, 11, -99, roof - 0.6);
  addPlatform(SC.x, SC.z, 74, 12, roof, 'stone');
  addPlatform(SC.x, SC.z + 7.9, 9.2, 3.5, H(SC.x, SC.z + 8) + 0.46, 'stone'); // 玄関の 段
  props.roof = { x: SC.x, z: SC.z, y: roof };
  for (const s of [-1, 1]) {
    addBox(SC.x, SC.z + s * 5.9, 74, 0.3, 12.5, roof - 0.5);
    addBox(SC.x + s * 36.9, SC.z, 0.3, 12, 12.5, roof - 0.5);
  }
  addBox(SC.x - 4, SC.z - 1.4, 15, 7, 14.5, roof - 0.5);
  addBox(SC.x - 32, SC.z - 0.6, 6.5, 5.5, 13, roof - 0.5);
  addBox(SC.x + 31, SC.z - 0.6, 6.5, 5.5, 13, roof - 0.5);
  for (const s of [-1, 1]) {
    addCircle(SC.x + s * 18, SC.z - 2.5, 1.4, 14);
    addBox(SC.x + s * 4.2, SC.z + 9.6, 0.6, 0.6, 3.4);
  }
  place('gym', GY.x, GY.z, 0);
  addBox(GY.x, GY.z, 27, 23, 9);
  addBox(GY.x, GY.z + 13.4, 22, 4.2, 4);
  place('pool2', PO.x, PO.z, 0);
  addBox(PO.x, PO.z, 11, 19, 2);
  place('h15b', CL.x, CL.z, 0, undefined, [0.85, 1, 1.6], 'g');
  addBox(CL.x, CL.z, 12, 12.5, 4);
  place('ware', -62, -143, 0, undefined, [0.55, 0.8, 0.8], 's');
  addBox(-62, -143, 8.6, 8, 4);
  {
    const { x, z, w, d } = GR,
      X = x + 2,
      a = w - 14,
      b = d - 6;
    for (const s of [-1, 1]) {
      line(X, z + (s * b) / 2, a, 0.12);
      line(X + (s * a) / 2, z, 0.12, b);
      line(X + s * (a / 2 - 9), z, 0.12, 17);
      for (const q of [-1, 1]) line(X + s * (a / 2 - 4.5), z + q * 8.5, 9, 0.12);
      place('goal', X + s * (a / 2 + 0.1), z, s > 0 ? -N / 2 : N / 2);
    }
    line(X, z, 0.12, b);
    for (let i = 0; i < 20; i++) {
      const t = (i / 20) * 6.283;
      patch('line', X + Math.cos(t) * 5, z + Math.sin(t) * 5, 0.12, 1.6, 0.05, -t, 1);
    }
    props.goalE = X + a / 2;
    props.goalW = X - a / 2;
    for (let i = 0; i < 4; i++) {
      place('bignet', x - w / 2 - 1, z - d / 2 + 5 + i * 9, N / 2);
    }
    addBox(x - w / 2 - 1, z, 0.3, 38, 9);
    fenceX(x - w / 2 - 2, -131, z + d / 2 + 3.2);
    fenceX(-123, -56, z + d / 2 + 3.2);
    for (const gx of [-131, -123]) {
      slab('concrete', 0.7, 2, 0.7, gx, H(gx, z + 21) + 0.9, z + d / 2 + 3.2);
      addBox(gx, z + d / 2 + 3.2, 0.7, 0.7, 2);
    }
    place('bikes', -58, -72, 0);
    yard(x, z, w, d);
  }
  slots(GY.x - 14, GY.x + 12, GY.z + 22.5, 4.6, 0.45);
  lamp(
    { x: SC.x - 3, y: 3, z: SC.z + 9, size: 9, color: 0xffe0a8, pool: 10 },
    { x: GY.x, y: 3, z: GY.z + 16, size: 8, color: 0xffe0a8, pool: 9 }
  );
  // スーパー
  place('super', SU.x, SU.z, 0);
  addBox(SU.x, SU.z, 50, 21, 7);
  for (let i = 0; i < 8; i++) addCircle(SU.x - 24.4 + (i * 48.8) / 7, SU.z + 12.7, 0.2);
  addBox(SU.x + 14, SU.z - 11.5, 7, 2, 1);
  slots(SU.x - 15, SU.x + 37, SU.z + 20.5, 4.8, 0.62);
  slotsV(SU.x + 37.5, SU.z - 11, SU.z + 11, 4.8, 0.5);
  place('psign', SU.x + 39, SU.z + 30, 0);
  addCircle(SU.x + 39, SU.z + 30, 0.15);
  parkCar(SU.x + 14, SU.z - 15.6, N / 2, 'delivery');
  lamp(
    { x: SU.x - 12, y: 3, z: SU.z + 13, size: 15, color: 0xfff0d0, pool: 14 },
    { x: SU.x + 10, y: 3, z: SU.z + 13, size: 15, color: 0xfff0d0, pool: 14 },
    { x: SU.x - 6, y: 5.6, z: SU.z + 11.5, size: 9, color: 0xff6040, pool: 0 }
  );
  litter([
    ['l_carts', SU.x + 16.9, SU.z + 11.8, N / 2, 3.2, 1.3, 1],
    ['l_cart', SU.x + 4.5, SU.z + 15.6, 0.7, 0.6, 1, 1],
    ['l_cart', SU.x - 13, SU.z + 23.6, 2.3, 0.6, 1, 1],
    ['l_gacha', SU.x + 13, SU.z + 11, 0, 1.9, 0.5, 1.3],
    ['l_ice', SU.x + 5.4, SU.z + 11.1, 0, 1.5, 0.7, 0.9],
    ['l_bench', SU.x + 0.6, SU.z + 11.1, 0, 1.8, 0.7, 0.5],
    ['l_bench', SU.x - 10.6, SU.z + 11.1, 0, 1.8, 0.7, 0.5],
    ['l_boxes', SU.x + 7.6, SU.z - 12, 0.1, 1.3, 1.2, 0.9],
    ['l_boxes', SU.x + 5.9, SU.z - 12.3, -0.2, 1.3, 1.2, 0.9],
    ['l_cone', SU.x + 10.2, SU.z - 13.6],
    ['l_cone', SU.x + 18, SU.z - 13.6],
    ['l_cone', SU.x + 21.4, SU.z + 15.2],
    ['l_cone', SU.x + 22.9, SU.z + 15.2],
    ['l_lamp', SU.x + 5.8, SU.z + 23.6, 0, 0.5, 0.5, 3],
    ['l_lamp', SU.x + 26.6, SU.z + 23.6, 0, 0.5, 0.5, 3],
    ['l_lamp', GY.x - 1, GY.z + 25.2, 0, 0.5, 0.5, 3],
    ['l_lamp', HA.x + 34.5, HA.z + 2, N / 2, 0.5, 0.5, 3],
    ['l_psign', HA.x + 25, HA.z + 19.5, 0, 0.2, 0.2, 3],
    ['l_bench', HA.x - 9, HA.z + 8.6, 0, 1.8, 0.7, 0.5],
    ['l_bench', HA.x + 9, HA.z + 8.6, 0, 1.8, 0.7, 0.5],
    ['y_kadan', HA.x - 14, HA.z + 8.9, 0, 4.1, 1.2, 0.3],
    ['y_kadan', HA.x + 14, HA.z + 8.9, 0, 4.1, 1.2, 0.3],
    ['l_cone', HA.x + 19.5, HA.z + 15.5],
    ['l_ice', CO.x - 7.4, CO.z + 5.9, 0, 1.5, 0.7, 0.9],
    ['l_gacha', CO.x + 7.6, CO.z + 5.9, 0, 1.9, 0.5, 1.3],
    ['l_cone', CO.x - 10.6, CO.z + 5.9],
    ['l_bench', ST.x + 29.5, ST.z - 8.4, N, 1.8, 0.7, 0.5]
  ]);
  lamp(
    { x: SU.x + 5.8, y: 5.5, z: SU.z + 23.6, size: 10, color: 0xf0f4ff, pool: 11 },
    { x: SU.x + 26.6, y: 5.5, z: SU.z + 23.6, size: 10, color: 0xf0f4ff, pool: 11 },
    { x: HA.x + 34.5, y: 5.5, z: HA.z + 2, size: 10, color: 0xf0f4ff, pool: 11 }
  );
  // 役場と公園
  place('hall', HA.x, HA.z, 0);
  addBox(HA.x, HA.z, 38, 15, 12);
  for (const s of [-1, 1]) addBox(HA.x + s * 4.8, HA.z + 11.5, 0.8, 0.8, 4);
  slotsV(HA.x + 27, HA.z - 11, HA.z + 15, 4.6, 0.6);
  slotsV(HA.x + 42, HA.z - 11, HA.z + 15, 4.6, 0.6);
  slots(HA.x - 33, HA.x - 22, HA.z + 2, 4.6, 0.5);
  lamp({ x: HA.x, y: 3, z: HA.z + 9.6, size: 9, color: 0xffe0b0, pool: 9 });
  place('fountain', PK.x + 9, PK.z, 0);
  addCircle(PK.x + 9, PK.z, 2.7, 0.6);
  props.fountain = { x: PK.x + 9, z: PK.z };
  for (const [a, b, r] of [
    [-20, -3, 0],
    [2, -4, 0],
    [17, -4, 0],
    [-4, 6, N]
  ]) {
    place('bench', PK.x + a, PK.z + b, r);
    addBox(PK.x + a, PK.z + b, 1.8, 0.6, 0.9);
  }
  place('azumaya', PK.x + 24, PK.z - 3);
  for (const a of [-1, 1]) for (const b of [-1, 1]) addCircle(PK.x + 24 + a * 1.5, PK.z - 3 + b * 1.5, 0.16);
  {
    const x = PK.x - 18,
      z = PK.z - 6;
    props.swing = model('swing', scene);
    props.swing.position.set(x, H(x, z) + 3.35, z);
    slab('bark', 3.6, 0.17, 0.17, x, H(x, z) + 3.42, z);
    for (const s of [-1, 1])
      for (const q of [-1, 1]) {
        const g = H(x, z);
        slab('bark', 0.14, 3.7, 0.14, x + s * 1.7, g + 1.7, z + q * 0.8, q * -0.45);
      }
    for (const s of [-1, 1]) addCircle(x + s * 1.7, z, 0.5);
  }
  // コンビニ・駅前
  place('conbini', CO.x, CO.z, 0);
  addBox(CO.x, CO.z, 22, 10.4, 5);
  slots(CO.x - 11, CO.x + 11, CO.z + 9, 4.6, 0.4);
  slots(CO.x - 8, CO.x + 11, CO.z + 17.5, 4.6, 0.55, -1);
  lamp(
    { x: CO.x - 5, y: 2.4, z: CO.z + 6, size: 14, color: 0xeaf4ff, pool: 13 },
    { x: CO.x + 6, y: 2.4, z: CO.z + 6, size: 14, color: 0xeaf4ff, pool: 13 }
  );
  slots(ST.x + 34, ST.x + 45, ST.z - 2, 4.4, 0.6);
  place('phonebox', ST.x + 24, ST.z - 8.5, N);
  addBox(ST.x + 24, ST.z - 8.5, 1, 1, 2.5);
  place('post', ST.x + 22, ST.z - 8.6, N);
  addCircle(ST.x + 22, ST.z - 8.6, 0.3);
  props.post = [ST.x + 22, ST.z - 8.6];
  props.phone = [ST.x + 24, ST.z - 8.5];
  // ガソリンスタンド（県道に面して北むき）
  {
    const { x, z } = GS;
    place('gasstand', x, z, N);
    for (const s of [-1, 1]) {
      addBox(x + s * 3.6, z - 2.6, 0.4, 0.4, 5);
      addBox(x + s * 1.6, z - 2.6, 1, 0.6, 2);
    }
    addBox(x, z + 4.6, 9.2, 4.8, 3.6);
    addBox(x - 6.6, z + 2.4, 1.9, 1.6, 1.2);
    addCircle(x + 9.6, z - 6.4, 0.3);
    addBox(x, z + 7.4, 22, 0.3, 1.2);
    lamp({ x, y: 4.1, z: z - 2.6, size: 13, color: 0xf0f6ff, pool: 13 });
    parkCar(x + 2.9, z - 4.7, N / 2 + 0.05, 'sedan', 'silver');
    for (const a of [-9, -6]) place('n_wash', x + a, z - 6.8, N);
  }
  // 商店：駄菓子屋と食堂
  place('dagashi', 20, -23.5);
  addBox(20, -23.5, 9, 7, 6);
  addBox(23.2, -19.25, 1.5, 0.8, 1);
  addBox(16.2, -19.5, 1, 0.5, 1.5);
  addBox(20.4, -19.1, 1.8, 0.4, 0.6);
  place('vending', 28.8, -21.1);
  addBox(29, -21.1, 2.9, 0.8, 2);
  lamp(
    { x: 28.8, y: 1.3, z: -20.4, size: 5, color: 0xd8f0ff, pool: 5 },
    { x: 20, y: 2, z: -19, size: 8, color: 0xffb860, pool: 8 }
  );
  place('shokudo', 40, -23.5);
  addBox(40, -23.5, 11.2, 7.6, 6);
  addBox(43.2, -19.5, 2.4, 0.7, 2);
  lamp(
    { x: 41.4, y: 2.1, z: -19, size: 7, color: 0xff8848, pool: 8 },
    { x: 39, y: 1.6, z: -19.3, size: 7, color: 0xffb060, pool: 7 }
  );
  place('n_hiya', 33.4, -17.8, 0.2);
  place('n_hiya', 46.4, -17.6, -0.2);
  keepOut.push([30, -22, 20]);
  // 空き地（消防団の集合場所）
  {
    const x = PZ.x + 10,
      z = PZ.z - 5.4;
    place('firehouse', x, z);
    addBox(x, z, 4.8, 5.2, 3.4);
    place('firetower', x - 6.5, z);
    for (const a of [0, 1, 2, 3])
      addCircle(x - 6.5 + Math.cos(N / 4 + (a * N) / 2) * 1.5, z + Math.sin(N / 4 + (a * N) / 2) * 1.5, 0.22);
    place('bosai', PZ.x - 13, PZ.z - 7);
    addCircle(PZ.x - 13, PZ.z - 7, 0.25);
    place('warnsign', PZ.x - 5, PZ.z + 8.6, 0);
    addBox(PZ.x - 5, PZ.z + 8.6, 1.6, 0.2, 1.8);
    props.bell = [x - 6.5, z];
    for (let i = 0; i < 4; i++) place('n_matsuri', PZ.x - 12 + i * 3, PZ.z + 8.4, 0);
  }
  // 車屋・倉庫・トラックだまり
  place('carshop', CA.x, CA.z, 0, undefined, 1, 'b');
  addBox(CA.x, CA.z, 30, 15, 8);
  lamp({ x: CA.x + 8, y: 2.6, z: CA.z + 8, size: 13, color: 0xf0f6ff, pool: 12 });
  ['sports', 'van', 'sedan', 'keicar'].forEach((n, i) =>
    parkCar(CA.x - 11 + i * 6.5, CA.z + 13.5, 0.5, n, ['yellow', 'navy', 'red', 'cream'][i])
  );
  for (const [a, b, n] of [
    [22, -14, 'delivery'],
    [30, -14, 'delivery'],
    [36, 2, 'delivery'],
    [24, 12, 'keitora'],
    [27, 12, 'keitora'],
    [33, 12, 'van']
  ])
    parkCar(CA.x + a, CA.z + b, N + 0.1, n);
  for (const a of [-14, -11, 10, 13]) place('n_wash', CA.x + a, CA.z + 17, 0);
  for (const [px, py, s, t, r] of [
    [1524, 838, 1, 'g', 0.1],
    [1540, 888, 1, 's', 0.1],
    [1270, 940, 0.9, 's', 0],
    [58, 528, 0.8, 'b', 0.05],
    [108, 536, 0.35, 'g', 0]
  ]) {
    const [x, z] = W(px, py);
    place('ware', x, z, r, undefined, s, t);
    addBox(x, z, 16 * s, 10 * s, 5 * s, -99, 99, r);
    keepOut.push([x, z, 10 * s]);
  }
  // 野球場
  {
    const { x, z, w, d } = BA;
    for (let i = 0; i < 4; i++) {
      place('bignet', x - w / 2 - 0.5, z - d / 2 + 5 + i * 10, N / 2);
      place('bignet', x + w / 2 + 0.5, z - d / 2 + 5 + i * 10, N / 2);
    }
    for (let i = 0; i < 6; i++) place('bignet', x - w / 2 + 3 + i * 10, z + d / 2 + 0.5, 0);
    addBox(x - w / 2 - 0.5, z, 0.3, d, 9);
    addBox(x + w / 2 + 0.5, z + 4, 0.3, d - 8, 9);
    addBox(x, z + d / 2 + 0.5, w, 0.3, 9);
    props.home = { x: x + 17, z: z + 11 };
    const B = props.home;
    for (const [a, b] of [
      [0, 0],
      [-18, 0],
      [-18, -18],
      [0, -18]
    ])
      patch('line', B.x + a, B.z + b, 0.5, 0.5, 0.05, 0.78, 1);
    line(B.x - 12, B.z - 0.1, 24, 0.1);
    line(B.x + 0.1, B.z - 12, 0.1, 24);
    place('ware', CH.x, CH.z, 0, undefined, [0.85, 1, 1.5], 'g');
    addBox(CH.x, CH.z, 13.5, 15, 5);
    place('shed', x + w / 2 + 4, z - 12, N / 2);
    addBox(x + w / 2 + 4, z - 12, 3.6, 5, 3);
  }
  // 農家（おばあちゃんの家）
  {
    const { x, z } = BB,
      K = z - 4,
      g = H(x, z);
    place('kominka', x, K);
    addBox(x, K, 12.2, 7.7, 6);
    addPlatform(x - 1.9, K + 4.42, 7.9, 1.25, g + 0.53, 'wood');
    keepOut.push([x, z, 15]);
    lamp({ x: x - 1.9, y: 1.6, z: K + 5.5, size: 6, color: 0xffa550, pool: 6 });
    props.baa = { x, z: K, g };
    place('pump', x - 10, K + 4.5);
    props.pump = model('pumphandle', scene);
    props.pump.position.set(x - 10, g + 1.2, K + 4.3);
    addBox(x - 10, K + 4.9, 0.9, 1.7, 1.2);
    props.melon = model('melon', scene);
    props.melon.position.set(x - 3.6, g + 0.54, K + 4.4);
    place('laundry', x + 8, K + 7, 0.1);
    place('asagao', x + 5, K + 4.6);
    place('shed', x + 9.5, z + 7, N);
    addBox(x + 9.5, z + 7, 5, 3.6, 3);
    parkCar(x - 9, z + 8, N / 2, 'keitora');
  }
  for (const [a, b, c, d, s] of [
    [202, 728, 262, 640, 2.05],
    [282, 838, 362, 700, 2.3]
  ]) {
    const [x0, z0] = W(a, b),
      [x1, z1] = W(c, d),
      r = -Math.atan2(z1 - z0, x1 - x0),
      x = (x0 + x1) / 2,
      z = (z0 + z1) / 2;
    place('greenhouse', x, z, r, undefined, [s, 1.5, 1.9]);
    addBox(x, z, 13 * s, 9.5, 4, -99, 99, r);
    keepOut.push([x, z, 13]);
  }
  {
    const [x, z] = W(215, 747);
    props.tractor = [x, z];
  }
  {
    const x = -17.5,
      z = 126;
    place('chokubai', x, z, N / 2);
    addBox(x - 0.5, z, 1.5, 4.4, 2.6);
    keepOut.push([x, z, 5]);
    place('n_yasai', x + 2, z - 3.4, N / 2);
    place('n_suika', x + 2, z + 3.4, N / 2);
    props.choku = [x, z];
  }
  place('busstop', -12.6, 24, N / 2);
  addBox(-13.6, 24, 0.3, 4.8, 2.6);
  addBox(-12.6, 26.3, 2.2, 0.15, 2.6);
  addBox(-12.6, 21.7, 2.2, 0.15, 2.6);
  addBox(-13.15, 24, 0.5, 3.6, 0.6);
  addCircle(-11.7, 20.7, 0.15);
  keepOut.push([-13, 24, 5]);
  props.bus = [-12.6, 24];
  // お墓と神社
  const gy = H(GV.x, GV.z);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 6; i++) {
      const x = GV.x - 10 + i * 2.4,
        z = GV.z - 5.5 + r * 3.4;
      place('ohaka', x, z, 0);
      addBox(x, z, 1, 1, 1.8);
    }
  props.grave = { x: GV.x - 10, z: GV.z + 1.6, y: gy };
  for (let i = 0; i < 7; i++) {
    place('hedge', GV.x - 11 + i * 3.1, GV.z - 7.6, 0);
  }
  addBox(GV.x - 1.5, GV.z - 7.6, 22, 0.8, 1.2);
  place('jizo', GV.x + 11.5, GV.z + 3, -N / 2);
  addBox(GV.x + 11.5, GV.z + 3, 1.5, 3.8, 3);
  props.jizo = [GV.x + 11.5, GV.z + 3];
  keepOut.push([GV.x, GV.z, 15]);
  shrine();
  kimoba();
  place('hideout', -214, -150, 0.6);
  addCircle(-215, -151.3, 0.9);
  addCircle(-213.2, -151.8, 0.8);
  props.hide = [-214, -150];
  place('kakashi', 14, 186, 0.3);
  addCircle(14, 186, 0.3);
  for (const [x, z, r] of [
    [-12, -33, 0.7],
    [11.5, -15.6, N],
    [54, -4.5, N],
    [64.6, -15.4, 0],
    [165, -76, N / 2],
    [-54, -47, 0]
  ]) {
    place('signal', x, z, r);
    addCircle(x, z, 0.16);
  }
  for (const [x, z, r] of [
    [-136, 8, N / 2],
    [-103, -19, -N / 2],
    [63, 47.6, 0],
    [-95, 9, 0],
    [104, 46, N],
    [162, -84, 0]
  ]) {
    place('stopsign', x, z, r);
    addCircle(x, z, 0.1);
  }
  place('mirror', -208, -62, -0.6);
  addCircle(-208, -62, 0.1);
  place('mirror', 173.5, -79, 2.4);
  addCircle(173.5, -79, 0.1);
  for (let i = 0; i < 9; i++) {
    place('guardrail', 190 + i * 2.1, -36.5 + i * 3.4, -N / 2 - 0.55 + N);
  }
  place('warnsign2', 9, 108, -0.5);
  addBox(9, 108, 1.4, 0.8, 1.8);
  // ぼくの 実家：家・門・庭
  place('jikka', HO.x, HO.z);
  place('jikka_gate', HO.x + 1, HO.z + 13.4);
  place('jikka_niwa', HO.x + 4.1, HO.z + 3.9);
  for (let i = 0; i < 6; i++) place('stepstone', HO.x + 1.1 + (i % 2) * 0.25, HO.z + 5.6 + i * 1.25, i * 1.3);
  for (const z of [-3, 1.2, 5.4]) place('hedge', HO.x - 9.6, HO.z + z, Math.PI / 2);
  lamp({ x: HO.x + 1.2, y: 2.3, z: HO.z + 4, size: 5, color: 0xffb866, pool: 6 });
  lamp({ x: HO.x - 2.6, y: 1.5, z: HO.z + 3.2, size: 6, color: 0xffa550, pool: 6 });
  lamp({ x: HO.x - 2, y: 4.9, z: HO.z + 2.4, size: 4.5, color: 0xffc070, pool: 0 });
  place('pool', HO.x + 4.8, HO.z + 7.2);
  addCircle(HO.x + 4.8, HO.z + 7.2, 1, 0.5);
  place('asagao', HO.x + 5.6, HO.z + 4.2);
  place('carport', HO.x + 21, HO.z - 1);
  props.garage = { x: HO.x + 21, z: HO.z - 1 };
  slotsV(HO.x + 23.4, HO.z - 17, HO.z - 7, 4.4, 0.6);
  props.bike = makeBike(scene);
  dyeBike(props.bike);
  scene.add(props.bike);
  props.bike.rotation.order = 'YXZ';
  props.bike.position.set(HO.x - 6.4, H(HO.x - 6.4, HO.z + 6.5), HO.z + 6.5);
  props.bike.rotation.y = 2.4;
  for (const [px, py, n, r] of [
    [150, 200, 7, 8],
    [170, 290, 6, 9],
    [300, 285, 5, 8],
    [345, 290, 4, 5],
    [500, 285, 4, 5],
    [540, 285, 3, 3],
    [650, 220, 5, 8],
    [650, 130, 5, 8],
    [420, 90, 10, 14],
    [600, 88, 6, 10],
    [1100, 375, 4, 7],
    [1230, 395, 5, 9],
    [1290, 370, 4, 7],
    [1340, 350, 3, 5],
    [1060, 300, 5, 10],
    [1290, 225, 7, 8],
    [1400, 320, 4, 6],
    [1480, 340, 6, 8],
    [1420, 420, 4, 6],
    [1280, 500, 7, 9],
    [1350, 570, 4, 5],
    [1070, 590, 4, 6],
    [250, 545, 10, 11],
    [480, 560, 7, 8],
    [230, 790, 7, 8],
    [1210, 800, 14, 16],
    [1260, 870, 10, 14],
    [1420, 930, 6, 8],
    [1560, 650, 16, 18],
    [1610, 530, 5, 6],
    [820, 380, 4, 6],
    [780, 440, 3, 3],
    [720, 600, 5, 8],
    [1260, 30, 6, 8],
    [1310, 160, 5, 7]
  ]) {
    const [x, z] = W(px, py);
    copse.push([x, z, n, r]);
  }
}
/* ---------- 字のある板・路面の字 ---------- */
function words(text, w, h, { bg = null, fg = '#fff', font = '900', px = 128, vert = false } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round((px * w) / h);
  c.height = px;
  const g = c.getContext('2d');
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, c.width, px);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const a = [...text],
    n = text.split('\n');
  if (vert) {
    const s = px / a.length;
    g.font = `${font} ${s * 0.96}px sans-serif`;
    a.forEach((t, i) => g.fillText(t, c.width / 2, s * (i + 0.55)));
  } else
    n.forEach((t, i) => {
      let s = (px / n.length) * 0.74;
      g.font = `${font} ${s}px sans-serif`;
      const m = g.measureText(t).width;
      if (m > c.width * 0.9) {
        s *= (c.width * 0.9) / m;
        g.font = `${font} ${s}px sans-serif`;
      }
      g.fillText(t, c.width / 2, (px * (i + 0.54)) / n.length);
    });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshLambertMaterial({
    map: t,
    transparent: !bg,
    depthWrite: !!bg,
    polygonOffset: !bg,
    polygonOffsetFactor: -2
  });
}
function board(text, x, z, ry, { w = 1.5, h = 0.5, y = 1.45, bg = '#5b4128', fg = '#f6efdc', legs = true } = {}) {
  // 木の案内板
  const g = H(x, z),
    c = Math.cos(ry),
    s = Math.sin(ry);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), words(text, w, h, { bg, fg }));
  m.position.set(x + s * 0.046, g + y, z + c * 0.046);
  m.rotation.y = ry;
  scene.add(m);
  slab('wood', w + 0.1, h + 0.1, 0.07, x, g + y, z, 0, 1.2, ry);
  if (legs)
    for (const q of [-1, 1])
      slab(
        'wood',
        0.1,
        y + 0.3,
        0.1,
        x + c * q * w * 0.36 - s * 0.03,
        g + (y + 0.2) / 2 - 0.1,
        z - s * q * w * 0.36 - c * 0.03,
        0,
        1.2,
        ry
      );
  addBox(x, z, w, 0.25, y + 0.4, -99, 99, ry);
}
function onRoad(mat, x, z, w, d, ry) {
  const m = new THREE.PlaneGeometry(w, d, 2, 4).rotateX(-N / 2),
    P = m.attributes.position,
    c = Math.cos(ry),
    s = Math.sin(ry);
  for (let i = 0; i < P.count; i++) {
    const a = P.getX(i),
      b = P.getZ(i),
      X = x + a * c + b * s,
      Z = z - a * s + b * c;
    P.setXYZ(i, X, H(X, Z) + 0.1, Z);
  }
  m.computeVertexNormals();
  const q = new THREE.Mesh(m, mat);
  q.receiveShadow = true;
  scene.add(q);
}
function streets() {
  // マンホール・路面の字・ごみ置き場
  tiny = true;
  ROADS.forEach((r, i) => {
    if (r.kind === 'dirt') return;
    for (let k = 5 + (i % 3); k < r.line.length - 2; k += 13) {
      const [x, z] = r.line[k];
      if (
        Math.abs(x) < 255 &&
        Math.abs(z) < 255 &&
        riverDist(x, z) > 20 &&
        roadDist(x, z, i) > 2 &&
        Math.abs(railDist(x, z)) > 6
      )
        place('manhole', x + 0.9, z + 0.5, i, H(x, z) + 0.06);
    }
  });
  for (const [x, z] of [
    [-60, 15.5],
    [-140, 3],
    [70, 33],
    [118, 38],
    [-36, -86],
    [88, -85]
  ]) {
    let X = x,
      Z = z,
      b = -9;
    for (let i = -12; i <= 12; i += 2)
      for (let j = -12; j <= 12; j += 2) {
        const a = x + i,
          c = z + j,
          q = roadDist(a, c);
        if (
          q > 0.9 &&
          q < 2 &&
          !HOUSES.some(h => Math.abs(h.x - a) < h.w / 2 + 2 && Math.abs(h.z - c) < h.d / 2 + 2) &&
          !inLot(a, c, 1) &&
          !inField(a, c, 1) &&
          -Math.hypot(i, j) > b
        ) {
          b = -Math.hypot(i, j);
          X = a;
          Z = c;
        }
      }
    if (b > -9) {
      place('gomi', X, Z, 0);
      addBox(X, Z, 1.8, 0.9, 1);
      keepOut.push([X, Z, 1.5]);
    }
  }
  tiny = false;
  const stop = words('止まれ', 1.5, 4.2, { vert: true, px: 420, fg: '#e9e7dd' });
  for (const [i, e, o] of [
    [11, 1, -1.05],
    [10, 1, -1.05],
    [15, 1, 0.95],
    [17, 0, 1],
    [20, 1, -1]
  ]) {
    const r = ROADS[i],
      p = r.line,
      k = e ? p.length - 1 : 0,
      s = e ? -1 : 1,
      n = Math.min(p.length - 2, 5),
      a = p[k + s * n],
      b = p[k + s * (n - 1)],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz),
      ry = Math.atan2(-dx / l, -dz / l);
    onRoad(stop, a[0] - (dz / l) * -o, a[1] + (dx / l) * -o, 1.35, 3.6, ry);
  }
}
/* ---------- 展望台の丘 ---------- */
function lookout() {
  const { dx: X, dz: Z, ry, top } = HILL,
    c = Math.cos(ry),
    s = Math.sin(ry),
    L = (a, b) => [X + a * c + b * s, Z - a * s + b * c],
    y = top + 0.02;
  place('lookout', X, Z, ry, y);
  addPlatform(X, Z, 10, 7, y + 0.37, 'wood', ry);
  addPlatform(X, Z, 7, 5, y + 3.77, 'wood', ry);
  {
    const [x, z] = L(5.9, -1.7);
    addPlatform(
      x,
      z,
      4.9,
      1.3,
      (px, pz) => y + 0.4 + clamp((8.3 - ((px - X) * c - (pz - Z) * s)) / 4.7) * 3.37,
      'wood',
      ry
    );
  }
  const wall = (a, b, w, d, lo, hi) => {
    const [x, z] = L(a, b);
    addBox(x, z, w, d, 9, lo, hi, ry);
  };
  wall(-5, 0, 0.2, 7, y - 1, y + 2);
  wall(0, -3.5, 10, 0.2, y - 1, y + 2);
  wall(0, 3.5, 10, 0.2, y - 1, y + 2);
  wall(-3.5, 0, 0.2, 5, y + 3, y + 7);
  wall(0, -2.5, 7, 0.2, y + 3, y + 7);
  wall(0, 2.5, 7, 0.2, y + 3, y + 7);
  wall(3.5, 0.75, 0.2, 3.5, y + 3, y + 7);
  wall(5.9, -1.02, 4.4, 0.12, y + 1.3, y + 6);
  wall(5.9, -2.38, 4.4, 0.12, y, y + 6);
  for (const a of [-3.35, 0, 3.35]) for (const b of [-2.35, 2.35]) wall(a, b, 0.3, 0.3, y - 1, y + 7);
  const put = (n, a, b, r, h = 0.37, k = 1) => {
    const [x, z] = L(a, b);
    place(n, x, z, ry + r, y + h, k);
    return [x, z];
  };
  props.scope = put('scope', -2.9, 0.4, -N / 2, 3.77);
  put('scope', -4.3, -1.6, -N / 2);
  put('panorama', -4.2, 0.9, -N / 2);
  put('bench', 1.2, -2.7, 0);
  put('bench', -1.6, 2.7, N);
  put('bench', 2.4, 1.9, N, 3.77);
  props.deck = { X, Z, y: y + 0.37, up: y + 3.77, L, ry };
  const [bx, bz] = [X - 5.5, Z + 11];
  props.wish = [bx, bz];
  place('wishbell', bx, bz, ry - N / 2 + 0.25);
  addCircle(bx, bz, 0.5);
  lamp({ x: X, z: Z, y: 3.4, size: 6, color: 0xffc070, pool: 6 });
  {
    const q = L(7, 3.4);
    place('vending', q[0], q[1], ry + N);
    addBox(q[0], q[1], 2.9, 0.8, 2, -99, 99, ry);
    lamp({ x: q[0], y: 1.3, z: q[1], size: 4, color: 0xd8f0ff, pool: 4 });
  }
  board('赤橋展望台', X + 11, Z + 4, ry + N / 2 - 0.1, { w: 2, h: 0.55, y: 1.7 });
  board('展望台　→\n歩いて 3分', 221.4, -148.4, -0.5, { w: 1.5, h: 0.7 });
  board('← 展望台　／　町へ →', 216.5, -113.5, -N / 2 - 0.4, { w: 1.9, h: 0.45 });
  board('滝　→', 141.6, -208, -1.2, { w: 1, h: 0.45 });
  board('あまごの滝', 160.5, -235, N / 2 - 0.3, { w: 1.3, h: 0.5 });
  // 丸太の階段と手すり
  const p = ROADS.find(r => r.name === '展望台への山道').line,
    f = frame(p);
  for (let i = 5; i < f.length; i++) {
    const q = f[i],
      a = H(q.x, q.z);
    if (i % 1 === 0 && i > 9) slab('bark', 0.2, 0.2, 2.3, q.x, a + 0.03, q.z, 0, 1, Math.atan2(q.nx, q.nz));
    if (i % 2) continue;
    for (const e of [-1, 1]) {
      const x = q.x + q.nx * 2.1 * e,
        z = q.z + q.nz * 2.1 * e;
      if (H(q.x + q.nx * 6 * e, q.z + q.nz * 6 * e) < a - 1.4) {
        slab('bark', 0.13, 1.25, 0.13, x, a + 0.5, z);
        const u = f[Math.min(f.length - 1, i + 2)],
          X2 = u.x + u.nx * 2.1 * e,
          Z2 = u.z + u.nz * 2.1 * e,
          b = H(u.x, u.z),
          l = Math.hypot(X2 - x, Z2 - z);
        if (l > 0.5) {
          const g = new THREE.BoxGeometry(0.09, 0.09, Math.hypot(l, b - a));
          g.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.atan2(b - a, l)));
          for (const h of [0.55, 1])
            bake(g, 'bark', mtx((x + X2) / 2, (a + b) / 2 + h, (z + Z2) / 2, Math.atan2(X2 - x, Z2 - z)), undefined);
          addBox((x + X2) / 2, (z + Z2) / 2, 0.15, l, 2.4, -99, 99, Math.atan2(X2 - x, Z2 - z));
        }
      }
    }
  }
  keepOut.push([HILL.x, HILL.z, 15], [216.5, -113.5, 2], [221.4, -148.4, 2], [141.6, -208, 2], [162, -232, 5]);
  for (const [a, b, r] of [
    [213, -199, -N / 2],
    [165.3, -229, N / 2 + 0.3]
  ]) {
    place('bench', a, b, r);
    addBox(a, b, 0.7, 1.7, 0.9, -99, 99, 0);
  }
}
function waterfall() {
  const z = FALL.z,
    x = riverX(z),
    y1 = waterAt(200, z - 4),
    y0 = waterAt(200, z + 4);
  props.fall = { x, z, y0, y1 };
  for (let i = 0; i < 44; i++) {
    const s = i % 2 ? 1 : -1,
      t = Math.floor(i / 2) / 22,
      k = rnd(0.7, 1.9),
      a = x + s * (FALL.w * 0.95 + rnd(0, 1.2) + t * 9),
      b = z + (i % 4 < 2 ? rnd(-2.6, -0.6) : rnd(1.5, 4.5));
    place('rock', a, b, rnd(6), Math.max(H(a, b), y0 - 0.3) - 0.25 * k, [k, k * rnd(0.8, 1.4), k]);
  }
  for (const [o, k] of [
    [-1.4, 0.9],
    [1.7, 1.2],
    [0.3, 0.6]
  ])
    place('rock', x + o, z + 3.4, o, y0 - 0.35, k);
  scene.add(fallMesh(x, z + 0.2, FALL.w * 1.9, y1 + 0.05, y0 - 0.5));
  scene.add((props.mist = mist(x, z + 1.6, y0)));
  props.mist.userData.keep = 1;
}
const clearView = (x, z, h) => {
  const a = x - HILL.dx,
    b = z - HILL.dz,
    d = Math.hypot(a, b);
  if (Math.hypot(x - 185, z + 232) < 15 || (x > 172 && x < 214 && z < -196 && z > -240 && riverDist(x, z) < 27))
    return true;
  return (
    d < 95 &&
    (a * -Math.cos(HILL.ry) + b * Math.sin(HILL.ry)) / (d || 1) > 0.1 &&
    H(x, z) + h > HILL.top + 1.2 - d * 0.16
  );
}; // 展望台の前は、木を切って 見晴らしをよくする
const copse = [],
  shrubs = [];
function shrine() {
  const { x: X, z, h, base, top } = SHRINE,
    z0 = z + SHRINE.r1 + 0.5,
    z1 = z + SHRINE.r0 - 0.5,
    n = 54;
  for (let i = 0; i < n; i++)
    slab(
      'stone',
      4.6,
      0.7,
      0.55,
      X + rnd(-0.03, 0.03),
      base + (h * (i + 1)) / n - 0.2 + rnd(-0.012, 0.012),
      z0 + ((z1 - z0) * (i + 0.5)) / n
    );
  const L = z0 - z1;
  for (const s of [-1, 1]) {
    slab(
      'masonry',
      0.5,
      0.7,
      Math.hypot(L, h),
      X + s * 2.6,
      base + h / 2 + 0.28,
      (z0 + z1) / 2,
      Math.atan(h / (z0 - z1)),
      2.2
    );
    addBox(X + s * 2.75, (z0 + z1) / 2, 0.3, L, 99);
  }
  addPlatform(X, (z0 + z1) / 2, 5, L, (_, zz) => base + h * clamp((z0 - zz) / L) + 0.15 + (h * 0.6) / n, 'stone');
  slab('stone', 2.6, 0.1, 19, X, top + 0.02, z + 10);
  place('torii', X, z0 + 5);
  place('torii', X, z + 16.5, 0, top, 0.85);
  place('shrine', X, z - 7, 0, top);
  addBox(X, z - 7.2, 10.2, 8.8, 8);
  lamp({ x: X, y: 2.4, z: z - 1.6, size: 7, color: 0xffa550, pool: 6 });
  addPlatform(X, z, 35, 35, (a, b) => (H(a, b) > top - 0.12 ? top : -99), 'stone');
  for (const s of [-1, 1]) {
    addCircle(X + s * 2.47, z0 + 5, 0.42);
    addCircle(X + s * 2.1, z + 16.5, 0.36);
    place('komainu', X + s * 3.4, z + 12, s * -0.25, top);
    addBox(X + s * 3.4, z + 12, 1, 1.3, 2.4);
  }
  for (const [a, q] of [
    [-3.6, 6],
    [3.6, 6],
    [-3.6, 1],
    [3.6, 1]
  ]) {
    place('lantern', X + a, z + q, 0, top, 0.85);
    addCircle(X + a, z + q, 0.42);
    lamp({ x: X + a, y: 1.55, z: z + q, size: 2.6, color: 0xffa550, pool: 3 });
  }
  keepOut.push([X, z, 21], [X, z + 20, 6], [X, z + 30, 6], [X, z + 42, 7]);
}
function poles() {
  const list = [],
    add = pts =>
      pts.forEach(([x, z, ry], i) => {
        place('pole', x, z, ry);
        addCircle(x, z, 0.25);
        list.push([x, z, ry]);
        if (!i) return;
        const [a, b, rb0] = pts[i - 1],
          y0 = H(a, b),
          y1 = H(x, z),
          M = (m, n, t) => m + (n - m) * t;
        for (const [o, y, sag] of [
          [-0.85, 7.6, 1],
          [0, 7.6, 1.05],
          [0.85, 7.6, 1],
          [-0.5, 6.85, 1.25],
          [0.4, 6.85, 1.35]
        ])
          for (let k = 0; k < 8; k++)
            for (const t of [k / 8, (k + 1) / 8])
              wires.push(
                M(a + Math.cos(rb0) * o, x + Math.cos(ry) * o, t),
                y - sag * 4 * t * (1 - t) + M(y0, y1, t),
                M(b - Math.sin(rb0) * o, z - Math.sin(ry) * o, t)
              );
      });
  const along = (id, side, step, a, b) => {
    const p = ROADS[id].line,
      f = frame(p),
      o = [];
    let acc = step;
    for (let i = a; i < Math.min(b, f.length); i++) {
      acc += i ? Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) : 0;
      const q = f[i],
        d = side * (ROADS[id].w / 2 + (ROADS[id].kind === 'main' ? 2.1 : 0.6)),
        x = q.x + q.nx * d,
        z = q.z + q.nz * d;
      if (acc >= step && roadDist(x, z) > 0.3 && !inLot(x, z, 0.2) && Math.abs(x) < 255 && Math.abs(z) < 255) {
        o.push([x, z, Math.atan2(q.nz, -q.nx) + 0]);
        acc = 0;
      }
    }
    add(o);
  };
  const id = k => ROADS.findIndex(r => r.name === k);
  along(id('県道（西）'), 1, 33, 18, 999);
  along(id('県道（東）'), 1, 33, 3, 70);
  along(id('駅前通り'), -1, 33, 6, 999);
  along(id('北町通り'), -1, 34, 4, 999);
  along(id('学校うら通り'), 1, 34, 6, 999);
  along(id('役場通り'), 1, 33, 4, 999);
  along(id('峠道'), 1, 36, 30, 999);
  along(19, 1, 34, 3, 999);
  along(id('川ぞいの道'), 1, 36, 4, 999);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1c1f22 })));
  list.forEach(([x, z, ry], i) => {
    if (i % 2) return;
    let best = 9,
      B = [1, 0];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.283,
        d = roadDist(x + Math.sin(a) * 2, z + Math.cos(a) * 2);
      if (d < best) {
        best = d;
        B = [Math.sin(a), Math.cos(a), a];
      }
    }
    place('lamp', x, z, B[2] || 0);
    lamp({ x: x + B[0] * 1.15, y: 5, z: z + B[1] * 1.15, size: 3.6, color: 0xffe4b0, pool: 7 });
  });
}
function free(x, z, r = 0) {
  return (
    roadDist(x, z) > 1.8 + r &&
    riverDist(x, z) > 15 &&
    Math.abs(railDist(x, z)) > 4.5 &&
    pondR(x, z) > 1.14 &&
    !inField(x, z, 1.4) &&
    !inLot(x, z, 1 + r) &&
    !(Math.abs(x - SC.x) < 42 && Math.abs(z - SC.z) < 11) &&
    !(Math.abs(x - GY.x) < 18 && Math.abs(z - GY.z) < 18) &&
    !(Math.abs(x - SU.x) < 28 && Math.abs(z - SU.z) < 14) &&
    !(Math.abs(x - HA.x) < 22 && Math.abs(z - HA.z) < 11) &&
    !(Math.abs(x - CA.x) < 18 && Math.abs(z - CA.z) < 11) &&
    !keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + r)
  );
}
// 肝だめしの 林：くずれた 空き家・電話ボックス・井戸・枯れ木・墓（動く ものは kimo.js）
function kimoba() {
  const { x, z } = KIMO,
    [gx, gz] = KIMO.gate,
    low = (a, b, r) => Math.min(...[-1, 1].flatMap(i => [-1, 1].map(j => H(a + i * r, b + j * r))));
  place('haimon', gx, gz, KIMO.ry, low(gx, gz, 1) + 0.02);
  for (const s of [-1, 1]) addCircle(gx + Math.cos(KIMO.ry) * 1.7 * s, gz - Math.sin(KIMO.ry) * 1.7 * s, 0.25);
  place('haioku', x + 9.5, z + 0.3, -Math.PI / 2, low(x + 9.5, z + 0.3, 3.4) + 0.05);
  addBox(x + 9.5, z + 0.3, 6.2, 8.6, 5);
  addBox(x + 5.95, z - 1.2, 1.05, 5, 0.62);
  place('denwa', x - 6.3, z + 4.3, Math.PI);
  addBox(x - 6.3, z + 4.3, 1.25, 1.25, 3);
  place('ido', x - 0.6, z + 7.4, 0.4);
  addCircle(x - 0.6, z + 7.4, 1.15, 1.2);
  place('kareki', x - 1.5, z - 8.6, -0.25);
  addCircle(x - 1.5, z - 8.6, 0.5);
  place('sotoba', x + 5.4, z + 8.9, -2.5);
  addBox(x + 5.4, z + 8.9, 3.4, 1.2, 1.5, -99, 99, -2.5);
}
// 林の まん中は あけて、まわりを 杉で かこむ
const inKimo = (x, z, r = 0) =>
    Math.hypot(x - KIMO.x, z - KIMO.z) < 11.5 + r || Math.hypot(x - KIMO.x - 9.5, z - KIMO.z) < 7 + r,
  KIMO_TREES = [
    [-15, -7.5],
    [-11, -12],
    [-6.5, -14.5],
    [-1.5, -16],
    [4, -14.5],
    [8.5, -12],
    [13.5, -9],
    [16.2, -4.5],
    [16, 2],
    [15.2, 7.5],
    [11.5, 11.5],
    [6.5, 14.5],
    [0.5, 15.5],
    [-5, 14],
    [-9.5, 10.8],
    [-14.5, 9],
    [-16.5, 3]
  ];
function nature() {
  const T = [],
    bam = [],
    rocks = [],
    bush = [];
  keepOut.push(
    [-214, -150, 5.5],
    [PLACE.kumi.x, PLACE.kumi.z, 17],
    [14, 186, 2],
    [PK.x + 9, PK.z, 5],
    [PK.x - 18, PK.z - 6, 4],
    [PK.x + 24, PK.z - 3, 4],
    [TW.x, TW.z, 6],
    [BRIDGE.x, BRIDGE.z, 24],
    [ST.x, ST.z, 27],
    [CO.x, CO.z, 13],
    [PO.x, PO.z, 13],
    [CL.x, CL.z, 12],
    [CH.x, CH.z, 13],
    [props.tractor[0], props.tractor[1], 4]
  );
  const add = (x, z, type, s, k) => {
      if (!k && inKimo(x, z, 2.5)) return void rnd(6.28);
      if (clearView(x, z, (type < 2 ? 15 : 9) * s)) return;
      const t = { x, z, y: H(x, z) - 0.15, s, ry: rnd(6.28), type };
      T.push(t);
      if (edgeDist(x, z) < LIM) {
        const r = (type < 2 ? 0.3 : 0.4) * s;
        addCircle(x, z, r);
        trunks.push({ x, z, r, y: t.y, broad: type > 1 });
      }
    },
    LIM = 268;
  for (const [x, z, n, r] of copse)
    for (let i = 0; i < n * 3; i++) {
      const a = rnd(6.28),
        q = r * Math.sqrt(rnd()),
        X = x + Math.cos(a) * q,
        Z = z + Math.sin(a) * q * 0.7;
      if (T.filter(t => Math.hypot(t.x - X, t.z - Z) < 3.6).length || !free(X, Z, 0.2)) continue;
      add(X, Z, 2 + (i % 2), rnd(0.62, 0.95));
      if (--i < -99) break;
    }
  for (let i = 0, n = 0; i < 9000 && n < 330; i++) {
    const x = rnd(-235, 225),
      z = rnd(-215, 90);
    if (!free(x, z, 1.2) || H(x, z) > 30 || T.some(t => Math.hypot(t.x - x, t.z - z) < 4.5)) continue;
    n++;
    add(x, z, 2 + (i % 2), rnd(0.42, 0.85));
  } // 庭木・並木
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283,
      q = rnd(1.25, 1.75),
      x = POND.x + Math.cos(a) * POND.rx * q,
      z = POND.z + Math.sin(a) * POND.rz * q;
    if (free(x, z, 0.3) && !(a < 0.35 || a > 6)) add(x, z, 2 + (i % 2), rnd(0.7, 1.1));
  } // 池のまわり
  for (let i = 0; i < 120; i++) {
    const z = rnd(-250, 250),
      s = rnd() < 0.5 ? -1 : 1,
      x = riverX(z) + s * rnd(18, 23);
    if (free(x, z, 0.3) && Math.abs(z + 96) > 9) add(x, z, 2 + (i % 2), rnd(0.55, 0.95));
  }
  for (let i = 0; i < 60000 && T.length < 6600; i++) {
    const x = rnd(-372, 372),
      z = rnd(-400, 300),
      w = wild(x, z),
      d = edgeDist(x, z);
    if (
      (w < 2.5 && Math.hypot(x - HILL.x, z - HILL.z) > 50) ||
      d > 385 ||
      (d > 300 && rnd() < 0.35) ||
      (d > 270 && rnd() < 0.2) ||
      !free(x, z, 0.4)
    )
      continue;
    if (Math.hypot(x - 242, z + 137) < 34 || Math.hypot(x - 232, z + 76) < 11 || Math.hypot(x - 221, z + 168) < 12)
      continue;
    add(x, z, noise(x * 1.7, z * 1.7) > -0.1 ? (rnd() < 0.5 ? 0 : 1) : rnd() < 0.5 ? 2 : 3, rnd(0.8, 1.35));
  }
  KIMO_TREES.forEach(([x, z], i) => add(KIMO.x + x, KIMO.z + z, i % 5 === 3 ? 2 : i % 2, 0.78 + (i % 4) * 0.08, 1));
  for (const [px, py, n, r] of [
    [300, 30, 12, 9],
    [40, 250, 10, 9],
    [1500, 560, 8, 7],
    [700, 680, 6, 6]
  ]) {
    const [x, z] = W(px, py);
    for (let i = 0; i < n; i++) {
      const X = x + rnd(-r, r),
        Z = z + rnd(-r, r) * 0.7;
      if (free(X, Z, 1)) {
        bam.push({ x: X, z: Z, ry: rnd(6), s: rnd(0.8, 1.1) });
        addCircle(X, Z, 1.1);
      }
    }
  }
  instanced('bamboo', bam, 60);
  for (let i = 0; i < 900; i++) {
    const x = rnd(-250, 250),
      z = rnd(-250, 250);
    if (free(x, z, 1) && (wild(x, z) > -14 || rnd() < 0.22)) {
      const b = { x, z, ry: rnd(6), s: rnd(0.6, 1.4) };
      if (!inKimo(x, z)) bush.push(b);
    }
  }
  instanced('shrub', bush.concat(shrubs.filter((s, i) => i % 3)), 90);
  instanced(
    'ajisai',
    shrubs
      .filter((s, i) => !(i % 3))
      .concat(
        [
          [PK.x - 26, PK.z + 6],
          [PK.x + 4, PK.z + 6],
          [HO.x - 7.6, HO.z + 3.4],
          [GV.x + 9, GV.z + 6]
        ].map(([x, z]) => ({ x, z, ry: 1, s: 1.5 }))
      )
  );
  for (let i = 0; i < 620; i++) {
    const z = rnd(-260, 260),
      e = rnd(),
      o = (rnd() < 0.5 ? -1 : 1) * (e < 0.3 ? rnd(0, 9) : rnd(9, 15)),
      x = riverX(z) + o;
    if (Math.abs(z + 96) < 5) continue;
    rocks.push({
      x,
      z,
      y: Math.max(H(x, z), waterAt(200, z) - 0.35),
      ry: rnd(6),
      s: rnd() < 0.2 ? rnd(0.8, 1.5) : rnd(0.2, 0.6)
    });
  }
  for (let i = 0; i < 70; i++) {
    const a = rnd(6.283),
      x = POND.x + Math.cos(a) * POND.rx * 1.06,
      z = POND.z + Math.sin(a) * POND.rz * 1.06;
    if (pondR(x, z) < 1.2) rocks.push({ x, z, ry: rnd(6), s: rnd(0.25, 0.6) });
  }
  instanced('rock', rocks, 60, false);
  for (const r of rocks) put.push(['rock', r.x, r.z, r.ry, r.y ?? H(r.x, r.z), r.s]);
  buildTrees(scene, T, GEO, MAT);
}

/* ---------- 遠くの山なみと入道雲 ---------- */
export const farMat = new THREE.MeshBasicMaterial({ color: 0x86a9c4, fog: false, vertexColors: true });
export const cloudMats = [1, 2, 3, 4].map(
  i => new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, toneMapped: false })
);
let backdrop;
function distant() {
  backdrop = new THREE.Group();
  for (const [R, row, sh] of [
    [780, 1, 0.8],
    [660, 0, 1]
  ]) {
    const src = skyline()[row],
      p = [],
      c = [],
      ix = [],
      n = 360;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832,
        q = (i / n) * src.length,
        k = Math.floor(q) % src.length,
        f = q % 1,
        h =
          R * (src[k] * (1 - f) + src[(k + 1) % src.length] * f) * (row ? 1.35 : 0.62) +
          10 +
          3 * Math.sin(a * 41) +
          1.6 * Math.sin(a * 97) +
          0.9 * Math.sin(a * 211);
      for (const [y, s] of [
        [-60, 1.3],
        [h * 0.45, 1.12],
        [h, sh]
      ]) {
        p.push(Math.cos(a) * R, y, Math.sin(a) * R);
        c.push(s, s, s);
      }
      if (i < n)
        for (const o of [0, 1]) {
          const b = i * 3 + o;
          ix.push(b, b + 1, b + 3, b + 1, b + 4, b + 3);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(ix);
    farMat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, farMat);
    m.renderOrder = -7 + (row ? 0 : 1);
    m.frustumCulled = false;
    backdrop.add(m);
  }
  cloudMats.forEach((m, i) => {
    m.map = TEX['cloud' + (i + 1)];
  });
  for (const [a, k, s, y] of [
    [-0.3, 0, 620, 205],
    [0.3, 1, 520, 150],
    [1.05, 3, 430, 150],
    [1.5, 0, 700, 232],
    [2.05, 1, 620, 180],
    [2.75, 2, 560, 130],
    [3.25, 0, 560, 190],
    [3.85, 3, 480, 165],
    [4.45, 0, 720, 240],
    [5.0, 1, 560, 165],
    [5.5, 2, 520, 140],
    [0.75, 2, 330, 350],
    [2.45, 3, 250, 400],
    [3.55, 2, 360, 430],
    [4.9, 2, 300, 390],
    [5.9, 3, 260, 370]
  ]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * 0.625), cloudMats[k]);
    m.geometry.scale(1, -1, 1);
    m.geometry.index.array.reverse();
    m.position.set(Math.cos(a) * 830, y, Math.sin(a) * 830);
    m.lookAt(0, y * 0.4, 0);
    m.renderOrder = -8;
    m.frustumCulled = false;
    backdrop.add(m);
  }
  scene.add(backdrop);
}
export function buildWorld(s, dem) {
  scene = s;
  prepare(dem);
  const L = o => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
  MAT.ridge = L({ map: TEX.grass, normalMap: TEX.grass_n, color: 0xd8dcc0 });
  MAT.dirtm = L({ map: TEX.dirt, normalMap: TEX.dirt_n, color: 0x9a7f66 });
  MAT.line = L({ color: 0xc4c2b8 });
  MAT.yline = L({ color: 0xc8a020 });
  MAT.walk = L({ map: TEX.asphalt, normalMap: TEX.asphalt_n });
  MAT.walk.color.setRGB(1.75, 1.7, 1.6);
  MAT.sand.color.setRGB(1.75, 1.5, 1.22);
  MAT.clean.color.setRGB(1.3, 1.28, 1.24);
  MAT.clean.map = cleanTex(TEX.plaster.image, 0.3);
  MAT.clean.needsUpdate = true;
  buildMaps(paint);
  buildTerrain(scene, terrainMaterial());
  roads();
  fields();
  water();
  town();
  houses();
  railway();
  poles();
  lookout();
  waterfall();
  streets();
  nature();
  distant();
  flush();
  for (const q of put) solidify(...q); // ここまでに 手で 置いた 当たりの ない 物に、見た目どおりの 当たりを つける
  put.length = 0;
  buildFields(scene);
  buildShade(shade);
  outdoor = scene.children.filter(o => o !== props.bike && !o.isLight);
  scene.traverse(() => {});
}
function cleanTex(img, k) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f2ec';
  g.fillRect(0, 0, 512, 512);
  g.globalAlpha = k;
  g.drawImage(img, 0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
} // 新しい建物は、よごれの少ない壁
// 遠くの 小さい 物は かかない（襲来の あいだは 霧が こいので、もっと 手前で やめる）。熱と 電池の ため
export const thin = { raid: false };
let statics = null;
const sphere = m => {
  if (m.isInstancedMesh) {
    if (!m.boundingSphere) m.computeBoundingSphere();
    return m.boundingSphere;
  }
  if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
  return m.geometry.boundingSphere;
};
function thinOut(c) {
  statics ||= outdoor
    .filter(m => m.isMesh && m.frustumCulled && !m.material.isShaderMaterial && m.position.lengthSq() === 0)
    .map(m => [m, sphere(m)])
    .filter(([, s]) => s.radius < 60);
  const k = thin.raid;
  for (const [m, s] of statics)
    if (
      m.visible &&
      Math.hypot(s.center.x - c.x, s.center.z - c.z) - s.radius > (s.radius < 15 ? (k ? 130 : 230) : k ? 230 : 420)
    )
      m.visible = false;
}
let outdoor = [];
export function updateWorld(now, camera, p) {
  uT.value = now;
  const out = p.x < 900;
  for (const m of outdoor) m.visible = out;
  if (!out) return;
  {
    const c = camera.position;
    for (const m of details) {
      const s = m.geometry.boundingSphere;
      m.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) < 88 + s.radius * 0.4;
    }
  }
  updateFields(p);
  updateTrees(camera.position);
  thinOut(camera.position);
  backdrop.position.set(camera.position.x, 0, camera.position.z);
}
