// 主人公の男の子とカメラ
import * as THREE from './three.js';
import { model, GEO, MAT } from './assets.js';
import { heightAt, edgeDist, LIMIT } from './terrain.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { input, moveVector } from './input.js';

export const START = { x: -57.5, z: -11.2, yaw: -Math.PI / 2 + .35 };
export const player = { pos: new THREE.Vector3(START.x, 0, START.z), face: Math.PI / 2, speed: 0, kind: 'grass', phase: 0, vy: 0, air: false, fell: 0,
  onStep: null, onLand: null, lock: false, bike: false, pose: null, swing: 0, hold: 'net', bones: null, camDist: 4.6 };
export const cam = { yaw: START.yaw, pitch: .14 };
let body, B, dist = 4.6; const target = new THREE.Vector3(), vel = { x: 0, z: 0 };

export function buildPlayer(scene) {
  const part = (n, x, y, z, p) => { const g = model(n); g.position.set(x, y, z); p.add(g); return g; };
  body = new THREE.Group(); const hips = new THREE.Group(); body.add(hips); const trunk = part('boy_body', 0, 0, 0, hips), head = part('boy_head', 0, 1.12, 0, trunk);
  const leg = s => { const t = part('boy_thigh', s * .068, .59, 0, hips), k = part('boy_shin', 0, -.28, 0, t); return [t, k]; }, arm = s => { const u = part('boy_uparm', s * .168, 1.02, 0, trunk), f = part('boy_forearm', 0, -.2, 0, u); return [u, f]; };
  const [lt, ls] = leg(1), [rt, rs] = leg(-1), [lu, lf] = arm(1), [ru, rf] = arm(-1), net = part('net', 0, -.21, .02, rf), rod = part('rod', 0, -.21, .02, rf); rod.visible = false; net.rotation.x = 1.2;
  B = player.bones = { hips, trunk, head, lt, ls, rt, rs, lu, lf, ru, rf, net, rod, body }; body.scale.setScalar(1.04); scene.add(body);
}
export function goHome() { player.pos.set(START.x, 0, START.z); player.face = Math.PI / 2; cam.yaw = START.yaw; cam.pitch = .14; vel.x = vel.z = player.vy = 0; player.air = false; }
export function jump() { if (player.lock || player.air) return false; player.vy = player.kind === 'water' ? 3.4 : 4.7; player.air = true; player.fell = player.pos.y; return true; }
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));

export function updatePlayer(dt, camera, active) {
  const k = 2.6 / Math.min(innerWidth, innerHeight), p = player.pos;
  cam.yaw -= input.lookX * k; cam.pitch = Math.min(1.2, Math.max(-.6, cam.pitch + input.lookY * k)); input.lookX = input.lookY = 0;
  const [mx, my] = active && !player.lock ? moveVector() : [0, 0], amount = Math.hypot(mx, my);
  const top = (player.bike ? 11 : 6) * (player.kind === 'water' ? .5 : player.kind === 'paddy' ? .55 : 1), s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), e = 1 - Math.exp(-dt * (player.air ? 2.5 : player.bike ? 2.2 : 9));
  if (!player.lock) {
    vel.x += ((mx * c + my * s) * top - vel.x) * e; vel.z += ((-mx * s + my * c) * top - vel.z) * e; const px = p.x, pz = p.z;
    for (let i = 0; i < 2; i++) { p.x += vel.x * dt / 2; p.z += vel.z * dt / 2; resolve(p, player.bike ? .5 : .3); }
    const d = edgeDist(p.x, p.z); if (d > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; }
    const sf = surfaceAt(p.x, p.z, p.y);
    if (player.air) {
      player.vy -= 12.5 * dt; p.y += player.vy * dt; player.fell = Math.max(player.fell, p.y);
      if (p.y <= sf.y && player.vy < 0) { p.y = sf.y; player.air = false; player.kind = sf.kind; player.onLand?.(sf.kind, player.fell - p.y); }
      else if (sf.y < -.8 && p.y < -.72 && player.vy < 0 && !player.splashed) { player.splashed = true; player.onLand?.('dive', player.fell - p.y); }
    } else {
      player.splashed = false; player.kind = sf.kind === 'grass' && Math.abs(p.z + 10) < 2.6 ? 'road' : sf.kind;
      if (p.y - sf.y > .5) { player.air = true; player.vy = 0; player.fell = p.y; } else p.y = damp(p.y, sf.y, 16, dt);
    }
    player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, .001);
    if (amount > .05) { let df = Math.atan2(vel.x, vel.z) - player.face; df = Math.atan2(Math.sin(df), Math.cos(df)); player.face += df * (1 - Math.exp(-dt * (player.bike ? 5 : 11))); }
  } else { player.speed = 0; vel.x = vel.z = 0; }
  animate(dt);
  target.set(p.x, p.y + 1.25, p.z);
  const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp, D = player.camDist + (player.bike ? 1 : 0); let want = D;
  for (let t = .5; t <= D; t += .3) if (blocked(target.x + dx * t, target.y + dy * t, target.z + dz * t)) { want = Math.max(.5, t - .4); break; }
  dist = want < dist ? want : damp(dist, want, 4, dt); body.visible = dist > .8;
  const portrait = innerWidth < innerHeight ? 0 : .35, ox = Math.cos(cam.yaw) * portrait, oz = -Math.sin(cam.yaw) * portrait;
  camera.position.set(target.x + dx * dist + ox, target.y + dy * dist + .15, target.z + dz * dist + oz);
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + (surfaceAt(camera.position.x, camera.position.z, 3).kind === 'paddy' ? 1.15 : .35));
  camera.lookAt(target.x + ox, target.y + .15 + Math.max(0, -dy) * 3, target.z + oz);
}
function animate(dt) {
  const v = Math.min(1, player.speed / 5.5), run = Math.max(0, player.speed - 3) / 3, old = player.phase, p = player.pos, set = (o, x, k = 14) => { o.rotation.x = damp(o.rotation.x, x, k, dt); };
  player.phase += player.speed * dt * (player.bike ? .9 : 1.95);
  if (!player.air && !player.bike && player.speed > .5 && Math.floor(old / Math.PI) !== Math.floor(player.phase / Math.PI)) player.onStep?.(player.kind);
  const a = Math.sin(player.phase), b = Math.cos(player.phase), t = performance.now() / 1000; let y = 0, lean = v * .06 + Math.min(1, run) * .1;
  if (player.pose === 'sit') { for (const l of [B.lt, B.rt]) set(l, -1.5); for (const l of [B.ls, B.rs]) set(l, 1.4); set(B.lu, -.4); set(B.ru, -.4); set(B.lf, -.7); set(B.rf, -.7); y = -.1; lean = 0; }
  else if (player.bike) { set(B.lt, -1.05 + a * .38, 30); set(B.rt, -1.05 - a * .38, 30); set(B.ls, 1.15 - b * .35, 30); set(B.rs, 1.15 + b * .35, 30); set(B.lu, -1.0); set(B.ru, -1.0); set(B.lf, -.25); set(B.rf, -.25); y = .27; lean = .16; }
  else if (player.air) { set(B.lt, -.7); set(B.rt, .15); set(B.ls, .9); set(B.rs, .6); set(B.lu, -2.1); set(B.ru, -1.6); set(B.lf, -.3); set(B.rf, -.3); }
  else {
    const A = v * (.55 + .3 * run); set(B.lt, -a * A, 40); set(B.rt, a * A, 40); set(B.ls, Math.max(0, b * A * 1.3) + v * .12, 40); set(B.rs, Math.max(0, -b * A * 1.3) + v * .12, 40);
    const idle = Math.sin(t * 1.6) * .03; set(B.lu, a * A * .9 + idle, 40); set(B.lf, -.25 - v * .5, 20);
    if (player.pose === 'fish') { set(B.ru, -.85); set(B.rf, -.45); set(B.lu, -.75); set(B.lf, -.8); } else if (player.pose === 'crouch') { set(B.lt, -1.9); set(B.rt, -1.9); set(B.ls, 2.2); set(B.rs, 2.2); set(B.ru, -1.0); set(B.rf, -.3); set(B.lu, -.7); set(B.lf, -.6); y = -.4; lean = .3; } else if (player.pose === 'pray') { set(B.ru, -1.0); set(B.lu, -1.0); set(B.rf, -.75); set(B.lf, -.75); }
    else { set(B.ru, -a * A * .5 - .35, 30); set(B.rf, -1.15, 20); }
    y += Math.abs(b) * v * .035;
  }
  B.net.visible = player.hold === 'net' && !player.bike && !player.pose; B.rod.visible = player.hold === 'rod'; B.rod.rotation.x = 1.35;
  if (player.swing > 0) { player.swing -= dt * 2.6; const q = 1 - player.swing; B.ru.rotation.x = -2.9 + 2.3 * Math.min(1, q * 1.7); B.rf.rotation.x = -.2; B.net.rotation.x = 1.5; } else B.net.rotation.x = damp(B.net.rotation.x, .75, 10, dt);
  B.trunk.rotation.x = damp(B.trunk.rotation.x, lean, 10, dt); B.trunk.rotation.y = a * v * -.08; B.head.rotation.x = -lean * .8; B.hips.position.y = damp(B.hips.position.y, y, 14, dt);
  body.position.set(p.x, p.y, p.z); body.rotation.set(player.tilt || 0, player.face, 0, 'YXZ');
}
