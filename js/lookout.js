// 展望台と 滝：望遠鏡、景色を ながめる、はじめて 着いたときの 見わたし
import { side } from './options.js';
import * as THREE from './three.js';
import { player, cam, warpTo } from './player.js';
import { time } from './daynight.js';
import { props } from './world.js';
import { PLACE, heightAt } from './terrain.js';
import { BRIDGE, HILL } from './map.js';
import { wallAt } from './physics.js';
import { sfx } from './audio.js';
import { heal } from './store.js';
import { GAMES } from './games.js';
import { rr, shuffle } from './game.js';
const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t);
export const FACE = Math.atan2(-Math.cos(HILL.ry), Math.sin(HILL.ry));
let eye,
  LM = [],
  api = {};
const P = PLACE,
  MARKS = [
    ['学校', P.school.x, P.school.z, 7],
    ['体育館', P.gym.x, P.gym.z, 6],
    ['神社の 森', P.shrine.x, P.shrine.z, 9],
    ['火の見やぐら', P.plaza.x + 3.5, P.plaza.z - 3.1, 8],
    ['日向駅', P.station.x, P.station.z, 4],
    ['赤い橋', BRIDGE.x, BRIDGE.z, 2],
    ['かやぶきの 家', P.baa.x, P.baa.z, 5],
    ['スーパーひなた', P.super.x, P.super.z, 5],
    ['ひまわり畑', 117, 62, 2],
    ['ガソリンスタンド', P.gas.x, P.gas.z, 4],
    ['日向町役場', P.hall.x, P.hall.z, 7],
    ['車屋', P.cars.x, P.cars.z, 4],
    ['ぼくの うち', P.home.x, P.home.z, 4],
    ['ヒナタマート', P.conbini.x, P.conbini.z, 3]
  ];
export const landmarks = () => LM;
const at = () => {
  const d = props.deck,
    [x, z] = d.L(-3.1, 0.4);
  return V(x, d.up + 1.5, z);
};
export function initLookout(camera, a) {
  eye = camera;
  api = a;
  const e = at();
  LM = MARKS.filter(m => Number.isFinite(m[1]))
    .map(([n, x, z, h]) => ({ n, p: V(x, heightAt(x, z) + h, z) }))
    .filter(({ p }) => {
      const d = Math.hypot(p.x - e.x, p.z - e.z);
      for (let t = 4; t < d - 14; t += 2) {
        const k = t / d,
          x = e.x + (p.x - e.x) * k,
          y = e.y + (p.y - e.y) * k,
          z = e.z + (p.z - e.z) * k;
        if (heightAt(x, z) > y + 0.6 || (t > 10 && wallAt(x, y, z))) return false;
      }
      return Math.abs(wrap(Math.atan2(p.x - e.x, p.z - e.z) - FACE)) < 1.25;
    });
}
/* ---------- 望遠鏡 ---------- */
const S = { yaw: 0, pit: 0, fov: 24, y0: 0, want: 24 };
function peek(on) {
  $('scopeUi').hidden = !on;
  player.hide = on;
  player.lock = on;
  if (on) {
    S.yaw = FACE;
    S.pit = -0.1;
    S.fov = S.want = 24;
    cam.yaw = S.y0 = FACE + Math.PI;
    cam.pitch = 0.2;
  } else {
    player.hide = false;
    cam.yaw = FACE + Math.PI;
    cam.pitch = 0.14;
  }
}
function look(dt) {
  const k = S.fov / 56;
  S.yaw += wrap(cam.yaw - S.y0) * k;
  S.y0 = cam.yaw;
  S.pit = clamp(S.pit - (cam.pitch - 0.2) * k, -0.5, 0.25);
  cam.pitch = 0.2;
  S.yaw = FACE + clamp(wrap(S.yaw - FACE), -1.35, 1.35);
  S.fov += (S.want - S.fov) * (1 - Math.exp(-dt * 8));
  const e = at(),
    c = Math.cos(S.pit);
  eye.position.copy(e);
  eye.lookAt(e.x + Math.sin(S.yaw) * c, e.y + Math.sin(S.pit), e.z + Math.cos(S.yaw) * c);
  if (eye.fov !== S.fov) {
    eye.fov = S.fov;
    eye.updateProjectionMatrix();
  }
}
const off = m => {
  const e = at(),
    d = Math.hypot(m.p.x - e.x, m.p.z - e.z);
  return [wrap(Math.atan2(m.p.x - e.x, m.p.z - e.z) - S.yaw), Math.atan2(m.p.y - e.y, d) - S.pit, d];
};
export const scopeDbg = S;
export const scope = () => ({
  label: () => (S.want > 10 ? 'ズーム' : 'ひろく'),
  hint: side('右がわを なぞって 見まわそう'),
  enter() {
    peek(true);
    sfx('coin');
    api.fun('scope');
  },
  exit() {
    peek(false);
  },
  act() {
    S.want = S.want > 20 ? 12 : S.want > 10 ? 6 : 24;
    sfx('blip', 1.2);
  },
  update(dt) {
    look(dt);
    let b = null,
      s = S.fov * 0.0174 * 0.22;
    for (const m of LM) {
      const [a, p] = off(m),
        d = Math.hypot(a, p);
      if (d < s) {
        s = d;
        b = m;
      }
    }
    $('scopeT').textContent = b ? `${b.n}　${Math.round(off(b)[2])}m` : '';
  }
});
GAMES.scope = {
  id: 'scope',
  chap: '展望台',
  name: '景色さがし',
  rule: '望遠鏡で、言われた ものを まん中に とらえよう。60びょうで いくつ 見つかる？',
  medal: [12, 9, 5],
  unit: 'こ',
  sec: 60,
  stay: true,
  btn: () => (S.want > 10 ? 'ズーム' : 'ひろく'),
  setup(g) {
    peek(true);
    S.want = 12;
    g.q = [];
    g.fov = 24;
    this.next(g);
  },
  clean(g) {
    peek(false);
    $('scopeT').textContent = '';
    void g;
  },
  act() {
    S.want = S.want > 10 ? 6 : 12;
    sfx('blip', 1.2);
  },
  next(g) {
    if (!g.q.length) {
      g.q = shuffle(LM);
      if (g.q[0] === g.m) g.q.push(g.q.shift());
    }
    g.m = g.q.shift();
    g.k = 0;
    g.w = 0;
    $('scopeT').textContent = `「${g.m.n}」を さがせ！`;
  },
  idle(g, dt) {
    look(dt);
    g.fov = S.fov;
  },
  update(g, dt) {
    look(dt);
    g.fov = S.fov;
    const [a, p] = off(g.m),
      ok = Math.hypot(a, p) < 0.024;
    g.w += dt;
    g.k = clamp(g.k + (ok ? dt / 0.7 : -dt * 2), 0, 1);
    g.gauge(g.k > 0 ? g.k : null);
    $('scopeT').textContent = `「${g.m.n}」を さがせ！${g.w > 5 && Math.abs(a) > 0.12 ? (a > 0 ? '　←' : '　→') : ''}`;
    if (g.k >= 1) {
      g.add(1, 'みつけた！', 'ok');
      sfx('ok');
      this.next(g);
    }
  }
};
/* ---------- 見わたす・ながめる ---------- */
const film = (on, text = '') => {
  $('app').classList.toggle('film', on);
  $('cap').textContent = text;
  if (on) {
    $('cap').classList.remove('in');
    void $('cap').offsetWidth;
    $('cap').classList.add('in');
  }
};
function shot(T, A, L, fov, text, yaw) {
  let t = 0;
  return {
    calm: true,
    label: () => '',
    enter() {
      player.lock = true;
      player.hide = false;
      film(true, text);
      sfx('wind');
    },
    exit() {
      film(false);
      cam.yaw = yaw;
      cam.pitch = 0.1;
    },
    act() {
      if (t > 0.8) t = T;
    },
    update(dt) {
      t += dt;
      const k = ease(Math.min(1, t / T));
      eye.position.lerpVectors(A[0], A[1], k);
      eye.lookAt(V(0, 0, 0).lerpVectors(L[0], L[1], k));
      if (eye.fov !== fov) {
        eye.fov = fov;
        eye.updateProjectionMatrix();
      }
      if (t > T) api.end();
    }
  };
}
export function arrive() {
  const d = props.deck,
    q = (a, b, h) => {
      const [x, z] = d.L(a, b);
      return V(x, d.up + h, z);
    };
  return shot(
    7,
    [q(7, 5, 3.4), q(-4.4, 0.6, 1.6)],
    [q(-10, -6, 1), q(-60, 8, -14)],
    58,
    '赤橋展望台　—　日向町が、ぜんぶ 見える。',
    FACE + Math.PI
  );
}
export function arriveFall() {
  const f = props.fall;
  return shot(
    6,
    [V(f.x - 9, f.y0 + 1.4, f.z + 15), V(f.x - 4, f.y0 + 3.4, f.z + 12)],
    [V(f.x, f.y0 + 1, f.z), V(f.x, f.y0 + 6.5, f.z)],
    60,
    'あまごの滝　—　ひんやりした 風が、顔に あたる。',
    Math.atan2(f.x - player.pos.x, f.z - player.pos.z) + Math.PI
  );
}
// 手すりに もたれて 景色を見る。時間が 早く すすむ
export const gaze = where => ({
  calm: true,
  label: () => '立つ',
  hint: 'けしきを ながめる…（時間が 早く すすむ）',
  enter() {
    player.lock = true;
    player.hold = '';
    if (where === 'deck') {
      const d = props.deck,
        [x, z] = d.L(-2.9, -1.1);
      warpTo(x, z, FACE, d.up);
      cam.yaw = FACE + Math.PI - 0.2;
      cam.pitch = 0.2;
      player.camDist = 2.5;
    } else {
      const f = props.fall,
        x = 165.3,
        z = -229;
      player.pos.set(x + 0.2, heightAt(x, z), z);
      player.face = Math.atan2(f.x - x, f.z - z);
      player.pose = 'sit';
      cam.yaw = player.face + Math.PI + 0.5;
      cam.pitch = 0.05;
    }
  },
  exit() {
    player.pose = null;
    player.camDist = 4.6;
  },
  act() {
    api.end();
  },
  update(dt) {
    time.sec += dt * 9;
    heal(dt * 2.5);
    if (where === 'deck') {
      if (time.hour > 17.6 && time.hour < 19.2) api.fun('sunset');
      if (time.hour > 20 && time.hour < 27) api.fun('stars');
    } else api.fun('fall');
  }
});
export const onDeck = (p, r = 4) => {
    const d = props.deck;
    return Math.abs(p.y - d.up) < 0.8 && Math.hypot(p.x - d.X, p.z - d.Z) < r;
  },
  deckAt = (a, b) => {
    const d = props.deck,
      [x, z] = d.L(a, b);
    return [x, z, d.up];
  },
  fallSeat = () => [164.2, -229.4, 0.6];
void rr;
