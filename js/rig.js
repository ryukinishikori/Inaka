// 骨の入った人物（assets/people/*.glb）を、角度の数字だけで動かす
import * as THREE from './three.js';
import { PEOPLE } from './assets.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const Q = THREE.Quaternion, V = THREE.Vector3, X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1);
const CH = 'lt ls rt rs lo2 ro2 lu lf ru rf lo ro li ri tx ty tz hx hy hz y px py pz'.split(' '), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const q1 = new Q(), q2 = new Q(), q3 = new Q(), E = new THREE.Euler();
// 角度の意味：t=もも s=ひざ u=上腕 f=ひじ（l左 r右）、o=外へ開く i=内へひねる、t=胴 h=頭 p=腰。前へ動かすとマイナス
export class Rig {
  constructor(name, { shadow = true } = {}) {
    const src = PEOPLE[name]; this.root = clone(src); this.b = {}; this.c = {}; this.phase = Math.random() * 6; this.over = {};
    for (const k of CH) this.c[k] = 0;
    this.root.updateMatrixWorld(true); const inv = new Q(), P = {};
    this.root.traverse(o => {
      if (o.isBone) { const w = o.getWorldQuaternion(new Q()), pw = o.parent.getWorldQuaternion(new Q()); this.b[o.name] = { o, w, pi: pw.invert() }; P[o.name] = o.getWorldPosition(new V()); }
      if (o.isMesh) { o.castShadow = shadow; o.receiveShadow = true; o.boundingSphere = new THREE.Sphere(new V(0, .9, 0), 1.6); this.mesh = o; }
    });
    this.rest = P; this.poles = {}; this.arm = {};
    for (const [s, g] of [['l', 1], ['r', -1]]) {
      const du = P['lowerarm_' + s].clone().sub(P['upperarm_' + s]).normalize(), dl = P['hand_' + s].clone().sub(P['lowerarm_' + s]).normalize();
      const A = new Q().setFromUnitVectors(du, new V(g * .13, -1, 0).normalize()), R = new Q().setFromUnitVectors(dl.applyQuaternion(A), new V(g * .03, -1, .16).normalize());
      const RA = R.clone().multiply(A); this.arm[s] = { A, Ai: A.clone().invert(), RA };
      const h = new THREE.Group(); h.quaternion.copy(this.b['hand_' + s].w).invert().multiply(RA.clone().invert());   // 腕をおろしたとき、まっすぐ立つ手の座標
      h.position.set(0, -.07, .015).applyQuaternion(h.quaternion); this.b['hand_' + s].o.add(h); this['hand' + s.toUpperCase()] = h;
    }
    const L = (a, b) => P[a].distanceTo(P[b]); this.L1 = L('thigh_l', 'calf_l'); this.L2 = L('calf_l', 'foot_l'); this.hip = this.b.pelvis.o.position.clone(); this.hipP = this.b.pelvis.o.parent.getWorldQuaternion(new Q()).invert(); this.top = P.head.y;
  }
  set(o, k, dt) { for (const n in o) this.c[n] = damp(this.c[n], o[n], k, dt); }
  bone(n, d) { const b = this.b[n]; if (b) b.o.quaternion.copy(b.pi).multiply(d).multiply(b.w); }
  // y: 足が地面につくように自動。seat を渡すと、その高さに腰をおろす
  apply(seat = null) {
    const c = this.c, e = (x, y, z) => q1.setFromEuler(E.set(x, y, z, 'YXZ'));
    this.bone('pelvis', e(c.px, c.py, c.pz)); for (const n of ['spine_01', 'spine_02', 'spine_03']) this.bone(n, e(c.tx / 3, c.ty / 3, c.tz / 3));
    this.bone('neck_01', e(c.hx * .4, c.hy * .4, c.hz * .4)); this.bone('head', e(c.hx * .6, c.hy * .6, c.hz * .6));
    for (const [s, t, k, o] of [['l', c.lt, c.ls, c.lo2], ['r', c.rt, c.rs, -c.ro2]]) { this.bone('thigh_' + s, e(t, 0, o)); this.bone('calf_' + s, e(k, 0, 0)); this.bone('foot_' + s, e(-(t + k + c.px) * .75, 0, 0)); }
    for (const [s, g, u, f, o, i] of [['l', 1, c.lu, c.lf, c.lo, c.li], ['r', -1, c.ru, c.rf, c.ro, c.ri]]) {
      const a = this.arm[s]; q2.setFromAxisAngle(X, u).multiply(q3.setFromAxisAngle(Z, g * o)).multiply(q3.setFromAxisAngle(Y, -g * i)).multiply(a.A); this.bone('upperarm_' + s, q2);
      q2.copy(a.Ai).multiply(q3.setFromAxisAngle(X, f)).multiply(a.RA); this.bone('lowerarm_' + s, q2);
    }
    const ext = (t, s) => this.L1 * Math.cos(t + c.px) + this.L2 * Math.cos(t + s + c.px), y = seat !== null ? seat - this.hip.y + .09 : Math.max(ext(c.lt, c.ls), ext(c.rt, c.rs)) - this.L1 - this.L2;
    this.b.pelvis.o.position.copy(this.hip).add(new V(0, y + c.y, 0).applyQuaternion(this.hipP));
  }
  /* 手足の先を決めた場所に届かせる（座標は、この人の足もとが原点・前が +z）
     relax: 肩や腰の向きは apply() で決めたものを使う */
  reach(up, low, end, target, pole, off = 0) {
    const W = n => { const o = this.b[n].o; o.updateWorldMatrix(true, false); return this.root.worldToLocal(o.getWorldPosition(new V())); };
    const A = W(up), R0 = this.rest, a = R0[up].distanceTo(R0[low]), b = R0[low].distanceTo(R0[end]) + off, d = target.clone().sub(A), L = Math.min(d.length(), (a + b) * .998); d.normalize();
    const n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), ca = (a * a + L * L - b * b) / (2 * a * L), mid = A.clone().addScaledVector(d, a * ca).addScaledVector(n, a * Math.sqrt(Math.max(0, 1 - ca * ca)));
    const frame = (dir, p) => { const y = dir.clone().normalize(), x = new V().crossVectors(y, p).normalize(), z = new V().crossVectors(x, y); return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
    const rp = this.poles[up] ||= (() => { const m = R0[low].clone().sub(R0[up]); return pole.clone().addScaledVector(m.clone().normalize(), -pole.dot(m.clone().normalize())); })();
    const turn = (n0, n1, dir, p) => frame(dir, p).multiply(frame(R0[n1].clone().sub(R0[n0]), rp).invert());
    const D1 = turn(up, low, mid.clone().sub(A), n), D2 = turn(low, end, A.clone().addScaledVector(d, L).sub(mid), n), root = this.root.getWorldQuaternion(new Q()).invert();
    const par = this.b[up].o.parent.getWorldQuaternion(new Q()).premultiply(root);                          // 親のいまの向き
    this.b[up].o.quaternion.copy(par.invert()).multiply(D1).multiply(this.b[up].w); this.b[low].o.quaternion.copy(D1.clone().multiply(this.b[up].w).invert().multiply(this.b[low].o.parent === this.b[up].o ? new Q() : new Q())).multiply(D2).multiply(this.b[low].w); return D2.multiply(this.b[low].w);
  }
  setAbs(n, parentWorld, d) { this.b[n].o.quaternion.copy(parentWorld).invert().multiply(d).multiply(this.b[n].w); }   // 足首などを、世界に対して決まった向きに
  // 歩き・走り。v は秒速、sz は体の大きさ
  walk(dt, v, sz = 1, arms = true) {
    const step = Math.min(1, v / 1.5), run = Math.min(1, Math.max(0, (v - 2.6) / 2.6)); this.phase += dt * v * (3.7 - run * 1.5) / sz; const a = Math.sin(this.phase), b = Math.cos(this.phase), A = step * (.42 + .34 * run);
    this.set({ lt: -a * A - run * .12, rt: a * A - run * .12, ls: Math.max(0, b) * A * (1.35 + run * .9) + step * .1, rs: Math.max(0, -b) * A * (1.35 + run * .9) + step * .1, tx: step * .04 + run * .16, ty: a * step * -.13, hx: -run * .1, px: 0, pz: b * step * .02, y: 0, lo2: -.08, ro2: -.08, tz: 0 }, 24, dt);
    if (arms) this.set({ lu: a * A * .95, ru: -a * A * .95, lf: -.18 - step * .15 - run * 1.05, rf: -.18 - step * .15 - run * 1.05, lo: .02, ro: .02, li: run * .3, ri: run * .3 }, 18, dt);
  }
}

// その場の動き。t は秒
export const POSE = {
  idle: t => ({ lt: 0, rt: 0, ls: .03, rs: .03, lu: Math.sin(t * 1.4) * .03, ru: -Math.sin(t * 1.3) * .03, lf: -.18, rf: -.18, lo: .03, ro: .03, li: 0, ri: 0, tx: Math.sin(t * 1.4) * .012, ty: Math.sin(t * .4) * .05, tz: 0, hx: 0, px: 0, py: 0, pz: 0, y: 0, lo2: -.07, ro2: -.07 }),
  talk: t => ({ ...POSE.idle(t), ru: -.55 + Math.sin(t * 3.1) * .18, rf: -1.15 + Math.sin(t * 4.3) * .25, ro: .12, hx: Math.sin(t * 3.3) * .06, hz: Math.sin(t * 1.7) * .05 }),
  agura: t => { const b = Math.sin(t * 4.2); return { ...POSE.idle(t), lt: -1.75, rt: -1.75, ls: 2.3, rs: 2.3, lo2: .55, ro2: .55, lu: -.92, ru: -.92, lf: -1.72 - b * .05, rf: -1.72 - b * .05, li: .55, ri: .55, lo: .05, ro: .05, tx: .1, hx: .12 + Math.max(0, b) * .13 }; },
  chop: t => { const s = Math.sin(t * 2.4); return { ...POSE.idle(t), lu: -2.5 + s * .1, ru: -2.5 + s * .1, lf: -.4, rf: -.4, li: .45, ri: .45, tx: -.08 }; },
  kiri: t => ({ ...POSE.idle(t), lu: -.95, ru: -.95, lf: -.25, rf: -.25, li: .45, ri: .45, tx: .42, hx: .1 }),
  seiza: t => ({ ...POSE.idle(t), lt: -1.5, rt: -1.5, ls: 2.98, rs: 2.98, lu: -.5, ru: -.5, lf: -.55, rf: -.55, li: .3, ri: .3, tx: .22, hx: .5 }),
  sit: t => ({ ...POSE.idle(t), lt: -1.5, rt: -1.5, ls: 1.45, rs: 1.45, lu: -.45, ru: -.45, lf: -.75, rf: -.75, li: .35, ri: .35, tx: .05 }),
  drive: t => ({ ...POSE.sit(t), lu: -.95, ru: -.95, lf: -.5, rf: -.5, li: .2, ri: .2, tx: .1 }),
  crouch: t => ({ ...POSE.idle(t), lt: -1.95, rt: -1.95, ls: 2.35, rs: 2.35, lu: -.9, ru: -1.0, lf: -.6, rf: -.4 + Math.sin(t * 2) * .05, tx: .35, hx: -.1, px: .15 }),
  hoe: t => { const k = (t * .55) % 1, u = k < .45 ? k / .45 : k < .62 ? 1 - (k - .45) / .17 : 0; return { ...POSE.idle(t), lu: -.75 - u * 1.5, ru: -.75 - u * 1.5, lf: -.35 - u * .3, rf: -.5 - u * .3, li: .55, ri: .55, tx: .42 - u * .4, hx: .1, lt: -.3, rt: .12, ls: .35, rs: .1 }; },
  mow: t => ({ ...POSE.idle(t), lu: -.6, ru: -.35, lf: -.75, rf: -.7, li: .5, ri: .3, tx: .15, ty: Math.sin(t * 1.3) * .5, hx: .2, lt: -.12, rt: .1, ls: .12, rs: .1 }),
  wave: t => ({ ...POSE.idle(t), ru: -2.75, rf: -.35 + Math.sin(t * 8) * .35, ro: .15, tz: -.04 }),
  waveBig: t => ({ ...POSE.idle(t), ru: -2.8, lu: -2.8, rf: -.1, lf: -.1, ro: .2 + Math.sin(t * 6) * .28, lo: .2 - Math.sin(t * 6) * .28 }),
  bow: t => ({ ...POSE.idle(t), tx: .55, px: .25, hx: .15, lu: -.35, ru: -.35 }),
  push: t => ({ ...POSE.idle(t), lu: -1.05, ru: -1.05, lf: -.45, rf: -.45, li: .1, ri: .1, tx: .3 }),
  carry: t => ({ ...POSE.idle(t), lu: -2.75, ru: -2.75, lf: -.45, rf: -.45, lo: .12, ro: .12 }),
  aim: t => ({ ...POSE.idle(t), lu: -1.25, ru: -1.0, lf: -.3, rf: -.75, li: .5, ri: .35, lt: -.35, ls: .4, rt: .25, rs: .1, tx: -.05, ty: .12, hx: -.3 }),
  light: t => ({ ...POSE.idle(t), lt: -1.0, ls: 1.3, rt: -.3, rs: 1.2, tx: .5, ru: -1.25, rf: -.2, lu: -.1, lf: -.4, hx: -.1 }),
  ears: t => ({ ...POSE.idle(t), lu: -1.9, ru: -1.9, lf: -1.95, rf: -1.95, lo: .55, ro: .55, li: .7, ri: .7, tx: .22, hx: .1, lt: -.4, rt: -.4, ls: .8, rs: .8 }),
  pull: t => { const s = Math.sin(t * 4.2); return { ...POSE.idle(t), lu: -1.25 + s * .18, ru: -1.05 + s * .18, lf: -.35 - s * .3, rf: -.5 - s * .3, li: .35, ri: .35, tx: -.28 - s * .1, px: -.12, lt: -.75, ls: .55, rt: .05, rs: .5, hx: -.15 }; },
  cheer: t => { const s = Math.abs(Math.sin(t * 6)); return { ...POSE.idle(t), lu: -2.7 - s * .2, ru: -2.7 - s * .2, lo: .25, ro: .25, lf: -.3, rf: -.3, hx: -.15, y: s * .13, ls: .1, rs: .1 }; },
  float: t => ({ ...POSE.idle(t), lu: -1.4 + Math.sin(t * 7) * .5, ru: -1.4 - Math.sin(t * 6) * .5, lo: .7, ro: .7, lt: -.5 + Math.sin(t * 6) * .4, rt: -.5 - Math.sin(t * 6) * .4, ls: .9, rs: .9, y: .1 }),
  tele: t => ({ ...POSE.idle(t), lu: -1.45 + Math.sin(t * 2) * .05, ru: -1.45, lf: -.15, rf: -.15, lo: .1, ro: .1, hx: -.05 }),
  eat: t => ({ ...POSE.idle(t), ru: -1.0 + Math.sin(t * 5) * .08, rf: -1.9 + Math.sin(t * 5) * .15, ri: .5, lu: -.8, lf: -1.2, li: .4 }),
  fold: t => ({ ...POSE.idle(t), lu: -.5, ru: -.42, lf: -1.72, rf: -1.82, li: 1.05, ri: 1.05, lo: .1, ro: .1, hx: -.06, lo2: -.12, ro2: -.12 }),
  shoulder: t => ({ ...POSE.idle(t), ru: -.75, rf: -2.15, ri: .25, hx: -.04 }),
  pray: t => ({ ...POSE.idle(t), ru: -.75, lu: -.75, rf: -1.35, lf: -1.35, ri: .62, li: .62, tx: .12, hx: .15 }),
  drum: t => { const a = Math.sin(t * 12.566), b = Math.cos(t * 12.566); return { ...POSE.idle(t), lu: -1.5 - Math.max(0, a) * 1.1, ru: -1.5 - Math.max(0, -a) * 1.1, lf: -.6, rf: -.6, lt: -.35, rt: .25, ls: .45, rs: .15, tx: .06, ty: a * .22, hx: -.1, y: -Math.abs(b) * .02 }; },
  bat: t => { const k = (t * .5) % 1, s = k < .7 ? -1 : k < .8 ? -1 + (k - .7) * 20 : 1 - (k - .8) * 10; return { ...POSE.idle(t), lu: -1.35, ru: -1.35, lf: -.7, rf: -.7, li: .5, ri: .5, ty: s * .95, tx: .1, lt: -.3, rt: .25, ls: .4, rs: .2, hy: -s * .5 }; },
  toss: t => { const k = (t * .7) % 1, s = k < .6 ? k / .6 : 1 - (k - .6) / .4; return { ...POSE.idle(t), ru: -.6 - s * 2.1, rf: -1.1 + (k > .6 ? 1 : 0), lu: -.7, lf: -1.2, li: .5, ty: s * .35, tx: .12 - s * .2, lt: -.3, ls: .3, rt: .2, rs: .1 }; },
  fishing: t => ({ ...POSE.idle(t), ru: -1.0 + Math.sin(t * 3) * .12, rf: -.55, lu: -.9, lf: -.85, li: .5, ri: .1, tx: -.18, lt: -.45, ls: .5, rt: .1, rs: .3 }),
  vault: t => ({ ...POSE.idle(t), lu: -1.9, ru: -1.9, lf: -.15, rf: -.15, tx: .55, lt: -1.0, rt: -1.0, lo2: .95, ro2: .95, ls: .15, rs: .15, hx: -.3 }),
  swim: t => { const s = t * 5; return { ...POSE.idle(t), lu: -1.6 - Math.sin(s) * 1.5, ru: -1.6 + Math.sin(s) * 1.5, lf: -.25, rf: -.25, lt: Math.sin(s * 2) * .28, rt: -Math.sin(s * 2) * .28, ls: .15, rs: .15, hx: -.75 }; },
  ball: t => ({ ...POSE.idle(t), lt: -2.0, rt: -2.0, ls: 2.2, rs: 2.2, lu: -1.1, ru: -1.1, lf: -1.3, rf: -1.3, tx: .75, hx: .5 }),
  dive: t => ({ ...POSE.idle(t), lu: -3.0, ru: -3.0, lf: -.05, rf: -.05, li: .12, ri: .12, hx: .05 }),
  dead: () => ({ lu: -.2, ru: -.2 })
};
