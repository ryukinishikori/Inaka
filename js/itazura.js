// いたずら：村の 人を ポカッと する・車を むだんで かりる。やりすぎると、おまわりさんが 走って 追いかけて くる
import * as THREE from './three.js';
import { player, DRIVE } from './player.js';
import { npcs, who, say, Npc } from './villagers.js';
import { nearestFolk } from './crowd.js';
import { cars, mine, putCar, ride } from './traffic.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { POSE } from './rig.js';
import { life, saveLife, wrong } from './store.js';
import { initHosi, updateHosi, netWho, swat, KIDS } from './hosi.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { chase, chasing } from './heist.js';
import { room } from './rooms.js';
import { POKA } from './talk.js';
import * as events from './events.js';

const rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  ease = t => t * t * (3 - 2 * t),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
let A;
// こどもには あたらない。みんな ひょいと よける
const // 2回めからは はねかえして くる 人
  TSUYOI = ['jii', 'baa', 'kantoku', 'shobo'];

/* ---------- ポカッ ---------- */
let hitAt = null;
export function pokeWho(p) {
  if (hitAt || player.atk || player.air) return null;
  let b = null,
    r = 1.75;
  for (const n of npcs) {
    const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
    if (d < r && !n.fly && !n.out && !n.ctrl && !n.talking && Math.abs(n.pos.y - p.y) < 1) {
      r = d;
      b = n;
    }
  }
  return b || nearestFolk(p, 1.75);
}
export function poke(n) {
  if (hitAt || player.atk) return;
  const p = player.pos,
    a = Math.atan2(n.pos.x - p.x, n.pos.z - p.z);
  player.face = a;
  player.atk = { s: 'poka', t: 0, T: 0.42 };
  player.hold = '';
  sfx('swish');
  hitAt = { n, a, t: 0.15, t1: 0.42 };
}
const stars = (x, y, z, n = 1) => {
  for (let i = 0; i < n; i++) {
    const a = rr(0, 6.28);
    spark(
      x + Math.sin(a) * 0.28,
      y,
      z + Math.cos(a) * 0.28,
      Math.sin(a) * 0.4,
      rr(0.2, 0.9),
      Math.cos(a) * 0.4,
      pick([0xffe04a, 0xfff6b0]),
      0.5,
      0.1,
      0
    );
  }
};
function land(n, a) {
  const dx = Math.sin(a),
    dz = Math.cos(a),
    d = Math.hypot(n.pos.x - player.pos.x, n.pos.z - player.pos.z);
  if (d > 2.1) return;
  if (KIDS.includes(n.id)) return dodge(n, dx, dz);
  if (n.id === 'mom') return mother(n, dx, dz);
  n.ika = (n.ika || 0) + 1;
  wrong('poka');
  if (TSUYOI.includes(n.id) && n.ika > 1) return counter(n, dx, dz);
  const x = n.pos.x - dx * 0.25,
    y = n.pos.y + 1.1,
    z = n.pos.z - dz * 0.25;
  sfx('bighit');
  player.shake = Math.max(player.shake, 0.16);
  for (let i = 0; i < 12; i++)
    spark(x, y, z, rr(-3, 3), rr(-1, 3.5), rr(-3, 3), pick([0xffe04a, 0xffffff, 0xff9a3a]), 0.45, 0.13, 4);
  puff(x, y, z, 0.7, 0.25, 0xfff2c0);
  const say1 = pick(POKA.ita);
  n.crowd ? tumble(n, dx, dz, say1) : fall(n, dx, dz, say1);
  A.later(0.35, () => say(n, say1, 1));
}
const after = n => {
  say(n, pick(n.ika > 2 ? POKA.mou : POKA.oko), 2.2);
  if (n.ika > 2) {
    n.ika = 1;
    A.later(1.2, () => !events.busy() && !room.key && chase('ぼうりょくは いけません', 2));
  }
};
// 名まえの ある 人：ころんと たおれて、星が まわって、起きて おこる
function fall(n, dx, dz) {
  const at = {
    x: n.pos.x,
    z: n.pos.z,
    f: n.face,
    pose: n.pose,
    seat: n.seat,
    want: n.want,
    path: n.path,
    item: n.item
  };
  let t = 0;
  n.seat = null;
  n.path = [];
  n.v = 0;
  n.face = Math.atan2(-dx, -dz);
  n.act = q => ({ ...POSE.float(q), y: 0 });
  n.ctrl = (m, dt) => {
    t += dt;
    const p = m.pos;
    if (t < 0.42) {
      p.x += dx * dt * 3.6;
      p.z += dz * dt * 3.6;
      resolve(p, 0.28, 0.37);
      m.lift = Math.sin((t / 0.42) * Math.PI) * 0.5;
      m.roll = -1.45 * ease(t / 0.42);
    } else if (t < 1.9) {
      if (m.lift) {
        m.lift = 0;
        sfx('stomp', 0.25);
        puff(p.x, p.y + 0.2, p.z, 0.9, 0.5, 0xcfc4a8);
        m.act = null;
        m.pose = 'idle';
      }
      m.roll = -1.45;
      // あたまの まわりを 星が まわる
      if (Math.random() < dt * 16) stars(p.x + dx * 0.75, p.y + 0.5, p.z + dz * 0.75);
    } else m.roll = -1.45 * (1 - ease(Math.min(1, (t - 1.9) / 0.5)));
    p.y = surfaceAt(p.x, p.z, p.y + 0.4).y;
    if (t < 2.4) return;
    m.roll = 0;
    m.ctrl = m.act = null;
    m.look(player.pos.x, player.pos.z);
    after(m);
    // おこった あと、もとの ところへ もどる
    m.held = true;
    A.later(2.2, () => {
      m.held = false;
      if (events.busy() || m.talking) return;
      const back = () => {
        m.pose = at.pose;
        m.seat = at.seat;
        m.want = at.f;
        m.hold(at.item);
      };
      if (at.path.length) m.path = at.path;
      else if (!m.path.length) m.go(at.x, at.z, 1.2, back);
    });
  };
}
// 名まえの ない 人
function tumble(w, dx, dz) {
  let t = 0;
  w.f = Math.atan2(-dx, -dz);
  w.k = 'idle';
  const x0 = w.x,
    z0 = w.z;
  w.hit = (m, dt) => {
    t += dt;
    if (t < 0.42) {
      const s = t / 0.42;
      m.x = x0 + dx * 1.4 * s;
      m.z = z0 + dz * 1.4 * s;
      m.hop = Math.sin(s * Math.PI) * 0.5;
      m.tip = -1.45 * ease(s);
    } else if (t < 1.9) {
      if (m.hop) {
        sfx('stomp', 0.25);
        puff(m.x, m.y + 0.2, m.z, 0.9, 0.5, 0xcfc4a8);
      }
      m.hop = 0.12;
      m.tip = -1.45;
      if (Math.random() < dt * 16) stars(m.x + dx * 0.75, m.y + 0.5, m.z + dz * 0.75);
    } else {
      const s = ease(Math.min(1, (t - 1.9) / 0.5));
      m.tip = -1.45 * (1 - s);
      m.hop = 0.12 * (1 - s);
    }
    if (t < 2.4) return;
    m.hit = null;
    m.tip = m.hop = 0;
    if (!m.still) {
      m.x = x0 + dx * 1.4;
      m.z = z0 + dz * 1.4;
    }
    m.stay = 2.6;
    m.look(player.pos.x, player.pos.z);
    after(m);
  };
}
// こども：ひょいと よけて からかう
function dodge(n, dx, dz) {
  const s = Math.random() < 0.5 ? 1 : -1;
  let t = 0;
  sfx('hop');
  n.seat = null;
  n.ctrl = (m, dt) => {
    t += dt;
    const p = m.pos;
    if (t < 0.34) {
      p.x += (dz * s * 3.4 + dx * 0.8) * dt;
      p.z += (-dx * s * 3.4 + dz * 0.8) * dt;
      resolve(p, 0.25, 0.37);
      m.lift = Math.sin((t / 0.34) * Math.PI) * 0.45;
      m.spin = (t / 0.34) * 6.283 * s;
      return;
    }
    m.lift = m.spin = 0;
    m.ctrl = null;
    m.look(player.pos.x, player.pos.z);
    say(m, pick(POKA.kodomo), 2);
  };
}
// 強い 人：うけとめて、はねかえす
function counter(n, dx, dz) {
  n.look(player.pos.x, player.pos.z);
  n.face = n.want;
  sfx('kan');
  sfx('just');
  say(n, pick(POKA.amai), 1.8);
  n.ika = 0;
  let t = 0;
  n.ctrl = (m, dt) => {
    t += dt;
    m.act = () => ({
      ...POSE.idle(0),
      ru: -1.5,
      rf: -0.1,
      lu: -0.4,
      lf: -1.4,
      ty: -0.5,
      tx: 0.12,
      lt: -0.4,
      ls: 0.4,
      rt: 0.3,
      rs: 0.2
    });
    if (t > 0.18 && !m.did) {
      m.did = true;
      A.hurt(6, -dx * 7, -dz * 7);
      player.flip = 1;
      for (let i = 0; i < 14; i++)
        spark(player.pos.x, player.pos.y + 1, player.pos.z, rr(-3, 3), rr(0, 4), rr(-3, 3), 0xffe04a, 0.5, 0.13, 4);
    }
    if (t > 0.8) {
      m.did = false;
      m.ctrl = m.act = null;
    }
  };
}
// おかあさん：……
function mother(n, dx, dz) {
  n.look(player.pos.x, player.pos.z);
  n.face = n.want;
  n.ika = (n.ika || 0) + 1;
  sfx('thunder');
  $flash();
  say(n, pick(POKA.haha), 3);
  player.shake = Math.max(player.shake, 0.3);
  A.later(0.5, () => {
    A.hurt(4, -dx * 6, -dz * 6);
    life.food = Math.max(5, life.food - 20);
    saveLife();
    A.toast('晩ごはん ぬき', '', 2.5);
  });
}
const $flash = () => {
  const f = document.getElementById('flash');
  f.style.transition = 'none';
  f.style.opacity = 0.7;
  void f.offsetWidth;
  f.style.transition = 'opacity .5s';
  f.style.opacity = 0;
};

/* ---------- 車どろぼう ---------- */
let own = null, // もともとの ぼくの 車の 場所
  loot = null,
  drv = null,
  out = 0;
// とまりかけの 車の そば（運転席の 人が いる 車）
export function carNear(p) {
  if (out > 0 || loot) return null;
  for (const c of cars) {
    if (c.wait > 0 || !c.g.visible || c.v > 2.6 || !DRIVE[c.kind] || c.a === undefined) continue;
    const dx = p.x - c.x,
      dz = p.z - c.z,
      f = dx * Math.sin(c.a) + dz * Math.cos(c.a),
      w = dx * Math.cos(c.a) - dz * Math.sin(c.a);
    if (Math.abs(f) < c.len / 2 + 1.5 && Math.abs(w) < 2.7 && Math.abs(p.y - c.g.position.y) < 1.5) return c;
  }
  return null;
}
export function steal(c) {
  const g = c.g,
    { x, z, a, kind } = c,
    col = g.userData.body?.color;
  own = mine.c ? { kind: mine.c.kind, x: mine.c.g.position.x, z: mine.c.g.position.z, a: mine.c.a } : null;
  c.wait = 40;
  c.v = 0;
  g.visible = false;
  putCar(kind, x, z, a, true);
  if (col) mine.c.g.userData.body?.color.copy(col);
  loot = mine.c;
  // 運転して いた 人は とび出して、両手を 上げて 追いかける
  if (!drv)
    drv = new Npc('untenshu', '車の 持ちぬし', { body: 'ossan', tint: [1.1, 0.9, 0.8], pitch: 0.95, at: [0, 0, 0] });
  const s = Math.sin(a),
    k = Math.cos(a),
    w = DRIVE[kind].w + 0.9;
  drv.pos.set(x + k * w, 0, z - s * w);
  resolve(drv.pos, 0.28, 0.37);
  drv.pos.y = surfaceAt(drv.pos.x, drv.pos.z, 90).y;
  drv.face = a;
  drv.out = false;
  drv.root.visible = true;
  out = 14;
  puff(drv.pos.x, drv.pos.y + 0.6, drv.pos.z, 1, 0.5, 0xdddddd);
  ride();
  sfx('door');
  say(drv, kind === 'bus' ? 'お、お客さん！？　運転席は だめー！' : pick(POKA.kuruma), 2.6);
  wrong('kuruma');
  A.later(1.4, () => loot && !events.busy() && chase('車 どろぼう', 3, giveBack));
}
// 車は 持ちぬしへ。ぼくの 車は もとの ところへ もどる
function giveBack() {
  if (!loot) return;
  if (player.car === loot) {
    player.car = null;
    player.pos.x += Math.cos(loot.a) * (loot.D.w + 0.7);
    player.pos.z -= Math.sin(loot.a) * (loot.D.w + 0.7);
    player.hold = 'net';
  }
  const q = loot.g.position;
  if (Math.hypot(q.x - player.pos.x, q.z - player.pos.z) < 60) puff(q.x, q.y + 1, q.z, 3, 0.7, 0xffffff);
  loot = null;
  if (own) putCar(own.kind, own.x, own.z, own.a, true);
  else putCar(null);
  own = null;
}

/* ---------- まいフレーム ---------- */
export function updateItazura(dt, now, free) {
  updateHosi(dt, free);
  if (hitAt) {
    hitAt.t -= dt;
    hitAt.t1 -= dt;
    if (hitAt.t <= 0 && hitAt.n) {
      if (free) land(hitAt.n, hitAt.a);
      hitAt.n = null;
    }
    if (hitAt.t1 <= 0) {
      hitAt = null;
      if (free && player.hold === '') player.hold = 'net';
    }
  }
  if (loot && mine.c !== loot) loot = null;
  // のりすてた 車は、はなれると 持ちぬしが とりに 来る
  if (loot && player.car !== loot && !chasing()) {
    const q = loot.g.position;
    if (Math.hypot(q.x - player.pos.x, q.z - player.pos.z) > 50 || player.pos.x > 900) giveBack();
  }
  if (out > 0) {
    out -= dt;
    const q = drv.pos,
      p = player.pos,
      dx = p.x - q.x,
      dz = p.z - q.z,
      d = Math.hypot(dx, dz),
      go = out > 6 && d > 2.2;
    let v = 0;
    if (go) {
      const x = q.x,
        z = q.z;
      q.x += (dx / d) * 5.2 * dt;
      q.z += (dz / d) * 5.2 * dt;
      resolve(q, 0.28, 0.37);
      v = Math.hypot(q.x - x, q.z - z) / Math.max(dt, 0.001);
    }
    drv.face += wrap(Math.atan2(dx, dz) - drv.face) * (1 - Math.exp(-dt * 9));
    drv.v += (v - drv.v) * (1 - Math.exp(-dt * 9));
    drv.arms = go ? POSE.waveBig : null;
    drv.pose = go ? 'idle' : 'bow';
    q.y += (surfaceAt(q.x, q.z, q.y + 0.5).y - q.y) * (1 - Math.exp(-dt * 14));
    drv.talkT = Math.max(0, drv.talkT - dt);
    drv.apply(dt, now);
    if (out <= 6 && out + dt > 6) say(drv, pick(['はあ、はあ……。歩いて 帰ろ。', 'ローン、あと 48回……。']), 2.5);
    if (out <= 0 || d > 120 || events.busy() || room.key) {
      out = 0;
      drv.root.visible = false;
    }
  }
}
export function initItazura(s, api) {
  A = api;
  initHosi(s, {
    ...api,
    dodge: n => {
      const a = Math.atan2(n.pos.x - player.pos.x, n.pos.z - player.pos.z);
      dodge(n, Math.sin(a), Math.cos(a));
    }
  });
}
export { netWho, swat };
export const itazuraDbg = {
  giveBack,
  get loot() {
    return loot;
  }
};
void THREE;
void blocked;
void who;
