// ゲーム全体の流れ
import * as THREE from './three.js';
import { later, stepTimers } from './timer.js';
import { beginStart } from './start.js';
import { comeBack, updateResume, label as lastAt } from './resume.js';
import { loadAssets, loadLate, DATA, captureEnv } from './assets.js';
import { quality } from './ground.js';
import { buildCityTex } from './citytex.js';
import { buildWorld, updateWorld, thin } from './world.js';
import { buildPlayer, updatePlayer, goHome, player, cam } from './player.js';
import { resetInput } from './input.js';
import { initTitle, updateTitle, endTitle } from './title.js';
import { view, onLayout, goLandscape } from './view.js';
import { buildSky, updateTime, clockText, time } from './daynight.js';
import { initOmen, updateOmen } from './omen.js';
import { heightAt, indoors } from './terrain.js';
import { surfaceAt, blocked } from './physics.js';
import * as audio from './audio.js';
import { buildMemories, updateMemories, SPOTS, setOnFound } from './memories.js';
import * as play from './play.js';
import { kimo } from './kimo.js';
import { bugsLive } from './bugs.js';
import * as events from './events.js';
import { npcs, who } from './villagers.js';
import { cars, train, mine } from './traffic.js';
import { ROOMS, room, goIn, goOut, setRoom } from './rooms.js';
import { life, pace, saveLife, work, LS, dayOf } from './store.js';
import { tip } from './hints.js';
import { setOpt } from './options.js';
import { devTown, openTown } from './city.js';
import { openMap } from './mapui.js';
import { initHud } from './hud.js';
import { once, knows } from './learn.js';
import { initRuby } from './ruby.js';
import { props } from './world.js';
import * as diary from './diary.js';
import { ICON } from './ui.js';
import { winOpen, onWin } from './win.js';
import { pumpSketch } from './pencil.js';
import { openMenu, initMenu } from './menu.js';
import { isReg } from './zukan.js';
import { initPost, draw, look, GRADE } from './post.js';

const $ = id => document.getElementById(id);
// 画面を不透明で作る（葉のふちをなめらかにする処理で、背景が透けないように）
const gl = $('c').getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'default' });
if (!gl) throw new Error('WebGL2 が使えません');
// メモリが 足りなくて 描画が 止められたら、記録を しまい、画質を 1つ 下げて 開きなおす
window.natsuLost = () => {
  const s = Number(sessionStorage.getItem('natsu-lost')) || 0;
  if (s > 3) {
    $('title').classList.remove('off');
    $('msg').textContent = 'メモリが 足りないようです。ほかの アプリや タブを とじて、開きなおしてください。';
    return;
  }
  sessionStorage.setItem('natsu-lost', s + 1);
  LS.set('natsu-q', Math.min(4, Math.max(2, LS.get('natsu-q', 2) | 0) + 1));
  dispatchEvent(new Event('pagehide'));
  setTimeout(() => location.reload(), 500);
};
window.natsuGl = gl;
$('c').addEventListener('webglcontextlost', e => {
  e.preventDefault();
  window.natsuLost();
});
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), context: gl, antialias: true });
renderer.debug.checkShaderErrors = !!window.NATSU_DEBUG; // 点検の ときだけ くわしく 調べる（ふだんは 起動を 速く）
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// 写真のように、明るい所がゆっくり白くなる色づくり（AgX）。仕上げ処理を切ったときも 同じ色にする
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
  'vec3 CustomToneMapping( vec3 color ) { return color; }',
  GRADE + 'vec3 CustomToneMapping( vec3 color ) { return gradeN(color); }'
);
renderer.toneMapping = THREE.CustomToneMapping;
renderer.toneMappingExposure = 1.27;
initPost(renderer);
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(60, 1, 0.3, 1000);
scene.fog = new THREE.FogExp2(0xcfe8f0, 0.0019);
const sun = new THREE.DirectionalLight(0xffffff, 2),
  hemi = new THREE.HemisphereLight(0xffffff, 0x9a9a68, 1.7);
sun.castShadow = true;
sun.shadow.mapSize.set(3072, 3072);
sun.shadow.normalBias = 0.045;
sun.shadow.bias = -0.00012;
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 10, far: 260 });
scene.add(sun, sun.target, hemi);

let ratio = Math.min(devicePixelRatio, 2);
function resize() {
  const { w, h } = view;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = 56;
  camera.updateProjectionMatrix();
}
onLayout(resize);

await loadAssets(k => {
  $('msg').textContent = `よみこみ中… ${Math.round(k * 100)}%`;
});
buildCityTex();
buildWorld(scene, DATA.land);
buildSky(scene, sun, hemi);
initOmen(scene);
buildPlayer(scene);
goHome();
initHud();
initRuby();
play.initPlay(scene, camera);
{
  camera.position.set(-8, 8, 30);
  updateTime(0, 0, player.pos, camera, 500);
  sun.target.position.set(-8, 0, 8);
  sun.position.set(-40, 100, 60);
  captureEnv(renderer, scene, -8, 7, 8);
}
buildMemories(scene);
player.onStep = audio.footstep;
audio.setEar(() => cam.yaw);

// 重いスマホでは、草 → 細かさ → 影 の順に自動で軽くする
const shadowSize = n => {
  sun.shadow.mapSize.set(n, n);
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
};
let level = 0;
const steps = [
  () => {
    quality.grass = 0.7;
    shadowSize(2048);
  },
  () => {
    ratio = Math.min(ratio, 1.5);
    resize();
  },
  () => {
    look.mirror = false;
    quality.grass = 0.35;
    quality.tree = 0.7;
    shadowSize(1024);
    look.ao = false;
  },
  () => {
    ratio = Math.min(ratio, 1.2);
    resize();
    look.bloom = false;
  },
  () => {
    sun.castShadow = false;
    look.on = false;
    quality.grass = 0.2;
    quality.tree = 0.5;
    ratio = Math.min(ratio, 1);
    resize();
  }
];
// 熱くならないように：ふだんは 1秒に30コマ。画面を 見ていないときは もっと 休む
const eco = { fps: LS.get('natsu-fps', 30) === 60 ? 60 : 30, t: 0, n: 0, px: 0, pz: 0 },
  cap = () =>
    bookOpen || winOpen() ? 12 : !playing ? 20 : eco.t > 50 && !events.busy() && !play.inGame() ? 12 : eco.fps;
for (const t of ['pointerdown', 'pointermove', 'keydown'])
  addEventListener(
    t,
    () => {
      eco.t = 0;
    },
    { passive: true }
  );
const perf = { t: 0, n: 0, lock: false };
function watchSpeed(real) {
  if (real > 1.5) {
    perf.t = perf.n = 0;
    return;
  } // 別アプリから戻ったときなどは数えない
  perf.t += real;
  perf.n++;
  if (perf.t < 3) return;
  if (perf.n / perf.t < eco.fps * 0.74 && level < steps.length && !perf.lock) steps[level++]();
  perf.t = perf.n = 0;
}

function setQuality(n) {
  Object.assign(quality, { grass: 1, tree: 1 });
  Object.assign(look, { on: true, mirror: true, ao: true, bloom: true });
  sun.castShadow = true;
  ratio = Math.min(devicePixelRatio, 2);
  shadowSize(3072);
  level = 0;
  while (level < n) steps[level++]();
  if (!n) resize();
  LS.set('natsu-q', n);
}
setQuality(Math.min(4, Math.max(0, LS.get('natsu-q', 2) | 0)));
let playing = false,
  bookOpen = false,
  last = performance.now(),
  clock = '';
initTitle(scene);
requestAnimationFrame(() => requestAnimationFrame(() => $('title').classList.remove('load')));
setTimeout(loadLate, 400);
$('msg').textContent = lastAt() ? 'タップして つづきから' : 'タップして はじめる';
if (lastAt()) $('msg').insertAdjacentHTML('beforeend', `<small>${lastAt()}</small>`);
$('title').addEventListener('click', () => {
  audio.startAudio();
  goLandscape();
  playing = true;
  endTitle();
  if (!comeBack()) goHome();
  $('app').classList.remove('titling');
  resetInput();
  perf.t = perf.n = 0;
  $('title').classList.add('off');
  later(0.8, beginStart);
});
diary.initDiary(play);
setOnFound(diary.check);
diary.onShow(v => {
  bookOpen = v;
  resetInput();
});
onWin(() => resetInput());
for (const [id, k] of [
  ['bookBtn', 'book'],
  ['bagBtn', 'bag'],
  ['zukBtn', 'zukan'],
  ['menuBtn', 'menu']
])
  $(id).insertAdjacentHTML('afterbegin', ICON[k]);
$('stamp').firstChild.innerHTML = ICON.book;
for (const b of document.querySelectorAll('.drv button')) b.innerHTML = ICON.arrow;
// 2回 ひらいた ボタンは、名前を かくして 絵だけに する
const label = (id, n = 2) => $(id).classList.toggle('known', knows('btn:' + id, n));
const learnBtn = id => {
  once('btn:' + id, 2);
  label(id);
};
for (const id of ['bagBtn', 'zukBtn', 'bookBtn', 'menuBtn']) label(id);
const open = f => e => {
  if (playing && !bookOpen && !winOpen() && !events.canRush() && !play.fainted()) {
    audio.startAudio();
    learnBtn(e.currentTarget.id);
    f();
  }
};
$('bagBtn').addEventListener(
  'click',
  open(() => play.openBag())
);
$('zukBtn').addEventListener(
  'click',
  open(() => play.openZukan())
);
$('menuBtn').addEventListener(
  'click',
  open(() => openMenu())
);
const home = () => {
  if (events.busy() || play.fainted()) return;
  play.cancelMode();
  play.leave();
  setRoom(null);
  goHome();
};
initMenu({
  muted: audio.isMuted,
  mute: () => {
    audio.toggleMute();
    audio.startAudio();
  },
  home,
  quality: setQuality,
  q: () => level,
  fps: v => {
    if (v) {
      eco.fps = v;
      LS.set('natsu-fps', v);
      perf.t = perf.n = 0;
    }
    return eco.fps;
  },
  stop: () => {
    play.cancelMode();
    play.leave();
  },
  isReg,
  mark: play.markGot,
  fall: play.fallPoint,
  news: play.oldNews
});
play.initHints(() => [...play.askList(), ...diary.todo()]);
const press = (id, down, up) => {
  const b = $(id);
  b.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!playing || bookOpen || winOpen()) return;
    try {
      b.setPointerCapture(e.pointerId);
    } catch {
      /* 無視 */
    }
    audio.resumeAudio();
    down();
  });
  for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => up?.());
  b.addEventListener('contextmenu', e => e.preventDefault());
};
press('act', play.hit, play.actUp);
press('go', play.go);
press('sub', play.sub, play.subUp);
press('b3', play.dodge);
press('b4', play.special);
press('b5', play.snackNow);
addEventListener('keydown', e => {
  if (e.repeat || !playing || bookOpen || winOpen()) return;
  if (e.code === 'KeyE' || e.code === 'Enter') {
    e.preventDefault();
    play.act();
  }
  if (e.code === 'Space') {
    e.preventDefault();
    play.sub();
  }
  if (e.code === 'ShiftLeft' || e.code === 'KeyQ') play.dodge();
  if (e.code === 'KeyR') play.special();
  if (e.code === 'KeyF') play.snackNow();
  if (e.code === 'KeyX') play.hit();
});
addEventListener('keyup', e => {
  if (['KeyE', 'Enter', 'KeyX'].includes(e.code)) play.actUp();
});
$('bookBtn').addEventListener('click', () => {
  if (!playing || winOpen()) return;
  learnBtn('bookBtn');
  diary.show(!bookOpen);
});
$('homeBtn').addEventListener('click', () => {
  diary.show(false);
  home();
});
$('gmQuit').addEventListener('click', () => play.cancelMode());
document.addEventListener('visibilitychange', () => {
  resetInput();
  document.hidden ? audio.pauseAudio() : audio.resumeAudio();
});
addEventListener('pointerup', audio.resumeAudio); // iPhoneで音が止まったとき、触れば戻る

const filmCam = new THREE.Vector3();
let fcOn = false;
function tick(dt, real, now) {
  const go = playing && !bookOpen && !winOpen();
  if (winOpen()) dt = 0;
  if (go) stepTimers(Math.min(real, 0.25));
  updatePlayer(dt, camera, go);
  if (!playing) updateTitle(dt, camera);
  const mv = play.filming();
  if (mv && fcOn) camera.position.copy(filmCam);
  fcOn = mv; // 映像の あいだは、空や 遠くの 山も 映像の カメラに あわせる
  const film = events.cine(camera, dt);
  const h0 = time.hour;
  updateTime(
    go && !events.busy() && !play.inGame() ? Math.min(real, 0.25) : 0,
    now / 1000,
    player.pos,
    camera,
    renderer.domElement.height
  );
  if (h0 >= 28 && time.hour < 6) {
    life.day++;
    events.newDay();
    diary.newDay();
    saveLife();
  }
  updateOmen(dt, now / 1000, camera, player.pos.x > 900);
  thin.raid = events.busy();
  updateWorld(now / 1000, camera, film || mv ? camera.position : player.pos);
  if (go) {
    updateMemories(now / 1000);
    work(Math.min(real, 0.25));
    updateResume(real, play.calm());
  }
  play.updatePlay(dt, now / 1000, camera, renderer.domElement.height, go);
  if (mv) filmCam.copy(camera.position);
  camera.updateMatrixWorld();
  events.updateHud(dt, now / 1000, camera);
  if (playing) {
    audio.updateAudio(dt, player.pos);
    watchSpeed(real);
  }
}
function paintFrame(now = 0) {
  look.inside = indoors(player.pos.x);
  look.away = player.pos.x > 900;
  draw(scene, camera, now / 1000);
}
// 絵日記の 絵は、ぼくが ちゃんと 写る ところから
const lens = new THREE.PerspectiveCamera(46, 16 / 9, 0.3, 1000),
  BACK = { f_deck: 1, f_sunset: 1, f_stars: 1, f_fall: 1, f_view: 1, f_hanabi: 1, f_metro: 1 };
function portrait(s) {
  const p = player.pos,
    inn = indoors(p.x),
    zoo = s.kind === 'zoo',
    back = BACK[s.id],
    D = inn ? 2.5 : back ? 3.4 : 2.45,
    f0 = back ? cam.yaw : player.face,
    L = back ? [0.45, -0.45, 0.8, -0.8, 0] : [0.45, -0.45, 0.8, -0.8, 1.1, -1.1, 1.5, -1.5, 0.2, 2.4, -2.4, 3.1];
  let a = f0 + L[0];
  for (const q of L) {
    const A = f0 + q,
      x = Math.sin(A),
      z = Math.cos(A);
    let ok = true;
    for (let t = 0.8; t <= D + 0.4 && ok; t += 0.4)
      if (blocked(p.x + x * t, p.y + 1.25, p.z + z * t) || (heightAt(p.x + x * t, p.z + z * t) > p.y + 1 && !inn))
        ok = false;
    if (ok) {
      a = A;
      break;
    }
  }
  const sx = Math.sin(a),
    sz = Math.cos(a),
    e = zoo ? 0 : 0.42;
  lens.fov = back ? 56 : 46;
  lens.aspect = camera.aspect;
  lens.position.set(p.x + sx * D, p.y + (back ? 1.9 : 1.35), p.z + sz * D);
  lens.lookAt(p.x + sz * e - sx * (back ? 6 : 0), p.y + (back ? 0.9 : 0.92), p.z - sx * e - sz * (back ? 6 : 0));
  lens.updateProjectionMatrix();
  lens.updateMatrixWorld();
  // 顔は ちゃんと かく（目・口・ほっぺ）。うしろ向きの ときは かかない
  const h = eyes.set(p.x + Math.sin(player.face) * 0.1, p.y + 1.17, p.z + Math.cos(player.face) * 0.1),
    away = Math.atan2(Math.sin(a - player.face), Math.cos(a - player.face));
  if (!zoo && !back && Math.abs(away) < 1.15 && !player.bike && !player.car && !player.pose && !player.hide) {
    const d = h.distanceTo(lens.position);
    h.project(lens);
    const w = Math.min(1, 16 / 9 / lens.aspect);
    s.face = {
      x: 240 + (h.x * 240) / w,
      y: 135 - h.y * 135 * Math.min(1, lens.aspect / (16 / 9)) ** -1,
      r: (0.105 / d / Math.tan(lens.fov * 0.00873)) * 135,
      turn: away
    };
  }
}
const eyes = new THREE.Vector3();
// いまの ばめんに あう 曲
function tune() {
  const e = events.ev;
  if (e.kind) {
    if (e.phase === 'omen') {
      audio.bgm('');
      audio.prepBgm('battle', { kind: e.kind });
    } else if (['finish', 'lost'].includes(e.phase)) audio.bgm('');
    else if (e.phase !== 'after') audio.bgm('battle', { kind: e.kind, boss: e.crisis });
    return;
  }
  if (kimo.on) {
    audio.bgm(''); // 肝だめしの 林は、音楽も 虫の 声も ない
    return;
  }
  const t = play.tune();
  if (t !== undefined) {
    audio.bgm(t);
    return;
  }
  audio.bgm(time.night > 0.5 ? 'night' : time.hour > 16.6 ? 'evening' : 'day');
}
function frame(now) {
  requestAnimationFrame(frame);
  if (now - last < 1000 / cap() - 5) return;
  const real = (now - last) / 1000,
    dt = Math.min(0.05, Math.max(0, real));
  last = now;
  tick(dt * pace.step(real), real, now);
  const c = `8月${dayOf(life.day)}日　${clockText()}`;
  if (c !== clock) $('clock').textContent = clock = c;
  const shot = diary.due();
  if (shot) {
    try {
      if (shot.kind === 'asis') paintFrame(now);
      else {
        const boy = player.bones.body,
          v = boy.visible;
        portrait(shot);
        if (shot.kind === 'zoo') boy.visible = false;
        look.inside = indoors(player.pos.x);
        draw(scene, lens, now / 1000);
        boy.visible = v;
      }
      diary.take(shot, renderer.domElement);
    } catch (e) {
      console.warn(e);
    }
  }
  pumpSketch(shot ? 1 : bookOpen ? 40 : Math.min(25, Math.max(4, real * 180)));
  // 影は、じっとしているときと 戦いの ときは 1コマおきに 描きなおす
  eco.t += real;
  eco.n++;
  const q = player.pos;
  renderer.shadowMap.needsUpdate =
    shot || eco.n % 2 === 0 || (!events.busy() && player.speed > 0.6) || Math.hypot(q.x - eco.px, q.z - eco.pz) > 3;
  eco.px = q.x;
  eco.pz = q.z;
  if (eco.n % 12 === 0) tune();
  paintFrame(now);
}
requestAnimationFrame(frame);
window.__game = {
  tipAt: () => tip.at,
  devTown,
  openTown,
  openMap,
  setOpt,
  LS,
  eco,
  tune,
  paintFrame,
  look,
  S: (x, z) => surfaceAt(x, z, 90).y,
  setRoomT: setRoom,
  tick,
  H: heightAt,
  player,
  cam,
  renderer,
  scene,
  camera,
  time,
  perf,
  audio,
  diary,
  SPOTS,
  play,
  bugsLive,
  events,
  npcs,
  who,
  cars,
  train,
  mine,
  life,
  room,
  ROOMS,
  goIn,
  goOut,
  pace,
  get bikeObj() {
    return props.bike;
  }
}; // 動作確認用
