// 襲来する者たち。群れ（1体ずつは軽い）と、山のような親玉
import * as THREE from './three.js';
import { GEO, MAT, model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { heightAt } from './terrain.js';
import * as FX from './fx.js';
import { sfx } from './audio.js';

const V3 = THREE.Vector3, rr = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = new V3(), S = new V3(), UP = new V3(0, 1, 0);
const mat = (x, y, z, rx, ry, rz, s, out = M) => out.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.setScalar(s));
// 戦場：まん中 (x,z) と、敵の来る向き a（0=南）。u=横、v=奥ゆき（58 が まん中）。root を回しておくので、ここでは u,v のまま組み立てる
export const arena = { on: false, x: 0, z: 0, a: 0, c: 1, s: 0, set(x, z, a) { this.x = x; this.z = z; this.a = a; this.c = Math.cos(a); this.s = Math.sin(a); } };
export const toW = (u, v) => { const w = v - 58; return [arena.x + u * arena.c + w * arena.s, arena.z - u * arena.s + w * arena.c]; }, toL = (x, z) => { x -= arena.x; z -= arena.z; return [x * arena.c - z * arena.s, x * arena.s + z * arena.c + 58]; };
const ground = (u, v) => { const [x, z] = toW(u, v); return [u, heightAt(x, z), v]; }, wv = p => { const [x, z] = toW(p.x, p.z); p.x = x; p.z = z; return p; };
const spark = (x, y, z, vx, vy, vz, ...r) => { const [a, b] = toW(x, z); FX.spark(a, y, b, vx * arena.c + vz * arena.s, vy, -vx * arena.s + vz * arena.c, ...r); }, puff = (x, y, z, ...r) => { const [a, b] = toW(x, z); FX.puff(a, y, b, ...r); }, splash = (x, z, ...r) => { const [a, b] = toW(x, z); FX.splash(a, b, ...r); };
export const lp = () => { const [x, z] = toL(B_.pl.x, B_.pl.z); return { x, y: B_.pl.y, z }; }; export const B_ = { pl: { x: 0, y: 0, z: 0 } };

/* ---------- まとめて描く ---------- */
export class Batch {                                    // 同じ形をたくさん。names は部品
  constructor(root, name, n, shadow = false) { this.ms = GEO[name].map(({ geo, mat }) => { const m = new THREE.InstancedMesh(geo, MAT[mat] || mat, n); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false; root.add(m); return m; }); this.n = n; this.c = 0; }
  begin() { this.c = 0; } add(m, c) { if (this.c < this.n) { for (const q of this.ms) { q.setMatrixAt(this.c, m); if (c) q.setColorAt(this.c, c); } this.c++; } }
  end() { for (const q of this.ms) { q.count = this.c; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; } }
  free() { for (const q of this.ms) { q.parent?.remove(q); q.dispose(); } }
}
// 骨つきの人形を、止まったポーズの軽い形にする（遠くの大群用）
const lows = {};
export function lowpoly(name, pose, phase, cell) {
  const key = name + phase; if (GEO[key]) return key; const r = new Rig(name); r.phase = phase; pose(r); r.apply(); r.root.updateMatrixWorld(true); const m = r.mesh; m.skeleton.update(); const g = m.geometry, n = g.attributes.position.count, pos = [], uv = [], id = new Int32Array(n), map = new Map(), v = new V3(), cnt = [];
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); const c = v.y > r.top - .25 ? cell * .6 : cell, k = Math.round(v.x / c) + ',' + Math.round(v.y / c) + ',' + Math.round(v.z / c) + (c === cell ? '' : 'h'); let q = map.get(k); if (q === undefined) { map.set(k, q = cnt.length); pos.push(0, 0, 0); cnt.push(0); uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } id[i] = q; pos[q * 3] += v.x; pos[q * 3 + 1] += v.y; pos[q * 3 + 2] += v.z; cnt[q]++; }
  const ix = [], I = g.index.array; for (let i = 0; i < I.length; i += 3) { const a = id[I[i]], b = id[I[i + 1]], c = id[I[i + 2]]; if (a !== b && b !== c && c !== a) ix.push(a, b, c); } cnt.forEach((c, i) => { pos[i * 3] /= c; pos[i * 3 + 1] /= c; pos[i * 3 + 2] /= c; });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setIndex(ix); o.computeVertexNormals(); GEO[key] = [{ geo: o, mat: 'p_' + name }]; return key;
}

/* ---------- 群れ ---------- */
// unit: {u,v,h(高さ),s(大きさ),sp(速さ),st:'come'|'hit'|'gone', t}。at() で狙う場所を返す
const FRONT = 104, BACK = 236;
class Mob {
  constructor(env, n) { this.env = env; this.root = env.root; this.U = []; this.B = []; this.n = n; }
  batch(name, n, sh) { const b = new Batch(this.root, name, n, sh); this.B.push(b); return b; }
  unit(o) { const q = { u: rr(-130, 130), v: rr(120, BACK), h: 0, s: 1, sp: 2, st: 'come', t: rr(0, 9), ph: rr(0, 6.28), dir: 1, ...o }; this.U.push(q); return q; }
  alive() { return this.U.filter(q => q.st === 'come' && !q.far); }
  at(q) { const [x, y, z] = ground(q.u, q.v); return wv(new V3(x, y + q.h + (q.tall || 1.5) * q.s * .6, z)); }
  hit(q) { if (q.st !== 'come') return; q.st = 'hit'; q.t = 0; const [x, y, z] = ground(q.u, q.v); this.onHit?.(q, new V3(x, y + q.h + (q.tall || 1.5) * q.s * .6, z)); }
  back(q) { q.u = rr(-130, 130); q.v = BACK + rr(0, 20); q.st = 'come'; q.t = rr(0, 9); q.dead = 0; }
  update(dt, now) {
    for (const b of this.B) b.begin();
    for (const q of this.U) {
      q.t += dt; if (q.st === 'come') { this.move(q, dt, now); q.fade = Math.min(1, (q.fade ?? 1) + dt); } else if (q.st === 'hit' && q.t > (this.dur || 1.2)) { q.st = 'gone'; q.t = 0; this.onGone?.(q); } else if (q.st === 'gone' && q.t > 1.5 && this.env.refill()) this.back(q);
      if (q.st !== 'gone') this.draw(q, dt, now);
    }
    for (const b of this.B) b.end();
  }
  move(q, dt) { q.v -= q.sp * dt; q.u += (-q.u * .5 / Math.max(20, q.v - 40)) * q.sp * dt; const lim = q.lim ?? FRONT; if (q.v < lim) { q.v = lim; if (q.t > 5) { q.t = 0; this.env.strike(q); } } }
  flee(dt) { for (const q of this.U) if (q.st === 'come') this.hit(q); }
  free() { this.B.forEach(b => b.free()); }
}
// 巨人の種類：はしる小型・ふつう・のっぽ・力持ち・大型
const GTYPE = [{ s: 2.3, sp: 9, w: 1, c: 0xffe8d8 }, { s: 3.4, sp: 6.5, w: 1.12, c: 0xe8c8b0 }, { s: 5, sp: 4.6, w: .84, c: 0xf0dcc8 }, { s: 6.4, sp: 3.8, w: 1.42, c: 0xd8a890 }, { s: 8.4, sp: 3.4, w: 1, c: 0xe0c0a8 }, { s: 11.5, sp: 2.7, w: 1.18, c: 0xc89880 }, { s: 9.6, sp: 5.4, w: .7, c: 0xf4e4d4 }];
class Giants extends Mob {
  constructor(env) {
    super(env); this.dur = 2.4; const N = env.lite ? 3 : 5;
    for (let i = 0; i < N; i++) { const T = GTYPE[2 + i % 5], q = this.unit({ T, s: T.s, sp: T.sp, tall: 1.8, u: (i - N / 2 + .5) * 30 + rr(-6, 6), v: rr(130, 190), lim: 106 + T.s * 2.4 }); q.rig = new Rig('giant'); q.rig.root.scale.set(T.s * T.w, T.s, T.s * T.w); q.rig.mesh.frustumCulled = false; const m = q.rig.mesh.material.clone(); m.color.set(T.c).multiplyScalar(1.15); q.rig.mesh.material = m; q.step = 0; this.root.add(q.rig.root); }
    this.keys = [0.4, 2, 3.6, 5.2].map(p => lowpoly('giant', r => { for (let k = 0; k < 40; k++) r.walk(.0001, 2.6, 1e9); r.walk(1, 2.4, 1e9); }, p, .11)); this.H = this.keys.map(k => this.batch(k, 29)); for (let i = 0; i < 115; i++) { const z = Math.random() ** 1.5; this.unit({ far: 1, k: i % 4, s: 2.6 + z * 12, sp: rr(.8, 1.8), u: rr(-170, 170), v: 150 + z * 120 + rr(0, 60), lim: 128 + z * 90 + rr(0, 40) }); }
  }
  onHit(q, p) { if (q.far) return; this.env.quake(.12 * Math.min(1.6, q.s / 5), p); sfx('giant', 3.4 / q.s ** .55); for (let i = 0; i < 10; i++) puff(p.x + rr(-1, 1) * q.s * .4, p.y + rr(-.5, .8) * q.s, p.z, q.s * rr(.3, .6), 1.8, 0xe8d8d0); }
  onGone(q) { if (q.far) return; q.rig.root.visible = false; const [x, y, z] = ground(q.u, q.v); for (let i = 0; i < 14; i++) puff(x + rr(-1, 1) * q.s * .8, y + rr(0, 1) * q.s * .5, z + rr(0, 1.6) * q.s, q.s * rr(.4, .8), 2.4, 0xf0e8e4); }
  draw(q, dt, now) {
    const [x, y, z] = ground(q.u, q.v); if (q.far) { const w = Math.sin(now * q.sp * 1.1 + q.ph); mat(x, y - .3 + Math.abs(w) * .1 * q.s, z, 0, Math.PI + Math.atan2(q.u, 200) * .6, w * .05, q.s); this.H[q.k].add(M); return; }
    const r = q.rig, o = r.root, old = r.phase, v = q.st === 'come' && q.v > q.lim ? q.sp : 0; o.visible = true; o.position.set(x, y, z);
    if (q.st === 'hit') { const k = ease(clamp(q.t / 1.1)); o.rotation.set(-k * 1.5, Math.PI + (q.yaw || 0), 0, 'YXZ'); o.position.y -= clamp((q.t - 1.4) / 1) * q.s * .5; r.set(POSE.float(now), 6, dt); if (!q.dead && q.t > 1.05) { q.dead = 1; this.env.quake(.3 * Math.min(1.5, q.s / 6), o.position); sfx('stomp', .9); } }
    else { o.rotation.set(0, Math.PI + (q.yaw = Math.atan2(-q.u * .4, -80) - Math.PI || 0) * 0, 0); r.walk(dt, v / q.s * 1.5, 1); if (v && Math.floor(old / Math.PI) !== Math.floor(r.phase / Math.PI)) { this.env.quake(.028 * q.s, o.position); if (Math.random() < .6) sfx('stomp', clamp(q.s / 14, .1, .6)); for (let i = 0; i < 4; i++) puff(x + rr(-1, 1) * q.s * .4, y + .3, z, q.s * .3, 1.1, 0xa89878); } if (!v) r.set(q.t < 1.4 ? { ru: -2.6 + q.t, lu: -2.4 + q.t, tx: .1 + q.t * .3 } : { ru: -.8, lu: -.8, tx: .25 }, 8, dt); r.set({ hx: .28 }, 5, dt); }
    r.apply();
  }
  back(q) { super.back(q); if (!q.far) q.rig.root.rotation.set(0, Math.PI, 0); }
  free() { super.free(); for (const q of this.U) if (q.rig) { this.root.remove(q.rig.root); q.rig.mesh.material.dispose(); } }
}
class Ufos extends Mob {
  constructor(env) { super(env); this.b = this.batch('ufo', 90); this.a = this.batch(lowpoly('alien', r => r.set(POSE.tele(0), 99, 1), 0, .045), 46); for (let i = 0; i < 90; i++) this.unit({ s: rr(.7, 2), u: rr(-130, 130), v: rr(96, 230), h: rr(14, 62), sp: rr(3, 9), lim: 96 }); for (let i = 0; i < 46; i++) this.unit({ foot: 1, s: 1, tall: 1.2, u: rr(-80, 80), v: rr(100, 230), sp: rr(1.4, 2.4), lim: 100 }); }
  move(q, dt, now) { if (q.foot) return super.move(q, dt); q.a = (q.a ?? rr(0, 6)) + dt * q.sp * .06; q.u += Math.cos(q.a) * q.sp * dt; q.v += Math.sin(q.a * 1.3) * q.sp * dt; q.u = clamp(q.u, -140, 140); q.v = clamp(q.v, 94, 240); if (Math.random() < dt * .02) this.env.strike(q); }
  onHit(q, p) { sfx(q.foot ? 'zap' : 'fall'); for (let i = 0; i < 20; i++) spark(p.x, p.y, p.z, rr(-6, 6), rr(-3, 6), rr(-6, 6), 0x90ffd0, rr(.4, 1), .3, 4); }
  draw(q, dt, now) { const [x, y, z] = ground(q.u, q.v), k = q.st === 'hit' ? q.t / this.dur || q.t : 0; if (q.foot) { mat(x, y + Math.abs(Math.sin(now * 5 + q.ph)) * .12 + k * 14, z, k * 4, Math.PI, Math.sin(now * 5 + q.ph) * .09, 1); this.a.add(M); return; } mat(x, y + q.h + Math.sin(now * 1.7 + q.ph) * .8 + k * k * 60, z, .1 + k * 6, now * .8 + q.ph, .1 + k * 3, q.s); this.b.add(M); }
}
class Cubs extends Mob {                         // 小さい怪獣（といっても9m）
  constructor(env) { super(env); this.p = ['kaiju_body', 'kaiju_jaw', 'kaiju_tail'].map(n => this.batch(n, 8)); this.l = this.batch('kaiju_leg', 16); this.a = this.batch('kaiju_arm', 16); for (let i = 0; i < 8; i++) this.unit({ s: rr(.55, 1.25), tall: 9, sp: rr(3, 5), u: (i - 3.5) * 24, v: rr(110, 210), lim: 116 }); this.dur = 2; }
  onHit(q, p) { sfx('giant', 1.5 / q.s); this.env.quake(.15, p); }
  draw(q, dt, now) { const [x, y, z] = ground(q.u, q.v), k = q.st === 'hit' ? ease(clamp(q.t / 1.2)) : 0, w = now * q.sp * .9 / q.s + q.ph; M2.compose(new V3(x, y - (q.t > 1.3 && k ? (q.t - 1.3) * 6 : 0), z), Q2.setFromEuler(E.set(-k * 1.35, Math.PI, Math.sin(w) * .05, 'YXZ')), new V3(q.s, q.s, q.s)); drawKaiju(M2, w, .15 + .1 * Math.sin(now * 2), (n, m) => (n < 3 ? this.p[n] : n === 3 ? this.l : this.a).add(m)); }
}
const K = new THREE.Matrix4(), K2 = new THREE.Matrix4();
export function drawKaiju(base, w, jaw, put) {
  put(0, base); mat(0, 8.5, 1.3, jaw, 0, 0, 1, K); put(1, K2.multiplyMatrices(base, K)); mat(0, 3.75, -1.15, 0, Math.sin(w * .5) * .28, 0, 1, K); put(2, K2.multiplyMatrices(base, K));
  for (const s of [-1, 1]) { mat(s * 1.05, 3.95, -.1, -Math.sin(w) * s * .42, 0, 0, 1, K); put(3, K2.multiplyMatrices(base, K)); mat(s * 1.55, 6.85, .4, Math.sin(w) * s * .3 - .2, s * -.15, 0, 1, K); put(4, K2.multiplyMatrices(base, K)); }
}
class Hornets extends Mob {
  constructor(env) { super(env); this.b = this.batch('hornet', 110); this.w = [1, -1].map(() => this.batch('hornetwing', 110)); MAT.wing.side = THREE.DoubleSide; this.dur = 1.6; for (let i = 0; i < 110; i++) this.unit({ s: rr(.8, 1.7), tall: .2, ring: rr(6, 60), h: rr(2, 26), a: rr(0, 6.28), sp: rr(9, 17), cu: rr(-70, 70), cv: rr(100, 190) }); }
  move(q, dt, now) {
    if (q.dive) { const p = lp(); const [tx, tz] = [p.x, p.z], [x, , z] = ground(q.u, q.v); const d = Math.hypot(tx - x, tz - z); q.dv = (q.dv || 0) + dt; q.u += (tx - x) / Math.max(1, d) * 11 * dt; q.v += (tz - z) / Math.max(1, d) * 11 * dt; q.h += (1.5 + Math.sin(now * 6) * .3 - q.h) * dt * 2.5; if (d < 1.1) { this.env.sting(q); q.dive = 0; } if (q.dv > 9) q.dive = q.dv = 0; return; }
    q.a += q.sp / q.ring * dt; const tu = q.cu + Math.cos(q.a) * q.ring, tv = q.cv + Math.sin(q.a) * q.ring * .6; q.pu = q.u; q.pv = q.v; q.u += (tu - q.u) * Math.min(1, dt * 1.4); q.v += (tv - q.v) * Math.min(1, dt * 1.4); q.hh ??= q.h; q.h += (q.hh + Math.sin(now * 1.3 + q.ph) * 3 - q.h) * dt; 
  }
  onHit(q, p) { if (Math.random() < .5) sfx('miss'); q.dive = 0; }
  draw(q, dt, now) { const [x, y, z] = ground(q.u, q.v), k = q.st === 'hit' ? q.t : 0, ry = q.dive ? Math.atan2(lp().x - x, lp().z - z) : Math.atan2(q.u - (q.pu ?? q.u), q.v - (q.pv ?? q.v)); mat(x, y + q.h - k * k * 5 + (k ? 0 : Math.sin(now * 7 + q.ph) * .12), z, k * 5, ry, k * 3, q.s, M2); this.b.add(M2); [1, -1].forEach((s, i) => { mat(s * .16, .38, 0, 0, 0, s * (Math.sin(now * 90 + q.ph) * .7 + .15), 1, K); K.scale(S.set(s, 1, 1)); this.w[i].add(K.premultiply(M2)); }); }
  }
class Tripods extends Mob {
  constructor(env) { super(env); const n = this.n = 24; this.b = this.batch('mecha_body', n, true); this.p = this.batch('mecha_up', n * 3); this.l = this.batch('mecha_low', n * 3); this.dur = 1.7; for (let i = 0; i < n; i++) this.unit({ s: rr(.8, 1.9), tall: 7, sp: rr(2.6, 4.4), u: rr(-120, 120), v: rr(100, 230), lim: rr(104, 130) }); }
  onHit(q, p) { sfx('zap'); for (let i = 0; i < 26; i++) spark(p.x, p.y, p.z, rr(-7, 7), rr(-2, 9), rr(-7, 7), i % 2 ? 0x90c8ff : 0xffc060, rr(.4, 1.1), .28, 9); }
  onGone(q) { const [x, y, z] = ground(q.u, q.v); this.env.quake(.08, { x, z }); for (let i = 0; i < 8; i++) puff(x + rr(-3, 3), y + rr(0, 2), z + rr(-3, 3), rr(1.5, 3), 2, 0x3a3634); }
  draw(q, dt, now) {
    const [x, y, z] = ground(q.u, q.v), k = q.st === 'hit' ? ease(clamp(q.t / 1.3)) : 0, w = now * q.sp * .9 / q.s + q.ph, H = 5.6 * (1 - k * .82); mat(x, y + (H + Math.sin(w * 2) * .15) * q.s, z, k * .5 + .1, Math.PI, Math.sin(w) * .06 + k * .3, q.s, M2); this.b.add(M2);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, st = Math.max(0, Math.sin(w + i * 2.094)), up = .15 + st * .25 - k * .6; mat(Math.sin(a) * .9, -.3, Math.cos(a) * .9, up, a, 0, 1, K); this.p.add(K2.multiplyMatrices(M2, K)); K.multiply(mat(0, 2.1, 1.0, -up + .05 - k * .9, 0, 0, 1.28)); this.l.add(K2.multiplyMatrices(M2, K)); }
    if (!k && Math.random() < dt * .3) { const p = new V3(x, y + H * q.s, z); this.env.tracer(p); }
  }
}
class Parade extends Mob {                      // がいこつの行列と、ひとだま
  constructor(env) { super(env); this.b = this.batch('gaikotsu', 210); for (let i = 0; i < 210; i++) { const l = i % 6; this.unit({ s: rr(1.6, 2.8), tall: 1.7, sp: rr(1.4, 2.2), u: (l - 2.5) * 17 + rr(-5, 5), v: rr(100, 236), lim: rr(98, 108) }); } }
  onHit(q, p) { for (let i = 0; i < 12; i++) spark(p.x, p.y, p.z, rr(-1, 1), rr(1, 4), rr(-1, 1), 0xffd890, rr(.8, 1.8), .2, -1.5); }
  draw(q, dt, now) { const [x, y, z] = ground(q.u, q.v), w = Math.sin(now * 5 + q.ph), k = q.st === 'hit' ? q.t / 1.2 : 0; mat(x, y + Math.abs(w) * .09 * q.s + k * 3, z, .06, Math.PI, w * .1, q.s * (1 - k)); this.b.add(M); if (Math.random() < dt * .9) spark(x + rr(-1, 1), y + rr(1.5, 5), z, rr(-.3, .3), rr(.2, .8), 0, 0x4a90ff, rr(.8, 1.6), rr(.4, .9), -.3); }
}
class Rocks extends Mob {                       // 降ってくる隕石
  constructor(env) { super(env); this.b = this.batch('meteor', 26); this.dur = .5; for (let i = 0; i < 26; i++) this.drop(this.unit({ s: 1, tall: 0 }), rr(0, 1)); }
  drop(q, k = 0) { q.tu = rr(-150, 150); q.tv = rr(110, 300); q.T = rr(3.5, 6); q.k = k; q.s = rr(1.6, 5); q.du = rr(-60, 60); q.t = 0; q.v = 200; return q; }
  move(q, dt) { q.k += dt / q.T; const r = 1 - q.k; q.u = q.tu + q.du * r; q.v = q.tv + 90 * r; q.h = 230 * r; if (q.k >= 1) { const [x, y, z] = ground(q.u, q.v); this.env.quake(.05 * q.s, { x, z }); if (Math.random() < .5) sfx('boom', .35); for (let i = 0; i < 9; i++) puff(x + rr(-3, 3), y + rr(0, 4), z + rr(-3, 3), rr(2, 5), 2.4, i % 3 ? 0x5a4038 : 0xe08040); for (let i = 0; i < 26; i++) spark(x, y + 1, z, rr(-14, 14), rr(6, 24), rr(-14, 14), 0xff9040, rr(.6, 1.4), .7, 14); this.drop(q); } }
  back(q) { q.st = 'come'; this.drop(q); }
  onHit(q, p) { sfx('boom', .5); for (let i = 0; i < 40; i++) spark(p.x, p.y, p.z, rr(-24, 24), rr(-16, 24), rr(-24, 24), i % 2 ? 0xffd080 : 0xff7030, rr(.6, 1.5), .9, 6, .6); }
  draw(q, dt, now) { if (q.st === 'hit') return; const [x, y, z] = ground(q.u, q.v); mat(x, y + q.h, z, now * 1.4 + q.ph, q.ph, now, q.s); this.b.add(M); for (let i = 0; i < 2; i++) spark(x + rr(-1, 1) * q.s * .5, y + q.h + q.s, z + rr(0, 2), 0, 7, 9, i ? 0xff8030 : 0xffd070, rr(.3, .8), q.s * rr(.8, 1.3), 0); }
}
class Army extends Mob {                        // 影の兵。いちめんに
  constructor(env) { super(env); this.b = this.batch('kage', 330); for (let i = 0; i < 330; i++) { const side = i % 5 === 0 ? 1 : 0; this.unit({ s: rr(1.1, 1.6), tall: 1.8, sp: rr(1.3, 2.4), u: side ? (i % 2 ? 1 : -1) * rr(40, 90) : rr(-90, 90), v: side ? rr(80, 120) : rr(100, 230), lim: rr(94, 112) }); } this.dur = .9; }
  onHit(q, p) { if (Math.random() < .5) for (let i = 0; i < 5; i++) spark(p.x + rr(-.3, .3), p.y + rr(-1, 1), p.z, rr(-.5, .5), rr(1, 3), rr(-.5, .5), 0xffe0a0, rr(.4, 1), .16, -1); puff(p.x, p.y, p.z, 1.3, 1, 0x0c0810); }
  back(q) { q.st = 'come'; q.u = rr(-100, 100); q.v = rr(110, 236); q.t = 0; q.fade = 0; }
  draw(q, dt, now) { const [x, y, z] = ground(q.u, q.v), w = Math.sin(now * 4.4 + q.ph), k = q.st === 'hit' ? q.t / .9 : 0; mat(x, y + Math.abs(w) * .06 - k * .2 - (1 - (q.fade ?? 1)) * 2.4, z, .05, Math.PI + clamp(q.u * .01, -.6, .6), w * .06, q.s); M.scale(S.set(1 - k * .8, 1 + k * .7, 1 - k * .8)); this.b.add(M); }
}

/* ---------- 首・足：ふしをつないで、うねらせる ---------- */
export class Chains {
  constructor(root, seg, n, m, size) { this.b = new Batch(root, seg, n * m); this.n = n; this.m = m; this.size = size; }
  // f(i, s) → V3（根もと s=0、先 s=1）。w(s)=太さ
  draw(f, w, each) {
    this.b.begin(); const X = new V3(), Y = new V3(), Z = new V3(), F = new V3(0, 0, -1), a = new V3(), c = new V3();
    for (let i = 0; i < this.n; i++) for (let j = 0; j < this.m; j++) { const s = (j + .5) / this.m; a.copy(f(i, s - .5 / this.m)); c.copy(f(i, s + .5 / this.m)); Y.copy(c).sub(a); const L = Y.length() || 1; Y.divideScalar(L); X.crossVectors(Y, F).normalize(); Z.crossVectors(X, Y); const r = w(s, i); if (r <= 0) continue; M.makeBasis(X.multiplyScalar(r), Y.multiplyScalar(L * .98), Z.multiplyScalar(r)); M.setPosition(a.add(c).multiplyScalar(.5)); this.b.add(M); }
    this.b.end();
  }
  free() { this.b.free(); }
}
const bezier = (a, b, c, d, t, o = new V3()) => { const k = 1 - t; return o.set(0, 0, 0).addScaledVector(a, k * k * k).addScaledVector(b, 3 * k * k * t).addScaledVector(c, 3 * k * t * t).addScaledVector(d, t * t * t); };
class Heads extends Mob {                       // ヤマタノオロチ
  constructor(env) {
    super(env); this.dur = 1e9; this.g = new THREE.Group(); this.root.add(this.g); this.c = new Chains(this.g, 'orochi_seg', 8, 30, 1); this.h = Array.from({ length: 8 }, () => { const h = model('orochi_head', this.g), j = model('orochi_jaw', h); j.position.set(0, -.28, -.1); h.userData.j = j; h.scale.setScalar(3.4); return h; });
    for (let i = 0; i < 8; i++) this.unit({ i, s: 1, u: (i - 3.5) * 15, v: 132 + Math.abs(i - 3.5) * 5, up: 0, sleep: 0, hp: 3, delay: i * .55 }); this.B0 = new V3(); this.rise = 0;
  }
  pts(q, now) { const [bx, by, bz] = ground((q.i - 3.5) * 6.5, 170), t = now * .7 + q.ph, up = q.up, sl = q.sleep, [hx, hy, hz] = ground(q.u + Math.sin(t) * 5, q.v + Math.cos(t * .8) * 4 - sl * 14); const H = hy + (22 + 6 * Math.sin(t * 1.3 + q.i) + (q.i % 3) * 5) * (1 - sl) * up + 2.6 + (1 - up) * -26; q.p ??= [0, 1, 2, 3].map(() => new V3()); q.p[0].set(bx, by - 8, bz); q.p[1].set(bx * .7 + hx * .3, by + 46 * up * (1 - sl * .55), bz + 14); q.p[2].set(hx + Math.cos(t) * 6, H + 16 * (1 - sl) * up, hz + 24); q.p[3].set(hx, H - (q.bite || 0) * (H - hy - 4), hz - (q.bite || 0) * 22); return q.p; }
  at(q) { return wv((q.p ? q.p[3] : new V3(...ground(q.u, q.v))).clone()); }
  hit(q) { if (q.st !== 'come' || q.sleep > .5) return; q.hp--; q.gulp = 1; sfx('eat'); if (q.hp <= 0) { q.drop = 1; q.hp = 3; q.nap = this.env.refill() ? rr(9, 15) : 1e9; } }
  alive() { const a = this.U.filter(q => q.sleep < .4); return a.length ? a : this.U; }
  flee() { this.U.forEach(q => { q.drop = 1; q.nap = 1e9; }); }
  update(dt, now) {
    this.rise += dt; for (const q of this.U) { q.u0 ??= q.u; q.v0 ??= q.v; { const k = Math.min(1, dt * (q.goal ? 3.4 : 1)), G = q.goal || [q.u0, q.v0]; q.u += (G[0] - q.u) * k; q.v += (G[1] - q.v) * k; } q.t += dt; q.up += ((this.rise > q.delay ? 1 : 0) - q.up) * dt * .9; if (q.drop) { q.sleep = Math.min(1, q.sleep + dt * .7); q.nap -= dt; if (q.nap < 0) q.drop = 0; } else q.sleep = Math.max(0, q.sleep - dt * .5); q.gulp = Math.max(0, (q.gulp || 0) - dt); q.bite = q.bt > 0 ? Math.sin(Math.PI * clamp(1 - (q.bt -= dt) / 1.2)) : 0; this.pts(q, now); }
    this.c.draw((i, s) => bezier(...this.U[i].p, Math.min(1, s), new V3()), s => 3.1 * (1 - s * .42) * (s > .97 ? .8 : 1));
    this.U.forEach((q, i) => { const h = this.h[i], a = bezier(...q.p, .93, P.clone()), b = q.p[3]; h.position.copy(b); const y = Math.atan2(b.x - a.x, b.z - a.z), pl = lp(); let w = Math.atan2(pl.x - b.x, pl.z - b.z); h.rotation.set(q.sleep > .3 ? .15 : .35 + Math.sin(now + i) * .12 + q.bite * .5, w + Math.sin(now * .6 + i) * .25, 0, 'YXZ'); h.userData.j.rotation.x = .1 + (1 - q.sleep) * (.35 + .25 * Math.sin(now * 1.4 + i * 2) + q.gulp * .4 + q.bite * .4); if (q.sleep > .8 && Math.random() < dt) puff(b.x, b.y + 4, b.z, 1.4, 1.8, 0xc8d8e8); });
  }
  free() { this.c.free(); this.root.remove(this.g); }
}
class Tako extends Mob {
  constructor(env) { super(env); this.g = new THREE.Group(); this.root.add(this.g); this.c = new Chains(this.g, 'tako_seg', 8, 36, 1); this.head = model('tako_head', this.g); this.rise = 0; for (let i = 0; i < 8; i++) this.unit({ i, u: (i - 3.5) * 17 + (i % 2 ? 4 : -4), v: 82 + (i % 3) * 7, hp: 3, cur: 0, cool: 0 }); this.lift = 0; }
  pts(q, now) { const up = ease(clamp(this.rise / 3 - q.i * .12)), t = now * .9 + q.ph, L = this.lift, [bx, by, bz] = ground((q.i - 3.5) * 4, 114), [hx, hy, hz] = ground(q.u, q.v), c = q.cur, sl = q.slam || 0; q.p ??= [0, 1, 2, 3].map(() => new V3()); q.p[0].set(bx, by - 4 + L, bz); q.p[1].set(bx * .4 + hx * .6, by + (34 + (q.i % 3) * 8) * up * (1 - c * .6) + L, bz + 4); q.p[2].set(hx + Math.sin(t) * 9, hy + (52 - (q.i % 3) * 7) * up * (1 - c * .75) * (1 - sl * .5) + L, hz + 6 + Math.cos(t) * 5); q.p[3].set(hx + Math.sin(t * 1.3 + 1) * 13 * (1 - sl), hy + ((24 + 12 * Math.sin(t * .9)) * (1 - sl) * up * (1 - c * .8) + 1.4) + (1 - up) * -20 + L * .8, hz - 12 + Math.cos(t * .7) * 9 - sl * 9); return q.p; }
  at(q) { return wv(q.p ? bezier(...q.p, .85, new V3()) : new V3(...ground(q.u, q.v))); }
  hit(q) { q.hp--; q.jolt = 1; if (Math.random() < .5) sfx('splash'); if (q.hp <= 0) { q.hp = 3; q.cool = this.env.refill() ? 7 : 1e9; } }
  alive() { const a = this.U.filter(q => q.cool <= 0); return a.length ? a : this.U; }
  flee() { this.out = true; }
  update(dt, now) {
    this.rise += dt; if (this.out) this.lift += dt * (8 + this.lift * 1.1); for (const q of this.U) { q.u0 ??= q.u; q.v0 ??= q.v; { const k = Math.min(1, dt * (q.goal ? 3.4 : 1)), G = q.goal || [q.u0, q.v0]; q.u += (G[0] - q.u) * k; q.v += (G[1] - q.v) * k; } q.cool -= dt; q.cur += ((q.cool > 0 ? 1 : 0) - q.cur) * dt * 2; if (q.sl > 0) { q.sl -= dt; q.slam = Math.sin(Math.PI * clamp(1 - q.sl / 1.6)) ** .7; } else q.slam = 0; this.pts(q, now); }
    this.c.draw((i, s) => { const o = bezier(...this.U[i].p, Math.min(1, s), new V3()); o.x += Math.sin(s * 9 - now * 2.4 + i) * s * 2.2; return o; }, s => 3.0 * (1 - s) ** .72 + .22);
    const [x, y, z] = ground(0, 116), up = ease(clamp(this.rise / 3.4)), b = Math.sin(now * 1.6); this.head.position.set(x, y - 22 + up * 20 + b * .5 + this.lift, z); this.head.rotation.set(.14 + b * .02, 0, Math.sin(now * .7) * .05); this.head.scale.set(3.7 - b * .06, 3.7 + b * .1, 3.7 - b * .06); this.head.rotation.y = Math.PI;
    if (this.rise < 4 && Math.random() < .5) splash(x + rr(-30, 30), z + rr(-20, 10), 3, y);
  }
  free() { this.c.free(); this.root.remove(this.g); }
}

/* ---------- 親玉 ---------- */
// go: 0（まだ見えない）→1（目の前）。down: 倒れる・去る 0→1
class Boss {
  constructor(env, u, v) { this.env = env; this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; env.root.add(this.g); this.u = u; this.v = v; this.go = 0; this.want = 0; this.down = 0; this.flash = 0; this.t = 0; }
  aim() { return wv(new V3(this.g.position.x, this.g.position.y + this.H, this.g.position.z)); }
  hit() { this.flash = 1; } free() { this.env.root.remove(this.g); }
  update(dt, now) { this.t += dt; this.go += clamp(this.want - this.go, -dt * .4, dt * .22); this.flash = Math.max(0, this.flash - dt * 2); this.step(dt, now, this.go, this.down); }
}
class BossGiant extends Boss {
  constructor(env) { super(env, 0, 200); this.r = new Rig('giant'); this.r.root.scale.setScalar(34); this.r.mesh.frustumCulled = false; this.r.mesh.castShadow = false; this.g.add(this.r.root); this.H = 44; }
  step(dt, now, k, d) { const v = this.v - 52 * k, [x, y, z] = ground(this.u, v), old = this.r.phase, mv = this.want > this.go; this.g.position.set(x, y - (1 - k) * 52 - ease(clamp(d * 1.4 - .5)) * 30, z); this.g.rotation.set(-ease(clamp(d * 1.6)) * 1.1, Math.PI, Math.sin(now * .5) * .02); this.r.walk(dt, mv ? .9 : 0, 1.3); if (!mv) this.r.set({ ...POSE.idle(now * .4), lu: -.35 + Math.sin(now * .6) * .1, ru: -.3, lf: -.6, rf: -.5, tx: .22, hx: .3 }, 2, dt); if (d) this.r.set(POSE.float(now * .3), 3, dt); this.r.apply(); if (mv && Math.floor(old / Math.PI) !== Math.floor(this.r.phase / Math.PI)) { this.env.quake(.6, this.env.player()); sfx('stomp', 1); } if (Math.random() < dt * (6 + d * 40)) puff(x + rr(-14, 14), this.g.position.y + rr(10, 58), z - 6, rr(7, 13), 3.4, 0xe8d0c8); }
}
class BossShip extends Boss {
  constructor(env) { super(env, 0, 178); this.m = model('mothership', this.g); this.H = 0; this.m.scale.setScalar(1.7); }
  step(dt, now, k, d) { const [x, y, z] = ground(this.u, this.v - 30 * k); this.g.position.set(x + Math.sin(now * .3) * 3, y + 150 - 84 * k + Math.sin(now * .5) * 1.6 + d * d * 400, z + d * d * 900); this.g.rotation.set(.12 + Math.sin(d * 40) * .2 * (d < .6 ? 1 : 0), 0, Math.sin(now * .4) * .03); this.m.rotation.y = now * (.08 + d * 2); if (d) this.g.scale.setScalar(Math.max(.02, 1 - d)); }
}
class BossKaiju extends Boss {
  constructor(env) { super(env, -4, 206); this.p = []; const add = (n, i) => { const m = model(n, this.g); m.matrixAutoUpdate = false; m.children.forEach(c => { c.frustumCulled = false; c.castShadow = false; }); (this.p[i] ||= []).push(m); }; add('kaiju_body', 0); add('kaiju_jaw', 1); add('kaiju_tail', 2); add('kaiju_leg', 3); add('kaiju_leg', 3); add('kaiju_arm', 4); add('kaiju_arm', 4); this.H = 44; this.ray = 0; this.w = 0; this.I = new THREE.Matrix4(); }
  mouth() { return wv(new V3(0, 8.6, 2.6).multiplyScalar(5.6).applyQuaternion(this.g.quaternion).add(this.g.position)); }
  step(dt, now, k, d) { const mv = this.want > this.go, [x, y, z] = ground(this.u, this.v - 40 * k), ow = this.w; if (mv) this.w += dt * 1.5; this.g.position.set(x, y - (1 - k) * 58 - ease(clamp(d * 1.5 - .6)) * 26, z); this.g.scale.setScalar(5.6); this.g.rotation.set(ease(clamp(d * 1.5)) * .5 + .02 * Math.sin(now), Math.PI + Math.sin(now * .35) * .16, Math.sin(this.w) * .035 + ease(clamp(d * 1.5)) * .9); const n = [0, 0, 0, 0, 0]; drawKaiju(this.I, this.w + Math.sin(now * .8) * .15, .2 + this.ray * .45 + Math.max(0, Math.sin(now * .9)) * .12, (i, m) => { const o = this.p[i][n[i]++]; o.matrix.copy(m); }); if (mv && Math.floor(ow / Math.PI) !== Math.floor(this.w / Math.PI)) { this.env.quake(.65, this.env.player()); sfx('stomp', 1); } MAT.spine.emissiveIntensity = this.ray * 3.2 + .25 + .15 * Math.sin(now * 3); }
}
class BossQueen extends Boss {
  constructor(env) { super(env, 0, 196); this.b = model('hornet', this.g); this.w = [1, -1].map(s => { const w = model('hornetwing', this.g); w.scale.x = s; w.position.set(s * .16, .38, 0); return w; }); this.H = 0; this.g.scale.setScalar(15); }
  step(dt, now, k, d) { const [x, y, z] = ground(this.u + Math.sin(now * .5) * 26, this.v - 52 * k); this.g.position.set(x, y + 16 + 22 * k + Math.sin(now * 1.7) * 3 + (1 - k) * -30 + d * d * 220, z + d * d * 260); this.g.rotation.set(-.12, Math.PI + Math.cos(now * .5) * -.35 + d * 9, 0); const f = Math.sin(now * 70) * .75 + .15; this.w[0].rotation.z = f; this.w[1].rotation.z = -f; }
}
class BossFort extends Boss {
  constructor(env) { super(env, 0, 222); this.b = model('fortress', this.g); this.b.scale.setScalar(1.75); this.b.rotation.y = 0; this.L = Array.from({ length: 6 }, (_, i) => { const u = model('mecha_up', this.g), l = model('mecha_low', u); u.scale.setScalar(8); l.position.set(0, 2.1, 1); u.rotation.order = 'YXZ'; return [u, l, i]; }); this.H = 0; this.w = 0; }
  step(dt, now, k, d) { const mv = this.want > this.go, [x, y, z] = ground(this.u, this.v - 44 * k); if (mv) this.w += dt * 1.6; const drop = ease(clamp(d * 1.6)); this.g.position.set(x, y + 30 - (1 - k) * 40 - drop * 25 + Math.sin(this.w * 2) * .7, z); this.g.rotation.set(.06 + drop * .16, Math.PI, drop * .12); for (const [u, l, i] of this.L) { const a = (i + .5) / 6 * 6.283, st = Math.max(0, Math.sin(this.w + i * 2.1)) * (mv ? 1 : 0); u.position.set(Math.sin(a) * 20, -3, Math.cos(a) * 20); u.rotation.set(.35 + st * .2 - drop * .7, a, 0); l.rotation.x = -.35 - st * .2 - drop * .7; } if (mv && Math.sin(this.w * 2) > .97) this.env.quake(.4, this.env.player()); if (d > .1 && Math.random() < dt * 20) puff(x + rr(-20, 20), this.g.position.y + rr(-6, 16), z - 18, rr(5, 9), 3, 0x2a2624); }
}
class BossDokuro extends Boss {
  constructor(env) { super(env, 2, 196); this.g.scale.setScalar(6.2); model('ribcage', this.g); this.sk = model('skull', this.g); this.sk.position.set(0, 6.9, .1); this.sk.scale.setScalar(1.25); this.j = model('skulljaw', this.sk); this.j.position.set(0, -.12, .02); this.A = [1, -1].map(s => { const a = model('bonearm', this.g), h = model('bonehand', a); a.position.set(s * 1.75, 5.4, .1); h.position.y = -3; h.scale.setScalar(1.25); a.rotation.order = h.rotation.order = 'YXZ'; return [a, h, s]; }); this.H = 40; this.g.traverse(o => { if (o.isMesh) o.castShadow = false; }); }
  step(dt, now, k, d) { const [x, y, z] = ground(this.u, this.v - 34 * k); this.g.position.set(x, y - 8 - (1 - k) * 56 + d * 30, z); this.g.rotation.set(.3 + Math.sin(now * .7) * .04, Math.PI + Math.sin(now * .3) * .12, 0); this.sk.rotation.set(-.12 + Math.sin(now * .9) * .07, Math.sin(now * .5) * .3, Math.sin(now * 1.1) * .08); this.j.rotation.x = .1 + Math.max(0, Math.sin(now * 7)) * .22 * (Math.sin(now * .8) > .2 ? 1 : .2); for (const [a, h, s] of this.A) { const w = Math.sin(now * .8 + s); a.rotation.set(-1.25 + w * .3, s * .35, s * .12); h.rotation.set(-.35 - w * .35, 0, 0); } if (d) this.g.scale.setScalar(6.2 * (1 - d * .5)); if (Math.random() < dt * (10 + d * 60)) spark(x + rr(-16, 16), y + rr(4, 46), z - 5, 0, rr(2, 6), 0, d ? 0xffe0a0 : 0x5aa0ff, rr(1, 2.4), rr(1, 2.4), -1); }
}
class BossMeteor extends Boss {
  constructor(env) { super(env, 0, 330); this.m = model('meteor', this.g); this.m.children.forEach(c => { c.material = MAT.meteor.clone(); c.material.fog = false; c.castShadow = false; }); this.H = 0; const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 20, 64, 64, 64); r.addColorStop(0, '#ffb060'); r.addColorStop(.35, '#ff6a2090'); r.addColorStop(1, '#0000'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); this.g.add(this.halo); }
  step(dt, now, k, d) { const z0 = 330, h = 330 - 175 * k - (this.fall || 0) * 40, s = 62 + 26 * k; this.g.visible = d < .1; this.g.position.set(0, h, z0 - 40 * k); this.m.scale.setScalar(s * (1 + this.flash * .03)); this.m.rotation.set(now * .06, now * .04, 0); this.halo.scale.setScalar(s * (3.1 + .15 * Math.sin(now * 5))); for (let i = 0; i < 3 && d < .1; i++) { const a = rr(0, 6.28); spark(Math.cos(a) * s * .7, h + Math.sin(a) * s * .7, z0 - 60, Math.cos(a) * 12, 26, 30, i ? 0xff7028 : 0xffc060, rr(.8, 1.6), rr(5, 10), 0); } }
}
class BossKage extends Boss {
  constructor(env) { super(env, 0, 200); this.b = model('kageking', this.g); this.A = [1, -1].map(s => { const a = model('kagearm', this.g); a.position.set(s * 2.4, 6.6, 0); a.rotation.order = 'YXZ'; return [a, s]; }); this.g.scale.setScalar(5); this.H = 34; this.g.traverse(o => { if (o.isMesh) o.castShadow = false; }); }
  step(dt, now, k, d) { const [x, y, z] = ground(this.u, this.v - 42 * k); this.g.position.set(x, y - 4 - (1 - k) * 52, z); this.g.rotation.set(.1 + Math.sin(now * .5) * .03, Math.PI, Math.sin(now * .4) * .04); this.g.scale.set(5 * (1 - d * .8), 5 * (1 + d * .6), 5 * (1 - d * .8)); for (const [a, s] of this.A) a.rotation.set(-.5 + Math.sin(now * .6 + s) * .35, s * .3, s * (.35 + .15 * Math.sin(now * .5))); if (Math.random() < dt * 14) puff(x + rr(-18, 18), y + rr(0, 14), z - 6, rr(5, 10), 3, 0x0a060c); }
}
const none = null;
export const FOES = {
  giant: [Giants, BossGiant], alien: [Ufos, BossShip], kaiju: [Cubs, BossKaiju], hornet: [Hornets, BossQueen], mecha: [Tripods, BossFort], dokuro: [Parade, BossDokuro], meteor: [Rocks, BossMeteor], orochi: [Heads, none], tako: [Tako, none], shadow: [Army, BossKage]
};
export { ground, wv };
