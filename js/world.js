// 村の配置。形は assets/models.glb（Blender製）、ここでは「どこに置くか」と当たり判定を決める
import * as THREE from './three.js';
import { GEO, MAT, TEX, time as uT, model, foliage, unique } from './assets.js';
import { buildMaps, terrainMaterial, buildFields, updateFields, waterMaterial, waterMesh, buildTrees, updateTrees } from './ground.js';
import { buildTerrain, heightAt as H, lay, riverZ, edgeDist, clamp, rnd, noise, SHRINE } from './terrain.js';
import { addBox, addCircle, addPlatform } from './physics.js';

export const lights = [];          // 夜の明かり {x,y,z,size,color,pool,py}
export const trunks = [];          // 虫がとまる木 {x,z,r,y,broad}
export const props = {};           // 動かす物
export const DITCH_Z = 71.9;       // 用水路
let scene;

/* ---------- 同じ材質の物を 125m ごとに1つにまとめる ---------- */
const bins = new Map(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
function bake(geo, mat, m, tint) {
  const x = m.elements[12], z = m.elements[14], k = mat + '|' + Math.floor(x / 125) + ',' + Math.floor(z / 125);
  if (!bins.has(k)) bins.set(k, { mat, p: [], n: [], u: [], c: [], i: [], k: 0 });
  const b = bins.get(k), { position: P, normal: N, uv: U, color: C } = geo.attributes; nm.getNormalMatrix(m);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(m); b.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z);
    b.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); const t = tint && mat === 'carbody' ? tint : ONE; C ? b.c.push(C.getX(i) * t[0], C.getY(i) * t[1], C.getZ(i) * t[2]) : b.c.push(1, 1, 1);
  }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) b.i.push(geo.index.getX(i) + b.k); else for (let i = 0; i < P.count; i++) b.i.push(i + b.k);
  b.k += P.count;
}
const ONE = [1, 1, 1], mtx = (x, y, z, ry = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
export function place(name, x, z, ry = 0, y = H(x, z), s = 1, tint) { const m = mtx(x, y, z, ry, s); for (const g of GEO[name]) bake(g.geo, g.mat, m, tint); }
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
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(rx)); bake(g, mat, mtx(x, y, z));
}
function instanced(name, items, cell = 60, shadow = true) {
  const groups = new Map(); for (const t of items) { const k = Math.floor(t.x / cell) + ',' + Math.floor(t.z / cell); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  for (const g of groups.values()) for (const { geo, mat } of GEO[name]) {
    const m = new THREE.InstancedMesh(geo, MAT[mat], g.length); g.forEach((t, i) => m.setMatrixAt(i, mtx(t.x, t.y ?? H(t.x, t.z), t.z, t.ry, t.s))); m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = true; scene.add(m);
  }
}

/* ---------- 道と田んぼの場所 ---------- */
export const ROADS = [
  [[[-430, -10], [430, -10]], 5, 'asphalt'],
  [[[0, -141], [0, -10]], 3.4], [[[0, -10], [0, 33]], 3.4], [[[0, 47], [0, 192]], 3], [[[-172, 69], [172, 69]], 2.8],
  [[[-120, -10], [-120, 20]], 2.4], [[[-120, 33], [-120, 69]], 2.4], [[[140, -10], [140, 42]], 2.4], [[[140, 56], [140, 69]], 2.4],
  [[[-112, -10], [-116, -60], [-135, -105], [-158, -140], [-172, -154]], 1.8], [[[-88, -54], [82, -54]], 2.2], [[[95, -10], [104, -36]], 1.8],
  [[[-60, -10], [-56, 18], [-50, 30]], 1.6], [[[-30, -54], [-32, -68]], 1.6], [[[-172, 69], [-200, 64]], 1.4]
];
const segDist = (x, z, [ax, az], [bx, bz]) => { const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)); return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t); };
const nearRoad = (x, z, pad) => ROADS.some(([p, w]) => p.some((q, i) => i && segDist(x, z, p[i - 1], q) < w / 2 + pad));
const paddies = [];
for (const x0 of [-149, 9]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) paddies.push([x0 + 28 * i + 14, 74 + 22 * j + 11, 28, 22]);
for (let j = 0; j < 3; j++) paddies.push([-166, -30 - 22 * j, 30, 22], [168, -30 - 22 * j, 32, 22]);
const HOUSES = [[-92, -30, 0, 'kominka'], [-34, -30, 0, 'house_b'], [45, -30, 0, 'house_a'], [70, -31, 0, 'house_b'], [-66, -76, 0, 'house_a'], [-30, -76, 0, 'kominka'], [28, -76, 0, 'kominka'], [66, -88, 0, 'house_b'], [58, 14, 2, 'kominka'], [-55, 9, 2, 'house_a'], [100, 16, 2, 'house_b']];
const GARDENS = [[-90, -66, 11, 9], [52, -70, 11, 9], [-14, 8, 11, 9], [84, -72, 9, 8]];
const keepOut = [];

function paint(a, b) {
  const line = (g, pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
  const rect = (g, x, z, w, d, c) => { g.fillStyle = c; g.fillRect(x - w / 2, z - d / 2, w, d); }, disc = (g, x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r, 0, 7); g.fill(); };
  a.fillStyle = b.fillStyle = '#000'; a.fillRect(-256, -256, 512, 512); a.globalCompositeOperation = 'lighter';
  b.fillStyle = 'rgb(105,0,0)'; b.fillRect(-256, -256, 512, 512);                       // ふつうの草丈
  for (let i = 0; i < 520; i++) { const x = rnd(-250, 250), z = rnd(-250, 250); disc(b, x, z, rnd(1.5, 6), `rgb(${rnd() < .55 ? 150 + rnd(90) | 0 : 60},0,0)`); }
  const bank = []; for (let x = -260; x <= 260; x += 4) bank.push([x, riverZ(x)]);
  line(b, bank, 21, 'rgb(215,0,0)'); line(b, bank, 11, 'rgb(0,0,0)'); line(a, bank, 10.5, 'rgb(0,255,0)');
  for (const x of [-32]) { a.save(); a.beginPath(); a.ellipse(x, riverZ(x) - 6.5, 13, 4.5, .1, 0, 7); a.fillStyle = 'rgb(0,255,0)'; a.fill(); a.restore(); b.beginPath(); b.ellipse(x, riverZ(x) - 6.5, 14, 5, .1, 0, 7); b.fillStyle = '#000'; b.fill(); }   // 水切りの河原
  for (const [p, w, k] of ROADS) {
    line(b, p, w + 3.4, 'rgb(170,0,0)'); 
    if (k) { line(a, p, w + 1.3, 'rgb(0,255,0)'); line(b, p, w + .5, '#000'); } else { line(a, p, w, 'rgb(255,0,0)'); a.globalCompositeOperation = 'source-over'; if (w > 2.2) line(a, p, .5, 'rgb(95,0,0)'); a.globalCompositeOperation = 'lighter'; line(b, p, w - .3, 'rgb(0,0,0)'); if (w > 2.2) line(b, p, .4, 'rgb(75,0,0)'); }   // 中央に草がのこる農道
  }
  for (const [x, z, t] of HOUSES) { const s = t ? -1 : 1; rect(a, x, z + s * 5.5, 15, 11, 'rgb(215,0,0)'); rect(b, x, z + s * 3, 15.5, 17, 'rgb(40,0,0)'); rect(b, x, z + s * 1, 13, 11, '#000'); }
  rect(a, 14, -18.5, 17, 9, 'rgb(220,0,0)'); rect(b, 14, -21, 18, 14, '#000'); rect(a, -58, -14.5, 9, 6, 'rgb(230,0,0)'); rect(b, -58, -15, 8, 5, '#000'); rect(b, -200, -16, 5, 4, '#000');
  for (const [x, z, w, d] of GARDENS) { rect(a, x, z, w + 1, d + 1, 'rgb(255,0,0)'); rect(b, x, z, w + 1, d + 1, '#000'); }
  disc(a, 0, -190, 19.5, 'rgb(0,235,0)'); disc(b, 0, -190, 20, '#000'); rect(b, 0, -157, 6.4, 30, '#000');
  a.fillStyle = 'rgb(0,0,255)'; a.beginPath(); a.arc(0, -190, 60, 0, 7); a.arc(0, -190, 21, 0, 7, true); a.fill(); rect(a, -176, -158, 40, 34, 'rgb(0,0,255)'); disc(b, -176, -158, 5, 'rgb(30,0,0)'); disc(b, -20, -103, 5, 'rgb(35,0,0)'); rect(b, -204, 63, 6, 6, 'rgb(30,0,0)');
  rect(b, 115, -56, 50, 46, 'rgb(70,0,0)');
  rect(a, 30, 0, 23, 17, 'rgb(0,235,0)'); rect(b, 30, 1, 23, 17, '#000'); rect(a, -33, -3.4, 20, 8, 'rgb(0,220,0)'); rect(b, -33, 0, 20, 14, '#000'); rect(b, -14.5, -20.4, 5.5, 7, '#000'); rect(a, -14.5, -15.5, 5, 6, 'rgb(0,220,0)'); rect(b, 112, -15.6, 6, 4, '#000'); rect(a, 112, -14, 7, 3, 'rgb(0,220,0)'); rect(b, 6, -15, 4, 3, '#000');   // 店のまわり
  for (const [x, z, w, d] of paddies) { rect(b, x, z, w, d, 'rgb(95,0,255)'); rect(b, x, z, w - 2.2, d - 2.2, 'rgb(0,255,0)'); }
  rect(b, 0, DITCH_Z, 300, 1.3, '#000'); rect(b, 51, 129, 1.4, 1.4, '#000');
}

/* ---------- 田んぼ・川・道 ---------- */
function fields() {
  const top = { p: [], u: [], i: [], k: 0 }, side = { p: [], u: [], n: [], i: [], k: 0 };
  for (const [x, z, w, d] of paddies) {
    const a = (w - 2) / 2, b = (d - 2) / 2, g = lay(x, z);
    for (const s of [-1, 1]) {
      slab('ridge', w, .34, 1, x, g + .17, z + s * (d / 2 - .5), 0, 2); slab('ridge', 1, .34, d - 2, x + s * (w / 2 - .5), g + .17, z, 0, 2);
      addPlatform(x, z + s * (d / 2 - .5), w, 1, g + .34, 'grass'); addPlatform(x + s * (w / 2 - .5), z, 1, d, g + .34, 'grass');
    }
    addPlatform(x, z, w - 2, d - 2, g + .02, 'paddy');
    // 遠くから見える稲の面
    const y = g + .6, A = a - .12, B = b - .12, q = [[x - A, z - B], [x + A, z - B], [x + A, z + B], [x - A, z + B]]; q.forEach(([X, Z]) => { top.p.push(X, y, Z); top.u.push(X / 3, Z / 3); }); top.i.push(top.k, top.k + 2, top.k + 1, top.k, top.k + 3, top.k + 2); top.k += 4;
    q.forEach(([X, Z], i) => { const [X2, Z2] = q[(i + 1) % 4], L = Math.hypot(X2 - X, Z2 - Z); side.p.push(X, g + .02, Z, X2, g + .02, Z2, X2, g + .95, Z2, X, g + .95, Z); side.u.push(0, 1, L, 1, L, 0, 0, 0); for (let k = 0; k < 4; k++) side.n.push(0, 1, 0); side.i.push(side.k, side.k + 1, side.k + 2, side.k, side.k + 2, side.k + 3); side.k += 4; });
  }
  // 棚田の石垣
  const wall = (x, z, w, y0, y1) => { slab('masonry', w, y1 - y0 + .4, .5, x, (y0 + y1) / 2 + .08, z, 0, 2.4); slab('ridge', w, .1, .7, x, y1 + .3, z, 0, 2); addBox(x, z, w, .5, 2, -9, y1 - .35); };
  for (let j = 1; j < 5; j++) for (const s of [-1, 1]) wall(s * 79, 74.2 + 22 * j, 140, 1.5 * (j - 1), 1.5 * j);
  for (const [x, w] of [[-166, 30], [168, 32]]) { wall(x, -41.2, w, 0, 3); wall(x, -63.2, w, 3, 4.5); }
  const mk = (o, m, nrm) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setIndex(o.i); nrm ? g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)) : g.computeVertexNormals(); const e = new THREE.Mesh(g, m); e.receiveShadow = true; scene.add(e); };
  const tm = unique(new THREE.MeshLambertMaterial({ map: TEX.ricetop, normalMap: TEX.ricetop_n, normalScale: new THREE.Vector2(1.2, -1.2) }));
  tm.onBeforeCompile = s => {      // 風の波と色むら
    s.uniforms.uT = uT; s.uniforms.tD = { value: TEX.dirt }; s.vertexShader = 'varying vec3 wq;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwq=position;');
    s.fragmentShader = 'varying vec3 wq; uniform float uT; uniform sampler2D tD;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float big=texture2D(tD,wq.xz*.013).r, wv=texture2D(tD,wq.xz*.02+vec2(uT*.035,uT*.012)).r; float id=fract(sin(dot(floor(vec2((wq.x+149.)/28.,(wq.z-74.)/22.)),vec2(12.9,78.2)))*43758.);
      diffuseColor.rgb*=mix(vec3(.86,.98,.78),vec3(1.3,1.16,.72),clamp(big*1.3-.2+id*.35,0.,1.))*(.72+wv*.85); diffuseColor.rgb*=mix(.55,1.,smoothstep(6.,20.,distance(cameraPosition.xz,wq.xz)));`);
  };
  mk(top, tm); mk(side, foliage(new THREE.MeshLambertMaterial({ map: TEX.rice, color: 0xb4bc8c })), true);
  // 川
  const w = [], d = [];
  for (let x = -430; x < 430; x += 4) { const a = riverZ(x), b = riverZ(x + 4), h = 6.4, y = -.72, k = (b - a) / 4; w.push(x, y, a + h, x + 4, y, b + h, x, y, a - h, x, y, a - h, x + 4, y, b + h, x + 4, y, b - h); for (let i = 0; i < 6; i++) d.push(1, k); }
  scene.add(waterMesh(w, d, waterMaterial(.055)));
  // 用水路（ザリガニがいる）
  for (const [x0, x1] of [[-150, -2.2], [2.2, 150]]) {
    const L = x1 - x0, cx = (x0 + x1) / 2; for (const s of [-1, 1]) slab('concrete', L, .3, .14, cx, .1, DITCH_Z + s * .47, 0, 2.5); slab('dirtm', L, .04, .84, cx, .03, DITCH_Z, 0, 3);
    scene.add(waterMesh([x0, .19, DITCH_Z + .4, x1, .19, DITCH_Z + .4, x0, .19, DITCH_Z - .4, x0, .19, DITCH_Z - .4, x1, .19, DITCH_Z + .4, x1, .19, DITCH_Z - .4], Array(6).fill([1, 0]).flat(), waterMaterial(.03, 0x3a3a24, .5)));
  }
  // 坂道：丸いみぞのあるコンクリート舗装
  ribbon('ring', 0, -26, -51.5, 3.5); ribbon('ring', 0, -104, -140, 3.5);
  // 県道
  slab('asphalt', 860, .1, 5, 0, .02, -10, 0, 2.6);
  for (let x = -246; x < 246; x += 9) slab('line', 4.5, .012, .13, x, .076, -10); for (const s of [-1, 1]) for (let x = -250; x < 250; x += 50) slab('line', 50, .012, .11, x + 25, .074, -10 + s * 2.25);
}
function ribbon(mat, x, z0, z1, w) {           // 地面にそわせた道
  const p = [], n = [], u = [], ix = [], k = Math.round(Math.abs(z1 - z0) / 1.25), c = 4;
  for (let i = 0; i <= k; i++) for (let j = 0; j <= c; j++) { const X = x + (j / c - .5) * w, Z = z0 + (z1 - z0) * i / k; p.push(X, H(X, Z) + .06, Z); n.push(0, 1, 0); u.push(X / 1.75, Z / 1.75); if (i < k && j < c) { const a = i * (c + 1) + j, s = z1 < z0; s ? ix.push(a, a + 1, a + c + 1, a + 1, a + c + 2, a + c + 1) : ix.push(a, a + c + 1, a + 1, a + 1, a + c + 1, a + c + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); bake(g, mat, mtx(0, 0, 0));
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
    const z = riverZ(x), L = 16; place(name, x, z, 0, 0); addPlatform(x, z, w, L, (_, zz) => .12 + .55 * (1 - ((zz - z) / (L / 2)) ** 2), name === 'bridge' ? 'wood' : 'stone');
    for (const s of [-1, 1]) addBox(x + s * (w / 2 - .05), z, .1, L, 1, -.6, 1.15);         // 欄干はジャンプで越えられる
  }
  const z = riverZ(-62); for (let i = 0; i < 8; i++) { const p = z - 5.4 + i * 1.55, q = -62 + (i % 2 ? .22 : -.2); place('stepstone', q, p, i, -.6); addPlatform(q, p, 1.05, 1.2, -.48, 'stone'); }   // 飛び石
}

/* ---------- 建物と小物 ---------- */
const turned = ry => Math.abs(Math.sin(ry)) > .5, spin = (x, z, ry, u, w) => [x + u * Math.cos(ry) + w * Math.sin(ry), z - u * Math.sin(ry) + w * Math.cos(ry)];
function village() {
  for (const [x, z, t, name] of HOUSES) {
    const ry = t * Math.PI / 2, d = 7.6; place(name, x, z, ry); keepOut.push([x, z, 11]); addBox(x, z, 12.2, d + .1, 6);
    const dep = name === 'kominka' ? 1.25 : 1.05, [ex, ez] = spin(x, z, ry, -1.9, d / 2 + dep / 2); const g = H(x, z); addPlatform(ex, ez, 7.9, dep, g + .53, 'wood');
    const [lx, lz] = spin(x, z, ry, -1.9, d / 2 + 1.7); lights.push({ x: lx, y: g + 1.6, z: lz, size: 6, color: 0xffa550, pool: 6 });
  }
  place('dagashi', 13, -23); place('vending', 21.8, -20.6); place('vending', -200, -16.2); place('busstop', -58, -15.2); keepOut.push([13, -23, 9], [22, -20, 4], [-58, -15, 6], [-200, -14, 5]);
  addBox(13, -23, 9, 7, 6); addBox(16.2, -18.75, 1.5, .8, 1); addBox(9.2, -19, 1, .5, 1.5); addBox(13.4, -18.6, 1.8, .4, .6); for (const [x, z] of [[21.8, -20.6], [-200, -16.2]]) { addBox(x + .2, z, 2.9, .8, 2); lights.push({ x, y: 1.3, z: z + .7, size: 5, color: 0xd8f0ff, pool: 5 }); }
  addBox(-58, -16.2, 4.8, .3, 2.6); addBox(-60.3, -15.2, .15, 2.2, 2.6); addBox(-55.7, -15.2, .15, 2.2, 2.6); addBox(-58, -15.75, 3.6, .5, .6); addCircle(-54.7, -14.3, .15); lights.push({ x: 13, y: 2, z: -18.6, size: 8, color: 0xffb860, pool: 8 });
  // 神社
  const { z, top: h } = SHRINE; place('torii', 0, z + 51); place('torii', 0, z + 17.5, 0, h, .85); place('shrine', 0, z - 9, 0, h); addBox(0, z - 9.2, 10.2, 8.8, 8); lights.push({ x: 0, y: h + 2.4, z: z - 3.6, size: 7, color: 0xffa550, pool: 6, py: h });
  for (const s of [-1, 1]) { addCircle(s * 2.47, z + 51, .42); addCircle(s * 2.1, z + 17.5, .36); place('komainu', s * 3.4, z + 12.5, s * -.25, h); addBox(s * 3.4, z + 12.5, 1, 1.3, 2.4); }
  for (const [x, q] of [[-3.6, 6], [3.6, 6], [-3.6, 0], [3.6, 0], [-4.8, 49], [4.8, 49]]) { const Z = z + q, y = H(x, Z); place('lantern', x, Z, 0, y, .85); addCircle(x, Z, .42); lights.push({ x, y: y + 1.55, z: Z, size: 2.6, color: 0xffa550, pool: 3, py: y }); }
  // 小物
  place('jizo', -205, 63, Math.PI / 2); addBox(-205, 63, 1.5, 3.8, 3); place('hideout', -176, -158, .6); addCircle(-177, -159.3, .9); addCircle(-175.2, -159.8, .8); place('kakashi', 51, 129, .3); addCircle(51, 129, .3);
  place('truck', 78, -15.4, Math.PI / 2 + .04); addBox(78, -15.4, 3.6, 1.7, 2); place('shed', -78, -33); addBox(-78, -33, 5, 3.6, 3); place('shed', 84, 14, Math.PI); addBox(84, 14, 5, 3.6, 3); place('laundry', -24, -66, .1); place('laundry', 52, -23, 0); place('laundry', -61, -67, -.1);
  place('greenhouse', 96, -72 - 14, Math.PI / 2); addBox(96, -86, 13, 5, 3); place('greenhouse', -150, -8 + 12, Math.PI / 2); addBox(-150, 4, 13, 5, 3); keepOut.push([96, -86, 9], [-150, 4, 9], [-78, -33, 5], [84, 14, 5]);
  place('mirror', 3.4, -6.4, Math.PI - .5); addCircle(3.4, -6.4, .1); place('mirror', -117.5, -6.5, Math.PI + .5); addCircle(-117.5, -6.5, .1);
  for (let x = -236; x < -128; x += 4) if (x < -206 || x > -190) place('guardrail', x, -13.1, Math.PI); for (let x = 150; x < 238; x += 4) place('guardrail', x, -6.9, 0);
  addBox(-223, -13.1, 32, .2, .9); addBox(-159, -13.1, 60, .2, .9); addBox(194, -6.9, 90, .2, .9);
  for (const [x, q, n] of [[-92, -20.6, 3], [45, -20.6, 3], [-66, -65.5, 3], [66, -77.5, 3], [28, -65.5, 3]]) for (const s of [-1, 1]) for (let i = 0; i < n - 1; i++) { const X = x + s * (3.8 + i * 4); place('wallseg', X, q); addBox(X, q, 4, .5, 1); }   // 石垣の塀
  for (const [x, q, r] of [[-40, -24.6, 2.6], [77, -25, 2.4], [-23, -70, 1.8], [4, -132, 2], [-5.4, -132, 2], [106, 10, 2]]) for (let i = 0; i < 4; i++) shrubs.push({ x: x + rnd(-r, r) * .8, z: q + rnd(-.5, .5), ry: rnd(6), s: rnd(1.1, 1.7) });
  props.pump = place('pump', -40, -71.5) || model('pumphandle', scene); const G = 4.5; props.pump.position.set(-40, G + 1.2, -71.7); addBox(-40, -71.1, .9, 1.7, 1.2);
  props.bike = model('bicycle', scene); props.bike.position.set(-52.5, 0, -14.2); props.bike.rotation.y = 1.2; props.swing = model('swing', scene); props.swing.position.set(-20, G + 3.35, -100.6); props.swing.rotation.order = 'YXZ';
  slab('bark', .17, .17, 3.6, -20, G + 3.42, -101.6);
  props.melon = model('melon', scene); props.melon.position.set(-33.6, G + .54, -71.6); props.melon.visible = true;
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
  lights.push({ x: 30, y: 4.1, z: -1.4, size: 13, color: 0xf0f6ff, pool: 13 }, { x: 39.6, y: 4.2, z: -5.4, size: 6, color: 0xffd8b0, pool: 4 }); place('sedan', 32.9, -3.5, N / 2 + .05, undefined, 1, CAR.silver); addBox(32.9, -3.6, 4.2, 1.8, 1.5); place('n_wash', 21, -5.6, N); place('n_wash', 24, -5.9, N);
  // 食堂
  place('shokudo', -32, 2.4, N); keepOut.push([-32, 1, 12]); addBox(-32, 2.4, 11.2, 7.6, 6); addBox(-35.2, -1.6, 2.4, .7, 2); lights.push({ x: -33.4, y: 2.1, z: -2.1, size: 7, color: 0xff8848, pool: 8 }, { x: -31, y: 1.6, z: -1.8, size: 7, color: 0xffb060, pool: 7 }); place('n_hiya', -25.4, -4.4, N - .2); place('n_hiya', -38.6, -5.6, N + .2);
  place('keicar', -41.3, -.6, N - .05, undefined, 1, CAR.cream); addBox(-41.3, -.6, 1.6, 3.4, 1.8);
  // 消防小屋と火の見やぐら
  place('firehouse', -14.5, -21); addBox(-14.5, -21, 4.8, 5.2, 3.4); addBox(-11.8, -20.4, .5, .4, .8); keepOut.push([-14.5, -20, 6]); place('firetower', -8.6, -18); for (const a of [0, 1, 2, 3]) addCircle(-8.6 + Math.cos(N / 4 + a * N / 2) * 1.5, -18 + Math.sin(N / 4 + a * N / 2) * 1.5, .22); keepOut.push([-8.6, -18, 4]);
  // 直売所、ポスト、公衆電話、防災無線、看板
  place('chokubai', 112, -16.4); addBox(112, -16.9, 4.4, 1.5, 2.6); keepOut.push([112, -16, 5]); place('n_yasai', 108.8, -14.6); place('n_suika', 115.4, -14.6); place('n_suika', 116.6, -14.9);
  place('post', 5.0, -14.4); addCircle(5, -14.4, .3); place('phonebox', 6.9, -15); addBox(6.9, -15, 1, 1, 2.5); keepOut.push([6, -15, 3]); lights.push({ x: 6.9, y: 2.0, z: -14.8, size: 4, color: 0xd8f0e0, pool: 3 });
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
    for (const [o, y, sag] of [[-.85, 7.6, 1], [0, 7.6, 1.05], [.85, 7.6, 1], [-.5, 6.85, 1.25], [.4, 6.85, 1.35]]) for (let k = 0; k < 10; k++) for (const t of [k / 10, (k + 1) / 10]) p.push(a + (x - a) * t + Math.cos(ry) * o, y - sag * 4 * t * (1 - t) + H(a, b) * (1 - t) + H(x, z) * t, b + (z - b) * t - Math.sin(ry) * o);
  }), poleList = [];
  const main = []; for (let x = -245; x <= 245; x += 35) main.push([x, -13.9, Math.PI / 2]); const south = []; for (let z = 66; z <= 192; z += 31) south.push([2.6, z, 0]);
  add(main); add([[-3, -13.9, 0], [-3, 20, 0], [2.6, 66, 0]]); add(south); add([[-3, -13.9, 0], [-3, -56, 0], [-3, -100, 0], [-5, -134, 0]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1c1f22 })));
  poleList.forEach(([x, z], i) => { if (i % 2) return; const y = H(x, z), main = z === -13.9, ry = main ? 0 : -Math.PI / 2; place('lamp', x, z, ry, y); const [lx, lz] = spin(x, z, ry, 0, 1.15); lights.push({ x: lx, y: y + 5, z: lz, size: 3.6, color: 0xffe4b0, pool: 7, py: y }); });
}
function free(x, z, r = 0) {
  if (nearRoad(x, z, 1.6 + r) || Math.abs(z - riverZ(x)) < 9 + r * .3) return false;
  if (paddies.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 2 && Math.abs(z - b) < d / 2 + 2)) return false;
  if (GARDENS.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 2 && Math.abs(z - b) < d / 2 + 2)) return false;
  if (x > -36 && x < 28 && z > 46 && z < 70) return false;                               // みんなが集まる原っぱ
  if ((x > 86 && x < 144 && z > -84 && z < -30) || Math.hypot(x, z + 190) < 22 || (Math.abs(x) < 6 && z < -130 && z > -175)) return false;
  return !keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + r);
}
function nature() {
  const T = [], bam = [], rocks = []; keepOut.push([-205, 63, 7], [-176, -158, 5.5], [78, -16, 5], [-40, -71, 4], [-20, -102, 6]);
  const add = (x, z, type, s) => { const t = { x, z, y: H(x, z) - .15, s, ry: rnd(6.28), type }; T.push(t); if (edgeDist(x, z) < 252) { const r = (type < 2 ? .3 : .4) * s; addCircle(x, z, r); trunks.push({ x, z, r, y: t.y, broad: type > 1 }); } };
  add(-20, -103.2, 3, 1.0); add(13, SHRINE.z - 6, 2, 1.75);                                // ブランコの木と御神木
  for (let i = 0; i < 30000 && T.length < 4300; i++) {
    const x = rnd(-372, 372), z = rnd(-372, 372), d = edgeDist(x, z); if (d < 207 || d > 375 || !free(x, z) || (Math.abs(z - 12) < 42 && Math.abs(x) > 246) || (d > 262 && rnd() < .25)) continue;
    add(x, z, noise(x * 1.7, z * 1.7) > -.1 ? (rnd() < .5 ? 0 : 1) : (rnd() < .5 ? 2 : 3), rnd(.8, 1.35));
  }
  for (let i = 0; i < 1100; i++) {
    const near = i < 620, a = rnd(6.28), r = rnd(24, 56), x = near ? Math.cos(a) * r : rnd(-200, 200), z = near ? -190 + Math.sin(a) * r : rnd(-190, 200); if (!free(x, z, 2.5) || (!near && rnd() < .6 && z > -90)) continue; add(x, z, near && i % 3 ? i % 2 : 2 + i % 2, rnd(.75, 1.25));
  }
  for (let i = 0; i < 260; i++) { const x = -176 + rnd(-22, 22), z = -158 + rnd(-18, 18); if (free(x, z, 1.5)) add(x, z, 2 + i % 2, rnd(.7, 1.1)); if (i > 60) break; }
  for (const [cx, cz, n, r] of [[-108, 44, 10, 8], [118, 72 - 14, 7, 6], [40, -104, 9, 9], [-48, -98, 8, 8]]) for (let i = 0; i < n; i++) { const x = cx + rnd(-r, r), z = cz + rnd(-r, r) * .7; if (free(x, z, 1)) { bam.push({ x, z, ry: rnd(6), s: rnd(.8, 1.1) }); addCircle(x, z, 1.1); } }
  instanced('bamboo', bam, 60); const bush = []; for (let i = 0; i < 520; i++) { const x = rnd(-235, 235), z = rnd(-235, 235); if (free(x, z, 1) && (edgeDist(x, z) > 196 || rnd() < .3)) bush.push({ x, z, ry: rnd(6), s: rnd(.7, 1.5) }); } instanced('shrub', bush, 90);
  for (let i = 0; i < 420; i++) { const x = rnd(-242, 242), z = riverZ(x) + (rnd() < .5 ? -1 : 1) * rnd(2.2, 6.6); if (Math.abs(x) < 4 || Math.abs(x + 62) < 2.5) continue; rocks.push({ x, z, ry: rnd(6), s: rnd() < .12 ? rnd(.6, 1) : rnd(.15, .5) }); }
  instanced('rock', rocks, 60, false); rocks.filter(r => r.s > .6).forEach(r => addCircle(r.x, r.z, r.s * .8)); buildTrees(scene, T, GEO, MAT);
}

/* ---------- 遠くの山なみと入道雲 ---------- */
export const farMat = new THREE.MeshBasicMaterial({ color: 0x86a9c4, fog: false, vertexColors: true });
export const cloudMats = [1, 2, 3].map(i => new THREE.MeshBasicMaterial({ transparent: true, fog: false, depthWrite: false, toneMapped: false }));
let backdrop;
function distant() {
  backdrop = new THREE.Group();
  for (const [R, H0, k, sh] of [[760, 105, 1.7, .82], [660, 62, 4.1, 1]]) {
    const p = [], c = [], ix = [], n = 180; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, h = H0 * (.75 + .3 * Math.sin(a * 5 + k) + .22 * Math.sin(a * 11 + k * 2) + .1 * Math.sin(a * 23 + k) + .05 * Math.sin(a * 47) + .025 * Math.sin(a * 91)); for (const [y, s] of [[-40, 1.25], [h * .4, 1.12], [h, sh]]) { p.push(Math.cos(a) * R, y, Math.sin(a) * R); c.push(s, s, s); } if (i < n) for (const o of [0, 1]) { const b = i * 3 + o; ix.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); farMat.side = THREE.DoubleSide; const m = new THREE.Mesh(g, farMat); m.renderOrder = -7 + (R === 660 ? 1 : 0); m.frustumCulled = false; backdrop.add(m);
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
export function buildWorld(s) {
  scene = s;
  MAT.ridge = new THREE.MeshLambertMaterial({ map: TEX.grass, normalMap: TEX.grass_n, vertexColors: true, color: 0xd8dcc0 }); MAT.dirtm = new THREE.MeshLambertMaterial({ map: TEX.dirt, normalMap: TEX.dirt_n, vertexColors: true, color: 0x9a7f66 }); MAT.line = new THREE.MeshLambertMaterial({ color: 0xc4c2b8 }); MAT.ring = ringMat();
  buildMaps(paint); buildTerrain(scene, terrainMaterial()); fields(); stairs(); bridges(); village(); shops(); sunflowers(); poles(); nature(); distant(); flush(); buildFields(scene);
}
export function updateWorld(now, camera, p) { uT.value = now; updateFields(p); updateTrees(camera.position); backdrop.position.set(camera.position.x, 0, camera.position.z); }
