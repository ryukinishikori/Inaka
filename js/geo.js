// 小さな部品（箱・円柱など）を色つきで1つの形にまとめる道具
import * as THREE from './three.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const V = new THREE.Vector3(), C = new THREE.Color();

export class Geo {
  constructor() { this.p = []; this.c = []; this.base = new THREE.Matrix4(); }
  at(x = 0, y = 0, z = 0, ry = 0) { this.base.makeRotationY(ry).setPosition(x, y, z); return this; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const n = g.index ? g.toNonIndexed() : g, a = n.attributes.position;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S).premultiply(this.base);
    C.set(color);
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i).applyMatrix4(M);
      this.p.push(V.x, V.y, V.z); this.c.push(C.r, C.g, C.b);
    }
    return this;
  }
  box(color, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz); }
  cyl(color, r1, r2, h, n, x, y, z, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), color, x, y, z, rx, ry, rz); }
  ball(color, r, x, y, z, detail = 0) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z); }
  // 四角い底から棟へ立ち上がる屋根。ridge=棟の長さ
  roof(color, w, d, h, ridge, x, y, z) {
    const a = [-w / 2, 0, d / 2], b = [w / 2, 0, d / 2], c = [w / 2, 0, -d / 2], e = [-w / 2, 0, -d / 2], l = [-ridge / 2, h, 0], r = [ridge / 2, h, 0];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, r, a, r, l, c, e, l, c, l, r, b, c, r, e, a, l, a, c, b, a, e, c].flat(), 3));
    return this.add(g, color, x, y, z);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return g;
  }
}
