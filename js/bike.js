// 自転車：車輪・クランク・ペダル・ハンドルを別々に動かし、乗り手の手足をぴったり合わせる
import * as THREE from './three.js';
import { model } from './assets.js';
const K = 0.8; // 子ども用サイズ
// 部品の位置（前が +z）
const REAR = [0, 0.33, -0.52],
  FRONT = [0, 0.33, 0.56],
  CRANK = [0, 0.29, -0.08],
  HEAD = [0, 0.8, 0.375],
  R = 0.337,
  ARM = 0.16;
export function makeBike(parent) {
  const g = new THREE.Group(),
    add = (n, p, to = g) => {
      const m = model(n);
      m.position.set(...p);
      to.add(m);
      return m;
    };
  g.scale.setScalar(K);
  add('bike_frame', [0, 0, 0]);
  g.userData.rear = add('bike_wheel', REAR);
  const st = (g.userData.steer = new THREE.Group());
  st.position.set(...HEAD);
  st.rotation.order = 'YXZ';
  g.add(st);
  const off = HEAD.map(v => -v);
  add('bike_handle', off, st);
  g.userData.front = add(
    'bike_wheel',
    FRONT.map((v, i) => v - HEAD[i]),
    st
  );
  g.userData.crank = add('bike_crank', CRANK);
  g.userData.ped = [1, -1].map(s => add('bike_pedal', [s * 0.12, 0, 0]));
  g.userData.a = 0;
  g.userData.s = 0;
  poseBike(g, 0, 0);
  return g;
}
export function poseBike(g, dist, steer) {
  // dist=進んだ距離
  const u = g.userData,
    a = (u.a += dist / K / R);
  u.s = steer;
  const c = (u.c = a * 0.42); // こぐ速さは車輪より ゆっくり
  u.rear.rotation.x = u.front.rotation.x = a;
  u.crank.rotation.x = c;
  u.steer.rotation.y = steer;
  u.ped.forEach((p, i) => {
    const q = c + (i ? Math.PI : 0);
    p.position.set((i ? -1 : 1) * 0.125, CRANK[1] - Math.cos(q) * -ARM * 1, CRANK[2] + Math.sin(q) * ARM);
  });
}
const V = THREE.Vector3,
  q = new THREE.Quaternion(),
  v = new V();
export const seatY = 0.895 * K,
  seatZ = -0.265 * K;
// 乗り手の座標（足もとが原点・前が +z）での、ペダルとグリップの位置
export function grips(g) {
  const u = g.userData,
    out = { feet: u.ped.map(p => p.position.clone().multiplyScalar(K)), hands: [] };
  q.setFromAxisAngle(new V(0, 1, 0), u.s);
  for (const s of [1, -1])
    out.hands.push(
      v
        .set(s * 0.258 - HEAD[0], 0.985 - HEAD[1], 0.14 - HEAD[2])
        .applyQuaternion(q)
        .add(new V(...HEAD))
        .multiplyScalar(K)
        .clone()
    );
  return out;
}
