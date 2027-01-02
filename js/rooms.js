// 建物の中。部屋は、はるか東（x=3000〜）に置いてあり、ドアで行き来する
import * as THREE from './three.js';
import { DATA, model, hasModel } from './assets.js';
import { player, warpTo, cam } from './player.js';
import { addBox } from './physics.js';
import { solidRoom } from './solid.js';
import { props } from './world.js';
import { PLACE, POND, heightAt, tabi } from './terrain.js';
import { sfx } from './audio.js';
import { later } from './timer.js';
const { home: HO, super: SU, conbini: CO, hall: HA, school: SC, gym: GY, station: ST, cars: CA, kumi: KU } = PLACE,
  $ = id => document.getElementById(id);
// out: 外のドアの前 [x, z, 出たときの向き, 広さ]
export const ROOMS = {
  home: { name: 'ぼくの実家', out: [HO.x + 1.2, HO.z + 5.6, 0, 1.9], enter: 'ただいま' },
  super: { name: 'スーパーひなた', out: [SU.x + 9, SU.z + 13, 0, 3.4], enter: 'みせに はいる' },
  conbini: { name: 'ヒナタマート', out: [CO.x + 2, CO.z + 6.4, 0, 2.6], enter: 'みせに はいる' },
  hall: { name: '日向町役場', out: [HA.x, HA.z + 9.6, 0, 2.6], enter: '役場に はいる' },
  class: { name: '教室', out: [SC.x, SC.z + 8.3, 0, 2.6], enter: '校舎に はいる' },
  gym: { name: '体育館', out: [GY.x, GY.z + 16.8, 0, 2.8], enter: '体育館に はいる' },
  station: { name: '日向駅 待合室', out: [0, 0, N(), 2], enter: '駅舎に はいる' },
  cars: { name: 'ヒナタモータース', out: [CA.x + 8, CA.z + 9, 0, 3], enter: '車屋に はいる' },
  sento: { name: 'かっぱの湯', out: [POND.x + 2.2, POND.z, 1.57, 0], enter: '' }, // 池の 底の 階段から（js/ike.js）
  kumi: { name: '日向組 事務所', out: [KU.x + 3, KU.z, Math.PI / 2, 1.6], enter: '事務所に はいる' } // js/kumi.js
};
function N() {
  return Math.PI;
}
export const room = { key: null, x: 0 };
const X0 = 3000,
  STEP = 120;
export const inRoom = (k, n) => {
  const r = ROOMS[k],
    s = r.d.spot[n];
  return { x: r.x + s[0], z: s[1] };
};
export function buildRooms(scene) {
  const [sx, sz] = props.platform.L(-11, -4.7);
  ROOMS.station.out = [sx, sz, Math.PI + PLACE_RY(), 1.9];
  const [px, pz] = props.platform.L(-9.5, 1.4);
  ROOMS.station.side = [px, pz, PLACE_RY()];
  Object.keys(ROOMS).forEach(k => addRoom(scene, k));
}
// 部屋を 1つ 用意する（あとから 読む 部屋は、読みおわってから）
export function addRoom(scene, k) {
  const r = ROOMS[k],
    i = Object.keys(ROOMS).indexOf(k);
  if (r.g || !hasModel('room_' + k)) return;
  {
    const d = (r.d = DATA.rooms[k]);
    r.x = X0 + i * STEP;
    r.g = model('room_' + k, scene);
    r.g.position.set(r.x, 0, 0);
    r.g.visible = false;
    const W = d.w,
      D = d.d,
      [dx] = d.door;
    r.in = [r.x + dx, D / 2 - 0.75, Math.PI];
    solidRoom(r.g, r.x, W, D, r.in);
    r.g.traverse(m => {
      if (m.isMesh) {
        m.castShadow = false;
        oneSide(m, r.x, W / 2, D / 2, d.h);
      }
    });
    for (const s of [-1, 1]) {
      addBox(r.x + s * (W / 2 + 0.5), 0, 1, D + 2, 99);
      addBox(r.x, s * (D / 2 + 0.5), W + 2, 1, 99);
    }
  }
}
// 壁ぎわの 面は、内がわだけを残す（外から のぞくカメラの じゃまを しない）
function oneSide(m, X, hw, hd, top) {
  const g = m.geometry,
    I = g.index,
    P = g.attributes.position;
  if (!I) return;
  const v = [0, 1, 2].map(() => new THREE.Vector3()),
    n = new THREE.Vector3(),
    e = new THREE.Vector3(),
    out = [],
    T = 0.42;
  for (let i = 0; i < I.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(P, I.getX(i + k)).applyMatrix4(m.matrixWorld));
    n.copy(v[1]).sub(v[0]).cross(e.copy(v[2]).sub(v[0])).normalize();
    const a = f => v.every(f);
    let bad = false;
    for (const s of [-1, 1]) {
      if (a(q => q.z * s > hd - T) && n.z * s > -0.5) bad = true;
      if (a(q => (q.x - X) * s > hw - T) && n.x * s > -0.5) bad = true;
    }
    // 壁の 内がわの 面・ゆか・天じょうは、部屋の 外へ のばした ところも のこす
    for (const s of [-1, 1]) {
      if (n.z * s < -0.9 && a(q => Math.abs(q.z * s - hd) < 0.08)) bad = false;
      if (n.x * s < -0.9 && a(q => Math.abs((q.x - X) * s - hw) < 0.08)) bad = false;
    }
    if (!bad || a(q => q.y < 0.02) || (n.y < -0.9 && a(q => q.y > top - 0.06)))
      out.push(I.getX(i), I.getX(i + 1), I.getX(i + 2));
  }
  g.setIndex(out);
}
const PLACE_RY = () => -0.14258583497139982;
let busyN = 0; // 画面が 暗く なって いる あいだ 1 いじょう
export const fading = () => busyN > 0;
// wait=読みこみなど。おわるまで 暗い まま 待つ
export function fade(f, dark = true, wait = null) {
  const e = $('fade');
  busyN++;
  e.classList.toggle('dark', dark);
  e.classList.add('on');
  const end = ok => {
    try {
      f(ok);
    } finally {
      later(0.13, () => e.classList.remove('on'));
      later(0.22, () => busyN--);
    }
  };
  later(0.42, () =>
    wait
      ? wait.then(
          () => end(true),
          () => end(false)
        )
      : end(true)
  );
}
export function setRoom(k) {
  if (room.key) ROOMS[room.key].g.visible = false;
  const r = k && ROOMS[k];
  room.key = k;
  tabi.d = (r && (r.far || ROOMS[r.base]?.far)) || null; // 町の外の 場所（js/basho.js）か、その中の 建物
  player.roof = r?.d?.h || 99; // カメラは 天じょうより 下に
  if (r) r.g.visible = true;
}
export function goIn(k, spot) {
  sfx(k === 'home' || k === 'class' || k === 'gym' ? 'door' : 'chime');
  fade(() => {
    const r = ROOMS[k];
    setRoom(k);
    if (spot) {
      const p = inRoom(k, spot);
      warpTo(p.x, p.z, 0, 0);
    } else warpTo(...r.in, 0);
    cam.yaw = spot ? 0.5 : 0;
    cam.pitch = 0.42;
  });
}
export function goOut(side) {
  const r = ROOMS[room.key];
  sfx('door');
  fade(() => {
    setRoom(r.base || null);
    const o = side && r.side ? r.side : r.out;
    warpTo(o[0], o[1], o[2]);
  });
}
export const doorAt = p => {
  const r = ROOMS[room.key];
  if (r && !r.far) return Math.hypot(p.x - r.in[0], p.z - r.in[1]) < 1.15 ? room.key : null;
  for (const k in ROOMS) {
    const o = ROOMS[k].out;
    if (o && ROOMS[k].d && (ROOMS[k].base || null) === room.key && Math.hypot(p.x - o[0], p.z - o[1]) < o[3]) return k;
  }
  return null;
};
export { heightAt };
