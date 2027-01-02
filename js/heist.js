// ごうとうごっこ：水玉の てぬぐいと 水でっぽうで 店を おそい、おまわりさんから にげきる。お金は 町づくりに
import { caption } from './cast.js';
import * as THREE from './three.js';
import { MAT, model } from './assets.js';
import { PLACE } from './map.js';
import { player, cam, warpTo, jump } from './player.js';
import { surfaceAt, resolve, blocked } from './physics.js';
import { Npc, npcs, who, say } from './villagers.js';
import { fade, room } from './rooms.js';
import { life, earn, saveLife, wrong } from './store.js';
import { spark, puff, splash } from './fx.js';
import { sfx, jingle } from './audio.js';
import { toast } from './memories.js';
import { aimAt } from './hints.js';
import { isBuilt, cityDbg, KOBAN, broken } from './city.js';
import { props } from './world.js';
import * as events from './events.js';

const $ = id => document.getElementById(id),
  V = (x, y, z) => new THREE.Vector3(x, y, z),
  rr = (a, b) => a + Math.random() * (b - a),
  pick = a => a[(Math.random() * a.length) | 0],
  clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  ease = t => t * t * (3 - 2 * t),
  yen = n => Math.round(n).toLocaleString() + '円';
const { super: SU, conbini: CO, home: HO, baa: BB, shrine: SH, clubhouse: CH } = PLACE;
let scene,
  eye,
  A,
  cops = [],
  gear = null,
  goal = null;
const front = (key, dx = 0) => {
  const e = cityDbg.H.get(key);
  if (!e) return null;
  const s = Math.sin(e.ry),
    c = Math.cos(e.ry),
    d = (Math.abs(s) > 0.5 ? (e.cd ? e.cd : e.w) : e.cd || e.d) / 2 + 2;
  return [e.x + s * d + c * dx, e.z + c * d - s * dx, e.ry, key];
};
// at = [x, z, 店の まえの 向き]
const SHOPS = {
  conbini: {
    n: 'ヒナタマート',
    at: () => [CO.x + 7.2, CO.z + 7, 0],
    who: 'ten',
    pay: [900, 1500],
    cops: 2,
    say: 'ひいっ！　この シャツ、さっき アイロン かけたのに！'
  },
  super: {
    n: 'スーパーひなた',
    at: () => [SU.x - 19, SU.z + 14.6, 0],
    who: 'part',
    pay: [2200, 3600],
    cops: 3,
    say: 'やめて！　特売の チラシが ぬれちゃう！'
  },
  bank: {
    n: '日向銀行',
    at: () => isBuilt('bank') && front('h70'),
    who: 'kacho',
    pay: [7000, 11000],
    cops: 4,
    say: 'け、件の お金は こちらに。はんこは いりますか？'
  },
  dept: {
    n: 'ヒナタ百貨店',
    at: () => isBuilt('dept') && front('dept0'),
    who: 'neesan',
    pay: [16000, 24000],
    cops: 5,
    say: '水は こまります！　きょう 美容院 行ったんです！'
  }
};
const HIDE = [
  ['ひみつ基地', -212.4, -146.5],
  ['神社の 石段', SH.x, SH.z + 46],
  ['おばあちゃんちの うら', BB.x + 2, BB.z + 12],
  ['野球場の クラブハウス', CH.x - 10, CH.z + 2],
  ['学校の うら', -98, -131],
  ['川の 土手', -41, 79],
  ['水の 公園', 119, -28],
  ['うちの うら', HO.x - 8, HO.z + 9],
  ['南の 田んぼ', -14, 150]
];
// つづけて やるほど、おまわりさんが ふえて 足も 速くなり、金庫の お金は へる
const heat = () => life.city.heat,
  copsFor = S => Math.min(8, S.cops + heat()),
  cut = () => 0.9 ** heat(),
  // つかまった ときの 罰金：その 店の もうけの 半分くらい。お金もちは 財布の 1わり（持っている ぶんまで）
  fineOf = k =>
    Math.min(life.yen, Math.round(Math.max((SHOPS[k].pay[0] + SHOPS[k].pay[1]) / 4, life.yen * 0.1) / 100) * 100),
  WATER = 6;
const closed = k => life.city.rob[k] === life.day || broken().includes(SHOPS[k].at()?.[3]);

/* ---------- 店の まえで ---------- */
function shopMenu(k) {
  const S = SHOPS[k];
  if (events.busy()) return;
  const hit = closed(k),
    h = heat(),
    [lo, hi] = S.pay.map(v => Math.round((v * cut()) / 100) * 100);
  A.menu(
    S.n,
    `${hit ? 'シャッターが しまっている。「本日 休業」' : `……やる？${h ? `　警戒 ${'●'.repeat(h)}${'○'.repeat(5 - h)}` : ''}`}`,
    [
      [
        '「金を 出せ！」と 言ってみる',
        `${lo.toLocaleString()}〜${hi.toLocaleString()}円`,
        !hit,
        () => A.setMode(job(k)),
        `おまわりさん ${copsFor(S)}人　つかまると −${yen(fineOf(k))}`
      ],
      ...(k === 'dept'
        ? [
            [
              'おみやげを 買う（ヒナタまんじゅう）',
              '500円',
              life.yen >= 500,
              () => {
                earn(-500);
                life.hp = Math.min(100, life.hp + 60);
                saveLife();
                sfx('eat');
                toast('ヒナタまんじゅう', '体力 ＋60', 3);
              }
            ]
          ]
        : []),
      ['やめておく', '', true, () => toast('えらい！', '', 3)]
    ]
  );
}
export const heistSpots = at =>
  Object.keys(SHOPS).map(k => ({
    x: 0,
    z: 0,
    k: null,
    hide: 1,
    ok: p => {
      const a = !room.key && !events.busy() && SHOPS[k].at();
      return !!a && at(a[0], a[1], 2)(p);
    },
    label: k === 'bank' || k === 'dept' ? SHOPS[k].n : 'あやしい ことを 考える',
    go: () => shopMenu(k)
  }));

/* ---------- かっこう ---------- */
const onHead = r => {
    const h = new THREE.Group(),
      b = r.b.head;
    h.quaternion.copy(b.w).invert();
    b.o.add(h);
    return h;
  },
  mesh = (g, c, p, o) => {
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c, ...o }));
    p.add(m);
    return m;
  };
// 水玉の てぬぐいで 口を かくす。うしろで むすぶ
function mask(p) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const q = c.getContext('2d');
  q.fillStyle = '#1d6e50';
  q.fillRect(0, 0, 256, 64);
  q.fillStyle = '#f4f4ea';
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 12; i++) {
      q.beginPath();
      q.arc(i * 21.3 + (j % 2) * 10.6 + 5, j * 21 + 11, 5, 0, 7);
      q.fill();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(),
    o = { map: t, side: THREE.DoubleSide };
  const P = [],
    U = [],
    I = [],
    n = 24;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      f = Math.max(0, Math.cos(a)),
      X = Math.sin(a),
      Z = Math.cos(a),
      dn = 0.052 + f ** 3 * 0.07;
    P.push(
      X * 0.098,
      0.035 - f * 0.006,
      Z * 0.112 + f ** 6 * 0.012,
      X * (0.094 - f ** 3 * 0.03),
      0.035 - dn,
      Z * (0.108 - f ** 3 * 0.022)
    );
    U.push((i / n) * 1.5, 1, (i / n) * 1.5, 0);
    if (i < n) {
      const k = i * 2;
      I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  G.setIndex(I);
  G.computeVertexNormals();
  t.wrapS = THREE.RepeatWrapping;
  mesh(G, 0xffffff, g, o);
  mesh(new THREE.SphereGeometry(0.024, 8, 6), 0x1d6e50, g).position.set(0, 0.01, -0.125);
  for (const s of [-1, 1]) {
    const w = mesh(new THREE.PlaneGeometry(0.045, 0.12), 0xffffff, g, o);
    w.position.set(s * 0.03, -0.045, -0.135);
    w.rotation.set(0.25, 0, s * 0.35);
  }
  p.add(g);
  return g;
}
// 紺の せいぼう
function cap2(r) {
  const h = onHead(r),
    g = new THREE.Group(),
    N = 0x1b2746;
  const a = mesh(new THREE.CylinderGeometry(0.166, 0.13, 0.085, 20), N, g);
  a.position.y = 0.06;
  mesh(new THREE.CylinderGeometry(0.15, 0.166, 0.018, 20), N, g).position.y = 0.112;
  mesh(new THREE.CylinderGeometry(0.134, 0.136, 0.07, 20), 0x10131f, g).position.y = -0.012;
  const v = mesh(new THREE.CylinderGeometry(0.13, 0.165, 0.012, 16, 1, false, -1.15, 2.3), 0x0b0d14, g);
  v.position.set(0, -0.03, 0.035);
  v.rotation.x = 0.22;
  const b = mesh(new THREE.SphereGeometry(0.022, 8, 6), 0xf0c040, g, { emissive: 0x5a4010 });
  b.position.set(0, 0.066, 0.148);
  b.scale.z = 0.5;
  h.add(g);
  g.position.set(0, 0.15, 0.012);
  g.rotation.x = -0.06;
  g.scale.set(1, 1, 1.08);
  return g;
}
function dress(on) {
  if (!gear) {
    const r = player.rig,
      h = onHead(r),
      m = mask(h);
    m.position.set(0, 0.045, 0.018);
    const g = model('mizudeppo', r.handR);
    g.rotation.x = 1.5;
    g.scale.setScalar(1.35);
    g.position.y = -0.02;
    const q = r.b.spine_03,
      s = new THREE.Group();
    s.quaternion.copy(q.w).invert();
    q.o.add(s);
    const k = model('kanebukuro', s);
    k.position.set(0, -0.14, -0.3);
    k.scale.setScalar(0.82);
    gear = { m, g, k };
  }
  gear.m.visible = gear.g.visible = on;
  gear.k.visible = false;
  player.hold = on ? '' : 'net';
}
const cap = caption,
  film = on => {
    $('app').classList.toggle('film', on);
    if (!on) $('cap').textContent = '';
  };
const look = (p, t, fov = 48) => {
  eye.position.copy(p);
  eye.lookAt(t);
  if (eye.fov !== fov) {
    eye.fov = fov;
    eye.updateProjectionMatrix();
  }
};

/* ---------- おまわりさん ---------- */
function cop(i) {
  let c = cops[i];
  if (!c) {
    c = cops[i] = new Npc('cop' + i, 'おまわりさん', {
      body: 'ossan',
      tint: [0.66, 0.86, 1.2],
      pitch: [0.9, 0.75, 1.1, 1, 0.85][i % 5],
      at: [0, 0, 0]
    });
    cap2(c.rig);
    c.root.scale.setScalar((c.sc = [1, 0.94, 1.06, 0.9, 1.02][i % 5]));
  }
  c.out = false;
  c.root.visible = true;
  return c;
}
function stepCop(c, dt, now, g) {
  const p = player.pos,
    q = c.pos;
  c.slip = Math.max(0, (c.slip || 0) - dt);
  let v = 0;
  if (c.slip > 0) {
    c.pose = 'crouch';
    c.roll = c.slip > 0.35 ? -1.45 : (-1.45 * c.slip) / 0.35;
    if (Math.random() < 0.3)
      spark(q.x + rr(-0.4, 0.4), q.y + 0.4, q.z + rr(-0.4, 0.4), 0, 1, 0, 0x9adcff, 0.5, 0.08, 6);
  } else if (c.wait) {
    if (Math.hypot(p.x - q.x, p.z - q.z) < 24) {
      c.wait = false;
      say(c, 'いたぞ！　こっちだ！', 1.6);
      sfx('whistle2');
    }
  } else {
    c.roll = 0;
    c.pose = 'idle';
    // lead＝先回りの 強さ。にげる 先を 読んで、まえに 回りこむ
    const d0 = Math.hypot(p.x - q.x, p.z - q.z),
      w = Math.min(d0 * c.lead, 15),
      dx = p.x + g.dir[0] * w - q.x,
      dz = p.z + g.dir[1] * w - q.z,
      d = d0;
    let a = Math.atan2(dx + c.ox * clamp(d / 14), dz + c.oz * clamp(d / 14));
    if (c.side > 0) {
      c.side -= dt;
      a += 1.3 * c.dir;
    }
    // 車で にげても、走って 追いかけて くる（パトカーを 買う お金が ない）
    const sp = Math.max((d > 34 ? 7.6 : d > 12 ? 6.1 : 5.5) * g.quick, g.fast || 0);
    if (sp > 9 && Math.random() < dt * 14) puff(q.x, q.y + 0.1, q.z, 0.5, 0.5, 0xcfc4a8);
    const ox = q.x,
      oz = q.z;
    q.x += Math.sin(a) * sp * dt;
    q.z += Math.cos(a) * sp * dt;
    resolve(q, 0.28);
    v = Math.hypot(q.x - ox, q.z - oz) / Math.max(dt, 0.001);
    c.jam = v < sp * 0.45 ? (c.jam || 0) + dt : Math.max(0, (c.jam || 0) - dt);
    if (c.jam > 0.4) {
      c.jam = 0;
      c.side = rr(0.5, 1);
      c.dir = Math.random() < 0.5 ? -1 : 1;
    }
    c.want = a;
    for (const o of cops)
      if (o !== c && o.on) {
        const e = Math.hypot(o.pos.x - q.x, o.pos.z - q.z);
        if (e < 1.1 && e > 0.01) {
          q.x += ((q.x - o.pos.x) / e) * dt * 2;
          q.z += ((q.z - o.pos.z) / e) * dt * 2;
        }
      }
    if (d < (g.reach || 1.05) && Math.abs(p.y - q.y) < 1.2 && g.t > 1) g.caught(c);
  }
  if (c.want !== undefined)
    c.face += Math.atan2(Math.sin(c.want - c.face), Math.cos(c.want - c.face)) * (1 - Math.exp(-dt * 9));
  c.v += (v - c.v) * (1 - Math.exp(-dt * 10));
  const s = surfaceAt(q.x, q.z, q.y + 0.5);
  q.y += (s.y - q.y) * (1 - Math.exp(-dt * 14));
  c.apply(dt, now);
}
function flag() {
  if (goal) return goal;
  goal = new THREE.Group();
  const g = new THREE.CylinderGeometry(2.4, 2.4, 26, 24, 1, true).translate(0, 13, 0),
    c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const q = c.getContext('2d'),
    l = q.createLinearGradient(0, 64, 0, 0);
  l.addColorStop(0, '#fff');
  l.addColorStop(1, '#fff0');
  q.fillStyle = l;
  q.fillRect(0, 0, 4, 64);
  goal.add(
    new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        color: 0x4affa0,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false
      })
    )
  );
  goal.visible = false;
  scene.add(goal);
  return goal;
}

/* ---------- しごと ---------- */
function job(k) {
  const S = SHOPS[k],
    [x, z, f] = S.at(),
    s = Math.sin(f),
    c = Math.cos(f),
    n = who[S.who],
    loot = Math.round((rr(...S.pay) * cut()) / 100) * 100,
    many = copsFor(S),
    quickness = 1.07 + heat() * 0.012,
    P = (r, w, h) => V(x + c * r + s * w, y0 + h, z - s * r + c * w);
  let y0 = 0,
    st = 'in',
    t = 0,
    keep = null,
    hide = null,
    shot = 0,
    pato = 0,
    near = 0,
    who_ = null,
    beat = -1;
  const actor = (m, px, pz, a, pose) => {
      keep = [m, m.pos.clone(), m.face, m.pose, m.item, m.seat, m.out];
      m.ctrl = q => {
        q.root.visible = true;
      };
      m.out = false;
      m.hold(null);
      m.seat = null;
      m.v = 0;
      m.pos.set(px, surfaceAt(px, pz, 90).y, pz);
      m.face = a;
      m.pose = pose;
    },
    back = () => {
      if (!keep) return;
      const [m, p, a, po, it, se, ou] = keep;
      m.ctrl = null;
      m.pos.copy(p);
      m.face = a;
      m.pose = po;
      m.hold(it);
      m.seat = se;
      m.out = ou;
      keep = null;
    };
  const G = {
    map: true,
    wet: [],
    get t() {
      return t;
    },
    get st() {
      return st;
    },
    loot,
    quick: quickness,
    dir: [0, 0], // ぼくが にげている 向き
    water: WATER,
    get hide() {
      return hide;
    },
    quit: 'ジャンプ',
    bgm: 'asobi',
    hint: '',
    label: () => (st === 'run' ? (G.water ? `水でっぽう ${G.water}` : '水が ない') : ''),
    enter() {
      film(true);
      dress(true);
      const g = surfaceAt(x, z, 90);
      y0 = g.y;
      player.pos.set(x + s * 0.7, y0, z + c * 0.7);
      player.face = f + Math.PI;
      player.lock = true;
      player.pose = 'aim';
      player.air = false;
      actor(n, x - s * 0.9, z - c * 0.9, f, 'idle');
      cap('「金を 出せ！　……水、かけるぞ！」');
      sfx('taiko', 1);
      player.hold = '';
      life.city.rob[k] = life.day;
      wrong('goto');
      life.city.heat = Math.min(5, heat() + 1);
      saveLife();
    },
    exit() {
      film(false);
      back();
      dress(false);
      for (const q of cops) {
        q.on = false;
        q.root.visible = false;
        q.out = true;
      }
      if (goal) goal.visible = false;
      if (st === 'run') aimAt(null);
      player.camDist = 4.6;
      player.hide = false;
      $('sub').classList.remove('now');
    },
    act() {
      if (st === 'in' || st === 'win' || st === 'jail') {
        if (t > 0.5) t = 99;
        return;
      }
      if (st !== 'run' || shot > 0) return;
      if (!G.water) {
        sfx('spit', 0.4);
        shot = 0.4;
        return;
      }
      G.water--;
      shot = 0.62;
      const p = player.pos;
      sfx('spit', 0.7);
      sfx('splash', 0.35);
      let b = null,
        r = 9.5;
      for (const q of cops)
        if (q.on && !(q.slip > 0)) {
          const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z);
          if (d < r) {
            r = d;
            b = q;
          }
        }
      const a = b ? Math.atan2(b.pos.x - p.x, b.pos.z - p.z) : player.face,
        L = b ? r : 8,
        T = L / 20;
      for (let i = 0; i < 26; i++) {
        const w = rr(0.82, 1.08);
        spark(
          p.x + Math.sin(a) * 0.5,
          p.y + 0.95,
          p.z + Math.cos(a) * 0.5,
          Math.sin(a) * 20 * w + rr(-0.5, 0.5),
          2.4 + rr(-0.4, 0.6),
          Math.cos(a) * 20 * w + rr(-0.5, 0.5),
          i % 3 ? 0x8ad4ff : 0xffffff,
          T + 0.1,
          0.14,
          9
        );
      }
      if (b) G.wet.push([t + T * 0.8, b]);
    },
    sub() {
      if (st === 'run') {
        if (jump()) sfx('hop');
      } else if (t > 0.3) t = 99;
    },
    caught(q) {
      if (st !== 'run') return;
      st = 'jail';
      t = 0;
      who_ = q;
      film(true);
      aimAt(null);
      goal.visible = false;
      player.lock = true;
      player.speed = 0;
      sfx('whistle2');
      sfx('lose');
      cap('「はい、つかまえた」');
      player.pose = 'float';
      G.cut = 0;
      G.hint = '';
      $('hint').hidden = true;
    },
    update(dt) {
      t += dt;
      const now = performance.now() / 1000,
        p = player.pos;
      if (keep) n.apply(dt, now);
      if (st === 'in') {
        const a = clamp(t / 2.6),
          m = P(0, -0.9, 1.25);
        if (t < 2.6) look(P(0.95 - a * 0.25, 2.3 - a * 0.35, 1.5), m, 50);
        else {
          if (!G.c2) {
            G.c2 = 1;
            n.pose = 'cheer';
            cap(`「${S.say}」`);
            sfx('hyudoro', 0.2);
            n.talkT = 2;
          }
          if (t < 5.4) look(P(0.62, 0.95 - (t - 2.6) * 0.07, 1.42), P(-0.02, -0.9, 1.32), 46);
          else {
            if (!G.c3) {
              G.c3 = 1;
              gear.k.visible = true;
              player.pose = 'cheer';
              cap(`ふくろ ${yen(loot)}、うけとった！`);
              sfx('yen');
              for (let i = 0; i < 40; i++)
                spark(
                  p.x + rr(-0.5, 0.5),
                  p.y + rr(0.5, 1.6),
                  p.z + rr(-0.5, 0.5),
                  rr(-2, 2),
                  rr(2, 6),
                  rr(-2, 2),
                  0xffd84a,
                  1.1,
                  0.12,
                  8
                );
            }
            look(P(-0.75 + (t - 5.4) * 0.1, -1.1, 1.3), P(0.05, 0.7, 0.98), 48);
            n.root.visible = false;
          }
        }
        if (t > 7.4) begin();
        return;
      }
      if (st === 'run') {
        if (shot > 0) shot -= dt;
        if (dt > 0) {
          const k = 1 - Math.exp(-dt * 4);
          G.dir[0] += (clamp((p.x - (G.px ?? p.x)) / dt / 6, -1, 1) - G.dir[0]) * k;
          G.dir[1] += (clamp((p.z - (G.pz ?? p.z)) / dt / 6, -1, 1) - G.dir[1]) * k;
          G.px = p.x;
          G.pz = p.z;
        }
        for (let i = G.wet.length - 1; i >= 0; i--)
          if (t >= G.wet[i][0]) {
            const b = G.wet.splice(i, 1)[0][1];
            b.slip = 3.4;
            b.wait = false;
            sfx('slash', 0.5);
            sfx('splash', 0.8);
            splash(b.pos.x, b.pos.z, 1);
            say(b, pick(['つめたっ！', 'すべった！', 'せいふくが！', 'うわっ、鼻に 入った！']), 1.4);
          }
        near = 99;
        for (const q of cops)
          if (q.on) {
            stepCop(q, dt, now, G);
            near = Math.min(near, Math.hypot(q.pos.x - p.x, q.pos.z - p.z));
          }
        if (st !== 'run') return;
        if ((pato -= dt) < 0) {
          pato = 2.5;
          sfx('pato', clamp(1.2 - near / 50, 0.25, 0.9));
        }
        const d = Math.hypot(hide[1] - p.x, hide[2] - p.z);
        flag().children[0].material.opacity = 0.5 + Math.sin(now * 5) * 0.2;
        const b = Math.ceil(d / 5) * 5;
        if (b !== beat) {
          beat = b;
          const h = $('hint');
          h.hidden = false;
          h.textContent = `「${hide[0]}」まで にげろ！　あと ${b}m`;
        }
        if (d < 3.4) win();
        return;
      }
      if (st === 'win') {
        const a = player.face + 0.6 + t * 0.12;
        look(V(p.x + Math.sin(a) * 2.6, p.y + 1.4, p.z + Math.cos(a) * 2.6), V(p.x, p.y + 0.95, p.z), 48);
        if (t > 4.6) {
          A.end();
          toast(
            `＋${yen(loot)}`,
            `${S.n}から いただいた。\n「町づくり」に つかえば、だれも 文句は……たぶん 言わない。`,
            5
          );
        }
        return;
      }
      if (st === 'jail') {
        if (!G.cut) {
          const a = player.face + 2.4,
            q = who_.pos;
          who_.apply(dt, now);
          look(
            V(p.x + Math.sin(a) * 3.2, p.y + 1.5, p.z + Math.cos(a) * 3.2),
            V((p.x + q.x) / 2, p.y + 1, (p.z + q.z) / 2),
            48
          );
          if (t > 2.2) {
            G.cut = 1;
            fade(() => {
              if (st !== 'jail') return;
              G.cut = 2;
              t = 3;
              jail();
            });
          }
        } else if (G.cut > 1) {
          who_.apply(dt, now);
          const kx = Math.sin(KF()),
            kz = Math.cos(KF());
          look(
            V(p.x + kx * (3.4 + t * 0.05) + kz * 1.5, p.y + 1.35, p.z + kz * (3.4 + t * 0.05) - kx * 1.5),
            V(p.x, p.y + 0.85, p.z),
            46
          );
          if (t > 8) {
            A.end();
            toast('はんせい した', G.fine ? `ばっきん ${yen(G.fine)}` : 'お金は ぜんぶ かえした。', 5);
          }
        }
      }
    }
  };
  const KF = () => (isBuilt('bank') ? KOBAN[2] : 0);
  function begin() {
    st = 'run';
    t = 0;
    film(false);
    back();
    player.lock = false;
    player.pose = null;
    player.hold = '';
    sfx('pato', 1);
    sfx('bell');
    $('act').hidden = false;
    {
      let b = null;
      for (const w of [1.5, 4, 6, 8, 10, 12])
        for (const r of [0, -4, 4, -8, 8]) {
          const X = x + s * w + c * r,
            Z = z + c * w - s * r,
            Y = surfaceAt(X, Z, 90).y;
          let n = Math.abs(Y - y0) > 1.5 ? 9 : 0;
          for (let i = 0; i < 10; i++)
            for (const d of [0.9, 2.2])
              if (blocked(X + Math.sin(i * 0.628) * d, Y + 1, Z + Math.cos(i * 0.628) * d)) n++;
          if (!b || n < b[0]) b = [n, X, Y, Z];
          if (!n) break;
        }
      player.pos.set(b[1], b[2], b[3]);
    }
    const ok = HIDE.map(h => [Math.hypot(h[1] - x, h[2] - z), h])
      .filter(h => h[0] > 95)
      .sort((a, b) => a[0] - b[0]);
    hide = pick(ok.slice(0, 3))[1];
    const a0 = Math.atan2(hide[1] - x, hide[2] - z);
    cam.yaw = a0 + Math.PI;
    player.face = a0;
    for (let i = 0; i < many; i++) {
      const q = cop(i),
        a = a0 + Math.PI + (i - (many - 1) / 2) * 0.62,
        D = 15 + (i % 2) * 5,
        mid = i > 1 || (i === 1 && heat() > 2);
      q.wait = mid;
      q.lead = [0, 0.55, 0.35, 0.6, 0.25, 0.5, 0.4, 0.6][i % 8];
      q.on = true;
      q.slip = 0;
      q.jam = q.side = 0;
      q.ox = rr(-4, 4);
      q.oz = rr(-4, 4);
      q.v = 0;
      q.path = [];
      q.stops = [];
      if (mid)
        q.pos.set(
          x + (hide[1] - x) * (0.24 + i * 0.09) + rr(-7, 7),
          0,
          z + (hide[2] - z) * (0.24 + i * 0.09) + rr(-7, 7)
        );
      else q.pos.set(x + Math.sin(a) * D, 0, z + Math.cos(a) * D);
      resolve(q.pos, 0.3);
      q.pos.y = surfaceAt(q.pos.x, q.pos.z, 90).y;
      q.face = a + Math.PI;
      q.hold('sasumata');
    }
    say(cops[0], 'まてーっ！　ごうとうだー！', 2.4);
    const g = flag();
    g.visible = true;
    g.position.set(hide[1], surfaceAt(hide[1], hide[2], 90).y, hide[2]);
    aimAt({ x: hide[1], z: hide[2], n: hide[0] });
    toast('にげろ！', `みどりの 光まで！　水でっぽう ${WATER}ぱつ`, 4);
  }
  function win() {
    st = 'win';
    t = 0;
    film(true);
    aimAt(null);
    goal.visible = false;
    for (const q of cops) {
      q.on = false;
      q.root.visible = false;
    }
    player.lock = true;
    player.speed = 0;
    player.pose = 'cheer';
    earn(loot);
    life.city.stole = (life.city.stole || 0) + loot;
    A.fun('goto');
    cap(`にげきった！　＋${yen(loot)}`);
    jingle();
    sfx('yen');
    $('hint').hidden = true;
    if (who.mom)
      who.mom.news = pick([
        'その お金、どこで……？　ま、いいわ。おかわりは？',
        'テレビで 見たわよ。水玉の てぬぐい、うちのと おなじね。'
      ]);
    for (let i = 0; i < 70; i++)
      spark(
        player.pos.x + rr(-1, 1),
        player.pos.y + rr(1, 3),
        player.pos.z + rr(-1, 1),
        rr(-2, 2),
        rr(1, 5),
        rr(-2, 2),
        pick([0xffd84a, 0xfff2a0]),
        1.6,
        0.13,
        5
      );
  }
  function jail() {
    const [jx, jz, jf] = isBuilt('bank') ? KOBAN : [PLACE.hall.x - 10, PLACE.hall.z + 10.6, 0],
      fx = Math.sin(jf),
      fz = Math.cos(jf),
      d = isBuilt('bank') ? 3.6 : 3;
    for (const q of cops)
      if (q !== who_) {
        q.on = false;
        q.root.visible = false;
      }
    warpTo(jx + fx * d, jz + fz * d, jf);
    player.lock = true;
    player.face = jf;
    player.pose = 'seiza';
    gear.m.visible = gear.g.visible = gear.k.visible = false;
    const q = who_;
    q.roll = 0;
    q.slip = 0;
    q.pos.set(player.pos.x + fz * 1.1 - fx * 0.2, player.pos.y, player.pos.z - fx * 1.1 - fz * 0.2);
    q.face = jf - 0.9;
    q.pose = 'fold';
    q.v = 0;
    G.fine = fineOf(k);
    earn(-G.fine);
    cap('「はんせいぶん、3まい。ひらがなで いいから」');
    sfx('cat', 0.5);
  }
  return G;
}

/* ---------- いたずらの 追いかけっこ（ポカッ・車どろぼう） ---------- */
let run = null;
export const chasing = () => run;
// why=おこられる わけ、n=人数、back=つかまった とき に する こと
// 追いかけて いる おまわりさん
export const chasers = () => (run && !run.end ? cops.filter(q => q.on && !(q.slip > 0)) : []);
export function chase(why, n, back) {
  if (run) {
    run.t = Math.min(run.t, 4);
    run.back = back || run.back;
    return;
  }
  const p = player.pos,
    a0 = cam.yaw; // ぼくの うしろ（画面の 手まえ）から 来る
  run = { t: 0, dir: [0, 0], quick: 0.96, why, back, far: 0, end: 0, pato: 0.1, caught };
  for (let i = 0; i < n; i++) {
    const q = cop(i),
      a = a0 + (i - (n - 1) / 2) * 0.35,
      D = 17 + (i % 2) * 3;
    Object.assign(q, {
      wait: false,
      lead: [0, 0.4, 0.25][i % 3],
      on: true,
      slip: 0,
      jam: 0,
      side: 0,
      ox: rr(-3, 3),
      oz: rr(-3, 3),
      v: 0,
      path: [],
      stops: [],
      roll: 0
    });
    q.pos.set(p.x + Math.sin(a) * D, 0, p.z + Math.cos(a) * D);
    resolve(q.pos, 0.3);
    q.pos.y = surfaceAt(q.pos.x, q.pos.z, 90).y;
    q.face = a + Math.PI;
    q.hold(null);
  }
  sfx('whistle2');
  say(cops[0], `こらーっ！　${why}！`, 2.6);
}
function caught(c) {
  const C = player.car;
  if (!run || run.end || (C && Math.abs(C.v) > 3)) return;
  run.end = 2.6;
  run.by = c;
  player.lock = true;
  player.speed = 0;
  const fine = Math.min(life.yen, 300);
  earn(-fine);
  saveLife();
  sfx('whistle');
  c.pose = 'fold';
  say(c, pick(['つかまえた！　おうちの 人に 電話するぞ。', 'はい、そこまで！　はんせいぶん 3まい！']), 3);
  toast('おこられた', fine ? `ばっきん ${yen(fine)}` : '', 3);
}
function stopRun() {
  for (const q of cops) {
    if (!q.on) continue;
    q.on = false;
    q.root.visible = false;
    puff(q.pos.x, q.pos.y + 0.8, q.pos.z, 1.2, 0.5, 0xffffff);
  }
  run = null;
}
function stepRun(dt, now, free) {
  const p = player.pos,
    R = run;
  if (events.busy() || room.key || (!free && !R.end)) {
    // 家に にげこんだ・襲来が 来た：おわり
    if (events.busy() || room.key) stopRun();
    return;
  }
  if (R.end) {
    R.end -= dt;
    player.lock = true;
    if (player.car) player.car.v = 0;
    for (const q of cops)
      if (q.on) {
        q.look(p.x, p.z);
        q.face = q.want;
        q.v = 0;
        q.apply(dt, now);
      }
    player.pose = player.car ? null : 'bow';
    if (R.end <= 0) {
      player.lock = false;
      player.pose = null;
      const f = R.back;
      stopRun();
      f?.();
    }
    return;
  }
  R.t += dt;
  if (dt > 0) {
    const k = 1 - Math.exp(-dt * 4);
    R.dir[0] += (clamp((p.x - (R.px ?? p.x)) / dt / 6, -1, 1) - R.dir[0]) * k;
    R.dir[1] += (clamp((p.z - (R.pz ?? p.z)) / dt / 6, -1, 1) - R.dir[1]) * k;
    R.px = p.x;
    R.pz = p.z;
  }
  const C = player.car;
  R.fast = C ? Math.min(15, Math.abs(C.v) * 0.86 + 1.5) : 0;
  R.reach = C ? C.D.len * 0.5 + 1 : 1.05;
  let near = 99;
  for (const q of cops)
    if (q.on) {
      stepCop(q, dt, now, R);
      near = Math.min(near, Math.hypot(q.pos.x - p.x, q.pos.z - p.z));
    }
  if (R.end) return;
  if ((R.pato -= dt) < 0) {
    R.pato = rr(2.4, 4);
    const q = pick(cops.filter(q => q.on));
    if (q && near < 40) {
      say(q, pick(['まてーっ！', 'にがすかー！', 'ぜえ、ぜえ……', 'とまりなさーい！', 'パトカーが ほしい！']), 1.3);
      sfx('whistle2');
    }
  }
  R.far = near > 30 ? R.far + dt : 0;
  if (R.far > 3.5 || R.t > 45) {
    stopRun();
    toast('にげきった！', '', 2.2);
  }
}

/* ---------- はじめ・まいフレーム ---------- */
export function initHeist(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
}
export function updateHeist(dt, now, free) {
  if (run) stepRun(dt, now, free);
  if (isBuilt('bank') && !who.omawari && scene) {
    const [x, z, f] = KOBAN,
      n = new Npc('omawari', 'おまわりさん', {
        body: 'ossan',
        tint: [0.66, 0.86, 1.2],
        pitch: 0.88,
        at: [x + Math.sin(f) * 3, z + Math.cos(f) * 3, f],
        extra: 1,
        stops: [
          { x: x + Math.sin(f) * 3, z: z + Math.cos(f) * 3, f, pose: 'fold', sec: 30 },
          { x: x + Math.sin(f) * 3, z: z + Math.cos(f) * 3 + 8, f: f + 0.6, sec: 9 }
        ],
        lines: [
          '異常なし！　巨人が 出た以外は、異常なし。',
          '水玉の てぬぐいの 子、見なかった？',
          '自転車は 左がわを 走るんだよ。',
          'パトカー？　予算が なくて、走って 追いかけてる。',
          'ぼくら 五つ子でね。だれが だれだか、ぼくも わからない。'
        ]
      });
    cap2(n.rig);
    npcs.push(n);
    who.omawari = n;
  }
}
export const heistDbg = {
  job,
  SHOPS,
  HIDE,
  get cops() {
    return cops;
  }
};
void MAT;
void props;
