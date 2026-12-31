// ゲーム全体の流れ
import * as THREE from './three.js';
import { buildTerrain } from './terrain.js';
import { buildWorld, updateWorld } from './world.js';
import { buildPlayer, updatePlayer, player, cam } from './player.js';
import { resetInput } from './input.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1000);
scene.background = new THREE.Color(0xa8d8f0);
scene.fog = new THREE.Fog(0xcfe8f0, 90, 460);
const sun = new THREE.DirectionalLight(0xfff2d8, 2.4); sun.position.set(60, 90, 40); scene.add(sun);
scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x9a9a68, 1.7));

let ratio = Math.min(devicePixelRatio, 1.75);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 72 : 56; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

buildTerrain(scene);
buildWorld(scene);
buildPlayer(scene);

let playing = false, last = performance.now();
$('msg').textContent = 'タップして はじめる';
$('title').addEventListener('click', () => { playing = true; resetInput(); $('title').classList.add('off'); });

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  updatePlayer(dt, camera, playing);
  updateWorld(now / 1000, camera);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__game = { player, cam, renderer };
