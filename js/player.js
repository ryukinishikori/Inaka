// 主人公の男の子とカメラ：歩く・走る・とぶ・よける・たたかう・自転車・車
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt, edgeDist, waterAt, LIMIT, PLACE } from './terrain.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { input, moveVector } from './input.js';
import { view } from './view.js';
import { props } from './world.js';
import { poseBike, grips, seatY, seatZ } from './bike.js';

export const START = { x: PLACE.home.x + 1, z: PLACE.home.z + 10.5, yaw: .5 };
export const player = { pos: new THREE.Vector3(START.x, 0, START.z), face: 0, speed: 0, kind: 'grass', phase: 0, vy: 0, air: false, fell: 0, jumps: 0,
  onStep: null, onLand: null, lock: false, stun: 0, shake: 0, lift: 0, tool: null, bike: false, car: null, pose: null, swing: 0, hold: 'net', bones: null, camDist: 4.6,
  fight: false, dodge: 0, inv: 0, atk: null, fly: null, run: 1, spring: 1, tilt: 0, top: 0 };
export const cam = { yaw: START.yaw, pitch: .14, look: 0 };
export const vel = { x: 0, z: 0 };
let body, B, dist = 4.6; const target = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = t => t * t * (3 - 2 * t);

export function buildPlayer(scene) {
  const rig = player.rig = new Rig('boy'), hand = rig.handR, net = model('net', hand), rod = model('rod', hand); rod.visible = false; net.rotation.x = 1.2;
  const bat = model('w_bat', hand), gun = model('w_gun', hand); bat.visible = gun.visible = false;
  body = new THREE.Group(); body.add(rig.root); B = player.bones = { rf: hand, net, rod, bat, gun, body }; scene.add(body);
}
export function warpTo(x, z, face = 0, y) { const p = player.pos; p.set(x, y ?? surfaceAt(x, z, 90).y, z); player.face = face; cam.yaw = face + Math.PI; cam.pitch = .14; vel.x = vel.z = player.vy = 0; player.air = false; player.fly = null; player.atk = null; player.dodge = 0; dist = .6; }
export function goHome() { warpTo(START.x, START.z, 0); cam.yaw = START.yaw; }
export function jump() {
  if (player.lock || player.stun > 0 || player.fly) return false; if (player.fight) { if (player.jumps > 1) return false; player.jumps++; player.vy = player.jumps > 1 ? 7.2 : 8; player.air = true; player.fell = Math.max(player.fell, player.pos.y); player.flip = player.jumps > 1 ? 1 : 0; player.atk = null; return true; }
  if (player.air) return false; player.vy = (player.kind === 'water' ? 3.4 : 4.7) * player.spring; player.air = true; player.fell = player.pos.y; return true;
}
export function dodge() {
  if (player.lock || player.stun > 0 || player.dodge > 0 || player.fly) return false; const [mx, my] = moveVector(), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), l = Math.hypot(mx, my); let a = player.face + Math.PI; if (l > .1) a = Math.atan2(mx * c + my * s, -mx * s + my * c);
  player.dodge = .44; player.inv = Math.max(player.inv, .36); player.atk = null; vel.x = Math.sin(a) * 17; vel.z = Math.cos(a) * 17; player.dodgeA = a; player.back = l <= .1; if (!player.back) player.face = a; return true;
}

/* ---------- 車 ---------- */
export const DRIVE = { keitora: { name: '軽トラ', top: 17, acc: 6.5, turn: 2.1, len: 3.4, w: .78 }, keicar: { name: '軽自動車', top: 20, acc: 7.5, turn: 2.2, len: 3.4, w: .78 }, van: { name: 'ワゴン車', top: 22, acc: 7, turn: 1.9, len: 4.4, w: .88 }, sedan: { name: 'セダン', top: 26, acc: 9, turn: 2, len: 4.2, w: .86 }, tractor: { name: 'トラクター', top: 9, acc: 5, turn: 1.8, len: 3, w: .9 }, sports: { name: 'スポーツカー', top: 38, acc: 15, turn: 2.15, len: 4.3, w: .93 }, bus: { name: '路線バス', top: 21, acc: 5.5, turn: 1.5, len: 8, w: 1.2 } };
const fv = { x: 0, y: 0, z: 0 };
function drive(dt, mx, my) {
  const c = player.car, D = c.D, p = player.pos, off = player.kind !== 'road' && player.kind !== 'stone' ? .62 : 1, top = D.top * off * (c.boost > 0 ? 1.25 : 1); if (c.boost > 0) c.boost -= dt;
  const th = -my, want = th > .08 ? top * Math.min(1, th * 1.15) : th < -.2 ? -5 : 0, a = th > .08 ? (c.v < 0 ? 16 : D.acc * (1.15 - c.v / (top + .1) * .8)) : th < -.2 ? 17 : 3.4; c.v += clamp(want - c.v, -a * dt * (c.v > top ? 2 : 1), a * dt);
  c.st = damp(c.st || 0, clamp(mx, -1, 1), 7, dt); const g = Math.min(1, Math.abs(c.v) / 5) * (1 - .42 * Math.min(1, Math.abs(c.v) / 38)); c.a -= c.st * D.turn * g * Math.sign(c.v || 1) * dt;
  const hx = Math.sin(c.a), hz = Math.cos(c.a), gx = hx * c.v, gz = hz * c.v, grip = Math.abs(c.st) > .75 && c.v > 13 ? 2.6 : 8; vel.x = damp(vel.x, gx, grip, dt); vel.z = damp(vel.z, gz, grip, dt); c.slip = Math.abs(vel.x * hz - vel.z * hx);
  const px = p.x, pz = p.z; for (let i = 0; i < 2; i++) { p.x += vel.x * dt / 2; p.z += vel.z * dt / 2; for (const q of [D.len * .3, -D.len * .3]) { fv.x = p.x + hx * q; fv.z = p.z + hz * q; fv.y = p.y; const ox = fv.x, oz = fv.z; if (resolve(fv, D.w)) { const ix = fv.x - ox, iz = fv.z - oz; p.x += ix; p.z += iz; const l = Math.hypot(ix, iz) || 1, n = vel.x * ix / l + vel.z * iz / l; if (n < -3.5) c.onHit?.(-n); if (n < 0) { vel.x -= ix / l * n * 1.25; vel.z -= iz / l * n * 1.25; c.v = vel.x * hx + vel.z * hz; } } } }
  bound(p); player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, .001); const sf = surfaceAt(p.x, p.z, p.y + .6); player.kind = sf.kind; if (sf.kind === 'water') { c.v *= 1 - dt * 2; } p.y = damp(p.y, Math.max(sf.y, sf.kind === 'water' ? waterAt(200, p.z) - .7 : -99), 14, dt); player.face = c.a;
  const y = k => surfaceAt(p.x + hx * k, p.z + hz * k, p.y + 1).y, L = D.len * .32, yf = y(L), yb = y(-L), yl = surfaceAt(p.x + hz * .7, p.z - hx * .7, p.y + 1).y, yr = surfaceAt(p.x - hz * .7, p.z + hx * .7, p.y + 1).y; c.px = damp(c.px || 0, -Math.atan2(yf - yb, L * 2) - (c.v - (c.ov || 0)) * .006, 9, dt); c.ov = damp(c.ov || 0, c.v, 5, dt); c.pz = damp(c.pz || 0, Math.atan2(yl - yr, 1.4) + c.st * Math.min(1, c.v / 14) * .05, 7, dt);
  c.g.position.set(p.x, p.y + .02 + Math.sin(performance.now() / 23) * .004, p.z); c.g.rotation.set(c.px, c.a, c.pz, 'YXZ'); cam.look -= dt; if (cam.look < 0 && Math.abs(c.v) > 1) { cam.yaw += wrap(c.a + Math.PI - cam.yaw) * (1 - Math.exp(-dt * 2.6)); cam.pitch = damp(cam.pitch, .2, 1.5, dt); }
}
export function bound(p) { if (p.x > 900) return; const d = edgeDist(p.x, p.z); if (d > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; } }

export function updatePlayer(dt, camera, active) {
  const k = 2.6 / view.h, p = player.pos, inn = p.x > 900; if (input.lookX || input.lookY) cam.look = 1.2;
  cam.yaw -= input.lookX * k; cam.pitch = clamp(cam.pitch + input.lookY * k, inn ? -.1 : -.6, 1.2); input.lookX = input.lookY = 0;
  const [mx, my] = active && !player.lock && player.stun <= 0 ? moveVector() : [0, 0], amount = Math.hypot(mx, my), F = player.fight; if (player.inv > 0) player.inv -= dt;
  const top = (player.bike ? player.air2 ? 14.5 : 11 : F ? 8.4 : inn ? 4.4 : 6) * player.run * (player.kind === 'water' ? .5 : player.kind === 'paddy' && !F ? .55 : 1), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), e = 1 - Math.exp(-dt * (player.air ? F ? 5 : 2.5 : player.bike ? 2.2 : 9));
  if (player.car) drive(dt, mx, my);
  else if (player.fly) { const f = player.fly; f.t += dt; f.step(Math.min(1, f.t / f.T), dt); if (f.t >= f.T) { player.fly = null; f.done?.(); } vel.x = vel.z = 0; }
  else if (!player.lock) {
    if (player.dodge > 0) { player.dodge -= dt; vel.x *= 1 - dt * 3.2; vel.z *= 1 - dt * 3.2; } else if (player.kb) { vel.x = player.kb[0]; vel.z = player.kb[1]; player.kb = null; } else { const a = player.atk ? .35 : 1, q = player.stun > 0 ? 1 - Math.exp(-dt * 3) : e; vel.x += ((mx * c + my * s) * top * a - vel.x) * q; vel.z += ((-mx * s + my * c) * top * a - vel.z) * q; }
    const px = p.x, pz = p.z; for (let i = 0; i < 2; i++) { p.x += vel.x * dt / 2; p.z += vel.z * dt / 2; resolve(p, player.bike ? .5 : .3); } bound(p);
    const sf = surfaceAt(p.x, p.z, p.y);
    if (player.air) {
      player.vy -= (F ? 19 : 12.5) * dt; p.y += player.vy * dt; player.fell = Math.max(player.fell, p.y);
      if (p.y <= sf.y && player.vy < 0) { p.y = sf.y; player.air = false; player.jumps = 0; player.kind = sf.kind; player.onLand?.(sf.kind, player.fell - p.y); player.fell = p.y; }
      else if (sf.kind === 'water' && p.y < waterAt(p.x, p.z) && player.vy < 0 && !player.splashed) { player.splashed = true; player.onLand?.('dive', player.fell - p.y); }
    } else {
      player.splashed = false; player.kind = sf.kind; player.jumps = 0;
      if (p.y - sf.y > .5) { player.air = true; player.vy = 0; player.fell = p.y; player.jumps = 1; } else p.y = damp(p.y, sf.y, 16, dt);
    }
    player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, .001);
    if (amount > .05 && player.dodge <= 0 && !player.atk) player.face += wrap(Math.atan2(vel.x, vel.z) - player.face) * (1 - Math.exp(-dt * (player.bike ? 5 : 13)));
  } else { player.speed = player.auto || 0; vel.x = vel.z = 0; }
  if (player.stun > 0) player.stun -= dt; if (player.atk && (player.atk.t += dt) > player.atk.T) player.atk = null; animate(dt);
  const C = player.car; target.set(p.x, p.y + (C ? 1.3 + C.D.len * .12 : player.fight ? 1.5 : 1.25), p.z);
  const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp, D = C ? 4.4 + C.D.len * .8 + Math.abs(C.v) * .05 : inn ? Math.min(player.camDist, 4) : player.camDist + (player.bike ? 1 : F ? 2.6 : 0); let want = D;
  for (let t = .5; t <= D; t += .3) if (blocked(target.x + dx * t, target.y + dy * t, target.z + dz * t)) { want = Math.max(.5, t - .4); break; }
  dist = want < dist ? want : damp(dist, want, 4, dt); body.visible = !(C && C.kind !== 'tractor') && (dist > .8 || player.fixed) && !(player.inv > .5 && !player.lock && Math.floor(performance.now() / 70) % 2) && !player.hide;
  const side = C || inn ? 0 : .35, ox = Math.cos(cam.yaw) * side, oz = -Math.sin(cam.yaw) * side;
  camera.position.set(target.x + dx * dist + ox, target.y + dy * dist + .15, target.z + dz * dist + oz);
  if (player.shake > .004) { const t = performance.now() / 1000, k = Math.min(.5, player.shake); camera.position.x += Math.sin(t * 47) * k * .5; camera.position.y += Math.sin(t * 61) * k; player.shake *= Math.exp(-dt * (F ? 6 : 3.2)); }
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + (surfaceAt(camera.position.x, camera.position.z, camera.position.y + 3).kind === 'paddy' ? 1.15 : .35));
  camera.lookAt(target.x + ox, target.y + .15 + Math.max(0, -dy) * 3, target.z + oz);
}
// たたかう姿勢：k=0→1 でふりぬく
const SW = {
  a: k => { const q = ease(clamp((k - .18) / .34, 0, 1)); return { ty: .95 - q * 1.9, tx: .12, ru: -1.45, rf: -.5 + q * .35, ro: .95 - q * 1.5, lu: -1.1, lf: -.8, li: .6, lt: -.55, ls: .55, rt: .4, rs: .25, py: .3 - q * .6, hy: -.6 + q * 1.2 }; },
  b: k => { const q = ease(clamp((k - .16) / .34, 0, 1)); return { ty: -1.05 + q * 2.1, tx: .14, ru: -1.5, rf: -.4, ro: -.6 + q * 1.7, lu: -1.0, lf: -.9, li: .5, lt: .35, ls: .3, rt: -.6, rs: .6, py: -.3 + q * .6, hy: .6 - q * 1.2 }; },
  c: k => { const q = ease(clamp((k - .3) / .22, 0, 1)); return { ty: .1, tx: -.35 + q * 1.05, ru: -3.0 + q * 2.45, lu: -2.9 + q * 2.35, rf: -.5 + q * .3, lf: -.5 + q * .3, li: .5, ri: .5, lt: -.9 * q, ls: 1.2 * q, rt: .5 * q, rs: .4, hx: .1 }; },
  spin: k => ({ tx: .15, ru: -1.5, rf: -.1, ro: .5, lu: -1.5, lf: -.1, lo: .5, lt: -.5, ls: .8, rt: -.1, rs: .9 }),
  gun: () => ({ ty: .25, tx: .02, ru: -1.5, rf: -.08, ri: .1, ro: -.05, lu: -1.25, lf: -.55, li: .55, lt: -.35, ls: .35, rt: .25, rs: .2, hy: -.15 }),
  dash: () => ({ ...POSE.idle(0), ru: -2.9, lu: -2.6, rf: -.1, lf: -.2, tx: .2, lt: .2, rt: .5, ls: .5, rs: .2, hx: -.6 })
};
const PIV = new THREE.Vector3(), RQ = new THREE.Quaternion(), RE = new THREE.Euler();
function animate(dt) {
  const g = player.rig, p = player.pos, t = performance.now() / 1000, old = g.phase, v = player.speed, A = player.atk, step = !player.air && !player.bike && !player.car && !player.pose && player.stun <= 0 && !A && !player.fly && player.dodge <= 0, F = player.fight; let seat = null, roll = 0, piv = .5;
  if (step) g.walk(dt, v, .72, false);
  if (step && v > .5 && Math.floor(old / Math.PI) !== Math.floor(g.phase / Math.PI)) player.onStep?.(player.kind);
  const net = player.hold === 'net', run = Math.min(1, v / 5.5), a = Math.sin(g.phase) * run;
  if (player.stun > 0) g.set({ ...POSE.float(t), lt: -1.3, rt: -1.1, y: -.05, px: -.25 }, 12, dt);
  else if (player.dodge > 0) { const q = 1 - player.dodge / .44; g.set({ ...POSE.crouch(t), lu: -1.3, ru: -1.3, lf: -1.9, rf: -1.9, tx: .9, hx: .5 }, 30, dt); roll = (player.back ? -1 : 1) * ease(Math.min(1, q * 1.15)) * 6.283; }
  else if (player.fly) { g.set((SW[player.fly.pose] || SW.dash)(Math.min(1, player.fly.t / player.fly.T)), 26, dt); roll = player.fly.roll ?? 1.1; piv = .7; }
  else if (A) { g.set(SW[A.s](A.t / A.T), A.s === 'gun' ? 26 : 34, dt); if (A.s === 'spin') player.spinA = A.t / A.T * 12.57; }
  else if (player.car) { g.set(POSE.drive(t), 20, dt); seat = .98; }
  else if (player.pose === 'sit') { g.set(POSE.sit(t), 14, dt); seat = .43; }
  else if (player.pose === 'floor') { g.set({ ...POSE.sit(t), lt: -1.75, rt: -1.75, ls: 2.3, rs: 2.3, lo2: .55, ro2: .55 }, 14, dt); seat = .1; }
  else if (player.pose === 'agura') { g.set(POSE.agura(t), 14, dt); seat = .1; }
  else if (player.pose === 'seiza') { g.set(POSE.seiza(t), 14, dt); seat = .13; }
  else if (player.pose === 'lie') { g.set({ ...POSE.idle(t), lt: 0, rt: 0 }, 14, dt); roll = -1.53; piv = 0; }
  else if (player.bike) { g.set({ ...POSE.sit(t), lt: -1, rt: -1, tx: .34 + Math.min(.12, v * .012), px: .12, hx: -.3, hy: ride.steer * .6, tz: Math.sin(props.bike.userData.c || 0) * .02 }, 20, dt); seat = seatY - .055; }
  else if (player.air) { g.set({ lt: -.9, rt: .1, ls: 1.1, rs: .7, lu: -2.2, ru: -1.7, lf: -.4, rf: -.5, lo: .5, ro: .4, tx: .1, y: .06 }, 14, dt); if (player.flip > 0) { player.flip = Math.max(0, player.flip - dt * 2.4); roll = (1 - player.flip) * 6.283; } }
  else if (player.pose === 'fish') g.set({ ...POSE.idle(t), ru: -.8, rf: -.55, lu: -.7, lf: -.85, li: .5, ri: .1 }, 12, dt);
  else if (player.pose === 'pray') g.set({ ...POSE.idle(t), ru: -.75, lu: -.75, rf: -1.35, lf: -1.35, ri: .62, li: .62, tx: .25, hx: .15 }, 12, dt);
  else if (player.pose) g.set((POSE[player.pose] || POSE.idle)(t), 12, dt);
  else {
    g.set({ lu: a * .9 + Math.sin(t * 1.6) * .03, lf: -.18 - run * 1.0, lo: .04, li: run * .25 }, 18, dt);
    g.set(F ? { ru: -a * .5 - .5, rf: -1.0, ro: .3, ri: 0 } : net ? { ru: -a * .4 - .3, rf: -1.25, ro: .08, ri: 0 } : player.hold === 'gun' ? { ru: -1.35, rf: -.2, ro: 0, ri: .15 } : player.hold === 'carry' ? { ru: -1.15, rf: -.5, lu: -1.15, lf: -.5, ri: .1, li: .1 } : { ru: -a * .9, rf: -.18 - run, ro: .04, ri: run * .25 }, 18, dt);
    if (v < .3) g.set(F ? { lt: -.3, rt: .25, ls: .4, rs: .3, tx: .15, ty: .3 } : { ty: Math.sin(t * .5) * .06, tx: Math.sin(t * 1.6) * .015, hy: Math.sin(t * .37) * .12 }, F ? 12 : 5, dt);
    if (player.gunT > 0) g.set({ ru: -1.5, rf: -.08, ri: .1, ro: -.02, lu: -1.25, lf: -.55, li: .55, ty: clamp(wrap((player.aimA ?? player.face) - player.face), -1.2, 1.2) + .2 }, 30, dt);
  }
  const gun = A?.s === 'gun' || player.gunT > 0; if (player.gunT > 0) player.gunT -= dt; B.net.visible = net && !player.bike && !player.pose && !F && !player.car; B.rod.visible = player.hold === 'rod'; B.rod.rotation.x = 1.35; B.bat.visible = (F && !gun) || player.hold === 'bat'; B.gun.visible = F && gun; B.gun.rotation.x = 1.57 - (g.c.ru + g.c.rf) - g.c.tx; B.bat.rotation.x = player.fly ? .3 : A ? .25 : -.5;
  if (player.swing > 0) { player.swing = Math.max(0, player.swing - dt * 2.6); const q = 1 - player.swing; g.c.ru = -2.9 + 2.3 * Math.min(1, q * 1.7); g.c.rf = -.2; B.net.rotation.x = 1.5; } else B.net.rotation.x = damp(B.net.rotation.x, .75, 10, dt);
  g.apply(seat); const yaw = player.face + (A?.s === 'spin' ? player.spinA : 0); RQ.setFromEuler(RE.set((player.tilt || 0) + roll, yaw, 0, 'YXZ')); PIV.set(0, -piv, 0).applyQuaternion(RQ); body.position.set(p.x + PIV.x, p.y + player.lift + piv + PIV.y, p.z + PIV.z); body.quaternion.copy(RQ); g.root.position.z = 0;
  if (player.car) { const c = player.car; body.position.set(p.x - Math.sin(c.a) * .5, p.y, p.z - Math.cos(c.a) * .5); }
  if (player.bike) pedal(dt, v, g); else ride.face = player.face;
}

// 自転車：道のかたむきに合わせ、曲がるときは少し倒れ、足はペダル、手はグリップへ
const ride = { steer: 0, lean: 0, pitch: 0, face: 0 }, ankle = new THREE.Vector3(), PF = new THREE.Vector3(0, .25, 1), PH = [new THREE.Vector3(.75, -1, -.35), new THREE.Vector3(-.75, -1, -.35)];
function pedal(dt, v, g) {
  const b = props.bike, p = player.pos, s = Math.sin(player.face), c = Math.cos(player.face), w = Math.atan2(Math.sin(player.face - ride.face), Math.cos(player.face - ride.face)) / Math.max(dt, .004); ride.face = player.face;
  ride.steer = damp(ride.steer, Math.max(-.5, Math.min(.5, w * .9 / Math.max(1.5, v))), 9, dt); ride.lean = damp(ride.lean, -Math.max(-.3, Math.min(.3, w * v * .035)), 6, dt);
  const hy = k => surfaceAt(p.x + s * k, p.z + c * k, p.y + .6).y, yf = hy(.45), yb = hy(-.42); if (!player.air) ride.pitch = damp(ride.pitch, -Math.atan2(yf - yb, .87), 12, dt);
  b.position.set(p.x, (player.air ? p.y : (yf + yb) / 2) + .01, p.z); b.rotation.set(ride.pitch, player.face, ride.lean, 'YXZ'); poseBike(b, v * dt, ride.steer);
  body.position.copy(b.position); body.rotation.copy(b.rotation); g.root.position.z = seatZ; g.root.updateMatrixWorld(true);
  const G = grips(b), foot = new THREE.Quaternion();
  G.feet.forEach((q, i) => { const n = i ? 'r' : 'l', k = .16 + .22 * Math.sin((b.userData.c || 0) + (i ? Math.PI : 0) + .6); ankle.set(q.x * .8, q.y + .062 + Math.max(0, k) * .03, q.z - seatZ - .075); const lw = g.reach('thigh_' + n, 'calf_' + n, 'foot_' + n, ankle, PF); g.setAbs('foot_' + n, lw, foot.setFromAxisAngle(PV, k)); });
  G.hands.forEach((q, i) => { const n = i ? 'r' : 'l'; ankle.set(q.x * .98, q.y + .035, q.z - seatZ - .055); const lw = g.reach('upperarm_' + n, 'lowerarm_' + n, 'hand_' + n, ankle, PH[i]); });
}
const PV = new THREE.Vector3(1, 0, 0);
