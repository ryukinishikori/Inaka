// 電車・踏切・道をゆく車・ぼくの車
import * as THREE from './three.js';
import { model } from './assets.js';
import { heightAt, railY, railZ, RAIL, PLACE } from './terrain.js';
import { ROADS } from './map.js';
import { walking } from './crowd.js';
import { addBox, surfaceAt } from './physics.js';
import { player, DRIVE, SEAT, warpTo, cam } from './player.js';
import { props, CAR } from './world.js';
import { time } from './daynight.js';
import { arena } from './foes.js';
import { ROOMS } from './rooms.js';
import { sfx } from './audio.js';
import { life, saveLife } from './store.js';
const rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  COL = Object.keys(CAR),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let scene, eye;
export const cars = [],
  train = { x: -900, dir: 1, v: 0, st: 'away', t: 12, cars: [], open: false },
  crossing = { closed: false, k: 0, t: 0 };
const CX = -6.6,
  STX = PLACE.station.x,
  LEN = 54.6;

/* ---------- 電車と踏切 ---------- */
function buildTrain() {
  for (const [n, o] of [
    ['train', 18.3],
    ['trainm', 0],
    ['train', -18.3]
  ]) {
    const g = model(n, scene);
    g.visible = false;
    train.cars.push({ g, o, back: o < 0 });
  }
  crossing.g = props.gates.map(({ x, z, s, y }) => {
    const b = model('gatebar', scene),
      l = [0, 1].map(i => {
        const m = new THREE.Mesh(
          new THREE.CircleGeometry(0.13, 12),
          new THREE.MeshBasicMaterial({ color: 0xff2010, fog: false, side: THREE.DoubleSide })
        );
        m.position.set(x + (i ? 0.33 : -0.33), y + 2.28, z + s * 0.2);
        m.visible = false;
        scene.add(m);
        return m;
      });
    b.position.set(x, y + 0.95, z);
    b.rotation.order = 'YXZ';
    b.rotation.y = s > 0 ? 0 : Math.PI;
    const o = addBox(CX, z, 8, 0.3, 1.1, 999, 99);
    return { b, l, o };
  });
}
const headX = () => train.x + (train.dir * LEN) / 2;
function updateTrain(dt, now) {
  const T = train;
  T.t -= dt;
  if (T.st === 'away') {
    if (T.t < 0) {
      T.dir = T.next || -T.dir;
      T.next = 0;
      T.x = -T.dir * 430;
      T.v = 21;
      T.st = 'come';
    }
  } else if (T.st === 'come') {
    const d = (STX - T.x) * T.dir,
      vs = Math.sqrt(Math.max(0, 2 * 1.9 * (d - 0.05)));
    T.v = Math.min(21, Math.max(vs, d > 0.2 ? 0.5 : 0));
    T.x += T.v * T.dir * dt;
    if (d < 0.25) {
      T.v = 0;
      T.st = 'stop';
      T.t = 13;
      T.open = true;
      if (near(STX, 60)) sfx('doorbell');
    }
  } else if (T.st === 'stop') {
    if (T.t < 1.6 && T.open) {
      T.open = false;
      if (near(STX, 60)) sfx('hassha');
    }
    if (T.t < 0) T.st = 'go';
  } else if (T.st === 'go') {
    T.v = Math.min(21, T.v + dt * 2.1);
    T.x += T.v * T.dir * dt;
    if (T.x * T.dir > 430) {
      T.st = 'away';
      T.t = rr(22, 48);
    }
  }
  const on = T.st !== 'away';
  for (const c of T.cars) {
    const x = T.x + c.o * T.dir;
    c.g.visible = on && Math.abs(x) < 400;
    if (!c.g.visible) continue;
    c.g.position.set(x, railY(x) + 0.1 + Math.sin(x * 0.9) * 0.008 * Math.min(1, T.v), railZ(x));
    c.g.rotation.y = RAIL.ry + (((T.dir > 0 ? 1 : -1) * Math.PI) / 2) * (c.back ? -1 : 1);
  }
  // 踏切
  const h = headX(),
    tail = T.x - (T.dir * LEN) / 2,
    close =
      (on &&
        (h - CX) * T.dir > -(T.st === 'stop' ? 0 : 130) &&
        (tail - CX) * T.dir < 3 &&
        !(T.st === 'stop' && (CX - T.x) * T.dir > 0)) ||
      (T.st === 'stop' && T.t < 4 && (CX - T.x) * T.dir > 0);
  if (close !== crossing.closed) {
    crossing.closed = close;
    crossing.t = 0;
  }
  crossing.t += dt;
  if (close && Math.floor(now * 1.7) !== crossing.b) {
    crossing.b = Math.floor(now * 1.7);
    if (Math.hypot(player.pos.x - CX, player.pos.z - railZ(CX)) < 75)
      sfx('kan', 1 - Math.hypot(player.pos.x - CX, player.pos.z - railZ(CX)) / 78);
  }
  crossing.k = clamp(crossing.k + (close && crossing.t > 2 ? dt : -dt) * 0.5, 0, 1);
  for (const g of crossing.g) {
    g.b.rotation.z = (1 - crossing.k) * 1.42;
    g.o.minY = crossing.k > 0.75 ? -99 : 999;
    g.l.forEach((m, i) => {
      m.visible = close && Math.floor(now * 1.7) % 2 === i;
    });
  }
  // ぼくが線路にいたら、はねとばされる（けがは、かすり傷）
  const p = player.pos;
  if (
    on &&
    T.v > 2 &&
    p.x < 900 &&
    Math.abs(p.x - T.x) < LEN / 2 + 1 &&
    Math.abs(p.z - railZ(p.x)) < 1.9 &&
    p.y < railY(p.x) + 2.6 &&
    !player.hide
  )
    T.onHit?.(p.z > railZ(p.x) ? 1 : -1, T.v);
}
const near = (x, r) => Math.hypot(player.pos.x - x, player.pos.z - railZ(x)) < r;
export const canBoard = p =>
  train.st === 'stop' &&
  train.open &&
  Math.abs(p.x - train.x) < LEN / 2 &&
  Math.abs(p.z - railZ(p.x)) < 4.2 &&
  p.y > railY(p.x) + 0.6;

/* ---------- 道をゆく車 ---------- */
let beamG, beamM;
export function makeCar(kind, color) {
  const g = model(kind, scene);
  let body;
  g.children.forEach(m => {
    if (m.material.envMap && m.material.reflectivity < 0.3) {
      body = m.material = m.material.clone();
    }
  });
  g.userData.body = body;
  if (color && body) body.color.setRGB(...CAR[color]);
  const b = new THREE.Mesh(beamG, beamM);
  b.position.set(0, 0.1, 8);
  g.add(b);
  g.userData.beam = b;
  return g;
}
// 道を ゆく 車には、運転する 人を のせる
function town(kind, color) {
  const g = makeCar(kind, color),
    d = model('driver', g),
    [x, y, z] = SEAT[kind];
  d.position.set(x, y, z);
  d.scale.setScalar(kind === 'sedan' ? 0.84 : 0.95);
  d.traverse(o => (o.castShadow = false));
  return g;
}
// 道をつないだ路線。左がわを走る
const id = n => ROADS.findIndex(r => r.name === n),
  L = n => ROADS[typeof n === 'number' ? n : id(n)].line,
  rev = a => [...a].reverse();
function routes() {
  const w = L('県道（西）').filter(p => p[0] > -330),
    e = L('県道（東）'),
    s = L('駅前通り'),
    pass = L('峠道'),
    red = [L('赤橋通り'), L('赤橋通り（東）')].flat(),
    A = [...w, ...e, ...rev(pass)],
    B = [...w, ...s],
    C = [...rev(s), ...e, ...red],
    D = [...rev(red), ...rev(e), ...rev(w)];
  return [A, rev(A), B, rev(B), C, rev(C), D].map(p => {
    const q = [[...p[0], 0]];
    for (let i = 1; i < p.length; i++) {
      const a = q[q.length - 1],
        d = Math.hypot(p[i][0] - a[0], p[i][1] - a[1]);
      if (d > 0.6) q.push([p[i][0], p[i][1], a[2] + d]);
    }
    return q;
  });
}
let R = [];
const on = (r, d) => {
  let i = r.hint || 1;
  while (i < r.length - 1 && r[i][2] < d) i++;
  while (i > 1 && r[i - 1][2] > d) i--;
  r.hint = i;
  const a = r[i - 1],
    b = r[i],
    k = (d - a[2]) / (b[2] - a[2] || 1);
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[0] - a[0], b[1] - a[1])];
};
function buildCars() {
  R = routes();
  for (const [kind, color, r, d, v, len] of [
    ['bus', null, 2, 120, 9, 8],
    ['sedan', 'silver', 0, 60, 12, 4.2],
    ['keicar', 'pink', 3, 90, 10.5, 3.4],
    ['keitora', 'white', 4, 30, 9, 3.4],
    ['van', 'green', 1, 200, 11, 4.4],
    ['delivery', 'white', 6, 160, 10, 6]
  ]) {
    const c = { kind, g: town(kind, color), r, d, v, max: v, len, stop: 0, wait: 0, done: false, x: 0, z: 0, a: 0 };
    c.a = undefined;
    cars.push(c);
  }
}
// 町が 大きくなると、車が ふえる
export function moreCars(n) {
  const K = [
    ['sedan', 4.2, 12],
    ['van', 4.4, 11],
    ['keicar', 3.4, 10.5],
    ['delivery', 6, 10]
  ];
  for (let i = 0; i < n; i++) {
    const [kind, len, v] = K[(cars.length + i) % 4],
      r = [0, 2, 3, 5, 1, 4][(cars.length + i) % 6],
      c = {
        kind,
        g: town(kind, pick(COL)),
        r,
        d: 40 + ((cars.length * 73) % 260),
        v,
        max: v,
        len,
        stop: 0,
        wait: 0,
        done: false,
        x: 0,
        z: 0
      };
    c.a = undefined;
    cars.push(c);
  }
}
const busStop = props => props.bus;
function updateCars(dt, people, alarm) {
  const pl = player.pos,
    night = time.night;
  beamM.opacity = Math.max(night, time.evening * 0.5) * 0.5;
  for (const c of cars) {
    const g = c.g,
      r = R[c.r],
      end = r[r.length - 1][2];
    if (c.wait > 0) {
      c.wait -= dt;
      g.visible = false;
      if (alarm && arena.on) c.wait = Math.max(c.wait, 1);
      if (c.wait <= 0) {
        c.r = c.kind === 'bus' ? (c.r === 2 ? 3 : 2) : (Math.random() * R.length) | 0;
        c.d = 0;
        c.done = false;
        c.a = undefined;
        if (c.kind !== 'bus' && c.kind !== 'delivery') c.g.userData.body?.color.setRGB(...CAR[pick(COL)]);
      }
      continue;
    }
    if (arena.on && Math.hypot(c.x - arena.x, c.z - arena.z) < 95) {
      c.wait = rr(4, 12);
      g.visible = false;
      continue;
    }
    let gap = 1e9;
    const hx = Math.sin(c.a || 0),
      hz = Math.cos(c.a || 0),
      look = (x, z, w) => {
        const dx = x - c.x,
          dz = z - c.z,
          f = dx * hx + dz * hz - c.len / 2;
        if (f > -c.len * 0.4 && f < 40 && Math.abs(dx * hz - dz * hx) < w) gap = Math.min(gap, f);
      };
    if (pl.x < 900) look(pl.x, pl.z, player.car ? 2 : 1.4);
    for (const n of people) look(n.pos.x, n.pos.z, 1.3);
    for (const q of walking()) look(q.x, q.z, 3.4); // 横断歩道を 人が わたって いる
    for (const o of cars)
      if (o !== c && !(o.wait > 0) && Math.cos(wrap((o.a || 0) - (c.a || 0))) > 0.2)
        look(o.x - Math.sin(o.a || 0) * o.len * 0.5, o.z - Math.cos(o.a || 0) * o.len * 0.5, 1.6);
    if (crossing.closed && Math.abs(c.x - CX) < 9) {
      const s = railZ(c.x),
        f = (s - c.z) * Math.sign(hz) - 5.4 - c.len / 2;
      if (f > -1.5) gap = Math.min(gap, f + 3);
    }
    if (c.kind === 'bus' && !c.done) {
      const f = (props.bus[1] - c.z) * Math.sign(hz);
      if (Math.abs(c.x - props.bus[0]) < 14 && f > -2 && c.r === 3) {
        gap = Math.min(gap, f + 3.2);
        if (f < 1 && c.v < 0.5) {
          c.stop += dt;
          if (c.stop > 7) {
            c.done = true;
            c.stop = 0;
          }
        }
      }
    }
    const [ax, az] = on(r, Math.min(end, c.d + 5 + c.v * 0.5)),
      turn = c.a === undefined ? 0 : Math.abs(wrap(Math.atan2(ax - on(r, c.d)[0], az - on(r, c.d)[1]) - c.a)),
      want = Math.min(alarm ? c.max * 0.6 : c.max, Math.max(0, (gap - 3.2) * 0.9), turn > 0.3 ? 5 : 99);
    c.v += clamp(want - c.v, -9 * dt, 2.4 * dt);
    c.d += c.v * dt;
    if (want < 0.3 && gap < 5 && c.kind !== 'bus') {
      c.honk = (c.honk || 0) + dt;
      if (c.honk > 5) {
        c.honk = -9;
        if (Math.hypot(pl.x - c.x, pl.z - c.z) < 9) sfx('horn');
      }
    }
    if (c.d >= end) {
      c.wait = rr(3, 12) * (night > 0.5 ? 3 : 1);
      continue;
    }
    const [x, z] = on(r, c.d),
      [x1, z1] = on(r, Math.min(end, c.d + 2)),
      [x0, z0] = on(r, Math.max(0, c.d - 2)),
      a = Math.atan2(x1 - x0, z1 - z0);
    c.a = c.a === undefined ? a : c.a + wrap(a - c.a) * (1 - Math.exp(-dt * 6));
    c.x = x + Math.cos(c.a) * 1.75;
    c.z = z - Math.sin(c.a) * 1.75;
    g.visible = Math.hypot(c.x - eye.position.x, c.z - eye.position.z) < 260;
    if (!g.visible) continue;
    const q = c.len * 0.32,
      sx = Math.sin(c.a) * q,
      cz = Math.cos(c.a) * q,
      yf = surfaceAt(c.x + sx, c.z + cz, 90).y,
      yb = surfaceAt(c.x - sx, c.z - cz, 90).y;
    g.position.set(c.x, (yf + yb) / 2 + 0.02, c.z);
    g.rotation.set(-Math.atan2(yf - yb, q * 2), c.a, 0, 'YXZ');
    g.userData.beam.visible = beamM.opacity > 0.02;
    // ぶつかったら押しもどす
    const dx = pl.x - c.x,
      dz = pl.z - c.z,
      f = dx * Math.sin(c.a) + dz * Math.cos(c.a),
      w = dx * Math.cos(c.a) - dz * Math.sin(c.a),
      W = c.kind === 'bus' || c.kind === 'delivery' ? 1.55 : 1.22,
      E = player.car ? 1 : 0;
    if (
      Math.abs(f) < c.len / 2 + 0.35 + E &&
      Math.abs(w) < W + E &&
      !player.lock &&
      Math.abs(pl.y - g.position.y) < 1.4
    ) {
      const k = Math.sign(w || 1) * (W + E + 0.02) - w;
      pl.x += Math.cos(c.a) * k;
      pl.z -= Math.sin(c.a) * k;
      if (player.car) {
        player.car.v *= 0.5;
        c.v *= 0.3;
      } else if (c.v > 5) cars.onHit?.(c, Math.sign(w || 1));
    }
  }
}
export const nearestCar = () => {
  let b = 1e9,
    v = 0;
  const p = player.pos;
  if (player.car)
    return [0, 0.25 + (Math.abs(player.car.v) / player.car.D.top) * 0.8, player.car.kind === 'tractor' ? 1 : 0];
  for (const c of cars)
    if (!(c.wait > 0)) {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < b) {
        b = d;
        v = c.v / c.max;
      }
    }
  if (train.st !== 'away')
    for (const c of train.cars) {
      const d = Math.hypot(c.g.position.x - p.x, c.g.position.z - p.z) * 0.55;
      if (d < b) {
        b = d;
        v = train.v / 10;
      }
    }
  return [b, v, 0];
};

/* ---------- ぼくの車 ---------- */
export const mine = { c: null };
export function putCar(kind, x, z, a, tmp) {
  // 車を置く（1台だけ外に出ている）
  if (mine.c) scene.remove(mine.c.g);
  if (!DRIVE[kind]) {
    mine.c = null;
    return;
  }
  const g = makeCar(kind, { keitora: 'white', keicar: 'cream', van: 'navy', sedan: 'silver', sports: 'red' }[kind]);
  g.userData.beam.visible = false;
  mine.c = { kind, D: DRIVE[kind], g, a, v: 0, x, z };
  const y = surfaceAt(x, z, 90).y;
  g.position.set(x, y + 0.02, z);
  g.rotation.set(0, a, 0, 'YXZ');
  if (!tmp) {
    life.car = kind;
    saveLife();
  }
}
export const atHome = () => {
  if (life.car) putCar(life.car, props.garage.x, props.garage.z, 0);
};
export function ride() {
  const c = mine.c;
  if (!c) return;
  player.car = c;
  player.pos.set(c.g.position.x, c.g.position.y, c.g.position.z);
  c.v = 0;
  player.face = c.a;
  player.hold = '';
  sfx('engine');
}
export function getOff() {
  const c = player.car;
  if (!c) return;
  player.car = null;
  c.v = 0;
  const p = player.pos;
  c.x = p.x;
  c.z = p.z;
  p.x += Math.cos(c.a) * (c.D.w + 0.7);
  p.z -= Math.sin(c.a) * (c.D.w + 0.7);
  p.y = surfaceAt(p.x, p.z, p.y + 1).y;
  player.hold = 'net';
  sfx('door');
}
export const nearMine = p =>
  mine.c && !player.car && Math.hypot(p.x - mine.c.g.position.x, p.z - mine.c.g.position.z) < mine.c.D.len * 0.5 + 1;
export function initTraffic(s, camera) {
  scene = s;
  eye = camera;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    r = x.createRadialGradient(32, 60, 0, 32, 50, 40);
  r.addColorStop(0, '#fff');
  r.addColorStop(1, '#000');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  beamG = new THREE.PlaneGeometry(7, 13).rotateX(-Math.PI / 2).rotateY(Math.PI);
  beamM = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c),
    color: 0xffe8b8,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  buildTrain();
  buildCars();
  atHome();
  if (ROOMS.cars.g)
    [
      ['keitora', 'white'],
      ['keicar', 'cream'],
      ['sports', 'red'],
      ['van', 'navy']
    ].forEach(([k, c], i) => {
      const g = makeCar(k, c),
        p = ROOMS.cars.d.spot['car' + i];
      scene.remove(g);
      g.userData.beam.visible = false;
      g.position.set(p[0], 0.16, p[1]);
      g.rotation.set(0, 0.6 + i * 0.15, 0);
      ROOMS.cars.g.add(g);
      addBox(ROOMS.cars.x + p[0], p[1], DRIVE[k].w * 2, DRIVE[k].len, 1.9, -99, 99, g.rotation.y);
    });
}
export function updateTraffic(dt, now, people, alarm) {
  updateTrain(dt, now);
  updateCars(dt, people, alarm);
  const m = mine.c;
  if (m && m !== player.car) {
    const o = m.g.position,
      p = player.pos,
      dx = p.x - o.x,
      dz = p.z - o.z,
      f = dx * Math.sin(m.a) + dz * Math.cos(m.a),
      w = dx * Math.cos(m.a) - dz * Math.sin(m.a),
      W = m.D.w + 0.32,
      L2 = m.D.len / 2 + 0.3;
    if (Math.abs(f) < L2 && Math.abs(w) < W && !player.lock && Math.abs(p.y - o.y) < 1.5) {
      const k = Math.sign(w || 1) * W - w;
      p.x += Math.cos(m.a) * k;
      p.z -= Math.sin(m.a) * k;
    }
  }
  if (m) m.g.userData.beam.visible = m === player.car && beamM.opacity > 0.02;
}
export { STX, CX };
