// スイカを たおした あと：川で ひやして、村じゅうで スイカパーティー（映像）
import * as THREE from './three.js';
import { MAT, model } from './assets.js';
import { player, cam } from './player.js';
import { npcs, who, hush } from './villagers.js';
import { surfaceAt } from './physics.js';
import { waterAt } from './terrain.js';
import { mow } from './ground.js';
import { time, weather } from './daynight.js';
import { spark, splash } from './fx.js';
import { sfx, jingle } from './audio.js';

const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t),
  N = Math.PI;
const CX = 160.6,
  CZ = -203.4,
  RX = 173.4,
  RZ = -203.5;
let scene, eye, A; // 会場と、川の ひやす 場所
const L = (c, o) => new THREE.MeshLambertMaterial({ color: c, ...o }),
  gy = (x, z) => surfaceAt(x, z, 90).y;
let K = null;
function kit() {
  if (K) return K;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    R = (r, f) => {
      g.fillStyle = f;
      g.beginPath();
      g.arc(128, 128, r, 0, 7);
      g.fill();
    };
  R(128, '#1d5a24');
  R(120, '#dff0c4');
  R(112, '#f7a0a0');
  R(106, '#e2303c');
  const q = g.createRadialGradient(128, 128, 0, 128, 128, 106);
  q.addColorStop(0, '#ff6a6a90');
  q.addColorStop(1, '#e2303c00');
  g.fillStyle = q;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#1a1010';
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 9 + j * 7; i++) {
      const a = (i / (9 + j * 7)) * 6.283 + j * 0.2,
        r = 48 + j * 34;
      g.save();
      g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      g.rotate(a);
      g.beginPath();
      g.ellipse(0, 0, 6, 3.4, 0, 0, 7);
      g.fill();
      g.restore();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const red = L(0xffffff, { map: t, side: THREE.DoubleSide }),
    rind = L(0x1d5a24, { side: THREE.DoubleSide }),
    sg = new THREE.CircleGeometry(0.13, 18, N, N),
    eg = new THREE.CylinderGeometry(0.13, 0.13, 0.03, 18, 1, true, N / 2, N).rotateX(-N / 2),
    half = new THREE.SphereGeometry(1, 22, 12, 0, N * 2, 0, N / 2),
    disc = new THREE.CircleGeometry(1, 30).rotateX(-N / 2);
  return (K = {
    slice() {
      const o = new THREE.Group();
      for (const s of [-1, 1]) {
        const m = new THREE.Mesh(sg, red);
        m.position.z = s * 0.015;
        o.add(m);
      }
      const e = new THREE.Mesh(eg, rind);
      o.add(e);
      o.traverse(m => {
        m.castShadow = true;
      });
      return o;
    },
    half(r) {
      const o = new THREE.Group(),
        a = new THREE.Mesh(half, rind),
        b = new THREE.Mesh(disc, red);
      a.rotation.x = N;
      o.add(a, b);
      o.scale.setScalar(r);
      o.traverse(m => {
        m.castShadow = true;
      });
      return o;
    }
  });
}
const cap = s => {
  $('cap').textContent = s;
  $('cap').classList.remove('in');
  void $('cap').offsetWidth;
  if (s) $('cap').classList.add('in');
};

export function party(done) {
  let i = -1,
    t = 0,
    T = 0,
    hour = 0,
    home = null;
  const objs = [],
    cast = [],
    bob = [],
    add = (o, x, y, z, ry = 0, s = 1) => {
      o.position.set(x, y, z);
      o.rotation.y = ry;
      o.scale.multiplyScalar(s);
      scene.add(o);
      objs.push(o);
      return o;
    },
    wy = waterAt(RX, RZ);
  let grass = null,
    whole,
    halves = [],
    king,
    sprout,
    cut = false,
    G;
  const head = (r, o, y = -0.025, z = 0.172) => {
      const h = new THREE.Group(),
        b = r.b.head;
      h.quaternion.copy(b.w).invert();
      b.o.add(h);
      o.position.set(0, y, z);
      o.rotation.x = -0.5;
      h.add(o);
      objs.push({ h, b });
    },
    lerp = (a, b, k) => V(...a).lerp(V(...b), k),
    at = (x, y, z) => V(x, gy(x, z) + y, z);
  const SHOT = [
    [
      3.8,
      k => [lerp([RX - 0.6, wy + 0.6, RZ + 6.4], [RX + 0.5, wy + 1, RZ + 4.6], k), V(RX + 1.6, wy + 0.45, RZ - 2.5)],
      52,
      () => {
        cap('その日の 午後。たおした スイカは、川で ひやしました。');
        sfx('splash', 0.5);
      }
    ],
    [
      3.9,
      k => [
        lerp([RX - 0.6, wy + 1.15, RZ - 1.1], [RX - 0.1, wy + 1.35, RZ - 1.9], k),
        V(king.position.x, wy + 1.35, king.position.z)
      ],
      50,
      () => {
        cap('スイカ大王「……つめたくて、キモチイイ。まけて よかった」');
        sfx('hyudoro', 0.35);
      }
    ],
    [
      3.6,
      k => [at(CX + 2.35 - k * 0.35, 1.25 + k * 0.1, CZ + 0.75), at(CX - 0.2, 1.02, CZ)],
      50,
      () => {
        cap(`${who.jii.label}「いくぞ。……せーの！」`);
        who.jii.pose = 'chop';
        who.jii.hold('kuwa');
        sfx('taiko', 0.9);
      }
    ],
    [
      4.6,
      k => [at(CX - 7.2 + k * 0.8, 2.3 + k * 2.1, CZ + 3.4 - k * 1.2), at(CX + 1.2, 0.5 - k * 0.3, CZ - 0.9)],
      54,
      () => {
        cap('「いただきまーす！！」');
        sfx('cheer');
        jingle();
        for (const c of cast) if (c.n !== who.jii) c.n.pose = c.stand ? 'cheer' : 'agura';
      }
    ],
    [
      3.8,
      k => {
        const a = 0.55 + k * 0.95,
          r = 2.1;
        return [
          at(CX + Math.cos(a) * r, 0.95, CZ + Math.sin(a) * r),
          at(CX + Math.cos(a + 0.12) * 4.7, 0.72, CZ + Math.sin(a + 0.12) * 4.7)
        ];
      },
      48,
      () => {
        cap('「あまい！」「キンキンに ひえてる！」「タネが しゃべった！」');
        sfx('eat');
      }
    ],
    [
      3.8,
      k => {
        const p = player.pos,
          f = player.face,
          a = f + 0.55 - k * 0.5;
        return [
          V(p.x + Math.sin(a) * (1.75 - k * 0.2), p.y + 0.85, p.z + Math.cos(a) * (1.75 - k * 0.2)),
          V(p.x, p.y + 0.66, p.z)
        ];
      },
      46,
      () => {
        cap('ぼくは、4きれ 食べた。おなかが たぷたぷ いう。');
        sfx('eat');
      }
    ],
    [
      4.6,
      k => [at(CX + 5.1 - k * 0.6, 0.36 + k * 0.06, CZ - 1.2), at(CX + 3.6, 0.24 + k * 0.05, CZ - 2.1)],
      42,
      () => {
        cap('……その夜、タネから なにかが 出てきた ことを、まだ だれも 知らない。');
        sfx('hyudoro', 0.5);
        time.set(19.1);
        player.hide = true;
        for (const c of cast) c.n.gone = true;
      }
    ]
  ];
  const nextShot = () => {
    i++;
    t = 0;
    if (SHOT[i]) SHOT[i][3]();
  };
  return {
    film: true,
    calm: true,
    label: () => '',
    bgm: 'asobi',
    enter() {
      G = kit();
      $('app').classList.add('film');
      hush();
      hour = time.hour;
      time.set(15.9);
      weather.force = 0;
      home = [player.pos.clone(), player.face, cam.yaw];
      player.lock = true;
      player.hold = '';
      player.speed = 0;
      grass = mow([
        [CX - 0.3, CZ + 3.9, 6.2, 2.4],
        [CX - 3.9, CZ, 2.4, 6],
        [CX - 0.3, CZ - 3.9, 6.2, 2.4],
        [CX + 4.3, CZ - 1.6, 2.6, 2.4]
      ]);
      // 川：ふつうの スイカ・スイカ兵・大王（あたまに てぬぐい）
      for (let j = 0; j < 15; j++) {
        const x = RX + rr(-2.3, 1.6),
          z = RZ - 5.2 + j * 0.62 + rr(-0.3, 0.3),
          o = add(model('suika', new THREE.Group()).parent, x, wy - 0.12, z, rr(0, 6), 1.7);
        bob.push([o, rr(0, 6), wy - 0.12, 0.05]);
      }
      for (let j = 0; j < 4; j++) {
        const o = add(
            model('suikahei', new THREE.Group()).parent,
            RX + 2.5 + (j % 2) * 1.5,
            wy - 1.02,
            RZ - 0.2 + j * 1.75,
            -N / 2 + rr(-0.3, 0.3),
            0.95
          ),
          w = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.3), L(0xf6f6f2));
        w.position.y = 1.46;
        o.add(w);
        bob.push([o, rr(0, 6), wy - 1.02, 0.08]);
      }
      {
        const o = new THREE.Group();
        model('suikao', o);
        model('suikao_jaw', o);
        king = add(o, RX + 5.6, wy + 0.75, RZ - 5.6, -N / 2 + 0.25, 0.4);
        const w = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 2.2), L(0xf6f6f2));
        w.position.set(0, 4.95, 0);
        o.add(w);
        for (const s of [-0.9, 0.9]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.47, 2.22), L(0x3a6ac0));
          b.position.set(s, 4.95, 0);
          o.add(b);
        }
        bob.push([o, 1, wy + 0.75, 0.1]);
      }
      // シートと 台
      const sheet = [L(0x2f6fd0), L(0xd8504a)];
      for (const [x, z, w, d, r, m] of [
        [-0.3, 3.9, 6.4, 2.6, 0.05, 0],
        [-3.9, 0, 2.6, 6.2, -0.04, 1],
        [-0.3, -3.9, 6.4, 2.6, -0.05, 0]
      ]) {
        const o = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), sheet[m]);
        o.receiveShadow = true;
        add(o, CX + x, gy(CX + x, CZ + z) + 0.05, CZ + z, r);
      }
      const ty = gy(CX, CZ),
        wood = MAT.wood;
      for (const [x, y, z, w, h, d] of [
        [0, 0.68, 0, 0.8, 0.06, 2.3],
        [-0.3, 0.34, -1, 0.07, 0.66, 0.07],
        [0.3, 0.34, -1, 0.07, 0.66, 0.07],
        [-0.3, 0.34, 1, 0.07, 0.66, 0.07],
        [0.3, 0.34, 1, 0.07, 0.66, 0.07]
      ]) {
        const q = new THREE.BoxGeometry(w, h, d);
        q.setAttribute(
          'color',
          new THREE.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0.8), 3)
        );
        const o = new THREE.Mesh(q, wood);
        o.castShadow = o.receiveShadow = true;
        add(o, CX + x, ty + y, CZ + z);
      }
      whole = add(model('suika', new THREE.Group()).parent, CX, ty + 0.7, CZ, 0.4, 2.1);
      for (const s of [-1, 1]) {
        const h = add(G.half(0.35), CX, ty + 1.06, CZ + s * 0.42);
        h.visible = false;
        halves.push([h, s]);
      }
      for (let j = 0; j < 8; j++) {
        const s = add(
          G.slice(),
          CX + (j % 2 ? 0.2 : -0.2),
          ty + 0.84,
          CZ + (j < 4 ? -1.02 : 0.68) + (j % 4) * 0.1,
          N / 2
        );
        s.rotation.x = 0.1;
      }
      sprout = add(new THREE.Group(), CX + 3.6, gy(CX + 3.6, CZ - 2.1) - 0.34, CZ - 2.1, 0.95);
      const f = model('suikaface', sprout);
      f.scale.setScalar(0.8);
      for (const s of [-1, 1]) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), L(0x5cb83c));
        l.scale.set(1.3, 0.25, 0.7);
        l.position.set(s * 0.09, 0.36, 0);
        l.rotation.z = s * 0.5;
        sprout.add(l);
      }
      // 村の 人 ぜんいん：わに なって すわる。ざぶざぶ 川がわは あける
      const P = npcs.filter(n => n.pos.x < 900 || n.staff || n.stops),
        seats = [];
      for (let j = 0; j < 9; j++) seats.push([3.1, 0.75 + (j * (N * 2 - 1.5)) / 8]);
      for (let j = 0; j < 17; j++) seats.push([4.75, 0.55 + (j * (N * 2 - 1.1)) / 16]);
      let m = 0;
      for (const n of P.slice(0, 26)) {
        cast.push({
          n,
          k: [
            n.pos.clone(),
            n.face,
            n.pose,
            n.item,
            n.seat,
            n.out,
            n.gone,
            n.fly,
            n.held,
            n.ctrl,
            n.path,
            n.wait,
            n.ghost
          ]
        });
        const c = cast[cast.length - 1];
        n.hold(null);
        n.held = null;
        n.fly = null;
        n.out = false;
        n.gone = false;
        n.v = 0;
        n.roll = n.spin = n.lift = 0;
        n.path = [];
        n.ctrl = a => {
          a.root.visible = true;
        };
        let x, z;
        if (n === who.jii) {
          x = CX - 0.85;
          z = CZ;
          n.face = N / 2;
          n.pose = 'idle';
          n.seat = null;
          c.stand = 1;
        } else {
          if (m === 4) m++;
          const [r, a] = seats[m++ % seats.length];
          x = CX + Math.cos(a) * r;
          z = CZ + Math.sin(a) * r;
          n.face = Math.atan2(CX - x, CZ - z);
          n.pose = 'agura';
          n.seat = 0.1;
          head(n.rig, G.slice());
        }
        n.pos.set(x, gy(x, z) + (n.seat ? 0.05 : 0), z);
      }
      {
        const [r, a] = seats[4],
          x = CX + Math.cos(a) * r,
          z = CZ + Math.sin(a) * r;
        player.pos.set(x, gy(x, z) + 0.05, z);
        player.face = Math.atan2(CX - x, CZ - z);
        player.pose = 'agura';
        player.air = false;
        player.hide = false;
        head(player.rig, G.slice(), -0.01, 0.16);
      }
      nextShot();
    },
    exit() {
      grass?.();
      player.hide = false;
      for (const o of objs) o.h ? o.b.o.remove(o.h) : scene.remove(o);
      for (const { n, k } of cast) {
        [, n.face, n.pose, , n.seat, n.out, n.gone, n.fly, n.held, n.ctrl, n.path, n.wait, n.ghost] = k;
        n.pos.copy(k[0]);
        n.hold(k[3]);
        n.v = 0;
        n.act = null;
      }
      $('app').classList.remove('film');
      cap('');
      weather.force = null;
      time.set(hour > 15.9 ? hour : 16.3);
      if (home) {
        player.pos.copy(home[0]);
        player.face = home[1];
        cam.yaw = home[2];
      }
      player.pose = null;
      player.hold = 'net';
      A.fun('spaty');
      done?.();
    },
    act() {
      if (t > 0.5) t = 99;
    },
    update(dt) {
      t += dt;
      T += dt;
      if (t > SHOT[i][0]) {
        nextShot();
        if (!SHOT[i]) {
          i = SHOT.length - 1;
          A.end();
          return;
        }
      }
      for (const [o, a, y, h] of bob) {
        o.position.y = y + Math.sin(T * 1.7 + a) * h;
        o.rotation.z = Math.sin(T * 1.1 + a) * h * 1.3;
      }
      if (i < 2 && Math.random() < dt * 9) {
        const b = bob[(Math.random() * bob.length) | 0][0].position;
        splash(b.x, b.z, 0.12, wy);
      }
      if (i === 2) {
        const u = t;
        if (u > 1.5 && !cut) {
          cut = true;
          who.jii.pose = 'kiri';
          whole.visible = false;
          for (const [h] of halves) h.visible = true;
          sfx('slash');
          sfx('crash', 0.5);
          player.shake = 0.2;
          for (let j = 0; j < 60; j++)
            spark(
              CX + rr(-0.3, 0.3),
              whole.position.y + 0.4,
              CZ + rr(-0.3, 0.3),
              rr(-4, 4),
              rr(1, 6),
              rr(-4, 4),
              j % 4 ? 0xff4450 : 0x181010,
              rr(0.5, 1.1),
              rr(0.05, 0.12),
              10
            );
          cap('パッカーン！！');
        }
        if (cut) {
          const e = clamp((u - 1.5) / 0.5),
            q = 1 - (1 - e) ** 3;
          for (const [h, s] of halves) {
            h.position.z = CZ + s * (0.2 + q * 0.36);
            h.rotation.x = s * (1 - q) * 1.5;
          }
        }
      }
      if (i > 2 && i < 6 && Math.random() < dt * 14) {
        const c = cast[(Math.random() * cast.length) | 0].n,
          p = c.pos,
          f = c.face;
        if (c !== who.jii)
          spark(
            p.x + Math.sin(f) * 0.25,
            p.y + 0.78,
            p.z + Math.cos(f) * 0.25,
            Math.sin(f) * 2 + rr(-0.6, 0.6),
            rr(1, 2),
            Math.cos(f) * 2 + rr(-0.6, 0.6),
            0x140c0c,
            0.6,
            0.05,
            9
          );
      }
      if (i === 6) {
        const u = ease(clamp((t - 1) / 1.6));
        sprout.position.y = gy(CX + 3.6, CZ - 2.1) - 0.34 + u * 0.38;
        sprout.rotation.y = 0.95 + Math.sin(T * 9) * 0.05 * u;
        if (t > 1 && t < 2.4 && Math.random() < dt * 30)
          spark(
            sprout.position.x + rr(-0.12, 0.12),
            gy(CX + 3.6, CZ - 2.1) + 0.03,
            sprout.position.z + rr(-0.12, 0.12),
            rr(-0.7, 0.7),
            rr(0.6, 1.6),
            rr(-0.7, 0.7),
            0x6a4a2c,
            0.6,
            0.07,
            9
          );
      }
      const s = SHOT[i],
        [p, l] = s[1](ease(clamp(t / s[0])));
      eye.position.copy(p);
      eye.lookAt(l);
      if (eye.fov !== s[2]) {
        eye.fov = s[2];
        eye.updateProjectionMatrix();
      }
    }
  };
}
export function initParty(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
}
export const partyNow = () => A.fade(() => A.setMode(party()));
