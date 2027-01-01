// 村の人の 戦いかた。ふだんの道具が、やけに近代的
import * as THREE from './three.js';
import { model } from './assets.js';
import { resolve, surfaceAt } from './physics.js';
import { player } from './player.js';
import { arena } from './foes.js';
import { spark, puff } from './fx.js';
import { sfx } from './audio.js';
import { who, say, TOOL, SIZE } from './villagers.js';
import {
  W,
  shoot,
  line,
  arc,
  explode,
  boomFx,
  dangerAt,
  nearFoe,
  shakeAt,
  wave,
  rr,
  pick,
  clamp,
  ease,
  wrap,
  V,
  gy
} from './combat.js';

// t=戦いかた r=[近,遠]の間合い cd=くりかえし dmg=強さ c=光の色 name=武器の名
export const GEAR = {
  jii: { w: 'w_blade', name: '超高周波ブレード', t: 'blade', r: [1.6, 2.4], cd: 0.85, dmg: 24, c: 0x70e8ff, sp: 8.4 },
  baa: { w: 'w_gatling', name: '電動ガトリング', t: 'gat', r: [9, 20], cd: 2.1, dmg: 3.4, c: 0xffd060, sp: 4.6 },
  obaa: {
    w: 'w_missile',
    name: '肩のせ 多弾頭ミサイル',
    t: 'mis',
    r: [12, 26],
    cd: 3.4,
    dmg: 13,
    c: 0xffb060,
    sp: 4.4
  },
  ossan: { w: 'w_hammer', name: 'ロケットハンマー', t: 'slam', r: [2, 3.2], cd: 1.9, dmg: 44, c: 0xff9040, sp: 7.2 },
  obasan: { w: 'w_grenade', name: '連発グレネード', t: 'gren', r: [8, 18], cd: 1.9, dmg: 17, c: 0x90ff90, sp: 5.2 },
  gasu: { w: 'w_plasma', name: 'プラズマ給油銃', t: 'plasma', r: [7, 17], cd: 1.5, dmg: 24, c: 0xff70ff, sp: 6.2 },
  cook: {
    w: 'w_saber',
    name: 'ビーム包丁 二刀流',
    t: 'twin',
    r: [1.5, 2.2],
    cd: 0.7,
    dmg: 17,
    c: 0xff5060,
    sp: 8.8,
    two: 1
  },
  shobo: { w: 'w_water', name: '超高圧 放水砲', t: 'water', r: [6, 13], cd: 0.1, dmg: 2.6, c: 0xa0e0ff, sp: 5.6 },
  neesan: { w: 'megaphone', name: '自律ドローン 五機', t: 'drone', r: [10, 20], cd: 2.4, dmg: 7, c: 0x80ffe0, sp: 5.4 },
  girl: { w: 'w_rail', name: '手づくり レールガン', t: 'rail', r: [13, 26], cd: 2.8, dmg: 62, c: 0x90e0ff, sp: 5.8 }
};
for (const g of Object.values(GEAR)) {
  if (!(g.w in TOOL)) TOOL[g.w] = g.r[1] < 4 ? 1.2 : 0;
}
void SIZE;
let drones = [],
  scene;
const ids = Object.keys(GEAR);
const GUN = { ru: -1.45, rf: -0.15, ri: 0.1, ro: -0.02, lu: -1.15, lf: -0.7, li: 0.55, ty: 0.28, hy: -0.18 },
  BACK = { ru: -2.7, rf: -0.4, lu: -2.5, lf: -0.5, li: 0.5, tx: -0.22 };
const SL = [
  k => ({
    ru: -2.7 + k * 2.1,
    rf: -0.5,
    ro: 0.7 - k * 1.3,
    lu: -0.9,
    lf: -0.8,
    ty: 0.8 - k * 1.7,
    tx: 0.15 + k * 0.2,
    lt: -0.7,
    ls: 0.6,
    rt: 0.5,
    rs: 0.2
  }),
  k => ({
    ru: -1.2,
    rf: -0.3,
    ro: -0.7 + k * 1.9,
    lu: -0.8,
    lf: -0.7,
    ty: -1 + k * 2,
    tx: 0.2,
    lt: 0.4,
    ls: 0.3,
    rt: -0.7,
    rs: 0.7
  }),
  k => ({
    ru: -3 + k * 2.3,
    lu: -2.8 + k * 2.1,
    rf: -0.3,
    lf: -0.4,
    tx: -0.3 + k * 0.9,
    lt: -0.8,
    ls: 1,
    rt: 0.5,
    rs: 0.4
  })
];
export function joinSquad(s, spots) {
  // spots: [[x,z],…]
  scene = s;
  W.squad.length = 0;
  ids.forEach((id, i) => {
    const n = who[id],
      G = GEAR[id];
    Object.assign(n, {
      hp: 100,
      down: 0,
      evade: 0,
      lift: 0,
      roll: 0,
      spin: 0,
      gcd: rr(0.2, 1.6),
      act: null,
      arms: null,
      aimGun: G.r[1] > 4,
      aimY: 0,
      tk: rr(0, 1),
      dirS: i % 2 ? 1 : -1,
      jy: 0,
      jv: 0,
      kx: 0,
      kz: 0,
      kills: 0,
      combo: 0,
      path: [],
      then: null,
      seat: null,
      fly: false,
      gone: false
    });
    n.hold(G.w);
    if (G.two && !n.off) {
      n.off = model(G.w);
      n.off.rotation.x = TOOL[G.w];
      n.rig.handL.add(n.off);
    }
    if (n.off) n.off.visible = true;
    if (spots) {
      const [x, z] = spots[i % spots.length];
      n.pos.set(x, surfaceAt(x, z, 90).y, z);
    }
    n.ctrl = think;
    W.squad.push(n);
  });
  for (let i = drones.length; i < 5; i++) {
    const g = model('w_drone', s);
    g.scale.setScalar(1.5);
    g.traverse(o => {
      o.castShadow = false;
    });
    drones.push({ g, p: V(0, 0, 0), a: i * 1.257, cd: rr(0, 1), f: null });
  }
  drones.forEach(d => {
    d.g.visible = true;
    d.p.copy(who.neesan.pos).setY(who.neesan.pos.y + 3);
  });
}
export function freeze(on) {
  for (const n of W.squad) {
    n.ctrl = on ? null : think;
    if (on) {
      n.act = null;
      n.arms = null;
      n.roll = n.spin = n.lift = 0;
      n.v = 0;
      n.aimY = 0;
    }
  }
}
export function leaveSquad() {
  for (const n of W.squad) {
    Object.assign(n, {
      ctrl: null,
      act: null,
      arms: null,
      aimGun: false,
      aimY: 0,
      roll: 0,
      spin: 0,
      lift: 0,
      down: 0,
      evade: 0,
      v: 0,
      pose: 'idle'
    });
    n.hold(null);
    if (n.off) n.off.visible = false;
  }
  W.squad.length = 0;
  drones.forEach(d => {
    d.g.visible = false;
  });
}
export function hitNpc(n, dmg, dx, dz) {
  if (n.down > 0 || n.evade > 0) return;
  n.hp -= dmg * (n.id === 'shobo' ? 0.6 : 1);
  n.kx = dx * 9;
  n.kz = dz * 9;
  n.hurtT = 0.3;
  spark(n.pos.x, n.pos.y + 1, n.pos.z, dx * 4, 3, dz * 4, 0xffe0a0, 0.4, 0.2);
  sfx('hit', 0.5);
  if (n.hp <= 0) {
    n.down = 9;
    n.hp = 0;
    n.jv = 6;
    n.kx = dx * 11;
    n.kz = dz * 11;
    n.downs = (n.downs || 0) + 1;
    W.onDown?.(n);
    say(n, pick(['……ふう。ひと休み。', 'おお、やるなあ。', 'ちょっと 横になる。', 'いたた。腰に きた。']), 2);
  } else if (Math.random() < 0.3)
    say(n, pick(['おっと。', 'ぬるいぬるい。', '……それだけか？', 'かすり傷だ。', '服が やぶけた。']), 1.3);
}
const revive = n => {
  n.down = 0;
  n.hp = 100;
  n.evade = 0.8;
  say(n, pick(['さて、と。つづき。', 'よし、なおった。', 'まだ いけるぞ。']), 1.5);
  for (let i = 0; i < 16; i++)
    spark(
      n.pos.x + rr(-0.5, 0.5),
      n.pos.y + rr(0, 1),
      n.pos.z + rr(-0.5, 0.5),
      0,
      rr(1, 3),
      0,
      0x90ffb0,
      0.8,
      0.14,
      -1
    );
  sfx('heal');
};
export const showDrones = v =>
  drones.forEach(d => {
    d.g.visible = v;
  });
export const hand = (n, f = 0.6) =>
  V(n.pos.x + Math.sin(n.face) * f, n.pos.y + (n.lift || 0) + (1.15 * n.rig.top) / 1.5, n.pos.z + Math.cos(n.face) * f);
function think(n, dt, now) {
  const G = GEAR[n.id],
    p = n.pos;
  n.jv -= 20 * dt;
  n.jy = Math.max(0, n.jy + n.jv * dt);
  if (n.jy === 0) n.jv = Math.max(0, n.jv);
  n.kx *= Math.exp(-dt * 5);
  n.kz *= Math.exp(-dt * 5);
  n.evade = Math.max(0, n.evade - dt);
  n.hurtT = Math.max(0, (n.hurtT || 0) - dt);
  n.roll = 0;
  n.spin = 0;
  let mx = n.kx,
    mz = n.kz,
    v = 0;
  n.aimY = 0;
  if (n.down > 0) {
    n.down -= dt;
    if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.8 && player.fight) n.down -= dt * 6;
    const k = Math.min(1, (9 - n.down) / 0.5);
    n.roll = -1.5 * ease(clamp(k));
    n.lift = n.jy - 0.55 * clamp(k);
    n.act = () => ({ ru: -0.5, lu: -0.4, lt: -0.2, rt: 0, tx: 0, hx: 0.1 });
    n.aimGun = false;
    if (n.down <= 0) {
      n.roll = 0;
      n.lift = 0;
      n.act = null;
      n.aimGun = G.r[1] > 4;
      revive(n);
    }
    done(n, mx, mz, 0, dt);
    return;
  }
  n.gcd -= dt;
  n.tk -= dt;
  let f = n.foe;
  if (!f || f.st === 'dead' || n.tk < 0) {
    n.tk = rr(0.8, 1.8);
    f = n.foe = pickFoe(n);
    if (Math.random() < 0.4) n.dirS *= -1;
  }
  // よける：円や衝撃波が 来たら、ころがる・とぶ
  if (!(n.evade > 0) && !n.mv && !(n.rest > 0)) {
    const m = dangerAt(p.x, p.z);
    if (m && !n.seen) {
      n.seen = true;
      if (Math.random() < (m.R ? 0.9 : 0.78)) {
        if (m.R) {
          n.jv = 7.5;
          n.jy = 0.01;
        } else {
          const a = Math.atan2(p.x - m.x, p.z - m.z) + rr(-0.5, 0.5);
          n.evade = 0.46;
          n.ea = a;
          puff(p.x, p.y + 0.2, p.z, 0.7, 0.5, 0xa89878);
          if (Math.random() < 0.25) say(n, pick(['おっと。', 'はい、よけた。', '見えとる。']), 1);
        }
      }
    } else if (!m) n.seen = false;
  }
  if (n.rest > 0) n.rest -= dt;
  if (n.evade > 0.0 && n.ea !== undefined) {
    const k = 1 - n.evade / 0.46;
    mx = Math.sin(n.ea) * 9.5 * (1 - k * 0.5);
    mz = Math.cos(n.ea) * 9.5 * (1 - k * 0.5);
    n.face = n.ea;
    n.act = () => ({
      tx: 1,
      lt: -1.9,
      rt: -1.9,
      ls: 2,
      rs: 2,
      lu: -1.2,
      ru: -1.2,
      lf: -1.7,
      rf: -1.7,
      hx: 0.5,
      y: -0.16
    });
    n.roll = ease(Math.min(1, k * 1.1)) * 6.283;
    n.lift = n.jy;
    if (n.evade <= dt) {
      n.act = null;
      n.ea = undefined;
    }
    done(n, mx, mz, 0, dt);
    return;
  }
  const tx = f ? f.x : arena.x + Math.sin(arena.a) * 40,
    tz = f ? f.z : arena.z + Math.cos(arena.a) * 40,
    dx = tx - p.x,
    dz = tz - p.z,
    d = Math.hypot(dx, dz) || 1,
    to = Math.atan2(dx, dz),
    rad = f ? f.r : 0,
    lo = G.r[0] + rad,
    hi = G.r[1] + rad;
  if (n.mv) {
    const q = n.mv;
    q.t += dt;
    const k = Math.min(1, q.t / q.T);
    [mx, mz] = q.f(k, dt, n) || [0, 0];
    if (k >= 1) {
      n.mv = null;
      n.act = null;
      n.arms = null;
      n.gcd = Math.max(n.gcd, q.cd ?? 0);
      q.end?.();
    }
    n.lift = Math.max(n.jy, n.lift2 || 0);
    if (!n.mv) n.lift2 = 0;
    done(n, mx + n.kx, mz + n.kz, q.v || 0, dt);
    return;
  }
  // 間合いを とって動く
  let gx = 0,
    gz = 0;
  if (d > hi) {
    gx = Math.sin(to);
    gz = Math.cos(to);
    v = G.sp * (d > hi + 8 ? 1.3 : 1);
  } else if (d < lo) {
    gx = -Math.sin(to);
    gz = -Math.cos(to);
    v = G.sp * 0.8;
  } else if (hi > 4) {
    const a = to + (Math.PI / 2) * n.dirS;
    gx = Math.sin(a);
    gz = Math.cos(a);
    v = G.sp * 0.5;
  }
  const ox = p.x - arena.x,
    oz = p.z - arena.z,
    D = Math.hypot(ox, oz);
  if (D > 26) {
    gx -= (ox / D) * 1.2;
    gz -= (oz / D) * 1.2;
  }
  for (const o of W.squad)
    if (o !== n) {
      const q = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
      if (q < 2.4 && q > 0.01) {
        gx += ((p.x - o.pos.x) / q) * 0.7;
        gz += ((p.z - o.pos.z) / q) * 0.7;
      }
    }
  const l = Math.hypot(gx, gz) || 1;
  mx += (gx / l) * v;
  mz += (gz / l) * v;
  n.lift = n.jy;
  const want = hi > 4 || d < hi + 3 ? to : Math.atan2(gx, gz);
  n.face += clamp(wrap(want - n.face), -11 * dt, 11 * dt);
  n.aimGun = hi - rad > 4;
  n.arms = n.aimGun
    ? () => GUN
    : n.off
      ? () => ({ ru: -1, rf: -1.1, lu: -1, lf: -1.1, ro: 0.3, lo: 0.3 })
      : () => ({ ru: -0.9, rf: -1.1, ro: 0.35, lu: -0.7, lf: -1, li: 0.5 });
  if (n.aimGun) n.aimY = clamp(-Math.atan2((f ? f.mid().y : p.y + 6) - p.y - 1.2, d), -1.2, 0.3);
  n.act = v < 0.3 || !n.aimGun ? null : n.act;
  if (f && n.gcd <= 0 && n.hurtT <= 0 && f.st !== 'in') {
    const reach = hi + (G.r[1] < 4 ? 3.2 : 5);
    if (d < reach) MOVE[G.t](n, G, f, d, to);
  } else if (!f && n.gcd <= 0 && W.boss && hi > 4) {
    n.gcd = G.cd * 1.3;
    bossShot(n, G);
  }
  done(n, mx, mz, v, dt);
}
function bossShot(n, G) {
  const aim = () => W.boss(),
    h = hand(n),
    st = {
      gat: 'tracer',
      mis: 'missile',
      gren: 'nade',
      plasma: 'plasma',
      water: 'water',
      drone: 'laser',
      rail: 'rail'
    }[G.t];
  shoot(st, h, aim, 0, { big: 1.4, done: () => W.bossHit(G.t === 'water' ? 0.6 : G.dmg * 0.45, n) });
  if (G.t === 'rail') sfx('rail');
  n.face = Math.atan2(aim().x - n.pos.x, aim().z - n.pos.z);
}
function pickFoe(n) {
  const near = GEAR[n.id].r[1] < 4;
  let b = null,
    s = 1e9;
  for (const f of W.foes) {
    if (f.st === 'dead') continue;
    const busy = W.squad.filter(o => o !== n && o.foe === f).length,
      q =
        f.dist(n.pos) +
        busy * 5 +
        (near && f.T.air ? 9 : 0) +
        Math.hypot(f.x - arena.x, f.z - arena.z) * 0.15 -
        (f.tgt?.hero && player.stun > 0 ? 8 : 0);
    if (q < s) {
      s = q;
      b = f;
    }
  }
  return b;
}
function done(n, mx, mz, v, dt) {
  const p = n.pos;
  p.x += mx * dt;
  p.z += mz * dt;
  resolve(p, 0.28);
  const s = surfaceAt(p.x, p.z, p.y + 0.4),
    y = Math.max(s.y, gy(p.x, p.z));
  p.y += (y - p.y) * (1 - Math.exp(-dt * 14));
  n.v += (v - n.v) * (1 - Math.exp(-dt * 10));
}
const face = (n, f) => {
    n.face = Math.atan2(f.x - n.pos.x, f.z - n.pos.z);
  },
  cut = (n, f, dmg, o = {}) => {
    if (f.st === 'dead') return;
    f.hurt(dmg, { x: n.pos.x, z: n.pos.z, by: n, push: o.push ?? 5, up: o.up });
  };
// 武器ごとの わざ。mv={t,T,f(k,dt)→[vx,vz]}
const MOVE = {
  blade(n, G, f, d, to) {
    // 居合：一瞬で ふところへ。三段目は 切りぬけ
    const c = n.combo++ % 3;
    face(n, f);
    let hit = false;
    const sp = clamp((d - f.r - 1) / 0.16, 0, 26),
      thru = c === 2;
    n.mv = {
      t: 0,
      T: thru ? 0.42 : 0.32,
      cd: thru ? 0.9 : 0.12,
      f: k => {
        n.act = () => SL[c](ease(clamp((k - 0.15) / 0.4)));
        if (!thru) face(n, f);
        if (k > 0.3 && !hit) {
          hit = true;
          cut(n, f, G.dmg * (thru ? 2 : 1), { push: thru ? 9 : 4, up: thru ? 7 : 0 });
          arc(n.pos.x, n.pos.y + 1, n.pos.z, n.face, 2 + f.r * 0.5, G.c, c === 1 ? -0.3 : 0.4);
          sfx('slash');
          if (thru)
            for (let i = 0; i < 10; i++) spark(f.x, f.y + 1, f.z, rr(-6, 6), rr(0, 6), rr(-6, 6), G.c, 0.5, 0.15);
        }
        const v = k < 0.45 ? sp * (thru ? 1.5 : 0.8) : 0;
        return [Math.sin(n.face) * v, Math.cos(n.face) * v];
      }
    };
  },
  twin(n, G, f, d) {
    face(n, f);
    const c = n.combo++ % 4,
      sp = clamp((d - f.r - 0.9) / 0.14, 0, 24);
    let h = 0;
    if (c === 3) {
      n.mv = {
        t: 0,
        T: 0.62,
        cd: 0.7,
        f: k => {
          n.spin = k * 18.8;
          n.lift2 = Math.sin(k * Math.PI) * 1.3;
          n.act = () => ({
            ru: -1.5,
            lu: -1.5,
            ro: 1.1,
            lo: 1.1,
            rf: -0.1,
            lf: -0.1,
            lt: -0.5,
            ls: 0.9,
            rt: 0.2,
            rs: 0.7
          });
          if (k > (h + 1) * 0.22 && h < 4) {
            h++;
            for (const q of W.foes)
              if (q.st !== 'dead' && q.dist(n.pos) < 2.7 + q.r)
                cut(n, q, G.dmg * 0.8, { push: 3, up: h === 4 ? 7 : 0 });
            arc(n.pos.x, n.pos.y + 1 + n.lift2, n.pos.z, n.face + h * 1.6, 2.4, h % 2 ? G.c : 0x60a0ff);
            sfx('slash');
          }
          return [Math.sin(n.face) * 6, Math.cos(n.face) * 6];
        }
      };
      return;
    }
    n.mv = {
      t: 0,
      T: 0.3,
      cd: 0.05,
      f: k => {
        face(n, f);
        const q = ease(clamp((k - 0.1) / 0.5));
        n.act = () =>
          c % 2
            ? {
                lu: -2.6 + q * 2,
                lo: 0.8 - q * 1.5,
                lf: -0.3,
                ru: -0.7,
                rf: -0.9,
                ty: -0.8 + q * 1.5,
                tx: 0.2,
                lt: -0.6,
                ls: 0.5,
                rt: 0.4
              }
            : SL[0](q);
        if (k > 0.35 && !h) {
          h = 1;
          cut(n, f, G.dmg);
          arc(n.pos.x, n.pos.y + 1.1, n.pos.z, n.face, 1.9, c % 2 ? 0x60a0ff : G.c, c % 2 ? -0.5 : 0.5);
          sfx('slash');
        }
        const v = k < 0.4 ? sp : 0;
        return [Math.sin(n.face) * v, Math.cos(n.face) * v];
      }
    };
  },
  slam(n, G, f, d) {
    face(n, f);
    let hit = false;
    const x = f.x - Math.sin(n.face) * (f.r + 0.9),
      z = f.z - Math.cos(n.face) * (f.r + 0.9),
      vx = (x - n.pos.x) / 0.5,
      vz = (z - n.pos.z) / 0.5;
    sfx('launch');
    n.mv = {
      t: 0,
      T: 0.85,
      cd: 1.5,
      f: k => {
        const a = clamp(k / 0.59);
        n.lift2 = Math.sin(a * Math.PI) * (2.6 + f.T.tall * 0.25);
        n.act = () => (a < 0.8 ? BACK : SL[2](ease(clamp((k - 0.47) / 0.12))));
        if (a < 1) {
          const q = hand(n, -0.4);
          spark(
            q.x,
            q.y + 0.9,
            q.z,
            rr(-1, 1) - Math.sin(n.face) * 5,
            rr(1, 4),
            rr(-1, 1) - Math.cos(n.face) * 5,
            0xffa040,
            0.3,
            0.34,
            0
          );
        }
        if (k > 0.59 && !hit) {
          hit = true;
          const s = Math.sin(n.face),
            c = Math.cos(n.face),
            X = n.pos.x + s * 1.5,
            Z = n.pos.z + c * 1.5;
          explode(X, n.pos.y + 0.3, Z, 3.4, G.dmg, { up: 8, by: n, c: G.c });
          sfx('bighit');
          shakeAt(0.3, X, Z);
        }
        return a < 1 ? [vx, vz] : [0, 0];
      }
    };
  },
  gat(n, G, f) {
    n.gcd = G.cd + 1.2;
    let s = 0;
    n.mv = {
      t: 0,
      T: 1.25,
      cd: G.cd,
      v: 0,
      f: (k, dt) => {
        if (f.st === 'dead') f = n.foe = pickFoe(n) || f;
        face(n, f);
        n.aimGun = true;
        n.aimY = -Math.atan2(f.mid().y - n.pos.y - 1, f.dist(n.pos));
        n.act = () => ({
          ...GUN,
          tx: -0.05 + Math.sin(n.mv ? n.mv.t * 70 : 0) * 0.03,
          ru: -1.1,
          rf: -0.5,
          lt: -0.35,
          ls: 0.4,
          rt: 0.35,
          rs: 0.3
        });
        if (n.mv.t > s * 0.055) {
          s++;
          if (s % 4 === 1) sfx('gatling');
          const h = hand(n, 0.9);
          shoot('tracer', h, () => f.mid().add(V(rr(-0.4, 0.4), rr(-0.4, 0.4), rr(-0.4, 0.4))), 0, {
            done: () => {
              if (f.st !== 'dead') f.hurt(G.dmg, { x: n.pos.x, z: n.pos.z, by: n, push: 0.9 });
            }
          });
          spark(h.x + Math.sin(n.face) * 0.5, h.y, h.z + Math.cos(n.face) * 0.5, 0, 0, 0, 0xfff0a0, 0.05, 0.5, 0);
          spark(h.x, h.y, h.z, Math.cos(n.face) * 3, 3, -Math.sin(n.face) * 3, 0xe0b050, 0.6, 0.06);
        }
        return [-Math.sin(n.face) * 0.4, -Math.cos(n.face) * 0.4];
      }
    };
  },
  mis(n, G, f) {
    const L = W.foes
      .filter(q => q.st !== 'dead')
      .sort((a, b) => a.dist(n.pos) - b.dist(n.pos))
      .slice(0, 6);
    let s = 0;
    n.mv = {
      t: 0,
      T: 0.9,
      cd: G.cd,
      f: k => {
        face(n, f);
        n.act = () => ({ ...GUN, tx: -0.12, lt: -0.5, rt: 0.45, ls: 0.7, rs: 0.5 });
        n.aimGun = true;
        n.aimY = -0.5;
        if (n.mv.t > 0.15 + s * 0.1 && s < 6) {
          const q = L[s % L.length];
          s++;
          sfx('launch');
          const h = hand(n, 0.2);
          h.y += 0.5;
          for (let i = 0; i < 4; i++)
            puff(h.x - Math.sin(n.face) * 0.6, h.y, h.z - Math.cos(n.face) * 0.6, 0.6, 0.7, 0xd8d4cc);
          if (q) shoot('missile', h, q, G.dmg, { by: n, up: 3 });
        }
        return [0, 0];
      }
    };
    if (Math.random() < 0.4) say(n, pick(['朝どりだよ。', 'はい、おまけ。', 'よく とぶねえ。']), 1.2);
  },
  gren(n, G, f) {
    let s = 0;
    n.mv = {
      t: 0,
      T: 0.62,
      cd: G.cd,
      f: () => {
        face(n, f);
        n.aimGun = true;
        n.aimY = -0.3;
        n.act = () => ({ ...GUN, tx: s ? -0.08 : 0, lt: -0.4, rt: 0.35, ls: 0.5, rs: 0.3 });
        if (n.mv.t > 0.1 + s * 0.16 && s < 3) {
          s++;
          sfx('mortar');
          shoot('nade', hand(n, 0.8), f, G.dmg, { by: n, up: 6 });
        }
        return [0, 0];
      }
    };
  },
  plasma(n, G, f) {
    let d = false;
    n.mv = {
      t: 0,
      T: 0.75,
      cd: G.cd * 0.6,
      f: k => {
        face(n, f);
        n.aimGun = true;
        n.aimY = clamp(-Math.atan2(f.mid().y - n.pos.y - 1, f.dist(n.pos)), -1, 0.2);
        n.act = () => GUN;
        const h = hand(n, 0.95);
        if (k < 0.6)
          spark(h.x + rr(-0.5, 0.5), h.y + rr(-0.5, 0.5), h.z + rr(-0.5, 0.5), 0, 0, 0, G.c, 0.12, 0.2 + k * 0.3, 0);
        else if (!d) {
          d = true;
          sfx('zap');
          shoot('plasma', h, f, G.dmg, { by: n, big: 1.3, up: 4 });
        }
        return [0, 0];
      }
    };
  },
  water(n, G, f) {
    let s = 0;
    n.mv = {
      t: 0,
      T: 1.5,
      cd: 0.7,
      f: () => {
        if (f.st === 'dead') f = n.foe = pickFoe(n) || f;
        face(n, f);
        n.aimGun = true;
        n.aimY = clamp(-Math.atan2(f.mid().y - n.pos.y - 1, f.dist(n.pos)), -1, 0.2);
        n.act = () => ({ ...GUN, tx: 0.12, lt: -0.5, ls: 0.6, rt: 0.5, rs: 0.2 });
        if (n.mv.t > s * 0.09) {
          s++;
          if (s % 7 === 1) sfx('splash');
          shoot('water', hand(n, 0.8), f, G.dmg, { by: n });
          f.fx += Math.sin(n.face) * (f.T.heavy ? 0.5 : 1.6);
          f.fz += Math.cos(n.face) * (f.T.heavy ? 0.5 : 1.6);
        }
        return [0, 0];
      }
    };
  },
  drone(n, G, f) {
    n.gcd = G.cd;
    n.mv = {
      t: 0,
      T: 0.5,
      cd: G.cd,
      f: () => {
        face(n, f);
        n.act = () => ({ ru: -2.2, rf: -1.3, lu: -1.6, lf: -0.1, lo: 0.2 });
        n.aimGun = false;
        return [0, 0];
      }
    };
    for (const d of drones) {
      d.f = pickFoe(n);
      d.n = 5;
    }
    if (Math.random() < 0.4)
      say(n, pick(['番号札 1番のかた、どうぞ。', 'ドローン、配備。', '窓口は あちらです。']), 1.2);
  },
  rail(n, G, f) {
    let d = false;
    sfx('charge');
    n.mv = {
      t: 0,
      T: 1,
      cd: G.cd,
      f: k => {
        if (k < 0.72 && f.st === 'dead') f = n.foe = pickFoe(n) || f;
        face(n, f);
        n.aimGun = true;
        n.aimY = clamp(-Math.atan2(f.mid().y - n.pos.y - 0.9, f.dist(n.pos)), -1, 0.2);
        n.act = () => ({ ...GUN, lt: -0.6, ls: 0.8, rt: 0.5, rs: 0.3, tx: d ? -0.3 : 0.05 });
        const h = hand(n, 0.9);
        if (k < 0.72) {
          if (Math.random() < 0.5) volt(h);
        } else if (!d) {
          d = true;
          sfx('rail');
          n.kx = -Math.sin(n.face) * 6;
          n.kz = -Math.cos(n.face) * 6;
          const e = f.mid(),
            dir = e.clone().sub(h).normalize(),
            end = e.clone().addScaledVector(dir, 14);
          shoot('rail', h, () => end, 0, { big: 1.2 });
          for (const q of W.foes) {
            if (q.st === 'dead') continue;
            const m = q.mid(),
              a = m.clone().sub(h),
              L = a.dot(dir);
            if (L > 0 && a.addScaledVector(dir, -L).length() < q.r + 0.7)
              q.hurt(G.dmg, { x: n.pos.x, z: n.pos.z, by: n, up: 7, push: 9 });
          }
          shakeAt(0.16, n.pos.x, n.pos.z);
        }
        return [0, 0];
      }
    };
  }
};
const volt = h =>
  spark(
    h.x + rr(-0.3, 0.3),
    h.y + rr(-0.3, 0.3),
    h.z + rr(-0.3, 0.3),
    rr(-3, 3),
    rr(-3, 3),
    rr(-3, 3),
    0x90e0ff,
    0.15,
    0.12,
    0
  );
export function updateSquad(dt, now, fight) {
  const c = who.neesan;
  if (W.squad.length)
    for (const d of drones) {
      d.a += dt * 1.6;
      let tx = c.pos.x + Math.sin(d.a) * 1.6,
        ty = c.pos.y + 2.6 + Math.sin(now * 2 + d.a) * 0.2,
        tz = c.pos.z + Math.cos(d.a) * 1.6,
        f = d.f;
      if (fight && f && f.st !== 'dead' && d.n > 0) {
        const m = f.mid();
        tx = m.x + Math.sin(d.a * 1.4) * 4.5;
        ty = m.y + 2.2;
        tz = m.z + Math.cos(d.a * 1.4) * 4.5;
        d.cd -= dt;
        if (d.cd < 0) {
          d.cd = rr(0.3, 0.5);
          d.n--;
          shoot('laser', d.p.clone(), f, GEAR.neesan.dmg, { by: c });
          if (Math.random() < 0.4) sfx('zap');
        }
      } else if (d.n <= 0) d.f = null;
      else if (fight && f) d.f = pickFoe(c);
      const k = 1 - Math.exp(-dt * 4);
      d.p.x += (tx - d.p.x) * k;
      d.p.y += (ty - d.p.y) * k;
      d.p.z += (tz - d.p.z) * k;
      d.g.position.copy(d.p);
      d.g.rotation.set(Math.sin(now * 3 + d.a) * 0.1, d.a + 1.57, Math.cos(now * 2.6 + d.a) * 0.1);
    }
}
void line;
void boomFx;
void wave;
void THREE;
void scene;
