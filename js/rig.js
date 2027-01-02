// 骨の入った人物（assets/people/*.glb）を、角度の数字だけで動かす
import * as THREE from './three.js';
import { PEOPLE } from './assets.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const Q = THREE.Quaternion,
  V = THREE.Vector3,
  X = new V(1, 0, 0),
  Y = new V(0, 1, 0),
  Z = new V(0, 0, 1);
const CH = 'lt ls rt rs la ra lo2 ro2 lu lf ru rf lo ro li ri tx ty tz hx hy hz y px py pz'.split(' '),
  damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const q1 = new Q(),
  q2 = new Q(),
  q3 = new Q(),
  E = new THREE.Euler();
// 角度の意味：t=もも s=ひざ u=上腕 f=ひじ（l左 r右）、o=外へ開く i=内へひねる、t=胴 h=頭 p=腰。前へ動かすとマイナス
export class Rig {
  constructor(name, { shadow = true } = {}) {
    const src = PEOPLE[name];
    this.root = clone(src);
    this.b = {};
    this.c = {};
    this.phase = Math.random() * 6;
    this.over = {};
    for (const k of CH) this.c[k] = 0;
    this.root.updateMatrixWorld(true);
    const inv = new Q(),
      P = {};
    this.root.traverse(o => {
      if (o.isBone) {
        const w = o.getWorldQuaternion(new Q()),
          pw = o.parent.getWorldQuaternion(new Q());
        this.b[o.name] = { o, w, pi: pw.invert() };
        P[o.name] = o.getWorldPosition(new V());
      }
      if (o.isMesh) {
        o.castShadow = shadow;
        o.receiveShadow = true;
        o.boundingSphere = new THREE.Sphere(new V(0, 0.9, 0), 1.6);
        this.mesh = o;
      }
    });
    this.rest = P;
    this.poles = {};
    this.arm = {};
    for (const [s, g] of [
      ['l', 1],
      ['r', -1]
    ]) {
      const du = P['lowerarm_' + s]
          .clone()
          .sub(P['upperarm_' + s])
          .normalize(),
        dl = P['hand_' + s]
          .clone()
          .sub(P['lowerarm_' + s])
          .normalize();
      const A = new Q().setFromUnitVectors(du, new V(g * 0.13, -1, 0).normalize()),
        R = new Q().setFromUnitVectors(dl.applyQuaternion(A), new V(g * 0.03, -1, 0.16).normalize());
      const RA = R.clone().multiply(A);
      this.arm[s] = { A, Ai: A.clone().invert(), RA };
      const h = new THREE.Group();
      h.quaternion
        .copy(this.b['hand_' + s].w)
        .invert()
        .multiply(RA.clone().invert()); // 腕をおろしたとき、まっすぐ立つ手の座標
      h.position.set(0, -0.07, 0.015).applyQuaternion(h.quaternion);
      this.b['hand_' + s].o.add(h);
      this['hand' + s.toUpperCase()] = h;
    }
    const L = (a, b) => P[a].distanceTo(P[b]);
    this.L1 = L('thigh_l', 'calf_l');
    this.L2 = L('calf_l', 'foot_l');
    this.hip = this.b.pelvis.o.position.clone();
    this.hipP = this.b.pelvis.o.parent.getWorldQuaternion(new Q()).invert();
    this.top = P.head.y;
  }
  set(o, k, dt) {
    for (const n in o) this.c[n] = damp(this.c[n], o[n], k, dt);
  }
  bone(n, d) {
    const b = this.b[n];
    if (b) b.o.quaternion.copy(b.pi).multiply(d).multiply(b.w);
  }
  // y: 足が地面につくように自動。seat を渡すと、その高さに腰をおろす
  apply(seat = null) {
    const c = this.c,
      e = (x, y, z) => q1.setFromEuler(E.set(x, y, z, 'YXZ'));
    this.bone('pelvis', e(c.px, c.py, c.pz));
    for (const n of ['spine_01', 'spine_02', 'spine_03']) this.bone(n, e(c.tx / 3, c.ty / 3, c.tz / 3));
    this.bone('neck_01', e(c.hx * 0.4, c.hy * 0.4, c.hz * 0.4));
    this.bone('head', e(c.hx * 0.6, c.hy * 0.6, c.hz * 0.6));
    for (const [s, t, k, o, a] of [
      ['l', c.lt, c.ls, c.lo2, c.la],
      ['r', c.rt, c.rs, -c.ro2, c.ra]
    ]) {
      this.bone('thigh_' + s, e(t, 0, o));
      this.bone('calf_' + s, e(k, 0, 0));
      this.bone('foot_' + s, e(-(t + k + c.px) * 0.75 + a, 0, 0));
    }
    for (const [s, g, u, f, o, i] of [
      ['l', 1, c.lu, c.lf, c.lo, c.li],
      ['r', -1, c.ru, c.rf, c.ro, c.ri]
    ]) {
      const a = this.arm[s];
      q2.setFromAxisAngle(X, u)
        .multiply(q3.setFromAxisAngle(Z, g * o))
        .multiply(q3.setFromAxisAngle(Y, -g * i))
        .multiply(a.A);
      this.bone('upperarm_' + s, q2);
      q2.copy(a.Ai).multiply(q3.setFromAxisAngle(X, f)).multiply(a.RA);
      this.bone('lowerarm_' + s, q2);
    }
    const ext = (t, s, a) =>
        this.L1 * Math.cos(t + c.px) + this.L2 * Math.cos(t + s + c.px) + (a ? this.toe((t + s + c.px) * 0.25 + a) : 0),
      y =
        seat !== null
          ? seat - this.hip.y + 0.09
          : Math.max(ext(c.lt, c.ls, c.la), ext(c.rt, c.rs, c.ra)) - this.L1 - this.L2;
    this.b.pelvis.o.position.copy(this.hip).add(new V(0, y + c.y, 0).applyQuaternion(this.hipP));
  }
  /* 手足の先を決めた場所に届かせる（座標は、この人の足もとが原点・前が +z）
     relax: 肩や腰の向きは apply() で決めたものを使う */
  reach(up, low, end, target, pole, off = 0) {
    const W = n => {
      const o = this.b[n].o;
      o.updateWorldMatrix(true, false);
      return this.root.worldToLocal(o.getWorldPosition(new V()));
    };
    const A = W(up),
      R0 = this.rest,
      a = R0[up].distanceTo(R0[low]),
      b = R0[low].distanceTo(R0[end]) + off,
      d = target.clone().sub(A),
      L = Math.min(d.length(), (a + b) * 0.998);
    d.normalize();
    const n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(),
      ca = (a * a + L * L - b * b) / (2 * a * L),
      mid = A.clone()
        .addScaledVector(d, a * ca)
        .addScaledVector(n, a * Math.sqrt(Math.max(0, 1 - ca * ca)));
    const frame = (dir, p) => {
      const y = dir.clone().normalize(),
        x = new V().crossVectors(y, p).normalize(),
        z = new V().crossVectors(x, y);
      return new Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    };
    const rp = (this.poles[up] ||= (() => {
      const m = R0[low].clone().sub(R0[up]);
      return pole.clone().addScaledVector(m.clone().normalize(), -pole.dot(m.clone().normalize()));
    })());
    const turn = (n0, n1, dir, p) => frame(dir, p).multiply(frame(R0[n1].clone().sub(R0[n0]), rp).invert());
    const D1 = turn(up, low, mid.clone().sub(A), n),
      D2 = turn(low, end, A.clone().addScaledVector(d, L).sub(mid), n),
      root = this.root.getWorldQuaternion(new Q()).invert();
    const par = this.b[up].o.parent.getWorldQuaternion(new Q()).premultiply(root); // 親のいまの向き
    this.b[up].o.quaternion.copy(par.invert()).multiply(D1).multiply(this.b[up].w);
    this.b[low].o.quaternion
      .copy(
        D1.clone()
          .multiply(this.b[up].w)
          .invert()
          .multiply(this.b[low].o.parent === this.b[up].o ? new Q() : new Q())
      )
      .multiply(D2)
      .multiply(this.b[low].w);
    return D2.multiply(this.b[low].w);
  }
  setAbs(n, parentWorld, d) {
    this.b[n].o.quaternion.copy(parentWorld).invert().multiply(d).multiply(this.b[n].w);
  } // 足首などを、世界に対して決まった向きに
  // かかとを 上げる（＋）／つま先を 上げる（−）と、足首が これだけ 高くなる
  toe(p) {
    return (this.L1 + this.L2) * (p > 0 ? 0.17 * Math.sin(Math.min(1.2, p)) : 0.06 * Math.sin(Math.min(0.6, -p)));
  }
  // 歩き・走り。v は秒速、歩はばは 足の 長さから 決まる
  // 足が 地面に ついて いる あいだは、体が 進む ぶんだけ 足を うしろへ 送る（すべらない）
  // かかとから ついて、つま先で けり出す。走りは、ついた ときに ひざで うけて、けって とぶ
  walk(dt, v, sz = 1, arms = true) {
    const { L1, L2 } = this,
      step = Math.min(1, v / 1.1),
      run = Math.min(1, Math.max(0, (v - 2.2) / 2.2)),
      mix = (a, b) => a + (b - a) * run,
      L = (L1 + L2) * 0.985,
      duty = mix(0.6, 0.24), // 1しゅうきの うち 足が ついて いる わりあい
      D = L * Math.min(mix(1.04, 0.96), 0.34 + 0.5 * v), // ついて いる あいだに 進む 長さ
      T = D / Math.max(0.05, v * duty);
    if (sz < 9) this.phase += (dt * 6.2832) / Math.max(0.3, T); // sz が とても 大きい＝形を 作るため だけの よび出し（foes.js）
    const a = Math.sin(this.phase),
      b = Math.cos(this.phase),
      kS = mix(0.07, 0.3), // ついた とき・けり出す ときの ひざ
      kT = mix(0.42, 0.2),
      pS = -mix(0.3, 0.12) * step, // 足の うらの かたむき
      pT = mix(0.6, 0.85) * step,
      dir = (x, k) => {
        const r = Math.hypot(L1 + L2 * Math.cos(k), L2 * Math.sin(k));
        return Math.asin(Math.max(-0.9, Math.min(0.9, x / r)));
      },
      leg = ph => {
        const u = (((ph / 6.2832) % 1) + 1) % 1;
        let x, k, p; // 足の 前後・ひざ・足の うらの かたむき
        if (u < duty) {
          const q = u / duty,
            e = Math.max(0, (q - 0.6) / 0.4);
          x = D * (0.5 - q);
          k = mix(
            kS + Math.sin(Math.min(1, q * 1.7) * Math.PI) * 0.2 + (kT - kS) * e * e,
            kS + (kT - kS) * q + Math.sin(q * Math.PI) * 0.42
          );
          p = q < 0.2 ? pS * (1 - q / 0.2) : pT * e * e;
        } else {
          const q = (u - duty) / (1 - duty);
          x = D * (-0.5 + q * q * (3 - 2 * q));
          k = kT + (kS - kT) * q + Math.sin(Math.pow(q, 0.78) * Math.PI) * mix(0.72, 1.55) * step;
          p = pT + (pS - pT) * Math.min(1, q * 1.25);
        }
        const t = -dir(x, k) - Math.atan2(L2 * Math.sin(k), L1 + L2 * Math.cos(k));
        return [t, k, p - (t + k) * 0.25];
      },
      // 左足が いちばん 前に ある とき a=0 → 腕は 逆に ふる
      [lt, ls, la] = leg(this.phase),
      [rt, rs, ra] = leg(this.phase + Math.PI);
    this.set({ lt, rt, ls, rs, la, ra }, 60, dt);
    // 走る ときは、両足が はなれて いる あいだ 体が ういて いる（けった 高さ → つく 高さへ、弓なりに）
    const c = this.c,
      uh = (((this.phase / 3.1416) % 1) + 1) % 1, // 半しゅうき
      q = (uh / 2 - duty) / Math.max(0.01, 0.5 - duty),
      ext = (t, k, o) => L1 * Math.cos(t) + L2 * Math.cos(t + k) + this.toe((t + k) * 0.25 + o),
      hip = (x, k, p) => Math.hypot(L1 + L2 * Math.cos(k), L2 * Math.sin(k)) * Math.cos(dir(x, k)) + this.toe(p);
    let y = 0;
    if (run && q > 0) {
      const h = hip(-D / 2, kT, pT) * (1 - q) + hip(D / 2, kS, pS) * q + 4 * q * (1 - q) * L * 0.07;
      y = run * Math.max(0, h - Math.max(ext(c.lt, c.ls, c.la), ext(c.rt, c.rs, c.ra)));
    }
    this.set({ y }, 50, dt);
    this.set(
      {
        tx: step * 0.05 + run * 0.17,
        ty: b * step * mix(0.2, 0.34),
        hy: -b * step * mix(0.08, 0.16),
        hx: -run * 0.12,
        px: 0,
        py: -b * step * mix(0.1, 0.17),
        pz: a * step * 0.05,
        lo2: -0.05,
        ro2: -0.05,
        tz: -a * step * 0.03
      },
      24,
      dt
    );
    if (arms) this.swing(dt, v);
  }
  // 腕の ふり。足と 逆に ふって、前に 出た ときに ひじが まがる
  swing(dt, v, k = 1) {
    const step = Math.min(1, v / 1.1),
      run = Math.min(1, Math.max(0, (v - 2.2) / 2.2)),
      b = Math.cos(this.phase),
      A = step * (0.44 + 0.46 * run) * k,
      F = (run * 0.95 + step * 0.12) * k;
    this.set(
      {
        lu: b * A - run * 0.1,
        ru: -b * A - run * 0.1,
        lf: -0.18 - F - Math.max(0, -b) * step * 0.28,
        rf: -0.18 - F - Math.max(0, b) * step * 0.28,
        lo: 0.05 + run * 0.1,
        ro: 0.05 + run * 0.1,
        li: run * 0.38,
        ri: run * 0.38
      },
      20,
      dt
    );
  }
}

// その場の動き。t は秒
export const POSE = {
  idle: t => ({
    lt: 0,
    rt: 0,
    ls: 0.03,
    rs: 0.03,
    la: 0,
    ra: 0,
    lu: Math.sin(t * 1.4) * 0.03,
    ru: -Math.sin(t * 1.3) * 0.03,
    lf: -0.18,
    rf: -0.18,
    lo: 0.03,
    ro: 0.03,
    li: 0,
    ri: 0,
    tx: Math.sin(t * 1.4) * 0.012,
    ty: Math.sin(t * 0.4) * 0.05,
    tz: 0,
    hx: 0,
    px: 0,
    py: 0,
    pz: 0,
    y: 0,
    lo2: -0.07,
    ro2: -0.07
  }),
  talk: t => ({
    ...POSE.idle(t),
    ru: -0.55 + Math.sin(t * 3.1) * 0.18,
    rf: -1.15 + Math.sin(t * 4.3) * 0.25,
    ro: 0.12,
    hx: Math.sin(t * 3.3) * 0.06,
    hz: Math.sin(t * 1.7) * 0.05
  }),
  agura: t => {
    const b = Math.sin(t * 4.2);
    return {
      ...POSE.idle(t),
      lt: -1.75,
      rt: -1.75,
      ls: 2.3,
      rs: 2.3,
      lo2: 0.55,
      ro2: 0.55,
      lu: -0.92,
      ru: -0.92,
      lf: -1.72 - b * 0.05,
      rf: -1.72 - b * 0.05,
      li: 0.55,
      ri: 0.55,
      lo: 0.05,
      ro: 0.05,
      tx: 0.1,
      hx: 0.12 + Math.max(0, b) * 0.13
    };
  },
  chop: t => {
    const s = Math.sin(t * 2.4);
    return {
      ...POSE.idle(t),
      lu: -2.5 + s * 0.1,
      ru: -2.5 + s * 0.1,
      lf: -0.4,
      rf: -0.4,
      li: 0.45,
      ri: 0.45,
      tx: -0.08
    };
  },
  kiri: t => ({ ...POSE.idle(t), lu: -0.95, ru: -0.95, lf: -0.25, rf: -0.25, li: 0.45, ri: 0.45, tx: 0.42, hx: 0.1 }),
  seiza: t => ({
    ...POSE.idle(t),
    lt: -1.5,
    rt: -1.5,
    ls: 2.98,
    rs: 2.98,
    lu: -0.5,
    ru: -0.5,
    lf: -0.55,
    rf: -0.55,
    li: 0.3,
    ri: 0.3,
    tx: 0.22,
    hx: 0.5
  }),
  sit: t => ({
    ...POSE.idle(t),
    lt: -1.5,
    rt: -1.5,
    ls: 1.45,
    rs: 1.45,
    lu: -0.45,
    ru: -0.45,
    lf: -0.75,
    rf: -0.75,
    li: 0.35,
    ri: 0.35,
    tx: 0.05
  }),
  drive: t => ({ ...POSE.sit(t), lu: -0.95, ru: -0.95, lf: -0.5, rf: -0.5, li: 0.2, ri: 0.2, tx: 0.1 }),
  crouch: t => ({
    ...POSE.idle(t),
    lt: -1.95,
    rt: -1.95,
    ls: 2.35,
    rs: 2.35,
    lu: -0.9,
    ru: -1.0,
    lf: -0.6,
    rf: -0.4 + Math.sin(t * 2) * 0.05,
    tx: 0.35,
    hx: -0.1,
    px: 0.15
  }),
  hoe: t => {
    const k = (t * 0.55) % 1,
      u = k < 0.45 ? k / 0.45 : k < 0.62 ? 1 - (k - 0.45) / 0.17 : 0;
    return {
      ...POSE.idle(t),
      lu: -0.75 - u * 1.5,
      ru: -0.75 - u * 1.5,
      lf: -0.35 - u * 0.3,
      rf: -0.5 - u * 0.3,
      li: 0.55,
      ri: 0.55,
      tx: 0.42 - u * 0.4,
      hx: 0.1,
      lt: -0.3,
      rt: 0.12,
      ls: 0.35,
      rs: 0.1
    };
  },
  mow: t => ({
    ...POSE.idle(t),
    lu: -0.6,
    ru: -0.35,
    lf: -0.75,
    rf: -0.7,
    li: 0.5,
    ri: 0.3,
    tx: 0.15,
    ty: Math.sin(t * 1.3) * 0.5,
    hx: 0.2,
    lt: -0.12,
    rt: 0.1,
    ls: 0.12,
    rs: 0.1
  }),
  // 空を 見上げる
  sky: t => ({ ...POSE.idle(t), hx: -0.42, tx: -0.08, lu: 0.12, ru: 0.12 }),
  wave: t => ({ ...POSE.idle(t), ru: -2.75, rf: -0.35 + Math.sin(t * 8) * 0.35, ro: 0.15, tz: -0.04 }),
  waveBig: t => ({
    ...POSE.idle(t),
    ru: -2.8,
    lu: -2.8,
    rf: -0.1,
    lf: -0.1,
    ro: 0.2 + Math.sin(t * 6) * 0.28,
    lo: 0.2 - Math.sin(t * 6) * 0.28
  }),
  bow: t => ({ ...POSE.idle(t), tx: 0.55, px: 0.25, hx: 0.15, lu: -0.35, ru: -0.35 }),
  push: t => ({ ...POSE.idle(t), lu: -1.05, ru: -1.05, lf: -0.45, rf: -0.45, li: 0.1, ri: 0.1, tx: 0.3 }),
  carry: t => ({ ...POSE.idle(t), lu: -2.75, ru: -2.75, lf: -0.45, rf: -0.45, lo: 0.12, ro: 0.12 }),
  aim: t => ({
    ...POSE.idle(t),
    lu: -1.25,
    ru: -1.0,
    lf: -0.3,
    rf: -0.75,
    li: 0.5,
    ri: 0.35,
    lt: -0.35,
    ls: 0.4,
    rt: 0.25,
    rs: 0.1,
    tx: -0.05,
    ty: 0.12,
    hx: -0.3
  }),
  // ラジオ体操：うでを まわす → 横まげ → 前まげ
  taiso: t => {
    const u = (t * 0.16) % 1,
      a = Math.sin(t * 2.1),
      o = POSE.idle(t);
    if (u < 0.36)
      return {
        ...o,
        lu: -1.55 + a * 1.35,
        ru: -1.55 + a * 1.35,
        lo: 0.3,
        ro: 0.3,
        lf: -0.06,
        rf: -0.06,
        hx: a * -0.15
      };
    if (u < 0.7)
      return {
        ...o,
        tz: a * 0.3,
        lo2: 0.16,
        ro2: 0.16,
        [a > 0 ? 'lu' : 'ru']: -2.9,
        [a > 0 ? 'lf' : 'rf']: -0.5,
        [a > 0 ? 'ru' : 'lu']: 0.1,
        lo: 0.1,
        ro: 0.1
      };
    return {
      ...o,
      tx: 0.45 + a * 0.5,
      px: 0.1 + a * 0.12,
      lu: -0.9 - a * 0.5,
      ru: -0.9 - a * 0.5,
      lf: -0.1,
      rf: -0.1,
      lo2: 0.14,
      ro2: 0.14
    };
  },
  light: t => ({
    ...POSE.idle(t),
    lt: -1.0,
    ls: 1.3,
    rt: -0.3,
    rs: 1.2,
    tx: 0.5,
    ru: -1.25,
    rf: -0.2,
    lu: -0.1,
    lf: -0.4,
    hx: -0.1
  }),
  ears: t => ({
    ...POSE.idle(t),
    lu: -1.9,
    ru: -1.9,
    lf: -1.95,
    rf: -1.95,
    lo: 0.55,
    ro: 0.55,
    li: 0.7,
    ri: 0.7,
    tx: 0.22,
    hx: 0.1,
    lt: -0.4,
    rt: -0.4,
    ls: 0.8,
    rs: 0.8
  }),
  pull: t => {
    const s = Math.sin(t * 4.2);
    return {
      ...POSE.idle(t),
      lu: -1.25 + s * 0.18,
      ru: -1.05 + s * 0.18,
      lf: -0.35 - s * 0.3,
      rf: -0.5 - s * 0.3,
      li: 0.35,
      ri: 0.35,
      tx: -0.28 - s * 0.1,
      px: -0.12,
      lt: -0.75,
      ls: 0.55,
      rt: 0.05,
      rs: 0.5,
      hx: -0.15
    };
  },
  cheer: t => {
    const s = Math.abs(Math.sin(t * 6));
    return {
      ...POSE.idle(t),
      lu: -2.7 - s * 0.2,
      ru: -2.7 - s * 0.2,
      lo: 0.25,
      ro: 0.25,
      lf: -0.3,
      rf: -0.3,
      hx: -0.15,
      y: s * 0.13,
      ls: 0.1,
      rs: 0.1
    };
  },
  float: t => ({
    ...POSE.idle(t),
    lu: -1.4 + Math.sin(t * 7) * 0.5,
    ru: -1.4 - Math.sin(t * 6) * 0.5,
    lo: 0.7,
    ro: 0.7,
    lt: -0.5 + Math.sin(t * 6) * 0.4,
    rt: -0.5 - Math.sin(t * 6) * 0.4,
    ls: 0.9,
    rs: 0.9,
    y: 0.1
  }),
  tele: t => ({
    ...POSE.idle(t),
    lu: -1.45 + Math.sin(t * 2) * 0.05,
    ru: -1.45,
    lf: -0.15,
    rf: -0.15,
    lo: 0.1,
    ro: 0.1,
    hx: -0.05
  }),
  eat: t => ({
    ...POSE.idle(t),
    ru: -1.0 + Math.sin(t * 5) * 0.08,
    rf: -1.9 + Math.sin(t * 5) * 0.15,
    ri: 0.5,
    lu: -0.8,
    lf: -1.2,
    li: 0.4
  }),
  fold: t => ({
    ...POSE.idle(t),
    lu: -0.5,
    ru: -0.42,
    lf: -1.72,
    rf: -1.82,
    li: 1.05,
    ri: 1.05,
    lo: 0.1,
    ro: 0.1,
    hx: -0.06,
    lo2: -0.12,
    ro2: -0.12
  }),
  shoulder: t => ({ ...POSE.idle(t), ru: -0.75, rf: -2.15, ri: 0.25, hx: -0.04 }),
  pray: t => ({ ...POSE.idle(t), ru: -0.75, lu: -0.75, rf: -1.35, lf: -1.35, ri: 0.62, li: 0.62, tx: 0.12, hx: 0.15 }),
  drum: t => {
    const a = Math.sin(t * 12.566),
      b = Math.cos(t * 12.566);
    return {
      ...POSE.idle(t),
      lu: -1.5 - Math.max(0, a) * 1.1,
      ru: -1.5 - Math.max(0, -a) * 1.1,
      lf: -0.6,
      rf: -0.6,
      lt: -0.35,
      rt: 0.25,
      ls: 0.45,
      rs: 0.15,
      tx: 0.06,
      ty: a * 0.22,
      hx: -0.1,
      y: -Math.abs(b) * 0.02
    };
  },
  bat: t => {
    const k = (t * 0.5) % 1,
      s = k < 0.7 ? -1 : k < 0.8 ? -1 + (k - 0.7) * 20 : 1 - (k - 0.8) * 10;
    return {
      ...POSE.idle(t),
      lu: -1.35,
      ru: -1.35,
      lf: -0.7,
      rf: -0.7,
      li: 0.5,
      ri: 0.5,
      ty: s * 0.95,
      tx: 0.1,
      lt: -0.3,
      rt: 0.25,
      ls: 0.4,
      rs: 0.2,
      hy: -s * 0.5
    };
  },
  toss: t => {
    const k = (t * 0.7) % 1,
      s = k < 0.6 ? k / 0.6 : 1 - (k - 0.6) / 0.4;
    return {
      ...POSE.idle(t),
      ru: -0.6 - s * 2.1,
      rf: -1.1 + (k > 0.6 ? 1 : 0),
      lu: -0.7,
      lf: -1.2,
      li: 0.5,
      ty: s * 0.35,
      tx: 0.12 - s * 0.2,
      lt: -0.3,
      ls: 0.3,
      rt: 0.2,
      rs: 0.1
    };
  },
  fishing: t => ({
    ...POSE.idle(t),
    ru: -1.0 + Math.sin(t * 3) * 0.12,
    rf: -0.55,
    lu: -0.9,
    lf: -0.85,
    li: 0.5,
    ri: 0.1,
    tx: -0.18,
    lt: -0.45,
    ls: 0.5,
    rt: 0.1,
    rs: 0.3
  }),
  vault: t => ({
    ...POSE.idle(t),
    lu: -1.9,
    ru: -1.9,
    lf: -0.15,
    rf: -0.15,
    tx: 0.55,
    lt: -1.0,
    rt: -1.0,
    lo2: 0.95,
    ro2: 0.95,
    ls: 0.15,
    rs: 0.15,
    hx: -0.3
  }),
  swim: t => {
    const s = t * 5;
    return {
      ...POSE.idle(t),
      lu: -1.6 - Math.sin(s) * 1.5,
      ru: -1.6 + Math.sin(s) * 1.5,
      lf: -0.25,
      rf: -0.25,
      lt: Math.sin(s * 2) * 0.28,
      rt: -Math.sin(s * 2) * 0.28,
      ls: 0.15,
      rs: 0.15,
      hx: -0.75
    };
  },
  ball: t => ({
    ...POSE.idle(t),
    lt: -2.0,
    rt: -2.0,
    ls: 2.2,
    rs: 2.2,
    lu: -1.1,
    ru: -1.1,
    lf: -1.3,
    rf: -1.3,
    tx: 0.75,
    hx: 0.5
  }),
  dive: t => ({ ...POSE.idle(t), lu: -3.0, ru: -3.0, lf: -0.05, rf: -0.05, li: 0.12, ri: 0.12, hx: 0.05 }),
  dead: () => ({ lu: -0.2, ru: -0.2 })
};
