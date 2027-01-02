// 虫あみで 村人を たたくと、空の かなたで 星に なる。うしろから そっと ふると「捕獲」。車で はねると ボウリングの ピン。
// みんな けがは しない。数秒後には、何事も なかったように 歩いて 帰って くる
import * as THREE from './three.js';
import { player, cam } from './player.js';
import { npcs, who, say, tractor } from './villagers.js';
import { nearestFolk, folkNear, stroll } from './crowd.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { heightAt } from './terrain.js';
import { POSE } from './rig.js';
import { life, saveLife, earn, wrong } from './store.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { chase, chasers } from './heist.js';
import { room } from './rooms.js';
import { HOSI, PIN, AMI, POKA } from './talk.js';
import { folkLine } from './hanasu.js';
import { hitoOf, HITO } from './mura.js';
import * as events from './events.js';

const rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  ease = t => t * t * (3 - 2 * t),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  ground = (x, z) => surfaceAt(x, z, heightAt(x, z) + 1).y;
export const KIDS = ['yuta', 'saku', 'girl'];
let scene, A;
const buzz = ms => A.buzz(ms);
const J = []; // いま とんで いる・帰って くる・つかまって いる 人

/* ---------- 名まえの ある 人と ない 人を 同じように あつかう ---------- */
function grab(j) {
  const n = j.n;
  if (n.crowd) {
    j.at = { x: n.x, z: n.z, f: n.f };
    n.hit = () => {};
    n.stay = 0;
    return;
  }
  j.at = {
    x: n.pos.x,
    z: n.pos.z,
    f: n.face,
    pose: n.pose,
    seat: n.seat,
    want: n.want,
    item: n.item,
    drive: tractor.driver === n
  };
  if (j.at.drive) {
    tractor.driver = null;
    n.fly = false;
  }
  n.held = false;
  n.seat = null;
  n.path = [];
  n.v = 0;
  n.ctrl = j.ctrl = () => {};
}
function put(n, x, y, z, rot, face) {
  if (n.crowd) {
    n.air = true;
    n.x = x;
    n.y = y;
    n.z = z;
    n.tip = rot;
    n.hop = 0;
    if (face !== undefined) n.f = face;
  } else {
    n.pos.set(x, y, z);
    n.roll = rot || 1e-4;
    if (face !== undefined) n.face = n.want = face;
  }
}
const hide = (n, v) => (n.crowd ? (n.away = v) : (n.gone = v));
function loose(j) {
  const n = j.n;
  hide(n, false);
  if (n.crowd) {
    n.hit = null;
    n.air = false;
    n.tip = n.hop = 0;
    return;
  }
  if (n.ctrl !== j.ctrl) return; // もう ほかの 場面が つかって いる
  n.ctrl = n.act = null;
  n.roll = n.spin = n.lift = 0;
}
// 家や 池に ひっかからずに 歩いて 来られる ところ
function wayBack(at, a) {
  for (const R of [17, 13, 9, 6])
    for (const d of [0, 0.35, -0.35, 0.75, -0.75, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, 3.1]) {
      const s = Math.sin(a + d),
        c = Math.cos(a + d);
      let y = ground(at.x, at.z),
        ok = true;
      for (let r = 1; r <= R && ok; r++) {
        const x = at.x + s * r,
          z = at.z + c * r,
          f = surfaceAt(x, z, heightAt(x, z) + 1);
        ok = f.kind !== 'water' && f.kind !== 'paddy' && Math.abs(f.y - y) < 0.7 && !blocked(x, f.y + 0.8, z);
        y = f.y;
      }
      if (ok) return [at.x + s * R, at.z + c * R];
    }
  return [at.x, at.z];
}
// もとの ところへ 歩いて もどる
function walkHome(j, from) {
  const n = j.n,
    at = j.at;
  loose(j);
  j.s = 'back';
  j.t = 0;
  if (n.crowd) {
    if (from) [n.x, n.z] = from;
    n.hit = () => {};
    return;
  }
  if (from) n.pos.set(from[0], ground(...from), from[1]);
  n.pose = 'idle';
  n.hold(null);
  const [x, z] = at.drive ? [tractor.x, tractor.z] : [at.x, at.z];
  n.go(x, z, 1.5, () => (j.here = true));
}

/* ---------- 星に なる ---------- */
const DAI = t => ({
  ...POSE.idle(0),
  lo: 1.5,
  ro: 1.5,
  lu: -0.1,
  ru: -0.1,
  lf: -0.1,
  rf: -0.1,
  lo2: 0.5 + Math.sin(t * 20) * 0.06,
  ro2: 0.5,
  y: 0
});
let star = null;
function starTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64);
  g.globalCompositeOperation = 'lighter';
  const r = g.createRadialGradient(0, 0, 0, 0, 0, 30);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,244,190,.75)');
  r.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = r;
  g.fillRect(-64, -64, 128, 128);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 4);
    const L = i % 2 ? 63 : 30,
      w = i % 2 ? 4.5 : 2.6;
    g.fillStyle = 'rgba(255,252,225,.95)';
    g.beginPath();
    g.moveTo(-L, 0);
    g.quadraticCurveTo(0, -w, L, 0);
    g.quadraticCurveTo(0, w, -L, 0);
    g.fill();
  }
  return new THREE.CanvasTexture(c);
}
function shine(x, y, z) {
  star ||= (() => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: starTex(),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
        sizeAttenuation: false,
        toneMapped: false
      })
    );
    s.renderOrder = 50;
    scene.add(s);
    return s;
  })();
  star.position.set(x, y, z);
  star.visible = true;
  star.t = 0;
  sfx('kira');
  buzz(20);
}
export function toStar(n) {
  const p = player.pos,
    dx = n.pos.x - p.x,
    dz = n.pos.z - p.z,
    l = Math.hypot(dx, dz) || 1,
    j = { n, s: 'fly', t: 0, dx: dx / l, dz: dz / l, rot: 0, y0: n.pos.y };
  grab(j);
  J.push(j);
  wrong('hosi', HITO[hitoOf(n)]?.name || n.label);
  sfx('homerun');
  sfx('bighit');
  buzz(60);
  player.shake = Math.max(player.shake, 0.22);
  for (let i = 0; i < 22; i++)
    spark(
      n.pos.x - j.dx * 0.3,
      n.pos.y + 1.1,
      n.pos.z - j.dz * 0.3,
      rr(-5, 5),
      rr(-1, 6),
      rr(-5, 5),
      pick([0xffe04a, 0xffffff, 0xffa84a]),
      0.5,
      0.15,
      4
    );
  say(n, pick(HOSI.tobu), 0.5);
  if (!n.crowd) n.act = DAI;
}
const SEC = 1.3;
function fly(j, dt) {
  const n = j.n,
    at = j.at;
  if (j.t < 0.1) {
    put(n, at.x + rr(-0.04, 0.04), j.y0, at.z, -0.3, Math.atan2(-j.dx, -j.dz)); // あたった しゅんかん、ぐっと とまる
    return;
  }
  if (!j.went) {
    j.went = true;
    sfx('hyu');
  }
  const s = Math.min(1, (j.t - 0.1) / SEC);
  j.rot -= dt * 15;
  const x = at.x + j.dx * 78 * s,
    y = j.y0 + 0.3 + 40 * s - 4 * s * s,
    z = at.z + j.dz * 78 * s;
  put(n, x, y, z, j.rot);
  if (s < 0.75) puff(x, y + 0.8, z, 0.9, 0.5, 0xffffff);
  if (s < 1) return;
  hide(n, true);
  shine(x, y + 0.8, z);
  j.s = 'sky';
  j.t = 0;
}

/* ---------- ボウリング ---------- */
const S = { n: 0, t: 0 };
export function strike(n, car) {
  const c = car.a,
    v = Math.min(26, Math.abs(car.v)),
    sg = Math.sign(car.v),
    dx = Math.sin(c) * sg,
    dz = Math.cos(c) * sg,
    q = n.pos,
    side = clamp(((q.x - player.pos.x) * dz - (q.z - player.pos.z) * dx) / (car.D.w + 0.3), -1, 1),
    a = Math.atan2(dx, dz) + side * 0.5 + rr(-0.12, 0.12);
  const j = {
    n,
    s: 'pin',
    t: 0,
    vx: Math.sin(a) * (4 + v * 0.62),
    vz: Math.cos(a) * (4 + v * 0.62),
    vy: 6.4 + v * 0.34,
    x: q.x,
    y: q.y + 0.1,
    z: q.z,
    rot: 0,
    sp: rr(9, 15),
    hop: 0
  };
  grab(j);
  J.push(j);
  const first = (life.aku.day === life.day ? life.aku.pin || 0 : 0) < 15;
  wrong('pin');
  S.n = S.t > 0 ? S.n + 1 : 1;
  S.t = 1.7;
  const yen = first ? 100 * S.n : 10;
  S.sum = (S.n > 1 ? S.sum : 0) + yen;
  earn(yen);
  sfx('pin');
  sfx('yen');
  buzz(50);
  car.v *= 0.94;
  player.shake = Math.max(player.shake, 0.2);
  for (let i = 0; i < 12; i++)
    spark(q.x, q.y + 1, q.z, rr(-4, 4), rr(0, 6), rr(-4, 4), pick([0xffffff, 0xffe04a, 0xff6a5a]), 0.5, 0.13, 5);
  const b = document.getElementById('strike');
  b.replaceChildren(
    Object.assign(document.createElement('b'), {
      textContent: ['ストライク！', 'ダブル！', 'ターキー！'][S.n - 1] || `${S.n}れんぞく！`
    }),
    Object.assign(document.createElement('small'), { textContent: `おこづかい ＋${S.sum}円` })
  );
  b.hidden = false;
  b.classList.remove('in');
  void b.offsetWidth;
  b.classList.add('in');
  if (life.aku.pin % 7 === 0)
    A.later(1.5, () => !events.busy() && !room.key && chase('ボウリングは ボウリング場で', 3));
}
function roll(j, dt) {
  const n = j.n;
  if (j.down === undefined) {
    j.vy -= 15 * dt;
    const q = { x: j.x + j.vx * dt, y: j.y, z: j.z + j.vz * dt };
    if (resolve(q, 0.3)) {
      j.vx *= 0.4;
      j.vz *= 0.4;
    }
    j.x = q.x;
    j.z = q.z;
    j.y += j.vy * dt;
    j.rot -= j.sp * dt;
    const g = ground(j.x, j.z);
    if (j.y < g && j.vy < 0) {
      j.y = g;
      sfx('stomp', 0.2);
      puff(j.x, g + 0.2, j.z, 0.9, 0.5, 0xcfc4a8);
      if (j.hop++ < 1) {
        j.vy = Math.min(4, -j.vy * 0.4);
        j.vx *= 0.55;
        j.vz *= 0.55;
        j.sp *= 0.6;
      } else {
        j.down = 0;
        j.r0 = wrap(j.rot);
      }
    }
    put(n, j.x, j.y, j.z, j.rot, Math.atan2(-j.vx, -j.vz));
    return;
  }
  // ころんと ねて、あたまの まわりを 星が まわって、むくっと 起きる
  j.down += dt;
  const t = j.down,
    g = ground(j.x, j.z),
    up = ease(clamp((t - 1.5) / 0.5, 0, 1)),
    lie = ease(Math.min(1, t / 0.18)),
    a = n.crowd ? n.f : n.face;
  put(n, j.x, g - (n.crowd ? 0.68 : 0.55) * lie * (1 - up), j.z, (j.r0 + (-1.5 - j.r0) * lie) * (1 - up));
  if (t < 1.5 && Math.random() < dt * 18) {
    const k = rr(0, 6.28);
    spark(
      j.x - Math.sin(a) * 0.7 + Math.sin(k) * 0.3,
      g + 0.55,
      j.z - Math.cos(a) * 0.7 + Math.cos(k) * 0.3,
      Math.sin(k) * 0.4,
      rr(0.2, 0.9),
      Math.cos(k) * 0.4,
      pick([0xffe04a, 0xfff6b0]),
      0.5,
      0.1,
      0
    );
  }
  if (t < 2.1) return;
  walkHome(j);
  say(n, pick(PIN), 2.2);
}
// こどもは 車を ぴょーんと とびこえる
function over(n, car) {
  const j = { n, s: 'hop', t: 0, y0: n.pos.y };
  grab(j);
  j.at.soft = true;
  J.push(j);
  sfx('hop');
  say(n, pick(POKA.kodomo), 1.4);
  void car;
}
function crash() {
  const c = player.car;
  if (!c || room.key || events.busy()) return;
  const v = Math.abs(c.v),
    s = Math.sin(c.a),
    k = Math.cos(c.a),
    p = player.pos,
    L = c.D.len / 2 + 0.35,
    W = c.D.w + 0.32;
  for (const n of [
    ...npcs.filter(
      n =>
        !n.fly &&
        !n.out &&
        !n.ctrl &&
        !n.talking &&
        Math.abs(n.pos.x - p.x) < 8 &&
        Math.abs(n.pos.z - p.z) < 8 &&
        Math.abs(n.pos.y - p.y) < 1.6
    ),
    ...folkNear(p.x, p.z, 8)
  ]) {
    const q = n.pos,
      dx = q.x - p.x,
      dz = q.z - p.z,
      f = dx * s + dz * k,
      w = dx * k - dz * s;
    if (Math.abs(f) > L || Math.abs(w) > W) continue;
    if (v > 4.2 && !n.crowd && KIDS.includes(n.id)) over(n, c);
    else if (v > 4.2) strike(n, c);
    else {
      // ゆっくりなら、よこへ よける
      const m = (W - Math.abs(w) + 0.05) * (w < 0 ? -1 : 1),
        x = q.x + k * m,
        z = q.z - s * m;
      if (n.crowd) {
        n.x = x;
        n.z = z;
      } else {
        n.pos.x = x;
        n.pos.z = z;
      }
    }
  }
}

/* ---------- 捕獲 ---------- */
let bags = [];
function bag() {
  let b = bags.find(q => !q.parent);
  if (b) return b;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.lineWidth = 3.5;
  for (let i = 0; i <= 64; i += 16) {
    g.moveTo(i, 0);
    g.lineTo(i, 64);
    g.moveTo(0, i);
    g.lineTo(64, i);
  }
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3);
  t.colorSpace = THREE.SRGBColorSpace;
  const pt = [
    [0.02, 1],
    [0.2, 0.96],
    [0.34, 0.82],
    [0.42, 0.55],
    [0.47, 0.25],
    [0.5, 0]
  ].map(([x, y]) => new THREE.Vector2(x, y));
  b = new THREE.Group();
  b.add(
    new THREE.Mesh(
      new THREE.LatheGeometry(pt, 20),
      new THREE.MeshLambertMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false })
    ),
    new THREE.Mesh(
      new THREE.TorusGeometry(0.5, 0.022, 8, 28).rotateX(Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: 0xd9b45a })
    )
  );
  bags.push(b);
  return b;
}
// いちばん 近い「あみの とどく 人」。うしろからなら cap（捕獲）
export function netWho(p) {
  if (player.air || J.some(j => j.s === 'ami')) return null;
  let b = null,
    r = 2.3;
  for (const n of [...npcs, ...chasers()]) {
    const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
    if (d < r && (!n.fly || n === tractor.driver) && !n.out && !n.ctrl && !n.talking && Math.abs(n.pos.y - p.y) < 1.6) {
      r = d;
      b = n;
    }
  }
  b ||= nearestFolk(p, 2.3);
  if (!b) return null;
  const f = b.crowd ? b.f : b.face,
    a = Math.atan2(p.x - b.pos.x, p.z - b.pos.z),
    back = Math.abs(wrap(a - f)) > 1.75;
  return { n: b, cap: !!room.key || back || b === tractor.driver || b.id?.startsWith('cop') };
}
export function swat({ n, cap }) {
  if (Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) > 2.7 || n.ctrl) return;
  if (KIDS.includes(n.id)) return A.dodge(n);
  if (n.id === 'mom') return mama(n);
  if (!cap) return toStar(n);
  const cop = n.id?.startsWith('cop'),
    j = { n, s: 'ami', t: 0, bag: bag(), cop, free: n === tractor.driver || cop, soft: n.crowd || n.seat !== null };
  if (cop) n.slip = 3.4;
  else if (!j.free) {
    if (n.crowd) {
      j.at = { f: n.f };
      n.hit = () => {};
      n.k = 'idle';
    } else n.ctrl = j.ctrl = () => {};
  }
  n.crowd ? scene.add(j.bag) : n.root.add(j.bag);
  j.tall = n.crowd ? 1.68 * n.s : n.rig.top + 0.24;
  J.push(j);
  wrong('hokaku');
  sfx('caught');
  buzz(50);
  if (!j.soft && !j.free) n.act = t => MOGA(t);
}
// あみの 中で もがく
const MOGA = t => ({
  ...POSE.idle(0),
  lu: -0.5 + Math.sin(t * 17) * 0.35,
  ru: -0.5 - Math.sin(t * 17) * 0.35,
  lf: -1.7,
  rf: -1.7,
  li: 0.3,
  ri: 0.3,
  tx: 0.16 + Math.sin(t * 9) * 0.1,
  tz: Math.sin(t * 11) * 0.12,
  ty: Math.sin(t * 15) * 0.3,
  lt: -0.25 + Math.sin(t * 15) * 0.25,
  rt: -0.25 - Math.sin(t * 15) * 0.25,
  ls: 0.45,
  rs: 0.45
});
function drop(j) {
  const b = j.bag,
    p = b.getWorldPosition(new THREE.Vector3());
  puff(p.x, p.y + 0.4, p.z, 1, 0.4, 0xffffff);
  b.removeFromParent();
  j.bag = null;
}
function caught(j, dt, free) {
  const n = j.n,
    b = j.bag;
  // カードを 読んで いる あいだは、つかまった まま 待って いる
  if (j.told && !free) j.t -= dt;
  const s = Math.min(1, j.t / 0.14),
    y = j.tall - 0.95 + (1 - s) * 0.7;
  b.scale.setScalar(1);
  if (n.crowd) {
    b.position.set(n.x, n.y + n.hop + y, n.z);
    n.f = j.at.f + Math.sin(j.t * 21) * 0.22;
    n.hop = Math.abs(Math.sin(j.t * 11)) * 0.07;
  } else {
    b.position.y = y;
    if (j.soft) n.spin = Math.sin(j.t * 21) * 0.16;
    else if (!j.free) n.lift = Math.abs(Math.sin(j.t * 11)) * 0.07;
  }
  b.rotation.y = Math.sin(j.t * 8) * 0.3;
  if (!j.told && j.t > 1.1) {
    j.told = true;
    A.got(hitoOf(n));
  }
  if (j.t < 2.1) return false;
  drop(j);
  if (n.crowd) {
    n.hit = null;
    n.hop = 0;
    n.stay = 3;
    n.look(player.pos.x, player.pos.z);
  } else {
    n.spin = n.lift = 0;
    if (!j.free && n.ctrl === j.ctrl) n.ctrl = n.act = null;
    if (!j.free && n.seat === null) n.look(player.pos.x, player.pos.z);
  }
  if (!j.cop) say(n, pick(AMI[n.id] || AMI.all), 2.6);
  if (n.id === 'baa' && !life.aku.baa) {
    life.aku.baa = 1;
    earn(100);
    saveLife();
    A.toast('おこづかい', '＋100円', 2);
  }
  return true;
}
// おかあさんは つかまらない。いつのまにか、ぼくが あみの 中
function mama(n) {
  const j = { n, s: 'mama', t: 0, bag: bag() };
  scene.add(j.bag);
  J.push(j);
  player.lock = true;
  n.look(player.pos.x, player.pos.z);
  sfx('swish');
  sfx('just');
  say(n, pick(AMI.mom), 2.6);
}
function trapped(j) {
  const p = player.pos;
  j.bag.scale.setScalar(0.92);
  j.bag.position.set(p.x, p.y + 0.5 + Math.max(0, 0.14 - j.t) * 5, p.z);
  player.face += Math.sin(j.t * 20) * 0.03;
  if (j.t < 2.3) return false;
  player.lock = false;
  drop(j);
  A.got('mom');
  return true;
}

/* ---------- まいフレーム ---------- */
function look(j, dt) {
  // とんで いく ほうを 見上げる。じぶんで 画面を うごかしたら やめる
  const up = j.s === 'fly' || (j.s === 'sky' && j.t < 0.9);
  if (cam.look > 0 && !j.saw) j.own = true;
  j.saw = true;
  if (j.own || cam.talk) return;
  if (up) cam.yaw += wrap(Math.atan2(j.dx, j.dz) + Math.PI - cam.yaw) * (1 - Math.exp(-dt * 5));
  if (up || (j.s === 'sky' && j.t < 2.2))
    cam.pitch += ((up ? -0.3 : 0.14) - cam.pitch) * (1 - Math.exp(-dt * (up ? 5 : 3)));
}
export function updateHosi(dt, free) {
  if (star?.visible) {
    star.t += dt;
    const t = star.t / 0.85;
    star.visible = t < 1;
    star.scale.setScalar(0.34 * Math.sin(Math.min(1, t) * Math.PI) ** 0.6 + 0.001);
    star.material.rotation = t * 0.7;
  }
  if (S.t > 0 && (S.t -= dt) <= 0) document.getElementById('strike').hidden = true;
  if (free && dt > 0) crash();
  for (let i = J.length - 1; i >= 0; i--) {
    const j = J[i],
      n = j.n;
    j.t += dt;
    let end = false;
    // 襲来や おでかけが はじまったら、すぐ もとに もどす
    if (events.busy() || (room.key && !['ami', 'mama'].includes(j.s))) {
      if (j.bag) drop(j);
      if (j.s === 'mama') player.lock = false;
      if (n.crowd && j.at?.x !== undefined) [n.x, n.z] = [j.at.x, j.at.z];
      else if (j.at && n.ctrl === j.ctrl && j.s !== 'back') n.pos.set(j.at.x, ground(j.at.x, j.at.z), j.at.z);
      if (j.s !== 'mama' && !j.free) loose(j);
      else n.spin = 0;
      if (j.at?.drive && !events.busy()) {
        tractor.driver = n;
        n.held = true;
      }
      J.splice(i, 1);
      continue;
    }
    if (j.s === 'fly' || j.s === 'sky') look(j, dt);
    if (j.s === 'fly') fly(j, dt);
    else if (j.s === 'sky') {
      if (j.t > 4) walkHome(j, wayBack(j.at, Math.atan2(j.dx, j.dz)));
      if (j.s === 'back') j.talk = 0;
    } else if (j.s === 'pin') roll(j, dt);
    else if (j.s === 'hop') {
      n.lift = Math.sin(Math.min(1, j.t / 0.8) * Math.PI) * 2.3;
      n.spin = Math.min(1, j.t / 0.8) * 6.283;
      if (j.t > 0.8) walkHome(j);
    } else if (j.s === 'back') end = back(j, dt);
    else if (j.s === 'ami') end = caught(j, dt, free);
    else if (j.s === 'mama') end = trapped(j);
    if (end) J.splice(i, 1);
  }
}
function back(j, dt) {
  const n = j.n,
    at = j.at,
    near = () => Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z) < 12;
  if (!j.here) {
    if (n.crowd) {
      if (stroll(n, at.x, at.z, 1.5, dt) < 0.06) {
        j.here = true;
        n.hit = null;
        n.stay = j.talk === undefined ? 0.1 : 9;
        n.look(player.pos.x, player.pos.z);
      }
    } else if (j.t > 30 || n.trip || n.talking) {
      if (j.t > 30) n.pos.set(at.x, ground(at.x, at.z), at.z);
      n.path = [];
      j.here = true;
    }
    if (!j.here) return false;
  }
  if (!j.met) {
    j.met = true;
    j.t = 0;
    if (!n.crowd) {
      if (at.drive && n.drives) {
        tractor.driver = n;
        n.held = true;
        n.want = undefined;
      } else n.want = undefined;
      n.wait = Math.max(n.wait, 10);
      if (!at.drive) n.look(player.pos.x, player.pos.z);
    }
  }
  // 何事も なかったように、世間話の つづき
  if (j.talk !== undefined) {
    const W = [0.3, 2.9, 7.2][j.talk];
    if (W !== undefined && j.t > W) {
      j.talk++;
      if (near() && !n.talking)
        say(n, j.talk === 1 ? pick(HOSI.modoru) : n.crowd ? folkLine(n) : n.linesNow()[0], j.talk === 1 ? 1.9 : 3.4);
    }
    if (j.t < 10 && !n.talking) return false;
  }
  if (!n.crowd && !at.drive && !n.trip && !n.path.length && !n.talking && !events.busy()) {
    n.pose = at.pose;
    n.seat = at.seat;
    n.want = at.f;
    n.hold(at.item);
  }
  return true;
}
export function initHosi(s, api) {
  scene = s;
  A = api;
}
export const hosiDbg = { J, strike, swat };
void who;
