// 主人公の 武器。町はずれの「日向組」で 買って、もちもので もちかえる。
// いつもの バットは はなれると 銃。買った 武器は、はなれても ふれば 飛ぶ（それぞれの 大わざ）
import * as THREE from './three.js';
import { model, hasModel } from './assets.js';
import { setWep } from './player.js';
import { life, saveLife } from './store.js';
import { heightAt } from './terrain.js';
import { STY, line, volt, boomFx, shakeAt } from './combat.js';
import { spark, puff } from './fx.js';

const rr = (a, b) => a + Math.random() * (b - a),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  TAU = Math.PI * 2;
// k=なぐる 強さ R=とどく 長さの たし far=はなれた 敵への わざ fk=その 強さ aoe=まきこむ 広さ slow=ふる おそさ rest・lean=かつぐ 角度
// push=ふっとばす 強さ hits=なぐると 何回 あたるか c=ふった あとの 光 m=3Dモデル
export const BUKI = {
  bat: { n: 'いつもの バット', d: 'はなれた 敵には、村の人の 道具で うつ。', yen: 0, m: 'w_bat' },
  bokuto: {
    n: '木刀（修学旅行）',
    d: 'ふると 風が とぶ。組長の 京都みやげ。',
    yen: 3000,
    m: 'w_bokuto',
    k: 1.2,
    R: 0.3,
    far: 'kaze',
    fk: 1.1,
    c: 0xf0ffe8,
    se: ['swish', 1]
  },
  harisen: {
    n: '特大ハリセン',
    d: 'いたくない。でも、すごく とんでいく。',
    yen: 8000,
    m: 'w_harisen',
    k: 1.15,
    R: 0.7,
    push: 3.2,
    far: 'ogi',
    fk: 1.15,
    aoe: 2.4,
    c: 0xffffff,
    se: ['harisen', 1]
  },
  kugibat: {
    n: '釘バット',
    d: 'ふると くぎが 5本 とぶ。組長は 図工が 得意。',
    yen: 15000,
    m: 'w_kugibat',
    k: 1.5,
    R: 0.3,
    far: 'kugi',
    fk: 1.35,
    c: 0xffd0c0,
    se: ['swish', 1]
  },
  kusari: {
    n: 'くさりがま',
    d: '重りが どこまでも のびて、もどって くる。',
    yen: 30000,
    m: 'w_kusari',
    k: 1.65,
    R: 1.3,
    far: 'kama',
    fk: 1.6,
    c: 0xd8e8ff,
    se: ['slash', 1]
  },
  katana: {
    n: '日本刀「夏影」',
    d: 'ひとふりで、うしろの 敵まで きれる。',
    yen: 60000,
    m: 'w_katana',
    k: 2.1,
    R: 0.9,
    far: 'zan',
    fk: 1.9,
    aoe: 2.2,
    pierce: 1,
    c: 0x90d8ff,
    se: ['slash', 1]
  },
  kanabo: {
    n: '鬼の金棒',
    d: '鬼が お金に こまって 売りに きた。じめんが われる。',
    yen: 100000,
    m: 'w_kanabo',
    k: 2.7,
    R: 1.0,
    push: 1.8,
    slow: 1.15,
    far: 'jiwa',
    fk: 2.2,
    aoe: 3.2,
    c: 0xffc080,
    se: ['swish', 1],
    quake: 1
  },
  chain: {
    n: 'チェーンソー',
    d: 'いちど ふれると 3回 あたる。うるさい。',
    yen: 160000,
    m: 'w_chain',
    k: 1.15,
    R: 1.1,
    hits: 3,
    far: 'noko',
    fk: 2.6,
    aoe: 2,
    c: 0xffa040,
    se: ['chainsaw', 1]
  },
  denchu: {
    n: '電柱',
    d: 'まるごと 1本。どこから もってきたのかは 言わない。',
    yen: 240000,
    m: 'w_denchu',
    k: 3.2,
    R: 4.2,
    push: 2.2,
    slow: 1.3,
    far: 'raiden',
    fk: 3,
    aoe: 5,
    c: 0xa8d0ff,
    se: ['dash', 1],
    quake: 1,
    bolt: 1,
    rest: 0.9,
    lean: 0.5
  },
  tekkyu: {
    n: '解体用の 鉄球',
    d: 'ビルを こわす やつ。小学生が ふりまわして いい 物ではない。',
    yen: 380000,
    m: 'w_tekkyu',
    k: 4,
    R: 2.4,
    push: 3,
    slow: 1.3,
    far: 'tetsu',
    fk: 3.8,
    aoe: 5.5,
    c: 0xffe070,
    se: ['dash', 1],
    quake: 1.6,
    size: 0.72,
    rest: 0.6,
    lean: 0.55,
    nage: 1 // とんで いる あいだ、手から なくなる
  },
  ryuken: {
    n: '昇り龍の大剣',
    d: 'ふると 炎の 竜が 出る。組長も、こわくて さわれない。',
    yen: 700000,
    m: 'w_ryuken',
    k: 5.5,
    R: 2,
    push: 2,
    slow: 1.1,
    far: 'ryuen',
    fk: 5.2,
    aoe: 6,
    pierce: 1,
    c: 0xff8030,
    se: ['ryuken', 1],
    quake: 1,
    fire: 1
  }
};
export const ORDER = Object.keys(BUKI);
export const owns = k => k === 'bat' || life.buki.have.includes(k);
export const arm = () => (owns(life.buki.now) && BUKI[life.buki.now]) || BUKI.bat;
let on = null;
export function equip(k) {
  if (!BUKI[k] || !owns(k)) return;
  life.buki.now = k;
  saveLife();
  updateBuki();
}
// 武器の 形が 読みこまれたら、手に もたせる
export function updateBuki() {
  const a = arm();
  if (on === a || (a !== BUKI.bat && !hasModel(a.m))) return;
  on = a;
  if (a === BUKI.bat) return setWep(null);
  const m = model(a.m);
  m.userData.rest = a.rest;
  m.userData.lean = a.lean;
  m.scale.setScalar(a.size || 1);
  setWep(m);
}

/* ---------- とんでいく わざの 絵 ---------- */
// 三日月の 形の 光
const moon = (() => {
  const P = [],
    I = [],
    n = 18;
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * 2.5,
      w = 0.34 * Math.cos((i / n - 0.5) * Math.PI) ** 0.8;
    P.push(Math.sin(a), 0, Math.cos(a) - 0.6, Math.sin(a) * (1 - w), 0, Math.cos(a) * (1 - w * 1.5) - 0.6);
    if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  return g;
})();
const glowMat = c =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
const MM = {};
// n まいの 三日月を かさねる（ななめに かたむける）
const moons = (c, r, L) => () => {
  const g = new THREE.Group();
  L.forEach(([k, tilt], i) => {
    const m = new THREE.Mesh(moon, (MM[c + '_' + i] ||= glowMat(i ? 0xffffff : c)));
    m.scale.setScalar(r * k);
    m.rotation.z = tilt;
    g.add(m);
  });
  return g;
};
const toward = (s, o) => {
  s.m.position.copy(s.p);
  const dx = s.to.x - s.from.x,
    dz = s.to.z - s.from.z,
    d = Math.hypot(dx, dz) || 1;
  s.m.rotation.set(-Math.atan2(s.to.y - s.from.y, d), Math.atan2(dx, dz), 0, 'YXZ');
  void o;
};
const ground = (x, z, y) => Math.max(heightAt(x, z), y - 9);
const trail = (s, o, n, f) => {
  for (let i = 0; i < n; i++)
    f(o.x + (s.p.x - o.x) * (i / n), o.y + (s.p.y - o.y) * (i / n), o.z + (s.p.z - o.z) * (i / n));
};
const pop = (p, c, n, v, w = 0.2) => {
  for (let i = 0; i < n; i++)
    spark(p.x, p.y, p.z, rr(-v, v), rr(-v * 0.3, v), rr(-v, v), i % 3 ? c : 0xffffff, rr(0.15, 0.45), w, 6);
};
Object.assign(STY, {
  // 木刀：風の やいば
  kaze: {
    v: 52,
    up: 0,
    c: 0xe8fff0,
    make: moons(0xb8f0c8, 1.0, [[1, 0.35]]),
    fly(s, k, o) {
      toward(s, o);
      if (Math.random() < 0.5) spark(s.p.x, s.p.y, s.p.z, rr(-1, 1), rr(0, 1), rr(-1, 1), 0xa8d890, 0.4, 0.1, 2);
    },
    hit: (s, p) => pop(p, 0xd8ffe0, 9, 5, 0.14)
  },
  // ハリセン：パァンと いう 音の 波
  ogi: {
    v: 46,
    up: 0,
    c: 0xffffff,
    aoe: 2.4,
    make: moons(0xffffff, 1.1, [
      [1, Math.PI / 2],
      [0.75, Math.PI / 2],
      [0.5, Math.PI / 2]
    ]),
    fly(s, k, o) {
      toward(s, o);
      s.m.scale.setScalar(0.7 + k * 1.3);
      if (Math.random() < 0.4) puff(s.p.x, s.p.y, s.p.z, 0.7, 0.4, 0xf4f0e8);
    },
    hit(s, p) {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU;
        spark(p.x, p.y, p.z, Math.cos(a) * 9, rr(0, 3), Math.sin(a) * 9, 0xffffff, 0.3, 0.26, 2);
      }
    }
  },
  // 釘バット：くぎが 5本
  kugi: {
    v: 95,
    up: 0.4,
    c: 0xd8e0e8,
    make() {
      const g = new THREE.Group(),
        q = (MM.kugi ||= new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.7, roughness: 0.35 })),
        b = (MM.kugiG ||= new THREE.ConeGeometry(0.045, 0.7, 6).rotateX(Math.PI / 2));
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(b, q);
        m.position.set((i - 2) * 0.3, Math.abs(i - 2) * -0.07, rr(-0.5, 0.3));
        g.add(m);
      }
      return g;
    },
    fly(s, k, o) {
      toward(s, o);
      trail(s, o, 3, (x, y, z) => spark(x + rr(-0.5, 0.5), y, z, 0, 0, 0, 0xffe0c8, 0.12, 0.08, 0));
    },
    hit: (s, p) => pop(p, 0xffc8a0, 14, 7, 0.14)
  },
  // くさりがま：重りが のびて もどる
  kama: {
    v: 70,
    up: 0.6,
    c: 0xc8d8f0,
    make: () => model('w_fundo'),
    fly(s, k, o) {
      s.m.position.copy(s.p);
      s.m.rotation.x += 0.5;
      s.m.scale.setScalar(1.9);
      line(s.from, s.p.clone(), 0xb8c0cc, 0.035, 0.05, false);
      void k;
      void o;
    },
    hit(s, p) {
      pop(p, 0xe8f0ff, 14, 8, 0.16);
      line(p.clone(), s.from, 0xb8c0cc, 0.035, 0.16, false);
    }
  },
  // 日本刀：大きな 三日月
  zan: {
    v: 75,
    up: 0,
    c: 0x90d8ff,
    aoe: 2.2,
    make: moons(0x50b8ff, 2.1, [
      [1, 0.5],
      [0.86, 0.5]
    ]),
    fly(s, k, o) {
      toward(s, o);
      trail(s, o, 3, (x, y, z) =>
        spark(x + rr(-1, 1), y + rr(-0.7, 0.7), z + rr(-1, 1), 0, 0, 0, 0x80d0ff, 0.25, 0.1, 0)
      );
    },
    hit(s, p) {
      const a = rr(0, 3);
      for (const q of [a, a + 1.7])
        line(
          V(p.x + Math.cos(q) * 2.6, p.y + Math.sin(q) * 2.6, p.z),
          V(p.x - Math.cos(q) * 2.6, p.y - Math.sin(q) * 2.6, p.z),
          0xd8f4ff,
          0.07,
          0.2
        );
      pop(p, 0x80d0ff, 12, 8);
    }
  },
  // 金棒：地面を はしる われめ
  jiwa: {
    v: 34,
    up: 0,
    c: 0xd0a878,
    aoe: 3.2,
    fly(s, k, o) {
      trail(s, o, 2, (x, y, z) => {
        const g = ground(x, z, y);
        for (let i = 0; i < 3; i++)
          spark(x + rr(-0.7, 0.7), g + 0.2, z + rr(-0.7, 0.7), rr(-2, 2), rr(4, 9), rr(-2, 2), 0x9a7a58, 0.5, 0.22, 16);
        if (Math.random() < 0.6) puff(x, g + 0.4, z, 1.1, 0.7, 0xc8b090);
      });
      void k;
    },
    hit(s, p) {
      boomFx(p.x, ground(p.x, p.z, p.y) + 0.4, p.z, 1.5, 0xc89a68);
      shakeAt(0.35, p.x, p.z);
    }
  },
  // チェーンソー：回る のこぎりの 輪
  noko: {
    v: 48,
    up: 0,
    c: 0xffa040,
    aoe: 2,
    make() {
      const g = new THREE.Group(),
        m = new THREE.Mesh(
          (MM.nokoG ||= new THREE.TorusGeometry(0.75, 0.07, 6, 22).rotateY(Math.PI / 2)),
          (MM.noko ||= glowMat(0xffb060))
        );
      g.add(m);
      return g;
    },
    fly(s, k, o) {
      toward(s, o);
      for (let i = 0; i < 5; i++) {
        const a = rr(0, TAU);
        spark(
          s.p.x,
          s.p.y + Math.sin(a) * 0.75,
          s.p.z,
          rr(-3, 3),
          Math.cos(a) * 6,
          rr(-3, 3),
          i % 2 ? 0xffe080 : 0xff8030,
          0.3,
          0.12,
          9
        );
      }
      void k;
    },
    hit: (s, p) => pop(p, 0xffb040, 26, 10, 0.16)
  },
  // 電柱：かみなり
  raiden: {
    v: 60,
    up: 0,
    c: 0xa8d0ff,
    aoe: 5,
    fly(s, k, o) {
      volt(o.clone(), s.p.clone(), 0.11, 0xb8dcff);
      if (Math.random() < 0.6)
        volt(s.p.clone(), V(s.p.x + rr(-3, 3), ground(s.p.x, s.p.z, s.p.y), s.p.z + rr(-3, 3)), 0.05);
      void k;
    },
    hit(s, p) {
      for (let i = 0; i < 4; i++) volt(V(p.x + rr(-4, 4), p.y + rr(7, 12), p.z + rr(-4, 4)), p.clone(), 0.12);
      boomFx(p.x, p.y, p.z, 1.2, 0x90c0ff);
      shakeAt(0.4, p.x, p.z);
    }
  },
  // 鉄球：くさりごと とんで いく
  tetsu: {
    v: 40,
    up: 2.4,
    c: 0xffe070,
    aoe: 5.5,
    make: () => model('w_tama'),
    fly(s, k, o) {
      s.m.position.copy(s.p);
      s.m.rotation.x += 0.2;
      s.m.scale.setScalar(1.5 + k * 1.2);
      line(s.from, s.p.clone(), 0x8a8f98, 0.07, 0.05, false);
      if (Math.random() < 0.5) puff(o.x, o.y, o.z, 0.8, 0.5, 0xd8d0c0);
    },
    hit(s, p) {
      boomFx(p.x, p.y, p.z, 2.6, 0xffc060);
      shakeAt(0.7, p.x, p.z);
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * TAU,
          g = ground(p.x, p.z, p.y) + 0.3;
        spark(p.x, g, p.z, Math.cos(a) * 14, rr(1, 4), Math.sin(a) * 14, 0xe8d0a0, 0.5, 0.35, 4);
      }
    }
  },
  // 大剣：炎の 竜が うねって とぶ
  ryuen: {
    v: 42,
    up: 0,
    c: 0xff8030,
    aoe: 6,
    make() {
      if (!hasModel('ryu_head')) return new THREE.Group();
      const g = new THREE.Group(),
        h = model('ryu_head', g),
        j = model('ryu_jaw', h),
        m = (MM.ryu ||= new THREE.MeshBasicMaterial({ color: 0xff9a40 }));
      j.position.set(0, -0.2, -0.1);
      j.rotation.x = 0.5;
      h.scale.setScalar(0.62);
      h.traverse(o => o.isMesh && ((o.material = m), (o.castShadow = false)));
      return g;
    },
    fly(s, k, o) {
      const a = Math.atan2(s.to.x - s.from.x, s.to.z - s.from.z) + Math.PI / 2,
        w = Math.sin(k * 11) * 1.5 * Math.sin(k * Math.PI),
        q = V(s.p.x + Math.sin(a) * w, s.p.y + Math.cos(k * 9) * 0.8 * Math.sin(k * Math.PI), s.p.z + Math.cos(a) * w),
        b = s.q || s.from;
      toward(s, o);
      s.m.position.copy(q);
      s.m.scale.setScalar(0.7 + k * 1.3);
      for (let i = 0; i < 9; i++) {
        const u = i / 9;
        spark(
          b.x + (q.x - b.x) * u + rr(-0.5, 0.5),
          b.y + (q.y - b.y) * u + rr(-0.5, 0.5),
          b.z + (q.z - b.z) * u + rr(-0.5, 0.5),
          rr(-1, 1),
          rr(0, 3),
          rr(-1, 1),
          [0xff5018, 0xff9030, 0xffe080][i % 3],
          rr(0.4, 0.8),
          rr(0.4, 0.85),
          -2,
          1
        );
      }
      s.q = q;
    },
    hit(s, p) {
      boomFx(p.x, p.y, p.z, 3.2, 0xff7028);
      shakeAt(0.8, p.x, p.z);
      // 火の 柱
      for (let i = 0; i < 40; i++) {
        const a = rr(0, TAU),
          r = rr(0, 2.2);
        spark(
          p.x + Math.cos(a) * r,
          ground(p.x, p.z, p.y),
          p.z + Math.sin(a) * r,
          -Math.sin(a) * 4,
          rr(8, 20),
          Math.cos(a) * 4,
          [0xff4010, 0xff8028, 0xffd060][i % 3],
          rr(0.5, 1),
          rr(0.5, 1),
          3
        );
      }
    }
  }
});
