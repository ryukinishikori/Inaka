// ゲーム全体の流れ
import * as THREE from './three.js';
import { loadAssets, DATA, captureEnv } from './assets.js';
import { quality } from './ground.js';
import { buildWorld, updateWorld } from './world.js';
import { buildPlayer, updatePlayer, goHome, player, cam } from './player.js';
import { resetInput } from './input.js';
import { view, onLayout, goLandscape } from './view.js';
import { buildSky, updateTime, clockText, time } from './daynight.js';
import { heightAt } from './terrain.js';
import { surfaceAt } from './physics.js';
import * as audio from './audio.js';
import { buildMemories, updateMemories, SPOTS, setOnFound } from './memories.js';
import * as play from './play.js';
import { bugsLive } from './bugs.js';
import * as events from './events.js';
import { npcs, who } from './villagers.js';
import { cars, train, mine } from './traffic.js';
import { ROOMS, room, goIn, goOut, setRoom } from './rooms.js';
import { life, pace, saveLife } from './store.js';
import { initHud } from './hud.js';
import { props } from './world.js';
import * as diary from './diary.js';
import { ICON } from './ui.js';
import { initPost, draw, look, GRADE } from './post.js';

const $ = id => document.getElementById(id);
// 画面を不透明で作る（葉のふちをなめらかにする処理で、背景が透けないように）
const gl = $('c').getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
if (!gl) throw new Error('WebGL2 が使えません');
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), context: gl, antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// 写真のように、明るい所がゆっくり白くなる色づくり（AgX）。仕上げ処理を切ったときも 同じ色にする
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', GRADE + 'vec3 CustomToneMapping( vec3 color ) { return gradeN(color); }');
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.27; initPost(renderer);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1000);
scene.fog = new THREE.FogExp2(0xcfe8f0, .0019);
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x9a9a68, 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.normalBias = .045; sun.shadow.bias = -.00012;
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 260 });
scene.add(sun, sun.target, hemi);

let ratio = Math.min(devicePixelRatio, 2);
function resize() {
  const { w, h } = view;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = 56; camera.updateProjectionMatrix();
}
onLayout(resize);

await loadAssets(k => { $('msg').textContent = `よみこみ中… ${Math.round(k * 100)}%`; });
buildWorld(scene, DATA.land);
buildSky(scene, sun, hemi);
buildPlayer(scene); goHome(); initHud();
play.initPlay(scene, camera);
{ camera.position.set(-8, 8, 30); updateTime(0, 0, player.pos, camera, 500); sun.target.position.set(-8, 0, 8); sun.position.set(-40, 100, 60); captureEnv(renderer, scene, -8, 7, 8); }
buildMemories(scene);
player.onStep = audio.footstep;

// 重いスマホでは、草 → 細かさ → 影 の順に自動で軽くする
const shadowSize = n => { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; };
const steps = [() => { quality.grass = .6; shadowSize(2048); look.mirror = false; }, () => { ratio = Math.min(ratio, 1.5); resize(); }, () => { quality.grass = .35; quality.tree = .7; shadowSize(1024); look.ao = false; }, () => { ratio = Math.min(ratio, 1.2); resize(); look.bloom = false; }, () => { sun.castShadow = false; look.on = false; quality.grass = .2; quality.tree = .5; ratio = Math.min(ratio, 1); resize(); }];
const perf = { t: 0, n: 0, lock: false };
function watchSpeed(real) {
  if (real > 1.5) { perf.t = perf.n = 0; return; }   // 別アプリから戻ったときなどは数えない
  perf.t += real; perf.n++;
  if (perf.t < 3) return;
  if (perf.n / perf.t < 32 && steps.length && !perf.lock) steps.shift()();
  perf.t = perf.n = 0;
}

let playing = false, bookOpen = false, last = performance.now(), clock = '';
$('msg').textContent = 'タップして はじめる';
$('title').addEventListener('click', () => {
  audio.startAudio(); goLandscape(); playing = true; resetInput(); perf.t = perf.n = 0; $('title').classList.add('off');
});
diary.initDiary(play); setOnFound(diary.check); diary.onShow(v => { bookOpen = v; resetInput(); });
$('bookBtn').insertAdjacentHTML('afterbegin', ICON.book);
const press = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (!playing || bookOpen) return; try { b.setPointerCapture(e.pointerId); } catch { /* 無視 */ } audio.resumeAudio(); down(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => up?.()); b.addEventListener('contextmenu', e => e.preventDefault()); };
press('act', play.act, play.actUp); press('sub', play.sub, play.subUp); press('b3', play.dodge); press('b4', play.special);
addEventListener('keydown', e => { if (e.repeat || !playing || bookOpen) return; if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); play.act(); } if (e.code === 'Space') { e.preventDefault(); play.sub(); } if (e.code === 'ShiftLeft' || e.code === 'KeyQ') play.dodge(); if (e.code === 'KeyR') play.special(); });
addEventListener('keyup', e => { if (e.code === 'KeyE' || e.code === 'Enter') play.actUp(); });
$('bookBtn').addEventListener('click', () => playing && diary.show(!bookOpen));
$('homeBtn').addEventListener('click', () => { diary.show(false); if (events.busy() || play.fainted()) return; play.cancelMode(); play.leave(); setRoom(null); goHome(); });
$('gmQuit').addEventListener('click', () => play.cancelMode());
const muteLabel = () => { $('muteBtn').innerHTML = audio.isMuted() ? ICON.off : ICON.on; };
$('muteBtn').addEventListener('click', () => { audio.toggleMute(); audio.startAudio(); muteLabel(); }); muteLabel();
document.addEventListener('visibilitychange', () => { resetInput(); document.hidden ? audio.pauseAudio() : audio.resumeAudio(); });
addEventListener('pointerup', audio.resumeAudio);   // iPhoneで音が止まったとき、触れば戻る

function tick(dt, real, now) {
  updatePlayer(dt, camera, playing && !bookOpen);
  const film = events.cine(camera, dt); updateTime(playing && !bookOpen && !events.busy() && !play.inGame() ? Math.min(real, .25) : 0, now / 1000, player.pos, camera, renderer.domElement.height);
  updateWorld(now / 1000, camera, film ? camera.position : player.pos);
  if (playing && !bookOpen) updateMemories(now / 1000);
  play.updatePlay(dt, now / 1000, camera, renderer.domElement.height, playing && !bookOpen);
  if (playing) { audio.updateAudio(dt, player.pos); watchSpeed(real); }
}
function paintFrame(now = 0) { look.inside = player.pos.x > 900; draw(scene, camera, now / 1000); }
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000, dt = Math.min(.05, Math.max(0, real)); last = now;
  const h0 = time.hour; tick(dt * pace.step(real), real, now); if (h0 >= 28 && time.hour < 6) { diary.newDay(); life.day++; saveLife(); }
  const c = clockText(); if (c !== clock) $('clock').textContent = clock = c;
  paintFrame(now); diary.snap(renderer.domElement);
}
requestAnimationFrame(frame);
window.__game = { paintFrame, look, S: (x, z) => surfaceAt(x, z, 90).y, setRoomT: setRoom, tick, H: heightAt, player, cam, renderer, scene, camera, time, perf, audio, diary, SPOTS, play, bugsLive, events, npcs, who, cars, train, mine, life, room, ROOMS, goIn, goOut, pace, get bikeObj() { return props.bike; } };   // 動作確認用
