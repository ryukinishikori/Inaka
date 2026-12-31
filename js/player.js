// 主人公の男の子とカメラ
import * as THREE from './three.js';
import { Geo } from './geo.js';
import { heightAt, edgeDist, LIMIT } from './terrain.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { input, moveVector } from './input.js';

export const START = { x: -58, z: -10, yaw: -Math.PI / 2 };
export const player = { pos: new THREE.Vector3(START.x, 0, START.z), face: Math.PI / 2, speed: 0, kind: 'grass', phase: 0, onStep: null };
export const cam = { yaw: START.yaw, pitch: .2 };
let limbs, body, dist = 5;
const target = new THREE.Vector3(), vel = { x: 0, z: 0 };

export function buildPlayer(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = g => { const m = new THREE.Mesh(g.build(), mat); m.castShadow = true; return m; };
  const skin = 0xe8b48c, g = new Geo();
  g.box(0xfaf6ea, .4, .46, .24, 0, .82, 0).box(0x3f6fa8, .42, .2, .26, 0, .54, 0);
  g.ball(skin, .21, 0, 1.24, 0, 1).box(0x3a2a20, .36, .24, .24, 0, 1.27, -.11);
  g.box(0x2a2020, .035, .06, .03, -.075, 1.22, .195).box(0x2a2020, .035, .06, .03, .075, 1.22, .195);
  g.cyl(0xe9cf86, .4, .42, .04, 10, 0, 1.38, 0).cyl(0xe9cf86, .17, .22, .16, 8, 0, 1.47, 0).cyl(0xb5432e, .225, .23, .05, 8, 0, 1.42, 0);
  g.cyl(0xb98a4a, .015, .015, 1.5, 4, .1, 1.05, -.2, 0, 0, -.5).cyl(0xeaf4f4, .16, .03, .3, 6, .48, 1.8, -.2, 0, 0, -.5); // 虫取り網
  body = mesh(g);
  const limb = (c1, c2, w, h, x, y) => {
    const m = mesh(new Geo().box(c1, w, h, w, 0, -h / 2, 0).box(c2, w * 1.1, .09, w * 1.6, 0, -h, .03));
    m.position.set(x, y, 0); body.add(m); return m;
  };
  limbs = [limb(skin, 0xc8463a, .13, .44, -.11, .48), limb(skin, 0xc8463a, .13, .44, .11, .48), limb(skin, skin, .1, .38, -.26, 1.0), limb(skin, skin, .1, .38, .26, 1.0)];
  scene.add(body);
}

export function goHome() {
  player.pos.set(START.x, 0, START.z); player.face = Math.PI / 2; cam.yaw = START.yaw; cam.pitch = .2; vel.x = vel.z = 0;
}

export function updatePlayer(dt, camera, active) {
  const k = 2.6 / Math.min(innerWidth, innerHeight);
  cam.yaw -= input.lookX * k; cam.pitch = Math.min(1.2, Math.max(-.55, cam.pitch + input.lookY * k));
  input.lookX = input.lookY = 0;

  const [mx, my] = active ? moveVector() : [0, 0], p = player.pos;
  const amount = Math.hypot(mx, my), top = 7 * (player.kind === 'water' ? .5 : player.kind === 'paddy' ? .6 : 1);
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), e = 1 - Math.exp(-dt * 10);
  vel.x += ((mx * c + my * s) * top - vel.x) * e;
  vel.z += ((-mx * s + my * c) * top - vel.z) * e;
  const px = p.x, pz = p.z;
  p.x += vel.x * dt; p.z += vel.z * dt;
  resolve(p, .35);
  const d = edgeDist(p.x, p.z);
  if (d > LIMIT) { p.x *= LIMIT / d; p.z *= LIMIT / d; }
  const sf = surfaceAt(p.x, p.z, p.y);
  player.kind = sf.kind === 'grass' && Math.abs(p.z + 10) < 2.5 ? 'road' : sf.kind;
  p.y += (sf.y - p.y) * (1 - Math.exp(-dt * 16));
  player.speed = Math.hypot(p.x - px, p.z - pz) / Math.max(dt, .001);

  if (amount > .05) {
    let df = Math.atan2(vel.x, vel.z) - player.face;
    df = Math.atan2(Math.sin(df), Math.cos(df));
    player.face += df * (1 - Math.exp(-dt * 12));
  }
  const old = player.phase;
  player.phase += Math.min(player.speed, 7) * dt * 1.75;
  if (player.speed > .5 && Math.floor(old / Math.PI) !== Math.floor(player.phase / Math.PI)) player.onStep?.(player.kind);
  const sw = Math.sin(player.phase) * Math.min(1, player.speed / 4) * .8;
  limbs[0].rotation.x = sw; limbs[1].rotation.x = -sw; limbs[2].rotation.x = -sw; limbs[3].rotation.x = sw;
  body.position.set(p.x, p.y + Math.abs(sw) * .06, p.z); body.rotation.y = player.face;

  // カメラ：建物や地面にめりこむ手前で止める
  target.set(p.x, p.y + 1.5, p.z);
  const cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp;
  let want = 5;
  for (let t = .6; t <= 5; t += .4) if (blocked(target.x + dx * t, target.y + dy * t, target.z + dz * t)) { want = Math.max(.6, t - .5); break; }
  dist = want < dist ? want : dist + (want - dist) * (1 - Math.exp(-dt * 4));
  body.visible = dist > 1.1;
  camera.position.set(target.x + dx * dist, target.y + dy * dist, target.z + dz * dist);
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + .4);
  camera.lookAt(target.x, target.y + Math.max(0, -dy) * 3, target.z);
}
