// 地面の高さと形。
// 村の配置は「まっすぐな設計図 (u,v)」で決めて、warp() で谷の形に曲げて世界 (x,z) に置く。
// 曲がり方は京都・美山の集落の衛星写真、まわりの山は実際の標高データ（assets/landform.json）がもと
import * as THREE from './three.js';

export const LIMIT = 246;                       // 歩ける範囲（設計図での距離）
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 20;                                   // 毎回おなじ村になる乱数
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const noise = (x, z) =>
  Math.sin(x * .021 + 1.3) * Math.cos(z * .027 + .4) + .5 * Math.sin(x * .053 + z * .041) + .25 * Math.sin(x * .11 - z * .13);

/* ---------- 曲がった谷 ---------- */
const S2 = (v, a, b, k) => { const t = clamp((v - a) / (b - a)); return k * Math.sin(Math.PI * t) ** 2; };
export const bend = x => (x < 0 ? .68 * (Math.sqrt(x * x + 3600) - 60) : .4 * (Math.sqrt(x * x + 3600) - 60)) + 5 * Math.sin(x * .026) ** 2;   // 道と川は、山すそを回りこむ
const sway = v => S2(v, -128, -28, 13) - S2(v, 78, 236, 17);                                                          // 南北の道のくねり
export const warp = (u, v) => { const x = u + sway(v); return [x, v + bend(x)]; };
export const uv = (x, z) => { const v = z - bend(x); return [x - sway(v), v]; };
const slope = x => (bend(x + .5) - bend(x - .5));
export const tangent = x => -Math.atan(slope(x));                 // 東西の道の向き（ry）
const edgeUV = (u, v) => Math.pow(u ** 4 + v ** 4, .25);          // 角の丸い四角の距離
export const edgeDist = (x, z) => { const [u, v] = uv(x, z); return edgeUV(u, v); };
const rv = u => 40 + 16 * Math.sin(u * .018);
export const riverZ = x => rv(x) + bend(x), roadZ = x => -10 + bend(x), laneZ = x => 69 + bend(x);
export const riverDist = (x, z) => Math.abs(z - riverZ(x)) * Math.cos(Math.atan(slope(x) + .29 * Math.cos(x * .018)));

/* 建物のまわりは、ゆがめずに向きだけ回す（枠）。[中心u, 中心v, 半幅, 半奥行き, 1=地面を平らにする] */
export const HILL = { u: 128, v: -160, r1: 60, r0: 9, h: 31, turns: 1.6, a0: 2.63 };
export const T1 = 5, T2 = 1.5, T3 = 7, STEP = 2.1;                 // 高台と棚田の段の高さ
export const SHRINE = { x: 0, z: -190, h: 13, base: T1 + T2 + T3, r0: 21, r1: 46 }; SHRINE.top = SHRINE.base + SHRINE.h;
const ZONES = [[-92, -28, 10, 9.5, 1], [-34, -28, 9.8, 9.5, 1], [45, -28, 10, 9.5, 1], [70, -29, 9.8, 9.5, 1], [-66, -74, 10, 9.5, 1], [-30, -72, 14, 11, 1], [28, -74, 10, 9.5, 1], [66, -86, 10, 9.5, 1], [58, 12, 9, 8.5, 1], [-55, 7, 9.6, 8.5, 1], [100, 14, 9, 8.5, 1],
  [-20, -102, 5, 5, 1], [13, -20, 12.5, 6.6, 1], [-12, -18.4, 7, 5.6, 1], [30, 1.4, 14, 9.6, 1], [-33, -.4, 11.4, 7.4, 1], [-57, -14, 6.4, 3.3, 1], [112, -15.4, 7, 3, 1], [-200, -15.4, 3, 3, 1], [-204, 63, 5.5, 5, 1], [0, -180, 26, 42, 0], [-176, -158, 6, 6, 1],
  [-90, -66, 6.6, 5.6, 1], [52, -70, 6.6, 5.6, 1], [-14, 8, 6.6, 5.6, 1], [84, -72, 5.6, 5, 1], [96, -86, 3.6, 7.6, 1], [-151, 6, 5, 9.5, 1], [-78, -33, 3.4, 2.8, 1], [84, 14, 3.4, 2.8, 1], [78, -15.6, 3, 1.6, 1], [HILL.u, HILL.v, 9, 9, 0], [-108, -40, 5, 5, 1]
].map(([u, v, hw, hd, flat]) => { const [x, z] = warp(u, v), r = tangent(x); return { u, v, hw, hd, flat, x, z, r, c: Math.cos(r), s: Math.sin(r) }; });
// 設計図の点 → 世界での位置と向き。物・人・遊びの場所は、すべてこれを通す
export function at(u, v) {
  for (const f of ZONES) { const a = u - f.u, b = v - f.v; if (Math.abs(a) <= f.hw && Math.abs(b) <= f.hd) return { x: f.x + a * f.c + b * f.s, z: f.z - a * f.s + b * f.c, r: f.r }; }
  const [x, z] = warp(u, v); return { x, z, r: tangent(x) };
}

/* ---------- 高さ ---------- */
export const fall = u => -.036 * u;                                 // 川の勾配：西が上流
const hump = u => 5.2 * Math.exp(-(((u + 158) / 42) ** 2)) + 4 * Math.exp(-(((u - 182) / 38) ** 2)) - 1.5 * Math.exp(-(((u + 78) / 24) ** 2)) + 1.3 * Math.exp(-(((u - 74) / 26) ** 2));   // 道の上り下り
export const waterAt = x => fall(x) - .7;                           // 川の水面
const stepUp = (z, at, w = .3) => clamp((z - at) / w);
export function lay(u, v) {
  const ax = Math.abs(u);
  if (v < 74) {
    const top = fall(u) + hump(u) * (1 - smooth(4, 24, v)); if (v >= -24) return top;
    const hill = T2 * smooth(-57, -63, v) + T3 * smooth(-105, -139, v), lane = 1 - smooth(3, 10, ax);
    const h = T1 * (smooth(-38, -48, v) * (1 - lane) + smooth(-24, -52, v) * lane) + hill, pad = smooth(141, 149, ax) * (1 - smooth(186, 200, ax));
    const q = fall(Math.sign(u) * 167) + hump(Math.sign(u) * 167);
    return (top + h) * (1 - pad) + (q + T1 * stepUp(-v, 41) + T2 * stepUp(-v, 63) + T3 * smooth(-105, -139, v)) * pad;
  }
  const ramp = clamp((v - 85) / 22, 0, 4) * STEP, k = Math.max(1 - smooth(3, 8.4, ax), smooth(150, 162, ax));
  let s = 0; for (let j = 1; j < 5; j++) s += STEP * stepUp(v, 74 + 22 * j);
  return s + (ramp - s) * k + fall(u) + (plotFall(u) - fall(u)) * (1 - k) * smooth(74, 74.6, v);
}
// 田んぼは水平なので、谷の傾きは1枚ごとの段になる
export function plotFall(u) { const a = Math.abs(u); if (a < 9 || a > 149) return fall(u); const i = Math.floor((a - 9) / 28), f = (a - 9) / 28 - i, s = Math.sign(u), h = n => fall(s * (9 + 28 * n + 14)); return f > .985 && i < 4 ? h(i) + (h(i + 1) - h(i)) * (f - .985) / .015 : h(i); }
const hillR = t => HILL.r1 - (HILL.r1 - HILL.r0) * t / (HILL.turns * 6.2832);
export const hillPath = () => { const p = []; for (let t = 0; t <= HILL.turns * 6.2832; t += .07) p.push([HILL.u + Math.cos(HILL.a0 + t) * hillR(t), HILL.v + Math.sin(HILL.a0 + t) * hillR(t)]); p.push([HILL.u, HILL.v + 3]); return p; };
function lookout(u, v) {                         // 見晴らし山：らせんの道が頂上へ
  const du = u - HILL.u, dv = v - HILL.v, r = Math.hypot(du, dv); if (r > HILL.r1 + 4) return 0;
  const hh = q => HILL.h * clamp((HILL.r1 - q) / (HILL.r1 - HILL.r0)); let a = Math.atan2(dv, du) - HILL.a0; a -= Math.floor(a / 6.2832) * 6.2832; let b = 1e9, bh = 0;
  for (; a <= HILL.turns * 6.2832; a += 6.2832) { const d = Math.abs(r - hillR(a)); if (d < b) { b = d; bh = hh(hillR(a)); } }
  const base = hh(r) + 1.2 * Math.sin(du * .13) * Math.cos(dv * .11) * smooth(12, 26, r); return base + (bh - base) * (1 - smooth(1.9, 4.6, b));
}
let DEM = null;
function mountain(x, z) {                        // 実際の標高（なめらかに補間）
  const { n, step, cz, h } = DEM, i0 = (x / step) + (n - 1) / 2, j0 = ((z - cz) / step) + (n - 1) / 2, i = clamp(Math.floor(i0), 0, n - 2), j = clamp(Math.floor(j0), 0, n - 2), a = smooth(0, 1, i0 - i), b = smooth(0, 1, j0 - j);
  return h[j * n + i] * (1 - a) * (1 - b) + h[j * n + i + 1] * a * (1 - b) + h[(j + 1) * n + i] * (1 - a) * b + h[(j + 1) * n + i + 1] * a * b;
}
function shape(u, v) {
  const d = edgeUV(u, v), z0 = rv(u), gap = Math.max(0, -15 - v, v - (z0 + 8)), [x, z] = warp(u, v);    // 道と川が通る谷
  const n = noise(u, v), m = smooth(205, 400, d) * smooth(4, 90, gap);
  let h = m * (34 + 14 * n + 6 * noise(u * 2.7 + 40, v * 2.7) + mountain(x, z) * .62) + smooth(200, 230, d) * smooth(4, 40, gap) * (1.6 + 1.4 * noise(u * 2, v * 2));
  const r = Math.hypot(u - SHRINE.x, v - SHRINE.z);
  h = Math.max(h * smooth(20, 40, r), SHRINE.h * clamp((SHRINE.r1 - r) / (SHRINE.r1 - SHRINE.r0))) + lookout(u, v);
  if (Math.abs(v - z0) < 7) h -= 1.5 * (1 - smooth(3, 6.5, Math.abs(v - z0)));
  h += lay(u, v);
  for (const f of ZONES) { if (!f.flat) continue; const a = x - f.x, b = z - f.z; if (Math.abs(a) > 24 || Math.abs(b) > 24) continue; const p = Math.max(Math.abs(a * f.c - b * f.s) - f.hw, Math.abs(a * f.s + b * f.c) - f.hd); if (p < 4) { f.y ??= lay(f.u, f.v) + (f.u === -176 ? 0 : 0); h += (f.y - h) * (1 - smooth(0, 4, p)) * (Math.abs(v + 10) < 3.2 ? 0 : smooth(3.2, 5, Math.abs(v + 10))); } }
  return h;
}

/* ---------- 地形の網 ---------- */
function lines(extra, fine, mid) {
  const s = new Set(extra);
  for (let v = -440; v <= 440; v += 20) if (Math.abs(v) >= 260) s.add(v);
  for (let v = -255; v <= 255; v += 5) if (!fine || v < fine[0] || v > fine[1]) s.add(v);
  if (fine) for (let v = fine[0]; v <= fine[1]; v += fine[2]) s.add(v);
  for (let v = mid[0]; v < mid[1]; v += 5) s.add(v);
  return [...s].sort((a, b) => a - b);
}
const plots = []; for (const s of [-1, 1]) for (let i = 1; i < 5; i++) plots.push(s * (9 + 28 * i), s * (9 + 28 * i - .42));
const terr = []; for (let j = 1; j < 5; j++) terr.push(74 + 22 * j, 74.3 + 22 * j);
const xs = lines([-1.8, 1.8, -3, 3, -4.5, 4.5, -6, 6, -8.7, 8.7, ...plots], null, [-217.5, 200]), zs = lines([-41, -41.3, -63, -63.3, 74, 74.6, ...terr], [-31.5, 66, 1.5], [-217.5, -31]).concat(), nx = xs.length, nz = zs.length;
for (let v = 77.5; v < 190; v += 5) if (!zs.includes(v)) zs.push(v); zs.sort((a, b) => a - b);
let H = null; const NZ = () => zs.length;
export function prepare(dem) { DEM = dem; const n = zs.length; H = new Float32Array(nx * n); for (let j = 0; j < n; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = shape(xs[i], zs[j]); }
export const skyline = () => DEM.sky;

const index = arr => { const lo = arr[0], n = 1800, st = (arr[arr.length - 1] - lo) / n, t = new Uint16Array(n + 1); let k = 0; for (let i = 0; i <= n; i++) { while (k < arr.length - 2 && arr[k + 1] <= lo + i * st) k++; t[i] = k; } return v => { let i = t[clamp(Math.floor((v - lo) / st), 0, n)]; while (i < arr.length - 2 && arr[i + 1] <= v) i++; return i; }; };
let fx, fz;
// 見えている三角形とほぼ同じ高さを返す
export function heightUV(u, v) {
  fx ??= index(xs); fz ??= index(zs); const i = fx(u), j = fz(v);
  const p = clamp((u - xs[i]) / (xs[i + 1] - xs[i])), q = clamp((v - zs[j]) / (zs[j + 1] - zs[j]));
  const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
  return p + q <= 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q);
}
export const heightAt = (x, z) => { const v = z - bend(x); return heightUV(x - sway(v), v); };

export function buildTerrain(scene, material) {
  const n = NZ(), X = new Float32Array(nx * n), Z = new Float32Array(nx * n), pos = [], idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; [X[k], Z[k]] = warp(xs[i], zs[j]); pos.push(X[k], H[k], Z[k]); }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, e = a + nx, d = e + 1; idx.push(a, e, b, b, e, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, C = 26;                    // 見えない所を描かないように、区画に分ける
  for (let j = 0; j < n - 1; j += C) for (let i = 0; i < nx - 1; i += C) {
    const J = Math.min(n - 1, j + C), I = Math.min(nx - 1, i + C), w = I - i + 1, p = [], m = [], e = [], ix = [];
    for (let v = j; v <= J; v++) for (let u = i; u <= I; u++) { const k = v * nx + u; p.push(X[k], H[k], Z[k]); m.push(N.getX(k), N.getY(k), N.getZ(k)); e.push(Math.abs(zs[v] - rv(xs[u])) < 9 ? H[k] - fall(xs[u]) : 0, edgeUV(xs[u], zs[v])); }
    for (let v = 0; v < J - j; v++) for (let u = 0; u < w - 1; u++) { const a = v * w + u; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(m, 3)); q.setAttribute('ex', new THREE.Float32BufferAttribute(e, 2)); q.setIndex(ix);
    const mesh = new THREE.Mesh(q, material); mesh.receiveShadow = true; scene.add(mesh);
  }
  return nx * n;
}
