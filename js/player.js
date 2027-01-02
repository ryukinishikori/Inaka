// 主人公の男の子とカメラ：歩く・走る・とぶ・よける・たたかう・自転車・車
import { opt } from './options.js';
import * as THREE from './three.js';
import { dyeBoy, dyeNet, footK, bikeK } from './osyare.js';
import { model, MAT, TEX } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt, edgeDist, waterAt, LIMIT, PLACE, FAR, tabi, indoors } from './terrain.js';
import { surfaceAt, standAt, resolve, blocked, roadAim, STEP } from './physics.js';
import { input, moveVector, driveVector } from './input.js';
import { view } from './view.js';
import { props } from './world.js';
import { poseBike, grips, seatY, seatZ } from './bike.js';

export const START = { x: PLACE.home.x + 1, z: PLACE.home.z + 10.5, yaw: 0.5 };
export const player = {
  pos: new THREE.Vector3(START.x, 0, START.z),
  face: 0,
  speed: 0,
  kind: 'grass',
  phase: 0,
  vy: 0,
  air: false,
  fell: 0,
  jumps: 0,
  onStep: null,
  onLand: null,
  onSkid: null,
  pre: 0, // とぶ まえの しゃがみ（残り 秒）
  buf: 0, // つく 少し まえに おした ジャンプ（残り 秒）
  off: 9, // 地面を はなれて からの 秒
  land: 0, // ついた ときの しゃがみ（1→0）
  landK: 0, // その ふかさ
  lead: 1, // 走って とぶ ときに 前へ 出す 足（1=左）
  lock: false,
  stun: 0,
  shake: 0,
  lift: 0,
  tool: null,
  bike: false,
  car: null,
  pose: null,
  swing: 0,
  hold: 'net',
  bones: null,
  camDist: 4.6,
  fight: false,
  dodge: 0,
  inv: 0,
  atk: null,
  fly: null,
  run: 1,
  spring: 1,
  tilt: 0,
  top: 0
};
// talk=話して いる 相手（肩ごしに 顔を うつす）　up=親玉の 顔を 見上げる 角度　upA=その 向き
export const cam = { yaw: START.yaw, pitch: 0.14, look: 0, talk: null, talkT: 0, up: 0, upA: 0 };
export const talkCam = (pos, sec = 3.4) => {
  cam.talk = pos;
  cam.talkT = sec;
};
export const vel = { x: 0, z: 0 };
let body,
  B,
  dist = 4.6,
  tilt = 0;
const target = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k)),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = t => t * t * (3 - 2 * t);

export function buildPlayer(scene) {
  const rig = (player.rig = new Rig('boy')),
    hand = rig.handR,
    net = model('net', hand),
    rod = model('rod', hand);
  rod.visible = false;
  net.rotation.x = 1.2;
  dyeBoy(MAT.p_boy, TEX.p_boy_m);
  dyeNet(net);
  const bat = model('w_bat', hand),
    gun = model('w_gun', hand);
  bat.visible = gun.visible = false;
  body = new THREE.Group();
  body.add(rig.root);
  B = player.bones = { rf: hand, net, rod, bat, gun, body };
  scene.add(body);
}
// 手に もつ 武器を かえる（m が ない ときは いつもの バット）
export function setWep(m) {
  if (B.wep) B.rf.remove(B.wep);
  B.wep = m || null;
  if (!m) return;
  m.visible = false;
  B.rf.add(m);
}
export function warpTo(x, z, face = 0, y) {
  const p = player.pos;
  p.set(x, y ?? surfaceAt(x, z, 90).y, z);
  player.face = face;
  cam.yaw = face + Math.PI;
  cam.pitch = 0.14;
  vel.x = vel.z = player.vy = 0;
  player.air = false;
  player.fly = null;
  player.atk = null;
  player.dodge = 0;
  dist = 0.6;
}
export function goHome() {
  warpTo(START.x, START.z, 0);
  cam.yaw = START.yaw;
}
export function jump() {
  if (player.lock || player.stun > 0 || player.fly) return false;
  if (player.fight) {
    if (player.jumps > 1) return false;
    player.jumps++;
    player.vy = player.jumps > 1 ? 7.2 : 8;
    player.air = true;
    player.fell = Math.max(player.fell, player.pos.y);
    player.flip = player.jumps > 1 ? 1 : 0;
    player.atk = null;
    return true;
  }
  if (player.pre > 0) return false;
  if (player.air && player.off > 0.1) {
    player.buf = 0.15; // つく 少し まえに おしても、ついた とたんに とぶ
    return false;
  }
  player.pre = player.speed > 2.5 ? 0.03 : 0.07; // ひざを まげて から とぶ
  return true;
}
function takeOff() {
  player.vy = (player.kind === 'water' ? 3.6 : 4.9) * player.spring;
  player.air = true;
  player.off = 9;
  player.land = 0;
  player.fell = player.pos.y;
  player.lead = Math.cos(player.rig.phase) > 0 ? -1 : 1; // うしろの 足を 前へ ふり出す
}
export function dodge() {
  if (player.lock || player.stun > 0 || player.dodge > 0 || player.fly) return false;
  const [mx, my] = moveVector(),
    s = Math.sin(cam.yaw),
    c = Math.cos(cam.yaw),
    l = Math.hypot(mx, my);
  let a = player.face + Math.PI;
  if (l > 0.1) a = Math.atan2(mx * c + my * s, -mx * s + my * c);
  player.dodge = 0.44;
  player.inv = Math.max(player.inv, 0.36);
  player.atk = null;
  vel.x = Math.sin(a) * 17;
  vel.z = Math.cos(a) * 17;
  player.dodgeA = a;
  player.back = l <= 0.1;
  if (!player.back) player.face = a;
  return true;
}

/* ---------- 車 ---------- */
export const DRIVE = {
  keitora: { name: '軽トラ', top: 17, acc: 6.5, turn: 2.1, len: 3.4, w: 0.78 },
  keicar: { name: '軽自動車', top: 20, acc: 7.5, turn: 2.2, len: 3.4, w: 0.78 },
  van: { name: 'ワゴン車', top: 22, acc: 7, turn: 1.9, len: 4.4, w: 0.88 },
  sedan: { name: 'セダン', top: 26, acc: 9, turn: 2, len: 4.2, w: 0.86 },
  tractor: { name: 'トラクター', top: 9, acc: 5, turn: 1.8, len: 3, w: 0.9 },
  sports: { name: 'スポーツカー', top: 38, acc: 15, turn: 2.15, len: 4.3, w: 0.93 },
  bus: { name: '路線バス', top: 21, acc: 5.5, turn: 1.5, len: 8, w: 1.2 }
};
// 運転席：[右へ, 座面の 高さ, 前へ]
export const SEAT = {
  keitora: [-0.33, 0.66, 0.78],
  keicar: [-0.33, 0.64, -0.04],
  van: [-0.4, 0.68, 0.36],
  sedan: [-0.37, 0.54, -0.18],
  sports: [-0.38, 0.44, -0.5],
  bus: [-0.62, 0.9, 3.24],
  delivery: [-0.55, 0.94, 1.94]
};
const fv = { x: 0, y: 0, z: 0 };
// sx=左右（左 -1〜右 1） th=前後（前 1〜うしろ -1）
function drive(dt, sx, th) {
  const c = player.car,
    D = c.D,
    p = player.pos,
    off = player.kind !== 'road' && player.kind !== 'stone' ? 0.62 : 1,
    top = D.top * off * (c.boost > 0 ? 1.25 : 1);
  if (c.boost > 0) c.boost -= dt;
  // まがる ときは しぜんに 速さを おとす（→ を おすだけで まがれる）
  const turn = top * (1 - (D.top > 30 ? 0.65 : 0.5) * Math.abs(c.st || 0)),
    want = th > 0 ? Math.min(top, Math.max(10, turn)) : th < 0 ? -5 : 0,
    a = th > 0 ? (c.v < 0 ? 16 : D.acc * (1.15 - (c.v / (top + 0.1)) * 0.8)) : th < 0 ? 17 : 3.4;
  c.v += clamp(want - c.v, -a * dt * (c.v > top ? 2 : 1), a * dt);
  // ハンドル：ちょんと おすと 少しだけ、おし続けると 大きく きれる。はなすと すぐ まっすぐ
  c.st ||= 0;
  if (sx && c.st * sx < 0.3) c.st = 0.3 * sx;
  const r = (sx ? 2.8 : 9) * dt;
  c.st += clamp(sx - c.st, -r, r);
  const g = Math.min(1, Math.abs(c.v) / 5) * (1 - 0.58 * Math.min(1, Math.abs(c.v) / 30));
  c.a -= c.st * D.turn * g * Math.sign(c.v || 1) * dt;
  // ハンドルを はなして 道を 走ると、ゆっくり 道の 向きに そろう
  if (!c.st && c.v > 2) {
    const q = roadAim(p.x, p.z, c.a);
    if (Math.abs(q) < 0.5) c.a += q * (1 - Math.exp(-dt * 1.3));
  }
  const hx = Math.sin(c.a),
    hz = Math.cos(c.a),
    gx = hx * c.v,
    gz = hz * c.v,
    grip = Math.abs(c.st) > 0.75 && c.v > 13 ? 2.6 : 8;
  vel.x = damp(vel.x, gx, grip, dt);
  vel.z = damp(vel.z, gz, grip, dt);
  c.slip = Math.abs(vel.x * hz - vel.z * hx);
  const px = p.x,
    pz = p.z;
  const n = Math.max(2, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.35));
  for (let i = 0; i < n; i++) {
    p.x += (vel.x * dt) / n;
    p.z += (vel.z * dt) / n;
    for (const q of [D.len * 0.3, -D.len * 0.3]) {
      fv.x = p.x + hx * q;
      fv.z = p.z + hz * q;
      fv.y = p.y;
      const ox = fv.x,
        oz = fv.z;
      if (resolve(fv, D.w)) {
        const ix = fv.x - ox,
          iz = fv.z - oz;
        p.x += ix;
        p.z += iz;
        const l = Math.hypot(ix, iz) || 1,
          n = (vel.x * ix) / l + (vel.z * iz) / l;
        if (n < -3.5) c.onHit?.(-n);
        if (n < 0) {
          vel.x -= (ix / l) * n * 1.25;
          vel.z -= (iz / l) * n * 1.25;
          c.v = vel.x * hx + vel.z * hz;
        }
      }
    }
  }
  bound(p);
  player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, 0.001);
  const sf = surfaceAt(p.x, p.z, p.y + 0.6);
  player.kind = sf.kind;
  if (sf.kind === 'water') {
    c.v *= 1 - dt * 2;
  }
  p.y = damp(p.y, Math.max(sf.y, sf.kind === 'water' ? waterAt(200, p.z) - 0.7 : -99), 14, dt);
  player.face = c.a;
  const y = k => surfaceAt(p.x + hx * k, p.z + hz * k, p.y + 1).y,
    L = D.len * 0.32,
    yf = y(L),
    yb = y(-L),
    yl = surfaceAt(p.x + hz * 0.7, p.z - hx * 0.7, p.y + 1).y,
    yr = surfaceAt(p.x - hz * 0.7, p.z + hx * 0.7, p.y + 1).y;
  c.px = damp(c.px || 0, -Math.atan2(yf - yb, L * 2) - (c.v - (c.ov || 0)) * 0.006, 9, dt);
  c.ov = damp(c.ov || 0, c.v, 5, dt);
  c.pz = damp(c.pz || 0, Math.atan2(yl - yr, 1.4) + c.st * Math.min(1, c.v / 14) * 0.05, 7, dt);
  c.g.position.set(p.x, p.y + 0.02 + Math.sin(performance.now() / 23) * 0.004, p.z);
  c.g.rotation.set(c.px, c.a, c.pz, 'YXZ');
  cam.look -= dt;
  if (cam.look < 0 && Math.abs(c.v) > 1) {
    cam.yaw += wrap(c.a + Math.PI - cam.yaw) * (1 - Math.exp(-dt * 2.6));
    cam.pitch = damp(cam.pitch, 0.2, 1.5, dt);
  }
}
export function bound(p) {
  if (p.x > FAR) tabi.d?.edge(p);
  if (p.x > 900) return;
  const d = edgeDist(p.x, p.z);
  if (d > LIMIT) {
    p.x *= LIMIT / d;
    p.z *= LIMIT / d;
  }
}

export function updatePlayer(dt, camera, active) {
  const k = 2.6 / view.h,
    p = player.pos,
    inn = indoors(p.x);
  if (input.lookX || input.lookY) {
    cam.look = 1.2;
    cam.talk = null;
  }
  cam.yaw -= input.lookX * k;
  cam.pitch = clamp(cam.pitch + input.lookY * k, inn ? -0.1 : -0.6, 1.2);
  input.lookX = input.lookY = 0;
  const go = active && !player.lock && player.stun <= 0,
    [mx, my] = go ? moveVector() : [0, 0],
    amount = Math.hypot(mx, my),
    F = player.fight;
  if (player.inv > 0) player.inv -= dt;
  const top =
      (player.bike ? (player.air2 ? 14.5 : 11) * bikeK() : (F ? 8.4 : inn ? 4.4 : 6) * (F ? 1 : footK())) *
      player.run *
      (player.kind === 'water' ? 0.5 : player.kind === 'paddy' && !F ? 0.55 : 1),
    s = Math.sin(cam.yaw),
    c = Math.cos(cam.yaw),
    // スティックを 少し たおす＝歩く、大きく たおす＝走る
    ma = amount > 1 || player.bike || F ? 1 : amount < 0.5 ? 0.6 : 0.6 + (amount - 0.5) * 0.8,
    wx = (mx * c + my * s) * top * ma,
    wz = (-mx * s + my * c) * top * ma,
    v0 = Math.hypot(vel.x, vel.z),
    // 走り出しは じわっと、止まるのと 切りかえしは しっかり
    rate = player.air
      ? F
        ? 5
        : 2.5
      : player.bike
        ? 2.2
        : F
          ? 9
          : amount < 0.05
            ? 11
            : wx * vel.x + wz * vel.z < -0.2 * v0 * top
              ? 8
              : v0 > top * ma * 0.8
                ? 9
                : 5.5,
    e = 1 - Math.exp(-dt * rate);
  if (player.car) drive(dt, ...(go ? driveVector() : [0, 0]));
  else if (player.fly) {
    const f = player.fly;
    f.t += dt;
    f.step(Math.min(1, f.t / f.T), dt);
    if (f.t >= f.T) {
      player.fly = null;
      f.done?.();
    }
    vel.x = vel.z = 0;
  } else if (!player.lock) {
    if (player.dodge > 0) {
      player.dodge -= dt;
      vel.x *= 1 - dt * 3.2;
      vel.z *= 1 - dt * 3.2;
    } else if (player.kb) {
      vel.x = player.kb[0];
      vel.z = player.kb[1];
      player.kb = null;
    } else {
      const a = player.atk ? 0.35 : 1,
        q = player.stun > 0 ? 1 - Math.exp(-dt * 3) : e;
      if (!F && !player.air && !player.bike && v0 > 4.2 && !(player.skid > 0)) {
        // 走って いて 急に うしろへ：足を すべらせて ふんばる
        if (amount > 0.5 && wx * vel.x + wz * vel.z < -0.35 * v0 * top) {
          player.skid = 0.24;
          player.onSkid?.();
        }
      }
      vel.x += (wx * a - vel.x) * q;
      vel.z += (wz * a - vel.z) * q;
    }
    if (player.skid > 0) player.skid -= dt;
    if (player.buf > 0) player.buf -= dt;
    if (player.pre > 0 && (player.pre -= dt) <= 0) takeOff();
    const px = p.x,
      pz = p.z;
    const n = Math.max(2, Math.ceil((Math.hypot(vel.x, vel.z) * dt) / 0.2)); // 速くても 壁を つきぬけない
    for (let i = 0; i < n; i++) {
      p.x += (vel.x * dt) / n;
      p.z += (vel.z * dt) / n;
      resolve(p, player.bike ? 0.5 : inn ? 0.24 : 0.3, player.air ? 0.12 : inn ? 0.25 : STEP);
    }
    bound(p);
    const sf = standAt(p.x, p.z, p.y, inn ? 0.25 : STEP);
    if (player.air) {
      // 上がる ときは ふわっと、いちばん 上で ちょっと とまり、おりる ときは すとんと
      player.off += dt;
      player.vy -= (F ? 19 : player.spring > 1 ? 12.5 : player.vy > 1 ? 13.5 : player.vy > -1 ? 10 : 20) * dt;
      p.y += player.vy * dt;
      player.fell = Math.max(player.fell, p.y);
      if (p.y <= sf.y && player.vy < 0) {
        p.y = sf.y;
        player.air = false;
        player.jumps = 0;
        player.kind = sf.kind;
        const h = player.fell - p.y;
        player.onLand?.(sf.kind, h);
        player.fell = p.y;
        player.land = 1;
        player.landK = clamp(0.35 + h * 0.28, 0.35, 1) * (player.speed > 2.5 && h < 2.5 ? 0.55 : 1);
        if (player.buf > 0 && !F && !player.lock) player.pre = 0.03;
        player.buf = 0;
      } else if (sf.kind === 'water' && p.y < waterAt(p.x, p.z) && player.vy < 0 && !player.splashed) {
        player.splashed = true;
        player.onLand?.('dive', player.fell - p.y);
      }
    } else {
      player.splashed = false;
      player.kind = sf.kind;
      player.jumps = 0;
      if (p.y - sf.y > 0.5) {
        player.air = true;
        player.off = 0;
        player.vy = 0;
        player.fell = p.y;
        player.jumps = 1;
      } else p.y = damp(p.y, sf.y, 16, dt);
    }
    player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, 0.001);
    if (amount > 0.05 && player.dodge <= 0 && !player.atk)
      player.face +=
        wrap((player.bike || F ? Math.atan2(vel.x, vel.z) : Math.atan2(wx, wz)) - player.face) *
        (1 - Math.exp(-dt * (player.bike ? 5 : F ? 13 : player.air ? 4 : 11)));
  } else {
    player.speed = player.auto || 0;
    vel.x = vel.z = 0;
  }
  if (player.stun > 0) player.stun -= dt;
  if (player.atk && (player.atk.t += dt) > player.atk.T) player.atk = null;
  animate(dt);
  const C = player.car;
  if (cam.talk) {
    // はなして いる あいだは、ぼくの 肩ごしに 相手の 顔が 見える ところへ
    const q = cam.talk;
    if (
      (cam.talkT -= dt) < 0 ||
      amount > 0.1 ||
      C ||
      F ||
      Math.hypot(q.x - p.x, q.z - p.z) > 4.5 + (cam.big || 0) * 0.4
    )
      cam.talk = null;
    else {
      // ふたりが むかい合って いるのが 横から 見える ところ
      cam.yaw +=
        wrap(Math.atan2(q.x - p.x, q.z - p.z) + Math.PI + (cam.side || 1) * (cam.mado ? 0.42 : 0.92) - cam.yaw) *
        (1 - Math.exp(-dt * 4));
      cam.pitch = damp(cam.pitch, 0.07, 4, dt);
    }
  }
  target.set(p.x, p.y + (C ? 1.3 + C.D.len * 0.12 : player.fight ? 1.5 : 1.25), p.z);
  cam.mid = damp(cam.mid || 0, cam.talk ? (cam.mado ? 0.1 : 0.5) : 0, 5, dt);
  if (cam.talk) cam.midAt = cam.talk;
  if (cam.mid > 0.01 && cam.midAt && Math.hypot(cam.midAt.x - p.x, cam.midAt.z - p.z) < 6 + (cam.big || 0) * 0.4) {
    target.x += (cam.midAt.x - p.x) * cam.mid;
    target.z += (cam.midAt.z - p.z) * cam.mid;
    if (cam.big > 2.2) target.y += (cam.big * 0.52 - 1.2) * cam.mid * 2; // 大きな 相手は、顔まで 入る ように ひく
  }
  const cp = Math.cos(cam.pitch),
    dx = Math.sin(cam.yaw) * cp,
    dy = Math.sin(cam.pitch),
    dz = Math.cos(cam.yaw) * cp,
    D = cam.talk
      ? Math.max(2.9, (cam.big || 0) * 1.3 + 0.5)
      : C
        ? 4.4 + C.D.len * 0.8 + Math.abs(C.v) * 0.05
        : inn
          ? Math.min(player.camDist, 4)
          : player.camDist + (player.bike ? 1 : F ? 2.6 : 0);
  let want = D;
  for (let t = 0.5; t <= D; t += 0.3)
    if (blocked(target.x + dx * t, target.y + dy * t, target.z + dz * t)) {
      want = Math.max(0.5, t - 0.4);
      break;
    }
  dist = want < dist ? want : damp(dist, want, 4, dt);
  body.visible =
    !(C && C.kind !== 'tractor') &&
    (dist > 0.8 || player.fixed) &&
    !(player.inv > 0.5 && !player.lock && Math.floor(performance.now() / 70) % 2) &&
    !player.hide;
  // ぼくは いつも 左右の まん中。すこし 下に 置いて、まえの 景色が 見えるように
  // 親玉の ほうを むいて いる ときは、顔が 見えるまで 見上げる
  const toB = F && cam.up ? clamp((Math.cos(cam.yaw + Math.PI - cam.upA) - 0.55) * 3, 0, 1) : 0;
  tilt = damp(tilt, toB * cam.up, 3, dt);
  const rise = C ? 0 : inn ? 0.1 : F ? 0.62 : 0.34, // カメラを 上げて、ぼくの 頭ごしに 見る
    up = (C ? 0 : F ? 0.62 : 0.42) * (dist / 4.6) + Math.tan(tilt) * dist;
  camera.position.set(target.x + dx * dist, target.y + dy * dist + 0.15 + rise, target.z + dz * dist);
  if (inn) camera.position.y = Math.min(camera.position.y, (player.roof || 99) - 0.22);
  if (player.shake > 0.004) {
    const t = performance.now() / 1000,
      k = Math.min(0.5, player.shake) * (opt('calm') ? 0.12 : 1);
    camera.position.x += Math.sin(t * 47) * k * 0.5;
    camera.position.y += Math.sin(t * 61) * k;
    player.shake *= Math.exp(-dt * (F ? 6 : 3.2));
  }
  camera.position.y = Math.max(
    camera.position.y,
    heightAt(camera.position.x, camera.position.z) +
      (surfaceAt(camera.position.x, camera.position.z, camera.position.y + 3).kind === 'paddy' ? 1.15 : 0.35)
  );
  camera.lookAt(target.x, target.y + 0.15 + up + Math.max(0, -dy) * 3, target.z);
}
// たたかう姿勢：k=0→1 でふりぬく
const SW = {
  // ポカッ：うでを うしろに ひいて、まえへ
  poka: k => {
    const q = ease(clamp((k - 0.2) / 0.22, 0, 1)) - ease(clamp((k - 0.62) / 0.38, 0, 1)) * 0.8;
    return {
      ty: 0.55 - q * 1.15,
      tx: 0.05 + q * 0.16,
      ru: 0.35 - q * 1.85,
      rf: -1.9 + q * 1.75,
      ro: 0.2,
      lu: -0.6 + q * 0.8,
      lf: -1.5,
      lt: -0.35,
      ls: 0.4,
      rt: 0.3,
      rs: 0.25,
      hy: -0.35 + q * 0.7
    };
  },
  a: k => {
    const q = ease(clamp((k - 0.18) / 0.34, 0, 1));
    return {
      ty: 0.95 - q * 1.9,
      tx: 0.12,
      ru: -1.45,
      rf: -0.5 + q * 0.35,
      ro: 0.95 - q * 1.5,
      lu: -1.1,
      lf: -0.8,
      li: 0.6,
      lt: -0.55,
      ls: 0.55,
      rt: 0.4,
      rs: 0.25,
      py: 0.3 - q * 0.6,
      hy: -0.6 + q * 1.2
    };
  },
  b: k => {
    const q = ease(clamp((k - 0.16) / 0.34, 0, 1));
    return {
      ty: -1.05 + q * 2.1,
      tx: 0.14,
      ru: -1.5,
      rf: -0.4,
      ro: -0.6 + q * 1.7,
      lu: -1.0,
      lf: -0.9,
      li: 0.5,
      lt: 0.35,
      ls: 0.3,
      rt: -0.6,
      rs: 0.6,
      py: -0.3 + q * 0.6,
      hy: 0.6 - q * 1.2
    };
  },
  c: k => {
    const q = ease(clamp((k - 0.3) / 0.22, 0, 1));
    return {
      ty: 0.1,
      tx: -0.35 + q * 1.05,
      ru: -3.0 + q * 2.45,
      lu: -2.9 + q * 2.35,
      rf: -0.5 + q * 0.3,
      lf: -0.5 + q * 0.3,
      li: 0.5,
      ri: 0.5,
      lt: -0.9 * q,
      ls: 1.2 * q,
      rt: 0.5 * q,
      rs: 0.4,
      hx: 0.1
    };
  },
  spin: k => ({
    tx: 0.15,
    ru: -1.5,
    rf: -0.1,
    ro: 0.5,
    lu: -1.5,
    lf: -0.1,
    lo: 0.5,
    lt: -0.5,
    ls: 0.8,
    rt: -0.1,
    rs: 0.9
  }),
  gun: () => ({
    ty: 0.25,
    tx: 0.02,
    ru: -1.5,
    rf: -0.08,
    ri: 0.1,
    ro: -0.05,
    lu: -1.25,
    lf: -0.55,
    li: 0.55,
    lt: -0.35,
    ls: 0.35,
    rt: 0.25,
    rs: 0.2,
    hy: -0.15
  }),
  dash: () => ({
    ...POSE.idle(0),
    ru: -2.9,
    lu: -2.6,
    rf: -0.1,
    lf: -0.2,
    tx: 0.2,
    lt: 0.2,
    rt: 0.5,
    ls: 0.5,
    rs: 0.2,
    hx: -0.6
  })
};
// ジャンプ：その場なら のび上がる → ひざを かかえる → 足を 下へ のばす。走って いれば 大また
function hop(v) {
  const up = clamp(player.vy / 4, -1, 1),
    far = clamp((v - 2.5) / 2.5, 0, 1),
    mid = 1 - Math.abs(up),
    down = Math.max(0, -up),
    rise = Math.max(0, up),
    L = player.lead > 0,
    M = (a, b) => a + (b - a) * far,
    f = [
      M(-0.15 * rise - 0.95 * mid - 0.35 * down, -1.35 * (1 - down) - 0.75 * down),
      M(0.25 * rise + 1.5 * mid + 0.3 * down, 1.15 - 0.8 * down)
    ],
    r = [
      M(0.12 * rise - 0.6 * mid - 0.15 * down, 0.62 - 0.45 * down),
      M(0.3 * rise + 1.25 * mid + 0.4 * down, 0.55 + 0.6 * mid)
    ],
    net = player.hold === 'net';
  const o = {
    lt: (L ? f : r)[0],
    ls: (L ? f : r)[1],
    rt: (L ? r : f)[0],
    rs: (L ? r : f)[1],
    la: 0.55 * rise + 0.2 * mid - 0.15 * down,
    ra: 0.55 * rise + 0.2 * mid - 0.15 * down,
    lu: M(-2.3 * rise - 1.3 * mid - 0.9 * down, L ? 0.75 : -1.5),
    lf: M(-0.25, -0.9),
    lo: M(0.25 + 0.55 * mid + 0.75 * down, 0.35 + 0.5 * down),
    li: 0,
    ru: M(-2.0 * rise - 1.2 * mid - 0.9 * down, L ? -1.5 : 0.75),
    rf: M(-0.3, -0.9),
    ro: M(0.2 + 0.45 * mid + 0.6 * down, 0.3 + 0.4 * down),
    ri: 0,
    tx: M(-0.06 * rise + 0.22 * mid + 0.12 * down, 0.2),
    ty: far * (L ? -0.3 : 0.3) * (1 - down),
    hx: -0.12 * rise + 0.12 * down,
    hy: 0,
    px: 0,
    py: 0,
    pz: 0,
    tz: 0,
    y: 0
  };
  if (net) Object.assign(o, { ru: -0.75 - 0.35 * rise, rf: -1.15, ro: 0.25 + 0.3 * down });
  return o;
}
// 立って いる とき：かた足に 体重を のせ、ときどき あたりを 見る・あせを ふく
let rest = 0;
function still(t, r) {
  const k = Math.sin(t * 0.32),
    w = Math.sign(k) * Math.min(1, Math.abs(k) * 3),
    br = Math.sin(t * 1.7),
    o = {
      lt: -0.02 - Math.max(0, -w) * 0.14,
      ls: 0.04 + Math.max(0, -w) * 0.26,
      rt: -0.02 - Math.max(0, w) * 0.14,
      rs: 0.04 + Math.max(0, w) * 0.26,
      la: 0,
      ra: 0,
      pz: w * 0.045,
      py: 0,
      px: 0,
      y: 0,
      tx: 0.02 + br * 0.014,
      ty: Math.sin(t * 0.5) * 0.06,
      tz: -w * 0.04,
      hx: -0.02,
      hy: Math.sin(t * 0.37) * 0.2,
      lu: br * 0.02,
      lo: 0.07,
      lf: -0.16
    },
    s = r % 11;
  if (r > 8 && s > 8) {
    const q = Math.min(1, (s - 8) * 3, (11 - s) * 3),
      n = Math.floor(r / 11) % 2;
    if (n)
      Object.assign(o, { lu: -1.95 * q, lf: -0.16 - 1.75 * q, li: 0.55 * q, lo: 0.2, hx: 0.16 * q }); // あせを ふく
    else Object.assign(o, { hx: -0.45 * q, tx: -0.1 * q, hy: 0.35 * Math.sin(s * 2) * q }); // 空を 見る
  }
  return o;
}
// 体の かたむき：走り出しは 前へ、止まる ときは うしろへ、まがる ときは 内がわへ
const lean = { f: 0, s: 0, v: 0, a: 0 },
  LQ = new THREE.Quaternion();
function leanTo(dt) {
  const a = player.face,
    v = player.speed,
    on =
      !player.bike &&
      !player.car &&
      !player.pose &&
      !player.fly &&
      !player.lock &&
      player.dodge <= 0 &&
      player.stun <= 0,
    af = (v - lean.v) / Math.max(dt, 0.004),
    w = wrap(a - lean.a) / Math.max(dt, 0.004);
  lean.v = v;
  lean.a = a;
  const k = on && !player.air ? 1 : 0;
  lean.f = damp(lean.f, k * clamp(af * 0.011, -0.16, 0.13), 9, dt);
  lean.s = damp(lean.s, k * clamp(w * v * 0.0075, -0.17, 0.17), 8, dt);
}
const PIV = new THREE.Vector3(),
  RQ = new THREE.Quaternion(),
  RE = new THREE.Euler();
function animate(dt) {
  const g = player.rig,
    p = player.pos,
    t = performance.now() / 1000,
    old = g.phase,
    v = player.speed,
    A = player.atk,
    step =
      !player.air &&
      !player.bike &&
      !player.car &&
      !player.pose &&
      player.stun <= 0 &&
      !A &&
      !player.fly &&
      player.dodge <= 0,
    F = player.fight;
  let seat = null,
    roll = 0,
    piv = 0.5;
  if (player.land > 0) player.land = Math.max(0, player.land - dt * (v > 2.5 ? 5.5 : 3.6));
  if (step) g.walk(dt, v, 0.72, false);
  if (step && v > 0.5 && Math.floor(old / Math.PI) !== Math.floor(g.phase / Math.PI)) player.onStep?.(player.kind);
  const net = player.hold === 'net',
    a = Math.cos(g.phase) * Math.min(1, v / 4.5);
  if (player.stun > 0) g.set({ ...POSE.float(t), lt: -1.3, rt: -1.1, y: -0.05, px: -0.25 }, 12, dt);
  else if (player.dodge > 0) {
    const q = 1 - player.dodge / 0.44;
    g.set({ ...POSE.crouch(t), lu: -1.3, ru: -1.3, lf: -1.9, rf: -1.9, tx: 0.9, hx: 0.5 }, 30, dt);
    roll = (player.back ? -1 : 1) * ease(Math.min(1, q * 1.15)) * 6.283;
  } else if (player.fly) {
    if (player.fly.act) g.set(player.fly.act(t), 9, dt);
    else g.set((SW[player.fly.pose] || SW.dash)(Math.min(1, player.fly.t / player.fly.T)), 26, dt);
    roll = player.fly.roll ?? 1.1;
    piv = 0.7;
  } else if (A) {
    g.set(SW[A.s](A.t / A.T), A.s === 'gun' ? 26 : 34, dt);
    if (A.s === 'spin') player.spinA = (A.t / A.T) * 12.57;
  } else if (player.car) {
    g.set(POSE.drive(t), 20, dt);
    seat = SEAT[player.car.kind]?.[1] + 0.06 || 0.98;
  } else if (player.pose === 'act' && player.act) {
    // 映像などで きめた うごき（seat=すわる 高さ）
    g.set(player.act(t), 12, dt);
    seat = player.seat ?? null;
  } else if (player.pose === 'sit') {
    g.set(POSE.sit(t), 14, dt);
    seat = 0.43;
  } else if (player.pose === 'banzai') {
    // すわった まま 両手を あげる
    g.set({ ...POSE.sit(t), lu: -2.9, ru: -2.9, lf: -0.2, rf: -0.2, li: -0.2, ri: -0.2, hx: 0.1 }, 12, dt);
    seat = 0.43;
  } else if (player.pose === 'floor') {
    g.set({ ...POSE.sit(t), lt: -1.75, rt: -1.75, ls: 2.3, rs: 2.3, lo2: 0.55, ro2: 0.55 }, 14, dt);
    seat = 0.1;
  } else if (player.pose === 'agura') {
    g.set(POSE.agura(t), 14, dt);
    seat = 0.1;
  } else if (player.pose === 'seiza') {
    g.set(POSE.seiza(t), 14, dt);
    seat = 0.13;
  } else if (player.pose === 'lie') {
    g.set({ ...POSE.idle(t), lt: 0, rt: 0 }, 14, dt);
    roll = -1.53;
    piv = 0;
  } else if (player.bike) {
    g.set(
      {
        ...POSE.sit(t),
        lt: -1,
        rt: -1,
        tx: 0.34 + Math.min(0.12, v * 0.012),
        px: 0.12,
        hx: -0.3,
        hy: ride.steer * 0.6,
        tz: Math.sin(props.bike.userData.c || 0) * 0.02
      },
      20,
      dt
    );
    seat = seatY - 0.055;
  } else if (player.air) {
    g.set(hop(v), 13, dt);
    if (player.flip > 0) {
      player.flip = Math.max(0, player.flip - dt * 2.4);
      roll = (1 - player.flip) * 6.283;
    }
  } else if (player.pose === 'fish')
    g.set({ ...POSE.idle(t), ru: -0.8, rf: -0.55, lu: -0.7, lf: -0.85, li: 0.5, ri: 0.1 }, 12, dt);
  else if (player.pose === 'pray')
    g.set(
      { ...POSE.idle(t), ru: -0.75, lu: -0.75, rf: -1.35, lf: -1.35, ri: 0.62, li: 0.62, tx: 0.25, hx: 0.15 },
      12,
      dt
    );
  else if (player.pose) g.set((POSE[player.pose] || POSE.idle)(t), 12, dt);
  else {
    // 腕：虫あみや 釣ざおを 持つ 手は 小さく、あいて いる 手は 大きく ふる
    g.swing(dt, v);
    const h = player.hold;
    if (F) g.set({ ru: -a * 0.5 - 0.5, rf: -1.0, ro: 0.3, ri: 0 }, 18, dt);
    else if (net || h === 'rod') g.set({ ru: -a * 0.42 - 0.28, rf: -1.2 + a * 0.16, ro: 0.1, ri: 0.02 }, 18, dt);
    else if (h === 'gun') g.set({ ru: -1.35, rf: -0.2, ro: 0, ri: 0.15 }, 18, dt);
    else if (h === 'carry') g.set({ ru: -1.15, rf: -0.5, lu: -1.15, lf: -0.5, ri: 0.1, li: 0.1 }, 18, dt);
    rest = v < 0.3 && !F && player.land <= 0 && player.pre <= 0 ? rest + dt : 0;
    if (v < 0.3)
      g.set(F ? { lt: -0.3, rt: 0.25, ls: 0.4, rs: 0.3, tx: 0.15, ty: 0.3 } : still(t, rest), F ? 12 : 6, dt);
    if (player.skid > 0 && !F)
      g.set(
        { lt: -0.85, ls: 0.35, rt: -0.1, rs: 0.75, la: -0.2, ra: 0.3, tx: -0.22, lu: -0.9, lo: 0.7, lf: -0.5 },
        26,
        dt
      );
    // とぶ まえと、ついた ときに ひざを まげる
    const q =
      player.pre > 0 ? 0.8 : player.land > 0 ? Math.sin(Math.pow(player.land, 1.6) * Math.PI) * player.landK : 0;
    if (q > 0.01) {
      const c = g.c,
        m = (n, to) => (c[n] += (to - c[n]) * Math.min(1, q * (v > 2.5 ? 0.45 : 1)));
      m('lt', -1.15);
      m('rt', -1.0);
      m('ls', 1.95);
      m('rs', 1.85);
      m('la', -0.05);
      m('ra', 0);
      m('tx', 0.5);
      m('hx', -0.3);
      m('lu', 0.5);
      m('lo', 0.35);
      if (!net) m('ru', 0.5);
    }
    if (player.gunT > 0)
      g.set(
        {
          ru: -1.5,
          rf: -0.08,
          ri: 0.1,
          ro: -0.02,
          lu: -1.25,
          lf: -0.55,
          li: 0.55,
          ty: clamp(wrap((player.aimA ?? player.face) - player.face), -1.2, 1.2) + 0.2
        },
        30,
        dt
      );
  }
  // 走りながら 武器を ふる（上半身だけ）
  const W = player.slash;
  if (W) {
    if ((W.t += dt) > W.T || A || !F) player.slash = null;
    else {
      const q = SW[W.s](W.t / W.T);
      for (const k of ['lt', 'ls', 'rt', 'rs', 'y', 'py']) delete q[k];
      g.set(q, 34, dt);
    }
  }
  const gun = A?.s === 'gun' || player.gunT > 0;
  if (player.gunT > 0) player.gunT -= dt;
  B.net.visible = net && !player.bike && !player.pose && !F && !player.car;
  B.rod.visible = player.hold === 'rod';
  B.rod.rotation.x = 1.35;
  const wep = B.wep,
    out = (F && !gun) || player.hold === 'wep';
  B.bat.visible = (out && !wep) || player.hold === 'bat';
  if (wep) {
    wep.visible = out && !(player.nage > 0);
    if (player.nage > 0) player.nage -= dt;
    wep.rotation.x = player.hold === 'wep' ? 1.45 : player.fly ? 0.3 : A || W ? 0.25 : (wep.userData.rest ?? 0.35);
    wep.rotation.z = player.hold === 'wep' || A || W || player.fly ? 0 : wep.userData.lean || 0;
  }
  B.gun.visible = F && gun;
  B.gun.rotation.x = 1.57 - (g.c.ru + g.c.rf) - g.c.tx;
  B.bat.rotation.x = player.fly ? 0.3 : A ? 0.25 : -0.5;
  if (player.swing > 0) {
    player.swing = Math.max(0, player.swing - dt * 2.6);
    const q = 1 - player.swing;
    g.c.ru = -2.9 + 2.3 * Math.min(1, q * 1.7);
    g.c.rf = -0.2;
    B.net.rotation.x = 1.5;
  } else B.net.rotation.x = damp(B.net.rotation.x, 0.75, 10, dt);
  g.apply(seat);
  const yaw = player.face + (A?.s === 'spin' ? player.spinA : 0);
  RQ.setFromEuler(RE.set((player.tilt || 0) + roll, yaw, 0, 'YXZ'));
  PIV.set(0, -piv, 0).applyQuaternion(RQ);
  body.position.set(p.x + PIV.x, p.y + player.lift + piv + PIV.y, p.z + PIV.z);
  body.quaternion.copy(RQ);
  leanTo(dt);
  if (!roll) body.quaternion.multiply(LQ.setFromEuler(RE.set(lean.f, 0, -lean.s)));
  g.root.position.z = 0;
  if (player.car) {
    const c = player.car;
    const [r, , f] = SEAT[c.kind] || [0, 0, -0.5],
      s = Math.sin(c.a),
      q = Math.cos(c.a);
    body.position.set(p.x + s * f + q * r, p.y, p.z + q * f - s * r);
  }
  if (player.bike) pedal(dt, v, g);
  else ride.face = player.face;
}

// 自転車：道のかたむきに合わせ、曲がるときは少し倒れ、足はペダル、手はグリップへ
const ride = { steer: 0, lean: 0, pitch: 0, face: 0 },
  ankle = new THREE.Vector3(),
  PF = new THREE.Vector3(0, 0.25, 1),
  PH = [new THREE.Vector3(0.75, -1, -0.35), new THREE.Vector3(-0.75, -1, -0.35)];
function pedal(dt, v, g) {
  const b = props.bike,
    p = player.pos,
    s = Math.sin(player.face),
    c = Math.cos(player.face),
    w = Math.atan2(Math.sin(player.face - ride.face), Math.cos(player.face - ride.face)) / Math.max(dt, 0.004);
  ride.face = player.face;
  ride.steer = damp(ride.steer, Math.max(-0.5, Math.min(0.5, (w * 0.9) / Math.max(1.5, v))), 9, dt);
  ride.lean = damp(ride.lean, -Math.max(-0.3, Math.min(0.3, w * v * 0.035)), 6, dt);
  const hy = k => surfaceAt(p.x + s * k, p.z + c * k, p.y + 0.6).y,
    yf = hy(0.45),
    yb = hy(-0.42);
  if (!player.air) ride.pitch = damp(ride.pitch, -Math.atan2(yf - yb, 0.87), 12, dt);
  b.position.set(p.x, (player.air ? p.y : (yf + yb) / 2) + 0.01, p.z);
  b.rotation.set(ride.pitch, player.face, ride.lean, 'YXZ');
  poseBike(b, v * dt, ride.steer);
  body.position.copy(b.position);
  body.rotation.copy(b.rotation);
  g.root.position.z = seatZ;
  g.root.updateMatrixWorld(true);
  const G = grips(b),
    foot = new THREE.Quaternion();
  G.feet.forEach((q, i) => {
    const n = i ? 'r' : 'l',
      k = 0.16 + 0.22 * Math.sin((b.userData.c || 0) + (i ? Math.PI : 0) + 0.6);
    ankle.set(q.x * 0.8, q.y + 0.062 + Math.max(0, k) * 0.03, q.z - seatZ - 0.075);
    const lw = g.reach('thigh_' + n, 'calf_' + n, 'foot_' + n, ankle, PF);
    g.setAbs('foot_' + n, lw, foot.setFromAxisAngle(PV, k));
  });
  G.hands.forEach((q, i) => {
    const n = i ? 'r' : 'l';
    ankle.set(q.x * 0.98, q.y + 0.035, q.z - seatZ - 0.055);
    const lw = g.reach('upperarm_' + n, 'lowerarm_' + n, 'hand_' + n, ankle, PH[i]);
  });
}
const PV = new THREE.Vector3(1, 0, 0);
