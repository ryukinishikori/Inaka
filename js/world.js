// 村の中身：田んぼ、川、橋、家、神社、木、電柱など
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { heightAt, riverZ, edgeDist, clamp, rnd, noise, SHRINE } from './terrain.js';
import { addBox, addCircle, addPlatform } from './physics.js';

const lam = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
const solid = lam(), grassy = lam({ side: THREE.DoubleSide });
export const windowMat = lam({ emissive: 0xffa040, emissiveIntensity: 0 });   // 夜に光る窓
export const signMat = lam({ emissive: 0xffffff, emissiveIntensity: .15 });    // 自販機や街灯
export const waterMat = new THREE.MeshLambertMaterial({ color: 0x6fb4c8, transparent: true, opacity: .72 });
export const paddyMat = new THREE.MeshLambertMaterial({ color: 0x84b49a });
export const lights = [];        // 夜の明かりの位置 {x,y,z,size,color}
export const sway = { value: 0 }; // 草のゆれ
export const quality = { far: 1 };  // 重いときは小さくする
const culled = [];                // 遠いと描かない草や花
const chunks = new Map();
let scene;

function part(kind, x, z) {       // 125mごとに分けて、見えない所は描かない
  const k = kind + Math.floor(x / 125) + ',' + Math.floor(z / 125);
  if (!chunks.has(k)) chunks.set(k, { kind, geo: new Geo() });
  return chunks.get(k).geo;
}
const B = (x, z, ry = 0, y = heightAt(x, z)) => part('solid', x, z).at(x, y, z, ry);
const W = (x, z, ry = 0, y = heightAt(x, z)) => part('window', x, z).at(x, y, z, ry);
const G = (x, z, ry = 0, y = heightAt(x, z)) => part('sign', x, z).at(x, y, z, ry);

// 同じ形をまとめて描く。items: {x,y,z,ry,s,sy}
function instanced(geo, mat, items, { cell = 125, shadow = true, tint = 0, far = 0 } = {}) {
  const groups = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (const it of items) {
    const k = Math.floor(it.x / cell) + ',' + Math.floor(it.z / cell);
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it);
  }
  for (const g of groups.values()) {
    const mesh = new THREE.InstancedMesh(geo, mat, g.length);
    g.forEach((it, i) => {
      const s = it.s ?? 1;
      m.compose(new THREE.Vector3(it.x, it.y ?? heightAt(it.x, it.z), it.z), q.setFromAxisAngle(up, it.ry ?? 0), new THREE.Vector3(s, it.sy ?? s, s));
      mesh.setMatrixAt(i, m);
      if (tint) mesh.setColorAt(i, c.setScalar(1 + rnd(-tint, tint)));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    if (far) culled.push({ mesh, far });
    scene.add(mesh);
  }
}
function swayMat() {
  const m = lam({ side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    s.uniforms.uT = sway;
    s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       transformed.x += sin(uT*1.7 + instanceMatrix[3].x*.25 + instanceMatrix[3].z*.18) * .09 * position.y;`);
    // 葉の裏が真っ黒にならないように、裏面も表と同じ明るさにする
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return m;
}

/* ---------- 道・川・田んぼ ---------- */
function ribbon(points, width, color, lift = .06) {
  const p = [], c = [], C = new THREE.Color();
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / 5));
    const ox = -(bz - az) / len * width / 2, oz = (bx - ax) / len * width / 2;
    for (let k = 0; k < n; k++) {
      const q = t => { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; return [[x + ox, z + oz], [x - ox, z - oz]].map(([x, z]) => [x, heightAt(x, z) + lift, z]); };
      const [a, b] = q(k / n), [d, e] = q((k + 1) / n);
      p.push(...a, ...d, ...b, ...b, ...d, ...e);
      C.set(color).offsetHSL(0, 0, rnd(-.004, .004));
      for (let v = 0; v < 6; v++) c.push(C.r, C.g, C.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, lam({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; scene.add(m);
}
export const ROADS = [
  [[[-430, -10], [430, -10]], 5, 0xa9a59b],
  [[[0, -141], [0, -12.5]], 3.6, 0xc9b58a], [[[0, -7.5], [0, 33]], 3.6, 0xc9b58a], [[[0, 47], [0, 192]], 3.2, 0xc9b58a],
  [[[-172, 69], [172, 69]], 3, 0xc9b58a],
  [[[-120, -7.5], [-120, 20]], 2.6, 0xc9b58a], [[[-120, 33], [-120, 69]], 2.6, 0xc9b58a],
  [[[140, -7.5], [140, 42]], 2.6, 0xc9b58a], [[[140, 56], [140, 69]], 2.6, 0xc9b58a],
  [[[-112, -12], [-116, -60], [-135, -105], [-158, -140]], 2, 0xbfa878],
  [[[-88, -54], [82, -54]], 2.4, 0xc9b58a],
  [[[95, -12], [104, -36]], 2, 0xc9b58a]
];
const segDist = (x, z, [ax, az], [bx, bz]) => {
  const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2));
  return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
};
function nearRoad(x, z, pad) {
  return ROADS.some(([pts, w]) => pts.some((p, i) => i && segDist(x, z, pts[i - 1], p) < w / 2 + pad));
}

const paddies = [];
function buildFields() {
  ROADS.forEach(r => ribbon(...r));
  // 白線
  const dash = []; for (let x = -240; x < 240; x += 8) dash.push({ x, z: -10, y: .075 });
  instanced(new Geo().box(0xece8dc, 3, .01, .12, 0, 0, 0).build(), solid, dash, { shadow: false, cell: 250 });
  // 川の水面
  const w = [];
  for (let x = -430; x < 430; x += 5) {
    const a = riverZ(x), b = riverZ(x + 5), h = 5.2;
    w.push(x, -.72, a + h, x + 5, -.72, b + h, x, -.72, a - h, x, -.72, a - h, x + 5, -.72, b + h, x + 5, -.72, b - h);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(w, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, waterMat));
  // 田んぼ
  const CW = 28, CD = 22;
  for (const [x0, cols] of [[-149, 5], [9, 5]]) for (let i = 0; i < cols; i++) for (let j = 0; j < 5; j++) paddies.push([x0 + CW * i + CW / 2, 74 + CD * j + CD / 2, CW, CD]);
  for (let j = 0; j < 3; j++) paddies.push([-166, -30 - 22 * j, 30, 22], [168, -30 - 22 * j, 32, 22]);
  const water = [], rice = [];
  for (const [x, z, pw, pd] of paddies) {
    const a = (pw - 2) / 2, b = (pd - 2) / 2, y = .1;
    water.push(x - a, y, z + b, x + a, y, z + b, x - a, y, z - b, x - a, y, z - b, x + a, y, z + b, x + a, y, z - b);
    const B1 = B(x, z, 0, 0), col = 0x7da254;                 // あぜ道
    for (const s of [-1, 1]) {
      B1.box(col, pw, .34, 1, 0, .17, s * (pd / 2 - .5)).box(col, 1, .34, pd - 2, s * (pw / 2 - .5), .17, 0);
      addPlatform(x, z + s * (pd / 2 - .5), pw, 1, .34, 'grass'); addPlatform(x + s * (pw / 2 - .5), z, 1, pd, .34, 'grass');
    }
    addPlatform(x, z, pw - 2, pd - 2, .02, 'paddy');
    for (let u = -a + .8; u < a - .4; u += 1.45) for (let v = -b + .8; v < b - .4; v += 1.3)
      if (Math.hypot(x + u - 51, z + v - 129) > 2.2) rice.push({ x: x + u + rnd(-.1, .1), z: z + v + rnd(-.1, .1), y: .05, ry: rnd(6.28), s: rnd(.85, 1.15) });
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(water, 3)); pg.computeVertexNormals();
  const pm = new THREE.Mesh(pg, paddyMat); pm.receiveShadow = true; scene.add(pm);
  instanced(blades([0x6fb33f, 0x8cc850, 0x5ca038], 5, .75, .42), swayMat(), rice, { cell: 62, shadow: false, tint: .12, far: 170 });
}
function blades(cols, n, h, spread) {
  const g = new THREE.BufferGeometry(), p = [], c = [], nn = [], C = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28 + .4, x = Math.cos(a), z = Math.sin(a), w = .09;
    p.push(-z * w, 0, x * w, z * w, 0, -x * w, x * spread, h * (.8 + .2 * (i % 2)), z * spread);
    C.set(cols[i % cols.length]);
    c.push(C.r * .55, C.g * .55, C.b * .55, C.r * .55, C.g * .55, C.b * .55, C.r, C.g, C.b);
    nn.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
  return g;
}

/* ---------- 橋 ---------- */
function bridge(x, w, red) {
  const z = riverZ(x), L = 16, col = red ? 0xb5452f : 0x8a6a48, deck = red ? 0xa07850 : 0x9c7b55;
  const yAt = (_, zz) => .12 + .55 * (1 - ((zz - z) / (L / 2)) ** 2);
  const b = B(x, z, 0, 0);
  for (let i = 0; i < 16; i++) { const zz = -L / 2 + .5 + i, y = yAt(0, z + zz); b.box(i % 2 ? deck : 0x8f6e4b, w, .16, 1.02, 0, y - .08, zz, Math.atan(.55 * 2 * zz / (L / 2) ** 2)); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) { const zz = -L / 2 + i * 2; b.box(col, .14, .95, .14, s * (w / 2 - .08), yAt(0, z + zz) + .45, zz); }
    for (let i = 0; i < 8; i++) { const zz = -L / 2 + 1 + i * 2; b.box(col, .12, .12, 2.05, s * (w / 2 - .08), yAt(0, z + zz) + .85, zz, Math.atan(.55 * 2 * zz / (L / 2) ** 2)); }
    for (const zz of [-3, 3]) b.box(0x7b7468, .3, 2.2, .3, s * (w / 2 - .3), -.8, zz);
    // 欄干。橋の下を歩くときは当たらない
    addBox(x + s * (w / 2 - .05), z, .1, L, 1, -.6);
  }
  addPlatform(x, z, w, L, yAt, 'wood');
}

/* ---------- 建物 ---------- */
const spin = (x, z, ry, u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)];
const turned = ry => Math.abs(Math.sin(ry)) > .5;
function house(x, z, turn, kind, w = 12, d = 7.5) {
  const ry = turn * Math.PI / 2, b = B(x, z, ry), wood = 0x5f4632, wall = [0xeee4cd, 0xe5d8bc, 0xd9c9a8][kind % 3];
  b.box(0x9a948a, w + .4, .4, d + .4, 0, .2, 0).box(wall, w, 2.7, d, 0, 1.75, 0);
  b.box(wood, w + .06, .9, d + .06, 0, .85, -.05);
  for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.box(wood, .2, 2.8, .2, -w / 2 + i * w / 6, 1.75, s * d / 2);
  // 縁側と障子
  b.box(0xa9804f, w * .66, .16, 1.5, -w * .16, .5, d / 2 + .75);
  for (let i = 0; i < 4; i++) b.box(wood, .14, .45, .14, -w * .16 + (i / 3 - .5) * w * .62, .22, d / 2 + 1.35);
  for (let i = 0; i < 3; i++) b.box(wood, .15, 2.6, .15, -w * .16 + (i / 2 - .5) * w * .62, 1.8, d / 2 + 1.35);
  const win = W(x, z, ry);
  for (let i = 0; i < 4; i++) {
    const px = -w * .16 + (i - 1.5) * w * .16;
    win.box(0xfbf3dc, w * .15, 2, .06, px, 1.62, d / 2 + .06);
    for (const v of [-.25, .25]) b.box(wood, .05, 2, .05, px + v * w * .15, 1.62, d / 2 + .1);
    for (const v of [1.2, 1.7, 2.2]) b.box(wood, w * .15, .05, .05, px, v, d / 2 + .1);
  }
  b.box(0x7a5a3c, 1.8, 2.1, .1, w * .34, 1.45, d / 2 + .06);              // 玄関
  win.box(0xf3e6c0, 1.4, 1, .08, w * .34, 1.8, d / 2 + .1).box(0xfbf3dc, .08, 1, 1.8, w / 2 + .04, 1.9, 0).box(0xfbf3dc, .08, 1, 1.8, -w / 2 - .04, 1.9, 0);
  if (kind < 2) {                                                        // かやぶき
    const c = kind ? 0x9a8357 : 0xa98f5e;
    b.roof(c, w + 3.4, d + 4.2, 4.6, w * .55, 0, 2.75, 0).box(0x7c683f, w + 3.2, .28, d + 4, 0, 2.7, 0);
    b.box(0x6b5636, w * .62, .4, .9, 0, 7.3, 0);
    for (let i = 0; i < 5; i++) b.box(0x54452c, .22, .5, 1.5, (i - 2) * w * .13, 7.35, 0);
  } else {                                                               // かわら
    const c = kind === 2 ? 0x5a6672 : 0x6d6560;
    b.roof(c, w + 3, d + 4, 2.6, w * .75, 0, 2.95, 0).box(c, w * .78, .3, .5, 0, 5.55, 0).box(0x4a5058, w + 2.9, .16, d + 3.9, 0, 2.93, 0);
  }
  const t = turned(ry); addBox(x, z, t ? d : w, t ? w : d, 5.5);
  const [ex, ez] = spin(x, z, ry, -w * .16, d / 2 + .75);
  addPlatform(ex, ez, t ? 1.5 : w * .66, t ? w * .66 : 1.5, heightAt(x, z) + .58, 'wood');
  const [lx, lz] = spin(x, z, ry, -1, d / 2 + 1.6);
  lights.push({ x: lx, y: 1.5, z: lz, size: 7, color: 0xffa550, pool: 6 });
}
function vending(x, z, turn, cols = [0xc9413a, 0x3a6fb5]) {
  const ry = turn * Math.PI / 2, b = B(x, z, ry), g = G(x, z, ry);
  cols.forEach((c, i) => {
    const px = (i - (cols.length - 1) / 2) * 1.25;
    b.box(c, 1.1, 1.95, .75, px, 1, 0).box(0x333333, .8, .22, .03, px, .4, .38);
    g.box(0xf4fbff, .92, .85, .04, px, 1.42, .38);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) g.cyl([0xd84a3a, 0x3f8f4f, 0xe8a030, 0x3a70c0, 0x8a5a3a][(k + r * 2) % 5], .055, .055, .24, 6, px - .34 + k * .17, 1.25 + r * .4, .42);
  });
  const t = turned(ry), w = cols.length * 1.25; addBox(x, z, t ? .8 : w, t ? w : .8, 2);
  const [lx, lz] = spin(x, z, ry, 0, .7); lights.push({ x: lx, y: 1.3, z: lz, size: 6, color: 0xd8f0ff, pool: 5 });
}
function dagashi(x, z) {
  const b = B(x, z), w = 9, d = 7, wood = 0x6d5038;
  b.box(0xe6d6b4, w, 3, .2, 0, 1.6, -d / 2).box(wood, .2, 3, d, -w / 2, 1.6, 0).box(wood, .2, 3, d, w / 2, 1.6, 0).box(0x9a948a, w, .15, d, 0, .08, 0);
  b.box(0xdccba5, w, 2.6, d - .4, 0, 4.4, -.2).roof(0x55606c, w + 1.8, d + 2, 2, w * .8, 0, 5.7, 0);
  b.box(0x55606c, w + 1, .14, 2.2, 0, 3.2, d / 2 + .8, .2);
  for (let i = 0; i < 9; i++) b.box(i % 2 ? 0xf5efe0 : 0xd0523e, 1, .5, .06, -4 + i, 2.75, d / 2 + 1.9);
  G(x, z).box(0xfff0c0, 5.4, .9, .12, 0, 4, d / 2 + .1);
  for (let i = 0; i < 5; i++) b.box(0xb5432e, .55, .55, .04, -2 + i, 4, d / 2 + .19, 0, 0, .1 * (i % 2 ? 1 : -1)).box(0xfff0c0, .3, .3, .05, -2 + i, 4, d / 2 + .2);
  W(x, z).box(0xfff0cc, w - .4, 2.6, .1, 0, 1.6, -d / 2 + .2).box(0xfbf3dc, 2.4, 1.2, .1, -2.2, 4.75, d / 2 - .33 + .0).box(0xfbf3dc, 2.4, 1.2, .1, 2.2, 5.0, d / 2 - .33);
  const cs = [0xe85d4a, 0xf2b63c, 0x5bb06a, 0x4a8fd0, 0xe88ab0, 0xf5efe0];
  for (const [bx, bz] of [[-2.8, 1.6], [0, 1.6], [2.8, 1.6], [-2.8, -1.2], [2.8, -1.2]]) {
    b.box(0x9c7448, 2, .8, 1.4, bx, .55, bz);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.box(cs[(i * 2 + j + (bx > 0 ? 3 : 0)) % 6], .38, .22, .34, bx - .7 + i * .46, 1.05, bz - .42 + j * .42);
  }
  b.box(0x4f7fb0, 1.8, .45, .5, 3.4, .45, d / 2 + 1.1).box(0x777777, 1.6, .25, .1, 3.4, .15, d / 2 + 1.1); // ベンチ
  b.box(0xc33c30, .5, 1, .4, -4, .9, d / 2 + .8).box(0x888888, .3, .5, .3, -4, .25, d / 2 + .8);         // 郵便ポスト
  addBox(x, z, w, d, 6); addBox(x + 3.4, z + d / 2 + 1.1, 1.8, .5, .6); addBox(x - 4, z + d / 2 + .8, .5, .4, 1.4);
  lights.push({ x, y: 2, z: z + d / 2 + .6, size: 9, color: 0xffb860, pool: 8 });
}
function busStop(x, z) {
  const b = B(x, z), w = 0x7a5c40;
  b.box(w, 4.4, 2.4, .12, 0, 1.2, -1).box(w, .12, 2.4, 2, -2.2, 1.2, 0).box(w, .12, 2.4, 2, 2.2, 1.2, 0);
  b.box(0x8c4a38, 5, .14, 3, 0, 2.55, .1, .12).box(0xa9804f, 3.4, .1, .55, 0, .5, -.6);
  for (const s of [-1.4, 1.4]) b.box(w, .1, .5, .45, s, .25, -.6);
  b.box(0xf0e4c4, 1.1, .8, .05, -1, 1.6, -.9).box(0xd0523e, 1, .3, .06, 1, 1.7, -.9);
  b.cyl(0x888888, .05, .05, 2.5, 6, 3.3, 1.25, .8).cyl(0xd9583f, .42, .42, .06, 14, 3.3, 2.5, .8, Math.PI / 2).box(0xf7f3e6, .55, .7, .05, 3.3, 1.7, .8).cyl(0x9a948a, .3, .35, .2, 8, 3.3, .1, .8);
  G(x, z).cyl(0xf7f3e6, .3, .3, .08, 12, 3.3, 2.5, .8, Math.PI / 2);
  addBox(x, z - .85, 4.5, .6, 2.6); addBox(x - 2.2, z, .15, 2, 2.6); addBox(x + 2.2, z, .15, 2, 2.6); addCircle(x + 3.3, z + .8, .15);
}
function torii(x, z, s, y = heightAt(x, z)) {
  const b = B(x, z, 0, y), r = 0xc94a34;
  for (const k of [-1, 1]) {
    b.cyl(r, .24 * s, .3 * s, 5 * s, 8, k * 2.2 * s, 2.5 * s, 0, 0, 0, k * .04).cyl(0x4a4642, .36 * s, .4 * s, .5 * s, 8, k * 2.3 * s, .25 * s, 0);
    addCircle(x + k * 2.25 * s, z, .35 * s);
  }
  b.box(r, 5.6 * s, .32 * s, .3 * s, 0, 3.9 * s, 0).box(r, 6.6 * s, .36 * s, .42 * s, 0, 5 * s, 0).box(0x3f3a38, 7.1 * s, .2 * s, .6 * s, 0, 5.27 * s, 0).box(0x3f3a38, .5 * s, .8 * s, .16 * s, 0, 4.45 * s, .05);
}
function shrine() {
  const { x, z, h } = SHRINE, steps = [];
  const N = 50, z0 = z + 46.5, z1 = z + 20.5;
  for (let i = 0; i < N; i++) steps.push({ x, z: z0 + (z1 - z0) * (i + .5) / N, y: h * (i + 1) / N - .35 });
  instanced(new Geo().box(0xaaa498, 5, 1, .54, 0, 0, 0).build(), solid, steps, { tint: .06 });
  addPlatform(x, (z0 + z1) / 2, 5, z0 - z1, (_, zz) => h * clamp((z0 - zz) / (z0 - z1)) + .15, 'stone');
  const c = B(x, (z0 + z1) / 2, 0, 0);
  for (const s of [-1, 1]) c.box(0x8a857a, .45, .5, 28.6, s * 2.75, h / 2 + .35, 0, Math.atan(h / (z0 - z1)));
  torii(x, z + 51, 1.15); torii(x, z + 17.5, .9);
  ribbonFlat(x, z + 7, 3, 22, h + .06, 0xb8b2a4);
  // 本殿
  const y = h, sz = z - 9, b = B(x, sz, 0, y), wood = 0x7a4a34;
  b.box(0x9a948a, 11, .8, 9, 0, .4, 0).box(0xe9dcc0, 7, 3, 5, 0, 2.3, -.5);
  for (const a of [-3.6, -1.3, 1.3, 3.6]) for (const c2 of [-3, 2, 3.4]) b.box(0xb5452f, .28, 3.1, .28, a, 2.3, c2);
  b.box(wood, 2.4, 2.4, .1, 0, 2.05, 2.05).box(0x4f3728, .08, 2.4, .14, 0, 2.05, 2.08);
  b.roof(0x4f6a5c, 12, 11, 3.4, 6.5, 0, 3.8, .3).box(0x3d5247, 11.9, .22, 10.9, 0, 3.78, .3).box(0x3d5247, 7, .4, .6, 0, 7.15, .3);
  for (const s of [-1, 1]) for (const r of [-.5, .5]) b.box(0xc7a04a, .14, 1.8, .14, s * 3.1, 7.8, .3, r);
  b.box(0x6b4a32, 1.9, .8, .9, 0, 1.2, 3.5).cyl(0xd8b04a, .22, .22, .34, 8, 0, 3.4, 3.9).cyl(0xe8dcc0, .06, .06, 1.7, 5, 0, 2.4, 3.9);
  b.cyl(0xe4d3a0, .16, .16, 5, 6, 0, 3.55, 4.05, 0, 0, Math.PI / 2);                        // しめ縄
  for (const a of [-1.5, -.5, .5, 1.5]) b.box(0xffffff, .22, .55, .03, a, 3.1, 4.1);
  addBox(x, sz, 11, 9, 7);
  W(x, sz, 0, y).box(0xfbf3dc, 1.6, 1.6, .08, -2.45, 2.4, 2.05).box(0xfbf3dc, 1.6, 1.6, .08, 2.45, 2.4, 2.05);
  lights.push({ x, y: y + 2, z: sz + 5, size: 9, color: 0xffa550, pool: 7, py: y });
  // 灯ろう
  for (const [lx, lz] of [[-3.8, 9], [3.8, 9], [-3.8, 1], [3.8, 1], [-4.6, 49], [4.6, 49]]) {
    const X = x + lx, Z = z + lz, Y = heightAt(X, Z), l = B(X, Z), st = 0x9d988c;
    l.box(st, .8, .25, .8, 0, .12, 0).cyl(st, .17, .22, 1.1, 6, 0, .75, 0).box(st, .7, .15, .7, 0, 1.35, 0).cyl(st, .05, .62, .4, 4, 0, 2, 0, 0, Math.PI / 4);
    W(X, Z).box(0xfbeecb, .42, .42, .42, 0, 1.62, 0); addCircle(X, Z, .4);
    lights.push({ x: X, y: Y + 1.6, z: Z, size: 3.4, color: 0xffa550, pool: 3, py: Y });
  }
  // 御神木
  const t = B(x + 13, z - 6);
  t.cyl(0x6e5238, 1, 1.5, 9, 9, 0, 4.5, 0).cyl(0xe4d3a0, 1.42, 1.45, .35, 9, 0, 1.9, 0);
  for (let i = 0; i < 5; i++) t.box(0xffffff, .3, .6, .04, Math.sin(i * 1.26) * 1.5, 1.5, Math.cos(i * 1.26) * 1.5, 0, i * 1.26);
  for (const [a, e, c3, r] of [[0, 11, 0, 4.4], [2.8, 9.4, 1, 3], [-2.8, 9.6, -1, 3.1], [0, 9, 3, 2.8], [.5, 9.4, -3, 2.9]]) t.ball(0x41803f, r, a, e, c3, 1);
  addCircle(x + 13, z - 6, 1.5);
}
function ribbonFlat(x, z, w, d, y, color) { B(x, z, 0, 0).box(color, w, .1, d, 0, y - .02, 0); }

/* ---------- 小物 ---------- */
function props() {
  // かかし
  const k = B(51, 129, .3, 0);
  k.box(0x8a6a48, .1, 2, .1, 0, 1, 0).box(0x8a6a48, 1.7, .09, .09, 0, 1.4, 0).box(0x4f6fa5, .75, .75, .3, 0, 1.2, 0).box(0x4f6fa5, 1.3, .24, .22, 0, 1.42, 0).ball(0xf0e2c0, .24, 0, 1.88, 0, 1).cyl(0xd9bd70, .04, .5, .3, 9, 0, 2.12, 0);
  addCircle(51, 129, .3);
  // お地蔵さん
  const jz = B(-205, 63, Math.PI / 2), st = 0xa8a49a;
  for (let i = 0; i < 3; i++) jz.box(0x8d887c, .75, .3, .65, -1.1 + i * 1.1, .15, 0).cyl(st, .2, .32, .8, 8, -1.1 + i * 1.1, .7, 0).ball(st, .24, -1.1 + i * 1.1, 1.28, 0, 1).cyl(0xc8362c, .3, .36, .24, 8, -1.1 + i * 1.1, .98, .02);
  jz.box(0x6d5038, .14, 2.3, .14, -1.9, 1.1, -.5).box(0x6d5038, .14, 2.3, .14, 1.9, 1.1, -.5).box(0x6d5038, 4.6, .14, 2, 0, 2.3, 0, .2);
  addBox(-205, 63, 1, 3.6, 2.4);
  // ひみつ基地
  const hb = B(-176, -158, .6), pl = [0x9c7b55, 0x8a6a48, 0xb08c60];
  for (let i = 0; i < 7; i++) hb.box(pl[i % 3], .45, 2 + (i % 2) * .2, .1, -1.5 + i * .5, 1, -1.3).box(pl[(i + 1) % 3], .1, 1.9, .38, -1.7, .95, -1.2 + i * .4);
  hb.box(0x4d7fa8, 4, .08, 3.4, .1, 2.15, 0, .08, 0, .06).box(0x9c7b55, .14, 2.1, .14, 1.7, 1, 1.4).box(0xb08c60, 1, .5, .7, .6, .25, -.6).box(0xf2b63c, .4, .06, .3, .5, .54, -.6).box(0xd0523e, .8, .5, .04, 2.1, 2.7, 1.4).box(0x9c7b55, .06, 1.2, .06, 1.7, 2.5, 1.4);
  addCircle(-177, -159.3, .9); addCircle(-175.2, -159.8, .8);
  // 軽トラ
  const tr = B(78, -17.5, .12);
  tr.box(0xf2f2ec, 1.5, 1.2, 1.3, 0, 1.2, 1.1).box(0x5b7788, 1.36, .5, .06, 0, 1.5, 1.77).box(0xe6e6e0, 1.55, .12, 2.2, 0, .78, -.6).box(0xf2f2ec, .06, .4, 2.2, -.76, 1, -.6).box(0xf2f2ec, .06, .4, 2.2, .76, 1, -.6).box(0xf2f2ec, 1.5, .4, .06, 0, 1, -1.7);
  for (const s of [-.65, .65]) for (const zz of [1.1, -1.1]) tr.cyl(0x2b2b2b, .3, .3, .2, 10, s, .3, zz, 0, 0, Math.PI / 2);
  addBox(78, -17.5, 1.8, 3.8, 1.8);
  // 畑（キャベツとトマト）
  const cab = [], tom = [];
  for (const [fx, fz] of [[-90, -66], [52, -70], [-14, 8]]) {
    for (let r = 0; r < 5; r++) {
      B(fx, fz, 0).box(0x8a6a48, 11, .24, 1, 0, .1, r * 1.8 - 3.6);
      for (let i = 0; i < 10; i++) (r % 2 ? tom : cab).push({ x: fx - 5 + i * 1.1, z: fz + r * 1.8 - 3.6, y: .2, ry: rnd(6), s: rnd(.8, 1.1) });
    }
  }
  instanced(new Geo().ball(0x9ccf78, .3, 0, .2, 0).ball(0x6fae58, .38, 0, .08, 0).build(), solid, cab, { shadow: false });
  instanced(new Geo().cyl(0x9c7b55, .03, .03, 1.5, 4, 0, .7, 0).ball(0x4f8f3f, .34, 0, .6, 0).ball(0x4f8f3f, .26, .1, 1.1, 0).ball(0xd8402f, .1, .3, .7, .1).ball(0xd8402f, .1, -.2, .95, .22).ball(0xd8402f, .09, .1, .5, .33).build(), solid, tom);
}

function sunflowers() {
  const g = new Geo().cyl(0x5a9440, .035, .05, 1.65, 3, 0, .82, 0);
  const flat = (c, w, h, ...a) => g.add(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), c, ...a);
  flat(0x5a9440, .55, .24, .25, .7, 0, 0, 0, .4); flat(0x5a9440, .55, .24, -.25, 1, 0, 0, 0, -.4);
  g.cyl(0xf7c22e, .36, .3, .05, 7, 0, 1.72, .08, 1.15).cyl(0x6b4423, .17, .17, .07, 6, 0, 1.73, .11, 1.15);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; flat(0xffd84a, .15, .24, Math.sin(a) * .38, 1.72 + Math.cos(a) * .36 * .91, .09 - Math.cos(a) * .36 * .4 + .02, 1.15, a, 0); }
  const it = [];
  for (let x = 92; x < 141; x += 1.15) for (let z = -78; z < -34; z += 1.35) {
    const path = Math.abs(x - (104 + 8 * Math.sin((z + 34) * .14) + (-(z + 34)) * .3)) < 1.3 && z > -61, hole = Math.hypot(x - 115.5, z + 62) < 3;
    if (!path && !hole && rnd() < .86) it.push({ x: x + rnd(-.3, .3), z: z + rnd(-.3, .3), ry: rnd(-.35, .35) + .2, s: rnd(.85, 1.2) });
  }
  instanced(g.build(), swayMat(), it, { cell: 30, tint: .08, far: 230 });
  B(115.5, -62).box(0xa9804f, 1.6, .1, .5, 0, .45, -1).box(0x7a5c40, .1, .45, .4, -.6, .22, -1).box(0x7a5c40, .1, .45, .4, .6, .22, -1);
}

function poles() {
  const it = [], p = [], add = pts => {
    pts.forEach(([x, z, ry], i) => {
      it.push({ x, z, ry }); addCircle(x, z, .25);
      if (!i) return;
      const [a, b] = pts[i - 1];
      for (const o of [-.8, 0, .8]) for (let k = 0; k < 8; k++) for (const t of [k / 8, (k + 1) / 8]) {
        const ox = Math.cos(ry) * o, oz = -Math.sin(ry) * o;
        p.push(a + (x - a) * t + ox, 7.55 - 1.1 * 4 * t * (1 - t) + (heightAt(a, b) * (1 - t) + heightAt(x, z) * t), b + (z - b) * t + oz);
      }
    });
  };
  const main = []; for (let x = -245; x <= 245; x += 35) main.push([x, -14, Math.PI / 2]);
  const south = []; for (let z = 66; z <= 192; z += 31) south.push([2.6, z, 0]);
  add(main); add([[-3, -14, 0], [-3, 20, 0], [2.6, 66, 0]]); add(south); add([[-3, -14, 0], [-3, -56, 0], [-3, -100, 0], [-5, -134, 0]]);
  instanced(new Geo().cyl(0x8f8a80, .13, .19, 8.4, 7, 0, 4.2, 0).box(0x6b6660, 1.9, .12, .12, 0, 7.4, 0).cyl(0x9aa0a0, .24, .24, .7, 8, .4, 6.5, 0).cyl(0xe8e8e0, .05, .05, .16, 5, -.8, 7.52, 0).cyl(0xe8e8e0, .05, .05, .16, 5, .8, 7.52, 0).box(0xe8c83a, .34, .5, .34, 0, 1.3, 0).build(), solid, it);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x3a3f45 })));
  it.forEach(({ x, z }, i) => {     // 1本おきに街灯
    if (i % 2) return; const y = heightAt(x, z), s = z === -14 ? 1 : 0;
    B(x, z).box(0x6b6660, .08, .08, 1.2, 0, 5.1, s ? .6 : 0); G(x, z).cyl(0xfff2cc, .1, .28, .2, 8, 0, 5, s ? 1.2 : .5);
    lights.push({ x, y: y + 4.9, z: z + (s ? 1.2 : .5), size: 4.5, color: 0xffe0a0, pool: 7, py: y });
  });
}

/* ---------- 木と草 ---------- */
const keepOut = [];
function free(x, z, r = 0) {
  if (nearRoad(x, z, 2 + r) || Math.abs(z - riverZ(x)) < 9) return false;
  if (paddies.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 1.5 && Math.abs(z - b) < d / 2 + 1.5)) return false;
  if (x > 86 && x < 144 && z > -84 && z < -30) return false;
  if (Math.hypot(x, z + 190) < 21 || (Math.abs(x) < 6 && z < -130 && z > -175)) return false;
  return !keepOut.some(([a, b, q]) => Math.hypot(x - a, z - b) < q + r);
}
function nature() {
  const cedar = [], broad = [], bush = [], tuft = [], rock = [];
  for (let i = 0; i < 9000 && cedar.length < 1500; i++) {
    const x = rnd(-335, 335), z = rnd(-335, 335), d = edgeDist(x, z);
    if (d < 206 || d > 335 || !free(x, z)) continue;
    if (Math.abs(z - 15) < 45 && Math.abs(x) > 246) continue;                       // 谷の出口は開けておく
    const o = { x, z, y: heightAt(x, z) - .4, ry: rnd(6.28), s: rnd(.8, 1.45) };
    (noise(x * 1.7, z * 1.7) > -.15 ? cedar : broad).push(o); if (d < 252) addCircle(x, z, .4 * o.s);
  }
  for (let i = 0; i < 900 && broad.length < 760; i++) {                              // 神社の森と里の木
    const near = i < 420, a = rnd(6.28), r = rnd(23, 52), x = near ? Math.cos(a) * r : rnd(-200, 200), z = near ? -190 + Math.sin(a) * r : rnd(-190, 200);
    if (!free(x, z, 3) || (!near && rnd() < .55 && z > -90)) continue;
    const o = { x, z, y: heightAt(x, z) - .3, ry: rnd(6.28), s: rnd(.75, 1.25) };
    (near && i % 2 ? cedar : broad).push(o); addCircle(x, z, .4 * o.s);
  }
  instanced(new Geo().cyl(0x6e5238, .2, .32, 2.6, 5, 0, 1.3, 0).cyl(0x3f7046, .5, 2.1, 3.6, 6, 0, 3.7, 0).cyl(0x477c4c, .3, 1.65, 3.2, 6, 0, 5.8, 0).cyl(0x528a54, .01, 1.15, 3, 6, 0, 7.9, 0).build(), solid, cedar, { tint: .15 });
  instanced(new Geo().cyl(0x7a5c40, .2, .34, 2.8, 5, 0, 1.4, 0).ball(0x5d9a48, 2, 0, 4, 0).ball(0x6cab52, 1.5, 1.2, 3.5, .6).ball(0x568f45, 1.45, -1.1, 3.6, -.5).ball(0x74b35a, 1.3, .1, 5.2, .1).build(), solid, broad, { tint: .15 });
  for (let i = 0; i < 30000; i++) {
    const x = rnd(-235, 235), z = rnd(-235, 235), bank = i % 5 === 0, zz = bank ? riverZ(x) + (rnd() < .5 ? -1 : 1) * rnd(6.4, 8.6) : z;
    if (Math.abs(x) < 9 && bank || bank && (Math.abs(x + 120) < 4 || Math.abs(x - 140) < 4)) continue;
    if (!bank && (!free(x, zz, -1.3) || edgeDist(x, zz) > 240)) continue;
    if (i % 137 === 0) bush.push({ x, z: zz, ry: rnd(6), s: rnd(.6, 1.2) }); else tuft.push({ x, z: zz, ry: rnd(6), s: rnd(.6, 1.3) });
  }
  for (let i = 0; i < 260; i++) { const x = rnd(-240, 240), z = riverZ(x) + (rnd() < .5 ? -1 : 1) * rnd(2.5, 6); rock.push({ x, z, ry: rnd(6), s: rnd(.25, .8) }); }
  instanced(blades([0x8cc85a, 0xa2d46c, 0x7ab84e], 5, .42, .3), swayMat(), tuft, { cell: 50, shadow: false, tint: .12, far: 95 });
  instanced(new Geo().ball(0x5d9a48, .8, 0, .4, 0).ball(0x6cab52, .55, .6, .3, .2).ball(0xf0a0b8, .12, .3, 1, .5).ball(0x8a9ae0, .16, -.3, 1, .5).ball(0x8a9ae0, .16, .5, .7, .6).build(), solid, bush);
  const fl = tuft.filter((_, i) => i % 9 === 0).map(o => ({ ...o, x: o.x + .5 }));
  instanced(new Geo().cyl(0x6aa544, .02, .02, .4, 3, 0, .2, 0).ball(0xfff6e0, .09, 0, .42, 0).ball(0xf4a6b8, .08, .22, .3, .1).cyl(0x6aa544, .02, .02, .3, 3, .22, .15, .1).build(), swayMat(), fl, { cell: 50, shadow: false, far: 70 });
  instanced(new Geo().ball(0xa8a49a, 1, 0, .1, 0).build(), solid, rock, { tint: .12, shadow: false });
}

/* ---------- 遠くの山と入道雲 ---------- */
export const farMat = new THREE.MeshBasicMaterial({ color: 0x86a9c4, fog: false });
export const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .45, fog: false });
export let sky;
function distant() {
  sky = new THREE.Group();
  const g = new Geo();
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, h = rnd(80, 150); g.cyl(0xffffff, 4, rnd(110, 160), h, 6, Math.cos(a) * 640, h / 2 - 25, Math.sin(a) * 640, 0, rnd(3)); }
  sky.add(new THREE.Mesh(g.build(), farMat));
  const c = new Geo();
  for (const [a, s] of [[-.5, 1.25], [.55, .9], [1.7, 1.1], [2.9, .8], [4.0, 1.2], [5.1, .85]]) for (let k = 0; k < 13; k++) {
    const t = k / 13, w = (1 - t * .75) * 95 * s; c.ball(0xffffff, (24 + rnd(20)) * s * (1.1 - t * .4), Math.cos(a) * 760 + rnd(-w, w) * Math.sin(a), 95 + t * 170 * s, Math.sin(a) * 760 - rnd(-w, w) * Math.cos(a), 1);
  }
  sky.add(new THREE.Mesh(c.build(), cloudMat));
  scene.add(sky);
}

/* ---------- 赤とんぼ：主人公のまわりを飛ぶ ---------- */
let flyers; const FN = 16, fm = new THREE.Object3D();
function dragonflies() {
  const g = new Geo().box(0xd8452e, .04, .04, .34, 0, 0, -.1).ball(0x8a2a20, .05, 0, 0, .1);
  for (const [s, z] of [[-1, .04], [1, .04], [-1, -.05], [1, -.05]]) g.add(new THREE.PlaneGeometry(.3, .07).rotateX(-Math.PI / 2), 0xe8f4ff, s * .17, .03, z);
  flyers = new THREE.InstancedMesh(g.build(), grassy, FN); flyers.frustumCulled = false; scene.add(flyers);
}
function moveDragonflies(t, p, on) {
  flyers.visible = on; if (!on) return;
  for (let i = 0; i < FN; i++) {
    // 村に固定した位置を、主人公の近くへくり返し並べる
    const W = 44, ax = i * 17.3 + Math.sin(t * .31 + i) * 5 + Math.sin(t * 1.3 + i * 2) * .8, az = i * 29.1 + Math.cos(t * .27 + i * 1.7) * 5;
    const x = p.x + ((ax - p.x) % W + W * 1.5) % W - W / 2, z = p.z + ((az - p.z) % W + W * 1.5) % W - W / 2;
    fm.position.set(x, Math.max(heightAt(x, z), -.7) + 1.7 + Math.sin(t * .9 + i * 3) * .5 + i % 3 * .4, z);
    fm.rotation.set(0, Math.sin(t * .31 + i) * 2 + i, Math.sin(t * 40 + i) * .25); fm.updateMatrix(); flyers.setMatrixAt(i, fm.matrix);
  }
  flyers.instanceMatrix.needsUpdate = true;
}

export function buildWorld(s) {
  scene = s;
  buildFields();
  bridge(0, 4.4, true); bridge(-120, 3.2); bridge(140, 3.2);
  const hs = [[-92, -30, 0, 0], [-34, -30, 0, 2], [45, -30, 0, 1], [70, -31, 0, 3], [-66, -76, 0, 2], [-30, -76, 0, 0], [28, -76, 0, 0], [66, -88, 0, 2], [58, 14, 2, 1], [-55, 9, 2, 3], [100, 16, 2, 2]];
  for (const h of hs) { house(...h); keepOut.push([h[0], h[1], 11]); }
  dagashi(13, -23); vending(21.5, -20.5, 0); busStop(-58, -15); keepOut.push([13, -23, 9], [22, -20, 4], [-58, -15, 6]);
  vending(-200, -16, 0, [0x3f8f6a]); keepOut.push([-200, -14, 5], [-205, 63, 7], [-176, -158, 6], [78, -17, 4], [-90, -66, 8], [52, -70, 8], [-14, 8, 8], [51, 129, 3]);
  shrine(); props(); sunflowers(); poles(); nature(); distant(); dragonflies();
  const mats = { solid, window: windowMat, sign: signMat };
  for (const { kind, geo } of chunks.values()) { const m = new THREE.Mesh(geo.build(), mats[kind]); m.castShadow = m.receiveShadow = true; scene.add(m); }
  chunks.clear();
}
export function updateWorld(t, cam, p, day) {
  moveDragonflies(t, p, day);
  sway.value = t;
  for (const { mesh, far } of culled) {
    const s = mesh.boundingSphere, c = s.center;
    mesh.visible = Math.hypot(c.x - cam.position.x, c.z - cam.position.z) - s.radius < far * quality.far;
  }
  sky.position.set(cam.position.x, 0, cam.position.z);
}
