// 地面の高さと形
import * as THREE from './three.js';

export const LIMIT = 246;                       // 歩ける範囲
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const edgeDist = (x, z) => Math.pow(x ** 4 + z ** 4, 0.25);   // 角の丸い四角の距離
export const riverZ = x => 40 + 16 * Math.sin(x * 0.018);
export const SHRINE = { x: 0, z: -190, h: 12, r0: 21, r1: 46 };

let seed = 20;                                   // 毎回おなじ村になる乱数
export const rnd = (a = 1, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  const r = seed / 4294967296;
  return b === undefined ? r * a : a + r * (b - a);
};
export const noise = (x, z) =>
  Math.sin(x * .021 + 1.3) * Math.cos(z * .027 + .4) + .5 * Math.sin(x * .053 + z * .041) + .25 * Math.sin(x * .11 - z * .13);

function shape(x, z) {
  const d = edgeDist(x, z);
  const rz = riverZ(x);
  const gap = Math.max(0, -15 - z, z - (rz + 8)); // 道と川が通る谷
  const m = smooth(205, 370, d) * smooth(4, 90, gap);
  let h = m * (95 + 24 * noise(x, z)) + smooth(200, 230, d) * smooth(4, 40, gap) * (1.2 + noise(x * 2, z * 2));
  const r = Math.hypot(x - SHRINE.x, z - SHRINE.z);
  h = Math.max(h * smooth(20, 40, r), SHRINE.h * clamp((SHRINE.r1 - r) / (SHRINE.r1 - SHRINE.r0)));
  h -= 1.5 * (1 - smooth(3, 6.5, Math.abs(z - rz)));
  return h;
}

function lines(extra, fine) {
  const s = new Set(extra);
  for (let v = -440; v <= 440; v += 20) if (Math.abs(v) >= 260) s.add(v);
  for (let v = -255; v <= 255; v += 5) if (!fine || v < fine[0] || v > fine[1]) s.add(v);
  if (fine) for (let v = fine[0]; v <= fine[1]; v += fine[2]) s.add(v);
  return [...s].sort((a, b) => a - b);
}
const xs = lines([-2.5, 2.5]), zs = lines([-144, -169], [15, 66, 1.5]);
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

export function buildTerrain(scene) {
  const pos = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = xs[i], z = zs[j], h = H[j * nx + i];
    pos.push(x, h, z);
    c.set(0x8fbf5f).lerp(c2.set(0x73a94e), clamp(.5 + noise(x * 3, z * 3) * .4));
    c.lerp(c2.set(0x4f8446), smooth(208, 250, edgeDist(x, z)) * .9);
    c.lerp(c2.set(0xb9ad88), 1 - smooth(3.5, 6, Math.abs(z - riverZ(x))));
    if (Math.hypot(x, z - SHRINE.z) < 20) c.set(0xcbbf98);
    c.offsetHSL(0, 0, rnd(-.015, .015));
    col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, e = a + nx, d = e + 1;
    idx.push(a, e, b, b, e, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
}
