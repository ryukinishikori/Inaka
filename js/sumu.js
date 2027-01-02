// 負けた 相手が、つぎの 日から 町に 住みつく。まじめに はたらいて いるが、本人は 複雑な顔
import * as THREE from './three.js';
import { model } from './assets.js';
import { Rig, POSE } from './rig.js';
import { Chains, drawKaiju } from './foes.js';
import { PLACE, heightAt } from './terrain.js';
import { surfaceAt } from './physics.js';
import { props } from './world.js';
import { player } from './player.js';
import { alert } from './villagers.js';
import { life, earn, heal, eat } from './store.js';
import { room } from './rooms.js';
import { puff } from './fx.js';
import { sfx } from './audio.js';

const { conbini: CO, school: SC, hall: HA, plaza: PZ } = PLACE,
  V3 = THREE.Vector3,
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  lam = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }),
  mesh = (g, c, p, x = 0, y = 0, z = 0, o) => {
    const m = new THREE.Mesh(g, lam(c, o));
    m.position.set(x, y, z);
    m.castShadow = true;
    p.add(m);
    return m;
  },
  box = (w, h, d, c, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, p, x, y, z),
  onHead = r => {
    const h = new THREE.Group(),
      b = r.b.head;
    h.quaternion.copy(b.w).invert();
    b.o.add(h);
    return h;
  };
// 文字の 板。L=[文字, 大きさ]の 行
function board(L, w, h, bg = '#fffdf2', fg = '#2a2420', edge = '#b3271e') {
  const c = document.createElement('canvas'),
    k = 256 / Math.max(w, h);
  c.width = w * k;
  c.height = h * k;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 9;
    g.strokeRect(5, 5, c.width - 10, c.height - 10);
  }
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const T = L.reduce((s, q) => s + q[1] * 1.25, 0);
  let y = (c.height - T) / 2;
  for (const [t, s] of L) {
    g.font = `bold ${s}px "Zen Kaku Gothic New", sans-serif`;
    g.fillText(t, c.width / 2, y + s * 0.65, c.width - 20);
    y += s * 1.25;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam(0xffffff, { map: t, side: THREE.DoubleSide }));
}
// 複雑な顔：ハの字の まゆと、たらりと 流れる 汗
function kao(p, x, y, z, s, { w = 1, c = 0x1a1410 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  p.add(g);
  const geo = new THREE.CapsuleGeometry(0.1, 0.62, 4, 8).rotateZ(Math.PI / 2),
    B = [-1, 1].map(i => {
      const m = mesh(geo, c, g, i * 0.62 * w, 0, 0);
      m.castShadow = false;
      m.scale.setScalar(1);
      m.rotation.z = -i * 0.5;
      return m;
    }),
    d = mesh(new THREE.SphereGeometry(0.17, 10, 8), 0x8fd4ff, g, 1.5 * w, 0, 0, { emissive: 0x2a6a90 });
  d.scale.set(0.8, 1.35, 0.6);
  d.castShadow = false;
  g.scale.setScalar(s);
  return t => {
    const k = (t * 0.45) % 1;
    d.position.y = 0.35 - k * 1.7;
    d.visible = k < 0.9;
    B.forEach((m, i) => (m.rotation.z = (i ? -1 : 1) * (0.5 + Math.sin(t * 1.3) * 0.07)));
  };
}
const dull = g =>
  g.traverse(o => {
    if (o.isMesh) o.frustumCulled = false;
  });
const cap = (r, c, badge = 0xf0c040) => {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.166, 0.13, 0.085, 20), c, g, 0, 0.06);
  mesh(new THREE.CylinderGeometry(0.15, 0.166, 0.018, 20), c, g, 0, 0.112);
  mesh(new THREE.CylinderGeometry(0.134, 0.136, 0.07, 20), 0xa82a20, g, 0, -0.012);
  const v = mesh(
    new THREE.CylinderGeometry(0.13, 0.165, 0.012, 16, 1, false, -1.15, 2.3),
    0x0b0d14,
    g,
    0,
    -0.03,
    0.035
  );
  v.rotation.x = 0.22;
  mesh(new THREE.SphereGeometry(0.022, 8, 6), badge, g, 0, 0.066, 0.148);
  const h = onHead(r);
  h.add(g);
  g.position.set(0, 0.2, -0.004);
  g.rotation.x = -0.1;
  g.scale.setScalar(1.04);
  return h;
};
// 手に もつ 旗
function flag(c, w, h, pole = 1) {
  const g = new THREE.Group();
  mesh(new THREE.CylinderGeometry(0.014, 0.014, pole, 6), 0xe8dcc0, g, 0, pole / 2);
  const f = mesh(new THREE.PlaneGeometry(w, h), c, g, w / 2, pole - h / 2, 0, { side: THREE.DoubleSide });
  f.castShadow = false;
  return g;
}

/* ---------- 住人 ---------- */
// at=[x, z, 向き]  H=ふきだしの 高さ  R=話す ときの 距離  body=入れない 円の 半径
const ALL = {
  giant: {
    name: '巨人',
    label: '巨人（駅員 見習い）',
    at: () => [...props.platform.L(-19.5, -7.5), 0.5],
    H: 6.9,
    R: 3.2,
    body: 1.5,
    pitch: 0.42,
    lines: [
      'まもなく、1番線に……電車が まいります。……はい。',
      'この間は、その……。駅を ふんで、すまなかった。',
      '駅員さんの ぼうし、いちばん 大きいので Lだった。',
      'きっぷを 切る はさみが、小さくて 見えない。',
      '線路を またがないで ください。……わたしは、またげるが。',
      '時給 920円。……たおされた 相手に、やとわれた。',
      '「発車 オーライ」と 言うと、となりの 町まで 聞こえるらしい。'
    ],
    build(g) {
      const r = new Rig('giant'),
        k = 6.1 / (r.top + 0.24);
      r.root.scale.setScalar(k);
      g.add(r.root);
      cap(r, 0x1b2a56);
      const face = kao(onHead(r), 0, 0.092, 0.122, 0.066),
        f = flag(0x2fae5a, 0.24, 0.17, 0.42),
        n = board(
          [
            ['駅員', 74],
            ['見習い', 54]
          ],
          0.15,
          0.1
        );
      f.rotation.x = 1.5;
      r.handR.add(f);
      n.position.set(0.1, 0.94, 0.19);
      n.rotation.x = -0.12;
      r.root.add(n);
      let c = 0;
      return (dt, t) => {
        // ときどき 指さし 確認
        c = (c + dt) % 9;
        const p = c < 3 ? Math.sin(clamp(c / 0.5) * 1.57) * (c > 2.4 ? 1 - (c - 2.4) / 0.6 : 1) : 0;
        if (c < dt && near(g, 40)) sfx('whistle2');
        r.set(
          {
            ...POSE.idle(t * 0.6),
            ru: -1.5 * p - 0.05,
            rf: -0.1 - 0.2 * (1 - p),
            ro: 0.12,
            hx: 0.18 * (1 - p),
            ty: 0.1 * p
          },
          7,
          dt
        );
        r.apply();
        face(t);
      };
    }
  },
  tako: {
    name: '大ダコ',
    label: '大ダコ（たこ焼き屋）',
    at: () => [PZ.x - 9.5, PZ.z - 1.5, 0.25],
    H: 5.1,
    R: 2.9,
    body: 2.1,
    pitch: 0.6,
    lines: [
      'いらっしゃい。……中身は、聞かないで ほしい。',
      '足が 8本 あるから、8人ぶん いっぺんに やける。',
      'おいしいと 言われると、うれしい。……うれしいのか？',
      '「たこ、大きめで」と たのまれた。……考えさせて くれ。',
      'タコは 入って いない。こんにゃくだ。……本当だ。',
      'ため池の 家賃が 上がったので、はたらいて いる。'
    ],
    deal: {
      l: 'たこ焼き（300円）',
      f() {
        if (life.yen < 300) return 'お金が たりないな。……足なら あげられるが、いらないか。';
        earn(-300);
        heal(22);
        eat(28);
        sfx('eat');
        return rnd([
          'まいど。……どうだ、うまいか。……そうか……。',
          'はふはふ 食べて いる……。なんとも いえない 気もちだ。',
          'ありがとうございます。……しんせきには 見せられない。'
        ]);
      }
    },
    build(g) {
      const W = 0xe8dcc0,
        R = 0xc8362a;
      // 屋台
      box(3.4, 0.95, 0.9, 0x8a5a34, g, 0, 0.48, 0.9);
      box(3.6, 0.08, 1.1, 0x6a4224, g, 0, 0.98, 0.9);
      box(1.5, 0.1, 0.62, 0x23262a, g, 0, 1.06, 0.92);
      for (const x of [-1.7, 1.7]) for (const z of [0.5, 1.32]) box(0.08, 2.5, 0.08, W, g, x, 1.25, z);
      for (let i = 0; i < 9; i++) {
        const m = box(0.42, 0.05, 1.5, i % 2 ? 0xf6f2e8 : R, g, -1.68 + i * 0.42, 2.56, 0.95);
        m.rotation.x = 0.2;
      }
      const s = board(
        [
          ['たこやき', 62],
          ['本人が やいて います', 22]
        ],
        3.3,
        0.92,
        '#b3271e',
        '#fff6dc',
        '#ffd83a'
      );
      s.position.set(0, 2.12, 1.42);
      g.add(s);
      const s2 = board(
        [
          ['8こ 300円', 50],
          ['※足は 入って いません', 22]
        ],
        1.5,
        0.66
      );
      s2.position.set(-0.85, 0.52, 1.37);
      g.add(s2);
      const ball = new THREE.SphereGeometry(0.075, 10, 8),
        B = [];
      for (let i = 0; i < 18; i++)
        B.push(mesh(ball, 0xc98a3c, g, -0.6 + (i % 6) * 0.24, 1.14, 0.72 + ((i / 6) | 0) * 0.2));
      const h = model('tako_head', g);
      h.scale.setScalar(0.3);
      const face = kao(h, 0, 4.9, 1.95, 1.05, { w: 1.5, c: 0x3a0e10 }),
        hm = mesh(new THREE.TorusGeometry(2.35, 0.3, 8, 24), 0xf4f0e4, h, 0, 5.9, -0.9);
      hm.rotation.x = 1.45;
      const ch = new Chains(g, 'tako_seg', 8, 15, 1),
        o = new V3();
      dull(g);
      let sm = 0;
      return (dt, t) => {
        const b = Math.sin(t * 1.6);
        h.position.set(0, 2.05 + b * 0.04, -0.62);
        h.scale.set(0.3 - b * 0.005, 0.3 + b * 0.01, 0.3 - b * 0.005);
        h.rotation.set(0.12, Math.sin(t * 0.6) * 0.15, b * 0.03);
        face(t);
        ch.draw(
          (i, s) => {
            const a = i - 3.5,
              sd = Math.sign(a);
            if (i > 2 && i < 6) {
              // まえの 3本で、くるくる やく
              const k = (i - 4) * 0.5;
              return new V3(
                k * s * 1.3 + Math.sin(t * 5 + i * 2) * 0.1 * s,
                1.95 + Math.sin(s * 2.7) * 0.3 - s * 0.95 + Math.cos(t * 5 + i * 2) * 0.05 * s,
                -0.25 + s * 1.2
              );
            }
            return new V3(
              a * 0.16 + sd * s * 1.9 + Math.sin(t * 1.1 + i) * 0.1 * s,
              1.95 +
                Math.sin(s * 3 + 0.2) * 0.5 -
                s * 1.75 +
                Math.max(0, s - 0.7) * (1.6 + Math.sin(t * 1.4 + i) * 0.6),
              -0.5 - s * 0.4 + Math.sin(s * 5 + t * 1.2 + i) * 0.18 * s
            );
          },
          s => 0.27 * (1 - s) ** 0.62 + 0.04
        );
        B.forEach((m, i) => (m.rotation.x = t * 4 + i));
        if ((sm -= dt) < 0 && near(g, 30)) {
          sm = 0.35;
          o.set(rr(-0.6, 0.6), 1.25, 0.9);
          g.localToWorld(o);
          puff(o.x, o.y, o.z, 0.5, 1.3, 0xffffff);
        }
      };
    }
  },
  kaiju: {
    name: '山の主 ヤマオロシ',
    label: 'ヤマオロシ（交通安全）',
    at: () => [-62.4, -61.6, 0.62],
    H: 5.2,
    R: 3,
    body: 1.9,
    pitch: 0.5,
    lines: [
      '車が 来て いないか、右、左、右……。わしが いちばん あぶない。',
      'こどもは かわいい。なつかれて こまって いる。',
      '山の 主だったのに、いまは「みどりの おじさん」だ。',
      'この旗を 上げると、車が 止まる。火を ふくより 強い。',
      'ほえると 苦じょうが 来るので、小さく ほえて いる。……がお。',
      '黄色い ぼうしは、PTAが ぬって くれた。……あたたかい。'
    ],
    build(g) {
      const q = new THREE.Group(),
        P = [];
      q.scale.setScalar(0.4);
      g.add(q);
      ['body', 'jaw', 'tail', 'leg', 'leg', 'arm', 'arm'].forEach((n, i) => {
        const m = model('kaiju_' + n, q);
        m.matrixAutoUpdate = false;
        (P[[0, 1, 2, 3, 3, 4, 4][i]] ||= []).push(m);
      });
      dull(q);
      const face = kao(q, 0, 9.42, 2.62, 0.62, { w: 1.15, c: 0x2a2014 }),
        hat = new THREE.Group();
      mesh(new THREE.SphereGeometry(1.25, 20, 10, 0, 6.3, 0, 1.57), 0xffd21e, hat);
      mesh(new THREE.CylinderGeometry(1.9, 1.95, 0.12, 24), 0xffd21e, hat);
      hat.position.set(0, 9.75, 0.55);
      hat.rotation.x = 0.1;
      q.add(hat);
      const f = new THREE.Group(),
        b = board([['横断中', 84]], 1, 0.62, '#ffd21e', '#1a3a8a', '#1a3a8a');
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), 0xffffff, f, 0, 0.95);
      b.position.set(0.5, 1.55, 0);
      f.add(b);
      g.add(f);
      const I = new THREE.Matrix4();
      return (dt, t) => {
        const n = [0, 0, 0, 0, 0],
          w = Math.sin(t * 1.6);
        drawKaiju(I, w * 0.5, 0.1 + Math.max(0, Math.sin(t * 0.7)) * 0.16, (i, m) => P[i][n[i]++].matrix.copy(m));
        f.position.set(0.86, 1.95 + Math.max(0, w) * 0.1, 1.15);
        f.rotation.set(0.1, 0, -0.35 - w * 0.25);
        face(t);
      };
    }
  },
  alien: {
    name: '宇宙人',
    label: '宇宙人（コンビニ バイト）',
    at: () => [CO.x - 6.4, CO.z + 6.3, 0.4],
    H: 1.95,
    R: 1.5,
    body: 0.4,
    pitch: 0.55,
    lines: [
      'イラッシャイマセ。……ワレワレハ、ヒトリ シカ イナイ。',
      '征服ハ、来週ノ シフトノ アトデ。',
      '円盤ニ、駐車違反ノ 紙ヲ ハラレタ。',
      '「袋 イリマスカ」ガ、イチバン ムズカシイ 地球語ダ。',
      'カラアゲヲ 母星ニ 送ッタラ、冷メテ イタ。38年 カカル。',
      '店長ガ 3日 寝テ イナイ。地球人ハ、強イ。'
    ],
    build(g) {
      const r = new Rig('alien');
      r.root.scale.setScalar(1.36);
      g.add(r.root);
      const face = kao(onHead(r), 0, 0.15, 0.1, 0.05, { w: 1 }),
        ap = box(0.26, 0.36, 0.03, 0x2f8f5a, r.root, 0, 0.62, 0.1),
        nm = board([['研修中', 90]], 0.12, 0.06),
        hk = new THREE.Group();
      nm.position.set(0.05, 0.75, 0.122);
      r.root.add(nm);
      mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 6), 0xd8b070, hk, 0, -0.1);
      mesh(new THREE.ConeGeometry(0.13, 0.34, 10), 0xc89a48, hk, 0, -0.75);
      r.handR.add(hk);
      hk.rotation.x = 2.9;
      // 駐車場に とめた 円盤（駐車違反の 紙つき）
      const u = new THREE.Group(),
        s = model('mothership', u);
      s.scale.setScalar(0.058);
      const P = board(
        [
          ['駐車 違反', 70],
          ['日向 警察', 40]
        ],
        0.8,
        0.5,
        '#ffe94a',
        '#b3271e',
        '#b3271e'
      );
      P.position.set(0, 1.02, 1.86);
      P.rotation.x = -0.7;
      u.add(P);
      g.add(u);
      g.userData.park = u;
      dull(u);
      return (dt, t) => {
        r.set(POSE.mow(t * 0.8), 9, dt);
        r.apply();
        face(t);
        s.rotation.y = t * 0.1;
        s.position.y = 0.66 + Math.sin(t * 1.2) * 0.05;
        void ap;
      };
    },
    // 円盤は 駐車場の あいている 区画へ
    place(g) {
      const u = g.userData.park,
        x = -24.1,
        z = 7.4;
      u.position
        .set(x, heightAt(x, z), z)
        .sub(g.position)
        .applyAxisAngle(new V3(0, 1, 0), -g.rotation.y);
      u.rotation.y = -g.rotation.y;
    }
  },
  dokuro: {
    name: 'がしゃどくろ',
    label: 'がしゃどくろ（理科の 標本）',
    at: () => [SC.x + 21, SC.z + 8.2, 0.1],
    H: 6.4,
    R: 3,
    body: 1.9,
    pitch: 0.38,
    lines: [
      '……標本は、しゃべらない。……しゃべらないと、さみしい。',
      '理科の 授業で、ほねの 数を かぞえられる。くすぐったい。',
      'ぜんぶで 206本……の はずが、3本 あまった。',
      '夜は 動いて いい やくそくだ。夜は、ねて いる。',
      'カルシウムの ポスターの 仕事が 来た。',
      'こどもに「やせすぎ」と 心配された。'
    ],
    build(g) {
      const q = new THREE.Group();
      q.scale.setScalar(0.72);
      q.position.y = 0.72;
      g.add(q);
      model('ribcage', q);
      const sk = model('skull', q),
        j = model('skulljaw', sk);
      sk.position.set(0, 6.9, 0.1);
      sk.scale.setScalar(1.25);
      j.position.set(0, -0.12, 0.02);
      const A = [1, -1].map(s => {
        const a = model('bonearm', q),
          h = model('bonehand', a);
        a.position.set(s * 1.75, 5.4, 0.1);
        h.position.y = -3;
        h.scale.setScalar(1.25);
        a.rotation.order = h.rotation.order = 'YXZ';
        return [a, h, s];
      });
      const face = kao(sk, 0, 0.5, 1.02, 0.3, { w: 1, c: 0x4a4238 }),
        b = board(
          [
            ['こっかく 標本', 42],
            ['さわらないで ください', 22],
            ['（本人も そう 言って います）', 15]
          ],
          1.9,
          0.95
        );
      b.position.set(0, 1.0, 1.72);
      b.rotation.x = -0.14;
      g.add(b);
      for (const x of [-0.8, 0.8]) box(0.07, 1, 0.07, 0xb9a27c, g, x, 0.5, 1.68);
      dull(q);
      return (dt, t) => {
        // 人が 見て いる ときは 標本らしく 止まる
        const k = 0.25 + 0.75 * clamp((Math.hypot(player.pos.x - g.position.x, player.pos.z - g.position.z) - 5) / 9);
        sk.rotation.set(0.1, Math.sin(t * 0.4) * 0.3 * k, Math.sin(t * 0.7) * 0.06 * k);
        j.rotation.x = 0.06 + Math.max(0, Math.sin(t * 7)) * 0.14 * (Math.sin(t * 0.8) > 0.6 ? k : 0.04);
        for (const [a, h, s] of A) {
          a.rotation.set(-0.1 + Math.sin(t * 0.8 + s) * 0.1 * k, 0, s * 0.16);
          h.rotation.set(-0.1, 0, 0);
        }
        face(t);
      };
    }
  },
  tanabata: {
    name: '織姫と 彦星',
    label: '織姫と 彦星（転入 手つづき）',
    at: () => [HA.x - 10.5, HA.z + 11.6, 0.15],
    H: 2.25,
    R: 2,
    body: 0.9,
    pitch: 1.2,
    lines: [
      '毎日 会えるように なったら、けんかが ふえました。',
      '「ゴミの 日は 何曜日か」で、もう 3日 口を きいて いません。',
      '年に 1回の ほうが、よかったかも しれません。',
      '転入届の「まえの 住所」の らんに、天の川と 書いたら、もどされました。',
      '短ざくの ねがいごとを、ぜんぶ じぶんたちで かなえて います。つかれました。',
      '彦星が、牛を 駅前に つないで おこられました。'
    ],
    build(g) {
      const R = ['orihime', 'hikoboshi'].map((n, i) => {
        const r = new Rig(n);
        r.root.scale.setScalar(1.18);
        r.root.position.x = i ? 0.75 : -0.75;
        r.root.rotation.y = i ? 0.75 : -0.75; // そっぽを むいて いる
        g.add(r.root);
        return r;
      });
      const F = R.map(r => kao(onHead(r), 0, 0.085, 0.118, 0.048)),
        p = board([['転入届', 88]], 0.2, 0.26);
      R[0].handR.add(p);
      p.rotation.x = 1.2;
      return (dt, t) => {
        R[0].set({ ...POSE.fold(t), hx: 0.1 + Math.sin(t * 0.7) * 0.05 }, 8, dt);
        R[1].set({ ...POSE.fold(t + 2), hx: 0.14 }, 8, dt);
        const k = Math.max(0, Math.sin(t * 0.5)) ** 8; // ちらっと 見る
        R[0].c.hy = -0.9 * k;
        R[1].c.hy = 0.9 * Math.max(0, Math.sin(t * 0.5 + 0.7)) ** 8;
        for (const r of R) r.apply();
        for (const f of F) f(t);
      };
    }
  },
  suika: {
    name: 'スイカ大王',
    label: 'スイカ大王（直売所）',
    at: () => [props.choku[0] - 1.2, props.choku[1] - 7.4, 1.57],
    H: 3.3,
    R: 2.6,
    body: 1.8,
    pitch: 0.48,
    lines: [
      'スイカは いらんか。……わしの しんせきだ。',
      'よく 冷えて おるぞ。……ふくざつな 気分だ。',
      'たねは はかないで くれ。そいつは おいっ子だ。',
      'たたいて いい音の するのが、うまい。……わしを たたくな。',
      'スイカわりの 季節は、ねむれない。',
      '1玉 売れると、うれしくて、かなしい。'
    ],
    deal: {
      l: 'スイカを 買う（500円）',
      f() {
        if (life.yen < 500) return 'お金が たりん。……ほっと した。';
        earn(-500);
        heal(35);
        eat(30);
        sfx('eat');
        return rnd([
          '……まいど。だいじに 食べて やって くれ。',
          'いま 食べるのか。ここでか。……そうか。',
          'あいつは、あまくて いい やつだった。'
        ]);
      }
    },
    build(g) {
      const q = new THREE.Group(),
        up = new THREE.Group();
      q.scale.setScalar(0.3);
      g.add(q);
      up.position.set(0, 0, -4.6);
      q.add(up);
      model('suikao', up).position.set(0, 0, 4.6);
      model('suikao_jaw', q);
      const face = kao(up, 0, 2.75, 9.55, 1.75, { w: 1.25, c: 0x0a1c0c });
      box(2.6, 0.75, 0.8, 0x9a6b40, g, 0, 0.38, 2.15);
      const S = new THREE.SphereGeometry(0.2, 14, 10);
      for (let i = 0; i < 5; i++) {
        const m = mesh(S, i % 2 ? 0x2f7a35 : 0x25682c, g, -0.95 + i * 0.47, 0.93, 2.1 + (i % 2) * 0.12);
        m.scale.set(1, 0.95, 1);
      }
      const b = board(
        [
          ['スイカ 500円', 48],
          ['生産者：わし', 30]
        ],
        1.5,
        0.62
      );
      b.position.set(0, 0.4, 2.57);
      g.add(b);
      dull(q);
      return (dt, t) => {
        const h = Math.abs(Math.sin(t * 1.5));
        q.position.y = 1.44 + h * 0.06;
        q.scale.set(0.3 * (1.02 - h * 0.03), 0.3 * (0.98 + h * 0.03), 0.3 * (1.02 - h * 0.03));
        up.rotation.x = -0.1 - 0.08 * Math.max(0, Math.sin(t * 1.7));
        face(t);
      };
    }
  },
  ryu: {
    name: '雲の竜',
    label: '雲の竜（物ほしざお）',
    at: () => [-88, -17.2, 0],
    H: 3.1,
    R: 2,
    body: 0,
    pitch: 0.4,
    lines: [
      '……動かないで いるのが、仕事だ。',
      '天気を よく できるので、せんたく物が 早く かわく。',
      'きみの パンツが、つのに かかって いる。',
      'むかしは 雨ごいされた。いまは「きょうは 降らさないで」と 言われる。',
      'おかあさんには、さからえない。わしも、きみも。',
      'ちくわではない。……ちくわでは、ないぞ。'
    ],
    build(g0) {
      const W = 0x9a7a52,
        L = 4.1,
        g = new THREE.Group();
      g.position.x = -3.4;
      g0.add(g);
      for (const x of [-L, L]) {
        box(0.12, 2.5, 0.12, W, g, x, 1.25, 0);
        box(0.12, 0.1, 0.7, W, g, x, 2.42, 0);
      }
      const c = new Chains(g, 'ryu_seg', 1, 34, 1);
      c.F = new V3(0, -1, 0.5);
      const h = model('ryu_head', g),
        j = model('ryu_jaw', h);
      j.position.set(0, -0.2, -0.1);
      h.scale.setScalar(0.34);
      const face = kao(h, 0, 2.05, 1.05, 0.8, { w: 1.1, c: 0x14381e }),
        at = (s, t) => {
          // さおの 上に のび、両はしは たれて いる
          const u = (s - 0.5) * 12.6,
            d = Math.max(0, Math.abs(u) - L);
          return new V3(
            clamp(u, -L - 0.55, L + 0.55),
            2.62 - (1 - (clamp(u, -L, L) / L) ** 2) * 0.28 - d * 0.62 + Math.sin(t * 1.1 + s * 9) * 0.02,
            Math.sin(s * 14) * 0.05
          );
        };
      // せんたく物
      const C = [0xffffff, 0x7fb0d8, 0xf0c95c, 0xffffff, 0xe79f8a, 0x8fbf8a].map((k, i) => {
        const s = new THREE.Shape(),
          w = i % 3 === 1 ? 0.34 : 0.3;
        if (i % 3 === 2) {
          // パンツ
          s.moveTo(-0.24, 0).lineTo(0.24, 0).lineTo(0.27, -0.34).lineTo(0.06, -0.34).lineTo(0, -0.2);
          s.lineTo(-0.06, -0.34).lineTo(-0.27, -0.34);
        } else {
          s.moveTo(-w, 0)
            .lineTo(w, 0)
            .lineTo(w + 0.2, -0.24)
            .lineTo(w + 0.04, -0.33)
            .lineTo(w, -0.22);
          s.lineTo(w, -0.82)
            .lineTo(-w, -0.82)
            .lineTo(-w, -0.22)
            .lineTo(-w - 0.04, -0.33)
            .lineTo(-w - 0.2, -0.24);
        }
        const m = mesh(new THREE.ShapeGeometry(s), k, g, -3.1 + i * 1.22, 2.05, 0, { side: THREE.DoubleSide });
        return m;
      });
      dull(g);
      return (dt, t) => {
        c.draw(
          (i, s) => at(s, t),
          s => 0.33 * Math.sin(Math.PI * clamp(0.2 + s * 0.78)) ** 0.6
        );
        const e = at(1, t);
        h.position.set(e.x + 0.12, e.y + 0.1, 0.1);
        h.rotation.set(0.25 + Math.sin(t * 0.7) * 0.06, 0.35 + Math.sin(t * 0.4) * 0.15, 0, 'YXZ');
        j.rotation.x = 0.06;
        face(t);
        C.forEach((m, i) => {
          m.position.y = at((m.position.x / 12.6 + 0.5) * 1, t).y - 0.24;
          m.rotation.x = Math.sin(t * 1.9 + i * 1.3) * 0.14 + 0.05;
        });
      };
    }
  }
};
const rnd = a => a[(Math.random() * a.length) | 0];
const near = (g, r) => Math.hypot(g.position.x - player.pos.x, g.position.z - player.pos.z) < r;
export const SUMU = ALL;
let scene;
const L = {}; // つくった 住人
export const lives = k => life.sumu[k] !== undefined && life.day > life.sumu[k];
function make(k) {
  const D = ALL[k],
    [x, z, f] = D.at(),
    g = new THREE.Group();
  g.position.set(x, surfaceAt(x, z, heightAt(x, z) + 1).y, z);
  g.rotation.y = f;
  scene.add(g);
  const n = {
    id: 'sumu_' + k,
    k,
    g,
    label: D.label,
    pitch: D.pitch,
    crowd: true, // 会話は 名まえの ない 人と 同じ しくみ
    b: 4,
    pos: g.position.clone(),
    face: f,
    tall: D.H,
    far: 70,
    R: D.R,
    deal: D.deal,
    stay: 0,
    talkT: 0,
    li: Math.floor(Math.random() * D.lines.length),
    look() {},
    own: () => D.lines[n.li++ % D.lines.length]
  };
  n.step = D.build(g, n);
  D.place?.(g);
  return n;
}
export function initSumu(s, fun) {
  scene = s;
  // まえの 版で かって いた 相手も、もう 住んで いる
  for (const k in ALL) if (fun[k] && life.sumu[k] === undefined) life.sumu[k] = 0;
}
let t = 0;
export function updateSumu(dt, film) {
  t += dt;
  const p = player.pos,
    out = room.key === null && !alert.on && !film;
  for (const k in ALL) {
    const on = lives(k);
    let n = L[k];
    if (!n) {
      if (!on || !out) continue;
      const [x, z] = ALL[k].at();
      if (Math.hypot(x - p.x, z - p.z) > 130) continue;
      n = L[k] = make(k);
    }
    const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
    n.g.visible = on && out && d < 135;
    if (!n.g.visible) continue;
    n.talkT = Math.max(0, n.talkT - dt);
    n.step(dt, t);
    // 体の 中には 入れない
    const r = ALL[k].body + (player.car ? 1.6 : 0.3);
    if (ALL[k].body && d < r && !player.lock) {
      const q = r / Math.max(d, 0.05);
      p.x = n.pos.x + (p.x - n.pos.x) * q;
      p.z = n.pos.z + (p.z - n.pos.z) * q;
    }
  }
}
// 話せる 住人（うしろからでも、体の 大きさの ぶん 遠くから とどく）
export function nearestSumu(p) {
  for (const k in L) {
    const n = L[k];
    if (n.g.visible && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < n.R + 1.4 && Math.abs(n.pos.y - p.y) < 2) return n;
  }
  return null;
}
export const sumuDbg = { L, all: () => Object.keys(ALL).forEach(k => (life.sumu[k] = 0)) };
