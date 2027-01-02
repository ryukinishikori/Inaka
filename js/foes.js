// 襲来する者たち。群れ（1体ずつは軽い）と、山のような親玉
import * as THREE from './three.js';
import { GEO, MAT, model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt } from './terrain.js';
import { roofAt } from './physics.js';
import * as FX from './fx.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3,
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t);
const M = new THREE.Matrix4(),
  M2 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  Q2 = new THREE.Quaternion(),
  E = new THREE.Euler(),
  P = new V3(),
  S = new V3(),
  UP = new V3(0, 1, 0);
const mat = (x, y, z, rx, ry, rz, s, out = M) =>
  out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.setScalar(s));
// 戦場：まん中 (x,z) と、敵の来る向き a（0=南）。u=横、v=奥ゆき（58 が まん中）。root を回しておくので、ここでは u,v のまま組み立てる
export const arena = {
  on: false,
  x: 0,
  z: 0,
  a: 0,
  c: 1,
  s: 0,
  set(x, z, a) {
    this.x = x;
    this.z = z;
    this.a = a;
    this.c = Math.cos(a);
    this.s = Math.sin(a);
  }
};
export const toW = (u, v) => {
    const w = v - 58;
    return [arena.x + u * arena.c + w * arena.s, arena.z - u * arena.s + w * arena.c];
  },
  toL = (x, z) => {
    x -= arena.x;
    z -= arena.z;
    return [x * arena.c - z * arena.s, x * arena.s + z * arena.c + 58];
  };
const ground = (u, v) => {
    const [x, z] = toW(u, v);
    return [u, heightAt(x, z), v];
  },
  // 大群の 1体の 足もと。屋根に のぼって いるときは その 高さ
  foot = q => (q.gy === undefined ? ground(q.u, q.v) : [q.u, q.gy, q.v]),
  wv = p => {
    const [x, z] = toW(p.x, p.z);
    p.x = x;
    p.z = z;
    return p;
  };
const spark = (x, y, z, vx, vy, vz, ...r) => {
    const [a, b] = toW(x, z);
    FX.spark(a, y, b, vx * arena.c + vz * arena.s, vy, -vx * arena.s + vz * arena.c, ...r);
  },
  puff = (x, y, z, ...r) => {
    const [a, b] = toW(x, z);
    FX.puff(a, y, b, ...r);
  },
  splash = (x, z, ...r) => {
    const [a, b] = toW(x, z);
    FX.splash(a, b, ...r);
  };
export const lp = () => {
  const [x, z] = toL(B_.pl.x, B_.pl.z);
  return { x, y: B_.pl.y, z };
};
export const B_ = { pl: { x: 0, y: 0, z: 0 } };

/* ---------- まとめて描く ---------- */
export class Batch {
  // 同じ形をたくさん。names は部品
  constructor(root, name, n, shadow = false) {
    this.ms = GEO[name].map(({ geo, mat }) => {
      const m = new THREE.InstancedMesh(geo, MAT[mat] || mat, n);
      m.frustumCulled = false;
      m.castShadow = shadow;
      m.receiveShadow = false;
      root.add(m);
      return m;
    });
    this.n = n;
    this.c = 0;
  }
  begin() {
    this.c = 0;
  }
  add(m, c) {
    if (this.c < this.n) {
      for (const q of this.ms) {
        q.setMatrixAt(this.c, m);
        if (c) q.setColorAt(this.c, c);
      }
      this.c++;
    }
  }
  end() {
    for (const q of this.ms) {
      q.count = this.c;
      q.instanceMatrix.needsUpdate = true;
      if (q.instanceColor) q.instanceColor.needsUpdate = true;
    }
  }
  free() {
    for (const q of this.ms) {
      q.parent?.remove(q);
      q.dispose();
    }
  }
}
// 骨つきの人形を、止まったポーズの軽い形にする（遠くの大群用）
const lows = {};
export function lowpoly(name, pose, phase, cell) {
  const key = name + phase;
  if (GEO[key]) return key;
  const r = new Rig(name);
  r.phase = phase;
  pose(r);
  r.apply();
  r.root.updateMatrixWorld(true);
  const m = r.mesh;
  m.skeleton.update();
  const g = m.geometry,
    n = g.attributes.position.count,
    pos = [],
    uv = [],
    id = new Int32Array(n),
    map = new Map(),
    v = new V3(),
    cnt = [];
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(g.attributes.position, i);
    m.applyBoneTransform(i, v);
    v.applyMatrix4(m.matrixWorld);
    const c = v.y > r.top - 0.25 ? cell * 0.6 : cell,
      k = Math.round(v.x / c) + ',' + Math.round(v.y / c) + ',' + Math.round(v.z / c) + (c === cell ? '' : 'h');
    let q = map.get(k);
    if (q === undefined) {
      map.set(k, (q = cnt.length));
      pos.push(0, 0, 0);
      cnt.push(0);
      uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
    }
    id[i] = q;
    pos[q * 3] += v.x;
    pos[q * 3 + 1] += v.y;
    pos[q * 3 + 2] += v.z;
    cnt[q]++;
  }
  const ix = [],
    I = g.index.array;
  for (let i = 0; i < I.length; i += 3) {
    const a = id[I[i]],
      b = id[I[i + 1]],
      c = id[I[i + 2]];
    if (a !== b && b !== c && c !== a) ix.push(a, b, c);
  }
  cnt.forEach((c, i) => {
    pos[i * 3] /= c;
    pos[i * 3 + 1] /= c;
    pos[i * 3 + 2] /= c;
  });
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  o.setIndex(ix);
  o.computeVertexNormals();
  GEO[key] = [{ geo: o, mat: 'p_' + name }];
  return key;
}

/* ---------- 群れ ---------- */
// unit: {u,v,h(高さ),s(大きさ),sp(速さ),st:'come'|'hit'|'gone', t}。at() で狙う場所を返す
// front.k: 0=くいとめている → 1=村へ なだれこむ。両わき（wing）の群れは、戦場の 横を通って 村の中まで 入ってくる
const FRONT = 104,
  BACK = 236;
export const front = { k: 0 };
class Mob {
  constructor(env, n) {
    this.env = env;
    this.root = env.root;
    this.U = [];
    this.B = [];
    this.n = n;
    this.Q = [];
  }
  batch(name, n, sh) {
    const b = new Batch(this.root, name, n, sh);
    this.B.push(b);
    return b;
  }
  unit(o) {
    const q = {
      u: rr(-130, 130),
      v: rr(120, BACK),
      h: 0,
      s: 1,
      sp: 2,
      st: 'come',
      t: rr(0, 9),
      ph: rr(0, 6.28),
      dir: 1,
      ...o
    };
    q.wing = o.wing ?? Math.abs(q.u) > 52;
    q.deep = rr(70, 200);
    this.U.push(q);
    return q;
  }
  alive() {
    return this.U.filter(q => q.st === 'come' && !q.far);
  }
  at(q) {
    const [x, y, z] = foot(q);
    return wv(new V3(x, y + q.h + (q.tall || 1.5) * q.s * 0.6, z));
  }
  hit(q) {
    if (q.st !== 'come') return;
    q.st = 'hit';
    q.t = 0;
    const [x, y, z] = foot(q);
    this.onHit?.(q, new V3(x, y + q.h + (q.tall || 1.5) * q.s * 0.6, z));
  }
  knock(n) {
    this.Q.push(
      ...this.U.filter(q => q.st === 'come')
        .sort((a, b) => a.v - b.v)
        .slice(0, 26)
        .sort(() => Math.random() - 0.5)
        .slice(0, n)
        .map((q, i) => [q, 0.1 + i * 0.14])
    );
  } // だれかが 敵をたおすと、大群も くずれる
  pick(x, z, yaw) {
    let b = null,
      m = 1e9;
    for (const q of this.U) {
      if (q.st !== 'come') continue;
      const [X, Z] = toW(q.u, q.v),
        d = Math.hypot(X - x, Z - z),
        a = Math.abs(Math.atan2(Math.sin(Math.atan2(X - x, Z - z) - yaw), Math.cos(Math.atan2(X - x, Z - z) - yaw))),
        k = d + a * 60;
      if (d < 120 && a < 0.7 && k < m) {
        m = k;
        b = q;
      }
    }
    return b;
  }
  // 建物に めりこまないように：壁の まえで とまって よじのぼり、屋根の 上を 歩く
  climb(q, dt, u, v) {
    const [x, z] = toW(q.u, q.v),
      g = heightAt(x, z),
      y = Math.max(g, roofAt(x, z, Math.min(1, q.s * 0.3)) ?? g);
    if (q.gy === undefined) q.gy = y;
    if (y > q.gy + 0.7) {
      q.gy = Math.min(y, q.gy + dt * (9 + q.s));
      q.u = u;
      q.v = v;
    } else q.gy += (y - q.gy) * (1 - Math.exp(-dt * 6));
  }
  back(q) {
    q.gy = undefined;
    q.u = q.wing ? pick([-1, 1]) * rr(56, 130) : rr(-50, 50);
    q.v = BACK + rr(0, 20);
    q.st = 'come';
    q.t = rr(0, 9);
    q.dead = 0;
  }
  update(dt, now) {
    for (let i = this.Q.length - 1; i >= 0; i--) if ((this.Q[i][1] -= dt) < 0) this.hit(this.Q.splice(i, 1)[0][0]);
    for (const b of this.B) b.begin();
    for (const q of this.U) {
      q.t += dt;
      if (q.st === 'come') {
        const { u, v } = q;
        this.move(q, dt, now);
        if (!q.h && !q.fall) this.climb(q, dt, u, v);
        q.fade = Math.min(1, (q.fade ?? 1) + dt);
      } else if (q.st === 'hit' && q.t > (this.dur || 1.2)) {
        q.st = 'gone';
        q.t = 0;
        this.onGone?.(q);
      } else if (q.st === 'gone' && q.t > 1.5 && this.env.refill()) this.back(q);
      if (q.st !== 'gone') this.draw(q, dt, now);
    }
    for (const b of this.B) b.end();
  }
  lim(q) {
    const L = q.lim ?? FRONT;
    return q.wing ? L - front.k * q.deep : Math.max(q.rim ?? 96, L - front.k * 30);
  }
  move(q, dt) {
    const L = this.lim(q);
    q.go = q.v > L;
    if (q.go) {
      q.v = Math.max(L, q.v - q.sp * dt);
      if (!q.wing) q.u += ((-q.u * 0.5) / Math.max(20, q.v - 40)) * q.sp * dt;
      else if (q.v < 116 && Math.abs(q.u) < 58) q.u += Math.sign(q.u) * q.sp * dt;
      if (q.wing && q.v < 104 && Math.random() < dt * Math.min(1, q.s * (q.tall || 1.5) * 0.06)) {
        const [x, y, z] = foot(q),
          k = q.s * (q.tall || 1.5) * 0.16;
        for (let i = 0; i < 4; i++) puff(x + rr(-1, 1) * k, y + 0.4, z + rr(-1, 1) * k, k, 1.4, 0xa89878);
        if (k > 1.2) this.env.quake(0.06 * k, { x, z });
      }
    } else if (q.t > 5) {
      q.t = 0;
      this.env.strike(q);
    }
  }
  flee(dt) {
    for (const q of this.U) if (q.st === 'come') this.hit(q);
  }
  free() {
    this.B.forEach(b => b.free());
  }
}
// 巨人の種類：はしる小型・ふつう・のっぽ・力持ち・大型
const GTYPE = [
  { s: 2.3, sp: 9, w: 1, c: 0xffe8d8 },
  { s: 3.4, sp: 6.5, w: 1.12, c: 0xe8c8b0 },
  { s: 5, sp: 4.6, w: 0.84, c: 0xf0dcc8 },
  { s: 6.4, sp: 3.8, w: 1.42, c: 0xd8a890 },
  { s: 8.4, sp: 3.4, w: 1, c: 0xe0c0a8 },
  { s: 11.5, sp: 2.7, w: 1.18, c: 0xc89880 },
  { s: 9.6, sp: 5.4, w: 0.7, c: 0xf4e4d4 }
];
class Giants extends Mob {
  constructor(env) {
    super(env);
    this.dur = 2.4;
    const N = env.lite ? 3 : 5;
    for (let i = 0; i < N; i++) {
      const T = GTYPE[2 + (i % 5)],
        q = this.unit({
          T,
          s: T.s,
          sp: T.sp,
          tall: 1.8,
          u: [-66, 24, 70, -22, -94][i % 5] + rr(-6, 6),
          v: rr(124, 170),
          lim: 102 + T.s * 1.4,
          rim: 98 + T.s * 0.5
        });
      q.rig = new Rig('giant');
      q.rig.root.scale.set(T.s * T.w, T.s, T.s * T.w);
      q.rig.mesh.frustumCulled = false;
      const m = q.rig.mesh.material.clone();
      m.color.set(T.c).multiplyScalar(1.15);
      q.rig.mesh.material = m;
      q.step = 0;
      this.root.add(q.rig.root);
    }
    this.keys = [0.4, 2, 3.6, 5.2].map(p =>
      lowpoly(
        'giant',
        r => {
          for (let k = 0; k < 40; k++) r.walk(0.0001, 2.6, 1e9);
          r.walk(1, 2.4, 1e9);
        },
        p,
        0.11
      )
    );
    this.H = this.keys.map(k => this.batch(k, 29));
    for (let i = 0; i < 115; i++) {
      const z = Math.random() ** 1.5;
      this.unit({
        far: 1,
        tall: 1.8,
        k: i % 4,
        s: 2.6 + z * 12,
        sp: rr(3, 5) + z * 3,
        u: i % 5 < 3 ? pick([-1, 1]) * rr(56, 160) : rr(-50, 50),
        v: 130 + z * 120 + rr(0, 60),
        lim: 112 + z * 74 + rr(0, 34),
        rim: 108 + z * 60
      });
    }
  }
  onHit(q, p) {
    if (q.far && Math.random() < 0.6) {
      for (let i = 0; i < 3; i++) puff(p.x + rr(-1, 1) * q.s * 0.4, p.y, p.z, q.s * 0.4, 1.4, 0xe8d8d0);
      return;
    }
    this.env.quake(0.12 * Math.min(1.6, q.s / 5), p);
    sfx('giant', 3.4 / q.s ** 0.55);
    for (let i = 0; i < 10; i++)
      puff(p.x + rr(-1, 1) * q.s * 0.4, p.y + rr(-0.5, 0.8) * q.s, p.z, q.s * rr(0.3, 0.6), 1.8, 0xe8d8d0);
  }
  onGone(q) {
    if (q.rig) q.rig.root.visible = false;
    const [x, y, z] = foot(q);
    for (let i = 0; i < (q.far ? 4 : 14); i++)
      puff(
        x + rr(-1, 1) * q.s * 0.8,
        y + rr(0, 1) * q.s * 0.5,
        z + rr(0, 1.6) * q.s,
        q.s * rr(0.4, 0.8),
        2.4,
        0xf0e8e4
      );
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q);
    if (q.far) {
      const g = q.go ? 1 : 0.25,
        w = Math.sin(now * (q.go ? (9 * q.sp) / (q.s + 3) : 1) + q.ph) * g,
        k = q.st === 'hit' ? ease(clamp(q.t / 1.2)) : 0;
      mat(
        x,
        y - 0.3 + Math.abs(w) * 0.1 * q.s - clamp((q.t - 1.5) / 0.9) * k * q.s * 0.5,
        z,
        -k * 1.5,
        Math.PI + Math.atan2(q.u, 200) * (q.wing ? 0 : 0.6),
        w * 0.07,
        q.s
      );
      this.H[q.k].add(M);
      return;
    }
    const r = q.rig,
      o = r.root,
      old = r.phase,
      v = q.st === 'come' && q.go ? q.sp : 0;
    o.visible = true;
    o.position.set(x, y, z);
    if (q.st === 'hit') {
      const k = ease(clamp(q.t / 1.1));
      o.rotation.set(-k * 1.5, Math.PI + (q.yaw || 0), 0, 'YXZ');
      o.position.y -= clamp((q.t - 1.4) / 1) * q.s * 0.5;
      r.set(POSE.float(now), 6, dt);
      if (!q.dead && q.t > 1.05) {
        q.dead = 1;
        this.env.quake(0.3 * Math.min(1.5, q.s / 6), o.position);
        sfx('stomp', 0.9);
      }
    } else {
      o.rotation.set(0, Math.PI + (q.yaw = Math.atan2(-q.u * 0.4, -80) - Math.PI || 0) * 0, 0);
      r.walk(dt, v / q.s);
      if (v && Math.floor(old / Math.PI) !== Math.floor(r.phase / Math.PI)) {
        this.env.quake(0.028 * q.s, o.position);
        if (Math.random() < 0.6) sfx('stomp', clamp(q.s / 14, 0.1, 0.6));
        for (let i = 0; i < 4; i++) puff(x + rr(-1, 1) * q.s * 0.4, y + 0.3, z, q.s * 0.3, 1.1, 0xa89878);
      }
      if (!v)
        r.set(
          q.t < 1.4 ? { ru: -2.6 + q.t, lu: -2.4 + q.t, tx: 0.1 + q.t * 0.3 } : { ru: -0.8, lu: -0.8, tx: 0.25 },
          8,
          dt
        );
      r.set({ hx: 0.28 }, 5, dt);
    }
    r.apply();
  }
  back(q) {
    super.back(q);
    if (!q.far) q.rig.root.rotation.set(0, Math.PI, 0);
  }
  free() {
    super.free();
    for (const q of this.U)
      if (q.rig) {
        this.root.remove(q.rig.root);
        q.rig.mesh.material.dispose();
      }
  }
}
class Ufos extends Mob {
  constructor(env) {
    super(env);
    this.b = this.batch('ufo', 90);
    this.a = this.batch(
      lowpoly('alien', r => r.set(POSE.tele(0), 99, 1), 0, 0.045),
      46
    );
    for (let i = 0; i < 74; i++)
      this.unit({ s: rr(0.7, 2), u: rr(-130, 130), v: rr(20, 220), h: rr(14, 58), sp: rr(5, 12), lim: 96 });
    for (let i = 0; i < 46; i++)
      this.unit({
        foot: 1,
        s: 1.5,
        tall: 1.2,
        u: i % 3 ? pick([-1, 1]) * rr(54, 90) : rr(-50, 50),
        v: rr(100, 200),
        sp: rr(3, 4.6),
        lim: 100
      });
  }
  move(q, dt, now) {
    if (q.foot) return super.move(q, dt);
    q.a = (q.a ?? rr(0, 6)) + dt * q.sp * 0.06;
    q.u += Math.cos(q.a) * q.sp * dt;
    q.v += Math.sin(q.a * 1.3) * q.sp * dt;
    if (Math.abs(q.u) > 140) {
      q.u = clamp(q.u, -140, 140);
      q.a += 2;
    }
    const lo = 66 - front.k * 130;
    if (q.v < lo || q.v > 220) {
      q.v = clamp(q.v, lo, 220);
      q.a += 1.5;
    }
    if (Math.random() < dt * 0.02) this.env.strike(q);
    q.ray = (q.ray || 0) - dt;
    if (q.ray < -rr(4, 60) && q.h < 44) q.ray = 2.2;
    if (q.ray > 0) {
      q.a = 0;
      const [x, y, z] = foot(q);
      this.env.beam(new V3(x, y + q.h, z), new V3(x, y, z), 1.2 * q.s);
      if (Math.random() < dt * 20)
        spark(x + rr(-2, 2), y + rr(0, 2), z + rr(-2, 2), 0, rr(5, 12), 0, 0xa0ffd8, 1.2, 0.3, -2);
    }
  }
  onHit(q, p) {
    sfx(q.foot ? 'zap' : 'fall');
    for (let i = 0; i < 20; i++) spark(p.x, p.y, p.z, rr(-6, 6), rr(-3, 6), rr(-6, 6), 0x90ffd0, rr(0.4, 1), 0.3, 4);
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q),
      k = q.st === 'hit' ? q.t / this.dur || q.t : 0;
    if (q.foot) {
      mat(
        x,
        y + Math.abs(Math.sin(now * 5 + q.ph)) * 0.12 + k * 14,
        z,
        k * 4,
        Math.PI,
        Math.sin(now * 5 + q.ph) * 0.09,
        1
      );
      this.a.add(M);
      return;
    }
    mat(x, y + q.h + Math.sin(now * 1.7 + q.ph) * 0.8 + k * k * 60, z, 0.1 + k * 6, now * 0.8 + q.ph, 0.1 + k * 3, q.s);
    this.b.add(M);
  }
}
class Cubs extends Mob {
  // 小さい怪獣（といっても9m）
  constructor(env) {
    super(env);
    this.p = ['kaiju_body', 'kaiju_jaw', 'kaiju_tail'].map(n => this.batch(n, 8));
    this.l = this.batch('kaiju_leg', 16);
    this.a = this.batch('kaiju_arm', 16);
    for (let i = 0; i < 8; i++)
      this.unit({ s: rr(0.55, 1.25), tall: 9, sp: rr(4, 6.5), u: (i - 3.5) * 26, v: rr(110, 180), lim: 108, rim: 102 });
    this.dur = 2;
  }
  onHit(q, p) {
    sfx('giant', 1.5 / q.s);
    this.env.quake(0.15, p);
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q),
      k = q.st === 'hit' ? ease(clamp(q.t / 1.2)) : 0,
      w = (q.wk = (q.wk || q.ph) + (dt * (q.go ? q.sp : 0.4) * 0.9) / q.s);
    M2.compose(
      new V3(x, y - (q.t > 1.3 && k ? (q.t - 1.3) * 6 : 0), z),
      Q2.setFromEuler(E.set(-k * 1.35, Math.PI, Math.sin(w) * 0.05, 'YXZ')),
      new V3(q.s, q.s, q.s)
    );
    drawKaiju(M2, w, 0.15 + 0.1 * Math.sin(now * 2), (n, m) => (n < 3 ? this.p[n] : n === 3 ? this.l : this.a).add(m));
  }
}
const K = new THREE.Matrix4(),
  K2 = new THREE.Matrix4();
export function drawKaiju(base, w, jaw, put) {
  put(0, base);
  mat(0, 8.5, 1.3, jaw, 0, 0, 1, K);
  put(1, K2.multiplyMatrices(base, K));
  mat(0, 3.75, -1.15, 0, Math.sin(w * 0.5) * 0.28, 0, 1, K);
  put(2, K2.multiplyMatrices(base, K));
  for (const s of [-1, 1]) {
    mat(s * 1.05, 3.95, -0.1, -Math.sin(w) * s * 0.42, 0, 0, 1, K);
    put(3, K2.multiplyMatrices(base, K));
    mat(s * 1.55, 6.85, 0.4, Math.sin(w) * s * 0.3 - 0.2, s * -0.15, 0, 1, K);
    put(4, K2.multiplyMatrices(base, K));
  }
}
class Parade extends Mob {
  // がいこつの行列と、ひとだま
  constructor(env) {
    super(env);
    this.b = this.batch('gaikotsu', 210);
    for (let i = 0; i < 210; i++) {
      const l = i % 10;
      this.unit({
        s: rr(1.6, 2.8),
        tall: 1.7,
        sp: rr(2.6, 4),
        u: (l - 4.5) * 20 + rr(-5, 5),
        v: rr(100, 236),
        lim: rr(98, 108)
      });
    }
  }
  onHit(q, p) {
    for (let i = 0; i < 12; i++)
      spark(p.x, p.y, p.z, rr(-1, 1), rr(1, 4), rr(-1, 1), 0xffd890, rr(0.8, 1.8), 0.2, -1.5);
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q),
      w = Math.sin(now * 5 + q.ph),
      k = q.st === 'hit' ? q.t / 1.2 : 0;
    mat(x, y + Math.abs(w) * 0.09 * q.s + k * 3, z, 0.06, Math.PI, w * 0.1, q.s * (1 - k));
    this.b.add(M);
    if (Math.random() < dt * 0.9)
      spark(
        x + rr(-1, 1),
        y + rr(1.5, 5),
        z,
        rr(-0.3, 0.3),
        rr(0.2, 0.8),
        0,
        0x4a90ff,
        rr(0.8, 1.6),
        rr(0.4, 0.9),
        -0.3
      );
  }
}
class Melons extends Mob {
  // スイカ軍：ふってくる・ころがる・歩く
  constructor(env) {
    super(env);
    this.m = this.batch('suika', 16);
    this.f = this.batch('suikaface', 34);
    this.b = this.batch('suikahei', 64);
    this.dur = 0.9;
    for (let i = 0; i < 16; i++) this.drop(this.unit({ fall: 1, s: 1, tall: 0 }), rr(0, 1));
    for (let i = 0; i < 34; i++) {
      const R = rr(1.4, 4.6);
      this.unit({ ball: 1, R, s: R, tall: 2, sp: rr(8, 15), rl: rr(0, 6), lim: 98 + R, rim: 97 + R });
    }
    for (let i = 0; i < 64; i++)
      this.unit({
        s: rr(1.5, 3),
        tall: 1.6,
        sp: rr(3, 5),
        u: i % 3 ? pick([-1, 1]) * rr(54, 110) : rr(-50, 50),
        v: rr(100, 190),
        lim: rr(99, 108)
      });
  }
  drop(q, k = 0) {
    q.tu = pick([-1, 1]) * rr(20, 140);
    q.tv = Math.abs(q.tu) > 56 ? rr(10, 240) : rr(106, 240);
    q.T = rr(3, 5.5);
    q.k = k;
    q.R = rr(1.6, 5);
    q.du = rr(-50, 50);
    q.t = 0;
    return q;
  }
  move(q, dt, now) {
    if (!q.fall) {
      super.move(q, dt, now);
      if (q.ball && q.go) q.rl += (q.sp * dt) / q.R;
      return;
    }
    q.k += dt / q.T;
    const r = 1 - q.k;
    q.u = q.tu + q.du * r;
    q.v = q.tv + 110 * r;
    q.h = 210 * r;
    if (q.k >= 1) {
      const [x, y, z] = foot(q);
      this.env.quake(0.05 * q.R, { x, z });
      if (Math.random() < 0.4) sfx('splat', 0.8);
      juice(x, y + 1, z, q.R);
      this.drop(q);
    }
  }
  at(q) {
    const [x, y, z] = foot(q);
    return wv(new V3(x, y + (q.h || 0) + (q.R || q.s), z));
  }
  back(q) {
    if (q.fall) {
      q.st = 'come';
      this.drop(q);
    } else super.back(q);
  }
  onHit(q, p) {
    sfx('splat', 0.9);
    juice(p.x, p.y, p.z, q.R || q.s * 0.8);
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q);
    if (q.fall || q.ball) {
      if (q.st === 'hit') return;
      const s = q.R / 0.17;
      Q.setFromEuler(E.set(q.fall ? now * 1.6 + q.ph : -q.rl, Math.PI, 0, 'YXZ'));
      P.set(0, -0.165 * s, 0)
        .applyQuaternion(Q)
        .add(S.set(x, y + (q.h || 0) + q.R, z));
      M.compose(P, Q, S.setScalar(s));
      (q.fall ? this.m : this.f).add(M);
      if (q.fall)
        for (let i = 0; i < 2; i++)
          spark(
            x + rr(-0.5, 0.5) * q.R,
            y + q.h + q.R * 2,
            z + rr(0, 2),
            0,
            7,
            9,
            i ? 0xff5040 : 0xa0ff70,
            rr(0.3, 0.7),
            q.R * rr(0.6, 1),
            0
          );
      return;
    }
    const w = Math.sin(now * (q.go ? 8 : 5) + q.ph),
      k = q.st === 'hit' ? q.t / 0.9 : 0;
    mat(x, y + Math.abs(w) * 0.16 * q.s + k * 5, z, k * 7, Math.PI, w * 0.16, q.s * (1 - k * 0.5));
    this.b.add(M);
  }
}
export const juice = (x, y, z, k) => {
  for (let i = 0; i < 16; i++)
    spark(
      x,
      y,
      z,
      rr(-7, 7) * k ** 0.5,
      rr(2, 11) * k ** 0.5,
      rr(-7, 7) * k ** 0.5,
      i % 5 ? 0xff3848 : i % 2 ? 0x60d050 : 0x181010,
      rr(0.5, 1.1),
      rr(0.3, 0.7) * k ** 0.6,
      11
    );
  for (let i = 0; i < 4; i++)
    puff(x + rr(-1, 1) * k, y + rr(0, 1) * k, z + rr(-1, 1) * k, k * rr(0.5, 0.9), 1.1, 0xf06070);
};
const TZ = [0xff6a8a, 0x6ab8ff, 0xffe05a, 0x8ae07a, 0xffffff, 0xc08aff].map(c => new THREE.Color(c));
class Milky extends Mob {
  // 天の川から おりてくる 星の牛・かささぎ・短冊
  constructor(env) {
    super(env);
    this.c = this.batch('ushi', 40);
    this.z = this.batch('tanzaku', 90);
    this.k = this.batch('kasasagi', 30);
    this.w = [1, -1].map(() => this.batch('kasa_wing', 30));
    this.dur = 1.6;
    MAT.cloth.side = THREE.DoubleSide;
    for (let i = 0; i < 40; i++)
      this.unit({
        s: rr(1.5, 3.2),
        tall: 1.5,
        sp: rr(7, 11),
        u: i % 5 < 3 ? pick([-1, 1]) * rr(54, 100) : rr(-34, 34),
        v: rr(100, 220),
        lim: rr(99, 110)
      });
    for (let i = 0; i < 90; i++)
      this.unit({
        z: 1,
        s: rr(1.2, 3.4),
        tall: 0,
        sp: rr(1, 3),
        u: rr(-120, 120),
        v: rr(20, 200),
        h: rr(6, 60),
        c: TZ[i % 6],
        far: 1
      });
    for (let i = 0; i < 30; i++)
      this.unit({
        b: 1,
        s: rr(2, 3.4),
        tall: 0,
        sp: rr(8, 14),
        ring: rr(20, 90),
        a: rr(0, 6.28),
        h: rr(14, 48),
        far: 1
      });
    const n = 40,
      p = [],
      uv = [],
      ix = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        x = Math.sin(t * 5) * 26 * (1 - t * 0.4),
        y = 2 + t * t * 260,
        z = 112 + t * 190,
        w = 13 + t * 46;
      p.push(x - w, y + w * 0.1, z, x + w, y, z);
      uv.push(0, t * 6, 1, t * 6);
      if (i < n) {
        const a = i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    this.riv = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { t: { value: 0 } },
        vertexShader:
          'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'uniform float t; varying vec2 q; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ vec2 p=vec2(q.x*5.,q.y*4.+t*.9); float e=sin(q.x*3.1416); float w=ns(p+ns(p*1.7)*1.5)*.6+ns(p*3.)*.4; vec2 c=vec2(q.x*26.,q.y*16.+t*3.); vec2 f=fract(c)-.5; float s=step(.86,h(floor(c)))*smoothstep(.34,.0,length(f))*(.5+.5*sin(t*5.+h(floor(c))*40.)); vec3 k=mix(vec3(.12,.16,.5),vec3(.62,.72,1.),w); gl_FragColor=vec4(k*pow(e,1.4)*w*.75+vec3(1.,.95,.8)*s*e*1.7,1.)*smoothstep(0.,.25,q.y)*smoothstep(6.,3.6,q.y); }'
      })
    );
    this.riv.frustumCulled = false;
    this.riv.renderOrder = 2;
    this.root.add(this.riv);
  }
  move(q, dt, now) {
    if (q.z) {
      q.u += Math.sin(now * 0.5 + q.ph) * q.sp * dt;
      q.h += Math.sin(now * 0.8 + q.ph * 2) * dt * 2 - dt * 0.3;
      if (q.h < 3) q.h = 55;
      return;
    }
    if (q.b) {
      q.a += (q.sp / q.ring) * dt;
      q.u = Math.cos(q.a) * q.ring;
      q.v = 110 + Math.sin(q.a) * q.ring * 0.8;
      return;
    }
    super.move(q, dt, now);
  }
  onHit(q, p) {
    for (let i = 0; i < 12; i++)
      spark(p.x, p.y, p.z, rr(-5, 5), rr(0, 8), rr(-5, 5), i % 2 ? 0xffe890 : 0x90b0ff, rr(0.6, 1.4), 0.35, 3);
    if (!q.far && Math.random() < 0.5) sfx('moo', rr(0.9, 1.2));
  }
  draw(q, dt, now) {
    this.riv.material.uniforms.t.value = now;
    const [x, y, z] = foot(q),
      k = q.st === 'hit' ? q.t / 1.6 : 0;
    if (q.z) {
      mat(
        x,
        y + q.h + k * 30,
        z,
        Math.sin(now * 2 + q.ph) * 0.5,
        now * 0.7 + q.ph,
        Math.sin(now * 1.3 + q.ph) * 0.5,
        q.s * (1 - k)
      );
      this.z.add(M, q.c);
      return;
    }
    if (q.b) {
      const a = -q.a;
      mat(
        x,
        y + q.h + Math.sin(now + q.ph) * 3,
        z,
        0,
        Math.atan2(-Math.sin(q.a), Math.cos(q.a) * 0.8),
        0.25,
        q.s * (1 - k),
        M2
      );
      this.k.add(M2);
      [1, -1].forEach((s, i) => {
        mat(s * 0.05, 0.03, 0, 0, 0, s * Math.sin(now * 11 + q.ph) * 0.8, 1, K);
        K.scale(S.set(s, 1, 1));
        this.w[i].add(K.premultiply(M2));
      });
      void a;
      return;
    }
    const w = now * (q.go ? 9 : 2) + q.ph;
    mat(
      x,
      y + Math.abs(Math.sin(w)) * 0.16 * q.s + k * k * 50,
      z,
      Math.sin(w * 2) * (q.go ? 0.1 : 0.02) - k * 2,
      Math.PI,
      0,
      q.s * (1 - k * 0.6)
    );
    this.c.add(M);
    if (q.go && Math.random() < dt * 2)
      spark(x + rr(-1, 1), y + rr(0.5, 2) * q.s, z + 1, 0, 1, 2, 0xffe890, 0.9, 0.3, 0);
  }
  free() {
    super.free();
    this.root.remove(this.riv);
    this.riv.geometry.dispose();
    this.riv.material.dispose();
  }
}
/* ---------- 首・足：ふしをつないで、うねらせる ---------- */
export class Chains {
  constructor(root, seg, n, m, size) {
    this.b = new Batch(root, seg, n * m);
    this.n = n;
    this.m = m;
    this.size = size;
  }
  // f(i, s) → V3（根もと s=0、先 s=1）。w(s)=太さ
  draw(f, w, each) {
    this.b.begin();
    const X = new V3(),
      Y = new V3(),
      Z = new V3(),
      F = this.F || new V3(0, 0, -1),
      a = new V3(),
      c = new V3();
    for (let i = 0; i < this.n; i++)
      for (let j = 0; j < this.m; j++) {
        const s = (j + 0.5) / this.m;
        a.copy(f(i, s - 0.5 / this.m));
        c.copy(f(i, s + 0.5 / this.m));
        Y.copy(c).sub(a);
        const L = Y.length() || 1;
        Y.divideScalar(L);
        X.crossVectors(Y, F).normalize();
        Z.crossVectors(X, Y);
        const r = w(s, i);
        if (r <= 0) continue;
        M.makeBasis(X.multiplyScalar(r), Y.multiplyScalar(L * 0.98), Z.multiplyScalar(r));
        M.setPosition(a.add(c).multiplyScalar(0.5));
        this.b.add(M);
      }
    this.b.end();
  }
  free() {
    this.b.free();
  }
}
const bezier = (a, b, c, d, t, o = new V3()) => {
  const k = 1 - t;
  return o
    .set(0, 0, 0)
    .addScaledVector(a, k * k * k)
    .addScaledVector(b, 3 * k * k * t)
    .addScaledVector(c, 3 * k * t * t)
    .addScaledVector(d, t * t * t);
};
// 空を およぐ 竜の 頭：chain の 先に つける
const headAt = (h, a, b, jaw, roll = 0) => {
  h.position.copy(b);
  h.rotation.set(
    -Math.asin(clamp((b.y - a.y) / (a.distanceTo(b) || 1), -1, 1)),
    Math.atan2(b.x - a.x, b.z - a.z),
    roll,
    'YXZ'
  );
  h.userData.j.rotation.x = jaw;
};
const ryuHead = (g, s) => {
  const h = model('ryu_head', g),
    j = model('ryu_jaw', h);
  j.position.set(0, -0.2, -0.1);
  h.userData.j = j;
  h.scale.setScalar(s);
  h.traverse(o => {
    if (o.isMesh) {
      o.castShadow = false;
      o.frustumCulled = false;
    }
  });
  return h;
};
class Ryus extends Mob {
  // 子竜の 群れ。村の上を およぐ
  constructor(env) {
    super(env);
    this.g = new THREE.Group();
    this.root.add(this.g);
    this.N = env.lite ? 6 : 9;
    this.c = new Chains(this.g, 'ryu_seg', this.N, 15, 1);
    this.c.F = new V3(0, -1, 0.3);
    this.h = Array.from({ length: this.N }, () => ryuHead(this.g, 1.5));
    this.dur = 1.5;
    for (let i = 0; i < this.N; i++)
      this.unit({
        i,
        s: 1,
        tall: 0,
        u: 0,
        v: 130,
        sp: rr(0.28, 0.42),
        r: rr(34, 78),
        y0: rr(18, 46),
        ph: (i * 6.283) / this.N + rr(-0.2, 0.2),
        d: i % 2 ? 1 : -1,
        far: 1
      });
  }
  p(q, t, o) {
    const a = q.ph + t * q.sp * q.d,
      c = 128 - front.k * 66 * (0.4 + (0.6 * (q.i % 3)) / 2);
    o.set(
      Math.sin(a) * q.r * 1.25,
      q.y0 + Math.sin(a * 3 + q.ph) * 8 + Math.sin(t * 1.6 + q.ph) * 3,
      c + Math.cos(a) * q.r * 0.8
    );
    const g = ground(o.x, o.z)[1];
    o.y += g - (q.st === 'hit' ? (q.t / 1.5) ** 2 * q.y0 : 0);
    return o;
  }
  at(q) {
    return wv(this.p(q, this.now || 0, new V3()));
  }
  onHit(q) {
    sfx('roar', 'ryu');
    const p = this.p(q, this.now, new V3());
    for (let i = 0; i < 24; i++)
      spark(p.x, p.y, p.z, rr(-9, 9), rr(-4, 9), rr(-9, 9), i % 2 ? 0xffd060 : 0x50e0b0, rr(0.5, 1.2), 0.6, 3);
  }
  update(dt, now) {
    this.now = now;
    super.update(dt, now);
    const L = 0.052 * 15,
      A = new V3(),
      B = new V3();
    this.c.draw(
      (i, s) => this.p(this.U[i], now - s * L * 2.6, new V3()),
      (s, i) => (this.U[i].st === 'gone' ? 0 : 1.25 * Math.sin(Math.PI * Math.min(1, 0.28 + s * 0.72)) ** 0.7)
    );
    this.U.forEach((q, i) => {
      this.h[i].visible = q.st !== 'gone';
      headAt(this.h[i], this.p(q, now - 0.1, A), this.p(q, now + 0.03, B), 0.25 + 0.2 * Math.sin(now * 2 + i));
    });
  }
  move() {}
  draw() {}
  back(q) {
    q.st = 'come';
  }
  free() {
    super.free();
    this.c.free();
    this.root.remove(this.g);
  }
}
class Tako extends Mob {
  constructor(env) {
    super(env);
    this.g = new THREE.Group();
    this.root.add(this.g);
    this.c = new Chains(this.g, 'tako_seg', 8, 36, 1);
    this.head = model('tako_head', this.g);
    this.rise = 0;
    for (let i = 0; i < 8; i++)
      this.unit({ i, u: (i - 3.5) * 17 + (i % 2 ? 4 : -4), v: 82 + (i % 3) * 7, hp: 3, cur: 0, cool: 0 });
    this.lift = 0;
  }
  pts(q, now) {
    const up = ease(clamp(this.rise / 3 - q.i * 0.12)),
      t = now * 0.9 + q.ph,
      L = this.lift,
      [bx, by, bz] = ground((q.i - 3.5) * 4, 114),
      [hx, hy, hz] = foot(q),
      c = q.cur,
      sl = q.slam || 0;
    q.p ??= [0, 1, 2, 3].map(() => new V3());
    q.p[0].set(bx, by - 4 + L, bz);
    q.p[1].set(bx * 0.4 + hx * 0.6, by + (34 + (q.i % 3) * 8) * up * (1 - c * 0.6) + L, bz + 4);
    q.p[2].set(
      hx + Math.sin(t) * 9,
      hy + (52 - (q.i % 3) * 7) * up * (1 - c * 0.75) * (1 - sl * 0.5) + L,
      hz + 6 + Math.cos(t) * 5
    );
    q.p[3].set(
      hx + Math.sin(t * 1.3 + 1) * 13 * (1 - sl),
      hy + ((24 + 12 * Math.sin(t * 0.9)) * (1 - sl) * up * (1 - c * 0.8) + 1.4) + (1 - up) * -20 + L * 0.8,
      hz - 12 + Math.cos(t * 0.7) * 9 - sl * 9
    );
    return q.p;
  }
  at(q) {
    return wv(q.p ? bezier(...q.p, 0.85, new V3()) : new V3(...foot(q)));
  }
  hit(q) {
    q.hp--;
    q.jolt = 1;
    if (Math.random() < 0.5) sfx('splash');
    if (q.hp <= 0) {
      q.hp = 3;
      q.cool = this.env.refill() ? 7 : 1e9;
    }
  }
  alive() {
    const a = this.U.filter(q => q.cool <= 0);
    return a.length ? a : this.U;
  }
  flee() {
    this.out = true;
  }
  update(dt, now) {
    this.rise += dt;
    if (this.out) this.lift += dt * (8 + this.lift * 1.1);
    for (const q of this.U) {
      q.u0 ??= q.u;
      q.v0 ??= q.v;
      {
        const k = Math.min(1, dt * (q.goal ? 3.4 : 1)),
          G = q.goal || [q.u0, q.v0];
        q.u += (G[0] - q.u) * k;
        q.v += (G[1] - q.v) * k;
      }
      q.cool -= dt;
      q.cur += ((q.cool > 0 ? 1 : 0) - q.cur) * dt * 2;
      if (q.sl > 0) {
        q.sl -= dt;
        q.slam = Math.sin(Math.PI * clamp(1 - q.sl / 1.6)) ** 0.7;
      } else q.slam = 0;
      this.pts(q, now);
    }
    this.c.draw(
      (i, s) => {
        const o = bezier(...this.U[i].p, Math.min(1, s), new V3());
        o.x += Math.sin(s * 9 - now * 2.4 + i) * s * 2.2;
        return o;
      },
      s => 3.0 * (1 - s) ** 0.72 + 0.22
    );
    const [x, y, z] = ground(0, 116),
      up = ease(clamp(this.rise / 3.4)),
      b = Math.sin(now * 1.6);
    this.pk = (this.pk || 0) + ((this.peek || 0) - (this.pk || 0)) * (1 - Math.exp(-dt * 1.6)); // 親玉として 顔を 出す
    this.fz = (this.fz || 0) + ((this.faint ? 1 : 0) - (this.fz || 0)) * (1 - Math.exp(-dt * 7)); // ひるみ
    this.head.position.set(x, y - 22 + up * 20 + this.pk * 17 + b * 0.5 + this.lift - this.fz * 8, z);
    this.head.rotation.set(0.14 + b * 0.02, 0, Math.sin(now * 0.7) * 0.05 + Math.sin(now * 3.4) * 0.3 * this.fz);
    this.head.scale.set(3.7 - b * 0.06, 3.7 + b * 0.1, 3.7 - b * 0.06);
    this.head.rotation.y = Math.PI;
    if (this.rise < 4 && Math.random() < 0.5) splash(x + rr(-30, 30), z + rr(-20, 10), 3, y);
  }
  face() {
    const p = this.head.position;
    return [wv(new V3(p.x, p.y + 12, p.z - 6)), 15];
  }
  free() {
    this.c.free();
    this.root.remove(this.g);
  }
}

/* ---------- 親玉 ---------- */
// go: 0（まだ見えない）→1（目の前）。down: 倒れる・去る 0→1
class Boss {
  constructor(env, u, v) {
    this.env = env;
    this.g = new THREE.Group();
    this.g.rotation.order = 'YXZ';
    env.root.add(this.g);
    this.u = u;
    this.v = v;
    this.go = 0;
    this.want = 0;
    this.down = 0;
    this.flash = 0;
    this.t = 0;
  }
  aim() {
    return wv(new V3(0, this.H, 0).applyQuaternion(this.g.quaternion).add(this.g.position));
  }
  // 顔の 場所 [世界の 座標, 顔の 大きさ]。F=[体の 中の 場所, 大きさ]
  face() {
    const [p, s] = this.F || [[0, this.H, 0], 10];
    return [wv(new V3(...p).applyQuaternion(this.g.quaternion).add(this.g.position)), s];
  }
  hit() {
    this.flash = 1;
  }
  free() {
    this.env.root.remove(this.g);
  }
  update(dt, now) {
    this.t += dt;
    this.go += clamp(this.want - this.go, -dt * 0.4, dt * 0.22);
    this.flash = Math.max(0, this.flash - dt * 2);
    this.step(dt, now, this.go, this.down);
    // ひるんで いる：がくっと 前に たおれて、ふらふら ゆれる
    this.fz = (this.fz || 0) + ((this.faint && !this.down ? 1 : 0) - (this.fz || 0)) * (1 - Math.exp(-dt * 7));
    if (this.fz > 0.01) this.reel(now, this.fz);
  }
  reel(now, k) {
    this.g.rotation.x += (this.bow ?? 0.3) * k;
    this.g.rotation.z += Math.sin(now * 3.4) * 0.09 * k;
    this.g.position.y -= (this.sink ?? 5) * k;
  }
}
class BossGiant extends Boss {
  constructor(env) {
    super(env, 0, 200);
    this.r = new Rig('giant');
    this.r.root.scale.setScalar(34);
    this.r.mesh.frustumCulled = false;
    this.r.mesh.castShadow = false;
    this.g.add(this.r.root);
    this.H = 44;
    this.F = [[0, 54, 5], 8];
  }
  step(dt, now, k, d) {
    const v = this.v - 52 * k,
      [x, y, z] = ground(this.u, v),
      old = this.r.phase,
      mv = this.want > this.go;
    this.g.position.set(x, y - (1 - k) * 52 - ease(clamp(d * 1.4 - 0.5)) * 30, z);
    this.g.rotation.set(-ease(clamp(d * 1.6)) * 1.1, Math.PI, Math.sin(now * 0.5) * 0.02);
    this.r.walk(dt, mv ? 0.9 : 0, 1.3);
    if (!mv)
      this.r.set(
        {
          ...POSE.idle(now * 0.4),
          lu: -0.35 + Math.sin(now * 0.6) * 0.1,
          ru: -0.3,
          lf: -0.6,
          rf: -0.5,
          tx: 0.22,
          hx: 0.3
        },
        2,
        dt
      );
    if (d) this.r.set(POSE.float(now * 0.3), 3, dt);
    this.r.apply();
    if (mv && Math.floor(old / Math.PI) !== Math.floor(this.r.phase / Math.PI)) {
      this.env.quake(0.6, this.env.player());
      sfx('stomp', 1);
    }
    if (Math.random() < dt * (6 + d * 40))
      puff(x + rr(-14, 14), this.g.position.y + rr(10, 58), z - 6, rr(7, 13), 3.4, 0xe8d0c8);
  }
}
class BossShip extends Boss {
  constructor(env) {
    super(env, 0, 178);
    this.bow = -0.35;
    this.sink = 14;
    this.m = model('mothership', this.g);
    this.H = 0;
    this.F = [[0, 0, 0], 30];
    this.m.scale.setScalar(1.7);
  }
  step(dt, now, k, d) {
    const [x, y, z] = ground(this.u, this.v - 30 * k);
    this.g.position.set(
      x + Math.sin(now * 0.3) * 3,
      y + 150 - 84 * k + Math.sin(now * 0.5) * 1.6 + d * d * 400,
      z + d * d * 900
    );
    this.g.rotation.set(0.12 + Math.sin(d * 40) * 0.2 * (d < 0.6 ? 1 : 0), 0, Math.sin(now * 0.4) * 0.03);
    this.m.rotation.y = now * (0.08 + d * 2);
    if (d) this.g.scale.setScalar(Math.max(0.02, 1 - d));
  }
}
class BossKaiju extends Boss {
  constructor(env) {
    super(env, -4, 206);
    this.p = [];
    const add = (n, i) => {
      const m = model(n, this.g);
      m.matrixAutoUpdate = false;
      m.children.forEach(c => {
        c.frustumCulled = false;
        c.castShadow = false;
      });
      (this.p[i] ||= []).push(m);
    };
    add('kaiju_body', 0);
    add('kaiju_jaw', 1);
    add('kaiju_tail', 2);
    add('kaiju_leg', 3);
    add('kaiju_leg', 3);
    add('kaiju_arm', 4);
    add('kaiju_arm', 4);
    this.H = 44;
    this.F = [[0, 51, 11], 13];
    this.ray = 0;
    this.w = 0;
    this.I = new THREE.Matrix4();
  }
  mouth() {
    return wv(new V3(0, 8.6, 2.6).multiplyScalar(5.6).applyQuaternion(this.g.quaternion).add(this.g.position));
  }
  step(dt, now, k, d) {
    const mv = this.want > this.go,
      [x, y, z] = ground(this.u, this.v - 40 * k),
      ow = this.w;
    if (mv) this.w += dt * 1.5;
    this.g.position.set(x, y - (1 - k) * 58 - ease(clamp(d * 1.5 - 0.6)) * 26, z);
    this.g.scale.setScalar(5.6);
    this.g.rotation.set(
      ease(clamp(d * 1.5)) * 0.5 + 0.02 * Math.sin(now),
      Math.PI + Math.sin(now * 0.35) * 0.16,
      Math.sin(this.w) * 0.035 + ease(clamp(d * 1.5)) * 0.9
    );
    const n = [0, 0, 0, 0, 0];
    drawKaiju(
      this.I,
      this.w + Math.sin(now * 0.8) * 0.15,
      0.2 + this.ray * 0.45 + Math.max(0, Math.sin(now * 0.9)) * 0.12,
      (i, m) => {
        const o = this.p[i][n[i]++];
        o.matrix.copy(m);
      }
    );
    if (mv && Math.floor(ow / Math.PI) !== Math.floor(this.w / Math.PI)) {
      this.env.quake(0.65, this.env.player());
      sfx('stomp', 1);
    }
    MAT.spine.emissiveIntensity = this.ray * 3.2 + 0.25 + 0.15 * Math.sin(now * 3);
  }
}
class BossDokuro extends Boss {
  constructor(env) {
    super(env, 2, 196);
    this.bow = 0.16; // 木に かくれないように、あまり 沈まない
    this.sink = -3;
    this.g.scale.setScalar(6.2);
    model('ribcage', this.g);
    this.sk = model('skull', this.g);
    this.sk.position.set(0, 6.9, 0.1);
    this.sk.scale.setScalar(1.25);
    this.j = model('skulljaw', this.sk);
    this.j.position.set(0, -0.12, 0.02);
    this.A = [1, -1].map(s => {
      const a = model('bonearm', this.g),
        h = model('bonehand', a);
      a.position.set(s * 1.75, 5.4, 0.1);
      h.position.y = -3;
      h.scale.setScalar(1.25);
      a.rotation.order = h.rotation.order = 'YXZ';
      return [a, h, s];
    });
    this.H = 40;
    this.F = [[0, 42, 3], 9];
    this.g.traverse(o => {
      if (o.isMesh) o.castShadow = false;
    });
  }
  step(dt, now, k, d) {
    const [x, y, z] = ground(this.u, this.v - 34 * k);
    this.g.position.set(x, y - 8 - (1 - k) * 56 + d * 30, z);
    this.g.rotation.set(0.3 + Math.sin(now * 0.7) * 0.04, Math.PI + Math.sin(now * 0.3) * 0.12, 0);
    this.sk.rotation.set(-0.12 + Math.sin(now * 0.9) * 0.07, Math.sin(now * 0.5) * 0.3, Math.sin(now * 1.1) * 0.08);
    this.j.rotation.x = 0.1 + Math.max(0, Math.sin(now * 7)) * 0.22 * (Math.sin(now * 0.8) > 0.2 ? 1 : 0.2);
    for (const [a, h, s] of this.A) {
      const w = Math.sin(now * 0.8 + s);
      a.rotation.set(-1.25 + w * 0.3, s * 0.35, s * 0.12);
      h.rotation.set(-0.35 - w * 0.35, 0, 0);
    }
    if (d) this.g.scale.setScalar(6.2 * (1 - d * 0.5));
    if (Math.random() < dt * (10 + d * 60))
      spark(x + rr(-16, 16), y + rr(4, 46), z - 5, 0, rr(2, 6), 0, d ? 0xffe0a0 : 0x5aa0ff, rr(1, 2.4), rr(1, 2.4), -1);
  }
}
class BossPair extends Boss {
  // 織姫と 彦星（27m）。手をつないで おりてくる
  constructor(env) {
    super(env, 0, 176);
    this.bow = 0.12;
    this.sink = 4;
    this.r = ['orihime', 'hikoboshi'].map((n, i) => {
      const r = new Rig(n);
      r.root.scale.setScalar(16.5);
      r.mesh.frustumCulled = false;
      r.mesh.castShadow = false;
      r.mesh.material = r.mesh.material.clone();
      this.g.add(r.root);
      r.sd = i ? 1 : -1;
      return r;
    });
    this.H = 18;
    this.side = 0;
  }
  aim() {
    const r = this.r[this.side];
    return wv(new V3(r.root.position.x * -1, this.H, 0).add(this.g.position));
  }
  face() {
    const a = this.aim();
    a.y += 7;
    return [a, 5];
  }
  step(dt, now, k, d) {
    const [x, y, z] = ground(this.u, this.v - 44 * k);
    this.g.position.set(x, y + 5 + (1 - k) * 90 + d * d * 240, z);
    this.g.rotation.set(0, Math.PI, 0);
    if (!d && now - (this.sw || 0) > 5) {
      this.sw = now;
      this.side ^= 1;
    }
    const gap = 13 - 8.6 * ease(clamp(d * 2)) + (1 - k) * 0;
    this.r.forEach((r, i) => {
      const s = r.sd,
        a = this.side === i,
        w = Math.sin(now * 1.3 + i * 2);
      r.root.position.set(s * gap, w * 1.3, 0);
      r.root.rotation.set(0.06 + w * 0.02, -s * (0.1 + d * 1.1), s * w * 0.03);
      const hi = a ? -2.5 + Math.sin(now * 2.2) * 0.35 : -0.5;
      r.set(
        d
          ? { lu: -1.2, ru: -1.2, lf: -0.5, rf: -0.5, tx: 0.05, hx: -0.1 }
          : i
            ? { lu: -1.15, lo: 0.7, lf: -0.25, ru: hi, ro: 0.35, rf: -0.3, tx: 0.05, hx: 0.25, hy: w * 0.2 }
            : { ru: -1.15, ro: 0.7, rf: -0.25, lu: hi, lo: 0.35, lf: -0.3, tx: 0.05, hx: 0.25, hy: w * 0.2 },
        3,
        dt
      );
      r.apply();
      r.mesh.material.emissive.setRGB(0.34 + this.flash * 0.5, 0.32 + this.flash * 0.4, 0.42 + this.flash * 0.4);
    });
    for (let i = 0; i < (d ? 5 : 2); i++)
      if (Math.random() < dt * 30)
        spark(
          x + rr(-26, 26),
          this.g.position.y + rr(-4, 32),
          z + rr(-6, 6),
          0,
          d ? rr(4, 9) : rr(-2, 1),
          0,
          d ? (i % 2 ? 0xff80b0 : 0xffc0d8) : i % 2 ? 0xffe890 : 0xa0c0ff,
          rr(1, 2.2),
          rr(0.6, 1.4),
          -0.5
        );
  }
  free() {
    super.free();
    for (const r of this.r) r.mesh.material.dispose();
  }
}
class BossMelon extends Boss {
  // スイカ大王。はねる・口が ひらく
  constructor(env) {
    super(env, 0, 190);
    this.p = new THREE.Group();
    this.g.add(this.p);
    this.up = new THREE.Group();
    this.up.position.set(0, 0, -4.6);
    this.p.add(this.up);
    model('suikao', this.up).position.set(0, 0, 4.6);
    this.lo = model('suikao_jaw', this.p);
    this.H = 0;
    this.F = [[0, 0, 0], 15];
    this.ray = 0;
    this.op = 0;
    this.g.scale.setScalar(3);
    this.g.traverse(o => {
      if (o.isMesh) {
        o.castShadow = false;
        o.frustumCulled = false;
      }
    });
    this.hp = 0;
  }
  mouth() {
    return wv(new V3(0, 0, 4).multiplyScalar(3).applyQuaternion(this.g.quaternion).add(this.g.position));
  }
  step(dt, now, k, d) {
    const mv = this.want > this.go,
      t = now * (mv ? 2.6 : 1.1),
      h = Math.abs(Math.sin(t)),
      [x, y, z] = ground(this.u + Math.sin(now * 0.4) * 7, this.v - 46 * k),
      sq = (1 - h) ** 4 * 0.16;
    this.op +=
      ((this.ray ? 0.75 : 0.16 + 0.14 * Math.max(0, Math.sin(now * 1.7))) + d * 0.9 - this.op) * Math.min(1, dt * 6);
    this.up.rotation.x = -this.op;
    this.g.position.set(x, y + 14.4 * (1 - sq) + h * (mv ? 13 : 3) - ease(clamp(d * 1.6 - 0.5)) * 22 - (1 - k) * 46, z);
    this.g.scale.set(3 * (1 + sq), 3 * (1 - sq), 3 * (1 + sq));
    this.g.rotation.set(d * 0.9, Math.PI + Math.sin(now * 0.5) * 0.2, Math.sin(now * 0.7) * 0.06 + d * 0.7);
    if (this.ph !== undefined && Math.floor(this.ph / Math.PI) !== Math.floor(t / Math.PI)) {
      if (mv) {
        this.env.quake(0.6, this.env.player());
        sfx('stomp', 1);
      }
      for (let i = 0; i < 8; i++) puff(x + rr(-12, 12), y + 1, z + rr(-10, 4), rr(3, 6), 1.8, 0xa89878);
    }
    this.ph = t;
    if (d && Math.random() < dt * 20) juice(x + rr(-12, 12), this.g.position.y + rr(-6, 12), z - 10, 4);
  }
}
class BossRyu extends Boss {
  // 雲の竜。長い体で 空に とぐろを まく
  constructor(env) {
    super(env, 0, 132);
    this.bow = 0;
    this.sink = 9;
    this.n = env.lite ? 46 : 64;
    this.c = new Chains(this.g, 'ryu_seg', 1, this.n, 1);
    this.c.F = new V3(0, -1, 0.5);
    this.h = ryuHead(this.g, 4.6);
    this.l = [0, 1, 2, 3].map(() => {
      const l = model('ryu_leg', this.g);
      l.scale.setScalar(4);
      l.traverse(o => {
        if (o.isMesh) {
          o.castShadow = false;
          o.frustumCulled = false;
        }
      });
      return l;
    });
    this.ta = model('tama', this.g);
    this.ta.scale.setScalar(2.2);
    this.H = 0;
    this.ray = 0;
    this.P = new V3();
    this.now = 0;
  }
  aim() {
    return wv(this.P.clone());
  }
  face() {
    return [this.aim(), 9];
  }
  mouth() {
    return this.aim();
  }
  at(s, o) {
    const k = this.k_,
      n = this.now,
      d = this.d_,
      e = s ** 0.8,
      r = 14 + 40 * s,
      a = s * 9.5 + n * 0.55;
    o.set(
      Math.sin(n * 0.6) * 9 * k + (1 - k) * Math.sin(n * 0.35) * 60,
      27 + Math.sin(n * 1.1) * 2.6 + (1 - k) * 58 + d * d * 260,
      104 + (1 - k) * 66
    );
    return o.add(
      S.set(
        Math.sin(a) * r * Math.min(1, s * 5),
        e * 46 + Math.sin(s * 16 - n * 1.6) * 3 * Math.min(1, s * 8),
        (6 + Math.cos(a) * r * 0.55 + 34 * e) * Math.min(1, s * 7)
      )
    );
  }
  step(dt, now, k, d) {
    this.now = now;
    this.k_ = ease(k);
    this.d_ = d;
    const A = new V3(),
      B = new V3(),
      y0 = ground(0, 104)[1];
    this.g.position.set(0, y0, 0);
    this.at(0, this.P);
    this.P.y += y0;
    this.c.draw(
      (i, s) => this.at(s, new V3()),
      s => 3.6 * Math.sin(Math.PI * clamp(0.22 + s * 0.78)) ** 0.62 * (1 - s * 0.35)
    );
    this.at(0.022, A);
    this.at(0, B);
    const p = lp();
    headAt(this.h, A, B, 0.22 + 0.2 * Math.sin(now * 1.4) + this.ray * 0.5);
    this.h.rotation.set(
      0.3 + Math.sin(now * 0.9) * 0.1,
      Math.atan2(p.x - B.x, p.z - B.z) + Math.sin(now * 0.7) * 0.2,
      Math.sin(now * 0.8) * 0.1,
      'YXZ'
    );
    [0.16, 0.16, 0.5, 0.5].forEach((s, i) => {
      const l = this.l[i],
        g = i % 2 ? 1 : -1;
      this.at(s, A);
      this.at(s + 0.02, B);
      l.position.copy(A);
      l.rotation.set(-0.3 + Math.sin(now * 1.2 + i) * 0.3, Math.atan2(A.x - B.x, A.z - B.z), g * 0.8, 'YXZ');
      if (i === 1) {
        this.ta.position.set(0, -2.7, 0.3).multiplyScalar(4).applyQuaternion(l.quaternion).add(l.position);
        this.ta.rotation.y = now;
      }
    });
    if (Math.random() < dt * 24) {
      this.at(Math.random(), A);
      puff(A.x + rr(-5, 5), A.y + y0 + rr(-4, 4), A.z + rr(-5, 5), rr(3, 7), 2.6, 0xf0f0ff);
    }
    if (this.flash > 0.5) spark(this.P.x, this.P.y, this.P.z, rr(-9, 9), rr(-9, 9), rr(-9, 9), 0xffe080, 0.5, 0.9, 0);
  }
  free() {
    this.c.free();
    super.free();
  }
}
/* ---------- さいごの 襲来：宿題の 大群と、雷母 ---------- */
class Homework extends Mob {
  // ドリルの 行列と、空を とぶ えんぴつ
  constructor(env) {
    super(env);
    const N = env.lite ? 36 : 54,
      M = env.lite ? 12 : 22;
    this.b = this.batch('drill', N);
    this.p = this.batch('enpitu', M);
    for (let i = 0; i < N; i++)
      this.unit({
        s: rr(1.9, 3.6),
        tall: 1.8,
        sp: rr(3, 5),
        u: ((i % 9) - 4) * 23 + rr(-6, 6),
        v: rr(100, 230),
        lim: rr(98, 112)
      });
    for (let i = 0; i < M; i++)
      this.unit({ fly: 1, h: rr(8, 34), s: rr(2, 3.4), tall: 0.9, sp: rr(7, 11), v: rr(110, 230), lim: rr(98, 140) });
  }
  onHit(q, p) {
    for (let i = 0; i < 10; i++)
      spark(p.x, p.y, p.z, rr(-4, 4), rr(2, 8), rr(-4, 4), i % 3 ? 0xffffff : 0xff6050, rr(0.9, 1.8), 0.4, 3);
  }
  draw(q, dt, now) {
    const [x, y, z] = foot(q),
      k = q.st === 'hit' ? q.t / 1.2 : 0;
    if (q.fly) {
      const w = Math.sin(now * 7 + q.ph);
      mat(
        x + Math.sin(now * 0.7 + q.ph) * 4,
        y + q.h + Math.sin(now * 1.3 + q.ph) * 2 - k * k * 20,
        z,
        k * 5,
        Math.PI + Math.cos(now * 0.7 + q.ph) * 0.3,
        w * 0.16,
        q.s
      );
      this.p.add(M);
      return;
    }
    const w = Math.sin(now * (q.go ? 7 : 3) + q.ph);
    mat(
      x,
      y + Math.abs(w) * 0.12 * q.s + Math.sin(Math.min(1, k) * 3.14) * 5,
      z,
      -k * 6,
      Math.PI,
      w * 0.13,
      q.s * (1 - Math.max(0, k - 0.5) * 2)
    );
    this.b.add(M);
  }
}
const BLACK = new THREE.MeshBasicMaterial({ color: 0x010002, fog: false });
function halo() {
  // ダークマターの ふち：中は まっ黒、外へ むらさきの ひかり
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    q = g.createRadialGradient(64, 64, 22, 64, 64, 64);
  q.addColorStop(0, '#000');
  q.addColorStop(0.16, '#c9a0ff');
  q.addColorStop(0.36, '#6a2ad0');
  q.addColorStop(1, '#000');
  g.fillStyle = q;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({
    map: t,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    transparent: true
  });
}
export class BossRaibo extends Boss {
  // 宿題を やらない ぼくへの 怒りで 巨大化した お母さん（54m）。右手を 上げて、ダークマターを かかげる
  constructor(env) {
    super(env, 0, 216);
    const r = (this.r = new Rig('raibo'));
    r.mesh.frustumCulled = false;
    r.mesh.castShadow = false;
    // からだの 部品に くっつける（x,y,z は まっすぐ 立った ときの 場所）
    const put = (bone, name, [x, y, z], s, rot = [0, 0, 0]) => {
      const B = r.b[bone],
        iq = B.w.clone().invert(),
        g = new THREE.Group(),
        m = model(name, g);
      g.quaternion.copy(iq);
      g.position.set(x, y, z).sub(r.rest[bone]).applyQuaternion(iq);
      m.scale.setScalar(s);
      m.rotation.set(...rot);
      m.traverse(o => {
        o.castShadow = false;
        o.frustumCulled = false;
      });
      B.o.add(g);
      return m;
    };
    const e = r.rest.head;
    for (const s of [1, -1]) put('head', 'tsuno', [s * 0.062, e.y + 0.155, e.z + 0.055], 0.19, [0.12, 0, s * -0.42]);
    this.ring = put('spine_03', 'wadaiko', [0, r.rest.spine_03.y + 0.12, -0.24], 0.62);
    this.la = new THREE.Group();
    const l = model('otama', this.la);
    l.scale.setScalar(0.4);
    l.traverse(o => {
      o.castShadow = false;
      o.frustumCulled = false;
    });
    this.la.rotation.set(Math.PI / 2, 0.75, 0, 'YXZ'); //  ひじを まげると、おたまが 上を むく
    r.handL.add(this.la);
    this.g.add(r.root);
    // ダークマター
    this.dm = new THREE.Group();
    this.dk = [0, 1].map(i => {
      const m = model('darkm', this.dm);
      m.children.forEach(o => {
        o.material = BLACK;
        o.castShadow = false;
        o.frustumCulled = false;
      });
      m.scale.setScalar(i ? 1 : 0.94);
      return m;
    });
    this.hm = halo();
    this.ha = new THREE.Sprite(this.hm);
    this.ha.scale.setScalar(4.1);
    this.ha.renderOrder = -1;
    this.dm.add(this.ha);
    this.g.add(this.dm);
    this.size = 1; // ダークマターの 大きさ（なげると 0 から また ふくらむ）
    this.rage = 0;
    this.mv = null;
    this.H = 42;
    this.F = [[0, 49.5, 5], 8];
    this.ray = 0;
    this.tmp = new V3();
  }
  // うごき：yami＝なげる shout＝どなる sweep＝おたまを ふる rain＝手を ふりあげる
  act(k, T) {
    this.mv = { k, T, t: 0 };
  }
  hand() {
    return wv(this.dm.position.clone().applyQuaternion(this.g.quaternion).add(this.g.position));
  }
  // おたまの 先
  mouth() {
    this.la.updateWorldMatrix(true, false);
    return this.la.localToWorld(new V3(0, 0.6, 0.14));
  }
  pose(now) {
    const q = this.mv,
      b = Math.sin(now * 1.7),
      A = {
        ...POSE.idle(now * 0.5),
        ru: -2.82 + b * 0.04,
        rf: -0.3,
        ro: 0.16,
        ri: 0,
        lu: -0.3 + b * 0.05,
        lf: -1.15,
        lo: 0.62,
        li: 0,
        tx: 0.1,
        hx: 0.3,
        hz: Math.sin(now * 0.8) * 0.06,
        lo2: -0.17,
        ro2: -0.17
      };
    if (!q) return A;
    const k = q.t / q.T;
    if (q.k === 'yami')
      // ためて、ふりおろす
      return k < 0.72
        ? { ...A, ru: -3.15, rf: -0.5, tx: -0.16, ty: -0.25, hx: 0.1 }
        : { ...A, ru: -1.1, rf: -0.15, tx: 0.5, ty: 0.3, hx: 0 };
    if (q.k === 'shout')
      return { ...A, tx: 0.42, hx: 0.05 + Math.sin(now * 30) * 0.03, lu: -0.2, lo: 0.9, lf: -1.5, px: 0.06 };
    if (q.k === 'sweep')
      return { ...A, lu: -1.35, lf: -0.25, lo: 0.1, ty: k < 0.5 ? 0.7 : 0.7 - (k - 0.5) * 2.8, tx: 0.2 };
    if (q.k === 'rain') return { ...A, lu: -2.7, lf: -0.3, lo: 0.3, hx: -0.15, tx: -0.08 };
    return A;
  }
  step(dt, now, k, d) {
    const S0 = 34,
      up = ease(clamp(k * 2)),
      mv = this.want > this.go,
      v = this.v - 58 * k,
      [x, y, z] = ground(this.u, v),
      r = this.r,
      old = r.phase,
      e = ease(d),
      s = S0 * (1 - e) ** 1.3 + 1.05;
    if (this.mv && (this.mv.t += dt) > this.mv.T) this.mv = null;
    this.g.position.set(x, y - (1 - up) * 62, z);
    this.g.rotation.set(0, Math.PI + Math.sin(now * 0.4) * 0.05, Math.sin(now * 21) * 0.006 * (this.mv?.k === 'shout'));
    r.root.scale.setScalar(s);
    if (mv && up >= 1) r.walk(dt, 0.9, 1.3);
    const A = this.pose(now);
    if (mv && up >= 1) for (const n of ['lt', 'rt', 'ls', 'rs', 'la', 'ra']) delete A[n];
    r.set(d ? { ...POSE.idle(now), hx: 0.35, tx: 0.15 } : A, this.mv ? 9 : 3.5, dt);
    r.apply();
    if (mv && up >= 1 && Math.floor(old / Math.PI) !== Math.floor(r.phase / Math.PI)) {
      this.env.quake(0.65, this.env.player());
      sfx('stomp', 1);
    }
    this.ring.rotation.z = now * (0.25 + this.rage * 0.6);
    // ダークマターは 右手の 上に うかぶ
    this.size += clamp(1 - this.size, 0, dt * 0.45);
    r.b.hand_r.o.updateWorldMatrix(true, false);
    const p = r.b.hand_r.o.getWorldPosition(this.tmp);
    this.g.updateWorldMatrix(true, false);
    this.g.worldToLocal(p);
    const R =
      (6.2 + this.rage * 2.4) * Math.max(0.001, this.size) * (1 - clamp(d * 3)) * (1 + Math.sin(now * 3) * 0.03);
    this.dm.visible = R > 0.1;
    this.dm.position.set(p.x, p.y + R * 1.02 + 2.4, p.z + 1);
    this.dm.scale.setScalar(Math.max(0.01, R));
    this.dk[0].rotation.set(now * 0.7, now * 0.9, 0);
    this.dk[1].rotation.set(-now * 0.6, 1 - now * 0.5, now * 0.4);
    this.hm.opacity = 0.75 + Math.sin(now * 5) * 0.2;
    if (d) {
      // 光の つぶに つつまれて、もとの 大きさへ
      for (let i = 0; i < 4; i++)
        spark(
          x + rr(-1, 1) * s * 0.3,
          y + rr(0, 1.6) * s,
          z + rr(-4, 0),
          0,
          rr(2, 8),
          0,
          pickC(i),
          rr(0.8, 2),
          rr(0.5, 1.6),
          -1
        );
      return;
    }
    const q = this.dm.position,
      hx = x - q.x,
      hy = this.g.position.y + q.y,
      hz = z - q.z;
    // すいこまれる 光の すじと、いなずま
    if (Math.random() < dt * 26) {
      const a = rr(0, 6.28),
        b = rr(-1, 1),
        o = R * rr(1.9, 2.8);
      spark(
        hx + Math.cos(a) * o,
        hy + b * o * 0.8,
        hz + Math.sin(a) * o,
        -Math.cos(a) * o * 1.3,
        -b * o,
        -Math.sin(a) * o * 1.3,
        Math.random() < 0.5 ? 0xb070ff : 0xffe870,
        0.7,
        rr(0.4, 0.9),
        0
      );
    }
    if (Math.random() < dt * (3 + this.rage * 5)) {
      let a = new V3(hx + rr(-1, 1) * R, hy - R * 0.6, hz - 1);
      for (let i = 0; i < 4; i++) {
        const b = new V3(a.x + rr(-5, 5), a.y - rr(3, 9), a.z + rr(-3, 1));
        this.env.beam(a.clone(), b.clone(), 0.22);
        a = b;
      }
    }
    if (up < 1 && mv) for (let i = 0; i < 3; i++) puff(x + rr(-16, 16), y + rr(0, 8), z - 4, rr(5, 11), 2.4, 0x8a7a9a);
  }
  free() {
    super.free();
    this.hm.map.dispose();
    this.hm.dispose();
  }
}
const pickC = i => [0xffffff, 0xffe890, 0xffb0d0, 0xa0e0ff][i % 4];
const none = null;
export const FOES = {
  giant: [Giants, BossGiant],
  alien: [Ufos, BossShip],
  kaiju: [Cubs, BossKaiju],
  dokuro: [Parade, BossDokuro],
  tako: [Tako, none],
  tanabata: [Milky, BossPair],
  suika: [Melons, BossMelon],
  ryu: [Ryus, BossRyu],
  raibo: [Homework, BossRaibo]
};
export { ground, wv };
