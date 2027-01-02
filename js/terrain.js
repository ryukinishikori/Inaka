// 地面の高さと形。座標は x=東、z=南（メートル）。町の配置は map.js
import * as THREE from './three.js';
import {
  ROADS,
  RAIL,
  railZ,
  railDist,
  riverX,
  riverDist,
  POND,
  pondR,
  FIELDS,
  PADS,
  PLACE,
  HILL,
  TRAIL,
  FALL
} from './map.js';
export { riverX, riverDist, railZ, railDist, pondR, POND, PLACE, RAIL, HILL, TRAIL, FALL };

export const LIMIT = 262; // 歩ける範囲
// 町の 外の 場所（js/basho.js）は x=6000 から 先に ある。tabi.d=いま いる 場所（町に いる ときは null）
export const FAR = 5600,
  tabi = { d: null },
  indoors = x => x > 900 && x < FAR;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
let seed = 20; // 毎回おなじ町になる乱数
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const noise = (x, z) =>
  Math.sin(x * 0.021 + 1.3) * Math.cos(z * 0.027 + 0.4) +
  0.5 * Math.sin(x * 0.053 + z * 0.041) +
  0.25 * Math.sin(x * 0.11 - z * 0.13);
export const at = (x, z) => ({ x, z, r: 0 }),
  uv = (x, z) => [x, z];
export const edgeDist = (x, z) =>
  Math.pow(x ** 4 + z ** 4, 0.25) - 34 * Math.exp(-((x - HILL.x) ** 2 + (z - HILL.z) ** 2) / 1500); // 展望台の丘までは 歩いて行ける

/* ---------- 高さ ---------- */
const base = (x, z) =>
  -0.03 * z + 0.7 * Math.sin(x * 0.013 + 1) * Math.cos(z * 0.016) + 0.35 * Math.sin(x * 0.031 + z * 0.027); // 北が高く、南へゆるやかに下る谷
const seg = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
};
// 町（平地）のふち。この外は森と山
const TOWN = [
  [-262, -28],
  [-229, -62],
  [-229, -132],
  [-206, -172],
  [-206, -200],
  [-168, -204],
  [-120, -190],
  [-86, -194],
  [-74, -262],
  [165, -262],
  [172, -200],
  [176, -130],
  [200, -70],
  [225, -10],
  [236, 50],
  [250, 100],
  [262, 150],
  [262, 300],
  [-262, 300]
];
const inside = (x, z) => {
  let c = false;
  for (let i = 0, j = TOWN.length - 1; i < TOWN.length; j = i++) {
    const [a, b] = TOWN[i],
      [d, e] = TOWN[j];
    if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c;
  }
  return c;
};
export function wild(x, z) {
  let m = 1e9;
  for (let i = 0; i < TOWN.length; i++) m = Math.min(m, seg(x, z, TOWN[i], TOWN[(i + 1) % TOWN.length]));
  return inside(x, z) ? -m : m;
} // 森までの距離（+ が森の中）
const NE = [
  [242, -137, 36],
  [232, -76, 13],
  [221, -168, 13]
]; // 川むこうの、ひらけた所
export const railY = x => -0.0043 * (x - RAIL.x) - 0.45;
export const pond = { low: 0 }; // 栓を ぬくと 池の 水が この ぶん 下がる（js/ike.js）
export const waterAt = (x, z = 60) =>
  x > 900
    ? (tabi.d?.water ?? -99)
    : z < -400
      ? 0
      : x > 60 || z < -40
        ? -0.03 * z - 2.5 + FALL.h * smooth(FALL.z, FALL.z - 2, z)
        : pondY - pond.low;
const pondY = base(POND.x, POND.z) - 0.55;
const corridors = [ROADS[0].pts.slice(0, 3), ROADS[2].pts.slice(-5), ROADS[5].pts.slice(0, 4), ROADS[7].pts.slice(-4)]; // 山のあいだへ のびる道
let DEM = null;
// 展望台への山道：ゆるい坂になるように、斜面をけずる
const TR = (() => {
  let q = TRAIL;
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
  let L = 0;
  const r = q.map((p, i) => {
      if (i) L += Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]);
      return [p[0], p[1], L];
    }),
    y0 = base(...TRAIL[0]) + 0.5;
  for (const p of r) p[2] = y0 + (HILL.top - y0) * smooth(-0.25, 1.02, p[2] / L);
  return r;
})();
export function trail(x, z) {
  let d = 1e9,
    y = 0;
  for (let i = 1; i < TR.length; i++) {
    const a = TR[i - 1],
      b = TR[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)),
      q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (q < d) {
      d = q;
      y = a[2] + (b[2] - a[2]) * t;
    }
  }
  return [d, y];
}
function mountain(x, z) {
  const { n, step, cz, h } = DEM,
    i0 = x / step + (n - 1) / 2,
    j0 = (z - cz) / step + (n - 1) / 2,
    i = clamp(Math.floor(i0), 0, n - 2),
    j = clamp(Math.floor(j0), 0, n - 2),
    a = smooth(0, 1, i0 - i),
    b = smooth(0, 1, j0 - j);
  return (
    h[j * n + i] * (1 - a) * (1 - b) +
    h[j * n + i + 1] * a * (1 - b) +
    h[(j + 1) * n + i] * (1 - a) * b +
    h[(j + 1) * n + i + 1] * a * b
  );
}
const SH = PLACE.shrine;
export const SHRINE = { ...SH };
const pads = PADS.map(([x, z, hw, hd, ry = 0, y]) => ({
  x,
  z,
  hw,
  hd,
  y,
  c: Math.cos(ry),
  s: Math.sin(ry),
  f: y ? 9 : 5
}));
{
  const g = pads.find(p => p.x === PLACE.grave.x);
  g.up = 3.4;
  g.f = 15;
  const b = pads.find(p => p.x === PLACE.station.x);
  b.y = railY(PLACE.station.x) + 0.08;
  b.f = 4;
}
for (const p of pads) p.y ??= base(p.x, p.z) + (p.up || 0);
for (const f of FIELDS) {
  f.c = Math.cos(f.ry);
  f.s = Math.sin(f.ry);
  f.y = base(f.x, f.z) - (f.k === 'rice' || f.k === 'gold' ? 0.15 : 0);
}
SHRINE.base = base(SH.x, SH.z + SH.r1);
SHRINE.top = SHRINE.base + SH.h;
function shape(x, z) {
  const w = wild(x, z);
  let h = base(x, z),
    gap = 1e9;
  for (const c of corridors) for (let i = 1; i < c.length; i++) gap = Math.min(gap, seg(x, z, c[i - 1], c[i]));
  gap = Math.min(gap, Math.abs(railDist(x, z)));
  const rd = riverDist(x, z);
  let open = 1e9;
  for (const [a, b, r] of NE) open = Math.min(open, Math.hypot(x - a, z - b) - r);
  const k = Math.min(w, open * 1.2);
  if (k > 0) {
    const m = smooth(-6, 215, k) * smooth(3, 60, gap) * smooth(11, 60, rd);
    h +=
      m * (16 + 8 * noise(x, z) + mountain(x, z) * 0.5) +
      smooth(0, 16, k) * smooth(3, 10, gap) * (1.4 + 1.1 * noise(x * 2, z * 2));
  }
  const hr = Math.hypot(x - HILL.x, z - HILL.z);
  if (rd < 70 && z < -228) h += FALL.h * smooth(FALL.z + 3, FALL.z - 1, z) * (1 - smooth(34, 66, rd));
  if (hr < 90) {
    h = Math.max(
      h,
      base(x, z) + (HILL.top - base(x, z)) * (1 - smooth(HILL.r0 - 4, HILL.r1 + 8, hr)) + 0.5 * noise(x * 2.3, z * 2.3)
    );
    if (hr < HILL.r0 + 6) h += (HILL.top - h) * (1 - smooth(HILL.r0 - 1, HILL.r0 + 6, hr));
    const [q, y] = trail(x, z);
    if (q < 8.5) h += (y - h) * (1 - smooth(2.7, 8.5, q));
  }
  const r = Math.hypot(x - SH.x, z - SH.z);
  if (r < 70)
    h = Math.max(
      SHRINE.base + (h - SHRINE.base) * smooth(24, 62, r),
      SHRINE.base + SH.h * clamp((SH.r1 - r) / (SH.r1 - SH.r0)) - (r > SH.r1 ? 50 : 0)
    );
  for (const p of pads) {
    const a = x - p.x,
      b = z - p.z;
    if (Math.abs(a) > p.hw + p.hd + p.f || Math.abs(b) > p.hw + p.hd + p.f) continue;
    const q = Math.max(Math.abs(a * p.c - b * p.s) - p.hw, Math.abs(a * p.s + b * p.c) - p.hd);
    if (q < p.f) h += (p.y - h) * (1 - smooth(0, p.f, q));
  }
  for (const f of FIELDS) {
    const a = x - f.x,
      b = z - f.z;
    if (Math.abs(a) > 70 || Math.abs(b) > 50) continue;
    const q = Math.max(Math.abs(a * f.c - b * f.s) - f.w / 2, Math.abs(a * f.s + b * f.c) - f.d / 2);
    if (q < 2.4) h += (f.y - h) * (1 - smooth(0.3, 2.4, q));
  }
  const ra = Math.abs(railDist(x, z));
  if (ra < 12)
    h += (railY(x) + (Math.abs(x + 6.2) < 7 ? 0.3 * (1 - smooth(2, 7, ra)) : 0) - h) * (1 - smooth(3.4, 12, ra));
  const pr = pondR(x, z);
  if (pr < 1.25) h += (pondY - 1.5 - h) * (1 - smooth(0.72, 1.13, pr)) + 0.0;
  if (rd < 20) {
    const wy = waterAt(200, z),
      lip = Math.abs(z - FALL.z + 2) < 3.4 && rd > FALL.w - 1;
    h +=
      ((lip ? Math.max(h, -0.03 * z - 2.5 + FALL.h) + 0.9 : wy - 1.25) +
        0.3 * Math.sin(x * 0.6) * Math.sin(z * 0.5) -
        h) *
      (1 - smooth(8, 17.5, rd));
  }
  return h;
}

/* ---------- 地形の網 ---------- */
const axis = (lo, hi, c) => {
  const s = [];
  for (let v = c - 420; v < lo; v += 20) s.push(v);
  for (let v = lo; v < hi; v += 3) s.push(v);
  for (let v = hi; v <= c + 420; v += 20) s.push(v);
  return s;
};
const xs = axis(-258, 258, 0),
  zs = axis(-258, 258, 20),
  nx = xs.length,
  nz = zs.length;
let H = null;
export function prepare(dem) {
  DEM = dem;
  H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = shape(xs[i], zs[j]);
}
export const skyline = () => DEM.sky;
const index = arr => {
  const lo = arr[0],
    n = 1200,
    st = (arr[arr.length - 1] - lo) / n,
    t = new Uint16Array(n + 1);
  let k = 0;
  for (let i = 0; i <= n; i++) {
    while (k < arr.length - 2 && arr[k + 1] <= lo + i * st) k++;
    t[i] = k;
  }
  return v => {
    let i = t[clamp(Math.floor((v - lo) / st), 0, n)];
    while (i < arr.length - 2 && arr[i + 1] <= v) i++;
    return i;
  };
};
const fx = index(xs),
  fz = index(zs);
export function heightAt(x, z) {
  // 見えている三角形と同じ高さを返す
  if (x > 900) return x > FAR && tabi.d ? tabi.d.h(x - tabi.d.x, z) : 0;
  const i = fx(x),
    j = fz(z),
    p = clamp((x - xs[i]) / (xs[i + 1] - xs[i])),
    q = clamp((z - zs[j]) / (zs[j + 1] - zs[j])),
    a = H[j * nx + i],
    b = H[j * nx + i + 1],
    c = H[(j + 1) * nx + i],
    d = H[(j + 1) * nx + i + 1];
  return p + q <= 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q);
}
export function buildTerrain(scene, material) {
  const pos = [],
    idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pos.push(xs[i], H[j * nx + i], zs[j]);
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i,
        b = a + 1,
        e = a + nx,
        d = e + 1;
      idx.push(a, e, b, b, e, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal,
    C = 24,
    K = new Float32Array(nx * nz * 2);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = xs[i],
        z = zs[j],
        k = j * nx + i,
        rd = riverDist(x, z),
        pr = pondR(x, z);
      K[k * 2] = rd < 18 ? H[k] - waterAt(200, z) - 0.6 : pr < 1.2 ? H[k] - pondY - 0.6 : 0;
      let w = wild(x, z);
      for (const [a, b, r] of NE) w = Math.min(w, Math.hypot(x - a, z - b) - r);
      K[k * 2 + 1] = z > 262 ? 200 : 206 + clamp(w * 0.5, -20, 60) * (rd < 14 ? 0 : 1);
    }
  for (let j = 0; j < nz - 1; j += C)
    for (let i = 0; i < nx - 1; i += C) {
      // 見えない所を描かないように、区画に分ける
      const J = Math.min(nz - 1, j + C),
        I = Math.min(nx - 1, i + C),
        w = I - i + 1,
        p = [],
        m = [],
        e = [],
        ix = [];
      for (let v = j; v <= J; v++)
        for (let u = i; u <= I; u++) {
          const k = v * nx + u;
          p.push(xs[u], H[k], zs[v]);
          m.push(N.getX(k), N.getY(k), N.getZ(k));
          e.push(K[k * 2], K[k * 2 + 1]);
        }
      for (let v = 0; v < J - j; v++)
        for (let u = 0; u < w - 1; u++) {
          const a = v * w + u;
          ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
        }
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      q.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3));
      q.setAttribute('ex', new THREE.Float32BufferAttribute(e, 2));
      q.setIndex(ix);
      const mesh = new THREE.Mesh(q, material);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
}
