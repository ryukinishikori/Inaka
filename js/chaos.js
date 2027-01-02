// へんな できごと その1：かき氷で 能力開花・歩ける虹・スイカ割り・あてに ならない 天気予報
import * as THREE from './three.js';
import { model } from './assets.js';
import { player, cam } from './player.js';
import { surfaceAt, addPlatform } from './physics.js';
import { heightAt } from './terrain.js';
import { time, weather } from './daynight.js';
import { room } from './rooms.js';
import { sfx, jingle } from './audio.js';
import { GAMES } from './games.js';
import { stroke } from './touch.js';
import { rr, pick, clamp, shuffle } from './game.js';
import { npcs, who, say } from './villagers.js';
import { spark, puff } from './fx.js';
import { toast } from './memories.js';
import { aimAt } from './hints.js';
import { life, earn, heal, eat } from './store.js';
import { view } from './view.js';
import * as events from './events.js';
import { board, mesh } from './parts.js';
import { goTo } from './basho.js';
import { initMind, mindOn, mindOff, updateMind } from './mind.js';

const swingBat = s => {
    player.atk = { s, t: 0, T: 0.45 };
  },
  $ = id => document.getElementById(id),
  wrap = a => Math.atan2(Math.sin(a), Math.cos(a)),
  lerp = (a, b, k) => a + (b - a) * k,
  ease = k => k * k * (3 - 2 * k),
  V3 = THREE.Vector3;
const add = (id, chap, name, rule, medal, d) => {
    GAMES[id] = { id, chap, name, rule, medal, ...d };
  },
  lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
let scene,
  eye,
  A = {};
const nextUp = { wake: 0, war: 0 }; // ミニゲームが おわってから はじまること
export function initChaos(s, camera, api) {
  scene = s;
  eye = camera;
  A = api;
  buildBow();
  initMind(s, api);
}

/* ---------- かき氷で 頭が キーン → 能力が 開花 ---------- */
// みんなの 心の声と、うまった お宝が 見えて（mind.js）、足が はやくなり、高く とべる
export const wake = { t: 0, T: 100 };
export function awaken(sec = wake.T) {
  const first = wake.t <= 0;
  wake.t = Math.max(wake.t, sec);
  player.run = 1.75;
  player.spring = 1.8;
  $('wake').hidden = false;
  $('wake').classList.add('in');
  sfx('kiin', 2.2);
  A.fun('exp');
  mindOn();
  if (events.busy()) events.charge(1);
  if (first) toast('キーン！！　能力 開花', '金色の 光の 下に、お宝！', 5);
}
function sleepy() {
  wake.t = 0;
  player.run = player.spring = 1;
  $('wake').hidden = true;
  mindOff();
  toast('すっと 消えた', '頭の キーンが なおった。', 3.5);
}
const pv = new V3();
function updateWake(dt, now) {
  if (wake.t <= 0) return;
  wake.t -= dt;
  $('wakeIn').style.width = clamp(wake.t / wake.T) * 100 + '%';
  if (wake.t <= 0) {
    sleepy();
    return;
  }
  if (player.speed > 5 && Math.random() < dt * 26)
    spark(
      player.pos.x + rr(-0.3, 0.3),
      player.pos.y + rr(0.1, 1.1),
      player.pos.z + rr(-0.3, 0.3),
      0,
      rr(0.1, 0.8),
      0,
      0xbfeaff,
      rr(0.3, 0.7),
      0.09,
      0
    );
  updateMind(dt, now, eye);
}
let iceG, iceM;
function ice() {
  // 氷の山：白に 赤い シロップ
  if (!iceG) {
    iceG = new THREE.ConeGeometry(0.3, 0.62, 26, 14).translate(0, 0.31, 0);
    const P = iceG.attributes.position,
      c = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i),
        a = Math.atan2(z, x),
        q = Math.sin(a * 5 + y * 31) * 0.018 + Math.sin(a * 11 - y * 47) * 0.012,
        r = Math.hypot(x, z) || 1,
        bulge = 1 + Math.sin(clamp(y / 0.62) * Math.PI) * 0.42;
      P.setXYZ(i, x * bulge * (1 + q / r), y + q * 0.6, z * bulge * (1 + q / r));
      const k = clamp((y / 0.62 + Math.sin(a * 3) * 0.13 + Math.sin(a * 7) * 0.06 - 0.36) * 3.4);
      c.push(lerp(0.93, 0.95, k), lerp(0.97, 0.06, k), lerp(1, 0.1, k));
    }
    iceG.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    iceG.computeVertexNormals();
    iceM = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x8899aa, emissive: 0x1a2024 });
  }
  const m = new THREE.Mesh(iceG, iceM);
  m.castShadow = true;
  return m;
}
const bowl = () => {
  const g = new THREE.Group(),
    b = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0.02, 0],
          [0.12, 0.01],
          [0.05, 0.05],
          [0.2, 0.1],
          [0.31, 0.21],
          [0.33, 0.22]
        ].map(q => new THREE.Vector2(...q)),
        26
      ),
      new THREE.MeshPhongMaterial({
        color: 0xbfe4f4,
        transparent: true,
        opacity: 0.62,
        shininess: 90,
        side: THREE.DoubleSide
      })
    );
  g.add(b);
  return g;
};
const KAKI = [23, -17.3],
  NEED = 142;
add('kaki', '駄菓子屋の まえ', 'かき氷 はやぐい', '左右に しゃくしゃく。キーンと なってからが 勝負。', [13, 18, 26], {
  low: true,
  unit: '秒',
  dig: 1,
  sold: () => life.kaki === life.day, // 1日 1ぱい
  done: () => (life.kaki = life.day),
  none: () => say(who.obasan, 'ごめんねえ、氷が なくなっちゃった。また あした！', 3),
  // 左右に しゃくしゃく
  pad: stroke(g => GAMES.kaki.act(g), { min: 0.1, g: 'rub' }),
  hud: g => `のこり ${Math.max(0, Math.ceil((1 - g.n / NEED) * 100))}%`,
  setup(g) {
    const [x, z] = KAKI;
    g.put(x, z, 0);
    const y = player.pos.y;
    Object.assign(g, { n: 0, heat: 0, fz: 0, pw: 0, kin: 0, hit: 0 });
    player.pose = 'eat';
    player.hold = '';
    g.box(2.5, 0.06, 0.7, 0x9a6a40, x + 0.55, y + 0.66, z + 0.72);
    for (const a of [-0.55, 1.65]) g.box(0.08, 0.64, 0.5, 0x7a5030, x + a, y + 0.32, z + 0.72);
    g.ice = [];
    for (const [i, a] of [0, 1.15].entries()) {
      const b = bowl(),
        m = ice();
      b.scale.setScalar(0.68);
      m.scale.setScalar(0.7);
      g.obj(b, x + a, y + 0.69, z + 0.72);
      g.obj(m, x + a, y + 0.81, z + 0.72);
      g.ice[i] = m;
    }
    g.y = g.actor('yuta', x + 1.15, z, 0, 'eat');
    const ob = g.actor('obasan', x - 1.3, z - 0.5, 0.5, 'idle');
    say(ob, 'はいよ、特盛り。……むりしないでね。', 3);
    this.cam0(g);
    player.camDist = 3;
  },
  cam0(g) {
    const [x, z] = KAKI,
      y = player.pos.y;
    g.look(x - 1.55, y + 1.5, z + 2.5, x + 0.25, y + 0.97, z + 0.25, 42);
  },
  act(g) {
    if (g.fz > 0) return;
    const q = g.pw > 0 ? 5 : 1;
    g.n += q;
    g.hit++;
    g.bite = 0.12;
    if (g.pw <= 0) g.heat += 0.092;
    if (g.hit % 2 === 0) sfx('eat');
    const [x, z] = KAKI,
      y = player.pos.y;
    for (let i = 0; i < (q > 1 ? 7 : 3); i++)
      spark(
        x + rr(-0.2, 0.2),
        y + 1.05,
        z + 0.65,
        rr(-1.4, 1.4),
        rr(0.8, 2.6),
        rr(-0.3, 1.4),
        i % 2 ? 0xffffff : 0xff5060,
        0.5,
        0.05
      );
    if (g.heat >= 1) this.kiin(g);
  },
  kiin(g) {
    g.fz = 1.7;
    g.kin++;
    g.heat = 1;
    player.pose = 'ears';
    sfx('kiin', 2.4);
    g.pop('頭が キーン！！', 'ng');
    player.shake = 0.25;
    try {
      navigator.vibrate?.([80, 40, 160]);
    } catch {
      /* 対応していない */
    }
    $('wake').hidden = false;
    $('wake').classList.add('in');
    g.cut();
    g.look(KAKI[0] - 1.15, player.pos.y + 1.22, KAKI[1] + 1, KAKI[0] + 0.1, player.pos.y + 1.13, KAKI[1], 42);
  },
  update(g, dt) {
    const k = clamp(1 - g.n / NEED),
      m = g.ice[0];
    m.scale.set(0.26 + 0.44 * Math.sqrt(k), Math.max(0.03, k * 0.74), 0.26 + 0.44 * Math.sqrt(k));
    g.ice[1].scale.setScalar(Math.max(0.25, 0.68 - g.t * 0.014));
    player.pose = g.fz > 0 ? 'ears' : 'eat';
    if (g.fz > 0) {
      g.fz -= dt;
      if (g.fz <= 0) {
        g.pw = 4.2;
        g.heat = 0;
        g.pop('……見える。スプーンの 軌道が！', 'yo');
        sfx('star', 9);
        g.cut();
        this.cam0(g);
      }
      g.gauge(1, 1);
    } else if (g.pw > 0) {
      g.pw -= dt;
      g.gauge(g.pw / 4.2, null);
      if (g.pw <= 0) {
        g.pop('ふつうに もどった', '');
        $('wake').hidden = true;
      }
    } else {
      g.heat = Math.max(0, g.heat - dt * 0.2);
      g.gauge(Math.min(1, g.heat), 1);
    }
    if (g.n >= NEED) {
      g.pop('かんしょく！！', 'ok');
      say(who.obasan, '氷が…… 消えた！？', 3);
      g.finish(g.t);
    } else if (g.t > 60) {
      g.pop('とけちゃった…', 'ng');
      g.finish(null);
    }
  },
  after(g) {
    eat(8);
    heal(6);
    if (g.kin) nextUp.wake = 1;
  },
  clean() {
    $('wake').hidden = wake.t <= 0;
  },
  say: [
    'とけるまえに 食べきろう。キーンと なってからが 勝負だ。',
    'いい 食べっぷり。',
    'すごい！　あと ちょっとで 金だ。',
    '氷が 食べられたことに 気づいて いない。'
  ]
});

/* ---------- 歩ける 虹 ---------- */
// 夕立の あと、虹の 足が ほんとうに おりてくる。のぼって、すべって、宝箱
const BOW = { a: [-52, 62], b: [104, 168], H: 42, W: 2.7 };
export const niji = { on: false, k: 0, t: 0, box: 0, ride: false };
let arch, clouds, chest, lid, post;
const bowY = t => lerp(BOW.ya, BOW.yb, t) + BOW.H * Math.sin(Math.PI * clamp(t)) ** 1.25,
  bowT = (x, z) => {
    const dx = BOW.b[0] - BOW.a[0],
      dz = BOW.b[1] - BOW.a[1];
    return ((x - BOW.a[0]) * dx + (z - BOW.a[1]) * dz) / (dx * dx + dz * dz);
  },
  bowP = (t, o = new V3()) => o.set(lerp(BOW.a[0], BOW.b[0], t), bowY(t), lerp(BOW.a[1], BOW.b[1], t));
export const onNiji = () =>
  niji.on &&
  player.pos.x < 900 &&
  (niji.ride ||
    (player.pos.y > heightAt(player.pos.x, player.pos.z) + 1.2 &&
      (t => t > 0 && t < 1)(bowT(player.pos.x, player.pos.z)) &&
      player.pos.y > bowY(bowT(player.pos.x, player.pos.z)) - 1.5));
function buildBow() {
  const [ax, az] = BOW.a,
    [bx, bz] = BOW.b,
    L = Math.hypot(bx - ax, bz - az),
    yaw = Math.atan2(bx - ax, bz - az),
    nx = Math.cos(yaw),
    nz = -Math.sin(yaw);
  BOW.ya = heightAt(ax, az) - 0.35;
  BOW.yb = heightAt(bx, bz) - 0.35;
  BOW.L = L;
  BOW.yaw = yaw;
  const N = 110,
    P = [],
    C = [],
    I = [];
  let n = 0;
  const strip = (f, nv) => {
    for (let i = 0; i <= N; i++)
      for (let j = 0; j <= nv; j++) {
        const t = i / N,
          [u, d, c, k] = f(j / nv),
          y = bowY(t),
          x = lerp(ax, bx, t) + nx * u,
          z = lerp(az, bz, t) + nz * u;
        P.push(x, y - d * (1 + 0.45 * Math.abs(1 - 2 * t)), z);
        C.push(t, c, k);
        if (i < N && j < nv) {
          const a = n + i * (nv + 1) + j,
            b = a + nv + 1;
          I.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
    n += (N + 1) * (nv + 1);
  };
  strip(v => [(v * 2 - 1) * BOW.W, 0, v, 0], 1);
  for (const s of [-1, 1]) strip(v => [s * BOW.W, v * 7.5, v, 1], 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('q', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  arch = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { k: { value: 0 }, t: { value: 0 }, l: { value: 1 } },
      vertexShader:
        'attribute vec3 q; varying vec3 v; varying vec3 w; void main(){ v=q; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 v,w; uniform float k,t,l; vec3 hue(float h){ return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
    void main(){ if(v.x>k*1.02) discard; float b=v.y*7., f=fract(b), h=(floor(b)+smoothstep(.0,1.,f))/7.; vec3 c=mix(vec3(1.),hue(h*.78),.86); float s=sin(v.x*520.+t*3.)*.5+.5, e=smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x), tip=smoothstep(.06,0.,k*1.02-v.x)*(1.-step(.999,k));
      float a= v.z<.5 ? .78+.1*s : mix(.62,0.,smoothstep(.55,1.,v.y)); gl_FragColor=vec4(c*(.72+.22*s*(1.-v.z))*l*1.25+tip*2., a*(.35+.65*e)); }`
    })
  );
  arch.frustumCulled = false;
  arch.renderOrder = 3;
  arch.visible = false;
  scene.add(arch);
  addPlatform(
    (ax + bx) / 2,
    (az + bz) / 2,
    BOW.W * 2,
    L - 1,
    (x, z, from) => {
      if (!niji.on || niji.k < 0.97 || from > 80) return -999;
      const t = bowT(x, z),
        y = bowY(t);
      return y > from + 0.7 && y < from + 2.2 && (t < 0.06 || t > 0.94) ? from + 0.7 : y;
    },
    'niji',
    yaw
  );
  // 雲：やわらかい 粒を かさねる
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const q2 = cv.getContext('2d');
  for (let i = 0; i < 46; i++) {
    const a = rr(0, 6.28),
      r = Math.sqrt(Math.random()) * 34,
      x = 64 + Math.cos(a) * r,
      y = 64 + Math.sin(a) * r * 0.8,
      R = rr(12, 27),
      gr = q2.createRadialGradient(x, y, 0, x, y, R);
    gr.addColorStop(0, '#ffffff38');
    gr.addColorStop(1, '#ffffff00');
    q2.fillStyle = gr;
    q2.fillRect(0, 0, 128, 128);
  }
  const cp = [],
    cs = [],
    puffAt = (x, y, z, s) => {
      cp.push(x, y, z);
      cs.push(s, rr(0.72, 1));
    };
  for (const t of [0, 1]) {
    const q = bowP(t),
      s = t ? 1 : -1;
    for (let i = 0; i < 30; i++) {
      const a = rr(0, 6.28),
        r = rr(2.4, 5.2),
        x = q.x + Math.cos(a) * r - Math.sin(yaw) * s * -1.5,
        z = q.z + Math.sin(a) * r - Math.cos(yaw) * s * -1.5;
      puffAt(x, heightAt(x, z) + rr(-0.1, 0.5), z, rr(1.1, 2.3));
    }
  }
  for (let i = 0; i < 60; i++) {
    const s = i % 2 ? 1 : -1,
      t = 0.5 + rr(-0.07, 0.07),
      q = bowP(t),
      u = s * rr(2.9, 7);
    puffAt(q.x + nx * u, q.y + rr(-1.8, 0.5), q.z + nz * u, rr(3, 6.5));
  }
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  cgeo.setAttribute('s', new THREE.Float32BufferAttribute(cs, 2));
  const ct = new THREE.CanvasTexture(cv);
  clouds = new THREE.Points(
    cgeo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { m: { value: ct }, h: { value: 800 }, t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) } },
      vertexShader:
        'attribute vec2 s; uniform float h,t; varying float b; void main(){ vec3 p=position; p.x+=sin(t*.3+position.z)*.25; p.y+=sin(t*.4+position.x)*.12; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=min(s.x*h*1.05/-v.z,700.); b=s.y; }',
      fragmentShader:
        'uniform sampler2D m; uniform vec3 c; varying float b; void main(){ vec4 q=texture2D(m,gl_PointCoord); float a=smoothstep(.05,.9,q.a); if(a<.01) discard; gl_FragColor=vec4(c*b*(1.02-.24*gl_PointCoord.y),a*.92); }'
    })
  );
  clouds.frustumCulled = false;
  clouds.renderOrder = 4;
  clouds.visible = false;
  scene.add(clouds);
  // てっぺんの 案内板
  post = new THREE.Group();
  {
    const b = board(
        [
          ['↑ 雲の 上', 44],
          ['日向町役場 上空支所', 24]
        ],
        1.5,
        0.7,
        '#1d5c9c',
        '#fff',
        '#fff'
      ),
      p = bowP(0.5);
    post.position.set(p.x + Math.cos(BOW.yaw) * 1.1, p.y, p.z - Math.sin(BOW.yaw) * 1.1);
    post.rotation.y = BOW.yaw + Math.PI;
    b.position.set(0, 1.7, 0.03);
    post.add(b);
    mesh(new THREE.BoxGeometry(1.5, 0.7, 0.03), 0xd8dce0, post, 0, 1.7, 0);
    mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 7), 0xd8dce0, post, 0, 0.85, 0);
    post.visible = false;
    scene.add(post);
  }
  chest = new THREE.Group();
  const wood = lam(0x7a4a24),
    gold = new THREE.MeshPhongMaterial({ color: 0xe8b838, shininess: 80, emissive: 0x3a2800 }),
    bx_ = (w, h, d, m, x, y, z, p = chest) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      o.castShadow = true;
      p.add(o);
      return o;
    };
  bx_(1.1, 0.55, 0.7, wood, 0, 0.28, 0);
  for (const x of [-0.4, 0.4]) bx_(0.1, 0.58, 0.73, gold, x, 0.29, 0);
  lid = new THREE.Group();
  lid.position.set(0, 0.56, -0.35);
  chest.add(lid);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 14, 1, false, 0, Math.PI), wood);
  top.rotation.z = Math.PI / 2;
  top.position.set(0, 0, 0.35);
  lid.add(top);
  bx_(0.16, 0.2, 0.06, gold, 0, 0.02, 0.72, lid);
  for (const [i, c] of [0xffd040, 0xffe070, 0xf8c030, 0xff6070, 0x60c8ff].entries()) {
    const o = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshPhongMaterial({ color: c, shininess: 100, emissive: c, emissiveIntensity: 0.25 })
    );
    o.position.set(-0.36 + i * 0.18, 0.5, rr(-0.12, 0.12));
    chest.add(o);
  }
  const e = BOW.b,
    ex = e[0] + ((bx - ax) / L) * 6.5,
    ez = e[1] + ((bz - az) / L) * 6.5;
  chest.position.set(ex, heightAt(ex, ez), ez);
  chest.rotation.y = yaw + Math.PI;
  chest.visible = false;
  scene.add(chest);
  BOW.c = [ex, ez];
}
export function showBow(k = 1) {
  if (niji.on) return;
  Object.assign(niji, { on: true, k: 0, t: 0, box: 0, life: 170 * k });
  arch.visible = true;
  clouds.visible = chest.visible = post.visible = true;
  lid.rotation.x = 0;
  weather.niji = 1;
  sfx('star', 14);
  toast('虹の 足が おりてきた', '……のれるんじゃないか？', 4.5);
  aimAt({ x: BOW.a[0], z: BOW.a[1], n: '虹の ふもと' });
}
function hideBow() {
  niji.on = false;
  weather.niji = 0;
  arch.visible = clouds.visible = chest.visible = post.visible = false;
}
function updateBow(dt, now, free) {
  if (!niji.on) {
    if (free && !events.busy() && !room.key && weather.rainbow > 0.4 && !niji.did) {
      niji.did = 1;
      showBow();
    }
    if (weather.rainbow < 0.05) niji.did = 0;
    return;
  }
  niji.t += dt;
  niji.k = Math.min(1, niji.k + dt / 3.2);
  const u = arch.material.uniforms,
    on = onNiji();
  u.k.value = niji.k;
  u.t.value = now;
  u.l.value = lerp(1, 0.5, time.night);
  {
    const c = clouds.material.uniforms;
    c.t.value = now;
    c.h.value = A.h?.() || 800;
    c.c.value.setRGB(1, 0.97, 0.94).multiplyScalar(lerp(1.75, 0.4, time.night));
  }
  if (niji.k < 1) {
    const q = bowP(niji.k, pv);
    for (let i = 0; i < 3; i++)
      spark(
        q.x + rr(-2, 2),
        q.y,
        q.z + rr(-2, 2),
        rr(-2, 2),
        rr(0, 3),
        rr(-2, 2),
        [0xff8080, 0xffe080, 0x80ffb0, 0x80c0ff][i % 4],
        0.9,
        0.3,
        2
      );
  }
  const p = player.pos;
  if (on) {
    const t = bowT(p.x, p.z);
    if (!niji.hi) {
      niji.hi = 1;
      A.fun('niji');
      toast('虹の 上', 'あまい においが する。', 4);
    }
    if (Math.random() < dt * 8)
      spark(
        p.x + rr(-2, 2),
        p.y + 0.1,
        p.z + rr(-2, 2),
        0,
        rr(0.3, 1),
        0,
        pick([0xffa0a0, 0xffe0a0, 0xa0ffc8, 0xa0d0ff]),
        1,
        0.12,
        0
      );
    if (t > 0.47 && t < 0.53 && !niji.top) {
      niji.top = 1;
      jingle();
      toast('虹の てっぺん', 'むこうの はしが 光っている！', 4.5);
    }
  }
  if (Math.hypot(p.x - BOW.c[0], p.z - BOW.c[1]) < 9 || niji.box)
    lid.rotation.x = niji.box ? Math.max(-1.9, lid.rotation.x - dt * 3) : 0;
  if (chest.visible && !niji.box && Math.random() < dt * 6)
    spark(
      BOW.c[0] + rr(-0.6, 0.6),
      chest.position.y + rr(0.4, 1),
      BOW.c[1] + rr(-0.4, 0.4),
      0,
      rr(0.4, 1.2),
      0,
      0xffe070,
      0.8,
      0.12,
      0
    );
  if (niji.t > niji.life && !on && !niji.ride) {
    hideBow();
    niji.hi = niji.top = 0;
    if (free && !events.busy()) toast('虹が 消えた', 'また 夕立の あとに。', 3);
  }
}
export const bowSpots = at => [
  {
    x: 0,
    z: 0,
    k: null,
    hide: 1,
    ok: () => !room.key && !niji.ride && onNiji() && (t => t > 0.4 && t <= 0.58)(bowT(player.pos.x, player.pos.z)),
    label: '雲の 上の 役場へ',
    go: () => goTo('kumo')
  },
  {
    x: 0,
    z: 0,
    k: null,
    hide: 1,
    ok: () => !room.key && !niji.ride && onNiji() && (t => t > 0.58 && t < 0.9)(bowT(player.pos.x, player.pos.z)),
    label: '虹を すべりおりる',
    go: () => slide()
  },
  {
    x: 0,
    z: 0,
    k: null,
    hide: 1,
    ok: p => niji.on && !niji.box && at(BOW.c[0], BOW.c[1], 2)(p),
    label: '宝箱を あける',
    go: () => {
      niji.box = 1;
      const n = A.done('chest') ? 400 : 1500;
      A.fun('chest');
      earn(n);
      jingle();
      sfx('yen');
      for (let i = 0; i < 40; i++)
        spark(
          BOW.c[0],
          chest.position.y + 0.6,
          BOW.c[1],
          rr(-3, 3),
          rr(3, 8),
          rr(-3, 3),
          pick([0xffd040, 0xffe890, 0x80d0ff, 0xff8090]),
          1.4,
          0.16
        );
      toast('虹の ふもとの 宝箱', `＋${n}円`, 4.5);
    }
  }
];
function slide() {
  const p = player.pos,
    t0 = bowT(p.x, p.z);
  niji.ride = true;
  player.lock = true;
  player.pose = 'sit';
  player.hold = '';
  player.face = BOW.yaw;
  sfx('dash');
  player.fly = {
    t: 0,
    T: (1 - t0) * 9 + 1.2,
    step(k, dt) {
      const q = k ** 1.7,
        t = lerp(t0, 0.985, q),
        c = bowP(t, pv);
      p.set(c.x, c.y + 0.02, c.z);
      player.face = BOW.yaw;
      cam.yaw += wrap(BOW.yaw + Math.PI + 0.35 - cam.yaw) * (1 - Math.exp(-dt * 3));
      cam.pitch += (0.28 - cam.pitch) * (1 - Math.exp(-dt * 3));
      for (let i = 0; i < 3; i++)
        spark(
          p.x + rr(-0.6, 0.6),
          p.y + 0.2,
          p.z + rr(-0.6, 0.6),
          rr(-1, 1),
          rr(0.5, 2.5),
          rr(-1, 1),
          pick([0xff7070, 0xffd060, 0x70ffa0, 0x70b0ff, 0xd090ff]),
          0.9,
          0.2,
          1
        );
      if (Math.random() < dt * 5) sfx('star', 2);
    },
    done() {
      niji.ride = false;
      A.free();
      sfx('land');
      player.vy = 3;
      player.air = true;
    }
  };
}

/* ---------- スイカ割り：スイカが イカって 戦争に なる ---------- */
const SUI = [-118, -88],
  dirs = r => (Math.abs(r) < 0.5 ? 'まえ' : Math.abs(r) > 2.3 ? 'うしろ' : r > 0 ? 'ひだり' : 'みぎ'),
  LIE = { まえ: 'うしろ', うしろ: 'まえ', みぎ: 'ひだり', ひだり: 'みぎ' };
add('suikawari', '学校の 校庭', 'スイカ割り', 'みさきは 正直、ゆうたは うそつき。3回 ふれる。', [88, 68, 40], {
  g: 'walk',
  free: true,
  unit: '点',
  bgm: 'asobi',
  wait: 0.6,
  btn: g => (g.gs === 'go' ? 'ふりおろす！' : ''),
  hud: g => (g.gs === 'go' ? `あと ${3 - g.tr}回` : ''),
  setup(g) {
    const [x, z] = SUI,
      a = rr(0, 6.28),
      d = rr(6.5, 8.5);
    g.put(x, z, a + Math.PI);
    cam.yaw = a;
    cam.pitch = 0.3;
    Object.assign(g, { gs: 'pre', u: 0, tr: 0, vt: 2.2, mx: x + Math.sin(a + 2.2) * d, mz: z + Math.cos(a + 2.2) * d });
    g.my = heightAt(g.mx, g.mz);
    g.m = g.model('suika', g.mx, g.my, g.mz, 0, 1.15);
    player.hold = 'bat';
    g.mat = g.box(1.1, 0.03, 1.1, 0x3a6ab0, g.mx, g.my + 0.015, g.mz);
    [
      ['girl', 0.5],
      ['yuta', 1.3],
      ['baa', 2.2],
      ['saku', -1]
    ].forEach(([n, q]) => {
      const X = x + Math.sin(a + q * 1.6) * 12,
        Z = z + Math.cos(a + q * 1.6) * 12;
      g.actor(n, X, Z, Math.atan2(x - X, z - Z), n === 'baa' ? 'idle' : 'waveBig');
    });
    player.camDist = 3.4;
  },
  start(g) {
    g.gs = 'spin';
    g.u = 0;
    player.lock = true;
    $('blind').hidden = false;
    sfx('roll');
    g.pop('ぐるぐる〜', 'yo');
  },
  act(g) {
    if (g.gs !== 'go' || g.sw > 0) return;
    g.tr++;
    g.sw = 0.8;
    swingBat('c');
    sfx('swish');
    const f = player.face,
      x = player.pos.x + Math.sin(f) * 0.95,
      z = player.pos.z + Math.cos(f) * 0.95,
      d = Math.hypot(x - g.mx, z - g.mz);
    g.after(0.3, () => {
      if (d < 0.8) {
        g.score = Math.round(clamp(104 - (g.tr - 1) * 14 - d * 26 - Math.max(0, g.t - 14) * 0.9, 20, 100));
        this.ika(g);
      } else {
        sfx('land');
        spark(x, player.pos.y + 0.1, z, 0, 2, 0, 0xc8b080, 0.5, 0.1);
        g.pop(d < 1.7 ? 'おしい！　すな。' : '空気を 割った！', 'ng');
        if (g.tr >= 3) {
          g.score = 0;
          g.after(0.7, () => this.ika(g, 1));
        }
      }
    });
  },
  ika(g, miss) {
    g.gs = 'ika';
    g.u = 0;
    g.miss = miss;
    g.st_ = 0;
    $('blind').hidden = true;
    player.lock = true;
    player.pose = null;
    g.pop('');
    const a = Math.atan2(player.pos.x - g.mx, player.pos.z - g.mz);
    if (Math.hypot(player.pos.x - g.mx, player.pos.z - g.mz) > 3)
      g.put(g.mx + Math.sin(a) * 1.5, g.mz + Math.cos(a) * 1.5, a + Math.PI);
    g.va = a + 0.9;
    g.cut();
    g.look(g.mx + Math.sin(g.va) * 2.9, g.my + 0.95, g.mz + Math.cos(g.va) * 2.9, g.mx, g.my + 0.62, g.mz, 46);
    if (!miss) {
      sfx('bighit');
      sfx('melon', 0.8);
      player.shake = 0.4;
      for (let i = 0; i < 24; i++) spark(g.mx, g.my + 0.5, g.mz, rr(-3, 3), rr(1, 4), rr(-3, 3), 0xfff0a0, 0.4, 0.12);
    }
  },
  update(g, dt, now) {
    g.u += dt;
    if (g.sw > 0) g.sw -= dt;
    const p = player.pos;
    if (g.gs === 'spin') {
      cam.yaw += dt * (11 - g.u * 5);
      player.face = cam.yaw + Math.PI;
      if (g.u > 1.7) {
        g.gs = 'go';
        g.u = 0;
        player.lock = false;
        g.pop('スイカを さがせ！', '');
      }
      return;
    }
    if (g.gs === 'go') {
      const d = Math.hypot(g.mx - p.x, g.mz - p.z),
        r = wrap(Math.atan2(g.mx - p.x, g.mz - p.z) - cam.yaw - Math.PI);
      if ((g.vt -= dt) < 0) {
        g.vt = rr(1, 1.5);
        const q = Math.random(),
          t =
            d < 1.25
              ? 'そこだーっ！！'
              : Math.hypot(p.x - SUI[0], p.z - SUI[1]) > 13
                ? 'どこ 行くの！？　もどって！'
                : dirs(r),
          liar = q < 0.36 && d > 1.25;
        this.call(
          liar ? 'yuta' : 'girl',
          liar ? LIE[t] || 'そこだーっ！！' : t + (d < 3.2 && d > 1.25 ? '、もう ちょっと！' : d > 1.25 ? '！' : '')
        );
      }
      if (g.t > 60) this.ika(g, 1);
      return;
    }
    if (g.gs !== 'ika') return;
    const u = g.u,
      L = [
        [0, () => g.pop(g.miss ? '……クックックッ' : 'ゴンッ！！', 'big')],
        [1.1, () => g.pop(g.miss ? 'スイカが、わらっている' : '……われない。', '')],
        [
          2.1,
          () => {
            g.drop(g.m);
            g.m = g.model('suikaface', g.mx, g.my, g.mz, g.va, 1.15);
            sfx('ika', 1);
            g.pop('');
            say(this.mel(g), g.miss ? 'へたくそが……。見て いられん！' : 'いたいじゃ ないか！！', 2.4, true);
          }
        ],
        [
          4,
          () => {
            g.pop('スイカが イカった！！', 'big');
            sfx('growl', 1.6, 1.6, 0.4);
            say(this.mel(g), 'なかまを 呼んで やる！！', 2, true);
            player.pose = 'ears';
          }
        ],
        [
          5.7,
          () => {
            sfx('launch');
            sfx('roar', 'suika');
            player.shake = 0.6;
            g.cut();
            g.look(g.mx + Math.sin(g.va) * 7, g.my + 1.1, g.mz + Math.cos(g.va) * 7, g.mx, g.my + 4, g.mz, 62);
          }
        ],
        [
          7.6,
          () => {
            g.pop('空から、なにか 来る……', 'yo');
            nextUp.war = 1;
          }
        ],
        [8.6, () => g.finish(g.score)]
      ];
    while (g.st_ < L.length && u >= L[g.st_][0]) L[g.st_++][1]();
    if (!g.m) return;
    const big = u < 4 ? 1.15 : 1.15 + Math.min(1, (u - 4) / 1.3) * 5,
      up = u > 5.7 ? (u - 5.7) ** 2 * 15 : 0,
      jit = u > 2.1 && !up ? (u > 4 ? 0.05 : 0.018) : 0;
    g.m.scale.setScalar(big);
    g.m.position.set(
      g.mx + Math.sin(now * 61) * jit,
      g.my + up + Math.abs(Math.sin(now * 9)) * jit * 2,
      g.mz + Math.cos(now * 53) * jit
    );
    if (u > 2.1 && Math.random() < dt * 22)
      puff(
        g.mx + rr(-0.3, 0.3) * big * 0.4,
        g.m.position.y + 0.35 * big,
        g.mz + rr(-0.3, 0.3) * big * 0.4,
        0.3 + big * 0.16,
        0.9,
        up ? 0xffa050 : 0xf0f0f0
      );
    if (up) {
      for (let i = 0; i < 4; i++)
        spark(
          g.m.position.x + rr(-0.5, 0.5),
          g.m.position.y,
          g.m.position.z + rr(-0.5, 0.5),
          rr(-1, 1),
          rr(-9, -3),
          rr(-1, 1),
          0xffa040,
          0.7,
          0.3,
          0
        );
      g.cl.y = g.cam[4] = Math.min(g.my + 46, g.m.position.y);
    }
  },
  mel: g => ({ pos: { x: g.mx, y: g.my, z: g.mz }, tall: 1.1, label: 'スイカ', pitch: 0.5 }),
  call(n, t) {
    const e = $('blindT');
    e.innerHTML = '<i></i><b></b>';
    e.firstChild.textContent = who[n].label;
    e.lastChild.textContent = t;
    e.className = n === 'yuta' ? 'l' : 'r';
    e.classList.remove('in');
    void e.offsetWidth;
    e.classList.add('in');
    sfx('blip', n === 'yuta' ? 1.1 : 1.5, 3);
  },
  clean() {
    $('blind').hidden = true;
    player.hold = 'net';
  },
  say: [
    'スイカを イカらせて しまった。空を 見ろ！',
    '当たったのに 割れなかった。空を 見ろ！',
    'いい 音だった。スイカは かんかんだ。空を 見ろ！',
    '完ぺきな 一撃。だから よけいに イカった。空を 見ろ！'
  ]
});

/* ---------- あてに ならない 天気予報：でも、襲来の ヒントが まじっている ---------- */
const WX = {
  giant: [
    ['巨', '#a04a30', '山の むこうから、大きな「おじゃまします」が 聞こえる でしょう。地ひびき注意報。'],
    ['巨', '#a04a30', '頭に 草を はやした 高気圧が、はだしで 近づいて います。']
  ],
  alien: [
    ['皿', '#3a8a60', '上空に、皿の ような 雲。光ったら、牛は おうちに 入れて ください。'],
    ['皿', '#3a8a60', '電波の みだれに 注意。「ワレワレハ」と 聞こえても、返事を しないこと。']
  ],
  kaiju: [
    ['怪', '#3a6a8a', '山が 1つ 多いようです。その 山は 歩いて くる でしょう。'],
    ['怪', '#3a6a8a', 'はな息の あらい 低気圧が 山を おります。たけのこ前線も 北上中。']
  ],
  dokuro: [
    ['骨', '#6a5a80', '空気が カラカラです。骨まで カラカラの 方が、地面から 出て くる でしょう。'],
    ['骨', '#6a5a80', 'カルシウムの 多い 夕立。カタカタ 鳴ります。']
  ],
  tako: [
    ['波', '#a04070', '海の ない 町ですが、波の 高さは 30メートル。吸ばんに ご注意ください。'],
    ['波', '#a04070', 'たこ焼き日和。ただし、たこの ほうが 大きいです。']
  ],
  tanabata: [
    ['星', '#40509a', '天の川が、とても きれいに 見えます。……見えすぎます。はんらんの おそれ。'],
    ['星', '#40509a', '年に 一度の デートが 中止に なった もよう。二人とも、ひどく 怒って います。']
  ],
  suika: [
    ['瓜', '#3a7a3a', 'ところにより、スイカ。降スイカ確率は 80%。かさでは ふせげません。'],
    ['瓜', '#3a7a3a', '大つぶの 雨。つぶの 直径は 2メートル。しま もようです。']
  ],
  ryu: [
    ['竜', '#8a40a0', '竜の ような 雲が 出る でしょう。「のような」は 取り消します。'],
    ['竜', '#8a40a0', '空の 色が、赤・みどり・むらさきと、にぎやかに 変わります。せんたく物は しまって ください。']
  ],
  raibo: [
    ['晴', '', '警報は 1つも ありません。やっと、おだやかな 1日に なる でしょう。'],
    ['晴', '', 'もう なにも 来ません。予報士の 名誉に かけて、平和 100%です。']
  ]
};
const FILL = {
  朝: [
    ['晴', '', '太陽が 出る 予定です。来なかったら ごめんなさい。'],
    ['晴', '', 'セミが 鳴く でしょう。だいたい ずっと 鳴く でしょう。'],
    ['眠', '', 'ラジオ体操の ち、二度寝。']
  ],
  午後: [
    ['暑', '', '暑いです。言っても 変わりませんが、暑いです。'],
    ['雲', '', '入道雲が、知って いる おじさんの 横顔に にる でしょう。'],
    ['氷', '', 'かき氷が とけます。キーンと なったら 大物の しるし。']
  ],
  夕方: [
    ['夕', '', '西から カレーの におい。風速 3メートル。'],
    ['虹', '', '虹が 出たら、歩けます。くつは はいたままで どうぞ。']
  ],
  夜: [
    ['星', '', '星が ふりそうで、ふりません。'],
    ['涼', '', 'すこし すずしく なる でしょう。窓を あけて ねると、カエルが 近いです。']
  ]
};
const IDX = [
  'せんたく指数 90%　ただし、飛んで いく おそれ',
  'カブトムシ指数 72%　ゆうたくんは 先に 起きています',
  '宿題指数 3%　きょうも のびます',
  'ひるね指数 100%　おすすめは 畳',
  'ホームラン指数 40%　ガラスに 注意',
  'おばあちゃん指数 88%　アイスが あります'
];
export function weatherShow() {
  const P = events.plan(),
    h = time.hour,
    now = h < 5 ? '夜' : h < 11.5 ? '朝' : h < 16.5 ? '午後' : h < 19.3 ? '夕方' : '夜',
    keep = A.ids();
  let html = '<div class="wx"><header><b>日向テレビ</b><span>きょうの 天気</span><i>予報士　天野 邪久</i></header>';
  for (const t of ['朝', '午後', '夕方', '夜']) {
    const q = P.find(e => e.t === t),
      red = t === '夜' && keep.eerie,
      L =
        q && !q.done
          ? WX[q.k]
          : red
            ? [['赤', '#a02030', 'ホタルが 赤い おそれ。ついて いかないで ください。いいですね。ぜったいですよ。']]
            : FILL[t],
      [a, c, x] = L[(life.day * 7 + t.charCodeAt(0)) % L.length];
    html += `<p class="${t === now ? 'now' : ''}"><em${c ? ` style="background:${c}"` : ''}>${a}</em><b>${t}</b><span>${x}</span></p>`;
  }
  html += `<footer>${IDX[life.day % IDX.length]}</footer></div>`;
  A.card(html, 'なるほど（わからん）');
}

/* ---------- まいフレーム ---------- */
export function updateChaos(dt, now, free) {
  updateWake(dt, now);
  updateBow(dt, now, free);
  if (!free || events.busy()) return;
  if (nextUp.wake) {
    nextUp.wake = 0;
    awaken();
  }
  if (nextUp.war) {
    nextUp.war = 0;
    if (!events.start('suika')) toast('スイカの 影', 'なにかが ころがる 音が した。', 3);
  }
}
export const resetChaos = () => {
  nextUp.wake = nextUp.war = 0;
};
void shuffle;
void surfaceAt;
