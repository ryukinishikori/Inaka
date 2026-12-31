// ゲーム全体の流れ
import * as THREE from './three.js';
import { loadAssets } from './assets.js';
import { quality } from './ground.js';
import { buildWorld, updateWorld } from './world.js';
import { buildPlayer, updatePlayer, goHome, player, cam } from './player.js';
import { resetInput } from './input.js';
import { view, onLayout, goLandscape } from './view.js';
import { buildSky, updateTime, clockText, time } from './daynight.js';
import { heightAt } from './terrain.js';
import * as audio from './audio.js';
import { buildMemories, updateMemories, SPOTS, isFound, setOnFound } from './memories.js';
import * as play from './play.js';
import { BUGS, bugsLive } from './bugs.js';
import * as events from './events.js';
import { npcs, cars } from './villagers.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .84;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 1000);
scene.fog = new THREE.FogExp2(0xcfe8f0, .0019);
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x9a9a68, 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .12; sun.shadow.bias = -.0008;
Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 10, far: 240 });
scene.add(sun, sun.target, hemi);

let ratio = Math.min(devicePixelRatio, 2);
function resize() {
  const { w, h } = view;
  renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = 56; camera.updateProjectionMatrix();
}
onLayout(resize);

await loadAssets(k => { $('msg').textContent = `よみこみ中… ${Math.round(k * 100)}%`; });
buildWorld(scene);
buildSky(scene, sun, hemi);
buildPlayer(scene);
play.initPlay(scene, camera);
buildMemories(scene);
player.onStep = audio.footstep;

// 重いスマホでは、画質 → 影 → 草の距離 の順に自動で軽くする
const steps = [() => { ratio = Math.min(ratio, 1.3); resize(); }, () => { sun.castShadow = false; }, () => { ratio = Math.min(ratio, 1); quality.grass = .5; resize(); }, () => { quality.grass = .25; quality.tree = .6; ratio = Math.min(ratio, .75); resize(); }];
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
// 手帳
let tab = 'mem';
function renderBook() {
  const rows = [], add = (ok, name, text) => rows.push([ok, name, text]), L = play.log;
  if (tab === 'mem') for (const s of SPOTS) isFound(s.id) ? add(1, s.name, s.text.replace('\n', '')) : add(0, '？？？', s.hint);
  if (tab === 'bug') for (const [k, b] of Object.entries(BUGS)) L.bugs[k] ? add(1, `${b.name}　×${L.bugs[k]}`, b.note) : add(0, '？？？', { tree: '木にとまっている', air: '飛んでいる', ground: '草むらにいる' }[b.where]);
  if (tab === 'fish') for (const [k, f] of Object.entries(play.FISH)) L.fish[k] ? add(1, `${f.name}　×${L.fish[k][0]}`, `いちばん大きいの　${L.fish[k][1]}cm`) : add(0, '？？？', k === 'zari' ? '田んぼのわきの用水路に' : k === 'namazu' ? '夜の川に' : '川のどこかに');
  if (tab === 'fun') { const rec = { stone: v => `さいこう ${v}回`, seed: v => `さいこう ${v.toFixed(2)}m`, swing: v => `さいこう ${v}度` }; for (const [k, t] of Object.entries(play.FUN)) add(L.fun[k], (L.fun[k] ? '◎ ' : '・ ') + t, L.best[k] ? rec[k](L.best[k]) : ''); }
  $('list').replaceChildren(...rows.map(([ok, n, t]) => { const li = document.createElement('li'); if (ok) { const b = document.createElement('b'); b.textContent = n; li.append(b); if (t) li.append(document.createElement('br'), t); } else { li.className = 'no'; li.textContent = n + (t ? '　' + t : ''); } return li; }));
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  $('count').textContent = `${SPOTS.filter(s => isFound(s.id)).length}/${SPOTS.length}`;
}
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => { tab = b.dataset.t; renderBook(); $('list').scrollTop = 0; }));
setOnFound(renderBook); play.setOnLog(renderBook); renderBook();
const press = (id, down, up) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); if (!playing || bookOpen) return; try { b.setPointerCapture(e.pointerId); } catch { /* 無視 */ } audio.resumeAudio(); down(); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => up?.()); b.addEventListener('contextmenu', e => e.preventDefault()); };
press('act', play.act, play.actUp); press('sub', play.sub);
addEventListener('keydown', e => { if (e.repeat || !playing || bookOpen) return; if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); play.act(); } if (e.code === 'Space') { e.preventDefault(); play.sub(); } });
addEventListener('keyup', e => { if (e.code === 'KeyE' || e.code === 'Enter') play.actUp(); });
const book = open => { bookOpen = open; $('book').hidden = !open; resetInput(); };
$('bookBtn').addEventListener('click', () => playing && book(!bookOpen));
$('closeBtn').addEventListener('click', () => book(false));
$('homeBtn').addEventListener('click', () => { play.cancelMode(); player.bike = false; goHome(); book(false); });
const muteLabel = () => { $('muteBtn').textContent = audio.isMuted() ? '音 オフ' : '音 オン'; };
$('muteBtn').addEventListener('click', () => { audio.toggleMute(); audio.startAudio(); muteLabel(); }); muteLabel();
document.addEventListener('visibilitychange', () => { resetInput(); document.hidden ? audio.pauseAudio() : audio.resumeAudio(); });
addEventListener('pointerup', audio.resumeAudio);   // iPhoneで音が止まったとき、触れば戻る

function tick(dt, real, now) {
  updatePlayer(dt, camera, playing && !bookOpen);
  updateTime(playing && !bookOpen && !events.busy() ? Math.min(real, .25) : 0, now / 1000, player.pos, camera, renderer.domElement.height);
  updateWorld(now / 1000, camera, player.pos);
  if (playing && !bookOpen) updateMemories(now / 1000);
  play.updatePlay(dt, now / 1000, camera, renderer.domElement.height, playing && !bookOpen);
  if (playing) { audio.updateAudio(dt, player.pos); watchSpeed(real); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - last) / 1000, dt = Math.min(.05, Math.max(0, real)); last = now;
  tick(dt, real, now);
  const c = clockText(); if (c !== clock) $('clock').textContent = clock = c;
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.__game = { tick,  H: heightAt, player, cam, renderer, scene, camera, time, perf, audio, SPOTS, play, bugsLive, events, npcs, cars };   // 動作確認用
