// 村の配置。形は assets/models.glb（Blender製）、ここでは「どこに置くか」と当たり判定を決める
import * as THREE from './three.js';
import { makeBike } from './bike.js';
import { GEO, MAT, TEX, time as uT, model, foliage, unique } from './assets.js';
import { buildShade, buildMaps, terrainMaterial, buildFields, updateFields, waterMaterial, waterMesh, buildTrees, updateTrees, treeList } from './ground.js';
import { prepare, skyline, buildTerrain, heightAt, heightUV, lay, plotFall, fall, at, uv, warp, tangent, riverZ, HILL, hillPath, STEP, T1, T2, clamp, rnd, noise, SHRINE } from './terrain.js';
import { addBox, addCircle, addPlatform, addField } from './physics.js';
const rv = u => 40 + 16 * Math.sin(u * .018), edgeDist = (u, v) => Math.pow(u ** 4 + v ** 4, .25), H = (u, v) => { const p = at(u, v); return heightAt(p.x, p.z); };   // ここの座標は、ぜんぶ設計図の (u,v)

export const lights = [];          // 夜の明かり {x,y,z,size,color,pool,py}
export const trunks = [];          // 虫がとまる木 {x,z,r,y,broad}
export const props = {};           // 動かす物
export const DITCH_Z = 71.9;       // 用水路
let scene;

/* ---------- 同じ材質の物を 125m ごとに1つにまとめる ---------- */
const bins = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
function bake(geo, mat, m, tint, x = m.elements[12], z = m.elements[14]) {
  const k = mat + '|' + Math.floor(x / 125) + ',' + Math.floor(z / 125);
  if (!bins.has(k)) bins.set(k, { mat, p: [], n: [], u: [], c: [], i: [], k: 0 });
  const b = bins.get(k), { position: P, normal: N, uv: U, color: C } = geo.attributes; nm.getNormalMatrix(m);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z);
    b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); const t = tint && mat === 'carbody' ? tint : ONE; C ? b.c.push(C.getX(i) * t[0], C.getY(i) * t[1], C.getZ(i) * t[2]) : b.c.push(1, 1, 1);
  }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) b.i.push(geo.index.getX(i) + b.k); else for (let i = 0; i < P.count; i++) b.i.push(i + b.k);
  b.k += P.count;
}
function lamp(...l) { for (const o of l) { const p = at(o.x, o.z), g = heightAt(p.x, p.z); lights.push({ ...o, x: p.x, z: p.z, y: g + o.y, py: g }); } }   // y は地面からの高さ
const ONE = [1, 1, 1], mtx = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
export function place(name, u, v, ry = 0, y, s = 1, tint) { const p = at(u, v), m = mtx(p.x, y ?? heightAt(p.x, p.z), p.z, ry + p.r, s); for (const g of GEO[name]) bake(g.geo, g.mat, m, tint); shadeOf(name, p.x, p.z, ry + p.r, s); }
const foot = {}, shades = [];
function shadeOf(name, x, z, r, s) {                                // 置いた物の床の広さから、足もとの暗がりを決める
  const b = foot[name] ||= GEO[name].reduce((b, g) => { g.geo.computeBoundingBox(); return b.union(g.geo.boundingBox); }, new THREE.Box3()), w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = b.max.y; if (w * d < .5 || h < .4 || h > 11) return;
  const cx = (b.min.x + b.max.x) / 2 * s, cz = (b.min.z + b.max.z) / 2 * s; shades.push([x + cx * Math.cos(r) + cz * Math.sin(r), z - cx * Math.sin(r) + cz * Math.cos(r), w * s, d * s, r, Math.min(1.4, h * .35)]);
}
function shade(g) {
  g.globalCompositeOperation = 'lighter'; for (const [x, z, w, d, r, e] of shades) { g.save(); g.translate(x, z); g.rotate(-r); for (let i = 0; i < 6; i++) { const o = e * (i / 5 * 1.6 - .7); g.fillStyle = 'rgba(255,255,255,.17)'; g.beginPath(); g.roundRect(-w / 2 - o, -d / 2 - o, w + o * 2, d + o * 2, Math.max(0, o)); g.fill(); } g.restore(); }
  g.globalCompositeOperation = 'source-over'; for (const t of treeList()) { const R = (t.type < 2 ? 2.6 : 4.2) * t.s, q = g.createRadialGradient(t.x, t.z, 0, t.x, t.z, R); q.addColorStop(0, 'rgba(255,255,255,.62)'); q.addColorStop(.6, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(t.x - R, t.z - R, R * 2, R * 2); }
}
function flush() {
  for (const { mat, p, n, u, c, i } of bins.values()) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i);
    const m = new THREE.Mesh(g, MAT[mat]); m.castShadow = !['asphalt', 'vinyl', 'line', 'ring'].includes(mat); m.receiveShadow = true; scene.add(m);
  }
  bins.clear();
}
function slab(mat, w, h, d, x, y, z, rx = 0, k = 1.6) {      // 実寸の模様がつく箱
  const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w / 6), 1, Math.ceil(d / 6)), { position: P, normal: N, uv: U } = g.attributes;
  for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)); U.setXY(i, (ax > .5 ? P.getZ(i) + z : P.getX(i) + x) / k, (ay > .5 ? P.getZ(i) + z : -P.getY(i)) / k); }
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(rx)); const p = at(x, z); bake(g, mat, mtx(p.x, y, p.z, p.r));
}
function instanced(name, list, cell = 60, shadow = true) {
  const items = list.map(t => { const p = at(t.x, t.z); return { ...t, x: p.x, z: p.z, y: t.y ?? heightAt(p.x, p.z), ry: t.ry + p.r }; });
  const groups = new Map(); for (const t of items) { const k = Math.floor(t.x / cell) + ',' + Math.floor(t.z / cell); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  for (const g of groups.values()) for (const { geo, mat } of GEO[name]) {
    const m = new THREE.InstancedMesh(geo, MAT[mat], g.length); g.forEach((t, i) => m.setMatrixAt(i, mtx(t.x, t.y, t.z, t.ry, t.s))); m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; scene.add(m);
  }
}

/* ---------- 道と田んぼの場所 ---------- */
export const ROADS = [
  [[[-430, -10], [430, -10]], 5, 'asphalt'],
  [[[0, -141], [0, -10]], 3.4], [[[0, -10], [0, 33]], 3.4], [[[0, 47], [0, 192]], 3], [[[-172, 69], [172, 69]], 2.8],
  [[[-120, -10], [-120, 20]], 2.4], [[[-120, 33], [-120, 69]], 2.4], [[[140, -10], [140, 42]], 2.4], [[[140, 56], [140, 69]], 2.4],
  [[[-112, -10], [-119, -34], [-112, -58], [-126, -84], [-131, -108], [-150, -126], [-156, -143], [-172, -154]], 1.8], [[[-88, -54], [82, -54]], 2.2], [[[95, -10], [104, -36]], 1.8], [[[0, -104], [28, -106], [54, -116], [75, -130]], 2.6], [hillPath(), 2.4],
  [[[-66, -10], [-69, 6], [-62, 20], [-50, 30]], 1.6], [[[-30, -54], [-32, -68]], 1.6], [[[-172, 69], [-200, 64]], 1.4]
];
const dense = (p, d = 3) => { const o = []; p.forEach((q, i) => { if (!i) { o.push(q); return; } const a = p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / d)); for (let k = 1; k <= n; k++) o.push([a[0] + (q[0] - a[0]) * k / n, a[1] + (q[1] - a[1]) * k / n]); }); return o; };
const segDist = (x, z, [ax, az], [bx, bz]) => { const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t); };
const nearRoad = (x, z, pad) => ROADS.some(([p, w]) => p.some((q, i) => i && segDist(x, z, p[i - 1], q) < w / 2 + pad));
const paddies = [];
for (const x0 of [-149, 9]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) paddies.push([x0 + 28 * i + 14, 74 + 22 * j + 11, 28, 22]);
for (let j = 0; j < 3; j++) paddies.push([-166, -30 - 22 * j, 30, 22], [168, -30 - 22 * j, 32, 22]);
const HOUSES = [[-92, -30, 0, 'kominka'], [-34, -30, 0, 'house_b'], [45, -30, 0, 'house_a'], [70, -31, 0, 'house_b'], [-66, -76, 0, 'house_a'], [-30, -76, 0, 'kominka'], [28, -76, 0, 'kominka'], [66, -88, 0, 'house_b'], [58, 14, 2, 'kominka'], [-55, 9, 2, 'house_a'], [100, 16, 2, 'house_b']];
const GARDENS = [[-90, -66, 11, 9], [52, -70, 11, 9], [-14, 8, 11, 9], [84, -72, 9, 8]];
const keepOut = [];

function paint(a, b) {
  const line = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); dense(pts).forEach((q, i) => { const [x, z] = warp(...q); i ? g.lineTo(x, z) : g.moveTo(x, z); }); g.stroke(); };
  const rect = (g, u, v, w, d, c) => { const p = at(u, v), rigid = p.r !== tangent(warp(u, v)[0]) || Math.max(w, d) < 14, n = 8, q = []; g.fillStyle = c; g.beginPath(); for (const [ax, ay, bx, by] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let k = 0; k < n; k++) q.push([(ax + (bx - ax) * k / n) * w / 2, (ay + (by - ay) * k / n) * d / 2]);
    q.forEach(([a, b], i) => { const [x, z] = rigid ? [p.x + a * Math.cos(p.r) + b * Math.sin(p.r), p.z - a * Math.sin(p.r) + b * Math.cos(p.r)] : warp(u + a, v + b); i ? g.lineTo(x, z) : g.moveTo(x, z); }); g.fill(); };
  const disc = (g, u, v, r, c) => { const p = at(u, v); g.fillStyle = c; g.beginPath(); g.arc(p.x, p.z, r, 0, 7); g.fill(); };
  a.fillStyle = b.fillStyle = '#000'; a.fillRect(-999, -999, 2000, 2000); a.globalCompositeOperation = 'lighter';
  b.fillStyle = 'rgb(105,0,0)'; b.fillRect(-999, -999, 2000, 2000);                       // ふつうの草丈
  for (let i = 0; i < 520; i++) { const x = rnd(-250, 250), z = rnd(-250, 250); disc(b, x, z, rnd(1.5, 6), `rgb(${rnd() < .55 ? 150 + rnd(90) | 0 : 60},0,0)`); }
  const bank = []; for (let x = -330; x <= 330; x += 4) bank.push([x, rv(x)]);
  line(b, bank, 21, 'rgb(215,0,0)'); line(b, bank, 11, 'rgb(0,0,0)'); line(a, bank, 10.5, 'rgb(0,255,0)');
  { const [x, z] = warp(-32, rv(-32) - 6.5), t = -tangent(x) + .1; a.beginPath(); a.ellipse(x, z, 13, 4.5, t, 0, 7); a.fillStyle = 'rgb(0,255,0)'; a.fill(); b.beginPath(); b.ellipse(x, z, 14, 5, t, 0, 7); b.fillStyle = '#000'; b.fill(); }   // 水切りの河原
  for (const [p, w, k] of ROADS) {
    line(b, p, w + 3.4, 'rgb(170,0,0)'); 
    if (k) { line(a, p, w + 1.3, 'rgb(0,255,0)'); line(b, p, w + .5, '#000'); } else { line(a, p, w, 'rgb(255,0,0)'); a.globalCompositeOperation = 'source-over'; if (w > 2.2) line(a, p, .5, 'rgb(95,0,0)'); a.globalCompositeOperation = 'lighter'; line(b, p, w - .3, 'rgb(0,0,0)'); if (w > 2.2) line(b, p, .4, 'rgb(75,0,0)'); }   // 中央に草がのこる農道
  }
  for (const [x, z, t] of HOUSES) { const s = t ? -1 : 1; rect(a, x, z + s * 5.5, 15, 11, 'rgb(215,0,0)'); rect(b, x, z + s * 3, 15.5, 17, 'rgb(40,0,0)'); rect(b, x, z + s * 1, 13, 11, '#000'); }
  rect(a, 14, -18.5, 17, 9, 'rgb(220,0,0)'); rect(b, 14, -21, 18, 14, '#000'); rect(a, -58, -14.5, 9, 6, 'rgb(230,0,0)'); rect(b, -58, -15, 8, 5, '#000'); rect(b, -200, -16, 5, 4, '#000');
  for (const [x, z, w, d] of GARDENS) { rect(a, x, z, w + 1, d + 1, 'rgb(255,0,0)'); rect(b, x, z, w + 1, d + 1, '#000'); }
  disc(a, 0, -190, 19.5, 'rgb(0,235,0)'); disc(b, 0, -190, 20, '#000'); rect(b, 0, -157, 6.4, 30, '#000');
  { const p = at(0, -190); a.fillStyle = 'rgb(0,0,255)'; a.beginPath(); a.arc(p.x, p.z, 60, 0, 7); a.arc(p.x, p.z, 21, 0, 7, true); a.fill(); const q = at(HILL.u, HILL.v); a.beginPath(); a.arc(q.x, q.z, HILL.r1, 0, 7); a.arc(q.x, q.z, 9, 0, 7, true); a.fill(); } disc(b, HILL.u, HILL.v, 6, 'rgb(50,0,0)'); rect(a, -176, -158, 40, 34, 'rgb(0,0,255)'); disc(b, -176, -158, 5, 'rgb(30,0,0)'); disc(b, -20, -103, 5, 'rgb(35,0,0)'); rect(b, -204, 63, 6, 6, 'rgb(30,0,0)');
  rect(b, 115, -56, 50, 46, 'rgb(70,0,0)');
  rect(a, 30, 0, 23, 17, 'rgb(0,235,0)'); rect(b, 30, 1, 23, 17, '#000'); rect(a, -33, -3.4, 20, 8, 'rgb(0,220,0)'); rect(b, -33, 0, 20, 14, '#000'); rect(b, -14.5, -20.4, 5.5, 7, '#000'); rect(a, -14.5, -15.5, 5, 6, 'rgb(0,220,0)'); rect(b, 112, -15.6, 6, 4, '#000'); rect(a, 112, -14, 7, 3, 'rgb(0,220,0)'); rect(b, 6, -15, 4, 3, '#000');   // 店のまわり
  for (const [x, z, w, d] of paddies) { rect(b, x, z, w, d, 'rgb(95,0,255)'); rect(b, x, z, w - 2.2, d - 2.2, 'rgb(0,255,0)'); }
  rect(b, 0, DITCH_Z, 300, 1.3, '#000'); rect(b, 51, 129, 1.4, 1.4, '#000');
}

/* ---------- 田んぼ・川・道 ---------- */
const GRIDY = (u, v) => lay(u, v);
// 設計図の線にそって、帯や塀をのばす。pts=[u,v,底,上]
function frame(pts) { const W = pts.map(p => warp(p[0], p[1])); return W.map(([x, z], i) => { const a = W[Math.max(0, i - 1)], b = W[Math.min(W.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x, z, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; }); }
function emit(mat, p, u, ix, nrm) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); if (nrm) g.attributes.normal.array.forEach((_, i, a) => { a[i] = i % 3 === 1 ? 1 : 0; }); bake(g, mat, mtx(0, 0, 0), null, p[0], p[2]); }
function strip(mat, pts, o0, o1, lift, k = 2.6, c = 1) {            // 地面にそう帯（道・白線）
  const f = frame(pts); let L = 0; for (let s = 0; s < f.length - 1; s += 24) { const e = Math.min(f.length - 1, s + 24), p = [], u = [], ix = []; for (let i = s; i <= e; i++) { if (i > s) L += Math.hypot(f[i].x - f[i - 1].x, f[i].z - f[i - 1].z); for (let j = 0; j <= c; j++) { const o = o0 + (o1 - o0) * j / c, x = f[i].x + f[i].nx * o, z = f[i].z + f[i].nz * o; p.push(x, heightAt(x, z) + lift, z); u.push(o / k, L / k); if (i < e && j < c) { const a = (i - s) * (c + 1) + j; ix.push(a, a + 1, a + c + 1, a + 1, a + c + 2, a + c + 1); } } } emit(mat, p, u, ix, true); }
}
function rail(mat, pts, w, k = 2) {                                 // 断面が四角い帯（あぜ・石垣・側溝のふち）
  const f = frame(pts); let L = 0; for (let s = 0; s < f.length - 1; s += 16) { const e = Math.min(f.length - 1, s + 16), p = [], u = [], ix = []; for (let i = s; i <= e; i++) { if (i > s) L += Math.hypot(f[i].x - f[i - 1].x, f[i].z - f[i - 1].z); const q = f[i], [, , y0, y1] = pts[i], A = [q.x - q.nx * w / 2, q.z - q.nz * w / 2], B = [q.x + q.nx * w / 2, q.z + q.nz * w / 2];
    for (const [X, y, vv] of [[A, y0, y0], [A, y1, y1], [A, y1, 0], [B, y1, w], [B, y1, y1], [B, y0, y0]]) { p.push(X[0], y, X[1]); u.push(L / k, -vv / k); } if (i < e) for (const o of [0, 2, 4]) { const a = (i - s) * 6 + o; ix.push(a, a + 1, a + 6, a + 1, a + 7, a + 6); } } emit(mat, p, u, ix); }
}
const lineU = (u0, u1, v, y0, y1, d = 3.5) => { const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / d)); return Array.from({ length: n + 1 }, (_, i) => { const u = u0 + (u1 - u0) * i / n; return [u, v, typeof y0 === 'function' ? y0(u) : y0, typeof y1 === 'function' ? y1(u) : y1]; }); };
const lineV = (u, v0, v1, y0, y1, d = 3.5) => { const n = Math.max(1, Math.ceil(Math.abs(v1 - v0) / d)); return Array.from({ length: n + 1 }, (_, i) => { const v = v0 + (v1 - v0) * i / n; return [u, v, typeof y0 === 'function' ? y0(v) : y0, typeof y1 === 'function' ? y1(v) : y1]; }); };
const level = (x, z) => z > 70 ? plotFall(x) + STEP * Math.round((z - 85) / 22) : lay(x, z);
function fields() {
  const top = { p: [], u: [], c: [], i: [], k: 0 }, side = { p: [], u: [], n: [], i: [], k: 0 };
  for (const [x, z, w, d] of paddies) {
    const g = level(x, z), hw = w / 2 - .5, hd = d / 2 - .5, y0 = g - .5, y1 = g + .34;
    for (const s of [-1, 1]) { rail('ridge', lineU(x - w / 2 + .2, x + w / 2 - .5, z + s * hd, y0, y1), 1); rail('ridge', lineV(x + s * hw - (s > 0 ? .3 : 0), z - hd, z + hd, y0, y1), 1); addField(x, z + s * hd, w, 1, y1, 'grass'); addField(x + s * hw, z, 1, d, y1, 'grass'); }
    addField(x, z, w - 2, d - 2, g + .02, 'paddy');
    // 遠くから見える稲の面
    const y = g + .6, A = w / 2 - 1.12, B = d / 2 - 1.12, n = 6, c = [rnd(.86, 1.12), rnd(.92, 1.08), rnd(.8, 1)], per = [];
    for (let j = 0; j <= 2; j++) for (let i = 0; i <= n; i++) { const [X, Z] = warp(x - A + 2 * A * i / n, z - B + B * j); top.p.push(X, y, Z); top.u.push(X / 3, Z / 3); top.c.push(...c); if (i < n && j < 2) { const a = top.k + j * (n + 1) + i; top.i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } } top.k += (n + 1) * 3;
    for (let i = 0; i < n; i++) per.push([x - A + 2 * A * i / n, z - B]); per.push([x + A, z - B], [x + A, z]); for (let i = n; i > 0; i--) per.push([x - A + 2 * A * i / n, z + B]); per.push([x - A, z + B], [x - A, z]);
    per.map(q => warp(...q)).forEach(([X, Z], i, q) => { const [X2, Z2] = q[(i + 1) % q.length], L = Math.hypot(X2 - X, Z2 - Z); side.p.push(X, g + .02, Z, X2, g + .02, Z2, X2, g + .95, Z2, X, g + .95, Z); side.u.push(0, 1, L, 1, L, 0, 0, 0); for (let k = 0; k < 4; k++) side.n.push(0, 1, 0); side.i.push(side.k, side.k + 1, side.k + 2, side.k, side.k + 2, side.k + 3); side.k += 4; });
  }
  // 棚田の石垣
  const wall = (u0, u1, v, y0, y1) => { rail('masonry', lineU(u0, u1, v, y0 - .4, y1 + .28), .5, 2.4); addBox((u0 + u1) / 2, v, Math.abs(u1 - u0), .5, 2, -99, Math.min(y0, y1) + 9 < 0 ? -99 : y1 - .35); };
  for (let j = 1; j < 5; j++) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const g = plotFall(s * (9 + 28 * i + 14)), a = s * (9 + 28 * i), b = s * (9 + 28 * (i + 1)); wall(Math.min(a, b), Math.max(a, b), 74.2 + 22 * j, g + STEP * (j - 1), g + STEP * j); }
  for (const [x, w] of [[-166, 30], [168, 32]]) { const q = lay(x, -30); wall(x - w / 2, x + w / 2, -41.2, q, q + T1); wall(x - w / 2, x + w / 2, -63.2, q + T1, q + T1 + T2); }
  const mk = (o, m, nrm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); if (o.c) g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i); nrm ? g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)) : g.computeVertexNormals(); const e = new THREE.Mesh(g, m); e.receiveShadow = true; scene.add(e); };
  const tm = unique(new THREE.MeshLambertMaterial({ map: TEX.ricetop, normalMap: TEX.ricetop_n, normalScale: new THREE.Vector2(1.2, -1.2), vertexColors: true }));
  tm.onBeforeCompile = s => {      // 風の波と色むら
    s.uniforms.uT = uT; s.uniforms.tD = { value: TEX.dirt }; s.vertexShader = 'varying vec3 wq;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwq=position;');
    s.fragmentShader = 'varying vec3 wq; uniform float uT; uniform sampler2D tD;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float big=texture2D(tD,wq.xz*.013).r, wv=texture2D(tD,wq.xz*.02+vec2(uT*.035,uT*.012)).r;
      diffuseColor.rgb*=mix(vec3(.86,.98,.78),vec3(1.25,1.18,.74),clamp(big*1.3-.1,0.,1.))*(.72+wv*.85); diffuseColor.rgb*=mix(.55,1.,smoothstep(6.,20.,distance(cameraPosition.xz,wq.xz)));`);
  };
  mk(top, tm); mk(side, foliage(new THREE.MeshLambertMaterial({ map: TEX.rice, color: 0xb4bc8c })), true);
  // 川：上流（西）から下流（東）へ、ゆるやかに下る
  const w = [], d = [], R = []; for (let x = -430; x <= 430; x += 4) { const z = riverZ(x), k = (riverZ(x + 1) - riverZ(x - 1)) / 2, l = Math.hypot(1, k); R.push([x, z, -k / l * 6.6, 6.6 / l, fall(x) - .72, 1 / l, k / l]); }
  for (let i = 0; i < R.length - 1; i++) { const a = R[i], b = R[i + 1], q = (o, s) => w.push(o[0] + o[2] * s, o[4], o[1] + o[3] * s); q(a, 1); q(b, 1); q(a, -1); q(a, -1); q(b, 1); q(b, -1); for (const o of [a, b, a, a, b, b]) d.push(o[5], o[6]); }
  scene.add(waterMesh(w, d, waterMaterial(.055)));
  // 用水路（ザリガニがいる）
  for (const [x0, x1] of [[-150, -2.2], [2.2, 150]]) {
    const g = u => heightUV(u, DITCH_Z); for (const s of [-1, 1]) rail('concrete', lineU(x0, x1, DITCH_Z + s * .47, u => g(u) - .3, u => g(u) + .25), .14, 2.5); strip('dirtm', lineU(x0, x1, DITCH_Z, 0, 0), -.42, .42, .05, 3);
    const W = [], D = [], F = frame(lineU(x0, x1, DITCH_Z, 0, 0)), Y = lineU(x0, x1, DITCH_Z, 0, 0).map(q => g(q[0]) + .19); for (let i = 0; i < F.length - 1; i++) { const a = F[i], b = F[i + 1], q = (f, y, s) => W.push(f.x + f.nx * s * .4, y, f.z + f.nz * s * .4); q(a, Y[i], 1); q(b, Y[i + 1], 1); q(a, Y[i], -1); q(a, Y[i], -1); q(b, Y[i + 1], 1); q(b, Y[i + 1], -1); for (let k = 0; k < 6; k++) D.push(1, 0); }
    scene.add(waterMesh(W, D, waterMaterial(.03, 0x3a3a24, .5)));
  }
  // 坂道：丸いみぞのあるコンクリート舗装
  strip('ring', lineV(0, -53, -22.5, 0, 0, 1.25), -1.75, 1.75, .05, .7, 4); strip('ring', lineV(0, -141, -103, 0, 0, 1.25), -1.75, 1.75, .05, .7, 4);
  // 県道と側溝
  const road = lineU(-430, 430, -10, 0, 0, 2.5); strip('asphalt', road, -2.55, 2.55, .06, 2.6, 6);
  for (let x = -246; x < 246; x += 9) strip('line', lineU(x, x + 4.5, -10, 0, 0, 1.5), -.065, .065, .078); for (const s of [-1, 1]) strip('line', lineU(-250, 250, -10, 0, 0, 2.5), s * 2.25 - .055, s * 2.25 + .055, .076);
  for (const s of [-1, 1]) for (const o of [2.72, 3.2]) rail('concrete', lineU(-250, 250, -10, u => heightUV(u, -10) - .3, u => heightUV(u, -10) + .07, 2.5).map(([u, v, a, b]) => { const k = Math.hypot(1, warp(u + .5, 0)[1] - warp(u - .5, 0)[1]); return [u, v + s * o * k, heightUV(u, v + s * o * k) - .3, heightUV(u, v + s * o * k) + .07]; }), .1, 2.5);
}
function stairs() {
  const { x, z, h, base } = SHRINE, z0 = z + 46.5, z1 = z + 20.5, n = 50;
  for (let i = 0; i < n; i++) slab('stone', 4.6, .7, .55, x + rnd(-.03, .03), base + h * (i + 1) / n - .2 + rnd(-.012, .012), z0 + (z1 - z0) * (i + .5) / n);
  for (const s of [-1, 1]) { slab('masonry', .5, .7, 28.8, s * 2.6, base + h / 2 + .28, (z0 + z1) / 2, Math.atan(h / (z0 - z1)), 2.2); addBox(s * 2.75, (z0 + z1) / 2, .3, 25, 1); }
  addPlatform(x, (z0 + z1) / 2, 5, z0 - z1, (_, zz) => base + h * clamp((z0 - zz) / (z0 - z1)) + .15, 'stone');
  slab('stone', 2.6, .1, 19, x, base + h + .02, z + 10); 
}
function bridges() {
  for (const [name, x, w] of [['bridge', 0, 4.4], ['cbridge', -120, 3.2], ['cbridge', 140, 3.2]]) {
    const z = rv(x), L = 16, y = fall(x), t = -at(x, z).r; place(name, x, z, t, y); addPlatform(x, z, w, L, (_, zz) => y + .12 + .55 * (1 - ((zz - z) / (L / 2)) ** 2), name === 'bridge' ? 'wood' : 'stone', t);
    const p = at(x, z); for (const s of [-1, 1]) { const o = addBox(x, z, .1, L, 1, y - .6, y + 1.15, t); o.x += s * (w / 2 - .05); }         // 欄干はジャンプで越えられる
  }
  const z = rv(-62), y = fall(-62); for (let i = 0; i < 8; i++) { const p = z - 5.4 + i * 1.55, q = -62 + (i % 2 ? .22 : -.2); place('stepstone', q, p, i, y - .6); addPlatform(q, p, 1.05, 1.2, y - .48, 'stone'); }   // 飛び石
}

/* ---------- 建物と小物 ---------- */
const turned = ry => Math.abs(Math.sin(ry)) > .5, spin = (x, z, ry, u, w) => [x + u * Math.cos(ry) + w * Math.sin(ry), z - u * Math.sin(ry) + w * Math.cos(ry)];
function village() {
  for (const [x, z, t, name] of HOUSES) {
    const ry = t * Math.PI / 2, d = 7.6; place(name, x, z, ry); keepOut.push([x, z, 11]); addBox(x, z, 12.2, d + .1, 6);
    const dep = name === 'kominka' ? 1.25 : 1.05, [ex, ez] = spin(x, z, ry, -1.9, d / 2 + dep / 2); const g = H(x, z); addPlatform(ex, ez, 7.9, dep, g + .53, 'wood');
    const [lx, lz] = spin(x, z, ry, -1.9, d / 2 + 1.7); lamp({ x: lx, y: 1.6, z: lz, size: 6, color: 0xffa550, pool: 6 });
  }
  place('dagashi', 13, -23); place('vending', 21.8, -20.6); place('vending', -200, -16.2); place('busstop', -58, -15.2); keepOut.push([13, -23, 9], [22, -20, 4], [-58, -15, 6], [-200, -14, 5]);
  addBox(13, -23, 9, 7, 6); addBox(16.2, -18.75, 1.5, .8, 1); addBox(9.2, -19, 1, .5, 1.5); addBox(13.4, -18.6, 1.8, .4, .6); for (const [x, z] of [[21.8, -20.6], [-200, -16.2]]) { addBox(x + .2, z, 2.9, .8, 2); lamp({ x, y: 1.3, z: z + .7, size: 5, color: 0xd8f0ff, pool: 5 }); }
  addBox(-58, -16.2, 4.8, .3, 2.6); addBox(-60.3, -15.2, .15, 2.2, 2.6); addBox(-55.7, -15.2, .15, 2.2, 2.6); addBox(-58, -15.75, 3.6, .5, .6); addCircle(-54.7, -14.3, .15); lamp({ x: 13, y: 2, z: -18.6, size: 8, color: 0xffb860, pool: 8 });
  // 神社
  const { z, top: h } = SHRINE; place('torii', 0, z + 51); place('torii', 0, z + 17.5, 0, h, .85); place('shrine', 0, z - 9, 0, h); addBox(0, z - 9.2, 10.2, 8.8, 8); lamp({ x: 0, y: 2.4, z: z - 3.6, size: 7, color: 0xffa550, pool: 6 });
  for (const s of [-1, 1]) { addCircle(s * 2.47, z + 51, .42); addCircle(s * 2.1, z + 17.5, .36); place('komainu', s * 3.4, z + 12.5, s * -.25, h); addBox(s * 3.4, z + 12.5, 1, 1.3, 2.4); }
  for (const [x, q] of [[-3.6, 6], [3.6, 6], [-3.6, 0], [3.6, 0], [-4.8, 49], [4.8, 49]]) { const Z = z + q, y = H(x, Z); place('lantern', x, Z, 0, y, .85); addCircle(x, Z, .42); lamp({ x, y: 1.55, z: Z, size: 2.6, color: 0xffa550, pool: 3 }); }
  // 小物
  place('jizo', -205, 63, Math.PI / 2); addBox(-205, 63, 1.5, 3.8, 3); place('hideout', -176, -158, .6); addCircle(-177, -159.3, .9); addCircle(-175.2, -159.8, .8); place('kakashi', 51, 129, .3); addCircle(51, 129, .3);
  place('truck', 78, -15.4, Math.PI / 2 + .04); addBox(78, -15.4, 3.6, 1.7, 2); place('shed', -78, -33); addBox(-78, -33, 5, 3.6, 3); place('shed', 84, 14, Math.PI); addBox(84, 14, 5, 3.6, 3); place('laundry', -24, -66, .1); place('laundry', 52, -23, 0); place('laundry', -61, -67, -.1);
  place('greenhouse', 96, -72 - 14, Math.PI / 2); addBox(96, -86, 13, 5, 3); place('greenhouse', -150, -8 + 12, Math.PI / 2); addBox(-150, 4, 13, 5, 3); keepOut.push([96, -86, 9], [-150, 4, 9], [-78, -33, 5], [84, 14, 5]);
  // 丘のてっぺんの東屋、山すその茶畑、小さなお墓
  place('azumaya', HILL.u + 1.5, HILL.v - 3.5); for (const a of [-1, 1]) for (const b of [-1, 1]) addCircle(HILL.u + 1.5 + a * 1.5, HILL.v - 3.5 + b * 1.5, .16);
  for (let r = 0; r < 9; r++) for (let i = 0; i < 9; i++) if (i !== 4 && !(i > 6 && r > 6)) { const u = -84 + i * 4.02, v = -112 - r * 2.7; place('teahedge', u, v, 0); addBox(u, v, 4, .8, .7); } keepOut.push([-76, -122, 17], [-60, -122, 17], [-68, -122, 18]);
  for (const [u, v] of [[55, -138], [57.6, -138], [60.2, -138], [55.4, -141], [58.2, -141], [61, -141]]) { place('ohaka', u, v, .04 * (u - 58)); addBox(u, v, 1, 1, 1.8); } keepOut.push([58, -139, 7]);
  place('mirror', 3.4, -6.4, Math.PI - .5); addCircle(3.4, -6.4, .1); place('mirror', -117.5, -6.5, Math.PI + .5); addCircle(-117.5, -6.5, .1);
  for (let x = -236; x < -128; x += 4) if (x < -206 || x > -190) place('guardrail', x, -13.1, Math.PI); for (let x = 150; x < 238; x += 4) place('guardrail', x, -6.9, 0);
  addBox(-223, -13.1, 32, .2, .9); addBox(-159, -13.1, 60, .2, .9); addBox(194, -6.9, 90, .2, .9);
  for (const [x, q, n] of [[-92, -20.6, 3], [45, -20.6, 3], [-66, -65.5, 3], [66, -77.5, 3], [28, -65.5, 3]]) for (const s of [-1, 1]) for (let i = 0; i < n - 1; i++) { const X = x + s * (3.8 + i * 4); place('wallseg', X, q); addBox(X, q, 4, .5, 1); }   // 石垣の塀
  for (const [x, q, r] of [[-40, -24.6, 2.6], [77, -25, 2.4], [-23, -70, 1.8], [4, -132, 2], [-5.4, -132, 2], [106, 10, 2]]) for (let i = 0; i < 4; i++) shrubs.push({ x: x + rnd(-r, r) * .8, z: q + rnd(-.5, .5), ry: rnd(6), s: rnd(1.1, 1.7) });
  props.pump = place('pump', -40, -71.5) || model('pumphandle', scene); const G = H(-30, -72), set = (m, u, v, y, ry = 0) => { const p = at(u, v); m.rotation.order = 'YXZ'; m.position.set(p.x, y, p.z); m.rotation.y = p.r + ry; }; set(props.pump, -40, -71.7, G + 1.2); addBox(-40, -71.1, .9, 1.7, 1.2);
  props.bike = makeBike(scene); scene.add(props.bike); set(props.bike, -52.5, -14.2, H(-52.5, -14.2), 1.2); props.swing = model('swing', scene); const GS = H(-20, -102); set(props.swing, -20, -100.6, GS + 3.35);
  slab('bark', .17, .17, 3.6, -20, GS + 3.42, -101.6);
  props.melon = model('melon', scene); set(props.melon, -33.6, -71.6, G + .54); props.melon.visible = true;
  // 畑
  const veg = []; for (const [x, z2, w, d] of GARDENS) for (let r = 0; r < 5; r++) { const zz = z2 - d / 2 + .9 + r * 1.8, g = H(x, zz); slab('dirtm', w, .26, .9, x, g + .08, zz, 0, 3); for (let i = 0; i < 9; i++) (r % 3 === 2 ? sunRow : veg).push({ x: x - w / 2 + .8 + i * 1.2, z: zz, y: g + .15, ry: rnd(6), s: r % 3 === 2 ? rnd(.7, .9) : rnd(.45, .75) }); }
  instanced('shrub', veg); instanced('ajisai', shrubs);
}
const shrubs = [], sunRow = [];
/* ---------- 食堂・ガソリンスタンド・消防小屋・火の見やぐら・車 ---------- */
export const CAR = { white: [.92, .93, .94], silver: [.55, .58, .62], navy: [.05, .1, .24], red: [.55, .05, .05], blue: [.18, .42, .62], cream: [.88, .8, .6], green: [.16, .32, .2], black: [.05, .055, .06], pink: [.85, .55, .58] };
function shops() {
  const N = Math.PI;
  // ガソリンスタンド（道路に面して北むき。ry=π なので左右と前後が入れかわる）
  place('gasstand', 30, 1.2, N); keepOut.push([30, 1, 16]); for (const s of [-1, 1]) { addBox(30 + s * 3.6, -1.4, .4, .4, 5); addBox(30 + s * 1.6, -1.4, 1, .6, 2); } addBox(30, 5.8, 9.2, 4.8, 3.6); addBox(23.4, 3.6, 1.9, 1.6, 1.2); addCircle(39.6, -5.2, .3); addBox(30, 8.6, 22, .3, 1.2);
  lamp({ x: 30, y: 4.1, z: -1.4, size: 13, color: 0xf0f6ff, pool: 13 }, { x: 39.6, y: 4.2, z: -5.4, size: 6, color: 0xffd8b0, pool: 4 }); place('sedan', 32.9, -3.5, N / 2 + .05, undefined, 1, CAR.silver); addBox(32.9, -3.6, 4.2, 1.8, 1.5); place('n_wash', 21, -5.6, N); place('n_wash', 24, -5.9, N);
  // 食堂
  place('shokudo', -32, 2.4, N); keepOut.push([-32, 1, 12]); addBox(-32, 2.4, 11.2, 7.6, 6); addBox(-35.2, -1.6, 2.4, .7, 2); lamp({ x: -33.4, y: 2.1, z: -2.1, size: 7, color: 0xff8848, pool: 8 }, { x: -31, y: 1.6, z: -1.8, size: 7, color: 0xffb060, pool: 7 }); place('n_hiya', -25.4, -4.4, N - .2); place('n_hiya', -38.6, -5.6, N + .2);
  place('keicar', -41.3, -.6, N - .05, undefined, 1, CAR.cream); addBox(-41.3, -.6, 1.6, 3.4, 1.8);
  // 消防小屋と火の見やぐら
  place('firehouse', -14.5, -21); addBox(-14.5, -21, 4.8, 5.2, 3.4); addBox(-11.8, -20.4, .5, .4, .8); keepOut.push([-14.5, -20, 6]); place('firetower', -8.6, -18); for (const a of [0, 1, 2, 3]) addCircle(-8.6 + Math.cos(N / 4 + a * N / 2) * 1.5, -18 + Math.sin(N / 4 + a * N / 2) * 1.5, .22); keepOut.push([-8.6, -18, 4]);
  // 直売所、ポスト、公衆電話、防災無線、看板
  place('chokubai', 112, -16.4); addBox(112, -16.9, 4.4, 1.5, 2.6); keepOut.push([112, -16, 5]); place('n_yasai', 108.8, -14.6); place('n_suika', 115.4, -14.6); place('n_suika', 116.6, -14.9);
  place('post', 5.0, -14.4); addCircle(5, -14.4, .3); place('phonebox', 6.9, -15); addBox(6.9, -15, 1, 1, 2.5); keepOut.push([6, -15, 3]); lamp({ x: 6.9, y: 2.0, z: -14.8, size: 4, color: 0xd8f0e0, pool: 3 });
  place('bosai', -20.5, -15.8); addCircle(-20.5, -15.8, .25); place('bosai', 4.4, 71.2, N); place('warnsign', -24.5, -14.6, .1); addBox(-24.5, -14.6, 1.6, .2, 1.8); place('warnsign2', 5.4, 62.5, -.5); addBox(5.4, 62.5, 1.4, .8, 1.8);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) place('n_matsuri', s * 3 - (s < 0 ? .6 : 0), -108 - i * 6.2, 0);
  // 庭先
  place('pool', 40.4, -24.2); addCircle(40.4, -24.2, 1); place('asagao', 49.4, -25.1); place('asagao', -96.2, -25.1); place('asagao', 24, -71.3); place('asagao', 17.0, -18.7);
  for (const [n, x, z, ry, c, l] of [['keicar', 53.5, -27, .1, 'pink', 3.4], ['sedan', -84.5, -27.4, -.08, 'navy', 4.2], ['keitora', -58, -75.5, .06, 'white', 3.4], ['keicar', 36.5, -74.5, -.1, 'green', 3.4], ['sedan', 74.6, -87, .05, 'white', 4.2], ['keicar', -63.8, 6.6, N, 'silver', 3.4]]) { place(n, x, z, ry, undefined, 1, CAR[c]); addBox(x, z, 1.75, l, 1.7); keepOut.push([x, z, 3]); }
  place('tractor', -153.5, -8.2 + 18.5, N / 2 + .2); addBox(-153.5, 10.3, 3, 1.6, 2);
}
function sunflowers() {
  const it = [...sunRow];
  for (let x = 92; x < 141; x += .95) for (let z = -78; z < -34; z += 1.15) {
    const path = Math.abs(x - (104 + 8 * Math.sin((z + 34) * .14) + (-(z + 34)) * .3)) < 1.2 && z > -61, hole = Math.hypot(x - 115.5, z + 62) < 3;
    if (!path && !hole && rnd() < .9) it.push({ x: x + rnd(-.3, .3), z: z + rnd(-.3, .3), ry: rnd(-.4, .4) + .2, s: rnd(.85, 1.25) });
  }
  instanced('sunflower', it, 26);
}
function poles() {
  const p = [], add = pts => pts.forEach(([x, z, ry], i) => {
    place('pole', x, z, ry); addCircle(x, z, .25); poleList.push([x, z]); if (!i) return; const [a, b] = pts[i - 1];
    for (const [o, y, sag] of [[-.85, 7.6, 1], [0, 7.6, 1.05], [.85, 7.6, 1], [-.5, 6.85, 1.25], [.4, 6.85, 1.35]]) for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) { const A = at(a, b), B = at(x, z), ra = A.r + pts[i - 1][2], rb = B.r + ry, L = (m, n) => m + (n - m) * t; p.push(L(A.x + Math.cos(ra) * o, B.x + Math.cos(rb) * o), y - sag * 4 * t * (1 - t) + L(heightAt(A.x, A.z), heightAt(B.x, B.z)), L(A.z - Math.sin(ra) * o, B.z - Math.sin(rb) * o)); }
  }), poleList = [];
  const main = []; for (let x = -245; x <= 245; x += 35) main.push([x, -13.9, Math.PI / 2]); const south = []; for (let z = 66; z <= 192; z += 31) south.push([2.6, z, 0]);
  add(main); add([[-3, -13.9, 0], [-3, 20, 0], [2.6, 66, 0]]); add(south); add([[-3, -13.9, 0], [-3, -56, 0], [-3, -100, 0], [-5, -134, 0]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1c1f22 })));
  poleList.forEach(([x, z], i) => { if (i % 2) return; const y = H(x, z), main = z === -13.9, ry = main ? 0 : -Math.PI / 2; place('lamp', x, z, ry, y); const [lx, lz] = spin(x, z, ry, 0, 1.15); lamp({ x: lx, y: 5, z: lz, size: 3.6, color: 0xffe4b0, pool: 7 }); });
}
function free(x, z, r = 0) {
  if (nearRoad(x, z, 1.6 + r) || Math.abs(z - rv(x)) < 9 + r * .3) return false;
  if (paddies.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 2 && Math.abs(z - b) < d / 2 + 2)) return false;
  if (GARDENS.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 2 && Math.abs(z - b) < d / 2 + 2)) return false;
  if (x > -36 && x < 28 && z > 46 && z < 70) return false;                               // みんなが集まる原っぱ
  if (Math.hypot(x - HILL.u, z - HILL.v) < 10 || (x > 86 && x < 144 && z > -84 && z < -30) || Math.hypot(x, z + 190) < 22 || (Math.abs(x) < 6 && z < -130 && z > -175)) return false;
  return !keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + r);
}
function nature() {
  const T = [], bam = [], rocks = []; keepOut.push([-205, 63, 7], [-176, -158, 5.5], [78, -16, 5], [-40, -71, 4], [-20, -102, 6]);
  const add = (x, z, type, s) => { const p = at(x, z), t = { x: p.x, z: p.z, y: heightAt(p.x, p.z) - .15, s, ry: rnd(6.28), type }; T.push(t); if (edgeDist(x, z) < 252) { const r = (type < 2 ? .3 : .4) * s; addCircle(x, z, r); trunks.push({ x: p.x, z: p.z, r, y: t.y, broad: type > 1 }); } };
  add(-20, -103.2, 3, 1.0); for (let i = 0; i < 700; i++) { const a = rnd(6.28), q = 11 + 47 * Math.sqrt(rnd()), x = HILL.u + Math.cos(a) * q, z = HILL.v + Math.sin(a) * q; if (free(x, z, .4) && !(Math.sin(a) > .2 && q < 26 && rnd() < .8)) add(x, z, noise(x * 2, z * 2) > 0 ? i % 2 : 2 + i % 2, rnd(.6, 1.1)); } add(13, SHRINE.z - 6, 2, 1.75);                                // ブランコの木と御神木
  for (let i = 0; i < 40000 && T.length < 7600; i++) {
    const x = rnd(-372, 372), z = rnd(-372, 372), d = edgeDist(x, z); if (d < 207 || d > 375 || !free(x, z) || (Math.abs(z - 12) < 42 && Math.abs(x) > 246) || (d > 300 && rnd() < .2)) continue;
    add(x, z, noise(x * 1.7, z * 1.7) > -.1 ? (rnd() < .5 ? 0 : 1) : (rnd() < .5 ? 2 : 3), rnd(.8, 1.35));
  }
  for (let i = 0; i < 1100; i++) {
    const near = i < 620, a = rnd(6.28), r = rnd(24, 56), x = near ? Math.cos(a) * r : rnd(-200, 200), z = near ? -190 + Math.sin(a) * r : rnd(-190, 200); if (!free(x, z, 2.5) || (!near && rnd() < .6 && z > -90)) continue; add(x, z, near && i % 3 ? i % 2 : 2 + i % 2, rnd(.75, 1.25));
  }
  for (let i = 0; i < 260; i++) { const x = -176 + rnd(-22, 22), z = -158 + rnd(-18, 18); if (free(x, z, 1.5)) add(x, z, 2 + i % 2, rnd(.7, 1.1)); if (i > 60) break; }
  for (const [cx, cz, n, r] of [[-108, 44, 10, 8], [118, 58, 7, 6], [44, -94, 7, 6], [-48, -98, 8, 8]]) for (let i = 0; i < n; i++) { const x = cx + rnd(-r, r), z = cz + rnd(-r, r) * .7; if (free(x, z, 1)) { bam.push({ x, z, ry: rnd(6), s: rnd(.8, 1.1) }); addCircle(x, z, 1.1); } }
  instanced('bamboo', bam, 60); const bush = []; for (let i = 0; i < 520; i++) { const x = rnd(-235, 235), z = rnd(-235, 235); if (free(x, z, 1) && (edgeDist(x, z) > 196 || rnd() < .3)) bush.push({ x, z, ry: rnd(6), s: rnd(.7, 1.5) }); } instanced('shrub', bush, 90);
  for (let i = 0; i < 420; i++) { const x = rnd(-242, 242), z = rv(x) + (rnd() < .5 ? -1 : 1) * rnd(2.2, 6.6); if (Math.abs(x) < 4 || Math.abs(x + 62) < 2.5) continue; rocks.push({ x, z, y: Math.min(H(x, z), fall(x) - .3), ry: rnd(6), s: rnd() < .12 ? rnd(.6, 1) : rnd(.15, .5) }); }
  instanced('rock', rocks, 60, false); rocks.filter(r => r.s > .6).forEach(r => addCircle(r.x, r.z, r.s * .8)); buildTrees(scene, T, GEO, MAT);
}

/* ---------- 遠くの山なみと入道雲 ---------- */
export const farMat = new THREE.MeshBasicMaterial({ color: 0x86a9c4, fog: false, vertexColors: true });
export const cloudMats = [1, 2, 3].map(i => new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, toneMapped: false }));
let backdrop;
function distant() {
  backdrop = new THREE.Group();
  // 実際の美山から見える稜線を、近い山・遠い山の2重に
  for (const [R, row, sh] of [[780, 1, .8], [660, 0, 1]]) {
    const src = skyline()[row], p = [], c = [], ix = [], n = 360; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, q = i / n * src.length, k = Math.floor(q) % src.length, f = q % 1, h = R * (src[k] * (1 - f) + src[(k + 1) % src.length] * f) * (row ? 1.35 : .62) + 10 + 3 * Math.sin(a * 41) + 1.6 * Math.sin(a * 97) + .9 * Math.sin(a * 211); for (const [y, s] of [[-60, 1.3], [h * .45, 1.12], [h, sh]]) { p.push(Math.cos(a) * R, y, Math.sin(a) * R); c.push(s, s, s); } if (i < n) for (const o of [0, 1]) { const b = i * 3 + o; ix.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); farMat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, farMat); m.renderOrder = -7 + (row ? 0 : 1); m.frustumCulled = false; backdrop.add(m);
  }
  cloudMats.forEach((m, i) => { m.map = TEX['cloud' + (i + 1)]; });
  for (const [a, k, s, y] of [[-.35, 0, 560, 230], [.25, 1, 470, 170], [1.25, 2, 560, 215], [1.62, 0, 620, 250], [2.1, 1, 580, 200], [3.0, 0, 480, 215], [3.7, 2, 600, 185], [4.55, 0, 640, 265], [5.0, 2, 520, 190], [5.35, 1, 500, 180], [.8, 2, 300, 380], [2.6, 2, 280, 420], [4.1, 2, 300, 400]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * .75), cloudMats[k]); m.geometry.scale(1, -1, 1); m.geometry.index.array.reverse(); m.position.set(Math.cos(a) * 830, y, Math.sin(a) * 830); m.lookAt(0, y * .4, 0); m.renderOrder = -8; m.frustumCulled = false; backdrop.add(m); }
  scene.add(backdrop);
}

function ringMat() {
  const c = document.createElement('canvas'), n = c.width = c.height = 256, g = c.getContext('2d'); g.drawImage(TEX.concrete.image, 0, 0, n, n); g.fillStyle = '#ffffff30'; g.fillRect(0, 0, n, n); g.lineWidth = 11;
  for (const [x, y] of [[64, 64], [192, 192]]) for (const [o, k] of [[3.5, '#ffffff80'], [0, '#34322ec8']]) for (const X of [x - n, x, x + n]) { g.strokeStyle = k; g.beginPath(); g.arc(X, y + o, 34, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t, vertexColors: true });
}
export function buildWorld(s, dem) {
  scene = s; prepare(dem);
  MAT.ridge = new THREE.MeshLambertMaterial({ map: TEX.grass, normalMap: TEX.grass_n, vertexColors: true, color: 0xd8dcc0 }); MAT.dirtm = new THREE.MeshLambertMaterial({ map: TEX.dirt, normalMap: TEX.dirt_n, vertexColors: true, color: 0x9a7f66 }); MAT.line = new THREE.MeshLambertMaterial({ color: 0xc4c2b8 }); MAT.ring = ringMat();
  buildMaps(paint); buildTerrain(scene, terrainMaterial()); fields(); stairs(); bridges(); village(); shops(); sunflowers(); poles(); nature(); distant(); flush(); buildFields(scene); buildShade(shade);
}
export function updateWorld(now, camera, p) { uT.value = now; updateFields(p); updateTrees(camera.position); backdrop.position.set(camera.position.x, 0, camera.position.z); }
