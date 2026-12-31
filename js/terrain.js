// 地面の高さと形
import * as THREE from './three.js';

export const LIMIT = 246;                       // 歩ける範囲
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const edgeDist = (x, z) => Math.pow(x ** 4 + z ** 4, 0.25);   // 角の丸い四角の距離
export const riverZ = x => 40 + 16 * Math.sin(x * 0.018);
export const SHRINE = { x: 0, z: -190, h: 12, base: 10, top: 22, r0: 21, r1: 46 };

let seed = 20;                                   // 毎回おなじ村になる乱数
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const noise = (x, z) =>
  Math.sin(x * .021 + 1.3) * Math.cos(z * .027 + .4) + .5 * Math.sin(x * .053 + z * .041) + .25 * Math.sin(x * .11 - z * .13);

// 村の段々：北は坂をのぼった高台、南は石垣の棚田
const stepUp = (z, at, w = .3) => clamp((z - at) / w);
export function lay(x, z) {
  const ax = Math.abs(x);
  if (z < 0) {
    const hill = 1.5 * smooth(-58, -61.5, z) + 5.5 * smooth(-107, -137, z), lane = 1 - smooth(3, 10, ax);
    const v = 3 * (smooth(-38, -50, z) * (1 - lane) + smooth(-27, -50, z) * lane) + hill, pad = smooth(141, 149, ax) * (1 - smooth(186, 200, ax));
    return v + ((3 * stepUp(-z, 41) + 1.5 * stepUp(-z, 63) + 5.5 * smooth(-107, -137, z)) - v) * pad;
  }
  if (z < 74) return 0;
  const ramp = clamp((z - 85) / 22, 0, 4) * 1.5, k = Math.max(1 - smooth(3, 8.6, ax), smooth(150, 162, ax));
  let s = 0; for (let j = 1; j < 5; j++) s += 1.5 * stepUp(z, 74 + 22 * j);
  return s + (ramp - s) * k;
}
function shape(x, z) {
  const d = edgeDist(x, z);
  const rz = riverZ(x);
  const gap = Math.max(0, -15 - z, z - (rz + 8)); // 道と川が通る谷
  const m = smooth(205, 370, d) * smooth(4, 90, gap);
  let h = m * (74 + 22 * noise(x, z) + 9 * noise(x * 2.7 + 40, z * 2.7)) + smooth(200, 230, d) * smooth(4, 40, gap) * (1.2 + noise(x * 2, z * 2));
  const r = Math.hypot(x - SHRINE.x, z - SHRINE.z);
  h = Math.max(h * smooth(20, 40, r), SHRINE.h * clamp((SHRINE.r1 - r) / (SHRINE.r1 - SHRINE.r0)));
  h -= 1.5 * (1 - smooth(3, 6.5, Math.abs(z - rz)));
  return h + lay(x, z);
}

function lines(extra, fine) {
  const s = new Set(extra);
  for (let v = -440; v <= 440; v += 20) if (Math.abs(v) >= 260) s.add(v);
  for (let v = -255; v <= 255; v += 5) if (!fine || v < fine[0] || v > fine[1]) s.add(v);
  if (fine) for (let v = fine[0]; v <= fine[1]; v += fine[2]) s.add(v);
  return [...s].sort((a, b) => a - b);
}
const more = []; for (let v = -142.5; v < -25; v += 5) more.push(v); for (let j = 1; j < 5; j++) more.push(74 + 22 * j, 74.3 + 22 * j); for (let v = 77.5; v < 190; v += 5) more.push(v);
const xs = lines([-1.8, 1.8, -3, 3, -4.5, 4.5, -6, 6, -7.5, 7.5, -8.7, 8.7]), zs = lines([-144, -169, -41, -41.3, -63, -63.3, -61.5, -59.5, ...more], [15, 66, 1.5]);
const nx = xs.length, nz = zs.length;
const H = new Float32Array(nx * nz);
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = shape(xs[i], zs[j]);

const find = (arr, v) => {
  let a = 0, b = arr.length - 2;
  while (a < b) { const m = (a + b + 1) >> 1; if (arr[m] <= v) a = m; else b = m - 1; }
  return a;
};
// 見えている三角形とぴったり同じ高さを返す
export function heightAt(x, z) {
  const i = find(xs, x), j = find(zs, z);
  const u = clamp((x - xs[i]) / (xs[i + 1] - xs[i])), v = clamp((z - zs[j]) / (zs[j + 1] - zs[j]));
  const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}

export function buildTerrain(scene, material) {
  const pos = [], idx = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) pos.push(xs[i], H[j * nx + i], zs[j]);
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, e = a + nx, d = e + 1; idx.push(a, e, b, b, e, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal, C = 22;                    // 見えない所を描かないように、区画に分ける
  for (let j = 0; j < nz - 1; j += C) for (let i = 0; i < nx - 1; i += C) {
    const J = Math.min(nz - 1, j + C), I = Math.min(nx - 1, i + C), w = I - i + 1, p = [], n = [], ix = [];
    for (let v = j; v <= J; v++) for (let u = i; u <= I; u++) { const k = v * nx + u; p.push(xs[u], H[k], zs[v]); n.push(N.getX(k), N.getY(k), N.getZ(k)); }
    for (let v = 0; v < J - j; v++) for (let u = 0; u < w - 1; u++) { const a = v * w + u; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); q.setIndex(ix);
    const mesh = new THREE.Mesh(q, material); mesh.receiveShadow = true; scene.add(mesh);
  }
}
