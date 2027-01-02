// 襲来の進行。前ぶれ → 警報 → 迎えうつ → 絶体絶命（親玉）→ とどめ → 日常。まけると、お墓が立つ
import * as THREE from './three.js';
import { PEOPLE, model } from './assets.js';
import { quality } from './ground.js';
import { player, cam, warpTo, vel } from './player.js';
import { time, weather, mood } from './daynight.js';
import { heightAt, PLACE } from './terrain.js';
import { lend } from './cast.js';
import { props } from './world.js';
import { surfaceAt } from './physics.js';
import { npcs, who, say, hush, alert, tractor } from './villagers.js';
import { spark, splash, burst, puff } from './fx.js';
import { sfx, jingle, tension } from './audio.js';
import { toast } from './memories.js';
import { KIND, ORDER } from './kinds.js';
import { FOES, ground, arena, toW, toL, B_, wv, front, juice } from './foes.js';
import {
  noLines,
  W,
  begin,
  end,
  spawn,
  updateCombat,
  nearFoe,
  shoot,
  mark,
  lane,
  wave,
  strikeAt,
  line,
  volt,
  arc,
  explode,
  boomFx,
  clearMarks,
  shakeAt,
  gy,
  STY,
  dangerAt,
  toss,
  hop
} from './combat.js';
import { joinSquad, leaveSquad, freeze, updateSquad, hitNpc, GEAR, hand, showDrones } from './squad.js';
import { life, pace, earn, heal, saveLife, along } from './store.js';
import { mine, putCar, atHome, nearMine, ride as ride_ } from './traffic.js';
import { room, setRoom } from './rooms.js';
import { view } from './view.js';
import {
  initBattle,
  updateBattle,
  beginTut,
  teaching,
  hitOne,
  hopOne,
  log,
  call,
  act as actBanner,
  foeName
} from './battle.js';
import { quick } from './bag.js';
import { arm } from './buki.js';
import { opt, lv, buzz } from './options.js';
import { omen } from './omen.js';
import { once, knows } from './learn.js';
import { callOut, winDay } from './kurashi.js';
import { initTodome, startTame, tap, setPower, films, relax, updateTodome } from './todome.js';

const $ = id => document.getElementById(id),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t),
  V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  P = (u, v, h = 0) => {
    const [x, z] = toW(u, v);
    return V(x, heightAt(x, z) + h, z);
  };
const at = (u, v) => {
  const [x, z] = toW(u, v);
  return { x, z, r: arena.a };
};
// たたかう場所：[x, z, 敵の来る向き]。8種とも ちがう ところ
const FIELD = {
  giant: [-14, 146, 0], // 南の 田んぼ
  kaiju: [0, 108, Math.PI], // 駅の うら。町の まん中に 立つ
  suika: [-120, 150, -Math.PI / 2], // ひまわり畑の となり
  alien: [-113, -73, Math.PI], // 学校の 校庭。校舎の 屋根から とびおりて くる
  dokuro: [-62, -207, -Math.PI / 2], // 墓地と 神社の ほう
  tanabata: [26, -176, Math.PI], // 北の 山ぎわ
  ryu: [148, 14, -2.36], // 野球場
  tako: [-42, 152, Math.PI], // ため池
  raibo: [-114, -76, 0.39] // 校庭。実家の 屋根の むこうから あらわれる
};
const LESS = ([k, s, ...r]) => [Math.round(k * 0.78), Math.round(s * 0.76), ...r]; // 一度に 出る 数を へらして、見わけやすく
// たおす数（前半） 同時に出る数 親玉の体力 親玉の技 ぼくの銃 [dmg, 間隔]
const PLAN = {
  giant: [31, 10, 2500, ['slam', 'wave', 'rain'], 15, 0.28],
  alien: [36, 11, 2450, ['sweep', 'rain', 'summon'], 12, 0.2],
  kaiju: [27, 9, 2600, ['sweep', 'slam', 'wave'], 15, 0.28],
  dokuro: [53, 15, 2450, ['slam', 'wave', 'summon'], 12, 0.22],
  tako: [25, 9, 2600, ['slam', 'rain', 'slam'], 12, 0.2],
  tanabata: [34, 11, 2500, ['rain', 'sweep', 'summon'], 12, 0.22],
  suika: [34, 11, 2550, ['roll', 'rain', 'slam'], 12, 0.2],
  ryu: [30, 10, 2250, ['fire', 'sweep', 'rain'], 15, 0.28],
  raibo: [36, 11, 3000, ['yami', 'rain', 'wave', 'summon', 'sweep'], 13, 0.22]
};
// 戦いの かたち：two=群れ→親玉 waves=3つの 波→親玉 guard=きまった 時間 まもりぬく→親玉 boss=いきなり 親玉
const FORM = {
    giant: 'two',
    alien: 'guard',
    kaiju: 'boss',
    dokuro: 'waves',
    tako: 'boss',
    tanabata: 'guard',
    suika: 'waves',
    ryu: 'boss',
    raibo: 'last'
  },
  // かたちごとの [たおす数の ばい率, 親玉の 体力の ばい率]
  FORMS = { two: [1, 1], waves: [1.1, 0.75], guard: [1, 0.6], boss: [0.22, 1.25], last: [0.85, 1.15] },
  GUARD = 70, // まもりぬく 秒数
  // とどめの しかた：time=線に 合わせて 3回 押す　書いていない ものは 連打
  LAST = { alien: 'time', kaiju: 'time', tanabata: 'time', ryu: 'time' };
export const ev = { kind: null, phase: '', t: 0, hp: 100, vill: 100, day: {}, last: '', count: 0, plan: null };
let scene,
  api,
  K,
  N,
  root,
  mob = null,
  boss = null,
  film = null,
  queue = [],
  clock = 0,
  flash = 0,
  ember = 0xff7a30,
  deco = [],
  mash = 0,
  finN = 0,
  finT = 0,
  finLock = 0,
  finHit = null, // とどめが あたった とき
  finMiss = 0, // とどめを はずした 数。はずすほど 当たりの はばが 広がる
  rest = 0,
  waveN = 0,
  bit = false,
  due = false,
  chat = 4,
  beatN = 0,
  taught = 0,
  eye = null;
let here = false,
  want = 0,
  acd = 0,
  cmb = 0,
  cmbT = 0,
  step = 0,
  stepT = 0,
  gauge = 0,
  buff = 0,
  kills = 0,
  spawnT = 0,
  bossHp = 1,
  bossMax = 1,
  bossT = 0,
  brk = 0, // くずし：たまると 親玉が ひるむ（よけると 大きく、うつと 少し ふえる）
  stag = 0,
  ride = null,
  aimI = 0,
  sweep = null,
  st = {},
  items = [],
  back = 0,
  camT = 0,
  carHome = null,
  ride2 = 0;
export const busy = () => !!ev.kind;
const after = (t, f) => queue.push([clock + t, f]),
  fighting = () => ev.phase === 'fight';
const caption = (who_, text) => {
  const c = $('cap');
  c.textContent = '';
  if (who_) {
    const i = document.createElement('i');
    i.textContent = who_;
    c.append(i);
  }
  const t = document.createElement('span');
  t.textContent = text || '';
  c.append(t);
  c.classList.remove('in');
  void c.offsetWidth;
  c.classList.add('in');
};
const speak = pair => {
  const n = who[pair[0]];
  caption(n?.label || '', pair[1]);
  sfx('blip', n?.pitch || 1);
};
const flashNow = (k, c = '#fff') => {
  flash = Math.max(flash, k);
  $('flash').style.background = c;
};
const quake = (k, p = player.pos) => {
  const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
  player.shake = Math.max(player.shake, k * Math.min(1, 42 / Math.max(20, d)));
};

export function initEvents(s, a) {
  scene = s;
  api = a;
  initBattle(s);
  initTodome(s);
  root = new THREE.Group();
  scene.add(root);
  W_init();
  for (let i = 0; i < 18; i++) {
    const b = document.createElement('b');
    b.hidden = true;
    $('nums').append(b);
    nums.push({ el: b, t: 0, p: V(0, 0, 0) });
  }
  graves();
  newDay();
  along(
    'raid',
    () => [ev.day, ev.plan],
    ([d, p]) => {
      if (d && p) Object.assign(ev, { day: d, plan: Object.fromEntries(Object.entries(p).filter(q => KIND[q[1]])) });
    }
  );
  B_.pl = player.pos;
}

/* ---------- 数字・コンボ ---------- */
const nums = [],
  tmp = V(0, 0, 0);
function num(p, text, cls = '', T = 0.7) {
  const n = nums.reduce((a, q) => (q.t < a.t ? q : a));
  n.t = n.T = T;
  n.p.copy(p).add(tmp.set(rr(-0.5, 0.5), rr(0, 0.5), rr(-0.5, 0.5)));
  n.el.textContent = text;
  n.el.className = cls;
  n.el.hidden = false;
  return n;
}
const warns = [];
function updateWarn() {}
void function (camera) {
  let i = 0;
  if (fighting() && !film && here && !room.key)
    for (const f of W.foes) {
      if (i > 3) break;
      if (!f.tgt?.hero || f.st !== 'wind') continue;
      const w = (warns[i] ||= (() => {
        const b = document.createElement('b');
        b.className = 'warn';
        b.textContent = '！';
        $('nums').append(b);
        return b;
      })());
      i++;
      tmp.copy(f.mid());
      tmp.y += f.T.tall * (f.T.air ? 1 : 0.55) + 0.5;
      const back = tmp.clone().applyMatrix4(camera.matrixWorldInverse).z > -0.5;
      tmp.project(camera);
      let x = tmp.x,
        y = tmp.y;
      if (back) {
        x = x > 0 ? -1 : 1;
        y = -0.3;
      }
      const off = back || Math.abs(x) > 0.94;
      x = clamp(x, -0.94, 0.94);
      y = clamp(y, -0.7, 0.8);
      w.hidden = false;
      w.classList.toggle('off', off);
      w.style.transform = `translate(${((x * 0.5 + 0.5) * view.w).toFixed(1)}px,${((0.5 - y * 0.5) * view.h).toFixed(1)}px) translate(-50%,-50%)`;
    }
  for (; i < warns.length; i++) warns[i].hidden = true;
};
function updateNums(dt, camera) {
  updateWarn(camera);
  for (const n of nums) {
    if (!(n.t > 0)) continue;
    n.t -= dt;
    if (n.t <= 0) {
      n.el.hidden = true;
      continue;
    }
    const k = 1 - n.t / n.T;
    tmp.copy(n.p);
    tmp.y += k * 1.1;
    tmp.project(camera);
    if (tmp.z > 1) {
      n.el.style.opacity = 0;
      continue;
    }
    n.el.style.opacity = Math.min(1, n.t * 4);
    n.el.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * view.w).toFixed(1)}px,${((0.5 - tmp.y * 0.5) * view.h).toFixed(1)}px) translate(-50%,-50%) scale(${(1 + Math.max(0, 0.5 - k * 3)).toFixed(2)})`;
  }
}
function combo(n = 1) {
  cmb += n;
  cmbT = 2.6;
  st.max = Math.max(st.max || 0, cmb);
  const c = $('combo');
  if (cmb < 3) return;
  c.hidden = false;
  c.firstChild.textContent = cmb;
  c.classList.remove('in');
  void c.offsetWidth;
  c.classList.add('in');
  if (cmb % 25 === 0) {
    sfx('ok');
    num(
      tmp
        .copy(player.pos)
        .setY(player.pos.y + 2.4)
        .clone(),
      `${cmb}コンボ！`,
      'crit',
      1.2
    );
  }
}
const power_ = k => {
  const o = gauge;
  gauge = clamp(gauge + k);
  if (o < 1 && gauge >= 1) {
    sfx('ok');
  }
};
export const power = () => gauge;

/* ---------- 当たったとき ---------- */
function W_init() {
  initW(scene);
  W.num = num;
  W.heroIn = () => here && !room.key && !film && !player.hide;
  W.npc = (n, d, x, z) => {
    if (!film) hitNpc(n, d * 1.7, x, z);
  };
  W.onDown = n => {
    if (fighting()) {
      ev.vill = Math.max(0, ev.vill - 3.4);
      log(`${short(n.label)} ダウン`, 'foe');
    }
    st.down = (st.down || 0) + 1;
    n.dn = (n.dn || 0) + 1;
  };
  W.hero = (n, dx, dz, why) => {
    if (!here || film || ride || !fighting() || room.key || god_) return false;
    n *= lv().hurt;
    if (teaching()) n *= 0.4;
    if (player.dodge > 0) {
      just();
      return false;
    }
    if (player.fly) return false;
    if (player.car) n *= 0.4;
    const ok = api.hurt(Math.round(n * (ev.crisis ? 1.15 : 1)), dx, dz);
    if (ok) {
      cmb = 0;
      $('combo').hidden = true;
      flashNow(0.18, '#c02010');
      bit = true;
      if (why && once('w:' + why, 2)) log(why, 'foe'); // よけかたの 助言は、同じ ものは 2回まで
      num(player.pos.clone().setY(player.pos.y + 1.9), '-' + Math.round(n), 'me');
      st.hurt = (st.hurt || 0) + 1;
    }
    return ok;
  };
  W.hitBy = (f, d, o) => {
    if (o.by !== 'me') return;
    hitOne();
    combo();
    if (!o.sp && ev.phase !== 'burst') power_(d * (o.gun ? 0.0005 : 0.0009));
  };
  W.dead = (f, o) => {
    kills++;
    if (o.by === 'me' || Math.random() < 0.5) mob?.knock?.(o.by === 'me' ? 1 + ((Math.random() * 3) | 0) : 1);
    if (o.by === 'me') {
      st.kill = (st.kill || 0) + 1;
      if (fighting()) ev.vill = Math.min(100, ev.vill + 0.3);
      if (!o.sp && ev.phase !== 'burst') power_(0.016);
      if (!o.gun) heal(1);
    } else if (o.by?.kills !== undefined) o.by.kills++;
    if (Math.random() < 0.13 && items.length < 4) drop(f.x, f.z);
  };
  W.boss = null;
  W.bossHit = d => bossHurt(d);
  W.over = () => {
    hopOne();
    if (here && fighting() && !film) {
      num(player.pos.clone().setY(player.pos.y + 1.9), 'とびこえた！', 'crit', 0.9);
      sfx('just');
      power_(0.03);
    }
  };
  W.near = p => {
    if (!sweep) return null;
    const [u, v] = toL(p.x, p.z),
      q = sweep,
      d = (u - (-26 + (52 * q.t) / q.T) * q.s) * q.s;
    return Math.abs(v - q.v) > 2.4 || d < -1 ? null : Math.max(0, (d - 2) / (52 / q.T));
  };
}
import { initCombat as initW } from './combat.js';
import { later } from './timer.js';
function just() {
  if (player.inv > 0.5 || clock - (st.jt ?? -9) < 0.5) return;
  st.jt = clock;
  st.just = (st.just || 0) + 1;
  player.inv = 0.6;
  pace.slow(0.2, 0.7);
  buff = 3.5;
  power_(0.16);
  sfx('just');
  buzz(40);
  flashNow(0.22, '#a0e0ff');
  num(player.pos.clone().setY(player.pos.y + 2.2), '見切り！', 'crit', 1);
}
function drop(x, z) {
  const m = model('onigiri', scene);
  m.scale.setScalar(0.6);
  m.position.set(x, gy(x, z) + 0.5, z);
  items.push({ m, t: 16 });
}
function updateItems(dt, now) {
  for (let i = items.length - 1; i >= 0; i--) {
    const q = items[i],
      p = q.m.position;
    q.t -= dt;
    q.m.rotation.y = now * 2;
    p.y = gy(p.x, p.z) + 0.55 + Math.sin(now * 3) * 0.1;
    q.m.visible = q.t > 3 || Math.sin(now * 20) > 0;
    const got = here && Math.hypot(p.x - player.pos.x, p.z - player.pos.z) < 1.5 && Math.abs(p.y - player.pos.y) < 2;
    if (got) {
      heal(20);
      sfx('heal');
      num(player.pos.clone().setY(player.pos.y + 1.8), '＋20', 'heal', 1);
      for (let j = 0; j < 12; j++) spark(p.x, p.y, p.z, rr(-1, 1), rr(1, 3), rr(-1, 1), 0x90ffb0, 0.7, 0.14, -1);
    }
    if (got || q.t < 0) {
      scene.remove(q.m);
      items.splice(i, 1);
    }
  }
}

/* ---------- 演出カメラ ---------- */
// shot: [秒, カメラ(u,v,高さ) 始→終, 注視点 始→終（関数でもよい）, 画角, 始まりにすること]
function play(list, done) {
  film = { list, i: -1, t: 0, done };
  $('app').classList.add('film');
  next();
}
function next() {
  film.i++;
  film.t = 0;
  const s = film.list[film.i];
  if (!s) {
    const f = film.done;
    film = null;
    $('app').classList.remove('film');
    caption('', '');
    f?.();
    return;
  }
  s[4]?.();
}
export function cine(camera, dt) {
  // 毎フレーム、ふだんのカメラのあとで上書きする
  eye = camera;
  updateNums(dt, camera);
  if (!film) {
    const f = here && fighting() && !room.key ? (player.fly || ride ? 66 : pace.t > 0 ? 50 : 60) : 56;
    if (Math.abs(camera.fov - f) > 0.1 && ev.kind) {
      camera.fov += (f - camera.fov) * Math.min(1, dt * 9);
      camera.updateProjectionMatrix();
    } else if (!ev.kind && camera.fov !== 56 && !$('gm').checkVisibility?.()) {
      camera.fov = 56;
      camera.updateProjectionMatrix();
    }
    return false;
  }
  film.t += dt;
  if (film.t > film.list[film.i][0]) {
    next();
    if (!film) return cine(camera, 0);
  }
  const [T, A, L, fov] = film.list[film.i],
    k = ease(clamp(film.t / T)),
    g = (q, k) => {
      if (typeof q === 'function') return q(k);
      const a = P(...q[0]),
        b = P(...(q[1] || q[0]));
      return a.lerp(b, k);
    };
  const a = g(A, k),
    l = g(L, k),
    h = heightAt(a.x, a.z) + 0.5;
  a.y = Math.max(a.y, h);
  const s = player.shake * 0.6,
    t = clock;
  camera.position.set(
    a.x + Math.sin(t * 41) * s + Math.sin(t * 0.9) * 0.03,
    a.y + Math.sin(t * 53) * s + Math.sin(t * 1.3) * 0.02,
    a.z
  );
  player.shake *= Math.exp(-dt * 3);
  camera.lookAt(l);
  if (camera.fov !== fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  return true;
}
export const canRush = () => !!film;
export function rush() {
  if (!film) return;
  if (ev.phase === 'finish' || ev.phase === 'lost') {
    film.t = 1e9;
    return;
  }
  while (film) next();
}

/* ---------- はじまり ---------- */
// ものがたりの 順に 来る。まけた ときは、つぎの 日に もう一度 同じ 襲来
export const next_ = () => ORDER.find(k => !api.done(k)) || pick(ORDER.filter(k => k !== ev.last && k !== 'raibo'));
// 襲来は 1日に 1回まで。はじめの 日は 来ない。回数は せっていで かえられる（0=よんだ ときだけ 1=毎日 2=2日に 1回）
const when = s => (ev.plan[s] === 'tanabata' ? [20.3, 25] : s === 'a' ? [12.6, 16] : [17, 19]);
export const plan = () =>
  ['a', 'b']
    .filter(s => ev.plan[s] && opt('raid'))
    .map(s => ({
      k: ev.plan[s],
      K: KIND[ev.plan[s]],
      t: when(s)[0] > 20 ? '夜' : s === 'a' ? '午後' : '夕方',
      done: !!ev.day[s]
    }))
    .sort((a, b) => '午夕夜'.indexOf(a.t[0]) - '午夕夜'.indexOf(b.t[0]));
export function newDay() {
  ev.day = {};
  const k = next_(),
    r = opt('raid'),
    late = k === 'tanabata' || k === 'raibo';
  ev.plan = life.day < 2 || (r === 2 && life.day % 2) ? {} : { [late || Math.random() < 0.4 ? 'b' : 'a']: k };
  for (const n of npcs) n.news = null;
}
export function start(kind) {
  if (ev.kind || !KIND[kind] || (kind === 'raibo' && !PEOPLE.raibo)) return false; // 雷母の 形は あとから 読む
  K = KIND[kind];
  N = LESS(PLAN[kind]);
  // はじめての 戦いは いちばん ふつうの かたちで。2回目からは いろいろ
  ev.form =
    kind === 'raibo'
      ? 'last'
      : !ORDER.some(api.done)
        ? 'two'
        : api.done(kind)
          ? pick(['two', 'waves', 'guard', 'boss'])
          : FORM[kind];
  ev.fin = LAST[kind] || 'mash';
  N[0] = Math.round(N[0] * FORMS[ev.form][0]);
  N[2] = Math.round(N[2] * FORMS[ev.form][1]);
  Object.assign(ev, { kind, last: kind, phase: 'omen', t: 0, hp: 100, vill: 100, crisis: false });
  ev.count++;
  callOut();
  alert.on = true;
  queue = [];
  mash = 0;
  hush();
  weather.force = K.sky.rain ? 1 : 0;
  mood.set(K.sky);
  document.documentElement.style.setProperty(
    '--dread',
    '#' + new THREE.Color(K.sky.low).multiplyScalar(0.35).getHexString()
  );
  $('app').classList.add('omen');
  ember = K.ember;
  arena.set(...FIELD[kind]);
  mood.a = arena.a;
  omen.face = arena.a;
  omen.dragon = kind === 'ryu' ? 1 : 0;
  omen.eye = 0;
  if (kind === 'ryu')
    after(4.6, () => {
      omen.eye = 1;
      sfx('growl');
    });
  sfx('omen');
  const no = ORDER.indexOf(kind) + 1;
  toast(api.done(kind) ? '' : kind === 'raibo' ? '最終章' : `第${no}章　${K.name}`, K.omen, 4);
  for (const n of npcs) {
    n.path = [];
    n.then = null;
    if (!n.extra) n.seat = null;
    n.wait = 1e9;
    if (n !== who.ossan || !tractor.driver) {
      if (!n.extra || !n.staff) n.pose = 'idle';
      n.look(arena.x, arena.z);
    }
  }
  npcs
    .filter(n => Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) < 40)
    .slice(0, 1)
    .forEach(n => after(2.6, () => say(n, '……来たな。', 2)));
  return true;
}
function muster() {
  // 村の人は、もう持ち場にいる
  arena.on = true;
  api.cancel();
  if (player.bike) api.unbike();
  if (player.car) {
    mine.c.v = 0;
    player.car = null;
  }
  setRoom(null);
  root.rotation.y = arena.a;
  root.position.set(arena.x - 58 * arena.s, 0, arena.z - 58 * arena.c);
  const [F, B] = FOES[ev.kind],
    env = {
      root,
      lite: quality.grass < 0.5,
      refill: () => fighting() || ev.phase === 'film' || ev.phase === 'crisis',
      strike: horde_,
      beam: (a, b, r) => line(wv(a), wv(b), W.col, r, 0.05, true, 0.34),
      quake: (k, p) => {
        const [x, z] = p === player.pos ? [p.x, p.z] : toW(p.x, p.z);
        quake(k * (film ? 0.8 : 0.6), { x, z });
      },
      player: () => player.pos,
      sting: () => {},
      tracer: p => {
        const q = P(rr(-22, 22), rr(66, 82), 0.3);
        line(wv(p.clone()), q, 0xff4028, 0.1, 0.18);
        for (let i = 0; i < 4; i++) spark(q.x, q.y, q.z, rr(-3, 3), rr(1, 5), rr(-3, 3), 0xffa060, 0.4, 0.16);
      }
    };
  mob = new F(env);
  boss = B ? new B(env) : null;
  W.mob = mob;
  begin(
    ev.kind,
    {
      giant: 0xffa060,
      alien: 0x80ffc0,
      kaiju: 0xe0a050,
      dokuro: 0x5aa0ff,
      tako: 0x8060a0,
      tanabata: 0xffe070,
      suika: 0xff4a5a,
      ryu: 0x60ffc0,
      raibo: 0xffe870
    }[ev.kind]
  );
  for (const [n, u, , ry, s] of K.props) {
    const v = 51 + Math.abs(u) * 0.1;
    let m;
    if (n === 'dishset') {
      m = new THREE.Group();
      model('battery', m);
      const a = model('stand', m),
        d = model('dish', m);
      a.position.set(1.1, 0, 0);
      d.position.set(1.1, 1.15, 0);
    } else m = model(n);
    const p = at((Math.abs(u) < 7 ? (u < 0 ? -1 : 1) * 7 : u) * 1.5, v); // ぼくの うしろ（カメラの 場所）は あける
    m.position.set(p.x, heightAt(p.x, p.z), p.z);
    m.rotation.y = p.r + ry;
    m.scale.setScalar(s);
    scene.add(m);
    deco.push(m);
  }
  if (tractor.driver) {
    tractor.driver = null;
    who.ossan.fly = who.ossan.held = false;
    who.ossan.seat = null;
  }
  joinSquad(scene);
  freeze(true);
  for (const n of npcs) n.dn = 0;
  const q = at(11, 46);
  warpTo(q.x, q.z, q.r);
  player.lock = true;
  player.hold = '';
  player.pose = null;
  player.fight = true;
  here = true;
  kills = cmb = gauge = buff = step = stag = brk = rest = waveN = ev.sec = 0;
  bit = due = false;
  ride = sweep = null;
  st = {};
  spawnT = 0;
  bossMax = bossHp = N[2];
  items.forEach(i => scene.remove(i.m));
  items = [];
  player.car = null;
  front.k = 0;
  surge = 0;
  hst = 5;
  carHome = null;
  if (life.car) {
    const c = at(-9, 47);
    putCar(life.car, c.x, c.z, arena.a, true);
    carHome = 1;
  }
}
const LINE = ['obaa', 'girl', 'gasu', 'ossan', 'jii', 'shobo', 'cook', 'neesan', 'obasan', 'baa']; // 横一列。まん中が前
function march() {
  for (const m of deco) m.visible = false;
  if (mine.c && carHome) mine.c.g.visible = false;
  LINE.forEach((id, i) => {
    const n = who[id],
      c = i - 4.5,
      u = c * 1.32,
      v = 46.5 - Math.abs(c) * 0.55,
      p = at(u, v),
      q = at(u, v + 14);
    n.pos.set(p.x, heightAt(p.x, p.z), p.z);
    n.face = p.r;
    n.ghost = true;
    n.go(q.x, q.z, 1.72);
    n.t0 = c;
    n.pose = GEAR[id].r[1] > 4 ? 'aim' : 'shoulder';
    n.aimGun = false;
  });
}
function post() {
  for (const m of deco) m.visible = true;
  if (mine.c) mine.c.g.visible = true;
  const q = at(2.2, 59);
  player.pos.set(q.x, heightAt(q.x, q.z), q.z);
  player.face = q.r;
  cam.yaw = Math.PI + q.r;
  cam.pitch = 0.1;
  LINE.forEach((id, i) => {
    const n = who[id],
      c = i - 4.5,
      p = at(c * 3.1, 61.5 - Math.abs(c) * 0.7);
    n.path = [];
    n.then = null;
    n.ghost = false;
    n.pos.set(p.x, surfaceAt(p.x, p.z, 90).y, p.z);
    n.face = n.want = p.r;
    n.v = 0;
    n.pose = 'shoulder';
  });
}
const near = (n, a, d, h) => () => {
    const f = n.face + a,
      p = n.pos;
    return V(p.x + Math.sin(f) * d, p.y + h, p.z + Math.cos(f) * d);
  },
  head =
    (n, h = 0.5) =>
    () =>
      V(n.pos.x, n.pos.y + n.tall - h, n.pos.z);
// 映像の いまの 場面が つづいて いる ときだけ（とばしたら しない）
const shot = (t, f) => {
  const F = film,
    i = film.i;
  after(t, () => film === F && film.i === i && f());
};
// 雷母の はじまり：うちの まえの お母さんが、いなずまと ともに 大きくなる
let mom = null;
const momAt = (x, z, f, pose) => {
  mom ||= lend(who.mom);
  const { n } = mom;
  n.gone = false;
  n.pos.set(x, surfaceAt(x, z, heightAt(x, z) + 1).y, z);
  n.face = f;
  n.pose = pose;
  return n;
};
function raiboFilm() {
  const x = PLACE.home.x + 1.4,
    z = PLACE.home.z + 7.6,
    y = heightAt(x, z),
    n = momAt(x, z, 0, 'fold');
  return [
    [
      4.6,
      k => V(x + 1.9 - k * 0.7, y + 1.5, z + 4.6 - k * 1.5),
      () => V(x, y + 1.28, z),
      38,
      () => {
        sfx('thunder');
        mood.flash = 1;
        root.visible = false;
        shot(0.5, () => caption(n.label, '……宿題、ぜんぶ おわったの？'));
      }
    ],
    [
      2.6,
      () => {
        const p = player.pos,
          f = player.face + 0.35;
        return V(p.x + Math.sin(f) * 1.5, p.y + 1.12, p.z + Math.cos(f) * 1.5);
      },
      () => V(player.pos.x, player.pos.y + 1.08, player.pos.z),
      36,
      () => caption('ぼく', '……………………。')
    ],
    [
      2.4,
      k => V(x + 0.3, y + 1.46, z + 1.7 - k * 0.7),
      () => V(x, y + 1.44, z),
      34,
      () => {
        caption(n.label, 'そう。……まっしろ、なのね。');
        mood.flash = 1;
        sfx('yami');
      }
    ],
    [
      6.4,
      k => P(9 + k * 5, 95 - k * 12, 1.5 + k),
      k => {
        const a = boss.aim();
        a.y = THREE.MathUtils.lerp(y + 4, a.y - 4, ease(clamp(k * 2.2)));
        return a;
      },
      62,
      () => {
        caption('', '');
        flashNow(1);
        mood.flash = 1;
        sfx('thunder');
        n.gone = root.visible = true;
        bolt(x, y, z);
        boss.go = 0.12;
        boss.want = 0.5;
        quake(1);
        shot(1.5, () => {
          sfx('alarm');
          $('alarmBig').textContent = K.head;
          $('alarmSub').textContent = '怒りで 巨大化した お母さん';
          $('alarmNum').textContent = `たまった宿題　${K.count.toLocaleString()}${K.unit}`;
          $('alarm').hidden = false;
        });
        shot(2.6, () => {
          sfx('roar', ev.kind);
          quake(0.8);
        });
      }
    ]
  ];
}
function opening() {
  ev.phase = 'film';
  ev.t = 0;
  $('app').classList.remove('omen');
  muster();
  if (ev.kind === 'ryu') {
    after(5.5, () => {
      omen.dragon = 0;
    });
  }
  const again = !once('open:' + ev.kind),
    J = who.jii,
    sd = K.side || 1,
    sky = ev.kind === 'alien' ? 62 : 0,
    back = sky ? 30 : 0; // 宇宙人は 校舎の 上の 空に いるので、見上げる
  const first = [
    [
      4.6,
      [sky ? [20, 43, 1.3] : [-24, 70, 1.5], sky ? [17, 42, 1.2] : [-15, 67, 2.6]],
      [
        [14, 190, 13 + sky],
        [2, 190, 22 + sky]
      ],
      sky ? 60 : 52,
      () => {
        sfx('alarm');
        $('alarmBig').textContent = K.head;
        $('alarmSub').textContent = K.name;
        $('alarmNum').textContent = `確認された数　${K.count.toLocaleString()}${K.unit}`;
        $('alarm').hidden = false;
        shot(1.2, () => caption('', K.despair[0]));
      }
    ],
    [
      3.8,
      [
        [17 * sd, 72 - back, 1.1],
        [12 * sd, 70 - back, 1.4]
      ],
      [
        [-14 * sd, 170, 15 + sky],
        [-6 * sd, 170, 21 + sky]
      ],
      sky ? 46 : 30,
      () => {
        $('alarm').hidden = true;
        quake(0.5);
        sfx('roar', ev.kind);
        caption('', again ? '' : K.despair[1]);
      }
    ]
  ];
  play(
    [
      ...(ev.kind === 'raibo' ? raiboFilm() : first),
      [
        6.2,
        [
          [0.9, 58.5, 0.45],
          [0.4, 67, 0.95]
        ],
        [
          [0, 44, 1.75],
          [0, 54, 1.35]
        ],
        29,
        () => {
          $('alarm').hidden = true;
          march();
          sfx('march');
          shot(0.9, () => speak(K.cool[0]));
          if (!again) shot(3.5, () => speak(K.cool[1]));
        }
      ],
      [
        2.4,
        near(J, 0.55, 1.25, 1.42),
        head(J),
        34,
        () => {
          post();
          for (const m of deco) m.visible = false;
          J.pose = 'shoulder';
          caption(J.label, 'さあ、やるか。');
          sfx('blip', 0.7);
          sfx('taiko', 1);
        }
      ],
      [
        1.5,
        [
          [0, 52, 1.2],
          [0, 54.5, 3.2]
        ],
        [
          [0, 74, 2],
          [0, 78, 1]
        ],
        62,
        () => {
          for (const m of deco) m.visible = true;
          for (const n of W.squad) {
            n.ctrl = null;
          }
          freeze(false);
          for (const n of W.squad) {
            n.jv = rr(6, 9);
            n.jy = 0.01;
            n.gcd = rr(0.3, 1);
          }
          for (let i = 0; i < N[1] * 0.7; i++) spawn(N[1], 0, true);
          sfx('dash');
          caption('みんな', 'おう！');
        }
      ]
    ],
    () => {
      $('alarm').hidden = true;
      if (!W.squad[0].ctrl) {
        post();
        freeze(false);
      }
      player.lock = false;
      ev.phase = 'fight';
      ev.t = 0;
      spawnT = 0;
      if (!W.foes.length) for (let i = 0; i < N[1] * 0.7; i++) spawn(N[1], 0, true);
      const T = beginTut();
      W.easy = T;
      W.maxTok = 1;
      if (T) W.foes.splice(3);
      actBanner(
        {
          two: '群れを くいとめろ',
          waves: '3つの 波',
          guard: `${GUARD}秒 まもりぬけ`,
          boss: '親玉が 来る！',
          last: 'さいごの 戦い'
        }[ev.form],
        T ? '' : K.tip
      );
      api.hint('');
    }
  );
}
function crisis() {
  ev.crisis = true;
  ev.phase = 'crisis';
  ev.t = 0;
  clearMarks();
  if (Math.random() < 0.55)
    after(13, () => {
      if (fighting() && ev.crisis) wreck();
    });
  if (boss) {
    boss.want = 1;
    boss.go = Math.max(boss.go, ev.kind === 'raibo' ? 0.5 : 0.35);
  } else if (mob) mob.peek = 1;
  const n = who[K.crisis[1][0]] || who.jii,
    look = () => face()[0];
  // 顔から r（顔の 大きさの 何ばい）はなれた、村がわの 場所。h=高さ（0=地面 1=顔）
  const from = (r, h, s) => k => {
    const [a, z_] = face(),
      q = Math.atan2(arena.x - a.x, arena.z - a.z) + s,
      d = z_ * r * (1 - 0.1 * k),
      x = a.x + Math.sin(q) * d,
      z = a.z + Math.cos(q) * d,
      g = heightAt(x, z);
    return V(x, Math.max(g + 1.3, g + (a.y - g) * h), z);
  };
  const [h0, s0] = { dokuro: [0.85, 0.35], kaiju: [0.03, -0.4] }[ev.kind] || [0.03, 0.3]; // 木や 家に かくれない 高さと 横
  const L = [
      [
        2.6, // 足もとから 顔まで、見上げる
        from(6, h0, s0),
        k => {
          const a = look();
          a.y = THREE.MathUtils.lerp(heightAt(a.x, a.z) + 4, a.y, ease(clamp(k * 1.6)));
          return a;
        },
        54,
        () => {
          quake(0.9);
          caption('', K.crisis[0]);
          flashNow(0.25, '#000');
        }
      ],
      [
        2, // 顔の まえ。ほえる
        ...(ev.kind === 'raibo'
          ? [from(5.6, 0.8, 0.42), () => look().add(V(0, 5, 0))] // 右手の やみと 顔が、両方 見える ところ
          : [from(3.1, 0.86, -0.22), look]),
        46,
        () => {
          sfx('roar', ev.kind);
          quake(1);
        }
      ],
      [
        3,
        near(n, 0.4, 1.45, n.tall - 0.55),
        head(n),
        38,
        () => {
          freeze(true);
          n.down = 0;
          n.pose = GEAR[n.id]?.r[1] > 4 ? 'idle' : 'shoulder';
          n.aimGun = false;
          for (const m of deco) m.visible = false;
          speak(K.crisis[1]);
        }
      ]
    ],
    fin = () => {
      for (const m of deco) m.visible = true;
      freeze(false);
      ev.phase = 'fight';
      ev.t = 0;
      bossT = 2.4;
      W.maxTok = 1;
      if (here && !player.car) {
        cam.yaw = arena.a + Math.PI;
        cam.pitch = 0.02;
      }
      W.boss = bossAim;
      api.hint('');
      actBanner(K.boss, '');
    };
  for (const f of W.foes) f.fx = f.fz = 0;
  player.inv = 9;
  play(L, () => {
    player.inv = 1;
    fin();
  });
}
/* ---------- うしろの 大群 ---------- */
let hst = 5,
  surge = 0,
  thr = 0;
export const horde = () => {
  if (!mob) return [];
  const L = [];
  for (const q of mob.U) {
    if (q.z || q.st === 'gone' || q.st === 'hit') continue;
    const [x, z] = toW(q.u, q.v);
    L.push([x, z, q.s * (q.tall || 1.5) > 7 ? 1 : 0]);
  }
  for (const f of W.foes) if (f.st !== 'dead') L.push([f.x, f.z, 0]);
  if (boss && boss.want > 0) {
    const a = boss.aim();
    L.push([a.x, a.z, 2]);
  }
  return L;
};
const SIZE = {
  giant: 1.7,
  alien: 0.7,
  kaiju: 1.3,
  dokuro: 0.9,
  tako: 1,
  tanabata: 1.2,
  suika: 1.4,
  ryu: 1.1,
  raibo: 1
};
function horde_(q) {
  // 大群も、列から 岩や 星を なげてくる
  if (!fighting() || film || W.easy || teaching() || hst > 0 || !mob || ev.t < 6) return false;
  hst = rr(9, 13) - front.k * 3;
  const a = q?.u !== undefined && q.v < 150 ? mob.at(q) : bossAim(),
    n = front.k > 0.5 ? 3 : 2;
  if ((thr = (thr + 1) % 3) === 1) log('大群が なげてきた！', 'foe');
  for (let i = 0; i < n; i++)
    after(i * 0.45, () => {
      if (!fighting()) return;
      const p = i ? pick(W.squad).pos : who_(),
        x = p.x + rr(-2, 2),
        z = p.z + rr(-2, 2);
      mark(x, z, 2.5, 2.5);
      toss(a, V(x, gy(x, z), z), 2.5, SIZE[ev.kind] || 1, e => {
        boomFx(e.x, e.y + 0.4, e.z, 1.2, W.col);
        strikeAt(x, z, 2.5, 11, 8, 2.4);
        sfx(ev.kind === 'suika' ? 'splat' : 'boom', 0.5);
        quake(0.3, e);
      });
      sfx('whistle');
    });
  return true;
}
function hordeStep(dt) {
  // 村の まもりが へるほど、大群が 村へ なだれこむ
  hst -= dt;
  const want = W.easy ? 0 : clamp((88 - ev.vill) / 62);
  front.k += clamp(want - front.k, -0.06, 0.035) * dt * 4;
  if (hst < -3) horde_(mob.U[(Math.random() * mob.U.length) | 0]);
  const s = front.k > 0.66 ? 2 : front.k > 0.28 ? 1 : 0;
  if (s > surge) {
    surge = s;
    log(s > 1 ? '村に なだれこんだ！' : '大群が 前へ！', 'foe');
    sfx('roar', ev.kind);
    quake(0.6);
  } else if (s < surge - (front.k < 0.2 ? 0 : 1)) {
    surge = s;
    log('押しかえした！', 'me');
  }
}

/* ---------- 親玉 ---------- */
const face = () => boss?.face() || mob.face?.() || [bossAim(), 10];
function bossAim() {
  if (boss) return boss.aim();
  const A = mob.alive();
  return mob.at(A[aimI % A.length]);
}
function bossHurt(d, me) {
  if (!ev.crisis || !fighting()) return;
  d *= (stag > 0 ? 1.7 : 0.5) * (me && buff > 0 ? 1.6 : 1); // ひるませてからが 本番
  bossHp = Math.max(0, bossHp - d);
  boss?.hit();
  ev.hp = Math.max(0, (50 * bossHp) / bossMax);
  if (ev.kind === 'raibo' && boss && !boss.rage && bossHp < bossMax * 0.5 && bossHp > 0) {
    // はんぶんを きると、もっと 怒る
    boss.rage = 1;
    sfx('roar', ev.kind);
    quake(1);
    mood.flash = 1;
    flashNow(0.4, '#4a1a7a');
    after(0.3, () => call('もっと 怒った！', 'ダークマターが ふくらむ', 'foe', 1.8));
  }
  if (me) {
    combo();
    if (ev.phase === 'fight') power_(d * 0.0004);
    if (!(stag > 0) && !ride) brk += 0.007;
    num(bossAim().add(tmp.set(rr(-3, 3), rr(-3, 3), rr(-3, 3))), Math.round(d), ride ? 'crit' : '');
  }
}
const who_ = () =>
  here && W.heroIn() && Math.random() < 0.6 ? player.pos : (pick(W.squad.filter(n => !(n.down > 0))) || W.squad[0]).pos;
const limb = p => {
  if (boss || !mob) return;
  const A = mob.alive(),
    [u, v] = toL(p.x, p.z);
  aimI++;
  const q = A[aimI % A.length];
  q.goal = [u, v + 20];
  after(1, () => {
    q.bt = 1.2;
    q.sl = 1.5;
  });
  after(2.6, () => {
    q.goal = null;
  });
};
// 親玉の わざ。よける・ジャンプの ときは、そのボタンが 光る（battle.js）
// then＝わざの つづき。ひるんだら、そこで とまる
let gen = 0;
const then = (t, f) => {
  const g = gen;
  after(t, () => fighting() && g === gen && !(stag > 0) && f());
};
const BOSS = {
  slam() {
    const T = 2.4 * lv().tell;
    const p = who_(),
      x = p.x + rr(-1, 1),
      z = p.z + rr(-1, 1);
    limb(p);
    sfx('roar', ev.kind);
    mark(x, z, 5.2, T, () => {
      const y = gy(x, z);
      if (boss) line(bossAim(), V(x, y, z), W.col, 1.6, 0.3, true, 0.6);
      for (let i = 0; i < 3; i++) boomFx(x + rr(-2, 2), y + 0.4, z + rr(-2, 2), 2, W.col);
      strikeAt(x, z, 5.2, 24, 15, 3);
      wave(x, z, 22, 13, 6.5);
      sfx('stomp', 1);
      sfx('boom', 0.8);
      quake(0.9, { x, z });
      flashNow(0.16);
    });
    return 5;
  },
  rain() {
    const T = 1.9 * lv().tell;
    boss?.act?.('rain', T + 3);
    for (let i = 0; i < 11; i++)
      then(i * 0.3, () => {
        const p = who_(),
          q = i % 3 ? 5 : 0.8,
          x = p.x + rr(-q, q),
          z = p.z + rr(-q, q);
        const big = ['tanabata', 'suika'].includes(ev.kind);
        if (big) toss(V(x + rr(-12, 12), gy(x, z) + 62, z + rr(-12, 12)), V(x, gy(x, z), z), T, 1.3);
        mark(x, z, 2.3, T, () => {
          const y = gy(x, z);
          if (ev.kind === 'raibo') {
            bolt(x, y, z);
            if (i % 3 === 0) sfx('thunder');
            mood.flash = Math.max(mood.flash, 0.5);
          } else if (!big) line(V(x + rr(-4, 4), y + 46, z + rr(-4, 4)), V(x, y, z), W.col, 0.5, 0.22);
          else if (ev.kind === 'suika') sfx('splat', 0.5);
          boomFx(x, y + 0.3, z, 1, W.col);
          strikeAt(x, z, 2.3, 13, 8, 2.4);
          if (i % 2) sfx('boom', 0.35);
        });
      });
    sfx('whistle');
    return 6;
  },
  sweep() {
    const T = 2.3 * lv().tell;
    boss?.act?.('sweep', T + 3);
    const s = Math.random() < 0.5 ? 1 : -1,
      [, v] = toL(player.pos.x, player.pos.z),
      v0 = here ? clamp(v, 50, 74) : 61,
      a = P(-26 * s, v0, 0),
      b = P(26 * s, v0, 0);
    hop(lane(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z), 52, 3, T, null, 3));
    sfx('charge');
    then(T, () => {
      sweep = { s, v: v0, t: 0, T: 3 };
      sfx('laser');
    });
    return 6;
  },
  wave() {
    const T = 1.6 * lv().tell;
    if (ev.kind === 'raibo') {
      boss.act('shout', T + 4.4);
      ['宿題 やりなさーい！！', 'いつまで 遊んでるの！！', 'ゲームは 1日 1時間！！'].forEach((s, i) =>
        then(T - 0.5 + i * 2.1, () => {
          num(bossAim().add(tmp.set(0, 15, 0)), s, 'crit', 1.8);
          sfx('roar', ev.kind);
        })
      );
    }
    const c = P(0, 82, 0);
    mark(c.x, c.z, 4, T);
    for (let i = 0; i < 3; i++)
      then(T + i * 2.1, () => {
        wave(c.x, c.z, 44, 12, 7.5);
        boomFx(c.x, c.y + 0.5, c.z, 1.8, 0xc0a080);
        sfx('stomp', 1);
        quake(0.7, c);
      });
    return 8.5;
  },
  // 雷母：右手の ダークマターを なげつける
  yami() {
    const T = 3 * lv().tell;
    const p = who_(),
      x = p.x + rr(-1, 1),
      z = p.z + rr(-1, 1),
      y = gy(x, z),
      R = boss.rage ? 7.4 : 6.2;
    boss.act('yami', T + 0.5);
    sfx('yami');
    then(T - 0.9, () => {
      const k = boss.dm.scale.x;
      toss(boss.hand(), V(x, y + 1, z), 0.9, k, null, ['darkm', 1]);
      boss.size = 0;
      sfx('launch');
    });
    mark(x, z, R, T, () => {
      for (let i = 0; i < 4; i++) boomFx(x + rr(-3, 3), y + 0.5, z + rr(-3, 3), 2.2, i % 2 ? 0x8a40ff : 0x2a1040);
      for (let i = 0; i < 26; i++) puff(x + rr(-R, R), y + rr(0, 4), z + rr(-R, R), rr(2, 4.5), 1.8, 0x140a20);
      strikeAt(x, z, R, 26, 16, 3.4);
      wave(x, z, 24, 12.5, 6.5);
      sfx('boom', 1.1);
      sfx('thunder');
      quake(1, { x, z });
      flashNow(0.3, '#2a0a4a');
    });
    return 5.6;
  },
  roll() {
    const T = 2.3 * lv().tell;
    const s = Math.random() < 0.5 ? 1 : -1,
      p = who_(),
      [u, v] = toL(p.x, p.z),
      a = P(u * 0.3 - s * 6, 104);
    void v;
    for (let i = 0; i < 2; i++)
      then(i * 2.6, () => {
        const q = i ? who_() : p,
          B = Math.atan2(q.x - a.x, q.z - a.z);
        lane(a.x, a.z, B, 78, 7, T, null, 3.2);
        sfx('charge');
        then(T, () => {
          const m = model('suikaface', scene);
          rolls.push({ m, x: a.x, z: a.z, a: B, d: 0, r: 3.3 });
          m.scale.setScalar(3.3 / 0.17);
          sfx('roll');
        });
      });
    return 7.5;
  },
  fire() {
    const T = 2.3 * lv().tell;
    const p = { ...who_() };
    sfx('roar', ev.kind);
    for (let w = 0; w < 2; w++)
      then(w * 3.4, () => {
        const o = w ? 0.17 : 0,
          c = P(0, 100);
        for (const i of [-1, 0, 1]) {
          const B = Math.atan2(p.x - c.x, p.z - c.z) + i * 0.36 + o * (i || 1);
          lane(c.x, c.z, B, 74, 3.6, T, null, 2.4);
          then(T, () => {
            fires.push({ x: c.x, z: c.z, a: B, d: 4 });
          });
        }
        sfx('charge');
        then(T, () => {
          if (boss) boss.ray = 1;
          sfx('launch');
          after(0.9, () => {
            if (boss) boss.ray = 0;
          });
        });
      });
    return 8;
  },
  summon() {
    sfx('roar', ev.kind);
    for (let i = 0; i < 4; i++) then(i * 0.2, () => spawn(N[1] + 3, 1));
    return 3.4;
  }
};
// 空から おちる ぎざぎざの いなずま
function bolt(x, y, z) {
  let a = V(x + rr(-7, 7), y + 52, z + rr(-7, 7));
  for (let i = 5; i >= 0; i--) {
    const b = i ? V(x + rr(-1, 1) * i, y + i * 9 + rr(-2, 2), z + rr(-1, 1) * i) : V(x, y, z);
    line(a, b, 0xfff6c0, 0.34, 0.24);
    line(a, b, W.col, 1.1, 0.24, true, 0.5);
    a = b;
  }
}
const rolls = [],
  fires = [];
function bossThings(dt) {
  // ころがる 大玉・地をはう 炎
  for (let i = rolls.length - 1; i >= 0; i--) {
    const q = rolls[i];
    q.d += dt * 24;
    const x = q.x + Math.sin(q.a) * q.d,
      z = q.z + Math.cos(q.a) * q.d,
      R = q.d / q.r,
      k = 3.3 / 0.17,
      y = gy(x, z);
    q.m.rotation.set(R, q.a, 0, 'YXZ');
    tmp.set(0, -0.165 * k, 0).applyEuler(q.m.rotation);
    q.m.position.set(x + tmp.x, y + q.r + tmp.y, z + tmp.z);
    puff(x, y + 0.3, z, 1.6, 0.9, 0xa89878);
    strikeAt(x, z, q.r, 18, 15, 3.2, '赤い 帯の 外へ 出れば あたらない');
    player.shake = Math.max(player.shake, 0.1);
    if (q.d > 78) {
      scene.remove(q.m);
      juice_(x, y + 2, z, 3);
      sfx('splat');
      rolls.splice(i, 1);
    }
  }
  for (let i = fires.length - 1; i >= 0; i--) {
    const q = fires[i];
    for (let j = 0; j < 3; j++) {
      q.d += dt * 10;
      const x = q.x + Math.sin(q.a) * q.d,
        z = q.z + Math.cos(q.a) * q.d,
        y = gy(x, z);
      for (let s = 0; s < 3; s++)
        spark(
          x + rr(-1.4, 1.4),
          y + rr(0, 1),
          z + rr(-1.4, 1.4),
          rr(-1, 1),
          rr(3, 10),
          rr(-1, 1),
          s ? W.col : 0xffffff,
          rr(0.3, 0.7),
          rr(0.6, 1.4),
          0
        );
      if (j === 0) {
        strikeAt(x, z, 1.9, 16, 9, 3.4, '赤い 帯と 帯の すきまが 安全');
        puff(x, y + 1, z, 1.8, 0.7, 0xa0ffe0);
      }
    }
    if (q.d > 74) fires.splice(i, 1);
  }
}
const juice_ = (x, y, z, k) => {
  const [u, v] = toL(x, z);
  juice(u, y, v, k);
};
const STAG = 8; // ひるんで いる 秒数
// 親玉が ひるむ：わざを やめて、ふらふらに なる
function stagger() {
  brk = 0;
  stag = STAG;
  gen++;
  due = false;
  bossT = 1;
  clearMarks();
  sweep = null;
  for (const q of rolls) scene.remove(q.m);
  rolls.length = fires.length = 0;
  if (boss && 'ray' in boss) boss.ray = 0;
  sfx('ng');
  sfx('roar', ev.kind);
  sfx('stomp', 1);
  pace.hit(0.22);
  quake(0.9);
  buzz(60);
  flashNow(0.35, '#ffe89a');
  call('ひるんだ！', '', 'act low', 1.3);
  const [a, r] = face();
  for (let i = 0; i < 46; i++)
    spark(
      a.x,
      a.y,
      a.z,
      rr(-22, 22),
      rr(-10, 22),
      rr(-22, 22),
      i % 2 ? 0xffe060 : 0xffffff,
      rr(0.6, 1.3),
      rr(0.8, 1.8),
      6
    );
  burst(a.x, a.y, a.z, 0.15, 40, r * 0.16);
}
// ふらふらの しるし：頭の まわりを 星が まわる
let dizzy = null;
function stars(now) {
  const on = stag > 0 && ev.crisis && fighting();
  if (!dizzy) {
    if (!on) return;
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 + Math.PI / 2,
        r = i % 2 ? 0.45 : 1;
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    dizzy = new THREE.InstancedMesh(
      new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).translate(0, 0, -0.15),
      new THREE.MeshBasicMaterial({ color: 0xffe14a, fog: false }),
      7
    );
    dizzy.frustumCulled = false;
    scene.add(dizzy);
  }
  dizzy.visible = on;
  if (!on) return;
  const [a, r] = face(),
    k = Math.min(1, (STAG - stag) * 3, Math.max(0.01, stag * 2)),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  for (let i = 0; i < 7; i++) {
    const w = (i / 7) * 6.283 + now * 2.6;
    q.setFromEuler(e.set(0, now * 4 + i, 0.2));
    m.compose(
      V(a.x + Math.cos(w) * r * 1.35, a.y + r * (0.42 + Math.sin(w * 2) * 0.12), a.z + Math.sin(w) * r * 1.35),
      q,
      V(1, 1, 1).multiplyScalar(r * 0.27 * k)
    );
    dizzy.setMatrixAt(i, m);
  }
  dizzy.instanceMatrix.needsUpdate = true;
}
const short = t => t.replace(/^(食堂の|消防団の|役場の|スタンドの|田中の|駄菓子屋の)/, '');
function updateBoss(dt) {
  bossThings(dt);
  if (sweep) {
    const q = sweep;
    q.t += dt;
    const k = q.t / q.T,
      p = P((-26 + 52 * k) * q.s, q.v, 0.1),
      o = boss?.mouth?.() || bossAim();
    line(o, p, 0xffffff, 0.22, 0.05);
    line(o, p, W.col, 0.9, 0.06, true, 0.5);
    for (let i = 0; i < 6; i++)
      spark(p.x, p.y + 0.2, p.z, rr(-5, 5), rr(2, 11), rr(-5, 5), i % 2 ? W.col : 0xfff0c0, rr(0.3, 0.7), 0.35, 9);
    puff(p.x, p.y + 0.4, p.z, 1.3, 0.9, 0x6a5a50);
    strikeAt(p.x, p.z, 1.7, 17, 9, 0.9, '黄色い 帯は、光が くる 直前に ジャンプ');
    player.shake = Math.max(player.shake, 0.12);
    if (boss && 'ray' in boss) boss.ray = 1;
    if (k >= 1) {
      sweep = null;
      if (boss && 'ray' in boss) boss.ray = 0;
    }
  }
  if (stag > 0) {
    stag -= dt;
    const a = bossAim();
    if (Math.random() < 0.5) spark(a.x + rr(-5, 5), a.y + rr(-3, 3), a.z + rr(-5, 5), 0, 3, 0, 0xffe060, 0.6, 0.7, 0);
    if (stag <= 0) {
      bossT = 1.6;
    }
    return;
  }
  if (brk >= 1) {
    stagger();
    return;
  }
  bossT -= dt;
  if (bossT < 0 && !sweep) {
    if (due) {
      // さっきの 攻撃を よけきれたか。くらうと 村の まもりも へる
      due = false;
      if (!bit || lv().keep) {
        brk += 0.5;
        num(player.pos.clone().setY(player.pos.y + 2.2), 'よけた！', 'crit', 0.8);
        sfx('ok');
      } else {
        ev.vill = Math.max(1, ev.vill - 5 * lv().drain);
      }
    }
    if (brk < 1) {
      const L = N[3];
      bossT = BOSS[L[(st.r = (st.r ?? -1) + 1) % L.length]]() * (ev.hp < 22 || boss?.rage ? 0.8 : 1);
      due = true;
      bit = false;
    }
  }
}
// 親玉の弱点へ とびついて、めったうち
function leap() {
  const from = player.pos.clone(),
    A = bossAim(),
    L = V(from.x - A.x, 0, from.z - A.z).normalize(),
    R = boss ? { giant: 13, alien: 6, kaiju: 21, dokuro: 27, tanabata: 8, suika: 17, ryu: 9, raibo: 13 }[ev.kind] : 5,
    lo = ev.kind === 'alien' ? -9 : 0,
    goal = () => {
      const a = bossAim();
      a.y += lo;
      return a.addScaledVector(L, R);
    };
  stag = 9;
  sfx('dash');
  sfx('launch');
  player.face = Math.atan2(-L.x, -L.z);
  if (!inView(A.x, A.z, 0.6)) cam.yaw = player.face + Math.PI - 0.4;
  player.fly = {
    t: 0,
    T: 1.05,
    pose: 'dash',
    roll: 1.1,
    step: k => {
      const g = goal(),
        q = ease(k);
      player.pos.lerpVectors(from, g, q);
      player.pos.y += Math.sin(q * Math.PI) * 7;
      for (let i = 0; i < 3; i++)
        spark(player.pos.x, player.pos.y + 1, player.pos.z, rr(-1, 1), rr(-1, 1), rr(-1, 1), 0xa0e0ff, 0.6, 0.3, 0);
    },
    done: () => {
      ride = { t: 0, n: 0, cd: 0 };
      hitRide();
      player.fly = {
        t: 0,
        T: 99,
        pose: 'a',
        roll: 0,
        step: (k, dt) => {
          const g = goal();
          player.pos.lerp(g, Math.min(1, dt * 14));
          ride.t += dt;
          ride.cd -= dt;
          if (ride.p > 0) {
            ride.p -= dt;
            player.fly.roll = (1 - ride.p / 0.2) * 6.28 * (ride.n % 3 === 0 ? 1 : 0);
          }
          if (ride.t > 3.8 || ride.n >= 14 || !fighting()) off();
        }
      };
    }
  };
  const off = () => {
    const p0 = player.pos.clone(),
      q = at(rr(-4, 4), 62),
      to = V(q.x, gy(q.x, q.z), q.z);
    bossHurt(60, true);
    sfx('boom', 1);
    flashNow(0.4);
    burst(p0.x - L.x * 3, p0.y, p0.z - L.z * 3, 0.7, 60, 1.6);
    pace.hit(0.09);
    ride = null;
    stag = 0;
    bossT = 2;
    player.fly = {
      t: 0,
      T: 1,
      pose: 'spin',
      roll: 0,
      step: k => {
        player.pos.lerpVectors(p0, to, k);
        player.pos.y += Math.sin(k * Math.PI) * 9;
        player.fly.roll = -k * 12.57;
      },
      done: () => {
        player.inv = 0.8;
        explode(to.x, to.y + 0.2, to.z, 5, 40, { by: 'me', up: 8 });
        sfx('stomp', 0.7);
        player.air = false;
        player.jumps = 0;
      }
    };
  };
}
function hitRide() {
  if (!ride || ride.cd > 0) return;
  ride.cd = 0.13;
  ride.n++;
  ride.p = 0.2;
  player.fly && ((player.fly.pose = ['a', 'b', 'c'][ride.n % 3]), (player.fly.t = 0.012 * 99 * 0.4));
  const p = player.pos;
  bossHurt(26, true);
  sfx(ride.n % 3 ? 'hit' : 'bighit');
  buzz(20);
  pace.hit(0.03);
  arc(p.x, p.y + 1, p.z, player.face, 2.6, 0xfff0a0, rr(-1, 1));
  for (let i = 0; i < 12; i++)
    spark(
      p.x + Math.sin(player.face) * 2,
      p.y + 1,
      p.z + Math.cos(player.face) * 2,
      rr(-9, 9),
      rr(-4, 9),
      rr(-9, 9),
      i % 2 ? 0xfff0c0 : W.col,
      rr(0.3, 0.7),
      0.35,
      7
    );
  player.shake = 0.16;
}

/* ---------- ぼくの こうげき ---------- */
const mul = () => (1 + Math.min(0.6, cmb * 0.012)) * (buff > 0 ? 1.7 : 1);
// 視点は 自分で 動かす。ねらいは、いちばん 近い敵へ 自動で あう（画面に うつっている 敵が さき）
const inView = (x, z, w = 0.85) =>
  Math.abs(wrap(Math.atan2(x - player.pos.x, z - player.pos.z) - (cam.yaw + Math.PI))) < w;
let locked = null;
function aimed() {
  const p = player.pos;
  let b = null,
    s = 1e9;
  for (const q of W.foes) {
    if (q.st === 'dead' || (q.st === 'in' && q.t < 0.4)) continue;
    const d = q.dist(p);
    if (d > 48) continue;
    const k = d + (inView(q.x, q.z) ? 0 : 12) - (q === locked ? 1.5 : 0);
    if (k < s) {
      s = k;
      b = q;
    }
  }
  return (locked = b);
}
function sight() {
  const e = aimed();
  if (!ev.crisis) return e;
  const a = bossAim();
  return e && (e.dist(player.pos) < 14 || (!inView(a.x, a.z) && inView(e.x, e.z))) ? e : null;
} // null で ev.crisis なら 親玉
function pickAir() {
  let b = null,
    s = 17;
  const p = player.pos;
  for (const f of W.foes) {
    if (f.st === 'dead' || f.st === 'in') continue;
    const d = f.mid().distanceTo(p) + (inView(f.x, f.z) ? 0 : 6);
    if (d < s) {
      s = d;
      b = f;
    }
  }
  return b;
}
function dash(f) {
  // 空中から 敵へ つっこむ
  const p0 = player.pos.clone(),
    d = f.mid().distanceTo(p0);
  player.face = Math.atan2(f.x - p0.x, f.z - p0.z);
  sfx('dash');
  player.fly = {
    t: 0,
    T: clamp(d / 36, 0.09, 0.4),
    pose: 'dash',
    roll: 1.15,
    step: k => {
      const m = f.mid();
      m.y -= 0.8;
      player.pos.lerpVectors(p0, m, k * 0.96);
      for (let i = 0; i < 2; i++) spark(player.pos.x, player.pos.y + 0.9, player.pos.z, 0, 0, 0, 0xa0e8ff, 0.3, 0.4, 0);
    },
    done: () => {
      const m = f.mid();
      if (f.st !== 'dead') f.hurt(26 * mul() * (arm().k || 1), { by: 'me', x: p0.x, z: p0.z, up: 7, push: 5 });
      sfx('bighit');
      pace.hit(0.06);
      boomFx(m.x, m.y, m.z, 0.6, 0xffe0a0);
      player.shake = 0.2;
      buzz(30);
      const p = player.pos;
      p.y = Math.max(p.y, gy(p.x, p.z) + 0.6);
      player.air = true;
      player.vy = 9;
      player.jumps = 1;
      player.flip = 1;
      player.fell = p.y;
      player.inv = Math.max(player.inv, 0.3);
      acd = 0.08;
    }
  };
}
// 武器が 長いほど、遠くから なぐれる
const reach = () => 4.2 + (arm().R || 0) * 0.7;
function attack() {
  if (film || !here || player.stun > 0 || player.dodge > 0) return;
  if (ride) {
    hitRide();
    return;
  }
  if (player.fly || acd > 0) {
    want = 0.25;
    return;
  }
  want = 0;
  if (player.car) {
    mine.c.boost = 1.2;
    sfx('engine');
    acd = 1;
    return;
  }
  const p = player.pos,
    g = gy(p.x, p.z);
  if (player.air && p.y - g > 0.8) {
    const f = pickAir();
    if (f) {
      dash(f);
      return;
    }
  }
  const f = nearFoe(p, reach(), f => f.y + f.h + f.lift - p.y < 3.4),
    U = arm();
  if (f) {
    // バット：1・2・3（まわりに 多いと 回転）
    if (clock - stepT > 0.9) step = 0;
    const many = W.foes.filter(q => q.st !== 'dead' && q.dist(p) < 3.6 + q.r).length > 2,
      s = step === 2 ? (many ? 'spin' : 'c') : step ? 'b' : 'a',
      T = { a: 0.28, b: 0.28, c: 0.46, spin: 0.5 }[s] * (U.slow || 1);
    step = (step + 1) % 3;
    stepT = clock + T;
    acd = T * 0.92;
    const d = f.dist(p),
      a = Math.atan2(f.x - p.x, f.z - p.z);
    player.face = a;
    player.atk = { s, t: 0, T };
    const go = clamp((d - f.r - 1 - (U.R || 0) * 0.6) * 11, 0, 30);
    player.kb = [Math.sin(a) * go, Math.cos(a) * go];
    sfx(...(U.se || ['swish']));
    const t0 = T * (s === 'c' ? 0.5 : 0.38);
    for (let i = 0; i < (U.hits || 1); i++) after(t0 + i * 0.08, () => hitArea(s, U));
    if (s === 'spin') after(T * 0.75, () => hitArea('spin', U));
    return;
  }
  const e = sight(),
    t = ev.crisis && bossAim();
  if (!e && !t) {
    const q = mob?.pick?.(p.x, p.z, cam.yaw + Math.PI);
    if (q) hordeShot(q, U);
    else acd = 0.2;
    return;
  }
  const b = !e,
    q = b ? t : e.mid(),
    a = Math.atan2(q.x - p.x, q.z - p.z),
    st_ = K.me.style === 'hook' ? 'rocket' : K.me.style;
  if (player.speed < 1 || Math.abs(wrap(a - player.face)) > 1.7) player.face = a;
  if (U.far) return waza(U, b ? bossAim : e, b ? null : e);
  player.aimA = a;
  player.gunT = 0.32;
  acd = N[5];
  const h = player.bones.rf.getWorldPosition(V(0, 0, 0));
  h.x += Math.sin(a) * 0.5;
  h.z += Math.cos(a) * 0.5;
  sfx(
    {
      rocket: 'launch',
      bolt: 'zap',
      volt: 'zap',
      ball: 'homerun',
      taru: 'swish',
      salt: 'swish',
      light: 'zap',
      pulse: 'taiko',
      smoke: 'launch'
    }[st_] || 'gun',
    st_ === 'pulse' ? 0.5 : undefined
  );
  const D = N[4] * mul();
  if (b) shoot(st_, h, bossAim, 0, { big: 1.5, done: () => bossHurt(D, true) });
  else {
    const s = shoot(st_, h, e, 0, {
      big: 1.3,
      done: () => {
        if (e.st !== 'dead') e.hurt(D, { by: 'me', gun: 1, x: p.x, z: p.z, push: 3 });
      }
    });
    void s;
  }
  for (let i = 0; i < 4; i++)
    spark(h.x, h.y, h.z, rr(-1, 1) + Math.sin(a) * 3, rr(0, 2), rr(-1, 1) + Math.cos(a) * 3, STY[st_].c, 0.16, 0.2);
}
// 買った 武器を ふって、わざを とばす
let swN = 0;
function waza(U, target, e, done) {
  const p = player.pos,
    from = V(p.x, p.y, p.z);
  if (U.slow > 1.2) player.face = e || !target ? player.face : Math.atan2(target().x - p.x, target().z - p.z);
  player.slash = { s: swN++ % 2 ? 'b' : 'a', t: 0, T: 0.3 * (U.slow || 1) };
  acd = N[5] * (U.slow || 1);
  sfx(...U.se);
  after(0.09, () => {
    if (e?.st === 'dead') return;
    const h = V(p.x + Math.sin(player.face) * 0.9, p.y + 1, p.z + Math.cos(player.face) * 0.9),
      D = N[4] * U.fk * mul();
    arc(p.x, p.y + 1, p.z, player.face, 1.5 + U.R * 0.5, U.c, swN % 2 ? 0.3 : -0.3);
    if (U.nage) player.nage = 0.34;
    shoot(U.far, h, target, 0, {
      big: e ? 1.25 : 1.6,
      done: at => {
        if (done) return done();
        if (!e) return bossHurt(D, true);
        const o = { by: 'me', gun: 1, x: from.x, z: from.z, push: 3 * (U.push || 1), up: U.push > 2 ? 8 : 0 };
        if (e.st !== 'dead') e.hurt(D, o);
        // まわりと、うしろの 敵も
        const a = Math.atan2(e.x - from.x, e.z - from.z);
        for (const f of W.foes) {
          if (f === e || f.st === 'dead') continue;
          const near = U.aoe && Math.hypot(f.x - at.x, f.z - at.z) < U.aoe + f.r,
            d = f.dist(from),
            line_ =
              U.pierce &&
              d < 30 &&
              Math.abs(Math.sin(wrap(Math.atan2(f.x - from.x, f.z - from.z) - a)) * d) < 1.6 + f.r;
          if (near || (line_ && Math.abs(wrap(Math.atan2(f.x - from.x, f.z - from.z) - a)) < 1)) f.hurt(D * 0.7, o);
        }
      }
    });
  });
}
function hordeShot(q, U) {
  const p = player.pos,
    g = mob.at(q),
    s = K.me.style;
  player.face = player.aimA = Math.atan2(g.x - p.x, g.z - p.z);
  if (U?.far) {
    waza(
      U,
      () => (q.st === 'come' ? mob.at(q) : g),
      null,
      () => {
        // 広い わざは、となりの 敵も まきこむ
        const c = q.st === 'come' ? mob.at(q) : g,
          L = [q];
        if (U.aoe)
          for (const o of mob.alive()) {
            if (L.length > U.aoe) break;
            if (o === q || o.st !== 'come') continue;
            const m = mob.at(o);
            if (Math.hypot(m.x - c.x, m.z - c.z) < U.aoe * 1.6) L.push(o);
          }
        for (const o of L) {
          if (o.st !== 'come' || !mob) continue;
          mob.hit(o);
          combo();
          power_(0.004);
          ev.vill = Math.min(100, ev.vill + 0.12);
        }
      }
    );
    acd *= 1.3;
    return;
  }
  player.gunT = 0.32;
  acd = N[5] * 1.3;
  const h = player.bones.rf.getWorldPosition(V(0, 0, 0));
  sfx(s === 'salt' ? 'swish' : 'launch');
  shoot(s === 'hook' ? 'rocket' : s, h, () => (q.st === 'come' ? mob.at(q) : g), 0, {
    big: 1.3,
    done: () => {
      if (q.st === 'come' && mob) {
        mob.hit(q);
        combo();
        power_(0.004);
        ev.vill = Math.min(100, ev.vill + 0.12);
      }
    }
  });
}
function hitArea(s, U = arm()) {
  if (!player.atk && s !== 'spin' && s !== 'c') {
    /* つぎの動きに うつっても 当てる */
  }
  const p = player.pos,
    R = (s === 'spin' ? 3.5 : s === 'c' ? 3 : 2.7) + (U.R || 0),
    last = s === 'c' || s === 'spin';
  let n = 0;
  for (const f of W.foes) {
    if (f.st === 'dead' || f.dist(p) > R + f.r || f.y + f.h + f.lift - p.y > 3.4) continue;
    if (s !== 'spin' && Math.abs(wrap(Math.atan2(f.x - p.x, f.z - p.z) - player.face)) > 1.25) continue;
    n++;
    f.hurt({ a: 15, b: 15, c: 34, spin: 17 }[s] * mul() * (U.k || 1), {
      by: 'me',
      x: p.x,
      z: p.z,
      up: s === 'c' ? 9 : U.push > 3 ? 7 : 0,
      push: (s === 'c' ? 11 : s === 'spin' ? 8 : 3) * (U.push || 1),
      crit: s === 'c' && Math.random() < 0.3
    });
    const m = f.mid();
    for (let i = 0; i < 7; i++)
      spark(m.x, m.y, m.z, rr(-6, 6), rr(-1, 7), rr(-6, 6), i % 2 ? 0xffffff : U.c || 0xffd060, rr(0.15, 0.4), 0.2, 7);
    if (U.bolt) volt(V(p.x, p.y + 1.4, p.z), m, 0.08);
  }
  arc(
    p.x,
    p.y + (s === 'c' ? 0.7 : 1),
    p.z,
    player.face,
    R * 0.85,
    buff > 0 ? 0x80e8ff : U.c || 0xfff0c0,
    s === 'b' ? -0.3 : 0.3
  );
  if (U.R > 1) arc(p.x, p.y + 1.3, p.z, player.face, R * 0.55, U.c, s === 'b' ? -0.4 : 0.4);
  if (U.fire)
    for (let i = 0; i < 26; i++) {
      const a = player.face + rr(-1.2, 1.2),
        r = rr(0.5, 1) * R;
      spark(
        p.x + Math.sin(a) * r,
        p.y + rr(0.4, 1.6),
        p.z + Math.cos(a) * r,
        Math.sin(a) * 3,
        rr(1, 5),
        Math.cos(a) * 3,
        [0xff5018, 0xff9030, 0xffe080][i % 3],
        rr(0.25, 0.6),
        rr(0.3, 0.6),
        -2
      );
    }
  if (U.quake && last) {
    boomFx(p.x + Math.sin(player.face) * R * 0.5, p.y + 0.3, p.z + Math.cos(player.face) * R * 0.5, 1.3 * U.quake, U.c);
    quake(0.4 * U.quake);
  }
  if (s === 'spin') arc(p.x, p.y + 1, p.z, player.face + Math.PI, R * 0.85, 0xfff0c0);
  if (n) {
    sfx(s === 'c' ? 'bighit' : 'hit');
    pace.hit(s === 'c' ? 0.085 : 0.045);
    player.shake = Math.max(player.shake, s === 'c' ? 0.24 : 0.1);
    buzz(s === 'c' ? 40 : 15);
  }
  if (s === 'c') {
    boomFx(p.x + Math.sin(player.face) * 1.6, p.y + 0.3, p.z + Math.cos(player.face) * 1.6, 0.7, 0xd0b080);
  }
}
// 必殺：村人 いっせい射撃。①ぼくが さけぶ ②みんなが ならんで かまえる ③敵が つぎつぎ ふきとぶ ④けっか
const title = (a, b) => {
  const e = $('skill');
  e.hidden = !a;
  if (!a) return;
  e.firstElementChild.textContent = b;
  e.lastElementChild.textContent = a;
  e.classList.remove('in');
  void e.offsetWidth;
  e.classList.add('in');
};
const ARM = {
  blade: 'bolt',
  twin: 'bolt',
  slam: 'rocket',
  gat: 'tracer',
  mis: 'missile',
  gren: 'nade',
  plasma: 'plasma',
  water: 'water',
  drone: 'laser',
  rail: 'rail'
};
export function special() {
  if (gauge < 1 || !fighting() || film || !here || room.key || player.fly || ride || player.stun > 0 || player.car)
    return;
  gauge = 0;
  ev.phase = 'burst';
  clearMarks();
  W.stop = true;
  player.inv = 9;
  player.lock = true;
  player.pose = 'cheer';
  player.atk = null;
  sfx('charge');
  for (let i = 0; i < 9 && W.foes.filter(q => q.st !== 'dead').length < 9; i++) spawn(12, i > 6 ? 1 : 0, true);
  const p = player.pos,
    big = ev.crisis,
    L = W.foes.filter(q => q.st !== 'dead').sort((a, b) => a.dist(p) - b.dist(p)),
    c = V(0, 0, 0);
  for (const q of L) {
    if (['wind', 'act', 'in'].includes(q.st)) {
      q.st = 'rest';
      q.rest = 1;
      q.t = 0;
      q.lift = q.lean = 0;
    }
    c.x += q.x / L.length;
    c.z += q.z / L.length;
  }
  if (big) c.copy(bossAim());
  else if (!L.length) c.copy(P(0, 96));
  c.y = gy(c.x, c.z) + 1;
  const f = Math.atan2(c.x - p.x, c.z - p.z),
    S = Math.sin(f),
    C = Math.cos(f),
    y = gy(p.x, p.z),
    R = (r, w, h) => V(p.x + C * r + S * w, y + h, p.z - S * r + C * w),
    keep = W.squad.map(n => [n, n.pos.clone(), n.face]);
  p.y = y;
  player.air = false;
  player.vy = 0;
  player.face = f;
  freeze(true);
  W.squad.forEach((n, i) => {
    const u = (i < 5 ? i - 5 : i - 4) * 1.35,
      q = R(u, -0.5 - Math.abs(u) * 0.12, 0);
    n.down = 0;
    n.hp = 100;
    n.pos.set(q.x, surfaceAt(q.x, q.z, 90).y, q.z);
    n.face = n.want = f;
    n.pose = 'aim';
  });
  L.forEach((q, i) => {
    const a = ((i % 5) - 2) * 2.9 + ((i / 5) | 0) * 1.4,
      o = R(a + rr(-0.5, 0.5), 10.5 + ((i / 5) | 0) * 4 + Math.abs(a) * 0.15, 0);
    q.x = o.x;
    q.z = o.z;
    q.y = gy(o.x, o.z);
    q.face = f + Math.PI;
    q.mx = q.mz = q.fx = q.fz = 0;
    q.tr = null;
  }); // 敵は まえに かたまって いる
  let n = 0;
  const fire = () => {
    W.squad.forEach((m, i) => {
      for (let j = 0; j < 4; j++)
        after(i * 0.05 + j * 0.34, () => {
          const h = hand(m, 0.9),
            q = L.filter(o => o.st !== 'dead'),
            t = big && (j % 2 || !q.length) ? bossAim : q.length ? pick(q) : () => P(rr(-20, 20), rr(84, 104), 1);
          for (let k = 0; k < 5; k++)
            spark(h.x, h.y, h.z, S * 9 + rr(-3, 3), rr(-1, 3), C * 9 + rr(-3, 3), 0xfff0b0, 0.16, 0.5, 0);
          shoot(ARM[GEAR[m.id].t], h, t, 0, { big: 1.8 });
          if (i % 3 === 0) sfx('launch');
        });
    });
    quake(0.4);
  };
  const blow = () => {
    const T = 1.45 / Math.max(1, L.length);
    L.forEach((q, i) =>
      after(0.3 + i * T, () => {
        if (q.st === 'dead') return;
        const m = q.mid();
        boomFx(m.x, m.y, m.z, 3, 0xffa040);
        burst(m.x, m.y, m.z, 0.42, 60, 1.5);
        q.hurt(q.T.heavy ? 170 : 999, { by: 'me', sp: 1, x: p.x, z: p.z, up: 12, push: 16 });
        if (q.st === 'dead') n++;
        sfx('boom', 0.6);
        quake(0.35);
      })
    );
    after(1.75, () => {
      mob?.knock?.(18);
      const a = big ? bossAim() : R(0, 15, 1);
      pace.slow(0.4, 0.5);
      for (let i = 0; i < 4; i++) burst(a.x + rr(-7, 7), a.y + rr(0, 4), a.z + rr(-7, 7), 0.9, 90, 2.4);
      sfx('boom', 1.5);
      flashNow(0.55);
      quake(1);
      call(big ? 'どかん！' : `${n + 18}体 ふきとばした！`, '', 'act win', 1.8);
    });
  };
  play(
    [
      [
        1.5,
        k => R(0.7 - k * 0.3, 2.5 - k * 0.5, 1),
        () => R(0.05, 0, 0.78),
        44,
        () => {
          title('いっせい射撃', '必殺');
          sfx('taiko', 1);
          flashNow(0.3);
        }
      ],
      [
        1.7,
        k => R(-8.6 + k * 2.2, 5.6 - k * 0.6, 1.15),
        () => R(0.8, -0.2, 1.05),
        46,
        () => {
          title();
          sfx('march');
          after(0.75, fire);
        }
      ],
      [
        3.1,
        k => R(1.2 - k * 1.2, -4.9 - k * 0.9, 2.2 + k * 0.9),
        () => (big ? bossAim().lerp(R(0, 13, 1.5), 0.68) : R(0, 13, 1.7)),
        52,
        () => {
          caption('', '');
          showDrones(false);
          blow();
        }
      ]
    ],
    () => {
      title();
      W.stop = false;
      showDrones(true);
      for (const [n, q, a] of keep) {
        n.pos.copy(q);
        n.face = n.want = a;
      }
      freeze(false);
      ev.phase = 'fight';
      player.lock = false;
      player.pose = null;
      player.inv = 1.5;
      ev.vill = Math.min(100, ev.vill + 8);
      if (ev.crisis) bossHurt(280, true);
      gauge = 0;
    }
  );
}
export const onDodge = () => {
  acd = Math.min(acd, 0.1);
};
export function onFaint() {
  if (!ev.kind) return;
  here = false;
  st.ko = (st.ko || 0) + 1;
  bit = true;
  if (fighting()) ev.vill = Math.max(1, ev.vill - 9 * lv().drain);
  cmb = 0;
  $('combo').hidden = true;
  player.fight = false;
  gauge *= 0.5;
}
export function comeBack() {
  if (!ev.kind) return false;
  api.fade(() => {
    setRoom(null);
    if (!ev.kind) {
      api.free();
      return;
    }
    const q = at(rr(-6, 6), 50);
    warpTo(q.x, q.z, q.r);
    player.fight = true;
    player.lock = !fighting();
    player.hold = '';
    here = true;
    player.inv = 2.5;
    player.pos.y += 7;
    player.air = true;
    player.vy = 0;
    sfx('dash');
    say(pick(W.squad), pick(['もどったか。', 'まってたぞ。', '無理は するなよ。']), 1.8);
  });
  return true;
}

/* ---------- 決着 ---------- */
function charge() {
  actBanner('とどめ！', '');
  player.camDist = 4.6;
  ev.phase = 'charge';
  ev.t = 0;
  mash = finN = finT = finMiss = 0;
  clearMarks();
  sweep = null;
  stag = 0;
  for (const q of rolls) scene.remove(q.m);
  rolls.length = fires.length = 0;
  for (const f of W.foes) if (f.st !== 'dead') f.hurt(999, { x: arena.x, z: arena.z });
  if (!here) {
    here = true;
    setRoom(null);
    $('down').hidden = true;
  }
  player.fly = null;
  ride = null;
  player.lock = true;
  player.stun = 0;
  player.inv = 9;
  player.pose = null;
  const q = at(0, 59);
  player.pos.set(q.x, gy(q.x, q.z), q.z);
  player.face = q.r;
  cam.yaw = q.r + Math.PI;
  cam.pitch = -0.06;
  freeze(true);
  startTame(
    { P, gy, r: q.r, style: K.end.style, go: K.end.go, caption, later: after, flash: flashNow, hit: () => finHit?.() },
    ev.kind
  );
  caption('', '');
  api.hint('');
  say(who.shobo, K.end.go, 2.4, true);
  sfx('gather');
  $('combo').hidden = true;
}
function final() {
  ev.phase = 'finish';
  ev.t = 0;
  api.gauge(null);
  api.mark(null);
  const tgt = () => (boss ? boss.aim() : mob.at(mob.U[3])),
    mid = P(0, 62, 1.4);
  let once = false;
  api.photo?.(ev.kind, 1.6);
  const hit = () => {
    if (once) return;
    once = true;
    const p = tgt();
    flashNow(1);
    sfx('boom', 1.6);
    later(0.35, () => sfx('boom', 1));
    quake(1.1);
    for (let i = 0; i < 3; i++) burst(p.x + rr(-14, 14) * i, p.y + rr(-6, 14) * i, p.z, 1.4 - i * 0.25, 220, 3.4);
    mob.flee();
    if (boss) boss.falling = true;
    if (ev.kind === 'suika')
      for (let i = 0; i < 120; i++)
        spark(
          p.x + rr(-12, 12),
          p.y + rr(-10, 10),
          p.z + rr(-8, 8),
          rr(-30, 30),
          rr(4, 34),
          rr(-30, 30),
          i % 4 ? 0xff3848 : 0x181010,
          rr(1.4, 3),
          rr(0.8, 2),
          12
        );
  };
  finHit = hit;
  const F = films(tgt);
  play(
    [
      ...F.start,
      [
        3.6,
        [
          [10, 57, 1.4],
          [13, 54, 3.4]
        ],
        () => tgt().lerp(P(0, 150, 14), 0.5),
        60,
        () => {
          hit();
          caption('', '');
          after(1.6, () => {
            mood.off();
            $('app').classList.add('dawn');
          });
        }
      ],
      F.pose,
      [
        4.6,
        () => {
          const n = who[K.after[0]],
            f = n.face;
          return V(
            n.pos.x + Math.sin(f + 0.7 - ev.t * 0.015) * 2.1,
            n.pos.y + n.tall - 0.5,
            n.pos.z + Math.cos(f + 0.7 - ev.t * 0.015) * 2.1
          );
        },
        head(who[K.after[0]], 0.52),
        42,
        () => {
          noLines();
          relax();
          for (const n of W.squad) n.face = n.want = at(0, 0).r;
          if (ev.kind === 'raibo') {
            const q = at(0, 66);
            momAt(q.x, q.z, q.r + Math.PI, 'idle');
          }
          for (const n of W.squad) n.pose = n === who.girl ? 'idle' : GEAR[n.id].r[1] > 4 ? 'aim' : 'shoulder';
          weather.force = 0;
          after(0.6, () => speak(K.after));
        }
      ]
    ],
    finish
  );
}
function finish() {
  relax();
  ev.phase = 'after';
  ev.t = 0;
  const yen =
      Math.round(
        ((900 + (st.max || 0) * 8 + (st.just || 0) * 40 + ev.vill * 6 - (st.ko || 0) * 120) * api.boost() * lv().pay) /
          10
      ) * 10,
    r = ev.vill > 75 && !st.ko ? 'S' : ev.vill > 50 ? 'A' : ev.vill > 25 ? 'B' : 'C';
  life.wins++;
  if (ev.kind !== 'raibo') life.sumu[ev.kind] ??= life.day; // つぎの 日から 町で くらす
  winDay();
  earn(Math.max(200, yen));
  sfx('yen');
  jingle();
  const pay = Math.max(200, yen),
    R = {
      r,
      t: K.win[0],
      x: K.win[1],
      yen: pay,
      L: [
        ['まもり', `${Math.ceil(ev.vill)}%`, 1],
        ['たおした', `${st.kill || 0}体`, st.kill],
        ['こわれた', `${st.wreck || 0}けん`, st.wreck]
      ].filter(q => q[2])
    };
  const suika = ev.kind === 'suika';
  if (!suika) after(1.2, () => api.result(R));
  api.fun(ev.kind);
  player.lock = false;
  player.inv = 0;
  $('app').classList.remove('dawn');
  if (ev.kind === 'ryu' || ev.kind === 'tako') weather.bow = 1;
  if (suika) {
    api.fade(() => {
      home();
      cleanup();
      api.party(() => api.result(R));
    });
    return;
  }
  const L = ['おつかれさん。', 'さ、仕事に もどるか。', '麦茶、のんでくかい？', 'なべ、火に かけたままだった！'];
  W.squad
    .filter(n => n.id !== K.after[0])
    .slice(0, 1)
    .forEach(n => after(1, () => say(n, pick(L), 1.8)));
  after(3, home);
  after(8, cleanup);
}
function home() {
  const Q = [...W.squad];
  leaveSquad();
  for (const n of Q) {
    n.ghost = false;
    n.slot = null; // 1日の 予定に もどる
  }
  for (const n of npcs) if (n.stops.length && !n.held) n.wait = rr(0.2, 3);
}
/* ---------- まけたとき ---------- */
const JOKE = [
  'おれの墓、ちょっと 小さくないか？',
  '一回 死んだくらいで、畑は 待ってくれん。',
  'じぶんの 墓参り、してきたとこだ。',
  '戒名、だれが つけたんだ これ。',
  'きのうは いい負けっぷりだったな。',
  'お供えの まんじゅう、じぶんで 食べた。',
  '化けて出る ひまも ないよ、いそがしくて。'
];
function defeat() {
  const lost = ev.kind;
  ev.phase = 'lost';
  ev.t = 0;
  clearMarks();
  sweep = null;
  ride = null;
  stag = 0;
  api.hint('');
  $('combo').hidden = true;
  player.fly = null;
  player.lock = true;
  player.hide = true;
  freeze(true);
  life.loses++;
  {
    const q = at(0, 30);
    for (let i = 0; i < 3; i++) if (api.smash({ x: q.x, z: q.z }, true)) st.wreck = (st.wreck || 0) + 1;
  }
  const L = [...W.squad].sort((a, b) => (b.dn || 0) - (a.dn || 0)),
    G = L.slice(0, 3).map(n => ({ t: n.label, id: n.id, d: life.day, n: K.name }));
  if (st.ko) G[2] = { t: 'ぼく', id: '', d: life.day, n: K.name };
  W.squad.forEach((n, i) => {
    const c = i - 4.5,
      p = at(c * 2.6, 62 + Math.sin(i * 7) * 2.5);
    n.pos.set(p.x, surfaceAt(p.x, p.z, 90).y, p.z);
    n.face = n.want = p.r + Math.PI + Math.sin(i * 5);
    n.ctrl = a => {
      a.roll = -1.5;
      a.act = () => ({ ru: -0.5, lu: -0.3, hx: 0.1 });
      a.lift = -0.55;
      a.v = 0;
    };
  });
  const J = who.jii;
  if (boss) boss.want = 1;
  const C = props.grave,
    n0 = Math.min(life.graves.length, 24 - G.length),
    mid = () => {
      const [x, z] = slot(n0 + 1);
      return V(x, heightAt(x, z), z);
    };
  play(
    [
      [
        4.4,
        [
          [-10, 55, 1],
          [-5, 53, 2.2]
        ],
        () => bossAim().lerp(P(0, 90, 6), 0.55),
        56,
        () => {
          sfx('roar', ev.kind);
          quake(0.8);
          caption('', '……村の 守りが、くずれた。');
        }
      ],
      [
        3.6,
        () => V(J.pos.x + Math.sin(ev.t * 0.1) * 1.4, J.pos.y + 1.7, J.pos.z + Math.cos(ev.t * 0.1) * 1.4),
        () => V(J.pos.x, J.pos.y + 0.3, J.pos.z),
        46,
        () => {
          caption(J.label, pick(['……きょうは、ここまでだな。', '……あいたた。つづきは、あした。']));
          sfx('blip', 0.7);
        }
      ],
      [
        3,
        [
          [0, 50, 9],
          [0, 46, 12]
        ],
        [
          [0, 80, 2],
          [0, 90, 6]
        ],
        60,
        () => {
          caption('', '');
          $('alarmBig').textContent = '敗北';
          $('alarmSub').textContent = '日向町は まもれなかった';
          $('alarmNum').textContent = `たおれた人　${Math.max(1, st.down || 1)}人`;
          $('alarm').hidden = false;
          sfx('lose');
        }
      ],
      [
        6.4,
        k => {
          const g = mid();
          return V(g.x - 1.6 + k * 3, g.y + 1.25 + k * 0.5, g.z + 6.2 - k * 0.5);
        },
        () => {
          const g = mid();
          return V(g.x, g.y + 0.75, g.z);
        },
        46,
        () => {
          $('alarm').hidden = true;
          mood.k = Math.min(mood.k, 0.55);
          mood.want = 0.3;
          G.forEach(g => life.graves.push(g));
          if (life.graves.length > 24) life.graves.splice(0, life.graves.length - 24);
          saveLife();
          graves();
          const M = gm.children.slice(-G.length);
          M.forEach((m, i) => {
            const y = m.position.y;
            m.position.y = y - 1.7;
            m.userData.up = { y, t: clock + 0.7 + i * 0.8 };
          });
          caption('', `お墓が、${G.length}基 ふえた。`);
        }
      ]
    ],
    () => {
      $('alarm').hidden = true;
      api.fade(() => {
        home();
        cleanup();
        player.hide = false;
        time.set(6.5);
        api.morning('……ゆめ？　いいや、きのうは 負けた。\nでも、みんな もう 畑に 出ている。');
        G.forEach((g, i) => {
          const n = who[g.id];
          if (!n) return;
          n.news = JOKE[(life.loses + i) % JOKE.length];
          if (i < 2) {
            n.graveT = life.day; // ひるまで お墓の まえ
            const s = slot(Math.max(0, life.graves.length - G.length + i));
            n.stops = [{ x: s[0], z: s[1] + 1.3, f: Math.PI, pose: i ? 'fold' : 'pray', sec: 40 }];
            n.pos.set(s[0], heightAt(s[0], s[1]), s[1] + 1.3);
            n.wait = 0;
          }
        });
        say(
          who.mom,
          lost === 'raibo' ? 'おはよう。……で、宿題は？' : 'おはよう。みんな？　じぶんの お墓、見に行ってるわよ。',
          6
        );
      });
    }
  );
}
let gm = null;
const slot = i => [props.grave.x + (i % 8) * 2.5, props.grave.z + ((i / 8) | 0) * 2.7];
const ST = new THREE.MeshLambertMaterial({ color: 0x9a9a96 }),
  ST2 = new THREE.MeshLambertMaterial({ color: 0x80807c });
function graves() {
  if (!gm) {
    gm = new THREE.Group();
    scene.add(gm);
  }
  gm.children.forEach(g =>
    g.traverse(o => {
      if (o.userData.own) {
        o.material.map.dispose();
        o.material.dispose();
      }
    })
  );
  gm.clear();
  const B = (graves.b ||= new THREE.BoxGeometry(1, 1, 1));
  life.graves.forEach((g, i) => {
    const o = new THREE.Group(),
      [x, z] = slot(i),
      add = (w, h, d, y, m, zz = 0) => {
        const q = new THREE.Mesh(B, m);
        q.scale.set(w, h, d);
        q.position.set(0, y + h / 2, zz);
        q.castShadow = q.receiveShadow = true;
        o.add(q);
        return q;
      };
    add(1.15, 0.2, 1.15, 0, ST2);
    add(0.8, 0.24, 0.8, 0.2, ST);
    add(0.58, 0.2, 0.58, 0.44, ST2);
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 144;
    const k = c.getContext('2d');
    k.fillStyle = '#a2a29d';
    k.fillRect(0, 0, 64, 144);
    for (let j = 0; j < 300; j++) {
      k.fillStyle = Math.random() < 0.5 ? '#8f8f8a' : '#b2b2ac';
      k.fillRect(Math.random() * 64, Math.random() * 144, 2, 2);
    }
    k.fillStyle = '#2c2c2c';
    k.textAlign = 'center';
    const t = g.t.replace(/^(食堂の|消防団の|役場の|スタンドの|田中の)/, '') + '之墓',
      fs = Math.min(26, 128 / t.length);
    k.font = `700 ${fs}px serif`;
    [...t].forEach((ch, j) => k.fillText(ch, 32, 12 + fs * (j + 0.8)));
    const T = new THREE.CanvasTexture(c);
    T.colorSpace = THREE.SRGBColorSpace;
    const m = add(0.4, 0.96, 0.4, 0.64, ST);
    const f = new THREE.Mesh(
      (graves.p ||= new THREE.PlaneGeometry(0.38, 0.86)),
      new THREE.MeshLambertMaterial({ map: T })
    );
    f.position.set(0, 1.12, 0.203);
    f.userData.own = 1;
    o.add(f);
    void m;
    for (const s of [-1, 1]) {
      const v = add(0.11, 0.24, 0.11, 0.44, ST2, 0.42);
      v.position.x = s * 0.36;
    }
    if (g.f)
      for (const s of [-1, 1])
        for (let j = 0; j < 4; j++) {
          const q = new THREE.Mesh(
            (graves.s ||= new THREE.SphereGeometry(0.07, 7, 5)),
            (graves['c' + (j % 3)] ||= new THREE.MeshLambertMaterial({ color: [0xf0c030, 0xffffff, 0xd05080][j % 3] }))
          );
          q.position.set(s * 0.36 + rr(-0.07, 0.07), 0.78 + rr(0, 0.16), 0.42 + rr(-0.06, 0.06));
          o.add(q);
        }
    o.position.set(x, heightAt(x, z), z);
    gm.add(o);
  });
}
export const nearGrave = p => {
  let b = null,
    r = 1.5;
  life.graves.forEach((g, i) => {
    const [x, z] = slot(i),
      d = Math.hypot(x - p.x, z - p.z);
    if (d < r) {
      r = d;
      b = g;
    }
  });
  return b;
};
export const regrave = () => graves();

function cleanup() {
  arena.on = false;
  for (const q of rolls) scene.remove(q.m);
  rolls.length = fires.length = 0;
  front.k = 0;
  mob?.free();
  boss?.free();
  mob = boss = W.mob = null;
  W.boss = null;
  W.maxTok = 1;
  W.stop = false;
  title();
  end();
  if (W.squad.length) home();
  mom?.back();
  mom = null;
  for (const m of deco) scene.remove(m);
  deco = [];
  for (const i of items) scene.remove(i.m);
  items = [];
  sweep = null;
  ride = null;
  stag = 0;
  player.fight = false;
  player.fly = null;
  player.camDist = 4.6;
  W.easy = false;
  player.atk = null;
  player.hold = 'net';
  player.lock = false;
  player.pose = null;
  player.inv = 0;
  if (carHome && !player.car) atHome();
  carHome = null;
  api.hint('');
  api.gauge(null);
  mood.off();
  omen.dragon = omen.eye = 0;
  weather.force = null;
  later(90, () => {
    weather.bow = 0;
  });
  alert.on = false;
  here = false;
  cmb = 0;
  $('combo').hidden = true;
  for (const n of nums) {
    n.t = 0;
    n.el.hidden = true;
  }
  ev.kind = null;
  ev.phase = '';
  queue = [];
  $('app').classList.remove('film', 'omen', 'dawn');
}
/* ---------- ボタン ---------- */
const AIM = 0.8; // とどめの 線の 場所
export function button() {
  if (film) return { label: '…', wait: true, go() {} };
  if (ev.phase === 'charge' && ev.fin === 'time')
    return {
      label: 'いまだ！',
      go() {
        if (ev.t < 0.5 || clock < finLock) return;
        if (Math.abs(mash - AIM) < 0.12 + Math.min(0.2, finMiss * 0.025)) {
          finN++;
          sfx('taiko', 1);
          sfx('just');
          tap(1.5);
          buzz(30);
          player.shake = 0.1 * finN;
          call(finN < 3 ? `あと ${3 - finN}回` : 'いけえ！', '', 'act', 0.9);
          finT = finN * 0.35;
          if (finN >= 3) final();
        } else {
          sfx('ng');
          finMiss++;
          finLock = clock + 0.7;
          call('ずれた！', '', 'foe', 0.7);
        }
      }
    };
  if (ev.phase === 'charge')
    return {
      label: '連打！',
      go() {
        mash = Math.min(1, mash + 0.075);
        tap(0.7 + mash * 0.6);
        sfx('taiko', 0.5 + mash * 0.6);
        buzz(12);
        player.shake = Math.max(player.shake, mash * 0.06);
      }
    };
  if (!fighting() || !here) return null;
  const p = player.pos;
  const l = player.car
    ? 'つっこめ！'
    : ride
      ? 'たたけ！'
      : player.air && p.y - gy(p.x, p.z) > 0.8 && pickAir()
        ? 'つっこむ'
        : nearFoe(p, reach(), f => f.y + f.h + f.lift - p.y < 3.4)
          ? 'なぐる'
          : 'うつ';
  return {
    label: l,
    wait: false,
    go() {
      attack();
    }
  };
}

// 親玉が ひるんで いる あいだだけ 出る、べつの ボタン。うつ ボタンを 連打していて、かってに とびつかないように
export const canLeap = () =>
  fighting() &&
  here &&
  !film &&
  !room.key &&
  ev.crisis &&
  stag > 0.6 &&
  !ride &&
  !player.fly &&
  !player.car &&
  !(player.stun > 0)
    ? leap
    : null;
// 戦いの とちゅうで、自分の 車に のれるか（のれるなら のる 関数）
export const canRide = () =>
  fighting() &&
  here &&
  !film &&
  !player.car &&
  mine.c &&
  carHome &&
  nearMine(player.pos) &&
  !nearFoe(player.pos, 4) &&
  !player.air &&
  !(stag > 0)
    ? ride_
    : null;

/* ---------- 毎フレーム ---------- */
// いま ボタンを 押したら 当たる 敵
function target() {
  const p = player.pos;
  if (ride || player.fly) return null;
  return (
    (player.air && p.y - gy(p.x, p.z) > 0.8 && pickAir()) ||
    nearFoe(p, 4.2, f => f.y + f.h + f.lift - p.y < 3.4) ||
    sight()
  );
}
export function updateHud(dt, now, camera) {
  const F = fighting() && !room.key,
    c = ev.phase === 'charge';
  if (!F && !c) {
    updateBattle(dt, now, null, camera);
    return;
  }
  const g = here && !film ? target() : null,
    B = F && ev.crisis ? bossAim() : null;
  updateBattle(
    dt,
    now,
    {
      K,
      here,
      film: !!film,
      crisis: ev.crisis,
      charge: c,
      prog: prog(),
      left: left(),
      goal: ev.fin === 'time' ? '白い 線で 押せ！' : ev.kind === 'raibo' ? '連打で 宿題を おわらせろ！' : '連打！',
      bossHp,
      bossMax,
      brk: Math.min(1, brk),
      stag,
      stagK: stag / STAG,
      ride: !!ride,
      vill: ev.vill,
      gauge,
      snack: !!quick(),
      target: g,
      boss: g ? null : B,
      bossAt: B
    },
    camera
  );
}
export function updateEvents(dt, now, idle, calm = false) {
  clock += dt;
  tension.v +=
    ((ev.kind && ev.phase !== 'after' && !(ev.phase === 'finish' && film?.i > 0) ? 1 : 0) - tension.v) * dt * 0.8;
  flash = Math.max(0, flash - dt * 1.9);
  $('flash').style.opacity = (Math.min(1, flash) * (opt('calm') ? 0.15 : 1)).toFixed(2);
  const veil =
    mood.k > 0.02 && ev.phase !== 'after'
      ? mood.k * (fighting() ? 0.22 : ev.crisis ? 0.9 : 0.65) * (room.key ? 0 : 1)
      : 0;
  $('veil').style.opacity = veil.toFixed(2);
  for (const g of gm?.children || []) {
    const u = g.userData.up;
    if (u && clock > u.t) {
      const k = Math.min(1, (clock - u.t) / 0.7);
      g.position.y = u.y - 1.7 * (1 - ease(k));
      if (Math.random() < 0.5)
        puff(g.position.x + rr(-0.6, 0.6), u.y + 0.2, g.position.z + rr(-0.6, 0.6), 0.7, 0.8, 0x8a7a60);
      if (!u.s) {
        u.s = 1;
        sfx('stomp', 0.5);
      }
      if (k >= 1) g.userData.up = null;
    }
  }
  if (!ev.kind) {
    const h = time.hour,
      slot = ['a', 'b'].find(s => !ev.day[s] && ev.plan[s] && (([a, b]) => h > a && h < b)(when(s))) || null;
    ev.hold = slot && !ev.day[slot] ? (ev.hold || 0) + dt : 0;
    if (!auto_ || calm || !opt('raid')) ev.hold = 0;
    if (ev.hold > 0 && (idle || ev.hold > 25)) {
      ev.day[slot] = start(ev.plan[slot]);
    }
    return;
  }
  ev.t += dt;
  for (let i = queue.length - 1; i >= 0; i--)
    if (queue[i][0] <= clock) {
      const f = queue.splice(i, 1)[0][1];
      f();
      if (!ev.kind) return;
    }
  if (mood.k > 0.1 && !room.key && Math.random() < dt * 34 * mood.k) {
    const c = film && eye ? eye.position : player.pos;
    spark(
      c.x + rr(-16, 16),
      c.y + rr(-2, 8),
      c.z + rr(-16, 16),
      rr(-1.5, 1.5),
      rr(0.4, 1.8),
      rr(-1.5, 1.5),
      ember,
      rr(1.5, 3.5),
      rr(0.03, 0.1),
      -0.15
    );
  } // 火の粉が 風に舞う
  if (ev.phase === 'omen') {
    mood.want = Math.min(0.6, ev.t / 9);
    if (ev.t > 7.2) opening();
    return;
  }
  if (!['finish', 'after', 'lost'].includes(ev.phase))
    mood.want = fighting() ? (ev.crisis ? 0.7 : 0.6) : ev.crisis ? 1 : 0.94;
  if (K.sky.rain && Math.random() < dt * 0.16 && mood.want > 0.5) {
    mood.flash = 1;
    after(rr(0.3, 1.2), () => sfx('thunder'));
  }
  mob?.update(dt, now);
  if (boss) {
    if (boss.falling) boss.down = Math.min(1, boss.down + dt / 4.2);
    if (boss.want) boss.update(dt, now);
    boss.g.visible = boss.want > 0 && boss.down < 1;
  }
  const F = fighting(),
    live = F || ev.phase === 'burst' || (ev.phase === 'film' && film?.i >= 4) || (ev.phase === 'crisis' && film?.i < 2);
  cam.up = 0;
  // カメラの すぐ そばの 道具（太鼓など）は、じゃまに なるので かくす
  if (F && !film && eye) for (const m of deco) m.visible = m.position.distanceTo(eye.position) > 3 + 3 * m.scale.x;
  if ((boss || mob?.face) && F && ev.crisis && here && !film) {
    // 親玉の 顔が 画面の 上のほうに 入る 角度
    const a = face()[0],
      p = player.pos;
    if (ev.kind === 'raibo') a.y += 9; // ダークマターまで 見えるように
    const s = stag > 0 ? 0.14 : 0; // ひるんだ ときは、顔と 星が よく 見える 角度に
    cam.up = clamp(Math.atan2(a.y - p.y - 1.5, Math.hypot(a.x - p.x, a.z - p.z)) - 0.3 + s, 0, 0.45 + s);
    cam.upA = Math.atan2(a.x - p.x, a.z - p.z);
  }
  stars(now);
  updateSquad(dt, now, F);
  updateCombat(live ? dt : dt * 0.25, now, !!film);
  updateItems(dt, now);
  if (acd > 0) acd -= dt;
  if (buff > 0) buff -= dt;
  if (cmbT > 0 && (cmbT -= dt) <= 0) {
    cmb = 0;
    $('combo').hidden = true;
  }
  const b = Math.floor(now * 2.4);
  if (b !== beatN) {
    beatN = b;
    if (ev.phase === 'charge') {
      const s = b % 8;
      if ([0, 3, 4, 6].includes(s) || (ev.crisis && s % 2)) sfx('taiko', s === 0 ? 0.5 : 0.26);
    }
  } // とどめの 太鼓
  if (F) fight(dt, now);
  if (!ev.kind) return;
  updateTodome(dt);
  if (ev.phase === 'charge') {
    setPower(ev.fin === 'time' ? 0.15 + finN * 0.28 : mash);
    if (ev.fin === 'time') {
      finT += dt * (0.75 + finN * 0.16) * (1.7 - lv().tell * 0.7);
      mash = 1 - Math.abs((finT % 2) - 1);
      api.mark(AIM);
      api.gauge(mash);
      return;
    }
    mash = clamp(mash + dt * 0.045);
    api.gauge(mash);
    if (mash >= 1) final();
  }
}
// 第1幕が どこまで すすんだか（0〜1）と、画面に 出す のこり
const prog = () => (ev.form === 'guard' ? clamp(ev.sec / GUARD) : clamp(kills / N[0])),
  left = () =>
    ev.form === 'guard' ? `あと ${Math.ceil(Math.max(0, GUARD - ev.sec))}秒` : `あと ${Math.max(0, N[0] - kills)}体`;
function nextWave() {
  waveN++;
  rest = 4.5;
  heal(20);
  sfx('roar', ev.kind);
  call(`第${waveN + 1}波`, '', 'act', 1.8);
  for (let i = 0; i < 2; i++) drop(player.pos.x + rr(-4, 4), player.pos.z + rr(-4, 4));
}
function fight(dt, now) {
  if (want > 0) {
    want -= dt;
    if (acd <= 0 && !player.fly) attack();
  }
  player.camDist = player.fly || ride ? 4.6 : 6.2;
  if (W.easy && !teaching()) {
    W.easy = false;
  }
  const pr = prog();
  if (!ev.crisis) {
    W.maxTok = pr > 0.6 && !W.easy ? 2 : 1;
    ev.hp = Math.max(50, 100 - 50 * pr);
    if (!W.easy) ev.sec += dt;
    if (rest > 0) rest -= dt;
    if (ev.form === 'waves' && pr >= (waveN + 1) / 3 && waveN < 2) nextWave();
  }
  const n = W.foes.filter(f => f.st !== 'dead').length;
  spawnT -= dt;
  if (spawnT < 0) {
    const lim = W.easy
      ? 3
      : (ev.crisis ? Math.round(N[1] * 0.6) : Math.round(N[1] * Math.min(1, 0.6 + ev.t / 40))) -
        (quality.grass < 0.5 ? 1 : 0);
    spawnT = n < lim * 0.6 ? 0.28 : rr(0.5, 1.1);
    if (ev.crisis || (rest <= 0 && (ev.form === 'guard' || kills + n < N[0] + 1)))
      spawn(lim, ev.crisis || pr > 0.45 ? 2 : pr > 0.15 ? 1 : 0);
  }
  const v0 = ev.vill;
  if (!W.easy) ev.vill = Math.max(0, ev.vill - dt * (0.05 + n * 0.11 + (ev.crisis ? 0.3 : 0)) * lv().drain);
  if (v0 > 30 && ev.vill <= 30) log('村が あぶない！', 'foe');
  for (const q of [90, 70, 45, 20]) if (v0 > q && ev.vill <= q) wreck();
  if (here && !room.key && !player.fly) {
    const p = player.pos,
      dx = p.x - arena.x,
      dz = p.z - arena.z,
      D = Math.hypot(dx, dz);
    if (D > 52) {
      p.x = arena.x + (dx / D) * 52;
      p.z = arena.z + (dz / D) * 52;
      if (player.car) player.car.v *= 0.8;
      if (clock - (st.out ?? -9) > 5) {
        st.out = clock;
        log('そっちは 大群だ！', 'foe');
      }
    }
  }
  hordeStep(dt);
  if (ev.crisis) updateBoss(dt);
  if (boss) boss.faint = stag > 0;
  else if (mob) mob.faint = stag > 0;
  ram(dt);
  if (chat === -99) {
    chat = rr(5, 8);
    say(
      pick(W.squad),
      pick([
        '腰、いれろよ。',
        '落ちついて いこう。',
        '水分とれよー。',
        'まだまだ来るぞ。',
        '日暮れまでには おわる。',
        '焦らんでいい。',
        '弾、あと 二千な。',
        '夕飯、なに つくろうかねえ。'
      ]),
      1.5
    );
  }
  if (ev.vill <= 0) {
    defeat();
    return;
  }
  if (!ev.crisis && pr >= 1) crisis();
  else if (ev.crisis && bossHp <= 0 && !ride && !player.fly) charge();
}
// まもりが へると、町の 建物が こわされる
function wreck() {
  const q = at(rr(-30, 30), 40),
    r = api.smash({ x: q.x, z: q.z });
  if (!r) return;
  st.wreck = (st.wreck || 0) + 1;
  log(`${r.n}が こわれた`, 'foe');
}
function ram() {
  const c = player.car;
  if (!c || Math.abs(c.v) < 5) return;
  for (const f of W.foes) {
    if (f.st === 'dead' || f.T.air || clock - (f.ram || -9) < 0.6 || f.dist(player.pos) > f.r + c.D.len * 0.5) continue;
    f.ram = clock;
    f.hurt(Math.abs(c.v) * 5.5, { by: 'me', x: player.pos.x, z: player.pos.z, up: 9, push: Math.abs(c.v) * 0.8 });
    c.v *= f.T.heavy ? 0.35 : 0.86;
    sfx('crash', 0.7);
    pace.hit(0.05);
    player.shake = 0.3;
    const m = f.mid();
    boomFx(m.x, m.y, m.z, 0.7);
  }
}
export const charge_ = k => power_(k);
export { charge_ as charge };
let auto_ = true;
try {
  auto_ = localStorage.getItem('natsu-auto') !== '0';
} catch {
  /* 読めなくても よい */
}
export const auto = v => {
  if (v === undefined) return auto_;
  auto_ = v;
  try {
    localStorage.setItem('natsu-auto', v ? '1' : '0');
  } catch {
    /* 保存できなくても 遊べる */
  }
  return v;
};
let god_ = false;
export const god = v => (v === undefined ? god_ : (god_ = v));
export const ate = d => num(player.pos.clone().setY(player.pos.y + 1.9), `＋${d.hp > 900 ? '100' : d.hp}`, 'heal', 1.2);
// 開発者メニューから：とばす・親玉まで・勝つ・負ける・やめる
export function dev(c) {
  if (!ev.kind) return;
  if (c === 'stop') {
    film = null;
    $('app').classList.remove('film');
    caption('', '');
    $('alarm').hidden = true;
    player.hide = false;
    if (ev.phase === 'omen') {
      mood.off();
      omen.dragon = omen.eye = 0;
      weather.force = null;
      alert.on = false;
      queue = [];
      for (const n of npcs) n.wait = rr(0.2, 2);
      ev.kind = null;
      ev.phase = '';
      $('app').classList.remove('omen');
    } else cleanup();
    mood.k = 0;
    return;
  }
  if (c === 'skip') {
    if (ev.phase === 'omen') ev.t = 9;
    else if (film) rush();
    return;
  }
  if (ev.phase === 'omen') opening();
  if (film) rush();
  if (!fighting()) return;
  if (c === 'film') {
    // 親玉の 登場だけ 見る
    if (!ev.crisis) {
      kills = N[0];
      ev.sec = GUARD;
      crisis();
    }
  } else if (c === 'boss' || c === 'stag') {
    if (!ev.crisis) {
      kills = N[0];
      ev.sec = GUARD;
      crisis();
      rush();
    }
    if (c === 'stag') {
      brk = 1;
      bossT = 0;
    }
  } else if (c === 'power') power_(1);
  else if (c === 'win') {
    if (!ev.crisis) {
      kills = N[0];
      crisis();
      rush();
    }
    bossHp = 1;
    bossHurt(99, false);
  } else if (c === 'lose') ev.vill = 0;
}
export const debug = {
  get mob() {
    return mob;
  },
  get boss() {
    return boss;
  },
  get film() {
    return film;
  },
  W,
  ev,
  FIELD,
  set mash(v) {
    mash = v;
  },
  set gauge(v) {
    gauge = v;
  },
  set bossHp(v) {
    bossHp = v;
  },
  set stag(v) {
    stag = v;
  },
  get stag() {
    return stag;
  },
  get ride() {
    return ride;
  },
  get bossHp() {
    return bossHp;
  },
  get st() {
    return st;
  },
  get cmb() {
    return cmb;
  },
  BOSS,
  get here() {
    return here;
  },
  get kills() {
    return kills;
  },
  set kills(v) {
    kills = v;
  },
  next: () => film && next(),
  defeat,
  danger: p => dangerAt(p.x, p.z)
};
void PLACE;
void splash;
void vel;
void shakeAt;
