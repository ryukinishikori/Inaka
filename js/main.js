// ゲーム全体の流れ
import * as THREE from './three.js';
import { buildTerrain } from './terrain.js';
import { buildWorld, updateWorld, quality } from './world.js';
import { buildPlayer, updatePlayer, goHome, player, cam } from './player.js';
import { resetInput } from './input.js';
import { buildSky, updateTime, clockText, time } from './daynight.js';
import * as audio from './audio.js';
import { buildMemories, updateMemories, SPOTS } from './memories.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1000);
scene.fog = new THREE.Fog(0xcfe8f0, 90, 470);
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x9a9a68, 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .12; sun.shadow.bias = -.0008;
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 240 });
scene.add(sun, sun.target, hemi);

let ratio = Math.min(devicePixelRatio, 1.75);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < h ? 72 : 56; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

buildTerrain(scene);
buildWorld(scene);
buildSky(scene, sun, hemi);
buildPlayer(scene);
buildMemories(scene);
player.onStep = audio.footstep;

// 重いスマホでは、画質 → 影 → 草の距離 の順に自動で軽くする
const steps = [() => { ratio = Math.min(ratio, 1.3); resize(); }, () => { sun.castShadow = false; }, () => { ratio = Math.min(ratio, 1); quality.far = .6; resize(); }];
const perf = { t: 0, n: 0, lock: false };
function watchSpeed(real) {
  if (real > .5) { perf.t = perf.n = 0; return; }   // 別アプリから戻ったときなどは数えない
  perf.t += real; perf.n++;
  if (perf.t < 3) return;
  if (perf.n / perf.t < 32 && steps.length && !perf.lock) steps.shift()();
  perf.t = perf.n = 0;
}

let playing = false, bookOpen = false, last = performance.now(), clock = '';
$('msg').textContent = 'タップして はじめる';
$('title').addEventListener('click', () => {
  audio.startAudio(); playing = true; resetInput(); perf.t = perf.n = 0; $('title').classList.add('off');
});
const book = open => { bookOpen = open; $('book').hidden = !open; resetInput(); };
$('bookBtn').addEventListener('click', () => playing && book(!bookOpen));
$('closeBtn').addEventListener('click', () => book(false));
$('homeBtn').addEventListener('click', () => { goHome(); book(false); });
const muteLabel = () => { $('muteBtn').textContent = audio.isMuted() ? '音 オフ' : '音 オン'; };
$('muteBtn').addEventListener('click', () => { audio.toggleMute(); audio.startAudio(); muteLabel(); }); muteLabel();
document.addEventListener('visibilitychange', () => { resetInput(); document.hidden ? audio.pauseAudio() : audio.resumeAudio(); });
addEventListener('pointerup', audio.resumeAudio);   // iPhoneで音が止まったとき、触れば戻る

function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000, dt = Math.min(.05, Math.max(0, real)); last = now;
  updatePlayer(dt, camera, playing && !bookOpen);
  updateTime(playing && !bookOpen ? Math.min(real, .25) : 0, now / 1000, player.pos, camera, renderer.domElement.height);
  updateWorld(now / 1000, camera, player.pos, time.night < .3);
  if (playing && !bookOpen) updateMemories(now / 1000);
  if (playing) { audio.updateAudio(dt, player.pos); watchSpeed(real); }
  const c = clockText(); if (c !== clock) $('clock').textContent = clock = c;
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__game = { player, cam, renderer, scene, camera, time, perf, audio, SPOTS };   // 動作確認用
