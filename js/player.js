// 主人公の男の子とカメラ
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt, edgeDist, uv, warp, at, fall, waterAt, roadZ, tangent, LIMIT } from './terrain.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { input, moveVector } from './input.js';
import { view } from './view.js';
import { props } from './world.js';
import { poseBike, grips, seatY, seatZ } from './bike.js';

const s0 = at(-58.6, -11.9); export const START = { x: s0.x, z: s0.z, yaw: -Math.PI / 2 + .35 + s0.r };
export const player = { pos: new THREE.Vector3(START.x, 0, START.z), face: Math.PI / 2, speed: 0, kind: 'grass', phase: 0, vy: 0, air: false, fell: 0,
  onStep: null, onLand: null, lock: false, stun: 0, shake: 0, lift: 0, tool: null, bike: false, pose: null, swing: 0, hold: 'net', bones: null, camDist: 4.6 };
export const cam = { yaw: START.yaw, pitch: .14 };
let body, B, dist = 4.6; const target = new THREE.Vector3(), vel = { x: 0, z: 0 };

export function buildPlayer(scene) {
  const rig = player.rig = new Rig('boy'), hand = rig.handR, net = model('net', hand), rod = model('rod', hand); rod.visible = false; net.rotation.x = 1.2;
  body = new THREE.Group(); body.add(rig.root); B = player.bones = { rf: hand, net, rod, body }; scene.add(body);
}
export function goHome() { player.pos.set(START.x, heightAt(START.x, START.z), START.z); player.face = Math.PI / 2; cam.yaw = START.yaw; cam.pitch = .14; vel.x = vel.z = player.vy = 0; player.air = false; }
export function jump() { if (player.lock || player.air) return false; player.vy = player.kind === 'water' ? 3.4 : 4.7; player.air = true; player.fell = player.pos.y; return true; }
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));

export function updatePlayer(dt, camera, active) {
  const k = 2.6 / view.h, p = player.pos;
  cam.yaw -= input.lookX * k; cam.pitch = Math.min(1.2, Math.max(-.6, cam.pitch + input.lookY * k)); input.lookX = input.lookY = 0;
  const [mx, my] = active && !player.lock && player.stun <= 0 ? moveVector() : [0, 0], amount = Math.hypot(mx, my);
  const top = (player.bike ? player.air2 ? 14.5 : 11 : 6) * (player.kind === 'water' ? .5 : player.kind === 'paddy' ? .55 : 1), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), e = 1 - Math.exp(-dt * (player.air ? 2.5 : player.bike ? 2.2 : 9));
  if (!player.lock) {
    vel.x += ((mx * c + my * s) * top - vel.x) * e; vel.z += ((-mx * s + my * c) * top - vel.z) * e; const px = p.x, pz = p.z;
    for (let i = 0; i < 2; i++) { p.x += vel.x * dt / 2; p.z += vel.z * dt / 2; resolve(p, player.bike ? .5 : .3); }
    const d = edgeDist(p.x, p.z); if (d > LIMIT) { const [u, v] = uv(p.x, p.z), q = warp(u * LIMIT / d, v * LIMIT / d); p.x = q[0]; p.z = q[1]; }
    const sf = surfaceAt(p.x, p.z, p.y);
    if (player.air) {
      player.vy -= 12.5 * dt; p.y += player.vy * dt; player.fell = Math.max(player.fell, p.y);
      if (p.y <= sf.y && player.vy < 0) { p.y = sf.y; player.air = false; player.kind = sf.kind; player.onLand?.(sf.kind, player.fell - p.y); }
      else if (sf.kind === 'water' && p.y < waterAt(p.x) && player.vy < 0 && !player.splashed) { player.splashed = true; player.onLand?.('dive', player.fell - p.y); }
    } else {
      player.splashed = false; player.kind = sf.kind === 'grass' && Math.abs(p.z - roadZ(p.x)) * Math.cos(tangent(p.x)) < 2.6 ? 'road' : sf.kind;
      if (p.y - sf.y > .5) { player.air = true; player.vy = 0; player.fell = p.y; } else p.y = damp(p.y, sf.y, 16, dt);
    }
    player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, .001);
    if (amount > .05) { let df = Math.atan2(vel.x, vel.z) - player.face; df = Math.atan2(Math.sin(df), Math.cos(df)); player.face += df * (1 - Math.exp(-dt * (player.bike ? 5 : 11))); }
  } else { player.speed = 0; vel.x = vel.z = 0; }
  if (player.stun > 0) player.stun -= dt; animate(dt);
  target.set(p.x, p.y + 1.25, p.z);
  const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp, D = player.camDist + (player.bike ? 1 : 0); let want = D;
  for (let t = .5; t <= D; t += .3) if (blocked(target.x + dx * t, target.y + dy * t, target.z + dz * t)) { want = Math.max(.5, t - .4); break; }
  dist = want < dist ? want : damp(dist, want, 4, dt); body.visible = dist > .8;
  const side = .35, ox = Math.cos(cam.yaw) * side, oz = -Math.sin(cam.yaw) * side;
  camera.position.set(target.x + dx * dist + ox, target.y + dy * dist + .15, target.z + dz * dist + oz);
  if (player.shake > .004) { const t = performance.now() / 1000, k = player.shake; camera.position.x += Math.sin(t * 47) * k * .5; camera.position.y += Math.sin(t * 61) * k; player.shake *= Math.exp(-dt * 3.2); }
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + (surfaceAt(camera.position.x, camera.position.z, camera.position.y + 3).kind === 'paddy' ? 1.15 : .35));
  camera.lookAt(target.x + ox, target.y + .15 + Math.max(0, -dy) * 3, target.z + oz);
}
function animate(dt) {
  const g = player.rig, p = player.pos, t = performance.now() / 1000, old = g.phase, v = player.speed, step = !player.air && !player.bike && !player.pose && player.stun <= 0; let seat = null;
  if (step) g.walk(dt, v, .72, false);
  if (step && v > .5 && Math.floor(old / Math.PI) !== Math.floor(g.phase / Math.PI)) player.onStep?.(player.kind);
  const net = player.hold === 'net', run = Math.min(1, v / 5.5), a = Math.sin(g.phase) * run;
  if (player.stun > 0) g.set({ ...POSE.float(t), lt: -1.3, rt: -1.1, y: -.05, px: -.25 }, 12, dt);
  else if (player.pose === 'sit') { g.set(POSE.sit(t), 14, dt); seat = .43; }
  else if (player.bike) { g.set({ ...POSE.sit(t), lt: -1, rt: -1, tx: .34 + Math.min(.12, v * .012), px: .12, hx: -.3, hy: ride.steer * .6, tz: Math.sin(props.bike.userData.c || 0) * .02 }, 20, dt); seat = seatY - .055; }
  else if (player.air) g.set({ lt: -.9, rt: .1, ls: 1.1, rs: .7, lu: -2.2, ru: -1.7, lf: -.4, rf: -.5, lo: .5, ro: .4, tx: .1, y: .06 }, 14, dt);
  else if (player.pose === 'fish') g.set({ ...POSE.idle(t), ru: -.8, rf: -.55, lu: -.7, lf: -.85, li: .5, ri: .1 }, 12, dt);
  else if (player.pose === 'pray') g.set({ ...POSE.idle(t), ru: -.75, lu: -.75, rf: -1.35, lf: -1.35, ri: .62, li: .62, tx: .25, hx: .15 }, 12, dt);
  else if (player.pose) g.set((POSE[player.pose] || POSE.idle)(t), 12, dt);
  else {
    g.set({ lu: a * .9 + Math.sin(t * 1.6) * .03, lf: -.18 - run * 1.0, lo: .04, li: run * .25 }, 18, dt);
    g.set(net ? { ru: -a * .4 - .3, rf: -1.25, ro: .08, ri: 0 } : player.hold === 'gun' ? { ru: -1.35, rf: -.2, ro: 0, ri: .15 } : { ru: -a * .9, rf: -.18 - run, ro: .04, ri: run * .25 }, 18, dt);
    if (v < .3) g.set({ ty: Math.sin(t * .5) * .06, tx: Math.sin(t * 1.6) * .015, hy: Math.sin(t * .37) * .12 }, 5, dt);
  }
  B.net.visible = net && !player.bike && !player.pose; B.rod.visible = player.hold === 'rod'; B.rod.rotation.x = 1.35;
  if (player.swing > 0) { player.swing -= dt * 2.6; const q = 1 - player.swing; g.c.ru = -2.9 + 2.3 * Math.min(1, q * 1.7); g.c.rf = -.2; B.net.rotation.x = 1.5; } else B.net.rotation.x = damp(B.net.rotation.x, .75, 10, dt);
  g.apply(seat); body.position.set(p.x, p.y + player.lift, p.z); body.rotation.set(player.tilt || 0, player.face, 0, 'YXZ'); g.root.position.z = 0;
  if (player.bike) pedal(dt, v, g); else ride.face = player.face;
}

// 自転車：道のかたむきに合わせ、曲がるときは少し倒れ、足はペダル、手はグリップへ
const ride = { steer: 0, lean: 0, pitch: 0, face: 0 }, ankle = new THREE.Vector3(), PF = new THREE.Vector3(0, .25, 1), PH = [new THREE.Vector3(.75, -1, -.35), new THREE.Vector3(-.75, -1, -.35)];
function pedal(dt, v, g) {
  const b = props.bike, p = player.pos, s = Math.sin(player.face), c = Math.cos(player.face), w = Math.atan2(Math.sin(player.face - ride.face), Math.cos(player.face - ride.face)) / Math.max(dt, .004); ride.face = player.face;
  ride.steer = damp(ride.steer, Math.max(-.5, Math.min(.5, w * .9 / Math.max(1.5, v))), 9, dt); ride.lean = damp(ride.lean, -Math.max(-.3, Math.min(.3, w * v * .035)), 6, dt);
  const hy = k => surfaceAt(p.x + s * k, p.z + c * k, p.y + .6).y, yf = hy(.45), yb = hy(-.42); if (!player.air) ride.pitch = damp(ride.pitch, -Math.atan2(yf - yb, .87), 12, dt);
  b.position.set(p.x, (player.air ? p.y : (yf + yb) / 2) + (player.kind === 'road' ? -.012 : .01), p.z); b.rotation.set(ride.pitch, player.face, ride.lean, 'YXZ'); poseBike(b, v * dt, ride.steer);
  body.position.copy(b.position); body.rotation.copy(b.rotation); g.root.position.z = seatZ; g.root.updateMatrixWorld(true);
  const G = grips(b), foot = new THREE.Quaternion();
  G.feet.forEach((q, i) => { const n = i ? 'r' : 'l', k = .16 + .22 * Math.sin((b.userData.c || 0) + (i ? Math.PI : 0) + .6); ankle.set(q.x * .8, q.y + .062 + Math.max(0, k) * .03, q.z - seatZ - .075); const lw = g.reach('thigh_' + n, 'calf_' + n, 'foot_' + n, ankle, PF); g.setAbs('foot_' + n, lw, foot.setFromAxisAngle(PV, k)); });
  G.hands.forEach((q, i) => { const n = i ? 'r' : 'l'; ankle.set(q.x * .98, q.y + .035, q.z - seatZ - .055); const lw = g.reach('upperarm_' + n, 'lowerarm_' + n, 'hand_' + n, ankle, PH[i]); });
}
const PV = new THREE.Vector3(1, 0, 0);
